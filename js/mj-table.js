// 麻将桌：和打牌的桌子用同一套问答，牌墙、别人的手牌也一样只发编号。
import { shuffle } from './cards.js';
import { Table } from './table.js';
import { counts, suitOf, tileName } from './mj-tiles.js';
import { MJ, newTiles, handSize, isFlower, waitsOf, meldTiles } from './mj-rules.js';
import { winning, goodMeld, dispute } from './judge.js';
import { pickDrop, pickCall, wantGang, pickQue, pickSwap } from './mj-ai.js';

const SEATS = [0, 1, 2, 3];
const DROP = Symbol('drop');
const SUIT = ['万', '筒', '条'];
const by = (n) => SEATS.map(() => n());
export const freshMj = () => ({ score: [0, 0, 0, 0], dealer: null, first: null, lian: 0, round: 0, n: 0 });
export function goodMj(m) {
  const seat = (x) => x === null || SEATS.includes(x);
  return !!m && typeof m === 'object' && Array.isArray(m.score) && m.score.length === 4 && m.score.every(Number.isFinite) && seat(m.dealer) && seat(m.first)
    && (m.dealer === null) === (m.first === null) && Number.isInteger(m.lian) && m.lian >= 0 && [0, 1, 2, 3].includes(m.round) && Number.isInteger(m.n) && m.n >= 0;
}

export class MjTable extends Table {
  blank() {
    this.V = MJ[this.id];
    this.S = {
      phase: '', pose: null, deck: [], wall: [], hands: by(() => []), drawn: [null, null, null, null], melds: by(() => []), river: by(() => []), flowers: by(() => []),
      out: [null, null, null, null], lock: [false, false, false, false], que: [-1, -1, -1, -1], passed: [-1, -1, -1, -1], open: false, extra: null, bao: null, last: null,
      dice: null, dealer: -1, says: ['', '', '', ''], now: -1, note: '', round: 0, fx: this.S?.fx || null, result: null, call: null, delta: [0, 0, 0, 0]
    };
    this.lines = [];
    this.wins = [];
    this.calls = 0;
  }
  view(me) {
    const { S, V } = this;
    const at = (r) => (me + r) % 4;
    const rel = (s) => (s < 0 || s === null ? -1 : (s - me + 4) % 4);
    const hid = (x) => this.k.get(x.id);
    const see = (x) => [this.k.get(x.id), x.t];
    const a = this.asks[me];
    const score = this.live?.score || [0, 0, 0, 0];
    return {
      kind: 'mj', game: this.id, hid: this.hid, me, pose: S.pose, deck: S.deck.map(hid),
      hands: SEATS.map((r) => S.hands[at(r)].map(r === 0 || S.open ? see : hid)),
      drawn: SEATS.map((r) => (S.drawn[at(r)] ? hid(S.drawn[at(r)]) : null)),
      melds: SEATS.map((r) => S.melds[at(r)].map((m) => ({ type: m.type, from: m.from === undefined ? -1 : rel(m.from), tiles: m.tiles.map(m.type === 'an' && V.dark && r && !S.open ? hid : see) }))),
      river: SEATS.map((r) => S.river[at(r)].map(see)),
      flowers: SEATS.map((r) => S.flowers[at(r)].map(see)),
      out: SEATS.map((r) => S.out[at(r)]), lock: SEATS.map((r) => S.lock[at(r)]), que: SEATS.map((r) => S.que[at(r)]),
      open: S.open, extra: S.extra && { name: S.extra.name, tiles: S.extra.tiles.map(see) }, last: S.last ? hid(S.last) : null,
      bao: S.bao && (S.lock[me] || S.open ? see(S.bao) : hid(S.bao)),
      wall: { left: S.wall.length, all: this.all || 0, from: rel(S.breakSeat ?? -1), skip: S.skip || 0, tail: S.tail || 0, keep: V.reserve },
      dice: S.dice, dealer: rel(S.dealer), round: V.rotate ? S.round : -1, lian: S.lian || 0,
      points: SEATS.map((r) => score[at(r)] + S.delta[at(r)]),
      says: SEATS.map((r) => S.says[at(r)]), call: S.call && { ...S.call, s: rel(S.call.s) }, now: rel(S.now), note: S.note,
      waits: this.nowWaits(me), info: this.info(me), fx: S.fx, toast: this.toasts[me], ask: a && { n: a.n, ...a.req }, offers: [], result: S.result && S.result(me)
    };
  }
  /** 真人不出牌的时候，告诉他现在听什么。 */
  nowWaits(me) {
    const { S, V } = this;
    let own = S.hands[me];
    if (S.pose || S.open || S.out[me] || !this.port.human(me)) return null;
    if (own.length % 3 === 2) { if (!S.drawn[me]) return null; own = own.filter((x) => x !== S.drawn[me]); }
    if (own.length % 3 !== 1 || own.some((x) => isFlower(V, x.t))) return null;
    const see = this.sight(me);
    if (S.drawn[me]) see.c[S.drawn[me].t]--;
    const key = [see.c, see.unseen, S.melds[me].length, S.flowers[me].length, S.que[me]].join();
    this.heard ||= [];
    if (this.heard[me]?.key !== key) {
      const w = S.que[me] < 0 && V.que ? [] : waitsOf(V, see.c, see.melds, S.que[me]);
      this.heard[me] = { key, list: w.length ? this.explain(me, -1, w, see) : null };
    }
    return this.heard[me].list;
  }
  info(me) {
    const { V, S } = this;
    const m = this.live;
    if (!m) return [];
    const out = [];
    if (V.rotate) out.push(['圈风', '东南西北'[m.round] + '风圈']);
    out.push(['庄家', S.dealer < 0 ? '掷骰定' : '@' + S.dealer + (m.lian ? ` 连${m.lian}` : '')]);
    if (S.bao) out.push(['宝牌', S.lock[me] || S.open ? tileName(S.bao.t) : '听牌才能看']);
    return out;
  }

  // ---------- 整场 ----------
  fresh() { return freshMj(); }
  async play(m) {
    const { V } = this;
    this.live = m;
    this.blank();
    const S = this.S;
    m.dealer ??= -1;
    S.round = m.round;
    const deck = await this.build(m);
    S.lian = m.lian;
    await this.deal4(m.dealer);
    if (V.swap) await this.swapThree();
    if (V.que) await this.missing();
    const end = await this.hand(m.dealer);
    return this.settle(m, end, deck);
  }
  async build(m) {
    const { S, V } = this;
    const tiles = newTiles(V);
    this.all = tiles.length;
    this.number(tiles);
    await this.washed(tiles, () => this.mix(tiles));
    const deck = S.deck.slice();
    S.wall = S.deck;
    S.deck = [];
    S.pose = null;
    S.note = '';
    this.fx('stack');
    const roll = () => [1 + this.below(6), 1 + this.below(6)];
    if (m.dealer < 0) {
      S.dice = roll();
      this.show();
      await this.sleep(900);
      m.dealer = m.first = (S.dice[0] + S.dice[1] - 1) % 4;
    }
    S.dealer = m.dealer;
    // 再掷一次，决定从哪家面前、第几墩开始抓
    S.dice = roll();
    const n = S.dice[0] + S.dice[1];
    S.breakSeat = (m.dealer + n - 1) % 4;
    S.skip = n;
    this.show();
    await this.sleep(700);
    return deck;
  }
  async mix(tiles) {
    const { S } = this;
    S.deck = shuffle(tiles);
    if (!this.port.opts().quick) {
      S.phase = 'wash';
      S.pose = { kind: 'wash', n: 0, by: -1 };
      this.show();
      await this.sleep(350);
      const swirl = async () => {
        S.deck = shuffle(S.deck);
        S.pose = { kind: 'wash', n: S.pose.n + 1, by: -1 };
        this.fx('clatter');
        this.show();
        await this.sleep(620);
      };
      for (let i = 0; i < 3; i++) await swirl();
      S.note = '用手搓一搓也行，每搓一下都会重新洗';
      while ((await this.ask(0, { type: 'choice', options: [['再搓一遍', 'more'], ['砌牌', 'cut', 1]] }, () => 'cut', (v) => (v === 'more' ? v : 'cut'))) === 'more') await swirl();
      S.phase = '';
    }
  }
  async deal4(dealer) {
    const { S, V } = this;
    const each = handSize(V);
    for (let i = 0; i < each; i += 4) {
      for (let j = 0; j < 4; j++) {
        const s = (dealer + j) % 4;
        S.hands[s].push(...S.wall.splice(0, Math.min(4, each - i)));
        this.fx('tile');
        this.show();
        await this.sleep(70);
      }
    }
    S.hands[dealer].push(...S.wall.splice(0, 1));
    S.drawn[dealer] = S.hands[dealer][each];
    this.show();
    await this.sleep(400);
    // 补花：从庄家开始，一家一家补干净
    for (let j = 0; j < 4; j++) {
      const s = (dealer + j) % 4;
      while (S.hands[s].some((x) => isFlower(V, x.t))) {
        const f = S.hands[s].filter((x) => isFlower(V, x.t));
        if (f.length > S.wall.length) break;
        S.hands[s] = S.hands[s].filter((x) => !f.includes(x));
        S.flowers[s].push(...f);
        S.says[s] = '补花';
        this.fx('tile');
        const got = this.fromTail(f.length);
        S.hands[s].push(...got);
        if (S.drawn[s] && f.includes(S.drawn[s])) S.drawn[s] = got[got.length - 1];
        this.show();
        await this.sleep(480);
      }
      S.says[s] = '';
    }
  }
  fromTail(n) {
    this.S.tail = (this.S.tail || 0) + n;
    return this.S.wall.splice(this.S.wall.length - n, n);
  }
  pays(d, why, who) {
    for (const s of SEATS) this.S.delta[s] += d[s];
    this.lines.push({ d, why, who });
  }

  // ---------- 开打之前 ----------
  async swapThree() {
    const { S, V } = this;
    const n = S.dice[0] + S.dice[1];
    const hop = n % 2 === 0 ? 2 : n % 4 === 3 ? 3 : 1;
    const to = { 1: '下家', 2: '对家', 3: '上家' }[hop];
    const picks = await Promise.all(SEATS.map((s) => {
      const own = S.hands[s];
      const bot = () => pickSwap(V, own);
      return this.ask(s, { type: 'mj', mode: 'swap', note: `换三张：选同一门的三张，给${to}`, hint: this.port.human(s) ? bot().map((x) => this.k.get(x.id)) : [] }, bot, (v) => {
        const l = this.pickCards(s, v);
        return l && l.length === 3 && l.every((x) => suitOf(x.t) === suitOf(l[0].t)) ? l : undefined;
      }, 500);
    }));
    picks.forEach((l, s) => { S.hands[s] = S.hands[s].filter((x) => !l.includes(x)); });
    picks.forEach((l, s) => S.hands[(s + hop) % 4].push(...l));
    SEATS.forEach((s) => { if (S.drawn[s] && !S.hands[s].includes(S.drawn[s])) S.drawn[s] = S.hands[s][S.hands[s].length - 1]; });
    S.note = `三张牌换给了${to}`;
    this.fx('stack');
    this.show();
    await this.sleep(1100);
    S.note = '';
  }
  async missing() {
    const { S, V } = this;
    const q = await Promise.all(SEATS.map((s) => {
      const bot = () => pickQue(V, counts(S.hands[s].map((x) => x.t)));
      const best = this.port.human(s) ? bot() : 0;
      return this.ask(s, { type: 'choice', note: '定缺：选一门不要的，打完它才能胡', options: SUIT.map((n, i) => ['缺' + n, i, i === best]) }, bot, (v) => ([0, 1, 2].includes(v) ? v : undefined), 500);
    }));
    S.que = q;
    this.fx('call');
    this.show();
    await this.sleep(700);
  }

  // ---------- 一局 ----------
  living() { return SEATS.filter((s) => !this.S.out[s]); }
  after(s) { let n = (s + 1) % 4; while (this.S.out[n]) n = (n + 1) % 4; return n; }
  /** 算番要用到的整套情况。tile 是别人打出或杠出的那张，自摸时不给。 */
  ctx(s, tile, more = {}) {
    const { S, V } = this;
    const c = counts(S.hands[s].map((x) => x.t));
    const self = !tile;
    const win = self ? S.drawn[s].t : tile.t;
    if (!self) c[win]++;
    const m = S.melds[s];
    const x = {
      c, melds: m, win, self, gang: false, rob: false, last: !more.rob && S.wall.length <= V.reserve, first: null, seat: (s - S.dealer + 4) % 4, round: S.round,
      flowers: S.flowers[s].map((f) => f.t), lock: S.lock[s], que: S.que[s], waits: null, fourth: false, ...more
    };
    if (!this.calls && !S.river[s].length && !x.gang) x.first = self ? (s === S.dealer ? 'tian' : 'di') : V === MJ.taiwan && s !== S.dealer ? 'ren' : null;
    if (V === MJ.guobiao || V === MJ.taiwan || V.bao) {
      c[win]--;
      x.waits = waitsOf(V, c, m, -1, V === MJ.guobiao);
      c[win]++;
      x.fourth = c[win] === 1 && this.shown(win) - (tile && S.last === tile ? 1 : 0) === 3;
    }
    return x;
  }
  /** 裁判同不同意：这些牌到底成不成和牌的样子。缺门没打完的也算不成。 */
  fair(s, hand, mine) {
    const { S, V } = this;
    const melds = S.melds[s].map((m) => ({ type: m.type, tiles: m.tiles.map((x) => x.t) }));
    const que = S.que[s];
    const his = winning(V.id, hand, melds, que);
    if (mine && que >= 0 && hand.some((t) => suitOf(t) === que)) return true; // 样子对，但缺门没打完，算分时会挡住
    if (his === mine) return true;
    dispute(`${V.id}，游戏说${mine ? '成了' : '没成'}`, [hand.map(tileName), melds.map((m) => m.tiles.map(tileName))]);
    return false;
  }
  /** 桌上亮着几张 t。 */
  shown(t) {
    let n = 0;
    for (const s of SEATS) {
      for (const x of this.S.river[s]) if (x.t === t) n++;
      for (const m of this.S.melds[s]) if (!(m.type === 'an' && this.V.dark)) for (const x of m.tiles) if (x.t === t) n++;
    }
    return n;
  }
  /** 一家能知道的全部：自己的牌和桌上亮着的牌。 */
  sight(s) {
    const { S, V } = this;
    const c = counts(S.hands[s].map((x) => x.t));
    const unseen = new Array(34).fill(0);
    for (const t of V.kinds) unseen[t] = 4 - c[t] - this.shown(t);
    for (const m of S.melds[s]) if (m.type === 'an' && V.dark) unseen[m.k] = 0;
    if (S.bao && S.lock[s]) unseen[S.bao.t]--;
    const melds = S.melds[s];
    return {
      V, c, melds, que: S.que[s], unseen: unseen.map((n) => Math.max(0, n)), left: S.wall.length,
      foes: this.living().filter((o) => o !== s).map((o) => ({ river: S.river[o].map((x) => x.t), lock: S.lock[o], melds: S.melds[o].length })),
      score: (w, t) => {
        const r = V.score({ c: w, melds, win: t, self: true, seat: (s - S.dealer + 4) % 4, round: S.round, flowers: S.flowers[s].map((f) => f.t), lock: true, que: S.que[s], waits: null });
        return r ? r.pts : null;
      }
    };
  }
  sort(s) { const S = this.S; S.hands[s].sort((a, b) => a.t - b.t || a.id - b.id); }
  async hand(dealer) {
    const { S, V } = this;
    let s = dealer;
    let how = 'deal';
    let must = false; // 吃听、碰听以后这一张必须打成听牌
    for (;;) {
      S.now = s;
      if (how === 'draw' || how === 'gang') {
        if (S.bao) await this.freshBao();
        S.drawn[s] = null;
        const x = await this.draw(s, how === 'gang');
        if (!x) return this.flat();
        if (x === 'eight') { if (await this.winBySelf(s, V.eight({ flowers: S.flowers[s].map((f) => f.t) }))) return this.over(); }
        if (x === 'bloom' && V === MJ.taiwan) how = 'gang';
      }
      if (how !== 'claim') S.passed[s] = -1;
      const act = await this.turn(s, how, must);
      must = false;
      if (act.a === 'hu') {
        const more = await this.winBySelf(s, act.res);
        if (more) return this.over();
        s = this.after(s);
        how = 'draw';
        continue;
      }
      if (act.a === 'gang') {
        const next = await this.selfGang(s, act);
        if (next === null) return this.over(); // 抢杠，这一局完了
        ({ s, how } = next);
        continue;
      }
      // 打出一张
      const x = act.tile;
      S.hands[s] = S.hands[s].filter((q) => q !== x);
      S.drawn[s] = null;
      this.sort(s);
      S.river[s].push(x);
      S.last = x;
      S.passed[s] = -1;
      if (act.ready) {
        S.lock[s] = true;
        S.says[s] = V.bao ? '听牌' : '敲';
        // 头一家听牌，牌墙最后一张就是宝牌，听了的人才能看
        if (V.bao && !S.bao && S.wall.length) [S.bao] = this.fromTail(1);
      }
      this.fx('tile');
      this.show();
      const got = await this.claims(s, x, how === 'gang');
      if (act.ready) S.says[s] = '';
      if (!got) { s = this.after(s); how = 'draw'; continue; }
      if (got.a === 'hu') {
        if (await this.winByShot(got.list, s, x, {})) return this.over();
        s = this.after(got.list[got.list.length - 1].s);
        how = 'draw';
        continue;
      }
      ({ s, how, must = false } = await this.take(got, s, x));
    }
  }
  /** 摸一张；摸到花就补。返回 null 表示没牌了。 */
  async draw(s, tail) {
    const { S, V } = this;
    let bloom = false;
    for (;;) {
      if (S.wall.length <= V.reserve) return null;
      const [x] = tail ? this.fromTail(1) : S.wall.splice(0, 1);
      S.hands[s].push(x);
      S.drawn[s] = x;
      this.fx('draw');
      this.show();
      if (!isFlower(V, x.t)) return bloom ? 'bloom' : x;
      await this.sleep(420);
      S.hands[s].pop();
      S.drawn[s] = null;
      S.flowers[s].push(x);
      S.says[s] = '补花';
      this.show();
      await this.sleep(380);
      S.says[s] = '';
      if (V.eight && S.flowers[s].length === 8) return 'eight';
      tail = true;
      bloom = true;
    }
  }
  /** 桌上已经见了三张宝牌，剩下的就是它自己：放进庄家的牌河，换牌墙最后一张。 */
  async freshBao() {
    const { S } = this;
    while (S.wall.length && this.shown(S.bao.t) >= 3) {
      S.river[S.dealer].push(S.bao);
      [S.bao] = this.fromTail(1);
      S.note = '宝牌见了三张，换宝';
      this.fx('stack');
      this.show();
      await this.sleep(1100);
      S.note = '';
    }
  }
  /** 听牌以后摸到宝牌：听的哪张最值钱就当哪张。 */
  touch(s) {
    const { S, V } = this;
    const x = S.drawn[s];
    if (!S.bao || !S.lock[s] || !x || x.t !== S.bao.t) return null;
    const rest = S.hands[s].filter((q) => q !== x).map((q) => q.t);
    const c = counts(rest);
    const waits = waitsOf(V, c, S.melds[s]);
    let best = null;
    for (const t of waits) {
      if (!this.fair(s, rest.concat(t), true)) continue;
      c[t]++;
      const r = V.score({ c, melds: S.melds[s], win: t, self: true, rob: false, lock: true, waits, touch: true, bao: x.t });
      c[t]--;
      if (r && (!best || r.pts > best.pts)) best = r;
    }
    return best;
  }
  /** 轮到 s：胡、杠、敲、打一张。 */
  async turn(s, how, forced = false) {
    const { S, V } = this;
    const own = S.hands[s];
    const x = S.drawn[s];
    const c = counts(own.map((q) => q.t));
    const melds = S.melds[s];
    const opts = { hu: null, gangs: [], ready: [] };
    let res = null;
    if (how !== 'claim' && x) {
      if (V.shape(c, melds)) res = V.score(this.ctx(s, null, { gang: how === 'gang' }));
      if (!this.fair(s, own.map((q) => q.t), !!V.shape(c, melds))) res = null;
      res = this.touch(s) || res;
      if (res) opts.hu = res.total;
      if (S.wall.length > V.reserve && (V.bao || !S.lock[s])) {
        if (!V.bao || melds.length < 3) for (const t of V.kinds) if (c[t] === 4 && suitOf(t) !== S.que[s]) opts.gangs.push({ type: 'an', t });
        for (const m of melds) if (m.type === 'peng' && c[m.k]) opts.gangs.push({ type: 'jia', t: m.k });
        // 听牌以后只有刚摸的这张能杠，杠完还得听着
        if (S.lock[s]) opts.gangs = opts.gangs.filter((g) => g.t === x.t && this.stillWaits(s, g));
      }
    }
    if (S.lock[s]) {
      if (res || opts.gangs.length) {
        const act = await this.ask(s, { type: 'mj', mode: 'turn', ...opts, ok: [this.k.get(x.id)], note: '' }, () => (res ? { a: 'hu', res } : { a: 'gang', ...opts.gangs[0] }), (v) => {
          if (v?.[0] === 'hu') return res ? { a: 'hu', res } : undefined;
          if (v?.[0] === 'gang') { const g = opts.gangs.find((q) => q.t === v[1]); return g && { a: 'gang', ...g }; }
          return v?.[0] === 'drop' ? { a: 'drop' } : undefined;
        }, 700);
        if (act.a !== 'drop') return act;
      }
      this.show();
      await this.sleep(650);
      return { a: 'drop', tile: x };
    }
    const must = S.que[s] >= 0 ? own.filter((q) => suitOf(q.t) === S.que[s]) : [];
    let free = must.length ? must : own;
    // 每张打出去以后听什么
    const tips = new Map();
    for (const t of new Set(free.map((q) => q.t))) {
      c[t]--;
      const w = waitsOf(V, c, melds, S.que[s]);
      if (w.length) tips.set(t, w);
      c[t]++;
    }
    if (forced) free = free.filter((q) => tips.has(q.t));
    if (V.ready) for (const q of free) if (tips.has(q.t)) opts.ready.push(this.k.get(q.id));
    const bot = () => {
      if (res) return { a: 'hu', res };
      const see = this.sight(s);
      for (const g of opts.gangs) if (wantGang(see, g.type, g.t)) return { a: 'gang', ...g };
      // 哈尔滨能听就听，挑剩得最多的听
      const live = (t) => tips.get(t).reduce((n, w) => n + see.unseen[w], 0);
      const hot = V.bao ? [...tips.keys()].filter((t) => forced || live(t)).sort((p, q) => live(q) - live(p)) : [];
      const t = hot.length ? hot[0] : pickDrop(see, [...new Set(free.map((q) => q.t))]);
      const tile = x && x.t === t ? x : own.find((q) => q.t === t);
      return { a: 'drop', tile, ready: V.ready && tips.has(t) && (forced || this.worthReady(s, tips.get(t))) };
    };
    const req = { type: 'mj', mode: 'turn', ...opts, ok: free.map((q) => this.k.get(q.id)), must: forced, note: forced ? '听牌，选一张打出去' : must.length && how !== 'claim' ? '先打完' + SUIT[S.que[s]] : '' };
    if (this.port.human(s)) {
      req.tips = [...tips].map(([t, w]) => [t, this.explain(s, t, w)]);
      const h = bot();
      req.hint = h.a === 'drop' ? this.k.get(h.tile.id) : null;
    }
    return this.ask(s, req, bot, (v) => {
      if (!Array.isArray(v)) return undefined;
      if (v[0] === 'hu') return res ? { a: 'hu', res } : undefined;
      if (v[0] === 'gang') { const g = opts.gangs.find((q) => q.t === v[1]); return g && { a: 'gang', ...g }; }
      if (v[0] !== 'drop') return undefined;
      const tile = free.find((q) => this.k.get(q.id) === v[1]);
      if (!tile) return undefined;
      return { a: 'drop', tile, ready: !!((v[2] || forced) && V.ready && tips.has(tile.t)) };
    }, 480 + Math.random() * 420);
  }
  worthReady(s, w) {
    const { unseen } = this.sight(s);
    return w.reduce((n, t) => n + unseen[t], 0) > 0;
  }
  /** 打出 drop 以后每张听的牌：[牌, 还剩几张, 点炮能不能胡] */
  explain(s, drop, w, see = this.sight(s)) {
    const { S, V } = this;
    const { c, melds, unseen } = see;
    if (drop >= 0) c[drop]--;
    return w.map((t) => {
      c[t]++;
      const base = { c, melds, win: t, gang: false, rob: false, last: false, first: null, seat: (s - S.dealer + 4) % 4, round: S.round, flowers: S.flowers[s].map((f) => f.t), lock: true, que: S.que[s], waits: w, fourth: false };
      const shot = V.score({ ...base, self: false });
      const self = V.score({ ...base, self: true });
      c[t]--;
      return [t, unseen[t], shot ? shot.total : self ? (V.only ? self.total : '只能自摸') : V === MJ.guobiao ? '不够 8 番' : ''];
    });
  }
  stillWaits(s, g) {
    const { S, V } = this;
    const c = counts(S.hands[s].map((x) => x.t));
    const melds = g.type === 'jia' ? S.melds[s].map((m) => (m.k === g.t && m.type === 'peng' ? { ...m, type: 'jia' } : m)) : S.melds[s].concat([{ type: g.type, k: g.t }]);
    c[g.t] -= g.type === 'jia' ? 1 : 4;
    // 手里多的那张（刚摸的）要能打掉：暗杠、补杠之后正好是差一张
    return waitsOf(V, c, melds).length > 0;
  }

  /** 吃或碰了这张以后，有没有一张打出去就能听。 */
  readyAfter(s, t, a, k) {
    const { S, V } = this;
    const c = counts(S.hands[s].map((x) => x.t));
    c[t]++;
    for (const q of meldTiles({ type: a, k })) c[q]--;
    const melds = S.melds[s].concat([{ type: a, k }]);
    return V.kinds.some((q) => { if (!c[q]) return false; c[q]--; const ok = waitsOf(V, c, melds).length > 0; c[q]++; return ok; });
  }

  // ---------- 别人打出来的牌 ----------
  /** 问其他三家要不要。返回 null、{ a: 'hu', list } 或 { a, s, k }。 */
  async claims(from, x, gangShot, rob = false) {
    const { S, V } = this;
    // 哈尔滨最后四张只能自摸
    if (V.bao && !rob && S.wall.length < 4) { await this.sleep(520); return null; }
    const t = x.t;
    const order = [1, 2, 3].map((r) => (from + r) % 4).filter((s) => !S.out[s]);
    const live = S.wall.length > V.reserve;
    const jobs = [];
    for (const s of order) {
      const c = counts(S.hands[s].map((q) => q.t));
      const melds = S.melds[s];
      const o = { s, hu: null, acts: [] };
      c[t]++;
      if (suitOf(t) !== S.que[s] && V.shape(c, melds)) {
        const res = this.fair(s, S.hands[s].map((q) => q.t).concat(t), true) && V.score(this.ctx(s, x, { gang: gangShot, rob }));
        if (res && res.pts > S.passed[s]) o.hu = res;
        else if (res) o.held = true;
      }
      c[t]--;
      if (!rob && live && !S.lock[s] && suitOf(t) !== S.que[s] && !(V.bao && melds.length > 2)) {
        const next = s === (from + 1) % 4;
        // 吃了碰了就能听的，谁打的都能要，还比普通的碰优先
        const add = (a, k, plain) => {
          if (V.bao && this.readyAfter(s, t, a, k)) o.acts.push({ a, k, ready: true });
          if (plain) o.acts.push({ a, k });
        };
        if (c[t] === 3) o.acts.push({ a: 'gang', k: t });
        if (c[t] >= 2) add('peng', t, true);
        if (V.chi && (next || V.bao) && t < 27) for (let k = t - 2; k <= t; k++) if (k >= 0 && suitOf(k) === suitOf(t) && k % 9 < 7 && [k, k + 1, k + 2].every((q) => q === t || c[q])) add('chi', k, next);
      }
      // 吃碰杠亮出来的必须真的是一副
      o.acts = o.acts.filter((q) => {
        const type = q.a === 'gang' ? 'ming' : q.a;
        const tiles = meldTiles({ type, k: q.k });
        if (goodMeld(type, tiles) && tiles.includes(t)) return true;
        dispute(`${V.id} ${q.a}`, tiles);
        return false;
      });
      if (o.hu || o.acts.length) jobs.push(o);
    }
    const rank = (v) => (v.ready ? 2.5 : { hu: 3, gang: 2, peng: 2, chi: 1 }[v.a] || 0);
    const said = new Map();
    let done;
    const finished = new Promise((ok) => (done = ok));
    // 说得最响的已经定了，就不用等别家
    const check = () => {
      const top = Math.max(0, ...[...said.values()].map(rank));
      const wait = jobs.filter((o) => !said.has(o.s) && (o.hu ? 3 : Math.max(0, ...o.acts.map(rank))) >= Math.max(1, top));
      const first = V.solo && jobs.find((o) => said.get(o.s)?.a === 'hu');
      if (!wait.length || (first && !wait.some((o) => jobs.indexOf(o) < jobs.indexOf(first)))) done();
    };
    const base = this.sleep(jobs.length ? 420 : 520);
    base.catch(() => {});
    const asks = jobs.map(async (o) => {
      const { s } = o;
      const bot = () => {
        if (o.hu) return { a: 'hu' };
        return o.acts.find((q) => q.ready) || pickCall(this.sight(s), t, o.acts) || { a: 'pass' };
      };
      let v;
      if (!this.port.human(s)) v = bot();
      else {
        v = await this.ask(s, { type: 'mj', mode: 'claim', tile: [this.k.get(x.id), t], from: (from - s + 4) % 4, rob, hu: o.hu && o.hu.total, acts: o.acts, note: '' }, bot, (q) => {
          if (q === DROP) return { a: 'pass', off: true };
          if (!Array.isArray(q)) return undefined;
          if (q[0] === 'pass') return { a: 'pass' };
          if (q[0] === 'hu') return o.hu ? { a: 'hu' } : undefined;
          return o.acts.find((p) => p.a === q[0] && p.k === q[1] && !!p.ready === !!q[2]);
        }, 300);
      }
      if (V.pass && o.hu && v.a !== 'hu' && !v.off) S.passed[s] = o.hu.pts;
      if (!said.has(s)) said.set(s, v);
      check();
    });
    const all = Promise.all(asks);
    all.catch(() => {});
    if (jobs.length) await Promise.race([finished, all.then(() => finished)]);
    for (const o of jobs) if (this.asks[o.s]) this.asks[o.s].ok(DROP);
    await Promise.all([base, all]);
    const hu = jobs.filter((o) => said.get(o.s)?.a === 'hu');
    if (hu.length) return { a: 'hu', list: V.solo ? hu.slice(0, 1) : hu };
    const best = jobs.map((o) => ({ s: o.s, ...said.get(o.s) })).filter(rank).sort((p, q) => rank(q) - rank(p))[0];
    return best || null;
  }
  /** 吃、碰、明杠。 */
  async take(v, from, x) {
    const { S, V } = this;
    const { s, a, k } = v;
    S.river[from].pop();
    S.last = null;
    this.calls++;
    const want = meldTiles({ type: a === 'gang' ? 'ming' : a, k });
    want.splice(want.indexOf(x.t), 1);
    const tiles = [];
    for (const t of want) { const i = S.hands[s].findIndex((q) => q.t === t); tiles.push(...S.hands[s].splice(i, 1)); }
    if (a === 'chi') tiles.unshift(x);
    else tiles.push(x);
    S.melds[s].push({ type: a === 'gang' ? 'ming' : a, k, from, tiles });
    S.now = s;
    S.passed[s] = -1;
    S.says = ['', '', '', ''];
    S.says[s] = { chi: '吃', peng: '碰', gang: '杠' }[a] + (v.ready ? '听' : '');
    // 要来的这张放大给大家看，hit 是它在这副牌里排第几
    const shape = meldTiles({ type: a === 'gang' ? 'ming' : a, k });
    S.call = { s, a, tiles: shape, hit: a === 'chi' ? x.t - k : 1 };
    this.fx('call');
    this.show();
    await this.sleep(1000);
    S.call = null;
    if (a !== 'gang') { S.says[s] = ''; return { s, how: 'claim', must: !!v.ready }; }
    this.gangPay(s, 'ming', from, k);
    S.says[s] = '';
    return { s, how: 'gang' };
  }
  gangPay(s, type, from, k) {
    const { one, all } = this.V.gang(type);
    if (!one && !all) return;
    const d = [0, 0, 0, 0];
    for (const o of one ? [from] : this.living().filter((q) => q !== s)) { d[o] -= one || all; d[s] += one || all; }
    this.pays(d, ({ ming: '明杠 ', jia: '补杠 ', an: '暗杠 ' })[type] + tileName(k), s);
    this.lines[this.lines.length - 1].gang = true;
  }
  async selfGang(s, g) {
    const { S, V } = this;
    const own = S.hands[s];
    const tiles = own.filter((x) => x.t === g.t).slice(0, g.type === 'an' ? 4 : 1);
    S.hands[s] = own.filter((x) => !tiles.includes(x));
    S.drawn[s] = null;
    this.sort(s);
    let old = null;
    if (g.type === 'an') S.melds[s].push({ type: 'an', k: g.t, tiles });
    else { old = S.melds[s].find((m) => m.type === 'peng' && m.k === g.t); old.type = 'jia'; old.tiles = old.tiles.concat(tiles); }
    S.says[s] = '杠';
    this.fx('call');
    this.show();
    await this.sleep(420);
    if (g.type === 'jia') {
      const got = await this.claims(s, tiles[0], false, true);
      if (got) {
        old.type = 'peng';
        old.tiles = old.tiles.slice(0, 3);
        S.river[s].push(tiles[0]);
        S.last = tiles[0];
        S.says[s] = '';
        if (await this.winByShot(got.list, s, tiles[0], { rob: true })) return null;
        return { s: this.after(got.list[got.list.length - 1].s), how: 'draw' };
      }
    } else await this.sleep(250);
    this.calls++;
    this.gangPay(s, g.type, null, g.t);
    S.says[s] = '';
    return { s, how: 'gang' };
  }
  // ---------- 和牌 ----------
  /** 返回 true 表示这一局结束。 */
  async winBySelf(s, res) {
    const { S, V } = this;
    const x = S.drawn[s];
    S.says = ['', '', '', ''];
    S.says[s] = '自摸';
    S.now = s;
    this.fx('hu');
    this.show();
    await this.sleep(1100);
    const extra = await this.reveal(x);
    const alive = this.living();
    const d = V.pay({ winner: s, from: null, res, alive, dealer: S.dealer, lian: S.lian, extra, ...this.doors() });
    this.wins.push({ s, from: null, res, t: x ? x.t : -1 });
    this.pays(d, '自摸 ' + res.total, s);
    return this.mark(s);
  }
  async winByShot(list, from, x, { rob }) {
    const { S, V } = this;
    S.says = ['', '', '', ''];
    for (const { s } of list) S.says[s] = '胡';
    this.fx('hu');
    this.show();
    await this.sleep(1200);
    const extra = await this.reveal(x);
    let over = false;
    for (const { s, hu } of list) {
      const d = V.pay({ winner: s, from, res: hu, alive: this.living(), dealer: S.dealer, lian: S.lian, extra, rob, ...this.doors() });
      this.wins.push({ s, from, res: hu, t: x.t, rob });
      this.pays(d, (rob ? '抢杠 ' : '胡 ') + hu.total, s);
      over = this.mark(s);
    }
    return over;
  }
  /** 谁开过门、谁听了牌：哈尔滨付钱要看。 */
  doors() { return { open: this.S.melds.map((l) => l.some((m) => m.type !== 'an')), lock: this.S.lock.slice() }; }
  /** 摸马。 */
  async reveal(x) {
    const { S, V } = this;
    if (!V.horses) return [];
    let tiles = S.wall.splice(-V.horses);
    if (!tiles.length && x) tiles = [x];
    if (tiles[0] !== x) {
      S.extra = { name: '摸马', tiles };
      this.fx('stack');
      this.show();
      await this.sleep(1700);
    }
    return tiles.map((q) => q.t);
  }
  mark(s) {
    const { S, V } = this;
    if (V.blood) S.out[s] = '第' + '一二三'[S.out.filter(Boolean).length] + '个胡';
    else return true;
    S.says[s] = '';
    this.show();
    return S.out.filter(Boolean).length === 3;
  }
  over() { return { flat: false }; }
  flat() {
    const { S, V } = this;
    if (V.blood) this.check();
    return { flat: !this.wins.length };
  }
  /** 血战流局：查花猪、查大叫、退税。 */
  check() {
    const { S, V } = this;
    const left = this.living();
    const pig = left.filter((s) => S.hands[s].some((x) => suitOf(x.t) === S.que[s]));
    const top = new Map();
    for (const s of left) {
      const c = counts(S.hands[s].map((x) => x.t));
      let best = 0;
      for (const t of waitsOf(V, c, S.melds[s], S.que[s])) {
        c[t]++;
        const r = V.score({ c, melds: S.melds[s], win: t, self: false, que: S.que[s], flowers: [] });
        c[t]--;
        if (r) best = Math.max(best, r.pts);
      }
      if (best) top.set(s, best);
    }
    // 退税：没听牌的，杠来的分退回去
    for (const s of left) if (!top.has(s)) for (const l of this.lines.slice()) if (l.gang && l.who === s) this.pays(l.d.map((n) => -n || 0), '退税', s);
    for (const p of pig) {
      const d = [0, 0, 0, 0];
      for (const s of SEATS) if (!pig.includes(s)) { d[s] += 16; d[p] -= 16; }
      this.pays(d, '花猪', p);
    }
    for (const p of left) {
      if (top.has(p) || pig.includes(p)) continue;
      const d = [0, 0, 0, 0];
      for (const [s, n] of top) { d[s] += n; d[p] -= n; }
      if (d[p]) this.pays(d, '没听牌', p);
    }
  }
  async settle(m, end, deck) {
    const { S, V, wins, lines } = this;
    S.now = -1;
    S.last = null;
    S.open = true;
    S.note = end.flat ? '牌摸完了，没人胡' : '';
    if (end.flat) S.says = ['', '', '', ''];
    this.show();
    await this.sleep(1800, false);
    for (const s of SEATS) m.score[s] += S.delta[s];
    const delta = S.delta.slice();
    S.delta = [0, 0, 0, 0];
    m.n++;
    const dealer = S.dealer;
    const lian = S.lian;
    // 下一局谁坐庄
    let next = dealer;
    if (V.rotate) {
      if (!V.stay || (wins.length && !wins.some((w) => w.s === dealer))) next = (dealer + 1) % 4;
      m.lian = next === dealer ? m.lian + 1 : 0;
      if (next !== dealer && next === m.first) m.round++;
    } else if (wins.length) {
      const shot = wins[0].from;
      const same = wins.filter((w) => w.from === shot && w.t === wins[0].t);
      next = same.length > 1 && shot !== null && !V.ready ? shot : wins[0].s;
    }
    const final = V === MJ.guobiao && m.round === 4;
    if (V.stay) m.round %= 4;
    m.dealer = next;
    const shown = SEATS.map((s) => ({ hand: S.hands[s].map((x) => x.t).sort((a, b) => a - b), melds: S.melds[s].map((q) => ({ type: q.type, tiles: q.tiles.map((x) => x.t).sort((a, b) => a - b) })), flowers: S.flowers[s].map((x) => x.t) }));
    const score = m.score.slice();
    return {
      final, deck,
      view: (me) => ({
        mj: true, won: delta[me] > 0 ? true : delta[me] < 0 ? false : null,
        title: final ? '打满四圈' : !wins.length ? '流局' : wins.length === 1 ? `@${wins[0].s} ${wins[0].from === null ? '自摸' : '胡了'}` : wins.map((w) => '@' + w.s).join('、') + ' 胡了',
        sub: this.story(wins, final, next, m, dealer, lian),
        wins: wins.map((w) => {
          const h = shown[w.s].hand.slice();
          if (w.from === null && w.t >= 0) h.splice(h.indexOf(w.t), 1);
          return { who: '@' + w.s, by: w.from === null ? '自摸' : (w.rob ? '抢 @' : '@') + w.from + (w.rob ? ' 的杠' : ' 点炮'), hand: h, win: w.t, melds: shown[w.s].melds, flowers: shown[w.s].flowers, list: w.res.list, unit: w.res.plain ? '' : w.res.unit || '', total: w.res.total };
        }),
        lines: lines.filter((l) => l.d[me]).map((l) => [l.who === me ? l.why : `@${l.who} ${l.why}`, l.d[me]]),
        table: [0, 1, 2, 3].map((r) => (me + r) % 4).map((s) => ['@' + s, (delta[s] > 0 ? '+' : '') + delta[s], String(score[s])])
      })
    };
  }
  story(wins, final, next, m, dealer, lian) {
    const { V } = this;
    if (final) return '四圈打完，看总分。';
    const bits = [];
    if (V === MJ.taiwan && lian) bits.push(`庄家连${lian}`);
    if (!wins.length && !V.blood) bits.push('牌摸完了，谁也没胡');
    bits.push(next === dealer ? `下一局还是 @${next} 坐庄` : `下一局 @${next} 坐庄`);
    return bits.join('，') + '。';
  }
}
