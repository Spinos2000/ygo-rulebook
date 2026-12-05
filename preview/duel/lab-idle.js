// 待機中（演出が無い時）の背景の見比べ（試作版だけ）。普段60度の卓（demo3d.html を開き、この画面の中だけで重ね方を変える）。
// 軽くするため：描く面は盤より下の1枚だけ・解像度を下げる・1秒に20回まで・画面が隠れたら止める
const DEG = 30, FPS = 20, FOV = 35, NOTE = { none: '動きなし', motes: 'ゆるく流れる光の粒', water: '静かに揺れる水面のような下地', sky: '盤の外をゆっくり流れる雲と光' };
const $ = id => document.getElementById(id);
main().catch(e => { $('wait').hidden = false; $('wait').textContent = '表示できませんでした：' + e.message; console.error(e); });

async function main() {
  const frame = $('table');
  frame.src = 'demo3d.html';
  const win = await new Promise((ok, ng) => {
    const t0 = performance.now(), iv = setInterval(() => {
      const w = frame.contentWindow;
      if (w?.__duel?.state && w.document.getElementById('duel-host')?.shadowRoot?.querySelector('#board [data-uid]')) { clearInterval(iv); ok(w); }
      else if (performance.now() - t0 > 20000) { clearInterval(iv); ng(new Error('卓が開けません')); }
    }, 100);
  });
  const doc = win.document, root = doc.getElementById('duel-host').shadowRoot, board = root.getElementById('board');
  const hide = doc.createElement('style'); hide.textContent = '#list,#bar,#opts,#open,#shield{display:none!important}'; doc.head.appendChild(hide);
  await new Promise(ok => setTimeout(ok, 4000)); // 手札が開いて盤の大きさが決まるまで
  { const h = board.getBoundingClientRect().height + 'px'; Object.assign(board.style, { height: h, minHeight: h, maxHeight: h, flex: 'none' }); }
  const { THREE } = await import('./lab-3d.js');
  // 置き場の間（このデモの中だけ）：各マスを少し小さくし、相手の列は上へ・自分の列は下へ。横は列どうしを少し詰め、
  // デッキ・墓地・除外・EXなどの左右の列は元の位置関係のまま内側へ寄せる（端が切れないように）
  for (const e of board.querySelectorAll('[data-zone], [data-pile]')) {
    const r = e.getBoundingClientRect(), off = r.left + r.width / 2 - innerWidth / 2, kind = (e.dataset.zone || '').split(':')[1];
    if (e.dataset.pile || kind === 'fz') { e.style.translate = `${-Math.sign(off) * 12}px 0`; continue; }
    e.style.scale = '.9'; e.style.translate = `${-off / 57 * 4}px ${e.dataset.zone.split(':')[0] === '1' ? -20 : 20}px`;
  }
  const b = board.getBoundingClientRect(), W = innerWidth, H = innerHeight, cx = b.left + b.width / 2, cy = b.top + b.height / 2;

  // プレイマットの色は下の板に移し、その上に描画面、その上に盤（札・枠・数字はいつも手前でそのまま読める）
  const painted = [board, ...board.querySelectorAll('*')].filter(e => win.getComputedStyle(e).backgroundImage.startsWith('radial-gradient') && e.getBoundingClientRect().width > W * .8);
  const mat = doc.createElement('div');
  mat.style.cssText = `position:fixed;left:${b.left}px;top:${b.top}px;width:${b.width}px;height:${b.height}px;z-index:0;pointer-events:none`;
  if (painted[0]) mat.style.backgroundImage = win.getComputedStyle(painted[0]).backgroundImage;
  for (const e of painted) e.style.backgroundImage = 'none';
  const canvas = doc.createElement('canvas'); canvas.style.cssText = 'position:fixed;left:0;top:0;width:100%;height:100%;pointer-events:none;z-index:0';
  board.parentNode.insertBefore(mat, board); board.parentNode.insertBefore(canvas, board);
  for (const e of [board, ...root.querySelectorAll('header, #side0, #side1, #hand1, #tray, #hand0, #handHold')]) {
    if (win.getComputedStyle(e).position === 'static') e.style.position = 'relative';
    e.style.zIndex = e === board ? 1 : 5;
  }
  const P = H / 2 / Math.tan(FOV * Math.PI / 360), dx = W / 2 - cx, dy = H / 2 - cy;
  board.style.transformOrigin = mat.style.transformOrigin = `${cx - b.left}px ${cy - b.top}px`;
  const tiltCss = `translate(${dx}px,${dy}px) perspective(${P}px) translate(${-dx}px,${-dy}px) rotateX(${DEG}deg)`;
  const tiltOnly = () => { board.style.transform = mat.style.transform = tiltCss; };
  // 傾けた時に左右の端（枚数の丸も）が画面に収まる倍率
  const fitK = deg => {
    tiltOnly(deg);
    const ext = Math.max(...[...board.querySelectorAll('[data-pile], [data-pile] *, [data-zone*=":fz:"]')].map(e => { const r = e.getBoundingClientRect(); return r.width ? Math.max(innerWidth / 2 - r.left, r.right - innerWidth / 2) : 0; }));
    return Math.min(1, (innerWidth / 2 - 2) / ext);
  };
  const K = fitK(DEG);
  board.style.transform = mat.style.transform = `scale(${K}) ` + tiltCss;

  // 3D：長さは画面の px。原点は盤の中心、盤は同じ角度に傾ける（卓の見え方とぴったり重なる）
  const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: false, powerPreference: 'low-power' });
  renderer.setPixelRatio(Math.min(1, devicePixelRatio || 1) * .8); renderer.setSize(W, H, false);
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(FOV, W / H, 10, P * 5);
  camera.position.set(W / 2 - cx, cy - H / 2, P);
  camera.zoom = K; camera.setViewOffset(W, H, -(cx - W / 2) * (1 - K), -(cy - H / 2) * (1 - K), W, H); camera.updateProjectionMatrix();
  const tilted = new THREE.Group(); tilted.rotation.x = -DEG * Math.PI / 180; scene.add(tilted);
  const rnd = i => { const v = Math.sin(i * 127.1 + 311.7) * 43758.5453; return v - Math.floor(v); };
  const dot = (() => { const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'), g = x.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(.4, 'rgba(255,255,255,.45)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, 64, 64); return new THREE.CanvasTexture(c); })();
  const sprite = (parent, color, additive = false) => { const m = new THREE.Sprite(new THREE.SpriteMaterial({ map: dot, color, transparent: true, depthWrite: false, depthTest: false, blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending })); parent.add(m); return m; };

  // 案A：盤の上の高さのちがう所を、光の粒がゆっくり斜めに流れる
  const motes = new THREE.Group(); tilted.add(motes);
  const dots = Array.from({ length: 70 }, (_, i) => ({ m: sprite(motes, i % 4 ? 0x9fe8c8 : 0xfff0b8, true), x: rnd(i), y: rnd(i + 90), z: 4 + rnd(i + 180) * 70, s: 7 + rnd(i + 270) ** 2 * 16, k: rnd(i + 360) }));
  const moveMotes = t => {
    for (const p of dots) {
      const u = (p.x + t * (.006 + p.k * .008)) % 1, v = (p.y + t * (.01 + p.k * .01)) % 1;
      p.m.position.set((u - .5) * b.width + Math.sin(t * .5 + p.k * 20) * 8, (v - .5) * b.height, p.z);
      p.m.scale.set(p.s, p.s, 1);
      p.m.material.opacity = .95 * Math.sin(u * Math.PI) * Math.sin(v * Math.PI) * (.65 + .35 * Math.sin(t * (.8 + p.k) + p.k * 40));
    }
  };

  // 案B：盤の下地がゆるく波打つ（起伏・光の照り返し・谷の陰）
  const wu = { time: { value: 0 } };
  const high = 'uniform float time; float high(vec2 q){ q /= 62.; return (sin(q.x * 1.6 + q.y * .7 + time * .55) * .5 + sin(q.y * 2.1 - q.x * .9 - time * .45) * .35 + sin((q.x - q.y) * 3.4 + time * .7) * .15); }';
  const water = new THREE.Mesh(new THREE.PlaneGeometry(b.width, b.height, 48, 64), new THREE.ShaderMaterial({ uniforms: wu, transparent: true, depthWrite: false,
    vertexShader: `varying vec2 p; ${high} void main(){ p = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(p, high(p) * 5., 1.); }`,
    fragmentShader: `varying vec2 p; ${high}
      void main(){ float h = high(p); vec2 g = vec2(high(p + vec2(3., 0.)) - h, high(p + vec2(0., 3.)) - h);
        vec3 n = normalize(vec3(-g * 3.2, 1.)), L = normalize(vec3(-.45, .6, .65));
        float diff = dot(n, L), glint = pow(max(0., dot(n, normalize(L + vec3(0., 0., 1.)))), 40.);
        vec3 col = vec3(.09, .27, .22) * (.35 + 1. * diff) + vec3(.4, .8, .68) * glint * .5;
        gl_FragColor = vec4(col, .88); }` }));
  tilted.add(water);

  // 案C：盤の奥に空。雲が高さ（奥行き）ごとにちがう速さで流れ、斜めの光がゆっくり差す
  const sky = new THREE.Group(); scene.add(sky);
  const back = (() => { const c = document.createElement('canvas'); c.width = 4; c.height = 256; const x = c.getContext('2d'), g = x.createLinearGradient(0, 0, 0, 256); g.addColorStop(0, '#9fc3e6'); g.addColorStop(.55, '#dbe8f1'); g.addColorStop(1, '#f1e6d6'); x.fillStyle = g; x.fillRect(0, 0, 4, 256); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; })();
  const far = 700, grow = (P + far) / P;
  const wall = new THREE.Mesh(new THREE.PlaneGeometry(W * grow * 1.2, H * grow * 1.2), new THREE.MeshBasicMaterial({ map: back, depthWrite: false, depthTest: false }));
  wall.position.set(camera.position.x, camera.position.y, -far); wall.renderOrder = -3; sky.add(wall);
  const clouds = Array.from({ length: 34 }, (_, i) => {
    const layer = i % 3, z = -520 + layer * 150, k = (P - z) / P;
    return { m: sprite(sky, layer === 0 ? 0xc3d8ee : 0xffffff), x: rnd(i + 7), y: (rnd(i + 51) - .5) * H * k, z, w: (110 + rnd(i + 99) * 170) * k, speed: (.004 + layer * .004) * (.7 + rnd(i) * .6) };
  });
  const rays = [0, 1, 2].map(i => { const m = sprite(sky, 0xfff3cf, true); m.material.rotation = -.5; return { m, i }; });
  const moveSky = t => {
    for (const c of clouds) {
      const k = (P - c.z) / P, span = W * k + c.w * 2, u = (c.x + t * c.speed) % 1;
      c.m.position.set(camera.position.x + (u - .5) * span, camera.position.y + c.y, c.z); c.m.scale.set(c.w, c.w * .46, 1); c.m.material.opacity = .75; c.m.renderOrder = -2;
    }
    for (const r of rays) { r.m.position.set(camera.position.x + (r.i - 1) * W * .55 + Math.sin(t * .09 + r.i * 2) * 60, camera.position.y + H * .22, -120); r.m.scale.set(90, H * 1.1, 1); r.m.material.opacity = .22 + .14 * Math.sin(t * .35 + r.i * 2.4); r.m.renderOrder = -1; }
  };

  let kind = new URLSearchParams(location.search).get('k') || 'motes', timer = 0, frames = 0, cost = 0;
  const draw = () => {
    const t = performance.now() / 1000, t0 = performance.now();
    wu.time.value = t; moveMotes(t); moveSky(t);
    renderer.render(scene, camera);
    cost += performance.now() - t0; frames++;
  };
  const stop = () => { clearInterval(timer); timer = 0; };
  const start = () => { stop(); if (!document.hidden && kind !== 'none') timer = setInterval(draw, 1000 / FPS); };
  const show = k => {
    kind = NOTE[k] ? k : 'motes';
    motes.visible = kind === 'motes'; water.visible = kind === 'water'; sky.visible = kind === 'sky';
    // 外の空は盤の後ろ（盤の色はそのまま上に）。水面の時だけ、枠の中を少し透かして下地が見えるようにする
    board.parentNode.insertBefore(mat, kind === 'sky' ? board : canvas);
    for (const z of root.querySelectorAll('#board [data-zone], #board [data-pile]')) { if (kind === 'water') z.style.setProperty('background', 'rgba(8,28,22,.42)', 'important'); else z.style.removeProperty('background'); }
    for (const o of document.querySelectorAll('[data-k]')) o.classList.toggle('on', o.dataset.k === kind);
    $('note').textContent = NOTE[kind]; frames = cost = 0; draw(); start();
  };
  for (const o of document.querySelectorAll('[data-k]')) o.onclick = () => show(o.dataset.k);
  document.addEventListener('visibilitychange', () => (document.hidden ? stop() : start()));
  window.__idle = () => ({ kind, frames, msPerFrame: frames ? cost / frames : 0, running: !!timer, calls: renderer.info.render.calls, triangles: renderer.info.render.triangles });
  $('wait').hidden = true;
  show(kind);
}
