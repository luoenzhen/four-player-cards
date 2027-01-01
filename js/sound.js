// 声音都是现场合成的，不用下载音频文件。
let ctx = null;
export const sound = { on: true };
/** 音效和背景音乐共用一个声音环境。 */
export function context() {
  try {
    if (!ctx) {
      // 苹果手机上：不打断正在放的歌，也听静音键的
      try { if (navigator.audioSession) navigator.audioSession.type = 'ambient'; } catch { /* 老一点的系统没有 */ }
      ctx = new (window.AudioContext || window.webkitAudioContext)();
    }
    if (ctx.state !== 'running') ctx.resume()?.catch?.(() => {});
    return ctx;
  } catch { return null; }
}
const ac = () => (sound.on ? context() : null);
let noise = null;
function hiss(at, len, freq, gain) {
  const a = ac();
  if (!a) return;
  if (!noise) {
    noise = a.createBuffer(1, a.sampleRate, a.sampleRate);
    const d = noise.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }
  const src = a.createBufferSource();
  src.buffer = noise;
  const f = a.createBiquadFilter();
  f.type = 'bandpass';
  f.frequency.value = freq;
  f.Q.value = 0.8;
  const g = a.createGain();
  const t = a.currentTime + at;
  g.gain.setValueAtTime(0, t);
  g.gain.linearRampToValueAtTime(gain, t + 0.004);
  g.gain.exponentialRampToValueAtTime(0.0001, t + len);
  src.connect(f).connect(g).connect(a.destination);
  src.start(t, Math.random() * 0.5, len + 0.02);
}
function tone(at, freq, len, gain, type = 'triangle') {
  const a = ac();
  if (!a) return;
  const o = a.createOscillator();
  const g = a.createGain();
  const t = a.currentTime + at;
  o.type = type;
  o.frequency.value = freq;
  g.gain.setValueAtTime(0, t);
  g.gain.linearRampToValueAtTime(gain, t + (len < 0.05 ? 0.001 : 0.01));
  g.gain.exponentialRampToValueAtTime(0.0001, t + len);
  o.connect(g).connect(a.destination);
  o.start(t);
  o.stop(t + len + 0.02);
}
/** 牌拍在桌上：硬塑料的几个高音很快就没了，底下跟着桌面闷的一声。每一下高低都差一点。 */
function clack(at, gain) {
  const p = 0.92 + Math.random() * 0.16;
  hiss(at, 0.012, 5200 * p, 0.9 * gain);
  hiss(at, 0.03, 2500 * p, 0.8 * gain);
  tone(at, 2150 * p, 0.032, 0.11 * gain, 'sine');
  tone(at, 3480 * p, 0.022, 0.07 * gain, 'sine');
  tone(at, 5230 * p, 0.014, 0.04 * gain, 'sine');
  tone(at + 0.002, 175 * p, 0.075, 0.16 * gain, 'sine');
}
export const play = {
  deal: () => hiss(0, 0.05, 3400, 0.12),
  card: () => { hiss(0, 0.07, 2200, 0.4); hiss(0.012, 0.05, 500, 0.35); },
  pick: () => hiss(0, 0.03, 4200, 0.08),
  wash: () => { for (let i = 0; i < 9; i++) hiss(i * 0.06, 0.09, 1500 + (i % 3) * 700, 0.12); },
  sweep: () => hiss(0, 0.16, 1800, 0.12),
  bomb: () => { hiss(0, 0.5, 160, 1.1); tone(0, 70, 0.45, 0.4, 'sine'); },
  tile: () => clack(0, 1),
  draw: () => clack(0, 0.22),
  stack: () => { for (let i = 0; i < 5; i++) clack(i * 0.055, 0.35); },
  clatter: () => { for (let i = 0; i < 22; i++) clack(i * 0.03 + Math.random() * 0.02, 0.12 + Math.random() * 0.3); },
  call: () => { clack(0, 1.1); clack(0.06, 0.6); clack(0.1, 0.4); },
  hu: () => { for (let i = 0; i < 9; i++) clack(i * 0.028, 0.75 - i * 0.05); [392, 523, 784].forEach((f, i) => tone(0.2 + i * 0.07, f, 0.4, 0.08)); },
  rest: () => [523, 392].forEach((f, i) => tone(i * 0.32, f, 1.4, 0.09, 'sine')),
  turn: () => tone(0, 660, 0.14, 0.05),
  win: () => [523, 659, 784, 1047].forEach((f, i) => tone(i * 0.12, f, 0.4, 0.09)),
  lose: () => [440, 370, 311].forEach((f, i) => tone(i * 0.16, f, 0.4, 0.07))
};
