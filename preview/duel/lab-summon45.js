// 普通の召喚の共通の演出。12-14 演出。
// 墓地の演出（lab-grave45.js）と同じ形：背景なし・画面の揺れなし・卓の角度はそのまま（26度）・その札だけが動く。札から出る光は小さく。何度も流れるので短く。
// 4場面：normal＝通常召喚（手札から浮いて弧を描き、水平になって落ちる。着地で札がしなり、縁の光が一度広がる）
//        advance＝アドバンス召喚（リリースの演出のあと。置き場に光が集まる中を高く上がって一回転し、重く着地して金の光が縁を一周）
//        set＝裏向きでセット（裏返りながら横向きになり、低くすべり込んで静かに伏せる。相手側は最初から裏だけ＝表の絵は読まない）
//        high＝レベル5以上（どの召喚方法でも。ctx.cards[].from＝hand|mzone|grave など。手札・伏せ札以外は置き場の真上に現れる。12-16 CODE）
//        flip＝反転召喚（伏せ札の端が持ち上がり、縦に向きを変えながらめくれて表になり、下りる時に光が一筋なでる）
// ctx：{ host: { fx3dRoot?, fx3dView, fx3dCard, fx3dBack, fx3dHide, fx3dOverlay(canvas) } | null, kind, cards: [{ uid, code, seat, zone:'0:mz:2', atk?, def?（卓の札の数字欄の形にする）, rect?（手札の四角）, angle?（手札の傾き） }] }
// 最後のコマは、卓の札とぴったり同じ場所・大きさ。終わったら呼び出し側が卓を描き直して本物に替える。音はまだ
import { THREE, environment, bloomPipeline } from './lab-3d.js';
import { geometry, dummyView, compileBit } from './lab-battle45.js?v=20261218010000';
import { softMotes } from './lab-soft.js';

const P = 900, CW = .9, CH = CW * 344 / 236, THICK = .065;
export const DUR = { normal: 1000, advance: 1400, set: 800, flip: 900, high: 1950 };

const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
const seg = (t, a, b) => clamp((t - a) / (b - a));
const io = p => p < .5 ? 4 * p * p * p : 1 - (-2 * p + 2) ** 3 / 2;
const out = p => 1 - (1 - p) ** 3;
const inn = p => p * p * p;
const lerp = (a, b, p) => a + (b - a) * p;
const bump = (t, a, b) => Math.sin(seg(t, a, b) * Math.PI);
const hash = n => { const v = Math.sin(n * 127.1 + 311.7) * 43758.5453; return v - Math.floor(v); };

/* 描く面は借りて返す（ほかの演出と同時でも、面を取り合わない） */
/** 使っていない描く面は小さくする（iPhone は画面の大きさの面を持ったままだと、端末に消されやすい）。次に使う時は大きさを決め直すので、そのまま使える */
const park = s => { for (const x of s) { x.r.setSize(1, 1, false); x.post.size(1, 1); } };
const pool = globalThis.__fxSurfPool ||= []; // 墓地・召喚の演出で、同じ描く面を回して使う（端末の面の数の上限を超えない）
function borrow() {
  while (pool.length) { const s = pool.pop(); if (!s.r.getContext().isContextLost()) return s; s.r.dispose(); }
  const r = new THREE.WebGLRenderer({ alpha: true, antialias: false });
  r.setClearColor(0x000000, 0); r.debug.checkShaderErrors = false;
  return { r, post: bloomPipeline(r), env: environment(r) };
}

/* 札：厚みの縁と、しなる表と裏。sheen＝表面をなでる光の筋（位置）、shine＝その強さ、rim＝縁の光 */
export function card3(face, back) {
  const g = new THREE.Group();
  const w = CW * .984, h = CH * .989, r = CW * .068, x = -w / 2, y = -h / 2, round = new THREE.Shape();
  round.moveTo(x + r, y); round.lineTo(x + w - r, y); round.absarc(x + w - r, y + r, r, -Math.PI / 2, 0); round.lineTo(x + w, y + h - r); round.absarc(x + w - r, y + h - r, r, 0, Math.PI / 2);
  round.lineTo(x + r, y + h); round.absarc(x + r, y + h - r, r, Math.PI / 2, Math.PI); round.lineTo(x, y + r); round.absarc(x + r, y + r, r, Math.PI, Math.PI * 1.5);
  const slab = new THREE.ExtrudeGeometry(round, { depth: THICK, bevelEnabled: false, curveSegments: 6 }).translate(0, 0, -THICK / 2);
  const edge = new THREE.Mesh(slab, [new THREE.MeshBasicMaterial({ visible: false }), new THREE.MeshStandardMaterial({ color: 0xd9c38c, metalness: .85, roughness: .32 })]);
  const geo = new THREE.PlaneGeometry(CW, CH, 16, 24);
  const u = { bend: { value: 0 }, sheen: { value: -1 }, shine: { value: 0 }, rim: { value: 0 }, rimC: { value: new THREE.Vector3(1, .85, .45) } };
  const side = map => new THREE.Mesh(geo, new THREE.ShaderMaterial({ uniforms: { ...u, map: { value: map } }, transparent: true,
    vertexShader: `uniform float bend; varying vec2 v;
      void main(){ v = uv; vec3 p = position; float a = abs(uv.y - .5) * 2.; p.z += bend * a * a; gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.); }`,
    fragmentShader: `uniform sampler2D map; uniform float sheen, shine, rim, bend; uniform vec3 rimC; varying vec2 v;
      void main(){
        vec2 d = max(abs(v - .5) * vec2(1., 1.4576) - (vec2(.5, .7288) - .068), 0.); if (length(d) > .068) discard;
        vec4 t = texture2D(map, v); if (t.a < .02) discard;
        vec3 col = t.rgb * (1. + bend * (v.y - .5) * 2.4);                       // しなった面の明暗
        float s = (v.x * .55 + v.y) / 1.55 - sheen;
        col += vec3(1., .96, .86) * (exp(-s * s * 260.) * .9 + exp(-s * s * 28.) * .25) * shine;
        float e = max(abs(v.x - .5) * 2., abs(v.y - .5) * 2.);
        col += rimC * smoothstep(.82, 1., e) * rim * 1.6;
        gl_FragColor = vec4(col, t.a); }` }));
  const f = side(face); f.position.z = THICK / 2 + .002;
  const b = side(back); b.rotation.y = Math.PI; b.position.z = -THICK / 2 - .002;
  g.add(edge, f, b);
  return { g, u };
}

const PLAIN = 'varying vec2 v; void main(){ v = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }';
/* 置き場の上の薄い板：札の形の光の輪（grow で外へ広がる。head>=0 の時は、縁を一周する光の頭） */
function ring(scene, w, rgb) {
  const h = w * 86 / 59, u = { k: { value: 0 }, grow: { value: 0 }, head: { value: -1 }, rgb: { value: new THREE.Vector3(...rgb) }, hw: { value: new THREE.Vector2(w / 2, h / 2) } };
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w * 2.2, h * 1.9), new THREE.ShaderMaterial({ uniforms: u, vertexShader: PLAIN, transparent: true, depthWrite: false,
    fragmentShader: `uniform float k, grow, head; uniform vec3 rgb; uniform vec2 hw; varying vec2 v;
      void main(){ vec2 p = (v - .5) * vec2(hw.x * 4.4, hw.y * 3.8); float r = hw.x * .14, g = grow * hw.x * .55;
        vec2 q = abs(p) - (hw + g - r); float d = length(max(q, 0.)) + min(max(q.x, q.y), 0.) - r;
        float a = exp(-abs(d) / (hw.x * .045)) + exp(-abs(d) / (hw.x * .2)) * .35;
        if (head >= 0.) { float ang = fract(atan(p.x / hw.x, p.y / hw.y) / 6.28318 + 1.); float back = fract(head - ang); a *= exp(-back * 5.) * 1.5 + .06; a += exp(-length(vec2(min(back, 1. - back) * 9., d / (hw.x * .09)))) * 1.2; }
        gl_FragColor = vec4(rgb, clamp(a, 0., 1.) * k); }` }));
  m.renderOrder = -1; scene.add(m);
  return { m, set(k, grow = 0, head = -1) { u.k.value = k; u.grow.value = grow; u.head.value = head; m.visible = k > .004; } };
}
/* 置き場の暗がり（中まで塗った、ぼけた札の形。grow で外へ広がる）。明るい光との差を作る */
function darkPool(scene, w) {
  const h = w * 86 / 59, u = { k: { value: 0 }, grow: { value: 0 }, hw: { value: new THREE.Vector2(w / 2, h / 2) } };
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w * 2.6, h * 2.2), new THREE.ShaderMaterial({ uniforms: u, vertexShader: PLAIN, transparent: true, depthWrite: false,
    fragmentShader: `uniform float k, grow; uniform vec2 hw; varying vec2 v;
      void main(){ vec2 p = (v - .5) * vec2(hw.x * 5.2, hw.y * 4.4); vec2 q = abs(p) - hw * (.55 + grow * .5); float d = length(max(q, 0.));
        float a = exp(-d * d / (hw.x * hw.x * .09)); gl_FragColor = vec4(.0, .0, .02, min(a * k * 1.1, .92)); }` }));
  m.renderOrder = -3; scene.add(m);
  return { m, set(k, grow = 0) { u.k.value = k; u.grow.value = grow; m.visible = k > .004; } };
}
/* 札の下の薄い影（高いほど広く薄い） */
function shadow(scene, w) {
  const u = { k: { value: 0 } };
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w * 1.6, w * 86 / 59 * 1.45), new THREE.ShaderMaterial({ uniforms: u, vertexShader: PLAIN, transparent: true, depthWrite: false,
    fragmentShader: `uniform float k; varying vec2 v; void main(){ vec2 p = (v - .5) * vec2(1.6, 1.45); float d = length(max(abs(p) - vec2(.36, .36), 0.)); gl_FragColor = vec4(0., 0., .02, k * exp(-d * d * 30.)); }` }));
  m.renderOrder = -2; scene.add(m);
  return { set(x, y, z, turn, flat) { const lift = clamp(z / 1.4); m.position.set(x + z * .12, y - z * .14, .008); m.rotation.z = turn; m.scale.setScalar(1 + lift * .35); u.k.value = .42 * (1 - lift * .75) * flat; m.visible = u.k.value > .01; } };
}

export function build(ctx) {
  const kind = ctx.kind, host = ctx.host || null;
  for (const a of host?.fx3dRoot?.()?.querySelector('#board')?.getAnimations?.() || []) { try { a.finish(); } catch { /* 終わりの無い動きはそのまま */ } } // 傾きの途中で測ると置き場がずれる
  const view = host ? host.fx3dView() : dummyView(), G = geometry(view), high = borrow(), env = high.env;
  const W = innerWidth, H = innerHeight, deg = G.deg;
  const K = Math.min(G.board.width / 5.8, G.board.height / 7.6);
  const at = r => ({ x: (r.left + r.width / 2 - view.cx) / K, y: -(r.top + r.height / 2 - view.cy) / K, w: r.width / K, h: r.height / K });

  const camera = new THREE.PerspectiveCamera(2 * Math.atan(H / 2 / P) * 180 / Math.PI, W / H, .1, 200);
  camera.position.set(-(view.cx - W / 2) / K, (view.cy - H / 2) / K, P / K);
  camera.zoom = G.k;
  camera.setViewOffset(W, H, -(view.cx - W / 2) * (1 - G.k), -((view.cy - H / 2) * (1 - G.k) + G.up), W, H);
  camera.updateProjectionMatrix(); camera.updateMatrixWorld();

  const scene = new THREE.Scene(), table = new THREE.Group();
  table.rotation.x = -deg; scene.add(table); scene.environment = env;
  scene.add(new THREE.AmbientLight(0xffffff, .55));
  const sun = new THREE.DirectionalLight(0xfff2da, 1.6); sun.position.set(-2.5, 3, 6); scene.add(sun);
  table.updateMatrixWorld(true);

  const ray = new THREE.Raycaster(), inv = new THREE.Matrix4().copy(table.matrixWorld).invert(), v3 = new THREE.Vector3();
  const onTable = (X, Y, z) => { ray.setFromCamera({ x: X / W * 2 - 1, y: 1 - Y / H * 2 }, camera); const r = ray.ray.clone().applyMatrix4(inv); return r.at((z - r.origin.z) / r.direction.z, new THREE.Vector3()); };
  const screen = p => { v3.copy(p).applyMatrix4(table.matrixWorld).project(camera); return [(v3.x + 1) / 2 * W, (1 - v3.y) / 2 * H]; };
  const unit = p => { const a = screen(p), b = screen(new THREE.Vector3(p.x + 1, p.y, p.z)); return Math.hypot(b[0] - a[0], b[1] - a[1]); };

  const tex = c => { const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; };
  const backCanvas = host ? host.fx3dBack() : blank('#6b3a14'), back = tex(backCanvas);
  const list = ctx.cards?.length ? ctx.cards : [{ uid: 0, code: null, seat: 0, zone: '0:mz:2' }];
  /* 卓の札の大きさ（マスの幅に対する割合）を、今の盤の札から測る。無ければ 72% */
  const fit = (() => {
    for (const c of Object.values(view.cards)) {
      if (!c.zone?.includes(':mz:') || !view.zones[c.zone] || c.rect.width >= c.rect.height) continue;   // 攻撃表示の札で測る
      const card = at(G.flat(c.rect)), zone = at(G.flat(view.zones[c.zone]));
      const r = card.w / zone.w; if (r > .5 && r < .98) return r;
    }
    return .72;
  })();

  /* 守備表示の札は小さい（卓の見た目：マスの幅の64%まで）。横向きは時計回り */
  const fitDef = view.size ? Math.min(.64, .92 * view.size.h / view.size.w) : .64, SIDE = -Math.PI / 2;
  const motes = softMotes(table, 500, { order: 3.6 });
  const items = list.map((c, i) => {
    const seat = c.seat ?? 0, zr = view.zones[c.zone] || view.zones[`${seat}:mz:2`] || view.zones['0:mz:2'], slot = at(G.flat(zr));
    const B = new THREE.Vector3(slot.x, slot.y, THICK / 2 + .006), sB = slot.w * (kind === 'set' ? fitDef : fit) / CW;
    let A = B.clone(), s0 = kind === 'flip' ? slot.w * fitDef / CW : sB, angle = 0;
    if (kind !== 'flip') {
      const hand = seat === 0 ? view.hand0 : view.hand1;
      const r = c.rect || view.cards[c.uid]?.rect || hand || { left: W / 2 - 27, top: H - 90, width: 54, height: 78 };
      A = onTable(r.left + r.width / 2, r.top + r.height / 2, .6); s0 = Math.min(r.width, 110) / (CW * unit(A)); angle = c.angle || 0;
    }
    const face = c.code && host ? tex(fieldFace(host.fx3dCard(c.code), c.atk, c.def)) : kind === 'set' && c.seat ? back : tex(blank('#3f7d9e')); // 相手のセットは表の絵を持たない
    const card = card3(face, back); table.add(card.g);
    const o = { ...c, i, seat, A, B, s0, sB, angle, card, shadow: shadow(table, CW * sB), ring: ring(table, CW * sB, kind === 'advance' || kind === 'high' ? [2.4, 1.7, .55] : kind === 'flip' ? [1.5, 1.8, 2.3] : [2, 1.85, 1.35]) };
    o.ring.m.position.set(B.x, B.y, .014);
    if (kind === 'high') {
      o.dark = darkPool(table, CW * sB); o.dark.m.position.set(B.x, B.y, .01);
      o.dust = ring(table, CW * sB, [2.3, 1.55, .6]); o.dust.m.position.set(B.x, B.y, .012);
      o.fromAbove = !c.rect && c.from !== 'hand' && c.from !== 'mzone'; // 墓地・デッキ・除外・EXから：置き場の真上に現れる
      if (c.from === 'mzone') { o.A = B.clone(); o.s0 = slot.w * fitDef / CW; } // 伏せ札がめくれて出る
      if (o.fromAbove) o.s0 = sB;
      o.startBack = c.from === 'mzone' || (!o.fromAbove && !!seat);
      o.startTurn = c.from === 'mzone' ? SIDE : -o.angle;
    }
    return o;
  });

  const P0 = new THREE.Vector3();
  const set = (o, p, s, rx, ry, rz, flat = 1) => { o.card.g.position.copy(p); o.card.g.scale.setScalar(s); o.card.g.rotation.set(rx, ry, rz); o.shadow.set(p.x, p.y, p.z, rz, flat * (1 - Math.abs(Math.sin(ry)) * .6)); };
  const arc = (o, e, h) => P0.set(lerp(o.A.x, o.B.x, e), lerp(o.A.y, o.B.y, e), lerp(o.A.z, h, e) + Math.sin(e * Math.PI) * h * .35);
  const spring = (tau, amp, life) => tau > 0 ? amp * Math.exp(-tau / life) * Math.sin(tau / 26) : 0; // 着地のしなり

  const SCENE = {
    normal(o, t) {
      const u = o.card.u, lift = out(seg(t, 0, 180)), e = io(seg(t, 150, 620)), fall = inn(seg(t, 700, 800));
      arc(o, e, 1); P0.y += .25 * lift * (1 - e); P0.z += .15 * lift * (1 - e) - .08 * bump(t, 620, 700);
      P0.z = lerp(P0.z, o.B.z, fall);
      const s = lerp(lerp(o.s0 * (1 + .08 * lift), o.sB * 1.14, e), o.sB, fall);
      const flipIn = o.seat ? Math.PI * (1 - io(seg(t, 180, 520))) : 0; // 相手の手札は裏向きから、飛びながら表に
      set(o, P0, s, G.deg * (1 - io(seg(t, 120, 620))), flipIn, -o.angle * (1 - lift), seg(t, 150, 300));
      u.bend.value = spring(t - 800, .11, 70) * (1 - seg(t, 940, 1000));
      o.ring.set(bump(t, 795, 1000) * .9, out(seg(t, 800, 1000)));
      const q = seg(t, 800, 990);
      if (q > 0 && q < 1) for (let n = 0; n < 22; n++) { const a = hash(n) * 6.283, d = out(q) * (.1 + hash(n + 1) * .28); motes.put(o.B.x + Math.cos(a) * (CW * o.sB * .52 + d), o.B.y + Math.sin(a) * (CH * o.sB * .52 + d), .06 + q * hash(n + 2) * .18, .008 + hash(n + 3) * .022, [2, 1.8, 1.2], 1 - q); }
    },
    advance(o, t, clock) {
      const u = o.card.u, lift = out(seg(t, 0, 220)), e = io(seg(t, 180, 720)), fall = inn(seg(t, 990, 1080));
      for (let n = 0; n < 90; n++) { // 置き場に残った光が、渦を描いて集まる
        const q = seg(t, hash(n) * 420, 560 + hash(n + 1) * 420); if (q <= 0 || q >= 1) continue;
        const a = hash(n + 2) * 6.283 + q * 3.4, d = (1 - io(q)) * (.55 + hash(n + 3) * .75) * o.sB, z = .1 + (1 - q) * hash(n + 4) * .6 + q * q * 1.1;
        motes.put(o.B.x + Math.cos(a) * d, o.B.y + Math.sin(a) * d * 1.2, z, .012 + hash(n + 5) ** 2 * .045, n % 4 ? [2.3, 1.7, .6] : [2.2, 2, 1.5], Math.sin(q * Math.PI));
        motes.put(o.B.x + Math.cos(a - .22) * d * 1.08, o.B.y + Math.sin(a - .22) * d * 1.3, z, .008 + hash(n + 5) ** 2 * .025, [2, 1.45, .5], Math.sin(q * Math.PI) * .45);
      }
      arc(o, e, 1.75); P0.z += .2 * bump(t, 720, 990); P0.z = lerp(P0.z, o.B.z, fall);
      const s = lerp(lerp(o.s0 * (1 + .08 * lift), o.sB * 1.22, e), o.sB, fall);
      const spin = io(seg(t, 440, 940)) * Math.PI * 2, flipIn = o.seat ? Math.PI * (1 - io(seg(t, 160, 440))) : 0;
      set(o, P0, s, G.deg * (1 - io(seg(t, 120, 640))), flipIn + spin, -o.angle * (1 - lift), seg(t, 180, 320));
      u.sheen.value = lerp(-.2, 1.2, seg(t, 860, 1060)); u.shine.value = bump(t, 860, 1060);
      u.bend.value = spring(t - 1080, .17, 90) * (1 - seg(t, 1320, 1400));
      u.rimC.value.set(1.1, .8, .28); u.rim.value = bump(t, 1060, 1400) * .8;
      o.ring.set(seg(t, 1075, 1110) * (1 - seg(t, 1310, 1400)), 0, out(seg(t, 1080, 1360)) % 1);
      const q = seg(t, 1080, 1360);
      if (q > 0 && q < 1) for (let n = 0; n < 40; n++) { const a = hash(n + 40) * 6.283, d = out(q) * (.15 + hash(n + 41) * .45); motes.put(o.B.x + Math.cos(a) * (CW * o.sB * .5 + d), o.B.y + Math.sin(a) * (CH * o.sB * .5 + d), .05 + Math.sin(q * Math.PI) * hash(n + 42) * .35, .01 + hash(n + 43) * .03, [2.3, 1.75, .65], 1 - q); }
    },
    /* レベル5以上（どの召喚方法でも同じ。先輩 12-16「くるくる回って強くドン！！」）：置き場が暗く沈み、金の光が渦を巻いて集まる（ため）
       → 札が上がりながら、金の火花の尾を引いてくるくる回る → 回り終わりに一瞬ためて → 真下へたたきつける（強いしなり・二重の衝撃の輪・飛び散る火花・表の閃光）
       → 縁を金の光が一周。置き場とそのすぐ外だけで収める */
    high(o, t) {
      const u = o.card.u, B = o.B, w = CW * o.sB, HIT = 1200;
      const lift = out(seg(t, 0, 260)), e = io(seg(t, 120, 700)), wind = io(seg(t, 1040, 1120)), fall = inn(seg(t, 1120, HIT)), land = t >= HIT;
      // ため：置き場の暗がりと、渦を巻いて集まる光
      o.dark.set(Math.min(1, seg(t, 0, 420)) * (1 - seg(t, 1550, 1900)) * (.85 + .15 * bump(t, HIT - 20, HIT + 260)), .25 + .35 * out(seg(t, 0, 900)) + .25 * out(seg(t, HIT, HIT + 300)));
      for (let n = 0; n < 120; n++) {
        const q = seg(t, hash(n) * 520, 640 + hash(n + 1) * 520); if (q <= 0 || q >= 1) continue;
        const a = hash(n + 2) * 6.283 + q * 4.2, d = (1 - io(q)) * (.45 + hash(n + 3) * .6) * o.sB, z = .05 + q * q * (.3 + hash(n + 4) * .9);
        motes.put(B.x + Math.cos(a) * d * 1.1, B.y + Math.sin(a) * d * 1.3, z, .02 + hash(n + 5) ** 2 * .07, n % 5 ? [2.5, 1.75, .55] : [2.4, 2.2, 1.7], Math.sin(q * Math.PI));
      }
      // 札：出発点から置き場の上へ（手札・墓地などの四角がある時はそこから。無い時は置き場の真上に現れる）。回り終わりに少し上へためてから、真下へ
      const top = 1.25;
      if (o.fromAbove) P0.set(B.x, B.y + .1, lerp(top + .6, top, out(seg(t, 0, 700))));
      else { P0.set(lerp(o.A.x, B.x, e), lerp(o.A.y, B.y + .1, e) + .2 * lift * (1 - e), lerp(o.A.z, top, e)); }
      P0.z += .28 * wind * (1 - fall); P0.y = lerp(P0.y, B.y, fall); P0.z = lerp(P0.z, B.z, fall);
      const grow = o.fromAbove ? out(seg(t, 0, 600)) : 1;
      let s = lerp(lerp(o.s0, o.sB * 1.15, e), o.sB, fall) * (o.fromAbove ? lerp(.25, 1, grow) : 1);
      if (land) s = o.sB * (1 - .05 * Math.exp(-(t - HIT) / 60) * Math.cos((t - HIT) / 22)); // たたきつけた反動
      // くるくる：縦の軸で3回まわる（速く回り、回り終わりで表がこちらを向いて止まる）
      const spin = io(seg(t, 150, 1060)) * Math.PI * 6;
      const flipIn = o.startBack ? Math.PI * (1 - io(seg(t, 150, 650))) : 0;
      const tiltBack = G.deg * (1 - io(seg(t, 100, 700))) + .22 * wind * (1 - fall); // ためる間、少しこちらへ起き上がる
      set(o, P0, s, tiltBack, flipIn + spin, lerp(o.startTurn, 0, io(seg(t, 100, 650))), seg(t, 120, 360));
      // 回る間：札のまわりに金の火花の尾
      const sp = seg(t, 200, 1080);
      if (sp > 0 && sp < 1) for (let n = 0; n < 36; n++) {
        const a = spin - hash(n + 90) * 1.6, r = w * .62 * s / o.sB, h = (hash(n + 91) - .5) * CH * s * .9;
        motes.put(P0.x + Math.cos(a) * r, P0.y + h * Math.cos(G.deg), P0.z + Math.sin(a) * r * .5 + h * Math.sin(G.deg), .012 + hash(n + 92) * .03, n % 4 ? [2.7, 1.85, .55] : [2.4, 2.3, 1.9], Math.sin(sp * Math.PI) * (1 - hash(n + 93) * .5));
      }
      // ため：表を光がなでる。着地：表に閃光
      u.sheen.value = lerp(-.25, 1.25, seg(t, 1000, 1180)); u.shine.value = Math.max(bump(t, 1000, 1180) * .9, bump(t, HIT - 10, HIT + 220) * 1.6);
      u.rimC.value.set(1.15, .78, .25); u.rim.value = Math.max(bump(t, 900, 1150) * .6, bump(t, HIT, 1850) * 1.1);
      u.bend.value = (land ? spring(t - HIT, .34, 100) : -.08 * fall) * (1 - seg(t, 1700, 1850));
      // 着地：二重の衝撃の輪と、縁を一周する金の光
      o.ring.set(seg(t, HIT - 5, HIT + 25) * (1 - seg(t, 1650, 1850)), .1 * out(seg(t, HIT, HIT + 200)), out(seg(t, HIT, 1650)) % 1);
      o.dust.set((1 - seg(t, HIT + 20, 1800)) * seg(t, HIT - 5, HIT + 15) * 1.2, .05 + out(seg(t, HIT, 1800)) * 1.05);
      const q = seg(t, HIT, 1750);
      if (q > 0 && q < 1) for (let n = 0; n < 110; n++) {
        const a = hash(n + 60) * 6.283, d = out(q) * (.12 + hash(n + 61) * .7), up = n % 3 === 0;
        motes.put(B.x + Math.cos(a) * (w * .5 + d), B.y + Math.sin(a) * (w * .73 + d), up ? .05 + Math.sin(q * Math.PI) * hash(n + 62) * .8 : .02 + hash(n + 62) * .07,
          up ? .018 + hash(n + 63) * .045 : .03 + hash(n + 63) * .06, up ? [3, 2, .65] : [1.3, 1, .6], (1 - q) * (up ? 1 : .75));
      }
    },
    set(o, t) {
      const u = o.card.u, lift = out(seg(t, 0, 160)), e = io(seg(t, 120, 520)), slide = out(seg(t, 520, 720));
      const back0 = o.seat ? -.3 : .3, sx = o.B.x, sy = o.B.y - back0 * o.sB * (1 - slide); // 手前から、すべり込む
      P0.set(lerp(o.A.x, sx, e), lerp(o.A.y + .2 * lift, sy, e), lerp(o.A.z, .12, e) + Math.sin(e * Math.PI) * .22);
      P0.z = lerp(P0.z, o.B.z, out(seg(t, 520, 640)));
      const s = lerp(o.s0, o.sB, e);
      const turn = o.seat ? Math.PI : Math.PI * io(seg(t, 100, 460));
      set(o, P0, s, G.deg * (1 - e), turn, lerp(-o.angle * (1 - lift), SIDE, io(seg(t, 140, 520))), seg(t, 150, 300));
      u.sheen.value = lerp(-.1, 1.1, seg(t, 560, 780)); u.shine.value = bump(t, 560, 780) * .22;
      o.ring.set(0);
    },
    flip(o, t) {
      const u = o.card.u, peek = out(seg(t, 0, 200)), rise = io(seg(t, 170, 600)), fall = inn(seg(t, 690, 800));
      const up = lerp(.16 * peek, .95, rise);
      P0.set(o.B.x, o.B.y + .08 * rise * (1 - fall), lerp(o.B.z + up, o.B.z, fall));
      const s = lerp(o.s0, o.sB, io(seg(t, 200, 620))) * (1 + .16 * rise * (1 - fall));
      const turn = io(seg(t, 230, 640));
      set(o, P0, s, -.34 * peek * (1 - rise), Math.PI * (1 - turn), SIDE * (1 - io(seg(t, 200, 620))));
      u.sheen.value = lerp(-.15, 1.2, seg(t, 660, 890)); u.shine.value = bump(t, 660, 890);
      u.bend.value = spring(t - 800, .08, 60) * (1 - seg(t, 860, 900));
      u.rimC.value.set(.6, .8, 1.2); u.rim.value = bump(t, 250, 780) * .55;
      o.ring.set(bump(t, 790, 900) * .7, out(seg(t, 790, 900)));
    },
  };

  const END = DUR[kind];
  const paint = t => {
    motes.begin();
    for (const o of items) SCENE[kind](o, t, t / 1000);
    motes.end();
  };

  const canvas = high.r.domElement;
  high.r.setPixelRatio(Math.min(2, devicePixelRatio || 1)); high.r.setSize(W, H, false);
  { const b = high.r.getDrawingBufferSize(new THREE.Vector2()); high.post.size(b.x, b.y); const t = high.post.target; if (!t.depthBuffer) { t.depthBuffer = true; t.dispose(); } }
  const render = () => high.post.render(scene, camera);
  const SAMPLES = [.15, .35, .6, .82, .92].map(p => DUR[kind] * p);

  let mounted = false, failed = false, gone = false;
  const api = {
    end: END,
    layout() {},
    async compile(stopped) { return compileBit(scene, camera, [[high.r, high.post.target, 0, env]], SAMPLES.map(x => () => paint(x)), stopped); },
    draw(t) {
      if (failed || gone) return;
      try {
        if (!host) { for (const x of SAMPLES) { paint(x); render(); } return; }
        paint(Math.min(t, END));
        render();
        if (!mounted) {
          mounted = true;
          canvas.style.cssText = 'position:fixed;left:0;top:0;width:100%;height:100%;pointer-events:none;z-index:40';
          host.fx3dOverlay(canvas);
        }
        for (const o of items) if (view.cards[o.uid]) host.fx3dHide(o.uid, false); // 本物の札は、演出が描く写しと入れ替える
      } catch (e) {
        if (!mounted) throw e;
        console.warn('[演出] 途中で描けない→切り上げ', e && e.message || e); failed = true; this.end = 0; high.r.clear();
      }
    },
    dispose() {
      if (gone) return;
      gone = true;
      high.r.setRenderTarget(null); high.r.clear(); canvas.remove();
      scene.traverse(o => { o.geometry?.dispose(); if (o.isInstancedMesh) o.dispose(); for (const m of [o.material].flat()) { if (!m) continue; m.map?.dispose(); m.uniforms?.map?.value?.dispose(); } });
      park([high]); pool.push(high);
    },
  };
  return api;
}

/** 描く準備（デュエルの始めに1回。出す時に固まらないように） */
export async function prepare() {
  for (const kind of Object.keys(DUR)) { const a = build({ host: null, kind }); await a.compile(() => false); a.draw(0); a.dispose(); }
}

/** 流す（組み立て→最初のコマはすぐ描く）。done は動きが終わったら解けて、最後のコマは残る。片づけは stop()。ctx.onFrame＝1コマごとに呼ぶ（本物の札を隠し直すため） */
export function play(ctx) {
  const api = build(ctx);
  let raf = 0, t0 = null, ok, ng;
  const done = new Promise((a, b) => { ok = a; ng = b; });
  const stop = () => { cancelAnimationFrame(raf); api.dispose(); ok(); };
  const tick = now => {
    raf = requestAnimationFrame(tick);
    if (t0 === null) t0 = now;
    try { ctx.onFrame?.(); api.draw(now - t0); if (now - t0 >= api.end + 30) { cancelAnimationFrame(raf); ok(); } } catch (e) { cancelAnimationFrame(raf); ng(e); }
  };
  try { api.draw(0); } catch (e) { api.dispose(); throw e; }
  raf = requestAnimationFrame(tick);
  return { done, stop };
}

/* 卓の札は下が黒い数字欄。飛んでいる札も同じ形にして、着いた所で見た目が変わらないようにする */
export function fieldFace(src, atk, def) {
  if (atk === undefined || def === undefined) return src;
  const c = document.createElement('canvas'), W = c.width = src.width, H = c.height = src.height, x = c.getContext('2d');
  x.drawImage(src, 0, 0);
  x.fillStyle = '#14100c'; x.fillRect(W * .06, H * .755, W * .88, H * .2); x.strokeStyle = '#c9a552'; x.lineWidth = W * .012; x.strokeRect(W * .06, H * .755, W * .88, H * .2);
  x.fillStyle = '#fff'; x.textBaseline = 'middle'; x.textAlign = 'center'; x.font = `900 ${H * .11}px system-ui, sans-serif`;
  x.fillText(String(atk), W * .36, H * .858, W * .5);
  x.font = `700 ${H * .065}px system-ui, sans-serif`; x.fillStyle = '#d8d2c4'; x.fillText('/' + def, W * .76, H * .868, W * .3);
  return c;
}
function blank(color) { const c = document.createElement('canvas'); c.width = 236; c.height = 344; const x = c.getContext('2d'); x.fillStyle = color; x.fillRect(0, 0, 236, 344); return c; }
