// ディメンション・マジック（段階①アニメーション。効果音・BGMは次の段階）。傾く卓の見本 lab-45.html?card=dimension で使う。
// 流れ：①発動すると赤と青の奇妙な空間になる ②リリースする自分の魔法使い・特殊召喚する手札の魔法使い・破壊する相手モンスターをタップで選ぶ（選ぶまで止まる）
//      ③魔法使いの下から、開いた金の棺が地面から現れる ④棺が上がりきると、札が中へ入る ⑤棺が思いきり閉まり、背後から鎖がクロスに巻かれる
//      ⑥少し間をあけて棺が震え、すき間から光が漏れ、鎖が弾ける。中から手札の魔法使いが特殊召喚される
//      ⑦相手のモンスターが棺に引きずり込まれ、鎖が巻かれ、ガラスのように割れる →（使った札は墓地へ）
// 6素材：メイン背景＝赤と青の奇妙な空間／背景エフェクト＝赤と青の揺らぎ・棺のすき間から漏れる光／メインオブジェクト＝金の棺（開く・閉まる・震える）
//      ／メインオブジェクトエフェクト＝棺の足もとの土ぼこりとすき間からの光／サブオブジェクト＝クロスに巻かれる鎖（立体の輪）
//      ／メインエフェクト＝鎖が弾ける瞬間・ガラスのように割れる破片・画面の揺れ
// 座標：盤の面が XY、上（高さ）が z（卓ごと傾けるのは土台）。長さ1＝盤の札の横幅（約0.7）。棺は盤の上に立ち、前（見る人の側）が −y
import { THREE, LIGHT } from './lab-3d.js';
import { seg, io, out, inn, lerp } from './lab-common.js';
import { begin, stage, tex, makeCard, CW, CH, cardBack, at3d, V } from './lab-momo.js?v=20261205230933';

const H = n => { const v = Math.sin(n * 91.73 + 7.1) * 43758.5453; return v - Math.floor(v); };
const TAU = Math.PI * 2, CR = CH / CW, PI2 = Math.PI / 2;

// 時刻（ms）。0＝発動モーションの後。HOLD で止まって3つ選ぶのを待つ（選んだ時刻が基準 P になる…ではなく、選ぶまで HOLD で止まり、以後はこの時刻のまま進む）
const HOLD = 1500;
const T = {
  LIFT1: HOLD + 150, LIFT1_END: HOLD + 1050,   // 札が地面から立ち上がる
  RISE1: HOLD + 500, RISE1_END: HOLD + 1700,   // 棺が地面から上がる（扉は開いている）
  HFLY: HOLD + 1500, HFLY_END: HOLD + 2700,    // 手札の魔法使いが棺の裏へ
  ENTER: HOLD + 1750, ENTER_END: HOLD + 2400,  // 札が棺の中へ
  SHUT: HOLD + 2550, SHUT_END: HOLD + 2800,    // 棺が思いきり閉まる
  WRAP: HOLD + 2950, WRAP_END: HOLD + 4000,    // 鎖がクロスに巻かれる
  LEAK: HOLD + 5000, BURST: HOLD + 6600,       // 震えて光が漏れる → 鎖が弾ける
  EMERGE: HOLD + 6700, EMERGE_END: HOLD + 7900, // 手札の魔法使いが棺から出て、マスに降りる
  SINK1: HOLD + 7400, SINK1_END: HOLD + 8200,  // 棺は地面へ沈む
  LIFT2: HOLD + 7800, LIFT2_END: HOLD + 8700, RISE2: HOLD + 8000, RISE2_END: HOLD + 9000, // 相手のモンスターの下から棺が現れる
  PULL: HOLD + 9100, PULL_END: HOLD + 9900,    // 鎖で棺へ引きずり込む
  SHUT2: HOLD + 10050, SHUT2_END: HOLD + 10300,
  WRAP2: HOLD + 10450, WRAP2_END: HOLD + 11250,
  GLASS: HOLD + 11700, SHATTER: HOLD + 12100,  // ガラスのようになって、割れる
  CASTGO: HOLD + 12400, CASTGO_END: HOLD + 13350, END: HOLD + 13900,
};

/* ---------- 赤と青の奇妙な空間（メイン背景。下の描画面） ---------- */
function space(scene) {
  const u = { time: { value: 0 }, alpha: { value: 0 }, flash: { value: 0 }, p1: { value: new THREE.Vector2(99, 99) }, p2: { value: new THREE.Vector2(99, 99) }, g1: { value: 0 }, g2: { value: 0 }, pulse: { value: 0 } };
  const m = new THREE.Mesh(new THREE.PlaneGeometry(34, 42, LIGHT ? 56 : 96, LIGHT ? 70 : 120), new THREE.ShaderMaterial({ uniforms: u, transparent: true, depthWrite: false,
    vertexShader: `varying vec3 c; uniform float time, flash, g1, g2, pulse; uniform vec2 p1, p2;
      float hash(vec2 p){ vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
      float noise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(hash(i), hash(i + vec2(1,0)), f.x), mix(hash(i + vec2(0,1)), hash(i + vec2(1,1)), f.x), f.y); }
      float fbm(vec2 p){ return noise(p) * .55 + noise(p * 2.1 + 7.) * .3 + noise(p * 4.3 - 3.) * .15; }
      void main(){ vec2 q = position.xy;
        vec2 w = vec2(fbm(q * .32 + vec2(time * .09, 0.)), fbm(q * .32 + vec2(5., time * .075)));
        float n = fbm(q * .26 + w * 1.7 + vec2(0., time * .05));
        float rb = smoothstep(.28, .72, n + sin(q.x * .42 + q.y * .31 + time * .22) * .14);
        float body = .3 + .7 * smoothstep(.15, .85, fbm(q * .55 + w * 1.2));
        vec3 red = vec3(1., .035, .1), blue = vec3(.05, .2, 1.15);
        c = mix(red, blue, rb) * body * (.62 + pulse * .5) + vec3(.025, 0., .06);
        c += vec3(.55, .12, .9) * exp(-pow((rb - .5) * 4.2, 2.)) * .28;
        vec2 d1 = q - p1, d2 = q - p2;
        c += vec3(1.5, 1., 1.7) * (g1 * exp(-dot(d1, d1) / 2.6) + g2 * exp(-dot(d2, d2) / 2.6));
        c *= 1. + flash * 1.6;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(q, -(1. - n) * 1.5 - .25, 1.); }`,
    fragmentShader: 'varying vec3 c; uniform float alpha; void main(){ gl_FragColor = vec4(c, alpha); }' }));
  m.renderOrder = -3; m.frustumCulled = false; scene.add(m);
  return { m, u };
}

/* ---------- 選べる札の縁（厚みのある立体の枠）。単位は札の幅＝1 ---------- */
function frames(scene, count, color, emissive) {
  const rrect = (hw, hh, r, p) => {
    p.moveTo(-hw + r, -hh); p.lineTo(hw - r, -hh); p.absarc(hw - r, -hh + r, r, -PI2, 0); p.lineTo(hw, hh - r); p.absarc(hw - r, hh - r, r, 0, PI2);
    p.lineTo(-hw + r, hh); p.absarc(-hw + r, hh - r, r, PI2, Math.PI); p.lineTo(-hw, -hh + r); p.absarc(-hw + r, -hh + r, r, Math.PI, Math.PI * 1.5); return p;
  };
  const shape = rrect(.555, CR / 2 + .055, .11, new THREE.Shape());
  shape.holes.push(rrect(.51, CR / 2 + .01, .07, new THREE.Path()));
  const geo = new THREE.ExtrudeGeometry(shape, { depth: .05, bevelThickness: .025, bevelSize: .02, bevelSegments: 2, curveSegments: 6 });
  const mat = new THREE.MeshStandardMaterial({ color, metalness: .45, roughness: .22, emissive, emissiveIntensity: 1, transparent: true });
  const list = Array.from({ length: count }, () => { const f = new THREE.Mesh(geo, mat); f.renderOrder = 3.42; f.frustumCulled = false; f.visible = false; scene.add(f); return f; });
  return (i, at, w, k, clock) => {
    const f = list[i]; f.visible = k > .004; if (!f.visible) return;
    const size = w * (1 + .14 * (1 - k)), beat = .5 + .5 * Math.sin(clock * 5);
    f.position.set(at.x, at.y, .075); f.scale.set(size, size, w); mat.opacity = k; mat.emissiveIntensity = .55 + .4 * beat;
  };
}

/* ---------- 砕ける破片 ---------- */
/** 多角形（反時計回り）に厚みを付ける。面の組：0＝上、1＝下、2＝割れ口。中心は原点 */
function prism(poly, t, scaleUv = 1) {
  const cx = poly.reduce((s, p) => s + p[0], 0) / poly.length, cy = poly.reduce((s, p) => s + p[1], 0) / poly.length;
  const pos = [], uv = [], g = new THREE.BufferGeometry(), v = (p, z, u, w) => { pos.push(p[0] - cx, p[1] - cy, z); uv.push(u, w); };
  let start = 0; const group = m => { const n = pos.length / 3; g.addGroup(start, n - start, m); start = n; };
  for (let i = 1; i < poly.length - 1; i++) for (const p of [poly[0], poly[i], poly[i + 1]]) v(p, t / 2, p[0] / scaleUv + .5, p[1] / (CR * scaleUv) + .5); group(0);
  for (let i = 1; i < poly.length - 1; i++) for (const p of [poly[0], poly[i + 1], poly[i]]) v(p, -t / 2, .5 - p[0] / scaleUv, p[1] / (CR * scaleUv) + .5); group(1);
  for (let i = 0; i < poly.length; i++) { const a = poly[i], b = poly[(i + 1) % poly.length]; for (const [p, z] of [[a, t / 2], [a, -t / 2], [b, -t / 2], [a, t / 2], [b, -t / 2], [b, t / 2]]) v(p, z, 0, 0); } group(2);
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.computeVertexNormals();
  return { geo: g, cx, cy };
}
/** 札の破片の形（18枚。全部合わせると元の札） */
function cardShapes() {
  const NX = 3, NY = 3, pts = [];
  for (let j = 0; j <= NY; j++) for (let i = 0; i <= NX; i++) {
    const inx = i > 0 && i < NX, iny = j > 0 && j < NY, k = j * 7 + i;
    pts.push([i / NX - .5 + (inx ? (H(k + 3) - .5) * .17 : 0), (j / NY - .5) * CR + (iny ? (H(k + 31) - .5) * .17 : 0)]);
  }
  const P = (i, j) => pts[j * (NX + 1) + i], list = [];
  for (let j = 0; j < NY; j++) for (let i = 0; i < NX; i++) {
    const q = [P(i, j), P(i + 1, j), P(i + 1, j + 1), P(i, j + 1)];
    if ((i + j) % 2) list.push([q[0], q[1], q[2]], [q[0], q[2], q[3]]); else list.push([q[0], q[1], q[3]], [q[1], q[2], q[3]]);
  }
  return list;
}

/* ---------- 金の棺（前が +z、長い向きが +y。扉は左右の2枚） ---------- */
const OUTLINE = [[-.28, 1.15], [.28, 1.15], [.7, .45], [.34, -1.2], [-.34, -1.2], [-.7, .45]];
const edgeX = y => (y > .45 ? lerp(.7, .28, (y - .45) / .7) : lerp(.34, .7, (y + 1.2) / 1.65));
const CHAINS = [   // 4本の鎖：×の斜め2本と、胴をまわる2本（背後から回り込み、前で棺に沿う）
  [[-1.05, -1.2, -.5], [-.88, -.85, .0], [-.52, -.45, .5], [0, .12, .56], [.52, .7, .5], [.88, 1.06, .0], [1.05, 1.4, -.5]],
  [[1.05, -1.2, -.5], [.88, -.85, .0], [.52, -.45, .5], [0, .12, .56], [-.52, .7, .5], [-.88, 1.06, .0], [-1.05, 1.4, -.5]],
  [[-.98, .8, -.5], [-.66, .8, .05], [-.32, .8, .52], [.32, .8, .52], [.66, .8, .05], [.98, .8, -.5]],
  [[-.9, -.52, -.5], [-.62, -.52, .05], [-.32, -.52, .52], [.32, -.52, .52], [.62, -.52, .05], [.9, -.52, -.5]],
];
function makeRig(scene, clip) {
  const holder = new THREE.Group(), rig = new THREE.Group(); rig.rotation.x = PI2; holder.add(rig); scene.add(holder);
  const mats = [];
  const mat = o => { const m = new THREE.MeshStandardMaterial({ ...o, clippingPlanes: [clip] }); mats.push(m); return m; };
  const body = mat({ color: 0xc89a34, metalness: 1, roughness: .3 }), plate = mat({ color: 0xe8b94c, metalness: 1, roughness: .26 }), velvet = mat({ color: 0x4a0a18, roughness: .85, emissive: 0x16020a, emissiveIntensity: .5 });
  const trim = mat({ color: 0xf2cf72, metalness: 1, roughness: .2 });
  const gemR = mat({ color: 0x300308, emissive: 0xff2040, emissiveIntensity: 1.6, roughness: .2 }), gemB = mat({ color: 0x030830, emissive: 0x2a60ff, emissiveIntensity: 1.6, roughness: .2 });
  const shape = pts => { const s = new THREE.Shape(); pts.forEach(([x, y], i) => (i ? s.lineTo(x, y) : s.moveTo(x, y))); s.closePath(); return s; };
  const ext = (s, d, m, z, bevel = .025) => { const o = new THREE.Mesh(new THREE.ExtrudeGeometry(s, { depth: d, bevelEnabled: true, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 2 }), m); o.position.z = z; rig.add(o); return o; };
  const rim = (pts, z, parent) => { const o = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map(([x, y]) => V(x, y, 0)), true, 'catmullrom', .02), 120, .03, 8, true), trim); o.position.z = z; (parent || rig).add(o); return o; };
  // 胴：中が空いた枠（奥行き .5）と、奥の板、中の赤い内張り
  const wall = shape(OUTLINE); wall.holes.push(new THREE.Path(OUTLINE.map(([x, y]) => new THREE.Vector2(x * .86, y * .91 - .02))));
  ext(wall, .5, body, -.3); ext(shape(OUTLINE), .05, body, -.36);
  ext(shape(OUTLINE.map(([x, y]) => [x * .84, y * .89 - .02])), .02, velvet, -.3, .005);
  rim(OUTLINE, .2);
  // 扉：左右の2枚（外のふちが蝶番）。閉じると前面になる
  const doors = [-1, 1].map(s => {
    const pivot = new THREE.Group(); pivot.position.set(s * .7, 0, .2);
    const half = (s < 0 ? [[-.28, 1.15], [0, 1.15], [0, -1.2], [-.34, -1.2], [-.7, .45]] : [[0, 1.15], [.28, 1.15], [.7, .45], [.34, -1.2], [0, -1.2]]).map(([x, y]) => [x - s * .7, y]);
    const slab = new THREE.Mesh(new THREE.ExtrudeGeometry(shape(half), { depth: .07, bevelEnabled: true, bevelSize: .025, bevelThickness: .025, bevelSegments: 2 }), plate); pivot.add(slab);
    rim(half, .1, pivot);
    const add = (geo, m, x, y, z) => { const o = new THREE.Mesh(geo, m); o.position.set(x - s * .7, y, z); pivot.add(o); return o; };
    add(new THREE.BoxGeometry(.05, 1.9, .05), trim, s * .03, -.05, .1);
    add(new THREE.OctahedronGeometry(.085, 1), s < 0 ? gemB : gemR, s * .27, .62, .14).scale.z = .65;
    add(new THREE.TorusGeometry(.115, .02, 8, 28), trim, s * .27, .62, .12);
    for (const [x, y] of [[.18, 1.0], [.46, .46], [.26, -1.0], [.14, -.45]]) add(new THREE.SphereGeometry(.04, 12, 10), trim, s * x, y, .11);
    for (const k of [0, 1, 2]) add(new THREE.TorusGeometry(.12 + k * .05, .013, 6, 20, Math.PI * .7), trim, s * .25, -.3 - k * .13, .1).rotation.z = s < 0 ? 2.4 : -.5;
    rig.add(pivot); return { pivot, s };
  });
  // 鎖（立体の輪を1本のInstancedMeshで）。輪の位置は棺の座標
  const steel = new THREE.MeshStandardMaterial({ color: 0xd4dcec, metalness: 1, roughness: .3, clippingPlanes: [clip] }); mats.push(steel);
  const linkGeo = new THREE.TorusGeometry(.07, .024, 8, 16), curves = CHAINS.map(p => new THREE.CatmullRomCurve3(p.map(([x, y, z]) => V(x, y, z)))), counts = curves.map(c => Math.floor(c.getLength() / .1));
  const total = counts.reduce((a, b) => a + b, 0), links = new THREE.InstancedMesh(linkGeo, steel, total); links.frustumCulled = false; links.count = 0; rig.add(links);
  const q = new THREE.Quaternion(), tw = new THREE.Quaternion(), pos = new THREE.Vector3(), sc = new THREE.Vector3(), m4 = new THREE.Matrix4(), X = V(1, 0, 0);
  /** 各鎖が巻かれた割合（0〜1）。jit＝巻いている間の細かな揺れ */
  const setChains = (prog, jit, tail = 0) => {
    let n = 0; const clock = performance.now() / 20;
    curves.forEach((c, k) => {
      for (let j = 0; j < counts[k]; j++) {
        const u = (j + .5) / counts[k]; if (u > prog[k] || u < tail) continue;
        const p = c.getPointAt(u), tg = c.getTangentAt(u);
        pos.set(p.x + Math.sin(j * 7 + clock + k) * jit, p.y, p.z); q.setFromUnitVectors(X, tg); tw.setFromAxisAngle(X, j % 2 ? PI2 : 0); q.multiply(tw);
        links.setMatrixAt(n++, m4.compose(pos, q, sc.set(1.45, 1, 1)));
      }
    });
    links.count = n; links.instanceMatrix.needsUpdate = true; links.visible = n > 0;
  };
  /** 全部巻いた時の輪の位置と向き（棺の座標） */
  const restLinks = () => { const list = []; curves.forEach((c, k) => { for (let j = 0; j < counts[k]; j++) { const u = (j + .5) / counts[k], tg = c.getTangentAt(u), qq = new THREE.Quaternion().setFromUnitVectors(X, tg); qq.multiply(new THREE.Quaternion().setFromAxisAngle(X, j % 2 ? PI2 : 0)); list.push({ p: c.getPointAt(u), q: qq }); } }); return list; };
  // 引きずる鎖（巻く鎖とは別の1本。棺の中から札へ伸びる）
  const NP = 22, pull = new THREE.InstancedMesh(linkGeo, steel, NP); pull.frustumCulled = false; pull.count = 0; rig.add(pull);
  const setPull = (a, b, head, sag = 0) => {
    let n = 0;
    for (let j = 0; j < NP; j++) {
      const u = (j + .5) / NP; if (u > head) continue;
      pos.set(lerp(a.x, b.x, u), lerp(a.y, b.y, u) - Math.sin(u * Math.PI) * sag, lerp(a.z, b.z, u)); q.setFromUnitVectors(X, V(b.x - a.x, b.y - a.y, b.z - a.z).normalize()); tw.setFromAxisAngle(X, j % 2 ? PI2 : 0); q.multiply(tw);
      pull.setMatrixAt(n++, m4.compose(pos, q, sc.set(1.45, 1, 1)));
    }
    pull.count = n; pull.instanceMatrix.needsUpdate = true; pull.visible = n > 0;
  };
  return { holder, rig, doors, mats, body, plate, trim, gemR, gemB, steel, setChains, restLinks, setPull, linkCount: total };
}

/* ---------- 画面の押す所（3つを順に選ぶ） ---------- */
function panel(C, pick) {
  const box = document.createElement('div');
  box.id = 'dimension'; box.style.cssText = 'position:fixed;inset:0;pointer-events:none;z-index:8;display:none';
  const css = document.createElement('style');
  css.textContent = `html,body{user-select:none;-webkit-user-select:none;-webkit-touch-callout:none}
#dimension button{position:absolute;left:0;top:0;margin:0;padding:0;border:0;background:none;min-height:0;touch-action:manipulation;pointer-events:auto;cursor:pointer;border-radius:8px}
#dimension button:focus-visible{outline:3px solid #fff;outline-offset:2px}
#dimension .cap{position:absolute;left:50%;transform:translateX(-50%);padding:1px 8px 2px;border-radius:9px;background:#2f52a8;color:#fff;font-size:12px;font-weight:800;line-height:1.4;white-space:nowrap;box-shadow:0 0 10px rgba(0,0,0,.6);pointer-events:none}
#dimension .cap.opp{background:#a63f47}
#dimension .ask{position:absolute;left:50%;top:54px;transform:translateX(-50%);padding:5px 14px 6px;border-radius:12px;background:rgba(24,10,44,.88);border:2px solid #c9b3ff;color:#fff;font-size:15px;font-weight:800;line-height:1.35;white-space:nowrap;box-shadow:0 0 18px rgba(120,70,255,.6);pointer-events:none}
#dimension .ask i{font-style:normal;font-size:12px;opacity:.8;margin-left:8px}`;
  box.appendChild(css);
  const ask = document.createElement('div'); ask.className = 'ask'; box.appendChild(ask);
  const mk = (s, i, label, opp, text) => {
    const b = document.createElement('button'); b.type = 'button'; b.dataset.s = s; b.dataset.i = i; b.setAttribute('aria-label', label);
    const cap = document.createElement('span'); cap.className = 'cap' + (opp ? ' opp' : ''); cap.textContent = text;
    box.appendChild(b); box.appendChild(cap); return { b, cap };
  };
  const spots = [
    C.rel.map((T, i) => mk(0, i, `自分の${T.name}（左から${T.col + 1}番目）をリリースする`, false, 'リリース')),
    C.hand.map((T, i) => mk(1, i, `手札の${T.name}を特殊召喚する`, false, '特殊召喚')),
    C.foes.map((T, i) => mk(2, i, `相手の${T.name}（左から${T.col + 1}番目）を破壊する`, true, '破壊')),
  ];
  box.addEventListener('pointerdown', e => { const el = e.target.closest('button'); if (el && e.isPrimary && !(e.button > 0)) pick(+el.dataset.s, +el.dataset.i); });
  box.addEventListener('click', e => { const el = e.target.closest('button'); if (el && e.detail === 0) pick(+el.dataset.s, +el.dataset.i); });
  C.ui.appendChild(box);
  return { box, spots, ask };
}

/** ctx.dimension：lab-dimension-table.js の prepare の戻り値／cast：{ face, from, to, gy } */
export function build(ctx) {
  begin(ctx);
  const st = stage(ctx), { scene, camera } = st, C = ctx.dimension;
  ctx.renderer.localClippingEnabled = true;
  const board = at3d(ctx.board) || { x: 0, y: 0, w: 5.6, h: 8 }, bx = board.x, by = board.y, bw = board.w, bh = board.h;
  const back = tex(cardBack());
  const cc = ctx.cast, to = cc ? cc.to : { x: bx, y: by - bh * .28, w: .7 };

  // 選べる札の場所（盤の面。傾ける前に測る）
  const at = list => list.map(T => { const a = at3d(T.el.getBoundingClientRect()); return { ...T, at: a, w: Math.min(a.w, a.h / CR) }; });
  const REL = at(C.rel), FOE = at(C.foes), HAND = C.hand.map(T => ({ ...T }));
  const gyAt = C.piles.map(e => at3d(e.getBoundingClientRect()));
  const Wc = REL[0].w;   // 札の横幅（盤の座標）。棺の大きさのもと
  const K = Wc * 1.0, kc = Wc / CW;

  /* 背景：赤と青の空間（下）＋揺らぎの光の粒（下）＋漏れる光・破片の光（上） */
  const bg = space(scene);
  const clip = new THREE.Plane(V(0, 0, 1), 0), clipBase = new THREE.Plane(V(0, 0, 1), 0);
  const hazeP = st.particles(LIGHT ? 220 : 340, true); const hazeMesh = scene.children[scene.children.length - 1];
  const fine = st.particles(LIGHT ? 520 : 900, true);
  const dust = st.particles(LIGHT ? 120 : 200, false); // 土ぼこり（足し算ではない粒）

  /* 棺2つ（自分のリリースの棺／相手を引きずり込む棺） */
  const R1 = makeRig(scene, clip), R2 = makeRig(scene, clip);
  R1.holder.visible = R2.holder.visible = false;
  for (const R of [R1, R2]) { R.rig.scale.setScalar(K); }
  // 札（リリースされる魔法使い・手札の魔法使い・相手のモンスター）
  const cardOf = face => makeCard(tex(face), back);
  const relCards = REL.map(T => cardOf(T.face)), foeCards = FOE.map(T => cardOf(T.face)), handCards = HAND.map(T => cardOf(T.face));
  for (const c of relCards) { R1.rig.add(c); c.visible = false; }
  for (const c of foeCards) { R2.rig.add(c); c.visible = false; }
  for (const c of handCards) { scene.add(c); c.visible = false; }
  const castCard = cc ? (() => { const holder = new THREE.Group(), card = makeCard(tex(cc.face), back); holder.add(card); scene.add(holder); holder.visible = false; return { holder, card }; })() : null;

  // 鎖が弾ける輪（世界の座標で飛ぶ）
  const bitsOf = R => { const m = new THREE.InstancedMesh(new THREE.TorusGeometry(.07, .024, 8, 16), R.steel.clone(), R.linkCount); m.material.clippingPlanes = null; m.frustumCulled = false; m.visible = false; m.renderOrder = 3.6; scene.add(m); return m; };
  const bits1 = bitsOf(R1), bits2 = bitsOf(R2);
  const restL = R1.restLinks();

  // ガラスの破片：棺（ガラスになった棺の形）と、相手の札
  const glassMat = new THREE.MeshStandardMaterial({ color: 0xcfe6ff, metalness: .25, roughness: .06, emissive: 0x3a5cff, emissiveIntensity: .35, transparent: true, opacity: .8, side: THREE.DoubleSide, flatShading: true });
  const coffinShards = (() => {
    const outer = OUTLINE, mid = OUTLINE.map(([x, y], i) => [x * (.5 + H(i + 5) * .1), y * (.5 + H(i + 9) * .1) + .06]), list = [], ctr = [0, .1];
    const ccw = p => ((p[1][0] - p[0][0]) * (p[2][1] - p[0][1]) - (p[1][1] - p[0][1]) * (p[2][0] - p[0][0])) > 0 ? p : [p[0], p[2], p[1]];
    for (let i = 0; i < 6; i++) { const a = outer[i], b = outer[(i + 1) % 6], a2 = mid[i], b2 = mid[(i + 1) % 6]; list.push(ccw([a, b, b2]), ccw([a, b2, a2]), ccw([a2, b2, ctr])); }
    return list.map(poly => { const p = prism(poly, .05); const m = new THREE.Mesh(p.geo, glassMat); m.renderOrder = 3.5; m.visible = false; m.frustumCulled = false; scene.add(m); return { m, cx: p.cx, cy: p.cy }; });
  })();
  const topMat = new THREE.MeshBasicMaterial({ map: back, transparent: true }), underMat = new THREE.MeshBasicMaterial({ map: back, transparent: true });
  const edgeMat = new THREE.MeshStandardMaterial({ color: 0xcdbb92, roughness: .5, emissive: 0x6080ff, emissiveIntensity: 0, transparent: true });
  const cardShards = cardShapes().map(poly => { const p = prism(poly, .03); const m = new THREE.Mesh(p.geo, [topMat, underMat, edgeMat]); m.renderOrder = 3.52; m.visible = false; m.frustumCulled = false; scene.add(m); return { m, cx: p.cx, cy: p.cy }; });
  const faceTex = new Map(), faceOf = i => { let t = faceTex.get(i); if (!t) faceTex.set(i, t = tex(FOE[i].face)); return t; };

  /* 選べる札の縁と目印 */
  const rimRel = frames(scene, REL.length, 0xa8c6ff, 0x1a4cff), rimFoe = frames(scene, FOE.length, 0xffb0b8, 0xff2040);
  const gemMat = new THREE.MeshStandardMaterial({ color: 0xe0d0ff, metalness: .6, roughness: .15, emissive: 0x8a4cff, emissiveIntensity: .9, flatShading: true, transparent: true });
  const gems = [...REL, ...FOE].map(() => { const m = new THREE.Mesh(new THREE.OctahedronGeometry(1, 0), gemMat); m.renderOrder = 3.45; m.visible = false; scene.add(m); return m; });

  /* ---- 選ぶ ---- */
  const sel = { s: [-1, -1, -1] };
  let onUi = () => {}, cur = 0;
  const step = () => sel.s.findIndex(v => v < 0);   // 次に選ぶもの（全部選んだら -1）
  const choosing = () => cur >= HOLD - 1 && cur <= HOLD + 1 && step() >= 0;
  const dflt = k => (sel.s[k] >= 0 ? sel.s[k] : 0);
  const ui = panel(C, (s, i) => { if (!choosing() || s !== step()) return; sel.s[s] = i; onUi('pick'); ctx.redraw?.(); });
  let measured = null;
  const layout2d = () => { if (measured && measured.W === innerWidth && measured.Hh === innerHeight) return measured; return measured = { W: innerWidth, Hh: innerHeight, rel: REL.map(T => T.el.getBoundingClientRect()), foe: FOE.map(T => T.el.getBoundingClientRect()) }; };
  const ASK = ['① リリースする自分の魔法使いを選ぶ', '② 特殊召喚する手札の魔法使いを選ぶ', '③ 破壊する相手のモンスターを選ぶ'];
  const drawPanel = (t, pickK) => {
    const showing = t >= HOLD - 600 && t < HOLD + 300 || sel.s.some(v => v >= 0) && t < T.END;
    if (ui.box.style.display !== (showing ? '' : 'none')) ui.box.style.display = showing ? '' : 'none';
    if (!showing) return;
    const L = layout2d(), cs = step(), waiting = choosing();
    const a = seg(t, HOLD - 450, HOLD - 80) * (1 - seg(t, HOLD, HOLD + 200));
    ui.ask.style.opacity = waiting ? 1 : a * (cs >= 0 ? 1 : 0); ui.ask.textContent = ''; if (cs >= 0) { ui.ask.append(ASK[cs]); const i = document.createElement('i'); i.textContent = (cs + 1) + '/3'; ui.ask.append(i); }
    ui.ask.style.display = cs >= 0 ? '' : 'none';
    const rects = [L.rel, C.hand.map(T => T.el.getBoundingClientRect()), L.foe];
    ui.spots.forEach((row, s) => row.forEach(({ b, cap }, i) => {
      const chosen = sel.s[s] === i, mine = cs === s || chosen, r = rects[s][i];
      const on = waiting && cs === s || false;
      b.style.pointerEvents = on ? 'auto' : 'none'; b.style.display = mine || cs === s ? '' : 'none';
      const w = Math.max(44, r.width + 8), h = Math.max(44, Math.min(r.height, innerHeight - r.top) + 8);
      b.style.width = w + 'px'; b.style.height = h + 'px'; b.style.transform = `translate(${r.left + r.width / 2 - w / 2}px,${r.top + (Math.min(r.height, innerHeight - r.top)) / 2 - h / 2}px)`;
      b.style.boxShadow = on ? `0 0 0 3px ${s === 2 ? '#ff8b98' : '#b9ccff'}, 0 0 18px 4px ${s === 2 ? 'rgba(255,60,90,.7)' : 'rgba(90,130,255,.7)'}` : chosen ? `0 0 0 3px ${s === 2 ? '#ff5468' : '#6a8cff'}` : 'none';
      cap.style.left = (r.left + r.width / 2) + 'px'; cap.style.top = (Math.min(r.bottom, innerHeight - 14) + 1) + 'px'; cap.style.opacity = chosen ? (t < T.END - 400 ? 1 : 0) : (on ? 1 : 0);
    }));
  };

  /* ---- 画面の位置 → 盤の上の高さ z の点（手札から飛び立つ位置） ---- */
  const ray = new THREE.Raycaster(), inv = new THREE.Matrix4(), ndc = new THREE.Vector2(), plane = new THREE.Plane(V(0, 0, 1), 0);
  const onScreen = (sx, sy, z, out_) => {
    const parent = R1.holder.parent; parent.updateMatrixWorld(); camera.updateMatrixWorld();
    ray.setFromCamera(ndc.set(sx / innerWidth * 2 - 1, 1 - sy / innerHeight * 2), camera); ray.ray.applyMatrix4(inv.copy(parent.matrixWorld).invert());
    plane.constant = -z; return ray.ray.intersectPlane(plane, out_) || out_.set(bx, by - bh * .5, z);
  };

  const P0 = V(0, 0, 0), P1 = V(0, 0, 0), E = new THREE.Euler(), Q1 = new THREE.Quaternion(), Q2 = new THREE.Quaternion(), QR = new THREE.Quaternion().setFromAxisAngle(V(1, 0, 0), PI2);
  const wp = (R, x, y, z, out_) => out_.set(R.cx + x * K, R.cy - z * K, zRest + y * K);   // 棺の座標 → 盤の座標（立ちきった位置で見る。棺が動いても破片・輪の飛び出しはずれない）
  const home = () => R1.holder.parent || scene;   // 土台が舞台の物を回す入れ物へ移すので、あとから足す物はそこへ

  // 棺の位置（盤の面での中心）
  const CX1 = () => REL[dflt(0)].at, CX2 = () => FOE[dflt(2)].at;
  const ground = V(0, 0, 0);

  /* 棺と札：t に合わせて棺の高さ・扉・札の姿を決める */
  const place = (R, at_, zc, tremble, shut, open, t) => {
    R.holder.position.set(at_.x + (tremble ? Math.sin(t / 23) * tremble * Wc * .035 : 0), at_.y, zc);
    R.holder.rotation.set(tremble ? Math.sin(t / 31) * tremble * .035 : 0, 0, tremble ? Math.sin(t / 27 + 1) * tremble * .05 : 0);
    R.doors.forEach(d => { d.pivot.rotation.y = d.s * (lerp(2.05, 0, shut) * open + (1 - open) * 0) + (tremble ? Math.sin(t / 17 + d.s) * tremble * .035 * (shut >= 1 ? 1 : 0) : 0); });
  };
  const zRest = 1.2 * K + .01, zHide = -1.2 * K - .06;

  // 割れる：ばらまきの運動（閉じた式：1回だけはね返る）
  const fall = (p0, v, g, tau, e, out_) => {
    const tb = (v.z + Math.sqrt(v.z * v.z + 2 * g * Math.max(.001, p0.z))) / g;   // 地面（z=0）に届く時刻
    if (tau < tb) return out_.set(p0.x + v.x * tau, p0.y + v.y * tau, p0.z + v.z * tau - .5 * g * tau * tau);
    const vb = (v.z - g * tb) * -e, t2 = tau - tb, z = vb * t2 - .5 * g * t2 * t2, damp = 1 - Math.exp(-t2 * 3);
    return out_.set(p0.x + v.x * (tb + t2 * (1 - damp * .8)), p0.y + v.y * (tb + t2 * (1 - damp * .8)), Math.max(0, z));
  };
  const Vp = V(0, 0, 0), Vv = V(0, 0, 0), Pm = V(0, 0, 0);
  const bitsPose = (bits, R, tau, count) => {
    bits.visible = tau > 0 && tau < 2.2; if (!bits.visible) return;
    const o = new THREE.Object3D();
    for (let i = 0; i < restL.length; i++) {
      const L = restL[i], a = H(i + 11) * TAU, sp = 1.6 + H(i + 12) * 4.2;
      wp(R, L.p.x, L.p.y, L.p.z, Vp);
      const dirx = L.p.x + (H(i + 13) - .5) * .4, dirz = L.p.z + (H(i + 14) - .5) * .4;
      Vv.set(dirx * sp * K * .55, -dirz * sp * K * .55 - Math.abs(Math.cos(a)) * .4, (1.1 + H(i + 15) * 3.2) * K);
      fall(Vp, Vv, 9 * K, tau, .38, Pm);
      Q1.copy(QR).multiply(L.q); E.set(tau * (4 + H(i + 16) * 9), tau * (3 + H(i + 17) * 8), 0); Q2.setFromEuler(E); Q1.premultiply(Q2);
      o.position.copy(Pm); o.quaternion.copy(Q1); o.scale.set(K * 1.45, K, K).multiplyScalar(1 - seg(tau, 1.5, 2.1)); o.updateMatrix(); bits.setMatrixAt(i, o.matrix);
    }
    bits.count = restL.length; bits.instanceMatrix.needsUpdate = true;
  };

  let shake = 0;
  const draw = t => {
    cur = t; const clock = performance.now() / 1000;
    const dim = io(seg(t, 0, 700)) * (1 - io(seg(t, T.END - 900, T.END - 150)));
    const R1c = CX1(), R2c = FOE.length ? CX2() : R1c; R1.cx = R1c.x; R1.cy = R1c.y; R2.cx = R2c.x; R2.cy = R2c.y; const pickK = seg(t, HOLD - 500, HOLD) * (1 - seg(t, HOLD, HOLD + 220));
    shake = 0;
    const parent = R1.holder.parent; if (parent) { parent.updateMatrixWorld(); clip.copy(clipBase).applyMatrix4(parent.matrixWorld); }
    const ri = dflt(0), hi = dflt(1), fi = dflt(2), rc = relCards[ri], hc = handCards[hi], fc = foeCards[fi];

    /* 背景 */
    bg.u.time.value = clock; bg.u.alpha.value = .97 * dim; bg.m.visible = dim > .002;
    bg.u.pulse.value = (1 - seg(t, T.LEAK - 200, T.LEAK)) * .0 + seg(t, T.LEAK, T.BURST) * (.5 + .5 * Math.sin(clock * 14)) * .6;
    bg.m.position.set(bx, by, 0); bg.u.p1.value.set(R1c.x - bx, R1c.y - by); bg.u.p2.value.set(R2c.x - bx, R2c.y - by);
    bg.u.g1.value = seg(t, T.LEAK, T.BURST) * .9 + Math.exp(-Math.max(0, t - T.BURST) / 260) * (t >= T.BURST ? 1.6 : 0) * 1;
    bg.u.g2.value = seg(t, T.WRAP2_END, T.SHATTER) * .5 + (t >= T.SHATTER ? Math.exp(-(t - T.SHATTER) / 260) * 1.6 : 0);
    bg.u.flash.value = (t >= T.BURST ? Math.exp(-(t - T.BURST) / 220) * .5 : 0) + (t >= T.SHATTER ? Math.exp(-(t - T.SHATTER) / 220) * .5 : 0);

    /* 揺らぎ：赤と青のもやが盤の外までゆらぎ、のぼる */
    hazeP.begin();
    for (let n = 0, nn = LIGHT ? 220 : 340; n < nn && dim > .01; n++) {
      const f = (H(n + 1) + clock * (.03 + H(n + 2) * .05)) % 1, a = H(n + 3) * TAU + Math.sin(clock * .3 + n) * .3;
      const x = bx + (H(n + 4) - .5) * (bw + 5) + Math.sin(clock * .5 + n * 1.7) * .5, y = by + (H(n + 5) - .5) * (bh + 3) + Math.cos(clock * .4 + n) * .4, z = .08 + f * 2.2;
      hazeP.put(x, y, z, 1.1 + H(n + 6) * 1.7, n % 2 ? [.9, .06, .1] : [.07, .25, 1.0], dim * Math.sin(f * Math.PI) * (.07 + .06 * H(n + 7)));
    }
    hazeP.end();

    /* 発動した札（ディメンション・マジック）：場で浮かび、終わりに墓地へ */
    if (castCard) {
      const go = io(seg(t, T.CASTGO, T.CASTGO_END)), g = cc.gy;
      castCard.holder.visible = t >= 0 && t < T.CASTGO_END + 10;
      castCard.holder.position.set(lerp(to.x, g.x, go), lerp(to.y, g.y, go), .09 + Math.sin(go * Math.PI) * 1.1);
      castCard.card.scale.setScalar(lerp(to.w / CW, g.w / CW, go)); castCard.card.opacity(1);
    }

    /* 選ぶ：札の縁・目印の結晶 */
    const chosenSet = [REL.map((_, i) => sel.s[0] === i), FOE.map((_, i) => sel.s[2] === i)];
    const rim = (k, G, list, col, isSel) => {
      const kk = isSel ? Math.max(pickK, 1) * (1 - seg(t, T.END - 700, T.END - 300)) * (t >= HOLD ? 1 : pickK) : pickK * (step() === col || t < HOLD ? 1 : 0);
      return kk;
    };
    REL.forEach((G, k) => { const mine = step() === 0 || sel.s[0] === k; const kk = sel.s[0] === k ? (t >= T.LIFT1 - 100 ? 0 : 1) : (step() === 0 ? pickK : 0); rimRel(k, G.at, G.w, kk, clock); gemsAt(k, G, kk, clock); });
    FOE.forEach((G, k) => { const kk = sel.s[2] === k ? (t >= T.LIFT2 - 100 ? 0 : 1) : (step() === 2 ? pickK : 0); rimFoe(k, G.at, G.w, kk, clock); gemsAt(REL.length + k, G, kk, clock); });
    function gemsAt(i, G, kk, clk) {
      const m = gems[i]; m.visible = kk > .004; if (!m.visible) return;
      const w = G.w, pulse = .8 + .2 * Math.sin(clk * 5 + i * 1.7), bob = Math.sin(clk * 3.2 + i * 1.7) * .08;
      m.position.set(G.at.x, G.at.y, .95 * Wc / .7 + bob); m.scale.set(w * .13, w * .13, w * .27 * kk); m.rotation.set(0, 0, clk * 2.2 + i); gemMat.opacity = kk * pulse; m.material.emissiveIntensity = .9;
    }

    /* 卓の札の入れ替え（動き始める瞬間に同じ場所・同じ向きの立体の札へ） */
    const ownTouched = t >= 0 && sel.s[0] >= -1 && (step() < 0 || t > HOLD);
    REL.forEach((G, k) => { G.el.style.display = k === ri && t >= T.LIFT1 - 50 && t < T.END ? 'none' : (k === ri && t >= T.END ? 'none' : ''); });
    FOE.forEach((G, k) => { G.el.style.visibility = k === fi && t >= T.LIFT2 - 50 ? 'hidden' : ''; });
    HAND.forEach((G, k) => { const hide = k === hi ? t >= T.HFLY + 250 : false; if (G.el.style.visibility !== (hide ? 'hidden' : '')) G.el.style.visibility = hide ? 'hidden' : ''; G.el.style.opacity = k === hi ? String(1 - seg(t, T.HFLY, T.HFLY + 250)) : (t >= T.HFLY ? '' : ''); });
    C.land(t >= T.EMERGE_END && t < T.END + 5000, hi, ri);

    /* ========== 棺1：リリース ========== */
    const up1 = io(seg(t, T.RISE1, T.RISE1_END)), sink1 = io(seg(t, T.SINK1, T.SINK1_END));
    const zc1 = lerp(zHide, zRest, up1) + lerp(0, zHide - zRest, sink1);
    const tr1 = seg(t, T.WRAP_END + 400, T.LEAK) * .22 + seg(t, T.LEAK, T.BURST) * (.35 + .65 * seg(t, T.LEAK, T.BURST));
    const shut1 = inn(seg(t, T.SHUT, T.SHUT_END)), burstOpen = out(seg(t, T.BURST, T.BURST + 380)) * (1 - io(seg(t, T.SINK1 - 200, T.SINK1_END)));
    const doorAng1 = lerp(2.05, 0, shut1) + burstOpen * 1.55;
    R1.holder.visible = t >= T.RISE1 - 20 && t < T.SINK1_END + 20;
    R1.holder.position.set(R1c.x + (tr1 && t < T.BURST ? Math.sin(t / 23) * tr1 * Wc * .03 : 0), R1c.y, zc1);
    R1.holder.rotation.set(tr1 && t < T.BURST ? Math.sin(t / 31) * tr1 * .03 : 0, 0, tr1 && t < T.BURST ? Math.sin(t / 27 + 1) * tr1 * .045 : 0);
    R1.doors.forEach(d => { d.pivot.rotation.y = d.s * doorAng1 + (t >= T.BURST ? Math.sin(t / 19 + d.s) * burstOpen * .05 : 0); });
    // 閉まった瞬間の揺れと土ぼこり
    if (t >= T.SHUT_END && t < T.SHUT_END + 420) shake = Math.max(shake, .09 * Math.pow(1 - seg(t, T.SHUT_END, T.SHUT_END + 420), 2));
    // 札：地面から立ち上がり、棺の前で止まり、中へ入る
    {
      const e = io(seg(t, T.LIFT1, T.LIFT1_END)), e2 = io(seg(t, T.ENTER, T.ENTER_END)), s0 = kc / K;
      rc.visible = t >= 0 && t < T.SINK1_END && R1.holder.visible || (t >= 0 && t < T.LIFT1);
      if (t < T.LIFT1) { // 動き始める前は盤の面に平らに置いた札（卓の札と同じ位置・向き）
        rc.parent !== home() && home().add(rc); rc.position.set(R1c.x, R1c.y, .03); rc.rotation.set(0, 0, 0); rc.scale.setScalar(kc);
      } else {
        rc.parent !== R1.rig && R1.rig.add(rc);
        rc.position.set(0, lerp((.03 - R1.holder.position.z) / K, lerp(.12, -.02, e2), e), lerp(0, lerp(1.15, -.1, e2), e)); rc.rotation.set(lerp(-PI2, 0, e), 0, 0); rc.scale.setScalar(s0 * (1 - .38 * e2));
      }
      rc.visible = t >= 0 && t < T.SINK1_END;
      rc.opacity(1);
    }
    // 鎖：背後から巻かれてクロスになる／弾ける
    {
      const w = [0, 1, 2, 3].map(k => io(seg(t, T.WRAP + k * 120 + (k > 1 ? 200 : 0), T.WRAP + 700 + k * 120 + (k > 1 ? 200 : 0)))), moving = w.some(v => v > 0 && v < 1);
      R1.setChains(t >= T.BURST ? [0, 0, 0, 0] : w, moving ? .012 : 0);
      if (t >= T.WRAP && t < T.WRAP_END) shake = Math.max(shake, .02 * Math.sin(t / 30));
      bitsPose(bits1, R1, (t - T.BURST) / 1000, restL.length);
    }

    /* 手札の魔法使い：手札から飛び立って棺の裏へ。弾ける時に棺から出て、マスに降りる */
    {
      const fly = io(seg(t, T.HFLY, T.HFLY_END)), em = seg(t, T.EMERGE, T.EMERGE_END), tgt = HAND[hi];
      hc.visible = t >= T.HFLY && t < T.EMERGE_END;
      if (hc.visible) {
        if (t < T.EMERGE) {
          const r = tgt.el.getBoundingClientRect(); onScreen(r.left + r.width / 2, r.top + Math.min(r.height, innerHeight - r.top) / 2, .35, P0);
          P1.set(R1c.x, R1c.y + .42 * K, .98 * K);
          const arc = Math.sin(fly * Math.PI) * 3.1 * K;
          hc.position.set(lerp(P0.x, P1.x, fly), lerp(P0.y, P1.y, fly), lerp(P0.z, P1.z, fly) + arc);
          hc.rotation.set(lerp(0, PI2, io(seg(fly, 0, .6))), 0, 0); hc.scale.setScalar(kc * lerp(.8, .62, fly)); hc.opacity(seg(t, T.HFLY, T.HFLY + 250));
          if (fly > 0 && fly < 1) fine.put(hc.position.x, hc.position.y, hc.position.z, Wc * .5, [.6, .5, 2.2], .35 * Math.sin(fly * Math.PI));
        } else {
          // 棺の中から手前の空へ上がり、マスへ降りる（曲線）
          const S = V(R1c.x, R1c.y, 1.15 * K), M = V(R1c.x, R1c.y - 1.5 * K, 2.5 * K), Ee = V(R1c.x, R1c.y, .03);
          const a = io(em), ia = 1 - a;
          hc.position.set(ia * ia * S.x + 2 * ia * a * M.x + a * a * Ee.x, ia * ia * S.y + 2 * ia * a * M.y + a * a * Ee.y, ia * ia * S.z + 2 * ia * a * M.z + a * a * Ee.z);
          hc.rotation.set(lerp(PI2, 0, io(seg(em, .55, 1))), 0, (1 - out(seg(em, 0, .8))) * TAU * 0);
          hc.scale.setScalar(kc * (lerp(.62, 1.15, out(seg(em, 0, .35))) - .15 * io(seg(em, .6, 1)))); hc.opacity(1);
        }
      }
    }

    /* 光の漏れ：棺のすき間から。弾ける時に一気に */
    fine.begin(); dust.begin();
    {
      const leak = seg(t, T.LEAK, T.BURST - 150) * (t < T.BURST ? 1 : 0) + (t >= T.BURST ? Math.exp(-(t - T.BURST) / 330) : 0), seam = R1.holder.visible && leak > .01;
      if (seam) {
        const nn = Math.floor(70 * leak) + 8;
        for (let n = 0; n < nn; n++) {
          const y = lerp(-1.05, 1.05, H(n + 1)), f = (H(n + 2) + clock * (1.2 + H(n + 3))) % 1, side = n % 2 ? 1 : -1;
          wp(R1, side * f * 1.4 * (.3 + H(n + 4)), y, .34 + f * 1.5, Vp);   // 前へ（−y）と横へ広がる光
          fine.put(Vp.x, Vp.y, Vp.z, (.05 + H(n + 5) * .1) * K, H(n + 6) > .5 ? [1.6, 1.2, 2.2] : [2.4, 1.2, 1.2], leak * (1 - f) * .75);
        }
        wp(R1, 0, 0, .34, Vp); fine.put(Vp.x, Vp.y, Vp.z, 2.6 * K, [1.4, 1.0, 2.0], leak * .35);
      }
      // 土ぼこり：棺が地面から出る時・閉まる時・沈む時
      const dustK = Math.max(seg(t, T.RISE1, T.RISE1 + 300) * (1 - seg(t, T.RISE1 + 300, T.RISE1_END)), t >= T.SHUT_END ? Math.exp(-(t - T.SHUT_END) / 260) : 0, seg(t, T.SINK1, T.SINK1 + 300) * (1 - seg(t, T.SINK1 + 300, T.SINK1_END)));
      if (dustK > .01) for (let n = 0; n < 60; n++) { const a = H(n + 21) * TAU, r = (.5 + H(n + 22) * 1.1) * K; dust.put(R1c.x + Math.cos(a) * r, R1c.y + Math.sin(a) * r * .8, .05 + H(n + 23) * .5 * K + (1 - dustK) * .3, (.18 + H(n + 24) * .3) * K, n % 3 ? [.16, .06, .12] : [.08, .1, .3], dustK * .5 * (.4 + .6 * H(n + 25))); }
      // 弾ける瞬間の火花
      const bt = (t - T.BURST) / 1000;
      if (bt >= 0 && bt < 1.1) for (let n = 0; n < 90; n++) { const a = H(n + 31) * TAU, sp = 1.5 + H(n + 32) * 4.5; Vv.set(Math.cos(a) * sp * K, Math.sin(a) * sp * K * .6 - .5, (.6 + H(n + 33) * 3.2) * K); wp(R1, 0, 0, .3, Vp); Vp.z = 1.2 * K; fall(Vp, Vv, 8 * K, bt, .3, Pm); fine.put(Pm.x, Pm.y, Pm.z, (.04 + H(n + 34) * .08) * K, n % 3 ? [2.4, 1.6, 2.4] : [1.4, 1.8, 3.0], (1 - bt / 1.1) * .8); }
      if (t >= T.BURST && t < T.BURST + 220) shake = Math.max(shake, .22 * Math.pow(1 - seg(t, T.BURST, T.BURST + 220), 1.5));
      if (t >= T.BURST - 900 && t < T.BURST) shake = Math.max(shake, .035 * seg(t, T.BURST - 900, T.BURST));
    }

    /* ========== 棺2：相手のモンスターを引きずり込む ========== */
    {
      const up = io(seg(t, T.RISE2, T.RISE2_END)), sh2 = inn(seg(t, T.SHUT2, T.SHUT2_END)), glass = io(seg(t, T.GLASS, T.SHATTER)), broke = t >= T.SHATTER;
      R2.holder.visible = t >= T.RISE2 - 20 && !broke;
      const trem = seg(t, T.WRAP2_END, T.SHATTER) * 1.1;
      R2.holder.position.set(R2c.x + (trem ? Math.sin(t / 21) * trem * Wc * .03 : 0), R2c.y, lerp(zHide, zRest, up));
      R2.holder.rotation.set(0, 0, trem ? Math.sin(t / 29) * trem * .045 : 0);
      R2.doors.forEach(d => { d.pivot.rotation.y = d.s * lerp(2.05, 0, sh2); });
      // ガラスになる（金→透きとおった白青）
      for (const m of R2.mats) { if (m === R2.steel) continue; m.emissive.setRGB(.2 * glass, .35 * glass, .9 * glass); m.emissiveIntensity = glass * 1.4; m.color.lerp(new THREE.Color(0xdaf0ff), glass * .08); }
      R2.body.roughness = lerp(.3, .05, glass);
      // 相手の札：地面から立ち上がり、鎖で棺へ引きずり込まれる
      const e = io(seg(t, T.LIFT2, T.LIFT2_END)), pl = io(seg(t, T.PULL + 250, T.PULL_END)), s0 = kc / K;
      FOE.forEach((G, k) => { foeCards[k].visible = false; });
      fc.visible = t >= T.LIFT2 && !broke;
      if (fc.visible) {
        fc.position.set(0, lerp((.03 - R2.holder.position.z) / K, lerp(.12, -.02, pl), e), lerp(0, lerp(1.15, -.1, pl), e)); fc.rotation.set(lerp(-PI2, 0, e), 0, 0); fc.scale.setScalar(s0 * (1 - .38 * pl)); fc.opacity(1);
      }
      // 引きずる鎖：棺の中から札へ伸び、札を引き込む
      { const head = out(seg(t, T.PULL, T.PULL + 260)), tail = seg(t, T.PULL_END - 50, T.PULL_END + 120); R2.setPull(V(0, 0, -.12), V(0, lerp(.12, -.02, pl), lerp(1.15, -.1, pl)), t >= T.PULL && t < T.PULL_END + 120 ? head * (1 - tail) : 0, .2 * (1 - pl)); }
      if (t >= T.SHUT2_END && t < T.SHUT2_END + 420) shake = Math.max(shake, .09 * Math.pow(1 - seg(t, T.SHUT2_END, T.SHUT2_END + 420), 2));
      const w = [0, 1, 2, 3].map(k => io(seg(t, T.WRAP2 + k * 100 + (k > 1 ? 150 : 0), T.WRAP2 + 550 + k * 100 + (k > 1 ? 150 : 0))));
      R2.setChains(broke ? [0, 0, 0, 0] : w, w.some(v => v > 0 && v < 1) ? .012 : 0);
      // 割れる：棺の破片（ガラス）・相手の札の破片・鎖の輪
      const st_ = (t - T.SHATTER) / 1000;
      FOE.length && cardShards.forEach((sh, i) => {
        const vis = broke && st_ < 2.2; sh.m.visible = vis; if (!vis) return;
        if (i === 0 && fi !== sh.m.userData.fi) { sh.m.userData.fi = fi; }
        topMat.map = faceTex.get(fi) || faceOf(fi); underMat.map = back;
        const sw = Wc * .62, d = Math.hypot(sh.cx, sh.cy / CR) + .1;
        wp(R2, sh.cx * sw / K, -.02 + sh.cy * sw / K, -.1, Vp);
        Vv.set((sh.cx / d) * (1.5 + H(i + 41) * 2.2) * K + (H(i + 42) - .5) * K, -(.8 + H(i + 43) * 1.8) * K, (1.2 + H(i + 44) * 3.4) * K);
        fall(Vp, Vv, 9 * K, st_, .34, Pm);
        sh.m.position.copy(Pm); E.set(PI2 + st_ * (H(i + 45) - .5) * 14, st_ * (H(i + 46) - .5) * 12, st_ * (H(i + 47) - .5) * 14); sh.m.quaternion.setFromEuler(E);
        sh.m.scale.setScalar(sw * (1 - seg(st_, 1.5, 2.1)));
        edgeMat.emissiveIntensity = Math.exp(-st_ / .5) * 2;
      });
      coffinShards.forEach((sh, i) => {
        const vis = broke && st_ < 2.2; sh.m.visible = vis; if (!vis) return;
        wp(R2, sh.cx, sh.cy, .1, Vp);
        Vv.set(sh.cx * (1.1 + H(i + 51)) * K, -(.5 + H(i + 52) * 1.8) * K, (.6 + H(i + 53) * 3) * K + Math.max(0, sh.cy) * K * .4);
        fall(Vp, Vv, 9 * K, st_, .3, Pm);
        sh.m.position.copy(Pm); E.set(PI2 + st_ * (H(i + 54) - .5) * 12, st_ * (H(i + 55) - .5) * 10, st_ * (H(i + 56) - .5) * 12); sh.m.quaternion.setFromEuler(E);
        sh.m.scale.setScalar(K * (1 - seg(st_, 1.5, 2.1)));
      });
      glassMat.opacity = .8 * (1 - seg(st_, 1.6, 2.1)); glassMat.emissiveIntensity = .35 + Math.exp(-st_ / .4) * 1.2;
      if (broke) bitsPose(bits2, R2, st_, restL.length); else bits2.visible = false;
      if (t >= T.SHATTER) shake = Math.max(shake, .36 * Math.pow(1 - seg(t, T.SHATTER, T.SHATTER + 650), 2));
      if (st_ >= 0 && st_ < 1.0) for (let n = 0; n < 120; n++) { const a = H(n + 61) * TAU, sp = 1.5 + H(n + 62) * 4.5; Vv.set(Math.cos(a) * sp * K, Math.sin(a) * sp * K * .6 - .4, (.5 + H(n + 63) * 3.2) * K); wp(R2, 0, 0, 0, Vp); Vp.z = 1.2 * K; fall(Vp, Vv, 8 * K, st_, .3, Pm); fine.put(Pm.x, Pm.y, Pm.z, (.04 + H(n + 64) * .09) * K, n % 3 ? [1.3, 2.0, 3.0] : [3.0, 2.4, 2.4], (1 - st_) * .85); }
      // 引きずり込まれる前の予兆：棺の下で赤と青の光
      const pre = seg(t, T.RISE2, T.RISE2_END) * (1 - seg(t, T.SHUT2, T.SHUT2_END));
      if (pre > .01) for (let n = 0; n < 24; n++) { const f = (H(n + 71) + clock * .5) % 1, a = H(n + 72) * TAU; fine.put(R2c.x + Math.cos(a) * (.4 + f) * K, R2c.y + Math.sin(a) * (.4 + f) * K * .7, .1 + f * 1.4 * K, (.05 + H(n + 73) * .06) * K, n % 2 ? [2.4, .3, .4] : [.4, .8, 2.6], pre * (1 - f) * .6); }
      // 墓地へ：割れたあと、相手の墓地が増える（札は光の粒で届く）
      if (t >= T.SHATTER + 700) { const g = gyAt[1], k = Math.min(1, (t - T.SHATTER - 700) / 900); for (let n = 0; n < 6; n++) { const f = Math.max(0, k - n * .06); fine.put(lerp(R2c.x, g.x, io(f)), lerp(R2c.y, g.y, io(f)), .3 + Math.sin(f * Math.PI) * 1.3, .22 * K, [.6, 1.6, 2.6], Math.sin(f * Math.PI) * .6 * (k < 1 ? 1 : 0)); } }
    }
    fine.end(); dust.end();

    /* 墓地の枚数：リリースされた魔法使い（棺が沈む時）・破壊された相手（割れた後）・発動した札（終わり） */
    {
      const own = (t >= T.SINK1_END ? 1 : 0) + (t >= T.CASTGO_END - 20 ? 1 : 0), opp = t >= T.SHATTER + 1500 ? 1 : 0;
      [own, opp].forEach((add, o) => { const n = C.counts[o]; if (n) { const s = String(C.base[o] + add); if (n.textContent !== s) n.textContent = s; } });
    }

    drawPanel(t, pickK);
    st.render(shake);
  };

  st.render(0);
  const flashAt = [T.BURST, T.SHATTER];
  return {
    end: T.END, hold: HOLD, layout: (W_, H_, buf) => { st.layout(W_, H_, buf); measured = null; }, draw,
    low: [bg.m, hazeMesh],
    light: t => { const dim = io(seg(t, 0, 700)) * (1 - io(seg(t, T.END - 1000, T.END - 150))), pick = seg(t, HOLD - 600, HOLD) * (1 - seg(t, HOLD, HOLD + 300)); let hit = 0; for (const f of flashAt) if (t >= f) hit += Math.exp(-(t - f) / 160) * .3; return 1 - dim * (.5 - .25 * pick) + hit; },
    white: t => { let w = 0; for (const f of flashAt) if (t >= f) w += Math.exp(-(t - f) / 120) * .45; return Math.min(.6, w); },
    chosen: () => step() < 0,
    times: { HOLD, ...T },
    listen(f) { onUi = f; },
    reset() { sel.s = [-1, -1, -1]; },
    close() { ui.box.style.display = 'none'; },
    warm: [300, 900, HOLD, T.LIFT1 + 400, T.RISE1 + 400, T.ENTER + 200, T.SHUT_END + 50, T.WRAP + 500, T.LEAK + 600, T.BURST + 80, T.EMERGE + 500, T.RISE2 + 400, T.PULL + 400, T.SHATTER + 80, T.SHATTER + 700, T.CASTGO + 400],
    cues: [], breaks: [], arrive: [],
  };
}
