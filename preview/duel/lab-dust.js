// 砂塵のバリア（3D）。合格した2Dの流れ：自分の側から砂嵐がにじみながら押し寄せる → 相手の攻撃表示モンスターが飲まれて、順に裏返って横向きになる
import { THREE } from './lab-3d.js';
import { seg, io, out, lerp, SEEDS, FADE_AT, FADE, run, fail } from './lab-common.js';
import { stage, tex, canvas, makeCard, faceCanvas, backCanvas, shadow, mist, CW, CH } from './lab-momo.js';

const COME = 500, FLIPS = 2000;

/** 砂の煙のかたまり（ざらつきのある、にじんだ丸） */
function puffCanvas() {
  const c = canvas(128, 128), x = c.getContext('2d');
  for (let i = 0; i < 60; i++) { const [a, b, d] = SEEDS[i], px = 64 + (a - .5) * 66, py = 64 + (b - .5) * 66, r = 10 + d * 20, g = x.createRadialGradient(px, py, 0, px, py, r); g.addColorStop(0, 'rgba(255,255,255,.16)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(px - r, py - r, r * 2, r * 2); }
  return c;
}

function main() {
  const st = stage(), { scene } = st;
  const fog = mist(scene, 0x3a2408, 0xa87c40);
  const back = tex(backCanvas());
  const cards = [['相手A', 20, 280], ['相手B', 200, 30], ['相手C', 280, 160]].map(([n, h], i) => {
    const card = makeCard(tex(faceCanvas(n, '#c99d4c', h)), back); scene.add(card);
    return { card, sh: shadow(scene, st.dot), x: (i - 1) * 1.25, y: 1.5 };
  });
  const smoke = st.particles(240, false), grain = st.particles(520, true);
  const puffT = tex(puffCanvas()); smoke.u.map.value = puffT;

  run(t => {
    const clock = performance.now() / 1000, end = 1 - io(seg(t, FADE_AT, FADE_AT + FADE));
    fog(.5 * io(seg(t, 0, 900)) * end, clock * 2.2);
    smoke.begin(); grain.begin();
    // 嵐の先頭：手前から奥へ
    const adv = io(seg(t, COME, FLIPS + 500)), front = lerp(-5.4, 3.4, adv), on = io(seg(t, COME - 300, COME + 400)) * end;
    for (let i = 0; i < 220; i++) {
      const [a, b, c, d] = SEEDS[i];
      const lag = b * b * 3.8, x = ((a * 7.4 + clock * (.5 + c * 1.5) * (i % 2 ? 1 : -1)) % 7.4 + 7.4) % 7.4 - 3.7, y = front - lag + Math.sin(clock * 2 + i) * .18, z = .3 + c * 1.5 + Math.max(0, 1 - lag) * .5;
      const tone = i % 4 === 0 ? [.36, .24, .12] : i % 3 ? [.74, .58, .34] : [.9, .76, .52];
      smoke.put(x, y, z, 1.1 + d * 1.7, tone, on * (.62 - lag * .12));
    }
    for (let i = 0; i < 420; i++) {
      const [a, b, c] = SEEDS[i % 400], f = (a + clock * (.35 + c * .6) + i * .013) % 1, x = f * 7 - 3.5, y = front - b * b * 4 + Math.sin(f * 9 + i) * .22;
      grain.put(x, y, .4 + c * 1.9, .025 + c * .06, [2, 1.5, .8], on * .75 * Math.sin(f * Math.PI));
    }
    let shake = .025 * on * Math.sin(Math.PI * seg(t, COME, FLIPS + 900));
    cards.forEach((c, i) => {
      const at = FLIPS + i * 170, hit = seg(t, at - 260, at), flip = io(seg(t, at, at + 760));
      const quake = hit * (1 - flip), up = Math.sin(flip * Math.PI);
      c.card.position.set(c.x + Math.sin(t / 21 + i) * .07 * quake, c.y + up * .35 + Math.cos(t / 27 + i) * .05 * quake, .08 + up * 1.5);
      c.card.rotation.set(up * .5, 0, 0);
      c.card.rotateZ(flip * Math.PI / 2 + Math.sin(t / 33 + i) * .09 * quake);
      c.card.rotateY(flip * Math.PI);
      c.card.opacity(io(seg(t, 0, 400)));
      c.sh(c.x + c.card.position.z * .1, c.y - c.card.position.z * .15, lerp(CW, CH, flip) * 1.5, lerp(CH, CW, flip) * 1.4, Math.max(.12, .55 - c.card.position.z * .2));
      const land = seg(t, at + 760, at + 1300);
      if (land > 0 && land < 1) { shake = Math.max(shake, .03 * (1 - land)); for (let n = 0; n < 16; n++) { const [a, b, d] = SEEDS[250 + i * 16 + n], g = a * 6.28, r = out(land) * (.5 + b * .7); smoke.put(c.x + Math.cos(g) * r, c.y + Math.sin(g) * r * .6, .15 + d * .3, .4 + land, [.85, .7, .46], .55 * (1 - land)); } }
    });
    smoke.end(); grain.end();
    st.render(shake);
  });
}
try { main(); } catch (e) { fail(e); }
