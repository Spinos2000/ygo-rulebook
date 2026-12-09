// 見本：手札を持つ3Dの手と、待っている間のシャカパチ（試作版だけ。音はまだ無い）。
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
      style.textContent = `#hand0{position:relative;z-index:30;transform-origin:${(L + R) / 2 - r.left}px ${B - r.top}px;transform:translate(${dx}px,${dy}px) scale(${room.s}) perspective(520px) rotateX(-15deg)}`;
      return;
    }
    const backRow = Math.max(0, ...[...root.querySelectorAll('#board [data-zone^="0:st"]')].map(e => e.getBoundingClientRect().bottom));
    room.gap = clamp(H * .092, 58, 84);                       // 札の下にのぞく手の高さ
    const bottom = H - room.gap, s = clamp((bottom - backRow - 8) / r.height, .68, .96);   // 自分の魔法・罠の列には被せない
    room.s = s; room.lift = Math.max(0, r.bottom - bottom);
    // #trayHandle（下へスワイプでしまう）は札の裏に隠れるので、左下の角へ移す
    style.textContent = `.droot:not(.tray-closed) #hand0{transform:translateY(${-room.lift}px) scale(${s}) perspective(520px) rotateX(-15deg);transform-origin:50% 100%}
      .droot:not(.tray-closed) #trayHandle{position:fixed!important;left:auto!important;top:auto!important;right:4px!important;transform:none!important;bottom:6px!important;width:104px!important;white-space:normal!important;line-height:1.25!important;padding:3px 8px!important;height:40px!important;box-sizing:border-box!important;gap:5px!important;z-index:58!important;font-size:11px!important;background:rgba(255,255,255,.92)!important;border-radius:15px!important;box-shadow:0 1px 4px rgba(0,0,0,.3)!important}`;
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
    m.customProgramCacheKey = () => `holdskin2${unit}`;
    return m;
  };
  const nailed = g => {
    g.updateMatrixWorld(true);
    const bones = {}; g.traverse(o => { if (o.isBone) bones[o.name] = o; });
    const mat = new THREE.MeshStandardMaterial({ color: 0xe9c9bc, roughness: .3, metalness: 0, emissive: 0x2a1410, emissiveIntensity: .35 });
    for (const [f, hw, hl] of [['thumb', .0078, .0085], ['index-finger', .0058, .0072], ['middle-finger', .0060, .0074], ['ring-finger', .0056, .0070], ['pinky-finger', .0048, .0060]]) {
      const tip = bones[f + '-tip'], dist = bones[f + '-phalanx-distal']; if (!tip || !dist) continue;
      const q = tip.getWorldQuaternion(new THREE.Quaternion()).invert();
      const fl = tip.getWorldPosition(V(0, 0, 0)).sub(dist.getWorldPosition(V(0, 0, 0))).normalize().applyQuaternion(q), dl = V(0, 0, -1).applyQuaternion(q);   // 指の向き・手の甲の向き（骨の座標）
      const X = V(0, 0, 0).crossVectors(fl, dl).normalize(), Z = V(0, 0, 0).crossVectors(X, fl).normalize();
      const nail = new THREE.Mesh(new THREE.SphereGeometry(1, 14, 8), mat);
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

  /* ---------- シャカパチ（5種類）。u＝0〜1。card(i)＝i枚目のずれ [x, y, 角度]、thumb＝持つ手の親指、right＝もう片方の手 ---------- */
  const MOVES = {
    // ① 親指で右から左へ札の下をはじいて、順にパラパラと跳ねさせる
    riffle: { ms: 1100, card: (u, i, n) => { const at = .06 + (n - 1 - i) / Math.max(1, n) * .62, k = bump(u, at, at + .2); return [k * 3, -k * 15, k * 3.2]; },
      thumb: u => ({ x: 64 * (1 - ease(seg(u, .04, .74))) * bump(u, 0, .9), y: Math.abs(Math.sin(u * 22)) * 7 * bump(u, .04, .8), bend: Math.sin(u * 40) * .16 * bump(u, .04, .8) }) },
    // ② もう片方の手で右端の札をつまんで抜き、少し持ち上げてから、パチッと差し戻す
    pull: { ms: 1900, pick: n => n - 1,
      card: (u, i, n, p) => { const up = ease(seg(u, .2, .46)) * (1 - ease(seg(u, .7, .76))), hit = bump(u, .75, .9);
        if (i === p) return [Math.sin(seg(u, .46, .7) * Math.PI * 2) * 8 * up, -up * 42 + hit * 4, up * 4];
        const side = i < p ? -1 : 1, near = Math.max(0, 1 - Math.abs(i - p) / 3); return [side * (up * 9 + hit * 3) * near, hit * 5 * near, side * hit * 1.6 * near]; },
      right: u => ({ in: ease(seg(u, .02, .2)) * (1 - ease(seg(u, .8, .98))), grip: ease(seg(u, .14, .24)) * (1 - ease(seg(u, .76, .86))) }),
      thumb: u => ({ x: 0, y: bump(u, .75, .9) * 5, bend: -bump(u, .16, .72) * .12 }) },
    // ⑤ 持つ手の指が、まん中の札を裏から押し上げて、パチンと落とす
    push: { ms: 1300, pick: n => n < 3 ? 0 : 1 + Math.floor(Math.random() * (n - 2)),
      card: (u, i, n, p) => { const up = ease(seg(u, .08, .4)) * (1 - ease(seg(u, .6, .66))), hit = bump(u, .65, .82);
        if (i === p) return [0, -up * 34 + hit * 5, Math.sin(u * 20) * 1.6 * up];
        const near = Math.max(0, 1 - Math.abs(i - p) / 2.5); return [(i < p ? -1 : 1) * hit * 3 * near, hit * 4 * near, 0]; },
      thumb: u => ({ x: 0, y: bump(u, .65, .82) * 5, bend: -bump(u, .08, .6) * .1, finger: -.22 * ease(seg(u, .06, .4)) * (1 - ease(seg(u, .6, .68))) + .07 * bump(u, .66, .9) }) },
    // ③ 扇をすっと閉じてそろえ、パチンと開く
    close: { ms: 1250, card: (u, i, n) => { const k = ease(seg(u, .02, .38)) * (1 - ease(seg(u, .56, .66))), over = bump(u, .66, .86), c = i - (n - 1) / 2;
        return [-c * 29 * k + c * 5 * over, k * 14 - over * 3, -c * 5 * k + c * 1.4 * over]; },
      thumb: (u, n) => { const k = ease(seg(u, .02, .38)) * (1 - ease(seg(u, .56, .66))); return { x: (n - 1) / 2 * 29 * k * room.s, y: bump(u, .5, .7) * 9 - k * 14 * room.s, bend: ease(seg(u, .02, .38)) * (1 - ease(seg(u, .56, .7))) * .3 }; } },
    // ④ もう片方の人差し指で、右端の札の角を下からピンと弾く
    flick: { ms: 1150, card: (u, i, n) => { const t = Math.max(0, u - .42), w = t > 0 ? Math.exp(-t * 8) * Math.sin(t * 34) : 0, d = n - 1 - i;
        return d > 2 ? [0, 0, 0] : [w * 7 / (d + 1), -Math.abs(w) * 12 / (d + 1), w * 9 / (d + 1)]; },
      right: u => ({ in: ease(seg(u, 0, .28)) * (1 - ease(seg(u, .62, .95))), grip: ease(seg(u, .26, .4)) * (1 - ease(seg(u, .42, .48))) }),
      thumb: () => ({ x: 0, y: 0, bend: 0 }) },
  };
  // 待っている間の小さな動き（調査メモ③）：持ち直し・確認のぞき・もう片方の手を上の角に添える
  Object.assign(MOVES, {
    regrip: { ms: 1000, card: (u, i, n) => { const k = bump(u, 0, 1); return [-k * 8, k * 15, -k * 2.4]; },
      thumb: u => { const k = bump(u, 0, 1); return { x: -8 * k, y: -15 * k, bend: Math.sin(u * Math.PI * 3) * .1 * k }; } },
    peek: { ms: 1600, card: (u, i, n) => { const k = ease(seg(u, .05, .4)) * (1 - ease(seg(u, .62, .95))), c = i - (n - 1) / 2; return [c * k * 5.5, -k * 7, c * k * 2.4]; },
      thumb: (u, n) => { const k = ease(seg(u, .05, .4)) * (1 - ease(seg(u, .62, .95))); return { x: -(n - 1) / 2 * 5.5 * k, y: 7 * k, bend: .2 * k }; } },
    corner: { ms: 3400, card: (u, i, n) => i === n - 1 ? [0, 0, bump(u, .2, .8) * .8] : [0, 0, 0],
      right: u => ({ in: ease(seg(u, .02, .22)) * (1 - ease(seg(u, .78, .98))), grip: ease(seg(u, .2, .3)) * (1 - ease(seg(u, .7, .8))) }),
      thumb: () => ({ x: 0, y: 0, bend: 0 }) },
  });
  const IDLE = ['regrip', 'peek', 'corner'], SHAKA = ['riffle', 'pull', 'push', 'close', 'flick'], NAMES = [...IDLE, ...SHAKA];
  let move = null, nextAt = performance.now() + 5000, last = '', quiet = 0, forced = 0, lastTouch = performance.now(), nextShaka = lastTouch + 30000, seq = 0;
  const start = (name, now) => { const n = cardsOf(hand0()).length; if (!n) return; move = { name, at: now, pick: MOVES[name].pick?.(n) ?? n - 1 }; last = name; };
  const stop = now => { move = null; settle(); nextAt = now + (forced ? 2200 + Math.random() * 3300 : seq > 0 ? 350 : 10000 + Math.random() * 10000); };   // 見せ用は短い間隔、ふだんは10〜20秒に1回
  // 札や卓に触れたら、すぐ元の並びに戻して、しばらく動かさない
  doc.addEventListener('pointerdown', () => { const now = performance.now(); lastTouch = now; seq = 0; if (move) stop(now); quiet = now + 4500; wake(); }, true);
  const picked = () => cardsOf(hand0()).some(c => /\b(sel|selected|picked|lift|open|on)\b/.test(c.className));

  /* ---------- 相手の手の動き（小さく、間を長めに） ---------- */
  let their = null, theirAt = performance.now() + 7000;
  const theirTouched = new Set();
  let baseOf = new WeakMap();   // 元の扇の並び（1回だけ測る）
  const avg = xs => xs.reduce((p, q) => p + q, 0) / (xs.length || 1);
  const theirCards = (now) => {
    const cards = cardsOf(hand1());
    if (!their && now >= theirAt && cards.length) their = { name: Math.random() < .5 ? 'riffle' : 'close', at: now };
    let u = 0, M = null;
    if (their) { M = MOVES[their.name]; u = (now - their.at) / M.ms; if (u >= 1) { their = null; theirAt = now + 9000 + Math.random() * 7000; M = null; } }
    // 胸の前で束にして持つ：元の扇の開きと並びを小さくする（開き0〜10度）
    const b = cards.map(c => { let p = baseOf.get(c); if (!p) { const m = new DOMMatrix(win.getComputedStyle(c).transform); baseOf.set(c, p = { a: Math.atan2(m.b, m.a) * 180 / Math.PI, x: m.e, y: m.f }); } return p; });
    const mx = avg(b.map(p => p.x)), my = avg(b.map(p => p.y));
    cards.forEach((c, i) => {
      let x = -(b[i].x - mx) * .55, y = -(b[i].y - my) * .6, a = -b[i].a * .8;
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
  const HOLD = [[.55, .04, .14, .27, .42], .5], PINCH = [[.3, .22, .85, 1.05, 1.2], .5], FLICK = [[.4, .12, .95, 1.1, 1.2], .5], OPP = [[.45, .22, .3, .38, .46], .6];
  const TIP = { hold: tipOf(mine.left, 'thumb', ...HOLD), pinch: tipOf(mine.right, 'index', ...PINCH), flick: tipOf(mine.right, 'index', ...FLICK), opp: tipOf(theirs, 'index', ...OPP) };
  TIP.opp2 = tipOf(theirs2, 'index', ...OPP);
  const aim = (g, scale, tip, x, y, z, rx, ry, rz) => {
    g.scale.setScalar(scale); g.rotation.set(rx, ry, rz, 'ZXY');
    g.position.set(x, -y, z).sub(tip.clone().multiplyScalar(scale).applyQuaternion(g.quaternion));
  };
  const GRIP = .3;   // 札の高さの何割の所を持つか（下から）
  let shown = true, rest = null;
  // x の所で一番上にある札の、下のふちの高さ
  const edgeY = (q, x) => {
    for (let i = q.length - 1; i >= 0; i--) { const a = q[i][3], b = q[i][2]; if (x >= a.x && x <= b.x) return lerp(a.y, b.y, (x - a.x) / Math.max(1, b.x - a.x)); }
    return Math.max(...q.map(k => Math.min(k[2].y, k[3].y)));
  };
  // 札の上に別の画面がかぶっている時（説明シート・ログ・メニューなど）は、手を描かない
  const sheetOpen = () => !!root.querySelector('#detailSheet.open, #logSheet.open, #menu:not([hidden]), .overlay:not([hidden])');
  const exposed = (box, cards) => {
    if (!cards.length || !box) return false;
    const c = cards[cards.length >> 1], r = c.getBoundingClientRect(), y = Math.min(r.top + r.height * .4, innerHeight - 3);
    if (y < 0) return true;
    const e = root.elementFromPoint(r.left + r.width / 2, y);
    return !e || box.contains(e);
  };
  const layout = (now) => {
    cover();
    const cards = cardsOf(hand0()), t = now / 1000;
    const rect = hand0()?.getBoundingClientRect();
    const over = sheetOpen(), visible = shown && !closed() && !over && cards.length > 0 && rect && rect.height > 0 && rect.top < innerHeight - 30 && exposed(hand0(), cards);
    me.show(!!visible);
    // 札を動かす
    let u = 0, M = null;
    if (move) { M = MOVES[move.name]; u = (now - move.at) / M.ms; if (u >= 1) { stop(now); M = null; } }
    const calm = !picked(), nC = cards.length;
    cards.forEach((c, i) => { const j = calm ? jit(i, nC) : [0, 0, 0], m = M ? M.card(u, i, nC, move.pick) : [0, 0, 0]; nudge(c, j[0] + m[0], j[1] + m[1], j[2] + m[2]); });
    if (visible) {
      const q = cards.map(marks);
      me.walls(q);
      // 札の下のふちのまん中
      const base = q.map(k => ({ x: (k[2].x + k[3].x) / 2, y: (k[2].y + k[3].y) / 2 }));
      const n = base.length, mid = (base[0].x + base[n - 1].x) / 2;
      if (!move && !picked() || !rest || rest.length !== n) rest = q;        // 持つ手は、並んでいる時の札の形に合わせる
      const cardH = Math.hypot(rest[0][3].x - rest[0][0].x, rest[0][3].y - rest[0][0].y);
      const S = clamp(cardH / 140, .8, 1.3);
      const th = M?.thumb ? M.thumb(u, n) : { x: 0, y: 0, bend: 0 };
      const breathe = Math.sin(t * 1.5), sway = Math.sin(t * .9);
      // 持つ手（左手）：4本の指は札の後ろ。親指の先だけが札の下のふちに掛かる（名前や文は隠さない）
      const lq = rest[0], bw = Math.max(1, lq[2].x - lq[3].x);
      const ux = (lq[2].x - lq[3].x) / bw, uy = (lq[2].y - lq[3].y) / bw, edge = n > 1 ? GRIP : 0;
      // 一番外側の札の左のふち（下から約1/3）に親指の腹をそっと当てる。説明文の枠より外なので文字は隠れない
      const tx = n > 1 ? lerp(lq[3].x, lq[0].x, edge) + ux * 3 * S : mid - 20 * S;
      const ty = n > 1 ? lerp(lq[3].y, lq[0].y, edge) + uy * 3 * S : lerp(lq[3].y, lq[2].y, clamp((mid - 20 * S - lq[3].x) / bw)) - cardH * .045;
      aim(mine.left, S, TIP.hold, tx + th.x + sway * .8, ty + breathe * .8 - th.y, 16 * S, -.28, .1, -.25 + Math.sin(t * .55) * .03 + sway * .008);   // 手首は外へ、前腕は斜め下へ
      const f = th.finger || 0, B = HOLD[0];   // 人差し指が一番高く、小指が一番低い
      POSE(mine.left, [clamp(B[0] + th.bend + breathe * .015), B[1] + f + Math.sin(t * .9) * .02, B[2] + f * .8 + Math.sin(t * 1.1 + 1) * .02, B[3] + f * .4 + Math.sin(t * .8 + 2) * .02, B[4] + f * .2 + Math.sin(t * 1.3 + 3) * .025], clamp(HOLD[1] + th.bend * .5), .12);
      // もう片方の手（右手）：動きのある時だけ、右下から出てくる
      const R = M?.right ? M.right(u) : null;
      mine.right.visible = !!R && R.in > .01;
      if (mine.right.visible) {
        const k = q[n - 1], away = 1 - R.in; // 右手は手の甲をこちらに向けて右下から（持つ手と交差しない）
        if (move.name === 'corner') { // 右端の札の上の角に軽く添える（ときどき触れる）
          const x = lerp(k[0].x, k[1].x, .9), y = lerp(k[0].y, k[1].y, .9) + 3 + Math.sin(u * 26) * 1.4 * R.grip;
          aim(mine.right, S * .9, TIP.pinch, x + away * 120, y + away * 90 + (1 - R.grip) * 8, 9, .12, Math.PI, .8);
          POSE(mine.right, [lerp(.05, PINCH[0][0], R.grip), lerp(.05, PINCH[0][1], R.grip), ...PINCH[0].slice(2)], PINCH[1], .05);
        } else if (move.name === 'flick') { // 曲げた人差し指をはじいて、右端の札の角をピンと打つ
          aim(mine.right, S * .9, TIP.flick, k[2].x - 6 + away * 120, k[2].y - 5 + away * 90 + R.grip * 6, 8, .12, Math.PI, .86);
          POSE(mine.right, [FLICK[0][0], lerp(FLICK[0][1], .8, R.grip), ...FLICK[0].slice(2)], FLICK[1], .05);
        } else { // 右端の札の下の角を、指でつまむ（札の文字には掛からない）
          const x = lerp(k[3].x, k[2].x, .84), y = lerp(k[3].y, k[2].y, .84);
          aim(mine.right, S * .9, TIP.pinch, x + away * 120, y - 6 + away * 90 + (1 - R.grip) * 10, 9, .12, Math.PI, .8);
          POSE(mine.right, [lerp(.05, PINCH[0][0], R.grip), lerp(.05, PINCH[0][1], R.grip), ...PINCH[0].slice(2)], PINCH[1], .05);
        }
      }
      drop.position.set(tx + th.x + 5 * S, -(ty - th.y + 8 * S), 10); drop.scale.set(46 * S, 58 * S, 1); drop.rotation.z = -.35;
      me.shades(q, 26, .5); me.draw();
    }
    // 相手：同じ持ち方を向こう側から（腕は上の表示の下から。4本の指が札の裏の手前に来て、親指は向こう側）
    const bend = theirCards(now);
    const oc = cardsOf(hand1()), oq = oc.map(marks);
    you.show(shown && !root.querySelector('#menu:not([hidden]), .overlay:not([hidden])') && oc.length > 0 && exposed(hand1(), oc));
    if (you.on) {
      you.walls(oq);
      const mids = oq.map(k => ({ x: (k[0].x + k[1].x + k[2].x + k[3].x) / 4, y: (k[0].y + k[1].y + k[2].y + k[3].y) / 4, h: Math.hypot(k[3].x - k[0].x, k[3].y - k[0].y) }));
      const cx = mids.reduce((s, p) => s + p.x, 0) / mids.length, cy = mids.reduce((s, p) => s + p.y, 0) / mids.length, h = mids[0].h || 52;
      const K = window.__oppk ||= { s: .46, dx: .5, dy: .05, rz: 2.7, rx: .1 };
      const S = clamp(h / 52, .9, 1.6) * K.s, sway = Math.sin(t * .8 + 2);
      aim(theirs, S, TIP.opp, cx + h * K.dx + sway * .6, cy + h * K.dy + Math.sin(t * 1.3 + 1) * .6, 7, K.rx, Math.PI, K.rz);
      POSE(theirs, [clamp(OPP[0][0] + bend), ...OPP[0].slice(1)], OPP[1], .14);
      aim(theirs2, S, TIP.opp2, cx - h * K.dx - sway * .6, cy + h * K.dy + Math.sin(t * 1.3 + 2.4) * .6, 7, K.rx, Math.PI, -K.rz);
      POSE(theirs2, [clamp(OPP[0][0] + bend), ...OPP[0].slice(1)], OPP[1], .14);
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
      else if (seq > 0) { name = pick(SHAKA); seq--; }                                                  // シャカパチの続き（数秒）
      else if (now - lastTouch >= 30000 && now >= nextShaka) { name = pick(SHAKA); seq = Math.floor(Math.random() * 2) + 1; nextShaka = now + 30000 + Math.random() * 30000; }   // 30秒以上放っておいた時だけ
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
  window.__hold = { room, mine, theirs, theirs2, play: (name, u) => { cancelAnimationFrame(raf); raf = 0; const now = performance.now(); if (!name) { move = null; settle(); layout(now); return; } if (move?.name !== name) { settle(); start(name, now); } move.at = now - u * MOVES[name].ms; layout(now); }, resume: () => { move = null; settle(); nextAt = performance.now() + 800; wake(); } };

  layout(performance.now());
  $('wait').hidden = true; $('keys').hidden = false;
  wake();
}
