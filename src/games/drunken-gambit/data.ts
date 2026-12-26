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
  return 3 + Math.floor(level / 4); // LV.1=3, LV.4=4, LV.8=5, LV.12=6, LV.16=7, LV.20=8
}

export function getMaxCandlesByLevel(level: number): number {
  return 2 + Math.floor(level / 5); // LV.1=2, LV.5=3, LV.10=4, LV.15=5, LV.20=6
}

export function getCardUpgradeCost(currentLevel: number): number {
  return currentLevel === 1 ? 35 : 60;
}

export const GODDESS_CURSES: Record<GoddessCurseId, GoddessCurseDef> = {
  curse_heavy_hand: {
    id: 'curse_heavy_hand',
    name: '灼喉诅咒',
    icon: '🔥',
    desc: '你每次饮酒额外受到 +3° 醉意。',
  },
  curse_card_limit: {
    id: 'curse_card_limit',
    name: '诡术封印',
    icon: '⛓️',
    desc: '你每回合最多只能打出 1 张酒诡卡。',
  },
  curse_goddess_resist: {
    id: 'curse_goddess_resist',
    name: '酒神耐性',
    icon: '🛡️',
    desc: '绯月·醺儿每次饮酒受到的醉意 -2°（最低 0°）。',
  },
  curse_no_basic: {
    id: 'curse_no_basic',
    name: '断供契约',
    icon: '🚫',
    desc: '每轮不再随机补充基本卡（仅靠喝酒获卡）。',
  },
  curse_volatile: {
    id: 'curse_volatile',
    name: '烈度升腾',
    icon: '🌋',
    desc: '后续配出的所有酒基础度数额外 +3°！',
  },
  curse_blur_roster: {
    id: 'curse_blur_roster',
    name: '醉眼迷雾',
    icon: '🌫️',
    desc: '洗杯后无法打开「配酒阶段详情」查看原酒。',
  },
};

export const GODDESS_CURSE_LIST: GoddessCurseDef[] = Object.values(GODDESS_CURSES);

export const DRINKS: Record<DrinkId, DrinkDef> = {
  water: {
    id: 'water',
    name: '微润清泉',
    enName: 'SPRING WATER',
    proof: 1,
    color: '#93c5fd',
    glow: 'rgba(147, 197, 253, 0.45)',
    shape: 'tumbler',
    desc: '1° 清冽泉水，直筒水晶杯。饮用赠【透视之眼】。',
    grantCard: 'peek',
  },
  ale: {
    id: 'ale',
    name: '微醺黑麦',
    enName: 'DARK ALE',
    proof: 5,
    color: '#d97706',
    glow: 'rgba(217, 119, 6, 0.45)',
    shape: 'mug',
    desc: '5° 低度麦酒，厚重啤酒大扎杯。饮用赠【防醉屏障】。',
    grantCard: 'shield',
  },
  crimson: {
    id: 'crimson',
    name: '绯红玛格丽特',
    enName: 'CRIMSON MARGARITA',
    proof: 9,
    color: '#e11d48',
    glow: 'rgba(225, 29, 72, 0.5)',
    shape: 'martini',
    desc: '9° 鸡尾酒，经典三角马提尼杯。饮用赠【强行劝酒】。',
    grantCard: 'force_feed',
  },
  absinthe: {
    id: 'absinthe',
    name: '绿仙苦艾',
    enName: 'ABSINTHE',
    proof: 15,
    color: '#10b981',
    glow: 'rgba(16, 185, 129, 0.5)',
    shape: 'tulip',
    desc: '15° 高度苦艾，哥特郁金香杯。饮用赠【灵魂窥探】。',
    grantCard: 'scan_all',
  },
  hellfire: {
    id: 'hellfire',
    name: '万魔殿烈焰',
    enName: 'HELLFIRE VODKA',
    proof: 15,
    color: '#ff2442',
    glow: 'rgba(255, 36, 66, 0.65)',
    shape: 'rocks',
    desc: '15° 灼热烈酒，厚底威士忌方杯。饮用赠禁术【血酒共饮】。',
    grantCard: 'blood_toast',
  },
  sin_wrath: {
    id: 'sin_wrath',
    name: '【暴怒】狱火烈酿',
    enName: 'SIN OF WRATH',
    proof: 18,
    color: '#ff4500',
    glow: 'rgba(255, 69, 0, 0.7)',
    shape: 'demon',
    desc: '18° 尖角恶魔圣杯！饮用赠禁术【深渊加注】。',
    grantCard: 'abyss_raise',
    isSin: true,
    unlockCost: 65,
    special: 'wrath',
  },
  sin_lust: {
    id: 'sin_lust',
    name: '【色欲】绯梦桃露',
    enName: 'SIN OF LUST',
    proof: 9,
    color: '#ec4899',
    glow: 'rgba(236, 72, 153, 0.6)',
    shape: 'flute',
    desc: '9° 细长香槟笛杯，溅射对方 +4°。饮用赠【双杯连饮】。',
    grantCard: 'double_gulp',
    isSin: true,
    unlockCost: 55,
    special: 'lust',
  },
  sin_sloth: {
    id: 'sin_sloth',
    name: '【怠惰】静谧冰露',
    enName: 'SIN OF SLOTH',
    proof: -8,
    color: '#38bdf8',
    glow: 'rgba(56, 189, 248, 0.6)',
    shape: 'crystal',
    desc: '-8° 菱形冰晶杯，奇迹醒酒！饮用赠禁术【规则撕裂】。',
    grantCard: 'soul_shatter',
    isSin: true,
    unlockCost: 60,
    special: 'sloth',
  },
  sin_greed: {
    id: 'sin_greed',
    name: '【贪婪】鎏金陈酿',
    enName: 'SIN OF GREED',
    proof: 9,
    color: '#fbbf24',
    glow: 'rgba(251, 191, 36, 0.65)',
    shape: 'chalice',
    desc: '9° 宽口黄金圣杯，饮用得 +35 金币！饮用赠【酒气升腾】。',
    grantCard: 'amplify_all',
    isSin: true,
    unlockCost: 50,
    special: 'greed',
  },
};

export const TRICK_CARDS: Record<TrickCardId, TrickCardDef> = {
  peek: {
    id: 'peek',
    name: '透视之眼',
    enName: 'PEEK',
    icon: '👁️',
    category: 'intel',
    needsGlassTarget: true,
    desc: '查验指定酒杯的真实酒名与度数。',
    levelDescs: [
      '查验指定 1 杯酒的真实酒名与度数。',
      '查验指定 1 杯酒；若度数 ≥9°，额外使其 +3°！',
      '查验指定 1 杯酒，并同时随机揭示另 1 杯未知酒！',
    ],
  },
  scan_all: {
    id: 'scan_all',
    name: '灵魂窥探',
    enName: 'SOUL SCAN',
    icon: '🔮',
    category: 'intel',
    desc: '随机揭示场上未知酒液。',
    levelDescs: [
      '随机揭示场上 1 杯未知酒液。',
      '随机揭示场上最多 2 杯未知酒液。',
      '直接透视全场所有 3 杯酒液！',
    ],
  },
  double_proof: {
    id: 'double_proof',
    name: '恶魔祝福',
    enName: 'DOUBLE PROOF',
    icon: '🔥',
    category: 'boost',
    needsGlassTarget: true,
    desc: '揭示指定 1 杯酒并大幅放大其烈度倍率！',
    levelDescs: [
      '揭示指定 1 杯酒，本轮烈度 x2！',
      '揭示指定 1 杯酒，本轮烈度 x2.5！',
      '揭示指定 1 杯酒，本轮烈度 x3！',
    ],
  },
  force_feed: {
    id: 'force_feed',
    name: '强行劝酒',
    enName: 'FORCE FEED',
    icon: '🍷',
    category: 'control',
    needsGlassTarget: true,
    desc: '跳过自己选杯，直接强迫女神喝下指定酒杯！',
    levelDescs: [
      '强迫女神立刻饮下指定的 1 杯酒。',
      '强迫女神饮下指定酒杯，并额外附加 +4° 醉意！',
      '强迫女神饮下指定酒杯，并额外附加 +9° 醉意！',
    ],
  },
  swap_glass: {
    id: 'swap_glass',
    name: '偷梁换柱',
    enName: 'SWAP',
    icon: '🔀',
    category: 'control',
    needsTwoGlasses: true,
    desc: '交换场上任意 2 杯酒的位置。',
    levelDescs: [
      '交换场上任意 2 杯酒的位置。',
      '交换 2 杯酒的位置，并揭示其中第 1 杯！',
      '交换 2 杯酒的位置，并同时揭示这两杯酒！',
    ],
  },
  dilute: {
    id: 'dilute',
    name: '冰块稀释',
    enName: 'DILUTE',
    icon: '🧊',
    category: 'defense',
    needsGlassTarget: true,
    desc: '揭示指定 1 杯酒并降低其度数。',
    levelDescs: [
      '揭示指定 1 杯酒，将其烈度减半（50%）。',
      '揭示指定 1 杯酒，将其烈度降至 25%！',
      '揭示指定 1 杯酒，将其彻底稀释为 0° 清水！',
    ],
  },
  sober_pill: {
    id: 'sober_pill',
    name: '醒酒护符',
    enName: 'SOBER CHARM',
    icon: '💊',
    category: 'defense',
    desc: '立刻降低自身醉意值。',
    levelDescs: [
      '立刻降低自身 8° 醉意。',
      '立刻降低自身 14° 醉意。',
      '立刻降低自身 22° 醉意！',
    ],
  },
  shield: {
    id: 'shield',
    name: '防醉屏障',
    enName: 'VELVET SHIELD',
    icon: '🛡️',
    category: 'defense',
    desc: '本回合自身下次饮酒受到的醉意大幅减免。',
    levelDescs: [
      '本回合下次饮酒醉意减免 50%。',
      '本回合下次饮酒醉意减免 75%！',
      '本回合下次饮酒完全免疫 100% 醉意！',
    ],
  },
  double_gulp: {
    id: 'double_gulp',
    name: '双杯连饮',
    enName: 'DOUBLE GULP',
    icon: '🥂',
    category: 'control',
    desc: '女神本回合必须连续喝下 2 杯酒！',
    levelDescs: [
      '女神本回合必须连续喝下 2 杯酒。',
      '女神连喝 2 杯，且本回合易醉 +20%！',
      '女神连喝 2 杯，且本回合易醉 +40%！',
    ],
    unlockCost: 45,
  },
  steal_card: {
    id: 'steal_card',
    name: '袖里乾坤',
    enName: 'SLEIGHT OF HAND',
    icon: '🃏',
    category: 'intel',
    desc: '立即额外抽取随机基本卡。',
    levelDescs: [
      '立即额外抽取 1 张随机基本卡。',
      '立即额外抽取 2 张随机基本卡。',
      '立即额外抽取 3 张随机基本卡！',
    ],
  },
  amplify_all: {
    id: 'amplify_all',
    name: '酒气升腾',
    enName: 'INTOXICATE ALL',
    icon: '🌋',
    category: 'boost',
    desc: '提升场上所有未饮酒杯的基础度数。',
    levelDescs: [
      '场上所有未饮酒杯基础度数 +4°。',
      '场上所有未饮酒杯基础度数 +7°。',
      '场上所有未饮酒杯基础度数 +11°！',
    ],
    unlockCost: 45,
  },
  blood_toast: {
    id: 'blood_toast',
    name: '血酒共饮',
    enName: 'BLOOD TOAST',
    icon: '🩸',
    category: 'forbidden',
    drunkThreshold: 50,
    desc: '【禁术 · 醉意≥50%】将自身部分醉意直接转移给女神！',
    levelDescs: [
      '【禁术≥50%】转移自身当前醉意的 25% 给女神！',
      '【禁术≥50%】转移自身当前醉意的 35% 给女神！',
      '【禁术≥50%】转移自身当前醉意的 45% 给女神！',
    ],
  },
  abyss_raise: {
    id: 'abyss_raise',
    name: '深渊加注',
    enName: 'ABYSS RAISE',
    icon: '☠️',
    category: 'forbidden',
    needsGlassTarget: true,
    drunkThreshold: 50,
    desc: '【禁术 · 醉意≥50%】指定 1 杯酒大幅增倍并强制女神饮下！',
    levelDescs: [
      '【禁术≥50%】揭示指定酒杯，烈度 x3 并强制女神饮下！',
      '【禁术≥50%】揭示指定酒杯，烈度 x4 并强制女神饮下！',
      '【禁术≥50%】揭示指定酒杯，烈度 x5 并强制女神饮下！',
    ],
    unlockCost: 55,
  },
  soul_shatter: {
    id: 'soul_shatter',
    name: '规则撕裂',
    enName: 'RULE SHATTER',
    icon: '⚡',
    category: 'forbidden',
    drunkThreshold: 50,
    desc: '【禁术 · 醉意≥50%】透视全场并大幅提升女神易醉倍率！',
    levelDescs: [
      '【禁术≥50%】透视全场，本回合女神受到醉意 +50%！',
      '【禁术≥50%】透视全场，本回合女神受到醉意 +75%！',
      '【禁术≥50%】透视全场，本回合女神受到醉意 +100%（翻倍）！',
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
  'swap_glass',
  'shield',
  'sober_pill',
];

export const BASE_UNLOCKED_DRINKS: DrinkId[] = ['water', 'ale', 'crimson', 'absinthe', 'hellfire'];
export const BASE_UNLOCKED_CARDS: TrickCardId[] = [
  'peek',
  'scan_all',
  'double_proof',
  'force_feed',
  'swap_glass',
  'dilute',
  'sober_pill',
  'shield',
  'steal_card',
  'blood_toast',
  'soul_shatter',
];

export function getDefaultCardLevels(): Record<TrickCardId, number> {
  return {
    peek: 1,
    scan_all: 1,
    double_proof: 1,
    force_feed: 1,
    swap_glass: 1,
    dilute: 1,
    sober_pill: 1,
    shield: 1,
    double_gulp: 1,
    steal_card: 1,
    amplify_all: 1,
    blood_toast: 1,
    abyss_raise: 1,
    soul_shatter: 1,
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
    '叮铃哐啷～现在你还能分清哪杯是烈焰伏特加吗？',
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
