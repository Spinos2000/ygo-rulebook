// 札の絵の見本（試作版だけ）。土台は demo3d の「演出の札」（fx.js の cardImg）の配色と配置。そこに星を常に出し、字を太く大きくした描き直し。
// 絵はすべてこのファイルで描く抽象の色面。公式の画像は取得も参照もしない（色の印象は一般に知られるもの）
const FRAME = { normal: ['#e3be72', '#c99d4c', '#f3e6c4'], effect: ['#d98a4e', '#b4652e', '#f1dfc8'], spell: ['#2fae93', '#127a64', '#e2f0ea'], trap: ['#c46594', '#963f6c', '#f3e2ea'] };
const ATTR = { 闇: '#534ab7', 光: '#a87f16' };
const FONT = "'Zen Kaku Gothic New','Hiragino Sans','Yu Gothic',sans-serif", NUM = `Oswald,${FONT}`, TAU = Math.PI * 2;

// 色の組と割合（％）。palette の順に [色の名前, 色, 割合]
const ARTS = {
  'ハーピィの羽根帚': { pal: [['薄緑', '#a8dcb4', 52], ['深い赤紫', '#6e1f55', 30], ['金', '#d8ad48', 18]], kind: 'drift' },
  '聖なるバリア －ミラーフォース－': { pal: [['青', '#2c62c8', 40], ['水色', '#74cfe8', 30], ['白', '#eefaff', 18], ['桃', '#e58bc8', 12]], kind: 'facet' },
  '死者蘇生': { pal: [['濃紺', '#18244f', 36], ['金', '#e0b445', 34], ['朱', '#b8442e', 18], ['白', '#fff3cf', 12]], kind: 'rise' },
  'ブラック・ホール': { pal: [['黒', '#07060f', 46], ['濃い紫', '#37206a', 28], ['藍', '#23478f', 18], ['淡い紫', '#b89be8', 8]], kind: 'sink' },
  'ブラック・マジシャン': { pal: [['紫', '#4c2f8e', 46], ['黒紫', '#1b1236', 28], ['赤紫', '#a83f9c', 16], ['青緑', '#59c9b5', 10]], kind: 'slant' },
};
const rnd = seed => () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
const rgba = (h, a) => `rgba(${[1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16)).join(',')},${a})`;

/** 絵（正方形 512）。小さな色面を、置き場所ごとの値の順に並べて割合どおりに色を配る → その上に光 */
function paint({ pal, kind }, seed) {
  const S = 512, N = 20, c = document.createElement('canvas'); c.width = c.height = S;
  const x = c.getContext('2d'), r = rnd(seed), cell = S / N, tiles = [];
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const u = (i + .5) / N, v = (j + .5) / N, n = r() * .22;
    const k = kind === 'drift' ? Math.sin(u * 5 + v * 3) * .25 + v * .7 - u * .35 + n
      : kind === 'facet' ? Math.abs(u - .32) + Math.abs(v - .62) + n
        : kind === 'rise' ? Math.abs(u - .6 + Math.sin(v * 4) * .08) * 1.3 + v * .25 + n
          : kind === 'sink' ? Math.hypot((u - .38) * 1.2, v - .58) + n * .7
            : (u + v) * .5 + Math.sin((u - v) * 7) * .18 + n;
    tiles.push({ i, j, k });
  }
  tiles.sort((a, b) => a.k - b.k);
  // facet（鏡）は中心ほど明るく：白→水色→青→桃の順に外へ。rise は中心の筋が金
  const order = kind === 'facet' ? [2, 1, 0, 3] : kind === 'rise' ? [3, 1, 2, 0] : pal.map((_, i) => i);
  let at = 0;
  order.forEach((p, o) => {
    const end = o === order.length - 1 ? tiles.length : at + Math.round(pal[p][2] / 100 * tiles.length);
    for (; at < end; at++) {
      const t = tiles[at], X = t.i * cell, Y = t.j * cell, flip = r() < .5, q = order[Math.min(order.length - 1, o + 1)];
      x.fillStyle = pal[p][1]; x.fillRect(X - .5, Y - .5, cell + 1, cell + 1);
      // 三角に半分だけ濃淡をつけて、立体の切り子に見せる
      x.fillStyle = r() < .5 ? `rgba(255,255,255,${r() * .22})` : `rgba(0,0,0,${r() * .24})`;
      x.beginPath(); x.moveTo(X, flip ? Y : Y + cell); x.lineTo(X + cell, flip ? Y + cell : Y); x.lineTo(X, flip ? Y + cell : Y); x.fill();
      if (r() < .07) { x.fillStyle = rgba(pal[q][1], .8); x.fillRect(X, Y, cell, cell); }
    }
  });
  // 色面をなじませる
  const soft = document.createElement('canvas'); soft.width = soft.height = 40; soft.getContext('2d').drawImage(c, 0, 0, 40, 40);
  x.globalAlpha = .42; x.imageSmoothingEnabled = true; x.drawImage(soft, 0, 0, S, S); x.globalAlpha = 1;
  const glow = (cx, cy, rad, col, a) => { const g = x.createRadialGradient(cx, cy, 0, cx, cy, rad); g.addColorStop(0, rgba(col, a)); g.addColorStop(1, rgba(col, 0)); x.fillStyle = g; x.fillRect(0, 0, S, S); };
  const hi = pal.reduce((a, b) => (lum(b[1]) > lum(a[1]) ? b : a))[1];
  if (kind === 'sink') { glow(S * .38, S * .58, S * .36, '#000000', 1); glow(S * .38, S * .58, S * .2, '#000000', 1); glow(S * .72, S * .24, S * .22, hi, .55); }
  else if (kind === 'facet') glow(S * .32, S * .62, S * .45, '#ffffff', .75);
  else if (kind === 'rise') { glow(S * .6, S * .38, S * .4, hi, .8); glow(S * .55, S * .82, S * .3, '#e0b445', .5); }
  else if (kind === 'drift') { glow(S * .28, S * .25, S * .4, '#eafff0', .55); glow(S * .72, S * .68, S * .32, '#f4d27a', .4); }
  else { glow(S * .66, S * .3, S * .38, '#d77ad0', .65); glow(S * .3, S * .76, S * .26, '#59c9b5', .45); }
  x.globalCompositeOperation = 'lighter';
  for (let i = 0; i < 70; i++) { const px = r() * S, py = r() * S, s = 2 + r() * r() * 16; glow(px, py, s, hi, .25 + r() * .55); }
  x.globalCompositeOperation = 'source-over';
  const edge = x.createRadialGradient(S / 2, S / 2, S * .35, S / 2, S / 2, S * .75); edge.addColorStop(0, 'rgba(0,0,0,0)'); edge.addColorStop(1, 'rgba(0,0,0,.4)'); x.fillStyle = edge; x.fillRect(0, 0, S, S);
  return c;
}
function lum(h) { return [1, 3, 5].reduce((s, i, k) => s + parseInt(h.slice(i, i + 2), 16) * [.3, .6, .1][k], 0); }

/** 名前を2行まで。入らない時は字を少しずつ小さくして、省かず出す */
function nameLines(x, name, width, size) {
  for (;; size -= .4) {
    x.font = `900 ${size}px ${FONT}`;
    if (x.measureText(name).width <= width) return [[name], size];
    const sp = name.indexOf(' ');
    const dot = name.indexOf('・');
    const cuts = sp > 0 ? [sp + 1] : dot > 0 ? [dot + 1] : [...name].map((_, i) => i).slice(1).sort((a, b) => Math.abs(a - name.length / 2) - Math.abs(b - name.length / 2));
    for (const k of cuts) { const l = [name.slice(0, k).trim(), name.slice(k)]; if (l.every(s => x.measureText(s).width <= width)) return [l, size]; }
    if (size < 5) return [[name], size];
  }
}
/** 札。w＝画面での幅、full＝大きい表示（種族の行・効果文の頭まで） */
function card(d, art, w, full) {
  const CW = 78, CH = 114, dpr = Math.min(3, devicePixelRatio || 1), o = document.createElement('canvas');
  o.width = Math.round(w * dpr); o.height = Math.round(w * CH / CW * dpr); o.style.width = w + 'px';
  const x = o.getContext('2d'); x.scale(o.width / CW, o.height / CH); x.imageSmoothingQuality = 'high';
  const mon = d.kind === 'monster', frame = mon ? d.frame || 'effect' : d.kind, [c0, c1, boxCol] = FRAME[frame] || FRAME.effect;
  const box = (X, Y, W, H, fill) => { x.fillStyle = fill; x.fillRect(X, Y, W, H); x.lineWidth = .8; x.strokeStyle = 'rgba(0,0,0,.4)'; x.strokeRect(X, Y, W, H); };
  x.beginPath(); x.roundRect(.75, .75, CW - 1.5, CH - 1.5, 5);
  const g = x.createLinearGradient(0, 0, CW * .4, CH); g.addColorStop(0, c0); g.addColorStop(1, c1); x.fillStyle = g; x.fill();
  x.lineWidth = 1; x.strokeStyle = 'rgba(0,0,0,.55)'; x.stroke();
  const L = 3.5, W = CW - L * 2;
  // 上：名前（2行まで）と属性の丸
  box(L, 3.5, W, 21, 'rgba(255,248,230,.82)');
  x.textBaseline = 'middle'; x.textAlign = 'left';
  const atR = 5.6, [lines, size] = nameLines(x, d.name, W - atR * 2 - 5, 9.4);
  x.fillStyle = '#111'; x.font = `900 ${size}px ${FONT}`;
  lines.forEach((l, i) => x.fillText(l, L + 2, lines.length > 1 ? 9.3 + i * 9.6 : 14.3));
  x.fillStyle = mon ? ATTR[d.attribute] || '#6a6e7e' : d.kind === 'spell' ? '#0f6e56' : '#993556';
  x.beginPath(); x.arc(L + W - atR - 1.2, 14, atR, 0, TAU); x.fill();
  x.fillStyle = '#fff'; x.font = `900 7px ${FONT}`; x.textAlign = 'center'; x.fillText(mon ? d.attribute : d.kind === 'spell' ? '魔' : '罠', L + W - atR - 1.2, 14.3);
  // 星（魔法・罠は種類の行）
  if (mon) {
    const n = Math.min(12, d.level || 0), step = Math.min(7.4, (W - 1) / n);
    x.font = `900 ${step * 1.18}px ${FONT}`; x.lineWidth = 1.3; x.strokeStyle = '#4a1c05'; x.lineJoin = 'round';
    for (let i = 0; i < n; i++) { const cx = L + W - step / 2 - i * step; x.strokeText('★', cx, 29.2); x.fillStyle = '#ffd23c'; x.fillText('★', cx, 29.2); }
  } else { x.textAlign = 'right'; x.fillStyle = '#fff'; x.font = `900 6.6px ${FONT}`; x.fillText(`【${d.kind === 'spell' ? '魔法' : '罠'}カード】`, L + W, 29.2); }
  // 絵
  const aW = full ? 53 : 58, aX = (CW - aW) / 2, aY = 33.5;
  x.drawImage(art, aX, aY, aW, aW);
  x.lineWidth = 1.3; x.strokeStyle = 'rgba(0,0,0,.6)'; x.strokeRect(aX, aY, aW, aW); x.lineWidth = .7; x.strokeStyle = 'rgba(255,255,255,.45)'; x.strokeRect(aX + 1.2, aY + 1.2, aW - 2.4, aW - 2.4);
  // 下：攻撃力・守備力／種類。大きい表示は種族の行・効果文の頭も
  const bY = aY + aW + 2, bH = CH - 3.5 - bY;
  box(L, bY, W, bH, boxCol);
  x.textAlign = 'center'; x.fillStyle = '#161616';
  const kindName = mon ? '' : `${d.subtype}${d.kind === 'spell' ? '魔法' : '罠'}`;
  if (!full) { x.font = mon ? `700 13.6px ${NUM}` : `900 10.4px ${FONT}`; x.fillText(mon ? `${d.atk} / ${d.def}` : kindName, CW / 2, bY + bH / 2 + .6); return o; }
  if (mon) {
    x.font = `900 5.8px ${FONT}`; x.fillText(`【${d.race}／通常】`, CW / 2, bY + 5.4);
    x.font = `700 11.5px ${NUM}`; x.fillText(`${d.atk} / ${d.def}`, CW / 2, bY + bH - 7.2);
  } else {
    x.font = `700 4.7px ${FONT}`;
    const t = String(d.text || '').replace(/^[①-⑳]：/, '').replace(/\s+/g, '').slice(0, 42);
    let line = '', n = 0;
    for (const ch of t) { if (x.measureText(line + ch).width > W - 4) { x.fillText(line, CW / 2, bY + 4 + n++ * 5.2); line = ''; if (n === 3) break; } line += ch; }
    if (n < 3 && line) x.fillText(line, CW / 2, bY + 4 + n * 5.2);
    x.font = `900 6.4px ${FONT}`; x.fillText(kindName, CW / 2, bY + bH - 4.2);
  }
  return o;
}

(async () => {
  const main = document.getElementById('main');
  try {
    const { CARD_POOL } = await import('./data/cardpool.js');
    await Promise.all([`900 10px 'Zen Kaku Gothic New'`, `700 10px 'Zen Kaku Gothic New'`, '700 10px Oswald'].map(f => document.fonts.load(f, Object.keys(ARTS).join('通常魔法罠カード0123456789★')).catch(() => {})));
    const list = Object.keys(ARTS).map((name, i) => {
      const d = Object.values(CARD_POOL).find(c => c.name === name); if (!d) throw new Error('カードがありません：' + name);
      return { d, art: paint(ARTS[name], 1201 + i * 977), pal: ARTS[name].pal };
    });
    const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text) e.textContent = text; return e; };
    main.textContent = '';
    const mat = el('div', 'mat'), row = el('div'); for (const c of list) row.appendChild(card(c.d, c.art, 54)); mat.appendChild(row);
    const hand = el('div', 'hand'); list.forEach((c, i) => { const k = card(c.d, c.art, 96); k.style.transform = `rotate(${(i - 2) * 6}deg) translateY(${Math.abs(i - 2) * 7}px)`; hand.appendChild(k); });
    main.append(el('h2', '', '盤の大きさ'), mat, el('h2', '', '手札の大きさ'), hand, el('h2', '', '大きい表示と、使った色'));
    for (const c of list) {
      const b = el('div', 'big'), chips = el('div', 'chips');
      for (const [name, col, pct] of c.pal) { const s = el('span'), i = el('i'); i.style.background = col; s.append(i, `${name} ${pct}％`); chips.appendChild(s); }
      b.append(card(c.d, c.art, 260, true), chips); main.appendChild(b);
    }
  } catch (e) { main.textContent = '表示できませんでした：' + e.message; console.error(e); }
})();
