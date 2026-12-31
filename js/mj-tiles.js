// 麻将牌的编号和拆牌。0–8 一到九万，9–17 一到九筒，18–26 一到九条，27–30 东南西北，31–33 中发白，34–41 花。
export const NUM = '一二三四五六七八九';
export const HONOR = '东南西北中发白';
export const FLOWER = '春夏秋冬梅兰竹菊';
export const tileName = (t) => (t < 27 ? NUM[t % 9] + '万筒条'[(t / 9) | 0] : t < 34 ? HONOR[t - 27] : FLOWER[t - 34]);
export const suitOf = (t) => (t < 27 ? (t / 9) | 0 : t < 34 ? 3 : 4);
export const numOf = (t) => (t % 9) + 1;
export const isEnd = (t) => t >= 27 || t % 9 === 0 || t % 9 === 8;
export const counts = (tiles) => {
  const c = new Array(34).fill(0);
  for (const t of tiles) if (t < 34) c[t]++;
  return c;
};
export const total = (c) => c.reduce((a, b) => a + b, 0);

/** 把手里的牌拆成 need 副加一对将，列出所有拆法：{ pair, sets: [{ t: 'c' 顺子 | 'p' 刻子, k }] }。 */
export function splits(c, need) {
  const out = [];
  if (total(c) !== need * 3 + 2) return out;
  const w = c.slice();
  const sets = [];
  let pair = -1;
  const go = (i) => {
    while (i < 34 && !w[i]) i++;
    if (i === 34) { out.push({ pair, sets: sets.slice() }); return; }
    if (w[i] >= 3) { w[i] -= 3; sets.push({ t: 'p', k: i }); go(i); sets.pop(); w[i] += 3; }
    if (w[i] >= 2 && pair < 0) { w[i] -= 2; pair = i; go(i); pair = -1; w[i] += 2; }
    if (i < 27 && i % 9 < 7 && w[i + 1] && w[i + 2]) {
      w[i]--; w[i + 1]--; w[i + 2]--;
      sets.push({ t: 'c', k: i });
      go(i);
      sets.pop();
      w[i]++; w[i + 1]++; w[i + 2]++;
    }
  };
  go(0);
  return out;
}
export const sevenPairs = (c) => total(c) === 14 && c.every((n) => n % 2 === 0);
const ORPHANS = [0, 8, 9, 17, 18, 26, 27, 28, 29, 30, 31, 32, 33];
export const thirteen = (c) => total(c) === 14 && ORPHANS.every((k) => c[k]) && ORPHANS.reduce((n, k) => n + c[k], 0) === 14;

// ---------- 还差几张 ----------
// 每一门牌先算好：成了 m 副、有没有将，最多还能有几个搭子。算过的记下来。
const NONE = -9;
const memo = new Map();
function suitTable(cs, runs, pairs) {
  let key = (runs ? 1 : 2) * 1024 + pairs; // pairs：哪些点数可以做将
  for (const n of cs) key = key * 5 + n;
  let T = memo.get(key);
  if (T) return T;
  T = new Int8Array(12).fill(NONE);
  const i = cs.findIndex((n) => n > 0);
  if (i < 0) T[0] = 0;
  else {
    const w = cs.slice();
    const take = (list, dm, dt, dp) => {
      for (const j of list) if (!w[j]) { return; } else w[j]--;
      const U = suitTable(w, runs, pairs);
      for (const j of list) w[j]++;
      for (let m = 0; m + dm < 6; m++) for (let p = 0; p + dp < 2; p++) {
        const v = U[m * 2 + p];
        if (v !== NONE && v + dt > T[(m + dm) * 2 + p + dp]) T[(m + dm) * 2 + p + dp] = v + dt;
      }
    };
    const n = cs[i];
    take([i], 0, 0, 0);
    if (n >= 3) take([i, i, i], 1, 0, 0);
    if (n >= 2) { take([i, i], 0, 1, 0); if ((pairs >> i) & 1) take([i, i], 0, 0, 1); }
    if (runs) {
      if (cs[i + 1] && cs[i + 2]) take([i, i + 1, i + 2], 1, 0, 0);
      if (cs[i + 1]) take([i, i + 1], 0, 1, 0);
      if (cs[i + 2]) take([i, i + 2], 0, 1, 0);
    }
  }
  memo.set(key, T);
  return T;
}
const ANY = 511;
export const JIANG = 0b010010010; // 二五八
/** 离 need 副加一对将还差几张。0 = 已经成了，1 = 听牌。keep(门) 为假的牌当作没有。 */
export function away(c, need, keep = null, pairs = ANY) {
  let cur = new Int8Array(12).fill(NONE);
  cur[0] = 0;
  let n = 0;
  for (let s = 0; s < 4; s++) {
    if (keep && !keep[s]) continue;
    const part = c.slice(s * 9, s === 3 ? 34 : s * 9 + 9);
    let sum = 0;
    for (const x of part) sum += x;
    if (!sum) continue;
    n += sum;
    const T = suitTable(part, s < 3, pairs);
    const next = new Int8Array(12).fill(NONE);
    for (let a = 0; a < 12; a++) {
      if (cur[a] === NONE) continue;
      for (let b = 0; b < 12; b++) {
        if (T[b] === NONE || ((a & 1) && (b & 1))) continue;
        const m = Math.min(5, (a >> 1) + (b >> 1));
        const i = m * 2 + ((a | b) & 1);
        if (cur[a] + T[b] > next[i]) next[i] = cur[a] + T[b];
      }
    }
    cur = next;
  }
  let best = 99;
  for (let i = 0; i < 12; i++) {
    if (cur[i] === NONE) continue;
    const m = Math.min(i >> 1, need);
    const p = i & 1;
    const t = Math.min(cur[i], need - m);
    const b = need - m - t;
    const q = 1 - p;
    const rest = n - 3 * m - 2 * t - 2 * p;
    best = Math.min(best, t + 3 * b + 2 * q - Math.min(rest, b + q));
  }
  return best;
}
export function awayPungs(c, need, keep = null) {
  let three = 0, two = 0, one = 0;
  c.forEach((n, k) => { if (keep && !keep[k < 27 ? (k / 9) | 0 : 3]) return; if (n >= 3) three++; else if (n === 2) two++; else if (n) one++; });
  one += Math.max(0, three - need);
  three = Math.min(three, need);
  const blocks = need + 1 - three; // 还缺的刻子和将
  const use = Math.min(two, blocks);
  const left = blocks - use;
  one += two - use;
  // 有一个对子拿去做将，其余的对子各差一张
  return use ? use - 1 + left * 3 - Math.min(one, left) : (blocks - 1) * 3 + 2 - Math.min(one, blocks);
}
export const awayPairs = (c, keep = null) => {
  let p = 0, n = 0;
  c.forEach((x, k) => { if (keep && !keep[k < 27 ? (k / 9) | 0 : 3]) return; p += x >> 1; n += x & 1; });
  p = Math.min(7, p);
  return 7 - p + Math.max(0, 7 - p - n);
};
export const awayThirteen = (c) => 14 - ORPHANS.reduce((n, k) => n + (c[k] ? 1 : 0), 0) - (ORPHANS.some((k) => c[k] > 1) ? 1 : 0);

// 组合龙：147、258、369 分在三门里，一共六种。
export const KNIT = [[0, 1, 2], [0, 2, 1], [1, 0, 2], [1, 2, 0], [2, 0, 1], [2, 1, 0]].map((p) => p.flatMap((r, s) => [0, 3, 6].map((x) => s * 9 + r + x)));
