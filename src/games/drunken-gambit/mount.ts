import './drunken.css';
import { achievements } from '../../hub/achievements';
import { TavernAudio } from './audio';
import {
  BASIC_CARD_POOL,
  DRINKS,
  ENDING_LIST,
  ENDINGS,
  getCardUpgradeCost,
  getMaxCandlesByLevel,
  getMaxHandByLevel,
  getPlayerMaxDrunkByLevel,
  getXpForLevel,
  GODDESS_CURSES,
  HELL_TARGET_ROUND,
  MAX_CARD_LEVEL,
  MAX_PLAYER_LEVEL,
  RELICS,
  TRICK_CARDS,
} from './data';
import { DrunkenEngine } from './engine';
import { loadDrunkenSave, persistDrunkenSave } from './save';
import { DrinkId, DrunkenModeId, GlassSlot, GoddessMood, TrickCardId } from './types';

function renderGoddessSvg(mood: GoddessMood): string {
  const blushOpacity = mood === 'smug' ? 0.15 : mood === 'tipsy' ? 0.55 : 0.9;
  let eyes = `
    <ellipse cx="44" cy="54" rx="6" ry="5" fill="#fbbf24"/>
    <ellipse cx="76" cy="54" rx="6" ry="5" fill="#fbbf24"/>
    <circle cx="45" cy="54" r="2.5" fill="#1a050c"/>
    <circle cx="77" cy="54" r="2.5" fill="#1a050c"/>
  `;
  let mouth = `<path d="M52 72 Q60 79 68 72" stroke="#f43f5e" stroke-width="2.5" fill="none" stroke-linecap="round"/>`;

  if (mood === 'flustered') {
    eyes = `
      <path d="M38 52 L50 56 L38 60" stroke="#fbbf24" stroke-width="2.5" fill="none"/>
      <path d="M82 52 L70 56 L82 60" stroke="#fbbf24" stroke-width="2.5" fill="none"/>
    `;
    mouth = `<ellipse cx="60" cy="74" rx="5" ry="4" fill="#f43f5e"/>`;
  } else if (mood === 'wasted') {
    eyes = `
      <circle cx="44" cy="55" r="7" stroke="#fbbf24" stroke-width="2" fill="none"/>
      <circle cx="44" cy="55" r="2.5" stroke="#fbbf24" stroke-width="1.5" fill="none"/>
      <circle cx="76" cy="55" r="7" stroke="#fbbf24" stroke-width="2" fill="none"/>
      <circle cx="76" cy="55" r="2.5" stroke="#fbbf24" stroke-width="1.5" fill="none"/>
    `;
    mouth = `<path d="M50 74 Q55 70 60 74 T70 74" stroke="#f43f5e" stroke-width="2.5" fill="none"/>`;
  } else if (mood === 'yandere') {
    eyes = `
      <circle cx="44" cy="54" r="7" fill="#ff2442"/>
      <circle cx="76" cy="54" r="7" fill="#ff2442"/>
      <circle cx="44" cy="54" r="2" fill="#fff"/>
      <circle cx="76" cy="54" r="2" fill="#fff"/>
    `;
    mouth = `<path d="M48 70 Q60 82 72 70" stroke="#ff2442" stroke-width="2.8" fill="none" stroke-linecap="round"/>`;
  }

  return `
    <svg viewBox="0 0 120 110" class="dg-goddess-svg" aria-label="酒馆女神">
      <path d="M30 34 C18 18, 22 6, 38 14 C34 22, 36 28, 42 32 Z" fill="#9f1239" stroke="#fbbf24" stroke-width="1.5"/>
      <path d="M90 34 C102 18, 98 6, 82 14 C86 22, 84 28, 78 32 Z" fill="#9f1239" stroke="#fbbf24" stroke-width="1.5"/>
      <path d="M22 46 Q20 96 34 102 L86 102 Q100 96 98 46 Q94 18 60 18 Q26 18 22 46 Z" fill="#3b0722"/>
      <ellipse cx="60" cy="58" rx="28" ry="30" fill="#fde8e8"/>
      <path d="M30 46 Q42 26 60 32 Q78 26 90 46 Q78 36 60 40 Q42 36 30 46 Z" fill="#4c0519"/>
      <ellipse cx="39" cy="64" rx="7" ry="4" fill="#fb7185" opacity="${blushOpacity}"/>
      <ellipse cx="81" cy="64" rx="7" ry="4" fill="#fb7185" opacity="${blushOpacity}"/>
      ${eyes}
      ${mouth}
    </svg>
  `;
}

function renderGlassSvg(glass: GlassSlot): string {
  // Hidden glass: ALWAYS uniform mystery silhouette so shape never leaks drink type!
  if (!glass.revealed && !glass.consumed) {
    return `
      <svg viewBox="0 0 80 100" class="dg-glass-svg">
        <path d="M18 14 L62 14 L56 54 Q40 66 24 54 Z" fill="rgba(76,5,25,0.68)" stroke="#d4af37" stroke-width="2.2"/>
        <line x1="40" y1="60" x2="40" y2="86" stroke="#d4af37" stroke-width="2.5"/>
        <ellipse cx="40" cy="88" rx="18" ry="4" fill="none" stroke="#d4af37" stroke-width="2.2"/>
        <text x="40" y="45" text-anchor="middle" fill="#fbbf24" font-size="22" font-weight="900">?</text>
      </svg>
    `;
  }

  const drink = DRINKS[glass.drinkId];
  const fill = glass.consumed ? 'transparent' : drink.color;
  const op = glass.consumed ? 0 : 0.88;

  switch (drink.shape) {
    case 'tumbler': // 直筒水晶水杯
      return `
        <svg viewBox="0 0 80 100" class="dg-glass-svg">
          <path d="M22 14 L58 14 L54 88 L26 88 Z" fill="rgba(255,255,255,0.06)" stroke="#bae6fd" stroke-width="2.2"/>
          <path d="M24 34 L56 34 L53 85 L27 85 Z" fill="${fill}" opacity="${op}"/>
          ${!glass.consumed ? '<circle cx="35" cy="66" r="2.5" fill="#fff" opacity="0.7"/><circle cx="46" cy="52" r="2" fill="#fff" opacity="0.7"/>' : ''}
        </svg>
      `;
    case 'mug': // 啤酒大扎杯
      return `
        <svg viewBox="0 0 80 100" class="dg-glass-svg">
          <path d="M56 30 Q72 32 72 52 Q72 72 56 72" fill="none" stroke="#fbbf24" stroke-width="4" stroke-linecap="round"/>
          <rect x="18" y="20" width="38" height="68" rx="5" fill="rgba(255,255,255,0.06)" stroke="#fbbf24" stroke-width="2.2"/>
          <rect x="20" y="34" width="34" height="52" rx="3" fill="${fill}" opacity="${op}"/>
          ${!glass.consumed ? '<path d="M18 28 Q26 16 37 22 Q48 15 56 28 Z" fill="#fef3c7" opacity="0.9"/>' : ''}
        </svg>
      `;
    case 'martini': // 三角马提尼鸡尾酒杯
      return `
        <svg viewBox="0 0 80 100" class="dg-glass-svg">
          <polygon points="10,16 70,16 40,54" fill="rgba(255,255,255,0.06)" stroke="#fda4af" stroke-width="2.2"/>
          <polygon points="19,26 61,26 40,51" fill="${fill}" opacity="${op}"/>
          ${!glass.consumed ? '<circle cx="48" cy="24" r="4.5" fill="#be123c" stroke="#fff" stroke-width="1"/>' : ''}
          <line x1="40" y1="54" x2="40" y2="88" stroke="#fda4af" stroke-width="2.4"/>
          <ellipse cx="40" cy="89" rx="18" ry="3.5" fill="none" stroke="#fda4af" stroke-width="2"/>
        </svg>
      `;
    case 'tulip': // 苦艾郁金香杯
      return `
        <svg viewBox="0 0 80 100" class="dg-glass-svg">
          <path d="M24 14 Q14 44 28 58 Q40 66 52 58 Q66 44 56 14 Z" fill="rgba(255,255,255,0.06)" stroke="#34d399" stroke-width="2.2"/>
          <path d="M21 32 Q18 48 29 56 Q40 63 51 56 Q62 48 59 32 Z" fill="${fill}" opacity="${op}"/>
          <line x1="40" y1="62" x2="40" y2="86" stroke="#34d399" stroke-width="2.6"/>
          <ellipse cx="40" cy="88" rx="17" ry="4" fill="none" stroke="#34d399" stroke-width="2"/>
        </svg>
      `;
    case 'demon': // 尖角恶魔圣杯 (暴怒)
      return `
        <svg viewBox="0 0 80 100" class="dg-glass-svg">
          <path d="M12 10 L26 22 L54 22 L68 10 L58 54 L40 64 L22 54 Z" fill="rgba(255,255,255,0.06)" stroke="#fb923c" stroke-width="2.2"/>
          <path d="M24 30 L56 30 L52 52 L40 60 L28 52 Z" fill="${fill}" opacity="${op}"/>
          <line x1="40" y1="64" x2="40" y2="88" stroke="#fb923c" stroke-width="3"/>
          <polygon points="22,90 58,90 40,82" fill="none" stroke="#fb923c" stroke-width="2"/>
        </svg>
      `;
    case 'flute': // 细长香槟笛杯 (色欲)
      return `
        <svg viewBox="0 0 80 100" class="dg-glass-svg">
          <path d="M29 10 L51 10 L47 58 Q40 64 33 58 Z" fill="rgba(255,255,255,0.06)" stroke="#f472b6" stroke-width="2.2"/>
          <path d="M31 24 L49 24 L46 56 Q40 61 34 56 Z" fill="${fill}" opacity="${op}"/>
          <line x1="40" y1="61" x2="40" y2="89" stroke="#f472b6" stroke-width="2.2"/>
          <ellipse cx="40" cy="90" rx="15" ry="3.5" fill="none" stroke="#f472b6" stroke-width="2"/>
        </svg>
      `;
    case 'crystal': // 菱形冰晶杯 (怠惰)
      return `
        <svg viewBox="0 0 80 100" class="dg-glass-svg">
          <polygon points="40,12 64,42 40,72 16,42" fill="rgba(255,255,255,0.07)" stroke="#7dd3fc" stroke-width="2.2"/>
          <polygon points="40,26 57,44 40,66 23,44" fill="${fill}" opacity="${op}"/>
          <line x1="40" y1="72" x2="40" y2="88" stroke="#7dd3fc" stroke-width="2.4"/>
          <ellipse cx="40" cy="89" rx="16" ry="3.5" fill="none" stroke="#7dd3fc" stroke-width="2"/>
        </svg>
      `;
    case 'tankard': // 双耳重型酒缸 (暴食)
      return `
        <svg viewBox="0 0 80 100" class="dg-glass-svg">
          <path d="M18 32 Q6 36 6 54 Q6 70 18 72" fill="none" stroke="#c084fc" stroke-width="3.5"/>
          <path d="M62 32 Q74 36 74 54 Q74 70 62 72" fill="none" stroke="#c084fc" stroke-width="3.5"/>
          <path d="M20 22 L60 22 L64 84 L16 84 Z" fill="rgba(255,255,255,0.06)" stroke="#c084fc" stroke-width="2.2"/>
          <path d="M20 36 L60 36 L62 81 L18 81 Z" fill="${fill}" opacity="${op}"/>
        </svg>
      `;
    case 'crown': // 皇冠高脚白兰地杯 (傲慢)
      return `
        <svg viewBox="0 0 80 100" class="dg-glass-svg">
          <path d="M18 22 L28 12 L40 22 L52 12 L62 22 Q64 56 40 62 Q16 56 18 22 Z" fill="rgba(255,255,255,0.07)" stroke="#fbbf24" stroke-width="2.4"/>
          <path d="M21 34 L59 34 Q59 54 40 59 Q21 54 21 34 Z" fill="${fill}" opacity="${op}"/>
          <line x1="40" y1="62" x2="40" y2="87" stroke="#fbbf24" stroke-width="3"/>
          <ellipse cx="40" cy="89" rx="19" ry="4" fill="rgba(251,191,36,0.22)" stroke="#fbbf24" stroke-width="2"/>
        </svg>
      `;
    case 'chalice': // 宽口黄金圣杯 (贪婪)
    default:
      return `
        <svg viewBox="0 0 80 100" class="dg-glass-svg">
          <path d="M14 16 L66 16 Q64 56 40 60 Q16 56 14 16 Z" fill="rgba(255,255,255,0.07)" stroke="#fbbf24" stroke-width="2.5"/>
          <path d="M18 28 L62 28 Q60 53 40 57 Q20 53 18 28 Z" fill="${fill}" opacity="${op}"/>
          <line x1="40" y1="60" x2="40" y2="86" stroke="#fbbf24" stroke-width="3.5"/>
          <ellipse cx="40" cy="88" rx="20" ry="4.5" fill="rgba(251,191,36,0.22)" stroke="#fbbf24" stroke-width="2.2"/>
        </svg>
      `;
  }
}

export function mountDrunkenGambit(root: HTMLElement, onBackToHub: () => void): () => void {
  const save = loadDrunkenSave();
  const audio = new TavernAudio();
  audio.configure(save.audioEnabled, save.audioVolume);

  let activeModal: 'none' | 'endings' | 'achievements' | 'leaderboard' | 'rules' | 'pouring' | 'drink_info' = 'none';
  let inspectedDrinkId: DrinkId | null = null;

  const engine = new DrunkenEngine(save, audio, () => render());

  const onUnlock = () => audio.unlock();
  window.addEventListener('pointerdown', onUnlock, { passive: true });

  function render(): void {
    const tipsyClass = engine.phase === 'player_turn' && engine.playerDrunkPct >= 65 ? ' tipsy-sway' : '';
    root.innerHTML = `
      <div class="dg-root${tipsyClass}">
        ${renderTopBar()}
        <main class="dg-main">
          ${
            engine.phase === 'title'
              ? renderTitle()
              : engine.phase === 'bar'
                ? renderDarkBar()
                : engine.phase === 'ending'
                  ? renderEnding()
                  : renderDuelTable()
          }
        </main>
        ${renderExecutionCutIn()}
        ${renderBasicPickerModal()}
        ${renderModal()}
      </div>
    `;
    bindDynamicEvents();
  }

  function renderBasicPickerModal(): string {
    if (engine.pendingPickBasicCount <= 0) return '';
    const choices = BASIC_CARD_POOL.map((cid) => {
      const c = TRICK_CARDS[cid];
      const lv = engine.getCardLevel(cid);
      return `
        <button type="button" class="dg-card cat-${c.category}" data-pick-basic="${cid}" style="max-width:none;min-width:0;">
          <div class="dg-card-top">
            <span class="dg-card-icon">${c.icon}</span>
            <span class="dg-card-lv">LV.${lv}</span>
          </div>
          <div class="dg-card-name">${c.name}</div>
          <div class="dg-card-desc">${c.levelDescs[lv - 1]}</div>
        </button>
      `;
    }).join('');
    return `
      <div class="dg-modal-bg">
        <div class="dg-modal wide">
          <div class="dg-modal-head">
            <h3>🃏 袖里乾坤 · 请自选基本卡（还可选 ${engine.pendingPickBasicCount} 张）</h3>
          </div>
          <div class="dg-shop-grid">${choices}</div>
        </div>
      </div>
    `;
  }

  function renderExecutionCutIn(): string {
    const cut = engine.executionCutIn;
    if (!cut) return '';
    return `
      <div class="dg-cutin-overlay kind-${cut.kind}" data-act="dismiss-cutin">
        <div class="dg-cutin-rays"></div>
        <div class="dg-cutin-box">
          <div class="dg-cutin-portrait">${renderGoddessSvg(cut.mood)}</div>
          <div class="dg-cutin-title">${cut.title}</div>
          <div class="dg-cutin-sub">${cut.subtitle}</div>
          <div class="dg-cutin-line">“${cut.line}”</div>
          <div class="dg-cutin-skip">点击任意处继续</div>
        </div>
      </div>
    `;
  }

  function renderTopBar(): string {
    const achProg = achievements.getProgress('drunken');
    const xpNeed = save.level >= MAX_PLAYER_LEVEL ? 'MAX' : `${save.xp}/${getXpForLevel(save.level)}`;
    return `
      <header class="dg-topbar">
        <div class="dg-top-left">
          <button class="dg-btn-ghost" data-act="back-hub">← 返回大厅</button>
          <span class="dg-brand">🍷 酒馆诡酌 · DRUNKEN GAMBIT</span>
        </div>
        <div class="dg-top-right">
          <span class="dg-pill gold">🪙 ${save.coins} 金币</span>
          <span class="dg-pill">LV.${save.level}/${MAX_PLAYER_LEVEL} (${xpNeed})</span>
          <button class="dg-btn-ghost" data-act="open-rules">📜 规则</button>
          <button class="dg-btn-ghost" data-act="open-endings">📖 结局 ${save.unlockedEndings.length}/${ENDING_LIST.length}</button>
          <button class="dg-btn-ghost" data-act="open-ach">🏅 成就 ${achProg.unlocked}/${achProg.total}</button>
          <button class="dg-btn-ghost" data-act="open-lb">🏆 排行</button>
          <button class="dg-btn-ghost" data-act="toggle-audio">${save.audioEnabled ? '🔊' : '🔇'}</button>
        </div>
      </header>
    `;
  }

  function renderTitle(): string {
    const curMaxDrunk = getPlayerMaxDrunkByLevel(save.level);
    const curMaxHand = getMaxHandByLevel(save.level);
    const curMaxCandles = getMaxCandlesByLevel(save.level);

    return `
      <section class="dg-title-card">
        <div class="dg-title-portrait">${renderGoddessSvg('smug')}</div>
        <div class="dg-badge">PSYCHOLOGICAL CARD DRINKING DUEL</div>
        <h1 class="dg-title">酒馆女神的<span>酒诡</span></h1>
        <p class="dg-subtitle">无论胜败喝酒皆可升级（最高 LV.20）· 金币专注换酒、解锁与升级卡牌（最高 LV.3）</p>

        <div class="dg-mode-row">
          <button class="dg-mode-card${save.selectedMode === 'free' ? ' selected' : ''}" data-select-mode="free">
            <div class="dg-mode-head"><strong>🍷 自由模式</strong><span>FREE MODE</span></div>
            <p>经典 1v1 心理博弈，第 3 轮起可推门结算 6 重结局，自由体验卡牌构筑。</p>
          </button>
          <button class="dg-mode-card hell${save.selectedMode === 'hell99' ? ' selected' : ''}" data-select-mode="hell99">
            <div class="dg-mode-head"><strong>🔥 99 轮地狱模式</strong><span>HELL 99</span></div>
            <p>醺儿醉意上限随轮数暴涨！打出<strong>超醉斩杀</strong>有 45% 概率直接<strong>跳过 10 轮</strong>，最高记录：第 ${save.bestHellRound}/99 轮。</p>
          </button>
        </div>

        <div class="dg-title-stats">
          <div><span>当前等级</span><strong>LV.${save.level} / ${MAX_PLAYER_LEVEL}</strong></div>
          <div><span>醉意上限</span><strong>${curMaxDrunk}°</strong></div>
          <div><span>手牌上限</span><strong>${curMaxHand} 张</strong></div>
          <div><span>灵魂蜡烛</span><strong>${curMaxCandles} 根</strong></div>
        </div>

        <div class="dg-title-actions">
          <button class="dg-btn-primary" data-act="start-run">
            ${save.selectedMode === 'hell99' ? '🔥 挑战 99 轮地狱模式' : '🍷 进入自由模式拼酒'}
          </button>
          <button class="dg-btn-gold" data-act="open-bar-direct">🕯️ 暗黑吧台（解锁秘酒 / 升级卡牌）</button>
        </div>
      </section>
    `;
  }

  function renderDuelTable(): string {
    const candlesHtml = Array.from({ length: engine.maxCandles })
      .map((_, i) => `<span class="dg-candle${i < engine.candles ? ' lit' : ''}">🕯️</span>`)
      .join('');

    const pendingCard = engine.pendingCardUid
      ? engine.hand.find((c) => c.uid === engine.pendingCardUid)
      : null;
    const targetHint = pendingCard
      ? `正在施放【${TRICK_CARDS[pendingCard.cardId].name} Lv.${engine.getCardLevel(pendingCard.cardId)}】：请点击桌上的 1 个酒杯作为目标（再次点击卡牌可取消）`
      : engine.phase === 'preview'
        ? '配酒阶段：先记住本轮 3 杯原酒与器型，可花金币换酒或直接洗杯！'
        : engine.phase === 'player_turn'
          ? '你的回合：可先打出任意「酒诡卡」布局，然后点击一杯酒饮下！'
          : engine.phase === 'goddess_turn' || engine.phase === 'shuffling'
            ? engine.goddessActionHint || '绯月·醺儿正在审视桌上的酒杯……'
            : '';

    const rosterHtml = engine.trayRoster
      .map((item) => {
        const d = DRINKS[item.drinkId];
        const card = d.grantCard ? TRICK_CARDS[d.grantCard] : null;
        const grantText = card ? `赠:${card.icon}${card.name}` : '赠:随机基本卡';
        return `
          <button type="button" class="dg-roster-chip clickable${item.consumed ? ' used' : ''}" data-inspect-drink="${item.drinkId}" style="--drink-color:${d.color}" title="点击查看酒与对应卡牌详情">
            <span class="dg-roster-dot"></span>
            <strong>${d.name}</strong>
            <span class="dg-roster-deg">${item.baseProof >= 0 ? `+${item.baseProof}°` : `${item.baseProof}°`}</span>
            <span class="dg-roster-grant">${grantText}</span>
            ${item.consumed ? `<span class="dg-roster-by">${item.consumedBy === 'player' ? '你已饮' : '女神已饮'}</span>` : ''}
          </button>
        `;
      })
      .join('');

    const glassesHtml = engine.glasses
      .map((g, idx) => {
        const drink = DRINKS[g.drinkId];
        const grantCard = drink.grantCard ? TRICK_CARDS[drink.grantCard] : null;
        const effProof = Math.round(g.proof * g.multiplier);
        const isGoddessPicking = engine.goddessPickingUid === g.uid;
        const canDrinkOrTarget = engine.phase === 'player_turn' && !g.consumed;
        const canInspectPreview = engine.phase === 'preview';
        const clickable = canDrinkOrTarget || canInspectPreview;
        return `
          <button
            class="dg-glass-card${g.consumed ? ' consumed' : ''}${g.revealed ? ' revealed' : ''}${engine.phase === 'shuffling' && !g.revealed ? ' shuffling' : ''}${isGoddessPicking ? ' goddess-picking' : ''}${pendingCard && canDrinkOrTarget ? ' targetable' : ''}"
            ${canInspectPreview ? `data-inspect-drink="${g.drinkId}"` : `data-glass="${g.uid}"`}
            ${clickable ? '' : 'disabled'}
            title="${canInspectPreview ? '点击查看酒与对应卡牌效果' : ''}"
          >
            <div class="dg-glass-idx">#${idx + 1}</div>
            ${isGoddessPicking ? `<div class="dg-glass-tag pick">醺儿选中!</div>` : g.taggedBy ? `<div class="dg-glass-tag">${g.taggedBy}</div>` : ''}
            ${renderGlassSvg(g)}
            <div class="dg-glass-name">${g.consumed ? (g.consumedBy === 'player' ? '你已饮尽' : '女神已饮尽') : g.revealed ? drink.name : '未知酒液'}</div>
            <div class="dg-glass-proof ${!g.consumed && g.revealed ? (effProof >= 15 ? 'lethal' : effProof <= 1 ? 'safe' : '') : ''}">
              ${g.consumed ? '—' : g.revealed ? `${effProof >= 0 ? '+' : ''}${effProof}°` : '???°'}
            </div>
            ${
              !g.consumed && g.revealed
                ? `<div class="dg-glass-grant">${grantCard ? `赠 ${grantCard.icon}${grantCard.name}` : '赠 随机基本卡'}</div>`
                : ''
            }
          </button>
        `;
      })
      .join('');

    const handHtml = engine.hand
      .map((c) => {
        const def = TRICK_CARDS[c.cardId];
        const lv = engine.getCardLevel(c.cardId);
        const lvDesc = def.levelDescs[lv - 1] ?? def.desc;
        const playable = engine.canPlayCard(c);
        const selected = engine.pendingCardUid === c.uid;
        const lockedByDrunk = Boolean(def.drunkThreshold && engine.playerDrunkPct < def.drunkThreshold);
        return `
          <button
            class="dg-card cat-${def.category}${selected ? ' selected' : ''}${playable ? '' : ' disabled'}"
            data-card="${c.uid}"
            ${playable ? '' : 'disabled'}
            title="${lvDesc}"
          >
            <div class="dg-card-top">
              <span class="dg-card-icon">${def.icon}</span>
              <span class="dg-card-lv">LV.${lv}</span>
            </div>
            <div class="dg-card-name">${def.name}</div>
            <div class="dg-card-desc">${lvDesc}</div>
            ${lockedByDrunk ? `<div class="dg-card-lock">需自身醉意 ≥${def.drunkThreshold}%</div>` : ''}
          </button>
        `;
      })
      .join('');

    const logsHtml = engine.logs
      .map((l) => `<div class="dg-log-item tone-${l.tone}">${l.text}</div>`)
      .join('');

    const cursesHtml = engine.activeCurses
      .map((ac) => {
        const c = GODDESS_CURSES[ac.id];
        const desc = engine.getCurseDynamicDesc(ac.id);
        return `<span class="dg-curse-pill" title="${desc}">${c.icon} ${c.name}${ac.remainingTrays > 1 ? ` (${ac.remainingTrays}轮)` : ''}</span>`;
      })
      .join('');
    const curseStep = engine.curseCounter;
    const canViewPouring = engine.phase !== 'preview' && !engine.hasCurse('curse_blur_roster');
    const roundBadge =
      engine.gameMode === 'hell99'
        ? `🔥 地狱模式 第 ${engine.round}/${HELL_TARGET_ROUND} 轮 · 醺诡 ${curseStep}/3${engine.slothPausedThisTray ? ' (已暂停)' : ''}`
        : `🍷 自由模式 第 ${engine.round} 轮 · 连胜 ${engine.streak} · 醺诡 ${curseStep}/3${engine.slothPausedThisTray ? ' (已暂停)' : ''}`;

    return `
      <div class="dg-arena">
        <div class="dg-goddess-panel">
          <div class="dg-goddess-avatar">${renderGoddessSvg(engine.goddessMood)}</div>
          <div class="dg-goddess-info">
            <div class="dg-goddess-head">
              <strong>绯月·醺儿 · 酒之女神</strong>
              <span class="dg-round-tag">${roundBadge}</span>
            </div>
            <div class="dg-speech">“${engine.goddessSpeech}”</div>
            <div class="dg-meter-row">
              <span>女神醉意 ${engine.goddessDrunk} / ${engine.goddessMaxDrunk}°</span>
              <div class="dg-curse-list">
                ${cursesHtml}
                ${engine.goddessDoubleGulp ? '<span class="dg-status-tag">🥂 双杯连饮</span>' : ''}
                ${engine.goddessVulnMult > 1 ? `<span class="dg-status-tag danger">⚡ 易醉 +${Math.round((engine.goddessVulnMult - 1) * 100)}%</span>` : ''}
              </div>
            </div>
            <div class="dg-meter-track">
              <div class="dg-meter-fill goddess" style="width:${Math.min(100, engine.goddessDrunkPct)}%"></div>
            </div>
          </div>
        </div>

        <div class="dg-table">
          <div class="dg-roster-wrap">
            <div class="dg-roster-top">
              <span class="dg-roster-label">本轮酒单 (3选2 · 已饮 ${engine.consumedThisTray}/2)</span>
              ${
                canViewPouring
                  ? `<button class="dg-btn-ghost dg-btn-xs" data-act="open-pouring">🔍 查看配酒阶段详情</button>`
                  : engine.hasCurse('curse_blur_roster') && engine.phase !== 'preview'
                    ? `<span class="dg-curse-pill">🌫️ 醉眼迷雾：酒单与透视已封锁</span>`
                    : ''
              }
            </div>
            ${
              engine.hasCurse('curse_blur_roster') && engine.phase !== 'preview'
                ? ''
                : `<div class="dg-roster-bar">${rosterHtml}</div>`
            }
          </div>
          <div class="dg-turn-banner">${targetHint}</div>
          <div class="dg-glasses-row">${glassesHtml}</div>

          ${
            engine.phase === 'curse_pick' && engine.pendingCurse
              ? `
                <div class="dg-result-box curse">
                  <div class="dg-badge">${
                    engine.getHellCurseTier() === 2
                      ? '地狱 50+ 轮 · 强效醺诡（持续 2 轮 · 可叠加）'
                      : engine.getHellCurseTier() === 1
                        ? '地狱 25+ 轮 · 强化醺诡（本回合生效）'
                        : '每 3 回合 · 本回合醺诡降临'
                  }</div>
                  <h3>${GODDESS_CURSES[engine.pendingCurse].icon} 负面规则：${GODDESS_CURSES[engine.pendingCurse].name}</h3>
                  <p>${engine.getCurseDynamicDesc(engine.pendingCurse)}</p>
                  <div class="dg-result-btns">
                    <button class="dg-btn-primary" data-act="accept-curse">接受规则（免费）</button>
                    <button class="dg-btn-gold" data-act="reroll-curse" ${save.coins < 15 ? 'disabled' : ''}>🎲 花费 🪙 15 重掷规则</button>
                  </div>
                </div>
              `
              : ''
          }

          ${
            engine.phase === 'preview'
              ? `
                <div class="dg-preview-actions">
                  <button class="dg-btn-gold" data-act="reroll-tray">
                    🎲 换酒重配（${engine.freeRerolls > 0 ? `免费 x${engine.freeRerolls}` : '🪙 10'}）
                  </button>
                  <button class="dg-btn-primary" data-act="begin-shuffle">🥃 记住酒单 · 开始洗杯！</button>
                </div>
              `
              : ''
          }

          ${
            engine.phase === 'round_win'
              ? `
                <div class="dg-result-box win">
                  <h3>${engine.lastWinOverdrunk ? '💥 超醉斩杀！！OVERDRUNK KILL' : '🍷 灌醉成功！本轮获胜'}</h3>
                  <p>
                    获得 <strong>+${engine.lastWinRewardCoins} 金币</strong> · 饮酒转化 <strong>+${engine.lastXpGained} XP</strong>
                    ${engine.lastLevelsGained > 0 ? ` · <strong style="color:#38bdf8">等级提升至 LV.${save.level}！</strong>` : ''}
                    ${engine.lastWinSkippedTen ? `<br/><strong style="color:#fbbf24">⚡ 触发地狱超醉跃迁：下一轮将直接跳过 10 轮！</strong>` : ''}
                  </p>
                  <div class="dg-result-btns">
                    <button class="dg-btn-gold" data-act="go-bar">🕯️ 进入暗黑吧台（升级卡牌 / 下一轮）</button>
                    ${
                      engine.gameMode === 'free' && engine.round >= 3
                        ? `<button class="dg-btn-primary" data-act="claim-escape">🚪 见好就收 · 推门结算结局</button>`
                        : ''
                    }
                  </div>
                </div>
              `
              : ''
          }

          ${
            engine.phase === 'round_lose'
              ? `
                <div class="dg-result-box lose">
                  <h3>😵 断片倒下！灵魂蜡烛熄灭 1 根</h3>
                  <p>
                    剩余灵魂蜡烛：${engine.candles} 根 · 饮酒转化 <strong>+${engine.lastXpGained} XP</strong>
                    ${engine.lastLevelsGained > 0 ? ` · <strong style="color:#38bdf8">等级提升至 LV.${save.level}！</strong>` : ''}
                  </p>
                  <button class="dg-btn-primary" data-act="retry-candle">🔥 重燃斗志 · 再战本轮</button>
                </div>
              `
              : ''
          }
        </div>

        <div class="dg-bottom-grid">
          <div class="dg-player-panel">
            <div class="dg-player-head">
              <div>
                <strong>你的状态 (LV.${save.level})</strong>
                <span class="dg-candles">${candlesHtml}</span>
              </div>
              <div class="dg-player-tags">
                ${engine.goddessCounterBlocked ? '<span class="dg-status-tag">👑 君王威压（反制封印）</span>' : ''}
                ${engine.playerShieldReduction > 0 ? `<span class="dg-status-tag safe">🛡️ 减伤 ${Math.round(engine.playerShieldReduction * 100)}%</span>` : ''}
                ${engine.playerDrunkPct >= 50 ? '<span class="dg-status-tag danger">🩸 醉态禁术已解锁!</span>' : ''}
              </div>
            </div>
            <div class="dg-meter-row">
              <span>自身醉意 ${engine.playerDrunk} / ${engine.playerMaxDrunk}° (${engine.playerDrunkPct}%)</span>
              <span>手牌 ${engine.hand.length}/${engine.maxHandSize}</span>
            </div>
            <div class="dg-meter-track">
              <div class="dg-meter-fill player${engine.playerDrunkPct >= 50 ? ' danger' : ''}" style="width:${Math.min(100, engine.playerDrunkPct)}%"></div>
            </div>
            <div class="dg-hand-row">${handHtml || '<div class="dg-hand-empty">暂无手牌</div>'}</div>
          </div>

          <div class="dg-log-panel">
            <div class="dg-log-title">酒桌实录</div>
            <div class="dg-log-list">${logsHtml}</div>
          </div>
        </div>
      </div>
    `;
  }

  function renderDarkBar(): string {
    const sinDrinks = (Object.keys(DRINKS) as DrinkId[])
      .filter((id) => DRINKS[id].isSin)
      .map((id) => {
        const d = DRINKS[id];
        const owned = save.unlockedDrinks.includes(id);
        const card = d.grantCard ? TRICK_CARDS[d.grantCard] : null;
        return `
          <div class="dg-shop-item${owned ? ' owned' : ''}">
            <div class="dg-shop-head"><strong>${d.name}</strong><span>${d.proof >= 0 ? `+${d.proof}°` : `${d.proof}°`}</span></div>
            <p>${d.desc}</p>
            ${card ? `<div class="dg-glass-grant" style="align-self:flex-start;">绑定进阶卡: ${card.icon} ${card.name}</div>` : ''}
            <button class="dg-btn-gold" data-buy-drink="${id}" ${owned || save.coins < (d.unlockCost ?? 999) ? 'disabled' : ''}>
              ${owned ? '已解锁 ✓' : `解锁秘酒 🪙 ${d.unlockCost}`}
            </button>
          </div>
        `;
      })
      .join('');

    const upgradeCardsHtml = save.unlockedCards
      .map((id) => {
        const c = TRICK_CARDS[id];
        const lv = engine.getCardLevel(id);
        const maxed = lv >= MAX_CARD_LEVEL;
        const cost = getCardUpgradeCost(lv);
        const nextDesc = maxed ? c.levelDescs[2] : c.levelDescs[lv];
        return `
          <div class="dg-shop-item${maxed ? ' owned' : ''}">
            <div class="dg-shop-head">
              <strong>${c.icon} ${c.name} <em style="font-style:normal;font-size:10px;color:#fbbf24;">${c.isBasic ? '基本' : '进阶'}</em></strong>
              <span>LV.${lv} / ${MAX_CARD_LEVEL}</span>
            </div>
            <p>${maxed ? `满级效果：${nextDesc}` : `下级效果：${nextDesc}`}</p>
            <button class="dg-btn-gold" data-upgrade-card="${id}" ${maxed || save.coins < cost ? 'disabled' : ''}>
              ${maxed ? '已满级 MAX' : `升级至 LV.${lv + 1} · 🪙 ${cost}`}
            </button>
          </div>
        `;
      })
      .join('');

    const relicHtml = RELICS.map((r) => {
      const owned = save.level >= r.unlockLevel;
      return `
        <div class="dg-shop-item relic${owned ? ' owned' : ''}">
          <div class="dg-shop-head"><strong>${r.icon} ${r.name}</strong><span>${owned ? '已激活 ✓' : `需 LV.${r.unlockLevel}`}</span></div>
          <p>${r.desc}</p>
        </div>
      `;
    }).join('');

    const nextRoundNum =
      engine.gameMode === 'hell99' && engine.lastWinSkippedTen
        ? Math.min(HELL_TARGET_ROUND, engine.round + 10)
        : engine.round + 1;

    return `
      <section class="dg-bar-screen">
        <div class="dg-bar-header">
          <div>
            <h2>🕯️ 万魔殿暗黑吧台</h2>
            <p>金币用于换酒、解锁七宗罪秘酒与升级 12 张酒诡卡（LV.1→3）· 持有 <strong>🪙 ${save.coins} 金币</strong></p>
          </div>
          <div class="dg-bar-actions">
            ${
              engine.streak > 0
                ? `<button class="dg-btn-primary" data-act="next-round">🍷 进入第 ${nextRoundNum} 轮${engine.lastWinSkippedTen ? '（已跳10轮!）' : ''}</button>`
                : `<button class="dg-btn-primary" data-act="start-run">🍷 开始拼酒</button>`
            }
            <button class="dg-btn-ghost" data-act="back-dg-title">返回酒馆首页</button>
          </div>
        </div>

        <h3 class="dg-bar-sec">1. 解锁七宗罪秘酒（共 7 款 · 解锁即激活对应进阶卡）</h3>
        <div class="dg-shop-grid">${sinDrinks}</div>

        <h3 class="dg-bar-sec">2. 升级酒诡卡（5 基本卡 + 已解锁进阶卡 · LV.1 → LV.3）</h3>
        <div class="dg-shop-grid">${upgradeCardsHtml}</div>

        <h3 class="dg-bar-sec">3. 等级里程碑秘宝（喝酒升级自动解锁 · 当前 LV.${save.level}/${MAX_PLAYER_LEVEL}）</h3>
        <div class="dg-shop-grid">${relicHtml}</div>
      </section>
    `;
  }

  function renderEnding(): string {
    const end = engine.activeEnding ? ENDINGS[engine.activeEnding] : ENDINGS.end_normal;
    return `
      <section class="dg-ending-card" style="--end-color:${end.color}">
        <div class="dg-badge">${end.code} · ${end.badge}</div>
        <h2>${end.title}</h2>
        <div class="dg-ending-portrait">${renderGoddessSvg(end.id === 'end_blackout' ? 'yandere' : 'wasted')}</div>
        <p class="dg-ending-epilogue">“${end.epilogue}”</p>
        <div class="dg-title-stats">
          <div><span>本局积分</span><strong>${engine.runScore}</strong></div>
          <div><span>抵达轮数</span><strong>第 ${engine.round} 轮</strong></div>
          <div><span>饮酒经验</span><strong>+${engine.lastXpGained} XP</strong></div>
          <div><span>当前等级</span><strong>LV.${save.level}/${MAX_PLAYER_LEVEL}</strong></div>
        </div>
        <div class="dg-title-actions">
          <button class="dg-btn-primary" data-act="start-run">🍷 再来一局</button>
          <button class="dg-btn-gold" data-act="open-bar-direct">🕯️ 前往暗黑吧台</button>
          <button class="dg-btn-ghost" data-act="back-dg-title">返回酒馆首页</button>
        </div>
      </section>
    `;
  }

  function renderModal(): string {
    if (activeModal === 'none') return '';
    if (activeModal === 'drink_info' && inspectedDrinkId) {
      const d = DRINKS[inspectedDrinkId];
      const previewSlot: GlassSlot = {
        uid: 0,
        drinkId: inspectedDrinkId,
        proof: d.proof,
        multiplier: 1,
        revealed: true,
        consumed: false,
      };
      const grant = d.grantCard ? TRICK_CARDS[d.grantCard] : null;
      const grantLv = grant ? engine.getCardLevel(grant.id) : 1;
      const cardSection = grant
        ? `
          <div class="dg-inspect-card-box">
            <div class="dg-inspect-card-head">
              <strong>${grant.icon} 对应进阶卡：${grant.name}</strong>
              <span class="dg-card-lv">当前 LV.${grantLv}</span>
            </div>
            <p class="dg-inspect-cur">当前效果：${grant.levelDescs[grantLv - 1]}</p>
            <div class="dg-inspect-lvs">
              <div class="${grantLv === 1 ? 'active' : ''}">LV.1：${grant.levelDescs[0]}</div>
              <div class="${grantLv === 2 ? 'active' : ''}">LV.2：${grant.levelDescs[1]}</div>
              <div class="${grantLv === 3 ? 'active' : ''}">LV.3：${grant.levelDescs[2]}</div>
            </div>
          </div>
        `
        : `
          <div class="dg-inspect-card-box">
            <div class="dg-inspect-card-head"><strong>🃏 饮用赠卡：随机基本卡（5 选 1）</strong></div>
            <div class="dg-inspect-lvs">
              ${(['peek', 'double_proof', 'dilute', 'force_feed', 'sober_pill'] as TrickCardId[])
                .map((cid) => {
                  const c = TRICK_CARDS[cid];
                  const lv = engine.getCardLevel(cid);
                  return `<div>${c.icon} <strong>${c.name} (LV.${lv})</strong>：${c.levelDescs[lv - 1]}</div>`;
                })
                .join('')}
            </div>
          </div>
        `;

      return `
        <div class="dg-modal-bg" data-act="close-modal">
          <div class="dg-modal" onclick="event.stopPropagation()">
            <div class="dg-modal-head">
              <h3>🍷 ${d.name} · 详情与对应卡牌</h3>
              <button class="dg-btn-ghost" data-act="close-modal">✕</button>
            </div>
            <div class="dg-inspect-top">
              <div style="width:76px;flex-shrink:0;">${renderGlassSvg(previewSlot)}</div>
              <div>
                <div class="dg-pouring-deg">${d.proof >= 0 ? `+${d.proof}°` : `${d.proof}°`} · ${d.isSin ? '七宗罪秘酒' : '基本酒'}</div>
                <p class="dg-pouring-desc" style="text-align:left;margin-top:6px;">${d.desc}</p>
              </div>
            </div>
            ${cardSection}
          </div>
        </div>
      `;
    }
    if (activeModal === 'pouring') {
      const cards = engine.trayRoster
        .map((item, idx) => {
          const d = DRINKS[item.drinkId];
          const grant = d.grantCard ? TRICK_CARDS[d.grantCard] : null;
          const grantLv = grant ? engine.getCardLevel(grant.id) : 1;
          const previewSlot: GlassSlot = {
            uid: idx,
            drinkId: item.drinkId,
            proof: item.baseProof,
            multiplier: 1,
            revealed: true,
            consumed: false,
          };
          return `
            <button type="button" class="dg-pouring-card clickable${item.consumed ? ' used' : ''}" data-inspect-drink="${item.drinkId}" style="--drink-color:${d.color}">
              <div class="dg-pouring-status">${item.consumed ? (item.consumedBy === 'player' ? '✓ 你已饮用' : '✓ 醺儿已饮用') : '● 仍在桌上'}</div>
              ${renderGlassSvg(previewSlot)}
              <div class="dg-pouring-name">${d.name}</div>
              <div class="dg-pouring-deg">${item.baseProof >= 0 ? `+${item.baseProof}°` : `${item.baseProof}°`}</div>
              <p class="dg-pouring-desc">${d.desc}</p>
              <div class="dg-glass-grant">${grant ? `赠: ${grant.icon}${grant.name} Lv.${grantLv}` : '赠: 随机基本卡'}</div>
              <div class="dg-pouring-click-hint">点击查看卡牌详情</div>
            </button>
          `;
        })
        .join('');
      return `
        <div class="dg-modal-bg" data-act="close-modal">
          <div class="dg-modal wide" onclick="event.stopPropagation()">
            <div class="dg-modal-head">
              <h3>🔍 本轮配酒阶段原酒一览（已洗牌打乱位置）</h3>
              <button class="dg-btn-ghost" data-act="close-modal">✕</button>
            </div>
            <p class="dg-pouring-tip">以下为本轮配酒阶段生成的 3 杯原酒及其器型与状态，可对照场上已透视/已饮酒杯排除推理。</p>
            <div class="dg-pouring-grid">${cards}</div>
          </div>
        </div>
      `;
    }
    if (activeModal === 'rules') {
      return `
        <div class="dg-modal-bg" data-act="close-modal">
          <div class="dg-modal" onclick="event.stopPropagation()">
            <div class="dg-modal-head"><h3>📜 玩法与进阶机制</h3><button class="dg-btn-ghost" data-act="close-modal">✕</button></div>
            <ul class="dg-rules-list">
              <li><strong>双模式挑战：</strong>「自由模式」体验 6 重结局；「99 轮地狱模式」醺儿醉意上限逐轮攀升，打出<strong>超醉斩杀</strong>有 45% 概率跳过 10 轮！</li>
              <li><strong>玩家等级（最高 LV.20）：</strong>无论胜败，喝下的酒都会转化为经验值！升级永久提高醉意上限（+3°/级）、手牌上限（每 4 级 +1）与蜡烛上限（每 5 级 +1）。</li>
              <li><strong>卡牌升级（LV.1 → LV.3）：</strong>在暗黑吧台花费金币升级卡牌效果，如恶魔祝福可升至 x3、冰块稀释可直接清零、深渊加注高达 x5！</li>
              <li><strong>固定 3 选 2 & 每 3 回合醺诡：</strong>每轮 3 杯选 2 喝，每 3 轮醺儿会抛出一条负面规则（可免费接受或花 15 金币重掷）。</li>
              <li><strong>金币用途：</strong>喝酒与结算均可轻松获取金币，金币专用于换酒、重掷醺诡、解锁秘酒/卡牌与升级卡牌。</li>
            </ul>
          </div>
        </div>
      `;
    }
    if (activeModal === 'endings') {
      const items = ENDING_LIST.map((e) => {
        const done = save.unlockedEndings.includes(e.id);
        return `
          <div class="dg-end-item${done ? ' done' : ''}" style="--end-color:${e.color}">
            <div class="dg-end-head"><strong>${e.code} · ${done ? e.title : '？？？'}</strong><span>${done ? '已解锁 ✓' : '未解锁'}</span></div>
            <p class="dg-end-hint">条件：${e.hint}</p>
            ${done ? `<p class="dg-end-text">${e.epilogue}</p>` : ''}
          </div>
        `;
      }).join('');
      return `
        <div class="dg-modal-bg" data-act="close-modal">
          <div class="dg-modal wide" onclick="event.stopPropagation()">
            <div class="dg-modal-head"><h3>📖 万魔殿结局图鉴 (${save.unlockedEndings.length}/${ENDING_LIST.length})</h3><button class="dg-btn-ghost" data-act="close-modal">✕</button></div>
            <div class="dg-end-grid">${items}</div>
          </div>
        </div>
      `;
    }
    if (activeModal === 'achievements') {
      const prog = achievements.getProgress('drunken');
      return `
        <div class="dg-modal-bg" data-act="close-modal">
          <div class="dg-modal wide" onclick="event.stopPropagation()">
            <div class="dg-modal-head"><h3>🏅 酒馆诡酌 · 成就殿堂 (${prog.unlocked}/${prog.total})</h3><button class="dg-btn-ghost" data-act="close-modal">✕</button></div>
            <div class="ach-grid">${achievements.renderGridHtml('drunken')}</div>
          </div>
        </div>
      `;
    }
    const lbRows =
      save.leaderboard.length === 0
        ? `<div class="dg-empty-lb">暂无酒桌战绩，先来一局把女神灌翻吧！</div>`
        : `<table class="dg-lb-table">
            <thead><tr><th>排名</th><th>模式</th><th>积分</th><th>抵达轮数</th><th>超醉</th><th>结局</th><th>日期</th></tr></thead>
            <tbody>
              ${save.leaderboard
                .map(
                  (r, i) => `<tr><td>#${i + 1}</td><td>${r.mode === 'hell99' ? '🔥地狱99' : '🍷自由'}</td><td class="gold">${r.score}</td><td>第 ${r.maxRound} 轮</td><td>${r.overdrunks}</td><td>${r.endingTitle}</td><td>${r.date}</td></tr>`
                )
                .join('')}
            </tbody>
          </table>`;
    return `
      <div class="dg-modal-bg" data-act="close-modal">
        <div class="dg-modal wide" onclick="event.stopPropagation()">
          <div class="dg-modal-head"><h3>🏆 酒桌历史战绩排行</h3><button class="dg-btn-ghost" data-act="close-modal">✕</button></div>
          ${lbRows}
        </div>
      </div>
    `;
  }

  function bindDynamicEvents(): void {
    root.querySelectorAll<HTMLElement>('[data-select-mode]').forEach((el) => {
      el.addEventListener('click', () => {
        audio.unlock();
        audio.playClick();
        save.selectedMode = el.dataset.selectMode as DrunkenModeId;
        persistDrunkenSave(save);
        render();
      });
    });

    root.querySelectorAll<HTMLElement>('[data-act]').forEach((el) => {
      el.addEventListener('click', (e) => {
        if (el.dataset.act === 'close-modal' && e.target !== el) return;
        audio.unlock();
        audio.playClick();
        const act = el.dataset.act;
        if (act === 'back-hub') {
          audio.stopSpeech();
          onBackToHub();
        } else if (act === 'dismiss-cutin') {
          engine.dismissCutIn();
        } else if (act === 'start-run') engine.startNewRun(save.selectedMode);
        else if (act === 'open-bar-direct') engine.enterDarkBar();
        else if (act === 'back-dg-title') {
          engine.phase = 'title';
          render();
        } else if (act === 'reroll-tray') engine.rerollTray();
        else if (act === 'begin-shuffle') engine.beginShuffle();
        else if (act === 'go-bar') engine.enterDarkBar();
        else if (act === 'next-round') engine.nextRoundFromBar();
        else if (act === 'claim-escape') engine.claimEscapeEnding();
        else if (act === 'retry-candle') engine.retryAfterCandleLoss();
        else if (act === 'accept-curse') engine.acceptPendingCurse();
        else if (act === 'reroll-curse') engine.rerollPendingCurse();
        else if (act === 'open-pouring') {
          activeModal = 'pouring';
          render();
        } else if (act === 'open-rules') {
          activeModal = 'rules';
          render();
        } else if (act === 'open-endings') {
          activeModal = 'endings';
          render();
        } else if (act === 'open-ach') {
          activeModal = 'achievements';
          render();
        } else if (act === 'open-lb') {
          activeModal = 'leaderboard';
          render();
        } else if (act === 'close-modal') {
          activeModal = 'none';
          render();
        } else if (act === 'toggle-audio') {
          save.audioEnabled = !save.audioEnabled;
          audio.configure(save.audioEnabled, save.audioVolume);
          persistDrunkenSave(save);
          render();
        }
      });
    });

    root.querySelectorAll<HTMLElement>('[data-pick-basic]').forEach((el) => {
      el.addEventListener('click', () => {
        audio.unlock();
        engine.pickBasicCard(el.dataset.pickBasic as TrickCardId);
      });
    });

    root.querySelectorAll<HTMLElement>('[data-card]').forEach((el) => {
      el.addEventListener('click', () => {
        audio.unlock();
        engine.clickHandCard(Number(el.dataset.card));
      });
    });

    root.querySelectorAll<HTMLElement>('[data-inspect-drink]').forEach((el) => {
      el.addEventListener('click', () => {
        audio.unlock();
        audio.playClick();
        inspectedDrinkId = el.dataset.inspectDrink as DrinkId;
        activeModal = 'drink_info';
        render();
      });
    });

    root.querySelectorAll<HTMLElement>('[data-glass]').forEach((el) => {
      el.addEventListener('click', () => {
        audio.unlock();
        engine.clickGlass(Number(el.dataset.glass));
      });
    });

    root.querySelectorAll<HTMLElement>('[data-buy-drink]').forEach((el) => {
      el.addEventListener('click', () => engine.unlockSinDrink(el.dataset.buyDrink as DrinkId));
    });
    root.querySelectorAll<HTMLElement>('[data-upgrade-card]').forEach((el) => {
      el.addEventListener('click', () => engine.upgradeCard(el.dataset.upgradeCard as TrickCardId));
    });
  }

  render();

  return () => {
    audio.stopSpeech();
    window.removeEventListener('pointerdown', onUnlock);
    root.innerHTML = '';
  };
}
