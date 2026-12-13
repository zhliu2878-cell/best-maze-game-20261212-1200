// Lantern Deep: explore a dark maze, gather ember keys, open the gate.
import { carveMaze, findPath, farthestCells, deadEnds, floodDistances, DIRS } from './maze.js';
import { makeRng, hashSeed } from './rng.js';
import { LanternAudio } from './audio.js';
import { draw, cameraFor, DIFF_BUTTONS, TILE, VIEW_W, VIEW_H } from './render.js';

const canvas = document.getElementById('stage');
const ctx = canvas.getContext('2d');
const audio = new LanternAudio();
const params = new URLSearchParams(location.search);
const shot = params.get('shot');
const baseSeed = hashSeed(params.get('seed') || 'lantern-deep');

const DEPTHS = [
  { name: 'Depth I — The Shallow Dark', cols: 25, rows: 17, wisps: 0, braid: 0.012 },
  { name: 'Depth II — The Winding Dark', cols: 31, rows: 21, wisps: 1, braid: 0.02 },
  { name: 'Depth III — The Lantern Deep', cols: 37, rows: 25, wisps: 2, braid: 0.028 },
];
const DIFFICULTY = {
  calm: { wisps: 2, lamp: 6.4, wispSpeed: 1.7 },
  deep: { wisps: 3, lamp: 5.8, wispSpeed: 2.05 },
  abyss: { wisps: 5, lamp: 4.9, wispSpeed: 2.4 },
};

const game = {
  mode: 'title',
  difficulty: 'deep',
  depth: 0,
  depthName: DEPTHS[0].name,
  grid: [],
  explored: [],
  exploredPct: 0,
  lampRadius: 5.8,
  player: { x: 1, y: 1 },
  facing: { x: 1, y: 0 },
  keys: [],
  embers: [],
  exit: { x: 1, y: 1 },
  wisps: [],
  chalks: new Set(),
  chalkLeft: 6,
  hearts: 3,
  stamina: 1,
  time: 0,
  steps: 0,
  score: 0,
  path: null,
  hover: null,
  mouse: { x: -99, y: -99 },
  particles: [],
  floaters: [],
  message: null,
  banner: null,
  mapOpen: false,
  invulnerable: 0,
};

let held = new Set();
let moveTarget = null;
let stepCooldown = 0;

function say(text, life = 3.2) {
  game.message = { text, life };
}

function burst(x, y, color, count = 18) {
  for (let i = 0; i < count; i++) {
    const angle = Math.random() * Math.PI * 2;
    const speed = 0.6 + Math.random() * 1.8;
    game.particles.push({
      x: x + 0.5, y: y + 0.5,
      vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed - 0.6,
      life: 0.7, maxLife: 0.7, size: 2 + Math.random() * 3, color,
    });
  }
}

function floater(x, y, text, color = '#ffd98a') {
  game.floaters.push({ x: x + 0.5, y, text, color, life: 1.4 });
}

function reveal() {
  const radius = game.lampRadius;
  const cx = Math.round(game.player.x);
  const cy = Math.round(game.player.y);
  const reach = Math.ceil(radius);
  let changed = false;
  for (let y = cy - reach; y <= cy + reach; y++) {
    for (let x = cx - reach; x <= cx + reach; x++) {
      if (y < 0 || x < 0 || y >= game.grid.length || x >= game.grid[0].length) continue;
      const dx = x - game.player.x;
      const dy = y - game.player.y;
      if (Math.sqrt(dx * dx + dy * dy) <= radius && !game.explored[y][x]) {
        game.explored[y][x] = true;
        changed = true;
      }
    }
  }
  if (changed) {
    let seen = 0;
    let floors = 0;
    for (let y = 0; y < game.grid.length; y++) {
      for (let x = 0; x < game.grid[0].length; x++) {
        if (game.grid[y][x] === 0) { floors++; if (game.explored[y][x]) seen++; }
      }
    }
    game.exploredPct = floors ? seen / floors : 0;
  }
}

function buildDepth(depth) {
  const spec = DEPTHS[depth];
  const diff = DIFFICULTY[game.difficulty];
  const seed = baseSeed + depth * 7919 + hashSeed(game.difficulty);
  const rng = makeRng(seed ^ 0x9e3779b9);
  game.depth = depth;
  game.depthName = spec.name;
  game.grid = carveMaze(spec.cols, spec.rows, seed, spec.braid);
  game.explored = game.grid.map((row) => row.map(() => false));
  game.exploredPct = 0;
  game.player = { x: 1, y: 1 };
  game.facing = { x: 1, y: 0 };
  game.lampRadius = diff.lamp;
  game.chalks = new Set();
  game.chalkLeft = 6;
  game.path = null;
  moveTarget = null;
  game.particles = [];
  game.floaters = [];
  const far = farthestCells(game.grid, { x: 1, y: 1 }, 8, 7);
  game.exit = far[0] || { x: spec.cols - 2, y: spec.rows - 2 };
  const keySpots = far.slice(1, 4);
  while (keySpots.length < 3) keySpots.push(far[keySpots.length] || game.exit);
  game.keys = keySpots.map((spot) => ({ x: spot.x, y: spot.y, taken: false }));
  const ends = rng.shuffle(deadEnds(game.grid))
    .filter((c) => Math.abs(c.x - 1) + Math.abs(c.y - 1) > 6);
  game.embers = ends.slice(0, 6 + depth * 2).map((c) => ({ x: c.x, y: c.y, taken: false }));
  const wispCount = diff.wisps + spec.wisps;
  const dist = floodDistances(game.grid, { x: 1, y: 1 });
  const patrol = [];
  for (let y = 1; y < spec.rows - 1; y++) {
    for (let x = 1; x < spec.cols - 1; x++) {
      if (game.grid[y][x] === 0 && dist[y][x] > 14) patrol.push({ x, y });
    }
  }
  game.wisps = rng.shuffle(patrol).slice(0, wispCount).map((spot, i) => ({
    x: spot.x, y: spot.y, tx: spot.x, ty: spot.y,
    speed: diff.wispSpeed * (0.85 + rng.next() * 0.35),
    seed: i * 1.7 + depth, wait: rng.range(0, 1),
  }));
  reveal();
}

function startRun(difficulty) {
  game.difficulty = difficulty;
  game.time = 0;
  game.steps = 0;
  game.score = 0;
  game.hearts = 3;
  game.stamina = 1;
  game.invulnerable = 0;
  game.mapOpen = false;
  buildDepth(0);
  game.mode = 'play';
  game.banner = { title: DEPTHS[0].name, sub: 'Find 3 ember keys, then the gate.', life: 2.6 };
  say('Your lamp fills the map as you walk.', 4);
}

function nextDepth() {
  if (game.depth >= DEPTHS.length - 1) {
    game.score += game.hearts * 250 + Math.max(0, 900 - Math.floor(game.time)) * 2;
    game.mode = 'win';
    audio.win();
    return;
  }
  const bonus = 400 + game.hearts * 100;
  game.score += bonus;
  buildDepth(game.depth + 1);
  game.banner = {
    title: game.depthName,
    sub: `Depth cleared (+${bonus}). The dark gets ideas.`,
    life: 2.8,
  };
  audio.level();
}

function cellOf(entity) {
  return { x: Math.round(entity.x), y: Math.round(entity.y) };
}

function onArrive(cell) {
  game.steps++;
  audio.step();
  reveal();
  for (const key of game.keys) {
    if (!key.taken && key.x === cell.x && key.y === cell.y) {
      key.taken = true;
      const heldCount = game.keys.filter((k) => k.taken).length;
      game.score += 300;
      burst(cell.x, cell.y, '#ffb347', 26);
      floater(cell.x, cell.y, 'EMBER KEY ' + heldCount + ' / 3');
      audio.key();
      if (heldCount === game.keys.length) {
        say('The gate grinds open. Follow the green arrow!', 4.5);
        audio.gate();
      } else {
        say('An ember key, warm as a coal. ' + (game.keys.length - heldCount) + ' to go.');
      }
    }
  }
  for (const ember of game.embers) {
    if (!ember.taken && ember.x === cell.x && ember.y === cell.y) {
      ember.taken = true;
      game.score += 60;
      game.chalkLeft = Math.min(9, game.chalkLeft + 1);
      burst(cell.x, cell.y, '#ff7847', 14);
      floater(cell.x, cell.y, '+60 · chalk restored', '#ffb59a');
      audio.ember();
    }
  }
  if (cell.x === game.exit.x && cell.y === game.exit.y) {
    if (game.keys.every((k) => k.taken)) {
      burst(cell.x, cell.y, '#8fffc8', 34);
      nextDepth();
    } else {
      say('The gate is chained. It wants ' + game.keys.length + ' ember keys.', 3.6);
      audio.bump();
    }
  }
}

function tryStep(dir) {
  const cell = cellOf(game.player);
  const nx = cell.x + dir.x;
  const ny = cell.y + dir.y;
  game.facing = { x: dir.x, y: dir.y };
  if (game.grid[ny]?.[nx] !== 0) {
    if (stepCooldown <= 0) { audio.bump(); stepCooldown = 0.25; }
    return false;
  }
  moveTarget = { x: nx, y: ny };
  return true;
}

function updatePlayer(dt) {
  const dashing = (held.has('shift')) && game.stamina > 0.05;
  const speed = dashing ? 8.2 : 4.6;
  if (dashing && moveTarget) {
    game.stamina = Math.max(0, game.stamina - dt * 0.55);
    if (Math.random() < 0.5) {
      game.particles.push({
        x: game.player.x + 0.5, y: game.player.y + 0.5,
        vx: -game.facing.x, vy: -game.facing.y,
        life: 0.35, maxLife: 0.35, size: 3, color: '#7fd4ff',
      });
    }
  } else {
    game.stamina = Math.min(1, game.stamina + dt * 0.22);
  }
  if (!moveTarget) {
    let dir = null;
    if (held.has('left')) dir = DIRS[1];
    else if (held.has('right')) dir = DIRS[0];
    else if (held.has('up')) dir = DIRS[3];
    else if (held.has('down')) dir = DIRS[2];
    if (dir) {
      game.path = null;
      tryStep(dir);
    } else if (game.path && game.path.length > 1) {
      const next = game.path[1];
      const cell = cellOf(game.player);
      if (tryStep({ x: next.x - cell.x, y: next.y - cell.y })) game.path = game.path.slice(1);
      else game.path = null;
    }
  }
  if (moveTarget) {
    const dx = moveTarget.x - game.player.x;
    const dy = moveTarget.y - game.player.y;
    const dist = Math.hypot(dx, dy);
    const travel = speed * dt;
    if (dist <= travel) {
      game.player.x = moveTarget.x;
      game.player.y = moveTarget.y;
      const arrived = moveTarget;
      moveTarget = null;
      onArrive(arrived);
    } else {
      game.player.x += (dx / dist) * travel;
      game.player.y += (dy / dist) * travel;
      reveal();
    }
  }
}

function updateWisps(dt) {
  for (const wisp of game.wisps) {
    if (wisp.wait > 0) { wisp.wait -= dt; continue; }
    const dx = wisp.tx - wisp.x;
    const dy = wisp.ty - wisp.y;
    const dist = Math.hypot(dx, dy);
    if (dist < 0.05) {
      const cell = cellOf(wisp);
      const options = DIRS
        .map((d) => ({ x: cell.x + d.x, y: cell.y + d.y }))
        .filter((c) => game.grid[c.y]?.[c.x] === 0);
      // Wisps drift toward the keeper when they can smell the lamp.
      const toPlayer = Math.hypot(game.player.x - cell.x, game.player.y - cell.y);
      let choice = options[Math.floor(Math.random() * options.length)];
      if (toPlayer < 7 && Math.random() < 0.72) {
        const route = findPath(game.grid, cell, cellOf(game.player));
        if (route && route.length > 1) choice = route[1];
      }
      if (choice) { wisp.tx = choice.x; wisp.ty = choice.y; }
      wisp.wait = Math.random() < 0.18 ? 0.5 : 0;
    } else {
      const travel = Math.min(dist, wisp.speed * dt);
      wisp.x += (dx / dist) * travel;
      wisp.y += (dy / dist) * travel;
    }
    const gap = Math.hypot(wisp.x - game.player.x, wisp.y - game.player.y);
    if (gap < 0.62 && game.invulnerable <= 0) {
      game.invulnerable = 1.6;
      game.hearts--;
      game.time += 8;
      game.path = null;
      burst(Math.round(game.player.x), Math.round(game.player.y), '#7fd4ff', 24);
      floater(Math.round(game.player.x), Math.round(game.player.y), 'WISP! +8s', '#aee6ff');
      audio.wisp();
      if (game.hearts <= 0) {
        say('The lamp gutters out… and relights at the depth\'s mouth.', 4.5);
        game.hearts = 3;
        game.score = Math.max(0, game.score - 300);
        game.player = { x: 1, y: 1 };
        moveTarget = null;
        reveal();
      } else {
        say('A wisp brushes the lamp. ' + game.hearts + ' hearts left.', 3.4);
      }
    }
  }
}

function update(dt) {
  stepCooldown = Math.max(0, stepCooldown - dt);
  if (game.message) {
    game.message.life -= dt;
    if (game.message.life <= 0) game.message = null;
  }
  if (game.banner) {
    game.banner.life -= dt;
    if (game.banner.life <= 0) game.banner = null;
  }
  for (const p of game.particles) {
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vy += 1.6 * dt;
    p.life -= dt;
  }
  game.particles = game.particles.filter((p) => p.life > 0);
  for (const f of game.floaters) { f.y -= dt * 0.8; f.life -= dt; }
  game.floaters = game.floaters.filter((f) => f.life > 0);
  if (game.mode !== 'play' || game.mapOpen) return;
  game.time += dt;
  game.invulnerable = Math.max(0, game.invulnerable - dt);
  updatePlayer(dt);
  if (game.mode === 'play') updateWisps(dt);
}

const KEYMAP = {
  arrowleft: 'left', a: 'left',
  arrowright: 'right', d: 'right',
  arrowup: 'up', w: 'up',
  arrowdown: 'down', s: 'down',
  shift: 'shift',
};

window.addEventListener('keydown', (event) => {
  const key = event.key.toLowerCase();
  audio.wake();
  if (KEYMAP[key]) { held.add(KEYMAP[key]); event.preventDefault(); }
  if (game.mode === 'title') {
    if (key === '1') startRun('calm');
    if (key === '2' || key === 'enter') startRun('deep');
    if (key === '3') startRun('abyss');
    return;
  }
  if (game.mode === 'win' && (key === 'enter' || key === ' ')) {
    game.mode = 'title';
    buildDepth(0);
    return;
  }
  if (key === 'p' && (game.mode === 'play' || game.mode === 'pause')) {
    game.mode = game.mode === 'play' ? 'pause' : 'play';
  }
  if (key === 'm' && game.mode === 'play') game.mapOpen = !game.mapOpen;
  if (key === 'r' && game.mode === 'play') {
    buildDepth(game.depth);
    say('Back to the mouth of ' + game.depthName + '.', 3);
  }
  if (key === ' ' && game.mode === 'play') {
    event.preventDefault();
    dropChalk();
  }
});

window.addEventListener('keyup', (event) => {
  const key = event.key.toLowerCase();
  if (KEYMAP[key]) held.delete(KEYMAP[key]);
});

function dropChalk() {
  const cell = cellOf(game.player);
  const id = cell.x + ',' + cell.y;
  if (game.chalks.has(id)) {
    game.chalks.delete(id);
    game.chalkLeft++;
    say('Chalk wiped away.', 1.6);
  } else if (game.chalkLeft > 0) {
    game.chalks.add(id);
    game.chalkLeft--;
    audio.chalk();
    say('Marked. Wrong turns remember themselves.', 2);
  } else {
    say('No chalk left — embers restore it.', 2.4);
  }
}

function canvasPoint(event) {
  const rect = canvas.getBoundingClientRect();
  return {
    x: (event.clientX - rect.left) * (canvas.width / rect.width),
    y: (event.clientY - rect.top) * (canvas.height / rect.height),
  };
}

canvas.addEventListener('mousemove', (event) => {
  game.mouse = canvasPoint(event);
  if (game.mode === 'play' && game.mouse.x < VIEW_W) {
    const cam = cameraFor(game);
    const gx = Math.floor((game.mouse.x + cam.x) / TILE);
    const gy = Math.floor((game.mouse.y + cam.y) / TILE);
    game.hover = game.grid[gy]?.[gx] === 0 && game.explored[gy][gx] ? { x: gx, y: gy } : null;
  } else {
    game.hover = null;
  }
});

canvas.addEventListener('click', (event) => {
  audio.wake();
  const point = canvasPoint(event);
  if (game.mode === 'title') {
    const button = DIFF_BUTTONS.find((b) => point.x >= b.x && point.x <= b.x + b.w
      && point.y >= b.y && point.y <= b.y + b.h);
    if (button) startRun(button.id);
    return;
  }
  if (game.mode === 'win') {
    game.mode = 'title';
    buildDepth(0);
    return;
  }
  if (game.mode !== 'play' || point.x >= VIEW_W) return;
  const cam = cameraFor(game);
  const gx = Math.floor((point.x + cam.x) / TILE);
  const gy = Math.floor((point.y + cam.y) / TILE);
  if (game.grid[gy]?.[gx] !== 0) return;
  if (!game.explored[gy][gx]) {
    say('That corridor is still dark. Walk closer first.', 2.6);
    return;
  }
  const route = findPath(game.grid, cellOf(game.player), { x: gx, y: gy });
  if (route && route.length > 1) {
    game.path = route;
    say('Following the lamplight thread…', 1.8);
  }
});

canvas.addEventListener('contextmenu', (event) => {
  event.preventDefault();
  if (game.mode === 'play') dropChalk();
});

// Deterministic poses for the hand-in screenshots: real game, staged moment.
function stageShot(kind) {
  startRun('deep');
  if (kind === 'start') {
    game.mode = 'title';
    buildDepth(1);
    game.explored = game.grid.map((row) => row.map(() => true));
    game.exploredPct = 1;
    game.player = { x: 9, y: 9 };
    if (game.grid[9][9] === 1) game.player = { x: 1, y: 1 };
    game.banner = null;
    game.message = null;
    return;
  }
  buildDepth(1);
  game.mode = 'play';
  game.banner = null;
  // Walk the true route toward the second key, revealing as the lamp would.
  const target = game.keys[1];
  const route = findPath(game.grid, { x: 1, y: 1 }, target) || [];
  const stopAt = Math.max(6, Math.floor(route.length * 0.72));
  game.lampRadius = 3.6;
  for (const cell of route.slice(0, stopAt)) {
    game.player = { x: cell.x, y: cell.y };
    reveal();
  }
  game.lampRadius = DIFFICULTY.deep.lamp;
  reveal();
  game.keys[0].taken = true;
  game.time = 96;
  game.steps = stopAt + 14;
  game.score = 420;
  game.hearts = 3;
  game.chalkLeft = 4;
  const chalkCell = route[Math.floor(route.length * 0.4)];
  if (chalkCell) game.chalks.add(chalkCell.x + ',' + chalkCell.y);
  game.path = route.slice(stopAt - 1, stopAt + 7);
  say('An ember key, warm as a coal. 2 to go.', 99);
  if (kind === 'map') {
    // Reveal a believable swathe more, then open the big map.
    const extra = findPath(game.grid, cellOf(game.player), game.keys[2]) || [];
    game.lampRadius = 3.6;
    for (const cell of extra.slice(0, Math.floor(extra.length * 0.55))) {
      game.player = { x: cell.x, y: cell.y };
      reveal();
    }
    game.lampRadius = DIFFICULTY.deep.lamp;
    reveal();
    game.keys[1].taken = true;
    game.time = 171;
    game.steps = stopAt + 61;
    game.score = 780;
    game.mapOpen = true;
    game.message = null;
  }
  if (kind === 'end') {
    game.depth = 2;
    game.mode = 'win';
    game.time = 412;
    game.steps = 486;
    game.score = 2840;
    game.hearts = 2;
    game.exploredPct = 0.87;
    game.message = null;
  }
}

buildDepth(0);
if (shot) stageShot(shot);

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  if (!shot) update(dt);
  else {
    for (const p of game.particles) p.life -= dt;
  }
  draw(ctx, game, now / 1000);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
