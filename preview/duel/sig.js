// カードごとの専用演出（キャンバスに描く）。強力な制限カードの発動を、カード名と効果に合わせて見せる。
// playSignature() は演出が終わったら解決する Promise を返す。カードの位置は画面上の四角（getBoundingClientRect）で受け取る
import { cardImg, backImg, fusionVortex, SOFT_OUT, soft } from './fx.js?v=20261212-2040-8d38e5deac';
import { boardPath } from './board-tilt.js?v=20261212-2040-8d38e5deac';
const TAU = Math.PI * 2;
/** 画面の部品で作った演出の終わり：全体を SOFT_OUT かけて消す */
const softOut = (el, speed) => el.animate([{ opacity: 1 }, { opacity: 0 }], { duration: SOFT_OUT / (speed || 1), easing: 'cubic-bezier(.45,0,.55,1)', fill: 'forwards' }).finished;
/** カード名の帯を、消え始める前にそのまま見せる長さ（ミリ秒。MASTER：読み終われるだけ長く） */
const TITLE_HOLD = 1600;
/** 文字は、見せ終わったら速く消す（そのあとで画面がゆっくり消える） */
const TITLE_OUT = 250;

/* ---------- どのカードにどの演出を使うか ---------- */
const SIG = {
  'ブラック・ホール': 'hole', 'ライトニング・ボルテックス': 'vortex', '激流葬': 'torrent', '聖なるバリアミラーフォース': 'mirror',
  '大嵐': 'storm', 'サイクロン': 'cyclone', 'ハーピィの羽根帚': 'harpie', 'ナイト・ショット': 'night', '神の宣告': 'judgment', '神の警告': 'warning', '奈落の落とし穴': 'pit', '魔宮の賄賂': 'bribe',
  '強欲な壺': 'greed', '強欲で謙虚な壺': 'humble', '増援': 'reinforce', '封印の黄金櫃': 'sarco', 'テラ・フォーミング': 'terra', 'おろかな埋葬': 'foolish', '手札抹殺': 'erase', '手札断殺': 'sever', '次元幽閉': 'prison', 'ディメンション・マジック': 'dimmagic', '混沌帝龍終焉の使者': 'emperor', '融合': 'fusion', 'エネミーコントローラー': 'controller', '死皇帝の陵墓': 'tomb', '月の書': 'moon', '黒き森のウィッチ': 'witch', '苦渋の決断': 'struggle', '龍の鏡': 'mirrordragon', '高等儀式術': 'advritual', '闇の護封剣': 'darksword', '異次元からの帰還': 'dimreturn', '王家の眠る谷ネクロバレー': 'necro', '魔法の筒': 'cylinder', '砂塵のバリアダスト・フォース': 'dust', '死者蘇生': 'revive',
  '早すぎた埋葬': 'burial', 'リビングデッドの呼び声': 'call', '超融合': 'superfusion', '未来融合フューチャー・フュージョン': 'future',
  '洗脳ブレインコントロール': 'brain', '光の護封剣': 'swords', '王宮のお触れ': 'decree', 'スキルドレイン': 'drain',
};
const norm = s => String(s || '').replace(/[\s－\-]/g, '');
/** カード名から専用演出の種類を返す（無ければ null） */
export function sigKey(name) { return SIG[norm(name)] || null; }

/* ---------- 強欲で謙虚な壺の渦（先輩 12-03）：発動した時に生まれ、そのまま3枚を選ぶ画面の背景になる（途中で切りかえない・消さない） ----------
 * 左半分は濃い緑と黒（強欲）、右半分は薄い青と白（謙虚）。中心へゆっくり巻きこまれて混ざり合う。全画面で、専用演出（z26）と選ぶ画面（z28）の下 */
/* ---------- ディメンション・マジック（先輩 12-04）：棺の3段階。選ぶ間も棺を場に残すので、canvas ではなく画面の部品（DOM）で作る ----------
 * dimSeal：選んだ魔法使いの後ろに両開きの棺が現れて封印 → 鎖2本が交差して巻きつき、ナイフ4本が立体的に刺さって揺れる
 * dimOpen：棺のすき間に闇と光の5つの光 → ナイフが消え、鎖がゆっくり外れ、扉が開いて、魔法陣の上に呼び出したモンスターが出る
 * dimBreak（playPickLanding の 'dimbolt'）：破壊するカードに鎖が交差して巻きつき、震えるところへナイフが4本刺さって砕ける */
let coffin = null;
export function dimSealed() { return !!(coffin && coffin.layer.isConnected); }
export function dimClear() { if (coffin) { coffin.layer.remove(); coffin = null; } }
function domKit(root, speed) {
  const layer = document.createElement('div');
  layer.className = 'dim-fx'; layer.style.cssText = 'position:fixed;inset:0;z-index:25;pointer-events:none;overflow:hidden';
  (root.querySelector('.droot') || root).appendChild(layer);
  const sp = speed || 1, ms = v => v / sp;
  const nap = v => new Promise(r => setTimeout(r, ms(v)));
  const run = (el, frames, dur, opt = {}) => el.animate(frames, { duration: ms(dur), fill: 'forwards', ...opt }).finished;
  const box = (html, x, y, w, h, z = 1) => { const el = document.createElement('div'); el.style.cssText = `position:absolute;left:${x - w / 2}px;top:${y - h / 2}px;width:${w}px;height:${h}px;z-index:${z}`; el.innerHTML = html; layer.appendChild(el); return el; };
  return { layer, ms, nap, run, box };
}
const cardCanvas = d => { const img = cardImg(d), c = document.createElement('canvas'); c.width = img.width; c.height = img.height; c.style.cssText = 'width:100%;height:100%'; try { c.getContext('2d').drawImage(img, 0, 0); } catch (e) { /* 絵が読めない時は空 */ } return c; };
const COFFIN_SHAPE = 'M30 2 H70 L98 42 L76 158 H24 L2 42 Z';
const coffinSvg = inner => `<svg viewBox="0 0 100 160" width="100%" height="100%" preserveAspectRatio="none" style="overflow:visible">${inner}</svg>`;
const COFFIN_BACK = coffinSvg(`<path d="${COFFIN_SHAPE}" fill="#14040a" stroke="#c9a24a" stroke-width="3"/><path d="M32 10 H68 L90 43 L71 151 H29 L10 43 Z" fill="#4a0a16" stroke="#7a1020" stroke-width="2"/><path d="M30 20 L38 140 M50 14 V148 M70 20 L62 140" stroke="rgba(0,0,0,.4)" stroke-width="4"/>`);
function coffinDoor(side) {
  const half = side < 0 ? 'M30 2 H50 V158 H24 L2 42 Z' : 'M50 2 H70 L98 42 L76 158 H50 Z', mirror = side < 0 ? '' : 'transform="translate(100 0) scale(-1 1)"';
  return coffinSvg(`<path d="${half}" fill="#221016" stroke="#c9a24a" stroke-width="2.5"/><g ${mirror}><path d="M31 8 H46 V151 H28 L9 43 Z" fill="none" stroke="#6e1a26" stroke-width="2"/><path d="M47 26 V132 M36 54 H47" stroke="#c9a24a" stroke-width="2.4"/><path d="M42 62 C30 56 20 62 12 52 C16 70 24 70 26 66 C28 74 34 74 36 70 C38 76 42 74 46 72 Z" fill="#7a1020" stroke="#c9a24a" stroke-width=".8"/><circle cx="43" cy="92" r="3.4" fill="#c9a24a"/><circle cx="19" cy="45" r="2.2" fill="#c9a24a"/><circle cx="33" cy="14" r="2.2" fill="#c9a24a"/><circle cx="29" cy="145" r="2.2" fill="#c9a24a"/><path d="M20 100 Q34 112 28 130 M26 108 Q38 104 42 116" fill="none" stroke="#8a6a2a" stroke-width="1.2"/></g>`);
}
const KNIFE = '<svg viewBox="0 0 20 80" width="100%" height="100%" style="overflow:visible;filter:drop-shadow(3px 5px 3px rgba(0,0,0,.65))"><circle cx="10" cy="5" r="4.5" fill="#c9a24a" stroke="#4a3004"/><rect x="7" y="8" width="6" height="21" fill="#2a0d12" stroke="#000"/><path d="M7 11 L13 15 M7 17 L13 21 M7 23 L13 27" stroke="#c9a24a" stroke-width="1"/><path d="M1 30 Q10 26 19 30 L17 34 H3 Z" fill="#c9a24a" stroke="#4a3004"/><path d="M5 34 H10 V80 Z" fill="#eef3f8"/><path d="M10 34 H15 L10 80 Z" fill="#7c8a9c"/></svg>';
/** 棺の形（viewBox 100×160）の、高さ v での左のふち */
const coffinEdge = v => v < 42 ? 30 - Math.max(0, v - 2) / 40 * 28 : 2 + Math.min(116, v - 42) / 116 * 22;
/** 2本の鎖を、背後から回して形（棺かカード）のふちに沿わせて交差させる。wrap(ms) で巻きつき、unwrap(ms) でジャリジャリ巻き取られて外れる */
function chains(k, cx, cy, w, h, coffinShape) {
  const NS = 'http://www.w3.org/2000/svg', left = cx - w / 2, top = cy - h / 2;
  const link = Math.max(7, w * .11), gap = link * .78;
  const edge = fy => coffinShape ? coffinEdge(fy * 160) / 100 * w : 0;
  const svg = z => { const holder = k.box('', cx, cy, w, h, z), s = document.createElementNS(NS, 'svg'); s.setAttribute('width', w); s.setAttribute('height', h); s.style.cssText = 'overflow:visible;filter:drop-shadow(0 3px 2px rgba(0,0,0,.75))'; holder.appendChild(s); return s; };
  const back = svg(1), front = svg(7);
  const bands = [1, -1].map((side, n) => {
    const fy0 = .24 + n * .03, fy1 = .72 + n * .03, x0 = edge(fy0), x1 = w - edge(fy1);
    const X = x => side > 0 ? x : w - x;
    const pts = [], quad = (a, c, b, steps) => { for (let i = pts.length ? 1 : 0; i <= steps; i++) { const t = i / steps, u = 1 - t; pts.push([u * u * a[0] + 2 * u * t * c[0] + t * t * b[0], u * u * a[1] + 2 * u * t * c[1] + t * t * b[1]]); } };
    // 背後から回りこんで、ふちへ
    quad([X(w * .5), h * (fy0 - .2)], [X(x0 - w * .5), h * (fy0 - .16)], [X(x0), h * fy0], 16);
    const tail = pts.length - 1;
    quad([X(x0), h * fy0], [X(w * .5), h * ((fy0 + fy1) / 2 + .07)], [X(x1), h * fy1], 24);
    // 反対側のふちから、また背後へ
    quad([X(x1), h * fy1], [X(x1 + w * .1), h * (fy1 + .07)], [X(w * .5), h * (fy1 + .06)], 10);
    const acc = [0]; for (let i = 1; i < pts.length; i++) acc.push(acc[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
    const len = acc[acc.length - 1], frontFrom = acc[tail], frontTo = acc[tail + 24];
    const at = s => { let i = 1; while (i < acc.length - 1 && acc[i] < s) i++; const a = pts[i - 1], b = pts[i], t = (s - acc[i - 1]) / ((acc[i] - acc[i - 1]) || 1); return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, Math.atan2(b[1] - a[1], b[0] - a[0]) * 180 / Math.PI]; };
    const links = Array.from({ length: Math.ceil(len / gap) }, (_, i) => {
      const g = document.createElementNS(NS, 'g'), rx = link * .56, ry = link * .4;
      g.innerHTML = i % 2 ? `<rect x="${-rx}" y="${-ry * .32}" width="${rx * 2}" height="${ry * .64}" rx="${ry * .32}" fill="#aab0bc" stroke="#33373f" stroke-width="1"/>` : `<ellipse rx="${rx}" ry="${ry}" fill="none" stroke="#33373f" stroke-width="${link * .3}"/><ellipse rx="${rx}" ry="${ry}" fill="none" stroke="#c8ced8" stroke-width="${link * .15}"/>`;
      g.style.display = 'none'; return g;
    });
    return { len, frontFrom, frontTo, at, links };
  });
  /** 道の上を鎖が滑る。head = 先頭の位置、tail = 後ろの端の位置 */
  const draw = (b, tail, head, jit) => b.links.forEach((g, i) => {
    const s = head - i * gap;
    if (s < tail || s < 0 || s > b.len) { g.style.display = 'none'; return; }
    const [x, y, deg] = b.at(s), parent = s >= b.frontFrom && s <= b.frontTo ? front : back;
    if (g.parentNode !== parent) parent.appendChild(g);
    g.style.display = '';
    g.setAttribute('transform', `translate(${x + (Math.random() - .5) * jit} ${y + (Math.random() - .5) * jit}) rotate(${deg + (Math.random() - .5) * jit * 6})`);
  });
  const anim = (dur, stagger, f) => new Promise(done => {
    const t0 = performance.now(), total = k.ms(dur), lag = k.ms(stagger);
    const step = () => {
      if (!front.isConnected) return done();
      const now = performance.now() - t0;
      bands.forEach((b, n) => f(b, Math.max(0, Math.min(1, (now - n * lag) / total))));
      if (now < total + lag) requestAnimationFrame(step); else done();
    };
    requestAnimationFrame(step);
  });
  return {
    wrap: dur => anim(dur, 220, (b, p) => draw(b, 0, b.len * (p < .5 ? 2 * p * p : 1 - 2 * (1 - p) * (1 - p)), p < 1 ? 1.6 : 0)),
    // 先頭の側へ引っぱられ、道に沿ったまま背後へ巻き取られていく
    unwrap: dur => anim(dur, 200, (b, p) => { const q = p * p * .4 + p * .6; draw(b, q * b.len * 1.02, b.len + q * b.len, p > 0 && p < 1 ? 3.4 : 0); }),
  };
}
/** ナイフ4本が、ばらばらの場所へ手前（大きい）から奥へ向かって刺さる。onHit は1本ごと */
async function knives(k, cx, cy, w, h, onHit) {
  const size = Math.max(h * .5, 52), out = [], jit = v => (Math.random() - .5) * v;
  // 左上・右下・右上・左下に1本ずつ（偏らず、そろいすぎない）。柄は自分のいる側の外へ向く
  const spots = [[-1, -1], [1, 1], [1, -1], [-1, 1]].map(([x, y]) => [x * .2 + jit(.14), y * .21 + jit(.14), x * (y < 0 ? 50 : 130) + jit(36)]);
  for (const [sx, sy, deg] of spots) {
    // 刃先（下の端）を刺さる点に合わせる
    const el = k.box(KNIFE, cx + sx * w, cy + sy * h - size / 2, size / 4, size, 8); el.style.transformOrigin = '50% 100%';
    el.style.clipPath = 'inset(-30% -60% 12% -60%)';
    const rad = deg * Math.PI / 180, dx = Math.sin(rad) * size * 2, dy = -Math.cos(rad) * size * 2;
    out.push(el);
    await k.run(el, [{ transform: `translate(${dx}px,${dy}px) rotate(${deg}deg) scale(3.2)`, opacity: 0 }, { transform: `translate(${dx * .4}px,${dy * .4}px) rotate(${deg}deg) scale(1.8)`, opacity: 1, offset: .45 }, { transform: `rotate(${deg}deg) scale(1)`, opacity: 1 }], 200, { easing: 'cubic-bezier(.6,0,1,.5)' });
    const flash = k.box('', cx + sx * w, cy + sy * h, size, size, 9); flash.style.cssText += ';border-radius:50%;background:radial-gradient(circle,#fff 0 10%,rgba(255,120,140,.8) 35%,rgba(255,60,90,0) 70%)';
    k.run(flash, [{ transform: 'scale(.3)', opacity: 1 }, { transform: 'scale(1.1)', opacity: 0 }], 260);
    if (onHit) onHit();
    await k.nap(70);
  }
  return out;
}
export function dimSeal(root, info) {
  dimClear();
  const r = info.rect, k = domKit(root, info.speed);
  const w = Math.max(r.width * 1.5, 74), h = w * 1.6, cx = r.left + r.width / 2, cy = r.top + r.height / 2;
  const me = coffin = { layer: k.layer, k, cx, cy, w, h };
  me.done = (async () => {
    const body = k.box('', cx, cy, w, h, 2); me.body = body;
    const part = (html, z) => { const el = document.createElement('div'); el.style.cssText = `position:absolute;inset:0;z-index:${z};backface-visibility:visible`; el.innerHTML = html; body.appendChild(el); return el; };
    body.style.perspective = '420px';
    part(COFFIN_BACK, 1);
    const card = document.createElement('div'); card.style.cssText = `position:absolute;left:${(w - r.width) / 2}px;top:${(h - r.height) / 2}px;width:${r.width}px;height:${r.height}px;z-index:2`; card.appendChild(cardCanvas(info.d)); body.appendChild(card);
    const doors = [-1, 1].map(s => { const el = part(coffinDoor(s), 3); el.style.transformOrigin = s < 0 ? '2% 50%' : '98% 50%'; el.style.transform = `rotateY(${s * 112}deg)`; return { el, s }; });
    me.doors = doors; me.card = card;
    card.style.transform = 'translateY(0)';
    const aura = k.box('', cx, cy, w * 2.2, h * 1.5, 1); aura.style.cssText += ';border-radius:50%;background:radial-gradient(closest-side,rgba(140,10,40,.75),rgba(40,0,30,.5) 55%,rgba(40,0,30,0))';
    k.run(aura, [{ opacity: 0, transform: 'scale(.4)' }, { opacity: 1, transform: 'scale(1)' }], 1500);
    // 棺はモンスターの背後（奥）から現れる。モンスターは手前にいる
    card.style.zIndex = '4';
    await k.run(body, [{ transform: 'translateY(44px) scale(.5)', opacity: 0, filter: 'brightness(.1)' }, { transform: 'translateY(14px) scale(.82)', opacity: .65, filter: 'brightness(.45)', offset: .55 }, { transform: 'none', opacity: 1, filter: 'brightness(1)' }], 1600, { easing: 'cubic-bezier(.4,0,.4,1)' });
    await k.nap(150);
    // 中へ引きこまれる
    await k.run(card, [{ transform: 'scale(1)', filter: 'brightness(1)' }, { transform: 'scale(.82)', filter: 'brightness(.55)' }], 420, { easing: 'ease-in' });
    card.style.zIndex = '2';
    await Promise.all(doors.map(({ el, s }) => k.run(el, [{ transform: `rotateY(${s * 112}deg)` }, { transform: 'rotateY(0deg)' }], 420, { easing: 'cubic-bezier(.7,0,1,.6)' })));
    k.run(body, [{ transform: 'none' }, { transform: 'translateY(6px)' }, { transform: 'translateY(-3px)' }, { transform: 'none' }], 200, { fill: 'none' });
    await k.nap(180);
    me.chains = chains(k, cx, cy, w, h, true);
    await me.chains.wrap(900);
    const shake = () => k.run(body, [{ transform: 'none' }, { transform: 'translate(-7px,3px) rotate(-3.5deg)' }, { transform: 'translate(6px,-2px) rotate(3deg)' }, { transform: 'translate(-3px,1px) rotate(-1.5deg)' }, { transform: 'none' }], 230, { fill: 'none' });
    me.knives = await knives(k, cx, cy, w, h, shake);
    await k.nap(250);
  })().catch(() => {});
  return me.done;
}
/** 呼び出し。to = 呼び出したモンスターの場所の四角、d = そのモンスター */
export async function dimOpen(root, info) {
  const me = coffin; if (!me) return;
  await me.done;
  if (coffin !== me || !me.layer.isConnected) return;
  const { k, cx, cy, w, h, body } = me, r = info.rect, tx = r.left + r.width / 2, ty = r.top + r.height / 2;
  try {
    (me.knives || []).forEach(el => k.run(el, [{ opacity: 1 }, { opacity: 0 }], 500));
    await k.nap(450);
    if (me.chains) await me.chains.unwrap(1100);
    // 扉のすき間が光り、そこから四方へ光が散る。棺は小刻みに震える
    const quake = body.animate([{ transform: 'translate(0,0)' }, { transform: 'translate(-3px,1px) rotate(-1deg)' }, { transform: 'translate(3px,-1px) rotate(1deg)' }, { transform: 'translate(-2px,-1px)' }, { transform: 'translate(0,0)' }], { duration: k.ms(120), iterations: Infinity });
    const R = h * 1.5, rays = Array.from({ length: 28 }, (_, i) => { const a = i / 28 * Math.PI * 2 + (Math.random() - .5) * .18, d = .02 + Math.random() * .045, L = 100, y = (Math.random() - .5) * 30, o = .45 + Math.random() * .55, c = i % 5 === 2 ? 'url(#dimRayV)' : 'url(#dimRay)'; return `<path d="M0 ${y * .5} L${Math.cos(a - d) * L} ${Math.sin(a - d) * L + y} L${Math.cos(a + d) * L} ${Math.sin(a + d) * L + y} Z" fill="${c}" opacity="${o}"/>`; }).join('');
    const light = k.box(`<svg viewBox="-100 -100 200 200" width="100%" height="100%" style="overflow:visible"><defs><radialGradient id="dimRay" gradientUnits="userSpaceOnUse" cx="0" cy="0" r="100"><stop offset="0" stop-color="#fff"/><stop offset=".45" stop-color="#ffe9a8" stop-opacity=".75"/><stop offset="1" stop-color="#ffd25a" stop-opacity="0"/></radialGradient><radialGradient id="dimRayV" gradientUnits="userSpaceOnUse" cx="0" cy="0" r="100"><stop offset="0" stop-color="#fff"/><stop offset=".45" stop-color="#c9a7ff" stop-opacity=".8"/><stop offset="1" stop-color="#6a2bd6" stop-opacity="0"/></radialGradient></defs>${rays}</svg>`, cx, cy, R * 2, R * 2, 10);
    light.style.mixBlendMode = 'screen';
    const seam = k.box('', cx, cy, w * .3, h * .96, 11); seam.style.cssText += ';border-radius:50%;background:radial-gradient(closest-side,#fff 0 30%,rgba(255,236,170,.85) 55%,rgba(255,215,90,0));mix-blend-mode:screen';
    k.run(seam, [{ transform: 'scaleX(.05) scaleY(.2)', opacity: 0 }, { transform: 'scaleX(.22) scaleY(1)', opacity: 1, offset: .45 }, { transform: 'scaleX(1) scaleY(1)', opacity: 1 }], 1300);
    await k.run(light, [{ transform: 'scale(.05) rotate(-6deg)', opacity: 0 }, { transform: 'scale(.55) rotate(0deg)', opacity: .85, offset: .5 }, { transform: 'scale(1) rotate(7deg)', opacity: 1 }], 1300, { easing: 'ease-in' });
    const dots = [light, seam];
    // 魔法陣は出さず、棺から出てくるところがそのまま召喚になる（先輩 12-04）
    me.card.firstChild.replaceWith(cardCanvas(info.d));
    await Promise.all([...me.doors.map(({ el, s }) => k.run(el, [{ transform: 'rotateY(0deg)' }, { transform: `rotateY(${s * 112}deg)` }], 520, { easing: 'ease-out' })), ...dots.map(el => k.run(el, [{ opacity: 1 }, { opacity: 0 }], 900))]);
    quake.cancel();
    me.card.style.zIndex = '12';
    await k.run(me.card, [{ transform: 'scale(.82)', filter: 'brightness(.55)' }, { transform: 'scale(1.35)', filter: 'brightness(2.2) drop-shadow(0 0 14px #fff2b0)' }], 450, { easing: 'ease-out' });
    k.run(body.firstChild, [{ opacity: 1 }, { opacity: 0 }], 500); me.doors.forEach(({ el }) => k.run(el, [{ opacity: 1 }, { opacity: 0 }], 500));
    [...k.layer.children].forEach(el => { if (el !== body) k.run(el, [{ opacity: 0 }], 400, { fill: 'forwards' }); });
    await k.run(me.card, [{ transform: 'scale(1.35)', filter: 'brightness(2.2)' }, { transform: `translate(${tx - cx}px,${ty - cy}px) scale(${r.width / (parseFloat(me.card.style.width) || r.width)})`, filter: 'brightness(1.2)' }], 560, { easing: 'cubic-bezier(.5,0,.3,1)' });
    // 呼び出したカードは本物にまかせ、魔法陣や光の残りはなだらかに消す
    if (coffin === me) { coffin = null; me.card.style.visibility = 'hidden'; softOut(k.layer, info.speed).then(() => k.layer.remove(), () => k.layer.remove()); }
    return true;
  } finally { if (coffin === me) dimClear(); }
}

/* ---------- テラ・フォーミングの背景（先輩 12-04）：虹の光・天の光・後光・オーブ。発動から、選んだカードが手札に加わる最後まで流し続け、
 * そのあとなだらかに消える。alive() が false になったら消え始める（ひとつ戻した時なども同じ） ---------- */
let terraCv = null;
export function startTerra(root, boardEl, alive, speed) {
  if (!boardEl || (terraCv && terraCv.isConnected)) return;
  const cv = terraCv = document.createElement('canvas'); cv.className = 'terra-sky'; cv.style.cssText = 'position:fixed;inset:0;z-index:24;pointer-events:none';
  (root.querySelector('.droot') || root).appendChild(cv);
  const B = {}, U0 = boardEl.getBoundingClientRect().width / 420, U = Math.max(.7, Math.min(1.6, U0));
  const measure = () => { const r = boardEl.getBoundingClientRect(); Object.assign(B, { left: r.left, top: r.top, right: r.right, bottom: r.bottom, cx: r.left + r.width / 2, cy: r.top + r.height / 2 }); return r; };
  let r0 = measure(); const w = r0.width, h = r0.height;
    let zones = null; // 盤面は演出の始まりの後に分かるので、描く時に測る
    const power = t => { const a = Math.min(1, Math.max(0, (t - 100) / 2000)); return a * a * (3 - 2 * a); };
    // 心臓の鼓動（ドクン、ドクン）：強い拍と少し弱い拍の組を、くり返す
    const beat = t => { const u = t - 1500; if (u < 0) return 0; const p = u % 920, one = (at0, k) => p < at0 ? 0 : Math.exp(-(p - at0) / 110) * k * Math.min(1, (p - at0) / 40); return Math.min(1, one(0, 1) + one(240, .7)); };
    const floor = (c, t) => {
      const k = power(t); if (!k) return; const b = beat(t);
      c.save();
      const g = c.createLinearGradient(B.left, B.top, B.right, B.bottom);
      for (let i = 0; i <= 6; i++) g.addColorStop(i / 6, `hsla(${(i * 55 + t / 60) % 360},48%,80%,.17)`);
      c.globalAlpha = k * .75; c.fillStyle = g; c.fillRect(B.left, B.top, w, h);
      c.restore();
    };
    const orbs = Array.from({ length: 80 }, () => ({ x: B.left + Math.random() * w, y: B.top + h * (.2 + Math.random() * .85), born: 900 + Math.random() * 2400, v: (.03 + Math.random() * .05) * U, amp: (4 + Math.random() * 10) * U, f: 260 + Math.random() * 260, ph: Math.random() * TAU, r: (1.6 + Math.random() * 2.2) * U, hue: Math.random() * 360 }));
    const over = (c, t) => {
      const k = power(t); if (!k) return; const b = beat(t); // 鼓動の点滅は、虹色の枠の線だけ
      if (!zones) zones = [...boardEl.querySelectorAll('.zone, [data-pile]')].map(e => e.getBoundingClientRect());
      c.save(); c.globalAlpha = k;
      zones.forEach(z => {
        const col = `hsl(${((z.left - B.left) / w * 220 + (z.top - B.top) / h * 110 + t / 60) % 360},52%,80%)`;
        c.globalAlpha = k * (.5 + .5 * b); c.strokeStyle = col; c.shadowColor = col; c.shadowBlur = 2 + 14 * b; c.lineWidth = 1 + 1.3 * b; rr(c, z.left, z.top, z.width, z.height, 6); c.stroke();
      });
      c.shadowBlur = 0; c.globalAlpha = k;
      // 小さいオーブが、左右に揺れながら昇る
      orbs.forEach(o => {
        const first = t - o.born; if (first < 0) return; const age = first % 4200;
        const x = o.x + Math.sin(age / o.f + o.ph) * o.amp, y = o.y - age * o.v, R = o.r * 2.6;
        const g = c.createRadialGradient(x, y, 0, x, y, R); g.addColorStop(0, '#fff'); g.addColorStop(.38, `hsla(${o.hue},60%,82%,.85)`); g.addColorStop(1, `hsla(${o.hue},60%,80%,0)`);
        c.globalAlpha = k * Math.min(1, age / 600, (4200 - age) / 700); c.fillStyle = g; c.beginPath(); c.arc(x, y, R, 0, TAU); c.fill();
      });
      c.restore();
    };

  let t = 0, last = null, quiet = 0, out = 0;
  const step = now => {
    if (!cv.isConnected) return;
    const dt = last === null ? 0 : Math.min(50, now - last) * (speed || 1) * (window.__fxSlow || 1); last = now; t += dt;
    if (!out) { quiet = alive() ? 0 : quiet + dt; if (quiet > 500) out = t; }
    const fade = out ? 1 - soft((t - out) / SOFT_OUT) : 1;
    if (fade <= 0 || !boardEl.isConnected) { cv.remove(); return; }
    const r = boardEl.getBoundingClientRect(); if (Math.abs(r.left - B.left) > .5 || Math.abs(r.top - B.top) > .5) { measure(); zones = null; }
    const dpr = Math.min(1.5, window.devicePixelRatio || 1), W = window.innerWidth, H = window.innerHeight;
    if (cv.width !== Math.round(W * dpr) || cv.height !== Math.round(H * dpr)) { cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr); cv.style.width = W + 'px'; cv.style.height = H + 'px'; }
    const c = cv.getContext('2d'); c.setTransform(dpr, 0, 0, dpr, 0, 0); c.clearRect(0, 0, W, H);
    cv.style.opacity = String(fade);
    floor(c, t); over(c, t);
    requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
}

/* ---------- 選ぶカードの背景（先輩 12-04：選んでいる間も、最後まで止めない）。alive() が false になったら、なだらかに消える ---------- */
const HOLD = {};
const holds = new Map();
export function endHold(key) { const cv = holds.get(key); if (cv) cv.dataset.end = '1'; }
export function startHold(root, boardEl, key, alive, speed) {
  if (!HOLD[key] || !boardEl || (holds.get(key) || {}).isConnected) return;
  const cv = document.createElement('canvas'); cv.className = 'hold-sky'; cv.dataset.key = key; cv.style.cssText = 'position:fixed;inset:0;z-index:18;pointer-events:none'; // 選ぶ画面（暗幕19・シート20・扇28）の後ろ
  (root.querySelector('.droot') || root).appendChild(cv); holds.set(key, cv);
  const seed = Array.from({ length: 90 }, () => [Math.random(), Math.random(), Math.random()]);
  let t = 0, last = null, quiet = 0, out = 0;
  const step = now => {
    if (!cv.isConnected) return;
    const dt = last === null ? 0 : Math.min(50, now - last) * (speed || 1) * (window.__fxSlow || 1); last = now; t += dt;
    if (!out) { quiet = alive() ? 0 : quiet + dt; if ((quiet > 500 && t > 2200) || cv.dataset.end) out = t; }
    const fade = out ? 1 - soft((t - out) / SOFT_OUT) : 1;
    if (fade <= 0 || !boardEl.isConnected) { cv.remove(); return; }
    const dpr = Math.min(1.5, window.devicePixelRatio || 1), W = window.innerWidth, H = window.innerHeight;
    if (cv.width !== Math.round(W * dpr) || cv.height !== Math.round(H * dpr)) { cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr); cv.style.width = W + 'px'; cv.style.height = H + 'px'; }
    const r = boardEl.getBoundingClientRect(), B = { left: r.left, top: r.top, w: r.width, h: r.height, cx: r.left + r.width / 2, cy: r.top + r.height / 2, bottom: r.bottom };
    const c = cv.getContext('2d'); c.setTransform(dpr, 0, 0, dpr, 0, 0); c.clearRect(0, 0, W, H);
    cv.style.opacity = String(fade);
    c.save(); c.beginPath(); c.rect(B.left, B.top, B.w, B.h); c.clip(); HOLD[key](c, t, B, Math.max(.7, Math.min(1.6, B.w / 420)), seed); c.restore();
    requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
}
/* 異次元からの帰還：真ん中からワームホールが開き、岩・歯車・光のかけらなどが勢いよく飛び出す */
HOLD.dimreturn = (c, t, B, U, seed) => {
  const k = fadeIn(t, 0, 800), open = fadeIn(t, 300, 900), R = Math.min(B.w, B.h) * .3 * open;
  c.globalAlpha = k * .52; c.fillStyle = '#0c0524'; c.fillRect(B.left, B.top, B.w, B.h); c.globalAlpha = 1;
  puff(c, B.cx, B.cy, R * 2.3, '150,90,230', .6 * open);
  if (R > 2) {
    c.save(); c.translate(B.cx, B.cy);
    const g = c.createRadialGradient(0, 0, 0, 0, 0, R); g.addColorStop(0, '#000'); g.addColorStop(.35, '#0a0220'); g.addColorStop(.75, '#3a1a80'); g.addColorStop(.92, '#9a6ae8'); g.addColorStop(1, 'rgba(210,180,255,0)'); c.fillStyle = g; c.beginPath(); c.arc(0, 0, R, 0, TAU); c.fill();
    c.lineCap = 'round';
    for (let i = 0; i < 8; i++) for (let n = 0; n < 14; n++) { const p = v => { const r = R * (1 - v * .85), a = i / 8 * TAU - t / 600 + v * 3.6; return [Math.cos(a) * r, Math.sin(a) * r]; }; c.strokeStyle = `rgba(${i % 2 ? '190,150,255' : '130,200,255'},${.7 * (1 - n / 14)})`; c.lineWidth = Math.max(.6, (1 - n / 14) * 5 * U); c.beginPath(); c.moveTo(...p(n / 14)); c.lineTo(...p((n + 1) / 14)); c.stroke(); }
    c.restore();
  }
  // 勢いよく飛び出すもの：回りながら手前へ大きくなって、盤の外へ
  const far = Math.hypot(B.w, B.h) * .62;
  seed.slice(0, 46).forEach(([a, b, s], i) => {
    const age = t - 900 - b * 1300; if (age < 0) return;
    const p = (age % 1500) / 1500, e = p * p * .55 + p * .45, an = a * TAU + i, r = e * far, x = B.cx + Math.cos(an) * r, y = B.cy + Math.sin(an) * r, z = (5 + s * 15) * U * (.3 + e * 1.2);
    c.save(); c.globalAlpha = k * Math.min(1, p * 5) * (1 - Math.max(0, p - .75) * 4);
    c.strokeStyle = 'rgba(200,170,255,.5)'; c.lineWidth = z * .3; c.beginPath(); c.moveTo(B.cx + Math.cos(an) * r * .72, B.cy + Math.sin(an) * r * .72); c.lineTo(x, y); c.stroke();
    c.translate(x, y); c.rotate(an + age / (140 + s * 200));
    const kind = i % 4;
    if (kind === 0) { c.fillStyle = '#6a5a78'; c.beginPath(); c.moveTo(-z, -z * .3); c.lineTo(-z * .2, -z); c.lineTo(z, -z * .4); c.lineTo(z * .6, z * .8); c.lineTo(-z * .6, z * .7); c.closePath(); c.fill(); c.fillStyle = '#9a8aa8'; c.beginPath(); c.moveTo(-z * .2, -z); c.lineTo(z, -z * .4); c.lineTo(0, 0); c.closePath(); c.fill(); }
    else if (kind === 1) { c.strokeStyle = '#c9b070'; c.lineWidth = z * .28; c.beginPath(); c.arc(0, 0, z * .6, 0, TAU); c.stroke(); for (let n = 0; n < 8; n++) { c.rotate(TAU / 8); c.fillStyle = '#c9b070'; c.fillRect(-z * .13, -z, z * .26, z * .3); } }
    else if (kind === 2) { c.fillStyle = '#d8ecff'; c.beginPath(); c.moveTo(0, -z); c.lineTo(z * .42, 0); c.lineTo(0, z); c.lineTo(-z * .42, 0); c.closePath(); c.fill(); }
    else { c.globalCompositeOperation = 'lighter'; puff(c, 0, 0, z * 1.1, '200,160,255', .95); }
    c.restore();
  });
};
/* 黒き森のウィッチ：暗い森のあやしさ。黒い幹がせり上がり、霧がにじむ */
HOLD.witch = (c, t, B, U, seed) => {
  const k = fadeIn(t, 0, 1000), rise = fadeIn(t, 100, 1500);
  c.globalAlpha = k * .55; c.fillStyle = '#06100a'; c.fillRect(B.left, B.top, B.w, B.h);
  c.globalAlpha = k * .8; c.fillStyle = '#030805';
  for (let i = 0; i < 9; i++) {
    const [a, b, s] = seed[i], x = B.left + B.w * (i + .3 + a * .4) / 9, top = B.bottom - B.h * (.55 + .4 * b) * rise, wd = (7 + s * 13) * U;
    c.beginPath(); c.moveTo(x - wd, B.bottom); c.quadraticCurveTo(x - wd * .3, (top + B.bottom) / 2, x - wd * .2, top); c.lineTo(x + wd * .2, top); c.quadraticCurveTo(x + wd * .4, (top + B.bottom) / 2, x + wd, B.bottom); c.fill();
    c.strokeStyle = '#030805'; c.lineWidth = wd * .28; for (const side of [-1, 1]) { const y = top + (18 + side * 9 + a * 30) * U; c.beginPath(); c.moveTo(x, y + 20 * U); c.quadraticCurveTo(x + side * 18 * U, y + 10 * U, x + side * (26 + b * 18) * U, y - 14 * U); c.stroke(); }
  }
  c.globalAlpha = 1;
  seed.slice(20, 46).forEach(([a, b, s], i) => puff(c, B.left + ((a * B.w + t * (.008 + s * .02) * (i % 2 ? 1 : -1)) % B.w + B.w) % B.w, B.top + B.h * (.45 + b * .55), (40 + s * 60) * U, '130,180,140', .17 * k));
  // 木々の奥で、光る目がときどき瞬く。鬼火がただよう
  for (let i = 0; i < 6; i++) { const [a, b, s] = seed[50 + i], blink = Math.sin(t / (520 + s * 600) + i * 2); if (blink < .1) continue; const x = B.left + B.w * (.08 + a * .84), y = B.top + B.h * (.18 + b * .5); for (const d of [-5, 5]) { puff(c, x + d * U, y, 7 * U, '190,255,150', blink * k); } }
  for (let i = 0; i < 7; i++) { const [a, b, s] = seed[60 + i], x = B.left + B.w * a + Math.sin(t / (900 + s * 700) + i) * 30 * U, y = B.top + B.h * (.35 + b * .55) + Math.cos(t / (700 + s * 500) + i) * 18 * U; puff(c, x, y, 20 * U, '150,90,200', .5 * k); puff(c, x, y, 6 * U, '220,190,255', .9 * k); }
};
/** 大きな時計。h＝短い針・m＝長い針の角度（0が12時）、glow＝心拍の光 */
function drawClock(c, cx, cy, R, h, m, glow, U) {
  puff(c, cx, cy, R * (1.5 + .25 * glow), '255,170,90', .28 + .5 * glow);
  const face = c.createRadialGradient(cx - R * .25, cy - R * .3, R * .1, cx, cy, R); face.addColorStop(0, '#f4ecd6'); face.addColorStop(.75, '#cbb98e'); face.addColorStop(1, '#8a7448');
  c.fillStyle = face; c.beginPath(); c.arc(cx, cy, R, 0, TAU); c.fill();
  c.strokeStyle = '#6a4e1c'; c.lineWidth = R * .09; c.beginPath(); c.arc(cx, cy, R * 1.03, 0, TAU); c.stroke();
  c.strokeStyle = '#e8c878'; c.lineWidth = R * .025; c.beginPath(); c.arc(cx, cy, R * 1.09, 0, TAU); c.stroke(); c.beginPath(); c.arc(cx, cy, R * .93, 0, TAU); c.stroke();
  c.strokeStyle = '#2a1c0c';
  for (let i = 0; i < 60; i++) { const a = i / 60 * TAU, big = i % 5 === 0; c.lineWidth = big ? R * .025 : R * .008; c.beginPath(); c.moveTo(cx + Math.sin(a) * R * .9, cy - Math.cos(a) * R * .9); c.lineTo(cx + Math.sin(a) * R * (big ? .82 : .86), cy - Math.cos(a) * R * (big ? .82 : .86)); c.stroke(); }
  c.fillStyle = '#2a1c0c'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = `bold ${Math.round(R * .15)}px Georgia, serif`;
  ['XII', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI'].forEach((n, i) => { const a = i / 12 * TAU; c.fillText(n, cx + Math.sin(a) * R * .68, cy - Math.cos(a) * R * .68); });
  for (const [a, len, wd] of [[h, .46, .07], [m, .76, .042]]) { c.save(); c.translate(cx, cy); c.rotate(a); c.fillStyle = '#1c1206'; c.beginPath(); c.moveTo(-R * wd, R * .1); c.lineTo(-R * wd * .35, -R * len * .8); c.lineTo(0, -R * len); c.lineTo(R * wd * .35, -R * len * .8); c.lineTo(R * wd, R * .1); c.closePath(); c.fill(); c.restore(); }
  c.fillStyle = '#c9a050'; c.beginPath(); c.arc(cx, cy, R * .06, 0, TAU); c.fill();
  if (glow > 0) { c.save(); c.globalCompositeOperation = 'lighter'; c.fillStyle = `rgba(255,150,80,${.35 * glow})`; c.beginPath(); c.arc(cx, cy, R, 0, TAU); c.fill(); c.restore(); }
}
/** 針の角度（選んでいる間）：せわしなく回る */
const hurry = now => ({ m: (now / 260) % TAU, h: (now / 1900) % TAU });
const heartbeat = now => { const p = now % 760, one = (at0, k) => p < at0 ? 0 : Math.exp(-(p - at0) / 100) * k * Math.min(1, (p - at0) / 40); return Math.min(1, one(0, 1) + one(200, .7)); };
HOLD.struggle = (c, t, B, U) => {
  const k = fadeIn(t, 0, 900), now = performance.now() * (window.__fxSlow || 1), b = heartbeat(now) * fadeIn(t, 700, 600), R = Math.min(B.w * .34, B.h * .36);
  c.globalAlpha = k * (.5 + .12 * b); c.fillStyle = '#1a0806'; c.fillRect(B.left, B.top, B.w, B.h); c.globalAlpha = k;
  const hands = hurry(now); drawClock(c, B.cx, B.cy, R * (.8 + .2 * fadeIn(t, 100, 700) + .035 * b), hands.h, hands.m, b, U);
  c.globalAlpha = 1;
};
/* 龍の鏡：背景は融合の渦の色違い（紫と金）。正円の鏡の四方に竜の飾り。鏡には融合の渦が映り、反射の光がすべる */
HOLD.mirrordragon = (c, t, B, U) => {
  const k = fadeIn(t, 0, 900), down = fadeIn(t, 200, 1300), R = Math.min(B.w * .31, B.h * .34), cx = B.cx, cy = B.cy - (1 - down) * B.h * .55;
  c.globalAlpha = k * .8; c.fillStyle = '#26145a'; c.fillRect(B.left, B.top, B.w, B.h); fusionVortex(c, B.cx, B.cy, Math.hypot(B.w, B.h) * .56, t, 'mirror');
  c.globalAlpha = k * .3; c.fillStyle = '#080414'; c.fillRect(B.left, B.top, B.w, B.h); c.globalAlpha = k;
  puff(c, cx, cy, R * 1.9, '200,170,255', .45 * k);
  // 鏡の面：銀の下地に、融合の渦が映る
  c.save(); c.beginPath(); c.arc(cx, cy, R, 0, TAU); c.clip();
  const g = c.createLinearGradient(cx - R, cy - R, cx + R, cy + R); g.addColorStop(0, '#e8eef8'); g.addColorStop(.35, '#7a88a8'); g.addColorStop(.62, '#c8d2e6'); g.addColorStop(1, '#3a4260'); c.fillStyle = g; c.fillRect(cx - R, cy - R, R * 2, R * 2);
  c.globalAlpha = k * .72 * fadeIn(t, 900, 900); c.save(); c.translate(cx, cy); c.scale(-1, 1); fusionVortex(c, 0, 0, R * 1.15, t, 'mirror'); c.restore(); c.globalAlpha = k;
  // すべる反射の光と、ふちの内側の映り込み
  const sweep = ((t / 2200) % 1) * R * 4 - R * 2;
  c.globalCompositeOperation = 'lighter';
  for (const [off, wd, al] of [[0, .3, .45], [R * .42, .1, .3]]) { const gx = cx + sweep + off, lg = c.createLinearGradient(gx - R * wd, cy - R * wd, gx + R * wd, cy + R * wd); lg.addColorStop(0, 'rgba(255,255,255,0)'); lg.addColorStop(.5, `rgba(255,255,255,${al})`); lg.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = lg; c.fillRect(cx - R, cy - R, R * 2, R * 2); }
  const rim = c.createRadialGradient(cx, cy, R * .72, cx, cy, R); rim.addColorStop(0, 'rgba(255,255,255,0)'); rim.addColorStop(1, 'rgba(210,225,255,.5)'); c.fillStyle = rim; c.fillRect(cx - R, cy - R, R * 2, R * 2);
  c.restore(); c.globalAlpha = k;
  // 金の枠：二重の輪と粒の飾り
  const gold = c.createLinearGradient(cx - R, cy - R, cx + R, cy + R); gold.addColorStop(0, '#fff0b8'); gold.addColorStop(.3, '#c89a3c'); gold.addColorStop(.55, '#ffe08a'); gold.addColorStop(1, '#6a4a14');
  c.strokeStyle = gold; c.lineWidth = R * .11; c.beginPath(); c.arc(cx, cy, R * 1.05, 0, TAU); c.stroke(); c.lineWidth = R * .025; c.beginPath(); c.arc(cx, cy, R * 1.15, 0, TAU); c.stroke(); c.beginPath(); c.arc(cx, cy, R * .985, 0, TAU); c.stroke();
  c.fillStyle = '#fff2c0'; for (let i = 0; i < 36; i++) { const a = i / 36 * TAU; c.beginPath(); c.arc(cx + Math.cos(a) * R * 1.05, cy + Math.sin(a) * R * 1.05, R * .016, 0, TAU); c.fill(); }
  // 四方の竜の頭（外を向く。角・目・あご・うろこ）
  for (let i = 0; i < 4; i++) {
    c.save(); c.translate(cx, cy); c.rotate(i * Math.PI / 2); c.translate(0, -R * 1.12); const s = R / 100;
    c.scale(s, s); c.fillStyle = gold; c.strokeStyle = '#4a3208'; c.lineWidth = 1.2;
    for (const d of [-1, 1]) {
      c.beginPath(); c.moveTo(d * 8, -18); c.bezierCurveTo(d * 20, -30, d * 34, -28, d * 40, -44); c.bezierCurveTo(d * 28, -38, d * 18, -42, d * 6, -26); c.closePath(); c.fill(); c.stroke();
      c.beginPath(); c.moveTo(d * 12, -4); c.quadraticCurveTo(d * 34, -8, d * 46, 8); c.quadraticCurveTo(d * 32, 4, d * 30, 12); c.quadraticCurveTo(d * 24, 6, d * 14, 10); c.closePath(); c.fill(); c.stroke();
    }
    c.beginPath(); c.moveTo(0, -40); c.lineTo(10, -30); c.lineTo(15, -14); c.lineTo(12, 4); c.lineTo(7, 14); c.lineTo(0, 18); c.lineTo(-7, 14); c.lineTo(-12, 4); c.lineTo(-15, -14); c.lineTo(-10, -30); c.closePath(); c.fill(); c.stroke();
    for (const d of [-1, 1]) { c.fillStyle = '#3a0a10'; c.beginPath(); c.moveTo(d * 3, -16); c.lineTo(d * 12, -21); c.lineTo(d * 10, -12); c.closePath(); c.fill(); puff(c, d * 8, -16, 6, '255,90,70', .95); c.fillStyle = '#3a2606'; c.beginPath(); c.arc(d * 4, -32, 1.8, 0, TAU); c.fill(); }
    c.strokeStyle = 'rgba(80,54,8,.8)'; c.beginPath(); c.moveTo(0, -36); c.lineTo(0, 10); for (let n = 0; n < 4; n++) { c.moveTo(-7, -8 + n * 6); c.quadraticCurveTo(0, -3 + n * 6, 7, -8 + n * 6); } c.stroke();
    c.restore();
  }
  c.globalAlpha = 1;
};
/* 高等儀式術：床に儀式の陣が引かれ、ろうそくが落ちて立ち、火と煙がにじむ */
HOLD.advritual = (c, t, B, U) => {
  if (ritualBusy) return; // 召喚の間は playRitual が描く
  const k = fadeIn(t, 0, 900), cx = B.cx, cy = B.cy, R = Math.min(B.w * .4, B.h * .46), draw = fadeIn(t, 300, 1600);
  c.globalAlpha = k * .54; c.fillStyle = '#0a0a22'; c.fillRect(B.left, B.top, B.w, B.h); c.globalAlpha = 1;
  puff(c, cx, cy, R * 1.5, '90,120,230', .35 * k);
  c.save(); c.translate(cx, cy); c.scale(1, .82); c.rotate(t / 9000); c.strokeStyle = `rgba(180,205,255,${.85 * k})`; c.shadowColor = '#7aa0ff'; c.shadowBlur = 12; c.lineWidth = 2 * U;
  for (const m of [1, .84, .36]) { c.beginPath(); c.arc(0, 0, R * m, 0, TAU * draw); c.stroke(); }
  c.beginPath(); for (let i = 0; i <= 7 * draw; i++) { const a = (i * 3 % 7) / 7 * TAU - Math.PI / 2, x = Math.cos(a) * R * .84, y = Math.sin(a) * R * .84; i ? c.lineTo(x, y) : c.moveTo(x, y); } c.stroke();
  c.restore();
  for (let i = 0; i < 7; i++) {
    const a = i / 7 * TAU - Math.PI / 2 + .45, x = cx + Math.cos(a) * R, base = cy + Math.sin(a) * R * .82, p = Math.min(1, Math.max(0, (t - 700 - i * 130) / 380)); if (!p) continue;
    const land = t - 1080 - i * 130, y = base - (1 - p * p) * B.h * .5 - (land > 0 ? Math.abs(Math.sin(land / 90)) * 8 * U * Math.max(0, 1 - land / 380) : 0);
    c.globalAlpha = k; c.fillStyle = '#e8e0c8'; c.fillRect(x - 4 * U, y - 24 * U, 8 * U, 24 * U); c.fillStyle = '#8a7a50'; c.fillRect(x - 7 * U, y - 2 * U, 14 * U, 4 * U); c.globalAlpha = 1;
    const lit = fadeIn(t, 1250 + i * 130, 400), f = 1 + .14 * Math.sin(t / 90 + i * 2);
    if (lit) { puff(c, x, y - 30 * U, 30 * U * f, '255,180,80', .7 * lit * k); puff(c, x, y - 31 * U, 8 * U * f, '255,248,210', lit * k); for (let j = 0; j < 3; j++) { const q = (t / 1900 + j / 3 + i * .13) % 1; puff(c, x + Math.sin(q * 6 + i) * 9 * U, y - (36 + q * 70) * U, (7 + q * 16) * U, '170,180,220', .22 * (1 - q) * lit * k); } }
  }
};
/* 融合：発動から素材を選んだ後、融合モンスターを召喚する直前まで流し続ける（絵は変えない） */
HOLD.fusion = (c, t, B) => {
  const k = soft(t / 800);
  c.globalAlpha = k * .84; const g = c.createLinearGradient(0, B.top, 0, B.bottom); g.addColorStop(0, '#161a5c'); g.addColorStop(1, '#22288a'); c.fillStyle = g; c.fillRect(B.left, B.top, B.w, B.h);
  fusionVortex(c, B.cx, B.cy, Math.hypot(B.w, B.h) * .56, t);
  c.globalAlpha = 1;
};
/* 高等儀式術の召喚（先輩 12-04）：ふつうの特殊召喚の魔法陣は使わない。通常モンスターが1枚ずつ炎に吸いこまれて炎が大きくなり、
 * 炎が陣の中心に集まって柱になり、その中から儀式モンスターが現れる。最後にろうそくが一斉に消えて煙がたなびく */
let ritualBusy = false;
export async function playRitual(root, info) {
  const b = info.board; if (!b) return false;
  endHold('advritual'); ritualBusy = true;
  const cv = document.createElement('canvas'); cv.className = 'ritual-fx'; cv.style.cssText = 'position:fixed;inset:0;width:100%;height:100%;z-index:26;pointer-events:none';
  (root.querySelector('.droot') || root).appendChild(cv);
  const dpr = Math.min(1.5, window.devicePixelRatio || 1), W = window.innerWidth, H = window.innerHeight; cv.width = W * dpr; cv.height = H * dpr;
  const c = cv.getContext('2d'), sp = (info.speed || 1) * (window.__fxSlow || 1);
  const cx = b.left + b.width / 2, cy = b.top + b.height / 2, R = Math.min(b.width * .4, b.height * .46), U = Math.max(.7, Math.min(1.6, b.width / 420));
  const cand = i => { const a = i / 7 * TAU - Math.PI / 2 + .45; return { x: cx + Math.cos(a) * R, y: cy + Math.sin(a) * R * .82 }; };
  const mats = (info.mats || []).filter(m => m && m.d), EACH = 620, FEED = Math.max(1, mats.length) * EACH + 300, GATHER = FEED + 800, PILLAR = GATHER + 900, OUT = PILLAR + 900, LAND = OUT + 700, END = LAND + 1500;
  const imgs = mats.map(m => cardImg(m.d)), img = cardImg(info.d, info.atk, info.def);
  const tw = info.rect.width, th = info.rect.height, tx = info.rect.left + tw / 2, ty = info.rect.top + th / 2;
  const ease2 = v => soft(v);
  let landed = false;
  await new Promise(done => {
    const t0 = performance.now();
    const step = () => {
      if (!cv.isConnected) return done();
      const t = (performance.now() - t0) * sp;
      c.setTransform(dpr, 0, 0, dpr, 0, 0); c.clearRect(0, 0, W, H);
      const al = 1 - soft((t - LAND - 100) / 1300);
      c.save(); c.beginPath(); c.rect(b.left, b.top, b.width, b.height); c.clip(); c.globalAlpha = .56 * al; c.fillStyle = '#0a0a22'; c.fillRect(b.left, b.top, b.width, b.height); c.globalAlpha = al;
      puff(c, cx, cy, R * 1.5, '90,120,230', .38 * al);
      c.save(); c.translate(cx, cy); c.scale(1, .82); c.rotate(t / 6000); const hot = ease2((t - FEED) / 900);
      c.strokeStyle = `rgba(${180 + 75 * hot},${205 - 20 * hot},${255 - 135 * hot},${.9 * al})`; c.shadowColor = hot > .5 ? '#ffb060' : '#7aa0ff'; c.shadowBlur = 12 + 14 * hot; c.lineWidth = 2 * U;
      for (const m of [1, .84, .36]) { c.beginPath(); c.arc(0, 0, R * m, 0, TAU); c.stroke(); }
      c.beginPath(); for (let i = 0; i <= 7; i++) { const a = (i * 3 % 7) / 7 * TAU - Math.PI / 2; i ? c.lineTo(Math.cos(a) * R * .84, Math.sin(a) * R * .84) : c.moveTo(Math.cos(a) * R * .84, Math.sin(a) * R * .84); } c.stroke(); c.restore(); c.shadowBlur = 0;
      c.restore();
      // ろうそくと炎（吸いこむたびに大きく、柱になる時は中心へ集まる）
      const fed = Math.min(mats.length, Math.max(0, Math.floor((t - 300) / EACH))), out = t > LAND, grow = 1 + fed * (1.6 / Math.max(1, mats.length));
      const move = ease2((t - FEED) / 750);
      for (let i = 0; i < 7; i++) {
        const p = cand(i); c.globalAlpha = al; c.fillStyle = '#e8e0c8'; c.fillRect(p.x - 4 * U, p.y - 24 * U, 8 * U, 24 * U); c.fillStyle = '#8a7a50'; c.fillRect(p.x - 7 * U, p.y - 2 * U, 14 * U, 4 * U);
        const fx = p.x + (cx - p.x) * move, fy = (p.y - 30 * U) + (cy - (p.y - 30 * U)) * move, f = grow * (1 + .14 * Math.sin(t / 90 + i * 2));
        if (t < PILLAR) { puff(c, fx, fy, 24 * U * f, '255,150,60', .75 * al); puff(c, fx, fy - 2 * U, 9 * U * f, '255,245,200', al); }
        if (out) for (let j = 0; j < 4; j++) { const q = Math.min(1, (t - LAND - j * 150) / 1300); if (q <= 0) continue; puff(c, p.x + Math.sin(q * 6 + i + j) * 14 * U, p.y - (28 + q * 90) * U, (8 + q * 20) * U, '180,185,215', .35 * (1 - q)); }
      }
      c.globalAlpha = 1;
      // 通常モンスターが1枚ずつ炎に吸いこまれる
      imgs.forEach((im, i) => {
        const u = (t - 300 - i * EACH) / 560; if (u <= 0 || u >= 1) return;
        const p = cand((i * 3) % 7), e = u * u, x = cx + (p.x - cx) * e, y = cy + (p.y - 30 * U - cy) * e - Math.sin(u * Math.PI) * 40 * U, s = (1 - e * .92), w = 54 * U;
        c.save(); c.translate(x, y); c.rotate(e * 5); c.scale(s, s); c.globalAlpha = Math.min(1, u * 6) * (1 - Math.max(0, u - .82) / .18); c.drawImage(im, -w / 2, -w * .73, w, w * 1.46); c.restore();
        puff(c, x, y, 36 * U * e, '255,170,80', .8 * e);
      });
      // 炎の柱
      const pil = ease2((t - GATHER) / 700) * (1 - ease2((t - OUT - 300) / 600));
      if (pil > 0) {
        c.save(); c.globalCompositeOperation = 'lighter';
        const pw = R * .42 * pil, top = b.top - 30;
        for (let n = 0; n < 24; n++) { const v = n / 23, y = cy + R * .2 - v * (cy + R * .2 - top), wob = Math.sin(t / 130 + n * .8) * pw * .22; puff(c, cx + wob, y, pw * (1.15 - v * .45), '255,130,40', .5 * pil); puff(c, cx + wob * .5, y, pw * (.55 - v * .2), '255,235,170', .7 * pil); }
        for (let n = 0; n < 26; n++) { const q = (t / 900 + n * .137) % 1; puff(c, cx + Math.sin(n * 9 + t / 200) * pw, cy - q * (cy - top), (3 + (n % 3) * 2) * U, '255,220,140', (1 - q) * pil); }
        c.restore();
      }
      // 柱の中から現れて、召喚する場所へ
      if (t > PILLAR - 200 && !landed) {
        const a = ease2((t - PILLAR + 200) / 600), m = ease2((t - OUT) / 650), w = tw * 1.7 + (tw - tw * 1.7) * m, h = w * (img.height / img.width || 1.46), x = cx + (tx - cx) * m, y = cy + (ty - cy) * m - Math.sin(m * Math.PI) * 30 * U;
        c.save(); c.globalAlpha = a; c.shadowColor = '#ffb060'; c.shadowBlur = 24 * (1 - m); c.translate(x, y); if (info.def_ && m > 0) c.rotate(m * Math.PI / 2); c.drawImage(img, -w / 2, -h / 2, w, h); c.restore();
      }
      if (t >= LAND && !landed) { landed = true; if (info.onLand) info.onLand(); }
      if (t < END) requestAnimationFrame(step); else done();
    };
    step();
  });
  cv.remove(); ritualBusy = false;
  return true;
}
/* ---------- フィールド魔法の常駐（先輩 12-04）：そのフィールド魔法がある間、イメージしたアニメーションを流し続ける。
 * 盤面の地（カードの下）に描く。ほかのフィールド魔法の絵は FIELD に足していく（今は死皇帝の陵墓だけ） ---------- */
const FIELD = {};
let fieldBlueUntil = 0;
/** 陵墓の効果で召喚する間、炎を青くする */
export function setFieldBlue(on) { fieldBlueUntil = on ? Infinity : 0; }
export function startFieldAmbient(root, getFields) {
  if (!root || root.__fieldWatch) return; root.__fieldWatch = true;
  const live = new Map(); // key:持ち主 → { cv, born, out }
  const step = now => {
    if (!root.isConnected && !(root.host && root.host.isConnected)) { root.__fieldWatch = false; return; }
    const board = root.querySelector('#board'), want = new Map();
    if (board) for (const f of getFields() || []) if (FIELD[f.key]) want.set(f.key + ':' + f.p, f);
    for (const [id, f] of want) if (!live.has(id) || live.get(id).out) { if (live.has(id)) live.get(id).cv.remove(); const cv = document.createElement('canvas'); cv.className = 'field-sky'; cv.dataset.field = f.key; live.set(id, { cv, born: now, out: 0, f, blue: 0 }); board.classList.add('field-on'); shakeBoard(board); }
    for (const [id, o] of live) {
      if (!want.has(id) && !o.out) o.out = now;
      const fade = o.out ? 1 - soft((now - o.out) / SOFT_OUT) : 1;
      if (!board || fade <= 0) { o.cv.remove(); live.delete(id); if (!live.size && board) board.classList.remove('field-on'); continue; }
      if (o.cv.parentNode !== board) board.prepend(o.cv);
      const r = board.getBoundingClientRect(), dpr = Math.min(1.5, window.devicePixelRatio || 1);
      if (o.cv.width !== Math.round(r.width * dpr) || o.cv.height !== Math.round(r.height * dpr)) { o.cv.width = Math.max(1, Math.round(r.width * dpr)); o.cv.height = Math.max(1, Math.round(r.height * dpr)); }
      const z = board.querySelector(`[data-zone="${o.f.p}:fz:0"]`), q = z ? z.getBoundingClientRect() : null;
      const c = o.cv.getContext('2d'); c.setTransform(dpr, 0, 0, dpr, 0, 0); c.clearRect(0, 0, r.width, r.height);
      c.globalAlpha = fade;
      o.blue += ((fieldBlueUntil > now ? 1 : 0) - o.blue) * .08;
      FIELD[o.f.key](c, (now - o.born) * (window.__fxSlow || 1), { w: r.width, h: r.height, fz: q ? { x: q.left - r.left + q.width / 2, y: q.top - r.top + q.height, w: q.width, h: q.height } : { x: r.width * .2, y: r.height * .7, w: 50, h: 70 }, mine: !!o.f.mine, blue: o.blue, alpha: fade });
    }
    requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
}
function shakeBoard(board) {
  const fr = []; for (let i = 0; i <= 30; i++) { const a = (1 - i / 30) * 9; fr.push({ transform: i === 30 ? 'translate(0,0)' : `translate(${(i % 2 ? 1 : -1) * a}px,${(i % 3 - 1) * a * .7}px)` }); }
  if (board.animate) board.animate(fr, { duration: 1900 / (window.__fxSlow || 1) });
}
const mixRgb = (a, b, k) => a.map((v, i) => Math.round(v + (b[i] - v) * k)).join(',');
/** 炎：赤。blue が1に近いほど青 */
function flame(c, x, y, s, t, blue, seed) {
  const outer = mixRgb([255, 60, 20], [40, 110, 255], blue), mid = mixRgb([255, 150, 40], [90, 190, 255], blue), inner = mixRgb([255, 240, 180], [220, 250, 255], blue);
  c.save(); c.globalCompositeOperation = 'lighter';
  puff(c, x, y - s * .5, s * 1.7, outer, .45);
  for (let i = 0; i < 9; i++) { const q = (t / (620 + i * 37) + i * .137 + seed) % 1; puff(c, x + Math.sin(t / 170 + i * 2 + seed * 9) * s * .22 * q, y - q * s * 1.7, s * (.55 - q * .4), i % 3 ? mid : outer, .85 * (1 - q)); }
  puff(c, x, y - s * .18, s * .42, inner, .95);
  c.restore();
}
/** 死皇帝の陵墓：フィールド魔法ゾーンの下から、2本のオベリスクと器の赤い炎が生える。四隅に三本足の台と小さな松明 */
FIELD.tomb = (c, t, g) => {
  const { w, h, fz } = g, u = fz.w, rise = soft((t - 100) / 1800);
  const H = Math.min(h * .46, fz.h * 3.1), W = u * 2.7, cx = Math.max(W * .55, Math.min(w - W * .55, fz.x)), base = Math.min(h - 4, fz.y + fz.h * .18);
  const dim = c.createRadialGradient(cx, base - H * .4, 0, cx, base - H * .4, Math.max(w, h) * .8); dim.addColorStop(0, 'rgba(24,10,34,.2)'); dim.addColorStop(1, 'rgba(8,4,18,.5)');
  c.fillStyle = dim; c.fillRect(0, 0, w, h);
  c.save(); c.beginPath(); c.rect(0, 0, w, base); c.clip();
  c.translate(cx + (rise < 1 ? Math.sin(t / 28) * 3 * (1 - rise) : 0), base + (1 - rise) * H * 1.15);
  const face = (pts, a, b) => { const gr = c.createLinearGradient(pts[0][0], pts[0][1], pts[2][0], pts[2][1]); gr.addColorStop(0, a); gr.addColorStop(1, b); c.fillStyle = gr; c.beginPath(); pts.forEach((p, i) => (i ? c.lineTo(...p) : c.moveTo(...p))); c.closePath(); c.fill(); c.strokeStyle = 'rgba(40,22,6,.8)'; c.lineWidth = 1; c.stroke(); };
  // 石段（手前ほど広い）
  for (let i = 3; i >= 0; i--) { const y = -i * u * .13, hw = W * (.36 + (3 - i) * .06); face([[-hw, y - u * .13], [hw, y - u * .13], [hw + u * .06, y], [-hw - u * .06, y]], '#b8823c', '#5a3a18'); c.strokeStyle = 'rgba(255,214,140,.7)'; c.beginPath(); c.moveTo(-hw, y - u * .13); c.lineTo(hw, y - u * .13); c.stroke(); }
  // 2本のオベリスク（正面と内側の面で立体に）
  for (const d of [-1, 1]) {
    const x = d * W * .31, bw = u * .52, tw = u * .36, bottom = -u * .45, top = -H;
    face([[x - bw / 2, bottom], [x + bw / 2, bottom], [x + tw / 2, top], [x - tw / 2, top]], '#f0c06a', '#a0682a');
    face([[x - d * bw / 2, bottom], [x - d * (bw / 2 + u * .17), bottom - u * .14], [x - d * (tw / 2 + u * .13), top - u * .1], [x - d * tw / 2, top]], '#ffd98a', '#7a4a1c');
    face([[x - tw / 2, top], [x + tw / 2, top], [x, top - u * .34]], '#ffe6a8', '#b87c34');
    c.strokeStyle = 'rgba(70,40,12,.7)'; c.lineWidth = 1.1;
    for (let i = 1; i < 7; i++) { const y = bottom + (top - bottom) * i / 7, half = (bw + (tw - bw) * i / 7) / 2; c.beginPath(); c.moveTo(x - half, y); c.lineTo(x + half, y); c.moveTo(x - half * .4, y - u * .09); c.lineTo(x + half * .1, y - u * .15); c.lineTo(x + half * .45, y - u * .07); c.stroke(); }
    const lit = c.createRadialGradient(x - d * bw * .5, -H * .45, 0, x - d * bw * .5, -H * .45, u * 1.1); lit.addColorStop(0, `rgba(${mixRgb([255, 110, 40], [70, 150, 255], g.blue)},.45)`); lit.addColorStop(1, 'rgba(0,0,0,0)'); c.save(); c.globalCompositeOperation = 'lighter'; c.fillStyle = lit; c.fillRect(x - u, -H, u * 2, H); c.restore();
  }
  // 間の器（ゴブレット）と赤い炎
  const gy = -u * .45, cup = -H * .44;
  face([[-u * .3, gy], [u * .3, gy], [u * .12, gy - u * .2], [-u * .12, gy - u * .2]], '#d8a048', '#5a3410');
  face([[-u * .09, gy - u * .2], [u * .09, gy - u * .2], [u * .07, cup + u * .26], [-u * .07, cup + u * .26]], '#e8b458', '#6a4014');
  c.beginPath(); c.moveTo(-u * .4, cup); c.quadraticCurveTo(-u * .32, cup + u * .34, 0, cup + u * .3); c.quadraticCurveTo(u * .32, cup + u * .34, u * .4, cup); c.closePath();
  const bowl = c.createLinearGradient(-u * .4, 0, u * .4, 0); bowl.addColorStop(0, '#6a4012'); bowl.addColorStop(.45, '#ffd478'); bowl.addColorStop(1, '#5a3410'); c.fillStyle = bowl; c.fill(); c.stroke();
  if (rise > .9) flame(c, 0, cup, u * .55 * Math.min(1, (t - 1800) / 500), t, g.blue, .1);
  c.restore();
  // 四隅の三本足の台と、そのあと灯る小さな松明
  const grow = soft((t - 300) / 1500), lit = soft((t - 2100) / 700), s = u * .55;
  [[.07, .16], [.93, .16], [.07, .97], [.93, .97]].forEach(([fx, fy], i) => {
    const x = w * fx, y = h * fy;
    c.save(); c.beginPath(); c.rect(x - s, y - s * 2.4, s * 2, s * 2.4); c.clip(); c.translate(x, y + (1 - grow) * s * 1.8);
    c.lineCap = 'round'; for (const [dx, col, lw] of [[-.42, '#8a5a20', .11], [.42, '#8a5a20', .11], [0, '#c89040', .09]]) { c.strokeStyle = col; c.lineWidth = s * lw; c.beginPath(); c.moveTo(dx * s * .35, -s * 1.1); c.quadraticCurveTo(dx * s * .5, -s * .55, dx * s, dx ? -s * .06 : 0); c.stroke(); }
    c.fillStyle = '#d8a850'; c.strokeStyle = '#4a2c0a'; c.lineWidth = 1; c.beginPath(); c.moveTo(-s * .4, -s * 1.3); c.lineTo(s * .4, -s * 1.3); c.lineTo(s * .22, -s * 1.04); c.lineTo(-s * .22, -s * 1.04); c.closePath(); c.fill(); c.stroke();
    c.restore();
    if (lit > 0 && grow >= 1) flame(c, x, y - s * 1.3, s * .36 * lit, t, g.blue, i * .23);
  });
};
/** 陵墓の効果の召喚：場の炎が青くなり、選んだ場所に青い炎をまとって現れる */
export async function playTombSummon(root, info) {
  const cv = document.createElement('canvas'); cv.style.cssText = 'position:fixed;inset:0;width:100%;height:100%;z-index:26;pointer-events:none';
  (root.querySelector('.droot') || root).appendChild(cv);
  const dpr = Math.min(1.5, window.devicePixelRatio || 1), W = window.innerWidth, H = window.innerHeight; cv.width = W * dpr; cv.height = H * dpr;
  const c = cv.getContext('2d'), sp = (info.speed || 1) * (window.__fxSlow || 1), r = info.rect;
  const img = info.faceDown ? backImg() : cardImg(info.d, info.atk, info.def);
  const tx = r.left + r.width / 2, ty = r.top + r.height / 2, cw = info.defense ? r.height : r.width, ch = info.defense ? r.width : r.height;
  setFieldBlue(true);
  let landed = false;
  await new Promise(done => {
    const t0 = performance.now();
    const step = () => {
      if (!cv.isConnected) return done();
      const t = (performance.now() - t0) * sp;
      c.setTransform(dpr, 0, 0, dpr, 0, 0); c.clearRect(0, 0, W, H);
      const al = 1 - soft((t - 2300) / 900), pil = soft((t - 300) / 600) * (1 - soft((t - 1700) / 700));
      c.save(); c.globalCompositeOperation = 'lighter'; c.globalAlpha = al;
      for (let i = 0; i < 12; i++) { const a = i / 12 * TAU + t / 700; const f = soft(t / 600); flame(c, tx + Math.cos(a) * cw * 1.1 * f, ty + ch * .4 + Math.sin(a) * cw * .45 * f, cw * .34 * f * al, t, 1, i * .17); c.globalAlpha = al; }
      for (let n = 0; n < 14; n++) { const v = n / 13; puff(c, tx + Math.sin(t / 140 + n) * cw * .2, ty + ch * .4 - v * ch * 3.2, cw * (1 - v * .5) * pil, '60,140,255', .5 * pil); puff(c, tx, ty + ch * .4 - v * ch * 2.6, cw * .45 * (1 - v * .4) * pil, '200,240,255', .65 * pil); }
      c.restore();
      if (t > 750 && !landed) {
        const p = soft((t - 750) / 1100), z = 1 + .55 * (1 - p), y = ty - (1 - p) * ch * .9;
        c.save(); c.globalAlpha = Math.min(1, (t - 750) / 400); c.translate(tx, y); if (info.defense) c.rotate(Math.PI / 2); c.shadowColor = '#4aa8ff'; c.shadowBlur = 30; c.drawImage(img, -cw * z / 2, -ch * z / 2, cw * z, ch * z); c.restore();
      }
      if (t >= 1850 && !landed) { landed = true; if (info.onLand) info.onLand(); }
      if (landed && t < 2900) { c.save(); c.globalCompositeOperation = 'lighter'; const q = soft((t - 1850) / 600); c.strokeStyle = `rgba(150,210,255,${1 - q})`; c.lineWidth = 4; c.beginPath(); c.ellipse(tx, ty, cw * (.6 + q * 1.6), ch * (.5 + q), 0, 0, TAU); c.stroke(); c.restore(); }
      if (t < 3200) requestAnimationFrame(step); else done();
    };
    step();
  });
  cv.remove(); setFieldBlue(false);
  return true;
}
let swirl = null;
const SWIRL_BORN = 800;
export function startSwirl(root) {
  if (swirl && swirl.cv.isConnected) return;
  stopSwirl();
  const c = document.createElement('canvas'); c.className = 'hb-vortex';
  (root.querySelector('.droot') || root).appendChild(c);
  const me = swirl = { cv: c, t0: null };
  const still = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
  const seed = Array.from({ length: 120 }, () => [Math.random(), Math.random(), Math.random()]);
  const step = now => {
    if (swirl !== me || !c.isConnected) return;
    if (me.t0 === null) me.t0 = now;
    const w = c.clientWidth || window.innerWidth, h = c.clientHeight || window.innerHeight, dpr = Math.min(1.5, window.devicePixelRatio || 1);
    if (c.width !== Math.round(w * dpr) || c.height !== Math.round(h * dpr)) { c.width = Math.round(w * dpr); c.height = Math.round(h * dpr); }
    const x = c.getContext('2d'); x.setTransform(dpr, 0, 0, dpr, 0, 0);
    drawSwirl(x, w, h, still ? 4000 : now - me.t0, seed);
    if (!still) requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
}
export function stopSwirl() { if (swirl) { const cv = swirl.cv; softOut(cv).then(() => cv.remove(), () => cv.remove()); swirl = null; } }
/** 左の色→右の色の、画面に固定した横の色の移り変わり */
function sideGrad(x, w, left, mid, right) { const g = x.createLinearGradient(0, 0, w, 0); g.addColorStop(0, left); g.addColorStop(.3, left); g.addColorStop(.5, mid); g.addColorStop(.7, right); g.addColorStop(1, right); return g; }
function drawSwirl(x, w, h, t, seed) {
  const cx = w / 2, cy = h / 2, R = Math.hypot(w, h) * .56, rot = t / 2600;
  x.fillStyle = sideGrad(x, w, '#06200f', '#4a8a8a', '#bcdcff'); x.fillRect(0, 0, w, h);
  x.lineCap = 'round';
  // 渦の腕：色は画面の左右で決まるので、回って中心を越えると相手の色へ移り変わる
  const arm = (k, off, lw, style, al) => {
    x.strokeStyle = style; x.globalAlpha = al; x.lineWidth = lw; x.beginPath();
    for (let q = 0; q <= 1.001; q += .035) { const r = 8 + q * R, a = k / 5 * TAU + rot + off + q * 3.4 + Math.sin(t / 420 + q * 9 + k) * .06 * q; const px = cx + Math.cos(a) * r, py = cy + Math.sin(a) * r; q ? x.lineTo(px, py) : x.moveTo(px, py); }
    x.stroke();
  };
  const deep = sideGrad(x, w, '#000000', '#14404a', '#7fb8f0'), main = sideGrad(x, w, '#0f5c2c', '#6fc0b0', '#ffffff'), line = sideGrad(x, w, '#2f9a55', '#dcf6ff', '#ffffff');
  const big = Math.max(18, Math.min(w, h) * .09);
  for (let k = 0; k < 5; k++) { arm(k, .45, big, deep, .8); arm(k, 0, big * .6, main, .75); arm(k, -.1, 3, line, .65); }
  x.globalAlpha = 1;
  // 中心へ吸いこまれる粒
  const dot = [sideGrad(x, w, '#4fcf7a', '#cdf0ff', '#ffffff'), sideGrad(x, w, '#000000', '#2a6070', '#7ab8f5')];
  seed.forEach(([a, b, s], i) => {
    const f = ((t / 3600) * (.6 + s * .8) + b) % 1, r = (1 - f) * R, ang = a * TAU + f * 3.6 + rot;
    x.globalAlpha = Math.sin(f * Math.PI) * .9; x.fillStyle = dot[i % 2]; x.beginPath(); x.arc(cx + Math.cos(ang) * r, cy + Math.sin(ang) * r, 1 + s * 2.4, 0, TAU); x.fill();
  });
  x.globalAlpha = 1;
  // 中心：2つの色が混ざる光
  const rc = Math.min(w, h) * (.24 + .02 * Math.sin(t / 340)), g = x.createRadialGradient(cx, cy, 0, cx, cy, rc);
  g.addColorStop(0, 'rgba(222,248,255,.8)'); g.addColorStop(.4, 'rgba(100,185,180,.4)'); g.addColorStop(1, 'rgba(100,185,180,0)'); x.fillStyle = g; x.beginPath(); x.arc(cx, cy, rc, 0, TAU); x.fill();
  // 先輩 12-03：四角く始まらないように、真ん中から丸く広がって出てくる（ふちはぼかす）
  if (t < SWIRL_BORN) {
    const k = Math.max(0, t) / SWIRL_BORN, r = 4 + (1 - Math.pow(1 - k, 2)) * Math.hypot(w, h) * .85, m = x.createRadialGradient(cx, cy, 0, cx, cy, r);
    m.addColorStop(0, '#000'); m.addColorStop(.6, '#000'); m.addColorStop(1, 'rgba(0,0,0,0)');
    x.save(); x.globalCompositeOperation = 'destination-in'; x.fillStyle = m; x.fillRect(0, 0, w, h); x.restore();
  }
}

/* ---------- 封印の黄金櫃の絵（先輩 12-03：真上から見た形。蓋は横へ滑って開き、中は真っ黒。蓋にエジプトの目と模様） ----------
 * 土台と蓋を別々の絵にして、場の上の演出（canvas）と、選んだ後の演出（DOM）の両方で同じ絵を使う */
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
  // エジプトの目（ホルスの目）：眉・目の形・瞳・下に伸びる線と渦
  + '<g fill="none" stroke="#2a1a02" stroke-linecap="round"><path d="M52 44 Q72 31 99 43" stroke-width="3.6"/><path d="M54 53 Q73 39 94 52 Q74 63 54 53 Z" fill="#fff3c0" stroke-width="2.6"/><path d="M94 52 L103 51" stroke-width="2.6"/><path d="M72 60 L69 75" stroke-width="3.4"/><path d="M80 59 Q86 74 97 70 Q102 66 97 63 Q93 62 93 66" stroke-width="2.4"/></g><circle cx="74" cy="51" r="6.5" fill="#1c4fa8" stroke="#2a1a02" stroke-width="1.5"/><circle cx="74" cy="51" r="2.8" fill="#000"/><circle cx="72" cy="49" r="1.4" fill="#fff"/>';
const svgBox = inner => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${CHEST_W} ${CHEST_H}" width="${CHEST_W * 3}" height="${CHEST_H * 3}">${inner}</svg>`;
let chestImgs = null;
function chestArt() {
  if (!chestImgs) chestImgs = [CHEST_BASE, CHEST_LID].map(s => { const im = new Image(); im.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svgBox(s)); return im; });
  return chestImgs;
}

/* ---------- 魔宮の賄賂の霧（先輩 12-03：怪しい空気。お互いの手札とフィールドに薄い霧がかかる） ---------- */
function bribeFog(root) {
  const rects = ['#board', '#hand0', '#hand1'].map(q => root.querySelector(q)).filter(Boolean).map(e => e.getBoundingClientRect()).filter(r => r.width && r.height);
  const c = document.createElement('canvas'); c.className = 'bribe-fog'; c.style.cssText = 'position:fixed;left:0;top:0;width:100vw;height:100vh;z-index:25;pointer-events:none';
  (root.querySelector('.droot') || root).appendChild(c);
  const seed = Array.from({ length: 16 * rects.length }, () => [Math.random(), Math.random(), Math.random()]);
  return {
    draw(t, al) {
      const w = c.clientWidth || window.innerWidth, h = c.clientHeight || window.innerHeight;
      if (c.width !== w || c.height !== h) { c.width = w; c.height = h; }
      const x = c.getContext('2d'); x.clearRect(0, 0, w, h);
      if (al <= 0) return;
      rects.forEach((r, n) => {
        x.save(); x.beginPath(); x.rect(r.left - 4, r.top - 4, r.width + 8, r.height + 8); x.clip();
        x.globalAlpha = al; x.fillStyle = 'rgba(60,40,80,.18)'; x.fillRect(r.left - 4, r.top - 4, r.width + 8, r.height + 8);
        for (let i = 0; i < 16; i++) {
          const [a, b, s] = seed[n * 16 + i], R = Math.max(30, Math.min(r.width, 420) * (.16 + s * .2));
          const px = r.left - R + ((a * (r.width + R * 2) + t * (.008 + s * .018) * (i % 2 ? 1 : -1)) % (r.width + R * 2) + (r.width + R * 2)) % (r.width + R * 2), py = r.top + b * r.height + Math.sin(t / 900 + i) * 8;
          const g = x.createRadialGradient(px, py, 0, px, py, R); g.addColorStop(0, i % 3 ? 'rgba(206,196,226,.2)' : 'rgba(150,190,160,.18)'); g.addColorStop(1, 'rgba(190,180,215,0)');
          x.fillStyle = g; x.beginPath(); x.arc(px, py, R, 0, TAU); x.fill();
        }
        x.restore();
      });
    },
    remove() { c.remove(); },
  };
}

/* ---------- 下ごしらえ ---------- */
function hexA(h, a) { const n = parseInt(h.slice(1), 16); return `rgba(${n >> 16 & 255},${n >> 8 & 255},${n & 255},${a})`; }
const SPR = {}, HSPR = {};
function spr(c) {
  if (SPR[c]) return SPR[c];
  const o = document.createElement('canvas'); o.width = o.height = 64;
  const x = o.getContext('2d'), g = x.createRadialGradient(32, 32, 0, 32, 32, 32);
  g.addColorStop(0, '#fff'); g.addColorStop(.18, c); g.addColorStop(.5, hexA(c, .35)); g.addColorStop(1, hexA(c, 0));
  x.fillStyle = g; x.fillRect(0, 0, 64, 64); return (SPR[c] = o);
}
/** 虹色の光（色相 h） */
function hspr(h) {
  h = Math.round((((h % 360) + 360) % 360) / 15) * 15 % 360;
  if (HSPR[h]) return HSPR[h];
  const o = document.createElement('canvas'); o.width = o.height = 64;
  const x = o.getContext('2d'), g = x.createRadialGradient(32, 32, 0, 32, 32, 32);
  g.addColorStop(0, '#fff'); g.addColorStop(.2, `hsla(${h},100%,65%,1)`); g.addColorStop(.5, `hsla(${h},100%,60%,.35)`); g.addColorStop(1, `hsla(${h},100%,60%,0)`);
  x.fillStyle = g; x.fillRect(0, 0, 64, 64); return (HSPR[h] = o);
}
let SMOKE = null;
function smoke() {
  if (SMOKE) return SMOKE;
  const o = document.createElement('canvas'); o.width = o.height = 64;
  const x = o.getContext('2d'), g = x.createRadialGradient(32, 32, 0, 32, 32, 32);
  g.addColorStop(0, 'rgba(40,36,34,.7)'); g.addColorStop(1, 'rgba(40,36,34,0)'); x.fillStyle = g; x.fillRect(0, 0, 64, 64); return (SMOKE = o);
}
const hsl = (h, l, a) => `hsla(${((h % 360) + 360) % 360},100%,${l}%,${a})`;
function rr(c, x, y, w, h, r) { c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r); c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath(); }
const SPELL = '#5dbfa1', TRAP = '#d98bb2';
const ST_IMG = {};
/** 魔法・罠カードの表面 */
function stImg(d) {
  const k = d.name;
  if (ST_IMG[k]) return ST_IMG[k];
  const CW = 78, CH = 114, o = document.createElement('canvas'); o.width = CW * 2; o.height = CH * 2;
  const x = o.getContext('2d'); x.scale(2, 2);
  const spell = d.kind === 'spell';
  rr(x, 1, 1, CW - 2, CH - 2, 6); x.fillStyle = spell ? SPELL : TRAP; x.fill(); x.lineWidth = 1.6; x.strokeStyle = '#24150b'; x.stroke();
  x.fillStyle = 'rgba(255,255,255,.62)'; rr(x, 5, 5, CW - 10, 22, 3); x.fill();
  x.fillStyle = '#262b3a'; x.font = '700 9px sans-serif'; x.fillText(d.name.slice(0, 7), 8, 15); x.fillText(d.name.slice(7, 14), 8, 25);
  x.fillStyle = 'rgba(255,255,255,.28)'; rr(x, 5, 31, CW - 10, 56, 3); x.fill();
  x.fillStyle = 'rgba(38,43,58,.3)'; x.font = '700 30px sans-serif'; x.textAlign = 'center'; x.fillText(spell ? '✦' : '◆', CW / 2, 70);
  x.fillStyle = 'rgba(255,255,255,.62)'; rr(x, 5, CH - 19, CW - 10, 14, 3); x.fill();
  x.fillStyle = '#262b3a'; x.font = '700 9px sans-serif'; x.fillText(`${d.subtype || ''}${spell ? '魔法' : '罠'}`, CW / 2, CH - 8);
  return (ST_IMG[k] = o);
}
/** app.js から受け取ったカード（{rect, d, atk, def, faceUp, defPos}）を、演出で動かすカードにする */
function mk(c) {
  if (!c || !c.rect) return null;
  const r = c.rect, def = !!c.defPos;
  const img = !c.faceUp ? backImg() : cardImg(c.d, c.atk, c.def);
  // 守備表示のカードは横向き（画面の四角は横長なので、縦横を入れ替えて回す）
  return { uid: c.uid, img, x: r.left + r.width / 2, y: r.top + r.height / 2, w: def ? r.height : r.width, h: def ? r.width : r.height,
    rot: 0, base: def ? Math.PI / 2 : 0, s: 1, sy: 1, a: 1, flip: 1, glow: 0, gc: '#fff', def };
}


/* ---------- 演出はプレイマット（盤面）の中だけに描く：描いた後、盤面の外を消す ---------- */
let clipR = null, clipB = null; // clipB：盤面（斜めの時は台形なので、その形で切り抜く）
function setClip(root) { const b = root.querySelector('#board'); clipB = b; clipR = b ? b.getBoundingClientRect() : null; }
/** 盤面の外（画面全体）にも、演出と同じ暗さ・白いベールをかける（MASTER：暗転と明転は画面全体で） */
function veilOutside(fill) {
  if (!clipR || !fill) return;
  const dpr = cv.width / (window.innerWidth || 1), b = clipR, r = 14;
  ctx.save(); ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.globalCompositeOperation = 'source-over'; ctx.fillStyle = fill; ctx.beginPath(); ctx.rect(-10, -10, W + 20, H + 20);
  if (clipB && clipB.isConnected) boardPath(ctx, clipB, r); else { ctx.moveTo(b.left + r, b.top); ctx.arcTo(b.left, b.top, b.left, b.bottom, r); ctx.arcTo(b.left, b.bottom, b.right, b.bottom, r); ctx.arcTo(b.right, b.bottom, b.right, b.top, r); ctx.arcTo(b.right, b.top, b.left, b.top, r); ctx.closePath(); }
  ctx.fill('evenodd'); ctx.restore();
}
function maskToBoard() {
  if (!clipR) return;
  const dpr = cv.width / (window.innerWidth || 1);
  ctx.save(); ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.globalCompositeOperation = 'destination-in';
  ctx.fillStyle = '#000'; if (clipB && clipB.isConnected) { ctx.beginPath(); boardPath(ctx, clipB); } else rr(ctx, clipR.left, clipR.top, clipR.width, clipR.height, 14);
  ctx.fill();
  ctx.restore();
}

/* ---------- キャンバス ---------- */
let cv = null, ctx = null, W = 0, H = 0;
/** 先輩 11-26：紙を innerHeight にすると、innerHeight が見える高さより小さい時、下に帯が残った。
 *  CSSの箱（100vw×100vh）・innerHeight・見えている高さの、一番大きいものを紙の大きさにする（はみ出た分は画面の外なので見えない） */
function screenSize() {
  const was = cv.style.display; cv.style.width = cv.style.height = ''; cv.style.display = 'block';
  const r = cv.getBoundingClientRect ? cv.getBoundingClientRect() : { width: 0, height: 0 }; cv.style.display = was;
  const de = document.documentElement || {}, vv = window.visualViewport;
  return {
    w: Math.ceil(Math.max(r.width, window.innerWidth, de.clientWidth || 0, vv ? vv.width + vv.offsetLeft : 0)),
    h: Math.ceil(Math.max(r.height, window.innerHeight, de.clientHeight || 0, vv ? vv.height + vv.offsetTop : 0)),
  };
}
function ensureCanvas(root) {
  if (!cv || !cv.isConnected) {
    cv = document.createElement('canvas'); cv.className = 'fx-layer';
    (root.querySelector('.droot') || root).appendChild(cv);
    ctx = cv.getContext('2d');
  }
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  ({ w: W, h: H } = screenSize());
  cv.width = W * dpr; cv.height = H * dpr; ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  cv.style.width = W + 'px'; cv.style.height = H + 'px'; // No.36：見た目の大きさを中身とそろえる（CSSの100vhは、iPhoneでバーが出ていると innerHeight より大きく、絵が縦にのびて下ほどずれた）
}

/**
 * カードの専用演出を再生する。
 * info = { key, name, kind, me（発動したのが画面の下の人か）, speed,
 *          self（発動したカード）, dest（この効果で破壊されるカード）, att（攻撃してきたモンスター）, target（対象のカード）,
 *          opp（相手のモンスター）, mons（フィールドのモンスター）, traps（フィールドの罠）,
 *          board: {left, top, right, bottom, cx, cy, myMonY, oppMonY, myStY}, deck, gy, hand（それぞれ {x, y}）, drawn（ドローした枚数） }
 */
/** 先輩 12-03：増援・封印の黄金櫃の「選んだ後」の演出（CPU・オンライン・デモで共通）。
 * info = { key: 'reinforce'|'sarco', d, board: 盤面の四角, hand: 手札の位置, speed } */
export async function playPickLanding(root, info) {
  const host = root.querySelector('.droot') || root, b = info.board;
  const layer = document.createElement('div');
  layer.className = 'pick-land'; layer.style.cssText = 'position:fixed;inset:0;z-index:27;pointer-events:none;overflow:hidden';
  host.appendChild(layer);
  const cx = b.left + b.width / 2, cy = b.top + b.height / 2, cw = Math.max(64, Math.min(120, b.width * .22)), ch = cw * 86 / 59;
  const sp = info.speed || 1, ms = v => v / sp, nap = v => new Promise(r => setTimeout(r, ms(v)));
  const run = (el, frames, dur, opt = {}) => el.animate(frames, { duration: ms(dur), fill: 'forwards', ...opt }).finished;
  const box = (html, x, y, w, h, z = 1) => { const el = document.createElement('div'); el.style.cssText = `position:absolute;left:${x - w / 2}px;top:${y - h / 2}px;width:${w}px;height:${h}px;z-index:${z}`; el.innerHTML = html; layer.appendChild(el); return el; };
  const card = (x, y, z, w = cw, h = ch) => { const el = box('', x, y, w, h, z), img = cardImg(info.d), c = document.createElement('canvas'); c.width = img.width || w * 2; c.height = img.height || h * 2; c.style.cssText = 'width:100%;height:100%;filter:drop-shadow(0 8px 10px rgba(0,0,0,.55))'; try { c.getContext('2d').drawImage(img, 0, 0, c.width, c.height); } catch (e) { /* 絵がまだ読めない時は空のまま */ } el.appendChild(c); return el; };
  const hand = info.hand || { x: cx, y: b.top + b.height };
  try {
    if (info.key === 'struggle') {
      // 苦渋の決断：急かしていた針がゆっくりになりながら12時で重なり、そのカードを手札に加える
      endHold('struggle');
      const R = Math.min(b.width * .34, b.height * .36), cv = document.createElement('canvas'), dpr = Math.min(2, window.devicePixelRatio || 1), size = R * 3.4;
      const holder = box('', cx, cy, size, size, 1); cv.width = cv.height = size * dpr; cv.style.cssText = 'width:100%;height:100%'; holder.appendChild(cv);
      const x = cv.getContext('2d'); x.setTransform(dpr, 0, 0, dpr, 0, 0);
      const from = hurry(performance.now() * (window.__fxSlow || 1)), DUR = ms(2200);
      // 今の向きから、あと何周かして12時へ（だんだん遅くなる）
      const m0 = from.m, m1 = TAU * 4, h0 = from.h, h1 = TAU * 2;
      await new Promise(done => { const t0 = performance.now(); const step = () => { if (!cv.isConnected) return done(); const p = Math.min(1, (performance.now() - t0) / DUR), e = 1 - Math.pow(1 - p, 3), glow = p >= 1 ? 1 : 0; x.clearRect(0, 0, size, size); drawClock(x, size / 2, size / 2, R, h0 + (h1 - h0) * e, m0 + (m1 - m0) * e, glow, 1); if (p < 1) requestAnimationFrame(step); else done(); }; step(); });
      const ring = box('', cx, cy, R * 3, R * 3, 3); ring.style.cssText += ';border-radius:50%;background:radial-gradient(circle,#fff 0 10%,rgba(255,200,110,.8) 36%,rgba(255,160,80,0) 70%)';
      run(ring, [{ transform: 'scale(.2)', opacity: 1 }, { transform: 'scale(1.3)', opacity: 0 }], 700);
      await nap(450);
      const w = cw * .85, h = w * 86 / 59, c = card(cx, cy, 4, w, h);
      await run(c, [{ transform: 'scale(.2)', opacity: 0, filter: 'brightness(3)' }, { transform: 'scale(1.08)', opacity: 1, filter: 'brightness(1.4)', offset: .75 }, { transform: 'none', opacity: 1, filter: 'brightness(1)' }], 650, { easing: 'ease-out' });
      run(holder, [{ opacity: 1 }, { opacity: .25 }], 800);
      await nap(700);
      await run(c, [{ transform: 'none', opacity: 1 }, { transform: `translate(${hand.x - cx}px,${hand.y - cy}px) scale(.8)`, opacity: .3 }], 600, { easing: 'cubic-bezier(.5,0,.3,1)' });
    } else if (info.key === 'witch') {
      // 選んだ場所（盤の中ほど）に魔法陣が開き、そこから選んだカードが召喚されて手札へ
      const w = cw * .85, h = w * 86 / 59, ring = Math.max(w * 3, 170), gy = cy + h * .42;
      const circle = box(`<svg viewBox="-50 -50 100 100" width="100%" height="100%" style="overflow:visible;filter:drop-shadow(0 0 5px #9a5ad8) drop-shadow(0 0 12px #3a8a50)"><g fill="none" stroke="#d8c0ff" stroke-width="1.1"><circle r="48"/><circle r="43"/><circle r="27"/><path d="M0 -43 L25.3 34.8 L-40.9 -13.3 H40.9 L-25.3 34.8 Z"/></g>${Array.from({ length: 16 }, (_, i) => `<text x="0" y="-44" font-size="4.6" fill="#b8ffc8" text-anchor="middle" transform="rotate(${i * 22.5})">${'ᚠᚢᚦᚨᚱᚲᚷᚹᚺᚾᛁᛃᛇᛈᛉᛊ'[i]}</text>`).join('')}</svg>`, cx, gy, ring, ring, 1);
      await run(circle, [{ transform: 'scaleY(.42) rotate(0deg) scale(.1)', opacity: 0 }, { transform: 'scaleY(.42) rotate(140deg) scale(1)', opacity: 1 }], 700, { easing: 'ease-out' });
      circle.animate([{ transform: 'scaleY(.42) rotate(140deg)' }, { transform: 'scaleY(.42) rotate(500deg)' }], { duration: ms(3600), fill: 'forwards' });
      for (let i = 0; i < 26; i++) { const x = cx + (Math.random() - .5) * ring * .8, s = 18 + Math.random() * 30, p = box('', x, gy + (Math.random() - .5) * ring * .25, s, s, 3), col = i % 3 ? '90,40,130' : '40,110,70'; p.style.cssText += `;border-radius:50%;background:radial-gradient(closest-side,rgba(${col},.9),rgba(${col},0));opacity:0`; run(p, [{ transform: 'none', opacity: 0 }, { opacity: 1, offset: .3 }, { transform: `translate(${(Math.random() - .5) * 50}px,${-h * (.8 + Math.random())}px) scale(1.8)`, opacity: 0 }], 900 + Math.random() * 700, { delay: ms(Math.random() * 600), easing: 'ease-out' }); }
      const c = card(cx, cy, 2, w, h);
      await run(c, [{ transform: `translateY(${h * .75}px) scaleY(.05)`, opacity: 0, filter: 'brightness(0)' }, { transform: `translateY(${h * .2}px) scaleY(.7)`, opacity: 1, filter: 'brightness(.35) drop-shadow(0 0 18px #b080ff)', offset: .55 }, { transform: 'translateY(-14px)', opacity: 1, filter: 'brightness(1) drop-shadow(0 0 10px #b080ff)' }], 1300, { easing: 'cubic-bezier(.3,.7,.4,1)' });
      await nap(800);
      run(circle, [{ opacity: 1 }, { opacity: 0 }], 600);
      await run(c, [{ transform: 'translateY(-14px)', opacity: 1 }, { transform: `translate(${hand.x - cx}px,${hand.y - cy}px) scale(.8)`, opacity: .3 }], 600, { easing: 'cubic-bezier(.5,0,.3,1)' });
    } else if (info.key === 'dimbolt') {
      // ディメンション・マジックの「その後」（先輩 12-04）：鎖が交差して巻きつき、震えるところへナイフが4本刺さって破壊
      const el = info.target; if (!el) return;
      const r = el.getBoundingClientRect(), tx = r.left + r.width / 2, ty = r.top + r.height / 2, w = r.width * 1.15, h = r.height * 1.15;
      const k = { layer, ms, nap, run, box };
      const c = card(tx, ty, 2, r.width, r.height);
      el.style.visibility = 'hidden';
      await chains(k, tx, ty, r.width, r.height, false).wrap(700);
      // 鎖が絡まった後、カードと鎖がいっしょに小刻みに震える
      const tremble = layer.animate([{ transform: 'translate(0,0)' }, { transform: 'translate(-3px,1px)' }, { transform: 'translate(2px,-2px)' }, { transform: 'translate(3px,1px)' }, { transform: 'translate(-2px,-1px)' }, { transform: 'translate(0,0)' }], { duration: ms(130), iterations: Infinity });
      await nap(750);
      tremble.cancel();
      await knives(k, tx, ty, w, h, () => run(layer, [{ transform: 'none' }, { transform: 'translate(-5px,3px)' }, { transform: 'translate(3px,-2px)' }, { transform: 'none' }], 160, { fill: 'none' }));
      await nap(350);
      const ring = box('', tx, ty, w * 3, w * 3, 12); ring.style.cssText += ';border-radius:50%;background:radial-gradient(circle,#fff 0 12%,rgba(194,60,120,.9) 38%,rgba(90,0,60,0) 70%)';
      run(ring, [{ transform: 'scale(.3)', opacity: 1 }, { transform: 'scale(1.4)', opacity: 0 }], 520);
      for (let i = 0; i < 28; i++) { const a = Math.random() * Math.PI * 2, d = w * (.9 + Math.random() * 1.8), p = box('', tx + (Math.random() - .5) * w * .6, ty + (Math.random() - .5) * h * .6, 6, 11, 12); p.style.cssText += `;background:${['#fff', '#c23c78', '#1a0a14', '#aab0bc'][i % 4]}`; run(p, [{ transform: 'none', opacity: 1 }, { transform: `translate(${Math.cos(a) * d}px,${Math.sin(a) * d}px) rotate(320deg) scale(.3)`, opacity: 0 }], 520 + Math.random() * 300, { easing: 'ease-out' }); }
      // 鎖とナイフは、砕けた余韻を残してなだらかに消える
      c.style.visibility = 'hidden';
      await nap(450);
      await softOut(layer, sp);
    } else if (info.key === 'terra') {
      // テラ・フォーミング（先輩 12-04）：選んだカードが虹の光とオーブに包まれて現れ、手札へ
      const w = cw * .9, h = w * 86 / 59;
      const halo = box('', cx, cy, cw * 3, cw * 3, 1); halo.style.cssText += ';border-radius:50%;background:conic-gradient(#f1c9c9,#f3dcc0,#f1ecc4,#cbe8d2,#c6e2f1,#d2cdf1,#efcbe4,#f1c9c9);-webkit-mask:radial-gradient(closest-side,#000 30%,transparent);mask:radial-gradient(closest-side,#000 30%,transparent)';
      run(halo, [{ transform: 'scale(.2) rotate(0deg)', opacity: 0 }, { transform: 'scale(1) rotate(140deg)', opacity: 1, offset: .3 }, { transform: 'scale(1.1) rotate(420deg)', opacity: 1, offset: .8 }, { transform: 'scale(1.5) rotate(500deg)', opacity: 0 }], 2100);
      const c = card(cx, cy, 2, w, h);
      for (let i = 0; i < 40; i++) { const dx = (Math.random() - .5) * cw * 2.8, s = 5 + Math.random() * 5, sway = 6 + Math.random() * 10, p = box('', cx + dx, cy + Math.random() * ch, s, s, 3), hue = Math.random() * 360; p.style.cssText += `;border-radius:50%;background:radial-gradient(circle,#fff 0 25%,hsl(${hue},60%,80%) 55%,hsla(${hue},60%,80%,0) 72%);opacity:0`; const up = ch * (1 + Math.random()); run(p, [{ transform: 'none', opacity: 0 }, { transform: `translate(${sway}px,${-up * .25}px)`, opacity: 1, offset: .25 }, { transform: `translate(${-sway}px,${-up * .5}px)`, opacity: .9, offset: .5 }, { transform: `translate(${sway}px,${-up * .75}px)`, opacity: .6, offset: .75 }, { transform: `translate(0,${-up}px)`, opacity: 0 }], 900 + Math.random() * 700, { delay: ms(Math.random() * 600), easing: 'ease-out' }); }
      await run(c, [{ transform: 'translateY(40px) scale(.5)', opacity: 0, filter: 'brightness(3)' }, { transform: 'scale(1.08)', opacity: 1, filter: 'brightness(1.6) drop-shadow(0 0 16px #fff)', offset: .8 }, { transform: 'none', opacity: 1, filter: 'brightness(1) drop-shadow(0 0 10px #fff)' }], 800, { easing: 'ease-out' });
      await nap(800);
      await run(c, [{ transform: 'none', opacity: 1 }, { transform: `translate(${hand.x - cx}px,${hand.y - cy}px) scale(.8)`, opacity: .3 }], 600, { easing: 'cubic-bezier(.5,0,.3,1)' });
    } else if (info.key === 'foolish') {
      // おろかな埋葬（先輩 12-04）：半透明の夜と霧の場へ、手札と同じ大きさのカードを雑に投げ、飾りのない石の十字架がまっすぐ落ちて刺さる。上の方から小さい黒いオーブに分かれて消える
      const hands = [...root.querySelectorAll('#hand0 [data-uid], #hand1 [data-uid]')].map(e => e.offsetWidth).filter(v => v > 0);
      const w = hands.length ? Math.max(...hands) : cw * .6, h = w * 86 / 59, tilt = -17;
      const night = box('', b.left + b.width / 2, b.top + b.height / 2, b.width, b.height, 0); night.style.cssText += ';background:rgba(3,4,10,.5);border-radius:12px;overflow:hidden';
      for (let i = 0; i < 12; i++) { const f = document.createElement('div'), s = b.width * (.35 + Math.random() * .35); f.style.cssText = `position:absolute;left:${Math.random() * b.width - s / 2}px;top:${Math.random() * b.height - s / 2}px;width:${s}px;height:${s * .6}px;border-radius:50%;background:radial-gradient(closest-side,rgba(180,190,215,.24),rgba(180,190,215,0));opacity:0`; night.appendChild(f); f.animate([{ opacity: 0 }, { opacity: 1 }], { duration: ms(500), delay: ms(i * 25), fill: 'forwards' }); f.animate([{ transform: 'translateX(-24px)' }, { transform: 'translateX(24px)' }], { duration: ms(2600 + Math.random() * 900), direction: 'alternate', iterations: Infinity }); }
      await run(night, [{ opacity: 0 }, { opacity: 1 }], 500);
      // 深淵：底の見えない穴が開く
      const hr = Math.max(w * 1.5, 70), hole = box('', cx, cy, hr * 2.2, hr * 2.2, 1);
      hole.style.cssText += ';border-radius:50%;background:radial-gradient(closest-side,#000 0 52%,rgba(4,0,10,.97) 64%,rgba(40,14,60,.85) 76%,rgba(110,80,160,.35) 86%,rgba(60,40,100,0) 100%)';
      const inner = box('', cx, cy, hr * 1.6, hr * 1.6, 1); inner.style.cssText += ';border-radius:50%;background:conic-gradient(rgba(150,120,200,0),rgba(150,120,200,.28),rgba(150,120,200,0) 40%,rgba(150,120,200,.2),rgba(150,120,200,0) 80%);-webkit-mask:radial-gradient(closest-side,transparent 20%,#000 70%,transparent);mask:radial-gradient(closest-side,transparent 20%,#000 70%,transparent)';
      inner.animate([{ transform: 'rotate(0deg)' }, { transform: 'rotate(-360deg)' }], { duration: ms(2400), iterations: Infinity });
      run(inner, [{ opacity: 0 }, { opacity: 1 }], 500);
      await run(hole, [{ transform: 'scale(.1)', opacity: 0 }, { transform: 'scale(1)', opacity: 1 }], 520, { easing: 'ease-out' });
      const c = card(cx, cy, 2, w, h);
      // 雑に投げられて穴の上へ → 回りながら深い底へ落ちて、見えなくなる
      await run(c, [{ transform: `translate(${b.width * .3}px,${b.height * .55}px) rotate(150deg) scale(1.35)`, opacity: .3 }, { transform: `translate(${b.width * .04}px,${-h * .5}px) rotate(${tilt - 20}deg) scale(1.1)`, opacity: 1 }], 560, { easing: 'cubic-bezier(.3,.6,.5,1)' });
      await run(c, [{ transform: `translate(${b.width * .04}px,${-h * .5}px) rotate(${tilt - 20}deg) scale(1.1)`, opacity: 1, filter: 'brightness(1)' }, { transform: 'translate(0,0) rotate(150deg) scale(.55)', opacity: .8, filter: 'brightness(.45)', offset: .5 }, { transform: 'translate(0,3px) rotate(420deg) scale(.04)', opacity: 0, filter: 'brightness(0)' }], 1150, { easing: 'cubic-bezier(.45,0,.8,.7)' });
      await nap(250);
      // その落ちた所へ、太い石の十字架が落ちてくる
      const sh = h * 1.8, sw = sh * .72;
      const cross = box('<svg viewBox="0 0 72 100" width="100%" height="100%" style="overflow:visible;filter:drop-shadow(0 6px 5px rgba(0,0,0,.7))"><path d="M23 2 L49 3 L48 22 L69 21 L70 47 L49 46 L50 100 L22 100 L23 46 L2 47 L3 21 L23 22 Z" fill="#7d7f84" stroke="#34363b" stroke-width="2" stroke-linejoin="round"/><path d="M27 7 L44 7 L43 26 L65 26 L65 31 L27 28 Z" fill="#93969c"/><g fill="#696b71"><circle cx="31" cy="14" r="3"/><circle cx="13" cy="34" r="2.4"/><circle cx="41" cy="58" r="2.6"/><circle cx="31" cy="78" r="2"/><circle cx="58" cy="33" r="1.8"/></g><path d="M36 48 L33 60 L38 66 L35 80" stroke="#4a4d54" stroke-width="1.3" fill="none"/></svg>', cx, cy - sh * .36, sw, sh, 3);
      await run(cross, [{ transform: `translateY(${-b.height * .75}px)`, opacity: .6, clipPath: 'inset(-20% -30% 11% -30%)' }, { transform: 'none', opacity: 1, clipPath: 'inset(-20% -30% 11% -30%)' }], 300, { easing: 'cubic-bezier(.7,0,1,.6)' });
      run(hole, [{ transform: 'scale(1)', opacity: 1 }, { transform: 'scale(.55)', opacity: 0 }], 600); run(inner, [{ opacity: 1 }, { opacity: 0 }], 400);
      for (let i = 0; i < 24; i++) { const a = -Math.random() * Math.PI, d = w * (.8 + Math.random() * 1.6), p = box('', cx, cy + h * .15, 6, 6, 4); p.style.cssText += `;background:${i % 2 ? '#4a4038' : '#7d7f84'};border-radius:2px`; run(p, [{ transform: 'none', opacity: 1 }, { transform: `translate(${Math.cos(a) * d}px,${Math.sin(a) * d}px) rotate(200deg)`, opacity: 0 }], 520 + Math.random() * 320, { easing: 'ease-out' }); }
      run(layer, [{ transform: 'none' }, { transform: 'translate(0,16px)' }, { transform: 'translate(0,-8px)' }, { transform: 'translate(0,4px)' }, { transform: 'none' }], 400, { fill: 'none' });
      await nap(850);
      // 上の方から削れて、小さい黒いオーブに分かれて昇りながら消える
      const topY = cy - sh * .36 - sh / 2, botY = cy + h / 2, span = botY - topY, DUR = 1700;
      const eat = (el, y0, hh) => { const a = Math.max(0, (y0 - topY) / span), z = Math.min(1, (y0 + hh - topY) / span); run(el, [{ clipPath: 'inset(0% -30% 0% -30%)' }, { clipPath: 'inset(100% -30% 0% -30%)' }], DUR * (z - a), { delay: ms(DUR * a), easing: 'linear' }); };
      cross.style.clipPath = 'inset(0% -30% 11% -30%)';
      eat(cross, cy - sh * .36 - sh / 2, sh * .89);
      for (let i = 0; i < 90; i++) {
        const f = i / 90, y = topY + f * span, half = y < cy - h / 2 ? sw / 2 * (Math.abs((y - topY) / sh - .31) < .1 ? 1 : .32) : w / 2, s = 5 + Math.random() * 7;
        const o = box('', cx + (Math.random() - .5) * half * 2, y, s, s, 5); o.style.cssText += ';border-radius:50%;background:radial-gradient(circle,#000 0 45%,rgba(25,0,45,.95) 58%,rgba(110,70,180,.6) 70%,rgba(40,0,80,0) 76%);opacity:0';
        run(o, [{ transform: 'scale(.4)', opacity: 0 }, { transform: 'translate(0,-6px) scale(1)', opacity: 1, offset: .2 }, { transform: `translate(${(Math.random() - .5) * 50}px,${-30 - Math.random() * 70}px) scale(.15)`, opacity: 0 }], 700 + Math.random() * 500, { delay: ms(f * DUR), easing: 'ease-out' });
      }
      await nap(DUR + 900);
      await run(night, [{ opacity: 1 }, { opacity: 0 }], 700);
    } else if (info.key === 'reinforce') {
      const tilt = 13;
      // 先輩 12-03：カードは小さく（手札の見た目くらい）
      const w = cw * .68, h = w * 86 / 59;
      const c = card(cx, cy, 2, w, h);
      // 雑に落ちる：高い所から回りながら落ちて、少し跳ねて、傾いたまま止まる
      await run(c, [{ transform: `translate(${-w * .5}px,${-b.height * .75}px) rotate(-38deg) scale(1.6)`, opacity: .2 }, { transform: `rotate(${tilt + 8}deg) scale(1)`, opacity: 1, offset: .74 }, { transform: `translateY(-10px) rotate(${tilt - 3}deg)`, offset: .87 }, { transform: `rotate(${tilt}deg)`, opacity: 1 }], 620, { easing: 'cubic-bezier(.45,.05,.8,.6)' });
      await nap(220);
      // 西洋の剣が、勢いよく斜めに突き刺さる。刺さる点（剣の下から16%）をカードの真ん中に合わせる
      const sh = Math.max(h * 2.5, cw * 1.9), sw = sh / 3, deg = 34, vx = Math.sin(deg * Math.PI / 180), vy = -Math.cos(deg * Math.PI / 180), D = Math.max(b.width, b.height) * .8;
      const sword = box(`<svg viewBox="0 0 80 240" width="100%" height="100%" style="filter:drop-shadow(0 6px 8px rgba(0,0,0,.6))"><defs><linearGradient id="plSteelL" x1="0" x2="1"><stop offset="0" stop-color="#8494a8"/><stop offset=".6" stop-color="#eef4fa"/><stop offset="1" stop-color="#ffffff"/></linearGradient><linearGradient id="plSteelR" x1="0" x2="1"><stop offset="0" stop-color="#b9c6d6"/><stop offset="1" stop-color="#5b6a7e"/></linearGradient><linearGradient id="plGold" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff0a8"/><stop offset=".45" stop-color="#e2b13a"/><stop offset="1" stop-color="#7a5208"/></linearGradient></defs><circle cx="40" cy="13" r="11" fill="url(#plGold)" stroke="#4a3004" stroke-width="1.5"/><circle cx="40" cy="13" r="5" fill="#c11f3a" stroke="#ffe9a0" stroke-width="1.2"/><circle cx="38" cy="11" r="1.6" fill="#fff"/><path d="M34 23 H46 L44 28 H36 Z" fill="url(#plGold)" stroke="#4a3004"/><rect x="35" y="28" width="10" height="34" fill="#4a1d10" stroke="#1e0a05" stroke-width="1.2"/><path d="M35 31 L45 37 M35 38 L45 44 M35 45 L45 51 M35 52 L45 58 M45 31 L35 37 M45 38 L35 44 M45 45 L35 51 M45 52 L35 58" stroke="#c9904a" stroke-width="1"/><path d="M40 60 C52 60 58 66 66 64 C74 62 78 56 76 51 C80 56 80 68 70 74 C62 78 52 72 40 76 C28 72 18 78 10 74 C0 68 0 56 4 51 C2 56 6 62 14 64 C22 66 28 60 40 60 Z" fill="url(#plGold)" stroke="#4a3004" stroke-width="1.5"/><path d="M12 69 Q26 71 33 66 M68 69 Q54 71 47 66" fill="none" stroke="#7a5208" stroke-width="1.2"/><path d="M40 61 L46 68 L40 76 L34 68 Z" fill="#1f5fd0" stroke="#ffe9a0" stroke-width="1.5"/><circle cx="38.5" cy="66" r="1.3" fill="#fff"/><path d="M29 75 L40 75 L40 236 L31 205 Z" fill="url(#plSteelL)"/><path d="M40 75 L51 75 L49 205 L40 236 Z" fill="url(#plSteelR)"/><path d="M29 75 L51 75 L49 205 L40 236 L31 205 Z" fill="none" stroke="#2f3a4a" stroke-width="1.5"/><path d="M37.5 82 L42.5 82 L41 188 L40 196 L39 188 Z" fill="#7b8ba0" stroke="#4a586c" stroke-width=".8"/><path d="M40 88 l2 5 -2 5 -2 -5 Z M40 104 l2 5 -2 5 -2 -5 Z M40 120 l2 5 -2 5 -2 -5 Z" fill="#e8c35a"/><path d="M32.5 80 L34 200 L40 228" fill="none" stroke="#fff" stroke-width="1" opacity=".85"/></svg>`, cx, cy - sh * .34, sw, sh, 3);
      sword.style.transformOrigin = '50% 84%'; sword.style.clipPath = 'inset(-20% -60% 16% -60%)';
      const stuck = `rotate(${deg}deg)`, from = k => `translate(${vx * D * k}px,${vy * D * k}px) ${stuck}`;
      // 剣の通った後に光の筋
      const trail = box('', cx + vx * D / 2, cy + vy * D / 2, 10, D, 2); trail.style.cssText += ';background:linear-gradient(180deg,rgba(255,255,255,0),rgba(210,235,255,.95));border-radius:5px;filter:blur(2px);opacity:0';
      run(trail, [{ opacity: 0, transform: `rotate(${deg}deg) scaleX(.4)` }, { opacity: 1, transform: `rotate(${deg}deg) scaleX(1.6)`, offset: .35 }, { opacity: 0, transform: `rotate(${deg}deg) scaleX(.1)` }], 330);
      await run(sword, [{ transform: from(1), opacity: .4 }, { transform: from(.82), opacity: 1, offset: .35 }, { transform: stuck, opacity: 1 }], 190, { easing: 'cubic-bezier(.7,0,1,.4)' });
      const flash = box('', cx, cy, w * 6, w * 6, 4); flash.style.cssText += ';border-radius:50%;background:radial-gradient(circle,#fff 0 12%,rgba(255,240,170,.85) 30%,rgba(255,220,120,0) 70%)';
      run(flash, [{ transform: 'scale(.3)', opacity: 1 }, { transform: 'scale(1.3)', opacity: 0 }], 300);
      for (const [size, dur] of [[w * 1.6, 420], [w * 2.6, 620]]) { const ring = box('', cx, cy, size, size, 4); ring.style.cssText += ';border:4px solid #fff2b0;border-radius:50%'; run(ring, [{ transform: 'scale(.15)', opacity: 1 }, { transform: 'scale(1.8)', opacity: 0 }], dur, { easing: 'ease-out' }); }
      for (let i = 0; i < 22; i++) { const a = Math.random() * Math.PI * 2, r = w * (1 + Math.random() * 2.2), p = box('', cx, cy, 3, 8 + Math.random() * 12, 4); p.style.cssText += `;background:${i % 2 ? '#fff' : '#ffd75a'};border-radius:2px`; run(p, [{ transform: `rotate(${a + Math.PI / 2}rad)`, opacity: 1 }, { transform: `translate(${Math.cos(a) * r}px,${Math.sin(a) * r}px) rotate(${a + Math.PI / 2}rad) scale(.3)`, opacity: 0 }], 380 + Math.random() * 240, { easing: 'ease-out' }); }
      run(layer, [{ transform: 'none' }, { transform: 'translate(-18px,14px)' }, { transform: 'translate(14px,-10px)' }, { transform: 'translate(-9px,6px)' }, { transform: 'translate(5px,-3px)' }, { transform: 'none' }], 380, { fill: 'none' });
      run(sword, [{ transform: stuck }, { transform: `rotate(${deg + 5}deg)` }, { transform: `rotate(${deg - 3.5}deg)` }, { transform: `rotate(${deg + 2}deg)` }, { transform: stuck }], 420);
      run(c, [{ transform: `rotate(${tilt}deg)` }, { transform: `rotate(${tilt - 7}deg) scale(.86)` }, { transform: `rotate(${tilt}deg)` }], 260);
      await nap(800);
      // 刺さった剣は光の玉になって消えていく
      const ox = cx + vx * sh * .3, oy = cy + vy * sh * .3;
      const orb = box('', ox, oy, sh * .55, sh * .55, 5); orb.style.cssText += ';border-radius:50%;background:radial-gradient(circle,#fff 0 28%,rgba(255,245,190,.9) 46%,rgba(255,210,110,0) 72%);opacity:0';
      run(sword, [{ transform: stuck, opacity: 1, filter: 'brightness(1)' }, { transform: stuck, opacity: 1, filter: 'brightness(3) drop-shadow(0 0 12px #fff2b0)', offset: .45 }, { transform: `${stuck} scale(.1)`, opacity: 0, filter: 'brightness(4)' }], 460, { easing: 'ease-in' });
      await run(orb, [{ transform: 'scale(.2)', opacity: 0 }, { transform: 'scale(1.1)', opacity: 1 }], 460);
      for (let i = 0; i < 14; i++) { const a = Math.random() * Math.PI * 2, r = sh * (.15 + Math.random() * .3), p = box('', ox, oy, 6, 6, 5); p.style.cssText += ';border-radius:50%;background:#fff6c8;box-shadow:0 0 8px 3px #ffd75a'; run(p, [{ transform: 'none', opacity: 1 }, { transform: `translate(${Math.cos(a) * r}px,${Math.sin(a) * r - sh * .25}px) scale(.2)`, opacity: 0 }], 600 + Math.random() * 300, { easing: 'ease-out' }); }
      await run(orb, [{ transform: 'scale(1.1)', opacity: 1 }, { transform: `translateY(${-sh * .25}px) scale(.05)`, opacity: 0 }], 520, { easing: 'ease-in' });
      // そのあとで、手札に加わる
      await run(c, [{ transform: `rotate(${tilt}deg)`, opacity: 1 }, { transform: `translate(${hand.x - cx}px,${hand.y - cy}px) rotate(0deg) scale(1)`, opacity: .5 }], 520, { easing: 'cubic-bezier(.5,0,.3,1)' });
    } else {
      const w = cw * 1.9, h = w * CHEST_H / CHEST_W, slid = `translateX(${CHEST_SLIDE}px)`;
      // 櫃の後ろ（プレイマットの真ん中）に、紫の粒が出る真っ黒な穴
      const hole = box('', cx, cy, w * 1.5, w * 1.5, 1); hole.style.cssText += ';border-radius:50%;background:radial-gradient(circle,#000 0 46%,rgba(20,0,40,.95) 56%,rgba(140,70,230,.75) 66%,rgba(90,30,170,0) 74%);opacity:0';
      const chest = box(`<svg viewBox="0 0 ${CHEST_W} ${CHEST_H}" width="100%" height="100%" style="overflow:visible;filter:drop-shadow(0 8px 8px rgba(0,0,0,.6))">${CHEST_BASE}<g class="lid">${CHEST_LID}</g></svg>`, cx, cy, w, h, 3);
      const lid = chest.querySelector('.lid'); lid.style.transform = slid;
      const c = card(cx, cy - ch * .9, 4);
      await run(c, [{ transform: 'scale(1.4)', opacity: 0 }, { transform: 'scale(1.2)', opacity: 1 }], 220);
      await nap(150);
      // 選んだカードが小さくなりながら、真っ黒な中へ沈む
      await run(c, [{ transform: 'scale(1.2)', opacity: 1 }, { transform: `translate(0,${ch * .9}px) rotate(10deg) scale(.45)`, opacity: 1, offset: .7 }, { transform: `translate(0,${ch * .9}px) rotate(16deg) scale(.15)`, opacity: 0 }], 750, { easing: 'ease-in' });
      // 蓋が横から滑ってきて閉まる
      await run(lid, [{ transform: slid }, { transform: 'translateX(0px)' }], 320, { easing: 'cubic-bezier(.6,0,.9,.6)' });
      run(layer, [{ transform: 'none' }, { transform: 'translate(-8px,0)' }, { transform: 'translate(4px,0)' }, { transform: 'none' }], 220, { fill: 'none' });
      await nap(450);
      await run(hole, [{ opacity: 0, transform: 'scale(.2) rotate(0deg)' }, { opacity: 1, transform: 'scale(1) rotate(90deg)' }], 380);
      const dots = setInterval(() => { for (let i = 0; i < 3; i++) { const a = Math.random() * Math.PI * 2, r = w * (.4 + Math.random() * .55), d = box('', cx, cy, 7, 7, 2); d.style.cssText += ';border-radius:50%;background:#c58bff;box-shadow:0 0 8px 3px #8b46e0'; d.animate([{ transform: `translate(${Math.cos(a) * r * .5}px,${Math.sin(a) * r * .5}px) scale(1)`, opacity: 1 }, { transform: `translate(${Math.cos(a) * r * 1.4}px,${Math.sin(a) * r * 1.4 - 24}px) scale(.2)`, opacity: 0 }], { duration: ms(700), fill: 'forwards' }).finished.then(() => d.remove(), () => {}); } }, ms(60));
      // 櫃が、転がりながら穴へ落ちていく
      await run(chest, [{ transform: 'none', opacity: 1, filter: 'brightness(1)' }, { transform: `translate(${w * .22}px,${-h * .18}px) rotate(40deg) scale(.92)`, offset: .2 }, { transform: `translate(${-w * .14}px,${-h * .1}px) rotate(420deg) scale(.5)`, offset: .62, filter: 'brightness(.6)' }, { transform: `translate(0,${-h * .12}px) rotate(900deg) scale(0)`, opacity: 0, filter: 'brightness(.2)' }], 1100, { easing: 'cubic-bezier(.4,0,.7,.6)' });
      clearInterval(dots);
      await nap(150);
      await run(hole, [{ opacity: 1, transform: 'scale(1) rotate(90deg)' }, { opacity: 0, transform: 'scale(.55) rotate(170deg)' }], SOFT_OUT, { easing: 'cubic-bezier(.45,0,.55,1)' });
    }
    if (info.key !== 'dimbolt') await softOut(layer, sp); // 終わりはなだらかに（dimbolt は中で消している）
  } finally { layer.remove(); }
}

export function playSignature(root, info) {
  ensureCanvas(root); setClip(root);
  return new Promise(resolve => {
    const S = setup(info);
    const fog = info.key === 'bribe' ? bribeFog(root) : null;
    S.boardEl = root.querySelector('#board'); // No.34：演出の途中で盤面が動いても、写しをマスについていかせる（draw で毎回ずらす）
    cv.style.display = 'block';
    const step = now => {
      if (S.done) return;
      tick(S, now); if (!S.full) maskToBoard(); veilOutside(S.dark > .01 ? `rgba(0,0,0,${S.dark * .65 * soft(((S.fadeEnd ?? S.end) - S.t) / SOFT_OUT)})` : null); drawMat(S);
      // カード名の帯が読み終われるまでは終わらない。最後は画面全体を SOFT_OUT かけてなだらかに消す（中身は削らないよう、その分あとに延ばす）
      const body = S.softOut ? S.end : S.end + SOFT_OUT - 1000;
      const end = S.title ? Math.max(body, S.title.t + 160 + TITLE_HOLD + TITLE_OUT + SOFT_OUT) : body, left = end - S.t;
      S.fadeEnd = end;
      cv.style.opacity = left < SOFT_OUT ? String(soft(left / SOFT_OUT)) : '';
      if (fog) { fog.draw(S.t, Math.max(0, Math.min(1, S.t / 600, soft(left / SOFT_OUT)))); if (S.t > end) fog.remove(); }
      if (S.t > end) { cv.style.opacity = ''; S.done = true; ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clearRect(0, 0, cv.width, cv.height); cv.style.display = 'none'; if (S.mat) S.mat.ctx.clearRect(0, 0, S.mat.w, S.mat.h); resolve(); return; }
      requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  });
}

function setup(I) {
  const B = I.board, bw = B.right - B.left;
  const S = { I, B, U: Math.max(.7, Math.min(1.6, bw / 420)), t: 0, last: 0, speed: (I.speed || 1) * (window.__fxSlow || 1), end: 2800, done: false,
    cards: [], tints: [], zaps: [], parts: [], rings: [], ev: [], hooks: [], shards: [], cracks: [], fire: [], bolts: [],
    shake: 0, flash: 0, flashC: '255,255,255', dark: 0, invert: 0, freeze: 0, chroma: 0, title: null };
  S.dir = I.me ? -1 : 1; // 相手の方向（画面の上が相手なら -1）
  if (I.mat && MAT[I.key]) { S.mat = { cv: I.mat, ctx: I.mat.getContext('2d'), fn: MAT[I.key] }; sizeMat(S); }
  S.self = mk(I.self);
  if (!S.self) {
    // 手札から直接発動した時など、フィールドに見当たらない時は手札の辺りから出す
    const h = I.hand || { x: B.cx, y: I.me ? B.bottom : B.top }, w = 60 * S.U;
    S.self = { img: cardImg(I.d || { name: I.name, kind: I.kind, subtype: I.subtype }), x: h.x, y: h.y, w, h: w * 86 / 59, rot: 0, base: 0, s: 1, sy: 1, a: 1, flip: 1, glow: 0, gc: '#fff' };
  }
  S.cards.push(S.self);
  const add = c => { const o = mk(c); if (o) S.cards.push(o); return o; };
  S.dest = (I.dest || []).map(q => { const o = add(q); if (o && q.ban) o.ban = q.ban; return o; }).filter(Boolean);
  S.dest.forEach(o => { const q = (I.dest || []).find(d => d.uid === o.uid); if (q && q.role) o.role = q.role; });
  const known = new Map(S.dest.map(c => [c.uid, c]));
  S.att = I.att ? (known.get(I.att.uid) || add(I.att)) : null;
  if (S.att && I.att.ban) S.att.ban = I.att.ban;
  S.target = I.target ? (known.get(I.target.uid) || null) : null;
  activate(S);
  (FX[I.key] || FX.generic)(S);
  return S;
}

/* ---------- 共通の動き ---------- */
function at(S, t, f) { S.ev.push([t, f]); }
function hook(S, f) { S.hooks.push(f); }
const ease = x => 1 - Math.pow(1 - x, 3);
function P(S, o) { o.max = o.life; o.drag = o.drag || .96; o.grav = o.grav || 0; o.sz = o.sz || 3; o.k = o.k || 'glow'; if (S.parts.length < 2200) S.parts.push(o); }
function burst(S, x, y, n, cols, sp, life, sz, k) {
  for (let i = 0; i < n; i++) { const a = Math.random() * TAU, s = sp * S.U * (.3 + Math.random()); P(S, { x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, life: life * (.6 + Math.random() * .7), sz: sz * S.U * (.5 + Math.random()), c: cols[i % cols.length], drag: .92, grav: .06, k }); }
}
function rainbow(S, x, y, n, sp, life, sz, k) {
  for (let i = 0; i < n; i++) { const a = Math.random() * TAU, s = sp * S.U * (.3 + Math.random()); P(S, { x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, life: life * (.6 + Math.random() * .7), sz: sz * S.U * (.5 + Math.random()), hue: Math.random() * 360, drag: .92, grav: .05, k }); }
}
/** 激しい命中：一瞬の静止・白黒反転・画面のひび・閃光・衝撃波 */
function impact(S, x, y, pow, col) {
  S.freeze = Math.max(S.freeze, 60 + 50 * pow); S.invert = 1; S.shake = Math.max(S.shake, (14 + 16 * pow) * S.U);
  S.flash = 1; S.flashC = pow > .8 ? '255,80,60' : '255,255,255'; S.chroma = Math.max(S.chroma, pow);
  S.rings.push({ x, y, r: 8, v: (12 + 10 * pow) * S.U, a: 1, c: '#ffffff', lw: 5 });
  S.rings.push({ x, y, r: 4, v: (8 + 6 * pow) * S.U, a: 1, c: col || '#ff8a3c', lw: 8 });
  const cr = { t: S.t, lines: [] };
  for (let i = 0; i < 7 + Math.round(pow * 6); i++) {
    const a = Math.random() * TAU, L = (60 + Math.random() * 120 * pow) * S.U, pts = [[x, y]]; let px = x, py = y;
    for (let j = 0; j < 4; j++) { const aa = a + (Math.random() - .5) * .6; px += Math.cos(aa) * L / 4; py += Math.sin(aa) * L / 4; pts.push([px, py]); }
    cr.lines.push(pts);
  }
  S.cracks.push(cr);
}
/** カードが爆発して破片と煙になる（rb：虹色） */
function explode(S, c, col, rb) {
  if (!c || c.a <= 0) return;
  c.a = 0;
  for (let i = 0; i < 16; i++) {
    const cx = (Math.random() - .5) * c.w, cy = (Math.random() - .5) * c.h, pts = [];
    for (let k = 0; k < 3; k++) { const a = Math.random() * TAU, d = (6 + Math.random() * 10) * c.w / 52; pts.push([cx + Math.cos(a) * d, cy + Math.sin(a) * d]); }
    S.shards.push({ c, x: c.x, y: c.y, pts, vx: cx * .3 + (Math.random() - .5) * 8, vy: cy * .25 - 4 - Math.random() * 5, rot: c.base || 0, vr: (Math.random() - .5) * .5, a: 1, col: col || '#ff8a3c', hue: rb ? Math.random() * 360 : null });
  }
  if (rb) { rainbow(S, c.x, c.y, 60, 10, 40, 3.5); rainbow(S, c.x, c.y, 22, 14, 22, 1.8, 'streak'); }
  else { burst(S, c.x, c.y, 50, ['#fff1c4', '#ffd27a', '#ff8a3c', '#ff4a1a'], 10, 40, 3.5); burst(S, c.x, c.y, 22, ['#ffffff', '#ffe9b0'], 14, 22, 1.8, 'streak'); }
  for (let s = 0; s < 10; s++) { const a = Math.random() * TAU; P(S, { x: c.x, y: c.y, vx: Math.cos(a) * 2, vy: Math.sin(a) * 2 - 1, life: 70, sz: (10 + Math.random() * 10) * S.U, k: 'smoke', drag: .97, grav: -.02 }); }
  S.fire.push({ x: c.x, y: c.y, t: S.t, rb });
}
function move(S, c, to, ms, o = {}) {
  const f = { x: c.x, y: c.y, rot: c.rot, s: c.s, a: c.a, sy: c.sy }, t0 = S.t;
  hook(S, t => {
    const p = Math.min(1, (t - t0) / ms), e = o.lin ? p : o.inq ? p * p * p : ease(p);
    c.x = f.x + (to.x - f.x) * e; c.y = f.y + (to.y - f.y) * e - (o.arc ? Math.sin(p * Math.PI) * o.arc : 0);
    c.rot = f.rot + ((o.rot || 0) - f.rot) * e;
    if (o.s != null) c.s = f.s + (o.s - f.s) * e;
    if (o.sy != null) c.sy = f.sy + (o.sy - f.sy) * e;
    if (o.a != null) c.a = f.a + (o.a - f.a) * e;
    return p < 1;
  });
}
/** 発動：カードが表になって光り、カード名の帯が入る */
function activate(S) {
  const c = S.self, col = S.I.kind === 'trap' ? TRAP : SPELL;
  c.flip = 0; const t0 = S.t;
  hook(S, t => { const p = Math.min(1, (t - t0) / 180); c.flip = Math.abs(Math.cos((1 - p) * 1.57)); return p < 1; });
  S.title = { text: S.I.name, col: S.I.key === 'mirror' ? '#bfe6ff' : col, t: S.t };
  S.shake = 6; S.rings.push({ x: c.x, y: c.y, r: 20, v: 7 * S.U, a: 1, c: col, lw: 4 });
  c.glow = 1; c.gc = col;
}
function newCard(S, img, x, y, o = {}) {
  const w = (o.w || 60) * S.U;
  const c = { img, x, y, w, h: w * 86 / 59, rot: 0, base: 0, s: 1, sy: 1, a: 1, flip: 1, glow: 0, gc: '#fff', ...o, w, h: w * 86 / 59 };
  S.cards.push(c); return c;
}
/** 破壊されるカードを順番に壊す（演出で壊していない残りは最後にまとめて） */
function finishRest(S, t, col, rb) { at(S, t, () => S.dest.forEach(c => { if (c.a > 0) { impact(S, c.x, c.y, .6, col); explode(S, c, col, rb); } })); }

/* ---------- カードごとの演出 ---------- */
/** 手札から発動したカードは、光った後で消す（盤面の下の端に小さく残らないように） */
function hideSelfSoon(S) { if (S.I.self) return; const self = S.self; hook(S, t => { self.a = Math.max(0, 1 - Math.max(0, t - 500) / 400); return t < 900; }); }
/** にじんだ丸（水・煙・光のもと） */
function puff(c, x, y, r, rgb, a) { if (r <= 0 || a <= 0) return; const g = c.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, `rgba(${rgb},${a})`); g.addColorStop(1, `rgba(${rgb},0)`); c.fillStyle = g; c.fillRect(x - r, y - r, r * 2, r * 2); }
const fadeIn = (t, from, ms) => soft((t - from) / ms);
/** 場のモンスターを裏側守備にする：写しが持ち上がって裏返り、横向きになって置かれる（本物はその間かくしておく） */
function flipDown(S, f, when) {
  const q = f.from, c = newCard(S, q.img, q.x, q.y, { w: q.w / S.U, rot: q.rot });
  at(S, when, () => {
    const t0 = S.t;
    hook(S, t => {
      const p = Math.min(1, (t - t0) / 700), turn = Math.cos(p * Math.PI);
      c.flip = Math.max(.05, Math.abs(turn)); c.img = turn < 0 ? backImg() : q.img;
      c.y = q.y - Math.sin(p * Math.PI) * 24 * S.U; c.rot = q.rot + (Math.PI / 2 - q.rot) * soft(p);
      if (p >= 1) { S.shake = 5 * S.U; return false; }
      return true;
    });
  });
}
const FX = {
  /* 先輩 12-04 の10枚（第3弾）：背景は startHold の層（選ぶ間も、最後まで止めない）。ここは手札の写しを消すだけ */
  witch(S) { hideSelfSoon(S); S.end = 2400; },
  struggle(S) { hideSelfSoon(S); S.end = 2400; },
  mirrordragon(S) { hideSelfSoon(S); at(S, 1500, () => { S.shake = 8 * S.U; S.flash = .3; S.flashC = '200,220,255'; }); S.end = 2600; },
  advritual(S) { hideSelfSoon(S); S.end = 2600; },

  /* ---------- 先輩 12-04 の10枚（第2弾）：闇の護封剣／異次元からの帰還／ネクロバレー ---------- */
  /* 闇の護封剣：闇が下り、黒い剣が相手の場へ勢いよく突き刺さって檻になり、モンスターが裏返る */
  darksword(S) {
    const B = S.B, U = S.U, w = B.right - B.left, h = B.bottom - B.top, F = S.I.flips || [];
    S.full = true; hideSelfSoon(S);
    const cy = F.length ? F.reduce((a, f) => a + f.from.y, 0) / F.length : (S.I.me ? B.top + h * .3 : B.bottom - h * .3);
    // 剣が刺さるのは、効果を受けるモンスターだけ（先輩 12-04）
    const swords = F.map((f, i) => ({ x: f.from.x, y: f.from.y + 14 * U, at: 900 + i * 220, tilt: (i % 2 ? 1 : -1) * .06 }));
    const skull = (c, x, y, s, al) => {
      c.save(); c.translate(x, y); c.scale(s, s); c.globalAlpha = al;
      puff(c, 0, -6, 92, '120,60,180', .5);
      const bone = c.createRadialGradient(-16, -34, 6, 0, -8, 72); bone.addColorStop(0, '#eae4d4'); bone.addColorStop(.55, '#a89e8c'); bone.addColorStop(1, '#3c3438');
      c.fillStyle = bone;
      c.beginPath(); c.moveTo(-34, 22); c.bezierCurveTo(-62, 8, -60, -58, 0, -60); c.bezierCurveTo(60, -58, 62, 8, 34, 22); c.bezierCurveTo(30, 28, 28, 30, 24, 32); c.lineTo(-24, 32); c.bezierCurveTo(-28, 30, -30, 28, -34, 22); c.fill();
      c.beginPath(); c.moveTo(-24, 34); c.quadraticCurveTo(-22, 58, -9, 62); c.lineTo(9, 62); c.quadraticCurveTo(22, 58, 24, 34); c.quadraticCurveTo(0, 42, -24, 34); c.fill();
      for (const d of [-1, 1]) {
        const eye = c.createRadialGradient(d * 19, -2, 1, d * 19, -4, 17); eye.addColorStop(0, '#000'); eye.addColorStop(.75, '#0c0610'); eye.addColorStop(1, '#4a3c46');
        c.fillStyle = eye; c.beginPath(); c.moveTo(d * 5, -8); c.bezierCurveTo(d * 12, -22, d * 36, -18, d * 34, -2); c.bezierCurveTo(d * 32, 14, d * 9, 12, d * 5, -8); c.fill();
        puff(c, d * 20, -3, 7, '190,90,255', .85);
        c.fillStyle = 'rgba(30,18,26,.55)'; c.beginPath(); c.ellipse(d * 33, 17, 7, 9, d * .5, 0, TAU); c.fill();
      }
      c.fillStyle = '#150b12'; c.beginPath(); c.moveTo(0, 6); c.quadraticCurveTo(-11, 24, -4, 24); c.lineTo(0, 20); c.lineTo(4, 24); c.quadraticCurveTo(11, 24, 0, 6); c.fill();
      c.strokeStyle = '#1c1218'; c.lineWidth = 1.5; c.beginPath(); c.moveTo(-22, 36); c.quadraticCurveTo(0, 41, 22, 36); c.stroke();
      for (let i = -4; i <= 4; i++) { c.beginPath(); c.moveTo(i * 5, 31); c.lineTo(i * 4.6, 46); c.stroke(); }
      c.strokeStyle = 'rgba(40,28,34,.6)'; c.lineWidth = .9; c.beginPath(); c.moveTo(8, -58); c.lineTo(3, -44); c.lineTo(12, -36); c.lineTo(8, -24); c.stroke();
      c.restore();
    };
    S.floor = [(c, t) => {
      const k = fadeIn(t, 0, 900);
      c.save(); c.beginPath(); c.rect(B.left, B.top, w, h); c.clip();
      c.globalAlpha = k * .55; c.fillStyle = '#07020f'; c.fillRect(B.left, B.top, w, h); c.globalAlpha = 1;
      // 奥に浮かぶドクロ（大きい1つと、まわりの小さい2つ）
      const rise = fadeIn(t, 300, 1500), bob = Math.sin(t / 800) * 6 * U, far = F.length && cy < B.cy ? 1 : -1;
      skull(c, B.cx, B.cy + far * h * .12 + bob, U * 1.7 * (.85 + .15 * rise), .72 * rise);
      skull(c, B.left + w * .17, B.cy - far * h * .2 - bob, U * .75, .4 * rise); skull(c, B.right - w * .17, B.cy - far * h * .26 + bob * .7, U * .9, .45 * rise);
      for (let i = 0; i < 14; i++) puff(c, B.left + w * (((i * .37) + t / (9000 + i * 300)) % 1), B.cy + Math.sin(i * 2 + t / 900) * h * .3, (44 + i % 4 * 14) * U, i % 2 ? '70,20,100' : '10,0,20', .3 * k);
      c.restore();
    }];
    S.over = [(c, t) => swords.forEach(q => {
      const p = (t - q.at) / 190; if (p < 0) return;
      const drop = Math.max(0, 1 - Math.min(1, p) ** 2) * h * .8, sh = 118 * U, wob = p > 1 ? Math.sin((t - q.at) / 26) * .07 * Math.max(0, 1 - (p - 1) / 2.4) : 0;
      c.save(); c.translate(q.x, q.y - drop); c.rotate(q.tilt + wob);
      puff(c, 0, -sh * .5, 46 * U, '120,50,170', .4);
      const g = c.createLinearGradient(-9 * U, 0, 9 * U, 0); g.addColorStop(0, '#0a0610'); g.addColorStop(.5, '#5a4478'); g.addColorStop(1, '#140a20');
      c.fillStyle = g; c.strokeStyle = '#b494e0'; c.lineWidth = 1.2; c.beginPath(); c.moveTo(0, 0); c.lineTo(-9 * U, -18 * U); c.lineTo(-7 * U, -sh * .74); c.lineTo(7 * U, -sh * .74); c.lineTo(9 * U, -18 * U); c.closePath(); c.fill(); c.stroke();
      c.fillStyle = '#2a1840'; c.fillRect(-24 * U, -sh * .74 - 8 * U, 48 * U, 9 * U); c.strokeRect(-24 * U, -sh * .74 - 8 * U, 48 * U, 9 * U); c.fillRect(-4.5 * U, -sh, 9 * U, sh * .26);
      c.fillStyle = '#9a6ad0'; c.beginPath(); c.arc(0, -sh, 7 * U, 0, TAU); c.fill();
      c.restore();
    })];
    swords.forEach(q => at(S, q.at + 190, () => { S.shake = 13 * U; burst(S, q.x, q.y, 16, ['#b494e0', '#3a2058', '#8a8090'], 5, 26, 2); S.rings.push({ x: q.x, y: q.y, r: 6, v: 4 * U, a: .8, c: '#b494e0', lw: 2 }); }));
    F.forEach((f, i) => flipDown(S, f, 1900 + i * 130));
    S.end = 3300 + F.length * 130;
  },

  /* 異次元からの帰還：裂け目は startHold の層。ここは手札の写しを消すだけ */
  dimreturn(S) {
    hideSelfSoon(S);
    at(S, 700, () => { S.shake = 9 * S.U; S.flash = .3; S.flashC = '220,200,255'; });
    S.end = 2400;
  },

  /* 王家の眠る谷：両側から岩壁がせり上がり、夕暮れの砂が流れ、墓地に王家の封印が下りる */
  necro(S) {
    const B = S.B, U = S.U, w = B.right - B.left, h = B.bottom - B.top;
    S.full = true; hideSelfSoon(S);
    const rnd = i => { const v = Math.sin(i * 57.3 + 4.7) * 43758.5453; return v - Math.floor(v); };
    const sunX = B.cx, sunY = B.top + h * .4;
    // 岩壁：段になった面を、日の当たる面と影の面に塗り分ける
    const wall = (c, side, depth, base, light, dark, al, rise, n0) => {
      const edge = side < 0 ? B.left : B.right, X = v => edge - side * w * v, drop = (1 - rise) * h * .9;
      const pts = [[0, .04], [.24, .1], [.34, .26], [.62, .33], [.7, .5], [.88, .6], [.96, .8], [1.16, 1.02]].map(([x, y], i) => [X(depth * x + (rnd(n0 + i) - .5) * .035), B.top + h * y + (rnd(n0 + i + 20) - .5) * 16 * U + drop]);
      c.save(); c.globalAlpha = al;
      const g = c.createLinearGradient(edge, 0, X(depth), 0); g.addColorStop(0, dark); g.addColorStop(1, base); c.fillStyle = g;
      c.beginPath(); c.moveTo(edge, pts[0][1] - 6 * U); pts.forEach(p => c.lineTo(...p)); c.lineTo(edge, B.bottom + drop); c.closePath(); c.fill();
      for (let i = 0; i + 1 < pts.length; i++) {
        const [x1, y1] = pts[i], [x2, y2] = pts[i + 1], len = h * (.12 + rnd(n0 + i + 40) * .16);
        // 太陽を向く面は明るく、割れ目は暗く
        c.fillStyle = i % 2 ? light : dark; c.beginPath(); c.moveTo(x1, y1); c.lineTo(x2, y2); c.lineTo(x2 + side * (8 + rnd(n0 + i) * 20) * U, y2 + len); c.lineTo(x1 + side * 10 * U, y1 + len * .6); c.closePath(); c.globalAlpha = al * .55; c.fill(); c.globalAlpha = al;
        c.strokeStyle = 'rgba(255,196,120,.75)'; c.lineWidth = 1.6 * U; c.beginPath(); c.moveTo(x1, y1); c.lineTo(x2, y2); c.stroke();
        c.strokeStyle = 'rgba(40,18,8,.6)'; c.lineWidth = 1.2 * U; c.beginPath(); c.moveTo((x1 + x2) / 2, (y1 + y2) / 2); c.lineTo((x1 + x2) / 2 + side * 7 * U, (y1 + y2) / 2 + len * .45); c.lineTo((x1 + x2) / 2 + side * 3 * U, (y1 + y2) / 2 + len * .8); c.stroke();
      }
      c.restore();
    };
    // 遺跡の跡：折れた柱と、積み石の門
    const column = (c, x, y, tall, wd, broken) => { const g = c.createLinearGradient(x - wd / 2, 0, x + wd / 2, 0); g.addColorStop(0, '#d8a868'); g.addColorStop(.45, '#a87440'); g.addColorStop(1, '#4a2c16'); c.fillStyle = g; c.beginPath(); c.moveTo(x - wd / 2, y); c.lineTo(x - wd / 2, y - tall); if (broken) { c.lineTo(x - wd * .1, y - tall - wd * .35); c.lineTo(x + wd * .15, y - tall + wd * .1); } c.lineTo(x + wd / 2, y - tall); c.lineTo(x + wd / 2, y); c.closePath(); c.fill(); c.strokeStyle = 'rgba(40,20,8,.55)'; c.lineWidth = 1; for (let yy = y - 11 * U; yy > y - tall + 4 * U; yy -= 11 * U) { c.beginPath(); c.moveTo(x - wd / 2, yy); c.lineTo(x + wd / 2, yy); c.stroke(); } if (!broken) { c.fillStyle = '#b8854c'; c.fillRect(x - wd * .72, y - tall - 5 * U, wd * 1.44, 6 * U); } };
    S.floor = [(c, t) => {
      const k = fadeIn(t, 0, 1200), rise = fadeIn(t, 200, 1700);
      c.save(); c.beginPath(); c.rect(B.left, B.top, w, h); c.clip();
      const sky = c.createLinearGradient(0, B.top, 0, B.bottom); sky.addColorStop(0, 'rgba(62,26,66,.66)'); sky.addColorStop(.4, 'rgba(236,112,48,.6)'); sky.addColorStop(.58, 'rgba(255,186,90,.5)'); sky.addColorStop(1, 'rgba(72,40,18,.6)');
      c.globalAlpha = k; c.fillStyle = sky; c.fillRect(B.left, B.top, w, h);
      // 谷の間で輝く夕日
      const R = Math.min(w, h) * .11;
      puff(c, sunX, sunY, R * 4.6, '255,160,70', .6 * k); puff(c, sunX, sunY, R * 2.2, '255,220,140', .85 * k);
      c.globalCompositeOperation = 'lighter';
      for (let i = 0; i < 9; i++) { const a = i / 9 * TAU + t / 9000, len = R * (3.4 + rnd(i) * 2); c.fillStyle = `rgba(255,200,120,${.07 * k * (1 + .4 * Math.sin(t / 800 + i))})`; c.beginPath(); c.moveTo(sunX, sunY); c.lineTo(sunX + Math.cos(a - .09) * len, sunY + Math.sin(a - .09) * len); c.lineTo(sunX + Math.cos(a + .09) * len, sunY + Math.sin(a + .09) * len); c.fill(); }
      c.globalCompositeOperation = 'source-over';
      const sun = c.createRadialGradient(sunX, sunY, 0, sunX, sunY, R); sun.addColorStop(0, '#fffbe8'); sun.addColorStop(.7, '#ffd878'); sun.addColorStop(1, '#ff9a40'); c.globalAlpha = k; c.fillStyle = sun; c.beginPath(); c.arc(sunX, sunY, R, 0, TAU); c.fill();
      // 谷の底の道
      const floor = c.createLinearGradient(0, B.top + h * .55, 0, B.bottom); floor.addColorStop(0, 'rgba(196,128,64,.75)'); floor.addColorStop(1, 'rgba(84,48,22,.85)'); c.fillStyle = floor; c.beginPath(); c.moveTo(sunX - w * .08, B.top + h * .57); c.lineTo(sunX + w * .08, B.top + h * .57); c.lineTo(B.right, B.bottom); c.lineTo(B.left, B.bottom); c.closePath(); c.fill();
      for (const side of [-1, 1]) wall(c, side, .47, '#c07a44', '#e8a464', '#6a3a20', k * .62, rise, side < 0 ? 3 : 61);
      column(c, B.left + w * .36, B.top + h * (.63 + (1 - rise)), h * .09, 11 * U, true); column(c, B.left + w * .63, B.top + h * (.62 + (1 - rise)), h * .08, 9 * U, false); column(c, B.left + w * .68, B.top + h * (.62 + (1 - rise)), h * .055, 9 * U, true);
      for (const side of [-1, 1]) wall(c, side, .29, '#8a5028', '#c47c44', '#361a0c', k * .9, rise, side < 0 ? 107 : 151);
      // 手前の石の門と倒れた石
      c.globalAlpha = k * rise; column(c, B.left + w * .17, B.top + h * .86, h * .2, 17 * U, false); column(c, B.left + w * .29, B.top + h * .86, h * .13, 17 * U, true); column(c, B.left + w * .83, B.top + h * .9, h * .16, 18 * U, true);
      c.fillStyle = '#9a6a3a'; for (const [x, y, a, l] of [[.72, .9, -.15, .09], [.23, .93, .2, .07], [.62, .83, .45, .04]]) { c.save(); c.translate(B.left + w * x, B.top + h * y); c.rotate(a); c.fillRect(-w * l / 2, -6 * U, w * l, 12 * U); c.restore(); }
      c.restore();
    }];
    // 砂ぼこりを含んだ風が、ばらばらに吹き抜ける
    const gusts = Array.from({ length: 11 }, (_, i) => ({ at: 300 + rnd(i + 200) * 3200, y: B.top + h * (.2 + rnd(i + 220) * .72), dir: rnd(i + 240) > .5 ? 1 : -1, dur: 750 + rnd(i + 260) * 800, sz: .6 + rnd(i + 280) }));
    S.over = [(c, t) => {
      c.save(); c.beginPath(); c.rect(B.left, B.top, w, h); c.clip();
      gusts.forEach((g, n) => {
        const p = (t - g.at) / g.dur; if (p <= 0 || p >= 1.25) return;
        const head = g.dir > 0 ? B.left + p * w * 1.25 : B.right - p * w * 1.25, al = Math.sin(Math.min(1, p / 1.25) * Math.PI);
        for (let i = 0; i < 14; i++) { const x = head - g.dir * i * 15 * U * g.sz, y = g.y + Math.sin(i * .7 + t / 200 + n) * 9 * U + (rnd(i + n * 20) - .5) * 24 * U; puff(c, x, y, (14 + rnd(i + n) * 20) * U * g.sz, '226,184,126', .3 * al * (1 - i / 16)); c.fillStyle = `rgba(250,224,176,${.8 * al * (1 - i / 15)})`; c.fillRect(x + (rnd(i * 3 + n) - .5) * 30 * U, y + (rnd(i * 5 + n) - .5) * 26 * U, 2 * U, 1.4 * U); }
        c.strokeStyle = `rgba(255,226,180,${.4 * al})`; c.lineWidth = 1.2 * U; c.beginPath(); c.moveTo(head, g.y); c.quadraticCurveTo(head - g.dir * 40 * U, g.y - 10 * U, head - g.dir * 110 * U * g.sz, g.y + 4 * U); c.stroke();
      });
      c.restore();
    }];
    at(S, 400, () => { S.shake = 11 * U; }); at(S, 1200, () => { S.shake = 8 * U; });
    S.end = 4300;
  },

  /* ---------- 先輩 12-04 の10枚（第1弾）：月の書／魔法の筒／砂塵のバリア ---------- */
  /* 月の書：夜になり、三日月の光が差す。古い本が開いてページがめくれ、月の光を浴びたモンスターが裏返って眠る */
  moon(S) {
    const B = S.B, U = S.U, w = B.right - B.left, h = B.bottom - B.top, F = (S.I.flips || [])[0];
    S.full = true; hideSelfSoon(S);
    const R = Math.min(w, h) * .2, mx = B.cx, my = B.cy, BLINK = 2100;
    const rnd = i => { const v = Math.sin(i * 91.7 + 13.1) * 43758.5453; return v - Math.floor(v); };
    const blink = t => { const u = (t - BLINK) / 520; return u > 0 && u < 1 ? Math.sin(u * Math.PI) : 0; };
    S.floor = [(c, t) => {
      const k = fadeIn(t, 0, 1200), tide = Math.sin(t / 1100) * 14 * U;
      c.save(); c.beginPath(); c.rect(B.left, B.top, w, h); c.clip();
      c.globalAlpha = k * .55; c.fillStyle = '#04102a'; c.fillRect(B.left, B.top, w, h); c.globalAlpha = 1;
      // 満ち引きする波：奥から手前へ、重なる帯がゆっくり揺れる
      for (let n = 0; n < 7; n++) {
        const y = B.top + h * (.1 + n * .135) + tide * (.4 + n * .1), amp = (5 + n * 1.3) * U, ph = t / (900 + n * 90) * (n % 2 ? 1 : -1) + n * 1.7;
        const g = c.createLinearGradient(0, y - amp, 0, y + h * .16); g.addColorStop(0, `rgba(110,170,230,${.2 * k})`); g.addColorStop(.3, `rgba(40,90,170,${.16 * k})`); g.addColorStop(1, 'rgba(20,40,100,0)');
        c.fillStyle = g; c.beginPath(); c.moveTo(B.left, y + h * .2);
        for (let x = 0; x <= w + 8; x += 8) c.lineTo(B.left + x, y + Math.sin(x / (46 * U) + ph) * amp + Math.sin(x / (19 * U) - ph * 1.4) * amp * .35);
        c.lineTo(B.right + 8, y + h * .2); c.closePath(); c.fill();
        c.strokeStyle = `rgba(200,230,255,${.22 * k})`; c.lineWidth = 1.1 * U; c.beginPath();
        for (let x = 0; x <= w + 8; x += 8) { const yy = y + Math.sin(x / (46 * U) + ph) * amp + Math.sin(x / (19 * U) - ph * 1.4) * amp * .35; x ? c.lineTo(B.left + x, yy) : c.moveTo(B.left + x, yy); }
        c.stroke();
      }
      // 点滅の時に広がる波紋
      for (let i = 0; i < 4; i++) { const p = (t - BLINK - 200 - i * 230) / 1400; if (p <= 0 || p >= 1) continue; c.strokeStyle = `rgba(215,235,255,${.8 * (1 - p)})`; c.lineWidth = (4 - 3 * p) * U; c.beginPath(); c.ellipse(mx, my, R + p * w * .62, (R + p * w * .62) * .8, 0, 0, TAU); c.stroke(); }
      c.restore();
    }];
    S.over = [(c, t) => {
      const k = fadeIn(t, 500, 900) * (1 - fadeIn(t, 3300, 800)); if (!k) return;
      const b = blink(t);
      c.save(); c.globalAlpha = k;
      puff(c, mx, my, R * (2.1 + b * 1.4), '190,215,255', .35 + .55 * b);
      // 満月：やわらかい濃淡、海の模様、大小のくぼみ
      c.beginPath(); c.arc(mx, my, R, 0, TAU); c.clip();
      const g = c.createRadialGradient(mx - R * .35, my - R * .35, R * .1, mx, my, R * 1.15); g.addColorStop(0, '#fffdf0'); g.addColorStop(.6, '#e4e2d0'); g.addColorStop(1, '#a9aab0'); c.fillStyle = g; c.fillRect(mx - R, my - R, R * 2, R * 2);
      [[-.3, -.25, .42], [.22, -.4, .26], [.34, .06, .3], [-.12, .12, .24], [-.46, .26, .2], [.08, .42, .17]].forEach(([x, y, r]) => puff(c, mx + x * R, my + y * R, r * R * 1.25, '110,118,140', .55));
      for (let i = 0; i < 44; i++) {
        const a = rnd(i) * TAU, d = Math.sqrt(rnd(i + 50)) * R * .94, r = (.016 + Math.pow(rnd(i + 99), 3) * .11) * R, px = mx + Math.cos(a) * d, py = my + Math.sin(a) * d;
        c.fillStyle = 'rgba(120,122,134,.3)'; c.beginPath(); c.arc(px, py, r, 0, TAU); c.fill();
        c.strokeStyle = 'rgba(255,255,245,.75)'; c.lineWidth = Math.max(.6, r * .18); c.beginPath(); c.arc(px, py, r, Math.PI * .15, Math.PI * 1.05); c.stroke();
        c.strokeStyle = 'rgba(80,82,100,.45)'; c.beginPath(); c.arc(px, py, r, Math.PI * 1.15, Math.PI * 1.95); c.stroke();
      }
      c.strokeStyle = 'rgba(255,255,250,.35)'; c.lineWidth = 1;
      for (let i = 0; i < 9; i++) { const a = i / 9 * TAU + .3; c.beginPath(); c.moveTo(mx + R * .18, my + R * .55); c.lineTo(mx + R * .18 + Math.cos(a) * R * .5, my + R * .55 + Math.sin(a) * R * .5); c.stroke(); }
      if (b) { c.globalAlpha = k * b * .8; c.fillStyle = '#ffffff'; c.fillRect(mx - R, my - R, R * 2, R * 2); }
      c.restore();
    }];
    at(S, BLINK + 150, () => { S.flash = .25; S.flashC = '215,230,255'; });
    if (F) flipDown(S, F, BLINK + 420);
    S.end = 4000;
  },

  /* 魔法の筒：2本の筒が現れ、攻撃の光が手前の筒に吸いこまれ、もう1本から相手へ撃ち返される */
  cylinder(S) {
    const B = S.B, U = S.U, w = B.right - B.left, h = B.bottom - B.top, A = S.I.target && S.I.target.rect;
    const mine = S.I.me ? 1 : -1, ax = A ? A.left + A.width / 2 : B.cx, ay = A ? A.top + A.height / 2 : B.cy - mine * h * .2;
    const y = mine > 0 ? B.bottom - 20 * U : B.top + 20 * U, p1 = { x: B.cx - w * .27, y }, p2 = { x: B.cx + w * .27, y }, hit = { x: B.cx, y: mine > 0 ? B.top + 36 * U : B.bottom - 36 * U };
    S.full = true;
    const SUCK = 1100, SHOT = 2200, th = 118 * U, tw = 68 * U;
    S.floor = [(c, t) => {
      const k = fadeIn(t, 0, 900);
      c.save(); c.beginPath(); c.rect(B.left, B.top, w, h); c.clip();
      c.globalAlpha = k * .46; c.fillStyle = '#1a0820'; c.fillRect(B.left, B.top, w, h); c.globalAlpha = 1;
      puff(c, p1.x, p1.y, 150 * U, '150,60,150', .32 * k); puff(c, p2.x, p2.y, 150 * U, '190,120,60', .3 * k);
      c.restore();
    }];
    // 手品の筒：赤い胴に金の帯と「？」。胴の模様が横へ流れて、いつも回っている
    const tube = (c, p, aim, k, glow, t, dir) => {
      c.save(); c.translate(p.x, p.y); c.rotate((Math.atan2(aim.y - p.y, aim.x - p.x) + Math.PI / 2) * .8); c.globalAlpha = k;
      const g = c.createLinearGradient(-tw / 2, 0, tw / 2, 0); g.addColorStop(0, '#3a0612'); g.addColorStop(.38, '#d02a44'); g.addColorStop(.52, '#f0566a'); g.addColorStop(1, '#4a0a18');
      c.shadowColor = 'rgba(0,0,0,.65)'; c.shadowBlur = 12; c.fillStyle = g; c.fillRect(-tw / 2, -th / 2, tw, th); c.shadowBlur = 0;
      c.save(); c.beginPath(); c.rect(-tw / 2, -th / 2, tw, th); c.clip(); c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = `bold ${Math.round(34 * U)}px Georgia, serif`;
      for (let i = 0; i < 5; i++) { const a = t / 380 * dir + i / 5 * TAU, front = Math.cos(a); if (front <= .05) continue; c.save(); c.translate(Math.sin(a) * tw / 2, (i % 2 ? 14 : -10) * U); c.scale(front, 1); c.lineWidth = 3 * U; c.strokeStyle = '#4a0a18'; c.strokeText('？', 0, 0); c.fillStyle = '#ffe07a'; c.fillText('？', 0, 0); c.restore(); }
      for (let i = 0; i < 12; i++) { const a = t / 380 * dir + i / 12 * TAU; if (Math.cos(a) <= 0) continue; c.fillStyle = '#fff2c0'; for (const yy of [-th * .36, th * .36]) { c.beginPath(); c.arc(Math.sin(a) * tw / 2, yy, 2.6 * U * Math.cos(a) + .5, 0, TAU); c.fill(); } }
      c.restore();
      c.fillStyle = '#d8ac44'; for (const yy of [-th / 2, th / 2 - 11 * U]) c.fillRect(-tw / 2 - 4 * U, yy, tw + 8 * U, 11 * U);
      c.fillStyle = '#0a0206'; c.beginPath(); c.ellipse(0, -th / 2, tw / 2, 13 * U, 0, 0, TAU); c.fill(); c.strokeStyle = '#f0cc6a'; c.lineWidth = 3.5 * U; c.stroke();
      if (glow > 0) { c.globalCompositeOperation = 'lighter'; puff(c, 0, -th / 2, 72 * U, '255,215,150', glow); }
      c.restore();
    };
    const bits = Array.from({ length: 90 }, (_, i) => ({ a: -Math.PI / 2 * mine + (Math.random() - .5) * 2.4, v: (150 + Math.random() * 330) * U, col: ['#ff5a7a', '#ffd24a', '#5ad0ff', '#7ae07a', '#c08bff', '#ffffff'][i % 6], spin: (Math.random() - .5) * 16, s: (4 + Math.random() * 6) * U, ribbon: i % 7 === 0 }));
    S.over = [(c, t) => {
      const k = fadeIn(t, 200, 600), drop = (1 - fadeIn(t, 200, 700)) * 60 * U * mine;
      const a1 = Math.max(0, 1 - Math.abs(t - SUCK - 450) / 600), a2 = Math.max(0, 1 - Math.abs(t - SHOT - 120) / 450);
      const kick = t > SHOT && t < SHOT + 260 ? Math.sin((t - SHOT) / 260 * Math.PI) * 18 * U * mine : 0;
      tube(c, { x: p1.x, y: p1.y + drop }, { x: ax, y: ay }, k, a1, t, 1); tube(c, { x: p2.x, y: p2.y + drop + kick }, hit, k, a2, t, -1);
      const mouth = p => ({ x: p.x, y: p.y - mine * th * .45 });
      c.save(); c.globalCompositeOperation = 'lighter';
      const s = (t - SUCK) / 750, m1 = mouth(p1);
      if (s > 0 && s < 1) for (let i = 0; i < 14; i++) { const v = Math.min(1, Math.max(0, s * 1.5 - i * .035)); if (v <= 0 || v >= 1) continue; const e = v * v; puff(c, ax + (m1.x - ax) * e + Math.sin(v * 7 + i) * 16 * U * (1 - v), ay + (m1.y - ay) * e, (32 - i) * U, i % 3 ? '255,170,90' : '255,245,220', .75 * (1 - i / 18)); }
      c.restore();
      // 大きな矢印が相手へ飛ぶ
      const q = (t - SHOT) / 480, m2 = mouth(p2);
      if (q > 0 && q < 1.35) {
        const v = Math.min(1, q * q * .6 + q * .4), x = m2.x + (hit.x - m2.x) * v, yy = m2.y + (hit.y - m2.y) * v, ang = Math.atan2(hit.y - m2.y, hit.x - m2.x), L = 118 * U;
        c.save(); c.translate(x, yy); c.rotate(ang); c.globalAlpha = q > 1 ? 1 - (q - 1) / .35 : 1;
        c.shadowColor = '#ffc860'; c.shadowBlur = 20; const g = c.createLinearGradient(-L, 0, 20 * U, 0); g.addColorStop(0, 'rgba(255,140,80,0)'); g.addColorStop(.45, '#ff8a50'); g.addColorStop(1, '#fff0c0');
        c.fillStyle = g; c.beginPath(); c.moveTo(34 * U, 0); c.lineTo(-14 * U, -40 * U); c.lineTo(-14 * U, -17 * U); c.lineTo(-L, -12 * U); c.lineTo(-L, 12 * U); c.lineTo(-14 * U, 17 * U); c.lineTo(-14 * U, 40 * U); c.closePath(); c.fill();
        c.strokeStyle = 'rgba(255,255,240,.9)'; c.lineWidth = 2 * U; c.stroke(); c.restore();
      }
      // クラッカーのような紙吹雪とリボン
      const u = (t - SHOT) / 1000;
      if (u > 0) bits.forEach(b => {
        const drag = (1 - Math.exp(-u * 3)) / 3, x = m2.x + Math.cos(b.a) * b.v * drag, yy = m2.y + Math.sin(b.a) * b.v * drag + 90 * U * u * u, al = Math.max(0, 1 - u / 1.9); if (!al) return;
        c.save(); c.globalAlpha = al; c.translate(x, yy); c.rotate(b.spin * u);
        if (b.ribbon) { c.strokeStyle = b.col; c.lineWidth = 3 * U; c.lineCap = 'round'; c.beginPath(); for (let n = 0; n <= 10; n++) { const px = (n - 5) * 5 * U, py = Math.sin(n * 1.3 + u * 12) * 6 * U; n ? c.lineTo(px, py) : c.moveTo(px, py); } c.stroke(); }
        else { c.scale(1, Math.max(.15, Math.abs(Math.cos(b.spin * u * 1.7)))); c.fillStyle = b.col; c.fillRect(-b.s / 2, -b.s / 3, b.s, b.s * .66); }
        c.restore();
      });
    }];
    if (A) at(S, SUCK, () => S.tints.push({ r: A, c: '#ffb060', t: S.t }));
    at(S, SHOT, () => { S.shake = 15 * U; S.flash = .35; S.flashC = '255,220,170'; });
    at(S, SHOT + 440, () => { S.shake = 16 * U; burst(S, hit.x, hit.y, 40, ['#ffd9a0', '#c8505a', '#fff4e0'], 6, 40, 3); S.rings.push({ x: hit.x, y: hit.y, r: 10, v: 8 * U, a: 1, c: '#ffd9a0', lw: 4 }); });
    S.end = 4100;
  },

  /* 砂塵のバリア：自分の側から砂嵐がにじむように押し寄せ、相手の攻撃表示モンスターが飲まれて裏返る */
  dust(S) {
    const B = S.B, U = S.U, w = B.right - B.left, h = B.bottom - B.top, F = S.I.flips || [];
    const mine = S.I.me ? 1 : -1;
    S.full = true;
    const seeds = Array.from({ length: 70 }, () => [Math.random(), Math.random(), Math.random()]);
    const front = t => B.cy + mine * h * .52 - mine * soft((t - 400) / 1700) * h * .95;
    S.floor = [(c, t) => {
      const k = fadeIn(t, 0, 900);
      c.save(); c.beginPath(); c.rect(B.left, B.top, w, h); c.clip();
      c.globalAlpha = k * .36; c.fillStyle = '#2c1c0c'; c.fillRect(B.left, B.top, w, h); c.globalAlpha = 1;
      c.restore();
    }];
    S.over = [(c, t) => {
      const k = fadeIn(t, 300, 600), f = front(t);
      c.save(); c.beginPath(); c.rect(B.left, B.top, w, h); c.clip();
      seeds.forEach(([a, b, s], i) => {
        const x = B.left + ((a * w + t * (.05 + s * .12) * (i % 2 ? 1 : -1)) % w + w) % w, y = f + mine * (b * h * .45 - 20 * U) + Math.sin(t / 380 + i) * 9 * U, r = (28 + s * 46) * U;
        puff(c, x, y, r, i % 4 === 0 ? '120,84,48' : i % 3 ? '196,160,106' : '226,200,150', k * (.34 - b * .18));
      });
      c.strokeStyle = 'rgba(240,220,175,.35)'; c.lineWidth = 1.4 * U; c.lineCap = 'round';
      seeds.slice(0, 36).forEach(([a, b, s], i) => { const x = B.left + (a * w + t * (.3 + s * .3)) % w, y = f + mine * (b * h * .35 - 30 * U), len = (14 + s * 26) * U; c.globalAlpha = k * .7; c.beginPath(); c.moveTo(x, y); c.quadraticCurveTo(x + len / 2, y - 5 * U * Math.sin(t / 200 + i), x + len, y); c.stroke(); });
      c.restore();
    }];
    at(S, 700, () => { S.shake = 9 * U; });
    F.forEach((fl, i) => flipDown(S, fl, 1500 + i * 130));
    S.end = 3300 + F.length * 130;
  },

  /* ---------- 先輩 12-04：混沌帝龍／融合／エネミーコントローラー／死皇帝の陵墓 ---------- */
  /* 混沌帝龍：闇と光の渦が龍の上にふくらみ、衝撃が広がると、お互いの手札と場のカードが吹き飛んで墓地へ落ちる */
  emperor(S) {
    const B = S.B, U = S.U, T = S.I.thrown || [], me = S.self, ox = B.cx, oy = B.cy; // 太極図は場の真ん中に、大きくゆっくり
    S.full = true;
    const BOOM = 3000, SPD = .85 * U, far = Math.max(B.right - B.left, B.bottom - B.top) * 1.3;
    const END = BOOM + far / SPD + 2200;
    const power = t => Math.min(1, t / 900);
    S.floor = [(c, t) => {
      const k = power(t); if (!k) return;
      c.save();
      c.globalAlpha = k * .55; c.fillStyle = '#0a0612'; c.fillRect(B.left, B.top, B.right - B.left, B.bottom - B.top);
      c.restore();
      const w = (t - BOOM) * SPD;
      if (w > 0 && w < far) { c.save(); for (const [d, col, lw] of [[0, 'rgba(235,225,200,.85)', 5], [22, 'rgba(90,40,120,.75)', 20], [52, 'rgba(10,4,18,.6)', 30]]) { if (w - d * U <= 0) continue; c.strokeStyle = col; c.lineWidth = lw * U; c.beginPath(); c.arc(ox, oy, w - d * U, 0, TAU); c.stroke(); } c.restore(); }
    }];
    S.over = [(c, t) => {
      const k = power(t); if (!k) return;
      c.save();
      // 闇と光が半分ずつの太極図：ゆっくり現れて、回りながら力をためる
      const g = soft(t / (BOOM - 500)), full = Math.min(B.right - B.left, B.bottom - B.top) * .32;
      const R = full * (.35 + .65 * g) * (t < BOOM ? 1 : 1 + (t - BOOM) / 900), al = k * g * (t < BOOM ? 1 : Math.max(0, 1 - (t - BOOM) / 600));
      if (al > 0) {
        c.globalAlpha = al; c.translate(ox, oy); c.rotate(t / 1500 + (t / 2600) ** 3);
        const halo = c.createRadialGradient(0, 0, R * .8, 0, 0, R * 1.7); halo.addColorStop(0, 'rgba(230,214,170,.6)'); halo.addColorStop(.45, 'rgba(90,40,120,.55)'); halo.addColorStop(1, 'rgba(30,0,45,0)'); c.fillStyle = halo; c.beginPath(); c.arc(0, 0, R * 1.7, 0, TAU); c.fill();
        c.fillStyle = '#08040e'; c.beginPath(); c.arc(0, 0, R, 0, TAU); c.fill();
        c.fillStyle = '#ece4ca'; c.beginPath(); c.arc(0, 0, R, -Math.PI, 0); c.arc(R / 2, 0, R / 2, 0, Math.PI); c.arc(-R / 2, 0, R / 2, 0, Math.PI, true); c.fill();
        c.beginPath(); c.arc(R / 2, 0, R * .13, 0, TAU); c.fill(); c.fillStyle = '#08040e'; c.beginPath(); c.arc(-R / 2, 0, R * .13, 0, TAU); c.fill();
        c.strokeStyle = '#cdb878'; c.lineWidth = 3 * U; c.beginPath(); c.arc(0, 0, R, 0, TAU); c.stroke();
      }
      // 放たれる瞬間：中心から白と闇の光がほとばしり、地割れのような稲妻が走る
      const b = (t - BOOM) / 700;
      if (b > 0 && b < 1.6) {
        c.restore(); c.save(); c.globalCompositeOperation = 'lighter'; c.translate(ox, oy);
        const fa = Math.max(0, 1 - b / 1.6), reach = Math.min(1, b * 2.2) * Math.max(B.right - B.left, B.bottom - B.top) * .75;
        puff(c, 0, 0, 80 * U + reach * .5, '255,240,210', .8 * fa); puff(c, 0, 0, 60 * U + reach * .8, '140,70,190', .6 * fa);
        for (let i = 0; i < 12; i++) { const a = i / 12 * TAU + .2; for (const [col, lw] of [['rgba(150,80,210,', 9], ['rgba(255,244,215,', 3]]) { c.strokeStyle = col + fa + ')'; c.lineWidth = lw * U; c.beginPath(); c.moveTo(0, 0); for (let n = 1; n <= 8; n++) { const r = reach * n / 8, j = Math.sin(i * 9 + n * 5 + Math.floor(t / 70)) * .13; c.lineTo(Math.cos(a + j) * r, Math.sin(a + j) * r); } c.stroke(); } }
      }
      c.restore();
    }];
    for (let i = 0; i < 70; i++) at(S, 200 + Math.random() * (BOOM - 400), () => { const a = Math.random() * TAU, r = (90 + Math.random() * 130) * U; P(S, { x: ox + Math.cos(a) * r, y: oy + Math.sin(a) * r, vx: -Math.cos(a) * r / 38, vy: -Math.sin(a) * r / 38, life: 36, sz: 2.4 * U, c: i % 2 ? '#d8cca8' : '#6a3a8a', drag: 1 }); });
    at(S, BOOM - 120, () => { S.freeze = 110; });
    at(S, BOOM, () => { S.flash = .95; S.flashC = '245,235,215'; S.shake = 34 * U; S.chroma = 1; for (let i = 0; i < 3; i++) S.rings.push({ x: ox, y: oy, r: 14 + i * 22, v: (17 - i * 3) * U, a: 1, c: i % 2 ? '#9a60c8' : '#fff2d0', lw: 8 - i * 2 }); burst(S, ox, oy, 90, ['#fff2d0', '#9a60c8', '#1a0a24'], 11, 60, 4); });
    at(S, BOOM + 260, () => { S.shake = 22 * U; S.flash = .5; });
    const cs = T.map(q => newCard(S, q.faceUp ? cardImg(q.d) : backImg(), q.x, q.y, { w: q.w / U, rot: q.rot || 0 }));
    const blow = (c, face, gy, dist) => at(S, BOOM + dist / SPD, () => {
      const t0 = S.t, x0 = c.x, y0 = c.y, r0 = c.rot, a = Math.atan2(y0 - oy, x0 - ox) + (Math.random() - .5) * .5, push = (80 + Math.random() * 80) * U, spin = (Math.random() - .5) * 7, to = gy || { x: B.right, y: B.cy };
      const mx = x0 + Math.cos(a) * push, my = y0 + Math.sin(a) * push - 30 * U;
      burst(S, x0, y0, 8, ['#e8dfc4', '#6a3a8a'], 3, 26, 2);
      hook(S, t => {
        // 衝撃で吹き飛び、回りながら墓地へ落ちていく
        const p = Math.min(1, (t - t0) / 420), f = Math.max(0, Math.min(1, (t - t0 - 420) / 850));
        c.x = x0 + (mx - x0) * ease(p) + (to.x - mx) * f * f; c.y = y0 + (my - y0) * ease(p) + (to.y - my) * f * f;
        c.rot = r0 + spin * (p * .5 + f); c.flip = Math.max(.08, Math.abs(Math.cos(f * 6 + p * 2))); c.img = Math.cos(f * 6 + p * 2) < 0 ? backImg() : face;
        c.s = 1 + .15 * Math.sin(p * Math.PI) - .45 * f; c.burn = Math.min(.8, p * .5 + f * .5); c.a = 1 - Math.max(0, f - .7) / .3;
        return t - t0 < 1270;
      });
    });
    cs.forEach((c, i) => blow(c, c.img, T[i].gy, Math.hypot(c.x - ox, c.y - oy)));
    // 龍自身も最後に墓地へ
    if (S.I.selfGy) blow(me, me.img, S.I.selfGy, 260 * U);
    S.end = END;
  },

  /* 融合：渦は startHold の層（HOLD.fusion）で描く */
  fusion(S) { hideSelfSoon(S); S.end = 2600; },

  /* エネミーコントローラー：コントローラーが落ちてきて、コードが相手モンスターに巻きつく。コマンドを打つと、向きが変わる／引き寄せて奪う */
  controller(S) {
    const B = S.B, U = S.U, w = B.right - B.left, h = B.bottom - B.top, K = S.I.ctrl; if (!K) { S.end = 1600; return; }
    const q = K.from, steal = K.stolen, mine = S.I.me ? 1 : -1;
    S.full = true; hideSelfSoon(S);
    const card = newCard(S, q.img, q.x, q.y, { w: q.w / U, rot: q.rot });
    // 画面の幅いっぱいの大きさで、自分の手元に出る
    const sc = w / 340, px = B.cx, py = mine > 0 ? B.bottom - 62 * sc : B.top + 62 * sc;
    const HIT = 750, CORD0 = 1100, CORD1 = 2500, ZAP = CORD1, ACT = ZAP + 1300, END = ACT + 1700;
    const rnd = i => { const v = Math.sin(i * 77.7 + 1.3) * 43758.5453; return v - Math.floor(v); };
    const padY = t => { const p = Math.min(1, Math.max(0, (t - 150) / (HIT - 150))), from = py + mine * 190 * sc; if (p < 1) return from + (py - from) * p * p; return py - mine * Math.abs(Math.sin((t - HIT) / 110)) * 14 * sc * Math.max(0, 1 - (t - HIT) / 450); };
    const shiver = t => t > ZAP && t < ACT ? { x: Math.sin(t / 13) * 2.4 * U, y: Math.cos(t / 11) * 1.8 * U } : { x: 0, y: 0 };
    at(S, HIT, () => { S.shake = 12 * U; });
    // 赤黒い闇に、赤い稲妻のような亀裂が放射状に走る
    S.floor = [(c, t) => {
      const k = fadeIn(t, 0, 800);
      c.save(); c.beginPath(); c.rect(B.left, B.top, w, h); c.clip();
      const bg = c.createRadialGradient(B.cx, B.cy, 0, B.cx, B.cy, Math.max(w, h) * .7); bg.addColorStop(0, 'rgba(150,8,16,.72)'); bg.addColorStop(.5, 'rgba(62,0,18,.74)'); bg.addColorStop(1, 'rgba(8,0,6,.85)');
      c.globalAlpha = k; c.fillStyle = bg; c.fillRect(B.left, B.top, w, h);
      for (let i = 0; i < 12; i++) puff(c, B.cx + Math.cos(i * 2.4 + t / 2600) * w * (.2 + rnd(i) * .3), B.cy + Math.sin(i * 1.7 + t / 3100) * h * (.2 + rnd(i + 9) * .3), (40 + rnd(i + 3) * 60) * U, i % 3 ? '190,20,50' : '90,10,110', .3 * k);
      c.globalCompositeOperation = 'lighter'; c.lineCap = 'round'; c.lineJoin = 'round';
      const step = Math.floor(t / 110);
      for (let i = 0; i < 18; i++) {
        const a = i / 18 * TAU + rnd(i) * .3, flick = .45 + .55 * rnd(i * 31 + step), len = Math.max(w, h) * (.45 + rnd(i + 40) * .3) * fadeIn(t, 100, 700);
        const pts = [[B.cx, B.cy]]; for (let n = 1; n <= 8; n++) { const r = len * n / 8, j = (rnd(i * 13 + n) - .5) * .3 + (rnd(i * 7 + n + step) - .5) * .06; pts.push([B.cx + Math.cos(a + j) * r, B.cy + Math.sin(a + j) * r]); }
        for (const [col, lw] of [[`rgba(255,30,40,${.28 * flick * k})`, 9], [`rgba(255,90,70,${.8 * flick * k})`, 2.4]]) { c.strokeStyle = col; c.lineWidth = lw * U; c.beginPath(); pts.forEach((p, n) => (n ? c.lineTo(...p) : c.moveTo(...p))); c.stroke(); }
        c.lineWidth = 1.2 * U; c.beginPath(); c.moveTo(...pts[4]); c.lineTo(pts[4][0] + Math.cos(a + .8) * 24 * U, pts[4][1] + Math.sin(a + .8) * 24 * U); c.lineTo(pts[4][0] + Math.cos(a + .5) * 46 * U, pts[4][1] + Math.sin(a + .5) * 46 * U); c.stroke();
      }
      c.restore();
    }];
    const poly = (c, pts, fill, stroke, lw) => { c.beginPath(); pts.forEach((p, i) => (i ? c.lineTo(...p) : c.moveTo(...p))); c.closePath(); c.fillStyle = fill; c.fill(); if (stroke) { c.strokeStyle = stroke; c.lineWidth = lw || 2; c.stroke(); } };
    // コントローラー：紫のふちに角、黄色い面、黒い4つのボタン、赤・緑・青の丸ボタン、下に牙（幅340の座標で描く）
    const pad = c => {
      const rim = c.createLinearGradient(0, -60, 0, 60); rim.addColorStop(0, '#6a58c8'); rim.addColorStop(.5, '#3a2a86'); rim.addColorStop(1, '#1c1250');
      const metal = c.createLinearGradient(-8, 0, 8, 0); metal.addColorStop(0, '#f0f0f6'); metal.addColorStop(.5, '#9a98ac'); metal.addColorStop(1, '#4a4660');
      for (const d of [-1, 1]) {
        c.save(); c.scale(d, 1);
        poly(c, [[70, -48], [100, -84], [102, -46]], metal, '#221a3c', 2); poly(c, [[66, -46], [108, -48], [104, -38], [70, -38]], '#2a1c66', '#100830');
        poly(c, [[88, 44], [134, 30], [128, 62], [96, 104], [100, 66]], metal, '#221a3c', 2); poly(c, [[84, 40], [140, 24], [136, 38], [88, 52]], '#2a1c66', '#100830');
        c.restore();
      }
      const shell = () => { c.beginPath(); c.moveTo(-34, -34); c.lineTo(-70, -52); c.lineTo(-122, -46); c.lineTo(-160, -10); c.lineTo(-146, 30); c.lineTo(-96, 46); c.lineTo(-60, 28); c.lineTo(-24, 44); c.lineTo(24, 44); c.lineTo(60, 28); c.lineTo(96, 46); c.lineTo(146, 30); c.lineTo(160, -10); c.lineTo(122, -46); c.lineTo(70, -52); c.lineTo(34, -34); c.closePath(); };
      c.shadowColor = 'rgba(0,0,0,.7)'; c.shadowBlur = 16; c.shadowOffsetY = 8; shell(); c.fillStyle = rim; c.fill(); c.shadowColor = 'transparent'; c.shadowBlur = 0; c.shadowOffsetY = 0;
      c.lineJoin = 'round'; c.strokeStyle = '#b6a6ff'; c.lineWidth = 2.5; shell(); c.stroke();
      const face = c.createLinearGradient(0, -44, 0, 40); face.addColorStop(0, '#fff0b0'); face.addColorStop(.5, '#f6c860'); face.addColorStop(1, '#d8902c');
      c.save(); c.scale(.85, .78); c.translate(0, -2); shell(); c.fillStyle = face; c.fill(); c.strokeStyle = '#6a4410'; c.lineWidth = 3; c.stroke(); c.restore();
      const ball = (x, y, r, light, dark) => { c.fillStyle = 'rgba(80,44,0,.45)'; c.beginPath(); c.arc(x + 2, y + 4, r + 1.5, 0, TAU); c.fill(); const g = c.createRadialGradient(x - r * .35, y - r * .4, r * .1, x, y, r); g.addColorStop(0, light); g.addColorStop(1, dark); c.fillStyle = g; c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill(); c.strokeStyle = 'rgba(0,0,0,.6)'; c.lineWidth = 1.5; c.stroke(); c.fillStyle = 'rgba(255,255,255,.7)'; c.beginPath(); c.ellipse(x - r * .34, y - r * .45, r * .26, r * .17, -.6, 0, TAU); c.fill(); };
      for (const [x, y] of [[-80, -22], [-100, -2], [-60, -2], [-80, 18]]) ball(x, y, 11.5, '#6a6a78', '#06060c');
      c.font = 'bold 13px sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle';
      for (const [x, y, l, a, b] of [[62, -22, 'A', '#ff8a8a', '#8a0a14'], [84, -3, 'B', '#a8f0a0', '#1e6a22'], [106, 16, 'C', '#9ac0ff', '#14348a']]) { ball(x, y, 13, a, b); c.fillStyle = '#ffe9a0'; c.fillText(l, x, y + 1); }
      ball(14, 20, 9, '#a8c8ff', '#223a8a');
      c.fillStyle = '#1c1428'; rr(c, -9, 40, 18, 12, 3); c.fill();
    };
    // コード：先から出て、ニョロニョロうねりながら相手のカードへ
    const plug = () => ({ x: px, y: py - mine * 46 * sc });
    const cord = (t, y) => {
      const a = { x: px, y: y - mine * 46 * sc }, z = { x: card.x, y: card.y + mine * card.h * card.s * .3 }, pts = [];
      const dx = z.x - a.x, dy = z.y - a.y, len = Math.hypot(dx, dy) || 1, nx = -dy / len, ny = dx / len;
      for (let i = 0; i <= 70; i++) { const v = i / 70, amp = Math.sin(v * Math.PI) * 40 * U, wig = Math.sin(v * 13 - t / 170) * amp + Math.sin(v * 5 + t / 260) * amp * .5; pts.push([a.x + dx * v + nx * wig, a.y + dy * v + ny * wig]); }
      return pts;
    };
    S.over = [(c, t) => {
      if (t < 150) return;
      const al = 1 - fadeIn(t, ACT + 900, 700), y = padY(t), sh = shiver(t);
      c.save(); c.globalAlpha = al;
      const grow = soft((t - CORD0) / (CORD1 - CORD0));
      if (grow > 0) {
        const pts = cord(t, y), upto = Math.max(2, Math.round(pts.length * grow));
        c.lineCap = c.lineJoin = 'round';
        for (const [col, lw] of [['#0a0810', 8], ['#4a4658', 4.5], ['rgba(255,255,255,.25)', 1.2]]) { c.strokeStyle = col; c.lineWidth = lw * U; c.beginPath(); pts.slice(0, upto).forEach((p, i) => (i ? c.lineTo(...p) : c.moveTo(...p))); c.stroke(); }
        const tip = pts[upto - 1], prev = pts[Math.max(0, upto - 4)];
        c.save(); c.translate(...tip); c.rotate(Math.atan2(tip[1] - prev[1], tip[0] - prev[0])); c.fillStyle = '#22202c'; rr(c, -6 * U, -8 * U, 18 * U, 16 * U, 3); c.fill(); c.fillStyle = '#d8d8e0'; c.fillRect(12 * U, -5 * U, 8 * U, 3 * U); c.fillRect(12 * U, 2 * U, 8 * U, 3 * U); c.restore();
        if (t > ZAP && t < ACT + 500) {
          c.save(); c.globalCompositeOperation = 'lighter';
          const step = Math.floor(t / 45), cw = card.w * card.s, ch = card.h * card.s;
          // コードを走る火花と、カードを包む電気
          for (let n = 0; n < 3; n++) { const p = pts[Math.floor(((t / 420 + n / 3) % 1) * (pts.length - 1))]; puff(c, p[0], p[1], 15 * U, '150,220,255', .95); }
          for (let i = 0; i < 9; i++) { let x = card.x + (rnd(i + step) - .5) * cw, yy = card.y + (rnd(i * 3 + step) - .5) * ch; c.strokeStyle = i % 3 ? 'rgba(140,210,255,.95)' : '#ffffff'; c.lineWidth = (i % 3 ? 2 : 1) * U; c.beginPath(); c.moveTo(x, yy); for (let k = 0; k < 4; k++) { x += (rnd(i * 5 + k + step) - .5) * cw * .6; yy += (rnd(i * 11 + k + step) - .5) * ch * .45; c.lineTo(x, yy); } c.stroke(); }
          puff(c, card.x, card.y, ch * .8, '90,160,255', .45);
          c.restore();
        }
      }
      c.save(); c.translate(px + sh.x, y + sh.y); c.scale(sc, sc * 1); if (mine < 0) c.rotate(Math.PI); pad(c); c.restore();
      c.restore();
    }];
    // 電気が流れる間、カードは細かく震える
    at(S, ZAP, () => { const x0 = card.x, y0 = card.y; S.shake = 7 * U; hook(S, t => { if (t >= ACT) { card.x = x0; card.y = y0; return false; } const s = shiver(t); card.x = x0 - s.x * 1.2; card.y = y0 + s.y * 1.2; return true; }); });
    at(S, ACT, () => {
      S.shake = 11 * U; S.flash = .35; S.flashC = '255,120,120'; S.rings.push({ x: q.x, y: q.y, r: 10, v: 6 * U, a: 1, c: '#a8e0ff', lw: 3 });
      const t0 = S.t, x0 = q.x, y0 = q.y, r0 = q.rot, to = K.to || { x: q.x, y: q.y };
      const r1 = K.newDef === K.oldDef ? r0 : r0 + (K.newDef ? Math.PI / 2 : -Math.PI / 2);
      hook(S, t => {
        if (steal) {
          const p = Math.min(1, (t - t0) / 900), e = p < .5 ? 2 * p * p : 1 - 2 * (1 - p) * (1 - p);
          card.x = x0 + (to.x - x0) * e; card.y = y0 + (to.y - y0) * e - Math.sin(p * Math.PI) * 26 * U; card.s = 1 + .18 * Math.sin(p * Math.PI); card.rot = r0 + (r1 - r0) * e + Math.sin(p * Math.PI * 3) * .12 * (1 - p);
          if (p >= 1) { S.shake = 7 * U; burst(S, to.x, to.y + card.h / 3, 14, ['#ff7a7a', '#a8e0ff'], 3, 24, 2); return false; }
          return true;
        }
        const p = Math.min(1, (t - t0) / 520), over = p < 1 ? Math.sin(p * Math.PI * 2.5) * .14 * (1 - p) : 0;
        card.x = x0; card.y = y0 - Math.sin(p * Math.PI) * 14 * U; card.rot = r0 + (r1 - r0) * ease(p) + over;
        return p < 1;
      });
    });
    S.end = END;
  },

  /* 死皇帝の陵墓：地面から石の柱と墓の門がせり上がり、かがり火が灯る。砂と小石が落ちる */
  tomb(S) {
    // 建物と炎は、フィールド魔法がある間ずっと流れる常駐の層（startFieldAmbient）で生える
    hideSelfSoon(S);
    if (!S.I.effectUse) { at(S, 100, () => { S.shake = 14 * S.U; }); at(S, 600, () => { S.shake = 16 * S.U; }); at(S, 1200, () => { S.shake = 12 * S.U; }); }
    S.end = 2000;
  },

  generic(S) { finishRest(S, 700, '#ff8a3c'); S.end = 1800; },

  /* ブラック・ホール：フィールドの中央に穴が開き、モンスターを全て吸い込んで爆ぜる */
  hole(S) {
    const B = S.B, cx = B.cx, cy = B.cy, U = S.U, OPEN = 350, PULL = 950;
    at(S, OPEN, () => { S.dark = .85; S.hole = { r: 0, x: cx, y: cy, t: S.t }; S.shake = 10; });
    // 穴に近いカードから順に、渦を巻きながら引きずり込む（向き：穴の左右で逆回り）
    const order = [...S.dest].sort((p, q) => Math.hypot(p.x - cx, p.y - cy) - Math.hypot(q.x - cx, q.y - cy));
    order.forEach((c, i) => { c.pull = { a0: Math.atan2(c.y - cy, c.x - cx), r0: Math.hypot(c.x - cx, c.y - cy), x0: c.x, y0: c.y, start: PULL + i * 110, dur: 950, spin: c.x < cx ? 1 : -1 }; });
    const last = PULL + (order.length - 1) * 110 + 950;
    hook(S, t => {
      if (!S.hole) return t < OPEN;
      const h = S.hole;
      if (!h.collapse) h.r = Math.min(58 * U, (t - OPEN) / 12 * U);
      S.shake = Math.max(S.shake, 3 + h.r / 9);
      // 周りの光が渦を巻いて吸い込まれる
      for (let i = 0; i < 14; i++) { const ang = Math.random() * TAU, d = (170 + Math.random() * 150) * U; P(S, { x: 0, y: 0, orbit: { cx, cy, a: ang, d, sp: .07 + Math.random() * .07 }, life: 60, sz: 2.4 * U, c: Math.random() < .5 ? '#c27bff' : '#ffb05a' }); }
      if (Math.random() < .4) S.arcs = (S.arcs || []).concat([{ a: Math.random() * TAU, t }]);
      for (const c of order) {
        const p = c.pull; if (c.a <= 0) continue;
        if (t < p.start) {
          // 引っ張られて震え、少しずつ穴の方へ傾く
          const k = Math.max(0, Math.min(1, (t - OPEN - 150) / (p.start - OPEN - 150)));
          c.x = p.x0 + (cx - p.x0) * .12 * k + (Math.random() - .5) * 3 * k; c.y = p.y0 + (cy - p.y0) * .12 * k + (Math.random() - .5) * 3 * k;
          c.rot = Math.sin(t / 30) * .06 * k + (p.a0 + Math.PI / 2) * 0; c.sy = 1 + .15 * k;
          // カードのふちが剥がれて、穴へ流れていく
          if (k > .3 && Math.random() < .6) P(S, { x: c.x + (Math.random() - .5) * c.w, y: c.y + (Math.random() - .5) * c.h, vx: (cx - c.x) * .03, vy: (cy - c.y) * .03, life: 34, sz: 2 * U, c: Math.random() < .5 ? '#ffb05a' : '#ffffff', drag: 1 });
          continue;
        }
        // 渦を巻いて落ちていく：近づくほど速く回り、穴へ向かって細長く引き伸ばされ、暗くなる
        const q = Math.min(1, (t - p.start) / p.dur), r = p.r0 * (1 - q * q * (1.6 - .6 * q)), ang = p.a0 + p.spin * (q * 2.2 + q * q * 5);
        c.x = cx + Math.cos(ang) * r; c.y = cy + Math.sin(ang) * r * .72;
        c.rot = ang - Math.PI / 2; c.s = Math.max(.02, 1 - .92 * q); c.sy = 1 + 3.2 * q * q; c.a = q < .85 ? 1 : Math.max(0, 1 - (q - .85) / .15); c.burn = q;
        for (let k2 = 0; k2 < 3; k2++) P(S, { x: c.x + (Math.random() - .5) * 10 * U, y: c.y + (Math.random() - .5) * 10 * U, vx: (cx - c.x) * .05, vy: (cy - c.y) * .05, life: 22, sz: 2.2 * U, c: Math.random() < .5 ? '#c27bff' : '#ff6bd6', drag: 1 });
        if (q >= 1) { c.a = 0; S.shake = Math.max(S.shake, 9); S.rings.push({ x: cx, y: cy, r: h.r * .8, v: 3 * U, a: .9, c: '#c27bff', lw: 3 }); }
      }
      return t < last + 900;
    });
    // 全部呑み込むと、穴が縮んでから弾ける
    at(S, last + 120, () => { S.hole.collapse = S.t; });
    hook(S, t => { if (!S.hole || !S.hole.collapse) return t < last + 900; S.hole.r = Math.max(4 * U, S.hole.r * .86); return t < last + 380; });
    at(S, last + 400, () => {
      const r = S.hole.r; S.hole = null; S.arcs = [];
      impact(S, cx, cy, 1, '#c27bff');
      burst(S, cx, cy, 170, ['#c27bff', '#ffb05a', '#ffffff', '#ff6bd6'], 16, 60, 3.4); burst(S, cx, cy, 40, ['#ffffff'], 20, 26, 2, 'streak');
      for (let i = 0; i < 3; i++) S.rings.push({ x: cx, y: cy, r: r + i * 12, v: (16 - i * 4) * U, a: 1, c: i ? '#c27bff' : '#ffffff', lw: 5 });
    });
    S.end = last + 1300;
  },

  /* ライトニング・ボルテックス：嵐の中、相手のモンスターに次々と雷が落ちる */
  vortex(S) {
    at(S, 250, () => { S.dark = .8; S.storm = 1; });
    // 黄色の雷が、相手のモンスター全部に一気に落ちる
    at(S, 750, () => {
      S.dest.forEach(c => { S.bolts.push({ x: c.x, y: c.y, t: S.t, gold: 1 }); impact(S, c.x, c.y, .9, '#ffe08a'); explode(S, c, '#ffe08a'); });
      S.flash = 1; S.flashC = '255,236,150'; S.freeze = 140;
    });
    const tEnd = 750;
    at(S, tEnd + 200, () => { S.bolts.push(...S.dest.map(c => ({ x: c.x, y: c.y, t: S.t, after: 1, gold: 1 }))); });
    at(S, tEnd + 600, () => { S.storm = 0; });
    S.end = tEnd + 1300;
  },

  /* 激流葬：激流が画面を横切り、モンスターを全て押し流して砕く */
  torrent(S) {
    // 発動した人の側から相手の側へ、炎のようにとがった激しい波が駆け上がる（相手が発動した時は上から下へ）
    const B = S.B, U = S.U, up = S.I.me, START = 380, CROSS = 1150;
    const y0 = up ? B.bottom + 70 * U : B.top - 70 * U, y1 = up ? B.top - 160 * U : B.bottom + 160 * U;
    at(S, 250, () => { S.dark = .65; S.shake = 6; });
    at(S, START, () => { S.surge = { t0: S.t, up, y0, y1, front: y0, fade: null }; });
    hook(S, t => {
      const w = S.surge; if (!w) return t < START;
      const p = Math.min(1, (t - w.t0) / CROSS);
      w.front = y0 + (y1 - y0) * (p * (1.15 - .15 * p));
      S.shake = Math.max(S.shake, p < 1 ? 9 * U : 0);
      // 波の先から、しぶきが前へ跳ねる
      if (p < 1) for (let i = 0; i < 30; i++) { const x = B.left - 20 + Math.random() * (B.right - B.left + 40); P(S, { x, y: w.front, vx: (Math.random() - .5) * 4, vy: (up ? -1 : 1) * (5 + Math.random() * 8), life: 26, sz: (2 + Math.random() * 2.4) * U, c: ['#bff3ff', '#ffffff', '#4fb6ff', '#2a6fd6'][i % 4], drag: .95, grav: (up ? 1 : -1) * .25 }); }
      // 波の先が届いたカードから、呑まれて砕ける
      S.dest.forEach(c => { if (c.a > 0 && !c.hit && (up ? c.y > w.front - 12 * U : c.y < w.front + 12 * U)) { c.hit = 1; impact(S, c.x, c.y, .6, '#4fb6ff'); explode(S, c, '#7fd6ff'); } });
      if (p >= 1 && w.fade === null) w.fade = t;
      if (w.fade !== null && t - w.fade > 600) { S.surge = null; return false; }
      return true;
    });
    S.end = START + CROSS + 1100;
  },

  /* 聖なるバリア －ミラーフォース－：虹色の波が広がってドームになり、攻撃を受け止めて跳ね返す */
  mirror(S) {
    const B = S.B, A = S.att, U = S.U;
    // ドームの土台は発動した人の魔法・罠の列、高さはモンスターの列を覆うくらい
    const base = B.myStY, R = Math.min((B.right - B.left) * .48, 260 * U);
    S.dome = { cx: B.cx, cy: base, R, Ry: Math.max(Math.abs(base - B.myMonY) * 1.9, 90 * U), up: S.dir < 0, v: 0, ripples: [], dent: 0 };
    const D = S.dome;
    const uOf = x => Math.max(.18, Math.min(.82, Math.acos(Math.max(-1, Math.min(1, D.up ? (D.cx - x) / D.R : (x - D.cx) / D.R))) / Math.PI));
    D.hitU = A ? uOf(A.x) : .5;
    const HIT = 1350, PUSH = 1850;
    if (A) move(S, A, { x: A.x, y: A.y - S.dir * 30 * U }, 300, { s: 1.12 });
    at(S, 300, () => { S.dark = .65; D.t0 = S.t; S.shake = 8; });
    // 攻撃：力を溜めてから、太い光線がバリアにぶつかり続ける
    at(S, 1000, () => { S.charge = { t: S.t }; });
    at(S, 1200, () => { S.beam = { t: S.t }; S.charge = null; });
    at(S, HIT, () => { const hp = domePt(D, D.hitU); D.hit = { x: hp.x, y: hp.y, t: S.t }; impact(S, hp.x, hp.y, .6, '#bfe6ff'); S.flashC = '230,245,255'; });
    hook(S, t => {
      if (!D.hit || t > PUSH) return !D.hit || t <= PUSH;
      // ぶつかっている間：バリアがへこみ、火花が表面を走り、波紋が広がる
      D.dent = Math.min(1, (t - HIT) / 300); S.shake = Math.max(S.shake, 10 * U);
      for (let i = 0; i < 8; i++) { const a2 = Math.random() * TAU, sp = (4 + Math.random() * 7) * U; P(S, { x: D.hit.x, y: D.hit.y, vx: Math.cos(a2) * sp, vy: Math.sin(a2) * sp * .6, life: 22, sz: 2.4 * U, c: Math.random() < .5 ? '#ffffff' : '#ffb05a', drag: .9, k: 'streak' }); }
      if (Math.random() < .25) D.ripples.push({ t });
      return true;
    });
    // 跳ね返す：バリアが白く激しく輝き、光線を攻撃表示のモンスターへはね返す
    at(S, PUSH, () => {
      S.beam = null; D.dent = 0; D.pulse = S.t; S.refl = { t: S.t };
      impact(S, D.hit.x, D.hit.y, 1, '#ffffff'); S.flashC = '235,248,255'; S.flash = 1;
      for (let i = 0; i < 4; i++) D.ripples.push({ t: S.t + i * 60 });
      burst(S, D.hit.x, D.hit.y, 80, ['#ffffff', '#d6f0ff', '#9fd4ff'], 12, 40, 3, 'streak');
    });
    S.dest.forEach((c, i) => at(S, PUSH + 160 + i * 120, () => { impact(S, c.x, c.y, .95, '#d6f0ff'); explode(S, c, '#d6f0ff'); }));
    const tEnd = PUSH + 160 + S.dest.length * 120;
    at(S, tEnd + 350, () => { S.refl = null; D.fade = S.t; });
    S.end = tEnd + 1250;
  },

  /* 大嵐：竜巻が横切り、魔法・罠を巻き上げて砕く */
  storm(S) {
    const B = S.B, U = S.U, cx = B.cx, cy = B.cy, SPIN = 450, PULL = 1350;
    at(S, 250, () => { S.dark = .75; S.shake = 6; S.eye = { x: cx, y: cy, t: S.t }; });
    S.dest.forEach((c, i) => { c.st = { x0: c.x, y0: c.y, a0: Math.atan2(c.y - cy, c.x - cx), r0: Math.hypot(c.x - cx, c.y - cy), start: PULL + i * 140, spin: 0 }; });
    const last = PULL + Math.max(0, S.dest.length - 1) * 140 + 800;
    hook(S, t => {
      if (!S.eye) return t < 250;
      S.shake = Math.max(S.shake, 5 * U);
      // 渦に乗って飛ぶがれきと雨粒
      for (let i = 0; i < 10; i++) { const ang = Math.random() * TAU, d = (120 + Math.random() * 260) * U; P(S, { x: 0, y: 0, orbit: { cx, cy, a: ang, d, sp: .05 + Math.random() * .05, decay: .992 }, life: 50, sz: (1.4 + Math.random() * 1.6) * U, c: Math.random() < .6 ? '#9cc8ff' : '#3d6ea8' }); }
      for (const c of S.dest) {
        const s = c.st; if (c.a <= 0) continue;
        if (t < s.start) {
          // その場で回り始め、だんだん速くなる
          const k = Math.max(0, Math.min(1, (t - SPIN) / (s.start - SPIN)));
          s.spin += .02 + .32 * k * k; c.rot = s.spin; c.x = s.x0 + (Math.random() - .5) * 3 * k; c.y = s.y0 + (Math.random() - .5) * 3 * k; c.s = 1 + .08 * k;
          if (k > .4 && Math.random() < .5) P(S, { x: c.x + (Math.random() - .5) * c.w, y: c.y + (Math.random() - .5) * c.h, vx: -Math.sin(s.a0) * 3, vy: Math.cos(s.a0) * 2, life: 24, sz: 1.6 * U, c: '#ffffff', drag: .96, k: 'streak' });
          continue;
        }
        // 渦に巻き込まれて、回りながら弧を描いて飛ばされ、砕ける
        const q = Math.min(1, (t - s.start) / 800), ang = s.a0 + q * 2.4, r = s.r0 * (1 + .25 * Math.sin(q * Math.PI));
        s.spin += .45; c.rot = s.spin; c.x = cx + Math.cos(ang) * r; c.y = cy + Math.sin(ang) * r * .75; c.s = 1.08 + .25 * Math.sin(q * Math.PI);
        if (q >= 1) { impact(S, c.x, c.y, .55, '#9fb8d8'); explode(S, c, '#d8eaff'); }
      }
      return t < last + 400;
    });
    at(S, last + 450, () => { if (S.eye) S.eye.fade = S.t; });
    finishRest(S, last + 500, '#d8eaff');
    S.end = last + 1400;
  },

  /* サイクロン：自分のカードを中心に竜巻が巻き起こり、その頂点から雷が一瞬で落ちて対象を撃ち砕く */
  cyclone(S) {
    const me = S.self, U = S.U, STRIKE = 1500;
    S.twister = { t0: 300, top: { x: me.x, y: Math.max(30, me.y - 170 * U) } };
    const top = S.twister.top;
    at(S, 250, () => { S.dark = .65; });
    hook(S, t => {
      const e = t - 300; if (e < 0) return true;
      const grow = Math.min(1, e / 450), hgt = me.y - top.y;
      if (t < STRIKE + 300) for (let q = 0; q < 14; q++) { const h = Math.random(), a = Math.random() * TAU, rad = (12 + h * 70) * U * grow; P(S, { x: me.x + Math.cos(a) * rad, y: me.y + 40 * U - h * (hgt + 40 * U) * grow + Math.sin(a) * rad * .25, vx: -Math.sin(a) * 5, vy: -1.5 - Math.random() * 2.5, life: 18, sz: (1.6 + h * 2.2) * U, c: Math.random() < .6 ? '#9df5c8' : '#e9fff4', drag: .95, k: 'streak' }); }
      if (t < STRIKE) { me.rot += .04 + grow * .25; S.shake = Math.max(S.shake, 2 + 3 * grow); }
      else me.rot *= .88;
      // 雷の力が頂点に溜まる
      if (t > STRIKE - 450 && t < STRIKE && Math.random() < .5) S.zaps.push({ pts: zigzag(top.x + (Math.random() - .5) * 40 * U, top.y - 10, top.x + (Math.random() - .5) * 60 * U, top.y + 40 * U, 5, 20 * U), t, life: 80, w: 1.5 * U });
      return t < STRIKE + 900;
    });
    S.dest.forEach((c, i) => at(S, STRIKE + i * 140, () => {
      for (let k = 0; k < 3; k++) S.zaps.push({ pts: zigzag(top.x, top.y, c.x + (Math.random() - .5) * 6, c.y, 14, 46 * U), t: S.t + k * 40, life: 260, w: (k ? 2.2 : 4.5) * U });
      S.zaps.push({ pts: zigzag(c.x, -20, c.x, c.y, 10, 30 * U), t: S.t, life: 200, w: 3 * U });
      impact(S, c.x, c.y, 1, '#bfe9ff'); S.flashC = '200,235,255'; S.freeze = 110; S.shake = 30 * U;
      explode(S, c, '#bfe9ff');
    }));
    at(S, STRIKE + 300 + S.dest.length * 140, () => { S.twister.fade = S.t; });
    S.end = STRIKE + 1300 + S.dest.length * 140;
  },

  /* ハーピィの羽根帚：羽根の嵐と斬撃で、相手の魔法・罠を次々に断ち切る */
  harpie(S) {
    at(S, 350, () => { S.dark = .55; });
    S.dest.forEach((c, i) => at(S, 600 + i * 170, () => {
      for (let k = 0; k < 3; k++) S.slashes = (S.slashes || []).concat([{ x: c.x, y: c.y, ang: -.5 + k * .5, t: S.t + k * 40 }]);
      for (let f = 0; f < 24; f++) P(S, { x: c.x - 60 * S.U, y: c.y + (Math.random() - .5) * 60 * S.U, vx: 10 + Math.random() * 6, vy: (Math.random() - .5) * 3, life: 26, sz: 5 * S.U, c: Math.random() < .5 ? '#ff7ac0' : '#ffffff', k: 'feather', drag: .97 });
      at(S, S.t + 120, () => { impact(S, c.x, c.y, .6, '#ff7ac0'); explode(S, c, '#ff7ac0'); });
    }));
    S.end = 600 + S.dest.length * 170 + 1300;
  },

  /* ナイト・ショット：照準が絞られ、狙撃でセットされたカードを撃ち抜く */
  night(S) {
    const T = S.dest[0];
    if (!T) return FX.generic(S);
    at(S, 300, () => { S.scope = { c: T, t: S.t }; S.dark = .85; });
    at(S, 1250, () => { S.scope = null; S.shot = { t: S.t, from: { x: S.self.x, y: S.self.y }, to: T }; S.flash = .6; });
    at(S, 1360, () => { S.shot = null; impact(S, T.x, T.y, 1, '#ffd27a'); explode(S, T, '#ffd27a'); });
    S.end = 2500;
  },

  /* 神の宣告：天から金の雷が落ち、光の柱の中で砕く */
  judgment(S) {
    at(S, 300, () => { S.dark = .8; });
    at(S, 1000, () => fxHit(S)); // 雷が当たった瞬間を知らせる（演出の時計で）
    S.dest.forEach((c, i) => at(S, 1000 + i * 200, () => { S.bolts.push({ x: c.x, y: c.y, t: S.t, gold: 1 }); impact(S, c.x, c.y, 1, '#ffe08a'); explode(S, c, '#ffe08a'); S.pillar = { x: c.x, t: S.t }; }));
    at(S, 1700 + S.dest.length * 200, () => { S.pillar = null; });
    S.end = 2600 + S.dest.length * 200;
  },

  /* 魔宮の賄賂：発動した側から金貨が3枚、ポーカーチップのように投げられる → 相手が受け取る → そのあと無効にした魔法・罠が破壊される → 相手は1枚引く */
  bribe(S) {
    const B = S.B, U = S.U, o = S.I.oppHand || { x: B.cx, y: S.I.me ? B.top : B.bottom }, od = S.I.oppDeck || { x: B.right, y: o.y };
    const T = S.dest[0] || { x: B.cx, y: B.oppMonY };
    // 受け取る場所：相手側の盤面の端（盤面の外は描かれないので、中に置く）
    const R = { x: B.cx, y: S.I.me ? B.top + 46 * U : B.bottom - 46 * U };
    const x0 = S.self.x, y0 = S.self.y, FIRST = 450, SLOW = 920, GOT = FIRST + SLOW, HIT = GOT + 520;
    S.coins = [];
    at(S, 300, () => { S.dark = .5; });
    // 3枚を同時に投げる。飛ぶ高さ・速さ・回り方・落ちる場所は1枚ずつばらばら（先輩 12-03）
    at(S, FIRST, () => {
      const rnd = (a, b) => a + Math.random() * (b - a), t0 = S.t;
      [-1, 0, 1].forEach(k => {
        const c = { x: x0, y: y0, spin: 0, rot: 0, a: 1 }, to = { x: R.x + (k * rnd(34, 80) + rnd(-16, 16)) * U, y: R.y + rnd(-22, 26) * U };
        const fly = rnd(560, SLOW), arc = rnd(30, 140) * U, turns = rnd(1.5, 4), tilt = rnd(-1.4, 1.4), end = rnd(-.5, .5);
        S.coins.push(c);
        hook(S, t => {
          const q = Math.min(1, (t - t0) / fly);
          c.x = x0 + (to.x - x0) * ease(q); c.y = y0 + (to.y - y0) * q * q * (3 - 2 * q) - Math.sin(q * Math.PI) * arc; c.spin = q * TAU * turns; c.rot = tilt * Math.sin(q * Math.PI) + end * q;
          if (q >= 1) { c.spin = 0; S.rings.push({ x: to.x, y: to.y, r: 6, v: 2.6 * U, a: .9, c: '#ffd75a', lw: 2 }); burst(S, to.x, to.y, 10, ['#ffd75a', '#fff2b0', '#ffffff'], 3, 24, 1.8); S.shake = Math.max(S.shake, 3 * U); return false; }
          return true;
        });
      });
    });
    // 3枚そろって、相手が受け取る：金貨が光り、相手の手元へ引き取られる
    at(S, GOT + 160, () => {
      S.rings.push({ x: R.x, y: R.y, r: 20, v: 4 * U, a: 1, c: '#fff2b0', lw: 3 });
      S.coins.forEach(c => { const f = { x: c.x, y: c.y }, t0 = S.t; hook(S, t => { const p = Math.min(1, Math.max(0, (t - t0 - 120) / 320)); c.x = f.x + (R.x - f.x) * p * .8; c.y = f.y + (S.I.me ? -1 : 1) * 30 * U * p * p; c.a = 1 - p; return p < 1; }); });
    });
    // 受け取ったあとで、無効にした魔法・罠が破壊される
    at(S, HIT, () => {
      fxHit(S); S.flash = Math.max(S.flash, .5); S.flashC = '255,225,120'; S.shake = Math.max(S.shake, 10 * U);
      S.rings.push({ x: T.x, y: T.y, r: 8, v: 9 * U, a: 1, c: '#ffffff', lw: 4 }, { x: T.x, y: T.y, r: 4, v: 6 * U, a: 1, c: '#ffd75a', lw: 7 });
      S.dest.forEach(c => { impact(S, c.x, c.y, .7, '#ffd75a'); explode(S, c, '#ffd75a'); });
    });
    // 賄賂を受けた相手が、山札から1枚引く
    at(S, HIT + 700, () => {
      const c = newCard(S, backImg(), od.x, od.y, { s: .8, a: .9 });
      move(S, c, { x: o.x, y: o.y }, 600, { arc: 40 * U, s: 1, a: .2 });
      burst(S, od.x, od.y, 12, ['#ffd75a', '#ffffff'], 4, 26, 2);
    });
    S.end = HIT + 700 + 1100;
  },

  /* 奈落の落とし穴：足元に底の見えない穴が開き、影に引きずり込まれて落ちる。穴の底で砕け、閉じた穴から異次元の裂け目へ消える（破壊して除外） */
  pit(S) {
    const U = S.U, OPEN = 350, GRIP = 850, FALL = 1350, DUR = 850, GAP = 140;
    at(S, 250, () => { S.dark = .8; S.shake = 8; });
    // t60：関係ないモンスターの場所。ここには、穴も輪もほこりも描かない
    S.keep = (S.I.mons || []).filter(m => m.rect && !S.dest.some(c => c.uid === m.uid)).map(m => m.rect);
    S.pits = S.dest.map((c, i) => {
      const w = c.def ? c.h : c.w, h = c.def ? c.w : c.h; // 画面で見える幅と高さ（守備表示は横長）
      // 穴はカードの足元だけ。となりのカードにかからない大きさにする
      const p = { c, i, w, h, x: c.x, y: c.y + h * .38, x0: c.x, y0: c.y, R: w * .6, r: 0, open: OPEN + i * GAP, grip: GRIP + i * GAP, fall: FALL + i * GAP, seed: Array.from({ length: 22 }, () => Math.random()) };
      c.pit = p; return p;
    });
    // 先輩 11/25：奈落の時だけ、カード名の帯を、落ちるモンスター（足元の穴もふくむ）にかからない高さへずらす。上を先に探す
    {
      const hb = Math.max(34, 40 * U) / 2 + 6 * U, B = S.B, box = S.pits.map(p => [p.y0 - p.h / 2, p.y + p.R * .52]);
      const ok = y => y - hb >= B.top && y + hb <= B.bottom && box.every(([a, b]) => y + hb <= a || y - hb >= b);
      const ys = [B.cy, ...box.flatMap(([a, b]) => [a - hb, b + hb])].filter(ok).sort((u, v) => (u > B.cy) - (v > B.cy) || Math.abs(u - B.cy) - Math.abs(v - B.cy));
      if (ys.length) S.titleY = ys[0];
    }
    const n = S.pits.length, last = FALL + Math.max(0, n - 1) * GAP + DUR;
    S.pits.forEach(p => {
      const c = p.c;
      at(S, p.open, () => { S.shake = Math.max(S.shake, 12 * U); S.rings.push({ x: p.x, y: p.y, r: 6, v: 5 * U, a: .9, c: '#a06bff', lw: 3 }); for (let k = 0; k < 16; k++) { const a = Math.random() * TAU; P(S, { x: p.x + Math.cos(a) * p.R * .8, y: p.y + Math.sin(a) * p.R * .3, vx: Math.cos(a) * 2.4 * U, vy: -2 - Math.random() * 3, life: 40, sz: 2.4 * U, c: k % 2 ? '#8a6a4a' : '#5a4030', grav: .22 }); } });
      hook(S, t => {
        if (t < p.open) return true;
        const o = Math.min(1, (t - p.open) / 420); p.r = p.close ? Math.max(0, 1 - (t - p.close) / 360) : ease(o);
        // ふちの土や光が、穴の底へ吸いこまれていく
        if (!p.close && Math.random() < .7) { const a = Math.random() * TAU; P(S, { x: p.x + Math.cos(a) * p.R * p.r, y: p.y + Math.sin(a) * p.R * .34 * p.r, vx: -Math.cos(a) * 1.2 * U, vy: .6 * U, life: 24, sz: 1.8 * U, c: Math.random() < .5 ? '#a06bff' : '#6a4a3a', grav: .05 }); }
        if (c.a > 0 && t >= p.grip && t < p.fall) {
          // 影の手につかまれて、もがく
          const k = (t - p.grip) / (p.fall - p.grip);
          c.x = p.x0 + Math.sin(t / 22) * 2.4 * U * k; c.y = p.y0 + p.h * .06 * k; c.rot = Math.sin(t / 38) * .07 * k;
        } else if (c.a > 0 && t >= p.fall) {
          // 穴のふちの向こうへ、加速しながら沈む。落ちるほど暗く、小さくなる
          const q = Math.min(1, (t - p.fall) / DUR), e = q * q;
          c.x = p.x0 + Math.sin(t / 30) * 2 * U * (1 - q); c.y = p.y0 + p.h * (.06 + 1.15 * e); c.rot = (p.i % 2 ? -1 : 1) * .32 * e; c.s = 1 - .28 * e; c.burn = .9 * e;
          if (q < 1 && Math.random() < .8) P(S, { x: c.x + (Math.random() - .5) * p.w * .7, y: p.y - 4 * U, vx: (Math.random() - .5), vy: -1.5 - Math.random() * 2, life: 22, sz: 2 * U, c: '#a06bff' });
          if (q >= 1) c.a = 0;
        }
        return !p.close || t < p.close + 420;
      });
      // 穴の底で砕ける（破壊）
      at(S, p.fall + DUR, () => {
        c.a = 0; p.boom = S.t; S.shake = Math.max(S.shake, 16 * U); S.flash = Math.max(S.flash, .7); S.flashC = '180,120,255';
        S.rings.push({ x: p.x, y: p.y, r: 8, v: 10 * U, a: 1, c: '#ffffff', lw: 4 }, { x: p.x, y: p.y, r: 4, v: 7 * U, a: 1, c: '#a06bff', lw: 6 });
        burst(S, p.x, p.y, 46, ['#ffffff', '#d7b8ff', '#a06bff', '#5a2bb0'], 8, 40, 3); burst(S, p.x, p.y - 4 * U, 18, ['#ffffff', '#d7b8ff'], 12, 22, 1.8, 'streak');
      });
      // 穴が閉じ、残った光が除外の置き場へ飛ぶ（除外）。除外されずに墓地などへ行った時は、光だけで終わる
      at(S, p.fall + DUR + 260, () => {
        p.close = S.t;
        const to = p.c.ban; if (!to) return;
        p.rift = S.t;
        for (let k = 0; k < 26; k++) P(S, { x: p.x + (Math.random() - .5) * p.R, y: p.y + (Math.random() - .5) * 10 * U, vx: (to.x - p.x) * (.03 + Math.random() * .012), vy: (to.y - p.y) * (.03 + Math.random() * .012) - 1, life: 46, sz: 2.6 * U, c: k % 3 ? '#a06bff' : '#8fe6ff', drag: .972 });
      });
    });
    if (!n) return FX.generic(S);
    S.end = last + 1300;
  },

  /* 神の警告：警報が鳴り響き、赤い光線が召喚を撃ち抜く */
  warning(S) {
    at(S, 300, () => { S.alarm = { t: S.t }; S.dark = .6; });
    at(S, 1350, () => fxHit(S)); // 光線が当たった瞬間を知らせる（演出の時計で）
    at(S, 1200, () => { S.alarm = null; S.beamDown = S.dest.map(c => ({ x: c.x, y: c.y, t: S.t })); });
    S.dest.forEach(c => at(S, 1350, () => { impact(S, c.x, c.y, 1, '#ff4a3d'); explode(S, c, '#ff6b6b'); }));
    at(S, 1700, () => { S.beamDown = null; });
    S.end = 2600;
  },

  /* 強欲な壺：壺が現れ、カードを2枚吐き出して割れる */
  greed(S) {
    const B = S.B, hand = S.I.hand || { x: B.cx, y: B.bottom }, n = Math.max(1, S.I.drawn || 2);
    at(S, 400, () => { S.pot = { x: B.cx, y: B.cy, t: S.t, c: '#7ee07a' }; });
    for (let i = 0; i < n; i++) at(S, 1000 + i * 250, () => {
      const c = newCard(S, backImg(), B.cx, B.cy - 10 * S.U);
      move(S, c, { x: hand.x - 30 * S.U + i * 60 * S.U, y: hand.y }, 600, { arc: 90 * S.U, rot: i ? .15 : -.15, a: .2 });
      burst(S, B.cx, B.cy - 20 * S.U, 16, ['#7ee07a', '#ffffff'], 4, 30, 2.5);
    });
    at(S, 1300 + n * 250, () => { if (S.pot) { burst(S, S.pot.x, S.pot.y, 50, ['#7ee07a', '#ffffff', '#2c3244'], 8, 40, 3); S.shake = 8; S.pot = null; } });
    S.end = 2300 + n * 250;
  },

  /* 強欲で謙虚な壺：背景は全画面の渦（startSwirl。選び終わるまで残る）。自分が発動した時の3枚は選ぶ画面が出す。相手が発動した時だけ、ここで3枚を出す */
  humble(S) {
    const B = S.B, U = S.U, dk = S.I.deck || { x: B.right, y: B.cy };
    // 先輩 12-03：自分が発動した時は、選ぶ画面の「ひとつ戻す」の下に壺のカードが小さく残らないように、発動を見せたら消す
    if (S.I.me) { const self = S.self; hook(S, t => { self.a = Math.max(0, 1 - Math.max(0, t - 500) / 300); return t < 800; }); }
    if (!S.I.me) for (let i = 0; i < 3; i++) at(S, 450 + i * 160, () => {
      const c = newCard(S, backImg(), dk.x, dk.y, { s: .6, a: .95 });
      move(S, c, { x: B.cx + (i - 1) * 74 * U, y: B.cy + (i === 1 ? -14 : 0) * U }, 650, { arc: 70 * U, s: 1.05, a: 1, rot: (i - 1) * .08 });
    });
    S.end = 2800;
  },

  /* 増援：デッキから金色の光が差し、戦士を呼ぶ */
  reinforce(S) {
    // 先輩 12-03：発動した時、山札のカードが光り、ばらばらに震えだす → そのまま扇形の選ぶ画面へ（選んだ後は playPickLanding）
    const U = S.U, dk = S.I.deck || { x: S.B.right, y: S.B.cy };
    at(S, 250, () => {
      S.dark = .4; S.rays = { x: dk.x, y: dk.y, t: S.t, c: '#ffd27a' };
      const cs = Array.from({ length: 7 }, (_, i) => newCard(S, backImg(), dk.x, dk.y - i * 2 * U, { s: .82, glow: 1, gc: '#ffe08a' })), t0 = S.t;
      hook(S, t => {
        const k = Math.min(1, (t - t0) / 900);
        cs.forEach((c, i) => { c.x = dk.x + (Math.random() - .5) * (6 + 26 * k) * U + (i - 3) * 6 * k * U; c.y = dk.y - i * 2 * U + (Math.random() - .5) * (6 + 22 * k) * U; c.rot = (Math.random() - .5) * (.1 + .6 * k); });
        if (Math.random() < .5) burst(S, dk.x, dk.y, 2, ['#ffd27a', '#ffffff'], 4, 22, 2);
        return t < S.end - 300;
      });
    });
    at(S, 1150, () => { burst(S, dk.x, dk.y, 50, ['#ffd27a', '#ffffff'], 7, 40, 3); S.rings.push({ x: dk.x, y: dk.y, r: 8, v: 7 * U, a: 1, c: '#ffe08a', lw: 4 }); S.shake = Math.max(S.shake, 6 * U); });
    at(S, 1500, () => { S.rays = null; });
    S.end = 1800;
  },

  /* 封印の黄金櫃：画面が黄金に輝きだし、櫃が口を開ける → 扇形の選ぶ画面へ（選んだ後は playPickLanding） */
  sarco(S) {
    const B = S.B, U = S.U;
    for (let k = 0; k < 4; k++) at(S, 150 + k * 220, () => { S.flash = Math.max(S.flash, .3 + k * .14); S.flashC = '255,214,90'; burst(S, B.cx + (Math.random() - .5) * 220 * U, B.cy + (Math.random() - .5) * 160 * U, 14, ['#ffd75a', '#fff2b0'], 3, 36, 2.4); });
    at(S, 600, () => { S.chest = { x: B.cx, y: B.cy, t: S.t }; S.dark = .35; S.rings.push({ x: B.cx, y: B.cy, r: 20, v: 7 * U, a: 1, c: '#ffd75a', lw: 5 }); });
    S.end = 1900;
  },

  /* ---------- 先輩 12-03：テラ・フォーミング／おろかな埋葬／手札抹殺／手札断殺／次元幽閉／ディメンション・マジック ---------- */
  /* テラ・フォーミング（先輩 12-04 一新）：場全体が神々しく虹色に光り、置き場の線が虹色に輝き、虹のオーブが浮かび上がる → だんだん消える */
  terra(S) {
    // 背景は startTerra の層で、選んだカードが手札に加わる最後まで流し続ける（先輩 12-04）
    at(S, 100, () => { S.dark = .3; });
    at(S, 3800, () => { S.dark = 0; });
    S.end = 4800;
  },

  /* おろかな埋葬（先輩 12-04 一新）：場が夜の黒になり、薄い霧が覆う → 扇形の選ぶ画面へ（選んだ後は playPickLanding） */
  foolish(S) {
    const B = S.B, U = S.U, w = B.right - B.left, h = B.bottom - B.top, END = 2300;
    const fog = Array.from({ length: 26 }, () => [Math.random(), Math.random(), Math.random()]);
    S.floor = [(c, t) => {
      const out = 1, dim = Math.min(1, Math.max(0, (t - 100) / 900)) * out; if (!dim) return;
      c.save(); c.beginPath(); c.rect(B.left, B.top, w, h); c.clip();
      // 半透明の夜：デッキもプレイマットも透けて見える
      c.globalAlpha = dim * .52; c.fillStyle = '#03040a'; c.fillRect(B.left, B.top, w, h);
      fog.forEach(([a, b, s], i) => {
        const R = (50 + s * 80) * U, px = B.left - R + ((a * (w + R * 2) + t * (.008 + s * .016) * (i % 2 ? 1 : -1)) % (w + R * 2) + w + R * 2) % (w + R * 2), py = B.top + b * h + Math.sin(t / 900 + i) * 8 * U;
        // 霧は一つずつ、ゆっくりかかっていく
        const k = Math.min(1, Math.max(0, (t - 100 - i * 22) / 700)) * out; if (!k) return;
        const g = c.createRadialGradient(px, py, 0, px, py, R); g.addColorStop(0, 'rgba(190,200,225,.2)'); g.addColorStop(1, 'rgba(180,190,215,0)'); c.globalAlpha = k; c.fillStyle = g; c.fillRect(px - R, py - R, R * 2, R * 2);
      });
      c.restore();
    }];
    S.end = END;
  },

  /* 手札抹殺（先輩 12-04 一新）：場の中心に大きな穴が開き、お互いの手札がばらばらに落ちていく → それぞれ捨てた枚数を引く */
  erase(S) {
    const B = S.B, U = S.U, T = S.I.thrown || [], D = S.I.draws || [];
    S.full = true;
    const R = Math.min(125 * U, (B.right - B.left) * .34), FALL = 800, last = FALL + T.length * 190 + 1500, SHUT = last + 100;
    at(S, 200, () => { S.dark = .45; });
    // 真上から見た底なしのワームホール：まるい口から中心へ、輪と筋が渦を巻いて吸いこまれ、奥は光が届かない
    const motes = Array.from({ length: 46 }, () => [Math.random(), Math.random(), Math.random()]);
    S.floor = [(c, t) => {
      const o = ease(Math.max(0, Math.min(1, (t - 250) / 650))) * (1 - soft((t - SHUT) / SOFT_OUT)); if (o <= 0) return;
      // 閉じる時は、縮みきらずに、だんだん薄くなって消える
      const z = t > SHUT ? .75 + .25 * o : o;
      c.save(); c.globalAlpha = t > SHUT ? o : 1; c.translate(B.cx, B.cy); c.scale(z, z);
      const haze = c.createRadialGradient(0, 0, R * .8, 0, 0, R * 1.5); haze.addColorStop(0, 'rgba(80,0,40,.8)'); haze.addColorStop(.5, 'rgba(45,0,55,.45)'); haze.addColorStop(1, 'rgba(20,0,25,0)');
      c.fillStyle = haze; c.beginPath(); c.arc(0, 0, R * 1.5, 0, TAU); c.fill();
      const wall = c.createRadialGradient(0, 0, 0, 0, 0, R); wall.addColorStop(0, '#000'); wall.addColorStop(.4, '#000'); wall.addColorStop(.7, '#12030f'); wall.addColorStop(.92, '#3a0c2e'); wall.addColorStop(1, '#5a1440');
      c.fillStyle = wall; c.beginPath(); c.arc(0, 0, R, 0, TAU); c.fill();
      c.lineCap = 'round';
      // 渦の筋：外から内へ巻きこみ、内側ほど細く暗くなる
      for (let i = 0; i < 9; i++) {
        const a0 = i / 9 * TAU + t / 900;
        for (let k = 0; k < 22; k++) {
          const p = k / 22, q = (k + 1) / 22, pt = v => { const r = R * (1 - v * .82), a = a0 + v * 3.6; return [Math.cos(a) * r, Math.sin(a) * r]; };
          c.strokeStyle = `rgba(${i % 3 ? '150,60,170' : '170,40,80'},${.55 * Math.pow(1 - p, 1.7)})`; c.lineWidth = Math.max(.5, (1 - p) * 5 * U); c.beginPath(); c.moveTo(...pt(p)); c.lineTo(...pt(q)); c.stroke();
        }
      }
      // 奥へ落ちていく輪
      for (let i = 0; i < 7; i++) { const p = (t / 2200 + i / 7) % 1, r = R * Math.pow(1 - p, 1.5); c.strokeStyle = `rgba(160,70,160,${.4 * Math.sin(p * Math.PI) * (1 - p)})`; c.lineWidth = 1.5; c.beginPath(); c.arc(0, 0, r, 0, TAU); c.stroke(); }
      motes.forEach(([a, b, s]) => { const p = (b + t / (1800 + s * 1400)) % 1, r = R * (1.15 - p * .95), g = a * TAU + p * 3.6 + t / 900; c.fillStyle = `rgba(200,130,220,${.6 * (1 - p)})`; c.beginPath(); c.arc(Math.cos(g) * r, Math.sin(g) * r, (1 - p) * 2 * U + .3, 0, TAU); c.fill(); });
      const deep = c.createRadialGradient(0, 0, 0, 0, 0, R * .55); deep.addColorStop(0, '#000'); deep.addColorStop(.6, 'rgba(0,0,0,.95)'); deep.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = deep; c.beginPath(); c.arc(0, 0, R * .55, 0, TAU); c.fill();
      c.strokeStyle = 'rgba(190,80,150,.75)'; c.lineWidth = 2; c.shadowColor = '#a01860'; c.shadowBlur = 16; c.beginPath(); c.arc(0, 0, R, 0, TAU); c.stroke();
      c.restore();
    }];
    at(S, 300, () => { S.shake = 12 * U; });
    const order = T.map((_, i) => i).sort(() => Math.random() - .5);
    order.forEach((qi, n) => {
      const q = T[qi], face = cardImg(q.d), c = newCard(S, face, q.x, q.y, { w: 52 });
      at(S, FALL + n * 190, () => {
        const t0 = S.t, x0 = c.x, y0 = c.y, ea = Math.atan2(q.y - B.cy, q.x - B.cx) + (Math.random() - .5) * 1.4, er = R * (.55 + Math.random() * .25), ex = B.cx + Math.cos(ea) * er, ey = B.cy + Math.sin(ea) * er, turns = 2.5 + Math.random() * 1.5, tilt = (Math.random() - .5) * 1.6;
        hook(S, t => {
          // 穴の真上まで運ばれて、裏表にくるくる回りながら落ち、だんだん闇に見えなくなる
          const a = Math.min(1, (t - t0) / 420), f = Math.max(0, Math.min(1, (t - t0 - 420) / 1000)), turn = Math.cos((a * .3 + f) * turns * TAU);
          const sr = er * (1 - f * f), sa = ea + f * 2.6; // 渦に巻かれて中心の底へ
          c.x = a < 1 ? x0 + (ex - x0) * ease(a) : B.cx + Math.cos(sa) * sr; c.y = a < 1 ? y0 + (ey - y0) * ease(a) : B.cy + Math.sin(sa) * sr;
          c.flip = Math.max(.05, Math.abs(turn)); c.img = turn < 0 ? backImg() : face; c.rot = tilt * (a * .4 + f);
          c.s = 1 + .15 * Math.sin(a * Math.PI) - .88 * f; c.burn = Math.min(1, f * 1.5); c.a = 1 - Math.pow(f, 1.6);
          return t - t0 < 1420;
        });
      });
    });
    D.forEach((q, i) => at(S, SHUT + 350 + i * 170, () => { const c = newCard(S, backImg(), q.from.x, q.from.y, { w: 48, glow: 1, gc: '#c9a7ff' }); move(S, c, q.to, 520, { arc: 60 * U }); at(S, S.t + 560, () => { c.a = 0; burst(S, q.to.x, q.to.y, 10, ['#ffffff', '#c9a7ff'], 3, 24, 2); }); }));
    S.softOut = true; // 画面全体（暗さ・背景）も、なだらかに消す
    S.end = SHUT + SOFT_OUT + 200 + D.length * 170;
  },

  /* 手札断殺：お互いの2枚が前に出て並び、一太刀で両断 → 墓地へ → 2枚ずつ引く */
  sever(S) {
    const B = S.B, U = S.U, T = S.I.thrown || [], D = S.I.draws || [];
    S.full = true;
    at(S, 200, () => { S.dark = .55; });
    const row = {};
    const cs = T.map(q => {
      const side = q.mine ? 1 : -1, i = row[side] = (row[side] ?? -1) + 1, c = newCard(S, cardImg(q.d), q.x, q.y, { w: 56 });
      at(S, 350 + i * 130, () => move(S, c, { x: B.cx + (i ? 1 : -1) * 44 * U, y: B.cy + side * 70 * U }, 520, { arc: 40 * U, rot: (i ? 1 : -1) * .08 }));
      return { c, q, side };
    });
    const cut = (side, t1) => at(S, t1, () => {
      S.flash = .8; S.flashC = '220,240,255'; S.shake = 16 * U; S.slash = (S.slash || []).concat({ y: B.cy + side * 70 * U, t: S.t, dir: side });
      cs.filter(o => o.side === side).forEach(({ c, q }) => {
        c.a = 0; const t0 = S.t, g = q.gy || { x: B.right, y: c.y };
        [-1, 1].forEach(half => {
          const h = newCard(S, halfImg(c.img, half), c.x, c.y, { w: 56 }), x0 = h.x, y0 = h.y;
          hook(S, t => {
            const k = Math.min(1, (t - t0) / 260), m = Math.max(0, Math.min(1, (t - t0 - 600) / 450));
            h.x = x0 + half * 4 * U * k + (g.x - x0) * m * m; h.y = y0 + half * 22 * U * ease(k) + (g.y - y0) * m * m; h.rot = half * .22 * ease(k) + half * m * 3; h.s = 1 - .6 * m; h.a = 1 - Math.max(0, m - .7) / .3; return t - t0 < 1060;
          });
        });
        burst(S, c.x, c.y, 18, ['#ffffff', '#bfe4ff', '#ff5a6a'], 7, 30, 2, 'streak');
      });
    });
    cut(1, 1350); cut(-1, 1650);
    S.over = [(c, t) => (S.slash || []).forEach(s => {
      const k = Math.min(1, (t - s.t + 40) / 90), f = Math.max(0, 1 - (t - s.t - 160) / 320); if (f <= 0) return;
      const L = 170 * U, x0 = B.cx - L * s.dir, x1 = x0 + 2 * L * s.dir * k;
      c.save(); c.globalAlpha = f; c.fillStyle = '#fff'; c.shadowColor = '#8fd0ff'; c.shadowBlur = 20; c.beginPath(); c.moveTo(x0, s.y); c.lineTo((x0 + x1) / 2, s.y - 6 * U); c.lineTo(x1, s.y); c.lineTo((x0 + x1) / 2, s.y + 6 * U); c.closePath(); c.fill(); c.restore();
    })];
    D.forEach((q, i) => at(S, 2750 + i * 140, () => { const c = newCard(S, backImg(), q.from.x, q.from.y, { w: 46, glow: 1, gc: '#bfe4ff' }); move(S, c, q.to, 480, { arc: 50 * U }); at(S, S.t + 520, () => { c.a = 0; }); }));
    S.end = 3600 + D.length * 140;
  },

  /* 次元幽閉：攻撃してきたモンスターの後ろで空間が裂け、鎖に引きずりこまれて裂け目が閉じる */
  prison(S) {
    const U = S.U, T = S.att;
    if (!T) return FX.generic(S);
    const x = T.x, y = T.y, H = Math.max(T.h, T.w) * 1.9, W0 = H * .5, GRAB = 900, PULL = 1550, SHUT = 2300;
    const edge = Array.from({ length: 13 }, (_, i) => [(i / 12 - .5) * H, Math.sin(i / 12 * Math.PI) * (.75 + Math.random() * .5)]);
    const open = t => ease(Math.max(0, Math.min(1, (t - 350) / 500))) * Math.max(0, 1 - Math.max(0, t - SHUT) / 220);
    at(S, 250, () => { S.dark = .65; });
    S.floor = [(c, t) => {
      const o = open(t); if (o <= 0) return;
      c.save(); c.translate(x, y); c.rotate(.2);
      const path = () => { c.beginPath(); edge.forEach(([py, k], i) => { const px = k * W0 * o + (i % 2 ? 4 : -4) * U; if (i) c.lineTo(px, py); else c.moveTo(px, py); }); [...edge].reverse().forEach(([py, k], i) => c.lineTo(-k * W0 * o + (i % 2 ? -4 : 4) * U, py)); c.closePath(); };
      path(); c.shadowColor = '#c27bff'; c.shadowBlur = 30; const g = c.createRadialGradient(0, 0, 0, 0, 0, H / 2); g.addColorStop(0, '#000'); g.addColorStop(.55, '#12002a'); g.addColorStop(1, '#6a2bd6'); c.fillStyle = g; c.fill(); c.strokeStyle = '#f0dcff'; c.lineWidth = 2.5 * U; c.stroke(); c.shadowBlur = 0;
      c.save(); path(); c.clip(); for (let i = 0; i < 30; i++) { const a = i * 2.4 + t / 300, r = (1 - ((t / 900 + i / 30) % 1)) * H / 2; c.fillStyle = i % 2 ? '#fff' : '#b08cff'; c.fillRect(Math.cos(a) * r * .5, Math.sin(a) * r, 2, 2); } c.restore();
      c.restore();
    }];
    S.over = [(c, t) => {
      if (t < GRAB || t > SHUT) return;
      const k = ease(Math.min(1, (t - GRAB) / 280));
      c.save();
      [[-1, -.55], [1, -.4], [-1, .5], [1, .62]].forEach(([sx, sy]) => {
        const x0 = x + sx * W0 * .3, y0 = y + sy * H * .35, x1 = x0 + (T.x + sx * T.w * .3 - x0) * k, y1 = y0 + (T.y + sy * T.h * .4 - y0) * k, n = Math.max(2, Math.hypot(x1 - x0, y1 - y0) / (7 * U) | 0), a = Math.atan2(y1 - y0, x1 - x0);
        for (let i = 0; i <= n; i++) { c.strokeStyle = i % 2 ? '#e8e0ff' : '#8a80b0'; c.lineWidth = 2.4 * U; c.beginPath(); c.ellipse(x0 + (x1 - x0) * i / n, y0 + (y1 - y0) * i / n, 5.5 * U, (i % 2 ? 3.4 : 1.2) * U, a, 0, TAU); c.stroke(); }
      });
      c.restore();
    }];
    at(S, 400, () => { S.shake = 12 * U; S.flash = .5; S.flashC = '190,130,255'; });
    at(S, GRAB + 280, () => { S.shake = 10 * U; burst(S, T.x, T.y, 20, ['#ffffff', '#c27bff'], 5, 30, 2.4); });
    at(S, PULL, () => { const t0 = S.t, x0 = T.x, y0 = T.y; hook(S, t => { const k = Math.min(1, (t - t0) / 650), e = k * k; T.x = x0 + (x - x0) * e + Math.sin(t / 30) * 5 * U * (1 - k); T.y = y0 + (y - y0) * e; T.s = 1 - .92 * e; T.rot = e * 2.6; T.a = 1 - Math.max(0, k - .8) / .2; return k < 1; }); });
    at(S, SHUT + 200, () => { S.flash = .8; S.flashC = '210,170,255'; S.shake = 14 * U; S.rings.push({ x, y, r: 6, v: 9 * U, a: 1, c: '#ffffff', lw: 4 }); burst(S, x, y, 40, ['#ffffff', '#c27bff', '#6a2bd6'], 9, 36, 2.6, 'streak'); const g = T.ban; if (g) for (let k = 0; k < 20; k++) P(S, { x, y, vx: (g.x - x) * (.03 + Math.random() * .012), vy: (g.y - y) * (.03 + Math.random() * .012) - 1, life: 46, sz: 2.6 * U, c: '#b08cff', drag: .972 }); });
    S.end = SHUT + 1200;
  },

  /* ディメンション・マジック（先輩 12-04）：ここは名前の帯と背景だけ。棺・呼び出し・破壊は dimSeal／dimOpen／playPickLanding('dimbolt') */
  dimmagic(S) {
    at(S, 200, () => { S.dark = .45; });
    at(S, 2400, () => { S.dark = 0; });
    S.end = 2800;
  },

  /* 死者蘇生：墓地に光が宿り、光の柱が降りる */
  revive(S) {
    const B = S.B, gy = S.I.gy || { x: B.right, y: B.myMonY };
    const L = S.I.land || { x: B.cx, y: B.myMonY };
    // 降りるマスの上空に、生命の印（アンク）がゆっくり回りながら浮かぶ。墓地から光が流れ込み、満ちると光の柱になって降りる
    const ay = Math.max(70 * S.U, L.y - 130 * S.U);
    at(S, 300, () => { S.dark = .6; S.sigil = { x: L.x, y: ay, t: S.t }; S.ankh = { x: gy.x, y: gy.y }; });
    hook(S, t => {
      if (!S.sigil) return t < 300;
      const sg = S.sigil, e = t - sg.t;
      // 印のまわりを光の粒が回る
      if (Math.random() < .7) { const a = Math.random() * TAU, d = (70 + Math.random() * 40) * S.U; P(S, { x: sg.x + Math.cos(a) * d, y: sg.y + Math.sin(a) * d * .5, vx: -Math.sin(a) * 1.4, vy: Math.cos(a) * .7 - .3, life: 40, sz: 2 * S.U, c: Math.random() < .5 ? '#9fe6ff' : '#fff2b0', drag: .99 }); }
      // 墓地から印へ、光の帯が流れ込む
      if (e > 500 && e < 1400) for (let i = 0; i < 3; i++) P(S, { x: gy.x + (Math.random() - .5) * 20 * S.U, y: gy.y + (Math.random() - .5) * 26 * S.U, vx: (sg.x - gy.x) * .03, vy: (sg.y - gy.y) * .03 - 1, life: 34, sz: 3 * S.U, c: '#fff2b0', k: 'feather', drag: .995 });
      return !!S.sigil;
    });
    at(S, 1550, () => { S.sigil.flare = S.t; S.flash = .6; S.shake = 6; S.rings.push({ x: L.x, y: ay, r: 20, v: 9 * S.U, a: 1, c: '#fff2b0', lw: 4 }); S.pillar = { x: L.x, t: S.t, c: '#fff2b0' }; burst(S, L.x, ay, 50, ['#fff2b0', '#9fe6ff', '#ffffff'], 6, 40, 2.8); });
    at(S, 2050, () => { S.sigil = null; S.ankh = null; });
    at(S, 2150, () => { S.pillar = null; });
    S.end = 2200;
  },

  /* 早すぎた埋葬：大地がひび割れ、土を跳ね上げる */
  burial(S) {
    const B = S.B;
    const L = S.I.land || { x: B.cx, y: B.myMonY };
    at(S, 400, () => { S.dark = .45; S.crack = { x: L.x, y: L.y + 20 * S.U, t: S.t }; });
    at(S, 1000, () => { S.shake = 10; burst(S, L.x, L.y + 20 * S.U, 60, ['#8a6a4a', '#d8b48a', '#5a4030'], 6, 44, 3.2); });
    at(S, 1800, () => { S.crack = null; });
    S.end = 2200;
  },

  /* リビングデッドの呼び声：墓地から魂が舞い上がる */
  call(S) {
    const B = S.B, gy = S.I.gy || { x: B.right, y: B.myMonY };
    at(S, 400, () => { S.dark = .55; S.souls = { x: gy.x, y: gy.y }; });
    at(S, 1300, () => { for (let i = 0; i < 30; i++) P(S, { x: gy.x, y: gy.y, vx: ((S.I.land ? S.I.land.x : B.cx) - gy.x) * .025 + (Math.random() - .5) * 3, vy: -2 - Math.random() * 3, life: 50, sz: 3 * S.U, c: '#8dffb8' }); });
    at(S, 1800, () => { S.souls = null; });
    S.end = 2200;
  },

  /* 超融合：チェーンを封じ、七色の渦がモンスターを呑み込む */
  superfusion(S) {
    const B = S.B;
    at(S, 300, () => { S.lock = { t: S.t }; S.dark = .6; });
    at(S, 700, () => { S.swirl = { x: B.cx, y: B.cy }; });
    at(S, 1800, () => { S.flash = .9; S.shake = 14; burst(S, B.cx, B.cy, 90, ['#ff6b6b', '#ffd25a', '#7aff8a', '#6bd0ff', '#c08bff'], 8, 50, 3); S.swirl = null; S.lock = null; });
    S.end = 2400;
  },

  /* 未来融合－フューチャー・フュージョン：時計の針が回り、素材が墓地へ */
  future(S) {
    const B = S.B;
    at(S, 400, () => { S.clock = { x: B.cx, y: B.cy }; S.dark = .5; });
    at(S, 2300, () => { S.clock = null; });
    S.end = 2700;
  },

  /* 洗脳－ブレインコントロール：念波が相手のモンスターを包む */
  brain(S) {
    const T = S.I.target;
    if (!T || !T.rect) return FX.generic(S);
    const tp = { x: T.rect.left + T.rect.width / 2, y: T.rect.top + T.rect.height / 2 };
    at(S, 450, () => { S.waves = { from: S.self, to: tp, t: S.t }; S.dark = .5; });
    at(S, 1400, () => { S.waves = null; S.tints.push({ r: T.rect, c: '#c08bff', t: S.t }); S.rings.push({ x: tp.x, y: tp.y, r: 16, v: 5 * S.U, a: 1, c: '#c08bff', lw: 4 }); burst(S, tp.x, tp.y, 50, ['#c08bff', '#ffffff'], 6, 40, 3); });
    S.end = 2400;
  },

  /* 光の護封剣：光の剣が相手のモンスターに降り注ぐ */
  swords(S) {
    const opp = (S.I.opp || []).filter(c => c.rect);
    at(S, 400, () => { S.dark = .45; });
    let n = 0;
    for (let k = 0; k < 3; k++) opp.forEach(c => {
      const r = c.rect, x = r.left + r.width / 2 + (k - 1) * r.width * .32, y = r.top + r.height / 2;
      at(S, 600 + n++ * 90, () => { S.swd = (S.swd || []).concat([{ x, y, t: S.t }]); S.shake = 5; });
    });
    at(S, 700 + n * 90, () => { S.counter = { x: S.self.x + S.self.w * .55, y: S.self.y - S.self.h * .5, t: S.t }; });
    S.end = 1900 + n * 90;
  },

  /* 王宮のお触れ：お触れ書きが広がり、罠に封印の鎖 */
  decree(S) {
    at(S, 400, () => { S.dark = .45; S.scroll = { t: S.t }; });
    at(S, 1500, () => { S.seal = { t: S.t }; S.shake = 8; });
    at(S, 1800, () => (S.I.traps || []).forEach(c => c.rect && S.tints.push({ r: c.rect, c: '#808080', t: S.t, chain: 1 })));
    S.end = 3000;
  },

  /* スキルドレイン：モンスターの力が吸い取られる */
  drain(S) {
    at(S, 400, () => { S.dark = .55; });
    at(S, 600, () => { S.drain = { t: S.t, to: S.self }; });
    at(S, 2000, () => { S.drain = null; (S.I.mons || []).forEach(c => c.rect && S.tints.push({ r: c.rect, c: '#606878', t: S.t })); S.rings.push({ x: S.self.x, y: S.self.y, r: 16, v: 6 * S.U, a: 1, c: '#b45cff', lw: 4 }); });
    S.end = 2900;
  },
};
/** ジグザグの稲妻の点 */
function zigzag(x0, y0, x1, y1, seg, jit) { const pts = [[x0, y0]]; for (let i = 1; i < seg; i++) { const u = i / seg; pts.push([x0 + (x1 - x0) * u + (Math.random() - .5) * jit, y0 + (y1 - y0) * u + (Math.random() - .5) * jit * .4]); } pts.push([x1, y1]); return pts; }
/** ドームの縁の点（u：0〜1） */
function domePt(D, u) { const a = D.up ? Math.PI + u * Math.PI : u * Math.PI; return { x: D.cx + Math.cos(a) * D.R, y: D.cy + Math.sin(a) * D.Ry }; }
function domeArc(D, r, ry) { ctx.beginPath(); ctx.ellipse(D.cx, D.cy, r, ry, 0, D.up ? Math.PI : 0, D.up ? TAU : Math.PI); }


/* ---------- プレイマットの柄：演出の間だけ、盤面の地をカードに合わせた柄に変える（カードを置く枠は盤面の上に残る） ---------- */
/** 盤面の中に置いたキャンバス（info.mat）を、盤面の大きさに合わせる */
function sizeMat(S) {
  const m = S.mat, r = m.cv.getBoundingClientRect(), dpr = Math.min(2, window.devicePixelRatio || 1);
  m.w = r.width; m.h = r.height; m.cv.width = Math.max(1, r.width * dpr); m.cv.height = Math.max(1, r.height * dpr);
  m.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  m.ox = r.left; m.oy = r.top; // 画面上の位置（演出の座標を盤面の中の座標に直す）
  m.seed = Array.from({ length: 140 }, () => [Math.random(), Math.random(), Math.random()]);
}
/** 柄の濃さ：始まりで現れ、終わりで消える */
function matAlpha(S) { const t = S.t; return Math.min(1, Math.max(0, (t - 150) / 450)) * soft(((S.fadeEnd ?? S.end) - t) / SOFT_OUT); }
function drawMat(S) {
  const m = S.mat; if (!m) return;
  const x = m.ctx, al = matAlpha(S);
  x.clearRect(0, 0, m.w, m.h);
  if (al <= 0) return;
  x.save(); x.globalAlpha = al; m.fn(S, x, m.w, m.h, S.t); x.restore();
}
const MAT = {
  // 次の4枚の背景は startHold の層で描く
  witch() {}, struggle() {}, mirrordragon() {}, advritual() {},
  darksword(S, x, w, h) { matFill(x, w, h, ['rgba(12,4,26,.55)', 'rgba(48,16,72,.34)', 'rgba(8,2,16,.55)']); },
  necro() {},
  moon(S, x, w, h) { matFill(x, w, h, ['rgba(8,14,44,.5)', 'rgba(24,36,84,.34)', 'rgba(6,10,30,.5)']); },
  cylinder(S, x, w, h) { matFill(x, w, h, ['rgba(36,10,44,.46)', 'rgba(80,20,36,.3)', 'rgba(30,10,24,.46)']); },
  dust(S, x, w, h) { matFill(x, w, h, ['rgba(110,78,40,.4)', 'rgba(160,124,76,.26)', 'rgba(70,48,24,.4)']); },
  /* 混沌帝龍：闇と、うすい光の裂け目 */
  emperor(S, x, w, h, t) {
    matFill(x, w, h, ['rgba(12,6,22,.62)', 'rgba(34,14,46,.5)', 'rgba(6,3,12,.62)']);
    S.mat.seed.slice(0, 34).forEach(([a, b, s]) => { const py = (b * h + t * (.012 + s * .02)) % h; x.fillStyle = s > .5 ? 'rgba(222,210,176,.55)' : 'rgba(120,80,150,.55)'; x.beginPath(); x.arc(a * w, py, 1 + s * 2, 0, TAU); x.fill(); });
  },
  fusion() {},
  /* エネミーコントローラー：背景は FX の中で描く */
  controller() {},
  /* 死皇帝の陵墓：常駐の層で描く */
  tomb() {},
  /* ブラック・ホール：宇宙。星が渦を巻いて中心の穴へ流れ込む */
  hole(S, x, w, h, t) {
    const m = S.mat, cx = S.B.cx - m.ox, cy = S.B.cy - m.oy, R = Math.hypot(w, h) / 2;
    const g = x.createRadialGradient(cx, cy, 0, cx, cy, R);
    g.addColorStop(0, '#000000'); g.addColorStop(.16, '#1d0636'); g.addColorStop(.5, '#4a1688'); g.addColorStop(.8, '#2a0d55'); g.addColorStop(1, '#120826');
    x.fillStyle = g; x.fillRect(0, 0, w, h);
    // 渦の腕：紫と橙のもやがゆっくり回る
    x.save(); x.translate(cx, cy); x.globalCompositeOperation = 'lighter';
    for (let k = 0; k < 3; k++) {
      x.rotate(TAU / 3); x.save(); x.rotate(t / 1400);
      x.strokeStyle = k % 2 ? 'rgba(255,150,80,.38)' : 'rgba(200,130,255,.45)'; x.lineWidth = 22;
      x.beginPath(); for (let a = 0; a < 4.5; a += .08) { const r = 14 + a * R * .16; x.lineTo(Math.cos(a) * r, Math.sin(a) * r * .75); } x.stroke(); x.restore();
    }
    // 星：中心へ渦を巻きながら吸い込まれる
    m.seed.forEach(([a0, r0, sp]) => {
      const f = ((t / 2600) * (0.6 + sp) + r0) % 1, r = (1 - f) * R, ang = a0 * TAU + f * 5;
      const px = Math.cos(ang) * r, py = Math.sin(ang) * r * .75;
      x.fillStyle = `rgba(255,255,255,${.45 + .55 * f})`; x.beginPath(); x.arc(px, py, 1 + 2 * f, 0, TAU); x.fill();
    });
    x.restore();
  },
  /* ライトニング・ボルテックス：嵐の雲。黄色い稲妻の筋が走り、一斉に落ちた瞬間に強く光る */
  vortex(S, x, w, h, t) {
    const m = S.mat, g = x.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, '#1b1840'); g.addColorStop(.5, '#2e2a62'); g.addColorStop(1, '#16143a');
    x.fillStyle = g; x.fillRect(0, 0, w, h);
    // ゆっくり流れる雲
    m.seed.slice(0, 18).forEach(([a, b, c], i) => {
      const px = ((a * w + t * (.02 + c * .03)) % (w + 160)) - 80, py = b * h, rr2 = 50 + c * 70;
      const cg = x.createRadialGradient(px, py, 0, px, py, rr2); cg.addColorStop(0, 'rgba(120,112,190,.6)'); cg.addColorStop(1, 'rgba(120,112,190,0)');
      x.fillStyle = cg; x.fillRect(px - rr2, py - rr2, rr2 * 2, rr2 * 2);
    });
    // 黄色い稲妻の筋（ときどき）と、落ちた瞬間の光
    x.globalCompositeOperation = 'lighter';
    const flick = Math.sin(t / 37) * Math.sin(t / 53);
    if (flick > .2 || S.flash > .3) {
      x.strokeStyle = `rgba(255,224,110,${S.flash > .3 ? .95 : .7})`; x.lineWidth = 2.2;
      for (let k = 0; k < 3; k++) { let px = (m.seed[k + 20][0]) * w, py = 0; x.beginPath(); x.moveTo(px, py); while (py < h) { px += (Math.random() - .5) * 26; py += 10 + Math.random() * 14; x.lineTo(px, py); } x.stroke(); }
    }
    if (S.flash > .05) { x.fillStyle = `rgba(255,236,150,${S.flash * .35})`; x.fillRect(0, 0, w, h); }
  },
  /* 激流葬：深い海。光のゆらめきと泡が、波の向きへ流れる */
  torrent(S, x, w, h, t) {
    const m = S.mat, up = S.I.me, g = x.createLinearGradient(0, up ? h : 0, 0, up ? 0 : h);
    g.addColorStop(0, '#062a55'); g.addColorStop(.6, '#0f5c96'); g.addColorStop(1, '#1d8fc4');
    x.fillStyle = g; x.fillRect(0, 0, w, h);
    x.globalCompositeOperation = 'lighter';
    // 水の中の光のゆらめき（網の目のような筋が流れる）
    const dir = up ? -1 : 1;
    x.lineWidth = 1.4;
    for (let k = 0; k < 9; k++) {
      x.strokeStyle = `rgba(150,225,255,${.25 + .08 * (k % 3)})`; x.beginPath();
      for (let px = 0; px <= w; px += 8) { const py = ((k / 9) * h + dir * t * .09 + Math.sin(px / 30 + t / 400 + k) * 9 + h * 2) % h; px === 0 ? x.moveTo(px, py) : x.lineTo(px, py); }
      x.stroke();
    }
    // 泡
    m.seed.slice(0, 40).forEach(([a, b, c]) => { const py = ((b * h - dir * -1 * 0) + dir * t * (.05 + c * .08) + h * 3) % h, px = a * w + Math.sin(t / 300 + c * 9) * 6; x.strokeStyle = 'rgba(200,240,255,.45)'; x.lineWidth = 1; x.beginPath(); x.arc(px, py, 1 + c * 2.5, 0, TAU); x.stroke(); });
  },
  /* ミラーフォース：薄い青の光の結晶。六角の網目が光り、跳ね返す瞬間に白く輝く */
  mirror(S, x, w, h, t) {
    const D = S.dome, pulse = D && D.pulse ? Math.max(0, 1 - (t - D.pulse) / 800) : 0;
    const g = x.createLinearGradient(0, 0, w, h);
    g.addColorStop(0, '#7fb6e0'); g.addColorStop(.5, '#a9d6f5'); g.addColorStop(1, '#6fa7d6');
    x.fillStyle = g; x.fillRect(0, 0, w, h);
    // 六角の網目
    const hs = 14; x.strokeStyle = `rgba(255,255,255,${.28 + .5 * pulse})`; x.lineWidth = 1;
    for (let row = 0, yy = -hs; yy < h + hs; row++, yy += hs * 1.5) for (let xx = -hs + (row % 2) * hs * .87; xx < w + hs; xx += hs * 1.73) { x.beginPath(); for (let k = 0; k < 6; k++) { const a = k / 6 * TAU + Math.PI / 6; x.lineTo(xx + Math.cos(a) * hs, yy + Math.sin(a) * hs); } x.closePath(); x.stroke(); }
    // 斜めに走る白い光
    x.globalCompositeOperation = 'lighter';
    const sw = ((t / 1500) % 1) * (w + h) * 1.4 - h * .7, bg = x.createLinearGradient(sw - 60, 0, sw + 60, h * .4);
    bg.addColorStop(0, 'rgba(255,255,255,0)'); bg.addColorStop(.5, 'rgba(255,255,255,.35)'); bg.addColorStop(1, 'rgba(255,255,255,0)');
    x.fillStyle = bg; x.fillRect(0, 0, w, h);
    if (pulse > 0) { x.fillStyle = `rgba(255,255,255,${.55 * pulse})`; x.fillRect(0, 0, w, h); }
  },
};


/* ---------- 残りのカードのマットの柄 ---------- */
/** 縦のグラデーションで塗る */
function matFill(x, w, h, cols, diag) { const g = diag ? x.createLinearGradient(0, 0, w, h) : x.createLinearGradient(0, 0, 0, h); cols.forEach((c, i) => g.addColorStop(i / (cols.length - 1), c)); x.fillStyle = g; x.fillRect(0, 0, w, h); }
/** 盤面の中の座標に直す */
const loc = (S, p) => ({ x: p.x - S.mat.ox, y: p.y - S.mat.oy });
/** 中心から放射状に光の筋 */
function matRays(x, cx, cy, n, len, col, rot) { x.save(); x.translate(cx, cy); x.rotate(rot); x.fillStyle = col; for (let i = 0; i < n; i++) { x.rotate(TAU / n); x.beginPath(); x.moveTo(0, 0); x.lineTo(len, -len * .06); x.lineTo(len, len * .06); x.closePath(); x.fill(); } x.restore(); }
/** 中心のまわりを回る弧（風・渦） */
function matSwirl(x, cx, cy, R, t, col, n = 5, sp = 600) { x.strokeStyle = col; x.lineWidth = 3; for (let k = 0; k < n; k++) { const r = R * (k + 1) / n, a0 = t / sp * (1 + k * .15) + k; x.beginPath(); x.ellipse(cx, cy, r, r * .6, 0, a0, a0 + 2.2); x.stroke(); } }
Object.assign(MAT, {
  /* 大嵐：灰色の嵐。斜めに叩きつける雨と、渦を巻く風 */
  storm(S, x, w, h, t) {
    const cx = S.B.cx - S.mat.ox, cy = S.B.cy - S.mat.oy, R = Math.hypot(w, h) * .9;
    const g = x.createRadialGradient(cx, cy, 0, cx, cy, R);
    g.addColorStop(0, '#02040a'); g.addColorStop(.08, '#06101f'); g.addColorStop(.35, '#0f2442'); g.addColorStop(.7, '#091a33'); g.addColorStop(1, '#040b18');
    x.fillStyle = g; x.fillRect(0, 0, w, h);
    // 渦を巻く雲の帯：中心ほど速く回り、外へ大きくはみ出す
    x.save(); x.translate(cx, cy);
    for (let k = 0; k < 9; k++) {
      x.save(); x.rotate(-t / (500 + k * 120) + k * TAU / 9);
      x.strokeStyle = k % 2 ? 'rgba(70,130,200,.55)' : 'rgba(2,6,16,.7)'; x.lineWidth = 12 + (k % 3) * 7; x.lineCap = 'round';
      x.beginPath(); for (let q = 0; q < 1; q += .02) { const r = 18 + q * R, ang = q * 4; x.lineTo(Math.cos(ang) * r, Math.sin(ang) * r * .75); } x.stroke();
      x.restore();
    }
    // 竜巻の目
    const eg = x.createRadialGradient(0, 0, 0, 0, 0, 34); eg.addColorStop(0, 'rgba(5,8,16,1)'); eg.addColorStop(1, 'rgba(5,8,16,0)'); x.fillStyle = eg; x.beginPath(); x.arc(0, 0, 34, 0, TAU); x.fill();
    // 渦に流される雨粒
    x.strokeStyle = 'rgba(150,200,255,.45)'; x.lineWidth = 1.2;
    S.mat.seed.forEach(([a0, b, s]) => { const ang = a0 * TAU - t / (300 + s * 500), r = 30 + b * R * .8; const px = Math.cos(ang) * r, py = Math.sin(ang) * r * .75; x.beginPath(); x.moveTo(px, py); x.lineTo(px + Math.sin(ang) * 10, py - Math.cos(ang) * 7.5); x.stroke(); });
    x.restore();
  },
  /* サイクロン：緑の風。発動したカードを中心に、風の輪が渦を巻く */
  cyclone(S, x, w, h, t) {
    matFill(x, w, h, ['#0f3b33', '#1d6b55', '#0c2f29']);
    const c = loc(S, S.self);
    x.globalCompositeOperation = 'lighter'; matSwirl(x, c.x, c.y, Math.max(w, h) * .7, t, 'rgba(157,245,200,.3)', 8, 260);
    S.mat.seed.slice(0, 50).forEach(([a, b, s]) => { const ang = a * TAU + t / (300 + s * 300), r = (b * .9 + .1) * Math.max(w, h) * .7; x.fillStyle = 'rgba(220,255,240,.5)'; x.beginPath(); x.arc(c.x + Math.cos(ang) * r, c.y + Math.sin(ang) * r * .6, 1.4, 0, TAU); x.fill(); });
  },
  /* ハーピィの羽根帚：淡い桃色の空に、羽根が舞う */
  harpie(S, x, w, h, t) {
    matFill(x, w, h, ['#5a2d4d', '#8a4a74', '#4a2440']);
    S.mat.seed.slice(0, 40).forEach(([a, b, s], i) => { const px = (a * w + t * (.05 + s * .08)) % (w + 30) - 15, py = (b * h + Math.sin(t / 400 + i) * 12 + t * .03) % (h + 20) - 10; x.save(); x.translate(px, py); x.rotate(Math.sin(t / 300 + i) * .8); x.fillStyle = i % 3 ? 'rgba(255,190,225,.55)' : 'rgba(255,255,255,.6)'; x.beginPath(); x.ellipse(0, 0, 9, 2.6, 0, 0, TAU); x.fill(); x.restore(); });
  },
  /* ナイト・ショット：夜空と、赤い照準の線 */
  night(S, x, w, h, t) {
    matFill(x, w, h, ['#05081a', '#0d1430', '#04060f']);
    S.mat.seed.slice(0, 70).forEach(([a, b, s]) => { x.fillStyle = `rgba(255,255,255,${.3 + .5 * Math.abs(Math.sin(t / 500 + s * 9))})`; x.fillRect(a * w, b * h, 1.4, 1.4); });
    const T = S.dest[0], c = T ? loc(S, T) : { x: w / 2, y: h / 2 };
    x.strokeStyle = 'rgba(255,90,90,.45)'; x.lineWidth = 1;
    x.beginPath(); x.moveTo(0, c.y); x.lineTo(w, c.y); x.moveTo(c.x, 0); x.lineTo(c.x, h); x.stroke();
    for (let k = 1; k <= 3; k++) { x.beginPath(); x.arc(c.x, c.y, k * 40 + (t / 30) % 40, 0, TAU); x.stroke(); }
  },
  /* 神の宣告：天の金色。上から光の筋が降り注ぐ */
  judgment(S, x, w, h, t) {
    matFill(x, w, h, ['#f6e2a0', '#c99a3c', '#5a3c12']);
    x.globalCompositeOperation = 'lighter'; matRays(x, w / 2, -40, 18, Math.hypot(w, h) * 1.2, 'rgba(255,245,200,.12)', t / 3000);
  },
  /* 奈落の落とし穴：ひび割れた黒い大地。穴のまわりから紫のひびが走る */
  pit(S, x, w, h, t) {
    matFill(x, w, h, ['#1a1420', '#2a1c22', '#0b0810']);
    (S.pits || []).forEach(p => {
      const k = Math.min(1, Math.max(0, (t - p.open) / 700)); if (k <= 0) return;
      const c = loc(S, p), R = Math.hypot(w, h) * .5 * k;
      x.lineCap = 'round';
      for (let i = 0; i < 9; i++) {
        const a0 = p.seed[i] * TAU; let px = c.x, py = c.y;
        x.beginPath(); x.moveTo(px, py);
        for (let j = 1; j <= 6; j++) { const a = a0 + (p.seed[(i * 3 + j) % 22] - .5) * 1.1; px += Math.cos(a) * R / 6; py += Math.sin(a) * R / 6 * .7; x.lineTo(px, py); }
        x.strokeStyle = 'rgba(0,0,0,.75)'; x.lineWidth = 5; x.stroke();
        x.strokeStyle = `rgba(160,107,255,${.35 + .2 * Math.sin(t / 160 + i)})`; x.lineWidth = 1.6; x.stroke();
      }
    });
  },
  /* 神の警告：赤い警報。斜めの縞が点滅する */
  warning(S, x, w, h, t) {
    matFill(x, w, h, ['#3a0808', '#6a1010', '#300606']);
    const on = .35 + .25 * Math.sin(t / 130); x.fillStyle = `rgba(255,70,50,${on})`;
    x.save(); x.rotate(-.5); for (let k = -w; k < w * 2; k += 36) x.fillRect(k + (t / 20) % 36, -h, 16, h * 3); x.restore();
  },
  /* 強欲な壺：深い緑に、金色のきらめき */
  greed(S, x, w, h, t) {
    matFill(x, w, h, ['#0e3b22', '#1f6b3c', '#0b2c1a']);
    S.mat.seed.slice(0, 50).forEach(([a, b, s]) => { const tw = Math.abs(Math.sin(t / 300 + s * 12)); x.fillStyle = `rgba(255,220,110,${.6 * tw})`; x.beginPath(); x.arc(a * w, (b * h - t * .02 * s + h) % h, 1 + 2 * tw, 0, TAU); x.fill(); });
  },
  /* 魔宮の賄賂：宮殿の紫の闇に、金貨がきらめきながら降りそそぐ */
  bribe(S, x, w, h, t) {
    // 先輩 12-03：金貨の感じはなくし、怪しい空気に（暗い紫と沼の緑。薄い霧は手札にもかけるので bribeFog）
    matFill(x, w, h, ['#150d22', '#241a33', '#0b1210']);
    S.mat.seed.slice(0, 18).forEach(([a, b, s], i) => {
      const R = 40 + s * 90, px = ((a * w + t * (.006 + s * .014) * (i % 2 ? 1 : -1)) % (w + R * 2) + w + R * 2) % (w + R * 2) - R, py = b * h + Math.sin(t / 1100 + i) * 12;
      const g = x.createRadialGradient(px, py, 0, px, py, R); g.addColorStop(0, i % 3 ? 'rgba(150,120,190,.22)' : 'rgba(90,160,120,.2)'); g.addColorStop(1, 'rgba(120,100,160,0)'); x.fillStyle = g; x.beginPath(); x.arc(px, py, R, 0, TAU); x.fill();
    });
    const v = x.createRadialGradient(w / 2, h / 2, Math.min(w, h) * .25, w / 2, h / 2, Math.hypot(w, h) * .6); v.addColorStop(0, 'rgba(0,0,0,0)'); v.addColorStop(1, 'rgba(0,0,0,.6)'); x.fillStyle = v; x.fillRect(0, 0, w, h);
  },
  /* 増援：山札から差す金色の朝の光 */
  reinforce(S, x, w, h, t) {
    matFill(x, w, h, ['#3a2a0c', '#7a5a1c', '#2a1e08']);
    const d = S.I.deck ? loc(S, S.I.deck) : { x: w, y: h };
    x.globalCompositeOperation = 'lighter'; matRays(x, d.x, d.y, 14, Math.hypot(w, h) * 1.3, 'rgba(255,215,120,.16)', t / 2000);
  },
  /* 封印の黄金櫃：黄金と、古い文様の格子 */
  sarco(S, x, w, h, t) {
    matFill(x, w, h, ['#4a3208', '#8a6418', '#3a2606'], true);
    x.strokeStyle = 'rgba(255,215,90,.35)'; x.lineWidth = 1.2; const s = 26;
    for (let yy = 0; yy < h + s; yy += s) for (let xx = 0; xx < w + s; xx += s) { x.strokeRect(xx + 4, yy + 4, s - 8, s - 8); if ((xx / s + yy / s) % 2 === 0) { x.beginPath(); x.arc(xx + s / 2, yy + s / 2, 4, 0, TAU); x.stroke(); } }
    x.globalCompositeOperation = 'lighter'; const sw = ((t / 1600) % 1) * (w + h); const g = x.createLinearGradient(sw - 80, 0, sw, h); g.addColorStop(0, 'rgba(255,230,140,0)'); g.addColorStop(.5, 'rgba(255,230,140,.25)'); g.addColorStop(1, 'rgba(255,230,140,0)'); x.fillStyle = g; x.fillRect(0, 0, w, h);
  },
  /* テラ・フォーミング：やわらかい虹と白い光 */
  terra(S, x, w, h, t) {
    // 背景は startTerra の層（演出と一緒に切れないように、ここでは描かない）
  },
  /* おろかな埋葬：夜の黒と、薄い霧 */
  foolish(S, x, w, h, t) {
    matFill(x, w, h, ['rgba(2,3,10,.55)', 'rgba(8,10,20,.45)', 'rgba(2,3,8,.55)']);
    S.mat.seed.slice(0, 16).forEach(([a, b, s], i) => { const R = 50 + s * 80, px = ((a * w + t * (.008 + s * .02)) % (w + R * 2)) - R, py = b * h + Math.sin(t / 900 + i) * 8, g = x.createRadialGradient(px, py, 0, px, py, R); g.addColorStop(0, 'rgba(170,185,220,.13)'); g.addColorStop(1, 'rgba(170,185,220,0)'); x.fillStyle = g; x.fillRect(px - R, py - R, R * 2, R * 2); });
  },
  /* 手札抹殺：ひび割れた暗い地面 */
  erase(S, x, w, h, t) {
    matFill(x, w, h, ['#141018', '#221a2c', '#0a080e']);
    x.strokeStyle = 'rgba(0,0,0,.55)'; x.lineWidth = 1.6;
    for (let i = 0; i < 11; i++) { let px = w / 2, py = h / 2; const a = i / 11 * TAU; x.beginPath(); x.moveTo(px, py); for (let k = 1; k < 9; k++) { const [u, v] = S.mat.seed[(i * 9 + k) % S.mat.seed.length]; px += Math.cos(a + (u - .5) * 1.2) * w * .09; py += Math.sin(a + (v - .5) * 1.2) * h * .07; x.lineTo(px, py); } x.stroke(); }
  },
  /* 手札断殺：墨色の地に、走る刀の筋 */
  sever(S, x, w, h, t) {
    matFill(x, w, h, ['#14161e', '#2a2e3c', '#0c0d12']);
    S.mat.seed.slice(0, 12).forEach(([a, b, s], i) => { const p = (t / (900 + s * 900) + a) % 1; x.save(); x.translate(w * b, h * ((i * .083) % 1)); x.rotate(i % 2 ? .5 : -.5); x.globalAlpha *= Math.sin(p * Math.PI) * .7; x.fillStyle = i % 3 ? '#bfe4ff' : '#ff5a6a'; x.beginPath(); x.moveTo(-90 * p, 0); x.lineTo(0, -1.6); x.lineTo(90 * p, 0); x.lineTo(0, 1.6); x.fill(); x.restore(); });
  },
  /* 次元幽閉：ゆがんだ格子の異次元 */
  prison(S, x, w, h, t) {
    matFill(x, w, h, ['#080414', '#1c0c3a', '#05020c']);
    x.strokeStyle = 'rgba(160,110,255,.35)'; x.lineWidth = 1.2;
    const cx = w / 2, cy = h / 2;
    for (let k = 0; k < 9; k++) { const f = ((k + t / 900) % 9) / 9; x.save(); x.translate(cx, cy); x.rotate(f * 1.4 + t / 5000); x.strokeRect(-w * f * .8, -h * f * .8, w * f * 1.6, h * f * 1.6); x.restore(); }
    for (let k = 0; k < 12; k++) { const a = k / 12 * TAU + t / 5000; x.beginPath(); x.moveTo(cx, cy); x.lineTo(cx + Math.cos(a) * w, cy + Math.sin(a) * h); x.stroke(); }
  },
  /* ディメンション・マジック：血のような赤と闇の紫、回る魔法陣 */
  dimmagic(S, x, w, h, t) {
    matFill(x, w, h, ['#16040e', '#2e0a26', '#0a0210']);
    x.save(); x.translate(w / 2, h / 2); x.rotate(t / 2600); x.strokeStyle = 'rgba(200,90,140,.4)'; x.lineWidth = 2; const R = Math.min(w, h) * .4; for (const r of [1, .78, .4]) { x.beginPath(); x.arc(0, 0, R * r, 0, TAU); x.stroke(); } for (let i = 0; i < 12; i++) { x.rotate(TAU / 12); x.strokeRect(R * .83, -4, 8, 8); } x.restore();
  },
  /* 死者蘇生：天の光。淡い金と水色の光の粒が昇っていく */
  revive(S, x, w, h, t) {
    matFill(x, w, h, ['#e9f3ff', '#9fc7e8', '#5a7fa8']);
    x.globalCompositeOperation = 'lighter';
    S.mat.seed.slice(0, 60).forEach(([a, b, s]) => { const py = (b * h - t * (.03 + s * .05) + h * 4) % h; x.fillStyle = s > .5 ? 'rgba(255,242,176,.7)' : 'rgba(255,255,255,.7)'; x.beginPath(); x.arc(a * w + Math.sin(t / 500 + s * 7) * 6, py, 1.2 + s * 2, 0, TAU); x.fill(); });
    const L = S.I.land ? loc(S, S.I.land) : { x: w / 2, y: h / 2 }; for (let k = 0; k < 3; k++) { x.strokeStyle = `rgba(255,242,176,${.35 - k * .1})`; x.lineWidth = 2; x.beginPath(); x.ellipse(L.x, L.y, 40 + k * 30 + (t / 20) % 30, (40 + k * 30 + (t / 20) % 30) * .5, 0, 0, TAU); x.stroke(); }
  },
  /* 早すぎた埋葬：土の色と、ひび割れ */
  burial(S, x, w, h, t) {
    matFill(x, w, h, ['#3a2614', '#5e3e22', '#2a1a0c']);
    x.strokeStyle = 'rgba(20,10,4,.6)'; x.lineWidth = 2;
    S.mat.seed.slice(0, 12).forEach(([a, b, s]) => { let px = a * w, py = b * h; x.beginPath(); x.moveTo(px, py); for (let k = 0; k < 5; k++) { px += (Math.random() < 2 ? (s - .5) * 40 + (k % 2 ? 14 : -14) : 0); py += 12; x.lineTo(px, py); } x.stroke(); });
  },
  /* リビングデッドの呼び声：暗い緑の霧が漂う */
  call(S, x, w, h, t) {
    matFill(x, w, h, ['#0a1a12', '#163a26', '#08140c']);
    S.mat.seed.slice(0, 16).forEach(([a, b, s]) => { const px = (a * w + t * .02 * (s - .5) * 4 + w) % w, py = (b * h - t * .015 + h) % h, r = 40 + s * 60; const g = x.createRadialGradient(px, py, 0, px, py, r); g.addColorStop(0, 'rgba(141,255,184,.18)'); g.addColorStop(1, 'rgba(141,255,184,0)'); x.fillStyle = g; x.fillRect(px - r, py - r, r * 2, r * 2); });
  },
  /* 超融合：七色の渦 */
  superfusion(S, x, w, h, t) {
    matFill(x, w, h, ['#1a0f2e', '#2c1a4a', '#140a24']);
    x.globalCompositeOperation = 'lighter';
    for (let v = 0; v < 6; v++) { x.strokeStyle = `hsla(${v * 60 + t / 10},90%,65%,.28)`; x.lineWidth = 6; x.beginPath(); for (let a2 = 0; a2 < TAU * 2.4; a2 += .12) { const r = 8 + a2 * 18, xx = w / 2 + Math.cos(a2 - t / 300 + v) * r, yy = h / 2 + Math.sin(a2 - t / 300 + v) * r * .6; a2 ? x.lineTo(xx, yy) : x.moveTo(xx, yy); } x.stroke(); }
  },
  /* 未来融合：紫に、時計の目盛りが回る */
  future(S, x, w, h, t) {
    matFill(x, w, h, ['#1e1238', '#3a2468', '#160c2a']);
    x.strokeStyle = 'rgba(201,167,255,.35)'; x.lineWidth = 2;
    for (let k = 1; k <= 3; k++) { const R = k * Math.min(w, h) * .16; x.beginPath(); x.arc(w / 2, h / 2, R, 0, TAU); x.stroke(); for (let i = 0; i < 12; i++) { const a = i / 12 * TAU + (k % 2 ? 1 : -1) * t / (2000 * k); x.beginPath(); x.moveTo(w / 2 + Math.cos(a) * (R - 6), h / 2 + Math.sin(a) * (R - 6)); x.lineTo(w / 2 + Math.cos(a) * R, h / 2 + Math.sin(a) * R); x.stroke(); } }
  },
  /* 洗脳：紫の念波が、相手のモンスターから広がる */
  brain(S, x, w, h, t) {
    matFill(x, w, h, ['#24103a', '#3e1c62', '#1a0a2c']);
    const T = S.I.target && S.I.target.rect ? { x: S.I.target.rect.left + S.I.target.rect.width / 2 - S.mat.ox, y: S.I.target.rect.top + S.I.target.rect.height / 2 - S.mat.oy } : { x: w / 2, y: h / 3 };
    for (let k = 0; k < 7; k++) { const r = ((t / 6 + k * 50) % 350); x.strokeStyle = `rgba(192,139,255,${.4 * (1 - r / 350)})`; x.lineWidth = 3; x.beginPath(); x.ellipse(T.x, T.y, r, r * .6, 0, 0, TAU); x.stroke(); }
  },
  /* 光の護封剣：白金の光と、降り注ぐ光の線 */
  swords(S, x, w, h, t) {
    matFill(x, w, h, ['#fff6d8', '#e2c97a', '#8a6a24']);
    x.strokeStyle = 'rgba(255,255,255,.7)'; x.lineWidth = 2;
    S.mat.seed.slice(0, 30).forEach(([a, b, s]) => { const py = (b * h + t * (.1 + s * .15)) % (h + 40) - 40; x.beginPath(); x.moveTo(a * w, py); x.lineTo(a * w, py + 18 + s * 20); x.stroke(); });
  },
  /* 王宮のお触れ：羊皮紙と、朱の文字の行 */
  decree(S, x, w, h, t) {
    matFill(x, w, h, ['#f1e2bc', '#d9c08a', '#b8995a']);
    x.strokeStyle = 'rgba(120,80,30,.35)'; x.lineWidth = 2;
    for (let yy = 14; yy < h; yy += 16) { x.beginPath(); for (let xx = 10; xx < w - 10; xx += 18) { x.moveTo(xx, yy); x.lineTo(xx + 10 + (xx * 7 % 5), yy); } x.stroke(); }
    x.fillStyle = 'rgba(196,38,46,.25)'; x.beginPath(); x.arc(w * .82, h * .8, 28 + 3 * Math.sin(t / 300), 0, TAU); x.fill();
  },
  /* スキルドレイン：色の抜けた灰色に、紫の流れが発動したカードへ吸い込まれる */
  drain(S, x, w, h, t) {
    matFill(x, w, h, ['#3a3c44', '#5a5c66', '#2c2e34']);
    const c = loc(S, S.self);
    x.globalCompositeOperation = 'lighter';
    S.mat.seed.slice(0, 50).forEach(([a, b, s]) => { const f = ((t / 1800) * (.6 + s) + a) % 1, sx = b * w, sy = s * h, px = sx + (c.x - sx) * f, py = sy + (c.y - sy) * f; x.fillStyle = `rgba(180,92,255,${.6 * (1 - f)})`; x.beginPath(); x.arc(px, py, 1.6, 0, TAU); x.fill(); });
  },
});

/** 当たった瞬間を、画面の外へ知らせる（演出DEMOの「なにっ！？」が待つ）。演出の時計で進むので、遅い端末でも絵と合う */
function fxHit(S) { window.dispatchEvent(new CustomEvent('fx-hit', { detail: { key: S.I.key } })); }
/* ---------- 1コマ進める ---------- */
function tick(S, now) {
  const dt = Math.min(32, now - (S.last || now)) * S.speed; S.last = now;
  if (S.freeze > 0) { S.freeze -= dt; draw(S); return; }
  S.t += dt; const t = S.t;
  // 処理の中で予約し直した分も失わないように、先に取り出してから実行する
  const due = S.ev.filter(e => t >= e[0]); S.ev = S.ev.filter(e => t < e[0]); due.forEach(e => e[1]());
  const hs = S.hooks; S.hooks = []; const keep = hs.filter(f => f(t)); S.hooks = keep.concat(S.hooks);
  const D = S.dome;
  if (D && D.t0 != null) {
    D.v = D.fade ? Math.max(0, 1 - (t - D.fade) / 700) : Math.min(1, (t - D.t0) / 800);
    if (t - D.t0 < 900) for (let i = 0; i < 6; i++) { const u = Math.random(), pt = domePt(D, u), k = Math.min(1, (t - D.t0) / 800); P(S, { x: D.cx + (pt.x - D.cx) * k, y: D.cy + (pt.y - D.cy) * k, vx: (pt.x - D.cx) * .01, vy: S.dir * (1 + Math.random()), life: 30, sz: 2.4 * S.U, c: Math.random() < .5 ? '#ffffff' : '#bfe6ff' }); }
    if (S.beam && S.att) { const hp = domePt(D, D.hitU), A = S.att; for (let j = 0; j < 10; j++) { const u = Math.random(); P(S, { x: A.x + (hp.x - A.x) * u, y: A.y + (hp.y - A.y) * u, vx: (Math.random() - .5) * 2, vy: (Math.random() - .5) * 2, life: 14, sz: 3 * S.U, c: '#ffb05a' }); } }
    if (S.refl && D.hit) S.dest.forEach(c => { if (c.a <= 0) return; for (let j = 0; j < 4; j++) { const u = Math.random(); P(S, { x: D.hit.x + (c.x - D.hit.x) * u, y: D.hit.y + (c.y - D.hit.y) * u, vx: (Math.random() - .5) * 2, vy: (Math.random() - .5) * 2, life: 12, sz: 2.6 * S.U, c: Math.random() < .5 ? '#ffffff' : '#bfe6ff' }); } });
  }
  if (S.drain) (S.I.mons || []).forEach(m => { if (!m.rect || Math.random() > .5) return; const x = m.rect.left + m.rect.width / 2 + (Math.random() - .5) * 40, y = m.rect.top + m.rect.height / 2 + (Math.random() - .5) * 50; P(S, { x, y, vx: (S.self.x - x) * .03, vy: (S.self.y - y) * .03, life: 40, sz: 2.6 * S.U, c: '#b45cff', drag: 1 }); });
  S.parts.forEach(p => {
    if (p.orbit) { const o = p.orbit; o.a += o.sp; o.d *= o.decay ?? .93; p.x = o.cx + Math.cos(o.a) * o.d; p.y = o.cy + Math.sin(o.a) * o.d * .6; }
    else { p.x += p.vx; p.y += p.vy; p.vx *= p.drag; p.vy = p.vy * p.drag + p.grav; }
    if (p.k === 'smoke') p.sz *= 1.02; p.life--;
  });
  S.parts = S.parts.filter(p => p.life > 0);
  S.shards.forEach(s => { s.x += s.vx; s.y += s.vy; s.vy += .3; s.rot += s.vr; s.a -= .016; }); S.shards = S.shards.filter(s => s.a > 0);
  S.rings.forEach(r => { r.r += r.v; r.v *= .96; r.a *= .94; }); S.rings = S.rings.filter(r => r.a > .03);
  S.shake *= .85; S.flash *= .82; S.invert *= .5; S.chroma *= .88;
  if (t > S.end - 500) S.dark *= .975; // 明るく戻るのは、ゆっくり
  draw(S);
}

/* ---------- 描く ---------- */
function glow(x, y, r, c, a) { ctx.globalAlpha = Math.max(0, Math.min(1, a)); ctx.drawImage(spr(c), x - r, y - r, r * 2, r * 2); ctx.globalAlpha = 1; }
function glowH(x, y, r, h, a) { ctx.globalAlpha = Math.max(0, Math.min(1, a)); ctx.drawImage(hspr(h), x - r, y - r, r * 2, r * 2); ctx.globalAlpha = 1; }
function bolt(x0, y0, x1, y1, c, w, al, fork) {
  const pts = [[x0, y0]], n = 10;
  for (let i = 1; i < n; i++) { const u = i / n; pts.push([x0 + (x1 - x0) * u + (Math.random() - .5) * 34, y0 + (y1 - y0) * u + (Math.random() - .5) * 12]); }
  pts.push([x1, y1]); ctx.lineCap = 'round';
  [[w * 4, .22], [w * 1.6, .6], [w * .6, 1]].forEach((l, i) => { ctx.strokeStyle = i === 2 ? '#fff' : c; ctx.globalAlpha = al * l[1]; ctx.lineWidth = l[0]; ctx.beginPath(); pts.forEach((p, j) => (j ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1]))); ctx.stroke(); });
  if (fork) for (let f = 0; f < 3; f++) { const s = pts[2 + ((Math.random() * 6) | 0)]; ctx.lineWidth = 1.5; ctx.strokeStyle = c; ctx.globalAlpha = al * .8; ctx.beginPath(); ctx.moveTo(s[0], s[1]); let fx = s[0], fy = s[1]; for (let k = 0; k < 4; k++) { fx += (Math.random() - .5) * 40; fy += 12 + Math.random() * 12; ctx.lineTo(fx, fy); } ctx.stroke(); }
  ctx.globalAlpha = 1;
}
/** 死者蘇生の印：ゆっくり回るアンク（生命の印）と、文字の刻まれた二重の光の輪 */
function ankhPath(s) {
  ctx.beginPath(); ctx.ellipse(0, -34 * s, 13 * s, 17 * s, 0, 0, TAU);
  ctx.moveTo(0, -17 * s); ctx.lineTo(0, 46 * s); ctx.moveTo(-26 * s, -8 * s); ctx.lineTo(26 * s, -8 * s);
}
function drawSigil(S, sg, t, U) {
  const e = t - sg.t, fin = Math.min(1, e / 600), fl = sg.flare ? Math.max(0, 1 - (t - sg.flare) / 700) : 0;
  const out = sg.flare ? Math.max(0, 1 - Math.max(0, t - sg.flare - 300) / 450) : 1, al = fin * out, s = U * (.75 + .25 * ease(fin)) * (1 + .15 * fl);
  ctx.save(); ctx.translate(sg.x, sg.y + Math.sin(e / 400) * 4 * U);
  // 文字の刻まれた二重の輪（傾けて回す）
  ctx.save(); ctx.scale(1, .42);
  for (let k = 0; k < 2; k++) {
    const R = (78 + k * 18) * U, rot = (k ? -1 : 1) * e / (k ? 1500 : 1100);
    ctx.strokeStyle = hsl(195 + k * 25, 80, .55 * al); ctx.lineWidth = 2 * U; ctx.beginPath(); ctx.arc(0, 0, R, 0, TAU); ctx.stroke();
    for (let j = 0; j < 16; j++) { const a = rot + j / 16 * TAU; ctx.fillStyle = hsl(45 + k * 150, 90, .8 * al); ctx.fillRect(Math.cos(a) * R - 2 * U, Math.sin(a) * R - 2 * U, 4 * U, 4 * U); }
  }
  ctx.restore();
  glow(0, 0, (90 + 60 * fl) * U, '#9fe6ff', .35 * al); glow(0, -10 * U, (50 + 40 * fl) * U, '#fff2b0', .55 * al);
  // 回る印：横幅を cos で縮めて、ゆっくり回転しているように見せる
  const sx = Math.max(.12, Math.abs(Math.cos(e / 900)));
  ctx.scale(sx, 1);
  [[14, .22, '#9fe6ff'], [8, .45, '#fff2b0'], [3.2, 1, '#ffffff']].forEach(l => { ctx.strokeStyle = l[2]; ctx.globalAlpha = l[1] * al * (1 + fl); ctx.lineWidth = l[0] * U / Math.max(.35, sx) * .6 + l[0] * U * .4; ctx.lineCap = 'round'; ankhPath(s); ctx.stroke(); });
  ctx.globalAlpha = 1; ctx.restore();
}
/** 両断されたカードの片方（half：-1 上、1 下）。斜めに切る */
function halfImg(img, half) {
  const o = document.createElement('canvas'); o.width = img.width; o.height = img.height;
  const x = o.getContext('2d'), w = o.width, h = o.height;
  x.beginPath(); x.moveTo(0, h * .58); x.lineTo(w, h * .42); x.lineTo(w, half < 0 ? 0 : h); x.lineTo(0, half < 0 ? 0 : h); x.closePath(); x.clip(); x.drawImage(img, 0, 0);
  return o;
}
function drawCard(c) {
  if (c.a <= 0 || !c.img) return;
  ctx.save(); ctx.translate(c.x, c.y); ctx.rotate((c.rot || 0) + (c.base || 0)); ctx.scale(c.s * c.flip, c.s * c.sy); ctx.globalAlpha = Math.max(0, Math.min(1, c.a));
  if (c.glow) { ctx.shadowColor = c.gc; ctx.shadowBlur = 22; }
  ctx.drawImage(c.img, -c.w / 2, -c.h / 2, c.w, c.h); ctx.restore();
}
/* ---------- 奈落の落とし穴 ---------- */
/** 関係ないモンスターの場所を抜いて描く（そのカードの後ろを通るように見える）。奈落の時だけ */
function pitKeep(S, f) {
  if (!S.keep || !S.keep.length) { f(); return; }
  ctx.save();
  // 抜く場所は画面のゆれに合わせない（本物のカードはゆれない）。盤面が動いた分（No.34）だけずらす
  const m = ctx.getTransform(), dpr = cv.width / (W || 1), b = S.boardEl && S.boardEl.isConnected ? S.boardEl.getBoundingClientRect() : null;
  ctx.setTransform(dpr, 0, 0, dpr, b && b.width ? (b.left - S.B.left) * dpr : 0, b && b.width ? (b.top - S.B.top) * dpr : 0);
  ctx.beginPath(); ctx.rect(-200, -200, W + 400, H + 400);
  S.keep.forEach(q => ctx.rect(q.left - 1, q.top - 1, q.width + 2, q.height + 2));
  ctx.clip('evenodd'); ctx.setTransform(m);
  f(); ctx.restore();
}
const PIT_RY = .46; // 穴の平たさ（たて÷よこ）
/** 落ちるカードが見える範囲：穴のふちより上と、穴の中（手前のふちより下は、地面に隠れる） */
function pitClip(p) {
  if (p.r <= 0 || p.c.s >= 1 && p.c.y <= p.y0 + 1) return; // 落ち始めるまでは全部見せる
  const R = p.R * Math.max(p.r, .01);
  ctx.beginPath(); ctx.moveTo(p.x - p.w * 1.2, -100); ctx.lineTo(p.x + p.w * 1.2, -100); ctx.lineTo(p.x + p.w * 1.2, p.y); ctx.lineTo(p.x + R, p.y);
  ctx.ellipse(p.x, p.y, R, R * PIT_RY, 0, 0, Math.PI); ctx.lineTo(p.x - p.w * 1.2, p.y); ctx.closePath(); ctx.clip();
}
/** 穴の奥：内側へ行くほど暗い段が重なり、真ん中は何も見えない黒 */
function drawPit(p, t, U) {
  if (p.r <= 0) return;
  const R = p.R * p.r;
  ctx.save(); ctx.translate(p.x, p.y);
  ctx.fillStyle = 'rgba(0,0,0,.55)'; ctx.beginPath(); ctx.ellipse(0, 0, R * 1.08, R * PIT_RY * 1.12, 0, 0, TAU); ctx.fill();
  // ふち：ぎざぎざに割れた地面
  ctx.beginPath(); for (let i = 0; i <= 22; i++) { const a = i / 22 * TAU, j = 1 + (p.seed[i % 22] - .5) * .12; ctx.lineTo(Math.cos(a) * R * j, Math.sin(a) * R * PIT_RY * j); } ctx.closePath();
  ctx.fillStyle = '#4a3638'; ctx.fill(); ctx.save(); ctx.clip();
  ['#2a1b26', '#1c1120', '#110a18', '#08040c', '#000000'].forEach((c, k) => { ctx.fillStyle = c; ctx.beginPath(); ctx.ellipse(0, R * PIT_RY * .05 * k, R * (.95 - k * .15), R * PIT_RY * (.95 - k * .15), 0, 0, TAU); ctx.fill(); });
  // 落ちていく紫のもや
  ctx.globalCompositeOperation = 'lighter';
  for (let k = 0; k < 3; k++) { const f = (t / 900 + k / 3) % 1; ctx.strokeStyle = `rgba(140,90,255,${.35 * (1 - f)})`; ctx.lineWidth = 2 * U; ctx.beginPath(); ctx.ellipse(0, 0, R * (1 - f), R * PIT_RY * (1 - f), 0, 0, TAU); ctx.stroke(); }
  ctx.restore();
  ctx.strokeStyle = 'rgba(190,140,255,.9)'; ctx.lineWidth = 1.8 * U; ctx.stroke();
  ctx.restore();
}
/** 手前：穴から伸びて巻きつく影の手と、最後の「除外」の裂け目 */
function drawPitFront(p, t, U) {
  const c = p.c, R = p.R * p.r;
  if (R > 1 && t >= p.grip - 150 && !p.close) {
    const k = Math.min(1, (t - p.grip + 150) / 350), sink = Math.min(1, Math.max(0, (t - p.fall) / 850)), up = p.h * .62 * k * (1 - sink);
    ctx.save(); ctx.lineCap = 'round';
    for (let i = 0; i < 4; i++) {
      const s = (i - 1.5) / 1.5, x0 = p.x + s * R * .72, y0 = p.y + R * PIT_RY * .35 * Math.sqrt(1 - Math.min(1, s * s * .6)), w = Math.sin(t / 110 + i * 1.7) * 7 * U, top = y0 - up * (.62 + .38 * p.seed[i]);
      const x1 = p.x + s * p.w * .4 + w;
      [['rgba(12,4,24,.92)', 4.2], ['rgba(140,90,240,.6)', 1]].forEach(([col, lw]) => { ctx.strokeStyle = col; ctx.lineWidth = lw * U; ctx.beginPath(); ctx.moveTo(x0, y0); ctx.bezierCurveTo(x0 + w * 1.4, y0 - up * .35, x1 - w * 1.6, y0 - up * .6, x1, top); ctx.stroke(); });
      // 指先
      ctx.strokeStyle = 'rgba(12,4,24,.9)'; ctx.lineWidth = 2 * U;
      for (let f = -1; f <= 1; f++) { ctx.beginPath(); ctx.moveTo(x1, top); ctx.lineTo(x1 + (f * 5 - s * 4) * U * k, top - 7 * U * k * (1 - sink)); ctx.stroke(); }
    }
    ctx.restore();
  }
  if (p.rift) {
    // 閉じた穴の上に開く、横長の異次元の裂け目と「除外」の文字
    const e = t - p.rift, k = Math.min(1, e / 180), fo = Math.max(0, Math.min(1, (1250 - e) / 350)); if (fo <= 0) return;
    ctx.save(); ctx.translate(p.x, p.y0); ctx.globalAlpha = fo;
    ctx.globalCompositeOperation = 'lighter'; glow(0, 0, p.w * .75, '#a06bff', .7 * fo * k); ctx.globalAlpha = fo;
    const L = p.w * .62 * k, hh = (5 + 2 * Math.sin(e / 60)) * U;
    ctx.fillStyle = '#e9dcff'; ctx.beginPath(); ctx.moveTo(-L, 0); ctx.quadraticCurveTo(0, -hh * 2, L, 0); ctx.quadraticCurveTo(0, hh * 2, -L, 0); ctx.fill();
    ctx.globalCompositeOperation = 'source-over';
    const fs = Math.max(13, Math.min(p.w * .34, 24 * U)), z = 1 + .5 * (1 - k);
    ctx.scale(z, z); ctx.font = `700 ${fs}px ${FONT}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.lineJoin = 'round';
    ctx.lineWidth = 5 * U; ctx.strokeStyle = 'rgba(24,8,48,.95)'; ctx.strokeText('除外', 0, 0); ctx.fillStyle = '#ffffff'; ctx.fillText('除外', 0, 0);
    ctx.restore();
  }
}
const FONT = '"Zen Kaku Gothic New","Hiragino Sans","Yu Gothic",sans-serif'; // 12-12：対戦画面の字をそろえる（DESIGN.md）
function draw(S) {
  const t = S.t, B = S.B, U = S.U;
  ctx.save(); ctx.clearRect(-50, -50, W + 100, H + 100);
  ctx.translate((Math.random() - .5) * S.shake, (Math.random() - .5) * S.shake);
  // No.34（ボスの報告：神の宣告の演出でカードがずれた）：場所は始めに測った盤面（S.B）が基準。演出の途中で盤面が動いたら、その分だけ全体をずらす
  { const br = S.boardEl && S.boardEl.isConnected ? S.boardEl.getBoundingClientRect() : null; if (br && br.width) ctx.translate(br.left - B.left, br.top - B.top); }
  if (S.dark > .01) { ctx.fillStyle = `rgba(0,0,0,${S.dark * .65})`; ctx.beginPath(); ctx.rect(-50, -50, W + 100, H + 100); if (S.mat && matAlpha(S) > .5) rr(ctx, S.mat.ox, S.mat.oy, S.mat.w, S.mat.h, 14); ctx.fill('evenodd'); }
  if (S.storm || S.rain) { ctx.strokeStyle = 'rgba(180,200,230,.35)'; ctx.lineWidth = 1; for (let i = 0; i < 60; i++) { const rx = (i * 53 + t * .9) % (W + 40) - 20, ry = (i * 97 + t * 1.6) % H; ctx.beginPath(); ctx.moveTo(rx, ry); ctx.lineTo(rx - 6, ry + 16); ctx.stroke(); } }
  if (S.crack) { const k = Math.min(1, (t - S.crack.t) / 300); ctx.strokeStyle = 'rgba(30,15,5,.85)'; ctx.lineWidth = 2.5; for (let i = 0; i < 8; i++) { const a = i / 8 * TAU; ctx.beginPath(); ctx.moveTo(S.crack.x, S.crack.y); ctx.lineTo(S.crack.x + Math.cos(a) * 70 * U * k, S.crack.y + Math.sin(a) * 22 * U * k); ctx.stroke(); } }
  // 色を変えたカード（洗脳・スキルドレイン・お触れ）
  S.tints.forEach(g => {
    const k = Math.min(1, (t - g.t) / 300), r = g.r; ctx.fillStyle = hexA(g.c, .45 * k); rr(ctx, r.left, r.top, r.width, r.height, 5); ctx.fill();
    if (g.chain) { ctx.strokeStyle = `rgba(200,200,210,${k})`; ctx.lineWidth = 3; ctx.setLineDash([6, 4]); ctx.beginPath(); ctx.moveTo(r.left, r.top); ctx.lineTo(r.left + r.width, r.top + r.height); ctx.moveTo(r.left + r.width, r.top); ctx.lineTo(r.left, r.top + r.height); ctx.stroke(); ctx.setLineDash([]); }
  });
  // ブラック・ホール：何も映さない黒い中心と、まわりの光のゆがみ
  if (S.hole && S.hole.r > 1) {
    const h = S.hole, g = ctx.createRadialGradient(h.x, h.y, 0, h.x, h.y, h.r * 1.6);
    g.addColorStop(0, 'rgba(0,0,0,1)'); g.addColorStop(.62, 'rgba(0,0,0,1)'); g.addColorStop(.8, 'rgba(40,0,60,.85)'); g.addColorStop(1, 'rgba(40,0,60,0)');
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(h.x, h.y, h.r * 1.6, 0, TAU); ctx.fill();
  }
  (S.floor || []).forEach(f => f(ctx, t));
  pitKeep(S, () => {
  (S.pits || []).forEach(p => drawPit(p, t, U));
  S.cards.forEach(c => { if (c.pit) { ctx.save(); pitClip(c.pit); } drawCard(c); if (c.burn && c.a > 0) { ctx.save(); ctx.translate(c.x, c.y); ctx.rotate((c.rot || 0) + (c.base || 0)); ctx.scale(c.s, c.s * c.sy); ctx.globalAlpha = Math.min(.85, c.burn) * c.a; ctx.fillStyle = '#1a0628'; ctx.fillRect(-c.w / 2, -c.h / 2, c.w, c.h); ctx.restore(); } if (c.pit) ctx.restore(); });
  (S.pits || []).forEach(p => drawPitFront(p, t, U));
  });
  if (S.surge) {
    const w = S.surge, up = w.up, sgn = up ? -1 : 1, fa = w.fade !== null ? Math.max(0, 1 - (t - w.fade) / 600) : 1;
    const L0 = B.left, R0 = B.right, band = 240 * U, back = w.front - sgn * band;
    // 盤面の中だけに描く
    ctx.save(); rr(ctx, B.left, B.top, B.right - B.left, B.bottom - B.top, 16); ctx.clip();
    // 波の帯：先が濃く、後ろほど透ける
    const g = ctx.createLinearGradient(0, w.front, 0, back);
    g.addColorStop(0, 'rgba(11,37,71,.92)'); g.addColorStop(.45, 'rgba(16,70,120,.6)'); g.addColorStop(1, 'rgba(16,70,120,0)');
    ctx.globalAlpha = fa; ctx.fillStyle = g; ctx.fillRect(L0, Math.min(w.front, back), R0 - L0, band);
    // 炎の舌のような波頭：幅・高さ・傾きがばらばらで、先が揺らぐ。明るい層ほど前へ伸びる
    w.layers = w.layers || [[0, '#d8f8ff', .95, 58], [12, '#5cc8f0', .95, 48], [26, '#1f7fbf', 1, 38], [40, '#0d3466', 1, 28]].map(([off, col, al, tall], li) => {
      const sp = []; let x = L0 - 20;
      while (x < R0 + 20) { const ww = (10 + Math.random() * 18) * U; sp.push({ x, w: ww, h: tall * (.45 + Math.random() * .75), ph: Math.random() * TAU, lean: (Math.random() - .5) * 1.2 }); x += ww * (.55 + Math.random() * .35); }
      return { off, col, al, sp };
    });
    w.layers.forEach((ly, li) => {
      const fy = w.front - sgn * ly.off * U;
      ctx.beginPath(); ctx.moveTo(L0 - 30, fy - sgn * 20 * U);
      ly.sp.forEach(q => {
        const flick = .75 + .25 * Math.sin(t / 55 + q.ph), h = q.h * U * flick, lean = (q.lean + .35 * Math.sin(t / 80 + q.ph)) * q.w;
        ctx.lineTo(q.x, fy);
        ctx.quadraticCurveTo(q.x + q.w * .2, fy + sgn * h * .65, q.x + q.w * .5 + lean, fy + sgn * h);
        ctx.quadraticCurveTo(q.x + q.w * .78 + lean * .3, fy + sgn * h * .3, q.x + q.w, fy);
      });
      ctx.lineTo(R0 + 30, fy - sgn * 20 * U); ctx.lineTo(R0 + 30, fy - sgn * 40 * U); ctx.lineTo(L0 - 30, fy - sgn * 40 * U); ctx.closePath();
      ctx.globalAlpha = fa * ly.al; ctx.fillStyle = ly.col; ctx.fill();
      if (li === 0) { ctx.strokeStyle = 'rgba(255,255,255,.95)'; ctx.lineWidth = 1.6 * U; ctx.stroke(); }
    });
    // うねる筋（水の中の流れ）
    ctx.globalAlpha = fa * .4; ctx.strokeStyle = '#bff3ff'; ctx.lineWidth = 1.4 * U;
    for (let k = 0; k < 5; k++) { const yy = w.front - sgn * (55 + k * 36) * U; ctx.beginPath(); for (let x = L0; x <= R0; x += 10) ctx.lineTo(x, yy + Math.sin(x / 22 + t / 50 + k) * 5 * U); ctx.stroke(); }
    ctx.restore();
  }
  S.shards.forEach(s => {
    ctx.save(); ctx.translate(s.x, s.y); ctx.rotate(s.rot); ctx.globalAlpha = Math.max(0, s.a);
    ctx.beginPath(); s.pts.forEach((p, i) => (i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1]))); ctx.closePath();
    ctx.save(); ctx.clip(); ctx.drawImage(s.c.img, -s.c.w / 2, -s.c.h / 2, s.c.w, s.c.h); ctx.restore();
    ctx.strokeStyle = s.hue != null ? hsl(s.hue, 70, .95) : hexA(s.col, .95); ctx.lineWidth = 1.2; ctx.stroke(); ctx.restore();
  });
  S.parts.forEach(p => { if (p.k !== 'smoke') return; ctx.globalAlpha = Math.min(.8, p.life / p.max); ctx.drawImage(smoke(), p.x - p.sz, p.y - p.sz, p.sz * 2, p.sz * 2); });
  ctx.globalAlpha = 1;
  // 壺と黄金の櫃（光を足し合わせない普通の絵）
  if (S.pot) {
    const p = S.pot, k = Math.min(1, (t - p.t) / 350), z = U * 1.4; ctx.save(); ctx.translate(p.x, p.y + 30 * (1 - k)); ctx.scale(k * z, k * z);
    ctx.fillStyle = hexA(p.c, .92); ctx.strokeStyle = '#2c3244'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(-18, -30); ctx.quadraticCurveTo(-34, -6, -30, 16); ctx.quadraticCurveTo(-24, 34, 0, 34); ctx.quadraticCurveTo(24, 34, 30, 16); ctx.quadraticCurveTo(34, -6, 18, -30); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#2c3244'; ctx.fillRect(-22, -36, 44, 7);
    ctx.fillStyle = 'rgba(255,255,255,.35)'; ctx.beginPath(); ctx.ellipse(-12, -4, 4, 12, -.3, 0, TAU); ctx.fill();
    ctx.restore();
  }
  if (S.chest) {
    // 真上から見た櫃。蓋が横へ滑って、真っ黒な中が現れる
    const ch = S.chest, k = Math.min(1, (t - ch.t) / 300), o = ease(Math.max(0, Math.min(1, (t - ch.t - 350) / 600))), z = U * 1.15 * (.6 + .4 * ease(k)), [base, lid] = chestArt();
    ctx.save(); ctx.translate(ch.x, ch.y); ctx.scale(z, z); ctx.globalAlpha = k;
    if (base.complete && base.naturalWidth) ctx.drawImage(base, -CHEST_W / 2, -CHEST_H / 2, CHEST_W, CHEST_H);
    if (lid.complete && lid.naturalWidth) ctx.drawImage(lid, -CHEST_W / 2 + CHEST_SLIDE * o, -CHEST_H / 2, CHEST_W, CHEST_H);
    ctx.restore();
  }
  (S.over || []).forEach(f => f(ctx, t));
  // 魔宮の賄賂：金貨（ポーカーチップのように回りながら飛ぶ。ふちに白い目印）
  (S.coins || []).forEach(c => {
    if (c.a <= 0) return;
    const r = 15 * U, sq = Math.max(.18, Math.abs(Math.cos(c.spin)));
    ctx.save(); ctx.translate(c.x, c.y); ctx.rotate(c.rot); ctx.scale(1, sq); ctx.globalAlpha = Math.max(0, c.a);
    ctx.fillStyle = '#8a5f0e'; ctx.beginPath(); ctx.arc(0, 3 * U, r, 0, TAU); ctx.fill();
    ctx.fillStyle = '#ffd75a'; ctx.strokeStyle = '#7a5410'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(0, 0, r, 0, TAU); ctx.fill(); ctx.stroke();
    ctx.strokeStyle = '#fff8dc'; ctx.lineWidth = 3.5 * U; for (let k = 0; k < 6; k++) { ctx.beginPath(); ctx.arc(0, 0, r - 2.4 * U, k / 6 * TAU, k / 6 * TAU + .38); ctx.stroke(); }
    ctx.strokeStyle = '#b8860b'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(0, 0, r * .6, 0, TAU); ctx.stroke();
    ctx.restore();
  });
  if (S.scroll) {
    const k2 = Math.min(1, (t - S.scroll.t) / 600), sw = 200 * U, sh = 130 * U, y0 = B.cy - sh / 2;
    ctx.fillStyle = '#f3e6c4'; ctx.strokeStyle = '#8a6a1a'; ctx.lineWidth = 2; ctx.fillRect(B.cx - sw / 2 * k2, y0, sw * k2, sh); ctx.strokeRect(B.cx - sw / 2 * k2, y0, sw * k2, sh);
    if (k2 > .9) { ctx.fillStyle = '#5a3a10'; ctx.textAlign = 'center'; ctx.font = `700 ${17 * U}px ${FONT}`; ctx.fillText('お触れ', B.cx, y0 + 34 * U); ctx.font = `${12 * U}px ${FONT}`; ctx.fillText('罠の効果を禁ずる', B.cx, y0 + 62 * U); ctx.textAlign = 'left'; }
    if (S.seal) { const k3 = Math.min(1, (t - S.seal.t) / 200); ctx.fillStyle = `rgba(196,38,46,${k3})`; ctx.beginPath(); ctx.arc(B.cx + 55 * U, y0 + sh - 28 * U, 20 * U * (2 - k3), 0, TAU); ctx.fill(); ctx.fillStyle = '#fff'; ctx.font = `700 ${14 * U}px ${FONT}`; ctx.textAlign = 'center'; ctx.fillText('令', B.cx + 55 * U, y0 + sh - 23 * U); ctx.textAlign = 'left'; }
  }
  if (S.counter) { const c = S.counter; ctx.fillStyle = '#ffe08a'; ctx.beginPath(); ctx.arc(c.x, c.y, 13 * U, 0, TAU); ctx.fill(); ctx.fillStyle = '#1d1405'; ctx.font = `700 ${15 * U}px ${FONT}`; ctx.textAlign = 'center'; ctx.fillText('3', c.x, c.y + 5 * U); ctx.textAlign = 'left'; }

  ctx.globalCompositeOperation = 'lighter';
  if (S.hole) {
    const hr = S.hole.r, hx = S.hole.x, hy = S.hole.y;
    // まわりの紫のもや（中心は後で真っ黒に塗るので、外側だけが光って見える）
    glow(hx, hy, hr * 4.2, '#7a2bd6', .55);
    // 傾いた平たい光の円盤：流れる点線で、渦を巻いて流れ込んでいるように見せる
    ctx.save(); ctx.translate(hx, hy); ctx.rotate(-.28);
    [[2.9, .62, '#ffb05a', 5], [2.3, .5, '#ff6bd6', 4], [1.75, .4, '#ffe9c8', 3]].forEach(([rx, ry, c, w], i) => {
      ctx.strokeStyle = c; ctx.globalAlpha = .75; ctx.lineWidth = w * U; ctx.setLineDash([14 * U, 9 * U]); ctx.lineDashOffset = -t / (6 + i * 3);
      ctx.beginPath(); ctx.ellipse(0, 0, hr * rx, hr * ry, 0, 0, TAU); ctx.stroke();
    });
    ctx.setLineDash([]); ctx.restore(); ctx.globalAlpha = 1;
    // 事象の地平線のふち：細い光の輪
    ctx.strokeStyle = 'rgba(255,240,220,.95)'; ctx.lineWidth = 2 * U; ctx.beginPath(); ctx.arc(hx, hy, hr * 1.03, 0, TAU); ctx.stroke();
    ctx.strokeStyle = 'rgba(255,176,90,.6)'; ctx.lineWidth = 6 * U; ctx.beginPath(); ctx.arc(hx, hy, hr * 1.2, 0, TAU); ctx.stroke();
    (S.arcs || []).forEach(q => { if (t - q.t < 90) bolt(hx + Math.cos(q.a) * hr * 1.1, hy + Math.sin(q.a) * hr * 1.1, hx + Math.cos(q.a) * hr * 2.6, hy + Math.sin(q.a) * hr * 1.4, '#c27bff', 2, 1 - (t - q.t) / 90); });
  }
  S.fire.forEach(f => { const el = t - f.t; if (el < 500) { if (f.rb) { glowH(f.x, f.y, (44 + el * .15) * U, el * .6, 1 - el / 500); glowH(f.x, f.y, 18 * U, 0, 1 - el / 500); } else { glow(f.x, f.y, (40 + el * .15) * U, '#ff8a3c', 1 - el / 500); glow(f.x, f.y, (18 + el * .05) * U, '#fff1c4', 1 - el / 500); } } });
  S.bolts.forEach(b => {
    const el = t - b.t, life = b.after ? 400 : 220;
    if (el >= life) return;
    if (b.after) { if (Math.random() < .5) bolt(b.x + (Math.random() - .5) * 40, b.y - 30, b.x + (Math.random() - .5) * 40, b.y + 30, b.gold ? '#ffe08a' : '#bfe4ff', 1.5, .8); }
    else { bolt(b.x + (Math.random() - .5) * 20, -20, b.x, b.y, b.gold ? '#ffe08a' : '#bfe4ff', (b.gold ? 9 : 6) * U, 1 - el / life, 1); glow(b.x, b.y, 90 * U, b.gold ? '#ffe08a' : '#bfe4ff', 1 - el / life); }
  });
  if (S.wave && false) {
    const wx = S.wave.x, gr = ctx.createLinearGradient(wx - 200 * U, 0, wx + 30, 0);
    gr.addColorStop(0, 'rgba(0,0,0,0)'); gr.addColorStop(.7, 'rgba(30,110,200,.55)'); gr.addColorStop(1, 'rgba(160,225,255,.9)'); ctx.fillStyle = gr;
    ctx.beginPath(); ctx.moveTo(wx - 200 * U, B.bottom); for (let y = B.bottom; y > B.top; y -= 10) ctx.lineTo(wx + Math.sin(y / 20 + t / 60) * 12, y); ctx.lineTo(wx - 200 * U, B.top); ctx.closePath(); ctx.fill();
  }
  // 薄い青のバリアのドーム（ミラーフォース）
  const D = S.dome;
  if (D && D.t0 != null) {
    const el = t - D.t0, d = D.v, pulse = D.pulse ? Math.max(0, 1 - (t - D.pulse) / 700) : 0, ry = r => r * D.Ry / D.R;
    // 張られる時：薄い青の輪が中心から広がってドームになる
    for (let w = 0; w < 4; w++) { const k = Math.min(1, Math.max(0, (el - w * 120) / 650)); if (k <= 0 || k >= 1 || D.fade) continue; const r2 = D.R * ease(k); ctx.lineWidth = (6 - w) * U; ctx.strokeStyle = `rgba(200,235,255,${.8 - w * .15})`; domeArc(D, r2, ry(r2)); ctx.stroke(); }
    if (d > 0) {
      ctx.save(); domeArc(D, D.R, D.Ry); ctx.closePath(); ctx.clip();
      // ドームの面：中心ほど透け、縁ほど白く光る薄い青
      const g = ctx.createRadialGradient(D.cx, D.cy, D.R * .1, D.cx, D.cy, D.R * 1.02);
      g.addColorStop(0, `rgba(150,210,255,${.06 * d})`); g.addColorStop(.75, `rgba(170,220,255,${(.16 + .3 * pulse) * d})`); g.addColorStop(1, `rgba(235,248,255,${(.55 + .4 * pulse) * d})`);
      ctx.fillStyle = g; ctx.fillRect(D.cx - D.R, D.cy - D.Ry - 10, D.R * 2, D.Ry * 2 + 20);
      // 六角形の模様（バリアの網目）がうっすら光る
      ctx.strokeStyle = `rgba(220,240,255,${(.18 + .35 * pulse) * d})`; ctx.lineWidth = 1 * U;
      const hs = 16 * U;
      for (let row = 0, yy = D.cy - D.Ry; yy < D.cy + D.Ry; row++, yy += hs * 1.5) for (let xx = D.cx - D.R + (row % 2) * hs * .87; xx < D.cx + D.R; xx += hs * 1.73) { ctx.beginPath(); for (let k = 0; k < 6; k++) { const ang = k / 6 * TAU + Math.PI / 6; ctx.lineTo(xx + Math.cos(ang) * hs, yy + Math.sin(ang) * hs); } ctx.closePath(); ctx.stroke(); }
      // 表面を走る白い光
      for (let s2 = 0; s2 < 2; s2++) { const sw = ((t / 1300) + s2 / 2) % 1; ctx.lineWidth = 4 * U; ctx.strokeStyle = `rgba(255,255,255,${.4 * (1 - sw) * d})`; domeArc(D, D.R * sw, ry(D.R * sw)); ctx.stroke(); }
      // ぶつかった所から広がる波紋
      if (D.hit) D.ripples.forEach(rp => { const e2 = t - rp.t; if (e2 < 0 || e2 > 700) return; const r3 = e2 * .5 * U; ctx.strokeStyle = `rgba(255,255,255,${1 - e2 / 700})`; ctx.lineWidth = 3 * U; ctx.beginPath(); ctx.ellipse(D.hit.x, D.hit.y, r3, r3 * .6, 0, 0, TAU); ctx.stroke(); });
      ctx.restore();
      // 白く光る縁
      ctx.lineCap = 'round';
      [[16, .18], [8, .45], [3.5, 1]].forEach(([lw, al]) => { ctx.strokeStyle = `rgba(${al === 1 ? '255,255,255' : '190,230,255'},${al * d * (1 + .6 * pulse)})`; ctx.lineWidth = lw * U * (1 + .5 * pulse); domeArc(D, D.R, D.Ry); ctx.stroke(); });
      glow(D.cx, D.cy + S.dir * D.Ry * .5, D.R * (1 + .3 * pulse), '#bfe6ff', (.22 + .6 * pulse) * d);
      // 跳ね返す瞬間：ドームから白い光の筋が放たれる
      if (pulse > 0) for (let k = 0; k < 14; k++) { const u = k / 13, p = domePt(D, u), dx = p.x - D.cx, dy = p.y - D.cy, L = Math.hypot(dx, dy) || 1, len = 70 * U * pulse; ctx.strokeStyle = `rgba(255,255,255,${.7 * pulse})`; ctx.lineWidth = 3 * U; ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(p.x + dx / L * len, p.y + dy / L * len * .8); ctx.stroke(); }
    }
    // 攻撃：力を溜める光、ぶつかり続ける太い光線
    if (S.charge && S.att) { const k = Math.min(1, (t - S.charge.t) / 200); glow(S.att.x, S.att.y, 60 * U * k, '#ffb05a', .9); }
    if (S.beam && S.att) {
      const hp = domePt(D, D.hitU), A2 = S.att, k2 = Math.min(1, (t - S.beam.t) / 150), ex = A2.x + (hp.x - A2.x) * k2, ey = A2.y + (hp.y - A2.y) * k2, wob = 1 + .2 * Math.sin(t / 18);
      ctx.lineCap = 'round'; [[30, .25, '#ff6b3c'], [16, .6, '#ffb05a'], [6, 1, '#ffffff']].forEach(l => { ctx.strokeStyle = l[2]; ctx.globalAlpha = l[1]; ctx.lineWidth = l[0] * U * wob; ctx.beginPath(); ctx.moveTo(A2.x, A2.y); ctx.lineTo(ex, ey); ctx.stroke(); });
      ctx.globalAlpha = 1; glow(ex, ey, 70 * U * wob, '#ffb05a', 1); glow(ex, ey, 34 * U, '#ffffff', 1);
    }
    // ぶつかった所の白い光
    if (D.hit) { const he = t - D.hit.t; if (he < 1000) glow(D.hit.x, D.hit.y, (60 + 60 * D.dent) * U * (S.beam ? 1 : (1 - he / 1600)), '#ffffff', S.beam ? .9 : 1 - he / 1000); }
    // 跳ね返す光線：白と薄い青
    if (S.refl && D.hit) {
      const f2 = D.hit, k3 = Math.min(1, (t - S.refl.t) / 120);
      S.dest.forEach(c => { const ex2 = f2.x + (c.x - f2.x) * k3, ey2 = f2.y + (c.y - f2.y) * k3; ctx.lineCap = 'round'; [[30, .2, '#9fd4ff'], [16, .5, '#d6f0ff'], [6, 1, '#ffffff']].forEach(l => { ctx.strokeStyle = l[2]; ctx.globalAlpha = l[1]; ctx.lineWidth = l[0] * U * (1 + .15 * Math.sin(t / 20)); ctx.beginPath(); ctx.moveTo(f2.x, f2.y); ctx.lineTo(ex2, ey2); ctx.stroke(); }); ctx.globalAlpha = 1; });
      glow(f2.x, f2.y, 90 * U, '#ffffff', 1);
    }
  }
  // サイクロン：自分のカードの竜巻と、頂点に溜まる雷・落ちる稲妻
  if (S.twister) {
    const tw = S.twister, me = S.self, e = t - tw.t0;
    if (e > 0) {
      const grow = Math.min(1, e / 450), fa = tw.fade ? Math.max(0, 1 - (t - tw.fade) / 500) : 1, hgt = me.y - tw.top.y;
      if (fa > 0) {
        for (let l = 0; l < 11; l++) { const yy = me.y + 40 * U - l * (hgt + 40 * U) / 10 * grow, rw = (10 + l * 7) * U * grow; ctx.strokeStyle = hexA(l % 2 ? '#9df5c8' : '#e9fff4', (.25 + l * .05) * fa); ctx.lineWidth = 3 * U; ctx.beginPath(); ctx.ellipse(me.x + Math.sin(t / 55 + l) * 6 * U, yy, rw, rw * .28, 0, 0, TAU); ctx.stroke(); }
        glow(me.x, me.y, 70 * U, '#9df5c8', .45 * fa);
        if (e > 700) glow(tw.top.x, tw.top.y, (50 + 20 * Math.sin(t / 30)) * U, '#bfe9ff', .8 * fa);
      }
    }
  }
  S.zaps = S.zaps.filter(z => t - z.t < z.life);
  S.zaps.forEach(z => {
    const age = t - z.t; if (age < 0) return; const al = 1 - age / z.life;
    ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    [[z.w * 5, .18, '#bfe9ff'], [z.w * 2, .55, '#bfe9ff'], [z.w * .8, 1, '#ffffff']].forEach(l => { ctx.strokeStyle = l[2]; ctx.globalAlpha = al * l[1]; ctx.lineWidth = l[0]; ctx.beginPath(); z.pts.forEach((p, i) => (i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1]))); ctx.stroke(); });
    ctx.globalAlpha = 1;
  });
  if (S.eye) {
    const e2 = S.eye, fa = Math.min(1, (t - e2.t) / 400) * (e2.fade ? Math.max(0, 1 - (t - e2.fade) / 600) : 1), Rm = Math.hypot(W, H) * .75;
    if (fa > 0) {
      ctx.save(); ctx.globalCompositeOperation = 'source-over'; ctx.translate(e2.x, e2.y);
      for (let k = 0; k < 5; k++) {
        ctx.save(); ctx.rotate(-t / 900 + k * TAU / 5);
        ctx.strokeStyle = k % 2 ? `rgba(8,18,40,${.45 * fa})` : `rgba(40,90,160,${.32 * fa})`; ctx.lineWidth = 26 * U; ctx.lineCap = 'round';
        ctx.beginPath(); for (let q = 0; q < 1; q += .02) { const r = 40 * U + q * Rm, ang = q * 3.2; ctx.lineTo(Math.cos(ang) * r, Math.sin(ang) * r * .75); } ctx.stroke();
        ctx.restore();
      }
      ctx.restore();
    }
  }
  if (S.tornado) { const tx = S.tornado.x, hh = (B.bottom - B.top) / 10; for (let l = 0; l < 10; l++) { ctx.strokeStyle = `rgba(216,234,255,${.3 + l * .05})`; ctx.lineWidth = 4; ctx.beginPath(); ctx.ellipse(tx + Math.sin(t / 80 + l) * 8, B.top + l * hh + hh / 2, (16 + l * 9) * U, (6 + l * 2) * U, 0, 0, TAU); ctx.stroke(); } }
  if (S.slashes) S.slashes.forEach(s => { const el = t - s.t; if (el < 0 || el > 260) return; const p = Math.min(1, el / 90), fa = 1 - Math.max(0, (el - 100) / 160); ctx.save(); ctx.translate(s.x, s.y); ctx.rotate(s.ang); [[14, .35, '#ff7ac0'], [4, 1, '#ffffff']].forEach(l => { ctx.strokeStyle = l[2]; ctx.globalAlpha = fa * l[1]; ctx.lineWidth = l[0] * U; ctx.beginPath(); ctx.moveTo(-50 * U, 0); ctx.lineTo((-50 + 100 * p) * U, 0); ctx.stroke(); }); ctx.restore(); ctx.globalAlpha = 1; });
  if (S.shot) { const k6 = Math.min(1, (t - S.shot.t) / 110), sx = S.shot.from.x + (S.shot.to.x - S.shot.from.x) * k6, sy = S.shot.from.y + (S.shot.to.y - S.shot.from.y) * k6; ctx.strokeStyle = '#ffd27a'; ctx.lineWidth = 4 * U; ctx.beginPath(); ctx.moveTo(S.shot.from.x, S.shot.from.y); ctx.lineTo(sx, sy); ctx.stroke(); glow(sx, sy, 26 * U, '#ffd27a', 1); glow(S.shot.from.x, S.shot.from.y, 50 * U, '#ffb05a', 1 - k6); }
  if (S.pillar) { const k7 = S.pillar.c ? Math.min(1, (t - S.pillar.t) / 300) : Math.max(0, 1 - (t - S.pillar.t) / 600), pw = 50 * U, gp = ctx.createLinearGradient(S.pillar.x - pw, 0, S.pillar.x + pw, 0); gp.addColorStop(0, 'rgba(0,0,0,0)'); gp.addColorStop(.5, hexA(S.pillar.c || '#ffe08a', .8 * k7)); gp.addColorStop(1, 'rgba(0,0,0,0)'); ctx.fillStyle = gp; ctx.fillRect(S.pillar.x - pw, -10, pw * 2, H + 20); }
  if (S.beamDown) S.beamDown.forEach(b => { const k8 = Math.max(0, 1 - (t - b.t) / 500); ctx.fillStyle = hexA('#ff4a3d', .8 * k8); ctx.fillRect(b.x - 30 * U, -10, 60 * U, b.y + 10); ctx.fillStyle = `rgba(255,255,255,${k8})`; ctx.fillRect(b.x - 6 * U, -10, 12 * U, b.y + 10); });
  if (S.rays) { ctx.save(); ctx.translate(S.rays.x, S.rays.y); ctx.rotate(t / 700); for (let i = 0; i < 12; i++) { ctx.rotate(TAU / 12); ctx.globalAlpha = .25; ctx.fillStyle = S.rays.c; ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(180 * U, -9 * U); ctx.lineTo(180 * U, 9 * U); ctx.closePath(); ctx.fill(); } ctx.restore(); ctx.globalAlpha = 1; glow(S.rays.x, S.rays.y, 60 * U, S.rays.c, .8); }
  if (S.ankh) glow(S.ankh.x, S.ankh.y, 60 * U, '#fff2b0', .9);
  if (S.sigil) drawSigil(S, S.sigil, t, U);
  if (S.souls) for (let i = 0; i < 6; i++) { const a = t / 300 + i * 1.05; glow(S.souls.x + Math.cos(a) * 30 * U, S.souls.y - 20 * U + Math.sin(a * 1.3) * 30 * U, 16 * U, '#8dffb8', .8); }
  if (S.swirl) for (let v = 0; v < 5; v++) { ctx.strokeStyle = ['#ff6b6b', '#ffd25a', '#7aff8a', '#6bd0ff', '#c08bff'][v]; ctx.globalAlpha = .6; ctx.lineWidth = 3 * U; ctx.beginPath(); for (let a = 0; a < TAU * 2; a += .15) { const r3 = (6 + a * 9 + v * 5) * U, xx = S.swirl.x + Math.cos(a - t / 100 + v) * r3, yy = S.swirl.y + Math.sin(a - t / 100 + v) * r3 * .6; if (a) ctx.lineTo(xx, yy); else ctx.moveTo(xx, yy); } ctx.stroke(); ctx.globalAlpha = 1; }
  if (S.lock) glow(B.cx, B.cy, 90 * U, '#ffffff', .2);
  if (S.clock) {
    const ck = S.clock, R0 = 46 * U; ctx.strokeStyle = '#c9a7ff'; ctx.lineWidth = 3 * U; ctx.beginPath(); ctx.arc(ck.x, ck.y, R0, 0, TAU); ctx.stroke();
    for (let i = 0; i < 12; i++) { const a = i / 12 * TAU; ctx.beginPath(); ctx.moveTo(ck.x + Math.cos(a) * R0 * .83, ck.y + Math.sin(a) * R0 * .83); ctx.lineTo(ck.x + Math.cos(a) * R0, ck.y + Math.sin(a) * R0); ctx.stroke(); }
    ctx.lineWidth = 4 * U; ctx.beginPath(); ctx.moveTo(ck.x, ck.y); ctx.lineTo(ck.x + Math.cos(t / 150) * R0 * .74, ck.y + Math.sin(t / 150) * R0 * .74); ctx.stroke();
    ctx.lineWidth = 5 * U; ctx.beginPath(); ctx.moveTo(ck.x, ck.y); ctx.lineTo(ck.x + Math.cos(t / 1200) * R0 * .48, ck.y + Math.sin(t / 1200) * R0 * .48); ctx.stroke();
    glow(ck.x, ck.y, 80 * U, '#c9a7ff', .4);
  }
  if (S.waves) for (let i = 0; i < 4; i++) { const k9 = ((S.t - S.waves.t) / 500 + i / 4) % 1, wx2 = S.waves.from.x + (S.waves.to.x - S.waves.from.x) * k9, wy2 = S.waves.from.y + (S.waves.to.y - S.waves.from.y) * k9; ctx.strokeStyle = `rgba(192,139,255,${1 - k9})`; ctx.lineWidth = 3 * U; ctx.beginPath(); ctx.ellipse(wx2, wy2, (12 + k9 * 20) * U, (6 + k9 * 8) * U, 0, 0, TAU); ctx.stroke(); }
  if (S.swd) S.swd.forEach(s => { const k10 = Math.min(1, (t - s.t) / 180), yy2 = -40 + (s.y + 40) * k10; ctx.fillStyle = 'rgba(255,246,200,.9)'; ctx.fillRect(s.x - 2 * U, yy2 - 40 * U, 4 * U, 48 * U); ctx.fillRect(s.x - 8 * U, yy2 + 4 * U, 16 * U, 3 * U); glow(s.x, yy2, 16 * U, '#fff6c8', .8); });
  if (S.drain) glow(S.self.x, S.self.y, 60 * U, '#b45cff', .6);
  pitKeep(S, () => {
  S.rings.forEach(r => { ctx.strokeStyle = r.c; ctx.globalAlpha = r.a; ctx.lineWidth = (r.lw || 4) * r.a + 1; ctx.beginPath(); ctx.ellipse(r.x, r.y, r.r, r.r * .55, 0, 0, TAU); ctx.stroke(); });
  ctx.globalAlpha = 1;
  S.parts.forEach(p => {
    if (p.k === 'smoke') return;
    const al = Math.min(1, p.life / p.max * 1.6); ctx.globalAlpha = al;
    if (p.k === 'streak') { ctx.strokeStyle = p.hue != null ? hsl(p.hue, 70, al) : p.c; ctx.lineWidth = p.sz; ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(p.x - p.vx * 3, p.y - p.vy * 3); ctx.stroke(); }
    else if (p.k === 'feather') { ctx.fillStyle = p.c; ctx.beginPath(); ctx.ellipse(p.x, p.y, p.sz * 1.5, p.sz * .4, Math.atan2(p.vy, p.vx), 0, TAU); ctx.fill(); }
    else if (p.hue != null) { ctx.globalAlpha = 1; glowH(p.x, p.y, p.sz * 2.6, p.hue, al); }
    else { const r = p.sz * 2.6; ctx.drawImage(spr(p.c), p.x - r, p.y - r, r * 2, r * 2); }
  });
  });
  ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
  if (S.hole && S.hole.r > 1) {
    const h = S.hole, g = ctx.createRadialGradient(h.x, h.y, 0, h.x, h.y, h.r);
    g.addColorStop(0, 'rgba(0,0,0,1)'); g.addColorStop(.85, 'rgba(0,0,0,1)'); g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(h.x, h.y, h.r, 0, TAU); ctx.fill();
  }
  // 画面のひび
  S.cracks.forEach(c => {
    const fa = Math.max(0, 1 - (t - c.t) / 900); if (fa <= 0) return;
    ctx.strokeStyle = `rgba(255,255,255,${.85 * fa})`; ctx.lineWidth = 1.6; c.lines.forEach(pts => { ctx.beginPath(); pts.forEach((p, i) => (i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1]))); ctx.stroke(); });
    ctx.strokeStyle = `rgba(0,0,0,${.5 * fa})`; ctx.lineWidth = .8; c.lines.forEach(pts => { ctx.beginPath(); pts.forEach((p, i) => (i ? ctx.lineTo(p[0] + 1, p[1] + 1) : ctx.moveTo(p[0] + 1, p[1] + 1))); ctx.stroke(); });
  });
  ctx.restore();
  // 照準（ナイト・ショット）
  if (S.scope) { const c = S.scope.c, k9 = Math.min(1, (t - S.scope.t) / 500), R = Math.max(60 * U, (260 - 200 * k9) * U); ctx.fillStyle = 'rgba(0,0,0,.85)'; ctx.beginPath(); ctx.rect(0, 0, W, H); ctx.arc(c.x, c.y, R, 0, TAU, true); ctx.fill(); ctx.strokeStyle = '#ff5a5a'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(c.x, c.y, R, 0, TAU); ctx.moveTo(c.x - R, c.y); ctx.lineTo(c.x + R, c.y); ctx.moveTo(c.x, c.y - R); ctx.lineTo(c.x, c.y + R); ctx.stroke(); ctx.beginPath(); ctx.arc(c.x, c.y, 8, 0, TAU); ctx.stroke(); }
  // 警報（神の警告）
  if (S.alarm) { const ph = (t - S.alarm.t) / 130, z = 1.3 * U; ctx.fillStyle = `rgba(255,40,30,${.18 + .14 * Math.sin(ph)})`; ctx.fillRect(0, 0, W, H); ctx.fillStyle = 'rgba(255,74,61,.95)'; ctx.beginPath(); ctx.moveTo(B.cx, B.cy - 40 * z); ctx.lineTo(B.cx + 38 * z, B.cy + 26 * z); ctx.lineTo(B.cx - 38 * z, B.cy + 26 * z); ctx.closePath(); ctx.fill(); ctx.fillStyle = '#fff'; ctx.font = `700 ${34 * z}px ${FONT}`; ctx.textAlign = 'center'; ctx.fillText('!', B.cx, B.cy + 18 * z); ctx.textAlign = 'left'; }
  if (S.lock) { ctx.fillStyle = 'rgba(255,255,255,.9)'; ctx.font = `700 ${13 * U}px ${FONT}`; ctx.textAlign = 'center'; ctx.fillText('チェーン不可', B.cx, B.cy - 70 * U); ctx.textAlign = 'left'; }
  if (S.clock) { ctx.fillStyle = '#fff'; ctx.font = `700 ${13 * U}px ${FONT}`; ctx.textAlign = 'center'; ctx.fillText('2回目のスタンバイに融合召喚', S.clock.x, S.clock.y + 72 * U); ctx.textAlign = 'left'; }
  if (S.chroma > .03) { ctx.globalCompositeOperation = 'lighter'; ctx.fillStyle = `rgba(255,30,30,${S.chroma * .25})`; ctx.fillRect(-8 * S.chroma, 0, W, H); ctx.fillStyle = `rgba(30,120,255,${S.chroma * .25})`; ctx.fillRect(8 * S.chroma, 0, W, H); ctx.globalCompositeOperation = 'source-over'; }
  if (S.invert > .05) { ctx.globalCompositeOperation = 'difference'; ctx.fillStyle = `rgba(255,255,255,${Math.min(1, S.invert)})`; ctx.fillRect(0, 0, W, H); ctx.globalCompositeOperation = 'source-over'; }
  if (S.flash > .01) { ctx.fillStyle = `rgba(${S.flashC},${S.flash * .5})`; ctx.fillRect(0, 0, W, H); }
  // カード名の帯
  if (S.title) {
    const T = S.title, k = Math.min(1, (t - T.t) / 160), fo = Math.max(0, Math.min(1, (T.t + 160 + TITLE_HOLD + TITLE_OUT - t) / TITLE_OUT)), y = S.titleY ?? B.cy, bh = Math.max(34, 40 * U), fs = Math.min(26, Math.max(16, 21 * U));
    ctx.globalAlpha = k * fo; ctx.save(); ctx.translate((1 - k) * 40, 0); ctx.transform(1, 0, -.18, 1, 0, 0);
    ctx.fillStyle = 'rgba(10,10,14,.9)'; ctx.fillRect(-60, y - bh / 2, W + 200, bh);
    if (T.rb) { const g = ctx.createLinearGradient(0, 0, W, 0); for (let i = 0; i <= 6; i++) g.addColorStop(i / 6, hsl(i * 60, 62, 1)); ctx.fillStyle = g; } else ctx.fillStyle = T.col;
    ctx.fillRect(-60, y - bh / 2, W + 200, 3); ctx.fillRect(-60, y + bh / 2 - 3, W + 200, 3);
    ctx.restore(); ctx.fillStyle = '#fff'; ctx.font = `700 ${fs}px ${FONT}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(T.text, W / 2, y + 1); ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic'; ctx.globalAlpha = 1;
  }
}
