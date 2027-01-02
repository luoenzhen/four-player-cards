// 打到一半被系统关掉，重新打开要能接着打。
// 不存整张桌子，只记两样：抽出来的随机数（牌序、骰子），和你每一步做了什么。
// 电脑的打法是算出来的，同样的局面一定走同样的牌，所以照着重放一遍就回到原来那一刻。
// 时刻用两个数表示：t 是桌子歇过几次，n 是问过几个问题。

export class Tape {
  /** old 是存下来的记录；没有就从头记。 */
  constructor(head, old) {
    this.log = old || { ...head, tape: [], inputs: [], t: 0, n: head.n0, sig: 0 };
    this.back = old ? { i: 0, k: 0 } : null; // 正在重放
    this.t = 0;
    this.busy = false; // 搓牌切牌的时候不记，洗完只记牌序
  }
  /** 抽一次随机数：重放时用记下来的。 */
  draw(make) {
    const { back, log } = this;
    if (back && back.k < log.tape.length) return log.tape[back.k++];
    const v = make();
    log.tape.push(v);
    if (back) back.k++;
    return v;
  }
}
/** 画面的指纹，重放完要和存的时候一模一样，不然作废重来。 */
export function print(v) {
  const s = JSON.stringify({ ...v, ask: 0, fx: 0, toast: 0, hid: 0 });
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return h >>> 0;
}
const int = (x) => Number.isInteger(x) && x >= 0;
/** 存档里的记录像不像样。 */
export const goodTape = (l) => !!l && typeof l === 'object' && typeof l.id === 'string' && !!l.match && [l.t, l.n, l.n0, l.sig].every(int) && Array.isArray(l.tape) && l.tape.length > 1
  && Array.isArray(l.inputs) && l.inputs.length < 2000 && l.inputs.every((e) => Array.isArray(e) && int(e[0]) && int(e[1]) && ['ans', 'bot', 'auto', 'declare'].includes(e[2]));
