// 車用電台：全部用 Web Audio 即時合成的原創短曲（16 分音符步進），沒有任何取樣或現成歌曲
export const STATIONS = [
  { id: 'synth', name: '雲林合成波 80s', icon: '🌴', line: '夕陽、霓虹、合成器，一路從西螺開到虎尾' },
  { id: 'taiwei', name: '西螺老街 FM', icon: '🏮', line: '延平老街走唱風，醬油香配小調' },
  { id: 'bass', name: '虎尾糖廠重低音', icon: '🔊', line: '煙囪跟著震，重低音陪你衝過平交道' },
  { id: 'off', name: '關閉電台', icon: '🔇', line: '' },
];
const hz = (n) => 440 * 2 ** ((n - 69) / 12);
export class Radio {
  constructor(ctx, out, noise) {
    this.c = ctx; this.noise = noise; this.i = 0; this.step = 0; this.next = 0; this.bus = ctx.createGain(); this.bus.gain.value = 0; this.lp = ctx.createBiquadFilter(); this.lp.type = 'lowpass'; this.lp.frequency.value = 9000; this.bus.connect(this.lp).connect(out);
    const d = ctx.createDelay(1), f = ctx.createGain(), w = ctx.createGain(); d.delayTime.value = 0.32; f.gain.value = 0.34; w.gain.value = 0.3; this.echo = ctx.createGain(); this.echo.connect(d); d.connect(f).connect(d); d.connect(w).connect(this.bus); this.echo.connect(this.bus);
  }
  get station() { return STATIONS[this.i]; }
  set(i) { this.i = ((i % 4) + 4) % 4; this.step = 0; this.next = 0; return this.station; }
  /** 單音：type 波形、cut 濾波、bend 起音滑音、vib 抖音 */
  n(t, note, dur, vol, type = 'sawtooth', { cut = 0, bend = 0, vib = 0, wet = false, atk = 0.008 } = {}) {
    const c = this.c, o = c.createOscillator(), g = c.createGain(), f = hz(note); o.type = type; o.frequency.setValueAtTime(f * 2 ** (bend / 12), t); if (bend) o.frequency.exponentialRampToValueAtTime(f, t + 0.07);
    if (vib) { const l = c.createOscillator(), lg = c.createGain(); l.frequency.value = 5.6; lg.gain.value = f * 0.012 * vib; l.connect(lg).connect(o.frequency); l.start(t + 0.1); l.stop(t + dur + 0.1); }
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + atk); g.gain.setValueAtTime(vol, t + Math.max(atk, dur * 0.5)); g.gain.exponentialRampToValueAtTime(0.0001, t + dur); let k = o; if (cut) { const q = c.createBiquadFilter(); q.type = 'lowpass'; q.Q.value = 5; q.frequency.setValueAtTime(cut, t); q.frequency.exponentialRampToValueAtTime(Math.max(120, cut * 0.35), t + dur); k = o.connect(q); } k.connect(g).connect(wet ? this.echo : this.bus); o.start(t); o.stop(t + dur + 0.05);
  }
  kick(t, v = 0.5, lo = 42) { const c = this.c, o = c.createOscillator(), g = c.createGain(); o.frequency.setValueAtTime(150, t); o.frequency.exponentialRampToValueAtTime(lo, t + 0.11); g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.28); o.connect(g).connect(this.bus); o.start(t); o.stop(t + 0.3); }
  hit(t, dur, vol, freq, type = 'highpass') { const c = this.c, s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(); s.buffer = this.white ||= (() => { const b = c.createBuffer(1, c.sampleRate, c.sampleRate), d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; return b; })(); f.type = type; f.frequency.value = freq; g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur); s.connect(f).connect(g).connect(this.bus); s.start(t, Math.random() * 0.5); s.stop(t + dur); }

  synth(t, s, q) {
    const bar = (s >> 4) % 8, b = s % 16, root = [45, 41, 48, 43, 45, 41, 38, 40][bar], ch = [[57, 60, 64], [53, 57, 60], [55, 60, 64], [55, 59, 62], [57, 60, 64], [53, 57, 60], [53, 57, 62], [56, 59, 64]][bar];
    if (b % 2 === 0) this.n(t, root + (b % 8 === 6 ? 12 : 0), q * 1.7, 0.16, 'sawtooth', { cut: 900 }); if (b % 8 === 0) this.kick(t, 0.5); if (b % 8 === 4) { this.hit(t, 0.24, 0.3, 1300); this.hit(t + 0.02, 0.14, 0.12, 600, 'bandpass'); } if (b % 2) this.hit(t, 0.04, 0.06, 7500);
    this.n(t, ch[[0, 1, 2, 1][b % 4]] + (b % 8 > 3 ? 24 : 12), q * 1.1, 0.045, 'square', { cut: 3200, wet: true }); if (b === 0) for (const x of ch) this.n(t, x, q * 15, 0.032, 'sawtooth', { cut: 1500, atk: 0.12 });
    const mel = [[0, 76, 6], [6, 74, 2], [8, 72, 4], [12, 69, 4], [16, 72, 6], [22, 74, 2], [24, 69, 8], [32, 67, 4], [36, 72, 4], [40, 76, 6], [46, 79, 2], [48, 74, 12], [64, 81, 6], [70, 79, 2], [72, 76, 4], [76, 74, 4], [80, 72, 8], [88, 77, 8], [96, 74, 6], [102, 77, 2], [104, 81, 8], [112, 80, 12]].find((m) => m[0] === s % 128); if (mel && (s >> 7) % 2) this.n(t, mel[1], q * mel[2], 0.07, 'sawtooth', { cut: 2600, vib: 1, bend: -1, wet: true });
  }
  taiwei(t, s, q) {
    const bar = (s >> 4) % 8, b = s % 16, root = [45, 45, 50, 45, 43, 48, 40, 45][bar]; if (b % 8 === 0) this.n(t, root - (b ? 5 : 0), q * 3, 0.2, 'triangle'); if (b % 8 === 4) for (const x of [12, 15, 19]) this.n(t, root + x + (bar === 5 || bar === 4 ? (x === 15 ? 1 : 0) : 0), q * 1.4, 0.035, 'square', { cut: 1800 });
    if (b % 4 === 0) this.kick(t, b % 8 ? 0.16 : 0.32, 60); this.hit(t, 0.035, b % 4 === 2 ? 0.1 : 0.045, 6000); if (b === 12 || b === 14) this.hit(t, 0.07, 0.12, 1800, 'bandpass');
    const mel = [[0, 69, 4], [4, 72, 2], [6, 74, 2], [8, 76, 7], [16, 74, 2], [18, 76, 2], [20, 72, 4], [24, 69, 8], [32, 74, 4], [36, 77, 2], [38, 76, 2], [40, 74, 4], [44, 72, 4], [48, 76, 14], [64, 79, 4], [68, 76, 2], [70, 74, 2], [72, 71, 6], [80, 72, 4], [84, 74, 2], [86, 72, 2], [88, 67, 8], [96, 71, 4], [100, 68, 4], [104, 71, 4], [108, 74, 4], [112, 69, 14]].find((m) => m[0] === s % 128);
    if (mel) { const hi = (s >> 7) % 2 ? 12 : 0; this.n(t, mel[1], q * mel[2] * 0.95, 0.095, 'sawtooth', { cut: 2100, vib: 2.2, bend: -2, wet: true, atk: 0.03 }); this.n(t, mel[1] + hi, q * mel[2] * 0.9, 0.05, 'triangle', { vib: 2 }); }
  }
  bass(t, s, q) {
    const bar = (s >> 4) % 4, b = s % 16, root = [33, 33, 36, 31][bar]; if (b % 4 === 0) this.kick(t, 0.75, 36); if (b % 4 === 2) { this.n(t, root, q * 1.8, 0.34, 'sine'); this.n(t, root + 12, q * 1.6, 0.1, 'sawtooth', { cut: 700 }); this.hit(t, 0.06, 0.13, 8000); } if (b % 8 === 4) this.hit(t, 0.12, 0.26, 1700, 'bandpass'); if (b === 15 || b === 3) this.n(t, root, q, 0.2, 'sine');
    if (b === 0 && bar % 2 === 0) for (const [x, v] of [[74, 0.05], [81.3, 0.035], [86.6, 0.02]]) this.n(t, x, 1.3, v, 'sine', { bend: 1.5 }); // 廟口鑼聲
    const mel = [[0, 81, 3], [3, 79, 1], [4, 81, 2], [6, 84, 2], [8, 86, 4], [12, 84, 2], [14, 81, 2], [16, 79, 3], [19, 76, 1], [20, 79, 2], [22, 81, 2], [24, 76, 8], [32, 84, 3], [35, 86, 1], [36, 88, 2], [38, 86, 2], [40, 84, 4], [44, 81, 4], [48, 79, 2], [50, 81, 2], [52, 84, 2], [54, 79, 2], [56, 81, 8]].find((m) => m[0] === s % 64); if (mel && (s >> 6) % 4 > 0) this.n(t, mel[1], q * mel[2] * 0.95, 0.06, 'sawtooth', { cut: 4200, vib: 1.6, bend: -2, wet: true }); // 嗩吶感主旋律
    if ((s >> 6) % 4 === 3 && b % 2) this.hit(t, 0.05, 0.1, 3000, 'bandpass');
  }
  update(vol, muffled) {
    const c = this.c, now = c.currentTime, off = this.i === 3; this.bus.gain.setTargetAtTime(off ? 0 : vol, now, 0.15); this.lp.frequency.setTargetAtTime(muffled ? 700 : 9000, now, 0.2); if (off || vol <= 0) { this.next = 0; return; }
    const q = 60 / [112, 98, 132][this.i] / 4; if (this.next < now) this.next = now + 0.05; let g = 0; while (this.next < now + 0.22 && g++ < 12) { this[this.station.id](this.next, this.step++, q); this.next += q; }
  }
}
