// 対戦画面を、ほかのページの中の要素（host）に入れる。Shadow DOM を使うので、置き場所のページのスタイルや id とぶつからない
import { CSS, MARKUP } from './duel-ui.js?v=20261204-1326-aa218b1a5b';
import { boot, resume } from './app.js?v=20261204-1326-aa218b1a5b';

let mounted = null;
/** host の中に対戦画面を作る（2回目以降は、止めていたCPUの手番を再開するだけ） */
export function mountDuel(host, opts = {}) {
  if (mounted === host) { resume(opts); return; }
  const root = host.shadowRoot ?? host.attachShadow({ mode: 'open' });
  root.innerHTML = `<style>${CSS}</style>${MARKUP}`;
  mounted = host;
  // デザイン v6：書体（Zen Kaku Gothic New・Oswald）はページ側で読む。昼・夜の指定（html の data-theme）を卓にも写す
  if (!document.querySelector('link[data-v6font]')) { const l = document.createElement('link'); l.rel = 'stylesheet'; l.dataset.v6font = '1'; l.href = 'https://fonts.googleapis.com/css2?family=Zen+Kaku+Gothic+New:wght@500;700;900&family=Oswald:wght@500;700&display=swap'; document.head.appendChild(l); }
  const theme = () => { const t = document.documentElement.dataset.theme; if (t) host.dataset.theme = t; else delete host.dataset.theme; };
  theme(); new MutationObserver(theme).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
  // 絵文字は記号に使わない（DESIGN.md）：文字といっしょに出る絵文字だけ消す。絵文字だけのボタンは空にしないよう残す。カードの中は触らない
  const EMO = /(?:\p{Extended_Pictographic}|\p{Regional_Indicator})(?:️|‍\p{Extended_Pictographic}️?|[\u{1F3FB}-\u{1F3FF}])*\s?/gu;
  const clean = n => { const t = n.nodeValue; if (!t || !/\p{Extended_Pictographic}/u.test(t)) return; const rest = t.replace(EMO, ''); if (!rest.trim() || rest === t) return; const p = n.parentElement; if (p && p.closest('.card')) return; n.nodeValue = rest; };
  const walk = el => { const w = document.createTreeWalker(el, NodeFilter.SHOW_TEXT); let n; while ((n = w.nextNode())) clean(n); };
  walk(root);
  new MutationObserver(ms => { for (const m of ms) { if (m.type === 'characterData') clean(m.target); else m.addedNodes.forEach(n => n.nodeType === 3 ? clean(n) : n.nodeType === 1 && walk(n)); } }).observe(root, { subtree: true, childList: true, characterData: true });
  boot(root, opts);
}
