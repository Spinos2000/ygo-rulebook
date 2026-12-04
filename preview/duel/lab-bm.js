// ブラック・マジシャン（3D・手作り。召喚の登場）。紫の闇に二重の黒魔術の陣 → 帽子のとがりを思わせる黒紫の布の帯が渦を巻いて柱になる
// → 緑の宝玉の杖が回りながら現れ、一閃 → 帯がほどけて中からブラック・マジシャンが降り立つ
import { THREE } from './lab-3d.js';
import { seg, io, out, inn, lerp, SEEDS, FADE_AT, FADE, run, fail } from './lab-common.js';
import { stage, tex, canvas, makeCard, shadow, mist, CW, CH, cardFace, cardBack, table, at3d, rectIn, V } from './lab-momo.js';

const WRAP = 700, SLASH = 2700, LAND = 3600;
function circleCanvas() {
  const c = canvas(512, 512), x = c.getContext('2d'); x.translate(256, 256); x.strokeStyle = '#c8a0ff'; x.lineCap = 'round';
  for (const [r, w] of [[244, 9], [216, 3], [160, 3], [150, 6], [56, 5]]) { x.lineWidth = w; x.beginPath(); x.arc(0, 0, r, 0, 7); x.stroke(); }
  x.lineWidth = 4; for (let k = 0; k < 2; k++) { x.beginPath(); for (let i = 0; i <= 3; i++) { const a = i / 3 * Math.PI * 2 + k * Math.PI / 3; i ? x.lineTo(Math.cos(a) * 150, Math.sin(a) * 150) : x.moveTo(Math.cos(a) * 150, Math.sin(a) * 150); } x.stroke(); }
  for (let i = 0; i < 40; i++) { x.save(); x.rotate(i / 40 * Math.PI * 2); x.translate(0, -230); x.lineWidth = 3; const [a, b, d] = SEEDS[i + 3]; x.beginPath(); x.moveTo(-7 * a, -8); x.lineTo(7 * b, -1); x.lineTo(-6 * d, 8); x.stroke(); x.restore(); }
  for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2; x.beginPath(); x.arc(Math.cos(a) * 188, Math.sin(a) * 188, 22, 0, 7); x.stroke(); x.beginPath(); x.moveTo(Math.cos(a) * 56, Math.sin(a) * 56); x.lineTo(Math.cos(a) * 150, Math.sin(a) * 150); x.stroke(); }
  return c;
}
function staff() {
  const g = new THREE.Group();
  const dark = new THREE.MeshStandardMaterial({ color: 0x2a1450, metalness: .8, roughness: .24, transparent: true });
  const gold = new THREE.MeshStandardMaterial({ color: 0xd8b050, metalness: 1, roughness: .24, transparent: true });
  const gem = new THREE.MeshStandardMaterial({ color: 0x04301c, metalness: .3, roughness: .05, emissive: 0x30ff90, emissiveIntensity: 1.8, transparent: true });
  const add = (geo, m, x, y) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, 0); g.add(o); return o; };
  add(new THREE.CylinderGeometry(.055, .055, 2.2, 16), dark, 0, 0);
  for (const s of [-1, 1]) { add(new THREE.SphereGeometry(.17, 28, 20), gem, 0, s * 1.2); add(new THREE.TorusGeometry(.2, .028, 10, 36), gold, 0, s * 1.2); add(new THREE.ConeGeometry(.09, .22, 16), gold, 0, s * .98).rotation.x = s < 0 ? Math.PI : 0; add(new THREE.ConeGeometry(.05, .26, 10), dark, 0, s * 1.47).rotation.x = s < 0 ? Math.PI : 0; }
  for (let i = -3; i <= 3; i++) add(new THREE.TorusGeometry(.065, .016, 8, 24), gold, 0, i * .22).rotation.x = Math.PI / 2;
  g.opacity = a => { dark.opacity = gold.opacity = gem.opacity = a; g.visible = a > 0; };
  return g;
}
function main() {
  const st = stage(), { scene } = st;
  const night = mist(scene, 0x07021a, 0x3a1060);
  let at = { x: 0, y: -.5, w: CW };
  if (table) { const S = table.__duel.state, u = S.players[0].mzone.find(u => u !== null && S.cards[u].code === '4041'); if (u !== undefined && u !== null) { const p = at3d(rectIn(`#board [data-uid="${u}"]`)); if (p) at = p; } }
  const k = at.w / CW;
  const mage = makeCard(tex(cardFace('4041')), tex(cardBack())); scene.add(mage);
  const circles = [0, 1].map(i => { const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: tex(circleCanvas()), color: new THREE.Color(i ? .7 : 1.4, i ? .5 : 1, i ? 1.4 : 2), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })); m.renderOrder = 2; scene.add(m); return m; });
  // 布の帯：らせんに沿う平たい帯。裾へ向かって細く
  const ribbons = Array.from({ length: 6 }, (_, i) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1, 60, 1), new THREE.MeshStandardMaterial({ color: [0x2a0a58, 0x4a1a80, 0x12062c][i % 3], emissive: [0x2a0860, 0x501a90, 0x1a0830][i % 3], emissiveIntensity: .9, metalness: .5, roughness: .35, side: THREE.DoubleSide, transparent: true }));
    m.frustumCulled = false; scene.add(m); return { m, i };
  });
  const rod = staff(); scene.add(rod);
  const slash = new THREE.Mesh(new THREE.TorusGeometry(1.7, .06, 8, 80, Math.PI * 1.1), new THREE.MeshBasicMaterial({ color: new THREE.Color(1.6, 3, 2.4), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })); scene.add(slash);
  const sh = shadow(scene, st.dot);
  const ps = st.particles(520);

  run(t => {
    const clock = performance.now() / 1000, end = 1 - io(seg(t, FADE_AT, FADE_AT + FADE));
    night(.66 * io(seg(t, 0, 800)) * end, clock);
    ps.begin();
    let shake = 0;
    circles.forEach((c, i) => { c.position.set(at.x, at.y, .07 + i * .02); c.scale.setScalar((i ? 4.8 : 3.4) * out(seg(t, 150 + i * 250, 1000 + i * 250)) * k); c.rotation.z = clock * (i ? -.5 : .9); c.material.opacity = end * (1 - seg(t, LAND + 600, LAND + 1200) * .7); });
    const wrap = io(seg(t, WRAP, WRAP + 1300)), loose = out(seg(t, SLASH + 150, SLASH + 900));
    ribbons.forEach(({ m, i }) => {
      m.visible = wrap > 0 && loose < 1 && end > 0;
      if (!m.visible) return;
      const p = m.geometry.attributes.position, spin = clock * (3 + (i % 3)) + i / 6 * Math.PI * 2;
      for (let n = 0; n <= 60; n++) {
        const v = n / 60 * wrap, a = spin + v * 7, r = (1.15 - v * .75 + loose * (1.5 + v * 2)) * k, y = at.y - .9 + v * 2.9, z = .35 + Math.sin(a) * r * .5 + .35;
        const w = .24 * Math.sin(Math.min(1, n / 60 * .92 + .04) * Math.PI) * k;
        for (const s of [0, 1]) p.setXYZ(n + s * 61, at.x + Math.cos(a) * r, y + (s ? -w : w), z);
      }
      p.needsUpdate = true; m.geometry.computeVertexNormals(); m.material.opacity = .94 * (1 - loose) * end;
    });
    const come = out(seg(t, 1700, 2400)), swing = io(seg(t, SLASH - 250, SLASH + 150));
    rod.opacity(come * (1 - seg(t, LAND + 200, LAND + 800)) * end);
    rod.position.set(at.x + lerp(0, -1.4 * k, swing), at.y + lerp(2.6, .3, swing) + Math.sin(clock * 2) * .05, 1.5);
    rod.rotation.set(0, 0, (1 - come) * 14 + lerp(-1.0, 2.3, swing) + (swing <= 0 ? Math.sin(clock * 7) * .1 : 0)); rod.scale.setScalar(.9 * k);
    const cut = seg(t, SLASH, SLASH + 500);
    slash.visible = cut > 0 && cut < 1; slash.position.set(at.x, at.y + .2, 1.3); slash.rotation.set(-.4, 0, 2.2 - cut * 2.2); slash.scale.setScalar((.8 + out(cut) * .6) * k); slash.material.opacity = 1 - cut;
    if (cut > 0 && cut < 1) { shake = .1 * (1 - cut); ps.put(at.x, at.y + .2, 1.2, 2.4 * out(cut), [1.8, 3, 2.6], (1 - cut) * .7); for (let n = 0; n < 110; n++) { const [a, b, c] = SEEDS[200 + n], g = a * 6.28, r = out(cut) * (.4 + b * 2.4); ps.put(at.x + Math.cos(g) * r, at.y + .2 + Math.sin(g) * r, .6 + c, .05 + c * .11, n % 3 ? [2, 1.1, 3.2] : [1.4, 3, 2.2], 1 - cut); } }
    // 降り立つ
    const appear = seg(t, SLASH + 100, SLASH + 500), down = inn(seg(t, SLASH + 300, LAND));
    const bounce = t > LAND && t < LAND + 450 ? Math.abs(Math.sin((t - LAND) / 140)) * .13 * (1 - (t - LAND) / 450) : 0;
    mage.opacity(appear * end);
    mage.position.set(at.x, at.y + (1 - down) * .45 + bounce, lerp(1.8, .1, down)); mage.rotation.set((1 - down) * -.35, (1 - out(seg(t, SLASH + 100, LAND))) * Math.PI * 2, 0); mage.scale.setScalar(k * lerp(1.8, 1, down));
    sh(at.x + .1, at.y - .15, CW * k * 1.7, CH * k * 1.45, appear * .55 * end);
    const land = seg(t, LAND, LAND + 700);
    if (land > 0 && land < 1) { shake = Math.max(shake, .08 * (1 - land)); for (let n = 0; n < 70; n++) { const [a, b, c] = SEEDS[n + 40], g = a * 6.28, r = out(land) * (.6 + b * 1.6); ps.put(at.x + Math.cos(g) * r, at.y + Math.sin(g) * r * .65, .1 + c * .5, .05 + c * .1, [2, 1.3, 3], 1 - land); } }
    for (let i = 0; i < 90; i++) { const [a, b, c] = SEEDS[i + 300 - 90], f = (clock * (.25 + c * .35) + b) % 1, g = a * 6.28 + clock + f * 3, r = (.8 + c * 1.3) * k; ps.put(at.x + Math.cos(g) * r, at.y - .9 + f * 3.4, .4 + Math.sin(g) * .5, .035 + c * .07, [1.7, 1, 3], Math.sin(f * Math.PI) * .75 * io(seg(t, 300, 1200)) * end); }
    ps.end();
    st.render(shake);
  });
}
try { main(); } catch (e) { fail(e); }
