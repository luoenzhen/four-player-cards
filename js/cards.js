// 牌和洗牌。点数 r：2–14（A = 14），小怪 16，大怪 17。花色 s：s h c d，怪为 j。

export const SJ = 16;
export const BJ = 17;
export const SUIT_NAME = { s: '黑桃', h: '红桃', c: '梅花', d: '方块' };
export const rankName = (r) => ({ 11: 'J', 12: 'Q', 13: 'K', 14: 'A', 16: '小怪', 17: '大怪' })[r] || String(r);
export const cardName = (c) => (c.s === 'j' ? rankName(c.r) : SUIT_NAME[c.s] + rankName(c.r));
export const pointsOf = (c) => (c.r === 5 ? 5 : c.r === 10 || c.r === 13 ? 10 : 0);
export const sumPoints = (cards) => cards.reduce((n, c) => n + pointsOf(c), 0);

/** 新拆的牌：按花色、点数排好。id 就是它在新牌里的位置。 */
export function newDeck(decks) {
  const out = [];
  for (let d = 0; d < decks; d++) {
    for (const s of ['s', 'h', 'c', 'd']) for (let r = 2; r <= 14; r++) out.push({ id: out.length, r, s });
    out.push({ id: out.length, r: SJ, s: 'j' }, { id: out.length + 1, r: BJ, s: 'j' });
  }
  return out;
}

const pool = new Uint32Array(256);
let used = pool.length;
function next32() {
  if (used === pool.length) {
    globalThis.crypto.getRandomValues(pool);
    used = 0;
  }
  return pool[used++];
}

/** 0..n-1 的均匀随机整数。超出整倍数的部分丢掉重抽，避免取模偏差。 */
export function below(n) {
  const max = Math.floor(4294967296 / n) * n;
  let v;
  do v = next32();
  while (v >= max);
  return v % n;
}

export const chance = () => next32() / 4294967296;

/** Fisher–Yates：每一种排列的机会相同。 */
export function shuffle(cards) {
  const a = cards.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = below(i + 1);
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

/** 模拟人手交叉洗一次，只用来在“验牌”里做对比。 */
export function riffle(cards) {
  let k = 0;
  for (let i = 0; i < cards.length; i++) k += below(2);
  const a = cards.slice(0, k);
  const b = cards.slice(k);
  const out = [];
  while (a.length || b.length) out.push(below(a.length + b.length) < a.length ? a.shift() : b.shift());
  return out;
}

export const cut = (cards, n) => cards.slice(n).concat(cards.slice(0, n));
export const without = (hand, cards) => {
  const ids = new Set(cards.map((c) => c.id));
  return hand.filter((c) => !ids.has(c.id));
};
