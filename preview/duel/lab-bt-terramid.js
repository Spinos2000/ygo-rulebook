// テラ・フォーミング（中間版：立体＋電子の質感）。電子盤の卓がある時は中間版（lab-terra45m2.js）、無ければ今までの演出
import * as a from './lab-terra45.js?v=20261217200000';
import * as b from './lab-terra45m2.js?v=20270227000000';
import { battlePart } from './lab-battle45mid.js?v=20270302000000';
const pick = () => (globalThis.__fxmatApi ? b : a);
export const { build, load } = battlePart({ code: '5537', kind: 'terra', sound: 'terra', mod: { get build() { return pick().build; }, get load() { return pick().load; }, get loadExt() { return pick().loadExt; } } });