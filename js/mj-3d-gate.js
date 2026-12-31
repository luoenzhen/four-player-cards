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
  again();
}
/** 需要的时候才载入，好了以后叫 done 重摆一次。 */
export async function want(done) {
  again = done;
  if (flat || state !== 'idle') return;
  state = 'loading';
  try {
    const m = await import('./mj-3d.js');
    await m.start(document.getElementById('table'), () => { state = 'off'; again(); });
    gl = m;
    state = 'on';
    document.getElementById('mjgl').hidden = flat;
  } catch (e) {
    console.info('用平面的麻将桌：' + (e?.message || e));
    state = 'off';
  }
  again();
}
export async function repaint() { if (state === 'on') await gl.repaint(); }
