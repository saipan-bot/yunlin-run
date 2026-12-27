// 中繼通道：兩台裝置無法直接對接時，改由公開的 MQTT 伺服器（加密 WebSocket）轉送房間訊息
// 零相依，只實作 MQTT 3.1.1 用得到的部分：CONNECT、SUBSCRIBE、PUBLISH（QoS 0）、PINGREQ、DISCONNECT
export const BROKERS = ['wss://broker.emqx.io:8084/mqtt', 'wss://broker.hivemq.com:8884/mqtt'];
const enc = new TextEncoder(), dec = new TextDecoder(), NONE = new Uint8Array(0), MAXLEN = 16384, KEEP = 45, GAP = 110; // 公開伺服器每條連線每秒只收約 10 則，多的會直接丟掉，所以固定每 0.11 秒打包送一次
const PING = new Uint8Array([0xc0, 0]), BYE = new Uint8Array([0xe0, 0]);
const str = (s) => { const b = enc.encode(s); return [b.length >> 8, b.length & 255, ...b]; };

/** 組一個封包：表頭、可變長度的剩餘長度、內容 */
export function pack(head, body) {
  const h = [head]; let n = body.length; do { const b = n & 127; n >>= 7; h.push(n ? b | 128 : b); } while (n);
  const out = new Uint8Array(h.length + body.length); out.set(h); out.set(body, h.length); return out;
}
/** 拆封包：一個訊框可能有好幾個，也可能只有半個。傳回 [[表頭, 內容]…, 剩下的位元組] */
export function unpack(buf) {
  const list = []; let i = 0;
  while (i + 2 <= buf.length) {
    let n = 0, k = 1, j = i + 1, b;
    do { if (j >= buf.length) return [list, buf.slice(i)]; if (j - i > 4) throw new Error('mqtt length'); b = buf[j++]; n += (b & 127) * k; k *= 128; } while (b & 128);
    if (n > MAXLEN * 4) throw new Error('mqtt size'); if (j + n > buf.length) break;
    list.push([buf[i], buf.subarray(j, j + n)]); i = j + n;
  }
  return [list, buf.slice(i)];
}

/** 連到其中一台中繼伺服器；斷線會自己重連 */
class Link {
  constructor(url, topic, cb) { Object.assign(this, { url, topic, cb, head: Uint8Array.from(str(topic)), up: false, closed: false, tries: 0, heard: 0, asked: 0, ws: null, out: [], next: 0, timer: 0 }); this.open(); }
  open() {
    clearTimeout(this.retry); if (this.closed) return; let ws, rest = NONE; try { ws = this.ws = new WebSocket(this.url, 'mqtt'); } catch { ws = this.ws = null; return this.lost(null); }
    ws.binaryType = 'arraybuffer'; clearTimeout(this.guard); this.guard = setTimeout(() => this.lost(ws), 6000);
    ws.onopen = () => { const id = Array.from(crypto.getRandomValues(new Uint8Array(8)), (b) => b.toString(16).padStart(2, '0')).join(''); ws.send(pack(0x10, [...str('MQTT'), 4, 2, 0, KEEP, ...str('yr' + id)])); };
    ws.onmessage = (e) => {
      if (this.ws !== ws || !(e.data instanceof ArrayBuffer)) return; this.heard = performance.now(); let list; const d = new Uint8Array(e.data);
      try { let all = d; if (rest.length) { all = new Uint8Array(rest.length + d.length); all.set(rest); all.set(d, rest.length); } [list, rest] = unpack(all); } catch { return this.lost(ws); }
      for (const [h, b] of list) if (this.ws === ws) this.got(ws, h, b);
    };
    ws.onclose = ws.onerror = () => this.lost(ws);
  }
  got(ws, h, b) {
    const type = h >> 4;
    if (type === 2) { if (b[1] !== 0) return this.lost(ws); ws.send(pack(0x82, [0, 1, ...str(this.topic), 0])); }
    else if (type === 9) {
      if (b[2] & 0x80) return this.lost(ws); clearTimeout(this.guard); this.up = true; this.tries = 0; this.asked = 0; clearInterval(this.beat); this.beat = setInterval(() => this.ping(ws), 20000); this.cb.up(this);
    } else if (type === 3) { // 不收「保留訊息」：那是以前留下來的，不是房間現況
      if (h & 1) return; const n = (b[0] << 8) | b[1], at = 2 + n + (h & 6 ? 2 : 0); if (b.length - at > MAXLEN || at > b.length) return; let m; try { m = JSON.parse(dec.decode(b.subarray(at))); } catch { return; } for (const x of Array.isArray(m) ? m.slice(0, 200) : [m]) if (!this.closed) this.cb.data(x, this);
    }
  }
  /** 上一次問候到現在什麼都沒收到，就當作斷線 */
  ping(ws) { if (this.ws !== ws) return; if (this.asked && this.heard < this.asked) return this.lost(ws); this.asked = performance.now(); if (ws.readyState === 1) ws.send(PING); }
  lost(ws) {
    if (this.closed || this.ws !== ws) return; this.ws = null; this.out = []; clearTimeout(this.guard); clearInterval(this.beat); try { ws?.close(); } catch { /* 已經關了 */ }
    this.up = false; clearTimeout(this.retry); this.retry = setTimeout(() => this.open(), Math.min(30000, 1500 * 2 ** this.tries++)); this.cb.down(this);
  }
  /** 分頁回到前景：斷了就立刻重連，看起來還連著就問一聲確認 */
  wake() {
    const ws = this.ws; if (!ws || ws.readyState > 1) { this.tries = 0; if (ws) this.lost(ws); this.tries = 0; return this.open(); }
    if (!this.up) return; const t = (this.asked = performance.now()); ws.send(PING); setTimeout(() => { if (this.ws === ws && this.heard < t) { this.tries = 0; this.lost(ws); this.open(); } }, 4000);
  }
  /** key：同一種位置訊息只留最新一筆；沒有 key 的指令一則都不丟 */
  send(p, key) {
    const ws = this.ws; if (!this.up || ws?.readyState !== 1 || ws.bufferedAmount > (key ? 20000 : 200000)) return; if (key) this.out = this.out.filter((o) => o.key !== key); this.out.push({ p, key });
    const wait = this.next - performance.now(); if (wait <= 0) this.flush(); else this.timer ||= setTimeout(() => this.flush(), wait);
  }
  /** 把等著送的訊息包成一則；一包裝不下就留到下一輪 */
  flush() {
    clearTimeout(this.timer); this.timer = 0; const ws = this.ws, o = this.out; if (!this.up || ws?.readyState !== 1 || !o.length) return; let n = 0, size = this.head.length + 1; while (n < o.length && (!n || size + o[n].p.length + 1 <= MAXLEN)) size += o[n++].p.length + 1;
    const b = new Uint8Array(size); b.set(this.head); let at = this.head.length; o.splice(0, n).forEach(({ p }, i) => { b[at++] = i ? 44 : 91; b.set(p, at); at += p.length; }); b[at] = 93; ws.send(pack(0x30, b)); // 44 逗號、91 與 93 是中括號
    this.next = performance.now() + GAP; if (o.length) this.timer = setTimeout(() => this.flush(), GAP);
  }
  close() { this.flush(); this.closed = true; this.up = false; clearTimeout(this.guard); clearTimeout(this.retry); clearInterval(this.beat); const ws = this.ws; this.ws = null; if (!ws) return; try { if (ws.readyState === 1) ws.send(BYE); ws.close(); } catch { /* 已經關了 */ } }
}

/**
 * 房間的中繼：房主兩台伺服器都聽，隊友先用主用的，連不上或一直沒聽到房主才加開備用的。
 * 這樣就算兩邊的網路各擋掉一台，也還碰得到面。
 */
export class Relay {
  constructor(topic, both, { data, up }) {
    this.topic = topic; this.both = both; this.links = []; this.failed = new Set(); this.home = null; this.cb = { data, up: (l) => this.risen(l, up), down: (l) => this.fell(l) };
    this.ready = new Promise((ok, no) => { this.ok = ok; this.no = no; }); this.ready.catch(() => {}); this.add(0); if (both) this.add(1);
  }
  get up() { return this.links.some((l) => l.up); }
  /** 每一台都試過而且都連不上 */
  get dead() { return !this.up && this.failed.size === BROKERS.length; }
  add(i) { if (this.closed || !BROKERS[i] || this.links.some((l) => l.url === BROKERS[i])) return; const l = new Link(BROKERS[i], this.topic, this.cb); this.links.push(l); }
  risen(l, up) { this.failed.delete(l.url); this.ok(); if (!this.both) setTimeout(() => { if (!this.home) this.add(1); }, 4000); up(l); }
  fell(l) { this.failed.add(l.url); if (!this.both) queueMicrotask(() => { this.home = null; this.add(0); this.add(1); }); if (this.dead) this.no(new Error('relay')); }
  /** 隊友聽到房主了：留下這一台，其他的收掉 */
  settle(l) { if (this.both || this.home === l || !l.up) return; this.home = l; for (const o of this.links) if (o !== l) o.close(); this.links = [l]; }
  /** to：只送到指定的幾台；bulk：位置這類只要最新一筆的訊息，塞車時直接放棄 */
  send(m, to = this.links, bulk = false) { if (!to.some((l) => l.up)) return; const p = enc.encode(JSON.stringify(m)); if (p.length < MAXLEN - 200) for (const l of to) l.send(p, bulk ? m.u + m.t : ''); }
  /** 要離開了：不等下一輪，馬上送出 */
  flush() { for (const l of this.links) l.flush(); }
  wake() { for (const l of this.links) l.wake(); }
  close() { this.closed = true; for (const l of this.links) l.close(); this.links = []; }
}
