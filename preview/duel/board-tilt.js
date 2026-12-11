// 斜めの盤面（先輩 12-11「試作版に入れちゃって」）：ふだんは26度、カードの専用演出の間は45度。3Dデモの斜め盤面（lab-45.js）と同じ遠近（900px）
// 盤面（#board）を CSS で傾けるだけ。演出の場所は画面上の四角（getBoundingClientRect）で測るので、傾けた後の場所に出る
const P = 900, MS = 350, REST = 26, PLAY = 45;
let deg = REST, anim = null;
/** 3Dデモ・見本の画面は、その画面の側で傾けるので何もしない */
const OFF = /\/(demo3d|lab-)[^/]*$/.test(location.pathname) || /[?&]tilt=0(&|$)/.test(location.search);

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
