// PixiJS 版（2D の WebGL）：光のにじみ＝ぼかし＋足し算の重ね、ゆがみ＝DisplacementFilter、粒＝スプライト
import { TOTAL, state, seg, out, lerp, SEEDS, boardCanvas, cardCanvas, chestCanvas, dotCanvas, CHEST, run, fail } from './lab-common.js';
const P = window.PIXI;

async function main() {
  const app = new P.Application();
  await app.init({ resizeTo: window, antialias: true, autoDensity: true, resolution: Math.min(2, devicePixelRatio || 1), preference: 'webgl', autoStart: false });
  document.body.appendChild(app.canvas);
  const [baseC, lidC] = await Promise.all([chestCanvas('base'), chestCanvas('lid')]);
  const tex = c => P.Texture.from(c);
  const dot = tex(dotCanvas());
  const spr = (t, parent, o = {}) => { const s = new P.Sprite(t); s.anchor.set(.5); Object.assign(s, o); parent.addChild(s); return s; };

  const world = new P.Container(); app.stage.addChild(world);
  const ground = new P.Container(); world.addChild(ground);
  const board = new P.Sprite(); ground.addChild(board);
  const dark = new P.Graphics(); ground.addChild(dark);
  // ゆがみの元になる波の絵（盤面だけをゆがめる）
  const nc = document.createElement('canvas'); nc.width = nc.height = 256;
  { const x = nc.getContext('2d'), d = x.createImageData(256, 256); for (let y = 0; y < 256; y++) for (let i = 0; i < 256; i++) { const dx = i - 128, dy = y - 128, r = Math.hypot(dx, dy), a = Math.atan2(dy, dx), k = Math.max(0, 1 - r / 128), w = Math.sin(r / 9 + a * 2) * k, o = (y * 256 + i) * 4; d.data[o] = 128 + 127 * w * Math.cos(a + 1.6); d.data[o + 1] = 128 + 127 * w * Math.sin(a + 1.6); d.data[o + 2] = 128; d.data[o + 3] = 255; } x.putImageData(d, 0, 0); }
  const warpMap = spr(tex(nc), world); warpMap.renderable = false;
  const warp = new P.DisplacementFilter({ sprite: warpMap, scale: 0 });

  const hole = new P.Container(); world.addChild(hole);
  const hc = document.createElement('canvas'); hc.width = hc.height = 256;
  { const x = hc.getContext('2d'), g = x.createRadialGradient(128, 128, 0, 128, 128, 128); g.addColorStop(0, '#000'); g.addColorStop(.6, '#000'); g.addColorStop(.74, 'rgba(25,0,50,.96)'); g.addColorStop(.86, 'rgba(140,70,230,.75)'); g.addColorStop(1, 'rgba(90,30,170,0)'); x.fillStyle = g; x.fillRect(0, 0, 256, 256); }
  const sc = document.createElement('canvas'); sc.width = sc.height = 256;
  { const x = sc.getContext('2d'); x.translate(128, 128); x.lineCap = 'round'; for (let i = 0; i < 7; i++) for (let k = 0; k < 24; k++) { const p = k / 24, pt = v => { const r = 118 * (1 - v * .85), a = i / 7 * Math.PI * 2 + v * 3.4; return [Math.cos(a) * r, Math.sin(a) * r]; }; x.strokeStyle = `rgba(180,110,255,${.7 * (1 - p) ** 1.5})`; x.lineWidth = 5 * (1 - p) + .5; x.beginPath(); x.moveTo(...pt(p)); x.lineTo(...pt((k + 1) / 24)); x.stroke(); } }
  const disc = spr(tex(hc), hole), swirl = spr(tex(sc), hole, { blendMode: 'add' });

  const chest = new P.Container(); world.addChild(chest);
  const base = spr(tex(baseC), chest);
  const inside = new P.Graphics(); chest.addChild(inside);
  const card = spr(tex(cardCanvas()), chest);
  const lid = spr(tex(lidC), chest);

  // にじむ光の層（ぼかして足し算で重ねる）
  const bloom = new P.Container(); bloom.blendMode = 'add'; world.addChild(bloom);
  const blur = new P.BlurFilter({ strength: 10, quality: 2, resolution: .5 }); bloom.filters = [blur];
  const aura = spr(dot, bloom, { tint: 0xffc83c }), core = spr(dot, bloom, { tint: 0xfff3c0 });
  const rays = new P.Graphics(); bloom.addChild(rays);
  for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2; rays.moveTo(0, 0).lineTo(Math.cos(a - .07) * 1000, Math.sin(a - .07) * 1000).lineTo(Math.cos(a + .07) * 1000, Math.sin(a + .07) * 1000).closePath(); }
  rays.fill({ color: 0xffd75a, alpha: .16 });

  const parts = new P.Container(); world.addChild(parts);
  const pool = Array.from({ length: 240 }, () => spr(dot, parts, { blendMode: 'add', visible: false }));
  const flash = new P.Graphics(); app.stage.addChild(flash);

  let W = 0, H = 0, U = 0, cx = 0, cy = 0;
  const layout = () => {
    W = app.screen.width; H = app.screen.height; cx = W / 2; cy = H / 2; U = Math.min(260, W * .44, H * .36);
    board.texture?.destroy?.(false); board.texture = tex(boardCanvas(Math.round(W), Math.round(H)));
  };

  run(t => {
    if (app.screen.width !== W || app.screen.height !== H) layout();
    const S = state(t), k = U / CHEST.w, ch = CHEST.h * k, F = S.fade;
    world.position.set(S.shake * U * .05, 0);
    dark.clear().rect(0, 0, W, H).fill({ color: 0x07040f, alpha: S.dark * F });
    // ゆがみ：穴が開いている間だけ、盤面が渦に引っ張られる（開いた瞬間の波も）
    const pulse = t > 3300 ? (1 - seg(t, 3300, 4100)) : 0, str = (S.hole * 26 + pulse * 50) * F;
    ground.filters = str > .5 ? [warp] : null; warp.scale.set(str, str);
    warpMap.position.set(cx, cy); warpMap.width = warpMap.height = U * (2.4 + 1.6 * seg(t, 3300, 4100)); warpMap.rotation = t / 700;

    hole.position.set(cx, cy); hole.alpha = F * Math.min(1, S.hole * 1.5); hole.scale.set((U * 1.7 / 256) * Math.max(.01, S.hole));
    swirl.rotation = t / 320; disc.rotation = 0; swirl.scale.set(.92);

    // 櫃：転がりながら穴へ
    const R = S.roll, wob = Math.sin(R * Math.PI * 2);
    chest.visible = S.chestIn > 0 && R < 1;
    chest.position.set(cx + wob * U * .2 * (1 - R), cy - Math.sin(R * Math.PI) * ch * .22);
    chest.rotation = R * R * Math.PI * 5;
    chest.scale.set(lerp(.7, 1, S.chestIn) * (1 - R * R), lerp(.7, 1, S.chestIn) * (1 - R * R) * (1 - .35 * Math.abs(Math.sin(R * Math.PI * 3))));
    chest.alpha = S.chestIn; base.tint = lid.tint = R > 0 ? new P.Color([1 - .8 * R, 1 - .85 * R, 1 - .6 * R]).toNumber() : 0xffffff;
    base.width = lid.width = U; base.height = lid.height = ch;
    lid.x = S.lid * CHEST.slide * k;
    inside.clear(); if (S.lid > .001) inside.roundRect(-63 * k, -41 * k, 126 * k, 82 * k, 5 * k).fill(0x0a0602).stroke({ color: 0xffd75a, width: 2 * k, alpha: .8 });
    const cw = U * .36;
    card.visible = S.cardOn; card.width = cw * lerp(1.25, .15, S.sink) * lerp(1.15, 1, S.cardIn); card.height = card.width * 344 / 236;
    card.y = lerp(-ch * .95, 0, S.sink); card.rotation = S.sink * .35; card.alpha = S.cardIn * (1 - seg(S.sink, .75, 1));

    aura.position.set(cx, cy); aura.width = aura.height = U * 3.4; aura.alpha = S.glow * .8 * F * (1 - S.hole);
    core.position.set(cx, cy); core.width = core.height = U * (1 + .8 * S.lid); core.alpha = Math.max(S.glow * .5, S.lid * .75) * F * (1 - S.sink * .6);
    rays.position.set(cx, cy); rays.rotation = t / 2400; rays.alpha = S.glow * F * (1 - S.hole);

    // 粒：金の粒（立ちのぼる）／蓋が閉じた火花／紫の粒（穴から）
    let n = 0;
    const put = (x, y, size, color, alpha) => { const p = pool[n++]; if (!p) return; p.visible = true; p.position.set(x, y); p.width = p.height = size; p.tint = color; p.alpha = alpha; };
    const gold = (1 - seg(t, 2900, 3600)) * seg(t, 100, 500);
    if (gold > 0) for (let i = 0; i < 90; i++) { const [a, b, c, d] = SEEDS[i], p = (t / (1100 + c * 1200) + b) % 1; put(cx + (a - .5) * U * 2.6 + Math.sin(t / 400 + d * 9) * 6, cy + U * .9 - p * U * 2.1, 4 + d * 12, i % 3 ? 0xffd75a : 0xfff6c8, gold * Math.sin(p * Math.PI)); }
    if (S.spark > 0) for (let i = 90; i < 140; i++) { const [a, b] = SEEDS[i], g = a * Math.PI * 2, r = U * (.5 + out(1 - S.spark) * (.4 + b * .8)); put(cx + Math.cos(g) * r, cy + Math.sin(g) * r * .75, 5 + b * 10, 0xfff2b0, S.spark); }
    if (S.hole > 0) for (let i = 140; i < 240; i++) { const [a, b, c] = SEEDS[i], p = (t / (700 + c * 900) + b) % 1, g = a * Math.PI * 2 + p * 2.6, r = U * (.45 + p * .75); put(cx + Math.cos(g) * r, cy + Math.sin(g) * r - p * 30, (1 - p) * 20 + 4, i % 4 ? 0xb46cff : 0xe7c8ff, S.hole * (1 - p) * F * Math.min(1, p * 5)); }
    for (let i = n; i < pool.length; i++) pool[i].visible = false;

    parts.alpha = F;
    if (R >= 1 || t > 5000) bloom.visible = false; else bloom.visible = true;
    flash.clear(); if (S.flash > 0) flash.rect(0, 0, W, H).fill({ color: 0xffd65a, alpha: S.flash * .7 });
    app.render();
  });
}
main().catch(fail);
