// 画面が隠れている間は対戦を止める（12-24 先輩「スマホが閉じてる間は止まるように変更」）
// 人が遊ぶ時：画面が隠れたら、時計（performance.now・requestAnimationFrame の時刻）を止める。戻ったら、止めた所から続ける。
//   3D演出は requestAnimationFrame の時刻で進むので、戻った最初の1コマで最後まで飛ばない（途中で消えない）。
//   app.js の待ち（setTimeout）は pauseTimeout にして、隠れている間に来た物は、戻ってから残りの時間で動かす。
// 点検の道具（?bot=1 か navigator.webdriver が立つ時）だけ、今までどおり裏でも進める（残り表73番・監査長官の決め 12-24）。それ以外は人が遊ぶ時として止める。
const HAS_DOC = typeof document !== 'undefined';
export const BG_RUN = (() => {
  try {
    if (new URLSearchParams(globalThis.location?.search || '').get('bot') === '1') return true;
    return globalThis.navigator?.webdriver === true;
  } catch { return false; }
})();
/** 道具が裏で回している（隠れていても進める） */
export const bgHidden = () => HAS_DOC && document.hidden && BG_RUN;
/** 人の画面が隠れている（止める） */
export const humanHidden = () => HAS_DOC && document.hidden && !BG_RUN;

const perf = globalThis.performance;
const rawNow = perf && perf.now ? perf.now.bind(perf) : () => Date.now();
let lost = 0, since = null; // 隠れていた時間の合計・隠れ始めた時刻（元の時計）
const now = () => (since !== null ? since : rawNow()) - lost;
/** 隠れていた時間を除いた時計 */
export const pauseNow = now;

const parked = new Map(); // 隠れている間に来た待ち（id → { fn, a, left }）
const real = new Map();   // id → 元の setTimeout の番号
let tid = 0;
const _st = globalThis.setTimeout.bind(globalThis), _ct = globalThis.clearTimeout.bind(globalThis);
function arm(id, fn, a, left) {
  const due = now() + left;
  real.set(id, _st(() => {
    real.delete(id);
    if (since !== null) { parked.set(id, { fn, a, left: Math.max(0, due - now()) }); return; } // 隠れている：戻ってから残りで
    const r = due - now();
    if (r > 4) { arm(id, fn, a, r); return; } // 隠れていた分だけ、まだ早い
    if (typeof fn === 'function') fn(...a);
  }, Math.max(0, left)));
}
/** 隠れている間は止まる setTimeout（道具の時は元のまま） */
export function pauseTimeout(fn, ms = 0, ...a) {
  if (BG_RUN) return _st(fn, ms, ...a);
  const id = ++tid; arm(id, fn, a, +ms || 0); return id;
}
export function pauseClear(id) {
  if (BG_RUN) { _ct(id); return; }
  if (id == null) return;
  const r = real.get(id); if (r !== undefined) _ct(r);
  real.delete(id); parked.delete(id);
}

if (HAS_DOC && !BG_RUN && perf) {
  try { perf.now = now; } catch { /* 書きかえられない環境 */ }
  const raf = globalThis.requestAnimationFrame && globalThis.requestAnimationFrame.bind(globalThis);
  if (raf) globalThis.requestAnimationFrame = cb => raf(ts => cb(ts - lost)); // 3Dの時計も、隠れていた分を引く
  const anims = new Set();
  const allAnims = () => {
    const out = new Set(document.getAnimations ? document.getAnimations() : []);
    for (const h of document.querySelectorAll('#duel-host, #cpu-host')) if (h.shadowRoot && h.shadowRoot.getAnimations) for (const x of h.shadowRoot.getAnimations()) out.add(x);
    return out;
  };
  const onVis = () => {
    if (document.hidden) {
      if (since !== null) return;
      since = rawNow();
      try { for (const x of allAnims()) if (x.playState === 'running') { x.pause(); anims.add(x); } } catch { /* 任意 */ } // CSSの動きも止める
      try { const c = globalThis.__fxAudioCtx; if (c && c.state === 'running') c.suspend(); } catch { /* 任意 */ } // 音も止める
    } else {
      if (since === null) return;
      lost += rawNow() - since; since = null;
      try { for (const x of anims) if (x.playState === 'paused') x.play(); } catch { /* 任意 */ }
      anims.clear();
      try { const c = globalThis.__fxAudioCtx; if (c && c.state === 'suspended') c.resume(); } catch { /* 任意 */ }
      const list = [...parked]; parked.clear();
      for (const [id, p] of list) arm(id, p.fn, p.a, p.left);
    }
  };
  document.addEventListener('visibilitychange', onVis);
  if (document.hidden) onVis();
}
