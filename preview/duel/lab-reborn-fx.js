// 死者蘇生の見本だけで使う外の部品。版を固定した jsdelivr から読み、読めない部品は使わない（今までの描き方のまま動く）。
//   postprocessing 6.39.6（Zlib） https://github.com/pmndrs/postprocessing … 光の筋・衝撃波のゆがみ・輪郭のなめらか化（SMAA）
//   three.quarks 0.16.0（MIT） https://quarks.art … 火花と煙の粒
// どちらも three は lab-3d.js と同じ cdnjs の 0.170.0 を使う（lab-45.html の対応表）。?ext=0 で使わない
import { THREE, LIGHT, BOARD } from './lab-3d.js';

const PP = 'https://cdn.jsdelivr.net/npm/postprocessing@6.39.6/build/index.js';
const TQ = 'https://cdn.jsdelivr.net/npm/three.quarks@0.16.0/dist/three.quarks.esm.js';

export async function load(ms = 6000) {
  const late = new Promise(ok => setTimeout(() => ok(null), ms));
  const one = u => Promise.race([import(u).catch(e => { console.warn('追加の部品を読めません', u, e); return null; }), late]);
  const [pp, tq] = await Promise.all([one(PP), one(TQ)]);
  return { pp, tq };
}

/* ---------- 仕上げの描き方 ----------
   にじみ（bright・blur・final）は lab-3d.js の bloomPipeline と同じ式。足したのは 衝撃波のゆがみ → にじみ → 光の筋 → SMAA。
   途中で失敗したら base（今までの描き方）に戻る */
export function pipeline(pp, renderer, camera, base) {
  const rt = (o = {}) => new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, depthBuffer: false, ...o });
  const main = rt({ samples: LIGHT ? 0 : 4, depthBuffer: !LIGHT }), a = rt(), b = rt(), c = rt(), d = rt(), waved = rt(), ldr = rt({ type: THREE.UnsignedByteType });
  const cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1), scene = new THREE.Scene(), quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)); scene.add(quad);
  const pass = (fragmentShader, uniforms) => new THREE.ShaderMaterial({ uniforms, depthTest: false, depthWrite: false, vertexShader: 'varying vec2 v; void main(){ v = uv; gl_Position = vec4(position.xy,0.,1.); }', fragmentShader: 'varying vec2 v; ' + fragmentShader });
  const bright = pass('uniform sampler2D map; void main(){ vec3 c = texture2D(map,v).rgb; float l = max(c.r,max(c.g,c.b)); gl_FragColor = vec4(c * smoothstep(.75,1.6,l),1.); }', { map: { value: null } });
  const blur = pass('uniform sampler2D map; uniform vec2 d; void main(){ vec3 c = texture2D(map,v).rgb*.227; c += (texture2D(map,v+d*1.385).rgb+texture2D(map,v-d*1.385).rgb)*.316; c += (texture2D(map,v+d*3.231).rgb+texture2D(map,v-d*3.231).rgb)*.07; gl_FragColor = vec4(c,1.); }', { map: { value: null }, d: { value: new THREE.Vector2() } });
  const final = pass(`uniform sampler2D map, s1, s2, rays; uniform float k, wide; uniform vec2 at; void main(){ vec4 m = texture2D(map,v); vec3 glow = texture2D(s1,v).rgb*.55 + texture2D(s2,v).rgb*.7; vec3 r = texture2D(rays,v).rgb * k * (.18 + .82 * smoothstep(.02, .2, length((v - at) * vec2(wide, 1.)))) * (1. - .8 * smoothstep(.5, .95, m.a)); /* 光の元の近くと、形がある所（アンク・札）は抜いて、白く飛ばないように */ vec3 c = m.rgb + glow + r;
    c = mix(c, .8 + .2 * (1. - exp(-(c - .8) / .2)), step(.8, c)); vec3 g = glow + r; float a = ${BOARD ? 'clamp(max(m.a, max(g.r, max(g.g, g.b))), 0., 1.)' : '1.'}; gl_FragColor = vec4(pow(c / max(a, .001), vec3(1./2.2)) * a, a); }`, { map: { value: null }, s1: { value: null }, s2: { value: null }, rays: { value: null }, k: { value: 0 }, wide: { value: 1 }, at: { value: new THREE.Vector2() } });
  const draw = (m, target) => { quad.material = m; renderer.setRenderTarget(target); renderer.render(scene, cam); };
  const blurTo = (from, tmp, to) => { blur.uniforms.map.value = from.texture; blur.uniforms.d.value.set(1 / tmp.width, 0); draw(blur, tmp); blur.uniforms.map.value = tmp.texture; blur.uniforms.d.value.set(0, 1 / tmp.height); draw(blur, to); };

  // 衝撃波：画面の絵をゆがめるだけ（輪の線は描かない）
  const shock = new pp.ShockWaveEffect(camera, new THREE.Vector3(), { speed: 3.6, maxRadius: .75, waveSize: .16, amplitude: .04 });
  const wavePass = new pp.EffectPass(camera, shock); wavePass.initialize(renderer, true, THREE.HalfFloatType); wavePass.renderToScreen = false; wavePass.fullscreenMaterial.encodeOutput = false;
  // 光の筋：光の元の形（アンク・裂け目）から画面の上へ伸ばす
  const idle = new THREE.Mesh(new THREE.PlaneGeometry(.001, .001), new THREE.MeshBasicMaterial());
  const god = new pp.GodRaysEffect(camera, idle, { samples: LIGHT ? 32 : 48, density: .95, decay: .935, weight: .21, exposure: .34, clampMax: 1, resolutionScale: .5, kernelSize: pp.KernelSize.SMALL });
  god.initialize(renderer, true);
  const smaa = new pp.EffectPass(camera, new pp.SMAAEffect({ preset: pp.SMAAPreset.MEDIUM })); smaa.initialize(renderer, true); smaa.renderToScreen = true; smaa.fullscreenMaterial.encodeOutput = false;

  const look = { rays: 0, source: null, wave: -1, waveAt: new THREE.Vector3() };
  let broken = false, w0 = 8, h0 = 8;
  const size = (w, h) => {
    w0 = w = Math.max(8, w || 0); h0 = h = Math.max(8, h || 0);
    for (const t of [main, waved, ldr]) t.setSize(w, h); a.setSize(w >> 2, h >> 2); b.setSize(w >> 2, h >> 2); c.setSize(w >> 3, h >> 3); d.setSize(w >> 3, h >> 3);
    wavePass.setSize(w, h); god.setSize(w, h); smaa.setSize(w, h); base.size(w0, h0);
  };
  const render = (sc, camera_) => {
    renderer.setRenderTarget(main); renderer.render(sc, camera_);
    let src = main;
    if (look.wave >= 0 && look.wave < .75) { shock.position.copy(look.waveAt); shock.explode(); wavePass.render(renderer, main, waved, look.wave); src = waved; }
    const lit = look.rays > .01 && look.source;
    if (lit) { god.lightSource = look.source; look.source.visible = true; god.update(renderer, src, 0); look.source.visible = false; }
    bright.uniforms.map.value = src.texture; draw(bright, a); blurTo(a, b, a); blurTo(a, d, c);
    final.uniforms.map.value = src.texture; final.uniforms.s1.value = a.texture; final.uniforms.s2.value = c.texture; final.uniforms.rays.value = lit ? god.texture : null; final.uniforms.k.value = lit ? look.rays : 0; final.uniforms.at.value.copy(god.screenPosition); final.uniforms.wide.value = w0 / h0;
    draw(final, ldr); smaa.render(renderer, ldr, null);
  };
  return {
    target: main, look, size,
    render(sc, camera_) {
      if (!broken) try { render(sc, camera_); return; } catch (e) { broken = true; console.warn('追加の仕上げをやめて、今までの描き方に戻します', e); renderer.setRenderTarget(null); }
      base.render(sc, camera_);
    },
  };
}

/* ---------- 火花と煙の粒（three.quarks） ----------
   時刻を指定して描き直せるように、粒は出始めからの秒数に合わせて進める。root は卓と一緒に傾かない大元の入れ物 */
const sprite = paint => { const c = document.createElement('canvas'); c.width = c.height = 128; paint(c.getContext('2d')); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; };
const dot = (g, x, y, r, a) => { const f = g.createRadialGradient(x, y, 0, x, y, r); f.addColorStop(0, `rgba(255,255,255,${a})`); f.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = f; g.fillRect(x - r, y - r, r * 2, r * 2); };

export function particles(tq, parent, u) {
  const batch = new tq.BatchedRenderer();
  const spark = sprite(g => { dot(g, 64, 64, 62, .45); dot(g, 64, 64, 24, 1); });
  const puff = sprite(g => { let s = 7; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647; for (let i = 0; i < 46; i++) { const r = 10 + rnd() * 22, q = rnd() * 6.283, l = Math.sqrt(rnd()) * (58 - r); dot(g, 64 + Math.cos(q) * l, 64 + Math.sin(q) * l, r, .09 + rnd() * .16); } });
  const V4 = (r, g, b, a) => new tq.Vector4(r, g, b, a);
  const mat = map => new THREE.MeshBasicMaterial({ map, transparent: true, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending });
  const make = (span, o) => {
    const ps = new tq.ParticleSystem({ looping: false, autoDestroy: false, worldSpace: false, ...o });
    parent.add(ps.emitter); batch.addSystem(ps); ps.pause();
    return { ps, span, at: -1 };
  };
  const down = new tq.Vector3(0, 0, -1);
  // 召喚の瞬間：札の周りから火花が噴き上がって、落ちる
  const sparks = make(1.3, { duration: 1.3, startLife: new tq.IntervalValue(.45, 1.15), startSpeed: new tq.IntervalValue(1.6 * u, 5.2 * u), startSize: new tq.IntervalValue(.05 * u, .13 * u),
    startColor: new tq.ColorRange(V4(.8, 1.3, 1.15, 1), V4(.12, 1.15, .85, 1)), emissionOverTime: new tq.ConstantValue(0), emissionBursts: [{ time: 0, count: new tq.ConstantValue(LIGHT ? 100 : 150), cycle: 1, interval: .01, probability: 1 }],
    shape: new tq.ConeEmitter({ radius: .62 * u, angle: 1.1, thickness: .3, arc: Math.PI * 2 }), material: mat(spark), renderOrder: 3.8,
    renderMode: tq.RenderMode.StretchedBillBoard, rendererEmitterSettings: { speedFactor: .03, lengthFactor: 2.6 },
    behaviors: [new tq.ApplyForce(down, new tq.ConstantValue(6.5 * u)), new tq.ColorOverLife(new tq.ColorRange(V4(1, 1, 1, 1), V4(.35, 1, .8, 0)))] });
  // 裂け目から生える間：地面から煙のような光の霧が湧く
  const smoke = make(2.9, { duration: 1.5, startLife: new tq.IntervalValue(.8, 1.4), startSpeed: new tq.IntervalValue(.35 * u, 1.1 * u), startSize: new tq.IntervalValue(.8 * u, 1.55 * u), startRotation: new tq.IntervalValue(0, 6.283),
    startColor: new tq.ColorRange(V4(.07, .8, .62, .7), V4(.3, 1.05, .9, .5)), emissionOverTime: new tq.ConstantValue(LIGHT ? 22 : 32),
    shape: new tq.ConeEmitter({ radius: .95 * u, angle: .75, thickness: 1, arc: Math.PI * 2 }), material: mat(puff), renderOrder: -.4,   // 札より先に描く＝札の後ろに湧く
    behaviors: [new tq.SizeOverLife(new tq.PiecewiseBezier([[new tq.Bezier(.6, 1.1, 1.45, 1.8), 0]])), new tq.ColorOverLife(new tq.ColorRange(V4(1, 1, 1, 1), V4(1, 1, 1, 0)))] });
  const step = (s, local) => {
    if (!(local >= 0 && local <= s.span)) { if (s.at >= 0) { s.ps.restart(); s.ps.pause(); s.at = -1; } return; }
    if (s.at < 0 || local < s.at || local - s.at > .25) { s.ps.restart(); s.at = 0; while (s.at + 1 / 30 < local) { s.ps.update(1 / 30); s.at += 1 / 30; } }
    s.ps.update(Math.max(1e-4, local - s.at)); s.at = local;
  };
  return {
    /** t＝演出の時刻(ms)、smokeAt／sparkAt＝出始めの時刻、x,y＝出るマスの位置 */
    draw(t, smokeAt, sparkAt, x, y) {
      if (!batch.parent) { let root = parent; while (root.parent) root = root.parent; root.add(batch); }
      sparks.ps.emitter.position.set(x, y, .12); smoke.ps.emitter.position.set(x, y, .06);
      sparks.ps.emitter.updateWorldMatrix(true, false); smoke.ps.emitter.updateWorldMatrix(true, false);
      step(smoke, (t - smokeAt) / 1000); step(sparks, (t - sparkAt) / 1000);
      for (const v of batch.batches) v.update();
    },
  };
}
