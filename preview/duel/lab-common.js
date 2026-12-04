// 見比べページ（PixiJS / Three.js）の共通部分。場面の時間割・盤面の絵・櫃の絵・表示。デュエル卓には使わない。
export const TOTAL = 6900, FADE_AT = 5000, FADE = 1800;
export const clamp = v => v < 0 ? 0 : v > 1 ? 1 : v;
export const seg = (t, a, b) => clamp((t - a) / (b - a));
export const io = p => p < .5 ? 2 * p * p : 1 - (-2 * p + 2) ** 2 / 2;
export const out = p => 1 - (1 - p) ** 3;
export const inn = p => p * p * p;
export const lerp = (a, b, p) => a + (b - a) * p;
let s = 7; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
export const SEEDS = Array.from({ length: 400 }, () => [rnd(), rnd(), rnd(), rnd()]);

/** その時刻の場面の状態。2つのページは同じ値を使う（長さの単位は「櫃の横幅＝1」） */
export function state(t) {
  const open = io(seg(t, 1100, 1550)), shut = inn(seg(t, 2600, 2900));
  const sink = inn(seg(t, 1900, 2550)), roll = io(seg(t, 3700, 4850));
  const shake = t > 2900 && t < 3150 ? Math.sin((t - 2900) / 18) * (1 - seg(t, 2900, 3150)) : 0;
  return {
    glow: Math.max(seg(t, 0, 500) * (1 - .55 * seg(t, 900, 1600)), 0),
    flash: [150, 370, 590, 810].reduce((m, at, i) => Math.max(m, t >= at ? (.28 + i * .1) * (1 - seg(t, at, at + 220)) : 0), 0),
    dark: .5 * seg(t, 300, 900),
    chestIn: out(seg(t, 600, 1000)),
    lid: open * (1 - shut),            // 0=閉じ　1=横へ開ききった
    cardIn: out(seg(t, 1450, 1750)), sink,
    cardOn: t >= 1450 && t < 2560,
    shake,
    hole: out(seg(t, 3300, 3750)) * (1 - .45 * io(seg(t, FADE_AT, TOTAL))),
    roll,
    fade: 1 - io(seg(t, FADE_AT, FADE_AT + FADE)),
    spark: t > 2900 ? 1 - seg(t, 2900, 3500) : 0,
  };
}

const canvas = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };

/** 盤面の見本（プレイマット） */
export function boardCanvas(w, h) {
  const c = canvas(w, h), x = c.getContext('2d');
  const g = x.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, Math.max(w, h) * .7); g.addColorStop(0, '#1f6a4c'); g.addColorStop(1, '#0b2b1f');
  x.fillStyle = g; x.fillRect(0, 0, w, h);
  const zw = Math.min(w / 5.6, h / 8), zh = zw * 1.3;
  x.strokeStyle = 'rgba(220,240,220,.35)'; x.lineWidth = Math.max(1, w / 400);
  for (const row of [-2.3, -1.15, 1.15, 2.3]) for (let i = -2; i <= 2; i++) x.strokeRect(w / 2 + i * zw * 1.08 - zw / 2, h / 2 + row * zh - zh / 2, zw, zh);
  x.beginPath(); x.moveTo(0, h / 2); x.lineTo(w, h / 2); x.stroke();
  return c;
}

export function cardCanvas() {
  const c = canvas(236, 344), x = c.getContext('2d');
  x.fillStyle = '#1d9e74'; x.fillRect(0, 0, 236, 344);
  x.strokeStyle = '#04261b'; x.lineWidth = 8; x.strokeRect(4, 4, 228, 336);
  x.fillStyle = '#f4efd8'; x.fillRect(16, 16, 204, 36); x.fillStyle = '#111'; x.font = 'bold 22px sans-serif'; x.textAlign = 'center'; x.fillText('選んだカード', 118, 42);
  const g = x.createRadialGradient(118, 160, 5, 118, 160, 110); g.addColorStop(0, '#fff6c0'); g.addColorStop(.4, '#e0a52c'); g.addColorStop(1, '#2a1650');
  x.fillStyle = g; x.fillRect(24, 66, 188, 188);
  x.fillStyle = '#f4efd8'; x.fillRect(16, 266, 204, 62);
  x.fillStyle = '#777'; for (let i = 0; i < 4; i++) x.fillRect(26, 276 + i * 12, 184 - i * 14, 4);
  return c;
}

// ↓ 櫃の絵（デュエル卓の演出と同じもの）
const CHEST_W = 150, CHEST_H = 108, CHEST_SLIDE = 112;
const CHEST_GOLD = id => `<defs><linearGradient id="${id}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff0a8"/><stop offset=".3" stop-color="#dcab34"/><stop offset=".55" stop-color="#a4761a"/><stop offset=".75" stop-color="#e9c052"/><stop offset="1" stop-color="#6e4a08"/></linearGradient></defs>`;
const times = (n, f) => Array.from({ length: n }, (_, i) => f(i)).join('');
const CHEST_BASE = CHEST_GOLD('chG1')
  + '<rect x="2" y="2" width="146" height="104" rx="9" fill="url(#chG1)" stroke="#3a2604" stroke-width="2.5"/><rect x="7" y="7" width="136" height="94" rx="6" fill="none" stroke="#fff2b0" stroke-width="1"/>'
  + times(15, i => `<rect x="${14 + i * 8.4}" y="9" width="4" height="4" fill="${i % 2 ? '#1c4fa8' : '#a82a20'}"/><rect x="${14 + i * 8.4}" y="95" width="4" height="4" fill="${i % 2 ? '#a82a20' : '#1c4fa8'}"/>`)
  + [[10, 11], [140, 11], [10, 97], [140, 97]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="4.5" fill="url(#chG1)" stroke="#3a2604"/><circle cx="${x}" cy="${y}" r="1.6" fill="#3a2604"/>`).join('')
  + '<rect x="15" y="16" width="120" height="76" rx="3" fill="#5a3c06" stroke="#fff2b0" stroke-width="1"/><rect x="19" y="20" width="112" height="68" rx="2" fill="#000"/>';
const CHEST_LID = CHEST_GOLD('chG2')
  + '<rect x="12" y="13" width="126" height="82" rx="5" fill="url(#chG2)" stroke="#3a2604" stroke-width="2.2"/><rect x="17" y="18" width="116" height="72" rx="3" fill="none" stroke="#5a3c06" stroke-width="2.5"/><rect x="19.5" y="20.5" width="111" height="67" rx="2" fill="none" stroke="#fff2b0" stroke-width=".8"/>'
  + `<path d="M22 28 ${times(26, i => `L${22 + i * 4.1 + 2} ${i % 2 ? 28 : 23} `)}" fill="none" stroke="#5a3c06" stroke-width="1.3"/><path d="M22 80 ${times(26, i => `L${22 + i * 4.1 + 2} ${i % 2 ? 80 : 85} `)}" fill="none" stroke="#5a3c06" stroke-width="1.3"/>`
  + times(5, i => `<rect x="23" y="${33 + i * 9}" width="7" height="6" fill="${i % 2 ? '#a82a20' : '#1c4fa8'}" stroke="#3a2604" stroke-width=".8"/><rect x="120" y="${33 + i * 9}" width="7" height="6" fill="${i % 2 ? '#a82a20' : '#1c4fa8'}" stroke="#3a2604" stroke-width=".8"/>`)
  + '<circle cx="75" cy="54" r="24" fill="none" stroke="#5a3c06" stroke-width="1.5"/>' + times(16, i => `<path d="M75 27 L75 22" transform="rotate(${i * 22.5} 75 54)" stroke="#5a3c06" stroke-width="1.2"/>`)

/** 櫃の絵を画像にする。part: 'base'（本体の上面） / 'lid'（蓋） */
export function chestCanvas(part, k = 3) {
  const body = part === 'base' ? CHEST_BASE : CHEST_LID;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${CHEST_W} ${CHEST_H}" width="${CHEST_W * k}" height="${CHEST_H * k}">${body}</svg>`;
  return new Promise((ok, ng) => {
    const img = new Image();
    img.onload = () => { const c = canvas(CHEST_W * k, CHEST_H * k); c.getContext('2d').drawImage(img, 0, 0); ok(c); };
    img.onerror = () => ng(new Error('櫃の絵が読めません'));
    img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
  });
}
export const CHEST = { w: CHEST_W, h: CHEST_H, slide: CHEST_SLIDE };

/** 丸いぼんやりした光の粒の絵 */
export function dotCanvas() {
  const c = canvas(64, 64), x = c.getContext('2d'), g = x.createRadialGradient(32, 32, 0, 32, 32, 32);
  g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(.25, 'rgba(255,255,255,.8)'); g.addColorStop(1, 'rgba(255,255,255,0)');
  x.fillStyle = g; x.fillRect(0, 0, 64, 64); return c;
}

/** 時計と「もう一度」と重さの表示。draw(t) を毎コマ呼ぶ。?t=ミリ秒 でその瞬間を止めて表示 */
/** endAt：演出が消えきる時刻（ミリ秒）。卓に重ねている時、その時刻に親へ終わりを知らせる */
export function run(draw, endAt = TOTAL) {
  const hud = document.getElementById('ms'), fixed = new URLSearchParams(location.search).get('t');
  let t0 = null, prev = 0, work = 0, gap = 0, n = 0, worst = 0, shown = 0, told = false;
  document.getElementById('again').addEventListener('click', () => { t0 = null; worst = 0; told = false; });
  const tick = now => {
    if (t0 === null) t0 = now;
    const t = fixed === null ? Math.min(Math.max(TOTAL, endAt), now - t0) : Number(fixed);
    if (!told && fixed === null && t >= endAt && parent !== window) { told = true; parent.postMessage({ fx3d: 'done' }, location.origin); }
    const a = performance.now(); draw(t); const ms = performance.now() - a;
    if (prev && now - prev < 500) { work += ms; gap += now - prev; n++; if (t < TOTAL) worst = Math.max(worst, now - prev); }
    prev = now;
    if (now - shown > 400 && n) { hud.textContent = `1コマ：計算 ${(work / n).toFixed(1)}ms ／ 間隔 ${(gap / n).toFixed(1)}ms（いちばん遅い ${worst.toFixed(0)}ms）`; work = gap = n = 0; shown = now; }
    requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
}
export const fail = e => { document.getElementById('ms').textContent = '表示できませんでした：' + e.message; console.error(e); };
