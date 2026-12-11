// 暗黒界の取引の見本の卓を用意する（lab-45.html?card=dealing。この画面の中だけ。卓の本当の状態は変えない）
// ・引く札：山札から1枚（この画面では魔法使いの1枚）。手札の右端に足して、扇を詰め直す
// ・捨てる札：手札から1枚選ぶ。選ばれた札は手札から抜けて、扇を詰め直す
export async function prepare({ win, doc, root, cards }) {
  const { CARD_POOL: pool } = await import('./data/cardpool.js');
  const code = n => Object.keys(pool).find(c => pool[c].name === n);
  const COLOR = { 闇: '#534ab7', 光: '#b8902a', 地: '#8a6a3a', 水: '#2f6fb0', 炎: '#c4473a', 風: '#2e8b57', 神: '#a9841f' };
  const GLYPH = { ドラゴン族: '竜', 魔法使い族: '魔', 機械族: '機', 戦士族: '戦', 悪魔族: '悪' };
  const KIND = { normal: '通常', effect: '効果', ritual: '儀式', fusion: '融合' };
  const make = (d, uid) => {
    const color = COLOR[d.attribute] || '#6a6e7e', b = doc.createElement('button');
    b.type = 'button'; b.className = `card f-${d.frame} r-n`; b.dataset.uid = String(uid); b.setAttribute('aria-label', d.name);
    b.innerHTML = `<span class="top"><span class="n">${d.name}</span><b class="at" style="background:${color}">${d.attribute}</b></span><span class="lv">${'<i></i>'.repeat(d.level)}</span><span class="art" style="--atc:${color}">${GLYPH[d.race] || d.race.charAt(0)}</span><span class="tb"><b>【${d.race}／${KIND[d.frame] || '効果'}】</b><span class="ad"><span><i>ATK/</i>${d.atk}</span><span><i>DEF/</i>${d.def}</span></span></span>`;
    return b;
  };
  const hold = root.getElementById('hand0');
  const num = (e, k) => parseFloat(e.style.getPropertyValue(k)) || 0;
  const orig = [...hold.querySelectorAll(':scope > [data-uid]')];
  const saved = orig.map(e => [e, e.getAttribute('style')]);
  const fan = orig.length ? { x0: num(orig[0], '--tx'), x1: num(orig[orig.length - 1], '--tx'), r0: num(orig[0], '--rot'), r1: num(orig[orig.length - 1], '--rot'),
    lo: Math.min(...orig.map(e => num(e, '--ty'))), hi: Math.max(...orig.map(e => num(e, '--ty'))) } : null;
  const face = e => win.fx3dCard(cards[e.dataset.uid]?.code);
  const faces = new Map(orig.map(e => [e, face(e)]));
  const def = pool[code('黒き森のウィッチ')] || pool[code('ブラック・マジシャン')];
  let drawnEl = null, gone = null;
  const drawnFace = win.fx3dCard(code('黒き森のウィッチ') || code('ブラック・マジシャン'));
  const fit = () => { // 手札の扇を、今の枚数で詰め直す（左右の端は元のまま）
    const list = [...orig, ...(drawnEl ? [drawnEl] : [])].filter(e => e !== gone), m = list.length;
    if (!fan) return;
    list.forEach((e, k) => {
      const u = m > 1 ? k / (m - 1) : .5;
      e.style.setProperty('--tx', (fan.x0 + (fan.x1 - fan.x0) * u).toFixed(1) + 'px'); e.style.setProperty('--rot', (fan.r0 + (fan.r1 - fan.r0) * u).toFixed(1) + 'deg');
      e.style.setProperty('--ty', (fan.lo + (fan.hi - fan.lo) * (u * 2 - 1) ** 2).toFixed(1) + 'px'); e.style.setProperty('--z', String(k + 1));
    });
  };
  const meta = () => root.querySelector('#side0 .meta'), metaWas = meta()?.textContent;
  const deck = root.querySelector('[data-pile="0:deck"]'), grave = root.querySelector('[data-pile="0:gy"]');
  const deckWas = deck?.querySelector('.cnt')?.textContent, graveWas = grave?.querySelector('.cnt')?.textContent, handN = orig.length;
  const write = (n, s) => { if (n && n.textContent !== s) n.textContent = s; };
  return {
    hand: hold, piles: [grave], drawn: { face: drawnFace, name: def?.name || '手札', def },
    /** 今の手札（左から）：{ el, face } */
    list() { return [...orig, ...(drawnEl ? [drawnEl] : [])].filter(e => e !== gone).map(e => ({ el: e, face: e === drawnEl ? drawnFace : faces.get(e), drawn: e === drawnEl })); },
    /** 引いた札を手札の右端に足す／外す。足した札の要素を返す */
    add(on) {
      if (on && !drawnEl) { drawnEl = make(def, 99030); const last = orig[orig.length - 1]; drawnEl.setAttribute('style', last?.getAttribute('style') || ''); hold.appendChild(drawnEl); fit(); }
      else if (!on && drawnEl) { drawnEl.remove(); drawnEl = null; fit(); }
      return drawnEl;
    },
    /** 捨てる札を手札から抜く／戻す（el は list() の要素） */
    discard(el, on) {
      const was = gone;
      gone = on ? el : null;
      if (was && was !== gone) { was.style.visibility = ''; }
      if (gone) gone.style.visibility = 'hidden';
      if (was !== gone) fit();
    },
    /** 元の手札に戻す */
    restore() {
      if (drawnEl) { drawnEl.remove(); drawnEl = null; }
      gone = null;
      for (const [e, s] of saved) { s == null ? e.removeAttribute('style') : e.setAttribute('style', s); e.style.visibility = ''; }
    },
    counts(drawn, sent) { // 山札から1枚／墓地へ sent 枚
      write(deck?.querySelector('.cnt'), String(Number(deckWas) - (drawn ? 1 : 0)));
      write(grave?.querySelector('.cnt'), String(Number(graveWas) + sent));
      const m = meta();
      if (m && metaWas) write(m, metaWas.replace(/手札[0-9]+/, '手札' + (handN + (drawn ? 1 : 0) - (sent > 1 ? 1 : 0))).replace(/デッキ[0-9]+/, 'デッキ' + (Number(deckWas) - (drawn ? 1 : 0))));
    },
  };
}
