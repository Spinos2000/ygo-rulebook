// ブラック・ホールの 3D 部品：傾く卓の土台（lab-table45.js）に乗せる形。中身は lab-hole45.js（見本 lab-45?card=hole と同じ作り）
import { build as hole } from './lab-hole45.js?v=20261206033928';
import { at3d, tex, cardBack } from './lab-momo.js?v=20261205230933';
import { activation } from './lab-activate.js?v=20261206033225';
import { labelled } from './lab-harpie-solid.js?v=20261205230533';
import { reading, soundFor, graveCounts, goneAt, CODE, LEAD } from './lab-hole-real.js?v=20261206034006';

export const warmAt = [300, 1200, 2000, 3850, 5450, 6750, 7650, 8650, 10050];

export function build(ctx) {
  // 傾く卓の土台が「発動モーションの間は傾けない」に対応している時だけ、先に札を置いて見せる
  const lead = ctx.table?.leadOK ? LEAD : 0;
  const { host, scene, table } = ctx, real = host?.__duel?.state ? reading(host) : null;
  let aimed = null, cast = null;
  const box = e => at3d(e.getBoundingClientRect());
  const aim = () => aimed ||= (real?.targets || []).map(o => ({ uid: o.uid, to: o.to, destroy: o.destroy, at: box(o.el), face: o.back ? labelled(host.fx3dBack(), o.el) : host.fx3dCard(o.card.code), gy: box(real.root.querySelector(`[data-pile="${o.to}:gy"]`) || o.el) }));
  const fx = hole({
    ...ctx,
    get board() { return real?.root.getElementById('board').getBoundingClientRect(); },
    get targets() { return aim(); },
    get cast() {
      if (!real?.slot || !real.gy || !real.hand) return null;
      if (!cast) { const s = box(real.slot), g = box(real.gy), h = box(real.hand); cast = { face: host.fx3dCard(CODE), placed: lead > 0, from: { x: h.x, y: h.y, w: s.w }, to: { x: s.x, y: s.y, w: s.w * .86 }, gy: { x: g.x, y: g.y, w: s.w * .7 } }; }
      return cast;
    },
  });
  const mine = lead ? scene.children.filter(o => !o.isLight) : [];
  let act = null, kept = null;
  if (lead && real?.slot && real.gy && real.hand) {
    const s = box(real.slot), h = box(real.hand);
    act = activation(scene, { from: { x: h.x, y: h.y, w: s.w }, to: { x: s.x, y: s.y, w: s.w * .86 }, face: tex(host.fx3dCard(CODE)), back: tex(cardBack()), set: !!real.own?.classList.contains('back') });
  }
  // 演出が持ち出す本物の札は、その間だけ隠す（卓が描き直しても同じ札を探して隠す）
  const find = uid => real?.root.querySelector(`#board [data-uid="${uid}"]`);
  const hide = (uid, on) => { const e = uid == null ? null : find(uid); if (e) e.style.visibility = on ? 'hidden' : ''; };
  const showAll = () => { for (const o of real?.targets || []) hide(o.uid, false); hide(real?.uid, false); };
  const arrive = (real?.targets || []).filter(o => o.destroy).map((o, i) => ({ to: o.to, at: goneAt(i) + 800 }));
  const counts = real ? graveCounts(real, arrive, fx.end) : null;
  const dim = v => { for (const e of [table?.board, table?.mat]) if (e) e.style.filter = v; };
  let sound = null;
  return {
    end: fx.end + lead, lead, core: true, breaks: [], low: fx.low,
    layout: fx.layout,
    draw(at_) {
      act?.draw(at_);
      if (at_ < lead) { // 発動モーション中は演出の絵を出さない（盤の札はそのまま。置く札だけ隠す）
        if (!kept) { kept = mine.map(o => o.visible); mine.forEach(o => { o.visible = false; }); }
        hide(real?.uid, true); counts?.set(0);
        return;
      }
      if (kept) { mine.forEach((o, i) => { o.visible = kept[i]; }); kept = null; }
      const t = Math.max(0, Math.min(fx.end, at_ - lead));
      fx.draw(t);
      // 残る札は枠へ戻りきったら本物に戻す（傾きを戻す間に消えて見えないように）
      const home = t > fx.end - 200;
      for (const o of real?.targets || []) hide(o.uid, o.destroy || !home);
      hide(real?.uid, true);
      counts?.set(t);
      const light = fx.light(t); dim(light < .999 ? `brightness(${light})` : '');
    },
    start(clock) { sound = soundFor(fx.cues); sound.play(() => clock() + (LEAD - lead)); },
    stop() { sound?.stop(); dim(''); counts?.restore(); showAll(); },
  };
}
