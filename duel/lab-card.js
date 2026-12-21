// 札のデザインの見比べ（試作版だけ）。A＝今の盤の札（卓の部品の写し）／B＝今の演出の札（fx3dCard）／C・D・E＝新しい案。
// 絵の中身は今と同じ仮の一文字・記号（公式の絵や枠の意匠は使わない）
const $ = id => document.getElementById(id), Q = new URLSearchParams(location.search);
const PLANS = {
  A: ['今の盤の札', '今の卓で盤に置かれる札そのもの。'], B: ['今の演出の札', '演出で飛ぶ時の札（本番の描き方）。盤の札とは名前の帯や数字が違います。'],
  C: ['実用型', '枠の色の太い帯に大きな名前、攻撃力は赤・守備力は青の大きな数字。'], D: ['絵を大きく', '絵を札いっぱいに。名前は上の帯、数字は下の黒い札。'], E: ['豪華箔', '金の面取り枠と箔の名前板、宝石の属性。'],
};
const NAMES = ['ブラック・マジシャン', 'クリッター', '青眼の究極竜', '死者蘇生', '聖なるバリア －ミラーフォース－', '神の宣告'];
const KINDS = ['通常モンスター', '効果モンスター', '融合モンスター', '魔法', '罠（長い名前）', 'カウンター罠'];
const ATTR = { 闇: '#534ab7', 光: '#a87f16', 地: '#8a6a3a', 水: '#2f6fb0', 炎: '#c4473a', 風: '#2e8b57', 神: '#a9841f' };
const RACE = { ドラゴン族: '竜', 魔法使い族: '魔', 機械族: '機', 戦士族: '戦', 悪魔族: '悪', 天使族: '天', アンデット族: '屍', 獣族: '獣', 獣戦士族: '獣', 鳥獣族: '鳥', 爬虫類族: '爬', 恐竜族: '恐', 水族: '水', 海竜族: '海', 魚族: '魚', 炎族: '炎', 雷族: '雷', 岩石族: '岩', 植物族: '植', 昆虫族: '虫', 幻神獣族: '神' };
const SMARK = { 通常: '✦', 速攻: '➶', 永続: '∞', 装備: '⚔', フィールド: '◈', 儀式: '✧' }, TMARK = { 通常: '◆', 永続: '∞', カウンター: '↺' };
const FRAME = { normal: '通常', effect: '効果', ritual: '儀式', fusion: '融合' };
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
main().catch(e => { $('wait').hidden = false; $('wait').textContent = '表示できませんでした：' + e.message; console.error(e); });

async function main() {
  const { CARD_POOL } = await import('./data/cardpool.js');
  const codes = NAMES.map(n => { const c = Object.keys(CARD_POOL).find(k => CARD_POOL[k].name === n); if (!c) throw new Error('カードがありません：' + n); return c; });
  const data = codes.map(c => CARD_POOL[c]);

  // ---------- 今の卓から、盤の札の部品と見た目の決まり、演出の札の絵を写す ----------
  const frame = $('table'); frame.src = 'demo3d.html';
  const win = await new Promise((ok, ng) => {
    const t0 = performance.now(), iv = setInterval(() => {
      const w = frame.contentWindow;
      if (w?.__duel?.state && w.fx3dCard && w.document.getElementById('duel-host')?.shadowRoot?.querySelector('#board [data-uid]')) { clearInterval(iv); ok(w); }
      else if (performance.now() - t0 > 90000) { clearInterval(iv); ng(new Error('卓が開けません')); }
    }, 100);
  });
  await new Promise(ok => setTimeout(ok, 1200));
  const root = () => win.document.getElementById('duel-host').shadowRoot;
  const temp = structuredClone(win.__duel.state), P0 = temp.players[0], spare = [...P0.deck];
  P0.mzone = [null, null, null, null, null]; P0.szone = [null, null, null, null, null];
  codes.forEach((code, i) => {
    const d = data[i], key = d.kind === 'monster' ? 'mzone' : 'szone', at = P0[key].indexOf(null), u = spare.pop();
    Object.assign(temp.cards[u], { code, zone: key, index: at, faceUp: true, position: 'atk', controller: 0, owner: 0 }); P0[key][at] = u;
  });
  win.__duel.load(temp); await new Promise(ok => setTimeout(ok, 900));
  const boardHtml = NAMES.map(n => { const e = [...root().querySelectorAll('#board [data-zone^="0:"] .card')].find(c => c.getAttribute('aria-label') === n); if (!e) throw new Error('盤の札を写せません：' + n); const k = e.cloneNode(true); for (const a of ['data-uid', 'aria-label', 'style']) k.removeAttribute(a); k.classList.remove('sel', 'can', 'picked'); k.querySelectorAll('.ctr, .badge').forEach(x => x.remove()); return k.outerHTML; });
  const sample = root().querySelector('#board [data-zone^="0:mz"] .card'), RATIO = sample.offsetWidth / sample.parentElement.offsetWidth, ZH = sample.parentElement.offsetHeight / sample.parentElement.offsetWidth;
  const css = [...root().querySelectorAll('style')].map(s => s.textContent).join('\n') + [...(root().adoptedStyleSheets || [])].map(s => [...s.cssRules].map(r => r.cssText).join('\n')).join('\n');
  const varsCss = [...win.document.querySelectorAll('style')].map(s => s.textContent).join('\n').match(/:root\s*\{[^}]*\}/g)?.join('\n') || '';
  for (const l of win.document.querySelectorAll('link[rel="stylesheet"]')) { const c = document.createElement('link'); c.rel = 'stylesheet'; c.href = l.href; document.head.appendChild(c); }
  const fxImg = codes.map(c => win.fx3dCard(c).toDataURL('image/png')), backImg = win.fx3dBack().toDataURL('image/png');
  const sheet = new CSSStyleSheet(); sheet.replaceSync(css + '\n' + varsCss.replace(/:root/g, ':host'));

  /** A：盤の札を幅 w px で */
  const boardCard = (html, w) => {
    const host = document.createElement('div'); host.style.cssText = `width:${w}px;height:${w * 86 / 59}px;display:flex;align-items:center;justify-content:center`;
    const sh = host.attachShadow({ mode: 'open' }); sh.adoptedStyleSheets = [sheet];
    const zw = w / RATIO;
    sh.innerHTML = `<div class="droot" style="position:static;min-height:0;height:auto;width:auto;padding:0;margin:0;background:none;display:block;overflow:visible"><div class="fly-layer" style="position:static;display:block"><div class="zone mz fly-zone" style="position:relative;width:${zw}px;height:${zw * ZH}px;margin:0;flex:none">${html}</div></div></div>`;
    return host;
  };
  const picture = (src, w) => { const i = document.createElement('img'); i.src = src; i.alt = ''; i.style.cssText = `width:${w}px;aspect-ratio:59/86;display:block;border-radius:4px;box-shadow:0 2px 5px rgba(0,0,0,.4)`; return i; };
  /** C・D・E。size：lg｜md｜sm */
  const newCard = (v, i, w, size) => {
    const el = document.createElement('div');
    el.style.width = w + 'px';
    if (i === 'back') { el.className = `nc bk v${v} ${size}`; el.innerHTML = '<span class="in"></span>'; return el; }
    const d = data[i], mon = d.kind === 'monster', fr = d.kind === 'spell' ? 'spell' : d.kind === 'trap' ? 'trap' : d.frame;
    const attr = mon ? d.attribute || '？' : d.kind === 'spell' ? '魔' : '罠', ac = mon ? ATTR[d.attribute] || '#6a6e7e' : d.kind === 'spell' ? '#0f6e56' : '#993556';
    const mark = mon ? RACE[d.race] || (d.race || '？').charAt(0) : (d.kind === 'spell' ? SMARK : TMARK)[d.subtype] || '◆';
    const text = String(d.text || '').replace(/^[①-⑳]：/, '').replace(/\s+/g, '');
    const head = `<span class="head"><span class="n${d.name.length > 12 ? ' long' : ''}">${esc(d.name)}</span><b class="at">${esc(attr)}</b></span>`;
    const top = mon ? `<span class="lv">${'<i></i>'.repeat(Math.min(12, d.level || 0))}</span>` : `<span class="sp">${d.kind === 'spell' ? '魔法' : '罠'}</span>`;
    const info = mon ? `<span class="info">【${esc(d.race || '')}／${FRAME[d.frame] || '効果'}】</span>` : `<span class="info">【${d.kind === 'spell' ? '魔法' : '罠'}カード】${esc(mark)} ${esc(text.slice(0, 24))}</span>`;
    const foot = mon ? `<span class="foot"><span class="ad"><span class="num"><small>ATK</small>${d.atk}</span><span class="num"><small>DEF</small>${d.def}</span></span></span>` : `<span class="foot"><span class="kd">${esc(d.subtype)}${d.kind === 'spell' ? '魔法' : '罠'}</span></span>`;
    el.className = `nc v${v} ${size} f-${fr} ${mon ? 'mon' : 'mg'}`; el.style.setProperty('--ac', ac);
    el.innerHTML = `<span class="in">${v === 'E' ? '<span class="enamel"></span>' : ''}<span class="art">${esc(mark)}</span>${head}${top}${info}${foot}</span>`;
    return el;
  };
  const card = (v, i, w, size) => (v === 'A' ? boardCard(i === 'back' ? '<span class="card back"></span>' : boardHtml[i], w) : v === 'B' ? picture(i === 'back' ? backImg : fxImg[i], w) : newCard(v, i, w, size));

  const main = $('main'), ids = [...NAMES.keys(), 'back'], label = i => (i === 'back' ? '裏面' : KINDS[i]);
  const el = (tag, cls, html) => { const e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; };
  const strip = (v, w, size) => { const s = el('div', 'strip'); for (const i of ids) { const b = el('div'); b.append(card(v, i, w, size), el('div', 'cap', label(i))); s.appendChild(b); } return s; };
  const mat = v => {
    const m = el('div', 'mat');
    for (const list of [[0, 1, 2, 3, 4], [5, 'back', 4, 0, 'back']]) { const r = el('div', 'row'); for (const i of list) { const c = el('div'); c.appendChild(card(v, i, 48, 'sm')); r.appendChild(c); } m.appendChild(r); }
    return m;
  };
  const hand = v => { const h = el('div', 'hand'), list = [0, 1, 3, 4, 2]; list.forEach((i, k) => { const b = el('div'); b.style.transform = `rotate(${(k - 2) * 6}deg) translateY(${Math.abs(k - 2) * 7}px)`; b.appendChild(card(v, i, 96, 'md')); h.appendChild(b); }); return h; };
  const show = v => {
    main.innerHTML = '';
    for (const b of $('tabs').children) b.classList.toggle('on', b.dataset.v === v);
    if (v === 'all') {
      $('note').textContent = '同じ札を5案で横に並べています。';
      for (const [title, w, size] of [['③ 盤の大きさ', 54, 'sm'], ['② 手札の大きさ', 72, 'md'], ['① 大きい表示', 76, 'lg']]) {
        main.appendChild(el('h2', '', title));
        const g = el('div', 'grid');
        for (const p of Object.keys(PLANS)) { g.appendChild(el('b', '', p)); for (const i of [0, 1, 3, 4]) g.appendChild(card(p, i, w, size)); }
        main.appendChild(g);
      }
      return;
    }
    $('note').textContent = `案${v}「${PLANS[v][0]}」：${PLANS[v][1]}`;
    main.append(el('h2', '', '③ 盤の大きさ（9遠近の傾き）'), mat(v), el('h2', '', '② 手札の大きさ'), hand(v), strip(v, 96, 'md'), el('h2', '', '① 大きい表示（横に送れます）'), strip(v, 236, 'lg'));
  };
  for (const [v, name] of [...Object.keys(PLANS).map(k => [k, k]), ['all', '横並び']]) { const b = el('button', '', name); b.type = 'button'; b.dataset.v = v; b.onclick = () => { show(v); scrollTo(0, 0); }; $('tabs').appendChild(b); }
  window.__show = show;
  $('wait').hidden = true;
  show(Q.get('v') || 'A');
}
