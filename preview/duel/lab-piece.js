// 盤のモンスター札の上に石の彫像の駒が立つ見本（試作版だけ）。卓の角度は普段の60度のまま。台座の色は属性。まず魔法使い・ドラゴン・戦士の3体。
// 自分の駒は背中を向け、相手の駒はこちらを向く。攻撃宣言・効果発動・対象の時だけ、ひとまわり大きくなって上半身が動く。
// 軽くする工夫：関節ごとに材質別の1つの形へまとめる／影は丸い絵1枚／動いている間だけ描く
const $ = id => document.getElementById(id), Q = new URLSearchParams(location.search), OUT = .62, FOV = 35;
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
    [['戦士族', '炎', 'atk'], ['ドラゴン族', '闇', 'atk'], ['魔法使い族', '光', 'atk']],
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
  const { statue, pose, bumpScale, ATTR } = await import('./lab-statue.js?v=20261205113001');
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
  board.style.transform = tiltCss(30);
  const far = Math.max(...cells.filter(e => e.dataset.pile).map(e => { const q = e.getBoundingClientRect(); return Math.abs(q.left + q.width / 2 - W / 2) + q.width * (.5 - OUT); }));
  const wide = Math.max(...cells.filter(e => e.dataset.zone && !e.dataset.zone.includes(':fz:')).map(e => { const q = e.getBoundingClientRect(); return Math.max(W / 2 - q.left, q.right - W / 2); }));
  const k = Math.min(1.35, W / 2 / far, (W / 2 - 1) / wide);
  board.style.transform = `scale(${k}) ` + tiltCss(30);

  const renderer = new THREE.WebGLRenderer({ canvas: $('fx'), alpha: true, antialias: true });
  renderer.setPixelRatio(Math.min(2, devicePixelRatio || 1)); renderer.setSize(W, H, false); renderer.setClearColor(0, 0);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(FOV, W / H, 10, P * 4); camera.position.set(0, 0, P);
  camera.zoom = k; camera.setViewOffset(W, H, -(cx - W / 2) * (1 - k), -(cy - H / 2) * (1 - k), W, H);
  scene.environment = environment(renderer); scene.environmentIntensity = .55;
  scene.add(new THREE.HemisphereLight(0xffffff, 0x2c2838, .55));
  const sun = new THREE.DirectionalLight(0xfff0dc, 2.6); sun.position.set(-520, 260, 420); scene.add(sun);
  const rim = new THREE.DirectionalLight(0xbcd4ff, 1.4); rim.position.set(420, 500, 120); scene.add(rim);
  // 盤の面：この中の x＝右、y＝奥、z＝盤から浮く向き
  const table = new THREE.Group(); table.position.set(cx - W / 2, H / 2 - cy, 0); table.rotation.x = -THREE.MathUtils.degToRad(30); scene.add(table);

  const soft = stops => { const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d'), g = x.createRadialGradient(64, 64, 0, 64, 64, 64); for (const [at, col] of stops) g.addColorStop(at, col); x.fillStyle = g; x.fillRect(0, 0, 128, 128); return new THREE.CanvasTexture(c); };
  const shadowMap = soft([[0, 'rgba(0,0,0,.6)'], [.55, 'rgba(0,0,0,.3)'], [1, 'rgba(0,0,0,0)']]);
  const dotMap = soft([[0, 'rgba(255,255,255,1)'], [.45, 'rgba(255,255,255,.7)'], [1, 'rgba(255,255,255,0)']]);
  const ringMap = soft([[0, 'rgba(255,255,255,0)'], [.62, 'rgba(255,255,255,0)'], [.8, 'rgba(255,255,255,.95)'], [1, 'rgba(255,255,255,0)']]);
  const flat = (map, extra) => new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map, transparent: true, depthWrite: false, ...extra }));

  let size = Number(Q.get('size') ?? 1), way = Q.get('in') || 'rise', who = 'all';
  const S = win.__duel.state, pieces = [];
  for (const [key, at] of places) {
    const [p, kind, i] = key.split(':'); if (kind !== 'mz') continue;
    const uid = S.players[p].mzone[i]; if (uid == null) continue;
    const card = S.cards[uid]; if (!card.faceUp) continue; // 裏側守備は駒を出さない
    const d = CARD_POOL[card.code], st = statue(d.race, d.attribute);
    const body = new THREE.Group(); body.add(st.root); // 形は y が上。盤では z が上
    const stand = new THREE.Group(); stand.rotation.x = Math.PI / 2; stand.add(body);
    const holder = new THREE.Group(); holder.add(stand); holder.position.set(at.x, -at.y, 1);
    const shadow = flat(shadowMap); shadow.position.set(at.x + CW * .06, -at.y - CW * .06, .6);
    const ring = flat(ringMap, { blending: THREE.AdditiveBlending, color: st.light }); ring.position.set(at.x, -at.y, 1.2);
    const waves = [0, 1, 2].map(() => { const w = flat(ringMap, { blending: THREE.AdditiveBlending, color: st.light }); w.visible = false; table.add(w); return w; });
    const dust = (n, color, px, add) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3)); const o = new THREE.Points(g, new THREE.PointsMaterial({ map: dotMap, color, size: px * renderer.getPixelRatio(), sizeAttenuation: false, transparent: true, depthWrite: false, blending: add ? THREE.AdditiveBlending : THREE.NormalBlending })); o.visible = false; o.frustumCulled = false; table.add(o); return o; };
    const motes = dust(28, st.light, 5, true), sand = dust(36, 0xcdb994, 2.6, false);
    table.add(shadow, ring, holder);
    pieces.push({ p: Number(p), i: Number(i), uid, at, body, holder, shadow, ring, d, st, waves, motes, sand, act: null, t0: Infinity, out: null, el: root.querySelector(`#board [data-zone="${key}"] .card`) });
  }
  pieces.sort((a, b) => a.p - b.p || a.i - b.i);

  // ---------- 動き ----------
  const clamp = v => Math.max(0, Math.min(1, v)), out = v => 1 - (1 - v) ** 3, io = v => v * v * (3 - 2 * v);
  const back = v => 1 + 2.2 * (v - 1) ** 3 + 1.2 * (v - 1) ** 2;
  const IN = { rise: 800, drop: 900 }, OUTMS = { kill: 700, move: 800 }, ACT = 2200;
  const bits = Array.from({ length: 26 }, () => { const m = new THREE.Mesh(new THREE.TetrahedronGeometry(1), new THREE.MeshStandardMaterial({ roughness: .3, metalness: .4, transparent: true })); m.visible = false; table.add(m); return m; });
  const rnd = i => { const v = Math.sin(i * 127.1 + 311.7) * 43758.5453; return v - Math.floor(v); };
  let burst = null;
  const draw = now => {
    let busy = false;
    const U = CW * SIZES[size][1] / 1.25; // 形の長さ1が画面の何px か
    bumpScale.value = U;
    for (const q of pieces) {
      // 常に対面：自分は背中、相手はこちら向き（少しだけ斜めにして形が分かるように）
      const face = q.p === 0 ? Math.PI - .32 : -.32;
      let s = 1, sy = 1, z = 1, turn = face, x = q.at.x, y = -q.at.y, light = 0, grow = 1;
      const t = (now - q.t0) / IN[way];
      let seen = now >= q.t0;
      if (seen && t < 1) {
        busy = true;
        if (way === 'rise') { sy = Math.max(.02, back(clamp(t / .85))); s = out(clamp(t / .5)); turn = face + (1 - out(t)) * 2.2; light = Math.sin(clamp(t) * Math.PI); grow = .6 + out(t) * .9; }
        else { const fall = clamp(t / .62); z = 1 + (1 - fall * fall) * CW * 2.4; turn = face + (1 - out(clamp(t / .7))) * Math.PI * 2; const hit = clamp((t - .62) / .38); sy = 1 - Math.sin(hit * Math.PI) * .22 * (1 - hit); s = out(clamp(t / .15)); light = t > .62 ? 1 - hit : 0; grow = .7 + hit * 1.1; }
      } else if (!seen && q.t0 !== Infinity) busy = true;
      if (q.out) {
        const v = clamp((now - q.out.t0) / OUTMS[q.out.kind]);
        if (v < 1) busy = true;
        if (q.out.kind === 'kill') { s *= v < .18 ? 1 + v : 0; x += v < .18 ? Math.sin(v * 160) * 2 : 0; light = Math.max(light, 1 - v); grow = 1 + v * 1.4; }
        else { const gy = places.get(`pile:${q.p}:gy`) || { x: q.at.x + 150, y: q.at.y }, m = io(v); x += (gy.x - q.at.x) * m; y += (-gy.y + q.at.y) * m; z += Math.sin(v * Math.PI) * CW * 1.6; s *= 1 - m * .85; turn += m * 5; if (v >= 1) s = 0; }
        if (q.el && v >= (q.out.kind === 'kill' ? .18 : .1)) q.el.style.visibility = 'hidden';
      }
      // 攻撃宣言・効果発動・対象：ひとまわり大きく、上半身が動く
      let a = null, at = 0;
      if (q.act) { at = (now - q.act.t0) / ACT; if (at < 1) { busy = true; if (at > 0) a = q.act.name; } else q.act = null; }
      pose(q.st, a, at);
      const swell = a ? io(clamp(at / .16)) * (1 - io(clamp((at - .84) / .16))) : 0;
      s *= 1 + swell * .42; z += swell * 2;
      q.waves.forEach((w, n) => { const v = a ? at * 2.4 - n * .38 : -1; w.visible = v > 0 && v < 1; if (w.visible) { w.position.set(x, y, 1.4 + n * .1); w.scale.setScalar(CW * (.7 + v * 1.7)); w.material.opacity = (1 - v) * .85; } });
      q.motes.visible = q.sand.visible = !!a && swell > .02;
      if (a) {
        const size0 = U * 1.2, m = q.motes.geometry.attributes.position, d = q.sand.geometry.attributes.position;
        for (let n = 0; n < m.count; n++) { const ang = rnd(n) * Math.PI * 2 + at * 2.5, r = size0 * (.55 + rnd(n + 7) * .55), v = (rnd(n + 13) + at * 1.7) % 1; m.setXYZ(n, x + Math.cos(ang) * r, y + Math.sin(ang) * r, v * size0 * 2.4); }
        for (let n = 0; n < d.count; n++) { const ang = rnd(n + 200) * Math.PI * 2, r = size0 * (.2 + rnd(n + 230) * .55), v = (rnd(n + 260) + at * 2.6) % 1; d.setXYZ(n, x + Math.cos(ang) * r, y + Math.sin(ang) * r * .6, (1 - v * v) * size0 * (1 + rnd(n + 290) * .8)); }
        m.needsUpdate = d.needsUpdate = true; q.motes.material.opacity = swell; q.sand.material.opacity = swell * .9;
      }
      q.holder.visible = seen && s > .001;
      q.holder.position.set(x, y, z); q.holder.scale.set(U * s, U * s, U * s * sy); q.body.rotation.y = turn;
      q.shadow.visible = q.holder.visible; q.shadow.scale.setScalar(U * 1.9 * s); q.shadow.position.set(x + CW * .08, y - CW * .08, .6); q.shadow.material.opacity = clamp(1 - (z - 1) / (CW * 2));
      q.ring.visible = light > .01; q.ring.scale.setScalar(CW * 1.5 * grow); q.ring.material.opacity = light;
    }
    const bt = burst ? (now - burst.t0) / 650 : 1;
    if (bt < 1) busy = true;
    bits.forEach((m, n) => {
      m.visible = !!burst && bt > .1 && bt < 1; if (!m.visible) return;
      const a = rnd(n) * Math.PI * 2, r = (.3 + rnd(n + 40)) * CW * 1.1 * out(bt);
      m.position.set(burst.x + Math.cos(a) * r, burst.y + Math.sin(a) * r, CW * (.5 + rnd(n + 80) * 1.4) * Math.sin(bt * Math.PI) + 2);
      m.rotation.set(bt * 9 * rnd(n + 1), bt * 7 * rnd(n + 2), a); m.scale.setScalar(CW * (.04 + rnd(n + 3) * .06) * (1 - bt * .6));
      m.material.color.set(burst.color); m.material.opacity = 1 - bt * bt;
    });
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
  const summon = () => {
    burst = null; const now = performance.now();
    pieces.forEach((q, n) => { q.out = q.act = null; if (q.el) q.el.style.visibility = ''; q.t0 = now + 200 + n * 230; });
    kick();
  };
  const leave = kind => {
    const now = performance.now(), q = pieces.find(q => !q.out && now >= q.t0 + IN[way]); if (!q) return;
    q.out = { kind, t0: now }; if (kind === 'kill') burst = { t0: now, x: q.at.x, y: -q.at.y, color: (ATTR[q.d.attribute] || ATTR.地)[0] };
    kick();
  };
  const mark = () => {
    for (const b of $('sizes').children) b.classList.toggle('on', Number(b.dataset.s) === size);
    for (const b of document.querySelectorAll('[data-in]')) b.classList.toggle('on', b.dataset.in === way);
    for (const b of document.querySelectorAll('[data-who]')) b.classList.toggle('on', b.dataset.who === who);
  };
  SIZES.forEach(([name], n) => { const b = document.createElement('button'); b.type = 'button'; b.dataset.s = n; b.textContent = '大きさ ' + name; b.onclick = () => { size = n; mark(); kick(); }; $('sizes').appendChild(b); });
  for (const b of document.querySelectorAll('[data-in]')) b.onclick = () => { way = b.dataset.in; mark(); summon(); };
  $('again').onclick = summon; $('kill').onclick = () => leave('kill'); $('move').onclick = () => leave('move');
  const play = name => {
    const now = performance.now();
    pieces.filter(q => !q.out && (who === 'all' || q.d.race === who)).forEach((q, n) => { q.act = { name, t0: now + n * 90 }; q.t0 = Math.min(q.t0, now - 5000); });
    kick(); if (near) near.play(name);
  };
  for (const b of document.querySelectorAll('[data-act]')) b.onclick = () => play(b.dataset.act);
  for (const b of document.querySelectorAll('[data-who]')) b.onclick = () => { who = b.dataset.who; mark(); if (near) near.show(who === 'all' ? '魔法使い族' : who); };
  // 近くで見る：同じ像を大きく。指で左右に回せる
  let near = null;
  const closer = () => {
    const cv = $('near'), r = new THREE.WebGLRenderer({ canvas: cv, antialias: true }); r.setPixelRatio(Math.min(2, devicePixelRatio || 1)); r.toneMapping = THREE.ACESFilmicToneMapping;
    const sc = new THREE.Scene(); sc.background = new THREE.Color(0x14131a); sc.environment = environment(r); sc.environmentIntensity = .55;
    sc.add(new THREE.HemisphereLight(0xffffff, 0x2c2838, .55));
    for (const [c, i, x, y, z] of [[0xfff0dc, 2.8, -4, 4, 3], [0xbcd4ff, 1.8, 4, 2, -3]]) { const l = new THREE.DirectionalLight(c, i); l.position.set(x, y, z); sc.add(l); }
    const cam = new THREE.PerspectiveCamera(30, 1, .1, 40), made = new Map();
    let cur = null, yaw = -.5, act = null, live = false, sx = null;
    const frame = () => {
      const w = cv.clientWidth, h = cv.clientHeight; r.setSize(w, h, false); cam.aspect = w / h; cam.position.set(0, 2.3, Math.max(6.2, 4.6 / cam.aspect)); cam.lookAt(0, 1.3, 0); cam.updateProjectionMatrix();
      let t = 0; if (act) { t = (performance.now() - act.t0) / ACT; if (t >= 1) act = null; }
      pose(cur, act?.name, t); cur.root.rotation.y = yaw; bumpScale.value = 1; r.render(sc, cam);
      live = !!act; if (live) requestAnimationFrame(frame);
    };
    const draw1 = () => { if (!live && !cv.hidden) frame(); };
    cv.onpointerdown = e => { sx = e.clientX; cv.setPointerCapture(e.pointerId); };
    cv.onpointermove = e => { if (sx == null) return; yaw += (e.clientX - sx) * .012; sx = e.clientX; draw1(); };
    cv.onpointerup = cv.onpointercancel = () => { sx = null; };
    return {
      show(race) { for (const o of made.values()) o.root.visible = false; if (!made.has(race)) { const st = statue(race, race === '魔法使い族' ? '闇' : race === 'ドラゴン族' ? '光' : '地'); made.set(race, st); sc.add(st.root); } cur = made.get(race); cur.root.visible = true; draw1(); },
      play(name) { act = { name, t0: performance.now() }; draw1(); },
      at(name, t, y) { yaw = y ?? yaw; act = null; pose(cur, name, t); cur.root.rotation.y = yaw; bumpScale.value = 1; r.render(sc, cam); },
      redraw: draw1,
    };
  };
  let nearView = null;
  $('look').onclick = () => {
    const cv = $('near'); cv.hidden = !cv.hidden; $('look').classList.toggle('on', !cv.hidden);
    if (!cv.hidden) { nearView ||= closer(); near = nearView; near.show(who === 'all' ? '魔法使い族' : who); } else near = null;
  };
  window.__near = () => nearView;
  window.__piece = { draw: t => { draw(t); renderer.render(scene, camera); report(); }, pieces };
  mark(); $('wait').hidden = true; summon();
}
