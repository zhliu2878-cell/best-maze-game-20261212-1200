// Maze carving and pathfinding. The grid holds 1 for stone, 0 for floor.
import { makeRng } from './rng.js';

export const DIRS = [
  { x: 1, y: 0, name: 'east' },
  { x: -1, y: 0, name: 'west' },
  { x: 0, y: 1, name: 'south' },
  { x: 0, y: -1, name: 'north' },
];

export function carveMaze(cols, rows, seed, braid) {
  const rng = makeRng(seed);
  const grid = Array.from({ length: rows }, () => new Array(cols).fill(1));
  const stack = [{ x: 1, y: 1 }];
  grid[1][1] = 0;
  while (stack.length) {
    const cell = stack[stack.length - 1];
    const options = DIRS
      .map((d) => ({ x: cell.x + d.x * 2, y: cell.y + d.y * 2, dx: d.x, dy: d.y }))
      .filter((c) => c.x > 0 && c.y > 0 && c.x < cols - 1 && c.y < rows - 1 && grid[c.y][c.x] === 1);
    if (!options.length) { stack.pop(); continue; }
    const step = rng.pick(options);
    grid[cell.y + step.dy][cell.x + step.dx] = 0;
    grid[step.y][step.x] = 0;
    stack.push({ x: step.x, y: step.y });
  }
  // Braiding knocks out a few walls so the deep has loops, not one answer.
  let knocked = 0;
  const wanted = Math.floor(cols * rows * braid);
  for (let tries = 0; tries < wanted * 30 && knocked < wanted; tries++) {
    const x = 1 + rng.int(cols - 2);
    const y = 1 + rng.int(rows - 2);
    if (grid[y][x] === 0) continue;
    const horizontal = grid[y][x - 1] === 0 && grid[y][x + 1] === 0;
    const vertical = grid[y - 1][x] === 0 && grid[y + 1][x] === 0;
    if (horizontal !== vertical) { grid[y][x] = 0; knocked++; }
  }
  return grid;
}

export function floodDistances(grid, start) {
  const rows = grid.length;
  const cols = grid[0].length;
  const dist = Array.from({ length: rows }, () => new Array(cols).fill(-1));
  const queue = [start];
  dist[start.y][start.x] = 0;
  for (let head = 0; head < queue.length; head++) {
    const cell = queue[head];
    for (const d of DIRS) {
      const x = cell.x + d.x;
      const y = cell.y + d.y;
      if (x < 0 || y < 0 || x >= cols || y >= rows) continue;
      if (grid[y][x] === 1 || dist[y][x] !== -1) continue;
      dist[y][x] = dist[cell.y][cell.x] + 1;
      queue.push({ x, y });
    }
  }
  return dist;
}

export function findPath(grid, start, goal) {
  const rows = grid.length;
  const cols = grid[0].length;
  const cameFrom = new Map();
  const seen = new Set([start.x + ',' + start.y]);
  const queue = [start];
  for (let head = 0; head < queue.length; head++) {
    const cell = queue[head];
    if (cell.x === goal.x && cell.y === goal.y) {
      const path = [cell];
      let key = cell.x + ',' + cell.y;
      while (cameFrom.has(key)) {
        const prev = cameFrom.get(key);
        path.push(prev);
        key = prev.x + ',' + prev.y;
      }
      return path.reverse();
    }
    for (const d of DIRS) {
      const x = cell.x + d.x;
      const y = cell.y + d.y;
      const key = x + ',' + y;
      if (x < 0 || y < 0 || x >= cols || y >= rows) continue;
      if (grid[y][x] === 1 || seen.has(key)) continue;
      seen.add(key);
      cameFrom.set(key, cell);
      queue.push({ x, y });
    }
  }
  return null;
}

export function farthestCells(grid, from, count, minGap) {
  const dist = floodDistances(grid, from);
  const floors = [];
  for (let y = 0; y < grid.length; y++) {
    for (let x = 0; x < grid[0].length; x++) {
      if (grid[y][x] === 0 && dist[y][x] > 0) floors.push({ x, y, d: dist[y][x] });
    }
  }
  floors.sort((a, b) => b.d - a.d);
  const chosen = [];
  for (const cell of floors) {
    if (chosen.every((c) => Math.abs(c.x - cell.x) + Math.abs(c.y - cell.y) >= minGap)) {
      chosen.push(cell);
      if (chosen.length >= count) break;
    }
  }
  return chosen;
}

export function deadEnds(grid) {
  const ends = [];
  for (let y = 1; y < grid.length - 1; y++) {
    for (let x = 1; x < grid[0].length - 1; x++) {
      if (grid[y][x] !== 0) continue;
      const open = DIRS.filter((d) => grid[y + d.y][x + d.x] === 0).length;
      if (open === 1) ends.push({ x, y });
    }
  }
  return ends;
}
