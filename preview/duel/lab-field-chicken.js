// チキンレースの演出（デモ）：フィールド魔法テンプレ（ネクロバレーの写し）から作った。夕焼けの荒野の道路：背景＝夕焼けの荒野と、奥で途切れる崖・その先の谷／フィールドオブジェクト＝盤をあちらからこちらへ走るアスファルトの道路（白線・タイヤの跡）／サブオブジェクト＝道の脇のドラム缶の炎・崖の縁の壊れた柵と「危険」の看板／メインオブジェクト＝中央UIの左右に向かい合う大きな信号機のタワー（赤→黄→青と灯る）。テーマカラー＝夕焼けの橙。
// 【札ごと】の目印（先輩の呼び名で。検索して替える所）：①背景（砂漠の大地）＝LOOKS（色）・matPlane の sand・HS・sky（床の景色）・光の広がり方／②フィールドオブジェクト（階段と土台）＝stairDecor・階段まわり／③サブオブジェクト（小さいオベリスクと炎）＝TP（置き場）・addRiser（小物の形）／④メインオブジェクト（大きなオベリスク・中央UIの左右）＝OP（置き場）・addRiser（大物の形）／共通＝CARD（札の番号・手札）・STEPS[2]（段の秒数・12秒前後）・夜の色 vec3(.34,.44,.72)（5. 落ち着く）。サブ・メインに当たる物が無さそうな札でも、4つ必ず作る。ホログラムの線はどの札でも青。
// 変えない所（どの札でも同じ）：窓を閉じる→盤が変わる→ホログラム（線→色）→大物が生える→灯り→夜 の段の作り／gInv・setStairs・hz/cz（ホログラム）／FD（炎のフェード）／matPlane.depthTest=false（盤が青くならない）／shake（小刻み）。
// 元の陵墓の説明：景色は卓の奥ではなく、プレイマットと同じ座標軸（26度に傾いた面）に描く。
// 6素材：メイン背景＝床の景色／背景エフェクト＝砂の流れ・霧／メインオブジェクト＝大物／サブオブジェクト＝小物の塔／サブ＝地割れ・土煙・火の粉／メインエフェクト＝燃える縁・ホログラム。
import * as THREE from './three.module.min.js';

const P = new URLSearchParams(location.search);
const TILT = 26 * Math.PI / 180, PERSP = 900;
const LOOKS = {
  a: { name: "案A 方眼うす・橙の松明", grid: .55, sand: .9, torch: [1.5, .72, .24], fl: [[.7, .15, .02], [1.7, .6, .1], [1.8, 1.3, .8]], dust: .6, line: 0 },
  b: { name: "案B 青い松明", grid: 1, sand: 1, torch: [.25, .7, 1.6], fl: [[.02, .12, .75], [.1, .5, 1.7], [.9, 1.2, 1.7]], dust: 1, line: 1 },
  c: { name: "案C 方眼くっきり・砂こい", grid: 1.6, sand: 1.25, torch: [.3, .8, 1.7], fl: [[.02, .12, .75], [.1, .5, 1.7], [.9, 1.2, 1.7]], dust: 1.4, line: 2 },
};
let look = LOOKS[P.get('look')] || LOOKS.a;
const $ = id => document.getElementById(id);
const clamp = v => v < 0 ? 0 : v > 1 ? 1 : v;
const eio = p => p < .5 ? 2 * p * p : 1 - (-2 * p + 2) ** 2 / 2;
const eout = p => 1 - (1 - p) ** 3;
const seg = (t, a, b) => clamp((t - a) / (b - a));
const NOISE = `float hash(vec2 p){ vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float noise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(hash(i), hash(i + vec2(1,0)), f.x), mix(hash(i + vec2(0,1)), hash(i + vec2(1,1)), f.x), f.y); }
float fbm(vec2 p){ return noise(p) * .55 + noise(p * 2.07 + 3.7) * .3 + noise(p * 4.3 + 9.1) * .15; }`;
// 上の面は透ける面（描いた色が札の上に重なる）：色を掛け済みの重ね方にして、暗い所は何も隠さない
const GL = { blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.OneFactor, blendDstAlpha: THREE.OneMinusSrcAlphaFactor };
const VERT_UV = `varying vec2 vuv; void main(){ vuv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`;

main().catch(e => { console.error(e); const w = $('wait'); w.hidden = false; w.textContent = '表示できませんでした：' + (e && e.message || e); });

async function main() {
  // ---------- 本物の卓を開く（lab-45.js と同じ） ----------
  const frame = $('table'); frame.src = 'field-table.html';
  const win = await new Promise((ok, ng) => {
    const t0 = performance.now(), iv = setInterval(() => {
      const w = frame.contentWindow;
      if (w?.__duel?.state && w.fx3dMakeBoard && w.document.getElementById('duel-host')?.shadowRoot?.querySelector('#board [data-uid]')) { clearInterval(iv); ok(w); }
      else if (performance.now() - t0 > 90000) { clearInterval(iv); ng(new Error('卓が開けません')); }
      else $('wait').textContent = `読み込み中…（卓 ${Math.round((performance.now() - t0) / 1000)}秒）`;
    }, 100);
  });
  const CARD = { code: '11851', name: 'チキンレース' };   // 【札ごと】フィールド魔法の札の番号
  const HAND = [CARD.code, '4909', '5649'];   // 王家の眠る谷・サイクロン・召喚できるモンスター（熟練の黒魔術師）
  const makeBoard = () => { const st = win.fx3dMakeBoard(); for (const c of Object.values(st.cards)) if (c.code === '6759') c.code = CARD.code; return st; };   // 卓の手札の陵墓を、この札に替える
  const doc = win.document, root = doc.getElementById('duel-host').shadowRoot;
  const hide = doc.createElement('style'); hide.textContent = '#list,#bar,#opts,#open,#shield{display:none!important} html,body{background:linear-gradient(#f7e2b4,#ecc084 55%,#d39656)!important}'; doc.head.appendChild(hide);
  win.__duel.load(makeBoard());
  await new Promise(ok => setTimeout(ok, 800));
  const board = root.getElementById('board');
  await new Promise(ok => { let last = '', same = 0; const t0 = performance.now(), iv = setInterval(() => { const b = board.getBoundingClientRect(), now = [b.top, b.height].map(Math.round).join(); same = now === last ? same + 250 : 0; last = now; if ((same >= 1500 && performance.now() - t0 > 2500) || performance.now() - t0 > 12000) { clearInterval(iv); ok(); } }, 250); });
  // フィールド魔法の置き場は本番と同じに見せる（隠さない・先輩 12-31）   // フィールド魔法ゾーンは無くす方向（暫定）

  // ---------- 描く面：下（札より奥）と上（札より手前） ----------
  const surface = z => { const c = doc.createElement('canvas'); c.style.cssText = 'position:fixed;left:0;top:0;width:100%;height:100%;pointer-events:none;z-index:' + z; board.parentNode.insertBefore(c, board); return c; };
  const GLc = new THREE.WebGLRenderer({ alpha: true, antialias: false, powerPreference: 'high-performance' }); GLc.setClearColor(0x000000, 0); GLc.outputColorSpace = THREE.SRGBColorSpace;
  const mk = z => { const cv = surface(z), cx = cv.getContext('2d'); let pr = 1;   // WebGL の面は1つだけ。3つの層は2Dの絵に写して重ねる
    return { domElement: cv, setPixelRatio(v) { pr = v; }, setSize(w, h) { cv.width = Math.round(w * pr); cv.height = Math.round(h * pr); GLc.setPixelRatio(pr); GLc.setSize(w, h, false); },
      render(sc, cam) { GLc.render(sc, cam); cx.clearRect(0, 0, cv.width, cv.height); cx.drawImage(GLc.domElement, 0, 0); }, compileAsync(sc, cam) { return GLc.compileAsync(sc, cam); }, dispose() {}, forceContextLoss() {} }; };
  const low = { r: mk(0), scene: new THREE.Scene() }, mid = { r: mk(0), scene: new THREE.Scene() }, high = { r: mk(3), scene: new THREE.Scene() };
  { const pm = root.querySelector('canvas.panelmat'); if (pm) pm.parentNode.insertBefore(low.r.domElement, pm); { board.parentNode.insertBefore(mid.r.domElement, board.nextSibling); mid.r.domElement.style.zIndex = 3; } /* 柱・炎は枠の上（先輩：柱の位置は完璧）。階段・砂の山・地面は低い面（枠の下）：サイドの枠を埋めない */ }   // 奥から：砂岩のマット・階段・塔・炎 → 置き場の枠 → 札（枠と札がレンガの上に来る）   // 塔・炎・影は、置き場の枠（board の中）より手前。札と重ならない所に立てる   // 塔・炎は電子盤の枠より手前（札・LPの板の入った board より奥）   // 景色の面は本番の電子盤（枠・LP・フェイズの板）より下。床の点が消えると景色が見える
  const camera = new THREE.PerspectiveCamera(35, 1, 1, 8000);
  const ratio = Math.min(1.25, devicePixelRatio || 1);

  // プレイマットの色は卓の盤から外し、1枚下の板に移す（景色が見えるように）
  const painted = [board, ...board.querySelectorAll('*')].filter(e => win.getComputedStyle(e).backgroundImage.startsWith('radial-gradient') && e.getBoundingClientRect().width > Math.min(innerWidth, board.getBoundingClientRect().width) * .8);
  const mat = doc.createElement('div'), br = (() => { const t = board.style.transform; board.style.transform = 'none'; const q = board.getBoundingClientRect(); board.style.transform = t; return q; })();
  mat.style.cssText = `position:fixed;left:${br.left}px;top:${br.top}px;width:${br.width}px;height:${br.height}px;z-index:0;pointer-events:none`;
  if (painted[0]) mat.style.backgroundImage = win.getComputedStyle(painted[0]).backgroundImage;
  board.parentNode.insertBefore(mat, board.parentNode.querySelector('canvas'));
  for (const e of painted) e.style.backgroundImage = 'none';
  if (win.getComputedStyle(board).position === 'static') board.style.position = 'relative';
  const panel = root.querySelector('canvas.panelmat');   // 本番の電子盤のマット（全画面の面）。景色の間はこれを薄くして、方眼・砂丘の面に入れかえる
  // 景色の間は盤の枠線も青く（案で変える）。--fF は景色の変わり具合
  const sty = doc.createElement('style'); root.appendChild(sty); { const sp = doc.createElement('style'); sp.textContent = 'aside.sidecol{z-index:6!important}'; root.appendChild(sp); }   // 説明の窓・記録の窓は、岩山・柱より上（枠は必要な所だけ上に出す）
  const setLine = () => { sty.textContent = ''; return; `#board [data-zone],#board [data-pile]{border-color:color-mix(in srgb,${look.line === 2 ? '#9fd0ff' : '#6fb0ff'} calc(var(--fF,0)*85%),var(--d-mat-line))!important}`; };
  setLine();

  // ---------- 盤の大きさと傾き ----------
  // 傾きは本番の board-tilt.js が決める（手札を払う・ホイール）。ここは傾ける前の寸法と原点を測り、毎コマ board の transform を読んで3Dを合わせる
  const t00 = board.style.transform; board.style.transform = 'none';
  const rect = board.getBoundingClientRect(), b0 = rect, org = getComputedStyle(board).transformOrigin.split(' ').map(parseFloat);
  const cx = b0.left + org[0], cy = b0.top + org[1];
  board.style.transform = t00;
  const K = rect.width / 5.8;                                      // 1単位＝盤の幅の 1/5.8 の px
  const BH = rect.height / K;                                      // 盤の高さ（単位）
  mat.style.transformOrigin = `${org[0]}px ${org[1]}px`;
  let W = 0, H = 0;
  const tableG = new THREE.Group(); tableG.scale.setScalar(K); tableG.rotation.x = -TILT;
  const tableM = new THREE.Group(); tableM.scale.setScalar(K); tableM.rotation.x = -TILT; mid.scene.add(tableM);
  const tableH = new THREE.Group(); tableH.scale.setScalar(K); tableH.rotation.x = -TILT;     // 上の面用の同じ傾き
  low.scene.add(tableG); high.scene.add(tableH);
  let tiltDeg = 26;
  const worldL = new THREE.Group(), worldH = new THREE.Group(); low.scene.add(worldL); high.scene.add(worldH);
  const size = () => {
    W = innerWidth; H = innerHeight;
    for (const s of [low, mid, high]) { s.r.setPixelRatio(ratio); s.r.setSize(W, H, false); }
    camera.fov = 2 * Math.atan(H / 2 / PERSP) * 180 / Math.PI; camera.aspect = W / H; camera.position.set(0, 0, PERSP); camera.lookAt(0, 0, 0); 
    for (const g of [tableG, tableM, tableH]) { g.position.set(cx - W / 2, -(cy - H / 2), 0); g.updateMatrixWorld(true); }
  };
  size();
  // 本番の傾け（board-tilt.js）が board に書く pose を読む：translateY(up) scale(k) translateY(dy) perspective(900) translateY(-dy) rotateX(deg)。
  // 3Dの組・カメラ・マットの板を同じ値で動かす＝角度を変えると、塔・砂丘・方眼がマットと一緒に傾く（常に同じ座標軸）
  const POSE = /translateY\(([-\d.e]+)px\)\s*scale\(([-\d.e]+)\)\s*translateY\(([-\d.e]+)px\)\s*perspective\(([\d.]+)px\)\s*translateY\(([-\d.e]+)px\)\s*rotateX\(([-\d.e]+)deg\)/;
  let lastPose = '';
  const syncTilt = () => {
    const t = board.style.transform; if (t === lastPose) return; lastPose = t;
    const m = POSE.exec(t); if (!m) return;
    const up = +m[1], k = +m[2], dy = +m[3]; tiltDeg = +m[6];
    tableG.rotation.x = tableM.rotation.x = tableH.rotation.x = -tiltDeg * Math.PI / 180; for (const g of [tableG, tableM, tableH]) g.updateMatrixWorld(true);
    { const og = getComputedStyle(board).transformOrigin.split(' ').map(parseFloat), dX = og[0] - org[0], dY = og[1] - org[1], th = tiltDeg * Math.PI / 180;   // 盤の変形の中心は、角度で盤の高さが変わると動く：動いた分だけ、卓の組の位置と、画面の消失点をずらす
      const ppx = cx + dX, ppy = cy + dY + up + k * dy; for (const g of [tableG, tableM, tableH]) { g.position.set(0, dy, 0); g.updateMatrixWorld(true); }   // 本番の傾け（perspective は盤の中心から dy 下を消失点にして k 倍）と同じ式：消失点＝(cx, cy+up+k·dy)、卓の原点はそこから dy 上
      camera.zoom = k; camera.setViewOffset(W, H, W / 2 - ppx, H / 2 - ppy, W, H); } camera.updateProjectionMatrix(); camera.updateMatrixWorld();
    mat.style.transform = t; { const og = getComputedStyle(board).transformOrigin; mat.style.transformOrigin = og; }
    for (const f of [...torches, summonFlame]) f.rotation.x = tiltDeg * Math.PI / 180;
    { const a = tiltDeg * Math.PI / 180; for (const r of risers) if (r.shaft) { r.shaft.rotation.set(0, (r.idx === 4 ? 1 : -1) * .4 * Math.sin(a), 0); r.shaft.position.copy(new THREE.Vector3(0, 0, r.pz).sub(new THREE.Vector3(0, 0, r.pz).applyEuler(r.shaft.rotation))); } }
  };
  for (let k = 0; k < 40 && (!board.querySelector('#pmBand') || root.querySelectorAll('#board [data-zone], #board [data-pile]').length < 30); k++) await new Promise(ok => setTimeout(ok, 250));   // 電子盤の中央の帯ができるまで待つ（オベリスクの位置の元）
  await new Promise(ok => setTimeout(ok, 1200));   // 置き場の並びが落ち着くまで少し待つ
  // 傾ける前の各マスの位置を控える
  const zoneFlat = new Map();
  { const t = board.style.transform, tr0 = board.style.transition; board.style.transition = 'none'; board.style.transform = 'none';   // 傾きの動き（transition）の途中で測らない
  for (const z of root.querySelectorAll('#board [data-zone], #board [data-pile]')) zoneFlat.set(z, z.getBoundingClientRect());
  const bd = board.querySelector('#pmBand'); if (bd) zoneFlat.set(bd, bd.getBoundingClientRect());
  board.style.transform = t; void board.offsetWidth; board.style.transition = tr0; }
  const wp = (x, y, z = 0) => new THREE.Vector3(x, y, z).applyMatrix4(tableG.matrixWorld);   // 卓の点 → 画面の世界
  const ndc = (x, y, z = 0) => wp(x, y, z).project(camera);
  const toLocal = r => ({ x: (r.left + r.width / 2 - cx) / K, y: -(r.top + r.height / 2 - cy) / K, w: r.width / K, h: r.height / K });


  // ---------- 共通の値 ----------
  const U = { time: { value: 0 }, FD: { value: 0 }, G: { value: 0 }, D: { value: 0 }, flick: { value: 1 } };
  const OSW = .82, TS = 1.15, OS = 1.0, OW = .9, TOP_Z = 1.12 * TS, OB_H = 4.4 * OS;   // OS＝オベリスクの高さの倍率・OW＝太さの倍率   // 小さい塔・大きなオベリスクの大きさ（置き場の枠・端の列にかからない太さ）
  const TX = Math.min(3.15, innerWidth / 2 / K - .2);
  // 小さい塔＝山札とエクストラデッキの置き場の下（自分・相手の4つ）。大きなオベリスク＝中央UI（LPの台とフェイズの帯）のすぐ左右
  const pileAt = q => { const e = root.querySelector('#board [data-pile="' + q + '"]'), rc = e && zoneFlat.get(e); return rc ? toLocal(rc) : null; };
  // 角の山札・EXの置き場と、同じ列で隣の置き場の、ちょうど間（盤の縁の塔の横位置）。左右対称・上下の列で同じ
  const nbX = p => { let best = null; for (const [e, rc] of zoneFlat) { if (!e.dataset || !(e.dataset.zone || e.dataset.pile)) continue; const l = toLocal(rc); if (Math.abs(l.y - p.y) > .4 || Math.abs(l.x - p.x) < .3 || (l.x - p.x) * p.x > 0) continue; if (best === null || Math.abs(l.x - p.x) < Math.abs(best - p.x)) best = l.x; } return best === null ? p.x + (p.x < 0 ? 1 : -1) * (p.w * .5 + .12) : (p.y < 0 ? best : (p.x + best) / 2); };   // 下の列は手前で大きく見えるので、隣の置き場の真ん中（画面でも角の置き場と隣の間に見える）・上の列は間
  const TP0 = [['0:deck', -TX, -BH / 2], ['0:extra', TX, -BH / 2], ['1:deck', TX, BH / 2], ['1:extra', -TX, BH / 2]].map(([k, fx, fy]) => { const p = pileAt(k); return p ? [nbX(p), p.y + (p.y > 0 ? 1 : -1) * (p.h * .5 + .3)] : [fx, fy]; });
  const TP = TP0.map(p => p[1] > 0 ? [p[0], -1.35] : p);   // 奥の2つのドラム缶は崖の下でなく、自分の側（崖の上）の縁の近くへ
  const OP = (() => { const bd = root.querySelector('#board #pmBand'), rc = bd && zoneFlat.get(bd); if (!rc) return [[-2.3, .4], [2.3, .4]]; const b = toLocal(rc), hw = 1.42; return [[b.x - hw - .75, b.y], [b.x + hw + .75, b.y]]; })();                                                                     // 大きなオベリスク（中央UIの左右）
  const LV = Array.from({ length: 7 }, () => new THREE.Vector4(0, 0, 0, 0));                                    // 光：松明4・オベリスクの足元2・召喚1（x, y, 高さ, 強さ）
  TP.forEach((p, i) => LV[i].set(p[0], p[1], TOP_Z + .15, 0)); OP.forEach((p, i) => LV[4 + i].set(p[0], p[1], 2.4, 0));
  const RV = Array.from({ length: 6 }, () => new THREE.Vector4(0, 0, 0, 1));                                    // 生える物：x, y, 生えた割合, 高さ
  TP.forEach((p, i) => RV[i].set(p[0], p[1], 0, TOP_Z)); OP.forEach((p, i) => RV[4 + i].set(p[0], p[1], 0, OB_H));
  const lightU = { value: LV }, riseU = { value: RV }, sigCU = { value: new THREE.Vector3(1, .6, .25) };   // sigC＝いま灯っている信号の色（まわりの地面・柱に映る）
  const BACK = +(new URLSearchParams(location.search).get('back') ?? 2.2), TPtop0 = Math.max(...TP.map(q => q[1])), EDGE = .3, YC = EDGE - .02, EDGEFN = `float edgeY(float x){ return ${EDGE.toFixed(2)} + (fbm(vec2(x * .7, 1.)) - .5) * .6 + (noise(vec2(x * 6., 2.)) - .5) * .28; }`;   // 道が切れて崖になる位置（相手の手札にかぶらない所まで後ろへ）
  const tcU = { value: new THREE.Vector3(...look.torch) };

  // ---------- マット（床）：方眼 → 砂丘。マットと同じ面（26度）に描く ----------
  const matU = { ...U, L: lightU, R: riseU, tc: tcU, gridK: { value: look.grid }, sandK: { value: look.sand }, wave: { value: new THREE.Vector3(0, 0, -9) }, bh: { value: BH / 2 }, yc: { value: YC }, xp: { value: 5.6 }, sigC: sigCU };
  const matPlane = new THREE.Mesh(new THREE.PlaneGeometry(700, 700), new THREE.ShaderMaterial({ uniforms: matU, depthWrite: true,
    vertexShader: `varying vec2 q; void main(){ q = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`,
    fragmentShader: `varying vec2 q; uniform float time, FD, G, D, flick, gridK, sandK, bh, yc, xp; uniform vec3 tc, wave, sigC; uniform vec4 L[7]; uniform vec4 R[6]; ${NOISE} ${EDGEFN}
            float HS(vec2 p){ p.x += sin(p.y * 4.2 + time * 2.3 + p.x * .7) * .07 * (.4 + .6 * smoothstep(0., 12., p.y)); float v = p.y * .3 + sin(p.x * .21 + 1.) * 1.3 + fbm(p * .11) * 2.6; float f = fract(v);
        float h = f < .78 ? pow(f / .78, 1.5) : pow((1. - f) / .22, .8); h = h * h * (3. - 2. * h);                  // 風上はゆるく・風下は急な、砂丘の稜線
        float rp = sin(p.y * 5. + fbm(p * 1.3 + vec2(-time * .05, 0.)) * 6.); return h * .5 + rp * .03 * (1. - h * .6) + noise(p * 6.) * .03; }
      float WH(vec2 p){ return fbm(p * .22) * 2.2 + fbm(p * .7 + 3.) * .6 + smoothstep(.6, .9, fbm(p * .45 + 9.)) * .8; }
      vec3 lightAt(vec3 N, vec3 P, vec4 l, vec3 col){ vec3 v = l.xyz - P; float d = length(v); v /= d; return col * max(dot(N, v), 0.) * l.w / (1. + d * d * .32); }
      void main(){
        float r = length(q); float re = r + (fbm(q * .55 + 2.) - .5) * 1.8; float rg = G * 9. + smoothstep(.93, 1., G) * 400.;
        float tl = fbm(q * 1.9 + vec2(time * .3, -time * 1.7)), tl2 = fbm(q * 5.5 + vec2(-time * .5, -time * 2.6)); float ahead = re + (tl - .5) * 1.1 + (tl2 - .5) * .35 - rg;   // 炎の舌：縁が細かく揺れ、紙が燃えるように進む
        if (ahead > 3.2) discard;
        // ① 方眼：マットの背景が方眼になり、中心から画面全体へ広がる
        vec3 base = vec3(.16, .035, .03) * (.8 + .6 * fbm(q * .35 + time * .05));
        vec2 u1 = q / .5, u2 = q / 2.5; vec2 g1 = abs(fract(u1 - .5) - .5) / (fwidth(u1) * 1.2), g2 = abs(fract(u2 - .5) - .5) / (fwidth(u2) * 1.8);
        float l1 = 1. - clamp(min(g1.x, g1.y), 0., 1.), l2 = 1. - clamp(min(g2.x, g2.y), 0., 1.);
        float pulse = .65 + .35 * sin(time * 1.6 - r * .9), lead = smoothstep(6., 0., rg - re) * (1. - smoothstep(.9, 1., G));
        vec3 gc = vec3(1.5, .3, .1);
        float tb = -ahead; float hot = exp(-pow(tb / .32, 2.)) * (.6 + .8 * tl2), fl = smoothstep(-3., .2, tb) * (1. - smoothstep(.2, 2.6, tb)) * (.5 + 1.1 * tl);
        float emb = smoothstep(.6, .8, fbm(q * 8. + vec2(0., -time * .5))) * (.5 + .5 * sin(time * 6. + q.x * 9. + q.y * 5.)) * smoothstep(.3, 1.5, tb) * (1. - smoothstep(4., 9., tb));
        vec3 charC = vec3(.1, .06, .03) * (.7 + .6 * fbm(q * 4.)) + vec3(.42, .3, .08) * smoothstep(0., 1.6, tb) * (1. - smoothstep(1.6, 4., tb)) * (.4 + .6 * tl2);   // 焦げた紙：縁のすぐ後ろは赤黒くくすぶる
        vec3 gridCol = charC + (vec3(1.4, 1.1, .55) * hot + vec3(1.05, .76, .28) * fl * step(-3., tb) + vec3(1.1, .78, .25) * emb * .6) * (1. - FD);   // FD＝炎の消え具合（0→1 でだんだん薄くなる）
        float burnA = tb >= 0. ? 1. : clamp(fl * .8, 0., 1.) * smoothstep(.0, .04, G);   // 縁の外：炎だけが少し見える
        // ② 砂丘：中心から滲むように変わる
        float rd = D * 9.3 - 1.6 + smoothstep(.8, 1., D) * 400., rde = r + (fbm(q * .45 + 7.) - .5) * 7.; float inD = smoothstep(rd, rd - 1.6, r + (fbm(q * 1.4 + 7.) - .5) * 3.2 + (tl2 - .5) * .8);
        vec3 col = gridCol;
        if (inD > .002) {
          float RWd = 4.2; vec3 sunC = vec3(1.05, .6, .28), sunD = normalize(vec3(-.8, .3, .32));
          // 夕焼けの荒野：起伏・低い日差しの横からの光・長い影（岩と起伏が影を落とす）
          float h0 = WH(q), e = .09; vec3 Nw = normalize(vec3(-(WH(q + vec2(e, 0.)) - h0) / e * 1.1, -(WH(q + vec2(0., e)) - h0) / e * 1.1, 1.));
          float dw = max(dot(Nw, sunD), 0.), shw = 1.; for (int k = 1; k < 9; k++) { float occ = WH(q + sunD.xy * float(k) * .45) - h0 - float(k) * .45 * .38; shw = min(shw, 1. - smoothstep(0., .22, occ)); }
          float g1 = fbm(q * .8), g2 = fbm(q * 3.3 + 4.), g3 = noise(q * 38.);
          vec3 dirt = mix(vec3(.4, .2, .16), vec3(.7, .4, .26), g1 * .7 + g2 * .3) * (.8 + .4 * g3);
          float stn = step(.92, hash(floor(q * 4.))) * smoothstep(.5, .2, length(fract(q * 4.) - .5)); dirt = mix(dirt, vec3(.3, .18, .15), stn * .8);
          vec3 litD = dirt * (vec3(.32, .2, .34) + sunC * 2.1 * dw * (.25 + .75 * shw));
          litD += vec3(1., .5, .2) * pow(max(dot(Nw, normalize(sunD + vec3(0., 0., .5))), 0.), 8.) * shw * .12;
          float ex = RWd + (fbm(vec2(q.y * .9, 3.)) - .5) * .5; float onRoad = smoothstep(ex + .08, ex - .08, abs(q.x));   // 黒いアスファルトの道
          float grn = noise(q * 70.) * .5 + noise(q * 24.) * .5;
          vec3 asp = mix(vec3(.09, .09, .1), vec3(.2, .19, .2), fbm(q * 2.2) * .6 + grn * .4);
          float cl = (1. - smoothstep(.05, .085, abs(q.x))) * step(.0, sin(q.y * 2.6 - .3)), cl2 = (1. - smoothstep(.04, .07, abs(abs(q.x) - 3.))) * step(.0, sin(q.y * 2.6 - .3)), el = 1. - smoothstep(.045, .08, abs(abs(q.x) - (ex - .42)));   // 白線：中央と両脇の破線・両端の実線（かすれる）
          float wear = smoothstep(.25, .7, fbm(q * 6. + 2.)); asp = mix(asp, vec3(.9, .86, .78) * (.7 + .3 * g3), max(max(cl, cl2), el) * (1. - .45 * wear));
          float sk = 0.; for (int k = 0; k < 3; k++) { float off = (float(k) - 1.) * 1.35 + sin(q.y * .32 + float(k) * 2.) * .5 + sin(q.y * .8) * .12; sk += smoothstep(.2, .05, abs(q.x - off)) * (.6 + .4 * fbm(vec2(q.y * 2.4, float(k) * 7.))); }   // タイヤの黒い跡
          asp *= 1. - .65 * clamp(sk, 0., 1.); asp *= 1. - .5 * smoothstep(.02, .0, abs(fbm(q * 2.1 + 3.) - .5));
          vec3 litR = asp * (vec3(.9, .55, .6) + sunC * (.9 + .6 * smoothstep(-2., 12., q.y))) + vec3(1., .5, .2) * pow(max(0., 1. - abs(q.x) / 4.), 2.) * smoothstep(-2., 12., q.y) * .22;   // 夕日が濡れたように道の真ん中を光らせる
          vec3 sand = mix(litD, litR, onRoad);
          vec3 P = vec3(q, 0.); for (int i = 0; i < 7; i++) sand += mix(dirt, asp, onRoad) * lightAt(vec3(0., 0., 1.), P, L[i], i < 4 ? tc * .9 : sigC * 2.6);
          float XP = xp, ycn = edgeY(q.x), xe = XP + (fbm(vec2(q.y * .6, 5.)) - .5) * .7 + (noise(vec2(q.y * 6., 3.)) - .5) * .26;   // 自分の側は崖の上の台地。奥と左右は切り立った崖で、はるか下に森
          float dE = max(abs(q.x) - xe, q.y - ycn), past = smoothstep(-.03, .03, dE), dth = max(dE, 0.); if (dE > 0.) discard;
          sand *= 1. - .5 * smoothstep(.0, 1.3, -dE) * 0. + 0.; sand *= 1. - .55 * smoothstep(1.4, 0., -dE) * smoothstep(.2, 1., fbm(q * vec2(3., 1.2) + 4.) * 1.6) * .6;   // 縁の近くの割れ・欠け
          vec2 fq = q * 2.3; float bl = smoothstep(.34, .7, fbm(fq * 1.5 + 3.)), tp = smoothstep(.55, .85, fbm(fq * 3.4 + 7.));   // 崖下の森：細かい木の群れ（遠いので小さい）
          vec3 forest = mix(vec3(.04, .09, .08), vec3(.14, .25, .13), bl) + vec3(.55, .3, .1) * tp * bl * .3;
          forest = mix(forest, vec3(.95, .55, .4) * .85, smoothstep(.0, 11., dth) * .75);   // 遠いほど夕焼けの霞
          forest *= mix(.12, 1., smoothstep(.0, 1.7, dth));   // 崖の面の影（縁のすぐ下は暗い）
          float rid = .35 + fbm(vec2(q.x * .33, 4.)) * 1.7;   // はるか遠くの岩山と空
          vec3 skyc = mix(vec3(1., .85, .5), vec3(.96, .46, .36), smoothstep(8., 15., dth)); skyc = mix(skyc, vec3(.5, .24, .46), smoothstep(13., 24., dth));
          skyc += vec3(1., .72, .32) * exp(-pow(length(vec2((q.x + 1.3) * .5, (dth - 10.) * .6)), 2.) * .8) * .8;
          vec3 mesa = vec3(.24, .09, .17); float inM = 1. - smoothstep(rid + 8.6, rid + 8.7, dth);
          vec3 valley = mix(forest, mix(skyc, mesa, inM * smoothstep(7., 9., dth)), smoothstep(8., 12., dth));
          valley *= vec3(.86, .9, .96); float rf = smoothstep(.0, .04, dE) * (1. - smoothstep(.62, .7, dE)); vec3 rockF = mix(vec3(.28, .11, .08), vec3(.78, .4, .2), .5 + .5 * sin(q.y * 46. + fbm(q * 7.) * 6.)) * (1. - .6 * smoothstep(.0, .7, dE)); valley = mix(valley, rockF, rf);   // 切り立った岩の面の縞と、崖下の暗い霞
          sand *= 1. - .5 * smoothstep(.04, .0, abs(dE + .2 + .07 * sin(q.x * 9. + q.y * 5.))) * smoothstep(.01, .04, -dE);   // 縁の割れ目
          sand = mix(sand, vec3(.66, .58, .54) * (.55 + .6 * noise(q * 30.)) * (.7 + sunC * .6), smoothstep(-.14, -.03, dE) * .9);   // 割れたアスファルトの厚み（明るい断面） sand += vec3(1., .6, .3) * smoothstep(.22, .0, abs(dE)) * .35;
          col = mix(gridCol * (1. - .45 * inD), sand, inD);
        }
        // 影（月の光で塔の影が砂に落ちる）／生える時の地割れの光
        vec2 sd = normalize(vec2(.85, -.3)); float sh = 0., cr = 0.;
        for (int i = 0; i < 6; i++) { vec4 a = R[i]; if (a.z > .001) { float len = a.w * a.z * 1.9; vec2 pa = q - a.xy; float t = clamp(dot(pa, sd) / max(len, .001), 0., 1.); float d = length(pa - sd * len * t);
            float wid = mix(i > 3 ? .62 : .34, .08, t); sh = max(sh, smoothstep(wid, wid * .35, d) * (1. - .4 * t));
            float la = length(pa); cr += exp(-pow((la - (.45 + a.z * 1.1)) * 4.5, 2.)) * (1. - a.z) * (.4 + .6 * noise(pa * 6. + time));
            cr += smoothstep(.05, .0, abs(fbm(pa * 3. + float(i) * 7.) - .5)) * smoothstep(1.7 * (.3 + a.z), .3, la) * (1. - smoothstep(.75, 1., a.z)) * 1.2; } }
        col *= 1. - .62 * sh; col += vec3(.2, .7, 1.6) * cr * .8;
        float rw = length(q - wave.xy); col += vec3(.35, .8, 1.5) * exp(-pow((rw - wave.z) * 1.1, 2.)) * step(0., wave.z) * .45;
        col *= 1. - .12 * smoothstep(7., 17., length(q * vec2(.8, .6)));
        gl_FragColor = vec4(col, max(burnA, inD));
      }`, transparent: true }));
  matPlane.position.z = -.012; matPlane.material.depthWrite = false; matPlane.material.depthTest = false; matPlane.frustumCulled = false; matPlane.renderOrder = -10; tableG.add(matPlane);
  // 低くたちこめる砂の霧（高さ違いの2枚＝角度で見え方が変わる）
  const mist = [.16, .5].map((z, i) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(26, 22), new THREE.ShaderMaterial({ uniforms: { ...U, lay: { value: i } }, transparent: true, depthWrite: false,
    vertexShader: `varying vec2 q; void main(){ q = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`,
    fragmentShader: `varying vec2 q; uniform float time, D, lay, flick; ${NOISE}
      void main(){ vec2 s = q * (.3 + lay * .1) + vec2(time * (.05 + lay * .03), time * .015 * lay); float n = fbm(s * 2.) * fbm(s * 1.2 + 5.);
        float a = smoothstep(.12, .5, n) * (.42 - lay * .1) * D * smoothstep(11., 3., length(q * vec2(.8, .55))); gl_FragColor = vec4(mix(vec3(.3, .28, .4), vec3(.7, .55, .4), n) * (.7 + .3 * flick), a * .5); }` })); m.position.z = z; m.renderOrder = -4 + i; tableG.add(m); return m; });

  // ---------- 塔（石の質感・影・足元の光。マットの下から生える） ----------
  const runeT = (() => { const c = document.createElement('canvas'); c.width = 128; c.height = 512; const g = c.getContext('2d'); g.fillStyle = '#000'; g.fillRect(0, 0, 128, 512); g.strokeStyle = '#fff'; g.lineWidth = 5; g.lineCap = 'round'; g.lineJoin = 'round';
    const sym = (i, y) => { const x = 64; g.beginPath();
      if (i === 0) { g.ellipse(x, y, 20, 11, 0, 0, 7); g.moveTo(x - 3, y); g.arc(x, y, 4, 0, 7); g.moveTo(x - 14, y + 11); g.lineTo(x - 22, y + 24); }
      else if (i === 1) { g.arc(x, y - 10, 9, 0, 7); g.moveTo(x, y - 1); g.lineTo(x, y + 26); g.moveTo(x - 14, y + 7); g.lineTo(x + 14, y + 7); }
      else if (i === 2) { g.moveTo(x - 24, y); g.lineTo(x - 12, y - 12); g.lineTo(x, y); g.lineTo(x + 12, y - 12); g.lineTo(x + 24, y); g.moveTo(x - 24, y + 14); g.lineTo(x - 12, y + 2); g.lineTo(x, y + 14); g.lineTo(x + 12, y + 2); g.lineTo(x + 24, y + 14); }
      else { g.moveTo(x - 18, y + 20); g.lineTo(x, y - 20); g.lineTo(x + 18, y + 20); g.closePath(); g.moveTo(x - 8, y + 20); g.lineTo(x, y + 4); g.lineTo(x + 8, y + 20); }
      g.stroke(); };
    for (let i = 0; i < 8; i++) sym(i % 4, 40 + i * 62);
    g.lineWidth = 3; g.beginPath(); g.moveTo(10, 4); g.lineTo(10, 508); g.moveTo(118, 4); g.lineTo(118, 508); g.stroke();
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; t.wrapS = THREE.RepeatWrapping; return t; })();
  const cardR = Array.from({ length: 14 }, () => new THREE.Vector4(0, 0, 0, 0)), cardU = { value: cardR }, ncardU = { value: 0 };   // 盤の上の札の画面の四角（大オベリスクはここだけ透かす）
  const signT = (() => { const c = document.createElement('canvas'); c.width = 256; c.height = 176; const g = c.getContext('2d'); g.fillStyle = '#f4b81a'; g.fillRect(0, 0, 256, 176); g.strokeStyle = '#141414'; g.lineWidth = 12; g.strokeRect(10, 10, 236, 156);
    g.fillStyle = '#141414'; g.font = '900 104px "Yu Gothic","Hiragino Sans",sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('危険', 128, 92);
    for (let i = 0; i < 9; i++) { g.save(); g.translate(i * 32 + 8, 0); g.fillStyle = '#141414'; g.beginPath(); g.moveTo(0, 150); g.lineTo(14, 150); g.lineTo(0, 164); g.closePath(); g.fill(); g.restore(); }
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; })();
  const stoneU = { cardR: cardU, sigC: sigCU, sign: { value: signT }, ncard: ncardU, scr: { value: new THREE.Vector3(0, 0, 1) }, time: U.time, flick: U.flick, L: lightU, tc: { value: new THREE.Vector3(1.1, .78, .42) }, rune: { value: runeT } };
  const holoHp = { value: 0 }, holoCq = { value: 0 }, gInvU = { value: new THREE.Matrix4() };   // gInv＝卓の組の逆行列（階段の外の砂も、卓の座標で測る）
    // 階段・土台のホログラム（0＝まだ無い／1＝できあがり）：真ん中から外へ光の縁が広がり、光の線→石になる
  const stone = (kind, off, tr = 0) => new THREE.ShaderMaterial({ uniforms: { ...stoneU, trk: { value: tr }, hp: holoHp, cq: holoCq, hz: { value: 99 }, cz: { value: 99 }, gInv: gInvU, kind: { value: kind }, off: { value: off }, glowK: { value: 0 }, alp: { value: 1 }, lamp: { value: -1 } },
    vertexShader: `varying vec2 vuv, vwp; varying vec3 n, vl; uniform vec3 off; uniform mat4 gInv; uniform float time, kind; void main(){ vuv = uv; n = normal; vl = position + off; vwp = (gInv * modelMatrix * vec4(position, 1.)).xy; vec4 wp = modelMatrix * vec4(position, 1.); float hzf = (kind > 6.5 && kind < 7.5) ? 1. : 0.; wp.x += sin(time * 2.7 + wp.z * 8. + wp.y * 3.) * .032 * hzf * (.35 + .65 * smoothstep(.0, 2.5, vl.z)); wp.z += sin(time * 2.1 + wp.x * 5.) * .012 * hzf; gl_Position = projectionMatrix * viewMatrix * wp; }`,
    fragmentShader: `varying vec2 vuv, vwp; varying vec3 n, vl; uniform float time, flick, kind, glowK, alp, hp, cq, hz, cz, trk; uniform vec3 tc; uniform vec4 L[7]; uniform sampler2D rune, sign, stopT; uniform float lamp; uniform vec3 sigC; uniform vec4 cardR[14]; uniform float ncard; uniform vec3 scr; ${NOISE}
      float glyphH(vec2 uv){ vec2 id = floor(uv), f = fract(uv) - .5; float h = hash(id), pr = hash(id + 7.3), m = 0.;
        if (pr < .16 || abs(f.x) > .42 || abs(f.y) > .42) return 0.;
        if (h < .16) m = 1. - smoothstep(.05, .085, abs(length(f) - .26));                                                     // 円・太陽
        else if (h < .32) m = max(1. - smoothstep(.05, .08, abs(f.x)) * step(abs(f.y), .36), 0.) * step(abs(f.x), .08) * step(abs(f.y), .34) + step(length(f - vec2(0., .28)), .1);   // 棒と点
        else if (h < .48) m = max(1. - smoothstep(.04, .075, abs(length(f * vec2(1., 1.9)) - .3)), step(length(f * vec2(1., 1.9)), .12));   // 目
        else if (h < .62) m = step(abs(f.y - sin(f.x * 11.) * .09 - .14), .05) + step(abs(f.y - sin(f.x * 11.) * .09 + .12), .05) * step(abs(f.x), .34);   // 波
        else if (h < .76) m = step(abs(f.x), .06) * step(abs(f.y + .08), .3) + step(abs(f.y - .08), .06) * step(abs(f.x), .26) + (1. - smoothstep(.04, .075, abs(length(f - vec2(0., .24)) - .13)));   // アンク
        else if (h < .88) m = step(abs(f.x) * 1.1, .3 - (f.y + .3) * .5) * step(-.3, f.y) * step(f.y, .3) * (1. - step(abs(f.x), .06) * step(f.y, .1));   // 三角・鳥
        else m = step(abs(f.x), .26) * step(abs(f.y), .05) + step(abs(f.x), .05) * step(abs(f.y), .3) * step(.0, f.x) + step(abs(f.y + .22), .05) * step(abs(f.x), .16);   // 王のしるし
        return clamp(m, 0., 1.); }
      float figH(vec2 f){ float m = step(length(f - vec2(0., .34)), .085) + step(abs(f.x), .11) * step(abs(f.y - .43), .035) * .8;   // 人物の横向きの像：頭・かんむり
        m += step(abs(f.x + .01), .075) * step(abs(f.y - .06), .2);                               // 胴
        m += (step(abs(f.x + .05), .03) + step(abs(f.x - .04), .03)) * step(abs(f.y + .3), .16);   // 脚
        m += step(abs(f.x - .13), .11) * step(abs(f.y - .13), .022) + step(abs(f.x - .2), .022) * step(abs(f.y - .05), .1);   // 前にのばした腕・供え物
        return clamp(m, 0., 1.); }
      float wallH(vec2 p, float z){ vec2 q = vec2(p.x / 1.05, z / 1.05), id = floor(q), f = fract(q) - .5; float hh = hash(id + 3.1), fg = 0.;
        if (hash(id + 9.7) > .5) f.x = -f.x;
        if (hh > .38 && hh < .8) fg = figH(f);
        float gl = hh >= .8 || hh <= .38 ? glyphH(vec2(p.x, z) / .19) : 0.;
        float zone = smoothstep(.5, .7, z) * (1. - smoothstep(1.55, 1.75, z)); return max(fg, gl) * zone; }
      
      void main(){
        if (vl.z < (kind > 20.5 ? -2.02 : -.002)) discard;      // 地面の下は見せない（景色の面と別の層なので、ここで切る）
        vec3 N = normalize(n); vec3 Ld = kind > 12.5 && kind < 13.5 ? normalize(vec3(-.32, -.5, .62)) : normalize(vec3(-.8, .3, .32));
        bool obe = kind > .5 && kind < 2.5, cap = false, gold = kind > 2.5 && kind < 3.5, stp = kind > 3.5 && kind < 4.5, snd = kind > 4.5 && kind < 6.5, rock = kind > 6.5 && kind < 7.5, vdk = kind > 7.5 && kind < 8.5, carv = kind > 8.5, colm = kind > 9.5 && kind < 12.5, wall = kind > 12.5 && kind < 13.5, nk = kind > 13.5;
        vec2 fu = obe ? vec2(fract(vuv.x * 4.), vuv.y) : vuv; float ed = min(min(fu.x, 1. - fu.x), obe ? 1. : min(fu.y, 1. - fu.y));
        vec3 alb; float rough = 0.; float lnm = 1. - smoothstep(.0, .045, ed);
        if (nk) {   // 14 さびた金属（柵・ドラム缶の帯）／15 塗った鉄（信号機）／16 信号の灯り／17 コンクリート／18 ドラム缶／19 「危険」の看板
          float g1 = fbm(vl.xy * 7. + vl.z * 3.), g2 = noise(vl.xy * 50. + vl.z * 30.), sx = fbm(vec2(vl.x * 20. + vl.y * 20., vl.z * 1.5));
          if (kind < 14.5) alb = mix(vec3(.26, .22, .2), vec3(.62, .34, .16), smoothstep(.35, .7, g1 + sx * .3)) * (.8 + .4 * g2);
          else if (kind < 15.5) alb = vec3(.18, .22, .21) * (.75 + .5 * g2) * (1. + .5 * smoothstep(.6, .9, sx));
          else if (kind < 16.5) alb = vec3(.05);
          else if (kind < 17.5) alb = mix(vec3(.26, .25, .25), vec3(.5, .47, .44), g1 * .6 + g2 * .3);
          else if (kind < 18.5) { float sb = smoothstep(.0, .06, abs(fract(vl.z * 4.4) - .5) - .44); alb = mix(vec3(.75, .2, .07), vec3(.5, .13, .06), smoothstep(.4, .8, g1)) * (.8 + .3 * g2) * (.55 + .45 * sb); alb = mix(alb, vec3(.5, .26, .12), smoothstep(.55, .85, sx) * .6); alb *= 1. - .6 * smoothstep(.8, 1.1, vl.z) ; }
          else if (kind > 21.5) { alb = mix(vec3(.13, .07, .04), vec3(.26, .15, .08), g1) * (.8 + .4 * g2); }   // 22 木の幹
          else if (kind > 20.5) { float hh = clamp((vl.z + 2.) / 3., 0., 1.); alb = mix(vec3(.06, .16, .08), vec3(.3, .5, .14), hh * hh + .3 * g1) * (.7 + .7 * g2); alb = mix(alb, vec3(.24, .26, .4), .16 * (1. - hh)); }   // 21 針葉樹の葉（根もとは暗く、梢は夕日で明るい）
          else if (kind > 19.5) { vec3 tx = texture2D(stopT, vuv).rgb; float fc = step(.5, abs(N.y) + abs(N.z) * .0) * step(N.y, -.3); alb = mix(vec3(.5, .52, .54) * (.8 + .3 * g2), tx * (.9 + .15 * g1), fc); }
          else { vec3 ys = vec3(.96, .72, .1); float fc = step(.7, -N.y); vec3 tx = texture2D(sign, vuv).rgb; alb = mix(ys * (.8 + .2 * g1), tx, fc) * (.85 + .15 * g2); alb = mix(alb, vec3(.4, .26, .12), smoothstep(.6, .9, sx) * .4); }
          N = normalize(N + (vec3(noise(vl.yz * 20.), noise(vl.xz * 20.), noise(vl.xy * 20.)) - .5) * .22);
        } else if (gold) { alb = vec3(.95, .68, .25); rough = 1.; }
        else if (wall) {   // 神殿の塔門の壁：砂岩のきめ・人物とヒエログリフの浮き彫り（凹凸の陰影）・下ほど砂でよごれる
          vec3 T = normalize(vec3(-n.y, n.x, 0.)), Bv = vec3(0., 0., 1.); float u = dot(vl.xy, T.xy), zz = vl.z, e = .05, side = step(abs(n.z), .7);
          float h0 = wallH(vec2(u, 0.), zz) * side, du = (wallH(vec2(u + e, 0.), zz) * side - h0) / e, dv = (wallH(vec2(u, 0.), zz + e) * side - h0) / e;
          float g1 = fbm(vec2(u * 2.2, zz * 2.6)), g2 = noise(vec2(u * 50., zz * 50.));
          alb = mix(vec3(.74, .58, .38), vec3(.95, .82, .6), g1 * .6 + g2 * .3) * (1. - .5 * h0) * (1. - .28 * smoothstep(.9, .0, zz) * (.5 + g1));
          N = normalize(N - T * du * .6 - Bv * dv * .6 + (vec3(noise(vl.yz * 24.), noise(vl.xz * 24.), noise(vl.xy * 24.)) - .5) * .16);
        } else if (colm) {   // エジプトの柱：砂岩の肌・円周にそった縦の帯・ヒエログリフの浮き彫り（凹凸の陰影）・パピルスの柱頭のひだ
          float ang = atan(n.y, n.x), rad = kind > 11.5 ? .24 : .41, cell = kind > 11.5 ? .1 : .21, cap = kind > 10.5 && kind < 11.5 ? 1. : 0.;
          vec2 uv = vec2(ang * rad, vl.z) / cell; float side = step(abs(n.z), .5), e = .06;
          float band = smoothstep(.0, .1, abs(fract(uv.y / 9. + .5) - .5) - .012) * step(.5, fract(uv.y / 9. + .5) + .6);
          float hg0 = glyphH(uv), hg1 = glyphH(uv + vec2(e, 0.)), hg2 = glyphH(uv + vec2(0., e)); float inB = side * (1. - cap);
          float fr = smoothstep(.0, .12, abs(fract(uv.x / 3.) - .5) - .47) ;   // 縦の枠の溝
          float hh = hg0 * inB; vec3 T = normalize(vec3(-n.y, n.x, 0.)), Bv = vec3(0., 0., 1.);
          float du = (hg1 - hg0) / e * inB, dv = (hg2 - hg0) / e * inB;
          float g1 = fbm(vec2(ang * 6., vl.z * 5.)), g2 = noise(vec2(ang * 60., vl.z * 40.));
          alb = mix(vec3(.78, .62, .42), vec3(.96, .82, .6), g1 * .6 + g2 * .3) * (1. - .5 * hh) * (1. - .3 * fr * inB);
          float rib = cap * (sin(ang * 14.) * .5 + .5); alb *= 1. - .22 * rib; float rdu = cap * cos(ang * 14.) * 2.2;
          N = normalize(N - T * (du * .55 + rdu * .3) - Bv * dv * .55 + (vec3(noise(vl.yz * 25.), noise(vl.xz * 25.), noise(vl.xy * 25.)) - .5) * .18);
        } else if (carv) {   // 彫った砂岩：きめの細かい黄土色・浅い彫りの帯・石の粒
          float g1 = fbm(vl.xy * 5. + vl.z * 3.), g2 = noise(vl.xy * 60. + vl.z * 30.), gv = smoothstep(.42, .5, abs(fract(vl.z * 3.3) - .5)), fd = smoothstep(.0, .05, abs(fract(vl.x * 9. + vl.y * 9.) - .5));
          alb = mix(vec3(.8, .68, .5), vec3(.98, .88, .7), g1 * .6 + g2 * .3) * 1.15 * (1. - .22 * gv) * (.93 + .1 * fd); N = normalize(N + (vec3(noise(vl.yz * 30.), noise(vl.xz * 30.), noise(vl.xy * 30.)) - .5) * .25);
        } else if (rock || vdk) {   // 谷の岩：色の違う地層の帯・縦の割れ・欠け・上面の乾いた砂
          float st = vl.z * 5. + fbm(vl.xy * 1.6) * 3.2, sb = floor(st), band = .62 + .38 * hash(vec2(sb, 3.7)), ln2 = smoothstep(.0, .1, fract(st)) * .35 + .65;
          float g1 = fbm(vl.xy * 3.4 + vl.z * 2.1), g2 = noise(vl.xy * 38. + vl.z * 17.), g3 = fbm(vec2(vl.x * 9. + vl.y * 7., vl.z * 1.4));
          alb = mix(vec3(.36, .2, .14), vec3(.7, .5, .34), g1 * .6 + g2 * .25 + hash(vec2(sb, 1.3)) * .25) * band * ln2 * (.85 + .3 * g3);
          alb *= .72 + .5 * smoothstep(.3, .7, fbm(vl.xy * 1.2 + vl.z * .5));
          float crack = smoothstep(.02, .0, abs(fbm(vec2(vl.x * 5. + vl.y * 4., vl.z * .7)) - .5)); alb *= 1. - .55 * crack;
          alb = mix(alb, vec3(.88, .7, .44) * (.8 + .3 * g2), smoothstep(.6, .92, N.z) * .6); alb *= .82 + .36 * noise(vec2(vl.x * 45. + vl.y * 33., vl.z * 70.)) * (.7 + .5 * smoothstep(.3, .7, fract(vl.z * 14. + g1 * 2.)));
          N = normalize(N + (vec3(noise(vl.yz * 22.), noise(vl.xz * 22.), noise(vl.xy * 22.)) - .5) * .5); if (vdk) alb = vec3(.02, .03, .05);
        } else if (obe) {   // 砂岩の大きなブロックを積んだ柱：ブロックごとの目地・面取り・欠け・粒
          vec2 q = vec2(fu.x * .9, vl.z); float cz = vl.z * 3.2; float cr = floor(cz), cf = fract(cz);
          float bx = fu.x * 2.7 + hash(vec2(cr, 1.7)) * 3.; float bi = floor(bx), bf = fract(bx); float bk = hash(vec2(bi, cr));
          float mortar = smoothstep(.0, .06, cf) * smoothstep(.0, .06, 1. - cf) * smoothstep(.0, .05, bf) * smoothstep(.0, .05, 1. - bf);
          float ee = min(min(bf, 1. - bf) * .6, min(cf, 1. - cf));
          float gr = fbm(q * 14.) * .6 + noise(q * 55.) * .4;
          lnm = max(lnm, 1. - mortar); alb = mix(vec3(.46, .44, .4), vec3(.78, .74, .66), gr) * (.8 + .38 * bk) * (.22 + .78 * mortar) * (.78 + .32 * smoothstep(.0, .2, ee));
          float chip = noise(q * 9. + bk * 7.); alb *= (chip < .24 ? .68 : 1.) * (ed < .06 && noise(q * 40.) < .45 ? .6 : 1.);
          alb = mix(alb, vec3(.8, .62, .36), exp(-vl.z * 2.5) * .35);
          float e = .02; float gx = fbm(q * 14. + vec2(e * 14., 0.)) - fbm(q * 14.), gz = fbm(q * 14. + vec2(0., e * 14.)) - fbm(q * 14.);
          N = normalize(N + vec3(-N.y, N.x, 0.) * ((bf < .08 ? -1. : bf > .92 ? 1. : 0.) * .6 + gx * 2.) + vec3(0., 0., 1.) * ((cf < .1 ? -1. : cf > .9 ? 1. : 0.) * .6 + gz * 2.));
        } else if (snd) {   // 砂の吹きだまり：なみ模様のきめ
          float g1 = fbm(vl.xy * 3.5 + vec2(0., vl.z)), rp = sin(vl.x * 9. + g1 * 6.) * .5 + .5; alb = mix(vec3(.4, .2, .12), vec3(.72, .42, .24), g1 * .6 + rp * .25 + .15 * noise(vl.xy * 26.));
        } else if (stp) {   // 階段：明るい踏み面・暗い蹴上げ・石の継ぎ目
          float g1 = fbm(vl.xy * 4. + vl.z * 6.), g2 = noise(vl.xy * 38. + vl.z * 20.);
          float jx = smoothstep(.0, .04, fract(vl.x * 1.1 + floor(vl.y * 1.1) * .5)) * smoothstep(.0, .04, 1. - fract(vl.x * 1.1 + floor(vl.y * 1.1) * .5)), jy = smoothstep(.0, .04, fract(vl.y * 1.1)) * smoothstep(.0, .04, 1. - fract(vl.y * 1.1));
          alb = mix(vec3(.3, .28, .28), vec3(.52, .48, .46), g1 * .6 + .4 * g2) * (.45 + .55 * jx * jy) * (.9 + .2 * hash(floor(vl.xy * 1.1)));
        } else {          // 積んだ石：ずらした目地・石ごとの色・欠け
          float rowH = .21; float row = floor(vl.z / rowH); vec2 bp = vec2((vl.x + vl.y) * 2.2 + row * .47, vl.z / rowH); vec2 bid = vec2(floor(bp.x), row);
          float bh = hash(bid); vec2 bf = vec2(fract(bp.x), fract(bp.y)); float md = min(min(bf.x, 1. - bf.x) * .9, min(bf.y, 1. - bf.y));
          float mortar = smoothstep(.0, .07, md); float chip = noise(vl.xy * 18. + vl.z * 11. + bh * 9.);
          lnm = max(lnm, 1. - mortar); alb = mix(vec3(.26, .25, .23), vec3(.56, .53, .47), bh * .7 + .3 * fbm(vl.xy * 5. + vl.z * 3.)) * (.45 + .55 * mortar) * (.85 + .3 * chip);
          N = normalize(N + vec3(0., 0., 0.) + (1. - mortar) * .35 * vec3(bf.x < .5 ? 1. : -1., 0., bf.y < .5 ? 1. : -1.) * .3);
        }
        float bevel = smoothstep(.0, .07, ed);          // 面取り：ふちが明るく、すぐ内側が少し暗い
        float hi = (1. - smoothstep(.0, .035, ed)) * .5, ao = .75 + .25 * smoothstep(.0, .22, ed);
        float dif = max(dot(N, Ld), 0.);
        vec3 col = (obe ? alb * (vec3(.2, .12, .09) + vec3(1.55, 1.12, .7) * dif * .95) * ao : alb * (vec3(.3, .19, .3) + vec3(2.1, .92, .38) * dif * .95) * ao) + vec3(1., .9, .75) * hi * dif * (gold ? 1.4 : .55);
        if (gold) col += alb * pow(max(dot(reflect(-Ld, N), vec3(0., -.5, .87)), 0.), 8.) * .8;
        if (nk && kind > 14.5 && kind < 15.5) col += vec3(1., .8, .6) * pow(max(dot(reflect(-Ld, N), vec3(0., -.5, .87)), 0.), 10.) * .35;
        if (nk && kind > 15.5 && kind < 16.5) { float T6 = mod(time, 7.2); vec3 lc = lamp < .5 ? vec3(1.8, .12, .08) : lamp < 1.5 ? vec3(1.9, 1.25, .1) : vec3(.1, 1.5, .95); float a0 = lamp < .5 ? 0. : lamp < 1.5 ? 2.7 : 4.0, a1 = lamp < .5 ? 2.7 : lamp < 1.5 ? 4.0 : 6.8;
          float on = smoothstep(a0, a0 + .08, T6) * (1. - smoothstep(a1 - .08, a1, T6)); float rr = length(vuv - .5) * 2.; float len = .55 + .45 * (1. - smoothstep(.0, 1., rr));
          col = lc * .11 * (.7 + .5 * len) + lc * on * (1.15 + .9 * len) * (.94 + .1 * flick); }
        if (!(stp || snd)) col *= vec3(.92, .8, .72);   // 真夜中：月明かりの冷たい青。松明の炎の光だけが暖かく足される
        for (int i = 0; i < 7; i++) { vec3 v = L[i].xyz - vl; float d = length(v); v /= d; float nd = max(dot(N, v), 0.); col += alb * (i < 4 ? tc : sigC * 1.5) * (nd + (gold ? pow(nd, 6.) * 1.5 : 0.)) * L[i].w * 1.3 / (1. + d * d * .22); }
        if (snd) col = alb * (.62 + .55 * dif) * ao;
        if (stp) { float tr = step(.7, N.z), dd = fract(vl.z / .3); float lip = (1. - tr) * smoothstep(.86, .99, dd);
          float jn = min(abs(fract(vl.x / .46 + floor(vl.z / .3) * .5) - .5), abs(fract(vl.y / .46 + floor(vl.z / .3) * .5) - .5)); float jnt = 1. - .12 * (1. - smoothstep(.0, .05, jn)) * tr;   // 段の上にも、床と同じレンガの目地
          col = alb * jnt * (tr * (.5 + .52 * smoothstep(-1.5, .0, vl.z - 3.6)) + (1. - tr) * (.07 + .1 * dd)) * (.8 + .2 * ao) + vec3(1., .86, .55) * lip * .55 + vec3(1., .88, .6) * tr * (1. - smoothstep(.0, .06, ed)) * .35; }
                if (stp || snd) { col *= vec3(1.08, .96, .8); for (int i = 0; i < 4; i++) { vec3 v = L[i].xyz - vl; float d = length(v); v /= d; col += alb * vec3(1.2, .66, .32) * (max(dot(N, v), 0.) * .7 + .3) * L[i].w * .55 / (1. + d * d * .45); } }
        if (vdk) col = vec3(.012, .03, .07) + vec3(.2, .55, 1.2) * glowK * (.07 + .22 * fbm(vec2(vl.y * 3. + time * .3, vl.z * 2.5 - time * .4)) * smoothstep(.0, 1.6, vl.z) * (1. - smoothstep(1.6, 2.3, vl.z)));
        float alpha = alp;
        if (obe || trk > .5) { float cov = 0.; vec2 fp = vec2(gl_FragCoord.x, scr.x * scr.y - gl_FragCoord.y) / scr.y; for (int i = 0; i < 14; i++) { if (float(i) < ncard) { vec4 rc = cardR[i]; vec2 dd2 = max(rc.xy - fp, fp - rc.zw); cov = max(cov, 1. - smoothstep(-6., 6., max(dd2.x, dd2.y))); } } alpha = alp * .96 * mix(1., obe ? .8 : .62, cov); }
        if (cap) col = vec3(.55, .92, 1.7) * (.85 + .3 * flick) * glowK + col * .15;
        { float rr = length(vwp), lf = (stp || snd) ? hp * 11.7 - rr : hz - vl.z, cf = (stp || snd) ? cq * 11.7 - rr : cz - vl.z;   // ホログラム：① 細い光の線が先に伸びる（階段・土台は真ん中から外へ／柱は土から上へ）② その後に色がじわじわ付く
          if (lf < 0.) discard; float solid = smoothstep(.0, 2.6, cf), fr = exp(-pow(lf / .08, 2.)) * (1. - solid);
          float ln = stp ? max(lnm, 1. - smoothstep(.0, .05, min(abs(fract(vl.x / .46 + floor(vl.z / .3) * .5) - .5), abs(fract(vl.y / .46 + floor(vl.z / .3) * .5) - .5)))) : lnm; ln *= .55 + .45 * (.5 + .5 * sin(time * 7. + vl.z * 9. + rr));
          col = mix(vec3(.35, 1.3, 2.2) * ln * 1.7, col, solid) + vec3(.6, 1.6, 2.4) * fr * 1.4; alpha = mix(clamp(ln, 0., 1.) * .95, alpha, solid); if (alpha < .03) discard; }
        gl_FragColor = vec4(col * alpha, alpha); }`, transparent: true });
  const geoZ = (g, z = 0, rz = 0) => { g.rotateX(Math.PI / 2); if (rz) g.rotateZ(rz); g.translate(0, 0, z); return g; };
  const box = (w, d, h, z) => new THREE.BoxGeometry(w, d, h).translate(0, 0, z + h / 2);
  const shadowT = (() => { const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d'), gr = g.createRadialGradient(64, 64, 6, 64, 64, 62); gr.addColorStop(0, 'rgba(0,0,0,.65)'); gr.addColorStop(.55, 'rgba(0,0,0,.3)'); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gr; g.fillRect(0, 0, 128, 128); return new THREE.CanvasTexture(c); })();
  const risers = [];
  const addRiser = (idx, parts, x, y, h, delay, dur, sc = 1) => { const g = new THREE.Group(), off = new THREE.Vector3(x, y, -h); const mats = [];
    const sh = new THREE.Mesh(new THREE.PlaneGeometry(2.2 * (sc > 1 ? OW : sc), 2.2 * (sc > 1 ? OW : sc)), new THREE.MeshBasicMaterial({ map: shadowT, transparent: true, depthWrite: false, opacity: 0 })); sh.position.set(x, y, .015); sh.renderOrder = -1; sh.visible = false; tableM.add(sh);
    for (const [geo, kind, trv, lampId] of parts) { if (sc > 1) geo.scale(OW, OW, sc); else if (idx > 7) { /* 崖はそのまま */ } else if (idx >= 4) geo.scale(OSW, OSW, 1); else geo.scale(sc, sc, sc); const m = stone(kind, off, trv || 0); if (lampId !== undefined) m.uniforms.lamp.value = lampId; if (sc > 1) m.uniforms.alp.value = 1; mats.push(m); g.add(new THREE.Mesh(geo, m)); }
    g.position.set(x, y, -h); g.visible = false; tableM.add(g); risers.push({ g, idx, h, off, mats, delay, dur, x, y, sh }); return g; };
  const rg = (w, d, h, z, dx = 0, dy = 0, rz = 0) => { const g = new THREE.BoxGeometry(w, d, h); if (rz) g.rotateZ(rz); return g.translate(dx, dy, z + h / 2); };
  // 岩の塊：球を岩のようにでこぼこにゆがめたもの（角ばった板にしない）。下半分は地面の下で切れる
  const rockGeo = (w, d, h, z, dx, dy, seed, rz = 0) => { const g = new THREE.IcosahedronGeometry(1, 3), p = g.attributes.position;
    for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), zz = p.getZ(i), n = Math.sin(x * 3.1 + seed) * Math.sin(y * 2.7 + seed * 1.7) * .2 + Math.sin(zz * 4.3 + seed * .7 + x * 2.) * .12 + Math.sin((x + y) * 7. + seed) * .06 + Math.sin(zz * 11. + x * 5. + seed) * .03, f = 1 + n; p.setXYZ(i, x * f, y * f, zz * f); }
    g.scale(w / 2, d / 2, h); if (rz) g.rotateZ(rz); g.translate(dx, dy, z); { const nm = new Float32Array(p.count * 3); for (let i = 0; i < p.count; i++) { const x = p.getX(i) - dx, y = p.getY(i) - dy, zq = p.getZ(i), nx = x / (w * w / 4), ny = y / (d * d / 4), nz = (zq - z) / (h * h), l = Math.hypot(nx, ny, nz) || 1; nm[i * 3] = nx / l; nm[i * 3 + 1] = ny / l; nm[i * 3 + 2] = nz / l; } g.setAttribute('normal', new THREE.BufferAttribute(nm, 3)); } return g; };
  // エジプトの柱（カルナック神殿のような太い円柱）：丸い台座・二段の足・ヒエログリフの浮き彫りの柱身・金の輪・パピルスの柱頭・平らな冠石。k＝大きさ、shaftKind＝柱身の石（10大・12小）
  const column = (k, shaftKind, bowl) => { const C = (rt, rb, h, z, kind, seg = 28) => [geoZ(new THREE.CylinderGeometry(rt * k, rb * k, h * k, seg, 1, false), (z + h / 2) * k), kind]; const P = [
    C(.6, .64, .16, 0, 9), C(.54, .58, .16, .16, 9), C(.48, .54, .1, .32, 9),                      // 丸い台座（三段）
    C(.42, .47, 2.55, .42, shaftKind, 32),                                                          // 太い柱身：全面にヒエログリフの浮き彫り
    C(.5, .5, .1, 2.97, 9), [geoZ(new THREE.CylinderGeometry(.47 * k, .47 * k, .05 * k, 28, 1, false), 3.06 * k), 3], C(.44, .46, .2, 3.07, 9),   // 柱身の上の帯・金の輪・首
    C(.8, .44, .78, 3.27, 11, 36),                                                                 // 開いたパピルスの柱頭
    C(.56, .56, .14, 4.05, 9, 28)];                                                                  // 冠石
    if (bowl) P.push([geoZ(new THREE.CylinderGeometry(.34 * k * 1.3, .2 * k * 1.3, .16 * k * 1.3, 14, 1, true), 4.2 * k + .08 * k * 1.3), 9]); return P; };
  const barrelOld = () => { const Cy = (rt, rb, h, z, kind, seg = 28) => [geoZ(new THREE.CylinderGeometry(rt, rb, h, seg, 1, false), z + h / 2), kind]; return [
    Cy(.34, .36, .92, 0, 18), Cy(.355, .355, .035, .2, 15), Cy(.355, .355, .035, .5, 15), Cy(.355, .355, .035, .76, 15), Cy(.35, .35, .05, .9, 15), Cy(.3, .3, .02, .93, 15, 24)]; };   // 赤さびのドラム缶（上は炎で焦げて黒い）
  const barrel = () => { const Cy = (rt, rb, h, z, kind, seg = 32) => [geoZ(new THREE.CylinderGeometry(rt, rb, h, seg, 1, false), z + h / 2), kind]; return [
    Cy(.3, .3, 1.14, 0, 18), Cy(.335, .335, .07, .2, 18), Cy(.335, .335, .07, .55, 18), Cy(.335, .335, .07, .9, 18), Cy(.325, .325, .07, 1.1, 14), Cy(.27, .27, .02, 1.15, 15, 24)]; };   // 赤さびの縦長のドラム缶（横の帯の凸・上のふち・炎で焦げた口）
  TP.forEach((p, i) => addRiser(i, barrel(), p[0], p[1], TOP_Z, i * 160, 1100, TS));   // サブ：道の脇のドラム缶（上にオレンジの炎）
  const stopT = (() => { const c = document.createElement('canvas'); c.width = c.height = 512; const g = c.getContext('2d'); const SR = +(new URLSearchParams(location.search).get('sr') || 67.5); g.translate(256, 256); g.rotate(SR * Math.PI / 180); g.scale(SR >= 1000 ? -1 : 1, 1); g.translate(-256, -256); g.fillStyle = '#c4161c'; g.fillRect(-256, -256, 1024, 1024);
    g.strokeStyle = '#fff'; g.lineWidth = 16; g.beginPath(); for (let k = 0; k < 8; k++) { const a = (k + .5) / 8 * Math.PI * 2, x = 256 + Math.cos(a) * 222 * 1.0824 * .92, y = 256 + Math.sin(a) * 222 * 1.0824 * .92; k ? g.lineTo(x, y) : g.moveTo(x, y); } g.closePath(); g.stroke();
    g.fillStyle = '#fff'; g.font = '900 150px "Arial Black","Yu Gothic",sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('STOP', 256, 262);
    let rs = 91; const rr = () => (rs = (rs * 16807) % 2147483647) / 2147483647; g.setTransform(1, 0, 0, 1, 0, 0);
    g.globalAlpha = .14; g.fillStyle = '#7a6a5a'; g.fillRect(0, 0, 512, 512);   // 色あせ（くすんだ赤）
    for (let k = 0; k < 70; k++) { g.globalAlpha = .2 + rr() * .4; g.fillStyle = rr() < .6 ? '#6b3514' : '#8a4a1c'; const x = rr() * 512, y = rr() < .5 ? 380 + rr() * 132 : rr() * 512, r = 6 + rr() * 34; g.beginPath(); g.ellipse(x, y, r, r * (.4 + rr() * .6), rr() * 3, 0, 7); g.fill(); }   // 錆
    for (let k = 0; k < 40; k++) { g.globalAlpha = .5; g.fillStyle = '#d8d0c0'; g.fillRect(rr() * 512, rr() * 512, 3 + rr() * 30, 2 + rr() * 5); }   // 白い塗りのはげ
    [[150, 170], [320, 120], [385, 300], [210, 360]].forEach(([x, y]) => { g.globalAlpha = .9; g.fillStyle = '#1a1210'; g.beginPath(); g.arc(x, y, 9, 0, 7); g.fill(); g.globalAlpha = .7; g.strokeStyle = '#cfc6b8'; g.lineWidth = 3; g.beginPath(); g.arc(x, y, 13, 0, 7); g.stroke(); });   // 弾の跡
    g.globalAlpha = .35; g.fillStyle = '#000'; g.beginPath(); g.moveTo(60, 440); g.lineTo(180, 360); g.lineTo(200, 380); g.lineTo(90, 470); g.fill(); g.globalAlpha = 1;   // へこみの影
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; })();
  stoneU.stopT = { value: stopT };
  const lampList = [];   // 信号の光の玉（赤→黄→青）：{ sprite, idx, id }
  const signalTower = (i, idx) => { const fw = i === 0 ? 1 : -1, P = [], ox = fw * .95, TL = 42 * Math.PI / 180;   // 黒い鉄の柱＋内側へ横に張り出した灯りの箱（灯りは手前・上向き＝上から見ても赤・黄・青の丸が見える）
    const Cy = (rt, rb, h, z, kind, seg = 28) => [geoZ(new THREE.CylinderGeometry(rt, rb, h, seg, 1, false), z + h / 2), kind];
    const B = (w, d, h, x, y, z) => new THREE.BoxGeometry(w, d, h).translate(x, y, z + h / 2);
    P.push(Cy(.5, .56, .14, 0, 17, 8), Cy(.36, .44, .26, .14, 17, 8), Cy(.17, .2, 3.15, .4, 15, 20), Cy(.24, .24, .08, .95, 15), Cy(.22, .22, .06, 2.2, 15));   // 台座・黒い鉄の柱
    P.push([B(Math.abs(ox) + .25, .16, .16, ox / 2, 0, 3.36), 15, 1]);   // 柱の上から内側へ張り出す腕
    const ZC = 3.62, HW = 1.8, HD = .46, HH = .7, tilt = g => g.rotateX(-TL).translate(ox, 0, ZC);   // 箱：幅2.0（横長）・手前向きに上へ傾ける
    P.push([tilt(B(HW, HD, HH, 0, 0, -HH / 2)), 15, 1], [tilt(B(HW + .12, HD + .1, .08, 0, 0, HH / 2 - .02)), 15, 1]);   // 筐体・屋根
    [0, 1, 2].forEach(k => { const lx = (k - 1) * .56, lg = new THREE.CylinderGeometry(.25, .25, .12, 28); lg.translate(lx, -(HD / 2 + .01), 0); tilt(lg); P.push([lg, 16, 0, k]);   // 灯り（大きい丸）：赤・黄・青の順に横へ
      const hd = B(.6, .26, .05, lx, -(HD / 2 + .13), .3); tilt(hd); P.push([hd, 15, 1]);   // ひさし
      const hp = new THREE.Vector3(lx, -(HD / 2 + .08), 0).applyAxisAngle(new THREE.Vector3(1, 0, 0), -TL); lampList.push({ idx, id: k, x: (hp.x + ox) * OSW, y: hp.y * OSW, z: hp.z + ZC }); });
    return P; };
  const stopSign = i => { const P = [], fw = i === 0 ? 1 : -1, TL = 34 * Math.PI / 180, Cy = (rt, rb, h, z, kind, seg = 24) => [geoZ(new THREE.CylinderGeometry(rt, rb, h, seg, 1, false), z + h / 2), kind];
    P.push(Cy(.48, .54, .14, 0, 17, 8), Cy(.34, .42, .26, .14, 17, 8), Cy(.13, .15, 2.3, .4, 15, 16), Cy(.2, .2, .08, 1.0, 15, 16));   // 台座・鉄の柱
    const RD = 1.05, ZC = 2.85; const sg = new THREE.CylinderGeometry(RD, RD, .12, 8); sg.rotateY(Math.PI / 8); sg.rotateX(-TL); sg.translate(0, 0, ZC); P.push([sg, 20, 1]);   // 赤い八角形の「STOP」：手前・上向きに傾ける
    const bk = new THREE.BoxGeometry(.2, .2, .5).translate(0, .16, ZC - .12); P.push([bk, 15, 1]); const K = innerWidth < 700 ? .5 : .6, lean = fw * .12; P.forEach((e, n) => { if (n >= 2) e[0].rotateZ(lean * (n === 2 ? 1.4 : 1)); e[0].scale(K, K, K); });   // 小さく低く。柱は少し曲がり、標識は傾く
    return P; };
  const NW = innerWidth < 700; OP.forEach((p, i) => addRiser(4 + i, stopSign(i), p[0] * (NW ? .88 : 1), p[1], OB_H, 0, 4400, 1));         // メイン：中央UI左右の向かい合う信号機のタワー
  { const sp = new THREE.SpriteMaterial({ map: (() => { const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'), r = g.createRadialGradient(32, 32, 0, 32, 32, 32); r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(.3, 'rgba(255,255,255,.45)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(0, 0, 64, 64); return new THREE.CanvasTexture(c); })(), blending: THREE.AdditiveBlending, depthWrite: false, transparent: true });
    for (const l of lampList) { l.sprite = new THREE.Sprite(sp.clone()); l.sprite.material.color.set(l.id === 0 ? 0xff2a18 : l.id === 1 ? 0xffc21a : 0x22ffc0); l.sprite.position.set(l.x, l.y, l.z); l.sprite.scale.set(1.7, 1.7, 1); l.sprite.visible = false; l.sprite.renderOrder = 8; risers.find(r => r.idx === l.idx).g.add(l.sprite); } }
  // フィールドオブジェクト（崖）：層のある岩肌の岩山。PCは盤の左右、スマホ幅は画面の上の角（左右が画面に入らないため）
  { const BHh = BH, TPtop = Math.max(...TP.map(q => q[1])), narrow = TX < 3.1, BACK = +(new URLSearchParams(location.search).get('back') ?? 2.2);
    const cl = (idx, x, y, parts, h, delay) => addRiser(idx, parts, x, y, h, delay, 2600, 1);
    if (false) { const XC = TX + 1.95;   // 崖は盤（置き場・山札・EX）の外側：置き場・LPの枠にかぶらない
      cl(8, -XC, 0, [[rockGeo(1.25, BHh + 2.2, 1.7, 0, 0, 0, 1.3), 7], [rockGeo(1.2, BHh * .6, 1.5, 1.2, -.1, .7, 4.1), 7], [rockGeo(1.0, BHh * .5, 1.2, 1.4, -.15, -.9, 7.7), 7], [rockGeo(.8, 1.3, .8, .2, .8, 1.8, 2.2), 7]], 3.4, 0);
      cl(9, XC, 0, [[rockGeo(1.25, BHh + 2.2, 1.8, 0, 0, 0, 5.3), 7], [rockGeo(1.2, BHh * .6, 1.4, 1.3, .1, -.6, 8.1), 7], [rockGeo(1.0, BHh * .5, 1.3, 1.5, .15, .9, 3.3), 7], [rockGeo(.8, 1.3, .8, .2, -.8, -1.8, 9.2), 7]], 3.6, 200);
    } else if (false) { const X = TX + .15, Y = TPtop + .9 + BACK;   // スマホ幅：奥の左右の角に岩山
      cl(8, -X, Y, [[rockGeo(2.0, 1.8, 1.7, 0, 0, 0, 1.3), 7], [rockGeo(1.2, 1.2, 1.6, 1.1, .1, .1, 4.1), 7], [rockGeo(.9, .9, 1.2, .2, .9, -.7, 6.2), 7]], 3.2, 0);
      cl(9, X, Y, [[rockGeo(2.0, 1.8, 1.8, 0, 0, 0, 5.3), 7], [rockGeo(1.2, 1.2, 1.5, 1.2, -.1, .1, 8.1), 7], [rockGeo(.9, .9, 1.1, .2, -.9, -.7, 3.3), 7]], 3.4, 200); }
    // 奥（相手側）：道が途切れる崖の縁。壊れた柵・「危険」の看板・崩れた路面のかけら（相手の手札にかぶらない所まで後ろ）
    { const P = []; let sd = 7741; const rnd = () => { sd = (sd + 0x6D2B79F5) | 0; let t = Math.imul(sd ^ (sd >>> 15), 1 | sd); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
      const B = (w, d, h, x, y, z, lx = 0, ly = 0, rz = 0) => { const g = new THREE.BoxGeometry(w, d, h).translate(0, 0, h / 2); if (lx) g.rotateX(lx); if (ly) g.rotateY(ly); if (rz) g.rotateZ(rz); return g.translate(x, y, z); };
      const XS = [-3.9, -3.2, -2.5, -1.8, -1.1, -.4, .3, 1.0, 1.7, 2.4, 3.1, 3.8];
      XS.forEach((x, i) => { if (i >= 4 && i <= 7 || i === 9) return; const lean = (rnd() - .5) * (i % 3 === 0 ? .7 : .22); P.push([B(.1, .1, .66 - (i % 4 === 1 ? .2 : 0), x, 0, 0, lean, 0), 14]);   // 柵の柱（抜けたり、傾いたりしている）
        const nx = XS[i + 1]; if (nx !== undefined && i !== 3 && i !== 8 && i !== 10) { const L = nx - x - .08; P.push([B(L, .05, .09, (x + nx) / 2, 0, .4 - (i % 2 ? .1 : 0), 0, (i % 5 === 2) ? .5 : (rnd() - .5) * .05), 14]); } });
      P.push([B(.7, .05, .09, -3.0, .06, .06, 0, -.16), 14], [B(.7, .05, .09, 2.85, .12, .05, 0, .2, .3), 14]);   // 落ちた横木
      [[-2.9, .28, .5, 0, .4], [-3.7, .12, .42, .3, 1.2], [3.0, .3, .6, -.2, .7], [3.7, .2, .5, .5, 2.2]].forEach(([x, y, w, r1, r2]) => P.push([B(w, .4, .14, x, -y, -.04, r1 * .3, 0, r2), 17]));   // 崩れた路面のかけら
      const sign = (x, w, lean) => { P.push([B(.08, .08, .8, x, 0, 0, lean * .5, 0), 14]); P.push([B(w, .05, w * .7, x, -.03, .55, 0, 0, lean), 19]); };   // 「危険」の看板
      sign(-3.3, .95, .12); sign(3.2, .85, -.1);
      [[-2.7, -.12, .16, .4], [-3.5, -.2, .1, 1.3], [2.8, -.1, .14, 2.2], [3.6, -.16, .11, .6], [-3.0, .32, .13, 5.0], [3.1, .4, .1, 2.7], [-3.8, .6, .12, 1.7], [3.9, .7, .09, .2]].forEach(([x, y, r, sd2]) => P.push([rockGeo(r * 2, r * 1.8, r * 1.4, 0, x, y, sd2), 7]));   // 縁に落ちかけた小石と、崖の下へ落ちた石
      cl(10, 0, YC, P, 1.4, 400); } }

  // ---------- 崖の下：相手の半分は一段低い森の地面（立体）。低い地面の面・切り立つ岩の斜面・立体の木 ----------
  const LOWD = 2.0, RUN = LOWD - .02;
  const lowG = new THREE.Mesh(new THREE.PlaneGeometry(700, 700), new THREE.ShaderMaterial({ uniforms: { hp: holoHp, time: U.time, xp: { value: 5.6 } }, transparent: false, depthWrite: false, depthTest: false,
    vertexShader: 'varying vec2 vp; void main(){ vp = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: `varying vec2 vp; uniform float hp, time, xp; ${NOISE}
      void main(){ vec2 p = vp; float hf = hp * 11.7 - length(p); if (hf < 0.) discard;
        float g = fbm(p * .6), g2 = fbm(p * 2.6 + 3.), g3 = noise(p * 30.);
        vec3 soil = mix(vec3(.16, .09, .06), vec3(.27, .15, .09), g2), grass = mix(vec3(.06, .13, .05), vec3(.17, .29, .08), g3 * .5 + g2 * .5);
        vec3 c = mix(soil, grass, smoothstep(.4, .62, g));                                          // 土と草
        vec2 cid = floor(p * 4.5), lf = fract(p * 4.5) - .5; float lh = hash(cid);
        float leaf = step(.58, lh) * smoothstep(.24, .1, length(lf * vec2(1., 1.7)));                 // 落ち葉
        c = mix(c, mix(vec3(.62, .26, .07), vec3(.72, .5, .12), hash(cid + 3.)) * .8, leaf * .85);
        float rt = smoothstep(.05, .0, abs(fbm(p * 1.8 + 7.) - .5)) + smoothstep(.04, .0, abs(fbm(p * 3.3 + 2.) - .5)) * .6;   // 木の根
        c = mix(c, vec3(.07, .045, .03), clamp(rt, 0., 1.) * .85);
        c *= 1. - .5 * smoothstep(.45, .72, fbm(p * .9 + 11.));                                      // 梢の影
        float d = max(abs(p.x) - xp, p.y - .3); c *= mix(.35, 1., smoothstep(.6, 4., d));              // 崖の下は暗い
        float hz = smoothstep(2., 16., p.y + abs(p.x) * .25); c = mix(c * 1.5, vec3(.4, .46, .64), hz * .5 + .1);   // 青みの霞
        vec3 sky = mix(vec3(1., .72, .42), vec3(.5, .26, .5), smoothstep(18., 30., p.y)); c = mix(c, sky, smoothstep(15., 22., p.y));
        c += vec3(1., .5, .2) * exp(-pow(hf / .15, 2.)) * 1.2; gl_FragColor = vec4(c, 1.); }` }));
  lowG.position.z = -LOWD; lowG.renderOrder = -12; lowG.frustumCulled = false; lowG.visible = false; tableG.add(lowG);
  const slopeG = (() => { const pos = [], nor = [], uv = []; const Q = (a, b, c, d, nx, ny, nz) => { for (const v of [a, b, c, a, c, d]) { pos.push(...v); nor.push(nx, ny, nz); uv.push(0, 0); } };
    const XT = 5.6 - .5, YT = .3 - .5, W = 2 + 0, r = .7071;
    Q([-XT - RUN, YT, -.02], [XT + RUN, YT, -.02], [XT + RUN, YT + RUN, -LOWD], [-XT - RUN, YT + RUN, -LOWD], 0, r, r);           // 手前から見て奥へ落ちる斜面
    Q([XT, -16, -.02], [XT, YT + 1, -.02], [XT + RUN, YT + 1, -LOWD], [XT + RUN, -16, -LOWD], r, 0, r);                              // 右
    Q([-XT, YT + 1, -.02], [-XT, -16, -.02], [-XT - RUN, -16, -LOWD], [-XT - RUN, YT + 1, -LOWD], -r, 0, r);                           // 左
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms: { hp: holoHp }, side: THREE.DoubleSide, depthWrite: true, depthTest: true,
      vertexShader: 'varying vec3 vw, nn; void main(){ vw = position; nn = normal; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
      fragmentShader: `varying vec3 vw, nn; uniform float hp; ${NOISE}
        void main(){ float hf = hp * 11.7 - length(vw.xy); if (hf < 0.) discard; float zz = vw.z, u = (vw.x + vw.y) * 1.4;
          float k = fract(zz * 2.6 + fbm(vec2(u * .5, zz * 1.5)) * 1.4 + hash(vec2(floor(zz * 2.6 + fbm(vec2(u * .5, zz * 1.5)) * 1.4), 1.)) );
          float lay = floor(zz * 2.6 + fbm(vec2(u * .5, zz * 1.5)) * 1.4); float hh = hash(vec2(lay, 4.));
          vec3 rc = mix(mix(vec3(.13, .05, .05), vec3(.7, .32, .15), hh), mix(vec3(.95, .72, .5), vec3(.36, .13, .1), hash(vec2(lay, 9.))), step(.55, hh));   // 層のある岩肌（暗い赤・黄土・明るい砂岩）
          rc *= .75 + .5 * noise(vec2(u * 9., zz * 7.)); rc *= 1. - .6 * smoothstep(.04, .0, abs(fract(zz * 2.6 + fbm(vec2(u * .5, zz * 1.5)) * 1.4) - .02));   // 層の境目の影
          rc *= 1. - .55 * smoothstep(.05, .0, abs(fbm(vec2(u * 6., zz * .5)) - .5));                                                          // たてのひび
          float soil = smoothstep(-.3, -.14, zz); rc = mix(rc, mix(vec3(.13, .075, .05), vec3(.28, .2, .14), noise(vec2(u * 20., zz * 20.))) * (.6 + .6 * hash(floor(vec2(u * 16., zz * 16.)))), soil);   // 割れたアスファルトの下の土
          rc *= mix(.35, 1., smoothstep(-2., -.5, zz));
          vec3 N = normalize(nn); float dif = max(dot(N, normalize(vec3(-.8, .3, .32))), 0.); rc *= (vec3(.36, .22, .34) + vec3(2.1, .95, .42) * dif) * 1.15;
          gl_FragColor = vec4(rc, 1.); }` }));
    m.renderOrder = -11; m.frustumCulled = false; m.visible = false; tableG.add(m); return m; })();
  { let sd = 5151; const rnd = () => { sd = (sd + 0x6D2B79F5) | 0; let t = Math.imul(sd ^ (sd >>> 15), 1 | sd); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
    const merge = arr => { const ps = [], ns = [], us = []; for (const g0 of arr) { const g = g0.index ? g0.toNonIndexed() : g0; ps.push(...g.attributes.position.array); ns.push(...g.attributes.normal.array); us.push(...g.attributes.uv.array); }
      const m = new THREE.BufferGeometry(); m.setAttribute('position', new THREE.Float32BufferAttribute(ps, 3)); m.setAttribute('normal', new THREE.Float32BufferAttribute(ns, 3)); m.setAttribute('uv', new THREE.Float32BufferAttribute(us, 2)); return m; };
    const spots = [], XT2 = 5.1 + RUN, TOPY = BH / 2 + .3;
    const tryAdd = (x0, x1, y0, y1, n) => { for (let k = 0; k < n; k++) { const x = x0 + rnd() * (x1 - x0), y = y0 + rnd() * (y1 - y0); if (spots.every(s => Math.hypot(s[0] - x, s[1] - y) > .95)) spots.push([x, y, .48 + rnd() * .22]); } };
    tryAdd(-10, 10, TOPY, TOPY + 7, 90);                                    // 相手の手札の向こう：奥の森
    tryAdd(TX + .5, 11, .3 + 1.9, TOPY, 60); tryAdd(-11, -TX - .5, .3 + 1.9, TOPY, 60);   // 崖の下の左右
    tryAdd(XT2 + .8, 12, -7, 2.4, 50); tryAdd(-12, -XT2 - .8, -7, 2.4, 50);                // 崖の横の下
    const Fg = [], Tg = [];
    for (const [x, y, sc] of spots) { const z0 = -LOWD; Tg.push(geoZ(new THREE.CylinderGeometry(.07 * sc, .11 * sc, .9 * sc, 6), z0 + .45 * sc).translate(x, y, 0));
      for (let k = 0; k < 4; k++) { const r = (.7 - .14 * k) * sc, h = 1.05 * sc; Fg.push(geoZ(new THREE.CylinderGeometry(0, r, h, 7), z0 + (.55 + .62 * k) * sc + h / 2).translate(x + (rnd() - .5) * .06, y + (rnd() - .5) * .06, 0)); } }
    if (spots.length) { addRiser(11, [[merge(Fg), 21], [merge(Tg), 22]], 0, 0, LOWD * .8, 200, 2600, 1); const rr = risers[risers.length - 1]; rr.sh.visible = false; }
  }
  // ---------- 盤の四方から外へ下りる石の階段（盤を高い台に見せる）：盤と同じ座標・同じ組（tableM）に付く ----------
  const stairG = new THREE.Group(), stairMats = [], stairMat = stone(4, new THREE.Vector3(0, 0, .3 * 12)); stairMats.push(stairMat); stairG.visible = false; tableG.add(stairG); let lastZB = 0, stairKey = '', lastStair = 0, lastCards = 0;
  const stairDecor = new THREE.Group(); stairDecor.visible = false; stairG.add(stairDecor); const sandMat = stone(5, new THREE.Vector3(0, 0, 3.4)); stairMats.push(sandMat);
  const groundU = { hp: holoHp, cq: holoCq, ro: { value: new THREE.Vector2(5, 5) }, alp: { value: 0 } };
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(40, 40), new THREE.ShaderMaterial({ uniforms: groundU, transparent: true, depthWrite: true,
    vertexShader: 'varying vec2 vp; void main(){ vp = position.xy; gl_Position = projectionMatrix * viewMatrix * modelMatrix * vec4(position, 1.); }',
    fragmentShader: `varying vec2 vp; uniform vec2 ro; uniform float alp, hp, cq; ${NOISE}
      void main(){ vec2 q = max(abs(vp) - ro, 0.); float dist = length(q); float a = (1. - smoothstep(.0, 2.6, dist)) * alp * smoothstep(.0, 2.6, cq * 11.7 - length(vp)); float g1 = fbm(vp * 1.7), rp = sin(vp.x * 6. + vp.y * 2. + g1 * 7.) * .5 + .5;
        vec3 c = mix(vec3(.17, .16, .18), vec3(.34, .31, .32), g1 * .7 + rp * .1 + noise(vp * 18.) * .15) * (.8 + .15 * smoothstep(.0, 2., dist)) * vec3(1.25, .95, .8); gl_FragColor = vec4(c * a, a); }` })); ground.renderOrder = -2; ground.visible = false; ground.frustumCulled = false; stairG.add(ground); stairMats.push({ uniforms: groundU });
  const brickU = { L: lightU, tc: tcU, sigC: sigCU, hp: holoHp, cq: holoCq, time: U.time, bb: { value: new THREE.Vector4(0, 0, 8, 8) }, pl: { value: new THREE.Vector4(0, 0, 3.6, .9) }, Z: { value: Array.from({ length: 32 }, () => new THREE.Vector4(0, 0, 0, 0)) }, alp: { value: 0 } };
  const brick = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.ShaderMaterial({ uniforms: brickU, transparent: true, depthWrite: true,
    vertexShader: 'varying vec2 vp; uniform vec4 bb; void main(){ vp = bb.xy + position.xy * bb.zw; gl_Position = projectionMatrix * viewMatrix * modelMatrix * vec4(position.xy * bb.zw / vec2(1.) / bb.zw * vec2(1.), 0., 1.); }',
    fragmentShader: `varying vec2 vp; uniform vec4 bb, pl, Z[32], L[7]; uniform vec3 tc, sigC; uniform float alp, hp, cq, time; ${NOISE} ${EDGEFN}
      void main(){ vec2 p = vp; float row = floor(p.y / .62 + fbm(p * .35) * .8); float bxv = p.x / .95 + row * .37 + hash(vec2(row, 2.)) * .9; vec2 id = vec2(floor(bxv), row); vec2 f = vec2(fract(bxv), fract(p.y / .62 + fbm(p * .35) * .8));
        float md = min(min(f.x, 1. - f.x) * .95, min(f.y, 1. - f.y) * .62) * 1.3; float mortar = smoothstep(.0, .03, md); float bh = hash(id); float gr = fbm(p * 5.) * .6 + noise(p * 24.) * .25;
        vec3 c; { float grn = noise(p * 70.) * .5 + noise(p * 24.) * .5; c = mix(vec3(.09, .09, .1), vec3(.2, .19, .2), fbm(p * 2.2) * .6 + grn * .4);
          float cl = (1. - smoothstep(.05, .085, abs(p.x))) * step(.0, sin(p.y * 2.6 - .3)) + (1. - smoothstep(.04, .07, abs(abs(p.x) - 3.))) * step(.0, sin(p.y * 2.6 - .3)), wear = smoothstep(.25, .7, fbm(p * 6. + 2.)); c = mix(c, vec3(.9, .86, .78) * (.7 + .3 * grn), clamp(cl, 0., 1.) * (1. - .45 * wear));
          float sk = 0.; for (int k = 0; k < 2; k++) { float off = (k == 0 ? -1. : 1.) * .62 + sin(p.y * .32 + float(k) * 2.) * .5 + sin(p.y * .8) * .12; sk += smoothstep(.13, .04, abs(p.x - off)) * (.55 + .45 * fbm(vec2(p.y * 2.4, float(k) * 7.))); }
          c *= 1. - .5 * clamp(sk, 0., 1.); c *= 1. - .45 * smoothstep(.02, .0, abs(fbm(p * 2.1 + 3.) - .5)); }
        float eJ = p.y - edgeY(p.x), zd0 = 0.; if (eJ > 0.) discard;
        c *= 1. - .5 * smoothstep(.05, .0, abs(eJ + .2 + .06 * sin(p.x * 9.))) * smoothstep(.0, -.04, eJ);   // 道の縁の割れ目
        float zd = 0.; for (int i = 0; i < 32; i++) { vec2 d = max(abs(p - Z[i].xy) - Z[i].zw, 0.); zd = max(zd, (1. - smoothstep(.0, .1, length(d))) * step(.01, Z[i].z)); } c *= 1. - .42 * zd;
        float ed2 = min(bb.z * .5 - abs(p.x - bb.x), bb.w * .5 - abs(p.y - bb.y)); c *= .72 + .28 * smoothstep(.0, .6, ed2);   // 盤のふちは、段の影で少し暗く（床から階段へ自然につなぐ）
        vec2 q = abs(p - (pl.xy + vec2(0., -.3))) - pl.zw * .5; float sd = length(max(q, 0.)) + min(max(q.x, q.y), 0.); c *= 1. - .78 * (1. - smoothstep(-.1, .7, sd));
        if (eJ <= 0.) { vec3 c0 = c; c = c0 * vec3(1.2, .8, .62) * 2.1; for (int i = 0; i < 6; i++) { float d = length(vec3(p, 0.) - L[i].xyz); c += c0 * (i < 4 ? vec3(1.2, .66, .32) : sigC * 2.6) * L[i].w * .4 / (1. + d * d * .55); } }   // 酷暑の昼：床は明るく熱い。灯籠のまわりは橙
        float hf = hp * 11.7 - length(vp), cf = cq * 11.7 - length(vp); if (hf < 0.) discard; float solid = smoothstep(.0, 2.6, cf), fr = exp(-pow(hf / .08, 2.)) * (1. - solid); float ln = (1. - mortar) * (.55 + .45 * (.5 + .5 * sin(time * 7. + length(vp))));
        c = mix(vec3(.35, 1.3, 2.2) * ln * 1.7, c, solid) + vec3(.6, 1.6, 2.4) * fr * 1.4; float aa = mix(clamp(ln, 0., 1.) * .95, alp, solid); if (aa < .03) discard;
        gl_FragColor = vec4(c * aa, aa); }` })); { let zi = 0; for (const [e, rc] of zoneFlat) { if (!e.dataset || !(e.dataset.zone || e.dataset.pile) || zi >= 32) continue; const l = toLocal(rc); if (Math.abs(l.y) > 3.4) continue; brickU.Z.value[zi++].set(l.x, l.y, l.w / 2, l.h / 2); } }
  brick.renderOrder = -9; brick.material.depthTest = false; brick.frustumCulled = false; brick.visible = false; tableG.add(brick);
  const buildStairs = () => {   // 盤の外わく：その時の置き場を、盤を平らにして測り直す（大きさはぶれるので、中心と間隔の比で決める）
    const t = board.style.transform, tr0 = board.style.transition; board.style.transition = 'none'; board.style.transform = 'none'; const rs = new Map(); for (const z of root.querySelectorAll('#board [data-zone], #board [data-pile]')) rs.set(z, z.getBoundingClientRect()); board.style.transform = t; void board.offsetWidth; board.style.transition = tr0;
    let mx = 0, my = 0, cp = 1.16, rp = 1.45, m0 = null, m1 = null, s0 = null;
    for (const [e, rc] of rs) { const dz = e.dataset.zone, l = toLocal(rc); if (Math.abs(l.y) > 3.3 || Math.abs(l.x) > 4) continue; mx = Math.max(mx, Math.abs(l.x) + l.w / 2); my = Math.max(my, Math.abs(l.y) + l.h / 2); if (dz === '0:mz:0') m0 = l; if (dz === '0:mz:1') m1 = l; if (dz === '0:st:0') s0 = l; }
    if (m0 && m1) cp = Math.abs(m1.x - m0.x); if (m0 && s0) rp = Math.abs(s0.y - m0.y);
    { const pl = ['0:deck', '1:deck', '0:extra', '1:extra'].map(pileAt).filter(Boolean); if (pl.length === 4) { mx = Math.max(...pl.map(l => Math.abs(l.x) + l.w / 2)); my = Math.max(...pl.map(l => Math.abs(l.y) + l.h / 2)); } }   // 山札・EXの置き場（塔と同じ元の値）が取れるなら、それで外わくを決める
    const x0 = -mx, x1 = mx, y0 = -my, y1 = my, key = [x1, y1].map(v => v.toFixed(2)).join(); if (key === stairKey || !(x1 > .5)) return; stairKey = key;
    for (const c of [...stairG.children]) if (c.userData.slab) { stairG.remove(c); c.geometry.dispose(); }
    const M = .1, D = .55, DH = .22, NS = 0, mat = stairMat;
    const occ = new THREE.Mesh(new THREE.PlaneGeometry(11.2, EDGE - .5 + 14).translate(0, (EDGE - .5 - 14) / 2, 0), new THREE.MeshBasicMaterial({ colorWrite: false })); occ.renderOrder = -3; occ.userData.slab = 1; stairG.add(occ);   // 盤の面（見えない・奥行きだけ）：盤より下の壁を隠す
    const slab = (xa, xb, ya, yb, zt) => { const m = new THREE.Mesh(new THREE.BoxGeometry(xb - xa, yb - ya, zt + NS * DH + .3).translate((xa + xb) / 2, (ya + yb) / 2, (zt - NS * DH - .3) / 2), mat); m.userData.slab = 1; stairG.add(m); };
    brick.position.set(0, 0, 0); brickU.bb.value.set((x0 + x1) / 2, (y0 + y1) / 2, x1 - x0 + 2 * M, y1 - y0 + 2 * M); brick.scale.set(x1 - x0 + 2 * M, y1 - y0 + 2 * M, 1);
    for (const c of [...stairDecor.children]) { stairDecor.remove(c); c.geometry.dispose(); }
    { let sd = 20260101; const rnd = () => { sd = (sd + 0x6D2B79F5) | 0; let t = Math.imul(sd ^ (sd >>> 15), 1 | sd); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };   // 同じ並びになるよう種を決めた乱数：場所ごとに埋まり方が違う
      const groundZ = -(NS * DH + .3) + .01; ground.position.set(0, 0, groundZ); groundU.ro.value.set(x1 + M + NS * D, y1 + M + NS * D); ground.scale.set(1, 1, 1);
      for (let sdI = 0; sdI < 4; sdI++) { const horiz = sdI < 2, sg = sdI % 2 ? 1 : -1, n = 5 + Math.floor(rnd() * 4);
        for (let k = 0; k < n; k++) { const d = M + rnd() * NS * D * (rnd() < .3 ? 1 : .8), ex = (horiz ? (x1 - x0) : (y1 - y0)) / 2 + NS * D, t = (rnd() * 2 - 1) * ex, big = rnd() < .25, r1 = (big ? .7 + rnd() * .8 : .3 + rnd() * .45), r2 = (big ? .4 + rnd() * .3 : .2 + rnd() * .25), hz = .025 + rnd() * (big ? .06 : .04);
          const stepI = Math.min(NS - 1, Math.floor((d - M) / D)), zc = -(stepI + 1) * DH - .02;
          const g = new THREE.SphereGeometry(1, 18, 10); g.scale(horiz ? r1 : r2, horiz ? r2 : r1, hz);
          const m = new THREE.Mesh(g, sandMat); m.position.set(horiz ? t : sg * ((x1 - x0) / 2 + d), horiz ? sg * ((y1 - y0) / 2 + d) : t, zc); stairDecor.add(m); } } }
    for (let i = 0; i < NS; i++) { const a = M + i * D, b = a + D, zt = -(i + 1) * DH;   // 内側ほど高い。各段は四方の帯（角は上下の帯がふさぐ）
      slab(x0 - b, x1 + b, y1 + a, y1 + b, zt); slab(x0 - b, x1 + b, y0 - b, y0 - a, zt); slab(x0 - b, x0 - a, y0 - a, y1 + a, zt); slab(x1 + a, x1 + b, y0 - a, y1 + a, zt); } };

  // ---------- 粒（風に流れる砂・松明の火の粉） ----------
  const dotT = (() => { const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'); const r = g.createRadialGradient(32, 32, 0, 32, 32, 32); r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(.35, 'rgba(255,255,255,.5)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(0, 0, 64, 64); return new THREE.CanvasTexture(c); })();
  const dustU = { time: U.time, D: U.D, dens: { value: look.dust }, L: lightU, tc: { value: new THREE.Vector3(1.2, .78, .34) }, map: { value: dotT }, px: { value: ratio } };
  const dust = (() => { const N = 320, pos = new Float32Array(N * 3), rnd = new Float32Array(N * 4); for (let i = 0; i < N; i++) rnd.set([Math.random(), Math.random(), Math.random(), Math.random()], i * 4);
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setAttribute('r', new THREE.BufferAttribute(rnd, 4));
    const m = new THREE.Points(geo, new THREE.ShaderMaterial({ uniforms: dustU, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      vertexShader: `attribute vec4 r; uniform float time, D, dens, px; uniform vec3 tc; uniform vec4 L[7]; varying float a; varying vec3 c;
        void main(){ vec3 p; float ember = step(.7, r.w);
          if (ember > .5) { int k = int(floor(r.z * 3.999)); vec4 l = L[k]; float tt = fract(time * (.12 + r.x * .1) + r.y); p = l.xyz + vec3(sin(tt * 6. + r.y * 30.) * .28 * tt, cos(r.x * 10. + tt * 4.) * .12, tt * 2.4); a = l.w * (1. - tt) * smoothstep(0., .08, tt) * dens; c = tc * 1.5 + vec3(.2); gl_PointSize = (6. + r.x * 6.) * px * (1. - tt * .6); }
          else { float t = time * (.07 + r.z * .1) + r.y * 7.; p = vec3((fract(r.x + t) - .5) * 24., (r.y - .5) * 26., .04 + r.z * .5 + sin(time * 1.3 + r.w * 40.) * .05); a = D * dens * .5 * (.6 + .4 * sin(time * 3. + r.x * 50.)); c = vec3(.85, .68, .48); gl_PointSize = (3. + r.z * 4.) * px; }
          gl_Position = projectionMatrix * viewMatrix * modelMatrix * vec4(p, 1.); }`,
      fragmentShader: `uniform sampler2D map; varying float a; varying vec3 c; void main(){ gl_FragColor = vec4(c, texture2D(map, gl_PointCoord).a * a * .8); }` }));
    m.frustumCulled = false; m.renderOrder = 3; return m; })();
  tableG.add(dust);

  // 生える時・砕ける時の土煙（上の面）
  const burstU = { time: U.time, t0: { value: -99 }, origin: { value: new THREE.Vector3() }, kind: { value: 0 }, map: { value: dotT }, px: { value: ratio }, amp: { value: 1 }, ku: { value: K } };
  const burst = (() => { const N = 150, pos = new Float32Array(N * 3), rnd = new Float32Array(N * 4); for (let i = 0; i < N; i++) rnd.set([Math.random(), Math.random(), Math.random(), Math.random()], i * 4);
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setAttribute('r', new THREE.BufferAttribute(rnd, 4));
    const m = new THREE.Points(geo, new THREE.ShaderMaterial({ uniforms: burstU, transparent: true, depthWrite: false, ...GL,
      vertexShader: `attribute vec4 r; uniform float time, t0, kind, px, amp, ku; uniform vec3 origin; varying float a;
        void main(){ float age = (time - t0) / (1.4 + r.w * .9); a = 0.; vec3 p = origin;
          if (age > 0. && age < 1.) { float ang = r.x * 6.2831; float sp = (.6 + r.y * 1.9) * amp * ku; vec2 dir = vec2(cos(ang), sin(ang));
            p.xy += dir * sp * (1. - exp(-age * 3.)) * (kind > .5 ? .7 : .55);
            p.y += ((r.z * 2.6 + .6) * age * sp * (kind > .5 ? .9 : 1.) - 1.6 * ku * age * age * (kind > .5 ? 1.4 : 0.));
            a = (1. - age) * (1. - age) * (.6 + r.z * .5); }
          gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.); gl_PointSize = (4. + r.z * 10.) * px * (1. + a); }`,
      fragmentShader: `uniform sampler2D map; uniform float kind; varying float a; void main(){ float al = clamp(texture2D(map, gl_PointCoord).a * a, 0., 1.); gl_FragColor = vec4(mix(vec3(1.4, .95, .4), vec3(1.6, 1.3, .8), .35) * al, al); }` }));
    m.frustumCulled = false; m.renderOrder = 6; return m; })();
  worldH.add(burst);

  // ---------- 松明の炎・輪（上の面） ----------
  const palU = { cb: { value: new THREE.Vector3(.02, .12, .75) }, cc: { value: new THREE.Vector3(.1, .5, 1.7) }, ch: { value: new THREE.Vector3(.9, 1.2, 1.7) } };
  const flameMat = (pal = palU) => new THREE.ShaderMaterial({ uniforms: { time: U.time, str: { value: 0 }, seed: { value: Math.random() * 20 }, ...pal }, transparent: true, depthWrite: false, ...GL,
    vertexShader: VERT_UV, fragmentShader: `varying vec2 vuv; uniform float time, str, seed; uniform vec3 cb, cc, ch; ${NOISE}
      void main(){ vec2 p = vec2((vuv.x - .5) * 2., vuv.y); float h = p.y; float wob = (fbm(vec2(h * 2.4 - time * 1.5, seed)) - .5) * .55 * h; float x = p.x + wob;
        float width = pow(max(0., 1. - h), .7) * (.9 - .25 * h); float body = smoothstep(width, width * .15, abs(x));
        float tur = fbm(vec2(x * 3. + seed, h * 2.2 - time * 2.2)); float core = body * smoothstep(.2, .85, tur + .35 - h * .65); core *= smoothstep(1., .55, h) * smoothstep(0., .05, h);
        vec3 col = cb * body + cc * core * 1.2 + ch * pow(core, 2.8) * .9; col *= str; gl_FragColor = vec4(col, clamp(max(col.r, max(col.g, col.b)), 0., 1.)); }` });
  const flame = (w, h, pal) => { const N = 110, pos = new Float32Array(N * 3), rnd = new Float32Array(N * 4); for (let i = 0; i < N; i++) rnd.set([Math.random(), Math.random(), Math.random(), Math.random()], i * 4);
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setAttribute('r', new THREE.BufferAttribute(rnd, 4));
    const m = new THREE.Points(geo, new THREE.ShaderMaterial({ uniforms: { time: U.time, str: { value: 0 }, seed: { value: Math.random() * 20 }, px: { value: ratio }, ku: { value: K }, hh: { value: h } }, transparent: true, depthWrite: false, ...GL,
      vertexShader: `attribute vec4 r; uniform float time, str, seed, px, ku, hh; varying float a; varying float ag;
        void main(){ float age = fract(time * (.5 + r.w * .45) + r.x + seed); float rad = (1. - age * .85) * (.5 + r.y * .4) * .55; float ang = r.z * 6.2831 + age * (2. + r.w * 3.) + seed;
          vec3 p = vec3(cos(ang) * rad + sin(time * 3. + r.y * 40. + age * 6.) * .09 * age, age * age * .4 * hh + age * .6 * hh, sin(ang) * rad * .8);
          ag = age; a = smoothstep(0., .12, age) * (1. - smoothstep(.55, 1., age)) * str;
          gl_Position = projectionMatrix * viewMatrix * modelMatrix * vec4(p, 1.); gl_PointSize = (.5 + r.y * .5) * (1. - age * .55) * px * length(modelMatrix[0].xyz) * .8; }`,
      fragmentShader: `uniform sampler2D map; varying float a; varying float ag; void main(){ vec2 d = gl_PointCoord - .5; float k = smoothstep(.5, .0, length(d)); vec3 c = mix(vec3(1.6, 1.25, .5), vec3(1.5, .55, .12), smoothstep(.0, .5, ag)); c = mix(c, vec3(.5, .12, .03), smoothstep(.5, 1., ag)); float al = k * k * a; gl_FragColor = vec4(c * al, al * .75); }` }));
    m.frustumCulled = false; m.visible = false; m.renderOrder = 4; return m; };
  const torches = TP.map(() => { const f = flame(1.5, 2.6); tableM.add(f); return f; });   // 炎はマットの3Dの組（tableH）の子：卓が傾くと一緒に動く。親の傾きを打ち消して画面の正面を向く
  TP.forEach((p, i) => { torches[i].position.set(p[0], p[1], TOP_Z + .08); torches[i].scale.setScalar(.42); });
  const summonFlame = flame(1.3, 2.9); summonFlame.renderOrder = 7; tableH.add(summonFlame);
  
  const ringT = (() => { const c = document.createElement('canvas'); c.width = c.height = 512; const g = c.getContext('2d'); g.translate(256, 256); g.strokeStyle = '#fff'; g.lineWidth = 6; g.beginPath(); g.arc(0, 0, 236, 0, 7); g.stroke(); g.lineWidth = 3; g.beginPath(); g.arc(0, 0, 214, 0, 7); g.stroke(); g.lineWidth = 4; g.beginPath(); g.arc(0, 0, 150, 0, 7); g.stroke();
    for (let i = 0; i < 12; i++) { g.save(); g.rotate(i / 12 * 6.2832); g.beginPath(); g.moveTo(0, -214); g.lineTo(0, -236); g.moveTo(-10, -178); g.lineTo(0, -196); g.lineTo(10, -178); g.stroke(); g.restore(); }
    g.lineWidth = 5; g.beginPath(); for (let i = 0; i < 6; i++) { const a = i / 6 * 6.2832 * 2; g.lineTo(Math.sin(a) * 150, -Math.cos(a) * 150); } g.stroke(); g.beginPath(); for (let i = 0; i <= 3; i++) { const a = i / 3 * 6.2832; g.lineTo(Math.sin(a) * 150, -Math.cos(a) * 150); } g.stroke();
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; })();
  const ring = sz => { const m = new THREE.Mesh(new THREE.PlaneGeometry(sz, sz), new THREE.ShaderMaterial({ uniforms: { map: { value: ringT }, a: { value: 0 }, spin: { value: 0 } }, transparent: true, depthWrite: false, ...GL,
    vertexShader: VERT_UV, fragmentShader: `varying vec2 vuv; uniform sampler2D map; uniform float a, spin; void main(){ vec2 q = vuv - .5; float c = cos(spin), s = sin(spin); q = vec2(c * q.x - s * q.y, s * q.x + c * q.y) + .5; float t = texture2D(map, q).r; vec3 cc = vec3(.2, .65, 1.6) * t * a; gl_FragColor = vec4(cc, clamp(t * a, 0., 1.)); }` })); m.position.z = .015; m.visible = false; tableH.add(m); return m; };
  const ringBig = ring(5.2), ringMe = ring(2.4);

  // 発動する札（本物の札の絵）
  const cardPx = (() => { const e = board.querySelector('[data-uid]'); return e ? zoneFlat.get(e.closest('[data-zone]'))?.width || e.getBoundingClientRect().width : rect.width / 6.2; })();
  const CWpx = cardPx, CHpx = cardPx * 344 / 236;
  const tombFace = new THREE.CanvasTexture(win.fx3dCard(CARD.code)); tombFace.colorSpace = THREE.SRGBColorSpace; tombFace.anisotropy = 4;
  const tombCard = new THREE.Mesh(new THREE.PlaneGeometry(CWpx, CHpx), new THREE.MeshBasicMaterial({ map: tombFace, transparent: true, toneMapped: false })); tombCard.visible = false; tombCard.renderOrder = 9; worldH.add(tombCard);
  const hdr = root.querySelector('header');

  // ---------- 場面 ----------
  const tw = []; const tween = (dur, fn, done) => { tw.push({ t0: performance.now(), dur, fn, done }); };
  let state = 0;
  const setUi = () => document.querySelectorAll('[data-step]').forEach(b => b.classList.toggle('on', +b.dataset.step === state));
  const fxBurst = (x, y, kind, amp = 1, z = 6) => { burstU.origin.value.copy(wp(x, y, 0)); burstU.origin.value.z += z; burstU.t0.value = U.time.value; burstU.kind.value = kind; burstU.amp.value = amp; };
  const myZones = () => [...root.querySelectorAll('#board [data-zone^="0:mz"]')], myST = () => [...root.querySelectorAll('#board [data-zone^="0:st"]')];
  const empty = el => !el.querySelector('[data-uid]');
  const clones = [];
  const placeCard = (zone, srcSel) => { const src = root.querySelector(srcSel); if (!zone || !src) return null; const c = src.cloneNode(true); c.dataset.uid = String(99100 + clones.length); c.style.visibility = 'hidden'; zone.appendChild(c); clones.push(c); return c; };
  const resetClones = () => { clones.forEach(c => c.remove()); clones.length = 0; };
  const setF = (g, d) => { if (hdr) hdr.style.opacity = String(1 - g); win.__fxmatApi?.setFloor?.(Math.min(1, Math.max(g * 1.9, d))); low.r.domElement.style.background = g > .01 || d > .01 ? 'linear-gradient(#5a3a6a 0%,#d0603e 35%,#ffb060 70%,#ffd9a0 100%)' : ''; root.host.style.setProperty('--fF', Math.max(g * .6, d).toFixed(3)); };
  // 大きなオベリスク：電子盤の中央の板（本物の動き：角度で起き上がる）の左右の端が画面のどこに見えるかを毎コマ読み、そのすぐ外の床（卓の面）に立てる
  const rayC = new THREE.Raycaster(), ndcV = new THREE.Vector2(), invM = new THREE.Matrix4(), oV = new THREE.Vector3(), dV = new THREE.Vector3();
  const placeObelisks = () => { const g = win.__plateGeo; if (!g) return;   // 電子盤の板の位置（卓の面の座標）をそのまま読む：板と同じ高さの段で、板の左右のすぐ横の床
    [0, 1].forEach(i => { const r = riseK(4 + i); if (!r) return; const gx = (g.x + (i ? 1 : -1) * (g.w * .47)) / K + (i ? 1 : -1) * (.6 * OW + .06), gy = g.y / K; if (Math.abs(r.x - gx) < 1e-4 && Math.abs(r.y - gy) < 1e-4) return;
      r.x = gx; r.y = gy; r.g.position.x = gx; r.g.position.y = gy; r.off.copy(r.g.position); r.sh.position.set(gx, gy, .015); RV[4 + i].x = gx; RV[4 + i].y = gy; LV[4 + i].x = gx; LV[4 + i].y = gy; }); };
  const riseK = i => risers.find(r => r.idx === i);
  const setStairs = (p, c = p) => { if (p > .001) buildStairs(); stairG.visible = p > .001; brick.visible = lowG.visible = slopeG.visible = p > .001; mat.style.display = p > .001 ? 'none' : ''; holoHp.value = p; holoCq.value = c; brickU.alp.value = p > .001 ? 1 : 0; stairMats.forEach(m => { m.uniforms.alp.value = p > .001 ? 1 : 0; }); };
  const setRise = (i, p) => { const r = riseK(i); if (!r) return; if (RV[i]) RV[i].z = p; r.g.visible = p > .001; r.sh.visible = p > .001; r.sh.material.opacity = Math.min(1, p * 1.5); r.g.position.z = -r.h * (1 - p); r.off.copy(r.g.position); };
  // 燃える縁の火の粉（先輩 01-01：炎っぽく）：縁の半径のまわりから、細かい火の粉が立ちのぼって消える（全部 GPU で動く）
  const EMN = 240, emSd = new Float32Array(EMN * 4); for (let i = 0; i < EMN * 4; i++) emSd[i] = Math.random();
  const emG = new THREE.BufferGeometry(); emG.setAttribute('position', new THREE.BufferAttribute(new Float32Array(EMN * 3), 3)); emG.setAttribute('sd', new THREE.BufferAttribute(emSd, 4));
  const emU = { time: U.time, rg: { value: 0 }, on: { value: 0 } };
  const embers = new THREE.Points(emG, new THREE.ShaderMaterial({ uniforms: emU, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: `attribute vec4 sd; uniform float time, rg, on; varying float va, vh;
      void main(){ float life = fract(time * (.32 + .5 * sd.z) + sd.w), ang = sd.x * 6.2832, rad = rg + (sd.y - .5) * 2.4 - life * .5;
        vec3 p = vec3(cos(ang) * rad, sin(ang) * rad * .95, .08 + life * (.9 + sd.z * 1.3)); p.xy += vec2(sin(time * 2. + sd.w * 30.), cos(time * 1.7 + sd.x * 20.)) * .28 * life;
        va = (1. - life) * smoothstep(0., .07, life) * on * step(.4, rg); vh = life; gl_PointSize = (2.5 + 7. * sd.z) * (1. - life * .55);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.); }`,
    fragmentShader: `varying float va, vh; void main(){ float d = length(gl_PointCoord - .5); float a = smoothstep(.5, .05, d) * va; if (a < .01) discard;
      gl_FragColor = vec4(mix(vec3(1., .88, .45), vec3(1., .3, .04), vh) * a * 1.8, a); }` }));
  embers.frustumCulled = false; embers.renderOrder = 9; tableH.add(embers);
  const setFlame = (i, s) => { LV[i].w = s; torches[i].visible = s > .01; torches[i].material.uniforms.str.value = s * 1.3; };
  const hideAll = () => { setStairs(0); risers.forEach(r => setRise(r.idx, 0)); torches.forEach((_, i) => setFlame(i, 0)); LV[4].w = LV[5].w = LV[6].w = 0; summonFlame.visible = false; ringBig.visible = false; ringMe.visible = false; tombCard.visible = false; matPlane.visible = false; mist.forEach(m => { m.visible = false; }); dust.visible = false; risers.forEach(r => r.mats.forEach(m => { m.uniforms.glowK.value = 0; })); };
  const STEPS = {
    1() { state = 1; tw.length = 0; resetClones(); hideAll(); U.FD.value = 0; U.G.value = 0; U.D.value = 0; matU.wave.value.z = -9; setF(0, 0); setUi(); },
    2() {
      if (state < 1) STEPS[1](); state = 2; setUi();
      matPlane.visible = true; dust.visible = true; mist.forEach(m => { m.visible = true; });
      // 先輩 01-01：魔法陣と、フィールド魔法の札がもう一度出る所は無し。窓を閉じたら：① 盤の中心から水がにじむように赤い光が広がる → ② どんどん砂漠になる → ③ 画面が大きく揺れながら、オベリスクがゆっくり生える
      fxBurst(0, 0, 0, 1.2, 14);
      tween(4200, p => { U.FD.value = eio(seg(p, .58, .97)); U.G.value = p; emU.rg.value = p * 9; emU.on.value = 1 - U.FD.value; U.D.value = Math.max(0, (p - .2) / .8); setF(U.G.value, U.D.value); matU.wave.value.z = -9; }, () => { U.G.value = 1; U.D.value = 1; U.FD.value = 1; emU.on.value = 0; });
      // 先輩 01-01：① 炎がジリジリ砂漠に（上）→ ② ホログラムのように階段と土台が出る（小刻みに揺れる）→ ③ オベリスクがゆっくり生える（小刻みに揺れる）
      const shake = (ms, amp) => { const fe = root.host; if (!fe) return; /* 卓の中身を全部（盤・置いた札・手札・中央UI・ボタン・3Dの面）入れた host ごと揺らす（対戦につないだ版と同じ） */ const n = Math.round(ms / 34); fe.animate(Array.from({ length: n + 1 }, (_, k) => { const env = Math.min(1, k / 6, (n - k) / 6), ph = k * 2.7; return { transform: `translate(${Math.sin(ph * 1.9) * amp * env}px, ${Math.cos(ph * 2.6) * amp * .8 * env}px) scale(1.012)` }; }), { duration: ms, easing: 'linear' }); };
      const grow = r => { fxBurst(r.x, r.y, 1, r.idx > 3 ? 1.5 : .8, 6); const zr = r.h + 1.2;
        let puffed = false, landed = false;
        tween(r.dur, p => { const e = p < .12 ? eio(p / .12) * .04 : .04 + .96 * eio(seg(p, .12, 1)); setRise(r.idx, e); r.g.position.z = 0; r.off.copy(r.g.position); r.mats.forEach(m => { m.uniforms.glowK.value = seg(p, .35, 1); m.uniforms.hz.value = p >= 1 ? 99 : eio(seg(p, 0, .55)) * zr * 1.05; m.uniforms.cz.value = p >= 1 ? 99 : eio(seg(p, .22, 1)) * (zr + 2.7); });
          const jit = (p < .2 ? .012 * Math.sin(p * 400) : 0) + (p > .9 ? .05 * Math.sin(p * 520) * (1 - seg(p, .9, 1)) : 0); r.g.position.x = r.x + jit * (r.idx > 3 ? 1.4 : 1);
          if (!puffed && p > .45) { puffed = true; fxBurst(r.x, r.y, 1, r.idx > 3 ? 1.1 : .6, 10); } if (!landed && p > .92) { landed = true; fxBurst(r.x, r.y, 1, r.idx > 3 ? 1.9 : 1, 4); }
          if (r.idx > 7) { /* 崖 */ } else if (r.idx > 3) LV[r.idx].w = seg(p, .5, 1) * .45; else setFlame(r.idx, seg(p, .75, 1)); }); };
      setTimeout(() => {   // ② ホログラム：階段・床・土台が、真ん中から外へ光の縁で組み上がる。そのあと四隅の松明の台
        tween(3400, p => { setStairs(Math.min(1, p / .6), eio(seg(p, .3, 1))); }, () => setStairs(1));
        risers.filter(r => r.idx < 4).forEach(r => setTimeout(() => grow(r), 2000 + r.idx * 160)); risers.filter(r => r.idx > 7).forEach(r => setTimeout(() => grow(r), 300 + r.delay));
      }, 4200);
      setTimeout(() => {   // ③ オベリスクがゆっくり生える
        risers.filter(r => r.idx > 3 && r.idx < 8).forEach(r => setTimeout(() => grow(r), r.delay));
      }, 7900);
    },
    3() {
      if (state < 2) { STEPS[2](); setTimeout(STEPS[3], 12800); return; }
      state = 3; setUi();
      const zone = myZones().filter(empty).sort((a, b) => Math.abs(toLocal(zoneFlat.get(a)).x - .5) - Math.abs(toLocal(zoneFlat.get(b)).x - .5))[0] || myZones()[3]; if (!zone) return;
      const lz = toLocal(zoneFlat.get(zone)), c = placeCard(zone, '#board [data-zone^="0:mz"] [data-uid]:not(.back)') || placeCard(zone, '#board [data-uid]:not(.back)');
      summonFlame.visible = true; summonFlame.position.set(lz.x, lz.y - .3, .12); ringMe.visible = true; ringMe.position.set(lz.x, lz.y, .015);
      LV[6].set(lz.x, lz.y, .5, 0);
      fxBurst(lz.x, lz.y, 0, 1.1, 18);
      tween(1500, p => { const f = seg(p, 0, .3) * (1 - seg(p, .55, 1)); summonFlame.material.uniforms.str.value = f * 1.6; summonFlame.scale.setScalar(CWpx / K * (.65 + .4 * eout(seg(p, 0, .4))));
        ringMe.material.uniforms.a.value = f * .9; ringMe.scale.setScalar(lz.w * (.3 + eout(seg(p, 0, .5)) * .85) * 1.17); ringMe.material.uniforms.spin.value = p * 2; LV[6].w = f * 3;
        if (c) { c.style.visibility = p > .22 ? 'visible' : 'hidden'; c.style.transform = `scale(${.2 + .8 * eout(seg(p, .22, .6))})`; c.style.transformOrigin = '50% 70%'; } },
      () => { summonFlame.visible = false; ringMe.visible = false; LV[6].w = 0; if (c) { c.style.transform = ''; c.style.visibility = 'visible'; } });
    },
    4() {
      if (state < 3) { STEPS[3](); setTimeout(STEPS[4], 2000); return; }
      state = 4; setUi();
      const zone = myST().find(z => empty(z)); if (!zone) return;
      const c = placeCard(zone, '#board .back'); if (!c) return; c.style.visibility = 'visible';
      c.animate([{ transform: 'translateY(160px) scale(1.15)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 560, easing: 'cubic-bezier(.2,.8,.3,1)' });
    },
    5() {
      if (state < 2) { STEPS[2](); setTimeout(STEPS[5], 13000); return; }
      state = 5; setUi();
      // 破壊：松明が消え → 塔が砕けて沈み → 砂丘が中心へ縮み → 方眼が消えて、元のマットに戻る
      risers.forEach(r => fxBurst(r.x, r.y, 1, 1.4, 6));
      ringBig.visible = true; ringBig.position.set(0, 0, .015);
      tween(900, p => { const s = 1 - p; for (let i = 0; i < 4; i++) setFlame(i, s); LV[4].w = LV[5].w = 1.6 * s; });
      tween(1500, p => { const e = eio(seg(p, .1, 1)); setStairs(1 - e); risers.forEach(r => { setRise(r.idx, 1 - e); r.mats.forEach(m => { m.uniforms.glowK.value = 1 - e; }); }); ringBig.material.uniforms.a.value = (1 - p) * .6 * seg(p, 0, .1); ringBig.scale.setScalar(2 - p * 1.6); ringBig.material.uniforms.spin.value = -p * 1.4; });
      tween(2200, p => { U.D.value = 1 - eio(seg(p, .15, 1)); setF(1, U.D.value); }, () => { U.D.value = 0; });
      setTimeout(() => tween(1400, p => { U.G.value = 1 - eio(p); setF(U.G.value, 0); }, () => { hideAll(); U.G.value = 0; setF(0, 0); }), 1900);
    },
  };

  // ---------- 本番の操作を見張る：死皇帝の陵墓が場に出たら景色が始まり、場から無くなったら（サイクロンなど）元のマットに戻る。戻ったら手札を配り直す ----------
  let fzOn = false, resetAt = 0;
  const askOpen = () => { const a = root.querySelector('#askDlg'); return !!(a && !a.hidden); };
  const watchDuel = now => {
    const S = win.__duel.state; if (!S) return;
    const u = S.players[0].fzone, on = u != null && S.cards[u].code === CARD.code && S.cards[u].faceUp && (fzOn || (S.chain.length === 0 && !askOpen()));   // 発動の確認の窓（OK）が閉じて、効果の処理が終わってから景色を始める
    if (on && !fzOn) { fzOn = true; resetAt = 0; if (state === 5) STEPS[1](); STEPS[2](); }
    else if (!on && fzOn) { fzOn = false; if (state >= 2 && state !== 5) STEPS[5](); resetAt = now + 6500; }
    if (resetAt && now > resetAt) { resetAt = 0; win.__duel.load(makeBoard()); }
  };

  // ---------- 毎コマ ----------
  let last = performance.now(), frames = [], recording = false;
  const frameFn = now => {
    U.time.value = now / 1000; const t = performance.now(), s = now / 1000;
    { const T6 = (now / 1000) % 7.2; for (const l of lampList) { const a0 = l.id === 0 ? 0 : l.id === 1 ? 2.7 : 4.0, a1 = l.id === 0 ? 2.7 : l.id === 1 ? 4.0 : 6.8, on = T6 >= a0 && T6 < a1 ? 1 : 0, r = risers.find(q => q.idx === l.idx), vis = r && r.g.visible && RV[l.idx].z > .97; l.sprite.visible = !!vis; if (vis) l.sprite.material.opacity = on * (.85 + .15 * Math.sin(now / 90)); }
      const lit = risers.some(q => q.idx === 4 && q.g.visible && RV[4].z > .97), tg = !lit ? [1, .55, .22] : T6 < 2.7 ? [1.4, .2, .12] : [1.4, .2, .12]; sigCU.value.x += (tg[0] - sigCU.value.x) * .25; sigCU.value.y += (tg[1] - sigCU.value.y) * .25; sigCU.value.z += (tg[2] - sigCU.value.z) * .25; }
    U.flick.value = .86 + .1 * Math.sin(s * 11) * Math.sin(s * 7.3) + .08 * Math.sin(s * 23.7);
    for (let i = tw.length - 1; i >= 0; i--) { const a = tw[i], p = clamp((now - a.t0) / a.dur); a.fn(p); if (p >= 1) { tw.splice(i, 1); a.done?.(); } }
    // 松明の揺れ（1本ずつ別の揺れ）
    for (let i = 0; i < 4; i++) { const k = torches[i].material.uniforms.str.value / 1.3; LV[i].w = k * (.85 + .15 * Math.sin(s * (13 + i * 3.1) + i) * (.7 + .3 * Math.sin(s * 5.3 + i * 2))) * 1.6; }
    matU.gridK.value = look.grid; matU.sandK.value = look.sand; dustU.dens.value = look.dust; tcU.value.set(...look.torch);
    palU.cb.value.set(...look.fl[0]); palU.cc.value.set(...look.fl[1]); palU.ch.value.set(...look.fl[2]);
    if (now - (lastZB || 0) > 500) { lastZB = now; let l = 1e9, t = 1e9, rr2 = -1e9, bb = -1e9; for (const e of root.querySelectorAll('#board [data-zone], #board [data-pile]')) { const q = e.getBoundingClientRect(); if (q.width < 5) continue; l = Math.min(l, q.left); t = Math.min(t, q.top); rr2 = Math.max(rr2, q.right); bb = Math.max(bb, q.bottom); } if (rr2 > 0) { cardR[0].set(l, t, rr2, bb); ncardU.value = 1; } stoneU.scr.value.set(H, ratio, 1); }   // 大オベリスクは、置き場の並びの上では半透明（下の札・枠が読める）
    if (win.__pq) win.__pq(null);
    { const g = win.__plateGeo; if (g) brickU.pl.value.set(g.x / K, g.y / K, g.w / K, g.h / K); }
    gInvU.value.copy(tableG.matrixWorld).invert();
    if (stairG.visible && now - lastStair > 700) { lastStair = now; buildStairs(); }   // 置き場の並びが変わったら、階段の外わくも測り直す
    syncTilt(); watchDuel(now);
    placeObelisks();
    if (!P.get('nr')) { low.r.render(low.scene, camera); mid.r.render(mid.scene, camera); high.r.render(high.scene, camera); }
    if (recording) frames.push([now - last, performance.now() - t]);
    last = now; requestAnimationFrame(frameFn);
  };
  window.__field = { toLocal, zoneFlat, K, BH, cxy: () => [cx, cy], risers, camera, low, high, wp, steps: STEPS, state: () => state, U, look: () => look, rec(on) { recording = on; if (on) frames = []; return frames; }, frames: () => frames, win, counts: () => ({ low: low.r.info.render.calls, high: high.r.info.render.calls, tris: low.r.info.render.triangles + high.r.info.render.triangles }), board: () => ({ rect, cx, cy, K }) };
  window.addEventListener('resize', () => location.reload());
  // 先に一度、出す物を全部見える状態で描いて、描く準備（シェーダー）を済ませる
  { const all = [...risers.map(r => r.g), ...torches, summonFlame, ringBig, ringMe, tombCard, matPlane, dust, ...mist]; all.forEach(o => { o.visible = true; }); const g0 = U.G.value, d0 = U.D.value; U.G.value = 1; U.D.value = 1; low.r.render(low.scene, camera); high.r.render(high.scene, camera); U.G.value = g0; U.D.value = d0; hideAll(); }
  STEPS[1]();
  if (P.get('ui') === '0') document.body.classList.add('clean');
  const first = +P.get('step'); if (first > 1) STEPS[first]();
  $('wait').hidden = true;
  requestAnimationFrame(frameFn);
}
