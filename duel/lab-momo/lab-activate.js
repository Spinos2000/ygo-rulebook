// 発動モーション（lab-motion の「手札から発動」「伏せから発動」の動き）。効果の演出の前に、札を置いてしっかり見せる。この間は卓の角度を変えない。
// LEAD＝演出が始まるまでの時間（動き850ms＋置いた札を見せる700ms）
import { THREE } from './lab-3d.js';
import { seg, io, out, lerp } from './lab-common.js';
import { makeCard, CW } from './lab-momo.js?v=20261205230933';
import { softMotes } from './lab-soft.js?v=20261205230933';

export const LEAD = 1550;

/** from＝手札の場所、to＝置き場（{x,y,w}）、face/back＝テクスチャ、set＝伏せてあった札をめくる。draw(経過ms)／LEAD 以降は消える（同じ場所・同じ向きで演出の札に引き継ぐ） */
export function activation(scene, { from, to, face, back, set = false, flat = false }) {
  const group = new THREE.Group(); scene.add(group);
  const card = makeCard(face, back); group.add(card);
  const glow = softMotes(group, 60);
  const k = to.w / CW;
  const draw = el => {
    group.visible = el >= 0 && el < LEAD;
    if (!group.visible) return;
    const up = out(seg(el, 0, 520)), down = io(seg(el, 560, 850)), a = set ? to : from;
    const high = (flat ? .12 : 1.35) * (set ? io(seg(el, 0, 420)) : up) * (1 - down);
    card.position.set(lerp(a.x, to.x, up), lerp(a.y, to.y, up), .09 + high);
    card.scale.setScalar(lerp(set ? k : from.w / CW, k, up) * (1 + .22 * high / (flat ? .12 : 1.35)));
    // 一度立って正体を見せ、寝る。伏せ札は浮いて回りながらめくれる
    card.rotation.set(flat ? 0 : .62 * (set ? io(seg(el, 60, 460)) : up) * (1 - down), set ? Math.PI * (1 - io(seg(el, 100, 540))) : 0, 0);
    card.opacity(1);
    glow.begin();
    const l = seg(el, 830, 1300);
    if (l > 0 && l < 1) for (let n = 0; n < 40; n++) { const g = n * 2.4 + Math.sin(n * 12.9) * 1.7, w = Math.abs(Math.sin(n * 78.2) * 43758.5) % 1, r = (.1 + Math.sqrt(w) * .55) * (.6 + out(l) * .55); glow.put(to.x + Math.cos(g) * r * k, to.y + Math.sin(g) * r * k * 1.25, .1 + (n % 7) * .03, .05 + (n % 4) * .025, [1.6, 1.8, 2.1], (1 - l) * .75); }
    glow.end();
  };
  draw(-1);
  return { group, draw };
}
