// おろかな埋葬（3D）。合格を待つ2Dの流れのまま：夜と霧、深い穴 → 札を雑に投げこむ → 飾りのない石の十字架がまっすぐ落ちて刺さる → 黒い玉に分かれて消える
import { softMotes } from './lab-soft.js';
import { THREE, V, stage, seg, io, out, inn, lerp, SEEDS, NOISE } from './lab-colo.js';
export function build(ctx) {
const { host } = ctx;
const S = stage(ctx, { base: [.001, .0015, .006], alt: [.022, .03, .055], strength: .55 });
const THROW = 600, CROSS = 1750, BREAK = 2800; S.shadow = false; S.end = 3500; S.fade = 1000;
const DEPTH = 1.8, hu = { alpha: { value: 0 }, time: { value: 0 } };
const prof = Array.from({ length: 30 }, (_, i) => { const f = i / 29; return new THREE.Vector2(Math.max(.002, (1 - f) ** 1.3), f * DEPTH); });
const hole = S.add(new THREE.LatheGeometry(prof, 56), new THREE.ShaderMaterial({ uniforms: hu, transparent: true, depthTest: false, depthWrite: false, side: THREE.BackSide,
  vertexShader: 'varying vec3 q; void main(){ q = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }',
  fragmentShader: `varying vec3 q; uniform float alpha, time; ${NOISE} void main(){ float d = clamp(q.y / ${DEPTH.toFixed(2)}, 0., 1.), a = atan(q.z, q.x + 1e-5);
    float n = noise(vec2(a * 6. - time * .8 + d * 9., d * 18. - time)), s = pow(.5 + .5 * sin(a * 5. + d * 14. - time * 3.), 5.);
    vec3 c = (vec3(.028,.012,.06) * (.5 + n) + vec3(.09,.05,.2) * s * .6) * pow(max(0., 1. - d * 1.4), 1.8) + vec3(.35,.22,.7) * pow(max(0., 1. - d * 16.), 2.) * smoothstep(.3, .85, n) * 1.2;
    gl_FragColor = vec4(c, alpha); }` }));
hole.rotation.x = -Math.PI / 2; hole.renderOrder = -2;
const grain = (() => { const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d'); x.fillStyle = '#8d9096'; x.fillRect(0, 0, 128, 128); for (let i = 0; i < 1200; i++) { const v = 90 + Math.random() * 90; x.fillStyle = `rgba(${v},${v},${v + 8},.5)`; x.fillRect(Math.random() * 128, Math.random() * 128, 1 + Math.random() * 4, 1 + Math.random() * 4); } return S.tex(c); })();
const stone = new THREE.MeshStandardMaterial({ map: grain, bumpMap: grain, bumpScale: 4, color: 0xb8bcc6, roughness: .88, metalness: .05, transparent: true });
const cross = new THREE.Group(); S.scene.add(cross);
const bar = (w, h) => new THREE.BoxGeometry(w, h, .09);
S.add(bar(.12, .86), stone, cross, 0, .38, 0); S.add(bar(.46, .12), stone, cross, 0, .55, 0);
const card = S.card(host?.fx3dPicked?.(), '#a8456b'); S.scene.add(card); card.renderOrder = 2;
const orbs = softMotes(S.scene, 46 * 6, { order: 3, additive: false });
let T = { p: V(0, 0, 0) };
let D = null;
return S.start(() => { const b = host?.fx3dBoard?.(); if (b?.board) T = S.rect(b.board, T); D = S.rect(b?.deck0, null); }, (t, fade, clock) => {
  const open = io(seg(t, 100, 700)), R = .62;
  hu.time.value = clock; hu.alpha.value = open * (1 - seg(t, BREAK, S.end)); hole.position.copy(T.p); hole.scale.set(R * lerp(.15, 1, open), 1, R * lerp(.15, 1, open)); hole.visible = hu.alpha.value > 0;
  const th = seg(t, THROW, THROW + 560), fall = inn(seg(t, THROW + 560, THROW + 1250)), e = out(th);
  card.visible = th > 0 && fall < 1;
  const sx = D ? D.p.x : T.p.x + .8, sy = D ? D.p.y : T.p.y - 1.3;
  card.position.set(lerp(sx, T.p.x + .05, e), lerp(sy, T.p.y + .06, e) + Math.sin(th * Math.PI) * .25, lerp(.9, .35, e) - fall * 1.9);
  card.rotation.set(Math.sin(th * 5) * .5 + fall * 1.4, th * 3.5 + fall * 2, lerp(2.6, -.3, e) + fall * 2.2);
  card.scale.set(.34, .5, 1).multiplyScalar(lerp(1.35, 1, e) * (1 - fall * .6)); const dk = 1 - .94 * fall; card.material.color.setRGB(dk, dk, dk); card.material.opacity = 1 - seg(fall, .7, 1);
  const drop = inn(seg(t, CROSS, CROSS + 260)), hit = t >= CROSS + 260 ? 1 - seg(t, CROSS + 260, CROSS + 700) : 0, brk = seg(t, BREAK, BREAK + 900);
  S.camera.position.set(Math.sin(t / 16) * hit * .06, Math.cos(t / 12) * hit * .045, S.dist);
  cross.visible = t > CROSS && brk < .6;
  cross.position.set(T.p.x, T.p.y - .3 + (1 - drop) * 2.6, .1); cross.rotation.set(-.3, .28, Math.sin(t / 24) * hit * .08);
  stone.opacity = (1 - seg(brk, .1, .6)) * fade; 
  orbs.begin();
  if (brk > 0 && brk < 1) for (let k = 0; k < 276; k++) {
    const i = k % 46, [a, b, c, d] = SEEDS[i + 30], [p, q, s] = SEEDS[(k + 100) % 400], y = .95 - i / 46 * 1.15, born = seg(brk, i / 46 * .5, i / 46 * .5 + .15), up = out(Math.max(0, Math.min(1, (brk - i / 46 * .5) * 1.8)));
    orbs.put(T.p.x + (a - .5) * .45 + Math.sin(clock * 2 + d * 9) * .05 * up + (p - .5) * .12 * (1 + up), T.p.y - .3 + y + up * (.2 + b * .5) + (q - .5) * .12, .15 + (c - .5) * .3 + (s - .5) * .12, (.015 + s * s * .08) * (1 - brk * .4), [.045, .025, .085], born * (1 - seg(brk, .5, 1)) * fade * .8);
  }
  orbs.end();
  for (let i = 0; i < 70; i++) { const [a, b, c] = SEEDS[i + 150], f = (clock * (.04 + c * .06) + a) % 1; S.put((f - .5) * (S.vw + .6), T.p.y + (b - .5) * 1.9, -.2 + c * .5, .22 + c * .3, [.07, .09, .14], open * fade * Math.sin(f * Math.PI)); }
  if (hit > 0) for (let i = 0; i < 70; i++) { const [a, b, c] = SEEDS[i], g = a * 6.28, r = out(1 - hit) * (.15 + b * .8); S.put(T.p.x + Math.cos(g) * r, T.p.y - .25 + Math.sin(g) * r * .4, .2, .03 + c * .08, [.35, .37, .45], hit); }
  if (brk > 0 && brk < 1) for (let i = 220; i < 270; i++) { const [a, b, c] = SEEDS[i], f = out(brk); S.put(T.p.x + (a - .5) * .6, T.p.y - .2 + b * .9 + f * c * .7, .3, .015 + c * .035, [.7, .4, 1.6], 1 - brk); }
}, 2200);
}
