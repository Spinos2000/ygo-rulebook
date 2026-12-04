// 奈落の落とし穴（3D）：召喚されたモンスターの足元の地面が割れて崩れ、底なしの穴へ落ちる → 穴が閉じる
import { burst } from './lab-burst.js';
import { THREE, V, stage, seg, io, out, inn, SEEDS, NOISE } from './lab-colo.js';
export function build(ctx) {
const { host } = ctx;
const S = stage(ctx, { base: [.006, .003, .002], alt: [.04, .018, .006], strength: .42 });
const OPEN = 600, FALL = 1300, SHUT = 2700; S.shadow = false; S.end = 3000; S.fade = 1300;
const DEPTH = 1.8, hu = { alpha: { value: 0 } };
const prof = Array.from({ length: 30 }, (_, i) => { const f = i / 29; return new THREE.Vector2(Math.max(.002, (1 - f) ** 1.2), f * DEPTH); });
const hole = S.add(new THREE.LatheGeometry(prof, 56), new THREE.ShaderMaterial({ uniforms: hu, transparent: true, depthTest: false, depthWrite: false, side: THREE.BackSide,
  vertexShader: 'varying vec3 q; void main(){ q = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }',
  fragmentShader: `varying vec3 q; uniform float alpha; ${NOISE} void main(){ float d = clamp(q.y / ${DEPTH.toFixed(2)}, 0., 1.), a = atan(q.z, q.x + 1e-5);
    float n = noise(vec2(a * 7., d * 22.)) * .65 + noise(vec2(a * 19., d * 55.)) * .35, strata = .5 + .5 * sin(d * 60. + n * 5.);
    vec3 c = mix(vec3(.09,.045,.018), vec3(.22,.12,.05), n) * (.55 + .6 * strata) * pow(max(0., 1. - d * 1.35), 1.7);
    c += vec3(1.4,.32,.04) * pow(max(0., 1. - d * 14.), 2.) * (.5 + n);
    gl_FragColor = vec4(c, alpha); }` }));
hole.rotation.x = -Math.PI / 2; hole.renderOrder = -2;
const cracks = Array.from({ length: 11 }, (_, i) => { const a = i / 11 * 6.28 + SEEDS[i][0] * .4, pts = [0, .3, .65, 1].map((f, k) => V(Math.cos(a + (SEEDS[i + k][1] - .5) * .5) * (.9 + f * 1.1), Math.sin(a + (SEEDS[i + k][2] - .5) * .5) * (.9 + f * 1.1), 0)); return S.add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, false, 'catmullrom', 0), 36, .011, 4), new THREE.MeshBasicMaterial({ color: 0xff8a2a, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false })); });
const rockMat = new THREE.MeshStandardMaterial({ color: 0x6a4a30, roughness: .9, flatShading: true, transparent: true });
const rocks = Array.from({ length: 40 }, () => S.add(new THREE.DodecahedronGeometry(1, 0), rockMat));
const falling = Array.from({ length: 26 }, () => S.add(new THREE.DodecahedronGeometry(1, 0), rockMat));
const target = host?.fx3dNewMonster?.(1);
const card = S.card(target?.code); S.scene.add(card); card.renderOrder = 2;
const pop = burst(S.scene, { color: 0x8a6038, emissive: 0x1a0c04, metal: .1, count: 46 });
let T = { p: V(0, .55, 0), w: .46, h: .67 };
return S.start(() => { T = S.rect(target?.rect, T); }, (t, fade, clock) => {
  const open = io(seg(t, OPEN, OPEN + 550)), shut = io(seg(t, SHUT, SHUT + 700)), o = open * (1 - shut), R = Math.max(T.w, T.h) * .95;
  const quake = t > 200 && t < FALL ? Math.sin(t / 15) * .02 * seg(t, 200, 600) * (1 - seg(t, OPEN + 400, FALL)) : 0;
  S.camera.position.set(quake, quake * .6, S.dist);
  hu.alpha.value = Math.min(1, o * 2.5) * fade; hole.position.copy(T.p); hole.scale.set(R * Math.max(.05, o), 1, R * Math.max(.05, o)); hole.visible = o > .001;
  cracks.forEach((m, i) => { const g = out(seg(t, 150 + i * 25, OPEN + 100 + i * 25)); m.position.copy(T.p); m.scale.set(Math.max(.001, R * g * .75), Math.max(.001, R * g * .75), 1); m.material.opacity = g * (1 - seg(t, FALL + 600, SHUT + 500)) * fade; });
  rockMat.opacity = fade;
  pop(t - OPEN, T.p, S.camera);
  rocks.forEach((m, i) => { const [a, b, c] = SEEDS[i + 20], g = i / 40 * 6.28 + (a - .5) * .2, r = R * Math.max(.05, o) * (1 + (b - .4) * .14); m.visible = open > 0 && shut < 1; m.position.set(T.p.x + Math.cos(g) * r, T.p.y + Math.sin(g) * r, .02 + (1 - open) * c * .4); m.rotation.set(a * 6, b * 6, c * 6); m.scale.setScalar(Math.max(.001, (.025 + c * .045) * open * (1 - shut))); });
  falling.forEach((m, i) => { const [a, b, c, d] = SEEDS[i + 90], f = seg(t, OPEN + b * 700, OPEN + 900 + b * 900), g = a * 6.28, r = R * (.8 - f * .55); m.visible = f > 0 && f < 1; m.position.set(T.p.x + Math.cos(g) * r, T.p.y + Math.sin(g) * r, .1 - f * f * 1.4); m.rotation.set(f * 9 * c, f * 7, d * 6); m.scale.setScalar(.02 + c * .035); });
  const slip = io(seg(t, FALL - 300, FALL)), fall = inn(seg(t, FALL, FALL + 1100));
  card.visible = fall < 1;
  card.position.set(T.p.x + Math.sin(t / 22) * .015 * slip * (1 - fall), T.p.y - fall * .06, .05 - fall * 1.7);
  card.rotation.set(-slip * .35 - fall * 2.2, slip * .2 + fall * 1.1, slip * .15 + fall * 2.6);
  card.scale.set(T.w, T.h, 1).multiplyScalar(1 - fall * .45); const dk = 1 - .93 * fall; card.material.color.setRGB(dk, dk * .8, dk * .7); card.material.opacity = 1 - seg(fall, .75, 1);
  for (let i = 0; i < 90; i++) { const [a, b, c] = SEEDS[i + 120], f = (clock * (.35 + c * .5) + b) % 1, g = a * 6.28, r = R * o * (.35 + c * .6); S.put(T.p.x + Math.cos(g) * r, T.p.y + Math.sin(g) * r, -.5 + f * 1.1, .012 + c * .025, [2.2, .8, .15], o * fade * Math.sin(f * Math.PI)); }
  const puff = seg(t, SHUT + 500, SHUT + 1200);
  if (puff > 0 && puff < 1) for (let i = 90; i < 200; i++) { const [a, b, c] = SEEDS[i], g = a * 6.28, r = out(puff) * (.1 + b * R * 1.2); S.put(T.p.x + Math.cos(g) * r, T.p.y + Math.sin(g) * r * .7, .1, .05 + c * .1, [.35, .22, .12], 1 - puff); }
}, 1700);
}
