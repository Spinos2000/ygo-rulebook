// 暗黒界の取引（3D・手作り）。闇の中に黒い契約書が開き、赤い紋が焼きつく → お互いの山札から1枚ずつ引かれ →
// 影の手が手札から1枚ずつ抜き取って、闇の炎の中へ（お互い1枚引いて1枚捨てる）
import { THREE , LIGHT } from './lab-3d.js';
import { seg, io, out, inn, lerp, SEEDS, FADE_AT, FADE } from './lab-common.js';
import { begin, debris, stage, tex, canvas, makeCard, mist, CW, CH, cardBack, table, at3d, rectIn, V } from './lab-momo.js?v=20261204204445';

const SEAL = 1000, DRAW = 1800, TAKE = 3000;
function scrollCanvas() {
  const c = canvas(384, 512), x = c.getContext('2d'), g = x.createLinearGradient(0, 0, 384, 512); g.addColorStop(0, '#d8c8a0'); g.addColorStop(.5, '#b8a478'); g.addColorStop(1, '#8a744c'); x.fillStyle = g; x.fillRect(0, 0, 384, 512);
  for (let i = 0; i < 240; i++) { const [a, b, d] = SEEDS[i]; x.fillStyle = 'rgba(70,44,20,.14)'; x.beginPath(); x.arc(a * 384, b * 512, 2 + d * 14, 0, 7); x.fill(); }
  x.strokeStyle = '#2a1008'; x.lineWidth = 6; x.strokeRect(20, 20, 344, 472); x.lineWidth = 2; x.strokeRect(32, 32, 320, 448);
  x.lineWidth = 3; x.lineCap = 'round';
  for (let r = 0; r < 12; r++) { let px = 52; while (px < 320) { const [a, b, d] = SEEDS[(r * 19 + Math.round(px)) % 400]; x.beginPath(); x.moveTo(px, 70 + r * 22); x.lineTo(px + 4 + a * 7, 62 + r * 22 + b * 12); x.lineTo(px + 10 + d * 6, 72 + r * 22); x.stroke(); px += 18 + a * 8; } }
  return c;
}
function sealCanvas() {
  const c = canvas(256, 256), x = c.getContext('2d'); x.translate(128, 128); x.strokeStyle = '#ff3a2a'; x.lineCap = 'round'; x.shadowColor = '#ff2010'; x.shadowBlur = 14;
  x.lineWidth = 9; x.beginPath(); x.arc(0, 0, 104, 0, 7); x.stroke(); x.lineWidth = 4; x.beginPath(); x.arc(0, 0, 86, 0, 7); x.stroke();
  x.lineWidth = 7; x.beginPath(); for (let i = 0; i <= 5; i++) { const a = i * 2 / 5 * Math.PI * 2 + Math.PI / 2; i ? x.lineTo(Math.cos(a) * 82, Math.sin(a) * 82) : x.moveTo(Math.cos(a) * 82, Math.sin(a) * 82); } x.stroke();
  for (const s of [-1, 1]) { x.beginPath(); x.moveTo(s * 20, -24); x.quadraticCurveTo(s * 70, -60, s * 56, -104); x.stroke(); }
  return c;
}
/** 影の手：手首から5本の指が曲がって伸びる */
function hand() {
  const g = new THREE.Group();
  const m = new THREE.MeshStandardMaterial({ color: 0x140a1e, metalness: .4, roughness: .45, emissive: 0x2a0a44, emissiveIntensity: .7, transparent: true });
  const tube = (pts, r, taper) => { const curve = new THREE.CatmullRomCurve3(pts.map(([x, y, z]) => V(x, y, z))), geo = new THREE.TubeGeometry(curve, 20, r, 8), p = geo.attributes.position; for (let n = 0; n < p.count; n++) { const u = Math.floor(n / 9) / 20, c = curve.getPointAt(Math.min(1, u)), k = 1 - u * taper; p.setXYZ(n, c.x + (p.getX(n) - c.x) * k, c.y + (p.getY(n) - c.y) * k, c.z + (p.getZ(n) - c.z) * k); } geo.computeVertexNormals(); g.add(new THREE.Mesh(geo, m)); };
  tube([[0, -2.4, -.2], [.1, -1.4, 0], [0, -.55, .05]], .17, .1);
  const palm = new THREE.Mesh(new THREE.SphereGeometry(.27, 20, 16), m); palm.scale.set(1, 1.15, .45); palm.position.y = -.38; g.add(palm);
  [[-.2, -.15, .1], [-.07, .08, .1], [.08, .1, .08], [.2, -.06, .06]].forEach(([x, len], i) => tube([[x, -.28, .05], [x * 1.5, .1 + len, .16], [x * 1.4, .34 + len, .02], [x * 1.1, .46 + len, -.14]], .062, .8));
  tube([[.18, -.46, .04], [.46, -.26, .14], [.46, 0, .02], [.34, .1, -.12]], .07, .8);
  g.opacity = a => { m.opacity = a; g.visible = a > 0; };
  return g;
}
export function build(ctx) {
  begin(ctx);
  const st = stage(ctx), { scene } = st;
  const dark = mist(scene, 0x07020e, 0x3a0a30);
  const back = tex(cardBack());
  const scroll = new THREE.Mesh(new THREE.PlaneGeometry(2, 2.66, 20, 24), new THREE.MeshStandardMaterial({ map: tex(scrollCanvas()), roughness: .8, side: THREE.DoubleSide, transparent: true })); scene.add(scroll);
  const rest = Float32Array.from(scroll.geometry.attributes.position.array);
  const rodM = new THREE.MeshStandardMaterial({ color: 0x3a1a10, metalness: .4, roughness: .4, transparent: true }), capM = new THREE.MeshStandardMaterial({ color: 0xc89a3a, metalness: 1, roughness: .26, transparent: true });
  const rods = [1, -1].map(s => { const g = new THREE.Group(); const r = new THREE.Mesh(new THREE.CylinderGeometry(.09, .09, 2.3, 16), rodM); r.rotation.z = Math.PI / 2; g.add(r); for (const x of [-1.2, 1.2]) { const c = new THREE.Mesh(new THREE.SphereGeometry(.12, 16, 12), capM); c.position.x = x; g.add(c); } scene.add(g); return { g, s }; });
  const seal = new THREE.Mesh(new THREE.PlaneGeometry(1.4, 1.4), new THREE.MeshBasicMaterial({ map: tex(sealCanvas()), color: new THREE.Color(2, 1, 1), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })); scene.add(seal);
  const spot = (q, f) => (table && at3d(rectIn(q))) || f;
  const sides = [
    { deck: spot('[data-pile="0:deck"]', { x: 2.3, y: -2.6 }), hand: spot('#hand0', { x: 0, y: -3.6 }), dir: 1 },
    { deck: spot('[data-pile="1:deck"]', { x: -2.3, y: 2.6 }), hand: spot('#hand1', { x: 0, y: 3.6 }), dir: -1 },
  ].map(s => { const drawn = makeCard(back, back), lost = makeCard(back, back); scene.add(drawn, lost); const h = hand(); scene.add(h); return { ...s, drawn, lost, h }; });
  const ps = st.particles(460);

  const pop = debris(scene, { at: TAKE, shape: 'shard', colors: [0x200a10, 0xb01830, 0x401020], size: .15 }); // 威力の飛び出し
  const draw = t => {
    const clock = performance.now() / 1000, end = 1 - io(seg(t, FADE_AT, FADE_AT + FADE));
    dark(.68 * io(seg(t, 0, 800)) * end, clock);
    ps.begin();
    let shake = 0;
    // 契約書が巻きを解いて開き、紋が焼きつく → 下がる
    const open = out(seg(t, 150, 900)), away = io(seg(t, DRAW - 200, DRAW + 500));
    const p = scroll.geometry.attributes.position;
    for (let i = 0; i < p.count; i++) { const x = rest[i * 3], y = rest[i * 3 + 1] * open; p.setXYZ(i, x, y, Math.sin(y * 2.4 + clock * 2) * .07 + x * x * .09); }
    p.needsUpdate = true; scroll.geometry.computeVertexNormals();
    const sy = .2 + away * 1.2;
    scroll.position.set(0, sy, .5 - away * .35); scroll.rotation.x = -.18; scroll.material.opacity = end * (1 - away * .75); scroll.visible = t > 150;
    rodM.opacity = capM.opacity = scroll.material.opacity;
    rods.forEach(r => { r.g.visible = scroll.visible; r.g.position.set(0, sy + r.s * 1.34 * open, .55 - away * .35); });
    const burn = seg(t, SEAL, SEAL + 500);
    seal.position.set(0, sy - .35, .75 - away * .35); seal.scale.setScalar(lerp(2.4, 1, out(burn))); seal.material.opacity = burn * (1 - away) * end;
    if (burn > .5 && burn < 1) { shake = .05; for (let n = 0; n < 6; n++) { const [a, b] = SEEDS[(n + Math.floor(t / 40)) % 400]; ps.put((a - .5) * 1.4, sy - .35 + (b - .5) * 1.4, .9, .12, [3, .8, .3], .8); } }
    sides.forEach((s, k) => {
      // 1枚引く
      const d = io(seg(t, DRAW + k * 180, DRAW + k * 180 + 800));
      const mid = { x: s.hand.x + .55 * s.dir, y: s.hand.y * .45 };
      s.drawn.opacity(d > 0 ? Math.min(1, d * 6) * (1 - seg(t, TAKE + 900, TAKE + 1500)) : 0);
      const go = io(seg(t, TAKE + 700, TAKE + 1500));
      s.drawn.position.set(lerp(lerp(s.deck.x, mid.x, d), s.hand.x, go), lerp(lerp(s.deck.y, mid.y, d), s.hand.y, go), .2 + Math.sin(d * Math.PI) * 1.3 + d * .4 * (1 - go));
      s.drawn.rotation.set(0, Math.sin(d * Math.PI) * 2, Math.sin(d * Math.PI) * .4 * s.dir);
      // 影の手が、手札から1枚抜いて闇の炎へ
      const reach = out(seg(t, TAKE - 400, TAKE + 100)), pull = io(seg(t, TAKE + 200, TAKE + 1100)), burnUp = seg(t, TAKE + 900, TAKE + 1500);
      const from = { x: s.hand.x - .6 * s.dir, y: s.hand.y * .62 }, pit = { x: -2.0 * s.dir, y: .4 * s.dir };
      const cx = lerp(from.x, pit.x, pull), cy = lerp(from.y, pit.y, pull);
      s.lost.opacity(t > TAKE - 400 ? reach * (1 - burnUp) * end : 0);
      s.lost.position.set(cx + Math.sin(t / 26) * .04 * (1 - burnUp), cy, .45 + Math.sin(pull * Math.PI) * .7); s.lost.rotation.set(0, 0, s.dir * (-.15 - pull * 1.4)); s.lost.scale.setScalar(1 - burnUp * .5);
      s.h.opacity(reach * (1 - seg(t, TAKE + 1100, TAKE + 1600)) * end);
      s.h.rotation.z = s.dir > 0 ? Math.PI / 2 + .35 : -Math.PI / 2 + .35;
      const off = (1 - reach) * 3 + seg(t, TAKE + 1100, TAKE + 1600) * 1.5;
      s.h.position.set(cx - s.dir * (.28 + off), cy - .1, s.lost.position.z + .1);
      // 闇の炎
      const fire = io(seg(t, TAKE + 300, TAKE + 800)) * (1 - seg(t, TAKE + 1500, TAKE + 2200));
      if (fire > 0) for (let i = 0; i < 80; i++) { const [a, b, c] = SEEDS[(i + k * 80) % 400], f = (clock * (1 + c) + a) % 1; ps.put(pit.x + (b - .5) * .9 * (1 - f), pit.y - .4 + f * 1.8, .4, (.34 - f * .26) * (.6 + c), f < .35 ? [2.8, .6, 1.6] : [1.1, .25, 2.2], fire * (1 - f)); }
    });
    for (let i = 0; i < 60; i++) { const [a, b, c] = SEEDS[300 + i], f = (clock * (.05 + c * .08) + b) % 1; ps.put((a - .5) * 6, -4.3 + f * 8.6, .3 + c, .04 + c * .07, [1.5, .4, 1.8], Math.sin(f * Math.PI) * .7 * io(seg(t, 200, 900)) * end); }
    ps.end();
    pop(t, 0, 0);
    st.render(shake);
  };
  return { ratio: LIGHT ? 1 : 1.75, layout: st.layout, draw, end: FADE_AT + FADE };
}
