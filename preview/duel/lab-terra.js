// テラ・フォーミング（3D・手作り）。盤面に光のひび → 六角の大地が下からせり上がり、岩山・結晶・木が生える → 中央の光から
// 選んだフィールド魔法が昇って手札へ。色は淡く神々しく（派手な虹色にしない：先輩の好み）
import { THREE , LIGHT } from './lab-3d.js';
import { seg, io, out, inn, lerp, SEEDS, FADE_AT, FADE } from './lab-common.js';
import { begin, debris, stage, tex, makeCard, mist, CW, CH, cardFace, cardBack, table, at3d, rectIn, V } from './lab-momo.js?v=20261204204445';

const GROW = 300, CARD = 2500;
export function build(ctx) {
  begin(ctx);
  const st = stage(ctx), { scene } = st;
  const air = mist(scene, 0x0c1c18, 0x8a8a5a);
  const mat = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: .8, metalness: .05, flatShading: true, transparent: true, ...o });
  const rock = mat(0x8a7458), grass = mat(0x4f8a4a), leaf = mat(0x6ab06a), trunk = mat(0x5a3a22), snow = mat(0xeef4ff);
  const crystal = mat(0x9fe0d8, { metalness: .6, roughness: .12, emissive: 0x2a8a80, emissiveIntensity: .8 });
  const mats = [rock, grass, leaf, trunk, snow, crystal];
  // 六角の大地。中央はあけて、外ほど高い山
  const R = .46, tiles = [];
  for (let row = -4; row <= 4; row++) for (let col = -3; col <= 3; col++) {
    const x = col * R * 1.76 + (row & 1 ? R * .88 : 0), y = row * R * 1.52 - .1, d = Math.hypot(x, y * .75);
    if (Math.abs(x) > 2.8 || d < .8) continue;
    const [a, b, c] = SEEDS[tiles.length], g = new THREE.Group();
    const h = .12 + a * .18;
    const base = new THREE.Mesh(new THREE.CylinderGeometry(R * .96, R * .82, h, 6), rock); base.rotation.x = Math.PI / 2; base.position.z = h / 2;
    const top = new THREE.Mesh(new THREE.CylinderGeometry(R * .94, R * .96, .06, 6), grass); top.rotation.x = Math.PI / 2; top.position.z = h + .02;
    g.add(base, top);
    const deco = (geo, m, px, py, pz) => { const o = new THREE.Mesh(geo, m); o.position.set(px, py, pz); o.rotation.x = Math.PI / 2; g.add(o); return o; };
    if (d > 2.2 && b > .35) { const mh = .5 + c * .5; deco(new THREE.ConeGeometry(.3, mh, 6), rock, 0, 0, h + mh / 2); deco(new THREE.ConeGeometry(.12, mh * .36, 6), snow, 0, 0, h + mh * .86); }
    else if (b > .66) for (let i = 0; i < 3; i++) { const [p, q, r] = SEEDS[tiles.length * 3 + i + 60], px = (p - .5) * .5, py = (q - .5) * .5; deco(new THREE.CylinderGeometry(.025, .035, .12, 5), trunk, px, py, h + .1); deco(new THREE.ConeGeometry(.1 + r * .05, .26, 7), leaf, px, py, h + .28); }
    else if (b < .2) for (let i = 0; i < 3; i++) { const [p, q, r] = SEEDS[tiles.length * 3 + i + 200], o = deco(new THREE.OctahedronGeometry(.07 + r * .05), crystal, (p - .5) * .45, (q - .5) * .45, h + .16); o.scale.y = 2.2; o.rotation.set(Math.PI / 2 + (p - .5), 0, (q - .5)); }
    scene.add(g); tiles.push({ g, x, y, d, a });
  }
  const code = (table && table.fx3dPicked()) || '6759';
  const card = makeCard(tex(cardFace(code)), tex(cardBack())); scene.add(card);
  const ring = [0, 1].map(i => { const m = new THREE.Mesh(new THREE.TorusGeometry(.78 + i * .22, .016, 8, 90), new THREE.MeshBasicMaterial({ color: new THREE.Color(2.2, 1.9, 1.1), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })); scene.add(m); return m; });
  const ps = st.particles(480);

  const pop = debris(scene, { at: 750, shape: 'rock', colors: [0x7a5a38, 0x4a7a3a, 0x9a8a70], size: .17 }); // 威力の飛び出し
  const draw = t => {
    const clock = performance.now() / 1000, end = 1 - io(seg(t, FADE_AT, FADE_AT + FADE));
    air(.5 * io(seg(t, 0, 900)) * end, clock);
    ps.begin();
    let shake = .02 * io(seg(t, GROW, GROW + 400)) * (1 - seg(t, 1700, 2300));
    tiles.forEach(tl => {
      const start = GROW + tl.d * 330 + tl.a * 200, p = seg(t, start, start + 700), e = p < 1 ? out(p) * (1 + .22 * Math.sin(p * Math.PI)) : 1;
      tl.g.visible = p > 0 && end > 0;
      tl.g.position.set(tl.x, tl.y, lerp(-1.4, .02, e) - inn(seg(t, FADE_AT, FADE_AT + FADE)) * 1.2);
      tl.g.scale.set(1, 1, Math.min(1, p * 1.4)); tl.g.rotation.x = -.62;
      const spark = seg(t, start + 100, start + 700);
      if (spark > 0 && spark < 1) for (let n = 0; n < 3; n++) { const [a, b] = SEEDS[(n * 31 + Math.round(tl.d * 50)) % 400]; ps.put(tl.x + (a - .5) * .7, tl.y + (b - .5) * .7, .3 + spark * .6, .07, [2.4, 2.1, 1.2], (1 - spark) * .8); }
    });
    mats.forEach(m => { m.opacity = .94 * end; });
    // 中央の光の柱とオーブ
    const core = io(seg(t, 900, 1900)) * (1 - seg(t, CARD + 900, CARD + 1500));
    if (core > 0) ps.put(0, -.1, .4, 2.2 * core * (1 + .08 * Math.sin(clock * 5)), [2.2, 2, 1.4], .45 * core);
    for (let i = 0; i < 130; i++) { const [a, b, c] = SEEDS[i + 100], f = (clock * (.16 + c * .2) + b) % 1, g = a * 6.28 + f * 2.4, r = .2 + a * 2.4; ps.put(Math.cos(g) * r * (core > 0 ? 1 : .8), -.1 + Math.sin(g) * r * .8, .2 + f * 2.2, .03 + c * .06, i % 3 === 0 ? [1.2, 2.2, 2] : i % 3 === 1 ? [2.4, 2, 1.2] : [2, 1.7, 2.4], io(seg(t, 500, 1400)) * end * Math.sin(f * Math.PI) * .85); }
    ring.forEach((m, i) => { m.position.set(0, -.1, .5 + i * .12); m.rotation.set(Math.sin(clock * (1.1 + i)) * .5, Math.cos(clock * (.8 + i * .6)) * .5, 0); m.scale.setScalar(out(seg(t, 1200 + i * 200, 2100 + i * 200))); m.material.opacity = core; m.visible = core > 0; });
    // 選んだカードが昇り、手札へ
    const up = out(seg(t, CARD, CARD + 900)), go = io(seg(t, CARD + 1700, CARD + 2500));
    const hand = (table && at3d(rectIn('#hand0'))) || { x: 0, y: -4.6 };
    card.opacity(up > 0 ? 1 - seg(go, .85, 1) : 0);
    // 山札の場所から飛び出して、中央で見せてから手札へ
    const deck = (table && at3d(rectIn('[data-pile="0:deck"]'))) || { x: 2.1, y: -2.3, w: CW };
    card.position.set(lerp(lerp(deck.x, 0, up), hand.x, go), lerp(lerp(deck.y, -.1, up), hand.y, go), lerp(.1, 1.8, up) - go * .9 + Math.sin(go * Math.PI) * .5);
    card.rotation.set((1 - up) * 1.2, (1 - up) * Math.PI * 2 + Math.sin(clock * 1.4) * .12, 0);
    card.scale.setScalar(lerp(deck.w / CW, 1.5, up) - go * .6);
    ps.end();
    pop(t, 0, 0);
    st.render(shake);
  };
  return { ratio: LIGHT ? 1 : 1.75, layout: st.layout, draw, end: FADE_AT + FADE };
}
