'use strict';
/* minimap.js — the fog-of-war map that fills in as you walk, plus the big
   full-screen map overlay (M key or click the minimap). */
(function (root) {
  function exploredPercent(state) {
    return Math.round(100 * state.visited.size / (state.maze.cols * state.maze.rows));
  }
  // One map renderer for both sizes: unexplored cells stay dark parchment,
  // walked corridors light up with their walls, loot, doors and the exit.
  function drawFogMap(ctx, state, x, y, w, h, options) {
    const maze = state.maze;
    const cell = Math.min(w / maze.cols, h / maze.rows);
    const ox = x + (w - cell * maze.cols) / 2;
    const oy = y + (h - cell * maze.rows) / 2;
    ctx.fillStyle = '#20312e';
    ctx.fillRect(x, y, w, h);
    for (const c of maze.cells) {
      const seen = state.visited.has(c.x + ',' + c.y);
      ctx.fillStyle = seen ? ((c.x + c.y) % 2 ? '#f4e3bb' : '#e9d3a0') : '#31463f';
      ctx.fillRect(ox + c.x * cell, oy + c.y * cell, cell + 0.5, cell + 0.5);
      // Unexplored parchment is hatched, not blank: the dark reads as
      // "not walked yet" and the filled corridors pop against it.
      if (!seen && cell >= 13 && (c.x + c.y) % 2 === 0) {
        ctx.fillStyle = 'rgba(159,216,203,0.13)';
        ctx.beginPath();
        ctx.arc(ox + (c.x + 0.5) * cell, oy + (c.y + 0.5) * cell,
          Math.max(1.2, cell * 0.07), 0, 6.29);
        ctx.fill();
      }
    }
    ctx.strokeStyle = state.theme.wallDark;
    ctx.lineWidth = Math.max(1.4, cell * 0.22);
    ctx.lineCap = 'round';
    ctx.beginPath();
    for (const c of maze.cells) {
      if (!state.visited.has(c.x + ',' + c.y)) continue;
      const px = ox + c.x * cell, py = oy + c.y * cell;
      if (c.walls & 1) { ctx.moveTo(px, py); ctx.lineTo(px + cell, py); }
      if (c.walls & 8) { ctx.moveTo(px, py); ctx.lineTo(px, py + cell); }
      if (c.x === maze.cols - 1 && (c.walls & 2)) { ctx.moveTo(px + cell, py); ctx.lineTo(px + cell, py + cell); }
      if (c.y === maze.rows - 1 && (c.walls & 4)) { ctx.moveTo(px, py + cell); ctx.lineTo(px + cell, py + cell); }
    }
    ctx.stroke();
    // loot + keys only where the explorer has actually been
    for (const item of maze.items) {
      if (item.taken || !state.visited.has(item.x + ',' + item.y)) continue;
      const cx = ox + (item.x + 0.5) * cell, cy = oy + (item.y + 0.5) * cell;
      if (item.kind === 'gem') {
        ctx.fillStyle = '#ffb703';
        ctx.beginPath(); ctx.arc(cx, cy, Math.max(2, cell * 0.2), 0, 6.29); ctx.fill();
      } else if (item.kind === 'key') {
        ctx.fillStyle = root.EMBER.levels.DOOR_COLORS[item.colorIndex].main;
        ctx.beginPath(); ctx.arc(cx, cy, Math.max(2.6, cell * 0.27), 0, 6.29); ctx.fill();
        ctx.strokeStyle = '#fff8e6'; ctx.lineWidth = 1.4; ctx.stroke();
      }
    }
    for (const door of maze.doors) {
      if (door.open) continue;
      const seen = state.visited.has(door.ax + ',' + door.ay) ||
        state.visited.has(door.bx + ',' + door.by);
      if (!seen) continue;
      ctx.fillStyle = root.EMBER.levels.DOOR_COLORS[door.colorIndex].main;
      ctx.fillRect(ox + (door.ax + door.bx + 1) / 2 * cell - cell * 0.24,
        oy + (door.ay + door.by + 1) / 2 * cell - cell * 0.24, cell * 0.48, cell * 0.48);
    }
    // the exit is always marked: a gold star worth walking toward
    const ex = ox + (maze.exit.x + 0.5) * cell, ey = oy + (maze.exit.y + 0.5) * cell;
    ctx.fillStyle = '#ffb703';
    ctx.beginPath();
    for (let i = 0; i < 10; i++) {
      const radius = (i % 2 ? 0.22 : 0.46) * cell;
      const angle = -Math.PI / 2 + i * Math.PI / 5;
      const px = ex + Math.cos(angle) * radius, py = ey + Math.sin(angle) * radius;
      if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
    }
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = '#8a5c05'; ctx.lineWidth = 1.2; ctx.stroke();
    for (const sentry of maze.sentries) {
      const key = Math.round(sentry.x) + ',' + Math.round(sentry.y);
      if (!state.visited.has(key)) continue;
      ctx.fillStyle = '#e63950';
      ctx.beginPath();
      ctx.arc(ox + (sentry.x + 0.5) * cell, oy + (sentry.y + 0.5) * cell,
        Math.max(2.4, cell * 0.24), 0, 6.29);
      ctx.fill();
    }
    // explorer marker with a white ring so it pops on both fog and parchment
    const hx = ox + (state.explorer.x + 0.5) * cell;
    const hy = oy + (state.explorer.y + 0.5) * cell;
    ctx.fillStyle = '#147d74';
    ctx.beginPath(); ctx.arc(hx, hy, Math.max(3.4, cell * 0.34), 0, 6.29); ctx.fill();
    ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2; ctx.stroke();
    if (options && options.frame) {
      ctx.strokeStyle = '#8a6a35'; ctx.lineWidth = 3;
      ctx.strokeRect(x, y, w, h);
    }
    return { ox, oy, cell };
  }
  // Legend strip under the big map: every marker on it, named.
  function drawMapLegend(ctx, x, y, w) {
    const entries = [
      ['#147d74', 'ring', 'You'],
      ['#ffb703', 'star', 'Exit portal'],
      ['#c62f45', 'dot', 'Sentry'],
      ['#2563c9', 'keys', 'Keys & doors'],
      ['#ffb703', 'dot', 'Gem'],
      ['#31463f', 'swatch', 'Not walked yet'],
    ];
    const slot = w / entries.length;
    ctx.font = 'bold 16px Georgia, serif';
    ctx.textAlign = 'left';
    entries.forEach(([color, shape, label], i) => {
      const cx = x + slot * i + 14, cy = y + 18;
      ctx.fillStyle = color;
      if (shape === 'swatch') {
        ctx.fillRect(cx - 10, cy - 10, 20, 20);
        ctx.strokeStyle = '#8a6a35'; ctx.lineWidth = 1.5;
        ctx.strokeRect(cx - 10, cy - 10, 20, 20);
      } else if (shape === 'star') {
        ctx.beginPath();
        for (let k = 0; k < 10; k++) {
          const radius = k % 2 ? 5 : 11;
          const angle = -Math.PI / 2 + k * Math.PI / 5;
          const px = cx + Math.cos(angle) * radius, py = cy + Math.sin(angle) * radius;
          if (k === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
        }
        ctx.closePath(); ctx.fill();
        ctx.strokeStyle = '#8a5c05'; ctx.lineWidth = 1.2; ctx.stroke();
      } else if (shape === 'keys') {
        ['#c62f45', '#2563c9', '#d9930d'].forEach((keyColor, k) => {
          ctx.fillStyle = keyColor;
          ctx.beginPath(); ctx.arc(cx - 8 + k * 8, cy, 5.5, 0, 6.29); ctx.fill();
          ctx.strokeStyle = '#fff8e6'; ctx.lineWidth = 1.2; ctx.stroke();
        });
      } else {
        ctx.beginPath(); ctx.arc(cx, cy, 8, 0, 6.29); ctx.fill();
        if (shape === 'ring') {
          ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2.5; ctx.stroke();
        }
      }
      ctx.fillStyle = '#5c3d02';
      ctx.fillText(label, cx + 16, cy + 6);
    });
  }
  function drawBigMapOverlay(ctx, state, time) {
    ctx.fillStyle = 'rgba(14,43,39,0.72)';
    ctx.fillRect(0, 0, 1280, 800);
    const panel = { x: 225, y: 70, w: 830, h: 660 };
    ctx.fillStyle = '#f7ead0';
    root.EMBER.renderWorld.roundedRect(ctx, panel.x, panel.y, panel.w, panel.h, 18);
    ctx.fill();
    ctx.strokeStyle = '#8a6a35'; ctx.lineWidth = 4;
    root.EMBER.renderWorld.roundedRect(ctx, panel.x, panel.y, panel.w, panel.h, 18);
    ctx.stroke();
    ctx.fillStyle = '#173f3a';
    ctx.font = 'bold 34px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.fillText('MAP OF ' + state.definition.name.toUpperCase(), 640, panel.y + 52);
    ctx.font = '19px Georgia, serif';
    ctx.fillStyle = '#7a5a20';
    ctx.fillText('The map fills in as you walk — ' + exploredPercent(state) +
      '% explored · gold star = exit · press M to close', 640, panel.y + 84);
    drawFogMap(ctx, state, panel.x + 45, panel.y + 105, panel.w - 90, panel.h - 196,
      { frame: true });
    drawMapLegend(ctx, panel.x + 45, panel.y + panel.h - 62, panel.w - 90);
    void time;
  }
  const api = { drawFogMap, drawBigMapOverlay, exploredPercent };
  root.EMBER = root.EMBER || {};
  root.EMBER.minimap = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
