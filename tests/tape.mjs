// node tests/tape.mjs  打到一半被关掉：重放以后必须回到一模一样的那一刻，还能打完
import assert from 'node:assert/strict';
import { Table, Left, freshMatch } from '../js/table.js';
import { MjTable, freshMj } from '../js/mj-table.js';
import { goodTape, print } from '../js/tape.js';
import { GAMES } from '../js/texts.js';
import { shuffle } from '../js/cards.js';

const pick = (a) => a[Math.floor(Math.random() * a.length)];
const wait = () => new Promise((ok) => setImmediate(ok));
const fast = (T) => class extends T {
  wait() { return wait().then(() => { if (!this.alive) throw new Left(); }); } // 一样的流程，只是不真的等
};
const Cards = fast(Table);
const Tiles = fast(MjTable);
/** 乱打的真人：能答什么答什么，偶尔乱答，偶尔开关托管、发牌时亮主。 */
function seat(id, quick, log) {
  const p = { auto: !!log?.auto, last: null, hands: 0, asked: 0, live: 0, stale: 0, seen: null };
  const mj = GAMES[id].kind === 'mj';
  const port = {
    human: (s) => s === 0 && !p.auto, opts: () => ({ speed: 2, quick }), saved() { p.hands++; },
    keep(l) { p.last = l && JSON.stringify(l); p.keeps = (p.keeps || 0) + 1; }, auto: (on) => (on === undefined ? p.auto : (p.auto = on)), live: () => { p.live++; if (p.auto) setTimeout(() => { p.auto = false; p.t.auto(false); p.t.show(); }, 3); }, stale: () => p.stale++,
    send(s, v) { if (!s) { p.seen = v; if (v.ask && v.ask.n !== p.at) { p.at = v.ask.n; setImmediate(() => p.play(v)); } else if (v.offers?.length && Math.random() < 0.1) { p.said = (p.said || 0) + 1; const { suit } = pick(v.offers); setImmediate(() => p.t.declare(0, suit)); } } }
  };
  p.play = (v) => {
    const a = v.ask;
    if (!p.t.alive || p.hold) return;
    p.asked++;
    if (Math.random() < 0.05) { p.auto = true; p.t.auto(true); p.t.handOver(0); p.t.show(); setTimeout(() => { p.auto = false; p.t.auto(false); p.t.show(); }, Math.random() * 6); return; }
    const k = (c) => c[0];
    const say = (x) => p.t.answer(0, a.n, x);
    if (Math.random() < 0.05) { p.at = 0; return say('胡说'); }
    if (a.type === 'result') return say(1);
    if (a.type === 'choice') return say(a.options[0][1] === 'more' && Math.random() < 0.3 ? 'more' : pick(a.options.slice(a.options[0][1] === 'more' ? 1 : 0))[1]);
    if (a.type === 'cut') return say(a.at);
    if (a.type === 'cards') return say(a.hints.length ? (a.mode === 'climb' && a.prev && Math.random() < 0.2 ? null : pick(a.hints)) : a.mode === 'back' || a.ok ? [pick(a.ok)] : null);
    if (a.mode === 'swap') return say(a.hint);
    if (a.mode === 'claim') return say(a.hu && Math.random() < 0.7 ? ['hu'] : a.acts.length && Math.random() < 0.6 ? (({ a: x, k: q, ready }) => [x, q, !!ready])(pick(a.acts)) : ['pass']);
    if (a.hu && Math.random() < 0.8) return say(['hu']);
    return say(['drop', a.hint ?? pick(a.ok || v.hands[0].map(k))]);
  };
  const match = log ? log.match : mj ? freshMj() : freshMatch(id);
  p.t = new (mj ? Tiles : Cards)(id, match, port, log);
  p.done = p.t.run().catch((e) => { p.err = e; });
  return p;
}
const until = async (f, ms = 20000) => { const end = Date.now() + ms; while (!f()) { if (Date.now() > end) return false; await wait(); } return true; };

const N = Number(process.argv[2]) || 30;
for (const id of process.argv[3] ? [process.argv[3]] : Object.keys(GAMES)) {
  let back = 0;
  let autos = 0;
  let deep = 0;
  let size = 0;
  for (let g = 0; g < N; g++) {
    const quick = Math.random() < 0.7;
    let p = seat(id, quick);
    // 同一局里反复“闪退”几次
    for (let cut = 0; cut < 4; cut++) {
      const from = p.keeps || 0;
      const stop = from + 1 + Math.floor(Math.random() * 12);
      assert.ok(await until(() => p.err || ((p.keeps || 0) >= stop && p.last)), id + ' 没有往下走 ' + JSON.stringify({ ask: p.t.asks[0]?.req, n: p.t.asks[0]?.n, at: p.at, auto: p.auto, alive: p.t.alive, back: p.t.reel?.back, t: p.t.reel?.t, lt: p.t.reel?.log.t, hands: p.hands, keeps: p.keeps, busy: p.t.reel?.busy, note: p.t.S.note }));
      if (p.err) throw p.err;
      const saved = JSON.parse(p.last);
      p.t.stop();
      await p.done;
      assert.ok(goodTape(saved), id + ' 记录不像样');
      size = Math.max(size, p.last.length);
      if (saved.inputs.some((e) => e[2] === 'auto')) autos++;
      deep = Math.max(deep, saved.inputs.length);
      const q = seat(id, !quick, structuredClone(saved));
      assert.ok(await until(() => q.live || q.stale || q.err, 4000), id + ' 重放卡住 ' + JSON.stringify({ t: q.t.reel?.t, n: q.t.n, i: q.t.reel?.back?.i, lt: saved.t, ln: saved.n, ask: q.t.asks[0]?.req?.mode, auto: q.auto, auto0: saved.auto, inputs: saved.inputs }));
      if (q.err) throw q.err;
      assert.equal(q.stale, 0, id + ' 接不上 ' + JSON.stringify(saved.inputs.slice(-3)));
      back++;
      p = q;
    }
    p.t.stop();
  }
  // 记录被改过、或者程序改了打法：认得出来，不会摆出一桌错的牌
  const p = seat(id, true);
  await until(() => (p.keeps || 0) > 6 && p.last);
  const l = JSON.parse(p.last);
  p.t.stop();
  const deck = l.tape.find((x) => Array.isArray(x?.[0]));
  deck[0] = shuffle(deck[0]);
  const q = seat(id, true, l);
  q.hold = true;
  assert.ok(await until(() => q.stale || q.live || q.err, 1500) ? !q.live : true, id + ' 换了牌也没认出来');
  q.t.stop();
  console.log(`ok  ${GAMES[id].title}：断了 ${back} 次都接上了（其中 ${autos} 次用过托管），一局最多记 ${deep} 步、${(size / 1024).toFixed(1)} KB`);
}
process.exit(0);
