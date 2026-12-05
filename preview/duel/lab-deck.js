// 傾く卓のデッキの厚み（COLOが書く）：残り枚数に応じた札の束。上の面は今の裏面のまま、側面に札の重なりの筋と影。
// 0枚は札そのものが無いので束も出ない。置き場と枚数の数字は動かさない。
export function deckStacks(root) {
  const board = root.getElementById('board');
  if (!board || board.dataset.deckStacks) return;
  board.dataset.deckStacks = '1';
  const apply = () => {
    for (const pile of board.querySelectorAll('[data-pile$=":deck"]')) {
      const card = pile.querySelector(':scope > .card.back'), cnt = pile.querySelector('.cnt');
      if (cnt) cnt.style.zIndex = '3';
      if (!card) continue;
      const n = Math.max(1, Number(cnt?.textContent) || 0), t = Math.min(20, Math.max(2, Math.round(n * .55))); // 厚み（px）
      if (card.dataset.stack === String(t)) continue;
      card.dataset.stack = String(t);
      const side = [];
      for (let i = 1; i <= t; i++) {
        const shade = 1 - .45 * i / t, rgb = (i % 2 ? [226, 205, 168] : [92, 62, 38]).map(v => Math.round(v * shade));
        side.push(`${(i * .25).toFixed(2)}px ${i}px 0 rgb(${rgb})`);
      }
      side.push(`${(t * .25 + 1).toFixed(1)}px ${t + 1}px 0 #1a0e05`, `${(t * .4 + 3).toFixed(1)}px ${t + 5}px 6px rgba(0,0,0,.55)`);
      card.style.boxShadow = side.join(',');
      card.style.translate = `${(-t * .2).toFixed(1)}px ${(-t * .7).toFixed(1)}px`; // 上の面を持ち上げる（束の下が置き場に乗る）
    }
  };
  // 卓は描き直しで札を作り直すので、中身が変わるたびに付け直す
  new MutationObserver(apply).observe(board, { childList: true, subtree: true, characterData: true });
  apply();
}
