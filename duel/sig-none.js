// 3Dデモ（demo3d.html）だけで使う、2Dの演出の代わり。何も描かない。卓の操作・札の移動はそのまま（demo.html と本番は本物の sig.js のまま）
export { sigKey } from './sig.js';
export const dimSealed = () => false;
export function dimClear() {}
export function dimSeal() {}
export async function dimOpen() { return false; }
export function startTerra() {}
export function startHold() {}
export function endHold() {}
export async function playRitual() { return false; }
export function setFieldBlue() {}
export function startFieldAmbient() {}
export async function playTombSummon() { return false; }
export function startSwirl() {}
export function stopSwirl() {}
/** 3Dが流れている間は待つ（終わってから札が墓地や手札へ動く）。裂け目などで3Dが写しを動かす札は、その間隠す */
async function wait3d(info) {
  const els = [info?.att?.el, ...(info?.dest || []).map(c => c.el)].filter(Boolean);
  const done = window.fx3dWait?.(() => els.forEach(e => { e.style.visibility = 'hidden'; }));
  if (done) await done;
  if (info?.att?.el) info.att.el.style.visibility = '';
}
export async function playPickLanding(root, info) { await wait3d(info); }
export async function playSignature(root, info) { await wait3d(info); }
