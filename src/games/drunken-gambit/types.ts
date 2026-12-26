export type DrinkId =
  | 'water'
  | 'ale'
  | 'crimson'
  | 'absinthe'
  | 'hellfire'
  | 'sin_wrath'
  | 'sin_lust'
  | 'sin_sloth'
  | 'sin_greed';

export type TrickCardId =
  | 'peek'
  | 'scan_all'
  | 'double_proof'
  | 'force_feed'
  | 'swap_glass'
  | 'dilute'
  | 'sober_pill'
  | 'shield'
  | 'double_gulp'
  | 'steal_card'
  | 'amplify_all'
  | 'blood_toast'
  | 'abyss_raise'
  | 'soul_shatter';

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

export interface GoddessCurseDef {
  id: GoddessCurseId;
  name: string;
  icon: string;
  desc: string;
}

export type DuelPhase =
  | 'title'
  | 'preview'       // Show drink composition, allow reroll
  | 'shuffling'     // Animate cups shuffling
  | 'player_turn'   // Player plays cards & picks a glass
  | 'goddess_turn'  // Goddess plays counter-card & picks a glass
  | 'curse_pick'    // Every 3 trays: Goddess proposes a debuff (accept or reroll with coins)
  | 'round_win'     // Goddess passed out -> go to Dark Bar or Ending
  | 'round_lose'    // Player passed out -> lose candle or Bad Ending
  | 'bar'           // Interactive Dark Tavern Bar intermission
  | 'ending';       // Ending CG & summary

export interface DrinkDef {
  id: DrinkId;
  name: string;
  enName: string;
  proof: number; // Can be negative for sobering drink
  color: string;
  glow: string;
  desc: string;
  grantCard?: TrickCardId; // Mid/high & sin liquors grant their signature special card
  isSin?: boolean;
  unlockCost?: number;
  special?: 'wrath' | 'lust' | 'sloth' | 'greed';
}

export interface TrickCardDef {
  id: TrickCardId;
  name: string;
  enName: string;
  icon: string;
  category: 'intel' | 'boost' | 'control' | 'defense' | 'forbidden';
  needsGlassTarget?: boolean;
  needsTwoGlasses?: boolean;
  drunkThreshold?: number; // e.g. 50 means player drunkPct >= 50
  desc: string;
  unlockCost?: number;
}

export interface RelicDef {
  id: RelicId;
  name: string;
  icon: string;
  cost: number;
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
  kind: 'overdrunk' | 'win' | 'blackout';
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
  score: number;
  wins: number;
  overdrunks: number;
  endingTitle: string;
}

export interface DrunkenSaveData {
  coins: number;
  level: number;
  xp: number;
  maxCandlesBonus: number; // 0..3
  maxHandBonus: number;    // 0..3
  unlockedDrinks: DrinkId[];
  unlockedCards: TrickCardId[];
  relics: RelicId[];
  unlockedEndings: EndingId[];
  bestStreak: number;
  totalWins: number;
  totalOverdrunks: number;
  leaderboard: DrunkenRunRecord[];
  audioEnabled: boolean;
  audioVolume: number;
}
