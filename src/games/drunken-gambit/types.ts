export type DrinkId =
  | 'water'
  | 'ale'
  | 'crimson'
  | 'sin_wrath'
  | 'sin_lust'
  | 'sin_sloth'
  | 'sin_greed'
  | 'sin_gluttony'
  | 'sin_envy'
  | 'sin_pride';

export type TrickCardId =
  // 5 Basic Cards
  | 'peek'
  | 'double_proof'
  | 'dilute'
  | 'force_feed'
  | 'sober_pill'
  // 7 Advanced Cards (1-to-1 with 7 Deadly Sins liquors)
  | 'blood_toast'
  | 'double_gulp'
  | 'shield'
  | 'steal_card'
  | 'amplify_all'
  | 'soul_shatter'
  | 'purge_curse';

export type DrunkenModeId = 'free' | 'hell99';

export type RelicId = 'silver_opener' | 'golden_chalice' | 'goddess_shard';

export type EndingId =
  | 'end_normal'
  | 'end_overdrunk'
  | 'end_true'
  | 'end_blackout'
  | 'end_forbidden'
  | 'end_sober';

export type GoddessMood = 'smug' | 'tipsy' | 'flustered' | 'wasted' | 'yandere';

export type GoddessCurseId =
  | 'curse_heavy_hand'
  | 'curse_card_limit'
  | 'curse_goddess_resist'
  | 'curse_no_basic'
  | 'curse_volatile'
  | 'curse_blur_roster';

export interface ActiveCurse {
  id: GoddessCurseId;
  remainingTrays: number;
}

export interface GoddessCurseDef {
  id: GoddessCurseId;
  name: string;
  icon: string;
  desc: string;
}

export type DuelPhase =
  | 'title'
  | 'preview'
  | 'shuffling'
  | 'player_turn'
  | 'goddess_turn'
  | 'curse_pick'
  | 'round_win'
  | 'round_lose'
  | 'bar'
  | 'ending';

export type GlassShape =
  | 'tumbler'
  | 'mug'
  | 'martini'
  | 'demon'
  | 'flute'
  | 'crystal'
  | 'chalice'
  | 'tankard'
  | 'tulip'
  | 'crown';

export interface DrinkDef {
  id: DrinkId;
  name: string;
  enName: string;
  proof: number;
  color: string;
  glow: string;
  shape: GlassShape;
  desc: string;
  isSin?: boolean;
  grantCard?: TrickCardId; // For 7 Sins liquors; basic drinks grant a random basic card
  unlockCost?: number;
  special?: 'wrath' | 'lust' | 'sloth' | 'greed' | 'gluttony' | 'envy' | 'pride';
}

export interface TrickCardDef {
  id: TrickCardId;
  name: string;
  enName: string;
  icon: string;
  isBasic: boolean;
  category: 'intel' | 'boost' | 'control' | 'defense' | 'forbidden';
  needsGlassTarget?: boolean;
  drunkThreshold?: number;
  desc: string;
  levelDescs: [string, string, string];
}

export interface RelicDef {
  id: RelicId;
  name: string;
  icon: string;
  unlockLevel: number;
  desc: string;
}

export interface EndingDef {
  id: EndingId;
  code: string;
  title: string;
  badge: string;
  color: string;
  hint: string;
  epilogue: string;
}

export interface TrayRosterItem {
  drinkId: DrinkId;
  baseProof: number;
  consumed: boolean;
  consumedBy?: 'player' | 'goddess';
}

export interface ExecutionCutIn {
  kind: 'overdrunk' | 'win' | 'blackout' | 'draw';
  title: string;
  subtitle: string;
  line: string;
  mood: GoddessMood;
}

export interface GlassSlot {
  uid: number;
  drinkId: DrinkId;
  proof: number;
  multiplier: number;
  revealed: boolean;
  consumed: boolean;
  consumedBy?: 'player' | 'goddess';
  taggedBy?: string;
}

export interface HandCard {
  uid: number;
  cardId: TrickCardId;
}

export interface DrunkenRunRecord {
  id: string;
  date: string;
  mode: DrunkenModeId;
  score: number;
  wins: number;
  maxRound: number;
  overdrunks: number;
  endingTitle: string;
}

export interface DrunkenSaveData {
  coins: number;
  level: number; // 1..20
  xp: number;
  selectedMode: DrunkenModeId;
  unlockedDrinks: DrinkId[];
  unlockedCards: TrickCardId[];
  cardLevels: Record<TrickCardId, number>; // 1..3
  unlockedEndings: EndingId[];
  bestStreak: number;
  bestHellRound: number;
  totalWins: number;
  totalOverdrunks: number;
  leaderboard: DrunkenRunRecord[];
  audioEnabled: boolean;
  audioVolume: number;
}
