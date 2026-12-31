// 声音都是现场合成的，不用下载音频文件。
let ctx = null;
export const sound = { on: true };
function ac() {
  if (!sound.on) return null;
  try {
    ctx ||= new (window.AudioContext || window.webkitAudioContext)();
    if (ctx.state === 'suspended') ctx.resume();
    return ctx;
  } catch { return null; }
}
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
  g.gain.linearRampToValueAtTime(gain, t + 0.01);
  g.gain.exponentialRampToValueAtTime(0.0001, t + len);
  o.connect(g).connect(a.destination);
  o.start(t);
  o.stop(t + len + 0.02);
}
export const play = {
  deal: () => hiss(0, 0.05, 3400, 0.12),
  card: () => { hiss(0, 0.07, 2200, 0.4); hiss(0.012, 0.05, 500, 0.35); },
  pick: () => hiss(0, 0.03, 4200, 0.08),
  wash: () => { for (let i = 0; i < 9; i++) hiss(i * 0.06, 0.09, 1500 + (i % 3) * 700, 0.12); },
  sweep: () => hiss(0, 0.16, 1800, 0.12),
  bomb: () => { hiss(0, 0.5, 160, 1.1); tone(0, 70, 0.45, 0.4, 'sine'); },
  turn: () => tone(0, 660, 0.14, 0.05),
  win: () => [523, 659, 784, 1047].forEach((f, i) => tone(i * 0.12, f, 0.4, 0.09)),
  lose: () => [440, 370, 311].forEach((f, i) => tone(i * 0.16, f, 0.4, 0.07))
};
