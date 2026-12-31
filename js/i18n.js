// 中文和英文。程序里到处写的都是中文，英文在显示的那一刻才翻，
// 所以房主用中文、客人用英文也没问题：各看各的。
import { EXACT, PATTERNS } from './en.js';

let now = 'zh';
export const lang = () => now;
export const LANGS = [['中文', 'zh'], ['English', 'en']];
export const guess = () => (/^zh/i.test(navigator.languages?.[0] || navigator.language || 'zh') ? 'zh' : 'en');
export function setLang(l) {
  now = l === 'en' ? 'en' : 'zh';
  document.documentElement.lang = now === 'en' ? 'en' : 'zh-CN';
}

const memo = new Map();
const CJK = /[\u3400-\u9fff\u3001-\u3002\uff01-\uff5e]/;
/** 界面上的一句话 → 现在的语言。不认识的原样还回去（比如玩家的名字）。 */
export function tr(s) {
  if (now === 'zh' || typeof s !== 'string' || !CJK.test(s)) return s;
  let out = memo.get(s);
  if (out === undefined) {
    out = english(s);
    if (memo.size > 4000) memo.clear();
    memo.set(s, out);
  }
  return out;
}
function english(s) {
  const t = s.trim();
  if (t !== s) { const e = english(t); return s.replace(t, () => e); }
  if (EXACT.has(s)) return EXACT.get(s);
  for (const [re, to] of PATTERNS) {
    const m = re.exec(s);
    if (m) return typeof to === 'function' ? to(tr, ...m.slice(1)) : to.replace(/\$(\d)/g, (_, i) => tr(m[i] ?? ''));
  }
  // 整句不认识，就按标点拆开一段段翻
  for (const [cut, glue] of [['。', '. '], ['，', ', '], ['、', ', '], [' ', ' ']]) {
    const parts = s.split(cut);
    if (parts.length < 2) continue;
    const done = parts.map((p) => (p ? english(p) : ''));
    if (done.some((p) => CJK.test(p)) && cut !== '。' && cut !== '，') continue;
    return done.join(glue).trim();
  }
  return s;
}

// ---------- 整块页面 ----------
const texts = new WeakMap(); // 文字节点 → 中文原文
const attrs = new WeakMap();
/** 把一块页面里的文字和说明换成现在的语言，可以来回换。 */
export function localize(root) {
  const walk = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  for (let n = walk.nextNode(); n; n = walk.nextNode()) {
    const had = texts.get(n);
    // 程序改过这段字，就以新的为准
    const zh = had && (n.data === had.zh || n.data === had.en) ? had.zh : n.data;
    if (!CJK.test(zh)) continue;
    const save = now;
    now = 'en';
    const en = tr(zh);
    now = save;
    texts.set(n, { zh, en });
    const want = now === 'en' ? en : zh;
    if (n.data !== want) n.data = want;
  }
  for (const e of root.querySelectorAll('[aria-label], [title]')) {
    const old = attrs.get(e) || {};
    for (const a of ['aria-label', 'title']) {
      const v = e.getAttribute(a);
      if (!v) continue;
      if (!old[a] || (v !== old[a].zh && v !== old[a].en)) old[a] = { zh: v, en: null };
      if (old[a].en === null) { const save = now; now = 'en'; old[a].en = tr(v); now = save; }
      const want = now === 'en' ? old[a].en : old[a].zh;
      if (v !== want) e.setAttribute(a, want);
    }
    attrs.set(e, old);
  }
}
