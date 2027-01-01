// node tests/run.mjs [每种玩法模拟几局]
import assert from 'node:assert/strict';
import { newDeck, shuffle, cut, below, without, SJ, BJ, sumPoints } from '../js/cards.js';
import { makeRules, classify, resolve, options, beats, choose, bidValue, ClimbHand, guandanSteps, daguaiSteps, handScore } from '../js/climb.js';
import { Trump, ShengjiHand, checkLead, checkFollow, split, settle, climb as climbTo, levels, thinkDeclare, declareOptions, turnBottom } from '../js/shengji.js';

const N = Number(process.argv[2] || 300);
let uid = 1000;
const C = (t) => t.split(' ').map((x) => (x === 'BJ' || x === 'SJ' ? { id: uid++, r: x === 'BJ' ? BJ : SJ, s: 'j' } : { id: uid++, s: x[0], r: { A: 14, K: 13, Q: 12, J: 11 }[x.slice(1)] || Number(x.slice(1)) }));
const test = (name, fn) => { fn(); console.log('ok  ' + name); };

test('洗牌：108 张不多不少，切牌不丢牌', () => {
  const d = cut(shuffle(newDeck(2)), 37);
  assert.equal(new Set(d.map((c) => c.id)).size, 108);
  assert.equal(newDeck(1).length, 54);
});
test('洗牌：每张牌到每个位置的机会一样（卡方检验）', () => {
  const n = 54;
  const T = 40000;
  const hit = Array.from({ length: n }, () => new Array(n).fill(0));
  const deck = newDeck(1);
  let near = 0;
  for (let t = 0; t < T; t++) {
    const d = shuffle(deck);
    d.forEach((c, i) => { hit[c.id][i]++; if (i && Math.abs(c.id - d[i - 1].id) === 1) near++; });
  }
  const e = T / n;
  const chi = hit.flat().reduce((x, o) => x + (o - e) ** 2 / e, 0);
  const df = (n - 1) ** 2;
  const z = (chi - df) / Math.sqrt(2 * df);
  console.log(`    卡方 ${chi.toFixed(0)}，自由度 ${df}，偏离 ${z.toFixed(2)} 个标准差；平均相邻 ${(near / T).toFixed(2)} 处，理论 ${(2 * (n - 1) / n).toFixed(2)}`);
  assert.ok(Math.abs(z) < 4.5);
  assert.ok(Math.abs(near / T - (2 * (n - 1)) / n) < 0.05);
});

const g = makeRules('guandan', 10);
const top = (R, t) => classify(R, C(t))[0];
test('掼蛋：牌型和逢人配', () => {
  assert.equal(top(g, 'h10').key, 15);
  assert.equal(top(g, 'h10 s7').type, 'pair');
  assert.equal(top(g, 's7 h7 c7 h10').type, 'bomb');
  assert.equal(top(g, 'SJ h10'), undefined);
  assert.equal(top(g, 'SJ BJ'), undefined);
  assert.equal(top(g, 's3 s4 s5 s6 h10').type, 'sflush');
  assert.equal(top(g, 'sA h2 s3 s4 s5').key, 5);
  assert.equal(top(g, 's10 hJ sQ sK sA').key, 14);
  assert.equal(top(g, 'sQ hQ sK hK sA hA').type, 'tube');
  assert.equal(top(g, 'sK hK dK sA hA cA').type, 'plate');
  assert.equal(top(g, 's3 h3 s4 h4 h10').rank, 4);
  assert.equal(top(g, 's3 h3 c3 SJ SJ').type, 'full');
  assert.equal(top(g, 's3 h4 c5 d6'), undefined);
});
test('掼蛋：炸弹大小', () => {
  const list = ['s3 h3 c3 d3', 's9 h9 c9 d9', 's3 h3 c3 d3 s3', 's4 s5 s6 s7 s8', 's3 h3 c3 d3 s3 h3', 'SJ SJ BJ BJ'].map((t) => top(g, t));
  for (let i = 1; i < list.length; i++) { assert.ok(beats(list[i], list[i - 1])); assert.ok(!beats(list[i - 1], list[i])); }
  assert.ok(beats(list[0], top(g, 'BJ')));
});
test('电脑出的牌也按最大牌型记：三怪带 8 和 6 是四个 8，四个 7 压不住', () => {
  const d = makeRules('daguai', 4);
  const east = C('BJ BJ SJ d8 c6 d3');
  const north = C('c7 d7 c7 SJ h10 s3');
  const H = new ClimbHand({ rules: d, hands: [C('s3'), east, north, C('s5')], leader: 1 });
  const weak = { type: 'full', group: '5', bomb: 0, tier: 3, key: 8, sub: 0, rank: 8, cards: east.slice(0, 5) };
  H.play(weak);
  assert.equal(H.prev.type, 'four');
  assert.equal(H.prev.rank, 8);
  assert.throws(() => H.play({ type: 'four', group: '5', bomb: 0, tier: 4, key: 7, cards: north.slice(0, 5) }));
  assert.ok(options(d, north, H.prev).every((p) => beats(p, H.prev)));
});
test('大怪路子：两张怪补三张同花，不能说要不起', () => {
  const d = makeRules('daguai', 4);
  const prev = top(d, 's6 s4 SJ sA s8');
  const got = options(d, C('c11 c5 h3 d4 d10 BJ d7 c12 SJ'), prev);
  assert.ok(got.some((p) => p.type === 'flush' && beats(p, prev)));
});
test('斗地主：不能三带一，2 和怪不进顺子', () => {
  const d = makeRules('doudizhu');
  assert.equal(top(d, 's3 h3 c3 d5'), undefined);
  assert.equal(top(d, 's3 h4 c5 d6 s7 h8').type, 'straight');
  assert.equal(top(d, 's10 hJ cQ dK sA h2'), undefined);
  assert.equal(top(d, 's3 h3 c3 s4 h4 c4 s9 h9 s6 h6').type, 'wings');
  assert.equal(top(d, 's3 h3 c3 s4 h4 c4').type, 'plane');
  assert.equal(top(d, 's3 h3 s4 h4 s5 h5').type, 'pairs');
  assert.ok(beats(top(d, 's3 h3 c3 d3 s3'), top(d, 's2 h2 c2 d2')));
  assert.ok(top(d, 'h2').key > top(d, 'sA').key);
});
test('大怪路子：五张牌型从小到大，怪当百搭', () => {
  const d = makeRules('daguai', 2);
  const five = ['s3 h4 c5 d6 s7', 's3 s5 s8 s9 sJ', 's3 h3 c3 d4 s4', 's3 h3 c3 d3 s9', 's3 s4 s5 s6 s7', 's3 h3 c3 d3 s3'].map((t) => top(d, t));
  assert.deepEqual(five.map((p) => p.type), ['straight', 'flush', 'full', 'four', 'sflush', 'five']);
  for (let i = 1; i < five.length; i++) assert.ok(beats(five[i], five[i - 1]));
  assert.equal(top(d, 's3 h3 c3 d3'), undefined);
  assert.equal(top(d, 's9 h9 c9 BJ SJ').type, 'five');
  assert.equal(top(d, 'SJ s8').rank, 8);
  assert.ok(beats(top(d, 'BJ BJ'), top(d, 'BJ SJ')));
  assert.ok(!beats(top(d, 'SJ SJ'), top(d, 'BJ SJ')));
  assert.ok(beats(top(d, 'SJ'), top(d, 's2')));
});

const T = new Trump(8, 's');
const L = (t) => { const cards = C(t); return { cards, suit: T.suitOf(cards[0]), units: split(T, cards) }; };
test('升级：主牌顺序和拖拉机', () => {
  assert.equal(T.suitOf(C('h8')[0]), 'T');
  assert.equal(split(T, C('h7 h7 h9 h9'))[0].kind, 't');
  assert.equal(split(T, C('sA sA h8 h8 s8 s8 SJ SJ BJ BJ'))[0].len, 5);
  assert.equal(split(T, C('h8 h8 d8 d8'))[0].kind, 'p');
  assert.equal(split(T, C('hA hA h2 h2'))[0].kind, 'p');
});
test('升级：跟牌', () => {
  const hand = C('h3 h3 h5 h5 h6 h6 hK cA');
  const pick = (t) => t.split(' ').map((i) => hand[i]);
  assert.ok(!checkFollow(T, hand, L('hQ hQ'), pick('0 2')).ok);
  assert.ok(checkFollow(T, hand, L('hQ hQ'), pick('0 1')).ok);
  assert.ok(!checkFollow(T, hand, L('hQ hQ hJ hJ'), pick('0 1 2 3')).ok);
  assert.ok(checkFollow(T, hand, L('hQ hQ hJ hJ'), pick('2 3 4 5')).ok);
  assert.ok(!checkFollow(T, hand, L('hQ'), pick('7')).ok);
  assert.ok(checkFollow(T, hand, L('dQ'), pick('7')).ok);
});
test('升级：甩牌被压只出小的', () => {
  const r = checkLead(T, C('hA hA hJ'), [C('hQ h3'), C('c3'), C('d3')]);
  assert.ok(r.forced && r.cards.length === 1 && r.cards[0].r === 11);
  assert.ok(!checkLead(T, C('hA hA hK'), [C('hQ h3'), C('c3'), C('d3')]).forced);
});
test('升级：结算档位', () => {
  assert.deepEqual([0, 35, 75, 80, 115, 120, 160, 200, 300].map((s) => settle(2, s)).map((r) => (r.side ? 1 : -1) * r.steps + (r.side && !r.steps ? 0 : 0)), [-3, -2, -1, 0, 0, 1, 2, 3, 3]);
  assert.deepEqual([0, 5, 35, 40, 75, 80, 95, 100].map((s) => settle(1, s)).map((r) => (r.side ? r.steps : -r.steps)), [-2, -1, -1, 0, 0, 1, 1, 2]);
});

function dealClimb(id, level) {
  const deck = shuffle(newDeck(2));
  const n = id === 'doudizhu' ? 25 : 27;
  const hands = [0, 1, 2, 3].map((s) => deck.filter((_, i) => i < n * 4 && i % 4 === s));
  return { hands, bottom: deck.slice(n * 4) };
}
const dumb = (R, v) => {
  const o = options(R, v.hand, v.prev);
  if (!o.length || (v.prev && below(3) === 0)) return null;
  return o[below(o.length)];
};
function climb(id, brains) {
  const level = id === 'doudizhu' ? 2 : 2 + below(13);
  const { hands, bottom } = dealClimb(id, level);
  const rules = makeRules(id, level);
  let landlord = null;
  if (id === 'doudizhu') {
    const b = hands.map((h) => bidValue(rules, h));
    landlord = b.indexOf(Math.max(...b));
    hands[landlord] = hands[landlord].concat(bottom);
  }
  const H = new ClimbHand({ rules, hands, leader: landlord ?? below(4), landlord });
  let n = 0;
  let slow = 0;
  while (!H.over) {
    if (++n > 900) throw new Error(id + ' 没打完');
    const v = H.view(H.turn);
    const t0 = performance.now();
    const p = brains[H.turn] ? choose(rules, v) : dumb(rules, v);
    slow = Math.max(slow, performance.now() - t0);
    if (p) {
      const again = resolve(rules, p.cards, v.prev);
      assert.ok(again, id + ' 电脑出了不合规矩的牌 ' + JSON.stringify(p));
      assert.equal(new Set(p.cards.map((c) => c.id)).size, p.cards.length);
      assert.ok(p.cards.every((c) => v.hand.includes(c)));
      const before = v.prev;
      H.play(p);
      const best = classify(rules, p.cards).find((x) => !before || beats(x, before));
      assert.deepEqual([H.last.type, H.last.key], [best.type, best.key], id + ' 牌型记小了');
    } else if (v.prev) H.pass();
    else H.play(resolve(rules, [v.hand[0]], null));
  }
  return { H, n, slow, landlord };
}
for (const id of ['guandan', 'doudizhu', 'daguai']) {
  test(`${id}：${N} 局电脑互打，全部合规打完`, () => {
    let turns = 0, slow = 0, lord = 0;
    for (let i = 0; i < N; i++) {
      const r = climb(id, [1, 1, 1, 1]);
      turns += r.n; slow = Math.max(slow, r.slow);
      if (id === 'doudizhu' && r.H.out[0] === r.landlord) lord++;
      if (id === 'guandan') assert.ok(guandanSteps(r.H.order) >= 1);
      if (id === 'daguai') assert.ok(daguaiSteps(r.H.order, [0, 1, 2, 3].filter((s) => r.H.hands[s].length), 0).steps <= 2);
    }
    console.log(`    平均 ${(turns / N).toFixed(0)} 手，最慢一次思考 ${slow.toFixed(0)} 毫秒` + (id === 'doudizhu' ? `，地主胜率 ${((lord / N) * 100).toFixed(0)}%` : ''));
  });
  test(`${id}：电脑对乱出的`, () => {
    let win = 0;
    const M = Math.ceil(N / 3);
    for (let i = 0; i < M; i++) {
      const r = climb(id, id === 'doudizhu' ? [1, 1, 1, 1] : [1, 0, 1, 0]);
      if (id === 'doudizhu') win++;
      else if (r.H.order[0] % 2 === 0) win++;
    }
    if (id !== 'doudizhu') { console.log(`    胜 ${win}/${M}`); assert.ok(win / M > 0.8); }
  });
}

function shengji(decks, brains, peek) {
  const level = 2 + below(13);
  const deck = shuffle(newDeck(decks));
  const n = decks === 2 ? 25 : 12;
  const hands = [[], [], [], []];
  let cur = null;
  for (let i = 0; i < n * 4; i++) {
    const s = i % 4;
    hands[s].push(deck[i]);
    const d = thinkDeclare(hands[s], level, decks, cur, s, i >= n * 4 - 4);
    if (d) { assert.ok(declareOptions(hands[s], level, decks, cur, s).length); cur = d; }
  }
  const bottom = deck.slice(n * 4);
  const T = new Trump(level, cur ? cur.suit : turnBottom(bottom, level));
  const dealer = cur ? cur.seat : 0;
  const H = new ShengjiHand({ decks, trump: T, hands, dealer });
  H.all = deck;
  H.hands[dealer] = H.hands[dealer].concat(bottom);
  H.bury(H.thinkBury(bottom.length));
  assert.equal(H.hands[dealer].length, n);
  let slow = 0;
  while (!H.over) {
    peek?.(H);
    const s = H.turn;
    let cards;
    const t0 = performance.now();
    if (brains[s]) cards = H.think(s);
    else if (H.lead) { const c = H.candidates(s); cards = c[below(c.length)]; } else cards = [H.hands[s][below(H.hands[s].length)]];
    slow = Math.max(slow, performance.now() - t0);
    H.play(cards);
  }
  const total = sumPoints(H.captured) + H.bottomPoints;
  assert.equal(total, H.score);
  return { H, slow, declared: !!cur };
}
test('升级：5、10、K 必打，打 J 输了一勾到底', () => {
  assert.deepEqual([[2, 1], [3, 3], [4, 3], [5, 3], [8, 3], [10, 3], [11, 3], [12, 3], [13, 3], [14, 1]].map(([l, n]) => climbTo(l, n, true)), [3, 5, 5, 8, 10, 13, 13, 13, 14, 14]);
  assert.deepEqual([[5, 3], [10, 1], [13, 2], [6, 2], [4, 2]].map(([l, n]) => climbTo(l, n, false)), [5, 10, 13, 8, 5]);
  assert.deepEqual(levels([11, 7], 0, { side: 1, steps: 1 }).now, [2, 8]);
  assert.deepEqual(levels([7, 11], 1, { side: 1, steps: 0 }).now, [7, 2]);
  assert.deepEqual(levels([11, 7], 0, { side: 0, steps: 1 }).now, [12, 7]); // 打 J 守住了照样升
  assert.deepEqual(levels([7, 11], 0, { side: 1, steps: 1 }).now, [7, 12]); // 自己没坐庄，不算打 J
});
test('只剩主牌、没人管得上就一起出：一定压得住，一把打完', () => {
  let swept = 0, most = 0, voids = 0;
  for (let i = 0; i < 300; i++) for (const decks of [1, 2]) {
    const r = shengji(decks, [1, 1, 1, 1], (H) => {
      const s = H.turn;
      if (!H.sweep(s)) return;
      const n = H.hands[s].length;
      assert.ok(H.hands[s].every((c) => H.T.suitOf(c) === 'T'));
      const cards = H.think(s);
      assert.equal(cards.length, n);
      const got = H.hands.filter((_, q) => q !== s);
      assert.equal(checkLead(H.T, cards, got).forced, false);
      if (got.flat().every((c) => H.T.suitOf(c) !== 'T')) voids++;
      H.sweeper = s;
      swept++;
      most = Math.max(most, n);
    });
    if (r.H.sweeper !== undefined) assert.equal(r.H.last.winner, r.H.sweeper);
  }
  assert.ok(swept > 20 && most > 2 && voids, `${swept} ${most}`);
  console.log(`    600 局里有 ${swept} 局一起出完，最多一次 ${most} 张`);
});
for (const decks of [1, 2]) {
  const name = decks === 1 ? '四十分' : '八十分';
  test(`${name}：${N} 局电脑互打，全部合规打完`, () => {
    let up = 0, dec = 0, sc = 0, slow = 0;
    for (let i = 0; i < N; i++) { const r = shengji(decks, [1, 1, 1, 1]); up += r.H.result.side; dec += r.declared; sc += r.H.score; slow = Math.max(slow, r.slow); }
    console.log(`    闲家上台 ${((up / N) * 100).toFixed(0)}%，平均抓 ${(sc / N).toFixed(0)} 分，有人亮主 ${((dec / N) * 100).toFixed(0)}%，最慢一次思考 ${slow.toFixed(0)} 毫秒`);
  });
  test(`${name}：电脑对乱出的`, () => {
    let win = 0;
    for (let i = 0; i < N; i++) { const r = shengji(decks, [1, 0, 1, 0]); const team = r.H.result.side ? 1 - (r.H.dealer % 2) : r.H.dealer % 2; if (team === 0) win++; }
    console.log(`    胜 ${win}/${N}`);
    assert.ok(win / N > 0.65);
  });
}
console.log('全部通过');
