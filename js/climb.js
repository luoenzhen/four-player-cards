// 比大小、先出完的玩法：掼蛋、四人斗地主、大怪路子。
// 每种牌型写成一个“形状”（哪个点数要几张），认牌型和找能出的牌用的是同一份定义。

import { SJ, BJ, without, rankName } from './cards.js';

const run = (start, len) => Array.from({ length: len }, (_, i) => (start + i === 1 ? 14 : start + i));

export function makeRules(id, level = 2) {
  const wildCard =
    id === 'guandan' ? (c) => c.s === 'h' && c.r === level : id === 'daguai' ? (c) => c.s === 'j' : () => false;
  const ord =
    id === 'guandan'
      ? (r) => (r === level ? 15 : r)
      : id === 'doudizhu'
        ? (r) => (r === 2 ? 15 : r)
        : (r) => (r >= SJ ? r + 1 : r === level ? 16 : r === 2 ? 15 : r);
  const R = { id, level, ord, isWild: wildCard, shapes: buildShapes(id, ord) };
  return R;
}

function buildShapes(id, ord) {
  const S = [];
  const ranks = run(2, 13);
  const add = (type, group, key, need, more = {}) =>
    S.push({ type, group, key, need, size: need.reduce((n, x) => n + x[1], 0), bomb: 0, tier: 0, ...more });

  for (const r of ranks) {
    add('single', '1', ord(r), [[r, 1]]);
    add('pair', '2', ord(r), [[r, 2]]);
    add('triple', '3', ord(r), [[r, 3]]);
  }
  if (id !== 'daguai') {
    for (const r of [SJ, BJ]) {
      add('single', '1', ord(r), [[r, 1]]);
      add('pair', '2', ord(r), [[r, 2]]);
    }
  }
  const fiveGroup = id === 'daguai' ? '5' : 'full';
  for (const t of ranks) {
    for (const p of id === 'daguai' ? ranks : [...ranks, SJ, BJ]) {
      if (p !== t) add('full', fiveGroup, ord(t), [[t, 3], [p, 2]], { tier: id === 'daguai' ? 3 : 0, sub: ord(p) });
    }
  }

  if (id === 'guandan') {
    for (let s = 1; s <= 10; s++) add('straight', 'straight5', s + 4, run(s, 5).map((r) => [r, 1]));
    for (let s = 1; s <= 12; s++) add('tube', 'tube', s + 2, run(s, 3).map((r) => [r, 2]));
    for (let s = 1; s <= 13; s++) add('plate', 'plate', s + 1, run(s, 2).map((r) => [r, 3]));
    for (const r of ranks) {
      for (let n = 4; n <= 10; n++) add('bomb', 'bomb', ord(r), [[r, n]], { bomb: n <= 5 ? n : n + 1 });
    }
    for (const suit of ['s', 'h', 'c', 'd']) {
      for (let s = 1; s <= 10; s++) add('sflush', 'bomb', s + 4, run(s, 5).map((r) => [r, 1]), { bomb: 6, suit });
    }
    add('rocket', 'bomb', 99, [[SJ, 2], [BJ, 2]], { bomb: 99 });
  }

  if (id === 'doudizhu') {
    for (let len = 5; len <= 12; len++) {
      for (let s = 3; s + len <= 15; s++) add('straight', 'straight' + len, s + len - 1, run(s, len).map((r) => [r, 1]));
    }
    for (let len = 3; len <= 12; len++) {
      for (let s = 3; s + len <= 15; s++) add('pairs', 'pairs' + len, s + len - 1, run(s, len).map((r) => [r, 2]));
    }
    for (let len = 2; len <= 11; len++) {
      for (let s = 3; s + len <= 15; s++) {
        const need = run(s, len).map((r) => [r, 3]);
        add('plane', 'plane' + len, s + len - 1, need);
        if (len <= 6) add('wings', 'wings' + len, s + len - 1, need, { size: len * 5, attach: len });
      }
    }
    for (const r of ranks) for (let n = 4; n <= 8; n++) add('bomb', 'bomb', ord(r), [[r, n]], { bomb: n });
    add('rocket', 'bomb', 99, [[SJ, 2], [BJ, 2]], { bomb: 99 });
  }

  if (id === 'daguai') {
    for (let s = 1; s <= 10; s++) {
      const need = run(s, 5).map((r) => [r, 1]);
      add('straight', '5', s + 4, need, { tier: 1 });
      for (const suit of ['s', 'h', 'c', 'd']) add('sflush', '5', s + 4, need, { tier: 5, suit });
    }
    for (const r of ranks) {
      add('four', '5', ord(r), [[r, 4]], { tier: 4, size: 5, kicker: true });
      add('five', '5', ord(r), [[r, 5]], { tier: 6 });
    }
  }
  return S;
}

const TYPE_NAME = {
  single: '单张', pair: '对子', triple: '三张', full: '三带二', straight: '顺子', tube: '三连对', plate: '钢板',
  bomb: '炸弹', sflush: '同花顺', rocket: '天王炸', pairs: '连对', plane: '飞机', wings: '飞机带对', flush: '同花',
  four: '四带一', five: '五根'
};
const RUNS = new Set(['straight', 'sflush', 'tube', 'plate', 'pairs', 'plane', 'wings']);
/** 桌上每一手旁边写的说明：是什么牌型，百搭当了什么。 */
export function playLabel(R, p) {
  const wild = p.cards.filter(R.isWild).length;
  const as = [];
  if (wild && p.cards.length > 1 && p.need) {
    const n = {};
    for (const c of p.cards) if (!R.isWild(c)) n[c.r] = (n[c.r] || 0) + 1;
    for (const [r, k] of p.need) for (let i = Math.min(n[r] || 0, k); i < k; i++) as.push(rankName(r));
    if (as.length > wild) as.length = 0;
  }
  return playName(R, p) + (as.length ? `（百搭当 ${as.join('、')}）` : '');
}
export function playName(R, p) {
  const r = p.type === 'four' || p.type === 'five' || p.type === 'full' || p.type === 'bomb' ? rankName(p.rank) : '';
  if (p.type === 'four') return `四带一 ${r}`;
  if (p.type === 'five') return `五根 ${r}`;
  if (p.type === 'full') return `${R.id === 'daguai' ? '葫芦' : '三带二'} ${r}`;
  if (p.type === 'bomb') return `${p.cards.length} 个 ${r} 炸弹`;
  if (RUNS.has(p.type)) return `${TYPE_NAME[p.type]} ${rankName(p.need[0][0])}–${rankName(p.need[p.need.length - 1][0])}`;
  if (p.type === 'single') return '单张 ' + rankName(p.rank);
  if (p.type === 'pair') return '一对 ' + rankName(p.rank);
  if (p.type === 'triple') return '三张 ' + rankName(p.rank);
  return TYPE_NAME[p.type];
}

const asPlay = (sh, cards) => ({
  type: sh.type, group: sh.group, bomb: sh.bomb, tier: sh.tier, key: sh.key, sub: sh.sub || 0, rank: sh.need ? sh.need[0][0] : 0, need: sh.need, cards
});

export function beats(a, b) {
  if (a.bomb !== b.bomb && (a.bomb || b.bomb)) return a.bomb > b.bomb;
  if (a.group !== b.group) return false;
  if (a.cards.length !== b.cards.length && !a.bomb) return false;
  return a.tier !== b.tier ? a.tier > b.tier : a.key > b.key;
}
const stronger = (a, b) => (a.bomb - b.bomb) || (a.tier - b.tier) || (a.key - b.key) || (a.sub - b.sub);

/** 这几张牌可以当成哪些牌型，从大到小。 */
export function classify(R, cards) {
  const n = cards.length;
  if (!n) return [];
  const wild = cards.filter(R.isWild).length;
  const plain = cards.filter((c) => !R.isWild(c));
  const cnt = new Array(18).fill(0);
  for (const c of plain) cnt[c.r]++;
  const suits = new Set(plain.map((c) => c.s));
  const out = [];

  if (R.id === 'daguai' && wild === n) {
    if (n <= 3) {
      const low = Math.min(...cards.map((c) => c.r));
      out.push({ type: ['single', 'pair', 'triple'][n - 1], group: String(n), bomb: 0, tier: 0, key: R.ord(low), sub: 0, rank: low, cards });
    }
    return out;
  }
  for (const sh of R.shapes) {
    if (sh.size !== n) continue;
    if (sh.suit && (suits.size > 1 || (plain.length && !suits.has(sh.suit)))) continue;
    let fit = 0;
    let ok = true;
    for (const [r, k] of sh.need) {
      if (sh.attach || sh.kicker) {
        const take = Math.min(cnt[r], k);
        if (take + wild < k) ok = false;
        fit += take;
      } else {
        if (cnt[r] > k || (r >= SJ && cnt[r] !== k)) ok = false;
        fit += cnt[r];
      }
    }
    if (!ok) continue;
    if (sh.kicker) {
      if (4 - fit > wild) continue;
    } else if (sh.attach) {
      const rest = cnt.slice();
      for (const [r, k] of sh.need) rest[r] -= k;
      if (rest.some((x) => x % 2)) continue;
    } else if (fit !== plain.length) continue;
    out.push(asPlay(sh, cards));
  }
  if (R.id === 'daguai' && n === 5 && suits.size === 1) out.push(flushPlay(R, cards));
  return out.sort((a, b) => stronger(b, a));
}

function flushPlay(R, cards) {
  const v = cards.map((c) => (R.isWild(c) ? R.ord(R.level) : R.ord(c.r))).sort((a, b) => b - a);
  return { type: 'flush', group: '5', bomb: 0, tier: 2, key: v.reduce((n, x) => n * 20 + x, 0), sub: 0, rank: 0, cards };
}

/** 选中的牌能不能出；能出就返回要用的牌型。 */
export function resolve(R, cards, prev) {
  const all = classify(R, cards);
  return (prev ? all.find((p) => beats(p, prev)) : all[0]) || null;
}

/** 手里能出的牌（同样效果的只列一种）。一律按能算到的最大牌型。 */
export function options(R, hand, prev) {
  const seen = new Set();
  const out = [];
  const list = build(R, hand, prev);
  // 顺子碰巧凑成一门花色就成了同花顺；手里有别的花色可换，就再列一手真正的顺子
  for (const p of list.slice()) {
    if (p.type !== 'straight') continue;
    const real = p.cards.filter((c) => !R.isWild(c));
    if (new Set(real.map((c) => c.s)).size !== 1) continue;
    const used = new Set(p.cards);
    for (const c of real) {
      const other = hand.find((x) => x.r === c.r && x.s !== c.s && !used.has(x) && !R.isWild(x));
      if (other) { list.push({ ...p, cards: p.cards.map((x) => (x === c ? other : x)) }); break; }
    }
  }
  for (const p of list) {
    const q = p.cards.length > 1 ? resolve(R, p.cards, prev) : p;
    const id = q.type + q.key + '/' + q.sub + '/' + q.cards.length + '/' + q.cards.filter(R.isWild).map((c) => c.r).sort().join();
    if (!seen.has(id)) { seen.add(id); out.push(q); }
  }
  return out;
}
function build(R, hand, prev) {
  const wild = hand.filter(R.isWild);
  const plain = hand.filter((c) => !R.isWild(c));
  const by = Array.from({ length: 18 }, () => []);
  for (const c of plain) by[c.r].push(c);
  const out = [];

  for (const sh of R.shapes) {
    if (sh.size > hand.length) continue;
    if (prev) {
      if (!sh.bomb && sh.group !== prev.group) continue;
      if (!beats({ ...sh, cards: { length: sh.size } }, prev)) continue;
    }
    const cards = [];
    let gap = 0;
    for (const [r, k] of sh.need) {
      const have = sh.suit ? by[r].filter((c) => c.s === sh.suit) : by[r];
      if (r >= SJ && have.length < k) gap = 99;
      const take = Math.min(k, have.length);
      for (let i = 0; i < take; i++) cards.push(have[i]);
      gap += k - take;
      if (gap > wild.length) break;
    }
    if (gap > wild.length) continue;
    if (!cards.length && !(R.id === 'guandan' && sh.need[0][0] === R.level)) continue;
    for (let i = 0; i < gap; i++) cards.push(wild[i]);
    if (sh.attach || sh.kicker) {
      const rest = without(plain, cards);
      const cnt = {};
      for (const c of rest) (cnt[c.r] ||= []).push(c);
      const piles = Object.values(cnt).sort((a, b) => a.length - b.length || R.ord(a[0].r) - R.ord(b[0].r));
      if (sh.kicker) {
        if (!piles.length) continue;
        cards.push(piles[0][0]);
      } else {
        const pairs = piles.filter((p) => p.length >= 2).slice(0, sh.attach);
        if (pairs.length < sh.attach) continue;
        for (const p of pairs) cards.push(p[0], p[1]);
      }
    }
    out.push(asPlay(sh, cards));
  }

  if (R.id === 'daguai') {
    const jokers = wild.slice().sort((a, b) => a.r - b.r);
    for (const j of jokers) out.push(classify(R, [j])[0]);
    for (const n of [2, 3]) if (jokers.length >= n) out.push(classify(R, jokers.slice(-n))[0]);
    for (const s of ['s', 'h', 'c', 'd']) {
      const suit = plain.filter((c) => c.s === s).sort((a, b) => R.ord(a.r) - R.ord(b.r));
      for (let i = 0; i + 5 <= suit.length; i++) out.push(flushPlay(R, suit.slice(i, i + 5)));
      if (suit.length >= 5) out.push(flushPlay(R, suit.slice(0, 4).concat(suit[suit.length - 1])));
      // 怪补同花：用几张怪都行，剩下的取这门最大的和最小的各试一次
      for (let j = 1; j <= jokers.length; j++) {
        if (5 - j < 1 || suit.length < 5 - j) continue;
        const fill = jokers.slice(0, j);
        out.push(flushPlay(R, suit.slice(-(5 - j)).concat(fill)));
        if (suit.length > 5 - j) out.push(flushPlay(R, suit.slice(0, 5 - j).concat(fill)));
      }
    }
    return prev ? out.filter((p) => beats(p, prev)) : out;
  }
  return out;
}

// ---------- 电脑怎么想 ----------
// 把手牌拆成几手出完，每一手按“出去以后能不能拿回出牌权”打折，总分越低越好。

function control(R, type, key, extra) {
  const top = R.id === 'daguai' ? 18 : 17;
  const x = Math.max(0, (key - 8) / (top - 8));
  if (type === 'single') return Math.min(1, x * x * 1.02);
  if (type === 'pair') return Math.min(1, x * 1.05);
  if (type === 'triple' || type === 'full') return Math.min(0.95, 0.15 + Math.max(0, (key - 5) / 12) * 0.85);
  if (type === 'bomb') return 1.55 + (extra || 0) * 0.12;
  return Math.min(0.9, 0.3 + Math.max(0, (key - 6) / 9) * 0.55);
}

const PLANS = [
  { st: 3, seq: 1 }, { st: 4, seq: 1 }, { st: 9, seq: 1 }, { st: 3, seq: 0 }, { st: 9, seq: 0 }, { st: 4, seq: 1, sf: 1 }
];

export function handScore(R, hand) {
  let best = null;
  for (const p of PLANS) {
    if (p.sf && R.id === 'doudizhu') continue;
    const s = plan(R, hand, p);
    if (!best || s.score < best.score) best = s;
  }
  return best;
}

function plan(R, hand, P) {
  const cnt = new Array(18).fill(0);
  let wild = 0;
  let score = 0;
  let groups = 0;
  const put = (type, key, extra) => {
    groups++;
    score += 1 - control(R, type, key, extra);
  };
  const plain = [];
  for (const c of hand) {
    if (R.isWild(c)) wild++;
    else {
      cnt[c.r]++;
      plain.push(c);
    }
  }
  const jokers = R.id === 'daguai' ? hand.filter(R.isWild) : [];

  if (P.sf) {
    for (const s of ['s', 'h', 'c', 'd']) {
      const own = new Set(plain.filter((c) => c.s === s).map((c) => c.r));
      for (let a = 10; a >= 1; a--) {
        const need = run(a, 5);
        if (need.every((r) => own.has(r) && cnt[r] > 0 && cnt[r] < 4)) {
          need.forEach((r) => { cnt[r]--; own.delete(r); });
          put('bomb', 10, 1);
        }
      }
    }
  }
  if (R.id !== 'daguai') {
    if (cnt[SJ] === 2 && cnt[BJ] === 2) {
      cnt[SJ] = cnt[BJ] = 0;
      put('bomb', 17, 5);
    }
    for (let r = 2; r <= 14; r++) if (cnt[r] >= 4) { put('bomb', R.ord(r), cnt[r] - 4); cnt[r] = 0; }
  } else {
    for (let r = 2; r <= 14; r++) {
      if (cnt[r] >= 5) { cnt[r] -= 5; put('bomb', 15, 0); }
      if (cnt[r] === 4) {
        const k = lowest(R, cnt, r, 1);
        if (k) { cnt[r] = 0; cnt[k]--; put('bomb', 14, -4); }
      }
    }
  }

  const lo = R.id === 'doudizhu' ? 3 : 1;
  const at = (i) => (i === 1 ? 14 : i);
  if (P.st < 9) {
    for (let guard = 0; guard < 6; guard++) {
      let pick = null;
      for (let s = lo; s <= 10; s++) {
        let len = 5;
        let odd = 0;
        if (![0, 1, 2, 3, 4].every((i) => cnt[at(s + i)] > 0)) continue;
        for (let i = 0; i < 5; i++) if (cnt[at(s + i)] === 1) odd++;
        if (R.id === 'doudizhu') while (s + len <= 14 && cnt[s + len] === 1) { len++; odd++; }
        if (odd >= P.st && (!pick || odd * 2 - len > pick.v)) pick = { s, len, v: odd * 2 - len };
      }
      if (!pick) break;
      for (let i = 0; i < pick.len; i++) cnt[at(pick.s + i)]--;
      put('straight', pick.s + pick.len - 1);
    }
  }
  if (P.seq && R.id !== 'daguai') {
    for (let s = lo; s <= 13; s++) {
      let len = 0;
      while (s + len <= 14 && cnt[at(s + len)] === 3 && (R.id === 'doudizhu' || len < 2)) len++;
      if (len >= 2) {
        for (let i = 0; i < len; i++) cnt[at(s + i)] = 0;
        if (R.id === 'doudizhu') for (let i = 0; i < len; i++) { const k = lowest(R, cnt, 0, 2); if (k && R.ord(k) < 14) cnt[k] -= 2; }
        put('plate', s + len - 1);
      }
    }
    for (let s = lo; s <= 12; s++) {
      let len = 0;
      while (s + len <= 14 && cnt[at(s + len)] === 2 && (R.id === 'doudizhu' || len < 3)) len++;
      if (len >= 3) {
        for (let i = 0; i < len; i++) cnt[at(s + i)] = 0;
        put('tube', s + len - 1);
      }
    }
  }
  if (R.id === 'daguai') {
    for (const s of ['s', 'h', 'c', 'd']) {
      const odd = plain.filter((c) => c.s === s && cnt[c.r] === 1).sort((a, b) => R.ord(a.r) - R.ord(b.r));
      if (odd.length >= 5) {
        odd.slice(0, 5).forEach((c) => cnt[c.r]--);
        put('straight', 9);
      }
    }
  }
  for (let r = 2; r <= 14; r++) {
    if (cnt[r] < 3) continue;
    cnt[r] -= 3;
    const k = lowest(R, cnt, r, 2);
    if (k && R.ord(k) < 15) cnt[k] -= 2;
    put(k ? 'full' : 'triple', R.ord(r) + (k && R.id === 'daguai' ? 2 : 0));
  }
  for (let r = 2; r <= 17; r++) {
    if (cnt[r] >= 2) { cnt[r] -= 2; put('pair', R.ord(r)); }
    if (cnt[r] === 1) put('single', R.ord(r));
  }
  if (R.id === 'daguai') for (const j of jokers) score -= j.r === BJ ? 0.35 : 0.2;
  else score -= wild * 0.7;
  if (jokers.length || wild) groups += groups ? 0 : 1;
  return { score, groups };
}

function lowest(R, cnt, not, k) {
  let best = 0;
  for (let r = 2; r <= 14; r++) if (r !== not && cnt[r] === k && (!best || R.ord(r) < R.ord(best))) best = r;
  return best;
}

const playControl = (R, p) => {
  if (p.bomb) return 1.5 + p.bomb * 0.05;
  if (p.group === '5') return [0, 0.25, 0.4, 0.6, 0.85, 0.95, 1][p.tier];
  return control(R, p.type, p.key);
};

/**
 * 选一手牌；返回 null 表示不要。
 * view: { hand, prev, prevBy, seat, counts, friend(seat) }，只含这个座位看得见的信息。
 */
export function choose(R, view) {
  const { hand, prev, seat, counts, friend } = view;
  const all = options(R, hand, prev);
  if (!all.length) return null;
  const done = all.find((p) => p.cards.length === hand.length);
  if (done) return done;
  const foes = [0, 1, 2, 3].filter((s) => s !== seat && !friend(s) && counts[s] > 0);
  const foeMin = Math.min(...foes.map((s) => counts[s]));
  const pals = [0, 1, 2, 3].filter((s) => s !== seat && friend(s) && counts[s] > 0);
  const palMin = pals.length ? Math.min(...pals.map((s) => counts[s])) : 99;

  const scored = all.map((p) => {
    const rest = handScore(R, without(hand, p.cards));
    let v = rest.score;
    const ctl = playControl(R, p);
    if (rest.groups === 1) v -= ctl;
    if (!prev) {
      // 离走完还远，别一上来就把几张百搭一起扔了
      const wilds = p.cards.filter(R.isWild).length;
      if (wilds > 1 && rest.groups > 2) v += (wilds - 1) * 0.6;
      if (p.cards.length === foeMin && foeMin <= 5) v += (1 - Math.min(1, ctl)) * (foeMin === 1 ? 2.5 : 1.2);
      if (p.cards.length === palMin && palMin <= 2 && foeMin > palMin) v -= (1 - Math.min(1, ctl)) * 1.2;
      v -= p.cards.length * 0.02;
    }
    v += (p.sub || 0) * 0.004 + p.key * 0.0001;
    return { p, v, rest, ctl };
  });
  scored.sort((a, b) => a.v - b.v);
  if (!prev) return scored[0].p;

  const base = handScore(R, hand).score;
  const prevCtl = playControl(R, prev);
  if (friend(view.prevBy)) {
    const mate = counts[view.prevBy];
    const pick = scored.find((x) => !x.p.bomb && x.ctl < 0.75);
    if (!pick || prev.bomb || prevCtl > 0.45 || mate <= 2) return null;
    // 下一家就是地主、桌上的牌又小：替搭档顶一手，别让地主白过。
    const lordNext = R.id === 'doudizhu' && pals.length === 2 && counts[(seat + 1) % 4] > 0 && !friend((seat + 1) % 4);
    return pick.v - base < (lordNext && prevCtl < 0.3 ? 0.1 : -0.55) ? pick.p : null;
  }
  const holder = counts[view.prevBy];
  let urgent = holder <= 2 ? 2.4 : holder <= 5 ? 1.2 : holder <= 10 ? 0.5 : 0;
  if (counts[view.prevBy] === 0) urgent = 0.3;
  // 三个农民对一个地主：地主一拿到出牌权就跑，尽早压住他。
  if (R.id === 'doudizhu' && pals.length === 2) urgent += holder <= 20 ? 0.8 : 0.6;
  for (const x of scored) {
    let limit = 0.25 + urgent;
    if (x.p.bomb) limit = urgent + (x.rest.groups <= 3 ? 0.9 : prev.cards.length >= 5 ? 0.35 : 0) + (prev.bomb ? -0.2 : 0);
    if (x.v - base <= limit) return x.p;
  }
  return null;
}

/** 斗地主叫分：0–3。 */
export function bidValue(R, hand) {
  const cnt = {};
  for (const c of hand) cnt[c.r] = (cnt[c.r] || 0) + 1;
  let v = (cnt[BJ] || 0) * 2 + (cnt[SJ] || 0) * 1.5 + (cnt[2] || 0) * 0.8 + (cnt[14] || 0) * 0.3;
  for (const r in cnt) if (cnt[r] >= 4) v += 1.6 + (cnt[r] - 4);
  return v >= 8.5 ? 3 : v >= 6.8 ? 2 : v >= 5.6 ? 1 : 0;
}

/** 一局的进程：轮到谁、桌上最大的牌、谁出完了。画面和测试共用。 */
export class ClimbHand {
  constructor({ rules, hands, leader, landlord = null }) {
    Object.assign(this, { rules, hands, turn: leader, landlord });
    this.prev = null;
    this.prevBy = null;
    this.out = [];
    this.dead = new Set();
    this.over = false;
    this.bombs = 0;
    this.waiting = new Set();
  }
  friend(a, b) {
    return this.landlord === null ? (a - b) % 2 === 0 : a !== this.landlord && b !== this.landlord;
  }
  view(seat) {
    return {
      hand: this.hands[seat], prev: this.prev, prevBy: this.prevBy, seat,
      counts: this.hands.map((h) => h.length), friend: (s) => this.friend(seat, s)
    };
  }
  think(seat) {
    return choose(this.rules, this.view(seat));
  }
  /** 出牌。返回 { cleared }：这一轮是否结束，换人领出。 */
  play(p) {
    const s = this.turn;
    // 不管是谁出的，同一手牌都按能算到的最大牌型记。
    p = resolve(this.rules, p.cards, this.prev);
    if (!p) throw new Error('这手牌不能出');
    this.hands[s] = without(this.hands[s], p.cards);
    this.prev = p;
    this.last = p;
    this.prevBy = s;
    this.waiting = new Set([0, 1, 2, 3].filter((x) => x !== s && this.hands[x].length && !this.dead.has(x)));
    if (p.bomb >= 6) this.bombs++;
    if (!this.hands[s].length) {
      this.out.push(s);
      if (this.checkOver()) return { cleared: false };
    }
    return this.advance();
  }
  pass() {
    if (!this.prev) throw new Error('领出时不能不要');
    this.waiting.delete(this.turn);
    if (this.rules.id === 'daguai') this.dead.add(this.turn);
    return this.advance();
  }
  advance() {
    if (!this.waiting.size) {
      let lead = this.prevBy;
      if (!this.hands[lead].length) {
        lead = this.landlord === null && this.hands[(lead + 2) % 4].length ? (lead + 2) % 4 : lead;
        while (!this.hands[lead].length) lead = (lead + 1) % 4;
      }
      this.turn = lead;
      this.prev = null;
      this.prevBy = null;
      this.dead.clear();
      return { cleared: true };
    }
    do this.turn = (this.turn + 1) % 4;
    while (!this.waiting.has(this.turn));
    return { cleared: false };
  }
  checkOver() {
    const left = [0, 1, 2, 3].filter((s) => this.hands[s].length);
    if (this.rules.id === 'doudizhu') this.over = true;
    else if ([0, 1].some((t) => left.every((s) => s % 2 !== t))) this.over = true;
    else if (left.length <= 1) this.over = true;
    if (this.over && this.rules.id !== 'doudizhu') this.order = this.out.concat(left);
    return this.over;
  }
}

/** 掼蛋：名次 → 升几级。order 是出完的先后。 */
export const guandanSteps = (order) => ({ 1: 3, 2: 2, 3: 1 })[order.indexOf((order[0] + 2) % 4)];

/** 大怪路子：头家一方先走完，按对方没走完的人数升级；不是坐庄的一方少升一级。 */
export function daguaiSteps(order, left, banker) {
  const team = order[0] % 2;
  if (left.some((s) => s % 2 === team)) return { team, steps: 0, draw: true };
  return { team, steps: Math.max(0, left.length - (banker !== null && banker % 2 !== team ? 1 : 0)), draw: false };
}

/** 掼蛋进贡。order 是上一局名次，hands 是刚发好的牌。返回 null 表示抗贡。 */
export function tribute(R, order, hands) {
  const givers = order.indexOf((order[0] + 2) % 4) === 1 ? [order[2], order[3]] : [order[3]];
  if (givers.reduce((n, s) => n + hands[s].filter((c) => c.r === BJ).length, 0) === 2) return null;
  const best = (s) => hands[s].filter((c) => !R.isWild(c)).sort((a, b) => R.ord(b.r) - R.ord(a.r))[0];
  const pays = givers.map((from) => ({ from, card: best(from) }));
  if (pays.length === 2) {
    const d = R.ord(pays[1].card.r) - R.ord(pays[0].card.r);
    if (d > 0 || (d === 0 && pays[1].from === (order[0] + 1) % 4)) pays.reverse();
  }
  pays.forEach((p, i) => (p.to = order[i]));
  return pays;
}
/** 还贡只能还 10 以下（含 10）的牌；一张都没有就还最小的。 */
export function returnable(R, hand) {
  const low = hand.filter((c) => c.r <= 10 && c.r !== R.level);
  return low.length ? low : hand.slice().sort((a, b) => R.ord(a.r) - R.ord(b.r)).slice(0, 1);
}
export function thinkReturn(R, hand) {
  return returnable(R, hand)
    .map((c) => ({ c, v: handScore(R, without(hand, [c])).score + R.ord(c.r) * 0.01 }))
    .sort((a, b) => a.v - b.v)[0].c;
}
