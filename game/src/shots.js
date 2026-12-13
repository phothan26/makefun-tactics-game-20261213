// Deterministic screenshot scenes (?shot=cover|roles|telegraph|victory).
// Each arranges a real mid-game state so the four renders show the grid,
// units, ranges, turn order, tide gauge, telegraphs and role cards.
import { startBattle, unitById } from './world.js';

function place(st, kind, x, y, hp, nth) {
  const matches = st.units.filter(u => u.kind === kind);
  const u = matches[nth || 0];
  if (!u) return null;
  u.x = x; u.y = y;
  if (hp != null) u.hp = hp;
  return u;
}
function setCurrent(st, kind) {
  const u = st.units.find(v => v.kind === kind);
  st.turnIdx = st.order.indexOf(u.uid);
  st.order.forEach((id, i) => { const v = unitById(st, id); if (v) v.acted = i < st.turnIdx; });
  u.acted = false; u.moved = false; u.attacked = false;
  st.selectedId = u.uid; st.inspectId = u.uid;
  st.cursor = { x: u.x, y: u.y };
  return u;
}
function mark(st, ownerKind, tiles, nth) {
  const owner = st.units.filter(u => u.kind === ownerKind)[nth || 0];
  st.telegraphs.push({ ownerId: owner.uid, tiles, dmg: owner.def.dmg });
}

export function setupShot(st, name) {
  st.shot = name;
  st.callouts = [];
  if (name === 'cover') {
    // Mid-battle at HIGH TIDE in the Flooded Night Market: sea roles awake,
    // three telegraphs live, drift arrows showing, gong meter charged.
    startBattle(st, 1);
    st.phase = 2; st.round = 4; st.meter = 5;
    place(st, 'sena', 4, 4, 16); place(st, 'bima', 3, 5, 22);
    place(st, 'nala', 2, 2, 14); place(st, 'sinta', 5, 3, 18);
    place(st, 'dalang', 1, 3, 16);
    place(st, 'imp', 7, 2, 7, 0); place(st, 'eel', 8, 3, 13);
    place(st, 'hag', 8, 5, 11); place(st, 'brute', 6, 4, 19);
    place(st, 'imp', 7, 6, 10, 1); place(st, 'eel', 9, 1, 9, 1);
    mark(st, 'brute', [[5, 3], [6, 3], [4, 3], [5, 4], [5, 2]]);
    mark(st, 'eel', [[4, 4], [3, 4], [2, 4]], 0);
    mark(st, 'imp', [[3, 5]], 0);
    const sinta = setCurrent(st, 'sinta');
    st.inspectId = st.units.find(u => u.kind === 'sena').uid;
    st.mode = 'move';
    st.log = [
      'Raksasa Laut marks Sinta’s tile — strike lands next turn! Move, stun or shove it!',
      'Round 4 — HIGH TIDE: SEA roles awake. The current will drift west ← next.',
      'Sinta ends on a beat tile — Dalang meter +1 (5/6). Gong Shock is ready!',
    ];
    st.callouts = [
      { text: '🪭 TELEGRAPHED STRIKE — lands next turn!', x: 120, y: 300, tx: 415, ty: 415 },
      { text: '≈ SEA roles awake · drift ← next tide', x: 56, y: 596 },
    ];
    void sinta;
  } else if (name === 'roles') {
    // LOW TIDE in the Tidal Village: land roles awake, move range in blue,
    // damage forecast up, both role faces on Sena's card.
    startBattle(st, 0);
    st.phase = 0; st.round = 2; st.meter = 3;
    place(st, 'sena', 4, 3, 20); place(st, 'bima', 2, 4, 26);
    place(st, 'nala', 3, 5, 17); place(st, 'sinta', 5, 1, 15);
    place(st, 'dalang', 1, 3, 16);
    place(st, 'imp', 5, 3, 10, 0); place(st, 'eel', 8, 2, 13);
    place(st, 'brute', 7, 4, 24); place(st, 'imp', 8, 5, 8, 1);
    place(st, 'imp', 6, 1, 10, 2);
    mark(st, 'imp', [[5, 1]], 2);
    setCurrent(st, 'sena');
    st.mode = 'move';
    st.forecastTarget = st.units.filter(u => u.kind === 'imp')[0].uid;
    st.log = [
      'Sena the Spearman faces Roh Kecil — forecast: 7 damage.',
      'Round 2 — LOW TIDE: LAND roles awake. Rising water will wake the Harpooner.',
    ];
    st.callouts = [
      { text: '☀ LAND: Spearman ⇄ ≈ SEA: Harpooner', x: 96, y: 196, tx: 343, ty: 360 },
      { text: 'blue = move range · forecast in panel →', x: 96, y: 560, tx: 280, ty: 470 },
    ];
  } else if (name === 'telegraph') {
    // GONG SHOCK moment on the Volcano Shore: shockwave rings, scattered
    // marks bursting, the Tide Queen's cross still live on Sinta.
    startBattle(st, 2);
    st.phase = 1; st.round = 5; st.meter = 1;
    place(st, 'dalang', 2, 3, 13); place(st, 'sena', 4, 2, 15);
    place(st, 'bima', 3, 4, 21); place(st, 'nala', 4, 5, 12);
    place(st, 'sinta', 5, 3, 14);
    place(st, 'queen', 8, 3, 27); place(st, 'hag', 9, 1, 15);
    place(st, 'eel', 8, 5, 8); place(st, 'brute', 7, 4, 17);
    place(st, 'imp', 7, 1, 6, 0); place(st, 'imp', 6, 5, 10, 1);
    mark(st, 'queen', [[5, 3], [6, 3], [4, 3], [5, 4], [5, 2]]);
    setCurrent(st, 'nala');
    st.inspectId = st.units.find(u => u.kind === 'queen').uid;
    st.mode = 'special';
    st.banner = { text: 'GONG SHOCK!', sub: 'The great gong shoves every spirit back — telegraphs scattered!', t0: 2000 };
    const dalang = st.units.find(u => u.kind === 'dalang');
    st.effects = [
      { type: 'gong', x: dalang.x, y: dalang.y, t0: 1750 },
      { type: 'burst', x: 6, y: 2, t0: 1950 },
      { type: 'burst', x: 6, y: 4, t0: 2050 },
      { type: 'hit', x: 7, y: 4, text: '-3', t0: 2000 },
      { type: 'hit', x: 8, y: 5, text: '-2', t0: 2100 },
    ];
    st.log = [
      'GONG SHOCK! Every spirit is shoved; their marks scatter.',
      'Raksasa Laut slams into the stage (+3 damage).',
      'Ratu Ombak still marks a CROSS on Sinta — stun her or step away!',
    ];
    st.callouts = [
      { text: '👑 Ratu Ombak floods +1 row', x: 446, y: 158, tx: 623, ty: 380 },
    ];
  } else if (name === 'victory') {
    startBattle(st, 0);
    st.phase = 2; st.round = 5; st.meter = 4;
    place(st, 'sena', 5, 3, 17); place(st, 'bima', 4, 4, 24);
    place(st, 'nala', 3, 2, 15); place(st, 'sinta', 6, 2, 18);
    place(st, 'dalang', 2, 3, 16);
    st.units.filter(u => u.side === 'enemy').forEach(u => { u.dead = true; u.hp = 0; });
    st.telegraphs = [];
    st.stars = [3];
    st.result = { win: true, stars: 3, rounds: 5, par: 6, deaths: 0 };
    st.screen = 'victory';
    st.ledgerAt = 2400;
    st.log = ['The last spirit dissolves into foam. The village stage is safe!'];
  }
  return st;
}
