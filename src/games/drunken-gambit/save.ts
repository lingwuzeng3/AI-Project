import { BASE_UNLOCKED_CARDS, BASE_UNLOCKED_DRINKS } from './data';
import { DrunkenRunRecord, DrunkenSaveData, EndingId } from './types';

const STORAGE_KEY = 'drunken_gambit_save_v1';

export function createDefaultDrunkenSave(): DrunkenSaveData {
  return {
    coins: 40,
    level: 1,
    xp: 0,
    maxCandlesBonus: 0,
    maxHandBonus: 0,
    unlockedDrinks: [...BASE_UNLOCKED_DRINKS],
    unlockedCards: [...BASE_UNLOCKED_CARDS],
    relics: [],
    unlockedEndings: [],
    bestStreak: 0,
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
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return def;
    const parsed = JSON.parse(raw) as Partial<DrunkenSaveData>;
    return {
      ...def,
      ...parsed,
      unlockedDrinks: Array.isArray(parsed.unlockedDrinks) ? parsed.unlockedDrinks : def.unlockedDrinks,
      unlockedCards: Array.isArray(parsed.unlockedCards) ? parsed.unlockedCards : def.unlockedCards,
      relics: Array.isArray(parsed.relics) ? parsed.relics : [],
      unlockedEndings: Array.isArray(parsed.unlockedEndings) ? parsed.unlockedEndings : [],
      leaderboard: Array.isArray(parsed.leaderboard) ? parsed.leaderboard : [],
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
