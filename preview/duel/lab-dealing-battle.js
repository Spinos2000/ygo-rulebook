// 暗黒界の取引の「対戦の卓」：自分の手札は同じ札を画面の下に並べ、相手の手札は卓の欄の場所を使う。中身（引いた札・捨てた札）は対戦の実際の結果（写しの deal）。
// 変えるのは見た目だけ（style と、足した仮の札）。restore() で全部もとに戻る。見本の卓は lab-dealing-table.js
// phase：'draw'＝引く所だけ（選ぶ前）／'discard'＝捨てる所だけ（決まった後）／'full'＝通し（選ぶことが無かった時）
export function battleDealTable({ root, ui, deal, self, seat, casterIsMe, face, back }) {
  const doc = root.ownerDocument, undo = [];
  const keep = e => { const st = e.getAttribute('style'); undo.push(() => { st == null ? e.removeAttribute('style') : e.setAttribute('style', st); }); };
  const num = (e, k) => parseFloat(e.style.getPropertyValue(k)) || 0;

  /* ---------- 自分の手札 ----------
   * 卓の手札の欄は演出の間は隠れる（閉じていることもある）ので、同じ札を画面の下に並べて使う。足す・抜くたびに詰め直す */
  const drawsHere = deal.phase !== 'discard';
  const drawnFace = deal.draw?.code ? face(deal.draw.code) : back();
  const discardFace = deal.discard?.code ? face(deal.discard.code) : null;
  const row = doc.createElement('div');
  row.style.cssText = 'position:fixed;left:0;right:0;bottom:12px;z-index:1;pointer-events:none;transition:transform .35s ease';
  const held = (deal.hand || []).length + (drawsHere ? 1 : 0);
  const width = () => Math.round(Math.min(84, Math.max(40, (innerWidth - 32) / Math.max(3.6, held * .9))));
  const card = (src, uid, name) => {
    const c = doc.createElement('canvas'); c.width = src.width; c.height = src.height; c.getContext('2d').drawImage(src, 0, 0);
    c.dataset.uid = String(uid); c.setAttribute('aria-label', name || 'カード');
    c.style.cssText = 'position:absolute;bottom:0;border-radius:5px;box-shadow:0 3px 8px rgba(0,0,0,.45);transition:left .25s ease,transform .25s ease';
    row.appendChild(c); return c;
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
  const isPicked = e => Number(e.dataset.uid) === deal.discard?.uid;

  /** 相手の手札の扇（卓の欄の場所へ出し入れする）。足す・抜くたびに左右の端はそのままで詰め直す */
  const fan = (box, make) => {
    const els = box ? [...box.querySelectorAll(':scope > [data-uid]')] : [];
    els.forEach(keep);
    for (const e of els) if (Number(e.dataset.uid) === self) e.style.visibility = 'hidden';
    const cards = els.filter(e => Number(e.dataset.uid) !== self);
    const f = cards.length ? { x0: num(cards[0], '--tx'), x1: num(cards[cards.length - 1], '--tx'), r0: num(cards[0], '--rot'), r1: num(cards[cards.length - 1], '--rot'),
      lo: Math.min(...cards.map(e => num(e, '--ty'))), hi: Math.max(...cards.map(e => num(e, '--ty'))) } : null;
    if (f && cards.length === 1) { const w = cards[0].offsetWidth || 30; f.x0 -= w * .3; f.x1 += w * .3; f.r0 -= 4; f.r1 += 4; }   // 1枚だけの時は、足す札と重ならないように左右に開く
    let extra = null, gone = null;
    const list = all => [...cards, ...(extra ? [extra] : [])].filter(e => all || e !== gone);
    const fit = () => {
      if (!f) return;
      const l = list(), m = l.length;
      l.forEach((e, k) => {
        const u = m > 1 ? k / (m - 1) : .5;
        e.style.setProperty('--tx', (f.x0 + (f.x1 - f.x0) * u).toFixed(1) + 'px'); e.style.setProperty('--rot', (f.r0 + (f.r1 - f.r0) * u).toFixed(1) + 'deg');
        e.style.setProperty('--ty', (f.lo + (f.hi - f.lo) * (u * 2 - 1) ** 2).toFixed(1) + 'px'); e.style.setProperty('--z', String(k + 1));
      });
    };
    return {
      box, list, cards: () => cards,
      extra: () => extra,
      add(on) {
        if (on && !extra && box) { extra = make(cards[cards.length - 1]); extra.removeAttribute('data-uid'); box.appendChild(extra); fit(); }
        else if (!on && extra) { extra.remove(); extra = null; fit(); }
        return extra;
      },
      take(e) { if (gone && gone !== e) gone.style.visibility = ''; const was = gone; gone = e; if (gone) gone.style.visibility = 'hidden'; if (was !== gone) fit(); },
      clear() { if (extra) { extra.remove(); extra = null; } gone = null; },
    };
  };

  /* ---------- 相手の側（引いた札は伏せたまま。捨てた札は表） ---------- */
  const theirs = fan(root.querySelector('#hand1'), last => {
    const el = last ? last.cloneNode(true) : doc.createElement('span');
    if (!last) el.className = 'card back';
    return el;
  });
  const oppGone = () => theirs.cards().find(e => Number(e.dataset.uid) === deal.oppDiscard?.uid) || theirs.list(true).slice(-1)[0] || null;
  const rectNear = el => (el || theirs.list(true).slice(-1)[0] || theirs.box)?.getBoundingClientRect();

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
    list: all => list(all).map(e => ({ el: e, face: isPicked(e) ? discardFace : drawnFace, drawn: isDrawn(e) })),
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
    foe: {
      draw: !!deal.oppDraw && drawsHere, back: back(), discard: deal.oppDiscard?.code ? { face: face(deal.oppDiscard.code) } : null,
      add: on => theirs.add(on),
      slot: () => rectNear(theirs.extra()),
      from: () => rectNear(oppGone()),
      width: () => (theirs.extra() || oppGone() || theirs.list(true)[0])?.offsetWidth || 30,
      take(on) { theirs.take(on ? oppGone() : null); },
    },
    counts,
    restore() { row.remove(); theirs.clear(); for (const f of undo.splice(0).reverse()) { try { f(); } catch { /* 消えた札 */ } } },
  };
}
