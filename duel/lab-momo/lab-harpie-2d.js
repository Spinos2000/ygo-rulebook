// 羽根帚の 2D 版：3D の流れ（水面 → 荒れて渦 → 大きな羽が回る → 波紋 → 順に割れて墓地へ）を、平らな絵で作り直した物
import { reading, soundFor, CODE, END, LAND, RIP } from './lab-harpie-real.js?v=20261205225046';
const seg = (t, a, b) => Math.max(0, Math.min(1, (t - a) / (b - a))), io = k => k * k * (3 - 2 * k), lerp = (a, b, k) => a + (b - a) * k;
const rnd = n => { const v = Math.sin(n * 127.1 + 31.7) * 43758.5453; return v - Math.floor(v); };

/** 大きな羽の絵（1回だけ作る）。金具が上 */
function featherPicture() {
  const c = document.createElement('canvas'); c.width = 220; c.height = 560; const x = c.getContext('2d'); x.lineCap = 'round';
  for (let i = 0; i < 260; i++) {
    const v = i / 260, y = 90 + v * 420, w = Math.sin(Math.min(1, v * .9 + .1) * Math.PI) ** .7 * 98, s = i % 2 ? 1 : -1;
    x.strokeStyle = `hsl(${148 + v * 18},${72}%,${22 + rnd(i) * 26}%)`; x.lineWidth = 3 + rnd(i + 5) * 3;
    x.beginPath(); x.moveTo(110, y); x.quadraticCurveTo(110 + s * w * .6, y + 8, 110 + s * w * (.8 + rnd(i + 9) * .25), y + 34 + rnd(i + 2) * 22); x.stroke();
  }
  x.strokeStyle = '#e9d58a'; x.lineWidth = 6; x.beginPath(); x.moveTo(110, 52); x.lineTo(110, 500); x.stroke();
  x.lineWidth = 9; x.beginPath(); x.arc(110, 34, 22, 0, 7); x.stroke(); x.lineWidth = 6; x.beginPath(); x.ellipse(110, 76, 24, 9, 0, 0, 7); x.stroke();
  return c;
}
/** ふちのない光のかたまり */
const blot = (x, px, py, r, rgb, a) => { if (a <= 0 || r <= 0) return; const g = x.createRadialGradient(px, py, 0, px, py, r); g.addColorStop(0, `rgba(${rgb},${a})`); g.addColorStop(1, `rgba(${rgb},0)`); x.fillStyle = g; x.fillRect(px - r, py - r, r * 2, r * 2); };
let feather = null;
export async function load() { feather ||= featherPicture(); }

export function play({ host, root, onDone }) {
  feather ||= featherPicture();
  const real = reading(host), W = innerWidth, H = innerHeight, dpr = Math.min(1.5, devicePixelRatio || 1);
  const cv = document.createElement('canvas'); cv.width = W * dpr; cv.height = H * dpr;
  cv.style.cssText = `position:fixed;left:0;top:0;width:${W}px;height:${H}px;pointer-events:none;z-index:60`; root.appendChild(cv);
  const x = cv.getContext('2d'); x.scale(dpr, dpr);
  const box = e => { const q = e.getBoundingClientRect(); return { x: q.left + q.width / 2, y: q.top + q.height / 2, w: q.width, h: q.height }; };
  const boardBox = box(real.root.getElementById('board')), cx = boardBox.x, cy = boardBox.y;
  const back = host.fx3dBack(), face = host.fx3dCard(CODE);
  const slot = real.slot && box(real.slot), gy = real.gy && box(real.gy), hand = real.hand && box(real.hand);
  const cardW = slot ? Math.min(slot.w, slot.h * 59 / 86) : 44;
  const far = o => Math.hypot(o.x - cx, o.y - cy);
  const targets = real.targets.map(({ el, card, back: down }) => { const b = box(el), h = b.h * .94, w = h * 59 / 86; return { el, x: b.x, y: b.y, w, h, img: down ? back : host.fx3dCard(card.code), name: down ? el.querySelector('.bn')?.textContent : '', gy: box(real.root.querySelector(`[data-pile="${card.owner ?? 1 - real.caster}:gy"]`) || el) }; })
    .sort((a, b) => far(a) - far(b) || a.x - b.x);
  const STEP = targets.length > 1 ? Math.min(150, 750 / (targets.length - 1)) : 0;
  targets.forEach((o, i) => { o.hit = RIP + i * STEP; });
  const hidden = [...targets.map(o => o.el), ...(real.own ? [real.own] : [])];
  const sound = soundFor(targets.map(o => o.hit / 1000));

  const card = (img, px, py, w, h, turn = 1) => { x.save(); x.translate(px, py); x.scale(Math.max(.04, Math.abs(turn)), 1); x.drawImage(img, -w / 2, -h / 2, w, h); x.restore(); };
  const plume = (px, py, h, rot, alpha, flip = 1) => { if (alpha <= 0) return; x.save(); x.globalAlpha = alpha; x.translate(px, py); x.rotate(rot); x.scale(flip, 1); x.drawImage(feather, -h * .196, -h / 2, h * .393, h); x.restore(); };

  const draw = t => {
    x.clearRect(0, 0, W, H);
    for (const e of hidden) e.style.visibility = 'hidden';
    const on = io(seg(t, 0, 450)) * (1 - io(seg(t, END - 600, END))), storm = io(seg(t, LAND + 150, 4600)), dawn = io(seg(t, 7750, 8400)), clock = t / 1000;
    // 背景：水面 → 渦 → 明るく戻る
    const col = (a, b) => a.map((v, i) => Math.round(lerp(lerp(v, b[i], storm), [185, 225, 235][i], dawn)));
    const g = x.createRadialGradient(cx, cy, 10, cx, cy, Math.max(W, H) * .7);
    g.addColorStop(0, `rgba(${col([70, 150, 165], [120, 20, 70])},${.34 * on})`); g.addColorStop(1, `rgba(${col([10, 55, 80], [20, 0, 25])},${.66 * on})`);
    x.fillStyle = g; x.fillRect(0, 0, W, H);
    for (let i = 0; i < 260; i++) { // 風：線ではなく、渦に流れる粒ともや
      const r = 30 + rnd(i) * W * .8, a = rnd(i + 3) * 6.283 + clock * (.5 + storm * 3.2) * (.4 + rnd(i + 7)), big = i % 6 === 0;
      blot(x, cx + Math.cos(a) * r + (rnd(i + 13) - .5) * 30, cy + Math.sin(a) * r * .66 + (rnd(i + 15) - .5) * 60, big ? 26 + rnd(i + 11) * 34 : 1.5 + rnd(i + 11) * 4.5, storm > .5 && i % 3 === 0 ? '255,150,190' : '200,255,230', on * (big ? .13 : .6) * (1 - dawn * .7));
    }
    if (t > LAND && t < LAND + 1200) for (let i = 0; i < 46; i++) { const k = seg(t, LAND + rnd(i) * 250, LAND + 900 + rnd(i + 2) * 300), a = rnd(i + 4) * 6.283, d = 12 + k * W * (.08 + rnd(i + 6) * .26); blot(x, cx + Math.cos(a) * d, cy + Math.sin(a) * d * .6 - Math.sin(k * 3.14) * 26 * rnd(i + 8), 3 + rnd(i + 9) * 9, '220,255,245', (1 - k) * .8); }
    // 広がる風：輪の線ではなく、散らばるもやと粒
    { const k = seg(t, RIP - 500, RIP + 1300); if (k > 0 && k < 1) for (let i = 0; i < 150; i++) { const a = rnd(i + 20) * 6.283 + k, d = k * W * (.45 + rnd(i + 33) * .55), big = i % 5 === 0; blot(x, cx + Math.cos(a) * d, cy + Math.sin(a) * d * .78, big ? 22 + rnd(i) * 30 : 2 + rnd(i) * 6, '170,255,220', (1 - k) * (big ? .3 : .85)); } }
    // 大きな羽：揺れながら降りる → 着水 → 起き上がって回る → 光になって消える
    const fall = io(seg(t, 0, LAND)), rise = io(seg(t, 3600, 4800)), spin = Math.max(0, t - 4250) / 1000;
    const fx_ = cx + Math.sin(fall * 9.4) * W * .22 * (1 - fall), fy = lerp(lerp(-120, cy, fall), cy - H * .17, rise);
    const flip = Math.cos(spin < 1.2 ? 8 * spin * spin : 11.5 + 19 * (spin - 1.2));
    const shown = 1 - io(seg(t, 8000, 8900));
    if (rise > .5) for (let i = 0; i < 70; i++) { const u = (rnd(i + 50) + clock * (.15 + rnd(i + 51) * .2)) % 1, a = rnd(i + 52) * 6.283 + clock * (1 + rnd(i + 53)), d = W * (.05 + rnd(i + 54) * .16), big = i % 6 === 0; blot(x, fx_ + Math.cos(a) * d, fy + (.5 - u) * H * .3, big ? 36 : 2 + rnd(i + 55) * 4, i % 3 ? '255,228,160' : '170,255,215', Math.sin(u * 3.14) * rise * shown * (big ? .22 : .85)); }
    plume(fx_, fy, H * .27, lerp(1.15 + Math.sin(fall * 12) * .35 * (1 - fall), 0, rise), shown, Math.max(.12, Math.abs(flip)) * Math.sign(flip || 1));
    // 相手の札：回る → 順に割れる → 破片が墓地へ
    for (const [n, o] of targets.entries()) {
      if (t < o.hit) {
        const k = seg(t, 5000, o.hit), turn = Math.cos(Math.PI * 2 * 8 * k * k), lift = io(seg(t, 4750, 5700)) * 12;
        card(o.img, o.x, o.y - lift, o.w, o.h, turn);
        if (o.name && Math.abs(turn) > .9) { x.fillStyle = 'rgba(15,9,5,.75)'; x.fillRect(o.x - o.w * .41, o.y - lift + o.h * .32, o.w * .82, o.h * .13); x.fillStyle = 'rgb(240,220,196)'; x.font = `600 ${Math.max(7, o.w * .1)}px sans-serif`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(o.name, o.x, o.y - lift + o.h * .39, o.w * .8); }
        continue;
      }
      const p = seg(t, o.hit, o.hit + 800), q = io(seg(t, o.hit + 800, o.hit + 1900));
      if (q < 1) for (let i = 0; i < 12; i++) {
        const u = (i % 3) / 3, v = Math.floor(i / 3) / 4, a = rnd(n * 40 + i) * 6.283, d = (1 - (1 - p) ** 3) * (30 + rnd(i + n) * 70);
        const px = lerp(o.x + (u - .33) * o.w + Math.cos(a) * d, o.gy.x, q), py = lerp(o.y + (v - .37) * o.h + Math.sin(a) * d, o.gy.y, q) - Math.sin(q * Math.PI) * 60;
        x.save(); x.translate(px, py); x.rotate((p * 5 + q * 4) * (rnd(i + 17) - .5) * 2); x.globalAlpha = 1 - seg(q, .85, 1);
        const sw = o.w / 3 * (1 - .6 * q), sh = o.h / 4 * (1 - .6 * q);
        // 角の丸いいびつなかけら
        x.beginPath(); for (let k = 0; k <= 7; k++) { const g = k / 7 * 6.283, r = .42 + rnd(i * 9 + n + (k % 7)) * .22, qx = Math.cos(g) * sw * r, qy = Math.sin(g) * sh * r; if (!k) x.moveTo(qx, qy); else x.quadraticCurveTo(Math.cos(g - .45) * sw * r * 1.12, Math.sin(g - .45) * sh * r * 1.12, qx, qy); } x.closePath(); x.clip();
        x.drawImage(o.img, u * o.img.width, v * o.img.height, o.img.width / 3, o.img.height / 4, -sw / 2, -sh / 2, sw, sh);
        x.restore(); blot(x, px, py, sw * .8, '190,255,235', .25 * (1 - q));
      }
      const f = seg(t, o.hit, o.hit + 450); if (f < 1) for (let i = 0; i < 16; i++) { const a = rnd(i + n * 20) * 6.283, d = o.w * f * (.3 + rnd(i + 3) * 1.1); blot(x, o.x + Math.cos(a) * d, o.y + Math.sin(a) * d, o.w * (.12 + rnd(i + 5) * .3), '225,255,240', (1 - f) * .7); }
      for (let k = 0; k < 3; k++) { const age = seg(t, o.hit + k * 40, o.hit + 1800); if (age > 0 && age < 1) plume(o.x + (k - 1) * 46 * age + Math.sin(age * 9 + k) * 14, o.y - Math.sin(age * 2.6) * 60 + age * 40, 52, Math.sin(age * 7 + k * 2) * 1.2, Math.min(1, (1 - age) * 2)); }
    }
    // 発動した羽根帚：手札から出て置かれ、最後に使った側の墓地へ
    if (slot && gy && hand) {
      const inK = io(seg(t, 0, 650)), outK = io(seg(t, 8800, END - 150));
      if (outK < 1) { const a = outK > 0 ? slot : { x: hand.x, y: hand.y }, b = outK > 0 ? gy : slot, k = outK > 0 ? outK : inK, w = cardW * (outK > 0 ? 1 - .25 * outK : 1); card(face, lerp(a.x, b.x, k), lerp(a.y, b.y, k) - Math.sin(k * Math.PI) * 60, w, w * 86 / 59); }
    }
  };

  let raf = 0, t0 = null, el = 0, over = false;
  const close = () => { if (over) return; over = true; cancelAnimationFrame(raf); sound.stop(); cv.remove(); for (const e of hidden) e.style.visibility = ''; };
  const tick = now => { if (over) return; t0 ??= now; el = now - t0; if (el < END) { draw(el); raf = requestAnimationFrame(tick); } else { close(); onDone?.(); } };
  draw(0); sound.play(() => el); raf = requestAnimationFrame(tick);
  return { close, seek: draw };
}
