// 遊戲設定：畫質、幀數、聲音與操作偏好。改了馬上生效，並記在這台裝置的瀏覽器裡
import { STATIONS } from './radio.js';
import { VIEW } from './player.js';

const $ = (id) => document.getElementById(id), KEY = 'yunlin.settings.v1', MUTE = 'xiluo3d.muted';
/** 100% 解析度：跟著螢幕走，最高 2 倍 */
const baseRatio = () => Math.min(2, globalThis.devicePixelRatio || 1);

export const DEFAULTS = { preset: 'high', scale: 100, dyn: true, shadow: 2048, view: 'mid', fx: 'high', traffic: 'high', cap: 0, fps: false, muted: false, master: 100, sfx: 100, music: 100, station: 0, fov: 58, sens: 100, mouseLook: 'free', shake: 100, north: false, hints: true, pin: false };
export const PRESETS = {
  low: { scale: 75, shadow: 0, view: 'near', fx: 'low', traffic: 'low', dyn: true },
  mid: { scale: 100, shadow: 1024, view: 'mid', fx: 'mid', traffic: 'mid', dyn: true },
  high: { scale: 100, shadow: 2048, view: 'mid', fx: 'high', traffic: 'high', dyn: true },
  ultra: { scale: 150, shadow: 2048, view: 'far', fx: 'high', traffic: 'high', dyn: false },
};
const FAR = { near: [1400, 0.65], mid: [2600, 1], far: [3400, 1.35] }, FX = { low: 0.35, mid: 0.7, high: 1 }, CARS = { low: 0.4, mid: 0.75, high: 1 };
const LMH = [['low', '低'], ['mid', '中'], ['high', '高']];

/** 介面內容：o 是選項、r 是滑桿 [最小, 最大, 間隔, 單位]、都沒有就是開關 */
const PAGES = {
  gfx: [
    { k: 'preset', t: '畫質預設', d: '一次調好下面六項；自己改過就會變成「自訂」', o: [...LMH, ['ultra', '極致'], ['custom', '自訂']] },
    { k: 'scale', t: '渲染解析度', d: '越高越清晰，也越吃效能', o: [50, 75, 100, 125, 150, 200].map((n) => [n, `${n}%`]), hq: true },
    { k: 'dyn', t: '動態解析度', d: '畫面不順時自動降一點解析度', hq: true },
    { k: 'shadow', t: '陰影品質', d: '低 512、中 1024、高 2048；關閉最省效能', o: [[0, '關閉'], [512, '低'], [1024, '中'], [2048, '高']], hq: true },
    { k: 'view', t: '視野距離', d: '遠方多遠開始被霧蓋住', o: [['near', '近'], ['mid', '中'], ['far', '遠']], hq: true },
    { k: 'fx', t: '特效與粒子', d: '輪胎白煙、胎痕、火花與車損煙霧', o: LMH, hq: true },
    { k: 'traffic', t: '街頭車流密度', d: '市區的汽車、機車與行人', o: LMH, hq: true },
    { k: 'cap', t: '幀數上限（FPS）', d: '筆電想省電、降溫可以選 30 或 60', o: [...[30, 45, 60, 90, 120].map((n) => [n, String(n)]), [0, '不限']] },
    { k: 'fps', t: '顯示即時 FPS' },
  ],
  snd: [
    { k: 'muted', t: '一鍵靜音', d: '取消後會恢復下面的音量' },
    { k: 'master', t: '主音量', r: [0, 100, 1, '%'] },
    { k: 'sfx', t: '音效音量', d: '引擎、警笛、喇叭、碰撞與按鍵聲', r: [0, 100, 1, '%'] },
    { k: 'music', t: '電台音樂音量', r: [0, 100, 1, '%'] },
    { k: 'station', t: '目前電台', d: '遊戲中也可以按 C 切換', o: STATIONS.map((s, i) => [i, `${s.icon} ${s.name}`]), wrap: true },
  ],
  ctl: [
    { k: 'fov', t: '鏡頭視野角', d: '數字越大，看到的範圍越寬', r: [50, 75, 1, '°'] },
    { k: 'sens', t: '鏡頭靈敏度', d: '滑鼠或觸控轉動鏡頭的速度', r: [50, 200, 5, '%'] },
    { k: 'mouseLook', t: '滑鼠轉鏡頭', d: '「移動轉動」點一下畫面會鎖定滑鼠，按 Esc 放開', o: [['free', '移動轉動'], ['drag', '按住拖曳']] },
    { k: 'shake', t: '鏡頭震動', d: '撞車與爆炸時的晃動', o: [[0, '關閉'], [50, '弱'], [100, '強']] },
    { k: 'north', t: '小地圖朝向', d: '也可以按小地圖上的 N', o: [[true, '北方朝上'], [false, '車頭朝上']] },
    { k: 'hints', t: '顯示按鍵提示', d: '也可以按工具列的 ⌨', cls: 'keys' },
  ],
};
const ITEMS = Object.values(PAGES).flat();

/** 讀回來的值逐項檢查，壞掉或過期的就用預設值 */
function load() {
  const v = { ...DEFAULTS }; let s = null, m = null;
  try { m = localStorage.getItem(MUTE); s = JSON.parse(localStorage.getItem(KEY)); } catch { /* 無痕模式或資料損毀 */ }
  if (s && typeof s === 'object') for (const q of ITEMS) {
    const x = s[q.k]; if (q.o ? q.o.some(([n]) => n === x) : q.r ? Number.isFinite(x) && x >= q.r[0] && x <= q.r[1] : typeof x === 'boolean') v[q.k] = x;
  }
  v.pin = s?.pin === true && v.hints; if (m != null) v.muted = m === '1';
  if (v.preset !== 'custom' && Object.entries(PRESETS[v.preset]).some(([k, x]) => v[k] !== x)) v.preset = 'custom';
  return v;
}

export class Settings {
  constructor(G) {
    this.G = G; this.v = load(); this.on = false; this.tab = 'gfx'; this.n = 0; this.build(); this.apply(); this.sync();
    addEventListener('resize', () => { if (this.dpr !== baseRatio()) this.set('scale', this.v.scale, true); });
  }
  save() { try { localStorage.setItem(KEY, JSON.stringify(this.v)); localStorage.setItem(MUTE, this.v.muted ? '1' : '0'); } catch { /* 無痕模式 */ } }

  // ── 套用 ──
  apply(keys = Object.keys(DEFAULTS)) { for (const k of keys) this[`_${k}`]?.(this.v[k]); }
  _scale(n) { const G = this.G; this.dpr = baseRatio(); G.maxPR = G.pr = Math.min(2, (this.dpr * n) / 100); this.fresh(); G.resize(); }
  _dyn(on) { this.G.dynamic = on; if (!on && this.G.pr !== this.G.maxPR) { this.G.pr = this.G.maxPR; this.G.resize(); } else this.fresh(); }
  /** 負擔變了，讓動態解析度重新評估，不要一直停在先前降低的倍率 */
  fresh() { this.G.lowered = 0; this.G.adT = -3; this.G.ft = undefined; }
  _shadow(n) { this.G.sky.setShadow(n); this.fresh(); }
  _view(k) { const G = this.G, [far, m] = FAR[k]; for (const c of G.p2 ? [G.camera, G.p2.camera] : [G.camera]) { c.far = far; c.updateProjectionMatrix(); } G.sky.setRange(far, m); G.world.setRange(far); this.fresh(); }
  _fx(k) { const G = this.G, n = FX[k]; G.fxRate = G.smoke.rate = G.damage.smoke.rate = n; G.skids.setRate(n); }
  _traffic(k) { this.G.traffic.setDensity(CARS[k]); this.fresh(); }
  _cap(n) { this.G.capMs = n ? 1000 / n : 0; this.G.due = 0; this.fresh(); }
  _fps(on) { $('fps').hidden = !on; this.n = 0; this.t0 = 0; if (on) $('fps').textContent = '－ FPS'; }
  _muted(on) { this.G.sound.setMuted(on); this.G.syncMute(); }
  _master(n) { this.G.sound.setVolume('master', n / 100); }
  _sfx(n) { this.G.sound.setVolume('sfx', n / 100); }
  _music(n) { this.G.sound.setVolume('music', n / 100); }
  _station(i) { const s = this.G.sound.station === i ? STATIONS[i] : this.G.sound.tune(i); $('radio').textContent = `${s.icon} ${s.name}`; }
  _fov(n) { VIEW.fov = n; }
  _sens(n) { VIEW.sens = n / 100; }
  _mouseLook(k) { VIEW.mouseLook = k; this.G.player.release(); }
  _shake(n) { VIEW.shake = n / 100; }
  _north(on) { this.G.mini.north = on; }
  _hints(on) { $('hints').classList.toggle('min', !on); $('hints').classList.toggle('pin', on && this.v.pin); }

  /** 改一項設定。畫質相關的項目會讓預設變成「自訂」 */
  set(k, x, quiet) {
    const v = this.v, keys = [k]; v[k] = x;
    if (k === 'preset') { if (PRESETS[x]) { Object.assign(v, PRESETS[x]); keys.push(...Object.keys(PRESETS[x])); } } else if (!quiet && ITEMS.find((q) => q.k === k)?.hq) v.preset = 'custom';
    if (k === 'hints') v.pin = x; this.apply(keys); this.save(); this.sync();
  }
  reset() { this.v = { ...DEFAULTS }; this.apply(); this.save(); this.sync(); }
  /** 第一次玩：按鍵提示顯示一陣子後自動收起；玩家自己打開的就不收 */
  tuckHints() { if (this.v.hints && !this.v.pin) { this.v.hints = false; this._hints(false); this.save(); this.sync(); } }

  // ── 面板 ──
  build() {
    const G = this.G;
    for (const [p, items] of Object.entries(PAGES)) $(`set-${p}`).replaceChildren(...items.map((q) => this.row(q)));
    for (const b of document.querySelectorAll('#stabs button')) b.onclick = () => { this.show(b.dataset.p); G.sound.click(); };
    $('stabs').addEventListener('keydown', (e) => { const d = { ArrowRight: 1, ArrowLeft: -1 }[e.key]; if (!d) return; const t = Object.keys(PAGES); this.show(t[(t.indexOf(this.tab) + d + t.length) % t.length]); $(`stab-${this.tab}`).focus(); e.preventDefault(); });
    $('sreset').onclick = () => { this.reset(); G.sound.click(); $('smsg').textContent = '已恢復預設'; clearTimeout(this.msgT); this.msgT = setTimeout(() => ($('smsg').textContent = ''), 2200); };
    $('sdone').onclick = $('sx').onclick = () => this.close(); $('settings').addEventListener('pointerdown', (e) => { if (e.target === $('settings')) this.close(); });
    for (const id of ['tset', 'setbtn']) $(id).onclick = () => { $(id).blur(); this.open(); };
    addEventListener('keydown', (e) => { // Esc 關閉、Tab 留在面板內；其他按鍵由 main.js 擋下，不會開動車子
      if (!this.on) return; if (e.code === 'Escape') { e.stopImmediatePropagation(); e.preventDefault(); if (!e.repeat) this.close(); return; }
      if (e.key !== 'Tab') return; const f = [...$('settings').querySelectorAll('button,input')].filter((b) => b.offsetParent && b.tabIndex >= 0), i = f.indexOf(document.activeElement); e.preventDefault(); f[(i + (e.shiftKey ? -1 : 1) + f.length) % f.length]?.focus();
    }, true);
  }
  row(q) {
    const el = document.createElement('div'), id = `s-${q.k}`; el.className = `srow ${q.cls || ''}${q.wrap ? ' wide' : ''}`; el.dataset.k = q.k;
    el.innerHTML = `<div class="sl"><b id="${id}">${q.t}</b>${q.d ? `<small>${q.d}</small>` : ''}</div>`; const box = document.createElement('div'); box.className = 'sc'; el.append(box);
    if (q.o) { // 分段按鈕
      box.classList.add('seg'); box.setAttribute('role', 'radiogroup'); box.setAttribute('aria-labelledby', id);
      q.el = q.o.map(([x, t]) => { const b = document.createElement('button'); b.type = 'button'; b.textContent = t; b.setAttribute('role', 'radio'); b.onclick = () => { this.set(q.k, x); if (q.k === 'station') this.listen(); else this.G.sound.click(); }; box.append(b); return b; });
      box.addEventListener('keydown', (e) => { const d = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key]; if (!d) return; e.preventDefault(); const n = q.o.length, i = (q.o.findIndex(([x]) => x === this.v[q.k]) + d + n) % n; q.el[i].click(); q.el[i].focus(); });
    } else if (q.r) { // 滑桿
      const [lo, hi, step, u] = q.r, i = document.createElement('input'), o = document.createElement('output'); Object.assign(i, { type: 'range', min: lo, max: hi, step }); i.setAttribute('aria-labelledby', id); box.classList.add('sld'); box.append(i, o); q.el = [i, o]; q.u = u;
      i.oninput = () => { this.set(q.k, +i.value); if (q.k === 'master' || q.k === 'sfx') { this.G.sound.start(); this.G.sound.test(); } else if (q.k === 'music') this.listen(); };
    } else { // 開關
      const b = document.createElement('button'); b.type = 'button'; b.className = 'sw'; b.setAttribute('role', 'switch'); b.setAttribute('aria-labelledby', id); b.innerHTML = '<i></i><span></span>'; b.onclick = () => { this.set(q.k, !this.v[q.k]); this.G.sound.click(); }; box.append(b); q.el = [b];
    }
    return el;
  }
  /** 面板跟著目前的值更新 */
  sync() {
    for (const q of ITEMS) {
      const x = this.v[q.k]; if (q.o) q.el.forEach((b, i) => { const on = q.o[i][0] === x; b.classList.toggle('on', on); b.setAttribute('aria-checked', on); b.tabIndex = on ? 0 : -1; });
      else if (q.r) { const [lo, hi] = q.r, t = `${x}${q.u}`; q.el[0].value = x; q.el[0].style.setProperty('--p', `${((x - lo) / (hi - lo)) * 100}%`); q.el[0].setAttribute('aria-valuetext', t); q.el[1].textContent = t; }
      else { q.el[0].setAttribute('aria-checked', x); q.el[0].querySelector('span').textContent = x ? '開' : '關'; }
    }
    $('set-snd').classList.toggle('quiet', this.v.muted);
  }
  show(p) { this.tab = p; for (const k of Object.keys(PAGES)) { const on = k === p, b = $(`stab-${k}`); b.classList.toggle('on', on); b.setAttribute('aria-selected', on); b.tabIndex = on ? 0 : -1; $(`set-${k}`).hidden = !on; } $('sbody').scrollTop = 0; }
  /** 從標題、遊戲中或暫停選單打開；關閉後回到原本的畫面 */
  open() {
    const G = this.G; if (this.on || !['title', 'play', 'dialog'].includes(G.state) || (G.state === 'play' && G.pending)) return;
    this.on = true; this.back = document.activeElement; if (G.state === 'play') G.state = 'settings'; G.player.keys.clear(); G.p2?.keys.clear(); this.show(this.tab); this.sync(); $('settings').classList.add('on'); $(`stab-${this.tab}`).focus({ preventScroll: true }); G.sound.click();
  }
  close(force) {
    if (!this.on) return; const G = this.G; this.on = false; $('settings').classList.remove('on'); document.activeElement?.blur(); G.player.keys.clear(); if (this.hear) { this.hear = false; G.sound.radio?.update(0, true); }
    if (G.state === 'settings') G.state = 'play'; if (force) return; G.sound.click(); if (G.state !== 'play' && this.back?.offsetParent) this.back.focus({ preventScroll: true });
  }
  /** 調電台時，讓音樂用平常開車的音量播出來 */
  listen() { this.G.sound.start(); this.hear = true; }

  /** 每畫一格呼叫一次：試聽電台、更新 FPS 膠囊 */
  frame(now) {
    if (this.hear) this.G.sound.radio?.update(this.tab === 'snd' ? 0.5 : 0, false); if (!this.v.fps) return; this.n++; if (!this.t0) { this.t0 = now; this.n = 0; return; }
    const d = now - this.t0; if (d < 350) return; const f = (this.n * 1000) / d; this.f = this.f && Math.abs(this.f - f) < 12 ? this.f * 0.5 + f * 0.5 : f; $('fps').textContent = `${Math.round(this.f)} FPS · ${(this.G.pr / this.dpr).toFixed(1)}x`; this.n = 0; this.t0 = now;
  }
}
