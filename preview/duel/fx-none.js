// 3Dデモだけで使う、2Dの攻撃・召喚の演出の代わり。何も描かない
export * from './fx.js';
export async function playBattle() {}
export async function playSummon(root, info) { info?.onLand?.(); }
