// 出牌顺序、接风、结束、进贡、升级：另写一份流程对照，并把整场打到 A。
import assert from 'node:assert/strict';
import { Table, freshMatch, Left } from '../js/table.js';
import { ClimbHand, makeRules, tribute, options, returnable } from '../js/climb.js';
import { newDeck, shuffle, below, BJ } from '../js/cards.js';
import { settle } from '../js/shengji.js';
const N = Number(process.argv[2] || 300);

// 1. 轮到谁：每次把“还没表态的人”按座位顺序数一遍
for (const id of ['guandan', 'daguai', 'doudizhu']) {
  let wind = 0;
  for (let g = 0; g < N; g++) {
    const d = shuffle(newDeck(2));
    const lord = id === 'doudizhu' ? below(4) : null;
    const per = id === 'doudizhu' ? 25 : 27;
    const hands = [0, 1, 2, 3].map((s) => d.slice(0, per * 4).filter((_, i) => i % 4 === s));
    if (lord !== null) hands[lord].push(...d.slice(per * 4));
    const H = new ClimbHand({ rules: makeRules(id, 2 + below(13)), hands, leader: lord ?? below(4), landlord: lord });
    let count = hands.map((h) => h.length);
    let turn = H.turn;
    let owner = null; // 桌上最大的是谁出的
    let said = new Set(); // 这手之后表过态的
    let banned = new Set(); // 大怪路子：这一轮过了就不能再出
    const out = [];
    while (!H.over) {
      assert.equal(H.turn, turn, id + ' 轮次不对');
      const o = options(H.rules, H.hands[turn], H.prev);
      const p = H.think(turn) || (H.prev && below(6) === 0 && o.length ? o[below(o.length)] : null);
      if (p) {
        H.play(p);
        count[turn] -= p.cards.length;
        assert.equal(H.hands[turn].length, count[turn]);
        if (!count[turn]) out.push(turn);
        owner = turn;
        said = new Set([turn]);
      } else {
        assert.ok(owner !== null, '领出不能不要');
        H.pass();
        said.add(turn);
        if (id === 'daguai') banned.add(turn);
      }
      // 该不该结束
      const mates = (s) => (lord === null ? [s, (s + 2) % 4] : [s]);
      const ended = id === 'doudizhu' ? out.length > 0 : [0, 1].some((s) => mates(s).every((x) => !count[x])) || out.length === 3;
      assert.equal(H.over, ended, id + ' 结束时机不对');
      if (ended) break;
      let next = null;
      for (let i = 1; i < 4 && next === null; i++) { const s = (turn + i) % 4; if (count[s] && !said.has(s) && !banned.has(s)) next = s; }
      if (next === null) { // 一圈没人要
        next = owner;
        if (!count[owner]) { wind++; const m = (owner + 2) % 4; next = lord === null && count[m] ? m : [1, 2, 3].map((i) => (owner + i) % 4).find((s) => count[s]); }
        owner = null;
        said = new Set();
        banned = new Set();
        assert.equal(H.prev, null, '新一轮桌上应该是空的');
      }
      turn = next;
    }
  }
  console.log(`ok  ${id}：${N} 局的轮次、结束时机一致，接风 ${wind} 次`);
}

// 2. 进贡
let resist = 0;
let twice = 0;
for (let g = 0; g < N * 20; g++) {
  const level = 2 + below(13);
  const R = makeRules('guandan', level);
  const d = shuffle(newDeck(2));
  const hands = [0, 1, 2, 3].map((s) => d.filter((_, i) => i % 4 === s));
  const first = below(4);
  const mate = (first + 2) % 4;
  const others = shuffle([0, 1, 2, 3].filter((s) => s !== first && s !== mate));
  const place = below(3); // 搭档第几
  const order = [first, ...(place === 0 ? [mate, ...others] : place === 1 ? [others[0], mate, others[1]] : [...others, mate])];
  const pays = tribute(R, order, hands);
  const givers = place === 0 ? others : [order[3]];
  const bigs = givers.reduce((n, s) => n + hands[s].filter((c) => c.r === BJ).length, 0);
  if (bigs === 2) { assert.equal(pays, null); resist++; continue; }
  assert.equal(pays.length, givers.length);
  for (const p of pays) {
    assert.ok(givers.includes(p.from) && hands[p.from].includes(p.card));
    assert.ok(!(p.card.s === 'h' && p.card.r === level), '不能进贡逢人配');
    assert.ok(hands[p.from].filter((c) => !(c.s === 'h' && c.r === level)).every((c) => R.ord(c.r) <= R.ord(p.card.r)), '要进最大的');
    const back = returnable(R, hands[p.to]);
    assert.ok(back.length && (back.length === 1 || back.every((c) => c.r <= 10)));
  }
  assert.equal(pays[0].to, order[0]);
  if (pays.length === 2) { twice++; assert.equal(pays[1].to, order[1]); assert.ok(R.ord(pays[0].card.r) >= R.ord(pays[1].card.r)); }
}
console.log(`ok  进贡 ${N * 20} 次，抗贡 ${resist}，双下 ${twice}`);

// 照规矩一级一级走：5、10、K 到了就停，没坐庄就不能从必打的级往上走；坐庄打 J 输了退回 2
const met = { stop: 0, wait: 0, hook: 0 };
function checkLevels(id, before, m, t) {
  const s = settle(id === 'sishi' ? 1 : 2, t.H.score);
  const dt = t.H.dealer % 2;
  const team = s.side ? 1 - dt : dt;
  const must = new Set([5, 10, 13]);
  const want = before.lv.slice();
  for (let k = 0; k < s.steps && want[team] < 14; k++) {
    if (must.has(want[team]) && (k || s.side)) { met[k ? 'stop' : 'wait']++; break; }
    want[team]++;
  }
  if (s.side && before.lv[dt] === 11) { want[dt] = 2; met.hook++; }
  assert.deepEqual(m.lv, want, id + ' 级数不对 ' + JSON.stringify([before, m, s]));
}
// 3. 整场打到 A：级数不乱跳，结束条件对
Table.prototype.sleep = async function () { if (!this.alive) throw new Left(); await null; };
for (const id of ['sishi', 'bashi', 'daguai', 'guandan', 'doudizhu']) {
  let done = 0;
  let wins = 0;
  let maxHands = 0;
  let n = 0;
  const want = id === 'doudizhu' ? 60 : 6;
  await new Promise((ok, no) => {
    let before = freshMatch(id);
    const t = new Table(id, freshMatch(id), {
      human: () => false,
      opts: () => ({ speed: 2, quick: true }),
      send() {},
      saved(m) {
        try {
          done++;
          n++;
          if (id === 'doudizhu') { assert.equal(m.score.reduce((a, b) => a + b, 0), 0); if (done >= want) { t.stop(); ok(); } return; }
          const reset = m.lv[0] === 2 && m.lv[1] === 2 && m.dealer === null && m.order === null;
          if (reset && Math.max(...before.lv) === 14) { wins++; maxHands = Math.max(maxHands, n); n = 0; }
          else {
            const up = [m.lv[0] - before.lv[0], m.lv[1] - before.lv[1]];
            if (id === 'sishi' || id === 'bashi') checkLevels(id, before, m, t);
            else assert.ok(up.every((x) => x >= 0 && x <= 3) && up.filter((x) => x > 0).length <= 1, id + ' 级数乱跳 ' + JSON.stringify([before, m]));
            assert.ok(m.lv.every((x) => x <= 14));
            if (id === 'sishi' || id === 'bashi') {
              assert.ok(m.dealer >= 0 && m.dealer < 4);
              const side = t.H.result.side;
              if (before.dealer !== null) assert.equal(m.dealer, (before.dealer + (side ? 1 : 2)) % 4, '下一个庄家不对');
              const s = settle(id === 'sishi' ? 1 : 2, t.H.score);
              assert.equal(s.side, side);
            }
          }
          before = structuredClone(reset ? freshMatch(id) : m);
          if (wins >= want) { t.stop(); ok(); }
          assert.ok(n < 3000, id + ' 一场打不完');
        } catch (e) { t.stop(); no(e); }
      }
    });
    t.run().catch(no);
  });
  console.log(id === 'doudizhu' ? `ok  doudizhu：${done} 局，总分始终为零` : `ok  ${id}：打完 ${wins} 整场，共 ${done} 局，最长一场 ${maxHands} 局`);
}
assert.ok(met.stop && met.wait && met.hook, '必打和勾到底都要碰到 ' + JSON.stringify(met));
console.log('ok  必打停下、必打要坐庄、一勾到底', JSON.stringify(met));
process.exit(0);
