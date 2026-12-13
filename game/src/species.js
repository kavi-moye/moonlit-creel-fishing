// The lake's inhabitants, its four fishing spots, and the tackle shop.
// Every name, colour and habit here is invented for Moonlit Creel.

export const SPECIES = [
  {
    id: 'dace', name: 'Silver Dace', rarity: 'common',
    body: '#b9cdd6', belly: '#eef4f2', fin: '#7fa3b5', stripe: '#5d8296',
    lengthCm: [16, 30], weightKg: [0.08, 0.4], pricePerKg: 26,
    depth: [0.12, 0.4], fight: 0.35, curiosity: 0.9,
    note: 'Bold little shoal fish; first to any crumb.',
  },
  {
    id: 'perch', name: 'Ember Perch', rarity: 'common',
    body: '#d98a4b', belly: '#f6d9ae', fin: '#a8562c', stripe: '#7c3f1e',
    lengthCm: [18, 36], weightKg: [0.15, 0.8], pricePerKg: 34,
    depth: [0.3, 0.65], fight: 0.55, curiosity: 0.7,
    note: 'Stripes like cooling coals. Runs in short, angry bursts.',
  },
  {
    id: 'tench', name: 'Velvet Tench', rarity: 'uncommon',
    body: '#5d7a52', belly: '#c9d4a4', fin: '#3f5738', stripe: '#47603f',
    lengthCm: [26, 48], weightKg: [0.5, 1.9], pricePerKg: 44,
    depth: [0.55, 0.9], fight: 0.7, curiosity: 0.45,
    note: 'Slow, heavy, unbothered — until it decides otherwise.',
  },
  {
    id: 'trout', name: 'Lantern Trout', rarity: 'uncommon',
    body: '#7a9e8f', belly: '#f2e3c2', fin: '#4d7263', stripe: '#e0a458',
    lengthCm: [24, 44], weightKg: [0.3, 1.4], pricePerKg: 58,
    depth: [0.2, 0.55], fight: 0.85, curiosity: 0.6,
    note: 'Spots catch the lamplight. Leaps when the line sings.',
  },
  {
    id: 'pike', name: 'Reed Pike', rarity: 'rare',
    body: '#6b7f4e', belly: '#dde3b8', fin: '#47543a', stripe: '#93a86a',
    lengthCm: [48, 92], weightKg: [1.2, 5.5], pricePerKg: 66,
    depth: [0.35, 0.75], fight: 1.25, curiosity: 0.4,
    note: 'A green torpedo in the reeds. Mind the teeth, mind the line.',
  },
  {
    id: 'carp', name: 'Amber Carp', rarity: 'rare',
    body: '#c98f3d', belly: '#f4dcb0', fin: '#96631f', stripe: '#a8742a',
    lengthCm: [40, 78], weightKg: [1.5, 6.5], pricePerKg: 52,
    depth: [0.6, 0.95], fight: 1.1, curiosity: 0.35,
    note: 'Old, golden and patient. Sucks a bait in without a ripple.',
  },
  {
    id: 'eel', name: 'Glass Eel', rarity: 'rare',
    body: '#9fd8d2', belly: '#e8fbf4', fin: '#5fa8a0', stripe: '#c9f2e4',
    lengthCm: [34, 66], weightKg: [0.2, 0.9], pricePerKg: 120,
    depth: [0.45, 0.85], fight: 0.95, curiosity: 0.3,
    note: 'Half ghost, half ribbon. Only stirs when the moon is up.',
  },
  {
    id: 'sturgeon', name: 'Bell Sturgeon', rarity: 'legendary',
    body: '#5a6274', belly: '#cfd3d8', fin: '#3c4252', stripe: '#8b93a5',
    lengthCm: [90, 160], weightKg: [6, 22], pricePerKg: 95,
    depth: [0.7, 1], fight: 1.7, curiosity: 0.18,
    note: 'Said to circle the drowned chapel bell. The lake keeps its counsel.',
  },
];

export const SPECIES_BY_ID = Object.fromEntries(SPECIES.map((s) => [s.id, s]));

// x is where the spot sits along the lake (0..1 of the water span);
// depthScale stretches how deep the water is there.
export const SPOTS = [
  {
    id: 'shallows', name: 'Reed Shallows', note: 'dace & perch, gentle water',
    x: 0.3, depthScale: 0.55, reediness: 1,
    table: [['dace', 46], ['perch', 34], ['trout', 12], ['pike', 8]],
  },
  {
    id: 'jetty', name: 'Lantern Jetty', note: 'mixed bag under the lamps',
    x: 0.52, depthScale: 0.8, reediness: 0.35,
    table: [['dace', 26], ['perch', 28], ['tench', 18], ['trout', 18], ['eel', 10]],
  },
  {
    id: 'hole', name: 'The Deep Hole', note: 'tench, carp — bring a strong line',
    x: 0.72, depthScale: 1, reediness: 0.1,
    table: [['perch', 16], ['tench', 30], ['carp', 26], ['pike', 16], ['eel', 12]],
  },
  {
    id: 'bell', name: 'Sunken Bell', note: 'the old water; something circles',
    x: 0.88, depthScale: 1, reediness: 0,
    table: [['trout', 22], ['carp', 24], ['eel', 22], ['pike', 18], ['sturgeon', 14]],
  },
];

// Gear tiers. Each step changes how the cast and the fight feel.
export const GEAR = [
  {
    id: 'rod', name: 'Rod', icon: '🎣',
    tiers: [
      { name: 'Hazel switch', price: 0, power: 1, blurb: 'Cut from the bank. Honest, whippy.' },
      { name: 'Split-cane rod', price: 90, power: 1.18, blurb: 'Casts a fifth farther, bends sweetly.' },
      { name: 'Carbon whisper', price: 260, power: 1.38, blurb: 'Feather-light; the far water is yours.' },
    ],
  },
  {
    id: 'line', name: 'Line', icon: '🧵',
    tiers: [
      { name: 'Twine', price: 0, strength: 1, blurb: 'Snaps if you bully a big fish.' },
      { name: 'Braided silk', price: 70, strength: 1.45, blurb: 'Forgives a hard hand on the reel.' },
      { name: 'Moonthread', price: 220, strength: 2.1, blurb: 'Nearly unbreakable. Nearly.' },
    ],
  },
  {
    id: 'bait', name: 'Bait', icon: '🪱',
    tiers: [
      { name: 'Bread paste', price: 0, allure: 1, blurb: 'The dace approve. Others shrug.' },
      { name: 'Honey worms', price: 55, allure: 1.5, blurb: 'Bites come sooner, and keener.' },
      { name: 'Glow grubs', price: 180, allure: 2.2, blurb: 'They shine. The deep notices.' },
    ],
  },
  {
    id: 'lantern', name: 'Lantern', icon: '🏮',
    tiers: [
      { name: 'Candle jar', price: 0, glow: 1, blurb: 'A brave little flame.' },
      { name: 'Oil lantern', price: 60, glow: 1.7, blurb: 'Draws moths, and what eats moths.' },
      { name: 'Storm beacon', price: 190, glow: 2.6, blurb: 'A second moon, hung on the dock.' },
    ],
  },
];

export function gearTier(save, gearId) {
  const gear = GEAR.find((g) => g.id === gearId);
  return gear.tiers[save.gear[gearId] || 0];
}

// The night is divided into named watches; the sky and the fish follow it.
export const WATCHES = [
  { name: 'First dusk', until: 0.22, sky: ['#2b3a63', '#7a5a7e', '#e08a5a'], bite: 1.15 },
  { name: 'Lamp-lighting', until: 0.45, sky: ['#1d2a4d', '#4a4470', '#b4656f'], bite: 1.3 },
  { name: 'Deep night', until: 0.72, sky: ['#0d1830', '#22335c', '#3d4a75'], bite: 1 },
  { name: 'Moon high', until: 0.9, sky: ['#12203f', '#2c4470', '#5a6f9e'], bite: 1.2 },
  { name: 'First grey', until: 1, sky: ['#2c3a58', '#5d6a8a', '#c9a37e'], bite: 0.85 },
];

export function watchAt(nightT) {
  return WATCHES.find((w) => nightT <= w.until) || WATCHES[WATCHES.length - 1];
}
