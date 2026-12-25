// 西螺與虎尾在地人：40 位鄉親的散步聊天、警戒、熱情追擊、醬油誘餌與台味對話氣泡
import * as THREE from 'three';
import { BRIDGE, BRIDGES, bridgeCoord, bridgePoint, heightAt, huweiNorth, huweiSouth, riverDepth, rng, southBank } from './geo.js';
import { FONT, canvas, glow, tex } from './textures.js';
import { Kit, M } from './meshkit.js';

const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a)), clamp = THREE.MathUtils.clamp, hyp = Math.hypot;
export const DECOY = { radius: 24, life: 6 };

/** 四種在地人：speed = 追擊速度（機車巡航 17、加速 27） */
export const KINDS = {
  farmer: {
    file: 'local_farmer_uncle.glb', label: '菜農阿伯', speed: 14.5, h: 1.75, color: '#5a9b3c',
    chat: ['今年高麗菜足甜欸！', '日頭落山，好收工囉。', '濁水溪的水灌溉尚好。', '這粒菜有夠大粒！', '透早就去巡田水矣。', '菜價有起，歡喜啦！'],
    alert: ['欸？那邊有人喔？', '是誰家的少年仔？', '這台機車哪會這呢吵？'], chase: ['帶這箱高麗菜回去啦！', '少年仔，菜還沒拿欸！', '免錢啦！攏送你！', '莫走！三粒算你一粒！', '後車箱還有位啦！'],
    caught: ['抓到你啦！高麗菜兩箱！'], lost: ['走遐爾緊，菜我家己吃。', '好啦，後擺再來拿菜。'], wave: ['來西螺坐喔！', '呷飽未？', '高麗菜帶一粒去！', '騎慢慢仔，注意安全！'],
  },
  auntie: {
    file: 'local_market_auntie.glb', label: '買菜阿嬤', speed: 13.5, h: 1.65, color: '#d2577a',
    chat: ['這把蔥仔送我好無？', '今仔日的碗粿真好吃。', '老街騎樓卡涼啦。', '孫仔拜六欲轉來囉。', '醬油愛買丸莊的。', '茄芷袋上好用！'],
    alert: ['咦？彼个少年仔…', '面生面生，哪裡來的？', '有聽到機車聲無？'], chase: ['少年仔還沒吃碗粿不准走！', '來坐啦！茶泡好了！', '你太瘦了，吃飽再走！', '阿嬤煮好了，緊來！', '有女朋友沒？莫走！'],
    caught: ['掠著矣！先吃三碗碗粿！'], lost: ['唉，碗粿攏冷去了。', '少年人走足緊欸。'], wave: ['少年仔，來坐啦！', '碗粿燒燒，緊來吃！', '生做真緣投喔！', '逛老街愛慢慢行。'],
  },
  elder: {
    file: 'local_temple_elder.glb', label: '廟公阿公', speed: 12.5, h: 1.72, color: '#c5221f',
    chat: ['太平媽有保庇。', '香爐愛顧予好。', '初一十五較鬧熱。', '廟埕泡茶尚快活。', '燕尾脊有媠無？', '平安就是福氣。'],
    alert: ['香客是你喔？', '啥人佇廟埕騎車？', '施主，請留步…'], chase: ['先來拜拜再走啦！', '平安粥還沒吃欸！', '抽支籤才准走！', '媽祖叫你留下來！', '來泡茶，袂使走！'],
    caught: ['有緣啦！坐下來泡茶。'], lost: ['媽祖會保庇你的。', '跤骨無力囉，歇睏一下。'], wave: ['平安喔，少年仔！', '入來拜拜，保平安。', '來，喝杯燒茶。', '媽祖保庇你順遂！'],
  },
  warden: {
    file: 'local_chief_warden.glb', label: '巡守里長伯', speed: 18.5, h: 1.8, color: '#e8710a',
    chat: ['大橋今晚管制中。', '各位鄉親，霧大小心。', '巡守隊，收到請回答。', '里民大會記得來喔。', '這條路我巡三十年。'],
    alert: ['前面的，等一下！', '無線電：發現可疑機車', '誰啊？報上名來！'], chase: ['大橋封閉中快停下來！', '停車！里長請你吃飯！', '巡守隊支援！快攔住！', '霧這麼大不准走！', '前面機車靠邊停！'],
    caught: ['攔到了！今晚住里長家！'], lost: ['呼…騎這麼快是要去哪。', '收隊收隊，跟丟了。'], wave: ['歡迎來西螺！', '騎車愛戴安全帽喔！', '紅橋往北直直走！', '有事找里長！'],
  },
};
/** 虎尾版的四種在地人：同一套模型，換上糖都的台詞 */
const HUWEI = {
  farmer: { label: '糖廠老師傅', color: '#8a6b2f', chat: ['五分車的汽笛聲，足懷念。', '糖廠的冰，自細漢食到大。', '這支煙囪比我較老。', '甘蔗收成矣，甜喔！', '鐵枝路愛先停、看、聽。', '早前規虎尾攏是糖香。'], alert: ['欸？糖廠內底有人飆車？', '啥人佇五分車路頂？'], chase: ['枝仔冰食了才准走！', '這包砂糖帶轉去！', '少年仔，甘蔗免錢啦！', '莫走！冰欲溶去矣！'], caught: ['掠著矣！先食三枝冰！'], lost: ['騎傷緊，冰攏溶了。', '好啦，後擺再來食冰。'], wave: ['來虎尾食冰喔！', '糖廠行行咧，樹蔭足涼。', '鐵橋的日落上媠！'] },
  auntie: { label: '老街阿嬤', color: '#c25f9a', chat: ['虎尾毛巾，擦著足軟。', '圓環邊仔的炊仔飯好食。', '今仔日布袋戲演佗一齣？', '孫仔拄對高鐵站轉來。', '合同廳舍以前會當看火警。', '土豆愛買咱虎尾的。'], alert: ['咦？彼台車誰人的？', '面生喔，外地來的？'], chase: ['土豆糖抾一包去！', '毛巾送你，莫走！', '炊仔飯猶燒燒咧！', '食飽才會使走！'], caught: ['掠著矣！食一碗炊仔飯！'], lost: ['唉，飯攏冷去矣。', '少年人跤手有夠緊。'], wave: ['來虎尾坐喔！', '布袋戲館入去看覓！', '呷飽未？', '虎尾毛巾帶一條！'] },
  elder: { label: '廟公阿公', color: '#b8432f', chat: ['轟動武林，驚動萬教。', '布袋戲愛看現場的。', '香爐顧予好，保平安。', '樹仔跤泡茶尚快活。', '虎尾溪的風真涼。'], alert: ['啥人佇遮飆車？', '少俠，請留步…'], chase: ['先來拜拜再走啦！', '看完這齣才准走！', '平安符抾一張去！', '少俠莫走！'], caught: ['有緣啦！坐落來看戲。'], lost: ['輕功真好，追袂著。', '緣分未到，後會有期。'], wave: ['少俠，平安喔！', '入來看戲免錢啦！', '來，飲燒茶。'] },
  warden: { label: '虎尾巡守隊', color: '#d9700a', chat: ['圓環內線禮讓喔。', '虎尾這頭平安，收到。', '高鐵末班車欲來矣。', '平交道警示正常。', '今晚加強巡守。'], alert: ['前面的車，等一下！', '無線電：發現可疑車輛'], chase: ['虎尾巡守隊！靠邊停！', '鐵橋前面攔住他！', '莫走！巡守隊請你食冰！', '呼叫西螺，車在虎尾！'], caught: ['攔著矣！來隊部泡茶！'], lost: ['報告，跟丟矣。', '收隊，轉來食宵夜。'], wave: ['歡迎來虎尾！', '去高鐵站愛走高鐵大道。', '開車細膩，注意安全！', '鐵橋日落足媠喔！'] },
};
for (const k in HUWEI) HUWEI[k] = { ...KINDS[k], ...HUWEI[k] };
const DECOY_SAY = ['哇是壺底蔭油！', '這瓶很香捏！', '丸莊的欸！金賀！', '這瓶拌麵一定讚！', '誰掉的？撿起來！', '純黑豆的，有夠正！'];
const DASH_SAY = ['莫走啦！西螺捨不得你！', '伴手禮！你忘了拿！', '至少喝杯茶再過橋！', '快追！要過彰化了！', '前面的停下來啦！'];

/** 名冊：a→b 沿真實道路邊巡邏；free = 直接指定的廟埕／橋頭路線 */
const roster = () => {
  const b = bridgePoint;
  return [
    ['farmer', '旺伯', [30, -23], [15, -13]], ['farmer', '阿土伯', [13, -12], [-2, -3]], ['farmer', '高麗菜慶', [26, -19], [36, -4]], ['farmer', '番薯伯', [6, -8], [-4, -26]],
    ['farmer', '水圳榮', [-194, -112], [-194, -88]], ['farmer', '菜圃叔', [-192, -30], [-192, -4]], ['farmer', '大箍清', [-193, 22], [-194, 48]],
    ['auntie', '碗粿嬸', [-8, 0], [-24, 11]], ['auntie', '阿霞姨', [-27, 13], [-42, 23]], ['auntie', '麻糬嬤', [-44, 25], [-60, 35]], ['auntie', '金枝姨', [-66, 38], [-82, 40]], ['auntie', '蔥仔嬤', [-86, 40], [-102, 41]], ['auntie', '美玉姨', [58, -39], [48, -33]], ['auntie', '醬油嫂', [42, -30], [33, -24]],
    ['elder', '添丁伯', null, [[-133, 32], [-118, 32]]], ['elder', '廟口阿公', null, [[-114, 37], [-134, 37.5]]], ['elder', '香爐伯', [-108, 42], [-122, 42]], ['elder', '鼓亭公', [-136, 45], [-156, 48]],
    ['elder', '新街阿公', null, [[88, 269], [88, 285]]], ['elder', '文筆伯', [80, 256], [83, 272]],
    ['warden', '橋頭里長', null, [b(-7, -5), b(-7, 5)]], ['warden', '巡守隊長', null, [b(-17, 5), b(-30, 4.5)]], ['warden', '指揮棒明', null, [b(-26, -5), b(-14, -5.5)]],
    ['warden', '大聲公財', [-150, -131], [-124, -127]], ['warden', '無線電雄', [-92, -122], [-66, -119]], ['warden', '守甕順仔', [39, -28], [55, -37]],
    ['warden', '車站阿凱', [-59, 96], [-59, 108]], ['warden', '夜巡國仔', [-88, 110], [-66, 109]],
    // 虎尾
    ['farmer', '老師傅水木', [97, 1020], [88, 1000], 1], ['farmer', '五分車阿海', [72, 966], [58, 934], 1], ['farmer', '甘蔗伯', [96, 520], [96, 545], 1],
    ['auntie', '毛巾嬤', [143, 690], [142, 720], 1], ['auntie', '圓環阿嬤', [122, 655], [98, 648], 1], ['auntie', '土豆嬸', [-20, 684], [4, 676], 1],
    ['elder', '掌中師傅', [-48, 699], [-34, 692], 1], ['elder', '廟公阿公', [40, 690], [62, 690], 1],
    ['warden', '虎尾巡守隊長', [-58, 716], [-44, 706], 1], ['warden', '圓環哨阿德', [150, 640], [152, 616], 1], ['warden', '鐵橋哨金水', [115, 1084], [111, 1062], 1], ['warden', '高鐵哨志明', [-318, 462], [-316, 436], 1],
  ];
};

/** 每人一張氣泡畫布：圖示＋警戒條＋姓名＋一句話 */
class Bubble {
  constructor(l) { this.l = l; this.t = 0; this.key = ''; this.kind = 'chat'; }
  make() { const [c, g] = canvas(512, 250); this.c = c; this.g = g; this.tex = tex(c); this.tex.generateMipmaps = false; this.tex.minFilter = THREE.LinearFilter; this.mat = new THREE.SpriteMaterial({ map: this.tex, transparent: true, depthWrite: false, fog: false, toneMapped: false }); this.sp = new THREE.Sprite(this.mat); this.sp.center.set(0.5, 0); this.sp.renderOrder = 20; this.sp.visible = false; this.l.g.parent.add(this.sp); }
  say(text, kind = 'chat', dur = 3) { this.text = text; this.kind = kind; this.t = dur; }
  draw(level) {
    const g = this.g, l = this.l, K = this.kind, S = { chat: ['rgba(255,255,255,.88)', '#3b2c22', '#8a7566'], alert: ['#ffe07a', '#4a3300', '#8a6400'], chase: ['#d3281c', '#ffffff', '#ffd9cf'], decoy: ['#5a2d0c', '#ffe2a0', '#e8b45a'] }[K];
    g.clearRect(0, 0, 512, 250); g.textAlign = 'center'; g.textBaseline = 'middle';
    if (K === 'alert' || K === 'chase') { const a = K === 'alert'; g.beginPath(); g.arc(256, 46, 42, 0, 7); g.fillStyle = a ? '#fff8dc' : '#d3281c'; g.fill(); g.lineWidth = 9; g.strokeStyle = a ? 'rgba(120,90,0,.3)' : '#fff'; g.stroke(); if (a) { g.beginPath(); g.arc(256, 46, 42, -Math.PI / 2, -Math.PI / 2 + 6.283 * level); g.strokeStyle = level > 0.7 ? '#e2401f' : '#f0a000'; g.stroke(); } g.font = `900 62px ${FONT}`; g.fillStyle = a ? '#d98200' : '#fff'; g.fillText(a ? '?' : '!', 256, 50); }
    const T = this.text || ''; let fs = 40; g.font = `800 ${fs}px ${FONT}`; const tw = g.measureText(T).width; if (tw > 456) { fs = Math.floor((fs * 456) / tw); g.font = `800 ${fs}px ${FONT}`; } const w = Math.max(190, Math.min(500, tw + 48)), x = 256 - w / 2;
    g.beginPath(); g.roundRect(x, 100, w, 118, 26); g.moveTo(236, 216); g.lineTo(256, 246); g.lineTo(276, 216); g.fillStyle = S[0]; g.fill();
    g.fillStyle = S[1]; g.fillText(T, 256, 180); g.font = `700 25px "Segoe UI Emoji",${FONT}`; g.fillStyle = S[2]; g.fillText(`${{ chat: '💬', alert: '❓', chase: '❗', decoy: '🏺' }[K]} ${l.name}`, 256, 128); this.tex.needsUpdate = true;
  }
  update(dt, cam) {
    this.t -= dt; const l = this.l, on = this.t > 0 && l.g.visible; if (!on) { if (this.sp) this.sp.visible = false; return; }
    if (!this.sp) this.make(); const lv = this.kind === 'alert' ? Math.round(clamp(l.alert, 0, 1) * 12) / 12 : 0, key = this.kind + this.text + lv; if (key !== this.key) { this.key = key; this.draw(lv); }
    const d = cam.position.distanceTo(l.g.position), w = clamp(d * 0.33, 2.3, 11) * (this.kind === 'chat' ? 0.86 : 1); this.sp.visible = d < (this.kind === 'chat' ? 34 : 80); this.sp.scale.set(w, (w * 250) / 512, 1); this.sp.position.set(l.x, l.g.position.y + l.K.h + 0.15, l.z); this.mat.depthTest = this.kind === 'chat'; this.mat.opacity = Math.min(1, this.t * 4);
  }
}

export class Locals {
  constructor(scene, world, map, models, sound) {
    Object.assign(this, { scene, world, map, sound }); this.r = rng(1953); this.decoys = []; this.root = new THREE.Group(); scene.add(this.root); this.free = true;
    this.list = roster().map(([kind, name, a, b, city], i) => {
      const K = (city ? HUWEI : KINDS)[kind], g = new THREE.Group(), m = models.clone(K.file); g.add(m); this.root.add(g); const rig = m.userData.rig || {}, J = {}; for (const k of Object.keys(rig)) J[k] = m.getObjectByName(`rig_${k}`);
      const l = { i, kind, K, city: city || 0, name: `${name}`, g, m, rig, J, path: a ? this.sidewalk(a, b) : b }; l.meshes = []; m.traverse((o) => o.isMesh && l.meshes.push(o)); l.bubble = new Bubble(l); this.home(l); return l;
    });
    this.decoyModel = this.makeDecoy();
  }
  /** 沿道路取一段，往路邊偏移，避開建物 */
  sidewalk(a, b) {
    const ok = (r) => !r.decorative && !r.bridge, A = this.map.nearest(...a, 60, ok), B = this.map.nearest(...b, 60, ok), pts = this.map.route([A.x, A.z], [B.x, B.z]).pts, hw = A.seg.road.hw; if (pts.length < 2) return [[A.x, A.z], [A.x + A.ux * 8, A.z + A.uz * 8]];
    const shift = (o) => pts.map((p, i) => { const q = pts[Math.min(i + 1, pts.length - 1)], s = pts[Math.max(0, i - 1)], dx = q[0] - s[0], dz = q[1] - s[1], n = hyp(dx, dz) || 1; return [p[0] - (dz / n) * o, p[1] + (dx / n) * o]; });
    const bad = (w) => { let n = 0; for (let i = 1; i < w.length; i++) for (let j = 0; j <= 8; j++) if (this.world.colliders.inside(w[i - 1][0] + ((w[i][0] - w[i - 1][0]) * j) / 8, w[i - 1][1] + ((w[i][1] - w[i - 1][1]) * j) / 8, 1, 0.42)) n++; return n; };
    const side = this.r() < 0.5 ? 1 : -1; let best = null; for (const o of [hw + 0.9, hw + 0.3, hw - 0.5, hw - 1.3]) for (const s of [side, -side]) { const w = shift(o * s), n = bad(w); if (!best || n < best.n) best = { w, n }; if (!n) return w; } return best.w;
  }
  home(l) { const k = this.r(), n = l.path.length, i = Math.min(n - 2, (this.r() * (n - 1)) | 0), a = l.path[i], b = l.path[i + 1]; Object.assign(l, { x: a[0] + (b[0] - a[0]) * k, z: a[1] + (b[1] - a[1]) * k, y: 0, h: Math.atan2(b[0] - a[0], b[1] - a[1]), v: 0, wp: i + 1, dir: 1, state: 'patrol', alert: 0, wait: 0, lost: 0, calm: 0, ph: this.r() * 6, chatT: 2 + this.r() * 12, stuck: 0, side: 0, sgn: 1, way: null, rt: 0, losT: this.r() * 0.2, los: false, deck: null, dash: false, waveT: 0, tsay: 0 }); l.bubble.t = 0; }
  reset(free) { this.free = free; for (const l of this.list) this.home(l); for (const d of this.decoys) this.scene.remove(d.g); this.decoys = []; }
  get chasers() { return this.list.filter((l) => l.state === 'chase'); }
  zones() { return this.list.map((l) => { const a = l.path[0], b = l.path[l.path.length - 1]; return { x: (a[0] + b[0]) / 2, z: (a[1] + b[1]) / 2, r: 11 + hyp(a[0] - b[0], a[1] - b[1]) / 2, kind: l.kind }; }); }

  // ── 感知 ──
  sight(x0, z0, x1, z1) { const d = hyp(x1 - x0, z1 - z0), n = Math.ceil(d / 1.1); for (let i = 1; i < n; i++) if (this.world.colliders.inside(x0 + ((x1 - x0) * i) / n, z0 + ((z1 - z0) * i) / n, 1.6)) return false; return true; }
  /** 步行最安靜，催油門最顯眼 */
  range(P) { const v = Math.abs(P.speed); return P.riding ? 13 * P.car.T.noise + Math.min(1, v / 26) * 9 : v > 5 ? 13 : v > 0.5 ? 9 : 7; }
  horn(P) { let n = 0; this.angry = null; for (const l of this.list) { const d = hyp(l.x - P.pos.x, l.z - P.pos.z); if (d > 40) continue; if (l.kind === 'warden' && d < 15) this.angry = l; if (this.free) { if (l.state === 'patrol') this.wave(l, P); } else if (['patrol', 'alert', 'home'].includes(l.state)) { l.state = 'alert'; l.alert = Math.min(0.98, l.alert + 0.6); l.calm = 0; l.hold = 1.6; n++; } } return n; }
  pick(a) { return a[(Math.random() * a.length) | 0]; }
  wave(l, P) { l.state = 'wave'; l.hold = 2.8; l.waveT = 16 + Math.random() * 10; l.bubble.say(this.pick(l.K.wave), 'chat', 3); }

  // ── 醬油誘餌 ──
  makeDecoy() {
    const k = new Kit(), g = new THREE.Group(), b = '#5a2710'; k.cyl(M.gloss, b, 0.24, 0.26, 0.62, 0, 0.36, 0, 20); k.cyl(M.gloss, b, 0.085, 0.23, 0.2, 0, 0.77, 0, 20); k.cyl(M.gloss, b, 0.08, 0.085, 0.16, 0, 0.94, 0, 14); k.cyl(M.gloss, '#c8281c', 0.1, 0.1, 0.12, 0, 1.05, 0, 14); k.cyl(M.matte, '#f6e2ae', 0.263, 0.268, 0.3, 0, 0.36, 0, 20); k.cyl(M.matte, '#b3261e', 0.266, 0.27, 0.05, 0, 0.5, 0, 20); k.cyl(M.matte, '#b3261e', 0.27, 0.272, 0.04, 0, 0.22, 0, 20);
    const bottle = k.build(); bottle.name = 'bottle'; bottle.scale.setScalar(1.5); g.add(bottle); const add = { transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false };
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.95, 0.06, 8, 48).rotateX(Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#ffc83d', ...add })); ring.name = 'ring'; ring.position.y = 0.55; g.add(ring); const wave = new THREE.Mesh(new THREE.RingGeometry(0.93, 1, 64).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#ffb52e', side: THREE.DoubleSide, ...add })); wave.name = 'wave'; wave.position.y = 0.14; g.add(wave);
    const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: glow(), color: '#ffb84a', opacity: 0.75, ...add })); halo.scale.setScalar(4); halo.position.y = 0.8; g.add(halo); return g;
  }
  /** 騎得快就往車後丟，慢速或步行則往前丟 */
  throwDecoy(P) {
    const f = Math.abs(P.speed) > 7 ? -3.5 : 8, h = P.riding ? P.heading : P.moveDir ?? P.heading; let k = 1, x, z; for (; k > 0.1; k -= 0.15) { x = P.pos.x + Math.sin(h) * f * k; z = P.pos.z + Math.cos(h) * f * k; if (!this.world.colliders.inside(x, z, 1, 0.8)) break; }
    if (P.onBridge) { const B = P.deck, c = bridgeCoord(x, z, B), q = B.halfWidth - 0.9; [x, z] = bridgePoint(clamp(c.s, 1, B.length - 1), clamp(c.t, -q, q), B); } const g = this.decoyModel.clone(true); g.traverse((o) => { if (o.name === 'wave') o.material = o.material.clone(); }); this.scene.add(g);
    const d = { g, x, z, y: P.onBridge ? 0.06 : heightAt(x, z) + 0.05, x0: P.pos.x, z0: P.pos.z, y0: P.pos.y + 1.3, fly: 0.45, t: DECOY.life, deck: P.deck, n: 0 }; this.decoys.push(d); this.lure(d); return d;
  }
  lure(d) { for (const l of this.list) if (!['decoy', 'daze'].includes(l.state) && hyp(l.x - d.x, l.z - d.z) < DECOY.radius) { l.state = 'decoy'; l.decoy = d; l.slot = d.n++; l.alert = 0; l.tsay = 0.2 + Math.random() * 0.9; l.way = null; } }

  /** 攔截成功：附近鄉親退開發呆 3 秒，讓玩家突圍 */
  scatter(x, z, by) { for (const l of this.list) { if (!['chase', 'alert'].includes(l.state) && l !== by) continue; const dx = l.x - x, dz = l.z - z, d = hyp(dx, dz); if (d < 14) { l.state = 'daze'; l.hold = 3.2; l.kx = (dx / (d || 1)) * 9; l.kz = (dz / (d || 1)) * 9; l.alert = 0; if (l === by) l.bubble.say(this.pick(l.K.caught), 'chase', 2.8); else l.bubble.t = 0; } else if (!l.dash) this.giveUp(l); } }
  giveUp(l) { l.state = 'home'; l.alert = 0; l.calm = 3; l.lost = 0; l.way = null; l.dash = false; l.bubble.say(this.pick(l.K.lost), 'chat', 2.6); }
  /** 衝橋：把最近的追兵集合到玩家後方 */
  rally(P, n = 5) { const s = bridgeCoord(P.pos.x, P.pos.z).s, near = [...this.list].sort((a, b) => hyp(a.x - P.pos.x, a.z - P.pos.z) - hyp(b.x - P.pos.x, b.z - P.pos.z)).slice(0, n); near.forEach((l, i) => { const back = 13 + (i >> 1) * 2.4, o = i % 2 ? 1.5 : -1.5, sn = Math.sin(P.heading), cs = Math.cos(P.heading), red = P.redBridge, [x, z] = red ? bridgePoint(s - back, o) : [P.pos.x - sn * back - cs * o, P.pos.z - cs * back + sn * o]; Object.assign(l, { x, z, deck: red && s - back > 0 ? BRIDGE : null, state: 'chase', dash: true, cT: 9, lost: 0, alert: 1, h: P.heading, tsay: 0.3 + i * 0.7, way: null }); }); }

  // ── 移動 ──
  move(l, tx, tz, v, dt) {
    const dx = tx - l.x, dz = tz - l.z, d = hyp(dx, dz); if (d < 0.08) { l.v = 0; return true; } let a = Math.atan2(dx, dz); if (l.side > 0) { l.side -= dt; a += l.sgn * 1.3; }
    l.h = wrap(l.h + wrap(a - l.h) * Math.min(1, dt * (v > 6 ? 10 : 5))); const s = Math.min(v * dt, d), ox = l.x, oz = l.z; l.x += Math.sin(a) * s; l.z += Math.cos(a) * s; this.keep(l, ox, oz, v > 4);
    const m = hyp(l.x - ox, l.z - oz); l.v = m / dt; if (m < s * 0.35) { l.stuck += dt; if (l.stuck > 0.3) { l.stuck = 0; l.side = 0.45 + Math.random() * 0.4; l.sgn = -l.sgn; } } else l.stuck = Math.max(0, l.stuck - dt); return d < 0.5;
  }
  keep(l, ox, oz, cars) { // 橋面、河岸、建物、車輛
if (l.deck) { const B = l.deck, c = bridgeCoord(l.x, l.z, B), red = B === BRIDGE, q = B.halfWidth - 0.6; if (c.s <= 0 || (!red && c.s >= B.length)) l.deck = null; else { [l.x, l.z] = bridgePoint(red ? Math.min(c.s, B.length - 10) : c.s, clamp(c.t, -q, q), B); return; } }
    for (const B of BRIDGES) { const c = bridgeCoord(l.x, l.z, B), side = B.halfWidth + 2.4; if (c.s <= 0 || c.s >= B.length || Math.abs(c.t) >= side) continue; const o = bridgeCoord(ox, oz, B).s; if (o <= 0.02 || o >= B.length - 0.02) { if (Math.abs(c.t) < B.halfWidth + 0.3) { l.deck = B; return; } [l.x, l.z] = bridgePoint(o <= 0.02 ? -0.03 : B.length + 0.03, c.t, B); } else [l.x, l.z] = bridgePoint(c.s, Math.sign(c.t || 1) * side, B); }
    if (l.z < 700) { const over = southBank(l.x) - l.z - 1.5; if (over > 0) l.z += over; } else if (riverDepth(l.x, l.z) > 1.5) { const n = huweiNorth(l.x) + 1.5, q = huweiSouth(l.x) - 1.5; l.z = l.z - n < q - l.z ? n : q; }
    this.world.colliders.resolve(l, 0.36, (b) => b.under || b.h < 0); if (cars) this.world.traffic?.block(l, 0.35);
  }
  follow(l, goal, v, dt) { l.rt -= dt; if (l.rt <= 0 || !l.way) { l.rt = 0.8 + Math.random() * 0.5; l.way = this.map.route([l.x, l.z], goal).pts; l.wi = 1; } while (l.wi < l.way.length - 1 && hyp(l.way[l.wi][0] - l.x, l.way[l.wi][1] - l.z) < 1.5) l.wi++; const w = l.way[Math.min(l.wi, l.way.length - 1)]; return this.move(l, w[0], w[1], v, dt); }

  /** ctx: { hunt 是否會追人, vulnerable, caught(l), alerted(l), chased(l) } */
  update(dt, t, P, cam, ctx) {
    if (dt > 0) { this.updateDecoys(dt, t); const range = this.range(P), nChase = this.chasers.length; let chats = this.list.filter((l) => l.bubble.t > 0 && l.bubble.kind === 'chat').length; const busy = { n: nChase }; for (const l of this.list) { this.think(l, dt, t, P, ctx, range, busy); if (l.state === 'patrol' && (l.chatT -= dt) < 0) { l.chatT = 9 + Math.random() * 12; if (chats < 3 && hyp(l.x - P.pos.x, l.z - P.pos.z) < 30) { chats++; l.bubble.say(this.pick(l.K.chat), 'chat', 3.4); } } } this.separate(dt, P); }
    for (const l of this.list) { l.y = l.deck ? 0.08 : heightAt(l.x, l.z) + 0.06; this.pose(l, dt, t); const d = hyp(l.x - cam.position.x, l.z - cam.position.z); l.g.visible = d < 150; const sh = d < 45; if (l.sh !== sh) { l.sh = sh; for (const m of l.meshes) m.castShadow = sh; } l.bubble.update(dt, cam); }
  }
  think(l, dt, t, P, ctx, range, busy) {
    const dx = P.pos.x - l.x, dz = P.pos.z - l.z, d = hyp(dx, dz), aim = Math.atan2(dx, dz), face = (k = 6) => { l.h = wrap(l.h + wrap(aim - l.h) * Math.min(1, dt * k)); }; l.d = d; l.calm -= dt; l.waveT -= dt; l.tsay -= dt; const low = P.pos.y < -1.6;
    if (d < 70 && (l.losT -= dt) < 0) { l.losT = 0.16 + Math.random() * 0.08; l.los = !low && this.sight(l.x, l.z, P.pos.x, P.pos.z); } else if (d >= 70) l.los = false;
    if (ctx.hunt && ['patrol', 'alert', 'home'].includes(l.state) && l.calm <= 0) {
      const fov = Math.abs(wrap(aim - l.h)) < 1.15, seen = d < range && l.los && (fov || l.state === 'alert'), heard = !low && d < range * 0.45 && Math.abs(P.speed) > 1 && (l.los || P.riding);
      l.alert = clamp(l.alert + dt * (seen ? 0.4 + 0.75 * (1 - d / range) : heard ? 0.45 : l.hold > 0 && l.state === 'alert' ? 0 : -0.4), 0, 1);
      if (l.state !== 'alert' && l.alert > 0.14) { l.state = 'alert'; l.hold = 0.8; l.bubble.say(this.pick(l.K.alert), 'alert', 1e3); ctx.alerted?.(l); }
      if (l.alert >= 1) { if (busy.n < 4) { busy.n++; l.state = 'chase'; l.lost = 0; l.cT = 0; l.way = null; l.tsay = 3; l.bubble.say(this.pick(l.K.chase), 'chase', 2.6); ctx.chased?.(l); } else l.alert = 0.96; }
    }
    switch (l.state) {
      case 'patrol': {
        if (this.free && ctx.greet && d < 9 && l.waveT < 0 && l.los) { this.wave(l, P); break; } if (l.wait > 0) { l.wait -= dt; l.v = 0; l.h = wrap(l.h + Math.sin(t * 0.9 + l.i) * dt * 0.7); break; }
        const p = l.path[l.wp]; if (this.move(l, p[0], p[1], 1.25, dt)) { l.wp += l.dir; if (l.wp < 0 || l.wp >= l.path.length) { l.dir = -l.dir; l.wp = clamp(l.wp + l.dir * 2, 0, l.path.length - 1); l.wait = 1.5 + Math.random() * 3.5; } } break;
      }
      case 'wave': l.v = 0; face(5); if ((l.hold -= dt) < 0) l.state = 'patrol'; break;
      case 'alert': l.v = 0; face(5); l.hold -= dt; if (l.bubble.kind !== 'alert' || l.bubble.t <= 0) l.bubble.say(this.pick(l.K.alert), 'alert', 1e3); if (l.alert <= 0.02 || !ctx.hunt) { l.state = 'home'; l.way = null; l.bubble.t = 0; } break;
      case 'chase': {
        if (!ctx.hunt) { this.giveUp(l); break; } l.cT += dt; if (l.cT < 0.55) { l.v = 0; face(9); break; } const v = l.dash ? 23.5 : l.K.speed * (P.riding ? 1 : 0.45) * Math.min(1, 0.2 + (l.cT - 0.55) / 1.6), goal = [P.pos.x, P.pos.z];
        if (l.los && l.deck === P.deck) { l.way = null; this.move(l, goal[0], goal[1], v, dt); } else this.follow(l, goal, v, dt);
        if (l.tsay < 0) { l.tsay = 3.2 + Math.random() * 2.5; l.bubble.say(this.pick(l.dash ? DASH_SAY : l.K.chase), 'chase', 2.6); }
        l.lost = l.dash ? (d > 75 ? l.lost + dt : 0) : d > 34 || !l.los || low ? l.lost + dt : Math.max(0, l.lost - dt * 2); if (l.lost > (l.dash ? 2 : 4.5)) { this.giveUp(l); break; }
        if (hyp(P.pos.x - l.x, P.pos.z - l.z) < 1.45 && Math.abs(P.pos.y - l.y) < 2 && ctx.vulnerable) { ctx.vulnerable = false; ctx.caught(l); } break;
      }
      case 'decoy': {
        const q = l.decoy, a = l.slot * 2.4, R = 1.9 + (l.slot >> 3) * 1.1, x = q.x + Math.sin(a) * R, z = q.z + Math.cos(a) * R; if (q.t <= 0) { l.state = 'home'; l.way = null; l.calm = 1.5; l.dash = false; l.bubble.t = 0; break; }
        if (hyp(x - l.x, z - l.z) > 0.5) { const los = l.deck === q.deck && this.sight(l.x, l.z, q.x, q.z); if (los) this.move(l, x, z, 10, dt); else this.follow(l, [q.x, q.z], 10, dt); } else l.v = 0; if (l.v < 1) l.h = wrap(l.h + wrap(Math.atan2(q.x - l.x, q.z - l.z) - l.h) * Math.min(1, dt * 8)); if (l.tsay < 0) { l.tsay = 1.6 + Math.random() * 2; if (this.list.filter((o) => o.bubble.t > 0 && o.bubble.kind === 'decoy').length < 2) l.bubble.say(this.pick(DECOY_SAY), 'decoy', 2.2); } break;
      }
      case 'daze': { l.hold -= dt; l.v = 0; const ox = l.x, oz = l.z, k = Math.exp(-dt * 4); l.x += l.kx * dt; l.z += l.kz * dt; l.kx *= k; l.kz *= k; this.keep(l, ox, oz, false); if (l.hold < 0) { l.state = 'home'; l.calm = 2; l.way = null; l.dash = false; } break; }
      case 'home': { const p = l.path[0], far = hyp(p[0] - l.x, p[1] - l.z); if (far < 2.2) { l.state = 'patrol'; l.wp = Math.min(1, l.path.length - 1); l.dir = 1; break; } if (far > 40 && d > 95 && hyp(p[0] - P.pos.x, p[1] - P.pos.z) > 95) { this.home(l); break; } if (far < 9 && this.sight(l.x, l.z, p[0], p[1])) this.move(l, p[0], p[1], 3.2, dt); else this.follow(l, p, 4.2, dt); break; }
    }
  }
  separate(dt, P) { const L = this.list; for (let i = 0; i < L.length; i++) { const a = L[i]; for (let j = i + 1; j < L.length; j++) { const b = L[j], dx = a.x - b.x, dz = a.z - b.z; if (Math.abs(dx) > 1 || Math.abs(dz) > 1) continue; const d = hyp(dx, dz) || 0.01; if (d < 0.95) { const q = ((0.95 - d) / d) * Math.min(0.5, dt * 6); a.x += dx * q; a.z += dz * q; b.x -= dx * q; b.z -= dz * q; } } if (a.state !== 'chase' && a.d < 3) { const dx = a.x - P.pos.x, dz = a.z - P.pos.z, d = hyp(dx, dz) || 0.01; if (d < 1.15) { const ox = a.x, oz = a.z; a.x += (dx / d) * (1.15 - d); a.z += (dz / d) * (1.15 - d); this.keep(a, ox, oz, false); } } } }
  /** 走路、跑步、揮手的肢體擺動 */
  pose(l, dt, t) {
    const { g, m, J, rig } = l, run = l.v > 4, amp = Math.min(1, l.v / (run ? 7 : 1)) * (run ? 0.95 : 0.5); l.sw = THREE.MathUtils.damp(l.sw || 0, amp, 10, dt || 0.016); l.ph += Math.min(l.v, 13) * dt * (run ? 1.25 : 4.2); const s = Math.sin(l.ph) * l.sw, excited = l.state === 'chase' || l.state === 'wave', cheer = l.state === 'decoy' && l.v < 1;
    g.position.set(l.x, l.y + Math.abs(Math.cos(l.ph)) * 0.06 * l.sw + (cheer ? Math.abs(Math.sin(t * 6 + l.i)) * 0.09 : 0), l.z); g.rotation.y = l.h; const lean = l.state === 'daze' ? -0.12 : run ? 0.17 : 0; m.rotation.x = THREE.MathUtils.damp(m.rotation.x, lean, 8, dt); m.rotation.z = J.leg_l ? (l.state === 'daze' ? Math.sin(t * 9) * 0.07 : 0) : Math.sin(l.ph) * 0.09 * l.sw + (excited ? Math.sin(t * 8) * 0.05 : 0);
    if (J.leg_l) J.leg_l.rotation.x = s; if (J.leg_r) J.leg_r.rotation.x = -s; if (J.head) { J.head.rotation.y = l.state === 'patrol' ? Math.sin(t * 0.7 + l.i * 1.7) * 0.35 : 0; J.head.rotation.x = l.state === 'decoy' ? 0.35 : 0; }
    const free = rig.arm_r && !rig.arm_r.prop && !rig.arm_r.raised ? 'arm_r' : 'arm_l'; // 空著的手負責揮手
    for (const [k, sg] of [['arm_l', -1], ['arm_r', 1]]) { const j = J[k]; if (!j) continue; const q = rig[k]; let x = sg * s * (q.prop ? 0.35 : 0.85), z = 0; if (q.raised) { x = excited ? -0.35 + Math.sin(t * 11 + l.i) * 0.45 : Math.sin(t * 2 + l.i) * 0.1; } else if (k === free && excited) { x = -2.55 + Math.sin(t * 10 + l.i) * 0.18; z = Math.sin(t * 10 + l.i) * 0.3; } else if (k === free && cheer) x = -1.2 + Math.sin(t * 5 + l.i) * 0.2; j.rotation.x = THREE.MathUtils.damp(j.rotation.x, x, 14, dt); j.rotation.z = THREE.MathUtils.damp(j.rotation.z, z, 14, dt); }
  }
  updateDecoys(dt, t) {
    for (const d of this.decoys) { const b = d.g.getObjectByName('bottle'), w = d.g.getObjectByName('wave'); if (d.fly > 0) { d.fly -= dt; const k = 1 - Math.max(0, d.fly) / 0.45; d.g.position.set(d.x0 + (d.x - d.x0) * k, d.y0 + (d.y - d.y0) * k + Math.sin(k * Math.PI) * 1.8, d.z0 + (d.z - d.z0) * k); b.rotation.x = (1 - k) * 9; w.visible = false; } else { d.t -= dt; d.g.position.set(d.x, d.y, d.z); b.rotation.set(0.12, t * 2.4, 0); b.position.y = 0.18 + Math.sin(t * 4) * 0.1; w.visible = true; const p = (t * 0.55) % 1; w.scale.setScalar(1 + p * (DECOY.radius - 1)); w.material.opacity = 0.7 * (1 - p); this.lure(d); d.g.scale.setScalar(Math.min(1, Math.max(0.01, d.t * 2.5))); if (d.t <= 0) this.scene.remove(d.g); } }
    if (this.decoys.some((d) => d.t <= 0)) this.decoys = this.decoys.filter((d) => d.t > 0);
  }
}
