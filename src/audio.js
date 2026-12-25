// Web Audio 程序化音效：引擎、警笛、甩尾、氮氣、車用電台、環境音與過場
import { Radio, STATIONS } from './radio.js';

export class Sound {
  constructor() { this.muted = localStorage.getItem('xiluo3d.muted') === '1'; this.ctx = null; this.station = 0; this.vol = { master: 1, sfx: 1, music: 1 }; }
  /** 切換電台：回傳目前頻道 */
  tune(i = this.station + 1) { this.station = i % STATIONS.length; this.radio?.set(this.station); this.burst(0, 0.16, 0.3, 5200); return STATIONS[this.station]; }
  start() {
    if (this.ctx) { this.ctx.resume(); return; }
    const A = window.AudioContext || window.webkitAudioContext; if (!A) return;
    const c = (this.ctx = new A()); this.master = c.createGain(); this.master.gain.value = this.muted ? 0 : 0.7 * this.vol.master; const comp = c.createDynamicsCompressor(); this.master.connect(comp).connect(c.destination); this.sfx = c.createGain(); this.sfx.gain.value = this.vol.sfx; this.sfx.connect(this.master); this.music = c.createGain(); this.music.gain.value = this.vol.music; this.music.connect(this.master);
    // 引擎：兩個低頻振盪器＋濾波
    this.eg = c.createGain(); this.eg.gain.value = 0; this.ef = c.createBiquadFilter(); this.ef.type = 'lowpass'; this.ef.frequency.value = 300; this.o1 = c.createOscillator(); this.o1.type = 'sawtooth'; this.o2 = c.createOscillator(); this.o2.type = 'square'; const g2 = c.createGain(); g2.gain.value = 0.4; this.o1.connect(this.ef); this.o2.connect(g2).connect(this.ef); this.ef.connect(this.eg).connect(this.sfx); this.o1.start(); this.o2.start();
    // 風聲／河水：濾波噪音
    const n = c.createBuffer(1, c.sampleRate * 3, c.sampleRate), d = n.getChannelData(0); let b = 0; for (let i = 0; i < d.length; i++) { b = 0.97 * b + 0.03 * (Math.random() * 2 - 1); d[i] = b * 3; } this.noise = n;
    const s = c.createBufferSource(); s.buffer = n; s.loop = true; this.wf = c.createBiquadFilter(); this.wf.type = 'bandpass'; this.wf.frequency.value = 500; this.wf.Q.value = 0.4; this.wg = c.createGain(); this.wg.gain.value = 0; s.connect(this.wf).connect(this.wg).connect(this.sfx); s.start(); this.nextBird = 2;
    // 警笛、甩尾與氮氣：持續音源，用音量開關
    this.sg = c.createGain(); this.sg.gain.value = 0; this.so = c.createOscillator(); this.so.type = 'triangle'; this.so.frequency.value = 760; const lf = c.createOscillator(), lg = c.createGain(); lf.type = 'sine'; lf.frequency.value = 0.42; lg.gain.value = 330; lf.connect(lg).connect(this.so.frequency); this.so.connect(this.sg).connect(this.sfx); this.so.start(); lf.start();
    const loop = (type, f, q) => { const a = c.createBufferSource(), b = c.createBiquadFilter(), g = c.createGain(); a.buffer = this.hiss ||= (() => { const h = c.createBuffer(1, c.sampleRate, c.sampleRate), e = h.getChannelData(0); for (let i = 0; i < e.length; i++) e[i] = Math.random() * 2 - 1; return h; })(); a.loop = true; b.type = type; b.frequency.value = f; b.Q.value = q; g.gain.value = 0; a.connect(b).connect(g).connect(this.sfx); a.start(); return g; }; this.kg = loop('bandpass', 1150, 5); this.ng = loop('bandpass', 2600, 0.7);
    this.radio = new Radio(c, this.music, n); this.radio.set(this.station);
  }
  /** 靜音只關總開關，三個音量都留著，取消後就恢復 */
  setMuted(on) { this.muted = on; this.setVolume('master', this.vol.master); }
  /** 音量 0~1：master 主音量、sfx 音效、music 電台 */
  setVolume(k, x) { this.vol[k] = x; if (this.ctx) this[k].gain.setTargetAtTime(k === 'master' ? (this.muted ? 0 : 0.7 * x) : x, this.ctx.currentTime, 0.04); }
  /** 調音量時的試聽音，拖曳中最多每 0.16 秒一次 */
  test() { const t = performance.now(); if (t - (this.testAt || 0) < 160) return; this.testAt = t; this.tone(660, 0.03, 0.16, 0.2, 'triangle'); this.tone(990, 0.03, 0.12, 0.08); }
  tone(f, at = 0, dur = 0.4, vol = 0.15, type = 'sine', to) { if (!this.ctx) return; const c = this.ctx, t = c.currentTime + at, o = c.createOscillator(), g = c.createGain(); o.type = type; o.frequency.setValueAtTime(f, t); if (to) o.frequency.exponentialRampToValueAtTime(to, t + dur); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.012); g.gain.exponentialRampToValueAtTime(0.0001, t + dur); o.connect(g).connect(this.sfx); o.start(t); o.stop(t + dur + 0.05); }
  burst(at, dur, vol, freq) { if (!this.ctx) return; const c = this.ctx, t = c.currentTime + at, s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(); s.buffer = this.noise; f.type = 'lowpass'; f.frequency.value = freq; g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur); s.connect(f).connect(g).connect(this.sfx); s.start(t, Math.random()); s.stop(t + dur); }
  bell(f = 523, at = 0) { for (const [r, v, d] of [[1, 0.16, 2.2], [2.01, 0.08, 1.5], [2.76, 0.06, 1], [5.4, 0.025, 0.5]]) this.tone(f * r, at, d, v); }
  checkin() { [523, 659, 784, 1047].forEach((f, i) => this.bell(f, i * 0.13)); }
  festival() { [392, 440, 523, 587, 659, 784, 880, 1047].forEach((f, i) => this.bell(f, i * 0.16)); for (let i = 0; i < 9; i++) { this.tone(700, 0.6 + i * 0.55, 0.5, 0.03, 'sine', 1900); this.burst(1.1 + i * 0.55, 1.1, 0.8, 900); } for (let i = 0; i < 12; i++) { this.tone(150, i * 0.28, 0.25, 0.32, 'sine', 65); } }
  click() { this.tone(880, 0, 0.09, 0.07, 'triangle'); }
  pickup() { this.tone(784, 0, 0.18, 0.12, 'triangle'); this.tone(1175, 0.09, 0.3, 0.12, 'triangle'); }
  /** ETC 感應：兩聲短嗶 */
  etag(bad) { this.tone(2093, 0, 0.09, 0.09, 'square'); this.tone(2637, 0.1, 0.13, 0.09, 'square'); if (bad) { this.burst(0.02, 0.12, 0.3, 5200); this.tone(880, 0.3, 0.16, 0.08, 'sawtooth'); this.tone(740, 0.48, 0.2, 0.08, 'sawtooth'); } }
  count(go) { this.tone(go ? 1319 : 660, 0, go ? 0.6 : 0.2, 0.12, 'square'); }
  bighorn() { for (const q of [185, 233, 277]) this.tone(q, 0, 0.7, 0.1, 'sawtooth'); }
  horn() { this.tone(440, 0, 0.32, 0.12, 'square'); this.tone(554, 0, 0.32, 0.09, 'square'); }
  bump() { this.burst(0, 0.2, 0.7, 380); }
  enter() { this.burst(0, 0.14, 0.9, 420); this.tone(120, 0.12, 0.3, 0.14, 'sawtooth', 210); }
  crash(k = 1) { this.burst(0, 0.35, 0.9 * k, 700); this.burst(0.03, 0.22, 0.5 * k, 3200); this.tone(90, 0, 0.2, 0.3 * k, 'sine', 45); }
  /** 車輛爆炸：低頻轟隆＋碎片 */
  boom(k = 1) { this.burst(0, 1.7, 1.5 * k, 240); this.burst(0, 0.5, 1.2 * k, 1500); this.burst(0.05, 0.9, 0.7 * k, 5200); this.tone(105, 0, 1.1, 0.6 * k, 'sine', 26); this.tone(62, 0.02, 1.5, 0.45 * k, 'triangle', 24); for (let i = 0; i < 5; i++) this.burst(0.35 + i * 0.13 + Math.random() * 0.1, 0.1, 0.3 * k, 3600); }
  ignite(k = 1) { if (k > 0) { this.burst(0, 0.7, 0.9 * k, 900); this.tone(180, 0, 0.5, 0.12 * k, 'sawtooth', 60); this.tone(880, 0.1, 0.16, 0.1 * k, 'square'); this.tone(880, 0.36, 0.16, 0.1 * k, 'square'); } }
  crackle(k = 1) { this.burst(0, 0.05 + Math.random() * 0.06, 0.3 * k, 1200 + Math.random() * 2600); }
  sputter(bad) { for (let i = 0; i < (bad ? 4 : 2); i++) { this.burst(i * 0.09 + Math.random() * 0.03, 0.07, 0.6, 420); this.tone(74 - i * 5, i * 0.09, 0.08, 0.16, 'square', 40); } }
  star() { [988, 1319].forEach((f, i) => this.tone(f, i * 0.07, 0.16, 0.09, 'square')); this.tone(220, 0, 0.35, 0.12, 'sawtooth', 160); }
  lost() { [784, 659, 523].forEach((f, i) => this.tone(f, i * 0.1, 0.25, 0.08, 'triangle')); }
  /** 電鑽：尖聲馬達加金屬摩擦 */
  drill(k = 1) { this.tone(210 + Math.random() * 40, 0, 0.32, 0.05 * k, 'sawtooth', 250); this.tone(1480 + Math.random() * 260, 0, 0.3, 0.018 * k, 'square', 1700); this.burst(0, 0.3, 0.09 * k, 5200); }
  /** 金庫警報：兩聲高低音 */
  vaultAlarm(k = 1) { for (let i = 0; i < 2; i++) { this.tone(988, i * 0.6, 0.3, 0.07 * k, 'square'); this.tone(740, i * 0.6 + 0.3, 0.3, 0.07 * k, 'square'); } }
  /** 點鈔與掉鈔：一疊紙快速翻過 */
  bills() { for (let i = 0; i < 9; i++) this.burst(i * 0.045, 0.04, 0.16, 6800); this.tone(1760, 0.42, 0.2, 0.05, 'triangle'); }
  cash() { [1319, 1760, 2217].forEach((f, i) => this.tone(f, i * 0.05, 0.22, 0.06, 'triangle')); }
  passed() { for (const [f, t, d] of [[57, 0, 0.5], [64, 0, 0.5], [69, 0, 0.5], [60, 0.45, 0.5], [67, 0.45, 0.5], [72, 0.45, 0.5], [62, 0.9, 1.8], [69, 0.9, 1.8], [74, 0.9, 1.8], [78, 0.9, 1.8]]) this.tone(440 * 2 ** ((f - 69) / 12), t, d, 0.075, 'sawtooth'); this.burst(0.9, 1.2, 0.5, 5000); }
  doom() { this.tone(110, 0, 2.4, 0.24, 'sawtooth', 41); this.tone(55, 0, 2.6, 0.35, 'sine', 32); this.burst(0, 1.6, 0.8, 260); }
  step() { this.burst(0, 0.07, 0.22, 900); }
  // ── 逃離西螺 ──
  alert() { this.tone(620, 0, 0.12, 0.1, 'triangle'); this.tone(930, 0.1, 0.22, 0.1, 'triangle'); }
  chase() { [740, 988, 740, 988].forEach((f, i) => this.tone(f, i * 0.09, 0.1, 0.09, 'square')); }
  /** 心跳：k 0~1，越近越急促 */
  heart(dt, k) { this.hb = (this.hb || 0) - dt; if (k <= 0) { this.hb = 0; return; } if (this.hb > 0) return; this.hb = 1.05 - k * 0.67; const v = 0.3 + k * 0.4; this.tone(62, 0, 0.16, v, 'sine', 40); this.tone(54, 0.15, 0.2, v * 0.75, 'sine', 36); }
  decoy() { this.tone(420, 0, 0.3, 0.1, 'sine', 980); [1568, 2093, 2637].forEach((f, i) => this.tone(f, 0.42 + i * 0.07, 0.5, 0.07)); this.burst(0.42, 0.12, 0.35, 2400); }
  caught() { this.burst(0, 0.3, 0.8, 500); [466, 415, 349, 262].forEach((f, i) => this.tone(f, i * 0.12, 0.2, 0.13, 'sawtooth')); }
  cone() { this.burst(0, 0.14, 0.7, 1500); this.tone(210, 0, 0.12, 0.14, 'triangle', 90); }
  tick() { this.tone(1200, 0, 0.07, 0.1, 'square'); }
  unlock() { for (let i = 0; i < 6; i++) { this.tone(784, i * 0.36, 0.17, 0.09, 'square'); this.tone(988, i * 0.36 + 0.18, 0.17, 0.09, 'square'); } this.burst(0.3, 1.6, 0.6, 260); this.burst(2.2, 0.4, 0.9, 420); [523, 659, 784, 1047].forEach((f, i) => this.bell(f, 2.3 + i * 0.1)); }
  victory() { const m = [[523, 0], [523, 0.15], [523, 0.3], [698, 0.45], [880, 0.75], [784, 1.05], [880, 1.2], [1047, 1.35], [1397, 1.8], [1319, 2.25], [1397, 2.4]]; for (const [f, t] of m) { this.tone(f, t, 0.34, 0.11, 'triangle'); this.tone(f / 2, t, 0.3, 0.06, 'square'); } for (let i = 0; i < 10; i++) this.tone(130, i * 0.3, 0.18, 0.28, 'sine', 60); [1047, 1319, 1568].forEach((f) => this.bell(f, 2.7)); for (let i = 0; i < 6; i++) this.burst(1 + i * 0.5, 1, 0.55, 900); }
  fail() { [392, 370, 349, 330].forEach((f, i) => this.tone(f, i * 0.32, i === 3 ? 1.1 : 0.3, 0.11, 'triangle')); this.tone(98, 1, 1.2, 0.2, 'sine', 65); this.bell(392, 1.7); }

  update(dt, { riding, type, speed, throttle, night, river, paused, siren = 0, skid = 0, nos = false, music = true }) {
    if (!this.ctx) return; const t = this.ctx.currentTime, E = { sports: [48, 128, 1.25, 1500], police: [44, 112, 1.1, 1100], sedan: [40, 100, 0.95, 900], truck: [24, 62, 1.5, 620], armored: [30, 74, 1.4, 760] }[type] || [42, 95, 1, 900], sp = Math.abs(speed), gear = type === 'scooter' ? sp / 26 : ((sp % 11.5) / 11.5) * 0.62 + sp / 70, k = Math.min(1.5, gear), f = E[0] + k * E[1] + (throttle ? 10 : 0); // 汽車有換檔的轉速起伏
    this.o1.frequency.setTargetAtTime(f, t, 0.07); this.o2.frequency.setTargetAtTime(f / 2, t, 0.07); this.ef.frequency.setTargetAtTime(190 + k * E[3] + (throttle ? 160 : 0), t, 0.1); this.eg.gain.setTargetAtTime(riding && !paused ? (0.03 + Math.min(1, k) * 0.042 + (throttle ? 0.018 : 0)) * E[2] : 0, t, 0.12);
    const w = sp / 30; this.wg.gain.setTargetAtTime(0.03 + w * 0.08 + river * 0.1, t, 0.4); this.wf.frequency.setTargetAtTime(420 + w * 500, t, 0.4);
    this.sg.gain.setTargetAtTime(paused ? 0 : siren * siren * 0.075, t, 0.15); this.kg.gain.setTargetAtTime(paused ? 0 : skid * 0.16, t, 0.05); this.ng.gain.setTargetAtTime(nos && !paused ? 0.14 : 0, t, 0.06); this.radio.update(music ? (riding ? 0.5 : 0.16) * (paused ? 0.45 : 1) : 0, !riding || paused);
    this.nextBird -= dt; if (this.nextBird < 0 && !paused) { if (night > 0.7) { for (let i = 0; i < 5; i++) this.tone(4200 + Math.random() * 200, i * 0.07, 0.05, 0.01); this.nextBird = 0.9 + Math.random() * 1.4; } else { const b = 2300 + Math.random() * 1500; for (let i = 0; i < 2 + Math.random() * 3; i++) this.tone(b, i * 0.14, 0.1, 0.018, 'sine', b * (0.75 + Math.random() * 0.6)); this.nextBird = 2.5 + Math.random() * 5; } }
  }
}
