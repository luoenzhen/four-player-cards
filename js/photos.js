// 自己的照片：头像，还有印在 J、Q、K 和怪上的脸。
// 照片在浏览器里裁好、缩小，存在本机；只有开房间时才发给房间里的人。

import { FACES, SHOT, cardOf, drawCard, mini } from './art.js';
import { cardName } from './cards.js';
import { el, esc } from './view.js';

const KEY = 'four-player-cards-photos';
const DATA = /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/;
/** 别人发来的图只收小张的图片数据，别的一概不要。 */
export const cleanSrc = (s, max = 90000) => (typeof s === 'string' && s.length <= max && DATA.test(s) ? s : '');
export function cleanFaces(x) {
  const out = {};
  for (const k of FACES) {
    const src = cleanSrc(x?.[k]?.src);
    if (src) out[k] = { src, mode: x[k].mode === 'full' ? 'full' : 'head', print: x[k].print !== false };
  }
  return out;
}
export const album = { me: '', faces: {} };
try {
  const old = JSON.parse(localStorage.getItem(KEY) || '{}');
  album.me = cleanSrc(old.me, 24000);
  album.faces = cleanFaces(old.faces);
} catch { /* 没有存过 */ }

let ui = null;
export const setup = (x) => (ui = x);
function keep(what) {
  try { localStorage.setItem(KEY, JSON.stringify(album)); } catch { ui.toast('这个浏览器存不下了，照片只在这次有效'); }
  ui.changed(what);
}

function chooseFile() {
  return new Promise((ok) => {
    const f = el('input');
    f.type = 'file';
    f.accept = 'image/*';
    f.onchange = async () => {
      const file = f.files[0];
      if (!file) return ok(null);
      const url = URL.createObjectURL(file);
      const im = new Image();
      im.onload = () => { if (im.naturalWidth > 0 && im.naturalHeight > 0) ok(im); else im.onerror(); };
      im.onerror = () => { ui.toast('这张图打不开，换一张 JPG 或 PNG'); ok(null); };
      im.src = url;
    };
    f.oncancel = () => ok(null);
    f.click();
  });
}
const loadSrc = (src) => new Promise((ok) => { const im = new Image(); im.onload = () => ok(im); im.onerror = () => ok(null); im.src = src; });

export function open(asGuest) {
  const me = el('button', 'mine-pic', album.me ? '' : '选照片');
  me.setAttribute('aria-label', '头像');
  if (album.me) me.style.backgroundImage = `url("${album.me}")`;
  me.onclick = () => start('me', asGuest);
  const who = el('div', 'who');
  who.append(me, el('div', '', '<h3>头像</h3><p>打牌时显示在你的座位上。</p>'));
  const grid = el('div', 'album');
  for (const k of FACES) {
    const c = cardOf(k);
    const b = el('button', album.faces[k] ? 'has' : '');
    b.setAttribute('aria-label', cardName(c) + (album.faces[k] ? '，已换照片' : ''));
    b.append(mini(c, innerWidth < 760 ? 66 : 92));
    b.onclick = () => start(k, asGuest);
    grid.append(b);
  }
  const any = Object.keys(album.faces).length;
  ui.dialog([
    el('h2', '', '换上自己的照片'),
    who,
    el('div', '', `<h3>印到牌上</h3><p>点一张人头牌，把脸换成你想要的人。${asGuest ? '这个房间用的是房主那副牌，你的牌面等你自己开桌时用。' : '自己开房间时，朋友看到的也是这副牌。'}</p>`),
    grid,
    el('p', '', '照片只存在这个浏览器里，不会上传。开房间时，头像和牌面会直接发给房间里的人。用别人的照片，先问一声。'),
    ui.rowEnd(...(any ? [ui.act('牌面全部还原', () => { album.faces = {}; keep('faces'); open(asGuest); })] : []), ui.act('好了', ui.shut, true))
  ]);
}

async function start(key, asGuest) {
  const old = key === 'me' ? null : album.faces[key];
  const im = old ? await loadSrc(old.src) : await chooseFile();
  if (im) edit(key, im, old, asGuest);
}

function edit(key, image, old, asGuest) {
  const round = key === 'me';
  const joker = key === 'BJ' || key === 'SJ';
  const card = round ? null : cardOf(key);
  const same = round ? [] : joker ? ['BJ', 'SJ'] : FACES.filter((k) => k.length === 2 && k[1] === key[1] && k[0] !== 'B' && k !== 'SJ');
  const set = { mode: old?.mode || 'head', print: old?.print !== false, all: false };
  let im = image;
  let zoom = 1;
  let x = 0;
  let y = 0;
  const { w: W, h: H } = SHOT;
  const cover = () => Math.max(W / im.naturalWidth, H / im.naturalHeight);
  const fit = () => {
    const k = cover() * zoom;
    const mx = (im.naturalWidth * k - W) / 2;
    const my = (im.naturalHeight * k - H) / 2;
    x = Math.max(-mx, Math.min(mx, x));
    y = Math.max(-my, Math.min(my, y));
    return k;
  };
  const paint = (g, s) => {
    const k = fit() * s;
    g.imageSmoothingQuality = 'high';
    g.drawImage(im, (W / 2 + x) * s - (im.naturalWidth * k) / 2, (H / 2 + y) * s - (im.naturalHeight * k) / 2, im.naturalWidth * k, im.naturalHeight * k);
  };
  const centre = () => { zoom = 1; x = 0; y = im.naturalHeight > im.naturalWidth ? 1e6 : 0; if (y) { fit(); y -= Math.min(im.naturalHeight * cover() * 0.08, 60); } };
  if (!old) centre();

  const stage = el('canvas', 'stage');
  stage.width = W * 2;
  stage.height = H * 2;
  stage.tabIndex = 0;
  stage.setAttribute('role', 'img');
  stage.setAttribute('aria-label', '照片，拖动或用方向键把脸放进圈里');
  const proof = el('canvas', 'proof' + (round ? ' round' : ''));
  const range = el('input');
  range.type = 'range';
  range.min = 1;
  range.max = 5;
  range.step = 0.01;
  range.value = 1;

  const crop = () => {
    const c = el('canvas');
    if (round) {
      c.width = c.height = 128;
      const s = 128 / (SHOT.ry * 2);
      const g = c.getContext('2d');
      g.fillStyle = '#fff';
      g.fillRect(0, 0, 128, 128);
      g.translate(-(SHOT.x - SHOT.ry) * s, -(SHOT.y - SHOT.ry) * s);
      paint(g, s);
    } else {
      c.width = W;
      c.height = H;
      const g = c.getContext('2d');
      g.fillStyle = '#fff';
      g.fillRect(0, 0, W, H);
      paint(g, 1);
    }
    return c;
  };
  const data = () => { const c = crop(); let q = 0.86; let s = c.toDataURL('image/jpeg', q); while (s.length > (round ? 23000 : 85000) && q > 0.3) s = c.toDataURL('image/jpeg', (q -= 0.12)); return s; };
  let busy = false;
  let again = false;
  async function preview() {
    if (busy) { again = true; return; }
    busy = true;
    try {
      const c = round ? crop() : await drawCard(card, 480, { src: data(), mode: set.mode, print: set.print });
      proof.width = c.width;
      proof.height = c.height;
      proof.getContext('2d').drawImage(c, 0, 0);
    } finally { busy = false; if (again) { again = false; preview(); } }
  }
  const draw = () => {
    const g = stage.getContext('2d');
    g.clearRect(0, 0, stage.width, stage.height);
    paint(g, 2);
    g.save();
    g.beginPath();
    g.rect(0, 0, stage.width, stage.height);
    const [rx, ry] = round ? [SHOT.ry, SHOT.ry] : [SHOT.rx, SHOT.ry];
    g.ellipse(SHOT.x * 2, SHOT.y * 2, rx * 2, ry * 2, 0, 0, Math.PI * 2);
    g.fillStyle = 'rgba(6, 18, 16, 0.5)';
    g.fill('evenodd');
    g.beginPath();
    g.ellipse(SHOT.x * 2, SHOT.y * 2, rx * 2, ry * 2, 0, 0, Math.PI * 2);
    g.strokeStyle = '#f0b45a';
    g.lineWidth = 4;
    g.stroke();
    g.restore();
    preview();
  };
  const scale = (z) => { const a = Math.max(1, Math.min(5, z)); x *= a / zoom; y *= a / zoom; zoom = a; range.value = a; draw(); };
  range.oninput = () => scale(Number(range.value));
  const fingers = new Map();
  let gap = 0;
  stage.onpointerdown = (e) => { stage.setPointerCapture(e.pointerId); fingers.set(e.pointerId, [e.clientX, e.clientY]); gap = 0; };
  stage.onpointermove = (e) => {
    const p = fingers.get(e.pointerId);
    if (!p) return;
    const k = W / stage.clientWidth / fingers.size;
    x += (e.clientX - p[0]) * k;
    y += (e.clientY - p[1]) * k;
    fingers.set(e.pointerId, [e.clientX, e.clientY]);
    if (fingers.size === 2) {
      const [a, b] = [...fingers.values()];
      const d = Math.hypot(a[0] - b[0], a[1] - b[1]);
      if (gap) scale(zoom * (d / gap));
      gap = d;
    }
    draw();
  };
  stage.onpointerup = stage.onpointercancel = (e) => { fingers.delete(e.pointerId); gap = 0; };
  stage.addEventListener('wheel', (e) => { e.preventDefault(); scale(zoom * (e.deltaY < 0 ? 1.08 : 0.92)); }, { passive: false });
  stage.onkeydown = (e) => {
    const m = { ArrowLeft: [-6, 0], ArrowRight: [6, 0], ArrowUp: [0, -6], ArrowDown: [0, 6] }[e.key];
    if (m) { e.preventDefault(); x += m[0]; y += m[1]; draw(); }
  };

  const pickRow = (list, get, put) => {
    const t = el('div', 'tabs');
    const show = () => t.replaceChildren(...list.map(([name, v]) => { const b = el('button', '', name); b.type = 'button'; b.setAttribute('aria-pressed', get() === v); b.onclick = () => { put(v); show(); preview(); }; return b; }));
    show();
    return t;
  };
  const left = el('div');
  const label = el('label', '', '大小');
  label.append(range);
  left.append(stage, label);
  const right = el('div');
  right.append(proof);
  if (!round) {
    const who = joker ? '只换脸，留着帽子' : { K: '只换脸，留着王冠', Q: '只换脸，留着衣服', J: '只换脸，留着帽子' }[key[1]];
    right.append(
      pickRow([[who, 'head'], ['整幅照片', 'full']], () => set.mode, (v) => (set.mode = v)),
      pickRow([['印刷效果', true], ['原样', false]], () => set.print, (v) => (set.print = v)),
      pickRow([['只这一张', false], [joker ? '两张怪都换' : `四张 ${key[1]} 都换`, true]], () => set.all, (v) => (set.all = v))
    );
  }
  const box = el('div', 'edit');
  box.append(left, right);
  const actions = [];
  if (round ? album.me : album.faces[key]) {
    actions.push(ui.act('拿掉照片', () => { if (round) album.me = ''; else delete album.faces[key]; keep(round ? 'me' : 'faces'); open(asGuest); }));
  }
  actions.push(
    ui.act('换一张照片', async () => { const n = await chooseFile(); if (n) { im = n; centre(); range.value = 1; draw(); } }),
    ui.act('返回', () => open(asGuest)),
    ui.act('用这张', () => {
      if (round) album.me = data();
      else { const f = { src: data(), mode: set.mode, print: set.print }; for (const k of set.all ? same : [key]) album.faces[k] = { ...f }; }
      keep(round ? 'me' : 'faces');
      open(asGuest);
    }, true)
  );
  ui.dialog([el('div', '', `<h2>${round ? '头像' : esc(cardName(card))}</h2><p>拖动照片，把脸放进圈里。</p>`), box, ui.rowEnd(...actions)]);
  draw();
}
