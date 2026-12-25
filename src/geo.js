// 西螺 × 虎尾真實地圖資料：道路、河岸、地形高度、最近道路查詢與路徑規劃
export const WORLD_SCALE = 0.5;
export const BOUNDS = { minX: -440, maxX: 920, minZ: -640, maxZ: 1310 };
/** 國道一號（中山高速公路）：中心線與設施位置來自 data/freeway1_real.json（OpenStreetMap 真實 S 彎），s 由北往南、o 東正西負 */
export const FREEWAY = { name: '國道一號', p: [], len: 0, half: 13, south: [-9.5, -6, -2.5], north: [9.5, 6, 2.5], etc: [], turns: [], bridges: [], real: null };
export const DECK_H = 5.4, ICS = [];
const FG = new Map(), FC = 32, FR = 104, OPEN = 26;
function setFreeway(real) {
  const c = real.centerline, P = FREEWAY.p, q = (i) => c[Math.max(0, Math.min(c.length - 1, i))]; let last = null, acc = 0;
  for (let i = 0; i < c.length - 1; i++) { // 過每一個實測點的平滑曲線
    const a = q(i - 1), b = q(i), d = q(i + 1), e = q(i + 2), n = Math.max(2, Math.round(Math.hypot(d[0] - b[0], d[1] - b[1]) / 6));
    for (let k = i ? 1 : 0; k <= n; k++) {
      const t = k / n, f = (j) => 0.5 * (2 * b[j] + (d[j] - a[j]) * t + (2 * a[j] - 5 * b[j] + 4 * d[j] - e[j]) * t * t + (3 * b[j] - a[j] - 3 * d[j] + e[j]) * t * t * t), x = f(0), z = f(1);
      if (last) acc += Math.hypot(x - last[0], z - last[1]); last = [x, z]; P.push({ x, z, s: acc });
    }
  }
  P.forEach((p, i) => { const a = P[Math.max(0, i - 1)], b = P[Math.min(P.length - 1, i + 1)], l = Math.hypot(b.x - a.x, b.z - a.z); p.tx = (b.x - a.x) / l; p.tz = (b.z - a.z) / l; });
  P.forEach((p, i) => { if (i === P.length - 1) return; const b = P[i + 1]; for (let x = Math.floor((Math.min(p.x, b.x) - FR) / FC); x <= Math.floor((Math.max(p.x, b.x) + FR) / FC); x++) for (let z = Math.floor((Math.min(p.z, b.z) - FR) / FC); z <= Math.floor((Math.max(p.z, b.z) + FR) / FC); z++) { const k = x * 4096 + z; if (!FG.has(k)) FG.set(k, []); FG.get(k).push(i); } });
  FREEWAY.len = acc; FREEWAY.real = real; const at = (p) => fwAt(p[0], p[1]).s, O = real.pois;
  FREEWAY.etc = [at(O.etc_north.pos), at(O.etc_south.pos)]; FREEWAY.bridges = [['中沙大橋', O.zhongsha_bridge], ['虎尾溪橋', O.huwei_creek_bridge]].map(([n, b]) => [n, fwZ(b.zStart), fwZ(b.zEnd)]);
  FREEWAY.sa = at(O.xiluo_service_area.center); FREEWAY.plaza = { n: fwAt(...O.xiluo_service_area.northbound_plaza), s: fwAt(...O.xiluo_service_area.southbound_plaza) };
  // W／E：匝道端點離中心線多遠；k：跨越橋斜交角度；a／b：北側與南側匝道長度
  ICS.push({ id: 'ic230', name: '西螺交流道', km: '230K', s: at(O.xiluo_interchange.pos), W: 43, E: 52, k: -0.473, a: 80, b: 92 }, { id: 'ic235', name: '虎尾交流道', km: '235K', s: at(O.huwei_interchange.pos), W: 60, E: 58, k: 0.4, a: 92, b: 92 });
}
/** 世界座標 → 國道座標 {s, o, tx, tz}；離國道超過 100 公尺回 null */
export function fwAt(x, z) {
  if (x < 330) return null; const l = FG.get(Math.floor(x / FC) * 4096 + Math.floor(z / FC)); if (!l) return null; const P = FREEWAY.p; let best = 1e9, bi = -1, bt = 0;
  for (const i of l) { const a = P[i], b = P[i + 1], dx = b.x - a.x, dz = b.z - a.z, L = b.s - a.s; let t = ((x - a.x) * dx + (z - a.z) * dz) / (L * L); if ((t < 0 && i) || (t > 1 && i < P.length - 2)) t = t < 0 ? 0 : 1; const d = (x - a.x - dx * t) ** 2 + (z - a.z - dz * t) ** 2; if (d < best) { best = d; bi = i; bt = t; } }
  const a = P[bi], b = P[bi + 1], u = Math.max(0, Math.min(1, bt)); let tx = a.tx + (b.tx - a.tx) * u, tz = a.tz + (b.tz - a.tz) * u; const n = Math.hypot(tx, tz); tx /= n; tz /= n;
  const cx = a.x + (b.x - a.x) * bt, cz = a.z + (b.z - a.z) * bt, o = (x - cx) * tz - (z - cz) * tx; return { s: a.s + (b.s - a.s) * bt, o: Math.sign(o) * Math.sqrt(best), tx, tz };
}
const fwIdx = (s) => { const P = FREEWAY.p; let a = 0, b = P.length - 2; while (a < b) { const m = (a + b + 1) >> 1; if (P[m].s <= s) a = m; else b = m - 1; } return a; };
/** 國道座標 → [x, z, 南下方向的車頭角度] */
export function fwPos(s, o = 0) {
  const P = FREEWAY.p, i = fwIdx(s), a = P[i], b = P[i + 1], t = (s - a.s) / (b.s - a.s), u = Math.max(0, Math.min(1, t)); let tx = a.tx + (b.tx - a.tx) * u, tz = a.tz + (b.tz - a.tz) * u; const n = Math.hypot(tx, tz); tx /= n; tz /= n;
  return [a.x + (b.x - a.x) * t + tz * o, a.z + (b.z - a.z) * t - tx * o, Math.atan2(tx, tz)];
}
/** 國道走到緯度 z 時的里程 */
export const fwZ = (z) => { const P = FREEWAY.p; for (let i = 0; i < P.length - 1; i++) if (P[i + 1].z >= z) return P[i].s + (P[i + 1].s - P[i].s) * ((z - P[i].z) / (P[i + 1].z - P[i].z)); return FREEWAY.len; };
export const onFreeway = (x, z, pad = 0) => { const f = fwAt(x, z); return !!f && Math.abs(f.o) < 13.4 + pad && f.s > -6 && f.s < FREEWAY.len + 6; };
/** 兩端的中央分隔帶開口，讓車子迴轉 */
export const fwOpen = (s) => s < OPEN || s > FREEWAY.len - OPEN || FREEWAY.turns.some((t) => Math.abs(s - t) < TURN);
/** 227K 與 236K 的中央緊急迴轉道（半寬 22 公尺） */
export const TURN = 22;
/** 跨越橋座標：t 離橋中心線的橫向距離，h 引道高度 */
export function overAt(f, o) { const t = (f.s - o.s - o.k * f.o) / Math.hypot(1, o.k), a = Math.abs(f.o), w = f.o < 0 ? o.W : o.E, u = Math.max(0, Math.min(1, (w - 1 - a) / (w - 18))); return { t, h: a > w ? 0 : DECK_H * u * u * (3 - 2 * u) }; }
/** 國道橋面、跨越橋與引道的高度；不在上面就回 null（y：目前高度，用來分辨橋上或橋下） */
export function deckY(x, z, y = 0) {
  const f = fwAt(x, z); if (!f) return null; const a = Math.abs(f.o);
  if (a < 62) for (const o of ICS) { const c = overAt(f, o); if (Math.abs(c.t) < 5.4 && (a >= 14.5 || y > 3)) return c.h; }
  return a < 13.4 && f.s > -6 && f.s < FREEWAY.len + 6 ? 0 : null;
}
/** 國道用地：主線、匝道圈與服務區（種樹、農田與街屋都要避開） */
export function freewayLand(x, z, pad = 0) {
  const f = fwAt(x, z); if (!f) return false; const a = Math.abs(f.o); if (a < 17 + pad) return true;
  if (Math.abs(f.s - FREEWAY.sa) < 96 + pad && a < 14 + pad + 62 * Math.min(1, Math.max(0, 1.7 - Math.abs(f.s - FREEWAY.sa) / 58))) return true;
  return ICS.some((o) => { const d = f.s - o.s, L = d < 0 ? o.a : o.b, w = f.o < 0 ? o.W : o.E, m = o.k * f.o; return d > -o.a - pad && d < o.b + pad && a < 14 + pad + (w - 6) * (1 - Math.max(0, Math.abs(d - m) - 8) / Math.max(20, L - Math.abs(m))); });
}
export const HUWEI_OFFSET = [-30, 760]; // 虎尾路網（×0.5）併入世界座標的位移
/** 雙城分界：西螺鎮 → 縣道 145 線 → 虎尾鎮 */
export const NORTH_END = 345, SOUTH_START = 530;

export const BRIDGE = { spans: 17, spanLen: 24, halfWidth: 3.9, start: [0, 0], dir: [0, -1], length: 17 * 24, plaza: 44, name: '西螺大橋', model: 'xiluo_bridge_span.glb' };
/** 虎尾鐵橋：5 跨鋼桁架，橋面 Y=0 可行駛 */
export const IRON = { spans: 5, spanLen: 28, halfWidth: 3.2, start: [118.8, 1096], dir: [0.1377, 0.9905], length: 140, plaza: 0, name: '虎尾鐵橋', model: 'huwei_iron_bridge.glb' };
export const BRIDGES = [BRIDGE, IRON];

const HALF_WIDTH = { primary: 5, secondary: 4.4, tertiary: 3.6, unclassified: 3.8, residential: 3.4, service: 1.7 };

// ---- 濁水溪南北岸線（堤頂）----
const SOUTH_BANK = [[-900, -470], [-600, -355], [-420, -282], [-300, -233], [-210, -197], [-180, -190], [-150, -206], [-110, -207], [-60, -201], [20, -192], [120, -182], [230, -172], [420, -160], [900, -140]];
const NORTH_BANK = [[-900, -640], [-420, -590], [-200, -574], [-60, -570], [200, -582], [500, -575], [900, -560]];
const lerpLine = (line, x) => {
  if (x <= line[0][0]) return line[0][1];
  for (let i = 1; i < line.length; i++) {
    if (x <= line[i][0]) {
      const [x0, z0] = line[i - 1], [x1, z1] = line[i];
      return z0 + ((x - x0) / (x1 - x0)) * (z1 - z0);
    }
  }
  return line[line.length - 1][1];
};
export const southBank = (x) => lerpLine(SOUTH_BANK, x);
export const northBank = (x) => lerpLine(NORTH_BANK, x);
// ---- 虎尾溪南北岸線（堤頂）----
const HUWEI_N = [[-900, 1340], [-300, 1300], [-180, 1246], [-130, 1190], [-60, 1156], [0, 1142], [60, 1116], [119, 1097], [200, 1084], [400, 1064], [900, 1040]];
const HUWEI_S = [[-900, 1480], [-300, 1440], [-180, 1384], [-130, 1330], [-60, 1296], [0, 1274], [60, 1252], [138, 1234], [200, 1220], [400, 1194], [900, 1160]];
export const huweiNorth = (x) => lerpLine(HUWEI_N, x);
export const huweiSouth = (x) => lerpLine(HUWEI_S, x);
export const SLOPE = 14, FLOOD = 58, FLOOD_Y = -5, WATER_Y = -5.75, BED_Y = -8;

/** 離岸距離 d（>0 代表往河心）→ 高度 */
export function profile(d) {
  if (d <= 0) return 0;
  if (d < SLOPE) return FLOOD_Y * (d / SLOPE);
  if (d < FLOOD) return FLOOD_Y;
  if (d < FLOOD + 22) return FLOOD_Y + (BED_Y - FLOOD_Y) * ((d - FLOOD) / 22);
  return BED_Y;
}
/** 虎尾溪比較窄：坡、灘地、深槽都縮一號 */
function creek(d) {
  if (d <= 0) return 0;
  if (d < 13) return FLOOD_Y * (d / 13);
  if (d < 32) return FLOOD_Y;
  if (d < 46) return FLOOD_Y + (BED_Y - FLOOD_Y) * ((d - 32) / 14);
  return BED_Y;
}
export function heightAt(x, z, y) {
  if (x > 330) { const h = deckY(x, z, y); if (h !== null) return h; }
  if (z > 700) return creek(Math.min(z - huweiNorth(x), huweiSouth(x) - z));
  const s = southBank(x) - z, n = z - northBank(x);
  return s < n ? profile(s) : profile(n);
}
/** 走進河裡多深（>0 在堤頂內側，數字越大越靠河心） */
export const riverDepth = (x, z) => (onFreeway(x, z) ? -50 : z > 700 ? Math.min(z - huweiNorth(x), huweiSouth(x) - z) : Math.min(southBank(x) - z, z - northBank(x)));

/** 街區北緣（大橋路／水源路）：以北只有公園與農田，不蓋街屋 */
const TOWN_EDGE = [[-900, -170], [-430, -162], [-279, -158], [-187, -143], [-66, -114], [-4, -86], [71, -40], [164, 14], [282, 80], [420, 140], [900, 300]];
export const townEdge = (x) => lerpLine(TOWN_EDGE, x);

/** 橋樑座標：s 沿橋、t 橫向（右為正） */
export function bridgeCoord(x, z, b = BRIDGE) {
  const dx = x - b.start[0], dz = z - b.start[1], [ux, uz] = b.dir;
  return { s: dx * ux + dz * uz, t: -dx * uz + dz * ux };
}
export function bridgePoint(s, t = 0, b = BRIDGE) {
  const [ux, uz] = b.dir;
  return [b.start[0] + ux * s - uz * t, b.start[1] + uz * s + ux * t];
}
/** 站在哪座橋的橋面上（沒有就回 null） */
export function deckAt(x, z, side = 4.4) {
  for (const b of BRIDGES) { const c = bridgeCoord(x, z, b); if (c.s > -1 && c.s < b.length + 1 && Math.abs(c.t) < side) return b; }
  return null;
}

/** 虎尾農博生態公園：學府路把它分成北側生態池與南側草坪（不蓋房子、不種田） */
export const PARK = { x0: -165, x1: 65, z0: 410, z1: 495, pond: [-62, 425, 27, 9.5] };
export const inPark = (x, z, m = 0) => x > PARK.x0 - m && x < PARK.x1 + m && z > PARK.z0 - m && z < PARK.z1 + m;
/** 現在在哪一區（右下角區域字卡、地圖與廣播共用） */
export const ZONES = {
  xiluo: ['XILUO', '西螺鎮'], bridge: ['XILUO BRIDGE', '西螺大橋'], road: ['COUNTY RD 145', '縣道145'],
  freeway: ['FREEWAY 1', '國道一號'], rd145b: ['COUNTY RD 145B', '斗六聯絡道'], service: ['XILUO SERVICE AREA', '西螺服務區'],
  huwei: ['HUWEI', '虎尾鎮'], iron: ['HUWEI IRON BRIDGE', '虎尾鐵橋'], hsr: ['THSR YUNLIN', '高鐵雲林站'], sugar: ['HUWEI SUGAR FACTORY', '虎尾糖廠'],
  wucuo: ['XILUO WUCUO', '西螺吳厝'], park: ['HUWEI ECO PARK', '虎尾農博生態公園'], hsrtown: ['HUWEI HSR DISTRICT', '虎尾高鐵特區'],
};
export function zoneAt(x, z) {
  const b = deckAt(x, z, 5); if (b === BRIDGE) return 'bridge'; if (b === IRON) return 'iron';
  const f = fwAt(x, z); if (f) { if (Math.abs(f.s - FREEWAY.sa) < 66 && Math.abs(f.o) > 20 && Math.abs(f.o) < 80) return 'service'; if (freewayLand(x, z, 1)) return 'freeway'; }
  if (Math.hypot(x + 330, z - 470) < 66) return 'hsr';
  if (Math.hypot(x - 105, z - 1010) < 52) return 'sugar';
  if (x > -300 && Math.abs(z - 475) < 9) return 'rd145b';
  if (inPark(x, z)) return 'park'; if (z > 446 && z < SOUTH_START && x < -190 && x > -345) return 'hsrtown'; if (z > 377 && z < 440 && x > -345 && x < 225) return 'wucuo';
  return z < NORTH_END + 25 ? 'xiluo' : z < SOUTH_START ? 'road' : 'huwei';
}

/** 糖廠五分車舊鐵道（現在的自行車道） */
export const RAIL = [[-376.1, 673.4], [-323.2, 705.5], [-289.6, 725.1], [-248.9, 745.3], [-186, 773.2], [-126, 792.3], [-62.4, 814.2], [-7.5, 834.2], [8, 841], [20, 850], [31, 872], [51, 918], [80, 983], [97, 1015.5], [112, 1046]];

const CLS = { p: 'primary', s: 'secondary', t: 'tertiary', u: 'unclassified', r: 'residential', v: 'service' };
/** 讀入合併好的雙城路網（西螺＋虎尾 OSM 真實道路，單位 0.1 公尺、差值編碼） */
export async function loadMap(url = 'data/yunlin_map.json') {
  let res;
  for (let i = 0; ; i++) { // 本機伺服器偶爾會漏接連線，重試幾次再放棄
    try { res = await fetch(url); break; } catch (e) { if (i >= 3) throw e; await new Promise((r) => setTimeout(r, 300 * (i + 1))); }
  }
  if (!res.ok) throw new Error(`地圖資料讀取失敗（HTTP ${res.status}）`);
  const raw = await res.json(), roads = [];
  for (const [ni, c, br, d] of raw.roads) {
    const name = raw.names[ni], cls = CLS[c] || 'residential';
    let pts = [], x = 0, z = 0;
    for (let i = 0; i < d.length; i += 2) { x += d[i]; z += d[i + 1]; pts.push([x / 10, z / 10]); }
    if (br) {
      const b = name === IRON.name ? IRON : BRIDGE;
      if (b === BRIDGE && pts[0][1] < pts[pts.length - 1][1]) pts.reverse(); // 南 → 北
      const [a, e] = pts, len = Math.hypot(e[0] - a[0], e[1] - a[1]);
      b.start = a; b.dir = [(e[0] - a[0]) / len, (e[1] - a[1]) / len];
      if (b === BRIDGE) pts = [a, bridgePoint(b.length), bridgePoint(b.length + b.plaza - 14)];
    }
    const south = pts.reduce((s, p) => s + p[1], 0) / pts.length > (NORTH_END + SOUTH_START) / 2;
    roads.push({
      name, cls, bridge: !!br, pts, city: south ? 1 : 0,
      hw: HALF_WIDTH[cls] || 3, decorative: cls === 'primary', // 溪洲大橋快速道路：只畫在地圖上
      highway: /縣道145|高鐵大道/.test(name), village: /吳厝/.test(name) || undefined, oldStreet: !south && name === '延平路' && pts.some((p) => p[0] > 0),
    });
  }
  let real = raw.freeway; if (!real) { res = await fetch('data/freeway1_real.json'); if (!res.ok) throw new Error(`國道座標讀取失敗（HTTP ${res.status}）`); real = await res.json(); }
  setFreeway(real); freewayRoads(roads, real);
  return new TownMap(roads);
}

/** 把國道主線、匝道、跨越橋與服務區通道接進路網（oneway：單行；導航與地圖共用） */
/** 兩條折線的交會處都插入同一個點，變成路口 */
function crossRoads(roads, r) {
  for (const q of roads) { if (q === r || q.decorative || q.bridge || q.freeway) continue;
    for (let i = 0; i < r.pts.length - 1; i++) for (let j = 0; j < q.pts.length - 1; j++) {
      const a = r.pts[i], b = r.pts[i + 1], c = q.pts[j], d = q.pts[j + 1], ux = b[0] - a[0], uz = b[1] - a[1], vx = d[0] - c[0], vz = d[1] - c[1], k = ux * vz - uz * vx; if (Math.abs(k) < 1e-6) continue;
      const t = ((c[0] - a[0]) * vz - (c[1] - a[1]) * vx) / k, u = ((c[0] - a[0]) * uz - (c[1] - a[1]) * ux) / k; if (t < -1e-6 || t > 1 + 1e-6 || u < 0 || u > 1) continue;
      const p = [a[0] + ux * t, a[1] + uz * t], near = (e) => Math.hypot(e[0] - p[0], e[1] - p[1]) < 0.6, e = near(c) ? c : near(d) ? d : null, m = e || p; if (!e) q.pts.splice(j + 1, 0, m);
      if (near(a)) r.pts[i] = m; else if (near(b)) r.pts[i + 1] = m; else r.pts.splice(i + 1, 0, m); if (!e) j++; if (!near(a)) break;
    } }
}
/** 把道路東端（沒有接到任何路的那一頭）沿原方向延伸到 to，共用同一個路口點 */
function tieTo(roads, name, to) {
  const ends = roads.filter((r) => r.name === name).flatMap((r) => [[r, 0], [r, r.pts.length - 1]]).filter(([r, i]) => !roads.some((q) => q !== r && q.pts.some((p) => Math.hypot(p[0] - r.pts[i][0], p[1] - r.pts[i][1]) < 0.1)));
  if (!ends.length) return; const [r, i] = ends.reduce((a, b) => (b[0].pts[b[1]][0] > a[0].pts[a[1]][0] ? b : a)), e = r.pts[i], f = r.pts[i ? i - 1 : 1], L = Math.hypot(e[0] - f[0], e[1] - f[1]) || 1; let best = null;
  for (let j = 0; j < to.pts.length - 1; j++) for (let k = 0; k <= 8; k++) { const a = to.pts[j], b = to.pts[j + 1], p = [a[0] + ((b[0] - a[0]) * k) / 8, a[1] + ((b[1] - a[1]) * k) / 8], dx = p[0] - e[0], dz = p[1] - e[1], along = (dx * (e[0] - f[0]) + dz * (e[1] - f[1])) / L, off = Math.abs(dx * (e[1] - f[1]) - dz * (e[0] - f[0])) / L; if (along < 0) continue; const w = along + off * 2.5; if (!best || w < best.w) best = { w, p, j, k }; }
  if (!best || best.w > 160) return; let p = best.p; if (best.k === 0) p = to.pts[best.j]; else if (best.k === 8) p = to.pts[best.j + 1]; else to.pts.splice(best.j + 1, 0, p);
  if (i) r.pts.push(p); else r.pts.unshift(p);
}
const curve = (p, n = 3) => { const out = [], q = (i) => p[Math.max(0, Math.min(p.length - 1, i))]; for (let i = 0; i < p.length - 1; i++) for (let k = 0; k < n; k++) { const t = k / n, a = q(i - 1), b = q(i), d = q(i + 1), e = q(i + 2); out.push([0, 1].map((j) => 0.5 * (2 * b[j] + (d[j] - a[j]) * t + (2 * a[j] - 5 * b[j] + 4 * d[j] - e[j]) * t * t + (3 * b[j] - a[j] - 3 * d[j] + e[j]) * t * t * t))); } out.push(p[p.length - 1]); return out; };
function freewayRoads(roads, real) {
  const at = (s, o) => fwPos(s, o).slice(0, 2), add = (name, pts, o = {}) => { const r = { name, cls: 'secondary', bridge: false, pts, city: pts[0][1] > 437 ? 1 : 0, hw: 2.7, decorative: false, freeway: true, oneway: true, ...o }; roads.push(r); return r; };
  const S = [12, FREEWAY.len - 12], N = [12, FREEWAY.len - 12], [A, B] = ICS;
  for (const o of ICS) {
    o.w = at(o.s - o.k * o.W, -o.W); o.e = at(o.s + o.k * o.E, o.E);
    const ramp = (side, s1) => { const w = side < 0 ? o.W : o.E, s2 = o.s + o.k * side * w; return curve([[0, 6], [0.09, 9.5], [0.3, 9.5 + 0.36 * (w - 9.5)], [0.55, 9.5 + 0.68 * (w - 9.5)], [0.8, 9.5 + 0.91 * (w - 9.5)], [1, w]].map(([u, q]) => at(s1 + (s2 - s1) * u, side * q))); };
    add(`${o.name} 南下出口`, ramp(-1, o.s - o.a)); add(`${o.name} 南下入口`, ramp(-1, o.s + o.b).reverse()); add(`${o.name} 北上出口`, ramp(1, o.s + o.b)); add(`${o.name} 北上入口`, ramp(1, o.s - o.a).reverse());
    add(`${o.name}跨越橋`, [-o.W, -o.W * 0.6, -15, 0, 15, o.E * 0.6, o.E].map((q) => at(o.s + o.k * q, q)), { oneway: false, hw: 4, over: true }); S.push(o.s - o.a, o.s + o.b); N.push(o.s - o.a, o.s + o.b);
  }
  const sa = FREEWAY.sa; // 西螺服務區：北上（東側）、南下（西側）兩個廣場
  add('西螺服務區 南下', curve([[-90, 6], [-82, 9.5], [-58, 19], [-33, 27], [-8, 30], [26, 30], [52, 28], [68, 19], [80, 9.5], [88, 6]].map(([d, o]) => at(sa + d, -o))), { lot: true }); add('西螺服務區 北上', curve([[88, 6], [80, 9.5], [60, 19], [36, 27], [10, 30], [-26, 30], [-54, 28], [-72, 19], [-86, 9.5], [-94, 6]].map(([d, o]) => at(sa + d, o))), { lot: true });
  S.push(sa - 90, sa + 88); N.push(sa + 88, sa - 94);
  S.sort((a, b) => a - b); N.sort((a, b) => b - a);
  const line = (l, o) => { const out = []; for (let i = 0; i < l.length; i++) { out.push(at(l[i], o)); if (i < l.length - 1) { const n = Math.ceil(Math.abs(l[i + 1] - l[i]) / 14); for (let k = 1; k < n; k++) out.push(at(l[i] + ((l[i + 1] - l[i]) * k) / n, o)); } } return out; };
  add('國道一號', line(S, -6), { hw: 6.4, main: true }); add('國道一號', line(N, 6), { hw: 6.4, main: true });
  const E = FREEWAY.len - 12; add('國道一號', [at(E, -6), at(E + 5, 0), at(E, 6)], { main: true }); add('國道一號', [at(12, 6), at(7, 0), at(12, -6)], { main: true });
  // 真實聯絡道：興農東路（台1線）、縣道145乙線、虎尾圓環聯絡道
  const C = real.connectors, xn = roads.find((r) => r.name === '興農東路' && r.pts.some((p) => p[0] > 460)); if (xn) { if (xn.pts[0][0] > xn.pts[xn.pts.length - 1][0]) xn.pts.reverse(); xn.pts = xn.pts.filter((p) => p[0] < 540); xn.pts.push(A.w); }
  const rd = (name, pts, o) => { const r = { name, cls: 'secondary', bridge: false, pts, city: 1, hw: 4, decorative: false, highway: true, ...o }; roads.push(r); crossRoads(roads, r); return r; };
  const b = C.county_145b.pts.slice(0, -1), h = C.huwei_east_link.pts.slice(0, -1);
  const rb = rd('縣道145乙線', [[b[0][0] - 1, b[0][1]], ...b.slice(1), [385, 479], [420, 489], B.w], { rd145b: true }); const cut = rb.pts.findIndex((p) => Math.abs(p[0] + 315.1) < 1.6); if (cut > 0) rb.pts.splice(0, cut);
  const rh = rd('虎尾交流道聯絡道', [...curve([[153, 657.4], ...h.slice(1), B.w], 2)], { hw: 3.4 }), c2 = rh.pts.findIndex((p) => p[0] > 157); if (c2 > 0) rh.pts.splice(0, c2);
  for (const n of ['永興路（虎尾北環路）', '東興路', '民族路']) tieTo(roads, n, rh); // 虎尾北側三條東西向道路的東端接上交流道聯絡道
}

export class TownMap {
  constructor(roads) {
    this.roads = roads;
    this.cell = 24; this.grid = new Map();
    this.nodes = new Map(); // key → {x,z,edges:[{to,len,road}]}
    this.segs = [];
    const key = (p) => p[0].toFixed(2) + ',' + p[1].toFixed(2);
    for (const road of roads) {
      if (road.decorative) continue;
      for (let i = 0; i < road.pts.length - 1; i++) {
        const a = road.pts[i], b = road.pts[i + 1], len = Math.hypot(b[0] - a[0], b[1] - a[1]);
        if (len < 0.01) continue;
        const ka = key(a), kb = key(b), seg = { road, a, b, len, ka, kb };
        this.segs.push(seg);
        for (const [k, p] of [[ka, a], [kb, b]]) if (!this.nodes.has(k)) this.nodes.set(k, { k, x: p[0], z: p[1], edges: [] });
        this.nodes.get(ka).edges.push({ to: kb, len, road });
        if (!road.oneway) this.nodes.get(kb).edges.push({ to: ka, len, road });
        const n = Math.ceil(len / (this.cell * 0.5)), seen = new Set();
        for (let j = 0; j <= n; j++) {
          const x = a[0] + ((b[0] - a[0]) * j) / n, z = a[1] + ((b[1] - a[1]) * j) / n;
          const c = Math.floor(x / this.cell) + ':' + Math.floor(z / this.cell);
          if (seen.has(c)) continue; seen.add(c);
          if (!this.grid.has(c)) this.grid.set(c, []);
          this.grid.get(c).push(seg);
        }
      }
    }
    this.junctions = [...this.nodes.values()].filter((n) => n.edges.length >= 3 && !n.edges.some((e) => e.road.freeway));
  }

  static project(seg, x, z) {
    const { a, b, len } = seg, ux = (b[0] - a[0]) / len, uz = (b[1] - a[1]) / len;
    const t = Math.max(0, Math.min(len, (x - a[0]) * ux + (z - a[1]) * uz));
    const px = a[0] + ux * t, pz = a[1] + uz * t;
    return { seg, t, x: px, z: pz, ux, uz, dist: Math.hypot(x - px, z - pz) };
  }

  segsNear(x, z, r) {
    const out = new Set(), c = this.cell;
    for (let i = Math.floor((x - r) / c); i <= Math.floor((x + r) / c); i++)
      for (let j = Math.floor((z - r) / c); j <= Math.floor((z + r) / c); j++)
        for (const s of this.grid.get(i + ':' + j) || []) out.add(s);
    return out;
  }

  nearest(x, z, maxR = 60, filter) {
    let best = null;
    const list = maxR === Infinity ? this.segs : this.segsNear(x, z, maxR);
    for (const s of list) {
      if (filter && !filter(s.road)) continue;
      const p = TownMap.project(s, x, z);
      if (p.dist <= maxR && (!best || p.dist < best.dist)) best = p;
    }
    return best;
  }

  /** Dijkstra 最短路徑，回傳 { pts, dist } */
  route(from, to) {
    const A = this.nearest(from[0], from[1], 80) || this.nearest(from[0], from[1], Infinity);
    const B = this.nearest(to[0], to[1], 80) || this.nearest(to[0], to[1], Infinity);
    if (B.dist > 12 && Math.hypot(from[0] - to[0], from[1] - to[1]) < B.dist + 8) return this.#finish([from, to]); // 目的地在草地上：最後一段直接指過去
    if (A.seg === B.seg && !(A.seg.road.oneway && B.t < A.t)) return this.#finish([from, [A.x, A.z], [B.x, B.z], to]);
    const dist = new Map(), prev = new Map(), heap = [];
    const push = (d, k) => { heap.push([d, k]); let i = heap.length - 1; while (i) { const p = (i - 1) >> 1; if (heap[p][0] <= heap[i][0]) break; [heap[p], heap[i]] = [heap[i], heap[p]]; i = p; } };
    const pop = () => {
      const top = heap[0], last = heap.pop();
      if (heap.length) { heap[0] = last; let i = 0; for (;;) { let m = i; const l = 2 * i + 1; for (const c of [l, l + 1]) if (c < heap.length && heap[c][0] < heap[m][0]) m = c; if (m === i) break; [heap[m], heap[i]] = [heap[i], heap[m]]; i = m; } }
      return top;
    };
    if (!A.seg.road.oneway) { dist.set(A.seg.ka, A.t); push(A.t, A.seg.ka); }
    if (!(dist.get(A.seg.kb) <= A.seg.len - A.t)) { dist.set(A.seg.kb, A.seg.len - A.t); push(A.seg.len - A.t, A.seg.kb); }
    const fw = A.seg.road.freeway && !A.seg.road.over && fwAt(from[0], from[1]); // 國道上：出口匝道與主線並排時兩條都試，別錯過交流道
    if (fw) for (const s of this.segsNear(from[0], from[1], 11)) {
      const p = s === A.seg || !s.road.freeway || !s.road.oneway ? null : TownMap.project(s, from[0], from[1]); if (!p || p.dist > 11 || (fwAt(p.x, p.z)?.o ?? 0) * fw.o <= 0) continue;
      const d = p.dist * 1.5 + s.len - p.t; if (d < (dist.get(s.kb) ?? Infinity)) { dist.set(s.kb, d); push(d, s.kb); }
    }
    let best = Infinity, end = null;
    while (heap.length) {
      const [d, k] = pop();
      if (d > (dist.get(k) ?? Infinity)) continue;
      if (d >= best) break;
      if (k === B.seg.ka && d + B.t < best) { best = d + B.t; end = k; }
      if (k === B.seg.kb && !B.seg.road.oneway && d + B.seg.len - B.t < best) { best = d + B.seg.len - B.t; end = k; }
      for (const e of this.nodes.get(k).edges) {
        const nd = d + e.len * (e.road.main ? 0.62 : e.road.cls === 'service' ? 1.35 : 1);
        if (nd < (dist.get(e.to) ?? Infinity)) { dist.set(e.to, nd); prev.set(e.to, k); push(nd, e.to); }
      }
    }
    if (!end) return this.#finish([from, to]);
    const mid = [];
    for (let k = end; k; k = prev.get(k)) { const n = this.nodes.get(k); mid.push([n.x, n.z]); }
    mid.reverse();
    return this.#finish(fw ? [from, ...mid, [B.x, B.z], to] : [from, [A.x, A.z], ...mid, [B.x, B.z], to]);
  }

  #finish(pts) {
    const out = [pts[0]]; let d = 0;
    for (let i = 1; i < pts.length; i++) {
      const l = Math.hypot(pts[i][0] - out[out.length - 1][0], pts[i][1] - out[out.length - 1][1]);
      if (l < 0.4) continue;
      d += l; out.push(pts[i]);
    }
    return { pts: out, dist: d };
  }
}

/** 固定種子亂數，讓小鎮每次都長一樣 */
export function rng(seed) {
  let s = seed >>> 0;
  return () => { s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

/** 旋轉矩形碰撞體（空間雜湊） */
export class Colliders {
  constructor() { this.cell = 16; this.grid = new Map(); this.list = []; }
  static box(x, z, w, d, rot, h = 10) { return { x, z, hw: w / 2, hd: d / 2, c: Math.cos(rot), s: Math.sin(rot), h, r: Math.hypot(w, d) / 2 }; }
  add(b) {
    this.list.push(b);
    const c = this.cell;
    for (let i = Math.floor((b.x - b.r) / c); i <= Math.floor((b.x + b.r) / c); i++)
      for (let j = Math.floor((b.z - b.r) / c); j <= Math.floor((b.z + b.r) / c); j++) {
        const k = i + ':' + j; if (!this.grid.has(k)) this.grid.set(k, []); this.grid.get(k).push(b);
      }
    return b;
  }
  near(x, z, r = 0) {
    const out = new Set(), c = this.cell;
    for (let i = Math.floor((x - r) / c); i <= Math.floor((x + r) / c); i++)
      for (let j = Math.floor((z - r) / c); j <= Math.floor((z + r) / c); j++) for (const b of this.grid.get(i + ':' + j) || []) out.add(b);
    return out;
  }
  // 世界 → 盒子區域座標（模型 rotation.y = rot）
  static local(b, x, z) { const dx = x - b.x, dz = z - b.z; return [dx * b.c - dz * b.s, dx * b.s + dz * b.c]; }
  static corners(b, pad = 0) {
    return [[1, 1], [1, -1], [-1, -1], [-1, 1]].map(([i, j]) => { const lx = i * (b.hw + pad), lz = j * (b.hd + pad); return [b.x + lx * b.c + lz * b.s, b.z - lx * b.s + lz * b.c]; });
  }
  static overlap(a, b, pad = 0) {
    if (Math.hypot(a.x - b.x, a.z - b.z) > a.r + b.r + pad) return false;
    const A = Colliders.corners(a, pad / 2), B = Colliders.corners(b, pad / 2);
    for (const q of [a, b]) for (const ax of [[q.c, -q.s], [q.s, q.c]]) {
      let a0 = Infinity, a1 = -Infinity, b0 = Infinity, b1 = -Infinity;
      for (const p of A) { const v = p[0] * ax[0] + p[1] * ax[1]; a0 = Math.min(a0, v); a1 = Math.max(a1, v); }
      for (const p of B) { const v = p[0] * ax[0] + p[1] * ax[1]; b0 = Math.min(b0, v); b1 = Math.max(b1, v); }
      if (a1 <= b0 || b1 <= a0) return false;
    }
    return true;
  }
  hits(box, pad = 0) { for (const b of this.near(box.x, box.z, box.r + pad)) if (Colliders.overlap(box, b, pad)) return true; return false; }
  inside(x, z, y = 0, pad = 0) {
    for (const b of this.near(x, z, pad)) { if (y > b.h || b.under) continue; const [lx, lz] = Colliders.local(b, x, z); if (Math.abs(lx) < b.hw + pad && Math.abs(lz) < b.hd + pad) return b; }
    return null;
  }
  /** 將半徑 r 的圓推出所有盒子；回傳是否碰撞與推力方向 */
  resolve(p, r, skip) {
    let hit = null;
    for (let k = 0; k < 2; k++) for (const b of this.near(p.x, p.z, r)) {
      if ((skip && skip(b)) || p.y > b.top || p.y < b.y0) continue; // top／y0：跨越橋上下分層
      const [lx, lz] = Colliders.local(b, p.x, p.z);
      const qx = Math.max(-b.hw, Math.min(b.hw, lx)), qz = Math.max(-b.hd, Math.min(b.hd, lz));
      let dx = lx - qx, dz = lz - qz, d = Math.hypot(dx, dz), push;
      if (d >= r) continue;
      if (d > 1e-5) { push = r - d; dx /= d; dz /= d; }
      else { // 圓心在盒內：從最近的面推出
        const ex = b.hw - Math.abs(lx), ez = b.hd - Math.abs(lz);
        if (ex < ez) { dx = Math.sign(lx) || 1; dz = 0; push = ex + r; } else { dx = 0; dz = Math.sign(lz) || 1; push = ez + r; }
      }
      const nx = dx * b.c + dz * b.s, nz = -dx * b.s + dz * b.c;
      p.x += nx * push; p.z += nz * push; hit = [nx, nz];
    }
    return hit;
  }
}
