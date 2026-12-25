import { achievements } from '../../hub/achievements';
import { SoundEngine } from './audio';
import {
  CHARACTER_LIST,
  CHARACTERS,
  GAME_MODE_LIST,
  GAME_MODES,
  getMetaUpgradeCost,
  MAX_PASSIVE_SLOTS,
  MAX_WEAPON_SLOTS,
  META_UPGRADES,
  PASSIVES,
  THREAT_LEVELS,
  WEAPON_LIST,
  WEAPONS,
} from './data';
import { GameEngine } from './engine';
import {
  buyMetaUpgrade,
  clearLeaderboard,
  persistSave,
  recordRunToLeaderboard,
  refundAllMetaUpgrades,
} from './save';
import { ChestReward, GameModeId, SaveData, UpgradeOption } from './types';

function $(id: string): HTMLElement {
  const el = document.getElementById(id);
  if (!el) throw new Error(`Missing DOM element #${id}`);
  return el;
}

export function formatTime(sec: number): string {
  const s = Math.max(0, Math.floor(sec));
  const m = Math.floor(s / 60);
  const rem = s % 60;
  return `${String(m).padStart(2, '0')}:${String(rem).padStart(2, '0')}`;
}

export class GameUI {
  private currentUpgradeOptions: UpgradeOption[] = [];
  private bannerTimeout: number | null = null;
  private lbFilter: 'all' | GameModeId = 'all';

  constructor(
    private engine: GameEngine,
    private save: SaveData,
    private sound: SoundEngine,
    private onBackToHub: () => void
  ) {
    this.bindEvents();
    this.renderTitleScreen();
    this.syncAudioControls();
  }

  private bindEvents(): void {
    $('btn-start-run').addEventListener('click', () => {
      this.sound.unlock();
      this.sound.playUiClick();
      this.startRun();
    });

    $('btn-neon-back-hub').addEventListener('click', () => {
      this.sound.playUiClick();
      this.sound.stopBgm();
      this.onBackToHub();
    });

    $('btn-open-neon-ach').addEventListener('click', () => {
      this.sound.unlock();
      this.sound.playUiClick();
      this.renderAchievements();
      $('modal-neon-ach').classList.remove('hidden');
    });

    $('btn-close-neon-ach').addEventListener('click', () => {
      this.sound.playUiClick();
      $('modal-neon-ach').classList.add('hidden');
    });

    $('btn-open-leaderboard').addEventListener('click', () => {
      this.sound.unlock();
      this.sound.playUiClick();
      this.renderLeaderboard();
      $('modal-leaderboard').classList.remove('hidden');
    });

    $('btn-close-lb').addEventListener('click', () => {
      this.sound.playUiClick();
      $('modal-leaderboard').classList.add('hidden');
    });

    $('btn-clear-lb').addEventListener('click', () => {
      this.sound.playUiClick();
      clearLeaderboard(this.save);
      this.renderLeaderboard();
    });

    $('lb-tabs').querySelectorAll<HTMLButtonElement>('.lb-tab').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.sound.playUiClick();
        $('lb-tabs').querySelectorAll('.lb-tab').forEach((b) => b.classList.remove('active'));
        btn.classList.add('active');
        this.lbFilter = (btn.dataset.mode as 'all' | GameModeId) ?? 'all';
        this.renderLeaderboard();
      });
    });

    $('btn-open-shop').addEventListener('click', () => {
      this.sound.unlock();
      this.sound.playUiClick();
      this.renderShop();
      $('modal-shop').classList.remove('hidden');
    });

    $('btn-close-shop').addEventListener('click', () => {
      this.sound.playUiClick();
      $('modal-shop').classList.add('hidden');
      this.renderTitleScreen();
    });

    $('btn-refund-shop').addEventListener('click', () => {
      this.sound.playUiClick();
      refundAllMetaUpgrades(this.save);
      this.renderShop();
      this.renderTitleScreen();
    });

    $('btn-open-codex').addEventListener('click', () => {
      this.sound.unlock();
      this.sound.playUiClick();
      this.renderCodex();
      $('modal-codex').classList.remove('hidden');
    });

    $('btn-close-codex').addEventListener('click', () => {
      this.sound.playUiClick();
      $('modal-codex').classList.add('hidden');
    });

    const openAudio = () => {
      this.sound.unlock();
      this.sound.playUiClick();
      this.syncAudioControls();
      $('modal-audio').classList.remove('hidden');
    };
    $('btn-title-audio').addEventListener('click', openAudio);
    $('btn-hud-audio').addEventListener('click', openAudio);
    $('btn-pause-audio').addEventListener('click', openAudio);

    $('btn-close-audio').addEventListener('click', () => {
      this.sound.playUiClick();
      $('modal-audio').classList.add('hidden');
    });

    $('btn-test-sound').addEventListener('click', () => {
      this.sound.playTestSound();
    });

    const chkSfx = $('chk-sfx') as HTMLInputElement;
    const rngSfx = $('rng-sfx') as HTMLInputElement;
    const chkBgm = $('chk-bgm') as HTMLInputElement;
    const rngBgm = $('rng-bgm') as HTMLInputElement;

    const applyAudio = () => {
      this.sound.unlock();
      this.save.audio.sfxEnabled = chkSfx.checked;
      this.save.audio.sfxVolume = Number(rngSfx.value) / 100;
      this.save.audio.bgmEnabled = chkBgm.checked;
      this.save.audio.bgmVolume = Number(rngBgm.value) / 100;
      this.sound.configure(
        this.save.audio.sfxEnabled,
        this.save.audio.sfxVolume,
        this.save.audio.bgmEnabled,
        this.save.audio.bgmVolume
      );
      persistSave(this.save);
      this.updateHudAudioIcon();
    };

    chkSfx.addEventListener('change', applyAudio);
    rngSfx.addEventListener('input', applyAudio);
    chkBgm.addEventListener('change', applyAudio);
    rngBgm.addEventListener('input', applyAudio);

    $('btn-aim-mode').addEventListener('click', () => {
      this.sound.playUiClick();
      const manual = this.engine.toggleAimMode();
      $('btn-aim-mode').textContent = manual ? '🖱️ 手动' : '🎯 自动';
    });

    $('btn-hud-pause').addEventListener('click', () => this.togglePause());
    $('btn-resume').addEventListener('click', () => this.togglePause());

    $('btn-quit-run').addEventListener('click', () => {
      this.sound.playUiClick();
      this.finalizeRunStats(false);
      this.returnToTitle();
    });

    $('btn-claim-chest').addEventListener('click', () => {
      this.sound.playUiClick();
      $('modal-chest').classList.add('hidden');
      this.engine.closeChest();
    });

    $('btn-continue-endless').addEventListener('click', () => {
      this.sound.playUiClick();
      $('modal-gameover').classList.add('hidden');
      this.engine.enterEndlessMode();
    });

    $('btn-retry-run').addEventListener('click', () => {
      this.sound.playUiClick();
      $('modal-gameover').classList.add('hidden');
      this.startRun();
    });

    $('btn-back-title').addEventListener('click', () => {
      this.sound.playUiClick();
      $('modal-gameover').classList.add('hidden');
      this.returnToTitle();
    });
  }

  public handleShortcut(code: string): void {
    if (code === 'Escape') {
      if (!$('modal-audio').classList.contains('hidden')) {
        $('modal-audio').classList.add('hidden');
        return;
      }
      if (this.engine.mode === 'playing' || this.engine.mode === 'paused') {
        this.togglePause();
      }
      return;
    }

    if (this.engine.mode === 'playing') {
      if (code === 'KeyR') {
        const manual = this.engine.toggleAimMode();
        $('btn-aim-mode').textContent = manual ? '🖱️ 手动' : '🎯 自动';
        this.showBanner(manual ? '🖱️ 切换至鼠标定向瞄准' : '🎯 切换至智能自动瞄准', '#00e5ff');
      } else if (code === 'KeyM') {
        this.save.audio.bgmEnabled = !this.save.audio.bgmEnabled;
        this.sound.configure(
          this.save.audio.sfxEnabled,
          this.save.audio.sfxVolume,
          this.save.audio.bgmEnabled,
          this.save.audio.bgmVolume
        );
        persistSave(this.save);
        this.syncAudioControls();
      }
    } else if (this.engine.mode === 'levelup') {
      const idx = code === 'Digit1' ? 0 : code === 'Digit2' ? 1 : code === 'Digit3' ? 2 : -1;
      if (idx >= 0 && this.currentUpgradeOptions[idx]) {
        this.selectUpgrade(idx);
      }
    } else if (this.engine.mode === 'chest') {
      if (code === 'Space' || code === 'Enter') {
        this.sound.playUiClick();
        $('modal-chest').classList.add('hidden');
        this.engine.closeChest();
      }
    }
  }

  private syncAudioControls(): void {
    ($('chk-sfx') as HTMLInputElement).checked = this.save.audio.sfxEnabled;
    ($('rng-sfx') as HTMLInputElement).value = String(Math.round(this.save.audio.sfxVolume * 100));
    ($('chk-bgm') as HTMLInputElement).checked = this.save.audio.bgmEnabled;
    ($('rng-bgm') as HTMLInputElement).value = String(Math.round(this.save.audio.bgmVolume * 100));
    this.updateHudAudioIcon();
  }

  private updateHudAudioIcon(): void {
    const muted = !this.save.audio.sfxEnabled && !this.save.audio.bgmEnabled;
    $('btn-hud-audio').textContent = muted ? '🔇' : '🔊';
  }

  public startRun(): void {
    $('screen-title').classList.add('hidden');
    $('modal-shop').classList.add('hidden');
    $('modal-codex').classList.add('hidden');
    $('modal-leaderboard').classList.add('hidden');
    $('modal-pause').classList.add('hidden');
    $('modal-gameover').classList.add('hidden');
    $('hud').classList.remove('hidden');
    $('btn-aim-mode').textContent = this.engine.manualAim ? '🖱️ 手动' : '🎯 自动';
    this.engine.startRun(this.save.selectedChar, this.save.selectedMode, this.save.selectedThreat);
    this.updateHud();
  }

  public returnToTitle(): void {
    this.sound.stopBgm();
    this.engine.mode = 'title';
    this.engine.clearKeys();
    $('hud').classList.add('hidden');
    $('modal-pause').classList.add('hidden');
    $('modal-levelup').classList.add('hidden');
    $('modal-chest').classList.add('hidden');
    $('modal-gameover').classList.add('hidden');
    $('screen-title').classList.remove('hidden');
    this.renderTitleScreen();
  }

  public togglePause(): void {
    if (this.engine.mode === 'playing') {
      this.engine.mode = 'paused';
      this.engine.clearKeys();
      this.renderPauseModal();
      $('modal-pause').classList.remove('hidden');
    } else if (this.engine.mode === 'paused') {
      $('modal-pause').classList.add('hidden');
      this.engine.mode = 'playing';
    }
  }

  public renderTitleScreen(): void {
    $('title-shards').textContent = String(this.save.shards);
    $('title-records').textContent = `最高积分: ${this.save.bestScore.toLocaleString()} | 最佳生存: ${formatTime(this.save.bestTime)} | 通关: ${this.save.victories}`;

    // Mode Grid
    const modeGrid = $('mode-grid');
    modeGrid.innerHTML = '';
    for (const m of GAME_MODE_LIST) {
      const selected = this.save.selectedMode === m.id;
      const card = document.createElement('button');
      card.className = `mode-card${selected ? ' selected' : ''}`;
      card.style.setProperty('--accent', m.accent);
      card.innerHTML = `
        <div class="mode-head">
          <span class="mode-name">${m.name}</span>
          <span class="mode-tag">${m.enName}</span>
        </div>
        <div class="mode-desc">${m.description}</div>
      `;
      card.addEventListener('click', () => {
        this.sound.unlock();
        this.sound.playUiClick();
        this.save.selectedMode = m.id;
        persistSave(this.save);
        this.renderTitleScreen();
      });
      modeGrid.appendChild(card);
    }

    // Threat Level Selector
    const threatBtns = $('threat-buttons');
    threatBtns.innerHTML = '';
    for (const t of THREAT_LEVELS) {
      const btn = document.createElement('button');
      btn.className = `threat-btn${this.save.selectedThreat === t.level ? ' selected' : ''}${t.level >= 3 ? ' danger' : ''}`;
      btn.textContent = t.name;
      btn.addEventListener('click', () => {
        this.sound.unlock();
        this.sound.playUiClick();
        this.save.selectedThreat = t.level;
        persistSave(this.save);
        this.renderTitleScreen();
      });
      threatBtns.appendChild(btn);
    }
    const curT = THREAT_LEVELS[this.save.selectedThreat] ?? THREAT_LEVELS[1];
    $('threat-desc').textContent = curT.desc;

    // Character Grid
    const grid = $('char-grid');
    grid.innerHTML = '';
    for (const ch of CHARACTER_LIST) {
      const startW = WEAPONS[ch.startWeapon];
      const selected = this.save.selectedChar === ch.id;
      const card = document.createElement('button');
      card.className = `char-card${selected ? ' selected' : ''}`;
      card.style.setProperty('--accent', ch.color);
      card.innerHTML = `
        <div class="char-top">
          <div class="char-shape shape-${ch.shape}" style="--accent:${ch.color}"></div>
          <div>
            <div class="char-name">${ch.name}</div>
            <div class="char-title">${ch.title}</div>
          </div>
        </div>
        <div class="char-weapon">初始武器: <span>${startW.icon} ${startW.name}</span></div>
        <div class="char-stats">HP ${ch.baseHp} · SPD ${ch.baseSpeed}</div>
        <div class="char-passive">${ch.passiveDesc}</div>
      `;
      card.addEventListener('click', () => {
        this.sound.unlock();
        this.sound.playUiClick();
        this.save.selectedChar = ch.id;
        persistSave(this.save);
        this.renderTitleScreen();
      });
      grid.appendChild(card);
    }
  }

  private renderAchievements(): void {
    const prog = achievements.getProgress('neon');
    $('neon-ach-progress').textContent = `已解锁 ${prog.unlocked} / ${prog.total}`;
    $('neon-ach-grid').innerHTML = achievements.renderGridHtml('neon');
  }

  private renderLeaderboard(): void {
    const wrap = $('lb-content');
    const records =
      this.lbFilter === 'all'
        ? this.save.leaderboard
        : this.save.leaderboard.filter((r) => r.mode === this.lbFilter);

    if (records.length === 0) {
      wrap.innerHTML = `<div class="lb-empty">暂无战绩记录，快去启动一局战斗冲击高分吧！</div>`;
      return;
    }

    const rows = records
      .map((r, idx) => {
        const mDef = GAME_MODES[r.mode] ?? GAME_MODES.standard;
        const ch = CHARACTERS[r.charId] ?? CHARACTERS.vanguard;
        return `<tr>
          <td class="lb-rank">#${idx + 1}</td>
          <td class="lb-score">${r.score.toLocaleString()}</td>
          <td><span class="lb-mode-pill" style="--accent:${mDef.accent}">${mDef.name} · T${r.threatLevel ?? 0}</span></td>
          <td>${ch.name}</td>
          <td>${formatTime(r.time)}</td>
          <td>${r.kills}</td>
          <td>LV.${r.level}</td>
          <td>${r.victory ? '🏆 通关' : '阵亡'}</td>
          <td class="lb-date">${r.date}</td>
        </tr>`;
      })
      .join('');

    wrap.innerHTML = `
      <table class="lb-table">
        <thead>
          <tr>
            <th>排名</th>
            <th>积分</th>
            <th>模式</th>
            <th>机体</th>
            <th>时长</th>
            <th>击杀</th>
            <th>等级</th>
            <th>结果</th>
            <th>日期</th>
          </tr>
        </thead>
        <tbody>${rows}</tbody>
      </table>
    `;
  }

  private renderShop(): void {
    $('shop-shards').textContent = String(this.save.shards);
    const grid = $('shop-grid');
    grid.innerHTML = '';

    for (const def of META_UPGRADES) {
      const lvl = this.save.metaLevels[def.id] ?? 0;
      const maxed = lvl >= def.maxLevel;
      const cost = getMetaUpgradeCost(def, lvl);
      const canAfford = !maxed && this.save.shards >= cost;

      const card = document.createElement('div');
      card.className = `shop-item${maxed ? ' maxed' : ''}`;

      let pips = '';
      for (let i = 0; i < def.maxLevel; i++) {
        pips += `<span class="pip${i < lvl ? ' filled' : ''}"></span>`;
      }

      card.innerHTML = `
        <div class="shop-item-head">
          <span class="shop-icon">${def.icon}</span>
          <div>
            <div class="shop-name">${def.name}</div>
            <div class="shop-val">${def.formatValue(lvl)}</div>
          </div>
        </div>
        <div class="shop-desc">${def.description}</div>
        <div class="pip-row">${pips}</div>
        <button class="btn-buy${canAfford ? '' : ' disabled'}" ${canAfford ? '' : 'disabled'}>
          ${maxed ? '已满级 MAX' : `升级 ◆ ${cost}`}
        </button>
      `;

      const btn = card.querySelector('.btn-buy') as HTMLButtonElement;
      btn.addEventListener('click', () => {
        if (buyMetaUpgrade(this.save, def.id)) {
          this.sound.playLevelUp();
          this.renderShop();
          this.renderTitleScreen();
        }
      });
      grid.appendChild(card);
    }
  }

  private renderCodex(): void {
    const grid = $('codex-grid');
    grid.innerHTML = '';
    for (const w of WEAPON_LIST) {
      const p = PASSIVES[w.pairedPassive];
      const item = document.createElement('div');
      item.className = 'codex-card';
      item.style.setProperty('--accent', w.evolvedColor);
      item.innerHTML = `
        <div class="codex-formula">
          <span class="codex-chip">${w.icon} ${w.name} <em>Lv.5</em></span>
          <span class="codex-op">+</span>
          <span class="codex-chip">${p.icon} ${p.name}</span>
          <span class="codex-op">→</span>
          <span class="codex-evo">${w.evolvedIcon} ${w.evolvedName}</span>
        </div>
        <div class="codex-desc">${w.evolvedDescription}</div>
      `;
      grid.appendChild(item);
    }
  }

  public updateHud(): void {
    const p = this.engine.player;
    const ch = CHARACTERS[this.engine.charId];

    const xpPct = Math.min(100, (p.xp / Math.max(1, p.xpToNext)) * 100);
    $('hud-xp-fill').style.width = `${xpPct}%`;
    $('hud-level').textContent = `LV. ${p.level}`;
    $('hud-xp-num').textContent = `${Math.floor(p.xp)} / ${p.xpToNext}`;

    $('hud-timer').textContent = formatTime(this.engine.elapsed);
    $('hud-phase').textContent = this.engine.getPhaseLabel();
    const comboPill = $('hud-combo-pill');
    if (this.engine.combo >= 4) {
      comboPill.classList.remove('hidden');
      $('hud-combo').textContent = `${this.engine.combo} (x${this.engine.comboMultiplier.toFixed(2)})`;
    } else {
      comboPill.classList.add('hidden');
    }
    $('hud-score').textContent = this.engine.score.toLocaleString();
    $('hud-kills').textContent = String(this.engine.kills);
    $('hud-shards').textContent = String(this.engine.runShards);

    $('hud-char-name').textContent = ch.name;
    $('hud-hp-text').textContent = `${Math.ceil(p.hp)} / ${p.maxHp}`;
    $('hud-hp-fill').style.width = `${Math.max(0, (p.hp / Math.max(1, p.maxHp)) * 100)}%`;

    // Active skills HUD
    this.updateSkillCard('skill-dash', p.dashCooldown, p.dashMaxCooldown, false);
    this.updateSkillCard('skill-nova', p.novaCooldown, p.novaMaxCooldown, false);
    this.updateSkillCard(
      'skill-overclock',
      p.overclockCooldown,
      p.overclockMaxCooldown,
      p.overclockActiveTimer > 0
    );

    // Boss HP Bar
    const boss = this.engine.activeBoss;
    const bossBar = $('boss-bar');
    if (boss && boss.hp > 0) {
      bossBar.classList.remove('hidden');
      $('boss-name').textContent = boss.bossTitle ?? 'BOSS';
      $('boss-hp-fill').style.width = `${Math.max(0, (boss.hp / boss.maxHp) * 100)}%`;
    } else {
      bossBar.classList.add('hidden');
    }

    // Weapon slots
    const wContainer = $('hud-weapons');
    let wHtml = '';
    for (let i = 0; i < MAX_WEAPON_SLOTS; i++) {
      const w = p.weapons[i];
      if (w) {
        const def = WEAPONS[w.id];
        const color = w.evolved ? def.evolvedColor : def.color;
        wHtml += `<div class="slot-box${w.evolved ? ' evolved' : ''}" style="--slot-color:${color}" title="${w.evolved ? def.evolvedName : def.name}">
          <span>${w.evolved ? def.evolvedIcon : def.icon}</span>
          <em>${w.evolved ? '★' : w.level}</em>
        </div>`;
      } else {
        wHtml += `<div class="slot-box empty"></div>`;
      }
    }
    wContainer.innerHTML = wHtml;

    // Passive slots
    const pContainer = $('hud-passives');
    let pHtml = '';
    for (let i = 0; i < MAX_PASSIVE_SLOTS; i++) {
      const pas = p.passives[i];
      if (pas) {
        const def = PASSIVES[pas.id];
        pHtml += `<div class="slot-box passive" style="--slot-color:${def.color}" title="${def.name}">
          <span>${def.icon}</span>
          <em>${pas.level}</em>
        </div>`;
      } else {
        pHtml += `<div class="slot-box empty"></div>`;
      }
    }
    pContainer.innerHTML = pHtml;
  }

  private updateSkillCard(id: string, cd: number, maxCd: number, active: boolean): void {
    const card = $(id);
    const cdEl = $(`${id}-cd`);
    const txtEl = $(`${id}-text`);
    card.classList.toggle('ready', cd <= 0 && !active);
    card.classList.toggle('active', active);

    if (active) {
      cdEl.style.height = '0%';
      txtEl.textContent = '激活中!';
    } else if (cd <= 0) {
      cdEl.style.height = '0%';
      txtEl.textContent = '就绪';
    } else {
      const pct = Math.min(100, (cd / Math.max(0.1, maxCd)) * 100);
      cdEl.style.height = `${pct}%`;
      txtEl.textContent = `${cd.toFixed(1)}s`;
    }
  }

  public showLevelUp(options: UpgradeOption[]): void {
    this.currentUpgradeOptions = options;
    $('levelup-title').textContent = `等级提升至 LV.${this.engine.player.level}！选择一项强化协议`;
    const container = $('upgrade-choices');
    container.innerHTML = '';

    options.forEach((opt, index) => {
      const card = document.createElement('button');
      card.className = `upgrade-card${opt.kind === 'evolution' ? ' evolution' : ''}`;
      card.style.setProperty('--accent', opt.color);
      card.innerHTML = `
        <div class="upgrade-key">[${index + 1}]</div>
        <div class="upgrade-badge">${opt.badge}</div>
        <div class="upgrade-icon">${opt.icon}</div>
        <div class="upgrade-name">${opt.title}</div>
        <div class="upgrade-en">${opt.subtitle}</div>
        <p class="upgrade-desc">${opt.description}</p>
        ${opt.pairedHint ? `<div class="upgrade-hint">${opt.pairedHint}</div>` : ''}
      `;
      card.addEventListener('click', () => this.selectUpgrade(index));
      container.appendChild(card);
    });

    $('modal-levelup').classList.remove('hidden');
  }

  private selectUpgrade(index: number): void {
    const opt = this.currentUpgradeOptions[index];
    if (!opt) return;
    this.sound.playUiClick();
    $('modal-levelup').classList.add('hidden');
    this.currentUpgradeOptions = [];
    this.engine.applyUpgradeOption(opt);
  }

  public showChest(rewards: ChestReward[]): void {
    const hasEvo = rewards.some((r) => r.kind === 'evolution');
    $('chest-title').textContent = hasEvo ? '★ 超武进化解锁！' : '精英数据宝箱';
    const box = $('chest-rewards');
    box.innerHTML = '';
    for (const r of rewards) {
      const row = document.createElement('div');
      row.className = `chest-reward-item${r.kind === 'evolution' ? ' evo' : ''}`;
      row.style.setProperty('--accent', r.color);
      row.innerHTML = `
        <div class="chest-reward-icon">${r.icon}</div>
        <div>
          <div class="chest-reward-badge">${r.badge}</div>
          <div class="chest-reward-title">${r.title}</div>
          <div class="chest-reward-desc">${r.description}</div>
        </div>
      `;
      box.appendChild(row);
    }
    $('modal-chest').classList.remove('hidden');
  }

  private renderPauseModal(): void {
    const st = this.engine.stats;
    const p = this.engine.player;
    $('pause-stats').innerHTML = `
      <h3>当前机体属性 (${this.engine.modeDef.name})</h3>
      <div class="stat-list">
        <div><span>当前积分</span><strong>${this.engine.score.toLocaleString()}</strong></div>
        <div><span>最大生命</span><strong>${p.maxHp}</strong></div>
        <div><span>生命回复</span><strong>${st.hpRegen.toFixed(1)} /s</strong></div>
        <div><span>伤害倍率</span><strong>${Math.round(st.damageMult * 100)}%</strong></div>
        <div><span>冷却倍率</span><strong>${Math.round(st.cooldownMult * 100)}%</strong></div>
        <div><span>攻击范围</span><strong>${Math.round(st.areaMult * 100)}%</strong></div>
        <div><span>移动速度</span><strong>${Math.round(st.moveSpeed)}</strong></div>
        <div><span>额外弹道</span><strong>+${st.bonusProjectiles}</strong></div>
        <div><span>伤害减免</span><strong>${Math.round(st.armorReduction * 100)}%</strong></div>
      </div>
    `;

    const list = $('pause-codex-list');
    list.innerHTML = '';
    for (const w of WEAPON_LIST) {
      const ownedW = p.weapons.find((x) => x.id === w.id);
      const ownedP = p.passives.find((x) => x.id === w.pairedPassive);
      const pDef = PASSIVES[w.pairedPassive];
      const div = document.createElement('div');
      div.className = `codex-mini${ownedW?.evolved ? ' done' : ''}`;
      div.innerHTML = `
        <span class="${ownedW ? 'owned' : ''}">${w.icon} ${w.name}${ownedW ? ` Lv.${ownedW.level}` : ''}</span>
        <span>+</span>
        <span class="${ownedP ? 'owned' : ''}">${pDef.icon} ${pDef.name}</span>
        <span>→</span>
        <strong style="color:${w.evolvedColor}">${w.evolvedIcon} ${w.evolvedName}</strong>
      `;
      list.appendChild(div);
    }
  }

  public showBanner(text: string, color = '#00e5ff'): void {
    const banner = $('event-banner');
    banner.textContent = text;
    banner.style.setProperty('--banner-color', color);
    banner.classList.remove('hidden');
    if (this.bannerTimeout !== null) clearTimeout(this.bannerTimeout);
    this.bannerTimeout = window.setTimeout(() => {
      banner.classList.add('hidden');
    }, 3000);
  }

  public showEndScreen(victory: boolean): void {
    const { totalShards, rank } = this.finalizeRunStats(victory);

    $('gameover-badge').textContent = victory ? 'PROTOCOL CLEARED' : 'SIGNAL LOST';
    $('gameover-badge').className = `levelup-badge${victory ? ' gold' : ''}`;
    $('gameover-title').textContent = victory ? '🏆 协议突破成功！' : '连接中断 // 机体损毁';
    const rankText = rank > 0 ? ` · 历史排行第 #${rank} 名！` : '';
    $('gameover-sub').textContent = victory
      ? `击溃欧米茄主宰${rankText} 可选择进入无尽模式继续冲击高分。`
      : `数据碎片已回收${rankText}`;

    $('gameover-summary').innerHTML = `
      <div class="sum-box gold"><span>最终积分</span><strong>${this.engine.score.toLocaleString()}</strong></div>
      <div class="sum-box"><span>生存时长</span><strong>${formatTime(this.engine.elapsed)}</strong></div>
      <div class="sum-box"><span>总击杀数</span><strong>${this.engine.kills}</strong></div>
      <div class="sum-box gold"><span>获得碎片</span><strong>+${totalShards} ◆</strong></div>
    `;

    const wBox = $('gameover-weapons');
    wBox.innerHTML = this.engine.player.weapons
      .map((w) => {
        const def = WEAPONS[w.id];
        return `<div class="dps-row">
          <span>${w.evolved ? def.evolvedIcon : def.icon} ${w.evolved ? def.evolvedName : def.name}</span>
          <strong>${w.totalDamage.toLocaleString()} DMG</strong>
        </div>`;
      })
      .join('');

    const endlessBtn = $('btn-continue-endless');
    if (victory && !this.engine.endlessMode) {
      endlessBtn.classList.remove('hidden');
    } else {
      endlessBtn.classList.add('hidden');
    }

    $('modal-gameover').classList.remove('hidden');
  }

  private finalizeRunStats(victory: boolean): { totalShards: number; rank: number } {
    const clearBonus = victory ? Math.round(120 * this.engine.stats.shardMult) : 0;
    const timeBonus = Math.floor(this.engine.elapsed / 12);
    const totalShards = this.engine.runShards + clearBonus + timeBonus;
    this.save.shards += totalShards;
    this.engine.runShards = 0;

    let rank = 0;
    if (this.engine.elapsed >= 5 || this.engine.score > 0) {
      const now = new Date();
      const dateStr = `${now.getMonth() + 1}/${now.getDate()} ${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
      rank = recordRunToLeaderboard(this.save, {
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        date: dateStr,
        mode: this.engine.gameModeId,
        threatLevel: this.engine.threatLevel,
        charId: this.engine.charId,
        score: this.engine.score,
        time: this.engine.elapsed,
        kills: this.engine.kills,
        level: this.engine.player.level,
        victory,
      });
    } else {
      persistSave(this.save);
    }
    return { totalShards, rank };
  }
}
