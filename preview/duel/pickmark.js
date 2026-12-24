// 選べる所に浮くダイヤの印（先輩 12-21：3Dの演出が無い選び方は、全部これにそろえる）。
// 印は、盤のマス・札・窓の札そのものの子として付ける（盤と一緒に傾く・動く。別の層に重ねて場所を合わせない）。
// 見た目は duel-ui.js の .pm。kind＝'on'（選べる）／'sel'（選んだ）
// 先輩 12-21「ダイヤが安っぽい。ディメンションの時みたいな3Dのやつに」：ディメンションの3Dと同じ八面体の結晶を、最初に1回だけ、小さな連番の絵（回る24コマ）に描く。
//   印はその絵を CSS の steps で回すだけ（印ごとの GL・canvas は持たない＝軽い）。描けない端末（3Dが使えない・読み込めない）は、今までの平らなダイヤのまま。
const HTML = '<span class="pm" aria-hidden="true"><i></i></span>';

const FRAMES = 24, FW = 30, FH = 40, PX = 4;   // 1コマ＝CSSの 30×40px（画面の細かさ4倍で描く）。盤では札の幅の約3分の1に縮めて出す（130b）
const LOOKS = {
  on: { prop: '--pm-on', color: 0xc9b0ff, emissive: 0x7a38ff, glow: 'rgba(166,112,255,.95)' },   // ディメンションの結晶と同じ紫
  sel: { prop: '--pm-sel', color: 0xbfe0ff, emissive: 0x1f8cff, glow: 'rgba(90,180,255,.95)' },   // 選んだ印：同じ結晶の青
};
let sheets = null;
/** 結晶の連番の絵を作って、ページの CSS 変数に置く（影の中の印へも引き継がれる）。1回だけ。作れなければ何もしない */
export function prepareGems() {
  if (sheets) return sheets;
  return sheets = (async () => {
    try {
      const { THREE, environment } = await import('./lab-3d.js?v=20261225-0349-e4b0afac7b');
      const cv = document.createElement('canvas'); cv.width = FW * PX; cv.height = FH * PX;
      const renderer = new THREE.WebGLRenderer({ canvas: cv, alpha: true, antialias: true, premultipliedAlpha: true }); renderer.setPixelRatio(1); renderer.setSize(FW * PX, FH * PX, false); renderer.setClearColor(0x000000, 0);
      const scene = new THREE.Scene(); scene.environment = environment(renderer);
      scene.add(new THREE.AmbientLight(0xffffff, .55)); const key = new THREE.DirectionalLight(0xffffff, 2.4); key.position.set(2.5, 4, 5); scene.add(key); const rim = new THREE.DirectionalLight(0xb89cff, 1.6); rim.position.set(-3, 1, -3); scene.add(rim);
      const cam = new THREE.PerspectiveCamera(26, FW / FH, .1, 50); cam.position.set(0, 1.5, 6.6); cam.lookAt(0, .05, 0);
      // コマ落ち 12-23：先に全部の宝石を出して、シェーダーを裏で組み立てる（1種類ごとに作って捨てると、毎回その場で組み立て直していた）。描くのは1種類ずつ、間に1コマ譲る
      const gems = Object.keys(LOOKS).map(k => { const L = LOOKS[k], mat = new THREE.MeshStandardMaterial({ color: L.color, metalness: .45, roughness: .2, emissive: L.emissive, emissiveIntensity: 1.15, flatShading: true });
        const gem = new THREE.Mesh(new THREE.OctahedronGeometry(1, 0), mat); gem.scale.set(.86, 1.3, .86); scene.add(gem);
        gem.add(new THREE.LineSegments(new THREE.EdgesGeometry(gem.geometry), new THREE.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: .85 }))); // 130b：面の境目に白い縁（ふちの光）
        return { k, L, mat, gem }; });
      try { await renderer.compileAsync(scene, cam); } catch { /* 先に組み立てるのは任意 */ }
      for (const o of gems) o.gem.visible = false;
      const frameOff = () => new Promise(r => requestAnimationFrame(() => setTimeout(r, 0)));
      for (const { L, mat, gem } of gems) {
        await frameOff(); gem.visible = true;
        const sheet = document.createElement('canvas'); sheet.width = FW * PX * FRAMES; sheet.height = FH * PX; const g = sheet.getContext('2d');
        const gw = FW * PX * .78, gh = FH * PX * .78, gx = (FW * PX - gw) / 2, gy = FH * PX * .03; // 130b：結晶は1コマの上寄り、下に影の場所を空ける
        for (let i = 0; i < FRAMES; i++) { gem.rotation.y = i / FRAMES * Math.PI * 2 + .3; renderer.render(scene, cam); const ox = i * FW * PX;
          { const cx = ox + FW * PX / 2, cy = FH * PX * .9, rg = g.createRadialGradient(cx, cy, 0, cx, cy, FW * PX * .3); rg.addColorStop(0, 'rgba(0,0,0,.7)'); rg.addColorStop(1, 'rgba(0,0,0,0)'); g.save(); g.translate(cx, cy); g.scale(1, .32); g.translate(-cx, -cy); g.fillStyle = rg; g.fillRect(ox, cy - FW * PX * .3, FW * PX, FW * PX * .6); g.restore(); } // 下に落ちる小さな影
          g.save(); g.shadowColor = L.glow; g.shadowBlur = 6 * PX; g.drawImage(cv, ox + gx, gy, gw, gh); g.restore(); g.drawImage(cv, ox + gx, gy, gw, gh); } // ふちの光のにじみ＋結晶
        gem.visible = false; scene.remove(gem); mat.dispose(); gem.geometry.dispose();
        const url = await new Promise(r => sheet.toBlob(b => r(b ? URL.createObjectURL(b) : ''), 'image/png'));
        if (url) { const st = document.documentElement.style; st.setProperty(L.prop, `url(${url})`); st.setProperty(L.prop + '-glow', L.glow); }
      }
      { const st = document.documentElement.style; st.setProperty('--pm-w', FW + 'px'); st.setProperty('--pm-h', FH + 'px'); st.setProperty('--pm-top', '-38px'); st.setProperty('--pm-end', (FRAMES / (FRAMES - 1) * 100).toFixed(4) + '%'); st.setProperty('--pm-clip', 'none'); st.setProperty('--pm-bs', FRAMES * 100 + '% 100%'); /* 130b：割合で持つ（盤で小さく出しても、コマがずれない） */ st.setProperty('--pm-spin', 'pmSpin 1.7s steps(' + FRAMES + ') infinite'); }
      renderer.dispose(); renderer.forceContextLoss();
      return true;
    } catch (e) { console.warn('[ダイヤ] 立体の結晶を作れないので、平らなダイヤのまま', e && e.message); return false; }
  })();
}
// 最初の選びに間に合うよう、ページが落ち着いたら先に作る
if (typeof window !== 'undefined') (window.requestIdleCallback || (f => setTimeout(f, 1200)))(() => prepareGems(), { timeout: 4000 });

/** 印を付ける先（マスがあればマス、無ければその札）。盤の札は、マスの上に付ける */
export function hostOf(el) { return el ? (el.closest && el.closest('#board .zone')) || el : null; }

/** root の中の印を、want（要素→'on'|'sel'）に合わせる。付けたまま・外したままの物は触らない */
export function syncMarks(root, want) {
  const have = new Set();
  root.querySelectorAll('.pm-host').forEach(h => {
    const k = want.get(h);
    if (!k) { h.classList.remove('pm-host'); h.querySelectorAll(':scope > .pm').forEach(m => m.remove()); return; }
    have.add(h); const m = h.querySelector(':scope > .pm'); if (m) m.classList.toggle('sel', k === 'sel');
  });
  for (const [el, k] of want) {
    if (!el || have.has(el)) continue;
    el.classList.add('pm-host'); el.insertAdjacentHTML('beforeend', HTML);
    if (k === 'sel') el.querySelector(':scope > .pm').classList.add('sel');
  }
  if (want.size) prepareGems();
}
export const clearMarks = root => syncMarks(root, new Map());
