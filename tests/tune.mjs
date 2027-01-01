// node tests/tune.mjs  背景音乐的谱子：不走音、不打架、不吵
import assert from 'node:assert/strict';
import { compose, BAR } from '../js/tune.js';

const test = (name, fn) => { fn(); console.log('ok  ' + name); };
const many = [];
for (let i = 0, last = null; i < 400; i++) { const t = compose(Math.random, last); many.push([t, last]); last = t.home; }
const sung = (t) => t.notes.filter((n) => n.by !== 'pad');

test('旋律都在五声音阶里，音高都在乐器的范围里', () => {
  for (const [t] of many) for (const n of t.notes) {
    const k = (((n.midi - t.home) % 12) + 12) % 12;
    assert.ok([0, 2, 4, 7, 9, 5].includes(k), `${k}`);
    if (k === 5) assert.ok(n.by === 'zither' && n.midi < t.home - 12, '第四级只许当低音');
    assert.ok(n.midi >= 36 && n.midi <= 92, `${n.by} ${n.midi}`);
    if (n.by === 'flute') assert.ok(n.midi >= 54 && n.midi <= 86, `箫 ${n.midi}`);
    assert.ok(n.vel > 0 && n.vel <= 1 && n.len > 0 && n.at >= 0);
    if (n.slide) assert.ok(n.slide < 0 && n.slide >= -3);
  }
});
test('同时响的音没有贴在一起的半音', () => {
  for (const [t] of many) {
    const s = t.notes;
    for (let i = 0; i < s.length; i++) for (let j = i + 1; j < s.length && s[j].at < s[i].at + s[i].len; j++) assert.notEqual(Math.abs(s[i].midi - s[j].midi), 1);
  }
});
test('按时间排好，不超过小节数，没有一下子挤太多音，也没有长时间空着', () => {
  for (const [t] of many) {
    let was = 0;
    for (const n of sung(t)) {
      assert.ok(n.at >= was && n.at - was <= 2.01, `空了 ${n.at - was} 拍`);
      was = n.at;
      assert.ok(n.at < t.bars * BAR);
    }
    for (let b = 0; b < t.bars * BAR; b++) assert.ok(sung(t).filter((n) => n.at >= b && n.at < b + 1).length <= 14);
  }
});
test('旋律一级一级走，跳得不大', () => {
  for (const [t] of many) for (const by of ['flute']) {
    const m = t.notes.filter((n) => n.by === by);
    m.forEach((n, i) => { if (i && n.at - m[i - 1].at < 4) assert.ok(Math.abs(n.midi - m[i - 1].midi) <= 12, `${m[i - 1].midi}→${n.midi}`); });
  }
});
test('一首两三分钟，换首就换调', () => {
  for (const [t, last] of many) { const s = t.bars * BAR * t.beat; assert.ok(s > 140 && s < 200, `${s}`); assert.notEqual(t.home, last); }
});
