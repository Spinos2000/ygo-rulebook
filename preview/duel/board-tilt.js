// 斜めの盤面（先輩 12-11「3Dアニメーションのデモと全くおんなじにして欲しい。サイズも角度も」）：ふだん26度・カードの専用演出の間は45度。
// 大きさ・マスの並び・遠近は 3Dデモ（rules-page/repo/preview/duel/lab-45.js の tilt・roomy・fitK・置き場の間）と同じ式。デモを変えたらここも合わせる
// 盤面（#board）を CSS で傾けるだけ。演出の場所は画面上の四角（getBoundingClientRect）で測るので、傾けた後の場所に出る
const P = 900, MS = 350, REST = 26, PLAY = 45, OUT = .12;
// 手札の3つの見え方（先輩 12-16）：ふだん＝26度／操作の形＝40度（上へずらして縮め、下に空きを作る）／卓を見る形＝ほぼ真上（7度）。演出の45度はどの形でも同じ
const HV_DEG = { normal: REST, ops: 40, look: 7 };
let hv = 'normal', hvFitC = null, hvFitM = null;
// 残り表229（画面Y 01-01）：演出の始まり・終わりで卓の高さが2つの値を行き来する（手札の台・ボタンの欄が出る・しまう）。そのたびに置き場を全部測り直していた（4倍遅くで約90ms）。
// 測った値は、卓の大きさ・画面の大きさごとに少しだけ覚えて使い回す（同じ大きさなら、測る値も同じ）
const fitMemo = new Map(), hvMemo = new Map(), CELL_VARS = ['--fm', '--tx', '--tp', '--dg', '--ty'];
const memoPut = (m, k, v) => { m.delete(k); m.set(k, v); if (m.size > 6) m.delete(m.keys().next().value); };
const restDeg = () => HV_DEG[hv];
let deg = REST, anim = null, pend = null, fit = null;   // pend＝始めると決めたが、まだ最初のコマが来ていない動き（行き先はもう盤面に入れてある）
/** 3Dデモ・見本の画面は、その画面の側で傾けるので何もしない */
const OFF = typeof location === 'undefined' || /\/(demo3d|lab-)[^/]*$/.test(location.pathname) || /[?&]tilt=0(&|$)/.test(location.search);

/** マスの並び（デモと同じ）：列の間は57px・左右の置き場は中心から164.5px・自分と相手の間を離す。大きい画面では盤面の幅に合わせて広げる */
function layCells(b) {
  const w = b.offsetWidth, u = w <= 430 ? 1 : w / 412, $ = s => b.querySelector(s);
  const z0 = $('.mz:not(.opp)[data-zone$=":0"]'), z4 = $('.mz:not(.opp)[data-zone$=":4"]'), pile = $('.pile:not(.opp)[data-pile$=":deck"]'); if (!z0 || !z4 || !pile) return;
  const mid = e => e.offsetLeft + e.offsetWidth / 2, pitch = (mid(z4) - mid(z0)) / 4;
  /* 枠と枠のすき間は、縦も横も、端の列（デッキ・墓地・除外・EX・フィールド）も、どこも同じ（G）にそろえる */
  const fm = 4 * u, G = (innerWidth <= 600 ? 8 : 12) * u + 2 * fm, P = z0.offsetWidth + G;   // 見えるすき間は 8/12px のまま。枠の線を、札のまわりに余白が見えるよう fm ずつ外へ広げる分（両側で 2fm）、置き場どうしを離す
  // 測るのは全部先に、書くのは後でまとめて（残り表14・23 12-24）：書いた後に測ると、そのたびに卓の全部の画面の計算をやり直していた（1回15〜20ms×3）。
  // ここで書く --fm・--tx・--tp・--dg・--ty は、置き場の translate（と3Dの面が読む値）だけで、offset の寸法は変わらない＝測る値は前と同じ
  const tp = 2 * P + (z0.offsetWidth + pile.offsetWidth) / 2 + G - Math.abs(mid(pile) - (mid(z0) + mid(z4)) / 2);
  const st0 = $('.st:not(.opp)[data-zone$=":0"]'), gv = st0 ? st0.offsetTop - z0.offsetTop - z0.offsetHeight : G;
  const old = { '--tx': (z0.offsetWidth - pitch).toFixed(2) + 'px', '--tp': (164.5 * u + 5 * u - Math.abs(mid(pile) - w / 2)).toFixed(2) + 'px', '--dg': '0px' };   // 枠のすき間をそろえる前の置き方（卓の大きさ＝ズーム率を決める時だけ使う。枠の大きさを前の版と同じにするため）
  b.style.setProperty('--fm', fm.toFixed(1) + 'px');
  b.style.setProperty('--tx', (P - pitch).toFixed(2) + 'px');
  b.style.setProperty('--tp', tp.toFixed(2) + 'px');
  b.style.setProperty('--dg', (G - gv).toFixed(2) + 'px');   // 縦のすき間をGにする分だけ、魔法罠の段（と同じ段の山）を外へずらす
  b._old = old;
  b.style.setProperty('--ty', (20 * u).toFixed(1) + 'px');
}
const oldLay = b => { const o = b._old || {}, keep = Object.keys(o).map(k => [k, b.style.getPropertyValue(k)]); for (const k in o) b.style.setProperty(k, o[k]); return () => { for (const [k, v] of keep) v ? b.style.setProperty(k, v) : b.style.removeProperty(k); }; };
/** 傾けた盤面の形。k＝大きさ、up＝縦のずらし、dy＝画面の真ん中との差（遠近の中心は画面の真ん中） */
const pose = (d, k, up, dy) => `translateY(${up.toFixed(1)}px) scale(${k.toFixed(4)}) translateY(${dy.toFixed(1)}px) perspective(${P}px) translateY(${(-dy).toFixed(1)}px) rotateX(${d}deg)`;
/** 傾けた時の大きさ：左右の列は決まった割合まで画面の外へはみ出してよいが、中央の5列は切らない */
function fitOf(b, d, dy, out = OUT) {
  const back = oldLay(b);
  try { return fitOf0(b, d, dy, out); } finally { back(); }
}
function fitOf0(b, d, dy, out) {
  b.style.transform = pose(d, 1, 0, dy);
  const half = innerWidth / 2, o = b.getBoundingClientRect(), cx = o.left + o.width / 2, rc = s => [...b.querySelectorAll(s)].map(e => e.getBoundingClientRect());
  const far = Math.max(...rc('[data-pile]').map(q => Math.abs(q.left + q.width / 2 - cx) + q.width * (.5 - out)));
  const main = Math.max(...rc('[data-zone]:not([data-zone*=":fz:"])').map(q => Math.max(cx - q.left, q.right - cx)));
  const k = Math.min(1.35, half / far, (half - 1) / main);
  return Number.isFinite(k) && k > 0 ? k : 1;
}
/** 画面からはみ出す置き場の枚数と名前を、画面の内側へ寄せる */
function keepTags(b) {
  const k = fit ? (deg === PLAY ? fit.play : hv === 'normal' ? fit.rest : fit.cur || 1) : 1;
  const ns = [...b.querySelectorAll('[data-pile] .cnt, [data-pile] .pl')];
  for (const n of ns) n.style.translate = '';
  for (const n of ns) if (!n.style.display && getComputedStyle(n).display === 'inline') n.style.display = 'inline-block';
  // 傾いた面の上なので、1回のずらしでは数pxずれる。測り直して、もう1回寄せる（12-23 自動点検：右端で2〜4px切れた）
  // 測るのは全部まとめて、動かすのも全部まとめて（札ごとに測ると、札の数だけ画面の計算をやり直して、配る時に0.09秒止まっていた・コマ落ち 12-23）
  const tx = ns.map(() => 0);
  for (let i = 0; i < 3; i++) {
    const mv = ns.map(n => { const q = n.getBoundingClientRect(); return q.left < 4 ? 4 - q.left : q.right > innerWidth - 4 ? innerWidth - 4 - q.right : 0; });
    if (mv.every(m => Math.abs(m) < .5)) break;
    ns.forEach((n, j) => { if (Math.abs(mv[j]) < .5) return; tx[j] += mv[j] / k; n.style.translate = `${tx[j].toFixed(1)}px 0`; });
  }
  /* 残り表221（12-31 先輩が選んだ「前の大きさに戻す」）：卓は大きいまま（左右の列は画面の外へ見切れる・12-05）、山の押せる所だけを札の要素の中（::before）で画面の内側へ広げ、画面の中で押せる幅を約47px（44px以上）にする。はみ出しの大きい山（390×844 のデッキ）は、隣の魔法・罠のマスの端に押せる所がかかる。
   * 右へはみ出した山は左へ、左へはみ出した山は右へ、画面の中で細い山（マットが敷かれる前）は左右へ。測るのは全部先に、書くのは後でまとめて */
  const ps = [...b.querySelectorAll("[data-pile]")], W = innerWidth;
  const pm = ps.map(e => { const q = e.getBoundingClientRect(); if (!q.width || !e.offsetWidth) return null; const s = q.width / e.offsetWidth, want = 47 - (Math.min(q.right, W) - Math.max(q.left, 0)); if (want <= 0) return [0, 0]; return q.right > W ? [want / s, 0] : q.left < 0 ? [0, want / s] : [want / 2 / s, want / 2 / s]; });
  ps.forEach((e, i) => { const m = pm[i]; if (!m) return; const l = m[0].toFixed(1) + "px", r = m[1].toFixed(1) + "px"; if (e.style.getPropertyValue("--hl") !== l) e.style.setProperty("--hl", l); if (e.style.getPropertyValue("--hr") !== r) e.style.setProperty("--hr", r); });
}
/** 数字の寄せは、次のコマの始め（描く前）にまとめて1回（描き直しのたびに盤面の中が変わるので、その場で測ると画面の計算をやり直していた・残り表5・7 12-23） */
const ktQ = new Set(); let ktRaf = 0;
function keepTagsSoon(b) { ktQ.add(b); if (!ktRaf) ktRaf = requestAnimationFrame(() => { ktRaf = 0; const bs = [...ktQ]; ktQ.clear(); for (const x of bs) if (x.isConnected) keepTags(x); }); }
/** 操作の形・卓を見る形：決まった高さの枠（盤面のふだんの上端〜ボタンの欄の上）にぴったり収める大きさとずらし */
function hvFit(b, r, d, dy, cy) {
  const rq = r.getBoundingClientRect(), top0 = rq.top + flatTop(b, r) - 4;
  let bot0 = innerHeight - 8;
  const dk = r.querySelector('#dock'), s0 = r.querySelector('#side0'), ov = r.querySelector('#ovBar');
  // スマホの卓を見る形では、下の欄（#dock）は隠れていて、見えるのは丸いボタン（#ovBar・画面の下に固定）だけ。隠れた欄の文の長さ（相手の番は文がよく変わる・iPhoneでは折り返しが変わる）で卓が上下しないよう、ボタンの置き場所から測る（先輩 12-22「相手の番にガクガク」）
  const dkHidden = dk && getComputedStyle(dk).visibility === 'hidden', ovTop = ov && ov.offsetHeight > 0 && getComputedStyle(ov).position === 'fixed' && getComputedStyle(ov).visibility !== 'hidden' ? ov.offsetTop : 0;
  if (dkHidden && ovTop > top0 + 80) bot0 = Math.min(bot0, ovTop - 9);
  else if (dk && dk.offsetHeight > 0 && innerHeight - dk.offsetHeight > top0 + 80) bot0 = Math.min(bot0, innerHeight - dk.offsetHeight - 6); // 欄は画面の下に固定。出てくる動き（ずらし）の途中でも、置き場所そのものから測る
  if (s0 && getComputedStyle(s0).position === 'fixed') { const q = s0.getBoundingClientRect(); if (q.top > top0 + 80) bot0 = Math.min(bot0, q.top - 4); }
  const key = [hv, b.offsetWidth, b.offsetHeight, innerWidth, innerHeight, Math.round(top0), Math.round(bot0)].join();
  if (hvFitC && hvFitC.key === key) return hvFitC;
  // 残り表124（12-24）：下の欄の高さ（bot0）だけが変わった時（召喚・トークン・「処理へ」・NEXT の後にボタンが増減する）、卓の置き場の四角を全部測り直していた（4倍の時で約140ms）。
  // 置き場の形（角度・卓の大きさ・画面の大きさ・遠近の中心）が同じ間は、測った値を使い回し、大きさとずらしだけ計算し直す
  const mk = [hv, d, b.offsetWidth, b.offsetHeight, innerWidth, innerHeight, dy.toFixed(1), Math.round(cy), b.style.getPropertyValue('--fm')].join();
  const hm = hvFitM && hvFitM.key === mk ? hvFitM : hvMemo.get(mk);
  const mm = hm && hm.b === b && hm.old === b._old ? (hvFitM = hm) : hvFit0(b, d, dy, cy, mk);
  const k = Math.max(.3, Math.min(mm.kw, (bot0 - top0) / Math.max(1, mm.hi - mm.lo)));
  hvFitC = { key, k, up: (top0 + bot0) / 2 - cy - k * (mm.lo + mm.hi) / 2 };
  return hvFitC;
}
function hvFit0(b, d, dy, cy, mk) {
  const back = oldLay(b);   // ズーム率は、置き場を前の位置に置いて測る
  const kw0 = fitOf(b, d, dy), q = b.getBoundingClientRect(), lo = q.top - cy, hi = q.bottom - cy;
  // 操作の形・卓を見る形では、デッキ・EX・墓地の札と数字まで、卓の全部が画面の横幅に入る大きさにする
  const cx = q.left + q.width / 2;
  let far = 0;
  for (const e of b.querySelectorAll('[data-pile], [data-zone]')) { const g = e.getBoundingClientRect(); if (g.width) if (e.matches("[data-pile]")) far = Math.max(far, Math.abs((g.left + g.right) / 2 - cx) + g.width * .39); else far = Math.max(far, Math.abs(g.left - cx), Math.abs(g.right - cx)); }   // 置き場の山の幅は、前（中央の列の .74）で数える＝ズーム率が前と同じ
  back();
  if (hv === 'look') {   // 卓を見る形（真上）：今の置き場（すき間・枠の余白を入れた並び）で、左右の端の山と枠の線まで全部が画面に入る大きさ
    const fm = parseFloat(b.style.getPropertyValue('--fm')) || 0; let f2 = 0;
    for (const e of b.querySelectorAll('[data-pile], [data-zone]')) { const g = e.getBoundingClientRect(); if (!g.width) continue; const m = g.width / Math.max(1, e.offsetWidth) * fm; f2 = Math.max(f2, Math.abs(g.left - m - cx), Math.abs(g.right + m - cx)); }
    far = Math.max(far, f2);
  }
  const kw = far > 0 ? Math.min(kw0, (innerWidth / 2 - 6) / far) : kw0;
  hvFitM = { key: mk, b, old: b._old, kw, lo, hi }; memoPut(hvMemo, mk, hvFitM);
  return hvFitM;
}
/** 残り表40番（12-23）：390×664 などの背の低いスマホで、ふだんの形の卓の下の段（自分の魔法・罠と山）が手札の台に隠れていた。
 * 手札の台が開いている時、ふだんの大きさで卓の下の端が台の上の端より下に来る時だけ、卓の上の端はそのままに、下の端が台の上に来る大きさへ縮める。重ならない画面（844・PC）は今までどおり */
let shortC = null;
function shortFit(b, r, d, dy, cy, k0, up0, pc = false) {
  if ((innerWidth > 860) !== pc || !fit) return null;
  const tr = r.querySelector('#tray'); if (!tr || r.classList.contains('tray-closed') || r.classList.contains('hv-look')) return null;
  // PC：手札は #tray ではなく #hand0 の札（台の高さ0）。いちばん上の札の上の端を下の限りにする
  let tq = tr.getBoundingClientRect(); if (pc) { tq = null; for (const c of r.querySelectorAll('#hand0 .card')) { const q = c.getBoundingClientRect(); if (q.height && (!tq || q.top < tq.top)) tq = q; } if (!tq) return null; }
  if (!tq.height) return null;
  const bot = tq.top + (pc ? 12 : -6), key = [b.offsetWidth, b.offsetHeight, innerWidth, innerHeight, Math.round(bot), Math.round(cy), d, k0.toFixed(4), up0.toFixed(1)].join();
  if (shortC && shortC.key === key) return shortC.g;
  const was = b.style.transform; b.style.transform = pose(d, 1, 0, dy);
  let lo = Infinity, hi = -Infinity;
  for (const e of b.querySelectorAll('[data-zone], [data-pile]')) { const q = e.getBoundingClientRect(); if (!q.width) continue; lo = Math.min(lo, q.top - cy); hi = Math.max(hi, q.bottom - cy); }
  b.style.transform = was;
  let g = null;
  if (Number.isFinite(lo) && hi > lo && cy + up0 + k0 * hi > bot) {
    const top = cy + up0 + k0 * lo, k = Math.max(k0 * .72, Math.min(k0, (bot - top) / (hi - lo)));
    g = { k, up: top - cy - k * lo };
  }
  shortC = { key, g };
  return g;
}
/** 今の角度に合わせる（画面や盤面の大きさが変わった時も呼ぶ） */
export function layTilt(b) {
  if (OFF || !b) return;
  const w = b.offsetWidth, h = b.offsetHeight, r = b.closest('.droot'); if (!w || !h || !r || !b.querySelector('[data-pile]')) return;
  if (!b.dataset.tilt) {
    b.dataset.tilt = '1';
    new MutationObserver(() => keepTagsSoon(b)).observe(b, { childList: true, subtree: true });
  }
  const cy = r.getBoundingClientRect().top + flatTop(b, r) + h / 2, dy = innerHeight / 2 - cy, key = [w, h, innerWidth, innerHeight].join();
  if (!fit || fit.key !== key || fit.b !== b) {
    drop();
    const m = fitMemo.get(key);
    if (m && m.b === b) { for (const [k, v] of m.vars) if (b.style.getPropertyValue(k) !== v) b.style.setProperty(k, v); b._old = m.old; fit = m; } else {   // 前に測った大きさ：置き場の並び（layCells が書いた値）も、その時の値に戻す
    layCells(b);
    fit = { key, b, rest: fitOf(b, REST, dy, .62), play: fitOf0(b, PLAY, dy, .62), vars: CELL_VARS.map(k => [k, b.style.getPropertyValue(k)]), old: b._old }; memoPut(fitMemo, key, fit); } // ふだんの形：手札が見えている時の卓は、前の大きめのズームに戻す（先輩 12-16。端まで入れる形は、操作・卓を見る形の方）。演出の45度も、3Dデモと同じ近さに戻す（先輩 12-17「3D演出の際もフィールドが遠くなっている」）
  }
  // 演出の45度の大きさは、今の置き場（広い並び）で測る：魔法罠・モンスターの端のマスが画面から切れない（先輩 12-21 B案。山の列は半分まで外へ）
  // 演出の間は、盤面の真ん中を少し上へ（デモと同じ392px。低い画面・PCでは画面の高さに合わせる）
  const on = deg === PLAY, at = innerWidth <= 860 ? Math.min(392, innerHeight * .4645) : innerHeight * .4645;
  let t;
  if (on) { t = pose(deg, fit.play, at - cy, dy); const g = innerWidth > 860 ? shortFit(b, r, deg, dy, cy, fit.play, at - cy, true) : null; if (g) t = pose(deg, g.k, g.up, dy); }   // 残り表42：PCの45度（ガイドの窓・演出の間）も、卓の下の段が手札の台に隠れる時だけ縮める
  else if (hv === 'normal' && !b.dataset.mat) { const g = shortFit(b, r, deg, dy, cy, fit.rest, 0); fit.cur = g ? g.k : fit.rest; t = g ? pose(deg, g.k, g.up, dy) : pose(deg, fit.rest, 0, dy); }   // 背の低いスマホ（残り表40番）：手札の台が自分の場の段に重なる時だけ、上の端はそのままで卓を少し縮めて、手札の台の上に収める   // 電子パネルのマット（data-mat）の卓は真ん中を広げて高いので、画面の枠にぴったり収める（操作の形と同じ式）
  else { let g = hvFit(b, r, deg, dy, cy); if (hv === 'normal') g = shortFit(b, r, deg, dy, cy, g.k, g.up, innerWidth > 860) || g; fit.cur = g.k; t = pose(deg, g.k, g.up, dy); }   // マットの卓のふだんの形も、手札の台に重なる時だけ縮める（残り表40番）
  if (pend) pend.to = t;
  if (anim) anim.to = t;   // 動いている最中は、行き先だけ差しかえる（途中の見た目は動きの側が決める）
  else if (b.style.transform !== t) b.style.transform = t;
  keepTagsSoon(b);
}
/** 角度を変える。場所を測れるように、形はすぐ変えて、見た目だけ次の描画から動かす。動き終わったら解決する */
export function tiltTo(b, play) { return go(b, play ? PLAY : restDeg()); }
/** 手札の見え方を変える（'normal' | 'ops' | 'look'）。演出の間は覚えるだけで、演出が終わって角度が戻る時に反映される */
export function setHv(b, mode) {
  if (!HV_DEG[mode] || hv === mode) return Promise.resolve();
  hv = mode; hvFitC = null; hvFitM = null; hvMemo.clear();
  return deg === PLAY ? Promise.resolve() : go(b, restDeg());
}
export const hvMode = () => hv;
/* 傾ける動きは、CSS の動き（別のスレッドで進む）ではなく、毎コマ transform を書く方法にする。床・札の厚みの面（canvas）も同じコマの中で同じ値を読むので、DOM の札と1コマもずれない（先輩 12-18「プレイマットとカードの動きを完全に同期させて」）。
   canvas の側は、コマの始めに globalThis.__tiltStep(now) を呼ぶ（同じコマでは何度呼んでも同じ） */
const NUM = /-?\d+(?:\.\d+)?/g, bez = (x1, y1, x2, y2) => t => { let a = 0, z = 1, m = t; for (let i = 0; i < 24; i++) { m = (a + z) / 2; const u = 1 - m, x = 3 * u * u * m * x1 + 3 * u * m * m * x2 + m * m * m; if (x < t) a = m; else z = m; } const u = 1 - m; return 3 * u * u * m * y1 + 3 * u * m * m * y2 + m * m * m; };
const ease = bez(.42, 0, .58, 1);
function step(now) {
  if (pend) { const q = pend; pend = null; anim = { b: q.b, from: q.from, to: q.to, t0: null, last: -1, ok: q.ok }; q.b.style.transform = q.from; }   // 最初のコマ：盤面を動きの始めに戻してから進める（床の面も同じコマで読む）
  const a = anim; if (!a || a.last === now) return; a.last = now;
  if (a.t0 == null) a.t0 = now;
  const p = Math.min(1, (now - a.t0) / MS), e = ease(p);
  if (p >= 1) { a.b.style.transform = a.to; finish(a); return; }
  const f = a.from.match(NUM), g = a.to.match(NUM);
  if (!f || !g || f.length !== g.length) { a.b.style.transform = a.to; finish(a); return; }
  let i = 0; a.b.style.transform = a.to.replace(NUM, () => { const v = +f[i] + (+g[i] - +f[i]) * e; i++; return v.toFixed(4); });
}
function finish(a) { if (anim === a) anim = null; keepTags(a.b); a.ok(); }   // 傾け終わった形で、数字を画面の内側へ寄せ直す
/** 動きを打ち切る時も、待っている側へ「終わった」を必ず知らせる（知らせないと、演出が傾きの終わりを待ち続け、CPUの番が止まる 12-23） */
function drop() { const a = anim; anim = null; if (a) { keepTags(a.b); a.ok(); } if (pend) { const q = pend; pend = null; q.ok(); } }
globalThis.__tiltStep = step;
function go(b, next) {
  if (OFF || !b || deg === next) { if (!OFF && b) layTilt(b); return Promise.resolve(); }
  const from = getComputedStyle(b).transform, was = b.style.transform;
  drop();
  deg = next; layTilt(b);
  const tag = () => { b.classList.toggle('tilt-play', deg === PLAY); }; // 残り表121（先輩 12-27）：45度の演出の間は、端の山の数字を隠す（卓が広がり画面の外へ出る）。戻り終わったら出す
  if (next === PLAY) tag();
  if (!was || from === 'none' || matchMedia('(prefers-reduced-motion: reduce)').matches) { tag(); return Promise.resolve(); }
  return new Promise(ok0 => { const ok = () => { tag(); ok0(); };
    const p = pend = { b, from: was, to: b.style.transform, ok };
    const loop = now => { step(now); if (anim && anim.b === b) requestAnimationFrame(loop); };
    requestAnimationFrame(loop);
    setTimeout(() => { if (pend === p) pend = null; else if (anim && anim.ok === ok) { b.style.transform = anim.to; finish(anim); } ok(); }, MS + 120); // 何があっても、時間が来たら終わりを知らせる
  });
}
export const tilting = () => !!anim;
/** 傾けていない時の、盤面の上端の位置（r から測る） */
export function flatTop(b, r) {
  const sum = e => { let y = 0; for (let n = e; n; n = n.offsetParent) y += n.offsetTop; return y; };
  return OFF ? b.getBoundingClientRect().top - r.getBoundingClientRect().top : sum(b) - sum(r);
}

/** 盤面の、画面上の四隅（左上・右上・右下・左下）。傾いている時は台形になる */
export function boardQuad(b) {
  const r = b.getBoundingClientRect(), t = OFF ? 'none' : getComputedStyle(b).transform;
  const flat = [[r.left, r.top], [r.right, r.top], [r.right, r.bottom], [r.left, r.bottom]];
  if (!t || t === 'none' || typeof DOMMatrix === 'undefined') return flat;
  const m = new DOMMatrix(t), w = b.offsetWidth / 2, h = b.offsetHeight / 2;
  const q = [[-w, -h], [w, -h], [w, h], [-w, h]].map(([x, y]) => { const k = m.m14 * x + m.m24 * y + m.m44; return [(m.m11 * x + m.m21 * y + m.m41) / k, (m.m12 * x + m.m22 * y + m.m42) / k]; });
  const dx = r.left - Math.min(...q.map(p => p[0])), dy = r.top - Math.min(...q.map(p => p[1]));
  return q.map(p => [p[0] + dx, p[1] + dy]);
}
/** 盤面の形（角を丸めた四角・台形）の道すじを足す */
export function boardPath(c, b, r = 14) {
  const q = boardQuad(b), n = q.length, mid = (a, z) => [(a[0] + z[0]) / 2, (a[1] + z[1]) / 2], s = mid(q[3], q[0]);
  c.moveTo(s[0], s[1]);
  for (let i = 0; i < n; i++) { const p = q[i], z = mid(p, q[(i + 1) % n]); c.arcTo(p[0], p[1], z[0], z[1], r); }
  c.closePath();
}
