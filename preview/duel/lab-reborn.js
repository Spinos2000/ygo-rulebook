// 死者蘇生（3D・手作り）。墓地に光の穴と古代の文字の輪が開く → 金のアンク（生命の鍵）が天から降りて光る → 魂が昇り、
// 死者が金の光の翼に包まれて墓地から浮かび上がり、場へ降り立つ
import { THREE } from './lab-3d.js';
import { seg, io, out, inn, lerp, SEEDS, FADE_AT, FADE, run, fail } from './lab-common.js';
import { debris, stage, tex, canvas, makeCard, shadow, mist, CW, CH, cardFace, cardBack, table, at3d, rectIn, V } from './lab-momo.js?v=20261204184510';

const SKY = 700, TOUCH = 1900, RISE = 2300, LAND = 3900;

/** 地に開く輪：古い文字と、目の紋 */
function glyphCanvas() {
  const c = canvas(512, 512), x = c.getContext('2d'); x.translate(256, 256);
  x.strokeStyle = '#ffe6a8'; x.fillStyle = '#ffe6a8'; x.lineCap = 'round';
  for (const [r, w] of [[244, 7], [226, 3], [168, 5], [96, 3]]) { x.lineWidth = w; x.beginPath(); x.arc(0, 0, r, 0, 7); x.stroke(); }
  for (let i = 0; i < 22; i++) {
    x.save(); x.rotate(i / 22 * Math.PI * 2); x.translate(0, -197); x.lineWidth = 5;
    const k = i % 5;
    x.beginPath();
    if (k === 0) { x.arc(0, -8, 8, 0, 7); x.moveTo(0, 0); x.lineTo(0, 20); x.moveTo(-10, 5); x.lineTo(10, 5); }
    else if (k === 1) { x.ellipse(0, 0, 15, 8, 0, 0, 7); x.moveTo(4, 0); x.arc(0, 0, 4, 0, 7); x.moveTo(0, 8); x.lineTo(-6, 20); }
    else if (k === 2) { x.moveTo(-14, 6); x.quadraticCurveTo(0, -22, 14, 6); x.quadraticCurveTo(0, -2, -14, 6); x.moveTo(0, 6); x.lineTo(0, 20); }
    else if (k === 3) { for (let n = 0; n < 3; n++) { x.moveTo(-12, -12 + n * 12); x.lineTo(-4, -18 + n * 12); x.lineTo(4, -12 + n * 12); x.lineTo(12, -18 + n * 12); } }
    else { x.moveTo(0, -18); x.lineTo(14, 16); x.lineTo(-14, 16); x.closePath(); x.moveTo(5, 4); x.arc(0, 4, 5, 0, 7); }
    x.stroke(); x.restore();
  }
  x.lineWidth = 6; for (let i = 0; i < 12; i++) { x.rotate(Math.PI / 6); x.beginPath(); x.moveTo(0, -104); x.lineTo(14, -150); x.lineTo(0, -160); x.lineTo(-14, -150); x.closePath(); x.stroke(); }
  return c;
}
/** 金の彫り（アンクの面に貼る） */
function engraveCanvas() {
  const c = canvas(256, 256), x = c.getContext('2d'); x.fillStyle = '#ffd170'; x.fillRect(0, 0, 256, 256);
  x.strokeStyle = '#8a5c10'; x.lineWidth = 5;
  for (let i = 0; i < 8; i++) { const y = 16 + i * 32; x.beginPath(); x.moveTo(0, y); x.lineTo(256, y); x.stroke(); for (let k = 0; k < 8; k++) { const px = k * 32 + 16; x.beginPath(); (i + k) % 2 ? x.arc(px, y + 15, 8, 0, 7) : (x.moveTo(px - 9, y + 24), x.lineTo(px, y + 7), x.lineTo(px + 9, y + 24)); x.stroke(); } }
  return c;
}
/** 立体のアンク（生命の鍵）：上の輪、横の腕、下の柱。ふちの金と、中心の青い宝石 */
function ankh() {
  const g = new THREE.Group();
  const map = tex(engraveCanvas()); map.wrapS = map.wrapT = THREE.RepeatWrapping; map.repeat.set(1.6, 1.6);
  const gold = new THREE.MeshStandardMaterial({ map, bumpMap: map, bumpScale: 4, metalness: 1, roughness: .24, transparent: true });
  const trim = new THREE.MeshStandardMaterial({ color: 0xffe6a0, metalness: 1, roughness: .16, transparent: true });
  const gem = new THREE.MeshStandardMaterial({ color: 0x041838, metalness: .3, roughness: .08, emissive: 0x2a8aff, emissiveIntensity: 1.6, transparent: true });
  const add = (geo, m, x = 0, y = 0, z = 0) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); g.add(o); return o; };
  const extr = s => { const e = new THREE.ExtrudeGeometry(s, { depth: .12, bevelEnabled: true, bevelSize: .03, bevelThickness: .035, bevelSegments: 3, curveSegments: 40 }); e.translate(0, 0, -.06); return e; };
  const loop = new THREE.Shape(); loop.moveTo(0, .05); loop.bezierCurveTo(-.16, .22, -.5, .5, -.48, .86); loop.bezierCurveTo(-.46, 1.22, -.22, 1.36, 0, 1.36); loop.bezierCurveTo(.22, 1.36, .46, 1.22, .48, .86); loop.bezierCurveTo(.5, .5, .16, .22, 0, .05);
  const hole = new THREE.Path(); hole.moveTo(0, .36); hole.bezierCurveTo(.1, .5, .26, .66, .25, .86); hole.bezierCurveTo(.24, 1.07, .12, 1.13, 0, 1.13); hole.bezierCurveTo(-.12, 1.13, -.24, 1.07, -.25, .86); hole.bezierCurveTo(-.26, .66, -.1, .5, 0, .36); loop.holes.push(hole);
  add(extr(loop), gold);
  const bar = s => { const sh = new THREE.Shape(); s.forEach(([x, y], i) => (i ? sh.lineTo(x, y) : sh.moveTo(x, y))); sh.closePath(); return sh; };
  add(extr(bar([[-.74, -.2], [-.78, .13], [-.12, .06], [.12, .06], [.78, .13], [.74, -.2], [.12, -.12], [-.12, -.12]])), gold);
  add(extr(bar([[-.1, -.08], [.1, -.08], [.2, -1.3], [-.2, -1.3]])), gold);
  for (const z of [.12, -.12]) {
    add(new THREE.TorusGeometry(.12, .03, 12, 40), trim, 0, -.03, z);
    const j = add(new THREE.SphereGeometry(.095, 24, 16), gem, 0, -.03, z * .9); j.scale.z = .55;
    for (const [x, y] of [[-.62, -.03], [.62, -.03], [0, -1.12], [0, 1.25]]) { const o = add(new THREE.OctahedronGeometry(.052, 1), gem, x, y, z); o.scale.z = .5; add(new THREE.TorusGeometry(.065, .012, 8, 24), trim, x, y, z); }
    for (let i = 0; i < 6; i++) add(new THREE.BoxGeometry(.2 - i * .008, .018, .016), trim, 0, -.32 - i * .12, z * .85);
  }
  g.opacity = a => { g.traverse(o => { if (o.material) o.material.opacity = a; }); g.visible = a > 0; };
  return { g, gem };
}
/** 光の翼：羽根の形の光を扇に並べる */
function wing(map) {
  const g = new THREE.Group(), list = [];
  for (let i = 0; i < 11; i++) {
    const len = 1.7 - Math.abs(i - 3) * .12, geo = new THREE.PlaneGeometry(.26, len); geo.translate(0, len / 2, 0);
    const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ map, color: new THREE.Color(1.5, 1.15, .6), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide }));
    g.add(m); list.push(m);
  }
  return { g, set(open, a, flap) { list.forEach((m, i) => { m.rotation.z = lerp(0, .15 + i * .2, open) + flap * (i / 11); m.material.opacity = a * (1 - i * .04); m.visible = a > 0; }); } };
}
function featherCanvas() {
  const c = canvas(64, 256), x = c.getContext('2d'), g = x.createLinearGradient(0, 256, 0, 0); g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(.35, 'rgba(255,240,200,.9)'); g.addColorStop(1, 'rgba(255,255,255,.2)');
  x.fillStyle = g; x.beginPath(); x.moveTo(32, 256); x.quadraticCurveTo(0, 140, 26, 4); x.quadraticCurveTo(62, 110, 32, 256); x.fill();
  x.strokeStyle = 'rgba(255,255,255,.9)'; x.lineWidth = 2; x.beginPath(); x.moveTo(32, 250); x.quadraticCurveTo(24, 130, 28, 20); x.stroke();
  return c;
}

function main() {
  const st = stage(), { scene } = st;
  const dusk = mist(scene, 0x120a26, 0x6a4a14);
  // 墓地と、降り立つ場所。卓で使った時は本物の墓地と、いま呼び出したモンスターのマス
  let gy = { x: 2.35, y: -.7 }, to = { x: 0, y: -.35, w: CW }, code = '4041';
  if (table) {
    const S = table.__duel.state, u = S.players[0].mzone.find(u => u !== null && S.cards[u].summonedTurn === S.turn && S.cards[u].enteredTurn === S.turn) ?? S.players[0].mzone.find(u => u !== null && S.cards[u].enteredTurn === S.turn);
    const g = at3d(rectIn('[data-pile="0:gy"]')); if (g) gy = g;
    if (u !== undefined && u !== null) { code = S.cards[u].code; const p = at3d(rectIn(`#board [data-uid="${u}"]`)); if (p) to = p; }
  }
  const size = to.w / CW;
  const soul = makeCard(tex(cardFace(code)), tex(cardBack())); scene.add(soul);
  const soulShadow = shadow(scene, st.dot);
  const glyph = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: tex(glyphCanvas()), color: new THREE.Color(1.4, 1.05, .55), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
  glyph.renderOrder = 2; scene.add(glyph);
  const glyph2 = glyph.clone(); glyph2.material = glyph.material.clone(); scene.add(glyph2);
  const beam = new THREE.Mesh(new THREE.CylinderGeometry(.34, .52, 9, 32, 1, true), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, uniforms: { time: { value: 0 }, alpha: { value: 0 } },
    vertexShader: 'varying vec2 v; void main(){ v = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }',
    fragmentShader: 'varying vec2 v; uniform float time, alpha; void main(){ float s = .55 + .45 * sin(v.x * 44. + v.y * 7. - time * 5.) * sin(v.x * 19. - time * 2.3); float a = alpha * s * smoothstep(0., .08, v.y) * smoothstep(1., .45, v.y) * .5; gl_FragColor = vec4(vec3(1.6, 1.25, .7), a); }' }));
  beam.frustumCulled = false; scene.add(beam);
  const key = ankh(); scene.add(key.g);
  const feather = tex(featherCanvas()), wings = [wing(feather), wing(feather)];
  wings.forEach((w, i) => { w.g.scale.x = i ? -1 : 1; scene.add(w.g); });
  const ps = st.particles(520);

  const pop = debris(scene, { at: LAND, shape: 'gem', colors: [0xffd860, 0xfff2c0], glow: .6, size: .14 }); // 威力の飛び出し
  run(t => {
    const clock = performance.now() / 1000, end = 1 - io(seg(t, FADE_AT, FADE_AT + FADE));
    dusk(.55 * io(seg(t, 0, 900)) * end, clock);
    ps.begin();
    let shake = 0;
    const open = out(seg(t, 150, 1100)), move = io(seg(t, RISE, LAND)), landed = seg(t, LAND, LAND + 700);
    // 墓地の文字の輪 → 後で降り立つ場所にも
    glyph.position.set(gy.x, gy.y, .06); glyph.scale.setScalar(2.1 * open); glyph.rotation.z = clock * .6; glyph.material.opacity = open * (1 - seg(t, LAND - 200, LAND + 500));
    const there = out(seg(t, RISE + 600, LAND));
    glyph2.position.set(to.x, to.y, .06); glyph2.scale.setScalar(2.5 * there * size); glyph2.rotation.z = -clock * .8; glyph2.material.opacity = there * end * (1 - seg(t, LAND + 600, LAND + 1100));
    // アンクが天から降りて、墓地の上で光る
    const down = out(seg(t, SKY, TOUCH)), leave = io(seg(t, RISE, RISE + 800));
    const kx = lerp(gy.x, gy.x * .45, leave), ky = lerp(lerp(gy.y + 5.5, gy.y + 1.55, down), 3.1, leave);
    key.g.opacity(down > 0 ? 1 - seg(t, LAND + 200, LAND + 900) : 0);
    key.g.position.set(Math.max(-2, Math.min(2.1, kx)), ky + Math.sin(clock * 2) * .05, 1.1);
    key.g.rotation.set(.12, (1 - down) * 9 + Math.sin(clock * 1.4) * .45, Math.sin(clock * .9) * .07);
    key.g.scale.setScalar(.82);
    const pulse = seg(t, TOUCH, TOUCH + 600);
    key.gem.emissiveIntensity = 1 + 4 * Math.sin(Math.PI * pulse);
    if (pulse > 0 && pulse < 1) { shake = .07 * (1 - pulse); ps.put(key.g.position.x, ky, 1.3, 4 * out(pulse), [3, 2.4, 1.1], (1 - pulse) * .7); for (let n = 0; n < 90; n++) { const [a, b, c] = SEEDS[n], g = a * 6.28, r = out(pulse) * (.4 + b * 2.6); ps.put(gy.x + Math.cos(g) * r, gy.y + Math.sin(g) * r * .6, .2 + c * 1.5, .05 + c * .1, [3, 2.3, 1], 1 - pulse); } }
    // 光の柱：墓地 → 呼び出す先
    const bu = beam.material.uniforms; bu.time.value = clock; bu.alpha.value = io(seg(t, TOUCH - 250, TOUCH + 150)) * (1 - seg(t, LAND + 100, LAND + 800));
    const bx = lerp(gy.x, to.x, move), by = lerp(gy.y, to.y, move);
    beam.position.set(bx, by + 4.3, .2); beam.visible = bu.alpha.value > 0;
    // 魂の粒が墓地から昇る
    const souls = io(seg(t, 900, 1700)) * (1 - seg(t, LAND, LAND + 600));
    for (let i = 0; i < 150; i++) { const [a, b, c] = SEEDS[100 + i], f = (clock * (.28 + c * .35) + b) % 1, g = a * 6.28 + f * 5 + clock, r = (.15 + c * .6) * (1 - f * .5); ps.put(bx + Math.cos(g) * r, by - .4 + f * 3.4, .3 + Math.sin(g) * r, .035 + c * .07, i % 4 ? [2.8, 2.1, .9] : [1.2, 2, 3], souls * Math.sin(f * Math.PI)); }
    // 死者が浮かび上がり、翼に包まれて場へ降り立つ
    const up = out(seg(t, TOUCH + 200, RISE + 500)), arc = Math.sin(move * Math.PI);
    const x = lerp(gy.x, to.x, move), y = lerp(gy.y + up * .5, to.y, move), z = lerp(.1 + up * 1.2, .1, inn(move)) + arc * .9;
    const bounce = landed > 0 && landed < 1 ? Math.abs(Math.sin(landed * Math.PI * 2)) * .12 * (1 - landed) : 0;
    soul.opacity(t > TOUCH + 150 ? Math.min(1, seg(t, TOUCH + 150, TOUCH + 600)) * end : 0);
    soul.position.set(x, y + bounce, z); soul.rotation.set(-arc * .35, (1 - io(seg(t, TOUCH + 200, LAND - 300))) * Math.PI * 4, arc * -.12);
    soul.scale.setScalar(size * (1 + arc * .35 + up * .15 * (1 - move)));
    soulShadow(x + z * .12, y - z * .18, CW * size * 1.6, CH * size * 1.45, soul.visible ? Math.max(.1, .6 - z * .25) * end : 0);
    const spread = out(seg(t, TOUCH + 500, RISE + 600)), fold = 1 - seg(t, LAND + 100, LAND + 800);
    wings.forEach(w => { w.g.position.set(x, y - .1, z - .08); w.g.scale.y = size; w.set(spread, spread * fold * .85, Math.sin(clock * 5) * .22); });
    wings[0].g.scale.x = size; wings[1].g.scale.x = -size;
    if (landed > 0 && landed < 1) { shake = Math.max(shake, .07 * (1 - landed)); for (let n = 0; n < 80; n++) { const [a, b, c] = SEEDS[260 + n], g = a * 6.28, r = out(landed) * (.5 + b * 1.7); ps.put(to.x + Math.cos(g) * r, to.y + Math.sin(g) * r * .65, .1 + c * .6, .05 + c * .1, [3, 2.4, 1.1], 1 - landed); } ps.put(to.x, to.y, .05, 3.2 * out(landed), [3, 2.2, .9], (1 - landed) * .5); }
    // ただよう金の砂
    for (let i = 0; i < 60; i++) { const [a, b, c] = SEEDS[340 + i], f = (clock * (.04 + c * .05) + b) % 1; ps.put((a - .5) * 5.8, -4.2 + f * 8.4, .3 + c, .03 + c * .05, [2.4, 1.8, .8], Math.sin(f * Math.PI) * .55 * io(seg(t, 200, 1000)) * end); }
    ps.end();
    pop(t, to.x, to.y);
    st.render(shake);
  });
}
try { main(); } catch (e) { fail(e); }
