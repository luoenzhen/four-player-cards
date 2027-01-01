// node tests/rest.mjs  连着玩半小时的提醒
import assert from 'node:assert/strict';
import { Pace, GAP, LATE, howLong, moveAt, TOTAL, MOVES, OFTEN, LONG } from '../js/rest.js';
const MIN = 60000;
const test = (name, fn) => { fn(); console.log('ok  ' + name); };
/** 连着玩 m 分钟，每 5 秒报一次 */
const go = (p, t, m, playing = true, touch = true) => { const end = t + m * MIN; const from = t; while (t < end) { t += 5000; p.tick(t, playing, touch ? t : from); } return t; };

test('玩满半小时提醒，说再玩一会儿就过半小时再提醒，总时间接着算', () => {
  const p = new Pace(null, 0);
  let t = go(p, 0, 29.5);
  assert.equal(p.now, false);
  t = go(p, t, 0.5);
  assert.ok(p.now && !p.late);
  t = go(p, t, LATE / MIN);
  assert.ok(p.late);
  p.later();
  t = go(p, t, 29.5);
  assert.equal(p.now, false);
  go(p, t, 0.5);
  assert.ok(p.now);
  assert.equal(howLong(p.run), '1 小时 5 分钟');
});
test('在大厅待五分钟、切走五分钟、五分钟没动手、合上电脑，都算歇过了', () => {
  for (const pause of [(p, t) => go(p, t, 5, false), (p, t) => go(p, t, 5, true, false), (p, t) => { p.tick(t + GAP, true, t + GAP); return t + GAP; }]) {
    const p = new Pace(null, 0);
    pause(p, go(p, 0, 25));
    assert.equal(p.run, 0);
  }
});
test('离开一两分钟不算歇，在大厅的时间也不算玩', () => {
  const p = new Pace(null, 0);
  const t = go(p, go(p, go(p, 0, 20), 2, false), 9.5);
  assert.equal(p.now, false);
  go(p, t, 0.5);
  assert.ok(p.now);
});
test('刷新页面接着算；隔久了、存坏了、时钟倒走就从头算', () => {
  const p = new Pace(null, 0);
  const t = go(p, 0, 20);
  const old = { run: p.run, from: p.from, last: t };
  assert.equal(new Pace(old, t + MIN).run, 20 * MIN);
  assert.equal(new Pace(old, t + GAP).run, 0);
  assert.equal(new Pace(old, t - 1).run, 0);
  for (const bad of [{}, { run: 'x', from: 1, last: 1 }, { run: 1, from: 1e12, last: t }, { run: -5, from: -9, last: t }, 7]) assert.equal(new Pace(bad, t).run, 0);
});
test('说的时间顺口，动作按顺序轮一遍', () => {
  assert.deepEqual([30, 34.9, 60, 95, 120].map((m) => howLong(m * MIN)), ['30 分钟', '30 分钟', '1 小时', '1 小时 35 分钟', '2 小时']);
  assert.equal(TOTAL, 120);
  const at = Array.from({ length: TOTAL }, (_, s) => moveAt(s));
  MOVES.forEach(([, n], i) => assert.equal(at.filter((x) => x === i).length, n));
  assert.deepEqual(at, [...at].sort((a, b) => a - b));
  for (const len of LONG) {
    const all = Array.from({ length: len * 60 }, (_, s) => moveAt(s, len * 60));
    MOVES.forEach(([, n], i) => assert.equal(all.filter((x) => x === i).length, (n * len) / 2));
  }
});
test('间隔可以调：选几分钟就几分钟提醒，中途改了马上按新的算', () => {
  for (const m of OFTEN) {
    const p = new Pace(null, 0, m * MIN);
    const t = go(p, 0, m - 0.5);
    assert.equal(p.now, false);
    go(p, t, 0.5);
    assert.ok(p.now);
  }
  const p = new Pace(null, 0, 60 * MIN);
  const t = go(p, 0, 20);
  p.every = 30 * MIN;
  go(p, t, 9.5);
  assert.equal(p.now, false);
  go(p, t + 9.5 * MIN, 0.5);
  assert.ok(p.now);
});
