// 六种麻将各打很多局：牌一张不多一张不少、分加起来是零、每一步手里的张数都对。
import assert from 'node:assert/strict';
import { MjTable, freshMj, goodMj } from '../js/mj-table.js';
import { MJ, MJ_IDS, newTiles, handSize } from '../js/mj-rules.js';

const N = Number(process.argv[2]) || 60;
class Fast extends MjTable {
  async sleep() { if (!this.alive) throw new Error('stopped'); }
  show() { this.audit(); }
  audit() {
    const { S, V } = this;
    if (!this.all || S.phase || !S.dice || this.dealing) return;
    const ids = new Set();
    let n = 0;
    const eat = (l) => l.forEach((x) => { n++; ids.add(x.id); });
    eat(S.wall);
    [0, 1, 2, 3].forEach((s) => { eat(S.hands[s]); eat(S.river[s]); eat(S.flowers[s]); S.melds[s].forEach((m) => eat(m.tiles)); });
    if (S.bao) eat([S.bao]);
    if (S.extra) eat(S.extra.tiles.filter((x) => !ids.has(x.id)));
    assert.equal(ids.size, n, '有牌重复');
    if (!this.horsesGone && !S.extra && !V.horses) assert.equal(n, this.all, V.id + ' 少了牌');
  }
}
export async function play(id, n, each) {
  let m = freshMj();
  const st = { hands: 0, flat: 0, self: 0, shot: 0, pts: {}, names: {}, final: 0, turns: 0 };
  const t = new Fast(id, m, { human: () => false, send() {}, opts: () => ({ speed: 2, quick: true }), saved() {} });
  for (let i = 0; i < n; i++) {
    const before = m.score.slice();
    const res = await t.play(m);
    const { S, V, wins } = t;
    st.hands++;
    const delta = m.score.map((x, s) => x - before[s]);
    assert.equal(delta.reduce((a, b) => a + b, 0), 0, '分不是零和');
    for (const s of [0, 1, 2, 3]) {
      const k = S.hands[s].length + S.melds[s].length * 3;
      assert.ok(k === handSize(V) || k === handSize(V) + 1, `${id} 手牌 ${k}`);
    }
    if (!V.blood) assert.ok(wins.every((w) => w.from === wins[0].from && w.t === wins[0].t), id + ' 胡完了还在打');
    if (V.blood) assert.equal(new Set(wins.map((w) => w.s)).size, wins.length);
    if (!wins.length) st.flat++;
    for (const w of wins) { st[w.from === null ? 'self' : 'shot']++; for (const [name] of w.res.list) st.names[name] = (st.names[name] || 0) + 1; }
    st.turns += S.river.reduce((a, r) => a + r.length, 0);
    each?.(t, res);
    for (const me of [0, 1, 2, 3]) JSON.stringify(res.view(me));
    if (res.final) { st.final++; m = freshMj(); }
    else assert.ok(goodMj(JSON.parse(JSON.stringify(m))));
  }
  return st;
}
/** 真人乱答、答非所问、中途掉线，牌局都要能打完。 */
async function chaos(id, n) {
  const R = (k) => Math.floor(Math.random() * k);
  let bad = 0, asked = 0, off = -1, done = 0;
  const seen = [0, 0, 0, 0];
  const t = new Fast(id, freshMj(), {
    human: (s) => s !== 3 && s !== off,
    send(s, v) {
      assert.equal(v.me, s);
      if (!v.open) for (const r of [1, 2, 3]) assert.ok(v.hands[r].every((x) => typeof x === 'number'));
      const a = v.ask;
      if (!a || seen[s] === a.n) return;
      seen[s] = a.n;
      asked++;
      const own = v.hands[0].map(([k]) => k);
      const junk = [null, 5, 'x', [], ['hu'], ['drop', -1], ['drop', 9999, true], ['gang', 3, true], ['chi', 40], {}, ['peng'], [[1]], [1, 2, 3], own.slice(0, 3)];
      const real = a.type === 'result' ? true : a.type === 'choice' ? a.options[R(a.options.length)][1]
        : a.mode === 'swap' ? a.hint
          : a.mode === 'claim' ? (R(3) ? ['pass'] : a.hu ? ['hu'] : [a.acts[0].a, a.acts[0].k, a.acts[0].ready])
            : a.hu && R(4) ? ['hu'] : a.gangs.length && R(2) ? ['gang', a.gangs[0].t] : ['drop', a.ok[R(a.ok.length)], R(2) === 0];
      const wrong = R(4) === 0 && a.type !== 'result';
      if (wrong) bad++;
      if (R(60) === 0) off = off < 0 ? R(3) : -1;
      setTimeout(() => {
        if (off === s) return t.handOver(s);
        t.answer(s, a.n, wrong ? junk[R(junk.length)] : real);
        if (wrong) setTimeout(() => t.answer(s, a.n, real), 0);
      }, 0);
    },
    opts: () => ({ speed: 2, quick: R(2) === 0 }),
    saved(m) { assert.ok(goodMj(JSON.parse(JSON.stringify(m)))); if (++done >= n) setTimeout(() => t.stop(), 5); }
  });
  t.show = function () { this.audit(); MjTable.prototype.show.call(this); };
  t.sleep = async function () { if (!this.alive) throw new (await import('../js/table.js')).Left(); await new Promise((ok) => setImmediate(ok)); };
  await t.run();
  return `${done} 局，问了 ${asked} 次，乱答 ${bad} 次`;
}
if (import.meta.url === `file://${process.argv[1]}`) {
  for (const id of MJ_IDS) {
    assert.equal(new Set(newTiles(MJ[id]).map((x) => x.id)).size, { sichuan: 108, haerbin: 112, guangdong: 136 }[id] || 144);
    const t0 = Date.now();
    const st = await play(id, N);
    const top = Object.entries(st.names).sort((a, b) => b[1] - a[1]).slice(0, 14).map(([k, v]) => k + v).join(' ');
    console.log(`${MJ[id].title} ${st.hands} 局：流局 ${st.flat}，自摸 ${st.self}，点炮 ${st.shot}，每局 ${(st.turns / st.hands).toFixed(0)} 张，${((Date.now() - t0) / st.hands).toFixed(0)} 毫秒一局\n   ${top}`);
  }
  for (const id of MJ_IDS) console.log(`${MJ[id].title} 三个真人，乱答加掉线：` + (await chaos(id, Math.min(25, N))));
}
{
  // 吃碰杠的时候放大的那张，必须就是刚打出来的那张，四家看到的是同一张
  const seen = { chi: 0, peng: 0, gang: 0 };
  for (const id of ['taiwan', 'haerbin', 'sichuan', 'guobiao']) for (let g = 0; g < 6; g++) {
    const t = new MjTable(id, freshMj(), { human: () => false, send() {}, opts: () => ({ speed: 2, quick: true }), saved() {} });
    const stop = new Error('一局就够');
    let last = null;
    t.sleep = async function () {
      const { S } = this;
      if (S.open) throw stop;
      if (S.call) {
        const { tiles, hit, a, s } = S.call;
        seen[a]++;
        assert.equal(tiles[hit], last, '放大的不是刚打的那张');
        assert.deepEqual(S.melds[s].at(-1).tiles.map((x) => x.t).sort((p, q) => p - q), [...tiles].sort((p, q) => p - q));
        for (let me = 0; me < 4; me++) { const v = this.view(me).call; assert.equal((v.s + me) % 4, s); assert.equal(v.tiles[v.hit], last); }
      }
      if (S.last) last = S.last.t;
    };
    await t.play(t.match).catch((e) => { if (e !== stop) throw e; });
  }
  assert.ok(seen.chi && seen.peng && seen.gang, JSON.stringify(seen));
  console.log('ok  吃碰杠放大的就是刚打的那张', JSON.stringify(seen));
}
