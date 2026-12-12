'use strict';
/* seeded-random.js — deterministic pseudo-random numbers for reproducible mazes. */
(function (root) {
  // mulberry32: tiny fast seeded generator; same seed always builds the same maze.
  function createSeededRandom(seed) {
    let state = (seed >>> 0) || 1;
    function nextFloat() {
      state = (state + 0x6D2B79F5) >>> 0;
      let t = state;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    }
    function nextInt(minInclusive, maxExclusive) {
      return minInclusive + Math.floor(nextFloat() * (maxExclusive - minInclusive));
    }
    function chance(probability) { return nextFloat() < probability; }
    function pick(list) { return list[Math.floor(nextFloat() * list.length)]; }
    function shuffle(list) {
      const copy = list.slice();
      for (let i = copy.length - 1; i > 0; i--) {
        const j = Math.floor(nextFloat() * (i + 1));
        const tmp = copy[i]; copy[i] = copy[j]; copy[j] = tmp;
      }
      return copy;
    }
    return { nextFloat, nextInt, chance, pick, shuffle };
  }
  // Stable string hash so level names can seed their own layouts.
  function hashStringToSeed(text) {
    let hash = 2166136261;
    for (let i = 0; i < text.length; i++) {
      hash ^= text.charCodeAt(i);
      hash = Math.imul(hash, 16777619);
    }
    return hash >>> 0;
  }
  const api = { createSeededRandom, hashStringToSeed };
  root.EMBER = root.EMBER || {};
  root.EMBER.random = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
