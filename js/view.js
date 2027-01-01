// 画面：只按收到的 view 摆牌、显示文字、收集玩家的操作。单机、房主、客人用的都是这一份。

import { chance, cardName, SUIT_NAME } from './cards.js';
import { makeRules, resolve, playLabel } from './climb.js';
import { rule, sameKind } from './judge.js';
import { Trump, checkFollow, split, leadName } from './shengji.js';
import { paintFace, mini, suitIcon } from './art.js';
import { play as sfx } from './sound.js';
import { GAMES } from './texts.js';
import * as mj from './mj-view.js';
import { tr, lang } from './i18n.js';

const $ = (id) => document.getElementById(id);
export const SEAT = ['你', '下家', '对家', '上家'];
const WIND = ['南', '东', '北', '西'];
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export const esc = (t) => String(t).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
export const el = (tag, cls, html) => {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (html !== undefined) e.innerHTML = html;
  return e;
};
export const minis = (cards, w, step) => {
  const box = el('div', 'minis');
  box.style.setProperty('--tail', w - step + 'px');
  for (const c of cards) {
    const m = mini(c, w);
    m.style.marginRight = step - w + 'px';
    box.append(m);
  }
  return box;
};
export const known = ([id, r, s]) => ({ id, r, s });
const open = (x) => (Array.isArray(x) ? known(x) : { id: x });

let V = null;
let G = null;
let hooks = {};
let hand = [];
let sel = new Set();
let pick = null;
let shownAsk = 0;
let shownOffers = '';
let shownFx = 0;
let shownToast = 0;
let cutAt = null;
let sortAt = 0;
let T = null;
let R = null;
const els = new Map();
const spot = new Map();
let washSeen = -1;

export const setup = (h) => { hooks = h; mj.setup({ ...h, title: (id) => GAMES[id].title }); };
let pics = [];
let picsAt = 0;
/** 四个座位的头像（按真实座位号），没有就空着。 */
export function setPics(list) { pics = list; picsAt++; if (V) layout(); }
export const current = () => V;
/** 换了语言：按钮和文字重出一遍。 */
export function refresh() { if (!V) return; shownAsk = 0; shownOffers = ''; mj.again(); render(V); }
export const getPics = () => pics;

/** 把 @座位 和 #花色 换成这个玩家看到的说法。 */
export function rich(t, me = V?.me ?? 0, names = V?.names) {
  return tr(String(t ?? '')).split(/( ?@[0-3] ?|#[shcd])/).map((p) => {
    const at = /^ ?@([0-3]) ?$/.exec(p);
    if (at) {
      const r = (Number(at[1]) - me + 4) % 4;
      const name = r && names?.[r] ? esc(names[r]) : tr(SEAT[r]);
      return lang() === 'en' || /^[\x20-\x7e]+$/.test(name) ? p.replace(/@[0-3]/, () => name) : name;
    }
    if (/^#[shcd]$/.test(p)) return suitIcon(p[1]);
    return esc(p);
  }).join('');
}
let toastTimer = 0;
export function toast(t) {
  // 弹窗盖在整页最上面，提示要放进弹窗里才看得见
  ($('dlg').open ? $('dlg') : document.body).append($('toast'));
  $('toast').innerHTML = rich(t);
  $('toast').classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => $('toast').classList.remove('show'), 1900);
}

export function reset() {
  V = null;
  pick = null;
  sel.clear();
  els.clear();
  spot.clear();
  hand = [];
  shownAsk = 0;
  shownOffers = '';
  washSeen = -1;
  shownFx = Infinity;
  shownToast = Infinity;
  cutAt = null;
  $('cards').replaceChildren();
  $('bar').replaceChildren();
  $('cutbar').hidden = true;
  $('table').style.removeProperty('--t');
  $('table').classList.remove('mjs', 'mj');
  for (const id of ['info', 'note', 'score', 'seats', 'says']) { $(id).replaceChildren(); delete $(id).dataset.h; }
  mj.reset();
}

// ---------- 收到新画面 ----------
export function render(v) {
  const fresh = !V || V.hid !== v.hid;
  V = v;
  if (fresh) {
    els.clear();
    spot.clear();
    $('cards').replaceChildren();
    sel.clear();
    washSeen = -1;
    sortAt = 0;
  }
  if (shownFx === Infinity) { shownFx = v.fx?.[0] || 0; shownToast = v.toast?.[0] || 0; }
  if (v.fx && v.fx[0] > shownFx) { shownFx = v.fx[0]; sfx[v.fx[1]]?.(); }
  if (v.toast && v.toast[0] > shownToast) { shownToast = v.toast[0]; toast(v.toast[1]); }
  $('table').classList.toggle('mj', v.kind === 'mj');
  if (v.kind === 'mj') return mj.render(v, fresh);
  if (GAMES[v.game].kind === 'sj') { T = new Trump(v.level, v.trump?.suit ?? null); R = null; }
  else { R = makeRules2(v.game, v.level); T = null; }
  hand = sorted(v.hands[0].map(known));

  const n = v.ask?.n || 0;
  if (n !== shownAsk) {
    shownAsk = n;
    pick = null;
    sel.clear();
    cutAt = null;
    $('cutbar').hidden = true;
    shownOffers = '';
    $('bar').replaceChildren();
    if (v.ask) present(v.ask);
  }
  if (!v.ask) {
    const key = JSON.stringify(v.offers);
    if (key !== shownOffers) {
      shownOffers = key;
      buttons(v.offers.map((o) => ['亮 ' + o.label, () => hooks.declare(o.suit)]));
    }
  }
  layout();
}
let rulesCache = null;
function makeRules2(id, level) {
  if (!rulesCache || rulesCache.id !== id || rulesCache.level !== level) rulesCache = makeRules(id, level);
  return rulesCache;
}
const place4 = 'jshcd';
function sorted(cards) {
  if (T) return T.sort(cards);
  const n = {};
  cards.forEach((c) => (n[c.r] = (n[c.r] || 0) + 1));
  const rank = (a, b) => R.ord(b.r) - R.ord(a.r) || place4.indexOf(a.s) - place4.indexOf(b.s);
  const by = [rank, (a, b) => n[b.r] - n[a.r] || rank(a, b), (a, b) => place4.indexOf(a.s) - place4.indexOf(b.s) || rank(a, b)][sortAt];
  return cards.slice().sort(by);
}
const special = (c) => V.game === 'guandan' && c.s === 'h' && c.r === V.level;

// ---------- 摆牌 ----------
function cardEl(c) {
  let e = els.get(c.id);
  if (!e) {
    const b = el('button', 'card');
    b.type = 'button';
    b.dataset.id = c.id;
    b.tabIndex = -1;
    const turn = el('span', 'turn');
    const face = el('span', 'face');
    turn.append(face, el('span', 'back'));
    b.append(turn);
    e = { b, face, css: '', cls: '', seen: '' };
    els.set(c.id, e);
    $('cards').append(b);
  }
  if (c.r && e.seen !== c.s + c.r) { e.seen = c.s + c.r; e.name = cardName(c); paintFace(e.face, c); }
  return e;
}
function put(c, x, y, rot, k, z, cls, alpha = 1) {
  const e = cardEl(c);
  const move = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px) rotate(${rot.toFixed(1)}deg) scale(${k.toFixed(3)})`;
  const css = move + z + '|' + alpha;
  if (css !== e.css) {
    e.css = css;
    e.b.style.transform = move;
    e.b.style.zIndex = z;
    e.b.style.opacity = alpha;
  }
  if (cls !== e.cls) {
    e.cls = cls;
    e.b.className = 'card ' + cls;
    const mine = cls.includes('mine');
    e.b.tabIndex = mine ? 0 : -1;
    e.b.setAttribute('aria-label', tr(cls.includes('up') && e.name ? e.name : '牌背'));
    if (mine) e.b.setAttribute('aria-pressed', cls.includes(' on'));
    else e.b.removeAttribute('aria-pressed');
  }
}
function geometry() {
  const W = innerWidth;
  const H = innerHeight;
  const small = W < 900 || H < 700; // 和 style.css 里的小屏条件一致
  const tall = W < H * 0.85;
  const n = hand.length;
  const cw = tall ? clamp(W * 0.19, 58, 104) : small ? clamp(Math.min(H * 0.225, W * 0.1), 66, 110) : clamp(Math.min(H * 0.185, W * 0.085), 58, 104);
  const avail = W - (small ? 20 : 220);
  let rows = 1;
  if (n > 1 && (avail - cw) / (n - 1) < (tall ? 22 : 19)) rows = 2;
  const per = Math.max(1, Math.ceil(n / rows));
  const step = per > 1 ? Math.min(cw * 0.5, (avail - cw) / (per - 1)) : 0;
  const ch = cw * 1.4;
  const base = H - (tall ? 14 : small ? -ch * 0.14 : 54);
  const rowGap = ch * 0.52;
  const handTop = base - ch - (rows - 1) * rowGap;
  const barY = handTop - (small ? 27 : 32) - cw * 0.22;
  const top = tall ? 156 : small ? 40 : 184;
  const bottom = barY - (small ? 26 : 32);
  const pw = Math.min(cw * 0.82, ((bottom - top) * (small && !tall ? 0.5 : 0.46)) / 1.4);
  return { W, H, small, tall, cw, ch, rows, per, step, rowGap, handTop, barY, top, bottom, mid: (top + bottom) / 2, pw, ph: pw * 1.4 };
}
function playSpots() {
  const { W, small, tall, top, bottom, mid, ph } = G;
  const edge = small ? 26 : 176;
  const side = W / 2 - edge - (tall ? 6 : small ? 56 : 96);
  return [
    { x: W / 2, y: bottom - ph / 2, max: small ? W * 0.62 : W * 0.5, dir: 0 },
    { x: W - edge, y: mid, max: side, dir: -1 },
    { x: W / 2, y: top + ph / 2, max: small ? W * 0.5 : W * 0.4, dir: 0 },
    { x: edge, y: mid, max: side, dir: 1 }
  ];
}
function layout() {
  if (!V) return;
  if (V.kind === 'mj') return mj.layout();
  G = geometry();
  const { W, H, small, tall } = G;
  if (V.pose?.kind === 'wash') poseWash();
  else if (V.pose?.kind === 'cut') poseCut();
  else {
    $('table').style.removeProperty('--t');
    poseTable();
  }
  $('bar').style.top = G.barY + 'px';
  $('cutbar').style.top = G.barY - (small ? 50 : 62) + 'px';
  const note = $('note');
  note.style.left = W / 2 + 'px';
  if (V.pose) note.style.top = (tall ? G.barY - (V.pose.kind === 'cut' ? 106 : 48) : small ? 24 : 96) + 'px';
  else if (V.showBottom && V.bottom.length) note.style.top = G.mid + G.ph / 2 + (small ? 18 : 30) + 'px'; // 底牌翻在正中间，字放到牌下面
  else if (small && !$('bar').children.length && V.plays?.some((x) => x.length)) note.style.top = G.barY + 'px'; // 手机上中间摆满了牌，话放到按钮那一行
  else note.style.top = (small && !tall ? G.mid + 2 : G.mid) + 'px';
  const text = rich(V.ask?.note || V.note);
  if (note.dataset.h !== text) { note.dataset.h = text; note.innerHTML = text; }
  hud();
}
const center = () => ({ x: G.W / 2, y: G.H * (G.small && !G.tall ? 0.36 : 0.45) });
function poseWash() {
  const { W, H, small, tall } = G;
  const c = center();
  const k = small ? 0.46 : 0.78;
  const { n, by } = V.pose;
  if (n !== washSeen) {
    const mineOnly = by === V.me && washSeen >= 0;
    $('table').style.setProperty('--t', '0.6s');
    V.deck.forEach((id, i) => {
      if (n === 0) spot.set(id, { x: c.x + i * 0.1, y: c.y - i * 0.3, rot: 0 });
      else if (!mineOnly || !spot.has(id)) {
        const a = chance() * Math.PI * 2;
        const r = Math.sqrt(chance());
        spot.set(id, { x: c.x + Math.cos(a) * r * W * (small ? 0.4 : 0.31), y: c.y + Math.sin(a) * r * H * (tall ? 0.27 : 0.2), rot: chance() * 360 });
      }
    });
    washSeen = n;
  }
  V.deck.forEach((id, i) => { const p = spot.get(id); put({ id }, p.x, p.y, p.rot, k, 10 + i, 'loose'); });
}
function poseCut() {
  const { small } = G;
  const c = center();
  const n = V.deck.length;
  const at = cutAt ?? V.pose.at;
  const gap = small ? 54 : 100;
  $('table').style.setProperty('--t', cutAt === null ? '0.45s' : '0.1s');
  V.deck.forEach((id, i) => {
    const upper = i < at;
    const h = upper ? at - i : n - i;
    put({ id }, c.x + (upper ? gap : -gap), c.y + (small ? 16 : 30) - h * (small ? 0.35 : 0.8), upper ? 1.5 : -1, small ? 0.46 : 0.78, 10 + n - i, 'pile');
  });
}
function poseTable() {
  const { W, H, small, tall, cw, ch, pw, ph } = G;
  hand.forEach((c, i) => {
    const row = Math.floor(i / G.per);
    const size = Math.min(G.per, hand.length - row * G.per);
    const m = (i % G.per) - (size - 1) / 2;
    const on = sel.has(c.id);
    const y = G.handTop + ch / 2 + row * G.rowGap + (small ? 0 : m * m * 0.2) - (on ? cw * 0.22 : 0);
    put(c, W / 2 + m * G.step, y, small ? 0 : m * 0.55, cw / 100, 600 + i, 'up mine' + (on ? ' on' : '') + (pick?.dim?.(c) ? ' dim' : '') + (special(c) ? ' special' : ''));
  });
  const bw = small ? 34 : clamp(cw * 0.56, 44, 58);
  // 两边的牌背在底牌、分牌下面和“你”的名牌上面之间摆开
  const from = small ? G.top : 272;
  const to = small ? G.bottom : G.barY - 30;
  const side = small ? G.mid : (from + to) / 2;
  const room = small ? (to - from) * 0.75 : to - from - bw;
  const spots = { 1: [small ? W - 3 : W - 102, side], 2: [W / 2, tall ? 84 : small ? 6 : 78], 3: [small ? 3 : 102, side] };
  for (const s of [1, 2, 3]) {
    const h = V.hands[s].map(open);
    const [cx, cy] = spots[s];
    if (V.open) {
      if (T) h.splice(0, h.length, ...T.sort(h));
      else h.sort((a, b) => R.ord(b.r) - R.ord(a.r));
      const k = small ? 40 : 62;
      const g = Math.min(k * 0.4, (s === 2 ? W * (small ? 0.4 : 0.5) : W * 0.36) / Math.max(1, h.length));
      const span = (h.length - 1) * g;
      const edge = (small ? 10 : 70) + k / 2;
      h.forEach((c, i) => put(c, s === 2 ? cx - span / 2 + i * g : s === 3 ? edge + i * g : W - edge - span + i * g, s === 2 ? (tall ? 172 : small ? 66 : 90) : cy, 0, k / 100, 200 + i, 'up'));
      continue;
    }
    h.forEach((c, i) => {
      const m = i - (h.length - 1) / 2;
      const gap = s === 2 ? Math.min(13, (W * (small ? 0.3 : 0.4)) / h.length) : Math.min(11, room / h.length);
      const bend = small ? 0 : m * m * 0.12;
      const lean = small ? 0 : m * 0.9;
      if (s === 2) put(c, cx - m * gap, cy - bend, 180 + lean, bw / 100, 100 + i, '');
      else if (s === 3) put(c, cx - bend, cy + m * gap, 90 + lean, bw / 100, 100 + i, '');
      else put(c, cx + bend, cy - m * gap, -90 + lean, bw / 100, 100 + i, '');
    });
  }
  const ps = playSpots();
  const layers = [...V.z].sort((a, b) => a - b);
  V.plays.forEach((list, s) => {
    const { x, y, max, dir } = ps[s];
    const g = list.length > 1 ? Math.min(pw * 0.42, (max - pw) / (list.length - 1)) : 0;
    const span = (list.length - 1) * g;
    const x0 = dir === 0 ? x - span / 2 : dir > 0 ? x + pw / 2 : x - pw / 2 - span;
    list.map(known).forEach((c, i) => put(c, x0 + i * g, y + ((c.id * 7) % 5) - 2, ((c.id * 13) % 7) - 3, pw / 100, 300 + layers.indexOf(V.z[s]) * 40 + i, 'up' + (special(c) ? ' special' : '')));
  });
  const n = V.deck.length;
  V.deck.forEach((id, i) => put({ id }, W / 2 + (n - i) * 0.12, G.mid - (n - i) * 0.3, 0, (small ? 48 : 74) / 100, 90 + n - i, 'pile'));
  V.bottom.map(open).forEach((c, i, all) => {
    if (V.showBottom) put(c, W / 2 + (i - (all.length - 1) / 2) * pw * 0.62, G.mid, 0, pw / 100, 400 + i, 'up');
    else put(c, small ? 30 + i * 2 : 118 + i * 3, tall ? 128 : 236, 4, (small ? 22 : 40) / 100, 80 + i, 'pile', small && !tall ? 0 : 1);
  });
  for (const [id, s] of V.gone) {
    const to = [[W / 2, H + 120], [W + 90, G.mid], [W / 2, -110], [-90, G.mid]][s];
    put({ id }, to[0], to[1], 30 * s, pw / 130, 50, '', 0);
  }
}

function hud() {
  const { W, small, tall, mid, ph, barY, top } = G;
  const box = $('seats');
  if (box.children.length !== 4) box.replaceChildren(...[0, 1, 2, 3].map(() => el('div', 'seat')));
  const says = $('says');
  if (says.children.length !== 8) says.replaceChildren(...[0, 1, 2, 3].map(() => el('div', 'say')), ...[0, 1, 2, 3].map(() => el('div', 'kind')));
  const ps = playSpots();
  [0, 1, 2, 3].forEach((s) => {
    const d = box.children[s];
    const n = V.hands[s].length;
    const name = s && V.names?.[s] ? esc(V.names[s]) : tr(SEAT[s]);
    const bits = [esc(tr(V.notes[s])), V.tags?.[s] ? esc(tr(V.tags[s])) : '', s && n && !V.pose ? tr(n + ' 张') : ''].filter(Boolean).join(lang() === 'en' ? ', ' : '，');
    const html = `<em>${tr(WIND[s])}</em><strong>${name}</strong>${bits ? `<span>${bits}</span>` : ''}`;
    const key = html + picsAt;
    if (d.dataset.h !== key) {
      d.dataset.h = key;
      d.innerHTML = html;
      const pic = pics[(V.me + s) % 4];
      if (pic) { d.firstChild.className = 'pic'; d.firstChild.textContent = ''; d.firstChild.style.backgroundImage = `url("${pic}")`; }
    }
    d.classList.toggle('now', V.now === s);
    d.classList.toggle('foe', V.foes[s]);
    d.hidden = !!V.pose;
    const st = d.style;
    st.left = st.right = st.top = '';
    if (s === 0) { st.left = (small ? 10 : 84) + 'px'; st.top = (tall ? barY - 66 : barY - (small ? 14 : 19)) + 'px'; }
    if (s === 2) { st.left = W / 2 + 'px'; st.top = (small ? (tall ? 118 : 8) : top - 46) + 'px'; st.transform = 'translateX(-50%)'; }
    if (s === 1 || s === 3) {
      st[s === 3 ? 'left' : 'right'] = (small ? 10 : 160) + 'px';
      st.top = Math.max(mid - ph / 2 - (small ? 36 : 56), small && !tall ? 78 : 0) + 'px';
    }
    const q = says.children[s];
    const t = rich(V.says[s]);
    if (q.dataset.h !== t) { q.dataset.h = t; q.innerHTML = t; }
    q.style.left = ps[s].x + ps[s].dir * (small ? 50 : 90) + 'px';
    q.style.top = ps[s].y + (small && !tall && s % 2 ? 14 : 0) + 'px';
    // 每一手牌下面写清楚是什么牌型
    const w = says.children[s + 4];
    const label = V.plays[s].length && !V.pose ? rich(V.kinds?.[s] || '') : '';
    if (w.dataset.h !== label) { w.dataset.h = label; w.innerHTML = label; }
    w.hidden = !label;
    const mine = ps[s].dir;
    w.style.left = ps[s].x + 'px';
    w.style.top = ps[s].y + ph / 2 + (small ? 1 : 4) + 'px';
    w.style.transform = mine === 0 ? 'translate(-50%, -50%)' : mine > 0 ? 'translate(0, -50%)' : 'translate(-100%, -50%)';
  });
  const info = `<b class="t">${tr(GAMES[V.game].title)}</b>` + V.info.map(([k, v]) => `<div><i>${rich(k)}</i><strong>${rich(v)}</strong></div>`).join('');
  if ($('info').dataset.h !== info) { $('info').dataset.h = info; $('info').innerHTML = info; }
  const key = JSON.stringify([V.score, V.strip]);
  if ($('score').dataset.h !== key) {
    $('score').dataset.h = key;
    $('score').innerHTML = V.score ? `${rich(V.score[0])}${V.score[1] ? `<b>${rich(V.score[1])}</b>` : ''}` : '';
    if (V.strip.length) $('score').append(minis(V.strip.slice(0, 14).map(known), 40, Math.min(26, 250 / V.strip.length)));
  }
}
addEventListener('resize', layout);

// ---------- 按钮和选牌 ----------
function buttons(list) {
  const bs = list.map(([label, fn, main]) => {
    const b = el('button', 'btn' + (main ? ' main' : ''), rich(label));
    b.onclick = fn;
    return b;
  });
  $('bar').replaceChildren(...bs);
  return bs;
}
function present(a) {
  const done = (v) => {
    pick = null;
    sel.clear();
    $('bar').replaceChildren();
    $('cutbar').hidden = true;
    const n = a.n;
    if (V?.ask?.n === n) V = { ...V, ask: null };
    layout();
    hooks.answer(n, v);
  };
  if (a.type === 'result') return;
  if (a.type === 'choice') {
    buttons(a.options.map(([label, value, main]) => [label, () => done(value), main]));
    return;
  }
  if (a.type === 'cut') {
    const bar = $('cutat');
    bar.min = 5;
    bar.max = V.deck.length - 5;
    bar.value = a.at;
    let at = a.at;
    $('cutnum').textContent = tr(at + ' 张');
    bar.oninput = () => { at = cutAt = Number(bar.value); $('cutnum').textContent = tr(at + ' 张'); layout(); };
    $('cutbar').hidden = false;
    buttons([['切好了，发牌', () => done(at), true]]);
    return;
  }

  // 出牌、扣底、还贡
  let check;
  let verb = '出牌';
  const rows = [];
  if (a.mode === 'climb') {
    const prev = a.prev && { ...a.prev, cards: { length: a.prev.n } };
    check = (cs) => {
      const r = resolve(R, cs, prev);
      if (r && !sameKind(r, rule(V.game, R.level, cs, a.prev?.ref || null, r))) return { ok: false, why: '这手牌两套规则说法不一样，换一手出' };
      if (r) return { ok: true, name: '出 ' + playLabel(R, r) };
      return { ok: false, why: resolve(R, cs, null) ? '压不住桌上的牌' : '这几张不成牌型' };
    };
    if (prev) rows.push([a.hints.length ? '不要' : '要不起', () => done(null)]);
  } else if (a.mode === 'lead') {
    if (a.all) hand.forEach((c) => sel.add(c.id)); // 剩下的主牌先替他全选上
    check = (cs) => {
      if (cs.some((c) => T.suitOf(c) !== T.suitOf(cs[0]))) return { ok: false, why: '领出要出同一门的牌' };
      const units = split(T, cs);
      if (a.all && units.length > 1) return { ok: true, name: `一起出 ${cs.length} 张` };
      // 不相连的几手一起出是甩牌，先说清楚，再点一次才真的出
      return { ok: true, name: (units.length > 1 && sure ? '确定' : units.length > 1 ? '' : '出 ') + leadName(T, units), ask: units.length > 1 };
    };
  } else if (a.mode === 'follow') {
    const cards = a.lead.map(known);
    const lead = { cards, suit: T.suitOf(cards[0]), units: split(T, cards) };
    check = (cs) => checkFollow(T, hand, lead, cs);
    const own = hand.filter((c) => T.suitOf(c) === lead.suit);
    if (hand.length === cards.length) hand.forEach((c) => sel.add(c.id));
    else if (own.length && own.length <= cards.length) own.forEach((c) => sel.add(c.id));
    if (own.length >= cards.length) pick = { dim: (c) => T.suitOf(c) !== lead.suit };
  } else if (a.mode === 'bury') {
    verb = '扣底';
    check = (cs) => ({ ok: cs.length === a.count, name: `扣底 ${cs.length} / ${a.count}`, why: `要扣 ${a.count} 张，现在选了 ${cs.length} 张` });
  } else {
    verb = '还这张';
    const ok = new Set(a.ok);
    pick = { one: true, dim: (c) => !ok.has(c.id) };
    check = (cs) => ({ ok: cs.length === 1 && ok.has(cs[0].id), why: '选一张 10 以下的牌' });
  }
  let sure = false;
  const chosen = () => hand.filter((c) => sel.has(c.id));
  let at = 0;
  if (a.hints.length) rows.push(['提示', () => { sel = new Set(a.hints[at++ % a.hints.length]); sfx.pick(); layout(); pick.changed(); }]);
  if (R) rows.push(['理牌', () => { sortAt = (sortAt + 1) % 3; hand = sorted(hand); layout(); }]);
  rows.push([verb, () => {
    const cards = chosen();
    if (!cards.length) return toast('先选牌');
    const r = check(cards);
    if (!r.ok) return toast(r.why || '这几张不能一起出');
    if (r.ask && !sure) {
      sure = true;
      main.textContent = tr(check(cards).name);
      return toast('这几手不相连，算甩牌：每一手都没人压得住才行，不然只出最小的一手。要甩就再点一次');
    }
    done(cards.map((c) => c.id));
  }, true]);
  const main = buttons(rows).pop();
  pick = {
    ...pick,
    changed() {
      sure = false;
      const cards = chosen();
      const r = cards.length ? check(cards) : {};
      main.disabled = !cards.length;
      main.textContent = tr(r.name || (cards.length && verb === '出牌' ? '出 ' + cards.length + ' 张' : verb));
    }
  };
  pick.changed();
  sfx.turn();
}

let sweep = null;
function toggle(id, on) {
  if (!pick) return;
  const c = hand.find((x) => x.id === id);
  if (!c || pick.dim?.(c)) return;
  if (on === undefined) on = !sel.has(id);
  if (on === sel.has(id)) return;
  if (on && pick.one) sel.clear();
  if (on) sel.add(id);
  else sel.delete(id);
  sfx.pick();
  layout();
  pick.changed();
}
let hold = null;
$('cards').addEventListener('pointerdown', (e) => {
  if (e.button) return;
  if (V?.kind === 'mj') return;
  if (V?.pose?.kind === 'wash' && e.target.closest('.card.loose')) {
    hold = { x: e.clientX, y: e.clientY, moved: false };
    return;
  }
  const b = e.target.closest('.card.mine');
  if (!b || !pick) return;
  e.preventDefault();
  const id = Number(b.dataset.id);
  sweep = { on: !sel.has(id) };
  toggle(id, sweep.on);
});
addEventListener('pointermove', (e) => {
  if (sweep) {
    const b = document.elementFromPoint(e.clientX, e.clientY)?.closest?.('.card.mine');
    if (b) toggle(Number(b.dataset.id), sweep.on);
  }
  if (!hold || V?.pose?.kind !== 'wash') return;
  const dx = e.clientX - hold.x;
  const dy = e.clientY - hold.y;
  if (Math.abs(dx) + Math.abs(dy) < 4) return;
  hold = { x: e.clientX, y: e.clientY, moved: true };
  const reach = G.small ? 60 : 105;
  for (const p of spot.values()) {
    const d = Math.hypot(p.x - e.clientX, p.y - e.clientY);
    if (d > reach) continue;
    const f = 1 - (d / reach) * 0.6;
    p.x = clamp(p.x + dx * f + (chance() - 0.5) * 10, 50, G.W - 50);
    p.y = clamp(p.y + dy * f + (chance() - 0.5) * 10, 70, G.H - 110);
    p.rot += (chance() - 0.5) * 34;
  }
  $('table').style.setProperty('--t', '0.12s');
  layout();
});
const release = () => {
  sweep = null;
  if (hold?.moved) { sfx.wash(); hooks.stir(); }
  hold = null;
};
addEventListener('pointerup', release);
addEventListener('pointercancel', release);
$('cards').addEventListener('click', (e) => {
  if (e.detail === 0) { const b = e.target.closest('.card.mine'); if (b) toggle(Number(b.dataset.id)); }
});
