// 十轮检查：每一种玩法都由独立裁判盯着。node tests/judge.mjs [倍数]
import assert from 'node:assert/strict';
import { newDeck, shuffle, below, SJ, BJ } from '../js/cards.js';
import * as climb from '../js/climb.js';
import { Trump, split, checkFollow } from '../js/shengji.js';
import * as judge from '../js/judge.js';
import { Table, freshMatch, Left } from '../js/table.js';
import { MjTable, freshMj } from '../js/mj-table.js';
import { MJ, MJ_IDS } from '../js/mj-rules.js';
import { counts } from '../js/mj-tiles.js';
import { GAMES } from '../js/texts.js';

const X = Number(process.argv[2]) || 1;
const RANKS = [2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14];
const show = (cs) => cs.map((c) => (c.s === 'j' ? (c.r === BJ ? '大怪' : '小怪') : c.s + c.r)).join(' ');
const deck = newDeck(2);
const twin = (r, suits = ['s', 'c']) => suits.map((s) => deck.find((c) => c.r === r && c.s === (r >= SJ ? 'j' : s))).map((c, i, a) => (i && c === a[0] ? deck.filter((d) => d.r === r)[1] : c));
let round = 0;
const done = (text) => console.log(`第 ${++round} 轮  ${text}`);

// 1. 连对、三连对：所有可能的点数组合一个不漏，只有真的相连才准出
{
  let n = 0, yes = 0;
  const runs = (rs, game) => { const s = rs.slice().sort((a, b) => a - b); const line = (v) => v.every((x, i) => !i || x === v[i - 1] + 1); if (game === 'doudizhu') return s[0] >= 3 && s[s.length - 1] <= 14 && line(s); if (s[s.length - 1] > 14) return false; return line(s) || line(s.map((x) => (x === 14 ? 1 : x)).sort((a, b) => a - b)); };
  const pick = function* (list, k, from = 0, cur = []) { if (cur.length === k) yield cur; else for (let i = from; i < list.length; i++) yield* pick(list, k, i + 1, cur.concat(list[i])); };
  for (const game of ['doudizhu', 'guandan']) for (const level of game === 'doudizhu' ? [2] : RANKS) {
    const R = climb.makeRules(game, level);
    for (const k of game === 'doudizhu' ? [2, 3, 4, 5, 6] : [2, 3, 4]) for (const rs of pick([...RANKS, SJ, BJ], k)) {
      const cards = rs.flatMap((r) => twin(r));
      const should = (game === 'doudizhu' ? k >= 3 : k === 3) && runs(rs, game);
      const rocket = k === 2 && rs[0] === SJ;
      const got = climb.classify(R, cards);
      assert.equal(got.length > 0, should || rocket, `${game} 打${level} ${show(cards)}`);
      if (should) { assert.ok(['pairs', 'tube'].includes(got[0].type)); yes++; }
      assert.equal(judge.readings(game, level, cards).length > 0, should || rocket);
      n++;
    }
  }
  done(`连对：${n} 种组合全部试过，相连的 ${yes} 种能出，其余一律不许`);
}
// 2. 拖拉机：每个级牌、每种主牌、任意两对和三对
{
  let n = 0, t = 0;
  for (const level of RANKS) for (const suit of [null, 's', 'h', 'c', 'd']) {
    const T = new Trump(level, suit);
    for (const door of ['T', 's', 'h', 'c', 'd']) {
      if (door === suit) continue;
      const names = [...new Set(deck.filter((c) => judge.doorOf(level, suit, c) === door).map((c) => c.s + c.r))];
      const rows = judge.ladder(level, suit, door);
      const at = (x) => rows.findIndex((r) => r.includes(x));
      const two = (x) => deck.filter((c) => c.s + c.r === x);
      for (let i = 0; i < names.length; i++) for (let j = i + 1; j < names.length; j++) {
        const cards = two(names[i]).concat(two(names[j]));
        const link = Math.abs(at(names[i]) - at(names[j])) === 1;
        const u = split(T, cards);
        assert.equal(u.length === 1 && u[0].kind === 't', link, `打${level} 主${suit} ${show(cards)}`);
        assert.equal(judge.leadShape(level, suit, cards).join(), link ? 't2' : 'p,p');
        n++; if (link) t++;
        if (door === 'T' || i % 2) continue;
        for (let k = j + 1; k < names.length; k++) { const c3 = cards.concat(two(names[k])); assert.equal(split(T, c3).map((q) => (q.kind === 't' ? 't' + q.len : q.kind)).sort().join(), judge.leadShape(level, suit, c3).sort().join(), show(c3)); n++; }
      }
    }
  }
  done(`拖拉机：${n} 组对子全部对照，相连的 ${t} 组才算拖拉机，其余一律标成甩牌`);
}
// 3. 随手抓的牌：牌型和大小
{
  let n = 0, duel = 0;
  for (const game of ['guandan', 'daguai', 'doudizhu']) {
    let prev = null;
    for (let i = 0; i < 9000 * X; i++) {
      const level = game === 'doudizhu' ? 2 : 2 + below(13);
      const R = climb.makeRules(game, level);
      const from = 2 + below(11);
      const pool = below(3) ? deck.filter((c) => (c.r >= from && c.r <= from + 4) || (c.s === 'j' && below(2)) || c.r === 14) : deck;
      const cards = shuffle(pool).slice(0, 1 + below(game === 'daguai' ? 5 : game === 'guandan' ? 8 : 12));
      const p = climb.resolve(R, cards, null);
      const ref = judge.rule(game, level, cards, null, p);
      assert.ok(judge.sameKind(p, ref), `${game} 打${level} ${show(cards)}：${p?.type} / ${ref}`);
      if (prev && prev.level === level) { const a = climb.resolve(R, cards, prev.p); const b = judge.rule(game, level, cards, prev.ref, a); assert.ok(judge.sameKind(a, b), `${game} 打${level} ${show(cards)} 压 ${show(prev.p.cards)}：${a?.type} / ${b}`); duel++; }
      if (p && (!prev || below(5) === 0 || prev.level !== level)) prev = { level, p, ref };
      n++;
    }
  }
  done(`牌型和大小：${n} 手对得上，${duel} 次比大小对得上`);
}
// 4. 桌上写的说明和真的牌对得上：写着相连的，去掉百搭以后点数一定在那一段里
{
  let n = 0;
  for (const game of ['guandan', 'doudizhu', 'daguai']) for (let i = 0; i < 6000 * X; i++) {
    const level = game === 'doudizhu' ? 2 : 2 + below(13);
    const R = climb.makeRules(game, level);
    const from = 2 + below(9);
    const pool = deck.filter((c) => (c.r >= from && c.r <= from + 5) || R.isWild(c));
    const p = climb.resolve(R, shuffle(pool).slice(0, [5, 6, 6, 8, 10][below(5)]), null);
    if (!p || !['straight', 'sflush', 'tube', 'plate', 'pairs', 'plane'].includes(p.type)) continue;
    const [, a, b] = /(\S+)–([^（]+)/.exec(climb.playLabel(R, p));
    const num = (x) => ({ J: 11, Q: 12, K: 13, A: 14 })[x] || Number(x);
    const lo = num(a) === 14 ? 1 : num(a);
    const each = { straight: 1, sflush: 1, tube: 2, plate: 3, pairs: 2, plane: 3 }[p.type];
    assert.equal((num(b) - lo + 1) * each, p.cards.length, climb.playLabel(R, p) + ' ' + show(p.cards));
    for (const c of p.cards) if (!R.isWild(c)) assert.ok((c.r >= lo && c.r <= num(b)) || (c.r === 14 && lo === 1));
    n++;
  }
  done(`说明文字：${n} 手顺子、连对、钢板、飞机，写的起止点和牌面一致`);
}
// 5. 跟牌
{
  let n = 0, no = 0;
  for (let i = 0; i < 9000 * X; i++) {
    const level = 2 + below(13); const suit = [null, 's', 'h', 'c', 'd'][below(5)]; const T = new Trump(level, suit);
    const all = shuffle(deck); const lead0 = all[0]; const d = T.suitOf(lead0);
    const door = all.filter((c) => T.suitOf(c) === d);
    const lead = below(2) ? door.slice(0, 1 + below(4)) : door.filter((c) => door.some((q) => q !== c && q.r === c.r && q.s === c.s)).sort((a, b) => T.val(a) - T.val(b) || (a.s < b.s ? -1 : 1)).slice(0, 2 * (1 + below(3)));
    if (!lead.length) continue;
    const rest = all.filter((c) => !lead.includes(c));
    const hand = rest.filter((c) => T.suitOf(c) === d).slice(0, below(10)).concat(rest.filter((c) => T.suitOf(c) !== d).slice(0, 8));
    const L = { cards: lead, suit: d, units: split(T, lead) };
    for (let k = 0; k < 6; k++) { const c = shuffle(hand).slice(0, lead.length); const a = checkFollow(T, hand, L, c).ok; assert.equal(judge.mayFollow(level, suit, hand, lead, c), a, `打${level} 主${suit} 领 ${show(lead)} 手 ${show(hand)} 跟 ${show(c)}`); n++; if (!a) no++; }
  }
  done(`跟牌：${n} 次对得上（含甩牌），其中 ${no} 次不许`);
}
// 6. 麻将和牌
{
  let n = 0, yes = 0;
  for (const id of MJ_IDS) {
    const V = MJ[id];
    const size = V.sets * 3 + 2;
    for (let i = 0; i < 9000 * X; i++) {
      const tiles = [];
      const c = new Array(34).fill(0);
      const add = (...l) => { if (l.some((t) => c[t] + l.filter((q) => q === t).length > 4)) return false; l.forEach((t) => { c[t]++; tiles.push(t); }); return true; };
      const suits = [[0], [0, 1], [0, 1, 2]][below(3)];
      const kind = () => (V.kinds.includes(27) && below(4) === 0 ? 27 + below(V.kinds.length - 27) : suits[below(suits.length)] * 9 + below(9));
      const style = below(5);
      while (tiles.length < size) {
        const left = size - tiles.length;
        if (style === 0 && size === 14) { const k = kind(); add(k, k); } else if (left % 3 === 2) { const k = kind(); add(k, k); } else if (below(3) === 0) { const k = kind(); add(k, k, k); } else { const k = suits[below(suits.length)] * 9 + below(7); add(k, k + 1, k + 2); }
      }
      if (below(2)) { const j = below(size); const k = kind(); if (c[k] < 4) { c[tiles[j]]--; tiles[j] = k; c[k]++; } }
      // 一半的牌把前面几副亮出来当吃碰杠
      const melds = [];
      if (id === 'haerbin' || below(2)) for (const t of [...new Set(tiles)]) {
        if (melds.length > 3 || below(3) === 0) continue;
        const type = tiles.filter((q) => q === t).length > 2 ? ['peng', 'peng', 'ming', 'an'][below(4)] : t < 27 && t % 9 < 7 && tiles.includes(t) && tiles.includes(t + 1) && tiles.includes(t + 2) ? 'chi' : '';
        if (!type || (['ming', 'an'].includes(type) && c[t] > 3)) continue;
        const own = type === 'chi' ? [t, t + 1, t + 2] : [t, t, t];
        for (const q of own) tiles.splice(tiles.indexOf(q), 1);
        if (own.length === 3 && (type === 'ming' || type === 'an')) { own.push(t); c[t]++; }
        melds.push({ type, k: t, tiles: own });
      }
      const a = !!V.shape(counts(tiles), melds);
      assert.equal(judge.winning(id, tiles, melds), a, `${V.title} ${tiles} | ${JSON.stringify(melds)}`);
      n++; if (a) yes++;
    }
  }
  done(`麻将和牌：${n} 手对得上，其中 ${yes} 手成牌`);
}
// 7. 整局打：每一手都过裁判，一次分歧都不许有
const quick = (C) => class extends C { async sleep() { if (!this.alive) throw new Left(); if (++this.naps % 40 === 0) await new Promise((ok) => setImmediate(ok)); } };
const FastCards = quick(Table);
const FastMj = quick(MjTable);
const make = (id, port) => { const t = new (GAMES[id].kind === 'mj' ? FastMj : FastCards)(id, GAMES[id].kind === 'mj' ? freshMj() : freshMatch(id), port); t.naps = 0; return t; };
const total = {};
async function hands(id, n, human) {
  let k = 0;
  const t = make(id, { human: human ? human.is : () => false, send: human ? (s, v) => human.send(t, s, v) : () => {}, opts: () => ({ speed: 2, quick: true }), saved() { if (++k >= n) setTimeout(() => t.stop(), 0); } });
  await t.run();
  return k;
}
{
  judge.disputes.length = 0;
  for (const id of Object.keys(GAMES)) total[id] = await hands(id, (id === 'guobiao' ? 8 : 60) * X);
  assert.deepEqual(judge.disputes, []);
  total.guandan += await hands('guandan', 200 * X);
  total.daguai += await hands('daguai', 150 * X);
  assert.deepEqual(judge.disputes, []);
  done('整局：' + Object.entries(total).map(([k, v]) => GAMES[k].title + v).join('，') + ' 局，裁判没有意见');
}
// 8. 故意把规则改坏，看裁判拦不拦得住
{
  const warn = console.warn; console.warn = () => {};
  const real = climb.makeRules('doudizhu').shapes;
  let blocked = 0;
  const R = climb.makeRules('doudizhu');
  R.shapes = real.concat({ type: 'pairs', group: 'pairs3', key: 9, need: [[4, 2], [6, 2], [9, 2]], size: 6, bomb: 0, tier: 0 }); // 446699 也算连对
  const t = make('doudizhu', { human: () => false, send() {}, opts: () => ({ speed: 2, quick: true }), saved() {} });
  const cards = [4, 6, 9].flatMap((r) => twin(r));
  const p = climb.resolve(R, cards, null);
  assert.equal(p.type, 'pairs', '坏规则应该会放行');
  assert.equal(t.fair(R, { ref: null }, p), false); blocked++;
  const H = { hands: [cards.concat(twin(12))], prev: null, ref: null, think: () => p };
  const alt = t.agreed(R, H, 0);
  assert.ok(judge.rule('doudizhu', 2, alt.cards, null)); blocked++;
  const T = new Trump(10, 's'); T.val = (c) => (c.r === 11 ? 9 : c.r === 9 ? 8 : c.r === 7 ? 7 : 1); // 7 和 9 被当成相邻
  assert.equal(make('bashi', { human: () => false, send() {} }).fairTrick(T, { lead: null, hands: [[]] }, 0, twin(7, ['h', 'h']).map((c, i) => deck.filter((d) => d.r === 7 && d.s === 'h')[i]).concat(deck.filter((d) => d.r === 9 && d.s === 'h')), true), false); blocked++;
  const mj = make('sichuan', { human: () => false, send() {}, opts: () => ({}) });
  assert.equal(mj.fair(0, [0, 1, 3, 9, 10, 11, 12, 13, 14, 15, 16, 17, 5, 5], true), false); blocked++;
  assert.ok(!judge.goodMeld('chi', [0, 1, 3]) && !judge.goodMeld('chi', [8, 9, 10]) && !judge.goodMeld('peng', [4, 4, 5])); blocked++;
  console.warn = warn;
  judge.disputes.length = 0;
  done(`故意放进 ${blocked} 处错误规则，裁判全部拦下`);
}
// 9. 三个真人乱出牌：不成牌型的一手都出不去
{
  let tried = 0, refused = 0, laid = 0;
  for (const id of Object.keys(GAMES)) {
    const isMj = GAMES[id].kind === 'mj';
    const seen = [0, 0, 0, 0];
    const human = {
      is: (s) => s < 3,
      send(t, s, v) {
        if (!isMj && s === 0 && !v.pose && t.H && ['climb'].includes(v.ask?.mode)) {
          // 桌上摆着的每一手都让裁判再看一眼
          v.plays.forEach((p) => { if (p.length > 1) { const cs = p.map(([, r, su]) => ({ r, s: su })); assert.ok(judge.readings(id, v.level, cs).length, `${id} 桌上有不成牌型的牌 ${show(cs)}`); laid++; } });
        }
        const a = v.ask;
        if (!a || seen[s] === a.n) return;
        seen[s] = a.n;
        const own = v.hands[0].map((x) => x[0]);
        const junk = () => (isMj ? [['chi', below(34)], ['peng', below(34)], ['hu'], ['gang', below(34)], ['drop', below(200)]][below(5)] : shuffle(own).slice(0, 1 + below(Math.min(8, own.length))));
        const good = a.type === 'result' ? true : a.type === 'choice' ? a.options[below(a.options.length)][1] : a.type === 'cut' ? a.at : a.mode === 'swap' ? a.hint
          : a.mode === 'claim' ? (a.hu ? ['hu'] : below(2) ? ['pass'] : [a.acts[0].a, a.acts[0].k, a.acts[0].ready]) : a.mode === 'turn' ? (a.hu ? ['hu'] : ['drop', a.ok[below(a.ok.length)], false])
            : a.hints?.length ? a.hints[below(a.hints.length)] : a.mode === 'lead' ? [own[0]] : null;
        const wrong = a.type === 'cards' || a.type === 'mj' ? below(2) : 0;
        setTimeout(() => {
          if (!wrong) return t.answer(s, a.n, good);
          tried++;
          t.answer(s, a.n, junk());
          setTimeout(() => { const now = t.asks[s]; if (now && now.n !== a.n && now.req.mode === a.mode) refused++; t.answer(s, a.n, good); }, 0);
        }, 0);
      }
    };
    await hands(id, (id === 'guobiao' ? 2 : 5) * X, human);
  }
  assert.deepEqual(judge.disputes, []);
  done(`乱出牌：试了 ${tried} 次乱选，至少 ${refused} 次当场退回；摆上桌的 ${laid} 手全部成牌型`);
}
// 10. 提示和电脑：给真人的每个提示都真的能出
{
  // 两张百搭时一手牌有几种读法，一样大的也不能误拦
  for (let level = 2; level < 15; level++) {
    const R = climb.makeRules('guandan', level);
    const wild = (i) => ({ id: 90 + i, s: 'h', r: level });
    for (let a = 2; a < 15; a++) for (let b = a + 1; b < 15; b++) {
      if (a === level || b === level) continue;
      const cards = [a, a, b, b].map((r, i) => ({ id: i, s: 'sd'[i % 2], r })).concat(wild(0), wild(1));
      const p = climb.resolve(R, cards, null);
      assert.ok(judge.sameKind(p, judge.rule('guandan', level, cards, null, p)), `打${level} ${show(cards)}`);
    }
  }
  let n = 0;
  for (const game of ['guandan', 'daguai', 'doudizhu']) for (let i = 0; i < 400 * X; i++) {
    const level = game === 'doudizhu' ? 2 : 2 + below(13);
    const R = climb.makeRules(game, level);
    const all = shuffle(deck);
    const hand = all.slice(0, 27);
    const lead = climb.options(R, all.slice(27, 54), null);
    const prev = below(3) ? lead[below(lead.length)] : null;
    const ref = prev && judge.rule(game, level, prev.cards, null, prev);
    for (const p of climb.options(R, hand, prev)) { if (n % 3 === 0 || p.cards.length === 5) assert.ok(judge.sameKind(p, judge.rule(game, level, p.cards, ref, p)), `${game} 打${level} 提示 ${show(p.cards)}（${p.type}）`); n++; }
  }
  done(`提示：${n} 个提示抽查三分之一以上，都真的能出`);
}
console.log('十轮都过了');
