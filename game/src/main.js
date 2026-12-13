// Boot, input and the frame loop for PAPAN PASANG.
// Mouse: click to select / move / attack. Keyboard: arrows + Enter, Tab to
// cycle puppets, 1 attack, 2 special, Space done, H help, P pause, M mute,
// R restart. Enemy turns run on a short timer so telegraphs are readable.
import {
  newState, startBattle, current, unitAt, unitById, moveRange, doMove,
  doAttack, doSpecial, specialTargets, specialIsInstant, targetsInRange,
  attackRangeOf, roleOf, endUnitTurn, aiAct, gongShock, placeTrap, COLS, ROWS,
} from './world.js';
import { draw, BOARD, W, H } from './render.js';
import { setupShot } from './shots.js';
import { ensureAudio, setMuted, sfx } from './audio.js';

const params = new URLSearchParams(location.search);
const seed = parseInt(params.get('seed') || '12345', 10) || 12345;
const st = newState(seed);
st.mouse = { x: -99, y: -99 };
st.inspectId = null;
st.forecastTarget = null;
if (params.get('shot')) setupShot(st, params.get('shot'));

const canvas = document.getElementById('stage');
const ctx = canvas.getContext('2d');

function fit() {
  const scale = Math.min(innerWidth / W, innerHeight / H);
  canvas.style.width = Math.floor(W * scale) + 'px';
  canvas.style.height = Math.floor(H * scale) + 'px';
}
addEventListener('resize', fit);
fit();

function toGame(ev) {
  const r = canvas.getBoundingClientRect();
  return {
    x: (ev.clientX - r.left) * W / r.width,
    y: (ev.clientY - r.top) * H / r.height,
  };
}
function tileFrom(p) {
  const x = Math.floor((p.x - BOARD.x) / BOARD.tile);
  const y = Math.floor((p.y - BOARD.y) / BOARD.tile);
  return (x >= 0 && y >= 0 && x < COLS && y < ROWS) ? { x, y } : null;
}

let lastScreen = st.screen, lastPhase = st.phase, lastMarks = 0, lastMeter = st.meter;
function watchEvents() {
  if (st.screen !== lastScreen) {
    if (st.screen === 'victory' || st.screen === 'campaign') { sfx('win'); st.ledgerAt = performance.now(); }
    if (st.screen === 'defeat') { sfx('lose'); st.ledgerAt = performance.now(); }
    lastScreen = st.screen;
  }
  if (st.phase !== lastPhase && st.screen === 'battle') { sfx('tide'); lastPhase = st.phase; }
  if (st.telegraphs.length > lastMarks) sfx('mark');
  lastMarks = st.telegraphs.length;
  if (st.meter > lastMeter) sfx('beat');
  lastMeter = st.meter;
}

function afterAction(actor) {
  // auto-finish when the puppet has both moved and struck (surf re-opens move)
  if (st.screen !== 'battle' || current(st) !== actor) return;
  if (actor.attacked && actor.moved) { endUnitTurn(st, actor); sfx('turn', 0); }
  else if (actor.attacked && !actor.moved) st.mode = 'move';
  else if (actor.moved && !actor.attacked) st.mode = 'attack';
}

function clickTile(tile) {
  if (st.screen !== 'battle' || st.paused || st.help) return;
  st.cursor = { ...tile };
  const actor = current(st);
  const clicked = unitAt(st, tile.x, tile.y);
  if (clicked) st.inspectId = clicked.uid;
  if (!actor || actor.side !== 'player') return;
  if (st.mode === 'trap') {
    if (placeTrap(st, tile.x, tile.y)) { sfx('splash'); st.mode = actor.moved ? 'attack' : 'move'; }
    return;
  }
  if (clicked && clicked !== actor) {
    if (st.mode === 'special' && !actor.attacked &&
        specialTargets(st, actor).includes(clicked) &&
        st.round >= actor.specialReadyRound) {
      doSpecial(st, actor, clicked);
      sfx(roleOf(st, actor).special === 'heal' ? 'heal' : 'attack');
      afterAction(actor);
      return;
    }
    if (clicked.side === 'enemy' && !actor.attacked &&
        targetsInRange(st, actor, attackRangeOf(st, actor), 'enemy').includes(clicked)) {
      doAttack(st, actor, clicked);
      sfx('attack'); setTimeout(() => sfx('hit'), 90);
      afterAction(actor);
      return;
    }
    sfx('select');
    return;
  }
  if (clicked === actor) { st.mode = actor.moved ? 'attack' : 'move'; sfx('select'); return; }
  if (!actor.moved) {
    const range = moveRange(st, actor, actor.surfBudget != null ? actor.surfBudget : undefined);
    if (range.has(tile.x + ',' + tile.y)) {
      doMove(st, actor, tile.x, tile.y);
      actor.surfBudget = null;
      sfx('move');
      afterAction(actor);
      return;
    }
  }
  sfx('error');
}

function pressButton(id) {
  const actor = current(st);
  switch (id) {
    case 'play': startBattle(st, 0); sfx('gong'); break;
    case 'help': st.help = true; break;
    case 'close-help': st.help = false; break;
    case 'pause': st.paused = !st.paused; break;
    case 'mute': st.muted = !st.muted; setMuted(st.muted); break;
    case 'mode-move': st.mode = 'move'; sfx('select'); break;
    case 'mode-attack': st.mode = 'attack'; sfx('select'); break;
    case 'mode-special': {
      if (actor && actor.side === 'player' && specialIsInstant(actor) &&
          ['brace', 'crescendo', 'twirl', 'surf'].includes(roleOf(st, actor).special)) {
        doSpecial(st, actor, null);
        sfx(roleOf(st, actor).special === 'crescendo' ? 'beat' : 'attack');
        afterAction(actor);
      } else { st.mode = 'special'; sfx('select'); }
      break;
    }
    case 'done':
      if (actor && actor.side === 'player') { endUnitTurn(st, actor); sfx('turn', 0); }
      break;
    case 'gong': if (gongShock(st)) sfx('gong'); break;
    case 'trap': st.mode = st.mode === 'trap' ? 'move' : 'trap'; sfx('select'); break;
    case 'next': startBattle(st, Math.min(2, st.battleIdx + 1)); sfx('gong'); break;
    case 'retry': startBattle(st, st.battleIdx); sfx('gong'); break;
    case 'again': st.stars = []; startBattle(st, 0); sfx('gong'); break;
    case 'menu': st.screen = 'title'; st.banner = null; break;
  }
  const cur = current(st);
  if (cur) st.inspectId = st.inspectId && unitById(st, st.inspectId) && !unitById(st, st.inspectId).dead
    ? st.inspectId : cur.uid;
}

canvas.addEventListener('pointermove', ev => {
  const p = toGame(ev);
  st.mouse = p;
  st.hover = tileFrom(p);
});
canvas.addEventListener('pointerdown', ev => {
  ensureAudio();
  const p = toGame(ev);
  st.mouse = p;
  const btn = (st.buttons || []).find(b => b.enabled &&
    p.x >= b.x && p.x <= b.x + b.w && p.y >= b.y && p.y <= b.y + b.h);
  if (btn) { pressButton(btn.id); return; }
  if (st.help) { st.help = false; return; }
  const tile = tileFrom(p);
  if (tile) clickTile(tile);
});

addEventListener('keydown', ev => {
  ensureAudio();
  const k = ev.key.toLowerCase();
  if (k === 'tab') {
    ev.preventDefault();
    const puppets = st.units.filter(u => !u.dead && u.side === 'player');
    if (puppets.length) {
      const i = puppets.findIndex(u => u.uid === st.inspectId);
      const next = puppets[(i + 1) % puppets.length];
      st.inspectId = next.uid;
      st.cursor = { x: next.x, y: next.y };
      sfx('select');
    }
    return;
  }
  if (k === 'h') { st.help = !st.help; return; }
  if (k === 'm') { pressButton('mute'); return; }
  if (st.screen === 'title' && (k === ' ' || k === 'enter')) { pressButton('play'); return; }
  if (k === 'p') { pressButton('pause'); return; }
  if (k === 'r' && st.screen !== 'title') { startBattle(st, st.battleIdx); sfx('gong'); return; }
  if (st.help || st.paused) return;
  if (k.startsWith('arrow')) {
    ev.preventDefault();
    const d = { arrowleft: [-1, 0], arrowright: [1, 0], arrowup: [0, -1], arrowdown: [0, 1] }[k];
    st.cursor.x = Math.max(0, Math.min(COLS - 1, st.cursor.x + d[0]));
    st.cursor.y = Math.max(0, Math.min(ROWS - 1, st.cursor.y + d[1]));
    st.hover = { ...st.cursor };
    const u = unitAt(st, st.cursor.x, st.cursor.y);
    if (u) st.inspectId = u.uid;
    return;
  }
  if (k === 'enter') { clickTile({ ...st.cursor }); return; }
  if (k === '1') pressButton('mode-attack');
  else if (k === '2') pressButton('mode-special');
  else if (k === ' ') { ev.preventDefault(); pressButton('done'); }
  else if (k === 'escape') st.mode = 'move';
});

function frame(now) {
  if (!st.shot && !st.paused && !st.help && st.screen === 'battle' &&
      st.pendingAI && now >= st.pendingAI) {
    st.pendingAI = 0;
    if (st.aiStep === 'skip') {
      const u = current(st);
      if (u) endUnitTurn(st, u);
    } else {
      aiAct(st);
    }
    const cur = current(st);
    if (cur && cur.side === 'player') { st.inspectId = cur.uid; sfx('turn', 1); }
  }
  watchEvents();
  draw(ctx, st, now);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
