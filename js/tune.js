// 背景音乐的谱子：现编现弹，不放录音，所以不会听到第几遍就腻。
// 这里只管写出哪个时刻、哪件乐器、哪个音，不碰浏览器的声音接口，测试可以直接检查。
// 旋律只用五声音阶（宫商角徵羽），没有半音相撞；一首大约三分钟，曲式是 起 承 转 合。

const SCALE = [0, 2, 4, 7, 9];
// 每个和弦：低音、分解时依次弹的音、旋律落在重拍上时可以停的音
const CHORD = {
  I: { low: 0, arp: [7, 12, 16, 19], rest: [0, 4, 7] },
  vi: { low: -3, arp: [4, 9, 12, 16], rest: [9, 0, 4] },
  IV: { low: -7, arp: [0, 9, 12, 19], rest: [9, 0, 7] },
  V: { low: -5, arp: [2, 7, 14, 19], rest: [7, 2] },
  ii: { low: 2, arp: [9, 14, 16, 21], rest: [2, 9] }
};
const ROAD = [
  ['I', 'vi', 'IV', 'V', 'I', 'vi', 'ii', 'I'],
  ['I', 'V', 'vi', 'IV', 'I', 'ii', 'V', 'I'],
  ['vi', 'IV', 'I', 'V', 'vi', 'ii', 'V', 'I']
];
const TURN = [
  ['IV', 'I', 'ii', 'vi', 'IV', 'I', 'ii', 'V'],
  ['vi', 'vi', 'IV', 'I', 'ii', 'vi', 'IV', 'V']
];
const RHYTHM = [[1.5, 0.5, 2], [1, 1, 2], [2, 1, 1], [1, 0.5, 0.5, 2], [3, 1], [1.5, 0.5, 1, 1]];
const KEYS = [62, 60, 65, 57, 67]; // D C F A G
export const BAR = 4;

/** 第几级音（可以是负数，可以超过一个八度）→ 比主音高多少半音 */
const step = (i) => SCALE[((i % 5) + 5) % 5] + 12 * Math.floor(i / 5);

/**
 * 写一首。rand 是 0 到 1 的随机数。
 * 返回 { beat: 一拍几秒, bars, home: 主音, notes: [{ at: 第几拍, by, midi, len: 几拍, vel, slide? }] }，按时间排好。
 */
export function compose(rand = Math.random, last = null) {
  const pick = (a) => a[Math.floor(rand() * a.length)];
  const home = pick(KEYS.filter((k) => k !== last));
  const notes = [];
  const put = (at, by, midi, len, vel, more) => notes.push({ at, by, midi, len, vel, ...more });
  // 重拍挪到最近的和弦音上
  const settle = (i, chord, base) => {
    const ok = (k) => CHORD[chord].rest.includes(((step(k) % 12) + 12) % 12);
    for (const d of [0, 1, -1, 2, -2]) if (Math.abs(i + d - base) <= 4 && ok(i + d)) return i + d;
    return i;
  };
  // 两小节的动机：节奏，和每个音比上一个走几级
  const motif = () => [0, 1].map((n) => {
    const r = n ? pick(RHYTHM.slice(0, 3)) : pick(RHYTHM);
    return r.map((len) => ({ len, go: pick([-1, -1, 1, 1, 0, 2, -2]) }));
  });
  const main = motif();
  const other = motif();

  /** 八小节旋律：动机、动机的应答、动机再现、收住。 */
  function sing(from, road, cells, by, base, soft = 0) {
    let i = base;
    const lift = by === 'flute' && home < 60 ? 12 : 0; // 调低的时候箫往上翻八度，不然闷
    for (let bar = 0; bar < 8; bar++) {
      const chord = road[bar];
      const end = bar === 7;
      const half = bar === 3;
      if (bar === 4) i = base;
      const cell = end ? [{ len: 4, go: 0 }] : half ? [{ len: 3, go: -1 }] : cells[bar % 2];
      let at = 0;
      cell.forEach((c, n) => {
        // 应答那两小节往反方向走，像一问一答
        i += bar === 2 || bar === 6 ? -c.go : c.go;
        if (i > base + 4) i -= 2;
        if (i < base - 4) i += 2;
        if (at % 2 === 0) i = settle(i, chord, base);
        if (end) i = Math.round(i / 5) * 5; // 落回主音
        put(from + bar * BAR + at, by, home + lift + step(i), by === 'flute' ? c.len * 0.96 : Math.max(c.len, 2), 0.62 + (n ? 0 : 0.12) + rand() * 0.1 - soft,
          c.len >= 2 && rand() < 0.45 ? { slide: step(i - 1) - step(i) } : undefined);
        at += c.len;
      });
    }
  }
  /** 伴奏：低音一下，上面慢慢分解开；后面垫一层很轻的长音。 */
  function under(from, road, full) {
    road.forEach((name, bar) => {
      const c = CHORD[name];
      const t = from + bar * BAR;
      put(t, 'zither', home - 12 + c.low, 4, 0.5);
      const order = full ? pick([[0, 1, 2, 3, 2, 1], [0, 2, 1, 3, 2, 1], [0, 1, 3, 2, 1, 2]]) : [0, 1, 2];
      order.forEach((k, n) => put(t + (full ? 1 + n * 0.5 : 1 + n), 'zither', home - 12 + c.arp[k], 2, 0.26 + rand() * 0.08));
      if (bar % 2 === 0 || road[bar - 1] !== name) for (const k of [0, 1]) put(t, 'pad', home - 12 + c.arp[k], 4.6, 0.5);
    });
  }
  const sweep = (at) => { for (let k = 0; k < 9; k++) put(at + k * 0.11, 'zither', home - 12 + step(k + 3), 2, 0.12 + k * 0.014); };

  const road = pick(ROAD);
  const turn = pick(TURN);
  const [lead, reply] = rand() < 0.5 ? ['zither', 'flute'] : ['flute', 'zither'];
  let b = 0;
  const go = (n) => { const at = b * BAR; b += n; return at; };
  let at = go(2);
  under(at, road.slice(0, 2), false);
  put(at, 'bell', home + 24, 6, 0.3);
  at = go(8); under(at, road, false); sing(at, road, main, lead, 2);
  at = go(8); under(at, road, true); sing(at, road, main, reply, 2);
  sweep(b * BAR - 1);
  at = go(2); under(at, road.slice(0, 2), false);
  at = go(8); under(at, turn, true); sing(at, turn, other, lead, 3);
  at = go(8); under(at, road, true); sing(at, road, main, reply, 2, 0.06);
  at = go(3); under(at, ['IV', 'I'], false);
  put(at + 2 * BAR, 'zither', home - 12, 6, 0.4);
  put(at + 2 * BAR + 0.5, 'zither', home - 5, 6, 0.3);
  put(at + 2 * BAR + 1, 'zither', home + 4, 6, 0.3);
  put(at + 2 * BAR + 2, 'bell', home + 24, 6, 0.26);
  notes.sort((x, y) => x.at - y.at);
  return { beat: 60 / (56 + rand() * 8), bars: b + 1, home, notes };
}
