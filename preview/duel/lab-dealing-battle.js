// 暗黒界の取引の「対戦の卓」：見ている人の手札と同じ札を画面の下に並べる。引いた札・捨てた札は対戦の実際の結果（写しの deal）で、見ている人の分だけ（相手の札は出さない・12-14）。
// 変えるのは見た目だけ（style と、足した仮の札）。restore() で全部もとに戻る。見本の卓は lab-dealing-table.js
// phase：'draw'＝引く所だけ（選ぶ前）／'discard'＝捨てる所だけ（決まった後）／'full'＝通し（選ぶことが無かった時）
export function battleDealTable({ root, ui, deal, self, seat, casterIsMe, face, back, choose = false }) {   // choose＝捨てる札は人が3Dの中で選ぶ（決まっていない）。通し（phase 'full'）で使う：札の絵はそれぞれの札の絵
  const doc = root.ownerDocument, undo = [];
  const keep = e => { const st = e.getAttribute('style'); undo.push(() => { st == null ? e.removeAttribute('style') : e.setAttribute('style', st); }); };

  /* ---------- 自分の手札 ----------
   * 卓の手札の欄は演出の間は隠れる（閉じていることもある）ので、同じ札を画面の下に並べて使う。足す・抜くたびに詰め直す */
  const drawsHere = deal.phase !== 'discard';
  const drawnFace = deal.draw?.code ? face(deal.draw.code) : back();
  const discardFace = deal.discard?.code ? face(deal.discard.code) : null;
  const row = doc.createElement('div');
  row.style.cssText = 'position:fixed;left:0;right:0;bottom:12px;z-index:1;pointer-events:none;transition:transform .35s ease';
  const held = (deal.hand || []).length + (drawsHere ? 1 : 0);
  const width = () => Math.round(Math.min(84, Math.max(40, (innerWidth - 32) / Math.max(3.6, held * .9))));
  const faces = new Map();
  const card = (src, uid, name) => {
    const cv = doc.createElement('canvas'); cv.width = src.width; cv.height = src.height; cv.getContext('2d').drawImage(src, 0, 0);
    cv.style.cssText = 'display:block;width:100%;height:100%;border-radius:5px';
    const c = doc.createElement('div');   // 札は箱＋絵：箱を子の「ダイヤ」の付け先にする（canvas は子を持てない）
    c.dataset.uid = String(uid); c.setAttribute('aria-label', name || 'カード'); c.appendChild(cv);
    c.style.cssText = 'position:absolute;bottom:0;border-radius:5px;box-shadow:0 3px 8px rgba(0,0,0,.45);transition:left .25s ease,transform .25s ease';
    faces.set(c, src); row.appendChild(c); return c;
  };
  const cards = (deal.hand || []).map(c => card(c.code ? face(c.code) : back(), c.uid, c.name));
  let extra = null, gone = null;
  const list = all => [...cards, ...(extra ? [extra] : [])].filter(e => all || e !== gone);
  const fit = () => {
    const l = list(), m = l.length, w = width(), h = Math.round(w * 86 / 59), step = m > 1 ? Math.min(w * 1.04, (innerWidth - 24 - w) / (m - 1)) : 0;
    row.style.height = h + 'px';
    l.forEach((e, k) => {
      const u = k - (m - 1) / 2;
      Object.assign(e.style, { width: w + 'px', height: h + 'px', left: (innerWidth / 2 + u * step - w / 2).toFixed(1) + 'px', bottom: (-u * u * 1.5).toFixed(1) + 'px', transform: `rotate(${(u * 3).toFixed(1)}deg)`, zIndex: String(k + 1) });
    });
  };
  fit();
  ui.appendChild(row);
  const small = root.querySelector('#handHold'); if (small) { keep(small); small.style.visibility = 'hidden'; } // 閉じた手札の小さい扇は、重なるので演出の間は隠す
  const isDrawn = e => (drawsHere ? e === extra : Number(e.dataset.uid) === deal.draw?.uid);
  const isPicked = e => !choose && Number(e.dataset.uid) === deal.discard?.uid;

  /* ---------- 相手の側：引いた札・捨てた札は、演出に出さない（出すのは見ている人の札だけ・先輩 12-14）。相手の手札から使った発動の札だけ隠す ---------- */
  for (const e of root.querySelectorAll(`#hand1 > [data-uid="${self}"]`)) { keep(e); e.style.visibility = 'hidden'; }

  /* ---------- 山札・墓地の枚数 ---------- */
  const cnt = key => root.querySelector(`[data-pile="${key}"] .cnt`);
  const piles = [0, 1].map(p => ['deck', 'gy'].map(z => { const n = cnt(`${p}:${z}`), was = n?.textContent; if (n) undo.push(() => { n.textContent = was; }); return { n, was: Number(was) }; }));
  const write = (c, v) => { if (c.n && Number.isFinite(v) && c.n.textContent !== String(v)) c.n.textContent = String(v); };
  const counts = (drawn, sent) => { // sent：捨てた札が穴に消えた（1）／発動した札も墓地に届いた（2）
    for (const p of [0, 1]) {
      const me = p === seat, [dk, gy] = piles[p];
      if (drawsHere) write(dk, Math.max(0, dk.was - (drawn ? 1 : 0)));
      write(gy, gy.was + (sent >= 1 ? 1 : 0) + (sent >= 2 && me === casterIsMe ? 1 : 0));
    }
  };

  const gyEl = root.querySelector(`[data-pile="${seat}:gy"]`);
  return {
    phase: deal.phase, hand: row, piles: gyEl ? [gyEl] : [], drawn: { face: drawnFace, name: deal.draw?.name || '手札', def: null },
    list: all => list(all).map(e => ({ el: e, face: choose ? (faces.get(e) || drawnFace) : isPicked(e) ? discardFace : drawnFace, drawn: isDrawn(e) })),
    add(on) {
      if (!drawsHere) return cards.find(isDrawn) || null;
      if (on && !extra) { extra = card(drawnFace, deal.draw?.uid, deal.draw?.name); fit(); }
      else if (!on && extra) { extra.remove(); extra = null; fit(); }
      return extra;
    },
    discard(el, on) {
      const was = gone; gone = on ? el : null;
      if (was && was !== gone) was.style.visibility = '';
      if (gone) gone.style.visibility = 'hidden';
      if (was !== gone) fit();
    },
    /** 捨てる札は、左から何番目か */
    pickIndex: () => list(true).findIndex(isPicked),
    counts,
    restore() { row.remove(); for (const f of undo.splice(0).reverse()) { try { f(); } catch { /* 消えた札 */ } } },
  };
}
