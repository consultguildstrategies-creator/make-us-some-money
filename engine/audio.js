// Live-synthesised sound (Web Audio). No audio files.
let ctx = null, eng = null, master = null, hornCurve = null, siren = null;
export let muted = false;

export function unlockAudio() {
  if (ctx) { ctx.resume(); return; }
  try { ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch { return; }
  master = ctx.createGain(); master.gain.value = 0.5; master.connect(ctx.destination);
  // engine: two detuned saws through a low-pass, pitch follows speed
  const g = ctx.createGain(); g.gain.value = 0; const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 900;
  const o1 = ctx.createOscillator(), o2 = ctx.createOscillator(); o1.type = 'sawtooth'; o2.type = 'square';
  o1.connect(lp); o2.connect(lp); lp.connect(g); g.connect(master); o1.start(); o2.start();
  eng = { g, o1, o2, lp };
}

export function setEngine(speedPct, running) {
  if (!eng) return;
  const t = ctx.currentTime, f = 38 + speedPct * 95;
  eng.o1.frequency.setTargetAtTime(f, t, 0.05); eng.o2.frequency.setTargetAtTime(f * 0.501, t, 0.05);
  eng.lp.frequency.setTargetAtTime(500 + speedPct * 1400, t, 0.05);
  eng.g.gain.setTargetAtTime(running && !muted ? 0.05 + speedPct * 0.05 : 0, t, 0.08);
}

function noise(dur, type, freq, gain) {
  if (!ctx || muted) return;
  const b = ctx.createBuffer(1, ctx.sampleRate * dur, ctx.sampleRate), d = b.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length);
  const s = ctx.createBufferSource(); s.buffer = b; const f = ctx.createBiquadFilter(); f.type = type; f.frequency.value = freq;
  const g = ctx.createGain(); g.gain.value = gain; s.connect(f); f.connect(g); g.connect(master); s.start();
}

function tone(freq, dur, type = 'square', gain = 0.12, t0 = 0) {
  if (!ctx || muted) return;
  const o = ctx.createOscillator(), g = ctx.createGain(), t = ctx.currentTime + t0;
  o.type = type; o.frequency.value = freq; g.gain.setValueAtTime(gain, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
  o.connect(g); g.connect(master); o.start(t); o.stop(t + dur);
}

export const sfx = {
  bump: () => noise(0.25, 'lowpass', 300, 0.6),
  hit: () => { noise(0.35, 'bandpass', 900, 0.5); setTimeout(() => noise(0.15, 'lowpass', 160, 0.8), 250); },
  // Air horn (option E): deep two-note KSRTC bus / lorry blast, same recipe as Patham Classum Gusthiyum
  horn: () => {
    if (!ctx || muted) return;
    const t = ctx.currentTime;
    if (!hornCurve) { hornCurve = new Float32Array(256); for (let i = 0; i < 256; i++) hornCurve[i] = Math.tanh((i / 128 - 1) * 3); }
    [[233, 228, 0.12], [294, 288, 0.10]].forEach(([f0, f1, peak]) => {
      const o = ctx.createOscillator(); o.type = 'sawtooth';
      o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + 0.7);
      const ws = ctx.createWaveShaper(); ws.curve = hornCurve;
      const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 2200;
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(peak, t + 0.03);
      g.gain.setValueAtTime(peak, t + 0.55); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.7);
      o.connect(ws); ws.connect(lp); lp.connect(g); g.connect(master); o.start(t); o.stop(t + 0.72);
    });
    // air hiss
    const len = ctx.sampleRate, buf = ctx.createBuffer(1, len, ctx.sampleRate), d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    const s = ctx.createBufferSource(); s.buffer = buf;
    const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 1800; bp.Q.value = 1.2;
    const ng = ctx.createGain(); ng.gain.setValueAtTime(0.05, t); ng.gain.exponentialRampToValueAtTime(0.001, t + 0.7);
    s.connect(bp); bp.connect(ng); ng.connect(master); s.start(t); s.stop(t + 0.72);
  },
  beep: (hi) => tone(hi ? 880 : 440, 0.18, 'square', 0.1),
  shutter: () => { noise(0.05, 'highpass', 3000, 0.5); setTimeout(() => noise(0.06, 'highpass', 2500, 0.4), 90); },
  trumpet: () => {                                   // angry elephant: rising brassy blare
    if (!ctx || muted) return;
    const o = ctx.createOscillator(), o2 = ctx.createOscillator(), g = ctx.createGain(), t = ctx.currentTime;
    o.type = 'sawtooth'; o2.type = 'square'; o.frequency.setValueAtTime(220, t); o.frequency.exponentialRampToValueAtTime(880, t + 0.5);
    o.frequency.exponentialRampToValueAtTime(620, t + 1.1); o2.frequency.setValueAtTime(330, t); o2.frequency.exponentialRampToValueAtTime(1100, t + 0.5);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.25, t + 0.08); g.gain.exponentialRampToValueAtTime(0.001, t + 1.2);
    o.connect(g); o2.connect(g); g.connect(master); o.start(t); o2.start(t); o.stop(t + 1.25); o2.stop(t + 1.25);
  },
  // two-tone police siren, looping while a chase is on
  siren: (on) => {
    if (!ctx) return;
    if (!on || muted) { if (siren) { try { siren.o.stop(); } catch {} siren = null; } return; }
    if (siren) return;
    const o = ctx.createOscillator(), lfo = ctx.createOscillator(), lg = ctx.createGain(), g = ctx.createGain();
    o.type = 'square'; o.frequency.value = 750; lfo.type = 'square'; lfo.frequency.value = 1.6; lg.gain.value = 160;
    lfo.connect(lg); lg.connect(o.frequency); g.gain.value = 0.035; o.connect(g); g.connect(master); o.start(); lfo.start();
    siren = { o, lfo }; o.onended = () => { try { lfo.stop(); } catch {} };
  },
  win: () => [523, 659, 784, 1046].forEach((f, i) => tone(f, 0.25, 'triangle', 0.12, i * 0.12)),
};

export function toggleMute() { muted = !muted; if (eng) setEngine(0, false); return muted; }
