// チキンレースの演出（デモ・2027-01-02 デザイン一新）：LPを大きく消費する札なので、LPの押し合いを見せる。背景＝折れ線のように尖った赤（自分）と青（相手）の波が、ぶつかる線で押し合う（LPが多い方が相手側へ押し込む）／フィールドオブジェクト＝それぞれのフィールドの下に映る大きなLPの数字／サブオブジェクト＝赤く回るサイレン／メインオブジェクト＝奥の電光掲示板（左＝自分・右＝相手のLP。効果でLPを払う時だけ払う側が警告表示）。
// 旧デザイン（夕焼けの崖・森・道路・STOP標識・ドラム缶）は scratchpad の chicken-old に控えがある。
// 変えない所（テンプレ）：窓を閉じる→燃える縁→青い線のホログラム→落ち着く→割れて消える／gInv・hz/cz（ホログラム）／FD／matPlane.depthTest=false／shake。
// 6素材：メイン背景＝赤と青の波／背景エフェクト＝ぶつかる線の火花／メインオブジェクト＝電光掲示板／サブオブジェクト＝サイレン／サブ＝火花・炎の縁／メインエフェクト＝燃える縁・ホログラム。
import * as THREE from './three.module.min.js';

const P = new URLSearchParams(location.search);
const TILT = 26 * Math.PI / 180, PERSP = 900;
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
  const hide = doc.createElement('style'); hide.textContent = '#list,#bar,#opts,#open,#shield{display:none!important} html,body{background:#0a0614!important}'; doc.head.appendChild(hide);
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
  const YMAX = BH / 2 - .7, BACKY = BH / 2 + .55, BETA = 55 * Math.PI / 180;
  const LP = { me: 8000, op: 8000 }, LPd = { me: 8000, op: 8000 }, MODE = { me: 0, op: 0 }, AMT = { me: 0, op: 0 };   // LP＝本当の値・LPd＝画面に映している値（なめらかに動く）・MODE＝1なら警告・AMT＝払う量
  const ubU = { value: 0 }, warnU = { value: new THREE.Vector2(0, 0) }, hitU = { value: 0 }, ledOnU = { value: 0 }, sirenI = { value: .5 };
  const holoU = { hz: { value: 99 }, cz: { value: 99 } }, brkU = { value: 0 }, gInvU = { value: new THREE.Matrix4() };   // hz・cz＝ホログラムの線と色の高さ／brk＝割れて消える進み具合
  const WAVE = `float tri(float v){ return abs(fract(v) - .5) * 2.; }
    float jag(float x, float t, float k){ return ((tri(x * .85 + t * .33) - .5) * .62 + (tri(x * 2.3 - t * .71) - .5) * .3 + (tri(x * 5.9 + t * 1.9) - .5) * .13) * k; }`;   // 折れ線のように尖った波（ぶつかる線のギザギザ）
  const HOLO = `uniform float hz, cz, brk; varying vec3 vT;
    vec4 holo(vec3 col, float a, float ln, float tm){ float lf = hz - vT.z; if (lf < 0.) discard; float cf = cz - vT.z; float solid = smoothstep(.0, 1.3, cf), fr = exp(-pow(lf / .07, 2.)) * (1. - solid);
      vec3 lc = vec3(.35, 1.3, 2.2) * ln * 1.7 * (.6 + .4 * sin(tm * 7. + vT.z * 9.)); col = mix(lc, col, solid) + vec3(.6, 1.6, 2.4) * fr * 1.4; a = mix(clamp(ln, 0., 1.) * .95, a, solid); if (a < .03) discard; return vec4(col, a); }`;
  const VERT_T = `varying vec3 vT, vN; varying vec2 vuv; uniform mat4 gInv; void main(){ vuv = uv; vN = normal; vT = (gInv * modelMatrix * vec4(position, 1.)).xyz; gl_Position = projectionMatrix * viewMatrix * modelMatrix * vec4(position, 1.); }`;
  const shardKill = `{ vec2 sid = floor(vT.xy * 2.6 + vT.z * 1.7); float th = hash(sid) * .55 + .1 + .3 * noise(vT.xy * 3.); if (brk > th) discard; float cr = smoothstep(.07, .0, th - brk) * step(.001, brk); ckcr = cr; }`;

  // ---------- マット（床）：燃える縁 → 赤と青の折れ線の波。マットと同じ面（26度）に描く ----------
  const matU = { ...U, ub: ubU, warn: warnU, hit: hitU, bh: { value: BH / 2 } };
  const matPlane = new THREE.Mesh(new THREE.PlaneGeometry(700, 700), new THREE.ShaderMaterial({ uniforms: matU, depthWrite: false, depthTest: false,
    vertexShader: `varying vec2 q; void main(){ q = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`,
    fragmentShader: `varying vec2 q; uniform float time, FD, G, D, flick, ub, hit, bh; uniform vec2 warn; ${NOISE} ${WAVE}
      void main(){
        float r = length(q); float re = r + (fbm(q * .55 + 2.) - .5) * 1.8; float rg = G * 9. + smoothstep(.93, 1., G) * 400.;
        float tl = fbm(q * 1.9 + vec2(time * .3, -time * 1.7)), tl2 = fbm(q * 5.5 + vec2(-time * .5, -time * 2.6)); float ahead = re + (tl - .5) * 1.1 + (tl2 - .5) * .35 - rg;   // 炎の舌：縁が細かく揺れ、紙が燃えるように進む
        if (ahead > 3.2) discard;
        float tb = -ahead; float hot = exp(-pow(tb / .32, 2.)) * (.6 + .8 * tl2), fl = smoothstep(-3., .2, tb) * (1. - smoothstep(.2, 2.6, tb)) * (.5 + 1.1 * tl);
        float emb = smoothstep(.6, .8, fbm(q * 8. + vec2(0., -time * .5))) * (.5 + .5 * sin(time * 6. + q.x * 9. + q.y * 5.)) * smoothstep(.3, 1.5, tb) * (1. - smoothstep(4., 9., tb));
        vec3 charC = vec3(.1, .04, .03) * (.7 + .6 * fbm(q * 4.)) + vec3(.5, .13, .06) * smoothstep(0., 1.6, tb) * (1. - smoothstep(1.6, 4., tb)) * (.4 + .6 * tl2);
        vec3 gridCol = charC + (vec3(1.5, 1.1, .6) * hot + vec3(1.5, .5, .15) * fl * step(-3., tb) + vec3(1.5, .5, .12) * emb * .7) * (1. - FD);
        float burnA = tb >= 0. ? 1. : clamp(fl * .8, 0., 1.) * smoothstep(.0, .04, G);
        float rd = D * 9.3 - 1.6 + smoothstep(.8, 1., D) * 400., inD = smoothstep(rd, rd - 1.6, r + (fbm(q * 1.4 + 7.) - .5) * 3.2 + (tl2 - .5) * .8);
        vec3 col = gridCol;
        if (inD > .002) {
          float k = 1. + hit * .9 + (warn.x + warn.y) * .4;
          float yb = ub + jag(q.x, time, k), d = q.y - yb, ad = abs(d), sd = d > 0. ? 1. : 0.;      // d＋＝相手の側（青）・d−＝自分の側（赤）
          float amp = (.3 + .13 * ad) * (1. + 1.4 * exp(-ad * .6) * (hit + .4));
          float zz = (tri(q.x * .8 + ad * .34 - sd * .5) - .5) * amp * 1.25, ad2 = ad + zz;            // 尖った折れ線のうねり（ぶつかる線へ向かう矢印の形）
          float sp = 1.1 + hit * 1.5 + (warn.x + warn.y) * 1.2, band = fract(ad2 * 1.15 + time * sp * .8);
          float ln = smoothstep(.0, .07, band) * (1. - smoothstep(.07, .22, band)), trail = pow(1. - band, 2.5) * .45;
          vec3 cR = vec3(2.0, .5, .1), cB = vec3(.2, 1.3, 1.8), cc = mix(cR, cB, sd);
          vec3 baseC = mix(vec3(.05, .016, .008), vec3(.008, .03, .07), sd) * (.8 + .5 * fbm(q * .7 + time * .1));
          float far = exp(-ad * .07);
          float nearK = exp(-ad * 1.1);
          vec2 dq = q * 4.6 + vec2(0., .5); vec2 df = fract(dq) - .5; float dm = smoothstep(.5, .14, length(df)), dmh = smoothstep(.56, .3, length(df));   // 電光掲示板の点（LED）の並び：地ぜんたいが点で光る
          float sweep = exp(-pow((q.y - (fract(time * .09) * 2. - 1.) * 11.) / .45, 2.));
          vec3 sc = baseC * (.45 + .55 * dm) + cc * (ln * 1.15 + trail * .5) * (.03 + .05 * far + .9 * nearK * nearK) * (.3 + .7 * dm) + cc * dm * (.05 + .06 * far) * (.6 + .4 * sin(time * 2.2 + floor(dq.x) * .7 + floor(dq.y) * 1.3)) + cc * sweep * dmh * .22;   // 地の波はごく暗く・真ん中の線のまわりだけ光る
          float band2 = fract(ad2 * 3.7 + time * sp * 1.6 + .3); sc += cc * pow(1. - band2, 5.) * smoothstep(.0, .05, band2) * .12 * nearK;
          vec2 gq = q * 1.6; vec2 gl = abs(fract(gq) - .5); sc += cc * (smoothstep(.47, .5, max(gl.x, gl.y))) * .05 * (.6 + .4 * sin(time * 1.5 - ad * 1.2)); sc += cc * .02 * (.5 + .5 * sin(q.y * 90. + time * 3.));   // かすかな電子の格子と走査線
          float core = exp(-pow(d / .09, 2.)), halo = exp(-pow(d / .9, 2.));
          float d2 = q.y - (ub + jag(q.x + 2.7, time * 1.4, k * 1.1)), d3 = q.y - (ub + jag(q.x - 4.1, time * .8, k * .9)), thin = exp(-pow(d2 / .05, 2.)) + exp(-pow(d3 / .05, 2.)) * .7;
          float dR = q.y - (ub + jag(q.x, time, k) - .13), dB = q.y - (ub + jag(q.x, time, k) + .13); sc += cR * exp(-pow(dR / .11, 2.)) * 1.6 + cB * exp(-pow(dB / .11, 2.)) * 1.6; sc += vec3(2.6, 2.3, 2.0) * core * (.85 + .35 * flick) + mix(cR, cB, step(0., d)) * halo * .5 * (1. + hit) * (.55 + .45 * dm) + mix(cR, cB, step(0., d)) * exp(-pow(d / 2.2, 2.)) * .16 + vec3(1.7, 1.6, 1.5) * thin * .8;   // ぶつかる線：白く熱い
          float ws = mix(warn.x, warn.y, sd); sc = mix(sc, vec3(1.8, .08, .04) * (.7 + .3 * sin(time * 20.)) * .5, ws * .3 * (.5 + .5 * sin(time * 14.)));   // 警告のとき：払う側が赤く点滅
          sc *= 1. - .3 * smoothstep(7., 17., length(q * vec2(.8, .6)));
          col = mix(gridCol * (1. - .45 * inD), sc, inD);
        }
        gl_FragColor = vec4(col, max(burnA, inD));
      }`, transparent: true }));
  matPlane.position.z = -.012; matPlane.frustumCulled = false; matPlane.renderOrder = -10; tableG.add(matPlane);

  // ---------- LPの大きな数字（それぞれのフィールドの下・盤の面に映る）。札のある所で隠れてよい ----------
  const mkDigits = (col, lite) => { const c = document.createElement('canvas'); c.width = 512; c.height = 224; const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; return { c, g: c.getContext('2d'), tex, col, lite, last: '' }; };
  const drawDigits = (d, n) => { const s = String(Math.max(0, Math.round(n))); if (d.last === s) return; d.last = s; const g = d.g; g.clearRect(0, 0, 512, 224); g.font = '900 176px "Arial Black","Yu Gothic","Hiragino Sans",sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
    const w = Math.min(1, 452 / g.measureText(s).width); g.save(); g.translate(256, 114); g.scale(w, 1); g.lineJoin = 'round'; g.shadowColor = 'rgba(0,0,0,.8)'; g.shadowBlur = 30; g.strokeStyle = 'rgba(0,0,0,.7)'; g.lineWidth = 44; g.strokeText(s, 0, 0); g.shadowColor = d.col; g.shadowBlur = 34; g.strokeStyle = d.col; g.lineWidth = 26; g.strokeText(s, 0, 0); g.shadowBlur = 0; const gr = g.createLinearGradient(0, -80, 0, 80); gr.addColorStop(0, '#fff'); gr.addColorStop(1, d.lite); g.fillStyle = gr; g.fillText(s, 0, 0); g.restore(); d.tex.needsUpdate = true; };
  const DG = { me: mkDigits('#ff7a2a', '#ffd9b8'), op: mkDigits('#3ccfff', '#cdf3ff') }, digU = { alp: { value: 0 }, tint: { value: 1 } };
  const digitMesh = (d, y) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(4.5, 1.97), new THREE.ShaderMaterial({ uniforms: { map: { value: d.tex }, alp: digU.alp, tint: digU.tint, time: U.time, flick: U.flick }, transparent: true, depthWrite: false, depthTest: false, ...GL,
    vertexShader: VERT_UV, fragmentShader: `varying vec2 vuv; uniform sampler2D map; uniform float alp, tint, time, flick; void main(){ vec4 t = texture2D(map, vuv); float a = t.a * alp * .2 * (.86 + .14 * sin(vuv.y * 220.)); vec3 c = mix(t.rgb, vec3(.35, 1.3, 2.2) * max(t.r, max(t.g, t.b)), tint) * (.94 + .2 * flick); gl_FragColor = vec4(c * a, a); }` })); m.position.set(0, y, .02); m.renderOrder = -8; m.visible = false; tableG.add(m); return m; };
  const digMe = digitMesh(DG.me, -BH * .26), digOp = digitMesh(DG.op, BH * .26);

  // ---------- 電光掲示板（メイン）：奥に大きく1枚。左半分＝自分のLP・右半分＝相手のLP（点の光の文字） ----------
  const LW = 144, LH = 40, SWd = 3.96, SHt = SWd * LH / LW, FW = SWd + .36, FH = SHt + .36;
  const ledC = document.createElement('canvas'); ledC.width = LW; ledC.height = LH; const ledG = ledC.getContext('2d'), ledT = new THREE.CanvasTexture(ledC); ledT.minFilter = ledT.magFilter = THREE.NearestFilter; ledT.generateMipmaps = false; let ledKey = '';
  const drawLed = () => { const key = [LPd.me | 0, LPd.op | 0, MODE.me, MODE.op, AMT.me, AMT.op].join(); if (key === ledKey) return; ledKey = key; const g = ledG; g.fillStyle = '#000'; g.fillRect(0, 0, LW, LH); g.textAlign = 'center'; g.textBaseline = 'middle';
    for (const [h, k] of [[0, 'me'], [1, 'op']]) { const x0 = h * 72 + 36; if (!MODE[k]) { const s = String(Math.round(LPd[k])); g.fillStyle = 'rgb(255,0,0)'; g.font = '900 28px "Arial Black",sans-serif'; const w = Math.min(1, 68 / g.measureText(s).width); g.save(); g.translate(x0, 21); g.scale(w, 1); g.fillText(s, 0, 0); g.restore(); }
      else { g.fillStyle = 'rgb(0,255,0)'; g.font = '900 13px "Arial Black",sans-serif'; g.save(); g.translate(x0, 11); g.scale(Math.min(1, 68 / g.measureText('WARNING').width), 1); g.fillText('WARNING', 0, 0); g.restore(); g.fillStyle = 'rgb(255,0,0)'; g.font = '900 20px "Arial Black",sans-serif'; const s = '-' + AMT[k]; g.save(); g.translate(x0, 29); g.scale(Math.min(1, 68 / g.measureText(s).width), 1); g.fillText(s, 0, 0); g.restore(); } }
    ledT.needsUpdate = true; };
  const faceMat = new THREE.ShaderMaterial({ uniforms: { led: { value: ledT }, time: U.time, flick: U.flick, ledOn: ledOnU, warn: warnU, dim: { value: new THREE.Vector2(FW, FH) }, gInv: gInvU, hz: holoU.hz, cz: holoU.cz, brk: brkU }, transparent: true, depthWrite: true,
    vertexShader: VERT_T, fragmentShader: `varying vec2 vuv; uniform sampler2D led; uniform float time, flick, ledOn; uniform vec2 warn, dim; ${NOISE} ${HOLO}
      void main(){ float ckcr = 0.; ${shardKill}
        vec2 p = (vuv - .5) * dim, sz = vec2(${SWd.toFixed(3)}, ${SHt.toFixed(3)}); bool inS = abs(p.x) < sz.x * .5 && abs(p.y) < sz.y * .5;
        float W = max(warn.x, warn.y); vec3 col = vec3(.08, .09, .12) * (.7 + .6 * fbm(vuv * vec2(40., 14.))); float ln = 0.;
        float nx = min(p.x + dim.x * .5, dim.x * .5 - p.x), ny = min(p.y + dim.y * .5, dim.y * .5 - p.y), ed = min(nx, ny);
        col += vec3(.5, .55, .65) * smoothstep(.03, .0, ed) * .5; ln = max(ln, 1. - smoothstep(.0, .025, ed));
        if (!inS) {   // 枠：走る電球
          bool tp = ny < nx; float s = tp ? (p.y > 0. ? p.x : 9. - p.x) : (p.x > 0. ? 20. - p.y : 30. + p.y), cell = s / .24, cf = fract(cell) - .5;
          float bulb = smoothstep(.07, .03, length(vec2(cf * .24, ed - .09))) * step(ed, .18);
          float on = W > .01 ? step(0., sin(time * 16. + floor(cell) * .0)) : step(.66, fract(cell / 3. - time * 2.));
          vec3 bc = W > .01 ? vec3(2.2, .1, .05) : vec3(1.9, 1.4, .6); col = mix(col, bc * (on * 1.1 + .12), bulb);
        } else {
          vec2 su = (p + sz * .5) / sz, g = su * vec2(${LW}., ${LH}.), f = fract(g) - .5; vec3 tx = texture2D(led, (floor(g) + .5) / vec2(${LW}., ${LH}.)).rgb;
          float hf = su.x < .5 ? 0. : 1., wr = hf < .5 ? warn.x : warn.y, dm = smoothstep(.5, .16, length(f)), bl = .4 + .6 * step(0., sin(time * 9.));
          vec3 baseC = mix(vec3(2.1, .5, .1), vec3(.2, 1.4, 1.9), hf);
          vec3 nc = wr > .01 ? mix(baseC, vec3(2.1, 1.6, .3), wr) : baseC, gc = vec3(2.3, .06, .03) * mix(1., bl, wr);
          vec3 leds = (tx.r * nc + tx.g * gc) * dm + baseC * .11 * dm;
          vec3 bg = mix(vec3(.01, .012, .02), vec3(.7, .0, .0) * (.35 + .65 * bl), wr * .85);
          col = bg + leds * (ledOn * (.85 + .15 * hash(vec2(floor(g.x * .1), floor(time * 9.))))) + nc * max(tx.r, tx.g) * .16 * ledOn + nc * max(tx.r, tx.g) * exp(-pow(fract(time * .35) * 1.4 - su.x * .7 - .1, 2.) * 90.) * .5 * ledOn;
          if (abs(su.x - .5) < .0035) col = vec3(.5, .52, .6) * (.4 + .6 * step(.5, fract(su.y * 14.)));
          ln = max(ln, (1. - smoothstep(.0, .06, min(fract(g.x / 12.), 1. - fract(g.x / 12.)) * 12. / 12.)) * .5 + (1. - smoothstep(.0, .06, min(fract(g.y / 8.), 1. - fract(g.y / 8.)))) * .5);
        }
        vec4 o = holo(col, 1., ln, time); o.rgb += vec3(.9, 1.5, 2.4) * ckcr * 1.4; gl_FragColor = vec4(o.rgb, o.a); }` });
  const metalMat = (stripe = 0) => new THREE.ShaderMaterial({ uniforms: { time: U.time, warn: warnU, gInv: gInvU, hz: holoU.hz, cz: holoU.cz, brk: brkU, stripe: { value: stripe } }, transparent: true, depthWrite: true,
    vertexShader: VERT_T, fragmentShader: `varying vec2 vuv; varying vec3 vN; uniform float time, stripe; uniform vec2 warn; ${NOISE} ${HOLO}
      void main(){ float ckcr = 0.; ${shardKill}
        vec3 N = normalize(vN); float dif = max(dot(N, normalize(vec3(-.3, -.5, .8))), 0.); vec3 col = vec3(.1, .11, .14) * (.6 + .8 * fbm(vT.xy * 9. + vT.z * 5.)) * (.5 + 1.1 * dif);
        if (stripe > .5) { float sp = step(.5, fract((vT.x + vT.y) * 3.2)); col = mix(vec3(.85, .62, .08), vec3(.07, .07, .08), sp) * (.5 + .9 * dif); }
        float W = max(warn.x, warn.y); col += (W > .01 ? vec3(.6, .03, .02) * W : vec3(.05, .03, .02)) * (.4 + .6 * dif);
        float ln = 1. - smoothstep(.0, .05, abs(fract(vT.z * 6.) - .5) * 2. - .9) * 0.; ln = .6 * (1. - smoothstep(.0, .12, abs(fract(vT.z * 5.) - .5)));
        vec4 o = holo(col, 1., ln, time); o.rgb += vec3(.9, 1.5, 2.4) * ckcr * 1.4; gl_FragColor = vec4(o.rgb, o.a); }` });
  const PG = new THREE.Group(), PS = { s: 1 }; PG.position.set(0, BACKY, 0); tableG.add(PG);   // 掲示板の組（画面の空きに合わせて大きさを決める）
  const PANEL = new THREE.Group(); PANEL.position.set(0, 0, .5); PANEL.rotation.x = BETA; PG.add(PANEL);   // 下の縁を軸に、手前のカメラへ少し起こす
  { const body = new THREE.Mesh(new THREE.BoxGeometry(FW, FH, .2).translate(0, FH / 2, -.1), metalMat()); body.renderOrder = 2; PANEL.add(body);
    const face = new THREE.Mesh(new THREE.PlaneGeometry(FW, FH).translate(0, FH / 2, .004), faceMat); face.renderOrder = 3; PANEL.add(face);
    for (const sx of [-1, 1]) { const post = new THREE.Mesh(new THREE.CylinderGeometry(.07, .09, .62, 10).rotateX(Math.PI / 2).translate(sx * (FW / 2 - .35), .04, .24), metalMat()); post.renderOrder = 1; PG.add(post);
      const foot = new THREE.Mesh(new THREE.BoxGeometry(.6, .5, .08).translate(sx * (FW / 2 - .35), 0, .04), metalMat(1)); foot.renderOrder = 1; PG.add(foot); } }
  const PANEL_TOP = FH * Math.sin(BETA) + .5;

  // ---------- サイレン（サブ）：赤く警告する回転灯。いつもはゆっくり・警告のときは速く強く ----------
  const SIR = []; const sirU = { ang: { value: 0 } };
  const domeMat = () => new THREE.ShaderMaterial({ uniforms: { time: U.time, ang: { value: 0 }, inten: sirenI, c0: { value: new THREE.Vector3() }, gInv: gInvU, hz: holoU.hz, cz: holoU.cz, brk: brkU }, transparent: true, depthWrite: true,
    vertexShader: VERT_T, fragmentShader: `varying vec2 vuv; varying vec3 vN; uniform float time, ang, inten; uniform vec3 c0; ${NOISE} ${HOLO}
      void main(){ float ckcr = 0.; ${shardKill}
        vec3 N = normalize(vN); vec2 r = vT.xy - c0.xy; float a = atan(r.y, r.x), b = pow(max(cos(a - ang), 0.), 2.2) + .85 * pow(max(cos(a - ang - 3.14159), 0.), 2.2);
        vec3 col = vec3(2.1, .07, .05) * (.22 + b * 1.7 * inten) * (.6 + .5 * N.z) + vec3(1., .9, .8) * pow(max(dot(N, normalize(vec3(-.3, -.4, .85))), 0.), 24.) * .7;
        float ln = .7 * (1. - smoothstep(.0, .12, abs(fract((vT.z - c0.z) * 14.) - .5)));
        vec4 o = holo(col, .96, ln, time); o.rgb += vec3(.9, 1.5, 2.4) * ckcr * 1.4; gl_FragColor = vec4(o.rgb, o.a); }` });
  const beamMat = () => new THREE.ShaderMaterial({ uniforms: { time: U.time, ang: { value: 0 }, inten: sirenI, alp: { value: 0 } }, transparent: true, depthWrite: false, depthTest: false, ...GL,
    vertexShader: `varying vec2 q; void main(){ q = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`,
    fragmentShader: `varying vec2 q; uniform float time, ang, inten, alp; void main(){ float r = length(q), a = atan(q.y, q.x); float w = pow(max(cos(a - ang), 0.), 7.) + .8 * pow(max(cos(a - ang - 3.14159), 0.), 7.);
      float f = w * smoothstep(.12, .6, r) * (1. - smoothstep(2.2, 4.4, r)) * exp(-r * .28) * inten * alp; vec3 c = vec3(2., .12, .06) * f * 1.1; gl_FragColor = vec4(c, clamp(f * .6, 0., 1.)); }` });
  const addSiren = (x, y, sc) => { const g = new THREE.Group(); g.position.set(x, y, 0); g.scale.setScalar(sc); tableG.add(g);
    const base = new THREE.Mesh(new THREE.CylinderGeometry(.34, .4, .18, 16).rotateX(Math.PI / 2).translate(0, 0, .09), metalMat(1)); base.renderOrder = 1; g.add(base);
    const post = new THREE.Mesh(new THREE.CylinderGeometry(.1, .14, .3, 10).rotateX(Math.PI / 2).translate(0, 0, .3), metalMat()); post.renderOrder = 1; g.add(post);
    const dm = domeMat(); dm.uniforms.c0.value.set(x, y, .45 * sc); const dome = new THREE.Mesh(new THREE.SphereGeometry(.3, 22, 12, 0, Math.PI * 2, 0, Math.PI / 2).rotateX(Math.PI / 2).translate(0, 0, .45), dm); dome.renderOrder = 4; g.add(dome);
    const bm = beamMat(); const beam = new THREE.Mesh(new THREE.PlaneGeometry(9, 9), bm); beam.position.set(x, y, .03); beam.renderOrder = -7; beam.visible = false; tableG.add(beam);
    const s = { g, dm, bm, beam, x, y, sc, ph: SIR.length * 1.7 }; SIR.push(s); return s; };
  { const wide = innerWidth / 2 / K; const sx = Math.min(3.05, wide - .32); addSiren(-sx, BACKY + .12, .8); addSiren(sx, BACKY + .12, .8);
    if (wide > 4.9) { addSiren(-Math.min(4.7, wide - .5), .3, .95); addSiren(Math.min(4.7, wide - .5), .3, .95); } }
  const glowPts = (() => { const n = SIR.length, geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3)); geo.setAttribute('a', new THREE.BufferAttribute(new Float32Array(n), 1));
    SIR.forEach((s, i) => geo.attributes.position.setXYZ(i, s.x, s.y, .5 * s.sc));
    const m = new THREE.Points(geo, new THREE.ShaderMaterial({ uniforms: { map: { value: null }, px: { value: ratio }, ku: { value: K } }, transparent: true, depthWrite: false, depthTest: false, ...GL,
      vertexShader: `attribute float a; varying float va; uniform float px; void main(){ va = a; gl_PointSize = (60. + a * 70.) * px; gl_Position = projectionMatrix * viewMatrix * modelMatrix * vec4(position, 1.); }`,
      fragmentShader: `varying float va; void main(){ float d = length(gl_PointCoord - .5); float k = smoothstep(.5, .0, d); k *= k; vec3 c = vec3(2., .16, .08) * k * va; gl_FragColor = vec4(c, clamp(k * va * .6, 0., 1.)); }` })); m.frustumCulled = false; m.renderOrder = 6; m.visible = false; tableG.add(m); return m; })();

  // ---------- 粒（ぶつかる線の火花） ----------
  const dotT = (() => { const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'); const r = g.createRadialGradient(32, 32, 0, 32, 32, 32); r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(.35, 'rgba(255,255,255,.5)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(0, 0, 64, 64); return new THREE.CanvasTexture(c); })();
  const sparkU = { time: U.time, ub: ubU, hit: hitU, warn: warnU, on: { value: 0 }, px: { value: ratio } };
  const sparks = (() => { const N = 300, pos = new Float32Array(N * 3), rnd = new Float32Array(N * 4); for (let i = 0; i < N; i++) rnd.set([Math.random(), Math.random(), Math.random(), Math.random()], i * 4);
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setAttribute('r', new THREE.BufferAttribute(rnd, 4));
    const m = new THREE.Points(geo, new THREE.ShaderMaterial({ uniforms: sparkU, transparent: true, depthWrite: false, depthTest: false, ...GL,
      vertexShader: `attribute vec4 r; uniform float time, ub, hit, on, px; uniform vec2 warn; varying float a; varying float hv; ${WAVE}
        void main(){ float life = fract(time * (.55 + r.z * .9) + r.w); float x = (r.x - .5) * 6.4; float k = 1. + hit * .9 + (warn.x + warn.y) * .4; float y0 = ub + jag(x, time, k);
          float up = (r.y - .5) * 2.; vec3 p = vec3(x + up * life * 1.3, y0 + up * life * (.5 + hit), .05 + life * (.25 + r.y * 1.1)); hv = r.y;
          a = (1. - life) * smoothstep(.0, .05, life) * on * (.45 + hit * 1.4 + (warn.x + warn.y) * .5) * step(.35, r.z + hit * .5); gl_PointSize = (3. + r.z * 6.) * px * (1. - life * .5) * (1. + hit * .5);
          gl_Position = projectionMatrix * viewMatrix * modelMatrix * vec4(p, 1.); }`,
      fragmentShader: `varying float a; varying float hv; void main(){ float k = smoothstep(.5, .05, length(gl_PointCoord - .5)) * a; vec3 c = mix(vec3(1.9, 1.5, 1.), mix(vec3(1.8, .2, .1), vec3(.2, .6, 1.8), step(.5, hv)), .55); gl_FragColor = vec4(c * k, clamp(k, 0., 1.)); }` }));
    m.frustumCulled = false; m.renderOrder = 5; m.visible = false; return m; })();
  tableG.add(sparks);
  // 出る時・割れる時の火花（上の面）
  const burstU = { time: U.time, t0: { value: -99 }, origin: { value: new THREE.Vector3() }, kind: { value: 0 }, map: { value: dotT }, px: { value: ratio }, amp: { value: 1 }, ku: { value: K } };
  const burst = (() => { const N = 150, pos = new Float32Array(N * 3), rnd = new Float32Array(N * 4); for (let i = 0; i < N; i++) rnd.set([Math.random(), Math.random(), Math.random(), Math.random()], i * 4);
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setAttribute('r', new THREE.BufferAttribute(rnd, 4));
    const m = new THREE.Points(geo, new THREE.ShaderMaterial({ uniforms: burstU, transparent: true, depthWrite: false, ...GL,
      vertexShader: `attribute vec4 r; uniform float time, t0, kind, px, amp, ku; uniform vec3 origin; varying float a; varying float hv;
        void main(){ float age = (time - t0) / (1.4 + r.w * .9); a = 0.; hv = r.x; vec3 p = origin;
          if (age > 0. && age < 1.) { float ang = r.x * 6.2831; float sp = (.6 + r.y * 1.9) * amp * ku; vec2 dir = vec2(cos(ang), sin(ang));
            p.xy += dir * sp * (1. - exp(-age * 3.)) * (kind > .5 ? .7 : .55);
            p.y += ((r.z * 2.6 + .6) * age * sp * (kind > .5 ? .9 : 1.) - 1.6 * ku * age * age * (kind > .5 ? 1.4 : 0.));
            a = (1. - age) * (1. - age) * (.6 + r.z * .5); }
          gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.); gl_PointSize = (4. + r.z * 10.) * px * (1. + a); }`,
      fragmentShader: `uniform sampler2D map; uniform float kind; varying float a; varying float hv; void main(){ float al = clamp(texture2D(map, gl_PointCoord).a * a, 0., 1.); vec3 c = mix(vec3(2., .35, .2), vec3(.3, .7, 2.), step(.5, hv)); c = mix(c, vec3(2., 1.7, 1.3), .3); gl_FragColor = vec4(c * al, al); }` }));
    m.frustumCulled = false; m.renderOrder = 6; return m; })();
  const worldH2 = worldH; worldH2.add(burst);
  // 燃える縁の火の粉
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

  // ---------- 場面 ----------
  const tw = []; const tween = (dur, fn, done) => { tw.push({ t0: performance.now(), dur, fn, done }); };
  let state = 0;
  const setUi = () => document.querySelectorAll('[data-step]').forEach(b => b.classList.toggle('on', +b.dataset.step === state));
  const fxBurst = (x, y, kind, amp = 1, z = 6) => { burstU.origin.value.copy(wp(x, y, 0)); burstU.origin.value.z += z; burstU.t0.value = U.time.value; burstU.kind.value = kind; burstU.amp.value = amp; };
  const hdr = root.querySelector('header');
  const setF = (g, d) => { if (hdr) hdr.style.opacity = String(1 - g); win.__fxmatApi?.setFloor?.(Math.min(1, Math.max(g * 1.9, d))); low.r.domElement.style.background = g > .01 || d > .01 ? 'linear-gradient(#10040a 0%,#0a0616 55%,#06081c 100%)' : ''; root.host.style.setProperty('--fF', Math.max(g * .6, d).toFixed(3)); };
  const setScene = on => { mat.style.display = on ? 'none' : ''; matPlane.visible = on; };
  const showObjs = on => { PG.visible = on; SIR.forEach(s => { s.g.visible = on; s.beam.visible = on; }); glowPts.visible = on; sparks.visible = on; digMe.visible = digOp.visible = on; sparkU.on.value = on ? 1 : 0; };
  const hideAll = () => { setScene(false); showObjs(false); holoU.hz.value = holoU.cz.value = 99; brkU.value = 0; ledOnU.value = 0; digU.alp.value = 0; digU.tint.value = 1; embers.visible = false; };
  // LP：本当の値を変える。映す値（LPd）と押し合いの線は、なめらかに動く
  const hitAt = (amt, side) => { hitU.value = Math.min(2.2, Math.max(hitU.value, .5 + amt / 1600)); fxBurst((Math.random() - .5) * 3, ubU.value, side === 'me' ? 0 : 1, 1.3, 8); };
  const lpSet = (me, op) => { LP.me = Math.max(0, me); LP.op = Math.max(0, op); };
  const lpPay = (side, amt = 1000) => { if (MODE[side]) return; MODE[side] = 1; AMT[side] = amt; tween(2800, p => { warnU.value[side === 'me' ? 'x' : 'y'] = p < .08 ? p / .08 : p > .9 ? (1 - p) / .1 : 1; }, () => { warnU.value[side === 'me' ? 'x' : 'y'] = 0; MODE[side] = 0; });
    setTimeout(() => { LP[side] = Math.max(0, LP[side] - amt); hitAt(amt, side); }, 1300); };   // 効果でLPを払う：警告の表示のあとで減る
  const lpDamage = (side, amt = 1000) => { LP[side] = Math.max(0, LP[side] - amt); hitAt(amt, side); };   // 戦闘・効果のダメージ：警告にしない
  const lpReset = () => { lpSet(8000, 8000); };
  const STEPS = {
    1() { state = 1; tw.length = 0; hideAll(); U.FD.value = 0; U.G.value = 0; U.D.value = 0; setF(0, 0); setUi(); },
    2() {
      if (state < 1) STEPS[1](); state = 2; setUi();
      setScene(true); embers.visible = true; showObjs(true); holoU.hz.value = -1; holoU.cz.value = -1; digU.alp.value = 0; PG.visible = false; SIR.forEach(s => { s.g.visible = false; s.beam.visible = false; }); glowPts.visible = false;
      fxBurst(0, 0, 0, 1.2, 14);
      tween(4200, p => { U.FD.value = eio(seg(p, .58, .97)); U.G.value = p; emU.rg.value = p * 9; emU.on.value = 1 - U.FD.value; U.D.value = Math.max(0, (p - .2) / .8); setF(U.G.value, U.D.value); }, () => { U.G.value = 1; U.D.value = 1; U.FD.value = 1; emU.on.value = 0; });
      const shake = (ms, amp) => { const fe = root.host; if (!fe) return; const n = Math.round(ms / 34); fe.animate(Array.from({ length: n + 1 }, (_, k) => { const env = Math.min(1, k / 6, (n - k) / 6), ph = k * 2.7; return { transform: `translate(${Math.sin(ph * 1.9) * amp * env}px, ${Math.cos(ph * 2.6) * amp * .8 * env}px) scale(1.012)` }; }), { duration: ms, easing: 'linear' }); };
      setTimeout(() => {   // ② ホログラム：青い線で掲示板・サイレン・LPの数字が組み上がり、そのあと色がつく
        shake(3200, 2.6); PG.visible = true; SIR.forEach(s => { s.g.visible = true; }); let lit = false;
        tween(3600, p => { holoU.hz.value = eio(seg(p, 0, .6)) * 2.8; holoU.cz.value = eio(seg(p, .25, 1)) * 4.1; digU.alp.value = seg(p, .3, .9); digU.tint.value = 1 - seg(p, .55, 1); ledOnU.value = p > .72 ? (p < .8 ? (Math.sin(p * 200) > 0 ? 1 : .2) : 1) : 0; if (!lit && p > .6) { lit = true; SIR.forEach(s => { s.beam.visible = true; }); glowPts.visible = true; fxBurst(0, BACKY, 1, 1.2, 10); } }, () => { holoU.hz.value = holoU.cz.value = 99; digU.alp.value = 1; digU.tint.value = 0; ledOnU.value = 1; });
      }, 4200);
    },
    5() {
      if (state < 2) { STEPS[2](); setTimeout(STEPS[5], 9000); return; }
      state = 5; setUi();
      // 破壊：掲示板とサイレンが割れて砕け → 波が中心へ縮み → 元のマットに戻る
      fxBurst(0, BACKY, 1, 1.6, 10); SIR.forEach(s => fxBurst(s.x, s.y, 0, 1, 8));
      tween(1500, p => { brkU.value = eio(p) * 1.05; digU.alp.value = 1 - seg(p, .2, .8); ledOnU.value = 1 - seg(p, 0, .6); SIR.forEach(s => { s.bm.uniforms.alp.value = 1 - seg(p, 0, .7); }); }, () => { showObjs(false); brkU.value = 0; });
      tween(2200, p => { U.D.value = 1 - eio(seg(p, .15, 1)); setF(1, U.D.value); }, () => { U.D.value = 0; });
      setTimeout(() => tween(1400, p => { U.G.value = 1 - eio(p); setF(U.G.value, 0); }, () => { hideAll(); U.G.value = 0; setF(0, 0); }), 1900);
    },
  };

  // ---------- 本番の操作を見張る：チキンレースが場に出たら景色が始まり、場から無くなったら元のマットに戻る。戻ったら手札を配り直す ----------
  let fzOn = false, resetAt = 0, duelLp = [-1, -1];
  const askOpen = () => { const a = root.querySelector('#askDlg'); return !!(a && !a.hidden); };
  const watchDuel = now => {
    const S = win.__duel.state; if (!S) return;
    const u = S.players[0].fzone, on = u != null && S.cards[u].code === CARD.code && S.cards[u].faceUp && (fzOn || (S.chain.length === 0 && !askOpen()));
    if (on && !fzOn) { fzOn = true; resetAt = 0; if (state === 5) STEPS[1](); STEPS[2](); }
    else if (!on && fzOn) { fzOn = false; if (state >= 2 && state !== 5) STEPS[5](); resetAt = now + 6500; }
    if (resetAt && now > resetAt) { resetAt = 0; win.__duel.load(makeBoard()); }
    const l0 = S.players[0].lp, l1 = S.players[1].lp;   // 本物の対戦のLPが変わったら、そのまま追いかける
    if (typeof l0 === 'number' && typeof l1 === 'number' && (l0 !== duelLp[0] || l1 !== duelLp[1])) { if (duelLp[0] >= 0) { if (l0 < duelLp[0]) hitAt(duelLp[0] - l0, 'me'); else if (l1 < duelLp[1]) hitAt(duelLp[1] - l1, 'op'); } duelLp = [l0, l1]; if (!demoLp) lpSet(l0, l1); }
  };
  let demoLp = false;

  // ---------- 掲示板の大きさ：画面の空き（盤の奥の縁から画面の上まで）に合わせる ----------
  const fitPanel = () => { tableG.updateMatrixWorld(true); camera.updateMatrixWorld(); const wide = innerWidth / K, cap = Math.min(1.5, (wide - .5) / (FW + .35));
    const topPx = (s, y) => { const v = new THREE.Vector3(0, y + FH * Math.cos(BETA) * s, (.5 + FH * Math.sin(BETA)) * s).applyMatrix4(tableG.matrixWorld).project(camera); return (1 - v.y) / 2 * H; };
    const want = Math.min(cap, Math.max(.7, Math.min(150, Math.max(70, innerHeight * .15)) / (FH * Math.cos(BETA - tiltDeg * Math.PI / 180) * K * camera.zoom)));
    let y = BACKY; if (topPx(want, y) < 16) { let lo = y - 1.7, hi = y; if (topPx(want, lo) < 16) y = lo; else { for (let i = 0; i < 9; i++) { const m = (lo + hi) / 2; if (topPx(want, m) >= 16) lo = m; else hi = m; } y = lo; } }
    PS.s = want; PG.scale.setScalar(want); PG.position.y = y; const sx = Math.min(wide / 2 - .32, FW / 2 * want + .5); SIR.slice(0, 2).forEach((q, i) => { const x = i ? sx : -sx; q.g.position.x = x; q.beam.position.x = x; q.x = x; q.dm.uniforms.c0.value.x = x; glowPts.geometry.attributes.position.setX(i, x); }); glowPts.geometry.attributes.position.needsUpdate = true; };

  // ---------- 毎コマ ----------
  let last = performance.now(), frames = [], recording = false, lastFit = 0, sirAng = 0, sirSpd = 1.0, lastNow = performance.now();
  const frameFn = now => {
    const dt = Math.min(.05, (now - lastNow) / 1000); lastNow = now;
    U.time.value = now / 1000; const t = performance.now(), s = now / 1000;
    U.flick.value = .86 + .1 * Math.sin(s * 11) * Math.sin(s * 7.3) + .08 * Math.sin(s * 23.7);
    for (let i = tw.length - 1; i >= 0; i--) { const a = tw[i], p = clamp((now - a.t0) / a.dur); a.fn(p); if (p >= 1) { tw.splice(i, 1); a.done?.(); } }
    // LP：数字はなめらかに・押し合いの線もなめらかに動く
    for (const k of ['me', 'op']) { const df = LP[k] - LPd[k]; LPd[k] = Math.abs(df) < 1 ? LP[k] : LPd[k] + df * Math.min(1, dt * 4.5); }
    { const dl = (LP.me - LP.op) / Math.max(1, LP.me, LP.op); const tg = Math.sign(dl) * Math.pow(Math.abs(dl), .6) * YMAX * .95; ubU.value += (tg - ubU.value) * Math.min(1, dt * 3.2); hitU.value *= Math.pow(.2, dt); }
    drawDigits(DG.me, LPd.me); drawDigits(DG.op, LPd.op); drawLed();
    { const W = Math.max(warnU.value.x, warnU.value.y); const tgS = 1 + W * 6.5, tgI = .5 + W * 1.3 + hitU.value * .2; sirSpd += (tgS - sirSpd) * Math.min(1, dt * 6); sirenI.value += (tgI - sirenI.value) * Math.min(1, dt * 8); sirAng += dt * sirSpd * 1.4;
      SIR.forEach((q, i) => { const a = sirAng + q.ph; q.dm.uniforms.ang.value = a; q.bm.uniforms.ang.value = a; }); glowPts.geometry.attributes.a.array.forEach((_, i) => { glowPts.geometry.attributes.a.array[i] = sirenI.value * (.55 + .45 * Math.max(0, Math.cos(sirAng + SIR[i].ph))) * (W > .01 ? .8 + .2 * Math.sin(s * 30) : 1); }); glowPts.geometry.attributes.a.needsUpdate = true; }
    gInvU.value.copy(tableG.matrixWorld).invert();
    syncTilt(); watchDuel(now);
    if (now - lastFit > 500) { lastFit = now; fitPanel(); }
    if (!P.get('nr')) { low.r.render(low.scene, camera); high.r.render(high.scene, camera); }
    if (recording) frames.push([now - last, performance.now() - t]);
    last = now; requestAnimationFrame(frameFn);
  };
  window.__field = { toLocal, zoneFlat, K, BH, cxy: () => [cx, cy], camera, low, high, wp, steps: STEPS, state: () => state, U, rec(on) { recording = on; if (on) frames = []; return frames; }, frames: () => frames, win, lp: { set: (a, b) => { demoLp = true; lpSet(a, b); }, pay: (k, a) => { demoLp = true; lpPay(k, a); }, dmg: (k, a) => { demoLp = true; lpDamage(k, a); }, reset: () => { demoLp = true; lpReset(); } }, panel: () => ({ s: PS.s, FW, FH }), board: () => ({ rect, cx, cy, K }) };
  window.addEventListener('resize', () => location.reload());
  document.querySelectorAll('[data-lp]').forEach(b => b.addEventListener('click', () => { const [f, k, a] = b.dataset.lp.split(','); window.__field.lp[f](k, +a); }));
  // 先に一度、出す物を全部見える状態で描いて、描く準備（シェーダー）を済ませる
  { matPlane.visible = true; showObjs(true); embers.visible = true; const g0 = U.G.value, d0 = U.D.value; U.G.value = 1; U.D.value = 1; fitPanel(); low.r.render(low.scene, camera); high.r.render(high.scene, camera); U.G.value = g0; U.D.value = d0; hideAll(); }
  STEPS[1]();
  if (P.get('ui') === '0') document.body.classList.add('clean');
  const first = +P.get('step'); if (first > 1) STEPS[first]();
  $('wait').hidden = true;
  requestAnimationFrame(frameFn);
}
