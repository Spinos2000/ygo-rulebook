// レベル5以上の召喚の演出（属性×種族ごと）。12-14 演出。まず 'dfiend'＝闇・悪魔族。
// 普通の召喚（lab-summon45.js）の着地の後に続けて流す。卓は呼ぶ側が45度に起こしてから呼ぶ。約1.8秒。音はまだ
// 流れ：札の下から亀裂が走る → 盤が裂けて赤紫の深い谷が開く → 大きな爪の手が両側の縁をつかみ、黒い炎が吹き上がる中を札が手前へ立ち上がる
//      → 札が叩きつけられて紫の閃光・揺れ・土ぼこり → 谷が閉じて爪と炎が沈み、明るさが戻る
// 6素材：メイン背景＝裂けて開く赤紫の谷（段のある岩の壁）／背景エフェクト＝盤の面を這う紫黒の霧／メインオブジェクト＝召喚した札
//        ／その横＝吹き上がる黒い炎／サブ＝縁をつかむ爪の手と舞う岩のかけら／メインエフェクト＝盤の暗転・紫の閃光・揺れ
// ctx：{ host: { fx3dRoot?, fx3dView, fx3dCard, fx3dBack, fx3dHide, fx3dLook?, fx3dOverlay(canvas) } | null, kind, cards: [{ uid, code, seat, zone, atk?, def? }] }（最初の1枚だけ）
// 最後のコマは、札だけが置き場にある（卓の札とぴったり同じ）。終わったら呼び出し側が本物に替える
import { THREE, environment, bloomPipeline, LIGHT } from './lab-3d.js';
import { geometry, dummyView, compileBit } from './lab-battle45.js?v=20261218010000';
import { softMotes } from './lab-soft.js';
import { card3, fieldFace } from './lab-summon45.js?v=20261218070000';

const P = 900, CW = .9, CH = CW * 344 / 236, THICK = .065;
export const DUR = { dfiend: 1800, dmage: 1800 };

const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
const seg = (t, a, b) => clamp((t - a) / (b - a));
const io = p => p < .5 ? 4 * p * p * p : 1 - (-2 * p + 2) ** 3 / 2;
const out = p => 1 - (1 - p) ** 3;
const inn = p => p * p * p;
const lerp = (a, b, p) => a + (b - a) * p;
const bump = (t, a, b) => Math.sin(seg(t, a, b) * Math.PI);
const H = n => { const v = Math.sin(n * 127.1 + 311.7) * 43758.5453; return v - Math.floor(v); };

const NOISE = `float h2(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float n2(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(h2(i), h2(i + vec2(1., 0.)), f.x), mix(h2(i + vec2(0., 1.)), h2(i + vec2(1., 1.)), f.x), f.y); }
  float fb(vec2 p){ return n2(p) * .55 + n2(p * 2.1 + 3.7) * .3 + n2(p * 4.3 + 9.1) * .15; }`;
/* 谷の形：中心からの距離（単位：R）。負＝谷の中。縦に少し長く、ふちはぎざぎざ */
const HOLE = `uniform float open;
  float holeD(vec2 p){ float a = atan(p.y, p.x); float rb = open * (.78 + .12 * sin(a * 3. + 1.3) + .08 * sin(a * 7. + .4) + .05 * sin(a * 13. + 2.1)) + (n2(p * 7.) - .5) * .07 * open; return length(p * vec2(1.06, .9)) - rb; }`;

const pool = [];
function borrow() {
  if (pool.length) return pool.pop();
  const r = new THREE.WebGLRenderer({ alpha: true, antialias: false });
  r.setClearColor(0x000000, 0); r.debug.checkShaderErrors = false;
  return { r, post: bloomPipeline(r), env: environment(r) };
}

const plane = (w, h, u, vertexShader, fragmentShader, more) => new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.ShaderMaterial({ uniforms: u, vertexShader, fragmentShader, transparent: true, depthWrite: false, ...more }));
const WORLD = 'varying vec2 p; uniform vec2 c; uniform float R; void main(){ vec4 w = modelMatrix * vec4(position, 1.); p = (position.xy) / R; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }';

/* 盤の面：まわりの暗がり・亀裂・谷の縁の岩と紫の光（谷の中は抜いて、下の立体が見える） */
function ground(scene, R) {
  const u = { open: { value: 0 }, cr: { value: 0 }, time: { value: 0 }, k: { value: 0 }, R: { value: R }, c: { value: new THREE.Vector2() } };
  const m = plane(R * 4.4, R * 4.4, u, WORLD, `varying vec2 p; uniform float cr, time, k; ${NOISE} ${HOLE}
    void main(){
      float Lp = length(p); float d = open > .01 ? holeD(p) : 9.;
      if (d < 0.) discard;
      vec3 col = vec3(.012, .0, .022); float al = (1. - smoothstep(.55, 1.9, Lp)) * .72 * k;     // 札のまわりを暗く
      float best = 9.; float tip = 0.;
      for (int i = 0; i < 9; i++) { float fi = float(i), a = fi * .698 + h2(vec2(fi, 3.)) * .5, L = 1.05 + h2(vec2(fi, 7.)) * .75;
        vec2 dd = vec2(cos(a), sin(a)); float t = dot(p, dd) / L; if (t < 0. || t > cr) continue;
        float pp = dot(p, vec2(-dd.y, dd.x)) + (n2(vec2(t * 7., fi * 5.3)) - .5) * .2 + (n2(vec2(t * 21., fi)) - .5) * .05;
        float wd = .05 * pow(1. - t, .8) * (.5 + n2(vec2(t * 11., fi * 3.7))) + .004, sd = abs(pp) - wd;
        if (sd < best) { best = sd; tip = t; } }
      if (best < .09) {
        if (best < 0.) { col = vec3(.004, 0., .01) + vec3(.55, .05, .75) * smoothstep(-.02, 0., best); al = max(al, k); }
        else { float g = exp(-best * 46.) * (1. - tip * .6); col = mix(col, vec3(.85, .12, .9), g); al = max(al, g * .9 * k); }
      }
      if (open > .01) {
        float rk = n2(p * 22.) * .6 + n2(p * 55.) * .4;
        float lip = 1. - smoothstep(.015, .12, d);                                               // 持ち上がった岩のふち（厚み）
        float lit = clamp(dot(normalize(p + 1e-5), vec2(.55, -.6)) * .5 + .5, 0., 1.);
        col = mix(col, mix(vec3(.012, .004, .022), vec3(.17, .08, .2), lit) * (.45 + rk), lip); al = max(al, lip * .97 * k);
        float rim = (1. - smoothstep(0., .022, d)) * (.7 + .6 * n2(p * 15. + vec2(time * 2.4, 0.)));
        col = mix(col, vec3(1., .14, .72), min(1., rim)); al = max(al, min(1., rim) * k);
        float lava = exp(-d * 9.) * .4 * min(1., open * 1.4); col += vec3(.3, .0, .38) * lava; al = max(al, lava * k);
      }
      if (al < .01) discard;
      gl_FragColor = vec4(min(col, vec3(1.)), al); }`);
  m.renderOrder = -3; scene.add(m);
  return { m, u };
}

/* 盤の面より下の物（腕・岩・炎の根元）は、谷の口からだけ見える：色を出さず、奥行きだけを書く面 */
function floor(scene, R, shared) {
  const u = { R: { value: R }, ...shared };
  const m = new THREE.Mesh(new THREE.PlaneGeometry(R * 6, R * 6), new THREE.ShaderMaterial({ uniforms: u, colorWrite: false,
    vertexShader: 'varying vec2 p; uniform float R; void main(){ p = position.xy / R; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: `varying vec2 p; ${NOISE} ${HOLE}
      void main(){ if (open > .01 && holeD(p) < 0.) discard; gl_FragColor = vec4(0.); }` }));
  m.position.z = -.004; m.renderOrder = -10; scene.add(m);
}

/* 谷の中の立体：段のある岩の壁が落ちこみ、奥ほど黒い */
function shaft(scene, R, D, shared) {
  const N = LIGHT ? 56 : 84, geo = new THREE.PlaneGeometry(2.2, 2.6, N, N);
  const u = { D: { value: D }, R: { value: R }, time: { value: 0 }, ...shared };
  const m = new THREE.Mesh(geo, new THREE.ShaderMaterial({ uniforms: u, side: THREE.DoubleSide,
    vertexShader: `varying float vS, vD; varying vec2 vP; uniform float R, D; ${NOISE} ${HOLE}
      void main(){ vec2 p = position.xy; float d = open > .005 ? holeD(p) : 1.;
        float x = clamp(-d / .34, 0., 1.), s = x * 5. + (n2(p * 9.) - .5) * .8 * x, st = floor(s) + smoothstep(.5, .92, fract(s));
        float z = d < 0. ? -D * st / 5. * smoothstep(0., .45, open) : 0.;
        vS = s; vD = d; vP = p; gl_Position = projectionMatrix * modelViewMatrix * vec4(p * R, z, 1.); }`,
    fragmentShader: `varying float vS, vD; varying vec2 vP; uniform float time, open; ${NOISE}
      void main(){ if (open < .012 || vD > .0) discard;
        float f = fract(vS), dep = clamp(vS / 5., 0., 1.), rock = n2(vP * 10.) * .6 + n2(vP * 26.) * .4;
        float riser = smoothstep(.46, .62, f) * (1. - smoothstep(.88, .96, f));
        vec3 col = mix(vec3(.02, .008, .035) * (.5 + rock), vec3(.2, .02, .3) * (.25 + rock), riser) * exp(-vS * .8);
        col += vec3(.95, .08, .7) * exp(-vS * 6.) * (.8 + .25 * sin(vP.x * 19. + vP.y * 15. + time * 3. + rock * 4.));
        float deep = fb(vP * 3.2 + vec2(time * .5, -time * .35));                                  // 底で渦まく赤紫
        col += vec3(.3, .01, .2) * smoothstep(.45, .85, deep) * smoothstep(.5, 1., dep) * .8;
        gl_FragColor = vec4(min(col, vec3(1.)), 1.); }` }));
  m.renderOrder = -4; m.frustumCulled = false; scene.add(m);
  return { m, u };
}

/* 盤の面を這う霧：高さの違う3枚（傾いた画面で視差が出て厚みになる）。叩きつけると外へ押し出される */
function fog(scene, R) {
  return [0, 1, 2].map(lay => {
    const u = { k: { value: 0 }, time: { value: 0 }, push: { value: 0 }, lay: { value: lay }, R: { value: R }, c: { value: new THREE.Vector2() } };
    const m = plane(R * 4.6, R * 4.6, u, WORLD, `varying vec2 p; uniform float k, time, push, lay; ${NOISE}
      void main(){ float r = length(p), a = atan(p.y, p.x) + r * 1.7 - time * (.7 + lay * .35);
        float n = fb(vec2(cos(a), sin(a)) * (1.7 + lay * .6) + vec2(r * 2.6 - time * (.9 - lay * .2), lay * 7.)) * .7 + fb(p * (3.5 + lay) + vec2(time * .6, -time * .4)) * .5;
        float ring = smoothstep(.45 + push * .9, .95 + push * 1.3, r) * (1. - smoothstep(1.35 + push * .7, 2.05 + push * .6, r));
        float al = smoothstep(.42, .9, n) * ring * k * (.85 - lay * .2); if (al < .01) discard;
        vec3 col = mix(vec3(.025, .004, .05), vec3(.3, .05, .42), smoothstep(.62, 1.05, n));
        gl_FragColor = vec4(col, al); }`);
    m.position.z = .03 + lay * .16; m.renderOrder = -1 + lay * .1; scene.add(m);
    return { m, u };
  });
}

/* 立ち上がる黒い炎：卓に垂直な面を何枚も輪に並べる。芯は黒く、ふちは赤紫に光る */
function flame(scene, w, h, seed) {
  const u = { k: { value: 0 }, grow: { value: 0 }, time: { value: 0 }, seed: { value: seed } };
  const geo = new THREE.PlaneGeometry(w, h, 6, 12).translate(0, h / 2, 0);
  const m = new THREE.Mesh(geo, new THREE.ShaderMaterial({ uniforms: u, transparent: true, depthWrite: false, side: THREE.DoubleSide,
    vertexShader: `varying vec2 v; uniform float time, seed, grow; void main(){ v = uv; vec3 q = position; q.y *= grow; q.x += sin(uv.y * 5. - time * 7. + seed) * uv.y * ${(w * .16).toFixed(3)}; q.z += cos(uv.y * 4. - time * 5. + seed * 2.) * uv.y * ${(w * .12).toFixed(3)}; gl_Position = projectionMatrix * modelViewMatrix * vec4(q, 1.); }`,
    fragmentShader: `varying vec2 v; uniform float k, time, seed; ${NOISE}
      void main(){ float n = fb(vec2(v.x * 3.4 + seed, v.y * 2.6 - time * 2.9)), n1 = fb(vec2(v.x * 7. - seed, v.y * 5. - time * 4.6));
        float x = abs(v.x - .5 + (n1 - .5) * .22) * 2.;
        float body = 1. - x / max(.05, 1. - v.y * .82); float s = body + (n - .55) * 1.5 - v.y * .55;
        float al = smoothstep(0., .34, s) * smoothstep(0., .12, v.y) * k; if (al < .01) discard;
        float edge = 1. - smoothstep(.05, .5, s);
        vec3 col = mix(vec3(.012, .0, .028), vec3(1.15, .1, 1.35), edge);
        col += vec3(1.6, .55, 1.1) * pow(edge, 4.) * (1. - v.y);
        col += vec3(.5, .02, .55) * smoothstep(.55, .85, n1) * (1. - v.y);          // 中を走る紫の舌
        gl_FragColor = vec4(col, al * (.98 - v.y * .2)); }` }));
  m.rotation.x = Math.PI / 2; m.renderOrder = 2; scene.add(m);
  return { m, u };
}

/* 爪の手：谷の中から腕が伸び、指が縁を越えて盤をつかむ。局所の +x＝谷の中心の向き、z＝高さ（大きさ1＝マスの幅） */
function taper(points, r0, r1, knuckle, mat, segs = 30) {
  const curve = new THREE.CatmullRomCurve3(points.map(q => new THREE.Vector3(...q))), geo = new THREE.TubeGeometry(curve, segs, 1, 9), pos = geo.attributes.position, c = new THREE.Vector3(), v = new THREE.Vector3();
  for (let i = 0; i <= segs; i++) {
    const u = i / segs, r = lerp(r0, r1, u ** 1.15) * (1 + knuckle * Math.max(0, Math.sin(u * Math.PI * 3.1)) ** 3);
    curve.getPointAt(u, c);
    for (let j = 0; j <= 9; j++) { const n = i * 10 + j; v.fromBufferAttribute(pos, n).sub(c).multiplyScalar(r).add(c); pos.setXYZ(n, v.x, v.y, v.z); }
  }
  geo.computeVertexNormals();
  return new THREE.Mesh(geo, mat);
}
const rimLit = (mat, rgb) => { mat.onBeforeCompile = sh => { sh.fragmentShader = sh.fragmentShader.replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
      totalEmissiveRadiance += vec3(${rgb}) * pow(1. - abs(dot(normalize(normal), normalize(vViewPosition))), 2.2);`); }; mat.customProgramCacheKey = () => 'rim' + rgb; return mat; };
function claw(mirror) {
  const g = new THREE.Group();
  const skin = rimLit(new THREE.MeshStandardMaterial({ color: 0x4a2358, roughness: .38, metalness: .4, emissive: 0x23062f, envMapIntensity: 1.6 }), '1.1, .2, 1.35');
  const nail = new THREE.MeshStandardMaterial({ color: 0xd9c3e6, roughness: .2, metalness: .65, emissive: 0x3a0a4a, envMapIntensity: 1.8 });
  g.add(taper([[1.05, .1, -1.3], [.66, .06, -.42], [.34, .02, .05], [.14, 0, .24]], .21, .135, .22, skin));
  [[-.25, .86], [-.085, 1], [.085, 1.04], [.245, .9]].forEach(([y, len]) => {
    const tipX = .14 - .56 * len, sp = y * 1.35;
    g.add(taper([[.18, y * .55, .17], [-.04, y * .95, .33 * len], [-.26 * len, sp, .29 * len], [tipX, sp * 1.08, .12]], .08, .046, .35, skin, 26));
    g.add(taper([[tipX + .012, sp * 1.075, .135], [tipX - .085, sp * 1.11, .085], [tipX - .12, sp * 1.13, .0]], .048, .001, 0, nail, 12));
  });
  g.add(taper([[.24, -.14 * mirror, .12], [.12, -.34 * mirror, .2], [-.04, -.43 * mirror, .1]], .075, .04, .3, skin, 16)); // 親指
  g.add(taper([[-.035, -.43 * mirror, .105], [-.13, -.45 * mirror, .06], [-.16, -.45 * mirror, -.01]], .04, .001, 0, nail, 10));
  return g;
}

/* 闇・悪魔族：裂ける谷・紫黒の霧・爪の手・黒い炎・岩のかけら */
function fiend({ here, U, R, D, SLAM }) {
  const gr = ground(here, R);
  const deep = shaft(here, R, D, { open: gr.u.open });
  floor(here, R, { open: gr.u.open });
  const mist = fog(here, R);
  const under = new THREE.PointLight(0xc41cff, 0, U * 7, 1.6); under.position.set(0, 0, .15); here.add(under);
  const flashL = new THREE.PointLight(0xff4ad0, 0, U * 12, 1.4); flashL.position.set(0, -U * .4, U * 1.6); here.add(flashL);

  const hands = [[Math.PI * 1.04, 1], [-Math.PI * .04, -1]].map(([ang, mirror]) => {
    const holder = new THREE.Group(), g = claw(mirror);
    holder.position.set(Math.cos(ang) * R * .8, Math.sin(ang) * R * .84 - R * .12, .02); holder.rotation.z = ang + Math.PI;
    holder.add(g); here.add(holder);
    return { holder, g };
  });

  /* 炎：奥は高く、手前は低く（札の絵を隠さない） */
  const NF = LIGHT ? 10 : 14;
  const flames = Array.from({ length: NF }, (_, i) => {
    const a = i / NF * Math.PI * 2 + .2, front = Math.sin(a) < -.25, rr = R * (.74 + H(i + 3) * .24);
    const f = flame(here, U * (.75 + H(i) * .45), U * (front ? .8 : 2.1 + H(i + 1) * 1.1), H(i + 2) * 9);
    f.m.position.set(Math.cos(a) * rr, Math.sin(a) * rr * .95, -.06);
    return { ...f, delay: H(i + 4) * 160 };
  });

  /* 岩のかけら */
  const NR = LIGHT ? 14 : 24, rocks = new THREE.InstancedMesh(new THREE.DodecahedronGeometry(1, 0), new THREE.MeshStandardMaterial({ color: 0x2a1b33, roughness: .8, metalness: .2, flatShading: true }), NR);
  rocks.frustumCulled = false; here.add(rocks);
  const dummy = new THREE.Object3D();
  return {
    paint(t, time) {
      const k = io(seg(t, 0, 260)) * (1 - io(seg(t, 1450, 1780)));
      const open = out(seg(t, 130, 560)) * (1 - io(seg(t, 1380, 1700)));
      gr.u.open.value = open; gr.u.cr.value = out(seg(t, 0, 330)) * (1 - io(seg(t, 1500, 1750))); gr.u.time.value = time; gr.u.k.value = k; gr.m.visible = k > .004;
      deep.u.time.value = time; deep.m.visible = open > .012;
      under.intensity = 14 * U * U * open * (.85 + .15 * Math.sin(t / 47));
      flashL.intensity = 30 * U * U * bump(t, SLAM - 30, SLAM + 260);
      for (const f of mist) { f.u.time.value = time; f.u.k.value = io(seg(t, 200, 700)) * (1 - io(seg(t, 1500, 1780))); f.u.push.value = out(seg(t, SLAM, SLAM + 420)); f.m.visible = f.u.k.value > .004; }
  
      hands.forEach(({ holder, g }, i) => {
        const rise = out(seg(t, 360 + i * 60, 680 + i * 60)), grab = seg(t, 680 + i * 60, 800 + i * 60), sink = io(seg(t, 1080 + i * 30, 1330 + i * 30)); // 札が下りる前に谷へ引く
        g.position.set((1 - rise) * .45, 0, (1 - rise) * -1.15 - sink * 1.2 + Math.sin(grab * Math.PI) * -.06);
        g.rotation.y = (1 - rise) * .7 - Math.sin(grab * Math.PI) * .09 + Math.sin(t / 130 + i) * .012;
        holder.scale.setScalar(U * 1.5);
        holder.visible = t > 360 + i * 60 && sink < .98;
      });
  
      for (const f of flames) {
        const g = out(seg(t, 380 + f.delay, 720 + f.delay)) * (1 - io(seg(t, 1320, 1640)));
        f.u.grow.value = g * (1 + .18 * bump(t, SLAM, SLAM + 260)); f.u.k.value = Math.min(1, g * 1.6); f.u.time.value = time; f.m.visible = g > .01;
      }
  
      for (let i = 0; i < NR; i++) {
        const born = 260 + H(i + 30) * 420, age = seg(t, born, born + 1150), a = H(i + 31) * 6.283, rr = R * (.5 + H(i + 32) * .55);
        const z = -.4 + out(seg(age, 0, .5)) * U * (.35 + H(i + 33) * 1.15) - inn(seg(age, .6, 1)) * U * 1.8;
        dummy.position.set(Math.cos(a) * rr * (1 + age * .2), Math.sin(a) * rr * (1 + age * .2), z);
        dummy.rotation.set(age * 5 + i, age * 3 + i * 2, i);
        dummy.scale.setScalar(age > 0 && age < 1 ? U * (.035 + H(i + 34) * .085) : 0);
        dummy.updateMatrix(); rocks.setMatrixAt(i, dummy.matrix);
      }
      rocks.instanceMatrix.needsUpdate = true;
    },
    motes(t, motes) {
      const open = gr.u.open.value;
      for (let n = 0; n < (LIGHT ? 90 : 170); n++) { // 谷の底から舞い上がる火の粉
        const born = 220 + H(n + 60) * 1000, q = seg(t, born, born + 560 + H(n + 61) * 420); if (q <= 0 || q >= 1) continue;
        const a = H(n + 62) * 6.283 + q * 1.6, rr = Math.sqrt(H(n + 63)) * R * .82;
        motes.put(Math.cos(a) * rr, Math.sin(a) * rr, -D * .35 + out(q) * (D * .35 + U * (.5 + H(n + 64) * 1.5)), U * (.015 + H(n + 65) ** 2 * .075), n % 5 ? [1.5, .15, 2] : [2.4, .5, 1.1], Math.sin(q * Math.PI) * (open > .02 ? 1 : .4));
      }
    },
    quakes: [[690, 3.5, 260], [750, 3, 260]],
  };
}

/* ---------- 闇・魔法使い族：立体の魔法陣・紫の霧・魔力の渦風・開く魔導書と舞うページ・稲光 ---------- */
function circle(parent, r, u0) {
  const u = { k: { value: 0 }, draw: { value: 0 }, turn: { value: 0 }, time: { value: 0 }, ...u0 };
  const m = plane(r * 2.1, r * 2.1, u, 'varying vec2 p; void main(){ p = uv * 2.1 - 1.05; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    `varying vec2 p; uniform float k, draw, turn, time; ${NOISE}
    float ln(float d, float w){ return exp(-pow(d / w, 2.)); }
    float seg2(vec2 q, vec2 a, vec2 b){ vec2 pa = q - a, ba = b - a; return length(pa - ba * clamp(dot(pa, ba) / dot(ba, ba), 0., 1.)); }
    void main(){
      float r = length(p), a0 = atan(p.y, p.x), a = a0 + turn;
      float shown = smoothstep(0., .08, draw * 1.1 - fract(a0 / 6.28318 + .25));       // 線が一筆で描かれていく
      vec2 q = vec2(cos(a), sin(a)) * r;
      float l = ln(r - .98, .012) + ln(r - .91, .006) + ln(r - .64, .009) + ln(r - .27, .007);
      for (int i = 0; i < 6; i++) { float x = float(i) * 1.0472, y = x + 2.0944;       // 六芒星
        l += ln(seg2(q, vec2(cos(x), sin(x)) * .64, vec2(cos(y), sin(y)) * .64), .007); }
      for (int i = 0; i < 6; i++) { float x = float(i) * 1.0472 + .5236; l += ln(abs(length(q - vec2(cos(x), sin(x)) * .64) - .085), .007); }
      float cell = floor((a / 6.28318 + .5) * 30.), fx = fract((a / 6.28318 + .5) * 30.);  // 文字の帯
      vec2 g = vec2((fx - .5) * .165, r - .775);
      if (abs(g.y) < .09 && fx > .12 && fx < .88) for (int j = 0; j < 4; j++) { float h = cell * 7.3 + float(j) * 3.1;
        vec2 s0 = (floor(vec2(h2(vec2(h, 1.)), h2(vec2(h, 2.))) * 3.) - 1.) * vec2(.04, .055), s1 = (floor(vec2(h2(vec2(h, 3.)), h2(vec2(h, 4.))) * 3.) - 1.) * vec2(.04, .055);
        l += ln(seg2(g, s0, s1), .006) * .8; }
      l = min(l, 1.6) * shown;
      float haze = (1. - smoothstep(.2, 1.05, r)) * .2 * fb(q * 4. + vec2(time, -time)) * draw;
      vec3 col = mix(vec3(.42, .1, 1.), vec3(.9, .75, 1.25), smoothstep(.7, 1.4, l));
      float al = clamp(l + haze, 0., 1.) * k; if (al < .01) discard;
      gl_FragColor = vec4(col * (1. + .35 * l), al); }`, { side: THREE.DoubleSide });
  m.renderOrder = -1.5; parent.add(m);
  return { m, u };
}
/* 渦風：螺旋の帯。光の尾が下から上へ走る */
function ribbon(parent, U, i, n) {
  const N = 90, pos = [], uv = [], idx = [];
  for (let k = 0; k <= N; k++) {
    const v = k / N, a = v * 7.2 + i / n * 6.283, r = U * (1.05 - .45 * v + .1 * Math.sin(v * 9 + i)), z = v * U * 2.3, w = U * .2 * Math.sin(v * Math.PI);
    pos.push(Math.cos(a) * r, Math.sin(a) * r, z - w, Math.cos(a) * r * 1.04, Math.sin(a) * r * 1.04, z + w);
    uv.push(v, 0, v, 1);
    if (k < N) idx.push(k * 2, k * 2 + 1, k * 2 + 2, k * 2 + 1, k * 2 + 3, k * 2 + 2);
  }
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); geo.setIndex(idx);
  const u = { k: { value: 0 }, head: { value: 0 }, time: { value: 0 }, seed: { value: i * 3.7 } };
  const m = new THREE.Mesh(geo, new THREE.ShaderMaterial({ uniforms: u, transparent: true, depthWrite: false, side: THREE.DoubleSide,
    vertexShader: 'varying vec2 v; void main(){ v = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: `varying vec2 v; uniform float k, head, time, seed; ${NOISE}
      void main(){ float back = head - v.x; if (back < 0.) discard;
        float n = fb(vec2(v.x * 14. - time * 7. + seed, v.y * 2.5));
        float al = exp(-back * 2.2) * smoothstep(0., .5, .5 - abs(v.y - .5)) * smoothstep(.25, .75, n + .2) * k; if (al < .01) discard;
        vec3 col = mix(vec3(.04, 0., .09), vec3(.75, .28, 1.35), smoothstep(.45, .85, n)) + vec3(.7, .65, 1.) * exp(-back * 22.);
        gl_FragColor = vec4(col, al); }` }));
  m.renderOrder = 2.5; m.frustumCulled = false; parent.add(m);
  return { m, u };
}
function runePage(seed) {
  const c = document.createElement('canvas'); c.width = 128; c.height = 180; const x = c.getContext('2d');
  x.fillStyle = '#e9ddc0'; x.fillRect(0, 0, 128, 180); x.strokeStyle = '#8a6a9a'; x.lineWidth = 4; x.strokeRect(7, 7, 114, 166);
  x.strokeStyle = '#3c2154'; x.lineWidth = 3.5;
  for (let row = 0; row < 8; row++) for (let col = 0; col < 6; col++) { x.beginPath(); for (let j = 0; j < 4; j++) { const h = seed * 31 + row * 13 + col * 7 + j; const px = 18 + col * 17 + Math.floor(H(h) * 3) * 4.5, py = 20 + row * 19 + Math.floor(H(h + 1) * 3) * 5.5; j ? x.lineTo(px, py) : x.moveTo(px, py); } x.stroke(); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}
/* 魔導書：革の表紙2枚・紙の束・めくれるページ。局所の x＝左右、y＝上下、z＝開いた面の向き。幅 2 */
function grimoire(pages) {
  const g = new THREE.Group();
  const leather = new THREE.MeshStandardMaterial({ color: 0x35114f, roughness: .45, metalness: .3, emissive: 0x14041f });
  const gold = new THREE.MeshStandardMaterial({ color: 0xd9b56a, roughness: .28, metalness: .9, emissive: 0x2a1a00 });
  const paper = new THREE.MeshStandardMaterial({ color: 0xe6d9ba, roughness: .8, emissive: 0x3a2c48 });
  const halves = [-1, 1].map(side => {
    const h = new THREE.Group();
    const cover = new THREE.Mesh(new THREE.BoxGeometry(1.02, 1.36, .09), leather); cover.position.set(side * .51, 0, -.09);
    const stack = new THREE.Mesh(new THREE.BoxGeometry(.93, 1.24, .12), paper); stack.position.set(side * .47, 0, .01);
    const top = new THREE.Mesh(new THREE.PlaneGeometry(.93, 1.24), new THREE.MeshBasicMaterial({ map: pages[side < 0 ? 0 : 1] })); top.position.set(side * .47, 0, .072);
    h.add(cover, stack, top);
    for (const [y, x] of [[.63, .97], [-.63, .97], [.63, .08], [-.63, .08]]) { const k = new THREE.Mesh(new THREE.OctahedronGeometry(.075), gold); k.position.set(side * x, y, -.05); h.add(k); }
    g.add(h); return h;
  });
  const flips = [0, 1, 2].map(i => {
    const geo = new THREE.PlaneGeometry(.92, 1.22, 14, 1).translate(.46, 0, 0), m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ map: pages[i % 2], side: THREE.DoubleSide }));
    m.userData.base = Float32Array.from(geo.attributes.position.array); g.add(m); return m;
  });
  g.traverse(o => { o.renderOrder = 1; });
  return {
    g,
    set(open, t) {
      halves[0].rotation.y = (1 - open) * 1.45 + .16; halves[1].rotation.y = -((1 - open) * 1.45 + .16);
      flips.forEach((m, i) => {
        const p = ((t - i * 130) / 390) % 1, a = .16 + clamp(p) * (Math.PI - .32), pos = m.geometry.attributes.position, b = m.userData.base;
        m.visible = open > .85 && t > i * 130;
        for (let k = 0; k < pos.count; k++) { const x = b[k * 3], bend = Math.sin(x / .92 * Math.PI) * .2 * Math.sin(clamp(p) * Math.PI); pos.setXYZ(k, x * Math.cos(a) + bend * .3, b[k * 3 + 1], x * Math.sin(a) + .08 + bend); }
        pos.needsUpdate = true;
      });
    },
  };
}
/* 稲妻：空から魔法陣へ落ちる、折れた細い筒。枝を1本 */
function bolt(parent, U, seed, x, y) {
  const mat = new THREE.MeshBasicMaterial({ color: new THREE.Color(2.4, 2, 3.4), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending });
  const g = new THREE.Group();
  const path = (from, to, n, jit, r) => {
    const pts = []; for (let i = 0; i <= n; i++) { const v = i / n, w = Math.sin(v * Math.PI) * jit; pts.push(new THREE.Vector3(lerp(from.x, to.x, v) + (H(seed + i * 3) - .5) * w, lerp(from.y, to.y, v) + (H(seed + i * 3 + 1) - .5) * w, lerp(from.z, to.z, v))); }
    const curve = new THREE.CurvePath(); for (let i = 0; i < n; i++) curve.add(new THREE.LineCurve3(pts[i], pts[i + 1]));
    g.add(new THREE.Mesh(new THREE.TubeGeometry(curve, n * 4, r, 5), mat)); return pts;
  };
  const pts = path(new THREE.Vector3(x * 1.7, y * 1.7 + U, U * 4.6), new THREE.Vector3(x, y, .02), 11, U * .75, U * .022);
  path(pts[5], new THREE.Vector3(x * 1.9, y * 1.2, U * .9), 6, U * .45, U * .011);
  g.renderOrder = 3; parent.add(g);
  return { set(a) { g.visible = a > .02; mat.opacity = a; } };
}

function mage({ here, U, SLAM, deg }) {
  const darkU = { k: { value: 0 }, R: { value: U * 2.2 }, c: { value: new THREE.Vector2() } };
  const dark = plane(U * 5, U * 5, darkU, WORLD, 'varying vec2 p; uniform float k; void main(){ float al = (1. - smoothstep(.35, 1.1, length(p))) * .8 * k; if (al < .01) discard; gl_FragColor = vec4(.014, .0, .04, al); }');
  dark.renderOrder = -3; here.add(dark);
  const floorC = circle(here, U * 1.85); floorC.m.position.z = .02;
  const mid = circle(here, U * 1.15), high = circle(here, U * .7);
  const back = circle(here, U * 1.55); back.m.rotation.x = deg;
  const mist = fog(here, U * 1.3);
  const NRB = LIGHT ? 3 : 5, ribbons = Array.from({ length: NRB }, (_, i) => ribbon(here, U, i, NRB));
  const pages = [runePage(1), runePage(2)], book = grimoire(pages); here.add(book.g);
  const sheets = Array.from({ length: LIGHT ? 10 : 18 }, (_, i) => {
    const geo = new THREE.PlaneGeometry(U * .24, U * .34, 6, 1), p = geo.attributes.position;
    for (let k = 0; k < p.count; k++) p.setZ(k, Math.sin((p.getX(k) / (U * .24) + .5) * Math.PI) * U * .07);
    const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ map: pages[i % 2], side: THREE.DoubleSide, transparent: true })); here.add(m); return m;
  });
  const bolts = [[730, -1.45, .35, 3], [920, 1.5, -.1, 41], [SLAM, -.85, -.75, 77], [SLAM + 40, .95, .7, 113], [SLAM + 90, .1, 1.45, 151]].map(([at, x, y, seed]) => ({ at, ...bolt(here, U, seed, x * U, y * U) }));
  const lamp = new THREE.PointLight(0x9a5cff, 0, U * 8, 1.5); lamp.position.set(0, -U * .2, U * .8); here.add(lamp);

  return {
    rim: [.55, .3, 1.3],
    dust: [[.16, .06, .5], [1.2, .9, 2.8]],
    quakes: [[730, 4, 200], [920, 4, 200]],
    paint(t, time) {
      const k = io(seg(t, 0, 220)) * (1 - io(seg(t, 1450, 1780)));
      darkU.k.value = k; dark.visible = k > .004;
      floorC.u.k.value = k; floorC.u.draw.value = out(seg(t, 20, 520)); floorC.u.turn.value = time * 1.1; floorC.u.time.value = time; floorC.m.scale.setScalar(1 + .12 * bump(t, SLAM, SLAM + 300)); floorC.m.visible = k > .004;
      const tower = (c, t0, z, spd) => { const g = out(seg(t, t0, t0 + 320)), gone = io(seg(t, 1100, 1330)); c.u.k.value = g * (1 - gone) * .9; c.u.draw.value = g; c.u.turn.value = time * spd; c.u.time.value = time; c.m.position.z = U * z * g * (1 - gone * .8); c.m.visible = c.u.k.value > .004; };
      tower(mid, 280, .45, -1.9); tower(high, 420, .92, 2.8);
      const bg = out(seg(t, 520, 880)), bgone = io(seg(t, 1120, 1360));                  // 札の後ろに立つ魔法陣
      back.u.k.value = bg * (1 - bgone) * .85; back.u.draw.value = bg; back.u.turn.value = -time * .9; back.u.time.value = time; back.m.visible = back.u.k.value > .004;
      back.m.position.set(0, U * 1.45, U * .95); back.m.scale.setScalar(.6 + .4 * bg);
      for (const f of mist) { f.u.time.value = time; f.u.k.value = io(seg(t, 150, 650)) * (1 - io(seg(t, 1500, 1780))) * .85; f.u.push.value = out(seg(t, SLAM, SLAM + 420)); f.m.visible = f.u.k.value > .004; }
      ribbons.forEach(({ m, u }, i) => { u.head.value = lerp(0, 1.5, out(seg(t, 250 + i * 40, 1100 + i * 30))); u.k.value = 1 - io(seg(t, 1080, 1300)); u.time.value = time; m.rotation.z = time * 4.2; m.visible = t > 250 && u.k.value > .01; });
      const rise = out(seg(t, 330, 700)), close = io(seg(t, 1060, 1300));
      book.g.visible = t > 330 && close < .98;
      book.g.position.set(0, -U * (.55 + .25 * rise), U * (.05 + .7 * rise - .9 * close));
      book.g.rotation.set(deg * .55, Math.sin(time * 4) * .06, Math.sin(time * 3) * .03);
      book.g.scale.setScalar(U * .95 * (.5 + .5 * rise) * (1 - close * .6));
      book.set(rise * (1 - close), t - 520);
      sheets.forEach((m, i) => {
        const born = 520 + H(i + 200) * 420, q = seg(t, born, born + 620 + H(i + 201) * 260), a = H(i + 202) * 6.283 + q * 4.5, r = U * (.25 + out(q) * (1 + H(i + 203) * .9));
        m.visible = q > 0 && q < 1;
        m.position.set(Math.cos(a) * r, Math.sin(a) * r * .8 - U * .3 * (1 - q), U * (.4 + out(q) * (.5 + H(i + 204) * 1.8)));
        m.rotation.set(q * 5 + i, q * 7 + i * 2, a); m.material.opacity = 1 - seg(q, .7, 1);
      });
      for (const b of bolts) { const age = t - b.at; b.set(age >= 0 && age < 170 ? (1 - age / 170) * (.55 + .45 * (Math.sin(age / 9) > -.3 ? 1 : 0)) : 0); }
      lamp.intensity = U * U * (9 * k + 40 * bolts.reduce((a, b) => Math.max(a, bump(t, b.at, b.at + 150)), 0));
    },
    motes(t, motes) {
      for (let n = 0; n < (LIGHT ? 90 : 160); n++) { // 魔法陣から螺旋を描いて昇る光の粒
        const born = 150 + H(n + 60) * 900, q = seg(t, born, born + 620 + H(n + 61) * 380); if (q <= 0 || q >= 1) continue;
        const a = H(n + 62) * 6.283 + q * 3.5, rr = U * (.4 + H(n + 63) * 1.35) * (1 - q * .45);
        motes.put(Math.cos(a) * rr, Math.sin(a) * rr, out(q) * U * (.4 + H(n + 64) * 2), U * (.014 + H(n + 65) ** 2 * .06), n % 4 ? [1, .4, 2.4] : [1.9, 1.7, 2.6], Math.sin(q * Math.PI));
      }
    },
  };
}

const THEME = { dfiend: fiend, dmage: mage };

export function build(ctx) {
  const kind = ctx.kind, host = ctx.host || null;
  for (const a of host?.fx3dRoot?.()?.querySelector('#board')?.getAnimations?.() || []) { try { a.finish(); } catch { /* 終わりの無い動きはそのまま */ } }
  const view = host ? host.fx3dView() : dummyView(), G = geometry(view), high = borrow(), env = high.env;
  const W = innerWidth, Hh = innerHeight, deg = G.deg;
  const K = Math.min(G.board.width / 5.8, G.board.height / 7.6);
  const at = r => ({ x: (r.left + r.width / 2 - view.cx) / K, y: -(r.top + r.height / 2 - view.cy) / K, w: r.width / K, h: r.height / K });

  const camera = new THREE.PerspectiveCamera(2 * Math.atan(Hh / 2 / P) * 180 / Math.PI, W / Hh, .1, 200);
  camera.position.set(-(view.cx - W / 2) / K, (view.cy - Hh / 2) / K, P / K);
  camera.zoom = G.k;
  camera.setViewOffset(W, Hh, -(view.cx - W / 2) * (1 - G.k), -((view.cy - Hh / 2) * (1 - G.k) + G.up), W, Hh);
  camera.updateProjectionMatrix(); camera.updateMatrixWorld();

  const scene = new THREE.Scene(), table = new THREE.Group();
  table.rotation.x = -deg; scene.add(table); scene.environment = env;
  scene.add(new THREE.AmbientLight(0x8a70b0, .45));
  const sun = new THREE.DirectionalLight(0xe8dcff, 1.5); sun.position.set(-2.5, 3, 6); scene.add(sun);

  const c = ctx.cards?.[0] || { uid: 0, code: null, seat: 0, zone: '0:mz:2' };
  const zr = view.zones[c.zone] || view.zones[`${c.seat ?? 0}:mz:2`] || view.zones['0:mz:2'], slot = at(G.flat(zr));
  const fit = (() => {
    for (const x of Object.values(view.cards)) {
      if (!x.zone?.includes(':mz:') || !view.zones[x.zone] || x.rect.width >= x.rect.height) continue;
      const r = at(G.flat(x.rect)).w / at(G.flat(view.zones[x.zone])).w; if (r > .5 && r < .98) return r;
    }
    return .72;
  })();
  const U = slot.w, R = U * 1.3, D = U * 1.5, sB = U * fit / CW;
  const center = new THREE.Vector3(slot.x, slot.y, THICK / 2 + .006), SLAM = 1250;

  const here = new THREE.Group(); here.position.set(slot.x, slot.y, 0); table.add(here);
  const theme = THEME[kind]({ here, table, U, R, D, SLAM, deg, center });
  const motes = softMotes(here, LIGHT ? 260 : 440, { order: 3.6 });

  const tex = cv => { const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; };
  const face = c.code && host ? tex(fieldFace(host.fx3dCard(c.code), c.atk, c.def)) : tex(blank('#5b3a7d'));
  const card = card3(face, tex(host ? host.fx3dBack() : blank('#6b3a14'))); table.add(card.g);
  card.u.rimC.value.set(...theme.rim || [.9, .16, 1.2]);
  card.g.traverse(o => { o.renderOrder = 4; }); // 札は炎と霧より手前に描く（絵を隠さない）

  const shadeU = { k: { value: 0 } };
  const shade = plane(CW * sB * 1.6, CH * sB * 1.45, shadeU, 'varying vec2 v; void main(){ v = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }', 'uniform float k; varying vec2 v; void main(){ vec2 p = (v - .5) * vec2(1.6, 1.45); float d = length(max(abs(p) - vec2(.36), 0.)); gl_FragColor = vec4(0., 0., .02, k * exp(-d * d * 30.)); }');
  shade.renderOrder = -.5; table.add(shade);

  const quake = (t, t0, amp, dur) => t < t0 || t > t0 + dur ? 0 : amp * Math.exp(-(t - t0) / dur * 3.4) * Math.sin((t - t0) / 17);
  let shake = 0, light = 1;

  const paint = t => {
    const time = t / 1000;
    theme.paint(t, time);

    motes.begin();
    theme.motes(t, motes);
    const q = seg(t, SLAM, SLAM + 480);
    if (q > 0 && q < 1) for (let n = 0; n < (LIGHT ? 80 : 150); n++) { // 叩きつけた土ぼこりと紫の火花
      const a = H(n + 90) * 6.283, d = out(q) * U * (.35 + H(n + 91) * 1.35), big = n % 6 === 0;
      motes.put(Math.cos(a) * (CW * sB * .5 + d), Math.sin(a) * (CH * sB * .45 + d), .04 + Math.sin(q * Math.PI) * H(n + 92) * U * .5, U * (big ? .2 + q * .25 : .02 + H(n + 93) * .05), big ? theme.dust?.[0] || [.35, .08, .5] : theme.dust?.[1] || [2.2, .5, 2.4], (1 - q) * (big ? .3 : 1));
    }
    motes.end();

    /* 札：浮く → 手前へ立ち上がって大きく見せる → 叩きつける */
    const up = io(seg(t, 380, 860)), fall = inn(seg(t, 1120, SLAM)), lift = up * (1 - fall);
    const hover = Math.sin(t / 150) * .02 * lift;
    card.g.position.set(center.x, center.y + U * .95 * lift, center.z + .07 * bump(t, 60, 380) + (U * 1.55 + hover) * lift + .1 * bump(t, 1040, 1180));
    card.g.scale.setScalar(sB * (1 + .7 * lift));
    card.g.rotation.set(deg * lift, Math.sin(seg(t, 420, 1100) * Math.PI * 2) * .16 * lift, 0);
    card.u.sheen.value = lerp(-.2, 1.2, seg(t, 820, 1120)); card.u.shine.value = bump(t, 820, 1120) * .45;
    card.u.rim.value = Math.max(bump(t, 300, 1180) * .95, bump(t, SLAM, SLAM + 320) * .8);
    card.u.bend.value = t > SLAM ? .15 * Math.exp(-(t - SLAM) / 80) * Math.sin((t - SLAM) / 25) * (1 - seg(t, 1620, 1760)) : 0;
    shade.position.set(center.x + lift * U * .12, center.y - lift * U * .1, .012); shade.scale.setScalar(sB ? 1 + lift * .4 : 1); shadeU.k.value = .45 * (1 - lift * .6) * (1 - io(seg(t, 1650, 1800)) * .2);

    shake = (theme.quakes.reduce((a, q) => a + quake(t, ...q), 0) + quake(t, SLAM, 11, 420)) * (t < 1700 ? 1 : 0);
    light = 1 - .5 * io(seg(t, 0, 300)) * (1 - io(seg(t, 1420, 1780))) + .55 * bump(t, SLAM - 20, SLAM + 170);
  };

  const canvas = high.r.domElement;
  high.r.setPixelRatio(Math.min(LIGHT ? 1.5 : 2, devicePixelRatio || 1)); high.r.setSize(W, Hh, false);
  { const b = high.r.getDrawingBufferSize(new THREE.Vector2()); high.post.size(b.x, b.y); const t = high.post.target; if (!t.depthBuffer) { t.depthBuffer = true; t.dispose(); } }
  const render = () => high.post.render(scene, camera);
  const SAMPLES = [.2, .4, .55, .72, .9].map(p => DUR[kind] * p);

  let mounted = false, failed = false, gone = false;
  const api = {
    end: DUR[kind],
    layout() {},
    async compile(stopped) { return compileBit(scene, camera, [[high.r, high.post.target, 0, env]], SAMPLES.map(x => () => paint(x)), stopped); },
    draw(t) {
      if (failed || gone) return;
      try {
        if (!host) { for (const x of SAMPLES) { paint(x); render(); } return; }
        paint(Math.min(t, DUR[kind]));
        render();
        if (!mounted) {
          mounted = true;
          canvas.style.cssText = 'position:fixed;left:0;top:0;width:100%;height:100%;pointer-events:none;z-index:40';
          host.fx3dOverlay(canvas);
        }
        canvas.style.translate = shake ? `${shake}px ${shake * .6}px` : '';
        host.fx3dLook?.(light, shake, shake * .6);
        host.fx3dHide(c.uid, true); // 本物の札は隠して、演出が描く札にする（終わったら戻る）
      } catch (e) {
        if (!mounted) throw e;
        console.warn('[演出] 途中で描けない→切り上げ', e && e.message || e); failed = true; this.end = 0; high.r.clear();
      }
    },
    dispose() {
      if (gone) return;
      gone = true;
      high.r.setRenderTarget(null); high.r.clear(); canvas.style.translate = ''; canvas.remove();
      scene.traverse(o => { o.geometry?.dispose(); if (o.isInstancedMesh) o.dispose(); for (const m of [o.material].flat()) { if (!m) continue; m.map?.dispose(); m.uniforms?.map?.value?.dispose(); } });
      pool.push(high);
    },
  };
  return api;
}

export async function prepare() {
  for (const kind of Object.keys(DUR)) { const a = build({ host: null, kind }); await a.compile(() => false); a.draw(0); a.dispose(); }
}

function blank(color) { const c = document.createElement('canvas'); c.width = 236; c.height = 344; const x = c.getContext('2d'); x.fillStyle = color; x.fillRect(0, 0, 236, 344); return c; }
