// 暗黒界の取引（中間版：立体＋電子の質感）。電子盤の卓がある時は中間版（lab-dealing45m.js）、無ければ今までの演出（lab-dealing45.js）
import * as a from './lab-dealing45.js?v=20261217130000';
import * as b from './lab-dealing45m.js?v=20270304000000';
import { battlePart } from './lab-battle45mid.js?v=20270311000000';
const pick = () => (globalThis.__fxmatApi ? b : a);
export const { build, load } = battlePart({ code: '7002', kind: 'dealing', mod: { get build() { return pick().build; }, get load() { return pick().load; }, get loadExt() { return pick().loadExt; } } });
