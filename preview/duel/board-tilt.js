// 斜めの盤面（先輩 12-11「試作版に入れちゃって」）：ふだんは30度（先輩が12-05に決めた「普段60度・演出45度」の60度＝真上を90度と数えた値）、カードの専用演出の間は45度。3Dデモの斜め盤面（lab-45.js）と同じ遠近（900px）
// 盤面（#board）を CSS で傾けるだけ。演出の場所は画面上の四角（getBoundingClientRect）で測るので、傾けた後の場所に出る
const P = 900, MS = 350, REST = 30, PLAY = 45;
let deg = REST, anim = null;
/** 3Dデモ・見本の画面は、その画面の側で傾けるので何もしない */
const OFF = typeof location === 'undefined' || /\/(demo3d|lab-)[^/]*$/.test(location.pathname) || /[?&]tilt=0(&|$)/.test(location.search);

/** 傾けた時に左右が画面に収まる倍率と、上下の真ん中に置くためのずらし */
function poseOf(b, d) {
  const w = b.offsetWidth, h = b.offsetHeight; if (!w || !h) return null;
  const a = d * Math.PI / 180, y = h / 2 * Math.cos(a), z = h / 2 * Math.sin(a), near = P / (P - z), far = P / (P + z);
  // ふだんは、デッキ・墓地が端まで見える大きさ。演出の間は、左右の列の半分まで外へ出して大きく見せる
  const room = innerWidth <= 860 ? Math.min(w, innerWidth) / 2 : w / 2 + 10, side = d === PLAY ? .885 : 1;
  const k = Math.min(1, room / (w / 2 * side * near));
  return `translateY(${(-k * y * (near - far) / 2).toFixed(1)}px) scale(${k.toFixed(4)}) perspective(${P}px) rotateX(${d}deg)`;
}
/** 今の角度に合わせる（画面や盤面の大きさが変わった時も呼ぶ） */
export function layTilt(b) {
  if (OFF || !b) return;
  const t = poseOf(b, deg); if (t && b.style.transform !== t) b.style.transform = t;
}
/** 角度を変える。場所を測れるように、形はすぐ変えて、見た目だけ次の描画から動かす。動き終わったら解決する */
export function tiltTo(b, play) {
  const next = play ? PLAY : REST;
  if (OFF || !b || deg === next) return Promise.resolve();
  const from = getComputedStyle(b).transform, was = b.style.transform;
  if (anim) { anim.cancel(); anim = null; }
  deg = next; layTilt(b);
  if (!was || from === 'none' || matchMedia('(prefers-reduced-motion: reduce)').matches) return Promise.resolve();
  return new Promise(ok => {
    const done = () => { if (anim === a) anim = null; ok(); };
    let a = null;
    requestAnimationFrame(() => {
      if (deg !== next) { ok(); return; }
      a = anim = b.animate([{ transform: was }, { transform: b.style.transform }], { duration: MS, easing: 'ease-in-out' });
      a.onfinish = a.oncancel = done;
    });
    setTimeout(done, MS + 120);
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
