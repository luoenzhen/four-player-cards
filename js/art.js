// 牌面：花色、点子和人头像都是这里画的 SVG，点数用网页字体叠在上面。

import { SJ, BJ, rankName } from './cards.js';

const SUIT = {
  h: 'M12 21.5C5 15.5 2 11.8 2 7.8 2 4.7 4.3 2.5 7 2.5 9.2 2.5 11 3.8 12 5.8 13 3.8 14.8 2.5 17 2.5 19.7 2.5 22 4.7 22 7.8 22 11.8 19 15.5 12 21.5Z',
  s: 'M12 2C9 6.5 2.5 10 2.5 14.8 2.5 17.6 4.6 19.4 7 19.4 8.8 19.4 10.3 18.5 11.2 17 11 19.5 10 21.2 8.2 22L15.8 22C14 21.2 13 19.5 12.8 17 13.7 18.5 15.2 19.4 17 19.4 19.4 19.4 21.5 17.6 21.5 14.8 21.5 10 15 6.5 12 2Z',
  d: 'M12 1.5C14 5.5 17 9 20.5 12 17 15 14 18.5 12 22.5 10 18.5 7 15 3.5 12 7 9 10 5.5 12 1.5Z',
  c: 'M12 2A4.6 4.6 0 0 1 15.7 9.4 4.8 4.8 0 1 1 12.9 16.6C13.1 19.4 14 21.2 15.8 22L8.2 22C10 21.2 10.9 19.4 11.1 16.6A4.8 4.8 0 1 1 8.3 9.4 4.6 4.6 0 0 1 12 2Z'
};
const RED = '#C01F2E';
const BLACK = '#17191F';
export const isRed = (c) => (c.s === 'j' ? c.r === BJ : c.s === 'h' || c.s === 'd');

const [L, M, R] = [33, 50, 67];
const both = (ys) => ys.flatMap((y) => [[L, y], [R, y]]);
const PIPS = {
  2: [[M, 28], [M, 112]], 3: [[M, 28], [M, 70], [M, 112]], 4: both([28, 112]), 5: [...both([28, 112]), [M, 70]],
  6: both([28, 70, 112]), 7: [...both([28, 70, 112]), [M, 49]], 8: [...both([28, 70, 112]), [M, 49], [M, 91]],
  9: [...both([28, 56, 84, 112]), [M, 70]], 10: [...both([28, 56, 84, 112]), [M, 42], [M, 98]]
};
const pip = (s, x, y, size, fill, turn) =>
  `<g transform="translate(${x} ${y}) rotate(${turn ? 180 : 0}) scale(${size / 24}) translate(-12 -12)"><path d="${SUIT[s]}" fill="${fill}"/></g>`;

const COURT = {
  13: { crown: 'M17 14L14 3 21 8 28 1 35 8 42 3 39 14Z', cf: '#E3AE35', hair: 'M20 15C15 19 15 26 18 31L22 30 22 15ZM36 15C41 19 41 26 38 31L34 30 34 15Z', beard: 'M20 24C20 36 26 41 28 41 30 41 36 36 36 24 34 28 31 27 28 26.5 25 27 22 28 20 24ZM26 28.4L30 28.4 28 30Z', hf: '#8C5A33', item: 'M48 46L48 5M44 37L52 37' },
  12: { crown: 'M18 14L16 6 22 9 28 3 34 9 40 6 38 14Z', cf: '#E3AE35', hair: 'M20 15C13 20 13 32 17 38L23 34 22 15ZM36 15C43 20 43 32 39 38L33 34 34 15Z', beard: '', hf: '#C98A2C', item: 'M8 46L8 26M8 26C2 24 4 17 8 20 12 17 14 24 8 26M8 38L12 35' },
  11: { crown: 'M17 14C16 6 23 4 30 4 38 4 41 9 39 14ZM37 8C43 6 47 5 50 1 51 8 46 12 39 12Z', cf: '#2A4C8C', hair: 'M20 15C15 19 14 27 17 32 20 33 22 31 22 28L22 15ZM36 15C41 19 42 27 39 32 36 33 34 31 34 28L34 15Z', beard: '', hf: '#D9A441', item: 'M8 48L8 6 4 13M8 6L12 13' }
};
function court(c, ink) {
  const a = COURT[c.r];
  const robe = isRed(c) ? '#B3202A' : '#2A4C8C';
  const trim = isRed(c) ? '#2A4C8C' : '#B3202A';
  const half = `<path d="${a.item}" fill="none" stroke="#22314F" stroke-width="1.6"/>
<path d="M2 56L3 46C6 37 16 34 22 32L34 32C40 34 50 37 53 46L54 56Z" fill="${robe}" stroke="#1B2233" stroke-width=".8"/>
<path d="M11 38L17 56 22 56 17 35ZM45 38L39 56 34 56 39 35Z" fill="#E3AE35"/>
<path d="M22 32L28 56 34 32Z" fill="${trim}" stroke="#1B2233" stroke-width=".6"/>
<path d="M25 40L31 40M26 45L30 45M27 50L29 50" stroke="#E3AE35" stroke-width="1.4"/>
<path d="${a.hair}" fill="${a.hf}" stroke="#1B2233" stroke-width=".6"/>
<path d="M20 20C20 13 36 13 36 20 36 28 32 33 28 33 24 33 20 28 20 20Z" fill="#F7E0C8" stroke="#1B2233" stroke-width=".7"/>
<path d="${a.beard}" fill="${a.hf}" stroke="#1B2233" stroke-width=".5"/>
<path d="M22.5 19.5L26 19M30 19L33.5 19.5M28 21L27 25 28.6 25" fill="none" stroke="#1B2233" stroke-width=".8"/>
<path d="M23.4 21.6L25.4 21.6M30.6 21.6L32.6 21.6" stroke="#1B2233" stroke-width="1.5"/>
<path d="M26 28L30 28" stroke="#B3202A" stroke-width="1.4"/>
<path d="${a.crown}" fill="${a.cf}" stroke="#1B2233" stroke-width=".8"/>
<path d="M17 13L39 13 39 16 17 16Z" fill="${trim}" stroke="#1B2233" stroke-width=".6"/>${pip(c.s, 9, 9, 12, ink)}`;
  return `<rect x="22" y="14" width="56" height="112" fill="#FFFEFA" stroke="#22314F" stroke-width=".8"/>
<svg x="22" y="14" width="56" height="56" viewBox="0 0 56 56">${half}</svg>
<g transform="rotate(180 50 70)"><svg x="22" y="14" width="56" height="56" viewBox="0 0 56 56">${half}</svg></g>`;
}
function joker(big) {
  const [a, b, c] = big ? [RED, '#2A4C8C', '#E3AE35'] : ['#2B2E36', '#8B8F99', '#E9E7E0'];
  return `<svg x="22" y="20" width="60" height="100" viewBox="0 0 60 100" stroke="#1B2233">
<path d="M10 74L16 67 22 75 30 67 38 75 44 67 50 74 46 90 38 81 30 95 22 81 14 90Z" fill="${b}"/>
<path d="M14 42C3 35 1 21 7 12 14 15 20 20 23 27 23 15 26 7 30 3 34 7 37 15 37 27 40 20 46 15 53 12 59 21 57 35 46 42Z" fill="${a}"/>
<path d="M23 27C23 15 26 7 30 3 34 7 37 15 37 27L35 42 25 42Z" fill="${b}" stroke-width=".8"/>
<path d="M18 50C18 42 42 42 42 50 42 62 36 70 30 70 24 70 18 62 18 50Z" fill="#F7E0C8"/>
<path d="M13 39L47 39 47 46 13 46Z" fill="${c}" stroke-width=".8"/>
<path d="M23 50L25.5 53.5 23 57 20.5 53.5ZM37 50L39.5 53.5 37 57 34.5 53.5Z" fill="${a}" stroke="none"/>
<path d="M23 61C26 66 34 66 37 61 34 63 26 63 23 61Z" fill="${a}" stroke-width=".6"/>
<circle cx="7" cy="12" r="4" fill="${c}"/><circle cx="30" cy="4" r="3.4" fill="${c}"/><circle cx="53" cy="12" r="4" fill="${c}"/><circle cx="30" cy="95" r="3.4" fill="${c}"/></svg>`;
}

const cache = new Map();
function artUrl(c) {
  const key = c.s + c.r;
  if (cache.has(key)) return cache.get(key);
  const ink = isRed(c) ? RED : BLACK;
  let body;
  if (c.s === 'j') body = joker(c.r === BJ);
  else {
    const corner = pip(c.s, 11, 34.5, 13, ink);
    body = `${corner}<g transform="rotate(180 50 70)">${corner}</g>`;
    if (c.r === 14) body += pip(c.s, 50, 70, 46, ink);
    else if (c.r > 10) body += court(c, ink);
    else body += PIPS[c.r].map(([x, y]) => pip(c.s, x, y, 17, ink, y > 70)).join('');
  }
  const url = `url("data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 140">${body}</svg>`)}")`;
  cache.set(key, url);
  return url;
}

export function paintFace(el, c) {
  el.style.backgroundImage = artUrl(c);
  el.classList.toggle('red', isRed(c));
  const text = c.r === SJ || c.r === BJ ? 'JOKER' : rankName(c.r);
  const cls = c.s === 'j' ? 'ix jk' : c.r === 10 ? 'ix ten' : 'ix';
  el.innerHTML = `<span class="${cls}">${text}</span><span class="${cls} flip180">${text}</span>`;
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
export const suitIcon = (s) => `<svg class="suit" viewBox="0 0 24 24" aria-hidden="true"><path d="${SUIT[s]}" fill="${s === 'h' || s === 'd' ? '#FF7A7F' : '#F3EEE2'}"/></svg>`;
