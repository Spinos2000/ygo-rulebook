// 卓の札と束・手札を、いつも立体（3D）で見せる（先輩 12-14「対戦につなぐ」）。
// 立体の中身は lab-table3d.js・lab-hand3d.js（演出の部品）。ここは対戦につなぐだけ。
// ・描く面は最初に1回だけ作って使い回す（卓1・手札2）。
// ・WebGL が使えない・重い端末・動きを減らす設定・読み込みの失敗・描くのが遅い時は、今の平らな札のまま（戻る）。
import { deviceCanPlugin } from './fx-plugin.js?v=20261217-0937-283f839481-fx1';

/* スマホでは手札の「発動できる」の光を部品が描かないので、本物の札の光を残す（情報を減らさない） */
const KEEP_GLOW = `
/* 相手の手札の面は、上の名札（z-index 5）より下に。平らな札と同じく、名札の後ろにかくれる */
#hand1 + canvas.hand3d { z-index: 4 !important; }
/* PC：自分の手札の面は、下の操作欄（z-index 7）と名札（5）より下に（文字とボタンを隠さない） */
@media (min-width: 861px) { #tray + canvas.hand3d { z-index: 4 !important; } }
@media (max-width: 860px) {
  #hand0 .card.can, .hand-hold .hh-card.can { box-shadow: 0 0 0 2px var(--accent), 0 0 12px color-mix(in srgb, var(--accent) 70%, transparent) !important; }
  #hand0 .card.newtrap { box-shadow: 0 0 0 2px var(--trap, #c2558f), 0 0 14px var(--trap, #c2558f) !important; }
}`;

/* 遅い時に戻す目安：コマの間隔の真ん中が45ms超（約22コマ/秒より遅い）が、2回続いた時 */
const SLOW_MS = 45, FRAMES = 90;

/**
 * コマの間隔を見張る。演出の間と、画面が裏にある間は数えない（演出の準備の一瞬の固まりで戻さない）。
 * 返り値は見張りを止める関数
 */
export function watchSlow(root, onSlow, env = globalThis) {
  let last = 0, gaps = [], bad = 0, id = 0, done = false;
  const tick = now => {
    if (done) return;
    id = env.requestAnimationFrame(tick);
    const gap = now - last; last = now;
    if (env.document.hidden || gap > 500 || root.querySelector('.droot.fx-busy')) return;
    gaps.push(gap);
    if (gaps.length < FRAMES) return;
    gaps.sort((a, b) => a - b);
    bad = gaps[FRAMES >> 1] > SLOW_MS ? bad + 1 : 0;
    gaps = [];
    if (bad >= 2) { done = true; env.cancelAnimationFrame(id); onSlow(); }
  };
  id = env.requestAnimationFrame(tick);
  return () => { done = true; env.cancelAnimationFrame(id); };
}

/**
 * root＝卓の shadowRoot、face(el)＝手札の札1枚の絵（{ key, image(), back }）。
 * 返り値は { stop }。出さない・出せない時は null（今の平らな札のまま）
 */
export async function mountSolid(root, face) {
  try {
    if (globalThis.__demoOwnFx || !deviceCanPlugin()) return null;
    globalThis.__fx3d ||= { q: 'sp' }; // 立体の部品を読む前に置く（卓のページの中で描く合図。fx-plugin.js と同じ）
    const [t, h] = await Promise.all([import('./lab-table3d.js?v=20261217-0937-283f839481'), import('./lab-hand3d.js?v=20261217-0937-283f839481')]);
    if (globalThis.__demoOwnFx) return null;
    const parts = [t.mountTable3d({ root }), h.mountHand3d({ root, face })].filter(Boolean);
    if (!parts.length) return null;
    const style = root.ownerDocument.createElement('style'); style.textContent = KEEP_GLOW; root.appendChild(style);
    const stop = () => { unwatch(); for (const p of parts.splice(0)) p.stop(); style.remove(); };
    const unwatch = watchSlow(root, () => { console.warn('[立体の札] この端末では遅いので、平らな札に戻す'); stop(); });
    return { stop };
  } catch (e) { console.warn('[立体の札] 出せないので、今の札のまま', e && e.message || e); return null; }
}
