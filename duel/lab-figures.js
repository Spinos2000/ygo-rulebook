// 種族の駒の形（lab-monster.js と同じ形を、卓に何体も並べる用に分割数を減らして写したもの）
import { THREE } from './lab-3d.js';

// 属性の色：[駒の石, 飾り, 光, 背景の明るい方, 背景の暗い方]
export const COLORS = {
  光: [0xfff3cc, 0xe8b83c, 0xfff2a0, '#d8b45a', '#3a2a0c'], 闇: [0x6a3aa8, 0xb9a0e8, 0xd070ff, '#6a3494', '#0e0618'], 炎: [0xd0402a, 0xffa33c, 0xffb040, '#b8421c', '#220604'],
  水: [0x2f78c8, 0xbfe8ff, 0x70e0ff, '#2c70b0', '#04101f'], 風: [0x3a9c64, 0xd2f2b8, 0x9cffb8, '#3c9468', '#04180e'], 地: [0x9a6c3c, 0xe0c088, 0xffcf80, '#8c6434', '#180e06'],
  神: [0xe0a828, 0xb02a28, 0xffe070, '#c08a1c', '#240804'],
};
const SAMPLE = ['ドラゴン族', '魔法使い族', '戦士族', '悪魔族', '獣族', '機械族', '天使族', '恐竜族'];
const V = (x, y, z = 0) => new THREE.Vector3(x, y, z);

/* ---------- 部品 ---------- */
export function parts(group, mats) {
  const add = (geo, m = 'body', [x, y, z] = [0, 0, 0], rot, scale) => {
    const o = new THREE.Mesh(geo, mats[m]); o.position.set(x, y, z); if (rot) o.rotation.set(...rot); if (scale) o.scale.set(...scale);
    o.castShadow = o.receiveShadow = true; group.add(o); return o;
  };
  const lathe = (pts, m, pos, rot, scale) => add(new THREE.LatheGeometry(new THREE.SplineCurve(pts.map(([r, y]) => new THREE.Vector2(r, y))).getPoints(24), 24), m, pos, rot, scale);
  const ball = (r, m, pos, scale, rot) => add(new THREE.SphereGeometry(r, 16, 10), m, pos, rot, scale);
  const cone = (r, h, m, pos, rot, scale) => add(new THREE.ConeGeometry(r, h, 12), m, pos, rot, scale);
  const rod = (r1, r2, h, m, pos, rot) => add(new THREE.CylinderGeometry(r1, r2, h, 14), m, pos, rot);
  const ring = (r, t, m, pos, rot) => add(new THREE.TorusGeometry(r, t, 6, 24), m, pos, rot);
  /** 太さの変わる管（首・尾・角） */
  const horn = (pts, r0, r1, m = 'body') => {
    const curve = new THREE.CatmullRomCurve3(pts.map(p => V(...p))), N = 18, S = 8, f = curve.computeFrenetFrames(N, false), pos = [], idx = [];
    for (let i = 0; i <= N; i++) {
      const t = i / N, c = curve.getPointAt(t), r = r0 + (r1 - r0) * t;
      for (let k = 0; k <= S; k++) { const a = k / S * Math.PI * 2, p = c.clone().addScaledVector(f.normals[i], Math.cos(a) * r).addScaledVector(f.binormals[i], Math.sin(a) * r); pos.push(p.x, p.y, p.z); }
    }
    for (let i = 0; i < N; i++) for (let k = 0; k < S; k++) { const a = i * (S + 1) + k, b = a + S + 1; idx.push(a, b, a + 1, b, b + 1, a + 1); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
    ball(r0, m, pts[0]); ball(Math.max(r1, .012), m, pts.at(-1));
    return add(g, m);
  };
  /** 平らな形に厚みと丸い面取り（翼・盾） */
  const plate = (draw, depth, m, pos, rot, scale) => { const s = new THREE.Shape(); draw(s); return add(new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: true, bevelThickness: depth * .6, bevelSize: .025, bevelSegments: 1, curveSegments: 8 }), m, pos, rot, scale); };
  return { add, lathe, ball, cone, rod, ring, horn, plate };
}
const batWing = s => { s.moveTo(0, 0); s.quadraticCurveTo(.25, .8, 1.15, .98); s.quadraticCurveTo(.92, .72, 1.02, .38); s.quadraticCurveTo(.74, .48, .66, .12); s.quadraticCurveTo(.42, .3, .34, -.08); s.quadraticCurveTo(.18, .08, 0, -.22); };

export const FIGURES = {
  ドラゴン族(p) {
    p.ball(.36, 'body', [0, .78, 0], [1, 1.2, 1]);
    p.horn([[0, .95, .05], [0, 1.35, .28], [0, 1.7, .12], [0, 1.95, .24]], .23, .13);
    p.ball(.18, 'body', [0, 2.02, .28], [1, .9, 1.1]);
    p.horn([[0, 2.04, .36], [0, 2.02, .58], [0, 1.96, .82]], .13, .05);
    p.horn([[0, 1.9, .32], [0, 1.8, .52], [0, 1.79, .72]], .09, .03);
    for (let i = 0; i < 4; i++) for (const s of [-1, 1]) p.cone(.016, .07, 'skin', [s * (.075 - i * .01), 1.9 - i * .006, .53 + i * .075], [Math.PI, 0, 0]);
    for (const s of [-1, 1]) {
      p.horn([[s * .1, 2.12, .24], [s * .2, 2.34, .02], [s * .22, 2.44, -.3]], .065, .006, 'trim');
      p.horn([[s * .15, 2.02, .22], [s * .3, 2.06, .02], [s * .36, 2.14, -.14]], .04, .004, 'trim');
      p.horn([[s * .06, 2.13, .38], [s * .13, 2.16, .3], [s * .17, 2.14, .2]], .035, .02);
      p.ball(.034, 'glow', [s * .115, 2.08, .42], [1, .7, 1.3]);
      p.plate(batWing, .025, 'trim', [s * .2, 1.05, -.12], [0, s > 0 ? -.28 : Math.PI + .28, .12], [1.02, 1.02, 1]);
      p.horn([[s * .24, .75, .1], [s * .34, .5, .26], [s * .3, .34, .38]], .13, .07);
    }
    p.horn([[0, .6, -.25], [-.45, .38, -.28], [-.55, .34, .22], [-.15, .36, .5], [.28, .4, .44]], .17, .012);
    for (let i = 0; i < 5; i++) p.cone(.045, .15, 'trim', [0, 1.1 + i * .19, -.14 + Math.sin(i * 1.3) * .14], [-.7, 0, 0]);
  },
  魔法使い族(p) {
    p.lathe([[.55, .3], [.46, .5], [.3, .95], [.2, 1.35], [.27, 1.5], [.12, 1.68], [0, 1.7]], 'body');
    p.ring(.27, .035, 'trim', [0, 1.12, 0], [Math.PI / 2, 0, 0]);
    p.ball(.19, 'skin', [0, 1.86, 0]);
    for (const s of [-1, 1]) p.ball(.028, 'glow', [s * .07, 1.87, .175]);
    p.lathe([[.5, 1.98], [.44, 2.01], [.24, 2.04], [.2, 2.2], [.1, 2.48], [0, 2.52]], 'body');
    p.horn([[0, 2.44, 0], [.04, 2.66, -.03], [.2, 2.74, -.07], [.34, 2.64, -.08]], .085, .012);
    p.ring(.215, .028, 'trim', [0, 2.08, 0], [Math.PI / 2, 0, 0]);
    p.horn([[.2, 1.5, 0], [.42, 1.34, .1], [.55, 1.38, .22]], .13, .075);
    p.rod(.032, .038, 1.85, 'trim', [.58, 1.22, .23]);
    p.ring(.15, .028, 'trim', [.58, 2.27, .23]); p.ball(.085, 'glow', [.58, 2.27, .23]);
  },
  戦士族(p) {
    p.lathe([[.38, .3], [.3, .55], [.2, .95], [.36, 1.4], [.34, 1.55], [.12, 1.68], [0, 1.7]], 'body');
    p.ring(.22, .045, 'trim', [0, .98, 0], [Math.PI / 2, 0, 0]);
    p.ball(.24, 'body', [0, 1.92, 0], [1, 1.08, 1]);
    p.add(new THREE.BoxGeometry(.3, .045, .1), 'glow', [0, 1.92, .2]);
    p.horn([[0, 2.12, .18], [0, 2.38, 0], [0, 2.24, -.28], [0, 1.98, -.4]], .07, .012, 'trim');
    for (const s of [-1, 1]) p.ball(.19, 'trim', [s * .4, 1.5, 0], [1, .8, 1]);
    p.plate(s => { s.moveTo(-.28, .38); s.quadraticCurveTo(0, .5, .28, .38); s.quadraticCurveTo(.27, -.12, 0, -.48); s.quadraticCurveTo(-.27, -.12, -.28, .38); }, .06, 'trim', [-.46, 1.08, .3], [0, -.32, .06]);
    p.ball(.09, 'glow', [-.48, 1.13, .39], [1, 1, .45]);
    p.plate(s => { s.moveTo(-.075, 0); s.lineTo(-.075, 1.15); s.lineTo(0, 1.36); s.lineTo(.075, 1.15); s.lineTo(.075, 0); }, .02, 'metal', [.56, 1.2, .24], [0, 0, -.14]);
    p.add(new THREE.BoxGeometry(.38, .07, .1), 'trim', [.56, 1.19, .25], [0, 0, -.14]);
    p.rod(.04, .04, .3, 'body', [.535, 1.03, .25], [0, 0, -.14]);
  },
  悪魔族(p) {
    p.lathe([[.36, .3], [.18, .7], [.2, 1.1], [.38, 1.45], [.2, 1.66], [0, 1.68]], 'body');
    p.ball(.23, 'body', [0, 1.85, .05], [1, .95, 1]);
    p.cone(.07, .18, 'body', [0, 1.65, .2], [Math.PI, 0, 0]);
    for (const s of [-1, 1]) {
      p.horn([[s * .14, 1.98, .06], [s * .42, 2.08, .04], [s * .5, 2.34, .08], [s * .38, 2.56, .16]], .09, .006, 'trim');
      p.ball(.04, 'glow', [s * .085, 1.88, .27], [1.5, .6, 1]);
      p.plate(batWing, .025, 'body', [s * .22, 1.32, -.2], [0, s > 0 ? -.25 : Math.PI + .25, -.05], [.86, .86, 1]);
      p.horn([[s * .34, 1.45, 0], [s * .56, 1.15, .14], [s * .5, .92, .34]], .11, .05);
    }
    p.horn([[0, .75, -.2], [.5, .5, -.2], [.62, .75, .15], [.5, 1.02, .3]], .06, .015);
    p.cone(.09, .2, 'trim', [.46, 1.12, .33], [0, 0, .45]);
    p.ball(.1, 'glow', [0, 1.32, .33], [1, 1.2, .5]);
  },
  獣族(p) {
    p.ball(.4, 'body', [0, .68, -.22], [1, 1, 1.1]);
    p.horn([[0, .7, -.18], [0, 1.1, .02], [0, 1.42, .14]], .36, .23);
    for (const s of [-1, 1]) {
      p.horn([[s * .22, 1.05, .2], [s * .24, .65, .34], [s * .24, .36, .38]], .12, .085);
      p.ball(.11, 'body', [s * .24, .36, .46], [1, .7, 1.35]);
      p.ball(.2, 'body', [s * .34, .52, -.14], [.8, 1.1, 1.3]);
      p.cone(.1, .24, 'trim', [s * .24, 2.02, .14], [0, 0, -s * .35]);
      p.ball(.038, 'glow', [s * .11, 1.76, .52]);
    }
    for (let ring = 0; ring < 2; ring++) for (let i = 0; i < 16; i++) { const a = (i + ring * .5) / 16 * Math.PI * 2, R = .31 + ring * .05; p.cone(.1, .34 - ring * .05, 'trim', [Math.cos(a) * R, 1.66 + Math.sin(a) * R, .17 - ring * .14], [-.25 - ring * .2, 0, a - Math.PI / 2]); }
    p.ball(.27, 'body', [0, 1.68, .27]);
    p.ball(.14, 'body', [0, 1.6, .5], [1.15, .82, 1]);
    p.ball(.05, 'trim', [0, 1.65, .64], [1.3, .9, .8]);
    p.horn([[0, .55, -.6], [-.55, .4, -.5], [-.7, .75, -.15], [-.55, 1.05, -.05]], .07, .045);
    p.ball(.13, 'trim', [-.52, 1.12, -.04], [1, 1.35, 1]);
  },
  機械族(p) {
    p.rod(.34, .44, .3, 'body', [0, .46, 0]); p.rod(.18, .18, .34, 'metal', [0, .76, 0]);
    for (const y of [.68, .78, .88]) p.ring(.2, .03, 'trim', [0, y, 0], [Math.PI / 2, 0, 0]);
    p.rod(.42, .26, .66, 'body', [0, 1.22, 0]);
    p.ring(.18, .05, 'trim', [0, 1.3, .34]); p.ball(.12, 'glow', [0, 1.3, .33], [1, 1, .6]);
    p.rod(.12, .12, .16, 'metal', [0, 1.62, 0]);
    p.rod(.24, .27, .36, 'body', [0, 1.86, 0]); p.ball(.24, 'body', [0, 2.04, 0], [1, .5, 1]);
    p.ring(.26, .045, 'glow', [0, 1.88, 0], [Math.PI / 2, 0, 0]);
    p.rod(.016, .016, .34, 'metal', [0, 2.3, 0]); p.ball(.055, 'glow', [0, 2.48, 0]);
    const gear = s => { const n = 12; for (let i = 0; i <= n * 4; i++) { const a = i / (n * 4) * Math.PI * 2, r = i % 4 < 2 ? .62 : .5; s[i ? 'lineTo' : 'moveTo'](Math.cos(a) * r, Math.sin(a) * r); } const h = new THREE.Path(); h.absarc(0, 0, .3, 0, Math.PI * 2, true); s.holes.push(h); };
    p.plate(gear, .06, 'trim', [0, 1.5, -.38]);
    for (const s of [-1, 1]) { p.ball(.18, 'trim', [s * .52, 1.42, 0]); p.rod(.07, .07, .46, 'metal', [s * .6, 1.14, 0], [0, 0, s * .22]); p.rod(.14, .12, .34, 'body', [s * .68, .82, 0], [0, 0, s * .12]); }
  },
  天使族(p) {
    p.lathe([[.4, .3], [.3, .55], [.17, 1.0], [.13, 1.3], [.22, 1.5], [.09, 1.68], [0, 1.7]], 'body');
    p.ring(.15, .025, 'trim', [0, 1.28, 0], [Math.PI / 2, 0, 0]);
    p.ball(.18, 'skin', [0, 1.86, 0]);
    p.ring(.24, .028, 'glow', [0, 2.22, -.02], [Math.PI / 2 - .28, 0, 0]);
    for (const s of [-1, 1]) {
      for (let i = 0; i < 8; i++) { const a = 1.05 - i * .27, len = .78 - i * .045; p.ball(.5, i % 2 ? 'skin' : 'trim', [s * (.12 + Math.cos(a) * len * .62), 1.42 + Math.sin(a) * len * .72, -.2 - i * .012], [len, .17, .06], [0, 0, s > 0 ? a : Math.PI - a]); }
      p.horn([[s * .2, 1.5, 0], [s * .26, 1.24, .2], [s * .05, 1.3, .3]], .07, .045);
    }
    p.ball(.08, 'glow', [0, 1.32, .32]);
  },
  恐竜族(p) {
    p.ball(.4, 'body', [0, 1.12, -.05], [.92, 1.0, 1.28], [-.5, 0, 0]);
    p.horn([[0, 1.3, .22], [0, 1.65, .38], [0, 1.84, .52]], .27, .2);
    p.ball(.27, 'body', [0, 1.94, .58], [1, .86, 1.1]);
    p.ball(.22, 'body', [0, 1.9, .88], [.82, .62, 1.35]);
    p.ball(.19, 'body', [0, 1.7, .78], [.8, .34, 1.35], [.28, 0, 0]);
    for (let i = 0; i < 5; i++) for (const s of [-1, 1]) p.cone(.026, .09, 'skin', [s * .12, 1.79, .75 + i * .075], [Math.PI, 0, 0]);
    for (const s of [-1, 1]) {
      p.ball(.045, 'glow', [s * .2, 2.04, .72]);
      p.horn([[s * .28, 1.05, -.05], [s * .38, .72, .18], [s * .34, .38, .05]], .19, .1);
      p.ball(.13, 'body', [s * .34, .35, .17], [1, .6, 1.5]);
      p.horn([[s * .26, 1.38, .24], [s * .34, 1.18, .46], [s * .28, 1.2, .6]], .075, .03);
    }
    p.horn([[0, .98, -.4], [0, .72, -.85], [.4, .55, -.95], [.78, .78, -.6]], .27, .012);
    for (let i = 0; i < 6; i++) p.cone(.06, .18, 'trim', [0, 1.9 - i * .15, .34 - i * .17], [-.75, 0, 0]);
  },
};

