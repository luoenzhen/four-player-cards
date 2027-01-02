// 牌桌：真正管牌的只有这一份，跑在单机玩家或房主的浏览器里。
// 每个座位拿到的是 view(座位)：自己的牌看得见，别人的牌只有一个随机编号，没有点数和花色。
// 文字里的 @0–@3 是座位，#s #h #c #d 是花色，由各自的画面换成合适的称呼。

import { newDeck, shuffle, cut, below, rankName, sumPoints, cardName, without } from './cards.js';
import { makeRules, resolve, options, bidValue, ClimbHand, guandanSteps, daguaiSteps, playLabel, tribute, returnable, thinkReturn } from './climb.js';
import { Trump, ShengjiHand, checkFollow, declareOptions, thinkDeclare, turnBottom, leadName, followName, split, levels } from './shengji.js';
import * as judge from './judge.js';
import { GAMES } from './texts.js';
import { Tape, print } from './tape.js';

export class Left extends Error {}
const BOT = Symbol('bot');
/** 让手头的事都做完再往下，又不用真的等几毫秒。 */
const turn = () => new Promise((ok) => { const c = new MessageChannel(); c.port1.onmessage = () => { c.port1.close(); ok(); }; c.port2.postMessage(0); });
const SUIT_WORD = { s: '#s 黑桃', h: '#h 红桃', c: '#c 梅花', d: '#d 方块' };
export const freshMatch = (id) => (id === 'doudizhu' ? { score: [0, 0, 0, 0], first: null } : { lv: [2, 2], dealer: null, order: null });

const seatOrNull = (x) => x === null || [0, 1, 2, 3].includes(x);
/** 存档里的进度能不能接着用。 */
export function goodMatch(id, m) {
  if (!m || typeof m !== 'object') return false;
  if (id === 'doudizhu') return Array.isArray(m.score) && m.score.length === 4 && m.score.every(Number.isFinite) && seatOrNull(m.first);
  if (!Array.isArray(m.lv) || m.lv.length !== 2 || !m.lv.every((x) => Number.isInteger(x) && x >= 2 && x <= 14)) return false;
  if (!seatOrNull(m.dealer)) return false;
  return m.order === null || (Array.isArray(m.order) && [...m.order].sort().join() === '0,1,2,3');
}

/**
 * port 由外面提供：
 *   human(seat)  这个座位现在是不是真人在打
 *   send(seat, view)  把画面交给这个座位
 *   opts()  { speed: 0–2, quick }
 *   saved(match)  一局打完，存进度
 * 单机还给这几样，打到一半被关掉才能接着打：
 *   keep(记录)  每走一步存一次；一局打完给 null
 *   auto(on)  重放到你开关托管的地方；不带参数就问现在是不是托管
 *   live()  重放完了；stale()  记录对不上，没法接着打
 */
export class Table {
  /** log 是上次没打完的记录（goodTape 检查过的），给了就先重放到那一刻。 */
  constructor(id, match, port, log) {
    Object.assign(this, { id, port, match, alive: true, asks: [null, null, null, null], n: 0, hid: 0, fxn: 0, toasts: [null, null, null, null] });
    if (log) { this.reel = new Tape(null, log); this.match = log.match; this.n = log.n0; }
    this.blank();
  }

  // ---------- 和座位打交道 ----------
  async sleep(ms, scale = true) {
    if (this.reel) this.reel.t++;
    if (this.reel?.back) { // 正在重放，不用真的等
      await turn();
      this.replay();
      if (!this.alive) throw new Left();
      if (this.reel?.back) return;
    }
    await this.wait(ms * (scale ? [1.6, 1, 0.4][this.port.opts().speed] : 1));
  }
  wait(ms) {
    return new Promise((ok, no) => {
      this.wake = no;
      setTimeout(() => (this.alive ? ok() : no(new Left())), ms);
    });
  }
  stop() {
    this.alive = false;
    this.asks.forEach((a) => a?.no(new Left()));
    this.asks = [null, null, null, null];
    this.wake?.(new Left());
  }
  /** 问一个座位要答案。真人不在或者中途掉线，就用 bot() 的。read(答案) 返回 undefined 表示不合规矩，重新问。 */
  async ask(seat, req, bot, read = (v) => v, think = 620 + Math.random() * 420) {
    for (;;) {
      if (!this.port.human(seat)) {
        this.show();
        await this.sleep(think);
        return bot();
      }
      if (!this.alive) throw new Left(); // 已经离桌了，别再等回答
      const got = await new Promise((ok, no) => {
        this.asks[seat] = { n: ++this.n, req, ok, no };
        this.show();
        if (!seat) turn().then(() => (this.reel?.back ? this.replay() : this.asks[0]?.ok === ok && this.keep()));
      });
      this.asks[seat] = null;
      if (got === BOT) { think = 300; continue; }
      let v;
      try { v = read(got); } catch { v = undefined; }
      if (v !== undefined) return v;
    }
  }
  answer(seat, n, val) {
    const a = this.asks[seat];
    if (!a || a.n !== n) return;
    this.note(seat, 'ans', val);
    a.ok(val);
  }
  /** 真人离开或改成托管：正等着的问题交给电脑。 */
  handOver(seat) {
    if (!this.asks[seat]) return;
    this.note(seat, 'bot');
    this.asks[seat].ok(BOT);
  }
  /** 你开关托管。 */
  auto(on) { this.note(0, 'auto', on); }
  /** 你在发牌的时候亮主。 */
  declare(seat, suit) {
    if (!this.onDeclare) return;
    this.onDeclare(seat, suit);
    this.note(seat, 'declare', suit);
  }

  // ---------- 记下来，好接着打（见 tape.js） ----------
  note(seat, kind, val = null) {
    const r = this.reel;
    if (seat || !r || r.back || r.busy) return;
    r.log.inputs.push([r.t, this.n, kind, val]);
    this.keep();
  }
  keep() {
    const r = this.reel;
    if (!this.port.keep || !r || r.back || r.busy || !this.alive) return;
    Object.assign(r.log, { t: r.t, n: this.n, sig: print(this.view(0)) });
    this.port.keep(r.log);
  }
  replay() {
    const { reel: r } = this;
    if (!r?.back || !this.alive) return;
    const { log, back } = r;
    for (; back.i < log.inputs.length; back.i++) {
      const [t, n, kind, val] = log.inputs[back.i];
      if (t !== r.t || n !== this.n) { if (t < r.t || n < this.n) this.stale(); return; }
      if (kind === 'auto') this.port.auto(!!val);
      else if (kind === 'declare') this.onDeclare?.(0, val);
      else if (!this.asks[0]) return this.stale();
      else this.asks[0].ok(kind === 'bot' ? BOT : val);
    }
    if (r.t > log.t || this.n > log.n) return this.stale();
    if (r.t < log.t || this.n < log.n) return;
    if (print(this.view(0)) !== log.sig) return this.stale();
    r.back = null;
    this.S.fx = null;
    this.toasts = [null, null, null, null];
    this.port.live?.();
    this.show();
  }
  stale() { this.stop(); this.port.stale?.(); }
  /** 随机的地方都走这几个，才记得下来。 */
  below(n) { return this.reel ? this.reel.draw(() => below(n)) : below(n); }
  mixed(n) { const f = () => shuffle(Array.from({ length: n }, (_, i) => i)); return this.reel ? this.reel.draw(f) : f(); }
  /** 搓牌切牌这一段不重放，只记最后的牌序。mix 里把 S.deck 弄好。 */
  async washed(cards, mix) {
    const { S, reel: r } = this;
    if (r?.back && r.back.k < r.log.tape.length) {
      const [ids, t, n, auto] = r.draw();
      this.port.auto(!!auto);
      S.deck = ids.map((i) => cards[i]);
      r.t = t;
      this.n = n;
      return;
    }
    if (r) r.busy = true;
    await mix();
    if (!r) return;
    r.busy = false;
    r.log.tape.push([S.deck.map((c) => cards.indexOf(c)), r.t, this.n, !!this.port.auto?.()]);
  }
  show() {
    for (let s = 0; s < 4; s++) this.refresh(s);
  }
  refresh(seat) {
    if (this.alive && !this.reel?.back) this.port.send(seat, this.view(seat));
  }
  fx(name) { this.S.fx = [++this.fxn, name]; }
  toast(seat, text) { this.toasts[seat] = [++this.fxn, text]; }

  // ---------- 桌面 ----------
  blank() {
    this.S = {
      phase: '', pose: null, hands: [[], [], [], []], plays: [[], [], [], []], kinds: ['', '', '', ''], z: [0, 0, 0, 0], deck: [], bottom: [], showBottom: false, gone: new Map(), open: false,
      notes: ['', '', '', ''], says: ['', '', '', ''], now: -1, note: '', info: () => [], score: null, strip: [], last: null, level: 2, trump: null,
      foes: (a, b) => (a - b) % 2 !== 0, offers: [[], [], [], []], fx: this.S?.fx || null, result: null
    };
  }
  number(cards) {
    this.hid++;
    this.k = new Map();
    this.byK = new Map();
    const ks = this.mixed(cards.length);
    cards.forEach((c, i) => { this.k.set(c.id, ks[i]); this.byK.set(ks[i], c); });
  }
  pickCards(seat, ks) {
    if (!Array.isArray(ks) || new Set(ks).size !== ks.length) return null;
    const own = this.S.hands[seat];
    const cards = ks.map((k) => own.find((c) => this.k.get(c.id) === k));
    return cards.every(Boolean) ? cards : null;
  }
  view(me) {
    const S = this.S;
    const at = (r) => (me + r) % 4;
    const rel = (s) => (s - me + 4) % 4;
    const hid = (c) => this.k.get(c.id);
    const see = (c) => [this.k.get(c.id), c.r, c.s];
    const seats = [0, 1, 2, 3];
    const a = this.asks[me];
    return {
      game: this.id, hid: this.hid, me, level: S.level, trump: S.trump,
      pose: S.pose, deck: S.deck.map(hid),
      hands: seats.map((r) => S.hands[at(r)].map(r === 0 || S.open ? see : hid)),
      plays: seats.map((r) => S.plays[at(r)].map(see)), kinds: seats.map((r) => (S.plays[at(r)].length ? S.kinds[at(r)] : '')), z: seats.map((r) => S.z[at(r)]),
      bottom: S.bottom.map(S.open || S.showBottom ? see : hid), showBottom: S.open || S.showBottom,
      gone: [...S.gone].map(([id, s]) => [this.k.get(id), rel(s)]), open: S.open,
      notes: seats.map((r) => S.notes[at(r)]), says: seats.map((r) => S.says[at(r)]), foes: seats.map((r) => r > 0 && S.foes(me, at(r))),
      now: S.now < 0 ? -1 : rel(S.now), note: S.note, info: S.info(me), score: S.score, strip: S.strip.map(see),
      last: S.last && S.last.map((p) => [rel(p.seat), p.cards.map(see)]),
      offers: S.offers[me], fx: S.fx, toast: this.toasts[me], ask: a && { n: a.n, ...a.req }, result: S.result && S.result(me)
    };
  }

  // ---------- 整场 ----------
  play(m) { return GAMES[this.id].kind === 'sj' ? this.shengji(m) : this.climb(m); }
  fresh() { return freshMatch(this.id); }
  async run() {
    try {
      for (;;) {
        if (!this.reel?.back) this.reel = new Tape({ id: this.id, match: structuredClone(this.match), auto: !!this.port.auto?.(), n0: this.n });
        const m = structuredClone(this.match);
        const res = await this.play(m);
        if (this.reel.back) return this.stale();
        this.reel = null;
        this.port.keep?.(null);
        this.match = res.final ? this.fresh() : m;
        this.port.saved(this.match);
        this.S.result = (me) => ({ ...res.view(me), final: res.final, deck: res.deck.map((c) => c.id) });
        this.S.note = '';
        await this.ask(0, { type: 'result' }, () => true, () => true, 5200);
      }
    } catch (e) {
      if (!(e instanceof Left)) throw e;
    }
  }

  /** 搓牌谁都能动手：每动一下，整副牌重新洗一次。 */
  stir(seat) {
    if (this.S.phase !== 'wash') return;
    this.S.deck = shuffle(this.S.deck);
    this.S.pose = { kind: 'wash', n: this.S.pose.n + 1, by: seat };
    this.show();
  }
  async wash(decks) {
    const S = this.S;
    const cards = newDeck(decks);
    this.number(cards);
    await this.washed(cards, () => this.mix(cards));
    S.pose = null;
    S.note = '';
    this.fx('sweep');
    this.show();
    await this.sleep(450);
    return S.deck.slice();
  }
  async mix(cards) {
    const { S } = this;
    S.deck = shuffle(cards);
    if (!this.port.opts().quick) {
      S.phase = 'wash';
      S.pose = { kind: 'wash', n: 0, by: -1 };
      this.show();
      await this.sleep(350);
      const swirl = async () => {
        S.deck = shuffle(S.deck);
        S.pose = { kind: 'wash', n: S.pose.n + 1, by: -1 };
        this.fx('wash');
        this.show();
        await this.sleep(620);
      };
      for (let i = 0; i < 3; i++) await swirl();
      S.note = '用手搓一搓也行，每搓一下都会重新洗';
      while ((await this.ask(0, { type: 'choice', options: [['再搓一遍', 'more'], ['收拢，切牌', 'cut', 1]] }, () => 'cut', (v) => (v === 'more' ? v : 'cut'))) === 'more') await swirl();
      S.phase = '';
    }
    const n = cards.length;
    let at = 10 + below(n - 20);
    if (!this.port.opts().quick) {
      S.pose = { kind: 'cut', at };
      S.note = '切牌：上面一叠会换到下面';
      this.fx('sweep');
      at = await this.ask(0, { type: 'cut', at }, () => at, (v) => (Number.isInteger(v) && v >= 5 && v <= n - 5 ? v : undefined));
    }
    S.deck = cut(S.deck, at);
  }
  async deal(per, start, each) {
    const S = this.S;
    for (let i = 0; i < per * 4; i++) {
      const s = (start + i) % 4;
      S.hands[s].push(S.deck.shift());
      this.fx('deal');
      this.show();
      await this.sleep(each ? 62 : 38);
      if (each) await each(s, i);
    }
    await this.sleep(300);
  }
  clearPlays(to) {
    const S = this.S;
    S.plays.forEach((cards, s) => { for (const c of cards) S.gone.set(c.id, to ?? s); S.plays[s] = []; });
    S.says = ['', '', '', ''];
  }

  // ---------- 掼蛋、斗地主、大怪路子 ----------
  async climb(m) {
    const { id } = this;
    const bank = m.order ? m.order[0] % 2 : null;
    const level = id === 'doudizhu' ? 2 : bank === null ? 2 : m.lv[bank];
    const R = makeRules(id, level);
    let landlord = null;
    let bid = 0;
    let leader = m.order ? m.order[0] : this.below(4);
    let deck;
    let S;
    const total = (me) => [['总分', String(m.score[me])]];
    for (;;) {
      this.blank();
      S = this.S;
      S.level = level;
      S.info = id === 'doudizhu' ? total : (me) => [
        ['我方打', rankName(m.lv[me % 2])], ['对方打', rankName(m.lv[1 - (me % 2)])],
        id === 'guandan' ? ['逢人配', '#h ' + rankName(level)] : ['将牌', rankName(level)]
      ];
      deck = await this.wash(2);
      await this.deal(GAMES[id].per, leader);
      S.bottom = S.deck;
      S.deck = [];
      if (id !== 'doudizhu') break;
      const first = m.first ?? this.below(4);
      for (let i = 0; i < 4 && bid < 3; i++) {
        const s = (first + i) % 4;
        S.now = s;
        const more = [1, 2, 3].filter((x) => x > bid);
        const v = await this.ask(s, { type: 'choice', note: '叫分，分高的当地主', options: [['不叫', 0], ...more.map((x) => [x + ' 分', x, x === 3])] },
          () => bidValue(R, S.hands[s]), (x) => (x === 0 || more.includes(x) ? x : undefined));
        if (v > bid) { bid = v; landlord = s; S.says[s] = v + ' 分'; } else S.says[s] = '不叫';
        this.show();
      }
      await this.sleep(800);
      if (landlord !== null) break;
      S.note = '都不叫，重新洗牌';
      m.first = (first + 1) % 4;
      this.show();
      await this.sleep(1300);
    }
    if (id === 'doudizhu') {
      const kitty = S.bottom.slice();
      S.showBottom = true;
      S.says = ['', '', '', ''];
      this.fx('card');
      this.show();
      await this.sleep(1600);
      S.showBottom = false;
      S.bottom = [];
      S.hands[landlord] = S.hands[landlord].concat(kitty);
      S.strip = kitty.slice().sort((a, b) => R.ord(b.r) - R.ord(a.r));
      S.score = ['地主的底牌', ''];
      S.info = (me) => [['地主', '@' + landlord], ['叫分', bid + ' 分'], ...total(me)];
      S.notes = [0, 1, 2, 3].map((s) => (s === landlord ? '地主' : '农民'));
      S.foes = (a, b) => a !== b && (a === landlord || b === landlord);
      leader = landlord;
      this.show();
      await this.sleep(500);
    }
    if (id === 'guandan' && m.order) leader = await this.payTribute(R, m.order);

    const H = new ClimbHand({ rules: R, hands: S.hands, leader, landlord });
    H.ref = null; // 裁判眼里桌上那手牌是什么
    this.H = H;
    let seq = 0;
    let round = [];
    while (!H.over) {
      const s = H.turn;
      S.now = s;
      S.says[s] = '';
      if (H.prev && S.plays[s].length) { S.plays[s].forEach((c) => S.gone.set(c.id, s)); S.plays[s] = []; }
      let p = await this.askClimb(R, H, s);
      let r;
      if (p) {
        const ref = judge.rule(id, R.level, p.cards, H.ref, p);
        r = H.play(p);
        p = H.last;
        H.ref = r.cleared ? null : ref;
        S.hands = H.hands;
        S.plays[s] = arrange(R, p);
        S.kinds[s] = p.cards.length > 1 ? playLabel(R, p) : '';
        S.z[s] = ++seq;
        round.push({ seat: s, cards: S.plays[s] });
        this.fx(p.bomb ? 'bomb' : 'card');
        S.note = '';
        if (!H.hands[s].length && id !== 'doudizhu') S.notes[s] = ['头游', '二游', '三游', '末游'][H.out.indexOf(s)];
      } else {
        r = H.pass();
        if (r.cleared) H.ref = null;
        S.says[s] = id === 'daguai' ? '过' : '不要';
      }
      if (H.over) break;
      if (r.cleared) {
        S.now = -1;
        this.show();
        await this.sleep(850);
        S.last = round;
        round = [];
        this.clearPlays();
        this.fx('sweep');
        S.note = '';
        this.show();
        await this.sleep(260);
      }
    }
    S.last = round;
    S.now = -1;
    this.show();
    await this.sleep(1000);
    S.open = true;
    this.clearPlays();
    S.note = '';
    this.show();
    await this.sleep(1700, false);
    return id === 'doudizhu' ? this.endLandlord(m, H, landlord, bid, deck) : this.endClimb(m, H, bank, deck);
  }
  askClimb(R, H, s) {
    const all = this.port.human(s) ? options(R, H.hands[s], H.prev) : [];
    const ks = (cards) => cards.map((c) => this.k.get(c.id));
    const hints = [];
    if (all.length) {
      const first = H.think(s);
      if (first) hints.push(ks(first.cards));
      all.sort((a, b) => a.bomb - b.bomb || a.tier - b.tier || a.key - b.key || a.sub - b.sub);
      for (const x of all) if (!first || x.type !== first.type || x.key !== first.key || x.sub !== first.sub) hints.push(ks(x.cards));
    }
    const prev = H.prev && { type: H.prev.type, group: H.prev.group, bomb: H.prev.bomb, tier: H.prev.tier, key: H.prev.key, n: H.prev.cards.length, ref: H.ref };
    return this.ask(s, { type: 'cards', mode: 'climb', prev, hints: hints.slice(0, 60), note: !H.prev ? '你先出' : all.length ? '' : '没有压得住的牌' }, () => this.agreed(R, H, s), (v) => {
      if (v === null) return H.prev ? null : undefined;
      const cards = this.pickCards(s, v);
      const p = cards && resolve(R, cards, H.prev);
      if (!p) return undefined;
      if (this.fair(R, H, p)) return p;
      this.toast(s, '这手牌两套规则说法不一样，换一手出');
      return undefined;
    });
  }
  /** 裁判同不同意这手牌：能不能出、算什么牌型，都要和游戏说的一样。 */
  fair(R, H, p) {
    const ref = judge.rule(this.id, R.level, p.cards, H.ref, p);
    if (judge.sameKind(p, ref)) return true;
    judge.dispute(`${this.id} 打 ${R.level}，游戏说 ${p.type}，裁判说 ${ref ? ref[0] : '不成立'}`, p.cards.map((c) => c.s + c.r));
    return false;
  }
  /** 电脑出牌也要裁判点头；不点头就换一手，都不行就不要，轮到领出就出最小的单张。 */
  agreed(R, H, s) {
    const p = H.think(s);
    if (!p || this.fair(R, H, p)) return p;
    const other = options(R, H.hands[s], H.prev).find((q) => judge.sameKind(q, judge.rule(this.id, R.level, q.cards, H.ref, q)));
    if (other || H.prev) return other || null;
    return resolve(R, [H.hands[s].slice().sort((a, b) => R.ord(a.r) - R.ord(b.r))[0]], null);
  }
  async payTribute(R, order) {
    const S = this.S;
    const pays = tribute(R, order, S.hands);
    if (!pays) {
      S.note = '两张大怪都在进贡的一方，抗贡';
      this.show();
      await this.sleep(2200, false);
      S.note = '';
      return order[0];
    }
    const move = async (c, from, to) => {
      S.hands[from] = without(S.hands[from], [c]);
      S.plays[from] = [c];
      this.fx('card');
      this.show();
      await this.sleep(1250);
      S.plays[from] = [];
      S.hands[to] = S.hands[to].concat(c);
      this.fx('sweep');
      this.show();
      await this.sleep(450);
    };
    for (const p of pays) {
      S.note = `@${p.from} 进贡 ${cardName(p.card)} 给 @${p.to}`;
      await move(p.card, p.from, p.to);
    }
    for (const p of pays) {
      const ok = returnable(R, S.hands[p.to]);
      S.now = p.to;
      const best = thinkReturn(R, S.hands[p.to]);
      const back = await this.ask(p.to, { type: 'cards', mode: 'return', ok: ok.map((c) => this.k.get(c.id)), hints: [[this.k.get(best.id)]], note: `还一张牌给 @${p.from}，10 以下的才行` }, () => best, (v) => {
        const cards = this.pickCards(p.to, v);
        return cards?.length === 1 && ok.includes(cards[0]) ? cards[0] : undefined;
      });
      S.now = -1;
      S.note = `@${p.to} 还 ${cardName(back)} 给 @${p.from}`;
      await move(back, p.to, p.from);
    }
    S.note = '';
    return pays[0].from;
  }
  endLandlord(m, H, landlord, bid, deck) {
    const lordWon = H.out[0] === landlord;
    const pay = bid * 2 ** H.bombs;
    const change = [0, 1, 2, 3].map((s) => (s === landlord ? 3 : -1) * (lordWon ? pay : -pay));
    m.score = m.score.map((v, i) => v + change[i]);
    m.first = H.out[0];
    const score = m.score.slice();
    return {
      final: false, deck,
      view: (me) => ({
        won: change[me] > 0, title: change[me] > 0 ? '赢了 ' + change[me] + ' 分' : '输了 ' + -change[me] + ' 分',
        sub: `${lordWon ? '地主 @' + landlord + ' 先出完' : '农民 @' + H.out[0] + ' 先出完'}。叫 ${bid} 分${H.bombs ? '，六张以上的炸弹翻了 ' + H.bombs + ' 番' : ''}。`,
        table: [0, 1, 2, 3].map((r) => (me + r) % 4).map((s) => ['@' + s + (s === landlord ? '（地主）' : ''), (change[s] > 0 ? '+' : '') + change[s], String(score[s])])
      })
    };
  }
  endClimb(m, H, bank, deck) {
    const { order } = H;
    const team = order[0] % 2;
    const guandan = this.id === 'guandan';
    let steps;
    let draw = false;
    let left = 0;
    if (guandan) steps = guandanSteps(order);
    else {
      const rest = [0, 1, 2, 3].filter((s) => H.hands[s].length);
      left = rest.length;
      ({ steps, draw } = daguaiSteps(order, rest, m.order ? m.order[0] : null));
    }
    const top = m.lv[team] === 14;
    const final = top && bank === team && (guandan ? steps > 1 : steps > 0);
    const stuck = guandan && top && !final;
    if (!final) m.lv[team] = Math.min(14, m.lv[team] + steps);
    m.order = order;
    const lv = m.lv.slice();
    return {
      final, deck,
      view: (me) => {
        const won = team === me % 2;
        const next = rankName(lv[team]);
        const title = final ? (won ? '打过 A，赢了整场' : '对方打过 A，赢了整场')
          : draw ? '打平，不升级'
            : stuck ? (won ? '赢了，还停在 A' : '对方赢了，还停在 A')
              : steps ? (won ? `赢了，升 ${steps} 级` : `对方升 ${steps} 级`)
                : won ? '赢了，拿到坐庄' : '对方拿到坐庄';
        const sub = guandan
          ? `先后：${order.map((s) => '@' + s).join('、')}。` + (final ? '' : stuck ? '打 A 要自己坐庄，搭档不能是末游，才算过。' : `下一局打 ${next}。`)
          : `@${order[0]} 先走完，` + (draw ? '可是搭档被关住了。' : `另一方还有 ${left} 家没走完。`) + (final ? '' : `下一局 @${order[0]} 先出，打 ${next}。`);
        return { won: draw ? null : won, title, sub, lv: [lv[me % 2], lv[1 - (me % 2)]] };
      }
    };
  }

  // ---------- 四十分、八十分 ----------
  async shengji(m) {
    const { decks, per } = GAMES[this.id];
    const level = m.dealer === null ? 2 : m.lv[m.dealer % 2];
    this.blank();
    const S = this.S;
    S.level = level;
    S.trump = { suit: null };
    let cur = null;
    let known = m.dealer;
    const lv = m.lv.slice();
    S.info = (me) => {
      const out = [['我方打', rankName(lv[me % 2])], ['对方打', rankName(lv[1 - (me % 2)])], ['主牌', cur ? (cur.suit ? SUIT_WORD[cur.suit] : '无主') : '还没亮']];
      if (known !== null) out.push(['庄家', '@' + known]);
      return out;
    };
    const deck = await this.wash(decks);
    const start = m.dealer ?? this.below(4);
    const label = (d) => (d.suit === null ? '无主' : '#' + d.suit + (d.n > 1 ? ' 一对 ' : ' ') + rankName(level));
    const declare = (d) => {
      cur = d;
      S.trump = { suit: d.suit };
      S.says = ['', '', '', ''];
      S.says[d.seat] = '亮 ' + label(d);
      offer();
      this.fx('card');
      this.show();
    };
    const opts = (s) => declareOptions(S.hands[s], level, decks, cur, s);
    const offer = () => { for (let s = 0; s < 4; s++) S.offers[s] = this.port.human(s) ? opts(s).map((d) => ({ suit: d.suit, label: label(d) })) : []; };
    this.onDeclare = (s, suit) => { const d = opts(s).find((x) => x.suit === suit); if (d && this.port.human(s)) declare(d); };
    S.note = `打 ${rankName(level)}，抓到 ${rankName(level)} 就可以亮主`;
    await this.deal(per, start, async (s) => {
      if (this.port.human(s)) return offer();
      const d = thinkDeclare(S.hands[s], level, decks, cur, s, false);
      if (d) { declare(d); await this.sleep(420); }
    });
    this.onDeclare = null;
    S.offers = [[], [], [], []];
    S.note = '';
    for (let quiet = 0, s = start; quiet < 4; s = (s + 1) % 4) {
      const list = opts(s);
      let d = null;
      if (list.length) {
        if (this.port.human(s)) {
          const names = list.map((x) => String(x.suit));
          d = await this.ask(s, { type: 'choice', note: cur ? '要不要反主？' : '没人亮主，你要亮吗？', options: [[cur ? '不反' : '不亮', 'no'], ...list.map((x) => ['亮 ' + label(x), String(x.suit), 1])] },
            () => thinkDeclare(S.hands[s], level, decks, cur, s, true), (v) => (v === 'no' ? null : list[names.indexOf(v)]));
        } else d = thinkDeclare(S.hands[s], level, decks, cur, s, true);
      }
      if (d) { declare(d); S.offers = [[], [], [], []]; quiet = 1; await this.sleep(800); } else quiet++;
    }
    S.offers = [[], [], [], []];
    const kitty = S.deck.slice();
    S.bottom = kitty;
    S.deck = [];
    const dealer = m.dealer ?? cur?.seat ?? start;
    if (!cur) {
      S.note = '没人亮主，翻底牌定主';
      S.showBottom = true;
      this.fx('card');
      this.show();
      await this.sleep(1800);
      cur = { seat: dealer, suit: turnBottom(kitty, level), n: 1 };
      S.trump = { suit: cur.suit };
      S.showBottom = false;
      S.note = '';
    }
    m.dealer = known = dealer;
    const T = new Trump(level, cur.suit);
    S.says = ['', '', '', ''];
    S.notes[dealer] = '庄';
    const H = new ShengjiHand({ decks, trump: T, hands: S.hands, dealer });
    H.all = deck;
    this.H = H;
    const score = () => {
      S.score = ['闲家抓分', `${H.score} / ${H.target}`];
      S.strip = H.captured.slice().sort((a, b) => b.r - a.r);
    };
    score();
    this.show();
    await this.sleep(800);
    H.hands[dealer] = H.hands[dealer].concat(kitty);
    S.bottom = [];
    S.now = dealer;
    S.note = `@${dealer} 在扣底`;
    const n = kitty.length;
    const best = H.thinkBury(n);
    const out = await this.ask(dealer, {
      type: 'cards', mode: 'bury', count: n, hints: [best.map((c) => this.k.get(c.id))],
      note: `选 ${n} 张扣到底下。闲家赢最后一轮时，底牌的分翻倍归他们`
    }, () => best, (v) => { const cards = this.pickCards(dealer, v); return cards?.length === n ? cards : undefined; }, 1300);
    H.bury(out);
    S.hands = H.hands;
    S.bottom = out;
    S.note = '';
    this.fx('sweep');
    this.show();
    await this.sleep(500);

    while (!H.over) {
      const s = H.turn;
      S.now = s;
      const cards = await this.askTrick(T, H, s);
      const all = H.sweep(s) && cards.length === H.hands[s].length;
      const r = H.play(cards);
      S.hands = H.hands;
      S.plays[s] = T.sort(r.cards);
      S.kinds[s] = all ? '剩下的主牌一起出' : r.cards.length < 2 ? '' : (r.trick || H.trick.length > 1) ? followName(T, H.lead || r.trick.lead, r.cards, r.wins) : leadName(T, H.lead.units);
      S.z[s] = r.trick ? 4 : H.trick.length;
      this.fx('card');
      if (r.forced) { S.note = '甩牌失败：有人压得住，只能出小的'; this.toast(s, '甩牌失败，只能出其中小的'); }
      if (!r.trick) continue;
      const w = r.trick.winner;
      S.now = -1;
      S.last = r.trick.plays.map((p) => ({ seat: p.seat, cards: T.sort(p.cards) }));
      S.note = `@${w} 最大${r.trick.points ? '，这一轮 ' + r.trick.points + ' 分' : ''}`;
      this.show();
      await this.sleep(1250);
      this.clearPlays(w);
      score();
      this.fx('sweep');
      S.note = '';
      this.show();
      await this.sleep(260);
    }
    S.now = -1;
    S.showBottom = true;
    const bp = H.bottomPoints;
    if (bp) S.note = `闲家抠底：底牌 ${sumPoints(H.bottom)} 分，加倍算 ${bp} 分`;
    score();
    this.show();
    await this.sleep(2400, false);

    const { side } = H.result;
    const team = side === 0 ? dealer % 2 : 1 - (dealer % 2);
    const final = side === 0 && m.lv[team] === 14;
    const { now: to, up, held, hook } = levels(m.lv, dealer % 2, H.result);
    if (!final) m.lv = to;
    m.dealer = side === 0 ? (dealer + 2) % 4 : (dealer + 1) % 4;
    const now = m.lv.slice();
    const next = m.dealer;
    const captured = S.strip.map((c) => [0, c.r, c.s]);
    const bottom = T.sort(H.bottom).map((c) => [0, c.r, c.s]);
    return {
      final, deck,
      view: (me) => {
        const won = team === me % 2;
        const title = final ? (won ? '打过 A，赢了整场' : '对方打过 A，赢了整场')
          : side === 0 ? (won ? '守住了，升 ' : '对方守住了，升 ') + up + ' 级'
            : (won ? '上台了' : '对方上台') + (up ? '，升 ' + up + ' 级' : '');
        const sub = `闲家抓到 ${H.score} 分，${side === 0 ? '没到' : '够了'} ${H.target} 分${bp ? `（其中抠底 ${bp / 2} 分，加倍算 ${bp} 分）` : ''}。` + (final ? '' : `下一局 @${next} 坐庄，打 ${rankName(now[team])}。`);
        const at = rankName(now[team]);
        const more = final ? '' : (held ? (up ? `${at} 必打，停在 ${at}。` : `${at} 必打，坐庄打过才能升。`) : '') + (hook ? `${won ? '对方' : '你们'}打 J 输了，一勾到底，退回 2。` : '');
        return { won, title, sub: sub + more, score: H.score, lv: [now[me % 2], now[1 - (me % 2)]], captured, bottom };
      }
    };
  }
  askTrick(T, H, s) {
    const lead = H.lead;
    const ks = (cards) => cards.map((c) => this.k.get(c.id));
    const hints = [];
    const all = H.sweep(s);
    if (this.port.human(s)) {
      const seen = new Set();
      for (const c of [H.think(s), ...(lead ? H.candidates(s) : [])]) {
        const key = ks(c).sort((a, b) => a - b).join();
        if (!seen.has(key)) { seen.add(key); hints.push(ks(c)); }
      }
    }
    return this.ask(s, { type: 'cards', mode: lead ? 'follow' : 'lead', lead: lead && lead.cards.map((c) => [this.k.get(c.id), c.r, c.s]), hints: hints.slice(0, 40), all, note: lead ? '' : all ? '没人管得上你的主牌了，可以一起出' : '你先出' }, () => this.agreedTrick(T, H, s), (v) => {
      const cards = this.pickCards(s, v);
      if (!cards?.length) return undefined;
      const ok = lead ? checkFollow(T, H.hands[s], lead, cards).ok : cards.every((c) => T.suitOf(c) === T.suitOf(cards[0]));
      if (this.fairTrick(T, H, s, cards, ok)) return ok ? cards : undefined;
      this.toast(s, '这手牌两套规则说法不一样，换一手出');
      return undefined;
    }, 560 + Math.random() * 380);
  }
  fairTrick(T, H, s, cards, ok) {
    let same;
    if (H.lead) same = judge.mayFollow(T.level, T.suit, H.hands[s], H.lead.cards, cards) === ok;
    else {
      const his = judge.leadShape(T.level, T.suit, cards);
      const mine = ok ? split(T, cards).map((u) => (u.kind === 't' ? 't' + u.len : u.kind)) : null;
      same = String(his && his.sort()) === String(mine && mine.sort());
    }
    if (!same) judge.dispute(`${this.id} 打 ${T.level} 主 ${T.suit}，${H.lead ? '跟牌' : '领出'}，游戏说${ok ? '可以' : '不行'}`, cards.map((c) => c.s + c.r));
    return same;
  }
  agreedTrick(T, H, s) {
    const cards = H.think(s);
    if (this.fairTrick(T, H, s, cards, true)) return cards;
    if (H.lead) return H.candidates(s).find((c) => judge.mayFollow(T.level, T.suit, H.hands[s], H.lead.cards, c)) || cards;
    return [T.sort(H.hands[s]).pop()];
  }
}

/** 出在桌上时按牌型排好看。 */
function arrange(R, p) {
  const n = {};
  p.cards.forEach((c) => (n[c.r] = (n[c.r] || 0) + 1));
  const run = ['straight', 'sflush', 'tube', 'plate', 'pairs', 'plane'].includes(p.type);
  const top = { tube: 3, plate: 2 }[p.type] || 5;
  const low = run && p.key === top && R.id !== 'doudizhu' ? (r) => (r === 14 ? 1 : r) : (r) => r;
  return p.cards.slice().sort((a, b) => (run ? low(b.r) - low(a.r) : n[b.r] - n[a.r] || R.ord(b.r) - R.ord(a.r)));
}
