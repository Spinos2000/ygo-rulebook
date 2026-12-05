// カードの発動モーションの見本（試作版だけ）。効果の演出ではないので卓は普段の60度のまま。札は本番の絵。外の部品や素材は使わない。
// 場面ごとに動きを分ける：召喚／魔法／罠（相手の伏せ札が盤の上に立ってこちらに表を見せる）／残る札
const $ = id => document.getElementById(id), Q = new URLSearchParams(location.search), OUT = .62, FOV = 35;
/** [番号, 分け方, 場面, 動き, 長さms] */
const SCENES = [
  ['sum1', '召喚', '攻撃表示で召喚', '高く掲げて打ち下ろす（波紋と粒）', 1250],
  ['sum2', '召喚', '守備表示で召喚', '横向きのまま滑り込んで止まる', 1100],
  ['set', '召喚', '裏側守備でセット', '伏せたまま静かに滑り込む（光なし）', 900],
  ['adv', '召喚', 'アドバンス召喚', '生け贄2体が光になって吸われ、大きく打ち下ろす', 1650],
  ['spc', '召喚', '特殊召喚', '光の柱の中をゆっくり降りて着地', 1400],
  ['flip', '召喚', '反転召喚', '端から跳ね起き、返って縦向きになる', 1000],
  ['sph', '魔法', '手札から発動', '滑り込んで一度立って見せ、寝る', 1350],
  ['sps', '魔法', '伏せから発動', '浮いてゆっくり回り正体を見せる', 1300],
  ['quick', '魔法', '速攻魔法', '光が走り、帯が素早く返る', 750],
  ['trap1', '罠', '罠：スッと起立', '端を軸にまっすぐ立つ→寝て戻る', 1400],
  ['trap2', '罠', '罠：回りながら起立', '回りながら立つ→墓地へ', 1650],
  ['trap3', '罠', '罠：浮いて立つ', '浮き上がって宙で立つ→寝て戻る', 1500],
  ['counter', '罠', 'カウンター罠', '一瞬で鋭く立つ（閃光の線）', 1100],
  ['keep', '残る札', '永続カード', '立った後、表で寝て残り、輪と印が光り続ける', 1500],
];
const HOLD = 600;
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
  const doc = win.document, root = doc.getElementById('duel-host').shadowRoot, board = root.getElementById('board');
  const hide = doc.createElement('style'); hide.textContent = '#list,#bar,#opts,#open,#shield{display:none!important}'; doc.head.appendChild(hide);
  await new Promise(ok => setTimeout(ok, 4000));
  { const h = board.getBoundingClientRect().height + 'px'; Object.assign(board.style, { height: h, minHeight: h, maxHeight: h, flex: 'none' }); }
  step = '3Dの準備';
  const { THREE, environment } = await import('./lab-3d.js');
  const V = (x, y, z) => new THREE.Vector3(x, y, z);

  // 卓：9遠近の置き方（lab-45 と同じ）
  const W = innerWidth, H = innerHeight, br = board.getBoundingClientRect(), cx = br.left + br.width / 2, cy = br.top + br.height / 2;
  const cells = [...root.querySelectorAll('#board [data-zone], #board [data-pile]')];
  for (const e of cells) {
    const r = e.getBoundingClientRect(), x = r.left + r.width / 2 - cx, y = r.top + r.height / 2 - cy, kind = (e.dataset.zone || '').split(':')[1];
    if (kind === 'fz') { e.style.visibility = 'hidden'; continue; }
    if (e.dataset.pile) { e.style.translate = `${Math.sign(x) * 164.5 - x}px 0`; continue; }
    const who = e.dataset.zone.split(':')[0] === '1' ? -1 : 1, outer = Math.abs(y) > 90, to = who * (43 / 2 + r.height / 2 + (outer ? r.height + 3 : 0));
    e.style.translate = `${Math.round(x / 57) * 57 - x}px ${to - y}px`;
  }
  // 置き場の場所（盤の中心からの位置）
  const spot = e => { const r = e.getBoundingClientRect(); return { x: r.left + r.width / 2 - cx, y: r.top + r.height / 2 - cy, w: r.width, el: e }; };
  const zonesOf = p => cells.filter(e => (e.dataset.zone || '').startsWith(p));
  const near = list => list.sort((a, b) => Math.abs(a.x) - Math.abs(b.x));
  const emptyM = near(zonesOf('0:mz').filter(e => !e.querySelector('[data-uid]')).map(spot))[0];
  const emptyS = near(zonesOf('0:st').filter(e => !e.querySelector('[data-uid]')).map(spot))[0];
  const filled = p => zonesOf(p).filter(e => e.querySelector('[data-uid]')).map(spot);
  const ownSet = filled('0:st')[0], oppSet = near(filled('1:st'))[0], tributes = filled('0:mz').slice(0, 2);
  const S = win.__duel.state, codeAt = z => S.cards[Number(z.el.querySelector('[data-uid]').dataset.uid)].code;
  const { CARD_POOL } = await import('./data/cardpool.js');
  const code = name => Object.keys(CARD_POOL).find(c => CARD_POOL[c].name === name) || S.cards[S.players[0].hand[0]].code;
  const handCards = [...root.querySelectorAll('#hand0 [data-uid]')], handEl = handCards[Math.floor(handCards.length / 2)];
  const hr = handEl ? handEl.getBoundingClientRect() : { left: W / 2 - 40, top: H - 160, width: 80, height: 116 };

  const P = H / 2 / Math.tan(THREE.MathUtils.degToRad(FOV / 2));
  const tiltCss = deg => `translate(${W / 2 - cx}px,${H / 2 - cy}px) perspective(${P}px) translate(${cx - W / 2}px,${cy - H / 2}px) rotateX(${deg}deg)`;
  board.style.transformOrigin = `${cx - br.left}px ${cy - br.top}px`;
  const fitK = deg => {
    board.style.transform = tiltCss(deg);
    const far = Math.max(...cells.filter(e => e.dataset.pile).map(e => { const q = e.getBoundingClientRect(); return Math.abs(q.left + q.width / 2 - W / 2) + q.width * (.5 - OUT); }));
    const main = Math.max(...cells.filter(e => e.dataset.zone && !e.dataset.zone.includes(':fz:')).map(e => { const q = e.getBoundingClientRect(); return Math.max(W / 2 - q.left, q.right - W / 2); }));
    return Math.min(1.35, W / 2 / far, (W / 2 - 1) / main);
  };
  const K30 = fitK(30), K45 = fitK(45);

  const renderer = new THREE.WebGLRenderer({ canvas: $('fx'), alpha: true, antialias: true });
  renderer.setPixelRatio(Math.min(1.5, devicePixelRatio || 1)); renderer.setSize(W, H, false); renderer.setClearColor(0, 0);
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(FOV, W / H, 10, P * 4); camera.position.set(0, 0, P);
  scene.environment = environment(renderer); scene.environmentIntensity = .4;
  scene.add(new THREE.HemisphereLight(0xfff6ea, 0x40485c, 1));
  const sun = new THREE.DirectionalLight(0xfff0dc, 1.5); sun.position.set(-240, 320, 700); sun.castShadow = true; sun.shadow.mapSize.set(1024, 1024); sun.shadow.bias = -.001; sun.shadow.normalBias = 1;
  Object.assign(sun.shadow.camera, { left: -300, right: 300, top: 450, bottom: -450, near: 100, far: 1800 }); scene.add(sun);
  const table = new THREE.Group(); table.position.set(cx - W / 2, H / 2 - cy, 0); scene.add(table);
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(W * 1.2, br.height * 1.2), new THREE.ShadowMaterial({ opacity: .38, depthWrite: false })); ground.position.z = .5; ground.receiveShadow = true; table.add(ground);

  const tex = c => { const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; };
  const backTex = tex(win.fx3dBack());
  const CW = 100, CH = CW * 86 / 59, TH = 2.6;
  const flatMat = map => new THREE.MeshBasicMaterial({ map, transparent: true });
  const edgeMat = new THREE.MeshStandardMaterial({ color: 0xd8c9a0, roughness: .55 });
  /** 厚みのある札（幅 CW）。bands > 1 なら横の帯に分かれていて、帯ごとに返せる */
  const makeCard = (code, bands = 1) => {
    const g = new THREE.Group(), face = flatMat(tex(win.fx3dCard(code))), rear = flatMat(backTex), h = CH / bands;
    g.bands = Array.from({ length: bands }, (_, i) => {
      const b = new THREE.Group(); b.position.y = CH / 2 - h * (i + .5);
      const geo = new THREE.PlaneGeometry(CW, h), uv = geo.attributes.uv;
      for (let k = 0; k < uv.count; k++) uv.setY(k, 1 - (i + 1 - uv.getY(k)) / bands);
      const front = new THREE.Mesh(geo, face); front.position.z = TH / 2 + .1;
      const back = new THREE.Mesh(geo, rear); back.rotation.y = Math.PI; back.position.z = -TH / 2 - .1;
      const edge = new THREE.Mesh(new THREE.BoxGeometry(CW * .985, h * (bands > 1 ? .97 : .985), TH), edgeMat); edge.castShadow = true;
      b.add(edge, front, back); g.add(b); return b;
    });
    scene.add(g); return g;
  };
  const monster = makeCard(code('ブラック・マジシャン')), dragon = makeCard(code('ボマー・ドラゴン'));
  const spell = makeCard(code('死者蘇生')), mySet = makeCard(codeAt(ownSet)), quickCard = makeCard(code('サイクロン'), 8);
  const trap = makeCard(code('聖なるバリア －ミラーフォース－')), counterCard = makeCard(code('魔宮の賄賂')), keepCard = makeCard(code('リビングデッドの呼び声'));
  const tribute = tributes.map(z => makeCard(codeAt(z)));
  const all = [monster, dragon, spell, mySet, quickCard, trap, counterCard, keepCard, ...tribute];

  // 光の輪（盤の面）、衝撃の波紋、粒、裏面を走る光
  const addMat = (color, opacity = 1) => new THREE.MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide });
  const rings = [0, 1, 2].map(i => { const m = new THREE.Mesh(new THREE.TorusGeometry(1, i ? .018 : .045, 10, 72), addMat(i === 2 ? 0xffffff : 0xffe6a0)); m.visible = false; scene.add(m); return m; });
  const dot = (() => { const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'), g = x.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, '#fff'); g.addColorStop(.35, 'rgba(255,235,170,.8)'); g.addColorStop(1, 'rgba(255,210,120,0)'); x.fillStyle = g; x.fillRect(0, 0, 64, 64); return new THREE.CanvasTexture(c); })();
  const sparks = Array.from({ length: 60 }, () => { const m = new THREE.Sprite(new THREE.SpriteMaterial({ map: dot, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })); m.visible = false; scene.add(m); return m; });
  const rnd = i => { const v = Math.sin(i * 127.1 + 311.7) * 43758.5453; return v - Math.floor(v); };
  const sweep = new THREE.Mesh(new THREE.PlaneGeometry(CW * 1.25, 9), addMat(0xbdf6ff)); sweep.visible = false; scene.add(sweep);
  // 足元の光（盤の面）、光の柱、閃光の線、永続の印
  const soft = (inner, mid) => { const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d'), g = x.createRadialGradient(64, 64, 0, 64, 64, 64); g.addColorStop(0, inner); g.addColorStop(.55, mid); g.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = g; x.fillRect(0, 0, 128, 128); return new THREE.CanvasTexture(c); };
  const foot = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: soft('rgba(255,255,255,.95)', 'rgba(255,255,255,.35)'), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })); foot.visible = false; scene.add(foot);
  const pillar = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 1, 40, 1, true), new THREE.ShaderMaterial({ uniforms: { a: { value: 0 } }, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
    vertexShader: 'varying vec2 v; void main(){ v = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }',
    fragmentShader: 'varying vec2 v; uniform float a; void main(){ float ray = .6 + .4 * sin(v.x * 56.); gl_FragColor = vec4(.65,.92,1., a * ray * (1. - v.y) * .75); }' })); pillar.visible = false; scene.add(pillar);
  const slashes = Array.from({ length: 10 }, () => { const m = new THREE.Mesh(new THREE.BoxGeometry(1, 3.2, 1), addMat(0xfff2c0)); m.visible = false; scene.add(m); return m; });
  const mark = new THREE.Mesh(new THREE.OctahedronGeometry(1), new THREE.MeshStandardMaterial({ color: 0x7dffd0, emissive: 0x1c9a74, roughness: .2, metalness: .4 })); mark.visible = false; scene.add(mark);

  const clamp = k => Math.max(0, Math.min(1, k)), seg = (t, a, b) => clamp((t - a) / (b - a)), lerp = (a, b, k) => a + (b - a) * k;
  const io = k => k * k * (3 - 2 * k), out = k => 1 - (1 - k) ** 3, inn = k => k * k * k;
  const quat = (x, y, z) => new THREE.Quaternion().setFromEuler(new THREE.Euler(x, y, z, 'ZXY'));

  const rad = THREE.MathUtils.degToRad(30), k = K30;
  board.style.transform = `scale(${k}) ` + tiltCss(30);
  table.rotation.x = -rad;
  camera.zoom = k; camera.setViewOffset(W, H, -(cx - W / 2) * (1 - k), -(cy - H / 2) * (1 - k), W, H);
  // 画面の場所（拡大の分を戻す）と、盤の面の上の場所
  const at = (sx, sy, zz) => { const x = cx + (sx - cx) / k, y = cy + (sy - cy) / k; return V((x - W / 2) * (1 - zz / P), (H / 2 - y) * (1 - zz / P), zz); };
  const onBoard = (x, y, lift = 0) => V(x, -y, lift).applyAxisAngle(V(1, 0, 0), -rad).add(table.position);
  const flat = quat(-rad, 0, 0), up = onBoard(0, 0, 1).sub(onBoard(0, 0, 0)); // 盤の法線
  const faceDown = quat(0, Math.PI, 0), side = quat(0, 0, Math.PI / 2);
  const ring = (i, pos, R, o, color) => { const m = rings[i]; m.visible = o > .01; m.position.copy(pos); m.quaternion.copy(flat); m.scale.setScalar(R); m.material.opacity = o; m.material.color.set(color ?? (i === 2 ? 0xffffff : 0xffe6a0)); };
  const burst = (i0, n, pos, p, spread, rise, size) => { if (p <= 0 || p >= 1) return; for (let i = 0; i < n; i++) { const sp = sparks[(i0 + i) % sparks.length], ang = rnd(i + 3) * 6.283, d = out(p) * spread * (.35 + rnd(i + 40)), h = Math.sin(p * Math.PI) * rise * rnd(i + 90); sp.visible = true; sp.position.copy(pos).add(V(Math.cos(ang) * d, Math.sin(ang) * d, h).applyAxisAngle(V(1, 0, 0), -rad)); sp.scale.setScalar(size * (.4 + rnd(i + 7)) * (1 - p * .6)); sp.material.opacity = 1 - p * p; } };
  const glow = (spotX, spotY, w, h, color, o) => { foot.visible = o > .01; foot.position.copy(onBoard(spotX, spotY, 1.5)); foot.quaternion.copy(flat); foot.scale.set(w, h, 1); foot.material.color.set(color); foot.material.opacity = o; };
  const put = (card, pos, q, sc) => { card.visible = true; card.position.copy(pos); card.quaternion.copy(q); card.scale.setScalar(sc); };
  const hand = () => ({ pos: at(hr.left + hr.width / 2, hr.top + hr.height / 2, 60), s: hr.width / CW / k, q: quat(0, 0, 0) });
  const sizeOn = z => z.w * .86 / CW;
  /** 手前の端を軸にした起き上がり。a=0 で寝ている、π/2 で盤に垂直。grow は立つ時の大きさ */
  const hinge = (z, a, sc, local) => { const h = CH * sc / 2, edge = onBoard(z.x, z.y + CH * sizeOn(z) / 2, 3), q = flat.clone().multiply(quat(a, 0, 0)); return { pos: edge.add(V(0, h, 0).applyQuaternion(q)), q: q.multiply(local) }; };
  /** 立っている間の足元の光と影の輪 */
  const standing = (z, o, color, time) => { glow(z.x, z.y + CH * sizeOn(z) / 2, z.w * 2.5, z.w * 1.3, color, o * .85); ring(1, onBoard(z.x, z.y + CH * sizeOn(z) / 2, 3), z.w * (.75 + .05 * Math.sin(time / 90)), o * .7, color); };

  const place = (t, z, card, o) => { // 手札から置き場へ滑り込む。o.turn：置いた向き
    const f = hand(), fly = io(seg(t, 0, o.fly)), slide = out(seg(t, o.fly, o.fly + 300)), land = onBoard(z.x, z.y + 56, 3), to = onBoard(z.x, z.y, 2.5);
    const pos = f.pos.clone().lerp(land, fly).addScaledVector(V(0, 0, 1), Math.sin(fly * Math.PI) * o.arc); pos.x -= Math.sin(fly * Math.PI) * 50;
    if (t > o.fly) pos.copy(land).lerp(to, slide);
    const q = f.q.clone().slerp(flat.clone().multiply(o.turn), fly).multiply(quat(Math.sin(fly * Math.PI) * -.45, Math.sin(fly * Math.PI * 2) * o.flutter, 0));
    put(card, pos, q, lerp(f.s, sizeOn(z), fly));
  };
  const slam = (t, z, card, big) => { // 高く掲げて打ち下ろす
    const f = hand(), raise = out(seg(t, 0, 430)), down = inn(seg(t, 580, 740)), high = onBoard(z.x * .4, z.y - 60, big ? 300 : 230), to = onBoard(z.x, z.y, 2.5);
    const lean = seg(t, 430, 580), pos = f.pos.clone().lerp(high, raise).addScaledVector(up, Math.sin(lean * Math.PI * .5) * 22);
    if (t > 580) pos.copy(high).addScaledVector(up, 22).lerp(to, down);
    const q = f.q.clone().slerp(quat(-.1, 0, 0), raise).multiply(quat(-.45 * io(lean) * (1 - down), 0, 0)).slerp(flat, down);
    const hit = seg(t, 740, 1220), shake = hit > 0 && hit < .6 ? V(Math.sin(t / 13) * 6 * (1 - hit / .6), Math.cos(t / 11) * 5 * (1 - hit / .6), 0) : V(0, 0, 0);
    put(card, pos.add(shake), q, lerp(lerp(f.s, sizeOn(z) * (big ? 2.2 : 1.7), raise), sizeOn(z), down));
    if (hit > 0) { for (const [i, delay, R] of [[0, 0, big ? 190 : 140], [1, .12, 110], [2, .26, 75]]) { const p = clamp((hit - delay) / (1 - delay)); if (p > 0 && p < 1) ring(i, onBoard(z.x, z.y, 3), 20 + out(p) * R, (1 - p) ** 1.4); } burst(0, big ? 60 : 40, onBoard(z.x, z.y, 4), hit, big ? 160 : 110, big ? 130 : 80, 15); }
  };

  const draw = (id, t) => {
    for (const x of all) x.visible = false;
    for (const m of [...rings, ...sparks, ...slashes, sweep, foot, pillar, mark]) m.visible = false;
    for (const b of quickCard.bands) { b.rotation.x = 0; b.position.z = 0; }
    for (const z of [ownSet, oppSet, ...tributes]) { const c = z.el.querySelector('[data-uid]'); c.style.visibility = ''; }
    if (handEl) handEl.style.visibility = '';
    const take = z => { z.el.querySelector('[data-uid]').style.visibility = 'hidden'; };
    const fromHand = () => { if (handEl && t > 0) handEl.style.visibility = 'hidden'; };
    const M = emptyM, T = emptyS;

    if (id === 'sum1') { fromHand(); slam(t, M, monster, false); }
    else if (id === 'sum2') {
      fromHand(); place(t, M, monster, { fly: 600, arc: 150, flutter: .5, turn: side });
      const stop = seg(t, 800, 1100); burst(0, 16, onBoard(M.x - 20, M.y, 3), stop, 40, 14, 9); if (stop > 0 && stop < 1) ring(2, onBoard(M.x, M.y, 3), 30 + out(stop) * 36, (1 - stop) * .8, 0x9fd0ff);
    } else if (id === 'set') { fromHand(); place(t, M, dragon, { fly: 520, arc: 70, flutter: .15, turn: side.clone().multiply(faceDown) }); }
    else if (id === 'adv') {
      fromHand();
      const gather = onBoard(M.x, M.y, 190);
      tributes.forEach((z, i) => {
        take(z); const p = io(seg(t, 60 + i * 90, 640 + i * 60)), start = onBoard(z.x, z.y, 2.5);
        if (p < .98) put(tribute[i], start.clone().lerp(gather, p).addScaledVector(up, Math.sin(p * Math.PI) * 60), flat.clone().multiply(quat(p * 2.2, p * 5 * (i ? -1 : 1), 0)), sizeOn(z) * (1 - p * .9));
        burst(i * 20, 16, start.clone().lerp(gather, p), seg(t, 100 + i * 90, 750), 34, 40, 11);
      });
      const core = seg(t, 380, 760); if (core > 0 && core < 1) { ring(2, gather, 10 + Math.sin(core * Math.PI) * 40, Math.sin(core * Math.PI)); }
      if (t > 320) slam(t - 320, M, monster, true);
    } else if (id === 'spc') {
      fromHand();
      const f = hand(), go = io(seg(t, 0, 500)), down = io(seg(t, 500, 1150)), over = onBoard(M.x, M.y, 200), to = onBoard(M.x, M.y, 2.5);
      const pos = f.pos.clone().lerp(over, go); if (t > 500) pos.copy(over).lerp(to, down);
      put(dragon, pos, f.q.clone().slerp(flat, go).multiply(quat(0, 0, (1 - out(seg(t, 0, 1150))) * Math.PI * 2)), lerp(lerp(f.s, sizeOn(M) * 1.25, go), sizeOn(M), down));
      const beam = Math.sin(seg(t, 250, 1350) * Math.PI);
      if (beam > 0) { pillar.visible = true; pillar.material.uniforms.a.value = beam; pillar.position.copy(onBoard(M.x, M.y, 130)); pillar.quaternion.copy(flat).multiply(quat(Math.PI / 2, 0, 0)); pillar.scale.set(M.w * .78, 260, M.w * .78); glow(M.x, M.y, M.w * 2.6, M.w * 2.6, 0x8fdcff, beam); ring(0, onBoard(M.x, M.y, 3), M.w * (.7 + t / 3000), beam, 0x9fe8ff); burst(0, 24, onBoard(M.x, M.y, 6), seg(t, 250, 1300), 36, 190, 8); }
      const touch = seg(t, 1150, 1400); if (touch > 0 && touch < 1) ring(2, onBoard(M.x, M.y, 3), 30 + out(touch) * 80, 1 - touch);
    } else if (id === 'flip') {
      const stand = out(seg(t, 80, 300)), turn = io(seg(t, 280, 620)), fall = inn(seg(t, 620, 820)), bounce = seg(t, 820, 1000);
      const a = (Math.PI / 2) * stand * (1 - fall) + (bounce > 0 && bounce < 1 ? Math.sin(bounce * Math.PI) * .12 : 0);
      // 裏の横向きから、表の縦向きへ
      const h = hinge(M, a, sizeOn(M) * (1 + Math.sin(turn * Math.PI) * .15), quat(0, 0, (Math.PI / 2) * (1 - turn)).multiply(quat(0, Math.PI * (1 - turn), 0)));
      put(dragon, h.pos, h.q, sizeOn(M) * (1 + Math.sin(turn * Math.PI) * .15));
      const hit = seg(t, 820, 1150); if (hit > 0 && hit < 1) { burst(0, 20, onBoard(M.x, M.y, 4), hit, 60, 30, 9); ring(0, onBoard(M.x, M.y, 3), 24 + out(hit) * 55, 1 - hit); }
    } else if (id === 'sph') {
      fromHand();
      if (t < 650) place(t, T, spell, { fly: 480, arc: 130, flutter: .6, turn: quat(0, 0, 0) });
      else {
        const rise = out(seg(t, 650, 850)), fall = io(seg(t, 1150, 1350)), v = rise * (1 - fall), sc = sizeOn(T) * (1 + v * .7), h = hinge(T, v * Math.PI / 2, sc, quat(0, 0, 0));
        put(spell, h.pos, h.q, sc); standing(T, v, 0x6dffc0, t); burst(0, 18, onBoard(T.x, T.y, 6), seg(t, 750, 1250), 50, 120, 8);
      }
    } else if (id === 'sps') {
      take(ownSet);
      const sc = sizeOn(ownSet), base = onBoard(ownSet.x, ownSet.y, 2.5), rise = io(seg(t, 0, 380)), spin = io(seg(t, 250, 1000)), land = io(seg(t, 1000, 1300)), v = rise * (1 - land);
      const show = onBoard(ownSet.x * .6, ownSet.y - 30, 130), pos = base.clone().lerp(show, v);
      const q = flat.clone().slerp(quat(-.1, 0, 0), v).multiply(quat(0, Math.PI * (1 - spin) - Math.PI * 2 * spin, Math.sin(spin * Math.PI) * .12));
      put(mySet, pos, q, lerp(sc, sc * 1.8, v)); standing(ownSet, v, 0x6dffc0, t);
    } else if (id === 'quick') {
      take(ownSet); // 伏せていた速攻魔法
      const lift = io(seg(t, 0, 110)) * (1 - io(seg(t, 560, 750))), pos = onBoard(ownSet.x, ownSet.y, 2.5 + lift * 40), sc = sizeOn(ownSet) * (1 + lift * .55);
      put(quickCard, pos, flat, sc);
      quickCard.bands.forEach((b, i) => { const p = io(seg(t, 110 + i * 34, 110 + i * 34 + 170)); b.rotation.x = Math.PI * (1 - p); b.position.z = Math.sin(p * Math.PI) * 26; });
      const light = seg(t, 40, 420); if (light > 0 && light < 1) { sweep.visible = true; sweep.quaternion.copy(flat); sweep.scale.setScalar(sc); sweep.position.copy(pos).add(V(0, (.5 - light) * CH * sc, 0).applyQuaternion(flat)).addScaledVector(up, 14); sweep.material.opacity = Math.sin(light * Math.PI); burst(0, 24, sweep.position.clone(), light, 60, 30, 7); }
      const done = seg(t, 480, 750); if (done > 0 && done < 1) ring(0, onBoard(ownSet.x, ownSet.y, 3), 24 + out(done) * 70, 1 - done, 0x9ff6ff);
    } else if (id === 'trap1' || id === 'trap2' || id === 'trap3' || id === 'counter' || id === 'keep') {
      take(oppSet);
      const Z = oppSet, sc0 = sizeOn(Z), card = id === 'counter' ? counterCard : id === 'keep' ? keepCard : trap, color = id === 'counter' ? 0xffd45a : id === 'keep' ? 0x6dffc0 : 0xff5aa8;
      const down = flat.clone().multiply(faceDown), home = onBoard(Z.x, Z.y, 2.5);
      if (id === 'trap1' || id === 'keep') {
        const rise = out(seg(t, 60, 400)), fall = io(seg(t, 1050, 1400)), v = rise * (1 - fall), sc = sc0 * (1 + v * .95);
        // 起きながら表へ返る。寝る時：罠は伏せに戻り、永続は表のまま残る
        const turn = io(seg(t, 60, 340)), back = id === 'keep' ? 0 : io(seg(t, 1100, 1380));
        const h = hinge(Z, v * Math.PI / 2, sc, quat(0, Math.PI * Math.max(1 - turn, back), 0));
        put(card, h.pos, h.q, sc); standing(Z, v, color, t);
        if (id === 'keep' && t > 1300) { const on = seg(t, 1300, 1500); glow(Z.x, Z.y, Z.w * 2, Z.w * 2.4, color, on * (.5 + .18 * Math.sin(t / 200))); ring(0, onBoard(Z.x, Z.y, 3), Z.w * .82, on * .85, color); mark.visible = true; mark.position.copy(onBoard(Z.x, Z.y, 46 + Math.sin(t / 260) * 5)); mark.rotation.set(.3, t / 420, 0); mark.scale.setScalar(8 * on); }
      } else if (id === 'trap2') {
        const rise = out(seg(t, 60, 520)), leave = io(seg(t, 1150, 1650)), sc = sc0 * (1 + rise * .95);
        const h = hinge(Z, rise * Math.PI / 2, sc, quat(0, Math.PI * 3 * (1 - io(seg(t, 60, 560))), 0));
        if (leave <= 0) { put(card, h.pos, h.q, sc); standing(Z, rise, color, t); }
        else {
          const gy = spot(root.querySelector('#board [data-pile="1:gy"]')), end = onBoard(Math.max(gy.x, -W / 2 / k + 26), gy.y, 4), start = hinge(Z, Math.PI / 2, sc0 * 1.95, quat(0, 0, 0));
          const pos = start.pos.clone().lerp(end, leave).addScaledVector(up, Math.sin(leave * Math.PI) * 90);
          put(card, pos, start.q.clone().slerp(flat, leave).multiply(quat(0, 0, leave * Math.PI * 2)), lerp(sc0 * 1.95, sc0 * .8, leave));
          burst(0, 16, end, seg(t, 1520, 1800), 30, 30, 8);
        }
      } else if (id === 'trap3') {
        const rise = io(seg(t, 40, 480)), land = io(seg(t, 1100, 1500)), v = rise * (1 - land), turn = io(seg(t, 80, 520)), back = io(seg(t, 1150, 1450));
        const float = onBoard(Z.x, Z.y + 18, 120 + Math.sin(t / 150) * 6), pos = home.clone().lerp(float, v);
        const q = flat.clone().multiply(quat(v * Math.PI / 2, 0, 0)).multiply(quat(0, Math.PI * Math.max(1 - turn, back), Math.sin(t / 190) * .05 * v));
        put(card, pos, q, sc0 * (1 + v * .95)); glow(Z.x, Z.y, Z.w * (2.6 - v), Z.w * (1.9 - v * .7), color, v * .9); ring(0, onBoard(Z.x, Z.y, 3), Z.w * (.9 - .2 * v), v * .8, color); burst(0, 20, onBoard(Z.x, Z.y, 6), seg(t, 120, 900), 40, 120, 7);
      } else {
        const snap = out(seg(t, 40, 190)), over = seg(t, 190, 380), fall = io(seg(t, 820, 1100)), v = snap * (1 - fall), sc = sc0 * (1 + v * 1.1);
        const kick = over > 0 && over < 1 ? Math.sin(over * Math.PI * 2) * .2 * (1 - over) : 0;
        const h = hinge(Z, v * Math.PI / 2 + kick, sc, quat(0, Math.PI * Math.max(1 - out(seg(t, 40, 170)), io(seg(t, 860, 1080))), 0));
        put(card, h.pos, h.q, sc); standing(Z, v, color, t);
        const flash = seg(t, 150, 460);
        if (flash > 0 && flash < 1) {
          const mid = hinge(Z, Math.PI / 2, sc0 * 2.1, quat(0, 0, 0)).pos;
          slashes.forEach((m, i) => { const ang = i / slashes.length * 6.283 + .3, d = 40 + out(flash) * 70; m.visible = true; m.position.copy(mid).add(V(Math.cos(ang) * d, Math.sin(ang) * d, 20)); m.rotation.set(0, 0, ang); m.scale.set(40 * (1 - flash) + 8, 1 - flash * .6, 1); m.material.opacity = 1 - flash; });
          ring(2, onBoard(Z.x, Z.y, 3), 20 + out(flash) * 100, 1 - flash);
        }
      }
    }
    renderer.render(scene, camera);
    return renderer.info.render.triangles;
  };

  let scene_ = SCENES.find(x => x[0] === Q.get('m')) || SCENES[0], started = 0, raf = 0;
  const show = () => {
    $('label').textContent = scene_[2];
    for (const b of document.querySelectorAll('[data-m]')) b.classList.toggle('on', b.dataset.m === scene_[0]);
  };
  // 長さのあと少し見せて止まる。残る札は光り続ける
  const loop = now => {
    const t = now - started, end = scene_[4] + HOLD, keep = scene_[0] === 'keep';
    draw(scene_[0], keep ? t : Math.min(t, end)); raf = keep || t < end ? requestAnimationFrame(loop) : 0;
  };
  const play = () => { cancelAnimationFrame(raf); show(); started = performance.now(); raf = requestAnimationFrame(loop); };
  // 場面の一覧（上端。選ぶと閉じて、出だしや手札を隠さない）
  let group = '';
  for (const [id, g, name] of SCENES) {
    if (g !== group) { group = g; const h = document.createElement('h3'); h.textContent = g; $('list').appendChild(h); }
    const b = document.createElement('button'); b.type = 'button'; b.dataset.m = id; b.textContent = name;
    b.onclick = () => { scene_ = SCENES.find(x => x[0] === id); $('list').hidden = true; play(); };
    $('list').appendChild(b);
  }
  $('open').onclick = () => { $('list').hidden = !$('list').hidden; };
  $('again').onclick = () => { $('list').hidden = true; play(); };
  document.addEventListener('visibilitychange', () => { if (document.hidden) { cancelAnimationFrame(raf); raf = 0; } });
  window.__motion = (id, t) => { cancelAnimationFrame(raf); raf = 0; scene_ = SCENES.find(x => x[0] === id); show(); return draw(id, t); };
  window.__scenes = SCENES;
  $('wait').hidden = true;
  if (Q.has('t')) window.__motion(scene_[0], Number(Q.get('t'))); else play();
}
