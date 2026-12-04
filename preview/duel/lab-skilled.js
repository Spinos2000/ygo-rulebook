// 熟練の黒魔術師（3D・手作り）。黒魔術師の杖が立ち、魔力カウンターの球が1つずつ集まって3つになる → 3つが陣を描いて回り、
// 砕けて魔力があふれ → 熟練の黒魔術師が光に溶けて、ブラック・マジシャンが陣の中から現れる
import { THREE } from './lab-3d.js';
import { seg, io, out, inn, lerp, SEEDS, FADE_AT, FADE, run, fail } from './lab-common.js';
import { debris, stage, tex, canvas, makeCard, shadow, mist, CW, CH, cardFace, cardBack, table, at3d, rectIn, V } from './lab-momo.js?v=20261204184510';

const ORB = 500, SPIN = 2300, BURST = 3200, CALL = 3500;
function circleCanvas() {
  const c = canvas(512, 512), x = c.getContext('2d'); x.translate(256, 256); x.strokeStyle = '#cdb0ff'; x.fillStyle = '#cdb0ff'; x.lineCap = 'round';
  for (const [r, w] of [[240, 8], [214, 3], [150, 4], [64, 5]]) { x.lineWidth = w; x.beginPath(); x.arc(0, 0, r, 0, 7); x.stroke(); }
  x.lineWidth = 5; for (const off of [0, Math.PI]) { x.beginPath(); for (let i = 0; i <= 3; i++) { const a = i / 3 * Math.PI * 2 - Math.PI / 2 + off; i ? x.lineTo(Math.cos(a) * 214, Math.sin(a) * 214) : x.moveTo(Math.cos(a) * 214, Math.sin(a) * 214); } x.stroke(); }
  for (let i = 0; i < 36; i++) { x.save(); x.rotate(i / 36 * Math.PI * 2); x.translate(0, -227); x.lineWidth = 3; x.beginPath(); const [a, b] = SEEDS[i]; x.moveTo(-6, -7); x.lineTo(6 * a, 0); x.lineTo(-6 * b, 8); x.moveTo(0, -8); x.lineTo(2, 8); x.stroke(); x.restore(); }
  for (let i = 0; i < 3; i++) { const a = i / 3 * Math.PI * 2 - Math.PI / 2; x.beginPath(); x.arc(Math.cos(a) * 150, Math.sin(a) * 150, 30, 0, 7); x.stroke(); x.beginPath(); x.arc(Math.cos(a) * 150, Math.sin(a) * 150, 10, 0, 7); x.fill(); }
  return c;
}
/** 黒魔術の杖：ねじれた柄、三日月の金具、大きな緑の宝玉 */
function staff() {
  const g = new THREE.Group();
  const wood = new THREE.MeshStandardMaterial({ color: 0x2a1a4a, metalness: .6, roughness: .3, transparent: true });
  const gold = new THREE.MeshStandardMaterial({ color: 0xe0b858, metalness: 1, roughness: .24, transparent: true });
  const gem = new THREE.MeshStandardMaterial({ color: 0x04301c, metalness: .3, roughness: .06, emissive: 0x30ff90, emissiveIntensity: 1.5, transparent: true });
  const add = (geo, m, x = 0, y = 0) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, 0); g.add(o); return o; };
  add(new THREE.CylinderGeometry(.05, .035, 2.4, 14), wood, 0, -.35);
  for (const ph of [0, Math.PI]) add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(Array.from({ length: 80 }, (_, i) => { const v = i / 79, a = v * Math.PI * 8 + ph; return V(Math.cos(a) * .062, -1.4 + v * 2, Math.sin(a) * .062); })), 200, .012, 6), gold);
  for (const y of [-1.5, -.5, .72]) add(new THREE.TorusGeometry(.08, .024, 10, 28), gold, 0, y).rotation.x = Math.PI / 2;
  add(new THREE.ConeGeometry(.07, .3, 8), gold, 0, -1.7).rotation.x = Math.PI;
  add(new THREE.TorusGeometry(.33, .045, 12, 50, Math.PI * 1.45), gold, 0, 1.12).rotation.z = Math.PI * 1.275 - Math.PI / 2 * 0 - .0;
  for (const s of [-1, 1]) { add(new THREE.ConeGeometry(.05, .28, 8), gold, s * .3, 1.4).rotation.z = -s * .35; add(new THREE.SphereGeometry(.045, 10, 8), gem, s * .36, 1.0); }
  const orb = add(new THREE.IcosahedronGeometry(.19, 3), gem, 0, 1.14);
  g.opacity = a => { g.traverse(o => { if (o.material) o.material.opacity = a; }); g.visible = a > 0; };
  return { g, gem, orb };
}
function main() {
  const st = stage(), { scene } = st;
  const veil = mist(scene, 0x0a0422, 0x3a1a6a);
  let at = { x: 0, y: -.6, w: CW }, born = '4041';
  if (table) { const S = table.__duel.state, u = S.players[0].mzone.find(u => u !== null && S.cards[u].code === '4041'); if (u !== undefined && u !== null) { const p = at3d(rectIn(`#board [data-uid="${u}"]`)); if (p) at = p; } }
  const k = at.w / CW, back = tex(cardBack());
  const skilled = makeCard(tex(cardFace('5649')), back), mage = makeCard(tex(cardFace(born)), back); scene.add(skilled, mage);
  const circle = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: tex(circleCanvas()), color: new THREE.Color(1.3, 1, 1.9), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })); circle.renderOrder = 2; scene.add(circle);
  const rod = staff(); scene.add(rod.g);
  const glass = () => new THREE.MeshStandardMaterial({ color: 0x1a0a50, metalness: .5, roughness: .05, emissive: 0x7a50ff, emissiveIntensity: 1.8, transparent: true });
  const orbs = [0, 1, 2].map(i => { const g = new THREE.Group(); const core = new THREE.Mesh(new THREE.IcosahedronGeometry(.17, 3), glass()); const halo = new THREE.Mesh(new THREE.TorusGeometry(.26, .012, 8, 48), new THREE.MeshBasicMaterial({ color: new THREE.Color(1.8, 1.4, 3), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false })); g.add(core, halo); scene.add(g); return { g, core, halo, i }; });
  const sh = shadow(scene, st.dot);
  const ps = st.particles(560);
  const C = V(at.x, at.y + .1, .5);

  const pop = debris(scene, { at: BURST, shape: 'gem', colors: [0xb070ff, 0x60ffb0, 0xe0c8ff], glow: .7, size: .14 }); // 威力の飛び出し
  run(t => {
    const clock = performance.now() / 1000, end = 1 - io(seg(t, FADE_AT + 300, FADE_AT + 300 + FADE));
    veil(.62 * io(seg(t, 0, 800)) * end, clock);
    ps.begin();
    let shake = 0;
    circle.position.set(at.x, at.y, .07); circle.scale.setScalar(3.8 * out(seg(t, 150, 1000)) * k); circle.rotation.z = clock * (.5 + io(seg(t, SPIN, BURST)) * 3); circle.material.opacity = end * (1 - seg(t, CALL + 900, CALL + 1500) * .6);
    const rise = out(seg(t, 250, 900)), lift = io(seg(t, SPIN, BURST));
    rod.g.opacity(rise * (1 - seg(t, CALL + 300, CALL + 900)) * end);
    rod.g.position.set(at.x - 1.35 * k, at.y + .1 - (1 - rise) * 2 + Math.sin(clock * 2) * .06, .8); rod.g.rotation.set(0, clock * .9, -.22); rod.g.scale.setScalar(.95);
    // 熟練の黒魔術師 → 溶けて、ブラック・マジシャン
    const melt = io(seg(t, BURST, CALL + 200));
    skilled.opacity(io(seg(t, 0, 300)) * (1 - melt) * end);
    skilled.position.set(at.x, at.y + lift * .35, .1 + lift * .9); skilled.rotation.set(0, Math.sin(clock * 1.3) * .15 * lift + melt * 3, 0); skilled.scale.setScalar(k * (1 + melt * .25));
    const come = seg(t, CALL, CALL + 900), e = io(come);
    mage.opacity(come > 0 ? Math.min(1, come * 3) * end : 0);
    mage.position.set(at.x, at.y + (1 - e) * .2, lerp(2, .1, inn(come))); mage.rotation.set(0, (1 - out(come)) * Math.PI * 3, 0); mage.scale.setScalar(k * (1 + (1 - e) * .7));
    sh(at.x + .1, at.y - .15, CW * k * 1.7, CH * k * 1.45, .55 * end);
    // 魔力カウンター：1つずつ外から飛んで来て灯る → 3つで回る → 中心へ
    orbs.forEach(o => {
      const born_ = ORB + o.i * 550, fly = out(seg(t, born_, born_ + 450)), spin = io(seg(t, SPIN, BURST)), into = inn(seg(t, BURST - 250, BURST));
      const a = o.i / 3 * Math.PI * 2 - Math.PI / 2 + Math.max(0, t - SPIN) / 1000 * (2 + spin * 6), r = lerp(1.15, 0, into) * k;
      const x = at.x + Math.cos(a) * r, y = at.y + Math.sin(a) * r * .8;
      o.g.visible = fly > 0 && t < BURST;
      o.g.position.set(lerp(x + (o.i - 1) * 3.2, x, fly), lerp(y + 3.4, y, fly), .6 + Math.sin(clock * 3 + o.i * 2) * .12 + lift * .6);
      o.halo.rotation.set(clock * 2 + o.i, clock * 3, 0); o.core.rotation.y = clock * 4;
      const hit = seg(t, born_ + 430, born_ + 800);
      o.g.scale.setScalar(1 + (hit > 0 && hit < 1 ? Math.sin(hit * Math.PI) * .6 : 0));
      if (o.g.visible) { ps.put(o.g.position.x, o.g.position.y, o.g.position.z, .8, [1.4, .9, 3], .5); for (let n = 1; n < 9; n++) ps.put(o.g.position.x - Math.cos(a + 1.57) * n * .06 * spin, o.g.position.y - Math.sin(a + 1.57) * n * .05 * spin + (1 - fly) * n * .1, o.g.position.z, .2 - n * .018, [1.8, 1.2, 3], (1 - n / 9) * .7); }
      if (hit > 0 && hit < 1) { shake = Math.max(shake, .035 * (1 - hit)); for (let n = 0; n < 20; n++) { const [p, q] = SEEDS[(o.i * 20 + n + 40) % 400], g = p * 6.28, d = out(hit) * (.2 + q * .7); ps.put(o.g.position.x + Math.cos(g) * d, o.g.position.y + Math.sin(g) * d, o.g.position.z, .09, [2.2, 1.6, 3], 1 - hit); } }
    });
    rod.gem.emissiveIntensity = 1 + 3 * lift * (1 - seg(t, BURST, BURST + 600));
    const boom = seg(t, BURST, BURST + 800);
    if (boom > 0 && boom < 1) { shake = Math.max(shake, .1 * (1 - boom)); ps.put(C.x, C.y, 1, 3.2 * out(boom), [2, 1.4, 3.4], (1 - boom) * .8); for (let n = 0; n < 130; n++) { const [a, b, c] = SEEDS[200 + n], g = a * 6.28, r = out(boom) * (.4 + b * 2.8); ps.put(C.x + Math.cos(g) * r, C.y + Math.sin(g) * r, .4 + c * 1.4, .06 + c * .12, n % 3 ? [2, 1.2, 3.2] : [3, 2.8, 3.2], 1 - boom); } }
    const pillar = io(seg(t, BURST, CALL)) * (1 - seg(t, CALL + 800, CALL + 1500));
    for (let i = 0; i < 90; i++) { const [a, b, c] = SEEDS[i], f = (clock * (.35 + c * .5 + pillar) + b) % 1, g = a * 6.28 + clock * 2 + f * 4, r = (.5 + c * .9) * (1 - f * .5) * k; ps.put(at.x + Math.cos(g) * r, at.y - .3 + f * 3, .4 + Math.sin(g) * .5, .035 + c * .07, [1.7, 1.1, 3], Math.sin(f * Math.PI) * (.35 * io(seg(t, 400, 1200)) + pillar * .65) * end); }
    ps.end();
    pop(t, C.x, C.y);
    st.render(shake);
  });
}
try { main(); } catch (e) { fail(e); }
