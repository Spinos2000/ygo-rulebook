// CPU対戦の卓で出す「魔法・罠の発動 → 置いた所で光と霧が流れ続ける（相手が考え中）→ 効果の演出へ渡す」。12-13 MOMO（先輩のOK「対戦にもつなぐ」）
// 絵は見本（lab-scenes.html）と同じ lab-cast.js。伏せた罠も同じ流れ・長さで、色だけ赤紫（12-14 先輩）。待っている間は自分も相手も卓をさわり、卓は何度も描き直されるので、
// 盤の見た目は自分の <style> と data-fxw の印だけで変える（style の覚え戻しはしない。選ぶマスの光はそのまま見える）。
// 使うのは対戦の差しこみ口（fx-plugin.js）だけ。盤面は渡された view（boardWindow の view()）と root で知る。長さはこちらで足さない
import { THREE, environment, bloomPipeline } from './lab-3d.js';
import * as cast from './lab-cast.js?v=20270304000000';
import { LEAD } from './lab-activate.js?v=20261207010000';
import { watchSkip } from './lab-skip.js';

export { LEAD };
const GAP = 31;                 // 置いた後は1秒に約30回だけ描く（選んでいる間も端末を熱くしない）

/** 使っていない描く面は小さくする（iPhone は画面の大きさの面を持ったままだと、端末に消されやすい）。次に使う時は大きさを決め直すので、そのまま使える */
const park = s => { for (const x of s) { x.r.setSize(1, 1, false); x.post.size(1, 1); } };
let own = null, owner = null;
function surfaces() {
  if (own && !own.low.r.getContext().isContextLost() && !own.high.r.getContext().isContextLost()) return own; // 端末に消された面は作り直す
  if (own) for (const s of [own.low, own.high]) { s.r.dispose(); s.r.domElement.remove(); }
  const make = () => { const r = new THREE.WebGLRenderer({ alpha: true, antialias: false }); r.setClearColor(0x000000, 0); r.debug.checkShaderErrors = false; return { r, post: bloomPipeline(r) }; };
  const low = make(), high = make();
  return own = { low, high, env: environment(high.r) };
}
const chainOpt = () => ({ surfaces: surfaces(), fit: .91, frames: false }); // 置き場の枠は本物の卓のまま

/** 発動の前に、描く部品（シェーダー）を裏で作っておく */
export async function prepare() {
  for (const k of [{ trap: false }, { trap: true }, { dark: true }]) { // 魔法の色・罠の色・闇の色（早すぎた埋葬）
    const api = cast.build({ host: null, chain: chainOpt(), ...k });
    try { await api.compile(() => !!owner); if (!owner) api.draw(0); }
    finally { api.dispose(); }
  }
  if (!owner && own) park([own.low, own.high]);
}

/**
 * 発動の演出を始める。o：{ uid, me, code, kind（'trap'＝伏せた罠）, zone（置くマス）, from（手札の札の四角）, fromSet（伏せ札から）, speed, view（() => 盤面の写し）, card・cardFull・back（札の絵） }
 * 返り値：{ landed（置き終わったら・片づけたら解ける）, wait(on)（「相手が考え中…」を出す）, ask()（こちらが選ぶ番：指を受け止めるのをやめる）, end()（盤の見た目を戻して、光と霧を消していく）, alive }
 */
export function start(root, o) {
  owner?.end();
  const trap = o.kind === 'trap', darkTone = !trap && String(o.code) === '4966', LANDED = cast.LAND + 450; // ここで置き終わり（見本で「相手が考え中…」が出る所と同じ）
  const doc = root.ownerDocument, env = doc.defaultView, $ = q => root.querySelector(q);
  const { low, high } = surfaces(), layers = [low.r.domElement, high.r.domElement];
  const style = doc.createElement('style'), mat = doc.createElement('div'), label = doc.createElement('div');
  const hidden = new Set([o.uid]); // 発動した本物の札は、始めから隠す（置き場に一瞬出ないように）
  const paintStyle = () => {
    style.textContent = '#board{background:transparent!important}[data-fxw~="rel"]{position:relative}[data-fxw~="z1"]{z-index:1}[data-fxw~="z5"]{z-index:5}'
      + (hidden.size ? [...hidden].map(u => `#board [data-uid="${u}"],#hand0 [data-uid="${u}"],#hand1 [data-uid="${u}"]`).join(',') + '{visibility:hidden!important}' : '')
      + '@keyframes fxwthink{from{opacity:.6}to{opacity:1}}';
  };
  (root.appendChild ? root : doc.body).appendChild(style); paintStyle();
  const marked = new Map(); // 要素 → 付けた印
  const mark = (e, z) => {
    if (!e) return;
    if (!marked.has(e)) {
      const cs = env.getComputedStyle(e);
      if (z !== 'z1' && Number(cs.zIndex) >= 4) return; // もう手前にある物の重なりの順は変えない（聞く窓より手前に出さない）
      marked.set(e, cs.position === 'static' ? 'rel ' + z : z);
    }
    e.dataset.fxw = marked.get(e);
  };
  let looked = false;
  const look = (light, sx, sy) => {
    const f = Math.abs(light - 1) < .004 ? '' : `brightness(${light})`, m = sx || sy ? `${sx}px ${sy}px` : '';
    if (!f && !m && !looked) return;
    looked = !!(f || m);
    for (const e of [$('#board'), mat]) { if (!e) continue; e.style.filter = f; e.style.translate = m; }
  };
  /* 盤の下の板（盤の地の色と模様）。盤が傾いたり動いたりしても、毎コマ重ね直す */
  const follow = v => {
    const b = $('#board'), t = env.getComputedStyle(b).transform;
    const want = [v.cx - v.w / 2, v.cy - v.h / 2, v.w, v.h, t].join();
    if (mat.dataset.at === want) return;
    mat.dataset.at = want;
    Object.assign(mat.style, { left: `${v.cx - v.w / 2}px`, top: `${v.cy - v.h / 2}px`, width: `${v.w}px`, height: `${v.h}px`, transform: t === 'none' ? '' : t });
    const q = mat.getBoundingClientRect(), r = b.getBoundingClientRect(); // 親が変形していると fixed の場所がずれるので合わせ直す
    if (Math.abs(q.left - r.left) > 1 || Math.abs(q.top - r.top) > 1) { mat.style.left = (parseFloat(mat.style.left) + r.left - q.left) + 'px'; mat.style.top = (parseFloat(mat.style.top) + r.top - q.top) + 'px'; }
  };
  const mount = () => {
    const b = $('#board');
    if (!mat.isConnected) {
      style.disabled = true;
      const cs = env.getComputedStyle(b);
      mat.style.cssText = `position:fixed;z-index:0;pointer-events:none;border-radius:${cs.borderRadius}`;
      mat.style.backgroundImage = cs.backgroundImage; mat.style.backgroundColor = cs.backgroundColor;
      style.disabled = false;
      b.parentNode.insertBefore(mat, b); delete mat.dataset.at;
    }
    for (const [c, z] of [[low.r.domElement, 0], [high.r.domElement, 3]]) {
      if (c.parentNode === b.parentNode && c.dataset.fxwOn) continue;
      c.style.cssText = `position:fixed;left:0;top:0;width:100%;height:100%;pointer-events:none;z-index:${z};opacity:1`;
      c.dataset.fxwOn = '1'; b.parentNode.insertBefore(c, b);
    }
    mark(b, 'z1');
    for (const e of root.querySelectorAll('header, .top, #side0, #side1, #hand1, #tray, #hand0, #handHold, #dock, #chain')) mark(e, 'z5'); // 流れる光と霧（3）より手前
    follow(o.view());
  };

  const snap = Object.freeze({ me: !!o.me, uid: o.uid, selfAt: o.zone, self: Object.freeze({ uid: o.uid, code: o.code }), from: o.from || null, fromSet: !!o.fromSet });
  const host = {
    fx3dSnapshot: () => snap, fx3dCard: () => o.card(), fx3dCardFull: () => o.cardFull(), fx3dBack: () => o.back(),
    fx3dView: () => o.view(), fx3dMount: () => mount(), fx3dLook: look,
    fx3dHide: u => { if (!hidden.has(u)) { hidden.add(u); paintStyle(); } },
  };

  let api = null, size = '', raf = 0, t0 = null, tLand = 0, last = 0, skipped = false, done = false, waiting = false, landedOk = null, unwatch = null, asked = false, pickOff = null;
  const landed = new Promise(ok => { landedOk = ok; });
  const sizeOf = v => [env.innerWidth, env.innerHeight, Math.round(v.w), Math.round(v.h)].join();
  const build = () => { api?.dispose(); api = cast.build({ host, chain: chainOpt(), trap, dark: darkTone }); size = sizeOf(o.view()); };

  label.textContent = '相手が考え中…';
  label.style.cssText = 'position:fixed;z-index:33;transform:translate(-50%,0);padding:8px 18px;border-radius:14px;background:#000c;color:#fff;font-size:15px;font-weight:800;white-space:nowrap;pointer-events:none;animation:fxwthink 1s ease-in-out infinite alternate;display:none';
  const paintLabel = () => {
    const band = root && root.querySelector && root.querySelector('#thinkSay'); // 残り表41番：対戦では上の帯に同じ「考え中…」が出るので、こちらは出さない
    const show = waiting && tLand > 0 && !done && !(band && !band.hidden && /考え中/.test(band.textContent || ''));
    if (!show) { label.style.display = 'none'; return; }
    const v = o.view(), r = v.zones[o.zone] || { left: v.cx, width: 0, bottom: v.cy };
    label.style.left = `${Math.max(90, Math.min(env.innerWidth - 90, r.left + r.width / 2))}px`;
    label.style.top = `${Math.min(env.innerHeight - 48, r.bottom + 10)}px`;
    label.style.display = '';
    if (!label.isConnected) (root.appendChild ? root : doc.body).appendChild(label);
  };

  const end = () => {
    if (done) return;
    const keepStage = stageAt && stageK > .02 && pmApi();
    if (keepStage) { globalThis.__fxCastBuf = lastBuf; globalThis.__fxCastAmt = .85 * stageK; globalThis.__fxCastPage = 1 - (1 - stageK) * (1 - stageK); stageOff = 0; tail = env.requestAnimationFrame(stageTail); } else if (stageAt) stageDone();
    done = true; pickOff?.(); pickOff = null; env.cancelAnimationFrame(raf); unwatch?.(); unwatch = null;
    try { api?.bare(); } catch { /* 消せなくても片づけは続ける */ } // 薄れていくのは光と霧だけ（札は本物か、次の効果の演出が描く）
    label.remove();
    // 盤の見た目を先に戻し、光と霧は一番手前に重ねたまま消す（この後に始まる効果の演出と重ねる）
    style.remove(); mat.remove();
    for (const e of marked.keys()) delete e.dataset.fxw;
    look(1, 0, 0);
    const b = $('#board'), my = handle;
    for (const c of layers) {
      delete c.dataset.fxwOn;
      if (b && c.isConnected) b.parentNode.insertBefore(c, b);
      c.style.zIndex = '3'; c.style.translate = ''; c.style.transition = 'opacity .6s ease';
    }
    env.requestAnimationFrame(() => { if (owner === my) for (const c of layers) c.style.opacity = '0'; });
    env.setTimeout(() => {
      if (owner !== my) return; // 次の発動がもう同じ描く面を使っている
      owner = null; api?.dispose(); api = null;
      for (const c of layers) c.remove();
      park([low, high]);
    }, 700);
    landedOk();
  };

  const tick = now => {
    if (done) return;
    raf = env.requestAnimationFrame(tick);
    try {
      const b = $('#board');
      if (!b || !b.isConnected) return end();
      if (t0 === null) t0 = now;
      let t = tLand ? LANDED + (now - tLand) : (now - t0) * (o.speed || 1);
      if (skipped && !tLand) t = LANDED;
      if (!tLand && t >= LANDED) { tLand = now; unwatch?.(); unwatch = asked ? null : watchSkip(() => { globalThis.__fxSkipCarry = performance.now(); }); landedOk(); paintLabel(); } // 置き終わった後も聞き続ける：効果の演出が始まるまでの間（相手が考え中・読み込み）に2回押したら、効果の演出が始まった所で飛ばす（__fxSkipCarry を lab-stage が受け取る）
      else if (tLand && now - last < GAP) return;
      last = now;
      if (!mat.isConnected && api) mount(); // 卓が作り直された時は、差しこみ直す
      const v = o.view();
      if (sizeOf(v) !== size) build(); // 画面や卓の大きさが変わった
      if (mat.isConnected) follow(v);
      api.aim(v); api.draw(t); stageStep();
      if (!o.me || asked) high.r.domElement.style.zIndex = '3'; // 相手の発動・こちらが選ぶ番：窓や手札より手前に出さない
      if (api.end === 0) return end(); // 途中で描けなくなった
      if (tLand) paintLabel();
    } catch (e) { console.warn('[演出] 発動の演出を切り上げ', e && e.message || e); end(); }
  };

  /* ---- 選ぶ間の舞台（12-21 先輩）：卓全体が札の色の霧・光に包まれる。電子盤の点に光と霧の真上の姿を渡し、画面の地も暗くする。
   * 選び終わって効果の演出（lab-battle45mid.js）へ移る時は、最後の姿を globalThis.__fxCastBuf に渡し、効果の演出がそれと自分の姿を混ぜながら引き継ぐ（一度消えて、また出る、にしない） ---- */
  let stageAt = 0, stageOff = 0, stageK = 0, lastBuf = null, tail = 0;
  const pmApi = () => globalThis.__fxmatApi || null;
  const dark = k => { const c = [244, 245, 247].map((v, i) => Math.round(v + ([8, 12, 22][i] - v) * Math.max(0, Math.min(1, k)))).join(','), bg = k > .004 ? 'rgb(' + c + ')' : ''; doc.documentElement.style.background = doc.body.style.background = bg; const dr = root.querySelector?.('.droot'); if (dr) dr.style.setProperty('background', bg, bg ? 'important' : ''); };
  const bodyOn = () => performance.now() - (globalThis.__fxBodyTs || 0) < 160;   // 効果の演出が点の面を引き継いだ
  const stageStep = () => {
    const pm = pmApi(); if (!pm || !stageAt) return false;
    const now = performance.now(), inn = Math.min(1, (now - stageAt) / 600), k = (inn * inn * (3 - 2 * inn)) * (stageOff ? Math.max(0, 1 - (now - stageOff) / 700) : 1);
    if (bodyOn()) return false;   // 引き継がれた後は、こちらは何も書かない
    stageK = k; dark(1 - (1 - k) * (1 - k));
    if (api && !done) { const b = api.feed(pm.info()); if (b) { lastBuf = lastBuf && lastBuf.length === b.length ? lastBuf : new Uint8Array(b.length); lastBuf.set(b); } }
    if (lastBuf) pm.setFx(lastBuf, .85 * k); else pm.setFx(null, 0);
    return true;
  };
  const stageDone = () => { stageAt = stageOff = stageK = 0; lastBuf = null; dark(0); try { pmApi()?.setFx(null, 0); } catch { /* 無くてもよい */ } };
  /** 選び終わった後も、効果の演出が点の面を引き継ぐまで（最大9秒。待っている間は暗さを保つ）最後の姿を保つ。引き継がれなければ薄れて戻す */
  const stageTail = () => {
    if (!stageAt) return;
    if (bodyOn()) { stageAt = 0; return; }   // 引き継ぎ済み：地の色・点は効果の演出が持つ
    const now = performance.now(); stageOff ||= now + 9000;
    const left = (stageOff - now) / 700;
    if (now > stageOff) { globalThis.__fxCastBuf = null; stageDone(); return; }
    const pm = pmApi(), k = Math.min(1, Math.max(0, left));
    if (pm && lastBuf) { globalThis.__fxCastBuf = lastBuf; globalThis.__fxCastAmt = .85 * stageK; globalThis.__fxCastPage = 1 - (1 - stageK) * (1 - stageK); pm.setFx(lastBuf, .85 * stageK * k); dark((1 - (1 - stageK) * (1 - stageK)) * k); }
    tail = env.requestAnimationFrame(stageTail);
  };

  const handle = {
    landed, end,
    wait(on) { if (waiting === !!on) return; waiting = !!on; paintLabel(); },
    ask() { asked = true; stageAt ||= performance.now(); stageOff = 0; high.r.domElement.style.zIndex = '3'; unwatch?.(); unwatch = null; }, // 選ぶ番の時は、ダブルタップで飛ばす聞き手を外して、卓・手札の指をそのまま通す
    /** 発動の光と霧が動いたまま、その中で対象を選ぶ（12-21）。items＝[{ rect（盤の札の四角）| face（墓地などの札の絵）, side:'own'|'foe' }]、onDone(i)＝選ばれた番号（1回だけ）、text＝案内。選び終わるまで光と霧は流れ続ける */
    choose(items, onDone, text, marks) {   // 盤の札（items[i].el）のダイヤは marks={ sync(Map 要素→'on'|'sel'), clear() }（web/pickmark.js の syncMarks・clearMarks を呼ぶ側が渡す）で札の子として付ける。3Dで出すのは face の札だけ
      if (done || !api?.choose) return false;
      handle.ask();
      stageAt ||= performance.now(); stageOff = 0;
      const banner = doc.createElement('div');
      banner.textContent = text || '対象を選ぶ';
      banner.style.cssText = 'position:fixed;left:50%;top:max(12px,env(safe-area-inset-top));transform:translateX(-50%);z-index:34;width:max-content;padding:8px 18px;border-radius:14px;background:#000c;border:1.5px solid #c8a8ff;color:#fff;font-size:15px;line-height:1.3;font-weight:800;white-space:nowrap;pointer-events:none;max-width:94vw;overflow:hidden;text-overflow:ellipsis';
      (root.appendChild ? root : doc.body).appendChild(banner);
      const off = () => { env.removeEventListener('pointerdown', onDown, true); banner.remove(); try { marks?.clear(); } catch { /* 消えた札 */ } };
      const onDown = e => {
        const t = e.target;
        let i = items.findIndex(x => x.el && (x.el.contains(t) || x.el.closest?.('#board .zone')?.contains(t)));
        if (i < 0) i = api?.pickAt(e.clientX, e.clientY) ?? -1;
        if (i >= 0) { e.stopPropagation(); e.preventDefault(); off(); if (items[i].face) api.take(i); else { pickOff = null; api.chooseOff(); onDone?.(i); } }
      };
      if (marks) marks.sync(new Map(items.filter(x => x.el).map(x => [x.el, 'on'])));
      env.addEventListener('pointerdown', onDown, true);
      pickOff = off;
      if (items.some(x => x.face)) api.choose(items, i => { pickOff = null; onDone?.(i); });
      return true;
    },
    /** 選び終わった（画面の押しで答えた）時：案内の帯と選びの待ちを片づける（光と霧は続く） */
    chooseCancel() { const o = pickOff; pickOff = null; try { o?.(); } catch { /* 消えた */ } try { api?.chooseOff?.(); } catch { /* 選びの無い時 */ } },
    get alive() { return !done; },
  };
  owner = handle;
  try {
    for (const c of layers) { c.remove(); delete c.dataset.fxwOn; c.style.transition = 'none'; }
    build();
    globalThis.__fxSkipCarry = 0; unwatch = watchSkip(() => { skipped = true; globalThis.__fxSkipCarry = performance.now(); }); // 置く動きの間に2回押した時も、続く効果の演出まで飛ばす
    raf = env.requestAnimationFrame(tick);
  } catch (e) { console.warn('[演出] 発動の演出を始められない', e && e.message || e); end(); }
  return handle;
}
