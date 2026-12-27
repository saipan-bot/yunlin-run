// 多人：線上房間（PeerJS 直連＋公開中繼＋同瀏覽器分頁頻道，三條路並行）、聊天、國道衝刺賽、合作逃離、同機雙人分割畫面
import * as THREE from 'three';
import { FREEWAY, fwAt, fwPos, fwZ } from './geo.js';
import { walker } from './fallbacks.js';
import { FONT } from './textures.js';
import { BINDS, Player, VIEW } from './player.js';
import { Relay } from './relay.js';
import { COLORS, MAX, PRIZES, formation, sendGap } from './crew.js';

const $ = (id) => document.getElementById(id), clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const LIB = ['https://cdn.jsdelivr.net/npm/peerjs@1.5.4/dist/peerjs.min.js', 'https://unpkg.com/peerjs@1.5.4/dist/peerjs.min.js'], SRI = 'sha384-nlUQ8ZqCbvStErob+biJNzSgltf6urV3VGqhfIfzhmg9RXmpeRm76ELw0pYnKlTR';
const ICE = ['stun:stun.cloudflare.com:3478', 'stun:stun.l.google.com:19302', 'stun:stun1.l.google.com:19302', 'stun:stun2.l.google.com:19302'].map((urls) => ({ urls }));
const ROOM = /^YL-\d{4}$/, MODES = { free: '🌆 自由同樂', race: '🏁 國道極速衝刺賽', coop: '🤝 雙城合作逃離', heist: '💰 雲林大劫案（搶劫）' }, CARS = ['scooter', 'sports', 'police', 'sedan', 'truck', 'armored'];
const QUICK = ['國道飆起來！', '西螺服務區集合！', '小心國道警車！', '等我一下！'], NICKS = ['西螺車神', '虎尾飆仔', '濁水溪浪子', '國道阿凱', '醬油快遞', '布袋戲飆客', '麻糬車隊長'];
const uid = () => Array.from(crypto.getRandomValues(new Uint8Array(6)), (b) => b.toString(16).padStart(2, '0')).join('');
const num = (v, a, b, d = 0) => (typeof v === 'number' && Number.isFinite(v) ? clamp(v, a, b) : d), text = (v, n) => String(typeof v === 'string' ? v : '').replace(/[\u0000-\u001f\u007f\u200b-\u200f\u2028-\u202e]/g, '').trim().slice(0, n), hex = (v, d) => (typeof v === 'string' && /^#[0-9a-f]{6}$/i.test(v) ? v : d);
const wrapA = (a) => Math.atan2(Math.sin(a), Math.cos(a)), sec = (ms) => `${Math.floor(ms / 60000)}:${((ms % 60000) / 1000).toFixed(2).padStart(5, '0')}`;

let libP = null;
/** 需要連線時才載入 PeerJS；兩個來源都失敗就回報 */
function loadPeer() {
  if (window.Peer) return Promise.resolve(window.Peer); if (libP) return libP;
  const one = (src) => new Promise((ok, no) => { const s = document.createElement('script'), t = setTimeout(() => { s.remove(); no(new Error('timeout')); }, 8000); s.src = src; s.integrity = SRI; s.crossOrigin = 'anonymous'; s.onload = () => { clearTimeout(t); if (window.Peer) ok(window.Peer); else no(new Error('load')); }; s.onerror = () => { clearTimeout(t); s.remove(); no(new Error('load')); }; document.head.append(s); });
  libP = one(LIB[0]).catch(() => one(LIB[1])).catch((e) => { libP = null; throw e; }); return libP;
}
const WHY = { network: '連不上配對伺服器', 'server-error': '配對伺服器沒有回應', 'socket-error': '連不上配對伺服器', 'socket-closed': '配對伺服器中斷', 'browser-incompatible': '這個瀏覽器不支援 WebRTC', 'peer-unavailable': '找不到這個房號，請確認房主還開著', webrtc: '兩台裝置之間的網路擋住了直連' };

/** 位置與搶劫狀態會一直更新，晚到就沒用了；其他訊息一則都不能漏 */
const flow = (m) => (m.t === 's' ? 100 : m.t === 'hu' && m.k === 'st' ? 250 : 0), LATE = 300;
/** 傳輸層：同一則訊息可能走三條路（分頁頻道、直連、中繼），用「發送者＋序號」去重 */
class Net {
  constructor(on, status, crew) { Object.assign(this, { on, status, crew, id: uid(), seq: 0, who: new Map(), conns: new Map(), sent: new Map(), host: false, hostId: null, live: false, peer: null, relay: null, calling: null, tries: 0, hostAt: 0 }); }
  open(code, host) {
    this.close(); this.code = code; this.host = host; this.hostId = host ? this.id : null; this.live = true; this.born = this.hostAt = performance.now(); const mine = (this.run = {});
    if ('BroadcastChannel' in window) { this.bc = new BroadcastChannel('yunlin-run-room-' + code); this.bc.onmessage = (e) => this.take(e.data, null); }
    this.relay = new Relay('yunlin-run/v5/r/' + code, host, { data: (m, l) => this.run === mine && this.take(m, null, l), up: () => this.run === mine && this.status('relay') }); return this.call();
  }
  /** 向配對伺服器報到；隊友接著撥給房主 */
  call() {
    const mine = this.run, { code, host } = this;
    return loadPeer().then((Peer) => new Promise((ok, no) => {
      if (this.run !== mine) return; const opt = { debug: 0, config: { iceServers: ICE } }, p = (this.peer = host ? new Peer('yunlin-run-v5-' + code, opt) : new Peer(opt)), t = setTimeout(() => no(new Error('network')), 8000);
      p.on('open', () => { clearTimeout(t); if (this.run !== mine) return p.destroy(); this.dial(); ok(); });
      p.on('connection', (c) => { if (host) this.link(c); else c.close(); }); p.on('error', (e) => { clearTimeout(t); if (this.run !== mine) return; no(new Error(e.type)); if (e.type === 'peer-unavailable') this.miss(this.calling); this.status(e.type); });
      p.on('disconnected', () => { if (this.run === mine && !p.destroyed) setTimeout(() => { if (this.run === mine) this.revive(p); }, 2500); });
    }));
  }
  revive(p) { if (!p.destroyed && p.disconnected) try { p.reconnect(); } catch { /* 下次回到前景再試 */ } }
  dial() { const p = this.peer; if (this.host || !this.live || !p?.open || this.conns.size || this.calling) return; const c = p.connect('yunlin-run-v5-' + this.code, { reliable: true, serialization: 'json' }); if (!c) return; this.calling = c; this.link(c); setTimeout(() => { if (!c.open) this.miss(c); }, 10000); }
  /** 這次沒撥通：隔一陣子再撥，試過六次就先靠中繼 */
  miss(c) { if (!c || this.calling !== c) return; this.calling = null; c.close(); this.again(); }
  again() { if (this.host || !this.live || this.tries > 5) return; const mine = this.run; clearTimeout(this.dialT); this.dialT = setTimeout(() => this.run === mine && this.dial(), Math.min(30000, 2000 * 2 ** this.tries++)); }
  link(c) {
    const run = this.run; c.on('open', () => { if (this.run !== run) return c.close(); if (this.calling === c) this.calling = null; this.tries = 0; this.conns.set(c, null); if (!this.host) this.status('linked'); });
    const gone = () => { if (this.run !== run) return; if (this.calling === c) return this.miss(c); if (!this.conns.has(c)) return; const r = this.who.get(this.conns.get(c)); this.conns.delete(c); c.close(); if (this.host) { if (r) { r.p = -1e9; r.cut = performance.now(); } } else { const h = this.who.get(this.hostId); if (h) h.p = -1e9; this.again(); this.status('lost'); } };
    c.on('data', (d) => this.run === run && this.take(d, c)); c.on('close', gone); c.on('error', gone);
    const pc = c.peerConnection, bad = () => /failed|closed|disconnected/.test(pc.iceConnectionState); pc?.addEventListener('iceconnectionstatechange', () => { if (bad()) setTimeout(() => bad() && gone(), pc.iceConnectionState === 'disconnected' ? 5000 : 0); });
  }
  /** 分頁回到前景或網路恢復：斷掉的每一條路都馬上重連 */
  wake() {
    if (!this.live) return; this.relay?.wake(); const p = this.peer; if (!p || p.destroyed) this.call().catch(() => {}); else this.revive(p);
    this.tries = 0; clearTimeout(this.dialT); this.dial();
  }
  // ---------- 誰從哪條路來 ----------
  /** p 直連、b 分頁頻道、w 中繼：最後一次聽到的時間 */
  mark(u, way, now, l) {
    let r = this.who.get(u); if (!r) { if (this.who.size > 40) for (const k of this.who.keys()) if (!this.crew().has(k)) this.who.delete(k); r = { p: -1e9, b: -1e9, w: -1e9, link: null, cut: 0, max: -1, got: new Set(), ord: {} }; this.who.set(u, r); } r[way] = now; r.cut = 0; if (l) r.link = l; return r;
  }
  direct(u, now = performance.now()) { const r = this.who.get(u); return !!r && now - Math.max(r.p, r.b) < 5000; }
  /** 房主用：還有哪幾台中繼上的隊友只能靠中繼收位置 */
  far(skip) { const out = new Set(), now = performance.now(); for (const u of this.crew().keys()) if (u !== this.id && u !== skip && !this.direct(u, now)) { const l = this.who.get(u)?.link; if (l?.up) out.add(l); else for (const x of this.relay.links) out.add(x); } return [...out]; }
  /** 中繼上的位置封包節流 */
  due(m) { const g = flow(m), k = m.u + m.t, now = performance.now(); if (!g) return true; if (now - (this.sent.get(k) ?? -1e9) < g - 5) return false; if (this.sent.size > 60) this.sent.clear(); this.sent.set(k, now); return true; }
  /** 第一次看到才收。不同路的快慢不一，晚到的指令照收，晚到的位置與名單丟掉 */
  fresh(r, m) {
    if (m.q <= r.max - LATE || r.got.has(m.q)) return false; const k = flow(m) || m.t === 'list' ? m.t : ''; if (k) { if (m.q < (r.ord[k] ?? -1)) return false; r.ord[k] = m.q; }
    r.got.add(m.q); r.max = Math.max(r.max, m.q); if (r.got.size > LATE * 2) for (const q of r.got) if (q <= r.max - LATE) r.got.delete(q); return true;
  }
  take(m, c, l) {
    if (!this.live || !m || typeof m !== 'object' || m.v !== 5 || typeof m.u !== 'string' || m.u.length !== 12 || m.u === this.id || !Number.isSafeInteger(m.q) || typeof m.t !== 'string' || (l && this.host && m.fw)) return; // fw：房主自己代轉的訊息，中繼會原樣回送，不能當成隊友也在中繼上
    if (c && this.host) { const who = this.conns.get(c); if (who === null) this.conns.set(c, m.u); else if (who !== m.u) return; }
    const now = performance.now(), H = !this.host && this.hostId; if (H && (c || m.u === H)) { this.hostAt = now; this.mark(H, c ? 'p' : l ? 'w' : 'b', now, l); if (l) this.relay.settle(l); }
    const r = c && !this.host ? this.who.get(m.u) || this.mark(m.u, 'x', now) : this.mark(m.u, l ? 'w' : c ? 'p' : 'b', now, l); if (!this.fresh(r, m)) return; if (this.host && this.crew().has(m.u)) this.pass(m, c, l, r, now); this.on(m);
  }
  /** 房主轉送：直連與分頁都給；中繼只補「那一台上還沒有這則訊息」的隊友，不會原路送回 */
  pass(m, c, l, r, now) {
    for (const o of this.conns.keys()) if (o !== c) this.push(o, m); if (c || l) this.bc?.postMessage(m);
    const bulk = !!flow(m), to = this.far(m.u).filter((x) => x !== l && (bulk || x !== r.link || now - r.w > 6000)); if (to.length && this.due(m)) this.relay.send({ ...m, fw: 1 }, to, bulk);
  }
  push(c, m) { if (c.open && !(m.t === 's' && c.dataChannel?.bufferedAmount > 60000)) c.send(m); }
  send(t, d = {}) {
    if (!this.live) return; const m = { ...d, v: 5, u: this.id, q: ++this.seq, t }; this.bc?.postMessage(m); for (const c of this.conns.keys()) this.push(c, m); const R = this.relay; if (!R) return; if (!flow(m)) return R.send(m);
    const to = this.host ? this.far() : this.direct(this.hostId) ? [] : R.links; if (to.length && this.due(m)) R.send(m, to, true);
  }
  close() {
    if (this.live) { this.send('b'); this.relay?.flush(); } this.live = false; this.run = null; clearTimeout(this.dialT); const { bc, peer, relay } = this; this.bc = this.peer = this.relay = this.calling = null; this.tries = 0; this.conns = new Map(); this.who = new Map(); this.sent.clear(); this.id = uid(); this.seq = 0; setTimeout(() => { bc?.close(); peer?.destroy(); }, 120); setTimeout(() => relay?.close(), 300);
  }
}

/** 其他玩家的車與人，60 FPS 平滑插值 */
class Rival {
  constructor(G, id, name, color) {
    Object.assign(this, { G, id, name, color, ghost: { nitro: false, id }, x: 0, z: 0, y: 0, h: 0, st: 0, speed: 0, seen: 0, s: null, car: null }); this.foot = walker({ shirt: color, pants: '#2c2f45', pack: '#ffffff' }); this.foot.visible = false; G.scene.add(this.foot);
    const c = document.createElement('canvas'), g = c.getContext('2d'); c.width = 320; c.height = 72; g.font = `700 36px ${FONT}`; const w = Math.min(306, g.measureText(name).width + 34); g.fillStyle = 'rgba(12,8,24,.78)'; g.beginPath(); g.roundRect(160 - w / 2, 6, w, 58, 16); g.fill(); g.strokeStyle = color; g.lineWidth = 5; g.stroke(); g.fillStyle = '#fff'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(name, 160, 37, 290);
    this.tex = new THREE.CanvasTexture(c); this.tex.colorSpace = THREE.SRGBColorSpace; this.tag = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.tex, transparent: true, depthWrite: false, fog: false, toneMapped: false, sizeAttenuation: false })); this.tag.scale.set(0.2, 0.045, 1); this.tag.visible = false; G.scene.add(this.tag);
  }
  take(m) {
    const s = { x: num(m.x, -460, 940), y: num(m.y, -14, 20), z: num(m.z, -670, 1340), rot: num(m.rot, -10, 10), steer: num(m.steer, -1, 1), spd: num(m.spd, -40, 90), type: CARS.includes(m.vehType) ? m.vehType : null, paint: hex(m.paint, null), nitro: m.nitro === true, brake: m.brake === true, siren: m.siren === true, wanted: num(m.wanted, 0, 5) | 0, foot: m.onFoot === true, hp: num(m.hp, 0, 100, 100), carHp: num(m.carHp, 0, 100, 100), burn: m.carFire === true, lamp: num(m.lamp, -1, 1) | 0, dents: Array.isArray(m.dents) ? m.dents.slice(0, 4).filter(Array.isArray).map((q) => [num(q[0], -1.3, 1.3), num(q[1], 0, 3), num(q[2], -7, 7), num(q[3], 0, 0.46)]) : [] };
    if (!this.s || Math.hypot(s.x - this.x, s.z - this.z) > 40) { this.x = s.x; this.y = s.y; this.z = s.z; this.h = s.rot; } this.s = s; this.seen = performance.now();
    const type = s.foot ? null : s.type; if (type !== (this.car?.type || null)) { if (this.car) this.G.fleet.remove(this.car); this.car = type ? this.G.fleet.make(type, s.x, s.z, s.rot, { ghost: this.ghost, color: type === 'sedan' ? new THREE.Color(s.paint || this.color) : null }) : null; this.paint = null; }
    if (this.car && this.car.type !== 'sedan' && s.paint && s.paint !== this.paint) { this.paint = s.paint; this.car.repaint(s.paint); }
    if (this.car) this.G.damage.mirror(this.car, s.carHp / 100, s.burn, s.dents, s.lamp);
  }
  get pos() { return this; }
  update(dt) {
    const s = this.s; if (!s) return; const age = (performance.now() - this.seen) / 1000, off = age > 9, lead = Math.min(0.25, age), k = 1 - Math.exp(-dt * 13), tx = s.x + Math.sin(s.rot) * s.spd * lead, tz = s.z + Math.cos(s.rot) * s.spd * lead, ox = this.x, oz = this.z;
    const v = off ? 0 : s.spd; this.x += Math.sin(s.rot) * v * dt * (age < 0.5 ? 1 : 0); this.z += Math.cos(s.rot) * v * dt * (age < 0.5 ? 1 : 0); this.x += (tx - this.x) * k; this.z += (tz - this.z) * k; this.y += (s.y - this.y) * k; this.h += wrapA(s.rot - this.h) * k; this.st += (s.steer - this.st) * k; this.speed = v; const run = Math.hypot(this.x - ox, this.z - oz) * Math.sign(s.spd || 1);
    this.ghost.nitro = s.nitro && !off; const c = this.car; if (c) { c.off = off; c.x = this.x; c.z = this.z; c.h = this.h; c.speed = v; c.siren = s.siren && !off; c.brake = s.brake ? 1 : 0; c.group.position.set(this.x, this.y, this.z); c.group.rotation.y = this.h; c.roll(run, this.st * 0.42); }
    const w = this.foot; w.visible = !c && !off; if (w.visible) { w.position.set(this.x, this.y, this.z); w.rotation.y = this.h; this.wt = (this.wt || 0) + Math.abs(run) * 2.4; const a = Math.sin(this.wt) * Math.min(1, Math.abs(v) / 3) * 0.65, [l1, l2, a1, a2] = w.userData.limbs; l1.rotation.x = a; l2.rotation.x = -a; a1.rotation.x = -a * 0.8; a2.rotation.x = a * 0.8; }
    this.tag.visible = !off; this.tag.position.set(this.x, this.y + (c ? (c.type === 'armored' ? 3.7 : c.T.heavy ? 5 : 2.5) : 2.35), this.z);
  }
  drop() { if (this.car) this.G.fleet.remove(this.car); this.G.scene.remove(this.foot, this.tag); this.tag.material.dispose(); this.tex.dispose(); }
}

/** 國道一號極速衝刺賽：中沙大橋北端 → 西螺服務區 → 虎尾交流道 */
class Race {
  constructor(M) { this.M = M; this.G = M.G; this.on = false; this.phase = ''; this.list = []; this.s0 = fwZ(-535); this.s1 = fwAt(...this.G.missions.byId.ic235.trigger).s - 112; }
  arches() { if (this.a) return; const F = this.G.freeway; this.a = F.arch(this.s0 + 7, '起點　國道一號極速衝刺賽', '#6fe6ff'); this.b = F.arch(this.s1, '終點　虎尾交流道 235K', '#ffd23f'); }
  /** list：[{ id, name, color, p: 位置來源, me: 本機玩家 }]；wait：幾毫秒後起跑 */
  start(list, wait) {
    const G = this.G; this.arches(); this.on = true; this.phase = 'set'; this.go = performance.now() + wait; this.list = list.map((e, i) => ({ ...e, lane: i, s: this.s0, ms: 0 })); this.n = 0; this.a.visible = this.b.visible = true; G.wanted.reset(); G.stars(); $('race').hidden = false; let j = 0;
    for (const a of G.freeway.agents) if (a.way > 0 && a.s > this.s0 - 60 && a.s < this.s0 + 110) { a.s = Math.min(FREEWAY.len - 30, this.s0 + 130 + j++ * 34); G.freeway.put(a); }
    for (const e of this.list) if (e.me) { const P = e.me, back = Math.floor(e.lane / 3) * 9, [x, z, h] = fwPos(this.s0 - back, [-6, -2.5, -9.5][e.lane % 3]); P.keys.clear(); if (!P.riding || !P.car.T.nos || P.type === 'police') { G.enter(G.fleet.make('sports', x, z, h), true, false, P); P.car.repaint(e.color); } P.place(x, z, h); P.heal(); G.damage.repair(P.car); P.view = 0; }
    G.setNav({ pos: fwPos(this.s1 + 4, -6).slice(0, 2), name: '衝刺賽終點 虎尾交流道' }); G.sub('<b>國道一號極速衝刺賽</b>　沿國道往南衝，終點在虎尾交流道！', 5); this.board();
  }
  get frozen() { return this.on && this.phase === 'set'; }
  count(t) { const e = $('count'); if (e.textContent !== t) { e.textContent = t; e.classList.toggle('on', !!t); if (t) this.G.sound.count(t === 'GO!'); } }
  update() {
    if (!this.on) return; const now = performance.now(), left = this.go - now; if (this.phase === 'set') { if (left > 0) { this.count(left < 3000 ? String(Math.ceil(left / 1000)) : ''); for (const e of this.list) if (e.me) e.me.speed = 0; return; } this.phase = 'go'; this.count('GO!'); }
    if (left < -1000) this.count(''); const ms = now - this.go;
    for (const e of this.list) { const p = e.p?.pos, f = p && fwAt(p.x, p.z); if (f && !e.ms) { if (Math.abs(f.o) < 40) e.s = f.s; if (e.me && f.s >= this.s1 && Math.abs(f.o) < 22 && this.phase === 'go') this.finish(e, ms, true); } }
    if (this.phase === 'go' && (ms > 120000 || this.list.every((e) => e.ms))) { this.phase = 'end'; this.until = now + 14000; const w = this.rank()[0]; if (w?.ms) this.G.flash('passed', w.me && !this.G.p2 ? '第一名！' : `${this.safe(w.name)} 獲勝！`, `國道一號極速衝刺賽　<b>${sec(w.ms)}</b>`); }
    if (this.phase === 'end' && now > this.until) this.stop(); if (this.n++ % 10 === 0) this.board();
  }
  safe(t) { return t.replace(/[&<>"']/g, ''); }
  finish(e, ms, mine) { if (e.ms || this.phase !== 'go') return; e.ms = Math.max(1, ms); if (mine) { this.G.sound.passed(); const r = this.rank().indexOf(e) + 1; this.G.toast(`🏁 ${this.safe(e.name)} 第 ${r} 名　${sec(ms)}`); if (!this.G.p2) { this.G.addCash(PRIZES[r - 1] || PRIZES[PRIZES.length - 1]); this.M.net.send('f', { ms }); } } this.board(); }
  rank() { return [...this.list].sort((a, b) => (a.ms || 1e9) - (b.ms || 1e9) || b.s - a.s); }
  board() {
    const r = this.rank(), t = this.phase === 'set' ? '準備起跑' : this.phase === 'end' ? '比賽結果' : sec(performance.now() - this.go); $('race').querySelector('h3').innerHTML = `🏁 <span class="u">國道一號極速衝刺賽　</span>${t}`;
    $('race').querySelector('ol').replaceChildren(...r.map((e, i) => { const li = document.createElement('li'), a = document.createElement('span'), b = document.createElement('span'), c = document.createElement('span'); a.textContent = `${i + 1}`; b.textContent = e.name; b.style.color = e.color; c.textContent = e.ms ? sec(e.ms) : this.phase === 'end' ? '未完賽' : `剩 ${Math.max(0, ((this.s1 - e.s) * 0.002)).toFixed(1)} 公里`; li.append(a, b, c); return li; }));
  }
  leave(id) { this.list = this.list.filter((e) => e.id !== id); }
  stop() { if (!this.on) return; this.on = false; this.phase = ''; this.a.visible = this.b.visible = false; $('race').hidden = true; this.count(''); if (this.G.nav && !this.G.nav.place) this.G.clearNav(); }
}

const KEYS2 = new Set(['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'ShiftRight', 'KeyL', 'ControlRight', 'Slash', 'KeyI']);
export class Multi {
  constructor(G) {
    this.G = G; this.on = false; this.code = ''; this.mode = 'free'; this.started = false; this.players = new Map(); this.rivals = new Map(); this.race = new Race(this); this.rtt = 0; this.sendAt = 0;
    this.net = new Net((m) => this.take(m), (s) => this.status(s), () => this.players); let nick = ''; try { nick = localStorage.getItem('yunlin.nick') || ''; } catch { nick = ''; } $('lname').value = text(nick, 12) || NICKS[(Math.random() * NICKS.length) | 0];
    const click = (id, f) => { $(id).onclick = (e) => { e.currentTarget.blur(); G.sound.start(); f(); }; };
    click('online', () => this.open()); click('twop', () => this.twoP()); click('lclose', () => this.close()); click('lcreate', () => this.create()); click('ljoin', () => this.join($('lcode').value)); click('lleave', () => { this.leave(); this.panel(); this.say('已離開房間。'); }); click('lgo', () => this.launch()); click('lcopy', () => this.copy()); click('racebtn', () => this.raceKey()); click('sprace', () => this.raceKey()); click('spmenu', () => this.menu()); click('chatbtn', () => this.openChat());
    for (const b of document.querySelectorAll('.lmodes button')) b.onclick = () => { this.pick(b.dataset.m); if (this.on && this.net.host) this.roster(); };
    $('lcode').oninput = () => { $('lcode').value = $('lcode').value.toUpperCase().replace(/[^YL\d-]/g, ''); }; $('lcode').onkeydown = (e) => { if (e.key === 'Enter' && !e.isComposing) this.join($('lcode').value); };
    $('lobby').addEventListener('keydown', (e) => { if (e.key === 'Escape') { e.stopPropagation(); this.close(); } });
    $('quick').replaceChildren(...QUICK.map((t) => { const b = document.createElement('button'); b.type = 'button'; b.textContent = t; b.onclick = () => this.chat(t); return b; })); $('chatform').onsubmit = (e) => { e.preventDefault(); this.chat($('chatin').value); }; $('chatin').onkeydown = (e) => { if (e.key === 'Escape') this.closeChat(); };
    addEventListener('pagehide', () => this.net.close()); document.addEventListener('visibilitychange', () => { if (!document.hidden) this.net.wake(); }); addEventListener('online', () => this.net.wake()); addEventListener('beforeunload', (e) => { if (G.p2 && G.state === 'play') e.preventDefault(); }); this.beat();
    const q = (new URLSearchParams(location.search).get('room') || '').toUpperCase(); if (ROOM.test(q)) { $('lcode').value = q; this.open(); this.say(`朋友邀你加入房間 ${q}，按「加入」就能會合。`); }
  }
  // ---------- 房間視窗 ----------
  get calm() { return (!!this.G.p2 && !this.G.heist?.on) || this.race.on; }
  get frozen() { return this.race.frozen; }
  say(t, bad) { const e = $('lmsg'); e.textContent = t || ''; e.style.color = bad ? '#ff9a8a' : ''; }
  open() { const G = this.G; if (G.p2) return; if (G.state === 'dialog') G.closeDialog(); if (G.state === 'play') { G.state = 'lobby'; G.player.keys.clear(); } $('lobby').classList.add('on'); this.panel(); (this.on ? $('lgo') : $('lname')).focus(); }
  close() { $('lobby').classList.remove('on'); document.activeElement?.blur(); if (this.G.state === 'lobby') this.G.state = 'play'; }
  pick(m) { if (!MODES[m] || (this.on && !this.net.host)) return; this.mode = m; for (const b of document.querySelectorAll('.lmodes button')) b.classList.toggle('on', b.dataset.m === m); }
  nick() { const n = text($('lname').value, 12) || NICKS[0]; $('lname').value = n; try { localStorage.setItem('yunlin.nick', n); } catch { return n; } return n; }
  panel() {
    $('lform').hidden = this.on; $('lroom').hidden = !this.on; $('room').hidden = !this.on; $('chat').hidden = !this.on; if (!this.on) return; const H = this.net.host; $('lshow').textContent = $('rcode').textContent = this.code; $('lcount').textContent = `${this.players.size}／${MAX} 人`; $('lgo').disabled = !H && !this.started; $('lgo').textContent = this.started ? '進入遊戲' : H ? `開始遊戲（${MODES[this.mode]}）` : '等房主開始…';
    $('lplayers').replaceChildren(...[...this.players.values()].map((p) => { const li = document.createElement('li'), i = document.createElement('i'), n = document.createElement('span'), s = document.createElement('small'); i.style.background = li.style.color = p.color; n.textContent = p.name; s.textContent = [p.host && '房主', p.id === this.net.id && '你'].filter(Boolean).join('・'); li.append(i, n, s); return li; }));
  }
  // ---------- 建立與加入 ----------
  async create(tries = 0) {
    if (this.busy) return; this.busy = true; const name = this.nick(), code = (this.code = `YL-${1000 + Math.floor(Math.random() * 9000)}`); this.moved = tries; this.say('建立房間中…'); const wait = this.net.open(code, true), relay = this.net.relay; this.race.stop(); this.on = true; this.started = false; this.players.clear(); this.players.set(this.net.id, { id: this.net.id, name, color: COLORS[0], host: true }); this.panel(); this.busy = false;
    const same = () => this.on && this.net.host && this.code === code, open = () => same() && this.say(this.local('房間開好了，把邀請連結傳給朋友。')); let direct = null;
    relay.ready.then(() => setTimeout(() => { if (direct === null) open(); }, 1200), () => {}); // 中繼先通就先說，不必等直連
    try { await wait; direct = true; open(); } catch (e) {
      if (!same()) return; if (e.message === 'unavailable-id') return this.move(); direct = false; try { await relay.ready; if (same()) this.say(this.local('房間開好了，目前走中繼通道，跨裝置一樣能加入。把邀請連結傳給朋友。')); }
      catch { if (same()) this.say(`${WHY[e.message] || '跨裝置連線暫時不通'}，中繼通道也連不上。同一台電腦的其他分頁仍能用這個房號加入，也可以改玩「雙人分割畫面」。`, true); }
    }
  }
  /** 房號剛好和別人一樣，而且還沒有人加入：換一個 */
  move() { const n = (this.moved || 0) + 1; if (this.players.size > 1 || this.started || n > 4) return; this.drop(); this.create(n); }
  local(t) { return /^(localhost|127\.|\[::1\])/.test(location.hostname) ? `${t}你現在開的是本機版，連結只有這台電腦能開；跨裝置請用線上版，或請朋友在自己的遊戲輸入房號。` : t; }
  async join(raw) {
    const code = text(raw, 9).toUpperCase().replace(/^(YL)?-?(\d{4})$/, 'YL-$2'); if (!ROOM.test(code)) return this.say('房號格式是 YL- 加四個數字，例如 YL-4829。', true); if (this.busy) return; this.busy = true; this.pings = []; const name = this.nick(); this.code = code; this.say('正在連線配對伺服器…'); this.why = ''; let done = null; const got = new Promise((r) => (done = r)); this.joined = done;
    this.net.open(code, false).catch((e) => { this.why = this.why || e.message; if (this.joined === done && this.net.relay?.dead) this.say('配對伺服器沒有回應，再試一次…'); }); const relay = this.net.relay, hi = () => { if (!this.on) this.net.send('hi', { name }); }; setTimeout(hi, 60); const t = setInterval(hi, 700), limit = setTimeout(() => done(false), 18000), r = await got; clearInterval(t); clearTimeout(limit); this.busy = false; this.joined = null;
    if (r === true) { this.race.stop(); this.panel(); this.say(this.started ? '已加入！按「進入遊戲」會合。' : '已加入，等房主開始。'); return; } const up = relay.up; this.net.close(); this.say(r === 'full' ? `這個房間已經滿 ${MAX} 人了。` : `${up ? '沒有收到房主回應，請確認房號，以及房主的遊戲還開著' : WHY[this.why] || '連不上配對伺服器和中繼通道，請檢查網路'}。也可以把邀請連結開在同一台電腦的另一個分頁，或改玩「雙人分割畫面」。`, true);
  }
  /** 傳輸層的消息：relay 中繼通了、linked 直連通了、lost 直連斷了，其他是配對伺服器的錯誤代碼 */
  status(s) {
    const N = this.net; if (s === 'lost') return this.on && this.side(); if (s === 'relay' || s === 'linked') { if (N.host) return this.on && this.roster(); this.hello(); if (this.joined) this.say(s === 'relay' ? '已連上中繼通道，等待房主回應…' : '已直接連上房主，等待回應…'); return; }
    this.why = s; const end = this.joined; if (s === 'peer-unavailable' && end) setTimeout(() => { if (this.joined === end) end(false); }, N.relay?.dead ? 1500 : 10000); // 直連找不到房主時，多等中繼一會兒
  }
  hello() { this.net.send('hi', { name: text($('lname').value, 12) || NICKS[0] }); }
  async copy() { const u = `${location.origin}${location.pathname}?room=${this.code}`; try { await navigator.clipboard.writeText(u); this.say(this.local('邀請連結已複製。')); } catch { this.say(`請手動複製：${u}`); } }
  launch() { if (this.net.host && !this.started) { this.started = true; this.roster(); this.net.send('g', { mode: this.mode }); } this.begin(this.mode); }
  begin(mode) {
    const G = this.G; $('lobby').classList.remove('on'); document.activeElement?.blur(); this.started = true; const want = mode === 'coop' ? 'escape' : 'free'; if (G.state === 'lobby') G.state = 'play';
    if (G.state !== 'play' || G.mode !== want || G.p2) { G.start(want); const i = [...this.players.keys()].indexOf(this.net.id), P = G.player; if (i >= 0 && this.players.size > 1) { const [r, b] = formation(i), h = P.heading; P.place(P.pos.x - Math.cos(h) * r - Math.sin(h) * b, P.pos.z + Math.sin(h) * r - Math.cos(h) * b, h); } } this.panel(); G.toast(`🌐 房間 ${this.code}　按 <kbd>Y</kbd> 聊天${mode === 'coop' ? '' : '，<kbd>P</kbd> 開國道衝刺賽'}`); if (mode === 'race' && this.net.host) setTimeout(() => this.on && !this.race.on && this.raceKey(), 2600); if (mode === 'heist' && this.net.host) setTimeout(() => this.on && G.state === 'play' && G.heist.open(), 1200);
  }
  roster() { this.net.send('list', { age: Math.round(performance.now() - this.net.born), mode: this.mode, started: this.started, list: [...this.players.values()].map(({ id, name, color, host }) => ({ id, name, color, host: !!host })) }); this.panel(); if (this.G.heist && !this.G.heist.on) this.G.heist.sync(); }
  setList(m) {
    if (!Array.isArray(m.list)) return false; const next = new Map(); for (const p of m.list.slice(0, MAX)) if (p && typeof p.id === 'string' && p.id.length === 12) next.set(p.id, { id: p.id, name: text(p.name, 12) || '玩家', color: hex(p.color, COLORS[next.size]), host: p.id === m.u }); if (!next.has(this.net.id)) return false;
    this.players = next; if (MODES[m.mode]) this.mode = m.mode; this.started = m.started === true; for (const id of this.rivals.keys()) if (!next.has(id)) this.dropRival(id); for (const b of document.querySelectorAll('.lmodes button')) b.classList.toggle('on', b.dataset.m === this.mode); this.G.heist?.sync(); this.panel(); return true;
  }
  dropRival(id) { this.G.heist?.left(id); this.rivals.get(id)?.drop(); this.rivals.delete(id); this.race.leave(id); }
  drop() { this.net.close(); this.on = this.started = false; this.busy = false; for (const id of [...this.rivals.keys()]) this.dropRival(id); this.players.clear(); this.race.stop(); this.G.heist?.stop(); this.G.heist?.close(); $('chatlog').replaceChildren(); this.closeChat(); this.panel(); }
  leave() { if (this.on) this.drop(); else this.race.stop(); }
  hostGone(why = '房主離線，房間已關閉') { const G = this.G; this.drop(); this.say(`${why}。`, true); if (G.state === 'title') return; if (G.mode === 'escape') G.start('free'); G.toast(`🌐 ${why}，已回到自由模式`); }
  // ---------- 收送 ----------
  /** 依人數決定送出頻率；用累加的時間點排程，計時誤差不會越積越多 */
  beat() { const now = performance.now(), gap = sendGap(this.players.size); this.sendAt += gap; if (this.sendAt < now) this.sendAt = now + gap; setTimeout(() => this.beat(), this.sendAt - now); this.pulse(); }
  pulse() {
    if (this.on) this.G.heist?.pulse(); if (!this.on) return; const G = this.G, P = G.player, now = performance.now(); if (now > (this.pingAt || 0)) { const nap = now - (this.pingAt || now) > 3000; this.pingAt = now + 2000; if (!this.net.host) this.net.send('p', { n: now }); this.side(); if (this.quiet(now, nap)) return; }
    if (G.state === 'title' || !this.started) return; const v = P.riding ? P.car : null, r = (n) => Math.round(n * 100) / 100; this.net.send('s', { x: r(P.pos.x), y: r(P.pos.y), z: r(P.pos.z), rot: r(P.heading), steer: r(P.steer || 0), spd: r(P.speed), vehType: v ? v.type : null, paint: v ? (typeof v.paint === 'string' ? v.paint : v.color ? '#' + v.color.getHexString() : null) : null, nitro: !!P.nosOn, brake: !!v?.brake, siren: !!v?.siren, wanted: G.wanted.level, onFoot: !v, hp: Math.round(P.hp), carHp: v ? Math.round((v.hp / v.maxHp) * 1000) / 10 : 100, carFire: v?.burn != null, lamp: v?.lampBad || 0, dents: (v?.dents || []).map((q) => q.map(r)) });
  }
  /** 太久沒聽到才算離線，不管是哪一條路。自己的分頁剛睡醒時，先多給 20 秒重連 */
  quiet(now, nap) {
    const N = this.net, limit = 90000; if (!N.host) { if (nap) N.hostAt = Math.max(N.hostAt, now - limit + 20000); if (now - N.hostAt > limit) { this.hostGone(); return true; } return false; }
    for (const p of [...this.players.values()]) { if (p.id === N.id) continue; const r = N.who.get(p.id); if (r && nap) r.b = Math.max(r.b, now - 5001); const at = Math.max(p.at || 0, r ? Math.max(r.p, r.b, r.w, r.cut) : 0); if (now - at > (r?.cut ? 20000 : limit)) this.take({ u: p.id, t: 'b' }); } return false;
  }
  /** 撞到隊友的車：請對方扣自己的耐久 */
  dent(to, d, x, z) { if (this.on) this.net.send('k', { to, d: Math.round(d * 10) / 10, x: Math.round(x * 100) / 100, z: Math.round(z * 100) / 100 }); }
  /** 我的車起火被丟下，或直接爆炸 */
  boom(v, left) { if (this.on && this.started) this.net.send('x', { vehType: v.type, x: v.x, y: v.pos.y, z: v.z, rot: v.h, left: Math.round(left * 100) / 100, paint: typeof v.paint === 'string' ? v.paint : v.color ? '#' + v.color.getHexString() : null }); }
  take(m) {
    const N = this.net, H = m.u === N.hostId;
    if (m.t === 'hi' && N.host && this.on) { if (!this.players.has(m.u)) { if (this.players.size >= MAX) return N.send('no', { to: m.u }); const used = [...this.players.values()].map((p) => p.color), base = text(m.name, 12) || '玩家'; let name = base; for (let i = 2; [...this.players.values()].some((p) => p.name === name); i++) name = `${base.slice(0, 11)}${i}`; this.players.set(m.u, { id: m.u, name, at: performance.now(), color: COLORS.find((c) => !used.includes(c)) }); this.log('', `${name} 加入房間`); this.G.sound.pickup(); } return this.roster(); }
    if (m.t === 'no' && m.to === N.id) { if (this.on && H) return this.hostGone('離線太久，位子已經被別人補上了'); return this.joined?.('full'); } if (m.t === 'list' && N.host) return this.clash(m); if (m.t === 'list' && !N.host && (!this.on || H)) { if (!this.on) { N.hostId = m.u; N.hostAt = performance.now(); } if (this.setList(m)) { if (!this.on) { this.on = true; this.joined?.(true); this.panel(); } } else if (!this.on) N.hostId = null; else if (performance.now() > (this.backAt || 0)) { this.backAt = performance.now() + 2000; this.hello(); } return; }
    if (!this.on || !this.players.has(m.u)) return; const who = this.players.get(m.u);
    if (m.t === 's') { let r = this.rivals.get(m.u); if (this.G.state === 'title') return; if (!r) this.rivals.set(m.u, (r = new Rival(this.G, m.u, who.name, who.color))); r.take(m); }
    else if (m.t === 'c') { const now = performance.now(); if (now - (who.chatAt || -1e9) < 350) return; who.chatAt = now; const t = text(m.text, 60); if (t) { this.log(who.name, t, who.color); this.G.sound.click(); } }
    else if (m.t === 'k') { const P = this.G.player, now = performance.now(); if (m.to !== N.id || this.G.state !== 'play' || !P.riding || now - (who.dentAt || -1e9) < 300) return; who.dentAt = now; const c = num(m.d, 0, 45); if (this.G.damage.hit(P.car, c, num(m.x, -1, 1), num(m.z, -1, 1), c * 2)) { this.G.sound.crash(0.5); this.G.damage.spark(P.car, num(m.x, -1, 1), num(m.z, -1, 1)); } }
    else if (m.t === 'x') { const now = performance.now(); if (this.G.state === 'title' || !CARS.includes(m.vehType) || now - (who.boomAt || -1e9) < 1200) return; who.boomAt = now; this.G.damage.remote(m.vehType, num(m.x, -460, 940), num(m.y, -14, 20), num(m.z, -670, 1340), num(m.rot, -10, 10), hex(m.paint, null), num(m.left, 0, 2.5)); }
    else if (m.t === 'b') { if (H) return this.hostGone(); if (N.host) { this.players.delete(m.u); this.roster(); } this.dropRival(m.u); this.log('', `${who.name} 離開房間`); }
    else if (m.t === 'p' && N.host) N.send('o', { to: m.u, n: num(m.n, 0, 1e12) }); else if (m.t === 'o' && H && m.to === N.id) { this.rtt = clamp(performance.now() - num(m.n, 0, 1e12), 0, 5000); this.pings = [...(this.pings || []).slice(-3), this.rtt]; }
    else if (m.t === 'g' && H && MODES[m.mode]) { this.mode = m.mode; this.begin(m.mode); }
    else if (m.t === 'q' && N.host) this.raceKey(who.name); else if (m.t === 'r' && H && Array.isArray(m.ids)) this.raceOn(m.ids.filter((i) => typeof i === 'string').slice(0, MAX), num(m.wait, 1500, 8000, 4500) - Math.min(this.rtt, ...(this.pings || [])) / 2); /* 取最近最小的延遲，偶爾卡一下不會害人偷跑 */
    else if (m.t === 'f') { const e = this.race.list.find((q) => q.id === m.u); if (e) this.race.finish(e, num(m.ms, 1000, 600000, 600000)); }
    else if (/^h[bsrue]$/.test(m.t)) this.G.heist.take(m, who, H); else if (m.t === 'e') this.catchUp(who.name, m.side, num(m.n, 0, 4) | 0); else if (m.t === 'w') this.G.toast(`🎉 ${this.race.safe(who.name)} 成功逃離雲林！`);
  }
  /** 聽到另一位房主用同一個房號：先開的留下，後開的換房號 */
  clash(m) { const now = performance.now(); if (!this.on || this.players.has(m.u)) return; if (num(m.age, 0, 1e12) > now - this.net.born) this.move(); else if (now > (this.clashAt || 0)) { this.clashAt = now + 2000; this.roster(); } }
  // ---------- 合作逃離 ----------
  grabbed(side) { if (this.on && !this.remote && this.G.mode === 'escape') this.net.send('e', { side, n: this.G.escape.prog[side] }); }
  catchUp(name, side, n) {
    const G = this.G, E = G.escape; if (!['n', 's', 'f'].includes(side) || G.mode !== 'escape' || E.over || G.state !== 'play' || E.prog[side] >= n) { if (G.mode === 'escape' && G.state !== 'play' && !E.over) setTimeout(() => this.on && this.catchUp(name, side, n), 1500); return; }
    const was = E.side; this.remote = true; for (let i = 0; i < 5 && E.prog[side] < Math.min(n, E.items[side].length); i++) E.grab(G.player, side); this.remote = false; if (!E.chase && was !== side) E.setSide(was); G.toast(`🤝 ${this.race.safe(name)} 幫大家拿到關鍵物資`);
  }
  escaped(r) { if (this.on && r?.win) this.net.send('w'); }
  // ---------- 衝刺賽 ----------
  raceKey(by) {
    const G = this.G; if (this.race.on) return this.race.phase === 'end' ? (this.race.stop(), this.raceKey(by)) : G.toast('🏁 衝刺賽進行中'); if (G.heist?.on || G.state === 'heist') return by || G.toast('💰 搶劫進行中，結束後再開賽'); if (G.mode === 'escape' && G.state !== 'title') return G.toast('🔒 逃離中不能開賽，先切到自由模式');
    if (G.p2) return this.race.start([{ id: 1, name: '阿傑', color: COLORS[0], p: G.player, me: G.player }, { id: 2, name: '小涵', color: COLORS[1], p: G.p2, me: G.p2 }], 3900);
    if (!this.on) { G.toast('🏁 單人試跑！開房間或分割畫面就能和朋友比'); return this.race.start([{ id: 1, name: '阿傑', color: COLORS[0], p: G.player, me: G.player }], 3900); }
    if (!this.net.host) { this.net.send('q'); return G.toast('🏁 已發起衝刺賽，馬上集合'); } if (typeof by === 'string') G.toast(`🏁 ${this.race.safe(by)} 發起衝刺賽`); const ids = [...this.players.keys()]; this.net.send('r', { ids, wait: 4500 }); this.raceOn(ids, 4500);
  }
  raceOn(ids, wait) {
    const G = this.G; if (!ids.includes(this.net.id)) return; if (G.state === 'title' || G.mode === 'escape') this.begin('free'); if ($('lobby').classList.contains('on')) this.close(); if (G.state === 'map') G.toggleMap(false); if (G.state === 'dialog') G.closeDialog(); this.race.stop();
    this.race.start(ids.filter((i) => this.players.has(i)).map((i) => { const p = this.players.get(i), me = i === this.net.id, M = this; return { id: i, name: p.name, color: p.color, me: me ? G.player : null, get p() { return me ? G.player : M.rivals.get(i); } }; }), Math.max(900, wait));
  }
  // ---------- 聊天 ----------
  openChat() { if (!this.on) return this.G.toast('💬 先開房間或加入房間才能聊天'); $('chatform').hidden = false; this.G.player.release(); this.G.player.keys.clear(); setTimeout(() => $('chatin').focus(), 0); }
  closeChat() { $('chatform').hidden = true; $('chatin').value = ''; $('chatin').blur(); }
  chat(t) { t = text(t, 60); if (t && this.on) { this.net.send('c', { text: t }); const me = this.players.get(this.net.id); this.log(me.name, t, me.color); } this.closeChat(); }
  log(name, t, color) { const p = document.createElement('p'), b = document.createElement('b'); b.textContent = name ? `${name}：` : '🌐 '; if (color) b.style.color = color; p.append(b, t); $('chatlog').append(p); while ($('chatlog').children.length > 6) $('chatlog').firstChild.remove(); setTimeout(() => (p.style.opacity = 0), 11000); setTimeout(() => p.remove(), 11800); }
  // ---------- 畫面 ----------
  side() {
    const N = this.net; $('rping').innerHTML = N.host ? `房主<span class="u">・${this.players.size} 人</span>` : performance.now() - N.hostAt > 7000 ? '重連中…' : `${N.direct(N.hostId) ? '直連' : '中繼'} ${Math.round(this.rtt)} ms`; $('racebtn').hidden = this.G.mode === 'escape' || this.G.heist.on; $('heistbtn').hidden = $('racebtn').hidden;
    $('rlist').replaceChildren(...[...this.players.values()].map((p) => { const d = document.createElement('div'), i = document.createElement('i'), n = document.createElement('span'), s = document.createElement('small'), r = this.rivals.get(p.id), me = p.id === this.net.id; i.style.background = p.color; n.textContent = p.name; const w = me ? this.G.wanted.level : r?.s?.wanted || 0; s.innerHTML = me ? '你' : !r?.s ? '準備中' : `${w ? `<b>★${w}</b> ` : ''}${r.s.foot ? '步行' : Math.round(Math.abs(r.s.spd) * 3) + '<span class="u"> km/h</span>'}`; d.append(i, n, s); return d; }));
  }
  marks() { return [...this.rivals.values()].filter((r) => r.s && performance.now() - r.seen < 9000).map((r) => ({ x: r.x, z: r.z, name: r.name, color: r.color })); }
  update(real, dt, play) { for (const r of this.rivals.values()) r.update(real); this.race.update(); if (this.G.p2) this.split(real, dt, play); }
  key(c) {
    const G = this.G; if (c === 'KeyP') { this.raceKey(); return true; } if (!G.p2) { if (c === 'KeyY') { this.openChat(); return true; } return this.race.frozen && c === 'KeyF'; }
    if (this.race.frozen) return true; const Q = G.p2; if (c === 'Enter' || c === 'KeyK' || c === 'NumpadEnter') G.ride(Q); else if (c === 'KeyO' || c === 'Semicolon') { if (Q.type === 'police' || Q.type === 'armored') Q.car.siren = !Q.car.siren; else if (Q.car?.T.heavy) G.sound.bighorn(); else G.sound.horn(); }
    return !['KeyF', 'KeyR', 'KeyC', 'KeyT', 'KeyV', 'KeyH', 'KeyB'].includes(c);
  }
  down(c, P) { if (this.G.p2 && KEYS2.has(c)) this.G.p2.keys.add(c); else P.keys.add(c); }
  // ---------- 同機雙人 ----------
  twoP() {
    const G = this.G; if (G.p2) return; if (G.state === 'dialog') G.closeDialog(); this.leave(); $('lobby').classList.remove('on'); G.start('free', false, true); const A = G.player, cam = new THREE.PerspectiveCamera(VIEW.fov, 1, 0.1, 100); cam.near = G.camera.near; cam.far = G.camera.far;
    const B = new Player(G.scene, cam, G.world, document.createElement('div')); G.scene.remove(B.lamp, B.lampT, B.walker); B.walker = G.figs[1]; B.riding = false; B.last = null; B.events = { bump: (v, w, c) => G.bump(v, w, c, B), step: () => G.sound.step(), smash: (c) => G.smash(c, B), crash: (n, w, c, a) => G.damage.crash(B, n, w, c, a) };
    A.binds = { f: ['KeyW'], b: ['KeyS'], l: ['KeyA'], r: ['KeyD'], run: ['ShiftLeft'], brake: ['Space'] }; B.binds = { f: ['ArrowUp'], b: ['ArrowDown'], l: ['ArrowLeft'], r: ['ArrowRight'], run: ['ShiftRight', 'KeyL'], brake: ['ControlRight', 'Slash'] };
    const p = G.missions.byId.ic230, [x, z] = p.spawn, h = p.heading; [[A, 1.9, COLORS[0]], [B, -1.9, COLORS[1]]].forEach(([P, o, col]) => { const X = x + Math.cos(h) * o, Z = z - Math.sin(h) * o, v = G.fleet.make('sports', X, Z, h); P.place(X, Z, h); v.repaint(col); P.riding = false; P.car = null; G.p2 = P === B ? B : G.p2; P.enter(v); P.heal(); P.snap = true; });
    G.fleet.eyes = [A.pos, B.pos]; document.body.classList.add('two'); $('split').hidden = false;
    [['p1', '🧢 阿傑', 'WASD 駕駛・F 搶車・按住 E 鑽庫・左 Shift 氮氣・空白鍵 甩尾・H 喇叭'], ['p2', '🎀 小涵', '方向鍵 駕駛・Enter／K 搶車・按住 I 鑽庫・右 Shift／L 氮氣・／鍵或右 Ctrl 甩尾・O 喇叭']].forEach(([k, n, t]) => { const e = document.querySelector('.half.' + k); e.innerHTML = `<div class="who">${n}</div><div class="act"></div><div class="keys">${t}</div><div class="meters"><div><i class="hp"></i></div><div><i class="no"></i></div><div class="cb" title="車體耐久"><i class="car"></i></div></div><div class="dmg"></div><div class="kmh"><span>0</span><small>km/h</small><em></em></div>`; setTimeout(() => e.querySelector('.keys')?.style.setProperty('opacity', 0), 25000); });
    G.setNav(G.missions.byId.service); G.resize(); this.hudN = 0; if (matchMedia('(pointer:coarse)').matches) G.toast('🎮 雙人分割畫面需要接上鍵盤'); G.toast('🎮 兩人都在西螺交流道！按 <kbd>P</kbd> 開國道衝刺賽，按 <kbd>B</kbd> 開搶劫計畫板');
  }
  endSplit() {
    const G = this.G, B = G.p2; if (!B) return; this.race.stop(); G.heist?.stop(); G.heist?.close(); if (B.riding) B.leaveCar(); G.p2 = null; G.player.binds = BINDS; G.fleet.eyes = null; document.body.classList.remove('two'); $('split').hidden = true; G.renderer.setScissorTest(false); G.resize(); G.nav = null;
  }
  menu() { const G = this.G; if (!G.p2 || G.state !== 'play') return; G.p2.keys.clear(); G.dialog('<small>雙人分割畫面</small><h2>休息一下</h2><p class="soft">兩位玩家都暫停中。</p>', '繼續遊戲', 0, { more: [...(G.heist.on ? [['🏳️ 放棄行動', () => { G.closeDialog(); G.heist.quit(); }]] : [['💰 搶劫計畫板', () => { G.closeDialog(); G.heist.open(); }]]), ['🏁 國道衝刺賽', () => { G.closeDialog(); this.raceKey(); }], ['↩️ 兩人回到西螺交流道', () => { G.closeDialog(); this.endSplit(); this.twoP(); }], ['⚙️ 遊戲設定', () => G.settings.open()], ['🏠 回標題畫面', () => G.toTitle()]] }); }
  split(real, dt, play) {
    const G = this.G, B = G.p2, A = G.player; if (!play) B.speed *= Math.exp(-real * 4); B.update(dt, play && !this.frozen && !G.heist.isDown(B)); G.fumes(B, false); B.updateCamera(real); if (this.hudN++ % 4) return;
    [[A, 'p1', 'F'], [B, 'p2', 'Enter']].forEach(([P, k, key]) => {
      const e = document.querySelector('.half.' + k), r = play && Math.abs(P.speed) < 9 && G.fleet.reach(P), car = r && !(P.riding && r.v && r.v === P.last) && !(r.v && r.v === P.car) && r, f = fwAt(P.pos.x, P.pos.z), q = f && Math.abs(f.o) < 14 ? null : G.map.nearest(P.pos.x, P.pos.z, 14, (o) => !o.decorative);
      e.querySelector('.kmh span').textContent = Math.round(Math.abs(P.speed) * 3); e.querySelector('.kmh em').textContent = f && Math.abs(f.o) < 14 ? (P.deck?.name || '國道一號') : q ? q.seg.road.name || '巷弄' : '田野小徑'; e.querySelector('.hp').style.width = `${P.hp}%`; e.querySelector('.no').style.width = `${P.riding && P.car.T.nos ? P.nitro : 0}%`; G.carBar(P, e.querySelector('.cb'), e.querySelector('.car')); const dw = e.querySelector('.dmg'), wt = play ? G.warnText(P) : ''; if (dw.textContent !== wt) { dw.textContent = wt; dw.classList.toggle('fire', !!wt && wt[0] !== '⚠'); } const hp = play ? G.heist.prompt(P) : ''; e.querySelector('.act').textContent = P.downT > 0 ? '🚑 三秒後歸隊' : hp ? `${P === B ? 'I' : 'E'} ${hp}` : car ? `${key} 搶車：${car.v ? car.v.T.name : car.type === 'truck' ? '國道大貨車' : car.type === 'scooter' ? '路上的機車' : '路上小客車'}` : '';
    });
  }
  draw() {
    const G = this.G, r = G.renderer, w = innerWidth, h = innerHeight, half = Math.floor(w / 2); r.setScissorTest(true); [[G.camera, 0, G.player], [G.p2.camera, half, G.p2]].forEach(([cam, x, P]) => { G.sky.update(0, G.time, P.pos, cam); G.world.update(0, G.time, P.pos, cam); r.setViewport(x, 0, w - half, h); r.setScissor(x, 0, w - half, h); r.render(G.scene, cam); }); r.setScissorTest(false); r.setViewport(0, 0, w, h);
  }
}
