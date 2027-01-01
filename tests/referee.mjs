// 独立裁判：不用游戏里的判断代码，按规则的字面意思重写一遍，再和游戏逐条对照。
// node tests/referee.mjs [次数]
import assert from 'node:assert/strict';
import { newDeck, shuffle, below, SJ, BJ } from '../js/cards.js';
import { makeRules, classify, options, beats, resolve } from '../js/climb.js';
import { Trump, split, checkFollow, checkLead, ShengjiHand } from '../js/shengji.js';

const N = Number(process.argv[2] || 4000);
const show = (cards) => cards.map((c) => (c.s === 'j' ? (c.r === BJ ? 'BJ' : 'SJ') : c.s + c.r)).join(' ');

// ---------- 比大小的玩法 ----------
// 百搭的做法：真的把它换成每一种牌，再按没有百搭来判断。
const RANKS = [2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14];
function order(game, level, r) {
  if (game === 'guandan') return r === level ? 100 : r === SJ ? 200 : r === BJ ? 300 : r;
  if (game === 'doudizhu') return r === 2 ? 100 : r === SJ ? 200 : r === BJ ? 300 : r;
  return r === SJ ? 300 : r === BJ ? 400 : r === level ? 200 : r === 2 ? 100 : r;
}
const consecutive = (ranks, noTwo) => {
  const s = [...ranks].sort((a, b) => a - b);
  const ok = (v) => v.every((x, i) => !i || x === v[i - 1] + 1);
  if (noTwo) return s[0] >= 3 && s[s.length - 1] <= 14 && ok(s) ? s[s.length - 1] : 0;
  if (s[s.length - 1] > 14) return 0;
  if (ok(s)) return s[s.length - 1];
  const low = s.map((x) => (x === 14 ? 1 : x)).sort((a, b) => a - b);
  return ok(low) ? low[low.length - 1] : 0;
};
/** 没有百搭时这几张是什么。返回 [类别, 档次, 大小]。 */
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
    if (n === 5 && all(1)) { const t = consecutive(m.keys()); if (t) out.push(suited ? ['bomb', 5.5, t] : ['straight', 0, t]); }
    if (n === 6 && all(2)) { const t = consecutive(m.keys()); if (t) out.push(['tube', 0, t]); }
    if (n === 6 && all(3)) { const t = consecutive(m.keys()); if (t) out.push(['plate', 0, t]); }
  } else {
    const run = (ks) => consecutive(ks, true);
    if (n >= 5 && all(1) && run(m.keys())) out.push(['straight' + n, 0, run(m.keys())]);
    if (n >= 6 && all(2) && run(m.keys())) out.push(['pairs' + n / 2, 0, run(m.keys())]);
    if (n >= 6 && all(3) && run(m.keys())) out.push(['plane' + n / 3, 0, run(m.keys())]);
    // 飞机带对：k 个相连的三张 + k 个对子
    if (n >= 10 && n % 5 === 0) {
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
function referee(game, level, cards) {
  const wild = cards.filter((c) => isWild(game, level, c));
  const rest = cards.filter((c) => !isWild(game, level, c));
  const found = new Map();
  const add = (list) => { for (const x of list) found.set(JSON.stringify(x), x); };
  if (game === 'daguai' && !rest.length) {
    // 全是怪：只能一起当怪（大怪能当小怪），或者当普通牌（一定更小，不用管）
    const low = Math.min(...cards.map((c) => c.r));
    return cards.length <= 3 ? [[String(cards.length), 0, order(game, level, low)]] : [];
  }
  if (game === 'guandan' && cards.length === 1) return [['1', 0, order(game, level, cards[0].r)]];
  const suits = new Set(rest.map((c) => c.s));
  const try1 = (i, cur) => {
    if (i === wild.length) return add(plain(game, level, cur));
    for (const r of RANKS) {
      // 花色只影响同花：和其他牌同一门试一次，换一门再试一次
      const s = suits.size === 1 && !suits.has('j') ? [...suits][0] : 's';
      try1(i + 1, cur.concat({ r, s }));
      if (suits.size === 1) try1(i + 1, cur.concat({ r, s: s === 's' ? 'h' : 's' }));
    }
  };
  try1(0, rest);
  return [...found.values()];
}
const cmpKey = (a, b) => (Array.isArray(a) ? a.map((x, i) => x - b[i]).find((x) => x) || 0 : a - b);
function refBeats(a, b) {
  if (a[0] === 'bomb' || b[0] === 'bomb') {
    if (a[0] !== 'bomb') return false;
    if (b[0] !== 'bomb') return true;
  } else if (a[0] !== b[0]) return false;
  if (a[1] !== b[1]) return a[1] > b[1];
  return cmpKey(a[2], b[2]) > 0;
}
const refBest = (list, prev) => {
  const ok = prev ? list.filter((x) => refBeats(x, prev)) : list;
  if (!ok.length) return null;
  return ok.sort((a, b) => (a[0] === 'bomb') - (b[0] === 'bomb') || a[1] - b[1] || (a[0] === b[0] ? cmpKey(a[2], b[2]) : 0)).pop();
};

function tilted(deck, n) { // 随机抽牌很少成型，所以有一半机会从几个相近的点数里抽
  if (below(2)) return shuffle(deck).slice(0, n);
  const from = 2 + below(11);
  const pool = deck.filter((c) => (c.r >= from && c.r <= from + 1 + below(5)) || (c.s === 'j' && below(2)) || c.r === 14);
  return shuffle(pool.length >= n ? pool : deck).slice(0, n);
}
const deck2 = newDeck(2);
for (const game of ['guandan', 'daguai', 'doudizhu']) {
  let made = 0;
  let duel = 0;
  const kinds = {};
  let last = null;
  for (let i = 0; i < N * 6; i++) {
    const level = game === 'doudizhu' ? 2 : 2 + below(13);
    const R = makeRules(game, level);
    const n = game === 'daguai' ? [1, 2, 3, 5, 5, 5, 4][below(7)] : game === 'guandan' ? [1, 2, 3, 4, 5, 5, 6, 6, 7, 8][below(10)] : 1 + below(15);
    const cards = tilted(deck2, n);
    const mine = classify(R, cards);
    const his = referee(game, level, cards);
    assert.equal(mine.length > 0, his.length > 0, `${game} 打${level}：${show(cards)} 游戏说 ${mine.map((p) => p.type)}，裁判说 ${JSON.stringify(his)}`);
    if (!his.length) continue;
    made++;
    kinds[mine[0].type] = (kinds[mine[0].type] || 0) + 1;
    // 和上一手同样级牌的牌比大小
    if (last && last.level === level) {
      const mb = resolve(R, cards, last.play);
      const hb = refBest(his, last.ref);
      assert.equal(!!mb, !!hb, `${game} 打${level}：${show(cards)} 压 ${show(last.cards)}，游戏 ${mb?.type}，裁判 ${JSON.stringify(hb)}`);
      duel++;
    }
    if (!last || last.level !== level || below(3) === 0) last = { level, cards, play: mine[0], ref: refBest(his) };
    else if (below(4) === 0) last = null;
  }
  console.log(`ok  ${game}：${made} 手牌型一致，${duel} 次比大小一致；` + Object.entries(kinds).map(([k, v]) => k + v).join(' '));

  // “要不起”有没有说错：小手牌把所有组合都试一遍
  let tight = 0;
  let none = 0;
  for (let i = 0; i < N / 5; i++) {
    const level = game === 'doudizhu' ? 2 : 2 + below(13);
    const R = makeRules(game, level);
    const pool = tilted(deck2, 14);
    const hand = pool.slice(0, 9);
    let prev = null;
    for (let t = 0; t < 60 && !prev; t++) { const k = tilted(deck2, [1, 2, 3, 5, 5, 5, 6][below(7)]); prev = classify(R, k)[0] || null; }
    if (!prev) continue;
    const opts = options(R, hand, prev);
    for (const p of opts) {
      assert.ok(p.cards.every((c) => hand.includes(c)) && new Set(p.cards).size === p.cards.length);
      const h = refBest(referee(game, level, p.cards), refBest(referee(game, level, prev.cards)));
      assert.ok(h, `${game} 打${level}：提示了出不了的牌 ${show(p.cards)} 压 ${show(prev.cards)}`);
    }
    let any = false;
    for (let mask = 1; mask < 512 && !any; mask++) {
      const cards = hand.filter((_, b) => mask & (1 << b));
      if (resolve(R, cards, prev)) any = true;
    }
    assert.equal(opts.length > 0, any, `${game} 打${level}：手里 ${show(hand)}，桌上 ${show(prev.cards)}（${prev.type}），游戏${opts.length ? '说能出' : '说要不起'}`);
    tight++;
    if (!any) none++;
  }
  console.log(`ok  ${game}：${tight} 次“能不能压”都对，其中 ${none} 次真的要不起`);
}

// ---------- 升级 ----------
// 裁判的主牌顺序写成一张从小到大的表，拖拉机就是表里相邻的对子。
function ladder(level, suit, door) {
  const side = RANKS.filter((r) => r !== level);
  if (door !== 'T') return side.map((r) => [door + r]);
  const rows = suit ? side.map((r) => [suit + r]) : [];
  const others = ['s', 'h', 'c', 'd'].filter((s) => s !== suit).map((s) => s + level);
  rows.push(others);
  if (suit) rows.push([suit + level]);
  rows.push(['j' + SJ], ['j' + BJ]);
  return rows;
}
const nm = (c) => c.s + c.r;
const doorOf = (level, suit, c) => (c.s === 'j' || c.r === level || c.s === suit ? 'T' : c.s);
/** 一门牌里：每一级有几对。 */
function table(level, suit, door, cards) {
  const rows = ladder(level, suit, door);
  return rows.map((names) => names.reduce((n, x) => n + (cards.filter((c) => nm(c) === x).length >= 2 ? 1 : 0), 0));
}
const pairsIn = (t) => t.reduce((a, b) => a + b, 0);
function longestRun(t) { let best = 0; let cur = 0; for (const x of t) { cur = x ? cur + 1 : 0; best = Math.max(best, cur); } return best >= 2 ? best : 0; }
const height = (level, suit, c) => ladder(level, suit, doorOf(level, suit, c)).findIndex((row) => row.includes(nm(c)));

let follow = 0;
let bad = 0;
for (let i = 0; i < N * 3; i++) {
  const level = 2 + below(13);
  const suit = [null, 's', 'h', 'c', 'd'][below(5)];
  const T = new Trump(level, suit);
  const door = ['T', 's', 'h', 'c', 'd'].filter((d) => d !== suit)[below(4)];
  const inDoor = shuffle(deck2).filter((c) => doorOf(level, suit, c) === door);
  if (inDoor.length < 10) continue;
  // 领出一手：单张、对子、拖拉机
  const rows = ladder(level, suit, door);
  const kind = below(3);
  let lead;
  const twin = (name) => inDoor.filter((c) => nm(c) === name);
  if (kind === 0) lead = [inDoor[0]];
  else {
    const len = kind === 1 ? 1 : 2 + below(2);
    const at = below(rows.length - len + 1);
    lead = rows.slice(at, at + len).flatMap((row) => twin(row[below(row.length)]));
    if (lead.length !== len * 2) continue;
  }
  const units = split(T, lead);
  assert.equal(units.length, 1, `领出 ${show(lead)} 打${level} 主${suit} 应该是一手`);
  assert.equal(units[0].kind, ['s', 'p', 't'][kind]);
  const L = { cards: lead, suit: door, units };
  const left = shuffle(deck2.filter((c) => !lead.includes(c)));
  const own = left.filter((c) => doorOf(level, suit, c) === door).slice(0, below(9));
  const hand = own.concat(left.filter((c) => doorOf(level, suit, c) !== door).slice(0, 5 + lead.length - Math.min(own.length, lead.length)));
  const t = table(level, suit, door, own);
  const need = { cards: Math.min(own.length, lead.length), pairs: kind ? Math.min(lead.length / 2, pairsIn(t)) : 0, run: kind === 2 ? Math.min(lead.length / 2, longestRun(t)) : 0 };
  for (let k = 0; k < 12; k++) {
    const pick = shuffle(hand).slice(0, lead.length);
    const got = pick.filter((c) => own.includes(c));
    const gt = table(level, suit, door, got);
    let fine = got.length >= need.cards;
    if (fine && own.length > lead.length) fine = pairsIn(gt) >= need.pairs && longestRun(gt) >= need.run;
    const g = checkFollow(T, hand, L, pick);
    assert.equal(g.ok, fine, `打${level} 主${suit}：领 ${show(lead)}，手 ${show(hand)}，跟 ${show(pick)}，游戏 ${g.ok} ${g.why || ''}`);
    follow++;
    if (!fine) bad++;
  }
}
console.log(`ok  升级：${follow} 次跟牌判断一致，其中 ${bad} 次不许`);

// 整局对照：每一轮谁最大、抓多少分、甩牌对不对
function winner(level, suit, plays) {
  const lead = plays[0].cards;
  const door = doorOf(level, suit, lead[0]);
  const shape = (cards) => { // 领出是单手时的比较；返回高度或 -1
    const d = doorOf(level, suit, cards[0]);
    if (cards.some((c) => doorOf(level, suit, c) !== d) || (d !== door && d !== 'T')) return -1;
    const h = cards.map((c) => height(level, suit, c)).sort((a, b) => a - b);
    const plus = d === 'T' && door !== 'T' ? 1000 : 0;
    if (cards.length === 1) return plus + h[0];
    const t = table(level, suit, d, cards);
    if (pairsIn(t) !== cards.length / 2) return -1;
    if (cards.length > 2 && longestRun(t) !== cards.length / 2) return -1;
    return plus + h[h.length - 1];
  };
  let best = 0;
  for (let i = 1; i < 4; i++) if (shape(plays[i].cards) > shape(plays[best].cards)) best = i;
  return plays[best].seat;
}
for (const decks of [1, 2]) {
  let tricks = 0;
  let throws = 0;
  let forced = 0;
  const ends = new Set();
  for (let g = 0; g < N / 10; g++) {
    const level = 2 + below(13);
    const suit = [null, 's', 'h', 'c', 'd'][below(5)];
    const T = new Trump(level, suit);
    const all = shuffle(newDeck(decks));
    const per = decks === 2 ? 25 : 12;
    const hands = [0, 1, 2, 3].map((s) => all.slice(0, per * 4).filter((_, i) => i % 4 === s));
    const dealer = below(4);
    const H = new ShengjiHand({ decks, trump: T, hands, dealer });
    H.all = all;
    H.bottom = all.slice(per * 4);
    let pts = 0;
    let lastLead = null;
    const val = (c) => (c.r === 5 ? 5 : c.r === 10 || c.r === 13 ? 10 : 0);
    const total = (x) => x.reduce((a, c) => a + val(c), 0);
    while (!H.over) {
      const seat = H.turn;
      let cards;
      if (H.lead) { const c = H.candidates(seat); assert.ok(c.length, '跟不出牌'); cards = below(2) ? H.think(seat) : c[below(c.length)]; }
      else if (below(4) === 0) { // 试着甩
        const hnd = H.hands[seat];
        const d = T.suitOf(hnd[below(hnd.length)]);
        const same = shuffle(hnd.filter((c) => T.suitOf(c) === d));
        cards = same.slice(0, 1 + below(Math.min(4, same.length)));
      } else cards = H.think(seat);
      const others = H.hands.filter((_, i) => i !== seat);
      const wasLead = !H.lead;
      const r = H.play(cards);
      if (wasLead) {
        const units = split(T, cards);
        if (units.length > 1) {
          throws++;
          // 裁判：每个单张都要没人更大才甩得出去（对子以上看高度）
          const d = T.suitOf(cards[0]);
          const beaten = units.some((u) => others.some((h) => {
            const inD = h.filter((c) => doorOf(level, suit, c) === d);
            const top = Math.max(...u.cards.map((c) => height(level, suit, c)));
            if (u.kind === 's') return inD.some((c) => height(level, suit, c) > top);
            const t = table(level, suit, d, inD);
            const need = u.cards.length / 2;
            for (let e = top + 1; e < t.length; e++) { let ok = true; for (let q = 0; q < need; q++) if (!t[e - q]) ok = false; if (ok) return true; }
            return false;
          }));
          assert.equal(r.forced, beaten, `甩 ${show(cards)}`);
          if (beaten) forced++;
        }
        lastLead = split(T, r.cards);
      }
      if (r.trick) {
        tricks++;
        if (lastLead.length === 1) assert.equal(r.trick.winner, winner(level, suit, r.trick.plays), `打${level} 主${suit}：` + r.trick.plays.map((p) => p.seat + ':' + show(p.cards)).join(' / '));
        if (r.trick.winner % 2 !== dealer % 2) pts += total(r.trick.plays.flatMap((p) => p.cards));
        if (H.over && r.trick.winner % 2 !== dealer % 2) {
          pts += total(H.bottom) * 2; // 怎么收尾都是加倍
          ends.add(lastLead[0].kind);
        }
      }
    }
    assert.equal(H.score, pts, '分数对不上');
  }
  assert.ok(ends.has('s') && (decks === 1 || ends.size > 1), '单张和对子收尾都要抽到');
  console.log(`ok  ${decks === 1 ? '四十分' : '八十分'}：${tricks} 轮的赢家和分数一致，甩牌 ${throws} 次、被压回 ${forced} 次都对`);
}
console.log('裁判没有意见');
