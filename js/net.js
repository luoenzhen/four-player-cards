// 联机：浏览器之间直接相连（WebRTC）。PeerJS 的公共服务器只用来按房号牵线，牌局数据不经过它。
// 房主那一份牌桌程序说了算；客人只发“我要出这几张”，只收自己座位看得见的画面。

const PREFIX = 'four-player-cards-v1-';
const LETTERS = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
const BEAT = 3000;
const DEAD = 11000;

/** 地址里带 ?broker=主机:端口 可以换成自己架的 PeerServer。 */
function options() {
  const b = new URLSearchParams(location.search).get('broker');
  if (!b) return { debug: 0 };
  const [host, port] = b.split(':');
  return { debug: 0, host, port: Number(port) || 443, path: '/', secure: !/^(localhost|127\.)/.test(host) };
}
let loading = null;
function load() {
  loading ||= new Promise((ok, no) => {
    if (window.Peer) return ok();
    const s = document.createElement('script');
    s.src = new URL('../vendor/peerjs-1.5.5.min.js', import.meta.url).href;
    s.onload = () => ok();
    s.onerror = () => { loading = null; no(new Error('联机组件没有载入，检查网络后再试')); };
    document.head.append(s);
  });
  return loading;
}
const newCode = () => [...crypto.getRandomValues(new Uint8Array(5))].map((x) => LETTERS[x % LETTERS.length]).join('');
export const cleanCode = (t) => String(t || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 5);
const reason = (e) => ({
  'peer-unavailable': '没有这个房间，核对一下房号，或者房主已经关了',
  'browser-incompatible': '这个浏览器不支持联机',
  network: '连不上牵线的服务器，检查网络后再试',
  'server-error': '牵线的服务器出了问题，过一会儿再试',
  'socket-error': '连不上牵线的服务器，检查网络后再试',
  'socket-closed': '连不上牵线的服务器，检查网络后再试',
  webrtc: '两边的网络连不通，换个网络再试'
})[e?.type] || '没连上，再试一次';

/** 每条连接都定时报平安，太久没动静就当断线。 */
function watch(conn, onGone) {
  let last = Date.now();
  let gone = false;
  const end = () => { if (gone) return; gone = true; clearInterval(t); onGone(); try { conn.close(); } catch { /* 已经关了 */ } };
  const t = setInterval(() => {
    if (Date.now() - last > DEAD) end();
    else try { conn.send({ t: 'beat' }); } catch { end(); }
  }, BEAT);
  conn.on('close', end);
  conn.on('error', end);
  return { alive: () => (last = Date.now()), end };
}

export async function host(on) {
  await load();
  let peer;
  let code;
  const open = () => new Promise((ok, no) => {
    code = newCode();
    peer = new window.Peer(PREFIX + code, options());
    const timer = setTimeout(() => { peer.destroy(); no(new Error(reason({ type: 'network' }))); }, 15000);
    peer.on('open', () => { clearTimeout(timer); ok(); });
    peer.on('error', (e) => { clearTimeout(timer); if (e.type === 'unavailable-id') { peer.destroy(); open().then(ok, no); } else no(new Error(reason(e))); });
  });
  await open();
  let closed = false;
  peer.on('disconnected', () => { if (!closed) setTimeout(() => { if (!closed && !peer.destroyed) peer.reconnect(); }, 1500); });
  peer.on('connection', (conn) => {
    conn.on('open', () => {
      const w = watch(conn, () => on.leave(conn));
      conn.on('data', (d) => {
        w.alive();
        if (d && typeof d === 'object' && typeof d.t === 'string' && d.t !== 'beat') on.data(conn, d);
      });
    });
  });
  return {
    code,
    send(conn, d) { try { if (conn.open) conn.send(d); } catch { /* 断线由 watch 处理 */ } },
    drop(conn) { setTimeout(() => conn.close(), 300); },
    close() { closed = true; peer.destroy(); }
  };
}

export async function join(code, hello, on) {
  await load();
  const peer = new window.Peer(options());
  let closed = false;
  let conn = null;
  let w = null;
  const connect = () => new Promise((ok, no) => {
    const c = peer.connect(PREFIX + code, { reliable: true });
    const timer = setTimeout(() => { c.close(); no(new Error(reason({ type: 'webrtc' }))); }, 15000);
    const fail = (e) => { clearTimeout(timer); no(new Error(reason(e))); };
    peer.once('error', fail);
    c.once('open', () => {
      clearTimeout(timer);
      peer.off('error', fail);
      conn = c;
      w = watch(c, lost);
      c.on('data', (d) => { w.alive(); if (d && typeof d === 'object' && d.t !== 'beat') on.data(d); });
      c.send({ t: 'hello', ...hello });
      ok();
    });
  });
  async function lost() {
    if (closed) return;
    on.lost();
    for (let i = 0; i < 8 && !closed; i++) {
      await new Promise((r) => setTimeout(r, 1200 + i * 700));
      if (closed) return;
      try {
        if (peer.disconnected && !peer.destroyed) peer.reconnect();
        await connect();
        return on.back();
      } catch { /* 接着试 */ }
    }
    if (!closed) { close(); on.closed('和房主断开了'); }
  }
  function close() { closed = true; w?.end(); peer.destroy(); }
  try {
    await new Promise((ok, no) => {
      const timer = setTimeout(() => no(new Error(reason({ type: 'network' }))), 15000);
      peer.once('open', () => { clearTimeout(timer); ok(); });
      peer.once('error', (e) => { clearTimeout(timer); no(new Error(reason(e))); });
    });
    peer.on('error', () => { /* 具体的失败在 connect 里处理 */ });
    await connect();
  } catch (e) { close(); throw e; }
  return { send(d) { try { if (conn?.open) conn.send(d); } catch { /* 断线由 watch 处理 */ } }, close };
}
