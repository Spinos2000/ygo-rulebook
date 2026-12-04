// エネミーコントローラー（3D）。赤黒い闇に赤い稲妻の亀裂 → 立体のコントローラーが手元にせり上がる → コードがニョロニョロ伸びて相手につながる
// → 電気が流れてカードとコントローラーが震える → 表示形式が変わる／奪う（「もう一度」を押すと交互）。カードの絵は貼らず、形で作る
import { THREE } from './lab-3d.js';
import { seg, io, out, lerp, SEEDS, FADE_AT, FADE, run, fail } from './lab-common.js';
import { debris, stage, tex, canvas, makeCard, shadow, V, CW, CH, FEATHER, cardFace, cardBack, table, at3d, rectIn, movingCards } from './lab-momo.js?v=20261204193927';

const CORD0 = 1150, CORD1 = 2500, ACT = 3800;

/** 赤黒い闇と、放射状に走る赤い稲妻のような亀裂 */
function hell(scene) {
  const u = { time: { value: 0 }, alpha: { value: 0 } };
  const m = new THREE.Mesh(new THREE.PlaneGeometry(14, 18, 110, 140), new THREE.ShaderMaterial({ uniforms: u, transparent: true, depthWrite: false,
    // 亀裂の筋が盛り上がり、間はくぼむ（奥へ沈める形なので札は隠れない）
    vertexShader: `varying vec2 p; varying float lit; uniform float time;
      float hash(vec2 p){ vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
      float noise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(hash(i), hash(i + vec2(1,0)), f.x), mix(hash(i + vec2(0,1)), hash(i + vec2(1,1)), f.x), f.y); }
      float height(vec2 p){ vec2 q = p - vec2(0., .4); float r = length(q), a = atan(q.y, q.x); vec2 ring = vec2(cos(a), sin(a));
        float w = noise(vec2(r * 2.6 - time * .8, a * 3.)) * .42; float v = noise((ring + w * vec2(-ring.y, ring.x)) * 4.2 + 7.);
        return pow(max(0., 1. - abs(v - .5) * 3.2), 2.) * .6 + noise(q * .9 + time * .15) * .4; }
      void main(){ p = position.xy; float h = height(p); lit = clamp(1. + (height(p + vec2(.25, 0.)) - height(p + vec2(0., .25))) * 2.4, .45, 1.8);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position.xy, -(1. - h) * 1.8, 1.); }`,
    fragmentShader: `varying vec2 p; varying float lit; uniform float time, alpha;
      float hash(vec2 p){ vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
      float noise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(hash(i), hash(i + vec2(1,0)), f.x), mix(hash(i + vec2(0,1)), hash(i + vec2(1,1)), f.x), f.y); }
      void main(){
        vec2 q = p - vec2(0., .4); float r = length(q), a = atan(q.y, q.x);
        vec2 ring = vec2(cos(a), sin(a));
        float n = noise(q * .9 + time * .15) * .6 + noise(q * 2.4 - time * .2) * .4;
        vec3 c = mix(vec3(.11,.001,.004), vec3(.004,0.,.004), smoothstep(.3, 5.2, r + n * 1.6));
        c += vec3(.035,.0,.025) * smoothstep(.45, .85, noise(q * .7 - time * .1));
        // 亀裂：角度の雑音の細い尾根を、半径に沿ってねじる
        float w = noise(vec2(r * 2.6 - time * .8, a * 3.)) * .42 + noise(vec2(r * 7., a * 9. + time)) * .12;
        float v = noise((ring + w * vec2(-ring.y, ring.x)) * 4.2 + 7.);
        float bolt = pow(max(0., 1. - abs(v - .5) * 9.), 4.), glow = pow(max(0., 1. - abs(v - .5) * 3.2), 3.);
        float flick = .65 + .35 * sin(time * 17. + v * 30. + a * 5.);
        c += (vec3(.85,.04,.02) * bolt + vec3(.09,.0,.004) * glow) * flick * smoothstep(.15, .9, r) * smoothstep(7., 2., r);
        ${FEATHER}
        gl_FragColor = vec4(c * lit, alpha * feather);
      }` }));
  m.position.z = .04; m.renderOrder = 1; scene.add(m);
  return (a, t) => { u.alpha.value = a; u.time.value = t; m.visible = a > 0; };
}

const shape = pts => { const s = new THREE.Shape(); pts.forEach(([x, y], i) => (i ? s.lineTo(x, y) : s.moveTo(x, y))); s.closePath(); return s; };
const slab = (s, d, bevel, m) => new THREE.Mesh(new THREE.ExtrudeGeometry(s, { depth: d, bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 3 }), m);

/** 立体のコントローラー（幅およそ3.4）：紫のふちと角、黄色い面、黒い4つのボタン、赤緑青の丸ボタン、下の牙 */
function buildPad() {
  const g = new THREE.Group();
  const std = (color, o) => new THREE.MeshStandardMaterial({ color, metalness: .35, roughness: .28, transparent: true, ...o });
  const purple = std(0x3a2490), yellow = std(0xd89420, { metalness: .15, roughness: .55 }), black = std(0x0a0a10, { metalness: .6, roughness: .12 });
  const metal = std(0xd8d8e6, { metalness: 1, roughness: .2 }), brass = std(0x7a5410, { metalness: 1, roughness: .35 });
  const half = [[0, -.4], [.24, -.42], [.6, -.26], [.96, -.46], [1.46, -.3], [1.6, .1], [1.22, .46], [.7, .52], [.34, .34]];
  const outline = [...half, [0, .34], ...half.slice(1).reverse().map(([x, y]) => [-x, y])];
  const body = slab(shape(outline), .2, .07, purple); body.position.z = -.1; g.add(body);
  const face = slab(shape(outline.map(([x, y]) => [x * .86, y * .76 + .01])), .07, .035, yellow); face.position.z = .15; g.add(face);
  for (const d of [-1, 1]) {
    // 上の角と、下の牙（円すいを先細りに）
    const horn = (x, y, len, r, ang) => { const base = new THREE.Mesh(new THREE.CylinderGeometry(r * 1.15, r * 1.25, .09, 20), purple), c = new THREE.Mesh(new THREE.ConeGeometry(r, len, 20), metal), h = new THREE.Group(); c.position.y = len / 2; h.add(base, c); h.position.set(x * d, y, .02); h.rotation.z = ang * d; g.add(h); };
    horn(.86, .46, .46, .14, -.5);
    horn(1.14, -.36, .68, .17, Math.PI + .24);
  }
  const button = (x, y, r, m, label) => {
    const hole = new THREE.Mesh(new THREE.TorusGeometry(r * 1.08, r * .16, 10, 32), brass); hole.position.set(x, y, .27); g.add(hole);
    const b = new THREE.Mesh(new THREE.SphereGeometry(r, 28, 18, 0, Math.PI * 2, 0, Math.PI / 2), m); b.rotation.x = Math.PI / 2; b.scale.y = .85; b.position.set(x, y, .26); g.add(b);
    let l = null;
    if (label) { const c = canvas(64, 64), cx = c.getContext('2d'); cx.fillStyle = '#ffe9a0'; cx.font = 'bold 46px sans-serif'; cx.textAlign = 'center'; cx.textBaseline = 'middle'; cx.fillText(label, 32, 35); l = new THREE.Mesh(new THREE.PlaneGeometry(r * 1.2, r * 1.2), new THREE.MeshBasicMaterial({ map: tex(c), transparent: true, depthWrite: false })); l.position.set(x, y, .26 + r * .87); g.add(l); }
    return z => { b.position.z = .26 - z; if (l) l.position.z = .26 + r * .87 - z; };
  };
  const keys = [[-.78, .2], [-.98, .0], [-.58, .0], [-.78, -.2]].map(([x, y]) => button(x, y, .115, black));
  keys.push(button(.58, .2, .13, std(0xc01828), 'A'), button(.8, .01, .13, std(0x2a9a34), 'B'), button(1.02, -.18, .13, std(0x2050c0), 'C'));
  button(.14, -.22, .085, std(0x3a66c8));
  const port = new THREE.Mesh(new THREE.CylinderGeometry(.09, .11, .18, 16), black); port.position.set(0, .45, .02); g.add(port);
  g.opacity = a => { g.traverse(o => { if (o.material) o.material.opacity = a; }); g.visible = a > 0; };
  return { g, keys };
}

function main() {
  const st = stage(), { scene } = st;
  const bg = hell(scene);
  const back = tex(cardBack());
  const real = movingCards()[0];
  const aim = real || (table && table.fx3dChosen && table.fx3dChosen()); // 対象の本当の札（分からなければ裏向き）
  const card = makeCard(aim && aim.code ? tex(cardFace(aim.code)) : table ? back : tex(cardFace('4983')), back); scene.add(card);
  const cardShadow = shadow(scene, st.dot), padShadow = shadow(scene, st.dot);
  const pad = buildPad(); scene.add(pad.g);
  const cordMat = new THREE.MeshStandardMaterial({ color: 0x15131c, metalness: .7, roughness: .3, transparent: true });
  const cord = new THREE.Mesh(new THREE.BufferGeometry(), cordMat); cord.frustumCulled = false; scene.add(cord);
  const plug = new THREE.Group();
  plug.add(new THREE.Mesh(new THREE.BoxGeometry(.19, .26, .13), cordMat));
  for (const x of [-.05, .05]) { const pin = new THREE.Mesh(new THREE.BoxGeometry(.035, .14, .02), new THREE.MeshStandardMaterial({ color: 0xe0e0ea, metalness: 1, roughness: .2, transparent: true })); pin.position.set(x, .2, 0); plug.add(pin); }
  scene.add(plug);
  const bolts = Array.from({ length: 7 }, () => { const l = new THREE.Line(new THREE.BufferGeometry().setFromPoints(Array.from({ length: 6 }, () => V(0, 0, 0))), new THREE.LineBasicMaterial({ color: new THREE.Color(.7, 1.5, 2.8), transparent: true, blending: THREE.AdditiveBlending })); l.frustumCulled = false; scene.add(l); return l; });
  const ps = st.particles(360);
  let steal = new URLSearchParams(location.search).get('mode') === 'steal';
  document.getElementById('again').addEventListener('click', () => { steal = !steal; });
  const say = document.getElementById('say');
  const PAD = { x: 0, y: -2.7 }, FROM = { x: .7, y: 1.7 }, TO = { x: -.7, y: -.5 };

  // 卓で使った時：本物の対象の場所から始めて、結果（奪う／表示形式の変更）の場所と向きで終わる
  let size = 1.12, startTurn = 0, endTurn = Math.PI / 2;
  if (real) {
    const p = at3d(real.rect), now = real.card;
    if (p) { FROM.x = p.x; FROM.y = p.y; size = (real.side ? p.h : p.w) / CW; }
    steal = now.controller === 0;
    const z = steal ? at3d(rectIn(`#board [data-zone="0:mz:${now.index}"]`)) : null; if (z) { TO.x = z.x; TO.y = z.y; }
    startTurn = real.side ? Math.PI / 2 : 0; endTurn = now.position === 'def' ? Math.PI / 2 : 0;
  }
  const pop = debris(scene, { at: CORD1, shape: 'splinter', colors: [0xff3040, 0x6080ff, 0xf0d040], glow: .5, size: .11 }); // 威力の飛び出し
  run(t => {
    const clock = performance.now() / 1000, end = 1 - io(seg(t, FADE_AT, FADE_AT + FADE));
    bg(.86 * io(seg(t, 0, 800)) * end, clock);
    ps.begin();
    const zap = seg(t, CORD1, CORD1 + 150) * (1 - seg(t, ACT, ACT + 200)), jx = Math.sin(t / 13) * .028 * zap, jy = Math.cos(t / 11) * .022 * zap;
    let shake = .012 * zap;
    // コントローラー：手元の下からせり上がる
    const up = out(seg(t, 150, 850)), bounce = t > 850 ? Math.abs(Math.sin((t - 850) / 110)) * .16 * Math.max(0, 1 - (t - 850) / 450) : 0;
    const py = lerp(-6.4, PAD.y, up) + bounce;
    pad.g.opacity(end);
    pad.g.position.set(PAD.x + jx, py + jy, .75 + Math.sin(clock * 2) * .03);
    pad.g.rotation.set(-.42 + (1 - up) * 1.2 + Math.sin(clock * 1.3) * .05, Math.sin(clock * .9) * .16, jx);
    pad.g.scale.setScalar(Math.min(1.12, 1));
    // コマンドを打つように、ボタンが順に沈む
    const n = Math.floor((t - CORD1) / 180);
    pad.keys.forEach((press, i) => press(n === i && t < ACT ? .09 : 0));
    padShadow(PAD.x + .15, py - .3, 4, 1.8, .55 * end * up);

    // 相手のカード
    const act = seg(t, ACT, ACT + 900), e = io(act);
    let cx = FROM.x, cy = FROM.y, cz = .1, rz = startTurn;
    if (steal) { cx = lerp(FROM.x, TO.x, e); cy = lerp(FROM.y, TO.y, e); cz += Math.sin(act * Math.PI) * 1.4; rz = lerp(startTurn, real ? endTurn : 0, e) + Math.sin(act * Math.PI * 3) * .18 * (1 - act); }
    else { rz = lerp(startTurn, endTurn, out(seg(t, ACT, ACT + 500))) + (act > 0 && act < 1 ? Math.sin(act * Math.PI * 3) * .16 * (1 - act) : 0); cz += Math.sin(seg(t, ACT, ACT + 500) * Math.PI) * .5; }
    cx -= jx * 1.4; cy += jy * 1.4;
    card.opacity(io(seg(t, 0, 400)) * end);
    card.position.set(cx, cy, cz); card.rotation.set(0, Math.sin(act * Math.PI) * .5, rz); card.scale.setScalar(size);
    cardShadow(cx + cz * .12, cy - cz * .16, CW * 1.7, CH * 1.45, .55 * end);

    // コード：つなぎ口から先が出て、うねりながら伸びる
    const grow = io(seg(t, CORD0, CORD1));
    cord.visible = plug.visible = grow > 0 && end > 0;
    cordMat.opacity = end; plug.children.forEach(m => { m.material.opacity = end; });
    let path = null;
    if (grow > 0) {
      const a = V(pad.g.position.x, py + .52, .8), z = V(cx, cy - CH * .45, cz + .08), d = z.clone().sub(a), side = V(-d.y, d.x, 0).normalize();
      const pts = Array.from({ length: 28 }, (_, i) => {
        const v = i / 27 * grow, amp = Math.sin(v * Math.PI) * .55, wig = Math.sin(v * 12 - clock * 6) * amp + Math.sin(v * 5 + clock * 4) * amp * .45;
        return a.clone().addScaledVector(d, v).addScaledVector(side, wig).add(V(0, 0, Math.sin(v * Math.PI) * .9 + Math.sin(v * 9 + clock * 5) * .18));
      });
      path = new THREE.CatmullRomCurve3(pts);
      cord.geometry.dispose(); cord.geometry = new THREE.TubeGeometry(path, 90, .055, 8);
      const tip = path.getPoint(1), dir = path.getTangent(1);
      plug.position.copy(tip); plug.quaternion.setFromUnitVectors(V(0, 1, 0), dir);
    }
    // 電気：コードを走る火花と、カードを包む稲妻
    const live = seg(t, CORD1, CORD1 + 120) * (1 - seg(t, ACT + 400, ACT + 700));
    if (live > 0 && path) {
      for (let k = 0; k < 4; k++) { const v = (clock * 2.2 + k / 4) % 1, p = path.getPoint(v); ps.put(p.x, p.y, p.z + .1, .2, [.5, 1.3, 3], live); for (let m = 1; m < 5; m++) { const q = path.getPoint(Math.max(0, v - m * .025)); ps.put(q.x, q.y, q.z + .1, .11, [.4, 1, 2.6], live * .7 * (1 - m / 5)); } }
      ps.put(cx, cy, cz + .2, 1.9, [.1, .3, 1.1], .3 * live);
    }
    const step = Math.floor(t / 55);
    bolts.forEach((l, i) => {
      l.visible = live > 0;
      if (!l.visible) return;
      const pos = l.geometry.attributes.position;
      let [a, b] = SEEDS[(i * 13 + step * 7) % 400], x = cx + (a - .5) * CW * 1.4, y = cy + (b - .5) * CH * 1.4;
      for (let k = 0; k < 6; k++) { const [c, d] = SEEDS[(i * 29 + step * 11 + k) % 400]; pos.setXYZ(k, x, y, cz + .16); x += (c - .5) * .55; y += (d - .5) * .55; }
      pos.needsUpdate = true; l.material.opacity = live;
    });
    // 命令が通った瞬間
    const hit = seg(t, ACT, ACT + 600);
    if (hit > 0 && hit < 1) { shake = Math.max(shake, .08 * (1 - hit)); for (let k = 0; k < 90; k++) { const [a, b, c] = SEEDS[k + 60], g = a * 6.28, r = out(hit) * (.4 + b * 2); ps.put(FROM.x + Math.cos(g) * r, FROM.y + Math.sin(g) * r, .2 + c, .06 + c * .1, k % 2 ? [3.4, .5, .3] : [1.4, 2.4, 3.6], 1 - hit); } }
    if (steal) { const land = seg(t, ACT + 900, ACT + 1300); if (land > 0 && land < 1) { shake = Math.max(shake, .05 * (1 - land)); for (let k = 0; k < 30; k++) { const [a, b] = SEEDS[k + 200], g = a * 6.28, r = out(land) * (.5 + b); ps.put(TO.x + Math.cos(g) * r, TO.y + Math.sin(g) * r * .6, .15, .1, [3, 1, .8], 1 - land); } } }
    // 赤い火の粉
    for (let k = 0; k < 80; k++) { const [a, b, c] = SEEDS[k + 300], f = (clock * (.06 + c * .1) + b) % 1; ps.put((a - .5) * 6 + Math.sin(clock * 2 + k) * .15, -4.4 + f * 8.8, .3 + c, .03 + c * .06, [1.6, .22, .08], Math.sin(f * Math.PI) * .75 * io(seg(t, 200, 900)) * end); }
    ps.end();
    say.textContent = steal ? '奪う（「もう一度」で表示形式の変更）' : '表示形式の変更（「もう一度」で奪う）';
    pop(t, 0, 1);
    st.render(shake);
  });
}
try { main(); } catch (e) { fail(e); }
