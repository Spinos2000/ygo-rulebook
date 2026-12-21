// リビングデッドの呼び声（中間版：立体＋電子の質感）。電子盤の卓がある時は中間版（lab-living45m2.js）、無ければ今までの演出
import * as a from './lab-living45.js?v=20261217210000';
import * as b from './lab-living45m2.js?v=20270304000000';
import { battlePart } from './lab-battle45mid.js?v=20270308000000';
// 点々の版は、電子盤の卓があって、案2の時だけ。無ければ（スマホの軽い版など）今までの演出
const pick = () => (globalThis.__fxmatApi ? b : a);
export const { build, load } = battlePart({ code: '4989', kind: 'living', set: true, sound: 'living', spin: true, mod: { get build() { return pick().build; }, get load() { return pick().load; }, get loadExt() { return pick().loadExt; } } });
