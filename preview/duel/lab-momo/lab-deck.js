// 傾く卓の立体の部品（COLOが書く）：①デッキの厚み ②画面の揺れを盤の札にも伝える計算
// 座標軸（3d-rules）：プレイマット＝XZの床、高さ＋Y。盤と同じ傾きの層の中では CSS の translateZ が「マットから真上」。
// 盤の傾き・拡大・揺れ・暗さを毎回写すので、60度／45度と切り替えの途中も、側面はその角度どおりに見える。
// 束は盤の中でなく隣の層に置く（盤そのものを立体にすると、手前の置き場が欠ける）

/** デッキ：残り枚数ぶんの札を真上へ1枚ずつ積む。上の面は今の裏面。0枚は束なし。置き場と数字の位置は動かさない */
export function deckStacks(root) {
  const board = root.getElementById('board');
  if (!board || board.dataset.deckStacks) return;
  board.dataset.deckStacks = '1';
  // 束の分で画面の幅が広がらないように、画面いっぱいで切る枠の中に置く
  const clip = document.createElement('div'); clip.className = 'deck3d-clip'; clip.style.cssText = 'position:fixed;inset:0;overflow:hidden;pointer-events:none;z-index:2;margin:0';
  const layer = document.createElement('div'); layer.className = 'deck3d-layer'; clip.appendChild(layer); board.after(clip);
  const px = v => `${v}px`;
  /* 盤の傾き・揺れ・暗さを写す */
  const follow = () => {
    layer.style.cssText = `position:absolute;left:${board.offsetLeft}px;top:${board.offsetTop}px;width:${board.offsetWidth}px;height:${board.offsetHeight}px;margin:0;pointer-events:none;transform-style:preserve-3d;transform-origin:${board.style.transformOrigin || '50% 50%'};transform:${board.style.transform || 'none'}`;
    for (const e of layer.querySelectorAll('.deck3d > *')) e.style.filter = board.style.filter;
    for (const c of layer.querySelectorAll('.cnt')) { // 持ち上げた数字が画面の外へ出る時は内側へ
      c.style.translate = '';
      const q = c.getBoundingClientRect(), move = q.left < 2 ? 2 - q.left : q.right > innerWidth - 2 ? innerWidth - 2 - q.right : 0;
      if (move) c.style.translate = `${move * c.offsetWidth / q.width}px 0`;
    }
  };
  const apply = () => {
    for (const key of ['0:deck', '1:deck']) {
      const pile = board.querySelector(`[data-pile="${key}"]`), card = pile?.querySelector(':scope > .card.back'), cnt = pile?.querySelector('.cnt');
      let box = layer.querySelector(`:scope > .deck3d[data-for="${key}"]`);
      if (!card) { box?.remove(); if (cnt?.style.visibility) cnt.style.visibility = ''; continue; }
      const n = Math.max(1, Number(cnt?.textContent) || 0), t = Math.min(24, Math.max(2, Math.round(n * .7))); // 厚み（px）
      const [tx = 0, ty = 0] = getComputedStyle(pile).translate.split(' ').map(v => parseFloat(v) || 0);
      const x = pile.offsetLeft + tx + pile.clientLeft + card.offsetLeft, y = pile.offsetTop + ty + pile.clientTop + card.offsetTop, w = card.offsetWidth, h = card.offsetHeight;
      if (card.style.visibility !== 'hidden') card.style.visibility = 'hidden'; // 上の面は束の一番上が受け持つ
      const at = cnt ? [pile.offsetLeft + tx + pile.clientLeft + cnt.offsetLeft, pile.offsetTop + ty + pile.clientTop + cnt.offsetTop, cnt.style.translate, cnt.textContent, cnt.style.scale] : [];
      const sign = [t, x, y, w, h, ...at].join('|');
      if (cnt && cnt.style.visibility !== 'hidden') cnt.style.visibility = 'hidden'; // 数字は束より上に出し直す
      if (box?.dataset.sign === sign) continue;
      if (!box) { box = document.createElement('div'); box.className = 'deck3d'; box.dataset.for = key; layer.appendChild(box); }
      box.dataset.sign = sign;
      box.style.cssText = `position:absolute;left:0;top:0;width:0;height:0;margin:0;pointer-events:none;transform-style:preserve-3d`;
      box.textContent = '';
      const slice = (z, css) => { const e = document.createElement('i'); e.style.cssText = `position:absolute;left:${px(x)};top:${px(y)};width:${px(w)};height:${px(h)};border-radius:3px;box-sizing:border-box;transform:translateZ(${z}px);${css}`; box.appendChild(e); };
      slice(0, 'box-shadow:3px 5px 8px 2px rgba(0,0,0,.55);background:#1a0e05'); // マットに落ちる影
      for (let i = 1; i < t; i++) { const shade = .55 + .45 * i / t; slice(i, `background:rgb(${(i % 2 ? [226, 205, 168] : [92, 62, 38]).map(v => Math.round(v * shade))})`); }
      slice(t, 'background:var(--back-img) center/100% 100% no-repeat,#5e3517;border:1px solid #24150b');
      if (cnt) { const c = cnt.cloneNode(true); c.style.visibility = 'visible'; c.style.left = px(at[0]); c.style.top = px(at[1]); c.style.right = 'auto'; c.style.margin = '0'; c.style.transform = `translateZ(${t + 2}px)`;
        const s = getComputedStyle(cnt); for (const p of ['position', 'background', 'color', 'border', 'borderRadius', 'fontFamily', 'fontSize', 'fontWeight', 'padding', 'lineHeight']) c.style[p] = s[p]; box.appendChild(c); }
    }
  };
  // 卓は描き直しで札を作り直すので、中身が変わるたびに付け直す（同じなら何もしない）
  new MutationObserver(list => {
    if (list.some(m => m.target !== board || m.type !== 'attributes')) apply(); // 札の中身が変わった時だけ積み直す
    follow();
  }).observe(board, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ['style'] });
  addEventListener('resize', () => { apply(); follow(); });
  apply(); follow();
}

/** 演出のカメラの揺れを、画面の上のずれ（px）にする。base＝layout の直後のカメラの位置 */
export function shakeOf(camera, base, H) {
  const k = H / 2 / (base.z * Math.tan(camera.fov * Math.PI / 360)) * camera.zoom;
  return [-(camera.position.x - base.x) * k, (camera.position.y - base.y) * k];
}
