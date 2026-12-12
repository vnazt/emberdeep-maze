'use strict';
/* pathfinding.js — breadth-first routes through the maze, honouring locked doors. */
(function (root) {
  const DIRECTIONS = [
    { name: 'north', dx: 0, dy: -1, wall: 1, opposite: 4 },
    { name: 'east', dx: 1, dy: 0, wall: 2, opposite: 8 },
    { name: 'south', dx: 0, dy: 1, wall: 4, opposite: 1 },
    { name: 'west', dx: -1, dy: 0, wall: 8, opposite: 2 },
  ];
  function cellIndex(maze, x, y) { return y * maze.cols + x; }
  function edgeKey(ax, ay, bx, by) {
    const a = ax + ',' + ay, b = bx + ',' + by;
    return a < b ? a + '>' + b : b + '>' + a;
  }
  function doorBetween(maze, ax, ay, bx, by) {
    return maze.doorByEdge.get(edgeKey(ax, ay, bx, by)) || null;
  }
  // A step is legal when no wall blocks it and any door on the edge is open,
  // or the walker carries that door's key colour.
  function canStep(maze, x, y, dir, heldKeyColors) {
    const nx = x + dir.dx, ny = y + dir.dy;
    if (nx < 0 || ny < 0 || nx >= maze.cols || ny >= maze.rows) return false;
    if (maze.cells[cellIndex(maze, x, y)].walls & dir.wall) return false;
    const door = doorBetween(maze, x, y, nx, ny);
    if (door && !door.open && !(heldKeyColors && heldKeyColors.has(door.colorId))) return false;
    return true;
  }
  function openNeighbours(maze, x, y, heldKeyColors) {
    const out = [];
    for (const dir of DIRECTIONS) {
      if (canStep(maze, x, y, dir, heldKeyColors)) out.push({ x: x + dir.dx, y: y + dir.dy, dir });
    }
    return out;
  }
  // Shortest route as a list of cells (start excluded, goal included), or null.
  function findPath(maze, start, goal, heldKeyColors) {
    if (start.x === goal.x && start.y === goal.y) return [];
    const cameFrom = new Map();
    const seen = new Set([start.x + ',' + start.y]);
    const queue = [{ x: start.x, y: start.y }];
    while (queue.length) {
      const cur = queue.shift();
      for (const next of openNeighbours(maze, cur.x, cur.y, heldKeyColors)) {
        const key = next.x + ',' + next.y;
        if (seen.has(key)) continue;
        seen.add(key);
        cameFrom.set(key, cur);
        if (next.x === goal.x && next.y === goal.y) {
          const path = [];
          let node = next;
          while (!(node.x === start.x && node.y === start.y)) {
            path.unshift({ x: node.x, y: node.y });
            node = cameFrom.get(node.x + ',' + node.y);
          }
          return path;
        }
        queue.push(next);
      }
    }
    return null;
  }
  // Every cell reachable from a start cell — used for key placement and solvers.
  function reachableCells(maze, start, heldKeyColors) {
    const seen = new Set([start.x + ',' + start.y]);
    const queue = [{ x: start.x, y: start.y }];
    while (queue.length) {
      const cur = queue.shift();
      for (const next of openNeighbours(maze, cur.x, cur.y, heldKeyColors)) {
        const key = next.x + ',' + next.y;
        if (!seen.has(key)) { seen.add(key); queue.push(next); }
      }
    }
    return seen;
  }
  // Distance (in steps) from one cell to everywhere reachable; -1 = unreachable.
  function distanceField(maze, start, heldKeyColors) {
    const dist = new Array(maze.cols * maze.rows).fill(-1);
    dist[cellIndex(maze, start.x, start.y)] = 0;
    const queue = [{ x: start.x, y: start.y }];
    while (queue.length) {
      const cur = queue.shift();
      const d = dist[cellIndex(maze, cur.x, cur.y)];
      for (const next of openNeighbours(maze, cur.x, cur.y, heldKeyColors)) {
        const idx = cellIndex(maze, next.x, next.y);
        if (dist[idx] === -1) { dist[idx] = d + 1; queue.push(next); }
      }
    }
    return dist;
  }
  const api = { DIRECTIONS, cellIndex, edgeKey, doorBetween, canStep,
    openNeighbours, findPath, reachableCells, distanceField };
  root.EMBER = root.EMBER || {};
  root.EMBER.path = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
