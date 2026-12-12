'use strict';
/* entities.js — the explorer, patrolling sentries, particles and floating text. */
(function (root) {
  function createExplorer(startCell) {
    return {
      cellX: startCell.x, cellY: startCell.y,
      x: startCell.x, y: startCell.y,           // smooth position, in cell units
      fromX: startCell.x, fromY: startCell.y,   // glide origin for the current step
      glide: 1,                                  // 0..1 progress of the current step
      facing: 'east', walkPhase: 0, moving: false,
      hearts: 5, maxHearts: 5, invulnerableFor: 0,
      keys: new Set(), charges: 1, torchLevel: 0, bootsFor: 0,
      gems: 0, steps: 0, score: 0,
    };
  }
  // Begin gliding one cell; returns false while a glide is still running.
  function beginExplorerStep(explorer, nextCell, directionName) {
    if (explorer.glide < 1) return false;
    explorer.fromX = explorer.cellX; explorer.fromY = explorer.cellY;
    explorer.cellX = nextCell.x; explorer.cellY = nextCell.y;
    explorer.glide = 0; explorer.moving = true;
    explorer.facing = directionName;
    explorer.steps++;
    return true;
  }
  function updateExplorerGlide(explorer, deltaSeconds, cellsPerSecond) {
    if (explorer.glide >= 1) { explorer.moving = false; return false; }
    explorer.glide = Math.min(1, explorer.glide + deltaSeconds * cellsPerSecond);
    const t = explorer.glide;
    const eased = t * t * (3 - 2 * t);
    explorer.x = explorer.fromX + (explorer.cellX - explorer.fromX) * eased;
    explorer.y = explorer.fromY + (explorer.cellY - explorer.fromY) * eased;
    explorer.walkPhase += deltaSeconds * cellsPerSecond * 2.4;
    if (explorer.glide >= 1) explorer.moving = false;
    return explorer.glide >= 1;
  }
  // Sentries walk their patrol route and turn around at each end.
  function updateSentryPatrol(sentry, deltaSeconds) {
    if (!sentry.route.length) return;
    // A breath at each end of the patrol: the turn-around is a readable
    // window to slip past, not a coin flip.
    if (sentry.waitFor > 0) {
      sentry.waitFor -= deltaSeconds;
      sentry.phase += deltaSeconds * 3;
      return;
    }
    const target = sentry.route[sentry.routeIndex];
    const dx = target.x - sentry.x, dy = target.y - sentry.y;
    const distance = Math.hypot(dx, dy);
    const travel = sentry.speed * deltaSeconds;
    if (distance <= travel || distance === 0) {
      sentry.x = target.x; sentry.y = target.y;
      sentry.routeIndex += sentry.direction;
      if (sentry.routeIndex >= sentry.route.length) {
        sentry.direction = -1; sentry.routeIndex = sentry.route.length - 2;
        sentry.waitFor = 0.5;
      } else if (sentry.routeIndex < 0) {
        sentry.direction = 1; sentry.routeIndex = Math.min(1, sentry.route.length - 1);
        sentry.waitFor = 0.5;
      }
    } else {
      sentry.x += (dx / distance) * travel;
      sentry.y += (dy / distance) * travel;
      sentry.facingX = dx / distance;
    }
    sentry.phase += deltaSeconds * 6;
  }
  function sentryTouchesExplorer(sentry, explorer) {
    return Math.hypot(sentry.x - explorer.x, sentry.y - explorer.y) < 0.4;
  }
  // --- particles: gem sparkles, wall-charge rubble, finish confetti ---------
  function createParticleField() { return { particles: [], texts: [] }; }
  function burstParticles(field, x, y, colors, count, power) {
    for (let i = 0; i < count; i++) {
      const angle = Math.random() * Math.PI * 2;
      const speed = (0.4 + Math.random()) * (power || 1.6);
      field.particles.push({ x, y, vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - 0.7, life: 0.55 + Math.random() * 0.5,
        age: 0, size: 0.05 + Math.random() * 0.09,
        color: colors[i % colors.length], spin: Math.random() * 6.28 });
    }
  }
  function confettiRain(field, cols, rows, colors, count) {
    for (let i = 0; i < count; i++) {
      field.particles.push({ x: Math.random() * cols, y: -Math.random() * rows * 0.5,
        vx: (Math.random() - 0.5) * 0.7, vy: 1.1 + Math.random() * 1.4,
        life: 2.6 + Math.random() * 1.6, age: 0,
        size: 0.09 + Math.random() * 0.1, color: colors[i % colors.length],
        spin: Math.random() * 6.28, confetti: true });
    }
  }
  function addFloatingText(field, x, y, text, color) {
    field.texts.push({ x, y, text, color: color || '#7a4b00', age: 0, life: 1.15 });
  }
  function updateParticleField(field, deltaSeconds) {
    for (const p of field.particles) {
      p.age += deltaSeconds;
      p.x += p.vx * deltaSeconds; p.y += p.vy * deltaSeconds;
      if (!p.confetti) p.vy += 3.2 * deltaSeconds;
      p.spin += deltaSeconds * 7;
    }
    field.particles = field.particles.filter((p) => p.age < p.life);
    for (const t of field.texts) { t.age += deltaSeconds; t.y -= deltaSeconds * 0.55; }
    field.texts = field.texts.filter((t) => t.age < t.life);
  }
  const api = { createExplorer, beginExplorerStep, updateExplorerGlide,
    updateSentryPatrol, sentryTouchesExplorer, createParticleField,
    burstParticles, confettiRain, addFloatingText, updateParticleField };
  root.EMBER = root.EMBER || {};
  root.EMBER.entities = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
