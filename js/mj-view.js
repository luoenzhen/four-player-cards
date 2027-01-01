// 麻将桌面：只按收到的 view 摆牌。大屏幕按真桌子摆，牌墙围一圈；手机上每家的牌河都正着放，牌尽量大。
import { chance } from './cards.js';
import { suitOf, tileName } from './mj-tiles.js';
import { paintTile, tileMini, readyTiles } from './mj-art.js';
import { play as sfx } from './sound.js';
import { tr, lang } from './i18n.js';
import { SHORT } from './en.js';
import * as solid from './mj-3d-gate.js';
import { el, esc, rich, toast, SEAT, getPics } from './view.js';

const $ = (id) => document.getElementById(id);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const WIND = '东南西北';
const TALL = 4 / 3;
let V = null;
let G = null;
let hooks = {};
let sel = new Set();
let pick = null;
let shownAsk = 0;
let washSeen = -1;
let over = -1;
const els = new Map();
const spot = new Map();
const walls = [];
let hand = [];

export const setup = (h) => (hooks = h);
export const again = () => (shownAsk = 0);
export function reset() {
  V = null;
  pick = null;
  sel.clear();
  els.clear();
  spot.clear();
  walls.length = 0;
  shownAsk = 0;
  washSeen = -1;
  hand = [];
  $('mjmid').hidden = true;
  $('mjtip').hidden = true;
  $('mjbig').hidden = true;
  $('mjwall').replaceChildren();
  if (solid.ready()) solid.gl.clear();
}
export function render(v, fresh) {
  readyTiles();
  solid.want(() => layout());
  V = v;
  if (fresh) { els.clear(); spot.clear(); sel.clear(); $('cards').replaceChildren(); washSeen = -1; }
  const own = v.hands[0].map(([k, t]) => ({ k, t }));
  const drawn = v.drawn[0];
  // 要打掉的那门放在最右边
  const low = (t) => (suitOf(t) === v.que[0] ? 100 : 0) + t;
  own.sort((a, b) => (a.k === drawn) - (b.k === drawn) || low(a.t) - low(b.t) || a.k - b.k);
  hand = own;
  for (const k of [...sel]) if (!hand.some((x) => x.k === k)) sel.delete(k);
  const n = v.ask?.n || 0;
  if (n !== shownAsk) {
    shownAsk = n;
    pick = null;
    sel.clear();
    $('bar').replaceChildren();
    if (v.ask) present(v.ask);
  }
  layout();
}

// ---------- 一张牌 ----------
function tileEl(k) {
  let e = els.get(k);
  if (!e) {
    const b = el('button', 'tile');
    b.type = 'button';
    b.dataset.k = k;
    b.tabIndex = -1;
    const face = el('span', 'tface');
    b.append(face);
    e = { b, face, css: '', cls: '', t: -1 };
    els.set(k, e);
    e.fresh = true;
    $('cards').append(b);
  }
  return e;
}
/** pose：own 自己立着的，up 摊开的，down 扣着的，back 对家立着的，left / right 两边立着的。turn 0–3：转几个直角。 */
function put(k, t, pose, turn, x, y, w, z, cls = '', alpha = 1, layer = 'P', rot = 0) {
  if (G.gl) {
    solid.gl.put(k, t, pose, turn, x, y, w, cls, layer, rot, alpha);
    if (!/\bmine\b/.test(cls)) return;
    cls += ' ghost'; // 看不见，只管点和键盘
  }
  const e = tileEl(k);
  const c = `tile ${pose} r${turn}${cls ? ' ' + cls : ''}`;
  const move = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px) scale(${(w / 60).toFixed(4)})`;
  const css = move + z + '|' + alpha;
  if (e.fresh && G.gl) e.fresh = false;
  if (e.fresh) {
    // 新出现的牌从牌墙那边过来，不从左上角飞
    e.fresh = false;
    if (G && V.wall) { e.b.style.transform = `translate(${G.cx}px,${G.cy}px) scale(${(w / 60).toFixed(4)})`; e.b.style.opacity = 0; void e.b.offsetWidth; }
  }
  if (c !== e.cls) {
    e.cls = c;
    e.b.className = c;
    const mine = cls.includes('mine');
    e.b.tabIndex = mine ? 0 : -1;
    if (mine) e.b.setAttribute('aria-pressed', cls.includes(' on'));
    else e.b.removeAttribute('aria-pressed');
    e.b.setAttribute('aria-label', tr(t >= 0 ? tileName(t) : '扣着的牌'));
  }
  if (t >= 0 && e.t !== t) { e.t = t; paintTile(e.face, t); e.b.setAttribute('aria-label', tr(tileName(t))); }
  if (css !== e.css) {
    e.css = css;
    e.b.style.transform = move;
    e.b.style.zIndex = z;
    e.b.style.opacity = alpha;
  }
}

// ---------- 摆桌子 ----------
const tileOf = (x) => (Array.isArray(x) ? x : [x, -1]);
export function layout() {
  if (!V) return;
  const W = innerWidth;
  const H = innerHeight;
  const small = W < 900 || H < 700;
  const tall = W < H * 0.85;
  G = { W, H, small, tall, cx: W / 2, cy: H * 0.42, gl: solid.ready() };
  $('table').classList.toggle('gl', G.gl);
  $('table').classList.toggle('deep', G.gl && !small);
  if (G.gl) { solid.gl.begin(W, H, !small); solid.gl.noWall(); }
  $('table').classList.toggle('mjs', small);
  used.clear();
  places.length = 0;
  ownHand();
  if (V.pose) wash();
  else if (small) compact();
  else wide();
  for (const [k, e] of els) if (!used.has(k)) { e.b.remove(); els.delete(k); }
  $('mjwall').hidden = !!V.pose || small || G.gl;
  hud();
  if (G.gl) solid.gl.end();
}
const used = new Set();
const places = []; // 四家的名牌放哪
const place = (...a) => { if (!G.gl || /\bmine\b/.test(a[8] || '')) used.add(a[0]); put(...a); };
/** 大屏幕立体桌子：坐标以桌子中心为原点，一张牌宽是 1。 */
const lay = (k, t, pose, turn, x, y, w, z, cls = '') => (G.gl && !G.small ? place(k, t, pose, turn, x, y, w, z, cls, 1, 'T') : place(k, t, pose, turn, x, y, w, z, cls));

function wash() {
  const { W, H, small, tall } = G;
  const { n, by } = V.pose;
  const cy = H * (small && !tall ? 0.36 : 0.45);
  const w = small ? 24 : 42;
  if (G.gl && !small) solid.gl.fit(100, W - 100, 14, G.barY - 40);
  if (n !== washSeen) {
    const mine = by === V.me && washSeen >= 0;
    $('table').style.setProperty('--t', '0.6s');
    V.deck.forEach((k) => {
      if (mine && spot.has(k)) return;
      const a = chance() * Math.PI * 2;
      const r = Math.sqrt(chance());
      spot.set(k, { x: W / 2 + Math.cos(a) * r * W * (small ? 0.42 : 0.31), y: cy + Math.sin(a) * r * H * (tall ? 0.3 : 0.24), rot: chance() * 360 });
    });
    washSeen = n;
  }
  V.deck.forEach((k, i) => {
    const p = spot.get(k);
    if (G.gl) return place(k, -1, 'down', 0, p.x, p.y, w, 10 + i, 'loose px', 1, small ? 'P' : 'T', p.rot);
    place(k, -1, 'down', 0, p.x, p.y, w, 10 + i, 'loose');
    els.get(k).face.style.transform = `rotate(${p.rot.toFixed(0)}deg)`;
  });
}

/** 自己的手牌、吃碰杠和花。 */
function ownHand() {
  const { W, H, small, tall } = G;
  if (V.pose) { G.barY = H - (small ? 80 : 110); G.handTop = H; return; }
  $('table').style.removeProperty('--t');
  const n = hand.length;
  const drawn = V.drawn[0] !== null && n % 3 === 2;
  const slots = n % 3 === 2 ? n : n + 1; // 摸牌、打牌的时候大小不变
  const melds = V.melds[0];
  const tail = melds.length;
  let rows = 1;
  let w;
  let mw = 0;
  if (tall) {
    rows = slots > 8 ? 2 : 1;
    const per = Math.ceil(slots / rows);
    w = clamp(Math.min((W - 14) / (per + 0.12), (H * 0.2) / (rows * TALL)), 34, 62);
    mw = clamp(w * 0.6, 20, 32);
  } else {
    const room = small ? W - 24 : W - 190;
    w = clamp(Math.min(room / (slots + 0.45 + tail * 2.42), H * (small ? 0.155 : 0.078)), small ? 26 : 34, 100);
    mw = w * 0.76;
  }
  const h = w * TALL;
  const gap = drawn ? w * 0.32 : 0;
  const base = H - (small ? (tall ? 12 : 5) : 26);
  const per = Math.ceil(slots / rows);
  const top = base - rows * h - (rows - 1) * 6;
  const meldW = tall ? 0 : tail * (mw * 3 + w * 0.2);
  let x0 = (W - (per * w + w * 0.32 + meldW)) / 2;
  if (tall) x0 = (W - per * w) / 2;
  const reveal = V.open || V.out[0];
  hand.forEach((x, i) => {
    const row = Math.floor(i / per);
    const last = drawn && x.k === V.drawn[0];
    const on = sel.has(x.k);
    const dim = pick?.dim?.(x);
    const xx = x0 + ((i % per) + 0.5) * w + (last && !tall ? gap : 0);
    const yy = top + row * (h + 6) + h / 2 - (on ? w * 0.22 : 0);
    place(x.k, x.t, reveal ? 'up' : 'own', 0, xx, yy, w * 0.985, 700 + i, 'mine' + (on ? ' on' : '') + (dim ? ' dim' : '') + (last && tall ? ' new' : '') + (over === x.k ? ' over' : ''));
  });
  if (!tall) {
    let x = x0 + per * w + w * 0.32 + (drawn ? w * 0.1 : 0);
    const y = base - (mw * TALL) / 2 - (small ? 2 : 6);
    for (const m of melds) { meld(m, 0, x, y, mw, 690); x += mw * 3 + w * 0.2; }
  }
  G.w = w;
  G.mw = mw;
  G.handTop = top;
  G.barY = top - (small ? 27 : 36) - w * 0.2;
}
/** 一副吃碰杠，占三张牌宽，第四张叠在中间。x 是左边，y 是中线；flow 不为 0 时按座位方向摆。 */
const put0 = (...a) => place(...a);
function meld(m, seat, x, y, w, z) {
  const hidden = m.type === 'an';
  m.tiles.forEach((q, i) => {
    const [k, t] = tileOf(q);
    const four = i === 3;
    const down = t < 0 || (hidden && !four);
    const j = four ? 1 : i;
    const lift = four && !G.gl ? w * 0.2 : 0;
    const c = four ? 'top' : '';
    const place = (...a) => (seat ? lay : put0)(...a);
    if (seat === 0) place(k, down ? -1 : t, down ? 'down' : 'up', 0, x + (j + 0.5) * w, y - lift, w * 0.985, z + i, c);
    else if (seat === 2) place(k, down ? -1 : t, down ? 'down' : 'up', 2, x - (j + 0.5) * w, y - lift, w * 0.985, z + i, c);
    else place(k, down ? -1 : t, down ? 'down' : 'up', seat === 1 ? 3 : 1, x, y + (seat === 1 ? -1 : 1) * (j + 0.5) * w - lift, w * 0.985, z + (seat === 1 ? 3 - i : i) + (four ? 4 : 0), c);
  });
}

// ---------- 大屏幕 ----------
function wide() {
  const { W } = G;
  const D = G.gl;
  const top = 34;
  const bottom = G.barY - 30;
  const room = bottom - top;
  // 从中间往外：中间的盘 6.2u，牌河三排，牌墙，两边的手牌
  let u = D ? 1 : clamp(room / 19.4, 16, 90);
  const showWall = D || u >= 24;
  if (!showWall) u = clamp(room / 16.9, 16, 90);
  const half = 3.1 * u;
  const cx = D ? 0 : W / 2;
  const ow = u * 0.92;
  const deep = half + 4.15 * u; // 牌河外沿
  const wallAt = deep + (showWall ? 0.75 * u : 0);
  const handAt = wallAt + (showWall ? 0.75 : 0) * u + 0.62 * u;
  const slack = Math.max(0, room - (showWall ? 19.4 : 16.9) * u) / 2;
  const cy = D ? 0 : bottom - (showWall ? deep + 1.5 * u : deep) - slack;
  const at = D ? (x, y) => solid.gl.screenOf(x, y) : (x, y) => ({ x, y });
  if (D) solid.gl.fit(W < 1250 ? 128 : 170, W - (W < 1250 ? 128 : 170), 12, G.barY - 38);
  const o = at(cx, cy);
  Object.assign(G, { cx: o.x, cy: o.y, u: D ? 38 : u, half: D ? 118 : half });
  const most = Math.max(...V.river.map((r) => r.length));
  const cols = most <= 18 ? 6 : most <= 21 ? 7 : 8;
  const r = (u * 6) / cols;
  V.river.forEach((list, s) => list.forEach(([k, t], i) => {
    const a = -3 * u + ((i % cols) + 0.5) * r;
    const b = half + 0.12 * u + (Math.floor(i / cols) + 0.5) * r * 1.37;
    const [x, y] = [[a, b], [b, -a], [-a, -b], [-b, a]][s];
    lay(k, t, 'up', [0, 3, 2, 1][s], cx + x, cy + y, r * 0.985, 200 + Math.round(y / 4) + (s === 1 ? cols - (i % cols) : i % cols), riverCls(k, t));
  }));
  if (showWall) wall(cx, cy, wallAt, u);
  // 宝牌单独放在自己左手边的空角上，听了牌才翻开给你看
  if (V.bao) { const [k, t] = tileOf(V.bao); lay(k, t, t >= 0 ? 'up' : 'down', 0, cx - 5.2 * u, cy + 5.2 * u, u * 1.1, 420, t >= 0 ? 'fresh' : ''); }
  // 对家
  const back = V.hands[2];
  const y2 = cy - handAt - 0.35 * u;
  const m2 = V.melds[2];
  const span = back.length * ow + (V.drawn[2] !== null ? ow * 0.35 : 0) + m2.length * (u * 0.8 * 3 + u * 0.25);
  let x = cx + span / 2;
  back.forEach((q, i) => {
    const [k, t] = tileOf(q);
    const last = k === V.drawn[2];
    lay(k, t, t >= 0 ? 'up' : V.out[2] ? 'down' : 'back', t >= 0 ? 2 : 0, x - (i + 0.5) * ow - (last ? ow * 0.35 : 0), y2, ow * 0.985, 60 + i, '');
  });
  x -= back.length * ow + (V.drawn[2] !== null ? ow * 0.35 : 0) + u * 0.25;
  for (const m of m2) { meld(m, 2, x, y2 + 0.1 * u, u * 0.8, 60); x -= u * 0.8 * 3 + u * 0.25; }
  // 右上角有按钮，窗口窄的时候名牌往下挪
  const low = W < 1250 || lang() === 'en';
  places[2] = low ? { x: cx + wallAt - 0.3 * u, y: Math.max(y2 + 46, 124), at: 'left' } : { x: cx + span / 2 + 14, y: y2 - 10, at: 'left' };
  // 两边
  for (const s of [1, 3]) {
    const h = V.hands[s];
    const show = V.open;
    const pitch = show ? u * 0.8 : D ? ow : u * 0.6;
    const mw = u * 0.8;
    const long = h.length * pitch + (V.drawn[s] !== null ? u * 0.3 : 0) + V.melds[s].length * (mw * 3 + u * 0.2);
    const X = cx + (s === 1 ? 1 : -1) * (handAt + 0.3 * u);
    const d = s === 1 ? -1 : 1;
    let y = cy - (d * long) / 2;
    h.forEach((q, i) => {
      const [k, t] = tileOf(q);
      const last = k === V.drawn[s];
      const yy = y + d * ((i + 0.5) * pitch + (last ? u * 0.3 : 0));
      const z = 100 + (d > 0 ? i : 20 - i);
      if (t >= 0) lay(k, t, 'up', s === 1 ? 3 : 1, X, yy, mw * 0.985, z);
      else if (V.out[s]) lay(k, -1, 'down', 1, X, yy, D ? ow * 0.985 : mw * 0.8, z);
      else lay(k, -1, s === 1 ? 'right' : 'left', 0, X, yy, D ? ow * 0.985 : ow, z);
    });
    y += d * (h.length * pitch + (V.drawn[s] !== null ? u * 0.3 : 0) + u * 0.2);
    for (const m of V.melds[s]) { meld(m, s, X, y, mw, 130); y += d * (mw * 3 + u * 0.2); }
    places[s] = { x: X + (s === 1 ? 1 : -1) * u * 0.95, y: cy - u, at: s === 1 ? 'left' : 'right' };
  }
  places[0] = { x: 84, y: G.barY - (D ? 0 : 19), at: 'left' };
  if (D) {
    // 名牌放在桌子外面，花放在各家右手边的空角上
    const far = at(11.4, -10.4);
    places[1] = { x: at(11.9, 0).x + 4, y: at(11.9, 0).y, at: 'left' };
    places[2] = { x: far.x + 10, y: Math.max(far.y + 30, 126), at: 'left' };
    places[3] = { x: at(-11.9, 0).x - 4, y: at(-11.9, 0).y, at: 'right' };
    G.say = [at(0, 6), at(6, 0), at(0, -6), at(-6, 0)];
    V.flowers.forEach((list, s) => list.forEach(([k, t], i) => {
      const a = 3.55 + (i % 5) * 0.74 + 0.37;
      const b = 3.4 + Math.floor(i / 5) * 1.02 + 0.5;
      const [x, y] = [[a, b], [b, -a], [-a, -b], [-b, a]][s];
      lay(k, t, 'up', [0, 3, 2, 1][s], x, y, 0.72, 0, '');
    }));
    if (V.extra) V.extra.tiles.forEach(([k, t], i, a) => lay(k, t, 'up', 0, (i - (a.length - 1) / 2) * 1.5, 0, 1.4, 0, 'fresh high'));
    return;
  }
  // 花
  const fw = clamp(u * 0.7, 18, 28);
  const lines = Math.max(0, Math.ceil(V.flowers[0].length / 8) - 1);
  blooms(0, 84, G.barY - 52 - fw - lines * fw * 1.42, fw, 8, 1);
  blooms(2, Math.max(places[2].x, cx + wallAt - 0.3 * u), places[2].y + (low ? 24 : 50), fw, 5, 1);
  for (const s of [1, 3]) blooms(s, places[s].x, places[s].y + 50, fw, 4, s === 1 ? 1 : -1);
  extra(cx, cy, u * 1.5);
}
const riverCls = (k, t) => [k === V.last ? 'fresh' : '', sameAs(t) ? 'same' : ''].filter(Boolean).join(' ');
const sameAs = (t) => { if (sel.size !== 1 || !pick) return false; const [k] = sel; return hand.find((x) => x.k === k)?.t === t; };
function blooms(s, x, y, w, per, dir) {
  V.flowers[s].forEach(([k, t], i) => place(k, t, 'up', 0, x + dir * ((i % per) + 0.5) * w, y + Math.floor(i / per) * w * 1.42 + w * 0.7, w * 0.96, 420 + i, ''));
}
/** 摸马翻出来的牌，摆在正中间。 */
function extra(x, y, w) {
  if (!V.extra) return;
  V.extra.tiles.forEach(([k, t], i, a) => place(k, t, 'up', 0, x + (i - (a.length - 1) / 2) * w * 1.1, y, w, 560 + i, 'fresh'));
}
/** 牌墙：一圈两层。从骰子点到的地方顺着抓，杠和花从尾巴上补。 */
function wall(cx, cy, at, u) {
  const box = $('mjwall');
  const { all, left, from, skip, tail } = V.wall;
  const stacks = all / 2;
  const len = [0, 1, 2, 3].map((s) => Math.floor(stacks / 4) + ((s + V.me) % 2 === 0 && stacks % 4 ? 1 : 0));
  const w = Math.min(u * 0.74, ((at + 0.35 * u) * 2 - 1.1 * u) / Math.max(...len));
  if (!G.gl && box.children.length !== stacks) box.replaceChildren(...Array.from({ length: stacks }, () => el('i')));
  // 顺着抓牌的方向数：自己、上家、对家、下家，每家从右手边数起
  const ring = [];
  for (const s of [0, 3, 2, 1]) for (let i = 0; i < len[s]; i++) ring.push([s, i]);
  const start = from < 0 ? 0 : ring.findIndex(([s]) => s === from) + skip;
  const taken = all - left - tail;
  ring.forEach(([s, i], n) => {
    const e = box.children[n];
    const p = (n - start + stacks * 2) % stacks; // 从开门处数第几墩
    const front = clamp(taken - p * 2, 0, 2);
    const rear = clamp(tail - (stacks - 1 - p) * 2, 0, 2);
    const have = Math.max(0, 2 - front - rear);
    const a = ((len[s] - 1) / 2 - i) * w;
    const [x, y] = [[a, at], [at, -a], [-a, -at], [-at, a]][s];
    if (G.gl) return solid.gl.stack(cx + x, cy + y, s % 2, have, w, p === Math.min(stacks - 1, Math.floor(taken / 2)));
    const c = `s${s % 2} n${have}`;
    if (e.className !== c) e.className = c;
    const css = `translate(${(cx + x).toFixed(1)}px,${(cy + y).toFixed(1)}px) scale(${(w / 60).toFixed(4)})`;
    if (e.dataset.c !== css) { e.dataset.c = css; e.style.transform = css; e.style.zIndex = Math.round(500 + y); }
  });
}

// ---------- 手机 ----------
function compact() {
  const { W, H, tall } = G;
  // 听牌的时候给提示留一条地方，免得盖住牌河
  const bottom = G.barY - 25 - (tall && !V.open && (V.waits?.length || V.ask?.tips?.length) ? 32 : 0);
  const pad = 10;
  const wrap = (n, cols) => Math.ceil(n / Math.max(1, cols));
  const RP = 1.4;
  const count = (s) => Math.max(V.river[s].length, tall ? 6 : 1);
  const mids = 78;
  let B;
  if (tall) {
    const ownM = V.melds[0].length || V.flowers[0].length;
    const top = 66;
    for (let u = 46; u >= 13; u -= 0.5) {
      const m = clamp(u * 0.72, 15, 24);
      const wideCols = Math.floor((W - pad * 2) / u);
      const sideW = (W - mids - pad * 2) / 2;
      const sideCols = Math.max(2, Math.floor(sideW / u));
      const strip = (s, w) => stripRows(s, w, m) * m * 1.45;
      const h2 = 30 + strip(2, W - 2 * pad) + wrap(count(2), wideCols) * u * RP;
      const hs = [1, 3].map((s) => 30 + strip(s, sideW) + wrap(count(s), sideCols) * u * RP);
      const h0 = wrap(count(0), wideCols) * u * RP + (ownM ? stripRows(0, W - 2 * pad, G.mw) * G.mw * 1.45 + 4 : 0);
      const mid = Math.max(...hs, V.bao ? 116 : 84);
      const sum = h2 + mid + h0 + 22;
      B = { u, m, wideCols, sideCols, sideW, h2, mid, h0, top };
      if (sum <= bottom - top) { B.slack = bottom - top - sum; break; }
    }
    const { u, m, wideCols, sideCols, sideW, h2, mid, h0 } = B;
    // 多出来的地方上下平分，整张桌子在正中间
    const g = Math.min((B.slack || 0) / 3, 30);
    let y = top + ((B.slack || 0) - g * 2) / 2;
    places[2] = { x: W / 2, y: y + 14, at: 'mid' };
    let yy = y + 30;
    yy += strips(2, pad, yy, W - 2 * pad, m, true);
    river(2, pad, yy, W - 2 * pad, u, wideCols, true);
    y += h2 + 11 + g;
    G.cx = W / 2;
    G.cy = y + mid / 2;
    for (const s of [1, 3]) {
      const x = s === 3 ? pad : W - pad - sideW;
      places[s] = { x: s === 3 ? pad : W - pad, y: y + 14, at: s === 3 ? 'left' : 'right' };
      let q = y + 30;
      q += strips(s, x, q, sideW, m);
      river(s, x, q, sideW, u, sideCols);
    }
    y += mid + 11 + g;
    river(0, pad, y, W - 2 * pad, u, wideCols, true);
    if (ownM) strips(0, pad, bottom - stripRows(0, W - 2 * pad, G.mw) * G.mw * 1.45 - 2, W - 2 * pad, G.mw, true);
    places[0] = { x: 10, y: G.barY - 2, at: 'left', hide: true };
    G.mid = [70, 70];
  } else {
    const side = W * 0.29;
    const midW = W - side * 2 - pad * 4;
    const ownF = V.flowers[0].length;
    for (let u = 40; u >= 12; u -= 0.5) {
      const m = clamp(u * 0.72, 13, 20);
      const cols = Math.floor(midW / u);
      const sideCols = Math.floor(side / u);
      const h2 = 28 + stripRows(2, midW, m) * m * 1.45 + wrap(count(2), cols) * u * RP;
      const h0 = wrap(count(0), cols) * u * RP + (ownF ? m * 1.45 : 0);
      const hs = Math.max(...[1, 3].map((s) => 28 + stripRows(s, side, m) * m * 1.45 + wrap(count(s), sideCols) * u * RP));
      B = { u, m, cols, sideCols, h2, h0 };
      if (h2 + h0 + 40 <= bottom - 6 && hs <= bottom - 52) break;
    }
    const { u, m, cols, sideCols, h2, h0 } = B;
    places[2] = { x: W / 2, y: 18, at: 'mid' };
    let y = 34;
    y += strips(2, side + pad * 2, y, midW, m, true);
    river(2, side + pad * 2, y, midW, u, cols, true);
    const y0 = bottom - h0;
    river(0, side + pad * 2, y0 + (ownF ? m * 1.45 : 0), midW, u, cols, true);
    if (ownF) blooms(0, W / 2 - (V.flowers[0].length * m) / 2, y0, m, 12, 1);
    G.cx = W / 2;
    G.cy = (6 + h2 + y0) / 2;
    G.mid = [150, 34];
    for (const s of [1, 3]) {
      const x = s === 3 ? pad : W - pad - side;
      places[s] = { x: s === 3 ? pad : W - pad, y: 66, at: s === 3 ? 'left' : 'right' };
      let q = 82;
      q += strips(s, x, q, side, m);
      river(s, x, q, side, u, sideCols);
    }
    places[0] = { x: 10, y: G.barY + 4, at: 'left', hide: true };
  }
  // 宝牌挨着中间的盘
  if (V.bao) {
    const [k, t] = tileOf(V.bao);
    if (tall) G.cy -= 20;
    place(k, t, t >= 0 ? 'up' : 'down', 0, tall ? G.cx : G.cx + G.mid[0] / 2 + 20, tall ? G.cy + G.mid[1] / 2 + 22 : G.cy, 24, 420, t >= 0 ? 'fresh' : '');
  }
  // 手里的牌不摊开就藏在名牌后面
  for (const s of [1, 2, 3]) {
    const p = places[s];
    const x = p.at === 'mid' ? p.x : p.x + (p.at === 'left' ? 40 : -40);
    const n = V.hands[s].length;
    if (V.open) {
      const w = clamp((tall ? (s === 2 ? W - 40 : W / 2 - 16) : s === 2 ? W * 0.4 : W * 0.28) / (n * (tall && s !== 2 ? 0.62 : 1)), 10, B.u);
      const step = tall && s !== 2 ? w * 0.62 : w;
      V.hands[s].forEach((q, i) => {
        const [k, t] = tileOf(q);
        const x0 = p.at === 'mid' ? W / 2 - (n * step) / 2 : p.at === 'left' ? 10 : W - 10 - n * step - (w - step);
        place(k, t, 'up', 0, x0 + w / 2 + i * step, p.y + 38, w * 0.98, 800 + i, '');
      });
    } else for (const q of V.hands[s]) place(tileOf(q)[0], -1, 'back', 0, x, p.y, 12, 5, '', 0);
  }
  extra(G.cx, G.cy, 40);
}
function river(s, x, y, w, u, cols, mid) {
  const n = V.river[s].length;
  const width = Math.min(n, cols) * u;
  const x0 = mid ? x + (w - Math.max(width, Math.min(cols, 6) * u)) / 2 : s === 1 ? x + w - Math.min(cols, Math.max(n, cols)) * u : x;
  V.river[s].forEach(([k, t], i) => place(k, t, 'up', 0, x0 + ((i % cols) + 0.5) * u, y + (Math.floor(i / cols) + 0.5) * u * 1.4, u * 0.97, 200 + Math.floor(i / cols) * 2, riverCls(k, t)));
}
/** 吃碰杠和花排成一条，排不下就换行。返回用掉的高度。 */
function strips(s, x, y, w, m, mid) {
  const rows = pack(s, w, m);
  rows.forEach((row, r) => {
    const width = row.reduce((n, o) => n + o.w, 0) - m * 0.25;
    let q = mid ? x + (w - width) / 2 : s === 1 ? x + w - width : x;
    const yy = y + (r + 0.5) * m * 1.45;
    for (const o of row) {
      if (o.m) meld(o.m, 0, q, yy, m, 300 + r * 10);
      else { const [k, t] = o.f; place(k, t, 'up', 0, q + m / 2, yy, m * 0.96, 300 + r * 10, ''); }
      q += o.w;
    }
  });
  return rows.length * m * 1.45;
}
function pack(s, w, m) {
  const list = [...V.melds[s].map((q) => ({ m: q, w: m * 3.25 })), ...V.flowers[s].map((f, i, a) => ({ f, w: m * (i === a.length - 1 ? 1.25 : 1) }))];
  const rows = [];
  let at = Infinity;
  for (const o of list) {
    if (at + o.w - m * 0.25 > w) { rows.push([]); at = 0; }
    rows[rows.length - 1].push(o);
    at += o.w;
  }
  return rows;
}
const stripRows = (s, w, m) => pack(s, w, m).length;

// ---------- 名牌、中间的盘、听牌 ----------
const setHtml = (e, h) => { if (e.dataset.h !== h) { e.dataset.h = h; e.innerHTML = h; return true; } return false; };
function hud() {
  const { W, H, small, tall, cx, cy } = G;
  const seats = $('seats');
  if (seats.children.length !== 4) seats.replaceChildren(...[0, 1, 2, 3].map(() => el('div', 'seat')));
  const says = $('says');
  if (says.children.length < 4) says.replaceChildren(...[0, 1, 2, 3].map(() => el('div', 'say')));
  const pics = getPics();
  [0, 1, 2, 3].forEach((s) => {
    const d = seats.children[s];
    const name = s && V.names?.[s] ? esc(V.names[s]) : tr(SEAT[s]);
    const wind = V.dealer >= 0 ? tr(WIND[(s - V.dealer + 4) % 4]) : '·';
    const bits = [V.dealer === s ? '庄' : '', V.que[s] >= 0 ? '缺' + '万筒条'[V.que[s]] : '', V.lock[s] ? (V.game === 'shanghai' ? '敲了' : '听了') : '', V.out[s] ? (small ? '已胡' : esc(V.out[s])) : '', V.tags?.[s] ? esc(V.tags[s]) : ''].filter(Boolean).map((x) => (lang() === 'en' && W < 1250 && SHORT[x]) || tr(x)).join(lang() === 'en' ? ', ' : ' ');
    const p = V.points[s];
    const pic = pics[(V.me + s) % 4];
    const html = `<em${pic ? ' class="pic"' : ''}>${pic ? '' : wind}</em><strong>${name}</strong><b class="pt">${p > 0 ? '+' : ''}${p}</b>${bits ? `<span>${bits}</span>` : ''}`;
    setHtml(d, html);
    if (pic) d.firstChild.style.backgroundImage = `url("${pic}")`;
    d.classList.toggle('now', V.now === s);
    d.classList.toggle('foe', s > 0);
    const at = places[s];
    d.hidden = !!V.pose || !at || !!at.hide;
    if (!at) return;
    const st = d.style;
    // 名牌太长也不出屏幕
    const wide = d.offsetWidth;
    st.left = (at.at === 'left' ? Math.min(at.x, W - wide - 10) : at.at === 'right' ? Math.max(at.x, wide + 10) : at.x) + 'px';
    st.right = '';
    st.top = at.y - (small ? 14 : 19) + 'px';
    st.transform = at.at === 'mid' ? 'translateX(-50%)' : at.at === 'right' ? 'translateX(-100%)' : 'none';
    const q = says.children[s];
    setHtml(q, rich(V.says[s]));
    const mid = small ? (tall ? [[W / 2, G.barY - 60], [W * 0.78, cy + 10], [W / 2, places[2].y + 60], [W * 0.22, cy + 10]] : [[W / 2, G.barY - 50], [W * 0.84, H * 0.42], [W / 2, 62], [W * 0.16, H * 0.42]])[s]
      : G.say ? [G.say[s].x, G.say[s].y] : [[cx, cy + G.half + G.u * 2.2], [cx + G.half + G.u * 2.2, cy], [cx, cy - G.half - G.u * 2.2], [cx - G.half - G.u * 2.2, cy]][s];
    q.style.left = mid[0] + 'px';
    q.style.top = mid[1] + 'px';
  });
  $('bar').style.top = G.barY + 'px';
  // 中间的盘
  const m = $('mjmid');
  m.hidden = !!V.pose || !!V.extra;
  const left = Math.max(0, V.wall.left - V.wall.keep);
  const dice = V.dice ? `<div class="dice">${V.dice.map((n) => `<i class="d${n}">${'<s></s>'.repeat(n)}</i>`).join('')}</div>` : '';
  const winds = V.dealer >= 0 ? [0, 1, 2, 3].map((s) => `<u class="w${s}${V.now === s ? ' now' : ''}">${tr(WIND[(s - V.dealer + 4) % 4])}</u>`).join('') : '';
  setHtml(m, `${winds}<div class="core">${V.round >= 0 ? `<span>${tr(WIND[V.round] + '风圈')}</span>` : ''}<strong>${left}</strong><span>${tr('张没摸')}</span>${small ? '' : dice}</div>`);
  m.classList.toggle('flat', small && !tall);
  if (G.gl) {
    if (small) solid.gl.middle(cx, cy);
    else solid.gl.console3d({ show: !m.hidden, left, winds: V.dealer >= 0 ? [0, 1, 2, 3].map((s) => tr(WIND[(s - V.dealer + 4) % 4])) : [], now: V.now, round: V.round >= 0 ? tr(WIND[V.round] + '风圈') : '', word: tr('张没摸'), dice: V.dice, rollKey: V.hid + ':' + V.dice });
  }
  const [mw, mh] = small ? G.mid || [72, 84] : [G.half * 2 - 6, G.half * 2 - 6];
  Object.assign(m.style, { left: cx + 'px', top: cy + 'px', width: mw + 'px', height: mh + 'px', fontSize: (small ? 13 : clamp(G.u * 0.42, 12, 18)) + 'px' });
  const info = `<b class="t">${esc(tr(hooks.title(V.game)))}</b>` + (small ? V.info.filter(([k]) => k === '庄家' || (k === '宝牌' && V.lock[0])) : V.info).map(([k, v]) => `<div><i>${rich(k)}</i><strong>${rich(v)}</strong></div>`).join('') + (small && !V.pose ? `<div><i>${tr('我的分')}</i><strong>${V.points[0]}</strong></div>` : '');
  setHtml($('info'), info);
  $('score').replaceChildren();
  delete $('score').dataset.h;
  const note = $('note');
  const text = rich(V.extra ? V.extra.name : V.ask?.note || V.note);
  setHtml(note, text);
  note.style.left = W / 2 + 'px';
  note.style.top = (V.extra ? cy - (small ? 46 : G.u * 2) : V.pose ? G.barY - 48 : G.barY - (small ? 34 : 42)) + 'px';
  tips();
  big();
}
/** 别人打的牌你能要的时候、有人吃碰杠的时候，把那张牌放大。 */
function big() {
  const box = $('mjbig');
  const { W, H, small, tall } = G;
  const ask = V.ask?.mode === 'claim' ? V.ask : null;
  const call = !ask && V.call;
  $('table').classList.toggle('calling', !!call); // 手机上地方小，座位边的“碰”字让一让
  box.hidden = !!V.pose || V.open || !(ask || call);
  if (box.hidden) { box.dataset.h = ''; return; }
  const flat = small && !tall; // 横着的手机，中间没有空地
  const w = Math.round(small ? (flat ? 52 : 68) : clamp(H * 0.115, 80, 124));
  const s = ask ? ask.from : call.s;
  const who = s && V.names?.[s] ? esc(V.names[s]) : tr(SEAT[s]);
  const t = ask ? ask.tile[1] : call.tiles[call.hit];
  const word = ask ? (ask.rob ? '补杠的' : '打的') : { chi: '吃', peng: '碰', gang: '杠' }[call.a];
  const key = JSON.stringify([ask ? ask.n : 0, call, w, who, lang()]);
  if (box.dataset.h !== key) {
    box.dataset.h = key;
    const row = el('div', 'row3');
    if (ask) row.append(tileMini(t, w, 'hit'));
    else call.tiles.forEach((q, i) => row.append(tileMini(q, i === call.hit ? w : Math.round(w * 0.58), i === call.hit ? 'hit' : '')));
    box.replaceChildren(row, el('p', '', `${who} <b>${tr(word)}</b>${small ? '' : ' ' + tr(tileName(t))}`));
    box.classList.toggle('called', !!call);
  }
  let x = G.cx;
  let y = G.cy;
  if (flat && ask) {
    // 放在那排按钮的左边
    x = Math.max(w / 2 + 8, $('bar').firstChild ? $('bar').firstChild.getBoundingClientRect().left - w / 2 - 22 : W * 0.25);
    y = G.handTop - box.offsetHeight / 2 - 6;
  }
  box.style.left = x + 'px';
  box.style.top = y + 'px';
}
/** 选中一张牌时，看看打掉它听什么；没选的时候看现在听什么。 */
function tips() {
  const box = $('mjtip');
  let list = null;
  let head = '听';
  if (V.ask?.mode === 'turn' && sel.size === 1) {
    const [k] = sel;
    const t = hand.find((x) => x.k === k)?.t;
    list = V.ask.tips?.find(([q]) => q === t)?.[1];
    head = '打这张听';
  } else if (!V.ask || V.ask.mode === 'claim' || V.lock[0]) list = V.waits;
  const key = JSON.stringify([list, head, G.small, lang()]);
  if (box.dataset.k !== key) {
    box.dataset.k = key;
    box.replaceChildren();
    if (list?.length) {
      box.append(el('span', '', tr(head)));
      const w = G.small ? 20 : 28;
      const cap = G.small ? 5 : 9;
      for (const [t, n, why] of list.slice(0, cap)) {
        const g = el('span', 'wait');
        g.append(tileMini(t, w), el('span', '', `<b>${lang() === 'en' ? '×' + n : n + ' 张'}</b>${why && !G.small ? `<br>${esc(tr(why))}` : ''}`));
        if (!n) g.classList.add('none');
        box.append(g);
      }
      if (list.length > cap) box.append(el('span', '', tr(`共 ${list.length} 种`)));
    }
  }
  const flat = G.small && !G.tall; // 横着的手机放在按钮左边
  box.hidden = !list?.length || !!V.pose || V.open || (flat && $('bar').children.length > 3);
  box.classList.toggle('side', flat);
  box.style.left = flat ? '10px' : G.W / 2 + 'px';
  box.style.top = G.barY - (flat ? 0 : G.small ? 40 : 58) + 'px';
}

// ---------- 按钮和选牌 ----------
function button(label, fn, main, tiles) {
  const b = el('button', 'btn' + (main ? ' main' : ''), rich(label));
  if (tiles) { b.classList.add('with'); for (const t of tiles) b.append(tileMini(t, 22)); }
  b.onclick = fn;
  return b;
}
const bar = (...bs) => $('bar').replaceChildren(...bs.filter(Boolean));
function present(a) {
  const done = (v) => {
    pick = null;
    sel.clear();
    bar();
    if (V?.ask?.n === a.n) V = { ...V, ask: null };
    layout();
    hooks.answer(a.n, v);
  };
  if (a.type === 'result') return;
  if (a.type === 'choice') return bar(...a.options.map(([label, value, main]) => button(label, () => done(value), main)));
  if (a.mode === 'claim') {
    const word = { gang: '杠', peng: '碰', chi: '吃' };
    bar(
      a.hu && button('胡 ' + a.hu, () => done(['hu']), true),
      ...a.acts.map((o) => button(word[o.a] + (o.ready ? '听' : ''), () => done([o.a, o.k, !!o.ready]), false, o.a === 'chi' ? [o.k, o.k + 1, o.k + 2].filter((t, i, l) => t !== a.tile[1]) : null)),
      button('过', () => done(['pass']))
    );
    sfx.turn();
    return;
  }
  if (a.mode === 'swap') {
    const first = () => hand.find((x) => sel.has(x.k));
    pick = { max: 3, dim: (x) => sel.size > 0 && suitOf(x.t) !== suitOf(first().t) && !sel.has(x.k) };
    const go = button('换这三张', () => { if (sel.size === 3) done([...sel]); else toast('选同一门的三张'); }, true);
    pick.changed = () => { go.disabled = sel.size !== 3; go.textContent = tr(sel.size === 3 ? '换这三张' : `选了 ${sel.size} 张`); };
    bar(button('提示', () => { sel = new Set(a.hint); sfx.pick(); layout(); pick.changed(); }), go);
    pick.changed();
    return;
  }
  // 轮到自己
  const ok = new Set(a.ok);
  let ready = !!a.must;
  const say = V.game === 'shanghai' ? '敲' : '听牌';
  const drop = (k) => done(['drop', k, ready]);
  const usable = () => (ready ? new Set(a.ready) : ok);
  pick = { max: 1, dim: (x) => !usable().has(x.k), drop };
  const locked = V.lock[0];
  const go = button('打出', () => { const [k] = sel; if (k === undefined) toast('先选一张牌'); else drop(k); }, !a.hu);
  const knock = a.ready.length && !a.must ? button(say, () => {
    ready = !ready;
    knock.setAttribute('aria-pressed', ready);
    if (ready) { sel.clear(); if (a.ready.length && new Set(hand.filter((x) => a.ready.includes(x.k)).map((x) => x.t)).size === 1) sel.add(a.ready[0]); }
    layout();
    pick.changed();
  }) : null;
  if (knock) knock.setAttribute('aria-pressed', 'false');
  pick.changed = () => {
    const [k] = sel;
    const t = hand.find((x) => x.k === k)?.t;
    go.disabled = t === undefined;
    go.textContent = tr(t === undefined ? (ready ? '选一张' + say : '打出') : (ready ? say + '，打' : '打') + tileName(t));
  };
  if (locked) return bar(a.hu && button('胡 ' + a.hu, () => done(['hu']), true), ...a.gangs.map((g) => button('杠', () => done(['gang', g.t]), !a.hu, [g.t])), button(a.hu ? '不胡，打出去' : '不杠，打出去', () => done(['drop', a.ok[0]])));
  bar(
    a.hu && button('胡 ' + a.hu, () => done(['hu']), true),
    ...a.gangs.map((g) => button('杠', () => done(['gang', g.t]), false, [g.t])),
    knock,
    a.hint !== null && a.hint !== undefined && button('提示', () => { ready = !!a.must; knock?.setAttribute('aria-pressed', 'false'); sel = new Set([a.hint]); sfx.pick(); layout(); pick.changed(); }),
    go
  );
  pick.changed();
  sfx.turn();
}
function tap(k) {
  if (!pick || !V || V.pose) return;
  const x = hand.find((q) => q.k === k);
  if (!x || (pick.dim(x) && !sel.has(k))) return;
  if (sel.has(k)) {
    if (pick.drop) return pick.drop(k);
    sel.delete(k);
  } else {
    if (pick.max === 1) sel.clear();
    if (sel.size >= pick.max) return;
    sel.add(k);
  }
  sfx.pick();
  layout();
  pick?.changed();
}
let hold = null;
const box = $('cards');
$('table').addEventListener('pointerdown', (e) => { if (G?.gl && V?.pose?.kind === 'wash' && e.target.id === 'mjgl') hold = { x: e.clientX, y: e.clientY, moved: false }; });
box.addEventListener('pointerdown', (e) => {
  if (e.button || V?.kind !== 'mj') return;
  if (V.pose?.kind === 'wash') { if (G.gl || e.target.closest('.tile.loose')) hold = { x: e.clientX, y: e.clientY, moved: false }; return; }
  const b = e.target.closest('.tile.mine');
  if (!b) return;
  e.preventDefault();
  tap(Number(b.dataset.k));
});
box.addEventListener('click', (e) => { if (e.detail === 0) { const b = e.target.closest('.tile.mine'); if (b) tap(Number(b.dataset.k)); } });
box.addEventListener('pointerover', (e) => {
  if (e.pointerType !== 'mouse' || V?.kind !== 'mj') return;
  const k = Number(e.target.closest('.tile.mine')?.dataset.k ?? -1);
  if (k !== over) { over = k; layout(); }
});
addEventListener('pointermove', (e) => {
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
    p.x = clamp(p.x + dx * f + (chance() - 0.5) * 10, 30, G.W - 30);
    p.y = clamp(p.y + dy * f + (chance() - 0.5) * 10, 70, G.H - 130);
    p.rot += (chance() - 0.5) * 34;
  }
  $('table').style.setProperty('--t', '0.12s');
  layout();
});
const release = () => { if (hold?.moved) { sfx.clatter(); hooks.stir(); } hold = null; };
addEventListener('pointerup', release);
addEventListener('pointercancel', release);
