// PAPAN PASANG — Wayang Tide Tactics: game state, rules and enemy AI.
// A wayang troupe fights sea-spirits on a tidal stage-board. Four systems
// interlock: the tide floods/drains rows and drifts unanchored units, every
// puppet swaps between a LAND role and a SEA role with the water, enemies
// telegraph their strikes one round ahead, and beat tiles charge the
// Dalang's gamelan meter for a board-wide Gong Shock.

export const COLS = 10;
export const ROWS = 7;

// Tide cycle. `level` = flooded rows counted from the bottom (the sea side).
// `drift` is applied to every unanchored unit when the phase begins.
// Sea roles wake while the water is coming in or full (Rising / High).
export const PHASES = [
  { name: 'LOW TIDE', short: 'LOW', level: 1, sea: false, drift: [0, 0], icon: '◐' },
  { name: 'RISING TIDE', short: 'RISING', level: 2, sea: true, drift: [1, 0], icon: '▲' },
  { name: 'HIGH TIDE', short: 'HIGH', level: 4, sea: true, drift: [0, -1], icon: '●' },
  { name: 'FALLING TIDE', short: 'FALLING', level: 2, sea: false, drift: [-1, 0], icon: '▼' },
];

export function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// The troupe. Each puppet carries two faces; the tide decides which is awake.
// land/sea: { role, move, range, dmg, special, specialName, specialText }
export const TROUPE = [
  {
    id: 'sena', name: 'Sena', title: 'the Spear', hp: 20, speed: 7, hue: '#e8b13c',
    land: { role: 'Spearman', move: 3, range: 1, dmg: 7, special: 'pierce', specialName: 'Piercing Lunge', specialText: 'Range +1, damage +3' },
    sea: { role: 'Harpooner', move: 2, range: 3, dmg: 5, special: 'reel', specialName: 'Reel In', specialText: 'Damage 4 and pull the foe 1 tile toward Sena' },
  },
  {
    id: 'bima', name: 'Bima', title: 'the Shield', hp: 28, speed: 4, hue: '#c84b31',
    land: { role: 'Shield-Bearer', move: 2, range: 1, dmg: 5, special: 'brace', specialName: 'Brace the Screen', specialText: 'Gain a 7-point shield; adjacent allies take -2' },
    sea: { role: 'Tide-Healer', move: 3, range: 2, dmg: 3, special: 'heal', specialName: 'Healing Current', specialText: 'Restore 7 HP to an ally in range 3' },
  },
  {
    id: 'nala', name: 'Nala', title: 'the Drummer', hp: 17, speed: 6, hue: '#3fa7a0',
    land: { role: 'Drummer', move: 3, range: 2, dmg: 4, special: 'crescendo', specialName: 'Crescendo', specialText: '+2 Dalang meter, right now' },
    sea: { role: 'Storm-Caller', move: 2, range: 3, dmg: 4, special: 'stun', specialName: 'Thunderclap', specialText: 'Damage 3 and STUN: cancels its telegraph' },
  },
  {
    id: 'sinta', name: 'Sinta', title: 'the Dancer', hp: 18, speed: 9, hue: '#d96ba8',
    land: { role: 'Dancer', move: 4, range: 1, dmg: 6, special: 'twirl', specialName: 'Keris Twirl', specialText: 'Hit every adjacent enemy for 4' },
    sea: { role: 'Wave-Rider', move: 5, range: 1, dmg: 7, special: 'surf', specialName: 'Surf Step', specialText: 'Move again up to 3 tiles after striking' },
  },
  {
    id: 'dalang', name: 'Ki Dalang', title: 'the Puppet-Master', hp: 16, speed: 5, hue: '#f2e3b3', dalang: true,
    land: { role: 'Dalang', move: 2, range: 1, dmg: 3, special: 'inspire', specialName: 'Inspire', specialText: 'An ally in range 3 may act again' },
    sea: { role: 'Dalang', move: 2, range: 2, dmg: 3, special: 'inspire', specialName: 'Inspire', specialText: 'An ally in range 3 may act again' },
  },
];

// Sea-spirits. They never hit instantly: on their turn they MOVE and MARK
// tiles with a red fan glyph; the strike lands at the start of their next
// turn unless the marker's owner dies, is stunned, or is shoved away.
export const SPIRITS = {
  imp: { name: 'Roh Kecil', title: 'Little Spirit', hp: 13, move: 3, range: 2, dmg: 6, speed: 8, shape: 'single', hue: '#57c7b8' },
  eel: { name: 'Belut Petir', title: 'Lightning Eel', hp: 16, move: 3, range: 3, dmg: 6, speed: 6, shape: 'line', hue: '#7fd069' },
  brute: { name: 'Raksasa Laut', title: 'Sea Giant', hp: 30, move: 2, range: 1, dmg: 10, speed: 3, shape: 'cross', hue: '#4a7fc9' },
  hag: { name: 'Nyi Roro', title: 'Reef Hag', hp: 18, move: 2, range: 3, dmg: 7, speed: 5, shape: 'single', hue: '#9b6dd6' },
  queen: { name: 'Ratu Ombak', title: 'the Tide Queen', hp: 46, move: 2, range: 3, dmg: 8, speed: 6, shape: 'cross', hue: '#e04f7a', boss: true },
};

// Terrain legend: '.' stage boards / sand, '#' coral rock (blocks, anchors),
// 'B' bamboo stage (passable, anchors, -1 damage taken), 'S' market stall
// (blocks, anchors), 'V' volcano rock (blocks, anchors).
export const BATTLES = [
  {
    name: 'Battle 1 — Tidal Village', par: 7,
    intro: 'Sea-spirits haunt the village stage. Read their red marks, ride the tide, drive them off!',
    map: [
      '..........',
      '..B....#..',
      '....##....',
      '.B......B.',
      '....B.....',
      '..#....#..',
      '..........',
    ],
    troupe: [[1, 1], [2, 3], [1, 5], [3, 2], [0, 3]],
    foes: [['imp', 8, 1], ['imp', 7, 4], ['eel', 9, 3], ['brute', 8, 5], ['imp', 6, 2]],
  },
  {
    name: 'Battle 2 — Flooded Night Market', par: 7,
    intro: 'Lanterns, stalls and rising water. The market floods fast — sea roles will wake early.',
    map: [
      '..S....S..',
      '....BB....',
      '.S......S.',
      '...S..S...',
      '..B....B..',
      '.S......S.',
      '....##....',
    ],
    troupe: [[1, 2], [2, 4], [1, 5], [3, 1], [0, 3]],
    foes: [['imp', 8, 0], ['eel', 9, 2], ['hag', 8, 4], ['brute', 7, 3], ['imp', 6, 6], ['eel', 9, 6]],
  },
  {
    name: 'Battle 3 — Volcano Shore', par: 9,
    intro: 'Ratu Ombak, the Tide Queen, floods an extra row and marks a cross of doom. End the haunting!',
    map: [
      '..V....V..',
      '....##....',
      '.B......B.',
      '...V..V...',
      '..B....B..',
      '....##....',
      '..V....V..',
    ],
    troupe: [[1, 1], [2, 3], [1, 5], [3, 2], [0, 3]],
    foes: [['queen', 8, 3], ['hag', 9, 1], ['eel', 9, 5], ['brute', 7, 2], ['imp', 7, 5], ['imp', 6, 0]],
  },
];

let uid = 1;
function makeUnit(side, def, x, y, kind) {
  return {
    uid: uid++, side, kind: kind || def.id, def, name: def.name, x, y,
    hp: def.hp, maxHp: def.hp, speed: def.speed, shield: 0, stunned: false,
    acted: false, moved: false, attacked: false, specialReadyRound: 1,
    flash: 0, lunge: 0, dead: false,
  };
}

export function newState(seed) {
  return {
    screen: 'title', battleIdx: 0, round: 1, phase: 0, units: [], order: [],
    turnIdx: 0, selectedId: null, mode: 'move', meter: 2, trapUsed: false,
    trapTile: null, telegraphs: [], log: [], stars: [], cursor: { x: 1, y: 3 },
    hover: null, effects: [], banner: null, paused: false, help: false,
    muted: false, rng: mulberry32(seed || 12345), seed: seed || 12345,
    pendingAI: 0, busyUntil: 0, shot: null, callouts: [], result: null,
    deaths: 0, startedAt: 0,
  };
}

export function startBattle(st, idx) {
  const b = BATTLES[idx];
  st.battleIdx = idx; st.round = 1; st.phase = 0; st.meter = 2;
  st.trapUsed = false; st.trapTile = null; st.telegraphs = []; st.effects = [];
  st.deaths = 0; st.result = null; st.mode = 'move'; st.screen = 'battle';
  st.units = [];
  TROUPE.forEach((def, i) => st.units.push(makeUnit('player', def, b.troupe[i][0], b.troupe[i][1])));
  b.foes.forEach(([kind, x, y]) => st.units.push(makeUnit('enemy', SPIRITS[kind], x, y, kind)));
  st.log = [b.intro];
  buildOrder(st);
  st.turnIdx = 0;
  beginTurn(st, true);
}

function buildOrder(st) {
  st.order = st.units.filter(u => !u.dead)
    .sort((a, b) => b.speed - a.speed || a.uid - b.uid).map(u => u.uid);
}

export const unitById = (st, id) => st.units.find(u => u.uid === id) || null;
export const current = st => unitById(st, st.order[st.turnIdx]);
export const terrainAt = (st, x, y) => (x < 0 || y < 0 || x >= COLS || y >= ROWS) ? '#' : BATTLES[st.battleIdx].map[y][x];
export const blocksMove = t => t === '#' || t === 'S' || t === 'V';
export const anchors = t => t === '#' || t === 'B' || t === 'S' || t === 'V';
export const unitAt = (st, x, y) => st.units.find(u => !u.dead && u.x === x && u.y === y) || null;
export const seaAwake = st => PHASES[st.phase].sea;

export function floodLevel(st) {
  let lv = PHASES[st.phase].level;
  if (st.units.some(u => !u.dead && u.def.boss)) lv += 1; // Ratu Ombak raises the sea
  return Math.min(ROWS - 1, lv);
}
export const flooded = (st, x, y) => y >= ROWS - floodLevel(st);
export const roleOf = (st, u) => (u.side === 'player' ? (seaAwake(st) ? u.def.sea : u.def.land) : null);
export const isAnchored = (st, u) => anchors(terrainAt(st, u.x, u.y));

// Gong beat tiles: three glowing tiles that slide with the tide phase.
export function beatTiles(st) {
  const base = [[2, 3], [5, 2], [7, 4]];
  return base.map(([x, y]) => [(x + st.phase) % COLS, y])
    .filter(([x, y]) => !blocksMove(terrainAt(st, x, y)));
}
export const onBeat = (st, u) => beatTiles(st).some(([x, y]) => x === u.x && y === u.y);

function log(st, msg) { st.log.unshift(msg); st.log = st.log.slice(0, 4); }
function fx(st, e) { e.t0 = performance.now(); st.effects.push(e); }
export function banner(st, text, sub) { st.banner = { text, sub: sub || '', t0: performance.now() }; }

// BFS movement range. Flooded tiles cost 2 for land roles (wading), 1 for
// sea roles and spirits (they swim). Returns Map "x,y" -> cost.
export function moveRange(st, u, budget) {
  const role = roleOf(st, u);
  const sea = u.side === 'enemy' || seaAwake(st);
  const limit = budget != null ? budget : (role ? role.move : u.def.move);
  const seen = new Map([[u.x + ',' + u.y, 0]]);
  const q = [[u.x, u.y, 0]];
  while (q.length) {
    const [x, y, c] = q.shift();
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = x + dx, ny = y + dy;
      if (nx < 0 || ny < 0 || nx >= COLS || ny >= ROWS) continue;
      if (blocksMove(terrainAt(st, nx, ny))) continue;
      const occ = unitAt(st, nx, ny);
      if (occ && occ !== u) continue;
      const step = flooded(st, nx, ny) && !sea ? 2 : 1;
      const nc = c + step;
      if (nc > limit) continue;
      const k = nx + ',' + ny;
      if (seen.has(k) && seen.get(k) <= nc) continue;
      seen.set(k, nc); q.push([nx, ny, nc]);
    }
  }
  seen.delete(u.x + ',' + u.y);
  return seen;
}

export const dist = (a, b) => Math.abs(a.x - b.x) + Math.abs(a.y - b.y);

export function attackRangeOf(st, u) {
  const r = roleOf(st, u);
  return r ? r.range : u.def.range;
}
export function targetsInRange(st, u, range, side) {
  return st.units.filter(v => !v.dead && v.side === side && dist(u, v) <= range);
}

// Damage forecast shown before confirming: base, sea-role surf bonus,
// bamboo cover, Bima's guard aura, shield absorption, lethal?
export function forecast(st, atk, def, bonus) {
  const role = roleOf(st, atk);
  let dmg = (role ? role.dmg : atk.def.dmg) + (bonus || 0);
  const notes = [];
  if (atk.side === 'player' && seaAwake(st) && flooded(st, atk.x, atk.y)) { dmg += 1; notes.push('+1 surf bonus (sea role in water)'); }
  if (terrainAt(st, def.x, def.y) === 'B') { dmg -= 1; notes.push('-1 bamboo stage cover'); }
  if (def.side === 'player' && !seaAwake(st)) {
    const bima = st.units.find(u => !u.dead && u.kind === 'bima');
    if (bima && bima !== def && dist(bima, def) === 1) { dmg -= 2; notes.push("-2 Bima's guard aura"); }
  }
  dmg = Math.max(1, dmg);
  const throughShield = Math.max(0, dmg - def.shield);
  return { dmg, hpLoss: throughShield, lethal: throughShield >= def.hp, notes };
}

export function dealDamage(st, def, amount, sourceName) {
  let left = amount;
  if (def.shield > 0) { const absorbed = Math.min(def.shield, left); def.shield -= absorbed; left -= absorbed; }
  def.hp -= left; def.flash = performance.now();
  fx(st, { type: 'hit', x: def.x, y: def.y, text: '-' + amount });
  if (def.hp <= 0 && !def.dead) {
    def.dead = true; def.hp = 0;
    st.telegraphs = st.telegraphs.filter(t => t.ownerId !== def.uid);
    fx(st, { type: 'poof', x: def.x, y: def.y });
    log(st, def.name + ' is swept away' + (sourceName ? ' by ' + sourceName : '') + '!');
    if (def.side === 'player') st.deaths++;
  }
  return left;
}

function checkEnd(st) {
  if (st.screen !== 'battle') return true;
  const foes = st.units.some(u => !u.dead && u.side === 'enemy');
  const dalang = st.units.find(u => u.kind === 'dalang');
  const troupe = st.units.some(u => !u.dead && u.side === 'player');
  if (!foes) {
    const par = BATTLES[st.battleIdx].par;
    let stars = 1 + (st.deaths === 0 ? 1 : 0) + (st.round <= par ? 1 : 0);
    st.stars[st.battleIdx] = Math.max(st.stars[st.battleIdx] || 0, stars);
    st.result = { win: true, stars, rounds: st.round, par, deaths: st.deaths };
    st.screen = st.battleIdx === BATTLES.length - 1 ? 'campaign' : 'victory';
    banner(st, 'VICTORY!', BATTLES[st.battleIdx].name + ' is safe again.');
    return true;
  }
  if (!troupe || (dalang && dalang.dead)) {
    st.result = { win: false, stars: 0, rounds: st.round, deaths: st.deaths };
    st.screen = 'defeat';
    banner(st, 'THE SCREEN FALLS', dalang && dalang.dead ? 'Ki Dalang has fallen.' : 'The troupe is wiped out.');
    return true;
  }
  return false;
}

// ---- player actions -------------------------------------------------------
export function doMove(st, u, x, y) {
  u.x = x; u.y = y; u.moved = true; u.lunge = performance.now();
  fx(st, { type: 'ripple', x, y });
  if (st.trapTile && u.side === 'enemy') triggerTrap(st);
}

export function doAttack(st, u, target, bonus) {
  const f = forecast(st, u, target, bonus);
  u.attacked = true; u.lunge = performance.now();
  fx(st, { type: 'slash', x: target.x, y: target.y, fromX: u.x, fromY: u.y });
  log(st, u.name + ' (' + roleOf(st, u).role + ') strikes ' + target.name + ' for ' + f.dmg + '.');
  dealDamage(st, target, f.dmg, u.name);
  checkEnd(st);
  return f;
}

export function specialTargets(st, u) {
  const role = roleOf(st, u);
  switch (role.special) {
    case 'pierce': return targetsInRange(st, u, role.range + 1, 'enemy');
    case 'reel': case 'stun': return targetsInRange(st, u, role.range, 'enemy');
    case 'heal': return st.units.filter(v => !v.dead && v.side === 'player' && v.hp < v.maxHp && dist(u, v) <= 3);
    case 'inspire': return st.units.filter(v => !v.dead && v.side === 'player' && v !== u && v.acted && dist(u, v) <= 3);
    default: return [];
  }
}
export const specialIsInstant = u => ['brace', 'crescendo', 'twirl', 'surf'].includes(u.def.land.special) ||
  ['brace', 'crescendo', 'twirl', 'surf'].includes(u.def.sea.special);

export function doSpecial(st, u, target) {
  const role = roleOf(st, u);
  u.attacked = true; u.specialReadyRound = st.round + 2; u.lunge = performance.now();
  switch (role.special) {
    case 'pierce': {
      const f = forecast(st, u, target, 3);
      fx(st, { type: 'slash', x: target.x, y: target.y, fromX: u.x, fromY: u.y });
      log(st, u.name + ' lunges — Piercing Lunge hits ' + target.name + ' for ' + f.dmg + '!');
      dealDamage(st, target, f.dmg, u.name); break;
    }
    case 'reel': {
      fx(st, { type: 'slash', x: target.x, y: target.y, fromX: u.x, fromY: u.y });
      log(st, u.name + ' harpoons ' + target.name + ' and reels it in!');
      dealDamage(st, target, 4, u.name);
      if (!target.dead) {
        const dx = Math.sign(u.x - target.x), dy = Math.sign(u.y - target.y);
        const nx = target.x + (Math.abs(u.x - target.x) >= Math.abs(u.y - target.y) ? dx : 0);
        const ny = target.y + (Math.abs(u.x - target.x) >= Math.abs(u.y - target.y) ? 0 : dy);
        if (!unitAt(st, nx, ny) && !blocksMove(terrainAt(st, nx, ny))) { target.x = nx; target.y = ny; }
      }
      break;
    }
    case 'brace':
      u.shield += 7; fx(st, { type: 'ring', x: u.x, y: u.y, color: '#e8b13c' });
      log(st, u.name + ' braces the screen (+7 shield).'); break;
    case 'heal': {
      const amt = Math.min(7, target.maxHp - target.hp);
      target.hp += amt; fx(st, { type: 'heal', x: target.x, y: target.y, text: '+' + amt });
      log(st, u.name + "'s Healing Current restores " + amt + ' HP to ' + target.name + '.'); break;
    }
    case 'crescendo':
      st.meter = Math.min(6, st.meter + 2); fx(st, { type: 'ring', x: u.x, y: u.y, color: '#3fa7a0' });
      log(st, u.name + ' plays a Crescendo — Dalang meter +2.'); break;
    case 'stun': {
      fx(st, { type: 'bolt', x: target.x, y: target.y });
      target.stunned = true;
      const had = st.telegraphs.some(t => t.ownerId === target.uid);
      st.telegraphs = st.telegraphs.filter(t => t.ownerId !== target.uid);
      log(st, u.name + "'s Thunderclap stuns " + target.name + (had ? ' — its telegraph fizzles!' : '!'));
      dealDamage(st, target, 3, u.name); break;
    }
    case 'twirl': {
      fx(st, { type: 'ring', x: u.x, y: u.y, color: '#d96ba8' });
      const near = targetsInRange(st, u, 1, 'enemy');
      log(st, u.name + ' twirls her keris — ' + near.length + ' foe(s) cut for 4.');
      near.forEach(v => dealDamage(st, v, 4, u.name)); break;
    }
    case 'surf':
      u.moved = false; u.surfBudget = 3;
      fx(st, { type: 'ripple', x: u.x, y: u.y });
      log(st, u.name + ' surfs the wave — she may move again!'); break;
    case 'inspire':
      target.acted = false; target.moved = false; target.attacked = false;
      fx(st, { type: 'heal', x: target.x, y: target.y, text: 'AGAIN!' });
      log(st, 'Ki Dalang inspires ' + target.name + ' to act again!'); break;
  }
  checkEnd(st);
}

// Dalang's gamelan: spend 4 meter, shove every spirit one tile away from
// Ki Dalang. Shoved spirits lose their telegraphs; slamming into rock or
// deep water hurts.
export function gongShock(st) {
  if (st.meter < 4 || st.screen !== 'battle') return false;
  const dalang = st.units.find(u => u.kind === 'dalang' && !u.dead);
  if (!dalang) return false;
  st.meter -= 4;
  fx(st, { type: 'gong', x: dalang.x, y: dalang.y });
  banner(st, 'GONG SHOCK!', 'The great gong shoves every spirit back — telegraphs scattered!');
  log(st, 'GONG SHOCK! Every spirit is shoved; their marks scatter.');
  const foes = st.units.filter(u => !u.dead && u.side === 'enemy')
    .sort((a, b) => dist(b, dalang) - dist(a, dalang));
  for (const foe of foes) {
    const dx = Math.sign(foe.x - dalang.x), dy = Math.sign(foe.y - dalang.y);
    const horiz = Math.abs(foe.x - dalang.x) >= Math.abs(foe.y - dalang.y);
    const nx = foe.x + (horiz ? dx : 0), ny = foe.y + (horiz ? 0 : dy);
    st.telegraphs = st.telegraphs.filter(t => t.ownerId !== foe.uid);
    if (nx < 0 || ny < 0 || nx >= COLS || ny >= ROWS || blocksMove(terrainAt(st, nx, ny)) || unitAt(st, nx, ny)) {
      dealDamage(st, foe, 3, 'the gong');
      log(st, foe.name + ' slams into the stage (+3 damage).');
    } else {
      foe.x = nx; foe.y = ny; foe.lunge = performance.now();
      if (flooded(st, nx, ny)) { dealDamage(st, foe, 2, 'deep water'); log(st, foe.name + ' is shoved into deep water (+2).'); }
    }
  }
  checkEnd(st);
  return true;
}

export function placeTrap(st, x, y) {
  if (st.trapUsed) return false;
  st.trapUsed = true; st.trapTile = { x, y };
  log(st, 'Wave Trap set — it will spring on the next spirit turn.');
  fx(st, { type: 'ripple', x, y });
  return true;
}
function triggerTrap(st) {
  if (!st.trapTile) return;
  const { x, y } = st.trapTile;
  const caught = st.units.filter(u => !u.dead && u.side === 'enemy' && Math.abs(u.x - x) + Math.abs(u.y - y) <= 1);
  if (!caught.length) return;
  st.trapTile = null;
  fx(st, { type: 'gong', x, y });
  banner(st, 'WAVE TRAP!', 'The trapped wave crashes down!');
  caught.forEach(u => {
    u.stunned = true;
    st.telegraphs = st.telegraphs.filter(t => t.ownerId !== u.uid);
    dealDamage(st, u, 6, 'the Wave Trap');
  });
  log(st, 'Wave Trap springs on ' + caught.map(u => u.name).join(', ') + ' — 6 damage and stunned!');
  checkEnd(st);
}

// ---- telegraphs -----------------------------------------------------------
function shapeTiles(shape, x, y, from) {
  if (shape === 'cross') return [[x, y], [x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]]
    .filter(([a, b]) => a >= 0 && b >= 0 && a < COLS && b < ROWS);
  if (shape === 'line') {
    const dx = Math.sign(x - from.x), dy = Math.sign(y - from.y);
    const horiz = Math.abs(x - from.x) >= Math.abs(y - from.y);
    return [0, 1, 2].map(i => [x + (horiz ? dx * i : 0), y + (horiz ? 0 : dy * i)])
      .filter(([a, b]) => a >= 0 && b >= 0 && a < COLS && b < ROWS);
  }
  return [[x, y]];
}

function resolveTelegraph(st, u) {
  const t = st.telegraphs.find(t => t.ownerId === u.uid);
  if (!t) return;
  st.telegraphs = st.telegraphs.filter(x => x !== t);
  t.tiles.forEach(([x, y]) => fx(st, { type: 'burst', x, y }));
  const victims = t.tiles.map(([x, y]) => unitAt(st, x, y)).filter(v => v && v.side === 'player');
  if (victims.length) {
    victims.forEach(v => {
      const f = forecast(st, u, v);
      log(st, u.name + "'s telegraphed strike lands on " + v.name + ' for ' + f.dmg + '!');
      dealDamage(st, v, f.dmg, u.name);
    });
  } else {
    log(st, u.name + "'s telegraphed strike splashes on empty boards — dodged!");
  }
  checkEnd(st);
}

// ---- turn flow ------------------------------------------------------------
function beginTurn(st, first) {
  if (st.screen !== 'battle') return;
  const u = current(st);
  if (!u || u.dead) { advance(st); return; }
  u.moved = false; u.attacked = false; u.surfBudget = null;
  if (u.side === 'enemy') {
    triggerTrap(st);
    if (st.screen !== 'battle') return;
    if (u.stunned) {
      u.stunned = false; u.acted = true;
      st.telegraphs = st.telegraphs.filter(t => t.ownerId !== u.uid);
      log(st, u.name + ' is stunned and loses its turn.');
      fx(st, { type: 'hit', x: u.x, y: u.y, text: 'STUNNED' });
      st.pendingAI = performance.now() + 550; st.aiStep = 'skip';
      return;
    }
    resolveTelegraph(st, u);
    if (st.screen !== 'battle') return;
    st.pendingAI = performance.now() + (first ? 400 : 620);
    st.aiStep = 'act';
  } else {
    st.selectedId = u.uid; st.mode = 'move';
    st.cursor = { x: u.x, y: u.y };
    if (u.stunned) { u.stunned = false; log(st, u.name + ' shakes off the stun.'); }
  }
}

export function endUnitTurn(st, u) {
  if (u.side === 'player' && onBeat(st, u) && st.meter < 6) {
    st.meter++;
    fx(st, { type: 'heal', x: u.x, y: u.y, text: '♪ +1' });
    log(st, u.name + ' ends on a beat tile — Dalang meter +1 (' + st.meter + '/6).');
  }
  u.acted = true;
  advance(st);
}

function advance(st) {
  if (checkEnd(st)) return;
  // next living unit in initiative order that has not acted yet
  const n = st.order.length;
  for (let i = 1; i <= n; i++) {
    const idx = (st.turnIdx + i) % n;
    const u = unitById(st, st.order[idx]);
    if (u && !u.dead && !u.acted) { st.turnIdx = idx; beginTurn(st); return; }
  }
  newRound(st);
}

function newRound(st) {
  st.round++;
  st.phase = (st.phase + 1) % 4;
  const ph = PHASES[st.phase];
  banner(st, ph.name, ph.sea ? 'Sea roles awake!' : 'Land roles awake.') ;
  log(st, 'Round ' + st.round + ' — ' + ph.name + (ph.sea ? ': SEA roles awake.' : ': LAND roles awake.'));
  // drift: the current shoves every unanchored unit
  const [dx, dy] = ph.drift;
  if (dx || dy) {
    const movers = st.units.filter(u => !u.dead && !isAnchored(st, u))
      .sort((a, b) => (dx > 0 ? b.x - a.x : a.x - b.x) || (dy > 0 ? b.y - a.y : a.y - b.y));
    let drifted = 0;
    for (const u of movers) {
      const nx = u.x + dx, ny = u.y + dy;
      if (nx < 0 || ny < 0 || nx >= COLS || ny >= ROWS) continue;
      if (blocksMove(terrainAt(st, nx, ny)) || unitAt(st, nx, ny)) continue;
      u.x = nx; u.y = ny; u.lunge = performance.now(); drifted++;
      fx(st, { type: 'ripple', x: nx, y: ny });
    }
    if (drifted) log(st, 'The current drifts ' + drifted + ' unanchored unit(s) ' + (dx > 0 ? 'east →' : dx < 0 ? 'west ←' : 'north ↑') + '.');
  }
  st.units.forEach(u => { u.acted = false; });
  buildOrder(st);
  st.turnIdx = 0;
  beginTurn(st);
}

// Enemy AI: pick the juiciest target (prefer Ki Dalang / low HP), swim into
// marking range, then telegraph. Spirits prefer anchored tiles so the tide
// cannot drift them out of position.
export function aiAct(st) {
  const u = current(st);
  if (!u || u.side !== 'enemy' || st.screen !== 'battle') return;
  const players = st.units.filter(v => !v.dead && v.side === 'player');
  if (!players.length) return;
  const score = v => dist(u, v) * 2 + v.hp * 0.35 - (v.kind === 'dalang' ? 7 : 0);
  const target = players.slice().sort((a, b) => score(a) - score(b))[0];
  const range = u.def.range;
  if (dist(u, target) > range) {
    const reach = moveRange(st, u);
    let best = null, bestScore = 1e9;
    for (const k of reach.keys()) {
      const [x, y] = k.split(',').map(Number);
      const d = Math.abs(x - target.x) + Math.abs(y - target.y);
      let s = d * 3 + (d <= range ? -6 : 0) - (anchors(terrainAt(st, x, y)) ? 1.5 : 0) + st.rng() * 0.4;
      if (s < bestScore) { bestScore = s; best = [x, y]; }
    }
    if (best) doMove(st, u, best[0], best[1]);
    if (st.screen !== 'battle') return;
  }
  if (dist(u, target) <= range + 1) {
    // aim at where the target stands now (boss alternates cross / line)
    const shape = u.def.boss && st.round % 2 === 0 ? 'line' : u.def.shape;
    const tiles = shapeTiles(shape, target.x, target.y, u);
    st.telegraphs = st.telegraphs.filter(t => t.ownerId !== u.uid);
    st.telegraphs.push({ ownerId: u.uid, tiles, dmg: u.def.dmg });
    u.lunge = performance.now();
    fx(st, { type: 'mark', x: target.x, y: target.y });
    log(st, u.name + ' marks ' + target.name + "'s tile — strike lands next turn! Move, stun or shove it!");
  } else {
    log(st, u.name + ' swims closer through the shallows…');
  }
  endUnitTurn(st, u);
}
