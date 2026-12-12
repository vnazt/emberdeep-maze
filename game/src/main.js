'use strict';
/* main.js — game state, the run loop, pickups, damage, doors and screens.
   EMBERDEEP: walk six seeded mazes, fill the map, beat the sentries home. */
(function () {
  const E = window.EMBER;
  const canvas = document.getElementById('game-canvas');
  const ctx = canvas.getContext('2d');
  const audio = E.audio.createAudioEngine();
  const state = {
    screen: 'title', levelIndex: 0, definition: null, theme: null, maze: null,
    explorer: null, visited: new Set(), particleField: E.entities.createParticleField(),
    clickPath: [], elapsedSeconds: 0, timeSeconds: 0, gemTotal: 0,
    exitDistance: null, showBigMap: false, hintText: '', hintFor: 0,
    buttons: [], clearedLevels: new Set(), campaignScore: 0, result: null,
    geometry: null, audio, lastSafeCell: { x: 0, y: 0 }, frozen: false,
  };
  function fitCanvasToWindow() {
    const scale = Math.min(window.innerWidth / 1280, window.innerHeight / 800);
    canvas.style.width = Math.floor(1280 * scale) + 'px';
    canvas.style.height = Math.floor(800 * scale) + 'px';
  }
  window.addEventListener('resize', fitCanvasToWindow);
  fitCanvasToWindow();
  function setHint(text, seconds) {
    state.hintText = text;
    state.hintFor = seconds || 3.2;
  }
  function revealAround(cellX, cellY) {
    const radius = 1.9 + state.explorer.torchLevel * 1.25;
    for (let y = 0; y < state.maze.rows; y++) {
      for (let x = 0; x < state.maze.cols; x++) {
        if (Math.hypot(x - cellX, y - cellY) <= radius) state.visited.add(x + ',' + y);
      }
    }
  }
  function refreshExitDistance() {
    const route = E.path.findPath(state.maze,
      { x: state.explorer.cellX, y: state.explorer.cellY },
      state.maze.exit, state.explorer.keys);
    state.exitDistance = route ? route.length : null;
  }
  function startLevel(levelIndex, screen) {
    state.levelIndex = Math.max(0, Math.min(5, levelIndex));
    state.definition = E.levels.levelDefinition(state.levelIndex);
    state.theme = state.definition.theme;
    state.maze = E.maze.generateMaze(state.definition);
    state.explorer = E.entities.createExplorer(state.maze.start);
    state.visited = new Set();
    state.particleField = E.entities.createParticleField();
    state.clickPath = [];
    state.elapsedSeconds = 0;
    state.gemTotal = state.maze.items.filter((i) => i.kind === 'gem').length;
    state.showBigMap = false;
    state.result = null;
    state.lastSafeCell = { x: state.maze.start.x, y: state.maze.start.y };
    revealAround(state.maze.start.x, state.maze.start.y);
    refreshExitDistance();
    state.screen = screen || 'playing';
    setHint('Level ' + (state.levelIndex + 1) + ': ' + state.definition.name +
      ' — follow the gold compass to the EXIT portal', 4);
  }
  function directionByName(name) {
    return E.path.DIRECTIONS.find((d) => d.name === name);
  }
  function collectItemAt(cellX, cellY) {
    const explorer = state.explorer;
    for (const item of state.maze.items) {
      if (item.taken || item.x !== cellX || item.y !== cellY) continue;
      if (item.kind === 'trap') { springTrap(item); continue; }
      item.taken = true;
      const colors = ['#ffd23f', '#ffb703', '#fff3c4'];
      if (item.kind === 'gem') {
        explorer.gems++; explorer.score += 100;
        audio.sounds.gem();
        E.entities.burstParticles(state.particleField, cellX, cellY, colors, 14, 1.8);
        E.entities.addFloatingText(state.particleField, cellX, cellY - 0.4, '+100 GEM', '#b5760a');
      } else if (item.kind === 'key') {
        explorer.keys.add(item.colorId); explorer.score += 150;
        const color = E.levels.DOOR_COLORS[item.colorIndex];
        audio.sounds.key();
        E.entities.burstParticles(state.particleField, cellX, cellY,
          [color.main, color.light, '#ffffff'], 16, 1.8);
        E.entities.addFloatingText(state.particleField, cellX, cellY - 0.4,
          color.label.toUpperCase() + ' KEY!', color.dark);
        setHint(color.label + ' key claimed — it opens the ' + color.label + ' door');
        refreshExitDistance();
      } else if (item.kind === 'torch') {
        explorer.torchLevel++; explorer.score += 60;
        audio.sounds.pickup();
        E.entities.addFloatingText(state.particleField, cellX, cellY - 0.4, 'TORCH LIT!', '#b5760a');
        setHint('Torch lit — your map now reveals a wider circle as you walk');
        revealAround(cellX, cellY);
      } else if (item.kind === 'charge') {
        explorer.charges++; explorer.score += 60;
        audio.sounds.pickup();
        E.entities.addFloatingText(state.particleField, cellX, cellY - 0.4, '+1 WALL CHARGE', '#33393f');
        setHint('Wall charge pocketed — face a wall and press SPACE to blast through');
      } else if (item.kind === 'boots') {
        explorer.bootsFor = 9; explorer.score += 60;
        audio.sounds.pickup();
        E.entities.addFloatingText(state.particleField, cellX, cellY - 0.4, 'SWIFT BOOTS!', '#7a4b21');
      } else if (item.kind === 'heart') {
        explorer.hearts = Math.min(explorer.maxHearts, explorer.hearts + 1);
        explorer.score += 60;
        audio.sounds.pickup();
        E.entities.addFloatingText(state.particleField, cellX, cellY - 0.4, '+1 HEART', '#c62f45');
      }
    }
  }
  function loseHeart(reason) {
    const explorer = state.explorer;
    if (explorer.invulnerableFor > 0 || state.screen !== 'playing') return false;
    explorer.hearts--;
    explorer.invulnerableFor = 2.5;
    explorer.score = Math.max(0, explorer.score - 75);
    if (explorer.hearts <= 0) {
      state.screen = 'gameover';
      audio.sounds.lose();
      setHint(reason + ' — the deep keeps you this time');
    } else {
      setHint(reason + ' — ' + (explorer.hearts === 1
        ? '1 heart' : explorer.hearts + ' hearts') + ' left. Wrong turns cost!');
    }
    return true;
  }
  function springTrap(item) {
    if (state.explorer.invulnerableFor > 0) return;
    item.taken = true;
    audio.sounds.trap();
    E.entities.burstParticles(state.particleField, item.x, item.y,
      ['#9aa5ad', '#e63950', '#5b4a35'], 12, 1.6);
    E.entities.addFloatingText(state.particleField, item.x, item.y - 0.4, 'SPIKES! −1 ♥', '#a11f36');
    loseHeart('Spike trap sprung');
  }
  function finishLevel() {
    const explorer = state.explorer;
    const timeBonus = Math.max(0, Math.round((state.definition.parSeconds -
      state.elapsedSeconds) * 8));
    const gemBonus = explorer.gems * 25;
    const heartBonus = explorer.hearts * 120;
    explorer.score += 500 + timeBonus + gemBonus + heartBonus;
    const ratio = state.elapsedSeconds / state.definition.parSeconds;
    const gemRatio = state.gemTotal ? explorer.gems / state.gemTotal : 1;
    const grade = (ratio <= 1 && gemRatio >= 0.55 && explorer.hearts >= 3) ? 'S'
      : (ratio <= 1.45 && explorer.hearts >= 2) ? 'A'
      : (ratio <= 2.1) ? 'B' : 'C';
    state.result = { seconds: state.elapsedSeconds, steps: explorer.steps,
      gems: explorer.gems, gemTotal: state.gemTotal, score: explorer.score,
      hearts: explorer.hearts, grade,
      explored: E.minimap.exploredPercent(state) };
    if (!state.clearedLevels.has(state.levelIndex)) {
      state.campaignScore += explorer.score;
    }
    state.clearedLevels.add(state.levelIndex);
    state.screen = 'complete';
    state.clickPath = [];
    state.exitDistance = 0;
    audio.sounds.win();
    E.entities.confettiRain(state.particleField, state.maze.cols, state.maze.rows,
      ['#ffd23f', '#147d74', '#e63950', '#2563c9', '#ffb703'], 200);
    E.entities.burstParticles(state.particleField, state.maze.exit.x, state.maze.exit.y,
      ['#ffd23f', '#fff3c4', '#ffb703'], 42, 3);
  }
  function onExplorerArrived() {
    const explorer = state.explorer;
    revealAround(explorer.cellX, explorer.cellY);
    collectItemAt(explorer.cellX, explorer.cellY);
    if (state.screen !== 'playing') return;
    if (explorer.cellX === state.maze.exit.x && explorer.cellY === state.maze.exit.y) {
      finishLevel();
      return;
    }
    const onTrap = state.maze.items.some((i) => i.kind === 'trap' && !i.taken &&
      i.x === explorer.cellX && i.y === explorer.cellY);
    if (!onTrap) state.lastSafeCell = { x: explorer.cellX, y: explorer.cellY };
    refreshExitDistance();
  }
  // One attempted step: walls bump, locked doors ask for their key, a carried
  // key opens its door (and is spent) so the route itself changes.
  function tryStepDirection(name) {
    if (state.screen !== 'playing') return false;
    const explorer = state.explorer;
    if (explorer.glide < 1) return false;
    const dir = directionByName(name);
    explorer.facing = name;
    const nx = explorer.cellX + dir.dx, ny = explorer.cellY + dir.dy;
    if (nx < 0 || ny < 0 || nx >= state.maze.cols || ny >= state.maze.rows ||
        (state.maze.cells[E.path.cellIndex(state.maze, explorer.cellX, explorer.cellY)].walls & dir.wall)) {
      audio.sounds.bump();
      setHint('Solid stone. A wall charge (SPACE) could blast this shortcut open', 2.2);
      return false;
    }
    const door = E.path.doorBetween(state.maze, explorer.cellX, explorer.cellY, nx, ny);
    if (door && !door.open) {
      const color = E.levels.DOOR_COLORS[door.colorIndex];
      if (!explorer.keys.has(door.colorId)) {
        audio.sounds.locked();
        setHint('Locked ' + color.label + ' door — find the ' + color.label +
          ' key (watch the map fill in)', 3);
        return false;
      }
      door.open = true;
      explorer.keys.delete(door.colorId);
      explorer.score += 100;
      audio.sounds.door();
      E.entities.burstParticles(state.particleField,
        (explorer.cellX + nx) / 2, (explorer.cellY + ny) / 2,
        [color.main, color.light, '#ffd23f'], 22, 2.2);
      E.entities.addFloatingText(state.particleField, nx, ny - 0.4,
        color.label.toUpperCase() + ' DOOR OPEN!', color.dark);
    }
    if (E.entities.beginExplorerStep(explorer, { x: nx, y: ny }, name)) {
      audio.sounds.step();
      if (Math.random() < 0.75) {
        E.entities.burstParticles(state.particleField, explorer.fromX, explorer.fromY,
          ['rgba(180,150,90,1)'], 2, 0.35);
      }
      return true;
    }
    return false;
  }
  function blastWallCharge() {
    if (state.screen !== 'playing') return;
    const explorer = state.explorer;
    const dir = directionByName(explorer.facing);
    const nx = explorer.cellX + dir.dx, ny = explorer.cellY + dir.dy;
    const cell = state.maze.cells[E.path.cellIndex(state.maze, explorer.cellX, explorer.cellY)];
    if (explorer.charges <= 0) {
      audio.sounds.locked();
      setHint('No wall charges left — dead ends often hide one', 2.6);
      return;
    }
    if (nx < 0 || ny < 0 || nx >= state.maze.cols || ny >= state.maze.rows ||
        !(cell.walls & dir.wall)) {
      setHint('Face a stone wall, then SPACE blasts a brand-new shortcut', 2.6);
      return;
    }
    explorer.charges--;
    E.maze.carveBetween(state.maze, cell,
      state.maze.cells[E.path.cellIndex(state.maze, nx, ny)]);
    audio.sounds.charge();
    E.entities.burstParticles(state.particleField,
      (explorer.cellX + nx) / 2, (explorer.cellY + ny) / 2,
      ['#8a6a35', '#5b4a35', '#ffd23f', '#cbb98d'], 34, 2.6);
    E.entities.addFloatingText(state.particleField, nx, ny - 0.4, 'WALL BLASTED!', '#7a4b00');
    revealAround(nx, ny);
    refreshExitDistance();
    setHint('Shortcut blasted open — the route just changed');
  }
  function walkClickPath() {
    if (!state.clickPath.length || state.explorer.glide < 1) return;
    const next = state.clickPath[0];
    const dx = next.x - state.explorer.cellX, dy = next.y - state.explorer.cellY;
    const dir = E.path.DIRECTIONS.find((d) => d.dx === dx && d.dy === dy);
    if (!dir || !tryStepDirection(dir.name)) { state.clickPath = []; return; }
    state.clickPath.shift();
  }
  function updatePlaying(delta) {
    state.elapsedSeconds += delta;
    const explorer = state.explorer;
    explorer.invulnerableFor = Math.max(0, explorer.invulnerableFor - delta);
    explorer.bootsFor = Math.max(0, explorer.bootsFor - delta);
    const speed = explorer.bootsFor > 0 ? 8.2 : 5.3;
    if (E.entities.updateExplorerGlide(explorer, delta, speed)) onExplorerArrived();
    if (state.screen !== 'playing') return;
    if (explorer.glide >= 1) {
      const held = input.currentDirection();
      if (held) { state.clickPath = []; tryStepDirection(held); }
      else walkClickPath();
    }
    for (const sentry of state.maze.sentries) {
      if (sentry.stunnedFor > 0) sentry.stunnedFor -= delta;
      else E.entities.updateSentryPatrol(sentry, delta);
      if (E.entities.sentryTouchesExplorer(sentry, explorer) &&
          explorer.invulnerableFor <= 0 && !(sentry.stunnedFor > 0)) {
        sentry.stunnedFor = 3.2; // the sentry reels — a fair chance to slip past
        audio.sounds.hurt();
        E.entities.burstParticles(state.particleField, explorer.x, explorer.y,
          ['#e63950', '#3a2b4f', '#ffffff'], 18, 2);
        E.entities.addFloatingText(state.particleField, explorer.x, explorer.y - 0.5,
          'SENTRY! −1 ♥', '#a11f36');
        if (loseHeart('A sentry caught you')) {
          explorer.cellX = state.lastSafeCell.x;
          explorer.cellY = state.lastSafeCell.y;
          explorer.fromX = explorer.cellX; explorer.fromY = explorer.cellY;
          explorer.x = explorer.cellX; explorer.y = explorer.cellY;
          explorer.glide = 1; explorer.moving = false;
          state.clickPath = [];
          revealAround(explorer.cellX, explorer.cellY);
          refreshExitDistance();
        }
      }
    }
  }
  function handleButton(id) {
    audio.unlock();
    if (id === 'play') { startLevel(state.levelIndex); audio.startAmbientMusic(); }
    else if (id === 'next') startLevel(state.levelIndex + 1);
    else if (id === 'campaign') state.screen = 'campaign';
    else if (id === 'replay' || id === 'retry') startLevel(state.levelIndex);
    else if (id === 'menu') { startLevel(state.levelIndex, 'title'); }
    else if (id === 'resume') state.screen = 'playing';
    else if (id === 'map' || id === 'minimap') {
      if (state.screen === 'playing') state.showBigMap = !state.showBigMap;
    } else if (id === 'mute') { audio.toggleMute(); }
    else if (id === 'pause') {
      if (state.screen === 'playing') state.screen = 'paused';
      else if (state.screen === 'paused') state.screen = 'playing';
    } else if (id.startsWith('level-')) {
      startLevel(Number(id.slice(6)));
      audio.startAmbientMusic();
    }
  }
  function handleCanvasClick(point) {
    audio.unlock();
    for (let i = state.buttons.length - 1; i >= 0; i--) {
      const b = state.buttons[i];
      if (point.x >= b.x && point.x <= b.x + b.w && point.y >= b.y && point.y <= b.y + b.h) {
        // Under an overlay, the side panel is scenery: only the overlay's
        // own buttons (and mute/pause) answer. Level select stays live on
        // the title screen and during play.
        const overlayUp = state.screen !== 'playing' && state.screen !== 'title';
        if (overlayUp && (b.id.startsWith('level-') || b.id === 'minimap' ||
            b.id === 'map')) return;
        handleButton(b.id);
        return;
      }
    }
    if (state.screen !== 'playing' || state.showBigMap) {
      if (state.showBigMap) state.showBigMap = false;
      return;
    }
    const geo = state.geometry;
    if (!geo) return;
    const cellX = Math.floor((point.x - geo.originX) / geo.cell);
    const cellY = Math.floor((point.y - geo.originY) / geo.cell);
    if (cellX < 0 || cellY < 0 || cellX >= state.maze.cols || cellY >= state.maze.rows) return;
    const route = E.path.findPath(state.maze,
      { x: state.explorer.cellX, y: state.explorer.cellY },
      { x: cellX, y: cellY }, state.explorer.keys);
    if (!route) {
      audio.sounds.locked();
      setHint('No open route there yet — a locked door or stone wall bars the way', 3);
      return;
    }
    state.clickPath = route;
    setHint(route.length === 0 ? 'You are already standing there'
      : 'Pathfinding to your click — ' + route.length +
        (route.length === 1 ? ' step' : ' steps'), 1.8);
  }
  const input = E.input.createInputControls(canvas, {
    onDirectionIntent() { audio.unlock(); audio.startAmbientMusic(); },
    onWallCharge: blastWallCharge,
    onToggleMap() {
      if (state.screen === 'playing') state.showBigMap = !state.showBigMap;
    },
    onPauseToggle() {
      if (state.showBigMap) state.showBigMap = false;
      else if (state.screen === 'playing') state.screen = 'paused';
      else if (state.screen === 'paused') state.screen = 'playing';
    },
    onConfirm() {
      if (state.screen === 'title') handleButton('play');
      else if (state.screen === 'complete') handleButton(state.levelIndex >= 5 ? 'campaign' : 'next');
      else if (state.screen === 'gameover') handleButton('retry');
      else if (state.screen === 'campaign') handleButton('menu');
    },
    onSelectLevel(index) { startLevel(index); audio.startAmbientMusic(); },
    onWindowBlur() {
      if (state.screen === 'playing' && !state.showBigMap) state.screen = 'paused';
    },
    onCanvasClick: handleCanvasClick,
  });
  function drawFrame() {
    ctx.fillStyle = '#173f3a';
    ctx.fillRect(0, 0, 1280, 800);
    E.renderWorld.drawMazeWorld(ctx, state, state.timeSeconds);
    E.hud.drawHud(ctx, state);
  }
  let previousStamp = null;
  function frameLoop(stamp) {
    if (previousStamp === null) previousStamp = stamp;
    const delta = Math.min(0.05, (stamp - previousStamp) / 1000);
    previousStamp = stamp;
    state.timeSeconds += delta;
    if (state.hintFor > 0) {
      state.hintFor -= delta;
      if (state.hintFor <= 0) state.hintText = '';
    }
    if (state.screen === 'playing' && !state.showBigMap) updatePlaying(delta);
    else if (state.screen === 'complete' || state.screen === 'campaign') {
      for (const sentry of state.maze.sentries) E.entities.updateSentryPatrol(sentry, delta);
    }
    E.entities.updateParticleField(state.particleField, delta);
    drawFrame();
    requestAnimationFrame(frameLoop);
  }
  // --- deterministic screenshot staging: real gameplay states, seeded -------
  function stageWalkAlongSolution(fraction) {
    const explorer = state.explorer;
    // The staged explorer found a torch early, so the reveal circle was
    // wide for the whole walk — the filled map matches the walk shown.
    explorer.torchLevel = 1;
    const stagedTorch = state.maze.items.find((i) => i.kind === 'torch');
    if (stagedTorch) stagedTorch.taken = true;
    const allKeys = new Set(state.maze.doors.map((d) => d.colorId));
    const route = E.path.findPath(state.maze, state.maze.start, state.maze.exit, allKeys);
    const walkCount = Math.floor(route.length * fraction);
    let previous = state.maze.start;
    for (let i = 0; i < walkCount; i++) {
      const cell = route[i];
      const door = E.path.doorBetween(state.maze, previous.x, previous.y, cell.x, cell.y);
      if (door) door.open = true;
      explorer.cellX = cell.x; explorer.cellY = cell.y;
      explorer.x = cell.x; explorer.y = cell.y;
      explorer.fromX = cell.x; explorer.fromY = cell.y; explorer.glide = 1;
      explorer.steps++;
      revealAround(cell.x, cell.y);
      collectItemAt(cell.x, cell.y);
      previous = cell;
    }
    state.lastSafeCell = { x: explorer.cellX, y: explorer.cellY };
    // Gems gathered on detours along the way (dead-end loot already claimed).
    let claimed = 0;
    for (const item of state.maze.items) {
      if (claimed >= 5) break;
      if (item.kind === 'gem' && !item.taken &&
          state.visited.has(item.x + ',' + item.y)) {
        item.taken = true; explorer.gems++; explorer.score += 100; claimed++;
      }
    }
    // Make sure the frame tells the whole story: reveal one sentry and the
    // next key where they genuinely stand, and arm the explorer's tools.
    for (const sentry of state.maze.sentries) {
      if (Math.hypot(sentry.x - explorer.cellX, sentry.y - explorer.cellY) < 11) {
        revealAround(Math.round(sentry.x), Math.round(sentry.y));
      }
    }
    const nextKey = state.maze.items.find((i) => i.kind === 'key' && !i.taken);
    if (nextKey) revealAround(nextKey.x, nextKey.y);
    let gemsShown = 0;
    for (const item of state.maze.items) {
      if (gemsShown >= 3) break;
      if (item.kind === 'gem' && !item.taken &&
          !state.visited.has(item.x + ',' + item.y)) {
        revealAround(item.x, item.y);
        gemsShown++;
      }
    }
    // Keys for doors already opened on the walk were picked up and spent.
    for (const item of state.maze.items) {
      if (item.kind === 'key' &&
          state.maze.doors.some((d) => d.open && d.colorId === item.colorId)) {
        item.taken = true;
        explorer.keys.delete(item.colorId);
      }
    }
    const nextDoor = state.maze.doors.find((d) => !d.open);
    if (nextDoor) explorer.keys.add(nextDoor.colorId);
    state.particleField.texts = [];
    explorer.torchLevel = Math.max(explorer.torchLevel, 1);
    revealAround(explorer.cellX, explorer.cellY);
    refreshExitDistance();
  }
  function stageScreenshot(shot) {
    state.frozen = true;
    state.timeSeconds = 12.34;
    if (shot === 1) {
      startLevel(2);
      stageWalkAlongSolution(0.56);
      state.elapsedSeconds = 83;
      state.explorer.hearts = 4;
      state.explorer.charges = 2;
      state.explorer.gems = Math.max(state.explorer.gems, 6);
      state.explorer.score += 640;
      setHint('Ruby door opened · Sapphire key in hand · map ' +
        E.minimap.exploredPercent(state) + '% filled — gold portal ahead', 99);
    } else if (shot === 2) {
      startLevel(5);
      stageWalkAlongSolution(0.44);
      state.elapsedSeconds = 171;
      state.explorer.hearts = 3;
      state.explorer.charges = 3;
      state.explorer.score += 1180;
      setHint('Heart of Emberdeep — 6 sentries patrol, 3 locked doors, every wrong turn costs', 99);
    } else if (shot === 3) {
      startLevel(3);
      stageWalkAlongSolution(0.65);
      state.elapsedSeconds = 132;
      state.explorer.hearts = 4;
      state.explorer.score += 940;
      state.showBigMap = true;
      setHint('The map fills in as you walk — ' +
        E.minimap.exploredPercent(state) + '% explored', 99);
    } else if (shot === 4) {
      startLevel(2);
      stageWalkAlongSolution(0.999);
      const explorer = state.explorer;
      explorer.cellX = state.maze.exit.x; explorer.cellY = state.maze.exit.y;
      explorer.x = explorer.cellX; explorer.y = explorer.cellY;
      explorer.gems = Math.max(explorer.gems, 11);
      explorer.hearts = 4;
      state.elapsedSeconds = 128;
      revealAround(explorer.cellX, explorer.cellY);
      finishLevel();
      // Freeze a deterministic confetti field mid-air for the render.
      const rng = E.random.createSeededRandom(20261212);
      state.particleField.particles = [];
      const colors = ['#ffd23f', '#147d74', '#e63950', '#2563c9', '#ffb703'];
      for (let i = 0; i < 260; i++) {
        state.particleField.particles.push({
          x: rng.nextFloat() * state.maze.cols, y: rng.nextFloat() * state.maze.rows,
          vx: 0, vy: 0, life: 9, age: rng.nextFloat() * 2,
          size: 0.13 + rng.nextFloat() * 0.13, color: colors[i % colors.length],
          spin: rng.nextFloat() * 6.28, confetti: true });
      }
      setHint('Grade S — under par, 11 gems, 4 hearts to spare', 99);
    }
    state.hintFor = 999;
    drawFrame();
  }
  const params = new URLSearchParams(window.location.search);
  const shot = Number(params.get('shot') || 0);
  if (shot >= 1 && shot <= 4) {
    stageScreenshot(shot);
  } else {
    startLevel(0, 'title');
    requestAnimationFrame(frameLoop);
  }
  // Exposed for headless playtests: drive the real step/pickup/door logic.
  window.EMBER_GAME = { state, startLevel, tryStepDirection, blastWallCharge,
    updatePlaying, collectItemAt, finishLevel, drawFrame };
})();
