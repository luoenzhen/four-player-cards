// 电脑有没有偷看：把别人手里的牌（和底牌）重新打乱，它的决定必须一模一样。
// 另外统计发牌是否公平。
import assert from 'node:assert/strict';
import { newDeck, shuffle, below, cut } from '../js/cards.js';
import { makeRules, ClimbHand } from '../js/climb.js';
import { Trump, ShengjiHand } from '../js/shengji.js';
const N = Number(process.argv[2] || 60);
const ids = (c) => (c ? (c.cards || c).map((x) => x.id).sort((a, b) => a - b).join() : '不要');
function mix(hands, seat, extra) { // 别人的牌混在一起重发，张数不变
  const pool = shuffle(hands.flatMap((h, i) => (i === seat ? [] : h)).concat(extra));
  let at = 0;
  const out = hands.map((h, i) => (i === seat ? h : pool.slice(at, (at += h.length))));
  return [out, pool.slice(at)];
}
let asked = 0;
for (const id of ['guandan', 'daguai', 'doudizhu']) {
  for (let g = 0; g < N; g++) {
    const d = shuffle(newDeck(2));
    const per = id === 'doudizhu' ? 25 : 27;
    const lord = id === 'doudizhu' ? 0 : null;
    const hands = [0, 1, 2, 3].map((s) => d.slice(0, per * 4).filter((_, i) => i % 4 === s));
    if (lord !== null) hands[0].push(...d.slice(100));
    const H = new ClimbHand({ rules: makeRules(id, 2 + below(13)), hands, leader: 0, landlord: lord });
    while (!H.over) {
      const s = H.turn;
      const real = H.think(s);
      const keep = H.hands;
      [H.hands] = mix(keep, s, []);
      assert.equal(ids(H.think(s)), ids(real), id + ' 的电脑偷看了');
      H.hands = keep;
      asked++;
      real ? H.play(real) : H.pass();
    }
  }
}
for (const decks of [1, 2]) {
  for (let g = 0; g < N * 2; g++) {
    const all = shuffle(newDeck(decks));
    const per = decks === 2 ? 25 : 12;
    const hands = [0, 1, 2, 3].map((s) => all.slice(0, per * 4).filter((_, i) => i % 4 === s));
    const H = new ShengjiHand({ decks, trump: new Trump(2 + below(13), ['s', 'h', 'c', 'd', null][below(5)]), hands, dealer: below(4) });
    H.all = all;
    H.bottom = all.slice(per * 4);
    while (!H.over) {
      const s = H.turn;
      const real = H.think(s);
      const [keep, bottom] = [H.hands, H.bottom];
      const own = s === H.dealer; // 庄家本来就知道底牌
      const [h, b] = mix(keep, s, own ? [] : bottom);
      H.hands = h;
      if (!own) H.bottom = b;
      assert.equal(ids(H.think(s)), ids(real), '升级的电脑偷看了');
      H.hands = keep;
      H.bottom = bottom;
      asked++;
      H.play(real);
    }
  }
}
console.log(`ok  打乱别人的牌再问 ${asked} 次，电脑的决定都没变`);

// 发牌：怪和炸弹落到四家的次数
const M = 40000;
const jokers = [0, 0, 0, 0];
const bombs = [0, 0, 0, 0];
for (let g = 0; g < M; g++) {
  const d = cut(shuffle(newDeck(2)), 5 + below(98));
  for (let s = 0; s < 4; s++) {
    const n = {};
    for (let i = s; i < 108; i += 4) { if (d[i].s === 'j') jokers[s]++; else n[d[i].r] = (n[d[i].r] || 0) + 1; }
    for (const r in n) if (n[r] >= 4) bombs[s]++;
  }
}
const chi = jokers.reduce((x, o) => x + (o - M) ** 2 / M, 0);
const mean = bombs.reduce((a, b) => a + b, 0) / 4 / M;
let p = 0; // 理论：27 张里某点数至少 4 张
const C = (n, k) => { let r = 1; for (let i = 0; i < k; i++) r = (r * (n - i)) / (i + 1); return r; };
for (let k = 4; k <= 8; k++) p += Math.exp(Math.log(C(8, k)) + lc(100, 27 - k) - lc(108, 27));
function lc(n, k) { let r = 0; for (let i = 0; i < k; i++) r += Math.log(n - i) - Math.log(i + 1); return r; }
console.log(`ok  发 ${M} 局：四家的怪 ${jokers.join(' ')}（卡方 ${chi.toFixed(1)}，自由度 3）；平均每家 ${mean.toFixed(3)} 个炸弹，理论 ${(13 * p).toFixed(3)}`);
assert.ok(chi < 16.3);
assert.ok(Math.abs(mean - 13 * p) < 0.01);
