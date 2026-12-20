// 光の護封剣（中間版：立体＋電子の質感）。発動の間だけ、緑の空と霧を立体＋点で描く。卓に残る間は今のまま（剣と光は立体）
// 光の護封剣：CPU対戦の卓につなぐ部品（演出の中身は lab-sword45.js）。相手の3ターンの間、剣を卓に残す。12-12 MOMO
// 差しこみ口の表で hold:true の行が使う形：{ load, prepare, hold(host, opts) }。
// 盤面は host の窓口（fx3dSnapshot・fx3dView・fx3dRoot・fx3dCard・fx3dBack）で知る。盤の見た目はクラスと <style> だけで変えて、ほかの演出の戻し方とぶつけない
import { THREE, environment, bloomPipeline } from './lab-3d.js';
import { release } from './lab-stage.js';
import * as momo from './lab-momo.js?v=20261205230933';
import { activation, LEAD } from './lab-activate.js?v=20261207010000';
import * as opart from './lab-sword45.js?v=20261213020000';
import * as dpart from './lab-sword45m2.js?v=20270212000000';
const PART = () => (globalThis.__fxmatApi ? dpart : opart);   // 電子盤の卓がある時は点々版、無ければ今までの演出
import { geometry, dummyView, compileBit } from './lab-battle45.js?v=20261218010000';
import { watchSkip } from './lab-skip.js';

const P = 900, CODE = '4354';
const tex = c => { const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; };
const MODE_END = { activate: 6200, turn1: 2500, turn2: 2500, turn3: 3700, fade: 2900, break: 3500 };
const FADE_HOLD = 1700; // 「うすくなる」の一番うすい所（ほかの演出が終わるまで、ここで待つ）
const STILL_GAP = 41;   // 浮いているだけの間は1秒に約24回だけ描く（炎はゆらぐ。iPhone を熱くしない）

export const load = () => PART().load?.();

/** 使っていない描く面は小さくする（iPhone は画面の大きさの面を持ったままだと、端末に消されやすい）。次に使う時は大きさを決め直すので、そのまま使える */
const park = s => { for (const x of s) { x.r.setSize(1, 1, false); x.post.size(1, 1); } };
let core = null, current = null; // 描く面は1組を使い回すので、残す演出も1つだけ
function surfaces() {
  if (core && !core.low.r.getContext().isContextLost() && !core.high.r.getContext().isContextLost()) return core; // 端末に消された面は作り直す
  if (core) for (const s of [core.low, core.high]) { s.r.dispose(); s.r.domElement.remove(); }
  const make = () => { const r = new THREE.WebGLRenderer({ alpha: true, antialias: false }); r.setClearColor(0x000000, 0); r.debug.checkShaderErrors = false; return { r, post: bloomPipeline(r) }; };
  const low = make(), high = make();
  return core = { low, high, env: environment(high.r) };
}

/** 剣の場面を1組作る。view：盤面の写し。slot：札の置き場の四角（画面の上） */
function build(view, host, caster) {
  const { low, high, env } = surfaces(), W = innerWidth, H = innerHeight, G = geometry(view);
  const rowY = p => { const r = view.zones[`${p}:st:2`] || view.zones[`${p}:mz:2`]; return r ? r.top : 0; };
  const mineSeat = rowY(0) >= rowY(1) ? 0 : 1, seat = caster ?? mineSeat;
  const partHost = {
    fx3dBoard: () => ({ board: G.board, hand0: view.hand0, hand1: view.hand1 }),
    fx3dCard: () => (host ? host.fx3dCard(CODE) : momo.faceCanvas('カード', '#1d9e74', 200)),
    fx3dBack: () => (host ? host.fx3dBack() : momo.backCanvas()),
    fx3dPicked: () => CODE,
  };
  momo.begin({ host: partHost });
  return { W, H, G, partHost, seat, low, high, env, mineSeat };
}

function makeScene(view, host, zone) {
  const at0 = Number(String(zone).split(':')[0]), b = build(view, host, at0 === 0 || at0 === 1 ? at0 : undefined), { W, H, G, partHost, low, high } = b;
  const flatAt = r => momo.at3d(G.flat(r));
  const slot = G.flat(view.zones[zone] || view.zones[`${b.seat}:st:2`]), s = momo.at3d(slot), w = Math.min(s.w, s.h) || s.w;
  const hand = momo.at3d((b.seat === b.mineSeat ? view.hand0 : view.hand1) || slot), g = flatAt(view.piles[`${b.seat}:gy`]) || s;
  const cast = { face: partHost.fx3dCard(), placed: true, from: { x: hand.x, y: hand.y, w: s.w }, to: { x: s.x, y: s.y, w: w * .86 }, gy: { x: g.x, y: g.y, w: w * .7 } };
  const camera = new THREE.PerspectiveCamera(35, 1, .1, 400);
  camera.fov = 2 * Math.atan(H / 2 / P) * 180 / Math.PI; camera.aspect = W / H;
  const scene = new THREE.Scene();
  const fx = PART().build({ renderer: high.r, scene, camera, host: partHost, tex, stand: true, wide: true, chain: true, redraw: () => {}, cast, board: G.board });
  for (const o of fx.low || []) { const dot = o.layers.isEnabled(3); o.layers.set(1); if (dot) o.layers.enable(3); }   // 立体の下の面にも描き、点の地図（層3）にも描く   // 点々の層は、下の面に描かず層3のまま
  const world = new THREE.Group();
  for (const o of [...scene.children]) if (!o.isLight) world.add(o);
  scene.add(world);

  const ratio = Math.min(1.25, devicePixelRatio || 1);
  for (const x of [low, high]) { x.r.setPixelRatio(ratio); x.r.setSize(W, H, false); const d = x.r.getDrawingBufferSize(new THREE.Vector2()); x.post.size(d.x, d.y); }
  if (!high.post.target.depthBuffer) { high.post.target.depthBuffer = true; high.post.target.dispose(); }
  camera.updateProjectionMatrix();
  fx.layout(W, H, high.r.getDrawingBufferSize(new THREE.Vector2()));

  /* 置き場の枠（盤の地を透かす間の、立体の枠。下の面） */
  const frameMat = new THREE.MeshBasicMaterial({ color: 0x5c8c78, transparent: true, opacity: .9, depthWrite: false, depthTest: false });
  for (const [key, r] of [...Object.entries(view.zones), ...Object.entries(view.piles)]) {
    if (key.includes(':fz:')) continue;
    const a = flatAt(r), T = .03; if (!a) continue;
    for (const [fw, fh, x, y] of [[a.w, T, 0, a.h / 2], [a.w, T, 0, -a.h / 2], [T, a.h, a.w / 2, 0], [T, a.h, -a.w / 2, 0]]) {
      const m = new THREE.Mesh(new THREE.BoxGeometry(fw, fh, .05), frameMat); m.position.set(a.x + x, a.y + y, .03); m.renderOrder = -2; m.layers.set(1); world.add(m);
    }
  }
  const act = activation(world, { from: cast.from, to: cast.to, face: tex(cast.face), back: tex(partHost.fx3dBack()), set: false, flat: false });

  /* カメラ：今の盤面の傾き・場所に合わせる（対戦の卓はふだん26度・演出の間45度） */
  const aim = v => {
    const g = geometry(v);
    world.rotation.x = -g.deg; camera.zoom = g.k;
    camera.setViewOffset(W, H, -(view.cx - W / 2) * (1 - g.k) - (v.cx - view.cx), -((view.cy - H / 2) * (1 - g.k) + g.up) - (v.cy - view.cy), W, H);
    camera.updateProjectionMatrix();
  };
  aim(view);
  /** 剣が上の帯（LP の枠）にかからない大きさ（1＝見本のまま）。bars＝帯の四角。柄の上の端が、重なる帯の下端より下になる割合を探す */
  const fit = bars => {
    if (!bars.length) return 1;
    world.updateMatrixWorld(true); camera.updateMatrixWorld(true);
    const { base, top } = fx.tops(), at = (t, k) => { const p = world.localToWorld(new THREE.Vector3().lerpVectors(base, t, k)).project(camera); return { x: (p.x + 1) / 2 * W, y: (1 - p.y) / 2 * H }; };
    const xs = top.map(t => at(t, 1).x), l = Math.min(...xs) - 30, r = Math.max(...xs) + 30;
    const limit = Math.max(0, ...bars.filter(b => b.right > l && b.left < r).map(b => b.bottom)) + 8;
    let s = 1;
    for (const t of top) {
      if (at(t, s).y >= limit) continue;
      let lo = 0, hi = s; for (let i = 0; i < 9; i++) { const m = (lo + hi) / 2; if (at(t, m).y >= limit) lo = m; else hi = m; }
      s = lo;
    }
    return Math.max(.5, s);
  };

    const fmPage = k => { const c = [244, 245, 247].map((v, i) => Math.round(v + ([8, 12, 22][i] - v) * Math.max(0, Math.min(1, k)))).join(','); const bg = k > .004 ? 'rgb(' + c + ')' : ''; document.documentElement.style.background = document.body.style.background = bg; const dr = host?.fx3dRoot?.()?.querySelector?.('.droot'); if (dr) dr.style.setProperty('background', bg, bg ? 'important' : ''); };   // 電子盤の外の画面も、演出の間は暗くする（演出の上の黒い球などが、白い地に浮かないように）
    const fmReset = () => { fmPage(0); const pm = globalThis.__fxmatApi; if (!pm) return; try { pm.setDis(0); pm.setFx(null, 0); } catch { /* 無くてもよい */ } globalThis.__fxAmt = 0; globalThis.__fxLift = 0; };
    const fmLower = () => { const r = host?.fx3dRoot?.(); if (!r || r.getElementById?.('fxmat-lower')) return; const s = r.ownerDocument.createElement('style'); s.id = 'fxmat-lower'; s.textContent = '.droot canvas.hand3d, #tray, #handHold, #dock, #ovBar { transition: transform .5s ease, opacity .4s ease; } .droot.fx-busy canvas.hand3d, .droot.fx-busy #tray, .droot.fx-busy #handHold, .droot.fx-busy #dock, .droot.fx-busy #ovBar { transform: translateY(46vh) !important; opacity: 0 !important; pointer-events: none !important; }'; r.appendChild(s); };   // 演出の間は、手札とボタンを下へ下げる（演出にかぶらないように）
    let rt = null, buf = null, cam = null, lut = null;
    const blend = amt => {   // 緑の空と霧（層3）を真上から撮って、電子盤の点の光にする（発動の間だけ呼ぶ）
      const pm = globalThis.__fxmatApi; if (!pm) return; fmLower();
      { const dg = globalThis.__fxDig, i0 = pm.info?.(), br0 = host?.fx3dRoot?.()?.getElementById?.('board'); if (dg) { if (i0 && i0.cols && br0) dg.value.x = Math.max(5, br0.offsetWidth / i0.cols * 1.5 * low.r.getPixelRatio()); dg.value.y = 1; dg.value.z = performance.now() / 1000; dg.value.w = camera.position.length() || 900; } }   // 電子の質感の点の大きさ（卓の点の1.5倍）
      const inf = pm.info?.(); if (!inf || !inf.cols || amt < .003) { pm.setFx(null, 0); fmPage(0); return; }
      if (!rt || rt.width !== inf.cols || rt.height !== inf.rows) { rt?.dispose(); rt = new THREE.WebGLRenderTarget(inf.cols, inf.rows, { minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, depthBuffer: false }); buf = new Uint8Array(inf.cols * inf.rows * 4); cam ||= new THREE.OrthographicCamera(-1, 1, 1, -1, -50, 50); cam.layers.set(3); }
      const bw = momo.at3d(G.board), brd = host?.fx3dRoot?.()?.getElementById?.('board'), sc = (brd?.offsetWidth || G.board.width) / bw.w, hw = inf.W / 2 / sc, hh = inf.H / 2 / sc;
      cam.left = -hw; cam.right = hw; cam.top = hh; cam.bottom = -hh; cam.position.set(bw.x, bw.y + inf.oy / sc, 10); cam.updateProjectionMatrix(); cam.updateMatrixWorld();
      const R = high.r, rot = world.rotation.x, env0 = scene.environment, ac = R.autoClear, tm = R.toneMapping;
      world.rotation.x = 0; world.updateMatrixWorld(true); scene.environment = null; R.toneMapping = THREE.NoToneMapping;
      const dg2 = globalThis.__fxDig; if (dg2) dg2.value.y = 0;
      R.setRenderTarget(rt); R.setClearColor(0x000000, 1); R.autoClear = true; R.clear(); R.render(scene, cam);
      if (dg2) dg2.value.y = 1;
      R.readRenderTargetPixels(rt, 0, 0, inf.cols, inf.rows, buf);
      const lift = globalThis.__fxLift; if (lift) { if (!lut || lut.k !== lift) { lut = new Uint8Array(256); lut.k = lift; for (let i = 0; i < 256; i++) lut[i] = Math.round(255 * Math.pow(i / 255, lift)); } for (let i = 0; i < buf.length; i += 4) { buf[i] = lut[buf[i]]; buf[i + 1] = lut[buf[i + 1]]; buf[i + 2] = lut[buf[i + 2]]; } }
      R.setRenderTarget(null); R.setClearColor(0x000000, 0); R.autoClear = ac; R.toneMapping = tm; scene.environment = env0; world.rotation.x = rot; world.updateMatrixWorld(true);
      pm.setFx(buf, amt * .85); fmPage(amt * .9);
    };
    const reset = () => { fmPage(0); try { const pm = globalThis.__fxmatApi; pm?.setFx(null, 0); pm?.setDis?.(0); } catch { /* 無くてもよい */ } globalThis.__fxAmt = 0; globalThis.__fxLift = 0; };
  return {
    scene, camera, fx, act, fit, blend, reset,
    size: `${W}x${H}:${Math.round(view.w)}x${Math.round(view.h)}`,
    aim,
    render(withLow) {
      if (withLow) { scene.environment = null; camera.layers.set(1); low.post.render(scene, camera); }
      scene.environment = b.env; camera.layers.set(0); high.post.render(scene, camera);
    },
    dispose() { reset(); release({ part: fx, scene }); for (const x of [low, high]) { x.r.setRenderTarget(null); x.r.clear(); } },
  };
}

/** 画面の上の帯（名前・LP の枠）の四角。演出の間は透明になっていても場所は測れる */
const barRects = root => [...root.querySelectorAll('.pstrip')].map(e => e.getBoundingClientRect()).filter(r => r.height && r.bottom < innerHeight / 2);

/** 発動の前の準備：仮の盤面でシェーダーを少しずつ裏で用意してから、1回描く（画面は止まらない・12-13） */
export async function prepare() {
  const s = makeScene(dummyView(), null, '0:st:2'), { low, high, env } = surfaces(), tick = () => new Promise(ok => setTimeout(ok, 30));
  const at = t => () => s.fx.draw(t), mode = (m, t) => () => { s.fx.mode(m); s.fx.draw(t); };
  const steps = [...[300, 1800, 3000, 4500, 6200].map(at), mode('break', 1000), mode('turn3', 1000), () => { s.fx.mode('activate'); s.fx.draw(3000); s.act.draw(300); }];
  await tick(); // 場を作る重さと分ける
  await compileBit(s.scene, s.camera, [[low.r, low.post.target, 1, null], [high.r, high.post.target, 0, env]], steps);
  s.render(true); await tick();
  s.dispose();
  if (!current) park([low, high]);
}

/**
 * 卓に剣を出して残す。opts：activate（発動の通し再生から始める）・zone（札の置き場）・turns（もう消えた本数）・uid（札の番号）
 * 返り値：done（発動の再生が終わると解ける）・turns(n)・busy(b)＝ほかのカードの演出の間はうすく・end(why)＝'expire'|'break'|'gone'・close()
 */
export function hold(host, { activate = false, zone = '0:st:2', turns = 0, uid = null, skipLead = false } = {}) {
  const root = host.fx3dRoot(), board = () => root.querySelector('#board');
  if (!board()) throw new Error('盤面が無い');
  current?.(); // 前の剣が消える途中でも片づけてから（同じ面に2つ描かない）
  const view0 = host.fx3dView();
  let scene = makeScene(view0, host, zone);
  const { low, high } = surfaces(), lowEl = low.r.domElement, highEl = high.r.domElement;
  const doc = board().ownerDocument;
  const bg = (() => { const c = getComputedStyle(board()); return { image: c.backgroundImage, color: c.backgroundColor, radius: c.borderRadius }; })(); // 透かす前に、地の色を覚える
  const mat = doc.createElement('div'), style = doc.createElement('style');
  for (const [c, z] of [[lowEl, 0], [highEl, 3]]) c.style.cssText = `position:fixed;left:0;top:0;width:100%;height:100%;pointer-events:none;z-index:${z}`;

  let blended = false, alive = true, faint = false, mode = turns ? `turn${Math.min(2, turns)}` : 'activate', lost = Math.min(2, turns);
  let t0 = null, offset = activate ? (skipLead ? LEAD : 0) : LEAD + MODE_END[mode], last = 0, frame = 0, fadeFrom = null, fadeOut = null, ending = null, raf = 0, resolveDone;
  const done = new Promise(ok => { resolveDone = ok; });
  if (!activate) resolveDone();

  /* 盤の見た目：置き場所（クラス）と <style> だけ */
  const lift = () => {
    for (const e of root.querySelectorAll('.droot > header.top, #side0, #side1, #hand0, #hand1, #dock, #tray, #chain, #handHold')) {
      if (e.classList.contains('fx3h-up')) continue;
      e.classList.add('fx3h-up');
      if (getComputedStyle(e).position === 'static') e.classList.add('fx3h-rel');
      e.classList.add(/^(tray|hand0|handHold|dock|chain)$/.test(e.id) ? 'fx3h-z30' : 'fx3h-z5');
    }
  };
  let css = '';
  const paint = (light, hideReal, bare) => {
    const next = '.fx3h-rel{position:relative}.fx3h-z5{z-index:5}.fx3h-z30{z-index:30}'
      + (bare ? '#board{background:transparent!important;border-color:transparent!important;box-shadow:none!important}#board [data-zone],#board [data-pile]{background:transparent!important;border-color:transparent!important;box-shadow:none!important}' : '')
      + '#board{position:relative;z-index:1' + (Math.abs(light - 1) < .004 ? '' : `;filter:brightness(${light.toFixed(3)})`) + '}'
      + (hideReal && uid != null ? `#board [data-uid="${uid}"]{visibility:hidden!important}` : '');
    if (next !== css) style.textContent = css = next;
  };
  const place = () => { // 卓が描き直しても、面を置き直す
    const b = board(); if (!b) return false;
    if (!style.isConnected) (root.appendChild ? root : b.parentNode).appendChild(style);
    if (!mat.isConnected || !lowEl.isConnected || !highEl.isConnected) { b.parentNode.insertBefore(mat, b); b.parentNode.insertBefore(lowEl, b); b.parentNode.insertBefore(highEl, b); }
    return true;
  };
  const show = on => { for (const e of [mat, lowEl, highEl]) e.style.display = on ? '' : 'none'; if (!on) { style.textContent = css = ''; } };

  const close = () => {
    if (!alive) return; alive = false; cancelAnimationFrame(raf); if (current === close) current = null;
    for (const e of [mat, lowEl, highEl, style]) e.remove();
    for (const e of root.querySelectorAll('.fx3h-up')) e.classList.remove('fx3h-up', 'fx3h-rel', 'fx3h-z5', 'fx3h-z30');
    scene.dispose(); park([low, high]); resolveDone();
  };

  const tick = now => {
    if (!alive) return;
    raf = requestAnimationFrame(tick);
    try {
      if (t0 === null) t0 = now;
      const el = offset + (now - t0), activating = activate && !ending && el < LEAD + MODE_END.activate && mode === 'activate';
      if (activate && !activating) resolveDone();
      const moving = activating || ending || fadeFrom !== null || fadeOut !== null;
      if (!moving && now - last < STILL_GAP) return;
      last = now; frame++;
      const b = board();
      if (!b || !b.getClientRects().length) { show(false); return; } // 対戦の画面を離れた
      show(true); if (!place()) return; lift();
      let view = host.fx3dView();
      const size = `${innerWidth}x${innerHeight}:${Math.round(view.w)}x${Math.round(view.h)}`;
      if (size !== scene.size) { scene.dispose(); scene = makeScene(view, host, zone); } // 画面の大きさが変わった
      scene.aim(view);

      let t = el - LEAD, m = mode;
      if (ending) { m = ending.mode; t = now - ending.at; if (t >= MODE_END[m]) { close(); return; } }
      else if (fadeFrom !== null) { m = 'fade'; t = Math.min(FADE_HOLD, now - fadeFrom); }
      else if (fadeOut !== null) { m = 'fade'; t = FADE_HOLD + (now - fadeOut); if (t >= MODE_END.fade) { fadeOut = null; m = mode; t = MODE_END[mode]; offset = LEAD + t; t0 = now; } }
      scene.fx.mode(m); scene.fx.lost = lost; // 消えた本数は戻さない
      const realCard = uid != null && !!b.querySelector(`[data-uid="${uid}"]`);
      scene.fx.noCard = !ending && !activating && realCard;
      // 剣が卓に残る間は LP の枠を出すので、かからない大きさにする。発動の最後の1秒で、すっと合わせる（その間は枠が消えている）
      const settle = activating ? Math.min(1, Math.max(0, (t - (MODE_END.activate - 1000)) / 1000)) : 1;
      scene.fx.shrink = 1 + (scene.fit(barRects(root)) - 1) * settle * settle * (3 - 2 * settle);
      scene.fx.draw(Math.max(0, t));
      scene.act.draw(activating ? el : LEAD + MODE_END.activate);
      const light = scene.fx.light(Math.max(0, t)), bare = !faint;
      paint(faint ? 1 : light, activating, bare);
      mat.style.cssText = `position:fixed;left:${view.cx - view.w / 2}px;top:${view.cy - view.h / 2}px;width:${view.w}px;height:${view.h}px;z-index:0;pointer-events:none;border-radius:${bg.radius};background-image:${bg.image.replace(/"/g, "'")};background-color:${bg.color};transform:${(() => { const x = getComputedStyle(b).transform; return x === 'none' ? 'none' : x; })()};filter:${Math.abs(light - 1) < .004 ? 'none' : `brightness(${light.toFixed(3)})`}`;
      mat.style.display = bare ? '' : 'none'; lowEl.style.display = bare ? '' : 'none';
      if (activating) scene.blend(Math.min(1, globalThis.__fxAmt || 0)); else if (blended) { scene.reset(); }
      blended = activating;
      scene.render(bare && (moving || frame % 2 === 0));
    } catch (e) {
      console.warn('[演出の差しこみ口] 光の護封剣：途中で描けない→片づける', e && e.message || e);
      close();
    }
  };
  place(); lift();
  tick(performance.now());
  if (!alive) throw new Error('始められない');
  current = close;
  // 発動の通し再生は、ダブルタップで剣が卓に並んだ所まで飛ばす（剣はそのまま残る）
  if (activate) done.then(watchSkip(() => { if (!alive || ending) return; offset = LEAD + MODE_END.activate; t0 = null; last = 0; }));

  return {
    done, close,
    get alive() { return alive; },
    turns(n) { // 相手のターンが過ぎた：右→左の順に1本ずつ消える
      const k = Math.min(2, n), passed = k > lost; lost = k; mode = k ? `turn${k}` : 'activate';
      offset = LEAD + (passed ? 0 : MODE_END[mode]); t0 = null; fadeFrom = fadeOut = null; activate = false; resolveDone(); // ひとつ戻した時は、消える場面を流さずに合わせる
    },
    busy(on) { // ほかのカードの効果が出る間はうすくする
      if (ending || on === faint) return; faint = on;
      if (on) { fadeFrom = performance.now(); fadeOut = null; } else { fadeOut = performance.now(); fadeFrom = null; }
    },
    end(why) {
      if (ending || !alive) return;
      if (why === 'expire') ending = { mode: 'turn3', at: performance.now() };
      else if (why === 'break') ending = { mode: 'break', at: performance.now() };
      else { close(); return; }
      faint = false; fadeFrom = fadeOut = null; activate = false; resolveDone();
    },
  };
}
