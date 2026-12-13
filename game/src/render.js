// Canvas rendering for PAPAN PASANG: night sea, gold-trim wayang puppets,
// batik flooded tiles, lanterns, and every mechanic labelled on screen.
import {
  COLS, ROWS, PHASES, BATTLES, terrainAt, flooded, unitAt, current, roleOf,
  seaAwake, moveRange, targetsInRange, attackRangeOf, specialTargets,
  beatTiles, isAnchored, forecast, unitById,
} from './world.js';

export const W = 1280, H = 720;
export const BOARD = { x: 28, y: 152, tile: 70 };
export const tileXY = (x, y) => [BOARD.x + x * BOARD.tile, BOARD.y + y * BOARD.tile];
export const tileCenter = (x, y) => [BOARD.x + (x + 0.5) * BOARD.tile, BOARD.y + (y + 0.5) * BOARD.tile];

const GOLD = '#e8b13c', PARCH = '#f2e3b3', INK = '#141021', TEAL = '#2ec4b6';
const RED = '#ff4d5e', PANEL = 'rgba(18,14,38,0.88)', LINE = 'rgba(232,177,60,0.45)';

function hash(n) { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); }
function rr(c, x, y, w, h, r) {
  c.beginPath();
  c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r);
  c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath();
}
function text(c, s, x, y, size, color, align, weight, font) {
  c.font = (weight || '') + ' ' + size + 'px ' + (font || '"Segoe UI", system-ui, sans-serif');
  c.fillStyle = color; c.textAlign = align || 'left'; c.textBaseline = 'middle';
  c.fillText(s, x, y);
}
function wrap(c, s, x, y, maxW, lh, size, color, align) {
  c.font = size + 'px "Segoe UI", system-ui, sans-serif';
  const words = s.split(' '); let line = '', yy = y;
  for (const w of words) {
    if (c.measureText(line + ' ' + w).width > maxW && line) {
      text(c, line, x, yy, size, color, align); line = w; yy += lh;
    } else line = line ? line + ' ' + w : w;
  }
  if (line) text(c, line, x, yy, size, color, align);
  return yy;
}

export function draw(c, st, now) {
  const t = st.shot ? 2400 : now; // frozen clock for deterministic screenshots
  st.buttons = [];
  drawBackdrop(c, t);
  if (st.screen === 'title') { drawTitle(c, st, t); return; }
  drawTopBar(c, st, t);
  drawTurnOrder(c, st, t);
  drawBoard(c, st, t);
  drawPanel(c, st, t);
  drawEffects(c, st, t);
  if (st.banner && !st.shot) drawBanner(c, st, now);
  if (st.shot && st.banner) drawBanner(c, st, st.banner.t0 + 400);
  drawCallouts(c, st);
  if (st.help) drawHelp(c, st);
  else if (st.paused) drawPause(c, st);
  else if (st.screen === 'victory' || st.screen === 'defeat' || st.screen === 'campaign') drawLedger(c, st, t);
}

function drawBackdrop(c, t) {
  const sky = c.createLinearGradient(0, 0, 0, H);
  sky.addColorStop(0, '#0b1030'); sky.addColorStop(0.55, '#17224f'); sky.addColorStop(1, '#0d2b3e');
  c.fillStyle = sky; c.fillRect(0, 0, W, H);
  for (let i = 0; i < 130; i++) {
    const x = hash(i) * W, y = hash(i + 500) * 300, r = hash(i + 900) * 1.6 + 0.4;
    c.globalAlpha = 0.35 + 0.6 * Math.abs(Math.sin(t / 900 + i));
    c.fillStyle = '#fff6d8'; c.beginPath(); c.arc(x, y, r, 0, 7); c.fill();
  }
  c.globalAlpha = 1;
  // moon with halo
  const mg = c.createRadialGradient(1168, 66, 8, 1168, 66, 90);
  mg.addColorStop(0, 'rgba(255,240,190,0.85)'); mg.addColorStop(0.35, 'rgba(255,240,190,0.25)'); mg.addColorStop(1, 'rgba(255,240,190,0)');
  c.fillStyle = mg; c.fillRect(1060, -40, 220, 220);
  c.fillStyle = '#f7ead0'; c.beginPath(); c.arc(1168, 66, 30, 0, 7); c.fill();
  c.fillStyle = '#e8d5ae';
  [[1156, 56, 6], [1178, 76, 8], [1164, 82, 4]].forEach(([x, y, r]) => { c.beginPath(); c.arc(x, y, r, 0, 7); c.fill(); });
  // volcano + mountain silhouettes
  c.fillStyle = '#1b1740';
  c.beginPath(); c.moveTo(0, 190);
  [[140, 108], [300, 176], [470, 92], [560, 150], [700, 118], [900, 182], [1080, 120], [1280, 196], [1280, 720], [0, 720]]
    .forEach(p => c.lineTo(p[0], p[1]));
  c.closePath(); c.fill();
  c.fillStyle = 'rgba(255,110,60,0.8)';
  c.beginPath(); c.moveTo(462, 100); c.lineTo(470, 92); c.lineTo(479, 101); c.lineTo(474, 112); c.lineTo(467, 110); c.closePath(); c.fill();
  // sea shimmer at the very bottom
  for (let i = 0; i < 46; i++) {
    const x = hash(i + 77) * W, y = 668 + hash(i + 31) * 44;
    c.strokeStyle = 'rgba(94,200,210,' + (0.10 + 0.12 * Math.sin(t / 500 + i * 1.7)) + ')';
    c.lineWidth = 2; c.beginPath();
    c.moveTo(x, y); c.quadraticCurveTo(x + 16, y - 4, x + 34, y); c.stroke();
  }
  // hanging lanterns in the corners
  lantern(c, 52, 0, t, '#ff9d45'); lantern(c, 108, 0, t + 700, '#ffd166');
  lantern(c, 1232, 0, t + 300, '#ff9d45');
}
function lantern(c, x, y, t, color) {
  const sway = Math.sin(t / 1100 + x) * 4;
  c.strokeStyle = 'rgba(242,227,179,0.5)'; c.lineWidth = 1.5;
  c.beginPath(); c.moveTo(x, y); c.lineTo(x + sway, y + 34); c.stroke();
  const g = c.createRadialGradient(x + sway, y + 48, 2, x + sway, y + 48, 42);
  g.addColorStop(0, color); g.addColorStop(1, 'rgba(255,157,69,0)');
  c.globalAlpha = 0.55; c.fillStyle = g;
  c.beginPath(); c.arc(x + sway, y + 48, 42, 0, 7); c.fill(); c.globalAlpha = 1;
  c.fillStyle = color; rr(c, x + sway - 11, y + 34, 22, 28, 9); c.fill();
  c.strokeStyle = 'rgba(120,50,10,0.7)'; c.lineWidth = 1.4;
  for (let i = -1; i <= 1; i++) { c.beginPath(); c.moveTo(x + sway + i * 7, y + 35); c.lineTo(x + sway + i * 7, y + 61); c.stroke(); }
  c.fillStyle = '#7a2d12'; c.fillRect(x + sway - 7, y + 31, 14, 4); c.fillRect(x + sway - 7, y + 61, 14, 4);
}

function panel(c, x, y, w, h) {
  c.fillStyle = PANEL; rr(c, x, y, w, h, 12); c.fill();
  c.strokeStyle = LINE; c.lineWidth = 1.6; rr(c, x, y, w, h, 12); c.stroke();
  c.strokeStyle = 'rgba(232,177,60,0.18)'; rr(c, x + 4, y + 4, w - 8, h - 8, 9); c.stroke();
}
function button(c, st, id, x, y, w, h, label, enabled, accent) {
  const hover = st.mouse && st.mouse.x >= x && st.mouse.x <= x + w && st.mouse.y >= y && st.mouse.y <= y + h;
  c.fillStyle = !enabled ? 'rgba(70,64,96,0.55)' : accent ? (hover ? '#f5c04e' : GOLD) : (hover ? 'rgba(80,70,140,0.95)' : 'rgba(48,40,92,0.95)');
  rr(c, x, y, w, h, 9); c.fill();
  c.strokeStyle = enabled ? 'rgba(255,240,200,0.75)' : 'rgba(255,255,255,0.18)'; c.lineWidth = 1.4;
  rr(c, x, y, w, h, 9); c.stroke();
  text(c, label, x + w / 2, y + h / 2 + 1, 14, !enabled ? '#9a94b8' : accent ? '#2a1c05' : PARCH, 'center', 'bold');
  st.buttons.push({ id, x, y, w, h, enabled });
}

function drawTopBar(c, st, t) {
  text(c, 'PAPAN PASANG', 28, 34, 30, GOLD, 'left', 'bold', 'Georgia, serif');
  text(c, 'Wayang Tide Tactics', 30, 62, 14, '#cfc6ea', 'left', 'italic', 'Georgia, serif');
  // tide gauge: four phases, current lit, next previewed with drift arrow
  const gx = 330, gy = 14;
  panel(c, gx, gy, 396, 66);
  text(c, 'TIDE GAUGE', gx + 14, gy + 16, 11, '#9fe8dd', 'left', 'bold');
  const next = PHASES[(st.phase + 1) % 4];
  const arrow = next.drift[0] > 0 ? '→' : next.drift[0] < 0 ? '←' : next.drift[1] < 0 ? '↑' : '·';
  text(c, 'next: ' + next.name + '  drift ' + arrow, gx + 382, gy + 16, 11.5, '#ffd166', 'right', 'bold');
  PHASES.forEach((p, i) => {
    const x = gx + 14 + i * 94, y = gy + 28, active = i === st.phase;
    c.fillStyle = active ? (p.sea ? '#146b7a' : '#7a5410') : 'rgba(255,255,255,0.06)';
    rr(c, x, y, 86, 30, 8); c.fill();
    if (active) { c.strokeStyle = GOLD; c.lineWidth = 2; rr(c, x, y, 86, 30, 8); c.stroke(); }
    // water bars
    for (let b = 0; b < 4; b++) {
      c.fillStyle = b < p.level ? TEAL : 'rgba(255,255,255,0.18)';
      c.fillRect(x + 8 + b * 9, y + 18, 6, 7);
    }
    text(c, p.short, x + 46, y + 10, 11.5, active ? '#fff' : '#a49cc8', 'left', 'bold');
    text(c, p.sea ? 'SEA roles' : 'LAND roles', x + 46, y + 22, 9.5, active ? '#ffe9b0' : '#7d76a3', 'left');
  });
  text(c, BATTLES[st.battleIdx].name, 742, 30, 16, PARCH, 'left', 'bold');
  text(c, 'Round ' + st.round + '  ·  ' + PHASES[st.phase].name + (seaAwake(st) ? ' — SEA roles awake ≈' : ' — LAND roles awake ☀'),
    742, 54, 13, '#9fe8dd', 'left');
  button(c, st, 'help', 1036, 16, 66, 34, '? Help', true);
  button(c, st, 'pause', 1110, 16, 66, 34, st.paused ? '▶ Play' : '❚❚ Pause', true);
  button(c, st, 'mute', 1184, 16, 68, 34, st.muted ? '🔇 Mute' : '🔊 Sound', true);
}

function drawTurnOrder(c, st, t) {
  text(c, 'TURN ORDER', 28, 104, 11, '#9fe8dd', 'left', 'bold');
  text(c, 'initiative — gold ring acts now', 122, 104, 11, '#8d86b3', 'left');
  const alive = st.order.map(id => unitById(st, id)).filter(u => u && !u.dead);
  alive.forEach((u, i) => {
    const x = 28 + i * 63, y = 116, cur = current(st) === u;
    c.globalAlpha = u.acted && !cur ? 0.42 : 1;
    c.fillStyle = u.side === 'player' ? 'rgba(46,36,84,0.92)' : 'rgba(84,26,44,0.92)';
    rr(c, x, y, 56, 30, 8); c.fill();
    c.strokeStyle = cur ? GOLD : u.side === 'player' ? 'rgba(232,177,60,0.4)' : 'rgba(255,77,94,0.55)';
    c.lineWidth = cur ? 2.6 : 1.3; rr(c, x, y, 56, 30, 8); c.stroke();
    c.fillStyle = u.def.hue; c.beginPath(); c.arc(x + 13, y + 13, 8, 0, 7); c.fill();
    text(c, u.name[0], x + 13, y + 14, 11, INK, 'center', 'bold');
    text(c, u.name.split(' ')[0].slice(0, 7), x + 24, y + 10, 10, PARCH, 'left', 'bold');
    c.fillStyle = 'rgba(255,255,255,0.18)'; c.fillRect(x + 24, y + 18, 27, 5);
    c.fillStyle = u.hp / u.maxHp > 0.35 ? '#7fd069' : RED;
    c.fillRect(x + 24, y + 18, 27 * Math.max(0, u.hp / u.maxHp), 5);
    if (cur) text(c, '▼', x + 28, y - 7 + Math.sin(t / 220) * 2, 12, GOLD, 'center', 'bold');
    c.globalAlpha = 1;
  });
}

function drawBoard(c, st, t) {
  const { x: bx, y: by, tile } = BOARD;
  // stage frame: carved gold border around the board
  c.fillStyle = '#241a3f'; rr(c, bx - 10, by - 10, COLS * tile + 20, ROWS * tile + 20, 14); c.fill();
  c.strokeStyle = GOLD; c.lineWidth = 2.4; rr(c, bx - 10, by - 10, COLS * tile + 20, ROWS * tile + 20, 14); c.stroke();
  c.fillStyle = GOLD;
  for (let i = 0; i <= COLS; i++) { c.beginPath(); c.arc(bx + i * tile, by - 10, 3, 0, 7); c.fill(); c.beginPath(); c.arc(bx + i * tile, by + ROWS * tile + 10, 3, 0, 7); c.fill(); }
  const beats = beatTiles(st);
  for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) drawTile(c, st, x, y, t, beats);
  drawHighlights(c, st, t);
  // telegraph marks under units but above tiles
  st.telegraphs.forEach(tg => tg.tiles.forEach(([x, y]) => drawTelegraph(c, st, x, y, t, tg)));
  if (st.trapTile) {
    const [cx, cy] = tileCenter(st.trapTile.x, st.trapTile.y);
    c.strokeStyle = '#7fd8ff'; c.lineWidth = 2.4;
    c.beginPath(); c.arc(cx, cy + 8, 17, Math.PI, 0); c.stroke();
    c.beginPath(); c.arc(cx, cy + 8, 10, Math.PI, 0); c.stroke();
    text(c, 'WAVE TRAP', cx, cy + 26, 9.5, '#bdeaff', 'center', 'bold');
  }
  const sorted = st.units.filter(u => !u.dead).slice().sort((a, b) => a.y - b.y);
  sorted.forEach(u => drawUnit(c, st, u, t));
  // keyboard cursor brackets
  if (st.screen === 'battle' && !st.shot) {
    const [x, y] = tileXY(st.cursor.x, st.cursor.y);
    c.strokeStyle = 'rgba(255,255,255,0.85)'; c.lineWidth = 2.2;
    const L = 13;
    [[x + 3, y + 3, 1, 1], [x + tile - 3, y + 3, -1, 1], [x + 3, y + tile - 3, 1, -1], [x + tile - 3, y + tile - 3, -1, -1]]
      .forEach(([cx, cy, sx, sy]) => { c.beginPath(); c.moveTo(cx + sx * L, cy); c.lineTo(cx, cy); c.lineTo(cx, cy + sy * L); c.stroke(); });
  }
  text(c, '☀ land role   ≈ sea role   ⚓ anchored (no drift)   ♪ beat tile = +1 meter   red fan = telegraphed strike',
    bx, by + ROWS * tile + 30, 12.5, '#b7aedd', 'left');
}

function drawTile(c, st, x, y, t, beats) {
  const [px, py] = tileXY(x, y), tile = BOARD.tile;
  const terr = terrainAt(st, x, y), wet = flooded(st, x, y);
  const checker = (x + y) % 2 === 0;
  if (wet) {
    const g = c.createLinearGradient(px, py, px, py + tile);
    g.addColorStop(0, checker ? '#155e75' : '#12526a'); g.addColorStop(1, checker ? '#0d4258' : '#0b3a50');
    c.fillStyle = g; c.fillRect(px, py, tile, tile);
    // batik motif under the water: dotted diamond
    c.fillStyle = 'rgba(159,232,221,0.20)';
    const cx = px + tile / 2, cy = py + tile / 2;
    [[0, -16], [16, 0], [0, 16], [-16, 0], [0, 0]].forEach(([dx, dy]) => { c.beginPath(); c.arc(cx + dx, cy + dy, 2.6, 0, 7); c.fill(); });
    // moving wavelets
    c.strokeStyle = 'rgba(180,240,235,0.35)'; c.lineWidth = 1.8;
    for (let i = 0; i < 2; i++) {
      const wy = py + 16 + i * 34 + Math.sin(t / 600 + x * 1.3 + y + i * 2) * 2.5;
      c.beginPath(); c.moveTo(px + 8, wy);
      c.quadraticCurveTo(px + 24, wy - 5, px + 38, wy);
      c.quadraticCurveTo(px + 52, wy + 5, px + tile - 8, wy); c.stroke();
    }
    if (y === ROWS - 1 || !flooded(st, x, y - 1)) { // foam edge at the waterline
      c.strokeStyle = 'rgba(230,255,250,0.75)'; c.lineWidth = 2.6;
      c.beginPath(); c.moveTo(px + 2, py + 4);
      for (let i = 1; i <= 4; i++) c.quadraticCurveTo(px + i * tile / 4 - 8, py + (i % 2 ? 0 : 8), px + i * tile / 4, py + 4);
      c.stroke();
    }
  } else {
    // dry stage boards / sand with batik speckle
    c.fillStyle = checker ? '#4a3560' : '#42305a'; c.fillRect(px, py, tile, tile);
    c.fillStyle = 'rgba(242,227,179,0.10)';
    for (let i = 0; i < 7; i++) {
      c.beginPath(); c.arc(px + 8 + hash(x * 31 + y * 7 + i) * (tile - 16), py + 8 + hash(x * 13 + y * 41 + i + 9) * (tile - 16), 1.8, 0, 7); c.fill();
    }
    c.strokeStyle = 'rgba(20,12,40,0.35)'; c.lineWidth = 1;
    c.beginPath(); c.moveTo(px, py + tile / 2); c.lineTo(px + tile, py + tile / 2); c.stroke();
  }
  c.strokeStyle = 'rgba(10,8,30,0.55)'; c.lineWidth = 1.4; c.strokeRect(px + 0.7, py + 0.7, tile - 1.4, tile - 1.4);
  const cx = px + tile / 2, cy = py + tile / 2;
  if (terr === '#') { // coral rock
    c.fillStyle = '#8a5a6b';
    c.beginPath(); c.moveTo(px + 10, py + tile - 8); c.lineTo(px + 22, py + 22); c.lineTo(px + 40, py + 12);
    c.lineTo(px + 58, py + 30); c.lineTo(px + tile - 8, py + tile - 8); c.closePath(); c.fill();
    c.strokeStyle = '#e58aa5'; c.lineWidth = 3.4; c.lineCap = 'round';
    [[cx - 12, cy + 12, cx - 20, cy - 8], [cx + 2, cy + 14, cx, cy - 14], [cx + 14, cy + 12, cx + 22, cy - 6]]
      .forEach(([x1, y1, x2, y2]) => { c.beginPath(); c.moveTo(x1, y1); c.quadraticCurveTo((x1 + x2) / 2 - 4, (y1 + y2) / 2, x2, y2); c.stroke(); });
    text(c, '⚓', cx, py + tile - 13, 12, '#ffd9e4', 'center');
  } else if (terr === 'B') { // bamboo stage
    c.fillStyle = wet ? 'rgba(122,84,40,0.92)' : '#7a5428';
    rr(c, px + 7, py + tile - 24, tile - 14, 15, 4); c.fill();
    c.strokeStyle = '#54380f'; c.lineWidth = 1.4;
    for (let i = 1; i < 4; i++) { c.beginPath(); c.moveTo(px + 7 + i * (tile - 14) / 4, py + tile - 24); c.lineTo(px + 7 + i * (tile - 14) / 4, py + tile - 9); c.stroke(); }
    c.strokeStyle = '#57a75a'; c.lineWidth = 4.4; c.lineCap = 'round';
    [[px + 13, py + tile - 20, px + 10, py + 14], [px + tile - 13, py + tile - 20, px + tile - 9, py + 18]]
      .forEach(([x1, y1, x2, y2]) => { c.beginPath(); c.moveTo(x1, y1); c.lineTo(x2, y2); c.stroke(); });
    c.fillStyle = '#7fd069';
    [[px + 10, py + 12], [px + tile - 9, py + 16]].forEach(([lx, ly]) => {
      c.beginPath(); c.ellipse(lx, ly, 10, 4.4, -0.6, 0, 7); c.fill();
      c.beginPath(); c.ellipse(lx + 4, ly + 5, 9, 4, 0.5, 0, 7); c.fill();
    });
    text(c, '⚓', cx, py + tile - 16, 11, '#ffe9b0', 'center');
  } else if (terr === 'S') { // night-market stall
    c.fillStyle = '#5a3a22'; c.fillRect(px + 10, py + 30, tile - 20, tile - 38);
    for (let i = 0; i < 5; i++) {
      c.fillStyle = i % 2 ? '#e8b13c' : '#c84b31';
      c.beginPath(); c.moveTo(px + 6 + i * 12, py + 30); c.lineTo(px + 12 + i * 12, py + 14);
      c.lineTo(px + 18 + i * 12, py + 30); c.closePath(); c.fill();
    }
    c.fillStyle = '#ffd166'; c.beginPath(); c.arc(cx, py + 42, 5, 0, 7); c.fill();
    text(c, '⚓', cx, py + tile - 13, 11, '#ffe9b0', 'center');
  } else if (terr === 'V') { // volcano rock
    c.fillStyle = '#2c2438';
    c.beginPath(); c.moveTo(px + 8, py + tile - 8); c.lineTo(px + 26, py + 16); c.lineTo(px + 46, py + 10);
    c.lineTo(px + tile - 8, py + tile - 8); c.closePath(); c.fill();
    c.strokeStyle = '#ff7a3c'; c.lineWidth = 2.2;
    c.beginPath(); c.moveTo(cx - 4, py + 18); c.lineTo(cx + 2, cy); c.lineTo(cx - 6, py + tile - 16); c.stroke();
    c.beginPath(); c.moveTo(cx + 12, py + 26); c.lineTo(cx + 8, cy + 8); c.stroke();
    text(c, '⚓', cx + 14, py + tile - 13, 11, '#ffb08a', 'center');
  }
  if (beats.some(([bx2, by2]) => bx2 === x && by2 === y)) {
    const pulse = 1 + Math.sin(t / 300 + x) * 0.08;
    c.save(); c.translate(cx, cy); c.scale(pulse, pulse);
    c.fillStyle = 'rgba(232,177,60,0.20)'; c.beginPath(); c.arc(0, 0, 21, 0, 7); c.fill();
    c.strokeStyle = GOLD; c.lineWidth = 2.6; c.beginPath(); c.arc(0, 0, 18, 0, 7); c.stroke();
    c.fillStyle = GOLD; c.beginPath(); c.arc(0, 0, 7.5, 0, 7); c.fill();
    c.fillStyle = '#7a5410'; c.beginPath(); c.arc(0, 0, 3.4, 0, 7); c.fill();
    text(c, '♪', 15, -15, 15, '#ffd166', 'center', 'bold');
    c.restore();
  }
}

function drawHighlights(c, st, t) {
  if (st.screen !== 'battle') return;
  const u = current(st);
  if (!u || u.side !== 'player' || st.paused || st.help) return;
  const tile = BOARD.tile;
  if (st.mode === 'move' && !u.moved) {
    const range = moveRange(st, u, u.surfBudget != null ? u.surfBudget : undefined);
    range.forEach((cost, k) => {
      const [x, y] = k.split(',').map(Number);
      const [px, py] = tileXY(x, y);
      c.fillStyle = 'rgba(90,180,255,0.42)'; c.fillRect(px + 2, py + 2, tile - 4, tile - 4);
      c.strokeStyle = 'rgba(160,215,255,0.8)'; c.lineWidth = 1.6; c.strokeRect(px + 2, py + 2, tile - 4, tile - 4);
      c.fillStyle = 'rgba(220,242,255,0.95)'; c.beginPath(); c.arc(px + tile / 2, py + tile / 2, 5, 0, 7); c.fill();
    });
    const [ux, uy] = tileCenter(u.x, u.y);
    text(c, 'MOVE ' + (u.surfBudget != null ? u.surfBudget : roleOf(st, u).move), ux, uy - 44, 11, '#bdeaff', 'center', 'bold');
  }
  if ((st.mode === 'attack' || st.mode === 'special') && !u.attacked) {
    const targets = st.mode === 'attack'
      ? targetsInRange(st, u, attackRangeOf(st, u), 'enemy') : specialTargets(st, u);
    // range ring tiles (Manhattan diamond outline)
    const R = st.mode === 'attack' ? attackRangeOf(st, u) : (roleOf(st, u).special === 'heal' || roleOf(st, u).special === 'inspire' ? 3 : attackRangeOf(st, u) + (roleOf(st, u).special === 'pierce' ? 1 : 0));
    for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) {
      if (Math.abs(x - u.x) + Math.abs(y - u.y) <= R && !(x === u.x && y === u.y)) {
        const [px, py] = tileXY(x, y);
        c.fillStyle = st.mode === 'attack' ? 'rgba(255,77,94,0.13)' : 'rgba(190,120,255,0.15)';
        c.fillRect(px + 2, py + 2, tile - 4, tile - 4);
      }
    }
    targets.forEach(v => {
      const [px, py] = tileXY(v.x, v.y);
      const col = st.mode === 'attack' ? RED : '#c792ff';
      c.strokeStyle = col; c.lineWidth = 3;
      const L = 16;
      [[px + 4, py + 4, 1, 1], [px + tile - 4, py + 4, -1, 1], [px + 4, py + tile - 4, 1, -1], [px + tile - 4, py + tile - 4, -1, -1]]
        .forEach(([cx, cy, sx, sy]) => { c.beginPath(); c.moveTo(cx + sx * L, cy); c.lineTo(cx, cy); c.lineTo(cx, cy + sy * L); c.stroke(); });
      const [cx, cy] = tileCenter(v.x, v.y);
      text(c, '⚔', cx, cy - 40 + Math.sin(t / 200) * 2, 15, col, 'center', 'bold');
    });
  }
  if (st.mode === 'trap') {
    for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) {
      const [px, py] = tileXY(x, y);
      c.fillStyle = 'rgba(127,216,255,0.10)'; c.fillRect(px + 2, py + 2, tile - 4, tile - 4);
    }
    text(c, 'Click a tile to set the WAVE TRAP', BOARD.x + COLS * tile / 2, BOARD.y - 24, 15, '#bdeaff', 'center', 'bold');
  }
}

function drawTelegraph(c, st, x, y, t, tg) {
  const [px, py] = tileXY(x, y), tile = BOARD.tile;
  const pulse = 0.55 + 0.3 * Math.sin(t / 180);
  c.fillStyle = 'rgba(255,40,60,' + (0.20 + 0.10 * pulse) + ')';
  c.fillRect(px + 2, py + 2, tile - 4, tile - 4);
  c.strokeStyle = RED; c.lineWidth = 2.6; c.setLineDash([7, 5]);
  c.strokeRect(px + 4, py + 4, tile - 8, tile - 8); c.setLineDash([]);
  // wayang-fan glyph
  const cx = px + tile / 2, cy = py + tile - 14;
  c.fillStyle = 'rgba(255,77,94,0.9)';
  c.beginPath(); c.moveTo(cx, cy);
  c.arc(cx, cy, 24, Math.PI * 1.18, Math.PI * 1.82); c.closePath(); c.fill();
  c.strokeStyle = '#ffd9de'; c.lineWidth = 1.6;
  for (let i = 0; i <= 4; i++) {
    const a = Math.PI * (1.18 + i * 0.16);
    c.beginPath(); c.moveTo(cx, cy); c.lineTo(cx + Math.cos(a) * 24, cy + Math.sin(a) * 24); c.stroke();
  }
  text(c, '!', cx, py + 15, 17, '#fff', 'center', 'bold');
  // link line to the owner so players know who to stun / shove / kill
  const owner = unitById(st, tg.ownerId);
  if (owner && !owner.dead && tg.tiles[0][0] === x && tg.tiles[0][1] === y) {
    const [ox, oy] = tileCenter(owner.x, owner.y);
    c.strokeStyle = 'rgba(255,77,94,0.45)'; c.lineWidth = 1.8; c.setLineDash([4, 5]);
    c.beginPath(); c.moveTo(ox, oy - 18); c.lineTo(cx, py + 18); c.stroke(); c.setLineDash([]);
  }
}

function drawUnit(c, st, u, t) {
  const [cx, cy] = tileCenter(u.x, u.y);
  const cur = current(st) === u && st.screen === 'battle';
  const bob = Math.sin(t / 420 + u.uid * 1.7) * 2;
  const lungeAge = t - (u.lunge || 0);
  const lunge = lungeAge < 260 ? Math.sin(lungeAge / 260 * Math.PI) * 7 : 0;
  const dir = u.side === 'player' ? 1 : -1;
  c.save();
  c.translate(cx + dir * lunge, cy + bob);
  if (u.acted && !cur) c.globalAlpha = 0.55;
  // shadow / ripple
  c.fillStyle = 'rgba(0,0,0,0.38)';
  c.beginPath(); c.ellipse(0, 27, 21, 6.5, 0, 0, 7); c.fill();
  if (flooded(st, u.x, u.y)) {
    c.strokeStyle = 'rgba(180,240,235,0.55)'; c.lineWidth = 1.8;
    c.beginPath(); c.ellipse(0, 27, 24 + Math.sin(t / 350 + u.uid) * 3, 8, 0, 0, 7); c.stroke();
  }
  if (cur) {
    c.strokeStyle = GOLD; c.lineWidth = 3;
    c.beginPath(); c.ellipse(0, 27, 27, 10, 0, 0, 7); c.stroke();
    text(c, '▼', 0, -52 + Math.sin(t / 220) * 2.5, 15, GOLD, 'center', 'bold');
  }
  if (u.side === 'player') drawPuppet(c, st, u, t, dir);
  else drawSpirit(c, st, u, t, dir);
  if (u.flash && t - u.flash < 220) {
    c.globalAlpha = 0.45 * (1 - (t - u.flash) / 220);
    c.fillStyle = '#fff'; c.beginPath(); c.arc(0, -6, 26, 0, 7); c.fill();
    c.globalAlpha = u.acted && !cur ? 0.55 : 1;
  }
  if (u.shield > 0) {
    c.strokeStyle = 'rgba(255,209,102,0.85)'; c.lineWidth = 2.2;
    c.beginPath(); c.arc(0, -4, 30, Math.PI * 0.95, Math.PI * 2.05); c.stroke();
    text(c, '🛡' + u.shield, 24, -30, 11, '#ffd166', 'center', 'bold');
  }
  if (u.stunned) text(c, '✦ ✦', 0, -44, 13, '#ffe97a', 'center', 'bold');
  c.restore();
  // name + HP bar (untranslated, always readable)
  const w = 58;
  c.fillStyle = 'rgba(10,8,28,0.72)'; rr(c, cx - w / 2, cy + 30, w, 17, 5); c.fill();
  text(c, u.name, cx, cy + 36.5, 10.5, u.side === 'player' ? PARCH : '#ffc4cc', 'center', 'bold');
  c.fillStyle = 'rgba(255,255,255,0.22)'; c.fillRect(cx - w / 2 + 4, cy + 42.5, w - 8, 4);
  c.fillStyle = u.hp / u.maxHp > 0.35 ? '#7fd069' : RED;
  c.fillRect(cx - w / 2 + 4, cy + 42.5, (w - 8) * Math.max(0, u.hp / u.maxHp), 4);
  text(c, u.hp + '', cx + w / 2 - 3, cy + 36.5, 9.5, '#fff', 'right', 'bold');
  // role tag + drift warning
  if (u.side === 'player') {
    text(c, seaAwake(st) ? '≈' : '☀', cx - 27, cy - 30, 15, seaAwake(st) ? '#7fe8dc' : '#ffd166', 'center', 'bold');
  }
  const next = PHASES[(st.phase + 1) % 4];
  if ((next.drift[0] || next.drift[1]) && !isAnchored(st, u) && st.screen === 'battle') {
    const arrow = next.drift[0] > 0 ? '→' : next.drift[0] < 0 ? '←' : '↑';
    c.fillStyle = 'rgba(13,66,88,0.9)'; c.beginPath(); c.arc(cx + 27, cy - 30, 10, 0, 7); c.fill();
    c.strokeStyle = TEAL; c.lineWidth = 1.6; c.beginPath(); c.arc(cx + 27, cy - 30, 10, 0, 7); c.stroke();
    text(c, arrow, cx + 27, cy - 29.5, 13, '#bdeaff', 'center', 'bold');
  }
}

// Wayang puppet in profile: spiked gold headdress, long nose, articulated
// arms, batik kain skirt, one prop per character.
function drawPuppet(c, st, u, t, dir) {
  const hue = u.def.hue, sea = seaAwake(st);
  const sway = Math.sin(t / 500 + u.uid * 2.1) * 0.05;
  c.save(); c.scale(dir, 1); c.rotate(sway);
  c.lineCap = 'round';
  // kain skirt (batik trapezoid)
  c.fillStyle = hue;
  c.beginPath(); c.moveTo(-7, 2); c.lineTo(9, 2); c.lineTo(15, 27); c.lineTo(-13, 27); c.closePath(); c.fill();
  c.fillStyle = 'rgba(20,16,33,0.45)';
  for (let i = 0; i < 8; i++) { c.beginPath(); c.arc(-8 + (i % 4) * 7, 10 + ((i / 4) | 0) * 9, 1.9, 0, 7); c.fill(); }
  c.strokeStyle = GOLD; c.lineWidth = 2;
  c.beginPath(); c.moveTo(-13, 27); c.lineTo(15, 27); c.stroke();
  // torso leaning into the story
  c.strokeStyle = '#2a1c3f'; c.lineWidth = 9;
  c.beginPath(); c.moveTo(0, 4); c.lineTo(4, -16); c.stroke();
  c.strokeStyle = hue; c.lineWidth = 5.5;
  c.beginPath(); c.moveTo(0, 4); c.lineTo(4, -16); c.stroke();
  // gold sash
  c.strokeStyle = GOLD; c.lineWidth = 3;
  c.beginPath(); c.moveTo(-2, -2); c.lineTo(7, -13); c.stroke();
  // back arm (articulated: shoulder-elbow-hand)
  const wave = Math.sin(t / 380 + u.uid) * 3;
  c.strokeStyle = '#e8c39a'; c.lineWidth = 3.6;
  c.beginPath(); c.moveTo(3, -13); c.lineTo(-9, -4 + wave); c.lineTo(-15, 5 + wave); c.stroke();
  c.fillStyle = '#e8c39a'; c.beginPath(); c.arc(-15, 5 + wave, 3, 0, 7); c.fill();
  // front arm + prop
  c.beginPath(); c.moveTo(4, -13); c.lineTo(14, -7 - wave); c.lineTo(21, -13 - wave); c.stroke();
  c.beginPath(); c.arc(21, -13 - wave, 3.2, 0, 7); c.fill();
  const hx = 21, hy = -13 - wave;
  if (u.kind === 'sena') { // spear / harpoon
    c.strokeStyle = '#8a5a2b'; c.lineWidth = 3;
    c.beginPath(); c.moveTo(hx - 8, hy + 16); c.lineTo(hx + 13, hy - 24); c.stroke();
    c.fillStyle = sea ? TEAL : '#d9d9e6';
    c.beginPath(); c.moveTo(hx + 13, hy - 24); c.lineTo(hx + 19, hy - 33); c.lineTo(hx + 9, hy - 29); c.closePath(); c.fill();
    if (sea) { c.strokeStyle = 'rgba(127,232,220,0.8)'; c.lineWidth = 1.6; c.beginPath(); c.moveTo(hx + 15, hy - 28); c.quadraticCurveTo(hx + 2, hy - 8, hx - 6, hy + 12); c.stroke(); }
  } else if (u.kind === 'bima') {
    if (sea) { // healing conch
      c.fillStyle = '#ffd9e4'; c.beginPath(); c.ellipse(hx + 6, hy - 4, 9, 6.5, -0.5, 0, 7); c.fill();
      c.strokeStyle = '#e58aa5'; c.lineWidth = 1.8;
      c.beginPath(); c.arc(hx + 6, hy - 4, 4.4, 0, 7); c.stroke();
      text(c, '+', hx + 6, hy - 18, 15, '#7fe8dc', 'center', 'bold');
    } else { // big round shield
      c.fillStyle = '#8a4a2b'; c.beginPath(); c.ellipse(hx + 7, hy + 2, 11, 15, 0, 0, 7); c.fill();
      c.strokeStyle = GOLD; c.lineWidth = 2.4; c.beginPath(); c.ellipse(hx + 7, hy + 2, 11, 15, 0, 0, 7); c.stroke();
      c.fillStyle = GOLD; c.beginPath(); c.arc(hx + 7, hy + 2, 4, 0, 7); c.fill();
    }
  } else if (u.kind === 'nala') { // drum / storm fan
    if (sea) {
      c.fillStyle = 'rgba(127,232,220,0.85)';
      c.beginPath(); c.moveTo(hx, hy); c.arc(hx, hy, 17, -2.4, -0.7); c.closePath(); c.fill();
      text(c, '⚡', hx + 8, hy - 16, 13, '#ffe97a', 'center');
    } else {
      c.fillStyle = '#a03d2d'; c.beginPath(); c.ellipse(2, 8, 13, 9, 0, 0, 7); c.fill();
      c.fillStyle = '#f2e3b3'; c.beginPath(); c.ellipse(2, 5, 12, 5.5, 0, 0, 7); c.fill();
      c.strokeStyle = '#8a5a2b'; c.lineWidth = 2.4;
      c.beginPath(); c.moveTo(hx, hy); c.lineTo(10, 0); c.stroke();
    }
  } else if (u.kind === 'sinta') { // wavy keris
    c.strokeStyle = '#e6e6f2'; c.lineWidth = 3;
    c.beginPath(); c.moveTo(hx, hy);
    c.quadraticCurveTo(hx + 7, hy - 6, hx + 5, hy - 12);
    c.quadraticCurveTo(hx + 12, hy - 17, hx + 11, hy - 24); c.stroke();
    c.strokeStyle = GOLD; c.lineWidth = 3.4;
    c.beginPath(); c.moveTo(hx - 3, hy + 3); c.lineTo(hx + 2, hy - 2); c.stroke();
    // hair bun flower
    c.fillStyle = '#ff9ecb'; c.beginPath(); c.arc(-4, -33, 4.4, 0, 7); c.fill();
  } else if (u.kind === 'dalang') { // pointer stick + white beard
    c.strokeStyle = GOLD; c.lineWidth = 2.6;
    c.beginPath(); c.moveTo(hx, hy); c.lineTo(hx + 16, hy - 18); c.stroke();
    c.fillStyle = '#fff'; c.beginPath(); c.arc(hx + 17, hy - 19, 3.4, 0, 7); c.fill();
  }
  // head in profile with long wayang nose
  c.fillStyle = '#e8c39a';
  c.beginPath(); c.arc(6, -24, 8.5, 0, 7); c.fill();
  c.beginPath(); c.moveTo(12, -27); c.lineTo(21, -22); c.lineTo(12, -20); c.closePath(); c.fill();
  c.fillStyle = INK; c.beginPath(); c.arc(9, -26, 1.7, 0, 7); c.fill();
  if (u.kind === 'dalang') {
    c.fillStyle = '#f5f0e0';
    c.beginPath(); c.moveTo(10, -19); c.quadraticCurveTo(16, -8, 11, 0); c.quadraticCurveTo(7, -9, 6, -18); c.closePath(); c.fill();
  }
  // spiked gold headdress (sumping crown)
  c.fillStyle = GOLD;
  c.beginPath();
  c.moveTo(-3, -27);
  const spikes = u.kind === 'dalang' ? 7 : 5;
  for (let i = 0; i < spikes; i++) {
    const a = Math.PI * (0.95 - i * (0.85 / (spikes - 1)));
    c.lineTo(6 + Math.cos(a) * 15, -25 - Math.sin(a) * 15);
    const a2 = Math.PI * (0.95 - (i + 0.5) * (0.85 / (spikes - 1)));
    if (i < spikes - 1) c.lineTo(6 + Math.cos(a2) * 9.5, -25 - Math.sin(a2) * 9.5);
  }
  c.lineTo(14, -28); c.quadraticCurveTo(6, -33, -3, -27); c.closePath(); c.fill();
  c.fillStyle = '#c84b31'; c.beginPath(); c.arc(6, -31, 2.6, 0, 7); c.fill();
  c.restore();
}

// Sea-spirit: masked ghost with fins and tentacle arms; the Queen is larger,
// crowned, and wreathed in foam.
function drawSpirit(c, st, u, t, dir) {
  const hue = u.def.hue, boss = !!u.def.boss;
  const s = boss ? 1.28 : u.kind === 'brute' ? 1.16 : 1;
  c.save(); c.scale(dir * s, s);
  const sway = Math.sin(t / 460 + u.uid * 1.3) * 2.4;
  // ghost body with wavy hem
  const g = c.createLinearGradient(0, -34, 0, 28);
  g.addColorStop(0, hue); g.addColorStop(1, 'rgba(16,60,80,0.92)');
  c.fillStyle = g;
  c.beginPath();
  c.moveTo(-15, 24);
  c.quadraticCurveTo(-19, -8 + sway, -8, -24);
  c.quadraticCurveTo(0, -33, 9, -24);
  c.quadraticCurveTo(19, -6 - sway, 15, 24);
  for (let i = 0; i < 4; i++) c.quadraticCurveTo(11 - i * 7.5, 17 + Math.sin(t / 300 + i * 1.6 + u.uid) * 3, 7.5 - i * 7.5, 24);
  c.closePath(); c.fill();
  c.strokeStyle = 'rgba(220,255,250,0.5)'; c.lineWidth = 1.8; c.stroke();
  // tentacle arms
  c.strokeStyle = hue; c.lineWidth = 4.6; c.lineCap = 'round';
  const w1 = Math.sin(t / 340 + u.uid) * 4, w2 = Math.cos(t / 390 + u.uid) * 4;
  c.beginPath(); c.moveTo(11, -8); c.quadraticCurveTo(24, -4 + w1, 27, 8 + w1); c.stroke();
  c.beginPath(); c.moveTo(-11, -8); c.quadraticCurveTo(-23, -2 + w2, -25, 10 + w2); c.stroke();
  c.fillStyle = 'rgba(255,255,255,0.65)';
  [[27, 8 + w1], [-25, 10 + w2]].forEach(([x, y]) => { c.beginPath(); c.arc(x, y, 2.6, 0, 7); c.fill(); });
  // fins / horns
  c.fillStyle = hue;
  c.beginPath(); c.moveTo(-7, -27); c.lineTo(-17, -38); c.lineTo(-3, -33); c.closePath(); c.fill();
  c.beginPath(); c.moveTo(8, -27); c.lineTo(17, -38); c.lineTo(4, -33); c.closePath(); c.fill();
  // mask face
  c.fillStyle = '#eef6f2'; c.beginPath(); c.ellipse(1, -19, 9.5, 11, 0, 0, 7); c.fill();
  c.strokeStyle = GOLD; c.lineWidth = 1.8; c.beginPath(); c.ellipse(1, -19, 9.5, 11, 0, 0, 7); c.stroke();
  c.fillStyle = '#0d2b3e';
  c.beginPath(); c.ellipse(-2.5, -22, 2.5, 3.4, 0.3, 0, 7); c.fill();
  c.beginPath(); c.ellipse(5.5, -22, 2.5, 3.4, -0.3, 0, 7); c.fill();
  c.fillStyle = '#7fe8dc';
  c.beginPath(); c.arc(-2.5, -22, 1.1, 0, 7); c.fill();
  c.beginPath(); c.arc(5.5, -22, 1.1, 0, 7); c.fill();
  // fanged grin
  c.strokeStyle = '#0d2b3e'; c.lineWidth = 1.8;
  c.beginPath(); c.arc(1.5, -14, 5.5, 0.15 * Math.PI, 0.85 * Math.PI); c.stroke();
  c.fillStyle = '#fff';
  [[-2, -11.5], [5, -11.5]].forEach(([x, y]) => {
    c.beginPath(); c.moveTo(x - 1.6, y); c.lineTo(x + 1.6, y); c.lineTo(x, y + 4.4); c.closePath(); c.fill();
  });
  if (boss) {
    c.fillStyle = GOLD;
    c.beginPath(); c.moveTo(-11, -33);
    [-11, -6, 0, 6, 11].forEach((x, i) => { c.lineTo(x, i % 2 ? -40 : -47); c.lineTo(x + 3, -34); });
    c.closePath(); c.fill();
    c.fillStyle = '#e04f7a'; c.beginPath(); c.arc(0, -38, 3.4, 0, 7); c.fill();
    c.strokeStyle = 'rgba(255,255,255,0.75)'; c.lineWidth = 2;
    c.beginPath(); c.ellipse(0, 25, 24, 7, 0, 0, 7); c.stroke();
  }
  if (u.kind === 'eel') {
    text(c, '⚡', 14, -30, 14, '#ffe97a', 'center');
  }
  c.restore();
}

function drawPanel(c, st, t) {
  const x = 744, w = 508;
  panel(c, x, 92, w, 620);
  const foes = st.units.filter(u => !u.dead && u.side === 'enemy').length;
  text(c, 'OBJECTIVE: defeat the enemy force (' + foes + ' left) — protect Ki Dalang!', x + 16, 112, 13, '#ffd166', 'left', 'bold');
  const inspected = unitById(st, st.inspectId) || current(st);
  const actor = current(st);
  if (inspected) drawUnitCard(c, st, inspected, x + 16, 128, w - 32, t);
  // action buttons for the acting puppet
  const by = 356;
  const mine = actor && actor.side === 'player' && st.screen === 'battle';
  const role = mine ? roleOf(st, actor) : null;
  text(c, mine ? actor.name + ' acts — ' + role.role + (seaAwake(st) ? ' ≈' : ' ☀') :
    actor ? actor.name + ' (spirit) is moving…' : '', x + 16, by, 14.5, PARCH, 'left', 'bold');
  const canAttack = mine && !actor.attacked;
  const specialReady = mine && st.round >= actor.specialReadyRound;
  button(c, st, 'mode-move', x + 16, by + 16, 112, 38, '➤ Move', mine && !actor.moved, st.mode === 'move');
  button(c, st, 'mode-attack', x + 136, by + 16, 130, 38,
    '⚔ Attack (1)' + (role ? ' ' + role.dmg : ''), canAttack, st.mode === 'attack');
  button(c, st, 'mode-special', x + 274, by + 16, 218, 38,
    '✦ ' + (role ? role.specialName : 'Special') + ' (2)', canAttack && specialReady, st.mode === 'special');
  button(c, st, 'done', x + 16, by + 62, 150, 38, '✓ Done (Space)', mine, false);
  text(c, mine && !specialReady ? 'special ready round ' + actor.specialReadyRound :
    mine ? role.specialText : 'Watch the red fans — move out of marked tiles!',
    x + 178, by + 81, 12, '#b7aedd', 'left');
  // forecast / hint box
  const fy = by + 112;
  c.fillStyle = 'rgba(255,255,255,0.05)'; rr(c, x + 16, fy, w - 32, 58, 9); c.fill();
  c.strokeStyle = 'rgba(232,177,60,0.30)'; rr(c, x + 16, fy, w - 32, 58, 9); c.stroke();
  drawForecast(c, st, x + 28, fy + 8, w - 56);
  // Dalang meter + big plays
  const my = fy + 72;
  text(c, "DALANG'S GAMELAN", x + 16, my, 12, '#9fe8dd', 'left', 'bold');
  for (let i = 0; i < 6; i++) {
    const cx = x + 168 + i * 30;
    c.fillStyle = i < st.meter ? GOLD : 'rgba(255,255,255,0.14)';
    c.beginPath(); c.arc(cx, my, 11, 0, 7); c.fill();
    c.fillStyle = i < st.meter ? '#7a5410' : 'rgba(255,255,255,0.25)';
    c.beginPath(); c.arc(cx, my, 4.6, 0, 7); c.fill();
  }
  text(c, st.meter + '/6 · ♪ beat tile = +1', x + 356, my, 11.5, '#b7aedd', 'left');
  button(c, st, 'gong', x + 16, my + 16, 238, 40, '🔔 GONG SHOCK (cost 4)', st.meter >= 4 && st.screen === 'battle', st.meter >= 4);
  button(c, st, 'trap', x + 266, my + 16, 226, 40,
    st.trapUsed ? '🌊 Wave Trap used' : '🌊 Wave Trap (1/battle)', !st.trapUsed && st.screen === 'battle', st.mode === 'trap');
  // log
  const ly = my + 72;
  text(c, 'STORY SO FAR', x + 16, ly, 11, '#9fe8dd', 'left', 'bold');
  st.log.slice(0, 3).forEach((msg, i) =>
    wrap(c, '• ' + msg, x + 16, ly + 18 + i * 33, w - 32, 15, 12.5, i === 0 ? PARCH : '#9d95c4'));
  text(c, 'Click select / move / attack · Arrows+Enter · Tab next puppet · 1/2 attack/special · Space done · H help · P pause · M mute · R restart',
    28, 700, 12, '#8d86b3', 'left');
}

function drawUnitCard(c, st, u, x, y, w, t) {
  c.fillStyle = 'rgba(255,255,255,0.05)'; rr(c, x, y, w, 214, 10); c.fill();
  c.strokeStyle = 'rgba(232,177,60,0.30)'; rr(c, x, y, w, 214, 10); c.stroke();
  c.fillStyle = u.def.hue; c.beginPath(); c.arc(x + 26, y + 28, 17, 0, 7); c.fill();
  text(c, u.name[0], x + 26, y + 29, 19, INK, 'center', 'bold', 'Georgia, serif');
  text(c, u.name + ' — ' + u.def.title, x + 52, y + 20, 18, PARCH, 'left', 'bold');
  const anchorNote = isAnchored(st, u) ? '⚓ anchored (no drift)' : 'unanchored (drift shoves)';
  text(c, (u.side === 'player' ? 'Wayang puppet' : 'Sea-spirit') + ' · ' + anchorNote +
    (flooded(st, u.x, u.y) ? ' · in floodwater' : ''), x + 52, y + 40, 12, '#b7aedd', 'left');
  // HP bar
  c.fillStyle = 'rgba(255,255,255,0.16)'; rr(c, x + 16, y + 56, w - 110, 15, 6); c.fill();
  c.fillStyle = u.hp / u.maxHp > 0.35 ? '#7fd069' : RED;
  rr(c, x + 16, y + 56, (w - 110) * Math.max(0, u.hp / u.maxHp), 15, 6); c.fill();
  text(c, 'HP ' + u.hp + '/' + u.maxHp + (u.shield ? '  🛡' + u.shield : ''), x + w - 16, y + 64, 13.5, '#fff', 'right', 'bold');
  if (u.side === 'player') {
    // both faces of the puppet; the awake one glows
    const faces = [
      { tag: '☀ LAND ROLE', r: u.def.land, awake: !seaAwake(st), col: '#ffd166' },
      { tag: '≈ SEA ROLE', r: u.def.sea, awake: seaAwake(st), col: '#7fe8dc' },
    ];
    faces.forEach((f, i) => {
      const fx = x + 16 + i * ((w - 32) / 2 + 4), fw = (w - 32) / 2 - 4;
      c.fillStyle = f.awake ? 'rgba(232,177,60,0.16)' : 'rgba(255,255,255,0.04)';
      rr(c, fx, y + 82, fw, 118, 9); c.fill();
      c.strokeStyle = f.awake ? GOLD : 'rgba(255,255,255,0.16)'; c.lineWidth = f.awake ? 2.4 : 1.2;
      rr(c, fx, y + 82, fw, 118, 9); c.stroke();
      text(c, f.tag, fx + 12, y + 98, 11, f.col, 'left', 'bold');
      if (f.awake) text(c, '● AWAKE', fx + fw - 12, y + 98, 11, GOLD, 'right', 'bold');
      text(c, f.r.role, fx + 12, y + 118, 16.5, f.awake ? '#fff' : '#a49cc8', 'left', 'bold');
      text(c, 'Move ' + f.r.move + '   Range ' + f.r.range + '   Damage ' + f.r.dmg, fx + 12, y + 140, 12.5, f.awake ? PARCH : '#8d86b3', 'left');
      text(c, '✦ ' + f.r.specialName, fx + 12, y + 160, 12.5, f.awake ? '#ffd166' : '#8d86b3', 'left', 'bold');
      wrap(c, f.r.specialText, fx + 12, y + 178, fw - 24, 14, 11.5, f.awake ? '#d8d0f2' : '#76709c');
    });
  } else {
    const d = u.def;
    const shapeName = { single: 'marks 1 tile', cross: 'marks a CROSS of 5 tiles', line: 'marks a LINE of 3 tiles' }[d.shape];
    text(c, 'Move ' + d.move + '   Mark range ' + d.range + '   Strike damage ' + d.dmg, x + 16, y + 92, 14, PARCH, 'left', 'bold');
    wrap(c, 'It never hits instantly: it ' + shapeName + ' with a red fan glyph, and the strike lands at the start of its NEXT turn. Kill it, stun it (Thunderclap / Wave Trap) or shove it (Gong Shock) to cancel the mark — or simply step out of the red.',
      x + 16, y + 116, w - 32, 17, 13, '#d8d0f2');
    if (d.boss) text(c, '👑 BOSS: her presence floods one extra row of the board!', x + 16, y + 186, 13, '#ff9ecb', 'left', 'bold');
  }
}

function drawForecast(c, st, x, y, w) {
  const actor = current(st);
  const hoverUnit = st.hover ? unitAt(st, st.hover.x, st.hover.y) : null;
  const target = st.forecastTarget ? unitById(st, st.forecastTarget) : hoverUnit;
  if (actor && actor.side === 'player' && target && !target.dead &&
      (st.mode === 'attack' || st.mode === 'special' || st.forecastTarget)) {
    const bonus = st.mode === 'special' && roleOf(st, actor).special === 'pierce' ? 3 : 0;
    if (target.side === 'enemy') {
      const f = forecast(st, actor, target, bonus);
      text(c, 'FORECAST: ' + actor.name + ' (' + roleOf(st, actor).role + ') → ' + target.name +
        ':  ' + f.dmg + ' damage, HP ' + target.hp + ' → ' + Math.max(0, target.hp - f.hpLoss) +
        (f.lethal ? '  ☠ LETHAL!' : ''), x, y + 10, 14, f.lethal ? '#ff9ecb' : '#ffd166', 'left', 'bold');
      text(c, f.notes.length ? f.notes.join(' · ') : 'Click the foe again / press Enter to confirm the strike.',
        x, y + 32, 12, '#b7aedd', 'left');
      return;
    }
    if (target.side === 'player' && roleOf(st, actor).special === 'heal') {
      text(c, 'FORECAST: Healing Current restores ' + Math.min(7, target.maxHp - target.hp) +
        ' HP to ' + target.name + ' (' + target.hp + ' → ' + Math.min(target.maxHp, target.hp + 7) + ').',
        x, y + 10, 14, '#7fe8dc', 'left', 'bold');
      return;
    }
  }
  const hints = {
    move: 'Blue tiles = movement range. Flooded tiles cost land roles 2 to wade; sea roles swim for 1. ⚓ bamboo/coral anchors you against drift.',
    attack: 'Red diamond = attack range. Hover a foe for the damage forecast, click to strike. Spirits answer with telegraphs, not counters.',
    special: 'Purple = special range. Specials recharge in 2 rounds. Stun and shove cancel a spirit\'s telegraphed strike.',
    trap: 'Wave Trap: pick any tile. On the next spirit turn, spirits on/around it take 6 damage, are stunned, and lose their marks.',
  };
  wrap(c, hints[st.mode] || hints.move, x, y + 8, w, 16, 12.5, '#cfc6ea');
}

function drawEffects(c, st, t) {
  st.effects = st.effects.filter(e => t - e.t0 < 1500);
  for (const e of st.effects) {
    const age = (t - e.t0) / 1000;
    const [cx, cy] = e.x != null ? tileCenter(e.x, e.y) : [W / 2, H / 2];
    c.save();
    if (e.type === 'hit' || e.type === 'heal') {
      c.globalAlpha = Math.max(0, 1 - age / 1.1);
      text(c, e.text || '', cx, cy - 34 - age * 34, 19, e.type === 'heal' ? '#7fe8dc' : '#ffb3ba', 'center', 'bold');
    } else if (e.type === 'slash') {
      const [fx2, fy2] = tileCenter(e.fromX, e.fromY);
      c.globalAlpha = Math.max(0, 1 - age * 2.2);
      c.strokeStyle = '#ffe9b0'; c.lineWidth = 4; c.lineCap = 'round';
      c.beginPath(); c.moveTo(fx2, fy2 - 14); c.quadraticCurveTo((fx2 + cx) / 2, Math.min(fy2, cy) - 46, cx, cy - 12); c.stroke();
      c.strokeStyle = GOLD; c.lineWidth = 2.4;
      c.beginPath(); c.arc(cx, cy - 8, 22, -2.4 + age * 5, -0.6 + age * 5); c.stroke();
    } else if (e.type === 'burst') {
      c.globalAlpha = Math.max(0, 1 - age * 1.6);
      for (let i = 0; i < 10; i++) {
        const a = i / 10 * Math.PI * 2, r = 8 + age * 46;
        c.fillStyle = i % 2 ? '#ffd166' : RED;
        c.beginPath(); c.arc(cx + Math.cos(a) * r, cy + Math.sin(a) * r * 0.8, 4.4 - age * 2.4, 0, 7); c.fill();
      }
      c.strokeStyle = RED; c.lineWidth = 3;
      c.beginPath(); c.arc(cx, cy, 12 + age * 40, 0, 7); c.stroke();
    } else if (e.type === 'ring' || e.type === 'gong') {
      const maxR = e.type === 'gong' ? 560 : 60;
      c.globalAlpha = Math.max(0, 0.85 - age * 0.8);
      for (let i = 0; i < 3; i++) {
        const r = (age * maxR) - i * 46;
        if (r <= 0) continue;
        c.strokeStyle = e.color || GOLD; c.lineWidth = 3.4 - i * 0.8;
        c.beginPath(); c.ellipse(cx, cy, r, r * 0.62, 0, 0, 7); c.stroke();
      }
    } else if (e.type === 'ripple' || e.type === 'mark') {
      c.globalAlpha = Math.max(0, 0.9 - age * 1.4);
      c.strokeStyle = e.type === 'mark' ? RED : '#7fe8dc'; c.lineWidth = 2.6;
      c.beginPath(); c.ellipse(cx, cy + 16, 12 + age * 30, 5 + age * 11, 0, 0, 7); c.stroke();
    } else if (e.type === 'bolt') {
      c.globalAlpha = Math.max(0, 1 - age * 2.4);
      c.strokeStyle = '#ffe97a'; c.lineWidth = 4; c.lineJoin = 'round';
      c.beginPath(); c.moveTo(cx + 8, cy - 88); c.lineTo(cx - 7, cy - 44); c.lineTo(cx + 6, cy - 42); c.lineTo(cx - 5, cy - 6); c.stroke();
    } else if (e.type === 'poof') {
      c.globalAlpha = Math.max(0, 0.9 - age);
      for (let i = 0; i < 12; i++) {
        const a = hash(i * 7 + e.x) * 6.28, r = age * (30 + hash(i) * 40);
        c.fillStyle = '#cfd8ff';
        c.beginPath(); c.arc(cx + Math.cos(a) * r, cy - 8 + Math.sin(a) * r * 0.7 - age * 22, 5 - age * 3, 0, 7); c.fill();
      }
    }
    c.restore();
  }
}

function drawBanner(c, st, now) {
  const age = (now - st.banner.t0) / 1000;
  if (age > 2.6) { if (!st.shot) st.banner = null; return; }
  const a = age < 0.18 ? age / 0.18 : age > 2.1 ? (2.6 - age) / 0.5 : 1;
  c.save(); c.globalAlpha = Math.max(0, Math.min(1, a));
  const w = 560, x = BOARD.x + COLS * BOARD.tile / 2 - w / 2, y = 196;
  panel(c, x, y, w, 76);
  text(c, st.banner.text, x + w / 2, y + 28, 30, GOLD, 'center', 'bold', 'Georgia, serif');
  if (st.banner.sub) text(c, st.banner.sub, x + w / 2, y + 56, 13.5, PARCH, 'center');
  c.restore();
}

function drawCallouts(c, st) {
  (st.callouts || []).forEach(co => {
    c.font = 'bold 13px "Segoe UI", system-ui, sans-serif';
    const w = c.measureText(co.text).width + 22;
    c.fillStyle = 'rgba(10,8,28,0.92)'; rr(c, co.x, co.y, w, 30, 8); c.fill();
    c.strokeStyle = GOLD; c.lineWidth = 1.8; rr(c, co.x, co.y, w, 30, 8); c.stroke();
    text(c, co.text, co.x + w / 2, co.y + 16, 13, '#ffe9b0', 'center', 'bold');
    if (co.tx != null) {
      c.strokeStyle = 'rgba(232,177,60,0.85)'; c.lineWidth = 2; c.setLineDash([4, 4]);
      c.beginPath(); c.moveTo(co.x + w / 2, co.y + 30); c.lineTo(co.tx, co.ty); c.stroke(); c.setLineDash([]);
      c.fillStyle = GOLD; c.beginPath(); c.arc(co.tx, co.ty, 4, 0, 7); c.fill();
    }
  });
}

function drawTitle(c, st, t) {
  // a little stage scene behind the title: board silhouette + puppets
  c.fillStyle = 'rgba(16,12,40,0.55)'; rr(c, 240, 516, 800, 150, 16); c.fill();
  c.strokeStyle = LINE; rr(c, 240, 516, 800, 150, 16); c.stroke();
  text(c, 'PAPAN PASANG', W / 2, 118, 76, GOLD, 'center', 'bold', 'Georgia, serif');
  text(c, '— Wayang Tide Tactics —', W / 2, 168, 26, PARCH, 'center', 'italic', 'Georgia, serif');
  wrap(c, 'A wayang shadow-puppet troupe battles sea-spirits on a tidal stage-board that floods, drains and shoves everyone around. Win by reading the tide and the red marks — not by trading blows.',
    W / 2, 206, 860, 21, 15.5, '#d8d0f2', 'center');
  const cards = [
    ['🌊 TIDE BOARD', '4-phase tide floods rows each round; unanchored units DRIFT with the current. ⚓ coral & bamboo anchor you.'],
    ['☀≈ ROLE SWAP', 'Every puppet has a LAND role and a SEA role — spearman ⇄ harpooner, shield ⇄ healer. The water decides who wakes.'],
    ['🪭 TELEGRAPHED STRIKES', 'Spirits mark tiles a round ahead. Step out, stun, shove or slay the marker before the fan falls.'],
    ['🔔 DALANG’S GAMELAN', 'End turns on ♪ beat tiles to charge the meter, then GONG SHOCK every spirit out of its mark.'],
  ];
  cards.forEach(([title, body], i) => {
    const x = 70 + i * 295, y = 268;
    panel(c, x, y, 275, 150);
    text(c, title, x + 137, y + 30, 16, '#ffd166', 'center', 'bold');
    wrap(c, body, x + 137, y + 62, 243, 18, 13, '#d8d0f2', 'center');
  });
  button(c, st, 'play', W / 2 - 170, 448, 340, 58, '▶  BEGIN THE PERFORMANCE', true, true);
  text(c, '3 battles · Tidal Village → Flooded Night Market → Volcano Shore (boss: Ratu Ombak, the Tide Queen)',
    W / 2, 540, 14.5, PARCH, 'center', 'bold');
  text(c, 'Mouse: click to select / move / attack    ·    Arrows + Enter    ·    Tab next puppet    ·    1 attack · 2 special · Space done',
    W / 2, 572, 13.5, '#b7aedd', 'center');
  text(c, 'H help · P pause · M mute · R restart battle        Protect Ki Dalang — if the puppet-master falls, the screen falls.',
    W / 2, 598, 13.5, '#b7aedd', 'center');
  if (st.stars.some(s => s)) {
    text(c, 'Campaign stars so far: ' + st.stars.map(s => '★'.repeat(s || 0) + '☆'.repeat(3 - (s || 0))).join('   '),
      W / 2, 634, 15, GOLD, 'center', 'bold');
  }
}

function drawHelp(c, st) {
  c.fillStyle = 'rgba(6,5,20,0.72)'; c.fillRect(0, 0, W, H);
  panel(c, 190, 56, 900, 608);
  text(c, 'HOW TO PLAY — PAPAN PASANG', W / 2, 96, 28, GOLD, 'center', 'bold', 'Georgia, serif');
  const lines = [
    ['Goal', 'Defeat the whole enemy force on each map. You lose if the troupe is wiped out or Ki Dalang falls. Earn up to ★★★ per battle (win, no deaths, beat the round par).'],
    ['Turn order', 'Units act in initiative order (strip above the board). On a puppet’s turn: move (blue tiles), then attack (1) or use its special (2), then Done (Space). Tab jumps to the next puppet.'],
    ['🌊 Tide & drift', 'Each round the tide turns: LOW → RISING → HIGH → FALLING. Flooded rows grow/shrink, and when the current runs, every unanchored unit drifts 1 tile (arrow badges preview it). ⚓ coral, bamboo, stalls and volcano rock anchor you. Bamboo also gives -1 damage taken.'],
    ['☀≈ Role swap', 'RISING/HIGH tide wakes SEA roles; LOW/FALLING wakes LAND roles. Move, range, damage and special all change — the unit card shows both faces. Sea roles swim (flood costs 1) and deal +1 damage standing in water; land roles wade (flood costs 2).'],
    ['🪭 Telegraphs', 'Spirits never hit instantly. They move and mark tiles with a red fan; the strike lands at the start of their next turn. Dodge it, or cancel it by killing, stunning (Thunderclap, Wave Trap) or shoving (Gong Shock) the marker. The dashed line shows whose mark it is.'],
    ['🔔 Gamelan meter', 'Ending a puppet’s turn on a glowing ♪ beat tile charges +1 meter (max 6). Spend 4 on GONG SHOCK: every spirit is shoved 1 tile from Ki Dalang, loses its mark, and takes damage if slammed into rock or deep water. You also get one Wave Trap per battle.'],
    ['Controls', 'Mouse click select/move/attack · Arrows + Enter · Tab cycle · 1 attack · 2 special · Space done · Esc cancel · H help · P pause · M mute · R restart.'],
  ];
  let y = 136;
  lines.forEach(([h, body]) => {
    text(c, h, 226, y, 15, '#ffd166', 'left', 'bold');
    y = wrap(c, body, 226, y + 20, 828, 17.5, 13.5, '#e6defa') + 34;
  });
  button(c, st, 'close-help', W / 2 - 110, 600, 220, 44, 'Close (H)', true, true);
}

function drawPause(c, st) {
  c.fillStyle = 'rgba(6,5,20,0.66)'; c.fillRect(0, 0, W, H);
  panel(c, W / 2 - 220, 240, 440, 220);
  text(c, '❚❚ PAUSED', W / 2, 300, 34, GOLD, 'center', 'bold', 'Georgia, serif');
  text(c, 'The dalang holds the story still…', W / 2, 340, 15, PARCH, 'center', 'italic', 'Georgia, serif');
  button(c, st, 'pause', W / 2 - 110, 372, 220, 46, '▶ Resume (P)', true, true);
}

function drawLedger(c, st, t) {
  c.fillStyle = 'rgba(6,5,20,0.58)'; c.fillRect(0, 0, W, H);
  const r = st.result || { win: true, stars: 3, rounds: 5, par: 6, deaths: 0 };
  const campaign = st.screen === 'campaign';
  panel(c, W / 2 - 330, 120, 660, 470);
  text(c, campaign ? '🌋 THE TIDE QUEEN FALLS!' : r.win ? '🏮 VICTORY!' : '🌑 THE SCREEN FALLS',
    W / 2, 172, 38, r.win ? GOLD : '#ff9ecb', 'center', 'bold', 'Georgia, serif');
  text(c, campaign ? 'Ratu Ombak dissolves into foam. The village stage is safe, and the gamelan plays on.'
    : r.win ? BATTLES[st.battleIdx].name + ' — the spirits are driven back to the deep.'
    : 'The sea keeps this stage… for now. Read the marks, ride the tide, try again.',
    W / 2, 212, 15, PARCH, 'center');
  // stars
  for (let i = 0; i < 3; i++) {
    const x = W / 2 - 90 + i * 90, y = 282, earned = r.win && i < r.stars;
    const pop = st.shot ? 1 : Math.min(1, Math.max(0, (t - (st.ledgerAt || t)) / 350 - i * 0.35));
    c.save(); c.translate(x, y); c.scale(0.6 + 0.4 * pop, 0.6 + 0.4 * pop);
    text(c, earned ? '★' : '☆', 0, 0, 72, earned ? GOLD : '#5c5484', 'center', 'bold');
    c.restore();
  }
  const rows = [
    ['Battle', BATTLES[st.battleIdx].name],
    ['Rounds taken', r.rounds + '  (par ' + (r.par || BATTLES[st.battleIdx].par) + (r.rounds <= (r.par || 99) ? ' — swift! ★' : '') + ')'],
    ['Puppets lost', r.deaths === 0 ? 'none — flawless ★' : String(r.deaths)],
    ['Campaign stars', st.stars.map((s, i) => 'B' + (i + 1) + ' ' + '★'.repeat(s || 0) + '☆'.repeat(3 - (s || 0))).join('    ') +
      '   = ' + st.stars.reduce((a, b) => a + (b || 0), 0) + '/9'],
  ];
  rows.forEach(([k, v], i) => {
    const y = 348 + i * 34;
    text(c, k, W / 2 - 260, y, 14.5, '#9fe8dd', 'left', 'bold');
    text(c, v, W / 2 + 260, y, 14.5, PARCH, 'right');
    c.strokeStyle = 'rgba(232,177,60,0.18)'; c.beginPath();
    c.moveTo(W / 2 - 260, y + 16); c.lineTo(W / 2 + 260, y + 16); c.stroke();
  });
  if (r.win && !campaign) button(c, st, 'next', W / 2 - 260, 500, 250, 52, '▶ Next Battle', true, true);
  if (campaign) button(c, st, 'again', W / 2 - 260, 500, 250, 52, '↻ Play Campaign Again', true, true);
  if (!r.win) button(c, st, 'retry', W / 2 - 260, 500, 250, 52, '↻ Retry Battle', true, true);
  button(c, st, 'menu', W / 2 + 10, 500, 250, 52, '🏮 Title Screen', true, false);
}
