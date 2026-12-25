import { achievements } from '../../hub/achievements';
import { SoundEngine } from './audio';
import {
  CHARACTERS,
  GAME_MODES,
  MAX_PASSIVE_SLOTS,
  MAX_WEAPON_SLOTS,
  META_UPGRADES,
  PASSIVE_LIST,
  PASSIVES,
  THREAT_LEVELS,
  WEAPON_LIST,
  WEAPONS,
} from './data';
import {
  CharacterId,
  ChestReward,
  ComputedStats,
  Enemy,
  EnemyKind,
  FloatingText,
  GameModeDef,
  GameModeId,
  GameModeState,
  HazardZone,
  LightningArc,
  Particle,
  PassiveId,
  Pickup,
  PlayerState,
  Projectile,
  RiskShrine,
  SaveData,
  Shockwave,
  ShrineKind,
  TelegraphLine,
  ThreatLevelDef,
  UpgradeOption,
  VoidTrail,
  WeaponId,
  WeaponInstance,
} from './types';

export interface EngineCallbacks {
  onLevelUp: (options: UpgradeOption[]) => void;
  onChestOpen: (rewards: ChestReward[]) => void;
  onBanner: (text: string, color?: string) => void;
  onVictory: () => void;
  onGameOver: () => void;
  onHudUpdate: () => void;
}

export class GameEngine {
  public mode: GameModeState = 'title';
  public gameModeId: GameModeId = 'standard';
  public threatLevel = 1;
  public elapsed = 0;
  public endlessMode = false;
  public kills = 0;
  public score = 0;
  public combo = 0;
  public comboTimer = 0;
  public runShards = 0;
  public manualAim = false;
  public mouseScreenX = 0;
  public mouseScreenY = 0;
  public viewportW = window.innerWidth;
  public viewportH = window.innerHeight;

  public charId: CharacterId = 'vanguard';
  public player: PlayerState;
  public stats: ComputedStats;

  public enemies: Enemy[] = [];
  public projectiles: Projectile[] = [];
  public arcs: LightningArc[] = [];
  public shockwaves: Shockwave[] = [];
  public particles: Particle[] = [];
  public floatingTexts: FloatingText[] = [];
  public pickups: Pickup[] = [];
  public voidTrails: VoidTrail[] = [];
  public telegraphs: TelegraphLine[] = [];
  public hazards: HazardZone[] = [];
  public shrines: RiskShrine[] = [];

  public orbitalAngle = 0;
  public shakeTime = 0;
  public shakeIntensity = 0;
  public hitstopTimer = 0;
  public activeBoss: Enemy | null = null;
  public empAuraRadius = 0;
  public empEvolved = false;
  public empPulsePhase = 0;

  private keys = new Set<string>();
  private nextId = 1;
  private spawnTimer = 0;
  private eliteTimer = 38;
  private hazardTimer = 14;
  private shrineTimer = 32;
  private swarmRingTimer = 58;
  private spawnedBossMilestones = new Set<number>();
  private endlessBossTimer = 85;
  private empHealCounter = 0;
  private hudSyncTimer = 0;
  private pendingLevelUps = 0;
  private scoreTimeAccum = 0;

  constructor(
    private save: SaveData,
    private sound: SoundEngine,
    private callbacks: EngineCallbacks
  ) {
    this.charId = save.selectedChar;
    this.gameModeId = save.selectedMode;
    this.threatLevel = save.selectedThreat;
    this.player = this.createInitialPlayer(this.charId);
    this.stats = this.computeStats();
  }

  public get modeDef(): GameModeDef {
    return GAME_MODES[this.gameModeId];
  }

  public get threatDef(): ThreatLevelDef {
    return THREAT_LEVELS[Math.max(0, Math.min(THREAT_LEVELS.length - 1, this.threatLevel))];
  }

  public get comboMultiplier(): number {
    return Math.min(5.0, 1 + Math.floor(this.combo / 8) * 0.25);
  }

  public setSave(save: SaveData): void {
    this.save = save;
  }

  public setViewport(w: number, h: number): void {
    this.viewportW = w;
    this.viewportH = h;
  }

  public setKey(code: string, pressed: boolean): void {
    if (pressed) {
      this.keys.add(code);
      if (this.mode === 'playing') {
        if (code === 'Space' || code === 'ShiftLeft' || code === 'ShiftRight') {
          this.tryDash(false);
        } else if (code === 'KeyQ') {
          this.tryEmpNova();
        } else if (code === 'KeyE') {
          this.tryOverclock();
        }
      }
    } else {
      this.keys.delete(code);
    }
  }

  public handleCanvasMouseDown(button: number): void {
    if (this.mode !== 'playing') return;
    if (button === 0) {
      this.tryDash(true);
    } else if (button === 2) {
      this.tryEmpNova();
    }
  }

  public clearKeys(): void {
    this.keys.clear();
  }

  public setMouseScreen(x: number, y: number): void {
    this.mouseScreenX = x;
    this.mouseScreenY = y;
  }

  public toggleAimMode(): boolean {
    this.manualAim = !this.manualAim;
    return this.manualAim;
  }

  private createInitialPlayer(charId: CharacterId): PlayerState {
    const ch = CHARACTERS[charId];
    return {
      x: 0,
      y: 0,
      vx: 0,
      vy: 0,
      facingX: 1,
      facingY: 0,
      radius: 15,
      hp: ch.baseHp,
      maxHp: ch.baseHp,
      hpRegen: 0,
      xp: 0,
      xpToNext: 10,
      level: 1,
      invulnTimer: 0,
      dashTimer: 0,
      dashCooldown: 0,
      dashMaxCooldown: 2.0,
      dashDirX: 1,
      dashDirY: 0,
      dashHitIds: new Set(),
      novaCooldown: 0,
      novaMaxCooldown: 10,
      overclockCooldown: 0,
      overclockMaxCooldown: 24,
      overclockActiveTimer: 0,
      shrineDamageBonus: 0,
      shrineCurseStacks: 0,
      afterimages: [],
      weapons: [
        {
          id: ch.startWeapon,
          level: 1,
          evolved: false,
          cooldownTimer: 0.2,
          totalDamage: 0,
        },
      ],
      passives: [],
      hitFlash: 0,
      angle: 0,
    };
  }

  public startRun(charId: CharacterId, modeId: GameModeId, threatLevel: number): void {
    this.charId = charId;
    this.gameModeId = modeId;
    this.threatLevel = threatLevel;
    this.elapsed = 0;
    this.endlessMode = false;
    this.kills = 0;
    this.score = 0;
    this.combo = 0;
    this.comboTimer = 0;
    this.scoreTimeAccum = 0;
    this.runShards = 0;
    this.enemies = [];
    this.projectiles = [];
    this.arcs = [];
    this.shockwaves = [];
    this.particles = [];
    this.floatingTexts = [];
    this.pickups = [];
    this.voidTrails = [];
    this.telegraphs = [];
    this.hazards = [];
    this.shrines = [];
    this.orbitalAngle = 0;
    this.shakeTime = 0;
    this.shakeIntensity = 0;
    this.hitstopTimer = 0;
    this.activeBoss = null;
    this.spawnTimer = 0.2;
    this.eliteTimer = modeId === 'blitz' ? 24 : modeId === 'inferno' ? 28 : 40;
    this.hazardTimer = 14 * this.threatDef.hazardIntervalMult;
    this.shrineTimer = 26;
    this.swarmRingTimer = modeId === 'blitz' ? 35 : 58;
    this.spawnedBossMilestones.clear();
    this.endlessBossTimer = 85;
    this.empHealCounter = 0;
    this.pendingLevelUps = 0;
    this.keys.clear();

    this.player = this.createInitialPlayer(charId);
    this.stats = this.computeStats();
    this.player.maxHp = this.stats.maxHp;
    this.player.hp = this.stats.maxHp;
    this.player.hpRegen = this.stats.hpRegen;
    this.player.dashMaxCooldown = this.stats.dashCooldown;

    this.mode = 'playing';
    this.sound.startBgm();
    this.callbacks.onBanner(
      `${this.modeDef.name} · ${this.threatDef.name}`,
      this.threatLevel >= 3 ? '#ff2442' : this.modeDef.accent
    );
    this.callbacks.onHudUpdate();
  }

  public enterEndlessMode(): void {
    this.endlessMode = true;
    this.endlessBossTimer = 75;
    this.player.hp = this.player.maxHp;
    this.mode = 'playing';
    this.callbacks.onBanner('ENDLESS OVERDRIVE // 无尽模式开启', '#ffd23f');
    this.callbacks.onHudUpdate();
  }

  public computeStats(): ComputedStats {
    const ch = CHARACTERS[this.charId];
    const meta = this.save.metaLevels;
    const mDef = this.modeDef;
    const tDef = this.threatDef;

    const getMetaVal = (id: keyof typeof meta): number => {
      const def = META_UPGRADES.find((u) => u.id === id);
      return def ? (meta[id] ?? 0) * def.valuePerLevel : 0;
    };

    const getPassiveLvl = (id: PassiveId): number =>
      this.player?.passives.find((p) => p.id === id)?.level ?? 0;

    const maxHp = Math.round(
      ch.baseHp +
        (ch.bonuses.hpBonus ?? 0) +
        getMetaVal('maxHp') +
        getPassiveLvl('armor') * 22
    );
    const hpRegen = (ch.bonuses.hpRegen ?? 0) + getPassiveLvl('armor') * 0.4;
    const moveSpeed =
      ch.baseSpeed *
      (1 + (ch.bonuses.speedMult ?? 0) + getMetaVal('moveSpeed') + getPassiveLvl('thruster') * 0.09);
    const damageMult =
      1 +
      (ch.bonuses.damageMult ?? 0) +
      getMetaVal('damage') +
      getPassiveLvl('might') * 0.13 +
      (this.player?.shrineDamageBonus ?? 0);
    const cooldownMult = Math.max(
      0.38,
      1 + (ch.bonuses.cooldownMult ?? 0) - getMetaVal('cooldown') - getPassiveLvl('overclock') * 0.07
    );
    const areaMult = 1 + (ch.bonuses.areaMult ?? 0) + getPassiveLvl('gravity') * 0.12;
    const projectileSpeedMult = 1 + getPassiveLvl('thruster') * 0.1;
    const bonusProjectiles = getPassiveLvl('capacitor');
    const pickupRange =
      98 *
      (1 + (ch.bonuses.pickupMult ?? 0) + getMetaVal('pickupRange') + getPassiveLvl('thruster') * 0.15);
    const xpMult = (1 + getMetaVal('xpGain')) * mDef.xpMult;
    const curseReward = 1 + (this.player?.shrineCurseStacks ?? 0) * 0.35;
    const shardMult = (1 + getMetaVal('shardGain')) * mDef.shardMult * tDef.rewardMult * curseReward;
    const armorReduction = Math.min(0.48, getMetaVal('armor') + getPassiveLvl('armor') * 0.04);
    const dashCooldown = Math.max(
      0.85,
      2.0 * (1 + (ch.bonuses.dashCooldownMult ?? 0)) * (1 - getMetaVal('cooldown') * 0.5)
    );

    return {
      maxHp,
      hpRegen,
      moveSpeed,
      damageMult,
      cooldownMult,
      areaMult,
      projectileSpeedMult,
      bonusProjectiles,
      pickupRange,
      xpMult,
      shardMult,
      armorReduction,
      dashCooldown,
    };
  }

  public refreshPlayerStats(healDelta = false): void {
    const prevMax = this.player.maxHp;
    this.stats = this.computeStats();
    this.player.maxHp = this.stats.maxHp;
    this.player.hpRegen = this.stats.hpRegen;
    this.player.dashMaxCooldown = this.stats.dashCooldown;
    if (healDelta && this.player.maxHp > prevMax) {
      this.player.hp = Math.min(this.player.maxHp, this.player.hp + (this.player.maxHp - prevMax));
    } else {
      this.player.hp = Math.min(this.player.maxHp, this.player.hp);
    }
  }

  public getPhaseLabel(): string {
    if (this.endlessMode) return `ENDLESS · ${this.threatDef.name}`;
    const ratio = this.elapsed / this.modeDef.durationSeconds;
    const tag = `${this.modeDef.name} · ${this.threatDef.name}`;
    if (ratio < 0.25) return `${tag} · P1`;
    if (ratio < 0.55) return `${tag} · P2`;
    if (ratio < 0.82) return `${tag} · P3`;
    if (ratio < 1.0) return `${tag} · FINAL`;
    return 'BOSS // 欧米茄决战';
  }

  public getAimDirection(): { x: number; y: number } {
    if (this.manualAim) {
      const worldMouseX = this.player.x + (this.mouseScreenX - this.viewportW / 2);
      const worldMouseY = this.player.y + (this.mouseScreenY - this.viewportH / 2);
      const dx = worldMouseX - this.player.x;
      const dy = worldMouseY - this.player.y;
      const len = Math.hypot(dx, dy);
      if (len > 4) return { x: dx / len, y: dy / len };
    } else {
      const nearest = this.findNearestEnemy(this.player.x, this.player.y, 700);
      if (nearest) {
        const dx = nearest.x - this.player.x;
        const dy = nearest.y - this.player.y;
        const len = Math.hypot(dx, dy) || 1;
        return { x: dx / len, y: dy / len };
      }
    }
    return { x: this.player.facingX, y: this.player.facingY };
  }

  public tryDash(preferCursor: boolean): void {
    if (this.player.dashCooldown > 0 || this.player.dashTimer > 0) return;
    let dx = 0;
    let dy = 0;
    if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) dy -= 1;
    if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) dy += 1;
    if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) dx -= 1;
    if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) dx += 1;

    if (preferCursor || (dx === 0 && dy === 0)) {
      const worldMouseX = this.player.x + (this.mouseScreenX - this.viewportW / 2);
      const worldMouseY = this.player.y + (this.mouseScreenY - this.viewportH / 2);
      const mdx = worldMouseX - this.player.x;
      const mdy = worldMouseY - this.player.y;
      const mlen = Math.hypot(mdx, mdy);
      if (preferCursor && mlen > 8) {
        dx = mdx / mlen;
        dy = mdy / mlen;
      } else if (dx === 0 && dy === 0) {
        dx = this.player.facingX;
        dy = this.player.facingY;
      }
    } else {
      const len = Math.hypot(dx, dy) || 1;
      dx /= len;
      dy /= len;
    }

    this.player.dashDirX = dx;
    this.player.dashDirY = dy;
    this.player.angle = Math.atan2(dy, dx);
    this.player.dashTimer = 0.21;
    this.player.invulnTimer = Math.max(this.player.invulnTimer, 0.32);
    this.player.dashCooldown = this.player.dashMaxCooldown;
    this.player.dashHitIds.clear();
    this.sound.playDash();
    this.addShockwave(this.player.x, this.player.y, 52, '#00e5ff', 0.24, 3);
    this.spawnParticles(this.player.x, this.player.y, '#00e5ff', 12, 200);
  }

  public tryEmpNova(): void {
    if (this.player.novaCooldown > 0) return;
    this.player.novaCooldown = Math.max(5.0, this.player.novaMaxCooldown * this.stats.cooldownMult);
    const radius = 330 * this.stats.areaMult;
    const dmg = (65 + this.player.level * 10) * this.stats.damageMult;

    this.sound.playNova();
    this.triggerShake(0.28, 7);
    this.addShockwave(this.player.x, this.player.y, radius, '#00e5ff', 0.36, 5);
    this.addShockwave(this.player.x, this.player.y, radius * 0.65, '#ffffff', 0.24, 3);
    this.spawnParticles(this.player.x, this.player.y, '#7df9ff', 22, 340);

    let clearedBullets = 0;
    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const pr = this.projectiles[i];
      if (!pr.fromPlayer) {
        const d = Math.hypot(pr.x - this.player.x, pr.y - this.player.y);
        if (d <= radius) {
          this.spawnParticles(pr.x, pr.y, '#00e5ff', 3, 90);
          this.projectiles.splice(i, 1);
          clearedBullets++;
        }
      }
    }

    for (const e of this.enemies) {
      const dx = e.x - this.player.x;
      const dy = e.y - this.player.y;
      const dist = Math.hypot(dx, dy) || 1;
      if (dist <= radius + e.radius) {
        const kb = e.isBoss ? 0 : e.isElite ? 50 : 210;
        this.damageEnemy(e, dmg, true, 'emp', (dx / dist) * kb, (dy / dist) * kb);
        e.slowTimer = Math.max(e.slowTimer, 1.2);
      }
    }

    if (clearedBullets > 0) {
      if (clearedBullets >= 10) achievements.unlock('np_bullet_cancel');
      this.floatingTexts.push({
        x: this.player.x,
        y: this.player.y - 36,
        vy: -55,
        text: `消弹 x${clearedBullets}`,
        color: '#00e5ff',
        size: 16,
        life: 0.85,
        maxLife: 0.85,
      });
    }
  }

  public tryOverclock(): void {
    if (this.player.overclockCooldown > 0) return;
    this.player.overclockActiveTimer = 5.0;
    this.player.overclockCooldown = Math.max(
      13,
      this.player.overclockMaxCooldown * this.stats.cooldownMult
    );
    this.sound.playOverclock();
    this.triggerShake(0.22, 5);
    this.addShockwave(this.player.x, this.player.y, 140, '#ffd23f', 0.35, 4);
    this.callbacks.onBanner('⚡ 矩阵超频激活 // OVERCLOCK 5s', '#ffd23f');
  }

  private getEffectiveDamageMult(): number {
    return this.stats.damageMult * (this.player.overclockActiveTimer > 0 ? 1.45 : 1);
  }

  private getEffectiveCooldownMult(): number {
    return this.stats.cooldownMult * (this.player.overclockActiveTimer > 0 ? 0.58 : 1);
  }

  private getEffectiveMoveSpeed(): number {
    return this.stats.moveSpeed * (this.player.overclockActiveTimer > 0 ? 1.26 : 1);
  }

  private getScoreMultiplier(): number {
    const curseMult = 1 + this.player.shrineCurseStacks * 0.35;
    return this.modeDef.scoreMult * this.threatDef.rewardMult * curseMult * this.comboMultiplier;
  }

  public update(dt: number): void {
    if (this.mode !== 'playing') return;

    const clampedDt = Math.min(dt, 0.05);

    if (this.hitstopTimer > 0) {
      this.hitstopTimer -= clampedDt;
      return;
    }

    if (this.shakeTime > 0) {
      this.shakeTime = Math.max(0, this.shakeTime - clampedDt);
    }

    this.elapsed += clampedDt;
    if (this.comboTimer > 0) {
      this.comboTimer -= clampedDt;
      if (this.comboTimer <= 0) this.combo = 0;
    }

    this.scoreTimeAccum += clampedDt;
    if (this.scoreTimeAccum >= 1) {
      this.scoreTimeAccum -= 1;
      this.score += Math.round(10 * this.getScoreMultiplier());
    }

    this.telegraphs = [];
    this.updatePlayer(clampedDt);
    this.updateSpawning(clampedDt);
    this.updateHazards(clampedDt);
    this.updateShrines(clampedDt);
    this.updateWeapons(clampedDt);
    this.updateProjectiles(clampedDt);
    this.updateVoidTrails(clampedDt);
    this.updateEnemies(clampedDt);
    this.updatePickups(clampedDt);
    this.updateEffects(clampedDt);

    this.hudSyncTimer += clampedDt;
    if (this.hudSyncTimer >= 0.08) {
      this.hudSyncTimer = 0;
      this.callbacks.onHudUpdate();
    }
  }

  private updatePlayer(dt: number): void {
    const p = this.player;
    if (p.invulnTimer > 0) p.invulnTimer = Math.max(0, p.invulnTimer - dt);
    if (p.dashCooldown > 0) p.dashCooldown = Math.max(0, p.dashCooldown - dt);
    if (p.novaCooldown > 0) p.novaCooldown = Math.max(0, p.novaCooldown - dt);
    if (p.overclockCooldown > 0) p.overclockCooldown = Math.max(0, p.overclockCooldown - dt);
    if (p.overclockActiveTimer > 0) p.overclockActiveTimer = Math.max(0, p.overclockActiveTimer - dt);
    if (p.hitFlash > 0) p.hitFlash = Math.max(0, p.hitFlash - dt * 5);

    if (p.hpRegen > 0 && p.hp < p.maxHp) {
      p.hp = Math.min(p.maxHp, p.hp + p.hpRegen * dt);
    }

    const curSpeed = this.getEffectiveMoveSpeed();

    if (p.dashTimer > 0) {
      p.dashTimer -= dt;
      const dashSpeed = curSpeed * 3.25;
      p.vx = p.dashDirX * dashSpeed;
      p.vy = p.dashDirY * dashSpeed;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.afterimages.push({ x: p.x, y: p.y, alpha: 0.7, angle: p.angle });

      const dashDmg = (34 + p.level * 5) * this.getEffectiveDamageMult();
      for (const e of this.enemies) {
        if (p.dashHitIds.has(e.id)) continue;
        const dx = e.x - p.x;
        const dy = e.y - p.y;
        const r = e.radius + p.radius + 14;
        if (dx * dx + dy * dy <= r * r) {
          p.dashHitIds.add(e.id);
          this.damageEnemy(e, dashDmg, true, p.weapons[0]?.id ?? 'pulse', p.dashDirX * 80, p.dashDirY * 80);
          this.spawnParticles(e.x, e.y, '#00e5ff', 6, 160);
        }
      }
    } else {
      let mx = 0;
      let my = 0;
      if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) my -= 1;
      if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) my += 1;
      if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) mx -= 1;
      if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) mx += 1;

      if (mx !== 0 || my !== 0) {
        const len = Math.hypot(mx, my);
        mx /= len;
        my /= len;
        p.facingX = mx;
        p.facingY = my;
        p.angle = Math.atan2(my, mx);
      }

      p.vx = mx * curSpeed;
      p.vy = my * curSpeed;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
    }

    for (let i = p.afterimages.length - 1; i >= 0; i--) {
      p.afterimages[i].alpha -= dt * 3.4;
      if (p.afterimages[i].alpha <= 0) p.afterimages.splice(i, 1);
    }
  }

  private updateHazards(dt: number): void {
    const progress = this.elapsed / this.modeDef.durationSeconds;

    // Spawn orbital strike hazard zones targeting player (anti-AFK!)
    this.hazardTimer -= dt;
    if (this.hazardTimer <= 0) {
      const baseInterval = Math.max(3.0, 9.5 - progress * 5.0);
      this.hazardTimer = baseInterval * this.threatDef.hazardIntervalMult;
      const count = progress > 0.65 || this.threatLevel >= 3 ? 3 : progress > 0.25 ? 2 : 1;
      const dmg = Math.round(
        (28 + progress * 32) * this.modeDef.enemyDamageMult * this.threatDef.enemyDmgMult
      );

      for (let i = 0; i < count; i++) {
        const spread = i === 0 ? 0 : 75 + Math.random() * 90;
        const ang = Math.random() * Math.PI * 2;
        this.hazards.push({
          id: this.nextId++,
          x: this.player.x + this.player.vx * 0.25 + Math.cos(ang) * spread,
          y: this.player.y + this.player.vy * 0.25 + Math.sin(ang) * spread,
          radius: 72 + Math.min(28, this.threatLevel * 5),
          timer: Math.max(0.85, 1.3 - this.threatLevel * 0.08),
          maxTimer: Math.max(0.85, 1.3 - this.threatLevel * 0.08),
          damage: dmg,
        });
      }
    }

    for (let i = this.hazards.length - 1; i >= 0; i--) {
      const hz = this.hazards[i];
      hz.timer -= dt;
      if (hz.timer <= 0) {
        this.addShockwave(hz.x, hz.y, hz.radius, '#ff2442', 0.35, 5);
        this.spawnParticles(hz.x, hz.y, '#ff2442', 14, 240);
        this.triggerShake(0.18, 5);
        const dist = Math.hypot(this.player.x - hz.x, this.player.y - hz.y);
        if (dist <= hz.radius + this.player.radius - 4) {
          this.damagePlayer(hz.damage);
        }
        this.hazards.splice(i, 1);
      }
    }
  }

  private updateShrines(dt: number): void {
    this.shrineTimer -= dt;
    if (this.shrineTimer <= 0 && this.shrines.length < 2) {
      this.shrineTimer = 46;
      const kinds: ShrineKind[] = ['blood', 'greed', 'trial'];
      const kind = kinds[Math.floor(Math.random() * kinds.length)];
      const ang = Math.random() * Math.PI * 2;
      const dist = 340 + Math.random() * 140;
      const meta =
        kind === 'blood'
          ? { label: '血祭信标', desc: '扣 25% 血 → +22% 永久伤害', color: '#ff2442' }
          : kind === 'greed'
            ? { label: '贪婪信标', desc: '敌人增强 → +35% 积分碎片', color: '#ffd23f' }
            : { label: '试炼信标', desc: '召唤双精英 → 必掉进化宝箱', color: '#ff7a00' };

      this.shrines.push({
        id: this.nextId++,
        kind,
        x: this.player.x + Math.cos(ang) * dist,
        y: this.player.y + Math.sin(ang) * dist,
        radius: 62,
        progress: 0,
        label: meta.label,
        desc: meta.desc,
        color: meta.color,
        life: 36,
      });
      this.callbacks.onBanner(`⛩️ 地图事件: ${meta.label} 已降临！`, meta.color);
    }

    for (let i = this.shrines.length - 1; i >= 0; i--) {
      const s = this.shrines[i];
      s.life -= dt;
      if (s.life <= 0) {
        this.shrines.splice(i, 1);
        continue;
      }

      const dist = Math.hypot(this.player.x - s.x, this.player.y - s.y);
      if (dist <= s.radius + this.player.radius) {
        s.progress += dt / 2.6;
        if (s.progress >= 1) {
          this.activateShrine(s);
          this.shrines.splice(i, 1);
        }
      } else if (s.progress > 0) {
        s.progress = Math.max(0, s.progress - dt * 0.35);
      }
    }
  }

  private activateShrine(s: RiskShrine): void {
    achievements.unlock('np_shrine');
    this.sound.playEvolution();
    this.addShockwave(s.x, s.y, 180, s.color, 0.45, 4);
    this.triggerShake(0.25, 6);

    if (s.kind === 'blood') {
      const hpLoss = Math.max(1, Math.floor(this.player.hp * 0.25));
      this.player.hp = Math.max(1, this.player.hp - hpLoss);
      this.player.shrineDamageBonus += 0.22;
      this.refreshPlayerStats(false);
      this.callbacks.onBanner(`🩸 血祭完成: 牺牲 ${hpLoss} HP → 永久伤害 +22%！`, '#ff2442');
    } else if (s.kind === 'greed') {
      this.player.shrineCurseStacks += 1;
      this.runShards += Math.round(25 * this.threatDef.rewardMult);
      this.refreshPlayerStats(false);
      this.callbacks.onBanner('◆ 贪婪契约: 敌潮强化 +18%，积分与碎片 +35%！', '#ffd23f');
    } else {
      for (let k = 0; k < 2; k++) {
        this.spawnElite();
      }
      this.pickups.push({
        id: this.nextId++,
        kind: 'chest',
        x: s.x,
        y: s.y,
        value: 1,
        magnetized: false,
        bobPhase: 0,
      });
      this.callbacks.onBanner('⚔️ 试炼开启: 双精英降临 & 进化宝箱已投放！', '#ff7a00');
    }
  }

  private spawnEncirclementRing(): void {
    const scale = this.getDifficultyScale() * 0.9;
    const count = 16 + this.threatLevel * 2;
    const ringRadius = Math.min(this.viewportW, this.viewportH) * 0.48 + 90;
    for (let i = 0; i < count; i++) {
      const ang = (Math.PI * 2 * i) / count;
      const kind: EnemyKind = i % 4 === 0 ? 'bomber' : 'dart';
      this.enemies.push(
        this.createEnemy(
          kind,
          this.player.x + Math.cos(ang) * ringRadius,
          this.player.y + Math.sin(ang) * ringRadius,
          scale,
          false
        )
      );
    }
    this.sound.playBossWarning();
    this.callbacks.onBanner('🔴 围杀环展开！突破包围圈！', '#ff2442');
  }

  private updateSpawning(dt: number): void {
    const [b1, b2, b3, b4] = this.modeDef.bossTimes;

    if (!this.endlessMode) {
      if (this.elapsed >= b1 && !this.spawnedBossMilestones.has(1)) {
        this.spawnedBossMilestones.add(1);
        this.spawnBoss('sentinelBoss');
      } else if (this.elapsed >= b2 && !this.spawnedBossMilestones.has(2)) {
        this.spawnedBossMilestones.add(2);
        this.spawnBoss('prismBoss');
      } else if (this.elapsed >= b3 && !this.spawnedBossMilestones.has(3)) {
        this.spawnedBossMilestones.add(3);
        this.spawnBoss('hydraBoss');
      } else if (this.elapsed >= b4 && !this.spawnedBossMilestones.has(4)) {
        this.spawnedBossMilestones.add(4);
        this.spawnBoss('omegaBoss');
      }
    } else {
      this.endlessBossTimer -= dt;
      if (this.endlessBossTimer <= 0) {
        this.endlessBossTimer = 75;
        const pool: EnemyKind[] = ['sentinelBoss', 'prismBoss', 'hydraBoss', 'omegaBoss'];
        const pick = pool[Math.floor(Math.random() * pool.length)];
        this.spawnBoss(pick);
      }
    }

    // Encirclement Swarm Ring event
    this.swarmRingTimer -= dt;
    if (this.swarmRingTimer <= 0) {
      this.swarmRingTimer = this.gameModeId === 'blitz' ? 38 : Math.max(42, 66 - this.threatLevel * 5);
      this.spawnEncirclementRing();
    }

    // Periodic elite
    this.eliteTimer -= dt;
    if (this.eliteTimer <= 0) {
      this.eliteTimer =
        this.gameModeId === 'blitz'
          ? 22
          : this.gameModeId === 'inferno'
            ? 25
            : Math.max(24, 42 - this.elapsed * 0.03);
      this.spawnElite();
      if ((this.gameModeId === 'inferno' || this.threatLevel >= 3) && this.elapsed > 100) {
        this.spawnElite();
      }
    }

    // Regular wave spawns
    this.spawnTimer -= dt;
    const progress = this.elapsed / this.modeDef.durationSeconds;
    const maxEnemies = this.endlessMode
      ? 200
      : Math.min(190, 48 + Math.floor(progress * 125) + this.threatLevel * 12);

    if (this.spawnTimer <= 0 && this.enemies.length < maxEnemies) {
      const interval = Math.max(
        0.12,
        (0.72 - progress * 0.54) * (1 - this.threatLevel * 0.06)
      );
      this.spawnTimer = interval;

      const batchCount = progress < 0.18 ? 3 : progress < 0.45 ? 4 : progress < 0.72 ? 5 : 7;
      for (let i = 0; i < batchCount; i++) {
        this.spawnRegularEnemy(progress);
      }
    }
  }

  private getDifficultyScale(): number {
    const effectiveMinutes = (this.elapsed / this.modeDef.durationSeconds) * 10;
    const baseScale =
      1.15 +
      effectiveMinutes * 0.56 +
      Math.pow(Math.max(0, effectiveMinutes - 1.0), 1.75) * 0.28;
    const endlessBoost = this.endlessMode
      ? Math.pow(Math.max(0, effectiveMinutes - 10), 1.5) * 0.85
      : 0;
    const curseMult = 1 + this.player.shrineCurseStacks * 0.2;
    return (baseScale + endlessBoost) * this.modeDef.enemyHpMult * this.threatDef.enemyHpMult * curseMult;
  }

  private getSpawnPosition(distanceOffset = 0): { x: number; y: number } {
    const angle = Math.random() * Math.PI * 2;
    const baseDist = Math.max(this.viewportW, this.viewportH) * 0.55 + 85 + distanceOffset;
    return {
      x: this.player.x + Math.cos(angle) * baseDist,
      y: this.player.y + Math.sin(angle) * baseDist,
    };
  }

  private spawnRegularEnemy(progress: number): void {
    const pos = this.getSpawnPosition(Math.random() * 80);
    const scale = this.getDifficultyScale();

    let kind: EnemyKind = 'drone';
    const r = Math.random();
    if (progress < 0.14) {
      if (r < 0.52) kind = 'drone';
      else if (r < 0.82) kind = 'dart';
      else kind = 'shooter';
    } else if (progress < 0.38) {
      if (r < 0.22) kind = 'drone';
      else if (r < 0.44) kind = 'dart';
      else if (r < 0.6) kind = 'tank';
      else if (r < 0.76) kind = 'shooter';
      else if (r < 0.88) kind = 'bomber';
      else kind = 'sniper';
    } else if (progress < 0.7) {
      if (r < 0.14) kind = 'dart';
      else if (r < 0.28) kind = 'tank';
      else if (r < 0.44) kind = 'shooter';
      else if (r < 0.56) kind = 'splitter';
      else if (r < 0.7) kind = 'charger';
      else if (r < 0.82) kind = 'bomber';
      else if (r < 0.93) kind = 'sniper';
      else kind = 'warden';
    } else {
      if (r < 0.14) kind = 'tank';
      else if (r < 0.3) kind = 'shooter';
      else if (r < 0.42) kind = 'splitter';
      else if (r < 0.56) kind = 'charger';
      else if (r < 0.72) kind = 'bomber';
      else if (r < 0.88) kind = 'sniper';
      else kind = 'warden';
    }

    this.enemies.push(this.createEnemy(kind, pos.x, pos.y, scale, false));
  }

  private spawnElite(): void {
    const scale = this.getDifficultyScale() * 1.2;
    const pool: EnemyKind[] =
      this.elapsed < 70 ? ['tank', 'shooter', 'charger'] : ['tank', 'shooter', 'charger', 'sniper', 'warden'];
    const kind = pool[Math.floor(Math.random() * pool.length)];
    const pos = this.getSpawnPosition(60);
    const enemy = this.createEnemy(kind, pos.x, pos.y, scale, true);
    this.enemies.push(enemy);
    this.callbacks.onBanner('⚠️ 精英单位接近 // ELITE DETECTED', '#ffd23f');
  }

  private spawnBoss(kind: EnemyKind): void {
    const scale = this.getDifficultyScale() * 0.92;
    const pos = this.getSpawnPosition(100);
    const boss = this.createEnemy(kind, pos.x, pos.y, scale, true);
    this.enemies.push(boss);
    this.activeBoss = boss;
    this.sound.playBossWarning();
    this.triggerShake(0.4, 8);
    this.callbacks.onBanner(`☠️ BOSS 降临: ${boss.bossTitle ?? 'UNKNOWN'}`, '#ff2442');
  }

  private createEnemy(
    kind: EnemyKind,
    x: number,
    y: number,
    scale: number,
    isElite: boolean
  ): Enemy {
    const curseSpd = 1 + this.player.shrineCurseStacks * 0.08;
    const spdMult =
      this.modeDef.enemySpeedMult *
      this.threatDef.enemySpeedMult *
      curseSpd *
      (1 + Math.min(0.22, (this.elapsed / this.modeDef.durationSeconds) * 0.18));
    const dmgMult =
      this.modeDef.enemyDamageMult *
      this.threatDef.enemyDmgMult *
      (1 + Math.min(1.0, (this.elapsed / this.modeDef.durationSeconds) * 0.75));

    let radius = 14;
    let hp = 28 * scale;
    let speed = 112;
    let damage = 13;
    let xpValue = 3;
    let shardChance = 0.08;
    let scoreValue = 25;
    let color = '#ff2442';
    let accent = '#ff8fa3';
    let isBoss = false;
    let bossTitle: string | undefined;

    switch (kind) {
      case 'drone':
        radius = 13;
        hp = 28 * scale;
        speed = 116 + Math.random() * 14;
        damage = 12;
        xpValue = 3;
        scoreValue = 20;
        color = '#ff2442';
        accent = '#ff99a8';
        break;
      case 'dart':
        radius = 11;
        hp = 20 * scale;
        speed = 148 + Math.random() * 14;
        damage = 14;
        xpValue = 4;
        scoreValue = 30;
        color = '#ff5232';
        accent = '#ffb4a2';
        break;
      case 'tank':
        radius = 22;
        hp = 115 * scale;
        speed = 82;
        damage = 22;
        xpValue = 8;
        shardChance = 0.2;
        scoreValue = 65;
        color = '#d91642';
        accent = '#ff758f';
        break;
      case 'shooter':
        radius = 16;
        hp = 54 * scale;
        speed = 94;
        damage = 16;
        xpValue = 6;
        shardChance = 0.14;
        scoreValue = 60;
        color = '#ff3d5a';
        accent = '#ffffff';
        break;
      case 'splitter':
        radius = 19;
        hp = 72 * scale;
        speed = 102;
        damage = 16;
        xpValue = 6;
        shardChance = 0.15;
        scoreValue = 55;
        color = '#e6224d';
        accent = '#ffa6b9';
        break;
      case 'miniSplitter':
        radius = 10;
        hp = 18 * scale;
        speed = 152;
        damage = 11;
        xpValue = 2;
        scoreValue = 15;
        color = '#ff4d6d';
        accent = '#ffd6de';
        break;
      case 'charger':
        radius = 17;
        hp = 82 * scale;
        speed = 126;
        damage = 25;
        xpValue = 7;
        shardChance = 0.18;
        scoreValue = 80;
        color = '#ff6b2b';
        accent = '#ffd23f';
        break;
      case 'bomber':
        radius = 15;
        hp = 42 * scale;
        speed = 142;
        damage = 30;
        xpValue = 6;
        shardChance = 0.16;
        scoreValue = 70;
        color = '#ff7a00';
        accent = '#fff1a8';
        break;
      case 'sniper':
        radius = 16;
        hp = 58 * scale;
        speed = 88;
        damage = 30;
        xpValue = 9;
        shardChance = 0.22;
        scoreValue = 95;
        color = '#ff0044';
        accent = '#ffd23f';
        break;
      case 'warden':
        radius = 21;
        hp = 130 * scale;
        speed = 84;
        damage = 20;
        xpValue = 12;
        shardChance = 0.35;
        scoreValue = 130;
        color = '#ff1e56';
        accent = '#ffd23f';
        break;
      case 'sentinelBoss':
        radius = 38;
        hp = 1650 * scale;
        speed = 98;
        damage = 26;
        xpValue = 60;
        shardChance = 1;
        scoreValue = 1300;
        color = '#ff2442';
        accent = '#ffd23f';
        isBoss = true;
        bossTitle = 'SENTINEL CORE // 哨兵核心';
        break;
      case 'prismBoss':
        radius = 42;
        hp = 3300 * scale;
        speed = 112;
        damage = 30;
        xpValue = 90;
        shardChance = 1;
        scoreValue = 2400;
        color = '#ff1744';
        accent = '#ffffff';
        isBoss = true;
        bossTitle = 'PRISM WARDEN // 棱镜守望者';
        break;
      case 'hydraBoss':
        radius = 46;
        hp = 5400 * scale;
        speed = 104;
        damage = 34;
        xpValue = 130;
        shardChance = 1;
        scoreValue = 3800;
        color = '#ff0044';
        accent = '#ff9900';
        isBoss = true;
        bossTitle = 'VOID HYDRA // 虚空九头蛇';
        break;
      case 'omegaBoss':
        radius = 56;
        hp = 9600 * scale;
        speed = 110;
        damage = 42;
        xpValue = 250;
        shardChance = 1;
        scoreValue = 7000;
        color = '#ff0033';
        accent = '#ffd23f';
        isBoss = true;
        bossTitle = 'OMEGA OVERLORD // 欧米茄主宰';
        break;
    }

    if (isElite && !isBoss) {
      radius *= 1.38;
      hp *= 5.8;
      damage = Math.round(damage * 1.45);
      xpValue *= 5;
      scoreValue *= 6;
      shardChance = 1;
      accent = '#ffd23f';
    }

    return {
      id: this.nextId++,
      kind,
      x,
      y,
      vx: 0,
      vy: 0,
      radius,
      hp,
      maxHp: hp,
      speed: speed * spdMult,
      damage: Math.round(damage * dmgMult),
      xpValue,
      shardChance,
      scoreValue,
      color,
      accent,
      isElite,
      isBoss,
      bossTitle,
      enraged: false,
      hitFlash: 0,
      slowTimer: 0,
      angle: 0,
      attackTimer: 1.4 + Math.random() * 1.2,
      attackState: 0,
      telegraphTimer: 0,
      dashTargetX: 0,
      dashTargetY: 0,
      empTickTimer: 0,
      orbitalHitCooldowns: new Map(),
    };
  }

  private updateWeapons(dt: number): void {
    this.orbitalAngle += dt * (this.player.overclockActiveTimer > 0 ? 4.4 : 3.0);
    this.empAuraRadius = 0;
    this.empEvolved = false;
    this.empPulsePhase += dt * 3.2;

    for (const w of this.player.weapons) {
      if (w.id === 'orbital') {
        this.updateOrbitalWeapon(w, dt);
        continue;
      }
      if (w.id === 'emp') {
        this.updateEmpWeapon(w, dt);
        continue;
      }

      w.cooldownTimer -= dt;
      if (w.cooldownTimer <= 0) {
        this.fireWeapon(w);
      }
    }
  }

  private fireWeapon(w: WeaponInstance): void {
    const lvl = w.level;
    const evolved = w.evolved;
    const cdMult = this.getEffectiveCooldownMult();
    const dmgMult = this.getEffectiveDamageMult();
    const areaMult = this.stats.areaMult;
    const spdMult = this.stats.projectileSpeedMult;
    const bonusProj = this.stats.bonusProjectiles;

    if (w.id === 'pulse') {
      const baseCd = evolved ? 0.16 : Math.max(0.3, 0.56 - (lvl - 1) * 0.05);
      w.cooldownTimer = baseCd * cdMult;
      const count = (evolved ? 2 : lvl >= 5 ? 3 : lvl >= 3 ? 2 : 1) + bonusProj;
      const baseDmg = evolved ? 44 : 19 + (lvl - 1) * 6.5;
      const aim = this.getAimDirection();
      const baseAngle = Math.atan2(aim.y, aim.x);
      const spread = evolved ? 0.08 : 0.13;

      for (let i = 0; i < count; i++) {
        const offset = (i - (count - 1) / 2) * spread;
        const ang = baseAngle + offset;
        const speed = (evolved ? 920 : 660) * spdMult;
        const crit = Math.random() < (evolved ? 0.34 : lvl >= 5 ? 0.2 : 0.1);
        this.projectiles.push({
          id: this.nextId++,
          fromPlayer: true,
          weaponId: 'pulse',
          kind: evolved ? 'rail' : 'pulse',
          x: this.player.x + Math.cos(ang) * 18,
          y: this.player.y + Math.sin(ang) * 18,
          vx: Math.cos(ang) * speed,
          vy: Math.sin(ang) * speed,
          radius: (evolved ? 8 : 5.5) * areaMult,
          damage: baseDmg * dmgMult * (crit ? 1.7 : 1),
          color: evolved ? WEAPONS.pulse.evolvedColor : WEAPONS.pulse.color,
          pierce: evolved ? 5 : lvl >= 5 ? 3 : lvl >= 3 ? 2 : 1,
          life: evolved ? 0.85 : 1.0,
          maxLife: evolved ? 0.85 : 1.0,
          hitIds: new Set(),
          crit,
          angle: ang,
          trail: [],
        });
      }
      this.sound.playShoot(evolved);
    } else if (w.id === 'arc') {
      const baseCd = evolved ? 0.78 : Math.max(1.0, 1.6 - (lvl - 1) * 0.13);
      w.cooldownTimer = baseCd * cdMult;
      const maxTargets = (evolved ? 10 : 3 + (lvl - 1) * 2) + bonusProj;
      const baseDmg = evolved ? 62 : 24 + (lvl - 1) * 9.5;
      const jumpRange = (evolved ? 330 : 210 + lvl * 20) * areaMult;

      const first = this.findNearestEnemy(this.player.x, this.player.y, 440 * areaMult);
      if (!first) {
        w.cooldownTimer = 0.25;
        return;
      }

      const hitSet = new Set<number>();
      let currX = this.player.x;
      let currY = this.player.y;
      let current: Enemy | null = first;
      const points: Array<{ x: number; y: number }> = [{ x: currX, y: currY }];

      for (let step = 0; step < maxTargets && current; step++) {
        hitSet.add(current.id);
        points.push({ x: current.x, y: current.y });
        const crit = Math.random() < (evolved ? 0.26 : 0.12);
        this.damageEnemy(current, baseDmg * dmgMult * (crit ? 1.65 : 1), crit, 'arc', 0, 0);
        if (evolved || lvl >= 5) {
          current.slowTimer = Math.max(current.slowTimer, evolved ? 1.0 : 0.45);
          this.addShockwave(current.x, current.y, evolved ? 38 : 24, evolved ? '#ffd23f' : '#7df9ff', 0.18, 2);
        }
        currX = current.x;
        currY = current.y;
        current = this.findNearestEnemy(currX, currY, jumpRange, hitSet);
      }

      this.arcs.push({
        points,
        color: evolved ? WEAPONS.arc.evolvedColor : WEAPONS.arc.color,
        life: 0.2,
        maxLife: 0.2,
        width: evolved ? 3.5 : 2.2,
      });
      this.sound.playArc();
    } else if (w.id === 'seeker') {
      const baseCd = evolved ? 0.94 : Math.max(1.22, 1.9 - (lvl - 1) * 0.14);
      w.cooldownTimer = baseCd * cdMult;
      const count = (evolved ? 5 : 2 + Math.floor((lvl - 1) * 0.85)) + bonusProj;
      const baseDmg = evolved ? 58 : 26 + (lvl - 1) * 8.5;

      for (let i = 0; i < count; i++) {
        const ang = (Math.PI * 2 * i) / count + Math.random() * 0.3;
        const speed = (evolved ? 420 : 340) * spdMult;
        this.projectiles.push({
          id: this.nextId++,
          fromPlayer: true,
          weaponId: 'seeker',
          kind: evolved ? 'torpedo' : 'seeker',
          x: this.player.x,
          y: this.player.y,
          vx: Math.cos(ang) * speed,
          vy: Math.sin(ang) * speed,
          radius: (evolved ? 9 : 6.5) * areaMult,
          damage: baseDmg * dmgMult,
          color: evolved ? WEAPONS.seeker.evolvedColor : WEAPONS.seeker.color,
          pierce: 1,
          life: 2.6,
          maxLife: 2.6,
          hitIds: new Set(),
          crit: false,
          angle: ang,
          trail: [],
        });
      }
      this.sound.playShoot(evolved);
    } else if (w.id === 'chakram') {
      const baseCd = evolved ? 1.18 : Math.max(1.4, 2.05 - (lvl - 1) * 0.15);
      w.cooldownTimer = baseCd * cdMult;
      const count = (evolved ? 3 : lvl >= 5 ? 3 : lvl >= 3 ? 2 : 1) + bonusProj;
      const baseDmg = evolved ? 54 : 25 + (lvl - 1) * 8.5;
      const aim = this.getAimDirection();
      const baseAng = Math.atan2(aim.y, aim.x);

      for (let i = 0; i < count; i++) {
        const offset = (i - (count - 1) / 2) * 0.36;
        const ang = baseAng + offset;
        const speed = (evolved ? 540 : 450) * spdMult;
        this.projectiles.push({
          id: this.nextId++,
          fromPlayer: true,
          weaponId: 'chakram',
          kind: evolved ? 'voidDisc' : 'chakram',
          x: this.player.x,
          y: this.player.y,
          vx: Math.cos(ang) * speed,
          vy: Math.sin(ang) * speed,
          radius: (evolved ? 20 : 14 + lvl * 1.2) * areaMult,
          damage: baseDmg * dmgMult,
          color: evolved ? WEAPONS.chakram.evolvedColor : WEAPONS.chakram.color,
          pierce: 999,
          life: 2.2,
          maxLife: 2.2,
          hitIds: new Set(),
          crit: evolved || lvl >= 5,
          angle: ang,
          returnPhase: 0,
          startX: this.player.x,
          startY: this.player.y,
          trail: [],
        });
      }
      this.sound.playShoot(evolved);
    }
  }

  public getOrbitalBlades(): Array<{ x: number; y: number; radius: number; color: string; evolved: boolean; angle: number }> {
    const w = this.player.weapons.find((item) => item.id === 'orbital');
    if (!w) return [];
    const blades: Array<{ x: number; y: number; radius: number; color: string; evolved: boolean; angle: number }> = [];
    const areaMult = this.stats.areaMult;
    const bonus = this.stats.bonusProjectiles;

    if (w.evolved) {
      const innerCount = 4 + bonus;
      const outerCount = 5 + bonus;
      const innerR = 72 * areaMult;
      const outerR = 130 * areaMult;
      for (let i = 0; i < innerCount; i++) {
        const a = this.orbitalAngle * 1.85 + (Math.PI * 2 * i) / innerCount;
        blades.push({
          x: this.player.x + Math.cos(a) * innerR,
          y: this.player.y + Math.sin(a) * innerR,
          radius: 15 * areaMult,
          color: WEAPONS.orbital.evolvedColor,
          evolved: true,
          angle: a,
        });
      }
      for (let i = 0; i < outerCount; i++) {
        const a = -this.orbitalAngle * 1.45 + (Math.PI * 2 * i) / outerCount;
        blades.push({
          x: this.player.x + Math.cos(a) * outerR,
          y: this.player.y + Math.sin(a) * outerR,
          radius: 17 * areaMult,
          color: '#7df9ff',
          evolved: true,
          angle: a,
        });
      }
    } else {
      const count = 1 + w.level + bonus;
      const orbitR = (76 + w.level * 7) * areaMult;
      const speedFactor = 1 + (w.level - 1) * 0.14;
      for (let i = 0; i < count; i++) {
        const a = this.orbitalAngle * speedFactor + (Math.PI * 2 * i) / count;
        blades.push({
          x: this.player.x + Math.cos(a) * orbitR,
          y: this.player.y + Math.sin(a) * orbitR,
          radius: (12 + w.level * 1.1) * areaMult,
          color: WEAPONS.orbital.color,
          evolved: false,
          angle: a,
        });
      }
    }
    return blades;
  }

  private updateOrbitalWeapon(w: WeaponInstance, dt: number): void {
    const blades = this.getOrbitalBlades();
    const baseDmg = w.evolved ? 38 : 15 + (w.level - 1) * 5;
    const dmg = baseDmg * this.getEffectiveDamageMult();
    const hitCd = w.evolved ? 0.25 : 0.38;

    for (const enemy of this.enemies) {
      for (const [k, v] of enemy.orbitalHitCooldowns) {
        if (v - dt <= 0) enemy.orbitalHitCooldowns.delete(k);
        else enemy.orbitalHitCooldowns.set(k, v - dt);
      }

      for (let bi = 0; bi < blades.length; bi++) {
        if (enemy.orbitalHitCooldowns.has(bi)) continue;
        const b = blades[bi];
        const dx = enemy.x - b.x;
        const dy = enemy.y - b.y;
        const r = enemy.radius + b.radius;
        if (dx * dx + dy * dy <= r * r) {
          enemy.orbitalHitCooldowns.set(bi, hitCd);
          const len = Math.hypot(dx, dy) || 1;
          const kb = enemy.isBoss || enemy.isElite || enemy.kind === 'tank' ? 10 : w.evolved ? 85 : 55;
          this.damageEnemy(enemy, dmg, w.evolved && Math.random() < 0.22, 'orbital', (dx / len) * kb, (dy / len) * kb);
        }
      }
    }
  }

  private updateEmpWeapon(w: WeaponInstance, dt: number): void {
    const areaMult = this.stats.areaMult;
    const radius = (w.evolved ? 180 : 84 + (w.level - 1) * 15) * areaMult;
    this.empAuraRadius = radius;
    this.empEvolved = w.evolved;

    const tickInterval = (w.evolved ? 0.26 : Math.max(0.36, 0.56 - (w.level - 1) * 0.04)) * this.getEffectiveCooldownMult();
    const dmg = (w.evolved ? 30 : 9.5 + (w.level - 1) * 4.2) * this.getEffectiveDamageMult();

    for (const enemy of this.enemies) {
      const dx = enemy.x - this.player.x;
      const dy = enemy.y - this.player.y;
      const distSq = dx * dx + dy * dy;
      const r = radius + enemy.radius;
      if (distSq <= r * r) {
        if (!enemy.isBoss) {
          enemy.slowTimer = Math.max(enemy.slowTimer, w.evolved ? 0.45 : 0.25);
        }
        enemy.empTickTimer -= dt;
        if (enemy.empTickTimer <= 0) {
          enemy.empTickTimer = tickInterval;
          const killed = this.damageEnemy(enemy, dmg, false, 'emp', 0, 0);
          if (killed && w.evolved) {
            this.empHealCounter++;
            if (this.empHealCounter >= 8) {
              this.empHealCounter = 0;
              this.healPlayer(2);
            }
          }
        }
      }
    }
  }

  private updateProjectiles(dt: number): void {
    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const p = this.projectiles[i];
      p.life -= dt;
      if (p.life <= 0) {
        this.projectiles.splice(i, 1);
        continue;
      }

      if (p.kind === 'seeker' || p.kind === 'torpedo') {
        const target = this.findNearestEnemy(p.x, p.y, 600);
        if (target) {
          const desiredAngle = Math.atan2(target.y - p.y, target.x - p.x);
          const currentAngle = Math.atan2(p.vy, p.vx);
          let diff = desiredAngle - currentAngle;
          while (diff > Math.PI) diff -= Math.PI * 2;
          while (diff < -Math.PI) diff += Math.PI * 2;
          const turnRate = (p.kind === 'torpedo' ? 7.5 : 5.4) * dt;
          const newAngle = currentAngle + Math.max(-turnRate, Math.min(turnRate, diff));
          const spd = Math.hypot(p.vx, p.vy);
          p.vx = Math.cos(newAngle) * spd;
          p.vy = Math.sin(newAngle) * spd;
          p.angle = newAngle;
        }
      }

      if (p.kind === 'chakram' || p.kind === 'voidDisc') {
        p.angle += dt * 14;
        const progress = 1 - p.life / p.maxLife;
        if (progress > 0.38) {
          const dx = this.player.x - p.x;
          const dy = this.player.y - p.y;
          const len = Math.hypot(dx, dy) || 1;
          const pull = (p.kind === 'voidDisc' ? 1150 : 920) * dt;
          p.vx += (dx / len) * pull;
          p.vy += (dy / len) * pull;
          const spd = Math.hypot(p.vx, p.vy);
          const maxSpd = p.kind === 'voidDisc' ? 680 : 580;
          if (spd > maxSpd) {
            p.vx = (p.vx / spd) * maxSpd;
            p.vy = (p.vy / spd) * maxSpd;
          }
          if (progress > 0.55 && len < 26) {
            this.projectiles.splice(i, 1);
            continue;
          }
        }
        if (p.kind === 'voidDisc' && Math.random() < dt * 12) {
          this.voidTrails.push({
            x: p.x,
            y: p.y,
            radius: 24 * this.stats.areaMult,
            damage: p.damage * 0.34,
            life: 1.5,
            maxLife: 1.5,
            tickTimer: 0,
            color: '#ffd23f',
          });
        }
      }

      p.x += p.vx * dt;
      p.y += p.vy * dt;

      if (p.trail.length > 5) p.trail.shift();
      p.trail.push({ x: p.x, y: p.y });

      if (p.fromPlayer) {
        let destroyed = false;
        for (const enemy of this.enemies) {
          if (p.hitIds.has(enemy.id)) continue;
          const dx = enemy.x - p.x;
          const dy = enemy.y - p.y;
          const r = enemy.radius + p.radius;
          if (dx * dx + dy * dy <= r * r) {
            p.hitIds.add(enemy.id);

            if (p.kind === 'seeker' || p.kind === 'torpedo') {
              const blastR = (p.kind === 'torpedo' ? 100 : 65) * this.stats.areaMult;
              this.addShockwave(p.x, p.y, blastR, p.color, 0.24, 2.5);
              this.spawnParticles(p.x, p.y, p.color, p.kind === 'torpedo' ? 10 : 7, 200);
              for (const other of this.enemies) {
                const odx = other.x - p.x;
                const ody = other.y - p.y;
                if (odx * odx + ody * ody <= (blastR + other.radius) * (blastR + other.radius)) {
                  this.damageEnemy(other, p.damage, p.crit, 'seeker', 0, 0);
                }
              }
              destroyed = true;
              break;
            } else {
              const spd = Math.hypot(p.vx, p.vy) || 1;
              const kb = enemy.isBoss || enemy.isElite ? 8 : 42;
              this.damageEnemy(
                enemy,
                p.damage,
                p.crit,
                p.weaponId ?? 'pulse',
                (p.vx / spd) * kb,
                (p.vy / spd) * kb
              );
              if (p.kind === 'rail') {
                this.addShockwave(enemy.x, enemy.y, 24, p.color, 0.14, 2);
              }
              p.pierce -= 1;
              if (p.pierce <= 0) {
                destroyed = true;
                break;
              }
            }
          }
        }
        if (destroyed) this.projectiles.splice(i, 1);
      } else {
        const dx = this.player.x - p.x;
        const dy = this.player.y - p.y;
        const r = this.player.radius + p.radius - 3;
        if (dx * dx + dy * dy <= r * r) {
          this.damagePlayer(p.damage);
          this.projectiles.splice(i, 1);
        }
      }
    }
  }

  private updateVoidTrails(dt: number): void {
    for (let i = this.voidTrails.length - 1; i >= 0; i--) {
      const t = this.voidTrails[i];
      t.life -= dt;
      if (t.life <= 0) {
        this.voidTrails.splice(i, 1);
        continue;
      }
      t.tickTimer -= dt;
      if (t.tickTimer <= 0) {
        t.tickTimer = 0.25;
        for (const enemy of this.enemies) {
          const dx = enemy.x - t.x;
          const dy = enemy.y - t.y;
          const r = enemy.radius + t.radius;
          if (dx * dx + dy * dy <= r * r) {
            this.damageEnemy(enemy, t.damage, false, 'chakram', 0, 0);
          }
        }
      }
    }
  }

  private updateEnemies(dt: number): void {
    const progress = this.elapsed / this.modeDef.durationSeconds;
    const bSpd = this.threatDef.bulletSpeedMult;

    // Collect active wardens for speed-aura boost
    const wardens = this.enemies.filter((e) => e.kind === 'warden' && e.hp > 0);

    for (let i = this.enemies.length - 1; i >= 0; i--) {
      const e = this.enemies[i];
      if (e.hp <= 0) {
        this.handleEnemyDeath(e);
        this.enemies.splice(i, 1);
        continue;
      }

      if (e.hitFlash > 0) e.hitFlash = Math.max(0, e.hitFlash - dt * 6);
      if (e.slowTimer > 0) e.slowTimer = Math.max(0, e.slowTimer - dt);

      const dx = this.player.x - e.x;
      const dy = this.player.y - e.y;
      const dist = Math.hypot(dx, dy) || 1;

      if (!e.isBoss && dist > 1750) {
        const pos = this.getSpawnPosition(20);
        e.x = pos.x;
        e.y = pos.y;
        continue;
      }

      let wardenBoost = 1;
      if (e.kind !== 'warden' && wardens.length > 0) {
        for (const wd of wardens) {
          const wdx = e.x - wd.x;
          const wdy = e.y - wd.y;
          if (wdx * wdx + wdy * wdy <= 200 * 200) {
            wardenBoost = 1.35;
            break;
          }
        }
      }

      const slowFactor =
        e.slowTimer > 0 ? (e.isElite ? 0.88 : this.empEvolved ? 0.65 : 0.8) : 1;
      // Hard speed cap: normal pursuing enemies never outrun the player's base movement speed
      const maxChaseSpd = this.stats.moveSpeed * (e.kind === 'dart' || e.kind === 'bomber' ? 0.9 : 0.84);
      const moveSpd = Math.min(maxChaseSpd, e.speed * slowFactor * wardenBoost);
      e.angle = Math.atan2(dy, dx);

      if (e.kind === 'shooter') {
        const stopDist = 260;
        if (dist > stopDist) {
          e.vx = (dx / dist) * moveSpd;
          e.vy = (dy / dist) * moveSpd;
        } else {
          e.vx *= 0.88;
          e.vy *= 0.88;
        }
        e.attackTimer -= dt;
        if (e.attackTimer <= 0 && dist < 640) {
          e.attackTimer = Math.max(1.3, 2.2 - progress * 0.7);
          const aim = Math.atan2(dy, dx);
          if (progress > 0.35 || e.isElite || this.threatLevel >= 2) {
            for (let k = -1; k <= 1; k++) {
              this.fireEnemyOrb(e.x, e.y, aim + k * 0.2, 275 * bSpd, e.damage, '#ff2442', 8);
            }
          } else {
            this.fireEnemyOrb(e.x, e.y, aim, 265 * bSpd, e.damage, '#ff2442', 8);
          }
        }
      } else if (e.kind === 'warden') {
        const stopDist = 240;
        if (dist > stopDist) {
          e.vx = (dx / dist) * moveSpd;
          e.vy = (dy / dist) * moveSpd;
        } else {
          e.vx *= 0.88;
          e.vy *= 0.88;
        }
        e.attackTimer -= dt;
        if (e.attackTimer <= 0 && dist < 600) {
          e.attackTimer = 2.4;
          for (let k = 0; k < 6; k++) {
            this.fireEnemyOrb(e.x, e.y, this.elapsed + (Math.PI * 2 * k) / 6, 220 * bSpd, e.damage, '#ff2442', 8);
          }
        }
      } else if (e.kind === 'sniper') {
        const stopDist = 360;
        if (e.attackState === 0) {
          if (dist > stopDist) {
            e.vx = (dx / dist) * moveSpd;
            e.vy = (dy / dist) * moveSpd;
          } else {
            e.vx *= 0.85;
            e.vy *= 0.85;
          }
          e.attackTimer -= dt;
          if (e.attackTimer <= 0 && dist < 700) {
            e.attackState = 1;
            e.telegraphTimer = Math.max(0.55, 0.8 - this.threatLevel * 0.05);
            e.dashTargetX = dx / dist;
            e.dashTargetY = dy / dist;
          }
        } else {
          e.vx *= 0.7;
          e.vy *= 0.7;
          e.telegraphTimer -= dt;
          this.telegraphs.push({
            x1: e.x,
            y1: e.y,
            x2: e.x + e.dashTargetX * 780,
            y2: e.y + e.dashTargetY * 780,
            color: '#ff2442',
            progress: 1 - Math.max(0, e.telegraphTimer / 0.8),
          });
          if (e.telegraphTimer <= 0) {
            const ang = Math.atan2(e.dashTargetY, e.dashTargetX);
            this.fireEnemyOrb(e.x, e.y, ang, 660 * bSpd, e.damage, '#ff2442', 7, 'enemyFastBolt');
            e.attackState = 0;
            e.attackTimer = 2.3;
          }
        }
      } else if (e.kind === 'charger') {
        if (e.attackState === 0) {
          e.vx = (dx / dist) * moveSpd;
          e.vy = (dy / dist) * moveSpd;
          e.attackTimer -= dt;
          if (e.attackTimer <= 0 && dist < 410) {
            e.attackState = 1;
            e.telegraphTimer = 0.42;
            e.dashTargetX = dx / dist;
            e.dashTargetY = dy / dist;
          }
        } else if (e.attackState === 1) {
          e.vx *= 0.75;
          e.vy *= 0.75;
          e.telegraphTimer -= dt;
          this.telegraphs.push({
            x1: e.x,
            y1: e.y,
            x2: e.x + e.dashTargetX * 310,
            y2: e.y + e.dashTargetY * 310,
            color: '#ff7a00',
            progress: 1 - Math.max(0, e.telegraphTimer / 0.42),
          });
          if (e.telegraphTimer <= 0) {
            e.attackState = 2;
            e.attackTimer = 0.55;
          }
        } else {
          e.vx = e.dashTargetX * moveSpd * 3.4;
          e.vy = e.dashTargetY * moveSpd * 3.4;
          e.attackTimer -= dt;
          if (e.attackTimer <= 0) {
            e.attackState = 0;
            e.attackTimer = 2.3;
          }
        }
      } else if (e.kind === 'bomber') {
        e.vx = (dx / dist) * moveSpd;
        e.vy = (dy / dist) * moveSpd;
        if (dist < 64) {
          this.detonateBomber(e);
          this.enemies.splice(i, 1);
          continue;
        }
      } else if (e.isBoss) {
        this.updateBossAI(e, dx, dy, dist, moveSpd, dt, bSpd);
      } else {
        e.vx = (dx / dist) * moveSpd;
        e.vy = (dy / dist) * moveSpd;
      }

      e.x += e.vx * dt;
      e.y += e.vy * dt;

      if (i > 0) {
        const other = this.enemies[i - 1];
        const sdx = e.x - other.x;
        const sdy = e.y - other.y;
        const minDist = e.radius + other.radius;
        const dSq = sdx * sdx + sdy * sdy;
        if (dSq > 0.01 && dSq < minDist * minDist) {
          const d = Math.sqrt(dSq);
          const push = (minDist - d) * 0.35;
          e.x += (sdx / d) * push;
          e.y += (sdy / d) * push;
        }
      }

      const hitR = e.radius + this.player.radius - 3;
      if (dist <= hitR) {
        this.damagePlayer(e.damage);
      }
    }

    if (this.activeBoss && this.activeBoss.hp <= 0) {
      this.activeBoss = null;
    }
  }

  private detonateBomber(e: Enemy): void {
    const blastR = 96;
    this.addShockwave(e.x, e.y, blastR, '#ff6b2b', 0.32, 4);
    this.spawnParticles(e.x, e.y, '#ff6b2b', 16, 240);
    this.triggerShake(0.18, 5);
    const dist = Math.hypot(this.player.x - e.x, this.player.y - e.y);
    if (dist <= blastR + this.player.radius) {
      this.damagePlayer(e.damage);
    }
  }

  private updateBossAI(
    e: Enemy,
    dx: number,
    dy: number,
    dist: number,
    moveSpd: number,
    dt: number,
    bSpd: number
  ): void {
    // Enter Rage Mode below 50% HP
    if (!e.enraged && e.hp <= e.maxHp * 0.5) {
      e.enraged = true;
      this.addShockwave(e.x, e.y, 180, '#ff2442', 0.45, 5);
      this.triggerShake(0.35, 9);
      this.callbacks.onBanner(`🔥 ${e.bossTitle ?? 'BOSS'} 进入狂暴阶段！`, '#ff2442');
    }

    const rageMult = e.enraged ? 1.32 : 1.0;

    // Boss dash telegraph state
    if (e.telegraphTimer > 0) {
      e.vx *= 0.7;
      e.vy *= 0.7;
      e.telegraphTimer -= dt;
      this.telegraphs.push({
        x1: e.x,
        y1: e.y,
        x2: e.x + e.dashTargetX * 420,
        y2: e.y + e.dashTargetY * 420,
        color: '#ff2442',
        progress: 1 - Math.max(0, e.telegraphTimer / 0.65),
      });
      if (e.telegraphTimer <= 0) {
        e.vx = e.dashTargetX * moveSpd * 4.0;
        e.vy = e.dashTargetY * moveSpd * 4.0;
        e.attackTimer = 0.6;
      }
      return;
    }

    e.vx = (dx / dist) * moveSpd * (e.enraged ? 1.2 : 1);
    e.vy = (dy / dist) * moveSpd * (e.enraged ? 1.2 : 1);
    e.attackTimer -= dt * rageMult;

    if (e.attackTimer <= 0) {
      e.attackState = (e.attackState + 1) % 4;
      const aim = Math.atan2(dy, dx);

      if (e.attackState === 3) {
        // Telegraphed Boss Dash + Orbital Strike!
        e.telegraphTimer = 0.65;
        e.dashTargetX = dx / dist;
        e.dashTargetY = dy / dist;
        this.hazards.push({
          id: this.nextId++,
          x: this.player.x,
          y: this.player.y,
          radius: 84,
          timer: 1.0,
          maxTimer: 1.0,
          damage: Math.round(e.damage * 1.15),
        });
        return;
      }

      if (e.kind === 'sentinelBoss') {
        e.attackTimer = 1.9;
        const count = e.enraged ? 16 : 12;
        for (let k = 0; k < count; k++) {
          this.fireEnemyOrb(e.x, e.y, this.elapsed + (Math.PI * 2 * k) / count, 260 * bSpd, e.damage * 0.85, '#ff2442', 9);
        }
        this.addShockwave(e.x, e.y, 95, '#ff2442', 0.3, 3);
      } else if (e.kind === 'prismBoss') {
        e.attackTimer = 1.65;
        if (e.attackState === 0) {
          for (let k = -3; k <= 3; k++) {
            this.fireEnemyOrb(e.x, e.y, aim + k * 0.16, 340 * bSpd, e.damage * 0.85, '#ff2442', 9, 'enemyFastBolt');
          }
        } else {
          const count = e.enraged ? 14 : 10;
          for (let k = 0; k < count; k++) {
            this.fireEnemyOrb(e.x, e.y, aim + (Math.PI * 2 * k) / count, 270 * bSpd, e.damage * 0.8, '#ff6b2b', 9);
          }
        }
      } else if (e.kind === 'hydraBoss') {
        e.attackTimer = 1.45;
        const count = e.enraged ? 20 : 16;
        const offset = e.attackState * 0.35;
        for (let k = 0; k < count; k++) {
          this.fireEnemyOrb(e.x, e.y, offset + (Math.PI * 2 * k) / count, 275 * bSpd, e.damage * 0.8, '#ff2442', 9);
        }
      } else if (e.kind === 'omegaBoss') {
        e.attackTimer = 1.35;
        if (e.attackState === 0) {
          const count = e.enraged ? 24 : 18;
          for (let k = 0; k < count; k++) {
            this.fireEnemyOrb(e.x, e.y, (Math.PI * 2 * k) / count + this.elapsed, 285 * bSpd, e.damage * 0.85, '#ff2442', 10);
          }
          this.addShockwave(e.x, e.y, 130, '#ff2442', 0.35, 4);
        } else if (e.attackState === 1) {
          for (let k = -4; k <= 4; k++) {
            this.fireEnemyOrb(e.x, e.y, aim + k * 0.13, 380 * bSpd, e.damage * 0.9, '#ff6b2b', 9, 'enemyFastBolt');
          }
        } else {
          for (let k = 0; k < 3; k++) {
            const a = (Math.PI * 2 * k) / 3;
            this.enemies.push(
              this.createEnemy('bomber', e.x + Math.cos(a) * 75, e.y + Math.sin(a) * 75, this.getDifficultyScale() * 0.7, false)
            );
          }
        }
      }
    }
  }

  private fireEnemyOrb(
    x: number,
    y: number,
    angle: number,
    speed: number,
    damage: number,
    color: string,
    radius: number,
    kind: 'enemyOrb' | 'enemyFastBolt' = 'enemyOrb'
  ): void {
    this.projectiles.push({
      id: this.nextId++,
      fromPlayer: false,
      kind,
      x,
      y,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      radius,
      damage,
      color,
      pierce: 1,
      life: 4.2,
      maxLife: 4.2,
      hitIds: new Set(),
      crit: false,
      angle,
      trail: [],
    });
  }

  private damageEnemy(
    enemy: Enemy,
    amount: number,
    crit: boolean,
    weaponId: WeaponId,
    kbX: number,
    kbY: number
  ): boolean {
    if (enemy.hp <= 0) return false;
    const finalDmg = Math.max(1, Math.round(amount));
    enemy.hp -= finalDmg;
    enemy.hitFlash = 1;

    if (!enemy.isBoss) {
      enemy.x += kbX * 0.04;
      enemy.y += kbY * 0.04;
    }

    const w = this.player.weapons.find((item) => item.id === weaponId);
    if (w) w.totalDamage += finalDmg;

    if (this.floatingTexts.length < 60) {
      this.floatingTexts.push({
        x: enemy.x + (Math.random() - 0.5) * 16,
        y: enemy.y - enemy.radius,
        vy: -55,
        text: crit ? `${finalDmg}!` : `${finalDmg}`,
        color: crit ? '#ffd23f' : '#e0faff',
        size: crit ? 16 : 12,
        life: 0.5,
        maxLife: 0.5,
      });
    }

    this.sound.playHit(crit);
    return enemy.hp <= 0;
  }

  private handleEnemyDeath(e: Enemy): void {
    this.kills++;
    this.combo++;
    this.comboTimer = 4.2;
    if (this.kills >= 100) achievements.unlock('np_first_blood');
    if (this.kills >= 500) achievements.unlock('np_slayer');
    if (this.combo >= 50) achievements.unlock('np_combo50');
    this.score += Math.round(e.scoreValue * this.getScoreMultiplier());
    this.sound.playKill(e.isBoss);
    this.spawnParticles(e.x, e.y, e.color, e.isBoss ? 32 : e.isElite ? 16 : 7, e.isBoss ? 320 : 165);

    if (e.kind === 'bomber') {
      // Bombers detonate on death too!
      const dist = Math.hypot(this.player.x - e.x, this.player.y - e.y);
      this.addShockwave(e.x, e.y, 82, '#ff6b2b', 0.28, 3);
      if (dist <= 82 + this.player.radius) {
        this.damagePlayer(Math.round(e.damage * 0.8));
      }
    }

    if (e.isBoss) {
      this.hitstopTimer = 0.055;
      this.triggerShake(0.45, 11);
      this.addShockwave(e.x, e.y, 175, '#ffd23f', 0.45, 5);
    }

    if (e.kind === 'splitter') {
      const scale = this.getDifficultyScale();
      for (let s = 0; s < 2; s++) {
        const ang = Math.random() * Math.PI * 2;
        this.enemies.push(
          this.createEnemy('miniSplitter', e.x + Math.cos(ang) * 18, e.y + Math.sin(ang) * 18, scale, false)
        );
      }
    }

    if (e.isBoss) {
      this.pickups.push({
        id: this.nextId++,
        kind: 'chest',
        x: e.x,
        y: e.y,
        value: 1,
        magnetized: false,
        bobPhase: 0,
      });
      this.pickups.push({
        id: this.nextId++,
        kind: 'shard',
        x: e.x + 26,
        y: e.y,
        value: Math.round(28 * this.stats.shardMult),
        magnetized: false,
        bobPhase: 1,
      });
      if (e.kind === 'omegaBoss' && !this.endlessMode) {
        achievements.unlock('np_clear_standard');
        if (this.gameModeId === 'blitz') achievements.unlock('np_clear_blitz');
        if (this.gameModeId === 'inferno') achievements.unlock('np_clear_inferno');
        if (this.threatLevel >= 3) achievements.unlock('np_threat3');
        this.activeBoss = null;
        this.mode = 'victory';
        this.callbacks.onVictory();
      }
    } else if (e.isElite) {
      this.pickups.push({
        id: this.nextId++,
        kind: 'chest',
        x: e.x,
        y: e.y,
        value: 1,
        magnetized: false,
        bobPhase: 0,
      });
      this.pickups.push({
        id: this.nextId++,
        kind: 'shard',
        x: e.x - 20,
        y: e.y,
        value: Math.round(12 * this.stats.shardMult),
        magnetized: false,
        bobPhase: 0.5,
      });
    } else {
      this.pickups.push({
        id: this.nextId++,
        kind: e.xpValue >= 6 ? 'xpLarge' : 'xp',
        x: e.x,
        y: e.y,
        value: e.xpValue,
        magnetized: false,
        bobPhase: Math.random() * Math.PI * 2,
      });

      if (Math.random() < e.shardChance) {
        this.pickups.push({
          id: this.nextId++,
          kind: 'shard',
          x: e.x + (Math.random() - 0.5) * 18,
          y: e.y + (Math.random() - 0.5) * 18,
          value: Math.max(1, Math.round(2 * this.stats.shardMult)),
          magnetized: false,
          bobPhase: Math.random() * Math.PI * 2,
        });
      } else if (Math.random() < 0.011) {
        this.pickups.push({
          id: this.nextId++,
          kind: 'heal',
          x: e.x,
          y: e.y,
          value: 25,
          magnetized: false,
          bobPhase: 0,
        });
      } else if (Math.random() < 0.004) {
        this.pickups.push({
          id: this.nextId++,
          kind: 'magnet',
          x: e.x,
          y: e.y,
          value: 1,
          magnetized: false,
          bobPhase: 0,
        });
      }
    }
  }

  private damagePlayer(rawDamage: number): void {
    if (this.player.invulnTimer > 0 || this.mode !== 'playing') return;
    const dmg = Math.max(1, Math.round(rawDamage * (1 - this.stats.armorReduction)));
    this.player.hp = Math.max(0, this.player.hp - dmg);
    this.player.invulnTimer = 0.42;
    this.player.hitFlash = 1;
    this.combo = Math.floor(this.combo * 0.5);
    this.triggerShake(0.24, 8);
    this.sound.playPlayerHurt();
    this.floatingTexts.push({
      x: this.player.x,
      y: this.player.y - 26,
      vy: -50,
      text: `-${dmg}`,
      color: '#ff2442',
      size: 18,
      life: 0.72,
      maxLife: 0.72,
    });

    if (this.player.hp <= 0) {
      this.mode = 'gameover';
      this.sound.stopBgm();
      this.callbacks.onGameOver();
    }
  }

  private healPlayer(amount: number): void {
    const prev = this.player.hp;
    this.player.hp = Math.min(this.player.maxHp, this.player.hp + amount);
    const actual = Math.round(this.player.hp - prev);
    if (actual > 0) {
      this.floatingTexts.push({
        x: this.player.x,
        y: this.player.y - 24,
        vy: -45,
        text: `+${actual}`,
        color: '#22ffaa',
        size: 15,
        life: 0.65,
        maxLife: 0.65,
      });
    }
  }

  private updatePickups(dt: number): void {
    const p = this.player;
    const rangeSq = this.stats.pickupRange * this.stats.pickupRange;

    for (let i = this.pickups.length - 1; i >= 0; i--) {
      const item = this.pickups[i];
      item.bobPhase += dt * 4;
      const dx = p.x - item.x;
      const dy = p.y - item.y;
      const distSq = dx * dx + dy * dy;

      if (item.kind !== 'chest' && distSq <= rangeSq) item.magnetized = true;

      if (item.magnetized) {
        const dist = Math.sqrt(distSq) || 1;
        const speed = 580;
        item.x += (dx / dist) * speed * dt;
        item.y += (dy / dist) * speed * dt;
      }

      const collectR = item.kind === 'chest' ? 32 : 22;
      if (distSq <= collectR * collectR) {
        this.pickups.splice(i, 1);
        this.collectPickup(item);
      }
    }
  }

  private collectPickup(item: Pickup): void {
    if (item.kind === 'xp' || item.kind === 'xpLarge') {
      this.sound.playXp();
      this.gainXp(item.value * this.stats.xpMult);
    } else if (item.kind === 'shard') {
      this.sound.playXp();
      this.runShards += item.value;
      this.score += Math.round(item.value * 12 * this.getScoreMultiplier());
    } else if (item.kind === 'heal') {
      this.sound.playXp();
      this.healPlayer(item.value);
    } else if (item.kind === 'magnet') {
      this.sound.playLevelUp();
      this.addShockwave(this.player.x, this.player.y, 260, '#00e5ff', 0.4, 3);
      for (const other of this.pickups) {
        if (other.kind === 'xp' || other.kind === 'xpLarge' || other.kind === 'shard') {
          other.magnetized = true;
        }
      }
      this.callbacks.onBanner('🧲 全屏磁力脉冲 // MAGNET SURGE', '#00e5ff');
    } else if (item.kind === 'chest') {
      this.openEliteChest();
    }
  }

  private gainXp(amount: number): void {
    this.player.xp += amount;
    while (this.player.xp >= this.player.xpToNext) {
      this.player.xp -= this.player.xpToNext;
      this.player.level += 1;
      this.score += Math.round(100 * this.getScoreMultiplier());
      this.player.xpToNext = Math.round(11 + this.player.level * 9 + Math.pow(this.player.level, 1.42) * 2.4);
      this.pendingLevelUps++;
    }

    if (this.pendingLevelUps > 0 && this.mode === 'playing') {
      this.triggerNextLevelUp();
    }
  }

  private triggerNextLevelUp(): void {
    if (this.pendingLevelUps <= 0) return;
    this.pendingLevelUps--;
    this.mode = 'levelup';
    this.sound.playLevelUp();
    const options = this.rollUpgradeOptions(3);
    this.callbacks.onLevelUp(options);
  }

  public getReadyEvolutions(): WeaponInstance[] {
    return this.player.weapons.filter((w) => {
      if (w.evolved || w.level < WEAPONS[w.id].maxLevel) return false;
      const paired = WEAPONS[w.id].pairedPassive;
      return this.player.passives.some((p) => p.id === paired);
    });
  }

  private rollUpgradeOptions(count: number): UpgradeOption[] {
    const pool: UpgradeOption[] = [];

    for (const w of this.getReadyEvolutions()) {
      const def = WEAPONS[w.id];
      const passiveDef = PASSIVES[def.pairedPassive];
      pool.push({
        kind: 'evolution',
        id: w.id,
        title: def.evolvedName,
        subtitle: def.evolvedEnName,
        description: def.evolvedDescription,
        icon: def.evolvedIcon,
        color: def.evolvedColor,
        badge: '★ 超武进化',
        pairedHint: `${def.name} Lv.5 + ${passiveDef.name}`,
      });
    }

    for (const def of WEAPON_LIST) {
      const existing = this.player.weapons.find((w) => w.id === def.id);
      if (existing) {
        if (!existing.evolved && existing.level < def.maxLevel) {
          const nextLvl = existing.level + 1;
          const paired = PASSIVES[def.pairedPassive];
          pool.push({
            kind: 'weapon',
            id: def.id,
            title: def.name,
            subtitle: def.enName,
            description: def.levelDescriptions[nextLvl - 1] ?? def.description,
            icon: def.icon,
            color: def.color,
            badge: `LV.${existing.level} → LV.${nextLvl}`,
            currentLevel: existing.level,
            nextLevel: nextLvl,
            pairedHint: `超武搭配: ${paired.icon} ${paired.name}`,
          });
        }
      } else if (this.player.weapons.length < MAX_WEAPON_SLOTS) {
        const paired = PASSIVES[def.pairedPassive];
        pool.push({
          kind: 'weapon',
          id: def.id,
          title: def.name,
          subtitle: def.enName,
          description: def.description,
          icon: def.icon,
          color: def.color,
          badge: 'NEW 武器',
          currentLevel: 0,
          nextLevel: 1,
          pairedHint: `超武搭配: ${paired.icon} ${paired.name}`,
        });
      }
    }

    for (const def of PASSIVE_LIST) {
      const existing = this.player.passives.find((p) => p.id === def.id);
      const pairedWeapon = WEAPON_LIST.find((w) => w.pairedPassive === def.id);
      const hint = pairedWeapon ? `进化联动: ${pairedWeapon.icon} ${pairedWeapon.name}` : undefined;
      if (existing) {
        if (existing.level < def.maxLevel) {
          const nextLvl = existing.level + 1;
          pool.push({
            kind: 'passive',
            id: def.id,
            title: def.name,
            subtitle: def.enName,
            description: `${def.description}（${def.perLevelText}）`,
            icon: def.icon,
            color: def.color,
            badge: `LV.${existing.level} → LV.${nextLvl}`,
            currentLevel: existing.level,
            nextLevel: nextLvl,
            pairedHint: hint,
          });
        }
      } else if (this.player.passives.length < MAX_PASSIVE_SLOTS) {
        pool.push({
          kind: 'passive',
          id: def.id,
          title: def.name,
          subtitle: def.enName,
          description: `${def.description}（${def.perLevelText}）`,
          icon: def.icon,
          color: def.color,
          badge: 'NEW 芯片',
          currentLevel: 0,
          nextLevel: 1,
          pairedHint: hint,
        });
      }
    }

    const evolutions = pool.filter((o) => o.kind === 'evolution');
    const regulars = pool.filter((o) => o.kind !== 'evolution');
    this.shuffle(regulars);

    const chosen: UpgradeOption[] = [];
    if (evolutions.length > 0) chosen.push(evolutions[0]);
    while (chosen.length < count && regulars.length > 0) chosen.push(regulars.shift()!);

    while (chosen.length < count) {
      if (chosen.length % 2 === 0) {
        chosen.push({
          kind: 'heal',
          id: 'heal',
          title: '纳米修复液',
          subtitle: 'NANO REPAIR',
          description: '立即恢复 35 点生命值。',
          icon: '💚',
          color: '#22ffaa',
          badge: '补给',
        });
      } else {
        chosen.push({
          kind: 'shards',
          id: 'shards',
          title: '加密数据块',
          subtitle: 'DATA CACHE',
          description: '直接获取 25 枚局外数据碎片。',
          icon: '◆',
          color: '#ffd23f',
          badge: '奖励',
        });
      }
    }

    return chosen;
  }

  public applyUpgradeOption(opt: UpgradeOption): void {
    if (opt.kind === 'evolution') {
      const w = this.player.weapons.find((item) => item.id === opt.id);
      if (w) {
        w.evolved = true;
        achievements.unlock('np_evolution');
        this.score += Math.round(500 * this.getScoreMultiplier());
        this.sound.playEvolution();
        this.addShockwave(this.player.x, this.player.y, 220, '#ffd23f', 0.5, 5);
        this.callbacks.onBanner(`★ 超武进化完成: ${opt.title}`, '#ffd23f');
      }
    } else if (opt.kind === 'weapon') {
      const id = opt.id as WeaponId;
      const existing = this.player.weapons.find((w) => w.id === id);
      if (existing) {
        existing.level = Math.min(WEAPONS[id].maxLevel, existing.level + 1);
      } else {
        this.player.weapons.push({
          id,
          level: 1,
          evolved: false,
          cooldownTimer: 0.1,
          totalDamage: 0,
        });
      }
    } else if (opt.kind === 'passive') {
      const id = opt.id as PassiveId;
      const existing = this.player.passives.find((p) => p.id === id);
      if (existing) {
        existing.level = Math.min(PASSIVES[id].maxLevel, existing.level + 1);
      } else {
        this.player.passives.push({ id, level: 1 });
      }
      this.refreshPlayerStats(true);
    } else if (opt.kind === 'heal') {
      this.healPlayer(35);
    } else if (opt.kind === 'shards') {
      this.runShards += 25;
    }

    this.callbacks.onHudUpdate();
    if (this.pendingLevelUps > 0) {
      this.triggerNextLevelUp();
    } else {
      this.mode = 'playing';
    }
  }

  private openEliteChest(): void {
    this.mode = 'chest';
    const rewards: ChestReward[] = [];

    const readyEvos = this.getReadyEvolutions();
    if (readyEvos.length > 0) {
      const w = readyEvos[0];
      w.evolved = true;
      achievements.unlock('np_evolution');
      this.score += Math.round(500 * this.getScoreMultiplier());
      const def = WEAPONS[w.id];
      rewards.push({
        kind: 'evolution',
        title: def.evolvedName,
        description: def.evolvedDescription,
        icon: def.evolvedIcon,
        color: def.evolvedColor,
        badge: '★ 超武进化',
      });
      this.sound.playEvolution();
      this.addShockwave(this.player.x, this.player.y, 240, '#ffd23f', 0.55, 5);
    } else {
      const upgradableWeapons = this.player.weapons.filter(
        (w) => !w.evolved && w.level < WEAPONS[w.id].maxLevel
      );
      if (upgradableWeapons.length > 0) {
        const w = upgradableWeapons[Math.floor(Math.random() * upgradableWeapons.length)];
        w.level++;
        const def = WEAPONS[w.id];
        rewards.push({
          kind: 'weapon',
          title: `${def.name} Lv.${w.level}`,
          description: def.levelDescriptions[w.level - 1] ?? def.description,
          icon: def.icon,
          color: def.color,
          badge: '武器强化',
        });
      } else {
        const upgradablePassives = this.player.passives.filter(
          (p) => p.level < PASSIVES[p.id].maxLevel
        );
        if (upgradablePassives.length > 0) {
          const p = upgradablePassives[Math.floor(Math.random() * upgradablePassives.length)];
          p.level++;
          this.refreshPlayerStats(true);
          const def = PASSIVES[p.id];
          rewards.push({
            kind: 'passive',
            title: `${def.name} Lv.${p.level}`,
            description: def.perLevelText,
            icon: def.icon,
            color: def.color,
            badge: '芯片强化',
          });
        }
      }
      this.sound.playLevelUp();
    }

    const bonusShards = Math.round(20 * this.stats.shardMult);
    this.runShards += bonusShards;
    this.healPlayer(28);
    rewards.push({
      kind: 'shards',
      title: `+${bonusShards} 数据碎片 & +28 HP`,
      description: '已自动存入局外碎片库并修复机体装甲。',
      icon: '◆',
      color: '#ffd23f',
      badge: '数据补给',
    });

    this.callbacks.onHudUpdate();
    this.callbacks.onChestOpen(rewards);
  }

  public closeChest(): void {
    if (this.pendingLevelUps > 0) {
      this.triggerNextLevelUp();
    } else {
      this.mode = 'playing';
    }
  }

  private updateEffects(dt: number): void {
    for (let i = this.arcs.length - 1; i >= 0; i--) {
      this.arcs[i].life -= dt;
      if (this.arcs[i].life <= 0) this.arcs.splice(i, 1);
    }

    for (let i = this.shockwaves.length - 1; i >= 0; i--) {
      const s = this.shockwaves[i];
      s.life -= dt;
      if (s.life <= 0) {
        this.shockwaves.splice(i, 1);
      } else {
        const t = 1 - s.life / s.maxLife;
        s.radius = s.maxRadius * (1 - Math.pow(1 - t, 3));
      }
    }

    for (let i = this.particles.length - 1; i >= 0; i--) {
      const pt = this.particles[i];
      pt.life -= dt;
      if (pt.life <= 0) {
        this.particles.splice(i, 1);
      } else {
        pt.x += pt.vx * dt;
        pt.y += pt.vy * dt;
        pt.vx *= Math.pow(pt.drag, dt * 60);
        pt.vy *= Math.pow(pt.drag, dt * 60);
      }
    }

    for (let i = this.floatingTexts.length - 1; i >= 0; i--) {
      const ft = this.floatingTexts[i];
      ft.life -= dt;
      if (ft.life <= 0) {
        this.floatingTexts.splice(i, 1);
      } else {
        ft.y += ft.vy * dt;
        ft.vy *= 0.94;
      }
    }
  }

  private findNearestEnemy(
    x: number,
    y: number,
    maxRange: number,
    exclude?: Set<number>
  ): Enemy | null {
    let best: Enemy | null = null;
    let bestDistSq = maxRange * maxRange;
    for (const e of this.enemies) {
      if (e.hp <= 0) continue;
      if (exclude && exclude.has(e.id)) continue;
      const dx = e.x - x;
      const dy = e.y - y;
      const dSq = dx * dx + dy * dy;
      if (dSq < bestDistSq) {
        bestDistSq = dSq;
        best = e;
      }
    }
    return best;
  }

  private addShockwave(
    x: number,
    y: number,
    maxRadius: number,
    color: string,
    duration: number,
    lineWidth: number
  ): void {
    this.shockwaves.push({
      x,
      y,
      radius: 4,
      maxRadius,
      color,
      life: duration,
      maxLife: duration,
      lineWidth,
    });
  }

  private spawnParticles(x: number, y: number, color: string, count: number, speed: number): void {
    if (this.particles.length > 200) return;
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const s = speed * (0.35 + Math.random() * 0.75);
      this.particles.push({
        x,
        y,
        vx: Math.cos(a) * s,
        vy: Math.sin(a) * s,
        size: 2 + Math.random() * 3,
        color,
        life: 0.22 + Math.random() * 0.3,
        maxLife: 0.52,
        drag: 0.92,
      });
    }
  }

  private triggerShake(duration: number, intensity: number): void {
    this.shakeTime = Math.max(this.shakeTime, duration);
    this.shakeIntensity = Math.max(this.shakeIntensity, intensity);
  }

  private shuffle<T>(arr: T[]): void {
    for (let i = arr.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [arr[i], arr[j]] = [arr[j], arr[i]];
    }
  }
}
