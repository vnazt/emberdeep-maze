'use strict';
/* levels.js — the six-deep campaign: bigger mazes, more sentries, more locked doors. */
(function (root) {
  const DOOR_COLORS = [
    { id: 'ruby', label: 'Ruby', main: '#c62f45', dark: '#7e1a2c', light: '#ff8fa0' },
    { id: 'sapphire', label: 'Sapphire', main: '#2563c9', dark: '#173f7e', light: '#8fc0ff' },
    { id: 'amber', label: 'Amber', main: '#d9930d', dark: '#8a5c05', light: '#ffd97a' },
  ];
  // Bright parchment/teal/gold themes; the exit stays gold in every depth so it
  // is always the easiest thing in the frame to find.
  const LEVEL_DEFINITIONS = [
    { name: 'The Sunken Gate', cols: 15, rows: 11, seed: 12041, sentries: 1, doors: 1,
      gems: 8, traps: 3, charges: 1, torches: 1, boots: 0, hearts: 1, loops: 4, parSeconds: 75,
      theme: { floorA: '#f4e3bb', floorB: '#ecd7a8', wall: '#2e6f63', wallDark: '#1d4a42',
        wallTop: '#4b9684', accent: '#d9930d', fog: '#bfa678' } },
    { name: 'Lantern Halls', cols: 18, rows: 13, seed: 27183, sentries: 2, doors: 1,
      gems: 11, traps: 5, charges: 1, torches: 1, boots: 1, hearts: 1, loops: 6, parSeconds: 105,
      theme: { floorA: '#f6e7c4', floorB: '#eedcae', wall: '#27655e', wallDark: '#17423d',
        wallTop: '#478e81', accent: '#c62f45', fog: '#c2a97c' } },
    { name: 'The Ember Vault', cols: 21, rows: 15, seed: 31415, sentries: 3, doors: 2,
      gems: 14, traps: 7, charges: 2, torches: 1, boots: 1, hearts: 1, loops: 8, parSeconds: 140,
      theme: { floorA: '#f7e8c2', floorB: '#f0d9a4', wall: '#315f6b', wallDark: '#1e3f47',
        wallTop: '#558a94', accent: '#e07b1f', fog: '#c4ab7d' } },
    { name: 'Drowned Galleries', cols: 24, rows: 17, seed: 16180, sentries: 4, doors: 2,
      gems: 17, traps: 9, charges: 2, torches: 2, boots: 1, hearts: 2, loops: 10, parSeconds: 180,
      theme: { floorA: '#eef0cf', floorB: '#e2e4b4', wall: '#2a6b57', wallDark: '#1a4638',
        wallTop: '#4f9678', accent: '#2563c9', fog: '#b3b183' } },
    { name: 'The Sentry Deep', cols: 27, rows: 19, seed: 42424, sentries: 5, doors: 3,
      gems: 20, traps: 12, charges: 2, torches: 2, boots: 1, hearts: 2, loops: 13, parSeconds: 225,
      theme: { floorA: '#f3e2c0', floorB: '#e9d2a0', wall: '#3c5a72', wallDark: '#263c4d',
        wallTop: '#64859e', accent: '#c62f45', fog: '#bda678' } },
    { name: 'Heart of Emberdeep', cols: 31, rows: 22, seed: 777001, sentries: 6, doors: 3,
      gems: 24, traps: 15, charges: 3, torches: 2, boots: 2, hearts: 2, loops: 16, parSeconds: 285,
      theme: { floorA: '#f8ead0', floorB: '#f1dcb0', wall: '#245e66', wallDark: '#163e43',
        wallTop: '#4a8b92', accent: '#d9930d', fog: '#c6ae80' } },
  ];
  function levelDefinition(index) {
    return LEVEL_DEFINITIONS[Math.max(0, Math.min(LEVEL_DEFINITIONS.length - 1, index))];
  }
  const api = { DOOR_COLORS, LEVEL_DEFINITIONS, levelDefinition };
  root.EMBER = root.EMBER || {};
  root.EMBER.levels = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
