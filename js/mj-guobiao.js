// 国标麻将算番（1998 年《中国麻将竞赛规则》的 81 番）。
import { splits, sevenPairs, thirteen, suitOf, KNIT, total } from './mj-tiles.js';

export const FAN = {
  大四喜: 88, 大三元: 88, 绿一色: 88, 九莲宝灯: 88, 四杠: 88, 连七对: 88, 十三幺: 88,
  清幺九: 64, 小四喜: 64, 小三元: 64, 字一色: 64, 四暗刻: 64, 一色双龙会: 64, 一色四同顺: 48, 一色四节高: 48, 一色四步高: 32, 三杠: 32, 混幺九: 32,
  七对: 24, 七星不靠: 24, 全双刻: 24, 清一色: 24, 一色三同顺: 24, 一色三节高: 24, 全大: 24, 全中: 24, 全小: 24,
  清龙: 16, 三色双龙会: 16, 一色三步高: 16, 全带五: 16, 三同刻: 16, 三暗刻: 16, 全不靠: 12, 组合龙: 12, 大于五: 12, 小于五: 12, 三风刻: 12,
  花龙: 8, 推不倒: 8, 三色三同顺: 8, 三色三节高: 8, 无番和: 8, 妙手回春: 8, 海底捞月: 8, 杠上开花: 8, 抢杠和: 8,
  碰碰和: 6, 混一色: 6, 三色三步高: 6, 五门齐: 6, 全求人: 6, 双暗杠: 6, 双箭刻: 6, 明暗杠: 5, 全带幺: 4, 不求人: 4, 双明杠: 4, 和绝张: 4,
  箭刻: 2, 圈风刻: 2, 门风刻: 2, 门前清: 2, 平和: 2, 四归一: 2, 双同刻: 2, 双暗刻: 2, 暗杠: 2, 断幺: 2,
  一般高: 1, 喜相逢: 1, 连六: 1, 老少副: 1, 幺九刻: 1, 明杠: 1, 缺一门: 1, 无字: 1, 边张: 1, 坎张: 1, 单钓将: 1, 自摸: 1, 花牌: 1
};
const GREEN = new Set([19, 20, 21, 23, 25, 32]);
const SAME = new Set([9, 10, 11, 12, 13, 16, 17, 19, 21, 22, 23, 25, 26, 33]);
const range = (a, b, d = 1) => { const o = []; for (let i = a; i <= b; i += d) o.push(i); return o; };

/** x: { c 手里的牌（含和的那张）, melds, win, self, gang, rob, last, fourth, seat, round, flowers, waits }。返回 null 或 { fan, list }，fan 不含花牌。 */
export function guobiao(x) {
  let best = null;
  const keep = (f) => { const fan = f.reduce((n, [k, m]) => n + FAN[k] * m, 0); if (!best || fan > best.fan) best = { fan, list: f }; };
  const all = x.c.slice();
  for (const m of x.melds) for (const t of tilesOf(m)) all[t]++;
  const need = 4 - x.melds.length;
  if (!x.melds.length) {
    if (thirteen(x.c)) keep(finish(x, all, new Map([['十三幺', 1]]), { closed: true, special: true }));
    const loose = knitted(x.c);
    if (loose) {
      const f = new Map([[loose, 1]]);
      if (loose === '全不靠' && KNIT.some((K) => K.every((t) => x.c[t]))) f.set('组合龙', 1);
      keep(finish(x, all, f, { closed: true, special: true }));
    }
    if (sevenPairs(x.c)) keep(pairs(x, all));
  }
  for (const d of splits(x.c, need)) keep(standard(x, all, d, false));
  if (need >= 3) {
    for (const K of KNIT) {
      if (!K.every((t) => x.c[t])) continue;
      const c = x.c.slice();
      K.forEach((t) => c[t]--);
      for (const d of splits(c, need - 3)) keep(standard(x, all, d, K));
    }
  }
  return best;
}
export const isKnitted = (c) => !!knitted(c);
function knitted(c) {
  if (total(c) !== 14 || c.some((n) => n > 1)) return null;
  if (!KNIT.some((K) => { const s = new Set(K); return c.every((n, t) => !n || t >= 27 || s.has(t)); })) return null;
  return c.slice(27).every(Boolean) ? '七星不靠' : '全不靠';
}
/** 国标里这手牌能不能算一副和牌的样子（不管番数）。 */
export function shapeGB(c, melds) {
  if (!melds && (sevenPairs(c) || thirteen(c) || knitted(c))) return true;
  if (splits(c, 4 - melds).length) return true;
  if (melds > 1) return false;
  return KNIT.some((K) => { if (!K.every((t) => c[t])) return false; const w = c.slice(); K.forEach((t) => w[t]--); return splits(w, 1 - melds).length > 0; });
}
const tilesOf = (m) => (m.type === 'chi' ? [m.k, m.k + 1, m.k + 2] : new Array(m.type === 'peng' ? 3 : 4).fill(m.k));

/** 只看用了哪些牌的番。 */
function byTiles(all, f, o) {
  const has = range(0, 33).filter((t) => all[t]);
  const suits = new Set(has.map(suitOf));
  const nums = has.filter((t) => t < 27).map((t) => t % 9);
  const honor = suits.has(3);
  const every = (fn) => !honor && nums.every(fn);
  const add = (k) => f.set(k, 1);
  if (has.every((t) => GREEN.has(t))) add('绿一色');
  if (!nums.length) add('字一色');
  else if (has.every((t) => t >= 27 || t % 9 === 0 || t % 9 === 8)) { if (!f.has('十三幺')) add(honor ? '混幺九' : '清幺九'); }
  if (every((n) => n >= 6)) add('全大');
  else if (every((n) => n >= 3 && n <= 5)) add('全中');
  else if (every((n) => n <= 2)) add('全小');
  else if (every((n) => n >= 5)) add('大于五');
  else if (every((n) => n <= 3)) add('小于五');
  if (has.every((t) => SAME.has(t))) add('推不倒');
  const s = suits.size - (honor ? 1 : 0);
  if (s === 1 && nums.length) add(honor ? '混一色' : '清一色');
  if (s === 2 && !f.has('推不倒')) add('缺一门');
  if (s === 3 && has.some((t) => t >= 27 && t < 31) && has.some((t) => t >= 31) && !o.special) add('五门齐');
  if (every((n) => n > 0 && n < 8)) add('断幺');
  if (!honor) add('无字');
}
function pairs(x, all) {
  const has = range(0, 33).filter((t) => all[t]);
  const f = new Map();
  if (has.length === 7 && has[6] - has[0] === 6 && suitOf(has[0]) === suitOf(has[6]) && has[0] < 27) f.set('连七对', 1);
  else f.set('七对', 1);
  return finish(x, all, f, { closed: true, special: false, seven: true });
}
function finish(x, all, f, o) {
  byTiles(all, f, o);
  const four = all.reduce((n, a, t) => n + (a === 4 && !(x.melds.some((m) => m.k === t && !['chi', 'peng'].includes(m.type))) ? 1 : 0), 0);
  if (four) f.set('四归一', four);
  if (x.last) f.set(x.self ? '妙手回春' : '海底捞月', 1);
  if (x.gang && x.self) f.set('杠上开花', 1);
  if (x.rob) f.set('抢杠和', 1);
  if (x.fourth && !x.rob) f.set('和绝张', 1);
  if (o.closed && !o.special && !o.seven) f.set(x.self ? '不求人' : '门前清', 1);
  if (x.self && !f.has('不求人') && !f.has('妙手回春') && !f.has('杠上开花')) f.set('自摸', 1);
  // 大的包含小的，小的不再算
  const cut = (k, ...list) => { if (f.has(k)) list.forEach((n) => f.delete(n)); };
  cut('大四喜', '圈风刻', '门风刻', '三风刻', '碰碰和', '幺九刻');
  cut('大三元', '双箭刻', '箭刻');
  cut('绿一色', '混一色');
  cut('九莲宝灯', '清一色', '门前清', '无字');
  if (f.has('九莲宝灯') && x.self) { f.delete('不求人'); f.set('自摸', 1); if (f.has('妙手回春') || f.has('杠上开花')) f.delete('自摸'); }
  cut('四杠', '碰碰和', '单钓将');
  cut('连七对', '清一色', '无字', '七对');
  cut('清幺九', '碰碰和', '双同刻', '幺九刻', '无字', '全带幺', '混幺九');
  cut('小四喜', '三风刻');
  cut('小三元', '双箭刻', '箭刻');
  cut('字一色', '碰碰和', '幺九刻', '全带幺', '混幺九');
  cut('四暗刻', '碰碰和', '门前清');
  if (f.has('四暗刻') && f.has('不求人')) { f.delete('不求人'); if (!f.has('妙手回春') && !f.has('杠上开花')) f.set('自摸', 1); }
  cut('一色双龙会', '平和', '清一色', '七对', '无字');
  cut('一色四节高', '碰碰和');
  cut('一色四同顺', '四归一');
  cut('混幺九', '碰碰和', '幺九刻', '全带幺');
  cut('全双刻', '碰碰和', '断幺', '无字');
  cut('清一色', '无字');
  cut('全大', '大于五', '无字');
  cut('全中', '断幺', '无字');
  cut('全小', '小于五', '无字');
  cut('三色双龙会', '平和', '无字');
  cut('全带五', '断幺', '无字');
  cut('大于五', '无字');
  cut('小于五', '无字');
  cut('全求人', '单钓将');
  cut('断幺', '无字');
  cut('平和', '无字');
  if (!f.size) f.set('无番和', 1);
  return [...f];
}
function standard(x, all, d, knit) {
  const f = new Map();
  const add = (k, n = 1) => n && f.set(k, n);
  const melds = x.melds.map((m) => ({ t: m.type === 'chi' ? 'c' : 'p', k: m.k, g: m.type !== 'chi' && m.type !== 'peng', an: m.type === 'an', open: m.type !== 'an' }));
  const mine = d.sets.map((s) => ({ ...s, an: s.t === 'p', open: false }));
  // 点和的那张凑成的刻子不算暗刻；能算进顺子或将就算进去
  if (!x.self) {
    const elsewhere = d.pair === x.win || mine.some((s) => s.t === 'c' && x.win >= s.k && x.win <= s.k + 2) || (knit && knit.includes(x.win));
    const s = !elsewhere && mine.find((q) => q.t === 'p' && q.k === x.win);
    if (s) s.an = false;
  }
  const sets = melds.concat(mine);
  const runs = sets.filter((s) => s.t === 'c').map((s) => s.k).sort((a, b) => a - b);
  const pungs = sets.filter((s) => s.t === 'p');
  const pk = pungs.map((s) => s.k).sort((a, b) => a - b);
  const closed = !melds.some((m) => m.open);
  if (knit) add('组合龙');

  // 杠和暗刻
  const an = pungs.filter((s) => s.g && s.an).length;
  const ming = pungs.filter((s) => s.g && !s.an).length;
  if (an + ming === 4) add('四杠');
  else if (an + ming === 3) add('三杠');
  else if (an === 2) add('双暗杠');
  else if (an && ming) add('明暗杠');
  else if (ming === 2) add('双明杠');
  else if (an) add('暗杠');
  else if (ming) add('明杠');
  const dark = pungs.filter((s) => s.an).length;
  if (dark === 4) add('四暗刻');
  else if (dark === 3) add('三暗刻');
  else if (dark === 2 && !f.has('双暗杠')) add('双暗刻');

  // 风和箭
  const winds = pk.filter((k) => k >= 27 && k < 31);
  const arrows = pk.filter((k) => k >= 31);
  if (winds.length === 4) add('大四喜');
  else if (winds.length === 3) add(d.pair >= 27 && d.pair < 31 ? '小四喜' : '三风刻');
  if (arrows.length === 3) add('大三元');
  else if (arrows.length === 2) add(d.pair >= 31 ? '小三元' : '双箭刻');
  else if (arrows.length) add('箭刻');
  if (pk.includes(27 + x.round)) add('圈风刻');
  if (pk.includes(27 + x.seat)) add('门风刻');
  let ends = pk.filter((k) => k < 31 && (k >= 27 || k % 9 === 0 || k % 9 === 8));
  if (winds.length >= 3) ends = ends.filter((k) => k < 27);
  ends = ends.filter((k) => k !== 27 + x.round && k !== 27 + x.seat);

  // 四副刻子、四副顺子各自的花样
  const nums = pk.filter((k) => k < 27);
  const same = (a, b) => a < 27 && b < 27 && a % 9 === b % 9 && a !== b;
  if (pungs.length === 4 && !knit) add('碰碰和');
  if (pungs.length === 4 && nums.length === 4 && d.pair < 27 && [...nums, d.pair].every((k) => k % 9 % 2 === 1)) add('全双刻');
  const step = (a, dd) => a.every((k, i) => !i || k - a[i - 1] === dd) && suitOf(a[0]) === suitOf(a[a.length - 1]) && a[0] < 27;
  const trios = (a) => { const o = []; for (let i = 0; i < a.length; i++) for (let j = i + 1; j < a.length; j++) for (let l = j + 1; l < a.length; l++) o.push([a[i], a[j], a[l]]); return o; };
  const three = (a) => new Set(a.map(suitOf)).size === 3;
  const low = (a) => a.map((k) => k % 9).sort((p, q) => p - q);
  if (nums.length === 4 && step(nums, 1)) add('一色四节高');
  else {
    for (const a of trios(nums)) {
      if (step(a, 1)) add('一色三节高');
      if (three(a)) {
        const n = low(a);
        if (n[0] === n[2]) add('三同刻');
        else if (n[1] - n[0] === 1 && n[2] - n[1] === 1) add('三色三节高');
      }
    }
  }
  let twins = 0;
  for (let i = 0; i < nums.length; i++) for (let j = i + 1; j < nums.length; j++) if (same(nums[i], nums[j])) twins++;
  if (!f.has('三同刻')) add('双同刻', twins);

  chows(f, runs, d.pair);
  if (runs.length + (knit ? 3 : 0) === 4 && d.pair < 27) add('平和');
  if (f.has('一色双龙会') || f.has('三色双龙会')) f.delete('平和');

  const inSet = (s, fn) => (s.t === 'c' ? [s.k, s.k + 1, s.k + 2] : [s.k]).some(fn);
  if (!knit) {
    if (d.pair % 9 === 4 && d.pair < 27 && sets.every((s) => s.k < 27 && inSet(s, (t) => t % 9 === 4))) add('全带五');
    const end = (t) => t >= 27 || t % 9 === 0 || t % 9 === 8;
    if (end(d.pair) && sets.every((s) => inSet(s, end))) add('全带幺');
  }
  // 九莲宝灯：1112345678999 听九张
  if (!x.melds.length && !knit) {
    const s = suitOf(x.win);
    if (s < 3) {
      const w = x.c.slice(s * 9, s * 9 + 9);
      w[x.win % 9]--;
      if (w.join('') === '311111113') { f.set('九莲宝灯', 1); const i = ends.indexOf(ends.find((k) => k < 27)); if (i >= 0) ends.splice(i, 1); }
    }
  }
  add('幺九刻', ends.length);

  // 只听一张时：边张、坎张、单钓
  if (!x.waits || x.waits.length === 1) {
    const w = x.win;
    if (d.pair === w) add('单钓将');
    else if (!mine.some((s) => s.t === 'p' && s.k === w && !mine.some((r) => r.t === 'c' && w >= r.k && w <= r.k + 2))) {
      const chow = mine.filter((s) => s.t === 'c' && w >= s.k && w <= s.k + 2);
      if (chow.some((s) => w === s.k + 1)) add('坎张');
      else if (chow.some((s) => (s.k % 9 === 0 && w === s.k + 2) || (s.k % 9 === 6 && w === s.k))) add('边张');
    }
  }
  if (x.melds.length === 4 && melds.every((m) => m.open) && !x.self) add('全求人');
  return finish(x, all, f, { closed, special: false });
}
/** 顺子的番：三副以上的先挑一个最大的，剩下的再两两凑，每副只能再凑一次。 */
function chows(f, runs, pair) {
  const n = runs.length;
  if (n < 2) return;
  const S = runs.map(suitOf);
  const N = runs.map((k) => k % 9);
  if (n === 4) {
    const one = S.every((s) => s === S[0]);
    if (one && N.join() === '0,0,6,6' && pair === S[0] * 9 + 4) return void f.set('一色双龙会', 1);
    const by = [0, 1, 2].map((s) => N.filter((_, i) => S[i] === s).join());
    if (by.filter((b) => b === '0,6').length === 2 && pair < 27 && pair % 9 === 4 && by[suitOf(pair)] === '') return void f.set('三色双龙会', 1);
    if (one) {
      const gap = [1, 2, 3].map((i) => N[i] - N[i - 1]);
      if (gap.every((g) => g === 0)) return void f.set('一色四同顺', 1);
      if (gap.every((g) => g === gap[0]) && gap[0] <= 2) return void f.set('一色四步高', 1);
    }
  }
  const small = (i, j) => {
    if (S[i] === S[j]) { const g = Math.abs(N[i] - N[j]); return g === 0 ? '一般高' : g === 3 ? '连六' : g === 6 ? '老少副' : null; }
    return N[i] === N[j] ? '喜相逢' : null;
  };
  let best = { v: -1, list: [] };
  const consider = (big, used) => {
    const comp = runs.map((_, i) => (used.includes(i) ? 99 : i));
    const list = big ? [big] : [];
    for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) {
      const k = small(i, j);
      if (!k || comp[i] === comp[j]) continue;
      const [a, b] = [comp[i], comp[j]];
      comp.forEach((c, q) => { if (c === b) comp[q] = a; });
      list.push(k);
    }
    const v = list.reduce((s, k) => s + FAN[k], 0);
    if (v > best.v) best = { v, list };
  };
  consider(null, []);
  for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) for (let l = j + 1; l < n; l++) {
    const ix = [i, j, l];
    const s = ix.map((q) => S[q]);
    const a = ix.map((q) => N[q]).sort((p, q) => p - q);
    const [g1, g2] = [a[1] - a[0], a[2] - a[1]];
    if (s.every((q) => q === s[0])) {
      if (g1 === 0 && g2 === 0) consider('一色三同顺', ix);
      else if (g1 === 3 && g2 === 3) consider('清龙', ix);
      else if (g1 === g2 && (g1 === 1 || g1 === 2)) consider('一色三步高', ix);
    } else if (new Set(s).size === 3) {
      if (g1 === 0 && g2 === 0) consider('三色三同顺', ix);
      else if (g1 === 3 && g2 === 3) consider('花龙', ix);
      else if (g1 === 1 && g2 === 1) consider('三色三步高', ix);
    }
  }
  for (const k of best.list) f.set(k, (f.get(k) || 0) + 1);
}
