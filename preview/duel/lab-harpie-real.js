// 羽根帚：卓の本当の結果を読む（3D と 2D で同じ物を使う）
import { cardSound } from './lab-sfx45.js?v=20261205224830';
export const CODE = '4678', END = 9600, LAND = 3100, RIP = 6600; // 時刻（ミリ秒）は 3D の傾けた見せ方と同じ

/** 使った側・発動した札・壊れる札（使った側の相手の魔法・罠・フィールドで、場を離れた物） */
export function reading(host) {
  const S = host.__duel.state, root = host.document.getElementById('duel-host').shadowRoot;
  const used = Object.entries(S.cards).filter(([, c]) => c.code === CODE);
  const [uid, card] = used.find(([, c]) => c.zone === 'szone') || used.find(([, c]) => c.zone === 'gy') || [null, null];
  const caster = card?.controller ?? 0, targets = [];
  for (const el of root.querySelectorAll('#board [data-zone] [data-uid]')) {
    const [p, kind] = el.closest('[data-zone]').dataset.zone.split(':'), c = S.cards[Number(el.dataset.uid)];
    if (p === String(1 - caster) && (kind === 'st' || kind === 'fz') && c && c.zone !== 'szone' && c.zone !== 'fzone') targets.push({ el, card: c, back: el.classList.contains('back') });
  }
  const own = uid == null ? null : root.querySelector(`#board [data-uid="${uid}"]`);
  const slot = own || [...root.querySelectorAll(`#board [data-zone^="${caster}:st"]`)].find(e => !e.querySelector('[data-uid]'));
  return { S, root, caster, targets, own, slot, gy: root.querySelector(`[data-pile="${caster}:gy"]`), hand: root.getElementById('hand' + caster) };
}

/** 効果音。割れる枚数が同じなら作り直さない */
const made = new Map();
export function soundFor(breaks) {
  const key = breaks.join();
  if (!made.has(key)) made.set(key, cardSound(breaks));
  const s = made.get(key);
  if (!soundFor.wired) { soundFor.wired = true; addEventListener('pointerdown', () => { for (const x of made.values()) x.unlock(); }, true); }
  return s;
}
