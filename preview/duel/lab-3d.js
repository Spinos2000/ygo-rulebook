// 3Dの演出ページで共通：金の映りこみの景色と、光のにじみ
import * as THREE from 'https://cdnjs.cloudflare.com/ajax/libs/three.js/0.170.0/three.module.min.js';
export { THREE };
/* 卓のページの中で描く時（lab-stage.js）は、読み込む前に window.__fx3d = { q } を置く。ページの見た目や画素の比は書きかえない */
const INLINE = window.__fx3d || null, params = new URLSearchParams(location.search);
if (!INLINE && params.get('q') === 'sp') { const ratio = Object.getOwnPropertyDescriptor(window, 'devicePixelRatio'); try { Object.defineProperty(window, 'devicePixelRatio', { configurable: true, get: () => 1.1 }); } catch (e) { /* 変えられない端末はそのまま */ } }

/* ---- 卓の上に重ねるモード（?board=1）：demo3d.html が本物の卓の上の透ける枠で開く。単体で開いた時は今までどおり ---- */
export const LIGHT = (INLINE ? INLINE.q : params.get('q')) === 'sp';
export const BOARD = !!INLINE || params.has('board');
if (BOARD && !INLINE) {
  const st = document.createElement('style');
  st.textContent = 'html,body{background:transparent!important}.bar{display:none!important}:root{color-scheme:normal}';
  document.head.appendChild(st);
}

/** 金の面に映りこむ周りの景色（暗い部屋と、いくつかの明かり） */
export function environment(renderer) {
  const s = new THREE.Scene();
  s.add(new THREE.Mesh(new THREE.SphereGeometry(10, 24, 16), new THREE.ShaderMaterial({ side: THREE.BackSide,
    vertexShader: 'varying vec3 p; void main(){ p = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }',
    fragmentShader: 'varying vec3 p; void main(){ vec3 d = normalize(p); vec3 c = mix(vec3(.05,.03,.015), vec3(.5,.38,.22), smoothstep(-.6,.9,d.y*.6+d.z*.6)); gl_FragColor = vec4(c,1.); }' })));
  const panel = (x, y, z, w, h, r, g, b) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(r, g, b), side: THREE.DoubleSide })); m.position.set(x, y, z); m.lookAt(0, 0, 0); s.add(m); };
  panel(-5, 4, 5, 4, 2.5, 6, 5.2, 4); panel(6, 1, 3, 1, 6, 3, 2.4, 1.5); panel(0, -6, 3, 7, 1.2, 1.6, 1.1, .6); panel(2, 6, -1, 5, 1, 1, 1.2, 1.8);
  const pm = new THREE.PMREMGenerator(renderer), t = pm.fromScene(s, .03).texture; pm.dispose(); return t;
}

/** 立体の面の支度を、1つずつ別の仕事で進める（卓・手札・相手の手札の3つを同じ仕事で支度すると0.3〜0.5秒止まる：残り表57番・演出係 12-24）。
 *  ① 周りの景色（environment）を作る ② シェーダーの組み立て（0.1〜0.3秒の止まり）を、本番と同じ材質の見本（warm・画面の外）で並行して先に済ませる。
 *  返す Promise は、描いてよくなったら解ける。それまで呼び出し側は、描かず・今の札を隠さずに待つ（先輩の目には、今の札のまま。見え方は変わらない）。 */
let prepLine = Promise.resolve();
export function prepare3d(renderer, scene, camera, warm) {
  const turn = () => new Promise(ok => requestAnimationFrame(() => setTimeout(ok, 0)));   // 画面を1コマ描いてから、次の支度
  const run = prepLine.then(turn).then(async () => {
    try { scene.environment = environment(renderer); } catch { /* 景色なしでも描ける */ }
    if (!warm || !renderer.compileAsync) return;
    try {
      await turn();
      warm.position.set(1e5, 1e5, 0); scene.add(warm);
      const job = renderer.compileAsync(scene, camera).catch(() => {});
      warm.userData.job = job;   // 組み立てが終わるまで、支度用の物を捨てない（捨てると three の確認が空の物を読んで止まる）
      await Promise.race([job, new Promise(ok => setTimeout(ok, 1500))]);
      scene.remove(warm);
    } catch { /* 先に組み立てなくても、今までどおり最初の1枚で組み立てる */ }
  });
  prepLine = run.catch(() => {});
  return run;
}

/** 光のにじみ：まぶしい所だけを小さくしてぼかし、足して重ねる */
export function bloomPipeline(renderer) {
  const rt = (samples = 0) => new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples, depthBuffer: samples > 0 });
  const main = rt(LIGHT ? 0 : 4), a = rt(), b = rt(), c = rt(), d = rt();
  const cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1), scene = new THREE.Scene(), quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)); scene.add(quad);
  const pass = (fragmentShader, uniforms) => new THREE.ShaderMaterial({ uniforms, depthTest: false, depthWrite: false, vertexShader: 'varying vec2 v; void main(){ v = uv; gl_Position = vec4(position.xy,0.,1.); }', fragmentShader: 'varying vec2 v; ' + fragmentShader });
  const bright = pass('uniform sampler2D map; void main(){ vec3 c = texture2D(map,v).rgb; float l = max(c.r,max(c.g,c.b)); gl_FragColor = vec4(c * smoothstep(.75,1.6,l),1.); }', { map: { value: null } });
  const blur = pass('uniform sampler2D map; uniform vec2 d; void main(){ vec3 c = texture2D(map,v).rgb*.227; c += (texture2D(map,v+d*1.385).rgb+texture2D(map,v-d*1.385).rgb)*.316; c += (texture2D(map,v+d*3.231).rgb+texture2D(map,v-d*3.231).rgb)*.07; gl_FragColor = vec4(c,1.); }', { map: { value: null }, d: { value: new THREE.Vector2() } });
  const final = pass(`uniform sampler2D map, s1, s2; void main(){ vec4 m = texture2D(map,v); vec3 glow = texture2D(s1,v).rgb*.55 + texture2D(s2,v).rgb*.7; vec3 c = m.rgb + glow;
    c = mix(c, .8 + .2 * (1. - exp(-(c - .8) / .2)), step(.8, c)); float a = ${BOARD ? 'clamp(max(m.a, max(glow.r, max(glow.g, glow.b))), 0., 1.)' : '1.'}; gl_FragColor = vec4(pow(c / max(a, .001), vec3(1./2.2)) * a, a); }`, { map: { value: null }, s1: { value: null }, s2: { value: null } });
  const draw = (m, target) => { quad.material = m; renderer.setRenderTarget(target); renderer.render(scene, cam); };
  const blurTo = (from, tmp, to) => { blur.uniforms.map.value = from.texture; blur.uniforms.d.value.set(1 / tmp.width, 0); draw(blur, tmp); blur.uniforms.map.value = tmp.texture; blur.uniforms.d.value.set(0, 1 / tmp.height); draw(blur, to); };
  return {
    target: main,
    size(w, h) { w = Math.max(8, w || 0); h = Math.max(8, h || 0); main.setSize(w, h); a.setSize(w >> 2, h >> 2); b.setSize(w >> 2, h >> 2); c.setSize(w >> 3, h >> 3); d.setSize(w >> 3, h >> 3); },
    render(sc, camera) {
      renderer.setRenderTarget(main); renderer.render(sc, camera);
      bright.uniforms.map.value = main.texture; draw(bright, a); blurTo(a, b, a); blurTo(a, d, c);
      final.uniforms.map.value = main.texture; final.uniforms.s1.value = a.texture; final.uniforms.s2.value = c.texture; draw(final, null);
    },
  };
}

/* ---------- 演出の描く面：下・上の1組を、ページで共用する（残り表20番：本物の対戦で面が15個になっていた）----------
   バトルの演出・剣・墓地・召喚は、同じ時に1つだけ出る。同じ1組を順番に使う（shader も同じ面に溜まる）。
   held（剣が卓に残っている間）の組は使わず、別の組を作る。端末に消された組は作り直す */
const fxPairs = (globalThis.__fxPairs ||= []);
export function sharedSurfaces(prep = false) {   // prep＝裏の用意（使っている最中の組でも、そのまま借りる：用意と本番が同じ面で重なっても、描く呼び出しは順番に済む）
  for (let i = fxPairs.length - 1; i >= 0; i--) {
    const p = fxPairs[i];
    if (p.low.r.getContext().isContextLost() || p.high.r.getContext().isContextLost()) { for (const x of [p.low, p.high]) { x.r.dispose(); x.r.domElement.remove(); } fxPairs.splice(i, 1); }
  }
  const free = fxPairs.find(p => !p.held) || (prep ? fxPairs.find(p => !p.exclusive) || null : null);   // exclusive＝発動の光と霧（lab-castwait）が使っている組は、裏の用意にも貸さない（大きさを変えると光が崩れる）
  if (free) {   // 使っていない組が2つ以上あれば、余りは手放す（面の数を増やしたままにしない）
    for (let i = fxPairs.length - 1; i >= 0; i--) { const q = fxPairs[i]; if (q !== free && !q.held) { for (const x of [q.low, q.high]) { x.r.dispose(); x.r.forceContextLoss?.(); x.r.domElement.remove(); } fxPairs.splice(i, 1); } }
    return free;
  }
  const make = () => { const r = new THREE.WebGLRenderer({ alpha: true, antialias: false }); r.setClearColor(0x000000, 0); r.debug.checkShaderErrors = false; return { r, post: bloomPipeline(r) }; };
  const low = make(), high = make(), p = { low, high, env: environment(high.r), held: false };
  fxPairs.push(p);
  return p;
}
