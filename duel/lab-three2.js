// Three.js 作り込み版：櫃は形そのもの（面取り・段・蓋の厚み・取っ手・留め金・彫り）、金属の映りこみ、影、光のにじみ、奥行きのある穴
import * as THREE from 'https://cdnjs.cloudflare.com/ajax/libs/three.js/0.170.0/three.module.min.js';
import { state, seg, out, io, lerp, SEEDS, FADE_AT, cardCanvas, dotCanvas, run, fail } from './lab-common.js';

const W1 = 1, D1 = .72, T = .3, SLIDE = .76, BACK = .62;
const V = (x, y, z) => new THREE.Vector3(x, y, z);
const cv = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };

/* ---- 蓋の彫り：高さの絵から、凹凸（法線）と色を作る ---- */
const EW = 768, EH = 528;
/** 目の外形（レンズ形）。単位は櫃の横幅＝1。上半分の点（下は上下を返す） */
const LID_PTS = [[-.285, 0], [-.215, .022], [-.12, .108], [0, .142], [.12, .108], [.215, .022], [.285, 0]];
function engraving() {
  const h = cv(EW, EH), x = h.getContext('2d');
  x.fillStyle = '#b0b0b0'; x.fillRect(0, 0, EW, EH);
  x.lineCap = x.lineJoin = 'round';
  x.filter = 'blur(2.5px)';
  const frame = (m, w, c) => { x.strokeStyle = c; x.lineWidth = w; x.strokeRect(m, m, EW - m * 2, EH - m * 2); };
  frame(16, 12, '#303030'); frame(34, 8, '#f0f0f0'); frame(96, 8, '#303030');
  // 縁の帯：階段の文様と丸
  x.fillStyle = '#383838';
  for (let i = 0; i < 17; i++) for (const y of [52, EH - 76]) { const px = 56 + i * 39; x.fillRect(px, y + 14, 26, 8); x.fillRect(px + 7, y + 4, 12, 10); }
  for (let i = 0; i < 8; i++) for (const px of [64, EW - 64]) { x.beginPath(); x.arc(px, 130 + i * 38, 12, 0, Math.PI * 2); x.fill(); }
  // 目の座：レンズ形に彫り下げ、まわりに二重の溝
  const k = EW / .81, lens = m => { x.beginPath(); LID_PTS.forEach(([a, b], i) => x[i ? 'lineTo' : 'moveTo'](EW / 2 + a * k * m, EH / 2 - b * k * m)); [...LID_PTS].reverse().forEach(([a, b]) => x.lineTo(EW / 2 + a * k * m, EH / 2 + b * k * m)); x.closePath(); };
  x.fillStyle = '#404040'; lens(1.04); x.fill(); x.strokeStyle = '#202020'; x.lineWidth = 9; lens(1.14); x.stroke();
  x.filter = 'none';
  const src = x.getImageData(0, 0, EW, EH).data, at = (i, j) => src[(Math.min(EH - 1, Math.max(0, j)) * EW + Math.min(EW - 1, Math.max(0, i))) * 4] / 255;
  const nc = cv(EW, EH), cc = cv(EW, EH), n = nc.getContext('2d').createImageData(EW, EH), c = cc.getContext('2d').createImageData(EW, EH);
  for (let j = 0; j < EH; j++) for (let i = 0; i < EW; i++) {
    const o = (j * EW + i) * 4, dx = (at(i + 2, j) - at(i - 2, j)) * 2.6, dy = (at(i, j + 2) - at(i, j - 2)) * 2.6, l = Math.hypot(dx, dy, 1);
    n.data[o] = 128 - 127 * dx / l; n.data[o + 1] = 128 + 127 * dy / l; n.data[o + 2] = 128 + 127 / l; n.data[o + 3] = 255;
    const v = at(i, j), k = .42 + .58 * Math.min(1, v / .69), grain = 1 - Math.random() * .05; // 溝の奥は暗い金
    c.data[o] = 255 * k * grain; c.data[o + 1] = 199 * k * k ** .3 * grain; c.data[o + 2] = 92 * k * k * grain; c.data[o + 3] = 255;
  }
  nc.getContext('2d').putImageData(n, 0, 0); cc.getContext('2d').putImageData(c, 0, 0);
  return { normal: nc, color: cc };
}

function rounded(w, h, r, path = new THREE.Shape()) {
  const x = -w / 2, y = -h / 2;
  path.moveTo(x + r, y); path.lineTo(x + w - r, y); path.quadraticCurveTo(x + w, y, x + w, y + r); path.lineTo(x + w, y + h - r); path.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  path.lineTo(x + r, y + h); path.quadraticCurveTo(x, y + h, x, y + h - r); path.lineTo(x, y + r); path.quadraticCurveTo(x, y, x + r, y);
  return path;
}
/** 角を丸め、ふちを面取りした板（z は z0〜z0+d）。hole を指定すると枠になる */
function slab(w, h, d, z0, { r = .05, bevel = .014, hole = null } = {}) {
  const s = rounded(w - bevel * 2, h - bevel * 2, r);
  if (hole) s.holes.push(rounded(hole[0] + bevel * 2, hole[1] + bevel * 2, r * .5, new THREE.Path()));
  const g = new THREE.ExtrudeGeometry(s, { depth: Math.max(.002, d - bevel * 2), bevelThickness: bevel, bevelSize: bevel, bevelSegments: 3, curveSegments: 6 });
  g.translate(0, 0, z0 + bevel); return g;
}

function buildChest() {
  const std = (color, rough, extra = {}) => new THREE.MeshStandardMaterial({ color, metalness: 1, roughness: rough, ...extra });
  const gold = std(0xffc45a, .3), deep = std(0xb98526, .38), pale = std(0xffe09a, .16);
  const lapis = std(0x2456c8, .2, { metalness: .5 }), red = std(0xb02818, .22, { metalness: .5 }), black = new THREE.MeshBasicMaterial({ color: 0x000000 });
  const chest = new THREE.Group(), lid = new THREE.Group(), latch = new THREE.Group();
  const add = (g, m, parent = chest, x = 0, y = 0, z = 0) => { const o = new THREE.Mesh(g, m); o.position.set(x, y, z); o.castShadow = true; o.receiveShadow = m !== black; parent.add(o); return o; };
  const ih = [W1 - .2, D1 - .2], z0 = -T / 2;
  // 台座（2段）・胴・口の段
  add(slab(W1 + .09, D1 + .09, .05, z0 - .05, { r: .07 }), gold);
  add(slab(W1 + .045, D1 + .045, .035, z0 - .004, { r: .06, hole: ih }), pale);
  add(slab(W1 - .035, D1 - .035, T - .08, z0 + .03, { r: .04, hole: ih }), deep);
  add(slab(W1 + .035, D1 + .035, .036, T / 2 - .052, { r: .06, hole: ih }), pale);
  add(slab(W1, D1, .034, T / 2 - .02, { r: .055, hole: ih }), gold);
  // 内側は真っ黒
  add(new THREE.PlaneGeometry(ih[0] + .02, ih[1] + .02), black, chest, 0, 0, z0 + .004).castShadow = false;
  add(slab(ih[0] + .004, ih[1] + .004, T - .03, z0 + .004, { r: .02, bevel: .001, hole: [ih[0] - .012, ih[1] - .012] }), black);
  // 側面の浮き彫り板・柱・石・鋲
  const stud = new THREE.SphereGeometry(.017, 12, 8), gem = new THREE.CapsuleGeometry(.014, .07, 3, 8), post = new THREE.CylinderGeometry(.034, .038, T - .02, 12);
  for (const sx of [-1, 1]) for (const sy of [-1, 1]) {
    add(post, gold, chest, sx * (W1 / 2 - .022), sy * (D1 / 2 - .022), -.012).rotation.x = Math.PI / 2;
    add(stud, pale, chest, sx * (W1 / 2 - .035), sy * (D1 / 2 - .035), T / 2 + .018).scale.set(1.5, 1.5, 1);
  }
  for (const sy of [-1, 1]) for (let i = 0; i < 11; i++) { if (i === 5) continue; const x = (i - 5) * .075; add(gem, i % 2 ? lapis : red, chest, x, sy * (D1 / 2 - .016), -.012).rotation.x = Math.PI / 2; add(stud, pale, chest, x, sy * (D1 / 2 + .004), -.115).scale.setScalar(.55); }
  // 取っ手（左右の輪と受け金）
  for (const sx of [-1, 1]) {
    for (const y of [-.12, .12]) add(slab(.05, .07, .05, -.025, { r: .012, bevel: .01 }), gold, chest, sx * (W1 / 2 - .005), y, .03);
    const ring = add(new THREE.TorusGeometry(.12, .017, 10, 28, Math.PI), pale, chest, sx * (W1 / 2 + .025), 0, .03);
    ring.rotation.set(0, sx * .55, -sx * Math.PI / 2, 'ZYX');
  }
  // 留め金（手前）
  add(slab(.13, .03, .1, -.05, { r: .01, bevel: .008 }), gold, chest, 0, -D1 / 2 - .012, .02);
  latch.position.set(0, -D1 / 2 - .036, T / 2 + .02); chest.add(latch);
  add(slab(.08, .02, .11, -.1, { r: .008, bevel: .006 }), pale, latch);
  add(stud, red, latch, 0, -.013, -.06).scale.setScalar(1.3);
  // 蓋：厚い板＋2段の盛り上がり＋彫り
  const L0 = T / 2 + .016, lw = W1 - .09, lh = D1 - .09;
  add(slab(lw, lh, .08, L0, { r: .045, bevel: .022 }), gold, lid);
  add(slab(lw - .07, lh - .07, .035, L0 + .07, { r: .03 }), deep, lid);
  const e = engraving(), tx = (c, srgb) => { const t = new THREE.CanvasTexture(c); t.anisotropy = 4; if (srgb) t.colorSpace = THREE.SRGBColorSpace; return t; };
  const fw = lw - .1, fh = lh - .1, top = L0 + .1055;
  add(new THREE.PlaneGeometry(fw, fh), new THREE.MeshStandardMaterial({ map: tx(e.color, true), normalMap: tx(e.normal), normalScale: new THREE.Vector2(1.5, 1.5), metalness: 1, roughness: .3 }), lid, 0, 0, top).castShadow = false;
  const lens = new THREE.Shape();
  lens.moveTo(...LID_PTS[0]); lens.splineThru(LID_PTS.slice(1).map(p => new THREE.Vector2(...p))); lens.splineThru([...LID_PTS].reverse().slice(1).map(([a, b]) => new THREE.Vector2(a, -b)));
  add(new THREE.ShapeGeometry(lens, 24), std(0x16307a, .28, { metalness: .7 }), lid, 0, 0, top + .002).castShadow = false;
  // まぶた：中ほどが太く、両端がとがる弓
  const bow = sign => {
    const curve = new THREE.CatmullRomCurve3(LID_PTS.map(([a, b]) => V(a, b * sign, 0))), SEG = 64, RAD = 14;
    const g = new THREE.TubeGeometry(curve, SEG, .031, RAD), p = g.attributes.position, c = V(0, 0, 0), q = V(0, 0, 0);
    for (let i = 0; i <= SEG; i++) { curve.getPointAt(i / SEG, c); const w = .12 + .88 * Math.sin(Math.PI * i / SEG) ** .6; for (let j = 0; j <= RAD; j++) { const n = i * (RAD + 1) + j; q.fromBufferAttribute(p, n).sub(c).multiplyScalar(w).add(c); p.setXYZ(n, q.x, q.y, q.z); } }
    g.computeVertexNormals(); add(g, pale, lid, 0, 0, top + .012).scale.z = .85;
  };
  bow(1); bow(-1);
  add(new THREE.TorusGeometry(.076, .024, 18, 56), pale, lid, 0, 0, top + .012).scale.z = .85;
  add(new THREE.TorusGeometry(.031, .012, 14, 40), gold, lid, 0, 0, top + .012);
  for (const sx of [-1, 1]) for (const sy of [-1, 1]) add(stud, red, lid, sx * (lw / 2 - .035), sy * (lh / 2 - .035), L0 + .085);
  add(slab(.05, .16, .035, 0, { r: .015, bevel: .01 }), pale, lid, -lw / 2 + .012, 0, L0 + .06); // 引き手
  chest.add(lid);
  return { chest, lid, latch, metals: [gold, deep, pale, lapis, red] };
}

/** 金の面に映りこむ周りの景色（暗い部屋と、いくつかの明かり） */
function environment(renderer) {
  const s = new THREE.Scene();
  s.add(new THREE.Mesh(new THREE.SphereGeometry(10, 24, 16), new THREE.ShaderMaterial({ side: THREE.BackSide,
    vertexShader: 'varying vec3 p; void main(){ p = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }',
    fragmentShader: 'varying vec3 p; void main(){ vec3 d = normalize(p); vec3 c = mix(vec3(.05,.03,.015), vec3(.5,.38,.22), smoothstep(-.6,.9,d.y*.6+d.z*.6)); gl_FragColor = vec4(c,1.); }' })));
  const panel = (x, y, z, w, h, r, g, b) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(r, g, b), side: THREE.DoubleSide })); m.position.set(x, y, z); m.lookAt(0, 0, 0); s.add(m); };
  panel(-5, 4, 5, 4, 2.5, 6, 5.2, 4); panel(6, 1, 3, 1, 6, 3, 2.4, 1.5); panel(0, -6, 3, 7, 1.2, 1.6, 1.1, .6); panel(2, 6, -1, 5, 1, 1, 1.2, 1.8);
  const pm = new THREE.PMREMGenerator(renderer), t = pm.fromScene(s, .03).texture; pm.dispose(); return t;
}

/** 光のにじみ：まぶしい所だけを小さくしてぼかし、足して重ねる */
function bloomPipeline(renderer) {
  const rt = (samples = 0) => new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples, depthBuffer: samples > 0 });
  const main = rt(4), a = rt(), b = rt(), c = rt(), d = rt();
  const cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1), scene = new THREE.Scene(), quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)); scene.add(quad);
  const pass = (fragmentShader, uniforms) => new THREE.ShaderMaterial({ uniforms, depthTest: false, depthWrite: false, vertexShader: 'varying vec2 v; void main(){ v = uv; gl_Position = vec4(position.xy,0.,1.); }', fragmentShader: 'varying vec2 v; ' + fragmentShader });
  const bright = pass('uniform sampler2D map; void main(){ vec3 c = texture2D(map,v).rgb; float l = max(c.r,max(c.g,c.b)); gl_FragColor = vec4(c * smoothstep(.75,1.6,l),1.); }', { map: { value: null } });
  const blur = pass('uniform sampler2D map; uniform vec2 d; void main(){ vec3 c = texture2D(map,v).rgb*.227; c += (texture2D(map,v+d*1.385).rgb+texture2D(map,v-d*1.385).rgb)*.316; c += (texture2D(map,v+d*3.231).rgb+texture2D(map,v-d*3.231).rgb)*.07; gl_FragColor = vec4(c,1.); }', { map: { value: null }, d: { value: new THREE.Vector2() } });
  const final = pass(`uniform sampler2D map, s1, s2; void main(){ vec3 c = texture2D(map,v).rgb + texture2D(s1,v).rgb*.55 + texture2D(s2,v).rgb*.7;
    c = mix(c, .8 + .2 * (1. - exp(-(c - .8) / .2)), step(.8, c)); gl_FragColor = vec4(pow(c, vec3(1./2.2)), 1.); }`, { map: { value: null }, s1: { value: null }, s2: { value: null } });
  const draw = (m, target) => { quad.material = m; renderer.setRenderTarget(target); renderer.render(scene, cam); };
  const blurTo = (from, tmp, to) => { blur.uniforms.map.value = from.texture; blur.uniforms.d.value.set(1 / tmp.width, 0); draw(blur, tmp); blur.uniforms.map.value = tmp.texture; blur.uniforms.d.value.set(0, 1 / tmp.height); draw(blur, to); };
  return {
    size(w, h) { main.setSize(w, h); a.setSize(w >> 2, h >> 2); b.setSize(w >> 2, h >> 2); c.setSize(w >> 3, h >> 3); d.setSize(w >> 3, h >> 3); },
    render(sc, camera) {
      renderer.setRenderTarget(main); renderer.render(sc, camera);
      bright.uniforms.map.value = main.texture; draw(bright, a); blurTo(a, b, a); blurTo(a, d, c);
      final.uniforms.map.value = main.texture; final.uniforms.s1.value = a.texture; final.uniforms.s2.value = c.texture; draw(final, null);
    },
  };
}

async function main() {
  const renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(1.75, devicePixelRatio || 1));
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  document.body.appendChild(renderer.domElement);
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(35, 1, .1, 100);
  scene.environment = environment(renderer);
  const post = bloomPipeline(renderer);
  const tex = c => { const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; };

  // 盤面。穴の中は透けて、奥の漏斗が見える
  const bu = { glow: { value: 0 }, zone: { value: .3 }, time: { value: 0 }, warp: { value: 0 }, dark: { value: 0 }, size: { value: new THREE.Vector2(1, 1) }, hr: { value: 0 }, open: { value: 0 } };
  const board = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.ShaderMaterial({ uniforms: bu, transparent: true, depthWrite: false,
    vertexShader: 'varying vec2 v; void main(){ v = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }',
    fragmentShader: `varying vec2 v; uniform float time, warp, dark, hr, open, glow, zone; uniform vec2 size;
      float hash(vec2 p){ vec3 v = fract(vec3(p.xyx) * .1031); v += dot(v, v.yzx + 33.33); return fract((v.x + v.y) * v.z); }
      float noise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(hash(i), hash(i + vec2(1,0)), f.x), mix(hash(i + vec2(0,1)), hash(i + 1.), f.x), f.y); }
      float fbm(vec2 p){ return .55 * noise(p) + .3 * noise(p * 2.1 + 3.) + .15 * noise(p * 4.3 + 7.); }
      float line(float d, float w){ return 1. - smoothstep(0., w, abs(d)); }
      vec3 bg(vec2 q){
        float r = length(q), a = atan(q.y, q.x);
        // 流れる霧の光
        vec2 w = vec2(fbm(q * 1.6 + vec2(time * .12, 0.)), fbm(q * 1.6 - vec2(0., time * .1)));
        float n = fbm(q * 2.2 + w * 2. + vec2(-time * .08, time * .05));
        vec3 c = mix(vec3(.004,.022,.018), vec3(.022,.11,.075), n) * (1.25 - .4 * min(r, 2.));
        c += vec3(.35,.22,.04) * pow(n, 4.) * (.35 + glow);
        // 中心から回る光の筋
        c += vec3(.30,.20,.05) * pow(.5 + .5 * sin(a * 12. + time * .8 + n * 2.), 6.) * exp(-r * 1.4) * (.25 + glow);
        // 回る魔法陣
        float ring = line(r - .86, .008) + line(r - .98, .005) + line(r - 1.34, .006);
        float ticks = step(.55, sin((a + time * .25) * 36.)) * step(abs(r - .92), .035);
        float star = line(r * cos(mod(a - time * .18, .7854) - .3927) - .74, .006) * step(r, .86);
        float dashes = step(.2, sin((a - time * .35) * 14.)) * line(r - 1.18, .006);
        c += vec3(.55,.38,.08) * (ring + ticks + star + dashes) * (.12 + .75 * glow);
        // 置き場の枠：光が流れる
        vec2 z = vec2(zone, zone * 1.3), p = q; float row = abs(p.y) / z.y;
        float ry = row < 1.725 ? 1.15 : 2.3; float col = clamp(floor(p.x / (z.x * 1.08) + .5), -2., 2.);
        vec2 d = abs(vec2(p.x - col * z.x * 1.08, abs(p.y) - ry * z.y)) - z * .5;
        float box = line(max(d.x, d.y), .007) + line(p.y, .006);
        float flow = pow(.5 + .5 * sin((q.x + q.y) * 4. - time * 2.2), 8.);
        c += (vec3(.10,.17,.11) + vec3(.5,.4,.12) * flow) * box;
        // またたく光の点
        vec2 g = q * 7. + vec2(0., -time * .5); float h = hash(floor(g));
        c += vec3(.9,.7,.25) * step(.9, h) * (1. - smoothstep(0., .16, length(fract(g) - .5))) * (.5 + .5 * sin(time * 3. + h * 40.));
        return c;
      }
      void main(){ vec2 p = (v - .5) * size; float r = length(p); float k = warp * exp(-max(r - hr, 0.) * 3.2);
        float a = k * (1.8 + .3 * sin(r * 14. - time * 6.)); float c = cos(a), s = sin(a); vec2 q = mat2(c, s, -s, c) * p * (1. + k * .3);
        vec3 col = bg(q); col = mix(col, vec3(.002,.001,.005), dark);
        float inside = (1. - smoothstep(hr - .02, hr + .01, r)) * open;
        float edge = exp(-pow((r - hr) / .045, 2.)) * open * (.75 + .25 * sin(atan(p.y, p.x) * 5. + time * 8.));
        gl_FragColor = vec4(col + vec3(.9,.3,1.9) * edge, max(1. - inside, edge)); }` }));
  board.position.z = -BACK; board.renderOrder = 1; scene.add(board);

  // 穴の中：奥へ細くなる漏斗。渦を描いて、底は真っ黒
  const fu = { time: { value: 0 } };
  const prof = Array.from({ length: 24 }, (_, i) => { const f = i / 23; return new THREE.Vector2(Math.max(.001, (1 - f) ** 1.5), f * 2.2); });
  const funnel = new THREE.Mesh(new THREE.LatheGeometry(prof, 56), new THREE.ShaderMaterial({ uniforms: fu, side: THREE.DoubleSide,
    vertexShader: 'varying vec2 v; void main(){ v = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }',
    fragmentShader: `varying vec2 v; uniform float time;
      void main(){ float d = v.y; float s = pow(.5 + .5 * sin(v.x * 6.2832 * 5. + d * 16. - time * 7.), 4.); float ring = pow(.5 + .5 * sin(d * 40. - time * 9.), 8.);
        float f = pow(max(0., 1. - d * 1.6), 2.); gl_FragColor = vec4(vec3(.32,.07,.8) * (s + .35 * ring + .12) * f * 1.5, 1.); }` }));
  funnel.rotation.x = -Math.PI / 2; funnel.position.z = -BACK; scene.add(funnel);

  const key = new THREE.DirectionalLight(0xfff0d0, 2.4); key.position.set(-1.2, 1.5, 2.6); key.castShadow = true; key.shadow.mapSize.set(1024, 1024);
  Object.assign(key.shadow.camera, { left: -1.4, right: 1.4, top: 1.4, bottom: -1.4, near: .5, far: 6 }); key.shadow.bias = -.0006; key.shadow.normalBias = .01; key.shadow.radius = 4; scene.add(key);
  const rim = new THREE.DirectionalLight(0x9a6cff, 0); rim.position.set(.8, -1.5, .2); scene.add(rim);
  const lamp = new THREE.PointLight(0xffb030, 0, 4, 1.4); lamp.position.set(0, .2, .8); scene.add(lamp);
  const shadow = new THREE.Mesh(new THREE.PlaneGeometry(6, 6), new THREE.ShadowMaterial({ opacity: .5, depthWrite: false })); shadow.position.z = -.3; shadow.receiveShadow = true; shadow.renderOrder = 2; scene.add(shadow);

  const { chest, lid, latch, metals } = buildChest(); scene.add(chest);
  const base = metals.map(m => m.color.clone());

  const card = new THREE.Mesh(new THREE.PlaneGeometry(.36, .36 * 344 / 236), new THREE.MeshBasicMaterial({ map: tex(cardCanvas()), transparent: true, side: THREE.DoubleSide }));
  card.renderOrder = 3; scene.add(card);

  const dot = tex(dotCanvas());
  const glowSprite = color => { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: dot, color, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })); s.renderOrder = 4; scene.add(s); return s; };
  const aura = glowSprite(0xffa818);

  const N = 300, pos = new Float32Array(N * 3), col = new Float32Array(N * 3), size = new Float32Array(N);
  const pg = new THREE.BufferGeometry();
  pg.setAttribute('position', new THREE.BufferAttribute(pos, 3)); pg.setAttribute('color', new THREE.BufferAttribute(col, 3)); pg.setAttribute('size', new THREE.BufferAttribute(size, 1));
  const pu = { map: { value: dot }, px: { value: 1 } };
  const points = new THREE.Points(pg, new THREE.ShaderMaterial({ uniforms: pu, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, vertexColors: true,
    vertexShader: 'attribute float size; uniform float px; varying vec3 c; void main(){ c = color; vec4 mv = modelViewMatrix * vec4(position,1.); gl_PointSize = size * px / -mv.z; gl_Position = projectionMatrix * mv; }',
    fragmentShader: 'uniform sampler2D map; varying vec3 c; void main(){ gl_FragColor = vec4(c * texture2D(map, gl_PointCoord).a, 1.); }' }));
  points.renderOrder = 5; points.frustumCulled = false; scene.add(points);

  const flash = document.createElement('div'); flash.style.cssText = 'position:fixed;inset:0;background:#ffd65a;opacity:0;pointer-events:none;z-index:1'; document.body.appendChild(flash);

  let W = 0, H = 0;
  const layout = () => {
    W = innerWidth; H = innerHeight; renderer.setSize(W, H, false); camera.aspect = W / H;
    const px = Math.min(260, W * .44, H * .36), viewH = H / px, tan = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)), dist = viewH / 2 / tan;
    camera.position.set(0, 0, dist); camera.updateProjectionMatrix();
    const s = (dist + BACK) / dist, bw = viewH * camera.aspect * s * 1.04, bh = viewH * s * 1.04;
    board.scale.set(bw, bh, 1); bu.size.value.set(bw, bh);
    bu.zone.value = Math.min(W / 5.6, H / 8) / px * s;
    const buf = renderer.getDrawingBufferSize(new THREE.Vector2()); post.size(buf.x, buf.y);
    pu.px.value = buf.y / 2 / tan;
  };

  const draw = t => {
    if (innerWidth !== W || innerHeight !== H) layout();
    const S = state(t), F = S.fade, R = S.roll, time = t / 1000;
    const hr = .86 * S.hole, open = Math.min(1, S.hole * 3) * F;
    camera.position.x = S.shake * .04;
    bu.time.value = fu.time.value = performance.now() / 1000; bu.glow.value = Math.min(1, S.glow + S.flash) * F; bu.dark.value = S.dark * F * .8; bu.warp.value = S.hole * F * .5; bu.hr.value = hr; bu.open.value = open;
    funnel.visible = open > 0; funnel.scale.set(hr + .02, 1, hr + .02);

    chest.visible = S.chestIn > 0 && R < 1;
    const fall = R * R;
    chest.position.set(Math.sin(R * Math.PI * 2) * .18 * (1 - R), Math.sin(R * Math.PI) * .12, lerp(1.1, 0, S.chestIn) + Math.sin(R * Math.PI) * .12 - (BACK + 1.7) * fall);
    // ふだんは少し斜め（厚みが分かる）。光っている間はゆっくり首を振って、金の映りこみを動かす
    const sway = Math.sin(t / 700) * .12 * (1 - seg(R, 0, .2));
    chest.rotation.set(-.5 + fall * Math.PI * 4, sway + fall * Math.PI * 3, sway * .25 + fall * Math.PI * 2);
    chest.scale.setScalar(lerp(.6, 1, S.chestIn) * (1 - R * R * R * .75));
    const light = 1 - .92 * seg(R, 0, .85);
    metals.forEach((m, i) => { m.color.copy(base[i]).multiplyScalar(light); m.envMapIntensity = light; });
    latch.rotation.x = -1.9 * io(seg(t, 950, 1150)) * (1 - seg(t, 2900, 3050));
    // 蓋は少し持ち上がってから横へ滑る
    lid.position.set(S.lid * SLIDE, 0, Math.min(1, S.lid * 8) * .03);

    key.intensity = 2.4 * (.25 + .75 * light); rim.intensity = S.hole * F * 1.4; lamp.intensity = (S.glow * 2.2 + S.flash * 4) * F;
    shadow.visible = chest.visible && open === 0;

    card.visible = S.cardOn;
    const tilt = -.5;
    card.position.set(0, lerp(D1 * .95, -.02, S.sink), lerp(.75, -.1, S.sink));
    card.scale.setScalar(lerp(1.25, .3, S.sink) * lerp(1.15, 1, S.cardIn));
    card.rotation.set(tilt * S.sink - S.sink * .4, Math.sin(t / 260) * .35 * (1 - S.sink), -S.sink * .35);
    card.material.opacity = S.cardIn * (1 - seg(S.sink, .85, 1));

    aura.position.set(0, 0, -.45); aura.scale.setScalar(3.4); aura.material.opacity = S.glow * .55 * F * (1 - S.hole);

    let n = 0;
    const put = (x, y, z, s, rgb, al) => { if (n >= N) return; pos.set([x, y, z], n * 3); col.set([rgb[0] * al, rgb[1] * al, rgb[2] * al], n * 3); size[n++] = s; };
    const g0 = (1 - seg(t, 2900, 3600)) * seg(t, 100, 500);
    if (g0 > 0) for (let i = 0; i < 80; i++) { const [a, b, c, d] = SEEDS[i], p = (t / (1100 + c * 1200) + b) % 1; put((a - .5) * 2.4, -.9 + p * 2, (d - .5) * 1.4, .02 + d * .05, i % 3 ? [2.4, 1.5, .35] : [3, 2.6, 1.5], g0 * Math.sin(p * Math.PI)); }
    if (S.spark > 0) for (let i = 80; i < 130; i++) { const [a, b] = SEEDS[i], g = a * Math.PI * 2, r = .5 + out(1 - S.spark) * (.4 + b * .8); put(Math.cos(g) * r, Math.sin(g) * r * .75, out(1 - S.spark) * b * .6, .025 + b * .04, [3, 2.4, 1], S.spark); }
    // 紫の粒：穴の縁から渦を巻いて、手前へ昇るものと、奥へ吸いこまれるもの
    if (S.hole > 0) for (let i = 130; i < 300; i++) {
      const [a, b, c] = SEEDS[i], p = (t / (800 + c * 1100) + b) % 1, up = i % 2, g = a * Math.PI * 2 + p * 3.4;
      const r = up ? hr * (.95 + p * .35) : hr * (1.25 - p * 1.1), z = up ? -BACK + p * (.5 + c) : -BACK + .1 - p * p * 1.3;
      put(Math.cos(g) * r, Math.sin(g) * r, z, (1 - p) * .07 + .015, i % 5 ? [.9, .3, 2.4] : [2, 1.3, 3], F * Math.min(1, S.hole * 2) * Math.sin(p * Math.PI));
    }
    points.geometry.setDrawRange(0, n);
    for (const k of ['position', 'color', 'size']) pg.attributes[k].needsUpdate = true;
    flash.style.opacity = S.flash * .45;
    post.render(scene, camera);
  };
  draw(4000); draw(1500); // 先に一度描いて、途中で引っかからないようにする
  run(draw);
}
main().catch(fail);
