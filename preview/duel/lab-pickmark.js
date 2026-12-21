// 【共通の部品・選べる所に浮くダイヤの印】3D演出の中で「選べる所」を示し、押された答えを返す。
// もと：lab-dimension45m2.js の 札の縁 frames()・八面体の宝石（gems・gemsAt）。ここに切り出した（12-21）。
// 使い方：
//   const pm = pickMarks(scene, camera);
//   毎コマ：pm.show(i, { at:{x,y}, w, side:'own'|'foe' }, k, clock)   ← k＝0〜1（出る強さ）。i＝候補の通し番号（0から）
//   押された時：const i = pm.hit(clientX, clientY, candidates)   ← 候補の上のダイヤ・札の枠の中なら番号、外れなら -1（3Dの中の光線で測る。DOMの重ね合わせではない）
// 背景（霧・光・渦）は呼んだ演出のもの。この部品は時計を止めず、clock（秒）を渡されるだけ。ダイヤは自分で動き続ける。
import { THREE } from './lab-3d.js';
import { CW, CH } from './lab-momo.js?v=20261205230933';
const PI2 = Math.PI / 2, CR = CH / CW;
const SIDE = { own: [0xa8c6ff, 0x1a4cff], foe: [0xffb0b8, 0xff2040] };

/** 金の面に映る周りの景色（赤と青の光）。札の縁取り：角丸の額縁 */
export function frames(scene, count, color, emissive) {
  const rrect = (hw, hh, r, p) => {
    p.moveTo(-hw + r, -hh); p.lineTo(hw - r, -hh); p.absarc(hw - r, -hh + r, r, -PI2, 0); p.lineTo(hw, hh - r); p.absarc(hw - r, hh - r, r, 0, PI2);
    p.lineTo(-hw + r, hh); p.absarc(-hw + r, hh - r, r, PI2, Math.PI); p.lineTo(-hw, -hh + r); p.absarc(-hw + r, -hh + r, r, Math.PI, Math.PI * 1.5); return p;
  };
  const shape = rrect(.555, CR / 2 + .055, .11, new THREE.Shape());
  shape.holes.push(rrect(.51, CR / 2 + .01, .07, new THREE.Path()));
  const geo = new THREE.ExtrudeGeometry(shape, { depth: .05, bevelThickness: .025, bevelSize: .02, bevelSegments: 2, curveSegments: 6 });
  const mat = new THREE.MeshStandardMaterial({ color, metalness: .45, roughness: .22, emissive, emissiveIntensity: 1, transparent: true });
  const list = Array.from({ length: count }, () => { const f = new THREE.Mesh(geo, mat); f.renderOrder = 3.42; f.frustumCulled = false; f.visible = false; scene.add(f); return f; });
  return (i, at, w, k, clock) => {
    const f = list[i]; f.visible = k > .004; if (!f.visible) return;
    const size = w * (1 + .14 * (1 - k)), beat = .5 + .5 * Math.sin(clock * 5);
    f.position.set(at.x, at.y, .075); f.scale.set(size, size, w); mat.opacity = k; mat.emissiveIntensity = .55 + .4 * beat;
  };
}

export function pickMarks(scene, camera, { max = 24, zScale = 1, gemScale = 1 } = {}) {
  const gemMat = new THREE.MeshStandardMaterial({ color: 0xe0d0ff, metalness: .6, roughness: .15, emissive: 0x8a4cff, emissiveIntensity: .9, flatShading: true, transparent: true });
  const gems = Array.from({ length: max }, () => { const m = new THREE.Mesh(new THREE.OctahedronGeometry(1, 0), gemMat); m.renderOrder = 3.45; m.visible = false; m.frustumCulled = false; scene.add(m); return m; });
  const rims = { own: frames(scene, max, ...SIDE.own), foe: frames(scene, max, ...SIDE.foe) };
  const ray = new THREE.Raycaster(), inv = new THREE.Matrix4(), ndc = new THREE.Vector2(), plane = new THREE.Plane(new THREE.Vector3(0, 0, 1), 0), p = new THREE.Vector3();
  let host = null, lastZ = 0;
  /** 候補 i の印を出す。G＝{ at:{x,y}（盤の面の中心）, w（札の横幅）, side } */
  const show = (i, G, k, clock) => {
    (rims[G.side === 'foe' ? 'foe' : 'own'])(i, G.at, G.w, k, clock);
    const m = gems[i]; m.visible = k > .004; if (!m.visible) return;
    const pulse = .8 + .2 * Math.sin(clock * 5 + i * 1.7), bob = Math.sin(clock * 3.2 + i * 1.7) * .08, z = .42 * (G.w / .7) * zScale + bob;
    m.position.set(G.at.x, G.at.y, z); m.scale.set(G.w * .2 * gemScale, G.w * .2 * gemScale, G.w * .38 * gemScale * k); m.rotation.set(0, 0, clock * 2.2 + i); gemMat.opacity = k * pulse; lastZ = z;
  };
  /** 画面の点（clientX/Y）が、候補（G の配列）のどれの上か。ダイヤの真下から札の枠まで。外れは -1 */
  const hit = (cx, cy, list, el) => {
    const parent = gems[0].parent || scene; parent.updateMatrixWorld(true); camera.updateMatrixWorld();
    const r = (el || host || { getBoundingClientRect: () => ({ left: 0, top: 0, width: innerWidth, height: innerHeight }) }).getBoundingClientRect();
    ndc.set((cx - r.left) / r.width * 2 - 1, 1 - (cy - r.top) / r.height * 2);
    ray.setFromCamera(ndc, camera); ray.ray.applyMatrix4(inv.copy(parent.matrixWorld).invert());
    let best = -1, bd = 1e9;
    for (const zz of [0, lastZ]) {   // 札の面と、ダイヤの高さの2つの面で測る
      plane.constant = -zz; if (!ray.ray.intersectPlane(plane, p)) continue;
      list.forEach((G, i) => { if (!G || !gems[i].visible) return; const dx = Math.abs(p.x - G.at.x), dy = Math.abs(p.y - G.at.y), ok = zz === 0 ? dx < G.w * .56 && dy < G.w * CR * .56 : dx < G.w * .3 && dy < G.w * .3; if (ok) { const d = dx * dx + dy * dy; if (d < bd) { bd = d; best = i; } } });
    }
    return best;
  };
  return { show, hit, gems, setHost(el) { host = el; }, hideAll() { for (const g of gems) g.visible = false; for (const s of ['own', 'foe']) for (let i = 0; i < max; i++) rims[s](i, { x: 0, y: 0 }, 1, 0, 0); } };
}

/**
 * 場所・向きを選ぶ時の印の束ね役（12-21：出すマスの上と「表側攻撃／守備」にダイヤを浮かせる）。盤の面の座標（札の横幅が 1 の長さ）で置くので、盤と一緒に傾く。
 * set(items)：items[i]＝{ at:{x,y}, w（印の大きさの基準＝札の横幅）, label?（ダイヤの上に出す文字）, side? }。draw(k, clock)＝k（0〜1）で出す。hit(cx,cy)＝押された所の番号（外れは -1）。clear()＝全部消す
 */
export function chooser(scene, camera, opt = {}) {
  const max = opt.max || 8;
  const pm = pickMarks(scene, camera, { max, gemScale: opt.gemScale || 1, zScale: opt.zScale || 1 });
  const lab = Array.from({ length: max }, () => {
    const c = document.createElement('canvas'); c.width = 256; c.height = 80;
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
    const m = new THREE.Mesh(new THREE.PlaneGeometry(1, .3125), new THREE.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false, toneMapped: false }));
    m.renderOrder = 3.5; m.visible = false; m.frustumCulled = false; m.userData.c = c; m.userData.t = t; m.userData.k = ''; scene.add(m); return m;
  });
  let items = [];
  const paintLabel = (m, text) => {
    if (m.userData.k === text) return; m.userData.k = text;
    const c = m.userData.c, g = c.getContext('2d'); g.clearRect(0, 0, 256, 80);
    g.fillStyle = 'rgba(20,8,48,.92)'; g.beginPath(); g.roundRect(4, 4, 248, 72, 20); g.fill(); g.lineWidth = 4; g.strokeStyle = '#c8a8ff'; g.stroke();
    g.fillStyle = '#fff'; g.font = '900 40px "Zen Kaku Gothic New", sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(text, 128, 42); m.userData.t.needsUpdate = true;
  };
  const api = {
    pm,
    set(list) { items = list.map(x => ({ ...x })); pm.hideAll(); lab.forEach(m => { m.visible = false; }); },
    draw(k, clock) {
      items.forEach((G, i) => {
        pm.show(i, { at: G.at, w: G.w, side: G.side || 'own' }, k, clock);
        const m = lab[i]; m.visible = !!G.label && k > .004; if (!m.visible) return;
        paintLabel(m, G.label); const s = G.w * 1.7; m.scale.set(s, s, 1); m.position.set(G.at.x, G.at.y - G.w * .7, .5 * (G.w / .7) + .16); m.material.opacity = k;
      });
    },
    hit: (cx, cy) => pm.hit(cx, cy, items),
    clear() { items = []; pm.hideAll(); lab.forEach(m => { m.visible = false; }); },
  };
  return api;
}

/** 扇・手札の札（DOM）にダイヤを付け外しする。ダイヤは札そのものの子なので、札と一緒に傾き・動く（別の層に重ねない）。見た目は web/duel-ui.js の .pm と同じ。els は要素の配列（canvas は子を持てないので不可） */
const PM_CSS = '.lab-pm{position:absolute;left:50%;top:-18px;width:24px;height:31px;margin-left:-12px;z-index:7;pointer-events:none;filter:drop-shadow(0 0 5px #8a4cff) drop-shadow(0 2px 2px rgba(0,0,0,.55));animation:labPmBob 1.1s ease-in-out infinite}.lab-pm>i{display:block;width:100%;height:100%;clip-path:polygon(50% 0,100% 50%,50% 100%,0 50%);background:linear-gradient(135deg,#fff 0%,#ffe08a 28%,#a67bff 62%,#6a3bd6 100%)}@keyframes labPmBob{50%{transform:translateY(-4px)}}@media (prefers-reduced-motion:reduce){.lab-pm{animation:none}}';
export function cardDiamonds(els, on) {
  for (const e of els) {
    if (!e || !e.ownerDocument) continue;
    const doc = e.ownerDocument;
    if (on && !doc.getElementById('lab-pm-css')) { const s = doc.createElement('style'); s.id = 'lab-pm-css'; s.textContent = PM_CSS; doc.head.appendChild(s); }
    const have = e.querySelector(':scope > .lab-pm');
    if (on && !have) { const m = doc.createElement('span'); m.className = 'lab-pm'; m.setAttribute('aria-hidden', 'true'); m.innerHTML = '<i></i>'; e.appendChild(m); }
    else if (!on && have) have.remove();
  }
}
