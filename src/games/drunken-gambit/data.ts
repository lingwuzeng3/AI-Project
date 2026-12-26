import {
  DrinkDef,
  DrinkId,
  EndingDef,
  EndingId,
  GoddessCurseDef,
  GoddessCurseId,
  RelicDef,
  TrickCardDef,
  TrickCardId,
} from './types';

export const MAX_PLAYER_LEVEL = 20;
export const MAX_CARD_LEVEL = 3;
export const HELL_TARGET_ROUND = 99;

export function getXpForLevel(level: number): number {
  return 35 + level * 20;
}

export function getPlayerMaxDrunkByLevel(level: number): number {
  return 55 + (level - 1) * 3;
}

export function getMaxHandByLevel(level: number): number {
  return 3 + Math.floor(level / 4);
}

export function getMaxCandlesByLevel(level: number): number {
  return 2 + Math.floor(level / 5);
}

export function getCardUpgradeCost(currentLevel: number): number {
  return currentLevel === 1 ? 35 : 60;
}

export const GODDESS_CURSES: Record<GoddessCurseId, GoddessCurseDef> = {
  curse_heavy_hand: {
    id: 'curse_heavy_hand',
    name: '灼喉诅咒',
    icon: '🔥',
    desc: '【本回合】你饮酒受到的醉意翻倍（x2）且额外 +10°！',
  },
  curse_card_limit: {
    id: 'curse_card_limit',
    name: '诡术封印',
    icon: '⛓️',
    desc: '【本回合】封印所有普通酒诡卡（仅【破诡圣印】可强行破封）！',
  },
  curse_goddess_resist: {
    id: 'curse_goddess_resist',
    name: '酒神耐性',
    icon: '🛡️',
    desc: '【本回合】绯月·醺儿受到的所有醉意直接减半（-50%）！',
  },
  curse_no_basic: {
    id: 'curse_no_basic',
    name: '断供契约',
    icon: '🚫',
    desc: '【本回合】无法获得任何新卡牌，且立刻随机弃掉 1 张手牌！',
  },
  curse_volatile: {
    id: 'curse_volatile',
    name: '烈度升腾',
    icon: '🌋',
    desc: '【本回合】配出的 3 杯酒基础度数全部翻倍（x2）！',
  },
  curse_blur_roster: {
    id: 'curse_blur_roster',
    name: '醉眼迷雾',
    icon: '🌫️',
    desc: '【本回合】完全遮蔽酒单与配酒详情，且禁用【透视之眼】！',
  },
};

export const GODDESS_CURSE_LIST: GoddessCurseDef[] = Object.values(GODDESS_CURSES);

// ===== 10 DRINKS: 3 BASIC + 7 SEVEN DEADLY SINS =====
export const DRINKS: Record<DrinkId, DrinkDef> = {
  // 3 Basic Drinks (grant random Basic Card)
  water: {
    id: 'water',
    name: '微润清泉',
    enName: 'SPRING WATER',
    proof: 1,
    color: '#93c5fd',
    glow: 'rgba(147, 197, 253, 0.45)',
    shape: 'tumbler',
    desc: '1° 基本酒 · 直筒水晶杯。饮用随机赠 1 张基本卡。',
  },
  ale: {
    id: 'ale',
    name: '微醺黑麦',
    enName: 'DARK ALE',
    proof: 5,
    color: '#d97706',
    glow: 'rgba(217, 119, 6, 0.45)',
    shape: 'mug',
    desc: '5° 基本酒 · 啤酒大扎杯。饮用随机赠 1 张基本卡。',
  },
  crimson: {
    id: 'crimson',
    name: '绯红玛格丽特',
    enName: 'CRIMSON MARGARITA',
    proof: 9,
    color: '#e11d48',
    glow: 'rgba(225, 29, 72, 0.5)',
    shape: 'martini',
    desc: '9° 基本酒 · 三角马提尼杯。饮用随机赠 1 张基本卡。',
  },

  // 7 Seven Deadly Sins Liquors (1-to-1 with 7 Advanced Cards)
  sin_wrath: {
    id: 'sin_wrath',
    name: '【暴怒】狱火烈酿',
    enName: 'SIN OF WRATH',
    proof: 15,
    color: '#ff4500',
    glow: 'rgba(255, 69, 0, 0.7)',
    shape: 'demon',
    isSin: true,
    unlockCost: 50,
    special: 'wrath',
    grantCard: 'blood_toast',
    desc: '15° 怒火焚烧：剩余未饮酒杯烈度 x2 并 +10° · 赠【🩸血酒共饮】。',
  },
  sin_lust: {
    id: 'sin_lust',
    name: '【色欲】绯梦桃露',
    enName: 'SIN OF LUST',
    proof: 9,
    color: '#ec4899',
    glow: 'rgba(236, 72, 153, 0.6)',
    shape: 'flute',
    isSin: true,
    unlockCost: 45,
    special: 'lust',
    grantCard: 'double_gulp',
    desc: '9° 绯梦魅惑：溅射对方上限 10%（≥12°）且本回合对方易醉 +45% · 赠【🥂双杯连饮】。',
  },
  sin_sloth: {
    id: 'sin_sloth',
    name: '【怠惰】静谧冰露',
    enName: 'SIN OF SLOTH',
    proof: -8,
    color: '#38bdf8',
    glow: 'rgba(56, 189, 248, 0.6)',
    shape: 'crystal',
    isSin: true,
    unlockCost: 55,
    special: 'sloth',
    grantCard: 'shield',
    desc: '-8° 静谧沉眠：醒酒 25% 上限（≥15°）、暂停醺诡并获 50% 护盾 · 赠【🛡️防醉屏障】。',
  },
  sin_greed: {
    id: 'sin_greed',
    name: '【贪婪】鎏金陈酿',
    enName: 'SIN OF GREED',
    proof: 9,
    color: '#fbbf24',
    glow: 'rgba(251, 191, 36, 0.65)',
    shape: 'chalice',
    isSin: true,
    unlockCost: 45,
    special: 'greed',
    grantCard: 'steal_card',
    desc: '9° 鎏金生财：立刻 +80 金币且 +2 次免费换酒 · 赠【🃏袖里乾坤】。',
  },
  sin_gluttony: {
    id: 'sin_gluttony',
    name: '【暴食】深渊黑啤',
    enName: 'SIN OF GLUTTONY',
    proof: 12,
    color: '#a855f7',
    glow: 'rgba(168, 85, 247, 0.6)',
    shape: 'tankard',
    isSin: true,
    unlockCost: 55,
    special: 'gluttony',
    grantCard: 'amplify_all',
    desc: '12° 贪食连饮：额外 +60 XP 且 100% 再抽 2 张基本卡 · 赠【🌋酒气升腾】。',
  },
  sin_envy: {
    id: 'sin_envy',
    name: '【嫉妒】翠毒苦艾',
    enName: 'SIN OF ENVY',
    proof: 15,
    color: '#10b981',
    glow: 'rgba(16, 185, 129, 0.6)',
    shape: 'tulip',
    isSin: true,
    unlockCost: 60,
    special: 'envy',
    grantCard: 'soul_shatter',
    desc: '15° 嫉妒拉扯：对方醉意比例低于你时，按对方上限补足 60% 差值（≥18°）· 赠【⚡规则撕裂】。',
  },
  sin_pride: {
    id: 'sin_pride',
    name: '【傲慢】王权白兰地',
    enName: 'SIN OF PRIDE',
    proof: 16,
    color: '#f43f5e',
    glow: 'rgba(244, 63, 94, 0.7)',
    shape: 'crown',
    isSin: true,
    unlockCost: 65,
    special: 'pride',
    grantCard: 'purge_curse',
    desc: '16° 君王威压：本回合封印醺儿反制技且令其易醉 +50% · 赠【✝️破诡圣印】。',
  },
};

// ===== 12 CARDS: 5 BASIC + 7 ADVANCED =====
export const TRICK_CARDS: Record<TrickCardId, TrickCardDef> = {
  // --- 5 Basic Cards ---
  peek: {
    id: 'peek',
    name: '透视之眼',
    enName: 'PEEK',
    icon: '👁️',
    isBasic: true,
    category: 'intel',
    needsGlassTarget: true,
    desc: '【基本卡】查验指定 1 杯酒的真实酒名与度数。',
    levelDescs: [
      '查验指定 1 杯酒的真实酒名与度数。',
      '查验指定 1 杯酒；若度数 ≥9°，额外使其 +2°！',
      '查验指定 1 杯酒，并顺带揭示另 1 杯未知酒！',
    ],
  },
  double_proof: {
    id: 'double_proof',
    name: '恶魔祝福',
    enName: 'DOUBLE PROOF',
    icon: '🔥',
    isBasic: true,
    category: 'boost',
    needsGlassTarget: true,
    desc: '【基本卡】揭示指定 1 杯酒并大幅放大其烈度倍率！',
    levelDescs: [
      '揭示指定 1 杯酒，本轮烈度 x2！',
      '揭示指定 1 杯酒，本轮烈度 x3！',
      '揭示指定 1 杯酒，本轮烈度 x4！',
    ],
  },
  dilute: {
    id: 'dilute',
    name: '冰块稀释',
    enName: 'DILUTE',
    icon: '🧊',
    isBasic: true,
    category: 'defense',
    needsGlassTarget: true,
    desc: '【基本卡】揭示指定 1 杯酒并降低其度数。',
    levelDescs: [
      '揭示指定 1 杯酒，将其烈度降低 35%。',
      '揭示指定 1 杯酒，将其烈度降低 55%！',
      '揭示指定 1 杯酒，将其烈度降低 75%！',
    ],
  },
  force_feed: {
    id: 'force_feed',
    name: '强行劝酒',
    enName: 'FORCE FEED',
    icon: '🍷',
    isBasic: true,
    category: 'control',
    needsGlassTarget: true,
    desc: '【基本卡】跳过自己选杯，直接强迫女神喝下指定酒杯！',
    levelDescs: [
      '强迫女神立刻饮下指定的 1 杯酒。',
      '强迫女神饮下指定酒杯，并额外附加 +3° 醉意！',
      '强迫女神饮下指定酒杯，并额外附加 +7° 醉意！',
    ],
  },
  sober_pill: {
    id: 'sober_pill',
    name: '醒酒护符',
    enName: 'SOBER CHARM',
    icon: '💊',
    isBasic: true,
    category: 'defense',
    desc: '【基本卡】立刻降低自身醉意值。',
    levelDescs: [
      '立刻降低自身 6° 醉意。',
      '立刻降低自身 11° 醉意。',
      '立刻降低自身 17° 醉意！',
    ],
  },

  // --- 7 Advanced Cards (1-to-1 with 7 Sins) ---
  shield: {
    id: 'shield',
    name: '防醉屏障',
    enName: 'VELVET SHIELD',
    icon: '🛡️',
    isBasic: false,
    category: 'defense',
    desc: '【怠惰专属】本回合自身下次饮酒受到的醉意大幅减免。',
    levelDescs: [
      '本回合下次饮酒醉意减免 75%。',
      '本回合下次饮酒醉意减免 100%（完全免疫）！',
      '本回合下次饮酒醉意减免 100%，并额外醒酒 -10°！',
    ],
  },
  double_gulp: {
    id: 'double_gulp',
    name: '双杯连饮',
    enName: 'DOUBLE GULP',
    icon: '🥂',
    isBasic: false,
    category: 'control',
    desc: '【色欲专属】女神本回合必须连续喝下 2 杯酒！',
    levelDescs: [
      '女神本回合必须连续喝下 2 杯酒。',
      '女神连喝 2 杯，且本回合易醉 +15%！',
      '女神连喝 2 杯，且本回合易醉 +30%！',
    ],
  },
  steal_card: {
    id: 'steal_card',
    name: '袖里乾坤',
    enName: 'SLEIGHT OF HAND',
    icon: '🃏',
    isBasic: false,
    category: 'intel',
    desc: '【贪婪专属】从基本卡池中自由挑选卡牌加入手牌！',
    levelDescs: [
      '从 5 张基本卡中自选 1 张加入手牌！',
      '从 5 张基本卡中自选 2 张加入手牌！',
      '从 5 张基本卡中自选 2 张加入手牌，且自身醒酒 -4°！',
    ],
  },
  amplify_all: {
    id: 'amplify_all',
    name: '酒气升腾',
    enName: 'INTOXICATE ALL',
    icon: '🌋',
    isBasic: false,
    category: 'boost',
    desc: '【暴食专属】提升场上所有未饮酒杯的基础度数。',
    levelDescs: [
      '场上所有未饮酒杯基础度数 +4°。',
      '场上所有未饮酒杯基础度数 +7°。',
      '场上所有未饮酒杯基础度数 +10°！',
    ],
  },
  blood_toast: {
    id: 'blood_toast',
    name: '血酒共饮',
    enName: 'BLOOD TOAST',
    icon: '🩸',
    isBasic: false,
    category: 'forbidden',
    drunkThreshold: 50,
    desc: '【暴怒专属 · 禁术≥50%】将自身醉意直接转移给女神！',
    levelDescs: [
      '【禁术≥50%】转移自身当前醉意的 30% 给女神！',
      '【禁术≥50%】转移自身当前醉意的 50% 给女神！',
      '【禁术≥50%】转移自身当前醉意的 100% 给女神（清零反杀）！',
    ],
  },
  soul_shatter: {
    id: 'soul_shatter',
    name: '规则撕裂',
    enName: 'RULE SHATTER',
    icon: '⚡',
    isBasic: false,
    category: 'forbidden',
    drunkThreshold: 50,
    desc: '【嫉妒专属 · 禁术≥50%】透视全场并提升女神易醉倍率！',
    levelDescs: [
      '【禁术≥50%】透视全场，本回合女神受到醉意 +30%！',
      '【禁术≥50%】透视全场，本回合女神受到醉意 +50%！',
      '【禁术≥50%】透视全场，本回合女神受到醉意 +100%（翻倍）！',
    ],
  },
  purge_curse: {
    id: 'purge_curse',
    name: '破诡圣印',
    enName: 'CURSE PURGE',
    icon: '✝️',
    isBasic: false,
    category: 'forbidden',
    drunkThreshold: 50,
    desc: '【傲慢专属 · 禁术≥50%】立即净化本回合醺诡负面规则，并反伤女神！',
    levelDescs: [
      '【禁术≥50%】净化本回合醺诡负面规则，并使女神醉意 +8°！',
      '【禁术≥50%】净化本回合醺诡负面规则，并使女神醉意 +14°！',
      '【禁术≥50%】净化本回合醺诡负面规则，并使女神醉意 +20°！',
    ],
  },
};

export const RELICS: RelicDef[] = [
  {
    id: 'silver_opener',
    name: '白银开瓶器',
    icon: '🗝️',
    unlockLevel: 5,
    desc: '【LV.5 解锁】每轮 +1 次免费换酒，且开局多抽 1 张基本卡。',
  },
  {
    id: 'golden_chalice',
    name: '黄金圣杯',
    icon: '🏆',
    unlockLevel: 10,
    desc: '【LV.10 解锁】超醉门槛放宽至 +8°，且每次超醉额外 +50 金币。',
  },
  {
    id: 'goddess_shard',
    name: '女神残魂',
    icon: '💎',
    unlockLevel: 15,
    desc: '【LV.15 解锁】集齐三秘宝后超醉击败女神即可触发真结局！',
  },
];

export const ENDINGS: Record<EndingId, EndingDef> = {
  end_normal: {
    id: 'end_normal',
    code: 'END 01',
    title: '微醺逃生',
    badge: 'NORMAL ENDING',
    color: '#fbbf24',
    hint: '自由模式连续灌翻酒馆女神 3 轮后选择推门离开。',
    epilogue: '绯月·醺儿趴在暗红吧台上含糊地喊着你的名字。你趁着夜色推开万魔殿的大门，保住了自己的灵魂与清醒。',
  },
  end_overdrunk: {
    id: 'end_overdrunk',
    code: 'END 02',
    title: '酒桌霸主',
    badge: 'OVERDRUNK ENDING',
    color: '#f43f5e',
    hint: '单次旅程中累计触发 2 次以上「超醉斩杀」并通关。',
    epilogue: '接连的精密算计与超醉绝杀彻底击溃了酒之恶魔的傲慢。万魔殿的霓虹为你亮起——今晚的赌桌只有一个王者。',
  },
  end_true: {
    id: 'end_true',
    code: 'END 03',
    title: '破晓：酒神臣服',
    badge: 'TRUE ENDING',
    color: '#ffd23f',
    hint: '达到 LV.15 集齐三秘宝，并以「超醉斩杀」击败女神（或通关 99 轮地狱模式）。',
    epilogue: '三件秘宝共鸣出金色辉光，粉碎了万魔殿的永恒诅咒。绯月·醺儿红着脸递上酒馆钥匙：“好吧……以后这间酒馆，还有我，都归你管了。”',
  },
  end_blackout: {
    id: 'end_blackout',
    code: 'END 04',
    title: '断片沉沦',
    badge: 'BAD ENDING',
    color: '#9f1239',
    hint: '灵魂蜡烛全部熄灭，在烈酒中彻底失去意识。',
    epilogue: '最后一根灵魂蜡烛熄灭。视野陷入绯红的旋涡，耳边传来醺儿甜腻的轻笑：“太好了，今晚你哪儿也别想去了呢～”',
  },
  end_forbidden: {
    id: 'end_forbidden',
    code: 'END 05',
    title: '深渊共鸣',
    badge: 'SECRET ENDING',
    color: '#c084fc',
    hint: '在自身醉意 ≥ 75% 的濒危状态下，使用醉态禁术卡反杀赢得胜利。',
    epilogue: '你在断片边缘撕裂了酒馆规则，以疯魔对抗疯魔。醺儿眼中闪过前所未有的狂喜——你比恶魔更像恶魔。',
  },
  end_sober: {
    id: 'end_sober',
    code: 'END 06',
    title: '千杯不醉',
    badge: 'MASTER ENDING',
    color: '#38bdf8',
    hint: '在自身醉意 ≤ 20% 的绝对冷静状态下灌翻女神并通关。',
    epilogue: '全程滴酒未沾、算无遗策。酒馆女神怀疑人生地晃着空杯：“你真的是人类吗？我的酒对你完全没用？！”',
  },
};

export const ENDING_LIST: EndingDef[] = Object.values(ENDINGS);

export const BASIC_CARD_POOL: TrickCardId[] = [
  'peek',
  'double_proof',
  'dilute',
  'force_feed',
  'sober_pill',
];

// Start with ONLY the 3 Basic Drinks & 5 Basic Cards! All 7 Sins unlocked in Dark Bar!
export const BASE_UNLOCKED_DRINKS: DrinkId[] = ['water', 'ale', 'crimson'];
export const BASE_UNLOCKED_CARDS: TrickCardId[] = [...BASIC_CARD_POOL];

export function getDefaultCardLevels(): Record<TrickCardId, number> {
  return {
    peek: 1,
    double_proof: 1,
    dilute: 1,
    force_feed: 1,
    sober_pill: 1,
    shield: 1,
    double_gulp: 1,
    steal_card: 1,
    amplify_all: 1,
    blood_toast: 1,
    soul_shatter: 1,
    purge_curse: 1,
  };
}

export const GODDESS_LINES = {
  intro: [
    '欢迎来到万魔殿～今晚不把我灌醉，你可别想走出这扇门哦。',
    '呵呵，又来送上门的酒鬼了？先看看今晚的酒单吧～',
    '来吧，猜猜哪杯是清泉，哪杯能让你立刻断片？',
  ],
  shuffle: [
    '看好了吗？我要开始洗杯子咯～眼睛别眨！',
    '叮铃哐啷～现在你还能分清哪杯是烈酒吗？',
  ],
  playerSafe: [
    '切，运气不错嘛，居然挑到了低度酒。',
    '哼，这么点度数可不够看哦。',
  ],
  playerHeavy: [
    '噗哈哈！脸红得像番茄一样了呢～再喝一杯吧！',
    '哎呀呀，这杯好像很烈呢，还能站稳吗？',
  ],
  goddessSafe: [
    '呼～还好只是低度酒，差点被你算计了！',
    '感谢招待，清爽解渴～轮到你咯！',
  ],
  goddessHeavy: [
    '呜咳……！你、你刚才对这杯酒动了什么手脚？！',
    '唔……好烫……头有点晕了……你这家伙真卑鄙！',
  ],
  goddessCounter: [
    '以为只有你会出老千吗？接招吧——酒馆女神的恶作剧！',
    '呵呵，规则可不是你一个人说了算的哦～',
  ],
  overdrunk: [
    '呜哇——！！天旋地转……度数超标了……我、我认输啦……！',
  ],
};
