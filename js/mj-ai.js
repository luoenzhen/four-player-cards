// 电脑打麻将。只看自己的牌和桌上亮出来的牌，别人手里的牌和牌墙一概不碰。
import { suitOf } from './mj-tiles.js';
import { targets, meldTiles } from './mj-rules.js';

const P = 0.27; // 每差一张，做成的机会大约打几折
const cache = new Map();
const goals = (V, que) => {
  const k = V.id + que;
  if (!cache.has(k)) cache.set(k, targets(V, que));
  return cache.get(k);
};

/** 一手牌值多少：每种想做的牌，按值多少和还差几张折算。 */
export function worth(V, c, melds, que = -1) {
  let v = 0;
  for (const g of goals(V, que)) {
    const d = g.far(c, melds);
    if (d < 20) v += g.w * P ** d;
  }
  return v;
}
export function nearest(V, c, melds, que = -1) {
  let best = 99;
  for (const g of goals(V, que)) if (g.w >= 0.5) best = Math.min(best, g.far(c, melds));
  return best;
}

/**
 * see: { V, c, melds, que, unseen[34], foes: [{ river: [牌], lock, melds: 数 }], left, score(c, t) → 和了的得分或 null }
 */
export function pickDrop(see, kinds) {
  const { V, c, melds, que, unseen } = see;
  const list = kinds.map((t) => {
    c[t]--;
    const r = { t, now: worth(V, c, melds, que) };
    c[t]++;
    return r;
  }).sort((a, b) => b.now - a.now);
  if (list.length === 1) return list[0].t;
  const top = list.filter((r) => r.now > list[0].now * 0.35).slice(0, 5);
  let all = 0;
  for (const n of unseen) all += n;
  const risk = threat(see);
  for (const r of top) {
    c[r.t]--;
    r.far = nearest(V, c, melds, que);
    let e = 0;
    for (const k of V.kinds) {
      if (!unseen[k] || c[k] >= 4) continue;
      c[k]++;
      const pts = r.far <= 1 && V.shape(c, melds) ? see.score(c, k) : undefined;
      e += unseen[k] * (pts === undefined ? worth(V, c, melds, que) : (pts || 0) * V.scale + 0.02);
      c[k]--;
    }
    c[r.t]++;
    r.v = r.now + (2.4 * e) / Math.max(1, all);
    if (risk) r.v /= 1 + risk * Math.max(0, r.far - 1) * danger(see, r.t);
  }
  // 眼看要输，还可以拆安全的牌
  if (risk && Math.min(...top.map((r) => r.far)) >= 3) {
    const safe = list.slice().sort((a, b) => danger(see, a.t) - danger(see, b.t) || b.now - a.now)[0];
    if (danger(see, safe.t) < 0.2) return safe.t;
  }
  return top.sort((a, b) => b.v - a.v)[0].t;
}
function threat({ V, foes, left }) {
  if (V.only) return 0;
  let r = 0;
  for (const f of foes) r = Math.max(r, f.lock ? 1.2 : f.melds >= V.sets - 1 ? 0.7 : left < 24 ? 0.35 : 0);
  return r;
}
/** 0 安全，1 危险。 */
function danger({ V, foes, unseen, left }, t) {
  let d = 0;
  for (const f of foes) {
    const hot = f.lock ? 1 : f.melds >= V.sets - 1 ? 0.8 : left < 24 ? 0.5 : 0.1;
    let x = t >= 27 ? 0.25 * Math.min(2, unseen[t]) : [0.55, 0.65, 0.85, 1, 1, 1, 0.85, 0.65, 0.55][t % 9];
    if (f.river.includes(t)) x = 0.05;
    else if (unseen[t] === 0) x *= 0.5;
    d = Math.max(d, x * hot);
  }
  return d;
}

/** 别人打出 t：要不要吃、碰、杠。opts: [{ a: 'chi' | 'peng' | 'gang', k }]，返回选中的一项或 null。 */
export function pickCall(see, t, opts) {
  const { V, c, melds, que } = see;
  const before = worth(V, c, melds, que);
  let best = null;
  for (const o of opts) {
    const m = melds.concat([{ type: o.a === 'gang' ? 'ming' : o.a, k: o.k }]);
    const w = c.slice();
    w[t]++;
    for (const x of meldTiles(m[m.length - 1])) w[x]--;
    let after;
    if (o.a === 'gang') after = worth(V, w, m, que) * (V.gang('ming').one ? 1.7 : 1.05) * 1.9;
    else {
      after = 0;
      for (const k of V.kinds) if (w[k]) { w[k]--; after = Math.max(after, worth(V, w, m, que)); w[k]++; }
      // 门清才值钱的打法，开门要多想一下
      if (!melds.length && ['taiwan', 'shanghai'].includes(V.id)) after *= 0.8;
    }
    if (after > before * 1.9 && (!best || after > best.after)) best = { o, after };
  }
  return best && best.o;
}
/** 自己手里能杠：值不值得。 */
export function wantGang(see, type, k) {
  const { V, c, melds, que } = see;
  const w = c.slice();
  let base = 0;
  for (const t of V.kinds) if (w[t]) { w[t]--; base = Math.max(base, worth(V, w, melds, que)); w[t]++; }
  const m = type === 'jia' ? melds.map((x) => (x.k === k && x.type === 'peng' ? { ...x, type: 'jia' } : x)) : melds.concat([{ type: 'an', k }]);
  w[k] -= type === 'jia' ? 1 : 4;
  return worth(V, w, m, que) >= base * (V.gang(type).all ? 0.55 : 0.93);
}
/** 定缺：留下最好做的两门。 */
export function pickQue(V, c) {
  return [0, 1, 2].map((q) => ({ q, v: worth(V, c, [], q) })).sort((a, b) => b.v - a.v)[0].q;
}
/** 换三张：同一门里挑三张最没用的。 */
export function pickSwap(V, tiles) {
  let best = null;
  const c = new Array(34).fill(0);
  tiles.forEach((x) => c[x.t]++);
  for (let s = 0; s < 3; s++) {
    const own = tiles.filter((x) => suitOf(x.t) === s);
    if (own.length < 3) continue;
    const w = c.slice();
    const out = [];
    const rest = own.slice();
    for (let i = 0; i < 3; i++) {
      let pick = null;
      rest.forEach((x, j) => { w[x.t]--; const v = [0, 1, 2].reduce((n, q) => Math.max(n, worth(V, w, [], q)), 0); w[x.t]++; if (!pick || v > pick.v) pick = { v, j }; });
      const [x] = rest.splice(pick.j, 1);
      w[x.t]--;
      out.push(x);
      if (i === 2 && (!best || pick.v > best.v)) best = { v: pick.v, out };
    }
  }
  return best.out;
}
