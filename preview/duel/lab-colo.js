// COLOの3Dページの土台：描く場・卓の上の暗がり・光の粒・札の場所合わせ
import { fog3d } from './lab-fog.js';
import { solidify } from './lab-solid.js';
import { THREE, BOARD, environment, bloomPipeline } from './lab-3d.js';
import { clamp, seg, io, out, inn, lerp, SEEDS, dotCanvas, run } from './lab-common.js';
export { THREE, BOARD, clamp, seg, io, out, inn, lerp, SEEDS };
export const V = (x, y, z) => new THREE.Vector3(x, y, z);
export const cv = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
export const NOISE = `float hash(vec2 p){ vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
  float noise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(hash(i), hash(i + vec2(1,0)), f.x), mix(hash(i + vec2(0,1)), hash(i + vec2(1,1)), f.x), f.y); }`;
export const host = BOARD && parent !== window && parent.fx3dCard ? parent : null;
function simpleCard(color) { const c = cv(156, 228), x = c.getContext('2d'); x.fillStyle = color; x.fillRect(0, 0, 156, 228); x.strokeStyle = '#1c0c02'; x.lineWidth = 8; x.strokeRect(4, 4, 148, 220); x.fillStyle = '#f4efd8'; x.fillRect(18, 40, 120, 120); return c; }

/** base/alt：暗がりの色（線形RGB） */
export function stage({ base, alt, strength = .6 }) {
  const renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance', alpha: BOARD });
  if (BOARD) renderer.setClearColor(0x000000, 0);
  renderer.setPixelRatio(Math.min(1.75, devicePixelRatio || 1));
  document.body.appendChild(renderer.domElement);
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(35, 1, .1, 100);
  scene.environment = environment(renderer);
  const post = bloomPipeline(renderer);
  const tex = c => { const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; };
  const bu = { dim: { value: 0 }, time: { value: 0 }, size: { value: new THREE.Vector2(1, 1) }, zone: { value: .4 }, base: { value: V(...base) }, alt: { value: V(...alt) }, k: { value: strength } };
  const bg = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ uniforms: bu, depthTest: false, depthWrite: false, blending: THREE.NoBlending, defines: BOARD ? { BOARD: 1 } : {},
    vertexShader: 'varying vec2 v; void main(){ v = uv; gl_Position = vec4(position.xy, 0., 1.); }',
    fragmentShader: `varying vec2 v; uniform float dim, time, zone, k; uniform vec2 size; uniform vec3 base, alt; ${NOISE}
      float line(float d, float w){ return 1. - smoothstep(0., w, abs(d)); }
      void main(){
        vec2 p = (v - .5) * size;
        float n = noise(p * 1.8 + vec2(time * .09, -time * .05)) * .6 + noise(p * 4.6 - vec2(time * .14, 0.)) * .4;
        vec3 fog = mix(base, alt, smoothstep(.3, .85, n)); float al = dim * (k + .22 * n);
        #ifdef BOARD
        gl_FragColor = vec4(fog, al);
        #else
        vec3 mat = mix(vec3(.012,.10,.062), vec3(.003,.022,.015), clamp(length(p) / 2.4, 0., 1.));
        vec2 z = vec2(zone, zone * 1.3); float row = abs(p.y) / z.y, ry = row < 1.725 ? 1.15 : 2.3, col = clamp(floor(p.x / (z.x * 1.08) + .5), -2., 2.);
        vec2 q = abs(vec2(p.x - col * z.x * 1.08, abs(p.y) - ry * z.y)) - z * .5;
        mat += vec3(.09,.15,.10) * (line(max(q.x, q.y), .007) + line(p.y, .006));
        gl_FragColor = vec4(mix(mat, fog, al), 1.);
        #endif
      }` }));
  bg.frustumCulled = false; bg.renderOrder = -3; scene.add(bg);
  scene.add(new THREE.AmbientLight(0xffffff, .45));
  const sun = new THREE.DirectionalLight(0xfff0e0, 2); sun.position.set(-1, 1.8, 2.2); scene.add(sun);

  const dot = tex(dotCanvas()), N = 280, pos = new Float32Array(N * 3), col = new Float32Array(N * 3), size = new Float32Array(N), pu = { map: { value: dot }, px: { value: 1 } };
  const pg = new THREE.BufferGeometry();
  pg.setAttribute('position', new THREE.BufferAttribute(pos, 3)); pg.setAttribute('color', new THREE.BufferAttribute(col, 3)); pg.setAttribute('size', new THREE.BufferAttribute(size, 1));
  const points = new THREE.Points(pg, new THREE.ShaderMaterial({ uniforms: pu, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, vertexColors: true,
    vertexShader: 'attribute float size; uniform float px; varying vec3 c; void main(){ c = color; vec4 mv = modelViewMatrix * vec4(position,1.); gl_PointSize = size * px / -mv.z; gl_Position = projectionMatrix * mv; }',
    fragmentShader: 'uniform sampler2D map; varying vec3 c; void main(){ gl_FragColor = vec4(c * texture2D(map, gl_PointCoord).a, 1.); }' }));
  points.renderOrder = 5; points.frustumCulled = false; scene.add(points);

  const S = {
    renderer, scene, camera, tex, vw: 2.4, vh: 4, dist: 6, W: 0, H: 0, n: 0, end: 3200, fade: 1500, shadow: true,
    add(geo, mat, parentObj = scene, x = 0, y = 0, z = 0) { const o = new THREE.Mesh(geo, mat); o.position.set(x, y, z); parentObj.add(o); return o; },
    put(x, y, z, sz, rgb, al) { if (S.n >= N) return; pos.set([x, y, z], S.n * 3); col.set([rgb[0] * al, rgb[1] * al, rgb[2] * al], S.n * 3); size[S.n++] = sz; },
    /** 画面の四角 → 場所と大きさ。無ければ fb */
    rect(r, fb) { if (!r) return fb; const px = S.W / S.vw; return { p: V(((r.left + r.width / 2) / S.W - .5) * S.vw, (.5 - (r.top + r.height / 2) / S.H) * S.vh, 0), w: r.width / px, h: r.height / px }; },
    /** 札（卓の上では本番の絵） */
    card(code, color = '#b8742c') { return new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: tex(host && code ? host.fx3dCard(code) : simpleCard(color)), transparent: true, side: THREE.DoubleSide })); },
    start(setup, draw, warm = 1500) {
      const layout = () => {
        S.W = innerWidth; S.H = innerHeight; renderer.setSize(S.W, S.H, false); camera.aspect = S.W / S.H;
        const px = Math.min(S.W / 2.3, S.H / 3.9), tan = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)); S.vh = S.H / px; S.vw = S.W / px; S.dist = S.vh / 2 / tan;
        camera.updateProjectionMatrix(); camera.position.set(0, 0, S.dist); bu.size.value.set(S.vw, S.vh); bu.zone.value = Math.min(S.vw / 5.6, S.vh / 8);
        const buf = renderer.getDrawingBufferSize(new THREE.Vector2()); post.size(buf.x, buf.y); pu.px.value = buf.y / 2 / tan;
        setup();
      };
      const mist = fog3d(scene, { color: alt.map(v => Math.min(1, v * 2.2 + .02)) });
      const frame = t => {
        const fade = 1 - io(seg(t, S.end, S.end + S.fade));
        bu.time.value = performance.now() / 1000; bu.dim.value = io(seg(t, 0, 600)) * fade; S.n = 0; camera.position.set(0, 0, S.dist);
        draw(t, fade, performance.now() / 1000);
        mist.update(performance.now() / 1000, bu.dim.value);
        points.geometry.setDrawRange(0, S.n);
        for (const key of ['position', 'color', 'size']) pg.attributes[key].needsUpdate = true;
        post.render(scene, camera);
      };
      layout(); const floor = solidify(renderer, scene, { light: sun }); frame(warm);
      // 穴のあるページは、影の受け面を穴より下に置かない（穴の上には影を落とさない）
      if (!S.shadow) floor.visible = false;
      run(t => { if (innerWidth !== S.W || innerHeight !== S.H) layout(); frame(t); }, S.end + S.fade);
    },
  };
  return S;
}
