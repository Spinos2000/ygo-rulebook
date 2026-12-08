// ブラック・ホールの 2D 版：3D の流れ（浮く → 超スローと暗転 → 黒い球 → 吸い込み → 凪ぐ → 札が落ちて枠へ戻る）を、平らな絵で作り直した物
import { reading, timing, cuesFor, goneAt, soundFor, graveCounts, CODE, LEAD } from './lab-hole-real.js?v=20261206034006';
const seg = (t, a, b) => Math.max(0, Math.min(1, (t - a) / (b - a))), io = k => k * k * (3 - 2 * k), lerp = (a, b, k) => a + (b - a) * k;
const rnd = n => { const v = Math.sin(n * 91.73 + 7.1) * 43758.5453; return v - Math.floor(v); };
/** ふちのない光のかたまり */
const blot = (x, px, py, r, rgb, a) => { if (a <= 0 || r <= 0) return; const g = x.createRadialGradient(px, py, 0, px, py, r); g.addColorStop(0, `rgba(${rgb},${a})`); g.addColorStop(1, `rgba(${rgb},0)`); x.fillStyle = g; x.fillRect(px - r, py - r, r * 2, r * 2); };
export async function load() {}

export function play({ host, root, onDone }) {
  const real = reading(host), W = innerWidth, H = innerHeight, dpr = Math.min(1.5, devicePixelRatio || 1);
  const cv = document.createElement('canvas'); cv.width = W * dpr; cv.height = H * dpr;
  cv.style.cssText = `position:fixed;left:0;top:0;width:${W}px;height:${H}px;pointer-events:none;z-index:60`; root.appendChild(cv);
  const x = cv.getContext('2d'); x.scale(dpr, dpr);
  // 演出はLP欄より下・自分の手札より上だけに描く（手札とLPには被せない）
  const edge = (q, k) => { const e = real.root.querySelector(q)?.getBoundingClientRect(); return e && e.height ? e[k] : null; };
  const top = edge('#side0', 'bottom') ?? 0, bottom = Math.max(top + 200, edge('#hand0', 'top') ?? H);
  x.beginPath(); x.rect(0, top, W, bottom - top); x.clip();
  const box = e => { const q = e.getBoundingClientRect(); return { x: q.left + q.width / 2, y: q.top + q.height / 2, w: q.width, h: q.height }; };
  const board = box(real.root.getElementById('board')), cx = board.x, cy = board.y;
  const R = Math.min(W, H) * .1, C = { x: W / 2, y: Math.max(top + R + 8, board.y - board.h * .53) };
  const cardW = (w, h) => Math.min(w, h) * .94;
  let order = 0;
  const cards = real.targets.map((o, i) => {
    const b = box(o.el), w = cardW(b.w, b.h), img = o.back ? host.fx3dBack() : host.fx3dCard(o.card.code);
    return { ...o, x: b.x, y: b.y, w, h: w * 86 / 59, turn: b.w > b.h ? Math.PI / 2 : 0, img, i, start: o.destroy ? goneAt(order++) - 1700 : 0, gy: box(real.root.querySelector(`[data-pile="${o.to}:gy"]`) || o.el), name: o.back ? o.el.querySelector('.bn')?.textContent : '' };
  });
  const doomed = order, T = timing(doomed);
  const slot = real.slot && box(real.slot), gy = real.gy && box(real.gy), hand = real.hand && box(real.hand), face = host.fx3dCard(CODE);
  const rest = cards.filter(c => !c.destroy);
  const side = px => Math.max(-.8, Math.min(.8, (px - cx) / (board.w / 2 || 1)));
  const sound = soundFor(cuesFor(doomed, [...rest.map(c => side(c.x)), ...(slot ? [side(slot.x)] : [])]));
  const counts = graveCounts(real, cards.filter(c => c.destroy).map((c, i) => ({ to: c.to, at: goneAt(i) + 800 })), T.END);
  const find = uid => real.root.querySelector(`#board [data-uid="${uid}"]`);
  const hide = (uid, on) => { const e = uid == null ? null : find(uid); if (e) e.style.visibility = on ? 'hidden' : ''; };

  const card = (img, px, py, w, h, rot = 0, sx = 1, sy = 1, dir = 0, alpha = 1) => { if (alpha <= 0) return; x.save(); x.globalAlpha = alpha; x.translate(px, py); x.rotate(dir); x.scale(sx, sy); x.rotate(rot - dir); x.shadowColor = 'rgba(0,0,0,.45)'; x.shadowBlur = 8; x.shadowOffsetY = 5; x.drawImage(img, -w / 2, -h / 2, w, h); x.restore(); };

  const draw = at_ => {
    x.clearRect(0, 0, W, H);
    const t = at_ - LEAD;
    hide(real.uid, true);
    if (t < 0) { // 発動した札を手札から出して置き、見せる
      counts.set(0);
      if (slot && hand) { const up = io(seg(at_, 0, 520)), down = io(seg(at_, 560, 850)), big = 1 + .35 * up * (1 - down), w = cardW(slot.w, slot.h) * big; card(face, lerp(hand.x, slot.x, up), lerp(hand.y, slot.y, up) - 40 * up * (1 - down), w, w * 86 / 59); }
      return;
    }
    const clock = t / 1000, dark = io(seg(t, 1100, 2000)) * (1 - io(seg(t, T.FALL, T.FALL + 900)));
    const born = io(seg(t, 2000, 2900)), gone = io(seg(t, T.FALL - 250, T.FALL + 350)), power = born * (1 - gone), pulling = io(seg(t, 2900, 3800)) * (1 - io(seg(t, T.FALL - 100, T.FALL + 350)));
    const shake = (t < 1800 ? 1.6 * io(seg(t, 0, 250)) * (1 - io(seg(t, 1100, 1800))) : 0) + pulling * 4;
    x.save(); x.translate(Math.sin(t / 23) * shake, Math.cos(t / 31) * shake);
    // 背景：宇宙の暗さと、球へ落ち込む渦の粒
    x.fillStyle = `rgba(3,9,14,${.72 * dark})`; x.fillRect(-10, -10, W + 20, H + 20);
    if (dark > 0) for (let i = 0; i < 300; i++) {
      const f = (rnd(i) + clock * (.05 + rnd(i + 1) * .08) * (1 + pulling)) % 1, r = R + (1 - f) ** 1.5 * Math.max(W, H) * .8;
      const a = (i % 3) / 3 * 6.283 + (rnd(i + 2) - .5) * 1.4 - 2.4 * Math.log(r / 60 + .35) + clock * (.3 + 90 / (r + 60)), big = i % 7 === 0;
      blot(x, C.x + Math.cos(a) * r, C.y + Math.sin(a) * r * .85, big ? 24 + rnd(i + 3) * 34 : 1.2 + rnd(i + 3) * 3.4, i % 4 ? '120,215,240' : '190,255,215', dark * Math.sin(f * Math.PI) * (big ? .13 : .8));
    }
    // 黒い球：まだらな光に包まれた、真っ黒な球
    if (power > 0) {
      const r = R * born * (1 - gone * gone) * (1 + .03 * Math.sin(clock * 5));
      for (let i = 0; i < 90; i++) { const a = rnd(i + 40) * 6.283 + clock * (.5 + rnd(i + 41)), d = r * (.95 + rnd(i + 42) * .75); blot(x, C.x + Math.cos(a) * d, C.y + Math.sin(a) * d, r * (.12 + rnd(i + 43) * .38), i % 3 ? '150,220,255' : '210,255,230', power * (.14 + rnd(i + 44) * .3)); }
      x.fillStyle = '#000'; x.beginPath(); x.arc(C.x, C.y, Math.max(0, r), 0, 7); x.fill();
    }
    const lift = (c, tt) => { const k = io(seg(tt, 150 + rnd(c) * 500, 1450 + rnd(c) * 500)), s = Math.min(tt, 1100) / 1000 + Math.max(0, tt - 1100) / 6000; return { dx: Math.sin(s * 2.4 + c) * 5 * k, dy: (-14 - rnd(c + 3) * 16 + Math.cos(s * 2 + c) * 4) * k, rot: (rnd(c + 5) - .5) * .45 * k }; };
    /** 浮く → 落ちる → 枠へ戻る */
    const floating = (n, px, py, base) => {
      const start = T.FALL + rnd(n * 13 + 2) * 520, dur = 430 + rnd(n * 13 + 3) * 200, from = lift(n, Math.min(t, start)), p = seg(t, start, start + dur);
      const home = io(seg(t, T.BACK + rnd(n * 13 + 1) * 250, T.BACK + 550 + rnd(n * 13 + 1) * 250));
      const ox = (rnd(n * 13 + 4) - .5) * 26, oy = (rnd(n * 13 + 5) - .5) * 20, oz = (rnd(n * 13) - .5) * .9;
      return { x: px + lerp(lerp(from.dx, ox, p), 0, home), y: py + lerp(lerp(from.dy, oy, p * p), 0, home), rot: base + lerp(lerp(from.rot, oz, p), 0, home) };
    };
    for (const c of cards) {
      if (!c.destroy) {
        const home = t > T.END - 200; hide(c.uid, !home); if (home) continue;
        const f = floating(c.i, c.x, c.y, c.turn); card(c.img, f.x, f.y, c.w, c.h, f.rot);
        if (c.name) { x.save(); x.translate(f.x, f.y); x.rotate(f.rot); x.fillStyle = 'rgba(15,9,5,.75)'; x.fillRect(-c.w * .43, c.h * .3, c.w * .86, c.h * .14); x.fillStyle = 'rgb(240,220,196)'; x.font = `700 ${Math.max(7, c.w * .11)}px sans-serif`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(c.name, 0, c.h * .37, c.w * .8); x.restore(); }
        continue;
      }
      hide(c.uid, true);
      const f = lift(c.i, Math.min(t, c.start)), p = seg(t, c.start, c.start + 1700), pull = p * p * p;
      const sx0 = c.x + f.dx - C.x, sy0 = c.y + f.dy - C.y, rr = Math.hypot(sx0, sy0) * (1 - pull), a = Math.atan2(sy0, sx0) + pull * 2.1;
      const px = C.x + Math.cos(a) * rr, py = C.y + Math.sin(a) * rr, stretch = 1 + io(seg(p, .12, .9)) * 2.4, small = 1 - io(seg(p, .55, 1)) * .93;
      if (p < 1) card(c.img, px, py, c.w * small, c.h * small, c.turn + f.rot, stretch, 1 / Math.sqrt(stretch), p > 0 ? a : 0, 1 - seg(p, .9, 1));
      const go = seg(t, c.start + 1700, c.start + 2600);
      if (go > 0 && go < 1) for (let n = 0; n < 14; n++) { const e = io(Math.max(0, Math.min(1, go * 1.25 - n * .016))); blot(x, lerp(C.x, c.gy.x, e), lerp(C.y, c.gy.y, e) - Math.sin(e * Math.PI) * 40, n ? 5 - n * .25 : 12, n % 2 ? '190,255,215' : '120,215,240', Math.sin(go * Math.PI) * (1 - n / 16)); }
    }
    if (slot && gy) { // 発動した札：一緒に浮いて落ち、最後に使った側の墓地へ
      const out = io(seg(t, T.END - 650, T.END - 40)), w = cardW(slot.w, slot.h), f = floating(99, slot.x, slot.y, 0);
      if (out < 1) card(face, lerp(f.x, gy.x, out), lerp(f.y, gy.y, out) - Math.sin(out * Math.PI) * 50, w, w * 86 / 59, f.rot);
    }
    x.restore();
    counts.set(t);
  };

  const end = T.END + LEAD;
  let raf = 0, t0 = null, el = 0, over = false;
  const close = () => { if (over) return; over = true; cancelAnimationFrame(raf); sound.stop(); cv.remove(); counts.restore(); for (const c of cards) hide(c.uid, false); hide(real.uid, false); };
  const tick = now => { if (over) return; t0 ??= now; el = now - t0; if (el < end) { draw(el); raf = requestAnimationFrame(tick); } else { close(); onDone?.(); } };
  draw(0); sound.play(() => el); raf = requestAnimationFrame(tick);
  return { close, seek: draw };
}
