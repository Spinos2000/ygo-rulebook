// 羽根帚の 3D 部品：傾く卓の土台（lab-table45.js）に乗せる形。中身は lab-harpie.js（見本 lab-45 と同じ作り）
import { build as harpie } from './lab-harpie.js?v=20261206011954';
import { at3d, tex, cardBack } from './lab-momo.js?v=20261205230933';
import { activation, LEAD } from './lab-activate.js?v=20261206011942';
import { puff3d } from './lab-harpie-solid.js?v=20261205224830';
import { reading, soundFor, CODE } from './lab-harpie-real.js?v=20261205225046';
import { THREE } from './lab-3d.js';
import { SEEDS } from './lab-common.js';

export const warmAt = [300, 1200, 2000, 3550, 4300, 5850, 6650, 7150, 7600, 8450, 8700, 10250];

export function build(ctx) {
  // 傾く卓の土台が「発動モーションの間は傾けない」に対応している時だけ（table.leadOK）、先に札を置いて見せる
  const lead = ctx.table?.leadOK ? LEAD : 0;
  const { host, scene, table } = ctx, real = host?.__duel?.state ? reading(host) : null;
  let cast = null;
  const fx = harpie({
    ...ctx, stand: true, wide: true, chain: true,
    // 発動した札の道すじは、盤の部品と同じ測り方（傾きを外した状態で build が呼ばれる）
    get cast() {
      if (!real?.slot || !real.gy || !real.hand) return null;
      if (!cast) {
        const s = at3d(real.slot.getBoundingClientRect()), g = at3d(real.gy.getBoundingClientRect()), h = at3d(real.hand.getBoundingClientRect());
        cast = { face: host.fx3dCard(CODE), placed: lead > 0, from: { x: h.x, y: h.y, w: s.w }, to: { x: s.x, y: s.y, w: s.w * .86 }, gy: { x: g.x, y: g.y, w: s.w * .7 } };
      }
      return cast;
    },
  });
  // 盤の外まで：高さのちがうもやと光の粒
  const sky = new THREE.Group(), puffs = [], gem = new THREE.IcosahedronGeometry(.45, 2);
  for (let i = 0; i < 54; i++) {
    const [a, b, c, d] = SEEDS[(i * 3 + 7) % 400], glow = i % 3 === 0;
    const m = glow ? new THREE.Mesh(gem, new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })) : puff3d(i);
    m.traverse(o => o.layers.set(1)); sky.add(m); puffs.push({ m, a: a * 6.283, rad: 3.4 + b * 3.2, z: .3 + c * 2.6, glow, size: glow ? .08 + d * .14 : 1.4 + d * 2.4 });
  }
  scene.add(sky);
  const weather = t => {
    const dim = Math.min(1, Math.max(0, t) / 500) * Math.max(0, Math.min(1, (fx.end - t) / 900)), k = Math.max(0, Math.min(1, (t - 3900) / 1500));
    for (const p of puffs) {
      const a = p.a + t / 1000 * (.06 + k * .35) * (p.glow ? 1.6 : 1), s = p.size * (p.glow ? .6 : .8);
      p.m.position.set(Math.cos(a) * p.rad, Math.sin(a) * p.rad * 1.35, p.z + Math.sin(t / 900 + p.a * 3) * .15);
      p.m.scale.set(s, s * (p.glow ? 1.4 : .62), s * .8); p.m.rotation.z = p.glow ? a * 3 : 0;
      p.m.material.color.setRGB(...(p.glow ? (k < .5 ? [.7, 1.5, 1.5] : [1.6, .6, .9]) : [.55 - k * .3, .75 - k * .7, .8 - k * .65]));
      p.m.material.opacity = dim * (p.glow ? .8 : .36);
    }
  };
  // 演出が持ち出す本物の札は、その間だけ隠す
  const hidden = () => real ? [...real.targets.map(x => x.el), ...(real.own ? [real.own] : [])] : [];
  const mine = lead ? scene.children.filter(o => !o.isLight) : [];
  let act = null, kept = null;
  if (lead && fx && real?.slot && real.gy && real.hand) {
    const s = at3d(real.slot.getBoundingClientRect()), h = at3d(real.hand.getBoundingClientRect());
    act = activation(scene, { from: { x: h.x, y: h.y, w: s.w }, to: { x: s.x, y: s.y, w: s.w * .86 }, face: tex(host.fx3dCard(CODE)), back: tex(cardBack()), set: !!real.own?.classList.contains('back') });
  }
  let sound = null, clockOf = null, sounded = false;
  return {
    end: fx.end + lead, lead, breaks: fx.breaks, low: [...fx.low, sky],
    layout: fx.layout,
    draw(at_) {
      act?.draw(at_);
      if (at_ < lead) { // 発動モーション中は演出の絵を出さない
        if (!kept) { kept = mine.map(o => o.visible); mine.forEach(o => { o.visible = false; }); }
        for (const e of hidden()) e.style.visibility = 'hidden';
        return;
      }
      if (kept) { mine.forEach((o, i) => { o.visible = kept[i]; }); kept = null; }
      const t = at_ - lead;
      if (lead && clockOf && !sounded) { sounded = true; sound.play(() => clockOf() - lead); }
      weather(t); fx.draw(Math.max(0, Math.min(fx.end, t)));
      for (const e of hidden()) e.style.visibility = 'hidden';
      // 禍々しい間は盤と札も暗くし、壊したあとは明るく戻る
      const dark = Math.max(0, Math.min(1, (t - 3900) / 900)) * (1 - Math.max(0, Math.min(1, (t - 7750) / 600))), shine = Math.max(0, 1 - Math.abs(t - 8300) / 700);
      if (table?.board) table.board.style.filter = dark || shine ? `brightness(${1 - .52 * dark + .28 * shine})` : '';
    },
    start(clock) { sound = soundFor((fx.breaks || []).map(ms => ms / 1000)); clockOf = clock; sounded = false; if (!lead) sound.play(clock); },
    stop() { sound?.stop(); if (table?.board) table.board.style.filter = ''; for (const e of hidden()) e.style.visibility = ''; },
  };
}
