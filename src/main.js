// 《逃離雲林：西螺 × 虎尾》主程式：載入、兩種模式、雙主角、搶車、通緝、保修廠、渲染、輸入、導航與介面
import * as THREE from 'three';
import { fwAt, fwPos, fwZ, WORLD_SCALE, bridgeCoord, BRIDGE, ZONES, bridgePoint, deckAt, heightAt, loadMap, riverDepth, zoneAt } from './geo.js';
import { placeDist, MISSIONS, SHOPS, buildPlaces } from './places.js';
import { ModelLibrary } from './modelLoader.js';
import { M } from './meshkit.js';
import { Ribbon } from './ribbon.js';
import { World } from './world.js';
import { walker } from './fallbacks.js';
import { Skids, Smoke } from './effects.js';
import { Sky, TIMES } from './sky.js';
import { Player, VIEW, VIEWS } from './player.js';
import { Traffic } from './traffic.js';
import { Fleet } from './vehicles.js';
import { Wanted } from './wanted.js';
import { Missions } from './missions.js';
import { MapView, MiniMap, TownMapUI } from './minimap.js';
import { Sound } from './audio.js';
import { STATIONS } from './radio.js';
import { canvas, tex } from './textures.js';
import { Locals } from './locals.js';
import { kmAt } from './freeway.js';
import { Multi } from './multiplayer.js';
import { Heist } from './heist.js';
import { Damage, stageOf } from './damage.js';
import { Settings } from './settings.js';
import { Escape, PAY, PRIZE, ROUTES, SIDE_NAME, START, clock } from './escape.js';

const $ = (id) => document.getElementById(id), CASH = 'yunlin.cash', clamp = THREE.MathUtils.clamp, WEB = !!globalThis.__XILUO_WEB;
const money = (n) => `$ ${Math.round(n).toLocaleString('en-US')}`;
const meters = (u) => { const m = u / WORLD_SCALE; return m >= 1000 ? `${(m / 1000).toFixed(1)} 公里` : `${Math.max(0, Math.round(m / 10) * 10)} 公尺`; };
const SPAWN2 = [-36.2, 694.2, -1.127], HEROES = [{ name: '阿傑', town: '西螺', icon: '🧢', hail: '車借你開，刮到算你的！' }, { name: '小涵', town: '虎尾', icon: '🎀', hail: '虎尾我熟，跟緊一點！' }], PAINTS = ['#ff3f8e', '#12c2e9', '#ffb300', '#7a3cff', '#00c781', '#ff5a1f', '#e8ecf4', '#14161c', '#c8102e', '#2458ff'];
const tick = () => new Promise((r) => setTimeout(r, 0));
const progress = (f, msg) => { $('bar').style.width = `${Math.round(f * 100)}%`; if (msg) $('loadmsg').textContent = msg; };
const showError = (html) => { $('loading').hidden = true; $('error').hidden = false; $('error').innerHTML = html; };

class Game {
  /** 只要離開遊玩狀態（選單、地圖、大廳、過場、結算…），就把鎖住的滑鼠還給玩家 */
  get state() { return this._state; }
  set state(v) { this._state = v; if (v !== 'play') this.player?.release(); }
  async boot() {
    if (location.protocol === 'file:') throw new Error('FILE');
    progress(0.03, '攤開雲林地圖…');
    let r; try { r = this.renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' }); } catch { throw new Error('WEBGL'); }
    r.outputColorSpace = THREE.SRGBColorSpace; r.toneMapping = THREE.ACESFilmicToneMapping; r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFSoftShadowMap;
    this.maxPR = Math.min(2, devicePixelRatio || 1); this.pr = this.maxPR; $('stage').appendChild(r.domElement); r.domElement.tabIndex = 0;
    this.scene = new THREE.Scene(); this.camera = new THREE.PerspectiveCamera(58, 1, 0.12, 2600); this.sound = new Sound(); this.time = 0; this.state = 'title'; this.mode = 'free'; this.nav = null; this.pin = null; this.slow = 1; this.cool = {}; this.shown = 0; try { this.cash = Math.max(0, +localStorage.getItem(CASH) || 0); } catch { this.cash = 0; }
    this.map = await loadMap(WEB ? 'yunlin_map.json' : 'data/yunlin_map.json'); this.places = buildPlaces();
    progress(0.1, '請出廟宇、紅橋、糖廠與霓虹超跑…'); this.models = new ModelLibrary(); await this.models.load((f, n, all) => progress(0.1 + f * 0.35, `正在載入高畫質 3D 模型（已載入 ${n}/${all}）`)); await tick();
    this.sky = new Sky(this.scene, r); this.world = new World(this.scene, this.map, this.models, this.places); let n = 0; await this.world.build(async (msg) => { progress(Math.min(0.9, 0.46 + ++n * 0.04), msg); await tick(); });
    this.collectGlow(); progress(0.92, '街坊鄰居與巡守隊出門囉…'); await tick();
    this.world.traffic = this.traffic = new Traffic(this.world, this.map); this.fleet = new Fleet(this.scene, this.world, this.map, this.models, this.traffic);
    this.freeway = this.world.freeway; this.freeway.mount(this.traffic, this.fleet.tpl.truck);
    this.player = new Player(this.scene, this.camera, this.world, r.domElement); const w2 = walker({ shirt: '#23b5b0', pants: '#2c2f45', pack: '#ffc83d', long: true }); this.scene.add(w2); this.figs = [this.player.walker, w2]; this.hero = 0; this.slots = []; this.player.events = { bump: (v, what, car) => this.bump(v, what, car), step: () => this.sound.step(), smash: (c) => this.smash(c, this.player), crash: (n, w, c, a) => this.damage.crash(this.player, n, w, c, a) };
    this.view = new MapView(this.map, this.world, this.places); this.mini = new MiniMap(this.view, $('mini'));
    this.missions = new Missions(this.scene, this.world, this.places, this.ui(), this.sound);
    this.locals = new Locals(this.scene, this.world, this.map, this.models, this.sound); this.escape = new Escape(this.scene, this.world, this.models, this.places, this.locals, this.missions.fx, this.sound, this.escapeUI()); this.escape.roadworks(this.map); this.wanted = new Wanted(this);
    this.townMap = new TownMapUI(this.view, $('map'), { player: () => this.player, state: () => this.mapState(), select: (p) => this.mapCard(p), pin: (q) => this.dropPin(q) });
    this.lights = Array.from({ length: 4 }, () => { const l = new THREE.PointLight(0xffc27a, 0, 26, 1.5); this.scene.add(l); return l; });
    this.smoke = new Smoke(this.scene); this.skids = new Skids(this.scene); this.damage = new Damage(this); this.makeNavRibbon(); this.spawn(); this.bindInput(); this.buildPlaceList(); this.multi = new Multi(this); this.heist = new Heist(this); this.resize(); addEventListener('resize', () => this.resize());
    this.settings = new Settings(this); this.preview();
    progress(0.97, '暖車中…'); await tick(); this.step(0.016); const cool = this.damage.warm(); r.compile(this.scene, this.camera); cool(); r.render(this.scene, this.camera);
    progress(1, '準備完成'); $('loading').hidden = true; $('ready').hidden = false; $('startE').focus();
    this.last = performance.now(); r.setAnimationLoop((t) => this.frame(t));
  }
  collectGlow() { const own = new Set(Object.values(M)), out = new Map(); for (const [f, s] of Object.entries(this.models.status)) if (s !== 'fallback' && !/^(local|escape)_/.test(f)) this.models.get(f).traverse((o) => { if (!o.isMesh) return; for (const m of [].concat(o.material)) if (!own.has(m) && !/siren/i.test(m.name) && m.emissive && (m.emissive.getHex() || m.emissiveMap) && m.emissiveIntensity > 0) out.set(m, m.emissiveIntensity); }); const boost = { window_glass: 9, lantern: 3.2, lamp_warm: 1.8, neon_pink: 2.6, neon_cyan: 2.4 }; this.world.glbGlow = [...out].map(([m, i]) => ({ m, i: boost[m.name] || Math.min(i, 2.5) })); }
  /** 阿傑從西螺轉運站、小涵從布袋戲館廣場開局，兩人身邊各有一台超跑 */
  spawn() {
    const P = this.player, [x, z, h] = SPAWN2; P.riding = false; P.car = P.last = null; this.wanted?.reset(); this.fleet.reset(this.places, START); this.hero = 0; this.swap = this.fix = null;
    const car = this.fleet.make('sports', x - Math.cos(h) * 2.2, z + Math.sin(h) * 2.2, h, { home: true }); car.repaint('#12b8c9'); this.slots = [null, { x, z, h, car: null, hp: 100, armor: 0 }]; P.walker = this.figs[0]; this.skids.clear(); this.damage.clear(); this.traffic.fast = true; P.place(...START); P.dist = 7; this.placeBuddy();
  }
  /** 另一位主角留在原地等你 */
  placeBuddy() { const i = 1 - this.hero, s = this.slots[i], g = this.figs[i]; g.position.set(s.x, heightAt(s.x, s.z), s.z); g.rotation.y = s.h; g.visible = true; for (const l of g.userData.limbs) l.rotation.x = 0; $('gname').textContent = `${HEROES[this.hero].icon} ${HEROES[this.hero].name}`; }
  get buddy() { return this.slots[1 - this.hero]; }
  resize() { this.due = 0; const w = innerWidth, h = innerHeight; this.renderer.setPixelRatio(this.pr); this.renderer.setSize(w, h); for (const c of this.p2 ? [this.camera, this.p2.camera] : [this.camera]) { c.aspect = (this.p2 ? w / 2 : w) / h; c.updateProjectionMatrix(); } }
  tint() { this.world.setAtmosphere(this.sky.cur.night, this.sky.cur.hor, this.sky.cur.mid); }

  // ── 模式 ──
  /** 標題畫面：夕陽下被封鎖的大橋 */
  preview() { this.mode = 'free'; this.state = 'title'; this.slow = 1; this.nav = this.pin = null; this.setChase(0); this.hideBig(); document.body.classList.remove('playing', 'esc', 'cine', 'hurt'); $('title').classList.remove('off'); this.missions.setMode(false); this.missions.aim(null); this.wanted.reset(); this.stars(); this.escape.leave(this.player, true); this.sky.set(0); this.sky.update(9, this.time, this.gateEye, this.camera); this.tint(); this.syncTime(); this.dropRoute(); const m = this.missions, b = this.escape.best(), has = m.done || m.kites.size; $('restart').hidden = !has; $('resume').innerHTML = [b && `🏆 逃離最佳紀錄 ${clock(b.used)}（${b.grade} 級）`, this.cash > 0 && `💵 現金 ${money(this.cash)}`, has && `🧧 地標 ${m.done}／${MISSIONS.length}，風箏 ${m.kites.size}／12`].filter(Boolean).join('　'); }
  start(mode, reset, two) {
    this.heist.stop(); this.heist.close(); if (!two) this.multi.endSplit(); this.settings.close(true);
    const P = this.player, esc = mode === 'escape'; this.mode = mode; this.slow = 1; this.nav = this.pin = null; this.dlg = (this.dlg || 0) + 1; this.pending = false; this.cutT = 0; this.stopT = 0; this.cool = {}; this.missions.queue = []; this.setChase(0); this.hideBig(); this.sound.start(); this.sound.click(); $('dialog').classList.remove('on'); $('title').classList.add('off'); $('toasts').innerHTML = ''; this.sub(''); document.body.classList.remove('cine', 'hurt'); document.body.classList.toggle('esc', esc); document.body.classList.add('playing'); P.keys.clear(); P.view = 0; document.activeElement?.blur(); this.state = 'play';
    if (esc) this.missions.setMode(false); else if (reset) { this.missions.reset(); this.addCash(-this.cash, true); } this.spawn(); this.sky.set(0); this.stars();
    if (esc) { this.escape.begin(P); this.escape.grace = 7; this.sub('大橋封鎖了。挑一台車，先去<b>延平老街</b>拿捷徑圖，或按 <b>G</b> 換小涵走虎尾南線，也能上<b>國道一號</b>往北衝。', 8); } else { this.escape.leave(P); this.escape.decoys = 5; this.missions.setMode(true); $('decoys').textContent = `×${this.escape.decoys}`; this.sub('歡迎來到<b>雲林</b>。從西螺大橋到高鐵站，車隨你開，里長看得到你。', 6); }
    this.toast('按 <kbd>F</kbd> 搶上旁邊的霓虹超跑或小綿羊'); this.syncTime(); this.updateRoute(true); if (!this.hinted) { this.hinted = true; setTimeout(() => this.settings.tuckHints(), 40000); }
  }
  pause() { if (this.state !== 'play' || this.pending) return; if (this.p2) return this.multi.menu(); const esc = this.mode === 'escape'; this.dialog(`<small>逃離雲林：西螺 × 虎尾</small><h2>${esc ? '逃離暫停中' : '休息一下'}</h2><p class="soft">${esc ? `剩餘 ${clock(this.escape.time)}，目前階段 ${this.escape.stage + 1}／${this.escape.list.length}（${SIDE_NAME[this.escape.side]}）` : `現金 ${money(this.cash)}　地標 ${this.missions.done}／${MISSIONS.length}　風箏 ${this.missions.kites.size}／12`}</p>`, '繼續遊戲', 0, { more: this.heist.on ? [['🏳️ 放棄行動', () => { this.closeDialog(); this.heist.quit(); }], ['⚙️ 遊戲設定', () => this.settings.open()], ['🏠 回標題畫面', () => this.toTitle()]] : [...(esc ? [] : [['💰 搶劫計畫板', () => { this.closeDialog(); this.heist.open(); }]]), ...(esc ? [['🔁 重新逃離', () => this.start('escape')], ['🌆 改玩自由模式', () => this.start('free')]] : [['🌴 改玩雙城主線', () => this.start('escape')]]), [this.multi.on ? `🌐 房間 ${this.multi.code}` : '🌐 線上連線', () => { this.closeDialog(); this.multi.open(); }], ['🎮 雙人分割畫面', () => this.multi.twoP()], ['⚙️ 遊戲設定', () => this.settings.open()], [this.multi.on ? '🏠 離開房間，回標題' : '🏠 回標題畫面', () => this.toTitle()]] }); }
  toTitle() { this.heist.stop(); this.heist.close(); this.settings.close(true); this.multi.leave(); this.multi.endSplit(); $('dialog').classList.remove('on'); this.player.keys.clear(); this.spawn(); this.preview(); }
  setChase(k) { document.body.classList.toggle('chased', k > 0); if (k > 0) document.body.style.setProperty('--beat', `${(1.05 - k * 0.6).toFixed(2)}s`); }

  // ── 現金、通緝、傷害 ──
  addCash(n, quiet) { if (!n) return; this.cash = Math.max(0, this.cash + n); try { localStorage.setItem(CASH, String(Math.round(this.cash))); } catch { /* 無痕模式 */ } if (quiet) { this.shown = this.cash; return; } this.sound.cash(); const e = document.createElement('i'); e.textContent = `${n > 0 ? '+' : '−'} ${money(Math.abs(n))}`; e.className = n > 0 ? '' : 'neg'; $('gain').replaceChildren(e); }
  stars() { const W = this.wanted, el = $('stars'); el.innerHTML = Array.from({ length: 5 }, (_, i) => `<i class="${i < W.level ? 'on' : ''}">★</i>`).join(''); el.setAttribute('aria-label', `通緝 ${W.level} 星`); document.body.classList.toggle('want', W.level > 0); }
  starsUp(from, to, msg) { this.stars(); $('stars').classList.remove('up'); void $('stars').offsetWidth; $('stars').classList.add('up'); if (msg) this.toast(`${'★'.repeat(to)} ${msg}`); if (from < 3 && to >= 3) this.sub('<em>巡守無線電</em>各單位注意，雲林巡守警車出動，沿路圍堵！', 4); }
  evaded(fixed) { const W = this.wanted, n = W.top; W.top = 0; this.stars(); this.sound.lost(); if (!fixed) this.toast('✅ 甩開追緝，通緝解除'); if (this.mode === 'free' && n && !fixed && !this.heist.on) this.addCash(500 * n); }
  /** 目前在哪一區，用在被攔下時的說明 */
  get area() { const p = this.player.pos; return Math.abs(fwAt(p.x, p.z)?.o ?? 99) < 45 ? '國道' : p.z > 345 ? '虎尾' : '西螺'; }
  hurt(d, by, P = this.prey || this.player) { if (this.heist.isDown(P)) return; if (this.multi.calm) { P.hurt(d * 0.35); P.hp = Math.max(25, P.hp); if (P === this.player && !this.p2) this.flashRed(); return; } const esc = this.mode === 'escape'; if (this.state !== 'play' || (esc && this.escape.over)) return; if (!P.riding || P.type === 'scooter') d *= 1.25; const dead = P.hurt(d); if (!P.riding) this.heist.spill(P, d); this.lastHurt = this.time; this.flashRed(); if (dead) esc ? this.escape.finish(false, 'wasted', by && { name: by, K: { label: this.area } }, P) : this.freeFail('wasted', by, P); }
  busted(by) { const e = this.escape; if (this.state !== 'play') return; if (this.mode === 'escape') { if (!e.over) e.finish(false, 'busted', { name: by, K: { label: this.area } }, this.player); } else this.freeFail('busted', by, this.prey || this.player); }
  flashRed() { document.body.classList.add('hurt'); clearTimeout(this.redT); this.redT = setTimeout(() => document.body.classList.remove('hurt'), 380); }
  sparks(x, y, z) { const c = new THREE.Color('#ffb84d'); for (let i = 0, n = Math.round(26 * (this.fxRate ?? 1)); i < n; i++) { const a = Math.random() * 6.28, v = 3 + Math.random() * 7; this.missions.fx.emit(x, y, z, Math.cos(a) * v, 1 + Math.random() * 5, Math.sin(a) * v, c, 0.45, 14); } }
  /** 大貨車撞開警車 */
  smash(c, P) { const e = Math.abs(P.speed) * 3; this.damage.hit(c, 14 + e * 0.32, P.pos.x - c.x > 0 ? 0.7 : -0.7, P.pos.z - c.z > 0 ? 0.7 : -0.7, e); this.damage.hit(P.car, 8 + e * 0.12, Math.sin(P.heading), Math.cos(P.heading), e); this.sound.crash(0.9); this.sparks(c.x, c.pos.y + 0.8, c.z); P.shake = Math.min(1, P.shake + 0.4); if (c.type === 'police') { this.toast('🚛 撞開警車！'); this.wanted.add(1, 'ram', '衝撞巡守警車', 9); } }
  bump(v, what, car, P = this.player) {
    const W = this.wanted, k = Math.min(1, v / 32); P.bumpAt = this.time; if (P.type === 'scooter' && v < 12) this.sound.bump(); else this.sound.crash(0.3 + k * 0.7); this.sparks(P.pos.x + Math.sin(P.heading) * 1.8, P.pos.y + 0.6, P.pos.z + Math.cos(P.heading) * 1.8); if (v > 13) this.hurt(((v - 13) * 0.42 + 2) * (P.car?.T.heavy ? 0.3 : v > 34 ? 0.72 : 1) * (this.heist.on && P.car?.T.car ? 0.5 : 1), '路口', P); P.shake = Math.min(1, P.shake + k * 0.7); if (P.shake > 0.5) for (let i = 0; i < 8; i++) this.smoke.emit(P.pos.x + Math.sin(P.heading) * 1.8, P.pos.y + 0.5, P.pos.z + Math.cos(P.heading) * 1.8, (Math.random() - 0.5) * 4, (Math.random() - 0.5) * 4, 0.6, 1.2, 0.3); if (this.state !== 'play') return;
    if (what === 'police') { car.daze = 0.8; if (v > 10) W.add(1, 'ram', '衝撞巡守警車', 9); } else if (what === 'car' || what === 'moto' || what === 'truck') { if (v > 9) W.add(0.5, 'hit', '街頭擦撞', 4); } else if (what === 'wall' && this.mode === 'escape' && this.escape.closed) { const c = bridgeCoord(P.pos.x, P.pos.z); if (c.s > -9 && c.s < 0 && Math.abs(c.t) < 6) W.add(1, 'gate', '衝撞大橋封鎖線', 8); }
  }
  /** 國道車流、ETC 門架與測速照相 */
  roadAhead(dt, t, live) {
    const P = this.player, F = this.freeway, all = this.drivers(), cars = this.fleet.list.concat(this.fleet.ghosts).map((v) => ({ x: v.x, z: v.z, y: v.pos.y, speed: v.driver || v === P.car ? undefined : v.speed, half: (v.T.len || 4.4) / 2 })); for (const q of all) if (q.riding) { const c = cars.find((v) => Math.abs(v.x - q.car.x) < 0.01 && Math.abs(v.z - q.car.z) < 0.01); if (c) c.speed = Math.abs(q.speed); } else cars.push({ x: q.pos.x, z: q.pos.z, y: q.pos.y, speed: 0, half: 0.4 });
    F.update(dt, t, all.map((q) => q.pos), cars.map((c) => ({ ...c, speed: c.speed || 0 }))); if (!live) return;
    for (const q of all) { const i = F.gate(q); if (i < 0 || !q.riding || (q.etcAt || 0) > t) continue; q.etcAt = t + 3; this.etc(q, i, Math.abs(q.speed) * 3); }
  }
  drivers() { return this.p2 ? [this.player, this.p2] : [this.player]; }
  etc(P, i, kmh) {
    const v = Math.round(kmh), fast = v > 165, race = !!(this.multi?.race?.on || this.p2), name = ['ETC 北段門架 228K', 'ETC 南段門架 236K'][i]; this.sound.etag(fast); const e = $('etc'); e.innerHTML = `<b>嗶！eTag 感應成功</b><span>${name}　${v} km/h</span>`; e.className = 'on'; clearTimeout(this.etcT); this.etcT = setTimeout(() => (e.className = ''), 2600); if (!fast) return;
    this.freeway.shoot(i); const w = $('shot'); w.className = ''; void w.offsetWidth; w.className = 'on'; this.shots = (this.shots || 0) + 1; this.toast(`📸 國道超速測速！${v} km/h${race ? '' : '　+$200'}`); if (race) return; this.addCash(200); this.wanted.add(1, 'speed', '國道超速，國道警察出動', 5);
  }
  /** 自由模式被捕或倒下 */
  freeFail(why, by, who) {
    if (this.heist.on) return this.heist.down(why, by, who);
    const P = this.player, fine = Math.min(2000, Math.round(this.cash * 0.1)), bust = why === 'busted'; this.state = 'end'; this.slow = 0.22; P.keys.clear(); this.setChase(0); this.sound.doom(); P.nosOn = false;
    this.big(why, bust ? '被攔下來<br>泡茶了！' : '被留下來<br>吃碗粿了！', bust ? `被${by || '里長'}攔下，先喝三泡再說` : '體力見底，先吃一碗壓壓驚', fine ? `<p class="fine">${bust ? '茶水費' : '碗粿錢'} −${money(fine)}</p>` : '', [['回到街頭', () => { this.addCash(-fine, true); this.respawn(); }], ['🏠 標題畫面', () => this.toTitle()]], 900);
  }
  respawn() { const P = this.player, q = this.map.nearest(P.pos.x, P.pos.z, Infinity, (r) => !r.decorative && !r.bridge && !r.lot); this.hideBig(); this.slow = 1; if (P.riding) P.exit(); P.car = P.last = null; this.wanted.reset(); this.stars(); this.locals.reset(true); P.place(q.x, q.z, Math.atan2(q.ux, q.uz)); P.heal(); this.state = 'play'; this.escape.inv = 3; this.enter(this.fleet.make('scooter', q.x, q.z, P.heading), true); this.toast('小綿羊已經幫你牽來了'); this.updateRoute(true); }

  // ── 大字過場 ──
  /** 不擋操作的短過場 */
  flash(cls, title, sub, sec = 2.8) { const el = $('flash'); el.className = ''; void el.offsetWidth; el.innerHTML = `<h2>${title}</h2><p>${sub}</p>`; el.className = `on ${cls}`; clearTimeout(this.flT); this.flT = setTimeout(() => (el.className = ''), sec * 1000); }
  /** 停下來等玩家選擇；第一顆按鈕也接受 R、Enter、空白鍵 */
  big(cls, title, sub, html, btns, delay = 0) { const el = $('big'), id = (this.bigId = (this.bigId || 0) + 1); this.bigOk = null; $('flash').className = ''; document.body.classList.add('over', `o-${cls}`); el.className = `on ${cls}`; el.innerHTML = `<div><h2>${title}</h2><p>${sub}</p><div class="more">${html}<div class="btns"></div></div></div>`; el.querySelector('.btns').replaceChildren(...btns.map(([t, f], i) => { const b = document.createElement('button'); b.innerHTML = i ? t : `${t}<kbd>R</kbd>`; b.onclick = () => { this.sound.click(); f(); }; return b; })); setTimeout(() => { if (id !== this.bigId) return; el.classList.add('ready'); this.bigOk = btns[0][1]; el.querySelector('button').focus(); }, delay + 700); }
  hideBig() { this.bigId = (this.bigId || 0) + 1; this.bigOk = null; $('big').className = ''; $('flash').className = ''; document.body.classList.remove('over', 'o-busted', 'o-wasted', 'o-escaped'); }

  escapeUI() {
    return {
      toast: (t) => this.toast(t),
      stage: () => { const e = this.escape, s = e.current; $('mlabel').textContent = SIDE_NAME[e.side]; $('badge').textContent = `${e.stage + 1}/${e.list.length}`; $('mtitle').textContent = `${s.icon} ${s.title}`; $('mgoal').textContent = s.goal; $('stamps').innerHTML = e.list.map((q, i) => `<i class="${i < e.stage ? 'got' : i === e.stage ? 'now' : ''}" title="${q.title}">${q.icon}</i>`).join(''); $('kites').textContent = ''; $('decoys').textContent = `×${e.decoys}`; $('qbtn').classList.toggle('none', !e.decoys); const t = e.target(); this.missions.aim(t.exit ? null : t.pos, t.r, t.exit ? 0 : heightAt(...t.pos), '#ff4fb4'); this.routeAt = 0; },
      hurt: (l, d) => { this.flashRed(); this.lastHurt = this.time; const esc = this.mode === 'escape'; this.sub(`<em>${l.K.label}・${l.name}</em>${l.bubble.text || '抓到你啦！'}`, 3); this.toast(`被${l.K.label}攔到！體力 −${d}${esc ? '、時間 −15 秒' : ''}`); },
      passed: (s, n, last) => { const e = this.escape, W = this.wanted, P = this.player; this.sound.passed(); this.flash('passed', '任務完成！', `${s.title}　<b>+${money(PAY)}</b>`); this.addCash(PAY); this.toast(`${s.icon} ${s.got}`); P.hp = Math.min(100, P.hp + 35); this.multi.grabbed(e.side, s.item); if (!last) { W.add(W.seen && n ? 1 : 0.5, 'grab', '搶走關鍵物資被看到了', 1); this.sub(e.current.goal.replace(/，/, '，<b>') + '</b>', 5); } },
      cone: (v) => { if (v > 9) this.wanted.add(this.mode === 'escape' ? 0.5 : 1, 'cone', '衝撞路障', 7); this.sparks(this.player.pos.x + Math.sin(this.player.heading) * 2, 0.6, this.player.pos.z + Math.cos(this.player.heading) * 2); },
      rally: () => this.sub('<em>里長伯廣播</em>人衝上大橋了！全庄的，油門催落去！', 4),
      cutscene: (k) => { this.state = 'cut'; this.cutT = 0; this.cutSide = k; $('cap').textContent = { n: '⛩️ 太平媽開路！西螺大橋封鎖解除', s: '🚄 末班高鐵進站！只等你一個人', f: '🌁 國道警察封鎖中沙大橋！衝過去就是彰化' }[k]; this.player.keys.clear(); document.body.classList.add('cine'); this.setChase(0); },
      over: (r) => { this.multi.escaped(r); this.showResult(r); },
    };
  }
  showResult(r) {
    const e = this.escape, P = this.player, W = this.wanted; this.state = 'end'; P.keys.clear(); P.nosOn = false; this.slow = r.win ? 0.4 : 0.22; this.setChase(0); this.dropRoute(); $('dist').textContent = ''; this.missions.aim(null); this.sub('');
    const stat = [[clock(r.used), '用時'], [`${'★'.repeat(W.top) || '無'}`, '最高通緝'], [money(e.cash + (r.win ? PRIZE : 0)), '本局現金'], [`${r.hp}%`, '剩餘體力']], html = `<div class="stats">${stat.map(([a, b]) => `<div><b>${a}</b>${b}</div>`).join('')}</div>`, more = [['🔁 再逃一次', () => this.start('escape')], ['🌆 自由模式', () => this.start('free')], ['🏠 標題畫面', () => this.toTitle()]];
    if (r.win) { this.addCash(PRIZE); const S = r.side === 's', N1 = r.side === 'f', [x, z] = S ? this.missions.byId.hsr.trigger : N1 ? e.fend : bridgePoint(BRIDGE.length - 4); for (let i = 0; i < 16; i++) this.missions.queue.push({ t: 0.1 + i * 0.3, x: x + (Math.random() - 0.5) * 34, y: 13 + Math.random() * 12, z: z - Math.random() * 22 }); this.big('escaped', '成功<br>逃離雲林！', `${S ? '🚄 末班高鐵結局　' : N1 ? '🛣️ 中沙大橋結局　' : '🌉 紅橋彰化結局　'}${r.record ? '🏆 刷新最佳紀錄　' : ''}${{ S: '里長說：「這個少年仔，可以來當巡守隊。」', A: '後照鏡裡還有人舉著高麗菜揮手。', B: S ? '車門關上的前一秒跳上車，手裡還抓著半枝紅豆冰。' : N1 ? '國道警車在橋頭踩了煞車，管區到這裡為止。' : '驚險過橋！副駕多了一顆高麗菜和半瓶醬油。' }[r.grade]}`, `<div class="grade">${r.grade}</div>${html}`, more, 1500); }
    else { const bust = r.why !== 'wasted'; this.big(bust ? 'busted' : 'wasted', bust ? '被攔下來<br>泡茶了！' : '被留下來<br>吃碗粿了！', r.why === 'time' ? '時間到，大橋封死，末班車也開走了' : bust ? `被${r.by || '巡守隊'}攔下，先喝三泡再說` : `最後倒在${r.by || '街頭'}手上，先吃一碗壓壓驚`, `<p class="fine">${SIDE_NAME[r.side]}　逃到階段 ${r.step}／${r.steps}　${r.title}</p>${html}`, more, 900); }
  }

  // ── 介面 ──
  ui() {
    return {
      mission: (got, list, m, k, kn) => {
        const done = got.size; $('badge').textContent = `${done}/${list.length}`; $('stamps').innerHTML = list.map((q, i) => `<i class="${got.has(q.place) ? 'got' : q === m ? 'now' : ''}" title="${q.title}">${q.stamp}</i>`).join(''); $('kites').textContent = `🪁 ${k}/${kn}`;
        $('mlabel').textContent = m ? `${['西螺', '虎尾', '國道'][this.places.find((q) => q.id === m.place).city || 0]}地標打卡` : '自由探索'; $('mtitle').textContent = m ? m.title : '🏅 雲林通'; $('mgoal').textContent = m ? m.goal : '十七枚紀念章到手！挑戰五星通緝，或收集剩下的風箏。'; if (this.lastDone !== done) { this.lastDone = done; this.nav = null; } this.routeAt = 0;
      },
      reward: (m, n, total) => { const fin = n === total; this.sound.passed(); this.flash('passed', '任務完成！', `${m.title}　<b>+${money(2000)}</b>`); this.addCash(2000); if (this.escape.decoys < 5) { this.escape.decoys++; $('decoys').textContent = `×${this.escape.decoys}`; } this.dialog(`<div class="stamp">${m.stamp}</div><small>${fin ? '十七座地標全部打卡' : `地標 ${n}／${total} 打卡`}</small><h2>${fin ? '恭喜成為「雲林通」！' : m.title}</h2><p>${m.story}</p><div class="get">獲得　<b>${m.reward}</b></div>${fin ? '<p class="soft">雙城任你闖，還可以收集西螺的 12 只風箏，或挑戰五星通緝。</p>' : `<p class="soft">下一站：${this.missions.target?.name}</p>`}`, fin ? '繼續自由探索' : '前往下一站', fin ? 4600 : 2700); if (fin) { this.sky.set(1); this.syncTime(); } },
      info: (p, st) => this.dialog(`<div class="stamp">${p.icon}</div><small>${p.addr}　·　${st}</small><h2>${p.name}</h2><p>${p.desc}</p>`, '關閉'),
      toast: (t) => { this.toast(t); if (/^🪁/.test(t)) this.addCash(500); },
    };
  }
  /** opts：ok 主按鈕動作、more 其他按鈕、hard 不能用 E／Esc 關掉 */
  dialog(html, btn, delay = 0, opts = {}) { const id = (this.dlg = (this.dlg || 0) + 1); this.pending = true; setTimeout(() => { if (id !== this.dlg) return; this.pending = false; if (this.state !== 'play') return; this.state = 'dialog'; $('dbody').innerHTML = html; $('dok').textContent = btn; this.dopt = opts; $('dmore').replaceChildren(...(opts.more || []).map(([t, f]) => { const b = document.createElement('button'); b.textContent = t; b.onclick = () => { this.sound.click(); f(); }; return b; })); $('dialog').classList.add('on'); this.player.keys.clear(); $('dok').focus(); }, delay); }
  closeDialog() { if (this.dopt?.ok) return this.dopt.ok(); $('dialog').classList.remove('on'); $('dok').blur(); this.state = 'play'; this.sound.click(); }
  toast(t) { const d = document.createElement('div'); d.innerHTML = t; $('toasts').appendChild(d); while ($('toasts').children.length > 3) $('toasts').firstChild.remove(); setTimeout(() => d.classList.add('out'), 3300); setTimeout(() => d.remove(), 3800); }
  /** 底部字幕：<b> 黃字任務、<em> 說話的人 */
  sub(html, sec = 4) { $('sub').innerHTML = html; $('sub').classList.toggle('on', !!html); clearTimeout(this.subT); if (html) this.subT = setTimeout(() => $('sub').classList.remove('on'), sec * 1000); }
  syncTime() { const t = this.sky.time; $('tbtn').textContent = `${t.icon} ${t.name}`; }
  syncMute() { $('mute').textContent = this.sound.muted ? '🔇' : '🔊'; $('mute').setAttribute('aria-label', this.sound.muted ? '開啟聲音' : '靜音'); }

  mapState() {
    const e = this.escape, P = this.player.pos, near = (l) => Math.hypot(l.x - P.x, l.z - P.z), base = { route: this.route, cops: this.wanted.cops, cars: this.fleet.list.filter((v) => !v.ai && v !== (this.player.riding && this.player.car)), hot: this.wanted.level > 0, buddy: [this.buddy.x, this.buddy.z], buddyIcon: HEROES[1 - this.hero].icon, buddyName: HEROES[1 - this.hero].name, rivals: this.multi.marks(), heist: this.heist.marks() }; if (this.p2) base.buddy = null;
    if (this.mode === 'escape') { const t = e.target(); return { ...base, escape: true, stage: e.stage, side: e.side, target: t.place, exit: t.exit && t.pos, ends: e.ends, pin: null, gate: { pos: bridgePoint(-2.2), open: !e.closed }, zones: (this.zoneList ||= this.locals.zones()), done: new Set(['n', 's', 'f'].flatMap((k) => ROUTES[k].slice(0, e.prog[k]).map((s) => s.place))), locals: this.locals.list.filter((l) => e.stage > 0 || l.state === 'chase' || near(l) < 30) }; } // 拿到捷徑圖後才看得到全鎮動向
    return { ...base, target: this.target()?.place || null, pin: this.pin, done: this.missions.got, locals: this.locals.list.filter((l) => l.state === 'chase' || near(l) < 60) };
  }
  target() { if (this.mode === 'escape') return this.escape.target(); if (this.heist.on) return this.heist.target(); if (this.nav) return this.nav; const p = this.missions.target; return p ? { place: p, pos: p.trigger, r: p.radius, name: p.name } : null; }
  setNav(p) { this.nav = p.trigger ? { place: p, pos: p.trigger, r: p.radius, name: p.name } : { pos: p.pos, r: 8, name: p.name }; if (p.trigger) this.pin = null; this.routeAt = 0; this.updateRoute(true); this.toast(`🧭 開始導航：${p.name}（約 ${meters(this.route?.dist || 0)}）`); this.toggleMap(false); }
  clearNav() { this.nav = null; this.pin = null; this.updateRoute(true); this.townMap.draw(); $('mcard').hidden = true; }
  teleport(x, z, h, name) { if (this.mode === 'escape') return this.toast('🔒 逃離中不能傳送，要靠實力逃脫'); if (this.multi.race.on) return this.toast('🔒 比賽中不能傳送'); if (this.heist.on) return this.toast('🔒 搶劫行動中不能傳送'); if (this.wanted.level) return this.toast('🔒 通緝中不能傳送，先甩開追緝'); $('fade').classList.add('on'); this.toggleMap(false); setTimeout(() => { this.player.place(x, z, h); this.traffic.fast = true; this.updateRoute(true); $('fade').classList.remove('on'); this.toast(`✨ 已抵達 ${name}`); }, 260); }
  mapCard(p) {
    if (this.mode === 'escape') { const e = this.escape, k = ['service', 'ic230', 'ic235'].includes(p.id) ? 'f' : ROUTES.n.some((s) => s.place === p.id) ? 'n' : ROUTES.s.some((s) => s.place === p.id) || p.id === 'hsr' ? 's' : p.id === 'bridge' ? 'n' : e.side, R = ROUTES[k], now = e.prog[k], n = R.findIndex((s) => s.place === p.id), el = $('mcard'), alt = k !== e.side, st = p.id === 'hsr' || p.id === 'bridge' ? '🏁 撤離方向' : /^ic/.test(p.id) ? '🛣️ 上國道的交流道' : n < 0 ? '巡邏區內的地標' : n < now ? '✅ 已拿到物資' : n === now ? (alt ? '另一條路線的目標' : '⭐ 目前目標') : `階段 ${n + 1} 的目標`; el.hidden = false; el.innerHTML = `<button class="x" aria-label="關閉">✕</button><small style="color:${p.color}">${st}</small><h3>${p.icon} ${p.name}</h3><div class="addr">${p.addr}　·　距離約 ${meters(this.map.route([this.player.pos.x, this.player.pos.z], p.trigger).dist)}</div><p>${n >= 0 ? R[n].goal : p.desc}</p><p class="lock">🔒 逃離中不能傳送，要靠實力逃脫。導航會自動指向目前目標。</p><div class="row">${alt ? `<button class="go">🔀 改走${SIDE_NAME[k]}</button>` : n === now ? '<button class="go">🧭 跟著導航走</button>' : ''}<button class="tp" disabled>⚡ 快速傳送（停用）</button></div>`; el.querySelector('.x').onclick = () => { el.hidden = true; this.townMap.sel = null; this.townMap.draw(); }; const go = el.querySelector('.go'); if (go) go.onclick = () => { if (alt) e.setSide(k); this.updateRoute(true); this.toggleMap(false); }; for (const b of $('plist').children) b.classList.toggle('sel', b.dataset.id === p.id); return; }
    const st = this.missions.got.has(p.id) ? '✅ 已完成蓋章' : this.missions.current?.place === p.id ? '⭐ 建議下一站' : '尚未打卡'; const el = $('mcard'); el.hidden = false; const rt = this.map.route([this.player.pos.x, this.player.pos.z], p.trigger);
    el.innerHTML = `<button class="x" aria-label="關閉">✕</button><small style="color:${p.color}">${st}</small><h3>${p.icon} ${p.name}</h3><div class="addr">${p.addr}　·　距離約 ${meters(rt.dist)}</div><p>${p.desc}</p><div class="row"><button class="go">🧭 導航到這裡</button><button class="tp">⚡ 快速傳送</button></div>`;
    el.querySelector('.x').onclick = () => { el.hidden = true; this.townMap.sel = null; this.townMap.draw(); }; el.querySelector('.go').onclick = () => this.setNav(p); el.querySelector('.tp').onclick = () => this.teleport(...p.spawn, p.heading, p.name);
    for (const b of $('plist').children) b.classList.toggle('sel', b.dataset.id === p.id);
  }
  dropPin([x, z]) {
    if (this.mode === 'escape') { $('mcard').hidden = true; this.toast('🔒 逃離中不能放圖釘或傳送，請跟著導航線走'); return; }
    const q = this.map.nearest(x, z, 60, (r) => !r.decorative), el = $('mcard'); if (!q) { this.toast('這裡沒有可以前往的道路'); el.hidden = true; return; }
    this.pin = [q.x, q.z]; const name = `${q.seg.road.name || '巷弄'}上的地點`, rt = this.map.route([this.player.pos.x, this.player.pos.z], this.pin); el.hidden = false; el.innerHTML = `<button class="x" aria-label="關閉">✕</button><small>自訂地點</small><h3>📌 ${name}</h3><div class="addr">距離約 ${meters(rt.dist)}</div><div class="row"><button class="go">🧭 導航到這裡</button><button class="tp">⚡ 快速傳送</button></div>`;
    el.querySelector('.x').onclick = () => { if (this.nav && !this.nav.place) this.clearNav(); this.pin = null; el.hidden = true; this.townMap.draw(); }; el.querySelector('.go').onclick = () => this.setNav({ pos: this.pin, name }); el.querySelector('.tp').onclick = () => { const p = this.pin; this.pin = null; this.teleport(p[0], p[1], Math.atan2(q.ux, q.uz), q.seg.road.name || '巷弄'); }; for (const b of $('plist').children) b.classList.remove('sel'); this.townMap.draw();
  }
  buildPlaceList() { $('plist').innerHTML = this.places.map((p) => `<button data-id="${p.id}"><i style="background:${p.color}">${p.icon}</i><span>${p.name}<small>${p.addr}</small></span></button>`).join(''); for (const b of $('plist').children) b.onclick = () => this.townMap.select(this.missions.byId[b.dataset.id], true); }
  toggleMap(on = !this.townMap.open) { if (on && this.state !== 'play') return; if (on === this.townMap.open) return; this.state = on ? 'map' : 'play'; this.player.keys.clear(); if (on) { $('mcard').hidden = true; this.townMap.sel = null; this.updateRoute(true); for (const b of $('plist').children) b.classList.remove('sel'); } document.activeElement?.blur(); this.townMap.show(on); this.sound.click(); }

  // ── 輸入 ──
  bindInput() {
    this.player.canLook = () => this.state === 'play' && $('chatform').hidden;
    document.addEventListener('pointerlockchange', () => { const P = this.player; P.hover = null; if (!P.locked) return; if (!P.canLook()) return P.release(); if (!this.lockTip) { this.lockTip = true; this.toast('🖱️ 已鎖定滑鼠 360° 轉鏡頭・按 <kbd>Esc</kbd> 釋放游標'); } });
    const block = new Set(['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space', 'Tab']), P = this.player;
    addEventListener('keydown', (e) => {
      if (this.settings?.on) return; if (/INPUT|TEXTAREA/.test(e.target.tagName)) return; const c = e.code; if ((e.ctrlKey && !(this.p2 && c === 'ControlRight')) || e.metaKey || e.altKey) { if (!this.p2 || c === 'KeyW') return; } if (this.state === 'lobby') { if (c === 'Escape') this.multi.close(); return; } if (this.state === 'heist') { if (c === 'Escape' || (c === 'KeyB' && !e.repeat)) { e.preventDefault(); this.heist.close(); } return; }
      if (this.state === 'title') return; if (this.state === 'end') { if (!e.repeat && this.bigOk && c === 'KeyR') this.bigOk(); return; } if (this.state === 'dialog') { if (!e.repeat && !this.dopt?.hard && ['KeyE', 'Escape'].includes(c)) this.closeDialog(); return; }
      if (this.state === 'play' && (block.has(c) || (this.p2 && ['Slash', 'Enter', 'Quote'].includes(c)))) e.preventDefault(); if (this.state === 'play') this.multi.down(c, P); if (e.repeat) return;
      if (c === 'KeyM') this.toggleMap(); else if (c === 'Escape') this.state === 'map' ? this.toggleMap(false) : this.pause(); else if (this.state === 'play') this.action(c);
    });
    addEventListener('keyup', (e) => { P.keys.delete(e.code); this.p2?.keys.delete(e.code); }); addEventListener('blur', () => { P.keys.clear(); this.p2?.keys.clear(); }); document.addEventListener('visibilitychange', () => { this.last = performance.now(); if (this.sound.ctx) document.hidden ? this.sound.ctx.suspend() : this.sound.ctx.resume(); });
    const btn = (id, f) => { $(id).onclick = (e) => { f(e); e.currentTarget?.blur?.(); }; };
    btn('startE', () => this.start('escape')); btn('start', () => this.start('free')); btn('restart', () => this.start('free', true)); btn('menu', () => this.pause()); btn('qbtn', () => this.state === 'play' && this.action('KeyQ')); btn('radio', () => this.state === 'play' && this.action('KeyC')); btn('dok', () => this.closeDialog()); btn('mute', () => this.settings.set('muted', !this.sound.muted)); btn('tbtn', () => this.action('KeyT')); btn('north', () => this.settings.set('north', !this.mini.north)); btn('full', () => this.toggleMap(true)); $('mini').onclick = () => this.toggleMap(true); $('mini').addEventListener('wheel', (e) => { e.preventDefault(); this.mini.zoom = Math.max(0.45, Math.min(3.4, this.mini.zoom * (e.deltaY < 0 ? 1.15 : 1 / 1.15))); }, { passive: false });
    btn('mclose', () => this.toggleMap(false)); btn('mzin', () => this.townMap.zoomBy(1.35)); btn('mzout', () => this.townMap.zoomBy(1 / 1.35)); btn('mme', () => { this.townMap.x = P.pos.x; this.townMap.z = P.pos.z; this.townMap.zoomBy(1); }); $('prompt').onclick = () => this.action($('pkey').textContent === 'F' ? 'KeyF' : 'KeyE'); btn('hbtn', () => this.settings.set('hints', getComputedStyle($('hints')).display === 'none'));
    for (const b of document.querySelectorAll('#touch [data-k]')) { const c = b.dataset.k, up = () => { P.keys.delete(c); b.classList.remove('dn'); }; b.addEventListener('pointerdown', (e) => { e.preventDefault(); if (this.state !== 'play') return; b.setPointerCapture?.(e.pointerId); b.classList.add('dn'); P.keys.add(c); if (/^Key[FQHCG]/.test(c)) this.action(c); }); for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) b.addEventListener(n, up); b.addEventListener('contextmenu', (e) => e.preventDefault()); } // 手機觸控鍵
  }
  /** F：上車、換車、搶車、下車；身邊沒車就叫一台小綿羊 */
  ride(P = this.player) {
    const ck = P === this.player ? 'call' : 'call2'; if (P.riding && P.car.burn != null) return this.bail(P); if (P.riding && Math.abs(P.speed) > 9) return this.toast('先減速才能換車或下車'); const q = this.fleet.reach(P);
    if (q && !(P.riding && q.v && q.v === P.last)) return this.enter(q.v || this.fleet.hijack(q.agent), false, !!q.agent, P); if (P.riding) { P.last = P.car; P.exit(); this.sound.enter(); return this.toast(`下車步行。再按 <kbd>${P === this.p2 ? 'Enter' : 'F'}</kbd> 可以上附近的車`); }
    if (P.last && P.last.gone !== true && !P.last.wrecked && P.last.burn == null && this.fleet.reach(P)?.v) return this.enter(P.last, false, false, P); if ((this.cool[ck] || 0) > this.time) return this.toast(`附近沒有車，${Math.ceil(this.cool[ck] - this.time)} 秒後可以再叫小綿羊`);
    this.cool[ck] = this.time + 15; const h = P.heading; this.enter(this.fleet.make('scooter', P.pos.x, P.pos.z, h), true, false, P); this.toast('🛵 小綿羊已經騎到你身邊');
  }
  /** 起火了：不管車速多快都能跳車，跳出去就不會被炸到 */
  bail(P) { P.last = null; P.exit(); P.shake = Math.min(1, P.shake + 0.25); this.sound.enter(); this.toast(`💨 跳車成功！再按 <kbd>${P === this.p2 ? 'Enter' : 'F'}</kbd> 換一台車`); }
  /** 車況警告：bad 重損、fire 起火 */
  carWarn(P, k) { P.warn = { k, until: this.time + (k === 'fire' ? 2.6 : 5) }; if (k === 'bad') this.sound.alert(); }
  /** 警告橫幅的文字，沒有就回傳空字串 */
  warnText(P) { const key = P === this.p2 ? 'Enter' : 'F'; if (P.riding && P.car.burn != null) return `🔥 車子起火了！快按 ${key} 跳車！　${Math.max(0, P.car.burn).toFixed(1)}`; if (!P.riding || P.warn?.k !== 'bad' || P.warn.until < this.time || stageOf(P.car) !== 3) return ''; return `⚠️ 車體嚴重受損！快進保修廠／西螺服務區，或按 ${key} 換車`; }
  /** 耐久條：綠 → 黃 → 橘 → 紅閃 */
  carBar(P, box, bar, txt) { const v = P.riding ? P.car : null; box.hidden = !v; if (!v) return; const p = Math.ceil((v.hp / v.maxHp) * 100), c = p >= 70 ? 'ok' : p >= 50 ? 'mid' : p >= 35 ? 'low' : 'bad'; if (box.dataset.p === String(p)) return; box.dataset.p = p; box.dataset.s = c; bar.style.width = `${p}%`; if (txt) txt.textContent = `${p}%`; }
  /** 來不及跳車，被爆炸波及 */
  blast(P) { if (this.state !== 'play') return; if (this.multi.calm) { P.hurt(0); P.hp = Math.max(25, P.hp - 55); if (!this.p2) this.flashRed(); } else this.hurt(55 / 1.25, '車輛爆炸', P); this.toast('💥 車子爆炸了！下次看到火記得快跳車'); }
  enter(v, quiet, jack, P = this.player) {
    if (this.heist?.on) queueMicrotask(() => P.car === v && this.heist.entered(v));
    if (stageOf(v) === 3) this.carWarn(P, 'bad');
    const W = this.wanted, cop = v.type === 'police' && !v.stolen, was = v.ai; P.last = P.riding ? P.car : null; if (was) { v.siren = false; v.mode = null; } P.enter(v); this.sound.enter(); if (!quiet) this.flashName(v);
    if (cop) { v.stolen = true; W.add(2, 'cop', '搶了巡守警車！', 1); this.toast('按 <kbd>H</kbd> 開關警燈與警笛'); } else if (jack) W.add(1, 'jack', '當街搶車', 3); if (!this.tuned && v.type !== 'scooter') { this.tuned = true; const s = STATIONS[this.sound.station]; this.toast(`${s.icon} ${s.name}　按 <kbd>C</kbd> 或點左下角換台`); }
  }
  flashName(v) { const e = $('vname'); e.className = ''; void e.offsetWidth; e.textContent = v.T.name; e.className = 'on'; }
  action(c) {
    const P = this.player, esc = this.mode === 'escape';
    if (this.multi.key(c)) return; if (c === 'KeyB') return this.heist.open(); if (c === 'KeyG') return this.beginSwap();
    if (c === 'KeyF') this.ride();
    else if (c === 'KeyC') { this.settings.set('station', (this.sound.station + 1) % STATIONS.length); const s = STATIONS[this.sound.station]; this.sub(`<em>${s.icon} ${s.name}</em>${s.line || '電台已關閉'}`, 2.6); }
    else if (c === 'KeyV') { this.toast(`🎥 ${P.cycleView()}`); this.sound.click(); } else if (c === 'KeyT') { this.sky.next(); this.syncTime(); this.toast(`${this.sky.time.icon} ${this.sky.time.name}`); }
    else if (c === 'KeyQ') { const d = !this.escape.over && this.escape.throwDecoy(P); $('decoys').textContent = `×${this.escape.decoys}`; if (d) { this.wanted.lure(d); this.cool.refill = this.time + 25; } }
    else if (c === 'KeyE') { if (esc || this.heist.on) return; const p = this.missions.nearby(P.pos); if (p && !this.pending) this.missions.interact(p); }
    else if (c === 'KeyH') { if (P.type === 'police' || P.type === 'armored') { P.car.siren = !P.car.siren; this.sound.click(); return this.toast(P.car.siren ? '🚨 警燈與警笛開啟' : '警燈與警笛關閉'); } P.car?.T.heavy ? this.sound.bighorn() : this.sound.horn(); const n = this.locals.horn(P), a = this.locals.angry; if (a) { a.bubble.say('叭啥物叭！給我停落來！', 'chat', 2.6); this.wanted.add(1, 'horn', `挑釁里長伯「${a.name}」`, 6); } else if (n && esc) this.toast(`📢 喇叭驚動了 ${n} 位鄉親`); }
    else if (c === 'KeyR') { if ((this.cool.road || 0) > this.time) return; this.cool.road = this.time + 4; const q = this.map.nearest(P.pos.x, P.pos.z, Infinity, (r) => !r.decorative && !r.lot && !(r.bridge && esc && this.escape.closed && !r.freeway)); if (q) { const h = Math.atan2(q.ux, q.uz); P.place(q.x, q.z, Math.cos(h - P.heading) < 0 ? h + Math.PI : h); this.toast('↩️ 已回到路上'); } }
  }

  // ── 導航 ──
  makeNavRibbon() { const [c, g] = canvas(64, 128); g.fillStyle = 'rgba(255,47,160,.66)'; g.fillRect(8, 0, 48, 128); g.strokeStyle = '#fff'; g.lineWidth = 9; g.lineJoin = g.lineCap = 'round'; g.beginPath(); g.moveTo(18, 76); g.lineTo(32, 48); g.lineTo(46, 76); g.stroke(); this.navTex = tex(c); this.navTex.wrapS = this.navTex.wrapT = THREE.RepeatWrapping; this.navTex.offset.x = 0.5; this.navMat = new THREE.MeshBasicMaterial({ map: this.navTex, transparent: true, depthWrite: false, fog: true, toneMapped: false }); }
  dropRoute() { this.route = null; if (this.navMesh) { this.scene.remove(this.navMesh); this.navMesh.geometry.dispose(); this.navMesh = null; } }
  updateRoute(force) {
    const t = this.target(), P = this.player.pos; if (!t) { this.route = null; if (this.navMesh) { this.scene.remove(this.navMesh); this.navMesh.geometry.dispose(); this.navMesh = null; } $('dist').textContent = ''; return; }
    if (this.nav && Math.hypot(t.pos[0] - P.x, t.pos[1] - P.z) < t.r) { this.toast(`🏁 已抵達 ${t.name}`); this.nav = null; this.pin = null; return this.updateRoute(true); }
    if (!force && this.routeAt > this.time && !this.sky) return; this.routeAt = this.time + 0.5; const r = (this.route = this.map.route([P.x, P.z], t.pos)); $('dist').textContent = `${this.nav ? `導航至 ${t.name}` : t.name}　·　${meters(r.dist)}`;
    if (this.navMesh) { this.scene.remove(this.navMesh); this.navMesh.geometry.dispose(); this.navMesh = null; } const pts = []; for (let i = 1; i < r.pts.length; i++) { const a = r.pts[i - 1], b = r.pts[i], l = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.max(1, Math.ceil(l / 5)); for (let j = i === 1 ? 0 : 1; j <= n; j++) pts.push([a[0] + ((b[0] - a[0]) * j) / n, a[1] + ((b[1] - a[1]) * j) / n]); }
    if (pts.length > 1) { let py = P.y; const y = (x, z) => 0.09 + (py = deckAt(x, z, 5) ? 0 : heightAt(x, z, py)), rb = new Ribbon(); /* 沿路記住高度，才分得出跨越橋上或橋下 */ rb.strip(pts, 0.65, 0.65, y, 1 / 1.3); this.navMesh = rb.mesh(this.navMat, 6); this.navMesh.receiveShadow = false; this.navMesh.frustumCulled = false; this.scene.add(this.navMesh); }
  }

  // ── 主迴圈 ──
  /** 有設幀數上限時，還沒到時間就先不畫；留 1.5 毫秒容忍螢幕更新的抖動 */
  frame(now) {
    const cap = this.capMs; if (cap) { if (now < (this.due || 0) - 1.5) return; this.due = (this.due || now) + cap; if (this.due < now) this.due = now + cap; }
    const raw = (now - this.last) / 1000; this.last = now; const dt = Math.min(0.05, Math.max(0.001, raw)); this.adapt(raw); this.step(dt); if (this.p2) this.multi.draw(); else this.renderer.render(this.scene, this.camera); this.settings.frame(now);
  }
  adapt(raw) { // 依實際幀率微調解析度
    if (raw > 0.25 || document.hidden || !this.dynamic) return; const cap = (this.capMs || 0) / 1000; this.ft = (this.ft ?? 0.0167) * 0.97 + Math.min(raw, 0.05) * 0.03; this.adT = (this.adT ?? -3) + raw; if (this.adT < 2.5) return; this.adT = 0; let n = this.pr; if (this.ft > Math.max(1 / 45, cap * 1.25)) n = Math.max(Math.min(0.65, this.maxPR), this.pr * 0.85); else if (this.ft < Math.max(1 / 57, cap * 1.08) && this.pr < this.maxPR && (this.lowered || 0) < 3) n = Math.min(this.maxPR, this.pr * 1.1); if (n < this.pr) this.lowered = (this.lowered || 0) + 1; if (Math.abs(n - this.pr) > 0.01) { this.pr = n; this.resize(); }
  }
  step(real) {
    const dt = real * this.slow; this.time += dt; const t = this.time, P = this.player, W = this.wanted, play = this.state === 'play', night = this.sky.cur.night, esc = this.mode === 'escape', E = this.escape, live = play && !E.over;
    const held = this.state === 'map' || this.state === 'swap' || this.state === 'fix' || (esc && !E.over && !play), ldt = held ? 0 : dt; // 逃離模式開地圖、選單或過場時全部暫停
    if (!held) { if (['dialog', 'end', 'settings', 'heist'].includes(this.state)) P.speed *= Math.exp(-dt * (this.state === 'end' ? 1.6 : 4)); P.update(dt, play && !this.multi.frozen && !this.heist.isDown(P)); this.fumes(P); } this.multi.update(real, held ? 0 : dt, play); this.smoke.tint(night); this.smoke.update(dt); this.skids.update(t); this.figs[1 - this.hero].visible = Math.hypot(this.buddy.x - P.pos.x, this.buddy.z - P.pos.z) < 260 || this.state === 'swap'; if (this.p2) this.figs[1 - this.hero].visible = !this.p2.riding; if (this.state === 'swap') this.stepSwap(real); if (this.state === 'fix') this.stepFix(dt); else if (play) for (const q of this.drivers()) this.checkShop(q, t);
    this.traffic.update(ldt, t, P.pos, night); this.roadAhead(ldt, t, live); this.missions.update(dt, t, P.pos); this.locals.free = !esc && !W.level;
    this.locals.update(ldt, t, P, this.camera, { hunt: live && E.grace <= 0 && (esc || W.level > 0), vulnerable: E.inv <= 0, greet: !esc && play && !W.level, caught: (l) => this.caught(l), alerted: () => this.sound.alert(), chased: (l) => { this.sound.chase(); this.sub(`<em>${l.K.label}・${l.name}</em>${l.bubble.text}`, 3); if (esc) W.atLeast(1, '鄉親通報，開始追人'); } });
    E.update(play ? dt : 0, t, P, held && this.state !== 'cut' ? 0 : dt, night); if (!esc && play) E.hitCones(P); this.prey = this.heist.prey(); W.update(ldt, t, this.prey || P, live); this.prey = null; this.heist.update(held ? 0 : dt); this.fleet.update(ldt, t, P, night, this.state === 'title' ? this.gateEye : P.pos); this.damage.update(ldt, t, night);
    if (this.state === 'cut') { const c0 = this.cutT; this.cutT += dt; if (c0 < 0.6 && this.cutT >= 0.6) E.unlock(); if (this.cutT > 4) this.endCut(); }
    if (live && esc && E.chase) { if (W.level < 5) { this.relock = (this.relock || 0) + dt; if (this.relock > 20) { this.relock = 0; W.atLeast(5, '行蹤又曝光！五星追捕'); W.lock = true; } } else this.relock = 0; }
    if (live && (esc || W.level)) { const c = this.locals.chasers, d = Math.min(99, ...c.map((l) => l.d ?? 40), ...W.cops.filter((q) => q.mode === 'chase').map((q) => (q.d ?? 90) * 0.8)), k = d < 40 ? clamp(1 - (d - 3) / 32, 0.08, 1) : 0; this.setChase(k); this.sound.heart(dt, k); } else if (!esc && play) this.setChase(0);
    if (live && !esc) { if (P.hp < 60 && t - (this.lastHurt || 0) > 7) P.hp = Math.min(60, P.hp + dt * 4); if (E.decoys < 5 && (this.cool.refill ||= t + 25) < t) { E.decoys++; this.cool.refill = t + 25; $('decoys').textContent = `×${E.decoys}`; $('qbtn').classList.remove('none'); } }
    if (play && !esc && !this.pending && !W.level && !this.multi.calm && !this.heist.on) { const m = this.missions.target; this.stopT = m && Math.abs(P.speed) < 3 && placeDist(m, P.pos) < m.radius ? (this.stopT || 0) + dt : 0; if (this.stopT > 0.7) { this.stopT = 0; this.missions.interact(m); } } // 到點停下就自動打卡，也可以按 E
    const cut = this.state === 'cut' && this.cutT < 4; if (this.state === 'title') this.titleCam(t); else if (cut) this.cutCam(); else if (this.state !== 'swap') P.updateCamera(real); const eye = this.swap ? this.swap.eye : this.state === 'title' || (cut && this.cutSide === 'n') ? this.gateEye : cut ? (this.cutSide === 'f' ? this.fwEye : this.hsrEye) : P.pos;
    if (this.sky.update(dt, t, eye, this.camera)) this.tint(); this.world.update(dt, t, eye, this.camera);
    P.lamp.intensity = P.riding ? Math.max(0, night - 0.2) * (P.car.T.car ? 130 : 90) * (P.car.lampK ?? 1) : 0; this.poolLights(night, eye); this.navTex.offset.y = -((t * 1.1) % 1);
    if (this.state === 'title') return; if (!(esc && E.over) && (this.routeAt || 0) <= t) this.updateRoute(true); this.hud(play); const Z = this.p2 && Math.abs(this.p2.speed) > Math.abs(P.speed) ? this.p2 : P;  this.sound.update(dt, { riding: Z.riding, type: Z.type, speed: Z.speed, throttle: Z.throttle, night, river: clamp(1 + riverDepth(P.pos.x, P.pos.z) / 60, 0, 1), paused: !play, siren: held ? 0 : this.fleet.siren, skid: Z.riding ? clamp((Math.abs(Z.drift) - 0.12) * 2.2, 0, 1) * Math.min(1, Math.abs(Z.speed) / 16) : 0, nos: Z.nosOn });
  }
  endCut() { const E = this.escape, W = this.wanted; this.state = 'play'; this.cutT = 0; document.body.classList.remove('cine'); this.player.snap = true; this.camera.fov = VIEW.fov; this.camera.updateProjectionMatrix(); E.inv = Math.max(E.inv, 2.5); W.atLeast(5, '全鎮通緝！五星追捕'); W.lock = true; for (const c of W.cops) if (c.d < 70) this.fleet.remove(c); W.nextCop = 2.5; this.locals.scatter(this.player.pos.x, this.player.pos.z); if (this.cutSide === 'n') for (const s of [152, 278]) { const i = E.rows.findIndex((r) => r.s > s), r = E.rows[i]; if (r) W.bridgeBlock((r.s + E.rows[i - 1].s) / 2, r.free || E.rows[i - 1].free); } if (this.cutSide === 'f') W.fwBlock(); this.sub({ n: '大橋通了！<b>衝過西螺大橋，逃往彰化！</b>', s: '末班車在等你！<b>衝到高鐵雲林站！</b>', f: '往北開！<b>鑽過中沙大橋的警車防線，逃往彰化！</b>' }[this.cutSide], 6); this.updateRoute(true); }
  caught(l) { const E = this.escape, P = this.player; if (this.mode === 'escape') return E.caught(l, P); if (E.inv > 0) return; E.inv = 3; this.sound.caught(); P.speed *= 0.3; this.locals.scatter(P.pos.x, P.pos.z, l); E.burst(P); E.ui.hurt(l, 25); if (P.hurt(25)) this.freeFail('wasted', `${l.K.label}「${l.name}」`); }
  /** 燒胎：白煙＋後輪胎痕 */
  fumes(P, lay = true) {
    const v = Math.abs(P.speed), d = Math.abs(P.drift), moto = P.riding && !P.car.T.car, burn = P.riding && P.burn, on = P.riding && P.pos.y > -2 && (burn || P.slide || (d > 0.2 && v > 8) || ((P.car.brake || 0) > 0.7 && v > 9)), s = Math.sin(P.heading), q = Math.cos(P.heading), bx = P.pos.x - s * 1.35, bz = P.pos.z - q * 1.35;
    if (lay) this.skids.lay(on, bx, P.pos.y + 0.075, bz, P.heading, moto ? 0.03 : 0.72); if (!on || (!burn && d < 0.16 && !P.slide)) return; this.smokeN = (this.smokeN || 0) + 1; if (moto && this.smokeN % 2) return; const w = 0.35 + Math.min(1, d * 1.6 + (burn ? 0.7 : 0)) * 0.6;
    for (const k of moto ? [0] : [-0.75, 0.75]) this.smoke.emit(bx + q * k + (Math.random() - 0.5) * 0.3, P.pos.y + 0.22, bz - s * k + (Math.random() - 0.5) * 0.3, s * P.speed * 0.12 - s * 1.5 + (Math.random() - 0.5) * 1.6, q * P.speed * 0.12 - q * 1.5 + (Math.random() - 0.5) * 1.6, 0.55 + w * 0.5, 1.1 + w * 0.8, 0.2 + w * 0.28);
  }

  // ── 雙主角高空切換 ──
  beginSwap() {
    if (this.heist.on) return this.toast('🔒 搶劫行動中不能換主角'); const P = this.player, W = this.wanted; if (this.state !== 'play' || this.pending || this.p2 || this.multi.race.on || (this.cool.swap || 0) > this.time) return; if (W.level >= 3) return this.toast('🔒 三星以上通緝不能切換主角，先甩開警車'); const to = this.slots[1 - this.hero]; if (P.onBridge || P.pos.y < -2) return this.toast('🔒 先回到平地再切換主角');
    P.keys.clear(); P.nosOn = false; P.speed = 0; this.state = 'swap'; this.setChase(0); this.sub(''); document.body.classList.add('cine', 'swap'); $('cap').innerHTML = `${HEROES[1 - this.hero].icon} ${HEROES[1 - this.hero].name}　<small>${HEROES[1 - this.hero].town}</small>`; this.sound.swoosh?.();
    this.swap = { t: 0, from: P.pos.clone(), h: P.heading, to: new THREE.Vector3(to.x, 0, to.z), th: to.h, done: false, eye: P.pos.clone(), cam: this.camera.position.clone() };
  }
  swapHero() {
    const P = this.player, W = this.wanted, was = P.riding ? P.car : null; if (P.riding) P.exit(); P.last = null; if (was) was.home = true; const heading = P.heading; this.slots[this.hero] = { x: P.pos.x, z: P.pos.z, h: heading, car: was, hp: P.hp, armor: P.armor };
    this.hero = 1 - this.hero; const s = this.slots[this.hero]; P.walker = this.figs[this.hero]; P.place(s.x, s.z, s.h); P.hp = s.hp; P.armor = s.armor; if (s.car && !s.car.gone && !s.car.ai && !s.car.wrecked && s.car.burn == null) this.enter(s.car, true); this.placeBuddy(); if (W.level) W.clear(); this.locals.scatter(P.pos.x, P.pos.z); this.traffic.fast = true; this.nav = this.pin = null; this.dropRoute();
  }
  /** 三段鏡頭：拉升、平移、俯衝 */
  stepSwap(dt) {
    const S = this.swap, c = this.camera, H = 175, e = (k) => k * k * (3 - 2 * k), up = 0.95, pan = 1.55, dn = 1.0; S.t += dt; const t = S.t, k1 = e(clamp(t / up, 0, 1)), k2 = e(clamp((t - up) / pan, 0, 1)), k3 = e(clamp((t - up - pan) / dn, 0, 1)); if (!S.done && t > up + pan * 0.5) { S.done = true; this.swapHero(); }
    const g = S.eye.lerpVectors(S.from, S.to, k2), y = H * (k3 > 0 ? 1 - k3 : k1), h = k2 < 0.5 ? S.h : S.th, back = 6 + 34 * (k3 > 0 ? 1 - k3 : k1); if (t < up) { const a = S.cam; c.position.set(a.x + (S.from.x - Math.sin(h) * back - a.x) * k1, a.y + y, a.z + (S.from.z - Math.cos(h) * back - a.z) * k1); } else { const bx = -(Math.sin(S.h) * (1 - k2) + Math.sin(S.th) * k2) * back, bz = -(Math.cos(S.h) * (1 - k2) + Math.cos(S.th) * k2) * back; c.position.set(g.x + bx, 2.6 + y, g.z + bz - 0.01); }
    c.lookAt(g.x, 1.4, g.z); const fov = VIEW.fov + 10 * Math.sin(Math.PI * clamp(t / (up + pan + dn), 0, 1)); if (Math.abs(c.fov - fov) > 0.05) { c.fov = fov; c.updateProjectionMatrix(); }
    if (t < up + pan + dn) return; this.swap = null; this.state = 'play'; this.cool.swap = this.time + 1.5; document.body.classList.remove('cine', 'swap'); const P = this.player, q = HEROES[this.hero]; P.snap = true; c.fov = VIEW.fov; c.updateProjectionMatrix(); this.escape.inv = Math.max(this.escape.inv, 2.5); this.escape.grace = Math.max(this.escape.grace, 2.5); this.zone = null; this.sound.checkin(); this.sub(`<em>${q.icon} ${q.name}</em>${q.hail}`, 3.5); this.updateRoute(true);
  }

  // ── 雲林保修改裝廠 ──
  checkShop(P, t) { const fk = P === this.player ? 'fix' : 'fix2'; if (!P.riding || P.car.wrecked || this.pending || (this.cool[fk] || 0) > t + (P.car.hp < P.car.maxHp ? 18 : 0) || Math.abs(P.speed) > 26) return; const s = SHOPS.find((q) => Math.hypot(q.ring[0] - P.pos.x, q.ring[1] - P.pos.z) < 4.6); if (!s) return; if (this.multi.calm || this.p2) { if (this.heist.on) { this.wanted.clear(); this.stars(); } this.cool[fk] = t + 12; P.hp = P.armor = P.nitro = 100; P.nosLock = false; this.damage.repair(P.car); P.car.repaint(PAINTS[(Math.random() * PAINTS.length) | 0]); this.sound.unlock(); return; } this.fix = { t: 0, s }; this.state = 'fix'; P.keys.clear(); P.speed = 0; P.nosOn = false; $('fade').classList.add('on'); this.sound.enter(); }
  stepFix(dt) {
    const F = this.fix, P = this.player; if (!F) return; F.t += dt; if (!F.done && F.t > 0.75) { F.done = true; let c; do c = PAINTS[(Math.random() * PAINTS.length) | 0]; while (new THREE.Color(c).getHex() === (P.car.color ? new THREE.Color(P.car.color).getHex() : -1)); P.hp = 100; P.armor = 100; P.nitro = 100; P.nosLock = false; this.damage.repair(P.car); P.car.repaint(c); const n = this.wanted.clear(); this.setChase(0); this.locals.scatter(P.pos.x, P.pos.z); this.escape.inv = Math.max(this.escape.inv, 3); this.fixes = (this.fixes || 0) + 1; this.sound.unlock(); this.toast(`🔧 ${F.s.name}<br>滿血滿甲、車體耐久 100%、換新車漆${n ? `，${n} 星通緝已消除` : ''}`); }
    if (F.t > 1.15) { this.fix = null; this.state = 'play'; this.cool.fix = this.time + 25; $('fade').classList.remove('on'); this.flash('passed', '烤漆完成！', `${F.s.addr}　煥然一新`, 2.2); }
  }
  get hsrEye() { const [x, z] = this.missions.byId.hsr.trigger; return (this._he ||= new THREE.Vector3()).set(x, 0, z); }
  get fwEye() { const [x, z] = fwPos(fwZ(-480), 6); return (this._fe ||= new THREE.Vector3()).set(x, 0, z); }
  cutCam() { if (this.cutSide === 'f') { const k = this.cutT / 4, s = fwZ(-480), a = fwPos(s + 62 - k * 22, 5), b = fwPos(s - 10, 6); this.camera.position.set(a[0], 15 - k * 9, a[1]); this.camera.lookAt(b[0], 2, b[1]); return; } if (this.cutSide === 's') { const k = this.cutT / 4, p = this.hsrEye; this.camera.position.set(p.x + 26 - k * 8, 7 - k * 2, p.z - 34 + k * 10); this.camera.lookAt(p.x - 8, 6, p.z + 14); return; } const k = this.cutT / 4, a = bridgePoint(-17 + k * 5, 5.5 - k * 3), b = bridgePoint(0); this.camera.position.set(a[0], 4.4 - k * 1.2, a[1]); this.camera.lookAt(b[0], 2.4 + k * 1.6, b[1]); if (this.camera.fov !== 52) { this.camera.fov = 52; this.camera.updateProjectionMatrix(); } }
  get gateEye() { const [x, z] = bridgePoint(-2); return (this._ge ||= new THREE.Vector3()).set(x, 0, z); }
  titleCam(t) { const wide = this.camera.aspect > 1, a = 0.12 + Math.sin(t * 0.11) * 0.3, R = wide ? 27 : 36, g = this.gateEye, sx = Math.sin(a), cz = Math.cos(a), off = wide ? 8.5 : 0; if (this.camera.fov !== 50) { this.camera.fov = 50; this.camera.updateProjectionMatrix(); } this.camera.position.set(g.x + sx * R - cz * off * 0.6, 3.4 + Math.sin(t * 0.13) * 0.9, g.z + cz * R + sx * off * 0.6); this.camera.lookAt(g.x - cz * off, wide ? 3.6 : 1, g.z + sx * off); }
  poolLights(night, p) { const on = night > 0.3; if (on && (this.plT = (this.plT || 0) - 1) < 0) { this.plT = 12; const near = this.world.lamps.map((l) => [Math.hypot(l[0] - p.x, l[2] - p.z), l]).sort((a, b) => a[0] - b[0]); this.lights.forEach((l, i) => { const q = near[i]; if (q) { l.position.set(...q[1]); l.userData.k = THREE.MathUtils.clamp((60 - q[0]) / 25, 0, 1); } }); } for (const l of this.lights) l.intensity = on ? 55 * (night - 0.3) * (l.userData.k ?? 0) : 0; }
  /** 跨區大字：在新區域待滿半秒才顯示 */
  zones(P, play) { const z = zoneAt(P.pos.x, P.pos.z); if (!play) return; if (z !== this.zNext) { this.zNext = z; this.zAt = this.time + 0.5; return; } if (z === this.zone || this.time < this.zAt || !ZONES[z]) return; this.zone = z; const [en, zh] = ZONES[z], e = $('zone'); e.className = ''; void e.offsetWidth; e.innerHTML = `<small>${en}</small><b>${zh}</b>`; e.className = 'on'; }
  hud(play) {
    const P = this.player, W = this.wanted, esc = this.mode === 'escape'; if (esc) { const e = this.escape, s = clock(e.time); if (this.clk !== s) $('clock').textContent = this.clk = s; $('clock').classList.toggle('low', e.time < 30); }
    this.hudN = (this.hudN || 0) + 1; const rush = P.riding && play ? (P.nosOn ? 1 : clamp((Math.abs(P.speed) * 3 - 118) / 70, 0, Math.abs(P.speed) > 58 ? 0.8 : 0.45)) : 0; this.rush = (this.rush || 0) + (rush - (this.rush || 0)) * 0.12; $('speed').style.opacity = this.rush < 0.02 ? 0 : this.rush.toFixed(2); if (this.state !== 'map') this.mini.draw(P, this.mapState()); $('bhp').style.width = `${P.hp}%`; $('bhp').parentNode.classList.toggle('low', P.hp < 30); $('bar2').style.width = `${P.armor}%`; $('bno').style.width = `${P.riding && P.car.T.nos ? P.nitro : 0}%`; this.carBar(P, $('carbar'), $('bcar'), $('carpc')); const wt = play && !this.p2 ? this.warnText(P) : ''; if (wt !== this.wt) { this.wt = wt; $('carwarn').textContent = wt; $('carwarn').className = wt ? (wt[0] === '⚠' ? 'on' : 'on fire') : ''; } this.shown += (this.cash - this.shown) * 0.12; if (Math.abs(this.cash - this.shown) < 1) this.shown = this.cash; if (this.cashTxt !== Math.round(this.shown)) { this.cashTxt = Math.round(this.shown); $('cash').textContent = money(this.shown); } if (this.hudN % 5) return;
    $('stars').classList.toggle('blink', W.level > 0 && !W.lock && W.hide > 1.2); const kmh = Math.round(Math.abs(P.speed) * 3); $('spd').textContent = kmh; this.zones(P, play); const city = Math.abs(fwAt(P.pos.x, P.pos.z)?.o ?? 99) < 80 ? 2 : P.pos.z > 345 ? 1 : 0; if (!esc && !this.nav && !this.heist.on && this.missions.city !== city) { this.missions.city = city; this.missions.refresh(); } const c = P.pos.z < 0 ? bridgeCoord(P.pos.x, P.pos.z) : { s: 0 }, q = this.map.nearest(P.pos.x, P.pos.z, 14, (r) => !r.decorative); const fr = fwAt(P.pos.x, P.pos.z); $('road').textContent = fr && Math.abs(fr.o) < 14 && P.pos.y < 3 && P.pos.y > -2 ? `${P.deck ? P.deck.name : '國道一號'}　${kmAt(fr.s).toFixed(1)}K` : c.s > BRIDGE.length ? '溪州端廣場' : P.deck ? P.deck.name : P.pos.y < -2 ? (P.pos.z < 300 ? '濁水溪河灘' : '虎尾溪河灘') : q ? q.seg.road.name || '巷弄' : '田野小徑'; $('mode').textContent = `${P.riding ? `${P.car.T.icon} ${P.car.T.name}` : '🚶 步行'}${P.view ? `　·　${VIEWS[P.view]}` : ''}`;
    const hp = play ? this.heist.prompt(P) : '', p = play && !esc && !this.heist.on && !this.pending && !W.level && this.missions.nearby(P.pos), r = play && Math.abs(P.speed) < 9 && this.fleet.reach(P), car = r && !(P.riding && r.v && r.v === P.last) && r, m = this.missions.current, key = hp ? 'E' : car ? 'F' : 'E', txt = hp || (car ? `${P.riding ? '換乘' : '搶上'} ${car.v ? car.v.T.name : car.type === 'scooter' ? '路上的機車' : car.type === 'truck' ? '國道大貨車' : '路上小客車'}` : p ? (m && m.place === p.id ? `在「${p.name}」打卡` : `認識「${p.name}」`) : ''); $('prompt').classList.toggle('on', !!txt); if (txt && this.prTxt !== txt) { this.prTxt = txt; $('ptext').textContent = txt; $('pkey').textContent = key; }
  }
}

const game = (window.__game = new Game()); game.THREE = THREE; game.TIMES = TIMES;
game.boot().catch((e) => {
  console.error(e); if (e.message === 'FILE') showError('<b>請用 <code>start_game.bat</code> 開啟遊戲</b><br>直接點兩下 index.html 時，瀏覽器會擋住地圖與模型的讀取。'); else if (e.message === 'WEBGL') showError('<b>這個瀏覽器目前無法顯示 3D 畫面</b><br>請在瀏覽器設定中開啟「硬體加速」，或改用最新版 Chrome／Edge。');
  else showError(`<b>遊戲載入失敗</b><br>${WEB ? '請重新整理網頁再試一次。' : '請確認資料夾完整，並重新執行 <code>start_game.bat</code>。'}<br><small></small>`), ($('error').querySelector('small').textContent = String(e.message || e));
});
