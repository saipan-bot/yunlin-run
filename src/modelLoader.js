// 雙模型源載入器：本機版讀 .glb，網站版（或 .glb 不存在時）讀 models_xiluo.json＋models_huwei.json，兩者都沒有才用程序化模型
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { FALLBACKS } from './fallbacks.js';

const DIR = 'assets/models/', WEB = !!globalThis.__XILUO_WEB, PACKS = ['models_xiluo.json', 'models_huwei.json', 'models_freeway.json'];
// [寬, 高, 深]；bridge 以橋面 Y=0 對齊，不做貼地
export const SPEC = {
  'xiluo_bridge_span.glb': { size: [11, 9.5, 24], deck: true },
  'fuxing_temple.glb': { size: [24, 13, 22] },
  'old_street_house_a.glb': { size: [9, 9.5, 12] },
  'old_street_house_b.glb': { size: [9, 11, 12] },
  'east_market.glb': { size: [20, 7.5, 16] },
  'soy_sauce_factory.glb': { size: [18, 8, 18] },
  'butterfly_pavilion.glb': { size: [14, 6, 14] },
  'player_scooter.glb': { size: [0.9, 1.55, 2.1], keep: true },
  // 西螺在地人與大橋拒馬：保留子節點，供走路擺動與警示燈切換
  'local_farmer_uncle.glb': { size: [0.85, 1.72, 0.75], keep: true, person: true },
  'local_market_auntie.glb': { size: [0.8, 1.6, 0.7], keep: true, person: true },
  'local_temple_elder.glb': { size: [0.8, 1.68, 0.65], keep: true, person: true },
  'local_chief_warden.glb': { size: [0.85, 1.75, 0.75], keep: true, person: true },
  'escape_roadblock.glb': { size: [9.4, 2.3, 1.8], keep: true },
  // 虎尾五大地標（鐵橋橋面 Y=0，不抬高）
  'huwei_puppet_museum.glb': { size: [24, 11.5, 18] },
  'huwei_joint_office.glb': { size: [22, 18, 16] },
  'huwei_sugar_factory.glb': { size: [28, 26, 22] },
  'huwei_iron_bridge.glb': { size: [7.5, 9.5, 28], deck: true },
  'huwei_hsr_station.glb': { size: [34, 14, 20] },
  // 雙門跑車、巡守警車（車頭 +Z）與霓虹椰子樹
  'gta_sports_car.glb': { size: [2, 1.28, 4.4], keep: true },
  'gta_police_car.glb': { size: [1.95, 1.55, 4.5], keep: true },
  'gta_palm_neon.glb': { size: [4.2, 8.5, 4.2] },
  // 國道一號：ETC 門架、服務區大樓與聯結大貨車（車頭 +Z）
  'freeway_etc_gantry.glb': { size: [28, 9.5, 4.5] }, // 北段 228K
  'freeway_etc_gantry_south.glb': { size: [28, 9.5, 4.5] }, // 南段 236K
  'freeway_service_area.glb': { size: [32, 9.5, 20] },
  'freeway_semi_truck.glb': { size: [2.6, 3.9, 13.5], keep: true },
  'heist_armored_van.glb': { size: [2.4, 2.8, 6.4], keep: true },
  'heist_vault_loot.glb': { size: [3.2, 2.4, 2.6] },
};
// 公網載入：單檔最多等 60 秒；同時抓 6 個檔，讓每個檔都分得到頻寬，計時從該檔開始下載才起算
const TIMEOUT = 60000, LANES = 6;
const key = (f) => f.replace('.glb', '');

/** Base64 → 小端序整數陣列（瀏覽器都是小端序，複製一份確保對齊） */
const unb64 = (s, Type) => { const b = atob(s), a = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) a[i] = b.charCodeAt(i); return new Type(a.buffer, 0, Math.floor(a.length / Type.BYTES_PER_ELEMENT)); };
/** 模型包：{v:2, q, mats:[[色, 粗糙, 金屬, 發光色, 發光強度, 名稱]], models:{key:{nodes:[{name,pos,parts:[{m, pb, ib}]}]}}}；也相容舊版 p／i 陣列 */
export async function loadWebPack(url) {
  const r = await fetch(url, { cache: 'no-cache' }); if (!r.ok) throw new Error(`${url} ${r.status}`);
  const d = await r.json(), q = d.q || 100, mats = d.mats.map(([color, rough, metal, emissive, power, name]) => {
    const m = new THREE.MeshStandardMaterial({ color, roughness: rough ?? 0.8, metalness: metal ?? 0 });
    if (emissive) { m.emissive.set(emissive); m.emissiveIntensity = power ?? 1; } if (name) m.name = name; return m;
  });
  const out = {};
  for (const [k, model] of Object.entries(d.models)) {
    try {
      const root = new THREE.Group(); root.name = k;
      for (const n of model.nodes) {
        const g = new THREE.Group(); g.name = n.name; g.position.fromArray(n.pos || [0, 0, 0]);
        (n.parts || []).forEach(({ m, p, i, pb, ib }, j) => {
          if (pb) p = unb64(pb, Int16Array); if (ib) i = unb64(ib, Uint16Array);
          if (!p?.length || !i?.length) return;
          const a = new Float32Array(p.length); for (let v = 0; v < p.length; v++) a[v] = p[v] / q;
          const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(a, 3)); geo.setIndex(Array.isArray(i) ? i : new THREE.BufferAttribute(i, 1)); geo.computeVertexNormals();
          const mesh = new THREE.Mesh(geo, mats[m]); mesh.name = `${n.name}_${j}`; g.add(mesh);
        });
        root.add(g);
      }
      out[k] = root;
    } catch (e) { console.warn(`[模型] ${k} 解碼失敗：${e.message || e}`); }
  }
  return out;
}

export class ModelLibrary {
  constructor() { this.models = {}; this.status = {}; this.manifest = null; }

  async load(onProgress = () => {}) {
    const files = Object.keys(SPEC); let done = 0, loader = null, pack = null;
    const web = () => (pack ??= Promise.all(PACKS.map((u) => loadWebPack(u).catch((e) => { console.warn(`[模型] ${e.message || e}`); return {}; }))).then((l) => Object.assign({}, ...l)));
    if (!WEB) {
      try { const r = await fetch(DIR + 'manifest.json', { cache: 'no-cache' }); if (r.ok) this.manifest = await r.json(); } catch { /* 沒有 manifest 也能玩 */ }
      try { const { GLTFLoader } = await import('three/addons/loaders/GLTFLoader.js'); loader = new GLTFLoader(); } catch { /* 改讀網站模型包 */ }
    }
    const glb = async (file) => (await Promise.race([
      loader.loadAsync(DIR + file).catch(async () => { await new Promise((r) => setTimeout(r, 400)); return loader.loadAsync(DIR + file); }), // 漏接連線時重試一次
      new Promise((_, no) => setTimeout(() => no(new Error('載入逾時')), TIMEOUT)),
    ])).scene;
    const one = async (file) => {
      const make = [['glb', () => loader ? glb(file) : null], ['web', async () => (await web())[key(file)]], ['fallback', () => FALLBACKS[file]()]];
      for (const [source, get] of make) {
        try {
          const scene = await get(); if (!scene) continue;
          const obj = this.prepare(scene, SPEC[file]);
          if (SPEC[file].person) rig(obj, source === 'glb' ? this.manifest?.models?.[key(file)] : null);
          this.models[file] = obj; this.status[file] = source; break;
        } catch (e) { console.warn(`[模型] ${file}（${source}）無法使用：${e.message || e}`); }
      }
      onProgress(++done / files.length, done, files.length);
    };
    onProgress(0, 0, files.length);
    const queue = [...files]; await Promise.all(Array.from({ length: LANES }, async () => { while (queue.length) await one(queue.shift()); }));
    return this;
  }
  /** 不是程序化備援（.glb 或網站模型包都算真實模型） */
  real(file) { return this.status[file] !== 'fallback'; }

  prepare(scene, spec) {
    scene.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(scene), size = box.getSize(new THREE.Vector3());
    if (!isFinite(size.x) || size.x < 1e-3 || size.y < 1e-3 || size.z < 1e-3) throw new Error('模型沒有可用的幾何');
    const [w, h, d] = spec.size, k = spec.deck ? 1 : Math.min(w / size.x, h / size.y, d / size.z);
    // 尺寸接近規格就保留建模原尺寸，差太多（單位錯誤）才等比校正
    const scale = !spec.deck && (k < 0.72 || k > 1.4) ? k : 1;
    const c = box.getCenter(new THREE.Vector3()), root = new THREE.Group();
    if (!spec.person) { scene.position.x -= c.x; scene.position.z -= c.z; } // 人物手上的籃子會偏一邊，維持建模原點
    if (!spec.deck) scene.position.y -= box.min.y;
    const holder = new THREE.Group(); holder.scale.setScalar(scale); holder.add(scene); root.add(holder);
    root.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
    root.updateMatrixWorld(true);
    const out = spec.keep ? root : batch(root);
    out.userData.size = size.multiplyScalar(scale);
    return out;
  }

  get(file) { return this.models[file]; }
  clone(file) { const o = this.models[file].clone(true); o.userData = { ...this.models[file].userData }; return o; }

  /** 同一模型大量重複（橋跨、老街屋）→ InstancedMesh */
  instanced(file, matrices, { chunk = 0 } = {}) {
    const group = new THREE.Group(), src = this.models[file], m = new THREE.Matrix4();
    src.updateMatrixWorld(true);
    const sets = [];
    if (chunk) for (let i = 0; i < matrices.length; i += chunk) sets.push(matrices.slice(i, i + chunk)); else sets.push(matrices);
    src.traverse((o) => {
      if (!o.isMesh) return;
      for (const set of sets) {
        const im = new THREE.InstancedMesh(o.geometry, o.material, set.length);
        set.forEach((mat, i) => im.setMatrixAt(i, m.multiplyMatrices(mat, o.matrixWorld)));
        im.castShadow = im.receiveShadow = true; im.computeBoundingSphere(); group.add(im);
      }
    });
    return group;
  }
}

/** 在地人關節：依節點名稱找出頭與四肢，套上以肩、髖為軸心的樞紐；手持物跟著最近的手 */
function rig(root, info) {
  const model = root.children[0].children[0], find = {}, V = THREE.Vector3; root.updateMatrixWorld(true);
  const pats = { head: /^head/i, arm_l: /^arm_?l/i, arm_r: /^arm_?r/i, leg_l: /^leg_?l/i, leg_r: /^leg_?r/i }, props = [];
  model.traverse((o) => { for (const k in pats) if (!find[k] && pats[k].test(o.name)) { find[k] = o; return; } if (/^prop/i.test(o.name)) props.push(o); });
  const out = {}, boxOf = (o) => new THREE.Box3().setFromObject(o);
  for (const [k, o] of Object.entries(find)) {
    const b = boxOf(o), c = b.getCenter(new V()), given = info?.pivots?.[o.name] || info?.nodes?.[o.name]?.pivot, piv = new V();
    if (Array.isArray(given)) model.localToWorld(piv.set(...given));
    else if (o.position.length() > 0.15) o.getWorldPosition(piv);
    else piv.set(c.x, k === 'head' ? b.min.y : b.max.y - 0.05, c.z);
    const g = new THREE.Group(); g.name = `rig_${k}`; root.add(g); g.position.copy(root.worldToLocal(piv.clone())); g.updateMatrixWorld(true); g.attach(o);
    out[k] = { raised: k.startsWith('arm') && b.max.y > piv.y + 0.12, prop: false, c };
  }
  for (const p of props) { let n = p.parent, held = false; while (n && n !== root) { if (/^rig_/.test(n.name)) held = true; n = n.parent; } if (held) continue; const c = boxOf(p).getCenter(new V()), k = ['arm_l', 'arm_r'].filter((q) => out[q]).sort((a, b) => out[a].c.distanceTo(c) - out[b].c.distanceTo(c))[0]; if (k) { root.getObjectByName(`rig_${k}`).attach(p); out[k].prop = true; } }
  if (info?.carry) for (const k of [].concat(info.carry)) if (out[k]) out[k].prop = true;
  root.userData.rig = Object.fromEntries(Object.entries(out).map(([k, v]) => [k, { raised: v.raised, prop: v.prop || !!find[k].userData.carry }]));
}

/** 依材質合併網格，減少繪製次數；合併失敗則保留原樣 */
export function batch(root) {
  const sets = new Map();
  let ok = true;
  root.traverse((o) => {
    if (!o.isMesh) return;
    if (o.isSkinnedMesh || Array.isArray(o.material) || Object.keys(o.geometry.morphAttributes).length) { ok = false; return; }
    const g = new THREE.BufferGeometry();
    const names = Object.keys(o.geometry.attributes).filter((n) => ['position', 'normal', 'uv', 'uv1', 'color', 'tangent'].includes(n)).sort();
    for (const n of names) {
      const a = o.geometry.attributes[n], arr = new Float32Array(a.count * a.itemSize);
      for (let i = 0; i < a.count; i++) for (let k = 0; k < a.itemSize; k++) arr[i * a.itemSize + k] = a.getComponent(i, k);
      g.setAttribute(n, new THREE.BufferAttribute(arr, a.itemSize));
    }
    if (o.geometry.index) g.setIndex(Array.from(o.geometry.index.array)); else g.setIndex([...Array(g.attributes.position.count).keys()]);
    g.applyMatrix4(o.matrixWorld);
    if (o.matrixWorld.determinant() < 0) { const ix = g.index.array; for (let i = 0; i < ix.length; i += 3) { const t = ix[i]; ix[i] = ix[i + 1]; ix[i + 1] = t; } }
    if (!g.attributes.normal) { g.computeVertexNormals(); names.push('normal'); }
    const k = o.material.uuid + '|' + names.join() + names.map((n) => g.attributes[n]?.itemSize).join();
    if (!sets.has(k)) sets.set(k, { mat: o.material, gs: [] });
    sets.get(k).gs.push(g);
  });
  if (!ok) return root;
  const out = new THREE.Group();
  for (const { mat, gs } of sets.values()) {
    const g = gs.length > 1 ? mergeGeometries(gs) : gs[0];
    if (!g) return root;
    const mesh = new THREE.Mesh(g, mat); mesh.castShadow = mesh.receiveShadow = true; out.add(mesh);
  }
  return out;
}
