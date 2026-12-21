// ディメンション・マジックの見本の卓を用意する（lab-45.html?card=dimension。この画面の中だけ。卓の本当の状態は変えない）
// ・選べる札：自分の場の魔法使い（リリース）／手札の魔法使い（特殊召喚。見本の卓の手札には魔法使いがいないので、この画面だけ2枚足す）／相手のモンスター（破壊）
// ・特殊召喚された魔法使いは、リリースされた魔法使いのいたマスに、卓の札と同じ形で残す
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
  const race = el => pool[cards[el.dataset.uid]?.code]?.race;
  const info = (el, side) => {
    const c = cards[el.dataset.uid], z = el.closest('[data-zone]').dataset.zone.split(':');
    return { el, side, col: Number(z[2]), code: c.code, name: pool[c.code]?.name || 'カード', face: win.fx3dCard(c.code) };
  };

  // 自分の場の魔法使い（リリースできる）。いなければ、いちばん左のモンスターで代用
  const mine = [...root.querySelectorAll('#board [data-zone^="0:mz"] [data-uid], #board [data-zone^="0:emz"] [data-uid]')];
  let wizards = mine.filter(e => race(e) === '魔法使い族'); if (!wizards.length) wizards = mine.slice(0, 1);
  const rel = wizards.map(e => info(e, 0));
  // 場のモンスター（破壊できる）：相手のモンスター
  const foes = [...root.querySelectorAll('#board [data-zone^="1:mz"] [data-uid], #board [data-zone^="1:emz"] [data-uid]')].map(e => info(e, 1));

  // 手札の魔法使い：手札の右端に足して、扇を詰め直す
  const hold = root.getElementById('hand0'), added = [];
  const num = (e, k) => parseFloat(e.style.getPropertyValue(k)) || 0;
  const add = (d, uid) => {
    const old = [...hold.querySelectorAll(':scope > [data-uid]')], last = old[old.length - 1], first = old[0], n = old.length;
    const b = make(d, uid); b.setAttribute('style', last?.getAttribute('style') || ''); hold.appendChild(b);
    if (n > 1) {
      const x0 = num(first, '--tx'), x1 = num(last, '--tx'), r0 = num(first, '--rot'), r1 = num(last, '--rot'), y = old.map(e => num(e, '--ty')), lo = Math.min(...y), hi = Math.max(...y);
      [...old, b].forEach((e, k) => { const u = k / n; e.style.setProperty('--tx', (x0 + (x1 - x0) * u).toFixed(1) + 'px'); e.style.setProperty('--rot', (r0 + (r1 - r0) * u).toFixed(1) + 'deg'); e.style.setProperty('--ty', (lo + (hi - lo) * (u * 2 - 1) ** 2).toFixed(1) + 'px'); e.style.setProperty('--z', String(k + 1)); });
    }
    added.push(b); return b;
  };
  const handDefs = ['黒き森のウィッチ', '熟練の黒魔術師'].map(code).filter(Boolean).map(c => ({ code: c, def: pool[c] }));
  const hand = handDefs.map(({ code: c, def }, i) => ({ el: add(def, 99010 + i), code: c, name: def.name, def, face: win.fx3dCard(c) }));

  // 特殊召喚された魔法使い：リリースされた魔法使いのいたマスに残す（卓の場の札と同じ形）
  const landed = [];
  const own = [0, 1].map(p => root.querySelector(`[data-pile="${p}:gy"]`)), counts = own.map(e => e?.querySelector('.cnt'));
  return {
    rel, hand, foes, handBox: hold, piles: own, counts, base: counts.map(n => Number(n?.textContent) || 0),
    /** i 番の手札の魔法使いを、release 番のリリースされた魔法使いのマスに出す／片づける */
    land(on, i, r) {
      const zone = rel[r].el.closest('[data-zone]');
      landed.forEach((e, k) => { if (e && (!on || k !== i) && e.style.display !== 'none') e.style.display = 'none'; });   // 別の札で再生した時に、前の札が残らないように
      let el = landed[i];
      if (!el) { el = landed[i] = make(hand[i].def, 99020 + i); el.setAttribute('aria-label', hand[i].name + '（攻撃表示）'); el.style.display = 'none'; }
      if (on && el.parentNode !== zone) zone.appendChild(el);
      const want = on ? '' : 'none'; if (el.style.display !== want) el.style.display = want;
    },
  };
}
