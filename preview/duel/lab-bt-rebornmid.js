// 死者蘇生（中間版：立体＋電子の質感）。電子盤の卓がある時は中間版（lab-reborn45m2.js）、無ければ今までの演出
import * as a from './lab-reborn45.js';
import * as b from './lab-reborn45m2.js?v=20270304000000';
import { battlePart } from './lab-battle45mid.js?v=20270305000000';
const pick = () => (globalThis.__fxmatApi ? b : a);
export const { build, load } = battlePart({ code: '4842', kind: 'reborn', sound: 'reborn', mod: { get build() { return pick().build; }, get load() { return pick().load; }, get loadExt() { return pick().loadExt; } } });