// WebAudio-synthesised gamelan-ish sound: metallophone plucks on a slendro-
// flavoured scale, a deep gong, splashes and thuds. No audio files; the
// context is created on the first user gesture.

let ctx = null;
let master = null;
let muted = false;

// slendro-ish pentatonic ladder (Hz), roughly equal 5-tone steps
const SCALE = [261.6, 293.7, 329.6, 392.0, 440.0, 523.3, 587.3, 659.3, 784.0];

export function ensureAudio() {
  if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
  try {
    ctx = new (window.AudioContext || window.webkitAudioContext)();
    master = ctx.createGain();
    master.gain.value = 0.5;
    master.connect(ctx.destination);
  } catch (e) { ctx = null; }
}
export function setMuted(m) { muted = m; if (master) master.gain.value = m ? 0 : 0.5; }
export const isMuted = () => muted;

function pluck(freq, when, dur, vol, type) {
  if (!ctx || muted) return;
  const t = ctx.currentTime + (when || 0);
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type || 'triangle';
  osc.frequency.value = freq;
  // metallophone shimmer: a quiet octave partial that dies faster
  const osc2 = ctx.createOscillator();
  const gain2 = ctx.createGain();
  osc2.type = 'sine'; osc2.frequency.value = freq * 2.76;
  gain.gain.setValueAtTime(vol, t);
  gain.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  gain2.gain.setValueAtTime(vol * 0.35, t);
  gain2.gain.exponentialRampToValueAtTime(0.0001, t + dur * 0.4);
  osc.connect(gain).connect(master);
  osc2.connect(gain2).connect(master);
  osc.start(t); osc.stop(t + dur + 0.05);
  osc2.start(t); osc2.stop(t + dur * 0.4 + 0.05);
}

function noise(when, dur, vol, filterFreq) {
  if (!ctx || muted) return;
  const t = ctx.currentTime + (when || 0);
  const len = Math.max(1, (ctx.sampleRate * dur) | 0);
  const buf = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = ctx.createBufferSource(); src.buffer = buf;
  const filter = ctx.createBiquadFilter();
  filter.type = 'lowpass'; filter.frequency.value = filterFreq || 900;
  const gain = ctx.createGain();
  gain.gain.setValueAtTime(vol, t);
  gain.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  src.connect(filter).connect(gain).connect(master);
  src.start(t);
}

export function sfx(name, arg) {
  if (!ctx || muted) return;
  switch (name) {
    case 'select': pluck(SCALE[4], 0, 0.25, 0.12); break;
    case 'move': pluck(SCALE[2], 0, 0.2, 0.1); noise(0, 0.18, 0.05, 600); break;
    case 'attack': noise(0, 0.12, 0.22, 2400); pluck(SCALE[1], 0, 0.3, 0.16, 'square'); break;
    case 'hit': noise(0, 0.2, 0.25, 700); pluck(SCALE[0] / 2, 0, 0.4, 0.2); break;
    case 'mark': pluck(SCALE[7], 0, 0.35, 0.14); pluck(SCALE[7], 0.14, 0.35, 0.14); break;
    case 'heal': [3, 4, 5].forEach((n, i) => pluck(SCALE[n], i * 0.09, 0.5, 0.12)); break;
    case 'beat': pluck(SCALE[5], 0, 0.6, 0.16); break;
    case 'gong': {
      // deep gong: fundamental + inharmonic partials, long decay
      [65.4, 98.2, 130.8, 196.5, 261.9].forEach((f, i) =>
        pluck(f, 0, 2.6 - i * 0.35, 0.30 / (i + 1), 'sine'));
      noise(0, 0.5, 0.08, 400);
      break;
    }
    case 'splash': noise(0, 0.45, 0.18, 1100); break;
    case 'tide': noise(0, 0.9, 0.10, 500); pluck(SCALE[0], 0.1, 0.9, 0.10); break;
    case 'win': [0, 2, 4, 5, 7, 8].forEach((n, i) => pluck(SCALE[n], i * 0.13, 0.8, 0.15)); break;
    case 'lose': [4, 3, 2, 0].forEach((n, i) => pluck(SCALE[n], i * 0.22, 0.9, 0.15)); break;
    case 'error': pluck(SCALE[0], 0, 0.18, 0.12, 'square'); break;
    case 'turn': pluck(SCALE[arg ? 6 : 3], 0, 0.3, 0.10); break;
  }
}
