// 盤のモンスター札の上に駒が立つ見本（試作版だけ）。卓の角度は普段の角度（26度）のまま。本体は種族ごとの普通の色と質感、台座の色は属性。まず魔法使い・ドラゴン・戦士の3体。
// 自分の駒は背中、相手の駒はこちら向き。攻撃表示と守備表示で姿勢が変わる。攻撃宣言などで大きくなって全身が動く。破壊・墓地・召喚の場面。
// 軽くする工夫：骨のある1つの形へまとめる／盤では面の少ない版／影は丸い絵1枚／動いている間だけ描く
const $ = id => document.getElementById(id), Q = new URLSearchParams(location.search), OUT = .62, FOV = 2 * Math.atan(innerHeight / 2 / 900) * 180 / Math.PI; // 遠近900px・ふだん26度（lab-45.js と同じ。12-13）
const SIZES = [['小', .62], ['中', .82], ['大', 1.05]];
let step = '読み込み';
main().catch(e => { $('wait').hidden = false; $('wait').textContent = `表示できませんでした（${step}）：${e.message}`; console.error(e); });

async function main() {
  step = '卓を開く';
  const frame = $('table'); frame.src = 'demo3d.html';
  const win = await new Promise((ok, ng) => {
    const t0 = performance.now(), iv = setInterval(() => {
      const w = frame.contentWindow;
      if (w?.__duel?.state && w.fx3dCard && w.document.getElementById('duel-host')?.shadowRoot?.querySelector('#board [data-uid]')) { clearInterval(iv); ok(w); }
      else if (performance.now() - t0 > 90000) { clearInterval(iv); ng(new Error('卓が開けません')); }
    }, 100);
  });
  const doc = win.document;
  const hide = doc.createElement('style'); hide.textContent = '#list,#bar,#opts,#open,#shield{display:none!important}'; doc.head.appendChild(hide);
  await new Promise(ok => setTimeout(ok, 4000));

  step = '見本の盤面';
  const { CARD_POOL } = await import('./data/cardpool.js');
  const mons = Object.keys(CARD_POOL).filter(c => CARD_POOL[c].kind === 'monster' && CARD_POOL[c].frame !== 'fusion' && CARD_POOL[c].atk > 0);
  const pick = (race, attr) => mons.find(c => CARD_POOL[c].race === race && CARD_POOL[c].attribute === attr) || mons.find(c => CARD_POOL[c].race === race) || mons[0];
  // [種族, 属性, 表示形式]  def＝表側守備、set＝裏側守備
  const LINE = [
    [['魔法使い族', '闇', 'atk'], ['ドラゴン族', '光', 'atk'], ['戦士族', '地', 'atk'], ['魔法使い族', '水', 'def'], ['戦士族', '風', 'set']],
    [['戦士族', '炎', 'atk'], ['ドラゴン族', '闇', 'def'], ['魔法使い族', '光', 'atk']],
  ];
  const S0 = structuredClone(win.__duel.state);
  LINE.forEach((line, p) => {
    const P = S0.players[p], spare = [...P.deck]; P.mzone = [null, null, null, null, null];
    line.forEach(([race, attr, pos], i) => { const u = spare.pop(); Object.assign(S0.cards[u], { code: pick(race, attr), zone: 'mzone', index: i, faceUp: pos !== 'set', position: pos === 'atk' ? 'atk' : 'def', controller: p, owner: p }); P.mzone[i] = u; });
    P.deck = P.deck.filter(u => !P.mzone.includes(u));
  });
  win.__duel.load(S0); await new Promise(ok => setTimeout(ok, 1500));

  const root = doc.getElementById('duel-host').shadowRoot, board = root.getElementById('board');
  { const h = board.getBoundingClientRect().height + 'px'; Object.assign(board.style, { height: h, minHeight: h, maxHeight: h, flex: 'none' }); }
  step = '3Dの準備';
  const { THREE, environment } = await import('./lab-3d.js');
  const { statue, pose, bumpScale, ATTR } = await import('./lab-statue.js?v=20261205120043');
  const V = (x, y, z) => new THREE.Vector3(x, y, z);

  // 卓：9遠近の置き方と60度（lab-motion と同じ）
  const W = innerWidth, H = innerHeight, br = board.getBoundingClientRect(), cx = br.left + br.width / 2, cy = br.top + br.height / 2;
  const cells = [...root.querySelectorAll('#board [data-zone], #board [data-pile]')];
  for (const e of cells) {
    const r = e.getBoundingClientRect(), x = r.left + r.width / 2 - cx, y = r.top + r.height / 2 - cy, kind = (e.dataset.zone || '').split(':')[1];
    if (kind === 'fz') { e.style.visibility = 'hidden'; continue; }
    if (e.dataset.pile) { e.style.translate = `${Math.sign(x) * 164.5 - x}px 0`; continue; }
    const who = e.dataset.zone.split(':')[0] === '1' ? -1 : 1, outer = Math.abs(y) > 90, to = who * (43 / 2 + r.height / 2 + (outer ? r.height + 3 : 0));
    e.style.translate = `${Math.round(x / 57) * 57 - x}px ${to - y}px`;
  }
  const spot = e => { const r = e.getBoundingClientRect(); return { x: r.left + r.width / 2 - cx, y: r.top + r.height / 2 - cy }; };
  const places = new Map(cells.map(e => [e.dataset.zone || 'pile:' + e.dataset.pile, spot(e)]));
  const sample = root.querySelector('#board [data-zone^="0:mz"] .card'), CW = sample.offsetWidth;
  const P = H / 2 / Math.tan(THREE.MathUtils.degToRad(FOV / 2));
  const tiltCss = deg => `translate(${W / 2 - cx}px,${H / 2 - cy}px) perspective(${P}px) translate(${cx - W / 2}px,${cy - H / 2}px) rotateX(${deg}deg)`;
  board.style.transformOrigin = `${cx - br.left}px ${cy - br.top}px`;
  board.style.transform = tiltCss(26);
  const far = Math.max(...cells.filter(e => e.dataset.pile).map(e => { const q = e.getBoundingClientRect(); return Math.abs(q.left + q.width / 2 - W / 2) + q.width * (.5 - OUT); }));
  const wide = Math.max(...cells.filter(e => e.dataset.zone && !e.dataset.zone.includes(':fz:')).map(e => { const q = e.getBoundingClientRect(); return Math.max(W / 2 - q.left, q.right - W / 2); }));
  const k = Math.min(1.35, W / 2 / far, (W / 2 - 1) / wide);
  board.style.transform = `scale(${k}) ` + tiltCss(26);

  const renderer = new THREE.WebGLRenderer({ canvas: $('fx'), alpha: true, antialias: true });
  renderer.setPixelRatio(Math.min(2, devicePixelRatio || 1)); renderer.setSize(W, H, false); renderer.setClearColor(0, 0);
  renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.localClippingEnabled = true;
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(FOV, W / H, 10, P * 4); camera.position.set(0, 0, P);
  camera.zoom = k; camera.setViewOffset(W, H, -(cx - W / 2) * (1 - k), -(cy - H / 2) * (1 - k), W, H);
  scene.environment = environment(renderer); scene.environmentIntensity = .55;
  scene.add(new THREE.HemisphereLight(0xffffff, 0x2c2838, .55));
  const sun = new THREE.DirectionalLight(0xfff0dc, 2.6); sun.position.set(-520, 260, 420); scene.add(sun);
  const rim = new THREE.DirectionalLight(0xbcd4ff, 1.4); rim.position.set(420, 500, 120); scene.add(rim);
  // 盤の面：この中の x＝右、y＝奥、z＝盤から浮く向き
  const table = new THREE.Group(); table.position.set(cx - W / 2, H / 2 - cy, 0); table.rotation.x = -THREE.MathUtils.degToRad(26); scene.add(table);
  // 盤の面より下は描かない（墓地へ沈む駒）
  const floor = new THREE.Plane().setFromNormalAndCoplanarPoint(V(0, 0, 1).applyQuaternion(table.quaternion), table.position), white = new THREE.Color(0xffffff);

  const soft = stops => { const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d'), g = x.createRadialGradient(64, 64, 0, 64, 64, 64); for (const [at, col] of stops) g.addColorStop(at, col); x.fillStyle = g; x.fillRect(0, 0, 128, 128); return new THREE.CanvasTexture(c); };
  const shadowMap = soft([[0, 'rgba(0,0,0,.6)'], [.55, 'rgba(0,0,0,.3)'], [1, 'rgba(0,0,0,0)']]);
  const dotMap = soft([[0, 'rgba(255,255,255,1)'], [.45, 'rgba(255,255,255,.7)'], [1, 'rgba(255,255,255,0)']]);
  const ringMap = soft([[0, 'rgba(255,255,255,0)'], [.62, 'rgba(255,255,255,0)'], [.8, 'rgba(255,255,255,.95)'], [1, 'rgba(255,255,255,0)']]);
  const flat = (map, extra) => new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map, transparent: true, depthWrite: false, ...extra }));

    const S = win.__duel.state, pieces = [];
  for (const [key, at] of places) {
    const [p, kind, i] = key.split(':'); if (kind !== 'mz') continue;
    const uid = S.players[p].mzone[i]; if (uid == null) continue;
    const card = S.cards[uid]; if (!card.faceUp) continue; // 裏側守備は駒を出さない
    const d = CARD_POOL[card.code], st = statue(d.race, d.attribute);
    for (const m of Object.values(st.mats)) m.clippingPlanes = [floor];
    const body = new THREE.Group(); body.add(st.root); // 形は y が上。盤では z が上
    const stand = new THREE.Group(); stand.rotation.x = Math.PI / 2; stand.add(body);
    const holder = new THREE.Group(); holder.add(stand); holder.position.set(at.x, -at.y, 1);
    const shadow = flat(shadowMap); shadow.position.set(at.x + CW * .06, -at.y - CW * .06, .6);
    const ring = flat(ringMap, { blending: THREE.AdditiveBlending, color: st.light }); ring.position.set(at.x, -at.y, 1.2);
    const waves = [0, 1, 2].map(() => { const w = flat(ringMap, { blending: THREE.AdditiveBlending, color: st.light }); w.visible = false; table.add(w); return w; });
    const dust = (n, color, px, add) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3)); const o = new THREE.Points(g, new THREE.PointsMaterial({ map: dotMap, color, size: px * renderer.getPixelRatio(), sizeAttenuation: false, transparent: true, depthWrite: false, blending: add ? THREE.AdditiveBlending : THREE.NormalBlending })); o.visible = false; o.frustumCulled = false; table.add(o); return o; };
    const motes = dust(28, st.light, 5, true), sand = dust(36, 0xcdb994, 2.6, false);
    table.add(shadow, ring, holder);
    pieces.push({ p: Number(p), i: Number(i), uid, code: card.code, at, body, holder, shadow, ring, d, st, waves, motes, sand, act: null, out: null, gone: false, stance: 0, home: card.position === 'def' ? 1 : 0, stanceAt: null, tribute: null, el: root.querySelector(`#board [data-zone="${key}"] .card`) });
  }
  pieces.sort((a, b) => a.p - b.p || a.i - b.i);

  // ---------- 動き ----------
  const clamp = v => Math.max(0, Math.min(1, v)), out = v => 1 - (1 - v) ** 3, io = v => v * v * (3 - 2 * v), inn = v => v * v * v;
  const seg = (t, a, b) => clamp((t - a) / (b - a)), lerp = (a, b, t) => a + (b - a) * t;
  const back = v => 1 + 2.2 * (v - 1) ** 3 + 1.2 * (v - 1) ** 2;
  const rnd = i => { const v = Math.sin(i * 127.1 + 311.7) * 43758.5453; return v - Math.floor(v); };
  const ACT = 2200, MOTION = 1800, STANCE = 700, KILL = 1300, SINK = 1500, APPEAR = 520;

  // 召喚で動く札（lab-motion と同じ時間の流れ。表は演出の札、裏は裏面）
  const CH = sample.offsetHeight, tex = cv => { const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; };
  const backTex = tex(win.fx3dBack()), faceTex = new Map();
  const card = new THREE.Group(), face = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ transparent: true })), rear = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: backTex, transparent: true }));
  rear.rotation.y = Math.PI; face.position.z = .3; rear.position.z = -.3; card.add(face, rear); card.visible = false; table.add(card);
  const addMat = (color, extra) => new THREE.MeshBasicMaterial({ color, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, ...extra });
  const shock = [0, 1, 2].map(() => { const w = flat(ringMap, { blending: THREE.AdditiveBlending }); w.visible = false; table.add(w); return w; });
  const pillar = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 1, 32, 1, true), addMat(0x9fe0ff, { opacity: .25 })); pillar.rotation.x = Math.PI / 2; pillar.visible = false; table.add(pillar);
  const sparkGeo = new THREE.BufferGeometry(); sparkGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(80 * 3), 3));
  const sparks = new THREE.Points(sparkGeo, new THREE.PointsMaterial({ map: dotMap, color: 0xffe6a0, size: 6 * renderer.getPixelRatio(), sizeAttenuation: false, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })); sparks.visible = false; sparks.frustumCulled = false; table.add(sparks);

  // ガラスの破片
  const shards = Array.from({ length: 72 }, (_, i) => {
    const a = i * 2.4, pts = [0, 1, 2].map(j => { const ang = a + j * 2.1 + rnd(i * 3 + j) * 1.2, r = .35 + rnd(i * 7 + j) * (j ? .65 : 1.7); return new THREE.Vector3(Math.cos(ang) * r, Math.sin(ang) * r, (rnd(i + j * 11) - .5) * .25); });
    const g = new THREE.BufferGeometry().setFromPoints(pts); g.computeVertexNormals();
    const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ color: 0xffffff, metalness: .85, roughness: .06, transparent: true, side: THREE.DoubleSide, depthWrite: false, flatShading: true, emissive: 0x000000 }));
    const edge = new THREE.LineLoop(g, new THREE.LineBasicMaterial({ color: 0xffffff, transparent: true, blending: THREE.AdditiveBlending })); m.add(edge); m.userData.edge = edge; m.visible = false; table.add(m); return m;
  });
  const cracks = (() => { const v = []; for (let i = 0; i < 14; i++) { let x = 0, y = 0, a = i / 14 * 6.283 + rnd(i) * .4; for (let j = 0; j < 4; j++) { const nx = x + Math.cos(a) * (.2 + rnd(i * 5 + j) * .25), ny = y + Math.sin(a) * (.2 + rnd(i * 9 + j) * .25); v.push(x, y, 0, nx, ny, 0); x = nx; y = ny; a += (rnd(i * 13 + j) - .5) * 1.1; } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); const o = new THREE.LineSegments(g, new THREE.LineBasicMaterial({ color: 0xffffff, transparent: true, blending: THREE.AdditiveBlending, depthTest: false })); o.visible = false; table.add(o); return o; })();
  const glint = Array.from({ length: 10 }, () => { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: dotMap, transparent: true, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending })); s.visible = false; table.add(s); return s; });
  const vortex = [0, 1, 2].map(() => { const w = flat(ringMap, {}); w.visible = false; table.add(w); return w; });

  let size = Number(Q.get('size') ?? 0), who = 'all', burst = null, scene_ = null, queue = [];
  const mine = () => pieces.filter(q => q.p === 0);
  const unit = () => CW * SIZES[size][1] / 1.25;

  /** 召喚の場面。札の着地に合わせて駒が現れる。戻り値＝まだ動いているか */
  const summonScene = now => {
    card.visible = pillar.visible = sparks.visible = false; for (const w of shock) w.visible = false;
    if (!scene_) return false;
    const { kind, q, tributes, t0 } = scene_, t = now - t0, x = q.at.x, y = -q.at.y, def = kind === 'sum2' || kind === 'set';
    const from = { x: x + CW * .6, y: y - CH * 3.2, z: CW * 1.2 };
    const putCard = (px, py, pz, s = 1, rx = 0, ry = 0, rz = def ? Math.PI / 2 : 0) => { card.visible = true; card.position.set(px, py, pz); card.rotation.set(rx, ry, rz); card.scale.set(CW * s, CH * s, 1); };
    const rings = (at, big, color) => shock.forEach((w, i) => { const p = clamp((at - i * .12) / (1 - i * .12)); if (p <= 0 || p >= 1) return; w.visible = true; w.position.set(x, y, 2 + i * .1); w.material.color.set(color); w.material.opacity = (1 - p) ** 1.3; w.scale.setScalar(CW * (.8 + out(p) * (big ? 5 : 3) * (1 - i * .25))); });
    const burstUp = (cxp, cyp, p, spread, rise) => { if (p <= 0 || p >= 1) return; sparks.visible = true; sparks.material.opacity = 1 - p * p; const a = sparkGeo.attributes.position; for (let i = 0; i < a.count; i++) { const ang = rnd(i + 3) * 6.283, d = out(p) * spread * (.35 + rnd(i + 40)); a.setXYZ(i, cxp + Math.cos(ang) * d, cyp + Math.sin(ang) * d, 3 + Math.sin(p * Math.PI) * rise * rnd(i + 90)); } a.needsUpdate = true; };
    let land = 0, piece = null, end = 1600; // land＝札が置き場に収まる時刻、piece＝駒が現れ始める時刻
    if (kind === 'sum1' || kind === 'adv') {
      const d = kind === 'adv' ? t - 320 : t, big = kind === 'adv'; land = (big ? 320 : 0) + 740; piece = land; end = land + 900;
      if (d > 0 && d < 740) {
        const raise = out(seg(d, 0, 430)), down = inn(seg(d, 580, 740)), hz = CW * (big ? 4.4 : 3.2);
        const hx = lerp(from.x, x * .4, raise), hy = lerp(from.y, y - CH * .4, raise), z = lerp(from.z, hz, raise) + Math.sin(seg(d, 430, 580) * Math.PI / 2) * 20;
        putCard(lerp(hx, x, down), lerp(hy, y, down), lerp(z, 3, down), lerp(lerp(1, big ? 2 : 1.6, raise), 1, down), lerp(-.5 * io(seg(d, 430, 580)), 0, down));
      }
      const hit = seg(d, 740, 1220); rings(hit, big, 0xffe6a0); burstUp(x, y, hit, CW * (big ? 2.6 : 1.8), CW * (big ? 2 : 1.2));
      if (kind === 'adv') tributes.forEach((o, i) => { const p = io(seg(t, 60 + i * 90, 640 + i * 60)); o.tribute = { p, to: { x, y, z: CW * 3 } }; if (p > 0 && p < 1 && !sparks.visible) burstUp(lerp(o.at.x, x, p), lerp(-o.at.y, y, p), clamp(p * .9 + .05), CW * .6, CW * 1.6); });
    } else if (kind === 'sum2' || kind === 'set') {
      land = kind === 'sum2' ? 900 : 820; piece = kind === 'sum2' ? 640 : null; end = land + 700;
      if (t < land) { const fly = io(seg(t, 0, land - 300)), slide = out(seg(t, land - 300, land)); putCard(lerp(from.x, x, fly), lerp(lerp(from.y, y - CH * .6, fly), y, slide), lerp(from.z, 3, fly) + Math.sin(fly * Math.PI) * CW * (kind === 'sum2' ? 1.8 : .8), 1, -Math.sin(fly * Math.PI) * .45); }
      if (kind === 'sum2') { const stop = seg(t, 800, 1100); rings(stop, false, 0x9fd0ff); burstUp(x - CW * .3, y, stop, CW * .7, CW * .3); }
      if (kind === 'set') putCard(t < land ? card.position.x : x, t < land ? card.position.y : y, t < land ? card.position.z : 3, 1, t < land ? card.rotation.x : 0);
    } else if (kind === 'spc') {
      land = 1150; piece = 420; end = 1900;
      const go = io(seg(t, 0, 500)), down = io(seg(t, 500, 1150)), z = lerp(lerp(from.z, CW * 3.2, go), 3, down);
      if (t < land) putCard(lerp(from.x, x, go), lerp(from.y, y, go), z, lerp(1.25, 1, down), 0, 0, (1 - out(seg(t, 0, 1150))) * Math.PI * 2);
      scene_.height = t < land ? z : 0;
      const beam = Math.sin(seg(t, 250, 1350) * Math.PI);
      if (beam > 0) { pillar.visible = true; pillar.material.opacity = beam * .22; pillar.position.set(x, y, CW * 2.6); pillar.scale.set(CW * .85, CW * 5.2, CW * .85); burstUp(x, y, seg(t, 250, 1300), CW * .7, CW * 3.4); sparks.material.color.set(0x9fe8ff); }
      rings(seg(t, 1150, 1500), false, 0x9fe8ff);
    } else if (kind === 'flip') {
      land = 820; piece = 600; end = 1500;
      const stand = out(seg(t, 80, 300)), turn = io(seg(t, 280, 620)), fall = inn(seg(t, 620, 820)), a = (Math.PI / 2) * stand * (1 - fall);
      if (t < land) putCard(x, y, 3 + Math.sin(a) * CH * .5, 1 + Math.sin(turn * Math.PI) * .15, a, Math.PI * (1 - turn), Math.PI / 2 * (1 - turn));
      const hit = seg(t, 820, 1150); rings(hit, false, 0xffe6a0); burstUp(x, y, hit, CW, CW * .6);
    }
    if (kind !== 'spc') sparks.material.color.set(0xffe6a0);
    if (piece != null) end = Math.max(end, piece + APPEAR * .5 + MOTION); // 表示ごとの動きが終わるまで
    scene_.piece = piece; scene_.t = t;
    if (q.el) q.el.style.visibility = t >= land && kind !== 'set' ? '' : 'hidden';
    if (kind === 'set') { card.visible = true; face.visible = false; } else face.visible = true;
    if (t >= end) {
      if (kind === 'set') return false;
      for (const o of tributes) { o.gone = true; o.tribute = null; }
      scene_ = null; card.visible = false; kick(); if (queue.length) { setTimeout(queue.shift(), 450); } return false;
    }
    return true;
  };

  const draw = now => {
    let busy = summonScene(now);
    if (queue.length) busy = true;
    const U = unit();
    bumpScale.value = U;
    for (const m of [...shards, ...glint, ...vortex, cracks]) m.visible = false;
    for (const q of pieces) {
      // 常に対面：自分は背中、相手はこちら向き（少し斜めにして形が分かるように）
      const facing = q.p === 0 ? Math.PI - .42 : -.42;
      let motion = null, mt = 0, stance = null, s = 1, sy = 1, z = 1, turn = facing, x = q.at.x, y = -q.at.y, light = 0, grow = 1, seen = !q.gone;
      // 表示形式の切り替え：姿勢がなめらかに移る
      if (q.stanceAt) { const v = clamp((now - q.stanceAt.t0) / STANCE); q.stance = lerp(q.stanceAt.from, q.stanceAt.to, io(v)); if (v < 1) busy = true; else q.stanceAt = null; }
      // 召喚の場面の駒
      if (scene_ && scene_.q === q) {
        const { piece, t, kind } = scene_;
        seen = piece != null && t >= piece;
        if (seen) {
          const v = seg(t, piece, piece + APPEAR), def = kind === 'sum2';
          // 現れながら、表示形式ごとの大きな動きへ
          mt = seg(t, piece + APPEAR * .5, piece + APPEAR * .5 + MOTION); if (mt < 1) { motion = 'summon'; q.st.to = def ? 1 : 0; stance = def ? io(seg(mt, .14, .6)) : 0; }
          if (kind === 'sum1' || kind === 'adv') { sy = Math.max(.04, back(v)); s = out(seg(v, 0, .5)); light = 1 - v; grow = .7 + v * 1.6; }
          else if (kind === 'spc') { z = Math.max(1, scene_.height + 2); s = out(seg(t, piece, piece + 350)); light = v < 1 ? Math.sin(v * Math.PI) : 0; }
          else if (kind === 'flip') { sy = Math.max(.04, back(v)); s = out(seg(v, 0, .4)); turn = facing + (1 - out(v)) * 2.6; light = 1 - v; }
          else { s = out(v); sy = Math.max(.04, out(v)); light = (1 - v) * .8; }
        }
      }
      if (q.tribute) { const p = q.tribute.p, to = q.tribute.to; x = lerp(x, to.x, p); y = lerp(y, to.y, p); z = lerp(z, to.z, p) + Math.sin(p * Math.PI) * CW; s *= 1 - p; turn += p * 7; light = Math.max(light, Math.sin(p * Math.PI)); if (q.el && p > .05) q.el.style.visibility = 'hidden'; if (p >= 1) seen = false; }
      // 守備は少し横向き（膝をつく形が見えるように。向かい合う向きは保つ）
      turn -= (stance ?? q.stance) * .85;
      // 破壊／墓地
      if (q.out) {
        const el = now - q.out.t0;
        if (q.out.kind === 'kill') {
          const v = clamp(el / KILL); if (v < 1) busy = true;
          const hold = el < 170;
          if (hold) { x += Math.sin(el * 1.7) * 2.5; cracks.visible = true; cracks.position.set(x, y, z + U * 1.4); cracks.scale.setScalar(U * (.5 + el / 170)); cracks.material.opacity = .95; }
          else seen = false;
          if (q.el && !hold) q.el.style.visibility = 'hidden';
          if (!hold && v < 1) {
            const p = seg(el, 170, KILL), color = (ATTR[q.d.attribute] || ATTR.地)[1];
            shards.forEach((m, n) => {
              const a = rnd(n) * 6.283, h = rnd(n + 17) * U * 2.4, r0 = rnd(n + 31) * U * .55, speed = U * (1.4 + rnd(n + 53) * 3.4), up = U * (1 + rnd(n + 71) * 3.2), tt = out(p) * .6 + p * .4;
              let pz = z + h + up * tt - U * 6.5 * tt * tt; const floor = 2 + rnd(n + 5) * 3; if (pz < floor) pz = floor;
              m.visible = true; m.position.set(x + Math.cos(a) * (r0 + speed * tt), y + Math.sin(a) * (r0 + speed * tt), pz);
              m.rotation.set(p * 11 * rnd(n + 1) + a, p * 9 * rnd(n + 2), a + p * 5); m.scale.setScalar(U * (.12 + rnd(n + 3) ** 3 * .42));
              const flash = Math.max(0, Math.sin(p * 22 + n * 1.9)) ** 8, op = 1 - seg(p, .6, 1);
              m.material.color.set(color).lerp(white, .65); m.material.emissive.copy(white).multiplyScalar(flash * .9); m.material.opacity = (.62 + flash * .38) * op; m.userData.edge.material.opacity = (.55 + flash * .45) * op;
            });
            glint.forEach((g, n) => { const v2 = seg(p, n * .05, n * .05 + .22); if (v2 <= 0 || v2 >= 1) return; const a = rnd(n + 400) * 6.283, d = U * (.5 + rnd(n + 410) * 2.6) * out(p); g.visible = true; g.position.set(x + Math.cos(a) * d, y + Math.sin(a) * d, z + U * (rnd(n + 420) * 2.4)); g.scale.set(U * 1.5 * Math.sin(v2 * Math.PI), U * .12, 1); g.material.opacity = 1; });
            if (el < 330) { const f = 1 - seg(el, 170, 330); glint[9].visible = true; glint[9].position.set(x, y, z + U * 1.3); glint[9].scale.setScalar(U * 6 * (1.2 - f * .5)); glint[9].material.opacity = f; }
          }
        } else {
          const v = clamp(el / SINK); if (v < 1) busy = true;
          z -= io(seg(v, .12, .92)) * U * 3.1; turn += v * v * 16; s *= 1 - seg(v, .5, 1) * .25; seen = v < .94;
          const on = Math.sin(clamp(v / .98) * Math.PI);
          vortex.forEach((w, n) => { const k2 = (v * 2.6 + n / 3) % 1; w.visible = on > .02; w.position.set(q.at.x, -q.at.y, 2 + n * .2); w.scale.setScalar(CW * (1.9 - k2 * 1.4)); w.rotation.z = v * 12 + n * 2; w.material.color.set(n === 1 ? (ATTR[q.d.attribute] || ATTR.地)[1] : 0x12081e); w.material.opacity = on * (n === 1 ? .8 : .95); });
          if (q.el) q.el.style.visibility = v > .94 ? 'hidden' : '';
        }
      }
      // 攻撃宣言・効果発動・対象：ひとまわり大きく、全身が動く
      let a = null, at = 0;
      if (q.act) { at = (now - q.act.t0) / ACT; if (at < 1) { busy = true; if (at > 0) a = q.act.name; } else q.act = null; }
      const swell = a ? io(clamp(at / .16)) * (1 - io(clamp((at - .84) / .16))) : 0;
      const show = motion ? io(clamp(mt / .2)) * (1 - io(clamp((mt - .8) / .2))) : 0; s *= 1 + show * .45;
      q.st.detail(swell > .02); // 大きくなる間だけ細かい版
      pose(q.st, stance ?? q.stance, motion || a, motion ? mt : at);
      s *= 1 + swell * .75; z += swell * 2;
      q.waves.forEach((w, n) => { const v = a ? at * 2.4 - n * .38 : -1; w.visible = v > 0 && v < 1; if (w.visible) { w.position.set(x, y, 1.4 + n * .1); w.scale.setScalar(CW * (.7 + v * 1.7)); w.material.opacity = (1 - v) * .85; } });
      q.motes.visible = q.sand.visible = !!a && swell > .02;
      if (a) {
        const size0 = U * 1.4, mp = q.motes.geometry.attributes.position, d = q.sand.geometry.attributes.position;
        for (let n = 0; n < mp.count; n++) { const ang = rnd(n) * Math.PI * 2 + at * 2.5, r = size0 * (.55 + rnd(n + 7) * .55), v = (rnd(n + 13) + at * 1.7) % 1; mp.setXYZ(n, x + Math.cos(ang) * r, y + Math.sin(ang) * r, v * size0 * 2.4); }
        for (let n = 0; n < d.count; n++) { const ang = rnd(n + 200) * Math.PI * 2, r = size0 * (.2 + rnd(n + 230) * .55), v = (rnd(n + 260) + at * 2.6) % 1; d.setXYZ(n, x + Math.cos(ang) * r, y + Math.sin(ang) * r * .6, (1 - v * v) * size0 * (1 + rnd(n + 290) * .8)); }
        mp.needsUpdate = d.needsUpdate = true; q.motes.material.opacity = swell; q.sand.material.opacity = swell * .9;
      }
      q.holder.visible = seen && s > .001;
      q.holder.position.set(x, y, z); q.holder.scale.set(U * s, U * s, U * s * sy); q.body.rotation.y = turn;
      q.shadow.visible = q.holder.visible && z > -2; q.shadow.scale.setScalar(U * 1.9 * s); q.shadow.position.set(x + CW * .08, y - CW * .08, .6); q.shadow.material.opacity = clamp(1 - (z - 1) / (CW * 2));
      q.ring.visible = light > .01; q.ring.scale.setScalar(CW * 1.5 * grow); q.ring.material.opacity = light;
    }
    return busy;
  };
  let running = false, frames = 0, spent = 0;
  const report = () => { $('load').textContent = `駒${pieces.filter(q => q.holder.visible).length}体・描画${renderer.info.render.calls}回・三角${Math.round(renderer.info.render.triangles / 1000)}千・1枚の準備 約${(spent / Math.max(1, frames)).toFixed(1)}ms（この端末）・${running ? '描画中' : '停止中'}`; };
  const tick = () => {
    const a = performance.now(), busy = draw(a); renderer.render(scene, camera); spent += performance.now() - a; frames++;
    // 動いている間だけ描き続ける（画面が隠れている間は requestAnimationFrame が止まる）
    running = busy; if (busy) requestAnimationFrame(tick); report();
  };
  const kick = () => { if (!running) { running = true; frames = spent = 0; requestAnimationFrame(tick); } };

  /** 盤を元に戻す */
  const reset = () => {
    scene_ = null; queue = []; card.visible = false;
    for (const q of pieces) { q.out = q.act = q.tribute = q.stanceAt = null; q.gone = false; q.stance = q.home; if (q.el) { q.el.style.visibility = ''; q.el.classList.toggle('def', q.home > .5); } }
  };
  const chosen = () => mine().find(q => q.d.race === who) || mine()[0];
  const summon = kind => {
    reset();
    const q = chosen(), tributes = kind === 'adv' ? mine().filter(o => o !== q).slice(0, 2) : [];
    q.stance = kind === 'sum2' || kind === 'set' ? 1 : 0;
    if (q.el) { q.el.classList.toggle('def', q.stance > .5); q.el.style.visibility = 'hidden'; }
    if (!faceTex.has(q.code)) faceTex.set(q.code, tex(win.fx3dCard(q.code)));
    face.material.map = faceTex.get(q.code); face.material.needsUpdate = true;
    scene_ = { kind, q, tributes, t0: performance.now() + 250, t: -250, piece: null, height: 0 };
    kick();
  };
  const ORDER = ['sum1', 'sum2', 'set', 'adv', 'spc', 'flip'];
  const playAll = () => {
    const names = { sum1: '攻撃表示で召喚', sum2: '守備表示で召喚', set: '裏側守備でセット（駒は出ない）', adv: 'アドバンス召喚', spc: '特殊召喚', flip: '反転召喚' };
    const run = i => () => { const rest = ORDER.slice(i + 1).map((_, j) => run(i + 1 + j)); summon(ORDER[i]); say(names[ORDER[i]]); queue = rest.length ? [rest[0]] : []; if (ORDER[i] === 'set') { queue = []; setTimeout(run(i + 1), 1900); } };
    run(0)();
  };
  let sayTimer = 0;
  const say = text => { const e = $('say'); e.textContent = text; e.hidden = false; clearTimeout(sayTimer); sayTimer = setTimeout(() => { e.hidden = true; }, 1800); };
  const leave = kind => {
    const q = pieces.find(q => !q.out && !q.gone && (who === 'all' || q.d.race === who)); if (!q) { reset(); kick(); return; }
    q.act = null; q.out = { kind, t0: performance.now() }; kick();
    if (near) near.hide();
  };
  const flip = () => {
    const now = performance.now(), list = pieces.filter(q => !q.out && !q.gone && (who === 'all' || q.d.race === who)); if (!list.length) return;
    const to = list[0].stance > .5 ? 0 : 1;
    for (const q of list) { q.stanceAt = { from: q.stance, to, t0: now }; if (q.el) { q.el.style.transition = 'rotate .5s, transform .5s'; q.el.classList.toggle('def', to === 1); } }
    kick(); if (near) near.stance(to);
  };
  const mark = () => {
    for (const b of $('sizes').querySelectorAll('[data-s]')) b.classList.toggle('on', Number(b.dataset.s) === size);
    for (const b of document.querySelectorAll('[data-who]')) b.classList.toggle('on', b.dataset.who === who);
  };
  SIZES.forEach(([name], n) => { const b = document.createElement('button'); b.type = 'button'; b.dataset.s = n; b.textContent = '大きさ ' + name; b.onclick = () => { size = n; mark(); kick(); }; $('sizes').insertBefore(b, $('kill')); });
  for (const b of document.querySelectorAll('[data-sum]')) b.onclick = () => { summon(b.dataset.sum); if (near) $('look').click(); };
  $('all').onclick = () => { if (near) $('look').click(); playAll(); };
  $('kill').onclick = () => { if (near) $('look').click(); leave('kill'); }; $('move').onclick = () => { if (near) $('look').click(); leave('move'); };
  $('stance').onclick = flip;
  const play = name => {
    const now = performance.now();
    if (scene_?.kind === 'set') reset();
    pieces.filter(q => !q.out && !q.gone && (who === 'all' || q.d.race === who)).forEach((q, n) => { q.act = { name, t0: now + n * 90 }; });
    kick(); if (near) near.play(name);
  };
  for (const b of document.querySelectorAll('[data-act]')) b.onclick = () => play(b.dataset.act);
  for (const b of document.querySelectorAll('[data-who]')) b.onclick = () => { who = b.dataset.who; mark(); if (near) near.show(who === 'all' ? '魔法使い族' : who); };
  // 近くで見る：同じ像の細かい版を大きく。指で左右に回せる
  let near = null;
  const closer = () => {
    const cv = $('near'), r = new THREE.WebGLRenderer({ canvas: cv, antialias: true }); r.setPixelRatio(Math.min(2, devicePixelRatio || 1)); r.toneMapping = THREE.ACESFilmicToneMapping;
    const sc = new THREE.Scene(); sc.background = new THREE.Color(0x14131a); sc.environment = environment(r); sc.environmentIntensity = .55;
    sc.add(new THREE.HemisphereLight(0xffffff, 0x2c2838, .55));
    for (const [c, i, x, y, z] of [[0xfff0dc, 2.8, -4, 4, 3], [0xbcd4ff, 1.8, 4, 2, -3]]) { const l = new THREE.DirectionalLight(c, i); l.position.set(x, y, z); sc.add(l); }
    const cam = new THREE.PerspectiveCamera(30, 1, .1, 40), made = new Map();
    let cur = null, yaw = -.6, act = null, live = false, sx = null, st = 0, stAt = null;
    const render = (name, t) => {
      const w = cv.clientWidth, h = cv.clientHeight; r.setSize(w, h, false); cam.aspect = w / h; cam.position.set(0, 2.4, Math.max(7, 5.6 / cam.aspect)); cam.lookAt(0, 1.4, 0); cam.updateProjectionMatrix();
      pose(cur, st, name, t); cur.root.rotation.y = yaw; bumpScale.value = 1; r.render(sc, cam);
    };
    const frame = () => {
      const now = performance.now(); let t = 0;
      if (act) { t = (now - act.t0) / ACT; if (t >= 1) act = null; }
      if (stAt) { const v = clamp((now - stAt.t0) / STANCE); st = lerp(stAt.from, stAt.to, io(v)); if (v >= 1) stAt = null; }
      render(act?.name ?? null, t); live = !!(act || stAt); if (live) requestAnimationFrame(frame);
    };
    const draw1 = () => { if (!live && !cv.hidden) frame(); };
    cv.onpointerdown = e => { sx = e.clientX; cv.setPointerCapture(e.pointerId); };
    cv.onpointermove = e => { if (sx == null) return; yaw += (e.clientX - sx) * .012; sx = e.clientX; draw1(); };
    cv.onpointerup = cv.onpointercancel = () => { sx = null; };
    return {
      show(race) { for (const o of made.values()) o.root.visible = false; if (!made.has(race)) { const o = statue(race, race === '魔法使い族' ? '闇' : race === 'ドラゴン族' ? '光' : '地'); o.detail(true); made.set(race, o); sc.add(o.root); } cur = made.get(race); cur.root.visible = true; draw1(); },
      play(name) { act = { name, t0: performance.now() }; draw1(); },
      stance(to) { stAt = { from: st, to, t0: performance.now() }; draw1(); },
      hide() {},
      at(stance, name, t, y) { act = stAt = null; st = stance; yaw = y ?? yaw; render(name, t); },
    };
  };
  let nearView = null;
  $('look').onclick = () => {
    const cv = $('near'); cv.hidden = !cv.hidden; $('look').classList.toggle('on', !cv.hidden);
    if (!cv.hidden) { nearView ||= closer(); near = nearView; near.show(who === 'all' ? '魔法使い族' : who); } else near = null;
  };
  window.__near = () => nearView;
  window.__piece = { draw: t => { const b = draw(t); renderer.render(scene, camera); report(); return b; }, pieces, summon, leave, flip, play, reset, scene: () => scene_ };
  reset(); mark(); $('wait').hidden = true; kick();
}
