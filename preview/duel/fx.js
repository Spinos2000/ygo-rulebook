// 札の絵（手札・盤面・3D演出で使う）と、相棒のひと言の吹き出し
import { partnerLine } from './lines.js?v=20261214-1623-cc84af6d70';
const TAU = Math.PI * 2;

/* ---------- 相棒のひと言：着地したカードのそばに、短い吹き出しを2.4秒ほど出す ---------- */
/** No.28：デュエル卓（.droot）の背景と文字の色を組で読む。読めない時は明るい組（明るい背景に濃い字） */
function duelPalette(root) {
  const dr = root && root.querySelector && root.querySelector('.droot');
  const cs = dr ? getComputedStyle(dr) : null;
  const bg = cs && cs.getPropertyValue('--panel').trim(), ink = cs && cs.getPropertyValue('--ink').trim();
  return bg && ink ? { bg, ink } : { bg: '#fffdf8', ink: '#262b3a' };
}
export function partnerSay(root, info, partner) {
  const r = (info.track && info.track()) || info.rect; if (!r) return;
  root.querySelectorAll('.partner-say').forEach(x => x.remove()); // 前の吹き出しが残っていたら消す（続けて出た時に重ならないように）
  const b = document.createElement('div');
  b.className = 'partner-say';
  b.setAttribute('role', 'status');
  // No.28：吹き出しはデュエル卓の色の外（root の直下）に置くので、var(--ink) だとサイトの文字の色（暗い見た目では白）を拾い、背景は明るいまま→白い字が読めなかった。卓の色を読んで、背景と文字を組で使う
  const pal = duelPalette(root);
  const vw = innerWidth, w = Math.min(240, vw - 24), cx = r.left + r.width / 2;
  const left = Math.max(12, Math.min(vw - w - 12, cx - w / 2)), above = r.top > 120;
  Object.assign(b.style, { position: 'fixed', left: left + 'px', width: w + 'px', zIndex: 60, pointerEvents: 'none', boxSizing: 'border-box',
    background: pal.bg, color: pal.ink, border: '2px solid #ffb35c', borderRadius: '14px', padding: '6px 10px',
    boxShadow: '0 6px 18px rgba(0,0,0,.35)', font: '700 13px/1.45 var(--display, sans-serif)', textAlign: 'center' });
  if (above) b.style.bottom = (innerHeight - r.top + 8) + 'px'; else b.style.top = (r.bottom + 8) + 'px';
  const who = document.createElement('small');
  Object.assign(who.style, { display: 'block', font: '700 10.5px/1.3 var(--body, sans-serif)', color: '#c9772b' });
  who.textContent = `🤝 相棒・${info.d.name}`;
  const line = document.createElement('span');
  line.textContent = `「${partnerLine(info.d.name)}」`;
  b.append(who, line);
  root.appendChild(b);
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const a = b.animate([{ opacity: 0, transform: `translateY(${above ? 6 : -6}px) scale(.96)` }, { opacity: 1, transform: 'none', offset: .1 }, { opacity: 1, transform: 'none', offset: .85 }, { opacity: 0, transform: 'none' }],
    { duration: reduce ? 2400 : 2600 / (info.speed || 1), easing: 'ease-out' });
  a.finished.then(() => b.remove(), () => b.remove());
  setTimeout(() => b.remove(), 6000); // 動きが止まる環境でも、残り続けないように
}
/** 2つの色を混ぜる（t は前の色の割合） */
function mixHex(a, b, t) { const p = parseInt(a.slice(1), 16), q = parseInt(b.slice(1), 16), m = s => Math.round((p >> s & 255) * t + (q >> s & 255) * (1 - t)); return '#' + ((1 << 24) + (m(16) << 16) + (m(8) << 8) + m(0)).toString(16).slice(1); }
function rr(c, x, y, w, h, r) { c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r); c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath(); }
export const ATTR = { 闇: '#534ab7', 光: '#b8902a', 地: '#8a6a3a', 水: '#2f6fb0', 炎: '#c4473a', 風: '#2e8b57', 神: '#a9841f' };
/* 対戦卓のカード（app.js の faceHtml と duel-ui.js のカードの形）と同じ文字・記号 */
export const RACE_CHAR = { ドラゴン族: '竜', 魔法使い族: '魔', 機械族: '機', 戦士族: '戦', 悪魔族: '悪', 天使族: '天', アンデット族: '屍', 獣族: '獣', 獣戦士族: '獣', 鳥獣族: '鳥', 爬虫類族: '爬', 恐竜族: '恐', 水族: '水', 海竜族: '海', 魚族: '魚', 炎族: '炎', 雷族: '雷', 岩石族: '岩', 植物族: '植', 昆虫族: '虫', 幻神獣族: '神' };
export const SPELL_MARK = { 通常: '✦', 速攻: '➶', 永続: '∞', 装備: '⚔', フィールド: '◈', 儀式: '✧' };
export const TRAP_MARK = { 通常: '◆', 永続: '∞', カウンター: '↺' };
export const FRAME_NAME = { normal: '通常', effect: '効果', ritual: '儀式', fusion: '融合' };
const CARD_FONT = '"M PLUS Rounded 1c","Zen Kaku Gothic New","Hiragino Sans","Yu Gothic",sans-serif';
const CARD_DISPLAY = '"Zen Maru Gothic","M PLUS Rounded 1c","Hiragino Maru Gothic ProN",sans-serif';
const CARD_NUM = '"Fredoka","M PLUS Rounded 1c",sans-serif';
/** 幅に収まるように文字を切る（はみ出す分は …） */
function fitText(x, s, w) { if (x.measureText(s).width <= w) return s; let t = s; while (t.length > 1 && x.measureText(t + '…').width > w) t = t.slice(0, -1); return t + '…'; }
/** 2行に折り返す（2行目に入りきらない分は …） */
function twoLines(x, s, w) {
  let a = ''; for (const ch of s) { if (x.measureText(a + ch).width > w) break; a += ch; }
  const rest = s.slice(a.length); return rest ? [a, fitText(x, rest, w)] : [a];
}
/**
 * レア度：神（幻神獣族・創造神族）と攻撃力か守備力3000以上はシークレット、2500以上と汎用の魔法・罠はウルトラ、
 * 汎用の効果モンスターとテーマの魔法・罠は字レア、それ以外はノーマル。
 * 汎用かテーマかは、効果の文章に自分以外のカード名やテーマ名が「」で書いてあるかで見分ける
 */
export function rarityOf(d) {
  if (!d) return 'n';
  if (d.race === '幻神獣族' || d.race === '創造神族') return 'sec';
  const refs = [...String(d.text || '').matchAll(/「([^」]+)」/g)].map(m => m[1]).filter(n => n !== d.name);
  if ((d.kind || 'monster') === 'monster') {
    const mx = Math.max(Number(d.atk) || 0, Number(d.def) || 0);
    if (mx >= 3000) return 'sec';
    if (mx >= 2500) return 'ur';
    return d.frame === 'effect' && !refs.length ? 'rare' : 'n';
  }
  return refs.length ? 'rare' : 'ur';
}
/* 種類ごとの元の色（枠の上下のグラデーション）と、下の文章欄の色 */
const FRAME_GRAD = { normal: ['#e3be72', '#c99d4c'], effect: ['#d98a4e', '#b4652e'], ritual: ['#86b4e6', '#4f86c6'], fusion: ['#a988d4', '#7a5aac'], spell: ['#2fae93', '#127a64'], trap: ['#c46594', '#963f6c'] };
const BOX_COL = { normal: '#f3e6c4', effect: '#f1dfc8', ritual: '#e4ecf6', fusion: '#ebe4f3', spell: '#e2f0ea', trap: '#f3e2ea' };
/** 名前の文字の色：字レアは銀、ウルトラは金、シークレットは虹がかった銀 */
function foilGrad(x, x0, x1, r) {
  const g = x.createLinearGradient(x0, 0, x1, 0);
  const st = r === 'ur' ? ['#6b4c12', '#b98d33', '#f2d98a', '#fff6d0', '#d7ad52', '#8c6520', '#e2c06a']
    : r === 'sec' ? ['#7d8696', '#ffd6f0', '#d6f0ff', '#ffffff', '#f8f0c8', '#d0e8ff', '#ffd8ec']
      : ['#5a5f68', '#a9b0bb', '#eef2f7', '#ffffff', '#b9c0ca', '#6c727c', '#d4d9e0'];
  st.forEach((c, i) => g.addColorStop(i / (st.length - 1), c));
  return g;
}
/**
 * カードの表面をキャンバスに描いた絵（演出の中で動かしたり、破片にしたりする）。対戦卓のカードと同じ、初期の配置：
 * 上にカード名と属性、その下にレベルの星（魔法・罠は種類）、中央に正方形のイラスト枠、下に種族の行と攻撃力・守備力。
 * full=false（既定）はフィールドのカードと同じく、名前・イラスト・攻守だけ
 */
export function cardImg(d, atk, def, full = false) {
  const CW = 78, CH = 114, SC = 3, o = document.createElement('canvas'); o.width = CW * SC; o.height = CH * SC;
  const x = o.getContext('2d'); x.scale(SC, SC);
  const kind = d.kind || 'monster', mon = kind === 'monster', frame = mon ? (d.frame || 'effect') : kind, rar = rarityOf(d);
  const fg = FRAME_GRAD[frame] || FRAME_GRAD.effect;
  // 枠：種類ごとの色のグラデーションと、細い斜めの地模様
  rr(x, .75, .75, CW - 1.5, CH - 1.5, 5); const g = x.createLinearGradient(0, 0, CW * .4, CH); g.addColorStop(0, fg[0]); g.addColorStop(1, fg[1]); x.fillStyle = g; x.fill();
  x.save(); x.clip(); x.strokeStyle = 'rgba(0,0,0,.035)'; x.lineWidth = 1.4; for (let k = -CH; k < CW; k += 4) { x.beginPath(); x.moveTo(k, CH); x.lineTo(k + CH, 0); x.stroke(); }
  const sh = x.createLinearGradient(0, 0, CW, CH); sh.addColorStop(0, 'rgba(255,255,255,.16)'); sh.addColorStop(1, 'rgba(0,0,0,.14)'); x.fillStyle = sh; x.fillRect(0, 0, CW, CH); x.restore();
  const L = CW * .055, W2 = CW - L * 2;
  // 上：カード名（枠の上に直接、細い枠つき）と属性の丸
  const tY = CH * .036, tH = full ? CH * .084 : CH * .145;
  // レアは名前の枠を暗くして、金・銀の文字を読みやすく
  x.fillStyle = rar === 'n' ? 'rgba(255,255,255,.12)' : 'rgba(26,18,8,.78)'; x.fillRect(L, tY, W2, tH); x.strokeStyle = 'rgba(0,0,0,.35)'; x.lineWidth = .8; x.strokeRect(L, tY, W2, tH);
  const atR = (full ? tH : CH * .084) * .42, atX = L + W2 - atR - 1.5, atY = tY + (full ? tH / 2 : atR + 1.5);
  x.textBaseline = 'middle'; x.textAlign = 'left';
  // 全部見せる時は1行、フィールドの大きさでは2行まで
  x.font = `700 ${full ? 6.6 : 6.4}px ${CARD_FONT}`;
  const lines = full ? [fitText(x, d.name || '', W2 - atR * 2 - 5)] : twoLines(x, d.name || '', W2 - atR * 2 - 5);
  const lineY = i => (lines.length > 1 ? tY + 3.6 + i * 6.8 : atY + .3);
  if (rar !== 'n') { x.fillStyle = 'rgba(0,0,0,.55)'; lines.forEach((l, i) => x.fillText(l, L + 2.2, lineY(i) + .4)); x.fillStyle = foilGrad(x, L, L + W2 * .9, rar); } else x.fillStyle = '#1b1b1b';
  lines.forEach((l, i) => x.fillText(l, L + 2, lineY(i)));
  x.fillStyle = mon ? (ATTR[d.attribute] || '#6a6e7e') : kind === 'spell' ? '#0f6e56' : '#993556';
  x.beginPath(); x.arc(atX, atY, atR, 0, TAU); x.fill(); x.lineWidth = .7; x.strokeStyle = 'rgba(0,0,0,.4)'; x.stroke();
  x.fillStyle = '#fff'; x.font = `700 ${atR * 1.1}px ${CARD_FONT}`; x.textAlign = 'center'; x.fillText(mon ? (d.attribute || '？') : kind === 'spell' ? '魔' : '罠', atX, atY + .4);
  // レベルの星（モンスター）・【魔法カード】【罠カード】（全部見せる時だけ）
  if (full) {
    const sy = CH * .16;
    if (mon) { const lv = Math.min(12, d.level ?? 0), r = 2.3; for (let i = 0; i < lv; i++) { const cx = L + W2 - r - 1 - i * (r * 2 + .5); const sg = x.createRadialGradient(cx - .6, sy - .6, 0, cx, sy, r); sg.addColorStop(0, '#ffb35a'); sg.addColorStop(1, '#d0451c'); x.fillStyle = sg; x.beginPath(); x.arc(cx, sy, r, 0, TAU); x.fill(); } }
    else { x.font = `700 5.6px ${CARD_FONT}`; x.textAlign = 'right'; x.fillStyle = kind === 'spell' ? '#04342c' : '#4b1528'; x.fillText(`【${kind === 'spell' ? '魔法' : '罠'}カード】${(kind === 'spell' ? SPELL_MARK : TRAP_MARK)[d.subtype] || ''}`, L + W2, sy); }
  }
  // 中央：正方形のイラスト枠（種族の一文字、魔法・罠は記号）
  const aW = CW * (full ? .78 : .76), aX = (CW - aW) / 2, aY = full ? CH * .205 : CH * .2;
  // 先輩 12-03：手札から場へ動く時の絵と、場に置いた後の絵をそろえる（場のカードの .art と同じ：色の光と、白く光る一文字・記号）
  const atc = mon ? (ATTR[d.attribute] || '#6a6e7e') : kind === 'spell' ? '#14d6a8' : '#ff4fae';
  x.save(); x.beginPath(); x.rect(aX, aY, aW, aW); x.clip();
  x.translate(aX + aW / 2, aY + aW * .38); x.scale(1, .857);
  const ag = x.createRadialGradient(0, 0, 0, 0, 0, aW * .7); ag.addColorStop(0, atc); ag.addColorStop(.45, mixHex(atc, '#000000', .85)); ag.addColorStop(1, '#06070c'); x.fillStyle = ag; x.fillRect(-aW, -aW, aW * 2, aW * 2.4);
  x.restore();
  const ch = mon ? (RACE_CHAR[d.race] || (d.race || '？').charAt(0)) : ((kind === 'spell' ? SPELL_MARK : TRAP_MARK)[d.subtype] || (kind === 'spell' ? '✦' : '◆'));
  x.save(); x.shadowColor = atc; x.shadowBlur = 9; x.fillStyle = mixHex(atc, '#ffffff', .3); x.font = `800 ${aW * .6}px 'Shippori Mincho B1',${CARD_DISPLAY}`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(ch, CW / 2, aY + aW / 2 + 1); x.restore();
  const gl = x.createLinearGradient(aX, aY, aX + aW, aY + aW * .7); gl.addColorStop(.35, 'rgba(255,255,255,0)'); gl.addColorStop(.47, 'rgba(255,255,255,.22)'); gl.addColorStop(.58, 'rgba(255,255,255,0)'); x.fillStyle = gl; x.fillRect(aX, aY, aW, aW);
  // ウルトラ・シークレット：イラストに鈍く光るホロ
  if (rar === 'ur' || rar === 'sec') {
    x.save(); x.beginPath(); x.rect(aX, aY, aW, aW); x.clip(); x.globalCompositeOperation = 'overlay';
    if (rar === 'ur') { for (let k = -aW; k < aW * 2; k += 7) { const hg = x.createLinearGradient(aX + k, 0, aX + k + 7, 0); hg.addColorStop(0, 'hsla(40,80%,70%,0)'); hg.addColorStop(.5, `hsla(${(k * 9) % 360},70%,70%,.45)`); hg.addColorStop(1, 'hsla(40,80%,70%,0)'); x.fillStyle = hg; x.save(); x.translate(aX + k, aY); x.transform(1, 0, -.45, 1, 0, 0); x.fillRect(0, 0, 7, aW); x.restore(); } }
    else { x.strokeStyle = 'rgba(255,255,255,.5)'; x.lineWidth = .5; for (let k = -aW; k < aW * 2; k += 2.2) { x.beginPath(); x.moveTo(aX + k, aY + aW); x.lineTo(aX + k + aW, aY); x.stroke(); } const pg = x.createLinearGradient(aX, aY, aX + aW, aY + aW); ['hsla(330,80%,75%,.5)', 'hsla(200,80%,75%,.5)', 'hsla(60,80%,75%,.5)', 'hsla(280,70%,75%,.5)'].forEach((c, i) => pg.addColorStop(i / 3, c)); x.fillStyle = pg; x.fillRect(aX, aY, aW, aW); }
    x.globalCompositeOperation = 'soft-light'; const hl = x.createRadialGradient(aX + aW * .3, aY + aW * .25, 0, aX + aW * .3, aY + aW * .25, aW * .6); hl.addColorStop(0, 'rgba(255,255,240,.6)'); hl.addColorStop(1, 'rgba(255,255,240,0)'); x.fillStyle = hl; x.fillRect(aX, aY, aW, aW);
    x.restore();
  }
  x.lineWidth = 1.2; x.strokeStyle = 'rgba(0,0,0,.5)'; x.strokeRect(aX, aY, aW, aW); x.lineWidth = .7; x.strokeStyle = 'rgba(255,255,255,.35)'; x.strokeRect(aX + 1.2, aY + 1.2, aW - 2.4, aW - 2.4);
  // 下：文章欄（全部見せる時は種族の行も）と、攻撃力・守備力
  const bY = aY + aW + CH * .02, bH = CH - CH * .036 - bY;
  x.fillStyle = BOX_COL[frame] || '#f1dfc8'; x.fillRect(L, bY, W2, bH); x.strokeStyle = 'rgba(0,0,0,.35)'; x.lineWidth = .8; x.strokeRect(L, bY, W2, bH);
  x.textAlign = 'left'; x.textBaseline = 'top'; x.fillStyle = '#262626';
  if (full) {
    x.font = `700 5.4px ${CARD_FONT}`;
    const ty = mon ? `【${d.race || ''}／${FRAME_NAME[d.frame] || '効果'}】` : String(d.text || '').replace(/^[①-⑳]：/, '').replace(/\s+/g, '');
    x.fillText(fitText(x, ty, W2 - 3), L + 1.5, bY + 1.2);
  }
  if (mon) {
    const a = String(atk ?? d.atk ?? 0), df = String(def ?? d.def ?? 0), ly = bY + bH - (full ? 6.6 : bH * .5 + 3.2);
    if (full) { x.strokeStyle = 'rgba(0,0,0,.6)'; x.lineWidth = .6; x.beginPath(); x.moveTo(L + 1.5, ly - .8); x.lineTo(L + W2 - 1.5, ly - .8); x.stroke(); }
    x.font = `600 ${full ? 5.6 : 7.4}px ${CARD_NUM}`; x.textAlign = full ? 'right' : 'center'; x.fillStyle = '#1b1b1b';
    x.fillText(full ? `ATK/${a}  DEF/${df}` : `${a} / ${df}`, full ? L + W2 - 1.5 : CW / 2, ly);
  } else if (!full) {
    x.font = `700 6.4px ${CARD_FONT}`; x.textAlign = 'center'; x.fillStyle = kind === 'spell' ? '#04342c' : '#4b1528'; x.fillText(`${d.subtype || ''}${kind === 'spell' ? '魔法' : '罠'}`, CW / 2, bY + bH / 2 - 3.2);
  }
  // こげ茶の枠
  rr(x, .75, .75, CW - 1.5, CH - 1.5, 5); x.lineWidth = 1.5; x.strokeStyle = '#24150b'; x.stroke();
  x.textAlign = 'left'; x.textBaseline = 'alphabetic';
  return o;
}

/* =====================================================================
 * 召喚の演出：通常・セット・アドバンス・特殊・反転・儀式・融合・神
 * info = { rect（召喚されたカードの場所）, d（カード）, atk, def, how, faceDown, mats: [{rect, d, atk, def}], speed }
 * ===================================================================== */
let BACK = null;
export function backImg() {
  if (BACK) return BACK;
  const CW = 78, CH = 114, o = document.createElement('canvas'); o.width = CW * 2; o.height = CH * 2;
  const x = o.getContext('2d'); x.scale(2, 2);
  rr(x, 1, 1, CW - 2, CH - 2, 6); x.fillStyle = '#5e3517'; x.fill(); x.save(); x.clip();
  for (let k = 0; k < 14; k++) { x.strokeStyle = ['#b5743a', '#6e3f1c', '#d0914c', '#4a2a10'][k % 4]; x.lineWidth = 7; x.beginPath(); for (let t = 0; t < 14; t += .2) { const r = 1 + t * 4.5, a = t + k * .45; x.lineTo(CW / 2 + Math.cos(a) * r * .8, CH / 2 + Math.sin(a) * r); } x.stroke(); }
  x.restore(); x.fillStyle = '#0f0905'; x.strokeStyle = '#d9a35a'; x.lineWidth = 1.2; x.beginPath(); x.ellipse(CW / 2, CH / 2, 18, 25, 0, 0, TAU); x.fill(); x.stroke();
  // 茶色い枠（画面の裏面と同じ）
  const fw = CW * 3.4 / 59; x.beginPath(); x.rect(0, 0, CW, CH); x.rect(fw, CH - fw, CW - fw * 2, -(CH - fw * 2)); x.fillStyle = '#8a5a2b'; x.fill('evenodd');
  x.strokeStyle = 'rgba(192,138,78,.8)'; x.lineWidth = .7; x.strokeRect(1.6, 1.6, CW - 3.2, CH - 3.2);
  x.strokeStyle = '#2a170a'; x.lineWidth = 1.1; x.strokeRect(fw, fw, CW - fw * 2, CH - fw * 2);
  x.strokeStyle = '#24150b'; x.lineWidth = 1.6; rr(x, 1, 1, CW - 2, CH - 2, 6); x.stroke();
  return (BACK = o);
}
