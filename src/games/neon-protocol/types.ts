export type WeaponId =
  | 'pulse'
  | 'orbital'
  | 'arc'
  | 'seeker'
  | 'emp'
  | 'chakram';

export type PassiveId =
  | 'overclock'
  | 'gravity'
  | 'capacitor'
  | 'might'
  | 'armor'
  | 'thruster';

export type CharacterId = 'vanguard' | 'blade' | 'volt' | 'aegis';

export type GameModeId = 'standard' | 'blitz' | 'inferno';

export type MetaUpgradeId =
  | 'maxHp'
  | 'damage'
  | 'moveSpeed'
  | 'cooldown'
  | 'pickupRange'
  | 'xpGain'
  | 'armor'
  | 'shardGain';

export type EnemyKind =
  | 'drone'
  | 'dart'
  | 'tank'
  | 'shooter'
  | 'splitter'
  | 'miniSplitter'
  | 'charger'
  | 'sniper'
  | 'bomber'
  | 'warden'
  | 'sentinelBoss'
  | 'prismBoss'
  | 'hydraBoss'
  | 'omegaBoss';

export interface ThreatLevelDef {
  level: number;
  name: string;
  desc: string;
  enemyHpMult: number;
  enemyDmgMult: number;
  enemySpeedMult: number;
  bulletSpeedMult: number;
  hazardIntervalMult: number;
  rewardMult: number;
}

export interface GameModeDef {
  id: GameModeId;
  name: string;
  enName: string;
  durationSeconds: number;
  description: string;
  xpMult: number;
  enemyHpMult: number;
  enemySpeedMult: number;
  enemyDamageMult: number;
  scoreMult: number;
  shardMult: number;
  bossTimes: [number, number, number, number];
  accent: string;
}

export interface RunRecord {
  id: string;
  date: string;
  mode: GameModeId;
  threatLevel: number;
  charId: CharacterId;
  score: number;
  time: number;
  kills: number;
  level: number;
  victory: boolean;
}

export interface WeaponDef {
  id: WeaponId;
  name: string;
  enName: string;
  evolvedName: string;
  evolvedEnName: string;
  icon: string;
  evolvedIcon: string;
  color: string;
  evolvedColor: string;
  pairedPassive: PassiveId;
  maxLevel: number;
  description: string;
  evolvedDescription: string;
  levelDescriptions: string[];
}

export interface PassiveDef {
  id: PassiveId;
  name: string;
  enName: string;
  icon: string;
  color: string;
  maxLevel: number;
  description: string;
  perLevelText: string;
}

export interface CharacterDef {
  id: CharacterId;
  name: string;
  title: string;
  shape: 'diamond' | 'triangle' | 'hexagon' | 'octagon';
  color: string;
  accent: string;
  startWeapon: WeaponId;
  baseHp: number;
  baseSpeed: number;
  passiveDesc: string;
  bonuses: {
    damageMult?: number;
    speedMult?: number;
    dashCooldownMult?: number;
    areaMult?: number;
    cooldownMult?: number;
    hpBonus?: number;
    hpRegen?: number;
    pickupMult?: number;
  };
}

export interface MetaUpgradeDef {
  id: MetaUpgradeId;
  name: string;
  icon: string;
  description: string;
  maxLevel: number;
  baseCost: number;
  costStep: number;
  valuePerLevel: number;
  formatValue: (lvl: number) => string;
}

export interface SaveData {
  shards: number;
  metaLevels: Record<MetaUpgradeId, number>;
  selectedChar: CharacterId;
  selectedMode: GameModeId;
  selectedThreat: number;
  bestTime: number;
  bestKills: number;
  bestScore: number;
  victories: number;
  leaderboard: RunRecord[];
  audio: {
    sfxEnabled: boolean;
    sfxVolume: number;
    bgmEnabled: boolean;
    bgmVolume: number;
  };
}

export interface WeaponInstance {
  id: WeaponId;
  level: number;
  evolved: boolean;
  cooldownTimer: number;
  totalDamage: number;
}

export interface PassiveInstance {
  id: PassiveId;
  level: number;
}

export interface UpgradeOption {
  kind: 'weapon' | 'passive' | 'evolution' | 'heal' | 'shards';
  id: string;
  title: string;
  subtitle: string;
  description: string;
  icon: string;
  color: string;
  badge: string;
  currentLevel?: number;
  nextLevel?: number;
  pairedHint?: string;
}

export interface ChestReward {
  kind: 'evolution' | 'weapon' | 'passive' | 'shards' | 'heal';
  title: string;
  description: string;
  icon: string;
  color: string;
  badge: string;
}

export interface PlayerState {
  x: number;
  y: number;
  vx: number;
  vy: number;
  facingX: number;
  facingY: number;
  radius: number;
  hp: number;
  maxHp: number;
  hpRegen: number;
  xp: number;
  xpToNext: number;
  level: number;
  invulnTimer: number;
  dashTimer: number;
  dashCooldown: number;
  dashMaxCooldown: number;
  dashDirX: number;
  dashDirY: number;
  dashHitIds: Set<number>;
  novaCooldown: number;
  novaMaxCooldown: number;
  overclockCooldown: number;
  overclockMaxCooldown: number;
  overclockActiveTimer: number;
  shrineDamageBonus: number;
  shrineCurseStacks: number;
  afterimages: Array<{ x: number; y: number; alpha: number; angle: number }>;
  weapons: WeaponInstance[];
  passives: PassiveInstance[];
  hitFlash: number;
  angle: number;
}

export interface TelegraphLine {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  color: string;
  progress: number;
}

export interface HazardZone {
  id: number;
  x: number;
  y: number;
  radius: number;
  timer: number;
  maxTimer: number;
  damage: number;
}

export type ShrineKind = 'blood' | 'greed' | 'trial';

export interface RiskShrine {
  id: number;
  kind: ShrineKind;
  x: number;
  y: number;
  radius: number;
  progress: number; // 0 to 1 (3 seconds inside)
  label: string;
  desc: string;
  color: string;
  life: number;
}

export interface Enemy {
  id: number;
  kind: EnemyKind;
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  hp: number;
  maxHp: number;
  speed: number;
  damage: number;
  xpValue: number;
  shardChance: number;
  scoreValue: number;
  color: string;
  accent: string;
  isElite: boolean;
  isBoss: boolean;
  bossTitle?: string;
  enraged?: boolean;
  hitFlash: number;
  slowTimer: number;
  angle: number;
  attackTimer: number;
  attackState: number;
  telegraphTimer: number;
  dashTargetX: number;
  dashTargetY: number;
  empTickTimer: number;
  orbitalHitCooldowns: Map<number, number>;
}

export interface Projectile {
  id: number;
  fromPlayer: boolean;
  weaponId?: WeaponId;
  kind:
    | 'pulse'
    | 'rail'
    | 'seeker'
    | 'torpedo'
    | 'chakram'
    | 'voidDisc'
    | 'enemyOrb'
    | 'enemyFastBolt';
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  damage: number;
  color: string;
  pierce: number;
  life: number;
  maxLife: number;
  hitIds: Set<number>;
  crit: boolean;
  angle: number;
  returnPhase?: number;
  startX?: number;
  startY?: number;
  trail: Array<{ x: number; y: number }>;
}

export interface LightningArc {
  points: Array<{ x: number; y: number }>;
  color: string;
  life: number;
  maxLife: number;
  width: number;
}

export interface Shockwave {
  x: number;
  y: number;
  radius: number;
  maxRadius: number;
  color: string;
  life: number;
  maxLife: number;
  lineWidth: number;
}

export interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  color: string;
  life: number;
  maxLife: number;
  drag: number;
}

export interface FloatingText {
  x: number;
  y: number;
  vy: number;
  text: string;
  color: string;
  size: number;
  life: number;
  maxLife: number;
}

export interface Pickup {
  id: number;
  kind: 'xp' | 'xpLarge' | 'shard' | 'heal' | 'magnet' | 'chest';
  x: number;
  y: number;
  value: number;
  magnetized: boolean;
  bobPhase: number;
}

export interface VoidTrail {
  x: number;
  y: number;
  radius: number;
  damage: number;
  life: number;
  maxLife: number;
  tickTimer: number;
  color: string;
}

export interface ComputedStats {
  maxHp: number;
  hpRegen: number;
  moveSpeed: number;
  damageMult: number;
  cooldownMult: number;
  areaMult: number;
  projectileSpeedMult: number;
  bonusProjectiles: number;
  pickupRange: number;
  xpMult: number;
  shardMult: number;
  armorReduction: number;
  dashCooldown: number;
}

export type GameModeState =
  | 'title'
  | 'playing'
  | 'levelup'
  | 'chest'
  | 'paused'
  | 'victory'
  | 'gameover';
