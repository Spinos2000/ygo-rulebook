// 墓地へ行く（除外はゲームから除外する）共通の演出。12-14 演出。
// 何度も流れて、ほかの演出とも重なる物なので「その札だけ」を動かす（先輩 12-14）：背景・画面の揺れ・暗くする・画面の歪みは入れない。卓の角度はそのまま（26度）。6素材の決まりの例外。
// 6場面：break＝破壊（ガラスが割れる：当たった点からひびが走る→厚みのある破片が落ちて跳ねる→墓地へ。雷は無し。先輩 12-14）／release＝リリース・コスト（揺らめいて消える）／spent＝効果処理の後（燃え尽きて消える）
//        banish＝除外（札の縁が紫になり、ふちから中心へまだらに蝕まれて消える）／discard＝手札から捨てる（選んだ札が手札の場所でそのまま消えていく。墓地へは飛ばさない）／mill＝デッキから墓地へ（デッキが少し光り、札が卓の上を滑って墓地へ）
// 除外・捨てるは札だけが変わる（裂け目・炎・光の尾などは使わない。先輩 12-14）。墓地へ行く時の行き先は置き場の真ん中
// ctx：{ host: { fx3dView, fx3dCard, fx3dCardFull, fx3dBack, fx3dHide, fx3dOverlay(canvas) } | null, kind, cards: [{ uid, code, type:'monster'|'spell'|'trap', seat, zone?, rect?（手札の四角） }] }
// 盤の見た目は一切さわらない。描く面は1回の演出に1枚ずつ借りるので、ほかの演出と同時に流せる。音はまだ
import { THREE, environment, bloomPipeline } from './lab-3d.js';
import { geometry, dummyView, compileBit } from './lab-battle45.js?v=20261218010000';
import { softMotes } from './lab-soft.js';
import { shards as flakeKit, TONE } from './lab-cast.js?v=20261218010000';

const P = 900, CW = .9, CH = CW * 344 / 236, THICK = .065, STAG = 150;
export const DUR = { break: 2100, release: 1400, banish: 1800, spent: 1000, discard: 1300, mill: 1300 };

const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
const seg = (t, a, b) => clamp((t - a) / (b - a));
const io = p => p < .5 ? 4 * p * p * p : 1 - (-2 * p + 2) ** 3 / 2;
const out = p => 1 - (1 - p) ** 3;
const inn = p => p * p * p;
const lerp = (a, b, p) => a + (b - a) * p;
const bump = (t, a, b) => Math.sin(seg(t, a, b) * Math.PI);
const hash = n => { const v = Math.sin(n * 127.1 + 311.7) * 43758.5453; return v - Math.floor(v); };

/* 置き場が灯る色 */
const GLOW = { break: [.3, 1.5, 1.2], release: [1.6, 1.2, .5], mill: [.55, 1.15, 2], spell: [.35, 1.5, .85], trap: [1.5, .4, 1.1], monster: [1.5, 1, .4] };

/* 描く面は借りて返す（ほかの演出と同時でも、面を取り合わない） */
/** 使っていない描く面は小さくする（iPhone は画面の大きさの面を持ったままだと、端末に消されやすい）。次に使う時は大きさを決め直すので、そのまま使える */
const park = s => { for (const x of s) { x.r.setSize(1, 1, false); x.post.size(1, 1); } };
const pool = globalThis.__fxSurfPool ||= []; // 墓地・召喚の演出で、同じ描く面を回して使う（端末の面の数の上限を超えない）
function borrow() {
  while (pool.length) { const s = pool.pop(); if (!s.r.getContext().isContextLost()) return s; s.r.dispose(); }
  const r = new THREE.WebGLRenderer({ alpha: true, antialias: false });
  r.setClearColor(0x000000, 0); r.debug.checkShaderErrors = false;
  return { r, post: bloomPipeline(r), env: environment(r) };
}

const NOISE = `
  float hash(vec2 p){ vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
  float noise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(hash(i), hash(i + vec2(1.,0.)), f.x), mix(hash(i + vec2(0.,1.)), hash(i + vec2(1.,1.)), f.x), f.y); }
  float fbm(vec2 p){ return noise(p) * .55 + noise(p * 2.07 + 7.3) * .3 + noise(p * 4.13 - 3.1) * .15; }`;
const PLAIN = 'varying vec2 v; void main(){ v = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }';
const mat = (uniforms, fragmentShader, more = {}) => new THREE.ShaderMaterial({ uniforms, vertexShader: PLAIN, fragmentShader, transparent: true, depthWrite: false, ...more });

/* ③ 札：厚みのある台と、揺らぎ・ねじれ・焼け・地面で切る、を持つ表と裏 */
function fxCard(face, back, frame) {
  const g = new THREE.Group();
  const w = CW * .984, h = CH * .989, r = CW * .068, x = -w / 2, y = -h / 2, round = new THREE.Shape();
  round.moveTo(x + r, y); round.lineTo(x + w - r, y); round.absarc(x + w - r, y + r, r, -Math.PI / 2, 0); round.lineTo(x + w, y + h - r); round.absarc(x + w - r, y + h - r, r, 0, Math.PI / 2);
  round.lineTo(x + r, y + h); round.absarc(x + r, y + h - r, r, Math.PI / 2, Math.PI); round.lineTo(x, y + r); round.absarc(x + r, y + r, r, Math.PI, Math.PI * 1.5);
  const slab = new THREE.ExtrudeGeometry(round, { depth: THICK, bevelEnabled: false, curveSegments: 6 }).translate(0, 0, -THICK / 2);
  const edgeMat = new THREE.MeshStandardMaterial({ color: 0xd9c38c, metalness: .85, roughness: .32, transparent: true });
  edgeMat.clippingPlanes = [frame.floor];
  const edge = new THREE.Mesh(slab, [new THREE.MeshBasicMaterial({ visible: false }), edgeMat]); // 表裏の面は下の絵が持つ（台は縁だけ）
  const geo = new THREE.PlaneGeometry(CW, CH, 24, 36);
  const u = { time: { value: 0 }, wave: { value: 0 }, twist: { value: 0 }, diss: { value: 0 }, mode: { value: 0 }, gray: { value: 0 }, crumple: { value: 0 }, dark: { value: 0 }, ghost: { value: 0 }, rim: { value: 0 }, fine: { value: 0 }, rimC: { value: new THREE.Color(.7, .3, 1) }, alpha: { value: 1 }, glow: { value: 0 }, ember: { value: new THREE.Color(1, .7, .3) }, cut: { value: -99 }, o0: frame.o0, nz: frame.nz };
  const side = map => {
    const m = new THREE.Mesh(geo, new THREE.ShaderMaterial({ uniforms: { ...u, map: { value: map } }, transparent: true,
      vertexShader: `uniform float time, wave, twist, crumple; uniform vec3 o0, nz; varying vec2 v; varying float tz;
        void main(){
          v = uv; vec3 p = position; float up = uv.y;
          p.x += (sin(p.y * 9. + time * 11.) * .085 + sin(p.y * 23. - time * 17.) * .028) * wave * (.45 + up);   // 陽炎のように横へ揺らぐ
          p.z += sin(p.y * 7. - time * 8. + p.x * 5.) * .09 * wave;
          p.y *= 1. + wave * .07 + twist * .75;                                                            // 引き延ばされる
          p.x *= 1. - twist * .55;
          float an = twist * (up - .5) * 7.5, c = cos(an), s = sin(an); p.xz = mat2(c, s, -s, c) * p.xz;    // ねじれる
          p.z += crumple * (sin(p.x * 17. + p.y * 5.) * .11 + sin(p.y * 23. - p.x * 11.) * .07);              // 紙のようにくしゃっと
          p.x *= 1. - crumple * (.28 + .2 * sin(p.y * 13.));
          p.y *= 1. - crumple * (.22 + .12 * sin(p.x * 19.));
          vec4 wp = modelMatrix * vec4(p, 1.); tz = dot(wp.xyz - o0, nz);
          gl_Position = projectionMatrix * viewMatrix * wp; }`,
      fragmentShader: `uniform sampler2D map; uniform float diss, mode, gray, alpha, glow, cut, wave, time, crumple, dark, ghost, rim, fine; uniform vec3 ember, rimC; varying vec2 v; varying float tz; ${NOISE}
        void main(){
          if (tz < cut) discard;
          vec2 d = max(abs(v - .5) * vec2(1., 1.4576) - (vec2(.5, .7288) - .068), 0.); if (length(d) > .068) discard;
          float n = fbm(v * vec2(5., 7.) + 3.1), edge = .5 - max(abs(v.x - .5), abs(v.y - .5)), k = mode < .5 ? n * .75 + edge * .9 : mode < 1.5 ? v.y * .72 + n * .42 : mode < 2.5 ? edge * 1.25 + fbm(v * vec2(9., 13.) - 2.) * .75 - .12 : (1. - v.y) * .7 + n * .45;   // 0＝縁から焼ける／1＝下からほどける／2＝縁から中心へ蝕まれる／3＝上から消える
          float th = diss * 1.22 - .04; if (diss > 0. && k < th) discard;
          vec2 off = vec2(sin(v.y * 40. + time * 20.), 0.) * .012 * wave;
          vec4 t = texture2D(map, v + off); if (t.a < .02) discard;
          vec3 col = t.rgb;
          if (fine > 0.) { // 熱の揺らぎ：細かいゆがみと、色のわずかなにじみ
            vec2 w = vec2(fbm(v * vec2(7., 11.) + vec2(0., -time * 3.1)) - .5, fbm(v * vec2(9., 8.) + vec2(4., -time * 2.3)) - .5) * .05 * wave * fine;
            col = vec3(texture2D(map, v + w * 1.35).r, texture2D(map, v + w).g, texture2D(map, v + w * .65).b);
          }
          col = mix(col, vec3(dot(col, vec3(.3, .59, .11))) * .62, gray);
          float hot = diss > 0. ? 1. - smoothstep(0., mode > 1.5 && mode < 2.5 ? .05 : .1, k - th) : 0.;
          if (mode > 1.5 && mode < 2.5 && diss > 0.) col = mix(col, vec3(.34, .02, .6), (1. - smoothstep(.02, .3, k - th)) * .9);   // 蝕む紫が先に広がる
          col = mix(col, ember * 1.9, hot) + ember * glow * .35;
          if (fine > 0. && mode > .5 && mode < 1.5) {
            float caust = pow(max(0., 1. - abs(fbm(v * vec2(6., 9.) + vec2(time * .6, -time * 2.4)) - .5) * 7.), 3.);   // 水面の光のような細い筋
            col += vec3(1.1, .85, .4) * caust * wave * .5 + vec3(.8, .55, .2) * wave * .12 * smoothstep(0., 1., v.y);
            if (diss > 0.) { float d = k - th; col += vec3(.75, .36, .07) * (1. - smoothstep(.02, .16, d)); col = mix(col, vec3(1.7, 1.45, .95), 1. - smoothstep(0., .028, d)); }
          } else if (mode > .5 && mode < 1.5) col += ember * wave * (.18 + .22 * pow(max(0., sin(v.y * 26. - time * 14.)), 6.));   // 走る光の筋
          col *= 1. - dark * .78;
          col *= 1. + crumple * (sin(v.x * 17. + v.y * 9.) * .35 + sin(v.y * 29. - v.x * 13.) * .25);      // しわの明暗
          col = mix(col, vec3(.35, .62, 1.) * (.25 + dot(col, vec3(.3, .59, .11)) * 1.3), ghost);
          float e = max(abs(v.x - .5) * 2., abs(v.y - .5) * 2.);
          col += rimC * smoothstep(.8, 1., e) * rim * 2.;
          gl_FragColor = vec4(col, t.a * alpha * (1. - ghost * .5 * (1. - smoothstep(.75, 1., e)))); }` }));
    return m;
  };
  const f = side(face); f.position.z = THICK / 2 + .002;
  const b = side(back); b.rotation.y = Math.PI; b.position.z = -THICK / 2 - .002;
  g.add(edge, f, b);
  return { g, u, edge(a) { edgeMat.opacity = a; edge.visible = a > .02; }, cut(z) { u.cut.value = z; }, setFloor(z) { frame.set(z); } };
}

/* 煙・土ぼこり・黒いもや：ちぎれた雑音の形の薄いかたまりが何枚も重なる（丸い粒の寄せ集めにしない） */
function smoke(scene, N, order = 3.2) {
  const geo = new THREE.PlaneGeometry(1, 1), al = new THREE.InstancedBufferAttribute(new Float32Array(N), 1), sd = new THREE.InstancedBufferAttribute(Float32Array.from({ length: N }, (_, i) => hash(i + 77) * 40), 1);
  geo.setAttribute('al', al); geo.setAttribute('sd', sd);
  const mesh = new THREE.InstancedMesh(geo, new THREE.ShaderMaterial({ transparent: true, depthWrite: false,
    vertexShader: 'attribute float al, sd; varying float a, s; varying vec2 v; varying vec3 c; void main(){ a = al; s = sd; v = uv; c = instanceColor; vec4 mv = modelViewMatrix * vec4(instanceMatrix[3].xyz, 1.); mv.xy += position.xy * length(instanceMatrix[0].xyz) * length(modelViewMatrix[0].xyz); gl_Position = projectionMatrix * mv; }',
    fragmentShader: `varying float a, s; varying vec2 v; varying vec3 c; ${NOISE}
      void main(){ vec2 p = (v - .5) * 2.; float n = fbm(v * 3.2 + s), m = fbm(v * 7. - s);
        float body = smoothstep(.95, .1, length(p) + (n - .5) * 1.5) * smoothstep(1., .72, length(p)) * (.45 + m * 1.1);
        gl_FragColor = vec4(c * (.7 + n * .7 + p.y * .18), a * body); }` }), N);
  mesh.frustumCulled = false; mesh.renderOrder = order; mesh.count = 0;
  const o = new THREE.Object3D(), col = new THREE.Color(); let n = 0; mesh.setColorAt(0, col); scene.add(mesh);
  return {
    begin() { n = 0; },
    put(x, y, z, s, rgb, a) { if (n >= N || a <= .004) return; o.position.set(x, y, z); o.scale.setScalar(s); o.updateMatrix(); mesh.setMatrixAt(n, o.matrix); al.array[n] = Math.min(1, a); mesh.setColorAt(n++, col.setRGB(...rgb)); },
    end() { mesh.count = n; mesh.instanceMatrix.needsUpdate = true; mesh.instanceColor.needsUpdate = true; al.needsUpdate = true; mesh.visible = n > 0; },
  };
}

/* 墓地／除外の置き場が小さく灯る：札の形のふちの光（置き場の上だけ） */
function pileGlow(rgb, w) {
  const u = { k: { value: 0 }, rgb: { value: new THREE.Vector3(...rgb) } };
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w * 1.7, w * 2.1), mat(u, `varying vec2 v; uniform float k; uniform vec3 rgb;
    void main(){ vec2 p = (v - .5) * vec2(1.7, 2.1); vec2 b = abs(p) - vec2(.42, .62); float d = length(max(b, 0.)) + min(max(b.x, b.y), 0.) - .06;
      float line = exp(-abs(d) * 22.), inside = d < 0. ? .22 * (1. + d) : 0.;
      gl_FragColor = vec4(rgb, k * clamp(line + inside, 0., 1.)); }`, { depthTest: false }));
  m.renderOrder = -2;
  return { m, set(k) { u.k.value = k; m.visible = k > .004; } };
}

/* 光の柱（リリース）：ふちの溶けた三重の光の筒＋足元に広がる光の輪（硬い輪郭を出さない） */
function pillar() {
  const u = { k: { value: 0 }, t: { value: 0 } };
  const make = (r, gain, power, speed) => {
    const m = new THREE.Mesh(new THREE.CylinderGeometry(r * .55, r, 2.6, 56, 1, true), new THREE.ShaderMaterial({ uniforms: { ...u, gain: { value: gain }, power: { value: power }, speed: { value: speed } }, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
      vertexShader: 'varying vec2 v; varying float f; void main(){ v = uv; vec4 mv = modelViewMatrix * vec4(position, 1.); f = abs(dot(normalize(normalMatrix * normal), normalize(-mv.xyz))); gl_Position = projectionMatrix * mv; }',
      fragmentShader: `varying vec2 v; varying float f; uniform float k, t, gain, power, speed; ${NOISE}
        void main(){
          float a = v.x * 6.2831853; vec2 c = vec2(cos(a), sin(a));                                             // 継ぎ目の出ない筒の模様
          float warp = fbm(c * 2.2 + vec2(0., v.y * 2.4 - t * speed * .6));
          float fine = fbm(c * 9. + warp * 2. + vec2(v.y * .7, -t * speed * .4));
          float streak = pow(clamp(fbm(c * 5. + vec2(warp * 1.6, v.y * 1.1 - t * speed)) * 1.5 - .15, 0., 1.), 2.6) + pow(fine, 5.) * 2.2;
          float fade = smoothstep(0., .07, v.y) * pow(1. - smoothstep(.12, 1., v.y), 1.6);
          vec3 col = mix(vec3(1.15, .62, .2), vec3(1.35, 1.25, .95), clamp(streak + (1. - v.y) * .25, 0., 1.));
          gl_FragColor = vec4(col, k * gain * fade * pow(f, power) * (.3 + streak)); }` }));
    m.rotation.x = Math.PI / 2; m.position.z = 1.3; return m;
  };
  const disc = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 2.6), mat(u, `varying vec2 v; uniform float k, t; ${NOISE}
    void main(){ vec2 p = (v - .5) * 2.6; float r = length(p), a = atan(p.y, p.x); vec2 c = vec2(cos(a), sin(a));
      float core = exp(-r * r * 4.2), rays = pow(fbm(c * 7. + vec2(t * .7, r * 1.4 - t * 1.8)), 3.) * exp(-r * 2.2) * 2.4;
      float ring = exp(-pow((r - fract(t * .9) * 1.15) * 16., 2.)) * (1. - fract(t * .9));
      gl_FragColor = vec4(mix(vec3(1.1, .66, .22), vec3(1.4, 1.3, 1.), core), k * clamp(core * .38 + rays * .8 + ring * .6, 0., 1.)); }`, { blending: THREE.AdditiveBlending, depthTest: false }));
  disc.renderOrder = -1; disc.position.z = .025;
  const g = new THREE.Group(); g.add(disc, make(.68, .5, 2.6, 1.1), make(.48, .42, 2.2, 1.7), make(.2, .2, 1.6, 2.6));
  return { g, set(k, t) { u.k.value = k; u.t.value = t; g.visible = k > .004; } };
}

/* 金の光の帯（リリース）：札のまわりをらせんに昇る。細い芯と、まわりの柔らかい光の二重 */
function band(turn, radius) {
  const pts = Array.from({ length: 80 }, (_, i) => { const p = i / 79, a = turn + p * 8.6, r = radius * (1 - p * .35); return new THREE.Vector3(Math.cos(a) * r, Math.sin(a) * r, p * 2.2); });
  const curve = new THREE.CatmullRomCurve3(pts), u = { head: { value: 0 }, k: { value: 0 }, t: { value: 0 } };
  const tube = (r, halo) => new THREE.Mesh(new THREE.TubeGeometry(curve, 220, r, 10, false), new THREE.ShaderMaterial({ uniforms: { ...u, halo: { value: halo } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: `varying vec2 v; varying float f; uniform float head; void main(){ v = uv; float tail = clamp((uv.x - (head - .6)) / .6, 0., 1.); float taper = sin(min(tail, .93) * 1.62);
      vec3 p = position - normal * ${r.toFixed(4)} * (1. - taper); vec4 mv = modelViewMatrix * vec4(p, 1.); f = abs(dot(normalize(normalMatrix * normal), normalize(-mv.xyz))); gl_Position = projectionMatrix * mv; }`,
    fragmentShader: `varying vec2 v; varying float f; uniform float head, k, t, halo; ${NOISE}
      void main(){ float tail = smoothstep(head - .6, head, v.x) * step(v.x, head); float flow = .7 + .6 * noise(vec2(v.x * 46. - t * 9., v.y * 3.));
        vec3 col = halo > .5 ? vec3(1.2, .66, .18) : mix(vec3(1.35, .95, .4), vec3(2.2, 2.05, 1.6), tail * tail);
        gl_FragColor = vec4(col, k * tail * flow * (halo > .5 ? .42 * pow(f, 2.6) : 1.)); }` }));
  const g = new THREE.Group(); g.add(tube(.014, 0), tube(.07, 1));
  return { m: g, set(head, k) { u.head.value = head; u.k.value = k; u.t.value = head * 3; g.visible = k > .004; } };
}

/* きらめき：十字に光る鋭い星（丸い粒だけにしない） */
function glints(scene, N) {
  const geo = new THREE.PlaneGeometry(1, 1), al = new THREE.InstancedBufferAttribute(new Float32Array(N), 1);
  geo.setAttribute('al', al);
  const mesh = new THREE.InstancedMesh(geo, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending,
    vertexShader: 'attribute float al; varying float a; varying vec2 v; varying vec3 c; void main(){ a = al; v = uv; c = instanceColor; vec4 mv = modelViewMatrix * vec4(instanceMatrix[3].xyz, 1.); mv.xy += position.xy * length(instanceMatrix[0].xyz) * length(modelViewMatrix[0].xyz); gl_Position = projectionMatrix * mv; }',
    fragmentShader: 'varying float a; varying vec2 v; varying vec3 c; void main(){ vec2 p = (v - .5) * 2.; float r = length(p); float flare = exp(-abs(p.x) * 26.) * exp(-abs(p.y) * 3.2) + exp(-abs(p.y) * 26.) * exp(-abs(p.x) * 3.2); float core = exp(-r * r * 42.); gl_FragColor = vec4(c, a * clamp(flare + core + exp(-r * r * 9.) * .18, 0., 1.) * smoothstep(1., .7, r)); }' }), N);
  mesh.frustumCulled = false; mesh.renderOrder = 4; mesh.count = 0;
  const o = new THREE.Object3D(), col = new THREE.Color(); let n = 0; mesh.setColorAt(0, col); scene.add(mesh);
  return {
    begin() { n = 0; },
    put(x, y, z, s, rgb, a) { if (n >= N || a <= .004) return; o.position.set(x, y, z); o.scale.setScalar(s); o.updateMatrix(); mesh.setMatrixAt(n, o.matrix); al.array[n] = Math.min(1, a); mesh.setColorAt(n++, col.setRGB(...rgb)); },
    end() { mesh.count = n; mesh.instanceMatrix.needsUpdate = true; mesh.instanceColor.needsUpdate = true; al.needsUpdate = true; mesh.visible = n > 0; },
  };
}

/* ガラスの面：映り込み（空と窓の帯）・鋭い照り返し・ふちで強くなる反射・傾きで絵がずれる屈折と色のにじみ。kind 0＝絵の面／1＝割れ口 */
function glass(map, kind, u) {
  return new THREE.ShaderMaterial({ uniforms: { map: { value: map }, edge: { value: kind }, ...u }, transparent: true, side: kind ? THREE.DoubleSide : THREE.FrontSide,
    vertexShader: `varying vec2 v; varying vec3 n, w;
      void main(){ v = uv; vec4 p = vec4(position, 1.); vec3 m = normal;
        #ifdef USE_INSTANCING
          p = instanceMatrix * p; m = mat3(instanceMatrix) * m;
        #endif
        vec4 wp = modelMatrix * p; w = wp.xyz; n = normalize(mat3(modelMatrix) * m); gl_Position = projectionMatrix * viewMatrix * wp; }`,
    fragmentShader: `uniform sampler2D map; uniform float edge, crystal, fade; varying vec2 v; varying vec3 n, w;
      void main(){
        vec3 N = normalize(n), V = normalize(cameraPosition - w); if (dot(N, V) < 0.) N = -N;
        vec3 R = reflect(-V, N);
        float spec = pow(max(dot(R, normalize(vec3(-.45, .72, .52))), 0.), 70.) * 2.6 + pow(max(dot(R, normalize(vec3(.7, .2, .68))), 0.), 38.) * 1.3;
        float window_ = pow(max(0., sin(R.x * 6.5 + R.y * 4.2 + .7)), 18.) + pow(max(0., sin(R.x * 3.1 - R.y * 7.3 + 2.1)), 30.) * .7;   // 映り込む窓の帯
        float fres = .04 + .96 * pow(1. - max(dot(N, V), 0.), 3.);
        vec3 sky = mix(vec3(.10, .14, .22), vec3(.72, .86, 1.), smoothstep(-.35, .9, R.y));
        if (edge > .5) { // 割れ口：青緑がかった明るい断面
          vec3 c = vec3(.34, .62, .66) * (.45 + .55 * abs(dot(N, normalize(vec3(-.4, .7, .6))))) + sky * fres + vec3(spec * 1.6 + window_ * .8);
          gl_FragColor = vec4(c, (.55 + min(.45, spec + window_)) * fade); return; }
        vec2 off = N.xy * .07 * crystal;
        vec4 t = vec4(texture2D(map, v + off * 1.25).r, texture2D(map, v + off).g, texture2D(map, v + off * .75).b, texture2D(map, v).a);
        if (t.a < .02) discard;
        vec3 c = mix(t.rgb, t.rgb * .82 + vec3(.07, .11, .15), crystal);
        c += (sky * fres * .9 + vec3(.85, .93, 1.) * window_ * .6 + vec3(spec)) * crystal;
        gl_FragColor = vec4(c, t.a * mix(1., .86, crystal) * fade); }` });
}

/* 当たった点から放射と輪でひびを作る（破片の形＝ひびの形）。札の四角で切る */
const HIT = [.07, .13];
function fracturePolys(seed) {
  const NR = 11, RINGS = [.075, .17, .31, .52, 1.9], ang = [], V = [];
  for (let k = 0; k < NR; k++) ang.push(k / NR * 6.2831853 + (hash(seed + k * 7.3) - .5) * .34);
  for (let k = 0; k < NR; k++) V.push(RINGS.map((r, j) => { const rr = j < 4 ? r * (1 + (hash(seed + k * 13 + j * 5) - .5) * .5) : r, a = ang[k] + (j < 4 ? (hash(seed + k * 3 + j * 17) - .5) * .2 : 0); return [HIT[0] + Math.cos(a) * rr, HIT[1] + Math.sin(a) * rr]; }));
  const clip = (poly, axis, limit, sign) => { const res = []; for (let i = 0; i < poly.length; i++) { const a = poly[i], b = poly[(i + 1) % poly.length], da = (limit - a[axis]) * sign, db = (limit - b[axis]) * sign; if (da >= 0) res.push(a); if (da * db < 0) { const q = da / (da - db); res.push([lerp(a[0], b[0], q), lerp(a[1], b[1], q)]); } } return res; };
  const cells = [];
  for (let k = 0; k < NR; k++) {
    const K = (k + 1) % NR;
    cells.push([HIT, V[k][0], V[K][0]]);
    for (let j = 0; j < 4; j++) {
      const q = [V[k][j], V[k][j + 1], V[K][j + 1], V[K][j]];
      if (j >= 1 && hash(seed + k * 29 + j * 11) > .45) { const d = hash(seed + k + j * 3) > .5; cells.push(d ? [q[0], q[1], q[2]] : [q[0], q[1], q[3]], d ? [q[0], q[2], q[3]] : [q[1], q[2], q[3]]); } else cells.push(q);
    }
  }
  return cells.map(p => clip(clip(clip(clip(p, 0, CW / 2, 1), 0, -CW / 2, -1), 1, CH / 2, 1), 1, -CH / 2, -1)).filter(p => p.length > 2)
    .filter(p => Math.abs(p.reduce((a, v, i) => { const w = p[(i + 1) % p.length]; return a + v[0] * w[1] - w[0] * v[1]; }, 0)) > .0006);
}
/* 厚みのある1片（面の組：0＝表、1＝裏、2＝割れ口） */
function prism(poly, t) {
  const cx = poly.reduce((s, p) => s + p[0], 0) / poly.length, cy = poly.reduce((s, p) => s + p[1], 0) / poly.length;
  const pos = [], uv = [], g = new THREE.BufferGeometry(), v = (p, z, u, w) => { pos.push(p[0] - cx, p[1] - cy, z); uv.push(u, w); };
  let start = 0; const group = m => { const n = pos.length / 3; g.addGroup(start, n - start, m); start = n; };
  for (let i = 1; i < poly.length - 1; i++) for (const p of [poly[0], poly[i], poly[i + 1]]) v(p, t / 2, p[0] / CW + .5, p[1] / CH + .5); group(0);
  for (let i = 1; i < poly.length - 1; i++) for (const p of [poly[0], poly[i + 1], poly[i]]) v(p, -t / 2, .5 - p[0] / CW, p[1] / CH + .5); group(1);
  for (let i = 0; i < poly.length; i++) { const a = poly[i], b = poly[(i + 1) % poly.length]; for (const [p, z] of [[a, t / 2], [a, -t / 2], [b, -t / 2], [a, t / 2], [b, -t / 2], [b, t / 2]]) v(p, z, 0, 0); } group(2);
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.computeVertexNormals();
  return { geo: g, cx, cy };
}
/* 割れる札一式：破片・走るひび・ガラスの粉 */
function broken(scene, face, back, seed) {
  const u = { crystal: { value: 0 }, fade: { value: 1 } }, mats = [glass(face, 0, u), glass(back, 0, u), glass(face, 1, u)], polys = fracturePolys(seed);
  const list = polys.map(poly => { const p = prism(poly, .045), m = new THREE.Mesh(p.geo, mats); m.renderOrder = 3; m.visible = false; scene.add(m); return { m, cx: p.cx, cy: p.cy }; });
  // ひび：破片の辺を細い帯にして、当たった点から外へ伸ばす（暗い影の線＋白い光の線）
  const pos = [], dist = [], side = [], seen = new Set();
  for (const poly of polys) for (let i = 0; i < poly.length; i++) {
    const a = poly[i], b = poly[(i + 1) % poly.length], key = [a, b].map(p => p[0].toFixed(3) + ',' + p[1].toFixed(3)).sort().join('|');
    if (seen.has(key)) continue; seen.add(key);
    const onRim = [0, 1].some(x => Math.abs(Math.abs(a[x]) - [CW / 2, CH / 2][x]) < 1e-4 && Math.abs(a[x] - b[x]) < 1e-4); if (onRim) continue;
    const da = Math.hypot(a[0] - HIT[0], a[1] - HIT[1]), db = Math.hypot(b[0] - HIT[0], b[1] - HIT[1]), len = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    const wid = .0105 * Math.max(.35, 1 - Math.min(da, db) * .9), nx = -(b[1] - a[1]) / len * wid, ny = (b[0] - a[0]) / len * wid;
    for (const [p, d, sd] of [[a, da, 1], [a, da, -1], [b, db, 1], [b, db, 1], [a, da, -1], [b, db, -1]]) { pos.push(p[0] + nx * sd, p[1] + ny * sd, 0); dist.push(d); side.push(sd); }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('d', new THREE.Float32BufferAttribute(dist, 1)); geo.setAttribute('side', new THREE.Float32BufferAttribute(side, 1));
  const cu = { front: { value: 0 }, k: { value: 0 }, t: { value: 0 } };
  const cracks = new THREE.Mesh(geo, new THREE.ShaderMaterial({ uniforms: cu, transparent: true, depthWrite: false, side: THREE.DoubleSide,
    vertexShader: 'attribute float d, side; varying float vd, s; void main(){ vd = d; s = side; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: `varying float vd, s; uniform float front, k, t; ${NOISE}
      void main(){ if (vd > front) discard; float tip = exp(-(front - vd) * 22.), line = exp(-s * s * 7.), shade = exp(-pow(s - .55, 2.) * 9.);
        float spark = .65 + .7 * noise(vec2(vd * 38., t * 5.));
        vec3 col = mix(vec3(.02, .05, .08), vec3(1.5, 1.75, 1.9) * (spark + tip * 1.4), line);
        gl_FragColor = vec4(col, k * clamp(line + shade * .55, 0., 1.)); }` }));
  cracks.renderOrder = 3.3; cracks.visible = false; scene.add(cracks);
  // ガラスの粉：小さな三角のかけら
  const tri = new THREE.BufferGeometry();
  tri.setAttribute('position', new THREE.Float32BufferAttribute([-.6, -.4, 0, .7, -.2, 0, -.05, .65, .12], 3)); tri.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 1, 0, .5, 1], 2)); tri.computeVertexNormals();
  const dust = new THREE.InstancedMesh(tri, mats[2], 110); dust.frustumCulled = false; dust.visible = false; dust.renderOrder = 3.1; scene.add(dust);
  return { list, cracks, cu, dust, u };
}

export function build(ctx) {
  const kind = ctx.kind, host = ctx.host || null;
  for (const a of host?.fx3dRoot?.()?.querySelector('#board')?.getAnimations?.() || []) { try { a.finish(); } catch { /* 終わりの無い動きはそのまま */ } } // 傾きの途中で測ると置き場がずれる
  const view = host ? host.fx3dView() : dummyView(), G = geometry(view), high = borrow(), env = high.env;
  const W = innerWidth, H = innerHeight, deg = G.deg;
  const K = Math.min(G.board.width / 5.8, G.board.height / 7.6);
  const at = r => ({ x: (r.left + r.width / 2 - view.cx) / K, y: -(r.top + r.height / 2 - view.cy) / K, w: r.width / K, h: r.height / K });

  const camera = new THREE.PerspectiveCamera(2 * Math.atan(H / 2 / P) * 180 / Math.PI, W / H, .1, 200);
  camera.position.set(-(view.cx - W / 2) / K, (view.cy - H / 2) / K, P / K);
  camera.zoom = G.k;
  camera.setViewOffset(W, H, -(view.cx - W / 2) * (1 - G.k), -((view.cy - H / 2) * (1 - G.k) + G.up), W, H);
  camera.updateProjectionMatrix(); camera.updateMatrixWorld();

  const highScene = new THREE.Scene(), highW = new THREE.Group();
  highW.rotation.x = -deg; highScene.add(highW); highScene.environment = env;
  highScene.add(new THREE.AmbientLight(0xffffff, .55));
  const sun = new THREE.DirectionalLight(0xfff2da, 1.6); sun.position.set(-2.5, 3, 6); highScene.add(sun);
  const lamp = new THREE.PointLight(0xffffff, 0, 9, 1.4); highW.add(lamp);
  highW.updateMatrixWorld(true);
  high.r.localClippingEnabled = true;

  const ray = new THREE.Raycaster(), inv = new THREE.Matrix4().copy(highW.matrixWorld).invert(), v3 = new THREE.Vector3();
  const onTable = (X, Y, z) => { ray.setFromCamera({ x: X / W * 2 - 1, y: 1 - Y / H * 2 }, camera); const r = ray.ray.clone().applyMatrix4(inv); return r.at((z - r.origin.z) / r.direction.z, new THREE.Vector3()); };
  const screen = p => { v3.copy(p).applyMatrix4(highW.matrixWorld).project(camera); return [(v3.x + 1) / 2 * W, (1 - v3.y) / 2 * H]; };
  const unit = p => { const a = screen(p), b = screen(new THREE.Vector3(p.x + 1, p.y, p.z)); return Math.hypot(b[0] - a[0], b[1] - a[1]); };

  /* 地面の下を切る面（世界の座標） */
  const nz = new THREE.Vector3(0, 0, 1).applyQuaternion(highW.getWorldQuaternion(new THREE.Quaternion()));
  const o0 = new THREE.Vector3().setFromMatrixPosition(highW.matrixWorld);
  const floor = new THREE.Plane(nz.clone(), -nz.dot(o0) + .03);

  /* 置き場（墓地・除外）の真ん中。画面の端で半分切れていても、そのまま札の行き先にする */
  const spot = (key, fallback) => { const s = at(G.flat(view.piles[key] || view.piles[fallback])); return { x: s.x, y: s.y, w: Math.min(s.w, s.h) }; };

  const tex = c => { const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; };
  const backCanvas = host ? host.fx3dBack() : blank('#6b3a14'), back = tex(backCanvas);
  const list = ctx.cards?.length ? ctx.cards : [{ uid: 0, code: null, type: kind === 'spent' ? 'trap' : 'monster', seat: 0 }];
  const END = DUR[kind] + (list.length - 1) * STAG;

  const motes = softMotes(highW, 700, { order: 3.6 }), puffs = smoke(highW, 260), stars = glints(highW, 220);
  const flakes = flakeKit(150, list[0].type === 'spell' ? TONE.spell : list[0].type === 'trap' ? TONE.trap : { flakeA: [1.2, .8, .25], flakeB: [1.9, 1.7, 1.2] });
  highW.add(flakes.mesh);

  /* 札ごとの出発点・行き先・小道具 */
  const items = list.map((c, i) => {
    const seat = c.seat ?? 0, fromHand = kind === 'discard', fromDeck = kind === 'mill';
    const seen = view.cards[c.uid];
    const faceCanvas = host && c.code ? (fromHand && host.fx3dCardFull?.(c.code)) || host.fx3dCard(c.code) : blank('#3f7d9e');
    const gy = spot(`${seat}:gy`, '0:gy'), ban = spot(`${seat}:banished`, `${seat}:gy`);
    let A, s0;
    if (fromHand) {
      const r = c.rect || view.cards[c.uid]?.rect || view.hand0 || { left: W / 2 - 27, top: H - 90, width: 54, height: 78 };
      A = onTable(r.left + r.width / 2, r.top + r.height / 2, .6); s0 = r.width / (CW * unit(A));
    } else if (fromDeck) {
      const d = at(G.flat(view.piles[`${seat}:deck`] || view.piles['0:deck'])); A = new THREE.Vector3(d.x, d.y, .08); s0 = Math.min(d.w, d.h) * .9 / CW;
    } else {
      const zr = c.zone && view.zones[c.zone] ? view.zones[c.zone] : view.zones[`${seat}:mz:2`] || view.zones['0:mz:2'], slot = at(G.flat(zr));
      A = new THREE.Vector3(slot.x, slot.y, THICK / 2 + .006); s0 = (seen?.zone && seen.rect ? Math.min(at(G.flat(seen.rect)).w, slot.w * .95) : slot.w * .86) / CW;
    }
    const o = { ...c, i, seat, delay: i * STAG, A, s0, gy, ban, face: tex(faceCanvas) };
    const card = o.card = fxCard(o.face, back, { o0: { value: o0 }, nz: { value: nz }, floor, set() {} }); highW.add(card.g);
    if (kind === 'break' || kind === 'release' || kind === 'spent') { o.pile = pileGlow(GLOW[kind] || GLOW[c.type] || GLOW.monster, gy.w); o.pile.m.position.set(gy.x, gy.y, .02); highW.add(o.pile.m); }
    if (kind === 'mill') { const dk = at(G.flat(view.piles[`${seat}:deck`] || view.piles['0:deck'])); o.pile = pileGlow(GLOW.mill, Math.min(dk.w, dk.h)); o.pile.m.position.set(dk.x, dk.y, .02); highW.add(o.pile.m); }
    if (kind === 'break') { o.broken = broken(highW, o.face, back, i * 31 + 5); }
    if (kind === 'release') {
      o.pillar = pillar(); highW.add(o.pillar.g);
      o.bands = [band(0, s0 * .66), band(Math.PI, s0 * .66)]; for (const b of o.bands) highW.add(b.m);
    }
    return o;
  });
  const rgbAt = (a, b, p) => [lerp(a[0], b[0], p), lerp(a[1], b[1], p), lerp(a[2], b[2], p)];
  const set = (card, p, s, rx, ry, rz) => { card.g.position.copy(p); card.g.scale.setScalar(s); card.g.rotation.set(rx, ry, rz); };
  const P0 = new THREE.Vector3(), P1 = new THREE.Vector3(), dustO = new THREE.Object3D();

  /* ---------- 場面ごとの1枚の動き（τ＝その札の時刻） ---------- */
  const SCENE = {
    break(o, t, clock) {
      const STRIKE = 130, BURST = 460, GO = 1220, c = o.card, s = o.s0 * 1.08, br = o.broken, G0 = 11;
      const lift = out(seg(t, 0, 160)), kick = t >= STRIKE && t < BURST ? Math.exp(-(t - STRIKE) / 90) : 0;
      P0.copy(o.A); P0.z += .2 * lift; P0.x += Math.sin(t / 9) * .02 * kick; P0.y += Math.cos(t / 7) * .016 * kick;
      set(c, P0, o.s0 * (1 + .08 * lift), 0, 0, 0);
      c.g.visible = t < STRIKE;
      br.u.crystal.value = io(seg(t, STRIKE, BURST + 200)) * .95 + (t >= STRIKE ? .05 : 0); br.u.fade.value = 1;
      const hx = P0.x + HIT[0] * s, hy = P0.y + HIT[1] * s;
      // ひび：当たった点から外へ走る
      br.cracks.visible = t >= STRIKE && t < BURST + 60;
      br.cracks.position.set(P0.x, P0.y, P0.z + .06); br.cracks.scale.setScalar(s);
      br.cu.front.value = .09 + out(seg(t, STRIKE, STRIKE + 250)) * 1.2; br.cu.k.value = 1 - seg(t, BURST, BURST + 60); br.cu.t.value = clock;
      if (t >= STRIKE && t < STRIKE + 320) { const q = seg(t, STRIKE, STRIKE + 320); stars.put(hx, hy, P0.z + .12, s * (1.5 - q * .6), [2.6, 2.7, 2.8], (1 - q) * (1 - q)); }
      // 破片
      const tau = Math.max(0, t - BURST) / 1000, sinceGo = t - GO;
      br.list.forEach((sh, k) => {
        sh.m.visible = t >= STRIKE; if (!sh.m.visible) return;
        const dx = sh.cx - HIT[0], dy = sh.cy - HIT[1], d = Math.hypot(dx, dy) || .01, near = 1 - Math.min(d, .75) / .75;
        const speed = .35 + near * 1.5 + hash(k + 5) * .45, vx = dx / d * speed + (hash(k + 62) - .5) * .35, vy = dy / d * speed + (hash(k + 64) - .5) * .35 - .25, vz = .5 + near * 2.1 + hash(k + 63) * 1.1;
        const h0 = P0.z - .02, land = (vz + Math.sqrt(vz * vz + 2 * G0 * h0 / s)) / G0, vz2 = (G0 * land - vz) * .24, land2 = 2 * vz2 / G0;
        let z, run = tau;
        if (tau <= land) z = h0 + (vz * tau - G0 / 2 * tau * tau) * s;
        else { const a = tau - land; z = a < land2 ? (vz2 * a - G0 / 2 * a * a) * s : 0; run = land + (1 - Math.exp(-a * 7)) / 7 * .55; }
        z = Math.max(z, .03);
        const crack = seg(t, STRIKE, BURST), flat = io(seg(tau, land * .82, land + land2 + .12));
        const air = Math.min(tau, land + land2 * .5), spin = 3 + near * 9;
        let rx = (hash(k + 65) - .5) * .16 * crack + (hash(k + 75) - .5) * spin * 2 * air, ry = (hash(k + 66) - .5) * .16 * crack + (hash(k + 76) - .5) * spin * 2 * air;
        const rz = (hash(k + 67) - .5) * spin * .7 * Math.min(run, land + .1);
        const rest = a => a - Math.round(a / Math.PI) * Math.PI;   // いちばん近い平らな向きへ寝る
        rx = lerp(rx, rx - rest(rx) + (hash(k + 68) - .5) * .12, flat); ry = lerp(ry, ry - rest(ry) + (hash(k + 69) - .5) * .12, flat);
        const x = P0.x + (sh.cx + vx * run) * s, y = P0.y + (sh.cy + vy * run) * s;
        const k2 = io(seg(sinceGo, k * 5, k * 5 + 620));
        sh.m.position.set(lerp(x, o.gy.x, k2), lerp(y, o.gy.y, k2), lerp(z, .07, k2) + Math.sin(k2 * Math.PI) * (.75 + hash(k + 71) * .6));
        sh.m.rotation.set(rx + k2 * Math.PI * 2 * (hash(k + 72) > .5 ? 1 : -1), ry + k2 * Math.PI * 2 * (hash(k + 73) > .5 ? 1 : 0), rz * (1 - k2));
        sh.m.scale.setScalar(s * (1 - .45 * k2));
        sh.m.visible = k2 < 1;
        if (k % 3 === 0 && tau > 0 && k2 < 1) { const tw = Math.pow(Math.max(0, Math.sin(clock * 17 + k * 2.3)), 14); stars.put(sh.m.position.x + .03, sh.m.position.y + .03, sh.m.position.z + .08, .34 * s, [2.4, 2.6, 2.8], tw * (1 - k2)); }
      });
      // 粉
      br.dust.visible = tau > 0 && t < GO + 500;
      if (br.dust.visible) {
        const d3 = dustO, fade = 1 - seg(t, GO, GO + 500);
        for (let n = 0; n < 110; n++) {
          const a = hash(n + 61 + o.i) * 6.283, sp = .3 + hash(n + 71) ** 2 * 2.1, vz = .4 + hash(n + 81) * 2.6, land = (vz + Math.sqrt(vz * vz + 2 * G0 * .2)) / G0, run = Math.min(tau, land) + (tau > land ? (1 - Math.exp(-(tau - land) * 8)) / 8 * .4 : 0);
          d3.position.set(hx + Math.cos(a) * sp * run * s, hy + Math.sin(a) * sp * run * s - .2 * run * s, Math.max(.02, P0.z + (vz * tau - G0 / 2 * tau * tau) * s));
          d3.rotation.set(Math.min(tau, land) * (hash(n + 3) - .5) * 24, Math.min(tau, land) * (hash(n + 4) - .5) * 24, a);
          d3.scale.setScalar((.012 + hash(n + 91) ** 3 * .055) * s * fade); d3.updateMatrix(); br.dust.setMatrixAt(n, d3.matrix);
          if (n % 11 === 0 && tau < land) stars.put(d3.position.x, d3.position.y, d3.position.z + .03, .16 * s, [2.4, 2.6, 2.8], Math.pow(Math.max(0, Math.sin(clock * 23 + n)), 8));
        }
        br.dust.instanceMatrix.needsUpdate = true;
      }
      o.pile.set(bump(t, GO + 520, GO + 880));
      lamp.color.setRGB(.8, .9, 1); lamp.position.set(o.A.x - .5, o.A.y + .5, 1.3); lamp.intensity = 4 * bump(t, STRIKE, STRIKE + 420);
    },
    release(o, t, clock) {
      const c = o.card, up = out(seg(t, 0, 420)), w = io(seg(t, 180, 620)), gone = io(seg(t, 470, 1130));
      P0.copy(o.A); P0.z += .6 * up + .35 * gone;
      set(c, P0, o.s0 * (1 + .14 * up), 0, 0, 0);
      c.u.fine.value = 1; c.u.wave.value = w; c.u.time.value = clock; c.u.mode.value = 1; c.u.diss.value = gone; c.u.ember.value.setRGB(1, .82, .4); c.u.glow.value = w * .22;
      c.u.alpha.value = (1 - w * (.3 + .22 * Math.sin(t / 42) * Math.sin(t / 97))) * (1 - seg(t, 1000, 1130)); // 揺らめく
      c.edge((1 - w) * c.u.alpha.value); c.g.visible = t < 1140;
      o.pillar.g.position.set(o.A.x, o.A.y, 0); o.pillar.set(io(seg(t, 150, 480)) * (1 - io(seg(t, 1050, 1350))), clock);
      o.bands.forEach((b, i) => { b.m.position.set(o.A.x, o.A.y, .1); b.m.rotation.z = clock * (i ? 1.5 : 1.8); b.set(seg(t, 200 + i * 120, 1150 + i * 80) * 1.55, 1 - seg(t, 1050, 1300)); });
      for (let n = 0; n < 130; n++) { // ほどけた札の光が天へ
        const born = 400 + hash(n) * 650, q = (t - born) / (500 + hash(n + 1) * 450); if (q <= 0 || q >= 1) continue;
        const x = o.A.x + (hash(n + 2) - .5) * CW * o.s0 + Math.sin(q * 5 + n) * .12 * q, y = o.A.y + (hash(n + 3) - .5) * CH * o.s0 * .8;
        const z = P0.z + q * q * (1.2 + hash(n + 4) * 2), col = n % 3 ? [2.2, 1.7, .7] : [2, 2, 1.7], a = Math.sin(q * Math.PI);
        if (n % 5 === 0) stars.put(x, y, z, .16 + hash(n + 5) ** 2 * .3, col, a * (.55 + .45 * Math.sin(clock * 21 + n)));
        else { motes.put(x, y, z, .012 + hash(n + 5) ** 2 * .055, col, a); motes.put(x, y, z - .09 - q * .12, .008 + hash(n + 5) ** 2 * .03, col, a * .45); } // 昇る光は、短い尾を引く
      }
      for (let n = 0; n < 34; n++) { // 墓地に静かに降り積もる
        const q = (t - 850 - hash(n + 200) * 220) / 420; if (q <= 0 || q >= 1) continue;
        const gx = o.gy.x + (hash(n + 201) - .5) * o.gy.w * 1.1, gy_ = o.gy.y + (hash(n + 202) - .5) * o.gy.w * 1.3;
        if (n % 4 === 0) stars.put(gx, gy_, lerp(1.4, .05, q), .14 + hash(n + 203) * .2, [2.2, 1.85, .95], Math.sin(q * Math.PI));
        else motes.put(gx, gy_, lerp(1.4, .05, q), .018 + hash(n + 203) * .045, [2.1, 1.7, .8], Math.sin(q * Math.PI));
      }
      if (t > 430 && t < 1150) for (let n = 0; n < 16; n++) { // ほどける縁で弾ける火の粉
        const q = (t / (170 + hash(n + 300) * 120) + hash(n + 301)) % 1, line = seg(t, 470, 1130);
        stars.put(o.A.x + (hash(n + 302 + Math.floor(t / 210)) - .5) * CW * o.s0, o.A.y + (line - .5) * CH * o.s0 + q * .1, P0.z + .08 + q * .15, .1 + hash(n + 303) * .16, [2.4, 1.9, .9], Math.sin(q * Math.PI) * (1 - seg(t, 1050, 1150)));
      }
      o.pile.set(bump(t, 950, 1400));
      lamp.color.setRGB(1, .8, .4); lamp.position.set(o.A.x, o.A.y, 1.6); lamp.intensity = 3 * bump(t, 100, 1350);
    },
    banish(o, t, clock) {
      const c = o.card, up = out(seg(t, 0, 320)), eat = seg(t, 380, 1650);
      P0.copy(o.A); P0.z += .35 * up;
      set(c, P0, o.s0 * (1 + .08 * up), 0, 0, 0);
      c.u.rimC.value.setRGB(.55, .12, 1); c.u.rim.value = io(seg(t, 40, 380)) * (1 - seg(t, 700, 1100));   // まず縁が紫に
      c.u.mode.value = 2; c.u.diss.value = eat * eat * (3 - 2 * eat) * .98 + (eat >= 1 ? .1 : 0); c.u.ember.value.setRGB(.85, .3, 1.15); c.u.time.value = clock;
      c.u.gray.value = io(seg(t, 300, 1200)) * .5; c.u.dark.value = io(seg(t, 500, 1500)) * .3;
      c.edge(1 - seg(t, 380, 600)); c.g.visible = t < 1680;
      lamp.color.setRGB(.55, .2, 1); lamp.position.set(P0.x, P0.y, 1); lamp.intensity = 3 * bump(t, 100, 1600);
    },
    spent(o, t, clock) {
      const c = o.card, up = out(seg(t, 0, 260)), burn = io(seg(t, 260, 800));
      const col = o.type === 'spell' ? [.35, 1, .6] : o.type === 'trap' ? [1, .28, .75] : [1, .68, .25];
      P0.copy(o.A); P0.z += .26 * up + .1 * burn;
      set(c, P0, o.s0 * (1 + .06 * up), 0, 0, 0);
      c.u.gray.value = io(seg(t, 120, 430)) * .9; c.u.diss.value = burn; c.u.mode.value = 0; c.u.ember.value.setRGB(...col); c.u.time.value = clock;
      c.edge(1 - seg(t, 300, 600)); c.g.visible = t < 800;
      for (let n = 0; n < 70; n++) { // 灰と欠片が舞って、墓地へ流れる
        const born = 300 + hash(n) * 420, q = (t - born) / 440; if (q <= 0 || q >= 1) continue;
        const a = hash(n + 1) * 6.283, r = .5 - hash(n + 2) * .15 - burn * .2, x0 = o.A.x + Math.cos(a) * r * CW * o.s0, y0 = o.A.y + Math.sin(a) * r * CH * o.s0, e = io(seg(q, .25, 1));
        const x = lerp(x0, o.gy.x, e), y = lerp(y0, o.gy.y, e), z = .3 + Math.sin(q * Math.PI) * (.35 + hash(n + 3) * .5) * (1 - e * .4);
        if (n % 2) puffs.put(x, y, z, .12 + hash(n + 4) * .2, [.34, .32, .33], Math.sin(q * Math.PI) * .6);
        motes.put(x + (hash(n + 5) - .5) * .12, y, z + .03, .02 + hash(n + 6) ** 2 * .07, rgbAt(col, [1.8, 1.8, 1.8], hash(n + 7) * .5).map(v => v * 1.6), Math.sin(q * Math.PI));
      }
      o.pile.set(bump(t, 700, 1000));
      lamp.color.setRGB(...col); lamp.position.set(o.A.x, o.A.y, .8); lamp.intensity = 3.5 * bump(t, 150, 950);
    },
    discard(o, t, clock) {
      // 選んだ札が手札から少し持ち上がり、その場で上から消えていく
      const c = o.card, up = out(seg(t, 0, 300)), gone = seg(t, 380, 1200);
      P0.copy(o.A); P0.y += .42 * up; P0.z += .1 * up;
      set(c, P0, o.s0 * (1 + .1 * up), 0, 0, -(o.angle || 0) * (1 - up));
      c.u.gray.value = io(seg(t, 180, 700)) * .9; c.u.dark.value = io(seg(t, 300, 1100)) * .25;
      c.u.mode.value = 3; c.u.diss.value = gone * .98 + (gone >= 1 ? .1 : 0); c.u.ember.value.setRGB(.6, .68, .8);
      c.u.alpha.value = 1 - seg(t, 900, 1220) * .7; c.edge(1 - seg(t, 380, 520)); c.g.visible = t < 1230;
    },
    mill(o, t, clock) {
      // デッキが少し光り、一番上の札が卓の上を滑って墓地へ（途中で表に返る）
      const c = o.card, sEnd = o.gy.w * .9 / CW, out_ = seg(t, 260, 1060), k = io(out_), turn = io(seg(t, 520, 900));
      P0.set(lerp(o.A.x, o.gy.x, k), lerp(o.A.y, o.gy.y, k), lerp(o.A.z, .08, k) + .1 * seg(t, 180, 300) * (1 - k) + Math.sin(turn * Math.PI) * o.gy.w * .5);
      set(c, P0, lerp(o.s0, sEnd, k), 0, Math.PI * (1 - turn), 0);
      c.u.rimC.value.setRGB(.45, .75, 1.3); c.u.rim.value = bump(t, 120, 1150) * .8;
      o.pile.set(bump(t, 0, 800) * .75);
    },
  };

  const paint = t => {
    const clock = t / 1000;
    motes.begin(); puffs.begin(); flakes.begin(); stars.begin();
    for (const o of items) SCENE[kind](o, Math.max(0, t - o.delay), clock);
    motes.end(); puffs.end(); flakes.end(); stars.end();
  };

  const canvas = high.r.domElement;
  const size = () => {
    high.r.setPixelRatio(Math.min(2, devicePixelRatio || 1)); high.r.setSize(W, H, false);
    const b = high.r.getDrawingBufferSize(new THREE.Vector2()); high.post.size(b.x, b.y);
    const t = high.post.target; if (!t.depthBuffer) { t.depthBuffer = true; t.dispose(); }
  };
  size();
  const render = () => high.post.render(highScene, camera);
  const SAMPLES = [.15, .35, .55, .75, .9].map(p => DUR[kind] * p);

  let mounted = false, failed = false, ended = false, gone = false;
  const api = {
    end: END,
    layout() {},
    async compile(stopped) { return compileBit(highScene, camera, [[high.r, high.post.target, 0, env]], SAMPLES.map(x => () => paint(x)), stopped); },
    draw(t) {
      if (failed || ended || gone) return;
      try {
        if (!host) { for (const x of SAMPLES) { paint(x); render(); } return; }
        paint(Math.min(t, END));
        render();
        if (!mounted) {
          mounted = true;
          canvas.style.cssText = 'position:fixed;left:0;top:0;width:100%;height:100%;pointer-events:none;z-index:40';
          host.fx3dOverlay(canvas);
        }
        if (kind !== 'discard' && kind !== 'mill') for (const o of items) if (view.cards[o.uid]) host.fx3dHide(o.uid, false); // 場の本物の札は、演出が描く写しと入れ替える
        if (t >= END) ended = true;
      } catch (e) {
        if (!host || !mounted) throw e;
        console.warn('[演出] 途中で描けない→切り上げ', e && e.message || e); failed = true; this.end = 0; high.r.clear();
      }
    },
    dispose() {
      if (gone) return;
      gone = true;
      high.r.localClippingEnabled = false; high.r.setRenderTarget(null); high.r.clear(); canvas.remove();
      highScene.traverse(o => { o.geometry?.dispose(); if (o.isInstancedMesh) o.dispose(); for (const m of [o.material].flat()) { if (!m) continue; m.map?.dispose(); } });
      park([high]); pool.push(high);
    },
  };
  return api;
}

/** 描く準備（対戦の差しこみ口が、デュエルの始めに1回呼ぶ。発動の時に固まらないように） */
export async function prepare() {
  for (const kind of Object.keys(DUR)) { const a = build({ host: null, kind }); await a.compile(() => false); a.draw(0); a.dispose(); }
}
/** 流す（組み立て→最初のコマはすぐ描く→終わったら片づける）。返り値 done は終わったら解ける */
export function play(ctx) {
  const api = build(ctx);
  let raf = 0, t0 = null, over = false, ok, ng;
  const done = new Promise((a, b) => { ok = a; ng = b; });
  const stop = () => { if (over) return; over = true; cancelAnimationFrame(raf); api.dispose(); ok(); };
  const tick = now => {
    if (over) return;
    raf = requestAnimationFrame(tick);
    if (t0 === null) t0 = now;
    try { api.draw(now - t0); if (now - t0 >= api.end + 30) stop(); } catch (e) { over = true; cancelAnimationFrame(raf); api.dispose(); ng(e); }
  };
  try { api.draw(0); } catch (e) { api.dispose(); throw e; }
  raf = requestAnimationFrame(tick);
  return { done, stop };
}

function blank(color) { const c = document.createElement('canvas'); c.width = 236; c.height = 344; const x = c.getContext('2d'); x.fillStyle = color; x.fillRect(0, 0, 236, 344); return c; }
