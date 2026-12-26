export type GameKey = 'neon' | 'drunken';

export interface AchievementDef {
  id: string;
  game: GameKey;
  name: string;
  desc: string;
  icon: string;
  secret?: boolean;
}

export const ACHIEVEMENTS: AchievementDef[] = [
  // ===== NEON PROTOCOL (10) =====
  {
    id: 'np_first_blood',
    game: 'neon',
    name: '初试锋芒',
    desc: '单局击杀 100 名敌人',
    icon: '⚔️',
  },
  {
    id: 'np_slayer',
    game: 'neon',
    name: '矩阵收割者',
    desc: '单局击杀 500 名敌人',
    icon: '💀',
  },
  {
    id: 'np_evolution',
    game: 'neon',
    name: '超武觉醒',
    desc: '首次完成任意一件超武进化',
    icon: '💠',
  },
  {
    id: 'np_combo50',
    game: 'neon',
    name: '霓虹狂舞',
    desc: '单局达成 50 连击',
    icon: '🔥',
  },
  {
    id: 'np_shrine',
    game: 'neon',
    name: '禁忌契约',
    desc: '在局内成功激活任意一座风险祭坛',
    icon: '⛩️',
  },
  {
    id: 'np_bullet_cancel',
    game: 'neon',
    name: '弹幕终结者',
    desc: '单次过载消弹波清除 10 颗以上敌方弹幕',
    icon: '💥',
  },
  {
    id: 'np_clear_standard',
    game: 'neon',
    name: '协议突破',
    desc: '击败最终 Boss 欧米茄主宰赢得胜利',
    icon: '🏆',
  },
  {
    id: 'np_clear_blitz',
    game: 'neon',
    name: '极速主宰',
    desc: '通关「极速狂潮」3 分钟模式',
    icon: '⚡',
  },
  {
    id: 'np_clear_inferno',
    game: 'neon',
    name: '炼狱行者',
    desc: '通关「炼狱过载」高难模式',
    icon: '👹',
  },
  {
    id: 'np_threat3',
    game: 'neon',
    name: '绝境求生',
    desc: '在威胁等级 LV.3 及以上赢得胜利',
    icon: '👑',
  },

  // ===== DRUNKEN GAMBIT (10) =====
  {
    id: 'dg_first_win',
    game: 'drunken',
    name: '初胜酒神',
    desc: '首次将绯月·醺儿灌醉赢得一局',
    icon: '🍷',
  },
  {
    id: 'dg_overdrunk',
    game: 'drunken',
    name: '超醉斩杀',
    desc: '触发一次「超醉斩杀」（使女神醉意超出上限 ≥15°）',
    icon: '💥',
  },
  {
    id: 'dg_forbidden',
    game: 'drunken',
    name: '醉态禁术',
    desc: '在自身醉意 ≥50% 时发动一次醉态禁术卡',
    icon: '🩸',
  },
  {
    id: 'dg_clean_sweep',
    game: 'drunken',
    name: '千杯不倒',
    desc: '自身醉意 ≤20% 的状态下赢得一局',
    icon: '🧊',
  },
  {
    id: 'dg_combo_master',
    game: 'drunken',
    name: '诡术大师',
    desc: '单回合连续打出 3 张以上酒诡卡',
    icon: '🃏',
  },
  {
    id: 'dg_streak3',
    game: 'drunken',
    name: '酒桌常胜',
    desc: '达成 3 连胜',
    icon: '🔥',
  },
  {
    id: 'dg_sin_collector',
    game: 'drunken',
    name: '七宗罪收藏家',
    desc: '在暗黑吧台解锁 3 种以上七宗罪秘酒或禁卡',
    icon: '🍾',
  },
  {
    id: 'dg_relic_all',
    game: 'drunken',
    name: '地狱秘宝',
    desc: '集齐全部 3 件地狱秘宝',
    icon: '🗝️',
  },
  {
    id: 'dg_true_ending',
    game: 'drunken',
    name: '破晓真结局',
    desc: '解锁真结局「酒神臣服」',
    icon: '👑',
    secret: true,
  },
  {
    id: 'dg_all_endings',
    game: 'drunken',
    name: '命运编织者',
    desc: '累计解锁 4 种以上不同结局',
    icon: '📖',
  },
];

const STORAGE_KEY = 'arcade_hub_achievements_v1';

export interface UnlockedMap {
  [id: string]: string; // unlock date string
}

class AchievementManager {
  private unlocked: UnlockedMap = {};
  private toastQueue: AchievementDef[] = [];
  private showingToast = false;
  private listeners: Array<() => void> = [];

  constructor() {
    this.load();
  }

  private load(): void {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) this.unlocked = JSON.parse(raw) as UnlockedMap;
    } catch {
      this.unlocked = {};
    }
  }

  private persist(): void {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(this.unlocked));
    } catch {
      // ignore
    }
  }

  public onChange(cb: () => void): void {
    this.listeners.push(cb);
  }

  public isUnlocked(id: string): boolean {
    return Boolean(this.unlocked[id]);
  }

  public getUnlockDate(id: string): string | undefined {
    return this.unlocked[id];
  }

  public getByGame(game: GameKey): AchievementDef[] {
    return ACHIEVEMENTS.filter((a) => a.game === game);
  }

  public getProgress(game?: GameKey): { unlocked: number; total: number } {
    const list = game ? this.getByGame(game) : ACHIEVEMENTS;
    const unlocked = list.filter((a) => this.isUnlocked(a.id)).length;
    return { unlocked, total: list.length };
  }

  public reset(game?: GameKey): void {
    if (!game) {
      this.unlocked = {};
      try {
        localStorage.removeItem(STORAGE_KEY);
      } catch {
        // ignore
      }
    } else {
      for (const def of ACHIEVEMENTS) {
        if (def.game === game) {
          delete this.unlocked[def.id];
        }
      }
      this.persist();
    }
    this.listeners.forEach((cb) => cb());
  }

  public unlock(id: string): boolean {
    if (this.unlocked[id]) return false;
    const def = ACHIEVEMENTS.find((a) => a.id === id);
    if (!def) return false;
    const now = new Date();
    this.unlocked[id] = `${now.getMonth() + 1}/${now.getDate()} ${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
    this.persist();
    this.toastQueue.push(def);
    this.pumpToast();
    this.listeners.forEach((cb) => cb());
    return true;
  }

  private pumpToast(): void {
    if (this.showingToast || this.toastQueue.length === 0) return;
    const container = document.getElementById('achievement-toast-host');
    if (!container) return;
    const def = this.toastQueue.shift()!;
    this.showingToast = true;

    const el = document.createElement('div');
    el.className = `ach-toast ${def.game}`;
    el.innerHTML = `
      <div class="ach-toast-icon">${def.icon}</div>
      <div class="ach-toast-body">
        <div class="ach-toast-tag">🏆 成就解锁 // ACHIEVEMENT</div>
        <div class="ach-toast-name">${def.name}</div>
        <div class="ach-toast-desc">${def.desc}</div>
      </div>
    `;
    container.appendChild(el);

    setTimeout(() => {
      el.classList.add('fade-out');
      setTimeout(() => {
        el.remove();
        this.showingToast = false;
        this.pumpToast();
      }, 320);
    }, 3200);
  }

  public renderGridHtml(game: GameKey): string {
    const list = this.getByGame(game);
    return list
      .map((a) => {
        const done = this.isUnlocked(a.id);
        const date = this.getUnlockDate(a.id);
        const descText = !done && a.secret ? '？？？ （隐藏成就）' : a.desc;
        return `
          <div class="ach-card${done ? ' unlocked' : ' locked'}">
            <div class="ach-icon">${done ? a.icon : '🔒'}</div>
            <div class="ach-info">
              <div class="ach-name">${a.name}</div>
              <div class="ach-desc">${descText}</div>
              ${done && date ? `<div class="ach-date">已于 ${date} 解锁</div>` : ''}
            </div>
          </div>
        `;
      })
      .join('');
  }
}

export const achievements = new AchievementManager();
