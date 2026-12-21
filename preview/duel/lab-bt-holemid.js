// ブラック・ホール（中間版：立体＋電子の質感）。電子盤の卓がある時は中間版（lab-hole45m2.js）、無ければ今までの演出
import * as a from './lab-hole45m.js?v=20270207000000';
import * as b from './lab-hole45m2.js?v=20270210000000';
import { battlePart } from './lab-battle45mid.js?v=20270301000000';
// 点々の版は、電子盤の卓があって、案2の時だけ。無ければ（スマホの軽い版など）今までの演出
const pick = () => (globalThis.__fxmatApi ? b : a);
export const { build, load } = battlePart({ code: '4342', kind: 'aimed', sound: 'hole', core: true, mod: { get build() { return pick().build; }, get load() { return pick().load; }, get loadExt() { return pick().loadExt; } } });
