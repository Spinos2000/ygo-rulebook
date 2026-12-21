// 【中間版・サイクロン（演出 12-20）】点々版（lab-cyclone45d.js）の写し。点々版は環境の層を平らな点の絵にしたが、この版は立体も残し、その立体の描く式に電子の質感（点の窓・走査線・ふちの点）を足す（lab-mid-kit.js）。卓は電子盤のまま、環境を真上から撮った点の光は弱めに敷く。
// 【点々版・サイクロン（演出 12-20）】lab-cyclone45.js の写し。動きと流れはそのまま。背景の空・渦・光の粒・もやは、電子盤の点々で描く（背景の層を真上から撮って点の光にする。lab-battle45fm.js）。札・モンスター・割れなどは立体のまま。
// サイクロン（段階①アニメーション。効果音は次の段階）。傾く卓の見本 lab-45.html?card=cyclone で使う。
// 流れ：暗転（黒に近い嵐の空）→ 盤の中央に青緑・白・黒の透けない大きなサイクロンが突風を巻いて立ち上がり、左右・前後に暴れる →（ここで止まって待つ）場の魔法・罠をタップ
//      → ごく短い帯電 → 雷が一発だけ超高速で落ちる → 札が砕けて破片が飛ぶ → 破片は持ち主の墓地へ → サイクロンはほどけて消え、サイクロン自身も墓地へ
// 6素材：メイン背景＝黒に近い嵐の空／背景エフェクト＝盤の外まで巻く風と雲／メインオブジェクト＝立体のサイクロン／その横＝渦の中の光としぶき
//      ／サブ＝壊される札と破片／メインエフェクト＝超高速の雷・まわりを照らす閃光・揺れ
import { THREE, LIGHT } from './lab-3d.js';
import { seg, io, out, lerp } from './lab-common.js';
import { begin, stage, tex, makeCard, CW, CH, cardBack, at3d, V } from './lab-momo.js?v=20261205230933';
import { softMotes } from './lab-soft.js?v=20261205230933';
import { digi } from './lab-mid-kit.js?v=20270211000000';
const SKYK = .85;   // 大きな背景（空・地面・水）は、卓の点が透けて見える程度に立体でも残す（前の3Dの量を保つ）
const STAY = () => !!globalThis.__fx3d?.stay; // 見本だけ：墓地（除外）の置き場へ運ぶ所を止める（共通の墓地の演出 lab-grave45.js に置きかえる・12-14）

const H = n => { const v = Math.sin(n * 91.73 + 7.1) * 43758.5453; return v - Math.floor(v); };
const smoother = x => x * x * x * (x * (x * 6 - 15) + 10);
const TAU = Math.PI * 2;
// 色（光の足し算の前の値）
const WHITE = [1.6, 2.2, 2.1], ICE = [.22, 1.4, 1.22], TEAL = [.008, .45, .43], DEEP = [.0008, .032, .038], INK = [.0001, .0018, .0026];

// 時刻（ms）。0＝発動モーションの後。HOLD で止まって選ぶのを待つ。STRIKE＝雷が落ち始める（タップの0.2秒後）
const RISE = 200, HOLD = 2500;
const STRIKE = HOLD + 200, IMPACT = STRIKE + 50, GYGO = IMPACT + 1250, CALM = IMPACT + 900, CAST = IMPACT + 2150, END = CAST + 1350;
const HT = 3.85;   // サイクロンの高さ（札の横幅≒0.7 の盤の座標）

/* 外の部品（版を固定した jsdelivr）。読めない物は使わない（?ext=0 でも使わない） */
const PP = 'https://cdn.jsdelivr.net/npm/postprocessing@6.39.6/build/index.js';
const TQ = 'https://cdn.jsdelivr.net/npm/three.quarks@0.16.0/dist/three.quarks.esm.js';
export async function loadExt(ms = 6000) {
  const late = new Promise(ok => setTimeout(() => ok(null), ms));
  const one = u => Promise.race([import(u).catch(e => { console.warn('追加の部品を読めません', u, e); return null; }), late]);
  const [pp, tq] = await Promise.all([one(PP), one(TQ)]);
  return { pp, tq };
}

/* ---------- 雲と風の模様（継ぎ目なくくり返せる256角）。1回だけ作る ---------- */
let NOISE = null;
function noiseTex() {
  if (NOISE) return NOISE;
  const S = 256, d = new Uint8Array(S * S * 4);
  for (let ch = 0; ch < 2; ch++) {
    const acc = new Float32Array(S * S);
    for (let oct = 0, per = 4, amp = .52; oct < 5; oct++, per *= 2, amp *= .54) {
      const R = new Float32Array(per * per); for (let i = 0; i < R.length; i++) R[i] = H(i * .613 + oct * 71 + ch * 997);
      const step = per / S;
      for (let y = 0; y < S; y++) { const fy = y * step, yi = fy | 0, ty = fy - yi, b = ty * ty * (3 - 2 * ty), r0 = yi * per, r1 = ((yi + 1) % per) * per;
        for (let x = 0; x < S; x++) { const fx = x * step, xi = fx | 0, tx = fx - xi, a = tx * tx * (3 - 2 * tx), x1 = (xi + 1) % per;
          acc[y * S + x] += amp * ((R[r0 + xi] * (1 - a) + R[r0 + x1] * a) * (1 - b) + (R[r1 + xi] * (1 - a) + R[r1 + x1] * a) * b); } }
    }
    let lo = 9, hi = -9; for (const v of acc) { if (v < lo) lo = v; if (v > hi) hi = v; }
    for (let i = 0; i < S * S; i++) { d[i * 4 + ch] = 255 * (acc[i] - lo) / (hi - lo); d[i * 4 + 3] = 255; }
  }
  NOISE = new THREE.DataTexture(d, S, S, THREE.RGBAFormat);
  NOISE.wrapS = NOISE.wrapT = THREE.RepeatWrapping; NOISE.magFilter = THREE.LinearFilter; NOISE.minFilter = THREE.LinearMipmapLinearFilter; NOISE.generateMipmaps = true; NOISE.needsUpdate = true;
  return NOISE;
}

/* ---------- 選ぶ間、札の見える所だけ風をよける ---------- */
const holes = { hc: { value: [0, 1, 2, 3, 4, 5].map(() => new THREE.Vector4(-9e3, -9e3, 1, 1)) }, hk: { value: 0 } };
const HOLE = `uniform vec4 hc[6]; uniform float hk;
  float clearing(){ if (hk <= 0.) return 1.; float k = 1.; for (int i = 0; i < 6; i++) { vec2 d = (gl_FragCoord.xy - hc[i].xy) / hc[i].zw; k = min(k, smoothstep(.45, 1.25, length(d))); } return mix(1., k, hk); }`;

/* ---------- サイクロンの形（下は細く、上ほど広がる。軸はゆらぐ） ---------- */
const prof = h => .36 + 1.02 * Math.pow(Math.max(0, h), 1.9);
const swayX = (h, t) => Math.sin(t * 2.35) * .3 + Math.sin(t * 5.1 + 1) * .13 + (Math.sin(t * 3.6 + h * 2.8) * .5 + Math.sin(t * 7.7 + h * 7.5) * .18) * h,
  swayY = (h, t) => Math.cos(t * 1.9) * .24 + Math.sin(t * 4.3) * .11 + (Math.cos(t * 3.05 + h * 2.4) * .44 + Math.cos(t * 6.6 + h * 6.8) * .15) * h;
const FUNNEL = `uniform float time, rad, ht;
  float prof(float h){ return .36 + 1.02 * pow(max(h, 0.), 1.9); }
  vec2 sway(float h){ return vec2(sin(time * 2.35) * .3 + sin(time * 5.1 + 1.) * .13 + (sin(time * 3.6 + h * 2.8) * .5 + sin(time * 7.7 + h * 7.5) * .18) * h,
    cos(time * 1.9) * .24 + sin(time * 4.3) * .11 + (cos(time * 3.05 + h * 2.4) * .44 + cos(time * 6.6 + h * 6.8) * .15) * h); }`;

// 渦の目：カメラから口の中心（高さ8割）を通って見える内側ほど黒い（頂点で lp と camL を渡す）
const EYE = `varying vec3 lp, camL; varying vec4 eyeC;
  float eyeDark(){ vec3 d = lp - camL; vec2 q = camL.xy + d.xy * ((eyeC.w - camL.z) / min(d.z, -1e-4));
    return (1. - smoothstep(.2, .68, length(q - eyeC.xy) / eyeC.z)) * smoothstep(0., .2 * eyeC.w, eyeC.w - lp.z); }`;
const EYEV = `lp = p; camL = (inverse(modelMatrix) * vec4(cameraPosition, 1.)).xyz; eyeC = vec4(sway(.8), prof(.8) * rad, .8 * ht);`;

/** 渦の胴：厚みの違う3重の殻。ねじれた筋が高さごとに流れ、内側（目）は暗い */
function shells(parent, u) {
  const geo = new THREE.PlaneGeometry(1, 1, LIGHT ? 56 : 72, LIGHT ? 26 : 34);
  return [
    { k: .6, spd: 3.3, dense: 1.0, bright: .42, order: 3.0, off: .13 },
    { k: .98, spd: 2.7, dense: 1.0, bright: 1.0, order: 3.1, off: .51, solid: true },
    { k: 1.34, spd: 2.1, dense: .6, bright: .85, order: 3.2, off: .87 },
  ].map(L => {
    const m = new THREE.Mesh(geo, new THREE.ShaderMaterial({ uniforms: { ...u, ...holes, k: { value: L.k } }, transparent: true, depthWrite: false, depthTest: false, side: THREE.DoubleSide,
      vertexShader: `${FUNNEL} uniform sampler2D map; uniform float k; varying vec2 vu; varying vec3 n, e, lp, camL; varying vec4 eyeC;
        void main(){ vu = uv; float h = uv.y, a = uv.x * 6.28318;
          float boil = texture2D(map, vec2(uv.x * 2. - time * ${(L.spd * .42).toFixed(3)}, h * 1.6 - time * .75 + ${L.off.toFixed(3)})).r - .5;
          float lump = 1. + .1 * sin(a * 3. - time * 19. + h * 11. + ${(L.off * 9).toFixed(3)}) + .06 * sin(a * 5. - time * 31. - h * 17.) + .09 * sin(a * 2. + time * 13. - h * 12.) + boil * (.12 + .5 * h);
          float r = prof(h) * k * rad * lump;
          vec3 p = vec3(sway(h) + vec2(cos(a), sin(a)) * r, h * ht);
          ${EYEV}
          float slope = 1.02 * 1.9 * pow(max(h, .001), .9) * k * rad / ht;
          vec4 mv = modelViewMatrix * vec4(p, 1.); n = normalize(normalMatrix * vec3(cos(a), sin(a), -slope)); e = -mv.xyz; gl_Position = projectionMatrix * mv; }`,
      fragmentShader: `${EYE} uniform sampler2D map; uniform float time, alpha, reveal, flash; varying vec2 vu; varying vec3 n, e; ${HOLE}
        void main(){ float h = vu.y;
          float x = vu.x * 3. + h * 2.3 - time * ${L.spd.toFixed(3)} * (1.35 - h * .5);          // 斜めにねじれて速く回る
          float n1 = texture2D(map, vec2(x, h * 2.4 + ${L.off.toFixed(3)})).r;
          float n2 = texture2D(map, vec2(vu.x * 6. + h * 5.3 - time * ${(L.spd * 2.1).toFixed(3)}, h * 6.5 - n1 * .35 + ${(L.off * 3).toFixed(3)})).g;
          float m = n1 * .62 + n2 * .38;
          float streak = smoothstep(.50, .68, m), crest = smoothstep(.665, .76, m);
          vec3 col = ${L.solid ? 'mix(vec3(.0002, .01, .014), vec3(.004, .15, .15), smoothstep(.32, .7, n1))' : `mix(vec3(0., .0008, .0012), vec3(${DEEP.join(',')}), smoothstep(.38, .66, n1))`};
          col = mix(col, vec3(${TEAL.join(',')}) * ${L.bright.toFixed(2)}, streak * .92);
          float face = abs(dot(normalize(n), normalize(e)));
          col *= .3 + 1.15 * max(0., dot(normalize(n) * (gl_FrontFacing ? 1. : -1.), vec3(-.64, .34, .69)));   // 左上からの光（塊の丸み）
          float band = sin((vu.x * 3. + h * 4.2) * 6.28318 - time * ${(L.spd * 5.2).toFixed(3)} + n1 * 5.);
          col *= .52 + .7 * smoothstep(-.55, .75, band);                                          // 斜めに巻き上がる明暗の筋
          col = mix(col, vec3(.9, 2.3, 2.15) * ${L.bright.toFixed(2)}, crest);
          if (!gl_FrontFacing) col *= .06 + .8 * smoothstep(.35, .98, h);                      // 渦の目の奥は暗い
          col += vec3(.03, .55, .45) * flash * (.3 + streak);
          float a = ${L.dense.toFixed(2)} * (${L.k > 1.2 ? 'smoothstep(.4, .62, m) * smoothstep(0., .42, face)' : L.solid ? 'smoothstep(.0, .24, face + (n2 - .5) * .42)' : '(.8 + .2 * streak) * smoothstep(0., .34, face)'});
          a *= smoothstep(0., .05, h) * (1. - smoothstep(.76 + n2 * .3, 1.06, h));
          a *= smoothstep(h - .02, h + .22, reveal * 1.25);
          float eye = eyeDark(); col *= 1. - .97 * eye; a = mix(a, max(a, .88 * smoothstep(h - .02, h + .22, reveal * 1.25)), eye);
          gl_FragColor = vec4(col, a * alpha * clearing()); }` }));
    m.renderOrder = L.order; m.frustumCulled = false; parent.add(m); return m;
  });
}

/** 風の帯：曲がって昇る帯を何本もまとめて描く（形は頂点で作る）。dark＝黒い帯（重ねて暗くする） */
function ribbons(parent, u, list, { order = 3.15, dark = false, clear = true, wisp = false } = {}) {
  const SEG = LIGHT ? 22 : 30, N = list.length, per = (SEG + 1) * 2;
  const pos = new Float32Array(N * per * 3), a0 = new Float32Array(N * per * 4), a1 = new Float32Array(N * per * 4), sd = new Float32Array(N * per * 2), idx = [];
  list.forEach((r, i) => {
    for (let s = 0; s <= SEG; s++) for (let side = 0; side < 2; side++) {
      const v = i * per + s * 2 + side;
      sd.set([s / SEG, side * 2 - 1], v * 2); a0.set([r.h, r.a, r.span, r.rise], v * 4); a1.set([r.k, r.speed, r.width, r.seed], v * 4);
    }
    for (let s = 0; s < SEG; s++) { const b = i * per + s * 2; idx.push(b, b + 2, b + 1, b + 1, b + 2, b + 3); }
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('sd', new THREE.BufferAttribute(sd, 2)); g.setAttribute('p0', new THREE.BufferAttribute(a0, 4)); g.setAttribute('p1', new THREE.BufferAttribute(a1, 4)); g.setIndex(idx);
  const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms: { ...u, ...holes }, transparent: true, depthWrite: false, depthTest: false, side: THREE.DoubleSide, blending: dark ? THREE.NormalBlending : THREE.AdditiveBlending,
    vertexShader: `${FUNNEL} attribute vec2 sd; attribute vec4 p0, p1; varying vec2 v; varying float hh, seed; varying vec3 lp, camL; varying vec4 eyeC;
      void main(){ float s = sd.x, side = sd.y, h = clamp(p0.x + s * p0.w, 0., 1.15), a = p0.y + time * p1.y + s * p0.z;
        float r = prof(h) * p1.x * rad + (.15 * sin(s * 7. + p1.w * 40. + time * 12.) + .1 * sin(s * 13. - p1.w * 23. - time * 19.)) * (.35 + h);
        float w = p1.z * sin(clamp(s, .02, .98) * 3.14159) * (.45 + h * .8);
        vec3 radial = vec3(cos(a), sin(a), 0.);
        vec3 p = vec3(sway(h), h * ht) + radial * (r + side * w * .5) + vec3(0., 0., side * w * .55);
        v = sd; hh = h; seed = p1.w; ${EYEV} gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.); }`,
    fragmentShader: `${EYE} uniform sampler2D map; uniform float time, alpha, reveal, flash; varying vec2 v; varying float hh, seed; ${HOLE}
      void main(){ float s = v.x, side = v.y;
        float n1 = texture2D(map, vec2(s * 1.7 - time * 2.2 + seed, side * .22 + seed * 3.)).r, n2 = texture2D(map, vec2(s * 4. - time * 3.9, side * .6 + seed)).g;
        float edge = 1. - smoothstep(.35, 1., abs(side));
        float a = pow(sin(clamp(s, 0., 1.) * 3.14159), .75) * edge * smoothstep(.28, .75, n1 * .65 + n2 * .35);
        a *= smoothstep(hh - .02, hh + .2, reveal * 1.25) * (1. - smoothstep(.9, 1.15, hh));
        ${dark ? `vec3 col = vec3(${INK.join(',')}); a *= .92;`
          : wisp ? `a *= smoothstep(.42, .8, n2 * .6 + n1 * .4) * (1. - side * side); vec3 col = mix(vec3(.002, .13, .12), vec3(.18, 1.05, .9), n1 * n2);`
          : `float line = exp(-pow((side - .28) * 6.5, 2.)) * s;
             vec3 col = mix(vec3(.004, .3, .27), vec3(.75, 1.9, 1.75), smoothstep(.35, .95, line * (.55 + n2))); col += vec3(.04, .75, .6) * flash;`}
        ${clear && !dark ? 'a *= 1. - .92 * eyeDark();' : ''}
        gl_FragColor = vec4(col, a * alpha * ${clear ? 'clearing()' : '1.'}); }` }));
  m.renderOrder = order; m.frustumCulled = false; parent.add(m); return m;
}

/** 黒に近い嵐の空：ゆっくり流れる雲の濃淡。雷が落ちた所の雲だけが青緑に照らされる */
function sky(scene) {
  const u = { map: { value: noiseTex() }, alpha: { value: 0 }, time: { value: 0 }, flash: { value: 0 }, at: { value: new THREE.Vector2() } };
  const m = new THREE.Mesh(new THREE.PlaneGeometry(34, 46), new THREE.ShaderMaterial({ uniforms: u, transparent: true, depthWrite: false,
    vertexShader: 'varying vec2 q; void main(){ q = position.xy + modelMatrix[3].xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position.xy, -1.1, 1.); }',
    fragmentShader: `uniform sampler2D map; uniform float alpha, time, flash; uniform vec2 at; varying vec2 q;
      void main(){
        float w = texture2D(map, q * .045 + vec2(time * .011, .4)).g;
        float n = texture2D(map, q * vec2(.062, .085) + vec2(w * .5 - time * .018, w * .3 + time * .006)).r;
        float m2 = texture2D(map, q * .17 + vec2(-time * .03, w)).g;
        float cloud = smoothstep(.42, .82, n * .75 + m2 * .25);
        vec3 col = mix(vec3(.0001, .0011, .0017), vec3(.0006, .016, .019), cloud);
        float d = length((q - at) * vec2(1., .8));
        col += vec3(.012, .3, .25) * flash * (cloud * .8 + .2) * exp(-d * d * .11);
        col += (fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453) - .5) * .003;
        gl_FragColor = vec4(max(col, 0.), alpha); }` }));
  m.renderOrder = -3; m.frustumCulled = false; scene.add(m);
  return { m, u };
}

/** 盤の面に沿う光と影（まだらで、端は必ず透明） */
function pools(scene, N, order, additive = true) {
  const geo = new THREE.PlaneGeometry(2, 2), al = new THREE.InstancedBufferAttribute(new Float32Array(N), 1); geo.setAttribute('al', al);
  const mesh = new THREE.InstancedMesh(geo, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, depthTest: false, side: THREE.DoubleSide, blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending,
    vertexShader: 'attribute float al; varying vec3 c; varying float a; varying vec2 lp, wp; void main(){ lp = position.xy; c = instanceColor; a = al; vec4 w = instanceMatrix * vec4(position.xy, 0., 1.); wp = w.xy; gl_Position = projectionMatrix * modelViewMatrix * w; }',
    fragmentShader: `varying vec3 c; varying float a; varying vec2 lp, wp;
      void main(){ float r2 = dot(lp, lp); if (r2 >= 1.) discard;
        float m = sin(wp.x * 7.3 + sin(wp.y * 5.7) * 2.1) * sin(wp.y * 8.1 + sin(wp.x * 6.3) * 1.9), m2 = sin(wp.x * 19.7 + wp.y * 7.1 + m * 2.) * sin(wp.y * 21.3 - wp.x * 5.3);
        float r = r2 * (1. + .5 * m + .25 * m2);
        gl_FragColor = vec4(c, a * exp(-r * 2.8) * (1. - r2) * (1. - r2) * (.8 + .2 * m2 + .15 * m)); }` }), N);
  mesh.frustumCulled = false; mesh.renderOrder = order; mesh.count = 0;
  const o = new THREE.Object3D(), col = new THREE.Color(); let n = 0; mesh.setColorAt(0, col); scene.add(mesh);
  return { mesh, begin() { n = 0; },
    put(x, y, z, sx, sy, rgb, a) { if (n >= N || a <= .004) return; o.position.set(x, y, z); o.scale.set(sx, sy, 1); o.updateMatrix(); mesh.setMatrixAt(n, o.matrix); al.array[n] = Math.min(1, a); mesh.setColorAt(n++, col.setRGB(rgb[0], rgb[1], rgb[2])); },
    end() { mesh.count = n; mesh.instanceMatrix.needsUpdate = true; mesh.instanceColor.needsUpdate = true; al.needsUpdate = true; mesh.visible = n > 0; } };
}

/** 空中の雲のかたまり（ふちがほどけた立体）と、風に流れる細長いしぶき。どちらも向き・長さを持てる。put(位置, 向き, 長さ, 太さ, 色, 濃さ) */
function blobs(scene, N, order, { additive = true, soft = 2.2, ragged = false } = {}) {
  const geo = new THREE.IcosahedronGeometry(1, ragged ? 2 : 1), al = new THREE.InstancedBufferAttribute(new Float32Array(N), 1); geo.setAttribute('al', al);
  const mesh = new THREE.InstancedMesh(geo, new THREE.ShaderMaterial({ uniforms: { ...holes, map: { value: noiseTex() } }, transparent: true, depthWrite: false, depthTest: false, blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending,
    vertexShader: 'attribute float al; varying vec3 c, n, e, lp; varying float a; void main(){ lp = position + vec3(instanceMatrix[3].xyz) * .21; vec4 mv = modelViewMatrix * instanceMatrix * vec4(position,1.); n = normalize(normalMatrix * mat3(instanceMatrix) * normal); e = -mv.xyz; c = instanceColor; a = al; gl_Position = projectionMatrix * mv; }',
    fragmentShader: `uniform sampler2D map; varying vec3 c, n, e, lp; varying float a; ${HOLE}
      void main(){ float f = pow(abs(dot(normalize(n), normalize(e))), ${soft.toFixed(2)});
        ${ragged ? 'f *= smoothstep(.3, .75, texture2D(map, lp.xy * .55 + lp.z * .23).r * .65 + texture2D(map, lp.yz * 1.3).g * .35) * 1.35;' : ''}
        gl_FragColor = vec4(c, a * f * clearing()); }` }), N);
  mesh.frustumCulled = false; mesh.renderOrder = order; mesh.count = 0;
  const o = new THREE.Object3D(), col = new THREE.Color(), X = new THREE.Vector3(1, 0, 0), d = new THREE.Vector3(); let n = 0;
  mesh.setColorAt(0, col); scene.add(mesh);
  return { mesh, begin() { n = 0; },
    put(x, y, z, dir, len, th, rgb, a) {
      if (n >= N || a <= .004) return;
      o.position.set(x, y, z); if (dir) o.quaternion.setFromUnitVectors(X, d.copy(dir).normalize()); else o.quaternion.identity();
      o.scale.set(len * .5, th * .5, th * .5); o.updateMatrix(); mesh.setMatrixAt(n, o.matrix); al.array[n] = Math.min(1, a); mesh.setColorAt(n++, col.setRGB(rgb[0], rgb[1], rgb[2]));
    },
    end() { mesh.count = n; mesh.instanceMatrix.needsUpdate = true; mesh.instanceColor.needsUpdate = true; al.needsUpdate = true; mesh.visible = n > 0; } };
}

/** 光のかたまり（ふちの無い立体） */
function glow(scene, rgb, order) {
  const u = { alpha: { value: 0 }, tint: { value: new THREE.Vector3(...rgb) } };
  const m = new THREE.Mesh(new THREE.SphereGeometry(1, 28, 20), new THREE.ShaderMaterial({ uniforms: u, transparent: true, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending,
    vertexShader: 'varying vec3 n, e; void main(){ vec4 mv = modelViewMatrix * vec4(position,1.); n = normalize(normalMatrix * normal); e = -mv.xyz; gl_Position = projectionMatrix * mv; }',
    fragmentShader: 'varying vec3 n, e; uniform vec3 tint; uniform float alpha; void main(){ float f = pow(abs(dot(normalize(n), normalize(e))), 3.4); gl_FragColor = vec4(tint, alpha * f); }' }));
  m.renderOrder = order; m.frustumCulled = false; scene.add(m);
  return (p, s, a, sz = 1) => { m.visible = a > .005 && s > .01; if (!m.visible) return; m.position.copy(p); m.scale.set(s, s, s * sz); u.alpha.value = a; };
}

/* ---------- 稲妻：折れて枝分かれする立体の筋。白い芯・青緑の縁・淡い光の3重 ---------- */
function bolts(scene, N, order) {
  const geo = new THREE.CylinderGeometry(1, 1, 1, 7, 1, true); geo.rotateX(Math.PI / 2);
  const layer = (radius, rgb, soft, o) => {
    const u = { alpha: { value: 0 }, tint: { value: new THREE.Vector3(...rgb) } };
    const m = new THREE.InstancedMesh(geo, new THREE.ShaderMaterial({ uniforms: u, transparent: true, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending,
      vertexShader: 'varying vec3 n, e; void main(){ vec4 mv = modelViewMatrix * instanceMatrix * vec4(position,1.); n = normalize(normalMatrix * mat3(instanceMatrix) * normal); e = -mv.xyz; gl_Position = projectionMatrix * mv; }',
      fragmentShader: `uniform vec3 tint; uniform float alpha; varying vec3 n, e; void main(){ float f = pow(abs(dot(normalize(n), normalize(e))), ${soft.toFixed(2)}); gl_FragColor = vec4(tint, alpha * f); }` }), N);
    m.frustumCulled = false; m.renderOrder = o; m.count = 0; m.visible = false; scene.add(m);
    return { m, u, radius };
  };
  const layers = [layer(.2, [.006, .42, .35], 3.2, order), layer(.083, [.12, 1.35, 1.12], 1.7, order + .01), layer(.043, [2.3, 2.75, 2.65], .35, order + .02)];
  const o = new THREE.Object3D(), d = new THREE.Vector3(), Z = new THREE.Vector3(0, 0, 1);
  let list = [];
  return {
    /** segs＝[{ a, b, r（太さの倍率）, d（上からの到達の割合0〜1）}]。d の順に並べ替える */
    set(segs) {
      list = [...segs].sort((p, q) => p.d - q.d).slice(0, N);
      for (const L of layers) {
        list.forEach((s, i) => { d.copy(s.b).sub(s.a); const len = d.length() || 1e-4; o.position.copy(s.a).addScaledVector(d, .5); o.quaternion.setFromUnitVectors(Z, d.divideScalar(len)); o.scale.set(L.radius * s.r, L.radius * s.r, len + L.radius * s.r * .7); o.updateMatrix(); L.m.setMatrixAt(i, o.matrix); });
        L.m.instanceMatrix.needsUpdate = true;
      }
    },
    /** front＝上から何割まで届いたか、a＝芯の濃さ、g＝まわりの光の濃さ */
    show(front, a, g) {
      let n = 0; while (n < list.length && list[n].d <= front) n++;
      layers.forEach((L, i) => { L.m.count = n; const al = i === 2 ? a : i === 1 ? Math.max(a * .9, g * .6) : g * .55; L.u.alpha.value = al; L.m.visible = n > 0 && al > .005; });
    },
  };
}
/** from から to へ、折れ曲がる道（中点をずらして分ける） */
function jag(from, to, levels, spread, seed) {
  let pts = [from.clone(), to.clone()];
  for (let l = 0, s = spread; l < levels; l++, s *= .52) {
    const next = [pts[0]];
    for (let i = 1; i < pts.length; i++) {
      const m = pts[i - 1].clone().add(pts[i]).multiplyScalar(.5), k = seed + l * 131 + i * 17;
      m.x += (H(k) - .5) * 2 * s; m.y += (H(k + 1) - .5) * 1.2 * s; m.z += (H(k + 2) - .5) * s;
      next.push(m, pts[i]);
    }
    pts = next;
  }
  return pts;
}
/** 本流1本と枝 */
function stroke(from, to, seed) {
  const trunk = jag(from, to, 6, .55, seed), n = trunk.length - 1, segs = [];
  for (let i = 0; i < n; i++) segs.push({ a: trunk[i], b: trunk[i + 1], r: (1.15 - .25 * (i / n)) * (1 - .68 * seg(i / n, .8, .98)), d: (i + 1) / n });   // 札の近くは細く（割れる所を隠さない）
  const dir = new THREE.Vector3(), side = new THREE.Vector3();
  [6, 13, 19, 27, 34, 41, 49].forEach((at, k) => {
    const root = trunk[at]; dir.copy(trunk[Math.min(n, at + 10)]).sub(root).normalize();
    side.set((k % 2 ? 1 : -1) * (.55 + H(seed + k) * .6), (H(seed + k + 5) - .5) * 1.1, (H(seed + k + 9) - .4) * .7);
    const len = (.55 + H(seed + k + 20) * 1.05) * (1 - at / n * .45);
    const end = root.clone().addScaledVector(dir, len * .75).addScaledVector(side, len * .75); end.z = Math.max(.1, end.z);
    const b = jag(root, end, 4, len * .16, seed + 900 + k * 37);
    for (let i = 0; i < b.length - 1; i++) segs.push({ a: b[i], b: b[i + 1], r: .46 * (1 - i / b.length * .75), d: (at + i * .6) / n });
    if (k % 3 === 1) { const from2 = b[7], end2 = from2.clone().add(side.clone().multiplyScalar(-.25)).addScaledVector(dir, .42); end2.z = Math.max(.1, end2.z); const c = jag(from2, end2, 3, .09, seed + 1700 + k); for (let i = 0; i < c.length - 1; i++) segs.push({ a: c[i], b: c[i + 1], r: .22, d: (at + 5 + i * .5) / n }); }
  });
  return segs;
}

/* ---------- 砕ける札：厚みのある不ぞろいの破片 ---------- */
const CR = CH / CW;   // 札の縦÷横
function shardShapes() {
  const NX = 3, NY = 3, pts = [];
  for (let j = 0; j <= NY; j++) for (let i = 0; i <= NX; i++) {
    const inx = i > 0 && i < NX, iny = j > 0 && j < NY, k = j * 7 + i;
    pts.push([i / NX - .5 + (inx ? (H(k + 3) - .5) * .17 : 0), (j / NY - .5) * CR + (iny ? (H(k + 31) - .5) * .17 : 0)]);
  }
  const P = (i, j) => pts[j * (NX + 1) + i], list = [];
  for (let j = 0; j < NY; j++) for (let i = 0; i < NX; i++) {
    const q = [P(i, j), P(i + 1, j), P(i + 1, j + 1), P(i, j + 1)];
    if ((i + j) % 2) list.push([q[0], q[1], q[2]], [q[0], q[2], q[3]]); else list.push([q[0], q[1], q[3]], [q[1], q[2], q[3]]);
  }
  return list;   // 18枚（全部合わせると元の札の形）
}
/** 多角形（反時計回り）に厚みを付ける。面の組：0＝上、1＝下、2＝割れ口 */
function prism(poly, t) {
  const cx = poly.reduce((s, p) => s + p[0], 0) / poly.length, cy = poly.reduce((s, p) => s + p[1], 0) / poly.length;
  const pos = [], uv = [], g = new THREE.BufferGeometry(), v = (p, z, u, w) => { pos.push(p[0] - cx, p[1] - cy, z); uv.push(u, w); };
  let start = 0; const group = m => { const n = pos.length / 3; g.addGroup(start, n - start, m); start = n; };
  for (let i = 1; i < poly.length - 1; i++) for (const p of [poly[0], poly[i], poly[i + 1]]) v(p, t / 2, p[0] + .5, p[1] / CR + .5); group(0);
  for (let i = 1; i < poly.length - 1; i++) for (const p of [poly[0], poly[i + 1], poly[i]]) v(p, -t / 2, .5 - p[0], p[1] / CR + .5); group(1);
  for (let i = 0; i < poly.length; i++) { const a = poly[i], b = poly[(i + 1) % poly.length]; for (const [p, z] of [[a, t / 2], [a, -t / 2], [b, -t / 2], [a, t / 2], [b, -t / 2], [b, t / 2]]) v(p, z, 0, 0); } group(2);
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.computeVertexNormals();
  return { geo: g, cx, cy };
}

/* ---------- 火花（three.quarks）。読めない時は自前の粒だけ ---------- */
function sparks(tq, parent, u) {
  const batch = new tq.BatchedRenderer();
  const c = document.createElement('canvas'); c.width = c.height = 64;
  const g = c.getContext('2d'), f = g.createRadialGradient(32, 32, 0, 32, 32, 31); f.addColorStop(0, '#fff'); f.addColorStop(.35, 'rgba(255,255,255,.6)'); f.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = f; g.fillRect(0, 0, 64, 64);
  const map = new THREE.CanvasTexture(c); map.colorSpace = THREE.SRGBColorSpace;
  const V4 = (r, g_, b, a) => new tq.Vector4(r, g_, b, a);
  const ps = new tq.ParticleSystem({ looping: false, autoDestroy: false, worldSpace: false, duration: 1.2, startLife: new tq.IntervalValue(.25, .95), startSpeed: new tq.IntervalValue(2.5 * u, 9 * u), startSize: new tq.IntervalValue(.04 * u, .11 * u),
    startColor: new tq.ColorRange(V4(.6, 1.2, 1.05, .8), V4(.03, .8, .65, .8)), emissionOverTime: new tq.ConstantValue(0), emissionBursts: [{ time: 0, count: new tq.ConstantValue(LIGHT ? 70 : 100), cycle: 1, interval: .01, probability: 1 }],
    shape: new tq.ConeEmitter({ radius: .9 * u, angle: 1.25, thickness: .35, arc: TAU }), material: new THREE.MeshBasicMaterial({ map, transparent: true, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending }), renderOrder: 3.8,
    renderMode: tq.RenderMode.StretchedBillBoard, rendererEmitterSettings: { speedFactor: .035, lengthFactor: 2.4 },
    behaviors: [new tq.ApplyForce(new tq.Vector3(0, 0, -1), new tq.ConstantValue(9 * u)), new tq.ColorOverLife(new tq.ColorRange(V4(1, 1, 1, 1), V4(.18, 1, .8, 0)))] });
  parent.add(ps.emitter); batch.addSystem(ps); ps.pause();
  let at = -1;
  return (local, x, y) => {
    if (!batch.parent) { let root = parent; while (root.parent) root = root.parent; root.add(batch); }
    ps.emitter.position.set(x, y, .12); ps.emitter.updateWorldMatrix(true, false);
    if (!(local >= 0 && local <= 1.2)) { if (at >= 0) { ps.restart(); ps.pause(); at = -1; } }
    else {
      if (at < 0 || local < at || local - at > .25) { ps.restart(); at = 0; while (at + 1 / 30 < local) { ps.update(1 / 30); at += 1 / 30; } }
      ps.update(Math.max(1e-4, local - at)); at = local;
    }
    for (const b of batch.batches) b.update();
  };
}

/* ---------- 選べる札の縁：札の形に沿った、厚みのある枠と、縁から立ちのぼる薄い光。単位は札の幅＝1 ---------- */
function frames(scene, count) {
  const rrect = (hw, hh, r, p) => {
    p.moveTo(-hw + r, -hh); p.lineTo(hw - r, -hh); p.absarc(hw - r, -hh + r, r, -Math.PI / 2, 0); p.lineTo(hw, hh - r); p.absarc(hw - r, hh - r, r, 0, Math.PI / 2);
    p.lineTo(-hw + r, hh); p.absarc(-hw + r, hh - r, r, Math.PI / 2, Math.PI); p.lineTo(-hw, -hh + r); p.absarc(-hw + r, -hh + r, r, Math.PI, Math.PI * 1.5); return p;
  };
  const shape = rrect(.555, CR / 2 + .055, .11, new THREE.Shape());
  shape.holes.push(rrect(.51, CR / 2 + .01, .07, new THREE.Path()));
  const geo = new THREE.ExtrudeGeometry(shape, { depth: .05, bevelThickness: .025, bevelSize: .02, bevelSegments: 2, curveSegments: 6 });
  const mat = new THREE.MeshStandardMaterial({ color: 0x9ffbe6, metalness: .45, roughness: .22, emissive: 0x12a88f, emissiveIntensity: 1, transparent: true });
  // 立ちのぼる光：縁の上に立つ、外へ少し開いた薄い壁。明るい所が縁を回る
  const pts = rrect(.545, CR / 2 + .045, .1, new THREE.Shape()).getSpacedPoints(72), pos = [], uv = [], idx = [];
  pts.forEach((p, i) => { pos.push(p.x, p.y, 0, p.x * 1.08, p.y * 1.06, 1); uv.push(i / (pts.length - 1), 0, i / (pts.length - 1), 1); if (i) { const b = (i - 1) * 2; idx.push(b, b + 2, b + 1, b + 1, b + 2, b + 3); } });
  const wallGeo = new THREE.BufferGeometry(); wallGeo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); wallGeo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); wallGeo.setIndex(idx);
  const u = { alpha: { value: 0 }, time: { value: 0 } };
  const wallMat = new THREE.ShaderMaterial({ uniforms: u, transparent: true, depthWrite: false, depthTest: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
    vertexShader: 'varying vec2 v; void main(){ v = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: `uniform float alpha, time; varying vec2 v;
      void main(){ float run = smoothstep(.55, 1., sin((v.x * 2. - time * .8) * 6.28318) * .5 + .5);
        gl_FragColor = vec4(mix(vec3(.03, .75, .6), vec3(.5, 1.7, 1.5), run), alpha * pow(1. - v.y, 1.7) * (.55 + .45 * run)); }` });
  const list = Array.from({ length: count }, () => {
    const frame = new THREE.Mesh(geo, mat), wall = new THREE.Mesh(wallGeo, wallMat);
    frame.renderOrder = 3.42; wall.renderOrder = 3.43; for (const m of [frame, wall]) { m.frustumCulled = false; m.visible = false; scene.add(m); }
    return { frame, wall };
  });
  /** k＝0〜1（選べる間は1）。出る時は少し大きい所から札の縁に寄る */
  return (i, at, w, k, clock) => {
    const { frame, wall } = list[i];
    frame.visible = wall.visible = k > .004; if (!frame.visible) return;
    const size = w * (1 + .14 * (1 - k)), beat = .5 + .5 * Math.sin(clock * 5);
    frame.position.set(at.x, at.y, .075); frame.scale.set(size, size, w);
    wall.position.set(at.x, at.y, .1); wall.scale.set(size, size, w * (.2 + .05 * beat));
    mat.opacity = k; mat.emissiveIntensity = .55 + .4 * beat; u.alpha.value = k * (.28 + .12 * beat); u.time.value = clock;
  };
}

/* ---------- 選ぶ時の「相手」「自分」の札と、タップする所 ---------- */
function panel(C, choose) {
  const box = document.createElement('div');
  box.id = 'cyclone'; box.style.cssText = 'position:fixed;inset:0;pointer-events:none;z-index:8;display:none';
  const css = document.createElement('style');
  css.textContent = `html,body{user-select:none;-webkit-user-select:none;-webkit-touch-callout:none}   /* ダブルタップで画面が青く選択されないように（この見本だけ） */
#cyclone button{position:absolute;left:0;top:0;margin:0;padding:0;border:0;background:none;min-height:0;touch-action:manipulation;pointer-events:auto;cursor:pointer;border-radius:8px}
#cyclone button:focus-visible{outline:3px solid #fff;outline-offset:2px}
#cyclone .cap{position:absolute;left:50%;transform:translateX(-50%);padding:1px 8px 2px;border-radius:9px;background:#2f52a8;color:#fff;font-size:12px;font-weight:800;line-height:1.4;white-space:nowrap;box-shadow:0 0 10px rgba(0,0,0,.6);pointer-events:none}
#cyclone .cap.opp{background:#a63f47}`;
  box.appendChild(css);
  const spots = C.targets.map((T, i) => {
    const b = document.createElement('button'); b.type = 'button'; b.dataset.t = i; b.setAttribute('aria-label', `${T.owner ? '相手' : '自分'}の${T.faceUp ? T.name : '伏せカード'}（左から${T.col + 1}番目）を破壊する`);
    const cap = document.createElement('span'); cap.className = 'cap' + (T.owner ? ' opp' : ''); cap.textContent = T.owner ? '相手' : '自分';
    box.appendChild(b); box.appendChild(cap); return { b, cap };
  });
  // 押した瞬間に決まる（雷はすぐ落ちる）
  box.addEventListener('pointerdown', e => { const el = e.target.closest('button'); if (el && e.isPrimary && !(e.button > 0)) choose(+el.dataset.t); });
  box.addEventListener('click', e => { const el = e.target.closest('button'); if (el && e.detail === 0) choose(+el.dataset.t); });   // キーボードで押した時
  C.ui.appendChild(box);
  return { box, spots };
}

/** ctx.cyclone：{ ui, targets:[{ el, owner（持ち主0/1）, side（置いてある側）, col, faceUp, name, face（表の絵の canvas）}], others:[選べない盤の札], piles:[自分の墓地, 相手の墓地], counts, base }／cast：{ face, from, to, gy } */
export function build(ctx) {
  begin(ctx);
  const st = stage(ctx), { scene } = st, C = ctx.cyclone;
  let ENV = false; const addOrig = scene.add.bind(scene); scene.add = (...os) => { for (const o of os) if (ENV || o.renderOrder < 0) o.traverse(c => (c.layers.enable(3), digi(c.material))); return addOrig(...os); };   // 空・渦・光の粒など背景の層は、普通の絵には描かず、点々の地図（層3）にだけ描く
  const ENVW = fn => (...a) => { ENV = true; try { return fn(...a); } finally { ENV = false; } };
  const board = at3d(ctx.board) || { x: 0, y: 0, w: 5.6, h: 8 };
  const bx = board.x, by = board.y, bw = board.w, bh = board.h;
  const back = tex(cardBack());
  const cc = ctx.cast, to = cc ? cc.to : { x: bx, y: by - bh * .28, w: .7 }, kc = to.w / CW;
  const TG = C.targets.map(T => { const at = at3d(T.el.getBoundingClientRect()); return { ...T, at, w: Math.min(at.w, at.h / CR) }; });
  const gyAt = C.piles.map(e => at3d(e.getBoundingClientRect()));

  /* 背景 */
  const bg = ENVW(sky)(scene); digi(bg.m.material, SKYK, .3);
  const common = () => ({ map: { value: noiseTex() }, time: { value: 0 }, alpha: { value: 0 }, reveal: { value: 1 }, flash: { value: 0 }, rad: { value: 1 }, ht: { value: HT } });
  // 盤の外まで大きく巻く風（下の描画面）
  const farU = common(); farU.ht.value = 2.4;
  const farGroup = new THREE.Group(); farGroup.position.set(bx, by, .06); scene.add(farGroup);
  const far = ribbons(farGroup, farU, Array.from({ length: LIGHT ? 26 : 36 }, (_, i) => ({ h: H(i + 3) * .7, a: H(i + 4) * TAU, span: .55 + H(i + 5) * .85, rise: .12 + H(i + 6) * .3, k: 1.9 + H(i + 7) * 2.6, speed: 1.9 + H(i + 8) * 1.6, width: .45 + H(i + 9) * .8, seed: H(i + 10) })), { order: -1.6, clear: false, wisp: true });
  const cloudLow = blobs(scene, LIGHT ? 36 : 52, -1.7, { additive: false, soft: 1.5, ragged: true });
  const floor = ENVW(pools)(scene, 24, -1.5), shade = ENVW(pools)(scene, 12, -1.55, false), lift = ENVW(pools)(scene, 16, 3.25);

  /* サイクロン */
  const main = common();
  const tornado = new THREE.Group(); tornado.position.set(bx, by, .02); scene.add(tornado);
  shells(tornado, main);
  const rib = (n, seed, o) => Array.from({ length: n }, (_, i) => { const k = seed + i * 13; return { h: Math.pow(H(k + 1), 1.15) * .92 - .02, a: H(k + 2) * TAU, span: 1.05 + H(k + 3) * 1.65, rise: .07 + H(k + 4) * .23, k: o.k0 + H(k + 5) * o.k1, speed: (o.s0 + H(k + 6) * o.s1) * (1.35 - Math.pow(H(k + 1), 1.15) * .6), width: o.w0 + H(k + 7) * o.w1, seed: H(k + 8) }; });
  ribbons(tornado, main, rib(LIGHT ? 30 : 42, 40, { k0: .8, k1: .45, s0: 7.2, s1: 4.0, w0: .18, w1: .34 }), { order: 3.14, dark: true });
  ribbons(tornado, main, rib(LIGHT ? 32 : 44, 700, { k0: .95, k1: .55, s0: 8.4, s1: 4.6, w0: .07, w1: .2 }), { order: 3.18 });
  ribbons(tornado, main, rib(LIGHT ? 18 : 26, 1900, { k0: 1.05, k1: .5, s0: 6.0, s1: 3.0, w0: .1, w1: .22 }), { order: 3.19, dark: true });   // 手前をよぎる黒い帯
  const crown = blobs(scene, LIGHT ? 40 : 56, 3.13, { additive: false, soft: 1.5, ragged: true });
  const spray = blobs(scene, LIGHT ? 140 : 220, 3.3, { soft: 1.2 });
  const gust = blobs(scene, LIGHT ? 204 : 300, 3.34, { soft: 2.4 });                       // 風の筋（細長い光）
  const puff = blobs(scene, LIGHT ? 80 : 108, 3.32, { additive: false, soft: 1.5, ragged: true });   // ちぎれて飛ぶ雲
  const inner = [glow(scene, [.015, .8, .64], 3.07), glow(scene, [.4, 1.8, 1.5], 3.12)];

  /* 雷と閃光 */
  const bolt = bolts(scene, 260, 3.6), arc = bolts(scene, 120, 3.55);
  const flashA = glow(scene, [.2, 1.5, 1.28], 3.7), flashB = glow(scene, [.12, .45, 1.6], 3.65);
  const chips = blobs(scene, LIGHT ? 120 : 190, 3.75, { soft: 1.0 });
  const smoke = blobs(scene, 34, 3.45, { additive: false, soft: 1.4, ragged: true });

  /* 発動した札と、壊される札の破片 */
  const castCard = cc ? (() => { const holder = new THREE.Group(), card = makeCard(tex(cc.face), back); holder.add(card); scene.add(holder); holder.visible = false; return { holder, card }; })() : null;
  const top = new THREE.MeshBasicMaterial({ map: back, transparent: true }), under = new THREE.MeshBasicMaterial({ map: back, transparent: true });
  const edge = new THREE.MeshStandardMaterial({ color: 0xcdbb92, roughness: .5, emissive: 0x2affd0, emissiveIntensity: 0, transparent: true });
  const faces = new Map(), faceTex = i => { let t = faces.get(i); if (!t) faces.set(i, t = tex(TG[i].face)); return t; };
  const shapes = shardShapes();
  const shards = shapes.map(poly => { const p = prism(poly, .03), m = new THREE.Mesh(p.geo, [top, under, edge]); m.renderOrder = 3.5; m.visible = false; scene.add(m); return { m, cx: p.cx, cy: p.cy }; });
  // 破片の飛び方は、始める前に1回だけ計算しておく（雷の瞬間に計算しない）。単位は札の幅＝1、上は y
  const motion = ctx.physics.bake(ctx.physics.lib, shards.map((s, i) => {
    const d = Math.hypot(s.cx, s.cy / CR) + .12, push = 1.8 + H(i + 61) * 3.0;
    return { pos: [s.cx, .06, -s.cy], vel: [s.cx / d * push + (H(i + 62) - .5) * 1.4, 3.4 + H(i + 63) * 5.2 * (1.2 - d), -s.cy / d * push * .8 + (H(i + 64) - .5) * 1.6 + .5], spin: [(H(i + 65) - .5) * 22, (H(i + 66) - .5) * 18, (H(i + 67) - .5) * 22], rot: [-Math.PI / 2, 0, 0] };
  }), { seconds: 1.6, gravity: 19, bounce: .34, size: [.34, .45, .05] });

  let grains = null;
  if (ctx.ext?.tq) try { grains = sparks(ctx.ext.tq, scene, to.w); } catch (e) { console.warn('粒の部品を使えません', e); }
  const look = ctx.ext?.look || null;

  /* 札の目印：上に浮かぶ青緑の結晶 */
  const gemMat = new THREE.MeshStandardMaterial({ color: 0xbffff0, metalness: .6, roughness: .15, emissive: 0x14b89c, emissiveIntensity: .9, flatShading: true, transparent: true });
  const gems = TG.map(() => { const m = new THREE.Mesh(new THREE.OctahedronGeometry(1, 0), gemMat); m.renderOrder = 3.45; m.visible = false; scene.add(m); return m; });

  const rim = frames(scene, TG.length);

  /* ---- 選ぶ ---- */
  // 対戦で選び終えている時（C.skipPick＝{i}）：選ぶ場面（HOLD）と自動の指を飛ばす。最初の0.7秒（嵐が立ち上がる所）は早送りで、すぐ雷へ
  const SKIP = !!C.skipPick, SKT = SKIP ? HOLD - 1000 : 0, tb = t0 => (!SKIP ? t0 : t0 < 700 ? t0 * (HOLD - 300) / 700 : t0 + SKT);
  const sel = { i: SKIP ? (C.skipPick.i | 0) : -1 };
  let waitFrom = 0, idle = 0, cur = 0, onUi = () => {};
  const now = () => performance.now();
  const firstOpp = Math.max(0, TG.findIndex(T => T.owner === 1));
  const chosen = () => (sel.i >= 0 ? sel.i : firstOpp);
  const choosing = () => cur >= HOLD - 1 && cur <= HOLD + 1 && sel.i < 0;
  const ui = panel(C, i => { if (!choosing()) return; sel.i = i; onUi('pick'); C.onDone?.(i); ctx.redraw?.(); });   // C.onDone(i)＝選んだ候補の番号を返す（人が3Dの中で選んだ時）

  let measured = null;
  const layout2d = () => {   // 札の画面の位置（卓が傾き終わった後に、画面の大きさごとに1回だけ測る）
    if (measured && measured.W === innerWidth && measured.Hh === innerHeight) return measured;
    return measured = { W: innerWidth, Hh: innerHeight, rects: TG.map(T => T.el.getBoundingClientRect()) };
  };
  const drawPanel = (t, pickK) => {
    const showing = !SKIP && t >= HOLD - 600 && t < HOLD + 200;
    if (ui.box.style.display !== (showing ? '' : 'none')) ui.box.style.display = showing ? '' : 'none';
    if (!showing) return;
    const L = layout2d(), waiting = choosing(), a = seg(t, HOLD - 450, HOLD - 80) * (1 - seg(t, HOLD, HOLD + 150));
    ui.spots.forEach(({ b, cap }, i) => {
      const r = L.rects[i], w = Math.max(44, r.width + 8), h = Math.max(44, r.height + 8);
      b.style.width = w + 'px'; b.style.height = h + 'px'; b.style.transform = `translate(${r.left + r.width / 2 - w / 2}px,${r.top + r.height / 2 - h / 2}px)`;
      b.style.pointerEvents = waiting ? 'auto' : 'none';
      cap.style.left = (r.left + r.width / 2) + 'px'; cap.style.top = (r.bottom + 1) + 'px'; cap.style.opacity = a;
    });
  };
  // 選ぶ間：選べない札は沈めて、選べる札の所は風をよける
  const setPick = (pickK, aim) => {
    for (const e of C.others) e.style.filter = pickK > .004 ? `brightness(${1 - .55 * pickK})` : '';
    holes.hk.value = Math.max(pickK, aim) * .94;
    if (holes.hk.value > .004) {
      const L = layout2d(), px = ctx.renderer.getPixelRatio();
      holes.hc.value.forEach((v, i) => { const r = L.rects[i]; const k = aim > 0 && i !== chosen() ? Math.max(.001, pickK) : 1;   // 選んだ後は、ほかの札の穴を閉じる
        if (r) v.set((r.left + r.width / 2) * px, (innerHeight - r.top - r.height / 2) * px, r.width * px * .95 * k, r.height * px * .9 * k); else v.set(-9e3, -9e3, 1, 1); });
    }
  };

  /* ---- 画面の位置 → 盤の上の高さ z の点（雷の出どころを画面の上の端にするため） ---- */
  const ray = new THREE.Raycaster(), inv = new THREE.Matrix4(), ndc = new THREE.Vector2(), plane = new THREE.Plane(new THREE.Vector3(0, 0, 1), 0);
  const onScreen = (sx, sy, z, out_) => {
    const parent = tornado.parent; parent.updateMatrixWorld(); ctx.camera.updateMatrixWorld();
    ray.setFromCamera(ndc.set(sx / innerWidth * 2 - 1, 1 - sy / innerHeight * 2), ctx.camera); ray.ray.applyMatrix4(inv.copy(parent.matrixWorld).invert());
    plane.constant = -z; return ray.ray.intersectPlane(plane, out_) || out_.set(bx, by + bh * .4, z);
  };
  let built = '';
  const buildBolt = i => {
    const key = i + ':' + innerWidth + 'x' + innerHeight; if (key === built) return; built = key;
    const T = TG[i], L = layout2d(), r = L.rects[i], cx = r.left + r.width / 2, mid = ctx.board.left + ctx.board.width / 2;
    // 斜め上の画面の端から落とす（札が左なら右上から、右なら左上から）
    const from = onScreen(mid + (cx <= mid + 1 ? 1 : -1) * Math.min(ctx.board.width * .3, 150), 6, 4.6, V(0, 0, 0));
    bolt.set(stroke(from, V(T.at.x, T.at.y, .07), 40 + i * 211));
  };
  const arcsFor = (list, tick, amp) => {   // 札の縁をはう小さな放電（帯電）
    const segs = [];
    for (const [i, n] of list) {
      const T = TG[i], w = T.w, h = w * CR;
      for (let k = 0; k < n; k++) {
        const seed = i * 97 + k * 13 + tick * 7, side = Math.floor(H(seed) * 4), u = H(seed + 1) - .5;
        const a = V(T.at.x + (side < 2 ? u * w : (side === 2 ? -.5 : .5) * w), T.at.y + (side < 2 ? (side ? .5 : -.5) * h : u * h), .08);
        const b = a.clone().add(V((H(seed + 2) - .5) * w * .8, (H(seed + 3) - .5) * h * .55, (.1 + H(seed + 4) * .4) * amp));
        const p = jag(a, b, 3, w * .13, seed);
        for (let s = 0; s < p.length - 1; s++) segs.push({ a: p[s], b: p[s + 1], r: .12, d: 0 });
      }
    }
    arc.set(segs);
  };

  /* ---- 突風 ---- */
  const G0 = V(0, 0, 0), G1 = V(0, 0, 0), GD = V(0, 0, 0);
  // 吸い込まれる流れ：外から回り込みながら根元へ寄り、巻き上がる（中心へ向かう放射の線にならない向き）
  const inflow = (n, p, o) => {
    const r = (3 + H(n + 203) * 3.2) * (1 - p) + .5, a = H(n + 204) * TAU + p * 2.0 + p * p * 2.8;
    return o.set(bx + Math.cos(a) * r, by + Math.sin(a) * r * 1.2, .14 + H(n + 205) * .55 + p * p * (.35 + H(n + 206) * 2.1));
  };
  // 手前と盤の外を横切る風：渦の回る向き（手前は右へ、奥は左へ）に吹き、渦の方へ少し引かれる
  const across = (n, p, o) => {
    const lane = (H(n + 233) - .5) * bh * 1.15, way = lane < 0 ? 1 : -1;
    return o.set(bx + way * (p - .5) * (bw + 4.5), by + lane * (1 - .34 * Math.sin(p * Math.PI)) + Math.sin(p * 8 + n) * .1 + way * (p - .5) * (H(n + 236) - .3) * 1.6, .45 + H(n + 234) * 1.75 + Math.sin(p * Math.PI) * .25);
  };
  const stream = (path, n, p, len, th, rgb, a) => { path(n, p, G0); path(n, p + .012, G1); GD.copy(G1).sub(G0); gust.put(G0.x, G0.y, G0.z, GD, len, th, rgb, a); };
  const drawGusts = (t, clock, wind) => {
    gust.begin(); puff.begin();
    const surge = .72 + .28 * Math.sin(clock * 6.1) * Math.sin(clock * 2.3 + 1);
    if (wind > .004) {
      for (let n = 0, nn = LIGHT ? 80 : 120; n < nn; n++) {
        const p = (H(n + 201) + clock * (.85 + H(n + 202) * .85)) % 1;
        stream(inflow, n, p, .35 + H(n + 207) * 1.0, .03 + H(n + 208) ** 3 * .11, n % 11 === 0 ? WHITE : n % 3 ? ICE : TEAL, wind * surge * Math.sin(p * Math.PI) * (1 - .9 * seg(p, .42, .78)) * (.32 + .5 * H(n + 209)));
      }
      for (let n = 0, nn = LIGHT ? 30 : 44; n < nn; n++) {
        const p = (H(n + 231) + clock * (1.1 + H(n + 232) * 1.1)) % 1, gale = .45 + .55 * Math.max(0, Math.sin(clock * 4.4 + H(n + 235) * 2.2));
        stream(across, n, p, .9 + H(n + 237) * 1.8, .05 + H(n + 238) ** 2 * .17, n % 8 === 0 ? WHITE : ICE, wind * gale * Math.sin(p * Math.PI) * (.16 + .3 * H(n + 239)));
      }
      for (let n = 0, nn = LIGHT ? 28 : 40; n < nn; n++) {
        const path = n % 2 ? inflow : across, p = (H(n + 261) + clock * (.7 + H(n + 262) * .7)) % 1, s = .22 + H(n + 263) * .45;
        path(n * 3 + 1, p, G0); path(n * 3 + 1, p + .012, G1); GD.copy(G1).sub(G0);
        puff.put(G0.x, G0.y, G0.z, GD, s * 3.4, s, n % 3 ? [.0004, .012, .015] : [.008, .2, .19], wind * surge * Math.sin(p * Math.PI) * .55);
      }
    }
    if (wind > .004) {
      const rad = main.rad.value, ht = main.ht.value;
      for (let n = 0, nn = LIGHT ? 22 : 30; n < nn; n++) {
        const run = H(n + 321) + clock * (1.15 + H(n + 322) * .9), p = run % 1, h = .12 + H(n + 323) * .78, a = H(n + 324) * TAU + Math.floor(run) * 2.4, r = prof(h) * rad * .9;
        const x = bx + swayX(h, clock) + Math.cos(a) * (r + p * p * 1.7) - Math.sin(a) * p * 2.5, y = by + swayY(h, clock) + Math.sin(a) * (r + p * p * 1.7) + Math.cos(a) * p * 2.5, z = h * ht + p * (H(n + 325) - .3) * 1.1;
        GD.set(-Math.sin(a) * 2.5 + Math.cos(a) * p * 3.4, Math.cos(a) * 2.5 + Math.sin(a) * p * 3.4, H(n + 325) - .3);
        const s = .16 + H(n + 326) * .34 + p * .25, fade = wind * Math.min(1, p * 9) * (1 - p);
        puff.put(x, y, z, GD, s * 3, s, n % 3 ? [.0006, .018, .022] : [.015, .34, .31], fade * 1.1);
        gust.put(x, y, z + .12, GD, .3 + H(n + 327) * .5, .045 + H(n + 328) * .07, n % 7 === 0 ? WHITE : ICE, fade * .55);
      }
    }
    // 立ち上がりの衝撃：根元から雲とちりが渦を巻きながら吹き飛ぶ
    const k = (t - RISE - 40) / 850;
    if (k > 0 && k < 1) {
      const e = out(k), left = (1 - k) * (1 - k);
      for (let n = 0; n < (LIGHT ? 28 : 36); n++) {
        const r = .35 + e * (.9 + H(n + 281) * 2.9), a = H(n + 282) * TAU + e * 2.1, s = .3 + H(n + 283) * .45 + k * .7;
        puff.put(bx + Math.cos(a) * r, by + Math.sin(a) * r * 1.2, .12 + H(n + 284) * .8 * e, GD.set(-Math.sin(a), Math.cos(a), 0), s * 2, s, n % 3 ? [.001, .026, .027] : [.07, .85, .72], Math.min(1, left * 1.35));
      }
      for (let n = 0; n < (LIGHT ? 56 : 90); n++) {
        const far_ = 1 + H(n + 301) * 3.6, a = H(n + 302) * TAU + e * 2.5, r = .3 + e * far_, z = .1 + e * H(n + 303) * 1.7;
        GD.set(Math.cos(a) * far_ - Math.sin(a) * r * 2.5, Math.sin(a) * far_ + Math.cos(a) * r * 2.5, H(n + 303) * 1.7);
        gust.put(bx + Math.cos(a) * r, by + Math.sin(a) * r, z, GD, (.2 + H(n + 304) * .8) * (1 - k * .6), .035 + H(n + 305) * .07, n % 4 === 0 ? WHITE : ICE, Math.min(1, (1 - k) * (.75 + .5 * H(n + 306))));
      }
    }
    gust.end(); puff.end();
  };

  /* ---- 描く ---- */
  const P = V(0, 0, 0), D = V(0, 0, 0), Qa = new THREE.Quaternion(), Qb = new THREE.Quaternion(), Qx = new THREE.Quaternion().setFromAxisAngle(V(1, 0, 0), Math.PI / 2), E = new THREE.Euler();
  const draw = t0 => {
    const t = tb(t0); cur = t;
    if (choosing()) { if (!waitFrom) waitFrom = now(); idle = (now() - waitFrom) / 1000; }
    else if (t < HOLD - 1) { waitFrom = 0; idle = 0; }
    const clock = Math.max(0, t) / 1000 + idle, i = chosen(), T = TG[i];
    const dim = io(seg(t0, 0, 550)) * (1 - io(seg(t, END - 1000, END - 150))); globalThis.__fxAmt = dim;
    const rise = out(seg(t, RISE, RISE + 1000)), calm = io(seg(t, CALM, CALM + 1350));
    const pickK = SKIP ? 0 : seg(t, HOLD - 550, HOLD - 100) * (1 - seg(t, HOLD, HOLD + 150));
    const hitT = (t - IMPACT) / 1000;                    // 雷が当たってからの秒
    const flash = t >= STRIKE ? Math.exp(-Math.max(0, t - IMPACT) / 170) * (t < IMPACT ? seg(t, STRIKE, IMPACT) : 1) : 0;
    const charge = seg(t, HOLD + 20, STRIKE) * (1 - seg(t, STRIKE, IMPACT));
    const slam = t >= RISE + 60 ? .3 * Math.pow(1 - seg(t, RISE + 60, RISE + 720), 2) : 0;
    let shake = Math.max(slam, .058 * seg(t, RISE + 400, RISE + 800) * (1 - seg(t, HOLD - 950, HOLD - 650)));
    setPick(pickK, t > HOLD + 1 ? 1 - seg(t, IMPACT + 150, IMPACT + 600) : 0);

    /* メイン背景・背景エフェクト */
    bg.u.alpha.value = .95 * dim; bg.m.visible = dim > .002; bg.m.position.set(bx, by, 0); bg.u.time.value = clock;
    bg.u.flash.value = flash + charge * .12; bg.u.at.value.set(T.at.x, T.at.y);
    farU.time.value = clock; farU.alpha.value = .85 * dim * rise * (1 - .8 * calm); farU.flash.value = flash * .5; far.visible = farU.alpha.value > .004;
    cloudLow.begin();
    for (let n = 0, nn = LIGHT ? 36 : 52; n < nn && dim > .004; n++) {
      const a = H(n + 11) * TAU + clock * (1.0 + H(n + 12) * .9), r = 2.1 + H(n + 13) * 2.6 + calm * 1.5, s = 1.1 + H(n + 14) * 1.7;
      cloudLow.put(bx + Math.cos(a) * r, by + Math.sin(a) * r * 1.3, .15 + H(n + 15) * .9, D.set(-Math.sin(a), Math.cos(a) * 1.3, 0), s * 1.5, s * .75, n % 4 ? [.0003, .005, .007] : [.001, .042, .042], dim * rise * (1 - calm * .7) * .7);
    }
    cloudLow.end();

    /* メインオブジェクト：サイクロン */
    const grow = rise * (1 - calm), alive = dim * io(seg(t, RISE, RISE + 500)) * (1 - io(seg(t, CALM + 500, CALM + 1450)));
    main.time.value = clock; main.reveal.value = rise; main.flash.value = flash + charge * .5;
    main.rad.value = lerp(.4, 1, rise) * (1 - .78 * calm) * (1 + .1 * Math.sin(clock * 6.7) + .055 * Math.sin(clock * 11.9 + 2));
    main.ht.value = HT * (1 + .35 * calm); main.alpha.value = alive * (1 - .08 * pickK) * (1 - .12 * io(seg(t, IMPACT, IMPACT + 300))) * (1 - .16 * seg(t, HOLD + 80, STRIKE) * (1 - seg(t, IMPACT + 120, IMPACT + 420)));
    tornado.visible = main.alpha.value > .004;
    const rad = main.rad.value, ht = main.ht.value, va = main.alpha.value;
    // 根元の影と、地面を照らす青緑の光
    shade.begin(); floor.begin(); lift.begin();
    const boom = t >= RISE + 40 ? 1 - seg(t, RISE + 40, RISE + 760) : 0;
    if (boom > .004 && dim > .004) floor.put(bx, by, .065, 1.1 + 2.4 * (1 - boom), 1.2 + 2.7 * (1 - boom), [.04, 1.05, .86], boom * boom * .9);
    shade.put(bx, by, .045, 1.9 * rad + .4, 1.7 * rad + .35, [0, .001, .006], va * .85);
    floor.put(bx, by, .055, 1.25 * rad + .2, 1.15 * rad + .2, [.006, .3, .25], va * (.55 + .2 * Math.sin(clock * 17)));
    floor.put(bx, by, .06, .45 * rad, .4 * rad, [.18, 1.35, 1.12], va * (.3 + .2 * Math.sin(clock * 23 + 1)));
    // 渦の中の光（立ち上がりの瞬間は根元が強く光る）
    flashB(P.set(bx, by, .3), .7 + 1.9 * (1 - boom), boom * boom * .6 * dim, .55);
    inner[0](P.set(bx + swayX(.06, clock), by + swayY(.06, clock), .25), .6 * rad, va * (.13 + .07 * Math.sin(clock * 19)), 1.3);
    inner[1](P.set(bx + swayX(.34, clock), by + swayY(.34, clock), .34 * ht), .26 * rad, va * (.03 + .14 * Math.max(0, Math.sin(clock * 21.7) * Math.sin(clock * 7.3))), 1.6);
    // 雲：頭のちぎれ雲と、根元の巻き上げ
    crown.begin();
    for (let n = 0, nn = LIGHT ? 40 : 56; n < nn && va > .004; n++) {
      const base = n % 3 === 0, h = base ? .02 + H(n + 21) * .12 : .74 + H(n + 21) * .28, a = H(n + 22) * TAU + clock * (base ? 7.5 : 3.6) * (.7 + H(n + 23) * .6);
      const r = prof(h) * rad * (base ? 1.2 + H(n + 24) * 1.6 : .75 + H(n + 24) * .6), s = (base ? .28 + H(n + 25) * .42 : .6 + H(n + 25) * .85) * (.5 + .5 * rad);
      crown.put(bx + swayX(h, clock) + Math.cos(a) * r, by + swayY(h, clock) + Math.sin(a) * r, h * ht * rise + .08, D.set(-Math.sin(a), Math.cos(a), 0), s * 1.7, s * .8,
        n % 6 === 0 ? [.006, .3, .28] : n % 2 ? [0, .0009, .0013] : [.0003, .016, .019], va * (base ? .6 : .5) * smoother(seg(rise, h * .6, h * .6 + .35)));
    }
    crown.end();
    // しぶき：渦に乗って昇る細長い光
    spray.begin();
    for (let n = 0, nn = LIGHT ? 140 : 220; n < nn && va > .004; n++) {
      const low = n % 5 === 0, h = low ? H(n + 31) * .1 : (H(n + 31) + clock * (.4 + H(n + 32) * .7)) % 1, flow = low ? (H(n + 33) + clock * (1.2 + H(n + 34) * .9)) % 1 : 0;
      const a = H(n + 35) * TAU + clock * (low ? 8 : 12.5 - h * 4.5) + (low ? flow * flow * 2.6 : 0), r = low ? (2.9 - flow * 2.5) * (.7 + H(n + 36) * .5) : prof(h) * rad * (1.05 + H(n + 36) * .75);
      const z = low ? .08 + flow * flow * .7 : h * ht + (H(n + 37) - .5) * .2;
      D.set(-Math.sin(a) - (low ? Math.cos(a) * .35 : 0), Math.cos(a) - (low ? Math.sin(a) * .35 : 0), low ? .12 : .22);
      const white = n % 12 === 0;
      spray.put(bx + swayX(h, clock) + Math.cos(a) * r, by + swayY(h, clock) + Math.sin(a) * r, z, D, (.12 + H(n + 38) * .3) * (white ? 1.3 : 1), .024 + H(n + 39) ** 3 * .055, white ? WHITE : n % 3 ? ICE : TEAL,
        va * Math.sin((low ? flow : h) * Math.PI) * (.28 + .5 * H(n + 40)) * smoother(seg(rise, h * .5, h * .5 + .3)));
    }
    spray.end();

    drawGusts(t, clock, dim * io(seg(t, RISE, RISE + 450)) * (1 - io(seg(t, CALM + 350, CALM + 1250))) * (1 - .5 * pickK) * (t >= IMPACT ? 1 - .65 * Math.exp(-(t - IMPACT) / 200) : 1));

    /* 発動した札（サイクロン）：場で青緑に光り、終わりに墓地へ */
    if (castCard) {
      const go = STAY() ? 0 : io(seg(t, CAST, CAST + 950)), g = cc.gy;
      castCard.holder.visible = t >= 0 && (STAY() || t < CAST + 960);
      castCard.holder.position.set(lerp(to.x, g.x, go), lerp(to.y, g.y, go), .09 + Math.sin(go * Math.PI) * 1.1);
      castCard.card.scale.setScalar(lerp(kc, g.w / CW, go)); castCard.card.opacity(1);
      const lit = io(seg(t, 40, 450)) * (1 - io(seg(t, IMPACT + 300, CAST)));
      const [, face] = castCard.card.children; face.material.color.setRGB(1, 1 + lit * .28, 1 + lit * .22);
      lift.put(to.x, to.y, .13, to.w * 1.1, to.w * 1.4, [.02, .9, .72], lit * .2 * (1 - pickK));
    }

    /* 選ぶ：札の縁の枠・札の下の光・目印の結晶・帯電 */
    TG.forEach((G, k) => {
      rim(k, G.at, G.w, pickK, clock);
      const m = gems[k]; m.visible = pickK > .004; if (!m.visible) return;
      const w = G.w, h = w * CR, pulse = .8 + .2 * Math.sin(clock * 5 + k * 1.7), bob = Math.sin(clock * 3.2 + k * 1.7) * .08;
      floor.put(G.at.x, G.at.y, .065, w * 1.05, h * .86, [.04, 1.35, 1.08], pickK * pulse);
      lift.put(G.at.x, G.at.y - h * .45, .1, w * .8, w * .22, [.18, 1.7, 1.4], pickK * pulse * .8);
      m.position.set(G.at.x, G.at.y, .95 + bob); m.scale.set(w * .13, w * .13, w * .27 * pickK); m.rotation.set(0, 0, clock * 2.2 + k); gemMat.opacity = pickK;
    });
    const tick = Math.floor(clock * 12);
    if (pickK > .004) { arcsFor(TG.map((_, k) => [k, 3]), tick, 1); arc.show(1, .75 * pickK, .6 * pickK); }
    else if (charge > .01) { arcsFor([[i, 9]], Math.floor(t / 33), 1.8); arc.show(1, charge, charge); }   // 予兆はごく短く
    else if (hitT >= .09 && hitT < .45) { arcsFor([[i, 6]], Math.floor(t / 50), 1.4); arc.show(1, (1 - hitT / .45) * .9, (1 - hitT / .45) * .7); }
    else arc.show(0, 0, 0);

    chips.begin();
    /* メインエフェクト：雷は一発だけ。約0.05秒で届き、同じ道が一度またたいて残像になる */
    if (t >= STRIKE && t < IMPACT + 600) {
      buildBolt(i);
      const front = seg(t, STRIKE, IMPACT), after = (t - IMPACT) / 1000;
      const core = after < .07 ? 1 : after < .10 ? .3 : after < .14 ? .8 : .8 * Math.exp(-(after - .14) / .055);
      const halo = after < .14 ? 1 : Math.exp(-(after - .14) / .1);
      bolt.show(front, t < IMPACT ? 1 : core, t < IMPACT ? .8 : halo);
    } else bolt.show(0, 0, 0);
    const burstA = t >= IMPACT ? Math.exp(-(t - IMPACT) / 110) : 0;
    flashA(P.set(T.at.x, T.at.y, .16), .18 + out(seg(t, IMPACT, IMPACT + 220)) * .3, burstA * .07);
    if (t >= STRIKE) flashB(P.set(T.at.x, T.at.y, .5), 1.5 + out(seg(t, IMPACT, IMPACT + 400)) * 2.6, flash * .13, .6);
    if (flash > .01) { floor.put(T.at.x, T.at.y, .07, 2.4, 2.7, [.04, 1.05, .86], flash * .8); floor.put(T.at.x, T.at.y, .075, .9, 1.1, [.16, 1.3, 1.1], flash * .18); }
    if (burstA > .02) for (let n = 0; n < 26; n++) { const a = H(n + 101) * TAU, el = H(n + 102) * 1.35, r = (.45 + H(n + 103) * .75) * (.5 + .5 * out(seg(t, IMPACT, IMPACT + 150))); D.set(Math.cos(a) * Math.cos(el), Math.sin(a) * Math.cos(el), Math.sin(el)); chips.put(T.at.x + D.x * r, T.at.y + D.y * r, .1 + D.z * r, D, .22 + H(n + 104) * .6, .025 + H(n + 105) * .06, n % 3 ? ICE : WHITE, burstA * (.35 + .4 * H(n + 106))); }
    if (t >= IMPACT) shake = .34 * Math.pow(1 - seg(t, IMPACT, IMPACT + 620), 2);
    // 焦げ跡（終わりまでに消える）
    if (t >= IMPACT) shade.put(T.at.x, T.at.y, .05, T.w * 1.15, T.w * 1.5, [0, 0, .004], .8 * (1 - seg(t, CAST, END - 300)));

    /* サブ：砕けた札の破片。しばらく盤で跳ねてから、光になって持ち主の墓地へ */
    const gy = gyAt[T.owner], s = T.w, sinceGo = t - GYGO;
    const broke = t >= IMPACT;
    T.el.style.visibility = broke ? 'hidden' : '';
    TG.forEach((G, k) => { if (k !== i) G.el.style.visibility = ''; });
    if (broke) {
      top.map = T.faceUp ? faceTex(i) : back; under.map = T.faceUp ? back : faceTex(i);
      const hot = Math.exp(-(t - IMPACT) / 420); edge.emissiveIntensity = hot * 2;
      top.color.setScalar(1 + hot * .2); under.color.setScalar(1 + hot * .2);
    }
    let landed = 0;
    shards.forEach((sh, k) => {
      const k2 = smoother(seg(sinceGo, k * 14, k * 14 + 620));
      if (k2 >= 1) landed++;
      sh.m.visible = broke && k2 < 1; if (!sh.m.visible) return;
      const tt = Math.min(hitT, (GYGO - IMPACT) / 1000);
      motion.pose(k, tt, P, Qb);
      // 部品の座標（上＝y）→ 盤の座標（上＝z）
      const x = T.at.x + P.x * s, y = T.at.y - P.z * s, z = .045 + Math.max(0, P.y - .025) * s;
      Qa.copy(Qx).multiply(Qb);
      sh.m.position.set(lerp(x, gy.x, k2), lerp(y, gy.y, k2), lerp(z, .1, k2) + Math.sin(k2 * Math.PI) * (.9 + H(k + 71) * .7));
      if (k2 > 0) Qa.multiply(Qb.setFromEuler(E.set(k2 * (5 + H(k + 72) * 6), k2 * (4 + H(k + 73) * 5), 0)));
      sh.m.quaternion.copy(Qa); sh.m.scale.setScalar(s * (1 - .72 * k2));
      if (k2 > 0 && k2 < 1) for (let q = 1; q < 4; q++) { const b = Math.max(0, k2 - q * .05); chips.put(lerp(x, gy.x, b), lerp(y, gy.y, b), lerp(z, .1, b) + Math.sin(b * Math.PI) * (.9 + H(k + 71) * .7), null, .12 - q * .022, .12 - q * .022, q === 1 ? ICE : TEAL, (1 - q / 4) * Math.sin(k2 * Math.PI)); }
    });
    // 当たった瞬間の火花
    if (hitT >= 0 && hitT < .9) for (let n = 0, nn = (LIGHT ? 90 : 150) * (grains ? .4 : 1); n < nn; n++) {
      const a = H(n + 81) * TAU, sp = 1.2 + H(n + 82) * 3.8, up = .4 + H(n + 83) * 4.2, e = 1 - Math.exp(-hitT * 4.5);
      const z = Math.max(.05, up * hitT - 5 * hitT * hitT), vz = up - 10 * hitT, r = .26 + sp * e * .5;
      D.set(Math.cos(a) * sp * Math.exp(-hitT * 4.5), Math.sin(a) * sp * Math.exp(-hitT * 4.5), vz);
      chips.put(T.at.x + Math.cos(a) * r, T.at.y + Math.sin(a) * r, z, D, (.07 + H(n + 84) * .2) * (1 - hitT / .9), .016 + H(n + 85) * .022, n % 6 === 0 ? WHITE : ICE, (1 - hitT / .9) * (.3 + .7 * seg(hitT, 0, .2)));
    }
    chips.end();
    grains?.(hitT, T.at.x, T.at.y);
    smoke.begin();
    for (let n = 0; n < 34 && hitT >= 0 && hitT < 1.5; n++) {
      const a = H(n + 91) * TAU, k = hitT / 1.5, r = out(k) * (.2 + H(n + 92) * 1.1), sz = .22 + H(n + 93) * .35 + k * .55;
      smoke.put(T.at.x + Math.cos(a) * r, T.at.y + Math.sin(a) * r * .85, .08 + H(n + 94) * .55 * out(k), null, sz, sz * .8, n % 3 ? [.003, .03, .031] : [.015, .2, .175], (1 - k) * (1 - k) * .75 * seg(k, 0, .05));
    }
    smoke.end();
    // 墓地へ着いた光
    const arrive = sinceGo > 0 ? Math.max(0, 1 - Math.abs(sinceGo - 800) / 420) : 0;
    if (arrive > .01) { floor.put(gy.x, gy.y, .07, gy.w * 1.6, gy.w * 1.7, [.03, 1.1, .9], arrive); lift.put(gy.x, gy.y, .12, gy.w * .8, gy.w, [.18, 1.7, 1.4], arrive * .6); }
    shade.end(); floor.end(); lift.end();

    /* 外の部品：当たった瞬間の画面のゆがみ */
    if (look) {
      look.rays = 0; look.source = null; look.waveGain = 1.15;
      look.wave = t >= IMPACT && t < IMPACT + 700 ? (t - IMPACT) / 1000 : -1;
      if (look.wave >= 0) { const parent = tornado.parent; parent.updateMatrixWorld(); look.waveAt.set(T.at.x, T.at.y, .2).applyMatrix4(parent.matrixWorld); }
    }

    /* 墓地の枚数：破片が着くと持ち主の墓地が増え、最後にサイクロンが自分の墓地へ */
    const got = broke && sinceGo > 700;
    for (const o of [0, 1]) { const n = C.counts[o]; if (n) { const s = String(C.base[o] + (got && T.owner === o ? 1 : 0) + (o === 0 && !STAY() && t >= CAST + 930 ? 1 : 0)); if (n.textContent !== s) n.textContent = s; n.style.scale = String(1 + (T.owner === o ? arrive * .6 : 0)); } }

    drawPanel(t, pickK);
    st.render(shake);
  };

  st.render(0);
  return {
    end: END - SKT, hold: SKIP ? 0 : HOLD, layout: (W_, H_, buf) => { st.layout(W_, H_, buf); built = ''; measured = null; }, draw,
    low: [bg.m, far, cloudLow.mesh, floor.mesh, shade.mesh],
    // 盤の明るさ：嵐の間は暗く、選ぶ間は少し戻し、雷が当たる瞬間だけまわりが照る
    light: t0 => { const t = tb(t0), dim = io(seg(t0, 0, 600)) * (1 - io(seg(t, END - 1000, END - 150))), pick = seg(t, HOLD - 600, HOLD) * (1 - seg(t, HOLD, STRIKE)), hit = t >= IMPACT ? Math.exp(-(t - IMPACT) / 140) : 0, kick = t >= RISE + 60 ? Math.exp(-(t - RISE - 60) / 170) : 0; return 1 - dim * (.62 - .3 * pick) + hit * .32 + kick * .22; },
    chosen: () => sel.i >= 0,
    times: { RISE, HOLD, STRIKE, IMPACT, CALM, GYGO, CAST, END },
    listen(f) { onUi = f; },
    reset() { sel.i = -1; waitFrom = 0; idle = 0; },
    close() { ui.box.style.display = 'none'; },
    result: () => TG[chosen()],
    warm: [300, 900, 1700, HOLD, STRIKE + 20, IMPACT + 60, IMPACT + 500, GYGO + 400, CAST + 500],
    cues: [], breaks: [], arrive: [],
  };
}
