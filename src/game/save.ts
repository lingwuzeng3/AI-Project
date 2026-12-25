import { getDefaultMetaLevels, getMetaUpgradeCost, META_UPGRADES } from './data';
import { MetaUpgradeId, RunRecord, SaveData } from './types';

const STORAGE_KEY = 'neon_protocol_save_v3';
const LEGACY_KEYS = ['neon_protocol_save_v2', 'neon_protocol_save_v1'];

export function createDefaultSave(): SaveData {
  return {
    shards: 0,
    metaLevels: getDefaultMetaLevels(),
    selectedChar: 'vanguard',
    selectedMode: 'standard',
    selectedThreat: 1,
    bestTime: 0,
    bestKills: 0,
    bestScore: 0,
    victories: 0,
    leaderboard: [],
    audio: {
      sfxEnabled: true,
      sfxVolume: 0.85,
      bgmEnabled: true,
      bgmVolume: 0.65,
    },
  };
}

export function loadSave(): SaveData {
  const def = createDefaultSave();
  try {
    let raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      for (const k of LEGACY_KEYS) {
        raw = localStorage.getItem(k);
        if (raw) break;
      }
    }
    if (!raw) return def;
    const parsed = JSON.parse(raw) as Partial<SaveData>;
    return {
      ...def,
      ...parsed,
      selectedThreat: typeof parsed.selectedThreat === 'number' ? parsed.selectedThreat : def.selectedThreat,
      metaLevels: {
        ...def.metaLevels,
        ...(parsed.metaLevels ?? {}),
      },
      leaderboard: Array.isArray(parsed.leaderboard)
        ? parsed.leaderboard.map((r) => ({ ...r, threatLevel: r.threatLevel ?? 0 }))
        : [],
      audio: {
        ...def.audio,
        ...(parsed.audio ?? {}),
      },
    };
  } catch {
    return def;
  }
}

export function persistSave(data: SaveData): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  } catch {
    // Ignore storage quota errors
  }
}

export function recordRunToLeaderboard(data: SaveData, record: RunRecord): number {
  data.leaderboard.push(record);
  data.leaderboard.sort((a, b) => b.score - a.score);
  const rank = data.leaderboard.findIndex((r) => r.id === record.id) + 1;
  if (data.leaderboard.length > 20) {
    data.leaderboard = data.leaderboard.slice(0, 20);
  }
  if (record.score > data.bestScore) data.bestScore = record.score;
  if (record.time > data.bestTime) data.bestTime = record.time;
  if (record.kills > data.bestKills) data.bestKills = record.kills;
  if (record.victory) data.victories += 1;
  persistSave(data);
  return rank <= 20 ? rank : 0;
}

export function clearLeaderboard(data: SaveData): void {
  data.leaderboard = [];
  persistSave(data);
}

export function buyMetaUpgrade(data: SaveData, id: MetaUpgradeId): boolean {
  const def = META_UPGRADES.find((u) => u.id === id);
  if (!def) return false;
  const lvl = data.metaLevels[id] ?? 0;
  if (lvl >= def.maxLevel) return false;
  const cost = getMetaUpgradeCost(def, lvl);
  if (data.shards < cost) return false;
  data.shards -= cost;
  data.metaLevels[id] = lvl + 1;
  persistSave(data);
  return true;
}

export function refundAllMetaUpgrades(data: SaveData): number {
  let refunded = 0;
  for (const def of META_UPGRADES) {
    const lvl = data.metaLevels[def.id] ?? 0;
    for (let i = 0; i < lvl; i++) {
      refunded += getMetaUpgradeCost(def, i);
    }
    data.metaLevels[def.id] = 0;
  }
  data.shards += refunded;
  persistSave(data);
  return refunded;
}
