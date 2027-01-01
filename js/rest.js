// 歇一歇：连着玩半小时就提醒起来动动、喝口水。
// Pace 只管算时间，不碰网页，测试直接跑；下面是弹窗。
const MIN = 60000;
export const EVERY = 30 * MIN;
export const GAP = 5 * MIN; // 停手五分钟就算歇过了
export const LATE = 5 * MIN; // 到点了先等这一局打完，最多再等五分钟

export class Pace {
  constructor(old, now) {
    const ok = old && [old.run, old.due, old.last].every(Number.isFinite) && old.run >= 0 && old.due > 0 && old.due <= old.run + EVERY && now >= old.last && now - old.last < GAP;
    this.run = ok ? old.run : 0; // 连着玩了多久
    this.due = ok ? old.due : EVERY; // 玩到多久该提醒
    this.last = now;
    this.away = 0;
  }
  /** 每隔几秒报一次：在不在牌桌上、上次动手是什么时候。 */
  tick(now, playing, touched) {
    const dt = Math.max(0, now - this.last);
    this.last = now;
    if (dt >= GAP || now - touched >= GAP) return this.rested(); // 电脑睡过一觉，或者人早走开了
    if (playing) { this.run += Math.min(dt, MIN); this.away = 0; } else {
      this.away += dt;
      if (this.away >= GAP) this.rested();
    }
  }
  get now() { return this.run >= this.due; }
  get late() { return this.run >= this.due + LATE; }
  later() { this.due = this.run + EVERY; }
  rested() { this.run = 0; this.due = EVERY; this.away = 0; }
}

export const MOVES = [
  ['站起来，在屋里走几步', 30],
  ['喝几口水', 20],
  ['两个肩膀往后转十圈', 20],
  ['脖子慢慢往左、往右各转一下', 20],
  ['看看窗外远处，让眼睛歇一歇', 30]
];
export const TOTAL = MOVES.reduce((n, m) => n + m[1], 0);
/** 歇到第几秒该做哪一样 */
export const moveAt = (sec) => { let i = 0; while (i < MOVES.length - 1 && sec >= MOVES[i][1]) sec -= MOVES[i++][1]; return i; };
/** 连着玩了多久，取五分钟的整数，说着顺口 */
export const howLong = (ms) => { const m = Math.max(30, Math.floor(ms / MIN / 5) * 5); const h = Math.floor(m / 60); return h ? `${h} 小时${m % 60 ? ` ${m % 60} 分钟` : ''}` : `${m} 分钟`; };

const CUP = '<svg class="cup" viewBox="0 0 96 96" aria-hidden="true"><path class="steam" d="M36 30c-5-6 5-9 0-16M50 30c-5-6 5-9 0-16"/><path d="M20 40h48v18a22 22 0 0 1-22 22h-4a22 22 0 0 1-22-22z"/><path d="M68 46h6a9 9 0 0 1 0 18h-8M16 88h56"/></svg>';
const KEY = 'four-player-cards-rest';

/** ui：{ el, act, playing(), friends(), hand(on), chime() } */
export function setup(ui) {
  const { el, act } = ui;
  const box = document.getElementById('rest');
  const body = document.getElementById('restbody');
  const read = () => { try { return JSON.parse(localStorage.getItem(KEY)); } catch { return null; } };
  const pace = new Pace(read(), Date.now());
  let on = true;
  let touched = Date.now();
  let clock = 0;
  let opened = 0;
  let lent = false; // 歇着的时候手里的牌交给电脑了
  for (const e of ['pointerdown', 'keydown']) addEventListener(e, () => { touched = Date.now(); }, { capture: true, passive: true });

  const line = (...b) => { const r = el('div', 'acts'); r.append(...b.filter(Boolean)); return r; };
  function ask() {
    if (box.open) return;
    const long = pace.run >= 2 * EVERY;
    body.replaceChildren(el('div', '', CUP), el('h2', '', long ? '真该歇歇了' : '歇一歇'), el('p', '', `你已经连着玩了 ${howLong(pace.run)}。`), el('p', '', '起来走两步，喝口水，看看远处。牌桌在这儿等你。'),
      line(act('再玩一会儿', () => box.close()), act('起来动一动', move, true)));
    ui.chime();
    opened = Date.now();
    box.showModal();
    body.querySelector('.main').focus();
  }
  function move() {
    const t0 = Date.now();
    const left = el('b', 'left');
    const list = el('ol');
    list.append(...MOVES.map(([t]) => el('li', '', t)));
    const back = act('不歇了，接着打', () => box.close());
    const lend = ui.friends() && act('让电脑先替我打', () => { lent = true; ui.hand(true); lend.remove(); });
    body.replaceChildren(el('div', '', CUP), left, list, line(lend, back));
    back.focus();
    const show = () => {
      const sec = Math.floor((Date.now() - t0) / 1000);
      const rest = Math.max(0, TOTAL - sec);
      left.textContent = `${Math.floor(rest / 60)}:${String(rest % 60).padStart(2, '0')}`;
      const at = rest ? moveAt(sec) : MOVES.length;
      [...list.children].forEach((li, i) => { li.className = i < at ? 'did' : i === at ? 'now' : ''; if (i === at) li.setAttribute('aria-current', 'step'); else li.removeAttribute('aria-current'); });
      if (rest) return;
      clearInterval(clock);
      pace.rested();
      left.textContent = '歇好了';
      back.textContent = '接着打';
      back.classList.add('main');
      ui.chime();
    };
    clearInterval(clock);
    clock = setInterval(show, 500);
    show();
  }
  box.addEventListener('close', () => {
    clearInterval(clock);
    touched = Date.now();
    if (touched - opened >= GAP) pace.rested(); // 弹窗摆着人走开了，也是歇
    if (pace.now) pace.later(); // 没歇够就再过半小时提醒，已经玩了多久接着算
    keep();
    if (lent) { lent = false; ui.hand(false); }
  });
  const keep = () => { try { localStorage.setItem(KEY, JSON.stringify({ run: pace.run, due: pace.due, last: pace.last })); } catch { /* 存不了就只记这一次 */ } };
  const tick = () => {
    if (box.open) { pace.last = Date.now(); return; }
    pace.tick(Date.now(), !document.hidden && ui.playing(), touched);
    keep();
    if (on && pace.late && !document.hidden) ask();
  };
  setInterval(tick, 5000);
  return {
    /** 关了又打开，从打开的时候重新数半小时 */
    set(v) { if (v && !on && pace.now) pace.later(); on = v; },
    /** 两局之间的空当：到点了就在这时候提醒 */
    gap() { tick(); if (on && pace.now && !document.hidden) ask(); }
  };
}
