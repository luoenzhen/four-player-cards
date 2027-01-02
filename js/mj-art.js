// 麻将牌面。万筒条和字牌的图案来自 FluffyStuff（CC0），花牌、白板和牌背在这里画。
// 每种牌画一次：象牙白的底，图案像刻进去再上色，存成图片给所有同样的牌用。
import { lang } from './i18n.js';

const W = 60;
const H = 80;
const K = Math.min(4, Math.max(2.6, (globalThis.devicePixelRatio || 1) * 1.7));
let art = null;

const petal = (x, y, r, n, len, wide, fill, more = '') => Array.from({ length: n }, (_, i) =>
  `<ellipse cx="${x}" cy="${y - r}" rx="${wide}" ry="${len}" fill="${fill}" transform="rotate(${(i * 360) / n} ${x} ${y})" ${more}/>`).join('');
const line = (d, c, w) => `<path d="${d}" fill="none" stroke="${c}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`;
const fill = (d, c, more = '') => `<path d="${d}" fill="${c}" ${more}/>`;
const RED = '#b93c3c';
const GREEN = '#0b5a2a';
const BLUE = '#19328c';
const blossom = (x, y, r, c) => petal(x, y, r * 0.62, 5, r * 0.5, r * 0.44, c) + `<circle cx="${x}" cy="${y}" r="${r * 0.26}" fill="#f2c14b"/>`;
const leaf = (x, y, len, turn, c = GREEN, w = 0.17) => `<path d="M0 0C${len * 0.3} ${-len * w} ${len * 0.7} ${-len * w} ${len} 0 ${len * 0.7} ${len * w} ${len * 0.3} ${len * w} 0 0Z" fill="${c}" transform="translate(${x} ${y}) rotate(${turn})"/>`;
const PICTURE = {
  春: () => line('M250 170C190 180 120 230 60 350', '#6b4527', 9) + line('M150 236C140 210 120 196 96 186', '#6b4527', 6) + line('M110 284C140 290 170 310 196 340', '#6b4527', 5) +
    [[226, 176, 26], [168, 222, 30], [96, 188, 26], [118, 288, 24], [198, 336, 28]].map((b) => blossom(...b, '#d9607c')).join('') + leaf(190, 200, 46, 40) + leaf(82, 318, 50, -10) + leaf(140, 296, 40, 80),
  夏: () => fill('M52 330C90 296 210 296 250 330 210 360 90 360 52 330Z', GREEN) + line('M150 316C150 290 150 280 150 262', GREEN, 8) +
    fill('M150 268C104 262 72 232 62 196 96 200 118 214 130 230 126 200 134 172 150 150 166 172 174 200 170 230 182 214 204 200 238 196 228 232 196 262 150 268Z', '#d9607c') +
    fill('M150 268C130 246 122 214 130 190 142 206 148 230 150 268ZM150 268C170 246 178 214 170 190 158 206 152 230 150 268Z', '#f0a9b8') + line('M80 330C120 322 180 322 220 330', '#3f8d5c', 4),
  秋: () => line('M150 372V270', '#8a4a1e', 9) + fill('M150 140 168 186 206 164 196 212 252 208 220 244 244 272 190 268 172 300 150 276 128 300 110 268 56 272 80 244 48 208 104 212 94 164 132 186Z', '#c8461f') +
    line('M150 272V170M150 262 206 222M150 262 94 222M150 270 200 262M150 270 100 262', '#f0b46a', 4),
  冬: () => [0, 60, 120].map((a) => `<g transform="rotate(${a} 150 256)">${line('M150 156V356M150 186 128 166M150 186 172 166M150 326 128 346M150 326 172 346M150 214 134 200M150 214 166 200M150 298 134 312M150 298 166 312', '#2b62a8', 9)}</g>`).join('') + '<circle cx="150" cy="256" r="13" fill="#2b62a8"/>',
  梅: () => line('M66 372C96 320 120 300 136 256 146 226 176 196 232 176', '#5a3a22', 12) + line('M132 268C108 250 90 226 84 196', '#5a3a22', 7) + line('M116 306C150 306 190 300 220 276', '#5a3a22', 6) +
    [[84, 188, 28], [150, 226, 30], [222, 180, 28], [218, 274, 30], [104, 316, 24]].map((b) => blossom(...b, '#c93a4b')).join(''),
  兰: () => line('M146 364C130 290 96 230 48 206', GREEN, 13) + line('M150 364C146 280 150 220 178 160', GREEN, 13) + line('M154 364C170 300 210 262 258 250', GREEN, 13) + line('M144 364C120 320 90 300 56 298', GREEN, 10) + line('M156 364C180 330 210 320 244 322', GREEN, 10) +
    [[112, 172], [216, 206]].map(([x, y]) => [-90, -30, 30, 150, 210].map((a) => leaf(x, y, 40, a, '#7a4aa0', 0.24)).join('') + `<circle cx="${x}" cy="${y}" r="7" fill="#f2c14b"/>`).join(''),
  竹: () => [[104, 0], [190, 26]].map(([x, d]) => [0, 1, 2].map((i) => `<rect x="${x - 13}" y="${156 + d + i * 70}" width="26" height="${Math.min(64, 372 - 156 - d - i * 70)}" rx="7" fill="#1d7a3e"/>`).join('')).join('') +
    leaf(118, 220, 74, -34) + leaf(118, 222, 64, 6) + leaf(92, 290, 62, 200) + leaf(92, 292, 56, 160) + leaf(204, 246, 60, -40) + leaf(204, 250, 56, 14) + leaf(178, 180, 56, 200),
  菊: () => line('M150 372C150 340 150 320 150 290', GREEN, 10) + leaf(150, 350, 80, -24, GREEN, 0.24) + leaf(150, 356, 80, 204, GREEN, 0.24) +
    petal(150, 232, 52, 18, 30, 10, '#e2a21c') + petal(150, 232, 32, 14, 24, 9, '#f0bf3d') + petal(150, 232, 14, 9, 15, 7, '#d98d12') + '<circle cx="150" cy="232" r="9" fill="#a8620a"/>'
};
function faceArt(t) {
  if (t < 33) return art.faces[t];
  if (t === 33) return '<g fill="none" stroke="#19328c"><rect x="42" y="46" width="216" height="308" rx="16" stroke-width="13"/><rect x="66" y="70" width="168" height="260" rx="8" stroke-width="5"/></g>';
  const i = t - 34;
  const ch = '春夏秋冬梅兰竹菊'[i];
  const ink = i < 4 ? RED : BLUE;
  return `<path d="${art.words[ch]}" transform="translate(180 32) scale(.86)" fill="${ink}"/>${PICTURE[ch]()}<g fill="${ink}">${Array.from({ length: (i % 4) + 1 }, (_, n) => `<circle cx="${44 + n * 24}" cy="66" r="8.5"/>`).join('')}</g>`;
}
/** 英文界面在牌角印上数字和字母，不认识汉字也能打。 */
const corner = (t) => (lang() !== 'en' || t >= 34 ? '' : `<text x="2" y="62" font-family="Georgia, 'Times New Roman', serif" font-weight="700" font-size="80" fill="${t < 27 ? '#3b3a36' : ['#19328c', '#19328c', '#19328c', '#19328c', RED, GREEN, '#19328c'][t - 27]}">${t < 27 ? (t % 9) + 1 : 'ESWNRGB'[t - 27]}</text>`);
const small = (t, body) => (lang() === 'en' && t < 34 ? `<g transform="translate(${t < 9 || t >= 27 ? 24 : 21} ${t < 9 || t >= 27 ? 46 : 54}) scale(${t < 9 || t >= 27 ? 0.88 : 0.86})">${body}</g>${corner(t)}` : body);
const load = (src) => new Promise((ok, no) => { const im = new Image(); im.onload = () => ok(im); im.onerror = no; im.src = src; });
const svg = (body, dy = 0, more = '') => `data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="${W * K}" height="${H * K}" viewBox="0 0 300 400"><g transform="translate(18 ${24 + dy}) scale(.88)" ${more}>${body}</g></svg>`)}`;
const urls = new Array(42).fill('');
const keep = [];
async function make(t) {
  const c = Object.assign(document.createElement('canvas'), { width: Math.round(W * K), height: Math.round(H * K) });
  const g = c.getContext('2d');
  const l = g.createLinearGradient(0, 0, c.width * 0.5, c.height);
  l.addColorStop(0, '#fffdf6');
  l.addColorStop(0.55, '#f8f3e6');
  l.addColorStop(1, '#efe8d6');
  g.fillStyle = l;
  g.fillRect(0, 0, c.width, c.height);
  const im = await load(svg(small(t, faceArt(t))));
  // 刻痕：下沿一道亮、上沿一道暗，再上色
  const cut = document.createElement('canvas');
  cut.width = c.width;
  cut.height = c.height;
  const q = cut.getContext('2d');
  const edge = (color, dy, alpha) => {
    q.globalCompositeOperation = 'source-over';
    q.clearRect(0, 0, cut.width, cut.height);
    q.drawImage(im, 0, dy, cut.width, cut.height);
    q.globalCompositeOperation = 'source-in';
    q.fillStyle = color;
    q.fillRect(0, 0, cut.width, cut.height);
    g.globalAlpha = alpha;
    g.drawImage(cut, 0, 0);
    g.globalAlpha = 1;
  };
  edge('#ffffff', K * 0.7, 0.95);
  edge('#4a4030', -K * 0.45, 0.35);
  g.drawImage(im, 0, 0, c.width, c.height);
  const url = await new Promise((ok) => c.toBlob((b) => ok(URL.createObjectURL(b)), 'image/webp', 0.94));
  c.width = c.height = cut.width = cut.height = 0; // 画布马上还回去，别等浏览器慢慢收
  keep[t] = await load(url);
  const old = urls[t];
  urls[t] = url;
  if (old) setTimeout(() => URL.revokeObjectURL(old), 2000);
  for (const e of document.querySelectorAll(`[data-tile="${t}"]`)) e.style.backgroundImage = `url("${url}")`;
}
/** 立体桌子用的一整张图：8 列 6 行，底是透明的，只有刻上去的颜色。 */
export async function atlas(size = 2048) {
  await readyArt();
  const [w, h] = [size / 8, size / 6];
  const c = Object.assign(document.createElement('canvas'), { width: size, height: size });
  const g = c.getContext('2d');
  await Promise.all(Array.from({ length: 42 }, async (_, t) => {
    const im = await load(svg(small(t, faceArt(t))));
    g.drawImage(im, (t % 8) * w, Math.floor(t / 8) * h, w, h);
  }));
  return c;
}
let fetching = null;
const readyArt = () => (fetching ||= fetch(new URL('../img/tiles.json', import.meta.url)).then((r) => r.json()).then((a) => (art = a)).catch((e) => { fetching = null; throw e; }));
/** 换语言以后重画。 */
export async function redrawTiles() { going = null; await readyTiles(); }
let going = null;
export const readyTiles = () => (going ||= (async () => {
  await readyArt();
  for (let t = 0; t < 42; t += 7) await Promise.all(Array.from({ length: 7 }, (_, i) => make(t + i)));
})().catch((e) => { console.error(e); going = null; }));
export function paintTile(e, t) {
  readyTiles();
  if (e.dataset.tile === String(t)) return;
  e.dataset.tile = t;
  e.style.backgroundImage = urls[t] ? `url("${urls[t]}")` : '';
}
/** 一张小牌，用在按钮、听牌和结算里。w 是宽度。 */
export function tileMini(t, w = 26, cls = '') {
  const b = document.createElement('span');
  b.className = 'mj-mini ' + cls;
  b.style.setProperty('--w', w + 'px');
  if (t >= 0) paintTile(b, t);
  else b.classList.add('down');
  return b;
}
