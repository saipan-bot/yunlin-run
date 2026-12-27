// 玩家：駕駛（超跑／警車／小客車／小綿羊）、甩尾、氮氣、步行、體力與視角
import * as THREE from 'three';
import { BOUNDS, BRIDGE, BRIDGES, FLOOD, FREEWAY, bridgeCoord, bridgePoint, deckAt, fwAt, fwPos, heightAt, huweiNorth, huweiSouth, onFreeway, riverDepth, southBank } from './geo.js';
import { walker } from './fallbacks.js';

const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a)), damp = THREE.MathUtils.damp, clamp = THREE.MathUtils.clamp;
/** 玩家的鏡頭偏好，單人與雙人分割共用：視野角、靈敏度、震動、滑鼠轉鏡頭（free 移動轉動、drag 按住拖曳） */
export const VIEW = { fov: 58, sens: 1, shake: 1, mouseLook: 'free' };
export const VIEWS = ['第三人稱', '第一人稱', '高空俯瞰'];

export const BINDS = { f: ['KeyW', 'ArrowUp'], b: ['KeyS', 'ArrowDown'], l: ['KeyA', 'ArrowLeft'], r: ['KeyD', 'ArrowRight'], run: ['ShiftLeft', 'ShiftRight'], brake: ['Space'] };
/** 國道極速 240 km/h（儀表 km/h＝速度×3） */
const VMAX = 80;
export class Player {
  constructor(scene, camera, world, dom) {
    Object.assign(this, { scene, camera, world, dom });
    this.pos = new THREE.Vector3(); this.heading = 0; this.speed = 0; this.steer = 0; this.lean = 0; this.pitch = 0; this.riding = true; this.onBridge = false; this.view = 0; this.yaw = 0; this.orbit = 0.3; this.dist = 8.2; this.idle = 9; this.walkT = 0; this.stepAcc = 0; this.bumpCool = 0; this.keys = new Set(); this.car = null; this.tune = 1; this.nitro = 100; this.nosOn = false; this.nosLock = false; this.drift = 0; this.vh = 0; this.hp = 100; this.armor = 0; this.shake = 0; this.deck = null; this.braking = false; // tune：補給後的馬力倍率
    this.walker = walker(); this.walker.visible = false; scene.add(this.walker);
    this.lamp = new THREE.SpotLight(0xffe7bd, 0, 48, 0.5, 0.55, 1.4); this.lamp.position.set(0, 1.05, 0.75); this.lampT = new THREE.Object3D(); this.lampT.position.set(0, -0.2, 14); scene.add(this.lamp, this.lampT); this.lamp.target = this.lampT;
    this.camPos = new THREE.Vector3(); this.camLook = new THREE.Vector3(); this.snap = true; this.events = {};
    this.binds = BINDS; this.bind();
  }
  /** 轉鏡頭：滑鼠、觸控、手寫筆共用 */
  turn(dx, dy) { if (!dx && !dy) return; this.yaw = wrap(this.yaw - dx * 0.0052 * VIEW.sens); this.orbit = clamp(this.orbit + dy * 0.004 * VIEW.sens, -0.35, 1.25); this.idle = 0; }
  get locked() { return document.pointerLockElement === this.dom; }
  /** 放開滑鼠：忘掉上一個座標，並解除鎖定，游標才能去按選單 */
  release() { this.hover = null; if (this.locked) document.exitPointerLock?.(); }
  bind() {
    const el = this.dom; let drag = null; this.hover = null; this.canLook ??= () => true; const free = (e) => e.pointerType === 'mouse' && VIEW.mouseLook === 'free';
    el.addEventListener('pointerdown', (e) => {
      if (!free(e)) { drag = [e.clientX, e.clientY]; el.setPointerCapture?.(e.pointerId); return; }
      if (e.button || this.locked || !this.canLook()) return; try { el.requestPointerLock?.()?.catch?.(() => {}); } catch { /* 不能鎖定時，移動滑鼠照樣能轉 */ }
    });
    el.addEventListener('pointermove', (e) => {
      if (!free(e)) { if (!drag) return; this.turn(e.clientX - drag[0], e.clientY - drag[1]); drag = [e.clientX, e.clientY]; return; }
      if (!this.canLook()) { this.hover = null; return; } const h = this.hover, lock = this.locked, dx = lock ? e.movementX : h ? e.clientX - h[0] : 0, dy = lock ? e.movementY : h ? e.clientY - h[1] : 0; this.hover = lock ? null : [e.clientX, e.clientY];
      if (Math.abs(dx) > 250 || Math.abs(dy) > 250) return; this.turn(dx, dy); // 濾掉瀏覽器偶發的大跳動
    });
    el.addEventListener('pointerleave', () => (this.hover = null));
    for (const n of ['pointerup', 'pointercancel']) el.addEventListener(n, () => (drag = null));
    el.addEventListener('wheel', (e) => { e.preventDefault(); this.dist = THREE.MathUtils.clamp(this.dist * (1 + Math.sign(e.deltaY) * 0.1), 4, 22); }, { passive: false });
  }
  place(x, z, heading) {
    this.deck = deckAt(x, z, 4); this.onBridge = !!this.deck;
    this.pos.set(x, this.onBridge ? 0.06 : heightAt(x, z), z); this.heading = this.heading0 = this.vh = heading; this.speed = 0; this.drift = 0; this.yaw = 0; this.snap = true; this.sync(0);
  }
  get type() { return this.riding ? this.car.type : null; }
  heal() { this.hp = 100; this.nitro = 100; this.nosLock = false; this.shake = 0; }
  /** 護甲先吸收 7 成，回傳是否倒下 */
  hurt(d) { const a = Math.min(this.armor, d * 0.7); this.armor -= a; this.hp = Math.max(0, this.hp - (d - a)); this.shake = Math.min(1, this.shake + 0.35 + d / 40); return this.hp <= 0; }
  shove(nx, nz, m) { const old = this.pos.clone(); this.pos.x += nx * m; this.pos.z += nz * m; this.constrain(old); }
  enter(v) { if (this.riding && this.car) this.leaveCar(); this.car = v; v.driver = this; v.ai = false; v.used = true; this.riding = true; this.pos.copy(v.pos); this.heading = this.heading0 = this.vh = v.h; this.speed = clamp(v.speed || 0, 0, onFreeway(v.x, v.z) ? 45 : 12); this.deck = this.deckAt(this.pos); this.onBridge = !!this.deck; this.dist = v.T.cam; this.yaw = 0; this.drift = 0; this.sync(0); return v; }
  leaveCar() { const v = this.car; v.driver = null; v.speed = 0; v.brake = 0; v.beams = false; v.body.rotation.set(v.tiltX, 0, (v.T.car ? 0 : 0.1) + v.tiltZ); this.nosOn = false; return v; }
  exit() {
    const v = this.leaveCar(), old = this.pos.clone(), w = v.T.car ? 1.75 : 1.1; this.riding = false; this.speed = 0; this.drift = 0; let best = null; for (const s of [1, -1]) { this.pos.copy(old); this.pos.x += Math.cos(this.heading) * w * s; this.pos.z -= Math.sin(this.heading) * w * s; const hit = this.constrain(old), d = Math.hypot(this.pos.x - old.x, this.pos.z - old.z); if (!best || d > best.d + 0.2) best = { d, p: this.pos.clone() }; if (!hit) break; }
    this.pos.copy(best.p); this.dist = 6; return v;
  }
  deckAt(p) { return p.y > -1 ? deckAt(p.x, p.z, 5) : null; }
  /** 正在西螺大橋上（虎尾鐵橋不算） */
  get redBridge() { return this.onBridge && this.deck === BRIDGE; }
  cycleView() { this.view = (this.view + 1) % 3; this.yaw = 0; this.snap = this.view !== 2; return VIEWS[this.view]; }

  /** 高速時切成小步，避免一格就穿過護欄或前車 */
  update(dt, active) { const n = Math.min(5, Math.ceil((Math.abs(this.speed) * dt) / 1.3) || 1); let m = 0; for (let i = 0; i < n; i++) { this.tick(dt / n, active); m += this.moved; } this.moved = m; }
  tick(dt, active) {
    const k = this.keys, B = this.binds, on = (c) => active && c.some((q) => k.has(q)), f = (on(B.f) ? 1 : 0) - (on(B.b) ? 1 : 0), s = (on(B.l) ? 1 : 0) - (on(B.r) ? 1 : 0), run = on(B.run), brake = on(B.brake);
    this.free = onFreeway(this.pos.x, this.pos.z, 0.5) && this.pos.y > -1 && this.pos.y < 3; this.throttle = f > 0; this.shake = Math.max(0, this.shake - dt * 1.7); const old = this.pos.clone(); this.bumpCool -= dt; this.idle += dt;
    if (this.riding) this.drive(dt, f, s, run, brake); else this.walk(dt, f, s, run);
    const before = this.pos.clone(), hit = this.constrain(old);
    if (hit) { const push = Math.hypot(this.pos.x - before.x, this.pos.z - before.z); if (this.riding && push > 0.01) { this.events.crash?.(hit, this.struck, this.struckCar, this.struckAgent); const into = Math.abs(hit[0] * Math.sin(this.heading) + hit[1] * Math.cos(this.heading)); if (into > 0.45 && Math.abs(this.speed) > 7 && this.bumpCool < 0) { this.events.bump?.(Math.abs(this.speed), this.struck, this.struckCar); this.bumpCool = 0.5; } this.speed *= 1 - Math.min(0.95, into * into * 9 * dt + (into > 0.8 ? 0.12 : 0)); } }
    this.moved = Math.hypot(this.pos.x - old.x, this.pos.z - old.z); this.sync(dt);
  }
  drive(dt, f, s, run, brake) {
    if (this.car.burn != null) f = this.speed > 0.5 ? Math.min(0, f) : 0; const T = this.car.T, v = this.speed; if (T.nos) { this.nosOn = run && f > 0 && !this.nosLock && !this.car.noNos && this.nitro > 0; this.nitro = clamp(this.nitro + (this.nosOn ? -24 : this.tune > 1 ? 15 : 10) * dt, 0, 100); if (this.nitro <= 0) this.nosLock = true; else if (this.nitro > 14) this.nosLock = false; } else this.nosOn = false;
    const boost = T.nos ? this.nosOn : run, max = (this.free ? Math.min(VMAX, (boost ? T.frun : T.fcruise) * this.tune) : (boost ? T.run : T.cruise) * this.tune) * (this.car.slow || 1), a0 = Math.abs(v), slide = T.car && brake && a0 > 7 && (s || Math.abs(this.drift) > 0.12);
    if (slide) this.speed = v - Math.sign(v) * (f > 0 ? 3.2 : 9) * dt; else if (brake) this.speed = v > 0 ? Math.max(0, v - 34 * dt) : Math.min(0, v + 34 * dt);
    else if (f > 0) this.speed = v < 0 ? v + 26 * dt : v < max ? Math.min(max, v + (boost ? T.push : T.acc) * (1 - v / (max * 1.35)) * dt) : damp(v, max, 1.4, dt);
    else if (f < 0) this.speed = v > 0.3 ? v - (T.car ? 28 : 22) * dt : Math.max(T.car ? -9 : -5, v - (T.car ? 12 : 7) * dt);
    else this.speed = Math.abs(v) < 0.15 ? 0 : v - Math.sign(v) * (1.6 + Math.abs(v) * 0.32) * dt;
    this.slide = !!slide; this.burn = T.car && f > 0 && a0 < 9 && boost; this.car.brake = brake || slide || (f < 0 && v > 0.5) ? 1 : f < 0 ? 0.35 : 0; this.car.reverse = f < 0 && v <= 0.3; this.car.beams = true; this.steer = damp(this.steer, s, s ? 7 : 10, dt);
    const a = Math.abs(this.speed), rate = (a / (a + (T.car ? 5 : 3.2))) * T.turn * (1 - Math.min(0.58, a / (T.car ? 62 : 46))) * (slide ? 1.62 : brake && a > 6 ? 1.45 : 1) * (a > 43 ? (43 / a) ** 1.4 : 1); // 高速轉向變鈍、甩尾時車頭轉得更快
    this.heading = wrap(this.heading + this.steer * rate * Math.sign(this.speed || 1) * dt);
    if (T.car) { this.vh = wrap(this.vh + wrap(this.heading - this.vh) * (1 - Math.exp(-dt * (slide ? 1.9 : Math.abs(this.drift) > 0.3 ? 4.2 : 8.5)))); this.drift = a > 3 ? wrap(this.heading - this.vh) : 0; if (a < 3) this.vh = this.heading; if (Math.abs(this.drift) > 1.05) this.vh = wrap(this.heading - Math.sign(this.drift) * 1.05); } else { this.vh = this.heading; this.drift = 0; }
    this.pos.x += Math.sin(this.vh) * this.speed * dt; this.pos.z += Math.cos(this.vh) * this.speed * dt;
    this.lean = damp(this.lean, T.car ? this.steer * Math.min(1, a / 18) * 0.055 : -this.steer * Math.min(1, a / 13) * 0.42, 8, dt); this.dive = damp(this.dive || 0, T.car ? (brake || (f < 0 && v > 1) ? 0.03 : f > 0 && a < max * 0.8 ? -0.022 : 0) : 0, 6, dt);
    if (this.idle > 2.2 && this.speed > 2) this.yaw = damp(this.yaw, 0, 2.6, dt);
  }
  walk(dt, f, s, run) {
    const cam = this.heading0 ?? this.heading; if (this.view === 1) { this.heading = wrap(this.heading + s * 2.2 * dt); }
    const base = this.view === 1 ? this.heading + this.yaw : cam + this.yaw, mv = Math.hypot(f, this.view === 1 ? 0 : s), target = mv ? (run ? 7.6 : 4) : 0; this.speed = damp(this.speed, target, 11, dt);
    if (mv) { const dir = base + Math.atan2(this.view === 1 ? 0 : s, f); this.moveDir = dir; if (this.view !== 1) { this.heading = wrap(this.heading + wrap(dir - this.heading) * Math.min(1, dt * 11)); } }
    if (this.speed > 0.05) { const d = this.moveDir ?? this.heading; this.pos.x += Math.sin(d) * this.speed * dt; this.pos.z += Math.cos(d) * this.speed * dt; this.walkT += this.speed * dt * 2.1; this.stepAcc += this.speed * dt; if (this.stepAcc > 1.5) { this.stepAcc = 0; this.events.step?.(); } }
  }
  /** 橋面、河岸、建物與世界邊界 */
  constrain(old) {
    const p = this.pos, T = this.riding ? this.car.T : null, r = T ? T.r : 0.35, B = (this.onBridge && this.deck) || BRIDGES.find((b) => { const c = bridgeCoord(p.x, p.z, b); return c.s > -3 && c.s < b.length + 3 && Math.abs(c.t) < 8; }) || BRIDGE, L = B.length, side = B.halfWidth + 2.4; let hit = null; this.struck = this.struckCar = this.struckAgent = null;
    const c0 = bridgeCoord(old.x, old.z, B); let c = bridgeCoord(p.x, p.z, B); const lim = B.halfWidth - r;
    const set = (s, t) => { [p.x, p.z] = bridgePoint(s, t, B); c = { s, t }; };
    if (this.onBridge) {
      if (c.s < 0 || c.s > L) this.onBridge = false;
      else if (Math.abs(c.t) > lim) { const sg = Math.sign(c.t); set(c.s, sg * lim); hit = [-B.dir[1] * -sg, B.dir[0] * -sg]; }
    } else if (c.s >= 0 && c.s <= L && Math.abs(c.t) < side) {
      if (c0.s < 0.01 || c0.s > L - 0.01) { if (Math.abs(c.t) < B.halfWidth + 0.8) { this.onBridge = true; this.deck = B; set(c.s, THREE.MathUtils.clamp(c.t, -lim, lim)); } else { set(c0.s < 1 ? -0.05 : L + 0.05, c.t); hit = [-B.dir[0], -B.dir[1]]; } }
      else if (heightAt(p.x, p.z) > -3.8) { set(c.s, Math.sign(c.t || 1) * side); hit = [-B.dir[1] * Math.sign(c.t || 1), B.dir[0] * Math.sign(c.t || 1)]; }
    }
    if (!this.onBridge) {
      if (onFreeway(p.x, p.z, 1.6)) { const f = fwAt(p.x, p.z), e = f.s < 2 ? 1 : f.s > FREEWAY.len - 2 ? -1 : 0; if (e) { [p.x, p.z] = fwPos(e > 0 ? 2 : FREEWAY.len - 2, f.o); hit = [f.tx * e, f.tz * e]; } }
      else if ((p.z < -500 && p.x < 400) || (B === BRIDGE && c.s > L && p.x < 400)) { // 溪州端迴轉廣場
        const [cx, cz] = bridgePoint(L + 24), dx = p.x - cx, dz = p.z - cz, d = Math.hypot(dx, dz), R = 20 - r; if (c.s < L + 0.02 && Math.abs(c.t) >= lim) set(L + 0.05, c.t); if (d > R && !(c.s < L + 10 && Math.abs(c.t) < 5)) { p.x = cx + (dx / d) * R; p.z = cz + (dz / d) * R; hit = [-dx / d, -dz / d]; }
      } else {
        const maxD = FLOOD - 3; if (p.z < 700) { if (southBank(p.x) - p.z > maxD) { p.z = southBank(p.x) - maxD; hit = [0, 1]; } } else if (riverDepth(p.x, p.z) > 30) { const n = huweiNorth(p.x) + 30, q = huweiSouth(p.x) - 30, up = p.z - n < q - p.z; p.z = up ? n : q; hit = [0, up ? -1 : 1]; }
        if (p.x < BOUNDS.minX) { p.x = BOUNDS.minX; hit = [1, 0]; } if (p.x > BOUNDS.maxX) { p.x = BOUNDS.maxX; hit = [-1, 0]; } if (p.z > BOUNDS.maxZ) { p.z = BOUNDS.maxZ; hit = [0, -1]; }
      }
      const low = p.y < -1.5; const skip = low ? (b) => b.h < 0 && !b.under : (b) => b.under; for (const f of T?.heavy ? [T.half, T.half / 2, 0, -T.half / 2, -T.half] : T?.half ? [T.half, -T.half] : [0]) { const q = { x: p.x + Math.sin(this.heading) * f, z: p.z + Math.cos(this.heading) * f, y: p.y }, x = q.x, z = q.z, h = this.world.colliders.resolve(q, r, skip); if (h) { p.x += q.x - x; p.z += q.z - z; hit = h; this.struck = 'wall'; } }
      const tr = this.world.traffic; if (tr) { tr.struck = null; const v = tr.block(p, r); if (v) { hit = v; this.struck = tr.struck; this.struckAgent = tr.hitA; } }
      const fw = this.world.freeway; if (fw && p.x > 330) { let w = null, ag = null; const v = this.along(T, r, (q) => { const n = fw.block(q, r); if (n) { w = fw.struck; ag = fw.hitA; } return n; }); if (v) { hit = v; this.struck = w; this.struckAgent = ag; } }
    }
    const fl = this.world.traffic?.fleet; if (fl) { const px = p.x, pz = p.z; let who = null; const v = this.along(T, r, (q) => { const n = fl.block(q, r, this.riding ? this.car : null); if (n) who = fl.struck; return n; }); if (v) { hit = v;
      if (T?.heavy && !who.T.heavy && !who.ghost && !who.driver && !who.escort) { const mx = p.x - px, mz = p.z - pz, k = 1.1; who.x -= mx * k; who.z -= mz * k; who.place(who.x, who.z, who.h, who.pos.y); p.x = px; p.z = pz; if (who.ai) { who.daze = 2.4; who.speed = 0; if (who.mode === 'block' || who.mode === 'hold') who.mode = 'chase'; } hit = null; if (this.bumpCool < 0 && Math.abs(this.speed) > 6) { this.bumpCool = 0.5; this.events.smash?.(who); } } // 大貨車直接把路障警車撞開
      this.struck = who.ghost || who.driver ? 'rival' : who.ai ? 'police' : 'parked'; this.struckCar = who; this.struckAgent = null; if (this.onBridge) { const b = bridgeCoord(p.x, p.z, B); if (Math.abs(b.t) > lim) set(b.s, Math.sign(b.t) * lim); } } }
    if (!this.onBridge) this.deck = null; return hit;
  }
  /** 長車身逐點檢查碰撞（fn 會直接推動傳入的點） */
  along(T, r, fn) { const p = this.pos; let hit = null; for (const f of T?.heavy ? [T.half - 0.2, T.half / 2, 0, -T.half / 2, 0.2 - T.half] : [0]) { const q = { x: p.x + Math.sin(this.heading) * f, y: p.y, z: p.z + Math.cos(this.heading) * f }, x = q.x, z = q.z, v = fn(q); if (v) { p.x += q.x - x; p.z += q.z - z; hit = v; } } return hit; }
  sync(dt) {
    const p = this.pos, ty = this.onBridge ? 0.08 : heightAt(p.x, p.z, p.y) + (p.y > -0.5 ? 0.05 : 0.02); p.y = dt ? damp(p.y, ty, 16, dt) : ty;
    if (this.riding) {
      const c = this.car, sl = this.onBridge ? 0 : (heightAt(p.x - Math.sin(this.heading), p.z - Math.cos(this.heading), p.y) - heightAt(p.x + Math.sin(this.heading), p.z + Math.cos(this.heading), p.y)) / 2; this.pitch = dt ? damp(this.pitch, Math.atan(sl), 9, dt) : 0; c.place(p.x, p.z, this.heading, p.y); c.speed = this.speed; c.body.rotation.set(this.pitch + (this.dive || 0) + c.tiltX, 0, this.lean + c.tiltZ); c.roll(this.speed * dt, this.steer * 0.42 - this.drift * 0.5);
    } else {
      const w = this.walker; w.position.copy(p); w.rotation.y = this.heading; const a = Math.sin(this.walkT) * Math.min(1, this.speed / 3) * 0.65, [l1, l2, a1, a2] = w.userData.limbs; l1.rotation.x = a; l2.rotation.x = -a; a1.rotation.x = -a * 0.8; a2.rotation.x = a * 0.8; w.position.y += Math.abs(Math.cos(this.walkT)) * 0.035 * Math.min(1, this.speed / 3);
    }
    const fp = this.view === 1; this.walker.visible = !this.riding && !fp; if (this.riding) { const T = this.car.T, s = Math.sin(this.heading), c = Math.cos(this.heading), z = T.car ? T.len / 2 : 0.75; this.lamp.position.set(p.x + s * z, p.y + (T.car ? 0.8 : 1.05), p.z + c * z); this.lampT.position.set(p.x + s * 16, p.y - 0.2, p.z + c * 16); }
  }
  updateCamera(dt) {
    const p = this.pos, cam = this.camera, T = this.riding ? this.car.T : null, h = this.riding ? wrap(this.heading - this.drift * 0.55) : (this.heading0 ??= this.heading); if (this.riding) this.heading0 = this.heading; else if (this.idle > 2.5 && this.speed > 1 && this.view === 0) this.heading0 = wrap(this.heading0 + wrap(this.heading - this.heading0 - this.yaw) * Math.min(1, dt * 0.7));
    const pos = new THREE.Vector3(), look = new THREE.Vector3(); let fov = VIEW.fov;
    if (this.view === 1) { const a = this.heading + this.yaw, [eye, fw] = T ? T.eye : [1.6, 0.12]; pos.set(p.x + Math.sin(this.heading) * fw, p.y + eye, p.z + Math.cos(this.heading) * fw); const el = -(this.orbit - 0.3) * 0.9; look.set(pos.x + Math.sin(a) * Math.cos(el) * 10, pos.y + Math.sin(el) * 10, pos.z + Math.cos(a) * Math.cos(el) * 10); fov = VIEW.fov + 14; this.snap = true; }
    else if (this.view === 2) { const a = h + this.yaw, D = 52 + this.dist * 3.6; pos.set(p.x - Math.sin(a) * D * 0.52, p.y + D, p.z - Math.cos(a) * D * 0.52); look.set(p.x + Math.sin(a) * 9, p.y, p.z + Math.cos(a) * 9); fov = VIEW.fov - 8; }
    else {
      const a = h + this.yaw, el = this.orbit, D = this.dist * (1 + Math.min(0.22, Math.abs(this.speed) / 120)), ty = p.y + (this.riding ? 1.5 : 1.45); look.set(p.x + Math.sin(a) * 1.6, ty, p.z + Math.cos(a) * 1.6);
      let d = D; const ux = -Math.sin(a) * Math.cos(el), uz = -Math.cos(a) * Math.cos(el), uy = Math.sin(el); // 避免鏡頭穿牆
      for (let q = 1.2; q <= D; q += 0.6) if (this.world.colliders.inside(p.x + ux * q, p.z + uz * q, ty + uy * q, 0.35)) { d = Math.max(1.6, q - 0.7); break; }
      this.camD = d < (this.camD ?? D) || this.snap ? d : damp(this.camD, d, 3, dt); d = this.camD; pos.set(p.x + ux * d, ty + uy * d, p.z + uz * d);
      const floor = this.onBridge ? 0.4 : heightAt(pos.x, pos.z, p.y) + 0.45; if (pos.y < floor) pos.y = floor; fov = VIEW.fov + Math.min(9, Math.max(0, Math.abs(this.speed) - 8) * 0.38) + Math.min(13, Math.max(0, Math.abs(this.speed) - 42) * 0.36) + (this.nosOn ? 7 : 0);
    }
    if (this.snap) { this.camPos.copy(pos); this.camLook.copy(look); this.snap = false; } else { const k = 1 - Math.exp(-dt * (this.view === 2 ? 5 : 11)), q = 1 - Math.exp(-dt * 15); this.camPos.lerp(pos, k); this.camLook.lerp(look, q); }
    cam.position.copy(this.camPos); if (this.shake * VIEW.shake > 0.01) { const q = this.shake * this.shake * 0.55 * VIEW.shake; cam.position.x += (Math.random() - 0.5) * q; cam.position.y += (Math.random() - 0.5) * q; cam.position.z += (Math.random() - 0.5) * q; } cam.lookAt(this.camLook); if (Math.abs(cam.fov - fov) > 0.05) { cam.fov = dt ? damp(cam.fov, fov, 5, dt) : fov; cam.updateProjectionMatrix(); }
  }
}
