// 卓の札と束・手札を、いつも立体（3D）で見せる（先輩 12-14「対戦につなぐ」）。
// 立体の中身は lab-table3d.js・lab-hand3d.js（演出の部品）。ここは対戦につなぐだけ。
// ・描く面は最初に1回だけ作って使い回す（卓1・手札2）。
// ・WebGL が使えない・重い端末・動きを減らす設定・読み込みの失敗・描くのが遅い時は、今の平らな札のまま（戻る）。
import { deviceCanPlugin } from './fx-plugin.js?v=20261224-0207-510b140700';

/* スマホでは手札の「発動できる」の光を部品が描かないので、本物の札の光を残す（情報を減らさない） */
const KEEP_GLOW = `
/* 相手の手札の面は、上の名札（z-index 5）より下に。平らな札と同じく、名札の後ろにかくれる */
#hand1 + canvas.hand3d { z-index: 4 !important; }
/* PC：自分の手札の面は、下の操作欄（z-index 7）と名札（5）より下に（文字とボタンを隠さない） */
@media (min-width: 861px) { #tray + canvas.hand3d { z-index: 4 !important; } }
/* （12-21 先輩）スマホでも、使える札・新しい罠の枠は立体の札の絵そのものが出す（lab-hand3d の glow）。札の箱の枠を絵の上に重ねると、手前の札の上に枠が出る */`;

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
    if (env.document.hidden || gap > 500 || root.querySelector('.droot.fx-busy, .panel.sheet.open')) { gaps = []; return; } // 演出の間・詳しい窓が開いている間（窓の動きで一瞬重い。卓は窓の後ろ）は数えない（12-23 窓を閉じたら平らな卓のまま、を直す）
    gaps.push(gap);
    if (gaps.length < FRAMES) return;
    gaps.sort((a, b) => a - b);
    bad = gaps[FRAMES >> 1] > SLOW_MS ? bad + 1 : 0;
    gaps = [];
    if (bad >= 4) { done = true; /* 一時的な重さ（霧・演出）で平らな札に戻さない：中央値が遅い状態が続いた時だけ（先輩 12-21「途中から切れる」） */ env.cancelAnimationFrame(id); onSlow(); }
  };
  id = env.requestAnimationFrame(tick);
  return () => { done = true; env.cancelAnimationFrame(id); };
}

/**
 * 画面が落ち着くまで待つ（コマの間隔が40ms未満で6回続く。長くても max ms）。
 * 卓を開いた直後は、絵を描く側（GPU）が卓の絵の仕事で詰まっていて、その間に描く面（WebGL）を作ると、終わるまで画面ごと0.5〜1.3秒止まる（残り表14・57）
 */
export function quiet(env = globalThis, max = 3000) {
  return new Promise(res => {
    const t0 = env.performance.now(); let last = 0, ok = 0;
    const tick = now => { ok = last && now - last < 40 ? ok + 1 : 0; last = now; if (ok >= 6 || now - t0 > max) res(); else env.requestAnimationFrame(tick); };
    env.requestAnimationFrame(tick);
  });
}
/** 描く面を作る順番待ち：前の人が作り終わって、もう一度画面が落ち着いてから（卓・手札・マットの面を同じコマで作らない） */
let line = Promise.resolve();
export const nextQuiet = () => (line = line.then(() => quiet()));

/**
 * root＝卓の shadowRoot、face(el)＝手札の札1枚の絵（{ key, image(), back }）。
 * 返り値は { stop }。出さない・出せない時は null（今の平らな札のまま）
 */
export async function mountSolid(root, face) {
  try {
    if (globalThis.__demoOwnFx || !deviceCanPlugin()) return null;
    try { if (new URLSearchParams(globalThis.location.search).get('flat') === '1') return null; } catch { /* 切り替えは任意 */ } // ?flat=1：平らな札を強制（手札が下がる件の切り分け・点検用）
    globalThis.__fx3d ||= { q: 'sp' }; // 立体の部品を読む前に置く（卓のページの中で描く合図。fx-plugin.js と同じ）
    const [t, h] = await Promise.all([import('./lab-table3d.js?v=20261224-0207-510b140700'), import('./lab-hand3d.js?v=20261224-0207-510b140700')]);
    if (globalThis.__demoOwnFx) return null;
    /* 卓と手札の描く面は、別々の仕事で作る（1つの仕事で3つの面を作ると0.3〜0.9秒止まる・残り表57） */
    await nextQuiet();
    if (globalThis.__demoOwnFx) return null;
    const t3 = t.mountTable3d({ root });
    await nextQuiet();
    if (globalThis.__demoOwnFx) { t3?.stop(); return null; }
    const parts = [t3, h.mountHand3d({ root, face })].filter(Boolean);
    if (!parts.length) return null;
    const style = root.ownerDocument.createElement('style'); style.textContent = KEEP_GLOW; root.appendChild(style);
    const stop = () => { unwatch(); for (const p of parts.splice(0)) p.stop(); style.remove(); };
    const unwatch = watchSlow(root, () => { console.warn('[立体の札] この端末では遅いので、平らな札に戻す'); stop(); });
    return { stop };
  } catch (e) { console.warn('[立体の札] 出せないので、今の札のまま', e && e.message || e); return null; }
}
