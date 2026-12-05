// 盤のモンスター札の上に駒が立つ見本（試作版だけ）。卓の角度は普段の60度のまま。駒は種族の形、台座の色は属性。
// 軽くする工夫：駒1体を材質ごとに1つの形へまとめる／影は丸い絵1枚／動いている間だけ描く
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
    [['魔法使い族', '闇', 'atk'], ['戦士族', '地', 'atk'], ['ドラゴン族', '光', 'atk'], ['獣族', '風', 'def'], ['機械族', '地', 'set']],
    [['悪魔族', '闇', 'atk'], ['恐竜族', '炎', 'atk'], ['天使族', '光', 'atk'], ['戦士族', '水', 'def'], ['ドラゴン族', '炎', 'atk']],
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
  const { FIGURES, COLORS, parts } = await import('./lab-figures.js');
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
  scene.environment = environment(renderer);
  scene.add(new THREE.HemisphereLight(0xffffff, 0x40384c, .8));
  const sun = new THREE.DirectionalLight(0xfff0dc, 1.9); sun.position.set(-240, 320, 700); scene.add(sun);
  // 盤の面：この中の x＝右、y＝奥、z＝盤から浮く向き
  const table = new THREE.Group(); table.position.set(cx - W / 2, H / 2 - cy, 0); table.rotation.x = -THREE.MathUtils.degToRad(30); scene.add(table);

  // ---------- 駒の形：材質ごとに1つにまとめて、種族ごとに使い回す ---------- 
  const merge = list => {
    const pos = [], nor = [];
    for (const m of list) { m.updateMatrix(); const g = (m.geometry.index ? m.geometry.toNonIndexed() : m.geometry.clone()).applyMatrix4(m.matrix); pos.push(g.attributes.position.array); nor.push(g.attributes.normal.array); g.dispose(); }
    const join = a => { const out = new Float32Array(a.reduce((s, x) => s + x.length, 0)); let at = 0; for (const x of a) { out.set(x, at); at += x.length; } return out; };
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(join(pos), 3)); g.setAttribute('normal', new THREE.BufferAttribute(join(nor), 3)); return g;
  };
  const NAMES = ['body', 'trim', 'metal', 'skin', 'glow', 'stone'];
  const shapes = new Map(), skins = new Map();
  const shape = race => {
    if (!shapes.has(race)) {
      const fig = new THREE.Group(), base = new THREE.Group(), tags = Object.fromEntries(NAMES.map(n => [n, n]));
      (FIGURES[race] || FIGURES['戦士族'])(parts(fig, tags));
      for (const m of fig.children) m.position.y -= .24; // 台座を薄くする分だけ下げる
      parts(base, tags).lathe([[0, 0], [.6, 0], [.62, .04], [.52, .08], [0, .09]], 'stone');
      shapes.set(race, NAMES.map(n => { const list = [...fig.children, ...base.children].filter(m => m.material === n); return list.length ? [n, merge(list)] : null; }).filter(Boolean));
    }
    return shapes.get(race);
  };
  const skin = attr => {
    if (!skins.has(attr)) {
      const [body, trim, light] = COLORS[attr] || COLORS.地, std = (color, o) => new THREE.MeshStandardMaterial({ color, roughness: .26, metalness: .3, ...o });
      skins.set(attr, { body: std(body, { emissive: body, emissiveIntensity: .12 }), trim: std(trim, { metalness: .75 }), metal: std(0xdfe4ee, { metalness: 1, roughness: .2 }),
        skin: std(new THREE.Color(trim).lerp(new THREE.Color(0xfff4e6), .72), { metalness: .1 }), glow: new THREE.MeshBasicMaterial({ color: new THREE.Color(light).lerp(new THREE.Color(0xffffff), .35) }),
        // 台座＝属性の色
        stone: std(body, { metalness: .5, roughness: .2, emissive: body, emissiveIntensity: .35 }) });
    }
    return skins.get(attr);
  };
  const soft = stops => { const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d'), g = x.createRadialGradient(64, 64, 0, 64, 64, 64); for (const [at, col] of stops) g.addColorStop(at, col); x.fillStyle = g; x.fillRect(0, 0, 128, 128); return new THREE.CanvasTexture(c); };
  const shadowMap = soft([[0, 'rgba(0,0,0,.6)'], [.55, 'rgba(0,0,0,.3)'], [1, 'rgba(0,0,0,0)']]);
  const ringMap = soft([[0, 'rgba(255,255,255,0)'], [.62, 'rgba(255,255,255,0)'], [.8, 'rgba(255,255,255,.95)'], [1, 'rgba(255,255,255,0)']]);
  const flat = (map, extra) => new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map, transparent: true, depthWrite: false, ...extra }));

  let size = Number(Q.get('size') ?? 1), way = Q.get('in') || 'rise', toward = true;
  const S = win.__duel.state, pieces = [];
  for (const [key, at] of places) {
    const [p, kind, i] = key.split(':'); if (kind !== 'mz') continue;
    const uid = S.players[p].mzone[i]; if (uid == null) continue;
    const card = S.cards[uid]; if (!card.faceUp) continue; // 裏側守備は駒を出さない
    const d = CARD_POOL[card.code], mats = skin(d.attribute);
    const body = new THREE.Group(); // 形は y が上。盤では z が上
    for (const [name, geo] of shape(d.race)) body.add(new THREE.Mesh(geo, mats[name]));
    const stand = new THREE.Group(); stand.rotation.x = Math.PI / 2; stand.add(body);
    const holder = new THREE.Group(); holder.add(stand); holder.position.set(at.x, -at.y, 1);
    const shadow = flat(shadowMap); shadow.position.set(at.x + CW * .06, -at.y - CW * .06, .6);
    const ring = flat(ringMap, { blending: THREE.AdditiveBlending, color: (COLORS[d.attribute] || COLORS.地)[2] }); ring.position.set(at.x, -at.y, 1.2);
    table.add(shadow, ring, holder);
    pieces.push({ p: Number(p), i: Number(i), uid, at, body, holder, shadow, ring, d, t0: Infinity, out: null, el: root.querySelector(`#board [data-zone="${key}"] .card`) });
  }
  pieces.sort((a, b) => a.p - b.p || a.i - b.i);

  // ---------- 動き ----------
  const clamp = v => Math.max(0, Math.min(1, v)), out = v => 1 - (1 - v) ** 3, io = v => v * v * (3 - 2 * v);
  const back = v => 1 + 2.2 * (v - 1) ** 3 + 1.2 * (v - 1) ** 2;
  const IN = { rise: 800, drop: 900 }, OUTMS = { kill: 700, move: 800 };
  const bits = Array.from({ length: 26 }, () => { const m = new THREE.Mesh(new THREE.TetrahedronGeometry(1), new THREE.MeshStandardMaterial({ roughness: .3, metalness: .4, transparent: true })); m.visible = false; table.add(m); return m; });
  const rnd = i => { const v = Math.sin(i * 127.1 + 311.7) * 43758.5453; return v - Math.floor(v); };
  let burst = null;
  const draw = now => {
    let busy = false;
    const U = CW * SIZES[size][1] / 1.25; // 形の長さ1が画面の何px か
    for (const q of pieces) {
      const own = q.p === 0, face = own ? (toward ? -.45 : Math.PI - .45) : -.35;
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
    pieces.forEach((q, n) => { q.out = null; if (q.el) q.el.style.visibility = ''; q.t0 = now + 200 + n * 230; });
    kick();
  };
  const leave = kind => {
    const now = performance.now(), q = pieces.find(q => !q.out && now >= q.t0 + IN[way]); if (!q) return;
    q.out = { kind, t0: now }; if (kind === 'kill') burst = { t0: now, x: q.at.x, y: -q.at.y, color: (COLORS[q.d.attribute] || COLORS.地)[0] };
    kick();
  };
  const mark = () => {
    for (const b of $('sizes').children) b.classList.toggle('on', Number(b.dataset.s) === size);
    for (const b of document.querySelectorAll('[data-in]')) b.classList.toggle('on', b.dataset.in === way);
  };
  SIZES.forEach(([name], n) => { const b = document.createElement('button'); b.type = 'button'; b.dataset.s = n; b.textContent = '大きさ ' + name; b.onclick = () => { size = n; mark(); kick(); }; $('sizes').appendChild(b); });
  for (const b of document.querySelectorAll('[data-in]')) b.onclick = () => { way = b.dataset.in; mark(); summon(); };
  $('again').onclick = summon; $('kill').onclick = () => leave('kill'); $('move').onclick = () => leave('move');
  $('turn').onclick = () => { toward = !toward; $('turn').textContent = '自分の駒：' + (toward ? 'こちら向き' : '相手向き'); kick(); };
  window.__piece = { draw: t => { draw(t); renderer.render(scene, camera); report(); }, pieces };
  mark(); $('wait').hidden = true; summon();
}
