// 聖なるバリア －ミラーフォース－（中間版：立体＋電子の質感）。電子盤の卓がある時は中間版（lab-mirror45m2.js）、無ければ今までの演出
import * as a from './lab-mirror45.js?v=20261217210000';
import * as b from './lab-mirror45m2.js?v=20270212000000';
import { battlePart } from './lab-battle45mid.js?v=20270301000000';
const pick = () => (globalThis.__fxmatApi ? b : a);
export const { build, load } = battlePart({ code: '4887', kind: 'aimed', set: true, sound: 'mirror', spin: true, mod: { get build() { return pick().build; }, get load() { return pick().load; }, get loadExt() { return pick().loadExt; } } });