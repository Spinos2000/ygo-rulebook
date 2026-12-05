// カードの発動モーションの見本（試作版だけ）。卓は暫定の9遠近・普段60度・演出45度。札は本番の絵。外の部品や素材は使わない。
// ①〜③手札→置き場／④〜⑥伏せ札を表にする。1つ約1秒（前後に卓が傾く0.35秒と、見せる間）
const $ = id => document.getElementById(id), Q = new URLSearchParams(location.search), OUT = .62, FOV = 35;
const NAMES = { 1: '①滑り込み', 2: '②叩きつけ', 3: '③浮遊着地', 4: '④跳ね起き', 5: '⑤浮いて回転', 6: '⑥光の切れ目' };
const LEN = { 1: 1050, 2: 1000, 3: 1250, 4: 900, 5: 1300, 6: 1100 }, TILT = 350, HOLD = 900;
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
  const spot = e => { const r = e.getBoundingClientRect(); return { x: r.left + r.width / 2 - cx, y: r.top + r.height / 2 - cy, w: r.width }; };
  const own = cells.filter(e => (e.dataset.zone || '').startsWith('0:st'));
  const empty = own.filter(e => !e.querySelector('[data-uid]')).map(spot).sort((a, b) => Math.abs(a.x) - Math.abs(b.x))[0];
  const setZone = own.find(e => e.querySelector('[data-uid]')), setCard = setZone.querySelector('[data-uid]'), set = spot(setZone);
  const setW = setCard.getBoundingClientRect().width;
  const S = win.__duel.state, setCode = S.cards[Number(setCard.dataset.uid)].code;
  // 手札から出す札：手札の中ほどの1枚
  const handCards = [...root.querySelectorAll('#hand0 [data-uid]')], handEl = handCards[Math.floor(handCards.length / 2)];
  const handCode = S.cards[Number(handEl?.dataset.uid)]?.code ?? S.cards[S.players[0].hand[0]].code;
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
  const handCard = makeCard(handCode), flipCard = makeCard(setCode), bandCard = makeCard(setCode, 8);

  // 光の輪（盤の面）、衝撃の波紋、粒、裏面を走る光
  const addMat = (color, opacity = 1) => new THREE.MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide });
  const rings = [0, 1, 2].map(i => { const m = new THREE.Mesh(new THREE.TorusGeometry(1, i ? .018 : .045, 10, 72), addMat(i === 2 ? 0xffffff : 0xffe6a0)); m.visible = false; scene.add(m); return m; });
  const dot = (() => { const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'), g = x.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, '#fff'); g.addColorStop(.35, 'rgba(255,235,170,.8)'); g.addColorStop(1, 'rgba(255,210,120,0)'); x.fillStyle = g; x.fillRect(0, 0, 64, 64); return new THREE.CanvasTexture(c); })();
  const sparks = Array.from({ length: 60 }, () => { const m = new THREE.Sprite(new THREE.SpriteMaterial({ map: dot, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })); m.visible = false; scene.add(m); return m; });
  const rnd = i => { const v = Math.sin(i * 127.1 + 311.7) * 43758.5453; return v - Math.floor(v); };
  const sweep = new THREE.Mesh(new THREE.PlaneGeometry(CW * 1.25, 9), addMat(0xbdf6ff)); sweep.visible = false; scene.add(sweep);

  const clamp = k => Math.max(0, Math.min(1, k)), seg = (t, a, b) => clamp((t - a) / (b - a)), lerp = (a, b, k) => a + (b - a) * k;
  const io = k => k * k * (3 - 2 * k), out = k => 1 - (1 - k) ** 3, inn = k => k * k * k;
  const quat = (x, y, z) => new THREE.Quaternion().setFromEuler(new THREE.Euler(x, y, z, 'ZXY'));

  let motion = Number(Q.get('m')) || 1, started = 0, raf = 0;
  const draw = el => {
    const t = el - TILT, len = LEN[motion];
    const tp = io(seg(el, 0, TILT)) - io(seg(t, len + HOLD, len + HOLD + TILT));
    const deg = 30 + 15 * tp, k = K30 + (K45 - K30) * tp, rad = THREE.MathUtils.degToRad(deg);
    board.style.transform = `scale(${k}) ` + tiltCss(deg);
    table.rotation.x = -rad;
    camera.zoom = k; camera.setViewOffset(W, H, -(cx - W / 2) * (1 - k), -(cy - H / 2) * (1 - k), W, H);
    // 画面の場所（拡大の分を戻す）と、盤の面の上の場所
    const at = (sx, sy, z) => { const x = cx + (sx - cx) / k, y = cy + (sy - cy) / k; return V((x - W / 2) * (1 - z / P), (H / 2 - y) * (1 - z / P), z); };
    const onBoard = (x, y, lift = 0) => V(x, -y, lift).applyAxisAngle(V(1, 0, 0), -rad).add(table.position);
    const flat = quat(-rad, 0, 0), up = onBoard(0, 0, 1).sub(onBoard(0, 0, 0)); // 盤の法線
    for (const r of rings) r.visible = false; for (const s of sparks) s.visible = false; sweep.visible = false;
    handCard.visible = motion <= 3; flipCard.visible = motion === 4 || motion === 5; bandCard.visible = motion === 6;
    if (handEl) handEl.style.visibility = motion <= 3 && t > 0 ? 'hidden' : '';
    setCard.style.visibility = motion >= 4 ? 'hidden' : '';
    let shake = V(0, 0, 0);
    const ring = (i, pos, R, a) => { const m = rings[i]; m.visible = a > .01; m.position.copy(pos); m.quaternion.copy(flat); m.scale.setScalar(R); m.material.opacity = a; };
    const burst = (i0, n, pos, p, spread, rise, size) => { if (p <= 0 || p >= 1) return; for (let i = 0; i < n; i++) { const s = sparks[(i0 + i) % sparks.length], a = rnd(i + 3) * 6.283, d = out(p) * spread * (.35 + rnd(i + 40)), h = Math.sin(p * Math.PI) * rise * rnd(i + 90); const local = V(Math.cos(a) * d, Math.sin(a) * d, h).applyAxisAngle(V(1, 0, 0), -rad); s.visible = true; s.position.copy(pos).add(local); s.scale.setScalar(size * (.4 + rnd(i + 7)) * (1 - p * .6)); s.material.opacity = 1 - p * p; } };

    if (motion <= 3) {
      const from = at(hr.left + hr.width / 2, hr.top + hr.height / 2, 60), fromS = hr.width / CW / k, fromQ = quat(0, 0, 0);
      const toS = empty.w * .86 / CW, to = onBoard(empty.x, empty.y, 2.5);
      const pos = from.clone(), q = fromQ.clone(); let s = fromS;
      if (motion === 1) {
        // ひらりと回りながら飛び、手前に降りて、少し滑ってピタッと止まる
        const fly = io(seg(t, 0, 620)), slide = out(seg(t, 620, 920)), land = onBoard(empty.x, empty.y + 62, 3);
        pos.lerp(land, fly).addScaledVector(V(0, 0, 1), Math.sin(fly * Math.PI) * 190); pos.x += Math.sin(fly * Math.PI) * -70;
        if (t > 620) pos.copy(land).lerp(to, slide);
        q.slerp(flat, fly).multiply(quat(Math.sin(fly * Math.PI) * -.5, Math.sin(fly * Math.PI * 2) * .75, (1 - out(seg(t, 0, 700))) * Math.PI * 2));
        s = lerp(fromS, toS, fly);
        const stop = seg(t, 900, 1150); if (stop > 0 && stop < 1) { burst(0, 14, onBoard(empty.x, empty.y - 30, 3), stop, 34, 14, 9); q.multiply(quat(Math.sin(stop * Math.PI * 3) * .07 * (1 - stop), 0, 0)); }
      } else if (motion === 2) {
        // 高く掲げて（溜め）、打ち下ろす
        const raise = out(seg(t, 0, 430)), slam = inn(seg(t, 560, 720)), high = onBoard(empty.x * .4, empty.y - 40, 260);
        const lean = seg(t, 430, 560);
        pos.lerp(high, raise); pos.addScaledVector(up, Math.sin(lean * Math.PI * .5) * 24);
        const top = pos.clone(); if (t > 560) pos.copy(top).lerp(to, slam);
        q.slerp(quat(-.1, 0, 0), raise).multiply(quat(-.45 * io(lean) * (1 - slam), 0, .1 * raise * (1 - slam))).slerp(flat, slam);
        s = lerp(lerp(fromS, toS * 1.7, raise), toS, slam);
        const hit = seg(t, 720, 1200);
        if (hit > 0) {
          for (const [i, delay, R] of [[0, 0, 150], [1, .12, 115], [2, .26, 80]]) { const p = clamp((hit - delay) / (1 - delay)); if (p > 0 && p < 1) ring(i, onBoard(empty.x, empty.y, 3), 20 + out(p) * R, (1 - p) ** 1.4); }
          burst(0, 44, onBoard(empty.x, empty.y, 4), hit, 120, 90, 15);
          if (hit < .6) shake = V(Math.sin(t / 13) * 6 * (1 - hit / .6), Math.cos(t / 11) * 5 * (1 - hit / .6), 0);
          if (hit < .25) pos.addScaledVector(up, Math.sin(hit / .25 * Math.PI) * 9);
        }
      } else {
        // 上へ浮かび、ゆらゆらとゆっくり降りて、触れた瞬間に光の輪
        const go = io(seg(t, 0, 520)), down = io(seg(t, 520, 1150)), over = onBoard(empty.x, empty.y, 130);
        pos.lerp(over, go); if (t > 520) pos.copy(over).lerp(to, down);
        const sway = Math.sin(seg(t, 300, 1150) * Math.PI * 2) * (1 - down);
        pos.x += sway * 16;
        q.slerp(flat, go).multiply(quat(sway * .22, sway * .4, sway * .1));
        s = lerp(lerp(fromS, toS * 1.18, go), toS, down);
        const touch = seg(t, 1150, 1650);
        if (touch > 0 && touch < 1) { ring(0, onBoard(empty.x, empty.y, 3), 24 + out(touch) * 80, 1 - touch); ring(2, onBoard(empty.x, empty.y, 3 + touch * 46), 30 + touch * 14, (1 - touch) * .7); burst(20, 18, onBoard(empty.x, empty.y, 4), touch, 55, 60, 9); }
        if (t > 200 && t < 1150) burst(0, 10, pos.clone(), (t - 200) / 950, 36, 20, 7);
      }
      handCard.position.copy(pos).add(shake); handCard.quaternion.copy(q); handCard.scale.setScalar(s);
    } else {
      const sc = setW / CW, base = onBoard(set.x, set.y, 2.5), down = flat.clone().multiply(quat(0, Math.PI, 0)); // 伏せ＝裏が上
      if (motion === 4) {
        // 手前の端を軸に一気に起き上がり、立ったまま返って、表で倒れて収まる
        const stand = out(seg(t, 80, 300)), turn = io(seg(t, 280, 600)), fall = inn(seg(t, 600, 800)), bounce = seg(t, 800, 980);
        const angle = (Math.PI / 2) * stand * (1 - fall) + (bounce > 0 && bounce < 1 ? Math.sin(bounce * Math.PI) * .12 : 0);
        const h = CH * sc / 2, edge = onBoard(set.x, set.y + h, 2.5);
        const hinge = flat.clone().multiply(quat(angle, 0, 0));
        flipCard.position.copy(edge).add(V(0, h, 0).applyQuaternion(hinge));
        flipCard.quaternion.copy(hinge).multiply(quat(0, Math.PI * (1 - turn), 0));
        flipCard.scale.setScalar(sc * (1 + Math.sin(turn * Math.PI) * .12));
        const hit = seg(t, 800, 1200); if (hit > 0 && hit < 1) { burst(0, 20, onBoard(set.x, set.y, 4), hit, 60, 30, 9); ring(0, onBoard(set.x, set.y, 3), 24 + out(hit) * 55, 1 - hit); }
      } else if (motion === 5) {
        // 浮き上がってゆっくり回り、正体を見せてから降りる
        const rise = io(seg(t, 0, 380)), spin = io(seg(t, 250, 1000)), land = io(seg(t, 1000, 1300));
        const show = onBoard(set.x * .5, set.y - 34, 150);
        const front = quat(-.1, 0, 0);
        const pos = base.clone().lerp(show, rise); if (land > 0) pos.copy(show).lerp(base, land);
        const q = flat.clone().slerp(front, rise).multiply(quat(0, Math.PI * (1 - spin) - Math.PI * 2 * spin, Math.sin(spin * Math.PI) * .12));
        if (land > 0) q.slerp(flat, land);
        flipCard.position.copy(pos); flipCard.quaternion.copy(q); flipCard.scale.setScalar(lerp(sc, sc * 1.9, rise * (1 - land)));
        const glow = Math.sin(seg(t, 150, 1100) * Math.PI);
        if (glow > 0) { ring(0, onBoard(set.x, set.y, 3), 34 + Math.sin(t / 130) * 3, glow * .8); ring(1, onBoard(set.x, set.y, 3 + 60 * seg(t, 150, 1100)), 28, glow * .6); burst(0, 16, onBoard(set.x, set.y, 6), seg(t, 200, 1100), 40, 110, 8); }
      } else {
        // 裏面に光が走り、帯が上から順に返って表になる
        const lift = io(seg(t, 0, 200)) * (1 - io(seg(t, 900, 1100)));
        const pos = onBoard(set.x, set.y, 2.5 + lift * 34), s = sc * (1 + lift * .45);
        bandCard.position.copy(pos); bandCard.quaternion.copy(flat); bandCard.scale.setScalar(s);
        bandCard.bands.forEach((b, i) => {
          const p = io(seg(t, 230 + i * 62, 230 + i * 62 + 260));
          // はじめは裏（π回した状態）。返すと表。返る途中は少し浮く
          b.rotation.x = Math.PI * (1 - p); b.position.z = Math.sin(p * Math.PI) * 26;
        });
        const light = seg(t, 100, 760);
        if (light > 0 && light < 1) {
          sweep.visible = true; sweep.quaternion.copy(flat); sweep.scale.setScalar(s);
          sweep.position.copy(pos).add(V(0, (.5 - light) * CH * s, 0).applyQuaternion(flat)).addScaledVector(up, 14 * s);
          sweep.material.opacity = Math.sin(light * Math.PI);
          burst(0, 22, sweep.position.clone(), light, 46, 30, 7);
        }
        const done = seg(t, 900, 1300); if (done > 0 && done < 1) ring(2, onBoard(set.x, set.y, 3), 24 + out(done) * 60, 1 - done);
      }
    }
    renderer.render(scene, camera);
    return t;
  };

  const total = () => TILT + LEN[motion] + HOLD + TILT;
  const loop = now => { const el = now - started; draw(Math.min(el, total())); raf = el < total() ? requestAnimationFrame(loop) : 0; };
  // 押すと最初から。終わったあとは置いた形のまま止まる
  const play = () => {
    cancelAnimationFrame(raf); started = performance.now(); raf = requestAnimationFrame(loop);
    $('label').textContent = NAMES[motion];
    for (const b of document.querySelectorAll('[data-m]')) b.classList.toggle('on', Number(b.dataset.m) === motion);
  };
  for (const b of document.querySelectorAll('[data-m]')) b.onclick = () => { motion = Number(b.dataset.m); play(); };
  $('again').onclick = play;
  window.__motion = (m, t) => { cancelAnimationFrame(raf); raf = 0; motion = m; $('label').textContent = NAMES[m]; for (const b of document.querySelectorAll('[data-m]')) b.classList.toggle('on', Number(b.dataset.m) === m); draw(TILT + t); return renderer.info.render.triangles; };
  $('wait').hidden = true;
  if (Q.has('t')) window.__motion(motion, Number(Q.get('t'))); else play();
}
