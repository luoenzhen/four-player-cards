// 升级：四十分（一副牌）和八十分（两副牌）用同一套规则，只差牌的副数。

import { SJ, BJ, pointsOf, sumPoints, without, SUIT_NAME, rankName } from './cards.js';

const SUITS = ['s', 'h', 'c', 'd'];

/** 主牌的定义：打几、什么花色做主（null 是无主）。 */
export class Trump {
  constructor(level, suit) {
    this.level = level;
    this.suit = suit;
  }
  /** 这张牌算哪一门：T 是主牌。 */
  suitOf(c) {
    return c.s === 'j' || c.r === this.level || c.s === this.suit ? 'T' : c.s;
  }
  /** 在自己那一门里的大小；相邻的数可以连成拖拉机。 */
  val(c) {
    if (c.s === 'j') return (this.suit ? 14 : 13) + (c.r === BJ ? 1 : 0);
    if (c.r === this.level) return this.suit && c.s === this.suit ? 13 : 12;
    return c.r > this.level ? c.r - 3 : c.r - 2;
  }
  name() {
    return this.suit ? SUIT_NAME[this.suit] : '无主';
  }
  sort(cards) {
    const order = SUITS.filter((s) => s !== this.suit);
    const alt = this.suit === 'h' || this.suit === 'd' ? ['s', 'h', 'c', 'd'] : ['h', 's', 'd', 'c'];
    const seq = ['T', ...alt.filter((s) => order.includes(s))];
    const place = (c) => seq.indexOf(this.suitOf(c)) * 1000 - this.val(c) * 10 + SUITS.indexOf(c.s);
    return cards.slice().sort((a, b) => place(a) - place(b));
  }
}

const same = (a, b) => a.r === b.r && a.s === b.s;

function pairsOf(T, cards) {
  const list = cards.slice().sort((a, b) => T.val(a) - T.val(b) || (a.s < b.s ? -1 : a.s > b.s ? 1 : 0));
  const out = [];
  for (let i = 0; i + 1 < list.length; i++) {
    if (same(list[i], list[i + 1])) {
      out.push({ v: T.val(list[i]), cards: [list[i], list[i + 1]] });
      i++;
    }
  }
  return out;
}

/** 同一门里所有长度为 len 的拖拉机，从小到大。 */
function tractorsOf(T, cards, len) {
  const at = new Map();
  for (const p of pairsOf(T, cards)) if (!at.has(p.v)) at.set(p.v, p);
  const out = [];
  for (const v of [...at.keys()].sort((a, b) => a - b)) {
    const run = [];
    for (let i = 0; i < len && at.has(v + i); i++) run.push(at.get(v + i));
    if (run.length === len) out.push({ kind: 't', len, top: v + len - 1, cards: run.flatMap((p) => p.cards) });
  }
  return out;
}
function longest(T, cards) {
  let n = 0;
  while (tractorsOf(T, cards, Math.max(2, n + 1)).length) n = Math.max(2, n + 1);
  return n;
}

/** 把同一门的牌拆成拖拉机、对子、单张，大的在前。 */
export function split(T, cards) {
  let rest = cards.slice();
  const out = [];
  for (let len = longest(T, rest); len >= 2; len = longest(T, rest)) {
    const best = tractorsOf(T, rest, len).pop();
    out.push(best);
    rest = without(rest, best.cards);
  }
  for (const p of pairsOf(T, rest).reverse()) {
    out.push({ kind: 'p', len: 1, top: p.v, cards: p.cards });
    rest = without(rest, p.cards);
  }
  for (const c of rest.sort((a, b) => T.val(b) - T.val(a))) out.push({ kind: 's', len: 0, top: T.val(c), cards: [c] });
  return out;
}

function canTop(T, unit, cards) {
  if (unit.kind === 's') return cards.some((c) => T.val(c) > unit.top);
  if (unit.kind === 'p') return pairsOf(T, cards).some((p) => p.v > unit.top);
  return tractorsOf(T, cards, unit.len).some((t) => t.top > unit.top);
}

/** 领出。甩牌被别人压得住时，只能出其中最小的那一手。 */
export function checkLead(T, cards, others) {
  if (!cards.length) return { ok: false, why: '先选牌' };
  const suit = T.suitOf(cards[0]);
  if (cards.some((c) => T.suitOf(c) !== suit)) return { ok: false, why: '领出要出同一门的牌' };
  const units = split(T, cards);
  if (units.length > 1) {
    const weak = units.filter((u) => others.some((h) => canTop(T, u, h.filter((c) => T.suitOf(c) === suit))));
    if (weak.length) {
      const u = weak.sort((a, b) => a.cards.length - b.cards.length || a.top - b.top)[0];
      return { ok: true, forced: true, cards: u.cards };
    }
  }
  return { ok: true, forced: false, cards };
}

/** 跟牌合不合规矩：有这一门必须跟，有对子跟对子，有拖拉机跟拖拉机。 */
export function checkFollow(T, hand, lead, cards) {
  if (cards.length !== lead.cards.length) return { ok: false, why: '要跟 ' + lead.cards.length + ' 张' };
  const mine = hand.filter((c) => T.suitOf(c) === lead.suit);
  const sel = cards.filter((c) => T.suitOf(c) === lead.suit);
  const label = lead.suit === 'T' ? '主牌' : SUIT_NAME[lead.suit];
  if (sel.length < Math.min(mine.length, cards.length)) return { ok: false, why: '手里还有' + label + '，要先跟' + label };
  if (mine.length <= cards.length) return { ok: true };
  const pairs = lead.units.reduce((n, u) => n + u.len, 0);
  if (pairs) {
    if (pairsOf(T, sel).length < Math.min(pairs, pairsOf(T, mine).length)) return { ok: false, why: label + '有对子，要跟对子' };
    const want = Math.max(...lead.units.filter((u) => u.kind === 't').map((u) => u.len), 0);
    if (want && longest(T, sel) < Math.min(want, longest(T, mine))) return { ok: false, why: label + '有拖拉机，要跟拖拉机' };
  }
  return { ok: true };
}

/** 这手牌按领出的牌型能算多大；凑不成牌型返回 null。 */
function strength(T, lead, cards) {
  const suit = T.suitOf(cards[0]);
  if (cards.some((c) => T.suitOf(c) !== suit)) return null;
  if (suit !== lead.suit && suit !== 'T') return null;
  let rest = cards.slice();
  let top = null;
  for (const u of lead.units) {
    const t = u.kind === 't' ? tractorsOf(T, rest, u.len).pop() : u.kind === 'p' ? pairsOf(T, rest).pop() : null;
    let got;
    if (u.kind === 's') {
      const c = rest.slice().sort((a, b) => T.val(b) - T.val(a))[0];
      got = c && { top: T.val(c), cards: [c] };
    } else got = t && { top: t.top ?? t.v, cards: t.cards };
    if (!got) return null;
    if (top === null) top = got.top;
    rest = without(rest, got.cards);
  }
  return (suit === 'T' && lead.suit !== 'T' ? 100 : 0) + top;
}

// ---------- 亮主 ----------

/** 现在能亮什么。current 是桌上已经亮的 { seat, suit, n }。 */
export function declareOptions(hand, level, decks, current, seat) {
  const out = [];
  const rank = (d) => (d.suit === null ? 3 : d.n);
  for (const s of SUITS) {
    const n = hand.filter((c) => c.r === level && c.s === s).length;
    if (!n) continue;
    const d = { seat, suit: s, n };
    if (current) {
      if (rank(d) <= rank(current)) continue;
      if (current.seat === seat && current.suit !== s) continue;
    }
    out.push(d);
  }
  if (decks === 2 && !(current && (current.seat === seat || current.suit === null))) {
    for (const j of [SJ, BJ]) if (hand.filter((c) => c.r === j).length === 2) { out.push({ seat, suit: null, n: 2 }); break; }
  }
  return out;
}

export function thinkDeclare(hand, level, decks, current, seat, last) {
  const opts = declareOptions(hand, level, decks, current, seat);
  let best = null;
  for (const d of opts) {
    const T = new Trump(level, d.suit);
    const n = hand.filter((c) => T.suitOf(c) === 'T').length;
    const full = decks === 2 ? 25 : 12;
    if (hand.length < full * 0.25) continue;
    const share = n / hand.length + (d.suit === null ? -0.02 : 0);
    const need = last && !current ? 0.27 : current ? (current.seat % 2 === seat % 2 ? 0.5 : 0.4) : 0.36;
    if (share >= need && (!best || share > best.share)) best = { ...d, share };
  }
  return best && { seat, suit: best.suit, n: best.n };
}

/** 没人亮主：翻底牌，翻到级牌就用它的花色，否则用最大的一张（怪不算）。 */
export function turnBottom(bottom, level) {
  const hit = bottom.find((c) => c.r === level);
  if (hit) return hit.s;
  const top = bottom.filter((c) => c.s !== 'j').sort((a, b) => b.r - a.r)[0];
  return top ? top.s : 's';
}

// ---------- 一局 ----------

export class ShengjiHand {
  constructor({ decks, trump, hands, dealer }) {
    Object.assign(this, { decks, T: trump, hands, dealer });
    this.target = decks * 40;
    this.bottom = [];
    this.turn = dealer;
    this.trick = [];
    this.lead = null;
    this.score = 0;
    this.captured = [];
    this.seen = new Set();
    this.over = false;
    this.last = null;
    this.void = [0, 1, 2, 3].map(() => new Set());
  }
  attacker(s) {
    return s % 2 !== this.dealer % 2;
  }
  bury(cards) {
    this.bottom = cards;
    this.hands[this.dealer] = without(this.hands[this.dealer], cards);
  }
  /** 出牌。返回 { forced, cards, trick }；trick 是刚收走的一轮。 */
  play(cards) {
    const s = this.turn;
    let forced = false;
    if (!this.lead) {
      const others = this.hands.filter((_, i) => i !== s);
      const r = checkLead(this.T, cards, others);
      if (!r.ok) throw new Error(r.why);
      forced = r.forced;
      cards = r.cards;
      this.lead = { seat: s, cards, suit: this.T.suitOf(cards[0]), units: split(this.T, cards) };
      this.best = { seat: s, power: strength(this.T, this.lead, cards) };
    } else {
      const r = checkFollow(this.T, this.hands[s], this.lead, cards);
      if (!r.ok) throw new Error(r.why);
      if (cards.some((c) => this.T.suitOf(c) !== this.lead.suit)) this.void[s].add(this.lead.suit);
      const p = strength(this.T, this.lead, cards);
      if (p !== null && p > this.best.power) this.best = { seat: s, power: p };
    }
    this.hands[s] = without(this.hands[s], cards);
    this.trick.push({ seat: s, cards });
    for (const c of cards) this.seen.add(c.id);
    if (this.trick.length < 4) {
      this.turn = (s + 1) % 4;
      return { forced, cards, wins: this.best.seat === s, trick: null };
    }
    const trick = { plays: this.trick, winner: this.best.seat, points: sumPoints(this.trick.flatMap((p) => p.cards)), lead: this.lead };
    if (this.attacker(trick.winner)) {
      this.score += trick.points;
      this.captured.push(...trick.plays.flatMap((p) => p.cards).filter(pointsOf));
    }
    this.last = trick;
    this.trick = [];
    this.lead = null;
    this.turn = trick.winner;
    if (!this.hands[0].length) this.finish(trick);
    return { forced, cards, wins: trick.winner === s, trick };
  }
  finish(trick) {
    this.over = true;
    this.bottomPoints = 0;
    if (this.attacker(trick.winner)) {
      // 抠底一律加倍，不管最后一轮出的是单张、对子还是拖拉机
      this.bottomPoints = sumPoints(this.bottom) * 2;
      this.score += this.bottomPoints;
    }
    this.result = settle(this.decks, this.score);
  }

  // ---------- 电脑 ----------
  unseen(seat, suit) {
    const known = new Set(this.seen);
    for (const c of this.hands[seat]) known.add(c.id);
    if (seat === this.dealer) for (const c of this.bottom) known.add(c.id);
    return this.all.filter((c) => !known.has(c.id) && this.T.suitOf(c) === suit);
  }
  isTop(seat, unit) {
    return !canTop(this.T, unit, this.unseen(seat, this.T.suitOf(unit.cards[0])));
  }
  /** 手里只剩主牌，而且从打过的牌就能断定没人管得上：可以一起出完。只用他自己知道的，不看别人的牌。 */
  sweep(seat) {
    const hand = this.hands[seat];
    if (this.lead || hand.length < 2 || hand.some((c) => this.T.suitOf(c) !== 'T')) return false;
    if ([1, 2, 3].every((r) => this.void[(seat + r) % 4].has('T'))) return true;
    return split(this.T, hand).every((u) => this.isTop(seat, u));
  }
  think(seat) {
    return this.lead ? this.thinkFollow(seat) : this.thinkLead(seat);
  }
  thinkLead(seat) {
    const T = this.T;
    const hand = this.hands[seat];
    const mate = (seat + 2) % 4;
    const foes = [(seat + 1) % 4, (seat + 3) % 4];
    if (this.sweep(seat)) return hand.slice();
    let best = null;
    const trumps = hand.filter((c) => T.suitOf(c) === 'T').length;
    const trumpLeft = this.unseen(seat, 'T').length;
    for (const suit of ['T', ...SUITS]) {
      const mine = hand.filter((c) => T.suitOf(c) === suit);
      if (!mine.length) continue;
      const left = this.unseen(seat, suit).length;
      const units = split(T, mine);
      for (const u of [...units]) if (u.kind !== 's') u.cards.forEach((c) => units.push({ kind: 's', len: 0, top: T.val(c), cards: [c], part: true }));
      for (const u of units) {
        const top = this.isTop(seat, u);
        const pts = sumPoints(u.cards);
        let v;
        if (suit === 'T') {
          v = (trumps > hand.length * 0.45 ? 14 : 3) - u.top * (top ? 0.2 : 0.7) + (u.kind === 't' ? 22 : u.kind === 'p' ? 9 : 0) - (top ? 0 : pts);
          if (!trumpLeft) v = 8 + (u.kind !== 's' ? 4 : 0);
        } else {
          const risk = trumpLeft ? foes.filter((f) => this.void[f].has(suit)).length * 18 + (left < u.cards.length * 4 ? 9 : 0) : 0;
          if (top) v = 26 + pts * 0.6 + u.cards.length * 3 - risk;
          else v = 9 - u.top * 0.5 - pts * 1.2 + (mine.length <= 2 ? 3 : 0) + (u.kind === 'p' ? 2 : 0) - (this.void[mate].has(suit) && !this.void[foes[0]].has(suit) ? -5 : 0);
        }
        if (u.part) v -= 7;
        if (!best || v > best.v) best = { v, cards: u.cards };
      }
    }
    return best.cards;
  }
  candidates(seat) {
    const { T, lead } = this;
    const hand = this.hands[seat];
    const n = lead.cards.length;
    const mine = hand.filter((c) => T.suitOf(c) === lead.suit);
    const rest = hand.filter((c) => T.suitOf(c) !== lead.suit);
    const paired = new Set(pairsOf(T, hand).flatMap((p) => p.cards.map((c) => c.id)));
    const cheap = (c) => (T.suitOf(c) === 'T' ? 30 : 0) + T.val(c) + pointsOf(c) * 1.5 + (paired.has(c.id) ? 6 : 0);
    const give = (c) => (T.suitOf(c) === 'T' ? 30 : 0) - pointsOf(c) * 6 + T.val(c) * 0.3 + (paired.has(c.id) ? 3 : 0);
    const high = (c) => -T.val(c);
    const out = [];
    const fill = (base, from, pref) => base.concat(without(from, base).sort((a, b) => pref(a) - pref(b)).slice(0, n - base.length));
    if (mine.length > n || (mine.length === n && n === 1)) {
      if (n === 1) mine.forEach((c) => out.push([c]));
      else {
        for (const pref of [cheap, give, high]) {
          for (const dir of [0, 1]) {
            let base = [];
            let need = lead.units.reduce((k, u) => k + u.len, 0);
            for (const u of lead.units) {
              if (u.kind !== 't') break;
              const left = without(mine, base);
              const len = Math.min(u.len, longest(T, left));
              if (len < 2) break;
              const ts = tractorsOf(T, left, len);
              const t = dir ? ts[ts.length - 1] : ts[0];
              base = base.concat(t.cards);
              need -= len;
            }
            const ps = pairsOf(T, without(mine, base));
            const cost = (p) => (dir ? -p.v : pref(p.cards[0]));
            ps.sort((a, b) => cost(a) - cost(b));
            for (const p of ps.slice(0, Math.max(0, need))) base = base.concat(p.cards);
            out.push(fill(base, mine, pref));
          }
        }
        if (lead.units.length === 1 && lead.units[0].kind === 'p') pairsOf(T, mine).forEach((p) => out.push(p.cards));
        if (lead.units.length === 1 && lead.units[0].kind === 't') tractorsOf(T, mine, lead.units[0].len).forEach((t) => out.push(t.cards));
      }
    } else {
      for (const pref of [cheap, give]) out.push(fill(mine, rest, pref));
      if (!mine.length && lead.suit !== 'T') {
        const tr = hand.filter((c) => T.suitOf(c) === 'T');
        const u = lead.units[0];
        if (lead.units.length === 1) {
          if (u.kind === 's') tr.forEach((c) => out.push([c]));
          else if (u.kind === 'p') pairsOf(T, tr).forEach((p) => out.push(p.cards));
          else tractorsOf(T, tr, u.len).forEach((t) => out.push(t.cards));
        } else if (tr.length >= n) {
          let base = [];
          for (const x of lead.units) {
            if (x.kind === 't') base = base.concat(tractorsOf(T, without(tr, base), x.len)[0]?.cards || []);
            if (x.kind === 'p') base = base.concat(pairsOf(T, without(tr, base))[0]?.cards || []);
          }
          out.push(fill(base, tr, cheap));
        }
      }
    }
    return out.filter((c) => c.length === n && checkFollow(T, hand, lead, c).ok);
  }
  thinkFollow(seat) {
    const { T, lead } = this;
    const hand = this.hands[seat];
    const table = sumPoints(this.trick.flatMap((p) => p.cards));
    const toCome = 3 - this.trick.length;
    const mateBest = this.best.seat % 2 === seat % 2;
    const paired = new Set(pairsOf(T, hand).flatMap((p) => p.cards.map((c) => c.id)));
    const cost = (cards) => {
      const whole = cards.length > 1 && split(T, cards.filter((c) => T.suitOf(c) === T.suitOf(cards[0])))[0].kind !== 's';
      return cards.reduce((n, c) => {
        const t = T.suitOf(c) === 'T';
        return n + (t ? 4 + T.val(c) * 0.9 : T.val(c) >= 11 ? 4 : T.val(c) * 0.12) + (paired.has(c.id) && !whole ? 2.5 : 0);
      }, 0);
    };
    const holdTop = (cards) => {
      const u = split(T, cards)[0];
      const trumped = lead.suit !== 'T' && T.suitOf(cards[0]) !== 'T';
      const nextFoe = (seat + 1) % 4;
      if (!toCome) return 1;
      let p = this.isTop(seat, u) ? 0.95 : T.suitOf(cards[0]) === 'T' && lead.suit !== 'T' ? 0.75 : 0.35;
      if (trumped && this.trick.every((x) => x.seat !== nextFoe) && this.void[nextFoe].has(lead.suit)) p *= 0.5;
      return p;
    };
    let mateHold = 0;
    if (mateBest) {
      const cards = this.trick.find((p) => p.seat === this.best.seat).cards;
      mateHold = toCome ? holdTop(cards) : 1;
    }
    let pick = null;
    for (const cards of this.candidates(seat)) {
      const pts = sumPoints(cards);
      const pw = strength(T, lead, cards);
      const wins = pw !== null && pw > this.best.power;
      let v = -cost(cards);
      const p = wins ? holdTop(cards) : mateBest ? mateHold : toCome === 1 || toCome === 0 ? 0 : 0.2;
      v += (table + pts) * 1.6 * p - (table + pts) * 0.9 * (1 - p);
      if (wins) v += (mateBest ? -2 : 2.5) * p;
      if (hand.length === cards.length) v += wins ? 20 : 0;
      if (!pick || v > pick.v) pick = { v, cards };
    }
    return pick.cards;
  }
  thinkBury(n) {
    const { T } = this;
    let hand = this.hands[this.dealer].slice();
    const out = [];
    while (out.length < n) {
      const size = {};
      hand.forEach((c) => (size[T.suitOf(c)] = (size[T.suitOf(c)] || 0) + 1));
      const paired = new Set(pairsOf(T, hand).flatMap((p) => p.cards.map((c) => c.id)));
      const keep = (c) => {
        const suit = T.suitOf(c);
        if (suit === 'T') return 200 + T.val(c) * 4 + pointsOf(c);
        const top = T.val(c) === 11 ? 40 : T.val(c) === 10 ? 12 : 0;
        return top + T.val(c) + pointsOf(c) * 1.6 + (paired.has(c.id) ? 14 : 0) + size[suit] * 1.8;
      };
      const c = hand.sort((a, b) => keep(a) - keep(b))[0];
      out.push(c);
      hand = without(hand, [c]);
    }
    return out;
  }
}

/** 闲家得分 → 谁升几级。team 0 是庄家一方，1 是闲家一方。 */
export function settle(decks, score) {
  const t = decks * 40;
  if (decks === 1) {
    if (score === 0) return { side: 0, steps: 2 };
    if (score < 40) return { side: 0, steps: 1 };
    if (score < 80) return { side: 1, steps: 0 };
    if (score < 100) return { side: 1, steps: 1 };
    return { side: 1, steps: 2 };
  }
  if (score === 0) return { side: 0, steps: 3 };
  if (score < t / 2) return { side: 0, steps: 2 };
  if (score < t) return { side: 0, steps: 1 };
  return { side: 1, steps: Math.min(3, Math.floor((score - t) / (t / 2))) };
}

export const MUST = [5, 10, 13]; // 必打的级：5、10、K
/** 从 lv 升 steps 级。必打的级不能跳过，到了就停；站在必打的级上，要自己坐庄打过才能再升。 */
export function climb(lv, steps, deals) {
  if (MUST.includes(lv) && !deals) return lv;
  const top = Math.min(14, lv + steps);
  return Math.min(top, MUST.find((x) => x > lv) ?? 14);
}
/** 一局打完，两队的新级数。庄家打 J 没守住，一勾到底，退回 2。 */
export function levels(lv, dealerTeam, { side, steps }) {
  const now = lv.slice();
  const up = side === 0 ? dealerTeam : 1 - dealerTeam;
  now[up] = climb(lv[up], steps, side === 0);
  const hook = side === 1 && lv[dealerTeam] === 11;
  if (hook) now[dealerTeam] = 2;
  return { now, up: now[up] - lv[up], held: now[up] < Math.min(14, lv[up] + steps), hook };
}

const unitName = (T, u) => {
  if (u.kind === 's') return '单张 ' + rankName(u.cards[0].r);
  if (u.kind === 'p') return '对子 ' + rankName(u.cards[0].r);
  const rs = u.cards.filter((_, i) => i % 2 === 0).map((c) => c.r);
  const skip = rs.every((r) => r < SJ && r !== T.level) && rs[0] < T.level && T.level < rs[rs.length - 1];
  // 级牌有主有副，写上花色才看得出为什么相连
  const list = u.cards.filter((_, i) => i % 2 === 0).map((c) => (c.r === T.level ? '#' + c.s : '') + rankName(c.r));
  return `拖拉机 ${list.join('、')}` + (skip ? `（跳过级牌 ${rankName(T.level)}）` : '');
};
/** 领出的这手牌叫什么。不相连的几手一起出就是甩牌，要说清楚是哪几手。 */
export function leadName(T, units) {
  return (units.length > 1 ? '甩牌：' : '') + units.map((u) => unitName(T, u)).join(' + ');
}
/** 跟的这手牌算什么。 */
export function followName(T, lead, cards, wins) {
  const suits = new Set(cards.map((c) => T.suitOf(c)));
  if (wins && suits.size === 1 && lead.suit !== 'T' && suits.has('T')) return '主牌毙';
  if (![...suits].every((s) => s === lead.suit)) return '垫牌';
  return wins ? '压住' : '跟牌';
}
