// 以 Canvas 即時產生的貼圖（不需外部圖檔）
import * as THREE from 'three';
import { rng } from './geo.js';

export const FONT = '"Noto Sans TC","Microsoft JhengHei","PingFang TC",sans-serif';
export const canvas = (w, h = w) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d')]; };
export function tex(c, { srgb = true, repeat = false, aniso = 8 } = {}) {
  const t = new THREE.CanvasTexture(c);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = aniso; return t;
}
function speckle(g, w, h, n, colors, r, size = 2) { for (let i = 0; i < n; i++) { g.fillStyle = colors[(r() * colors.length) | 0]; g.fillRect(r() * w, r() * h, 1 + r() * size, 1 + r() * size); } }

export function asphalt() {
  const [c, g] = canvas(256), r = rng(11);
  g.fillStyle = '#56585c'; g.fillRect(0, 0, 256, 256);
  speckle(g, 256, 256, 5200, ['#4c4e52', '#5f6166', '#696b70', '#505256', '#5a5c60'], r, 2);
  g.globalAlpha = 0.16; for (let i = 0; i < 7; i++) { g.fillStyle = r() > 0.5 ? '#3c3e42' : '#74767a'; g.beginPath(); g.ellipse(r() * 256, r() * 256, 12 + r() * 26, 8 + r() * 16, r() * 3, 0, 7); g.fill(); }
  return tex(c, { repeat: true });
}
export function pavers() { // 延平老街：磚紅＋石板鋪面
  const [c, g] = canvas(512), r = rng(5);
  g.fillStyle = '#8d8074'; g.fillRect(0, 0, 512, 512);
  for (let y = 0; y < 16; y++) for (let x = -1; x < 8; x++) {
    const ox = (y % 2) * 32, edge = x === 0 && !(y % 2);
    const l = 40 + r() * 11, red = r() > 0.16;
    g.fillStyle = red ? `hsl(${13 + r() * 7},${30 + r() * 12}%,${l}%)` : `hsl(34,12%,${58 + r() * 8}%)`;
    g.fillRect(x * 64 + ox + 1.5, y * 32 + 1.5, 61, 29);
    if (edge) { g.fillStyle = 'rgba(255,255,255,.05)'; g.fillRect(x * 64 + ox, y * 32, 61, 6); }
  }
  speckle(g, 512, 512, 2600, ['rgba(0,0,0,.09)', 'rgba(255,255,255,.08)'], r, 3);
  return tex(c, { repeat: true });
}
export function concrete(base = '#b9b4aa') {
  const [c, g] = canvas(256), r = rng(23);
  g.fillStyle = base; g.fillRect(0, 0, 256, 256);
  speckle(g, 256, 256, 2600, ['rgba(0,0,0,.06)', 'rgba(255,255,255,.08)', 'rgba(90,80,60,.06)'], r, 3);
  g.strokeStyle = 'rgba(0,0,0,.14)'; g.lineWidth = 2;
  for (let i = 0; i <= 4; i++) { g.beginPath(); g.moveTo(i * 64, 0); g.lineTo(i * 64, 256); g.moveTo(0, i * 64); g.lineTo(256, i * 64); g.stroke(); }
  return tex(c, { repeat: true });
}
export function grain() { // 地表細節
  const [c, g] = canvas(256), r = rng(31);
  g.fillStyle = '#e6e6e6'; g.fillRect(0, 0, 256, 256);
  speckle(g, 256, 256, 9000, ['#d2d2d2', '#f6f6f6', '#c8c8c8', '#ececec', '#ffffff'], r, 3);
  return tex(c, { repeat: true });
}
export function leaves() { // 枝葉貼圖：左側一條純白給樹幹，其餘是帶透明的葉叢
  const [c, g] = canvas(256), r = rng(612);
  g.clearRect(0, 0, 256, 256); g.fillStyle = '#fff'; g.fillRect(0, 0, 26, 256);
  for (let i = 0; i < 330; i++) {
    const a = r() * 6.28, d = Math.sqrt(r()) * 88, x = 146 + Math.cos(a) * d * 1.05, y = 128 + Math.sin(a) * d * 1.18, v = (120 + r() * 135) | 0, l = 9 + r() * 9;
    g.save(); g.translate(x, y); g.rotate(a + (r() - 0.5) * 2); g.fillStyle = `rgb(${v},${v},${(v * 0.9) | 0})`; g.beginPath(); g.moveTo(-l, 0); g.quadraticCurveTo(0, -l * 0.62, l, 0); g.quadraticCurveTo(0, l * 0.62, -l, 0); g.fill(); g.strokeStyle = 'rgba(40,50,30,.35)'; g.lineWidth = 1; g.beginPath(); g.moveTo(-l, 0); g.lineTo(l, 0); g.stroke(); g.restore();
  }
  return tex(c);
}
export function crop(kind) {
  const [c, g] = canvas(256), r = rng(40 + kind);
  const pal = [['#6d5a3c', '#5f8f35', '#79a944'], ['#5a4a33', '#7fae4d', '#a5c96b'], ['#7b9a3b', '#9bb44a', '#b7c65b']][kind];
  g.fillStyle = pal[0]; g.fillRect(0, 0, 256, 256);
  for (let y = 0; y < 8; y++) for (let i = 0; i < 90; i++) {
    g.fillStyle = r() > 0.5 ? pal[1] : pal[2]; g.beginPath(); g.ellipse(r() * 256, y * 32 + 16 + (r() - 0.5) * 15, 3 + r() * 5, 2 + r() * 4, r() * 3, 0, 7); g.fill();
  }
  return tex(c, { repeat: true });
}
export function waterNormal() {
  const S = 256, [c, g] = canvas(S), im = g.createImageData(S, S), h = new Float32Array(S * S), r = rng(77), waves = [];
  for (let i = 0; i < 26; i++) waves.push([Math.round((r() - 0.5) * 18), Math.round((r() - 0.5) * 18), r() * 6.28, 0.4 + r()]);
  const T = (Math.PI * 2) / S;
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) { let v = 0; for (const [a, b, p, q] of waves) v += Math.sin((x * a + y * b) * T + p) * q; h[y * S + x] = v; }
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const dx = h[y * S + ((x + 1) % S)] - h[y * S + ((x + S - 1) % S)], dy = h[((y + 1) % S) * S + x] - h[((y + S - 1) % S) * S + x], i = (y * S + x) * 4;
    im.data[i] = 128 - dx * 16; im.data[i + 1] = 128 - dy * 16; im.data[i + 2] = 235; im.data[i + 3] = 255;
  }
  g.putImageData(im, 0, 0);
  return tex(c, { srgb: false, repeat: true });
}
export function silvergrass() { // 甜根子草：細長葉＋銀白花穗
  const [c, g] = canvas(256), r = rng(9);
  for (let i = 0; i < 46; i++) {
    const x = 128 + (r() - 0.5) * 90, tx = x + (r() - 0.5) * 110, h = 90 + r() * 70;
    g.strokeStyle = `hsl(${74 + r() * 18},${26 + r() * 14}%,${38 + r() * 18}%)`; g.lineWidth = 2 + r() * 1.6;
    g.beginPath(); g.moveTo(x, 256); g.quadraticCurveTo(x, 256 - h * 0.7, tx, 256 - h); g.stroke();
  }
  for (let i = 0; i < 15; i++) {
    const x = 128 + (r() - 0.5) * 80, tx = x + (r() - 0.35) * 80, ty = 14 + r() * 60;
    g.strokeStyle = '#b9b48c'; g.lineWidth = 1.8; g.beginPath(); g.moveTo(x, 256); g.quadraticCurveTo(x, 130, tx, ty + 40); g.stroke();
    for (let k = 0; k < 90; k++) { const t = r(), s = Math.sin(t * Math.PI) * 10 + 2; g.strokeStyle = `rgba(${245 + r() * 10},${240 + r() * 12},${228 + r() * 20},.85)`; g.lineWidth = 1.4; const px = tx - 7 + t * 14, py = ty + t * 62; g.beginPath(); g.moveTo(px, py); g.lineTo(px + (r() - 0.3) * s * 1.6, py - r() * 10); g.stroke(); }
  }
  return tex(c);
}
export function glow(inner = 'rgba(255,255,255,1)', outer = 'rgba(255,255,255,0)') {
  const [c, g] = canvas(128), k = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  k.addColorStop(0, inner); k.addColorStop(0.35, inner.replace(/[\d.]+\)$/, '.35)')); k.addColorStop(1, outer);
  g.fillStyle = k; g.fillRect(0, 0, 128, 128); return tex(c);
}
export function label(text, { bg = '#0b7a4b', fg = '#fff', border = '#fff', size = 54, sub = '' } = {}) {
  const [c, g] = canvas(8); g.font = `700 ${size}px ${FONT}`;
  const w = Math.ceil(g.measureText(text).width) + 56, h = size * 1.55 + (sub ? size * 0.5 : 0);
  c.width = w; c.height = Math.ceil(h);
  g.fillStyle = bg; g.beginPath(); g.roundRect(3, 3, w - 6, c.height - 6, 14); g.fill();
  g.strokeStyle = border; g.lineWidth = 4; g.beginPath(); g.roundRect(8, 8, w - 16, c.height - 16, 10); g.stroke();
  g.fillStyle = fg; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = `700 ${size}px ${FONT}`; g.fillText(text, w / 2, size * 0.82);
  if (sub) { g.font = `500 ${size * 0.38}px ${FONT}`; g.fillText(sub, w / 2, size * 1.6); }
  const t = tex(c); t.userData = { aspect: w / c.height }; return t;
}

/** 街屋立面圖集：1024² ── 左:樓層立面、右上:店面、右中:側牆、下:橫招／直招，右下角為純白區 */
export const ATLAS = { facade: [0, 0, 512, 880], shop: [512, 0, 512, 300], side: [512, 300, 512, 480], sign: [0, 890, 512, 84], vsign: [520, 790, 74, 226], plain: [1000, 1000, 16, 16] };
export function uvRect([x, y, w, h]) { return [x / 1024, 1 - (y + h) / 1024, (x + w) / 1024, 1 - y / 1024]; }

export function facadeAtlas(style, seed) {
  const [c, g] = canvas(1024), [e, k] = canvas(1024), r = rng(seed);
  g.fillStyle = '#fff'; g.fillRect(0, 0, 1024, 1024); k.fillStyle = '#000'; k.fillRect(0, 0, 1024, 1024);
  const floors = style.floors - 1, [fx, fy, fw, fh] = ATLAS.facade;
  // 牆面底材
  const wall = (x, y, w, h) => {
    g.fillStyle = style.wall; g.fillRect(x, y, w, h);
    const tw = style.brick ? 22 : 14, th = style.brick ? 9 : 14;
    for (let j = 0; j < h / th; j++) for (let i = -1; i < w / tw; i++) {
      const ox = style.brick && j % 2 ? tw / 2 : 0, px = Math.max(x, x + i * tw + ox), pe = Math.min(x + w, x + (i + 1) * tw + ox - 1);
      if (pe > px) { g.fillStyle = r() > 0.5 ? `rgba(255,255,255,${r() * 0.13})` : `rgba(0,0,0,${r() * 0.09})`; g.fillRect(px, y + j * th, pe - px, th - 1); }
    }
    for (let i = 0; i < 9; i++) { const sx = x + r() * w, sy = y + r() * h * 0.6, gr = g.createLinearGradient(0, sy, 0, sy + 130); gr.addColorStop(0, 'rgba(50,45,35,.16)'); gr.addColorStop(1, 'rgba(50,45,35,0)'); g.fillStyle = gr; g.fillRect(sx, sy, 5 + r() * 16, Math.min(130, y + h - sy)); }
  };
  const windowAt = (x, y, w, h, grille) => {
    g.fillStyle = style.trim; g.fillRect(x - 7, y - 7, w + 14, h + 14);
    const gr = g.createLinearGradient(x, y, x + w, y + h); gr.addColorStop(0, '#31434f'); gr.addColorStop(0.5, '#6d8794'); gr.addColorStop(1, '#2b3a45'); g.fillStyle = gr; g.fillRect(x, y, w, h);
    if (r() > 0.45) { g.fillStyle = ['rgba(240,226,200,.55)', 'rgba(190,205,215,.5)', 'rgba(220,190,170,.5)'][(r() * 3) | 0]; g.fillRect(x, y, w * (0.25 + r() * 0.3), h); }
    g.strokeStyle = '#dfe3e4'; g.lineWidth = 4; g.strokeRect(x, y, w, h); g.beginPath(); g.moveTo(x + w / 2, y); g.lineTo(x + w / 2, y + h); g.stroke();
    if (grille) { g.strokeStyle = grille; g.lineWidth = 3; for (let i = 0; i <= 8; i++) { g.beginPath(); g.moveTo(x - 4 + (i * (w + 8)) / 8, y - 5); g.lineTo(x - 4 + (i * (w + 8)) / 8, y + h + 5); g.stroke(); } for (let i = 0; i <= 3; i++) { g.beginPath(); g.moveTo(x - 6, y + (i * h) / 3); g.lineTo(x + w + 6, y + (i * h) / 3); g.stroke(); } }
    g.fillStyle = 'rgba(0,0,0,.24)'; g.fillRect(x - 9, y + h + 7, w + 18, 6);
    if (r() > 0.42) { k.fillStyle = ['#ffcf87', '#ffe2ad', '#cfe3ff', '#ffbd6e'][(r() * 4) | 0]; k.globalAlpha = 0.55 + r() * 0.45; k.fillRect(x, y, w, h); k.globalAlpha = 1; k.fillStyle = '#000'; k.fillRect(x + w / 2 - 2, y, 4, h); }
  };
  wall(fx, fy, fw, fh);
  const H = fh / Math.max(1, floors);
  for (let f = 0; f < floors; f++) {
    const y = fy + f * H, n = style.bays;
    g.fillStyle = style.trim; g.fillRect(0, y + H - 16, fw, 12); g.fillStyle = 'rgba(0,0,0,.18)'; g.fillRect(0, y + H - 4, fw, 4);
    for (let i = 0; i < n; i++) { const bw = fw / n, w = bw * 0.66, h = Math.min(H * 0.52, 230); windowAt(i * bw + (bw - w) / 2, y + (H - h) * 0.42, w, h, style.grille && r() > 0.35 ? style.grille : null); }
  }
  // 店面
  const [sx, sy, sw, sh] = ATLAS.shop;
  g.fillStyle = '#3b3833'; g.fillRect(sx, sy, sw, sh);
  if (style.shutter) { g.fillStyle = '#9aa3a8'; g.fillRect(sx + 20, sy + 20, 300, sh - 24); g.fillStyle = 'rgba(0,0,0,.16)'; for (let i = 0; i < 24; i++) g.fillRect(sx + 20, sy + 20 + i * 12, 300, 3); windowAt(sx + 350, sy + 40, 130, 200, null); }
  else {
    const gr = g.createLinearGradient(0, sy, 0, sy + sh); gr.addColorStop(0, '#e9c889'); gr.addColorStop(1, '#7a5b3a'); g.fillStyle = gr; g.fillRect(sx + 16, sy + 22, sw - 32, sh - 26);
    for (let j = 0; j < 3; j++) for (let i = 0; i < 15; i++) { g.fillStyle = `hsl(${r() * 360},45%,${42 + r() * 25}%)`; g.fillRect(sx + 28 + i * 30.5, sy + 74 + j * 70 + r() * 8, 22, 34 + r() * 14); }
    g.fillStyle = '#5a4430'; for (let j = 0; j < 3; j++) g.fillRect(sx + 20, sy + 122 + j * 70, sw - 40, 7);
    k.fillStyle = '#ffcc85'; k.globalAlpha = 0.75; k.fillRect(sx + 16, sy + 22, sw - 32, sh - 26); k.globalAlpha = 1;
    g.fillStyle = '#2d2a27'; g.fillRect(sx + sw / 2 - 4, sy + 22, 8, sh);
  }
  // 側牆
  const [wx, wy, ww, wh] = ATLAS.side; wall(wx, wy, ww, wh); g.fillStyle = 'rgba(120,112,98,.28)'; g.fillRect(wx, wy, ww, wh);
  for (let i = 0; i < 3; i++) if (r() > 0.3) windowAt(wx + 70 + i * 150, wy + 60 + ((r() * 2) | 0) * 180, 60, 80, null);
  // 招牌
  const [hx, hy, hw, hh] = ATLAS.sign; g.fillStyle = style.sign[0]; g.fillRect(hx, hy, hw, hh); g.strokeStyle = style.sign[1]; g.lineWidth = 5; g.strokeRect(hx + 7, hy + 7, hw - 14, hh - 14);
  const write = (cx, col, a) => { cx.globalAlpha = a; cx.fillStyle = col; cx.textAlign = 'center'; cx.textBaseline = 'middle'; cx.font = `800 52px ${FONT}`; cx.fillText(style.shop, hx + hw / 2, hy + hh / 2 + 3, hw - 40); cx.font = `800 44px ${FONT}`; const [vx, vy, vw, vh] = ATLAS.vsign, t = [...style.vsign]; t.forEach((ch, i) => cx.fillText(ch, vx + vw / 2, vy + (vh * (i + 0.55)) / t.length)); cx.globalAlpha = 1; };
  const [vx, vy, vw, vh] = ATLAS.vsign; g.fillStyle = style.sign[2] || style.sign[0]; g.fillRect(vx, vy, vw, vh); g.strokeStyle = '#fff'; g.lineWidth = 4; g.strokeRect(vx + 4, vy + 4, vw - 8, vh - 8);
  write(g, style.sign[1], 1); k.fillStyle = style.sign[0]; k.globalAlpha = 0.5; k.fillRect(hx, hy, hw, hh); k.fillRect(vx, vy, vw, vh); write(k, '#fff4d8', 0.9);
  g.fillStyle = '#fff'; g.fillRect(990, 990, 34, 34); k.fillStyle = '#000'; k.fillRect(990, 990, 34, 34);
  return { map: tex(c), emissive: tex(e) };
}
