'use strict';
/* render-world.js — draws the sunken maze: stone walls, parchment floors,
   the gold exit beacon, loot, doors, sentries and the lantern explorer. */
(function (root) {
  const LAYOUT = { width: 1280, height: 800, topBarHeight: 70,
    mazeRect: { x: 22, y: 86, w: 902, h: 664 },
    sideRect: { x: 940, y: 86, w: 318, h: 664 } };
  function mazeGeometry(maze) {
    const rect = LAYOUT.mazeRect;
    const cell = Math.min(rect.w / maze.cols, rect.h / maze.rows);
    return { cell, originX: rect.x + (rect.w - cell * maze.cols) / 2,
      originY: rect.y + (rect.h - cell * maze.rows) / 2, rect };
  }
  function cellCenter(geo, x, y) {
    return { x: geo.originX + (x + 0.5) * geo.cell, y: geo.originY + (y + 0.5) * geo.cell };
  }
  function roundedRect(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }
  function drawFloorTiles(ctx, state, geo) {
    const { maze, theme, visited } = state;
    for (const cell of maze.cells) {
      const px = geo.originX + cell.x * geo.cell, py = geo.originY + cell.y * geo.cell;
      const seen = visited.has(cell.x + ',' + cell.y);
      ctx.fillStyle = seen
        ? ((cell.x + cell.y) % 2 ? theme.floorA : theme.floorB)
        : theme.fog;
      ctx.fillRect(px, py, geo.cell + 0.5, geo.cell + 0.5);
      if (!seen && (cell.x * 7 + cell.y * 13) % 5 === 0) {
        ctx.fillStyle = 'rgba(90,70,40,0.16)';
        ctx.beginPath();
        ctx.arc(px + geo.cell * 0.5, py + geo.cell * 0.5, geo.cell * 0.07, 0, 6.29);
        ctx.fill();
      }
    }
    // Warm lantern light around the explorer; brighter with a torch.
    const hero = cellCenter(geo, state.explorer.x, state.explorer.y);
    const radius = geo.cell * (3.4 + state.explorer.torchLevel * 1.7);
    const glow = ctx.createRadialGradient(hero.x, hero.y, 0, hero.x, hero.y, radius);
    glow.addColorStop(0, 'rgba(255,196,64,0.34)');
    glow.addColorStop(1, 'rgba(255,196,64,0)');
    ctx.fillStyle = glow;
    ctx.fillRect(hero.x - radius, hero.y - radius, radius * 2, radius * 2);
  }
  function drawWallSegment(ctx, x1, y1, x2, y2, thickness, theme, seen) {
    ctx.lineCap = 'round';
    ctx.strokeStyle = 'rgba(40,30,15,0.35)';
    ctx.lineWidth = thickness;
    ctx.beginPath(); ctx.moveTo(x1, y1 + thickness * 0.22); ctx.lineTo(x2, y2 + thickness * 0.22); ctx.stroke();
    ctx.strokeStyle = seen ? theme.wall : theme.wallDark;
    ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
    ctx.strokeStyle = seen ? theme.wallTop : theme.wall;
    ctx.lineWidth = thickness * 0.42;
    ctx.beginPath(); ctx.moveTo(x1, y1 - thickness * 0.2); ctx.lineTo(x2, y2 - thickness * 0.2); ctx.stroke();
  }
  function drawStoneWalls(ctx, state, geo) {
    const { maze, theme, visited } = state;
    const thickness = Math.max(5, geo.cell * 0.24);
    for (const cell of maze.cells) {
      const px = geo.originX + cell.x * geo.cell, py = geo.originY + cell.y * geo.cell;
      const seen = visited.has(cell.x + ',' + cell.y);
      if (cell.walls & 1) drawWallSegment(ctx, px, py, px + geo.cell, py, thickness, theme, seen);
      if (cell.walls & 8) drawWallSegment(ctx, px, py, px, py + geo.cell, thickness, theme, seen);
      if (cell.x === maze.cols - 1 && (cell.walls & 2)) {
        drawWallSegment(ctx, px + geo.cell, py, px + geo.cell, py + geo.cell, thickness, theme, seen);
      }
      if (cell.y === maze.rows - 1 && (cell.walls & 4)) {
        drawWallSegment(ctx, px, py + geo.cell, px + geo.cell, py + geo.cell, thickness, theme, seen);
      }
    }
  }
  function drawGem(ctx, cx, cy, s, time) {
    const bob = Math.sin(time * 3 + cx * 0.05) * s * 0.08;
    ctx.save(); ctx.translate(cx, cy + bob);
    ctx.fillStyle = 'rgba(255,190,60,0.35)';
    ctx.beginPath(); ctx.arc(0, 0, s * 0.62, 0, 6.29); ctx.fill();
    ctx.fillStyle = '#ffb703';
    ctx.beginPath();
    ctx.moveTo(0, -s * 0.56); ctx.lineTo(s * 0.34, -s * 0.18); ctx.lineTo(s * 0.34, s * 0.26);
    ctx.lineTo(0, s * 0.56); ctx.lineTo(-s * 0.34, s * 0.26); ctx.lineTo(-s * 0.34, -s * 0.18);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#ffe29a';
    ctx.beginPath();
    ctx.moveTo(0, -s * 0.56); ctx.lineTo(s * 0.34, -s * 0.18); ctx.lineTo(0, s * 0.1);
    ctx.lineTo(-s * 0.34, -s * 0.18);
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = '#b5760a'; ctx.lineWidth = Math.max(1.4, s * 0.045);
    ctx.beginPath();
    ctx.moveTo(0, -s * 0.56); ctx.lineTo(s * 0.34, -s * 0.18); ctx.lineTo(s * 0.34, s * 0.26);
    ctx.lineTo(0, s * 0.56); ctx.lineTo(-s * 0.34, s * 0.26); ctx.lineTo(-s * 0.34, -s * 0.18);
    ctx.closePath(); ctx.stroke();
    ctx.restore();
  }
  function drawKey(ctx, cx, cy, s, color, time) {
    const bob = Math.sin(time * 3.4 + cx * 0.04) * s * 0.07;
    ctx.save(); ctx.translate(cx, cy + bob); ctx.rotate(-0.6);
    ctx.strokeStyle = color.main; ctx.lineWidth = s * 0.16; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.arc(-s * 0.24, 0, s * 0.26, 0, 6.29); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(s * 0.55, 0); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(s * 0.38, 0); ctx.lineTo(s * 0.38, s * 0.26);
    ctx.moveTo(s * 0.55, 0); ctx.lineTo(s * 0.55, s * 0.32); ctx.stroke();
    ctx.fillStyle = color.light;
    ctx.beginPath(); ctx.arc(-s * 0.24, 0, s * 0.1, 0, 6.29); ctx.fill();
    ctx.restore();
  }
  function drawItem(ctx, item, cx, cy, s, time) {
    ctx.save();
    if (item.kind === 'gem') drawGem(ctx, cx, cy, s, time);
    else if (item.kind === 'key') {
      drawKey(ctx, cx, cy, s, root.EMBER.levels.DOOR_COLORS[item.colorIndex], time);
    } else if (item.kind === 'torch') {
      ctx.fillStyle = '#8a5a2b';
      ctx.fillRect(cx - s * 0.07, cy - s * 0.05, s * 0.14, s * 0.5);
      const flicker = 1 + Math.sin(time * 11 + cx) * 0.12;
      ctx.fillStyle = '#ff8c1a';
      ctx.beginPath(); ctx.ellipse(cx, cy - s * 0.28, s * 0.2 * flicker, s * 0.34 * flicker, 0, 0, 6.29); ctx.fill();
      ctx.fillStyle = '#ffd23f';
      ctx.beginPath(); ctx.ellipse(cx, cy - s * 0.22, s * 0.1, s * 0.2, 0, 0, 6.29); ctx.fill();
    } else if (item.kind === 'charge') {
      ctx.fillStyle = '#33393f';
      ctx.beginPath(); ctx.arc(cx, cy + s * 0.08, s * 0.34, 0, 6.29); ctx.fill();
      ctx.fillStyle = '#6b7680';
      ctx.beginPath(); ctx.arc(cx - s * 0.12, cy - s * 0.04, s * 0.11, 0, 6.29); ctx.fill();
      ctx.strokeStyle = '#c62f45'; ctx.lineWidth = s * 0.07;
      ctx.beginPath(); ctx.moveTo(cx + s * 0.1, cy - s * 0.24);
      ctx.quadraticCurveTo(cx + s * 0.34, cy - s * 0.5, cx + s * 0.42, cy - s * 0.34); ctx.stroke();
      ctx.fillStyle = '#ffd23f';
      ctx.beginPath(); ctx.arc(cx + s * 0.44, cy - s * 0.34, s * 0.09, 0, 6.29); ctx.fill();
    } else if (item.kind === 'boots') {
      ctx.fillStyle = '#7a4b21';
      ctx.beginPath();
      ctx.moveTo(cx - s * 0.3, cy - s * 0.4); ctx.lineTo(cx - s * 0.02, cy - s * 0.4);
      ctx.lineTo(cx - s * 0.02, cy + s * 0.12); ctx.lineTo(cx + s * 0.38, cy + s * 0.3);
      ctx.lineTo(cx + s * 0.38, cy + s * 0.44); ctx.lineTo(cx - s * 0.3, cy + s * 0.44);
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#ffd23f'; ctx.fillRect(cx - s * 0.3, cy - s * 0.48, s * 0.34, s * 0.12);
    } else if (item.kind === 'heart') {
      ctx.fillStyle = '#e63950';
      ctx.beginPath();
      ctx.moveTo(cx, cy + s * 0.42);
      ctx.bezierCurveTo(cx - s * 0.62, cy - s * 0.05, cx - s * 0.34, cy - s * 0.52, cx, cy - s * 0.18);
      ctx.bezierCurveTo(cx + s * 0.34, cy - s * 0.52, cx + s * 0.62, cy - s * 0.05, cx, cy + s * 0.42);
      ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.65)';
      ctx.beginPath(); ctx.arc(cx - s * 0.16, cy - s * 0.16, s * 0.09, 0, 6.29); ctx.fill();
    } else if (item.kind === 'trap') {
      ctx.fillStyle = '#5b4a35';
      ctx.beginPath(); ctx.ellipse(cx, cy + s * 0.3, s * 0.44, s * 0.16, 0, 0, 6.29); ctx.fill();
      ctx.fillStyle = '#9aa5ad';
      for (let i = -1; i <= 1; i++) {
        ctx.beginPath();
        ctx.moveTo(cx + i * s * 0.28 - s * 0.11, cy + s * 0.32);
        ctx.lineTo(cx + i * s * 0.28, cy - s * 0.34);
        ctx.lineTo(cx + i * s * 0.28 + s * 0.11, cy + s * 0.32);
        ctx.closePath(); ctx.fill();
      }
    }
    ctx.restore();
  }
  function drawItems(ctx, state, geo, time) {
    for (const item of state.maze.items) {
      if (item.taken) continue;
      if (!state.visited.has(item.x + ',' + item.y)) continue;
      const c = cellCenter(geo, item.x, item.y);
      drawItem(ctx, item, c.x, c.y, geo.cell * 0.82, time);
    }
  }
  function drawLockedDoors(ctx, state, geo, time) {
    for (const door of state.maze.doors) {
      if (door.open) continue;
      const a = cellCenter(geo, door.ax, door.ay);
      const b = cellCenter(geo, door.bx, door.by);
      const mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2;
      const vertical = door.ax === door.bx;
      const color = root.EMBER.levels.DOOR_COLORS[door.colorIndex];
      const span = geo.cell * 0.94, thick = Math.max(7, geo.cell * 0.3);
      ctx.save();
      ctx.fillStyle = color.dark;
      if (vertical) ctx.fillRect(mx - span / 2, my - thick / 2, span, thick);
      else ctx.fillRect(mx - thick / 2, my - span / 2, thick, span);
      ctx.fillStyle = color.main;
      const bars = 4;
      for (let i = 0; i < bars; i++) {
        const t = -span / 2 + span * (i + 0.5) / bars;
        if (vertical) ctx.fillRect(mx + t - thick * 0.14, my - thick * 0.62, thick * 0.28, thick * 1.24);
        else ctx.fillRect(mx - thick * 0.62, my + t - thick * 0.14, thick * 1.24, thick * 0.28);
      }
      const pulse = 1 + Math.sin(time * 4) * 0.08;
      ctx.fillStyle = '#ffd23f';
      ctx.beginPath(); ctx.arc(mx, my, thick * 0.52 * pulse, 0, 6.29); ctx.fill();
      ctx.strokeStyle = '#8a5c05'; ctx.lineWidth = 2; ctx.stroke();
      ctx.fillStyle = '#5c3d02';
      ctx.beginPath(); ctx.arc(mx, my - thick * 0.08, thick * 0.15, 0, 6.29); ctx.fill();
      ctx.fillRect(mx - thick * 0.07, my, thick * 0.14, thick * 0.3);
      ctx.restore();
    }
  }
  function drawExitPortal(ctx, state, geo, time) {
    const c = cellCenter(geo, state.maze.exit.x, state.maze.exit.y);
    const s = geo.cell;
    const beam = ctx.createLinearGradient(c.x, c.y - s * 3.2, c.x, c.y);
    beam.addColorStop(0, 'rgba(255,210,63,0)');
    beam.addColorStop(1, 'rgba(255,210,63,0.5)');
    ctx.fillStyle = beam;
    ctx.beginPath();
    ctx.moveTo(c.x - s * 0.16, c.y - s * 3.2); ctx.lineTo(c.x + s * 0.16, c.y - s * 3.2);
    ctx.lineTo(c.x + s * 0.5, c.y + s * 0.3); ctx.lineTo(c.x - s * 0.5, c.y + s * 0.3);
    ctx.closePath(); ctx.fill();
    for (let ring = 0; ring < 3; ring++) {
      const radius = s * (0.46 - ring * 0.11) * (1 + Math.sin(time * 3.2 - ring) * 0.05);
      ctx.strokeStyle = ['#d9930d', '#ffb703', '#ffe29a'][ring];
      ctx.lineWidth = Math.max(3, s * 0.09);
      ctx.beginPath(); ctx.arc(c.x, c.y, radius, time * (0.7 + ring * 0.4),
        time * (0.7 + ring * 0.4) + 4.6); ctx.stroke();
    }
    ctx.fillStyle = '#fff3c4';
    ctx.beginPath(); ctx.arc(c.x, c.y, s * 0.15, 0, 6.29); ctx.fill();
    const labelSize = Math.max(14, s * 0.42);
    ctx.font = 'bold ' + labelSize + 'px Georgia, serif';
    ctx.textAlign = 'center';
    const labelW = ctx.measureText('EXIT').width + 14;
    ctx.fillStyle = '#ffb703';
    roundedRect(ctx, c.x - labelW / 2, c.y - s * 0.62 - labelSize * 0.95, labelW, labelSize * 1.25, 7);
    ctx.fill();
    ctx.strokeStyle = '#8a5c05'; ctx.lineWidth = 2; ctx.stroke();
    ctx.fillStyle = '#5c3d02';
    ctx.fillText('EXIT', c.x, c.y - s * 0.62);
  }
  function drawExplorer(ctx, state, geo, time) {
    const explorer = state.explorer;
    const c = cellCenter(geo, explorer.x, explorer.y);
    const s = geo.cell * 1.18; // a touch larger than a cell: findable at a glance
    // Pulsing gold ring + white halo under the explorer, drawn even while the
    // hurt-blink hides the body, so the player never melts into the floor.
    const pulse = 1 + Math.sin(time * 4.2) * 0.1;
    ctx.fillStyle = 'rgba(255,210,63,0.4)';
    ctx.beginPath(); ctx.ellipse(c.x, c.y + s * 0.34, s * 0.52 * pulse, s * 0.24 * pulse, 0, 0, 6.29); ctx.fill();
    ctx.strokeStyle = '#ffb703'; ctx.lineWidth = Math.max(2.5, s * 0.07);
    ctx.beginPath(); ctx.ellipse(c.x, c.y + s * 0.34, s * 0.5 * pulse, s * 0.23 * pulse, 0, 0, 6.29); ctx.stroke();
    ctx.strokeStyle = 'rgba(255,248,230,0.95)'; ctx.lineWidth = Math.max(1.5, s * 0.04);
    ctx.beginPath(); ctx.ellipse(c.x, c.y + s * 0.34, s * 0.42 * pulse, s * 0.19 * pulse, 0, 0, 6.29); ctx.stroke();
    // Bouncing chevron above the hat: "you are here", readable at thumbnail size.
    const chevY = c.y - s * 0.92 + Math.sin(time * 4.2) * s * 0.06;
    ctx.fillStyle = '#ffb703';
    ctx.beginPath();
    ctx.moveTo(c.x - s * 0.2, chevY); ctx.lineTo(c.x + s * 0.2, chevY);
    ctx.lineTo(c.x, chevY + s * 0.24); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = '#8a5c05'; ctx.lineWidth = Math.max(1.5, s * 0.035); ctx.stroke();
    if (explorer.invulnerableFor > 0 && Math.floor(time * 10) % 2 === 0) return;
    const bob = explorer.moving ? Math.abs(Math.sin(explorer.walkPhase * 3)) * s * 0.07 : 0;
    ctx.fillStyle = 'rgba(60,40,10,0.3)';
    ctx.beginPath(); ctx.ellipse(c.x, c.y + s * 0.36, s * 0.3, s * 0.12, 0, 0, 6.29); ctx.fill();
    // crimson cloak — deliberately unlike the teal walls, so the hero pops
    ctx.fillStyle = '#c62f45';
    ctx.beginPath();
    ctx.moveTo(c.x, c.y - s * 0.34 - bob);
    ctx.quadraticCurveTo(c.x + s * 0.36, c.y + s * 0.05 - bob, c.x + s * 0.3, c.y + s * 0.38);
    ctx.lineTo(c.x - s * 0.3, c.y + s * 0.38);
    ctx.quadraticCurveTo(c.x - s * 0.36, c.y + s * 0.05 - bob, c.x, c.y - s * 0.34 - bob);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,248,230,0.9)'; ctx.lineWidth = Math.max(1.5, s * 0.045);
    ctx.stroke();
    ctx.fillStyle = '#7e1a2c';
    ctx.fillRect(c.x - s * 0.3, c.y + s * 0.24, s * 0.6, s * 0.09);
    // face + explorer hat
    ctx.fillStyle = '#f2c48d';
    ctx.beginPath(); ctx.arc(c.x, c.y - s * 0.3 - bob, s * 0.21, 0, 6.29); ctx.fill();
    ctx.fillStyle = '#8a5a2b';
    ctx.beginPath(); ctx.ellipse(c.x, c.y - s * 0.42 - bob, s * 0.34, s * 0.1, 0, 0, 6.29); ctx.fill();
    ctx.fillRect(c.x - s * 0.19, c.y - s * 0.62 - bob, s * 0.38, s * 0.22);
    ctx.fillStyle = '#d9930d'; ctx.fillRect(c.x - s * 0.19, c.y - s * 0.46 - bob, s * 0.38, s * 0.07);
    ctx.fillStyle = '#33241a';
    const look = explorer.facing === 'west' ? -1 : 1;
    ctx.beginPath(); ctx.arc(c.x + look * s * 0.07, c.y - s * 0.3 - bob, s * 0.035, 0, 6.29); ctx.fill();
    // lantern in hand
    const lx = c.x + look * s * 0.38, ly = c.y + s * 0.08 - bob;
    const lanternGlow = ctx.createRadialGradient(lx, ly, 0, lx, ly, s * 0.75);
    lanternGlow.addColorStop(0, 'rgba(255,205,70,0.75)');
    lanternGlow.addColorStop(1, 'rgba(255,205,70,0)');
    ctx.fillStyle = lanternGlow;
    ctx.beginPath(); ctx.arc(lx, ly, s * 0.75, 0, 6.29); ctx.fill();
    ctx.fillStyle = '#5c3d02'; ctx.fillRect(lx - s * 0.09, ly - s * 0.14, s * 0.18, s * 0.28);
    ctx.fillStyle = '#ffd23f'; ctx.fillRect(lx - s * 0.055, ly - s * 0.09, s * 0.11, s * 0.18);
  }
  function drawSentry(ctx, sentry, geo, time) {
    const c = cellCenter(geo, sentry.x, sentry.y);
    const s = geo.cell;
    const bob = Math.abs(Math.sin(sentry.phase)) * s * 0.05;
    // Telegraph: a dashed danger ring shows the catch radius before it bites.
    if (!(sentry.stunnedFor > 0)) {
      ctx.strokeStyle = 'rgba(230,57,80,0.55)';
      ctx.lineWidth = Math.max(1.8, s * 0.05);
      ctx.setLineDash([s * 0.14, s * 0.1]);
      ctx.lineDashOffset = -time * s * 0.7;
      ctx.beginPath(); ctx.arc(c.x, c.y, s * 0.52, 0, 6.29); ctx.stroke();
      ctx.setLineDash([]);
    }
    ctx.fillStyle = 'rgba(60,40,10,0.3)';
    ctx.beginPath(); ctx.ellipse(c.x, c.y + s * 0.36, s * 0.29, s * 0.11, 0, 0, 6.29); ctx.fill();
    ctx.fillStyle = '#3a2b4f';
    ctx.beginPath();
    ctx.moveTo(c.x, c.y - s * 0.52 - bob);
    ctx.quadraticCurveTo(c.x + s * 0.38, c.y - s * 0.1 - bob, c.x + s * 0.3, c.y + s * 0.38);
    ctx.lineTo(c.x - s * 0.3, c.y + s * 0.38);
    ctx.quadraticCurveTo(c.x - s * 0.38, c.y - s * 0.1 - bob, c.x, c.y - s * 0.52 - bob);
    ctx.fill();
    ctx.fillStyle = '#241a33';
    ctx.beginPath(); ctx.arc(c.x, c.y - s * 0.26 - bob, s * 0.2, 0, 6.29); ctx.fill();
    ctx.fillStyle = '#ff4757';
    const look = (sentry.facingX || 1) >= 0 ? 1 : -1;
    ctx.beginPath(); ctx.arc(c.x + look * s * 0.07 - s * 0.06, c.y - s * 0.27 - bob, s * 0.045, 0, 6.29); ctx.fill();
    ctx.beginPath(); ctx.arc(c.x + look * s * 0.07 + s * 0.07, c.y - s * 0.27 - bob, s * 0.045, 0, 6.29); ctx.fill();
    // spear
    ctx.strokeStyle = '#8a5a2b'; ctx.lineWidth = Math.max(2, s * 0.06); ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(c.x + look * s * 0.34, c.y + s * 0.36);
    ctx.lineTo(c.x + look * s * 0.42, c.y - s * 0.52 - bob); ctx.stroke();
    ctx.fillStyle = '#c7d0d8';
    ctx.beginPath();
    ctx.moveTo(c.x + look * s * 0.42, c.y - s * 0.72 - bob);
    ctx.lineTo(c.x + look * s * 0.34, c.y - s * 0.48 - bob);
    ctx.lineTo(c.x + look * s * 0.5, c.y - s * 0.48 - bob);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#c62f45';
    ctx.fillRect(c.x - s * 0.3, c.y + s * 0.2, s * 0.6, s * 0.08);
    if (sentry.stunnedFor > 0) {
      ctx.fillStyle = '#ffd23f';
      ctx.font = 'bold ' + Math.max(11, s * 0.34) + 'px Georgia, serif';
      ctx.textAlign = 'center';
      ctx.fillText('✦ ✦', c.x + Math.sin(time * 6) * s * 0.08, c.y - s * 0.66 - bob);
    }
  }
  function drawClickPath(ctx, state, geo) {
    if (!state.clickPath || !state.clickPath.length) return;
    ctx.fillStyle = 'rgba(20,125,116,0.75)';
    state.clickPath.forEach((cell, i) => {
      if (i % 2) return;
      const c = cellCenter(geo, cell.x, cell.y);
      ctx.beginPath(); ctx.arc(c.x, c.y, Math.max(2.5, geo.cell * 0.09), 0, 6.29); ctx.fill();
    });
  }
  function drawParticles(ctx, state, geo) {
    for (const p of state.particleField.particles) {
      const c = cellCenter(geo, p.x, p.y);
      const alpha = Math.max(0, 1 - p.age / p.life);
      ctx.save(); ctx.globalAlpha = alpha; ctx.translate(c.x, c.y); ctx.rotate(p.spin);
      ctx.fillStyle = p.color;
      const size = p.size * geo.cell;
      ctx.fillRect(-size / 2, -size / 2, size, size * 0.62);
      ctx.restore();
    }
    ctx.textAlign = 'center';
    for (const t of state.particleField.texts) {
      const c = cellCenter(geo, t.x, t.y);
      ctx.save(); ctx.globalAlpha = Math.max(0, 1 - t.age / t.life);
      ctx.font = 'bold ' + Math.max(13, geo.cell * 0.42) + 'px Georgia, serif';
      ctx.fillStyle = t.color;
      ctx.fillText(t.text, c.x, c.y);
      ctx.restore();
    }
  }
  function drawMazeWorld(ctx, state, time) {
    const geo = mazeGeometry(state.maze);
    state.geometry = geo;
    const rect = LAYOUT.mazeRect;
    ctx.fillStyle = '#e8d5a8';
    roundedRect(ctx, rect.x - 8, rect.y - 8, rect.w + 16, rect.h + 16, 14); ctx.fill();
    ctx.strokeStyle = '#8a6a35'; ctx.lineWidth = 3;
    roundedRect(ctx, rect.x - 8, rect.y - 8, rect.w + 16, rect.h + 16, 14); ctx.stroke();
    ctx.save();
    roundedRect(ctx, rect.x, rect.y, rect.w, rect.h, 8); ctx.clip();
    ctx.fillStyle = state.theme.fog;
    ctx.fillRect(rect.x, rect.y, rect.w, rect.h);
    drawFloorTiles(ctx, state, geo);
    drawClickPath(ctx, state, geo);
    drawStoneWalls(ctx, state, geo);
    // start marker, over the walls so IN stays readable in its corner
    const startC = cellCenter(geo, state.maze.start.x, state.maze.start.y);
    ctx.fillStyle = 'rgba(20,125,116,0.92)';
    ctx.beginPath(); ctx.arc(startC.x, startC.y, geo.cell * 0.32, 0, 6.29); ctx.fill();
    ctx.strokeStyle = '#fff8e6'; ctx.lineWidth = 2; ctx.stroke();
    ctx.fillStyle = '#fff8e6';
    ctx.font = 'bold ' + Math.max(10, geo.cell * 0.32) + 'px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.fillText('IN', startC.x, startC.y + geo.cell * 0.12);
    // Loot and the EXIT label sit OVER the walls: never clipped by stone.
    drawItems(ctx, state, geo, time);
    drawExitPortal(ctx, state, geo, time);
    drawLockedDoors(ctx, state, geo, time);
    for (const sentry of state.maze.sentries) {
      const cellKey = Math.round(sentry.x) + ',' + Math.round(sentry.y);
      if (state.visited.has(cellKey)) drawSentry(ctx, sentry, geo, time);
    }
    drawExplorer(ctx, state, geo, time);
    drawParticles(ctx, state, geo);
    ctx.restore();
    return geo;
  }
  const api = { LAYOUT, mazeGeometry, cellCenter, roundedRect, drawMazeWorld,
    drawGem, drawKey, drawItem };
  root.EMBER = root.EMBER || {};
  root.EMBER.renderWorld = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
