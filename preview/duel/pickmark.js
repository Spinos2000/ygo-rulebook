// 選べる所に浮くダイヤの印（先輩 12-21：3Dの演出が無い選び方は、全部これにそろえる）。
// 印は、盤のマス・札・窓の札そのものの子として付ける（盤と一緒に傾く・動く。別の層に重ねて場所を合わせない）。
// 見た目は duel-ui.js の .pm。kind＝'on'（選べる）／'sel'（選んだ）
const HTML = '<span class="pm" aria-hidden="true"><i></i></span>';

/** 印を付ける先（マスがあればマス、無ければその札）。盤の札は、マスの上に付ける */
export function hostOf(el) { return el ? (el.closest && el.closest('#board .zone')) || el : null; }

/** root の中の印を、want（要素→'on'|'sel'）に合わせる。付けたまま・外したままの物は触らない */
export function syncMarks(root, want) {
  const have = new Set();
  root.querySelectorAll('.pm-host').forEach(h => {
    const k = want.get(h);
    if (!k) { h.classList.remove('pm-host'); h.querySelectorAll(':scope > .pm').forEach(m => m.remove()); return; }
    have.add(h); const m = h.querySelector(':scope > .pm'); if (m) m.classList.toggle('sel', k === 'sel');
  });
  for (const [el, k] of want) {
    if (!el || have.has(el)) continue;
    el.classList.add('pm-host'); el.insertAdjacentHTML('beforeend', HTML);
    if (k === 'sel') el.querySelector(':scope > .pm').classList.add('sel');
  }
}
export const clearMarks = root => syncMarks(root, new Map());
