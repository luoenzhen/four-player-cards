// 六种打法的规矩：用哪些牌、能不能吃、怎么算和、各家付多少。
import { splits, sevenPairs, thirteen, suitOf, isEnd, away, awayPungs, awayPairs, awayThirteen, KNIT, counts } from './mj-tiles.js';
import { guobiao, shapeGB, FAN } from './mj-guobiao.js';

const span = (a, b) => Array.from({ length: b - a }, (_, i) => a + i);
const isGang = (m) => m.type === 'ming' || m.type === 'jia' || m.type === 'an';
export const meldTiles = (m) => (m.type === 'chi' ? [m.k, m.k + 1, m.k + 2] : new Array(m.type === 'peng' ? 3 : 4).fill(m.k));
const everything = (x) => { const a = x.c.slice(); for (const m of x.melds) for (const t of meldTiles(m)) a[t]++; return a; };
const need = (V, melds) => V.sets - melds.length;

/** 每种拆法配上牌的整体情况。 */
function study(V, x) {
  const all = everything(x);
  const has = span(0, 34).filter((t) => all[t]);
  const suits = new Set(has.map(suitOf));
  const honor = suits.has(3);
  const n = suits.size - (honor ? 1 : 0);
  return {
    all, has, honor, closed: x.melds.every((m) => m.type === 'an'), one: n === 1 && !honor, half: n === 1 && honor, letters: n === 0,
    ends: has.every(isEnd), splits: splits(x.c, need(V, x.melds)), pairs: !x.melds.length && V.sets === 4 && sevenPairs(x.c),
    alone: V.sets - x.melds.length === 0, fours: all.filter((a) => a === 4).length
  };
}
const allPungs = (x, d) => d.sets.every((s) => s.t === 'p') && x.melds.every((m) => m.type !== 'chi');
const setsOf = (x, d) => [...x.melds.map((m) => ({ t: m.type === 'chi' ? 'c' : 'p', k: m.k, g: isGang(m), an: m.type === 'an' })), ...d.sets];

// ---------- 和牌的样子 ----------
/** 只看样子，不管番数：这些牌算不算一副和牌。 */
const plain = (V, c, melds) => splits(c, need(V, melds)).length > 0;

// ---------- 付钱 ----------
const zero = () => [0, 0, 0, 0];
const give = (d, from, to, n) => { d[from] -= n; d[to] += n; return d; };

const SICHUAN = {
  id: 'sichuan', scale: 0.5, title: '四川血战到底', short: '四川', kinds: span(0, 27), flowers: [], sets: 4, chi: false, reserve: 0, blood: true, que: true, swap: true, pass: true, unit: '分',
  line: '定缺一门，胡了一家接着打，刮风下雨现结。', meta: '108 张，四川', show: [0, 13, 22],
  shape: (c, melds) => plain(SICHUAN, c, melds) || (!melds.length && sevenPairs(c)),
  score(x) {
    const w = study(SICHUAN, x);
    if (x.que >= 0 && w.has.some((t) => suitOf(t) === x.que)) return null;
    const root = w.fours;
    const ways = [];
    const j = w.has.every((t) => [1, 4, 7].includes(t % 9));
    if (w.pairs) {
      const l = [['七对', 2]];
      if (j) l.push(['将七对', 2]);
      ways.push(l);
    }
    for (const d of w.splits) {
      const l = [];
      const sets = setsOf(x, d);
      if (allPungs(x, d)) {
        l.push(['碰碰胡', 1]);
        if (j) l.push(['将对', 2]);
      }
      if (w.alone) l.push(['金钩钓', 1]);
      if (isEnd(d.pair) && sets.every((s) => (s.t === 'c' ? s.k % 9 === 0 || s.k % 9 === 6 : isEnd(s.k)))) l.push(['全带幺', 2]);
      ways.push(l);
    }
    if (!ways.length) return null;
    const list = ways.sort((a, b) => sum(b) - sum(a))[0];
    if (w.one) list.push(['清一色', 2]);
    if (!j && w.has.every((t) => !isEnd(t))) list.push(['断幺九', 1]);
    if (root) list.push([root > 1 ? `根 ${root} 个` : '根', root]);
    if (x.self) list.push(['自摸', 1]);
    if (x.gang) list.push([x.self ? '杠上开花' : '杠上炮', 1]);
    if (x.rob) list.push(['抢杠胡', 1]);
    if (x.last) list.push(['海底', 1]);
    if (x.first === 'tian' || x.first === 'di') list.push([x.first === 'tian' ? '天胡' : '地胡', 5]);
    const fan = Math.min(6, sum(list));
    if (!list.length) list.push(['平胡', 0]);
    return { list, unit: '番', pts: 2 ** fan, total: fan + ' 番' + (sum(list) > 6 ? '封顶' : '') };
  },
  pay(o) { return byLosers(o, () => o.res.pts); },
  gang: (type) => (type === 'ming' ? { one: 2 } : { all: type === 'an' ? 2 : 1 })
};
const sum = (l) => l.reduce((n, [, v]) => n + v, 0);
/** 自摸各家付，点炮一家付。amount(输家) 是这一家付多少。 */
function byLosers({ winner, from, alive }, amount) {
  const d = zero();
  for (const s of from === null ? alive.filter((a) => a !== winner) : [from]) give(d, s, winner, amount(s));
  return d;
}

const SHANGHAI = {
  id: 'shanghai', scale: 0.8, title: '上海敲麻', short: '上海', kinds: span(0, 31), flowers: span(31, 42), many: 4, sets: 4, chi: true, reserve: 0, ready: true, unit: '分',
  line: '听牌要先敲，中发白也是花，花越多越值钱。', meta: '144 张，上海', show: [30, 32, 38],
  shape: (c, melds) => plain(SHANGHAI, c, melds) || (!melds.length && sevenPairs(c)),
  /** 花数：花牌、中发白、风碰和杠。 */
  petals(x) {
    let n = x.flowers.length;
    for (const m of x.melds) {
      if (m.type === 'chi') continue;
      const wind = m.k >= 27;
      n += m.type === 'peng' ? (wind ? 1 : 0) : m.type === 'an' ? (wind ? 3 : 2) : wind ? 2 : 1;
    }
    return n;
  },
  score(x) {
    if (!x.lock && x.first !== 'tian') return null;
    const w = study(SHANGHAI, x);
    let hua = SHANGHAI.petals(x);
    const ways = [];
    if (w.pairs) ways.push({ l: [['七对', 2]] });
    for (const d of w.splits) {
      const l = [];
      const p = allPungs(x, d);
      if (p) l.push(['碰碰胡', 2]);
      if (w.closed) l.push(['门清', 2]);
      ways.push({ l, p, dark: d.sets.filter((s) => s.t === 'p' && s.k >= 27 && (x.self || s.k !== x.win)).length });
    }
    if (!ways.length) return null;
    const mult = (l) => l.reduce((n, [, v]) => n * v, 1);
    const best = ways.sort((a, b) => mult(b.l) * (hua + (b.dark || 0) + 1) - mult(a.l) * (hua + (a.dark || 0) + 1))[0];
    hua += best.dark || 0;
    if (!x.self && !hua) return null; // 没有花不能捉冲
    const l = best.l;
    if (w.half) l.push(['混一色', 2]);
    if (w.alone) l.push(['大吊车', 2]);
    if (x.gang && x.self) l.push(['杠上开花', 2]);
    let lazi = 0;
    if (w.one) { lazi = best.p ? 2 : 1; l.unshift([best.p ? '清碰' : '清一色', lazi + ' 勒子']); }
    if (!hua) { lazi = Math.max(lazi, 1); l.push(['无花果', '1 勒子']); }
    if (x.first === 'tian') { lazi = 2; l.push(['天胡', '2 勒子']); }
    if (x.flowers.filter((t) => t >= 34).length === 8) { lazi = 2; l.push(['八花齐', '2 勒子']); }
    const m = mult(l.filter(([, v]) => typeof v === 'number'));
    if (!l.length) l.push(['平胡', 1]);
    const raw = m * (1 + hua);
    const pts = lazi ? lazi * 20 : Math.min(20, raw);
    return { list: l.map(([k, v]) => [k, typeof v === 'number' ? '×' + v : v]).concat([['花', hua + ' 个']]), pts, total: lazi ? lazi + ' 勒子' : pts + ' 分' + (raw > 20 ? '（勒子封顶）' : ''), plain: true };
  },
  pay(o) { return byLosers(o, () => o.res.pts); },
  gang: () => ({})
};

const GUANGDONG = {
  id: 'guangdong', scale: 0.5, title: '广东推倒胡', short: '广东', kinds: span(0, 34), flowers: [], sets: 4, chi: false, reserve: 4, only: true, horses: 4, unit: '分',
  line: '不能吃，只能自摸，胡了还要摸四匹马。', meta: '136 张，广东', show: [31, 32, 33],
  shape: (c, melds) => plain(GUANGDONG, c, melds) || (!melds.length && (sevenPairs(c) || thirteen(c))),
  score(x) {
    if (!x.self && !x.rob) return null;
    const w = study(GUANGDONG, x);
    const ways = [];
    if (!x.melds.length && thirteen(x.c)) ways.push(['十三幺', 10]);
    if (w.pairs) ways.push(w.one ? ['清七对', 6] : w.fours ? ['豪华七对', 4] : ['七对', 2]);
    for (const d of w.splits) {
      const p = allPungs(x, d);
      const ks = setsOf(x, d).filter((s) => s.t === 'p').map((s) => s.k);
      const wind = ks.filter((k) => k >= 27 && k < 31).length;
      const arrow = ks.filter((k) => k >= 31).length;
      ways.push(['鸡胡', 1]);
      if (wind === 4) ways.push(['大四喜', 10]);
      if (wind === 3 && d.pair >= 27 && d.pair < 31) ways.push(['小四喜', 6]);
      if (arrow === 3) ways.push(['大三元', 8]);
      if (arrow === 2 && d.pair >= 31) ways.push(['小三元', 6]);
      if (p && w.ends && !w.letters) ways.push(w.honor ? ['混幺九', 6] : ['清幺九', 8]);
      if (p) ways.push(w.letters ? ['字一色', 8] : w.one ? ['清碰', 6] : w.half ? ['混碰', 4] : ['碰碰胡', 2]);
      if (w.one) ways.push(['清一色', 4]);
      if (w.half) ways.push(['混一色', 2]);
    }
    if (!ways.length) return null;
    if (w.pairs && w.letters) ways.push(['字一色', 8]);
    const best = ways.sort((a, b) => b[1] - a[1])[0];
    const list = [best];
    let m = best[1];
    if (x.gang) { list.push(['杠上开花', 2]); m *= 2; }
    if (x.rob) { list.push(['抢杠胡', 2]); m *= 2; }
    return { list: list.map(([k, v]) => [k, '×' + v]), pts: 2 * m, total: m + ' 倍', plain: true };
  },
  /** 马归谁：一五九东中归庄家，二六南发归下家，三七西白归对家，四八北归上家。 */
  horse: (t) => (t < 27 ? (t % 9) % 4 : [0, 1, 2, 3, 0, 1, 2][t - 27]),
  pay(o) {
    const hit = o.extra.filter((t) => (GUANGDONG.horse(t) + o.dealer) % 4 === o.winner).length;
    o.res.list.push(['中马', hit + ' 匹']);
    const n = o.res.pts * (1 + hit);
    if (o.from !== null) return give(zero(), o.from, o.winner, n * 3); // 抢杠包三家
    return byLosers(o, () => n);
  },
  gang: (type) => (type === 'ming' ? { one: 3 } : { all: type === 'an' ? 2 : 1 })
};

const HAERBIN = {
  id: 'haerbin', scale: 1, title: '哈尔滨麻将', short: '哈尔滨', kinds: [...span(0, 27), 31], flowers: [], sets: 4, chi: true, reserve: 0, solo: true, ready: true, bao: true, unit: '分',
  line: '开门才能听，听牌才能胡，听完看宝牌，夹胡翻倍。', meta: '112 张，哈尔滨', show: [31, 0, 21],
  /** 开过门、两门以上、有幺九、有顺子、有刻子（一对红中做将也算），手里至少留四张。 */
  legal(x) {
    if (x.melds.length > 3 || x.melds.every((m) => m.type === 'an')) return [];
    const w = study(HAERBIN, x);
    if (w.all.some((n) => n > 4) || !w.has.some(isEnd) || new Set(w.has.filter((t) => t < 27).map(suitOf)).size < 2) return [];
    return w.splits.filter((d) => { const s = setsOf(x, d); return s.some((q) => q.t === 'c') && (s.some((q) => q.t === 'p') || d.pair === 31); });
  },
  shape: (c, melds) => HAERBIN.legal({ c, melds }).length > 0,
  /** touch：听牌后摸到宝牌，win 是宝牌当成的那张；bao 是宝牌本来的牌。 */
  score(x) {
    if (!x.lock) return null;
    const ways = HAERBIN.legal(x);
    if (!ways.length) return null;
    const base = x.self || x.rob ? 2 : 1;
    const list = [[x.self ? '自摸' : x.rob ? '抢杠胡' : '平胡', base + ' 分']];
    // 夹胡：只听中间一张
    const jia = x.waits?.length === 1 && ways.some((d) => d.sets.some((s) => s.t === 'c' && s.k + 1 === x.win));
    let mult = 1;
    if (jia) { mult *= 2; list.push(['夹胡', '×2']); }
    if (x.touch) { mult *= 2; list.push(['摸宝', '×2']); }
    if (x.touch && jia && x.win === x.bao) { mult *= 2; list.push(['宝中宝', '×2']); }
    return { list, base, mult, pts: base * mult, total: base * mult + ' 分', plain: true };
  },
  /** 输的三家各付各的：没听牌就点炮、一直没开门，底分都按 4。抢杠由补杠的人包三家。 */
  pay({ winner, from, res, open, lock, rob }) {
    const d = zero();
    const shut = [];
    for (let s = 0; s < 4; s++) {
      if (s === winner) continue;
      const shot = !rob && s === from && !lock[s];
      if (!open[s]) shut.push(s);
      give(d, rob ? from : s, winner, (shot || !open[s] ? 4 : res.base) * res.mult);
    }
    if (from !== null && !rob && !lock[from]) res.list.push(['没听牌点炮', '底分 4']);
    if (shut.length) res.list.push([`没开门 ${shut.length} 家`, '底分 4']);
    return d;
  },
  gang: () => ({})
};

const GUOBIAO = {
  id: 'guobiao', scale: 0.1, dark: true, title: '国标麻将', short: '国标', kinds: span(0, 34), flowers: span(34, 42), many: 1, sets: 4, chi: true, reserve: 0, solo: true, rotate: true, unit: '分',
  line: '八十一种番，凑满 8 番才能和。', meta: '144 张，比赛规则', show: [31, 20, 27],
  shape: (c, melds) => shapeGB(c, melds.length),
  score(x, loose) {
    const r = guobiao(x);
    if (!r || (r.fan < 8 && !loose)) return null;
    const hua = x.flowers.length;
    const list = r.list.map(([k, n]) => [k + (n > 1 ? '两三四'[n - 2] + '个' : ''), FAN[k] * n]).sort((a, b) => b[1] - a[1]);
    if (hua) list.push(['花牌', hua]);
    return { list, unit: '番', pts: r.fan + hua, total: r.fan + hua + ' 番', short: r.fan < 8 };
  },
  pay(o) {
    const d = zero();
    for (let s = 0; s < 4; s++) if (s !== o.winner) give(d, s, o.winner, 8 + (o.from === null || o.from === s ? o.res.pts : 0));
    return d;
  },
  gang: () => ({})
};

const TAIWAN = {
  id: 'taiwan', scale: 1, dark: true, title: '台湾十六张', short: '台湾', kinds: span(0, 34), flowers: span(34, 42), many: 1, sets: 5, chi: true, reserve: 16, pass: true, rotate: true, stay: true, unit: '分',
  line: '每人十六张，凑五副，连庄拉庄越打越大。', meta: '144 张，台湾', show: [28, 29, 34],
  shape: (c, melds) => plain(TAIWAN, c, melds),
  score(x) {
    const w = study(TAIWAN, x);
    const eight = x.flowers.length === 8;
    let best = null;
    const wait = x.waits && x.waits.length === 1;
    const early = x.first ? [[{ tian: '天胡', di: '地胡', ren: '人胡' }[x.first], 16]] : [];
    for (const d of w.splits) {
      const sets = setsOf(x, d);
      const l = early.slice();
      const ps = sets.filter((s) => s.t === 'p').map((s) => s.k);
      const wind = ps.filter((k) => k >= 27 && k < 31).length;
      const arrow = ps.filter((k) => k >= 31).length;
      // 点炮凑成的刻子不算暗刻
      let lost = !x.self && d.pair !== x.win && !d.sets.some((s) => s.t === 'c' && x.win >= s.k && x.win <= s.k + 2);
      const dark = sets.filter((s) => { if (s.t !== 'p') return false; if (s.g !== undefined) return s.an; if (lost && s.k === x.win) { lost = false; return false; } return true; }).length;
      if (w.letters) l.push(['字一色', 8]);
      else if (w.one) l.push(['清一色', 8]);
      else if (w.half) l.push(['混一色', 4]);
      if (ps.length === 5 && !w.letters && dark < 5) l.push(['碰碰胡', 4]);
      if (dark >= 3) l.push([['三暗刻', 2], ['四暗刻', 5], ['五暗刻', 8]][dark - 3]);
      if (wind === 4) l.push(['大四喜', 16]);
      else if (wind === 3 && d.pair >= 27 && d.pair < 31) l.push(['小四喜', 8]);
      else {
        if (ps.includes(27 + x.round)) l.push(['圈风 ' + '东南西北'[x.round], 1]);
        if (ps.includes(27 + x.seat)) l.push(['门风 ' + '东南西北'[x.seat], 1]);
      }
      if (arrow === 3) l.push(['大三元', 8]);
      else if (arrow === 2 && d.pair >= 31) l.push(['小三元', 4]);
      else for (const k of ps) if (k >= 31) l.push(['中发白'[k - 31] + '刻', 1]);
      if (!early.length) {
        if (w.closed) l.push(['门清', 1]);
        if (x.self) l.push(['自摸', 1]);
        if (w.closed && x.self) l.push(['不求', 1]);
        const flat = !ps.length && !w.honor && !x.flowers.length && !x.self && !wait;
        if (flat) l.push(['平胡', 2]);
        if (w.alone && x.melds.every((m) => m.type !== 'an')) l.push(x.self ? ['半求', 1] : ['全求', 2]);
        else if (wait) l.push(['独听', 1]);
      }
      if (x.gang && x.self) l.push(['杠上开花', 1]);
      if (x.rob) l.push(['抢杠', 1]);
      if (x.last) l.push([x.self ? '海底捞月' : '河底捞鱼', 1]);
      if (!best || sum(l) > sum(best)) best = l;
    }
    if (!best) return null;
    best = best.concat(petals(x, eight));
    return tai(best);
  },
  /** 八张花摸齐，当场算胡。 */
  eight: (x) => (x.flowers.length === 8 ? tai([['八仙过海', 8]]) : null),
  pay(o) {
    const link = 1 + 2 * o.lian;
    return byLosers(o, (s) => 3 + o.res.pts + (o.winner === o.dealer || s === o.dealer ? link : 0));
  },
  gang: () => ({})
};
const tai = (list) => ({ list: list.length ? list : [['没有台', 0]], unit: '台', pts: sum(list), total: sum(list) + ' 台' });
function petals(x, eight) {
  if (eight) return [['八仙过海', 8]];
  const f = new Set(x.flowers.map((t) => t - 34));
  const out = [];
  [0, 1].forEach((g) => {
    if ([0, 1, 2, 3].every((i) => f.has(g * 4 + i))) out.push(['花杠 ' + ['春夏秋冬', '梅兰竹菊'][g], 2]);
    else if (f.has(g * 4 + x.seat)) out.push(['正花 ' + '春夏秋冬梅兰竹菊'[g * 4 + x.seat], 1]);
  });
  return out;
}

export const MJ = { sichuan: SICHUAN, guangdong: GUANGDONG, shanghai: SHANGHAI, haerbin: HAERBIN, guobiao: GUOBIAO, taiwan: TAIWAN };
export const MJ_IDS = Object.keys(MJ);

/** 一副新牌，按种类排好。 */
export function newTiles(V) {
  const out = [];
  for (const t of V.kinds) for (let i = 0; i < 4; i++) out.push({ id: out.length, t });
  for (const t of V.flowers) for (let i = 0; i < (t >= 34 ? 1 : 4); i++) out.push({ id: out.length, t });
  return out;
}
export const handSize = (V) => V.sets * 3 + 1;
export const isFlower = (V, t) => V.flowers.includes(t);

/** 手里（差一张）听哪些牌。only 之外的不算。 */
export function waitsOf(V, c, melds, que = -1, loose = false) {
  const n = need(V, melds);
  const out = [];
  // 离得还远就不用一张张试
  if (V !== GUOBIAO && V !== GUANGDONG && away(c, n) > 1 && (melds.length || V.sets !== 4 || awayPairs(c) > 1)) return out;
  if (que >= 0 && (c.slice(que * 9, que * 9 + 9).some(Boolean))) return out;
  for (const t of V.kinds) {
    if (suitOf(t) === que) continue;
    if (c[t] === 4 && !loose) continue;
    c[t]++;
    if (V.shape(c, melds)) out.push(t);
    c[t]--;
  }
  return out;
}

// ---------- 电脑看牌：离各种和法还差几张 ----------
const only = (...s) => [0, 1, 2, 3].map((i) => s.includes(i));
/** 每种打法想做的牌：w 值多少，far(手牌, 副露) 还差几张（99 = 做不成）。 */
export function targets(V, que) {
  const T = [];
  const free = que >= 0 ? [0, 1, 2, 3].map((s) => s !== que) : null;
  const std = (w, keep) => T.push({ w, far: (c, melds) => (keep && melds.some((m) => !keep[suitOf(m.k)]) ? 99 : away(c, V.sets - melds.length, keep)) });
  const pung = (w, keep) => T.push({ w, far: (c, melds) => (melds.some((m) => m.type === 'chi' || (keep && !keep[suitOf(m.k)])) ? 99 : awayPungs(c, V.sets - melds.length, keep)) });
  const pair = (w, keep) => T.push({ w, far: (c, melds) => (melds.length ? 99 : awayPairs(c, keep)) });
  const suits = [0, 1, 2].filter((s) => s !== que);
  if (V === SICHUAN) { std(1, free); pung(2, free); pair(4, free); for (const s of suits) { std(4, only(s)); pung(8, only(s)); pair(16, only(s)); } }
  if (V === SHANGHAI) { std(2); pung(4); pair(4); for (const s of suits) { std(4, only(s, 3)); std(20, only(s)); pung(8, only(s, 3)); pung(40, only(s)); } }
  if (V === GUANGDONG) { std(1); pung(2); pair(2); for (const s of suits) { std(2, only(s, 3)); std(4, only(s)); pung(4, only(s, 3)); pung(6, only(s)); } T.push({ w: 10, far: (c, m) => (m.length ? 99 : awayThirteen(c)) }); }
  if (V === HAERBIN) T.push({ w: 1, far: (c, melds) => {
    if (melds.length > 3) return 99;
    const d = away(c, V.sets - melds.length);
    const run = (k) => c[k] && ((k % 9 < 8 && c[k + 1]) || (k % 9 < 7 && c[k + 2]));
    const door = new Set(melds.map((m) => suitOf(m.k)));
    let end = c[31] > 0 || melds.some((m) => m.k === 31 || isEnd(m.k) || (m.type === 'chi' && isEnd(m.k + 2)));
    let pairs = 0, pung = melds.some((m) => m.type !== 'chi') || c[31] > 1, chow = melds.some((m) => m.type === 'chi');
    for (let k = 0; k < 27; k++) if (c[k]) { door.add(suitOf(k)); end ||= isEnd(k); if (c[k] > 1) pairs++; pung ||= c[k] > 2; chow ||= !!run(k); }
    door.delete(3);
    // 还没凑齐的条件，每样都当成还差一点
    const lack = (melds.some((m) => m.type !== 'an') ? 0 : 0.8) + (door.size < 2 ? 1 : 0) + (end ? 0 : 1) + (pung || pairs > 1 ? 0 : 0.7) + (chow ? 0 : 1);
    if (!lack && d < 2) {
      const n = c.reduce((a, b) => a + b, 0) % 3;
      if (n === 2 && d === 0 && !V.shape(c, melds)) return 1.9;
      if (n === 1 && d === 1 && !waitsOf(V, c, melds).length) return 1.9;
    }
    return d + lack;
  } });
  if (V === TAIWAN) { std(4); pung(8); for (const s of suits) { std(8, only(s, 3)); std(12, only(s)); } }
  if (V === GUOBIAO) {
    std(0.02);
    pung(0.8); pair(2);
    for (const s of suits) { std(0.8, only(s, 3)); std(2.4, only(s)); pung(1.6, only(s, 3)); }
    // 三副固定的顺子，加任意一副和一对将
    const plan = (w, starts) => T.push({ w, far: (c, melds) => {
      const miss = starts.slice();
      let spare = 1;
      for (const m of melds) { const i = m.type === 'chi' ? miss.indexOf(m.k) : -1; if (i >= 0) miss.splice(i, 1); else if (spare) spare--; else return 99; }
      const r = c.slice();
      let n = 0;
      for (const k of miss) for (let i = 0; i < 3; i++) if (r[k + i]) r[k + i]--; else n++;
      return n + Math.max(0, away(r, spare));
    } });
    for (const [a, b, d] of [[0, 1, 2], [0, 2, 1], [1, 0, 2], [1, 2, 0], [2, 0, 1], [2, 1, 0]]) {
      plan(1, [a * 9, b * 9 + 3, d * 9 + 6]);
      for (let i = 0; i < 5; i++) plan(0.8, [a * 9 + i, b * 9 + i + 1, d * 9 + i + 2]);
    }
    for (let i = 0; i < 7; i++) plan(1, [i, 9 + i, 18 + i]);
    for (const s of suits) { plan(1.6, [s * 9, s * 9 + 3, s * 9 + 6]); for (let i = 0; i < 5; i++) plan(1.6, [s * 9 + i, s * 9 + i + 1, s * 9 + i + 2]); for (let i = 0; i < 3; i++) plan(1.6, [s * 9 + i, s * 9 + i + 2, s * 9 + i + 4]); }
    for (const K of KNIT) {
      T.push({ w: 1.2, far: (c, m) => { if (m.length > 1) return 99; const r = c.slice(); let n = 0; for (const k of K) if (r[k]) r[k]--; else n++; return n + away(r, 1 - m.length); } });
      T.push({ w: 1.2, far: (c, m) => { if (m.length) return 99; let n = 0; for (const k of K) if (c[k]) n++; for (let k = 27; k < 34; k++) if (c[k]) n++; return 14 - Math.min(14, n); } });
    }
    T.push({ w: 6, far: (c, m) => (m.length ? 99 : awayThirteen(c)) });
  }
  return T;
}
export { counts };
