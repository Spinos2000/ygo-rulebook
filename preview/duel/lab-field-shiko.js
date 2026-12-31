// フィールド魔法の特別な演出・試作1枚目「死皇帝の陵墓」（見本ページ lab-field-shiko.html。対戦にはまだつながない）
// 対戦と同じ卓（demo3d.html の本物の盤・札・手札）を26度に傾け、その後ろ（床・奥の回廊・月と星）と手前（炎・光）に3Dを重ねる（lab-45.js と同じ重ね方）。
// 発動から破壊まで、卓全体が陵墓の景色に変わったまま続く。景色は札より奥（札・枠・LP・手札は読める）。
// 6素材：メイン背景＝星空・月・砂丘・奥へ続く石の回廊と、彫りのある石畳の床／背景エフェクト＝砂塵と青い火の粉・床の立体の霧／
// メインオブジェクト＝オベリスク2本（刻印が青く光り影が落ちる）／その横＝足元の青い炎（床・札・オベリスクを揺れる光で照らす）／
// サブ＝床の青い魔法陣の輪・光の柱／メインエフェクト＝発動の光の波・青い炎の召喚・破壊の崩れ
import * as THREE from './three.module.min.js';

const P = new URLSearchParams(location.search);
const TILT = 26 * Math.PI / 180, PERSP = 900;
const LOOKS = {
  a: { name: '案A うす', ground: .6, sky: .75, line: 0, fog: .25, dust: .5, vig: .15 },
  b: { name: '案B ふつう', ground: .9, sky: 1, line: 1, fog: .55, dust: 1, vig: .3 },
  c: { name: '案C こい', ground: 1.1, sky: 1.2, line: 2, fog: 1, dust: 1.3, vig: .5 },
};
let look = LOOKS[P.get('look')] || LOOKS.b;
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
  const frame = $('table'); frame.src = 'demo3d.html';
  const win = await new Promise((ok, ng) => {
    const t0 = performance.now(), iv = setInterval(() => {
      const w = frame.contentWindow;
      if (w?.__duel?.state && w.fx3dBoard && w.document.getElementById('duel-host')?.shadowRoot?.querySelector('#board [data-uid]')) { clearInterval(iv); ok(w); }
      else if (performance.now() - t0 > 90000) { clearInterval(iv); ng(new Error('卓が開けません')); }
      else $('wait').textContent = `読み込み中…（卓 ${Math.round((performance.now() - t0) / 1000)}秒）`;
    }, 100);
  });
  const doc = win.document, root = doc.getElementById('duel-host').shadowRoot;
  const hide = doc.createElement('style'); hide.textContent = '#list,#bar,#opts,#open,#shield{display:none!important}'; doc.head.appendChild(hide);
  const board = root.getElementById('board');
  await new Promise(ok => { let last = '', same = 0; const t0 = performance.now(), iv = setInterval(() => { const b = board.getBoundingClientRect(), now = [b.top, b.height].map(Math.round).join(); same = now === last ? same + 250 : 0; last = now; if ((same >= 1500 && performance.now() - t0 > 2500) || performance.now() - t0 > 12000) { clearInterval(iv); ok(); } }, 250); });
  for (const e of board.querySelectorAll('[data-zone*=":fz:"]')) e.style.visibility = 'hidden';   // フィールド魔法ゾーンは無くす方向（暫定）

  // ---------- 描く面：下（札より奥）と上（札より手前） ----------
  const surface = z => { const c = doc.createElement('canvas'); c.style.cssText = 'position:fixed;left:0;top:0;width:100%;height:100%;pointer-events:none;z-index:' + z; board.parentNode.insertBefore(c, board); return c; };
  const mk = z => { const r = new THREE.WebGLRenderer({ canvas: surface(z), alpha: true, antialias: false, powerPreference: 'high-performance' }); r.setClearColor(0x000000, 0); r.outputColorSpace = THREE.SRGBColorSpace; return r; };
  const low = { r: mk(0), scene: new THREE.Scene() }, high = { r: mk(3), scene: new THREE.Scene() };
  const camera = new THREE.PerspectiveCamera(35, 1, 1, 8000);
  const ratio = Math.min(1.25, devicePixelRatio || 1);

  // プレイマットの色は卓の盤から外し、1枚下の板に移す（景色が見えるように）
  const painted = [board, ...board.querySelectorAll('*')].filter(e => win.getComputedStyle(e).backgroundImage.startsWith('radial-gradient') && e.getBoundingClientRect().width > Math.min(innerWidth, board.getBoundingClientRect().width) * .8);
  const mat = doc.createElement('div'), br = board.getBoundingClientRect();
  mat.style.cssText = `position:fixed;left:${br.left}px;top:${br.top}px;width:${br.width}px;height:${br.height}px;z-index:0;pointer-events:none`;
  if (painted[0]) mat.style.backgroundImage = win.getComputedStyle(painted[0]).backgroundImage;
  board.parentNode.insertBefore(mat, board.parentNode.querySelector('canvas'));
  for (const e of painted) e.style.backgroundImage = 'none';
  for (const e of [board, ...root.querySelectorAll('header, #side0, #side1, #hand1, #tray, #hand0, #handHold')]) {
    if (win.getComputedStyle(e).position === 'static') e.style.position = 'relative';
    e.style.zIndex = e === board ? 1 : /^(tray|hand0|handHold)$/.test(e.id) ? 30 : 5;
  }
  // 景色の間は盤の枠線も青く（案で変える）。--fF は景色の変わり具合
  const sty = doc.createElement('style'); root.appendChild(sty);
  const setLine = () => { sty.textContent = look.line === 0 ? '' : `#board [data-zone],#board [data-pile]{border-color:color-mix(in srgb,${look.line === 2 ? '#9fd0ff' : '#6fb0ff'} calc(var(--fF,0)*85%),var(--d-mat-line))!important}`; };
  setLine();

  // ---------- 盤の大きさと傾き ----------
  const rect = win.fx3dBoard().board, b0 = board.getBoundingClientRect();
  const cx = rect.left + rect.width / 2, cy = rect.top + rect.height / 2;
  const K = rect.width / 5.8;                                      // 1単位＝盤の幅の 1/5.8 の px
  const BH = rect.height / K;                                      // 盤の高さ（単位）
  board.style.transformOrigin = mat.style.transformOrigin = `${cx - b0.left}px ${cy - b0.top}px`;
  let W = 0, H = 0;
  const tableG = new THREE.Group(); tableG.scale.setScalar(K); tableG.rotation.x = -TILT;
  const tableH = new THREE.Group(); tableH.scale.setScalar(K); tableH.rotation.x = -TILT;     // 上の面用の同じ傾き
  low.scene.add(tableG); high.scene.add(tableH);
  const worldL = new THREE.Group(), worldH = new THREE.Group(); low.scene.add(worldL); high.scene.add(worldH);
  const SC = P.get("sc") ? +P.get("sc") : .9, DY = () => innerHeight * (innerWidth < 700 ? .05 : .03);
  const tiltCss = () => { const dx = W / 2 - cx, dy = H / 2 - cy; return `translate(0px,${DY()}px) scale(${SC}) translate(${dx}px,${dy}px) perspective(${PERSP}px) translate(${-dx}px,${-dy}px) rotateX(26deg)`; };
  const size = () => {
    W = innerWidth; H = innerHeight;
    for (const s of [low, high]) { s.r.setPixelRatio(ratio); s.r.setSize(W, H, false); }
    camera.fov = 2 * Math.atan(H / 2 / PERSP) * 180 / Math.PI; camera.aspect = W / H; camera.position.set(0, 0, PERSP); camera.lookAt(0, 0, 0); camera.zoom = SC; camera.setViewOffset(W, H, -(cx - W / 2) * (1 - SC), -((cy - H / 2) * (1 - SC) + DY()), W, H); camera.updateProjectionMatrix(); camera.updateMatrixWorld();
    for (const g of [tableG, tableH]) { g.position.set(cx - W / 2, -(cy - H / 2), 0); g.updateMatrixWorld(true); }
  };
  size();
  // 傾ける前の各マスの位置を控える
  const zoneFlat = new Map();
  board.style.transform = mat.style.transform = '';
  for (const z of root.querySelectorAll('#board [data-zone], #board [data-pile]')) zoneFlat.set(z, z.getBoundingClientRect());
  board.style.transform = mat.style.transform = tiltCss();
  const wp = (x, y, z = 0) => new THREE.Vector3(x, y, z).applyMatrix4(tableG.matrixWorld);   // 卓の点 → 画面の世界
  const ndc = (x, y, z = 0) => wp(x, y, z).project(camera);
  const toLocal = r => ({ x: (r.left + r.width / 2 - cx) / K, y: -(r.top + r.height / 2 - cy) / K, w: r.width / K, h: r.height / K });

  // ---------- 共通の値 ----------
  const U = { time: { value: 0 }, F: { value: 0 }, flick: { value: 1 }, reveal: { value: 1 } };
  const OB = [new THREE.Vector2(-2.55, BH / 2 + .9), new THREE.Vector2(2.55, BH / 2 + .9)];   // 床の上のオベリスクの足元
  const SL = { value: new THREE.Vector3(0, 0, 0) };                                           // 召喚の炎の光（x, y, 強さ）
  const FLOOR_TOP = (() => { for (let y = BH / 2 + .8; y < 40; y += .2) if (ndc(0, y, 0).y > .45) return y; return 40; })(), floorTop = { value: FLOOR_TOP };

  // ---------- 空と奥の回廊（画面に貼る背景） ----------
  const hzN = ndc(0, FLOOR_TOP, 0).y;                                    // 床の奥の縁が画面のどこに来るか
  const hz = { value: Math.min(hzN, .9) };
  const hdr = root.querySelector("header");
  const sky = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({
    uniforms: { ...U, k: { value: look.sky }, aspect: { value: W / H }, hz }, depthTest: false, depthWrite: false,
    vertexShader: `varying vec2 v; void main(){ v = position.xy; gl_Position = vec4(position.xy, .9999, 1.); }`,
    fragmentShader: `varying vec2 v; uniform float time, F, k, aspect, hz, flick; ${NOISE}
      void main(){
        vec2 p = vec2(v.x * aspect, v.y);
        vec3 plain = mix(vec3(.05, .07, .13), vec3(.09, .12, .2), v.y * .5 + .5);
        float top = clamp((v.y - hz) / max(.05, 1. - hz), 0., 1.);
        vec3 night = mix(vec3(.05, .13, .3), vec3(.01, .025, .1), smoothstep(0., .85, top));
        night += vec3(.08, .26, .6) * exp(-pow(top * 2.6, 2.)) * k;
        vec2 sp = floor(p * 90.); float st = hash(sp); float tw = .6 + .4 * sin(time * (1. + st * 3.) + st * 40.);
        night += vec3(.8, .9, 1.) * step(.983, st) * tw * smoothstep(.12, .6, top) * (.5 + .5 * k);
        float vy = hz + (1. - hz) * .3;
        vec2 mp = p - vec2(0., vy + .075); float md = length(mp);
        night += vec3(1.1, 1., .75) * smoothstep(.095, .085, md) * (.75 + .2 * fbm(mp * 30.)) * .9;
        night += vec3(.6, .5, .35) * exp(-md * 3.5) * .45 * k;
        float dune = vy + .015 + .03 * sin(p.x * 5.1 + 1.3) + .02 * sin(p.x * 11.3) + .012 * fbm(vec2(p.x * 7., 2.));
        night = mix(night, vec3(.05, .045, .06) + vec3(.1, .1, .16) * smoothstep(dune - .08, dune, v.y), smoothstep(dune + .004, dune - .004, v.y));
        // 奥へ続く回廊：左右に並ぶ四角い柱が、中央の門へ小さくなって続く
        float e = .16; float cols = 0., rim = 0.;
        for (int i = 0; i < 6; i++) {
          float d = pow(1.62, float(i)); float x = .42 * aspect / d * 1.15; float w = .045 / d * (.7 + .3 * aspect);
          float yb = vy - e / d, yt = vy + (2.6 - e) / d;
          float inY = step(yb, v.y) * step(v.y, yt);
          float dl = abs(abs(p.x) - x);
          cols = max(cols, step(dl, w) * inY);
          rim = max(rim, step(dl, w * .35) * inY * .35);
        }
        float beamY = vy + (2.6 - e) / 1.62;
        float beam = step(beamY, v.y) * step(v.y, beamY + .035) * smoothstep(.6, .4, abs(p.x) * 1.2);
        night = mix(night, vec3(.045, .05, .08) * (.7 + .5 * smoothstep(vy + 1.2, vy, v.y)), clamp(cols + beam * .9, 0., 1.));
        night += vec3(.15, .5, 1.3) * rim * (.5 + .5 * flick) * smoothstep(hz - .1, hz + .15, v.y);
        // 回廊の床（床の奥の縁から続く）：中央へ収束する石畳の筋
        float fl = step(v.y, vy) * step(hz - .3, v.y);
        float ang = atan(p.x, max(.001, vy - v.y)); float lane = abs(fract(ang * 5.) - .5);
        float row = abs(fract(log(max(.003, vy - v.y)) * 4.4) - .5);
        vec3 pave = vec3(.12, .13, .2) * (.5 + .7 * smoothstep(.02, .1, min(lane, row))) * (.6 + .6 * smoothstep(.0, .4, vy - v.y));
        night = mix(night, pave, fl * .96);
        gl_FragColor = vec4(mix(plain, night, F), 1.); }`,
  }));
  sky.frustumCulled = false; sky.renderOrder = -10; low.scene.add(sky);

  // ---------- 床：彫りのある石畳と砂（青い炎の揺れる光が当たる） ----------
  const floorU = { ...U, ob0: { value: OB[0] }, ob1: { value: OB[1] }, sl: SL, ground: { value: look.ground }, fog: { value: look.fog }, vig: { value: look.vig }, top: floorTop, wave: { value: new THREE.Vector3(0, 0, -9) } };
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(60, 60), new THREE.ShaderMaterial({
    uniforms: floorU, depthWrite: false, transparent: true,
    vertexShader: `varying vec2 q; uniform float top; void main(){ q = position.xy + vec2(0., top - 30.); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`,
    fragmentShader: `varying vec2 q; uniform float time, F, ground, fog, vig, top, flick; uniform vec2 ob0, ob1; uniform vec3 wave, sl; ${NOISE}
      float H(vec2 q){ vec2 g = q * .5; vec2 id = floor(g), f = fract(g); float h0 = hash(id);
        float jd = min(min(f.x, 1. - f.x), min(f.y, 1. - f.y)); float joint = smoothstep(.0, .07, jd);
        float chip = smoothstep(.05, .14, jd) * .35 * noise(q * 7. + h0 * 9.);
        return joint * (.55 + .2 * h0 + .12 * noise(q * 3. + h0 * 5.)) - chip * .5; }
      vec3 lightAt(vec3 N, vec2 q, vec2 lp, float s, vec3 col){ vec3 L = vec3(lp - q, .55); float d = length(L); L /= d; float dif = max(0., dot(N, L)); float spec = pow(max(0., dot(reflect(-L, N), normalize(vec3(0., -.5, 1.)))), 18.);
        return col * (dif * .8 + spec * .12) * s / (1. + d * d * .16); }
      void main(){
        vec3 felt = mix(vec3(.085, .12, .2), vec3(.12, .17, .27), fbm(q * .5)); felt *= .75 + .25 * smoothstep(14., 2., length(q));
        vec2 g = q * .5; vec2 id = floor(g), f = fract(g); float h = hash(id);
        float jd = min(min(f.x, 1. - f.x), min(f.y, 1. - f.y)); float joint = smoothstep(.0, .07, jd);
        float e = .035; float h0 = H(q); vec3 N = normalize(vec3(-(H(q + vec2(e, 0.)) - h0) / e * .1, -(H(q + vec2(0., e)) - h0) / e * .1, 1.));
        float stoneN = fbm(q * 1.7 + h * 9.);
        vec3 stone = mix(vec3(.2, .19, .2), vec3(.42, .36, .3), h) * (.55 + .6 * stoneN) * (.5 + .5 * joint);
        float sand = smoothstep(.45, .85, fbm(q * .55 + 4.)) * .65;
        vec3 sandC = vec3(.5, .38, .24) * (.6 + .5 * noise(q * 4.));
        vec3 alb = mix(stone, sandC, sand * (1. - .55 * joint * (1. - sand)));
        vec3 lit = alb * (.28 + .14 * max(0., dot(N, normalize(vec3(.2, .5, .85)))) * vec3(.6, .75, 1.));
        float f0 = flick * (.85 + .15 * sin(time * 17. + 1.)), f1 = flick * (.85 + .15 * sin(time * 15. + 3.));
        vec3 blue = vec3(.16, .5, 1.2);
        lit += alb * lightAt(N, q, ob0, f0 * 2.4, blue) + alb * lightAt(N, q, ob1, f1 * 2.4, blue);
        lit += alb * lightAt(N, q, sl.xy, sl.z * 3., vec3(.5, .8, 1.5));
        float d0 = length(q - ob0), d1 = length(q - ob1); float dm = min(d0, d1);
        float pulse = .5 + .5 * sin(-time * 1.4 + dm * 1.5);
        lit += vec3(.08, .38, .9) * (1. - joint) * smoothstep(5., .8, dm) * (.25 + .75 * pulse) * .28;
        float rw = length(q - wave.xy); lit += vec3(.35, .8, 1.5) * exp(-pow((rw - wave.z) * 1.1, 2.)) * step(.0, wave.z) * .5;
        lit *= 1. - vig * smoothstep(5., 16., length(q * vec2(.9, .7)));
        vec3 col = mix(felt, lit * (.6 + .7 * ground), F);
        float far = smoothstep(top - 2.2, top, q.y);
        gl_FragColor = vec4(col, 1. - far);
      }`,
  }));
  floor.position.set(0, FLOOR_TOP - 30, -.02); floor.frustumCulled = false; tableG.add(floor);

  // 床の立体の霧（3枚を高さ違いに重ねる＝角度で見え方が変わる）
  const fogLayers = [.14, .42, .75].map((z, i) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(26, 22), new THREE.ShaderMaterial({ uniforms: { ...U, lay: { value: i }, dens: { value: look.fog } }, transparent: true, depthWrite: false,
    vertexShader: `varying vec2 q; void main(){ q = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`,
    fragmentShader: `varying vec2 q; uniform float time, F, lay, dens, flick; ${NOISE}
      void main(){ vec2 s = q * (.32 + lay * .1) + vec2(time * (.03 + lay * .02) * (lay > 1.5 ? -1. : 1.), time * .018 * lay);
        float n = fbm(s * 2.) * fbm(s * 1.1 + 5.); float a = smoothstep(.12, .5, n) * (.5 - lay * .1) * dens * F;
        a *= smoothstep(10., 3., length(q * vec2(.8, .55)));
        vec3 c = mix(vec3(.06, .17, .4), vec3(.2, .45, .85), n) * (.7 + .3 * flick);
        gl_FragColor = vec4(c, a * .55); }` })); m.position.z = z; m.renderOrder = -4 + i; tableG.add(m); return m; });

  // ---------- オベリスク（刻印が光る立体。足元の炎で下から照らされ、影が落ちる） ----------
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
  const obMat = new THREE.ShaderMaterial({ uniforms: { ...U, rune: { value: runeT } },
    vertexShader: `varying vec2 vuv; varying vec3 n; void main(){ vuv = uv; n = normalize(mat3(modelMatrix) * normal); gl_Position = projectionMatrix * viewMatrix * modelMatrix * vec4(position, 1.); }`,
    fragmentShader: `varying vec2 vuv; varying vec3 n; uniform float time, F, reveal, flick; uniform sampler2D rune; ${NOISE}
      void main(){
        vec3 N = normalize(n);
        float side = step(0., N.x); float moon = (max(0., dot(N, normalize(vec3(.3, .55, .6)))) * .35 + .08) * mix(.5, 1.25, side);
        float st = fbm(vuv * vec2(8., 40.)) * .7 + .3 * noise(vuv * vec2(30., 160.));
        float below = exp(-vuv.y * 3.2) * flick;
        vec3 base = mix(vec3(.08, .08, .1), vec3(.32, .3, .3), st) * (moon + .15 * abs(N.x));
        base += vec3(.1, .45, 1.2) * below * (.35 + .65 * st) * mix(1.25, .55, side);
        float r = texture2D(rune, vec2(vuv.x * 2., vuv.y)).r; float flow = .55 + .45 * sin(time * 2.2 - vuv.y * 16.);
        float shown = smoothstep(reveal - .15, reveal + .02, vuv.y);
        vec3 glow = vec3(.12, .55, 1.5) * r * flow * shown * 1.25;
        float rim = pow(1. - abs(N.z), 2.) * .5;
        gl_FragColor = vec4(base + glow + vec3(.03, .12, .3) * rim * shown, 1.); }` });
  const obelisk = () => { const g = new THREE.Group();
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(.62, 1, 1, 4, 8, true), obMat); shaft.rotation.y = Math.PI / 4; shaft.scale.y = .86; shaft.position.y = .43;
    const cap = new THREE.Mesh(new THREE.ConeGeometry(.62, 1, 4, 1), new THREE.MeshBasicMaterial({ color: 0xaef0ff, toneMapped: false })); cap.rotation.y = Math.PI / 4; cap.scale.y = .14; cap.position.y = .93;
    const base = new THREE.Mesh(new THREE.BoxGeometry(2.3, .4, 2.3), new THREE.MeshBasicMaterial({ color: 0x1b1a22 })); base.position.y = .2;
    const inner = new THREE.Group(); inner.add(shaft, cap); g.add(inner, base); g.userData = { inner, base }; g.visible = false; return g; };
  const obs = [obelisk(), obelisk()]; obs.forEach(o => worldL.add(o));
  const shadows = [0, 1].map(i => { const m = new THREE.Mesh(new THREE.PlaneGeometry(1.1, 4.4), new THREE.ShaderMaterial({ uniforms: { ...U }, transparent: true, depthWrite: false,
    vertexShader: VERT_UV, fragmentShader: `varying vec2 vuv; uniform float F, flick; void main(){ float x = abs(vuv.x - .5) * 2.; float a = smoothstep(1., .2, x) * pow(vuv.y, .7) * smoothstep(0., .08, 1. - vuv.y); gl_FragColor = vec4(0., 0., .01, a * .62 * F * (1.2 - .2 * flick)); }` }));
    m.position.set(OB[i].x - (i ? -.35 : .35), OB[i].y - 2.1, .004); m.rotation.z = (i ? 1 : -1) * .14; m.visible = false; tableG.add(m); return m; });
  const beams = [0, 1].map(() => { const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.ShaderMaterial({ uniforms: { time: U.time, a: { value: 0 } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: VERT_UV, fragmentShader: `varying vec2 vuv; uniform float time, a; void main(){ float x = abs(vuv.x - .5) * 2.; float v = pow(1. - x, 2.5) * pow(1. - vuv.y, 1.3) * (.7 + .3 * sin(time * 1.3 + vuv.y * 6.)); gl_FragColor = vec4(vec3(.15, .5, 1.3) * v * a, 1.); }` })); m.frustumCulled = false; m.renderOrder = 1; m.visible = false; worldL.add(m); return m; });

  // ---------- 粒（砂塵・青い火の粉・召喚の火花） ----------
  const dotT = (() => { const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'); const r = g.createRadialGradient(32, 32, 0, 32, 32, 32); r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(.35, 'rgba(255,255,255,.5)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(0, 0, 64, 64); return new THREE.CanvasTexture(c); })();
  const dustU = { time: U.time, F: U.F, dens: { value: look.dust }, view: { value: new THREE.Vector2(W, H) }, map: { value: dotT }, px: { value: ratio } };
  const dust = (() => { const N = 200, pos = new Float32Array(N * 3), rnd = new Float32Array(N * 4); for (let i = 0; i < N; i++) rnd.set([Math.random(), Math.random(), Math.random(), Math.random()], i * 4);
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setAttribute('r', new THREE.BufferAttribute(rnd, 4));
    const m = new THREE.Points(geo, new THREE.ShaderMaterial({ uniforms: dustU, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      vertexShader: `attribute vec4 r; uniform float time, F, dens; uniform vec2 view; uniform float px; varying float a; varying vec3 c;
        void main(){ float t = time * (.05 + r.z * .12) + r.w * 10.;
          vec3 p = vec3((fract(r.x + t * .3 * (r.z - .3)) - .5) * view.x * 1.1, (fract(r.y + t) - .5) * view.y * 1.05, 10. + r.w * 60.);
          float ember = step(.62, r.w); p.x += sin(t * 7. + r.x * 20.) * 9.;
          a = F * dens * (ember * .9 + (1. - ember) * .45) * smoothstep(0., .1, fract(r.y + t)) * smoothstep(1., .75, fract(r.y + t));
          c = mix(vec3(.55, .42, .26), vec3(.2, .6, 1.5), ember);
          gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.); gl_PointSize = (ember * 9. + (1. - ember) * 5. + r.z * 5.) * px; }`,
      fragmentShader: `uniform sampler2D map; varying float a; varying vec3 c; void main(){ gl_FragColor = vec4(c, texture2D(map, gl_PointCoord).a * a * .8); }` }));
    m.frustumCulled = false; m.renderOrder = 3; return m; })();
  worldL.add(dust);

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
      fragmentShader: `uniform sampler2D map; varying float a; void main(){ float al = clamp(texture2D(map, gl_PointCoord).a * a, 0., 1.); gl_FragColor = vec4(mix(vec3(.2, .6, 1.5), vec3(1., 1.3, 1.8), .35) * al, al); }` }));
    m.frustumCulled = false; m.renderOrder = 6; return m; })();
  worldH.add(burst);

  // ---------- 炎・輪・光だまり（上の面） ----------
  const flameMat = () => new THREE.ShaderMaterial({ uniforms: { time: U.time, str: { value: 0 }, seed: { value: Math.random() * 20 } }, transparent: true, depthWrite: false, ...GL,
    vertexShader: VERT_UV, fragmentShader: `varying vec2 vuv; uniform float time, str, seed; ${NOISE}
      void main(){ vec2 p = vec2((vuv.x - .5) * 2., vuv.y); float h = p.y; float wob = (fbm(vec2(h * 2.4 - time * 1.5, seed)) - .5) * .55 * h; float x = p.x + wob;
        float width = pow(max(0., 1. - h), .7) * (.9 - .25 * h); float body = smoothstep(width, width * .15, abs(x));
        float tur = fbm(vec2(x * 3. + seed, h * 2.2 - time * 2.2)); float core = body * smoothstep(.2, .85, tur + .35 - h * .65); core *= smoothstep(1., .55, h) * smoothstep(0., .05, h);
        vec3 col = vec3(.02, .12, .75) * body + vec3(.1, .5, 1.7) * core * 1.2 + vec3(.9, 1.2, 1.7) * pow(core, 2.8) * .9; col *= str; gl_FragColor = vec4(col, clamp(max(col.r, max(col.g, col.b)), 0., 1.)); }` });
  const flame = (w, h) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h).translate(0, h / 2, 0), flameMat()); m.frustumCulled = false; m.visible = false; m.renderOrder = 4; return m; };
  const flames = [flame(1.5, 2.6), flame(1.5, 2.6)]; flames.forEach(f => worldH.add(f));
  const summonFlame = flame(1.3, 2.9); summonFlame.renderOrder = 7; worldH.add(summonFlame);
  // 炎が床・札に落とす光だまり（札の上にも重なって、札が揺れる光で照らされる）
  const pool = r => { const m = new THREE.Mesh(new THREE.PlaneGeometry(r * 2, r * 2), new THREE.ShaderMaterial({ uniforms: { ...U, a: { value: 0 }, ph: { value: Math.random() * 6 } }, transparent: true, depthWrite: false, ...GL,
    vertexShader: VERT_UV, fragmentShader: `varying vec2 vuv; uniform float a, ph, time; ${NOISE} void main(){ vec2 q = (vuv - .5) * 2.; float d = length(q); float f = .8 + .2 * sin(time * 13. + ph) * (.6 + .4 * noise(vec2(time * 3., ph))); float g = pow(max(0., 1. - d), 2.2) * f; vec3 c = vec3(.1, .4, 1.) * g * a * .6; gl_FragColor = vec4(c, max(c.r, max(c.g, c.b))); }` })); m.position.z = .012; m.visible = false; tableH.add(m); return m; };
  const pools = [pool(2.6), pool(2.6)]; pools.forEach((m, i) => m.position.set(OB[i].x, OB[i].y - .6, .012));
  const poolS = pool(2.0);
  const ringT = (() => { const c = document.createElement('canvas'); c.width = c.height = 512; const g = c.getContext('2d'); g.translate(256, 256); g.strokeStyle = '#fff'; g.lineWidth = 6; g.beginPath(); g.arc(0, 0, 236, 0, 7); g.stroke(); g.lineWidth = 3; g.beginPath(); g.arc(0, 0, 214, 0, 7); g.stroke(); g.lineWidth = 4; g.beginPath(); g.arc(0, 0, 150, 0, 7); g.stroke();
    for (let i = 0; i < 12; i++) { g.save(); g.rotate(i / 12 * 6.2832); g.beginPath(); g.moveTo(0, -214); g.lineTo(0, -236); g.moveTo(-10, -178); g.lineTo(0, -196); g.lineTo(10, -178); g.stroke(); g.restore(); }
    g.lineWidth = 5; g.beginPath(); for (let i = 0; i < 6; i++) { const a = i / 6 * 6.2832 * 2; g.lineTo(Math.sin(a) * 150, -Math.cos(a) * 150); } g.stroke(); g.beginPath(); for (let i = 0; i <= 3; i++) { const a = i / 3 * 6.2832; g.lineTo(Math.sin(a) * 150, -Math.cos(a) * 150); } g.stroke();
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; })();
  const ring = sz => { const m = new THREE.Mesh(new THREE.PlaneGeometry(sz, sz), new THREE.ShaderMaterial({ uniforms: { map: { value: ringT }, a: { value: 0 }, spin: { value: 0 } }, transparent: true, depthWrite: false, ...GL,
    vertexShader: VERT_UV, fragmentShader: `varying vec2 vuv; uniform sampler2D map; uniform float a, spin; void main(){ vec2 q = vuv - .5; float c = cos(spin), s = sin(spin); q = vec2(c * q.x - s * q.y, s * q.x + c * q.y) + .5; float t = texture2D(map, q).r; vec3 cc = vec3(.2, .65, 1.6) * t * a; gl_FragColor = vec4(cc, clamp(t * a, 0., 1.)); }` })); m.position.z = .015; m.visible = false; tableH.add(m); return m; };
  const ringBig = ring(5.2), ringMe = ring(2.4); tableH.add(poolS);

  // 発動する札（本物の札の絵）
  const cardPx = (() => { const e = board.querySelector('[data-uid]'); return e ? zoneFlat.get(e.closest('[data-zone]'))?.width || e.getBoundingClientRect().width : rect.width / 6.2; })();
  const CWpx = cardPx, CHpx = cardPx * 344 / 236;
  const tombFace = new THREE.CanvasTexture(win.fx3dCard('6759')); tombFace.colorSpace = THREE.SRGBColorSpace; tombFace.anisotropy = 4;
  const tombCard = new THREE.Mesh(new THREE.PlaneGeometry(CWpx, CHpx), new THREE.MeshBasicMaterial({ map: tombFace, transparent: true, toneMapped: false })); tombCard.visible = false; tombCard.renderOrder = 9; worldH.add(tombCard);

  // ---------- 配置の計算 ----------
  let oh = H * .27;
  const layout = () => {
    oh = H * .31;
    obs.forEach((o, i) => { o.position.copy(wp(OB[i].x, OB[i].y, 0)); o.userData.inner.scale.set(oh * .075, oh, oh * .075); o.userData.base.scale.setScalar(oh * .075); });
    flames.forEach((f, i) => { const s = i ? -1 : 1; f.position.copy(wp(OB[i].x + s * oh * .1 / K, OB[i].y - .55, 0)); f.position.z += 6; f.scale.setScalar(oh * .17); });
    beams.forEach((b, i) => { const p = wp(OB[i].x, OB[i].y, 0); b.position.set(p.x, p.y + H * .28, p.z - 4); b.scale.set(oh * .3, H * .56, 1); });
  };
  layout();

  // ---------- 場面 ----------
  const tw = []; const tween = (dur, fn, done) => { tw.push({ t0: performance.now(), dur, fn, done }); };
  let state = 0;
  const setUi = () => document.querySelectorAll('[data-step]').forEach(b => b.classList.toggle('on', +b.dataset.step === state));
  const fxBurst = (x, y, kind, amp = 1, z = 6) => { burstU.origin.value.copy(wp(x, y, 0)); burstU.origin.value.z += z; burstU.t0.value = U.time.value; burstU.kind.value = kind; burstU.amp.value = amp; };
  const myZones = () => [...root.querySelectorAll('#board [data-zone^="0:mz"]')], myST = () => [...root.querySelectorAll('#board [data-zone^="0:st"]')];
  const empty = el => !el.querySelector('[data-uid]');
  const clones = [];
  const placeCard = (zone, srcSel) => {   // 本物の卓の札の写しを置く（卓の状態は変えない）
    const src = root.querySelector(srcSel); if (!zone || !src) return null; const c = src.cloneNode(true); c.dataset.uid = String(99100 + clones.length); c.style.visibility = 'hidden'; zone.appendChild(c); clones.push(c); return c;
  };
  const resetClones = () => { clones.forEach(c => c.remove()); clones.length = 0; };
  const setF = f => { if (hdr) hdr.style.opacity = String(1 - f); mat.style.opacity = String(1 - .98 * f); root.host.style.setProperty('--fF', f.toFixed(3)); };
  const hideAll = () => { obs.forEach(o => o.visible = false); beams.forEach(b => b.visible = false); flames.forEach(f => f.visible = false); pools.forEach(p => p.visible = false); summonFlame.visible = false; ringBig.visible = false; ringMe.visible = false; poolS.visible = false; tombCard.visible = false; SL.value.z = 0; };
  const STEPS = {
    1() { state = 1; tw.length = 0; resetClones(); hideAll(); U.F.value = 0; U.reveal.value = 1; floorU.wave.value.z = -9; setF(0); setUi(); $('chip').hidden = true; },
    2() {
      if (state < 1) STEPS[1](); state = 2; setUi();
      const c = tombCard; c.visible = true; c.material.opacity = 1; const y0 = -H * .5 + CHpx * .4;
      c.position.set(0, y0, 40); c.scale.setScalar(.8);
      tween(560, p => { const e = eout(p); c.position.set(0, y0 + (H * .06 - y0) * e, 40); c.scale.setScalar(.8 + 1.4 * e); });
      setTimeout(() => {
        fxBurst(0, 0, 0, 1.6, 40); ringBig.visible = true; ringBig.position.set(0, 0, .015);
        tween(1700, p => { floorU.wave.value.set(0, 0, p * 13); ringBig.material.uniforms.a.value = (1 - p) * .9 * seg(p, 0, .12); ringBig.scale.setScalar(.4 + p * 1.8); ringBig.material.uniforms.spin.value = p * 1.6; }, () => { ringBig.visible = false; floorU.wave.value.z = -9; });
      }, 560);
      setTimeout(() => {
        tween(1700, p => { U.F.value = eio(p); U.reveal.value = 1 - eio(seg(p, .2, 1)); setF(eio(p)); });
        obs.forEach(o => { o.visible = true; });
        tween(1500, p => { const e = eout(p); obs.forEach(o => o.scale.set(1, .02 + .98 * e, 1)); beams.forEach(b => { b.visible = true; b.material.uniforms.a.value = e * seg(p, .5, 1) * look.sky; }); flames.forEach(f => { f.visible = true; f.material.uniforms.str.value = seg(p, .35, 1) * 1.1; }); pools.forEach(pl => { pl.visible = true; pl.material.uniforms.a.value = seg(p, .4, 1); }); });
        OB.forEach(o => fxBurst(o.x, o.y, 1, 1.2, 6));
      }, 760);
      setTimeout(() => { tween(520, p => { const e = eio(p); c.position.set(-W * .35 * e, H * (.06 + .36 * e), 40); c.scale.setScalar(2.2 - 1.9 * e); c.material.opacity = 1 - e; }, () => { c.visible = false; c.material.opacity = 1; $('chip').hidden = false; }); }, 2100);
    },
    3() {
      if (state < 2) { STEPS[2](); setTimeout(STEPS[3], 3000); return; }
      state = 3; setUi();
      const zone = myZones().filter(empty).sort((a, b) => Math.abs(toLocal(zoneFlat.get(a)).x - .5) - Math.abs(toLocal(zoneFlat.get(b)).x - .5))[0] || myZones()[3]; if (!zone) return;
      const lz = toLocal(zoneFlat.get(zone)), c = placeCard(zone, '#board [data-zone^="0:mz"] [data-uid]:not(.back)') || placeCard(zone, '#board [data-uid]:not(.back)');
      summonFlame.visible = true; summonFlame.position.copy(wp(lz.x, lz.y - .3, 0)); summonFlame.position.z += 8; ringMe.visible = true; ringMe.position.set(lz.x, lz.y, .015);
      poolS.visible = true; poolS.position.set(lz.x, lz.y, .014); SL.value.set(lz.x, lz.y, 0);
      fxBurst(lz.x, lz.y, 0, 1.1, 18);
      tween(1500, p => { const f = seg(p, 0, .3) * (1 - seg(p, .55, 1)); summonFlame.material.uniforms.str.value = f * 1.6; summonFlame.scale.setScalar(CWpx * (.65 + .4 * eout(seg(p, 0, .4))));
        ringMe.material.uniforms.a.value = f * .9; ringMe.scale.setScalar((.3 + eout(seg(p, 0, .5)) * .85) * lz.w * 1.4 / 2.4 * 1.0 * 2.4 / 1.4); ringMe.material.uniforms.spin.value = p * 2; poolS.material.uniforms.a.value = f * 1.2; SL.value.z = f;
        if (c) { c.style.visibility = p > .22 ? 'visible' : 'hidden'; c.style.transform = `scale(${.2 + .8 * eout(seg(p, .22, .6))})`; c.style.transformOrigin = '50% 70%'; } },
      () => { summonFlame.visible = false; ringMe.visible = false; poolS.visible = false; SL.value.z = 0; if (c) { c.style.transform = ''; c.style.visibility = 'visible'; } });
    },
    4() {
      if (state < 3) { STEPS[3](); setTimeout(STEPS[4], 2000); return; }
      state = 4; setUi();
      const zone = myST().find(z => empty(z)); if (!zone) return;
      const c = placeCard(zone, '#board .back'); if (!c) return; c.style.visibility = 'visible';
      c.animate([{ transform: 'translateY(160px) scale(1.15)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 560, easing: 'cubic-bezier(.2,.8,.3,1)' });
    },
    5() {
      if (state < 2) { STEPS[2](); setTimeout(STEPS[5], 3200); return; }
      state = 5; setUi(); $('chip').hidden = true;
      OB.forEach(o => fxBurst(o.x, o.y, 1, 1.8, 6));
      ringBig.visible = true; ringBig.position.set(0, 0, .015);
      tween(1900, p => { const f = 1 - eio(seg(p, .15, 1)); U.F.value = f; setF(f); const e = eio(seg(p, 0, .8));
        obs.forEach(o => o.scale.set(1, Math.max(.001, 1 - e), 1)); beams.forEach(b => { b.material.uniforms.a.value = (1 - e) * look.sky; }); flames.forEach(fl => { fl.material.uniforms.str.value = (1 - seg(p, 0, .7)) * 1.1; }); pools.forEach(pl => { pl.material.uniforms.a.value = 1 - seg(p, 0, .7); });
        ringBig.material.uniforms.a.value = (1 - p) * .6 * seg(p, 0, .1); ringBig.scale.setScalar(2 - p * 1.6); ringBig.material.uniforms.spin.value = -p * 1.4; },
        () => { hideAll(); U.F.value = 0; setF(0); });
    },
  };

  // ---------- 毎コマ ----------
  let last = performance.now(), frames = [], recording = false;
  const frameFn = now => {
    U.time.value = now / 1000; const t = performance.now();
    U.flick.value = .86 + .1 * Math.sin(now / 1000 * 11) * Math.sin(now / 1000 * 7.3) + .08 * Math.sin(now / 1000 * 23.7);
    for (let i = tw.length - 1; i >= 0; i--) { const a = tw[i], p = clamp((now - a.t0) / a.dur); a.fn(p); if (p >= 1) { tw.splice(i, 1); a.done?.(); } }
    floorU.ground.value = look.ground; floorU.fog.value = look.fog; floorU.vig.value = look.vig; dustU.dens.value = look.dust; sky.material.uniforms.k.value = look.sky;
    const on = U.F.value > .001; fogLayers.forEach(m => { m.material.uniforms.dens.value = look.fog; m.visible = on; }); dust.visible = on; shadows.forEach(s => { s.visible = on && obs[0].visible; });
    low.r.render(low.scene, camera); high.r.render(high.scene, camera);
    if (recording) frames.push([now - last, performance.now() - t]);
    last = now; requestAnimationFrame(frameFn);
  };
  window.__field = { obs, camera, low, high, wp, steps: STEPS, state: () => state, U, look: () => look, rec(on) { recording = on; if (on) frames = []; return frames; }, frames: () => frames, win, counts: () => ({ low: low.r.info.render.calls, high: high.r.info.render.calls, tris: low.r.info.render.triangles + high.r.info.render.triangles }), board: () => ({ rect, cx, cy, K, hz: hz.value }) };
  const setLookUi = () => document.querySelectorAll('[data-look]').forEach(b => b.classList.toggle('on', LOOKS[b.dataset.look] === look));
  document.querySelectorAll('[data-step]').forEach(b => b.onclick = () => STEPS[+b.dataset.step]());
  document.querySelectorAll('[data-look]').forEach(b => b.onclick = () => { look = LOOKS[b.dataset.look]; setLookUi(); setLine(); });
  $('auto').onclick = () => { STEPS[1](); let d = 700; for (const [i, g] of [[2, 3800], [3, 2600], [4, 1800], [5, 3200]]) { setTimeout(STEPS[i], d); d += g; } };
  $('shut').onclick = () => $('bar').classList.add('shut'); $('tg').onclick = () => $('bar').classList.remove('shut');
  window.addEventListener('resize', () => location.reload());
  // 先に一度、出す物を全部見える状態で描いて、描く準備（シェーダー）を済ませる
  { const all = [...obs, ...flames, ...beams, ...pools, summonFlame, ringBig, ringMe, poolS, tombCard]; all.forEach(o => { o.visible = true; }); const f0 = U.F.value; U.F.value = 1; low.r.render(low.scene, camera); high.r.render(high.scene, camera); U.F.value = f0; all.forEach(o => { o.visible = false; }); }
  setLookUi(); STEPS[1]();
  if (P.get('ui') === '0') document.body.classList.add('clean');
  const first = +P.get('step'); if (first > 1) STEPS[first]();
  $('wait').hidden = true;
  requestAnimationFrame(frameFn);
}
