// 墓地・除外・デッキ・EX・フィールドの確認UIの見比べ（試作版だけ）。卓は「9遠近」の置き方。今の卓（demo3d.html）を開き、この画面の中だけで並べ直す。
// 中身は見本（今の卓の状態は墓地などが空なので、このページで用意した物。卓の状態は変えない）
const $ = id => document.getElementById(id), DEG = 30, OUT = .62;
const KIND = { gy: '墓地', banished: '除外', deck: 'デッキ', extra: 'EX', field: 'フィールド' };
main().catch(e => { $('wait').hidden = false; $('wait').textContent = '表示できませんでした：' + e.message; console.error(e); });

async function main() {
  const frame = $('table'); frame.src = 'demo3d.html';
  const win = await new Promise((ok, ng) => {
    const t0 = performance.now(), iv = setInterval(() => {
      const w = frame.contentWindow;
      if (w?.__duel?.state && w.fx3dCard && w.document.getElementById('duel-host')?.shadowRoot?.querySelector('#board [data-uid]')) { clearInterval(iv); ok(w); }
      else if (performance.now() - t0 > 20000) { clearInterval(iv); ng(new Error('卓が開けません')); }
    }, 100);
  });
  const doc = win.document, root = doc.getElementById('duel-host').shadowRoot, board = root.getElementById('board');
  const hide = doc.createElement('style'); hide.textContent = '#list,#bar,#opts,#open,#shield{display:none!important}'; doc.head.appendChild(hide);
  await new Promise(ok => setTimeout(ok, 4000));
  { const h = board.getBoundingClientRect().height + 'px'; Object.assign(board.style, { height: h, minHeight: h, maxHeight: h, flex: 'none' }); }
  const { CARD_POOL } = await import('./data/cardpool.js');

  // 卓を「9遠近」に並べる（置き場の位置関係はそのまま。フィールド魔法の枠だけ無くす）
  const W = innerWidth, H = innerHeight, br = board.getBoundingClientRect(), cx = br.left + br.width / 2, cy = br.top + br.height / 2;
  const cells = [...root.querySelectorAll('#board [data-zone], #board [data-pile]')];
  const css = doc.createElement('style'); css.textContent = '#board [data-zone],#board [data-pile]{transition:none!important;border:1.5px solid rgba(140,190,168,.75)!important}'; root.appendChild(css);
  for (const e of cells) {
    const r = e.getBoundingClientRect(), x = r.left + r.width / 2 - cx, y = r.top + r.height / 2 - cy, kind = (e.dataset.zone || '').split(':')[1];
    if (kind === 'fz') { e.style.visibility = 'hidden'; continue; }
    if (e.dataset.pile) { e.style.translate = `${Math.sign(x) * 164.5 - x}px 0`; continue; }
    const who = e.dataset.zone.split(':')[0] === '1' ? -1 : 1, outer = Math.abs(y) > 90, to = who * (43 / 2 + r.height / 2 + (outer ? r.height + 3 : 0));
    e.style.translate = `${Math.round(x / 57) * 57 - x}px ${to - y}px`;
  }
  for (const e of [...root.querySelectorAll('header, #side0, #side1, #hand1, #tray, #hand0, #handHold')]) { if (win.getComputedStyle(e).position === 'static') e.style.position = 'relative'; e.style.zIndex = 5; }
  const P = H / 2 / Math.tan(35 * Math.PI / 360);
  const tilt = `translate(${W / 2 - cx}px,${H / 2 - cy}px) perspective(${P}px) translate(${cx - W / 2}px,${cy - H / 2}px) rotateX(${DEG}deg)`;
  board.style.transformOrigin = `${cx - br.left}px ${cy - br.top}px`; board.style.transform = tilt;
  const piles = cells.filter(e => e.dataset.pile);
  const far = Math.max(...piles.map(e => { const q = e.getBoundingClientRect(); return Math.abs(q.left + q.width / 2 - W / 2) + q.width * (.5 - OUT); }));
  const main = Math.max(...cells.filter(e => e.dataset.zone && !e.dataset.zone.includes(':fz:')).map(e => { const q = e.getBoundingClientRect(); return Math.max(W / 2 - q.left, q.right - W / 2); }));
  const K = Math.min(1.35, W / 2 / far, (W / 2 - 1) / main);
  board.style.transform = `scale(${K}) ` + tilt;

  // 見本の中身（0＝自分、1＝相手）
  const pick = names => names.map(n => Object.keys(CARD_POOL).find(c => CARD_POOL[c].name === n)).filter(Boolean);
  const S = win.__duel.state;
  const DATA = [
    { gy: pick(['死者蘇生', '手札抹殺', '熟練の黒魔術師', '増援', 'ブラック・ホール', 'サイクロン', '魔宮の賄賂']), banished: pick(['封印の黄金櫃', 'ブラック・マジシャン']), deck: S.players[0].deck.length, extra: Object.keys(CARD_POOL).filter(c => /fusion/i.test(CARD_POOL[c].frame || '')).slice(0, 3), field: { code: pick(['チキンレース'])[0] || null } },
    { gy: pick(['激流葬', '神の宣告', 'ボマー・ドラゴン']), banished: pick(['手札断殺']), deck: S.players[1].deck.length, extra: Object.keys(CARD_POOL).filter(c => /fusion/i.test(CARD_POOL[c].frame || '')).slice(3, 5), field: { code: pick(['死皇帝の陵墓'])[0] || null, down: true } },
  ];
  const count = (p, k) => (k === 'deck' ? DATA[p].deck : k === 'field' ? (DATA[p].field.code ? 1 : 0) : DATA[p][k].length);
  // そのとき見える中身：相手のEXと裏側の札は枚数だけ。デッキはどちらも中を見られない
  const view = (p, k) => {
    if (k === 'deck') return { note: `${count(p, k)}枚。デッキの中身は、${p ? '相手の物も自分の物も' : '自分の物でも'}見られません。` };
    if (k === 'extra' && p === 1) return { note: `${count(p, k)}枚。相手のEXデッキは枚数だけ分かります。` };
    if (k === 'field') { const f = DATA[p].field; if (!f.code) return { note: 'フィールド魔法はありません。' }; if (f.down && p === 1) return { note: '相手のフィールド魔法は裏側です。中身は見られません。' }; return { codes: [f.code] }; }
    return DATA[p][k].length ? { codes: DATA[p][k] } : { note: '0枚です。' };
  };
  const pictures = {};
  const picture = c => pictures[c] || (pictures[c] = win.fx3dCard(c).toDataURL('image/png'));

  // 盤の枚数の数字は見本に合わせ、画面の内側へ置き直す
  for (const e of piles) {
    const [p, k] = e.dataset.pile.split(':'), n = e.querySelector('.cnt');
    if (n && DATA[p] && k in KIND) n.textContent = count(Number(p), k);
    for (const t of e.querySelectorAll('.cnt, .pl')) {
      if (win.getComputedStyle(t).display === 'inline') t.style.display = 'inline-block';
      const q = t.getBoundingClientRect(), move = q.left < 2 ? 2 - q.left : q.right > W - 2 ? W - 2 - q.right : 0;
      if (move) t.style.translate = `${move / K}px 0`;
    }
  }

  const ui = $('ui');
  const el = (tag, cls, html) => { const e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; };
  const btn = (cls, html, on) => { const b = el('button', cls, html); b.type = 'button'; b.onclick = on; return b; };
  let ver = 'A';
  const shut = () => { for (const q of ui.querySelectorAll('#dim, #sheet, .fan, #fanbar, #detail')) q.remove(); };
  const dim = () => { const d = el('div'); d.id = 'dim'; d.onclick = shut; ui.appendChild(d); };
  const detail = code => {
    ui.querySelector('#detail')?.remove();
    const d = CARD_POOL[code], box = el('div'); box.id = 'detail';
    const img = el('img'); img.src = picture(code); img.alt = d.name;
    const text = el('div'); text.style.flex = '1';
    const h = el('h3'); h.textContent = d.name; const p = el('p'); p.textContent = d.text || '';
    text.append(h, p, btn('close', '閉じる', () => box.remove()));
    box.append(img, text); ui.appendChild(box);
  };
  const cardButtons = codes => codes.map(c => { const b = btn('', `<img src="${picture(c)}" alt="">`, () => detail(c)); b.title = CARD_POOL[c].name; return b; });
  const head = (p, k) => { const h = el('div', 'head'); h.append(el('h2', '', `${p ? '相手' : '自分'}の${KIND[k]}（${count(p, k)}）<small style="font-size:11px;margin-left:4px">見本</small>`), btn('close', '閉じる', shut)); return h; };
  const tabs = (p, k, go) => {
    const t = el('div', 'tabs');
    for (const key of Object.keys(KIND)) { const b = btn(key === k ? 'on' : '', `${KIND[key]} ${count(p, key)}`, () => go(p, key)); t.appendChild(b); }
    t.appendChild(btn('', p ? '自分へ' : '相手へ', () => go(1 - p, k)));
    return t;
  };
  // 下から出る一覧（案A・B）
  const sheet = (p, k) => {
    shut(); dim();
    const s = el('section'); s.id = 'sheet';
    const body = el('div', 'body'), v = view(p, k);
    if (v.codes) { const g = el('div', 'grid'); g.append(...cardButtons(v.codes)); body.appendChild(g); } else body.appendChild(el('p', 'note', v.note));
    s.append(head(p, k), tabs(p, k, sheet), body); ui.appendChild(s);
  };
  const pileRect = (p, k) => root.querySelector(`#board [data-pile="${p}:${k}"]`)?.getBoundingClientRect();
  // 置き場の位置から扇に開く（案C）
  const fan = (p, k, from) => {
    shut(); dim();
    const r = pileRect(p, k) || from || pileRect(p, 'gy'), v = view(p, k);
    const sx = Math.min(W - 24, Math.max(24, r.left + r.width / 2)), sy = r.top + r.height / 2;
    const bar = el('div'); bar.id = 'fanbar';
    bar.style[p ? 'top' : 'bottom'] = p ? '6px' : '44px';
    bar.append(head(p, k), tabs(p, k, (np, nk) => fan(np, nk, r)));
    if (v.note) bar.appendChild(el('p', 'note', v.note)).style.padding = '0 8px';
    ui.appendChild(bar);
    if (!v.codes) return;
    const box = el('div', 'fan'); ui.appendChild(box);
    const list = cardButtons(v.codes), n = list.length, cw = 64, ch = 93, midY = p ? H * .36 : H * .6, step = Math.min(cw + 4, (W - 16 - cw) / Math.max(1, n - 1));
    list.forEach((b, i) => {
      const u = n > 1 ? i / (n - 1) - .5 : 0, x = W / 2 + u * step * (n - 1) - cw / 2, y = midY - ch / 2 + u * u * (p ? -90 : 90);
      b.style.left = '0'; b.style.top = '0'; b.style.zIndex = i + 1; b.style.opacity = '0';
      b.style.transform = `translate3d(${sx - cw / 2}px,${sy - ch / 2}px,0) scale(.35)`;
      box.appendChild(b);
      setTimeout(() => { b.style.opacity = '1'; b.style.transform = `translate3d(${x}px,${y}px,${20 + i}px) rotateZ(${u * (p ? -26 : 26)}deg) rotateY(${-u * 24}deg) rotateX(8deg)`; }, 30 + i * 28);
    });
  };

  const show = k => {
    ver = k; shut(); ui.innerHTML = '';
    for (const b of $('keys').children) b.classList.toggle('on', b.dataset.k === k);
    if (k === 'B') {
      const top = Math.min(...cells.filter(e => e.style.visibility !== 'hidden').map(e => e.getBoundingClientRect().top)), bottom = board.getBoundingClientRect().bottom;
      for (const p of [1, 0]) {
        const row = el('div', 'row ' + (p ? 'opp' : 'me'));
        row.style.top = (p ? Math.max(130, top - 40) : Math.min(H - 80, bottom + 4)) + 'px';
        for (const key of ['gy', 'banished', 'deck', 'extra', 'field']) row.appendChild(btn('', `${key === 'field' ? '場の魔法' : KIND[key]}<b>${count(p, key)}</b>`, () => sheet(p, key)));
        ui.appendChild(row);
      }
      return;
    }
    // 案A・C：置き場そのものを押す。見切れて細いので、押せる幅は画面の端から44pxに広げる
    for (const e of piles) {
      const [p, key] = e.dataset.pile.split(':'); if (!(key in KIND)) continue;
      const r = e.getBoundingClientRect(), left = r.left + r.width / 2 < W / 2;
      const h = btn('hit', '', () => (ver === 'C' ? fan(Number(p), key) : sheet(Number(p), key)));
      h.setAttribute('aria-label', `${p === '1' ? '相手' : '自分'}の${KIND[key]}`);
      const width = Math.max(44, Math.min(W, r.right) - Math.max(0, r.left));
      Object.assign(h.style, { left: (left ? 0 : W - width) + 'px', width: width + 'px', top: r.top + 'px', height: r.height + 'px' });
      ui.appendChild(h);
    }
  };
  for (const b of $('keys').children) b.onclick = () => show(b.dataset.k);
  window.__piles = { show, sheet, fan, K, hits: () => [...ui.querySelectorAll('.hit')].map(h => `${h.getAttribute('aria-label')} ${h.style.left} ${h.style.width} ${Math.round(parseFloat(h.style.height))}`), piles: () => piles.map(e => e.dataset.pile) };
  $('wait').hidden = true;
  show(new URLSearchParams(location.search).get('k') || 'A');
}
