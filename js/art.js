// 牌面。人头牌来自 1870 年前后的 Goodall & Son 真牌（img/，CC0），怪、黑桃 A 和牌背在这里画。
// 每张牌只在开头画一次：先画纸，再把油墨“印”上去，存成图片，桌上所有同样的牌共用。

import { SJ, BJ } from './cards.js';

const INK = { red: '#c4202d', black: '#15161b', navy: '#1c2654', blue: '#2c55a6', gold: '#e8b23c' };
// 坐标：牌宽 240、高 336，原点在正中。
const PIP = {
  s: 'M0-500c100 250 355 400 355 685a150 150 0 0 1-300 0 10 10 0 0 0-20 0c0 200 50 215 95 315h-260c45-100 95-115 95-315a10 10 0 0 0-20 0 150 150 0 0 1-300 0c0-285 255-435 355-685Z',
  h: 'M0-300c0-100 100-200 200-200s200 100 200 250C400 0 0 400 0 500 0 400-400 0-400-250c0-150 100-250 200-250S0-400 0-300Z',
  c: 'M30 150c5 235 55 250 100 350h-260c45-100 95-115 100-350a10 10 0 0 0-20 0 210 210 0 1 1-74-201 10 10 0 0 0 14-14 230 230 0 1 1 220 0 10 10 0 0 0 14 14 210 210 0 1 1-74 201 10 10 0 0 0-20 0Z',
  d: 'M-400 0C-350 0 0-450 0-500 0-450 350 0 400 0 350 0 0 450 0 500 0 450-350 0-400 0Z'
};
const GLYPH = {
  A: 'M-270 460h160m-90-10L0-460l200 910m-90 10h160m-390-330h240',
  2: 'M-225-225c-20-40 25-235 225-235s225 135 225 235c0 200-450 385-450 685h450V300',
  3: 'M-250-320v-140h450L-110-80c10-10 60-40 110-40 200 0 250 120 250 270 0 200-80 310-280 310s-230-160-230-160',
  4: 'M50 460h200m-100 0v-920l-450 635v25h570',
  5: 'M170-460h-345l-35 345s10-85 210-85c100 0 255 120 255 320S180 460-20 460s-235-175-235-175',
  6: 'M-250 100a250 250 0 0 1 500 0v110a250 250 0 0 1-500 0v-420A250 250 0 0 1 0-460c150 0 180 60 200 85',
  7: 'M-265-320v-140h530C135-200-90 100-90 460',
  8: 'M-1-50a205 205 0 1 1 2 0h-2a255 255 0 1 0 2 0Z',
  9: 'M250-100a250 250 0 0 1-500 0v-110a250 250 0 0 1 500 0v420A250 250 0 0 1 0 460c-150 0-180-60-200-85',
  10: 'M-260 460v-920M-50 0v-310a150 150 0 0 1 300 0v620a150 150 0 0 1-300 0Z',
  J: 'M50-460h200m-100 0v710a100 100 0 0 1-400 0v-30',
  Q: 'M-260 100c300 0 220 360 520 360M-175 0v-285a175 175 0 0 1 350 0v570a175 175 0 0 1-350 0Z',
  K: 'M-285-460h200m-100 0v920m-100 0h200M85-460h200m-100 20-355 595M85 460h200m-100-20L-10-70',
  O: 'M-230 0v-230a230 230 0 0 1 460 0v460a230 230 0 0 1-460 0Z',
  E: 'M-280-460H240v160M-180-460v920M-280 460H260v-170M-180 0H90M90-110v220',
  R: 'M-285-460H20a225 235 0 0 1 0 470h-205M-185-460v920M-285 460h200M85 460h200M170 440 0 20'
};
const ROWS = { 2: [1], 3: [1, 0], 4: [2], 5: [2, 0], 6: [2, 3], 7: [2, 3, 5], 8: [2, 3, 5, 6], 9: [2, 4, 0], 10: [2, 4, 7] };
function pips(n) {
  const X = 52.5;
  const kinds = {
    0: [[0, 0]], 1: [[0, -100.5]], 2: [[-X, -100.5], [X, -100.5]], 3: [[-X, 0], [X, 0]], 4: [[-X, -33.5], [X, -33.5]],
    5: [[0, -50.25]], 6: [[0, 50.25]], 7: [[0, -67]]
  };
  const out = [];
  for (const k of ROWS[n]) {
    for (const [x, y] of kinds[k]) {
      out.push([x, y]);
      if ([1, 2, 4, 7].includes(k)) out.push([-x, -y]);
    }
  }
  return out;
}
const letter = (r) => ({ 11: 'J', 12: 'Q', 13: 'K', 14: 'A' })[r] || String(r);
/** 这张牌的名字，也是照片存档用的键：hK、sJ、BJ、SJ。 */
export const keyOf = (c) => (c.s === 'j' ? (c.r === BJ ? 'BJ' : 'SJ') : c.s + letter(c.r));
export const cardOf = (k) => (k === 'BJ' ? { id: 0, r: BJ, s: 'j' } : k === 'SJ' ? { id: 0, r: SJ, s: 'j' } : { id: 0, s: k[0], r: { J: 11, Q: 12, K: 13 }[k.slice(1)] });
export const FACES = ['sK', 'hK', 'cK', 'dK', 'sQ', 'hQ', 'cQ', 'dQ', 'sJ', 'hJ', 'cJ', 'dJ', 'BJ', 'SJ'];
export const isRed = (c) => (c.s === 'j' ? c.r === BJ : c.s === 'h' || c.s === 'd');

const pip = (s, x, y, size, fill, turn, more = '') =>
  `<path transform="translate(${x} ${y})${turn ? ' rotate(180)' : ''} scale(${size / 1200})" d="${PIP[s]}" fill="${fill}" ${more}/>`;
const glyph = (g, x, y, size, ink, w = 100) =>
  `<path transform="translate(${x} ${y}) scale(${size / 1000})" d="${GLYPH[g]}" fill="none" stroke="${ink}" stroke-width="${w}" stroke-linecap="square" stroke-miterlimit="1.5"/>`;
const twice = (t) => t + `<g transform="rotate(180)">${t}</g>`;
const svg = (body, w, h, box = '-120 -168 240 336') =>
  `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="${box}">${body}</svg>`;

function inkOf(c) {
  const ink = isRed(c) ? INK.red : INK.black;
  if (c.s === 'j') return twice([...'JOKER'].map((l, i) => glyph(l, -102, -146 + i * 23, 20, ink, 125)).join(''));
  let out = twice(glyph(letter(c.r), -100, -135, 40, ink, c.r === 10 ? 92 : 108) + pip(c.s, -100, -98, 32, ink));
  if (c.r === 14) out += c.s === 's' ? bigSpade() : pip(c.s, 0, 0, 108, ink);
  else if (c.r <= 10) out += pips(c.r).map(([x, y]) => pip(c.s, x, y, 70, ink, y > 0)).join('');
  return out;
}
function bigSpade() {
  const b = INK.black;
  const leaf = 'M0 8C-10 2-13-9-5-17-7-8 0-6 0 2 0-6 7-8 5-17 13-9 10 2 0 8Z';
  const curl = (m) => `<g transform="scale(${m} 1)"><path d="M4 18C18 20 29 11 25 1 22-6 12-5 12 3 12 9 19 9 19 4M6 26C20 30 34 24 36 12" fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round"/><circle cx="36" cy="8" r="2.2" fill="#fff"/></g>`;
  return `${pip('s', 0, -4, 196, b, 0, `stroke="${b}" stroke-width="70" stroke-linejoin="round"`)}${pip('s', 0, -4, 196, b, 0, 'stroke="#fff" stroke-width="34" stroke-linejoin="round"')}
${pip('s', 0, -4, 176, 'none', 0, 'stroke="#fff" stroke-width="12"')}
<path d="${leaf}" transform="translate(0 -14) scale(1.5)" fill="#fff"/><path d="M0-62V-44M-6-50 0-58 6-50" fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round"/>${curl(1)}${curl(-1)}<circle cy="20" r="3.4" fill="#fff"/>`;
}

let jokerBody = '';
function jokerArt(big) {
  const s = `stroke="${INK.navy}" stroke-width="0.9" stroke-linejoin="round" stroke-linecap="round"`;
  const bell = (x, y, r = 5.4) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${INK.gold}" ${s}/><path d="M${x - r} ${y}h${2 * r}M${x} ${y + 1}v${r - 2}" fill="none" ${s}/>`;
  const cap = `<path d="M-40-84C-45-99-55-103-63-93-67-88-69-84-70-80-76-97-66-117-47-116-34-115-26-107-20-98Z" fill="${INK.blue}" ${s}/>
<path d="M36-84C40-100 50-105 58-96 62-91 64-87 66-83 71-101 60-119 42-117 30-115 21-107 16-98Z" fill="${INK.gold}" ${s}/>
<path d="M-41-83C-33-104-22-121-2-125 8-127 17-124 21-117 12-119 7-116 8-111 22-108 32-98 37-83 12-89-16-89-41-83Z" fill="${INK.red}" ${s}/>
<path d="M-24-101-19-95-13-101-19-107ZM-3-103 2-97 8-103 2-109ZM16-98 21-93 25-97 20-102Z" fill="#fff" ${s}/>
<path d="M-43-83C-17-91 14-91 39-83L37-74C12-81-16-81-41-74Z" fill="${INK.gold}" ${s}/>
<path d="M-34-81.5 -30-78M-22-84 -18-80.5M-10-85 -6-81.5M2-85 6-81.5M14-84 18-80.5M26-82 30-78.5" fill="none" ${s}/>
${bell(-70, -76)}${bell(66, -79)}${bell(23, -114, 5)}`;
  const half = `<g clip-path="url(#top)"><g clip-path="url(#nohat)"><g transform="translate(-82.4 -104.4) scale(.12677 .1304)">${jokerBody}</g></g>${bell(-75, -103, 5)}${bell(75, -103, 5)}${cap}</g>`;
  const words = [...'JOKER'].map((l, i) => glyph(l, (i - 2) * 16, 0, 13, INK.navy, 130)).join('');
  let t = `<defs><clipPath id="top"><path d="M-82.4-130.4H82.4V0H-82.4Z"/></clipPath><clipPath id="nohat"><path d="M-82.4-130.4H-56V-80H52V-130.4H82.4V0H-82.4Z"/></clipPath></defs>
${twice(half)}<path d="M-82.4-10.5H82.4V10.5H-82.4Z" fill="#f6e6bd" stroke="${INK.navy}"/><path d="M-82-7.6H82M-82 7.6H82" stroke="${INK.red}" stroke-width="1.2"/>${words}
<path d="M-60 0-53-4-46 0-53 4ZM46 0 53-4 60 0 53 4Z" fill="${INK.blue}"/><path d="M-82.4-130.4H82.4V130.4H-82.4Z" fill="none" stroke="${INK.navy}"/>`;
  if (!big) for (const [a, b] of [[INK.red, '#565963'], [INK.blue, '#9a9da6'], [INK.gold, '#dcdcd8'], ['#f6e6bd', '#ececea']]) t = t.replaceAll(a, b);
  return t;
}

function backArt() {
  const w = '#f7ead9';
  const lace = (x, y, r, n, m, k) => {
    let d = '';
    for (let p = 0; p < m; p++) {
      for (let i = 0; i <= 360; i += 2) {
        const a = (i * Math.PI) / 180;
        const q = r * (1 - k + k * Math.cos(n * a + (p * 2 * Math.PI) / m));
        d += (i ? 'L' : 'M') + (x + q * Math.cos(a)).toFixed(1) + ' ' + (y + q * Math.sin(a)).toFixed(1);
      }
    }
    return `<path d="${d}" fill="none" stroke="${w}" stroke-width=".55"/>`;
  };
  let field = '';
  for (let y = -150; y <= 150; y += 15) {
    for (let x = -105 + ((y / 15) % 2 ? 7.5 : 0); x <= 105; x += 15) {
      field += `<path d="M${x} ${y - 5.6}Q${x + 1.2} ${y - 1.2} ${x + 5.6} ${y} ${x + 1.2} ${y + 1.2} ${x} ${y + 5.6} ${x - 1.2} ${y + 1.2} ${x - 5.6} ${y} ${x - 1.2} ${y - 1.2} ${x} ${y - 5.6}Z"/>`;
    }
  }
  let grid = '';
  for (let i = -300; i <= 300; i += 15) grid += `M${i - 160}-160L${i + 160} 160M${i + 160}-160L${i - 160} 160`;
  let beads = '';
  for (let x = -90; x <= 90; x += 9) beads += `<circle cx="${x}" cy="-142.5" r="2.1"/><circle cx="${x}" cy="142.5" r="2.1"/>`;
  for (let y = -133; y <= 133; y += 8.87) beads += `<circle cx="-94.5" cy="${y}" r="2.1"/><circle cx="94.5" cy="${y}" r="2.1"/>`;
  const red = '#a01c2c';
  const rose = (x, y, r) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${red}" stroke="${w}" stroke-width="1.4"/>${lace(x, y, r - 2.5, 8, 6, 0.36)}${lace(x, y, r * 0.42, 6, 4, 0.4)}<circle cx="${x}" cy="${y}" r="${r * 0.13}" fill="${w}"/>`;
  return `<defs><clipPath id="in"><rect x="-88.5" y="-136.5" width="177" height="273" rx="5"/></clipPath></defs>
<rect x="-108" y="-156" width="216" height="312" rx="7" fill="${red}"/>
<rect x="-104" y="-152" width="208" height="304" rx="5" fill="none" stroke="${w}" stroke-width="2"/>
<rect x="-100.5" y="-148.5" width="201" height="297" rx="4" fill="none" stroke="${w}" stroke-width=".7"/><g fill="${w}">${beads}</g>
<rect x="-88.5" y="-136.5" width="177" height="273" rx="5" fill="none" stroke="${w}" stroke-width="1.3"/>
<g clip-path="url(#in)"><path d="${grid}" stroke="${w}" stroke-width=".5" opacity=".75"/><g fill="${w}">${field}</g>
${rose(0, 0, 58)}${rose(0, -92, 26)}${rose(0, 92, 26)}${rose(-88, -136, 34)}${rose(88, -136, 34)}${rose(-88, 136, 34)}${rose(88, 136, 34)}</g>`;
}

// ---------- 上墨 ----------
const images = new Map();
function picture(src) {
  if (!images.has(src)) {
    images.set(src, new Promise((ok, no) => {
      const im = new Image();
      im.onload = () => ok(im);
      im.onerror = () => { images.delete(src); no(new Error('图片没有载入：' + src.slice(0, 60))); };
      im.src = src;
    }));
  }
  return images.get(src);
}
/** 只画一次的图不留着：每张留着的 SVG 在手机上都要占一两兆。 */
const once = (src) => new Promise((ok, no) => {
  const im = new Image();
  im.onload = () => ok(im);
  im.onerror = () => no(new Error('图片没有载入：' + src.slice(0, 60)));
  im.src = src;
});
const fromSvg = (t) => once('data:image/svg+xml,' + encodeURIComponent(t));
/** 画布用完马上缩到零。等浏览器自己回收的话，手机可能先因为内存不够把页面关了。 */
const free = (...list) => { for (const c of list) if (c?.getContext) c.width = c.height = 0; };
const canvas = (w, h) => Object.assign(document.createElement('canvas'), { width: Math.round(w), height: Math.round(h) });
const file = (name) => new URL('../img/' + name, import.meta.url).href;

const papers = new Map();
/** 纸：暖白底、细小的纤维、压出来的布纹。 */
function paper(W) {
  if (papers.has(W)) return papers.get(W);
  const c = canvas(W, W * 1.4);
  const g = c.getContext('2d');
  g.fillStyle = '#fdfcf8';
  g.fillRect(0, 0, c.width, c.height);
  const d = g.getImageData(0, 0, c.width, c.height);
  const step = Math.max(3, W / 76);
  let seed = 7;
  for (let i = 0; i < d.data.length; i += 4) {
    const x = (i / 4) % c.width;
    const y = Math.floor(i / 4 / c.width);
    seed = (seed * 16807) % 2147483647;
    const weave = Math.sin((x * 2 * Math.PI) / step) * Math.sin((y * 2 * Math.PI) / step);
    const v = weave * 3.2 + ((seed & 255) / 255 - 0.5) * 5;
    d.data[i] += v;
    d.data[i + 1] += v;
    d.data[i + 2] += v;
  }
  g.putImageData(d, 0, 0);
  papers.set(W, c);
  return c;
}

// 每张人头牌的脸在哪（牌的坐标）：中心、半宽、半高。
const at = (x, y, rx, ry) => ({ x: -82.4 + x * 12.677, y: -129.4 + y * 13.04, rx: rx * 13.9, ry: ry * 14.3 });
const HEAD = {
  sK: at(8.3, 4.15, 1.75, 1.85), hK: at(5.65, 3.75, 1.65, 1.75), cK: at(6.05, 3.85, 1.65, 1.8), dK: at(6.0, 3.75, 1.6, 1.8),
  sQ: at(4.6, 2.35, 1.6, 1.95), hQ: at(6.35, 2.4, 1.6, 1.95), cQ: at(5.3, 2.6, 1.55, 1.95), dQ: at(5.65, 2.75, 1.6, 2),
  sJ: at(8.0, 3.45, 1.55, 1.7), hJ: at(7.0, 3.3, 1.5, 1.7), cJ: at(5.2, 3.45, 1.6, 1.85), dJ: at(7.6, 3.7, 1.6, 1.8),
  BJ: at(5.2, 5.75, 1.65, 1.8), SJ: at(5.2, 5.75, 1.65, 1.8)
};
/** 存下来的照片是 360×285，脸在这个椭圆里。 */
export const SHOT = { w: 360, h: 285, x: 180, y: 136, rx: 84, ry: 103 };

/** 让照片像印在牌上：颜色压淡一点，暗的地方变成一道道细线。 */
function print(src, w, h, line) {
  const c = canvas(w, h);
  const g = c.getContext('2d', { willReadFrequently: true });
  g.imageSmoothingQuality = 'high';
  g.drawImage(src, 0, 0, c.width, c.height);
  const d = g.getImageData(0, 0, c.width, c.height);
  const p = d.data;
  let lo = 255;
  let hi = 0;
  const lum = (i) => p[i] * 0.3 + p[i + 1] * 0.59 + p[i + 2] * 0.11;
  for (let i = 0; i < p.length; i += 40) { const l = lum(i); lo = Math.min(lo, l); hi = Math.max(hi, l); }
  const span = Math.max(60, hi - lo);
  for (let i = 0; i < p.length; i += 4) {
    const x = (i / 4) % c.width;
    const y = Math.floor(i / 4 / c.width);
    const l = Math.min(1, Math.max(0, (lum(i) - lo) / span));
    const wave = 0.5 + 0.5 * Math.sin(((y + Math.sin(x / (line * 5)) * line) * 2 * Math.PI) / line);
    const ink = Math.min(1, Math.max(0, ((1 - l) * 1.12 - 0.34 - wave * 0.6) * 4)) * 0.66;
    for (const [k, warm, navy] of [[0, 255, 28], [1, 244, 38], [2, 228, 84]]) {
      const soft = p[i + k] * 0.68 + (120 + l * 135) * (warm / 255) * 0.32;
      p[i + k] = (soft * 0.8 + warm * 0.2 + 10) * (1 - ink) + navy * ink;
    }
  }
  g.putImageData(d, 0, 0);
  return c;
}

/** 画一张牌。photo: { src, mode: 'head' | 'full', print }。 */
export async function drawCard(c, W, photo) {
  const key = keyOf(c);
  const H = Math.round(W * 1.4);
  const k = W / 240;
  const ink = canvas(W, H);
  const g = ink.getContext('2d');
  g.imageSmoothingQuality = 'high';
  g.fillStyle = '#fff';
  g.fillRect(0, 0, W, H);
  const frame = [37.6 * k, 37.6 * k, 164.8 * k, 260.8 * k];
  const full = photo?.mode === 'full';
  if (HEAD[key] && !full) {
    if (c.s === 'j') g.drawImage(await fromSvg(svg(jokerArt(c.r === BJ), W * 2, H * 2)), 0, 0, W, H);
    else g.drawImage(await once(file(key + '.svg')), ...frame);
  }
  if (photo && HEAD[key]) {
    const im = await picture(photo.src);
    const box = HEAD[key];
    const zoom = full ? (164.8 * k) / SHOT.w : (box.ry * k) / SHOT.ry;
    const [w, h] = [SHOT.w * zoom, SHOT.h * zoom];
    const shot = photo.print === false ? im : print(im, w * 2, h * 2, Math.max(3, W / 90));
    g.save();
    g.translate(W / 2, H / 2);
    for (let i = 0; i < 2; i++) {
      g.save();
      g.rotate(i * Math.PI);
      g.beginPath();
      if (full) {
        g.rect(-82.4 * k, -130.4 * k, 164.8 * k, 130.4 * k);
        g.clip();
        g.drawImage(shot, -82.4 * k, -130.4 * k, w, h);
      } else {
        g.ellipse(box.x * k, box.y * k, box.rx * k, box.ry * k, 0, 0, Math.PI * 2);
        g.save();
        g.clip();
        g.drawImage(shot, box.x * k - SHOT.x * zoom, box.y * k - SHOT.y * zoom, w, h);
        g.restore();
        g.strokeStyle = INK.navy;
        g.lineWidth = Math.max(0.8, k * 0.9);
        g.stroke();
      }
      g.restore();
    }
    g.restore();
    if (shot !== im) free(shot);
    if (full) {
      const mark = c.s === 'j' ? '' : twice(pip(c.s, -62, -109, 44, isRed(c) ? INK.red : INK.black, 0, 'stroke="#fff" stroke-width="110" paint-order="stroke" stroke-linejoin="round"'));
      g.drawImage(await fromSvg(svg(`<path d="M-82.4-130.4H82.4V130.4H-82.4ZM-82.4 0H82.4" fill="none" stroke="${INK.navy}" stroke-width="1.2"/>${mark}`, W * 2, H * 2)), 0, 0, W, H);
    }
  }
  g.globalCompositeOperation = 'multiply';
  g.drawImage(await fromSvg(svg(inkOf(c), W * 2, H * 2)), 0, 0, W, H);
  const out = press(ink, W, H);
  free(ink);
  return out;
}
function press(ink, W, H) {
  const out = canvas(W, H);
  const g = out.getContext('2d');
  g.drawImage(paper(W), 0, 0);
  g.globalCompositeOperation = 'multiply';
  g.drawImage(ink, 0, 0);
  // 油墨薄一点，纸面有一道柔光
  g.globalCompositeOperation = 'source-over';
  const s = g.createLinearGradient(0, 0, W, H);
  s.addColorStop(0, 'rgba(255,255,255,0.13)');
  s.addColorStop(0.38, 'rgba(255,255,255,0.03)');
  s.addColorStop(0.46, 'rgba(255,255,255,0.1)');
  s.addColorStop(0.56, 'rgba(255,255,255,0.02)');
  s.addColorStop(1, 'rgba(60,40,20,0.06)');
  g.fillStyle = s;
  g.fillRect(0, 0, W, H);
  return out;
}

// ---------- 供桌面使用 ----------
// 手机上的牌最宽不到 84，按这个大小画就够清楚，比按电脑的大小省一半多
const phone = Math.min(globalThis.innerWidth || 999, globalThis.innerHeight || 999) < 600;
const SIZE = Math.min(420, Math.max(240, Math.round((phone ? 84 : 126) * Math.min(3, globalThis.devicePixelRatio || 1))));
const urls = new Map();
const making = new Map();
let deck = {};
const blobUrl = (cv) => new Promise((ok) => cv.toBlob((b) => ok(URL.createObjectURL(b)), 'image/webp', 0.94));
const show = (key) => { for (const e of document.querySelectorAll(`[data-face="${key}"]`)) e.style.backgroundImage = `url("${urls.get(key)}")`; };

async function make(c) {
  const key = keyOf(c);
  const turn = (making.get(key) || 0) + 1;
  making.set(key, turn);
  let cv;
  try { cv = await drawCard(c, SIZE, deck[key]); } catch (e) { if (!deck[key]) throw e; cv = await drawCard(c, SIZE); }
  const url = await blobUrl(cv);
  free(cv);
  if (making.get(key) !== turn) return URL.revokeObjectURL(url);
  const im = new Image();
  im.src = url;
  await new Promise((ok) => (im.onload = im.onerror = ok));
  const old = urls.get(key);
  urls.set(key, url);
  images.set('keep:' + key, im);
  show(key);
  if (old) setTimeout(() => URL.revokeObjectURL(old), 2000);
}
async function begin() {
  const back = await (async () => {
    const cv = canvas(SIZE, SIZE * 1.4);
    const g = cv.getContext('2d');
    g.fillStyle = '#fff';
    g.fillRect(0, 0, cv.width, cv.height);
    g.imageSmoothingQuality = 'high';
    g.drawImage(await fromSvg(svg(backArt(), SIZE * 2, SIZE * 2.8)), 0, 0, cv.width, cv.height);
    const out = press(cv, SIZE, Math.round(SIZE * 1.4));
    free(cv);
    return out;
  })();
  document.documentElement.style.setProperty('--back', `url("${await blobUrl(back)}")`);
  free(back);
  const t = await (await fetch(file('joker.svg'))).text();
  jokerBody = t.slice(t.indexOf('>') + 1, t.lastIndexOf('</svg>'));
  const all = [];
  for (const s of 'shcd') for (let r = 14; r >= 2; r--) all.push({ s, r });
  all.push({ s: 'j', r: BJ }, { s: 'j', r: SJ });
  // 十几张一组，别把页面卡住
  for (let i = 0; i < all.length; i += 9) await Promise.all(all.slice(i, i + 9).map((c) => make(c).catch((e) => console.warn(e))));
}
export const ready = begin().catch((e) => console.error(e));

/** 换上一组照片（键见 FACES）；只重画有变化的牌。 */
export async function useDeck(faces) {
  const old = deck;
  deck = { ...faces };
  await ready;
  await Promise.all(FACES.filter((k) => JSON.stringify(old[k]) !== JSON.stringify(deck[k])).map((k) => make(cardOf(k)).catch((e) => console.warn(e))));
}

export function paintFace(el, c) {
  const key = keyOf(c);
  el.dataset.face = key;
  if (urls.has(key)) el.style.backgroundImage = `url("${urls.get(key)}")`;
}
/** 静态小牌，用在提示、结算和大厅里。 */
export function mini(c, w) {
  const box = document.createElement('span');
  box.className = 'mini';
  box.style.setProperty('--k', w / 100);
  const face = document.createElement('span');
  face.className = 'face';
  paintFace(face, c);
  box.append(face);
  return box;
}
export const suitIcon = (s) => `<svg class="suit" viewBox="-600 -600 1200 1200" aria-hidden="true"><path d="${PIP[s]}" fill="${s === 'h' || s === 'd' ? '#FF7A7F' : '#F3EEE2'}"/></svg>`;
