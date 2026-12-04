// 黒き森のウィッチ（3D・手作り）。黒い森の木々がせり上がる → ウィッチが墓地へ沈み、第三の目がゆっくり開く
// → 目の光が地に魔法陣を描き、選んだモンスターが召喚されるように現れて手札へ
import { THREE } from './lab-3d.js';
import { seg, io, out, inn, lerp, SEEDS, FADE_AT, FADE, run, fail } from './lab-common.js';
import { stage, tex, canvas, makeCard, mist, CW, CH, cardFace, cardBack, table, at3d, rectIn, V } from './lab-momo.js';

const SINK = 900, EYE = 1700, CIRCLE = 2600, RISE = 3100, HAND = 4300;
function circleCanvas() {
  const c = canvas(512, 512), x = c.getContext('2d'); x.translate(256, 256); x.strokeStyle = '#d8c0ff'; x.lineCap = 'round';
  for (const [r, w] of [[240, 7], [216, 3], [132, 4]]) { x.lineWidth = w; x.beginPath(); x.arc(0, 0, r, 0, 7); x.stroke(); }
  x.lineWidth = 5; x.beginPath(); for (let i = 0; i <= 5; i++) { const a = i * 2 / 5 * Math.PI * 2 - Math.PI / 2; i ? x.lineTo(Math.cos(a) * 216, Math.sin(a) * 216) : x.moveTo(Math.cos(a) * 216, Math.sin(a) * 216); } x.stroke();
  x.lineWidth = 3; x.strokeStyle = '#a8ffc0'; for (let i = 0; i < 32; i++) { x.save(); x.rotate(i / 32 * Math.PI * 2); x.translate(0, -228); const [a, b] = SEEDS[i]; x.beginPath(); x.moveTo(0, -8); x.lineTo(0, 8); x.moveTo(-6 * a, -4); x.lineTo(6 * b, 3); x.stroke(); x.restore(); }
  return c;
}
/** ねじれた黒い木：幹と枝を先細りの管で */
function tree(i, mat) {
  const g = new THREE.Group(), [a, b, c] = SEEDS[i + 20];
  const limb = (pts, r) => { const curve = new THREE.CatmullRomCurve3(pts), geo = new THREE.TubeGeometry(curve, 18, r, 7), p = geo.attributes.position; for (let n = 0; n < p.count; n++) { const u = Math.floor(n / 8) / 18, q = curve.getPointAt(Math.min(1, u)), k = 1 - u * .85; p.setXYZ(n, q.x + (p.getX(n) - q.x) * k, q.y + (p.getY(n) - q.y) * k, q.z + (p.getZ(n) - q.z) * k); } geo.computeVertexNormals(); g.add(new THREE.Mesh(geo, mat)); };
  const h = 2.2 + a * 1.4;
  limb([V(0, 0, 0), V((b - .5) * .4, h * .4, .1), V((c - .5) * .6, h * .75, 0), V((a - .5) * .5, h, -.1)], .17 + c * .08);
  for (const [s, y, len] of [[-1, .5, .8], [1, .62, .9], [-1, .78, .55], [1, .4, .6]]) limb([V((b - .5) * .3, h * y, .05), V(s * len * .55, h * y + .2 + b * .2, .15), V(s * len, h * y + .55 * c + .1, 0)], .07);
  return g;
}
/** 第三の目：まぶたが開く。紫の瞳 */
function eye() {
  const g = new THREE.Group();
  const white = new THREE.Mesh(new THREE.SphereGeometry(.5, 36, 24), new THREE.MeshStandardMaterial({ color: 0xf0e8f4, roughness: .2, metalness: .1, transparent: true })); g.add(white);
  const iris = new THREE.Mesh(new THREE.SphereGeometry(.24, 28, 20), new THREE.MeshStandardMaterial({ color: 0x3a0a5a, emissive: 0x9a3ad8, emissiveIntensity: 1.2, roughness: .15, transparent: true })); iris.position.z = .34; iris.scale.z = .6; g.add(iris);
  const pupil = new THREE.Mesh(new THREE.SphereGeometry(.09, 20, 14), new THREE.MeshBasicMaterial({ color: 0x050008, transparent: true })); pupil.position.z = .48; pupil.scale.set(.6, 1.4, .5); g.add(pupil);
  const lidM = new THREE.MeshStandardMaterial({ color: 0x2a1230, roughness: .55, metalness: .3, side: THREE.DoubleSide, transparent: true });
  const lids = [1, -1].map(s => { const l = new THREE.Mesh(new THREE.SphereGeometry(.53, 36, 18, 0, Math.PI * 2, s > 0 ? 0 : Math.PI / 2, Math.PI / 2), lidM); g.add(l); return { l, s }; });
  const rim = new THREE.Mesh(new THREE.TorusGeometry(.56, .045, 12, 64), new THREE.MeshStandardMaterial({ color: 0xc8a050, metalness: 1, roughness: .28, transparent: true })); g.add(rim);
  g.opacity = a => { g.traverse(o => { if (o.material) o.material.opacity = a; }); g.visible = a > 0; };
  return { g, lids, iris, pupil };
}
function main() {
  const st = stage(), { scene } = st;
  const fog = mist(scene, 0x04100a, 0x2a5a3a);
  const wood = new THREE.MeshStandardMaterial({ color: 0x120c0a, roughness: .9, metalness: .1, transparent: true });
  const trees = [[-2.7, -3.6], [-2.2, -1.4], [-2.85, .7], [2.7, -3.3], [2.25, -.9], [2.9, 1.2], [-1.5, 1.9], [1.7, 2.1]].map(([x, y], i) => { const g = tree(i, wood); scene.add(g); return { g, x, y, i }; });
  const gy = (table && at3d(rectIn('[data-pile="0:gy"]'))) || { x: 2.1, y: -1.2, w: CW };
  const code = (table && table.fx3dPicked()) || '5504';
  const back = tex(cardBack()), witch = makeCard(tex(cardFace('4580')), back), found = makeCard(tex(cardFace(code)), back); scene.add(witch, found);
  const circle = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: tex(circleCanvas()), color: new THREE.Color(1.4, 1.1, 1.9), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })); circle.renderOrder = 2; scene.add(circle);
  const e = eye(); scene.add(e.g);
  const ps = st.particles(460);

  run(t => {
    const clock = performance.now() / 1000, end = 1 - io(seg(t, FADE_AT, FADE_AT + FADE));
    fog(.66 * io(seg(t, 0, 900)) * end, clock);
    ps.begin();
    let shake = 0;
    wood.opacity = end;
    trees.forEach(tr => { const up = out(seg(t, 150 + tr.i * 90, 1200 + tr.i * 90)); tr.g.visible = up > 0 && end > 0; tr.g.position.set(tr.x, tr.y - (1 - up) * 2.5, .2); tr.g.scale.set(.8, .8 * Math.max(.05, up), .8); tr.g.rotation.z = Math.sin(clock * .7 + tr.i) * .035; });
    // ウィッチが墓地へ沈む
    const down = io(seg(t, SINK, SINK + 800));
    witch.opacity(io(seg(t, 0, 300)) * (1 - seg(down, .7, 1)));
    witch.position.set(gy.x, gy.y + (1 - down) * .5, lerp(1.1, .05, down)); witch.rotation.set(-down * .9, Math.sin(clock * 2) * .2 * (1 - down), down * 2.4); witch.scale.setScalar(1.15 - down * .6);
    for (let i = 0; i < 40; i++) { const [a, b, c] = SEEDS[i], p = seg(t, SINK + a * 700, SINK + a * 700 + 900); if (p > 0 && p < 1) ps.put(gy.x + (b - .5) * 1.1 + Math.sin(p * 6 + i) * .15, gy.y + p * (1 + c), .5, .1 + c * .14, [.5, 2, 1.1], Math.sin(p * Math.PI)); }
    // 第三の目
    const come = out(seg(t, EYE - 500, EYE + 200)), open = out(seg(t, EYE, EYE + 700)) * (1 - io(seg(t, RISE + 900, RISE + 1400)));
    e.g.opacity(come * end * (1 - seg(t, HAND, HAND + 600)));
    e.g.position.set(0, 1.7 + Math.sin(clock * 1.6) * .06, 1); e.g.scale.setScalar(lerp(.4, 1.35, come));
    e.lids.forEach(({ l, s }) => { l.rotation.x = -s * (.04 + open * 1.15); });
    const look = Math.sin(clock * 1.3) * .16 * (1 - seg(t, CIRCLE - 200, CIRCLE + 200));
    e.iris.position.x = look * .8; e.pupil.position.x = look; e.iris.position.y = e.pupil.position.y = -seg(t, CIRCLE - 200, CIRCLE + 200) * .18;
    e.iris.material.emissiveIntensity = 1 + 3 * seg(t, CIRCLE - 300, CIRCLE) * (1 - seg(t, RISE, RISE + 600));
    // 目の光が魔法陣を描く
    const beam = seg(t, CIRCLE - 150, CIRCLE + 350);
    if (beam > 0 && beam < 1) { shake = .04; for (let n = 0; n < 40; n++) { const v = n / 39; ps.put(Math.sin(v * 9 + clock * 8) * .06, 1.5 - v * 2.1 * Math.min(1, beam * 2), 1 - v * .7, .26 - v * .1, [2.2, 1.2, 3], (1 - beam) * .9 + .1); } }
    const draw = out(seg(t, CIRCLE, CIRCLE + 600));
    circle.position.set(0, -.65, .08); circle.scale.setScalar(3.4 * draw); circle.rotation.z = clock * .7; circle.material.opacity = draw * end * (1 - seg(t, HAND, HAND + 700));
    // 魔法陣から現れて、手札へ
    const up = seg(t, RISE, RISE + 900), u = out(up), go = io(seg(t, HAND, HAND + 800));
    const hand = (table && at3d(rectIn('#hand0'))) || { x: 0, y: -4.5 };
    found.opacity(up > 0 ? Math.min(1, up * 3) * (1 - seg(go, .85, 1)) : 0);
    found.position.set(lerp(0, hand.x, go), lerp(-.65 + u * .35, hand.y, go), lerp(.05, 1.7, u) - go * .9);
    found.rotation.set((1 - u) * -1.4, (1 - u) * Math.PI * 2 + Math.sin(clock * 1.5) * .1, 0); found.scale.setScalar(lerp(.3, 1.5, u) - go * .5);
    const pillar = io(seg(t, RISE - 100, RISE + 300)) * (1 - seg(t, RISE + 800, RISE + 1400));
    for (let i = 0; i < 110; i++) { const [a, b, c] = SEEDS[100 + i], f = (clock * (.4 + c * .6) + b) % 1, g = a * 6.28 + f * 4, r = .4 + c * 1.2; ps.put(Math.cos(g) * r * (1 - f * .4), -.9 + f * 3, .4 + Math.sin(g) * .4, .04 + c * .08, i % 3 ? [1.6, 1, 2.8] : [.9, 2.4, 1.4], pillar * Math.sin(f * Math.PI)); }
    // 森を漂う鬼火
    for (let i = 0; i < 18; i++) { const [a, b, c] = SEEDS[300 + i]; ps.put((a - .5) * 5.6 + Math.sin(clock * (.7 + c) + i) * .4, (b - .5) * 8 + Math.cos(clock * (.6 + a) + i) * .3, .8, .12 + c * .16, i % 2 ? [.7, 2.4, 1] : [1.8, 1, 2.6], .65 * io(seg(t, 500, 1500)) * end); }
    ps.end();
    st.render(shake);
  });
}
try { main(); } catch (e) { fail(e); }
