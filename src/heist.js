// 雲林大劫案：搶劫計畫板、分紅、三大行動、國道運鈔車、鑽庫、漏鈔、團隊救援與結算；線上由房主統一計算進度
import * as THREE from 'three';
import { fwAt, fwPos, fwZ, FREEWAY, heightAt, PARK } from './geo.js';
import { kmAt } from './freeway.js';
import { Kit, M } from './meshkit.js';
import { COLORS, crackRate, evenShares, MAX, minShare, shiftShare, teamLives, validShares } from './crew.js';

const $ = (id) => document.getElementById(id), clamp = (v, a, b) => Math.max(a, Math.min(b, v)), hyp = Math.hypot;
const num = (v, a, b, d = 0) => (typeof v === 'number' && Number.isFinite(v) ? clamp(v, a, b) : d), int = (v, a, b) => Math.round(num(v, a, b, a));
const safe = (t) => String(t).replace(/[&<>"']/g, ''), usd = (n) => '$' + Math.round(n).toLocaleString('en-US'), mmss = (s) => `${Math.floor(Math.max(0, s) / 60)}:${String(Math.floor(Math.max(0, s) % 60)).padStart(2, '0')}`;
export const LIMIT = 480, FLOOR = 0.4, DOWN = 3, GATHER = 20, BEST = 'yunlin.heist.best';
export const HEISTS = {
  bank: { icon: '🏦', name: '西螺農會金庫', diff: '★★☆', prize: 120000, crack: 8, heat: [3, 4], par: 270, verb: '鑽開金庫', prep: ['搶裝甲接應車', '拿金庫電鑽'], steps: ['虎尾合同廳舍搶裝甲接應車，或開車到西螺接應區', '西螺東市場後巷拿電鑽與訊號干擾器', '延平老街鑽開金庫', '甩到兩星以下，送進虎尾農博公園藏身處'], vault: '延平老街金庫', out: '農博公園密林藏身處', start: 'oldstreet' },
  truck: { icon: '🚚', name: '國道一號運鈔車', diff: '★★★', prize: 180000, crack: 6, heat: [3, 4], par: 270, verb: '破門搬鈔', prep: [], steps: ['國道 227K 到 236K 之間找到運鈔車隊', '開車衝撞，把護甲打到零', '到車尾破門搬鈔，裝甲車也能開走', '甩到兩星以下，送回虎尾糖廠舊倉庫'], vault: '運鈔車尾門', out: '糖廠舊倉庫藏身處', start: 'ic230' },
  hsr: { icon: '🚄', name: '高鐵雲林站金條', diff: '★★★☆', prize: 250000, crack: 9, heat: [5, 5], par: 330, verb: '熔開金條庫', prep: ['搬高能熔門焊槍', '駭入站務通行證'], steps: ['虎尾糖廠搬高能熔門焊槍', '西螺服務區駭入通行憑證', '高鐵站前廣場熔開金條庫', '不用消星，衝過中沙大橋彰化端光門'], vault: '高鐵站前金條庫', out: '彰化端光門', start: 'sugar' },
};
const IDS = Object.keys(HEISTS), WHY = ['救援次數用完了', '八分鐘到，警方封鎖全縣', '行動中止'], TITLES = [['🔧', '金庫大盜', '鑽庫最久'], ['🏎️', '王牌車手', '車速最快'], ['🛡️', '鋼鐵護衛', '最挺得住撞擊'], ['🤝', '最佳搭檔', '全程並肩作戰']];
/** 團隊評等：漏鈔少、沒用救援又夠快就是 S */
export const gradeOf = (id, net, t, used) => { const k = 1 - net / HEISTS[id].prize; return k <= 0.12 && !used && t <= HEISTS[id].par ? 'S' : k <= 0.35 && used <= 1 ? 'A' : 'B'; };
/** 撞擊掉多少鈔票：1,500～8,000，以百元為單位 */
export const spillOf = (cost, kmh) => Math.round(clamp(1100 + cost * 110 + kmh * 18, 1500, 8000) / 100) * 100;

export class Heist {
  constructor(G) {
    this.G = G; this.run = null; this.bd = null; this.ready = new Set(); this.me = new Map(); this.lastTick = performance.now(); this.markers = []; this.props = []; this.solids = []; this.sentAt = 0; this.n = 0; this.spot = this.places();
    const c = (id, f) => { $(id).onclick = () => { G.sound.click(); f(); }; }; c('hbx', () => this.close()); c('hbgo', () => this.launch()); c('hbready', () => this.toggleReady(this.self)); c('hblobby', () => { this.close(); G.multi.open(); }); c('heistbtn', () => this.open()); c('spheist', () => this.open()); c('hquit', () => this.askQuit());
    $('heistboard').addEventListener('keydown', (e) => { if (e.key === 'Escape') { e.stopPropagation(); this.close(); } });
  }
  // ---------- 身分 ----------
  get on() { return !!this.run; }
  get multi() { return this.G.multi; }
  get online() { return !!this.G.multi?.on; }
  get host() { return !this.online || this.multi.net.host; }
  get self() { return this.online ? this.multi.net.id : 'p1'; }
  get cracking() { return !!this.run && this.run.phase === 'crack'; }
  /** 這場行動的成員：線上照房間名單，分割畫面兩人，否則一人 */
  crewNow() { return this.online ? [...this.multi.players.values()].map((p) => ({ id: p.id, name: p.name, color: p.color })) : this.G.p2 ? [{ id: 'p1', name: '阿傑', color: COLORS[0] }, { id: 'p2', name: '小涵', color: COLORS[1] }] : [{ id: 'p1', name: '你', color: COLORS[0] }]; }
  actors() { return this.G.drivers().map((P, i) => ({ P, id: this.online ? this.self : i ? 'p2' : 'p1' })); }
  best() { try { const b = JSON.parse(localStorage.getItem(BEST) || '{}'); return b && typeof b === 'object' ? b : {}; } catch { return {}; } }
  // ---------- 搶劫計畫板 ----------
  open(auto) {
    const G = this.G; if (this.on) return auto ? 0 : G.toast('💰 行動進行中，先把這票做完'); if (G.mode === 'escape' && G.state !== 'title') return G.toast('🔒 逃離中不能策劃搶劫，先切到自由模式'); if (this.multi.race.on) return G.toast('🔒 比賽中不能開計畫板'); if (G.state === 'dialog') G.closeDialog(); if (G.state !== 'play') return;
    G.state = 'heist'; G.player.keys.clear(); G.p2?.keys.clear(); document.activeElement?.blur(); $('heistboard').classList.add('on'); this.sync(); if (this.online) { if (this.host) { if (!auto) this.multi.net.send('hb', { ...this.pack(), call: 1 }); } else this.multi.net.send('hr', { k: 'ask', call: auto ? 0 : 1 }); } this.paint(); $('hbgo').focus();
  }
  close() { $('heistboard').classList.remove('on'); document.activeElement?.blur(); if (this.G.state === 'heist') this.G.state = 'play'; }
  /** 名單有變就重設分紅；選案保留 */
  sync() {
    const ids = this.crewNow().map((c) => c.id); if (!this.bd) this.bd = { id: 'bank', ids: [], shares: [] };
    if (this.host && ids.join() !== this.bd.ids.join()) { this.bd.ids = ids; this.bd.shares = evenShares(ids.length); this.ready.clear(); if (this.online && ids.length > 1) this.multi.net.send('hb', this.pack()); } for (const id of [...this.ready]) if (!ids.includes(id)) this.ready.delete(id);
    if (this.G.state === 'heist') this.paint();
  }
  pack() { return { id: this.bd.id, ids: this.bd.ids, sh: this.bd.shares, rd: [...this.ready] }; }
  change() { this.ready.clear(); if (this.online) this.multi.net.send('hb', this.pack()); this.paint(); }
  choose(id) { if (!this.host || !HEISTS[id] || this.bd.id === id) return; this.G.sound.click(); this.bd.id = id; this.change(); }
  share(i, d) { if (!this.host) return; const b = shiftShare(this.bd.shares, i, d); if (b.join() === this.bd.shares.join()) return this.G.sound.bump(); this.G.sound.click(); this.bd.shares = b; this.change(); }
  toggleReady(id) {
    if (this.online) { const v = !this.ready.has(this.self); v ? this.ready.add(this.self) : this.ready.delete(this.self); if (this.host) this.multi.net.send('hb', this.pack()); else this.multi.net.send('hr', { k: 'rd', on: v }); } else this.ready.has(id) ? this.ready.delete(id) : this.ready.add(id); this.paint();
  }
  /** 房主按下展開行動就算自己準備好 */
  get allReady() { if (!this.online) return true; return this.bd.ids.every((id) => id === this.self || this.ready.has(id)); }
  paint() {
    const b = this.bd, H = this.host, crew = this.crewNow(), best = this.best(), n = b.ids.length || 1, h = HEISTS[b.id], solo = !this.online && !this.G.p2;
    $('hbcards').replaceChildren(...IDS.map((id) => { const q = HEISTS[id], e = document.createElement('button'), r = best[id]; e.type = 'button'; e.className = id === b.id ? 'on' : ''; e.disabled = !H; e.dataset.id = id; e.setAttribute('aria-pressed', id === b.id); e.innerHTML = `<span class="ic">${q.icon}</span><b>${q.name}</b><i>${usd(q.prize)}</i><em>難度 ${q.diff}</em><ol>${q.steps.map((s) => `<li>${s}</li>`).join('')}</ol><small>${r && r.net > 0 ? `最佳紀錄　${usd(r.net)}（${safe(r.grade)} 級，${mmss(r.t)}）` : '最佳紀錄　還沒有人成功'}</small>`; e.onclick = () => this.choose(id); return e; }));
    $('hbcrew').replaceChildren(...b.ids.map((id, i) => {
      const c = crew.find((q) => q.id === id) || { name: '玩家', color: COLORS[i] }, li = document.createElement('li'), dot = document.createElement('i'), nm = document.createElement('span'), cut = document.createElement('small'), box = document.createElement('div'), rd = document.createElement(this.G.p2 ? 'button' : 'em'), up = document.createElement('button'), dn = document.createElement('button'), pc = document.createElement('b'), ok = this.ready.has(id) || (this.online && i === 0);
      li.dataset.id = id; dot.style.background = c.color; nm.textContent = c.name + (this.online && id === this.self ? '（你）' : ''); pc.textContent = `${b.shares[i]}%`; cut.textContent = `約 ${usd((h.prize * b.shares[i]) / 100)}`; dn.type = up.type = 'button'; dn.textContent = '−5%'; up.textContent = '+5%'; dn.setAttribute('aria-label', `${c.name} 少 5%`); up.setAttribute('aria-label', `${c.name} 多 5%`); dn.onclick = () => this.share(i, -1); up.onclick = () => this.share(i, 1); dn.hidden = up.hidden = !H || n < 2; dn.disabled = shiftShare(b.shares, i, -1).join() === b.shares.join(); up.disabled = shiftShare(b.shares, i, 1).join() === b.shares.join();
      rd.textContent = solo ? '單人試搶' : this.online && i === 0 ? '👑 房主' : ok ? '✅ 準備就緒' : this.G.p2 ? '按這裡準備' : '準備中…'; rd.className = ok ? 'rd ok' : 'rd'; if (this.G.p2) { rd.type = 'button'; rd.onclick = () => { this.G.sound.click(); this.toggleReady(id); }; } box.className = 'cut'; box.append(dn, pc, up); li.append(dot, nm, cut, box, rd); return li;
    }));
    $('hbsum').textContent = n > 1 ? `分紅合計 ${b.shares.reduce((a, v) => a + v, 0)}%，每人至少 ${minShare(n)}%。${H ? '調整後大家要重新按準備。' : '分紅與選案由房主決定。'}` : '一個人也能搶，全部戰利品都是你的。'; const wait = b.ids.filter((id, i) => i && !this.ready.has(id)).length;
    $('hbready').hidden = !this.online || H; $('hbready').textContent = this.ready.has(this.self) ? '↩️ 取消準備' : '✅ 準備就緒'; $('hbgo').hidden = !H; $('hbgo').disabled = !this.allReady; $('hbgo').textContent = this.allReady ? '🚀 展開行動' : `等 ${wait} 位隊友準備`; $('hblobby').hidden = !this.online;
  }
  // ---------- 開案 ----------
  launch(again) {
    if (!this.host || this.on) return; if (again) { const ids = this.crewNow().map((c) => c.id); if (ids.join() !== this.bd.ids.join()) this.sync(); } else if (!this.allReady) return; const b = this.bd; if (!validShares(b.shares, b.ids.length)) b.shares = evenShares(b.ids.length);
    if (this.online) this.multi.net.send('hs', { id: b.id, ids: b.ids, sh: b.shares, again: !!again }); this.begin(b.id, [...b.ids], [...b.shares], again);
  }
  begin(id, ids, shares, again) {
    const G = this.G, h = HEISTS[id], P = G.player; this.close(); if (G.state === 'lobby') this.multi.close(); if (G.state === 'dialog') { G.dopt = {}; G.closeDialog(); } if (G.state === 'map') G.toggleMap(false); if (this.on) this.stop(); G.hideBig(); G.settings.close(true); if (G.state === 'title' || G.mode !== 'free') G.start('free'); G.state = 'play'; G.slow = 1; if (again) this.restage(h);
    this.names = new Map(this.crewNow().map((c) => [c.id, c])); this.ready.clear(); this.me.clear(); this.stat = new Map(); this.said = {}; this.tone = 0; this.lastTick = performance.now(); this.trail = [];
    this.run = { id, ids, shares, phase: h.prep.length ? 'prep' : 'chase', t: 0, lives: teamLives(ids.length), max: teamLives(ids.length), loot: 0, prog: 0, n: 0, prep: h.prep.map(() => 0), alarm: false, gather: 0, van: id === 'truck' ? { s: this.sOf(231.6), o: 6, w: -1, v: 27, a: 100, tn: 0, stop: false, open: false, taken: '' } : null };
    G.nav = G.pin = null; G.wanted.reset(); G.stars(); G.missions.aim(null); document.body.classList.add('heist'); $('heist').hidden = false; $('mission').hidden = true; for (const q of G.drivers()) { q.heal(); q.downT = 0; q.keys.clear(); } P.armor = 100; if (id === 'truck') this.convoy(); if (id === 'bank') this.lendVan(); this.stage(); this.hud(true); G.updateRoute(true); G.sound.passed(); G.flash('passed', `${h.icon} ${h.name}`, `獎池 ${usd(h.prize)}　限時 8 分鐘　救援 ${this.run.lives} 次`, 3.4); G.sub(this.brief(), 7);
  }
  /** 重試：全隊回到這一案的集合點，車也備好 */
  restage(h) {
    const G = this.G, p = G.missions.byId[h.start], [x, z] = p.spawn, H = p.heading; G.fleet.list.filter((v) => v.wrecked && !v.driver).forEach((v) => G.fleet.remove(v)); const i = this.online ? Math.max(0, this.bd?.ids.indexOf(this.self) ?? 0) : 0;
    G.drivers().forEach((P, k) => { const j = i + k, o = (j % 2 ? 1 : -1) * 1.7, b = Math.floor(j / 2) * 5.5, X = x + Math.cos(H) * o - Math.sin(H) * b, Z = z - Math.sin(H) * o - Math.cos(H) * b; if (P.riding) { const v = P.car; P.exit(); if (!v.home) G.fleet.remove(v); } P.car = P.last = null; P.place(X, Z, H); G.enter(G.fleet.make('sports', X, Z, H), true, false, P); P.snap = true; });
  }
  brief() { return { bank: '兩件事可以分頭做：<b>虎尾合同廳舍搶裝甲車</b>，<b>西螺東市場後巷拿電鑽</b>', truck: '運鈔車隊在國道上來回跑，<b>追上去把它撞停！</b>', hsr: '兩件事可以分頭做：<b>虎尾糖廠搬焊槍</b>，<b>西螺服務區駭入通行證</b>' }[this.run.id]; }
  /** 結束或離開：收掉所有道具與畫面 */
  stop() {
    const G = this.G; if (!this.run) return; this.run = null; this.clearProps(); for (const v of [this.van, ...(this.guard || [])]) if (v && !v.gone) { if (v.driver) v.home = false; else G.fleet.remove(v); } this.van = null; this.guard = []; if (this.gate) { this.gate.visible = false; this.gate = null; } G.wanted.lock = false; G.wanted.reset(); G.stars(); G.setChase(0); document.body.classList.remove('heist'); $('heist').hidden = true; $('hbar').className = ''; $('mission').hidden = false; for (const P of G.drivers()) P.downT = 0; if (G.mode === 'free') G.missions.refresh(); G.routeAt = 0;
  }
  askQuit() { const G = this.G; if (!this.on || G.state !== 'play') return; G.dialog('<small>雲林大劫案</small><h2>要放棄這次行動嗎？</h2><p class="soft">放棄就沒有分紅，已經存下的現金不會少。</p>', '繼續行動', 0, { more: [['🏳️ 放棄行動', () => { G.dopt = {}; G.closeDialog(); this.quit(); }]] }); }
  quit() { if (!this.on) return; if (this.host) this.finish(false, 2); else { this.stop(); this.G.toast('🏳️ 你退出了行動，隊友會繼續'); this.multi.net.send('hr', { k: 'out' }); } }
  // ---------- 地點 ----------
  sOf(km) { let a = 0, b = FREEWAY.len; for (let i = 0; i < 40; i++) { const m = (a + b) / 2; if (kmAt(m) < km) a = m; else b = m; } return a; }
  places() {
    const G = this.G, by = G.missions.byId, road = (x, z) => { const q = G.map.nearest(x, z, 90, (r) => !r.decorative && !r.bridge && !r.freeway); return q ? [q.x, q.z] : [x, z]; }, toward = (id, k, side = 0) => { const t = by[id].trigger, p = by[id].pos, dx = p[0] - t[0], dz = p[1] - t[1], l = hyp(dx, dz); return { x: t[0] + (dx / l) * k - (dz / l) * side, z: t[1] + (dz / l) * k + (dx / l) * side, h: Math.atan2(-dx, -dz) }; };
    const office = G.fleet.armored ? [G.fleet.armored.x, G.fleet.armored.z] : by.office.trigger;
    return { office, pick: road(-6, 6), kit: road(29.6, 8.2), vault: [toward('oldstreet', 1.6)], hide: road((PARK.x0 + PARK.x1) / 2 - 12, (PARK.z0 + PARK.z1) / 2), torch: [by.sugar.trigger[0], by.sugar.trigger[1]], hack: [by.service.trigger, by.service.alt].filter(Boolean).map((p) => (Array.isArray(p) ? p : p.trigger || [p.x, p.z])), hsr: [toward('hsr', 5.5, -2.3), toward('hsr', 5.5, 2.3)], store: [by.sugar.trigger[0], by.sugar.trigger[1]], gate: fwPos(fwZ(-560), 6) };
  }
  lendVan() { const G = this.G, a = G.fleet.armored; if (!a || a.gone || a.wrecked) G.fleet.armored = G.fleet.park('armored', ...G.missions.byId.office.trigger); const v = G.fleet.armored; if (v) this.spot.office = [v.x, v.z]; }
  /** 目前要去的目標；前置可分頭，所以給離自己最近的那個 */
  goals() {
    const R = this.run, S = this.spot; if (!R) return []; if (R.phase === 'prep') { if (R.id === 'bank') return [R.prep[0] < 1 && { i: 0, pos: S.office, r: 9, icon: '🚐', name: '裝甲接應車', col: '#38d6ff' }, R.prep[0] < 1 && { i: 0, pos: S.pick, r: 11, icon: '🅿️', name: '西螺接應區', col: '#38d6ff', side: true }, R.prep[1] < 1 && { i: 1, pos: S.kit, r: 5, icon: '🧰', name: '金庫電鑽', col: '#ffb52e' }].filter(Boolean); return [R.prep[0] < 1 && { i: 0, pos: S.torch, r: 8, icon: '🔥', name: '熔門焊槍', col: '#ff8a4d' }, ...(R.prep[1] < 1 ? S.hack.map((p) => ({ i: 1, pos: p, r: 9, icon: '💻', name: '服務區駭入點', col: '#38d6ff', hold: true })) : [])].filter(Boolean); }
    if (R.phase === 'chase') return [{ pos: fwPos(this.vs.s, this.vs.o).slice(0, 2), r: 3, icon: '🚚', name: '運鈔車隊', col: '#ffc21a', van: true }];
    if (R.phase === 'crack') { const p = this.crackAt; return [{ pos: p, r: 7, icon: '💰', name: HEISTS[R.id].vault, col: '#ffc21a', hold: true, crack: true }]; }
    if (R.id === 'hsr') return [{ pos: S.gate.slice(0, 2), r: 12, icon: '🏁', name: '彰化端光門', col: '#0b8f55', out: true }]; return [{ pos: R.id === 'bank' ? S.hide : S.store, r: 11, icon: '🏚️', name: HEISTS[R.id].out, col: '#0b8f55', out: true }];
  }
  get crackAt() { const R = this.run, S = this.spot; if (R.id === 'truck') return fwPos(R.van.s - R.van.w * 6.6, R.van.o).slice(0, 2); const v = R.id === 'bank' ? S.vault : S.hsr; let x = 0, z = 0; for (const q of v) { x += q.x + Math.sin(q.h) * 2.4; z += q.z + Math.cos(q.h) * 2.4; } return [x / v.length, z / v.length]; }
  /** main：主要目標。依實際路程挑一次就固定，免得南北服務區在半路換來換去 */
  near(P, main) {
    let b = null; if (main) { const L = this.goals().filter((g) => !g.side), key = L.map((g) => g.name + g.pos[0].toFixed()).join(); if (L.length > 1) { let S = (this.picks ||= new WeakMap()).get(P); if (!S || S.run !== this.run || S.key !== key) { const cost = L.map((g) => this.G.map.route([P.pos.x, P.pos.z], g.pos)?.dist ?? 1e5 + hyp(g.pos[0] - P.pos.x, g.pos[1] - P.pos.z)); this.picks.set(P, (S = { run: this.run, key, i: cost.indexOf(Math.min(...cost)) })); } const g = L.find((q) => hyp(q.pos[0] - P.pos.x, q.pos[1] - P.pos.z) < q.r) || L[S.i]; return { ...g, d: hyp(g.pos[0] - P.pos.x, g.pos[1] - P.pos.z) }; } }
    for (const g of this.goals()) { if (main && g.side) continue; const d = hyp(g.pos[0] - P.pos.x, g.pos[1] - P.pos.z); if (!b || d < b.d) b = { ...g, d }; } return b; }
  target() { const g = this.near(this.G.player, true); return g && { pos: g.pos, r: 0, name: g.name, place: null }; }
  marks() { return this.goals().filter((g) => !g.side).map((g) => ({ x: g.pos[0], z: g.pos[1], icon: g.icon, col: g.col, name: g.name, pulse: true })); }
  // ---------- 場景道具 ----------
  mark(pos, r, color, y) {
    const G = this.G, g = new THREE.Group(), add = { transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, toneMapped: false, fog: false }, ring = new THREE.Mesh(new THREE.RingGeometry(r - 0.5, r, 56).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color, opacity: 0.85, ...add })), beam = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 1.8, 60, 20, 1, true).translate(0, 30, 0), new THREE.MeshBasicMaterial({ color, opacity: 0.16, ...add })); ring.position.y = 0.12; g.add(ring, beam); g.userData.ring = ring; g.position.set(pos[0], y ?? heightAt(pos[0], pos[1]), pos[1]); G.scene.add(g); this.markers.push(g); return g;
  }
  prop(o, x, z, h, y) { o.position.set(x, y ?? heightAt(x, z), z); o.rotation.y = h; this.G.scene.add(o); this.props.push(o); return o; }
  /** 可以撿的裝備箱：電鑽或焊槍 */
  kit(pos, hot) { const k = new Kit(), g = new THREE.Group(), b = new THREE.Group(); k.box(M.matte, '#20262e', 1.1, 0.5, 0.6, 0, 0.35, 0); k.box(M.metal, '#ffc21a', 1.14, 0.08, 0.64, 0, 0.62, 0); k.box(M.metal, '#c9ced6', 0.3, 0.1, 0.1, 0, 0.74, 0); k.box(M.gloss, hot ? '#ff6a2b' : '#19b6d8', 0.24, 0.26, 0.9, 0, 1.02, 0.05); k.box(M.metal, '#dfe4ea', 0.09, 0.09, 0.7, 0, 1.04, 0.75); b.add(k.build()); g.add(b); g.userData.spin = b; return this.prop(g, pos[0], pos[1], 0); }
  clearProps() { this.G.world.freeway.quiet = null; const drop = (o) => { this.G.scene.remove(o); o.traverse((m) => { if (m.isMesh && m.parent?.userData.ring) { m.geometry.dispose(); m.material.dispose(); } }); }; this.markers.forEach(drop); this.props.forEach(drop); this.markers = []; this.props = []; this.solids = []; }
  /** 依階段擺出道具與光圈 */
  stage() {
    const R = this.run, G = this.G, S = this.spot; this.clearProps(); this.stageKey = `${R.phase}${R.prep.map((v) => (v >= 1 ? 1 : 0)).join('')}`; for (const g of this.goals()) if (!g.van) this.mark(g.pos, g.r, g.out ? '#5dffb0' : g.col); if (R.phase === 'prep') { if (R.id === 'bank' && R.prep[1] < 1) this.kit(S.kit); if (R.id === 'hsr' && R.prep[0] < 1) this.kit(S.torch, true); }
    const vault = (q, y) => { this.prop(G.models.clone('heist_vault_loot.glb'), q.x, q.z, q.h, y); this.solids.push([q.x - Math.sin(q.h) * 0.5, q.z - Math.cos(q.h) * 0.5, 1.5]); }; if (R.id === 'truck') { if (R.phase !== 'chase') { const [x, z, h] = fwPos(R.van.s - R.van.w * 5.2, R.van.o); vault({ x, z, h: h + (R.van.w > 0 ? Math.PI : 0) }); } } else for (const q of R.id === 'bank' ? S.vault : S.hsr) vault(q);
    if (R.id === 'hsr') for (const s of [-1, 1]) { const a = S.hsr[0], b = S.hsr[1], l = hyp(b.x - a.x, b.z - a.z), ux = (b.x - a.x) / l, uz = (b.z - a.z) / l, x = (a.x + b.x) / 2 + ux * s * 8.5, z = (a.z + b.z) / 2 + uz * s * 8.5; this.prop(G.models.clone('escape_roadblock.glb'), x, z, a.h); }
    if (R.id === 'hsr' && R.phase === 'escape') { this.gate = G.escape.exits.f; this.gate.visible = true; }
  }
  // ---------- 國道運鈔車隊 ----------
  convoy() {
    const G = this.G; this.vs = { ...this.run.van }; const mk = (type, tag) => Object.assign(G.fleet.make(type, 0, 0, 0, { ai: true, home: true }), { locked: true, convoy: tag, siren: true, mode: 'convoy' }); this.van = mk('armored', 'van'); this.guard = [mk('police', 'guard'), mk('police', 'guard')]; for (const v of this.guard) v.escort = true; this.setConvoy(0);
  }
  setConvoy(dt) {
    this.G.world.freeway.quiet = this.run.phase === 'chase' ? { s: this.vs.s, w: this.vs.w } : null; const v = this.vs, put = (q, ds, o) => { const s = clamp(v.s + v.w * ds, 4, FREEWAY.len - 4), k = v.tn, [x, z, h] = fwPos(s, o * (1 - 2 * k)); q.speed = k ? 9 : v.v; q.brake = v.stop && v.v > 0.5 ? 1 : 0; q.place(x, z, h + (v.w > 0 ? 0 : Math.PI) + k * Math.PI); q.roll(q.speed * dt, k ? 0.4 : 0); };
    if (this.van && !this.run.van.open) put(this.van, 0, v.o); const sg = -v.w; this.guard.forEach((q, i) => !q.gone && put(q, i ? -14 : 14, sg * (i ? 9.5 : 2.5)));
  }
  /** 房主計算車隊：車道前方有慢車就跟車，到兩端大橋就迴轉 */
  simVan(dt) {
    const v = this.run.van, lo = this.sOf0 ??= this.sOf(227.2), hi = this.sOf1 ??= this.sOf(235.9); if (v.open) return; if (v.stop) { v.v = Math.max(0, v.v - dt * 13); const g = -v.w * 11.3; v.o += (g - v.o) * (1 - Math.exp(-dt * 1.6)); } else if (v.tn > 0) { v.tn += dt / 3.2; if (v.tn >= 1) { v.tn = 0; v.w = -v.w; v.o = -v.w * 6; } return; }
    else { let top = v.a < 30 ? 17 : v.a < 60 ? 21 : v.a < 100 ? 24 : 27; for (const a of this.G.world.freeway?.agents || []) { const d = (a.s - v.s) * v.w; if (Math.sign(a.o) === Math.sign(v.o) && Math.abs(a.o - v.o) < 2.4 && d > 0 && d < 22) top = Math.min(top, Math.max(12, a.v)); } v.v += clamp(top - v.v, -dt * 12, dt * 6); if ((v.w > 0 && v.s > hi) || (v.w < 0 && v.s < lo)) v.tn = 0.001; } v.s += v.w * v.v * dt;
  }
  /** 有人撞到車隊；cost 是撞擊力，速差越大扣越多 */
  vanHit(v, cost, dx, dz, kmh) { const R = this.run; if (!R || R.phase !== 'chase' || v.convoy !== 'van') return; const d = clamp((4 + cost * 0.75) * (R.ids.length < 2 ? 1.3 : 1), 6, 26), A = this.actors().sort((a, b) => hyp(a.P.pos.x - v.x, a.P.pos.z - v.z) - hyp(b.P.pos.x - v.x, b.P.pos.z - v.z))[0]; this.G.damage.spark(v, dx, dz); this.st(A.id).vd += d; this.G.toast(`💥 運鈔車護甲 −${Math.round(d)}%`); if (this.host) this.vanDmg(d); else this.multi.net.send('hu', { k: 'hit', d: Math.round(d * 10) / 10 }); }
  vanDmg(d) { const R = this.run; if (R?.phase !== 'chase') return; R.van.a = Math.max(0, R.van.a - d); if (R.van.a < 3) R.van.a = 0; if (R.van.a <= 0) { R.van.stop = true; if (R.van.tn) { R.van.w = R.van.tn > 0.5 ? -R.van.w : R.van.w; R.van.tn = 0; R.van.o = -R.van.w * 6; } } this.urgent = true; }
  /** 搬完錢，裝甲車解鎖修好，按 F 就能開走 */
  openVan() { const v = this.van; if (!v || v.gone) return; Object.assign(v, { locked: false, convoy: null, ai: false, siren: false, mode: null, speed: 0, brake: 0 }); this.G.damage.repair(v); for (const q of this.guard) { q.siren = false; q.speed = 0; } }
  /** 上車時呼叫：隊友要知道運鈔車被誰開走 */
  entered(v) { if (!this.run || v !== this.van || !this.run.van?.open || this.run.van.taken) return; this.G.toast('🚐 搶到裝甲運鈔車！耐撞又能推開警車'); if (this.host) this.run.van.taken = this.self; else this.multi.net.send('hu', { k: 'took' }); }
  /** 分割畫面時，警車輪流盯著離得最近的那一位 */
  prey() { const G = this.G, B = G.p2; if (!this.on || !B) return null; const A = G.player; if ((this.preyAt || 0) > G.time && !(this.preyP?.downT > 0) && (this.preyP === A || this.preyP === B)) return this.preyP; this.preyAt = G.time + 4; const c = G.wanted.cops.filter((q) => q.mode === 'chase'), d = (P) => (P.downT > 0 ? 1e6 : c.length ? Math.min(...c.map((q) => hyp(q.x - P.pos.x, q.z - P.pos.z))) : P.riding ? 0 : 1); return (this.preyP = d(B) < d(A) ? B : A); }
  /** 通緝上限：得手前最多兩星，之後照劫案設定，免得還沒開搶就被圍死 */
  get cap() { const R = this.on && this.run; return !R ? 5 : R.phase === 'prep' || R.phase === 'chase' ? 2 : HEISTS[R.id].heat[R.phase === 'crack' ? 0 : 1]; }
  // ---------- 倒下與復活 ----------
  isDown(P) { return this.on && P.downT > 0; }
  down(why, by, P = this.G.player) {
    const G = this.G; if (!this.run || P.downT > 0) return; P.downT = DOWN; P.keys.clear(); P.speed = 0; P.nosOn = false; G.sound.doom(); G.setChase(0); if (!G.p2) G.flash(why === 'busted' ? 'busted' : 'wasted', why === 'busted' ? '被攔下來了' : '倒下了', '隊友撐住！三秒後歸隊', 2.8); else G.toast(`🚑 ${P === G.p2 ? '小涵' : '阿傑'}${why === 'busted' ? '被攔下' : '倒下'}，三秒後歸隊`); const id = P === G.p2 ? 'p2' : this.self; this.st(id).dn++; if (this.host) this.lose(id); else this.multi.net.send('he', { k: 'down' });
  }
  lose(id) { const R = this.run; if (!R) return; if (R.lives <= 0) return this.finish(false, 0); R.lives--; this.urgent = true; const n = this.names.get(id)?.name || '隊友'; if (this.online) this.multi.net.send('he', { k: 'down', id, l: R.lives }); if (R.ids.length > 1 && id !== this.self) this.G.toast(`🚑 ${safe(n)} 倒下，救援剩 ${R.lives} 次`); this.hud(true); }
  revive(P) {
    this.picks?.delete(P);
    const G = this.G, W = G.wanted, bad = (q) => W.cops.some((c) => c.mode !== 'leave' && hyp(c.x - q[0], c.z - q[1]) < 28), T = this.trail.filter((q) => q[3] === P && !bad(q)); let at = T.filter((q) => hyp(q[0] - P.pos.x, q[1] - P.pos.z) > 25).pop() || T.pop(); if (!at) { const q = G.map.nearest(P.pos.x, P.pos.z, Infinity, (r) => !r.decorative && !r.bridge && !r.lot); at = [q.x, q.z, Math.atan2(q.ux, q.uz)]; }
    const was = P.riding ? P.car : null, type = was && !was.wrecked && was.burn == null && was.hp > 0 ? was.type : 'sports', col = was?.color, keep = was && was === this.van; if (was) { P.exit(); if (!was.home && !was.wrecked) G.fleet.remove(was); } P.car = P.last = null; P.place(at[0], at[1], at[2]); P.heal(); P.armor = 50; for (const c of W.cops) W.leave(c); W.nextCop = 5; W.bust = 0; G.locals.scatter(P.pos.x, P.pos.z); G.escape.inv = 3; if (keep && !was.wrecked) { was.place(at[0], at[1], at[2]); G.damage.repair(was); G.enter(was, true, false, P); } else G.enter(G.fleet.make(type, at[0], at[1], at[2], { color: col }), true, false, P); P.snap = true; P.keys.clear(); G.toast('💪 滿血歸隊，車也備好了'); G.updateRoute(true);
  }
  // ---------- 漏鈔 ----------
  spill(P, cost, kmh = 30) {
    const R = this.run; if (!R || R.phase !== 'escape' || P.downT > 0 || cost < 3) return; const id = P === this.G.p2 ? 'p2' : this.self; this.st(id).h += cost; if (this.G.time < (P.spillAt || 0)) return; P.spillAt = this.G.time + 1.1; const n = spillOf(cost, kmh); if (this.host) this.dropCash(id, n); else this.multi.net.send('he', { k: 'spill', n });
  }
  dropCash(id, n) { const R = this.run; if (!R || R.phase !== 'escape') return; const real = Math.min(int(n, 1500, 8000), Math.max(0, R.loot - HEISTS[R.id].prize * FLOOR)); if (real < 1) return; R.loot -= real; this.urgent = true; if (this.online) this.multi.net.send('he', { k: 'spill', id, n: real, l: R.loot }); this.spilled(id, real); }
  spilled(id, n) {
    const G = this.G, e = document.createElement('b'), own = id === this.self || id === 'p2', c = this.names.get(id); e.textContent = `💸 撞擊掉鈔 -${usd(n)}！`; if (!own && c) e.textContent = `💸 ${c.name} 掉鈔 -${usd(n)}！`; $('hspill').replaceChildren(e); G.sound.bills(); const P = id === 'p2' ? G.p2 : own ? G.player : this.multi.rivals.get(id); if (P) this.burst(P.pos.x, (P.pos.y || 0) + 1.3, P.pos.z, 26, 0.35); this.hud(true);
  }
  burst(x, y, z, n, gold = 0.5) { const fx = this.G.missions.fx, A = (this.bill ||= new THREE.Color('#57d07c')), B = (this.coin ||= new THREE.Color('#ffc83d')); for (let i = 0; i < n; i++) { const a = Math.random() * 6.28, v = 1.5 + Math.random() * 4.5; fx.emit(x, y, z, Math.cos(a) * v, 3 + Math.random() * 6, Math.sin(a) * v, Math.random() < gold ? B : A, 0.9 + Math.random() * 1.1, 9); } }
  // ---------- 每格更新 ----------
  st(id) { let s = this.stat.get(id); if (!s) this.stat.set(id, (s = { c: 0, v: 0, h: 0, ar: 0, vd: 0, dn: 0 })); return s; }
  /** 我（或同機兩人）現在在做什麼：站在哪個光圈、有沒有按住、通緝幾星 */
  sense(A, dt) {
    const { P, id } = A, R = this.run, s = this.st(id), G = this.G, out = { e: 0, got: 0, r: false, w: G.wanted.level }, free = !(P.downT > 0) && G.state === 'play', held = P === G.p2 ? P.keys.has('KeyI') : P.keys.has('KeyE'), slow = Math.abs(P.speed) < 4; if (P.riding) { if (R.phase === 'escape' || R.phase === 'chase') s.v = Math.max(s.v, Math.abs(P.speed) * 3); if (P.type === 'armored') s.ar += dt; } A.g = null;
    if (!free) return out; for (const g of this.goals()) { const d = hyp(g.pos[0] - P.pos.x, g.pos[1] - P.pos.z); if (d > g.r) continue; if (g.hold) { if (Math.abs(P.pos.y - heightAt(g.pos[0], g.pos[1])) < 3) { A.g = g; if (held && slow) out.e = g.crack ? 3 : g.i + 1; } } else if (g.out) { if (R.id !== 'hsr') out.r = true; } else if (!g.van && (g.name !== '裝甲接應車' && (g.name !== '西螺接應區' || (P.riding && P.car.T.car)))) out.got |= 1 << g.i; }
    if (R.id === 'bank' && P.riding && P.type === 'armored') out.got |= 1; if (R.id === 'hsr' && R.phase === 'escape') { const f = fwAt(P.pos.x, P.pos.z); if (f && Math.abs(f.o) < 14.5 && f.s <= fwZ(-560)) P.crossed = this.run; out.r = P.crossed === this.run; } if (out.e === 3) s.c += dt; return out;
  }
  update(dt) {
    const R = this.run; if (!R) return; const G = this.G, t = G.time; for (const P of G.drivers()) { if (P.downT > 0) { P.speed = 0; P.keys.clear(); if (G.state !== 'end' && (P.downT -= dt) <= 0) { P.downT = 0; this.revive(P); } } else if ((P.trailT = (P.trailT || 0) - dt) < 0 && !P.deck && P.pos.y > -1 && P.pos.y < 2.5 && G.map.nearest(P.pos.x, P.pos.z, 7, (r) => !r.decorative && !r.lot && !r.bridge)) { P.trailT = 1.2; this.trail.push([P.pos.x, P.pos.z, P.heading, P]); if (this.trail.length > 40) this.trail.shift(); } for (const [x, z, r] of this.solids) { const dx = P.pos.x - x, dz = P.pos.z - z, d = hyp(dx, dz), m = r + (P.riding ? 0.9 : 0.35); if (d < m && d > 1e-3) { P.pos.x += (dx / d) * (m - d); P.pos.z += (dz / d) * (m - d); P.speed *= 0.8; } } }
    this.acts = this.actors(); for (const A of this.acts) { const s = this.sense(A, dt); this.me.set(A.id, { ...s, at: performance.now() }); } this.tick(); if (!this.run) return; if (R.van) { const v = this.vs, q = R.van; if (this.host) Object.assign(v, q); else { v.w = q.w; v.v = q.v; v.stop = q.stop; const lead = q.s + (q.tn || q.stop ? 0 : q.w * q.v * Math.min(0.4, (performance.now() - (q.at || 0)) / 1000)); if (Math.abs(lead - v.s) > 45) v.s = lead; v.s += (q.tn ? 0 : q.w * q.v * dt) + (lead - v.s) * (1 - Math.exp(-dt * 5)); v.o += (q.o - v.o) * (1 - Math.exp(-dt * 8)); v.tn = q.tn; } this.setConvoy(dt); if (R.phase === 'crack' && this.n % 3 === 0) { const c = this.van; G.damage.smoke.emit(c.x + Math.sin(c.h) * 2.4 + (Math.random() - 0.5), c.pos.y + 1.5, c.z + Math.cos(c.h) * 2.4 + (Math.random() - 0.5), 0, 1.6, 0, 0.7, 1.6, 0.5, 1.1); } }
    for (const m of this.markers) { m.userData.ring.scale.setScalar(1 + Math.sin(t * 3) * 0.03); } for (const p of this.props) if (p.userData.spin) { p.userData.spin.rotation.y = t * 1.6; p.userData.spin.position.y = 0.25 + Math.sin(t * 2.4) * 0.12; } this.noise(dt); if (this.n++ % 6 === 0) this.hud();
  }
  noise(dt) { const R = this.run, G = this.G; if (R.phase !== 'crack' || !R.alarm || G.state === 'end') return; const [x, z] = this.crackAt, d = Math.min(...G.drivers().map((P) => hyp(P.pos.x - x, P.pos.z - z))), k = clamp(1 - d / 90, 0, 1); if ((this.tone -= dt) < 0) { this.tone = 0.3; if (k) { if (R.n) { G.sound.drill(k); const a = Math.random() * 6.28; if (d < 40) this.G.sparks(x + Math.cos(a) * 0.6, heightAt(x, z) + 1.2, z + Math.sin(a) * 0.6); } if ((this.beatN = (this.beatN || 0) + 1) % 4 === 0) G.sound.vaultAlarm(k); } } }
  /** 房主推進進度；分頁在背景時也由計時器補上 */
  tick() {
    const now = performance.now(), dt = clamp((now - this.lastTick) / 1000, 0, 1); this.lastTick = now; const R = this.run, G = this.G; if (!R) return; if (!this.online && !['play', 'heist'].includes(G.state)) return; if (!this.host) { R.t += dt; return; } this.sim(dt); if (this.run && this.online && (this.urgent || now - this.sentAt > 170)) { this.urgent = false; this.sentAt = now; this.multi.net.send('hu', this.state()); }
  }
  sim(dt) {
    const R = this.run, H = HEISTS[R.id], now = performance.now(); R.t += dt; if (R.t >= LIMIT) return this.finish(false, 1); if (R.van) this.simVan(dt); const reps = R.ids.map((id) => this.me.get(id)).filter((m) => m && now - m.at < 2500);
    if (R.phase === 'prep') { for (const m of reps) { for (let i = 0; i < R.prep.length; i++) { if (R.id === 'hsr' && i === 1) continue; if (m.got & (1 << i)) R.prep[i] = 1; } } if (R.id === 'hsr' && R.prep[1] < 1 && reps.some((m) => m.e === 2)) R.prep[1] = Math.min(1, R.prep[1] + dt / 4); if (R.prep.every((v) => v >= 1)) R.phase = 'crack'; } else if (R.phase === 'chase') { if (R.van.stop && R.van.v <= 0.05) R.phase = 'crack'; }
    else if (R.phase === 'crack') { R.n = reps.filter((m) => m.e === 3).length; if (R.n) { R.alarm = true; R.prog = Math.min(1, R.prog + (dt / H.crack) * crackRate(R.n)); if (R.prog >= 1) { R.phase = 'escape'; R.loot = H.prize; R.n = 0; if (R.van) R.van.open = true; } } }
    else if (R.phase === 'escape') { const alive = R.ids.filter((id) => this.names.has(id) && (!this.online || this.multi.players.has(id))), here = alive.filter((id) => this.me.get(id)?.r); if (here.length && !R.gather) R.gather = GATHER; if (R.gather) R.gather = Math.max(0.001, R.gather - dt); if (!here.length) R.gather = 0; if (here.length && (R.id === 'hsr' ? here.length === alive.length || R.gather <= 0.001 : here.some((id) => this.me.get(id).w <= 2) || (alive.length > 1 && here.length === alive.length && R.gather > 0.001))) return this.finish(true); }
    this.react();
  }
  /** 階段一變就換道具、響警報、升星 */
  react() {
    const R = this.run, G = this.G, H = HEISTS[R.id], D = this.said, W = G.wanted; R.prep.forEach((v, i) => { if (v >= 1 && !D[`p${i}`]) { D[`p${i}`] = true; G.sound.pickup(); G.toast(`✅ 前置完成：${H.prep[i]}`); } });
    if (R.alarm && !D.alarm) { D.alarm = true; if (R.id !== 'truck') W.atLeast(H.heat[0], R.id === 'hsr' ? '高鐵站金庫警報！五星追緝' : '金庫警報大響！巡守警車趕來'); W.lock = true; W.nextCop = 3.5; G.sound.vaultAlarm(1); } if (R.van?.a <= 0 && !D.stop) { D.stop = true; G.sound.crash(0.8); G.flash('passed', '運鈔車停下來了！', '到車尾按住 E 破門搬鈔', 2.6); W.atLeast(4, '國道運鈔車遭劫！四星追緝'); W.nextCop = 4; }
    if (R.phase === 'escape' && !D.esc) { D.esc = true; W.lock = false; W.bust = 0; W.atLeast(H.heat[1], '全縣追緝，別讓他們帶錢跑掉'); const [x, z] = this.crackAt, y = heightAt(x, z) + 1.4; this.burst(x, y, z, 130, 0.55); G.sound.bills(); G.sound.passed(); G.flash('passed', `${usd(H.prize)} 到手！`, R.id === 'hsr' ? '上國道往北，衝過中沙大橋光門' : `甩到兩星以下，送到${H.out}`, 3.2); if (R.van) this.openVan(); }
    if (R.van?.taken && R.van.taken !== this.self && this.van && !this.van.driver && !this.van.gone && this.online) { G.fleet.remove(this.van); } const key = `${R.phase}${R.prep.map((v) => (v >= 1 ? 1 : 0)).join('')}`; if (key !== this.stageKey) { this.stage(); G.routeAt = 0; G.updateRoute(true); this.hud(true); }
  }
  // ---------- 結算 ----------
  finish(win, why = 0) {
    const R = this.run; if (!R || !this.host) return; const ids = R.ids, pick = (k, no) => ids.filter((id) => !no.has(id)).sort((a, b) => this.score(b, k) - this.score(a, k))[0], tt = new Map(), used = new Set(); for (const k of [0, 1, 2]) { const id = pick(k, used); if (id && this.score(id, k) > 0) { used.add(id); tt.set(id, k); } } const r = { win: !!win, why, net: win ? Math.round(R.loot) : 0, t: Math.round(R.t * 10) / 10, l: R.lives, tt: ids.map((id) => tt.get(id) ?? 3) }; if (this.online) this.multi.net.send('he', { k: 'end', ...r, tm: r.t }); this.settle(r);
  }
  score(id, k) { const s = this.stat.get(id); return !s ? 0 : k === 0 ? s.c : k === 1 ? s.v : 200 + s.ar * 3 + s.vd - s.h - s.dn * 60; }
  settle(r) {
    const R = this.run, G = this.G; if (!R) return; const H = HEISTS[R.id], crew = this.names, used = R.max - r.l, g = gradeOf(R.id, r.net, r.t, used), cuts = R.shares.map((p) => Math.round((r.net * p) / 100)), mine = this.online ? cuts[R.ids.indexOf(this.self)] || 0 : cuts.reduce((a, b) => a + b, 0), again = this.host ? [['🔁 立即重試（本劫案）', () => { G.hideBig(); G.state = 'play'; this.launch(true); }], ['💰 搶劫計畫板', () => { this.back(); this.open(); }]] : []; this.stop(); if (G.state === 'map') G.toggleMap(false); if (G.state === 'lobby') this.multi.close(); if (G.state === 'settings') G.settings.close(true); if (G.state === 'dialog') { G.dopt = {}; G.closeDialog(); } if (G.state === 'fix') { G.fix = null; $('fade').classList.remove('on'); } G.pending = false; G.dlg = (G.dlg || 0) + 1; G.state = 'end'; for (const P of G.drivers()) P.keys.clear();
    if (r.win) { G.addCash(mine); G.sound.victory(); const b = this.best(), o = b[R.id]; if (!o || !(o.net >= r.net)) { b[R.id] = { net: r.net, grade: g, t: r.t }; try { localStorage.setItem(BEST, JSON.stringify(b)); } catch { /* 無痕模式 */ } } for (const P of G.drivers()) this.burst(P.pos.x, P.pos.y + 2, P.pos.z, 70, 0.6); } else G.sound.doom();
    const rows = R.ids.map((id, i) => { const c = crew.get(id) || { name: '玩家', color: '#fff' }, T = TITLES[int(r.tt?.[i], 0, 3)]; return `<li><i style="background:${/^#[0-9a-f]{6}$/i.test(c.color) ? c.color : '#fff'}"></i><span>${safe(c.name)}<small>${T[0]} ${T[1]}・${T[2]}</small></span><em>${R.shares[i]}%</em><b>${usd(cuts[i])}</b></li>`; }).join('');
    const stats = r.win ? `<div class="hsum"><div><small>原始獎池</small><b>${usd(H.prize)}</b></div><div class="neg"><small>途中漏鈔</small><b>−${usd(H.prize - r.net)}</b></div><div class="net"><small>實得總額</small><b>${usd(r.net)}</b></div><div class="gr"><small>團隊評等</small><b>${g}</b></div></div><ul class="hcut">${rows}</ul><p class="hmy">${this.online ? '你的分紅' : G.p2 ? '兩人合計' : '存入現金'} <b>+${usd(mine)}</b>　目前現金 ${usd(G.cash)}　用時 ${mmss(r.t)}</p>` : `<div class="hsum"><div><small>原始獎池</small><b>${usd(H.prize)}</b></div><div class="net"><small>實得總額</small><b>$0</b></div><div><small>用時</small><b>${mmss(r.t)}</b></div></div><p class="hmy">已經存下的現金不受影響。${this.host ? '' : '等房主決定要不要重試。'}</p>`;
    G.big(r.win ? 'escaped' : 'wasted', r.win ? '分贓成功！' : '行動失敗', `${H.icon} ${H.name}　${r.win ? '戰利品全數入袋' : WHY[int(r.why, 0, 2)]}`, `<div class="hend">${stats}</div>`, [...again, ['🌆 回到街頭', () => this.back()], ['🏠 標題畫面', () => G.toTitle()]], 500); $('big').classList.add('heist'); this.sync();
  }
  back() { const G = this.G; G.hideBig(); G.state = 'play'; G.slow = 1; G.escape.inv = 3; for (const P of G.drivers()) { P.heal(); P.keys.clear(); if (P.riding && (P.car.wrecked || P.car.gone)) P.exit(); } G.updateRoute(true); }
  // ---------- 連線 ----------
  state() { const R = this.run, r = (v) => Math.round(v * 100) / 100, v = R.van; return { k: 'st', p: ['prep', 'chase', 'crack', 'escape'].indexOf(R.phase), tm: r(R.t), l: R.lives, c: Math.round(R.loot), g: r(R.prog), n: R.n, pr: R.prep.map(r), a: R.alarm, w: Math.ceil(R.gather), vn: v && [r(v.s), r(v.o), v.w, r(v.v), r(v.a), r(v.tn), v.stop ? 1 : 0, v.open ? 1 : 0], x: v?.taken || '' }; }
  /** 送出自己的狀況給房主，與狀態封包同頻率 */
  report() { if (!this.run || !this.online || this.host) return; const m = this.me.get(this.self), s = this.st(this.self), now = performance.now(); if (!m) return; const key = `${m.e}${m.got}${m.r}${m.w}`; if (key === this.lastKey && now - (this.repAt || 0) < 400) return; this.lastKey = key; this.repAt = now; this.multi.net.send('hu', { k: 'me', e: m.e, got: m.got, r: m.r, w: m.w, s: [s.c, s.v, s.h, s.ar, s.vd, s.dn].map((v) => Math.round(v * 10) / 10) }); }
  pulse() { this.tick(); this.report(); }
  left(id) { if (this.host && !this.on) return this.sync(); this.me.delete(id); this.ready.delete(id); if (this.G.state === 'heist') this.paint(); }
  take(m, who, H) {
    const G = this.G, R = this.run, N = this.multi.net, me = N.id, now = performance.now(); if (G.state === 'title' && m.t !== 'hb') return;
    if (m.t === 'hb' && H) { const ids = Array.isArray(m.ids) ? m.ids.filter((i) => typeof i === 'string').slice(0, MAX) : []; if (!HEISTS[m.id] || !ids.includes(me) || !validShares(m.sh, ids.length)) return; this.bd = { id: m.id, ids, shares: [...m.sh] }; this.ready = new Set(Array.isArray(m.rd) ? m.rd.filter((i) => ids.includes(i)) : []); if (m.call) this.call(who); if (G.state === 'heist') this.paint(); return; }
    if (m.t === 'hr' && N.host) { if (m.k === 'ask') { this.sync(); if (m.call && now - (who.callAt || -1e9) > 4000) { who.callAt = now; N.send('hb', { ...this.pack(), call: 1 }); this.call(who); } else N.send('hb', this.pack()); } else if (m.k === 'rd' && this.bd) { m.on === true ? this.ready.add(m.u) : this.ready.delete(m.u); N.send('hb', this.pack()); if (G.state === 'heist') this.paint(); } else if (m.k === 'out' && R) { this.names.delete(m.u); this.me.delete(m.u); G.toast(`🏳️ ${safe(who.name)} 退出行動`); } return; }
    if (m.t === 'hs' && H) { const ids = Array.isArray(m.ids) ? m.ids.filter((i) => typeof i === 'string').slice(0, MAX) : []; if (!HEISTS[m.id] || !ids.includes(me) || !validShares(m.sh, ids.length)) return; this.bd = { id: m.id, ids, shares: [...m.sh] }; return this.begin(m.id, ids, [...m.sh], m.again === true); } if (!R || !R.ids.includes(m.u)) return;
    if (m.t === 'hu') { if (H && m.k === 'st') return this.absorb(m); if (!N.host) return; if (m.k === 'me') { this.me.set(m.u, { e: int(m.e, 0, 3), got: int(m.got, 0, 3), r: m.r === true, w: int(m.w, 0, 5), at: now }); if (Array.isArray(m.s)) { const [c, v, h, ar, vd, dn] = m.s; this.stat.set(m.u, { c: num(c, 0, 500), v: num(v, 0, 300), h: num(h, 0, 9999), ar: num(ar, 0, 500), vd: num(vd, 0, 999), dn: num(dn, 0, 20) }); } } else if (m.k === 'hit') { if (now - (who.hitAt || -1e9) < 280) return; who.hitAt = now; this.vanDmg(num(m.d, 0, 26)); } else if (m.k === 'took' && R.van?.open && !R.van.taken) { R.van.taken = m.u; this.urgent = true; G.toast(`🚐 ${safe(who.name)} 開走裝甲運鈔車`); } return; }
    if (m.t === 'he') { if (H) { if (m.k === 'spill') { R.loot = num(m.l, 0, 250000); this.spilled(String(m.id), num(m.n, 0, 8000)); } else if (m.k === 'down') { R.lives = int(m.l, 0, 3); if (m.id !== me) G.toast(`🚑 ${safe(this.names.get(m.id)?.name || '隊友')} 倒下，救援剩 ${R.lives} 次`); this.hud(true); } else if (m.k === 'end') this.settle({ win: m.win === true, why: int(m.why, 0, 2), net: num(m.net, 0, HEISTS[R.id].prize), t: num(m.tm, 0, 600), l: int(m.l, 0, 3), tt: Array.isArray(m.tt) ? m.tt : [] }); return; } if (!N.host) return; if (m.k === 'spill') { if (now - (who.spillAt || -1e9) < 900) return; who.spillAt = now; this.dropCash(m.u, num(m.n, 1500, 8000, 1500)); } else if (m.k === 'down') { if (now - (who.downAt || -1e9) < 2500) return; who.downAt = now; this.lose(m.u); } }
  }
  call(who) { const G = this.G; if (this.on || G.state === 'heist') return; if (G.state === 'play' && Math.abs(G.player.speed) < 3 && G.mode === 'free') return this.open(true); G.toast(`💰 ${safe(who.name)} 開了搶劫計畫板，按 <kbd>B</kbd> 加入`); }
  absorb(m) {
    const R = this.run; R.phase = ['prep', 'chase', 'crack', 'escape'][int(m.p, 0, 3)]; R.t = num(m.tm, 0, 600); R.lives = int(m.l, 0, 3); R.loot = num(m.c, 0, 250000); R.prog = num(m.g, 0, 1); R.n = int(m.n, 0, 6); R.alarm = m.a === true; R.gather = num(m.w, 0, 20); if (Array.isArray(m.pr)) R.prep = R.prep.map((v, i) => num(m.pr[i], 0, 1)); if (R.van && Array.isArray(m.vn)) { const [s, o, w, v, a, tn, st, op] = m.vn; R.van = { s: num(s, 0, FREEWAY.len), o: num(o, -13, 13), w: w < 0 ? -1 : 1, v: num(v, 0, 40), a: num(a, 0, 100), tn: num(tn, 0, 1), stop: !!st, open: !!op, taken: typeof m.x === 'string' ? m.x.slice(0, 12) : '', at: performance.now() }; if (op && this.vs) Object.assign(this.vs, { s: R.van.s, o: R.van.o }); } this.react();
  }
  // ---------- 畫面 ----------
  prompt(P) { const A = this.acts?.find((a) => a.P === P); if (!A?.g || P.downT > 0) return ''; const R = this.run; if (A.g.crack) return R.prog > 0 ? `按住${HEISTS[R.id].verb}　${Math.round(R.prog * 100)}%` : `按住${HEISTS[R.id].verb}`; return `按住駭入通行證　${Math.round(R.prep[1] * 100)}%`; }
  hud(force) {
    const R = this.run; if (!R) return; const G = this.G, H = HEISTS[R.id], left = LIMIT - R.t, low = left < 60, w = G.wanted.level, row = (ok, t, x = '') => `<li class="${ok ? 'ok' : ''}">${ok ? '✅' : '▫️'} ${t}${x}</li>`, pc = (v) => (v > 0 && v < 1 ? `（${Math.round(v * 100)}%）` : ''); let list = '';
    if (R.phase === 'prep') list = R.id === 'bank' ? row(R.prep[0] >= 1, '虎尾合同廳舍搶裝甲車，或開車到西螺接應區') + row(R.prep[1] >= 1, '東市場後巷拿金庫電鑽') : row(R.prep[0] >= 1, '虎尾糖廠搬熔門焊槍') + row(R.prep[1] >= 1, '西螺服務區按住 E 駭入', pc(R.prep[1])); else if (R.phase === 'chase') list = row(false, R.van.stop ? '運鈔車正在停下，跟到車尾' : `衝撞運鈔車，目前 ${kmAt(this.vs.s).toFixed(1)}K ${this.vs.w > 0 ? '南下' : '北上'}`) + '<li class="tip">車隊在 227K 和 236K 掉頭，中央開口你也能轉</li>'; else if (R.phase === 'crack') list = row(false, `到${H.vault}按住 E`, pc(R.prog)) + (R.ids.length > 1 ? `<li class="tip">多人同框更快：兩人 1.5 倍、三人 1.75 倍、四人以上 2 倍</li>` : ''); else list = R.id === 'hsr' ? row(false, '不用消星，衝過中沙大橋彰化端光門') : row(w <= 2, `甩到兩星以下（現在 ${w} 星）`) + row(false, `送到${H.out}`);
    if (R.gather > 0.01 && R.ids.length > 1) list += `<li class="tip">隊友已到，全員 ${Math.ceil(R.gather)} 秒內會合也能成交</li>`; const ds = (this.acts || []).map((A) => { const g = this.near(A.P, R.id !== 'bank'); return g ? `${G.p2 ? (A.id === 'p2' ? '小涵 ' : '阿傑 ') : ''}${g.name} ${g.d * 2 < 1000 ? `${Math.round((g.d * 2) / 10) * 10} 公尺` : `${((g.d * 2) / 1000).toFixed(1)} 公里`}` : ''; }).filter(Boolean).join('　'), key = [list, ds, mmss(left), R.lives, Math.round(R.loot), Math.round(R.van?.a ?? 0), w].join('|'); if (key !== this.hudKey || force) { this.hudKey = key; $('htitle').textContent = `${H.icon} ${H.name}`; $('htime').textContent = mmss(left); $('htime').classList.toggle('low', low); $('hlives').textContent = `${w ? `★${w}　` : ''}🚑 ×${R.lives}`; $('hloot').textContent = usd(R.loot); $('hlootbox').classList.toggle('on', R.phase === 'escape'); $('htask').innerHTML = list; $('hdist').textContent = ds; const a = $('harmor'); a.hidden = R.phase !== 'chase'; if (R.van) { a.querySelector('i').style.width = `${R.van.a}%`; a.querySelector('span').textContent = `運鈔車護甲 ${Math.ceil(R.van.a)}%`; } }
    const inside = this.acts?.some((A) => A.g?.crack) || (R.phase === 'crack' && R.n > 0), hack = R.phase === 'prep' && R.id === 'hsr' && R.prep[1] < 1 && this.acts?.some((A) => A.g), v = R.phase === 'crack' ? R.prog : R.prep[1] || 0, bar = $('hbar'); bar.className = inside || hack ? 'on' : ''; if (inside || hack) { bar.querySelector('i').style.width = `${v * 100}%`; bar.querySelector('b').textContent = `${hack ? '駭入通行證' : H.verb} ${Math.round(v * 100)}%`; bar.querySelector('small').textContent = hack ? '按住 E' : R.n > 1 ? `${R.n} 人同框　${crackRate(R.n)} 倍速` : R.n ? (R.ids.length > 1 ? '再多一位隊友同框會更快' : '撐住，警車在路上了') : G.p2 ? '阿傑按住 E，小涵按住 I' : '按住 E 開始'; }
  }
}
