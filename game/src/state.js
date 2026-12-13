// The creel, the coin purse and the catch log — everything that persists
// between nights, kept in localStorage under one key.

import { SPECIES_BY_ID } from './species.js';

const SAVE_KEY = 'moonlit-creel-save-v1';

export function freshSave() {
  return {
    coins: 40,
    gear: { rod: 0, line: 0, bait: 0, lantern: 0 },
    log: {},        // speciesId -> { count, bestKg, bestCm, totalCoins }
    nights: 1,
    totalCaught: 0,
    totalEarned: 0,
  };
}

export function loadSave() {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (!raw) return freshSave();
    const parsed = JSON.parse(raw);
    const save = freshSave();
    return {
      ...save,
      ...parsed,
      gear: { ...save.gear, ...(parsed.gear || {}) },
      log: parsed.log || {},
    };
  } catch {
    return freshSave();
  }
}

export function storeSave(save) {
  try {
    localStorage.setItem(SAVE_KEY, JSON.stringify(save));
  } catch {
    // Private mode or a full store: the night still plays, it just forgets.
  }
}

// What a landed fish is worth at the morning market. Rarity and size both
// pay; a true specimen earns a bonus the log remembers.
export function priceOf(species, weightKg) {
  const rarityBonus = { common: 1, uncommon: 1.25, rare: 1.6, legendary: 2.4 }[species.rarity];
  const specimen = weightKg > species.weightKg[1] * 0.85 ? 1.5 : 1;
  return Math.max(2, Math.round(species.pricePerKg * weightKg * rarityBonus * specimen));
}

// Record a catch, pay its price into the purse, and report what changed so
// the UI can celebrate firsts and personal bests.
export function recordCatch(save, speciesId, weightKg, lengthCm) {
  const species = SPECIES_BY_ID[speciesId];
  const price = priceOf(species, weightKg);
  const entry = save.log[speciesId] || { count: 0, bestKg: 0, bestCm: 0, totalCoins: 0 };
  const isFirst = entry.count === 0;
  const isBest = weightKg > entry.bestKg;
  entry.count += 1;
  entry.bestKg = Math.max(entry.bestKg, weightKg);
  entry.bestCm = Math.max(entry.bestCm, lengthCm);
  entry.totalCoins += price;
  save.log[speciesId] = entry;
  save.coins += price;
  save.totalCaught += 1;
  save.totalEarned += price;
  storeSave(save);
  return { price, isFirst, isBest, entry };
}

export function creelValue(save) {
  // The value of everything in tonight's log, as the HUD shows it.
  let total = 0;
  for (const entry of Object.values(save.log)) total += entry.totalCoins;
  return total;
}

export function bestCatch(save) {
  let best = null;
  for (const [id, entry] of Object.entries(save.log)) {
    if (!best || entry.bestKg > best.kg) {
      best = { id, name: SPECIES_BY_ID[id].name, kg: entry.bestKg };
    }
  }
  return best;
}

export function speciesDiscovered(save) {
  return Object.keys(save.log).length;
}
