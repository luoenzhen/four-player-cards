// 背景音乐：古筝、箫、磬，加一层很轻的长音。音色都是现场算出来的，不下载音频文件。
// 谱子在 tune.js。这里管音色、混响、什么时候该响什么时候该停。
import { compose, BAR } from './tune.js';
import { context } from './sound.js';

const hz = (m) => 440 * 2 ** ((m - 69) / 12);

/** 乐队。给它一个声音环境和出口就能弹；测试时用离线环境把整首录下来检查。 */
export class Band {
  constructor(ctx, to) {
    this.ctx = ctx;
    this.live = new Set();
    this.strings = new Map();
    this.out = ctx.createGain();
    this.dry = ctx.createGain();
    this.dry.gain.value = 0.8;
    const wet = ctx.createGain();
    wet.gain.value = 0.55;
    const hall = ctx.createConvolver();
    hall.buffer = this.hall();
    this.dry.connect(this.out);
    this.dry.connect(hall).connect(wet).connect(this.out);
    this.out.connect(to);
    // 箫的泛音少，听着才圆
    this.reed = ctx.createPeriodicWave(new Float32Array([0, 0, 0, 0, 0, 0]), new Float32Array([0, 1, 0.22, 0.14, 0.03, 0.02]));
    const n = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
    const d = n.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    this.air = n;
  }
  /** 屋子的回声：越往后越闷、越轻。 */
  hall() {
    const rate = this.ctx.sampleRate;
    const b = this.ctx.createBuffer(2, Math.round(rate * 2.4), rate);
    for (let c = 0; c < 2; c++) {
      const d = b.getChannelData(c);
      let y = 0;
      for (let i = 0; i < d.length; i++) {
        const t = i / rate;
        const k = 0.45 * Math.exp(-t * 1.6) + 0.04;
        y += k * (Math.random() * 2 - 1 - y);
        d[i] = y * Math.exp(-t * 2.3) * Math.min(1, t / 0.012);
      }
    }
    return b;
  }
  /** 拨一根弦：一小段噪声在弦长那么长的回路里转，每转一圈磨掉一点高音。 */
  string(midi) {
    const had = this.strings.get(midi);
    if (had) { this.strings.delete(midi); this.strings.set(midi, had); return had; }
    const rate = 24000;
    const f = hz(midi);
    const secs = Math.min(4.5, Math.max(3.2, 4.5 - (midi - 48) * 0.04));
    const b = this.ctx.createBuffer(1, Math.round(rate * secs), rate);
    const out = b.getChannelData(0);
    for (const off of [1, 1.0007]) { // 两根几乎一样高的弦，声音才活
      // 高音弦短，一秒转的圈数多，每圈要少磨一点，不然一拨就哑
      const w = (2 * Math.PI * f) / rate;
      const wear = 4.1 / (f * secs * w * w);
      const damp = Math.min(0.35, wear / (1 + 2 * wear));
      const long = rate / (f * off) - damp / (1 - damp);
      const whole = Math.floor(long);
      const frac = long - whole;
      const size = whole + 1;
      const loop = new Float32Array(size);
      // 起振：指甲拨弦，先把噪声磨圆，再按拨弦的位置抽掉几个泛音
      let y = 0;
      const raw = new Float32Array(size);
      const soft = Math.min(0.75, 0.22 + f / 2600);
      for (let pass = 0; pass < 2; pass++) for (let i = 0; i < size; i++) { y += soft * (Math.random() * 2 - 1 - y); raw[i] = y; }
      const at = Math.max(1, Math.round(size * 0.18));
      let mean = 0;
      for (let i = 0; i < size; i++) { loop[i] = raw[i] - 0.8 * raw[(i + size - at) % size]; mean += loop[i] / size; }
      let top = 0;
      for (let i = 0; i < size; i++) { loop[i] -= mean; top = Math.max(top, Math.abs(loop[i])); }
      const lost = (1 - damp) / Math.sqrt(1 + damp * damp - 2 * damp * Math.cos(w));
      const keep = Math.min(0.99995, 10 ** (-3 / (f * secs * 0.95)) / lost); // 到结尾正好轻到听不见
      let p = 0;
      let low = 0;
      for (let i = 0; i < out.length; i++) {
        const a = loop[p];
        // 弦长多半不是整数格，落在两格之间就各取一点，音才准
        const x = loop[(p + 1) % size] * (1 - frac) + a * frac;
        low = (1 - damp) * x + damp * low;
        out[i] += (a / top) * 0.5;
        loop[p] = low * keep;
        p = (p + 1) % size;
      }
    }
    // 每根弦听着一样响：按头半秒的平均响度对齐，高音略轻
    let sum = 0;
    for (let i = 0; i < rate / 2; i++) sum += out[i] * out[i];
    const even = Math.min(8, (0.15 - Math.max(0, midi - 60) * 0.0012) / Math.sqrt(sum / (rate / 2)));
    let high = 0;
    for (let i = 0; i < out.length; i++) { out[i] *= even; high = Math.max(high, Math.abs(out[i])); }
    if (high > 0.95) for (let i = 0; i < out.length; i++) out[i] *= 0.95 / high;
    const fade = Math.round(rate * 0.15);
    for (let i = 0; i < fade; i++) out[out.length - 1 - i] *= i / fade;
    for (let i = 0; i < 24; i++) out[i] *= i / 24;
    this.strings.set(midi, b);
    if (this.strings.size > 24) this.strings.delete(this.strings.keys().next().value);
    return b;
  }
  hold(src, ...nodes) {
    this.live.add(src);
    src.onended = () => { this.live.delete(src); for (const n of [src, ...nodes]) n.disconnect(); };
  }
  env(t, peak, rise, len, fall) {
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(peak, t + rise);
    g.gain.setValueAtTime(peak, t + Math.max(rise, len));
    g.gain.setTargetAtTime(0, t + Math.max(rise, len), fall / 4);
    return g;
  }
  place(g, x) {
    if (!this.ctx.createStereoPanner) { g.connect(this.dry); return g; }
    const p = this.ctx.createStereoPanner();
    p.pan.value = x;
    g.connect(p).connect(this.dry);
    return p;
  }
  play(n, t, beat) {
    const secs = n.len * beat;
    if (n.by === 'zither') this.zither(n, t, secs);
    else if (n.by === 'flute') this.flute(n, t, secs);
    else if (n.by === 'pad') this.pad(n, t, secs);
    else this.bell(n, t);
  }
  zither(n, t, secs) {
    const s = this.ctx.createBufferSource();
    s.buffer = this.string(n.midi);
    if (n.slide) { // 左手按弦滑上去，再轻轻颤两下
      const r = s.playbackRate;
      r.setValueAtTime(2 ** (Math.max(-3, n.slide) / 12), t);
      r.setValueAtTime(2 ** (Math.max(-3, n.slide) / 12), t + 0.07);
      r.linearRampToValueAtTime(1, t + 0.2);
      for (let k = 0; k < 6; k++) r.linearRampToValueAtTime(k % 2 ? 1 : 1.007 - k * 0.0008, t + 0.4 + k * 0.1);
      r.linearRampToValueAtTime(1, t + 1.1);
    }
    const g = this.env(t, n.vel * 0.5, 0.002, secs, 1.6);
    s.connect(g);
    const p = this.place(g, Math.max(-0.4, Math.min(0.4, (n.midi - 62) / 50)));
    s.start(t);
    s.stop(t + secs + 1.8);
    this.hold(s, g, p);
  }
  flute(n, t, secs) {
    const c = this.ctx;
    const f = hz(n.midi);
    const o = c.createOscillator();
    o.setPeriodicWave(this.reed);
    o.frequency.setValueAtTime(n.slide ? hz(n.midi + Math.max(-2, n.slide)) : f * 0.994, t);
    o.frequency.linearRampToValueAtTime(f, t + (n.slide ? 0.16 : 0.07));
    const wave = c.createOscillator();
    wave.frequency.value = 4.6;
    const deep = c.createGain(); // 长音吹到后面才颤
    deep.gain.setValueAtTime(0, t + 0.35);
    deep.gain.linearRampToValueAtTime(f * 0.006, t + 1.3);
    wave.connect(deep).connect(o.frequency);
    const breath = c.createBufferSource();
    breath.buffer = this.air;
    breath.loop = true;
    const band = c.createBiquadFilter();
    band.type = 'bandpass';
    band.frequency.value = Math.min(5000, f * 2);
    band.Q.value = 1.4;
    const thin = c.createGain();
    thin.gain.value = 0.05;
    const g = this.env(t, n.vel * 0.1, Math.min(0.16, secs * 0.35), secs, 0.35);
    o.connect(g);
    breath.connect(band).connect(thin).connect(g);
    const p = this.place(g, 0.12);
    const end = t + secs + 0.5;
    for (const s of [o, wave, breath]) { s.start(t); s.stop(end); }
    this.hold(wave, deep);
    this.hold(breath, band, thin);
    this.hold(o, g, p);
  }
  pad(n, t, secs) {
    const c = this.ctx;
    const g = this.env(t, n.vel * 0.035, secs * 0.4, secs * 0.75, secs * 0.6);
    const p = this.place(g, n.midi % 2 ? -0.5 : 0.5);
    [-4, 4].forEach((cents, k) => {
      const o = c.createOscillator();
      o.setPeriodicWave(this.reed);
      o.frequency.value = hz(n.midi) * 2 ** (cents / 1200);
      o.connect(g);
      o.start(t);
      o.stop(t + secs * 1.5);
      if (k) this.hold(o, g, p); else this.hold(o);
    });
  }
  bell(n, t) {
    [[1, 1, 4], [2.76, 0.25, 1.6], [5.4, 0.08, 0.7]].forEach(([k, v, len]) => {
      const o = this.ctx.createOscillator();
      o.frequency.value = hz(n.midi) * k;
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0, t);
      g.gain.linearRampToValueAtTime(n.vel * 0.1 * v, t + 0.006);
      g.gain.exponentialRampToValueAtTime(0.00005, t + len);
      o.connect(g).connect(this.dry);
      o.start(t);
      o.stop(t + len + 0.05);
      this.hold(o, g);
    });
  }
  hush() {
    for (const s of this.live) { try { s.stop(); } catch { /* 还没开始的也算停了 */ } }
  }
}

// ---------- 什么时候响 ----------
const phone = globalThis.matchMedia?.('(pointer: coarse)').matches;
const LOUD = [0, 0.45, 0.9, 1.6];
const AHEAD = 2.5; // 提前排好这么多秒的音，页面忙一下也不会断
let level = 0;
let band = null;
let tune = null;
let next = 0; // 谱子里下一个要排的音
let zero = 0; // 谱子第 0 拍是声音时钟的几秒
let clock = 0;
let quiet = 0;

function tick() {
  const c = band.ctx;
  if (c.state !== 'running') return;
  for (;;) {
    if (next >= tune.notes.length) {
      zero += tune.bars * BAR * tune.beat;
      tune = compose(Math.random, tune.home);
      next = 0;
    }
    const n = tune.notes[next];
    const t = zero + n.at * tune.beat;
    if (t > c.currentTime + AHEAD) return;
    // 电脑睡过一觉，错过的音不要一股脑补出来
    if (t < c.currentTime) { zero += c.currentTime + 0.1 - t; continue; }
    band.play(n, t + Math.random() * 0.014, tune.beat);
    next++;
  }
}

function start() {
  const c = context();
  if (!c || clock) return;
  clearTimeout(quiet);
  band?.hush();
  if (!band) band = new Band(c, c.destination);
  tune ||= compose();
  const n = tune.notes[next] || { at: 0 };
  zero = c.currentTime + 0.3 - n.at * tune.beat;
  band.out.gain.cancelScheduledValues(c.currentTime);
  band.out.gain.setValueAtTime(0, c.currentTime);
  band.out.gain.linearRampToValueAtTime(LOUD[level], c.currentTime + 2);
  clock = setInterval(tick, 400);
  tick();
}
function stop() {
  if (!clock) return;
  clearInterval(clock);
  clock = 0;
  const g = band.out.gain;
  const t = band.ctx.currentTime;
  g.cancelScheduledValues(t);
  g.setTargetAtTime(0, t, 0.15);
  quiet = setTimeout(() => {
    band.hush();
    if (document.hidden && phone) band.ctx.suspend?.()?.catch?.(() => {}); // 手机切走了就整个歇下来
  }, 900);
}
let touched = false;
const check = () => { if (level && touched && !document.hidden) start(); else stop(); };

export const music = {
  /** 0 关，1 轻，2 中，3 响 */
  set(v) {
    level = v;
    if (v && clock) band.out.gain.setTargetAtTime(LOUD[v], band.ctx.currentTime, 0.2);
    check();
  },
  get playing() { return !!clock && band.ctx.state === 'running'; },
  /** 浏览器要人先碰一下页面才肯出声；切到别的页面就停。 */
  wait() {
    const first = () => { touched = true; check(); if (level && band && band.ctx.state !== 'running') context(); };
    for (const e of ['pointerup', 'keydown', 'click']) addEventListener(e, first, { capture: true, passive: true });
    document.addEventListener('visibilitychange', check);
  }
};
