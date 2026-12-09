// 見本（斜め盤面版）：手札を持つ3Dの手と、待っている間のシャカパチ（試作版だけ。音はまだ無い）。
// 卓と手札は本物のまま（札を押す・使う操作はそのまま）。手は札の上に重ねた描画面に描き、操作は素通しする。
// 指が札の裏に回る所は、札と同じ形の「見えない板」で隠す。手の模型は lab-arm-hand.js（models/generic-hand、MIT）
import { THREE } from './lab-3d.js';

const $ = id => document.getElementById(id);
const V = (x, y, z) => new THREE.Vector3(x, y, z);
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const ease = k => { k = clamp(k); return k * k * (3 - 2 * k); };
const seg = (u, a, b) => clamp((u - a) / (b - a));
const bump = (u, a, b) => Math.sin(Math.PI * seg(u, a, b));
const lerp = (a, b, k) => a + (b - a) * k;

main().catch(e => { console.error(e); $('wait').hidden = false; $('wait').textContent = '開けませんでした：' + (e.message || e); });

async function main() {
  const frame = $('table');
  frame.src = 'demo3d.html';
  const win = await new Promise((ok, ng) => {
    const t0 = performance.now(), iv = setInterval(() => {
      const w = frame.contentWindow;
      if (w?.__duel?.state && w.document.getElementById('duel-host')?.shadowRoot?.querySelector('#board [data-uid]')) { clearInterval(iv); ok(w); }
      else if (performance.now() - t0 > 90000) { clearInterval(iv); ng(new Error('90秒待っても卓が開けません')); }
      else $('wait').textContent = `読み込み中…（卓 ${Math.round((performance.now() - t0) / 1000)}秒）`;
    }, 100);
  });
  const doc = win.document, root = doc.getElementById('duel-host').shadowRoot;
  const hide = doc.createElement('style'); hide.textContent = '#list,#bar,#opts,#open,#shield{display:none!important}html,body{overflow-x:hidden!important}'; doc.head.appendChild(hide);
  await new Promise(ok => setTimeout(ok, 2500));   // 手札が配り終わるまで
  $('wait').textContent = '読み込み中…（手）';
  const kit = await import('./lab-arm-hand.js?v=20261209810000');
  await kit.loadHands();

  /* ---------- 斜めの盤面：手前が広く奥が狭い（一人称で机を見下ろす角度）。盤面の部品をそのまま傾けるので、押す位置は狂わない ---------- */
  const TILT = { p: 900, deg: 26, k: 1.3 };
  const tiltStyle = doc.createElement('style'); tiltStyle.textContent = `#board{transform:perspective(${TILT.p}px) rotateX(${TILT.deg}deg) scaleY(${TILT.k});transform-origin:50% 100%}`; root.appendChild(tiltStyle);
  const FAN = { deg: 46, step: 8.5, phi: TILT.deg, p: 900, K: .55 };   // 扇は全体で最大46度（左右±23度）。札の面は斜め盤面と同じ傾き（机に沿う）   // 扇：全体で最大96度（左右±48度）、1枚あたり16度まで。札が多いほど1枚ごとの角度は狭くなる。手札は机の上に少し浮かせて持つ（同じ遠近）
  const fanAngles = n => { const sp = Math.min(FAN.deg, (n - 1) * FAN.step); return Array.from({ length: n }, (_, i) => n > 1 ? (i / (n - 1) - .5) * sp : 0); };
  const setFan = cards => { const A = fanAngles(cards.length); cards.forEach((c, i) => { const r = A[i].toFixed(2) + 'deg'; if (c.style.getPropertyValue('--rot') !== r) { c.style.setProperty('--rot', r); c.style.setProperty('--tx', '0px'); c.style.setProperty('--ty', '0px'); } }); };
  tiltStyle.textContent += `#hand0 .card.sel,#hand0 .card.picked{transform:translate(var(--tx,0px),-22px) rotate(var(--rot,0deg)) scale(1.06)!important}`;
  const RHO0 = TILT.k * Math.cos(TILT.deg * Math.PI / 180);   // 手前のふちでの、縦と横の縮み方（1より大きければ縦に伸びている）
  const boardOf = () => root.getElementById('board');
  // 画面の高さ y の所の、横幅の縮み（手前のふち＝1）。盤面の四隅の目印から、奥ほど狭いのを直線でのばして出す
  const depthF = y => {
    const b = boardOf(); if (!b) return 1;
    const [a, c, d, e] = marks(b), wF = c.x - a.x, wN = d.x - e.x, yT = (a.y + c.y) / 2, yB = (e.y + d.y) / 2;
    if (!(wN > 1) || !(yB - yT > 1)) return 1;
    return clamp((wF + (wN - wF) * (y - yT) / (yB - yT)) / wN, .4, 1.6);
  };
  const tiltOf = y => Math.acos(clamp(RHO0 * depthF(y), .45, 1));   // 机の面に寝かせる角度
  const hand0 = () => root.getElementById('hand0'), hand1 = () => root.getElementById('hand1');
  const cardsOf = box => box ? [...box.querySelectorAll(':scope > .card')] : [];

  /* ---------- 場所づくり：自分の手札は少し上げて小さめに、相手の手札は少し下げる（手が入る分） ---------- */
  const style = doc.createElement('style'); root.appendChild(style);
  const backUrl = win.fx3dBack().toDataURL('image/png');
  // 相手の手札は裏面（見本なので、上に裏の絵をかぶせる）
  const cover = () => { for (const c of cardsOf(hand1())) if (!c.querySelector(':scope > b.hhBack')) { const b = doc.createElement('b'); b.className = 'hhBack'; b.setAttribute('aria-hidden', 'true'); c.appendChild(b); } };
  const uncover = () => { for (const b of root.querySelectorAll('b.hhBack')) b.remove(); };
  const room = { s: 1, lift: 0, down: 0, gap: 70 };
  const away = doc.createElement('style'); root.appendChild(away);
  const theirPlace = () => {
    room.down = innerWidth <= 860 ? 36 : 18;
    away.textContent = `#hand1{transform:translateY(${room.down}px);position:relative;z-index:20}
      #hand1 .card>b.hhBack{position:absolute;inset:0;border-radius:inherit;background:url(${backUrl}) center/100% 100%;z-index:9;pointer-events:none}`;
    // ボタンは上の段の EP の右（横長は右下）
    const ep = [...root.querySelectorAll('header *')].find(e => !e.children.length && e.textContent.trim() === 'EP')?.getBoundingClientRect();
    const dock = root.getElementById('dock')?.getBoundingClientRect(), wide = innerWidth > 860 && dock && innerWidth - dock.right > 260;
    Object.assign($('keys').style, wide ? { left: 'auto', right: '8px', top: 'auto', bottom: '8px' } : { left: ep ? Math.round(ep.right + 6) + 'px' : '', right: '', top: '', bottom: '' });
  };
  const closed = () => !!root.querySelector('.droot.tray-closed');
  let lastBB = 0;
  const arrange = () => {
    theirPlace();
    if (closed()) return;   // しまったまま画面の向きが変わった時は、開いた時に作り直す
    style.textContent = '';
    const H = innerHeight, h0 = hand0(); if (!h0) return;
    const r = h0.getBoundingClientRect(); if (!r.height) return;
    const dock = root.getElementById('dock')?.getBoundingClientRect();
    if (innerWidth > 860 && dock && innerWidth - dock.right > 260) {
      const cs = cardsOf(h0).map(c => c.getBoundingClientRect()); if (!cs.length) return;
      const L = Math.min(...cs.map(c => c.left)), R = Math.max(...cs.map(c => c.right)), B = Math.max(...cs.map(c => c.bottom));
      const colL = dock.right + 12, colR = innerWidth - 12;
      room.s = Math.min(1.12, (colR - colL - 8) / (R - L)); room.gap = clamp(innerHeight * .12, 70, 100);
      const dx = (colL + colR) / 2 - (L + R) / 2, dy = innerHeight - room.gap - B;
      style.textContent = `#hand0{position:relative;z-index:30;transform-origin:${(L + R) / 2 - r.left}px ${B - r.top}px;transform:translate(${dx}px,${dy}px) scale(${room.s}) perspective(${FAN.p}px) rotateX(${FAN.phi}deg)}`;
      return;
    }
    const backRow = Math.max(0, ...[...root.querySelectorAll('#board [data-zone^="0:st"]')].map(e => e.getBoundingClientRect().bottom));
    room.gap = clamp(H * .092, 58, 84);                       // 札の下にのぞく手の高さ
    // 扇の支点（札の下の中央）を画面の下の縁の近くに置き、手前を大きく・奥を小さく（斜め盤面と同じ遠近）で、机の上に少し浮かせて持つ
    const c0 = cardsOf(h0)[0], cc = c0 && win.getComputedStyle(c0), og = cc ? cc.transformOrigin.split(' ').map(parseFloat) : [42, 196];
    const cw = c0 ? c0.offsetWidth : 84, RT = og[1], px0 = r.left + (c0 ? c0.offsetLeft : 0) + og[0], py0 = r.top + (c0 ? c0.offsetTop : 0) + og[1];
    const am = FAN.deg / 2 * Math.PI / 180, fw = 2 * (RT * Math.sin(am) + cw / 2 * Math.cos(am)), bb = boardOf()?.getBoundingClientRect().bottom || 0;
    lastBB = bb;
    let s = clamp(Math.min((innerWidth - 10) / fw, (H - 14 - bb - 6) / (RT * FAN.K)), .6, Math.min(1.3, 100 / cw)), pv = bb + 6 + RT * s * FAN.K;   // 扇の上の縁が盤面のゾーンに食い込まない大きさ・位置
    const ddx = innerWidth / 2 - px0, cs0 = cardsOf(h0);
    const put = () => { room.s = s; room.lift = 0; style.textContent = `.droot:not(.tray-closed) #hand0{transform:translate(${ddx}px,${pv - py0}px) scale(${s}) perspective(${FAN.p}px) rotateX(${FAN.phi}deg);transform-origin:${px0 - r.left}px ${py0 - r.top}px}
      .droot:not(.tray-closed) #trayHandle{position:fixed!important;left:auto!important;top:auto!important;right:4px!important;transform:none!important;bottom:6px!important;width:104px!important;white-space:normal!important;line-height:1.25!important;padding:3px 8px!important;height:40px!important;box-sizing:border-box!important;gap:5px!important;z-index:58!important;font-size:11px!important;background:rgba(255,255,255,.92)!important;border-radius:15px!important;box-shadow:0 1px 4px rgba(0,0,0,.3)!important}`; };
    // 実際に傾けて、一番高い札の上の縁を測り、盤面の下のふち＋6pxに合わせる（足りなければ小さくする）
    cs0.forEach(c => { c.style.transition = 'none'; }); setFan(cs0); room.s = s;
    for (let it = 0; it < 4; it++) {
      put(); const top = Math.min(...cs0.map(c => c.getBoundingClientRect().top)), d = bb + 6 - top; if (!cs0.length || Math.abs(d) < 1.5) break;
      pv += d; if (pv > H - 14) { const k = (H - 14 - bb - 6) / Math.max(1, pv - bb - 6); s = Math.max(.6, s * k); pv = Math.min(H - 14, bb + 6 + (pv - bb - 6) * k); }
    }
    cs0.forEach(c => { c.style.transition = ''; });
      };
  arrange();
  /* ---------- 札の四隅の目印（傾きや拡大も込みで、見えない板の形を知る） ---------- */
  const marks = card => {
    if (!card.__m || card.__m[0].parentNode !== card) card.__m = [[0, 0], [100, 0], [100, 100], [0, 100]].map(([x, y]) => {
      const i = doc.createElement('i'); i.setAttribute('aria-hidden', 'true');
      i.style.cssText = `position:absolute;left:${x}%;top:${y}%;width:0;height:0;pointer-events:none`; card.appendChild(i); return i;
    });
    return card.__m.map(m => m.getBoundingClientRect());
  };

  /* ---------- 描画面：自分の手（下）と相手の手（上） ---------- */
  const INFLATE = .0007, THUMB_EXTRA = .0017;   // 指の太さ（全体／親指に足す分）
  const skin = unit => {
    const m = new THREE.MeshStandardMaterial({ color: 0xd19c80, roughness: .6, metalness: 0, emissive: 0x2e140c, emissiveIntensity: .55 });
    m.onBeforeCompile = s => {
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vSk;\n#ifdef USE_SKINNING\nattribute float thick;\n#endif').replace('#include <begin_vertex>', `#include <begin_vertex>\nvSk = position * ${unit.toFixed(1)};`)
        .replace('#include <project_vertex>', `#include <project_vertex>\n#ifdef USE_SKINNING\ngl_Position.z -= clamp(thick * 3., 0., 1.) * .03;\n#endif`)
        .replace('#include <skinning_vertex>', `#include <skinning_vertex>\n#ifdef USE_SKINNING\ntransformed += normalize(objectNormal) * (${INFLATE.toFixed(5)} + ${THUMB_EXTRA.toFixed(5)} * thick);\n#endif`);
      s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
        varying vec3 vSk;
        float skH(vec3 p){ p = fract(p * .3183099 + vec3(.11, .27, .43)); p *= 17.; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
        float skN(vec3 x){ vec3 i = floor(x), f = fract(x); f = f * f * (3. - 2. * f);
          return mix(mix(mix(skH(i), skH(i + vec3(1,0,0)), f.x), mix(skH(i + vec3(0,1,0)), skH(i + vec3(1,1,0)), f.x), f.y),
                     mix(mix(skH(i + vec3(0,0,1)), skH(i + vec3(1,0,1)), f.x), mix(skH(i + vec3(0,1,1)), skH(i + vec3(1,1,1)), f.x), f.y), f.z); }`)
        .replace('#include <color_fragment>', `#include <color_fragment>
          { float a = skN(vSk * .055), b = skN(vSk * .16 + 5.), c = skN(vSk * .6 + 9.);
            diffuseColor.rgb *= .86 + .2 * a + .08 * b + .04 * c;
            diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(1.08, .86, .82), smoothstep(.55, .82, skN(vSk * .032 + 13.)) * .6); }`)
        .replace('#include <opaque_fragment>', `outgoingLight += vec3(1., .78, .66) * pow(1. - abs(dot(normal, normalize(vViewPosition))), 2.4) * .16;
          outgoingLight += vec3(.34, .08, .045) * smoothstep(.15, -.35, dot(normal, normalize(vec3(-.45, .75, .5)))) * .55;
          #include <opaque_fragment>`);
    };
    m.stencilWrite = true; m.stencilRef = 1; m.stencilFunc = THREE.AlwaysStencilFunc; m.stencilZPass = THREE.ReplaceStencilOp;
    m.customProgramCacheKey = () => `holdskin3${unit}`;
    return m;
  };
  const nailed = g => {
    g.updateMatrixWorld(true);
    const bones = {}; g.traverse(o => { if (o.isBone) bones[o.name] = o; });
    const mat = new THREE.MeshStandardMaterial({ color: 0xe9c9bc, roughness: .3, metalness: 0, emissive: 0x2a1410, emissiveIntensity: .35 });
    const thumbMat = mat.clone(); thumbMat.onBeforeCompile = sh => { sh.vertexShader = sh.vertexShader.replace('#include <project_vertex>', `#include <project_vertex>\ngl_Position.z -= .03;`); }; thumbMat.customProgramCacheKey = () => 'thumbnail1';   // 親指の爪も札より手前
    for (const [f, hw, hl] of [['thumb', .0078, .0085], ['index-finger', .0058, .0072], ['middle-finger', .0060, .0074], ['ring-finger', .0056, .0070], ['pinky-finger', .0048, .0060]]) {
      const tip = bones[f + '-tip'], dist = bones[f + '-phalanx-distal']; if (!tip || !dist) continue;
      const q = tip.getWorldQuaternion(new THREE.Quaternion()).invert();
      const fl = tip.getWorldPosition(V(0, 0, 0)).sub(dist.getWorldPosition(V(0, 0, 0))).normalize().applyQuaternion(q), dl = V(0, 0, -1).applyQuaternion(q);   // 指の向き・手の甲の向き（骨の座標）
      const X = V(0, 0, 0).crossVectors(fl, dl).normalize(), Z = V(0, 0, 0).crossVectors(X, fl).normalize();
      const nail = new THREE.Mesh(new THREE.SphereGeometry(1, 14, 8), f === 'thumb' ? thumbMat : mat);
      nail.scale.set(hw, hl, .0017); nail.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(X, fl, Z));
      nail.position.copy(fl).multiplyScalar(-.0055).addScaledVector(dl, .0072); nail.frustumCulled = false; tip.add(nail);
    }
  };
  const hold = side => {
    const g = kit.makeHand('dig', side);   // 埋葬の腕と同じ形。肌だけ泥の無いものに替える
    g.traverse(o => {
      if (!o.isMesh) return;
      o.material = skin(o.isSkinnedMesh ? 1050 : 1); o.castShadow = false;
      if (o.isSkinnedMesh) {
        const names = o.skeleton.bones.map(b => b.name), ji = o.geometry.attributes.skinIndex, jw = o.geometry.attributes.skinWeight, th = new Float32Array(ji.count);
        for (let v = 0; v < ji.count; v++) for (let k = 0; k < 4; k++) if (names[ji.array[v * 4 + k]]?.startsWith('thumb')) th[v] += jw.array[v * 4 + k];
        o.geometry.setAttribute('thick', new THREE.BufferAttribute(th, 1));
      }
    });
    nailed(g);
    return g;
  };
  const surface = z => {
    const c = doc.createElement('canvas'); c.setAttribute('aria-hidden', 'true');
    c.style.cssText = `position:fixed;left:0;width:100%;pointer-events:none;z-index:${z}`; root.appendChild(c);
    const r = new THREE.WebGLRenderer({ canvas: c, alpha: true, antialias: true, stencil: true, powerPreference: 'low-power' });
    r.setClearColor(0x000000, 0); r.setPixelRatio(Math.min(1.5, devicePixelRatio || 1));
    const scene = new THREE.Scene(), cam = new THREE.OrthographicCamera(0, 1, 0, -1, -3000, 3000);
    cam.position.z = 1000;
    scene.add(new THREE.HemisphereLight(0xfff4ec, 0x5a4038, 1.5));
    const sun = new THREE.DirectionalLight(0xffffff, 1.7); sun.position.set(-.5, .8, 1); scene.add(sun);
    const back = new THREE.DirectionalLight(0x9fb8ff, .9); back.position.set(.9, -.2, .3); scene.add(back);
    // 見えない板（札と同じ形）。指がこの後ろへ回った所は描かない
    const N = 16, geo = new THREE.BufferGeometry(), pos = new Float32Array(N * 4 * 3), idx = [];
    for (let i = 0; i < N; i++) idx.push(i * 4, i * 4 + 2, i * 4 + 1, i * 4, i * 4 + 3, i * 4 + 2);
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setIndex(idx);
    const wall = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ colorWrite: false, side: THREE.DoubleSide }));
    wall.renderOrder = -1; wall.frustumCulled = false; scene.add(wall);
    // 札の下のふちの影（後ろに回った指や手のひらに落ちる）。札 i の影は、札 i より手前の札の後ろに隠れる
    const sgeo = new THREE.BufferGeometry(), spos = new Float32Array(N * 4 * 3), sal = new Float32Array(N * 4);
    sgeo.setAttribute('position', new THREE.BufferAttribute(spos, 3)); sgeo.setAttribute('al', new THREE.BufferAttribute(sal, 1)); sgeo.setIndex(idx);
    const shade = new THREE.Mesh(sgeo, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, stencilWrite: true, stencilRef: 1, stencilFunc: THREE.EqualStencilFunc, stencilZPass: THREE.KeepStencilOp, stencilFail: THREE.KeepStencilOp,
      vertexShader: 'attribute float al; varying float a; void main(){ a = al; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
      fragmentShader: 'varying float a; void main(){ gl_FragColor = vec4(.07, .035, .03, a); }' }));
    shade.renderOrder = 5; shade.frustumCulled = false; scene.add(shade);
    const S = { c, r, scene, cam, top: 0, h: 1, on: true,
      shades(quads, len = 14, strength = .3) {
        spos.fill(0); sal.fill(0);
        quads.slice(0, N).forEach((q, i) => {
          const a = q[3], b = q[2], ex = b.x - a.x, ey = b.y - a.y, l = Math.hypot(ex, ey) || 1, nx = -ey / l * len, ny = ex / l * len;
          [[a.x, a.y, strength], [b.x, b.y, strength], [b.x + nx, b.y + ny, 0], [a.x + nx, a.y + ny, 0]].forEach(([x, y, al], k) => { spos.set([x, -y, i + .5], (i * 4 + k) * 3); sal[i * 4 + k] = al; });
        });
        sgeo.attributes.position.needsUpdate = true; sgeo.attributes.al.needsUpdate = true;
      },
      place(top, h) { S.top = top; S.h = h; c.style.top = top + 'px'; c.style.height = h + 'px'; r.setSize(innerWidth, h, false); cam.left = 0; cam.right = innerWidth; cam.top = -top; cam.bottom = -(top + h); cam.updateProjectionMatrix(); },
      walls(quads) {
        pos.fill(0);
        quads.slice(0, N).forEach((q, i) => q.forEach((p, k) => { pos[(i * 4 + k) * 3] = p.x; pos[(i * 4 + k) * 3 + 1] = -p.y; pos[(i * 4 + k) * 3 + 2] = i; }));
        geo.attributes.position.needsUpdate = true;
      },
      show(v) { if (S.on !== v) { S.on = v; c.style.display = v ? '' : 'none'; } },
      draw() { r.render(scene, cam); } };
    return S;
  };
  const me = surface(40), you = surface(50);
  const mine = { left: hold('left'), right: hold('right') }, theirs = hold('left'), theirs2 = hold('right');
  me.scene.add(mine.left, mine.right); you.scene.add(theirs, theirs2);
  // 親指が札に落とす影：やわらかい濃淡だけの板
  const dropTex = (() => { const c = doc.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'), g = x.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, 'rgba(20,8,6,.55)'); g.addColorStop(.55, 'rgba(20,8,6,.25)'); g.addColorStop(1, 'rgba(20,8,6,0)'); x.fillStyle = g; x.fillRect(0, 0, 64, 64); return new THREE.CanvasTexture(c); })();
  const drop = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: dropTex, transparent: true, depthWrite: false }));
  drop.renderOrder = 4; drop.frustumCulled = false; me.scene.add(drop);
  const drop2 = new THREE.Mesh(drop.geometry, drop.material); drop2.renderOrder = 4; drop2.frustumCulled = false; me.scene.add(drop2);
  const dropO = [0, 1].map(() => { const m = new THREE.Mesh(drop.geometry, new THREE.MeshBasicMaterial({ map: dropTex, transparent: true, depthWrite: false })); m.renderOrder = 4; m.frustumCulled = false; you.scene.add(m); return m; });   // 相手の手が机に落とす影   // 右手の指先の影
  const fit = () => { const strip = Math.max(0, ...['side0', 'side1'].map(id => { const r = root.getElementById(id)?.getBoundingClientRect(); return r && r.top < innerHeight * .3 && r.right > innerWidth * .4 && r.left < innerWidth * .6 + 40 ? r.bottom : 0; })); me.place(Math.round(innerHeight * .58), innerHeight - Math.round(innerHeight * .58)); you.place(Math.round(strip), Math.min(200, Math.round(innerHeight * .3))); };
  fit();

  /* ---------- 札の動き（本物の札は translate と rotate だけを一時的に足して、終われば必ず元に戻す） ---------- */
  const touched = new Set();
  const nudge = (card, dx, dy, deg) => {
    if (!dx && !dy && !deg) { if (touched.has(card)) { card.style.translate = ''; card.style.rotate = ''; touched.delete(card); } return; }
    const a = `${dx.toFixed(1)}px ${dy.toFixed(1)}px`, b = `${deg.toFixed(2)}deg`;
    if (card.style.translate !== a) card.style.translate = a;
    if (card.style.rotate !== b) card.style.rotate = b;
    touched.add(card);
  };
  // 札1枚ごとの小さなバラつき（毎回同じ）：[x, y, 角度]
  const jit = (i, n) => { const a = Math.sin(i * 12.9 + n * 4.1), b = Math.sin(i * 7.7 + 1.3); return [a * 1.2, b * 1.6, a * 1.0 - b * .7]; };
  const settle = () => { for (const c of [...touched]) nudge(c, 0, 0, 0); };

  /* ---------- シャカパチ（調査メモ docs/3d-shakapachi-research.md の S1〜S5）。u＝0〜1 ----------
     S1 親指スライド / S2 1枚ずつ回収 / S3 前後に割って入れ替え / S4 パチ（溜め0.1→抜く0.04→余韻0.08秒）/ S5 束をそろえてトントン
     1セット＝準備0.3秒 → S1かS2かS3を3〜10回続ける（量±20%・周期±15%）→ S4 → 止まり → S5。鳴る瞬間は run.marks に時刻で持つ（音はまだ無い）
     親指が一番外側（左端）の札にあるので、押し出す向きは左（メモの鏡） */
  const geom = { W: 70, H: 100, sp: 30, ang: [], dy: [], s: 1, left: 60, right: 300, room: 393 };
  const eo3 = k => 1 - Math.pow(1 - clamp(k), 3);   // 速く始まってゆっくり止まる
  const jr = a => 1 + (Math.random() * 2 - 1) * a;
  const build = name => {
    const segs = [], marks = []; let t = 300;
    const add = (k, d, o = {}) => {
      const g = { k, t0: t, d, a: jr(.2), ...o }; segs.push(g); t += d;
      const m = (dt, n) => marks.push({ t: g.t0 + dt, n });
      if (k === 'S1') { m(80, 'sha'); m(300, 'ka'); } else if (k === 'S2') { m(10, 'sha'); m(280, 'ka'); }
      else if (k === 'S3') { m(40, 'sha'); m(350, 'pa'); m(550, 'chi'); } else if (k === 'S4') { m(120, 'pa'); m(170, 'chi'); }
      else if (k === 'S5') { m(50, 'ton'); m(150, 'ton'); m(250, 'ton'); m(700, 'kata'); }
      return g;
    };
    const cyc = (k, n, per, o = {}) => { for (let j = 0; j < n; j++) add(k, per * jr(.15), { j, ...o }); };
    let stair = false, p4 = null, rf = 1e9, rt = 0;
    if (name === 'slide') { stair = true; cyc('S1', 3 + (Math.random() * 6 | 0), 550, { side: 'L' }); t += 80; p4 = add('S4', 220); rf = Math.max(100, p4.t0 - 800); t += 500; rt = t; if (Math.random() < .6) { add('S5', 800); rt = t; } }
    else if (name === 'collect') { cyc('S2', 5 + (Math.random() * 4 | 0), 450); t += 200; rt = t; if (Math.random() < .4) { add('S5', 800); rt = t; } }
    else if (name === 'swap') { cyc('S3', 4 + (Math.random() * 4 | 0), 680); t += 200; rt = t; }
    else if (name === 'pachi') { stair = true; cyc('S1', 2, 550, { side: 'L' }); t += 80; p4 = add('S4', 220); rf = Math.max(100, p4.t0 - 800); t += 500; rt = t; }
    else { add('S5', 800); rt = t; }
    t += 300;
    return { segs, marks, ms: t, stair, p4, rf, rt };
  };
  const frameOf = (run, tms, n) => {
    if (run._t === tms && run._n === n) return run._f;
    const { W, H, sp, ang, dy, s } = geom, mc = (n - 1) / 2;
    const cards = Array.from({ length: n }, () => [0, 0, 0]), th = { x: 0, y: 0, bend: 0, finger: 0 }, R = { in: 0, grip: 0, dx: 0, dy: 0, fx: 0, fy: 0, tap: 0 };
    // 階段状：シャカパチ中は扇を少し広げ（約+7度）、パチで一気にそろう
    let env = 0;
    if (run.stair) {
      env = ease(seg(tms, 0, 300));
      if (run.p4) { const tp = run.p4.t0; env *= tms < tp + 100 ? 1 : tms < tp + 140 ? lerp(1, .2, (tms - tp - 100) / 40) : .2 * (1 - ease(seg(tms, tp + 140, tp + 700))); }
      else env *= 1 - ease(seg(tms, run.ms - 500, run.ms - 100));
    }
    cards.forEach((c, i) => { c[0] += (i - mc) * .05 * W * env; c[2] += (i - mc) * 1.4 * env; });
    const sg = run.segs.find(g => tms >= g.t0 && tms < g.t0 + g.d);
    let thx = 0, rside = false;
    if (sg) {
      const p = (tms - sg.t0) / sg.d, a = sg.a;
      if (sg.k === 'S1') {   // 親指が一番外側の札を押し出す：速く始まりゆっくり止まる → 0.02Wはね返り → ゆっくり戻す
        const v = (eo3(seg(p, .15, .55)) - .06 * bump(p, .55, .7)) * (1 - ease(seg(p, .7, 1)));
        if (sg.side === 'R') {   // 右手の親指で、右端の札から右へ押し出す（右手は指先をそのまま札の角に付けて動く）
          const e = n - 1; cards[e][0] += .17 * W * a * v; cards[e][2] += 1.8 * a * v;   // 右側は画面の端が近いので、押し出しは小さめ
          if (n > 1) { cards[e - 1][0] += .06 * W * a * v; cards[e - 1][2] += .6 * a * v; }
          for (let i = 0; i < e - 1; i++) cards[i][0] += .015 * W * a * v;
          rside = true; R.tap = bump(p, 0, .18) * .6;
        } else {
          cards[0][0] -= .36 * W * a * v; cards[0][2] -= 3.2 * a * v;
          if (n > 1) { cards[1][0] -= .12 * W * a * v; cards[1][2] -= a * v; }
          for (let i = 2; i < n; i++) cards[i][0] -= .03 * W * a * v;
          thx = .1 * W * s * bump(p, 0, .18); th.bend += .1 * v;
        }
      } else if (sg.k === 'S2') {   // 1枚ずつ押し出して挟み、戻す
        const ci = sg.j % n, v = eo3(seg(p, 0, .33)) * (1 - .08 * bump(p, .33, .67)) * (1 - ease(seg(p, .67, 1)));
        cards[ci][0] -= .3 * W * a * v; cards[ci][1] -= .05 * H * v; cards[ci][2] -= 2.5 * v;
        if (ci + 1 < n) cards[ci + 1][0] -= .06 * W * a * v;
      } else if (sg.k === 'S3') {   // 束を前後に割る → 入れ替える → 戻す
        const m = Math.max(1, n >> 1), k1 = ease(seg(p, 0, .23)), k2 = ease(seg(p, .23, .62)), k3 = ease(seg(p, .62, 1)), dyb = bump(p, .15, .85) * .06 * H;
        const bx = lerp(lerp(0, .35, k1), -.15, k2) * (1 - k3), fx = lerp(0, .2, k2) * (1 - k3), br = lerp(6 * k1, -3, k2) * (1 - k3), fr = 3 * k2 * (1 - k3);
        cards.forEach((c, i) => { if (i < m) { c[0] += bx * W * a; c[1] += dyb; c[2] += br; } else { c[0] += fx * W * a; c[1] -= dyb; c[2] += fr; } });
      } else if (sg.k === 'S4') {   // パチ：溜め → 一瞬で抜く → 余韻のはずみ
        const ch = ease(seg(p, 0, .45)) * (1 - eo3(seg(p, .45, .64)));
        cards.forEach(c => { c[1] -= .03 * H * ch; });
        if (p > .64) { const bn = Math.exp(-(p - .64) * 10) * Math.sin((p - .64) * Math.PI * 6); cards.forEach((c, i) => { c[0] += (i - mc) * .02 * W * bn; c[1] += .02 * H * bn; }); }
      } else if (sg.k === 'S5') {   // 束をそろえて、軽くトントン、少し持ち上げて戻す
        const g = ease(seg(p, 0, .25)) * (1 - ease(seg(p, .7, 1))), my = dy.reduce((q, v) => q + v, 0) / (n || 1);
        let tap = 0; for (let q = 0; q < 3; q++) tap += bump(p, .05 + .12 * q, .15 + .12 * q);
        const lift = ease(seg(p, .3, .6)) * (1 - ease(seg(p, .6, .75)));
        cards.forEach((c, i) => { c[0] -= (i - mc) * sp * .92 * g; c[1] += -(dy[i] - my) * g - (.07 * W * tap + .1 * W * lift) * g; c[2] += -(ang[i] || 0) * g + 1.5 * bump(p, .6, .95) * g; });
      }
    }
    cards[0][0] = Math.max(cards[0][0], -Math.max(0, geom.left - 10) / s);
    if (n > 1) cards[n - 1][0] = Math.min(cards[n - 1][0], Math.max(0, Math.min(14, geom.room - geom.right - 10)) / s);
    if (rside) { R.fx = cards[n - 1][0] * s; R.fy = cards[n - 1][1] * s; }   // 右手の指先は、押し出した札の角に付いて動く   // 一番外側の札は画面の左の外へ出さない
    // 持つ手の親指は一番外側の札にくっついて動く
    th.x = cards[0][0] * s + thx; th.y = -cards[0][1] * s;
    // もう片方の右手：最初から束の近くに添える（出入りは前後0.35秒だけ、添えている間は±0.03W）
    R.in = ease(seg(tms, run.rf, run.rf + 350)) * (1 - ease(seg(tms, run.rt - 350, run.rt)));
    R.grip = ease(seg(tms, run.rf + 250, run.rf + 450)) * (1 - ease(seg(tms, run.rt - 450, run.rt - 250)));
    R.dx = Math.sin(tms * .011) * .03 * W * s * R.grip;
    if (run.p4) {   // パチ：右人差し指が下の方を押さえ、一気に下へ抜く
      const g4 = run.p4, p = (tms - g4.t0) / g4.d, end = g4.t0 + g4.d;
      R.dy = p < 0 ? 0 : p < .45 ? -5 * ease(p / .45) : p < .64 ? lerp(-5, .6 * W * s, eo3((p - .45) / .19)) : p < 1 ? .6 * W * s + .3 * W * s * seg(p, .64, 1) : .9 * W * s * (1 - ease(seg(tms, end, end + 450)));
    }
    run._t = tms; run._n = n; run._f = { cards, th, R };
    return run._f;
  };
  // 待っている間の小さな動き（調査メモ③）：持ち直し・確認のぞき・もう片方の手を上の角に添える
  const MOVES = {
    regrip: { ms: 1000, card: (u, i, n) => { const k = bump(u, 0, 1); return [-k * 8, k * 15, -k * 2.4]; },
      thumb: u => { const k = bump(u, 0, 1); return { x: -8 * k, y: -15 * k, bend: Math.sin(u * Math.PI * 3) * .1 * k }; } },
    peek: { ms: 1600, card: (u, i, n) => { const k = ease(seg(u, .05, .4)) * (1 - ease(seg(u, .62, .95))), c = i - (n - 1) / 2; return [c * k * 5.5, -k * 7, c * k * 2.4]; },
      thumb: (u, n) => { const k = ease(seg(u, .05, .4)) * (1 - ease(seg(u, .62, .95))); return { x: -(n - 1) / 2 * 5.5 * k, y: 7 * k, bend: .2 * k }; } },
    corner: { ms: 3400, card: (u, i, n) => i === n - 1 ? [0, 0, bump(u, .2, .8) * .8] : [0, 0, 0],
      right: u => ({ in: 0, grip: .5, tap: bump(u, .2, .8) * Math.abs(Math.sin(u * Math.PI * 5)) }),
      thumb: () => ({ x: 0, y: 0, bend: 0 }) },
  };
  for (const nm of ['slide', 'collect', 'swap', 'pachi', 'knock']) MOVES[nm] = { set: true,
    card: (u, i, n) => frameOf(move.run, u * move.ms, n).cards[i], thumb: (u, n) => frameOf(move.run, u * move.ms, n).th, right: (u, n) => frameOf(move.run, u * move.ms, n || cardsOf(hand0()).length).R };
  // 相手の手は、束をそっとトントンするだけ
  const OPP_MOVE = { ms: 900, card: (u, i, n) => [0, -bump(u, .1, .9) * Math.abs(Math.sin(u * Math.PI * 3)) * 6, 0], thumb: u => ({ bend: .1 * bump(u, 0, 1) }) };
  const IDLE = ['regrip', 'peek', 'corner'], SHAKA = ['slide', 'collect', 'swap'], NAMES = [...IDLE, 'slide', 'collect', 'swap', 'pachi', 'knock'];
  let move = null, nextAt = performance.now() + 5000, last = '', quiet = 0, forced = 0, lastTouch = performance.now(), nextShaka = lastTouch + 30000, seq = 0;
  const start = (name, now) => { const n = cardsOf(hand0()).length; if (!n) return; const run = MOVES[name].set ? build(name) : null; move = { name, at: now, run, ms: run ? run.ms : MOVES[name].ms, pt: -1 }; last = name; };
  const stop = now => { move = null; settle(); nextAt = now + (forced ? 2200 + Math.random() * 3300 : seq > 0 ? 350 : 10000 + Math.random() * 10000); };   // 見せ用は短い間隔、ふだんは10〜20秒に1回
  // 札や卓に触れたら、すぐ元の並びに戻して、しばらく動かさない
  doc.addEventListener('pointerdown', () => { const now = performance.now(); lastTouch = now; seq = 0; if (move) stop(now); quiet = now + 4500; wake(); }, true);
  const picked = () => cardsOf(hand0()).some(c => /\b(sel|selected|picked|lift|open|on)\b/.test(c.className));

  /* ---------- 相手の手の動き（小さく、間を長めに） ---------- */
  let their = null, theirAt = performance.now() + 7000;
  const theirTouched = new Set();
  const K = window.__oppk = Object.assign({ s: .56, ox: .06, dy: -.12, rz: 2.8, rx: .1, fx: -1.3, fy: 1.6, fa: 2.2, span: 130 }, window.__oppk);   // 相手の手と扇の調整値（確かめ用に外から変えられる）
  let baseOf = new WeakMap();   // 元の扇の並び（1回だけ測る）
  const avg = xs => xs.reduce((p, q) => p + q, 0) / (xs.length || 1);
  const theirCards = (now) => {
    const cards = cardsOf(hand1());
    if (!their && now >= theirAt && cards.length) their = { at: now };
    let u = 0, M = null;
    if (their) { M = OPP_MOVE; u = (now - their.at) / M.ms; if (u >= 1) { their = null; theirAt = now + 9000 + Math.random() * 7000; M = null; } }
    // 相手の扇：向こう側が要（上）で、手前（下）へ開く＝自分側とは逆向き。間隔は広げて、広がりすぎないよう上限を付ける
    const b = cards.map(c => { let p = baseOf.get(c); if (!p) { const m = new DOMMatrix(win.getComputedStyle(c).transform); baseOf.set(c, p = { a: Math.atan2(m.b, m.a) * 180 / Math.PI, x: m.e, y: m.f }); } return p; });
    const mx = avg(b.map(p => p.x)), my = avg(b.map(p => p.y)), sp0 = Math.max(1, Math.max(...b.map(p => p.x)) - Math.min(...b.map(p => p.x))), fxx = Math.max(K.fx, 1 - K.span / sp0);
    cards.forEach((c, i) => {
      let x = -(b[i].x - mx) * fxx, y = -(b[i].y - my) * K.fy, a = -b[i].a * K.fa;
      if (M) { const [cx, cy, ca] = M.card(u, i, cards.length); x += cx * .3; y += cy * .3; a -= ca * .8; }
      const ts = `${x.toFixed(1)}px ${y.toFixed(1)}px`, rs = `${a.toFixed(2)}deg`;
      if (c.style.translate !== ts) c.style.translate = ts; if (c.style.rotate !== rs) c.style.rotate = rs; theirTouched.add(c);
    });
    return M ? M.thumb(u, cards.length).bend : 0;
  };

  /* ---------- 手の置き方 ---------- */
  const POSE = (g, curl, thumbIn, spread = .1) => g.pose({ curl, thumbIn, spread });
  // 指先の位置（手の中の座標）を決まった形で一度だけ測る
  const tipOf = (g, name, curl, thumbIn) => { POSE(g, curl, thumbIn, .12); return g.point(name).clone(); };
  const HOLD = [[.4, .6, .9, 1, 1.1], .5], PINCH = [[.3, .22, .85, 1.05, 1.2], .5], FLICK = [[.4, .12, .95, 1.1, 1.2], .5], OPP = [[.3, .1, .14, .2, .28], .5];
  const TIP = { hold: tipOf(mine.left, 'thumb', ...HOLD), pinch: tipOf(mine.right, 'index', ...PINCH), flick: tipOf(mine.right, 'index', ...FLICK), opp: tipOf(theirs, 'index', ...OPP) };
  TIP.opp2 = tipOf(theirs2, 'index', ...OPP);
  const REST = [[.12, .1, .16, .2, .26], .1];   // 机の上に置いた右手：指は軽く丸める
  TIP.rest = tipOf(mine.right, 'index', ...REST);
  TIP.holdR = tipOf(mine.right, 'thumb', ...HOLD);   // 右手も、親指を札の表側に当てて持つ
  const aim = (g, scale, tip, x, y, z, rx, ry, rz) => {
    g.scale.setScalar(scale); g.rotation.set(rx, ry, rz, 'ZXY');
    g.position.set(x, -y, z).sub(tip.clone().multiplyScalar(scale).applyQuaternion(g.quaternion));
  };
  const GRIPS = {   // 握り方の3案：違いは握る位置（e＝札の下から何割か／out＝外へ何mmずらすか）・手の向き・扇の開きだけ
    A: { name: '下端を握る', deg: 40, e: .08, out: 34, rz: .1 },
    B: { name: '中ほどを握る', deg: 40, e: .5, out: 26, rz: .6 },
    C: { name: '左右端を外から握る', deg: 56, e: .3, out: 34, rz: .1 } };
  const GRIP = .3;   // 札の高さの何割の所を持つか（下から）
  let shown = true, rest = null;
  // x の所で一番上にある札の、下のふちの高さ
  const edgeY = (q, x) => {
    for (let i = q.length - 1; i >= 0; i--) { const a = q[i][3], b = q[i][2]; if (x >= a.x && x <= b.x) return lerp(a.y, b.y, (x - a.x) / Math.max(1, b.x - a.x)); }
    return Math.max(...q.map(k => Math.min(k[2].y, k[3].y)));
  };
  // 札の上に別の画面がかぶっている時（説明シート・ログ・メニューなど）は、手を描かない
  const cacheOf = new Map();   // 重い判定は 0.2 秒に1回だけ
  const cached = (key, fn) => { const now = performance.now(), c = cacheOf.get(key); if (c && now - c.t < 200) return c.v; const v = fn(); cacheOf.set(key, { t: now, v }); return v; };
  const sheetOpen = () => cached('sheet', () => !!root.querySelector('#detailSheet.open, #logSheet.open, #menu:not([hidden]), .overlay:not([hidden])'));
  const exposed = (box, cards) => !cards.length || !box ? false : cached('exp' + box.id, () => exposedNow(box, cards));
  const exposedNow = (box, cards) => {
    // 端と真ん中の札の中ほどで調べ、半分以上が手札の枠の中なら「見えている」（札を動かしても外れにくい）
    const pick = [...new Set([0, cards.length >> 1, cards.length - 1])]; let inside = 0;
    for (const i of pick) { const r = cards[i].getBoundingClientRect(), y = Math.min(r.top + r.height * .5, innerHeight - 3); if (y < 0) { inside++; continue; } const e = root.elementFromPoint(r.left + r.width / 2, y); if (!e || box.contains(e) || e.id === 'table') inside += e && e.id === 'table' ? .5 : 1; }
    return inside * 2 > pick.length;
  };
  /* 手の置き方の調整値（mm と角度。確かめ用に外から変えられる） */
  const PZ = window.__pz ||= { h: { rx: -.28, ry: .1, rz: .2, z: 3, k: .8, out: 12, e: .08 }, r: { pm: .5, ox: -60, oy: -112, bx: -30, by: -128, rx: .12, ry: Math.PI, rz: .1, z: -50 }, o: { pm: 1, ox: 12, oy: -4, rx: 0, ry: Math.PI, rz: .3, z: -30 } };
  const layout = (now) => {
    cover();
    { const bn = boardOf()?.getBoundingClientRect().bottom || 0; if (!closed() && Math.abs(bn - lastBB) > 2) { arrange(); fit(); } }   // 盤面の大きさが変わったら、扇を置き直す
    const cards = cardsOf(hand0()), t = now / 1000;
    const rect = hand0()?.getBoundingClientRect();
    const over = sheetOpen(), visible = shown && !closed() && !over && cards.length > 0 && rect && rect.height > 0 && rect.top < innerHeight - 30 && exposed(hand0(), cards);
    me.show(!!visible);
    // 札を動かす
    let u = 0, M = null;
    if (move) { M = MOVES[move.name]; u = (now - move.at) / move.ms; if (u >= 1) { stop(now); M = null; } }
    if (M && move.run) { const tm = u * move.ms; for (const mk of move.run.marks) if (mk.t > move.pt && mk.t <= tm) window.dispatchEvent(new CustomEvent("hh-sound", { detail: { name: mk.n, move: move.name, t: Math.round(mk.t) } })); move.pt = tm; }   // 鳴る瞬間（音はまだ無い）
    if (rest && rest.length === cards.length && cards.length) {   // 札の大きさ・間隔・元の角度（動きの量の元）
      const k0 = rest[0], g = geom, nn = cards.length; g.s = room.s || 1;
      g.W = Math.hypot(k0[1].x - k0[0].x, k0[1].y - k0[0].y) / g.s; g.H = Math.hypot(k0[3].x - k0[0].x, k0[3].y - k0[0].y) / g.s;
      g.sp = nn > 1 ? (rest[nn - 1][0].x - rest[0][0].x) / (nn - 1) / g.s : 0; g.ang = rest.map(k => Math.atan2(k[1].y - k[0].y, k[1].x - k[0].x) * 180 / Math.PI); g.dy = rest.map(k => k[0].y / g.s); g.left = Math.min(...rest[0].map(p => p.x)); g.right = Math.max(...rest[nn - 1].map(p => p.x)); g.room = innerWidth;
    }
    setFan(cards);
    const calm = !picked(), nC = cards.length;
    cards.forEach((c, i) => { const j = calm ? jit(i, nC) : [0, 0, 0], m = M ? M.card(u, i, nC) : [0, 0, 0]; nudge(c, j[0] + m[0], j[1] + m[1], j[2] + m[2]); });
    if (visible) {
      const q = cards.map(marks);
      me.walls(q);
      // 札の下のふちのまん中
      const base = q.map(k => ({ x: (k[2].x + k[3].x) / 2, y: (k[2].y + k[3].y) / 2 }));
      const n = base.length, mid = (base[0].x + base[n - 1].x) / 2;
      if (!move && !picked() || !rest || rest.length !== n) rest = q;        // 持つ手は、並んでいる時の札の形に合わせる
      const cardH = Math.hypot(rest[0][3].x - rest[0][0].x, rest[0][3].y - rest[0][0].y);
      const S = Math.hypot(rest[0][1].x - rest[0][0].x, rest[0][1].y - rest[0][0].y) / 59 * PZ.h.k;   // 札の実寸(横59mm)に合わせた 1mm あたりのpx。手の甲の幅が札の幅の約1.4倍になるよう k で整える
      const th = M?.thumb ? M.thumb(u, n) : { x: 0, y: 0, bend: 0 };
      const breathe = Math.sin(t * 1.5), sway = Math.sin(t * .9);
      // 持つ手（左手）：4本の指は札の後ろ。親指の先だけが札の下のふちに掛かる（名前や文は隠さない）
      const lq = rest[0], bw = Math.max(1, lq[2].x - lq[3].x);
      const ux = (lq[2].x - lq[3].x) / bw, uy = (lq[2].y - lq[3].y) / bw, edge = n > 1 ? PZ.h.e : 0;
      // 一番外側の札の左のふち（下から約1/3）に親指の腹をそっと当てる。説明文の枠より外なので文字は隠れない
      const tx = n > 1 ? lerp(lq[3].x, lq[0].x, edge) + ux * 3 * S - PZ.h.out * S : mid - 20 * S;
      const ty = n > 1 ? lerp(lq[3].y, lq[0].y, edge) + uy * 3 * S : lerp(lq[3].y, lq[2].y, clamp((mid - 20 * S - lq[3].x) / bw)) - cardH * .045;
      aim(mine.left, S, TIP.hold, tx + th.x + sway * .8, ty + breathe * .8 - th.y, 16 * S, PZ.h.rx, PZ.h.ry, -PZ.h.rz * .5 + Math.sin(t * .55) * .03 + sway * .008);   // 手首は外へ、前腕は斜め下へ
      const f = th.finger || 0, B = window.__hc || HOLD[0];   // 人差し指が一番高く、小指が一番低い
      POSE(mine.left, [clamp(B[0] + th.bend + breathe * .015), B[1] + f + Math.sin(t * .9) * .02, B[2] + f * .8 + Math.sin(t * 1.1 + 1) * .02, B[3] + f * .4 + Math.sin(t * .8 + 2) * .02, B[4] + f * .2 + Math.sin(t * 1.3 + 3) * .025], clamp(HOLD[1] + th.bend * .5), .12);
      // 右手：右端の札を左手と同じように下から持つ（親指は札の表側、ほかの指は札の裏側）。両手で扇を支えて開く
      const rq = rest[n - 1], rbw = Math.max(1, rq[2].x - rq[3].x), rux = (rq[2].x - rq[3].x) / rbw, ruy = (rq[2].y - rq[3].y) / rbw;
      const fc = M?.card ? M.card(u, n - 1, n) : [0, 0, 0], fsc = M && move.run ? geom.s : 1, Rt = M?.right ? M.right(u, n) : { tap: 0 };   // 右端の札の動きについていく
      const rtx = n > 1 ? lerp(rq[2].x, rq[1].x, edge) - rux * 3 * S + PZ.h.out * S : mid + 20 * S, rty = n > 1 ? lerp(rq[2].y, rq[1].y, edge) - ruy * 3 * S : lerp(rq[3].y, rq[2].y, clamp((mid + 20 * S - rq[3].x) / rbw)) - cardH * .045;
      const HK = PZ.h, rbr = Math.sin(t * 1.4 + 1), rsw = Math.sin(t * .8 + 1.7);
      mine.right.visible = true;
      const rpx = rtx + fc[0] * fsc + rsw * .8, rpy = rty + rbr * .8 - fc[1] * fsc * 0 + fc[1] * fsc + (Rt.tap || 0) * 3;
      aim(mine.right, S, TIP.holdR, rpx, rpy, HK.z * S + (n - 1) * .5, HK.rx, -HK.ry, HK.rz * .5 + Math.sin(t * .55 + 1) * .03 + rsw * .008);
      POSE(mine.right, [clamp(B[0] + (th.bend || 0) * .5 + rbr * .015), B[1] + Math.sin(t * .9 + 1) * .02, B[2] + Math.sin(t * 1.1 + 2) * .02, B[3] + Math.sin(t * .8 + 3) * .02, B[4] + Math.sin(t * 1.3 + 4) * .025], HOLD[1], .12);
      drop2.position.set(rpx - 5 * S, -(rpy + 8 * S), 10); drop2.scale.set(46 * S, 58 * S, 1); drop2.rotation.z = .35;
      drop.position.set(tx + th.x + 5 * S, -(ty - th.y + 8 * S), 10); drop.scale.set(46 * S, 58 * S, 1); drop.rotation.z = -.35;
      me.shades(q, 26, .5); me.draw();
    }
    // 相手：同じ持ち方を向こう側から（腕は上の表示の下から。4本の指が札の裏の手前に来て、親指は向こう側）
    const bend = theirCards(now);
    const oc = cardsOf(hand1()), oq = oc.map(marks);
    you.show(shown && !sheetOpen() && oc.length > 0 && exposed(hand1(), oc));
    if (you.on) {
      you.walls(oq);
      const mids = oq.map(k => ({ x: (k[0].x + k[1].x + k[2].x + k[3].x) / 4, y: (k[0].y + k[1].y + k[2].y + k[3].y) / 4, h: Math.hypot(k[3].x - k[0].x, k[3].y - k[0].y) }));
      const h = mids[0].h || 52, la = mids[0], ra = mids[mids.length - 1], one = mids.length < 2;
      // 相手の手は机の上（高さ0）。腕は上の縁から入って、指先は自分側（下）へ向く。札より低い所にあるので、札の後ろに回った指は札に隠れる。大きさは札の実寸(縦86mm)から決める
      const pm = h / 86 * PZ.o.pm, oTilt = tiltOf(ra.y), sway = Math.sin(t * .8 + 2), P = PZ.o, ow = innerWidth - 8;
      const tx1 = Math.min(ra.x + P.ox * pm + sway * .6, ow - 40 * pm), tx2 = Math.max(la.x - P.ox * pm - sway * .6, 8 + 40 * pm);
      aim(theirs, pm, TIP.opp, tx1, ra.y + P.oy * pm + Math.sin(t * 1.3 + 1) * .6, P.z * pm, P.rx + oTilt, P.ry, Math.PI - P.rz);
      POSE(theirs, [clamp(OPP[0][0] + bend), ...OPP[0].slice(1)], OPP[1], .14);
      aim(theirs2, pm, TIP.opp2, tx2, la.y + P.oy * pm + Math.sin(t * 1.3 + 2.4) * .6, P.z * pm, P.rx + oTilt, P.ry, Math.PI + P.rz);
      POSE(theirs2, [clamp(OPP[0][0] + bend), ...OPP[0].slice(1)], OPP[1], .14);
      [[dropO[0], tx1, -1], [dropO[1], tx2, 1]].forEach(([d, x, sg]) => { d.position.set(x + sg * -16 * pm + 3, -(ra.y - 70 * pm + 4), P.z * pm - 20); d.scale.set(90 * pm, 190 * pm, 1); d.rotation.z = sg * P.rz; });
      you.draw();
    }
  };

  /* ---------- 描くのは必要な時だけ：動いている間は約40回/秒、待っている間は約12回/秒、画面が隠れたら止める ---------- */
  const perf = window.__perf = { draws: 0, cost: [], since: performance.now() };
  let raf = 0, drawn = 0, fps = 12;
  const tick = now => {
    raf = 0;
    if (document.hidden || !shown) return;
    if (!move && now >= nextAt && now >= quiet && !picked() && !closed()) {
      const pick = list => { let n = list[Math.floor(Math.random() * list.length)]; if (n === last) n = list[(list.indexOf(n) + 1) % list.length]; return n; };
      let name;
      if (forced) name = NAMES[(forced++ - 1) % NAMES.length];
      else if (now - lastTouch >= 30000 && now >= nextShaka) { name = pick(SHAKA); nextShaka = now + 30000 + Math.random() * 30000; }   // 30秒以上放っておいた時だけ
      else name = pick(IDLE);
      start(name, now);
    }
    if (move && picked()) stop(now);
    fps = move || their ? 40 : 12;
    if (now - drawn >= 1000 / fps - 4) {
      drawn = now;
      const t0 = performance.now(); layout(now); const c = performance.now() - t0;
      perf.draws++; perf.cost.push(c); if (perf.cost.length > 600) perf.cost.shift();
    }
    raf = requestAnimationFrame(tick);
  };
  const wake = () => { if (!raf && !document.hidden && shown) raf = requestAnimationFrame(tick); };
  document.addEventListener('visibilitychange', () => { if (document.hidden) { cancelAnimationFrame(raf); raf = 0; settle(); move = null; } else { nextAt = performance.now() + 3000; wake(); } });

  const renew = () => { baseOf = new WeakMap(); settle(); move = null; arrange(); fit(); drawn = 0; wake(); };
  // しまう・出すの切り替えに合わせる
  let wasClosed = closed();
  new win.MutationObserver(() => { const c = closed(); if (c === wasClosed) return; wasClosed = c; settle(); move = null; nextAt = performance.now() + 4000; if (!c) setTimeout(renew, 450); drawn = 0; wake(); }).observe(root.querySelector('.droot'), { attributes: true, attributeFilter: ['class'] });
  addEventListener('resize', () => setTimeout(renew, 250));
  $('next').onclick = () => { const now = performance.now(); if (move) stop(now); forced = forced || 1; quiet = 0; nextAt = now; wake(); };
  $('hands').onclick = () => {
    shown = !shown; $('hands').textContent = shown ? '手：あり' : '手：なし';
    if (!shown) { cancelAnimationFrame(raf); raf = 0; settle(); move = null; me.show(false); you.show(false); style.textContent = ''; away.textContent = ''; uncover(); for (const c of theirTouched) { c.style.translate = ''; c.style.rotate = ''; } their = null; }
    else renew();
  };
  // 確かめ用：指定した動きの指定の所で止めて描く
  window.__hold = { get move() { return move; }, room, mine, theirs, theirs2, play: (name, u) => { cancelAnimationFrame(raf); raf = 0; const now = performance.now(); if (!name) { move = null; settle(); layout(now); return; } if (move?.name !== name) { settle(); start(name, now); } move.at = now - u * move.ms; layout(now); }, resume: () => { move = null; settle(); nextAt = performance.now() + 800; wake(); } };

  let gripKey = 'A';
  const setGrip = k => { const g = GRIPS[k]; if (!g) return; gripKey = k; FAN.deg = g.deg; Object.assign(PZ.h, { e: g.e, out: g.out, rz: g.rz }); if ($('grip')) $('grip').textContent = '握り' + k + '：' + g.name.replace('を握る', '').replace('を外から', ''); renew(); };
  window.__setGrip = setGrip;
  if ($('grip')) $('grip').onclick = () => setGrip({ A: 'B', B: 'C', C: 'A' }[gripKey]);
  { const q = new URLSearchParams(location.search).get('grip'); setGrip(GRIPS[q] ? q : 'A'); }
  layout(performance.now());
  $('wait').hidden = true; $('keys').hidden = false;
  wake();
}
