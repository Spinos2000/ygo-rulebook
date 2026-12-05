// サイクロン（3D）：風の渦が立ち上がって札へ走り、巻き上げて引き裂く
import { softMotes } from './lab-soft.js';
import { burst } from './lab-burst.js';
import { THREE, V, stage, seg, io, out, lerp, SEEDS, NOISE } from './lab-colo.js';
export function build(ctx) {
const { host } = ctx;
const S = stage(ctx, { base: [.002, .012, .014], alt: [.012, .055, .05], strength: .45 });
const HIT = 1350, TEAR = 1900; S.end = 2900; S.fade = 1300;
const twist = new THREE.Group(); S.scene.add(twist);
const layers = [0, 1, 2].map(i => {
  const u = { time: { value: 0 }, alpha: { value: 0 }, seed: { value: i * 3.7 } };
  const prof = Array.from({ length: 24 }, (_, k) => { const f = k / 23; return new THREE.Vector2(.05 + Math.pow(f, 1.7) * (.52 - i * .11), f * 1.5); });
  const m = S.add(new THREE.LatheGeometry(prof, 48), new THREE.ShaderMaterial({ uniforms: u, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    vertexShader: 'varying vec2 v; uniform float time, seed; void main(){ v = uv; vec3 p = position; float h = p.y / 1.5; p.x += sin(time * 5. + h * 6. + seed) * .07 * h; p.z += cos(time * 4.2 + h * 5. + seed) * .07 * h; gl_Position = projectionMatrix * modelViewMatrix * vec4(p,1.); }',
    fragmentShader: `varying vec2 v; uniform float time, alpha, seed; ${NOISE} void main(){ float s = noise(vec2(v.x * 22. - time * (9. + seed) + v.y * 14., v.y * 9. + seed)); float f = (pow(s, 3.) * 1.5 + .05) * smoothstep(0., .08, v.y) * (1. - smoothstep(.75, 1., v.y)); vec3 c = mix(vec3(.15,.85,.62), vec3(.85,1.,.95), s); gl_FragColor = vec4(c * f * alpha, f * alpha * .8); }` }), twist);
  m.rotation.x = Math.PI / 2 - .55; return u;
});
const swirl = softMotes(S.scene, 5 * 34, { order: 3 });
const debris = softMotes(S.scene, 46 * 3, { order: 3.1, additive: false });
const t0 = host?.fx3dChosen?.();
// 引き裂かれる札：縦横に割った9枚。伏せ札は裏の絵
const face = host && !t0?.faceUp ? S.tex(host.fx3dBack()) : S.card(t0?.code, '#6b3a14').material.map;
const pieces = [];
for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) {
  const g = new THREE.PlaneGeometry(1 / 3, 1 / 3), uv = g.attributes.uv; for (let k = 0; k < uv.count; k++) uv.setXY(k, (i + uv.getX(k)) / 3, (j + uv.getY(k)) / 3);
  const m = S.add(g, new THREE.MeshBasicMaterial({ map: face, transparent: true, side: THREE.DoubleSide })); m.userData = { x: (i - 1) / 3, y: (j - 1) / 3 }; pieces.push(m);
}
const pop = burst(S.scene, { color: 0xbdfff0, emissive: 0x0c4a3a });
let T = { p: V(.2, .6, 0), w: .42, h: .61 }, from = V(0, -1.4, 0);
return S.start(() => { T = S.rect(t0?.rect, T); from = V(0, -S.vh / 2 + .55, 0); }, (t, fade, clock) => {
  const born = out(seg(t, 100, 600)), go = io(seg(t, 450, HIT)), leave = seg(t, TEAR + 300, TEAR + 1000);
  const x = lerp(from.x, T.p.x, go) + Math.sin(go * Math.PI) * .45 + Math.sin(clock * 6) * .03, y = lerp(from.y, T.p.y - .28, go) + leave * .9;
  twist.position.set(x, y, .05); twist.scale.setScalar(Math.max(.01, born * (1 + .25 * seg(t, HIT, TEAR)) * (1 - leave * .5)));
  layers.forEach(u => { u.time.value = clock; u.alpha.value = born * (1 - leave) * fade; });
  swirl.begin();
  for (let i = 0; i < 5; i++) {
    const h = (clock * .9 + i / 5) % 1, rad = Math.max(.01, (.08 + h * h * .45) * born), al = Math.sin(h * Math.PI) * (1 - leave) * fade;
    for (let k = 0; k < 34; k++) { const [a, b, c] = SEEDS[(i * 34 + k) % 400], g = clock * 9 + i * 2 + k / 34 * 4.4 + a * .3, rr = rad * (.85 + b * .3); swirl.put(x + Math.cos(g) * rr, y + h + Math.sin(g) * rr * .52 + (c - .5) * .09, h * .55 - Math.sin(g) * rr * .85, .015 + c * c * .075, [.75, 1.5, 1.3], al * (.25 + b * .5) * (k / 34)); }
  }
  swirl.end();
  const lift = out(seg(t, HIT, TEAR)), tear = out(seg(t, TEAR, TEAR + 900));
  const cx = T.p.x + Math.sin(t / 60) * .04 * lift * (1 - tear), cy = T.p.y + lift * .35, spin = lift * lift * 5;
  pieces.forEach((m, i) => {
    const [a, b, c, d] = SEEDS[i + 9], u = m.userData, ang = a * 6.28 + tear * 7;
    m.position.set(cx + Math.cos(spin) * u.x * T.w + Math.cos(ang) * tear * (.2 + b * .6), cy + u.y * T.h + tear * (.2 + c * .9) + Math.sin(ang) * tear * .2, .25 + Math.sin(spin) * u.x * T.w + tear * (d - .4));
    m.rotation.set(tear * a * 8, spin + tear * b * 9, tear * (c - .5) * 6); m.scale.set(T.w, T.h, 1).multiplyScalar(1 - tear * .3); m.material.opacity = 1 - seg(tear, .55, 1);
  });
  pop(t - TEAR, T.p, S.camera);
  debris.begin();
  for (let i = 0; i < 138; i++) { const [a, b, c] = SEEDS[(i + 40) % 400], h = (clock * (.5 + c * .5) + b) % 1, g = a * 6.28 + clock * (7 - h * 3), r = .08 + h * h * .5; debris.put(x + Math.cos(g) * r, y + h * 1.05 + Math.sin(g) * r * .35, h * .5 + Math.sin(g) * r * .6, (.012 + c * c * .05) * born, [.12, .38, .27], born * (1 - leave) * fade * .85); }
  debris.end();
  for (let i = 0; i < 200; i++) { const [a, b, c] = SEEDS[i], h = (clock * (.6 + c * .8) + b) % 1, g = a * 6.28 + clock * 8 - h * 4, r = .05 + h * h * .6; S.put(x + Math.cos(g) * r, y + h * 1.1 + Math.sin(g) * r * .35, h * .5 + Math.sin(g) * r * .5, .01 + c * .028, [.5, 1.7, 1.3], born * (1 - leave) * fade * Math.sin(h * Math.PI)); }
}, 1600);
}
