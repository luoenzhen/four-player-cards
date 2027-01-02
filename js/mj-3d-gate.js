// 立体桌子的开关：第一次打麻将才去下载三维库，显卡不行或者玩家选了平面，就一直用平面的桌子。
export let gl = null;
let state = 'idle'; // idle → loading → on，或者 off
let flat = false;
let again = () => {};
export const ready = () => state === 'on' && !flat;
export const broken = () => state === 'off';
export function setFlat(on) {
  flat = on;
  const c = document.getElementById('mjgl');
  if (c) c.hidden = on;
  if (on) rest();
  again();
}
/** 需要的时候才载入，好了以后叫 done 重摆一次。 */
export async function want(done) {
  again = done;
  if (flat || state !== 'idle') return;
  state = 'loading';
  if (small) mark(true);
  try {
    const m = await import('./mj-3d.js');
    await m.start(document.getElementById('table'), () => { state = 'off'; mark(false); again(); });
    gl = m;
    state = 'on';
    if (small && (document.hidden || document.getElementById('table').hidden)) return rest(); // 载入的时候人已经走了
    document.getElementById('mjgl').hidden = flat;
  } catch (e) {
    console.info('用平面的麻将桌：' + (e?.message || e));
    state = 'off';
    mark(false);
  }
  again();
}
/** 手机内存小：离开麻将桌、切到别的程序，就把显卡上的东西全放掉，要用再建（不到一秒）。 */
const small = matchMedia('(pointer: coarse)').matches;
// 开着立体桌子的时候留个记号，正常收起来就擦掉。下次打开记号还在，说明上次是开着它被系统关掉的。
const MARK = 'four-player-cards-3d';
const mark = (on) => { try { if (on) localStorage.setItem(MARK, '1'); else localStorage.removeItem(MARK); } catch { /* 存不了就不记 */ } };
export function died() { try { return small && !!localStorage.getItem(MARK); } catch { return false; } finally { mark(false); } }
export function rest() {
  if (!small || state !== 'on') return;
  gl.stop();
  gl = null;
  state = 'idle';
  mark(false);
}
export async function repaint() { if (state === 'on') await gl.repaint(); }
