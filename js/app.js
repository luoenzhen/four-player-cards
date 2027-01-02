import { newDeck, shuffle, riffle, rankName } from './cards.js';
import * as cards from './table.js';
import { MjTable, freshMj, goodMj } from './mj-table.js';
import { tileMini, redrawTiles } from './mj-art.js';
import * as solid from './mj-3d-gate.js';
import { tr, lang, setLang, guess, localize, LANGS } from './i18n.js';
import { RULES_EN } from './en.js';
import * as view from './view.js';
import { el, esc, minis, known, rich, toast } from './view.js';
import { mini, useDeck } from './art.js';
import * as photos from './photos.js';
import { sound, play as sfx } from './sound.js';
import { music } from './music.js';
import * as breaks from './rest.js';
import { goodTape } from './tape.js';
import * as net from './net.js';
import { GAMES, RULES } from './texts.js';

const $ = (id) => document.getElementById(id);
const WIND = ['南', '东', '北', '西'];
const isMj = (id) => GAMES[id].kind === 'mj';
const freshMatch = (id) => (isMj(id) ? freshMj() : cards.freshMatch(id));
const goodMatch = (id, m) => (isMj(id) ? goodMj(m) : cards.goodMatch(id, m));
const alone = (id) => isMj(id) || id === 'doudizhu'; // 各打各的，没有搭档

// ---------- 存档 ----------
const KEY = 'four-player-cards';
const save = { speed: 1, sound: true, music: true, loud: 2, rest: 30, restLong: 2, quick: false, name: '', token: '', lang: '', flat: false, match: {} };
// 存档坏了也不能让页面打不开：每一项单独检查，不对就用默认的。
try {
  const old = JSON.parse(localStorage.getItem(KEY) || '{}') || {};
  if ([0, 1, 2].includes(old.speed)) save.speed = old.speed;
  if (typeof old.sound === 'boolean') save.sound = old.sound;
  if (typeof old.music === 'boolean') save.music = old.music;
  if ([1, 2, 3].includes(old.loud)) save.loud = old.loud;
  if (old.rest === false || old.rest === 0) save.rest = 0;
  if (breaks.OFTEN.includes(old.rest)) save.rest = old.rest;
  if (breaks.LONG.includes(old.restLong)) save.restLong = old.restLong;
  if (typeof old.quick === 'boolean') save.quick = old.quick;
  if (['zh', 'en'].includes(old.lang)) save.lang = old.lang;
  if (typeof old.flat === 'boolean') save.flat = old.flat;
  if (typeof old.name === 'string') save.name = old.name.slice(0, 8);
  if (typeof old.token === 'string') save.token = old.token.slice(0, 40);
  for (const id of Object.keys(GAMES)) if (goodMatch(id, old.match?.[id])) save.match[id] = old.match[id];
} catch { /* 没有存档就用默认 */ }
save.token ||= [...crypto.getRandomValues(new Uint32Array(3))].map((x) => x.toString(36)).join('');
const store = () => { try { localStorage.setItem(KEY, JSON.stringify(save)); } catch { /* 存不了就只在这次有效 */ } };
sound.on = save.sound;
function playMusic(level) {
  save.music = level > 0;
  if (level) save.loud = level;
  music.set(level);
  for (const b of document.querySelectorAll('[data-open="music"]')) b.setAttribute('aria-pressed', save.music);
}
playMusic(save.music ? save.loud : 0);
music.wait();
const died = !save.flat && solid.died(); // 上次开着立体桌子被系统关掉了，先换成平面的
if (died) { save.flat = true; store(); }
solid.setFlat(save.flat);
{
  const asked = new URLSearchParams(location.search).get('lang');
  setLang(['zh', 'en'].includes(asked) ? asked : save.lang || guess());
}
// 大厅、房间、弹窗里的字一出现就换成现在的语言
localize(document.body);
title();
const watch = new MutationObserver((list) => { for (const n of new Set(list.map((m) => (m.target.nodeType === 1 ? m.target : m.target.parentElement)))) if (n) localize(n); });
for (const id of ['lobby', 'room', 'dlgbody', 'restbody']) watch.observe($(id), { childList: true, characterData: true, subtree: true });
function useLang(l) {
  save.lang = l;
  store();
  setLang(l);
  localize(document.body);
  title();
  redrawTiles();
  solid.repaint();
  view.refresh();
}

let auto = false;
let table = null; // 单机或房主手里的牌桌
let room = null; // 自己开的房间
let guest = null; // 自己加入的房间
const opts = () => ({ speed: save.speed, quick: save.quick });
const cleanName = (t) => String(t || '').replace(/[\u0000-\u001f\u200b-\u200f\u2028-\u202e]/g, '').trim().slice(0, 8);

function screen(name) {
  for (const s of ['lobby', 'room', 'table']) $(s).hidden = s !== name;
  if (name !== 'table') solid.rest();
  title();
}
function title() { document.title = tr(!$('table').hidden && view.current() ? GAMES[view.current().game].title + '，四人牌桌' : '四人牌桌'); }

// ---------- 单机 ----------
const HAND = 'four-player-cards-hand';
let handAt = null; // 接着打的时候，超过几秒还没接上就算了
function keepHand(log) {
  try { if (log) localStorage.setItem(HAND, JSON.stringify({ at: Date.now(), tries: 0, log })); else localStorage.removeItem(HAND); } catch { /* 存不了就只是不能接着打 */ }
}
/** 上次打到一半被关掉的那一局。连着两次一接就又没了，就不再接。 */
function lastHand() {
  try {
    const h = JSON.parse(localStorage.getItem(HAND));
    if (!h) return null;
    keepHand(null);
    const age = Date.now() - h.at;
    if (!(age >= 0 && age < 864e5) || !(h.tries < 2) || !goodTape(h.log) || !GAMES[h.log.id] || !goodMatch(h.log.id, h.log.match)) return null;
    localStorage.setItem(HAND, JSON.stringify({ ...h, tries: h.tries + 1 }));
    return h.log;
  } catch { return null; }
}
/** 接上以后稳稳过了十几秒，就不算连着出事。 */
function steady(log) {
  setTimeout(() => {
    try { const h = JSON.parse(localStorage.getItem(HAND)); if (h?.tries && h.log.n0 === log.n0) localStorage.setItem(HAND, JSON.stringify({ ...h, tries: 0 })); } catch { /* 没有就算了 */ }
  }, 15000);
}
function solo(id, old) {
  auto = !!old?.auto;
  view.setPics([photos.album.me]);
  save.match[id] ||= freshMatch(id);
  begin(id, save.match[id], {
    human: (s) => s === 0 && !auto,
    send: (s, v) => { if (s === 0) paint({ ...v, tags: [auto ? '托管' : ''] }); },
    opts,
    saved: (m) => { save.match[id] = m; store(); },
    keep: keepHand,
    auto: (on) => (on === undefined ? auto : (auto = on)),
    live: () => { clearTimeout(handAt); handAt = null; steady(old); toast(died ? '上次意外退出了，接着打这一局。麻将桌先换成平面的，设置里可以换回来' : '接着打上次没打完的这一局'); },
    stale: () => { clearTimeout(handAt); handAt = null; keepHand(null); solo(id); toast('上次那一局接不上了，重新发牌'); }
  }, old);
  if (old) { const t = table; handAt = setTimeout(() => { if (table === t && handAt) t.stale(); }, 6000); }
}
function begin(id, match, port, old) {
  clearTimeout(handAt);
  handAt = null;
  if (!isMj(id)) solid.rest();
  view.reset();
  shownResult = 0;
  const t = new (isMj(id) ? MjTable : cards.Table)(id, match, port, old);
  table = t;
  t.run().catch((e) => {
    console.error(e);
    if (table === t) { backOut(); toast('出了点问题，这一局作废，进度没有丢'); }
  });
}
view.setup({
  answer: (n, v) => (guest ? guest.net.send({ t: 'answer', n, v }) : table?.answer(0, n, v)),
  stir: () => (guest ? guest.net.send({ t: 'stir' }) : table?.stir(0)),
  declare: (suit) => (guest ? guest.net.send({ t: 'declare', suit }) : table?.declare(0, suit))
});
function paint(v) {
  if ($('table').hidden) { view.render(v); screen('table'); } else view.render(v);
  resultFor(v);
}
/** 离开牌桌：单机回大厅，房主回房间，客人退出房间。 */
function backOut() {
  table?.stop();
  if (!room) keepHand(null);
  table = null;
  closeResult();
  view.reset();
  if (room) { room.playing = false; tellRoom(); drawRoom(); screen('room'); }
  else { drawLobby(); screen('lobby'); }
}

// ---------- 房主 ----------
const bot = () => ({ kind: 'bot', name: '', conn: null, token: '', auto: false, face: '' });
async function openRoom(name, wanted) {
  const mine = { game: 'bashi', playing: false, match: {}, seats: [{ ...bot(), kind: 'me', name, face: photos.album.me }, bot(), bot(), bot()] };
  mine.net = await net.host({ data: (c, d) => room === mine && fromGuest(c, d), leave: (c) => room === mine && guestGone(c) });
  if (!wanted()) return mine.net.close(); // 等的时候点了“算了”
  room = mine;
  auto = false;
  drawRoom();
  screen('room');
  keepAwake();
}
const seatOf = (conn) => room.seats.findIndex((s) => s.conn === conn);
function fromGuest(conn, d) {
  let s = seatOf(conn);
  if (d.t === 'hello') {
    if (s >= 0) return;
    const token = String(d.token || '').slice(0, 40);
    const name = cleanName(d.name) || '客人';
    s = token ? room.seats.findIndex((x, i) => i && x.token === token) : -1;
    if (s < 0) s = [2, 1, 3].find((i) => room.seats[i].kind === 'bot') ?? [2, 1, 3].find((i) => room.seats[i].kind === 'away') ?? -1;
    if (s < 0) { room.net.send(conn, { t: 'full' }); return room.net.drop(conn); }
    const old = room.seats[s].conn;
    const tab = String(d.tab || '').slice(0, 40);
    if (old && old !== conn && room.seats[s].tab !== tab) room.net.send(old, { t: 'moved' });
    room.seats[s] = { kind: 'peer', name, conn, token, tab, auto: false, face: photos.cleanSrc(d.face, 24000) };
    room.net.send(conn, { t: 'deck', faces: photos.album.faces });
    if (old && old !== conn) room.net.drop(old);
    toast(name + (room.playing ? ' 坐下接着打' : ' 进来了'));
    table?.handOver(s);
    return refreshRoom();
  }
  if (s < 1) return;
  if (d.t === 'answer') table?.answer(s, d.n, d.v);
  else if (d.t === 'face') { room.seats[s].face = photos.cleanSrc(d.src, 24000); refreshRoom(); }
  else if (d.t === 'stir') table?.stir(s);
  else if (d.t === 'declare') table?.onDeclare?.(s, d.suit);
  else if (d.t === 'auto') { room.seats[s].auto = !!d.on; if (d.on) table?.handOver(s); refreshRoom(); }
  else if (d.t === 'bye') { const n = room.seats[s].name; room.seats[s] = bot(); table?.handOver(s); toast(n + ' 走了，电脑顶上'); refreshRoom(); }
  else if (d.t === 'sit' && !room.playing && [1, 2, 3].includes(d.seat) && room.seats[d.seat].kind !== 'peer') {
    [room.seats[s], room.seats[d.seat]] = [bot(), room.seats[s]];
    refreshRoom();
  }
}
function guestGone(conn) {
  const s = seatOf(conn);
  if (s < 0) return;
  room.seats[s].conn = null;
  room.seats[s].kind = 'away';
  toast(room.seats[s].name + ' 掉线了，电脑先顶上');
  table?.handOver(s);
  refreshRoom();
}
function refreshRoom() {
  tellRoom();
  if (room.playing) table?.show();
  else drawRoom();
}
function roomInfo(you) {
  return { t: 'room', you, code: room.code, game: room.game, playing: room.playing, seats: room.seats.map((s) => ({ kind: s.kind, name: s.name, face: s.kind === 'bot' ? '' : s.face })) };
}
function tellRoom() {
  view.setPics(roomInfo(0).seats.map((s) => s.face));
  room.seats.forEach((s, i) => { if (s.kind === 'peer') room.net.send(s.conn, roomInfo(i)); });
}
function startRoom() {
  const id = room.game;
  room.playing = true;
  room.match[id] ||= freshMatch(id);
  tellRoom();
  const seats = () => room.seats;
  begin(id, room.match[id], {
    human: (s) => (s === 0 ? !auto : seats()[s].kind === 'peer' && !seats()[s].auto),
    send: (s, v) => {
      const p = seats()[s];
      if (s && p.kind !== 'peer') return;
      const at = (r) => seats()[(s + r) % 4];
      v.names = [0, 1, 2, 3].map((r) => at(r).name);
      v.tags = [0, 1, 2, 3].map((r) => { const x = at(r); return x.kind === 'bot' ? '电脑' : x.kind === 'away' ? '掉线' : (x.kind === 'me' ? auto : x.auto) ? '托管' : ''; });
      if (s === 0) paint(v);
      else room.net.send(p.conn, { t: 'view', v });
    },
    opts,
    saved: (m) => { room.match[id] = m; }
  });
}
function closeRoom() {
  if (!room) return;
  const r = room;
  r.seats.forEach((s) => s.conn && r.net.send(s.conn, { t: 'bye' }));
  room = null;
  setTimeout(() => r.net.close(), 400);
  table?.stop();
  table = null;
  closeResult();
  view.reset();
  drawLobby();
  screen('lobby');
}
async function keepAwake() {
  try { await navigator.wakeLock?.request('screen'); } catch { /* 不支持就算了 */ }
}
document.addEventListener('visibilitychange', () => {
  if (document.hidden) return solid.rest(); // 切出去就先把显存放掉，系统才不急着关我们
  if (room || guest) keepAwake();
  if (view.current()) view.refresh();
});
addEventListener('beforeunload', (e) => { if (room?.seats.some((s) => s.kind === 'peer')) e.preventDefault(); });
addEventListener('pagehide', () => {
  solid.rest();
  if (room) room.seats.forEach((s) => s.conn && room.net.send(s.conn, { t: 'bye' }));
});

// ---------- 客人 ----------
const TAB = [...crypto.getRandomValues(new Uint32Array(2))].join('-'); // 这个页面，用来分清是重连还是另开了一个窗口
async function joinRoom(code, name, wanted) {
  const me = { info: null, code };
  const quit = (why) => { if (guest === me) { guest = null; useDeck(photos.album.faces); me.net?.close(); closeResult(); view.reset(); drawLobby(); screen('lobby'); if (why) toast(why); } };
  me.quit = quit;
  guest = me;
  auto = false;
  try {
    me.net = await net.join(code, { name, token: save.token, tab: TAB, face: photos.album.me }, {
      data(d) {
        if (guest !== me) return;
        if (!me.settled && !wanted()) return quit();
        if (d.t === 'room') {
          d.seats.forEach((s) => (s.face = photos.cleanSrc(s.face, 24000)));
          me.info = d;
          view.setPics(d.seats.map((s) => s.face));
          if (!d.playing) { closeResult(); view.reset(); drawRoom(); screen('room'); }
        } else if (d.t === 'deck') useDeck(photos.cleanFaces(d.faces)); // 房间里用房主那副牌
        else if (d.t === 'view') { try { paint(d.v); } catch (e) { console.warn(e); quit('房主那边的版本不一样，两边都刷新一下再来'); } }
        else if (d.t === 'full') quit('这个房间坐满了');
        else if (d.t === 'moved') quit('你在另一个窗口进了这个房间');
        else if (d.t === 'bye') quit('房主关了房间');
      },
      lost: () => toast('断线了，正在重连'),
      back: () => { toast('连回来了'); if (auto) me.net.send({ t: 'auto', on: true }); },
      closed: quit
    });
    if (guest !== me) return me.net.close();
    if (!wanted()) { me.net.send({ t: 'bye' }); return setTimeout(quit, 200); }
    me.settled = true;
    keepAwake();
  } catch (e) {
    if (guest === me) guest = null;
    throw e;
  }
}

// ---------- 房间画面 ----------
function drawRoom() {
  const info = room ? { ...roomInfo(0), code: room.net.code } : guest?.info;
  if (!info) return;
  const code = room ? info.code : guest.code;
  $('roomcode').textContent = code;
  const url = new URL(location.href);
  url.search = '';
  url.hash = '';
  url.searchParams.set('room', code);
  const broker = new URLSearchParams(location.search).get('broker');
  if (broker) url.searchParams.set('broker', broker);
  $('invite').onclick = async () => {
    try {
      if (navigator.share && matchMedia('(pointer: coarse)').matches) await navigator.share({ title: tr('四人牌桌'), text: tr(`来打牌，房号 ${code}`), url: url.href });
      else { await navigator.clipboard.writeText(url.href); toast('邀请链接复制好了，发给朋友就行'); }
    } catch (e) { if (e.name !== 'AbortError') dialog([el('h2', '', '邀请链接'), el('p', '', esc(url.href)), rowEnd(act('关闭', shut, true))]); }
  };
  const team = (title, list) => {
    const box = el('div', 'team', `<h3>${title}</h3>`);
    for (const i of list) {
      const s = info.seats[i];
      const isMe = i === info.you;
      const free = s.kind === 'bot' || s.kind === 'away';
      const can = guest && free && !isMe;
      const d = el(can ? 'button' : 'div', 'chair' + (free ? ' free' : ''));
      const state = s.kind === 'bot' ? '电脑' : esc(s.name) + (s.kind === 'away' ? '（掉线，电脑先打）' : '');
      d.innerHTML = `<em>${WIND[i]}</em><strong>${state}</strong><span>${isMe ? '你' : i === 0 ? '房主' : can ? '坐这里' : free ? '等人来坐' : ''}</span>`;
      if (s.face) { d.firstChild.className = 'pic'; d.firstChild.textContent = ''; d.firstChild.style.backgroundImage = `url("${s.face}")`; }
      if (can) d.onclick = () => guest.net.send({ t: 'sit', seat: i });
      box.append(d);
    }
    return box;
  };
  $('chairs').replaceChildren(team(alone(info.game) ? '南和北' : '南北一队', [0, 2]), team(alone(info.game) ? '东和西' : '东西一队', [1, 3]));
  const tabs = Object.entries(GAMES).map(([k, g]) => {
    const b = el('button', '', g.title);
    b.setAttribute('aria-pressed', k === info.game);
    b.disabled = !room;
    b.onclick = () => { room.game = k; refreshRoom(); };
    return b;
  });
  $('roomgames').replaceChildren(...tabs);
  $('roomline').textContent = GAMES[info.game].line;
  const start = $('roomstart');
  start.hidden = !room;
  const bots = info.seats.filter((s) => s.kind === 'bot' || s.kind === 'away').length;
  start.textContent = bots ? `开始，${bots} 个空位电脑打` : '开始';
  start.onclick = startRoom;
  $('roomwait').hidden = !!room;
  $('roomleave').onclick = () => (room ? (room.seats.some((s) => s.kind === 'peer') ? confirmLeave() : closeRoom()) : (guest.net.send({ t: 'bye' }), setTimeout(() => guest?.quit(), 150)));
  $('roomtip').textContent = room ? '你的页面要一直开着，关掉牌局就散了。发牌和记分都在你的浏览器里。' : '发牌和记分都在房主的浏览器里，和信得过的朋友玩。';
}

function nameForm(title, withCode, code, go) {
  const f = el('form');
  f.noValidate = true;
  f.innerHTML = `<h2>${title}</h2>
<label class="field">你的名字<input name="who" maxlength="8" autocomplete="nickname" value="${esc(save.name)}"></label>
${withCode ? `<label class="field">房号<input name="code" maxlength="9" autocapitalize="characters" autocomplete="off" spellcheck="false" class="code" value="${esc(code || '')}"></label>` : ''}
<p class="err" role="alert"></p>`;
  const ok = act(withCode ? '加入' : '开房间', null, true);
  ok.type = 'submit';
  const no = act('算了', shut);
  no.type = 'button';
  f.append(rowEnd(no, ok));
  const err = f.querySelector('.err');
  f.onsubmit = async (e) => {
    e.preventDefault();
    const who = cleanName(f.who.value);
    const c = withCode ? net.cleanCode(f.code.value) : '';
    if (!who) { err.textContent = '先写个名字'; return f.who.focus(); }
    if (withCode && c.length !== 5) { err.textContent = '房号是 5 位字母和数字'; return f.code.focus(); }
    save.name = who;
    store();
    ok.disabled = true;
    ok.textContent = '正在连';
    err.textContent = '';
    let live = true;
    closeDialog = () => (live = false);
    try { await go(who, c, () => live); if ($('dlg').open && $('dlg').contains(f)) shut(); }
    catch (x) { if (!live) return; closeDialog = null; err.textContent = x.message; ok.disabled = false; ok.textContent = '再试一次'; }
  };
  dialog([f]);
  (save.name && withCode && !code ? f.code : save.name ? ok : f.who).focus();
}
const askOpen = () => nameForm('开房间', false, '', (who, _, wanted) => openRoom(who, wanted));
const askJoin = (code) => nameForm('加入房间', true, code, (who, c, wanted) => joinRoom(c, who, wanted));

// ---------- 弹窗 ----------
let closeDialog = null;
let locked = false;
function dialog(nodes, onClose, lock) {
  const d = $('dlg');
  closeDialog = null;
  $('dlgbody').replaceChildren(...nodes);
  closeDialog = onClose || null;
  locked = !!lock;
  if (!d.open) d.showModal();
  d.scrollTop = 0;
}
$('dlg').addEventListener('close', () => { if ($('dlg').open) return; document.body.append($('toast')); const f = closeDialog; closeDialog = null; f?.(); });
$('dlg').addEventListener('cancel', (e) => { if (locked) e.preventDefault(); });
const shut = () => $('dlg').close();
const act = (label, fn, main) => { const b = el('button', 'btn' + (main ? ' main' : ''), label); if (fn) b.onclick = fn; return b; };
const rowEnd = (...b) => { const r = el('div', 'row end'); r.append(...b); return r; };

// ---------- 结算 ----------
let shownResult = 0;
let resultOpen = false;
let lastHid = 0; // 桌上正摆着结果的那一局
function resultFor(v) {
  if (!v.result) { const was = lastHid; lastHid = 0; closeResult(); if (was) rest.gap(); return; }
  lastHid = v.hid;
  if (shownResult === v.hid) return;
  shownResult = v.hid;
  if (v.result.won !== null) (v.result.won ? sfx.win : sfx.lose)();
  showResult(v);
}
function closeResult() {
  if (resultOpen) { resultOpen = false; closeDialog = null; if ($('dlg').open) shut(); }
}
function showResult(v) {
  const res = v.result;
  const say = (t) => rich(t, v.me, v.names);
  const parts = [];
  const head = el('div', 'row');
  const left = el('div');
  left.append(el('h2', '', say(res.title)), el('p', '', say(res.sub)));
  head.append(left);
  if (res.score !== undefined) head.append(el('div', 'big', `<small>闲家抓分</small>${Number(res.score)}`));
  parts.push(head);
  if (res.lv) {
    const box = el('div');
    ['我方', '对方'].forEach((name, t) => box.append(el('div', 'track', `<span>${name}</span><div>${[2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14].map((r) => `<i class="${r === res.lv[t] ? 'now' : r < res.lv[t] ? 'did' : ''}">${rankName(r)}</i>`).join('')}</div>`)));
    parts.push(box);
  }
  if (res.wins?.length) parts.push(winList(res.wins, say));
  if (res.lines?.length) parts.push(el('div', '', `<h3>你的分怎么来的</h3><div class="fans">${res.lines.map(([t, n]) => `<span>${say(t)}<b>${n > 0 ? '+' : ''}${Number(n)}</b></span>`).join('')}</div>`));
  if (res.table) parts.push(el('table', '', '<tr><th>座位</th><th>这一局</th><th>总分</th></tr>' + res.table.map((r) => `<tr>${r.map((x) => `<td>${say(x)}</td>`).join('')}</tr>`).join('')));
  if (res.bottom) {
    const w = innerWidth < 760 ? 46 : 64;
    const r = el('div', 'row');
    const group = (t, cards) => { const g = el('div', '', `<h3>${t}</h3>`); g.append(cards.length ? minis(cards.map(known), w, Math.min(w * 0.62, (Math.min(innerWidth - 90, 420) - w) / Math.max(1, cards.length - 1))) : el('p', '', '一分没抓到')); return g; };
    r.append(group('闲家抓的分', res.captured), group('底牌', res.bottom));
    parts.push(r);
  }
  const check = act('验一下这副牌', () => { closeDialog = null; showFair(res.deck, () => { resultOpen = false; if (view.current()?.hid === v.hid && view.current().result) showResult(v); }); resultOpen = true; });
  if (guest) parts.push(rowEnd(check, act('离开房间', () => { guest.net.send({ t: 'bye' }); setTimeout(() => guest?.quit(), 150); }), el('p', '', '等房主开下一局')));
  else {
    parts.push(rowEnd(check, act(room ? '回房间' : '回大厅', backOut), act(res.final ? '再来一场' : '下一局', () => {
      const a = view.current()?.ask;
      closeResult();
      if (a) table?.answer(0, a.n, true);
    }, true)));
  }
  dialog(parts, null, true);
  resultOpen = true;
}

/** 麻将：每个胡的人把牌摊开，番一样样列出来。 */
function winList(wins, say) {
  const box = el('div', 'wins');
  for (const w of wins) {
    const d = el('div');
    d.append(el('h3', '', `${say(w.who)}，${say(w.by)}，${esc(w.total)}`));
    const row = el('div', 'winhand');
    const size = Math.max(20, Math.min(42, (Math.min(innerWidth, 1000) - 110) / (w.hand.length + 1.8)));
    const group = (ts, down) => { const g = el('span'); ts.forEach((t, i) => g.append(tileMini(down && i < 3 ? -1 : t, size))); return g; };
    for (const m of w.melds) row.append(group(m.tiles, m.type === 'an'));
    const h = group(w.hand);
    if (w.win >= 0) h.append(tileMini(w.win, size, 'win'));
    row.append(h);
    if (w.flowers.length) row.append(group(w.flowers));
    d.append(row, el('div', 'fans', w.list.map(([k, n]) => `<span>${esc(k)}<b>${esc(n)}${esc(w.unit)}</b></span>`).join('')));
    box.append(d);
  }
  return box;
}

// ---------- 验牌、规则、设置、上一轮 ----------
const adjacent = (ids) => ids.reduce((n, v, i) => n + (i && Math.abs(v - ids[i - 1]) === 1 ? 1 : 0), 0);
function strip(name, ids) {
  const n = ids.length - 1;
  const color = (v) => 'rgb(' + [[20, 246], [52, 214], [58, 150]].map(([a, b]) => Math.round(a + ((b - a) * v) / n)).join() + ')';
  return el('div', '', `<div class="row"><b>${name}</b><span>原来挨着、现在还挨着：<b class="stat">${adjacent(ids)}</b> 处</span></div><div class="strip">${ids.map((v) => `<i style="background:${color(v)}"></i>`).join('')}</div>`);
}
function showFair(deck, back) {
  const mj = !!view.current() && isMj(view.current().game);
  const fresh = deck ? deck.map((_, id) => ({ id })) : newDeck(2);
  const ids = (d) => d.map((c) => c.id);
  const box = el('div', 'strips');
  const draw = (d) => box.replaceChildren(strip('新拆的牌', ids(fresh)), strip('手洗一次', ids(riffle(fresh))), strip(d ? '刚才这副牌' : '这个游戏的洗法', d || ids(shuffle(fresh))));
  draw(deck);
  dialog([
    el('div', '', '<h2>洗得有多乱</h2><p>每一竖条是一张牌，颜色从深到浅是它在新牌里的位置。连成一片就是没洗开，看不出规律才算洗匀。洗匀的牌平均也会有 2 处碰巧挨着。</p>'),
    box,
    el('p', '', '随机数来自浏览器的加密级随机源；整副牌逐张随机交换，任何一种排列的机会都一样大。' + (mj ? '电脑打牌时不看别人的牌，也不看牌墙。' : '不会为了多出炸弹而少洗，电脑出牌时也不看别人的牌。')),
    rowEnd(...(deck ? [] : [act('重新洗一副', () => draw(null))]), act(back ? '返回' : '关闭', shut, true))
  ], back);
}
function showRules(id) {
  let now = id || 'bashi';
  const tabs = el('div', 'tabs');
  const body = el('div');
  const draw = () => {
    tabs.replaceChildren(...Object.keys(GAMES).map((k) => { const b = el('button', '', GAMES[k].title); b.setAttribute('aria-pressed', k === now); b.onclick = () => { now = k; draw(); }; return b; }));
    body.innerHTML = (lang() === 'en' ? RULES_EN : RULES)[now].map(([h, list]) => `<h3>${h}</h3><ul>${list.map((x) => `<li>${x}</li>`).join('')}</ul><br>`).join('');
  };
  draw();
  dialog([el('h2', '', '规则'), tabs, body, el('p', '', '各地各桌的算法常有出入，这里按上面写的算。'), rowEnd(act('知道了', shut, true))]);
}
function setAuto(on) {
  auto = on;
  table?.auto(on);
  if (guest) return guest.net.send({ t: 'auto', on });
  if (on) table?.handOver(0);
  table?.show();
}
function showSettings() {
  const line = (name, list, get, set) => {
    const r = el('div', 'set', `<span>${name}</span>`);
    const t = el('div', 'tabs');
    const draw = () => t.replaceChildren(...list.map(([l, v]) => { const b = el('button', '', l); b.setAttribute('aria-pressed', get() === v); b.onclick = () => { set(v); store(); draw(); }; return b; }));
    draw();
    r.append(t);
    return r;
  };
  const nodes = [el('h2', '', '设置')];
  nodes.push(line('语言', LANGS, lang, (v) => { useLang(v); showSettings(); }));
  if (!guest) {
    nodes.push(line('出牌快慢', [['慢', 0], ['正常', 1], ['快', 2]], () => save.speed, (v) => (save.speed = v)),
      line('搓牌、洗牌', [['自己来', false], ['跳过动画', true]], () => save.quick, (v) => (save.quick = v)));
  }
  nodes.push(line('背景音乐', [['轻', 1], ['适中', 2], ['响', 3], ['关', 0]], () => (save.music ? save.loud : 0), playMusic));
  nodes.push(line('音效', [['开', true], ['关', false]], () => save.sound, (v) => { save.sound = sound.on = v; }));
  nodes.push(line('连着玩多久提醒我歇歇', [...breaks.OFTEN.map((n) => [`${n} 分钟`, n]), ['关', 0]], () => save.rest, (v) => { save.rest = v; rest.set(v, save.restLong, true); }),
    line('每次歇多久', breaks.LONG.map((n) => [`${n} 分钟`, n]), () => save.restLong, (v) => { save.restLong = v; rest.set(save.rest, v); }));
  if (!view.current() || isMj(view.current().game)) nodes.push(solid.broken() ? el('div', 'set', '<span>麻将桌</span><span>这台机器跑不动立体的桌子</span>') : line('麻将桌', [['立体', false], ['平面', true]], () => save.flat, (v) => { save.flat = v; solid.setFlat(v); }));
  if (view.current()) nodes.push(line('托管，电脑替你打', [['开', true], ['关', false]], () => auto, setAuto));
  else if (!room && !guest) nodes.push(rowEnd(act('清掉所有进度', () => { save.match = {}; store(); drawLobby(); shut(); toast('进度清掉了，都从头打起'); })));
  nodes.push(rowEnd(act('换上自己的照片', () => OPEN.photos()), act('好了', shut, true)));
  dialog(nodes);
}
const rest = breaks.setup({
  el, act,
  playing: () => !$('table').hidden,
  friends: () => !auto && !!(guest || room?.seats.some((s) => s.kind === 'peer')),
  hand: setAuto,
  chime: () => sfx.rest()
});
rest.set(save.rest, save.restLong);
function showLast() {
  const v = view.current();
  if (!v?.last?.length) return toast('还没有上一轮');
  const box = el('div', 'lasts');
  for (const [r, cards] of v.last) {
    const g = el('div', '', `<h3>${rich('@' + ((r + v.me) % 4))}</h3>`);
    g.append(minis(cards.map(known), 60, Math.min(34, 190 / cards.length)));
    box.append(g);
  }
  dialog([el('h2', '', '上一轮'), box, rowEnd(act('关闭', shut, true))]);
}
function confirmLeave() {
  let go = null;
  const inGame = !!view.current();
  const [title, text] = guest ? ['离开房间？', '你的牌会交给电脑接着打。用同一个链接还能回来。']
    : inGame ? ['离开牌桌？', '这一局还没打完，离开就作废。之前打到几级不受影响。']
      : ['关掉房间？', '还有朋友在房间里，关了大家都会退出。'];
  dialog([el('h2', '', title), el('p', '', text), rowEnd(act(inGame || guest ? '离开' : '关掉', () => {
    go = guest ? () => { guest.net.send({ t: 'bye' }); setTimeout(() => guest?.quit(), 150); } : inGame ? backOut : closeRoom;
    shut();
  }), act('留下', shut, true))], () => go?.());
}
photos.setup({
  dialog, act, rowEnd, shut, toast,
  changed(what) {
    if (what === 'me') {
      if (guest) guest.net.send({ t: 'face', src: photos.album.me });
      else if (room) { room.seats[0].face = photos.album.me; refreshRoom(); }
      else view.setPics([photos.album.me]);
      return;
    }
    if (guest) return; // 回到自己的牌桌再换上
    useDeck(photos.album.faces);
    room?.seats.forEach((s) => s.kind === 'peer' && room.net.send(s.conn, { t: 'deck', faces: photos.album.faces }));
  }
});
useDeck(photos.album.faces);
const OPEN = { photos: () => photos.open(!!guest), fair: () => showFair(), rules: () => showRules(view.current()?.game || room?.game), settings: showSettings, open: askOpen, join: () => askJoin(), last: showLast, leave: confirmLeave, lang: () => useLang(lang() === 'en' ? 'zh' : 'en'), music: () => { playMusic(save.music ? 0 : save.loud); store(); } };
document.addEventListener('click', (e) => { const k = e.target.closest?.('[data-open]')?.dataset.open; if (k) OPEN[k](); });

// ---------- 大厅 ----------
function drawLobby() {
  const card = ([id, g]) => {
    const b = el('button', 'game');
    const fan = el('span', 'fan');
    const n = g.fan?.length || 0;
    g.tiles?.forEach((t, i, a) => {
      const c = tileMini(t, 56);
      const k = i - (a.length - 1) / 2;
      c.style.transform = `translate(${-50 + k * 104}%, ${Math.abs(k) * 5}px) rotate(${k * 5}deg)`;
      fan.append(c);
    });
    g.fan?.forEach(([r, s], i) => {
      const c = mini({ id: 0, r, s }, 100);
      const k = i - (n - 1) / 2;
      c.style.transform = `translate(${-50 + k * (n > 4 ? 17 : n > 3 ? 23 : 30)}px, ${k * k * 3}px) rotate(${k * (n > 3 ? 6 : 8)}deg)`;
      fan.append(c);
    });
    const m = save.match[id];
    let at = g.meta;
    if (m?.lv && (m.dealer !== null || m.order)) at = `打到：你们 ${rankName(m.lv[0])}，对方 ${rankName(m.lv[1])}`;
    if (m?.score && (isMj(id) ? m.n > 0 : m.first !== null)) at = '你的总分：' + m.score[0];
    b.append(fan, el('b', '', g.title), el('span', 'line', g.line), el('span', 'meta', at));
    b.onclick = () => solo(id);
    return b;
  };
  const all = Object.entries(GAMES);
  const group = (name, mj) => { const s = el('section', '', `<h2>${name}</h2>`); const d = el('div', 'shelf' + (mj ? ' tiles' : '')); d.append(...all.filter(([id]) => isMj(id) === mj).map(card)); s.append(d); return s; };
  $('games').replaceChildren(group('扑克', false), group('麻将，按地方分', true));
}
drawLobby();
const invited = net.cleanCode(new URLSearchParams(location.search).get('room'));
if (invited) askJoin(invited);
else {
  const old = lastHand();
  if (old) solo(old.id, old);
  else if (died) toast('上次意外退出了。麻将桌先换成平面的，设置里可以换回来');
}
