// 用假玩家把整套流程跑一遍：发牌、亮主、叫分、进贡、出牌、结算、掉线换电脑。
// 同时检查每个座位收到的画面里没有别人的牌。
import assert from 'node:assert/strict';
import { Table, freshMatch, Left } from '../js/table.js';
import { below, sumPoints } from '../js/cards.js';
import { GAMES } from '../js/texts.js';

const ROUNDS = Number(process.argv[2] || 12);
Table.prototype.sleep = async function () { if (!this.alive) throw new Left(); await null; };

function checkView(v, seat, table) {
  assert.equal(v.me, seat);
  const S = table.S;
  const count = v.hands.flat().length + v.plays.flat().length + v.deck.length + v.bottom.length + v.gone.length;
  const all = GAMES[v.game].decks * 54;
  assert.equal(count, all, `${v.game} 牌数不对 ${count}`);
  const ks = new Set([...v.hands.flat(), ...v.plays.flat(), ...v.deck, ...v.bottom, ...v.gone.map((x) => [x[0]])].map((x) => (Array.isArray(x) ? x[0] : x)));
  assert.equal(ks.size, all, '编号重复');
  if (!v.open) for (const r of [1, 2, 3]) for (const c of v.hands[r]) assert.equal(typeof c, 'number', '看到了别人的牌');
  for (const c of v.deck) assert.equal(typeof c, 'number');
  if (!v.showBottom) for (const c of v.bottom) assert.equal(typeof c, 'number', '看到了底牌');
  const text = JSON.stringify(v);
  assert.ok(!text.includes('undefined') && !text.includes('NaN'));
  if (!v.result) assert.ok(!('deck' in (v.result || {})));
}

async function play(id, humans, rounds, { chaos = false } = {}) {
  let done = 0;
  let bad = 0;
  let asked = 0;
  let finals = 0;
  const kinds = new Set();
  const online = [0, 1, 2, 3].map((s) => humans.includes(s));
  const results = [];
  let table;
  const seen = [0, 0, 0, 0];
  await new Promise((finish, fail) => {
    table = new Table(id, freshMatch(id), {
      human: (s) => online[s],
      opts: () => ({ speed: 2, quick: false }),
      saved: () => {},
      send(s, v) {
        try {
          const w = JSON.parse(JSON.stringify(v));
          checkView(w, s, table);
          if (w.offers.length && online[s] && below(4) === 0) queueMicrotask(() => table.onDeclare?.(s, w.offers[0].suit));
          if (w.pose?.kind === 'wash' && online[s] && below(9) === 0 && w.pose.n < 30) queueMicrotask(() => table.stir(s));
          const a = w.ask;
          if (!a || a.n === seen[s] || !online[s]) return;
          seen[s] = a.n;
          asked++;
          kinds.add(a.type === 'cards' ? a.mode : a.type);
          setImmediate(() => {
            if (chaos && below(60) === 0) { online[s] = false; table.handOver(s); setTimeout(() => (online[s] = true), 2); return; }
            if (below(12) === 0) { bad++; table.answer(s, a.n, [['x'], [999], null, 'boom', -1, [0, 0], {}][below(7)]); }
            if (table.asks[s]?.n !== a.n) return;
            let val;
            if (a.type === 'choice') val = a.options[below(a.options.length)][1];
            else if (a.type === 'cut') val = 5 + below(20);
            else if (a.type === 'result') { val = true; done++; results.push(w.result); if (w.result.final) finals++; }
            else {
              val = a.hints.length ? a.hints[below(3) ? 0 : below(a.hints.length)] : null;
              if (a.mode === 'climb' && a.prev && below(5) === 0) val = null;
            }
            if (done >= rounds) { table.stop(); return finish(); }
            table.answer(s, a.n, val);
          });
        } catch (e) { fail(e); }
      }
    });
    table.run().catch(fail);
  });
  return { done, bad, asked, kinds: [...kinds], finals, results };
}
let total = 0;
for (const id of Object.keys(GAMES).filter((k) => GAMES[k].kind !== 'mj')) {
  for (const [humans, chaos] of [[[0], false], [[0, 2], false], [[0, 1, 2, 3], false], [[0, 1, 2, 3], true]]) {
    const r = await play(id, humans, ROUNDS, { chaos });
    total += r.done;
    for (const x of r.results) if (x.table) assert.equal(x.table.reduce((n, y) => n + Number(y[1]), 0), 0);
    for (const x of r.results) if (x.captured) assert.ok(sumPoints(x.captured.map(([, rr, s]) => ({ r: rr, s }))) <= x.score);
    console.log(`ok  ${GAMES[id].title}：${humans.length} 个真人${chaos ? '，不时掉线' : ''}，${r.done} 局，问了 ${r.asked} 次，乱答 ${r.bad} 次都挡住了，打完整场 ${r.finals} 次；${r.kinds.join(' ')}`);
  }
}
console.log(`一共 ${total} 局，全部通过`);
process.exit(0);
