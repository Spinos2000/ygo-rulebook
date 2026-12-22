// 対戦画面を、ほかのページの中の要素（host）に入れる。Shadow DOM を使うので、置き場所のページのスタイルや id とぶつからない
import { CSS, MARKUP } from './duel-ui.js?v=20261222-2352-54c24a8449';
import { boot, resume, handFace } from './app.js?v=20261222-2352-54c24a8449';
import { mountSolid } from './solid.js?v=20261222-2352-54c24a8449';
import { mountPanelTable } from './panelmat-table.js?v=20261222-2352-54c24a8449';
import { watchPhrases } from './phrase.js?v=20261222-2352-54c24a8449';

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
  // 絵文字だけの所は、線の記号に置きかえる（記号の無い絵文字は残す）
  const ICO = { '🙋': '<circle cx="12" cy="8" r="4"/><path d="M4 21c0-4 4-6 8-6s8 2 8 6"/>', '🤖': '<rect x="6" y="6" width="12" height="12" rx="1"/><path d="M9 2v4M15 2v4M9 18v4M15 18v4M2 9h4M2 15h4M18 9h4M18 15h4"/>', '🎲': '<rect x="4" y="4" width="16" height="16" rx="3"/><circle cx="9" cy="9" r="1.2"/><circle cx="15" cy="15" r="1.2"/><circle cx="15" cy="9" r="1.2"/><circle cx="9" cy="15" r="1.2"/>', '👥': '<circle cx="8" cy="8" r="3"/><circle cx="17" cy="9" r="2.5"/><path d="M2 20c0-3 3-5 6-5s6 2 6 5M14 15c3 0 7 1 7 5"/>', '🔊': '<path d="M4 9v6h4l5 4V5L8 9z"/><path d="M16 9a4 4 0 0 1 0 6M18.5 6.5a8 8 0 0 1 0 11"/>', '🔇': '<path d="M4 9v6h4l5 4V5L8 9z"/><path d="M17 9l5 6M22 9l-5 6"/>' };
  const clean = n => { const t = n.nodeValue; if (!t || !/\p{Extended_Pictographic}/u.test(t)) return; const rest = t.replace(EMO, ''); if (rest === t) return; const p = n.parentElement; if (!rest.trim()) { const k = ICO[t.trim().replace(/️/g, '')]; if (k && p && !p.closest('.card')) { const h = document.createElement('span'); h.innerHTML = `<svg class="ci" viewBox="0 0 24 24" aria-hidden="true">${k}</svg>`; n.replaceWith(h.firstChild); } return; } if (p && p.closest('.card')) return; n.nodeValue = rest; };
  const walk = el => { const w = document.createTreeWalker(el, NodeFilter.SHOW_TEXT); let n; while ((n = w.nextNode())) clean(n); };
  walk(root);
  new MutationObserver(ms => { for (const m of ms) { if (m.type === 'characterData') clean(m.target); else m.addedNodes.forEach(n => n.nodeType === 3 ? clean(n) : n.nodeType === 1 && walk(n)); } }).observe(root, { subtree: true, childList: true, characterData: true });
  watchPhrases(root); // 文章は言葉の途中で折り返さない（先輩 12-14）
  boot(root, opts);
  mountSolid(root, handFace); // 卓の札と手札を立体に（使えない・重い時は今の平らな札のまま）
  mountPanelTable(root); // 卓に電子パネルのマットを敷く（使えない・重い時は今の卓のまま）
}
