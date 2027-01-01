// 另写一套最笨的算法来核对：能不能和、差几张听、每种地方规矩的分，再看电脑有没有偷看。
import assert from 'node:assert/strict';
import { MJ, waitsOf, newTiles } from '../js/mj-rules.js';
import { away, counts, splits } from '../js/mj-tiles.js';
import { MjTable, freshMj } from '../js/mj-table.js';
import { play } from './mj.mjs';

const R = (n) => Math.floor(Math.random() * n);
const T = (s) => { const o = []; for (const [, n, q] of s.matchAll(/(\d+)([mpsz])/g)) for (const d of n) o.push('mpsz'.indexOf(q) * 9 + Number(d) - 1); return o; };

// 1. 能不能和：从每一张可能的将开始，把剩下的从小到大硬拆
function win(tiles) {
  const a = tiles.slice().sort((x, y) => x - y);
  const strip = (l) => {
    if (!l.length) return true;
    const [f] = l;
    if (l[1] === f && l[2] === f && strip(l.slice(3))) return true;
    if (f < 27 && f % 9 < 7) { const i = l.indexOf(f + 1), j = l.indexOf(f + 2); if (i > 0 && j > 0) return strip(l.filter((_, q) => q !== 0 && q !== i && q !== j)); }
    return false;
  };
  return [...new Set(a)].some((p) => { const i = a.indexOf(p); return a[i + 1] === p && strip(a.filter((_, q) => q !== i && q !== i + 1)); });
}
// 2. 差几张：一张一张换，换到和为止
function slowAway(tiles, kinds, max) {
  if (win(tiles)) return 0;
  if (!max) return 99;
  let best = 99;
  for (const i of new Set(tiles.map((t) => tiles.indexOf(t)))) for (const k of kinds) {
    if (k === tiles[i] || tiles.filter((t) => t === k).length > 3) continue;
    const w = tiles.slice();
    w[i] = k;
    best = Math.min(best, 1 + slowAway(w, kinds, Math.min(max, best) - 1));
    if (best === 1) return 1;
  }
  return best;
}
let n = 0;
for (let i = 0; i < 60000; i++) {
  const pool = R(2) ? [0, 1, 2, 3, 4, 5, 6, 7, 8] : [0, 1, 2, 3, 4, 5, 6, 7, 8, 27, 28, 9, 10, 11];
  const c = new Array(34).fill(0);
  const t = [];
  const size = [5, 8, 11, 14][R(4)];
  while (t.length < size) { const k = pool[R(pool.length)]; if (c[k] < 4) { c[k]++; t.push(k); } }
  const w = win(t);
  assert.equal(splits(c, (size - 2) / 3).length > 0, w, t.join());
  assert.equal(away(c, (size - 2) / 3) === 0, w, t.join());
  n += w;
}
console.log(`能不能和：6 万手对得上，其中 ${n} 手能和`);
for (let i = 0; i < 260; i++) {
  const c = new Array(34).fill(0);
  const t = [];
  const pool = [0, 1, 2, 3, 4, 5, 6, 7, 8, 27, 28];
  while (t.length < 8) { const k = pool[R(pool.length)]; if (c[k] < 3) { c[k]++; t.push(k); } }
  const slow = slowAway(t, pool, 2);
  const fast = away(c, 2);
  if (slow <= 2) assert.ok(fast <= slow && fast > 0 === slow > 0, t.join() + ` 慢 ${slow} 快 ${fast}`);
  else assert.ok(fast >= 2, t.join() + ` 慢 ${slow} 快 ${fast}`);
  if (slow === 1) assert.equal(fast, 1);
}
console.log('差几张：260 手对得上');

// 3. 手写的例子，按规则文字一条条算
const base = (V, hand, more = {}) => {
  const melds = more.melds || [];
  const c = counts(T(hand));
  const win = more.w === undefined ? T(hand).at(-1) : T(more.w)[0];
  const x = { self: false, gang: false, rob: false, last: false, first: null, seat: 1, round: 0, flowers: [], lock: true, que: -1, fourth: false, ...more, c, melds, win };
  c[win]--;
  x.waits = more.waits || waitsOf(V, c, melds);
  c[win]++;
  return x;
};
const P = (k) => ({ type: 'peng', k: T(k)[0] });
const C = (k) => ({ type: 'chi', k: T(k)[0] });
const M = (k) => ({ type: 'ming', k: T(k)[0] });
const A = (k) => ({ type: 'an', k: T(k)[0] });
const pts = (id, hand, more) => MJ[id].score(base(MJ[id], hand, more))?.pts ?? null;
const cases = [
  // 四川：番数 → 2 的几次方
  ['sichuan', '123m456m789p234p55p', {}, 1], ['sichuan', '123m456m789p234p55p', { self: true }, 2], ['sichuan', '234m456m678p234p55p', {}, 2],
  ['sichuan', '111m333m555p777p99p', {}, 2], ['sichuan', '123m456m789m234m55m', {}, 4], ['sichuan', '1133557799m1133p', {}, 4], ['sichuan', '1111335577m1133p', {}, 8],
  ['sichuan', '222m555m888p222p55p', {}, 8], ['sichuan', '22m', { melds: [P('1p'), P('3p'), P('6m'), P('9m')] }, 4],
  ['sichuan', '123m789m123p789p99m', {}, 4], ['sichuan', '2255m22555588p22s', {}, 32], ['sichuan', '123m456m789p234p55p', { que: 1 }, null],
  ['sichuan', '123m456m789p234p55p', { first: 'di', self: true }, 64], ['sichuan', '11m', { melds: [M('2m'), M('3m'), A('4m'), M('5m')] }, 64], ['sichuan', '123m456m789p234p55p', { rob: true, last: true }, 4],
  // 广东：2 分 × 倍数，只能自摸
  ['guangdong', '123m456m789p234p55p', {}, null], ['guangdong', '123m456m789p234p55p', { self: true }, 2], ['guangdong', '123m456m789p234p55p', { rob: true }, 4],
  ['guangdong', '111m333m555p777p99p', { self: true }, 4], ['guangdong', '123m456m789m111z55m', { self: true }, 4], ['guangdong', '123m456m789m234m55m', { self: true }, 8],
  ['guangdong', '1133557799m1133p', { self: true }, 4], ['guangdong', '1111335577m1133p', { self: true }, 8], ['guangdong', '11335577992244m', { self: true }, 12],
  ['guangdong', '111m333m555m111z99m', { self: true }, 8], ['guangdong', '111m999m111p111z99p', { self: true }, 12], ['guangdong', '111m333m555m777m99m', { self: true }, 12],
  ['guangdong', '555z666z77z123m456p', { self: true }, 12], ['guangdong', '111z222z333z44z123m', { self: true }, 12], ['guangdong', '111z222z333z55z666z', { self: true }, 16],
  ['guangdong', '111m999m111p999p11s', { self: true }, 16], ['guangdong', '555z666z777z123m44p', { self: true }, 16], ['guangdong', '111z222z333z444z55m', { self: true }, 20],
  ['guangdong', '19m19p19s12345677z', { self: true }, 20], ['guangdong', '111m333m555p777p99p', { self: true, gang: true }, 8],
  // 上海：倍数 ×（花 + 1），20 封顶
  ['shanghai', '123m456m789p234p55p', {}, null], ['shanghai', '123m456m789p234p55p', { flowers: [34, 31] }, 6], ['shanghai', '456m789p234p55p', { flowers: [34], melds: [C('1m')] }, 2],
  ['shanghai', '456m789p234p55p', { flowers: [34], melds: [C('1m')], lock: false }, null], ['shanghai', '456m789p234p55p', { self: true, melds: [C('1m')] }, 20], ['shanghai', '456m789p55p', { melds: [C('1m'), P('1z')] }, 2],
  ['shanghai', '333m555p99p', { flowers: [35], melds: [P('1m'), P('7p')] }, 4], ['shanghai', '55p', { flowers: [35], melds: [P('1m'), P('7p'), C('2m'), M('3s')] }, 6],
  ['shanghai', '456m789m234m55m', { flowers: [34], melds: [C('1m')] }, 20], ['shanghai', '333m555m99m', { flowers: [34], melds: [P('1m'), P('7m')] }, 40], ['shanghai', '456m789m111z22z', { flowers: [34], melds: [C('1m')], w: '4m' }, 6],
  ['shanghai', '333m555p777p99p', { flowers: [34, 35, 36], melds: [A('1z')] }, 20],
  // 哈尔滨：底分 × 翻倍；没听牌、没开门、一门、缺幺九、缺顺子、缺刻子都不能胡
  ['haerbin', '456m789p222s55p', { melds: [C('1m')], w: '4m' }, 1], ['haerbin', '456m789p222s55p', { melds: [C('1m')], w: '4m', self: true }, 2], ['haerbin', '456m789p222s55p', { melds: [C('1m')], w: '5m' }, 2],
  ['haerbin', '456m789p222s55p', { melds: [C('1m')], w: '5m', self: true }, 4], ['haerbin', '456m789p222s55p', { melds: [C('1m')], w: '5m', self: true, touch: true, bao: 20 }, 8], ['haerbin', '456m789p222s55p', { melds: [C('1m')], w: '5m', self: true, touch: true, bao: 4 }, 16],
  ['haerbin', '456m789p222s55p', { melds: [C('1m')], w: '4m', self: true, touch: true, bao: 3 }, 4], ['haerbin', '456m789p222s55p', { melds: [C('1m')], w: '4m', rob: true }, 2],
  ['haerbin', '456m789p222s55p', { melds: [C('1m')], lock: false }, null], ['haerbin', '123m456m789p222s55p', {}, null], ['haerbin', '456m789p55p', { melds: [A('2s'), A('1m')] }, null],
  ['haerbin', '456m789m222m55m', { melds: [C('1m')] }, null], ['haerbin', '456m789m222m55z', { melds: [C('1m')] }, null], ['haerbin', '456m567p222s55p', { melds: [C('2m')] }, null], ['haerbin', '444m777p222s55p', { melds: [P('1m')] }, null],
  ['haerbin', '456m789p234s55p', { melds: [C('1m')] }, null], ['haerbin', '456m789p234s55z', { melds: [C('1m')], w: '4m' }, 1], ['haerbin', '456m567p234s55z', { melds: [C('2m')], w: '4m' }, 1], ['haerbin', '55p', { melds: [C('1m'), P('2s'), C('7p'), C('4m')] }, null],
  ['haerbin', '12s55p', { melds: [C('1m'), P('2s'), C('7p')], w: '5p' }, null], ['haerbin', '123s55p', { melds: [C('1m'), P('2s'), C('7p')], w: '3s' }, 1], ['haerbin', '1133557799m11p55z', {}, null],
  // 台湾：台数
  ['taiwan', '123m456m789p234p567s99s', { w: '1m' }, 3], ['taiwan', '123m456m789p234p567s99s', { w: '1m', self: true }, 3], ['taiwan', '123m456m789p234p99s', { w: '1m', melds: [C('5s')] }, 2],
  ['taiwan', '123m456m789p234p99s', { w: '1m', melds: [C('5s')], flowers: [35] }, 1], ['taiwan', '123m456m789p234p99s', { w: '1m', melds: [C('5s')], flowers: [34] }, 0],
  ['taiwan', '99s', { melds: [C('5s'), C('1m'), C('4m'), C('7p'), C('2p')] }, 2], ['taiwan', '99s', { self: true, melds: [C('5s'), C('1m'), C('4m'), C('7p'), C('2p')] }, 2],
  ['taiwan', '111m333m555p99p', { w: '1m', melds: [P('7p'), P('2s')] }, 4], ['taiwan', '111m333m555p99p', { w: '1m', self: true, melds: [P('7p'), P('2s')] }, 7],
  ['taiwan', '123m456m55m', { w: '1m', melds: [P('5z'), P('1z'), C('7m')] }, 6], ['taiwan', '123m456m55m', { w: '1m', melds: [P('2m'), C('7m'), C('4m')] }, 8],
  ['taiwan', '555z666z77z123m', { w: '1m', melds: [C('4p'), C('7s')] }, 4], ['taiwan', '123m55m', { w: '1m', melds: [P('5z'), P('6z'), P('7z'), C('7p')] }, 8], ['taiwan', '44z123m', { w: '1m', melds: [P('1z'), P('2z'), P('3z'), C('7p')] }, 8],
  ['taiwan', '55m', { melds: [P('1z'), P('2z'), P('3z'), P('4z'), C('7p')] }, 18]
];
for (const [id, hand, more, want] of cases) {
  const got = pts(id, hand, more);
  assert.equal(got, want, `${MJ[id].title} ${hand} ${JSON.stringify(more)} 应该 ${want}，算成 ${got}：${JSON.stringify(MJ[id].score(base(MJ[id], hand, more))?.list)}`);
}
console.log(`各地算分：${cases.length} 个例子对得上`);

// 4. 付钱
const pay = (id, o) => MJ[id].pay({ alive: [0, 1, 2, 3], dealer: 0, lian: 0, extra: [], ...o, res: { list: [], ...o.res } });
const eq = (a, b) => assert.deepEqual(a.map((x) => x || 0), b);
eq(pay('sichuan', { winner: 1, from: null, res: { pts: 4 }, alive: [0, 1, 3] }), [-4, 8, 0, -4]);
eq(pay('guangdong', { winner: 1, from: null, res: { pts: 2 }, extra: T('1m2m6p2z') }), [-8, 24, -8, -8]); // 二、六、南中三匹
eq(pay('guangdong', { winner: 1, from: 2, res: { pts: 4 }, extra: T('1m1m1p1z') }), [0, 12, -12, 0]);
// 哈尔滨：各付各的，没听牌点炮和没开门底分按 4，抢杠一家包
const yes = [true, true, true, true];
const H = (o) => eq(pay('haerbin', { open: yes, lock: yes, ...o }), o.want);
H({ winner: 1, from: 2, res: { base: 1, mult: 1 }, want: [-1, 3, -1, -1] });
H({ winner: 1, from: 2, res: { base: 1, mult: 2 }, lock: [true, true, false, true], want: [-2, 12, -8, -2] });
H({ winner: 1, from: null, res: { base: 2, mult: 4 }, open: [false, true, true, true], want: [-16, 32, -8, -8] });
H({ winner: 1, from: 2, res: { base: 2, mult: 2 }, rob: true, open: [true, true, true, false], want: [0, 16, -16, 0] });
eq(pay('guobiao', { winner: 1, from: 2, res: { pts: 10 } }), [-8, 34, -18, -8]);
eq(pay('guobiao', { winner: 1, from: null, res: { pts: 10 } }), [-18, 54, -18, -18]);
eq(pay('taiwan', { winner: 1, from: null, res: { pts: 2 }, lian: 2 }), [-10, 20, -5, -5]);
eq(pay('taiwan', { winner: 0, from: 3, res: { pts: 2 }, lian: 1 }), [8, 0, 0, -8]);
console.log('付钱：对得上');

// 5. 电脑不偷看：每次要电脑拿主意时，把别人的手牌和牌墙换掉再问一次，主意不能变
let asked = 0;
class Spy extends MjTable {
  async sleep() { if (!this.alive) throw new Error('stopped'); }
  show() {}
  sight(s) {
    const S = this.S;
    const see = super.sight(s);
    const real = { hands: S.hands, wall: S.wall, bao: S.bao };
    const hidden = [0, 1, 2, 3].filter((o) => o !== s).flatMap((o) => S.hands[o]).concat(S.wall, S.bao && !S.lock[s] ? [S.bao] : []);
    for (let i = hidden.length - 1; i > 0; i--) { const j = R(i + 1); [hidden[i], hidden[j]] = [hidden[j], hidden[i]]; }
    S.hands = S.hands.map((h, o) => (o === s ? h : hidden.splice(0, h.length)));
    if (S.bao && !S.lock[s]) S.bao = hidden.pop();
    S.wall = hidden;
    const again = super.sight(s);
    Object.assign(S, real);
    const plain = (x) => JSON.stringify({ ...x, V: 0, score: 0 });
    assert.equal(plain(again), plain(see), '电脑看到了不该看的');
    asked++;
    return see;
  }
}
for (const id of Object.keys(MJ)) {
  const t = new Spy(id, freshMj(), { human: () => false, send() {}, opts: () => ({ speed: 2, quick: true }), saved() {} });
  for (let i = 0; i < 12; i++) await t.play(freshMj());
}
console.log(`不偷看：${asked} 次`);

// 6. 发给客人的画面里没有别人的牌
let views = 0;
let baos = 0;
class Peek extends MjTable {
  async sleep() { if (!this.alive) throw new Error('stopped'); }
  show() {
    if (R(12) || !this.k) return;
    for (let me = 0; me < 4; me++) {
      const v = this.view(me);
      views++;
      if (this.S.open) continue;
      if (this.S.bao) { baos++; assert.equal(Array.isArray(v.bao), this.S.lock[me], '宝牌只给听了牌的人看'); assert.equal(v.info.some(([k, x]) => k === '宝牌' && x !== '听牌才能看'), this.S.lock[me]); }
      for (const r of [1, 2, 3]) assert.ok(v.hands[r].every((x) => typeof x === 'number'));
      assert.ok(!JSON.stringify(v).includes('"wall":['));
      if (this.V.dark) for (const r of [1, 2, 3]) for (const m of v.melds[r]) if (m.type === 'an') assert.ok(m.tiles.every((x) => typeof x === 'number'));
    }
  }
}
for (const id of Object.keys(MJ)) {
  const t = new Peek(id, freshMj(), { human: (s) => false, send() {}, opts: () => ({ speed: 2, quick: true }), saved() {} });
  for (let i = 0; i < (id === 'haerbin' ? 80 : 6); i++) await t.play(freshMj());
}
assert.ok(baos > 50);
console.log(`画面不泄露：${views} 张，其中有宝牌的 ${baos} 张`);

// 7. 每一手和牌再用笨办法拆一遍
const special = /七对|豪华|摸宝|十三幺|不靠|组合龙|八仙/;
for (const id of Object.keys(MJ)) {
  let k = 0;
  await play(id, id === 'guobiao' ? 25 : 120, (t) => {
    for (const w of t.wins) {
      if (w.res.list.some(([x]) => special.test(x))) continue;
      const h = t.S.hands[w.s].map((x) => x.t);
      if (w.from !== null) h.push(w.t);
      assert.ok(win(h), id + ' ' + h.join());
      if (id === 'guobiao') assert.ok(w.res.pts - t.S.flowers[w.s].length >= 8);
      if (id === 'guangdong') assert.ok(w.from === null || w.rob);
      if (id === 'haerbin') {
        const S = t.S;
        const all = h.concat(S.melds[w.s].flatMap((m) => m.tiles.map((x) => x.t)));
        assert.ok(S.lock[w.s] && S.melds[w.s].some((m) => m.type !== 'an') && S.melds[w.s].length < 4, '没听牌或没开门');
        assert.ok(new Set(all.filter((x) => x < 27).map((x) => Math.floor(x / 9))).size > 1 && all.some((x) => x > 27 || x % 9 % 8 === 0), '缺门或没幺九');
        if (w.from !== null && !w.rob) assert.ok(S.wall.length > 3, '最后四张还点炮');
      }
      if (id === 'sichuan') assert.ok(!h.concat(t.S.melds[w.s].flatMap((m) => m.tiles.map((x) => x.t))).some((x) => Math.floor(x / 9) === t.S.que[w.s]));
      k++;
    }
  });
  console.log(`${MJ[id].title}：${k} 手和牌复查过`);
}
assert.equal(newTiles(MJ.shanghai).filter((x) => MJ.shanghai.flowers.includes(x.t)).length, 20);
