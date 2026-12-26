import {
  BASE_UNLOCKED_CARDS,
  BASE_UNLOCKED_DRINKS,
  DRINKS,
  getDefaultCardLevels,
  getXpForLevel,
  MAX_PLAYER_LEVEL,
  TRICK_CARDS,
} from './data';
import { DrinkId, DrunkenRunRecord, DrunkenSaveData, EndingId, TrickCardId } from './types';

const STORAGE_KEY = 'drunken_gambit_save_v3';
const LEGACY_KEYS = ['drunken_gambit_save_v2', 'drunken_gambit_save_v1'];

export function createDefaultDrunkenSave(): DrunkenSaveData {
  return {
    coins: 80,
    level: 1,
    xp: 0,
    selectedMode: 'free',
    unlockedDrinks: [...BASE_UNLOCKED_DRINKS],
    unlockedCards: [...BASE_UNLOCKED_CARDS],
    cardLevels: getDefaultCardLevels(),
    unlockedEndings: [],
    bestStreak: 0,
    bestHellRound: 0,
    totalWins: 0,
    totalOverdrunks: 0,
    leaderboard: [],
    audioEnabled: true,
    audioVolume: 0.78,
  };
}

export function loadDrunkenSave(): DrunkenSaveData {
  const def = createDefaultDrunkenSave();
  try {
    let raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      for (const k of LEGACY_KEYS) {
        raw = localStorage.getItem(k);
        if (raw) break;
      }
    }
    if (!raw) return def;
    const parsed = JSON.parse(raw) as Partial<DrunkenSaveData>;

    const validDrinks = Array.isArray(parsed.unlockedDrinks)
      ? (parsed.unlockedDrinks.filter((id) => id in DRINKS) as DrinkId[])
      : [...BASE_UNLOCKED_DRINKS];
    for (const base of BASE_UNLOCKED_DRINKS) {
      if (!validDrinks.includes(base)) validDrinks.push(base);
    }

    // Ensure unlockedCards matches 5 basic cards + unlocked Sins' corresponding advanced cards
    const validCards: TrickCardId[] = [...BASE_UNLOCKED_CARDS];
    for (const dId of validDrinks) {
      const gc = DRINKS[dId].grantCard;
      if (gc && gc in TRICK_CARDS && !validCards.includes(gc)) {
        validCards.push(gc);
      }
    }

    const levels = getDefaultCardLevels();
    if (parsed.cardLevels) {
      for (const key of Object.keys(levels) as TrickCardId[]) {
        const v = parsed.cardLevels[key];
        if (typeof v === 'number' && v >= 1 && v <= 3) levels[key] = v;
      }
    }

    return {
      ...def,
      ...parsed,
      level: Math.max(1, Math.min(MAX_PLAYER_LEVEL, parsed.level ?? 1)),
      selectedMode: parsed.selectedMode === 'hell99' ? 'hell99' : 'free',
      unlockedDrinks: validDrinks,
      unlockedCards: validCards,
      cardLevels: levels,
      unlockedEndings: Array.isArray(parsed.unlockedEndings) ? parsed.unlockedEndings : [],
      leaderboard: Array.isArray(parsed.leaderboard)
        ? parsed.leaderboard.map((r) => ({
            ...r,
            mode: r.mode === 'hell99' ? 'hell99' : 'free',
            maxRound: r.maxRound ?? r.wins ?? 1,
          }))
        : [],
    };
  } catch {
    return def;
  }
}

export function persistDrunkenSave(data: DrunkenSaveData): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  } catch {
    // ignore
  }
}

export function addPlayerXp(data: DrunkenSaveData, xpGain: number): { levelsGained: number } {
  if (xpGain <= 0 || data.level >= MAX_PLAYER_LEVEL) return { levelsGained: 0 };
  let levelsGained = 0;
  data.xp += xpGain;
  while (data.level < MAX_PLAYER_LEVEL) {
    const need = getXpForLevel(data.level);
    if (data.xp >= need) {
      data.xp -= need;
      data.level++;
      levelsGained++;
    } else {
      break;
    }
  }
  if (data.level >= MAX_PLAYER_LEVEL) {
    data.xp = 0;
  }
  persistDrunkenSave(data);
  return { levelsGained };
}

export function unlockEnding(data: DrunkenSaveData, id: EndingId): boolean {
  if (data.unlockedEndings.includes(id)) return false;
  data.unlockedEndings.push(id);
  persistDrunkenSave(data);
  return true;
}

export function recordDrunkenRun(data: DrunkenSaveData, record: DrunkenRunRecord): void {
  data.leaderboard.push(record);
  data.leaderboard.sort((a, b) => b.score - a.score);
  if (data.leaderboard.length > 15) data.leaderboard = data.leaderboard.slice(0, 15);
  persistDrunkenSave(data);
}
