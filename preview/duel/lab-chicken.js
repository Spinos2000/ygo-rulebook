// チキンレース（3D・手作り）。夕暮れの荒野に崖が口を開け、赤と青の改造車が左右から向かい合って突っ込む →
// ぎりぎりで急ブレーキ、火花と土煙 → 車体が前のめりになって止まる
import { THREE , LIGHT } from './lab-3d.js';
import { seg, io, out, inn, lerp, SEEDS, FADE_AT, FADE } from './lab-common.js';
import { begin, debris, stage, tex, canvas, mist, V } from './lab-momo.js?v=20261205230933';

const GO = 900, BRAKE = 2200, STOP = 3200;
function flameNumberCanvas(n, color) {
  const c = canvas(256, 128), x = c.getContext('2d'); x.fillStyle = color; x.fillRect(0, 0, 256, 128);
  x.fillStyle = '#ffd24a'; x.beginPath(); x.moveTo(0, 30); for (let i = 0; i < 5; i++) { x.quadraticCurveTo(60 + i * 26, 36 + i * 14, 150 - i * 20, 40 + i * 14); x.quadraticCurveTo(60, 48 + i * 14, 0, 52 + i * 15); } x.lineTo(0, 30); x.fill();
  x.fillStyle = '#fff'; x.beginPath(); x.arc(180, 64, 38, 0, 7); x.fill(); x.fillStyle = '#111'; x.font = 'bold 52px sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(n, 180, 68);
  return c;
}
/** 車（進む向きは +x、上は +z） */
function car(color, n) {
  const g = new THREE.Group(), wheels = [];
  const paint = new THREE.MeshStandardMaterial({ color: 0xffffff, map: tex(flameNumberCanvas(n, color)), metalness: .6, roughness: .22, transparent: true });
  const body = new THREE.MeshStandardMaterial({ color, metalness: .7, roughness: .2, transparent: true });
  const chrome = new THREE.MeshStandardMaterial({ color: 0xe8ecf4, metalness: 1, roughness: .12, transparent: true });
  const glass = new THREE.MeshStandardMaterial({ color: 0x0a1830, metalness: .9, roughness: .05, transparent: true });
  const tire = new THREE.MeshStandardMaterial({ color: 0x14141a, roughness: .9, transparent: true });
  const lamp = new THREE.MeshStandardMaterial({ color: 0xfff6d0, emissive: 0xffe8a0, emissiveIntensity: 2.4, transparent: true });
  const add = (geo, m, x, y, z) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); g.add(o); return o; };
  const side = new THREE.Shape(); [[-.72, .1], [.7, .1], [.76, .22], [.56, .34], [.18, .36], [-.02, .58], [-.42, .58], [-.6, .4], [-.74, .38]].forEach(([x, z], i) => (i ? side.lineTo(x, z) : side.moveTo(x, z)));
  const sh = new THREE.ExtrudeGeometry(side, { depth: .56, bevelEnabled: true, bevelSize: .04, bevelThickness: .04, bevelSegments: 3 }); sh.rotateX(Math.PI / 2); sh.translate(0, .28, 0); add(sh, body, 0, 0, .06);
  for (const y of [.33, -.33]) { const p = add(new THREE.PlaneGeometry(.9, .22), paint, -.05, y, .28); p.rotation.x = y > 0 ? -Math.PI / 2 : Math.PI / 2; if (y > 0) p.scale.x = -1; }
  add(new THREE.BoxGeometry(.34, .5, .17), glass, -.22, 0, .57); add(new THREE.BoxGeometry(.28, .46, .04), body, -.24, 0, .67);
  add(new THREE.BoxGeometry(.08, .68, .04), chrome, -.74, 0, .55); for (const y of [.24, -.24]) add(new THREE.BoxGeometry(.04, .04, .18), chrome, -.72, y, .46);
  add(new THREE.BoxGeometry(.22, .24, .12), chrome, .36, 0, .46); for (let i = -1; i <= 1; i++) add(new THREE.CylinderGeometry(.035, .035, .09, 10), chrome, .36, i * .08, .56).rotation.x = Math.PI / 2;
  add(new THREE.BoxGeometry(.07, .62, .09), chrome, .78, 0, .17);
  for (const y of [.2, -.2]) add(new THREE.SphereGeometry(.055, 14, 10), lamp, .74, y, .26);
  for (const y of [.34, -.34]) add(new THREE.CylinderGeometry(.035, .045, .5, 10), chrome, -.5, y, .13).rotation.z = Math.PI / 2;
  for (const x of [-.46, .46]) for (const y of [.37, -.37]) {
    const w = new THREE.Group(); w.position.set(x, y, .19);
    w.add(new THREE.Mesh(new THREE.CylinderGeometry(.19, .19, .14, 24), tire));
    w.add(new THREE.Mesh(new THREE.CylinderGeometry(.1, .1, .155, 20), chrome));
    for (let i = 0; i < 5; i++) { const s = new THREE.Mesh(new THREE.BoxGeometry(.03, .165, .24), chrome); s.rotation.y = i / 5 * Math.PI; w.add(s); }
    g.add(w); wheels.push(w);
  }
  g.opacity = a => { g.traverse(o => { if (o.material) o.material.opacity = a; }); g.visible = a > 0; };
  return { g, wheels };
}

export function build(ctx) {
  begin(ctx);
  const st = stage(ctx), { scene } = st;
  const dusk = mist(scene, 0x2a0e1a, 0xc8642a);
  // 崖の裂け目（中央を縦に走る）と、ぎざぎざの岩のふち
  const rockM = new THREE.MeshStandardMaterial({ color: 0x7a4a2a, roughness: .9, flatShading: true, transparent: true });
  const voidM = new THREE.MeshBasicMaterial({ color: 0x030106, transparent: true });
  const gap = new THREE.Mesh(new THREE.PlaneGeometry(1.1, 9), voidM); gap.position.z = .07; scene.add(gap);
  const rocks = Array.from({ length: 56 }, (_, i) => { const [a, b, c] = SEEDS[i], s = i % 2 ? 1 : -1, m = new THREE.Mesh(new THREE.DodecahedronGeometry(.13 + c * .15), rockM); m.position.set(s * (.58 + a * .14), -4.2 + (i >> 1) * .31, .08); m.rotation.set(a * 6, b * 6, c * 6); scene.add(m); return m; });
  const red = car('#c0182c', '7'), blue = car('#1648b0', '3'); scene.add(red.g, blue.g); blue.g.rotation.z = Math.PI;
  const ps = st.particles(420), smoke = st.particles(200, false);

  const pop = debris(scene, { at: STOP, shape: 'splinter', colors: [0xd83a30, 0x3060d8, 0xc0c8d0], n: 40 }); // 威力の飛び出し
  const draw = t => {
    const clock = performance.now() / 1000, end = 1 - io(seg(t, FADE_AT, FADE_AT + FADE));
    dusk(.52 * io(seg(t, 0, 800)) * end, clock);
    ps.begin(); smoke.begin();
    let shake = 0;
    const open = out(seg(t, 150, 800));
    gap.scale.x = open; voidM.opacity = .96 * end; rockM.opacity = end * open;
    const enter = out(seg(t, 300, GO)), dash = seg(t, GO, STOP), rev = t < GO ? Math.sin(t / 18) * .025 : 0;
    // 加速 → 急ブレーキで滑って、崖のぎりぎりで止まる
    const d = dash < .62 ? inn(dash / .62) * .7 : .7 + out((dash - .62) / .38) * .3;
    const skid = seg(t, BRAKE, STOP), pitch = Math.sin(seg(t, STOP - 250, STOP + 500) * Math.PI) * .35;
    [[red, -1, .65], [blue, 1, -.65]].forEach(([c, s, y]) => {
      const x = s * lerp(lerp(4.6, 2.9, enter), 1.12, d);
      c.g.opacity(end);
      c.g.position.set(x + rev, y + (skid > 0 && skid < 1 ? Math.sin(t / 40) * .04 : 0), .09);
      c.g.rotation.x = -.92; c.g.rotation.y = s * -pitch * .6;
      c.g.scale.setScalar(1.45);
      const spin = d * 60 + (t < GO ? t / 30 : 0);
      if (skid <= 0) c.wheels.forEach(w => { w.rotation.y = spin; });
      // 排気の炎
      const burn = (t < GO ? .5 : 1 - skid) * enter * end;
      for (let n = 0; n < 14; n++) { const [a, b, cc] = SEEDS[100 + n]; const f = (clock * (3 + cc) + a) % 1; ps.put(x + s * (.8 + f * .7), y + (b - .5) * .5, .25, .2 * (1 - f), f < .4 ? [3, 2.2, .8] : [2.6, .8, .2], burn * (1 - f)); }
      // ブレーキの火花と土煙
      if (skid > 0) {
        for (let n = 0; n < 50; n++) { const [a, b, cc] = SEEDS[(n + (s > 0 ? 60 : 0) + 140) % 400], f = (clock * (2.4 + cc * 2) + a) % 1; if (skid < 1) ps.put(x + s * (.4 + f * (.6 + b)), y + (n % 2 ? .4 : -.4) + (b - .5) * .3 * f, .1 + Math.sin(f * Math.PI) * cc * .6, .05 + cc * .05, [3, 2, .6], (1 - f) * (1 - skid * .5)); }
        for (let n = 0; n < 40; n++) { const [a, b, cc, dd] = SEEDS[(n + (s > 0 ? 40 : 0) + 240) % 400], age = seg(t, BRAKE + a * 800, BRAKE + a * 800 + 1500); if (age > 0 && age < 1) smoke.put(x + s * (.5 + a * 1.4 + age * b), y + (cc - .5) * 1.1, .2 + age * .8, .35 + age * (.6 + dd), [.62, .42, .26], .5 * (1 - age) * end); }
      }
    });
    if (t > BRAKE && t < STOP + 200) shake = .045 * (1 - seg(t, BRAKE, STOP + 200));
    // 向かい合う間の緊張の火花と、落ちていく小石
    const clash = seg(t, STOP, STOP + 500);
    if (clash > 0 && clash < 1) { shake = Math.max(shake, .08 * (1 - clash)); for (let n = 0; n < 70; n++) { const [a, b] = SEEDS[n + 20], g = a * 6.28, r = out(clash) * (.2 + b * 1.6); ps.put(Math.cos(g) * r, Math.sin(g) * r, .5, .06 + b * .08, [3, 2.4, 1], 1 - clash); } }
    for (let n = 0; n < 16; n++) { const [a, b, c] = SEEDS[n + 320], f = (clock * (.5 + c * .5) + a) % 1; ps.put((b - .5) * .9 * (1 - f * .6), (c - .5) * 7, .1 - f * .05, .09 * (1 - f), [.9, .6, .35], open * end * (1 - f)); }
    ps.end(); smoke.end();
    pop(t, 0, 0);
    st.render(shake);
  };
  return { ratio: LIGHT ? 1 : 1.75, layout: st.layout, draw, end: FADE_AT + FADE };
}
