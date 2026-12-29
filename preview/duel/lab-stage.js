// 描く場（WebGLRenderer）を1つだけ持って、3Dの演出を「部品」として出し入れする土台（COLOだけが書く）
// 部品（lab-○○.js）の約束：
//   export function build({ renderer, scene, camera, host, tex }) { …scene に物を足す… ; return { layout, draw, end }; }
//     host：卓の窓口（fx3dCard など）。描く準備と見本ページでは null になることがある → null なら見本の札で作る
//     layout(幅, 高さ, 描く面の大きさ)：始めと画面の大きさが変わった時。camera.updateProjectionMatrix() は土台がする
//     draw(t)：毎コマ。画面に出すのは土台がする（部品は render を呼ばない）
//     end：消えきる時刻（ミリ秒）。任意で ratio（画素の細かさの上限）、dispose()（土台が捨てられない物だけ）
//   任意で export async function load()：絵などを先に読みこむ（build は同期）。
//   読み込んだだけでは何もしない（ページの要素にもさわらない）。後片付けは土台がする（形と絵を捨てる）。部品は material.dispose() をしない＝描く準備（シェーダー）を残すため
import { THREE, BOARD, LIGHT, environment, bloomPipeline, sharedSurfaces } from './lab-3d.js';
import { run, fail } from './lab-common.js';
import { watchSkip } from './lab-skip.js';

const INLINE = !!window.__fx3d; // 卓のページの中で描く
const tex = c => { const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; };
let core = null;

/** 描く場・景色・にじみは、ページに1組だけ */
function stageCore() {
  if (core && !core.renderer.getContext().isContextLost()) return core;
  if (core) { core.renderer.dispose(); core.renderer.forceContextLoss?.(); core.canvas.remove(); } // 端末に消された面は作り直す
  const renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance', alpha: BOARD });
  if (BOARD) { renderer.setClearColor(0x000000, 0); renderer.debug.checkShaderErrors = false; } // 対戦：誤りの確認の問い合わせは、裏の作業が終わるまで画面を待たせる
  const canvas = renderer.domElement;
  if (INLINE) canvas.style.cssText = 'position:fixed;inset:0;width:100%;height:100%;border:0;z-index:50;background:transparent;pointer-events:none;opacity:0;visibility:hidden';
  document.body.appendChild(canvas);
  return core = { renderer, canvas, env: environment(renderer), post: bloomPipeline(renderer) };
}

/** 部品を1つ作る。返り値の frame(t) で1コマ描く */
function make(mod, host) {
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(35, 1, .1, 100);
  // この場の描く面（WebGL の面）は、使う時にだけ作る：自分の描く面を持つ部品（compile を持つ）は、この場の面を使わない（残り表20番：面の数）
  let sc = null;
  const use = () => { if (!sc) { sc = stageCore(); scene.environment = sc.env; sc.renderer.shadowMap.enabled = false; sc.renderer.setRenderTarget(null); } return sc; };
  const part = mod.build({ get renderer() { return use().renderer; }, scene, camera, host, tex });
  const own = !!part.compile;
  if (!own) use();
  // 卓の中のスマホ用は 1.1。ほかは端末の細かさ（単体の枠のスマホ用は lab-3d.js が devicePixelRatio を直している）
  const ratio = Math.min(part.ratio || 1.75, INLINE && LIGHT ? 1.1 : devicePixelRatio || 1);
  let W = 0, H = 0;
  // 自分の描く面を持つ部品（lab-battle45.js）は、この場の面には何も描かない。面は小さくしておく（iPhone の面の記憶を使わない）
  const layout = () => {
    W = innerWidth; H = innerHeight;
    if (own) { if (sc) { sc.renderer.setPixelRatio(1); sc.renderer.setSize(1, 1, false); sc.post.size(1, 1); } part.layout?.(W, H, new THREE.Vector2(1, 1)); camera.updateProjectionMatrix(); return; }
    const { renderer, post } = sc;
    if (renderer.getPixelRatio() !== ratio) renderer.setPixelRatio(ratio);
    renderer.setSize(W, H, false); camera.aspect = W / H;
    const buf = renderer.getDrawingBufferSize(new THREE.Vector2()); post.size(buf.x, buf.y);
    part.layout?.(W, H, buf); camera.updateProjectionMatrix();
  };
  layout();
  const render = () => { if (!own) sc.post.render(scene, camera); };
  return { part, own, scene, camera, render, frame(t) { if (innerWidth !== W || innerHeight !== H) layout(); part.draw(t); render(); } };
}

/** 場の中の形と絵だけを捨てる（material は捨てない＝シェーダーを作り直さない） */
export function release(p) {
  const seen = new Set();
  const drop = x => { if (x && !seen.has(x)) { seen.add(x); x.dispose?.(); } };
  p.part.dispose?.();
  p.scene.traverse(o => {
    if (o.isLight) o.shadow?.dispose();
    if (o.isInstancedMesh) o.dispose();
    drop(o.geometry);
    for (const m of [o.material].flat()) {
      if (!m) continue;
      drop(m.map); drop(m.bumpMap); drop(m.normalMap);
      for (const u of Object.values(m.uniforms || {})) if (u.value?.isTexture) drop(u.value);
    }
  });
}

/* 指で押した直後は、裏の用意（演出の準備）を進めない：押した所と重なると0.3秒以上止まる（12-23）。calm(ms, max)＝最後に押してから ms たつまで、最長 max 待つ */
let lastIn = -1e9;
for (const ev of ['pointerdown', 'pointerup', 'touchstart', 'touchend', 'keydown', 'wheel', 'click']) addEventListener(ev, () => { lastIn = performance.now(); }, { capture: true, passive: true });
// 重い仕事（0.12秒以上）が終わった直後も、押した直後と同じに扱う：オンラインの開始・相手の動きの受け取りなどと、裏の用意が重ならないように（残り表7・8番）
try { new PerformanceObserver(l => { for (const e of l.getEntries()) if (e.duration >= 120) lastIn = Math.max(lastIn, e.startTime + e.duration); }).observe({ type: 'longtask' }); } catch { /* 測れない端末はそのまま */ }
export const calm = async (ms = 1200, max = 8000) => { const t0 = performance.now(); while (performance.now() - lastIn < ms && performance.now() - t0 < max) await new Promise(ok => setTimeout(ok, 100)); };
globalThis.__fxCalm = calm;

let live = null, raf = 0, hide = 0, token = 0, unwatch = null;
function clear() {
  token++; cancelAnimationFrame(raf); clearTimeout(hide); unwatch?.(); unwatch = null;
  if (live) { release(live); live = null; }
}

/** 発動の前に：描く場を作り、部品を1回作ってシェーダーを裏で用意し（待つ間も画面は動く・12-13 MOMO）、全部の物を出した状態で1コマ描いて捨てる。
 *  opts.keepLive＝演出を出している最中なら何もしない（描く面は1組なので、出ている演出を消さない）。返り値 false＝準備していない（後でもう一度） */
// 裏の準備の段の間に、必ず1コマ（描画）を挟む：段が続けて走ると0.3秒を超える止まりになる（161番・ガイドを閉じた直後）
const frameYield = () => new Promise(ok => { let d = false; const go = () => { if (!d) { d = true; ok(); } }; requestAnimationFrame(() => setTimeout(go, 0)); setTimeout(go, 120); });
export async function prepare(file, mod, opts) {
  if (opts?.keepLive && live) return false;
  if (opts?.calm) await calm(1500, 10000);   // 裏の準備（opts.calm は、押した時に false になる＝すぐ要る時は待たない）
  if (opts?.keepLive && live) return false;
  {   // 描く面と景色（PMREM）は、部品を作る仕事とは別に先に済ませる（残り表7・8番：1つの仕事にまとまると0.3秒超）
    try { if (!globalThis.__fxPairs?.length) sharedSurfaces(true); } catch (e) { console.warn('[演出] 面の用意', e && e.message || e); }
    await frameYield();
    if (opts?.calm) await calm(800, 6000);
    if (opts?.keepLive && live) return false;
  }
  clear();
  const p = make(mod, null);
  try {
    // 裏の用意は、描く時と同じ条件（描き先・光）で頼む。自分の描く面を持つ部品（lab-battle45.js）は compile() を持つ
    let job;
    await frameYield(); // 部品を作る重さと、裏の用意の依頼を分ける
    if (opts?.calm) await calm(800, 6000);
    if (opts?.keepLive && live) { p.part.aborted = true; release(p); return false; }
    if (p.part.compile) job = p.part.compile(() => !!(opts?.keepLive && live), opts);
    else { const { renderer, post } = stageCore(); renderer.setRenderTarget(post.target); job = renderer.compileAsync(p.scene, p.camera); renderer.setRenderTarget(null); }
    await Promise.race([job, new Promise(ok => setTimeout(ok, p.part.compile ? 150000 : 20000))]);   // 自分の面を持つ部品の下ごしらえは小分けに進むので最後まで待つ（20秒で打ち切ると、残りを描く時に一気にやって0.2〜0.35秒止まる＝23番）
  } catch (e) { console.warn('[演出] 裏での用意ができない→描く時に作る', e && e.message || e); }
  if (opts?.keepLive && live) { p.part.aborted = true; release(p); return false; } // 待つ間に演出が始まった
  if (opts?.calm) await calm(800, 4000);
  await frameYield();
  if (opts?.keepLive && live) { p.part.aborted = true; release(p); return false; }
  p.part.draw(p.part.end / 3);
  await frameYield();
  p.scene.traverse(o => { o.visible = true; o.frustumCulled = false; });
  p.render();
  await frameYield();
  if (!p.own) stageCore().renderer.getContext().finish();
  release(p);
  if (!p.own) { const { renderer } = stageCore(); renderer.setRenderTarget(null); renderer.clear(); }
  return true;
}

/** 演出を出す。消えきったら onDone を1回呼ぶ。返り値の close() で、急に消さずに下げて後片付け。
 *  from＝この時刻から始める（発動の動きを別に見せた後、部品の「発動の動き」の分を飛ばす） */
export function play(file, mod, host, onDone, from = 0) {
  clear();
  const my = token;
  const p = live = make(mod, host);
  const canvas = p.own ? document.createElement('canvas') : stageCore().canvas;   // 自分の描く面を持つ部品は、この場の面を使わない（空の入れ物で受ける）
  p.frame(from);
  canvas.id = 'stage'; canvas.dataset.file = file;
  canvas.style.transition = 'none'; canvas.style.opacity = '0'; canvas.style.visibility = 'visible';
  let t0 = null, told = false, skipped = false;
  // 対戦の中だけ：ダブルタップで最後のコマまで進める（部品が持つ skip は、音を止めて途中の手順を済ませる）。あとは最後まで見た時と同じ片づけ
  unwatch = host?.fx3dSnapshot ? watchSkip(() => { if (my !== token || p.part.waiting?.()) return; skipped = true; p.part.skip?.(); }) : null;
  // 発動の演出の間・読み込みの間に2回押されていたら、効果の演出が始まった所で飛ばす（8秒以内。選ぶ所は飛ばさない）
  if (unwatch && globalThis.__fxSkipCarry && performance.now() - globalThis.__fxSkipCarry < 8000) { globalThis.__fxSkipCarry = 0; if (!p.part.waiting?.()) { skipped = true; try { p.part.skip?.(); } catch (e) { console.warn('[演出] 飛ばせない', e && e.message || e); } } }
  const tick = now => {
    if (my !== token) return;
    if (t0 === null) { t0 = now; canvas.style.transition = 'opacity .18s ease'; canvas.style.opacity = '1'; }
    const t = skipped ? p.part.end : Math.min(p.part.end, from + now - t0);
    try { p.frame(t); } catch (e) { console.warn('[演出] 途中で描けない→終わりにする', e && e.message || e); if (!told) { told = true; onDone?.(); } return; }
    if (!told && t >= p.part.end) { told = true; onDone?.(); }
    raf = requestAnimationFrame(tick);
  };
  raf = requestAnimationFrame(tick);
  return {
    close() {
      if (my !== token) return;
      unwatch?.(); unwatch = null;
      canvas.removeAttribute('id'); canvas.style.transition = 'opacity .25s ease'; canvas.style.opacity = '0';
      clearTimeout(hide);
      hide = setTimeout(() => { if (my !== token) return; clear(); canvas.style.visibility = 'hidden'; }, 270);
    },
  };
}

/** 見本ページ（lab-○○.html）で単体で開く時。卓の枠（?board=1）の中でも今までどおり動く */
export async function standalone(mod) {
  try {
    await mod.load?.();
    const p = make(mod, BOARD && parent !== window && parent.fx3dCard ? parent : null);
    p.frame(1500); // 先に一度描いて、途中で引っかからないようにする
    run(p.frame, p.part.end);
  } catch (e) { fail(e); }
}
