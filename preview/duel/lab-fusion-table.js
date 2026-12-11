// 融合の見本の卓を用意する（lab-45.html?card=fusion。この画面の中だけ。卓の本当の状態は変えない）
// ・素材にできる札：手札の右端に2枚足す（ブラック・マジシャン／バスター・ブレイダー）。足したあと扇を詰め直す
// ・選んだ素材は手札から抜け、墓地へ。融合モンスター（超魔導剣士－ブラック・パラディン）はEXの山から出て、自分の空いているモンスターゾーンに残る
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
  const Q = new URLSearchParams(location.search);
  const orig = [...hold.querySelectorAll(':scope > [data-uid]')];
  const saved = orig.map(e => [e, e.getAttribute('style')]);
  const fan = orig.length ? { x0: num(orig[0], '--tx'), x1: num(orig[orig.length - 1], '--tx'), r0: num(orig[0], '--rot'), r1: num(orig[orig.length - 1], '--rot'),
    lo: Math.min(...orig.map(e => num(e, '--ty'))), hi: Math.max(...orig.map(e => num(e, '--ty'))) } : null;
  const face = e => win.fx3dCard(cards[e.dataset.uid]?.code);
  const faces = new Map(orig.map(e => [e, face(e)]));
  // 素材（レシピ）と、できる融合モンスター
  const MAT = ['ブラック・マジシャン', 'バスター・ブレイダー'].map(code).filter(Boolean);
  const FUS = code('超魔導剣士－ブラック・パラディン');
  const matDefs = MAT.map(c => ({ code: c, def: pool[c], face: win.fx3dCard(c) }));
  const fus = { code: FUS, def: pool[FUS], face: win.fx3dCard(FUS) };
  let added = [], gone = new Set(), landed = null;
  const fit = () => { // 手札の扇を、今の枚数で詰め直す（左右の端は元のまま）
    const list = [...orig, ...added].filter(e => !gone.has(e)), m = list.length;
    if (!fan) return;
    list.forEach((e, k) => {
      const u = m > 1 ? k / (m - 1) : .5;
      e.style.setProperty('--tx', (fan.x0 + (fan.x1 - fan.x0) * u).toFixed(1) + 'px'); e.style.setProperty('--rot', (fan.r0 + (fan.r1 - fan.r0) * u).toFixed(1) + 'deg');
      e.style.setProperty('--ty', (fan.lo + (fan.hi - fan.lo) * (u * 2 - 1) ** 2).toFixed(1) + 'px'); e.style.setProperty('--z', String(k + 1));
    });
  };
  const meta = () => root.querySelector('#side0 .meta'), metaWas = meta()?.textContent;
  const grave = root.querySelector('[data-pile="0:gy"]'), extra = root.querySelector('[data-pile="0:extra"]');
  const graveWas = grave?.querySelector('.cnt')?.textContent, extraWas = extra?.querySelector('.cnt')?.textContent, handN = orig.length;
  const write = (n, s) => { if (n && n.textContent !== s) n.textContent = s; };
  // 融合モンスターが出る場所：自分の空いているモンスターゾーン（真ん中に近い所）
  const zones = [...root.querySelectorAll('#board [data-zone^="0:mz"]')].filter(e => !e.querySelector('[data-uid]'));
  const mid = e => Math.abs(Number(e.dataset.zone.split(':')[2]) - 2);
  const zone = zones.sort((a, b) => mid(a) - mid(b))[0] || null;
  return {
    hand: hold, mats: matDefs, fus, zone, extra, grave,
    /** 今の手札（左から）：{ el, face, mat }。mat＝素材にできる（番号。できない札は -1） */
    list(all) { return [...orig, ...added].filter(e => all || !gone.has(e)).map(e => { const k = added.indexOf(e); return { el: e, face: k >= 0 ? matDefs[k].face : faces.get(e), mat: k }; }); },
    /** 素材にできる札を手札の右端に足す／外す */
    add(on) {
      if (on && !added.length) { added = matDefs.map((d, i) => { const e = make(d.def, 99040 + i), last = orig[orig.length - 1]; e.setAttribute('style', last?.getAttribute('style') || ''); hold.appendChild(e); return e; }); fit(); }
      else if (!on && added.length) { for (const e of added) e.remove(); added = []; fit(); }
      return added;
    },
    /** 素材を手札から抜く／戻す */
    discard(els, on) {
      const was = [...gone]; gone = new Set(on ? els : []);
      for (const e of was) if (!gone.has(e)) e.style.visibility = '';
      for (const e of gone) e.style.visibility = 'hidden';
      if (was.length !== gone.size || was.some(e => !gone.has(e))) fit();
    },
    restore() {
      for (const e of added) e.remove(); added = []; gone = new Set();
      for (const [e, s] of saved) { s == null ? e.removeAttribute('style') : e.setAttribute('style', s); e.style.visibility = ''; }
      if (landed) landed.style.display = 'none';
    },
    /** 融合モンスターを場に残す／片づける */
    land(on) {
      if (!zone) return;
      if (!landed) { landed = make(fus.def, 99050); landed.setAttribute('aria-label', fus.def.name + '（攻撃表示）'); landed.style.display = 'none'; }
      if (on && landed.parentNode !== zone) zone.appendChild(landed);
      const want = on ? '' : 'none'; if (landed.style.display !== want) landed.style.display = want;
    },
    counts(matsOut, gyN, exOut, castOut) { // 手札から素材が抜けた／墓地へ gyN 枚／EXから1体出た／発動札が手札から離れた
      write(grave?.querySelector('.cnt'), String(Number(graveWas) + gyN));
      if (extra?.querySelector('.cnt') && extraWas != null) write(extra.querySelector('.cnt'), String(Math.max(0, Number(extraWas) - (exOut ? 1 : 0))));
      const m = meta(), h = handN + added.length - (matsOut ? 2 : 0) - (castOut ? 1 : 0);
      if (m && metaWas) write(m, metaWas.replace(/手札[0-9]+/, '手札' + Math.max(0, h)));
    },
  };
}
