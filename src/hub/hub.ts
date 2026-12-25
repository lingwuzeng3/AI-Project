import { achievements, GameKey } from './achievements';

export function mountArcadeHub(
  root: HTMLElement,
  onSelectGame: (game: GameKey) => void
): () => void {
  let showAllAch = false;

  function render(): void {
    const total = achievements.getProgress();
    const neonProg = achievements.getProgress('neon');
    const dgProg = achievements.getProgress('drunken');

    root.innerHTML = `
      <div class="hub-screen">
        <header class="hub-header">
          <div class="hub-badge">INDIE WEB ARCADE // 双核游乐场</div>
          <h1 class="hub-title">ARCADE <span>COLLECTION</span></h1>
          <p class="hub-sub">选择一款游戏立刻开玩 · 存档、排行榜与成就系统均已本地持久化</p>
          <button class="hub-ach-btn" id="btn-hub-all-ach">
            🏅 全局成就殿堂（已解锁 ${total.unlocked} / ${total.total}）
          </button>
        </header>

        <div class="hub-grid">
          <button class="hub-game-card neon" id="btn-launch-neon">
            <div class="hub-card-top">
              <span class="hub-card-tag">ACTION SURVIVOR ROGUELITE</span>
              <span class="hub-card-ach">🏅 ${neonProg.unlocked}/${neonProg.total}</span>
            </div>
            <div class="hub-card-icon">⚡</div>
            <h2 class="hub-card-title">NEON PROTOCOL · 霓虹协议</h2>
            <p class="hub-card-desc">
              暗黑战术风弹幕割草肉鸽。冰蓝为己、猩红为敌，在轨道轰炸、风险祭坛与围杀环中极限走位，合成 6 大超武击败欧米茄主宰。
            </p>
            <div class="hub-card-tags">
              <span>3 种模式</span>
              <span>LV.0~5 威胁等级</span>
              <span>6 超武进化</span>
              <span>3 主动技能</span>
            </div>
            <div class="hub-card-cta">启动霓虹协议 →</div>
          </button>

          <button class="hub-game-card drunken" id="btn-launch-drunken">
            <div class="hub-card-top">
              <span class="hub-card-tag">PSYCHOLOGICAL CARD DUEL</span>
              <span class="hub-card-ach">🏅 ${dgProg.unlocked}/${dgProg.total}</span>
            </div>
            <div class="hub-card-icon">🍷</div>
            <h2 class="hub-card-title">酒馆女神的酒诡 · DRUNKEN GAMBIT</h2>
            <p class="hub-card-desc">
              万魔殿暗黑红金赌桌。俄罗斯轮盘式拼酒与 14 种「酒诡卡」心理博弈，运用透视、翻倍、强制劝酒与醉态禁术打出超醉斩杀，收集秘宝解锁 6 重结局！
            </p>
            <div class="hub-card-tags">
              <span>14 种酒诡卡</span>
              <span>醉态禁术反杀</span>
              <span>七宗罪秘酒</span>
              <span>6 重结局图鉴</span>
            </div>
            <div class="hub-card-cta">踏入万魔殿 →</div>
          </button>
        </div>

        ${
          showAllAch
            ? `
            <div class="modal-backdrop" id="hub-ach-modal">
              <div class="modal-card modal-wide" onclick="event.stopPropagation()">
                <div class="modal-header">
                  <div>
                    <h2>🏅 全局成就殿堂 (${total.unlocked} / ${total.total})</h2>
                    <p class="modal-sub">两款游戏各自包含 10 项专属挑战成就</p>
                  </div>
                  <button class="btn-close" id="btn-close-hub-ach">✕</button>
                </div>
                <h3 style="margin:0 0 8px;color:#00e5ff;font-size:14px;">⚡ NEON PROTOCOL · 霓虹协议 (${neonProg.unlocked}/${neonProg.total})</h3>
                <div class="ach-grid" style="margin-bottom:18px;">${achievements.renderGridHtml('neon')}</div>
                <h3 style="margin:0 0 8px;color:#fbbf24;font-size:14px;">🍷 酒馆女神的酒诡 (${dgProg.unlocked}/${dgProg.total})</h3>
                <div class="ach-grid">${achievements.renderGridHtml('drunken')}</div>
              </div>
            </div>
          `
            : ''
        }
      </div>
    `;

    document.getElementById('btn-launch-neon')?.addEventListener('click', () => onSelectGame('neon'));
    document.getElementById('btn-launch-drunken')?.addEventListener('click', () => onSelectGame('drunken'));
    document.getElementById('btn-hub-all-ach')?.addEventListener('click', () => {
      showAllAch = true;
      render();
    });
    document.getElementById('btn-close-hub-ach')?.addEventListener('click', () => {
      showAllAch = false;
      render();
    });
    document.getElementById('hub-ach-modal')?.addEventListener('click', () => {
      showAllAch = false;
      render();
    });
  }

  render();

  return () => {
    root.innerHTML = '';
  };
}
