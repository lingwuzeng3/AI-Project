import './neon.css';
import { SoundEngine } from './audio';
import { GameEngine } from './engine';
import { CyberRenderer } from './renderer';
import { loadSave } from './save';
import { GameUI } from './ui';

const NEON_TEMPLATE = `
  <canvas id="game-canvas"></canvas>

  <div id="hud" class="hidden">
    <div class="hud-top">
      <div class="xp-bar-wrap">
        <div class="xp-bar-fill" id="hud-xp-fill"></div>
        <div class="xp-bar-text">
          <span id="hud-level">LV. 1</span>
          <span id="hud-xp-num">0 / 10</span>
        </div>
      </div>

      <div class="hud-top-row">
        <div class="hud-slots-group">
          <div class="hud-slots" id="hud-weapons"></div>
          <div class="hud-slots" id="hud-passives"></div>
        </div>

        <div class="hud-center-timer">
          <div id="hud-timer">00:00</div>
          <div id="hud-phase">标准协议 · PHASE 1</div>
        </div>

        <div class="hud-stats-right">
          <div class="hud-pill combo hidden" id="hud-combo-pill"><span class="label">连击</span><span id="hud-combo">x1.0</span></div>
          <div class="hud-pill score"><span class="label">积分</span><span id="hud-score">0</span></div>
          <div class="hud-pill"><span class="label">击杀</span><span id="hud-kills">0</span></div>
          <div class="hud-pill shard"><span class="label">碎片</span><span id="hud-shards">0</span></div>
          <button class="hud-icon-btn" id="btn-aim-mode" title="切换瞄准模式 (R)">🎯 自动</button>
          <button class="hud-icon-btn" id="btn-hud-audio" title="音频开关 (M)">🔊</button>
          <button class="hud-icon-btn" id="btn-hud-pause" title="暂停 / 合成图鉴 (ESC)">⏸</button>
        </div>
      </div>

      <div id="boss-bar" class="boss-bar hidden">
        <div class="boss-name" id="boss-name">OMEGA OVERLORD</div>
        <div class="boss-hp-track">
          <div class="boss-hp-fill" id="boss-hp-fill"></div>
        </div>
      </div>
    </div>

    <div class="hud-bottom-left">
      <div class="hp-panel">
        <div class="hp-header">
          <span id="hud-char-name">VANGUARD-01</span>
          <span id="hud-hp-text">110 / 110</span>
        </div>
        <div class="hp-track">
          <div class="hp-fill" id="hud-hp-fill"></div>
        </div>
      </div>
    </div>

    <div class="hud-skills-bar">
      <div class="skill-card" id="skill-dash">
        <div class="skill-cd-overlay" id="skill-dash-cd"></div>
        <div class="skill-key">左键 / SPACE</div>
        <div class="skill-icon">💨</div>
        <div class="skill-name">相位冲刺</div>
        <div class="skill-timer" id="skill-dash-text">就绪</div>
      </div>
      <div class="skill-card" id="skill-nova">
        <div class="skill-cd-overlay" id="skill-nova-cd"></div>
        <div class="skill-key">Q / 右键</div>
        <div class="skill-icon">💥</div>
        <div class="skill-name">过载消弹波</div>
        <div class="skill-timer" id="skill-nova-text">就绪</div>
      </div>
      <div class="skill-card" id="skill-overclock">
        <div class="skill-cd-overlay" id="skill-overclock-cd"></div>
        <div class="skill-key">E</div>
        <div class="skill-icon">⚡</div>
        <div class="skill-name">矩阵超频</div>
        <div class="skill-timer" id="skill-overclock-text">就绪</div>
      </div>
    </div>

    <div class="hud-bottom-right">
      <span>WASD 移动</span>
      <span>左键 冲刺</span>
      <span>Q/右键 消弹波</span>
      <span>E 超频</span>
      <span>ESC 暂停</span>
    </div>

    <div id="event-banner" class="event-banner hidden"></div>
  </div>

  <div id="screen-title" class="overlay-screen">
    <div class="title-container">
      <div class="title-top-nav">
        <button class="btn-secondary" id="btn-neon-back-hub">← 返回游戏大厅</button>
      </div>
      <div class="title-header">
        <div class="title-badge">TACTICAL CYBER ROGUELITE</div>
        <h1 class="game-title">NEON <span>PROTOCOL</span></h1>
        <p class="game-subtitle">霓虹协议 — 冰蓝为己 · 猩红为敌 · 极限走位与超武构筑</p>
      </div>

      <div class="meta-bar">
        <div class="shard-balance">
          <span class="shard-icon">◆</span>
          <span>数据碎片</span>
          <strong id="title-shards">0</strong>
        </div>
        <div class="best-record" id="title-records">最高积分: 0 | 最佳生存: 00:00</div>
        <div class="meta-actions">
          <button class="btn-secondary" id="btn-open-neon-ach">🏅 成就</button>
          <button class="btn-secondary" id="btn-open-leaderboard">🏆 排行</button>
          <button class="btn-secondary" id="btn-open-shop">⚡ 强化</button>
          <button class="btn-secondary" id="btn-open-codex">📘 图鉴</button>
          <button class="btn-secondary" id="btn-title-audio">🔊 音频</button>
        </div>
      </div>

      <div class="section-label">1. 选择作战模式</div>
      <div class="mode-grid" id="mode-grid"></div>

      <div class="section-label">2. 威胁等级（越高越硬核 · 积分与碎片翻倍）</div>
      <div class="threat-bar">
        <div class="threat-buttons" id="threat-buttons"></div>
        <div class="threat-desc" id="threat-desc"></div>
      </div>

      <div class="section-label">3. 选择出战机体</div>
      <div class="char-grid" id="char-grid"></div>

      <div class="start-footer">
        <button class="btn-primary btn-start" id="btn-start-run">启动协议 // 开始战斗</button>
      </div>
    </div>
  </div>

  <div id="modal-neon-ach" class="modal-backdrop hidden">
    <div class="modal-card modal-wide">
      <div class="modal-header">
        <div>
          <h2>🏅 霓虹协议 · 成就殿堂</h2>
          <p class="modal-sub" id="neon-ach-progress">已解锁 0 / 10</p>
        </div>
        <button class="btn-close" id="btn-close-neon-ach">✕</button>
      </div>
      <div class="ach-grid" id="neon-ach-grid"></div>
    </div>
  </div>

  <div id="modal-leaderboard" class="modal-backdrop hidden">
    <div class="modal-card modal-wide">
      <div class="modal-header">
        <div>
          <h2>🏆 历史战绩排行榜</h2>
          <p class="modal-sub">本地记录最高 20 场历史高分战绩</p>
        </div>
        <div class="modal-header-right">
          <button class="btn-danger-ghost" id="btn-clear-lb">清空记录</button>
          <button class="btn-close" id="btn-close-lb">✕</button>
        </div>
      </div>
      <div class="lb-tabs" id="lb-tabs">
        <button class="lb-tab active" data-mode="all">全部模式</button>
        <button class="lb-tab" data-mode="standard">标准协议</button>
        <button class="lb-tab" data-mode="blitz">极速狂潮</button>
        <button class="lb-tab" data-mode="inferno">炼狱过载</button>
      </div>
      <div class="lb-table-wrap" id="lb-content"></div>
    </div>
  </div>

  <div id="modal-shop" class="modal-backdrop hidden">
    <div class="modal-card modal-wide">
      <div class="modal-header">
        <div>
          <h2>⚡ 局外永久强化</h2>
          <p class="modal-sub">消耗数据碎片永久强化所有机体基础属性</p>
        </div>
        <div class="modal-header-right">
          <div class="shard-balance small">
            <span class="shard-icon">◆</span>
            <strong id="shop-shards">0</strong>
          </div>
          <button class="btn-danger-ghost" id="btn-refund-shop">重置返还</button>
          <button class="btn-close" id="btn-close-shop">✕</button>
        </div>
      </div>
      <div class="shop-grid" id="shop-grid"></div>
    </div>
  </div>

  <div id="modal-codex" class="modal-backdrop hidden">
    <div class="modal-card modal-wide">
      <div class="modal-header">
        <div>
          <h2>📘 超武进化合成公式</h2>
          <p class="modal-sub">武器升至满级 (Lv.5) 且持有对应被动芯片时，可通过精英宝箱或升级触发超武进化</p>
        </div>
        <button class="btn-close" id="btn-close-codex">✕</button>
      </div>
      <div class="codex-grid" id="codex-grid"></div>
    </div>
  </div>

  <div id="modal-audio" class="modal-backdrop hidden">
    <div class="modal-card modal-narrow">
      <div class="modal-header">
        <h2>🔊 音频控制</h2>
        <button class="btn-close" id="btn-close-audio">✕</button>
      </div>
      <div class="audio-controls">
        <label class="audio-row">
          <span>启用音效 (SFX)</span>
          <input type="checkbox" id="chk-sfx" checked />
        </label>
        <label class="audio-row">
          <span>音效音量</span>
          <input type="range" id="rng-sfx" min="0" max="100" value="85" />
        </label>
        <label class="audio-row">
          <span>启用电子 BGM</span>
          <input type="checkbox" id="chk-bgm" checked />
        </label>
        <label class="audio-row">
          <span>BGM 音量</span>
          <input type="range" id="rng-bgm" min="0" max="100" value="65" />
        </label>
        <button class="btn-secondary" id="btn-test-sound">🎵 点击测试音效</button>
      </div>
    </div>
  </div>

  <div id="modal-levelup" class="modal-backdrop hidden">
    <div class="modal-card modal-wide">
      <div class="levelup-header">
        <div class="levelup-badge">SYSTEM UPGRADE</div>
        <h2 id="levelup-title">等级提升！选择一项强化协议</h2>
        <p class="modal-sub">可使用快捷键 1 / 2 / 3 快速选择</p>
      </div>
      <div class="upgrade-choices" id="upgrade-choices"></div>
    </div>
  </div>

  <div id="modal-chest" class="modal-backdrop hidden">
    <div class="modal-card modal-narrow chest-card">
      <div class="levelup-badge gold">DATA CACHE DECODED</div>
      <h2 id="chest-title">精英数据宝箱</h2>
      <div class="chest-rewards" id="chest-rewards"></div>
      <button class="btn-primary" id="btn-claim-chest">确认接收 [SPACE / ENTER]</button>
    </div>
  </div>

  <div id="modal-pause" class="modal-backdrop hidden">
    <div class="modal-card modal-wide">
      <div class="modal-header">
        <div>
          <h2>⏸ 协议已暂停</h2>
          <p class="modal-sub">当前属性与超武合成状态</p>
        </div>
        <div class="modal-header-right">
          <button class="btn-secondary" id="btn-pause-audio">🔊 音频</button>
          <button class="btn-primary" id="btn-resume">继续战斗</button>
          <button class="btn-danger-ghost" id="btn-quit-run">放弃本局</button>
        </div>
      </div>
      <div class="pause-body">
        <div class="pause-stats" id="pause-stats"></div>
        <div class="pause-codex">
          <h3>超武合成路线</h3>
          <div class="codex-mini-list" id="pause-codex-list"></div>
        </div>
      </div>
    </div>
  </div>

  <div id="modal-gameover" class="modal-backdrop hidden">
    <div class="modal-card modal-narrow gameover-card">
      <div class="levelup-badge" id="gameover-badge">SIGNAL LOST</div>
      <h2 id="gameover-title">连接中断</h2>
      <p class="modal-sub" id="gameover-sub">你在霓虹矩阵中奋战到了最后一刻</p>
      <div class="summary-grid" id="gameover-summary"></div>
      <div class="weapon-dps-list" id="gameover-weapons"></div>
      <div class="gameover-actions">
        <button class="btn-primary hidden" id="btn-continue-endless">⚡ 进入无尽模式</button>
        <button class="btn-primary" id="btn-retry-run">再来一局</button>
        <button class="btn-secondary" id="btn-back-title">返回主菜单</button>
      </div>
    </div>
  </div>
`;

export function mountNeonProtocol(root: HTMLElement, onBackToHub: () => void): () => void {
  root.innerHTML = NEON_TEMPLATE;

  const canvas = document.getElementById('game-canvas') as HTMLCanvasElement;
  const save = loadSave();
  const sound = new SoundEngine();
  sound.configure(
    save.audio.sfxEnabled,
    save.audio.sfxVolume,
    save.audio.bgmEnabled,
    save.audio.bgmVolume
  );

  let ui: GameUI | null = null;
  const engine = new GameEngine(save, sound, {
    onLevelUp: (options) => ui?.showLevelUp(options),
    onChestOpen: (rewards) => ui?.showChest(rewards),
    onBanner: (text, color) => ui?.showBanner(text, color),
    onVictory: () => ui?.showEndScreen(true),
    onGameOver: () => ui?.showEndScreen(false),
    onHudUpdate: () => ui?.updateHud(),
  });

  const renderer = new CyberRenderer(canvas);
  const size = renderer.resize();
  engine.setViewport(size.width, size.height);

  ui = new GameUI(engine, save, sound, onBackToHub);

  const onUnlock = () => sound.unlock();
  const onResize = () => {
    const next = renderer.resize();
    engine.setViewport(next.width, next.height);
  };
  const onKeyDown = (e: KeyboardEvent) => {
    if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) {
      e.preventDefault();
    }
    if (!e.repeat) ui?.handleShortcut(e.code);
    engine.setKey(e.code, true);
  };
  const onKeyUp = (e: KeyboardEvent) => engine.setKey(e.code, false);
  const onBlur = () => engine.clearKeys();
  const onMouseMove = (e: MouseEvent) => engine.setMouseScreen(e.clientX, e.clientY);
  const onMouseDown = (e: MouseEvent) => {
    sound.unlock();
    if (e.button === 0 || e.button === 2) {
      engine.setMouseScreen(e.clientX, e.clientY);
      engine.handleCanvasMouseDown(e.button);
    }
  };
  const onContextMenu = (e: MouseEvent) => e.preventDefault();

  window.addEventListener('pointerdown', onUnlock, { passive: true });
  window.addEventListener('keydown', onUnlock, { passive: true });
  window.addEventListener('resize', onResize);
  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  window.addEventListener('blur', onBlur);
  window.addEventListener('mousemove', onMouseMove);
  canvas.addEventListener('mousedown', onMouseDown);
  canvas.addEventListener('contextmenu', onContextMenu);

  let rafId = 0;
  let lastTime = performance.now();
  const loop = (now: number) => {
    const dt = (now - lastTime) / 1000;
    lastTime = now;
    engine.update(dt);
    renderer.render(engine, now / 1000);
    rafId = requestAnimationFrame(loop);
  };
  rafId = requestAnimationFrame(loop);

  return () => {
    cancelAnimationFrame(rafId);
    sound.stopBgm();
    window.removeEventListener('pointerdown', onUnlock);
    window.removeEventListener('keydown', onUnlock);
    window.removeEventListener('resize', onResize);
    window.removeEventListener('keydown', onKeyDown);
    window.removeEventListener('keyup', onKeyUp);
    window.removeEventListener('blur', onBlur);
    window.removeEventListener('mousemove', onMouseMove);
    canvas.removeEventListener('mousedown', onMouseDown);
    canvas.removeEventListener('contextmenu', onContextMenu);
    root.innerHTML = '';
  };
}
