// リビングデッドの呼び声（3D）：暗い緑の霧の中、墓石が立ち、骨の手が伸びる → 魂の火が渦を巻いて、墓地の札が起き上がる
import { THREE, V, stage, seg, io, out, lerp, SEEDS } from './lab-colo.js';
export function build(ctx) {
const { host } = ctx;
const S = stage(ctx, { base: [.001, .01, .005], alt: [.015, .07, .032], strength: .55 });
const HAND = 450, RISE = 1450; S.end = 3200; S.fade = 1400;
const stone = new THREE.MeshStandardMaterial({ color: 0x55605a, roughness: .9, metalness: .1, flatShading: true, transparent: true });
const bone = new THREE.MeshStandardMaterial({ color: 0xcfc6a4, roughness: .6, transparent: true, emissive: 0x12220e });
const slabShape = new THREE.Shape(); slabShape.moveTo(-.17, 0); slabShape.lineTo(-.17, .32); slabShape.absarc(0, .32, .17, Math.PI, 0, true); slabShape.lineTo(.17, 0);
const slabGeo = new THREE.ExtrudeGeometry(slabShape, { depth: .07, bevelThickness: .018, bevelSize: .018, bevelSegments: 2 });
const tombs = [[-.62, .1, -.16], [.62, .06, .13], [0, .34, .02]].map(([x, y, r]) => { const g = new THREE.Group(); S.scene.add(g); S.add(slabGeo, stone, g); S.add(new THREE.BoxGeometry(.045, .2, .02), bone, g, 0, .3, .09); S.add(new THREE.BoxGeometry(.13, .045, .02), bone, g, 0, .33, .09); return { g, x, y, r }; });
// 骨の手：腕の2本の骨・手のひら・5本の指（3つの節）
function boneHand() {
  const g = new THREE.Group(), joint = (len, rad, parentObj) => { const j = new THREE.Group(); parentObj.add(j); S.add(new THREE.CylinderGeometry(rad * .75, rad, len, 8), bone, j, 0, len / 2, 0); S.add(new THREE.SphereGeometry(rad * 1.15, 8, 8), bone, j); return j; };
  for (const dx of [-.018, .018]) S.add(new THREE.CylinderGeometry(.013, .017, .3, 8), bone, g, dx, -.15, 0);
  S.add(new THREE.BoxGeometry(.085, .07, .028), bone, g, 0, .03, 0);
  const joints = [[-.052, .03, .85], [-.03, .065, .28], [-.002, .075, .02], [.027, .068, -.22], [.05, .05, -.5]].map(([x, y, a], i) => {
    const len = i ? .062 : .05, j1 = joint(len, .01, g); j1.position.set(x, y, 0); j1.rotation.z = a; const j2 = joint(len * .8, .008, j1); j2.position.y = len; const j3 = joint(len * .6, .0065, j2); j3.position.y = len * .8; return [j1, j2, j3];
  });
  S.scene.add(g); return { g, joints };
}
const hands = [boneHand(), boneHand(), boneHand(), boneHand()];
const flame = new THREE.MeshBasicMaterial({ color: 0x66ffa0, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }); flame.color.multiplyScalar(1.8);
const souls = Array.from({ length: 3 }, () => S.add(new THREE.SphereGeometry(.035, 16, 12), flame));
const ring = S.add(new THREE.TorusGeometry(.5, .01, 8, 70), flame.clone());
const target = host?.fx3dNewMonster?.(0);
const card = S.card(target?.code); S.scene.add(card);
let T = { p: V(0, -.35, 0), w: .46, h: .67 };
let G = null;
return S.start(() => { T = S.rect(target?.rect, T); G = S.rect(host?.fx3dBoard?.().gy0, null); }, (t, fade, clock) => {
  const born = out(seg(t, 100, 800));
  stone.opacity = fade; bone.opacity = fade;
  tombs.forEach(({ g, x, y, r }, i) => { const p = out(seg(t, 200 + i * 130, 900 + i * 130)); g.visible = p > 0; g.position.set(T.p.x + x, T.p.y + y - (1 - p) * .3, -.12); g.scale.set(1, Math.max(.01, p), 1); g.rotation.set(-.15, 0, r + Math.sin(t / 25) * .02 * (1 - p)); });
  hands.forEach(({ g, joints }, i) => {
    const side = i % 2 ? 1 : -1, p = out(seg(t, HAND + i * 130, HAND + 600 + i * 130)), grab = .35 + .5 * (.5 + .5 * Math.sin(clock * 5 + i * 1.7)), down = io(seg(t, RISE + 800, RISE + 1500));
    g.visible = p > 0 && down < 1; g.position.set(T.p.x + side * (T.w * .72 + (i > 1 ? .1 : 0)), T.p.y - .42 + (i > 1 ? .55 : 0) + p * .26 - down * .35, .2);
    g.rotation.set(.35, 0, side * (.32 + Math.sin(clock * 3 + i) * .08)); g.scale.setScalar(Math.max(.01, 1.35 * p * (1 - down)));
    joints.forEach(([, b, c]) => { b.rotation.x = grab * .9; c.rotation.x = grab; });
  });
  const rise = out(seg(t, RISE, RISE + 900));
  card.visible = rise > 0;
  const gx = G ? G.p.x : T.p.x, gy = G ? G.p.y : T.p.y;
  card.position.set(lerp(gx, T.p.x, rise), lerp(gy, T.p.y, rise) + Math.sin(rise * Math.PI) * .3, rise * .15);
  card.rotation.set((1 - rise) * -1.5, (1 - rise) * Math.PI * 2, (1 - rise) * .5);
  card.scale.set(T.w, T.h, 1).multiplyScalar(lerp(.85, 1.15, rise) - .15 * io(seg(t, RISE + 900, S.end)));
  card.material.color.setRGB(lerp(.25, 1, rise), lerp(1.2, 1, rise), lerp(.4, 1, rise)); card.material.opacity = Math.min(1, rise * 2) * fade;
  souls.forEach((m, i) => { const a = clock * 2.6 + i * 2.09, r = .55 - .25 * rise; m.position.set(T.p.x + Math.cos(a) * r, T.p.y + Math.sin(a * 1.3) * .22 + rise * .1, .25 + Math.sin(a) * .35); m.scale.setScalar(Math.max(.001, born * fade * (1 + Math.sin(clock * 13 + i) * .15))); for (let k = 1; k < 18; k++) { const b = a - k * .1; S.put(T.p.x + Math.cos(b) * r, T.p.y + Math.sin(b * 1.3) * .22 + rise * .1 + k * .006, .25 + Math.sin(b) * .35, .075 * (1 - k / 18), [.4, 2, .8], born * fade * (1 - k / 18)); } });
  ring.position.set(T.p.x, T.p.y - .1, .05); ring.rotation.set(1.15, 0, clock); ring.scale.setScalar(.4 + out(seg(t, RISE - 200, RISE + 700)) * .9); ring.material.opacity = seg(t, RISE - 200, RISE) * (1 - seg(t, RISE + 500, RISE + 1100));
  for (let i = 0; i < 150; i++) { const [a, b, c] = SEEDS[i + 60], f = (clock * (.12 + c * .2) + b) % 1, mist = i < 60; S.put(T.p.x + (a - .5) * 2.1 + Math.sin(clock + a * 9) * .08, T.p.y - .6 + f * 1.5, (c - .5) * .7, mist ? .1 + c * .18 : .012 + c * .022, mist ? [.03, .13, .06] : [.35, 1.7, .6], born * fade * Math.sin(f * Math.PI)); }
}, 1900);
}
