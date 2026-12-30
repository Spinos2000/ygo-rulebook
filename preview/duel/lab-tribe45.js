// レベル5以上の召喚の演出（属性×種族ごと）。12-14 演出。まず 'dfiend'＝闇・悪魔族。
// レベル5以上の召喚は、普通の召喚（lab-summon45.js）の動きを流さず、この部品が札を出どころから受け取って、浮かせて、着地を1回だけする（先輩 12-14「2回フィールドにカードが付くのを修正」）。約1.8秒。音はまだ
// どの召喚からでも同じ組に入れる：出どころは cards[0].rect（手札・墓地・デッキなどの画面の四角。angle＝傾き）。rect が無ければ置き場から浮き上がる。
//   ctx.entry＝'normal'通常｜'advance'アドバンス（上がる途中で一回転。リリースの演出は呼ぶ側が先に流す）｜'flip'反転（伏せた横向きから起き上がりながら表に）｜'special'特殊召喚
// 卓は呼ぶ側が tiltTo(盤, true) を始めた直後（同じコマの中）に build() を呼ぶと、傾くのと同時に札が動き出す。組を足す時は、札の動きは書かなくてよい（ここが共通で持つ）
// 流れ：札の下から亀裂が走る → 盤が裂けて赤紫の深い谷が開く → 大きな爪の手が両側の縁をつかみ、黒い炎が吹き上がる中を札が手前へ立ち上がる
//      → 札が叩きつけられて紫の閃光・揺れ・土ぼこり → 谷が閉じて爪と炎が沈み、明るさが戻る
// 6素材：メイン背景＝裂けて開く赤紫の谷（段のある岩の壁）／背景エフェクト＝盤の面を這う紫黒の霧／メインオブジェクト＝召喚した札
//        ／その横＝吹き上がる黒い炎／サブ＝縁をつかむ爪の手と舞う岩のかけら／メインエフェクト＝盤の暗転・紫の閃光・揺れ
// ctx：{ host: { fx3dRoot?, fx3dView, fx3dCard, fx3dBack, fx3dHide, fx3dLook?, fx3dOverlay(canvas) } | null, kind, entry?, cards: [{ uid, code, seat, zone, atk?, def?, rect?, angle? }] }（最初の1枚だけ）
// 最後のコマは、札だけが置き場にある（卓の札とぴったり同じ）。終わったら呼び出し側が本物に替える
import { THREE, environment, bloomPipeline, LIGHT, sharedSurfaces } from './lab-3d.js';
import { geometry, dummyView, compileBit } from './lab-battle45.js?v=20261218010000';
import { softMotes } from './lab-soft.js';
import { card3, fieldFace } from './lab-summon45.js?v=20261218110000';

const P = 900, CW = .9, CH = CW * 344 / 236, THICK = .065;
export const DUR = { dfiend: 1800, dmage: 1800, lmech: 1800, dwar: 1800, ddragon: 1800, ewar: 1800, ldragon: 1800, edino: 1800, dmech: 1800, lwar: 1800, lmage: 1800, lthunder: 1800, ebug: 1800, bwar: 1800, beast: 1800, erock: 1800 };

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

/** 使っていない描く面は小さくする（iPhone は画面の大きさの面を持ったままだと、端末に消されやすい）。次に使う時は大きさを決め直すので、そのまま使える */
const park = s => { for (const x of s) { x.r.setSize(1, 1, false); x.post.size(1, 1); } };
const pool = globalThis.__fxSurfPool ||= []; // 墓地・召喚の演出で、同じ描く面を回して使う（端末の面の数の上限を超えない）
function borrow(hold) {   // 描く面は、バトルの演出と同じ1組を順番に使う（残り表20番：面の数）。使っている間は ほかに使わせない
  const pair = sharedSurfaces(!hold); if (hold) pair.held = true;   // 裏の用意（host が無い）は、使っている最中の組でも借りて、止めない
  return { r: pair.high.r, post: pair.high.post, env: pair.env, pair, hold };
}
const giveBack = h => { if (h.pair && h.hold) h.pair.held = false; };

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

/* ---------- 光・機械族：組み上がる鋼の床・開く発進口（深い縦穴）・白い蒸気・噛み合う歯車と作業アーム・青白い電気と火花 ----------
   6素材：メイン背景＝鋼の床と発進口の縦穴／背景エフェクト＝白い蒸気／メインオブジェクト＝召喚した札／その横＝青白い電気と火花
          ／サブ＝噛み合う歯車と作業アーム／メインエフェクト＝盤の暗転・白い閃光・重い揺れ */
const canvasTex = (w, h, draw) => { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; };
const steelTex = (hazard) => canvasTex(256, 256, (x, w, h) => {
  const g = x.createLinearGradient(0, 0, w, h); g.addColorStop(0, '#aab6c8'); g.addColorStop(.5, '#77849a'); g.addColorStop(1, '#939fb4'); x.fillStyle = g; x.fillRect(0, 0, w, h);
  for (let i = 0; i < 900; i++) { x.fillStyle = H(i + 5) > .5 ? 'rgba(255,255,255,.07)' : 'rgba(0,0,10,.09)'; x.fillRect(H(i) * w - 30, H(i + 1) * h, 20 + H(i + 2) * 70, 1); }  // 削り目
  x.strokeStyle = 'rgba(15,20,32,.75)'; x.lineWidth = 6; x.strokeRect(6, 6, w - 12, h - 12);
  x.strokeStyle = 'rgba(230,240,255,.35)'; x.lineWidth = 2; x.strokeRect(11, 11, w - 22, h - 22);
  x.strokeStyle = 'rgba(20,26,40,.55)'; x.lineWidth = 4; x.beginPath(); x.moveTo(12, h * .62); x.lineTo(w * .34, h * .62); x.lineTo(w * .46, h * .38); x.lineTo(w - 12, h * .38); x.stroke();
  for (const [bx, by] of [[24, 24], [w - 24, 24], [24, h - 24], [w - 24, h - 24]]) { const r = x.createRadialGradient(bx - 3, by - 3, 1, bx, by, 9); r.addColorStop(0, '#eef4ff'); r.addColorStop(1, '#2a3346'); x.fillStyle = r; x.beginPath(); x.arc(bx, by, 8, 0, Math.PI * 2); x.fill(); }
  if (hazard) { x.save(); x.beginPath(); x.rect(0, h * .72, w, h * .18); x.clip(); x.fillStyle = '#c9a23a'; x.fillRect(0, 0, w, h); x.fillStyle = '#1b1d24'; for (let i = -6; i < 12; i++) { x.beginPath(); x.moveTo(i * 44, h); x.lineTo(i * 44 + 22, h); x.lineTo(i * 44 + 82, h * .6); x.lineTo(i * 44 + 60, h * .6); x.fill(); } x.restore(); }
});
/* 盤の面より下の物は見せない（色は出さず奥行きだけ）。hole の内側（四角い口）は抜く */
function mask(scene, size, hole = { value: new THREE.Vector2() }) {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(size, size), new THREE.ShaderMaterial({ uniforms: { hole }, colorWrite: false,
    vertexShader: 'varying vec2 p; void main(){ p = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: 'varying vec2 p; uniform vec2 hole; void main(){ if (abs(p.x) < hole.x && abs(p.y) < hole.y) discard; gl_FragColor = vec4(0.); }' }));
  m.position.z = -.004; m.renderOrder = -10; scene.add(m);
}
/* 足元の暗がり */
function gloom(scene, size, rgb, strength) {
  const u = { k: { value: 0 }, R: { value: size * .45 }, c: { value: new THREE.Vector2() } };
  const m = plane(size, size, u, WORLD, `varying vec2 p; uniform float k; void main(){ float al = (1. - smoothstep(.3, 1.1, length(p))) * ${strength.toFixed(2)} * k; if (al < .01) discard; gl_FragColor = vec4(${rgb}, al); }`);
  m.renderOrder = -3.5; scene.add(m);
  return k => { u.k.value = k; m.visible = k > .004; };
}
/* 煙・蒸気・砂ぼこり：ちぎれた形の薄い雲を、高さを変えて何枚も重ねる（目の方を向く） */
function puffs(parent, n, deg, order = 3.2) {
  const geo = new THREE.PlaneGeometry(1, 1);
  const list = Array.from({ length: n }, (_, i) => {
    const u = { k: { value: 0 }, age: { value: 0 }, seed: { value: H(i + 900) * 40 }, c0: { value: new THREE.Vector3() }, c1: { value: new THREE.Vector3() } };
    const m = new THREE.Mesh(geo, new THREE.ShaderMaterial({ uniforms: u, transparent: true, depthWrite: false,
      vertexShader: 'varying vec2 v; void main(){ v = uv - .5; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
      fragmentShader: `varying vec2 v; uniform float k, age, seed; uniform vec3 c0, c1; ${NOISE}
        void main(){ vec2 w = v + (vec2(fb(v * 3.1 + seed), fb(v * 3.1 + seed + 7.3)) - .5) * .34;   // ゆがめて、ちぎれた形にする
          float n = fb(w * 5.2 + vec2(seed, -age * 2.2)), body = 1. - smoothstep(.12, .5, length(w * vec2(1., 1.18)));
          float al = body * smoothstep(.24 + age * .24, .82, n) * k; if (al < .008) discard;
          gl_FragColor = vec4(mix(c0, c1, clamp(v.y * 1.3 + .5 + (n - .5) * .9, 0., 1.)), min(1., al)); }` }));
    m.rotation.x = deg; m.renderOrder = order; m.visible = false; parent.add(m);
    return { m, u };
  });
  return {
    n,
    /* i番目を置く。size＝直径、k＝濃さ、age＝0→1でほどけていく、lo・hi＝下側と上側の色 */
    put(i, x, y, z, size, k, age, lo, hi, spin = 0) {
      const p = list[i]; p.m.visible = k > .006; if (!p.m.visible) return;
      p.m.position.set(x, y, z); p.m.scale.set(size * 1.2, size, 1); p.m.rotation.set(deg, 0, spin);
      p.u.k.value = k; p.u.age.value = age; p.u.c0.value.set(...lo); p.u.c1.value.set(...hi);
    },
    off(i) { list[i].m.visible = false; },
  };
}
/* 歯車：歯のある厚い金属の輪と、軽め穴 */
function gear(parent, r, teeth, thick, mat) {
  const s = new THREE.Shape(), step = Math.PI * 2 / teeth, tooth = Math.min(r * .17, .12 * r + .02);
  for (let i = 0; i < teeth; i++) [[0, r - tooth], [.2, r - tooth], [.32, r], [.66, r], [.78, r - tooth]].forEach(([f, rr], j) => { const a = (i + f) * step; (i || j) ? s.lineTo(Math.cos(a) * rr, Math.sin(a) * rr) : s.moveTo(Math.cos(a) * rr, Math.sin(a) * rr); });
  const holeAt = (x, y, rr) => { const h = new THREE.Path(); h.absarc(x, y, rr, 0, Math.PI * 2, true); s.holes.push(h); };
  holeAt(0, 0, r * .17); for (let i = 0; i < 5; i++) holeAt(Math.cos(i * 1.2566) * r * .48, Math.sin(i * 1.2566) * r * .48, r * .16);
  const geo = new THREE.ExtrudeGeometry(s, { depth: thick, bevelEnabled: true, bevelThickness: thick * .18, bevelSize: thick * .14, bevelSegments: 2, curveSegments: 10 }).translate(0, 0, -thick / 2);
  const g = new THREE.Group(), body = new THREE.Mesh(geo, mat), hub = new THREE.Mesh(new THREE.CylinderGeometry(r * .24, r * .24, thick * 1.9, 18).rotateX(Math.PI / 2), mat);
  g.add(body, hub); parent.add(g); return g;
}
/* 作業アーム：肩・上腕・肘・前腕・2本の爪。先に小さな灯り */
function arm(parent, U, side, steel, dark, lampMat) {
  const root = new THREE.Group(), shoulder = new THREE.Group(), elbow = new THREE.Group(), wrist = new THREE.Group();
  const cyl = (r, len, mat, at = len / 2) => { const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, len, 14).rotateX(Math.PI / 2), mat); m.position.z = at; return m; };
  const joint = r => { const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, r * 2.4, 18), dark); return m; };
  const L1 = U * 1.2, L2 = U * .95;
  shoulder.add(joint(U * .13), cyl(U * .1, L1, steel), cyl(U * .044, L1 * .62, dark, L1 * .48)); shoulder.children[2].position.x = -side * U * .135;
  elbow.position.z = L1; elbow.add(joint(U * .13), cyl(U * .078, L2, steel));
  const collar = cyl(U * .11, U * .18, dark, L2 * .7); elbow.add(collar);
  wrist.position.z = L2; wrist.add(joint(U * .075));
  const fingers = [-1, 1].map(s => { const f = new THREE.Group(), a = new THREE.Mesh(new THREE.BoxGeometry(U * .06, U * .09, U * .22), steel), b = new THREE.Mesh(new THREE.BoxGeometry(U * .06, U * .08, U * .16), steel);
    a.position.set(0, 0, U * .12); b.position.set(-s * U * .04, 0, U * .28); b.rotation.y = -s * .6; f.add(a, b); f.position.x = s * U * .06; wrist.add(f); return f; });
  const lamp = new THREE.Mesh(new THREE.SphereGeometry(U * .04, 10, 8), lampMat); lamp.position.z = U * .1; wrist.add(lamp);
  elbow.add(wrist); shoulder.add(elbow); root.add(shoulder); parent.add(root);
  wrist.scale.setScalar(1.45);
  return { root, shoulder, elbow, fingers };
}
/* 電気：2点の間の折れた細い筒（形を3通り作って、ちらつかせる） */
function arc(parent, U, from, to, seed, rgb = [1.3, 2.4, 3.6]) {
  const mat = new THREE.MeshBasicMaterial({ color: new THREE.Color(...rgb), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending });
  const forms = [0, 1, 2].map(f => {
    const pts = []; for (let i = 0; i <= 9; i++) { const v = i / 9, w = Math.sin(v * Math.PI) * U * .42, s = seed + f * 41 + i * 3; pts.push(new THREE.Vector3(lerp(from.x, to.x, v) + (H(s) - .5) * w, lerp(from.y, to.y, v) + (H(s + 1) - .5) * w, lerp(from.z, to.z, v) + (H(s + 2) - .5) * w)); }
    const path = new THREE.CurvePath(); for (let i = 0; i < 9; i++) path.add(new THREE.LineCurve3(pts[i], pts[i + 1]));
    const m = new THREE.Mesh(new THREE.TubeGeometry(path, 36, U * .013, 5), mat); m.renderOrder = 4.5; parent.add(m); return m;
  });
  return { set(on, t) { const f = Math.floor(t / 55 + seed) % 3; forms.forEach((m, i) => { m.visible = on > .02 && i === f; }); mat.opacity = on; } };
}

function machine({ here, U, SLAM, deg }) {
  const A = U * .86, B = U * 1.08, D = U * 1.7;                         // 発進口の半幅・半奥行き・深さ
  const hole = { value: new THREE.Vector2() };
  mask(here, U * 9, hole);
  const dim = gloom(here, U * 6.4, '.006, .012, .035', .78);
  const metalMap = steelTex(false), hazardMap = steelTex(true);
  const steel = new THREE.MeshStandardMaterial({ color: 0xb9c6da, metalness: .82, roughness: .34, envMapIntensity: 1.5 });
  const plateMat = new THREE.MeshStandardMaterial({ map: metalMap, color: 0x8d9ab0, metalness: .7, roughness: .42, emissive: 0x070b16, envMapIntensity: 1.3 });
  const doorMat = new THREE.MeshStandardMaterial({ map: hazardMap, color: 0xb8c3d6, metalness: .65, roughness: .4, emissive: 0x0a0e1a, envMapIntensity: 1.4 });
  const dark = new THREE.MeshStandardMaterial({ color: 0x333b4e, metalness: .8, roughness: .45, envMapIntensity: 1.2 });
  const glow = new THREE.MeshBasicMaterial({ color: new THREE.Color(.9, 2.3, 3.4) });
  const gearBack = new THREE.MeshStandardMaterial({ color: 0x66748e, metalness: .65, roughness: .58, envMapIntensity: .7 });   // 札の後ろの大歯車は照り返しを抑える

  /* 床：鋼の板が組み上がる */
  const cell = U * .66, plates = [];
  const plateGeo = new THREE.BoxGeometry(cell * .95, cell * .95, U * .09);
  for (let i = -3; i <= 3; i++) for (let j = -3; j <= 3; j++) {
    const x = i * cell, y = j * cell * 1.02, d = Math.hypot(i, j * 1.02);
    if (d > 3.25 || (Math.abs(x) < A + cell * .4 && Math.abs(y) < B + cell * .4)) continue;
    const m = new THREE.Mesh(plateGeo, plateMat); here.add(m); plates.push({ m, x, y, d, delay: d * 55 + H(i * 7 + j) * 70 });
  }

  /* 縦穴：横梁と灯りの帯のある壁 */
  const wallU = { time: { value: 0 }, k: { value: 0 } };
  const wallMat = new THREE.ShaderMaterial({ uniforms: wallU, side: THREE.DoubleSide,
    vertexShader: 'varying vec2 v; void main(){ v = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: `varying vec2 v; uniform float time, k; ${NOISE}
      void main(){ float dep = 1. - v.y, rib = fract(dep * 5.), col_ = fract(v.x * 4.);
        vec3 c = vec3(.045, .065, .11) * (.7 + .5 * n2(v * vec2(60., 6.)));
        c += vec3(.19, .24, .34) * smoothstep(.0, .05, rib) * (1. - smoothstep(.18, .24, rib));       // 横梁の上面
        c *= .55 + .45 * smoothstep(.02, .1, col_) * (1. - smoothstep(.9, .98, col_));                  // 柱の継ぎ目
        float strip = exp(-pow((col_ - .5) * 22., 2.)) * smoothstep(.55, .95, fract(dep * 3.2 - time * 2.6));
        c += vec3(.3, .85, 1.4) * strip * 1.2 + vec3(.1, .45, .9) * exp(-(1. - dep) * 3.2) * .9;
        c *= 1. - dep * .35;
        gl_FragColor = vec4(min(c, vec3(1.)), 1.); }` });
  const shaft = new THREE.Group();
  for (const [w, x, y, rz] of [[A * 2, 0, B, 0], [A * 2, 0, -B, Math.PI], [B * 2, -A, 0, Math.PI / 2], [B * 2, A, 0, -Math.PI / 2]]) {
    const wall = new THREE.Mesh(new THREE.PlaneGeometry(w, D).rotateX(Math.PI / 2).translate(0, 0, -D / 2), wallMat);
    wall.position.set(x, y, 0); wall.rotation.z = rz; shaft.add(wall);
  }
  const bottom = new THREE.Mesh(new THREE.PlaneGeometry(A * 2, B * 2), new THREE.MeshBasicMaterial({ color: new THREE.Color(.1, .5, 1.1) })); bottom.position.z = -D; shaft.add(bottom);
  shaft.renderOrder = -4; here.add(shaft);

  /* 発進口の枠と、角の柱 */
  const frame = new THREE.Group(); here.add(frame);
  for (const [w, h, x, y] of [[A * 2 + U * .34, U * .17, 0, B + U * .085], [A * 2 + U * .34, U * .17, 0, -B - U * .085], [U * .17, B * 2, -A - U * .085, 0], [U * .17, B * 2, A + U * .085, 0]]) {
    const bar = new THREE.Mesh(new THREE.BoxGeometry(w, h, U * .13), steel); bar.position.set(x, y, 0); frame.add(bar);
    const n = Math.round(Math.max(w, h) / (U * .3));
    for (let i = 0; i < n; i++) { const lamp = new THREE.Mesh(new THREE.BoxGeometry(U * .075, U * .035, U * .02), glow), v = (i + .5) / n - .5; lamp.position.set(x + (w > h ? v * w * .94 : 0), y + (w > h ? 0 : v * h * .94), U * .072); if (w <= h) lamp.rotation.z = Math.PI / 2; frame.add(lamp); }
  }
  const corners = [[-1, 1], [1, 1], [-1, -1], [1, -1]].map(([sx, sy]) => new THREE.Vector3(sx * (A + U * .1), sy * (B + U * .1), U * .46));
  const pylons = corners.map(p => { const g = new THREE.Group(), post = new THREE.Mesh(new THREE.CylinderGeometry(U * .06, U * .11, U * .46, 14).rotateX(Math.PI / 2), dark), coil = [0, 1, 2].map(i => { const d = new THREE.Mesh(new THREE.CylinderGeometry(U * (.13 - i * .016), U * (.13 - i * .016), U * .035, 16).rotateX(Math.PI / 2), steel); d.position.z = U * (-.06 + i * .09); return d; }), tip = new THREE.Mesh(new THREE.SphereGeometry(U * .07, 14, 10), glow); post.position.z = -U * .23; tip.position.z = U * .02; g.add(post, tip, ...coil); g.position.copy(p); here.add(g); return g; });

  /* 左右に割れて開く扉 */
  const doors = [-1, 1].map(s => { const m = new THREE.Mesh(new THREE.BoxGeometry(A, B * 2, U * .11), doorMat); here.add(m); return { m, s }; });

  /* 歯車：床の左右で寝て回る組と、札の後ろに立つ大きな組 */
  const gears = [
    [U * .6, 16, -U * 1.62, U * .62, U * .12, false, 1], [U * .36, 10, -U * 1.62 + U * .9, U * .62 + U * .84, U * .11, false, -1.6],
    [U * .52, 14, U * 1.6, -U * .48, U * .12, false, -1.1], [U * .3, 9, U * 2.02, U * .26, U * .11, false, 1.75],
    [U * .72, 20, -U * .86, U * 1.72, U * .78, true, .8], [U * .5, 14, U * .5, U * 1.74, U * 1.12, true, -1.15], [U * .34, 10, U * 1.24, U * 1.76, U * .58, true, 1.6],
  ].map(([r, n, x, y, z, up, spin], i) => { const g = gear(here, r, n, U * .11, up ? (i % 2 ? gearBack : dark) : i % 2 ? steel : dark); g.position.set(x, y, up ? z : U * .12); return { g, x, y, z: up ? z : U * .12, up, spin, i }; });

  const arms = [-1, 1].map(s => ({ s, ...arm(here, U, -s, steel, dark, glow) }));
  const cardAt = (sx, sy) => new THREE.Vector3(sx * U * .6, U * .95 + sy * U * .62, U * 1.55);
  const arcs = [
    ...corners.map((p, i) => arc(here, U, p, cardAt(p.x < 0 ? -1 : 1, p.y > 0 ? 1 : -1), 7 + i * 29)),
    arc(here, U, corners[0], corners[2], 151), arc(here, U, corners[1], corners[3], 191),
  ];
  const steam = puffs(here, LIGHT ? 54 : 96, deg);
  const lamp = new THREE.PointLight(0x58c8ff, 0, U * 8, 1.4); lamp.position.set(0, 0, U * .25); here.add(lamp);
  const flash = new THREE.PointLight(0xeaf6ff, 0, U * 12, 1.3); flash.position.set(0, -U * 1.6, U * 1.6); here.add(flash);

  return {
    rim: [.45, 1.0, 1.7],
    dust: [[.45, .55, .72], [1.5, 2.3, 3.2]],
    lights: [0x7f97c4, 0xe8f4ff],
    quakes: [[250, 4, 180], [520, 6, 230], [1130, 3, 150]],
    paint(t, time) {
      const k = io(seg(t, 0, 220)) * (1 - io(seg(t, 1500, 1780)));
      const open = io(seg(t, 250, 520)) * (1 - io(seg(t, 1100, 1240)));        // 札が下りる前に閉じる
      const gone = io(seg(t, 1470, 1740));
      dim(k);
      hole.value.set(open > .005 ? A * open : 0, open > .005 ? B : 0);
      shaft.visible = open > .005; wallU.time.value = time;
      for (const p of plates) {
        const a = out(seg(t, p.delay * .8, p.delay * .8 + 230)), z = io(seg(t, 1420 + (260 - p.delay) * .5, 1640 + (260 - p.delay) * .5));
        const v = a * (1 - z);
        p.m.position.set(p.x, p.y, lerp(-U * .9, U * .012 - U * .045, v)); p.m.rotation.x = (1 - v) * 1.7; p.m.visible = v > .02;
      }
      const up = out(seg(t, 60, 300)) * (1 - gone);
      frame.position.z = lerp(-U * .3, U * .03, up); frame.visible = up > .02;
      pylons.forEach((g, i) => { const v = out(seg(t, 200 + i * 35, 470 + i * 35)) * (1 - io(seg(t, 1350, 1620))); g.position.z = lerp(-U * .2, corners[i].z, v); g.visible = v > .02; });
      for (const { m, s } of doors) { m.position.set(s * (A / 2 + A * open * 1.04), 0, lerp(-U * .3, U * .022 - U * .055, up) + U * .06 * open); m.visible = up > .02; }
      for (const g of gears) {
        const a = out(seg(t, 230 + g.i * 45, 560 + g.i * 45)), leave = io(seg(t, 1300 + g.i * 20, 1660 + g.i * 20)), v = a * (1 - leave);
        g.g.visible = v > .02; g.g.scale.setScalar(.4 + .6 * v);
        g.g.position.set(g.x * (1 + (1 - v) * .35), g.y, lerp(-U * (g.up ? .9 : .4), g.z, v));
        g.g.rotation.set(g.up ? Math.PI / 2 - deg * .35 : 0, 0, 0); g.g.rotateZ(time * 3.2 * g.spin + g.i);
      }
      const rise = out(seg(t, 330, 660)), reach = io(seg(t, 560, 860)), back = io(seg(t, 1000, 1220));
      for (const r of arms) {
        r.root.position.set(r.s * (A * 1.02 + U * .25 * back), U * .2, lerp(-U * 2.4, -U * .12, rise) - back * U * 2.4);
        r.root.rotation.x = -.34 * reach;
        r.shoulder.rotation.y = -r.s * (.2 - .62 * rise);        // 肩は外へ開き、肘で内へ折れて札をはさむ
        r.elbow.rotation.y = -r.s * (-.15 + 1.2 * reach);
        r.fingers.forEach((f, i) => { f.rotation.y = (i ? 1 : -1) * (.5 - .42 * io(seg(t, 800, 930))); });
        r.root.visible = t > 330 && back < .98;
      }
      const zap = seg(t, 640, 720) * (1 - seg(t, 1060, 1130)), crack = bump(t, SLAM, SLAM + 260);
      arcs.forEach((a, i) => a.set(i < 4 ? zap * (Math.sin(t / 23 + i * 2.1) > -.45 ? 1 : .2) : Math.max(seg(t, 470, 540) * (1 - seg(t, 1180, 1260)), crack) * (Math.sin(t / 31 + i) > -.2 ? 1 : 0), t));
      glow.color.setRGB(.9, 2.3, 3.4).multiplyScalar(.75 + .25 * Math.sin(t / 45) + .5 * crack);
      lamp.intensity = U * U * (8 * k + 22 * open + 16 * zap * (.6 + .4 * Math.sin(t / 19)));
      flash.intensity = 20 * U * U * bump(t, SLAM - 30, SLAM + 260);

      for (let n = 0; n < steam.n; n++) {                                        // 白い蒸気：口の縁と角から噴き、床を這って広がる
        const burst = n % 3 === 0 ? SLAM : n % 3 === 1 ? 270 : 480, born = burst + H(n + 400) * (n % 3 === 0 ? 60 : 420), q = seg(t, born, born + 540 + H(n + 401) * 420);
        if (q <= 0 || q >= 1) { steam.off(n); continue; }
        const side = H(n + 402) < .5 ? -1 : 1, along = H(n + 403) * 2 - 1, ends = n % 5 === 0;
        const x0 = ends ? along * A : side * A, y0 = ends ? side * B : along * B, go = out(q) * U * (.25 + H(n + 404) * 1.3);
        steam.put(n, x0 + (ends ? along * go * .4 : side * go), y0 + (ends ? side * go * .7 : along * go * .35), .05 + out(q) * U * (.2 + H(n + 405) ** 2 * 1.1),
          U * (.4 + out(q) * (.7 + H(n + 406) * .8)), Math.sin(Math.min(1, q * 1.15) * Math.PI) * .7 * (1 - gone), q, [.42, .5, .68], [.95, .97, 1], (H(n + 407) - .5) * 2 + q * side);
      }
    },
    motes(t, motes) {
      for (let n = 0; n < (LIGHT ? 90 : 160); n++) {                            // 火花：角の柱と爪の先から散って落ちる
        const born = 520 + H(n + 60) * 620, q = seg(t, born, born + 260 + H(n + 61) * 260); if (q <= 0 || q >= 1) continue;
        const c = corners[n % 4], a = H(n + 62) * 6.283, v = U * (.3 + H(n + 63) * .85);
        for (let j = 0; j < 3; j++) { const p = Math.max(0, q - j * .06); motes.put(c.x + Math.cos(a) * v * p, c.y + Math.sin(a) * v * p, Math.max(.02, c.z + U * (p * (1 + H(n + 64) * 1.6) - p * p * 2.4)), U * (.05 - j * .012), n % 4 ? [2.2, 3, 3.6] : [3.2, 2.4, 1.2], (1 - q) * (1 - j * .28)); }
      }
      const up = seg(t, 300, 640) * (1 - seg(t, 1000, 1220));                  // 縦穴から吹き上がる光の粒
      for (let n = 0; n < (LIGHT ? 40 : 70); n++) { const f = (H(n + 700) + t / 620) % 1; motes.put((H(n + 701) - .5) * A * 1.7, (H(n + 702) - .5) * B * 1.7, -D * .8 + f * (D * .8 + U * 1.3), U * (.018 + H(n + 703) ** 2 * .06), [.7, 1.9, 3], up * Math.sin(f * Math.PI)); }
    },
  };
}

/* ひび割れた地面：まわりの暗がりと、底から光がもれる割れ目（谷は開かない） */
function crackGround(scene, R, { dark, glow, hot, strength = .72 }) {
  const u = { cr: { value: 0 }, time: { value: 0 }, k: { value: 0 }, burst: { value: 0 }, R: { value: R }, c: { value: new THREE.Vector2() },
    dk: { value: new THREE.Vector3(...dark) }, gc: { value: new THREE.Vector3(...glow) }, hc: { value: new THREE.Vector3(...hot) } };
  const m = plane(R * 4.4, R * 4.4, u, WORLD, `varying vec2 p; uniform float cr, time, k, burst; uniform vec3 dk, gc, hc; ${NOISE}
    void main(){
      float Lp = length(p); vec3 col = dk; float al = (1. - smoothstep(.55, 1.9, Lp)) * ${strength.toFixed(2)} * k;
      float best = 9., tip = 0.;
      for (int i = 0; i < 11; i++) { float fi = float(i), a = fi * .571 + h2(vec2(fi, 3.)) * .45, L = 1.0 + h2(vec2(fi, 7.)) * .85;
        vec2 dd = vec2(cos(a), sin(a)); float t = dot(p, dd) / L; if (t < 0. || t > cr) continue;
        float pp = dot(p, vec2(-dd.y, dd.x)) + (n2(vec2(t * 7., fi * 5.3)) - .5) * .24 + (n2(vec2(t * 23., fi)) - .5) * .06;
        float wd = .055 * pow(1. - t, .8) * (.45 + n2(vec2(t * 11., fi * 3.7))) + .004, sd = abs(pp) - wd;
        if (sd < best) { best = sd; tip = t; } }
      float web = abs(fb(p * 4.6) - .5); if (Lp < cr * 1.35) best = min(best, web * .5 - .008 + Lp * .012);   // 細かいひびの網
      float flick = .8 + .35 * n2(p * 9. + vec2(time * 2.2, -time * 1.4));
      vec3 lc = mix(gc, hc, burst);
      float near = exp(-max(best, 0.) * (22. - 13. * burst)) * (1. - tip * .6) * smoothstep(0., .25, cr) * (1. - smoothstep(.9, 1.8, Lp));
      col = mix(col, lc * flick, near * (.55 + .45 * burst)); al = max(al, near * (.62 + .35 * burst) * k);
      if (best < 0.) { col = mix(vec3(.006, .002, .004), lc * flick * 1.3, smoothstep(-.02, -.002, best) * .6 + burst * .55 + .2); al = max(al, k * (1. - smoothstep(1.3, 1.95, Lp))); }
      if (al < .01) discard;
      gl_FragColor = vec4(min(col, vec3(1.)), al); }`);
  m.renderOrder = -3; scene.add(m);
  return { m, u };
}
/* 岩の肌の絵（濃淡・すじ・粒） */
const rockTex = (base, spot) => { const t = canvasTex(256, 256, (x, w, h) => {
  x.fillStyle = base; x.fillRect(0, 0, w, h);
  for (let i = 0; i < 260; i++) { const r = x.createRadialGradient(0, 0, 0, 0, 0, 1); r.addColorStop(0, H(i) > .5 ? spot : 'rgba(0,0,0,.4)'); r.addColorStop(1, 'rgba(0,0,0,0)'); x.save(); x.translate(H(i + 1) * w, H(i + 2) * h); x.scale(4 + H(i + 3) * 26, 3 + H(i + 4) * 14); x.fillStyle = r; x.beginPath(); x.arc(0, 0, 1, 0, 6.3); x.fill(); x.restore(); }
  for (let i = 0; i < 1600; i++) { x.fillStyle = H(i + 50) > .5 ? 'rgba(255,240,220,.16)' : 'rgba(0,0,0,.35)'; x.fillRect(H(i + 51) * w, H(i + 52) * h, 2, 2); }
  x.strokeStyle = 'rgba(5,3,3,.6)'; for (let i = 0; i < 14; i++) { let px = H(i + 70) * w, py = H(i + 71) * h; x.lineWidth = 1 + H(i + 72) * 2; x.beginPath(); x.moveTo(px, py); for (let j = 0; j < 6; j++) { px += (H(i * 9 + j) - .5) * 60; py += (H(i * 9 + j + 40) - .5) * 60; x.lineTo(px, py); } x.stroke(); }
}); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(1.6, 1.6); return t; };
/* 持ち上がる石の板：中心のまわりに、ふぞろいな厚い板を2重に並べる */
function slabs(parent, U, mat, lit) {
  const list = [];
  [[8, .98, 1.5, .2], [11, 1.53, 2.12, .11]].forEach(([n, r0, r1, depth], ring) => {
    for (let i = 0; i < n; i++) {
      const s = ring * 40 + i, a0 = (i + ring * .5) / n * Math.PI * 2, a1 = a0 + Math.PI * 2 / n * .9, am = (a0 + a1) / 2, rm = (r0 + r1) / 2;
      const pts = [[r0, a0], [r0 * (.93 + H(s) * .14), am], [r0 * 1.02, a1], [rm * (.95 + H(s + 1) * .1), a1 - .03], [r1 * (.86 + H(s + 2) * .2), a1], [r1 * (.93 + H(s + 3) * .2), am], [r1 * (.84 + H(s + 4) * .2), a0]];
      const shape = new THREE.Shape(pts.map(([r, a]) => new THREE.Vector2(Math.cos(a) * r - Math.cos(am) * rm, Math.sin(a) * r - Math.sin(am) * rm)));
      const geo = new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: true, bevelThickness: .03, bevelSize: .025, bevelSegments: 1 }).translate(0, 0, -depth).scale(U, U, U);
      const m = new THREE.Mesh(geo, mat); parent.add(m);
      list.push({ m, ring, x: Math.cos(am) * rm * U, y: Math.sin(am) * rm * U * 1.04, axis: new THREE.Vector3(-Math.sin(am), Math.cos(am), 0), tilt: (.1 + H(s + 5) ** 2 * .8) * (ring ? .65 : 1), h: (.03 + H(s + 6) ** 2 * .34) * U, delay: ring * 90 + H(s + 7) * 90 });
    }
  });
  return (t, up0, down0, SLAM) => {
    for (const p of list) {
      const up = out(seg(t, up0 + p.delay, up0 + p.delay + 190)), down = io(seg(t, down0 + (1 - p.ring) * 60, down0 + 300 + (1 - p.ring) * 60));
      const hit = bump(t, SLAM + p.ring * 40, SLAM + 260 + p.ring * 40), v = up * (1 - down);
      p.m.visible = v > .015;
      p.m.position.set(p.x, p.y, p.h * v + hit * .14 * U - (1 - v) * .06 * U);
      p.m.quaternion.setFromAxisAngle(p.axis, -(p.tilt * v + hit * .2));
    }
  };
}

/* ---------- 闇・戦士族：割れた石の戦場・黒い砂ぼこり・はためく黒い軍旗・突き刺さる剣と槍・衝撃と揺れ（暗から明へ） ----------
   6素材：メイン背景＝割れて持ち上がる石の戦場／背景エフェクト＝黒い砂ぼこりの風／メインオブジェクト＝召喚した札／その横＝はためく黒い軍旗
          ／サブ＝空から突き刺さる剣と槍／メインエフェクト＝盤の暗転 → 地割れから金の光・衝撃の揺れ */
/* 軍旗の布：波打ち、裾はちぎれ、所々に穴。黒地に深紅の縁と裂け目の筋 */
function banner(parent, U, seed, w, h) {
  const u = { time: { value: 0 }, seed: { value: seed }, amp: { value: w * .16 }, lit: { value: 0 } };
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h, 16, 24).translate(0, -h / 2, 0).rotateX(Math.PI / 2), new THREE.ShaderMaterial({ uniforms: u, side: THREE.DoubleSide,
    vertexShader: `varying vec2 v; varying float fold; uniform float time, seed, amp;
      void main(){ v = uv; vec3 q = position; float free = 1. - uv.y; float ph = uv.x * 6.5 + free * 4. - time * 9. + seed;
        q.y += sin(ph) * amp * (.25 + free) + sin(ph * 2.1 + 1.) * amp * .3 * free; q.x += sin(free * 3. - time * 6. + seed) * amp * free * .9; q.z += cos(ph) * amp * .25 * free;
        fold = cos(ph) * (.3 + free * .7); gl_Position = projectionMatrix * modelViewMatrix * vec4(q, 1.); }`,
    fragmentShader: `varying vec2 v; varying float fold; uniform float seed, lit; ${NOISE}
      void main(){
        float torn = fb(vec2(v.x * 7. + seed, 3.)) * .34; if (v.y < torn - .02) discard;
        if (fb(v * vec2(6., 9.) + seed * 2.) > .8 && v.y < .66) discard;
        float weave = n2(v * vec2(90., 130.)) * .5 + n2(v * vec2(14., 22.)) * .5;
        vec3 col = vec3(.022, .018, .024) * (.6 + weave);
        float edge = min(min(v.x, 1. - v.x), 1. - v.y); col = mix(vec3(.3, .018, .03) * (.6 + weave), col, smoothstep(.05, .085, edge));
        float slash = abs(v.x - .5 + (v.y - .5) * .34 + (fb(v * vec2(3., 8.) + seed) - .5) * .22);
        col = mix(col, vec3(.42, .025, .035) * (.55 + weave), (1. - smoothstep(.03, .13, slash)) * smoothstep(.16, .42, v.y) * (1. - smoothstep(.7, .92, v.y)));
        col = mix(col, vec3(.2, .012, .02), smoothstep(torn + .09, torn, v.y));                    // 裾の血のような色
        col *= .85 + fold * .8;
        col += vec3(1., .62, .25) * lit * (smoothstep(.6, 1., abs(v.x - .5) * 2.) * .35 + max(fold, 0.) * .12);
        gl_FragColor = vec4(col, 1.); }` }));
  m.renderOrder = 0; m.frustumCulled = false; parent.add(m);
  return { m, u };
}
/* 剣と槍。局所の -z＝切っ先、原点＝刺さる点 */
function sword(parent, U, blade, gold, leather) {
  const g = new THREE.Group(), sh = new THREE.Shape([[0, 0], [.075, .17], [.062, .82], [-.062, .82], [-.075, .17]].map(([x, y]) => new THREE.Vector2(x * U, y * U)));
  const b = new THREE.Mesh(new THREE.ExtrudeGeometry(sh, { depth: U * .012, bevelEnabled: true, bevelThickness: U * .018, bevelSize: U * .014, bevelSegments: 1 }).translate(0, 0, -U * .006).rotateX(Math.PI / 2), blade);
  const ridge = new THREE.Mesh(new THREE.BoxGeometry(U * .018, U * .065, U * .56), gold); ridge.position.z = U * .5;
  const guard = new THREE.Mesh(new THREE.BoxGeometry(U * .36, U * .09, U * .07), gold); guard.position.z = U * .855;
  const tips = [-1, 1].map(s => { const k = new THREE.Mesh(new THREE.ConeGeometry(U * .045, U * .14, 8), gold); k.position.set(s * U * .21, 0, U * .83); k.rotation.z = -s * Math.PI / 2; k.rotation.x = Math.PI / 2 * 0; return k; });
  const grip = new THREE.Mesh(new THREE.CylinderGeometry(U * .033, U * .033, U * .24, 10).rotateX(Math.PI / 2), leather); grip.position.z = U * 1.0;
  const pommel = new THREE.Mesh(new THREE.OctahedronGeometry(U * .065), gold); pommel.position.z = U * 1.15;
  g.add(b, ridge, guard, grip, pommel, ...tips); parent.add(g); return g;
}
function spear(parent, U, blade, gold, leather) {
  const g = new THREE.Group(), sh = new THREE.Shape([[0, 0], [.095, .24], [.032, .4], [-.032, .4], [-.095, .24]].map(([x, y]) => new THREE.Vector2(x * U, y * U)));
  const head = new THREE.Mesh(new THREE.ExtrudeGeometry(sh, { depth: U * .012, bevelEnabled: true, bevelThickness: U * .018, bevelSize: U * .012, bevelSegments: 1 }).translate(0, 0, -U * .006).rotateX(Math.PI / 2), blade);
  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(U * .03, U * .03, U * 1.4, 10).rotateX(Math.PI / 2), leather); shaft.position.z = U * 1.08;
  const bands = [.42, .52, 1.78].map(z => { const c = new THREE.Mesh(new THREE.CylinderGeometry(U * .048, U * .048, U * .05, 12).rotateX(Math.PI / 2), gold); c.position.z = U * z; return c; });
  g.add(head, shaft, ...bands); parent.add(g); return g;
}

function warrior({ here, U, R, SLAM, deg }) {
  mask(here, U * 9);
  const ground = crackGround(here, R * 1.05, { dark: [.022, .012, .008], glow: [.62, .07, .015], hot: [1, .66, .2], strength: .8 });
  const stoneMap = rockTex('#463c3b', 'rgba(160,140,132,.45)');
  const stone = new THREE.MeshStandardMaterial({ map: stoneMap, roughness: .88, metalness: .08, emissive: 0x0b0504, flatShading: true, envMapIntensity: .6 });
  const heave = slabs(here, U, stone);
  const blade = new THREE.MeshStandardMaterial({ color: 0xc3c6d2, metalness: .92, roughness: .26, envMapIntensity: 1.8, emissive: 0x0c0a0d });
  const gold = new THREE.MeshStandardMaterial({ color: 0xc08a3e, metalness: .85, roughness: .34, envMapIntensity: 1.4, emissive: 0x140900 });
  const leather = new THREE.MeshStandardMaterial({ color: 0x4a2a20, roughness: .7, metalness: .2 });
  const iron = new THREE.MeshStandardMaterial({ color: 0x2a2730, metalness: .75, roughness: .45 });

  /* 軍旗：札の後ろの左右と奥 */
  const flags = [[-1.45, 1.25, 2.45, .82, 1.45, 0], [1.45, 1.25, 2.45, .82, 1.45, 1], [-.62, 2.1, 3.0, .7, 1.3, 2], [.68, 2.1, 3.0, .7, 1.3, 3]].map(([x, y, top, w, h, i]) => {
    const g = new THREE.Group(); here.add(g);
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(U * .032, U * .045, U * (top + .1), 10).rotateX(Math.PI / 2).translate(0, 0, U * (top + .1) / 2 - U * .1), iron);
    const bar = new THREE.Mesh(new THREE.CylinderGeometry(U * .026, U * .026, U * (w + .14), 8).rotateZ(Math.PI / 2), iron); bar.position.z = U * top;
    const point = new THREE.Mesh(new THREE.ConeGeometry(U * .07, U * .28, 4).rotateX(Math.PI / 2), gold); point.position.z = U * (top + .2);
    const cloth = banner(g, U, i * 7.3 + 1, U * w, U * h); cloth.m.position.set(0, -U * .05, U * top);
    g.add(pole, bar, point); g.position.set(x * U, y * U, 0); g.rotation.y = (x < 0 ? -1 : 1) * .09;
    return { g, cloth, top, i };
  });

  /* 剣と槍：順に落ちて突き刺さる */
  const SPOTS = [[-1.22, .12, 0, .3, .18], [1.25, -.02, 0, -.3, .2], [-1.02, -.95, 1, .34, -.22], [1.08, -1.0, 0, -.28, -.25], [-1.75, .72, 1, .26, .06], [1.78, .7, 1, -.24, .08], [-.5, 1.42, 0, .1, .26], [.58, 1.5, 1, -.12, .28], [-1.72, -.55, 0, .4, -.1], [1.74, -.45, 1, -.4, -.1]];
  const weapons = SPOTS.map(([x, y, kind, ry, rx], i) => ({ g: (kind ? spear : sword)(here, U * (kind ? 1.3 : 1.5), blade, gold, leather), x: x * U, y: y * U, ry, rx, at: 330 + i * 62 + H(i + 8) * 40, spin: H(i + 9) * 6.283, i }));

  /* 砕けて跳ねる石のかけら */
  const NR = LIGHT ? 26 : 46, chips = new THREE.InstancedMesh(new THREE.DodecahedronGeometry(1, 0), stone, NR), dummy = new THREE.Object3D();
  chips.frustumCulled = false; here.add(chips);
  const sand = puffs(here, LIGHT ? 46 : 84, deg);
  const lamp = new THREE.PointLight(0xff5a1e, 0, U * 8, 1.4); lamp.position.set(0, -U * .1, U * .35); here.add(lamp);
  const flash = new THREE.PointLight(0xffc36a, 0, U * 12, 1.3); flash.position.set(0, -U * 1.5, U * 1.7); here.add(flash);

  return {
    rim: [1.5, .55, .16],
    dust: [[.16, .08, .04], [2.6, 1.3, .45]],
    lights: [0x8a7268, 0xffe2c4],
    quakes: [[180, 5, 240], ...weapons.map(w => [w.at, 2.2, 90])],
    paint(t, time) {
      const k = io(seg(t, 0, 240)) * (1 - io(seg(t, 1500, 1790)));
      const burst = out(seg(t, SLAM - 20, SLAM + 110)) * (1 - io(seg(t, SLAM + 220, SLAM + 500)));
      ground.u.k.value = k; ground.u.cr.value = out(seg(t, 40, 420)) * (1 - io(seg(t, 1500, 1760))); ground.u.time.value = time; ground.u.burst.value = burst; ground.m.visible = k > .004;
      heave(t, 140, 1400, SLAM);
      for (const f of flags) {
        const up = out(seg(t, 250 + f.i * 55, 620 + f.i * 55)), down = io(seg(t, 1400 + f.i * 20, 1720 + f.i * 20));
        f.g.position.z = -U * (f.top + .6) * (1 - up * (1 - down)); f.g.visible = up > .01 && down < .99;
        f.cloth.u.time.value = time; f.cloth.u.lit.value = burst; f.cloth.u.amp.value = U * (.11 + .09 * bump(t, SLAM, SLAM + 340));
      }
      for (const w of weapons) {
        const p = seg(t, w.at - 190, w.at), land = t - w.at, gone = io(seg(t, 1430 + w.i * 8, 1700 + w.i * 8));
        const wob = land > 0 ? Math.exp(-land / 110) * Math.sin(land / 19) * .13 : 0;
        w.g.visible = p > 0 && gone < .99;
        w.g.position.set(w.x * (1 + (1 - inn(p)) * .25), w.y, lerp(U * 3.4, -U * .2, p * p) - gone * U * 2.2);
        w.g.rotation.set(w.rx + wob * .6, w.ry + wob, 0); w.g.rotateZ(w.spin * .12);
      }
      const fade = 1 - io(seg(t, 1580, 1760));                                   // 終わりは札だけ残す
      for (let i = 0; i < NR; i++) {                                              // かけら：割れる時と叩きつけた時に跳ねる
        const born = (i % 2 ? SLAM : 150) + H(i + 30) * 110, q = seg(t, born, born + 480 + H(i + 31) * 320), a = H(i + 32) * 6.283, r = U * (.8 + H(i + 33) * .6 + out(q) * .8);
        dummy.position.set(Math.cos(a) * r, Math.sin(a) * r, U * (q * (2.2 + H(i + 34) * 3) - q * q * (2.4 + H(i + 34) * 3)));
        dummy.rotation.set(q * 7 + i, q * 5 + i * 2, i); dummy.scale.setScalar(q > 0 && q < 1 ? U * (.04 + H(i + 35) ** 2 * .13) * fade : 0); dummy.updateMatrix(); chips.setMatrixAt(i, dummy.matrix);
      }
      chips.instanceMatrix.needsUpdate = true;
      for (let n = 0; n < sand.n; n++) {
        if (n % 3) {                                                             // 吹き抜ける黒い砂ぼこり（低い風）
          const born = 40 + H(n + 500) * 1050, q = seg(t, born, born + 560 + H(n + 501) * 380); if (q <= 0 || q >= 1) { sand.off(n); continue; }
          const lane = (H(n + 502) - .5) * U * 4.2, x = lerp(-2.6, 2.6, (H(n + 503) * .55 + q * .6) % 1) * U;
          sand.put(n, x, lane + Math.sin(q * 5 + n) * U * .12, .06 + H(n + 504) ** 2 * U * .8, U * (.8 + H(n + 505) * 1.2), Math.sin(q * Math.PI) * .95 * k, q * .7, [.006, .004, .003], [.27, .19, .13], (H(n + 506) - .5) * .8);
        } else {                                                                 // 衝撃で外へ押し出される砂の壁
          const born = (n % 2 ? SLAM : 170) + H(n + 510) * 70, q = seg(t, born, born + 520 + H(n + 511) * 260); if (q <= 0 || q >= 1) { sand.off(n); continue; }
          const a = H(n + 512) * 6.283, r = U * (.55 + out(q) * (.8 + H(n + 513) * .9));
          sand.put(n, Math.cos(a) * r, Math.sin(a) * r, .08 + out(q) * U * H(n + 514) * .7, U * (.6 + q * .9), Math.min(1, (1 - q) * 1.15) * fade, q * .8, [.02, .012, .008], n % 2 ? [.74, .52, .3] : [.38, .27, .18], a);
        }
      }
      lamp.intensity = U * U * (7 * k + 16 * burst);
      flash.intensity = 24 * U * U * burst;
    },
    motes(t, motes) {
      for (const w of weapons) { const q = seg(t, w.at, w.at + 260); if (q <= 0 || q >= 1) continue;    // 刺さった所の火花
        for (let n = 0; n < (LIGHT ? 6 : 10); n++) { const a = H(n + w.i * 31) * 6.283, v = U * (.15 + H(n + w.i * 31 + 1) * .55);
          motes.put(w.x + Math.cos(a) * v * q, w.y + Math.sin(a) * v * q, .03 + U * (q * (1 + H(n + w.i) * 1.2) - q * q * 1.6), U * .045, [3.4, 2.2, .9], 1 - q); } }
      const k = seg(t, 120, 400) * (1 - seg(t, 1450, 1750)), gold = seg(t, SLAM - 20, SLAM + 80);
      for (let n = 0; n < (LIGHT ? 60 : 110); n++) {                            // 割れ目から昇る火の粉。叩きつけた後は金の光の粒
        const born = (n % 2 ? 150 + H(n + 60) * 900 : SLAM + H(n + 60) * 180), q = seg(t, born, born + 520 + H(n + 61) * 320); if (q <= 0 || q >= 1) continue;
        const a = H(n + 62) * 6.283, rr = U * (.5 + H(n + 63) * 1.3);
        motes.put(Math.cos(a) * rr, Math.sin(a) * rr, out(q) * U * (.3 + H(n + 64) * 1.9), U * (.014 + H(n + 65) ** 2 * .06), gold > 0 && !(n % 2) ? [3.2, 2.3, .9] : [2.4, .5, .1], Math.sin(q * Math.PI) * (n % 2 ? k : 1 - io(seg(t, 1580, 1760))));
      }
    },
  };
}

/* ---------- 闇・ドラゴン族：紫の光がもれる岩の大地・黒い煙・翼の風圧と紫黒の炎・舞う鱗と砕けた岩・咆哮の空気の震え ----------
   6素材：メイン背景＝突き上がる黒い岩の大地／背景エフェクト＝黒い煙／メインオブジェクト＝召喚した札／その横＝翼の風圧の筋と紫黒の炎
          ／サブ＝舞う鱗と砕けた岩／メインエフェクト＝盤の暗転・咆哮の震え・紫の閃光と重い揺れ */
/* 翼の風圧：札の背から左右へ、扇のように走り抜ける風の筋（姿は描かない） */
function wind(parent, U, side, j) {
  const N = 56, pos = [], uv = [], idx = [], f = j / 5;
  for (let i = 0; i <= N; i++) {
    const v = i / N, s = Math.sin(v * Math.PI * .72);
    const x = side * U * (.15 + v * (2.55 - f * .7)), y = U * (.95 + s * (1.15 - f * 1.5) - v * v * (.35 + f * .9)), z = U * (1.5 + s * (.75 - f * .5) - v * v * (1.15 + f * .2));
    const w = U * (.3 - f * .08) * Math.sin(Math.min(1, v * .92 + .04) * Math.PI);
    pos.push(x, y - w * .6, z - w, x, y + w * .6, z + w); uv.push(v, 0, v, 1);
    if (i < N) idx.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2);
  }
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); geo.setIndex(idx);
  const u = { k: { value: 0 }, head: { value: 0 }, time: { value: 0 }, seed: { value: j * 5.1 + side * 11 } };
  const m = new THREE.Mesh(geo, new THREE.ShaderMaterial({ uniforms: u, transparent: true, depthWrite: false, side: THREE.DoubleSide,
    vertexShader: 'varying vec2 v; void main(){ v = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: `varying vec2 v; uniform float k, head, time, seed; ${NOISE}
      void main(){ float back = head - v.x; if (back < 0.) discard;
        float n = fb(vec2(v.x * 7. - time * 9. + seed, v.y * 3.4)), edge = smoothstep(0., .38, .5 - abs(v.y - .5) + (n - .5) * .34);
        float al = exp(-back * 2.0) * edge * smoothstep(.3, .66, n + .14) * (1. - smoothstep(.72, 1., v.x)) * k; if (al < .01) discard;
        vec3 col = mix(vec3(.42, .34, .62), vec3(1.05, .98, 1.25), smoothstep(.4, .8, n)) + vec3(.9, .85, 1.1) * exp(-back * 10.) * smoothstep(.45, .9, n);
        gl_FragColor = vec4(col, al); }` }));
  m.renderOrder = 2.6; m.frustumCulled = false; parent.add(m);
  return { m, u };
}
/* 突き上がる岩：形をくずした多面体を、外へ傾けて林立させる */
function crags(parent, U, mat) {
  const list = [];
  for (let i = 0; i < 30; i++) {
    const a = i / 30 * Math.PI * 2 + H(i + 5) * .2, outer = i % 2, r = U * (outer ? 1.55 + H(i + 6) * .5 : 1.05 + H(i + 6) * .3);
    const geo = new THREE.DodecahedronGeometry(1, 0), p = geo.attributes.position, v = new THREE.Vector3();
    for (let k = 0; k < p.count; k++) { v.fromBufferAttribute(p, k); const h = H(i * 31 + Math.round(v.x * 9) * 7 + Math.round(v.y * 9) * 13 + Math.round(v.z * 9) * 3); v.multiplyScalar(.68 + h * .66); p.setXYZ(k, v.x, v.y, v.z); }
    geo.computeVertexNormals();
    const m = new THREE.Mesh(geo, mat), front = Math.sin(a) < -.35;                  // 手前は低く（札を隠さない）
    const tall = U * (front ? .2 + H(i + 7) * .16 : .34 + H(i + 7) * .5), wide = U * (.13 + H(i + 8) * .12);
    m.scale.set(wide, wide * .9, tall); parent.add(m);
    list.push({ m, x: Math.cos(a) * r, y: Math.sin(a) * r * 1.04, tall, axis: new THREE.Vector3(-Math.sin(a), Math.cos(a), 0), tilt: .28 + H(i + 9) * .45, delay: (outer ? 90 : 0) + H(i + 10) * 130 });
  }
  return (t, SLAM) => {
    for (const c of list) {
      const up = out(seg(t, 120 + c.delay, 330 + c.delay)), down = io(seg(t, 1400 + (220 - c.delay) * .4, 1680 + (220 - c.delay) * .4)), v = up * (1 - down), hit = bump(t, SLAM, SLAM + 240);
      c.m.visible = v > .015;
      c.m.position.set(c.x * (1 + hit * .06), c.y * (1 + hit * .06), lerp(-c.tall * 1.3, c.tall * .42, v) + hit * U * .1);
      c.m.quaternion.setFromAxisAngle(c.axis, c.tilt * v + hit * .14);
    }
  };
}
/* 鱗：反りのある硬い一枚。縁が紫に光る */
function scaleGeo(U) {
  const s = new THREE.Shape(); s.moveTo(0, .5); s.bezierCurveTo(.3, .36, .4, -.05, 0, -.5); s.bezierCurveTo(-.4, -.05, -.3, .36, 0, .5);
  const geo = new THREE.ExtrudeGeometry(s, { depth: .05, bevelEnabled: true, bevelThickness: .04, bevelSize: .04, bevelSegments: 1, curveSegments: 7 }), p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) p.setZ(i, p.getZ(i) + p.getX(i) ** 2 * 1.1 + p.getY(i) ** 2 * .35);
  geo.computeVertexNormals(); return geo.scale(U, U, U);
}

function dragon({ here, U, R, SLAM, deg }) {
  mask(here, U * 9);
  const ground = crackGround(here, R * 1.08, { dark: [.012, .002, .022], glow: [.5, .05, .82], hot: [1, .55, 1], strength: .82 });
  const stone = new THREE.MeshStandardMaterial({ map: rockTex('#3b3a42', 'rgba(150,146,165,.45)'), roughness: .62, metalness: .22, flatShading: true, emissive: 0x050208, envMapIntensity: .9 });
  rimLit(stone, '.2, .03, .34');
  const heave = crags(here, U, stone);
  const hide = rimLit(new THREE.MeshStandardMaterial({ color: 0x2a1c34, roughness: .26, metalness: .82, emissive: 0x100418, envMapIntensity: 1.8 }), '1.0, .22, 1.4');
  const NS = LIGHT ? 26 : 46, scales = new THREE.InstancedMesh(scaleGeo(U * .28), hide, NS), NR = LIGHT ? 18 : 32, chips = new THREE.InstancedMesh(new THREE.DodecahedronGeometry(1, 0), stone, NR), dummy = new THREE.Object3D();
  scales.frustumCulled = chips.frustumCulled = false; here.add(scales, chips);
  const winds = [-1, 1].flatMap(s => [0, 1, 2, 3, 4].map(j => ({ j, ...wind(here, U, s, j) })));
  /* 炎：左右の後ろに高く、札の絵は隠さない */
  const flames = [[-1.5, .15], [1.5, .15], [-1.25, .85], [1.25, .85], [-.75, 1.4], [.75, 1.4], [0, 1.7], [-1.7, -.55], [1.7, -.55]].map(([x, y], i) => {
    const f = flame(here, U * (.62 + H(i + 40) * .4), U * (y < 0 ? .8 : 1.25 + H(i + 41) * .9), H(i + 42) * 9);
    f.m.position.set(x * U, y * U, -.06); return { ...f, delay: H(i + 43) * 150 };
  });
  const smoke = puffs(here, LIGHT ? 52 : 92, deg);
  const under = new THREE.PointLight(0xb32cff, 0, U * 8, 1.5); under.position.set(0, 0, U * .2); here.add(under);
  const flash = new THREE.PointLight(0xe08cff, 0, U * 12, 1.3); flash.position.set(0, -U * 1.5, U * 1.7); here.add(flash);
  const BEATS = [600, 930], ROAR = 780;

  return {
    rim: [.95, .2, 1.55],
    dust: [[.14, .03, .2], [2.0, .55, 2.6]],
    lights: [0x75588f, 0xe6d4ff],
    quakes: [[190, 6, 260], [BEATS[0], 5, 200], [ROAR, 8, 320], [BEATS[1], 5, 200]],
    paint(t, time) {
      const k = io(seg(t, 0, 240)) * (1 - io(seg(t, 1500, 1790))), fade = 1 - io(seg(t, 1580, 1760));
      const roar = bump(t, ROAR, ROAR + 330), slam = bump(t, SLAM - 20, SLAM + 300);
      ground.u.k.value = k; ground.u.cr.value = out(seg(t, 0, 380)) * (1 - io(seg(t, 1500, 1760))); ground.u.time.value = time; ground.u.burst.value = Math.max(roar * .55, slam); ground.m.visible = k > .004;
      heave(t, SLAM);
      for (const w of winds) {
        const beat = t < BEATS[1] ? BEATS[0] : BEATS[1], p = seg(t, beat + w.j * 22, beat + 380 + w.j * 22);
        w.u.head.value = out(p) * 1.55; w.u.k.value = p > 0 && p < 1 ? 1 - seg(p, .6, 1) : 0; w.u.time.value = time; w.m.visible = w.u.k.value > .01;
      }
      for (const f of flames) {
        const g = out(seg(t, 330 + f.delay, 700 + f.delay)) * (1 - io(seg(t, 1350, 1650)));
        f.u.grow.value = g * (1 + .28 * roar + .2 * slam); f.u.k.value = Math.min(1, g * 1.6); f.u.time.value = time; f.m.visible = g > .01;
      }
      for (let i = 0; i < NS; i++) {                                              // 舞う鱗：渦を巻いて昇り、叩きつけで外へ散る
        const born = 330 + H(i + 20) * 520, q = seg(t, born, born + 800 + H(i + 21) * 300), a = H(i + 22) * 6.283 + q * 4.2, away = out(seg(t, SLAM, SLAM + 420)), r = U * (.55 + H(i + 23) * 1.15 + away * .8);
        dummy.position.set(Math.cos(a) * r, Math.sin(a) * r * .85 + U * .35 * q, U * (.12 + out(q) * (.7 + H(i + 24) * 2) - inn(q) * .6));
        dummy.rotation.set(time * (4 + H(i) * 5) + i, time * 3 + i * 2, a); dummy.scale.setScalar(q > 0 && q < 1 ? (.55 + H(i + 25) * .9) * Math.min(1, q * 7, (1 - q) * 5) * fade : 0); dummy.updateMatrix(); scales.setMatrixAt(i, dummy.matrix);
      }
      scales.instanceMatrix.needsUpdate = true;
      for (let i = 0; i < NR; i++) {
        const born = (i % 2 ? SLAM : 150) + H(i + 30) * 110, q = seg(t, born, born + 480 + H(i + 31) * 320), a = H(i + 32) * 6.283, r = U * (.8 + H(i + 33) * .6 + out(q) * .8);
        dummy.position.set(Math.cos(a) * r, Math.sin(a) * r, U * (q * (2.2 + H(i + 34) * 3) - q * q * (2.4 + H(i + 34) * 3)));
        dummy.rotation.set(q * 7 + i, q * 5 + i * 2, i); dummy.scale.setScalar(q > 0 && q < 1 ? U * (.04 + H(i + 35) ** 2 * .12) * fade : 0); dummy.updateMatrix(); chips.setMatrixAt(i, dummy.matrix);
      }
      chips.instanceMatrix.needsUpdate = true;
      for (let n = 0; n < smoke.n; n++) {
        if (n % 3) {                                                              // 割れ目から立ちのぼる黒い煙
          const born = 100 + H(n + 500) * 1000, q = seg(t, born, born + 620 + H(n + 501) * 420); if (q <= 0 || q >= 1) { smoke.off(n); continue; }
          const a = H(n + 502) * 6.283 + q * 1.3, r = U * (.75 + H(n + 503) * 1.1), front = Math.sin(a) < -.3;
          smoke.put(n, Math.cos(a) * r, Math.sin(a) * r, .08 + out(q) * U * (front ? .5 : .5 + H(n + 504) * 1.9), U * (.6 + q * 1.1), Math.sin(q * Math.PI) * .95 * k, q * .7, [.004, .002, .007], [.075, .055, .095], (H(n + 505) - .5) * 1.4 + q);
        } else {                                                                  // 翼の風・叩きつけに押し出される煙
          const born = (n % 9 === 0 ? SLAM : n % 2 ? BEATS[0] : BEATS[1]) + H(n + 510) * 70, q = seg(t, born, born + 480 + H(n + 511) * 260); if (q <= 0 || q >= 1) { smoke.off(n); continue; }
          const a = H(n + 512) * 6.283, r = U * (.6 + out(q) * (1 + H(n + 513) * 1.1));
          smoke.put(n, Math.cos(a) * r, Math.sin(a) * r, .1 + out(q) * U * H(n + 514) * .5, U * (.55 + q * .9), Math.min(1, (1 - q) * 1.1) * fade, q * .8, [.008, .004, .012], [.17, .12, .22], a);
        }
      }
      under.intensity = U * U * (10 * k + 14 * roar);
      flash.intensity = U * U * (12 * roar + 24 * slam);
    },
    motes(t, motes) {
      const fade = 1 - io(seg(t, 1580, 1760));
      for (let n = 0; n < (LIGHT ? 70 : 130); n++) {                             // 割れ目から噴く紫の火の粉
        const born = 150 + H(n + 60) * 1000, q = seg(t, born, born + 520 + H(n + 61) * 360); if (q <= 0 || q >= 1) continue;
        const a = H(n + 62) * 6.283 + q * 1.8, rr = U * (.35 + H(n + 63) * 1.4);
        motes.put(Math.cos(a) * rr, Math.sin(a) * rr, out(q) * U * (.3 + H(n + 64) * 2), U * (.014 + H(n + 65) ** 2 * .065), n % 5 ? [1.6, .25, 2.6] : [2.6, 1.5, 3], Math.sin(q * Math.PI) * fade);
      }
      const q = seg(t, ROAR, ROAR + 340);                                       // 咆哮：札のまわりの空気が弾ける（細かい粒がばらばらの速さで飛ぶ）
      if (q > 0 && q < 1) for (let n = 0; n < (LIGHT ? 60 : 110); n++) {
        const a = H(n + 800) * 6.283, b = (H(n + 801) - .5) * 2.4, d = U * (.45 + out(q) * (.5 + H(n + 802) * 2));
        for (let j = 0; j < 3; j++) { const dd = d - j * U * .09 * (1 - q); motes.put(Math.cos(a) * Math.cos(b) * dd, U * .95 + Math.sin(a) * Math.cos(b) * dd * .8, U * 1.55 + Math.sin(b) * dd * .7, U * (.034 - j * .007), [1.9, 1.2, 2.8], (1 - q) * (1 - j * .3)); }
      }
    },
  };
}

/* ---------- 地・戦士族：夕日の荒野にせり上がる石の闘技場・琥珀の砂煙・抜き上がる大剣と盾・斜めの一閃（暗い夕暮れから黄金へ） ----------
   6素材：メイン背景＝夕焼けの荒野と、せり上がる石の闘技場（段の石床・折れた石柱）／背景エフェクト＝琥珀の砂煙の風／メインオブジェクト＝召喚した札
          ／その横＝地面から抜き上がる1本の大剣／サブ＝立ち上がる盾と跳ねる石片／メインエフェクト＝斜めに斬る一閃 → 地割れと黄土の衝撃波・揺れ */
/* 夕焼けの荒野：札の奥に立つ幕。地平の赤い光・たなびく雲・遠い台地の影 */
function duskSky(parent, U) {
  const u = { k: { value: 0 }, time: { value: 0 }, burst: { value: 0 } };
  const m = new THREE.Mesh(new THREE.PlaneGeometry(U * 8, U * 3.2).translate(0, U * 1.6, 0).rotateX(Math.PI / 2), new THREE.ShaderMaterial({ uniforms: u, transparent: true, depthWrite: false, side: THREE.DoubleSide,
    vertexShader: 'varying vec2 v; void main(){ v = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: `varying vec2 v; uniform float k, time, burst; ${NOISE}
      void main(){ float x = (v.x - .5) * 2.;
        vec3 col = mix(vec3(1.05, .5, .12), vec3(.42, .08, .06), smoothstep(.1, .45, v.y)); col = mix(col, vec3(.07, .025, .09), smoothstep(.4, .85, v.y));
        float cl = fb(vec2(v.x * 5. + time * .5, v.y * 16.)); col = mix(col, vec3(1.15, .62, .24), smoothstep(.55, .8, cl) * (1. - v.y) * .7); col *= 1. - smoothstep(.62, .85, fb(vec2(v.x * 3. - time * .3, v.y * 9. + 4.))) * .35;
        float glow = exp(-pow((v.x - .5) * 3.2, 2.) - pow((v.y - .14) * 6., 2.)); col += vec3(1.3, .8, .3) * glow;
        float far = .13 + floor(fb(vec2(v.x * 9., 2.)) * 6.) * .028; float near = .06 + fb(vec2(v.x * 6. + 8., 5.)) * .1;
        if (v.y < far) col = vec3(.16, .045, .035) * (.8 + fb(v * vec2(60., 40.)) * .5) + vec3(.5, .2, .05) * smoothstep(far - .012, far, v.y);
        if (v.y < near) col = vec3(.045, .016, .014) * (.8 + fb(v * vec2(80., 50.)) * .6);
        col += vec3(.5, .32, .1) * burst;
        float al = k * (1. - smoothstep(.42, .98, v.y)) * (1. - smoothstep(.6, 1., abs(x))); if (al < .01) discard;
        gl_FragColor = vec4(min(col, vec3(1.3)), al); }` }));
  m.renderOrder = -2.5; parent.add(m);
  return { m, u };
}
/* 闘技場の床：扇形の石を2重に並べた段。下からせり上がる */
function arena(parent, U, mat) {
  const list = [];
  [[12, 1.02, 1.52, .26, .03], [18, 1.58, 2.18, .34, .15]].forEach(([n, r0, r1, depth, top], ring) => {
    for (let i = 0; i < n; i++) {
      const a0 = i / n * Math.PI * 2 + .014 + ring * .12, a1 = (i + 1) / n * Math.PI * 2 - .014 + ring * .12, s = new THREE.Shape();
      s.absarc(0, 0, r1 * U, a0, a1, false); s.absarc(0, 0, r0 * U, a1, a0, true);
      const m = new THREE.Mesh(new THREE.ExtrudeGeometry(s, { depth: depth * U, bevelEnabled: true, bevelThickness: U * .025, bevelSize: U * .02, bevelSegments: 1, curveSegments: 4 }).translate(0, 0, -depth * U), mat);
      const front = Math.sin((a0 + a1) / 2) < -.45;                                  // 手前は低く（札を隠さない）
      parent.add(m); list.push({ m, top: U * (front ? .02 : top + H(i + ring * 40) * .05), deep: depth * U, delay: ring * 90 + H(i + ring * 17) * 140 });
    }
  });
  return (t, SLAM) => {
    for (const s of list) {
      const up = out(seg(t, 60 + s.delay, 330 + s.delay)), down = io(seg(t, 1430 + (230 - s.delay) * .3, 1710 + (230 - s.delay) * .3)), v = up * (1 - down);
      s.m.visible = v > .02; s.m.position.z = lerp(-s.deep, s.top, v) - bump(t, SLAM + s.delay * .25, SLAM + 200 + s.delay * .25) * U * .08;
    }
  };
}
/* 丸盾：ふくらんだ面・金の縁と鋲・帯の紋 */
function shield(parent, U, face, gold) {
  const g = new THREE.Group(), prof = [[0, .2], [.18, .18], [.36, .12], [.5, .04], [.56, 0]].map(([x, y]) => new THREE.Vector2(x * U, y * U));
  const dome = new THREE.Mesh(new THREE.LatheGeometry(prof, 36).rotateX(Math.PI / 2), face);
  const rim = new THREE.Mesh(new THREE.TorusGeometry(U * .56, U * .045, 10, 40), gold);
  const boss = new THREE.Mesh(new THREE.SphereGeometry(U * .12, 16, 10), gold); boss.position.z = U * .2; boss.scale.z = .7;
  const bars = [0, Math.PI / 2].map(a => { const b = new THREE.Mesh(new THREE.BoxGeometry(U * .98, U * .07, U * .03), gold); b.rotation.z = a; b.position.z = U * .1; return b; });
  g.add(dome, rim, boss, ...bars);
  for (let i = 0; i < 12; i++) { const a = i / 12 * 6.283, s = new THREE.Mesh(new THREE.SphereGeometry(U * .03, 8, 6), gold); s.position.set(Math.cos(a) * U * .47, Math.sin(a) * U * .47, U * .08); g.add(s); }
  parent.add(g); return g;
}
/* 一閃：左奥の高い所から右手前の地面へ走る、三日月の光の刃 */
function slash(parent, U) {
  const N = 60, pos = [], uv = [], idx = [];
  for (let i = 0; i <= N; i++) {
    const v = i / N, x = U * lerp(-3, 2.9, v), y = U * (lerp(1.5, -1.5, v) + Math.sin(v * Math.PI) * .55), z = U * (lerp(2.9, .1, v) + Math.sin(v * Math.PI) * .35), w = U * .62 * Math.sin(v * Math.PI) ** .8;
    pos.push(x, y, z, x - w * .45, y - w * .8, z - w * .35); uv.push(v, 1, v, 0);
    if (i < N) idx.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2);
  }
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); geo.setIndex(idx);
  const u = { k: { value: 0 }, head: { value: 0 }, time: { value: 0 } };
  const m = new THREE.Mesh(geo, new THREE.ShaderMaterial({ uniforms: u, transparent: true, depthWrite: false, depthTest: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
    vertexShader: 'varying vec2 v; void main(){ v = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: `varying vec2 v; uniform float k, head, time; ${NOISE}
      void main(){ float back = head - v.x; if (back < 0.) discard;
        float n = fb(vec2(v.x * 9. - time * 12., v.y * 9.)), edge = exp(-(1. - v.y) * 9.), body = pow(v.y, 2.2) * smoothstep(.25, .75, n + v.y * .35);
        float al = (edge * 1.3 + body * .8) * exp(-back * 1.5) * k; if (al < .01) discard;
        vec3 col = mix(vec3(.9, .32, .04), vec3(1.5, 1.2, .7), edge) + vec3(.6, .5, .3) * exp(-back * 14.);
        gl_FragColor = vec4(col, min(1., al)); }` }));
  m.renderOrder = 4.5; m.frustumCulled = false; parent.add(m);
  return { m, u };
}
/* 一閃の地割れ：盤を斜めに走る、ぎざぎざの深い裂け目と黄金の光 */
function fissure(parent, U) {
  const u = { k: { value: 0 }, head: { value: 0 }, wide: { value: 0 }, time: { value: 0 } };
  const m = plane(U * 7, U * 1.2, u, 'varying vec2 v; void main(){ v = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    `varying vec2 v; uniform float k, head, wide, time; ${NOISE}
      void main(){ if (v.x > head) discard; float end = sin(clamp(v.x, 0., 1.) * 3.14159);
        float y = v.y - .5 + (n2(vec2(v.x * 26., 1.)) - .5) * .22 + (n2(vec2(v.x * 70., 4.)) - .5) * .07;
        float w = wide * .085 * end * (.5 + n2(vec2(v.x * 15., 9.))); float d = abs(y) - w;
        float al = 0.; vec3 col = vec3(0.);
        if (d < 0.) { col = mix(vec3(1.6, 1.15, .45), vec3(.06, .02, .0), smoothstep(-w * .9, 0., d)); al = 1.; }
        else { float g = exp(-d * 17.) * end; col = vec3(1.1, .55, .08); al = g * .85; }
        al *= k; if (al < .01) discard; gl_FragColor = vec4(col, al); }`);
  m.rotation.z = Math.atan2(-3, 5.9); m.position.z = .2 * U; m.renderOrder = .5; parent.add(m);
  return { m, u };
}

function earthWarrior({ here, U, R, SLAM, deg }) {
  mask(here, U * 9);
  const sky = duskSky(here, U); sky.m.position.set(0, U * 2.3, 0);
  const ground = crackGround(here, R * 1.08, { dark: [.05, .022, .006], glow: [.85, .34, .03], hot: [1.2, .85, .35], strength: .72 });
  const sandstone = new THREE.MeshStandardMaterial({ map: rockTex('#8a6a45', 'rgba(230,196,140,.5)'), roughness: .9, metalness: .04, emissive: 0x1a0d04, flatShading: true, envMapIntensity: .6 });
  const floorUp = arena(here, U, sandstone);
  const steel = new THREE.MeshStandardMaterial({ color: 0xd9d4c8, metalness: .95, roughness: .22, envMapIntensity: 2, emissive: 0x141008 });
  const gold = new THREE.MeshStandardMaterial({ color: 0xd59a3c, metalness: .88, roughness: .3, envMapIntensity: 1.6, emissive: 0x1c0d00 });
  const leather = new THREE.MeshStandardMaterial({ color: 0x57301c, roughness: .7, metalness: .2 });
  const bronze = new THREE.MeshStandardMaterial({ color: 0x8b4a22, metalness: .75, roughness: .38, emissive: 0x160800, side: THREE.DoubleSide, envMapIntensity: 1.5 });

  /* 折れた石柱：闘技場の奥に立つ */
  const pillars = [[-2.05, 1.05, 1.5], [2.05, 1.05, 1.9], [-1.3, 1.9, 2.0], [1.3, 1.9, 1.35]].map(([x, y, h], i) => {
    const g = new THREE.Group(); here.add(g);
    const body = new THREE.Mesh(new THREE.CylinderGeometry(U * .17, U * .2, U * h, 10, 3).rotateX(Math.PI / 2).translate(0, 0, U * h / 2), sandstone);
    const foot = new THREE.Mesh(new THREE.BoxGeometry(U * .5, U * .5, U * .14), sandstone); foot.position.z = U * .07;
    const cap = new THREE.Mesh(new THREE.DodecahedronGeometry(U * .2, 0), sandstone); cap.position.z = U * h; cap.scale.z = .45; cap.rotation.set(.3 * (i % 2 ? 1 : -1), .25, i);
    g.add(body, foot, cap); g.position.set(x * U, y * U, 0);
    return { g, h, i };
  });

  const great = sword(here, U * 2.7, steel, gold, leather);                        // 大剣：札の後ろから抜き上がる
  const shields = [-1, 1].map(s => ({ s, g: shield(here, U * 1.15, bronze, gold) }));
  const cut = slash(here, U), rift = fissure(here, U);
  const NR = LIGHT ? 26 : 46, chips = new THREE.InstancedMesh(new THREE.DodecahedronGeometry(1, 0), sandstone, NR), dummy = new THREE.Object3D();
  chips.frustumCulled = false; here.add(chips);
  const sand = puffs(here, LIGHT ? 48 : 86, deg);
  const lamp = new THREE.PointLight(0xff9a2a, 0, U * 8, 1.4); lamp.position.set(0, U * .6, U * .9); here.add(lamp);
  const flash = new THREE.PointLight(0xffd58a, 0, U * 12, 1.3); flash.position.set(0, -U * 1.5, U * 1.7); here.add(flash);
  const CUT = SLAM - 90;

  return {
    rim: [1.6, .95, .25],
    dust: [[.3, .18, .07], [2.8, 1.8, .6]],
    lights: [0x9a7450, 0xffd9a8],
    quakes: [[200, 6, 260], [600, 4, 200], [CUT + 120, 7, 260]],
    paint(t, time) {
      const k = io(seg(t, 0, 240)) * (1 - io(seg(t, 1500, 1790))), fade = 1 - io(seg(t, 1580, 1760));
      const burst = bump(t, CUT, CUT + 420);
      sky.u.k.value = k; sky.u.time.value = time; sky.u.burst.value = burst; sky.m.visible = k > .004;
      ground.u.k.value = k; ground.u.cr.value = out(seg(t, 0, 380)) * (1 - io(seg(t, 1500, 1760))); ground.u.time.value = time; ground.u.burst.value = burst; ground.m.visible = k > .004;
      floorUp(t, SLAM);
      for (const p of pillars) { const up = out(seg(t, 160 + p.i * 60, 480 + p.i * 60)), down = io(seg(t, 1420, 1720)); p.g.position.z = -U * (p.h + .3) * (1 - up * (1 - down)); p.g.visible = up > .01 && down < .99; }
      { const up = out(seg(t, 260, 760)), down = io(seg(t, 1440, 1740)), jolt = t > 600 ? Math.exp(-(t - 600) / 90) * Math.sin((t - 600) / 18) * .05 : 0;
        great.visible = up > .01 && down < .99;
        great.position.set(0, U * 1.45, lerp(-U * 3.3, -U * .12, up) + bump(t, 620, 1000) * U * .18 - down * U * 3.3);
        great.rotation.set(-.06, jolt, Math.sin(seg(t, 300, 760) * Math.PI) * .25); }
      for (const h of shields) {
        const up = out(seg(t, 420 + (h.s > 0 ? 70 : 0), 800 + (h.s > 0 ? 70 : 0))), down = io(seg(t, 1400, 1700));
        h.g.visible = up > .01 && down < .99;
        h.g.position.set(h.s * U * (1.42 + bump(t, SLAM, SLAM + 260) * .12), U * .55, lerp(-U * 1.1, U * .82, up) - down * U * 2);
        h.g.rotation.set(Math.PI / 2 - .35, h.s * (-.42 + (1 - up) * 3.4), 0);
      }
      cut.u.head.value = out(seg(t, CUT, CUT + 150)) * 1.25; cut.u.k.value = t > CUT && t < CUT + 480 ? 1 - seg(t, CUT + 190, CUT + 480) : 0; cut.u.time.value = time; cut.m.visible = cut.u.k.value > .01;
      rift.u.head.value = out(seg(t, CUT + 70, CUT + 210)); rift.u.wide.value = out(seg(t, CUT + 90, CUT + 260)) * (1 - .5 * io(seg(t, 1500, 1700))); rift.u.k.value = t > CUT + 70 ? 1 - io(seg(t, 1500, 1760)) : 0; rift.u.time.value = time; rift.m.visible = rift.u.k.value > .01;
      for (let i = 0; i < NR; i++) {
        const born = (i % 2 ? CUT + 90 : 130) + H(i + 30) * 110, q = seg(t, born, born + 480 + H(i + 31) * 320), a = H(i + 32) * 6.283, r = U * (.85 + H(i + 33) * .7 + out(q) * .8);
        dummy.position.set(Math.cos(a) * r, Math.sin(a) * r, U * (q * (2.2 + H(i + 34) * 3) - q * q * (2.4 + H(i + 34) * 3)));
        dummy.rotation.set(q * 7 + i, q * 5 + i * 2, i); dummy.scale.setScalar(q > 0 && q < 1 ? U * (.045 + H(i + 35) ** 2 * .14) * fade : 0); dummy.updateMatrix(); chips.setMatrixAt(i, dummy.matrix);
      }
      chips.instanceMatrix.needsUpdate = true;
      for (let n = 0; n < sand.n; n++) {
        if (n % 3) {                                                             // 荒野を吹き抜ける琥珀の砂煙
          const born = 40 + H(n + 500) * 1050, q = seg(t, born, born + 560 + H(n + 501) * 380); if (q <= 0 || q >= 1) { sand.off(n); continue; }
          const lane = (H(n + 502) - .45) * U * 4.4, x = lerp(2.7, -2.7, (H(n + 503) * .55 + q * .55) % 1) * U;
          sand.put(n, x, lane + Math.sin(q * 5 + n) * U * .12, .06 + H(n + 504) ** 2 * U * .7, U * (.8 + H(n + 505) * 1.2), Math.sin(q * Math.PI) * .7 * k, q * .7, [.09, .045, .012], [.72, .45, .17], (H(n + 506) - .5) * .8);
        } else {                                                                 // 一閃の衝撃波：黄土の壁が外へ
          const born = (n % 2 ? CUT + 100 : 180) + H(n + 510) * 70, q = seg(t, born, born + 500 + H(n + 511) * 260); if (q <= 0 || q >= 1) { sand.off(n); continue; }
          const a = H(n + 512) * 6.283, r = U * (.55 + out(q) * (.9 + H(n + 513) * 1.1));
          sand.put(n, Math.cos(a) * r, Math.sin(a) * r, .08 + out(q) * U * H(n + 514) * .8, U * (.6 + q), Math.min(1, (1 - q) * 1.15) * fade, q * .8, [.16, .08, .02], [1.0, .68, .3], a);
        }
      }
      lamp.intensity = U * U * (8 * k + 14 * burst);
      flash.intensity = 26 * U * U * burst;
    },
    motes(t, motes) {
      { const q = seg(t, 300, 800); if (q > 0 && q < 1) for (let n = 0; n < (LIGHT ? 26 : 48); n++) {   // 大剣が抜ける時の火花
        const a = H(n + 40) * 6.283, v = U * (.1 + H(n + 41) * .8), p = (q * 1.6 + H(n + 42)) % 1;
        motes.put(Math.cos(a) * v * p * .9, U * 1.45 + Math.sin(a) * v * p * .4, U * (p * (1 + H(n + 43)) - p * p * 1.4) + .05, U * .035, [3.2, 2.1, .8], (1 - p) * (1 - q * .4)); } }
      const k = seg(t, 120, 400) * (1 - seg(t, 1450, 1750));
      for (let n = 0; n < (LIGHT ? 60 : 110); n++) {                            // 舞い上がる金の砂粒
        const born = 150 + H(n + 60) * 1100, q = seg(t, born, born + 520 + H(n + 61) * 320); if (q <= 0 || q >= 1) continue;
        const a = H(n + 62) * 6.283, rr = U * (.5 + H(n + 63) * 1.5);
        motes.put(Math.cos(a) * rr - q * U * .7, Math.sin(a) * rr, out(q) * U * (.2 + H(n + 64) * 1.5), U * (.012 + H(n + 65) ** 2 * .05), n % 3 ? [2.6, 1.5, .4] : [3.2, 2.5, 1.2], Math.sin(q * Math.PI) * k);
      }
      { const q = seg(t, CUT + 80, CUT + 420); if (q > 0 && q < 1) { const d = [5.9, -3].map(v => v / 6.62);   // 裂け目から噴き上がる光の粒
        for (let n = 0; n < (LIGHT ? 50 : 90); n++) { const s = (H(n + 700) - .5) * 5.4, side = (H(n + 701) - .5) * q * 1.2;
          motes.put(U * (d[0] * s - d[1] * side), U * (d[1] * s + d[0] * side), U * (.15 + out(q) * H(n + 702) * 1.6), U * (.02 + H(n + 703) * .045), [3.4, 2.4, .9], (1 - q)); } } }
    },
  };
}

/* ---------- 光・ドラゴン族：割れる雲海と白い水晶の峰・天へ立つ青白い光の奔流（暗い夜明けから白へ） ----------
   6素材：メイン背景＝割れる雲海と、せり上がる白い水晶の峰／背景エフェクト＝流れる雲と天の光の筋／メインオブジェクト＝召喚した札
          ／その横＝天へ立つ光の奔流とらせんの翼風／サブ＝舞う光の鱗と水晶の破片／メインエフェクト＝夜明けの閃光・雲海が円く吹き飛ぶ・揺れ */
const ADD = { transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending };
const UVV = 'varying vec2 v; void main(){ v = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }';
/* 雲海：盤の面に広がる白い雲。まん中が割れて口が開き、叩きつけで円く吹き飛ぶ */
function cloudSea(parent, U) {
  const u = { k: { value: 0 }, time: { value: 0 }, hole: { value: 0 }, blow: { value: 0 } };
  const list = [0, 1, 2].map(lay => {
    const m = plane(U * 6.4, U * 6.4, { ...u, lay: { value: lay } }, 'varying vec2 p; void main(){ p = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
      `varying vec2 p; uniform float k, time, hole, blow, lay; ${NOISE}
        void main(){ vec2 q = p / ${(U).toFixed(4)}; float r = length(q), a = atan(q.y, q.x) + r * .5;
          float n = fb(q * (1.4 + lay * .5) + vec2(time * (.5 + lay * .3), lay * 5.)) * .65 + fb(vec2(cos(a), sin(a)) * 2.4 + vec2(r * 1.5 - time * 1.4, lay)) * .45;
          float inner = smoothstep(hole + blow * 2.3 - .25, hole + blow * 2.3 + .35, r + (n - .5) * .7), outer = 1. - smoothstep(1.9 + blow, 3. + blow * .4, r);
          float al = smoothstep(.42, .82, n) * inner * outer * k * (.85 - lay * .2); if (al < .01) discard;
          vec3 col = mix(vec3(.2, .3, .55), vec3(1.02, 1.04, 1.12), smoothstep(.5, .86, n + lay * .06));
          col += vec3(.45, .6, 1.) * exp(-abs(r - hole - blow * 2.3 - .15) * 4.) * (.5 + blow);
          gl_FragColor = vec4(col, al); }`);
    m.position.z = U * (.02 + lay * .11); m.renderOrder = -1 + lay * .1; parent.add(m); return m;
  });
  return { u, show: v => list.forEach(m => { m.visible = v; }) };
}
/* 天の光の筋：奥に立つ夜明けの幕 */
function dawn(parent, U) {
  const u = { k: { value: 0 }, time: { value: 0 }, burst: { value: 0 } };
  const m = plane(U * 8, U * 3.6, u, UVV, `varying vec2 v; uniform float k, time, burst; ${NOISE}
    void main(){ vec2 d = vec2((v.x - .5) * 2.2, v.y - .02); float a = atan(d.x, d.y), r = length(d);
      vec3 col = mix(vec3(.55, .72, 1.05), vec3(.05, .09, .26), smoothstep(.08, .75, v.y));
      float ray = smoothstep(.45, .85, fb(vec2(a * 9. + time * .35, 3.))) * exp(-r * 1.3); col += vec3(1., .95, .75) * ray * (.9 + burst);
      col += vec3(1.1, 1., .8) * exp(-r * r * 14.) * (.7 + burst);
      float star = step(.985, h2(floor(v * vec2(150., 70.)))) * smoothstep(.45, .8, v.y); col += vec3(.9) * star;
      float ridge = .05 + fb(vec2(v.x * 11., 7.)) * .09; if (v.y < ridge) col = mix(vec3(.2, .3, .52), vec3(.75, .85, 1.05), smoothstep(ridge - .03, ridge, v.y));
      float al = k * (1. - smoothstep(.45, .98, v.y)) * (1. - smoothstep(.6, 1., abs(v.x - .5) * 2.)); if (al < .01) discard;
      gl_FragColor = vec4(min(col, vec3(1.3)), al); }`, { side: THREE.DoubleSide });
  m.geometry.translate(0, U * 1.8, 0).rotateX(Math.PI / 2); m.renderOrder = -2.5; parent.add(m);
  return { m, u };
}
/* 白い水晶の峰：六角の柱と尖った先を束にして、下からせり上げる */
function crystals(parent, U, mat) {
  const list = [];
  [[-1.75, .2, 1.5], [1.78, .15, 1.75], [-1.45, 1.15, 2.3], [1.4, 1.2, 2.05], [-.72, 1.95, 2.6], [.75, 2.0, 2.9], [0, 2.3, 2.1], [-1.9, -.75, .8], [1.9, -.8, .72], [-1.05, -1.45, .42], [1.1, -1.5, .46]].forEach(([x, y, h], i) => {
    const g = new THREE.Group(); parent.add(g);
    for (let j = 0; j < 3; j++) {
      const s = j ? .45 + H(i * 5 + j) * .25 : 1, r = U * .19 * (j ? .7 : 1), tall = U * h * s;
      const body = new THREE.Mesh(new THREE.CylinderGeometry(r * .82, r, tall, 6).rotateX(Math.PI / 2).translate(0, 0, tall / 2), mat);
      const tip = new THREE.Mesh(new THREE.ConeGeometry(r * .82, r * 2.6, 6).rotateX(Math.PI / 2).translate(0, 0, tall + r * 1.3), mat);
      const one = new THREE.Group(); one.add(body, tip);
      if (j) { const a = H(i * 9 + j) * 6.283; one.position.set(Math.cos(a) * U * .2, Math.sin(a) * U * .16, 0); one.rotation.set(-Math.sin(a) * .4, Math.cos(a) * .4, a); }
      g.add(one);
    }
    g.position.set(x * U, y * U, 0); g.rotation.set(0, x * .07, i);
    list.push({ g, deep: U * (h + .8), delay: H(i + 21) * 170 });
  });
  return t => {
    for (const c of list) {
      const up = out(seg(t, 130 + c.delay, 520 + c.delay)), down = io(seg(t, 1420 + (170 - c.delay) * .4, 1740 + (170 - c.delay) * .2));
      c.g.visible = up > .01 && down < .99; c.g.position.z = -c.deep * (1 - up * (1 - down));
    }
  };
}
/* 光の奔流：天へ立つ筒を重ねる。中を光がかけ上がる */
function torrent(parent, U, r, seed, col) {
  const u = { k: { value: 0 }, grow: { value: 0 }, time: { value: 0 }, seed: { value: seed }, col: { value: new THREE.Vector3(...col) } };
  const m = new THREE.Mesh(new THREE.CylinderGeometry(r * 1.25, r, U * 4.4, 40, 1, true).rotateX(Math.PI / 2).translate(0, 0, U * 2.2), new THREE.ShaderMaterial({ uniforms: u, ...ADD, vertexShader: UVV,
    fragmentShader: `varying vec2 v; uniform float k, grow, time, seed; uniform vec3 col; ${NOISE}
      void main(){ if (v.y > grow) discard;
        float n = fb(vec2(v.x * 22. + seed + sin(v.x * 6.283) * 2., v.y * 3. - time * 5.)), line = smoothstep(.52, .86, n);
        float al = (line * .85 + exp(-v.y * 7.) * .45 + .07) * (1. - smoothstep(.55, 1., v.y)) * (1. - smoothstep(grow - .08, grow, v.y) * .6) * k; if (al < .01) discard;
        gl_FragColor = vec4(col + vec3(.8) * pow(line, 3.), min(1., al)); }` }));
  m.renderOrder = 1.6; m.frustumCulled = false; parent.add(m);
  return { m, u };
}
/* らせんの翼風：奔流に巻きつきながら昇る光の帯 */
function helix(parent, U, i) {
  const N = 90, pos = [], uv = [], idx = [], p0 = i / 3 * Math.PI * 2;
  for (let n = 0; n <= N; n++) {
    const v = n / N, a = p0 + v * Math.PI * 3.2, r = U * (.75 + v * .85), z = U * (.1 + v * 3.1), w = U * .2 * Math.sin(Math.min(1, v * .94 + .03) * Math.PI);
    pos.push(Math.cos(a) * r, Math.sin(a) * r * .75, z - w, Math.cos(a) * r, Math.sin(a) * r * .75, z + w); uv.push(v, 0, v, 1);
    if (n < N) idx.push(n * 2, n * 2 + 1, n * 2 + 2, n * 2 + 1, n * 2 + 3, n * 2 + 2);
  }
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); geo.setIndex(idx);
  const u = { k: { value: 0 }, head: { value: 0 }, time: { value: 0 }, seed: { value: i * 7.7 } };
  const m = new THREE.Mesh(geo, new THREE.ShaderMaterial({ uniforms: u, ...ADD, vertexShader: UVV,
    fragmentShader: `varying vec2 v; uniform float k, head, time, seed; ${NOISE}
      void main(){ float back = head - v.x; if (back < 0.) discard;
        float n = fb(vec2(v.x * 10. - time * 8. + seed, v.y * 4.)), al = exp(-back * 2.6) * smoothstep(0., .42, .5 - abs(v.y - .5) + (n - .5) * .3) * smoothstep(.25, .7, n + .1) * k; if (al < .01) discard;
        gl_FragColor = vec4(mix(vec3(.3, .55, 1.2), vec3(1.2, 1.15, 1.), exp(-back * 9.)), al); }` }));
  m.renderOrder = 2.4; m.frustumCulled = false; parent.add(m);
  return { m, u };
}

function lightDragon({ here, U, R, SLAM, deg }) {
  mask(here, U * 9);
  const sky = dawn(here, U); sky.m.position.set(0, U * 2.5, 0);
  const sea = cloudSea(here, U);
  const ground = crackGround(here, R * 1.05, { dark: [.012, .03, .085], glow: [.2, .5, 1.1], hot: [1.1, 1.15, 1.25], strength: .7 });
  const ice = rimLit(new THREE.MeshStandardMaterial({ color: 0xbfd4f4, metalness: .55, roughness: .12, flatShading: true, emissive: 0x1a2c58, envMapIntensity: 2.2 }), '.45, .75, 1.35');
  const heave = crystals(here, U, ice);
  const pearl = rimLit(new THREE.MeshStandardMaterial({ color: 0xf2f5ff, metalness: .75, roughness: .2, emissive: 0x24365e, envMapIntensity: 2 }), '.6, .9, 1.4');
  const NS = LIGHT ? 30 : 52, scales = new THREE.InstancedMesh(scaleGeo(U * .26), pearl, NS), NR = LIGHT ? 22 : 38, shards = new THREE.InstancedMesh(new THREE.OctahedronGeometry(1, 0), ice, NR), dummy = new THREE.Object3D();
  scales.frustumCulled = shards.frustumCulled = false; here.add(scales, shards);
  const beams = [torrent(here, U, U * .46, 1, [.8, .95, 1.3]), torrent(here, U, U * .84, 9, [.08, .3, 1.15])];
  for (const b of beams) b.m.position.set(0, U * .95, 0);
  beams[1].m.material.blending = THREE.NormalBlending;                          // 外側は濃い青（白い雲の上でも柱に見える）
  const ribbons = [0, 1, 2].map(i => helix(here, U, i)); for (const r of ribbons) r.m.position.y = U * .5;
  const mist = puffs(here, LIGHT ? 40 : 72, deg);
  const under = new THREE.PointLight(0x6fa8ff, 0, U * 8, 1.5); under.position.set(0, U * .8, U * .6); here.add(under);
  const flash = new THREE.PointLight(0xfff2d0, 0, U * 12, 1.3); flash.position.set(0, -U * 1.5, U * 1.7); here.add(flash);
  const RISE = 560;

  return {
    rim: [.7, 1.25, 2.2],
    dust: [[.3, .45, .8], [1.9, 2.3, 3.2]],
    lights: [0x7d93c8, 0xf4f7ff],
    quakes: [[200, 4, 220], [RISE, 8, 340]],
    paint(t, time) {
      const k = io(seg(t, 0, 240)) * (1 - io(seg(t, 1500, 1790))), fade = 1 - io(seg(t, 1580, 1760));
      const roar = bump(t, RISE, RISE + 420), slam = bump(t, SLAM - 20, SLAM + 300);
      sky.u.k.value = k; sky.u.time.value = time; sky.u.burst.value = Math.max(roar * .6, slam); sky.m.visible = k > .004;
      sea.u.k.value = k; sea.u.time.value = time; sea.u.hole.value = out(seg(t, 90, 520)) * 1.15; sea.u.blow.value = out(seg(t, SLAM, SLAM + 420)); sea.show(k > .004);
      ground.u.k.value = k; ground.u.cr.value = out(seg(t, 120, 480)) * (1 - io(seg(t, 1500, 1760))); ground.u.time.value = time; ground.u.burst.value = Math.max(roar, slam); ground.m.visible = k > .004;
      heave(t);
      for (const [i, b] of beams.entries()) {
        const g = out(seg(t, RISE - 40 + i * 50, RISE + 240 + i * 50)), away = io(seg(t, 1320, 1640));
        b.u.grow.value = g; b.u.k.value = g * (1 - away) * (i ? 1.25 : 1) * (1 + slam * .3); b.u.time.value = time; b.m.scale.set(1 + slam * .5 - away * .6, 1 + slam * .5 - away * .6, 1); b.m.visible = b.u.k.value > .01;
      }
      for (const [i, r] of ribbons.entries()) {
        const p = seg(t, RISE + i * 70, RISE + 700 + i * 70);
        r.u.head.value = out(p) * 1.5; r.u.k.value = p > 0 && p < 1 ? 1 - seg(p, .65, 1) : 0; r.u.time.value = time; r.m.rotation.z = time * 1.6; r.m.visible = r.u.k.value > .01;
      }
      for (let i = 0; i < NS; i++) {                                              // 光の鱗：奔流のまわりを昇り、叩きつけで外へ
        const born = RISE - 120 + H(i + 20) * 520, q = seg(t, born, born + 760 + H(i + 21) * 300), a = H(i + 22) * 6.283 + q * 4.6, away = out(seg(t, SLAM, SLAM + 420)), r = U * (.55 + H(i + 23) * 1.1 + away * .9);
        dummy.position.set(Math.cos(a) * r, Math.sin(a) * r * .8 + U * .5, U * (.1 + out(q) * (1 + H(i + 24) * 2.2) - inn(q) * .5));
        dummy.rotation.set(time * (4 + H(i) * 5) + i, time * 3 + i * 2, a); dummy.scale.setScalar(q > 0 && q < 1 ? (.5 + H(i + 25) * .85) * Math.min(1, q * 7, (1 - q) * 5) * fade : 0); dummy.updateMatrix(); scales.setMatrixAt(i, dummy.matrix);
      }
      scales.instanceMatrix.needsUpdate = true;
      for (let i = 0; i < NR; i++) {                                              // 水晶の破片：峰が出る時と叩きつけで跳ねる
        const born = (i % 2 ? SLAM : 170) + H(i + 30) * 110, q = seg(t, born, born + 480 + H(i + 31) * 320), a = H(i + 32) * 6.283, r = U * (.8 + H(i + 33) * .7 + out(q) * .8);
        dummy.position.set(Math.cos(a) * r, Math.sin(a) * r, U * (q * (2.2 + H(i + 34) * 3) - q * q * (2.4 + H(i + 34) * 3)));
        dummy.rotation.set(q * 7 + i, q * 5 + i * 2, i); dummy.scale.set(1, 1, 2.6); dummy.scale.multiplyScalar(q > 0 && q < 1 ? U * (.025 + H(i + 35) ** 2 * .08) * fade : 0); dummy.updateMatrix(); shards.setMatrixAt(i, dummy.matrix);
      }
      shards.instanceMatrix.needsUpdate = true;
      for (let n = 0; n < mist.n; n++) {
        const blast = n % 2 === 0, born = blast ? (n % 4 ? SLAM : RISE) + H(n + 510) * 70 : 60 + H(n + 500) * 1000, q = seg(t, born, born + 560 + H(n + 501) * 340);
        if (q <= 0 || q >= 1) { mist.off(n); continue; }
        const a = H(n + 502) * 6.283 + (blast ? 0 : q * 1.2), r = U * (blast ? .55 + out(q) * (1.2 + H(n + 513) * 1.2) : 1.2 + H(n + 503) * 1.2);
        mist.put(n, Math.cos(a) * r, Math.sin(a) * r, .08 + out(q) * U * H(n + 504) * (blast ? .7 : .5), U * (.65 + q), (blast ? Math.min(1, (1 - q) * 1.15) * .6 : Math.sin(q * Math.PI) * .45) * fade * k, q * .7, [.3, .42, .7], [1.0, 1.04, 1.15], a);
      }
      under.intensity = U * U * (7 * k + 12 * roar);
      flash.intensity = U * U * (8 * roar + 20 * slam);
    },
    motes(t, motes) {
      const k = seg(t, 120, 400) * (1 - seg(t, 1500, 1760));
      for (let n = 0; n < (LIGHT ? 70 : 130); n++) {                             // 奔流の中をかけ上がる光の粒
        const born = 250 + H(n + 60) * 900, q = seg(t, born, born + 480 + H(n + 61) * 360); if (q <= 0 || q >= 1) continue;
        const a = H(n + 62) * 6.283 + q * 2.4, rr = U * (.15 + H(n + 63) * (n % 3 ? .8 : 1.8));
        motes.put(Math.cos(a) * rr, U * .7 + Math.sin(a) * rr * .8, q * U * (1.2 + H(n + 64) * 2.6), U * (.013 + H(n + 65) ** 2 * .055), n % 4 ? [1.4, 2, 3.2] : [3, 2.7, 1.8], Math.sin(q * Math.PI) * k);
      }
    },
  };
}

/* ---------- 地・恐竜族：火山とシダの原生の大地・地層から突き出す巨大な肋骨と牙の化石・3歩の地響き（暗い噴煙から赤い火へ） ----------
   6素材：メイン背景＝火を噴く火山の空と、せり上がる地層の大地・シダ／背景エフェクト＝噴煙と土煙／メインオブジェクト＝召喚した札
          ／その横＝地面から突き出す肋骨と牙の化石／サブ＝舞う葉と土の塊・3つの足跡／メインエフェクト＝3歩の地響き → 地割れの赤い光・土煙の吹き返し */
function volcano(parent, U) {
  const u = { k: { value: 0 }, time: { value: 0 }, burst: { value: 0 } };
  const m = plane(U * 8, U * 3.6, u, UVV, `varying vec2 v; uniform float k, time, burst; ${NOISE}
    void main(){ float x = (v.x - .5) * 2.;
      vec3 col = mix(vec3(.55, .16, .04), vec3(.07, .09, .07), smoothstep(.1, .6, v.y));
      float cone = .56 - abs(x + .04) * 1.45 + (fb(vec2(v.x * 26., 2.)) - .5) * .045; cone = min(cone, .47 + (fb(vec2(v.x * 40., 8.)) - .5) * .05);
      vec2 s = vec2((v.x - .48) * 2.6, v.y - .47);
      float ash = fb(vec2(s.x * 3. + fb(s * 3. + time) * .9, s.y * 5. - time * 2.6)); float plumeM = smoothstep(.0, .12, s.y) * (1. - smoothstep(.12 + s.y * 1.1, .42 + s.y * 1.5, abs(s.x)));
      col = mix(col, mix(vec3(.05, .035, .03), vec3(.62, .2, .05), smoothstep(.55, .85, ash) * (1. - s.y * 1.6)), plumeM * smoothstep(.3, .6, ash + .1));
      col += vec3(1.5, .55, .1) * exp(-dot(s * vec2(2.4, 6.), s * vec2(2.4, 6.))) * (.9 + burst);
      if (v.y < cone) { col = vec3(.045, .028, .022) * (.7 + fb(v * vec2(60., 34.)) * .8);
        float flow = smoothstep(.6, .82, fb(vec2(x * 16. + fb(v * 9.) * 2.4, v.y * 3.5 + time * .5))) * smoothstep(.12, .46, v.y) * (1. - smoothstep(.1, .34, abs(x + .04)));
        col = mix(col, vec3(1.35, .42, .04), flow * (.85 + burst * .4)); }
      float jungle = .09 + abs(sin(v.x * 70. + fb(vec2(v.x * 8., 1.)) * 9.)) * .07 * fb(vec2(v.x * 21., 4.)) + fb(vec2(v.x * 9., 3.)) * .06;
      if (v.y < jungle) col = vec3(.012, .045, .022) * (.7 + fb(v * vec2(90., 60.)));
      float al = k * (1. - smoothstep(.55, .98, v.y)) * (1. - smoothstep(.62, 1., abs(x))); if (al < .01) discard;
      gl_FragColor = vec4(min(col, vec3(1.3)), al); }`, { side: THREE.DoubleSide });
  m.geometry.translate(0, U * 1.8, 0).rotateX(Math.PI / 2); m.renderOrder = -2.5; parent.add(m);
  return { m, u };
}
/* シダの葉：反った軸に、先へ行くほど小さい小葉を並べる。原点＝根元、+y＝先 */
function frondGeo(len) {
  const pos = [], N = 15;
  const at = v => [0, v * len, Math.sin(v * Math.PI * .62) * len * .55];
  for (let i = 1; i < N; i++) {
    const v = i / N, a = at(v), b = at(v + .045), w = len * .24 * Math.sin(Math.min(1, v * .9 + .08) * Math.PI) ** .7;
    for (const s of [-1, 1]) pos.push(...a, a[0] + s * w, a[1] + len * .09, a[2] - w * .28, ...b);
  }
  for (let i = 0; i < 10; i++) { const a = at(i / 10), b = at((i + 1) / 10), w = len * .016 * (1 - i / 12); pos.push(a[0] - w, a[1], a[2], a[0] + w, a[1], a[2], b[0], b[1], b[2]); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.computeVertexNormals(); return g;
}
/* 3本指の足跡：踏んだ所がくぼみ、ふちが割れて赤く光る */
function footprint(parent, U) {
  const u = { k: { value: 0 }, glow: { value: 0 } };
  const m = plane(U * 1.3, U * 1.3, u, UVV, `varying vec2 v; uniform float k, glow; ${NOISE}
    float toe(vec2 p, float a, float len){ vec2 d = vec2(sin(a), cos(a)); float t = clamp(dot(p, d), 0., len); return length(p - d * t) - .075 * (1. - t / len * .75); }
    void main(){ vec2 p = (v - .5) * 1.3 + vec2(0., .1) + (vec2(n2(v * 16.), n2(v * 16. + 5.)) - .5) * .05;
      float d = min(length(p * vec2(1., 1.15)) - .19, min(toe(p, 0., .52), min(toe(p, -.72, .46), toe(p, .72, .46))));
      float al = 0.; vec3 col = vec3(0.);
      if (d < 0.) { col = mix(vec3(.02, .008, .004), vec3(.9, .28, .03) * glow, smoothstep(-.05, 0., d)); al = .95; }
      else { float g = exp(-d * 22.); col = mix(vec3(.08, .045, .025), vec3(1.2, .45, .05), g * glow); al = g * .9; }
      al *= k; if (al < .01) discard; gl_FragColor = vec4(col, al); }`);
  m.position.z = .03; m.renderOrder = -.4; parent.add(m);
  return { m, u };
}

function earthDino({ here, U, R, SLAM, deg }) {
  mask(here, U * 9);
  const sky = volcano(here, U); sky.m.position.set(0, U * 2.6, 0);
  const ground = crackGround(here, R * 1.1, { dark: [.028, .016, .006], glow: [.95, .18, .0], hot: [1.3, .62, .08], strength: .76 });
  const strata = new THREE.MeshStandardMaterial({ map: rockTex('#6a4a30', 'rgba(196,150,100,.5)'), roughness: .92, metalness: .03, emissive: 0x100602, flatShading: true, envMapIntensity: .55 });
  const heave = slabs(here, U, strata);
  const bone = new THREE.MeshStandardMaterial({ map: rockTex('#d8c7a0', 'rgba(255,244,214,.55)'), roughness: .62, metalness: .1, color: 0xfff3d6, emissive: 0x4a3a1e, envMapIntensity: 1.5 });
  const leaf = new THREE.MeshStandardMaterial({ color: 0x3f7a2a, roughness: .6, metalness: .1, emissive: 0x0b1f06, side: THREE.DoubleSide, envMapIntensity: .9 });

  /* 肋骨：左右の地面から内へ反って突き出す。手前は低く（札を隠さない） */
  const ribs = [];
  for (let i = 0; i < 4; i++) for (const s of [-1, 1]) {
    const y = (1.55 - i * .74) * U, h = U * (2.95 - i * .48), x = U * (1.72 + i * .03), g = new THREE.Group();
    g.add(taper([[0, 0, -U * .35], [s * U * .24, 0, h * .34], [s * U * .12, 0, h * .72], [-s * U * .34, 0, h * .96], [-s * U * .72, 0, h * .9]], U * .24, U * .03, .2, bone, 34));
    g.position.set(s * x, y, 0); here.add(g); ribs.push({ g, h, delay: i * 75 });
  }
  /* 背骨：奥にうねって出る節 */
  const spine = new THREE.Group(); here.add(spine);
  for (let i = 0; i < 11; i++) {
    const x = (i - 5) * .32 * U, z = U * (1.5 - ((i - 5) / 5.4) ** 2 * 1.2), v = new THREE.Mesh(new THREE.CylinderGeometry(U * .13, U * .13, U * .2, 9).rotateZ(Math.PI / 2), bone); v.position.set(x, 0, z);
    const thorn = new THREE.Mesh(new THREE.ConeGeometry(U * .12, U * .7, 7).rotateX(Math.PI / 2), bone); thorn.position.set(x, 0, z + U * .42); thorn.rotation.y = (i - 5) * .06;
    spine.add(v, thorn);
  }
  /* 大きな牙：手前の左右から斜めに突き上がる */
  const tusks = [-1, 1].map(s => { const g = new THREE.Group(); g.add(taper([[0, 0, -U * .3], [s * U * .42, -U * .05, U * .6], [s * U * .4, -U * .1, U * 1.3], [-s * U * .1, -U * .12, U * 1.8]], U * .26, U * .006, .04, bone, 30)); g.position.set(s * U * 1.45, -U * 1.15, 0); here.add(g); return { g, s }; });
  /* シダ：まわりの地面から開く */
  const fg = frondGeo(U * .95), ferns = [];
  [[-2.15, .55], [2.15, .5], [-1.85, 1.55], [1.9, 1.5], [-.95, 2.15], [.95, 2.2], [-2.05, -.75], [2.05, -.8]].forEach(([x, y], i) => {
    const g = new THREE.Group(); g.position.set(x * U, y * U, 0); here.add(g);
    const front = y < 0, leaves = Array.from({ length: 6 }, (_, j) => { const p = new THREE.Group(), m = new THREE.Mesh(fg, leaf); p.add(m); p.rotation.z = j / 6 * 6.283 + H(i * 7 + j); m.scale.setScalar(front ? .55 : .8 + H(i + j) * .35); g.add(p); return m; });
    ferns.push({ g, leaves, delay: H(i + 5) * 180 });
  });
  const steps = [[-1.3, -.75, -.18, 430], [1.35, .1, .22, 690], [-.15, 1.15, -.05, 950]].map(([x, y, a, at]) => { const f = footprint(here, U); f.m.position.x = x * U; f.m.position.y = y * U; f.m.rotation.z = a; return { ...f, x: x * U, y: y * U, at }; });

  const NL = LIGHT ? 22 : 40, leaves = new THREE.InstancedMesh(frondGeo(U * .3), leaf, NL), NR = LIGHT ? 28 : 50, clods = new THREE.InstancedMesh(new THREE.DodecahedronGeometry(1, 0), strata, NR), dummy = new THREE.Object3D();
  leaves.frustumCulled = clods.frustumCulled = false; here.add(leaves, clods);
  const dust = puffs(here, LIGHT ? 48 : 86, deg);
  const lamp = new THREE.PointLight(0xff5a10, 0, U * 8, 1.4); lamp.position.set(0, U * 1.2, U * .9); here.add(lamp);
  const flash = new THREE.PointLight(0xffb060, 0, U * 12, 1.3); flash.position.set(0, -U * 1.5, U * 1.7); here.add(flash);
  const ROAR = 990;

  return {
    rim: [1.7, .7, .1],
    dust: [[.2, .12, .06], [2.8, 1.3, .3]],
    lights: [0x7d7458, 0xffd2a0],
    quakes: [...steps.map(s => [s.at, 11, 250]), [ROAR, 7, 300]],
    paint(t, time) {
      const k = io(seg(t, 0, 240)) * (1 - io(seg(t, 1500, 1790))), fade = 1 - io(seg(t, 1580, 1760));
      const roar = bump(t, ROAR, ROAR + 360), slam = bump(t, SLAM - 20, SLAM + 300), stomp = steps.reduce((a, s) => Math.max(a, bump(t, s.at, s.at + 220)), 0);
      sky.u.k.value = k; sky.u.time.value = time; sky.u.burst.value = Math.max(roar, stomp * .7); sky.m.visible = k > .004;
      ground.u.k.value = k; ground.u.cr.value = clamp(steps.reduce((a, s, i) => a + out(seg(t, s.at, s.at + 200)) * (i < 2 ? .34 : .32), 0)) * (1 - io(seg(t, 1500, 1760))); ground.u.time.value = time; ground.u.burst.value = Math.max(stomp * .8, slam); ground.m.visible = k > .004;
      heave(t, 130, 1420, SLAM);
      for (const r of ribs) { const up = out(seg(t, 330 + r.delay, 720 + r.delay)), down = io(seg(t, 1400, 1720)), v = up * (1 - down); r.g.visible = v > .015; r.g.position.z = -(r.h + U * .2) * (1 - v) - stomp * U * .07; }
      { const up = out(seg(t, 250, 620)), down = io(seg(t, 1400, 1710)), v = up * (1 - down); spine.visible = v > .015; spine.position.set(0, U * 2.05, -U * 1.3 * (1 - v) - stomp * U * .06); }
      for (const tk of tusks) { const up = out(seg(t, 690, 960)), down = io(seg(t, 1400, 1680)), v = up * (1 - down); tk.g.visible = v > .015; tk.g.position.z = -U * 2.2 * (1 - v) + bump(t, ROAR, ROAR + 250) * U * .08; }
      for (const f of ferns) { const up = out(seg(t, 90 + f.delay, 480 + f.delay)), down = io(seg(t, 1430, 1720)), v = up * (1 - down); f.g.visible = v > .015; f.g.scale.setScalar(v); for (const [j, m] of f.leaves.entries()) m.rotation.x = .85 * (1 - up) + Math.sin(time * 9 + j) * .06 + roar * .35 + stomp * .12; }
      for (const s of steps) { const on = out(seg(t, s.at - 40, s.at + 40)); s.u.k.value = on * (1 - io(seg(t, 1500, 1740))); s.u.glow.value = .45 + bump(t, s.at, s.at + 380) * 1.1 + slam * .6; s.m.visible = s.u.k.value > .01; }
      for (let i = 0; i < NL; i++) {                                              // 舞う葉：足音で跳ね、咆哮で外へ吹き飛ぶ
        const born = 250 + H(i + 20) * 600, q = seg(t, born, born + 750 + H(i + 21) * 300), a = H(i + 22) * 6.283 + q * 1.5, r = U * (.9 + H(i + 23) * 1.2 + out(seg(t, ROAR, ROAR + 450)) * 1.2);
        dummy.position.set(Math.cos(a) * r, Math.sin(a) * r * .85 + U * .2, U * (.1 + out(q) * (.6 + H(i + 24) * 2) - inn(q) * 1.1));
        dummy.rotation.set(time * (3 + H(i) * 5) + i, time * 2 + i * 2, a); dummy.scale.setScalar(q > 0 && q < 1 ? Math.min(1, q * 7, (1 - q) * 5) * fade : 0); dummy.updateMatrix(); leaves.setMatrixAt(i, dummy.matrix);
      }
      leaves.instanceMatrix.needsUpdate = true;
      for (let i = 0; i < NR; i++) {                                              // 土の塊：足跡から跳ね上がる
        const s = steps[i % 3], born = s.at + H(i + 30) * 70, q = seg(t, born, born + 420 + H(i + 31) * 280), a = H(i + 32) * 6.283, r = U * (.2 + out(q) * (.5 + H(i + 33) * .7));
        dummy.position.set(s.x + Math.cos(a) * r, s.y + Math.sin(a) * r, U * (q * (2 + H(i + 34) * 2.6) - q * q * (2.2 + H(i + 34) * 2.6)));
        dummy.rotation.set(q * 7 + i, q * 5 + i * 2, i); dummy.scale.setScalar(q > 0 && q < 1 ? U * (.045 + H(i + 35) ** 2 * .14) * fade : 0); dummy.updateMatrix(); clods.setMatrixAt(i, dummy.matrix);
      }
      clods.instanceMatrix.needsUpdate = true;
      for (let n = 0; n < dust.n; n++) {
        if (n % 3) {                                                             // 足跡と咆哮で広がる土煙
          const wave = n % 4, s = steps[wave % 3], born = (wave === 3 ? ROAR : s.at) + H(n + 510) * 80, q = seg(t, born, born + 480 + H(n + 511) * 260); if (q <= 0 || q >= 1) { dust.off(n); continue; }
          const a = H(n + 512) * 6.283, cx = wave === 3 ? 0 : s.x, cy = wave === 3 ? 0 : s.y, r = U * (.25 + out(q) * (wave === 3 ? 1.7 + H(n + 513) : .7 + H(n + 513) * .6));
          dust.put(n, cx + Math.cos(a) * r, cy + Math.sin(a) * r, .08 + out(q) * U * H(n + 514) * .65, U * (.55 + q * .9), Math.min(1, (1 - q) * 1.15) * .8 * fade, q * .8, [.1, .06, .03], [.6, .42, .24], a);
        } else {                                                                 // 降ってくる噴煙の灰
          const born = 60 + H(n + 500) * 1000, q = seg(t, born, born + 700 + H(n + 501) * 400); if (q <= 0 || q >= 1) { dust.off(n); continue; }
          dust.put(n, (H(n + 502) - .5) * U * 4.6, U * (1.7 - q * 1.4 - H(n + 503) * .5), U * (2.2 - q * 1.2) * (.5 + H(n + 504) * .5), U * (.8 + H(n + 505)), Math.sin(q * Math.PI) * .55 * k, q * .6, [.012, .008, .006], [.2, .1, .06], (H(n + 506) - .5));
        }
      }
      lamp.intensity = U * U * (7 * k + 10 * roar + 6 * stomp);
      flash.intensity = U * U * (10 * roar + 22 * slam);
    },
    motes(t, motes) {
      const k = seg(t, 120, 400) * (1 - seg(t, 1500, 1760));
      for (let n = 0; n < (LIGHT ? 70 : 130); n++) {                             // 降る火の粉と、割れ目から噴く火
        const born = 100 + H(n + 60) * 1100, q = seg(t, born, born + 520 + H(n + 61) * 360); if (q <= 0 || q >= 1) continue;
        const a = H(n + 62) * 6.283, rr = U * (.4 + H(n + 63) * 1.8), fall = n % 2;
        motes.put(Math.cos(a) * rr, Math.sin(a) * rr, fall ? (1 - q) * U * (1 + H(n + 64) * 2.2) : out(q) * U * (.2 + H(n + 64) * 1.4), U * (.012 + H(n + 65) ** 2 * .055), n % 5 ? [2.9, .85, .1] : [3.2, 2.1, .7], Math.sin(q * Math.PI) * k);
      }
    },
  };
}

/* ---------- 闇・機械族：黒鉄の配線が這う暗い実験室・開く培養ポッド・赤い走査線と過負荷の電撃（暗闇から赤い閃光） ----------
   6素材：メイン背景＝せり上がる黒鉄の床と実験室の奥の壁／背景エフェクト＝薬液の蒸気／メインオブジェクト＝召喚した札
          ／その横＝開く培養ポッドと太いケーブル／サブ＝赤い走査の枠・緑の液の飛沫・飛ぶ金具／メインエフェクト＝赤い電撃が配線を走り、過負荷の閃光・揺れ */
function labWall(parent, U) {
  const u = { k: { value: 0 }, time: { value: 0 }, burst: { value: 0 } };
  const m = plane(U * 8, U * 3.4, u, UVV, `varying vec2 v; uniform float k, time, burst; ${NOISE}
    void main(){ vec2 g = vec2(v.x * 14., v.y * 7.); vec2 f = fract(g), id = floor(g);
      vec3 col = vec3(.022, .024, .034) * (.7 + h2(id) * .7); col *= smoothstep(0., .07, f.x) * smoothstep(0., .07, f.y) * .7 + .3;
      float tx = fract(v.x * 7. + .5) - .5, tank = 1. - smoothstep(.17, .2, abs(tx)); float inY = smoothstep(.08, .1, v.y) * (1. - smoothstep(.46, .48, v.y));
      float bub = smoothstep(.72, .9, n2(vec2(v.x * 90., v.y * 34. - time * 5.)));
      col = mix(col, vec3(.02, .26, .11) * (1.2 - abs(tx) * 3.) + vec3(.2, .8, .35) * bub * .5 + vec3(.1, .45, .2) * exp(-abs(abs(tx) - .15) * 60.), tank * inY * .9);
      col += vec3(1.3, .06, .03) * step(.9, h2(id * 1.7)) * (1. - smoothstep(.08, .2, length(f - .5))) * step(.35, sin(time * 9. + h2(id) * 30.)) * (1. - tank * inY);
      col += vec3(.9, .03, .02) * exp(-abs(v.y - .5 - sin(v.x * 9.) * .012) * 120.) * (.4 + burst);
      col += vec3(.5, .02, .01) * burst * (.4 + n2(v * 30. + time * 20.) * .5);
      float al = k * (1. - smoothstep(.55, .95, v.y)) * (1. - smoothstep(.62, 1., abs(v.x - .5) * 2.)); if (al < .01) discard;
      gl_FragColor = vec4(min(col, vec3(1.3)), al); }`, { side: THREE.DoubleSide });
  m.geometry.translate(0, U * 1.7, 0).rotateX(Math.PI / 2); m.renderOrder = -2.5; parent.add(m);
  return { m, u };
}
/* 太いケーブル：外から札の足元へ這う。節の金具つき。走る赤い光は別の細い管 */
function cable(parent, U, pts, rubber, metal, seed) {
  const curve = new THREE.CatmullRomCurve3(pts.map(([x, y, z]) => new THREE.Vector3(x * U, y * U, z * U)));
  const g = new THREE.Group(), body = new THREE.Mesh(new THREE.TubeGeometry(curve, 48, U * .085, 10), rubber);
  g.add(body);
  for (let i = 1; i < 6; i++) { const p = curve.getPointAt(i / 6), t = curve.getTangentAt(i / 6), r = new THREE.Mesh(new THREE.TorusGeometry(U * .1, U * .028, 8, 18), metal); r.position.copy(p); r.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), t); g.add(r); }
  const u = { k: { value: 0 }, head: { value: 0 }, time: { value: 0 }, seed: { value: seed } };
  const line = new THREE.Mesh(new THREE.TubeGeometry(curve, 64, U * .096, 10), new THREE.ShaderMaterial({ uniforms: u, ...ADD, vertexShader: UVV,
    fragmentShader: `varying vec2 v; uniform float k, head, time, seed; ${NOISE}
      void main(){ if (v.x > head) discard; float run = pow(fract(v.x * 2.5 - time * 3.2 + seed), 6.), n = n2(vec2(v.x * 60. - time * 30., seed * 9. + v.y * 7.));
        float al = (run * 1.2 + smoothstep(.72, .92, n) + exp(-(head - v.x) * 14.)) * k; if (al < .03) discard; gl_FragColor = vec4(1.5, .1 + run * .35, .04, min(1., al)); }` }));
  line.renderOrder = 2; g.add(line); parent.add(g);
  return { g, u };
}
/* 培養ポッド：金属の台と蓋、緑の液が入った筒。蓋が開いて液が噴く */
function pod(parent, U, metal, dark) {
  const g = new THREE.Group(), cyl = (r0, r1, h, mat, z, open) => { const m = new THREE.Mesh(new THREE.CylinderGeometry(U * r0, U * r1, U * h, 22, 1, !!open).rotateX(Math.PI / 2), mat); m.position.z = U * z; return m; };
  const glass = new THREE.MeshStandardMaterial({ color: 0x8fffc0, metalness: .2, roughness: .05, transparent: true, opacity: .3, emissive: 0x0a3a1e, envMapIntensity: 2.4, side: THREE.DoubleSide, depthWrite: false });
  const liquid = new THREE.MeshStandardMaterial({ color: 0x25c86a, roughness: .35, metalness: .1, transparent: true, opacity: .75, emissive: 0x0d6a30, depthWrite: false });
  const fill = cyl(.25, .25, .95, liquid, .72), lid = new THREE.Group();
  lid.add(cyl(.3, .34, .16, metal, 1.38), cyl(.16, .2, .14, dark, 1.52), cyl(.05, .05, .26, metal, 1.7));
  g.add(cyl(.34, .42, .24, metal, .12), cyl(.38, .38, .07, dark, .27), cyl(.29, .29, 1.02, glass, .8, true), fill, lid);
  parent.add(g); return { g, lid, fill };
}
/* 走査の枠：札を囲む赤い四角の線が、下から上へなめる */
function scanFrame(parent, U) {
  const u = { k: { value: 0 } };
  const m = plane(U * 2.6, U * 2.9, u, UVV, `varying vec2 v; uniform float k;
    void main(){ vec2 p = abs(v - .5) * 2.; float e = max(p.x, p.y), line = exp(-abs(e - .93) * 55.), corner = step(.62, min(p.x, p.y)) * exp(-abs(e - .93) * 22.);
      float fill = step(e, .93) * (.05 + .1 * step(.82, fract(v.y * 26.)));
      float al = (line + corner + fill) * k; if (al < .01) discard; gl_FragColor = vec4(1.5, .08, .04, min(1., al)); }`, { blending: THREE.AdditiveBlending });
  m.renderOrder = 4.6; parent.add(m); return { m, u };
}

function darkMachine({ here, U, R, SLAM, deg }) {
  mask(here, U * 9);
  const wall = labWall(here, U); wall.m.position.set(0, U * 2.5, 0);
  const ground = crackGround(here, R * 1.05, { dark: [.008, .008, .014], glow: [.8, .03, .02], hot: [1.4, .4, .2], strength: .84 });
  const plateTex = steelTex(false);
  const iron = new THREE.MeshStandardMaterial({ map: plateTex, color: 0x6a6c78, metalness: .85, roughness: .38, emissive: 0x040306, envMapIntensity: 1.2 });
  const metal = new THREE.MeshStandardMaterial({ map: plateTex, color: 0xc6cad8, metalness: .95, roughness: .24, emissive: 0x0a090c, envMapIntensity: 2 });
  const rubber = new THREE.MeshStandardMaterial({ color: 0x17161e, metalness: .45, roughness: .34, envMapIntensity: 1.5 });
  /* 床の鉄板：中心のまわりに段差つきで組み上がる */
  const plates = [];
  for (let ix = -3; ix <= 3; ix++) for (let iy = -3; iy <= 3; iy++) {
    const d = Math.hypot(ix, iy * 1.1); if (d < 1.3 || d > 3.35) continue;
    const m = new THREE.Mesh(new THREE.BoxGeometry(U * .58, U * .58, U * .16), iron); m.position.set(ix * U * .61, iy * U * .61, 0); here.add(m);
    plates.push({ m, top: U * (iy < -1 ? -.07 : -.04 + H(ix * 7 + iy * 13 + 50) * .08), delay: d * 55 + H(ix * 3 + iy + 90) * 70 });
  }
  const cables = [[[-2.9, 1.5, .5], [-1.9, 1.35, .14], [-1.35, .45, .12], [-.6, .25, .08], [-.15, 0, .05]], [[2.9, 1.3, .6], [2.0, 1.5, .14], [1.3, .55, .12], [.7, .1, .08], [.15, 0, .05]], [[-2.8, -1.5, .2], [-1.8, -.75, .12], [-1.2, -1.1, .1], [-.45, -.45, .07], [-.1, -.1, .05]], [[2.8, -1.4, .2], [1.85, -.7, .12], [1.1, -1.15, .1], [.5, -.4, .07], [.1, -.1, .05]], [[-.5, 3.0, 1.4], [-.2, 2.1, .2], [.35, 1.4, .1], [0, .6, .07], [0, .15, .05]]].map((p, i) => cable(here, U, p, rubber, metal, i * .37));
  const pods = [[-1.55, .75, 1.05], [1.55, .75, 1.05], [-.85, 1.75, 1.25], [.85, 1.75, 1.25]].map(([x, y, s], i) => { const p = pod(here, U, metal, rubber); p.g.position.set(x * U, y * U, 0); return { ...p, x: x * U, y: y * U, s, i }; });
  const scans = [scanFrame(here, U), scanFrame(here, U)];
  const bolts = [[pods[0], pods[2]], [pods[2], pods[3]], [pods[3], pods[1]]].map(([a, b], i) => arc(here, U, new THREE.Vector3(a.x, a.y, U * 1.75 * a.s), new THREE.Vector3(b.x, b.y, U * 1.75 * b.s), 11 + i * 31, [3.6, .35, .2]));
  const strikes = pods.map((p, i) => arc(here, U, new THREE.Vector3(p.x, p.y, U * 1.75 * p.s), new THREE.Vector3(0, 0, U * .12), 71 + i * 23, [3.6, .5, .25]));
  const NR = LIGHT ? 26 : 46, nuts = new THREE.InstancedMesh(new THREE.CylinderGeometry(1, 1, .7, 6), metal, NR), dummy = new THREE.Object3D();
  nuts.frustumCulled = false; here.add(nuts);
  const vapor = puffs(here, LIGHT ? 46 : 82, deg);
  const red = new THREE.PointLight(0xff1c0c, 0, U * 8, 1.4); red.position.set(0, U * .2, U * 1.1); here.add(red);
  const green = new THREE.PointLight(0x30ff80, 0, U * 7, 1.5); green.position.set(0, U * 1.4, U * .8); here.add(green);
  const OPEN = 640, ZAP = 960;

  return {
    rim: [2.2, .25, .18],
    dust: [[.14, .02, .02], [3.2, .6, .25]],
    lights: [0x5a5c74, 0xd8dcf0],
    quakes: [[190, 5, 220], [OPEN, 6, 240], [ZAP, 7, 300]],
    paint(t, time) {
      const k = io(seg(t, 0, 240)) * (1 - io(seg(t, 1500, 1790))), fade = 1 - io(seg(t, 1580, 1760));
      const zap = seg(t, ZAP, ZAP + 60) * (1 - seg(t, SLAM + 200, SLAM + 340)), over = bump(t, SLAM - 30, SLAM + 260);
      wall.u.k.value = k; wall.u.time.value = time; wall.u.burst.value = Math.max(over, zap * .45); wall.m.visible = k > .004;
      ground.u.k.value = k; ground.u.cr.value = out(seg(t, ZAP, ZAP + 320)) * (1 - io(seg(t, 1500, 1760))); ground.u.time.value = time; ground.u.burst.value = over; ground.m.visible = k > .004;
      for (const p of plates) { const up = out(seg(t, p.delay, p.delay + 260)), down = io(seg(t, 1430, 1720)), v = up * (1 - down); p.m.visible = v > .02; p.m.position.z = lerp(-U * .5, p.top, v) - over * U * .05; p.m.rotation.x = (1 - up) * 1.4; }
      for (const [i, c] of cables.entries()) {
        const up = out(seg(t, 120 + i * 60, 520 + i * 60)), down = io(seg(t, 1440, 1720)), v = up * (1 - down);
        c.g.visible = v > .02; c.g.position.z = -U * .9 * (1 - v);
        c.u.head.value = out(seg(t, 430 + i * 45, 940 + i * 30)); c.u.k.value = (.75 + over * .9) * (1 - io(seg(t, 1440, 1700))); c.u.time.value = time;
      }
      for (const p of pods) {
        const up = out(seg(t, 220 + p.i * 60, 560 + p.i * 60)), down = io(seg(t, 1400, 1720)), v = up * (1 - down), open = out(seg(t, OPEN + p.i * 35, OPEN + 220 + p.i * 35));
        p.g.visible = v > .015; p.g.scale.setScalar(p.s); p.g.position.z = -U * 2.3 * (1 - v);
        p.lid.position.z = open * U * .55; p.lid.rotation.x = -open * .25; p.lid.rotation.y = (p.i % 2 ? 1 : -1) * open * .3;
        p.fill.scale.z = 1 - open * .7; p.fill.position.z = U * (.72 - open * .33);
      }
      for (const [i, s] of scans.entries()) {
        const p = seg(t, 470 + i * 300, 830 + i * 300); s.u.k.value = p > 0 && p < 1 ? Math.min(1, Math.sin(p * Math.PI) * 1.6) : 0; s.m.visible = s.u.k.value > .01;
        s.m.position.set(0, 0, U * (.1 + p * 2.3)); s.m.scale.setScalar(1.05 - p * .25);
      }
      bolts.forEach((a, i) => a.set(Math.max(bump(t, OPEN + 60, OPEN + 380), zap) * (Math.sin(t / 23 + i * 2.1) > -.45 ? 1 : .25), t));
      strikes.forEach((a, i) => a.set(zap * (Math.sin(t / 19 + i * 1.7) > -.5 ? 1 : .2), t));
      for (let i = 0; i < NR; i++) {
        const born = (i % 2 ? SLAM : OPEN) + H(i + 30) * 110, q = seg(t, born, born + 480 + H(i + 31) * 320), a = H(i + 32) * 6.283, r = U * (.7 + H(i + 33) * .7 + out(q) * .9);
        dummy.position.set(Math.cos(a) * r, Math.sin(a) * r, U * (.1 + q * (2.2 + H(i + 34) * 3) - q * q * (2.4 + H(i + 34) * 3)));
        dummy.rotation.set(q * 11 + i, q * 8 + i * 2, i); dummy.scale.setScalar(q > 0 && q < 1 ? U * (.025 + H(i + 35) ** 2 * .07) * fade : 0); dummy.updateMatrix(); nuts.setMatrixAt(i, dummy.matrix);
      }
      nuts.instanceMatrix.needsUpdate = true;
      for (let n = 0; n < vapor.n; n++) {
        if (n % 3) {                                                             // ポッドから噴き出す薬液の蒸気
          const p = pods[n % 4], born = OPEN + p.i * 35 + H(n + 510) * 420, q = seg(t, born, born + 460 + H(n + 511) * 260); if (q <= 0 || q >= 1) { vapor.off(n); continue; }
          const a = H(n + 512) * 6.283, r = U * (.1 + out(q) * (.35 + H(n + 513) * .5));
          vapor.put(n, p.x + Math.cos(a) * r, p.y + Math.sin(a) * r * .7, U * (1.4 * p.s - q * .9 + out(q) * H(n + 514) * .6), U * (.35 + q * .7), Math.sin(q * Math.PI) * .75 * fade, q * .7, [.01, .09, .04], [.22, .75, .42], a);
        } else {                                                                 // 過負荷で床を走る赤黒い煙
          const born = SLAM + H(n + 500) * 90, q = seg(t, born, born + 480 + H(n + 501) * 260); if (q <= 0 || q >= 1) { vapor.off(n); continue; }
          const a = H(n + 502) * 6.283, r = U * (.6 + out(q) * (1.1 + H(n + 503) * 1.2));
          vapor.put(n, Math.cos(a) * r, Math.sin(a) * r, .08 + out(q) * U * H(n + 504) * .5, U * (.55 + q * .9), Math.min(1, (1 - q) * 1.15) * .8 * fade, q * .8, [.06, .004, .004], [.45, .1, .08], a);
        }
      }
      red.intensity = U * U * (4 * k + 16 * over + 7 * zap * (.6 + .4 * Math.sin(t / 17)));
      green.intensity = U * U * 6 * k;
    },
    motes(t, motes) {
      for (const p of pods) { const q = seg(t, OPEN + p.i * 35, OPEN + 420 + p.i * 35); if (q <= 0 || q >= 1) continue;       // 緑の液の飛沫
        for (let n = 0; n < (LIGHT ? 14 : 26); n++) { const a = H(n + p.i * 53) * 6.283, v = U * (.2 + H(n + p.i * 53 + 1) * .9);
          motes.put(p.x + Math.cos(a) * v * q, p.y + Math.sin(a) * v * q * .7, U * (1.45 * p.s + q * (1 + H(n + p.i) * 1.3) - q * q * 3.2), U * .04, [.4, 2.8, 1.1], 1 - q); } }
      const k = seg(t, ZAP, ZAP + 80) * (1 - seg(t, 1500, 1760));
      for (let n = 0; n < (LIGHT ? 60 : 110); n++) {                             // 電撃の火花
        const born = ZAP + H(n + 60) * 420, q = seg(t, born, born + 260 + H(n + 61) * 260); if (q <= 0 || q >= 1) continue;
        const a = H(n + 62) * 6.283, rr = U * (.2 + H(n + 63) * 1.6 + q * .5);
        motes.put(Math.cos(a) * rr, Math.sin(a) * rr, U * (.08 + q * (.4 + H(n + 64) * 1.6) - q * q * 1.4), U * (.012 + H(n + 65) ** 2 * .05), n % 4 ? [3.2, .4, .15] : [3.4, 2.2, 1.4], (1 - q) * k);
      }
    },
  };
}

/* ---------- 光・戦士族：組み上がる白大理石の王宮・ステンドグラスの光・掲げる盾と剣と紋章旗・舞うトランプのマーク・床に刻まれる十字の光と金の光柱 ----------
   6素材：メイン背景＝大理石の床・列柱とアーチ・ステンドグラスの王宮／背景エフェクト＝窓から差す色の光と白金の霞／メインオブジェクト＝召喚した札
          ／その横＝掲げる盾・交差する剣・紋章旗／サブ＝舞うトランプのマーク／メインエフェクト＝盤の暗転 → 十字の光が床に刻まれ、光の壁と金の光柱・床の波打ちと揺れ */
/* 大理石の肌：淡い雲と、枝分かれする筋 */
const marbleTex = (base, cloud, vein) => canvasTex(256, 256, (x, w, h) => {
  x.fillStyle = base; x.fillRect(0, 0, w, h);
  for (let i = 0; i < 90; i++) { const r = x.createRadialGradient(0, 0, 0, 0, 0, 1); r.addColorStop(0, cloud); r.addColorStop(1, 'rgba(0,0,0,0)'); x.save(); x.translate(H(i + 1) * w, H(i + 2) * h); x.rotate(H(i + 5) * 3); x.scale(14 + H(i + 3) * 50, 6 + H(i + 4) * 20); x.fillStyle = r; x.beginPath(); x.arc(0, 0, 1, 0, 6.3); x.fill(); x.restore(); }
  x.strokeStyle = vein; for (let i = 0; i < 11; i++) { let px = H(i + 30) * w, py = -10, a = 1.1 + H(i + 31) * .9; x.lineWidth = .6 + H(i + 32) ** 3 * 3; x.beginPath(); x.moveTo(px, py); for (let j = 0; j < 18; j++) { a += (H(i * 19 + j) - .5) * 1.1; px += Math.cos(a) * 18; py += Math.abs(Math.sin(a)) * 18; x.lineTo(px, py); } x.stroke(); }
});
/* 大理石の床：金の台座に載った市松の石。中心から外へ組み上がり、叩きつけで波打つ */
function mosaic(parent, U, pale, dusk, gold) {
  const cells = [];
  for (let i = -4; i <= 4; i++) for (let j = -4; j <= 4; j++) { const x = i * .56, y = j * .56, r = Math.hypot(x, y); if (r < 2.3) cells.push({ x: x * U, y: y * U, r, odd: (i + j + 21) % 2, delay: r * 130 + H(i * 9 + j) * 60, tip: H(i * 7 + j * 3) - .5 }); }
  const make = (w, d, mat, n) => { const m = new THREE.InstancedMesh(new THREE.BoxGeometry(U * w, U * w, U * d).translate(0, 0, -U * d / 2), mat, n); m.frustumCulled = false; parent.add(m); return m; };
  const base = make(.556, .07, gold, cells.length), tops = [pale, dusk].map((mat, o) => make(.51, .1, mat, cells.filter(c => c.odd === o).length)), dummy = new THREE.Object3D();
  return (t, SLAM) => {
    const at = [0, 0];
    cells.forEach((c, i) => {
      const up = out(seg(t, 30 + c.delay, 270 + c.delay)), down = io(seg(t, 1430 + (2.3 - c.r) * 70, 1700 + (2.3 - c.r) * 40)), v = up * (1 - down);
      const wave = bump(t, SLAM + c.r * 105, SLAM + 230 + c.r * 105) * clamp((c.r - .8) / .5);   // 札の下と周りは動かさない（札を覆わない）
      dummy.position.set(c.x, c.y, -U * .55 * (1 - v) + wave * U * .2 * (1 - c.r / 3.4));
      dummy.rotation.set(c.tip * (1 - up) * 1.6 + wave * c.y / U * .12, -c.tip * (1 - up) * 1.6 - wave * c.x / U * .12, 0);
      dummy.scale.setScalar(v > .02 ? 1 : 0); dummy.updateMatrix(); base.setMatrixAt(i, dummy.matrix);
      dummy.position.z += U * .006; dummy.updateMatrix(); tops[c.odd].setMatrixAt(at[c.odd]++, dummy.matrix);
    });
    base.instanceMatrix.needsUpdate = true; for (const m of tops) m.instanceMatrix.needsUpdate = true;
  };
}
/* 白い円柱：台座・縦溝のある柱身・金の柱頭 */
function column(parent, U, h, stone, gold) {
  const g = new THREE.Group(), box = (w, d, z, mat) => { const m = new THREE.Mesh(new THREE.BoxGeometry(U * w, U * w, U * d), mat); m.position.z = U * z; g.add(m); };
  const shaft = new THREE.CylinderGeometry(U * .135, U * .16, U * h, 40, 1).rotateX(Math.PI / 2).translate(0, 0, U * h / 2), p = shaft.attributes.position;
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), a = Math.atan2(y, x), f = 1 - .09 * Math.abs(Math.sin(a * 10)); p.setXY(i, x * f, y * f); }   // 縦溝
  shaft.computeVertexNormals(); g.add(new THREE.Mesh(shaft, stone));
  box(.44, .1, .05, stone); box(.36, .08, .13, gold); box(.34, .08, h - .02, gold); box(.46, .11, h + .08, stone);
  for (const z of [.2, h - .12]) { const t = new THREE.Mesh(new THREE.TorusGeometry(U * .155, U * .028, 8, 32), gold); t.position.z = U * z; g.add(t); }
  parent.add(g); return g;
}
/* ステンドグラス：尖りアーチの窓。色硝子と鉛の枠、上に薔薇の丸窓 */
const glassTex = seed => canvasTex(384, 640, (x, w, h) => {
  const arch = k => { x.beginPath(); x.moveTo(k, h - k); x.lineTo(k, h * .34); x.quadraticCurveTo(k, h * .09, w / 2, k); x.quadraticCurveTo(w - k, h * .09, w - k, h * .34); x.lineTo(w - k, h - k); x.closePath(); };
  const COL = [['#ff4d63', '#8f0f2e'], ['#4f8cff', '#132a86'], ['#3fd69a', '#0b5c48'], ['#ffc54a', '#a4560c'], ['#b37bff', '#3f1c86'], ['#e8f2ff', '#8fb0e0']];
  const pane = (pts, i) => { const cx = pts.reduce((a, p) => a + p[0], 0) / pts.length, cy = pts.reduce((a, p) => a + p[1], 0) / pts.length, c = COL[i % COL.length]; const g = x.createRadialGradient(cx - 8, cy - 10, 2, cx, cy, 52); g.addColorStop(0, c[0]); g.addColorStop(1, c[1]); x.fillStyle = g; x.strokeStyle = '#17101c'; x.lineWidth = 7; x.beginPath(); pts.forEach((p, j) => j ? x.lineTo(...p) : x.moveTo(...p)); x.closePath(); x.fill(); x.stroke(); };
  x.save(); arch(0); x.clip(); x.fillStyle = '#17101c'; x.fillRect(0, 0, w, h);
  const NX = 6, NY = 11, P = (i, j) => [i * w / NX + (i % NX ? (H(seed + i * 13 + j) - .5) * 30 : 0), j * h / NY + (j % NY ? (H(seed + i + j * 17) - .5) * 30 : 0)];
  for (let i = 0; i < NX; i++) for (let j = 0; j < NY; j++) { const q = [P(i, j), P(i + 1, j), P(i + 1, j + 1), P(i, j + 1)], mid = Math.abs(i - 2.5) < 1 && j > 4, k = mid ? (j % 3 ? 5 : 3) : Math.floor(H(seed + i * 5 + j * 11) * 5); if (H(seed + i * 3 + j) > .5) { pane([q[0], q[1], q[2]], k); pane([q[0], q[2], q[3]], k + (mid ? 0 : 1)); } else pane(q, k); }
  const R = w * .3, cy = h * .26; x.fillStyle = '#17101c'; x.beginPath(); x.arc(w / 2, cy, R + 12, 0, 6.3); x.fill();
  for (let i = 0; i < 12; i++) { const a = i / 12 * 6.283, b = a + 6.283 / 12, m = (a + b) / 2, at = (r, t) => [w / 2 + Math.cos(t) * r, cy + Math.sin(t) * r]; pane([at(R * .34, a), at(R * .72, a), at(R * .9, m), at(R * .72, b), at(R * .34, b)], i % 2 ? 0 : 1); pane([at(R * .72, a), at(R, a), at(R, m), at(R * .9, m)], 3); pane([at(R * .9, m), at(R, m), at(R, b), at(R * .72, b)], 3); }
  pane(Array.from({ length: 12 }, (_, i) => [w / 2 + Math.cos(i / 12 * 6.283) * R * .34, cy + Math.sin(i / 12 * 6.283) * R * .34]), 5);
  x.restore(); x.strokeStyle = '#d8ad54'; x.lineWidth = 14; arch(7); x.stroke(); x.strokeStyle = '#5a3d12'; x.lineWidth = 3; arch(15); x.stroke();
});
/* 窓から差す光の帯：窓の高さから床へ斜めに降りる */
function shaftLight(parent, from, to, w0, w1, col, seed) {
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute([from.x - w0 / 2, from.y, from.z, from.x + w0 / 2, from.y, from.z, to.x - w1 / 2, to.y, to.z, to.x + w1 / 2, to.y, to.z], 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 1, 0, 0, 1, 1, 1], 2)); geo.setIndex([0, 1, 2, 1, 3, 2]);
  const u = { k: { value: 0 }, time: { value: 0 }, seed: { value: seed }, col: { value: new THREE.Vector3(...col) } };
  const m = new THREE.Mesh(geo, new THREE.ShaderMaterial({ uniforms: u, ...ADD, vertexShader: UVV,
    fragmentShader: `varying vec2 v; uniform float k, time, seed; uniform vec3 col; ${NOISE}
      void main(){ float n = fb(vec2(v.x * 7. + seed, v.y * .8 - time * .5)), al = smoothstep(.0, .3, .5 - abs(v.x - .5)) * smoothstep(0., .12, v.y) * (1. - smoothstep(.6, 1., v.y)) * (.25 + smoothstep(.35, .8, n)) * k; if (al < .008) discard;
        gl_FragColor = vec4(col, al); }` }));
  m.renderOrder = 1; m.frustumCulled = false; parent.add(m);
  return { m, u };
}
/* 白銀の大盾：とがった五角の面・金の縁・十字の紋と紅い宝石 */
function heater(parent, U, face, gold, gem) {
  const g = new THREE.Group(), outline = k => { const s = new THREE.Shape(); s.moveTo(-.46 * k * U, .56 * k * U); s.quadraticCurveTo(0, .44 * k * U, .46 * k * U, .56 * k * U); s.bezierCurveTo(.5 * k * U, -.08 * k * U, .3 * k * U, -.44 * k * U, 0, -.7 * k * U); s.bezierCurveTo(-.3 * k * U, -.44 * k * U, -.5 * k * U, -.08 * k * U, -.46 * k * U, .56 * k * U); return s; };
  const slab = (k, d, z, mat) => { const m = new THREE.Mesh(new THREE.ExtrudeGeometry(outline(k), { depth: U * d, bevelEnabled: true, bevelThickness: U * .035, bevelSize: U * .03, bevelSegments: 2, curveSegments: 18 }), mat); m.position.z = U * z; g.add(m); };
  slab(1.12, .03, -.04, gold); slab(.96, .05, 0, face);
  const bar = (w, h, y) => { const m = new THREE.Mesh(new THREE.BoxGeometry(U * w, U * h, U * .05), gold); m.position.set(0, U * y, U * .09); g.add(m); };
  bar(.11, 1.0, -.04); bar(.66, .11, .16);
  const stone = new THREE.Mesh(new THREE.OctahedronGeometry(U * .12), gem); stone.position.set(0, U * .16, U * .15); stone.scale.z = .6; g.add(stone);
  for (const [sx, sy] of [[-.34, .42], [.34, .42], [-.27, -.18], [.27, -.18]]) { const s = new THREE.Mesh(new THREE.SphereGeometry(U * .035, 10, 8), gold); s.position.set(sx * U, sy * U, U * .1); g.add(s); }
  parent.add(g); return g;
}
/* 紋章旗の布：白地に青の帯と金の紋。波打つ */
const crestTex = () => canvasTex(256, 448, (x, w, h) => {
  x.fillStyle = '#f4efe2'; x.fillRect(0, 0, w, h); x.fillStyle = '#1d3b8c'; x.fillRect(w * .16, 0, w * .68, h);
  x.strokeStyle = '#d9ac4a'; x.lineWidth = 9; x.strokeRect(6, 6, w - 12, h - 12); x.beginPath(); x.moveTo(w * .16, 0); x.lineTo(w * .16, h); x.moveTo(w * .84, 0); x.lineTo(w * .84, h); x.stroke();
  x.fillStyle = '#e8bd55'; x.save(); x.translate(w / 2, h * .42);
  x.fillRect(-9, -96, 18, 172); x.fillRect(-52, 36, 104, 15); x.beginPath(); x.moveTo(-9, -96); x.lineTo(0, -126); x.lineTo(9, -96); x.fill(); x.beginPath(); x.arc(0, 84, 13, 0, 6.3); x.fill();
  for (const s of [-1, 1]) for (let i = 0; i < 4; i++) { x.beginPath(); x.moveTo(s * 14, -30 + i * 14); x.quadraticCurveTo(s * (58 - i * 7), -92 + i * 26, s * (76 - i * 11), -62 + i * 30); x.quadraticCurveTo(s * (50 - i * 7), -48 + i * 22, s * 14, -12 + i * 14); x.fill(); }
  x.restore();
  for (let i = 0; i < 900; i++) { x.fillStyle = H(i) > .5 ? 'rgba(255,255,255,.08)' : 'rgba(0,0,20,.1)'; x.fillRect(H(i + 1) * w, H(i + 2) * h, 1, 6); }
});
function crestBanner(parent, U, seed, w, h, map) {
  const u = { time: { value: 0 }, seed: { value: seed }, amp: { value: w * .12 }, lit: { value: 0 }, map: { value: map } };
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h, 16, 24).translate(0, -h / 2, 0).rotateX(Math.PI / 2), new THREE.ShaderMaterial({ uniforms: u, side: THREE.DoubleSide,
    vertexShader: `varying vec2 v; varying float fold; uniform float time, seed, amp;
      void main(){ v = uv; vec3 q = position; float free = 1. - uv.y; float ph = uv.x * 5. + free * 4. - time * 8. + seed;
        q.y += sin(ph) * amp * (.2 + free) + sin(ph * 2. + 1.) * amp * .3 * free; q.x += sin(free * 3. - time * 5. + seed) * amp * free * .6;
        fold = cos(ph) * (.3 + free * .7); gl_Position = projectionMatrix * modelViewMatrix * vec4(q, 1.); }`,
    fragmentShader: `varying vec2 v; varying float fold; uniform float lit; uniform sampler2D map;
      void main(){ if (v.y < .13 * (1. - abs(v.x - .5) * 2.)) discard;                          // 裾は燕の尾
        vec3 col = texture2D(map, v).rgb * (.8 + fold * .42) + vec3(1., .8, .4) * lit * max(fold, 0.) * .25;
        gl_FragColor = vec4(col, 1.);
        #include <colorspace_fragment>
      }` }));
  m.frustumCulled = false; parent.add(m);
  return { m, u };
}
/* トランプのマーク（厚みのある金属の飾り） */
function suitGeo(kind, U) {
  const P = () => new THREE.Shape();
  const heart = flip => { const s = P(), f = flip ? -1 : 1; s.moveTo(0, -.5 * f); s.bezierCurveTo(-.12, -.24 * f, -.56, -.06 * f, -.5, .2 * f); s.bezierCurveTo(-.45, .52 * f, -.06, .52 * f, 0, .22 * f); s.bezierCurveTo(.06, .52 * f, .45, .52 * f, .5, .2 * f); s.bezierCurveTo(.56, -.06 * f, .12, -.24 * f, 0, -.5 * f); return s; };
  const stem = () => { const s = P(); s.moveTo(-.04, -.08); s.quadraticCurveTo(-.04, -.4, -.2, -.52); s.lineTo(.2, -.52); s.quadraticCurveTo(.04, -.4, .04, -.08); return s; };
  const dot = (x, y) => { const s = P(); s.absarc(x, y, .23, 0, Math.PI * 2, false); return s; };
  const diamond = () => { const s = P(); s.moveTo(0, .56); s.quadraticCurveTo(.14, .2, .4, 0); s.quadraticCurveTo(.14, -.2, 0, -.56); s.quadraticCurveTo(-.14, -.2, -.4, 0); s.quadraticCurveTo(-.14, .2, 0, .56); return s; };
  const shapes = [() => [heart(true), stem()], () => [heart(false)], () => [diamond()], () => [dot(0, .24), dot(-.25, -.08), dot(.25, -.08), stem()]][kind]();
  return new THREE.ExtrudeGeometry(shapes, { depth: .1, bevelEnabled: true, bevelThickness: .05, bevelSize: .035, bevelSegments: 2, curveSegments: 14 }).translate(0, 0, -.05).scale(U, U, U);
}
/* 床に刻まれる十字の光：中心から四方へ走る、金の溝と細い飾り線 */
function engraveCross(parent, U) {
  const u = { k: { value: 0 }, head: { value: 0 }, time: { value: 0 } };
  const m = plane(U * 6, U * 6, u, 'varying vec2 p; uniform float time; void main(){ p = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    `varying vec2 p; uniform float k, head, time; ${NOISE}
      void main(){ vec2 q = p / ${U.toFixed(4)}; vec2 a = abs(q);
        bool alongY = a.y > a.x; float t = alongY ? a.y : a.x, d = alongY ? a.x : a.y, L = alongY ? 2.75 : 2.55; if (t > head * L) discard; float away = smoothstep(.45, .85, t);   // 札の下は光らせない
        float tip = 1. - smoothstep(L * .55, L, t), w = .1 * (1. - t / (L * 1.15));
        float core = 1. - smoothstep(w * .4, w, d), side = (1. - smoothstep(.008, .022, abs(d - w - .09))) * step(.45, t) * tip;
        float glow = exp(-max(d - w, 0.) * 7.) * tip * (.75 + .4 * n2(vec2(t * 8. - time * 9., d * 6.)));
        vec3 col = mix(vec3(1.0, .55, .08), vec3(1.25, 1.12, .7), core);
        float al = max(max(core, side * .9), glow * .62) * away * k; if (al < .01) discard; gl_FragColor = vec4(col, min(1., al)); }`);
  m.position.z = U * .03; m.renderOrder = .5; parent.add(m);
  return { m, u };
}
/* 十字の溝から立つ光の壁 */
function lightWall(parent, U, angle, h, seed) {
  const u = { k: { value: 0 }, head: { value: 0 }, time: { value: 0 }, seed: { value: seed } };
  const geo = new THREE.PlaneGeometry(U * 1.85, U * h).translate(U * (.55 + .925), U * h / 2, 0).rotateX(Math.PI / 2).rotateZ(angle);
  const m = new THREE.Mesh(geo, new THREE.ShaderMaterial({ uniforms: u, ...ADD, vertexShader: UVV,
    fragmentShader: `varying vec2 v; uniform float k, head, time, seed; ${NOISE}
      void main(){ if (v.x > head) discard; float n = fb(vec2(v.x * 13. + seed, v.y * 2. - time * 5.));
        float al = pow(1. - v.y, 1.7) * (.28 + smoothstep(.45, .85, n)) * (1. - smoothstep(.6, 1., v.x)) * smoothstep(0., .1, v.x) * k; if (al < .008) discard;
        gl_FragColor = vec4(mix(vec3(1.1, .68, .16), vec3(1.4, 1.25, .8), pow(1. - v.y, 5.)), al); }` }));
  m.renderOrder = 2; m.frustumCulled = false; parent.add(m);
  return { m, u };
}

function lightWarrior({ here, U, R, SLAM, deg }) {
  mask(here, U * 9);
  const dim = gloom(here, U * 7.5, '.025, .02, .06', .88);
  const pale = new THREE.MeshStandardMaterial({ map: marbleTex('#b9b3ab', 'rgba(255,255,255,.4)', 'rgba(95,100,125,.55)'), roughness: .28, metalness: .08, emissive: 0x141218, envMapIntensity: .7 });
  const dusk = new THREE.MeshStandardMaterial({ map: marbleTex('#5a6288', 'rgba(150,160,205,.45)', 'rgba(235,238,255,.5)'), roughness: .24, metalness: .2, emissive: 0x080a18, envMapIntensity: .9 });
  const gold = new THREE.MeshStandardMaterial({ color: 0xe0ac48, metalness: .92, roughness: .24, envMapIntensity: 1.8, emissive: 0x231400 });
  const steel = new THREE.MeshStandardMaterial({ color: 0xe4e8f4, metalness: .95, roughness: .18, envMapIntensity: 2.1, emissive: 0x141620 });
  const silver = rimLit(new THREE.MeshStandardMaterial({ color: 0xd5dcef, metalness: .7, roughness: .26, envMapIntensity: 1.6, emissive: 0x161c30 }), '.9, .7, .35');
  const gem = new THREE.MeshStandardMaterial({ color: 0xd1163a, metalness: .5, roughness: .08, emissive: 0x55000c, envMapIntensity: 2.4, flatShading: true });
  const leather = new THREE.MeshStandardMaterial({ color: 0x23306b, roughness: .55, metalness: .3 });
  const edge = rimLit(new THREE.MeshStandardMaterial({ color: 0xf2f5ff, metalness: .72, roughness: .24, envMapIntensity: 2.4, emissive: 0x3a4466 }), '1.2, 1.05, .7');
  const floorUp = mosaic(here, U, pale, dusk, gold);

  /* 王宮の奥：列柱・アーチ・ステンドグラス（下からせり上がる） */
  const hall = []; // { g, deep, delay }
  const rise = (g, deep, delay) => hall.push({ g, deep: deep * U, delay });
  for (const [x, y, h, d] of [[-1.3, 2.05, 2.15, 60], [1.3, 2.05, 2.15, 60], [-2.3, 1.35, 1.7, 130], [2.3, 1.35, 1.7, 130], [-2.45, .2, 1.05, 200], [2.45, .2, 1.05, 200]]) { const c = column(here, U, h, pale, gold); c.position.set(x * U, y * U, 0); rise(c, h + .3, d); }
  { const g = new THREE.Group(); here.add(g);                                        // 正面の大アーチ
    const arch = new THREE.Mesh(new THREE.TorusGeometry(U * 1.3, U * .11, 12, 48, Math.PI).rotateX(Math.PI / 2), pale), inner = new THREE.Mesh(new THREE.TorusGeometry(U * 1.17, U * .035, 8, 48, Math.PI).rotateX(Math.PI / 2), gold);
    arch.position.z = inner.position.z = U * 2.28; const key = new THREE.Mesh(new THREE.OctahedronGeometry(U * .17), gold); key.position.z = U * 3.6; key.scale.y = .6; g.add(arch, inner, key); g.position.y = U * 2.05; rise(g, 3.9, 60); }
  const wins = [[0, 2.22, 2.0, 3.2, 0, 3], [-1.85, 1.95, .95, 1.9, .28, 11], [1.85, 1.95, .95, 1.9, -.28, 19]].map(([x, y, w, h, turn, seed]) => {
    const mat = new THREE.MeshBasicMaterial({ map: glassTex(seed), transparent: true, alphaTest: .5, color: new THREE.Color(.82, .82, .84), side: THREE.DoubleSide });
    const m = new THREE.Mesh(new THREE.PlaneGeometry(U * w, U * h).translate(0, U * h / 2, 0).rotateX(Math.PI / 2), mat);
    m.position.set(x * U, y * U, 0); m.rotation.z = turn; here.add(m); rise(m, h + .1, 40 + Math.abs(x) * 60); return mat;
  });
  const V3 = (x, y, z) => new THREE.Vector3(x * U, y * U, z * U);
  const beams = [[V3(-.55, 2.15, 2.1), V3(-1.35, -.6, .02), .5, 1.0, [1.0, .25, .4], 2], [V3(0, 2.15, 2.5), V3(.15, -.9, .02), .55, 1.25, [1.0, .72, .25], 7], [V3(.55, 2.15, 2.1), V3(1.4, -.55, .02), .5, 1.0, [.25, .5, 1.1], 13]]
    .map(([a, b, w0, w1, col, seed]) => shaftLight(here, a, b, w0 * U, w1 * U, col, seed));

  /* 掲げる盾・交差する剣・紋章旗 */
  const shields = [-1, 1].map(s => ({ s, g: heater(here, U * 1.05, silver, gold, gem) }));
  const swords = [-1, 1].map(s => ({ s, g: sword(here, U * 2.35, edge, gold, leather) }));
  const crest = crestTex();
  const flags = [-1, 1].map(s => {
    const g = new THREE.Group(); here.add(g);
    const top = 2.35, w = .7, pole = new THREE.Mesh(new THREE.CylinderGeometry(U * .03, U * .038, U * (top + .1), 10).rotateX(Math.PI / 2).translate(0, 0, U * (top + .1) / 2 - U * .1), gold);
    const bar = new THREE.Mesh(new THREE.CylinderGeometry(U * .026, U * .026, U * (w + .14), 8).rotateZ(Math.PI / 2), gold); bar.position.z = U * top;
    const point = new THREE.Mesh(new THREE.ConeGeometry(U * .08, U * .3, 4).rotateX(Math.PI / 2), steel); point.position.z = U * (top + .22);
    const cloth = crestBanner(g, U, s * 3 + 5, U * w, U * 1.35, crest); cloth.m.position.set(0, -U * .05, U * top);
    g.add(pole, bar, point); g.position.set(s * U * 1.78, U * .95, 0); g.rotation.y = -s * .06;
    return { g, cloth, top, s };
  });

  /* 舞うトランプのマーク */
  const enamel = [[0x1d3f9e, 0x08123a], [0xc4142f, 0x3c0008], [0xd42a3c, 0x3c0008], [0x1d3f9e, 0x08123a]].map(([c, e]) => rimLit(new THREE.MeshStandardMaterial({ color: c, metalness: .72, roughness: .2, emissive: e, envMapIntensity: 2 }), '1.5, 1.05, .38'));
  const NS = LIGHT ? 6 : 9, suits = enamel.map((mat, k) => { const m = new THREE.InstancedMesh(suitGeo(k, U * .36), mat, NS); m.frustumCulled = false; here.add(m); return m; });

  const cross = engraveCross(here, U);
  const walls = [[0, 1.15, 1], [Math.PI, 1.15, 5], [Math.PI / 2, 1.3, 9], [-Math.PI / 2, .5, 13]].map(([a, h, seed]) => lightWall(here, U, a, h, seed));
  const pillars = [torrent(here, U, U * .42, 3, [1.2, .9, .38]), torrent(here, U, U * .8, 11, [.75, .42, .06])];
  for (const b of pillars) b.m.position.set(0, U * .95, 0);
  const haze = puffs(here, LIGHT ? 34 : 60, deg);
  const lamp = new THREE.PointLight(0xffc868, 0, U * 8, 1.4); lamp.position.set(0, -U * .2, U * .8); here.add(lamp);
  const flash = new THREE.PointLight(0xfff3d4, 0, U * 12, 1.3); flash.position.set(0, -U * 1.5, U * 1.7); here.add(flash);
  const dummy = new THREE.Object3D(), CLASH = 800, CUT = SLAM - 40;

  return {
    rim: [1.15, .85, .32],
    dust: [[.45, .36, .18], [2.3, 1.8, .8]],
    lights: [0x9c93b4, 0xfff1da],
    quakes: [[170, 4, 220], [CLASH, 4, 180], [CUT + 190, 5, 260]],
    paint(t, time) {
      const k = io(seg(t, 0, 240)) * (1 - io(seg(t, 1500, 1790))), fade = 1 - io(seg(t, 1580, 1760));
      const clash = bump(t, CLASH - 20, CLASH + 260), burst = bump(t, CUT, CUT + 460);
      dim(k);
      floorUp(t, SLAM);
      for (const p of hall) { const up = out(seg(t, 90 + p.delay, 430 + p.delay)), down = io(seg(t, 1400 + (200 - p.delay) * .3, 1720 + (200 - p.delay) * .15)), v = up * (1 - down); p.g.visible = v > .012; p.g.position.z = -p.deep * (1 - v); }
      for (const m of wins) m.color.setScalar(.68 + .18 * seg(t, 350, 750) + .2 * clash + .22 * burst);
      for (const [i, b] of beams.entries()) { b.u.k.value = io(seg(t, 320 + i * 90, 700 + i * 90)) * (1 - io(seg(t, 1350, 1650))) * (.3 + .1 * burst); b.u.time.value = time; b.m.visible = b.u.k.value > .008; }
      for (const h of shields) {
        const up = out(seg(t, 300 + (h.s > 0 ? 60 : 0), 720 + (h.s > 0 ? 60 : 0))), down = io(seg(t, 1390, 1690));
        h.g.visible = up > .01 && down < .99;
        h.g.position.set(h.s * U * (lerp(2.3, 1.36, up) + bump(t, SLAM, SLAM + 260) * .12), U * .12, lerp(-U * .9, U * .9, up) - down * U * 2.1);
        h.g.rotation.set(Math.PI / 2 - .34, h.s * (-.34 + (1 - up) * 3.2), -h.s * .08);
      }
      for (const w of swords) {
        const up = out(seg(t, 440, CLASH)), down = io(seg(t, 1400, 1710)), jolt = t > CLASH ? Math.exp(-(t - CLASH) / 100) * Math.sin((t - CLASH) / 20) * .08 : 0;
        w.g.visible = up > .01 && down < .99;
        w.g.position.set(w.s * U * lerp(2.3, 1.3, up), U * (1.62 + w.s * .06), lerp(U * .2, U * 3.0, up) - down * U * 3.6);
        w.g.rotation.set(Math.PI, -w.s * (.72 + jolt - (1 - up) * .4), 0);
      }
      for (const f of flags) {
        const up = out(seg(t, 220, 600)), down = io(seg(t, 1410, 1720));
        f.g.position.z = -U * (f.top + .6) * (1 - up * (1 - down)); f.g.visible = up > .01 && down < .99;
        f.cloth.u.time.value = time; f.cloth.u.lit.value = burst; f.cloth.u.amp.value = U * (.075 + .08 * bump(t, SLAM, SLAM + 340));
      }
      suits.forEach((mesh, s) => {
        for (let i = 0; i < NS; i++) {                                              // 渦を描いて舞い上がり、叩きつけで外へ散る
          const n = s * 17 + i, born = 260 + H(n + 20) * 620, q = seg(t, born, born + 820 + H(n + 21) * 320), a = (i / NS + s * .26) * 6.283 + q * 3.4, away = out(seg(t, SLAM, SLAM + 420)), r = U * (.95 + H(n + 23) * .95 + away * 1.9);
          dummy.position.set(Math.cos(a) * r, Math.sin(a) * r * .8, U * (.12 + out(q) * (.5 + H(n + 24) * 2.1) - inn(q) * .4));
          dummy.rotation.set(Math.PI / 2 - .4 + Math.sin(time * 5 + n) * .35, 0, 0); dummy.rotateY(time * (3.5 + H(n) * 3) + n);
          dummy.scale.setScalar(q > 0 && q < 1 ? (.6 + H(n + 25) * .65) * Math.min(1, q * 6, (1 - q) * 5) * (1 - seg(t, SLAM + 60, SLAM + 330)) : 0); dummy.updateMatrix(); mesh.setMatrixAt(i, dummy.matrix);
        }
        mesh.instanceMatrix.needsUpdate = true;
      });
      cross.u.head.value = out(seg(t, CUT, CUT + 230)); cross.u.k.value = t > CUT ? 1 - io(seg(t, 1500, 1760)) : 0; cross.u.time.value = time; cross.m.visible = cross.u.k.value > .01;
      for (const w of walls) { w.u.head.value = out(seg(t, CUT + 40, CUT + 270)); w.u.k.value = seg(t, CUT + 40, CUT + 140) * (1 - io(seg(t, 1420, 1680))) * .5; w.u.time.value = time; w.m.visible = w.u.k.value > .01; }
      for (const [i, b] of pillars.entries()) {
        const g = out(seg(t, CUT + 20 + i * 50, CUT + 260 + i * 50)), away = io(seg(t, 1470, 1720));
        b.u.grow.value = g; b.u.k.value = g * (1 - away) * (i ? .42 : .5); b.u.time.value = time; b.m.scale.set(1 + (1 - g) * .8 - away * .7, 1 + (1 - g) * .8 - away * .7, 1); b.m.visible = b.u.k.value > .01;
      }
      for (let n = 0; n < haze.n; n++) {
        const blast = n % 2 === 0, born = blast ? (n % 4 ? SLAM : CUT + 40) + H(n + 510) * 80 : 40 + H(n + 500) * 1000, q = seg(t, born, born + 540 + H(n + 501) * 340);
        if (q <= 0 || q >= 1) { haze.off(n); continue; }
        const a = H(n + 502) * 6.283 + (blast ? 0 : q), r = U * (blast ? .55 + out(q) * (1.1 + H(n + 513) * 1.1) : 1.3 + H(n + 503));
        haze.put(n, Math.cos(a) * r, Math.sin(a) * r, .08 + out(q) * U * H(n + 504) * (blast ? .65 : .4), U * (.6 + q), (blast ? Math.min(1, (1 - q) * 1.15) * .55 : Math.sin(q * Math.PI) * .32) * fade * k, q * .7, [.34, .24, .16], [1.05, .9, .62], a);
      }
      lamp.intensity = U * U * (2.6 * k + 4 * clash + 1.5 * burst);
      flash.intensity = U * U * (4 * clash + 6 * burst);
    },
    motes(t, motes) {
      { const q = seg(t, CLASH, CLASH + 340); if (q > 0 && q < 1) for (let n = 0; n < (LIGHT ? 26 : 50); n++) {   // 剣が打ち合う火花
        const a = H(n + 40) * 6.283, v = U * (.15 + H(n + 41) * 1.0);
        motes.put(Math.cos(a) * v * out(q), U * 1.3, U * 1.75 + Math.sin(a) * v * out(q) - U * q * q * .7, U * (.02 + H(n + 42) * .04), [3.4, 2.6, 1.1], 1 - q); } }
      const k = seg(t, 150, 450) * (1 - seg(t, 1500, 1760));
      for (let n = 0; n < (LIGHT ? 70 : 130); n++) {                             // 床の継ぎ目と十字の溝から昇る光の粒
        const after = n % 2, born = after ? CUT + 60 + H(n + 60) * 260 : 200 + H(n + 60) * 900, q = seg(t, born, born + 480 + H(n + 61) * 340); if (q <= 0 || q >= 1) continue;
        const a = after ? Math.floor(H(n + 62) * 4) * Math.PI / 2 : H(n + 62) * 6.283, rr = U * (after ? .5 + H(n + 63) * 1.8 : .7 + H(n + 63) * 1.4), side = after ? (H(n + 66) - .5) * U * .2 : 0;
        motes.put(Math.cos(a) * rr - Math.sin(a) * side, Math.sin(a) * rr + Math.cos(a) * side, out(q) * U * (.3 + H(n + 64) * 1.8), U * (.013 + H(n + 65) ** 2 * .05), n % 5 ? [3.0, 2.2, .8] : [2.6, 2.7, 3.2], Math.sin(q * Math.PI) * k);
      }
    },
  };
}

/* ---------- 光・魔法使い族：氷雲の上の静かな祭壇・白い杖と大きな砂時計・舞う白い羽・一瞬の静止と、卓を塗り替える白い波 ----------
   6素材：メイン背景＝氷雲の海と、せり上がる白い祭壇・氷の柱／背景エフェクト＝冷たい霧と天の光／メインオブジェクト＝召喚した札
          ／その横＝白い杖と大きな砂時計／サブ＝舞う白い羽と光の粒／メインエフェクト＝一瞬の静止 → 白い波が卓を塗り替える */
/* 空：静かな藍の天に、大きな月の光と細い星 */
function hushSky(parent, U) {
  const u = { k: { value: 0 }, time: { value: 0 }, burst: { value: 0 } };
  const m = plane(U * 8, U * 3.8, u, UVV, `varying vec2 v; uniform float k, time, burst; ${NOISE}
    void main(){ vec2 d = vec2((v.x - .5) * 2.1, v.y - .5); float r = length(d);
      vec3 col = mix(vec3(.34, .5, .78), vec3(.03, .05, .17), smoothstep(.1, .8, v.y));
      float moon = 1. - smoothstep(.215, .23, r), face = fb(d * 9. + 3.) * .5 + fb(d * 22.) * .2;
      col += vec3(.42, .55, .85) * exp(-max(r - .22, 0.) * 9.) * (.28 + burst * .35);
      col = mix(col, vec3(.8, .84, .93) - face * .36 * smoothstep(.05, .2, r + .06), moon);
      float au = smoothstep(.45, .85, fb(vec2(d.x * 3. + time * .2 + sin(v.y * 6. + time) * .25, v.y * 1.4)));
      col += vec3(.18, .55, .62) * au * smoothstep(.15, .45, v.y) * (1. - smoothstep(.6, .9, v.y)) * (1. - moon);
      col += vec3(.9) * step(.986, h2(floor(v * vec2(170., 80.)))) * smoothstep(.4, .75, v.y) * (1. - moon);
      float al = k * (1. - smoothstep(.55, .98, v.y)) * (1. - smoothstep(.55, 1., abs(v.x - .5) * 2.)) * smoothstep(0., .08, v.y); if (al < .01) discard;
      gl_FragColor = vec4(min(col, vec3(1.2)), al); }`, { side: THREE.DoubleSide });
  m.geometry.translate(0, U * 1.9, 0).rotateX(Math.PI / 2); m.renderOrder = -2.5; parent.add(m);
  return { m, u };
}
/* 祭壇：札の下の円い石と、まわりの段。低く保つ（札を覆わない） */
function dais(parent, U, stone, trim) {
  const list = [];
  const disc = new THREE.Mesh(new THREE.CylinderGeometry(U * .82, U * .86, U * .1, 8).rotateX(Math.PI / 2).translate(0, 0, -U * .05), stone); disc.rotation.z = Math.PI / 8; parent.add(disc);
  list.push({ m: disc, top: U * .004, delay: 0 });
  [[8, .9, 1.38, .012, .22], [12, 1.45, 1.92, .03, .3], [16, 1.99, 2.45, .05, .2]].forEach(([n, r0, r1, top, depth], ring) => {
    for (let i = 0; i < n; i++) {
      const a0 = i / n * Math.PI * 2 + .018 + ring * .2, a1 = (i + 1) / n * Math.PI * 2 - .018 + ring * .2, s = new THREE.Shape();
      s.absarc(0, 0, r1 * U, a0, a1, false); s.absarc(0, 0, r0 * U, a1, a0, true);
      const g = new THREE.Group();
      g.add(new THREE.Mesh(new THREE.ExtrudeGeometry(s, { depth: depth * U, bevelEnabled: true, bevelThickness: U * .018, bevelSize: U * .015, bevelSegments: 1, curveSegments: 5 }).translate(0, 0, -depth * U), stone));
      const am = (a0 + a1) / 2, rm = (r0 + r1) / 2 * U, gem = new THREE.Mesh(new THREE.OctahedronGeometry(U * .07), trim); gem.position.set(Math.cos(am) * rm, Math.sin(am) * rm, U * .015); gem.scale.set(1, 1, .45); gem.rotation.z = am; g.add(gem);
      parent.add(g); list.push({ m: g, top: U * top, delay: 60 + ring * 90 + H(i + ring * 31) * 90 });
    }
  });
  return t => {
    for (const s of list) {
      const up = out(seg(t, 40 + s.delay, 300 + s.delay)), down = io(seg(t, 1440 + (320 - s.delay) * .25, 1710 + (320 - s.delay) * .2)), v = up * (1 - down);
      s.m.visible = v > .02; s.m.position.z = lerp(-U * .5, s.top, v);
    }
  };
}
/* 氷の尖塔：細く高い六角の柱と尖り。台座に金の輪 */
function spires(parent, U, ice, silver) {
  const list = [[-2.15, .55, 1.7], [2.15, .55, 1.7], [-1.95, 1.55, 2.3], [1.95, 1.55, 2.3], [-.85, 2.25, 2.7], [.85, 2.25, 2.7], [-2.35, -.6, .8], [2.35, -.6, .8]].map(([x, y, h], i) => {
    const g = new THREE.Group(); parent.add(g);
    const body = new THREE.Mesh(new THREE.CylinderGeometry(U * .09, U * .15, U * h, 6).rotateX(Math.PI / 2).translate(0, 0, U * h / 2), ice);
    const tip = new THREE.Mesh(new THREE.ConeGeometry(U * .12, U * .55, 6).rotateX(Math.PI / 2).translate(0, 0, U * (h + .27)), ice);
    g.add(body, tip);
    for (const z of [.14, h]) { const r = new THREE.Mesh(new THREE.TorusGeometry(U * (z < .5 ? .16 : .11), U * .03, 8, 24), silver); r.position.z = U * z; g.add(r); }
    for (let j = 0; j < 4; j++) { const a = j * 1.5708 + i, c = new THREE.Mesh(new THREE.OctahedronGeometry(U * .09), ice); c.position.set(Math.cos(a) * U * .17, Math.sin(a) * U * .17, U * .16); c.scale.set(.8, .8, 2.4); c.rotation.set(-Math.sin(a) * .5, Math.cos(a) * .5, 0); g.add(c); }
    g.position.set(x * U, y * U, 0);
    return { g, deep: U * (h + .8), delay: H(i + 61) * 150 };
  });
  return t => { for (const c of list) { const up = out(seg(t, 130 + c.delay, 500 + c.delay)), down = io(seg(t, 1420 + (150 - c.delay) * .4, 1740)), v = up * (1 - down); c.g.visible = v > .012; c.g.position.z = -c.deep * (1 - v); } };
}
/* 大きな砂時計：硝子・金の上下の台と4本の支柱・流れ落ちる砂。原点＝中心、局所の z＝高さ */
function hourglass(parent, U, gold) {
  const g = new THREE.Group();
  const prof = [[.04, 0], [.09, .09], [.24, .22], [.36, .42], [.38, .62], [.32, .76]];
  const glass = new THREE.Mesh(new THREE.LatheGeometry([...prof.slice().reverse().map(([r, y]) => new THREE.Vector2(r * U, -y * U)), ...prof.map(([r, y]) => new THREE.Vector2(r * U, y * U))], 40).rotateX(Math.PI / 2),
    new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide,
      vertexShader: 'varying vec3 n, e; void main(){ vec4 mv = modelViewMatrix * vec4(position, 1.); n = normalize(normalMatrix * normal); e = -mv.xyz; gl_Position = projectionMatrix * mv; }',
      fragmentShader: `varying vec3 n, e; void main(){ vec3 N = normalize(n), V = normalize(e); float rim = pow(1. - abs(dot(N, V)), 2.2), glint = pow(max(dot(N, normalize(vec3(-.6, .5, .8))), 0.), 40.) + pow(max(dot(N, normalize(vec3(.7, .2, .5))), 0.), 70.);
        gl_FragColor = vec4(vec3(.55, .76, 1.) * (.45 + rim) + vec3(glint * 1.3), min(1., .1 + rim * .75 + glint)); }` }));
  glass.renderOrder = 1.4; g.add(glass);
  const sandMat = new THREE.MeshStandardMaterial({ color: 0xffe6a8, roughness: .6, metalness: .3, emissive: 0x8a6420 });
  const upper = new THREE.Mesh(new THREE.ConeGeometry(U * .3, U * .42, 28).rotateX(-Math.PI / 2).translate(0, 0, U * .21), sandMat);
  const lower = new THREE.Mesh(new THREE.ConeGeometry(U * .32, U * .4, 28).rotateX(Math.PI / 2).translate(0, 0, U * .2), sandMat); lower.position.z = -U * .73;
  const stream = new THREE.Mesh(new THREE.CylinderGeometry(U * .014, U * .02, U * .7, 8).rotateX(Math.PI / 2).translate(0, 0, -U * .35), sandMat);
  g.add(upper, lower, stream);
  for (const s of [-1, 1]) {
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(U * .5, U * .5, U * .11, 8).rotateX(Math.PI / 2), gold); cap.position.z = s * U * .84;
    const lip = new THREE.Mesh(new THREE.TorusGeometry(U * .38, U * .04, 8, 36), gold); lip.position.z = s * U * .77;
    const knob = new THREE.Mesh(new THREE.OctahedronGeometry(U * .11), gold); knob.position.z = s * U * .97;
    g.add(cap, lip, knob);
  }
  for (let i = 0; i < 4; i++) { const a = i * 1.5708 + .785, post = new THREE.Mesh(new THREE.CylinderGeometry(U * .032, U * .032, U * 1.68, 10).rotateX(Math.PI / 2), gold); post.position.set(Math.cos(a) * U * .44, Math.sin(a) * U * .44, 0);
    const bead = new THREE.Mesh(new THREE.SphereGeometry(U * .065, 12, 8), gold); bead.position.copy(post.position); g.add(post, bead); }
  parent.add(g);
  return { g, set(p, flow) { upper.scale.setScalar(Math.max(.05, 1 - p * .85)); lower.scale.setScalar(.25 + p * .75); stream.visible = flow; } };
}
/* 白い杖：銀の長い柄・三日月の頭・抱かれた青い結晶。原点＝石突き */
function staff(parent, U, white, gold, crystal) {
  const g = new THREE.Group(), cyl = (r0, r1, len, z, mat) => { const m = new THREE.Mesh(new THREE.CylinderGeometry(r0, r1, len, 14).rotateX(Math.PI / 2), mat); m.position.z = z; g.add(m); };
  cyl(U * .042, U * .03, U * 2.1, U * 1.05, white);
  for (const z of [.14, .9, 1.02, 1.95]) cyl(U * .068, U * .068, U * .05, U * z, gold);
  const s = new THREE.Shape(); s.absarc(0, 0, .42 * U, Math.PI * .68, Math.PI * 2.32, false); s.absarc(0, .09 * U, .3 * U, Math.PI * 2.22, Math.PI * .78, true);
  const moon = new THREE.Mesh(new THREE.ExtrudeGeometry(s, { depth: U * .05, bevelEnabled: true, bevelThickness: U * .025, bevelSize: U * .018, bevelSegments: 2, curveSegments: 24 }).translate(0, 0, -U * .025).rotateX(Math.PI / 2), white); moon.position.z = U * 2.5; g.add(moon);
  const c = new THREE.Mesh(new THREE.OctahedronGeometry(U * .17), crystal); c.position.z = U * 2.53; c.scale.set(.85, .85, 1.5); g.add(c);
  for (const k of [-1, 1]) { const w = new THREE.Mesh(new THREE.ConeGeometry(U * .05, U * .42, 6), gold); w.position.set(k * U * .2, 0, U * 2.08); w.rotation.set(Math.PI / 2, -k * .75, 0); g.add(w); }
  const foot = new THREE.Mesh(new THREE.ConeGeometry(U * .06, U * .2, 8).rotateX(-Math.PI / 2), gold); g.add(foot);
  parent.add(g); return { g, crystal: c };
}
/* 白い羽：軸と、切れ込みのある羽毛。反らせた一枚 */
function featherGeo(U) {
  const geo = new THREE.PlaneGeometry(U * .26, U * .66, 8, 10), p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) { const x = p.getX(i) / (U * .13), y = p.getY(i) / (U * .33); p.setZ(i, (x * x * .06 + y * y * .09 - .04) * U); p.setX(i, p.getX(i) + y * y * U * .03); }
  geo.computeVertexNormals(); return geo;
}
const featherTex = () => canvasTex(128, 320, (x, w, h) => {
  const g = x.createLinearGradient(0, 0, w, 0); g.addColorStop(0, '#cfe0ff'); g.addColorStop(.5, '#ffffff'); g.addColorStop(1, '#d8e6ff'); x.fillStyle = g;
  x.beginPath(); x.moveTo(w / 2, 4); x.bezierCurveTo(w * .98, h * .2, w * .96, h * .6, w * .56, h * .86); x.lineTo(w * .44, h * .86); x.bezierCurveTo(w * .06, h * .66, w * .04, h * .26, w / 2, 4); x.fill();
  x.globalCompositeOperation = 'destination-out'; x.lineWidth = 3; x.strokeStyle = '#000';
  for (let i = 0; i < 9; i++) { const s = i % 2 ? 1 : -1, y = h * (.2 + H(i + 3) * .55); x.beginPath(); x.moveTo(w / 2 + s * w * .5, y - 14); x.lineTo(w / 2 + s * w * .14, y + 16); x.stroke(); }
  x.globalCompositeOperation = 'source-atop'; x.strokeStyle = 'rgba(120,150,210,.45)'; x.lineWidth = 1.2;
  for (let i = 0; i < 70; i++) { const y = 14 + i * 3.6; for (const s of [-1, 1]) { x.beginPath(); x.moveTo(w / 2, y + 22); x.quadraticCurveTo(w / 2 + s * w * .24, y + 8, w / 2 + s * w * .5, y - 8); x.stroke(); } }
  x.globalCompositeOperation = 'source-over'; x.strokeStyle = '#a9bce4'; x.lineCap = 'round'; x.lineWidth = 4; x.beginPath(); x.moveTo(w / 2, 16); x.quadraticCurveTo(w * .53, h * .6, w / 2, h - 6); x.stroke();
});
/* 白い波：中心から広がる立体の波。通った所の床は白銀の霜に塗り替わる */
function tideWave(parent, U) {
  const u = { k: { value: 0 }, r: { value: 0 }, time: { value: 0 }, R: { value: U } };
  const m = new THREE.Mesh(new THREE.PlaneGeometry(U * 9, U * 9, LIGHT ? 90 : 130, LIGHT ? 90 : 130), new THREE.ShaderMaterial({ uniforms: u, transparent: true, depthWrite: false,
    vertexShader: `varying vec2 p; varying float h; uniform float r, time, R; ${NOISE}
      void main(){ p = position.xy / R; float d = length(p) - r + (n2(p * 3. + time) - .5) * .18; h = exp(-d * d * 22.) * smoothstep(.55, 1.3, r);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position.xy, R * h * (.34 + .2 * n2(p * 7. - time * 2.)), 1.); }`,
    fragmentShader: `varying vec2 p; varying float h; uniform float k, r, time; ${NOISE}
      void main(){ float L = length(p), d = L - r + (n2(p * 3. + time) - .5) * .18, a = atan(p.y, p.x);
        float crest = exp(-d * d * 30.), tail = smoothstep(.04, -.12, d) * (1. - smoothstep(2.6, 3.6, L));
        float frost = smoothstep(.4, .75, fb(p * 5.5)) * .55 + smoothstep(.93, 1., abs(sin(a * 12. + fb(p * 4.) * 5.))) * smoothstep(.75, 1.4, L) * .25 + .28;
        float foam = smoothstep(.35, .8, fb(vec2(a * 14., L * 6. - time * 8.)));
        vec3 col = mix(vec3(.66, .78, 1.), vec3(1.25, 1.28, 1.36), clamp(crest * (.5 + foam) + frost * .4, 0., 1.));
        float al = max(crest * (.55 + foam * .45), tail * frost * smoothstep(.55, 1.15, L) * .9) * k; if (al < .01) discard;
        gl_FragColor = vec4(col, min(1., al)); }` }));
  m.position.z = U * .02; m.renderOrder = .6; m.frustumCulled = false; parent.add(m);
  return { m, u };
}

function lightMage({ here, U, R, SLAM, deg }) {
  mask(here, U * 9);
  const dim = gloom(here, U * 7.5, '.015, .03, .09', .86);
  const sky = hushSky(here, U); sky.m.position.set(0, U * 2.75, 0);
  const sea = cloudSea(here, U);
  const stone = rimLit(new THREE.MeshStandardMaterial({ map: rockTex('#aab6d0', 'rgba(255,255,255,.6)'), roughness: .3, metalness: .3, emissive: 0x101c3c, flatShading: true, envMapIntensity: 1.1 }), '.16, .3, .62');
  const ice = rimLit(new THREE.MeshStandardMaterial({ color: 0xaecbf5, metalness: .6, roughness: .1, flatShading: true, emissive: 0x18305c, envMapIntensity: 2.2 }), '.45, .75, 1.3');
  const silver = new THREE.MeshStandardMaterial({ color: 0xe8edfa, metalness: .95, roughness: .2, emissive: 0x141a2c, envMapIntensity: 2 });
  const gold = new THREE.MeshStandardMaterial({ color: 0xe6c27a, metalness: .92, roughness: .24, emissive: 0x201400, envMapIntensity: 1.9 });
  const white = rimLit(new THREE.MeshStandardMaterial({ color: 0xf4f6ff, metalness: .55, roughness: .22, emissive: 0x2a3660, envMapIntensity: 1.7 }), '.5, .7, 1.2');
  const blue = new THREE.MeshStandardMaterial({ color: 0x66b6ff, metalness: .4, roughness: .05, emissive: 0x1a62c8, envMapIntensity: 2.6, flatShading: true });
  const altar = dais(here, U, stone, blue), towers = spires(here, U, ice, silver);
  const glass = hourglass(here, U * 1.15, gold);
  const rod = staff(here, U * .95, white, gold, blue);
  const NF = LIGHT ? 26 : 46, fmat = new THREE.MeshStandardMaterial({ map: featherTex(), alphaTest: .5, side: THREE.DoubleSide, roughness: .7, metalness: .1, emissive: 0x6c7ca8 });
  const feathers = new THREE.InstancedMesh(featherGeo(U), fmat, NF), dummy = new THREE.Object3D(); feathers.frustumCulled = false; here.add(feathers);
  const tide = tideWave(here, U);
  const beam = torrent(here, U, U * .5, 5, [.5, .65, 1.05]); beam.m.position.set(0, U * 1.0, 0);
  const mist = puffs(here, LIGHT ? 36 : 64, deg);
  const lamp = new THREE.PointLight(0x8fc4ff, 0, U * 8, 1.4); lamp.position.set(0, U * .2, U * 1.1); here.add(lamp);
  const flash = new THREE.PointLight(0xf2f7ff, 0, U * 12, 1.3); flash.position.set(0, -U * 1.5, U * 1.7); here.add(flash);
  /* 一瞬の静止：まわりの世界だけが止まる（札は落ち続ける） */
  const STOP = 1030, GO = SLAM - 20;
  const hold = t => t < STOP ? t : t < GO ? STOP + (t - STOP) * .05 : t - (GO - STOP) * .95;

  return {
    rim: [.55, .9, 1.7],
    dust: [[.3, .45, .8], [2.0, 2.4, 3.2]],
    lights: [0x7f92c4, 0xf2f6ff],
    quakes: [[190, 4, 220], [SLAM + 20, 4, 280]],
    paint(t, time) {
      const w = hold(t), wt = w / 1000, still = seg(t, STOP, STOP + 70) * (1 - seg(t, GO - 30, GO + 60));
      const k = io(seg(t, 0, 240)) * (1 - io(seg(t, 1510, 1790))), fade = 1 - io(seg(t, 1580, 1760));
      const burst = bump(t, GO, GO + 420);
      dim(k);
      sky.u.k.value = k * (1 - still * .35); sky.u.time.value = wt; sky.u.burst.value = burst; sky.m.visible = k > .004;
      sea.u.k.value = k * (1 - .8 * seg(t, GO, GO + 260)); sea.u.time.value = wt; sea.u.hole.value = out(seg(t, 60, 480)) * 1.25; sea.u.blow.value = out(seg(t, GO, GO + 400)); sea.show(sea.u.k.value > .004);
      altar(t); towers(t);
      { const up = out(seg(w, 220, 700)), down = io(seg(t, 1400, 1720)), turn = io(seg(w, 520, 960));
        glass.g.visible = up > .01 && down < .99;
        glass.g.position.set(-U * 1.42, U * 1.05, lerp(-U * 1.4, U * 1.35, up) - down * U * 2.8 + Math.sin(w / 240) * U * .05);
        glass.g.rotation.set(-.6, Math.PI * (1 - turn), 0); glass.g.rotateZ(wt * 1.1 + .4);              // くるりと返って、砂が落ち始める
        glass.set(seg(w, 940, 1500), w > 940); }
      { const up = out(seg(w, 300, 760)), down = io(seg(t, 1400, 1710));
        rod.g.visible = up > .01 && down < .99;
        rod.g.position.set(U * 1.46, U * .75, lerp(-U * 2.9, U * .1, up) - down * U * 3 + Math.sin(w / 200 + 1) * U * .05);
        rod.g.rotation.set(-.38, -.16 + (1 - up) * .5, 0); rod.crystal.rotation.z = wt * 3; }
      for (let i = 0; i < NF; i++) {                                              // 羽：舞い降り、静止で宙に止まり、波で舞い上がる
        const born = 120 + H(i + 20) * 760, q = seg(w, born, born + 1150 + H(i + 21) * 400), a = H(i + 22) * 6.283 + q * 2.2, r = U * (.75 + H(i + 23) * 1.6), push = out(seg(t, GO, GO + 420));
        dummy.position.set(Math.cos(a) * (r + push * U * .9), Math.sin(a) * (r + push * U * .9) * .75 + U * .25, U * (2.7 + H(i + 24) * .9 - q * (2.2 + H(i + 25) * .9)) + push * U * .55);
        dummy.rotation.set(1.1 + Math.sin(wt * 3 + i) * .6, Math.sin(wt * 2.3 + i * 2) * .9, a + wt * (H(i) - .5) * 3);
        dummy.scale.setScalar(q > 0 && q < 1 ? (.65 + H(i + 26) * .6) * Math.min(1, q * 7, (1 - q) * 5) * fade : 0); dummy.updateMatrix(); feathers.setMatrixAt(i, dummy.matrix);
      }
      feathers.instanceMatrix.needsUpdate = true;
      tide.u.r.value = out(seg(t, GO, GO + 430)) * 3.3; tide.u.k.value = t > GO ? 1 - io(seg(t, 1500, 1760)) : 0; tide.u.time.value = time; tide.m.visible = tide.u.k.value > .01;
      { const g = out(seg(t, GO + 40, GO + 260)), away = io(seg(t, 1430, 1700)); beam.u.grow.value = g; beam.u.k.value = g * (1 - away) * .55; beam.u.time.value = time; beam.m.scale.set(1 - away * .7, 1 - away * .7, 1); beam.m.visible = beam.u.k.value > .01; }
      for (let n = 0; n < mist.n; n++) {
        const blast = n % 2 === 0, born = blast ? GO + H(n + 510) * 90 : 40 + H(n + 500) * 1000, q = blast ? seg(t, born, born + 480 + H(n + 501) * 300) : seg(w, born, born + 620 + H(n + 501) * 380);
        if (q <= 0 || q >= 1) { mist.off(n); continue; }
        const a = H(n + 502) * 6.283 + (blast ? 0 : q * .9), r = U * (blast ? .7 + out(q) * (1.3 + H(n + 513) * 1.1) : 1.3 + H(n + 503) * 1.1);
        mist.put(n, Math.cos(a) * r, Math.sin(a) * r, .08 + out(q) * U * H(n + 504) * .4, U * (.65 + q), (blast ? Math.min(1, (1 - q) * 1.15) * .48 : Math.sin(q * Math.PI) * .3) * fade * k, q * .7, [.24, .34, .6], [.92, .96, 1.1], a);
      }
      lamp.intensity = U * U * (5 * k * (1 - still * .7) + 3 * burst);
      flash.intensity = U * U * 8 * burst;
    },
    motes(t, motes) {
      const w = hold(t), k = seg(t, 120, 400) * (1 - seg(t, 1500, 1760));
      for (let n = 0; n < (LIGHT ? 90 : 170); n++) {                             // 漂う光の粒：静止で止まり、波で噴き上がる
        const after = n % 3 === 0, born = after ? SLAM - 20 + H(n + 60) * 180 : 100 + H(n + 60) * 900, q = seg(after ? t : w, born, born + (after ? 420 : 760) + H(n + 61) * 300); if (q <= 0 || q >= 1) continue;
        const a = H(n + 62) * 6.283 + q * (after ? .2 : 1.4), rr = U * (after ? .7 + out(q) * (1.4 + H(n + 63)) : .6 + H(n + 63) * 1.8);
        motes.put(Math.cos(a) * rr, Math.sin(a) * rr, after ? Math.sin(q * Math.PI) * U * H(n + 64) * 1.1 : U * (.15 + H(n + 64) * 2.2 + q * .5), U * (.012 + H(n + 65) ** 2 * .045), n % 4 ? [1.6, 2.2, 3.2] : [3, 3, 3.2], Math.sin(q * Math.PI) * k);
      }
    },
  };
}

/* ---------- 光・雷族：雷雲が金色に割れる天の台座・枝分かれする稲妻の柱・浮く石板と雨粒・太い落雷と卓の端まで走る放電 ----------
   6素材：メイン背景＝金色に割れる雷雲の天と、せり上がる天の台座／背景エフェクト＝渦まく雷雲／メインオブジェクト＝召喚した札
          ／その横＝枝分かれする稲妻の柱／サブ＝浮く石板と雨粒／メインエフェクト＝太い落雷 → 放電が卓の端まで・白い閃光と重い揺れ */
function stormSky(parent, U) {
  const u = { k: { value: 0 }, time: { value: 0 }, rift: { value: 0 }, burst: { value: 0 } };
  const m = plane(U * 8.4, U * 3.9, u, UVV, `varying vec2 v; uniform float k, time, rift, burst; ${NOISE}
    void main(){ vec2 q = vec2((v.x - .5) * 2.15, v.y);
      float cl = fb(q * vec2(3., 5.) + vec2(time * .25, 0.)) * .65 + fb(q * vec2(7., 11.) - vec2(time * .5, time * .2)) * .45;
      vec3 col = mix(vec3(.018, .022, .06), vec3(.2, .22, .34), smoothstep(.4, .85, cl));
      float cut = abs(q.x + (fb(vec2(v.y * 5., 2.)) - .5) * .7) - rift * (.06 + .5 * v.y * v.y) - (cl - .55) * .22;
      float inside = smoothstep(.02, -.05, cut) * rift, edge = exp(-max(cut, 0.) * 9.) * rift;
      col = mix(col, vec3(1.1, .78, .25) + vec3(.2, .3, .4) * smoothstep(.5, .9, fb(q * 6. + time)), inside);
      col += vec3(1., .68, .18) * edge * (.55 + .5 * burst) * (.5 + cl);
      col += vec3(.25, .28, .4) * burst * smoothstep(.45, .8, cl);
      float al = k * (1. - smoothstep(.6, .99, v.y)) * (1. - smoothstep(.55, 1., abs(q.x) / 1.075)) * smoothstep(0., .06, v.y); if (al < .01) discard;
      gl_FragColor = vec4(min(col, vec3(1.25)), al); }`, { side: THREE.DoubleSide });
  m.geometry.translate(0, U * 1.95, 0).rotateX(Math.PI / 2); m.renderOrder = -2.5; parent.add(m);
  return { m, u };
}
/* 稲妻の形を作る：折れながら進む筒と枝。3通りを切りかえてちらつかせる */
function forked(parent, U, from, to, seed, radius, branches, color, halo) {
  const mat = new THREE.MeshBasicMaterial({ color: new THREE.Color(...color), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending });
  const soft = new THREE.MeshBasicMaterial({ color: new THREE.Color(...halo), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending });
  const forms = [0, 1, 2].map(f => {
    const g = new THREE.Group(); parent.add(g);
    const path = (a, b, n, jit, r, glow, s) => {
      const pts = []; for (let i = 0; i <= n; i++) { const v = i / n, w = i && i < n ? jit : 0; pts.push(new THREE.Vector3(lerp(a.x, b.x, v) + (H(s + i * 3) - .5) * w, lerp(a.y, b.y, v) + (H(s + i * 3 + 1) - .5) * w, lerp(a.z, b.z, v) + (H(s + i * 3 + 2) - .5) * w * .4)); }
      const c = new THREE.CurvePath(); for (let i = 0; i < n; i++) c.add(new THREE.LineCurve3(pts[i], pts[i + 1]));
      g.add(new THREE.Mesh(new THREE.TubeGeometry(c, n * 4, r, 5), mat)); if (glow) g.add(new THREE.Mesh(new THREE.TubeGeometry(c, n * 4, r * glow, 8), soft));
      return pts;
    };
    const s = seed + f * 97, len = from.distanceTo(to), pts = path(from, to, 12, len * .16, radius, 3.6, s);
    for (let b = 0; b < branches; b++) {
      const at = pts[2 + Math.floor(H(s + b + 50) * 8)], dir = new THREE.Vector3((H(s + b + 60) - .5) * 2, (H(s + b + 61) - .5) * 1.2, (H(s + b + 62) - .2) * .9).normalize().multiplyScalar(len * (.18 + H(s + b + 63) * .2));
      const end = at.clone().add(dir); end.z = Math.max(.02, end.z); path(at, end, 5, len * .08, radius * .45, 2.6, s + b * 31 + 7);
    }
    g.traverse(o => { o.renderOrder = 2.6; o.frustumCulled = false; });
    return g;
  });
  return { set(a, t) { const f = Math.floor(t / 60 + seed) % 3; forms.forEach((g, i) => { g.visible = a > .02 && i === f; }); mat.opacity = Math.min(1, a); soft.opacity = Math.min(1, a) * .18; } };
}
/* 天の台座：札の下の石の盤と、まわりに浮かぶ弧の段（金の縁）。低く保つ */
function skySeat(parent, U, stone, gold) {
  const list = [], add = (m, top, delay) => { parent.add(m); list.push({ m, top: U * top, delay }); };
  const disc = new THREE.Mesh(new THREE.CylinderGeometry(U * .84, U * .7, U * .22, 8).rotateX(Math.PI / 2).translate(0, 0, -U * .11), stone); disc.rotation.z = Math.PI / 8; add(disc, .004, 0);
  [[6, .92, 1.45, .012], [8, 1.55, 2.05, .03], [10, 2.16, 2.5, .05]].forEach(([n, r0, r1, top], ring) => {
    for (let i = 0; i < n; i++) {
      const a0 = i / n * 6.283 + .05 + ring * .33, a1 = (i + 1) / n * 6.283 - .05 + ring * .33, s = new THREE.Shape(); s.absarc(0, 0, r1 * U, a0, a1, false); s.absarc(0, 0, r0 * U, a1, a0, true);
      const g = new THREE.Group(), slab = new THREE.Mesh(new THREE.ExtrudeGeometry(s, { depth: U * .2, bevelEnabled: true, bevelThickness: U * .025, bevelSize: U * .02, bevelSegments: 1, curveSegments: 6 }).translate(0, 0, -U * .2), stone);
      const rim = new THREE.Mesh(new THREE.TorusGeometry(U * (r1 - .02), U * .022, 6, 20, a1 - a0), gold); rim.rotation.z = a0; rim.position.z = U * .012;
      g.add(slab, rim); add(g, top, 80 + ring * 110 + H(i + ring * 23) * 90);
    }
  });
  return (t, SLAM) => {
    for (const s of list) {
      const up = out(seg(t, 40 + s.delay, 320 + s.delay)), down = io(seg(t, 1440 + (340 - s.delay) * .2, 1710 + (340 - s.delay) * .2)), v = up * (1 - down);
      s.m.visible = v > .02; s.m.position.z = lerp(-U * .6, s.top, v) - (s.delay > 100 ? bump(t, SLAM + s.delay * .2, SLAM + 220 + s.delay * .2) * U * .1 : 0);
    }
  };
}

function lightThunder({ here, U, R, SLAM, deg }) {
  mask(here, U * 9);
  const dim = gloom(here, U * 7.5, '.01, .012, .035', .9);
  const sky = stormSky(here, U); sky.m.position.set(0, U * 2.8, 0);
  const stone = rimLit(new THREE.MeshStandardMaterial({ map: rockTex('#6c7390', 'rgba(210,215,240,.5)'), roughness: .55, metalness: .25, emissive: 0x0a0c1c, flatShading: true, envMapIntensity: .9 }), '.25, .22, .08');
  const gold = new THREE.MeshStandardMaterial({ color: 0xe8b84c, metalness: .93, roughness: .24, emissive: 0x2a1800, envMapIntensity: 1.9 });
  const seat = skySeat(here, U, stone, gold);
  const glow = new THREE.MeshStandardMaterial({ color: 0xffd56a, metalness: .6, roughness: .25, emissive: 0xa86a08, envMapIntensity: 1.6 });
  const tablets = [[-1.55, .55, 1.0], [1.55, .5, 1.15], [-1.95, 1.3, 2.0], [1.95, 1.35, 1.85], [-1.6, -.75, .55], [1.62, -.8, .65], [-.9, 1.95, 2.55], [.95, 2.0, 2.65]].map(([x, y, z], i) => {
    const g = new THREE.Group(), w = (.3 + H(i + 5) * .12) * U;                // 欠けた石板に、浮き彫りの金の雷
    const poly = new THREE.Shape([[-.55, -.7], [.3, -.86], [.62, -.35], [.5, .5], [.12, .88], [-.3, .62], [-.6, .75]].map(([px, py], j) => new THREE.Vector2((px + (H(i * 7 + j) - .5) * .25) * w, (py + (H(i * 7 + j + 3) - .5) * .25) * w)));
    const slab = new THREE.Mesh(new THREE.ExtrudeGeometry(poly, { depth: U * .09, bevelEnabled: true, bevelThickness: U * .03, bevelSize: U * .025, bevelSegments: 1 }).rotateX(Math.PI / 2), stone);
    const sign = new THREE.Shape([[.14, .6], [-.3, -.04], [-.02, -.04], [-.14, -.6], [.3, .1], [.02, .1]].map(([px, py]) => new THREE.Vector2(px * w, py * w)));
    const mark = new THREE.Mesh(new THREE.ExtrudeGeometry(sign, { depth: U * .03, bevelEnabled: true, bevelThickness: U * .012, bevelSize: U * .01, bevelSegments: 1 }).rotateX(Math.PI / 2), glow); mark.position.y = -U * .12;
    g.add(slab, mark); here.add(g); return { g, x: x * U, y: y * U, z: z * U, i };
  });
  const P3 = (x, y, z) => new THREE.Vector3(x * U, y * U, z * U);
  const pillars = [[-1.85, .1, 1], [1.85, .1, 2], [-1.25, 1.7, 3], [1.25, 1.7, 4]].map(([x, y, i]) => ({ at: 300 + i * 90, ...forked(here, U, P3(x * .9, y + .2, 3.7), P3(x, y, .02), i * 41, U * .024, 4, [2.6, 2.3, 1.5], [1.4, .9, .2]) }));
  const strike = forked(here, U, P3(.5, 1.6, 5.2), P3(0, .62, .02), 211, U * .085, 6, [3.2, 3.0, 2.2], [1.6, 1.05, .25]);
  const crawl = Array.from({ length: 10 }, (_, i) => {
    const a = i / 10 * 6.283 + .31, mid = U * (1.7 + H(i + 9) * .2), end = U * (2.7 + H(i + 10) * .5);
    const from = P3(Math.cos(a) * .72, Math.sin(a) * .85, .08), m = new THREE.Vector3(Math.cos(a + .14) * mid, Math.sin(a + .14) * mid, U * .09), to = new THREE.Vector3(Math.cos(a - .05) * end, Math.sin(a - .05) * end, U * .08);
    return [arc(here, U, from, m, 300 + i * 7, [2.8, 2.3, .9]), arc(here, U, m, to, 303 + i * 7, [2.2, 2.0, 1.4])];
  });
  const NRAIN = LIGHT ? 90 : 170, rain = new THREE.InstancedMesh(new THREE.CylinderGeometry(U * .006, U * .006, U * .26, 4).rotateX(Math.PI / 2), new THREE.MeshBasicMaterial({ color: new THREE.Color(.7, .85, 1.3), transparent: true, opacity: .55, depthWrite: false, blending: THREE.AdditiveBlending }), NRAIN);
  const NR = LIGHT ? 18 : 32, chips = new THREE.InstancedMesh(new THREE.DodecahedronGeometry(1, 0), stone, NR), dummy = new THREE.Object3D();
  rain.frustumCulled = chips.frustumCulled = false; rain.renderOrder = 2.2; here.add(rain, chips);
  const cloud = puffs(here, LIGHT ? 42 : 76, deg);
  const lamp = new THREE.PointLight(0xffc44a, 0, U * 8, 1.4); lamp.position.set(0, U * .5, U * 1.0); here.add(lamp);
  const flash = new THREE.PointLight(0xfff2cc, 0, U * 12, 1.3); flash.position.set(0, -U * 1.5, U * 1.7); here.add(flash);
  const HIT = SLAM - 30, beats = [420, 620, 850];

  return {
    rim: [1.6, 1.15, .35],
    dust: [[.4, .34, .2], [3.0, 2.4, 1.0]],
    lights: [0x6d74a0, 0xfff0cc],
    quakes: [[200, 4, 220], ...beats.map(b => [b, 3, 130]), [HIT, 9, 380]],
    paint(t, time) {
      const k = io(seg(t, 0, 240)) * (1 - io(seg(t, 1510, 1790))), fade = 1 - io(seg(t, 1580, 1760));
      const beat = beats.reduce((a, b) => Math.max(a, bump(t, b, b + 130)), 0), burst = t < HIT ? 0 : (1 - seg(t, HIT, HIT + 420)) * (Math.sin(t / 17) > -.55 ? 1 : .35);
      dim(k);
      sky.u.k.value = k; sky.u.time.value = time; sky.u.rift.value = out(seg(t, 160, 620)) * (1 + .5 * bump(t, HIT, HIT + 380)); sky.u.burst.value = Math.max(beat * .6, burst); sky.m.visible = k > .004;
      seat(t, SLAM);
      for (const h of tablets) {
        const up = out(seg(t, 180 + h.i * 45, 640 + h.i * 45)), down = io(seg(t, 1410, 1730)), away = out(seg(t, HIT, HIT + 360));
        h.g.visible = up > .01 && down < .99;
        h.g.position.set(h.x * (1 + away * .16), h.y * (1 + away * .1), lerp(-U * .9, h.z, up) + Math.sin(t / 210 + h.i * 1.7) * U * .09 - down * (h.z + U));
        h.g.rotation.set(-.3 + Math.sin(time * 2 + h.i) * .18 + away * .3 * (h.i % 2 ? 1 : -1), Math.sin(time * 1.6 + h.i * 2) * .22, (h.x < 0 ? .35 : -.35) + Math.sin(time + h.i) * .2);
      }
      for (const p of pillars) p.set(t < p.at ? 0 : (t < p.at + 110 ? 1 : .5 + .35 * (Math.sin(t / 23 + p.at) > 0 ? 1 : 0)) * (1 - io(seg(t, 1330, 1600))) + burst * .4, t);
      strike.set(t < HIT ? 0 : (1 - io(seg(t, HIT + 150, HIT + 420))) * (Math.sin(t / 19) > -.6 ? 1 : .3), t);
      for (const [i, [a, b]] of crawl.entries()) { const on = seg(t, HIT + 20 + i % 3 * 12, HIT + 50 + i % 3 * 12) * (1 - io(seg(t, 1470, 1700))); a.set(on, t); b.set(on * seg(t, HIT + 80, HIT + 130), t); }
      for (let i = 0; i < NRAIN; i++) {
        const q = ((t / (330 + H(i + 4) * 160)) + H(i + 5)) % 1, x = (H(i + 6) - .5) * U * 5.6, y = (H(i + 7) - .45) * U * 5;
        dummy.position.set(x + q * U * .25, y, U * (3.4 * (1 - q) + .08)); dummy.rotation.set(0, -.08, 0);
        dummy.scale.setScalar(k > .05 && Math.hypot(x, y) > U * .8 ? k * fade : 0); dummy.updateMatrix(); rain.setMatrixAt(i, dummy.matrix);
      }
      rain.instanceMatrix.needsUpdate = true;
      for (let i = 0; i < NR; i++) {
        const born = HIT + H(i + 30) * 90, q = seg(t, born, born + 460 + H(i + 31) * 280), a = H(i + 32) * 6.283, r = U * (.85 + H(i + 33) * .7 + out(q) * 1.1);
        dummy.position.set(Math.cos(a) * r, Math.sin(a) * r, U * (q * (2.2 + H(i + 34) * 2.6) - q * q * (2.4 + H(i + 34) * 2.6)));
        dummy.rotation.set(q * 7 + i, q * 5 + i * 2, i); dummy.scale.setScalar(q > 0 && q < 1 ? U * (.035 + H(i + 35) ** 2 * .1) * fade : 0); dummy.updateMatrix(); chips.setMatrixAt(i, dummy.matrix);
      }
      chips.instanceMatrix.needsUpdate = true;
      for (let n = 0; n < cloud.n; n++) {
        const blast = n % 3 === 0, born = blast ? HIT + H(n + 510) * 90 : 30 + H(n + 500) * 1000, q = seg(t, born, born + (blast ? 480 : 700) + H(n + 501) * 320);
        if (q <= 0 || q >= 1) { cloud.off(n); continue; }
        const a = H(n + 502) * 6.283 + (blast ? 0 : q * 1.4), r = U * (blast ? .8 + out(q) * (1.2 + H(n + 513)) : 1.7 + H(n + 503) * 1.1), front = Math.sin(a) < -.3;
        cloud.put(n, Math.cos(a) * r, Math.sin(a) * r, U * (blast ? .1 + out(q) * .3 : front ? .15 : .15 + H(n + 504) * 1.1), U * (.7 + q), (blast ? Math.min(1, (1 - q) * 1.15) * .5 : Math.sin(q * Math.PI) * .62) * fade * k, q * .7, [.025, .028, .07], blast ? [.9, .72, .36] : [.32 + beat * .5, .34 + beat * .4, .5], a);
      }
      lamp.intensity = U * U * (2.4 * k + 5 * beat + 5 * burst);
      flash.intensity = U * U * (3 * beat + 7 * burst);
    },
    motes(t, motes) {
      const k = seg(t, 120, 400) * (1 - seg(t, 1500, 1760));
      for (let n = 0; n < (LIGHT ? 60 : 120); n++) {                             // 台座から昇る電気の粒
        const born = 150 + H(n + 60) * 1150, q = seg(t, born, born + 380 + H(n + 61) * 300); if (q <= 0 || q >= 1) continue;
        const a = H(n + 62) * 6.283 + Math.sin(q * 9 + n) * .2, rr = U * (.7 + H(n + 63) * 1.7);
        motes.put(Math.cos(a) * rr, Math.sin(a) * rr, q * U * (.4 + H(n + 64) * 1.8), U * (.012 + H(n + 65) ** 2 * .042), n % 4 ? [3.2, 2.4, .7] : [2.4, 2.8, 3.4], Math.sin(q * Math.PI) * k);
      }
    },
  };
}

/* ---------- 地・昆虫族：すり鉢状に沈む乾いた大地・せり出して裂ける巨大な繭・殻の破片と胞子・中心へ走る盛り土と噴き上がり ----------
   6素材：メイン背景＝ひび割れてすり鉢に沈む大地と、夕闇の枯れ野の空／背景エフェクト＝土煙／メインオブジェクト＝召喚した札
          ／その横＝せり出して裂ける巨大な繭／サブ＝殻の破片と舞う胞子／メインエフェクト＝盛り土が中心へ走る → 噴き上がりと重い揺れ */
function witherSky(parent, U) {
  const u = { k: { value: 0 }, time: { value: 0 }, burst: { value: 0 } };
  const m = plane(U * 8, U * 3.4, u, UVV, `varying vec2 v; uniform float k, time, burst; ${NOISE}
    void main(){ float x = (v.x - .5) * 2.;
      vec3 col = mix(vec3(.66, .5, .12), vec3(.16, .17, .05), smoothstep(.1, .45, v.y)); col = mix(col, vec3(.035, .04, .03), smoothstep(.4, .8, v.y));
      col += vec3(.35, .5, .08) * smoothstep(.5, .85, fb(vec2(v.x * 6. + time * .4, v.y * 9. - time * .2))) * (1. - smoothstep(.2, .7, v.y));
      float hill = .1 + fb(vec2(v.x * 7., 3.)) * .12; float tree = step(.0, hill + .16 * step(.86, h2(vec2(floor(v.x * 70.), 1.))) * fb(vec2(v.x * 90., v.y * 30.)) - v.y);
      col = mix(col, vec3(.045, .03, .012) * (.8 + fb(v * vec2(70., 40.)) * .6), tree);
      col += vec3(.4, .45, .1) * burst;
      float al = k * (1. - smoothstep(.45, .98, v.y)) * (1. - smoothstep(.6, 1., abs(x))); if (al < .01) discard;
      gl_FragColor = vec4(col, al); }`, { side: THREE.DoubleSide });
  m.geometry.translate(0, U * 1.7, 0).rotateX(Math.PI / 2); m.renderOrder = -2.5; parent.add(m);
  return { m, u };
}
/* すり鉢の大地：円い網の目を沈める。下の面は丸い口からだけ見える */
function funnel(parent, U, map) {
  const R0 = 2.45 * U, hole = { value: 0 };
  const stop = new THREE.Mesh(new THREE.PlaneGeometry(U * 9, U * 9), new THREE.ShaderMaterial({ uniforms: { hole }, colorWrite: false,
    vertexShader: 'varying vec2 p; void main(){ p = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: 'varying vec2 p; uniform float hole; void main(){ if (length(p) < hole) discard; gl_FragColor = vec4(0.); }' }));
  stop.position.z = -.004; stop.renderOrder = -10; parent.add(stop);
  const geo = new THREE.RingGeometry(.001, R0, 96, 34), pos = geo.attributes.position, base = Float32Array.from(pos.array);
  const col = new Float32Array(pos.count * 3); geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  const m = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ map, vertexColors: true, roughness: .95, metalness: .02, emissive: 0x0c0702, envMapIntensity: .5, flatShading: true, transparent: true }));
  m.frustumCulled = false; m.renderOrder = -3; parent.add(m);
  return {
    m,
    set(depth, show, ripple, time) {
      hole.value = show > .01 ? R0 * .985 : 0; m.visible = show > .01; m.material.opacity = show;
      for (let i = 0; i < pos.count; i++) {
        const x = base[i * 3], y = base[i * 3 + 1], r = Math.hypot(x, y) / R0, a = Math.atan2(y, x);
        const n = H(Math.round(x * 60) * 13.1 + Math.round(y * 60) * 7.7) - .5;
        const bowl = -depth * U * 1.15 * Math.pow(Math.max(0, 1 - r / .84), 1.35);                  // すり鉢
        const terr = Math.sin(r * 24 - time * 9) * .085 * U * depth * (1 - r);                        // 流れ落ちる砂の段
        const lip = Math.exp(-(((r - .86) / .06) ** 2)) * U * (.14 + .1 * Math.sin(a * 11 + 2) + n * .16) * depth;
        const wave = Math.exp(-(((r - ripple) / .08) ** 2)) * U * .2 * (ripple < 1 ? 1 : 0) * clamp((r - .35) / .2);
        pos.setZ(i, U * .004 + bowl + terr + lip + wave + n * U * .02 * show);
        const under = 1 - clamp((r - .24) / .2);                                              // 札の下は暗く（札が土の色に溶けないように）
        const shade = clamp(1 + bowl / U * .85 + terr / U * 3 * depth + lip / U * .9 - under * .58, .13, 1.3); col[i * 3] = shade; col[i * 3 + 1] = shade * (.98 - .1 * (1 - shade)); col[i * 3 + 2] = shade * (.95 - .2 * (1 - shade));
      }
      pos.needsUpdate = true; col.fill; geo.attributes.color.needsUpdate = true; geo.computeVertexNormals();
    },
  };
}
const dryTex = () => canvasTex(512, 512, (x, w, h) => {
  x.fillStyle = '#9a7544'; x.fillRect(0, 0, w, h);
  for (let i = 0; i < 500; i++) { const r = x.createRadialGradient(0, 0, 0, 0, 0, 1); r.addColorStop(0, H(i) > .5 ? 'rgba(216,180,118,.5)' : 'rgba(60,38,16,.45)'); r.addColorStop(1, 'rgba(0,0,0,0)'); x.save(); x.translate(H(i + 1) * w, H(i + 2) * h); x.scale(5 + H(i + 3) * 34, 5 + H(i + 4) * 24); x.fillStyle = r; x.beginPath(); x.arc(0, 0, 1, 0, 6.3); x.fill(); x.restore(); }
  const N = 9, P = (i, j) => [i * w / N + (H(i * 31 + j) - .5) * 46, j * h / N + (H(i + j * 37) - .5) * 46];       // 干割れ
  x.strokeStyle = 'rgba(38,22,8,.85)'; x.lineCap = 'round';
  for (let i = 0; i <= N; i++) for (let j = 0; j <= N; j++) for (const [di, dj] of [[1, 0], [0, 1]]) { const a = P(i, j), b = P(i + di, j + dj); x.lineWidth = 2 + H(i * 5 + j * 3 + di) * 4; x.beginPath(); x.moveTo(...a); x.lineTo((a[0] + b[0]) / 2 + (H(i * 9 + j + di) - .5) * 24, (a[1] + b[1]) / 2 + (H(i + j * 9 + dj) - .5) * 24); x.lineTo(...b); x.stroke(); }
});
const silkTex = () => canvasTex(512, 512, (x, w, h) => {
  const g = x.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#d9d3bb'); g.addColorStop(1, '#8f8668'); x.fillStyle = g; x.fillRect(0, 0, w, h);
  for (let i = 0; i < 900; i++) { const y = H(i) * h, px = H(i + 1) * w - 120; x.strokeStyle = H(i + 2) > .45 ? 'rgba(255,253,238,.55)' : 'rgba(96,86,56,.4)'; x.lineWidth = .6 + H(i + 3) * 2.2; x.beginPath(); x.moveTo(px, y); x.bezierCurveTo(px + 70, y + (H(i + 4) - .5) * 90, px + 150, y + (H(i + 5) - .5) * 90, px + 240, y + (H(i + 6) - .5) * 130); x.stroke(); }
});
/* 繭：縦に裂ける6枚の殻と、中の光。原点＝根元 */
function cocoon(parent, U, shell, inner, glowMat) {
  const g = new THREE.Group(), prof = [[.04, 0], [.34, .14], [.6, .5], [.68, 1.0], [.6, 1.55], [.4, 2.0], [.16, 2.3], [.02, 2.4]];
  const petals = Array.from({ length: 6 }, (_, i) => {
    const phi = i / 6 * Math.PI * 2, span = Math.PI / 3 + .02;
    const geo = new THREE.LatheGeometry(prof.map(([r, y], j) => new THREE.Vector2(r * U, y * U)), 9, phi, span), p = geo.attributes.position;
    for (let k = 0; k < p.count; k++) { const x = p.getX(k), y = p.getY(k), z = p.getZ(k), f = 1 + .06 * Math.sin(y / U * 14 + Math.atan2(x, z) * 3) + (H(Math.round(x * 40) + Math.round(y * 40) * 7 + Math.round(z * 40) * 3) - .5) * .06; p.setXYZ(k, x * f, y, z * f); }
    geo.rotateX(Math.PI / 2); geo.computeVertexNormals();                                             // 高さ＝z
    const mid = phi + span / 2, dir = new THREE.Vector3(Math.sin(mid), -Math.cos(mid), 0);           // 殻の外向き
    const hinge = new THREE.Group(), out1 = new THREE.Mesh(geo, shell), in1 = new THREE.Mesh(geo, inner);
    hinge.position.set(dir.x * U * .08, dir.y * U * .08, 0); for (const m of [out1, in1]) { m.position.copy(hinge.position).negate(); hinge.add(m); }
    in1.scale.set(.96, .96, .99); g.add(hinge);
    return { hinge, axis: new THREE.Vector3(-dir.y, dir.x, 0), open: .24 + H(i + 4) * .34, delay: H(i + 9) * 90 };
  });
  const core = new THREE.Mesh(new THREE.IcosahedronGeometry(U * .3, 2), glowMat); core.position.z = U * 1.0; core.scale.set(1, 1, 1.9); g.add(core);
  parent.add(g);
  return { g, core, set(t, at) { for (const p of petals) p.hinge.quaternion.setFromAxisAngle(p.axis, out(seg(t, at + p.delay, at + 230 + p.delay)) * p.open); } };
}

function earthBug({ here, U, R, SLAM, deg }) {
  const dim = gloom(here, U * 7.5, '.04, .028, .008', .84);
  const sky = witherSky(here, U); sky.m.position.set(0, U * 2.6, 0);
  const dry = dryTex(), pit = funnel(here, U, dry);
  const silk = silkTex();
  const shell = rimLit(new THREE.MeshStandardMaterial({ map: silk, roughness: .55, metalness: .15, emissive: 0x4c4a34, envMapIntensity: .9 }), '.45, .55, .12');
  const flesh = new THREE.MeshStandardMaterial({ color: 0x4a3c1c, roughness: .55, metalness: .15, emissive: 0x181c02, side: THREE.BackSide });
  const sap = new THREE.MeshStandardMaterial({ color: 0xd8f04a, roughness: .3, metalness: .2, emissive: 0x86a80a, flatShading: true });
  const nests = [[0, 1.75, 1.32, 0], [-1.65, .45, .9, 1], [1.65, .4, .94, 2]].map(([x, y, s, i]) => ({ i, x: x * U, y: y * U, s, ...cocoon(here, U, shell, flesh, sap) }));
  const threadMat = new THREE.MeshStandardMaterial({ color: 0xece6cc, roughness: .5, emissive: 0x4a4630 });
  const threads = [[-.1, 1.5, 1.9, -1.9, 2.0], [.1, 1.5, 1.9, 1.9, 2.0], [-.45, 1.4, 1.2, -2.3, .5], [.45, 1.4, 1.2, 2.3, .5], [-.2, 1.2, .9, -1.2, .1], [.2, 1.2, .9, 1.2, .1], [0, 1.7, 2.2, 0, 2.7]].map(([x0, y0, z0, x1, y1], i) => {
    const a = new THREE.Vector3(x0 * U, y0 * U, z0 * U), b = new THREE.Vector3(x1 * U, y1 * U, U * .02), c = a.clone().lerp(b, .5); c.z -= U * .25;
    const m = new THREE.Mesh(new THREE.TubeGeometry(new THREE.QuadraticBezierCurve3(a, c, b), 24, U * .012, 5), threadMat); here.add(m); return m;
  });
  const clod = new THREE.MeshStandardMaterial({ map: rockTex('#8a6234', 'rgba(220,180,110,.55)'), roughness: .95, flatShading: true, emissive: 0x1a0e02, envMapIntensity: .5 });
  /* 盛り土：6本の筋。先頭が通ると土くれが持ち上がる */
  const NT = 6, NC = LIGHT ? 16 : 24, ridge = new THREE.InstancedMesh(new THREE.DodecahedronGeometry(1, 0), clod, NT * NC * 2), dummy = new THREE.Object3D();
  const NS = LIGHT ? 22 : 40, shards = new THREE.InstancedMesh(new THREE.SphereGeometry(U * .2, 7, 5, 0, 1.9, .7, 1.1), shell.clone(), NS); shards.material.side = THREE.DoubleSide;
  const NR = LIGHT ? 34 : 64, rocks = new THREE.InstancedMesh(new THREE.DodecahedronGeometry(1, 0), clod, NR);
  for (const m of [ridge, shards, rocks]) { m.frustumCulled = false; here.add(m); }
  const dust = puffs(here, LIGHT ? 52 : 94, deg);
  const lamp = new THREE.PointLight(0xc8e83a, 0, U * 7, 1.4); lamp.position.set(0, U * 1.1, U * 1.1); here.add(lamp);
  const flash = new THREE.PointLight(0xffd890, 0, U * 12, 1.3); flash.position.set(0, -U * 1.5, U * 1.7); here.add(flash);
  const SPLIT = 860, RUN = 780, HIT = SLAM - 40;

  return {
    rim: [1.0, 1.15, .25],
    dust: [[.34, .24, .1], [2.2, 2.4, .6]],
    lights: [0x8a7a52, 0xffe8b8],
    quakes: [[140, 5, 300], [SPLIT, 6, 240], [950, 3, 150], [1080, 4, 150], [HIT, 9, 360]],
    paint(t, time) {
      const k = io(seg(t, 0, 240)) * (1 - io(seg(t, 1510, 1790))), fade = 1 - io(seg(t, 1580, 1760));
      const depth = out(seg(t, 90, 560)) * (1 - io(seg(t, HIT - 30, HIT + 150))), burst = bump(t, HIT, HIT + 420), split = bump(t, SPLIT, SPLIT + 360);
      dim(k);
      sky.u.k.value = k; sky.u.time.value = time; sky.u.burst.value = Math.max(burst, split * .5); sky.m.visible = k > .004;
      pit.set(depth, io(seg(t, 30, 200)) * (1 - io(seg(t, 1470, 1740))), seg(t, HIT, HIT + 360) * 1.05, time);
      for (const n of nests) {
        const up = out(seg(t, 120 + n.i * 60, 520 + n.i * 60)), down = io(seg(t, 1360, 1690));
        n.g.visible = up > .01 && down < .99;
        n.g.position.set(n.x, n.y, lerp(-U * 2.6 * n.s, -U * .05, up) - down * U * 2.7 * n.s);
        const throb = 1 + Math.sin(t / 60 + n.i * 2) * .025 * seg(t, 420, SPLIT) * (1 - seg(t, SPLIT, SPLIT + 100));
        n.g.scale.set(n.s * throb, n.s * throb, n.s * (2 - throb)); n.g.rotation.set(-.06, Math.sin(t / 90 + n.i) * .03 * seg(t, 480, SPLIT), n.i * 1.7 + .26);
        n.set(t, SPLIT + n.i * 110); n.core.rotation.z = time * 2; n.core.scale.setScalar(.4 + .6 * seg(t, 500, SPLIT + n.i * 110) - .3 * seg(t, 1100, 1400)); n.core.scale.z *= 1.9;
      }
      for (const [i, m] of threads.entries()) m.visible = t > 430 + i * 25 && t < SPLIT + 60 + i * 30;
      for (let tr = 0; tr < NT; tr++) for (let c = 0; c < NC; c++) for (let j = 0; j < 2; j++) {
        const i = (tr * NC + c) * 2 + j, v = c / (NC - 1), r = lerp(2.85, .55, v) * U, a = tr / NT * 6.283 + .5 + v * 1.25 + Math.sin(v * 9 + tr) * .09;
        const at = RUN + v * 420 + tr * 12, up = out(seg(t, at, at + 90)), sag = 1 - .55 * seg(t, at + 120, at + 420), gone = io(seg(t, HIT + 60, HIT + 340)), s = up * sag * (1 - gone) * (.6 + H(i + 3) * .7);
        dummy.position.set(Math.cos(a) * r + (H(i + 1) - .5) * U * .2, Math.sin(a) * r + (H(i + 2) - .5) * U * .2, U * (.02 + .09 * s) - depth * U * 1.15 * Math.pow(Math.max(0, 1 - r / (2.45 * U) / .84), 1.35));
        dummy.rotation.set(i, i * 2 + up * 3, i * 3); dummy.scale.set(U * .15 * s, U * .13 * s, U * .12 * s); dummy.updateMatrix(); ridge.setMatrixAt(i, dummy.matrix);
      }
      ridge.instanceMatrix.needsUpdate = true;
      for (let i = 0; i < NS; i++) {                                              // 裂けた殻の破片
        const n = i % 3, born = SPLIT + n * 110 + H(i + 20) * 130, q = seg(t, born, born + 620 + H(i + 21) * 300), a = H(i + 22) * 6.283, v = U * (.5 + H(i + 23) * 1.5);
        dummy.position.set(nests[n].x + Math.cos(a) * v * out(q), nests[n].y + Math.sin(a) * v * out(q) * .7, U * (1.3 * nests[n].s + q * (2.2 + H(i + 24) * 2) - q * q * 3.4));
        dummy.rotation.set(q * 9 + i, q * 7 + i * 2, a); dummy.scale.setScalar(q > 0 && q < 1 ? nests[n].s * (.6 + H(i + 25)) * Math.min(1, (1 - q) * 4) * fade : 0); dummy.updateMatrix(); shards.setMatrixAt(i, dummy.matrix);
      }
      shards.instanceMatrix.needsUpdate = true;
      for (let i = 0; i < NR; i++) {                                              // 中心からの噴き上がり
        const born = HIT + H(i + 30) * 80, q = seg(t, born, born + 460 + H(i + 31) * 280), a = H(i + 32) * 6.283, r = U * (.8 + H(i + 33) * .4 + out(q) * (.5 + H(i + 36) * 1.4));
        dummy.position.set(Math.cos(a) * r, Math.sin(a) * r, U * (q * (3 + H(i + 34) * 4) - q * q * (3.2 + H(i + 34) * 4)));
        dummy.rotation.set(q * 7 + i, q * 5 + i * 2, i); dummy.scale.setScalar(q > 0 && q < 1 ? U * (.045 + H(i + 35) ** 2 * .14) * fade : 0); dummy.updateMatrix(); rocks.setMatrixAt(i, dummy.matrix);
      }
      rocks.instanceMatrix.needsUpdate = true;
      for (let n = 0; n < dust.n; n++) {
        if (n % 3 === 0) {                                                       // 噴き上がる土の柱
          const born = HIT + H(n + 510) * 90, q = seg(t, born, born + 460 + H(n + 511) * 300); if (q <= 0 || q >= 1) { dust.off(n); continue; }
          const a = H(n + 512) * 6.283, r = U * (1.05 + out(q) * (.7 + H(n + 513) * 1.1));
          dust.put(n, Math.cos(a) * r, Math.sin(a) * r * .9 + U * .25, .1 + out(q) * U * H(n + 514) * 1.6, U * (.6 + q * .9), Math.min(1, (1 - q) * 1.15) * .65 * fade, q * .8, [.1, .065, .025], [.72, .54, .26], a);
        } else {                                                                 // すり鉢のふちから流れる土煙
          const born = 60 + H(n + 500) * 950, q = seg(t, born, born + 620 + H(n + 501) * 360); if (q <= 0 || q >= 1) { dust.off(n); continue; }
          const a = H(n + 502) * 6.283 + q * .8, r = U * (1.9 - q * .5 + H(n + 503) * .9), front = Math.sin(a) < -.3;
          dust.put(n, Math.cos(a) * r, Math.sin(a) * r, .08 + out(q) * U * (front ? .3 : .3 + H(n + 504)), U * (.65 + q), Math.sin(q * Math.PI) * .55 * k, q * .7, [.06, .045, .018], [.5, .39, .18], a);
        }
      }
      lamp.intensity = U * U * (2 * k + 12 * split);
      flash.intensity = U * U * 14 * burst;
    },
    motes(t, motes) {
      const k = seg(t, 300, 600) * (1 - seg(t, 1500, 1760));
      for (let n = 0; n < (LIGHT ? 80 : 150); n++) {                             // 繭から漂う胞子
        const born = (n % 2 ? SPLIT : 220) + H(n + 60) * 560, q = seg(t, born, born + 560 + H(n + 61) * 320); if (q <= 0 || q >= 1) continue;
        const nest = nests[n % 3], a = H(n + 62) * 6.283 + q * 2.5, rr = U * (.2 + out(q) * (.5 + H(n + 63) * 1.3));
        motes.put(nest.x + Math.cos(a) * rr, nest.y + Math.sin(a) * rr * .7, U * (.3 + H(n + 64) * 1.7 * nest.s + q * .8), U * (.016 + H(n + 65) ** 2 * .055), n % 4 ? [1.8, 2.6, .4] : [2.8, 2.4, 1.0], Math.sin(q * Math.PI) * k);
      }
    },
  };
}

/* ---------- 地・獣戦士族：左右に開く赤土の峡谷・突き立つ大槍と鎖・赤い土煙と岩塊・三叉の爪痕が岩を裂く衝撃波 ----------
   6素材：メイン背景＝開く赤土の岩壁と、落日の空／背景エフェクト＝赤い土煙／メインオブジェクト＝召喚した札
          ／その横＝突き立つ大槍と鎖／サブ＝跳ねる岩塊と舞う火の粉／メインエフェクト＝三叉の爪痕が走って岩を裂く → 衝撃波と重い揺れ */
function redSky(parent, U) {
  const u = { k: { value: 0 }, time: { value: 0 }, burst: { value: 0 } };
  const m = plane(U * 8, U * 3.6, u, UVV, `varying vec2 v; uniform float k, time, burst; ${NOISE}
    void main(){ float x = (v.x - .5) * 2.;
      vec3 col = mix(vec3(1.15, .55, .14), vec3(.55, .09, .05), smoothstep(.12, .48, v.y)); col = mix(col, vec3(.08, .015, .05), smoothstep(.42, .85, v.y));
      float sun = length(vec2(x * 2.1, v.y - .3) * vec2(1., 1.9)); col = mix(col, vec3(1.3, .95, .42), 1. - smoothstep(.3, .33, sun)); col += vec3(.8, .3, .05) * exp(-sun * 3.) * (.6 + burst);
      float cl = smoothstep(.5, .8, fb(vec2(v.x * 4. + time * .35, v.y * 17.))); col *= 1. - cl * .42 * smoothstep(.15, .5, v.y);
      float far = .12 + floor(fb(vec2(v.x * 8., 4.)) * 6.) * .035; if (v.y < far) col = vec3(.2, .045, .025) * (.8 + fb(v * vec2(60., 40.)) * .5);
      float al = k * (1. - smoothstep(.5, .98, v.y)) * (1. - smoothstep(.6, 1., abs(x))); if (al < .01) discard;
      gl_FragColor = vec4(min(col, vec3(1.3)), al); }`, { side: THREE.DoubleSide });
  m.geometry.translate(0, U * 1.8, 0).rotateX(Math.PI / 2); m.renderOrder = -2.5; parent.add(m);
  return { m, u };
}
const strataTex = () => { const t = canvasTex(256, 512, (x, w, h) => {
  const COL = ['#8e3a22', '#a9502c', '#6e2a1a', '#bd6a36', '#7d3020', '#99432a'];
  let y = 0, i = 0; while (y < h) { const d = 14 + H(i) * 46; x.fillStyle = COL[Math.floor(H(i + 1) * COL.length)]; x.beginPath(); x.moveTo(0, y); for (let px = 0; px <= w; px += 32) x.lineTo(px, y + Math.sin(px / 40 + i) * 4); x.lineTo(w, y + d + 8); x.lineTo(0, y + d + 8); x.fill(); y += d; i++; }
  for (let j = 0; j < 2600; j++) { x.fillStyle = H(j + 50) > .5 ? 'rgba(255,200,150,.16)' : 'rgba(30,5,0,.34)'; x.fillRect(H(j + 51) * w, H(j + 52) * h, 2 + H(j + 53) * 3, 2); }
  x.strokeStyle = 'rgba(30,6,2,.55)'; for (let j = 0; j < 22; j++) { let px = H(j + 70) * w, py = H(j + 71) * h; x.lineWidth = 1 + H(j + 72) * 2.5; x.beginPath(); x.moveTo(px, py); for (let k = 0; k < 6; k++) { px += (H(j * 9 + k) - .5) * 24; py += 10 + H(j * 9 + k + 40) * 30; x.lineTo(px, py); } x.stroke(); }
}); t.wrapS = t.wrapT = THREE.RepeatWrapping; return t; };
/* 岩壁：角ばった柱を束ねる。局所の z＝高さ */
function cliff(parent, U, mat, side) {
  const g = new THREE.Group();
  [[0, 0, 2.9, .5], [.52, .28, 2.2, .42], [-.46, .34, 2.45, .4], [.1, .62, 3.3, .48], [.86, .02, 1.45, .36], [-.3, -.4, 1.5, .34], [.34, -.55, .85, .3], [-.62, -.7, .55, .26]].forEach(([x, y, h, r], i) => {
    const geo = new THREE.CylinderGeometry(r * U * .72, r * U, h * U, 7, 6).rotateX(Math.PI / 2).translate(0, 0, h * U / 2), p = geo.attributes.position;
    for (let k = 0; k < p.count; k++) { const px = p.getX(k), py = p.getY(k), pz = p.getZ(k), f = 1 + (H(Math.round(px * 50) * 3 + Math.round(py * 50) * 7 + Math.round(pz * 9) * 13 + i) - .5) * .34; p.setXY(k, px * f, py * f); }
    geo.computeVertexNormals();
    const m = new THREE.Mesh(geo, mat); m.position.set(side * x * U, y * U, -U * .05); m.rotation.z = i * 1.3; g.add(m);
  });
  parent.add(g); return g;
}
/* 爪の刃：三日月の赤い光。3本並べて、左上から右下へ裂く */
function talon(parent, U, off) {
  const N = 50, pos = [], uv = [], idx = [];
  for (let i = 0; i <= N; i++) {
    const v = i / N, s = Math.sin(v * Math.PI), x = U * (lerp(-2.6, 2.5, v) + off * .42), y = U * (lerp(1.5, -1.55, v) + s * .5 + off * .36), z = U * (lerp(2.3, .12, v) + s * .5), w = U * .34 * s ** .7;
    pos.push(x, y, z, x + w * .5, y + w * .7, z + w * .5); uv.push(v, 0, v, 1);
    if (i < N) idx.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2);
  }
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); geo.setIndex(idx);
  const u = { k: { value: 0 }, head: { value: 0 }, time: { value: 0 } };
  const m = new THREE.Mesh(geo, new THREE.ShaderMaterial({ uniforms: u, transparent: true, depthWrite: false, depthTest: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, vertexShader: UVV,
    fragmentShader: `varying vec2 v; uniform float k, head, time; ${NOISE}
      void main(){ float back = head - v.x; if (back < 0.) discard;
        float n = fb(vec2(v.x * 9. - time * 12., v.y * 7.)), core = exp(-pow((v.y - .5) * 5., 2.)), al = (core * 1.2 + (1. - abs(v.y - .5) * 2.) * smoothstep(.3, .7, n) * .7) * exp(-back * 1.7) * k; if (al < .01) discard;
        gl_FragColor = vec4(mix(vec3(1.0, .08, .02), vec3(1.6, 1.1, .6), core * exp(-back * 3.)), min(1., al)); }` }));
  m.renderOrder = 4.5; m.frustumCulled = false; parent.add(m);
  return { m, u };
}
/* 床に残る爪痕：3本の深い溝と赤い熱 */
function gouges(parent, U) {
  const u = { k: { value: 0 }, head: { value: 0 }, time: { value: 0 } };
  const m = plane(U * 6.4, U * 2.4, u, UVV, `varying vec2 v; uniform float k, head, time; ${NOISE}
    void main(){ if (v.x > head) discard; float end = sin(clamp(v.x, 0., 1.) * 3.14159), al = 0.; vec3 col = vec3(0.);
      for (int i = 0; i < 3; i++) { float fi = float(i) - 1.;
        float y = v.y - .5 - fi * .27 + (n2(vec2(v.x * 24., fi * 7.)) - .5) * .07 + (n2(vec2(v.x * 66., fi)) - .5) * .025;
        float w = .06 * pow(end, .6) * (.55 + n2(vec2(v.x * 13., fi * 3.))) * step(.02, end), d = abs(y) - w;
        if (d < 0.) { col = mix(vec3(1.5, .5, .08), vec3(.05, .008, .0), smoothstep(-w * .9, 0., d)); al = 1.; }
        else { float g = exp(-d * 30.) * end * (.7 + .4 * n2(vec2(v.x * 30. - time * 8., fi))); if (g > al) { al = g; col = vec3(1.1, .2, .02); } } }
      float mid = smoothstep(.07, .17, abs(v.x - .5));                                   // 札の下は裂け目を見せない
      al *= k * max(mid, .15); if (al < .01) discard; gl_FragColor = vec4(col, al); }`);
  m.rotation.z = Math.atan2(-3.05, 5.1); m.position.z = U * .03; m.renderOrder = .5; parent.add(m);
  return { m, u };
}

function earthBeast({ here, U, R, SLAM, deg }) {
  mask(here, U * 9);
  const dim = gloom(here, U * 7.5, '.05, .012, .006', .84);
  const sky = redSky(here, U); sky.m.position.set(0, U * 2.55, 0);
  const ground = crackGround(here, R * 1.08, { dark: [.075, .02, .008], glow: [.7, .12, .02], hot: [1.15, .55, .15], strength: .8 });
  const red = new THREE.MeshStandardMaterial({ map: strataTex(), roughness: .92, metalness: .03, emissive: 0x1c0602, flatShading: true, envMapIntensity: .55 });
  const walls = [-1, 1].map(s => ({ s, g: cliff(here, U, red, s) }));
  const rock = new THREE.MeshStandardMaterial({ map: rockTex('#8c432a', 'rgba(230,150,100,.5)'), roughness: .9, flatShading: true, emissive: 0x180602 });
  const floorUp = slabs(here, U, rock);
  const bone = new THREE.MeshStandardMaterial({ color: 0xe6d3ae, roughness: .45, metalness: .2, emissive: 0x241806 });
  const steel = rimLit(new THREE.MeshStandardMaterial({ color: 0xc9bfb8, metalness: .9, roughness: .3, envMapIntensity: 1.8, emissive: 0x160c08 }), '1.0, .35, .1');
  const bronze = new THREE.MeshStandardMaterial({ color: 0xc8843a, metalness: .9, roughness: .3, envMapIntensity: 1.7, emissive: 0x1e0c00 });
  const wood = new THREE.MeshStandardMaterial({ color: 0x4a2414, roughness: .7, metalness: .15 });
  const iron = new THREE.MeshStandardMaterial({ color: 0x6a5c58, metalness: .9, roughness: .38, emissive: 0x100806, envMapIntensity: 1.6 });
  const spears = [[-1.35, .55, .3, -.06], [1.35, .55, -.3, -.06], [-1.15, -.95, .34, .2], [1.18, -.98, -.34, .2]].map(([x, y, ry, rx], i) => {
    const s = i < 2 ? 1.55 : .95, g = spear(here, U * s, steel, bronze, wood);
    const tuft = new THREE.Mesh(new THREE.ConeGeometry(U * .1, U * .34, 9, 1, true).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0xb01818, roughness: .8, side: THREE.DoubleSide, emissive: 0x3a0202, flatShading: true })); tuft.position.z = U * s * .5; g.add(tuft);
    for (const k of [-1, 1]) { const fang = new THREE.Mesh(new THREE.ConeGeometry(U * .045 * s, U * .3 * s, 8), bone); fang.position.set(k * U * .12 * s, 0, U * s * .38); fang.rotation.set(Math.PI / 2, -k * 2.5, 0); g.add(fang); }
    return { g, x: x * U, y: y * U, ry, rx, at: 380 + i * 110, s, i };
  });
  const NL = LIGHT ? 18 : 26, links = new THREE.InstancedMesh(new THREE.TorusGeometry(U * .072, U * .022, 6, 14), iron, NL * 2), dummy = new THREE.Object3D();
  const CHAINS = [[spears[0], spears[2]], [spears[1], spears[3]]];                 // 札の前は横切らせない
  const talons = [-1, 0, 1].map(o => talon(here, U, o)), marks = gouges(here, U);
  const NR = LIGHT ? 30 : 56, chips = new THREE.InstancedMesh(new THREE.DodecahedronGeometry(1, 0), rock, NR);
  links.frustumCulled = chips.frustumCulled = false; here.add(links, chips);
  const dust = puffs(here, LIGHT ? 50 : 90, deg);
  const lamp = new THREE.PointLight(0xff4a14, 0, U * 8, 1.4); lamp.position.set(0, U * .2, U * .8); here.add(lamp);
  const flash = new THREE.PointLight(0xffb060, 0, U * 12, 1.3); flash.position.set(0, -U * 1.5, U * 1.7); here.add(flash);
  const RIP = SLAM - 90;
  const tip = new THREE.Vector3(), a = new THREE.Vector3(), b = new THREE.Vector3();

  return {
    rim: [1.7, .7, .18],
    dust: [[.3, .08, .03], [2.8, 1.1, .3]],
    lights: [0x9a5a44, 0xffd2a0],
    quakes: [[150, 6, 320], ...spears.map(s => [s.at, 4, 140]), [RIP + 110, 9, 340]],
    paint(t, time) {
      const k = io(seg(t, 0, 240)) * (1 - io(seg(t, 1500, 1790))), fade = 1 - io(seg(t, 1580, 1760));
      const burst = bump(t, RIP, RIP + 440);
      dim(k);
      sky.u.k.value = k; sky.u.time.value = time; sky.u.burst.value = burst; sky.m.visible = k > .004;
      ground.u.k.value = k; ground.u.cr.value = out(seg(t, 80, 440)) * (1 - io(seg(t, 1500, 1760))); ground.u.time.value = time; ground.u.burst.value = burst; ground.m.visible = k > .004;
      floorUp(t, 160, 1400, SLAM);
      for (const w of walls) {                                                  // 閉じていた岩壁が左右へ開く
        const up = out(seg(t, 40, 330)), open = io(seg(t, 230, 760)), down = io(seg(t, 1400, 1740));
        w.g.visible = up > .01 && down < .99;
        w.g.position.set(w.s * U * lerp(.72, 2.3, open), U * 1.55, -U * 3.4 * (1 - up * (1 - down)));
      }
      for (const s of spears) {
        const p = seg(t, s.at - 200, s.at), land = t - s.at, gone = io(seg(t, 1420 + s.i * 15, 1700 + s.i * 15)), wob = land > 0 ? Math.exp(-land / 120) * Math.sin(land / 21) * .11 : 0;
        s.g.visible = p > 0 && gone < .99;
        s.g.position.set(s.x * (1 + (1 - inn(p)) * .2), s.y, lerp(U * 4.2, -U * .12, p * p) - gone * U * 3);
        s.g.rotation.set(s.rx + wob * .6, s.ry + wob, 0); s.g.updateMatrix();
      }
      CHAINS.forEach(([p, q], c) => {
        const on = seg(t, q.at + 20, q.at + 200) * (1 - io(seg(t, 1400, 1600)));
        a.set(0, 0, U * p.s * 1.7).applyMatrix4(p.g.matrix); b.set(0, 0, U * q.s * 1.7).applyMatrix4(q.g.matrix);
        for (let i = 0; i < NL; i++) {
          const v = (i + .5) / NL, sag = Math.sin(v * Math.PI) * (U * .55 + Math.sin(t / 90 + c) * U * .05);
          tip.lerpVectors(a, b, v); tip.z = Math.max(U * .05, tip.z - sag);
          dummy.position.copy(tip); dummy.rotation.set(0, 0, Math.atan2(b.y - a.y, b.x - a.x)); dummy.rotateX(i % 2 ? Math.PI / 2 : 0); dummy.rotateY((i % 2) * .2);
          dummy.scale.set(v < on ? 1.35 : 0, v < on ? 1 : 0, v < on ? 1 : 0); dummy.updateMatrix(); links.setMatrixAt(c * NL + i, dummy.matrix);
        }
      });
      links.instanceMatrix.needsUpdate = true;
      talons.forEach((c, i) => { const at = RIP + i * 26; c.u.head.value = out(seg(t, at, at + 140)) * 1.25; c.u.k.value = t > at && t < at + 460 ? 1 - seg(t, at + 200, at + 460) : 0; c.u.time.value = time; c.m.visible = c.u.k.value > .01; });
      marks.u.head.value = out(seg(t, RIP + 50, RIP + 210)); marks.u.k.value = t > RIP + 50 ? 1 - io(seg(t, 1500, 1760)) : 0; marks.u.time.value = time; marks.m.visible = marks.u.k.value > .01;
      for (let i = 0; i < NR; i++) {
        const born = (i % 2 ? RIP + 80 : 240) + H(i + 30) * 160, q = seg(t, born, born + 480 + H(i + 31) * 320), an = H(i + 32) * 6.283, r = U * (.9 + H(i + 33) * .8 + out(q) * .9);
        dummy.position.set(Math.cos(an) * r, Math.sin(an) * r, U * (q * (2.2 + H(i + 34) * 3) - q * q * (2.4 + H(i + 34) * 3)));
        dummy.rotation.set(q * 7 + i, q * 5 + i * 2, i); dummy.scale.setScalar(q > 0 && q < 1 ? U * (.045 + H(i + 35) ** 2 * .15) * fade : 0); dummy.updateMatrix(); chips.setMatrixAt(i, dummy.matrix);
      }
      chips.instanceMatrix.needsUpdate = true;
      for (let n = 0; n < dust.n; n++) {
        if (n % 3) {                                                             // 峡谷を吹く赤い土煙
          const born = 40 + H(n + 500) * 1050, q = seg(t, born, born + 560 + H(n + 501) * 380); if (q <= 0 || q >= 1) { dust.off(n); continue; }
          const lane = (H(n + 502) - .4) * U * 4.2, x = lerp(-2.7, 2.7, (H(n + 503) * .55 + q * .55) % 1) * U;
          dust.put(n, x, lane + Math.sin(q * 5 + n) * U * .12, .06 + H(n + 504) ** 2 * U * .6, U * (.8 + H(n + 505) * 1.1), Math.sin(q * Math.PI) * .55 * k, q * .7, [.09, .022, .01], [.66, .24, .1], (H(n + 506) - .5) * .8);
        } else {                                                                 // 爪痕の衝撃波
          const born = (n % 2 ? RIP + 100 : 230) + H(n + 510) * 70, q = seg(t, born, born + 480 + H(n + 511) * 260); if (q <= 0 || q >= 1) { dust.off(n); continue; }
          const an = H(n + 512) * 6.283, r = U * (1.0 + out(q) * (.9 + H(n + 513) * 1.1));
          dust.put(n, Math.cos(an) * r, Math.sin(an) * r, .08 + out(q) * U * H(n + 514) * .7, U * (.6 + q), Math.min(1, (1 - q) * 1.15) * .75 * fade, q * .8, [.16, .045, .015], [1.0, .45, .2], an);
        }
      }
      lamp.intensity = U * U * (5 * k + 10 * burst);
      flash.intensity = 18 * U * U * burst;
    },
    motes(t, motes) {
      for (const s of spears) { const q = seg(t, s.at, s.at + 260); if (q <= 0 || q >= 1) continue;
        for (let n = 0; n < (LIGHT ? 7 : 12); n++) { const an = H(n + s.i * 31) * 6.283, v = U * (.15 + H(n + s.i * 31 + 1) * .6);
          motes.put(s.x + Math.cos(an) * v * q, s.y + Math.sin(an) * v * q, .03 + U * (q * (1 + H(n + s.i) * 1.2) - q * q * 1.6), U * .045, [3.4, 1.6, .5], 1 - q); } }
      const k = seg(t, 120, 400) * (1 - seg(t, 1450, 1750));
      for (let n = 0; n < (LIGHT ? 60 : 110); n++) {                            // 地割れから舞う火の粉
        const born = 150 + H(n + 60) * 1100, q = seg(t, born, born + 520 + H(n + 61) * 320); if (q <= 0 || q >= 1) continue;
        const an = H(n + 62) * 6.283, rr = U * (.7 + H(n + 63) * 1.4);
        motes.put(Math.cos(an) * rr + q * U * .5, Math.sin(an) * rr, out(q) * U * (.3 + H(n + 64) * 1.7), U * (.012 + H(n + 65) ** 2 * .05), n % 3 ? [3, .9, .15] : [3.2, 2.0, .7], Math.sin(q * Math.PI) * k);
      }
    },
  };
}

/* ---------- 地・獣族：風の渡る草原が盛り上がる・色鮮やかな飾り羽の渦・草の葉と花びらと綿毛・緑の突風が渦を巻いて開く ----------
   6素材：メイン背景＝盛り上がる草原の丘と、青い空と遠い山／背景エフェクト＝草の上を渡る風と土煙／メインオブジェクト＝召喚した札
          ／その横＝飾り羽の渦／サブ＝舞う草の葉・花びら・綿毛／メインエフェクト＝緑の突風が渦を巻き、叩きつけで開いて草原がなびく */
function meadowSky(parent, U) {
  const u = { k: { value: 0 }, time: { value: 0 }, burst: { value: 0 } };
  const m = plane(U * 8, U * 3.6, u, UVV, `varying vec2 v; uniform float k, time, burst; ${NOISE}
    void main(){ float x = (v.x - .5) * 2.;
      vec3 col = mix(vec3(.82, .97, .86), vec3(.18, .5, .9), smoothstep(.15, .62, v.y));
      float cl = smoothstep(.48, .78, fb(vec2(v.x * 5. + time * .5, v.y * 8.)) * .7 + fb(vec2(v.x * 13. + time, v.y * 18.)) * .35); col = mix(col, vec3(1.02, 1.02, .98), cl * smoothstep(.2, .35, v.y));
      float far = .17 + sin(v.x * 11. + 1.) * .035 + fb(vec2(v.x * 8., 2.)) * .07; if (v.y < far) col = mix(vec3(.2, .46, .46), vec3(.42, .68, .6), smoothstep(far - .1, far, v.y));
      float near = .09 + sin(v.x * 7. + 4.) * .03 + fb(vec2(v.x * 13. + 5., 6.)) * .045; if (v.y < near) col = vec3(.1, .34, .1) * (.8 + fb(v * vec2(90., 50.)) * .6);
      col += vec3(.2, .4, .15) * burst;
      float al = k * (1. - smoothstep(.55, .98, v.y)) * (1. - smoothstep(.6, 1., abs(x))); if (al < .01) discard;
      gl_FragColor = vec4(min(col, vec3(1.1)), al); }`, { side: THREE.DoubleSide });
  m.geometry.translate(0, U * 1.8, 0).rotateX(Math.PI / 2); m.renderOrder = -2.5; parent.add(m);
  return { m, u };
}
/* 丘：中心は平らな輪の大地。外側ほど盛り上がる */
function knoll(parent, U) {
  const map = canvasTex(512, 512, (x, w, h) => {
    x.fillStyle = '#3f7a24'; x.fillRect(0, 0, w, h);
    for (let i = 0; i < 700; i++) { const r = x.createRadialGradient(0, 0, 0, 0, 0, 1); r.addColorStop(0, H(i) > .55 ? 'rgba(160,210,70,.5)' : H(i) > .2 ? 'rgba(16,60,16,.5)' : 'rgba(150,110,50,.4)'); r.addColorStop(1, 'rgba(0,0,0,0)'); x.save(); x.translate(H(i + 1) * w, H(i + 2) * h); x.scale(3 + H(i + 3) * 22, 3 + H(i + 4) * 22); x.fillStyle = r; x.beginPath(); x.arc(0, 0, 1, 0, 6.3); x.fill(); x.restore(); }
    x.lineCap = 'round'; for (let i = 0; i < 5000; i++) { x.strokeStyle = H(i + 9) > .5 ? 'rgba(190,235,90,.5)' : 'rgba(20,70,20,.6)'; x.lineWidth = 1.4; const px = H(i + 10) * w, py = H(i + 11) * h; x.beginPath(); x.moveTo(px, py); x.lineTo(px + (H(i + 12) - .5) * 6, py - 4 - H(i + 13) * 8); x.stroke(); }
    for (let i = 0; i < 170; i++) { x.fillStyle = ['#fff6d8', '#ffd23a', '#ff8fb8', '#ffffff'][i % 4]; x.beginPath(); x.arc(H(i + 300) * w, H(i + 301) * h, 1.6 + H(i + 302) * 2.2, 0, 6.3); x.fill(); }
    const sh = x.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w * .2); sh.addColorStop(0, 'rgba(4,20,6,.82)'); sh.addColorStop(.55, 'rgba(4,20,6,.6)'); sh.addColorStop(1, 'rgba(4,20,6,0)'); x.fillStyle = sh; x.fillRect(0, 0, w, h);   // 札の下は暗く
    x.globalCompositeOperation = 'destination-in';
    const e = x.createRadialGradient(w / 2, h / 2, w * .36, w / 2, h / 2, w * .5); e.addColorStop(0, '#000'); e.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = e; x.fillRect(0, 0, w, h);
  });
  const R0 = 2.5 * U, geo = new THREE.RingGeometry(.001, R0, 80, 26), pos = geo.attributes.position, base = Float32Array.from(pos.array);
  const m = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ map, roughness: .9, metalness: 0, emissive: 0x081404, envMapIntensity: .5, transparent: true }));
  m.renderOrder = -3; m.frustumCulled = false; parent.add(m);
  const height = (x, y, up) => { const r = Math.hypot(x, y) / U; return up * U * (clamp((r - 1.15) / .8) ** 1.5 * (.78 + .3 * Math.sin(Math.atan2(y, x) * 5 + 1)) * (1 - clamp((r - 2.15) / .35))) * (y < -U * .7 ? .35 : 1); };
  return {
    height,
    set(up, show) {
      m.visible = show > .01; m.material.opacity = show;
      for (let i = 0; i < pos.count; i++) pos.setZ(i, U * .003 + height(base[i * 3], base[i * 3 + 1], up));
      pos.needsUpdate = true; geo.computeVertexNormals();
    },
  };
}
/* 草の一株：先の細い葉を3枚。局所の z＝上 */
function tuftGeo(U) {
  const pos = [], col = [], idx = [];
  [[-.05, 0, -.45, .9], [.01, .03, .1, 1.1], [.06, -.02, .5, .8]].forEach(([ox, oy, lean, len], b) => {
    const n = pos.length / 3;
    for (let i = 0; i <= 4; i++) { const v = i / 4, w = .032 * (1 - v) + .002, x = ox + lean * v * v * .22, z = v * len * .3; pos.push((x - w) * U, oy * U, z * U, (x + w) * U, oy * U, z * U); const c = [.07 + v * .55, .24 + v * .66, .04 + v * .1]; col.push(...c, ...c); if (i < 4) idx.push(n + i * 2, n + i * 2 + 1, n + i * 2 + 2, n + i * 2 + 1, n + i * 2 + 3, n + i * 2 + 2); }
  });
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); geo.setIndex(idx); geo.computeVertexNormals(); return geo;
}
/* 飾り羽の絵：白地に濃淡の軸と、先の目玉模様（色は株ごとにかける） */
const plumeTex = () => canvasTex(128, 320, (x, w, h) => {
  const g = x.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#ffffff'); g.addColorStop(.55, '#e8e8e8'); g.addColorStop(1, '#9a9a9a'); x.fillStyle = g;
  x.beginPath(); x.moveTo(w / 2, 4); x.bezierCurveTo(w * 1.02, h * .16, w * .9, h * .58, w * .55, h * .88); x.lineTo(w * .45, h * .88); x.bezierCurveTo(w * .1, h * .58, w * -.02, h * .16, w / 2, 4); x.fill();
  x.globalCompositeOperation = 'source-atop';
  for (let i = 0; i < 80; i++) { const y = 10 + i * 3.4; x.strokeStyle = i % 3 ? 'rgba(0,0,0,.2)' : 'rgba(255,255,255,.7)'; x.lineWidth = 1.5; for (const s of [-1, 1]) { x.beginPath(); x.moveTo(w / 2, y + 26); x.quadraticCurveTo(w / 2 + s * w * .24, y + 8, w / 2 + s * w * .52, y - 8); x.stroke(); } }
  for (const [r, c] of [[34, '#ffe9a0'], [25, '#26365a'], [15, '#7fe6ff'], [7, '#10142a']]) { x.fillStyle = c; x.beginPath(); x.ellipse(w / 2, h * .22, r, r * 1.25, 0, 0, 6.3); x.fill(); }
  x.globalCompositeOperation = 'source-over'; x.strokeStyle = '#fff4d0'; x.lineCap = 'round'; x.lineWidth = 5; x.beginPath(); x.moveTo(w / 2, 70); x.quadraticCurveTo(w * .55, h * .66, w / 2, h - 4); x.stroke();
});
/* 緑の突風：渦を巻く帯 */
function gust(parent, U, i, n) {
  const N = 90, pos = [], uv = [], idx = [];
  for (let k = 0; k <= N; k++) {
    const v = k / N, a = v * 6.6 + i / n * 6.283, r = U * (.95 + v * .75 + .08 * Math.sin(v * 9 + i)), z = U * (.08 + v * 2.2), w = U * .36 * Math.sin(v * Math.PI);
    pos.push(Math.cos(a) * r, Math.sin(a) * r * .8, z - w, Math.cos(a) * r, Math.sin(a) * r * .8, z + w); uv.push(v, 0, v, 1);
    if (k < N) idx.push(k * 2, k * 2 + 1, k * 2 + 2, k * 2 + 1, k * 2 + 3, k * 2 + 2);
  }
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); geo.setIndex(idx);
  const u = { k: { value: 0 }, head: { value: 0 }, time: { value: 0 }, seed: { value: i * 4.1 } };
  const m = new THREE.Mesh(geo, new THREE.ShaderMaterial({ uniforms: u, transparent: true, depthWrite: false, side: THREE.DoubleSide, vertexShader: UVV,
    fragmentShader: `varying vec2 v; uniform float k, head, time, seed; ${NOISE}
      void main(){ float back = head - v.x; if (back < 0.) discard;
        float n = fb(vec2(v.x * 12. - time * 8. + seed, v.y * 3.2)), al = exp(-back * 1.0) * smoothstep(0., .34, .5 - abs(v.y - .5) + (n - .5) * .4) * smoothstep(.22, .62, n + .12) * k * 1.3; if (al < .01) discard;
        gl_FragColor = vec4(mix(vec3(.14, .66, .24), vec3(.85, 1.15, .7), smoothstep(.45, .85, n)) + vec3(.4) * exp(-back * 16.), min(1., al)); }` }));
  m.renderOrder = 2.5; m.frustumCulled = false; parent.add(m);
  return { m, u };
}

function earthFang({ here, U, R, SLAM, deg }) {
  mask(here, U * 9);
  const dim = gloom(here, U * 7.5, '.008, .04, .02', .78);
  const sky = meadowSky(here, U); sky.m.position.set(0, U * 2.6, 0);
  const hill = knoll(here, U);
  const NG = LIGHT ? 520 : 950, grass = new THREE.InstancedMesh(tuftGeo(U), new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: .8, emissive: 0x0c2004, envMapIntensity: .6 }), NG), dummy = new THREE.Object3D();
  const blades = Array.from({ length: NG }, (_, i) => { const a = H(i + 11) * 6.283, r = .84 + Math.sqrt(H(i + 12)) * 1.6; return { a, r, x: Math.cos(a) * r * U, y: Math.sin(a) * r * U, s: (.65 + H(i + 13) * .7) * (Math.sin(a) < -.3 ? (r < 1.5 ? .34 : .55) : 1), turn: H(i + 14) * 6.283 }; });
  const plumeMat = new THREE.MeshStandardMaterial({ map: plumeTex(), alphaTest: .5, side: THREE.DoubleSide, roughness: .45, metalness: .25, envMapIntensity: 1.3, emissive: 0x222222 });
  const NP = LIGHT ? 33 : 54, plumes = new THREE.InstancedMesh(featherGeo(U), plumeMat, NP), PLUME = [0xff3c3c, 0xff9a1e, 0xffd830, 0x2fd46a, 0x22b8ff, 0x7a5cff, 0xff48b0], color = new THREE.Color();
  for (let i = 0; i < NP; i++) plumes.setColorAt(i, color.setHex(PLUME[i % PLUME.length]));
  const petalShape = new THREE.Shape(); petalShape.moveTo(0, -.5); petalShape.bezierCurveTo(.46, -.2, .42, .42, .1, .5); petalShape.lineTo(0, .36); petalShape.lineTo(-.1, .5); petalShape.bezierCurveTo(-.42, .42, -.46, -.2, 0, -.5);
  const petalGeo = new THREE.ShapeGeometry(petalShape, 8), pp = petalGeo.attributes.position; for (let i = 0; i < pp.count; i++) pp.setZ(i, pp.getX(i) ** 2 * .7 + pp.getY(i) ** 2 * .25); petalGeo.computeVertexNormals(); petalGeo.scale(U * .13, U * .15, U * .13);
  const NF = LIGHT ? 50 : 90, petals = new THREE.InstancedMesh(petalGeo, new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, roughness: .6, emissive: 0x3a2a2a }), NF);
  for (let i = 0; i < NF; i++) petals.setColorAt(i, color.setHex([0xffc0d8, 0xffffff, 0xffe060, 0x9ae04a, 0xff7aa8][i % 5]));
  for (const m of [grass, plumes, petals]) { m.frustumCulled = false; here.add(m); }
  const NW = LIGHT ? 3 : 4, gusts = Array.from({ length: NW }, (_, i) => gust(here, U, i, NW));
  const dust = puffs(here, LIGHT ? 30 : 54, deg);
  const lamp = new THREE.PointLight(0x9cff70, 0, U * 8, 1.4); lamp.position.set(0, U * .2, U * 1.0); here.add(lamp);
  const flash = new THREE.PointLight(0xfffbe0, 0, U * 12, 1.3); flash.position.set(0, -U * 1.5, U * 1.7); here.add(flash);
  const OPEN = SLAM - 30;

  return {
    rim: [.55, 1.35, .45],
    dust: [[.2, .45, .12], [1.8, 2.8, .9]],
    lights: [0x7fa878, 0xfff6d8],
    quakes: [[200, 4, 260], [OPEN, 6, 300]],
    paint(t, time) {
      const k = io(seg(t, 0, 240)) * (1 - io(seg(t, 1500, 1790))), fade = 1 - io(seg(t, 1580, 1760));
      const burst = bump(t, OPEN, OPEN + 440), up = out(seg(t, 80, 520)) * (1 - io(seg(t, 1420, 1720))), show = io(seg(t, 30, 260)) * (1 - io(seg(t, 1500, 1760)));
      const wave = seg(t, OPEN, OPEN + 380) * 2.9, vortex = io(seg(t, 260, 700));
      dim(k);
      sky.u.k.value = k; sky.u.time.value = time; sky.u.burst.value = burst; sky.m.visible = k > .004;
      hill.set(up, show);
      blades.forEach((b, i) => {                                                 // 草：風の波になびき、突風で外へ倒れる
        const grow = out(seg(t, 90 + b.r * 120, 380 + b.r * 120)) * (1 - io(seg(t, 1400 + (2.5 - b.r) * 60, 1680 + (2.5 - b.r) * 40)));
        const sway = Math.sin(t / 150 - b.x / U * 2.4 - b.y / U) * .22 + Math.sin(t / 67 + i) * .06, blow = Math.exp(-(((b.r - wave) / .28) ** 2)) * (t > OPEN ? 1.15 : 0) + .28 * vortex * (1 - seg(t, OPEN, OPEN + 200));
        const bx = Math.cos(b.a), by = Math.sin(b.a), swirl = vortex * (1 - seg(t, OPEN, OPEN + 120));
        dummy.position.set(b.x, b.y, hill.height(b.x, b.y, up));
        dummy.rotation.set(-(by * (1 - swirl) + bx * swirl) * blow, sway + (bx * (1 - swirl) - by * swirl) * blow, b.turn * .25);
        dummy.scale.setScalar(grow * b.s); dummy.updateMatrix(); grass.setMatrixAt(i, dummy.matrix);
      });
      grass.instanceMatrix.needsUpdate = true;
      for (let i = 0; i < NP; i++) {                                             // 飾り羽の渦：2段の輪になって昇り、叩きつけで開く
        const born = 200 + H(i + 20) * 420, q = seg(t, born, born + 1100), lane = i % 3, open = out(seg(t, OPEN - 60, OPEN + 220));
        const a = i / NP * 6.283 * 3 + time * (4.2 - lane * .5), r = U * (1.3 + lane * .28 - .25 * Math.sin(seg(t, 700, OPEN) * Math.PI) + open * 2.3);
        dummy.position.set(Math.cos(a) * r, Math.sin(a) * r * .78, U * (.15 + out(seg(q, 0, .7)) * (.35 + lane * .7) + Math.sin(a * 2 + i) * .15 + open * (.3 + H(i + 21) * .8)));
        dummy.rotation.set(Math.PI / 2 - .5, Math.sin(a) * .5 + .9 * Math.cos(a), 0); dummy.rotateZ(Math.sin(time * 7 + i) * .25 + (Math.cos(a) > 0 ? -.5 : .5));
        const ps = q > 0 ? (1.5 + H(i + 22) * .8) * Math.min(1, q * 6) * (1 - seg(t, OPEN + 120, OPEN + 380)) * (Math.sin(a) < -.35 ? 1 - seg(t, OPEN - 140, OPEN) : 1) : 0;    // 着地の瞬間は手前を空ける dummy.scale.set(ps * 1.3, ps, ps); dummy.updateMatrix(); plumes.setMatrixAt(i, dummy.matrix);
      }
      plumes.instanceMatrix.needsUpdate = true;
      for (let i = 0; i < NF; i++) {
        const born = 150 + H(i + 40) * 950, q = seg(t, born, born + 620 + H(i + 41) * 420), a = H(i + 42) * 6.283 + q * 5.5, r = U * (.95 + H(i + 43) * 1.3 + out(seg(t, OPEN, OPEN + 420)) * 1.2);
        dummy.position.set(Math.cos(a) * r, Math.sin(a) * r * .8, U * (.1 + out(q) * (.3 + H(i + 44) * 2)));
        dummy.rotation.set(time * (5 + H(i) * 6) + i, time * 4 + i * 2, a); dummy.scale.setScalar(q > 0 && q < 1 ? (.7 + H(i + 45) * .7) * Math.min(1, q * 7, (1 - q) * 5) * fade : 0); dummy.updateMatrix(); petals.setMatrixAt(i, dummy.matrix);
      }
      petals.instanceMatrix.needsUpdate = true;
      gusts.forEach(({ m, u }, i) => { const open = out(seg(t, OPEN, OPEN + 420)); u.head.value = lerp(0, 1.45, out(seg(t, 240 + i * 60, 1050 + i * 40))); u.k.value = seg(t, 240, 400) * (1 - io(seg(t, OPEN + 100, OPEN + 420))); u.time.value = time; m.rotation.z = time * 5.2; m.scale.set(1 + open * 1.1, 1 + open * 1.1, 1 - open * .35); m.visible = u.k.value > .01; });
      for (let n = 0; n < dust.n; n++) {
        const blast = n % 2 === 0, born = blast ? OPEN + H(n + 510) * 80 : 60 + H(n + 500) * 950, q = seg(t, born, born + 500 + H(n + 501) * 300);
        if (q <= 0 || q >= 1) { dust.off(n); continue; }
        const a = H(n + 502) * 6.283 + (blast ? 0 : q * 2.4), r = U * (blast ? .95 + out(q) * (1 + H(n + 513)) : 1.4 + H(n + 503));
        dust.put(n, Math.cos(a) * r, Math.sin(a) * r, .1 + out(q) * U * H(n + 504) * .6, U * (.6 + q * .9), (blast ? Math.min(1, (1 - q) * 1.15) * .5 : Math.sin(q * Math.PI) * .34) * fade * k, q * .7, [.14, .3, .08], [.78, .92, .56], a);
      }
      lamp.intensity = U * U * (3 * k + 7 * burst);
      flash.intensity = 16 * U * U * burst;
    },
    motes(t, motes) {
      const k = seg(t, 120, 400) * (1 - seg(t, 1500, 1760));
      for (let n = 0; n < (LIGHT ? 70 : 140); n++) {                             // 綿毛：風に乗ってゆっくり舞う
        const born = 100 + H(n + 60) * 1100, q = seg(t, born, born + 620 + H(n + 61) * 420); if (q <= 0 || q >= 1) continue;
        const a = H(n + 62) * 6.283 + q * 3.6, rr = U * (.9 + H(n + 63) * 1.5 + out(seg(t, OPEN, OPEN + 420)) * .8);
        motes.put(Math.cos(a) * rr, Math.sin(a) * rr * .8, U * (.1 + H(n + 64) * 1.3 + q * 1.1), U * (.014 + H(n + 65) ** 2 * .05), n % 4 ? [2.6, 2.8, 2.2] : [3, 2.7, .8], Math.sin(q * Math.PI) * k);
      }
    },
  };
}

/* ---------- 地・岩石族：組み上がる神殿の石畳・石柱と封印の扉・流れる砂と崩れる石・扉が開いて黄金の砂嵐 ----------
   6素材：メイン背景＝砂漠の夕空と三角の遠景、組み上がる石畳／背景エフェクト＝流れ落ちる砂／メインオブジェクト＝召喚した札
          ／その横＝石柱と封印の扉／サブ＝崩れる石と舞う砂粒／メインエフェクト＝石扉が開き、黄金の光と砂嵐が噴き出す */
function duneSky(parent, U) {
  const u = { k: { value: 0 }, time: { value: 0 }, burst: { value: 0 } };
  const m = plane(U * 8, U * 3.6, u, UVV, `varying vec2 v; uniform float k, time, burst; ${NOISE}
    void main(){ float x = (v.x - .5) * 2.;
      vec3 col = mix(vec3(1.0, .66, .26), vec3(.42, .2, .22), smoothstep(.12, .45, v.y)); col = mix(col, vec3(.035, .04, .13), smoothstep(.4, .8, v.y));
      col += vec3(1.) * step(.992, h2(floor(v * vec2(260., 120.)))) * smoothstep(.45, .65, v.y) * (.5 + .5 * sin(time * 3. + v.x * 90.));
      for (int i = 0; i < 3; i++) { float fi = float(i), cx = -.66 + fi * .6 + step(1.5, fi) * .12, hh = .34 - abs(fi - 1.) * -.02 - fi * .03, d = abs(x - cx) * .9; if (v.y < hh - d) col = mix(vec3(.3, .14, .08), vec3(.56, .3, .13), step(x, cx)) * (.85 + .15 * step(.4, fract(v.y * 60.))); }
      float dune = .1 + sin(v.x * 9. + 1.) * .03 + fb(vec2(v.x * 6., 8.)) * .05; if (v.y < dune) col = vec3(.5, .29, .11) * (.8 + .3 * fb(v * vec2(30., 90.)));
      col += vec3(.7, .45, .1) * burst * exp(-x * x * 3.);
      float al = k * (1. - smoothstep(.55, .98, v.y)) * (1. - smoothstep(.6, 1., abs(x))); if (al < .01) discard;
      gl_FragColor = vec4(min(col, vec3(1.25)), al); }`, { side: THREE.DoubleSide });
  m.geometry.translate(0, U * 1.8, 0).rotateX(Math.PI / 2); m.renderOrder = -2.5; parent.add(m);
  return { m, u };
}
const sandstone = (base, carve) => canvasTex(256, 512, (x, w, h) => {
  x.fillStyle = base; x.fillRect(0, 0, w, h);
  for (let i = 0; i < 3200; i++) { x.fillStyle = H(i) > .5 ? 'rgba(255,230,180,.22)' : 'rgba(70,40,8,.24)'; x.fillRect(H(i + 1) * w, H(i + 2) * h, 2 + H(i + 3) * 3, 2 + H(i + 4) * 2); }
  x.strokeStyle = 'rgba(60,34,6,.65)'; x.lineWidth = 4; for (let y = 0, r = 0; y < h; y += 64, r++) { x.beginPath(); x.moveTo(0, y); x.lineTo(w, y); x.stroke(); for (let px = (r % 2) * 48; px < w; px += 96) { x.beginPath(); x.moveTo(px, y); x.lineTo(px, y + 64); x.stroke(); } }
  if (!carve) return;
  x.lineWidth = 5; x.strokeStyle = 'rgba(70,38,4,.8)';                                       // 刻み模様
  for (let c = 0; c < 4; c++) for (let r = 0; r < 12; r++) { const px = 34 + c * 62, py = 30 + r * 41, t = Math.floor(H(c * 17 + r * 5) * 5); x.beginPath();
    if (t === 0) x.arc(px, py, 11, 0, 6.3); else if (t === 1) { x.moveTo(px, py - 13); x.lineTo(px + 13, py + 11); x.lineTo(px - 13, py + 11); x.closePath(); } else if (t === 2) { x.moveTo(px - 13, py - 6); x.lineTo(px, py + 8); x.lineTo(px + 13, py - 6); } else if (t === 3) { x.rect(px - 10, py - 10, 20, 20); x.moveTo(px - 10, py); x.lineTo(px + 10, py); } else { x.moveTo(px, py - 13); x.lineTo(px, py + 13); x.moveTo(px - 11, py - 4); x.lineTo(px + 11, py - 4); }
    x.stroke(); }
});
/* 扉の片側：石に金の枠。内側のふちに封印の輪の半分 */
const doorTex = () => canvasTex(256, 512, (x, w, h) => {
  x.fillStyle = '#6e4e2a'; x.fillRect(0, 0, w, h);
  for (let i = 0; i < 2600; i++) { x.fillStyle = H(i + 7) > .5 ? 'rgba(235,190,120,.18)' : 'rgba(30,14,2,.3)'; x.fillRect(H(i + 8) * w, H(i + 9) * h, 3, 3); }
  x.strokeStyle = '#e9bd55'; x.lineWidth = 12; x.strokeRect(14, 14, w - 28, h - 28); x.lineWidth = 4; x.strokeRect(34, 34, w - 68, h - 68);
  for (const y of [90, h - 90]) { x.lineWidth = 14; x.beginPath(); x.moveTo(14, y); x.lineTo(w - 14, y); x.stroke(); for (let px = 40; px < w; px += 44) { x.fillStyle = '#ffe39a'; x.beginPath(); x.arc(px, y, 9, 0, 6.3); x.fill(); } }
  x.lineWidth = 9; for (const r of [120, 92, 56]) { x.beginPath(); x.arc(w, h / 2, r, 0, 6.3); x.stroke(); }
  for (let i = 0; i < 24; i++) { const a = i / 24 * 6.283; x.lineWidth = i % 2 ? 4 : 8; x.beginPath(); x.moveTo(w + Math.cos(a) * 56, h / 2 + Math.sin(a) * 56); x.lineTo(w + Math.cos(a) * (i % 2 ? 92 : 120), h / 2 + Math.sin(a) * (i % 2 ? 92 : 120)); x.stroke(); }
  x.fillStyle = '#ffe9a8'; x.beginPath(); x.arc(w, h / 2, 26, 0, 6.3); x.fill();
});
/* 流れ落ちる砂の帯 */
function sandFall(parent, U, x, y, top, w, seed) {
  const u = { k: { value: 0 }, time: { value: 0 }, head: { value: 0 }, seed: { value: seed } };
  const geo = new THREE.PlaneGeometry(U * w, U * top).translate(0, U * top / 2, 0).rotateX(Math.PI / 2);
  const m = new THREE.Mesh(geo, new THREE.ShaderMaterial({ uniforms: u, transparent: true, depthWrite: false, side: THREE.DoubleSide, vertexShader: UVV,
    fragmentShader: `varying vec2 v; uniform float k, time, head, seed; ${NOISE}
      void main(){ if (1. - v.y > head) discard;
        float n = fb(vec2(v.x * 8. + seed, v.y * 5. + time * 9.)), edge = 1. - smoothstep(.12, .5, abs(v.x - .5 + (n2(vec2(v.y * 5. + time * 6., seed)) - .5) * .22)), al = edge * smoothstep(.28, .72, n) * k; if (al < .01) discard;
        gl_FragColor = vec4(mix(vec3(.62, .4, .12), vec3(1.15, .9, .45), smoothstep(.45, .8, n)), min(1., al * 1.2)); }` }));
  m.position.set(x * U, y * U, 0); m.renderOrder = 2.6; parent.add(m);
  return { m, u };
}

function earthRock({ here, U, R, SLAM, deg }) {
  mask(here, U * 9);
  const dim = gloom(here, U * 7.5, '.05, .028, .006', .82);
  const sky = duneSky(here, U); sky.m.position.set(0, U * 2.7, 0);
  const stoneMap = sandstone('#c49a5c', false), glyphMap = sandstone('#cfa766', true);
  const stone = new THREE.MeshStandardMaterial({ map: stoneMap, roughness: .88, metalness: .04, emissive: 0x1c1004, envMapIntensity: .6 });
  const carved = new THREE.MeshStandardMaterial({ map: glyphMap, roughness: .85, metalness: .05, emissive: 0x1c1004, envMapIntensity: .6 });
  const gold = new THREE.MeshStandardMaterial({ color: 0xffc94e, metalness: .95, roughness: .26, envMapIntensity: 1.8, emissive: 0x2a1600 });
  /* 石畳：扇形の石を3重に。下から順にせり上がって組まれる */
  const tileMat = new THREE.MeshStandardMaterial({ map: rockTex('#b98e54', 'rgba(255,222,160,.5)'), roughness: .9, metalness: .03, emissive: 0x180d02, flatShading: true });
  tileMat.map.wrapS = tileMat.map.wrapT = THREE.RepeatWrapping; tileMat.map.repeat.set(1 / U, 1 / U);
  const tiles = [];
  [[.86, 1.33, 10], [1.37, 1.86, 14], [1.9, 2.4, 18]].forEach(([r0, r1, n], ring) => {
    for (let i = 0; i < n; i++) {
      const a0 = i / n * 6.283 + ring * .2 + .014, a1 = (i + 1) / n * 6.283 + ring * .2 - .014, am = (a0 + a1) / 2, rm = (r0 + r1) / 2 * U, s = new THREE.Shape();
      s.absarc(0, 0, r1 * U, a0, a1, false); s.absarc(0, 0, r0 * U, a1, a0, true);
      const geo = new THREE.ExtrudeGeometry(s, { depth: U * .07, bevelEnabled: true, bevelThickness: U * .016, bevelSize: U * .014, bevelSegments: 1, curveSegments: 5 }).translate(-Math.cos(am) * rm, -Math.sin(am) * rm, 0);
      const m = new THREE.Mesh(geo, tileMat); here.add(m);
      tiles.push({ m, x: Math.cos(am) * rm, y: Math.sin(am) * rm, am, at: 90 + ring * 120 + ((i * 7) % n) / n * 260 });
    }
  });
  /* 中心石：暗い石に、金の輪と目の刻み。札の下なので光らせない */
  const hubMap = canvasTex(512, 512, (x, w, h) => {
    const c = w / 2; x.fillStyle = '#4a321a'; x.fillRect(0, 0, w, h);
    for (let i = 0; i < 2600; i++) { x.fillStyle = H(i + 3) > .5 ? 'rgba(200,160,100,.16)' : 'rgba(10,4,0,.3)'; x.fillRect(H(i + 4) * w, H(i + 5) * h, 3, 3); }
    x.strokeStyle = '#b98a34'; for (const [r, l] of [[244, 10], [214, 4], [150, 7]]) { x.lineWidth = l; x.beginPath(); x.arc(c, c, r, 0, 6.3); x.stroke(); }
    x.lineWidth = 6; for (let i = 0; i < 16; i++) { const a = i / 16 * 6.283; x.beginPath(); x.moveTo(c + Math.cos(a) * 150, c + Math.sin(a) * 150); x.lineTo(c + Math.cos(a) * 214, c + Math.sin(a) * 214); x.stroke(); }
    for (let i = 0; i < 4; i++) { x.beginPath(); for (let k = 0; k <= 3; k++) { const a = i / 4 * 6.283 + .785 + k / 3 * 6.283; const px = c + Math.cos(a) * 150, py = c + Math.sin(a) * 150; k ? x.lineTo(px, py) : x.moveTo(px, py); } x.stroke(); }
  });
  const hub = new THREE.Mesh(new THREE.CylinderGeometry(U * .845, U * .845, U * .06, 64).rotateX(Math.PI / 2), [tileMat.clone(), new THREE.MeshStandardMaterial({ map: hubMap, roughness: .8, metalness: .15, emissive: 0x0a0600, envMapIntensity: .4 }), tileMat.clone()]);
  here.add(hub);
  /* 封印の扉：門柱・まぐさ石・2枚の扉 */
  const gate = new THREE.Group(); gate.position.y = U * 1.55; here.add(gate);
  const block = (w, d, h, x, z, mat) => { const m = new THREE.Mesh(new THREE.BoxGeometry(U * w, U * d, U * h).translate(0, 0, U * h / 2), mat); m.position.set(U * x, 0, U * z); gate.add(m); return m; };
  const face = new THREE.PlaneGeometry(1, 1).rotateX(Math.PI / 2);
  for (const s of [-1, 1]) {
    block(.5, .46, 2.3, s * 1.27, 0, stone); block(.62, .56, .2, s * 1.27, 0, stone); block(.6, .54, .12, s * 1.27, 2.2, gold);
    const g = new THREE.Mesh(face, carved); g.scale.set(U * .46, 1, U * 1.9); g.position.set(s * U * 1.27, -U * .235, U * 1.2); gate.add(g);
  }
  block(3.3, .56, .34, 0, 2.3, stone); block(3.5, .62, .1, 0, 2.62, gold); block(2.6, .5, .26, 0, 2.72, stone);
  const sun = new THREE.Mesh(new THREE.TorusGeometry(U * .2, U * .04, 10, 36).rotateX(Math.PI / 2), gold); sun.position.set(0, -U * .3, U * 2.6); gate.add(sun);
  const orb = new THREE.Mesh(new THREE.SphereGeometry(U * .13, 24, 16), new THREE.MeshStandardMaterial({ color: 0xffb020, metalness: .5, roughness: .2, emissive: 0x7a3a00 })); orb.position.copy(sun.position); gate.add(orb);
  const dmap = doorTex(), mirror = dmap.clone(); mirror.wrapS = THREE.RepeatWrapping; mirror.repeat.x = -1; mirror.offset.x = 1; mirror.needsUpdate = true;
  const doors = [-1, 1].map(s => {
    const hinge = new THREE.Group(); hinge.position.x = s * U * 1.01;
    const side = new THREE.MeshStandardMaterial({ color: 0x5a3c1c, roughness: .8 });
    const front = new THREE.MeshStandardMaterial({ map: s < 0 ? dmap : mirror, roughness: .55, metalness: .35, emissive: 0x2a1a06, emissiveMap: s < 0 ? dmap : mirror, envMapIntensity: 1.1 });
    const leaf = new THREE.Mesh(new THREE.BoxGeometry(U * 1.0, U * .14, U * 2.3), side); leaf.position.set(-s * U * .505, 0, U * 1.15); hinge.add(leaf);
    const panel = new THREE.Mesh(face, front); panel.scale.set(U * 1.0, 1, U * 2.3); panel.position.set(-s * U * .505, -U * .072, U * 1.15); hinge.add(panel);
    gate.add(hinge); return { hinge, s };
  });
  const gu = { k: { value: 0 }, w: { value: 0 }, time: { value: 0 } };
  const glow = plane(U * 2.04, U * 2.3, gu, UVV, `varying vec2 v; uniform float k, w, time; ${NOISE}
    void main(){ float x = abs(v.x - .5) * 2., n = fb(vec2(v.x * 5. - time * 2., v.y * 4. + time * 3.)), al = k * (1. - smoothstep(w * .9, w + .05, x)); if (al < .01) discard;
      vec3 col = mix(vec3(1.25, .62, .08), vec3(1.5, 1.3, .7), (1. - x) * (1. - v.y * .6)); col *= .45 + n * .7; gl_FragColor = vec4(col, al); }`);
  glow.geometry.translate(0, U * 1.15, 0).rotateX(Math.PI / 2); glow.position.y = U * .12; gate.add(glow);
  const pillars = [[-2.1, .75, 2.3], [2.1, .75, 2.3], [-2.25, -.65, 1.15], [2.25, -.65, 1.15]].map(([x, y, h], i) => {
    const g = column(here, U, h, stone, gold); g.position.set(x * U, y * U, 0); g.scale.set(1.2, 1.2, 1); return { g, h, i, at: 180 + i * 80 };
  });
  const falls = [[-.95, 1.2, 2.3, .3], [.95, 1.2, 2.3, .3], [-1.75, 1.5, 2.6, .24], [1.75, 1.5, 2.6, .24], [-2.1, .5, 2.2, .2], [2.1, .5, 2.2, .2]].map(([x, y, top, w], i) => sandFall(here, U, x, y, top, w, i * 3.7));
  const NR = LIGHT ? 34 : 60, rocks = new THREE.InstancedMesh(new THREE.DodecahedronGeometry(1, 0), tileMat.clone(), NR), dummy = new THREE.Object3D(); rocks.frustumCulled = false; here.add(rocks);
  const dust = puffs(here, LIGHT ? 54 : 96, deg);
  const lamp = new THREE.PointLight(0xffb43a, 0, U * 8, 1.4); lamp.position.set(0, U * .9, U * 1.2); here.add(lamp);
  const flash = new THREE.PointLight(0xffe4a0, 0, U * 12, 1.3); flash.position.set(0, -U * 1.5, U * 1.7); here.add(flash);
  const OPEN = SLAM - 150;

  return {
    rim: [1.6, 1.05, .22],
    dust: [[.34, .22, .05], [3, 2.1, .6]],
    lights: [0x9a7c58, 0xffe2b0],
    quakes: [[130, 5, 300], [420, 4, 200], [OPEN, 7, 260], [SLAM + 40, 8, 300]],
    paint(t, time) {
      const k = io(seg(t, 0, 240)) * (1 - io(seg(t, 1520, 1790))), fade = 1 - io(seg(t, 1590, 1770));
      const open = io(seg(t, OPEN, OPEN + 340)), burst = bump(t, OPEN, OPEN + 560), up = out(seg(t, 110, 640)), down = io(seg(t, 1430, 1760));
      dim(k);
      sky.u.k.value = k; sky.u.time.value = time; sky.u.burst.value = burst; sky.m.visible = k > .004;
      for (const p of tiles) {
        const q = out(seg(t, p.at, p.at + 250)), gone = io(seg(t, 1400 + (p.at % 200), 1680 + (p.at % 200) * .5)), snap = bump(t, p.at + 230, p.at + 330);
        p.m.visible = q > .001 && gone < .99;
        p.m.position.set(p.x * (1 + (1 - q) * .45), p.y * (1 + (1 - q) * .45), lerp(-U * .9, U * .006, q) + snap * U * .05 - gone * U * .8);
        p.m.rotation.set((1 - q) * Math.sin(p.am) * 1.2, -(1 - q) * Math.cos(p.am) * 1.2, (1 - q) * .5);
      }
      const hq = out(seg(t, 60, 330)), hgone = io(seg(t, 1480, 1740));
      hub.visible = hq > .001 && hgone < .99; hub.position.z = lerp(-U * .7, -U * .012, hq) - hgone * U * .8;
      gate.visible = up > .01 && down < .99; gate.position.z = -U * 3.3 * (1 - up * (1 - down));
      for (const d of doors) d.hinge.rotation.z = -d.s * open * 1.3;
      gu.k.value = k * seg(t, OPEN - 80, OPEN + 60); gu.w.value = .05 + open * .95; gu.time.value = time;
      for (const p of pillars) {
        const q = out(seg(t, p.at, p.at + 320)), d = io(seg(t, 1390 + p.i * 30, 1720 + p.i * 10));
        p.g.visible = q > .01 && d < .99; p.g.position.z = -U * (p.h + .4) * (1 - q * (1 - d));
      }
      falls.forEach((f, i) => { f.u.head.value = out(seg(t, 320 + i * 55, 700 + i * 55)); f.u.k.value = seg(t, 320, 460) * (1 - io(seg(t, 1350, 1620))); f.u.time.value = time; f.m.visible = f.u.k.value > .01 && f.u.head.value > .01; });
      for (let i = 0; i < NR; i++) {
        const fall = i % 2 === 0, born = fall ? 260 + H(i + 30) * 700 : OPEN + H(i + 30) * 110, q = seg(t, born, born + 440 + H(i + 31) * 300);
        if (fall) { const sx = (H(i + 32) - .5) * 3.6; dummy.position.set(U * (sx + Math.sign(sx) * q * .4), U * (1.3 - H(i + 33) * .3), U * (lerp(2.5 + H(i + 34) * .4, 0, q * q))); }
        else { const a = H(i + 32) * 6.283, r = U * (1 + H(i + 33) * .5 + out(q) * 1.2); dummy.position.set(Math.cos(a) * r, Math.sin(a) * r, U * (q * (2 + H(i + 34) * 2.6) - q * q * (2.2 + H(i + 34) * 2.6))); }
        dummy.rotation.set(q * 7 + i, q * 5 + i * 2, i); dummy.scale.setScalar(q > 0 && q < 1 ? U * (.04 + H(i + 35) ** 2 * .13) * fade : 0); dummy.updateMatrix(); rocks.setMatrixAt(i, dummy.matrix);
      }
      rocks.instanceMatrix.needsUpdate = true;
      for (let n = 0; n < dust.n; n++) {
        if (n % 2) {                                                             // 黄金の砂嵐：扉から噴き出して、札の左右を回る
          const born = OPEN + 30 + H(n + 510) * 330, q = seg(t, born, born + 520 + H(n + 511) * 300); if (q <= 0 || q >= 1) { dust.off(n); continue; }
          const s = H(n + 512) > .5 ? 1 : -1, a = 1.57 + s * out(q) * (2.2 + H(n + 513)), r = U * (1.25 + H(n + 514) * .9 + q * .5);
          dust.put(n, Math.cos(a) * r, Math.sin(a) * r, .1 + U * (.15 + H(n + 515) * .9) * Math.sin(q * 2.6 + .3), U * (.6 + q), Math.sin(q * Math.PI) * .66 * fade, q * 1.6, [.3, .18, .03], [1.15, .86, .36], a);
        } else {                                                                 // 石畳の砂ぼこりと、落ちた砂の煙
          const born = 100 + H(n + 500) * 950, q = seg(t, born, born + 500 + H(n + 501) * 300); if (q <= 0 || q >= 1) { dust.off(n); continue; }
          const a = H(n + 502) * 6.283, r = U * (1.4 + H(n + 503) * 1.0 + q * .4);
          dust.put(n, Math.cos(a) * r, Math.sin(a) * r, .06 + out(q) * U * H(n + 504) * .35, U * (.55 + q * .8), Math.sin(q * Math.PI) * .42 * k, q * .7, [.14, .085, .02], [.85, .62, .28], a);
        }
      }
      lamp.intensity = U * U * (2.5 * k + 4.5 * burst);
      flash.intensity = 7 * U * U * bump(t, SLAM - 20, SLAM + 320);
    },
    motes(t, motes) {
      const k = seg(t, 200, 450) * (1 - seg(t, 1500, 1760));
      for (let n = 0; n < (LIGHT ? 90 : 180); n++) {                             // 舞う砂粒
        const late = n % 3 > 0, born = (late ? OPEN : 200) + H(n + 60) * 500, q = seg(t, born, born + 500 + H(n + 61) * 380); if (q <= 0 || q >= 1) continue;
        const s = H(n + 66) > .5 ? 1 : -1, a = (late ? 1.57 + s * out(q) * 3 : H(n + 62) * 6.283 + q * 2), rr = U * (.95 + H(n + 63) * 1.4 + (late ? q * .7 : 0));
        motes.put(Math.cos(a) * rr, Math.sin(a) * rr, U * (.08 + H(n + 64) * 1.5 + out(q) * .4), U * (.012 + H(n + 65) ** 2 * .045), n % 4 ? [3.2, 2.1, .5] : [3, 2.7, 1.6], Math.sin(q * Math.PI) * k);
      }
    },
  };
}

const THEME = { dfiend: fiend, dmage: mage, lmech: machine, dwar: warrior, ddragon: dragon, ewar: earthWarrior, ldragon: lightDragon, edino: earthDino, dmech: darkMachine, lwar: lightWarrior, lmage: lightMage, lthunder: lightThunder, ebug: earthBug, bwar: earthBeast, beast: earthFang, erock: earthRock };

/* 種族ごとの演出（lab-race45.js）が借りる部品 */
export const kit = { H, seg, io, out, inn, lerp, bump, plane, NOISE, UVV: 'varying vec2 v; void main(){ v = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }', ADD: { transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending }, canvasTex: (...a) => canvasTex(...a), rockTex: (...a) => rockTex(...a), mask: (...a) => mask(...a), puffs: (...a) => puffs(...a), shaftLight: (...a) => shaftLight(...a), sword: (...a) => sword(...a), heater: (...a) => heater(...a), spear: (...a) => spear(...a) };

export function build(ctx) {
  const kind = ctx.kind, host = ctx.host || null;
  for (const a of host?.fx3dRoot?.()?.querySelector('#board')?.getAnimations?.() || []) { try { a.finish(); } catch { /* 終わりの無い動きはそのまま */ } }
  const view = host ? host.fx3dView() : dummyView(), G = geometry(view), high = borrow(!!host), env = high.env;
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
  const ambient = scene.children.find(o => o.isAmbientLight);

  const c = ctx.cards?.[0] || { uid: 0, code: null, seat: 0, zone: '0:mz:2' };
  const zr = view.zones[c.zone] || view.piles?.[c.zone] || view.zones[`${c.seat ?? 0}:mz:2`] || view.zones['0:mz:2'], slot = at(G.flat(zr));
  const fit = (() => {
    for (const x of Object.values(view.cards)) {
      if (!x.zone?.includes(':mz:') || !view.zones[x.zone] || x.rect.width >= x.rect.height) continue;
      const r = at(G.flat(x.rect)).w / at(G.flat(view.zones[x.zone])).w; if (r > .5 && r < .98) return r;
    }
    return .72;
  })();
  const U = slot.w, R = U * 1.3, D = U * 1.5, sB = U * fit / CW;
  const center = new THREE.Vector3(slot.x, slot.y, THICK / 2 + .006), SLAM = ctx.slam || 1250, late = SLAM - 1250;   // ctx.slam：「ため」を作る演出は着地を遅らせる

  /* ctx.glow（発動の光）：枠は「札の本物の位置と大きさ」に合わせる。場＝いま置かれている札の画面の四角を卓の平らな座標に直したもの／手札＝札の四角と同じ大きさ（here の拡大で合わせる） */
  const glowScr = ctx.glow && !c.rect ? c.fieldRect || (Object.values(view.cards).find(x => x.zone === c.zone && x.rect) || view.cards[c.uid])?.rect || null : null;   // 場の札の画面の四角
  const glowCard = glowScr ? at(G.flat(glowScr)) : null;
  const gw = glowCard ? glowCard.w : CW * sB, gh = glowCard ? glowCard.h : CW * sB * 344 / 236;
  const here = new THREE.Group(); here.position.set(glowCard ? glowCard.x : slot.x, glowCard ? glowCard.y : slot.y, 0); table.add(here);
  const dur = ctx.dur || DUR[kind]; // ctx.theme・ctx.dur：種族ごとの演出（lab-race45.js）が舞台だけ差し替える
  const theme = (ctx.theme || THEME[kind])({ here, table, U, R, D, SLAM, deg, center, cw: gw, ch: gh, env: { view, G, at, W, Hh, sB, onTable: (...a) => onTable(...a) } });
  if (theme.lights) { ambient.color.setHex(theme.lights[0]); sun.color.setHex(theme.lights[1]); }
  const motes = softMotes(here, LIGHT ? 260 : 440, { order: 3.6 });

  const tex = cv => { const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; };
  const face = c.code && host ? tex(fieldFace(host.fx3dCard(c.code), c.atk, c.def)) : tex(blank('#5b3a7d'));
  const card = card3(face, tex(host ? host.fx3dBack() : blank('#6b3a14'))); table.add(card.g);
  card.u.rimC.value.set(...theme.rim || [.9, .16, 1.2]);
  card.g.traverse(o => { o.renderOrder = 4; }); // 札は炎と霧より手前に描く（絵を隠さない）

  /* 札の出どころ（共通の受け渡し）：画面の四角があればそこから、無ければ置き場の上から */
  table.updateMatrixWorld(true);
  const ray = new THREE.Raycaster(), inv = new THREE.Matrix4().copy(table.matrixWorld).invert(), v3 = new THREE.Vector3();
  const onTable = (X, Y, z) => { ray.setFromCamera({ x: X / W * 2 - 1, y: 1 - Y / Hh * 2 }, camera); const r = ray.ray.clone().applyMatrix4(inv); return r.at((z - r.origin.z) / r.direction.z, new THREE.Vector3()); };
  const screen = p => { v3.copy(p).applyMatrix4(table.matrixWorld).project(camera); return [(v3.x + 1) / 2 * W, (1 - v3.y) / 2 * Hh]; };
  const entry = ctx.entry || 'normal', flip = entry === 'flip', r0 = c.rect || null;
  let A = center.clone(), s0 = sB * (flip ? .88 : 1), rz0 = flip ? -Math.PI / 2 : 0;
  if (r0) {
    A = onTable(r0.left + r0.width / 2, r0.top + r0.height / 2, .6);
    const a = screen(A), b = screen(new THREE.Vector3(A.x + 1, A.y, A.z));
    s0 = Math.min(r0.width, 110) / (CW * Math.hypot(b[0] - a[0], b[1] - a[1])); rz0 = -(c.angle || 0);
  }
  /* ctx.glow：札は動かさず、置き場（または手札の札の位置）のまわりだけを光らせる（効果発動の光・lab-activate-glow.js）。本物の札は隠さない */
  if (ctx.glow) {
    card.g.visible = false;
    const posR = glowScr || (!r0 ? zr : null);   // 札が無い置き場（墓地など）は、置き場の四角の中心
    if (posR) { const P1 = onTable(posR.left + posR.width / 2, posR.top + posR.height / 2, THICK / 2 + .006); here.position.set(P1.x, P1.y, 0); }   // 札の画面の中心の真下（卓の面）に置く
    if (r0) { const P0 = onTable(r0.left + r0.width / 2, r0.top + r0.height / 2, .06), pa = screen(P0), pb = screen(new THREE.Vector3(P0.x + 1, P0.y, P0.z)), k = r0.width / (CW * sB * Math.hypot(pb[0] - pa[0], pb[1] - pa[1])); here.position.set(P0.x, P0.y, 0); here.rotation.set(deg, 0, rz0);   // 手札の札：画面に向けて立てる（卓の傾きを打ち消す）
     here.scale.setScalar(k); }
  }
  const faceDown = flip || (!!r0 && (c.seat ?? 0) === 1);                        // 裏から表へめくる（反転召喚・相手の手札）

  const shadeU = { k: { value: 0 } };
  const shade = plane(CW * sB * 1.6, CH * sB * 1.45, shadeU, 'varying vec2 v; void main(){ v = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }', 'uniform float k; varying vec2 v; void main(){ vec2 p = (v - .5) * vec2(1.6, 1.45); float d = length(max(abs(p) - vec2(.36), 0.)); gl_FragColor = vec4(0., 0., .02, k * exp(-d * d * 30.)); }');
  shade.renderOrder = -.5; shade.visible = !ctx.glow; table.add(shade);

  const quake = (t, t0, amp, dur) => t < t0 || t > t0 + dur ? 0 : amp * Math.exp(-(t - t0) / dur * 3.4) * Math.sin((t - t0) / 17);
  let shake = 0, light = 1;
  /* ctx.small：置き場の周りだけの小さな召喚（種族別。先輩 12-15「リビングデッドくらいの規模感」）。札はあまり持ち上げず、卓は暗くしすぎない・揺れは小さく */
  const S = ctx.glow ? { y: 0, z: 0, scale: 1, dust: 0, n: 0, quake: 0, dim: 0, glow: 0 } : ctx.small ? { y: .12, z: .7, scale: 1.18, dust: .55, n: .5, quake: 4, dim: .18, glow: .25 } : { y: .95, z: 1.55, scale: 1.7, dust: 1, n: 1, quake: 11, dim: .5, glow: .55 };

  const paint = t => {
    const time = t / 1000;
    theme.paint(t, time);

    motes.begin();
    theme.motes(t, motes);
    const q = seg(t, SLAM, SLAM + 480);
    if (q > 0 && q < 1) for (let n = 0; n < (LIGHT ? 80 : 150) * S.n; n++) { // 叩きつけた土ぼこりと紫の火花
      const a = H(n + 90) * 6.283, d = out(q) * U * (.35 + H(n + 91) * 1.35) * S.dust, big = n % 6 === 0;
      motes.put(Math.cos(a) * (CW * sB * .5 + d), Math.sin(a) * (CH * sB * .45 + d), .04 + Math.sin(q * Math.PI) * H(n + 92) * U * .5, U * (big ? .2 + q * .25 : .02 + H(n + 93) * .05), big ? theme.dust?.[0] || [.35, .08, .5] : theme.dust?.[1] || [2.2, .5, 2.4], (1 - q) * (big ? .3 : 1));
    }
    motes.end();

    /* 札：出どころから（または置き場から浮いて） → 手前へ立ち上がって大きく見せる → 叩きつける。着地はここの1回だけ */
    const up = io(seg(t, r0 ? 40 : 380, 860)), fall = inn(seg(t, SLAM - 130, SLAM)), lift = up * (1 - fall);
    const hover = Math.sin(t / 150) * .02 * lift;
    const px = lerp(A.x, center.x, up), py = lerp(A.y, center.y + U * S.y, up), pz = lerp(A.z, center.z + U * S.z, up) + (r0 ? Math.sin(up * Math.PI) * U * .25 : .07 * bump(t, 60, 380));
    card.g.position.set(lerp(px, center.x, fall), lerp(py, center.y, fall), lerp(pz, center.z, fall) + hover + .1 * bump(t, 1040, 1180));
    card.g.scale.setScalar(lerp(lerp(s0, sB * S.scale, up), sB, fall));
    const turn = (faceDown ? Math.PI * (1 - io(seg(t, 180, 560))) : 0) + (entry === 'advance' ? Math.PI * 2 * io(seg(t, 300, 880)) : 0);
    card.g.rotation.set(lerp(lerp(r0 ? deg : 0, deg, up), 0, fall), turn + Math.sin(seg(t, 420, 1100) * Math.PI * 2) * .16 * lift, rz0 * (1 - io(seg(t, 0, 520))));
    card.u.sheen.value = lerp(-.2, 1.2, seg(t, 820, 1120)); card.u.shine.value = bump(t, 820, 1120) * .45;
    card.u.rim.value = Math.max(bump(t, 300, 1180) * .95, bump(t, SLAM, SLAM + 320) * .8);
    card.u.bend.value = t > SLAM ? .15 * Math.exp(-(t - SLAM) / 80) * Math.sin((t - SLAM) / 25) * (1 - seg(t, 1620 + late, 1760 + late)) : 0;
    shade.position.set(center.x + lift * U * .12, center.y - lift * U * .1, .012); shade.scale.setScalar(sB ? 1 + lift * .4 : 1); shadeU.k.value = .45 * (1 - lift * .6) * (1 - io(seg(t, 1650 + late, 1800 + late)) * .2);

    theme.card?.(t, { card, shadeU, center, sB, cw: CW * sB, ch: CH * sB, deg, entry }); // 札の出方を演出が決める（種族別）

    shake = (theme.quakes.reduce((a, q) => a + quake(t, ...q), 0) + quake(t, SLAM, S.quake, 420)) * (t < 1700 + late ? 1 : 0);
    light = 1 - S.dim * io(seg(t, 0, 300)) * (1 - io(seg(t, 1420 + late, 1780 + late))) + S.glow * bump(t, SLAM - 20, SLAM + 170);
  };

  const canvas = high.r.domElement;
  high.r.setPixelRatio(Math.min(LIGHT ? 1.5 : 2, devicePixelRatio || 1)); high.r.setSize(W, Hh, false);
  { const b = high.r.getDrawingBufferSize(new THREE.Vector2()); high.post.size(b.x, b.y); const t = high.post.target; if (!t.depthBuffer) { t.depthBuffer = true; t.dispose(); } }
  const render = () => high.post.render(scene, camera);
  const SAMPLES = [.2, .4, .55, .72, .9].map(p => dur * p);

  let mounted = false, failed = false, gone = false;
  const api = {
    end: dur,
    layout() {},
    async compile(stopped) { return compileBit(scene, camera, [[high.r, high.post.target, 0, env]], SAMPLES.map(x => () => paint(x)), stopped); },
    draw(t) {
      if (failed || gone) return;
      try {
        if (!host) { for (const x of SAMPLES) { paint(x); render(); } return; }
        paint(Math.min(t, dur));
        render();
        if (!mounted) {
          mounted = true;
          canvas.style.cssText = 'position:fixed;left:0;top:0;width:100%;height:100%;pointer-events:none;z-index:40';
          host.fx3dOverlay(canvas);
        }
        canvas.style.translate = shake ? `${shake}px ${shake * .6}px` : '';
        host.fx3dLook?.(light, shake, shake * .6);
        if (!ctx.glow) host.fx3dHide(c.uid, true); // 本物の札は隠して、演出が描く札にする（終わったら戻る）
      } catch (e) {
        if (!mounted) throw e;
        console.warn('[演出] 途中で描けない→切り上げ', e && e.message || e); failed = true; this.end = 0; high.r.clear();
      }
    },
    dispose() {
      if (gone) return;
      gone = true;
      const lent = (!high.hold && high.pair?.held);   // 裏の用意の片づけが、出ている演出の面を外さない（12-31：iPhone で準備が遅く、最初の演出と重なって消えた）
      if (!lent) { high.r.setRenderTarget(null); high.r.clear(); canvas.style.translate = ''; canvas.remove(); }
      scene.traverse(o => { o.geometry?.dispose(); if (o.isInstancedMesh) o.dispose(); for (const m of [o.material].flat()) { if (!m) continue; m.map?.dispose(); m.uniforms?.map?.value?.dispose(); } });
      if (!lent) park([high]); giveBack(high);
    },
  };
  return api;
}

export async function prepare() {
  for (const kind of Object.keys(DUR)) { while ((globalThis.__fxPairs || []).some(p => p.held)) await new Promise(ok => setTimeout(ok, 200)); const a = build({ host: null, kind }); await a.compile(() => false); a.draw(0); a.dispose(); }   // 出ている演出の面は使わない
}

function blank(color) { const c = document.createElement('canvas'); c.width = 236; c.height = 344; const x = c.getContext('2d'); x.fillStyle = color; x.fillRect(0, 0, 236, 344); return c; }
