// 融合の見本の卓を用意する（lab-45.html?card=fusion。この画面の中だけ。卓の本当の状態は変えない）
// ・素材にできる札：自分のフィールドのモンスター。見本の卓は2体しかいないので、空いているマスにもう1体の写しを足して3体から選べるようにする（この画面だけの写し）
// ・融合モンスター（超魔導剣士－ブラック・パラディン）：EXの山から出て、選んだ自分のモンスターゾーンに、卓の札と同じ形で残る
// ・素材に選ばれたモンスターは場から抜けて、墓地へ（枚数が＋2）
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
  const meta = () => root.querySelector('#side0 .meta'), metaWas = meta()?.textContent;
  const grave = root.querySelector('[data-pile="0:gy"]'), extra = root.querySelector('[data-pile="0:extra"]');
  const graveWas = grave?.querySelector('.cnt')?.textContent, extraWas = extra?.querySelector('.cnt')?.textContent, handN = root.querySelectorAll('#hand0 > [data-uid]').length;
  const write = (n, s) => { if (n && n.textContent !== s) n.textContent = s; };
  // 自分のモンスターゾーン（左から）。場のモンスターが素材の候補
  const zoneEls = [...root.querySelectorAll('#board [data-zone^="0:mz"]')];
  let mine = zoneEls.map(z => z.querySelector('[data-uid]')).filter(Boolean);
  // 見本の卓にはモンスターが2体しかいないので、空いているマスに1体の写しを足す（この画面だけ）
  let decoy = null;
  if (mine.length && mine.length < 3) {
    const empty = zoneEls.filter(z => !z.querySelector('[data-uid]')).sort((a, b) => Math.abs(Number(a.dataset.zone.split(':')[2]) - 2) - Math.abs(Number(b.dataset.zone.split(':')[2]) - 2))[0];
    if (empty) {
      const src = mine[mine.length - 1];
      decoy = src.cloneNode(true); decoy.dataset.uid = '99061'; cards[99061] = { ...cards[src.dataset.uid], uid: 99061 };
      empty.appendChild(decoy); mine = zoneEls.map(z => z.querySelector('[data-uid]')).filter(Boolean);
    }
  }
  const FUS = code('超魔導剣士－ブラック・パラディン');
  const fus = { code: FUS, def: pool[FUS], face: win.fx3dCard(FUS) };
  const cands = mine.map(el => ({ el, zone: el.closest('[data-zone]'), face: win.fx3dCard(cards[el.dataset.uid]?.code), name: el.getAttribute('aria-label') || 'モンスター' }));
  const zones = zoneEls.map(el => ({ el, col: Number(el.dataset.zone.split(':')[2]) }));
  let landed = null;
  const hidden = new Set(), gone = new Set();
  return {
    cands, zones, fus, extra, grave, hand: root.getElementById('hand0'),
    /** 場のモンスターを隠す／出す（3Dの札が浮いている間は隠す） */
    hide(el, on) { if (on) { hidden.add(el); if (el.style.visibility !== 'hidden') el.style.visibility = 'hidden'; } else { hidden.delete(el); if (el.style.visibility) el.style.visibility = ''; } },
    /** 素材が渦に消えた後は、場から取り除く（場所を空ける） */
    gone(el, on) { if (on) { gone.add(el); if (el.style.display !== 'none') el.style.display = 'none'; } else if (gone.delete(el)) el.style.display = ''; },
    /** 融合モンスターを選んだゾーンに残す／片づける */
    land(on, zoneEl) {
      if (!landed) { landed = make(fus.def, 99050); landed.setAttribute('aria-label', fus.def.name + '（攻撃表示）'); landed.style.display = 'none'; }
      if (on && zoneEl && landed.parentNode !== zoneEl) zoneEl.appendChild(landed);
      const want = on ? '' : 'none'; if (landed.style.display !== want) landed.style.display = want;
    },
    restore() { for (const el of [...hidden]) { el.style.visibility = ''; } hidden.clear(); for (const el of [...gone]) { el.style.display = ''; } gone.clear(); if (landed) landed.style.display = 'none'; },
    counts(gyN, exOut, castOut) { // 墓地へ gyN 枚／EXから1体出た／発動札が手札から離れた
      write(grave?.querySelector('.cnt'), String(Number(graveWas) + gyN));
      if (extra?.querySelector('.cnt') && extraWas != null) write(extra.querySelector('.cnt'), String(Math.max(0, Number(extraWas) - (exOut ? 1 : 0))));
      const m = meta();
      if (m && metaWas) write(m, metaWas.replace(/手札[0-9]+/, '手札' + Math.max(0, handN - (castOut ? 1 : 0))));
    },
  };
}
