// 隊伍規則：人數上限、代表色、同步頻率、開局隊形、競速獎金，以及合作搶劫的分紅、救援與鑽庫加速
export const MAX = 6, COLORS = ['#ff3f8e', '#12c2e9', '#ffb300', '#00c781', '#a855f7', '#ff6b35'];
/** 國道衝刺賽名次獎金（第 1～6 名） */
export const PRIZES = [1000, 650, 450, 300, 220, 150];
/** 狀態封包間隔（毫秒）：四人以內 20 Hz，五、六人約 15 Hz，減輕房主轉送量 */
export const sendGap = (n) => (n > 4 ? 65 : 50);
/** 開局 2 列 × 3 排：[往右, 往後] 公尺；剛好站在兩台起始車中間，不會卡進車身 */
export const formation = (i) => [i % 2 ? 0.6 : -0.6, Math.floor(i / 2) * 1.6];

// ---------- 合作搶劫 ----------
const EVEN = [[100], [50, 50], [40, 30, 30], [25, 25, 25, 25], [20, 20, 20, 20, 20], [20, 20, 15, 15, 15, 15]], STEP = 5, size = (n) => Math.max(1, Math.min(MAX, n | 0));
/** 預設分紅（%）：全是 5 的倍數，總和 100 */
export const evenShares = (n) => [...EVEN[size(n) - 1]];
/** 每人分紅下限（%）：四人以內 15，五、六人 10 */
export const minShare = (n) => (n > 4 ? 10 : 15);
/** 把第 i 人的分紅加減一格（dir 為 1 或 -1），差額由其他人吸收；做不到就原樣傳回 */
export function shiftShare(list, i, dir) {
  const out = [...list], low = minShare(out.length), rest = out.map((v, k) => k).filter((k) => k !== i); if (!rest.length || !(i in out)) return out;
  if (dir > 0) { const from = rest.filter((k) => out[k] - STEP >= low).sort((a, b) => out[b] - out[a] || b - a)[0]; if (from !== undefined) { out[from] -= STEP; out[i] += STEP; } } else if (out[i] - STEP >= low) { const to = rest.sort((a, b) => out[a] - out[b] || a - b)[0]; out[i] -= STEP; out[to] += STEP; }
  return out;
}
/** 收到的分紅表是否合法：人數相符、5 的倍數、不低於下限、總和剛好 100 */
export const validShares = (list, n) => Array.isArray(list) && list.length === n && n >= 1 && n <= MAX && list.every((v) => Number.isInteger(v) && v % STEP === 0 && v >= minShare(n)) && list.reduce((a, b) => a + b, 0) === 100;
/** 團隊救援次數：四人以內 2 次，五、六人 3 次 */
export const teamLives = (n) => (n > 4 ? 3 : 2);
/** 同時在光圈裡鑽庫的加速倍率：1、1.5、1.75，四人以上 2 */
export const crackRate = (n) => [0, 1, 1.5, 1.75, 2][Math.max(0, Math.min(4, n | 0))];
