'use strict';
/* maze-generator.js — seeded recursive-backtracker mazes with loops, locked
   doors whose keys are always reachable first, loot in dead ends, sentries. */
(function (root) {
  const randomApi = (typeof module !== 'undefined' && module.exports)
    ? require('./seeded-random.js') : root.EMBER.random;
  const pathApi = (typeof module !== 'undefined' && module.exports)
    ? require('./pathfinding.js') : root.EMBER.path;
  const levelsApi = (typeof module !== 'undefined' && module.exports)
    ? require('./levels.js') : root.EMBER.levels;
  const DIRS = pathApi.DIRECTIONS;

  function blankCells(cols, rows) {
    const cells = [];
    for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) {
      cells.push({ x, y, walls: 15, visited: false });
    }
    return cells;
  }
  function carveBetween(maze, a, b) {
    for (const dir of DIRS) {
      if (a.x + dir.dx === b.x && a.y + dir.dy === b.y) {
        a.walls &= ~dir.wall;
        b.walls &= ~dir.opposite;
      }
    }
  }
  // Classic recursive backtracker (iterative): a perfect maze, one route anywhere.
  function carvePerfectMaze(maze, rng) {
    const start = maze.cells[pathApi.cellIndex(maze, maze.start.x, maze.start.y)];
    const stack = [start];
    start.visited = true;
    while (stack.length) {
      const cur = stack[stack.length - 1];
      const options = [];
      for (const dir of DIRS) {
        const nx = cur.x + dir.dx, ny = cur.y + dir.dy;
        if (nx < 0 || ny < 0 || nx >= maze.cols || ny >= maze.rows) continue;
        const next = maze.cells[pathApi.cellIndex(maze, nx, ny)];
        if (!next.visited) options.push(next);
      }
      if (!options.length) { stack.pop(); continue; }
      const next = rng.pick(options);
      carveBetween(maze, cur, next);
      next.visited = true;
      stack.push(next);
    }
  }
  // Knock out a few extra walls so the maze has loops: shortcuts, escapes,
  // and routes a wall-charge or a key can genuinely change.
  function addLoops(maze, rng, loopCount) {
    let added = 0, guard = 0;
    while (added < loopCount && guard++ < loopCount * 40) {
      const cell = rng.pick(maze.cells);
      const dir = rng.pick(DIRS);
      const nx = cell.x + dir.dx, ny = cell.y + dir.dy;
      if (nx < 0 || ny < 0 || nx >= maze.cols || ny >= maze.rows) continue;
      if (!(cell.walls & dir.wall)) continue;
      carveBetween(maze, cell, maze.cells[pathApi.cellIndex(maze, nx, ny)]);
      added++;
    }
  }
  function deadEndCells(maze) {
    return maze.cells.filter((cell) => {
      let walls = 0;
      for (const dir of DIRS) if (cell.walls & dir.wall) walls++;
      return walls === 3;
    });
  }
  // Bridge edges of the corridor graph (Tarjan lowlink): removing one splits
  // the maze in two, so a door placed there cannot be walked around via a loop.
  function findBridgeEdges(maze) {
    const bridges = new Set();
    const discovered = new Map(), low = new Map();
    let clock = 0;
    function visit(cell, parentKey) {
      const key = cell.x + ',' + cell.y;
      discovered.set(key, clock); low.set(key, clock); clock++;
      for (const next of pathApi.openNeighbours(maze, cell.x, cell.y, new Set())) {
        const nextKey = next.x + ',' + next.y;
        const edge = pathApi.edgeKey(cell.x, cell.y, next.x, next.y);
        if (edge === parentKey) continue;
        if (discovered.has(nextKey)) {
          low.set(key, Math.min(low.get(key), discovered.get(nextKey)));
        } else {
          visit(next, edge);
          low.set(key, Math.min(low.get(key), low.get(nextKey)));
          if (low.get(nextKey) > discovered.get(key)) bridges.add(edge);
        }
      }
    }
    visit(maze.start, null);
    return bridges;
  }
  // Doors sit ON bridge edges of the solution route, so they truly must be
  // opened; each key is placed in the region reachable before its door
  // (earlier doors already openable), guaranteeing solvability in order.
  function placeDoorsAndKeys(maze, definition, rng, solution) {
    maze.doors = [];
    maze.doorByEdge = new Map();
    const items = [];
    const usedCells = new Set([maze.start.x + ',' + maze.start.y,
      maze.exit.x + ',' + maze.exit.y]);
    const bridges = findBridgeEdges(maze);
    const routeCells = [maze.start, ...solution];
    const bridgeSteps = [];
    for (let i = 1; i < routeCells.length; i++) {
      const a = routeCells[i - 1], b = routeCells[i];
      if (bridges.has(pathApi.edgeKey(a.x, a.y, b.x, b.y))) bridgeSteps.push(i);
    }
    for (let i = 0; i < definition.doors; i++) {
      let at;
      if (bridgeSteps.length >= definition.doors) {
        const pickIndex = Math.floor(bridgeSteps.length * (i + 1) / (definition.doors + 1));
        at = bridgeSteps[Math.min(bridgeSteps.length - 1, pickIndex)];
        // keep doors apart even if the spread lands on the same bridge
        while (maze.doors.some((d) => d.bx === routeCells[at].x && d.by === routeCells[at].y) &&
               at < routeCells.length - 1) at++;
      } else {
        at = Math.floor(solution.length * (i + 1) / (definition.doors + 1));
      }
      const a = routeCells[at - 1];
      const b = routeCells[at];
      const color = levelsApi.DOOR_COLORS[i % levelsApi.DOOR_COLORS.length];
      const door = { id: i, colorId: color.id, colorIndex: i % levelsApi.DOOR_COLORS.length,
        ax: a.x, ay: a.y, bx: b.x, by: b.y, open: false };
      maze.doors.push(door);
      maze.doorByEdge.set(pathApi.edgeKey(a.x, a.y, b.x, b.y), door);
    }
    const solutionCells = new Set(solution.map((c) => c.x + ',' + c.y));
    for (let i = 0; i < maze.doors.length; i++) {
      const held = new Set(maze.doors.slice(0, i).map((d) => d.colorId));
      const region = pathApi.reachableCells(maze, maze.start, held);
      const dist = pathApi.distanceField(maze, maze.start, held);
      const candidates = [...region]
        .map((key) => key.split(',').map(Number))
        .filter(([x, y]) => !usedCells.has(x + ',' + y))
        .map(([x, y]) => ({ x, y, d: dist[pathApi.cellIndex(maze, x, y)],
          offRoute: solutionCells.has(x + ',' + y) ? 0 : 1 }))
        .filter((c) => c.d >= 3)
        .sort((p, q) => (q.offRoute - p.offRoute) || (q.d - p.d));
      const pool = candidates.slice(0, Math.max(3, Math.floor(candidates.length / 4)));
      const spot = pool.length ? rng.pick(pool) : { x: maze.start.x + 1, y: maze.start.y };
      usedCells.add(spot.x + ',' + spot.y);
      items.push({ kind: 'key', colorId: maze.doors[i].colorId,
        colorIndex: maze.doors[i].colorIndex, x: spot.x, y: spot.y, taken: false });
    }
    return { items, usedCells };
  }
  // Loot: gems favour dead ends (the risk/reward of a wrong turn), tools are
  // scattered far from the start so detours pay.
  function scatterItems(maze, definition, rng, items, usedCells) {
    const dist = pathApi.distanceField(maze, maze.start, new Set(
      maze.doors.map((d) => d.colorId)));
    const deadEnds = rng.shuffle(deadEndCells(maze))
      .filter((c) => !usedCells.has(c.x + ',' + c.y));
    const farCells = rng.shuffle(maze.cells.slice())
      .filter((c) => !usedCells.has(c.x + ',' + c.y) &&
        dist[pathApi.cellIndex(maze, c.x, c.y)] >= 4);
    function takeCell(preferDeadEnd) {
      const source = preferDeadEnd && deadEnds.length ? deadEnds : farCells;
      while (source.length) {
        const cell = source.pop();
        const key = cell.x + ',' + cell.y;
        if (!usedCells.has(key)) { usedCells.add(key); return cell; }
      }
      return null;
    }
    function scatter(kind, count, preferDeadEnd) {
      for (let i = 0; i < count; i++) {
        const cell = takeCell(preferDeadEnd);
        if (cell) items.push({ kind, x: cell.x, y: cell.y, taken: false });
      }
    }
    scatter('gem', definition.gems, true);
    scatter('torch', definition.torches, false);
    scatter('charge', definition.charges, true);
    scatter('boots', definition.boots, false);
    scatter('heart', definition.hearts, true);
    // Spikes punish greedy detours, never the one honest route: they are
    // kept off the solution path AND off every mandatory key leg (start to
    // each key in door order, then the exit), so damage is always a choice
    // the player made, never a tax on the only way through.
    const mandatoryCells = new Set(maze.solutionCells);
    {
      const held = new Set();
      let pos = maze.start;
      for (const door of maze.doors) {
        const keyItem = items.find((i) => i.kind === 'key' && i.colorId === door.colorId);
        if (!keyItem) continue;
        const leg = pathApi.findPath(maze, pos, keyItem, held) || [];
        leg.forEach((c) => mandatoryCells.add(c.x + ',' + c.y));
        held.add(door.colorId);
        pos = keyItem;
      }
      (pathApi.findPath(maze, pos, maze.exit, held) || [])
        .forEach((c) => mandatoryCells.add(c.x + ',' + c.y));
    }
    let trapsPlaced = 0;
    for (const cell of farCells) {
      if (trapsPlaced >= definition.traps) break;
      const key = cell.x + ',' + cell.y;
      if (usedCells.has(key) || mandatoryCells.has(key)) continue;
      usedCells.add(key);
      items.push({ kind: 'trap', x: cell.x, y: cell.y, taken: false });
      trapsPlaced++;
    }
    return items;
  }
  // Sentries patrol a real corridor route back and forth; the route never
  // crosses a locked door, so a sentry can never strand itself.
  function placeSentries(maze, definition, rng) {
    const sentries = [];
    // Distance from the start counts doors as openable, so sentries also
    // patrol the deeper regions beyond locked doors; their own route below
    // still never crosses a door edge.
    const dist = pathApi.distanceField(maze, maze.start,
      new Set(maze.doors.map((d) => d.colorId)));
    let guard = 0;
    while (sentries.length < definition.sentries && guard++ < 300) {
      const home = rng.pick(maze.cells);
      if (dist[pathApi.cellIndex(maze, home.x, home.y)] < 6) continue;
      if (home.x === maze.exit.x && home.y === maze.exit.y) continue;
      const field = pathApi.distanceField(maze, home, new Set());
      const far = maze.cells.filter((c) => {
        const d = field[pathApi.cellIndex(maze, c.x, c.y)];
        return d >= 5 && d <= 11;
      });
      if (!far.length) continue;
      const target = rng.pick(far);
      const route = pathApi.findPath(maze, home, target, new Set());
      if (!route || route.length < 5) continue;
      sentries.push({ home: { x: home.x, y: home.y }, route,
        routeIndex: rng.nextInt(0, route.length), direction: 1,
        x: home.x, y: home.y, speed: 1.02 + rng.nextFloat() * 0.3 + sentries.length * 0.04,
        waitFor: 0, stunnedFor: 0,
        phase: rng.nextFloat() * Math.PI * 2 });
      const at = route[sentries[sentries.length - 1].routeIndex];
      sentries[sentries.length - 1].x = at.x;
      sentries[sentries.length - 1].y = at.y;
    }
    return sentries;
  }
  function generateMaze(definition) {
    const rng = randomApi.createSeededRandom(definition.seed);
    const maze = { cols: definition.cols, rows: definition.rows,
      start: { x: 0, y: definition.rows - 1 }, exit: { x: 0, y: 0 },
      cells: blankCells(definition.cols, definition.rows), doors: [], doorByEdge: new Map() };
    carvePerfectMaze(maze, rng);
    addLoops(maze, rng, definition.loops);
    // The exit is the farthest cell from the start: the longest honest walk.
    maze.doorByEdge = new Map();
    const dist = pathApi.distanceField(maze, maze.start, new Set());
    let best = -1;
    for (const cell of maze.cells) {
      const d = dist[pathApi.cellIndex(maze, cell.x, cell.y)];
      if (d > best) { best = d; maze.exit = { x: cell.x, y: cell.y }; }
    }
    const solution = pathApi.findPath(maze, maze.start, maze.exit, new Set());
    maze.solutionCells = new Set(solution.map((c) => c.x + ',' + c.y));
    const placed = placeDoorsAndKeys(maze, definition, rng, solution);
    maze.items = scatterItems(maze, definition, rng, placed.items, placed.usedCells);
    maze.sentries = placeSentries(maze, definition, rng);
    maze.solutionLength = solution.length;
    maze.seed = definition.seed;
    return maze;
  }
  const api = { generateMaze, deadEndCells, carveBetween };
  root.EMBER = root.EMBER || {};
  root.EMBER.maze = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
