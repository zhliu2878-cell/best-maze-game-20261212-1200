// All drawing lives here: stone, lantern light, the filling map and panels.
export const VIEW_W = 920;
export const VIEW_H = 800;
export const TILE = 46;
export const DIFF_BUTTONS = [
  { id: 'calm', label: 'Calm  ·  2 wisps', x: 440, y: 520, w: 400, h: 52 },
  { id: 'deep', label: 'Deep  ·  3 wisps', x: 440, y: 586, w: 400, h: 52 },
  { id: 'abyss', label: 'Abyss  ·  5 wisps, dimmer lamp', x: 440, y: 652, w: 400, h: 52 },
];

const INK = '#e8e3d3';
const DIM = '#9aa3b8';
const EMBER = '#ffb347';
const FLAME = '#ff7847';

function cellHash(x, y) {
  let h = (x * 374761393 + y * 668265263) ^ 0x5bf03635;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

export function formatTime(seconds) {
  const total = Math.max(0, Math.floor(seconds));
  return Math.floor(total / 60) + ':' + String(total % 60).padStart(2, '0');
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function drawWall(ctx, sx, sy, gx, gy, light) {
  const shade = 0.45 + light * 0.75;
  const base = [Math.floor(58 * shade + 16), Math.floor(74 * shade + 20), Math.floor(112 * shade + 30)];
  ctx.fillStyle = `rgb(${base[0]},${base[1]},${base[2]})`;
  ctx.fillRect(sx, sy, TILE, TILE);
  ctx.fillStyle = `rgba(190,205,235,${0.10 + light * 0.16})`;
  ctx.fillRect(sx, sy, TILE, 5);
  ctx.fillRect(sx, sy, 5, TILE);
  ctx.fillStyle = 'rgba(0,0,0,.38)';
  ctx.fillRect(sx, sy + TILE - 6, TILE, 6);
  ctx.fillRect(sx + TILE - 6, sy, 6, TILE);
  const h = cellHash(gx, gy);
  ctx.strokeStyle = `rgba(10,14,24,${0.25 + light * 0.3})`;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(sx + 6 + h * 20, sy + TILE / 2);
  ctx.lineTo(sx + TILE - 8, sy + TILE / 2 + (h - 0.5) * 8);
  ctx.stroke();
  if (h > 0.72) {
    ctx.fillStyle = `rgba(120,200,170,${0.12 + light * 0.25})`;
    ctx.beginPath();
    ctx.arc(sx + 10 + h * 24, sy + 12 + h * 18, 4 + h * 4, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawFloor(ctx, sx, sy, gx, gy, light) {
  const even = (gx + gy) % 2 === 0;
  const v = even ? 1 : 0.82;
  const shade = (0.42 + light * 0.78) * v;
  ctx.fillStyle = `rgb(${Math.floor(96 * shade + 18)},${Math.floor(78 * shade + 14)},${Math.floor(58 * shade + 12)})`;
  ctx.fillRect(sx, sy, TILE, TILE);
  ctx.strokeStyle = 'rgba(0,0,0,.28)';
  ctx.lineWidth = 1;
  ctx.strokeRect(sx + 0.5, sy + 0.5, TILE - 1, TILE - 1);
  const h = cellHash(gx * 3, gy * 7);
  if (h > 0.8) {
    ctx.fillStyle = `rgba(255,200,130,${light * 0.16})`;
    ctx.beginPath();
    ctx.arc(sx + 8 + h * 28, sy + 10 + h * 24, 2.2, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawKey(ctx, cx, cy, t, scale = 1) {
  const bob = Math.sin(t * 3 + cx * 0.05) * 3;
  ctx.save();
  ctx.translate(cx, cy + bob);
  ctx.scale(scale, scale);
  ctx.shadowColor = EMBER;
  ctx.shadowBlur = 18;
  ctx.strokeStyle = EMBER;
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.arc(-8, 0, 8, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(17, 0);
  ctx.moveTo(11, 0);
  ctx.lineTo(11, 8);
  ctx.moveTo(17, 0);
  ctx.lineTo(17, 10);
  ctx.stroke();
  ctx.fillStyle = '#fff3d6';
  ctx.beginPath();
  ctx.arc(-8, 0, 3, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawGate(ctx, sx, sy, open, t) {
  ctx.save();
  ctx.translate(sx + TILE / 2, sy + TILE / 2);
  const glow = ctx.createRadialGradient(0, 0, 2, 0, 0, 40);
  glow.addColorStop(0, open ? 'rgba(140,255,200,.75)' : 'rgba(255,120,70,.5)');
  glow.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(-40, -40, 80, 80);
  ctx.strokeStyle = open ? '#8fffc8' : '#c96a4a';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(-16, 20);
  ctx.lineTo(-16, -8);
  ctx.quadraticCurveTo(0, -26, 16, -8);
  ctx.lineTo(16, 20);
  ctx.stroke();
  ctx.lineWidth = 3;
  for (const bx of [-8, 0, 8]) {
    ctx.beginPath();
    ctx.moveTo(bx, open ? 20 - Math.sin(t * 2 + bx) * 2 : -14);
    ctx.lineTo(bx, 20);
    ctx.stroke();
  }
  ctx.fillStyle = open ? '#d8ffe9' : EMBER;
  ctx.beginPath();
  ctx.arc(0, -2, open ? 5 + Math.sin(t * 4) * 1.2 : 4, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawKeeper(ctx, cx, cy, facing, t, invulnerable) {
  ctx.save();
  ctx.translate(cx, cy);
  if (invulnerable && Math.floor(t * 10) % 2 === 0) ctx.globalAlpha = 0.45;
  ctx.fillStyle = 'rgba(0,0,0,.4)';
  ctx.beginPath();
  ctx.ellipse(0, 17, 14, 5, 0, 0, Math.PI * 2);
  ctx.fill();
  const sway = Math.sin(t * 7) * 1.6;
  ctx.fillStyle = '#2e6f6a';
  ctx.beginPath();
  ctx.moveTo(-12, 18);
  ctx.quadraticCurveTo(-14, -8, 0, -13);
  ctx.quadraticCurveTo(14, -8, 12, 18);
  ctx.quadraticCurveTo(0, 13 + sway, -12, 18);
  ctx.fill();
  ctx.fillStyle = '#f2c99a';
  ctx.beginPath();
  ctx.arc(0, -13, 9, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#274b73';
  ctx.beginPath();
  ctx.moveTo(-11, -16);
  ctx.quadraticCurveTo(0, -30, 11, -16);
  ctx.quadraticCurveTo(0, -20, -11, -16);
  ctx.fill();
  ctx.fillStyle = '#16202e';
  ctx.beginPath();
  ctx.arc(facing.x * 3 - 3, -13 + facing.y * 2, 1.6, 0, Math.PI * 2);
  ctx.arc(facing.x * 3 + 3, -13 + facing.y * 2, 1.6, 0, Math.PI * 2);
  ctx.fill();
  const lx = facing.x * 16 + 10;
  const ly = 6 + Math.sin(t * 5) * 2;
  ctx.strokeStyle = '#8a6a3b';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(8, 2);
  ctx.lineTo(lx, ly - 8);
  ctx.stroke();
  ctx.shadowColor = EMBER;
  ctx.shadowBlur = 22;
  ctx.fillStyle = '#ffd98a';
  roundRect(ctx, lx - 6, ly - 8, 12, 16, 4);
  ctx.fill();
  ctx.shadowBlur = 0;
  ctx.strokeStyle = '#6b4d22';
  ctx.lineWidth = 2;
  roundRect(ctx, lx - 6, ly - 8, 12, 16, 4);
  ctx.stroke();
  ctx.restore();
}

function drawWisp(ctx, cx, cy, t, seed) {
  ctx.save();
  ctx.translate(cx, cy + Math.sin(t * 4 + seed) * 4);
  ctx.shadowColor = '#7fd4ff';
  ctx.shadowBlur = 20;
  const body = ctx.createRadialGradient(0, -4, 2, 0, 0, 20);
  body.addColorStop(0, 'rgba(230,250,255,.95)');
  body.addColorStop(0.55, 'rgba(110,200,255,.75)');
  body.addColorStop(1, 'rgba(60,120,255,0)');
  ctx.fillStyle = body;
  ctx.beginPath();
  ctx.moveTo(0, -20);
  ctx.quadraticCurveTo(15, -6, 11, 10);
  ctx.quadraticCurveTo(6, 4, 3, 16);
  ctx.quadraticCurveTo(0, 6, -4, 16);
  ctx.quadraticCurveTo(-7, 4, -11, 10);
  ctx.quadraticCurveTo(-15, -6, 0, -20);
  ctx.fill();
  ctx.shadowBlur = 0;
  ctx.fillStyle = '#0b2440';
  ctx.beginPath();
  ctx.arc(-4.5, -3, 2.2, 0, Math.PI * 2);
  ctx.arc(4.5, -3, 2.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

export function cameraFor(game) {
  const worldW = game.grid[0].length * TILE;
  const worldH = game.grid.length * TILE;
  const px = (game.player.x + 0.5) * TILE;
  const py = (game.player.y + 0.5) * TILE;
  return {
    x: Math.max(0, Math.min(Math.max(0, worldW - VIEW_W), px - VIEW_W / 2)),
    y: Math.max(0, Math.min(Math.max(0, worldH - VIEW_H), py - VIEW_H / 2)),
  };
}

function drawWorld(ctx, game, t) {
  const cam = cameraFor(game);
  ctx.fillStyle = '#05080f';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  const x0 = Math.max(0, Math.floor(cam.x / TILE));
  const y0 = Math.max(0, Math.floor(cam.y / TILE));
  const x1 = Math.min(game.grid[0].length - 1, x0 + Math.ceil(VIEW_W / TILE) + 1);
  const y1 = Math.min(game.grid.length - 1, y0 + Math.ceil(VIEW_H / TILE) + 1);
  for (let y = y0; y <= y1; y++) {
    for (let x = x0; x <= x1; x++) {
      const sx = x * TILE - cam.x;
      const sy = y * TILE - cam.y;
      const seen = game.explored[y][x];
      if (!seen && game.mode !== 'title') {
        ctx.fillStyle = '#070b14';
        ctx.fillRect(sx, sy, TILE, TILE);
        if (cellHash(x, y) > 0.93) {
          ctx.fillStyle = 'rgba(160,180,220,.25)';
          ctx.fillRect(sx + 12 + cellHash(y, x) * 20, sy + 10 + cellHash(x, y) * 22, 2, 2);
        }
        continue;
      }
      const dx = x - game.player.x;
      const dy = y - game.player.y;
      const dist = Math.sqrt(dx * dx + dy * dy);
      const light = game.mode === 'title' ? 0.55
        : Math.max(0.3, Math.min(1, 1.3 - dist / game.lampRadius));
      if (game.grid[y][x] === 1) drawWall(ctx, sx, sy, x, y, light);
      else drawFloor(ctx, sx, sy, x, y, light);
    }
  }
  // Chalk marks the keeper left behind.
  ctx.strokeStyle = 'rgba(240,240,225,.85)';
  ctx.lineWidth = 3;
  ctx.lineCap = 'round';
  for (const key of game.chalks) {
    const [x, y] = key.split(',').map(Number);
    if (!game.explored[y]?.[x]) continue;
    const sx = x * TILE - cam.x + TILE / 2;
    const sy = y * TILE - cam.y + TILE / 2;
    ctx.beginPath();
    ctx.moveTo(sx - 8, sy - 8); ctx.lineTo(sx + 8, sy + 8);
    ctx.moveTo(sx + 8, sy - 8); ctx.lineTo(sx - 8, sy + 8);
    ctx.stroke();
  }
  // The clicked route, dotted like a thread of lamplight.
  if (game.path && game.path.length > 1) {
    ctx.fillStyle = 'rgba(255,200,110,.8)';
    for (const cell of game.path.slice(1)) {
      ctx.beginPath();
      ctx.arc((cell.x + 0.5) * TILE - cam.x, (cell.y + 0.5) * TILE - cam.y, 4, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  if (game.hover && game.mode === 'play') {
    ctx.strokeStyle = 'rgba(255,220,150,.75)';
    ctx.lineWidth = 2;
    ctx.strokeRect(game.hover.x * TILE - cam.x + 3, game.hover.y * TILE - cam.y + 3, TILE - 6, TILE - 6);
  }
  for (const ember of game.embers) {
    if (ember.taken || !game.explored[ember.y][ember.x]) continue;
    const cx = (ember.x + 0.5) * TILE - cam.x;
    const cy = (ember.y + 0.5) * TILE - cam.y + Math.sin(t * 4 + ember.x) * 3;
    ctx.save();
    ctx.shadowColor = FLAME;
    ctx.shadowBlur = 16;
    ctx.fillStyle = FLAME;
    ctx.beginPath();
    ctx.moveTo(cx, cy - 11);
    ctx.quadraticCurveTo(cx + 8, cy + 2, cx, cy + 10);
    ctx.quadraticCurveTo(cx - 8, cy + 2, cx, cy - 11);
    ctx.fill();
    ctx.fillStyle = '#ffe9b0';
    ctx.beginPath();
    ctx.arc(cx, cy + 3, 3.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
  for (const key of game.keys) {
    if (key.taken || !game.explored[key.y][key.x]) continue;
    drawKey(ctx, (key.x + 0.5) * TILE - cam.x, (key.y + 0.5) * TILE - cam.y, t);
  }
  if (game.explored[game.exit.y][game.exit.x] || game.mode === 'title') {
    drawGate(ctx, game.exit.x * TILE - cam.x, game.exit.y * TILE - cam.y,
      game.keys.every((k) => k.taken), t);
  }
  for (const wisp of game.wisps) {
    const cellX = Math.round(wisp.x);
    const cellY = Math.round(wisp.y);
    if (!game.explored[cellY]?.[cellX] && game.mode !== 'title') continue;
    drawWisp(ctx, (wisp.x + 0.5) * TILE - cam.x, (wisp.y + 0.5) * TILE - cam.y, t, wisp.seed);
  }
  for (const p of game.particles) {
    ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.arc(p.x * TILE - cam.x, p.y * TILE - cam.y, p.size, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  const pcx = (game.player.x + 0.5) * TILE - cam.x;
  const pcy = (game.player.y + 0.5) * TILE - cam.y;
  const lamp = ctx.createRadialGradient(pcx, pcy, 30, pcx, pcy, game.lampRadius * TILE);
  lamp.addColorStop(0, 'rgba(255,190,90,.20)');
  lamp.addColorStop(0.6, 'rgba(255,160,60,.07)');
  lamp.addColorStop(1, 'rgba(0,0,0,.42)');
  ctx.fillStyle = lamp;
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  drawKeeper(ctx, pcx, pcy, game.facing, t, game.invulnerable > 0);
  // A small arrow at the lamp's edge leans toward the gate once keys are held.
  if (game.mode === 'play' && game.keys.some((k) => k.taken)) {
    const angle = Math.atan2(game.exit.y - game.player.y, game.exit.x - game.player.x);
    const ax = pcx + Math.cos(angle) * 74;
    const ay = pcy + Math.sin(angle) * 74;
    ctx.save();
    ctx.translate(ax, ay);
    ctx.rotate(angle);
    ctx.fillStyle = 'rgba(143,255,200,.9)';
    ctx.beginPath();
    ctx.moveTo(10, 0); ctx.lineTo(-6, -6); ctx.lineTo(-6, 6);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }
  for (const f of game.floaters) {
    ctx.globalAlpha = Math.max(0, Math.min(1, f.life));
    ctx.font = 'bold 20px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = f.color;
    ctx.fillText(f.text, f.x * TILE - cam.x, f.y * TILE - cam.y);
  }
  ctx.globalAlpha = 1;
}

export function drawMinimap(ctx, game, x, y, w, h, big = false) {
  const cols = game.grid[0].length;
  const rows = game.grid.length;
  const cw = w / cols;
  const ch = h / rows;
  ctx.fillStyle = 'rgba(8,12,22,.92)';
  roundRect(ctx, x - 8, y - 8, w + 16, h + 16, 10);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,190,110,.45)';
  ctx.lineWidth = 2;
  roundRect(ctx, x - 8, y - 8, w + 16, h + 16, 10);
  ctx.stroke();
  for (let gy = 0; gy < rows; gy++) {
    for (let gx = 0; gx < cols; gx++) {
      if (!game.explored[gy][gx] && !big) continue;
      if (big && !game.explored[gy][gx]) {
        ctx.fillStyle = '#0d1322';
      } else {
        ctx.fillStyle = game.grid[gy][gx] === 1 ? '#3d4a68' : '#c8b98a';
      }
      ctx.fillRect(x + gx * cw, y + gy * ch, Math.ceil(cw), Math.ceil(ch));
    }
  }
  for (const key of game.keys) {
    if (key.taken || !game.explored[key.y][key.x]) continue;
    ctx.fillStyle = EMBER;
    ctx.beginPath();
    ctx.arc(x + (key.x + 0.5) * cw, y + (key.y + 0.5) * ch, big ? 7 : 4, 0, Math.PI * 2);
    ctx.fill();
  }
  if (game.explored[game.exit.y][game.exit.x]) {
    ctx.fillStyle = '#8fffc8';
    ctx.fillRect(x + game.exit.x * cw - 2, y + game.exit.y * ch - 2, cw + 4, ch + 4);
  }
  ctx.fillStyle = '#fff';
  ctx.strokeStyle = FLAME;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(x + (game.player.x + 0.5) * cw, y + (game.player.y + 0.5) * ch, big ? 8 : 5, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
}

function statLine(ctx, label, value, x, y) {
  ctx.textAlign = 'left';
  ctx.font = '15px Georgia, serif';
  ctx.fillStyle = DIM;
  ctx.fillText(label, x, y);
  ctx.textAlign = 'right';
  ctx.font = 'bold 21px Georgia, serif';
  ctx.fillStyle = INK;
  ctx.fillText(value, x + 292, y);
}

function drawHud(ctx, game, t) {
  const x = VIEW_W;
  const grad = ctx.createLinearGradient(x, 0, 1280, 0);
  grad.addColorStop(0, '#101827');
  grad.addColorStop(1, '#0a101d');
  ctx.fillStyle = grad;
  ctx.fillRect(x, 0, 1280 - x, VIEW_H);
  ctx.strokeStyle = 'rgba(255,190,110,.35)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(x + 1, 0);
  ctx.lineTo(x + 1, VIEW_H);
  ctx.stroke();
  ctx.textAlign = 'left';
  ctx.font = 'bold 30px Georgia, serif';
  ctx.fillStyle = EMBER;
  ctx.fillText('LANTERN DEEP', x + 34, 52);
  ctx.font = 'italic 15px Georgia, serif';
  ctx.fillStyle = DIM;
  ctx.fillText(game.depthName, x + 34, 78);
  const taken = game.keys.filter((k) => k.taken).length;
  ctx.font = '15px Georgia, serif';
  ctx.fillStyle = DIM;
  ctx.fillText('EMBER KEYS', x + 34, 118);
  for (let i = 0; i < game.keys.length; i++) {
    ctx.globalAlpha = i < taken ? 1 : 0.28;
    drawKey(ctx, x + 62 + i * 58, 148, t + i, 1.05);
  }
  ctx.globalAlpha = 1;
  ctx.font = '15px Georgia, serif';
  ctx.fillStyle = taken === game.keys.length ? '#8fffc8' : DIM;
  ctx.fillText(taken === game.keys.length ? 'The gate stands open — follow the green arrow.'
    : `${game.keys.length - taken} key${game.keys.length - taken === 1 ? '' : 's'} still hide in the dark.`,
    x + 34, 188);
  statLine(ctx, 'TIME', formatTime(game.time), x + 34, 232);
  statLine(ctx, 'STEPS', String(game.steps), x + 34, 268);
  statLine(ctx, 'SCORE', String(game.score), x + 34, 304);
  statLine(ctx, 'MAP FILLED', Math.round(game.exploredPct * 100) + '%', x + 34, 340);
  ctx.textAlign = 'left';
  ctx.font = '15px Georgia, serif';
  ctx.fillStyle = DIM;
  ctx.fillText('HEARTS', x + 34, 378);
  for (let i = 0; i < 3; i++) {
    ctx.fillStyle = i < game.hearts ? FLAME : 'rgba(255,255,255,.15)';
    ctx.font = '24px Georgia, serif';
    ctx.fillText('♥', x + 118 + i * 30, 380);
  }
  ctx.font = '15px Georgia, serif';
  ctx.fillStyle = DIM;
  ctx.fillText('DASH', x + 34, 414);
  ctx.fillStyle = 'rgba(255,255,255,.12)';
  roundRect(ctx, x + 92, 402, 180, 12, 6);
  ctx.fill();
  ctx.fillStyle = '#7fd4ff';
  roundRect(ctx, x + 92, 402, 180 * Math.max(0, Math.min(1, game.stamina)), 12, 6);
  ctx.fill();
  ctx.font = '15px Georgia, serif';
  ctx.fillStyle = DIM;
  ctx.fillText('CHALK', x + 34, 446);
  ctx.fillStyle = INK;
  ctx.font = 'bold 18px Georgia, serif';
  ctx.fillText('✕'.repeat(Math.max(0, game.chalkLeft)) || '—', x + 118, 447);
  drawMinimap(ctx, game, x + 34, 478, 292, 196);
  ctx.textAlign = 'left';
  ctx.font = '13.5px Georgia, serif';
  ctx.fillStyle = DIM;
  const lines = [
    'WASD / arrows — walk      Shift — dash',
    'Click a corridor — walk there',
    'Space — chalk mark      M — big map',
    'P — pause      R — restart depth',
  ];
  lines.forEach((line, i) => ctx.fillText(line, x + 34, 712 + i * 22));
}

function drawBanner(ctx, game) {
  if (!game.banner) return;
  ctx.save();
  ctx.globalAlpha = Math.min(1, game.banner.life);
  ctx.fillStyle = 'rgba(6,10,18,.78)';
  roundRect(ctx, 190, 300, 540, 150, 16);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,190,110,.6)';
  ctx.lineWidth = 2;
  roundRect(ctx, 190, 300, 540, 150, 16);
  ctx.stroke();
  ctx.textAlign = 'center';
  ctx.font = 'bold 40px Georgia, serif';
  ctx.fillStyle = EMBER;
  ctx.fillText(game.banner.title, 460, 362);
  ctx.font = 'italic 19px Georgia, serif';
  ctx.fillStyle = INK;
  ctx.fillText(game.banner.sub, 460, 402);
  ctx.restore();
}

function drawTitle(ctx, game, t) {
  ctx.fillStyle = 'rgba(5,8,15,.66)';
  ctx.fillRect(0, 0, 1280, 800);
  ctx.textAlign = 'center';
  ctx.font = 'bold 84px Georgia, serif';
  ctx.fillStyle = EMBER;
  ctx.shadowColor = 'rgba(255,150,50,.65)';
  ctx.shadowBlur = 34;
  ctx.fillText('LANTERN DEEP', 640, 168);
  ctx.shadowBlur = 0;
  ctx.font = 'italic 24px Georgia, serif';
  ctx.fillStyle = INK;
  ctx.fillText('Three ember keys sleep in the dark. Your lamp remembers the way.', 640, 214);
  ctx.font = '19px Georgia, serif';
  ctx.fillStyle = DIM;
  const lines = [
    'Walk the maze as the map fills in behind you. Gather every ember key,',
    'then reach the gate before the wisps dim your lamp. Chalk your wrong turns,',
    'dash past patrols, and click any corridor you can see to walk there.',
    'Three depths, each larger, darker and better patrolled. Timed and counted.',
  ];
  lines.forEach((line, i) => ctx.fillText(line, 640, 272 + i * 30));
  ctx.font = 'bold 20px Georgia, serif';
  ctx.fillStyle = INK;
  ctx.fillText('Choose your descent', 640, 492);
  for (const button of DIFF_BUTTONS) {
    const hover = game.mouse.x >= button.x && game.mouse.x <= button.x + button.w
      && game.mouse.y >= button.y && game.mouse.y <= button.y + button.h;
    ctx.fillStyle = hover ? 'rgba(255,170,70,.30)' : 'rgba(16,24,39,.88)';
    roundRect(ctx, button.x, button.y, button.w, button.h, 12);
    ctx.fill();
    ctx.strokeStyle = hover ? EMBER : 'rgba(255,190,110,.5)';
    ctx.lineWidth = 2;
    roundRect(ctx, button.x, button.y, button.w, button.h, 12);
    ctx.stroke();
    ctx.font = 'bold 21px Georgia, serif';
    ctx.fillStyle = INK;
    ctx.fillText(button.label, 640, button.y + 34);
  }
  ctx.font = '15px Georgia, serif';
  ctx.fillStyle = DIM;
  ctx.fillText('WASD / arrows walk · Shift dash · Space chalk · M map · keys 1–3 also choose', 640, 752);
  drawKeeper(ctx, 640, 440 + Math.sin(t * 2) * 4, { x: 1, y: 0 }, t, false);
}

function drawEnd(ctx, game, t) {
  ctx.fillStyle = 'rgba(5,8,15,.72)';
  ctx.fillRect(0, 0, 1280, 800);
  ctx.textAlign = 'center';
  ctx.font = 'bold 68px Georgia, serif';
  ctx.fillStyle = '#8fffc8';
  ctx.shadowColor = 'rgba(90,255,170,.5)';
  ctx.shadowBlur = 28;
  ctx.fillText('DAWN, AT LAST', 640, 190);
  ctx.shadowBlur = 0;
  ctx.font = 'italic 22px Georgia, serif';
  ctx.fillStyle = INK;
  ctx.fillText('The keeper climbs out with the lamp still lit.', 640, 236);
  const rows = [
    ['Total time', formatTime(game.time)],
    ['Steps taken', String(game.steps)],
    ['Map filled', Math.round(game.exploredPct * 100) + '%'],
    ['Hearts kept', game.hearts + ' / 3'],
    ['Final score', String(game.score)],
  ];
  rows.forEach(([label, value], i) => {
    const y = 316 + i * 52;
    ctx.textAlign = 'right';
    ctx.font = '20px Georgia, serif';
    ctx.fillStyle = DIM;
    ctx.fillText(label, 610, y);
    ctx.textAlign = 'left';
    ctx.font = 'bold 26px Georgia, serif';
    ctx.fillStyle = i === rows.length - 1 ? EMBER : INK;
    ctx.fillText(value, 650, y);
  });
  ctx.textAlign = 'center';
  ctx.font = 'bold 22px Georgia, serif';
  ctx.fillStyle = INK;
  ctx.fillText('Press Enter or click to descend again', 640, 640);
  for (let i = 0; i < 5; i++) drawKey(ctx, 520 + i * 60, 700, t + i * 0.7, 1);
}

export function draw(ctx, game, t) {
  if (game.mode === 'title' || game.mode === 'win') {
    ctx.fillStyle = '#05080f';
    ctx.fillRect(0, 0, 1280, 800);
    ctx.save();
    ctx.translate(180, 0);
    drawWorld(ctx, game, t);
    ctx.restore();
  } else {
    drawWorld(ctx, game, t);
  }
  if (game.mode !== 'title' && game.mode !== 'win') drawHud(ctx, game, t);
  if (game.message && game.mode === 'play') {
    ctx.save();
    ctx.globalAlpha = Math.min(1, game.message.life);
    ctx.font = 'italic 20px Georgia, serif';
    ctx.textAlign = 'center';
    const w = ctx.measureText(game.message.text).width + 44;
    ctx.fillStyle = 'rgba(6,10,18,.8)';
    roundRect(ctx, (VIEW_W - w) / 2, 24, w, 44, 22);
    ctx.fill();
    ctx.fillStyle = INK;
    ctx.fillText(game.message.text, VIEW_W / 2, 53);
    ctx.restore();
  }
  if (game.mapOpen && game.mode === 'play') {
    ctx.fillStyle = 'rgba(4,7,13,.82)';
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    ctx.textAlign = 'center';
    ctx.font = 'bold 30px Georgia, serif';
    ctx.fillStyle = EMBER;
    ctx.fillText('THE MAP SO FAR — ' + Math.round(game.exploredPct * 100) + '% FILLED', VIEW_W / 2, 64);
    const cols = game.grid[0].length;
    const rows = game.grid.length;
    const scale = Math.min(800 / cols, 620 / rows);
    drawMinimap(ctx, game, (VIEW_W - cols * scale) / 2, 96, cols * scale, rows * scale, true);
    ctx.font = 'italic 17px Georgia, serif';
    ctx.fillStyle = DIM;
    ctx.fillText('Gold is an ember key · green is the gate · white is you · M closes', VIEW_W / 2, 752);
  }
  drawBanner(ctx, game);
  if (game.mode === 'pause') {
    ctx.fillStyle = 'rgba(4,7,13,.68)';
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    ctx.textAlign = 'center';
    ctx.font = 'bold 52px Georgia, serif';
    ctx.fillStyle = INK;
    ctx.fillText('PAUSED', VIEW_W / 2, 380);
    ctx.font = '19px Georgia, serif';
    ctx.fillStyle = DIM;
    ctx.fillText('The lamp waits. Press P to walk on.', VIEW_W / 2, 424);
  }
  if (game.mode === 'title') drawTitle(ctx, game, t);
  if (game.mode === 'win') drawEnd(ctx, game, t);
}
