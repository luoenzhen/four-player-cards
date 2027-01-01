// 裁判：另一套完全独立的规则。每一手牌都要过两关：游戏自己的判断，和这里照着规则字面意思重写的判断。
// 两边说法不一样，这手牌就不许出，并且记下来。这里不能引用 climb.js、shengji.js、mj-rules.js 的任何东西。
import { SJ, BJ } from './cards.js';

const RANKS = [2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14];

// ---------- 掼蛋、斗地主、大怪路子 ----------
function order(game, level, r) {
  if (game === 'guandan') return r === level ? 100 : r === SJ ? 200 : r === BJ ? 300 : r;
  if (game === 'doudizhu') return r === 2 ? 100 : r === SJ ? 200 : r === BJ ? 300 : r;
  return r === SJ ? 300 : r === BJ ? 400 : r === level ? 200 : r === 2 ? 100 : r;
}
/** 这些点数是不是一个挨一个。是就返回最大的那个，不是返回 0。A 可以当 1；noTwo 时 2 和怪不能进来。 */
export function consecutive(ranks, noTwo) {
  const s = [...ranks].sort((a, b) => a - b);
  const ok = (v) => v.every((x, i) => !i || x === v[i - 1] + 1);
  if (noTwo) return s[0] >= 3 && s[s.length - 1] <= 14 && ok(s) ? s[s.length - 1] : 0;
  if (s[s.length - 1] > 14) return 0;
  if (ok(s)) return s[s.length - 1];
  const low = s.map((x) => (x === 14 ? 1 : x)).sort((a, b) => a - b);
  return ok(low) ? low[low.length - 1] : 0;
}
/** 没有百搭时这几张是什么：[类别, 档次, 大小]。 */
function plain(game, level, cards) {
  const n = cards.length;
  const m = new Map();
  for (const c of cards) m.set(c.r, (m.get(c.r) || 0) + 1);
  const groups = [...m].sort((a, b) => b[1] - a[1]);
  const o = (r) => order(game, level, r);
  const out = [];
  const [r0, k0] = groups[0];
  const joker = (r) => r >= SJ;
  const suited = new Set(cards.map((c) => c.s)).size === 1;
  const all = (k) => groups.every((g) => g[1] === k);
  if (n === 1) out.push(['1', 0, o(r0)]);
  if (n === 2 && k0 === 2) out.push(['2', 0, o(r0)]);
  if (n === 3 && k0 === 3 && !joker(r0)) out.push(['3', 0, o(r0)]);
  if (game === 'daguai') {
    if (n === 5) {
      const top = all(1) ? consecutive(m.keys()) : 0;
      if (top) out.push(['5', suited ? 5 : 1, top]);
      if (suited) out.push(['5', 2, cards.map((c) => o(c.r)).sort((a, b) => b - a)]);
      if (k0 === 3 && groups.length === 2) out.push(['5', 3, o(r0)]);
      if (k0 === 4) out.push(['5', 4, o(r0)]);
      if (k0 === 5) out.push(['5', 6, o(r0)]);
    }
    return out;
  }
  if (n === 5 && k0 === 3 && groups.length === 2 && !joker(r0)) out.push(['full', 0, o(r0)]);
  if (k0 >= 4 && groups.length === 1) out.push(['bomb', k0 >= 6 && game === 'guandan' ? k0 + 0.5 : k0, o(r0)]);
  if (n === 4 && m.get(SJ) === 2 && m.get(BJ) === 2) out.push(['bomb', 999, 0]);
  if (game === 'guandan') {
    if (n === 5 && all(1)) { const t = consecutive(m.keys()); if (t) out.push(suited ? ['bomb', 5.5, t] : ['straight5', 0, t]); }
    if (n === 6 && all(2)) { const t = consecutive(m.keys()); if (t) out.push(['tube', 0, t]); }
    if (n === 6 && all(3)) { const t = consecutive(m.keys()); if (t) out.push(['plate', 0, t]); }
  } else {
    const run = (ks) => consecutive(ks, true);
    if (n >= 5 && all(1) && run(m.keys())) out.push(['straight' + n, 0, run(m.keys())]);
    if (n >= 6 && all(2) && run(m.keys())) out.push(['pairs' + n / 2, 0, run(m.keys())]);
    if (n >= 6 && all(3) && run(m.keys())) out.push(['plane' + n / 3, 0, run(m.keys())]);
    if (n >= 10 && n % 5 === 0) { // 飞机带对：k 个相连的三张 + k 个对子
      const k = n / 5;
      for (let s = 3; s + k <= 15; s++) {
        const core = Array.from({ length: k }, (_, i) => s + i);
        if (!core.every((r) => (m.get(r) || 0) >= 3)) continue;
        const rest = new Map(m);
        core.forEach((r) => rest.set(r, rest.get(r) - 3));
        if ([...rest.values()].every((x) => x % 2 === 0)) out.push(['wings' + k, 0, s + k - 1]);
      }
    }
  }
  return out;
}
const isWild = (game, level, c) => (game === 'guandan' ? c.s === 'h' && c.r === level : game === 'daguai' ? c.s === 'j' : false);
/** 百搭真的换成每一种牌，再当没有百搭来看。返回能算成的所有牌型。 */
export function readings(game, level, cards) {
  if (!cards.length) return [];
  const wild = cards.filter((c) => isWild(game, level, c));
  const rest = cards.filter((c) => !isWild(game, level, c));
  if (game === 'daguai' && !rest.length) return cards.length <= 3 ? [[String(cards.length), 0, order(game, level, Math.min(...cards.map((c) => c.r)))]] : [];
  if (cards.length === 1) return [['1', 0, order(game, level, cards[0].r)]];
  const found = new Map();
  const suits = new Set(rest.map((c) => c.s));
  const own = suits.size === 1 ? [...suits][0] : 's';
  // 花色只影响同花：全当成一门，或者全换成另一门
  const looks = suits.size === 1 && own !== 'j' ? [own, own === 's' ? 'h' : 's'] : ['s'];
  const fill = (i, from, cur, s) => {
    if (i === wild.length) { for (const x of plain(game, level, cur)) found.set(JSON.stringify(x), x); return; }
    for (let q = from; q < RANKS.length; q++) fill(i + 1, q, cur.concat({ r: RANKS[q], s }), s);
  };
  for (const s of looks) fill(0, 0, rest, s);
  return [...found.values()];
}
const cmp = (a, b) => (Array.isArray(a) ? a.map((x, i) => x - b[i]).find((x) => x) || 0 : a - b);
export function outranks(a, b) {
  if (a[0] === 'bomb' || b[0] === 'bomb') {
    if (a[0] !== 'bomb') return false;
    if (b[0] !== 'bomb') return true;
  } else if (a[0] !== b[0]) return false;
  if (a[1] !== b[1]) return a[1] > b[1];
  return cmp(a[2], b[2]) > 0;
}
const kindOf = (p) => (p.bomb ? 'bomb' : p.group);
/**
 * 这几张能不能压住 prev（没有 prev 就是能不能领出）。能就返回算到的最大牌型，不能返回 null。
 * 两种读法一样大时（KK AA 加两张百搭：三连对 QKA 或钢板 KA），按 said 报的那种核对。
 */
export function rule(game, level, cards, prev, said) {
  const list = readings(game, level, cards).filter((x) => !prev || outranks(x, prev));
  return list.sort((a, b) => (a[0] === 'bomb') - (b[0] === 'bomb') || a[1] - b[1] || (Array.isArray(a[2]) === Array.isArray(b[2]) ? cmp(a[2], b[2]) : 0) || (said ? (a[0] === kindOf(said)) - (b[0] === kindOf(said)) : 0)).pop() || null;
}
/** 游戏给出的牌型 p 和裁判的说法 ref 是不是一回事。 */
export const sameKind = (p, ref) => !!p === !!ref && (!p || kindOf(p) === ref[0]);

// ---------- 四十分、八十分 ----------
// 每一门牌从小到大写成一张表，拖拉机就是表里紧挨着的对子。
const name = (c) => c.s + c.r;
export const doorOf = (level, suit, c) => (c.s === 'j' || c.r === level || c.s === suit ? 'T' : c.s);
export function ladder(level, suit, door) {
  const side = RANKS.filter((r) => r !== level);
  if (door !== 'T') return side.map((r) => [door + r]);
  const rows = suit ? side.map((r) => [suit + r]) : [];
  rows.push(['s', 'h', 'c', 'd'].filter((s) => s !== suit).map((s) => s + level));
  if (suit) rows.push([suit + level]);
  rows.push(['j' + SJ], ['j' + BJ]);
  return rows;
}
/** 表里每一级有几对。 */
const pairTable = (level, suit, door, cards) => ladder(level, suit, door).map((row) => row.reduce((n, x) => n + (cards.filter((c) => name(c) === x).length >= 2 ? 1 : 0), 0));
const runOf = (t) => { let best = 0; let cur = 0; for (const x of t) { cur = x ? cur + 1 : 0; best = Math.max(best, cur); } return best >= 2 ? best : 0; };
const sum = (t) => t.reduce((a, b) => a + b, 0);
/** 领出的牌怎么拆：['t3', 'p', 's'…]，从大到小。不是同一门返回 null。 */
export function leadShape(level, suit, cards) {
  if (!cards.length) return null;
  const door = doorOf(level, suit, cards[0]);
  if (cards.some((c) => doorOf(level, suit, c) !== door)) return null;
  const t = pairTable(level, suit, door, cards);
  const out = [];
  let left = cards.length;
  for (let n = runOf(t); n; n = runOf(t)) {
    // 最长的一串，有几串一样长就取最大的
    for (let end = t.length - 1; end >= n - 1; end--) {
      if (!t.slice(end - n + 1, end + 1).every(Boolean)) continue;
      for (let i = end - n + 1; i <= end; i++) t[i]--;
      break;
    }
    out.push('t' + n);
    left -= n * 2;
  }
  for (let n = sum(t); n; n--) { out.push('p'); left -= 2; }
  while (left-- > 0) out.push('s');
  return out;
}
/** 跟牌合不合规矩。 */
export function mayFollow(level, suit, hand, lead, cards) {
  if (cards.length !== lead.length) return false;
  const door = doorOf(level, suit, lead[0]);
  const own = hand.filter((c) => doorOf(level, suit, c) === door);
  const got = cards.filter((c) => doorOf(level, suit, c) === door);
  if (got.length < Math.min(own.length, lead.length)) return false;
  if (own.length <= lead.length) return true;
  const shape = leadShape(level, suit, lead);
  const pairs = shape.reduce((n, u) => n + (u[0] === 't' ? Number(u.slice(1)) : u === 'p' ? 1 : 0), 0);
  const run = Math.max(0, ...shape.filter((u) => u[0] === 't').map((u) => Number(u.slice(1))));
  const have = pairTable(level, suit, door, own);
  const gave = pairTable(level, suit, door, got);
  return sum(gave) >= Math.min(pairs, sum(have)) && runOf(gave) >= Math.min(run, runOf(have));
}

// ---------- 麻将 ----------
/** 手里这些牌（不含吃碰杠）能不能拆成顺子、刻子加一对将：从最小的一张开始硬拆。 */
export function complete(tiles) {
  const a = tiles.slice().sort((x, y) => x - y);
  if (a.length % 3 !== 2) return false;
  const strip = (l) => {
    if (!l.length) return true;
    const [f] = l;
    if (l[1] === f && l[2] === f && strip(l.slice(3))) return true;
    if (f < 27 && f % 9 < 7) {
      const i = l.indexOf(f + 1);
      const j = l.indexOf(f + 2);
      if (i > 0 && j > 0) return strip(l.filter((_, q) => q !== 0 && q !== i && q !== j));
    }
    return false;
  };
  return a.some((p, i) => p === a[i + 1] && p !== a[i - 1] && strip(a.filter((_, q) => q !== i && q !== i + 1)));
}
const times = (tiles) => { const m = new Map(); for (const t of tiles) m.set(t, (m.get(t) || 0) + 1); return m; };
const KNIT = [[0, 1, 2], [0, 2, 1], [1, 0, 2], [1, 2, 0], [2, 0, 1], [2, 1, 0]].map((p) => p.flatMap((r, s) => [0, 3, 6].map((x) => s * 9 + r + x)));
/** 一手牌算不算和。hand 含和的那张；melds: [{ type, tiles }]。 */
export function winning(game, hand, melds = [], que = -1) {
  const m = times(hand);
  const all = hand.concat(...melds.map((x) => x.tiles));
  const door = (t) => (t < 27 ? Math.floor(t / 9) : 3);
  const none = !melds.length;
  if (hand.length !== (game === 'taiwan' ? 17 : 14) - melds.length * 3) return false;
  if ([...times(all).values()].some((n) => n > 4)) return false;
  if (game === 'sichuan' && all.some((t) => door(t) === que)) return false;
  if (none && game !== 'taiwan' && game !== 'haerbin' && [...m.values()].every((n) => n % 2 === 0)) return true;
  const ends = [0, 8, 9, 17, 18, 26, 27, 28, 29, 30, 31, 32, 33];
  if (none && (game === 'guangdong' || game === 'guobiao') && ends.every((t) => m.has(t)) && hand.every((t) => ends.includes(t))) return true;
  if (game === 'haerbin') {
    // 把每一种拆法都摊开，一条条对
    if (melds.length > 3 || !melds.some((x) => x.type !== 'an')) return false;
    if (new Set(all.filter((t) => t < 27).map(door)).size < 2 || !all.some((t) => ends.includes(t))) return false;
    const took = (l, x) => { const r = l.slice(); for (const t of x) { const i = r.indexOf(t); if (i < 0) return null; r.splice(i, 1); } return r; };
    const walk = (l, run, set) => {
      if (!l.length) return run && set;
      const t = Math.min(...l);
      const three = took(l, [t, t, t]);
      const row = t < 27 && t % 9 < 7 ? took(l, [t, t + 1, t + 2]) : null;
      return (three && walk(three, run, true)) || (row && walk(row, true, set)) || false;
    };
    const run = melds.some((x) => x.type === 'chi');
    const set = melds.some((x) => x.type !== 'chi');
    return [...m.keys()].some((t) => { const l = took(hand, [t, t]); return l && walk(l, run, set || t === 31); });
  }
  if (complete(hand)) return true;
  if (game === 'guobiao') {
    if (none && [...m.values()].every((n) => n === 1) && KNIT.some((K) => hand.every((t) => t >= 27 || K.includes(t)))) return true;
    if (melds.length <= 1) return KNIT.some((K) => K.every((t) => m.has(t)) && complete(K.reduce((l, t) => { l.splice(l.indexOf(t), 1); return l; }, hand.slice())));
  }
  return false;
}
/** 一副吃碰杠是不是真的一副。 */
export function goodMeld(type, tiles) {
  const a = tiles.slice().sort((x, y) => x - y);
  if (type === 'chi') return a.length === 3 && a[2] < 27 && a[1] === a[0] + 1 && a[2] === a[0] + 2 && Math.floor(a[0] / 9) === Math.floor(a[2] / 9);
  return a.length === (type === 'peng' ? 3 : 4) && a.every((t) => t === a[0]) && a[0] < 34;
}

// ---------- 两边说法不一样 ----------
export const disputes = [];
export function dispute(what, cards) {
  disputes.push({ what, cards });
  if (disputes.length > 50) disputes.shift();
  console.warn('两套规则对这手牌说法不一样：' + what, JSON.stringify(cards));
}
