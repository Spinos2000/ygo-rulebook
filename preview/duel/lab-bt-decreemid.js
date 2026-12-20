// 神の宣告（中間版：立体＋電子の質感）。電子盤の卓がある時は中間版（lab-decree45m2.js）、無ければ今までの演出
import * as a from './lab-decree45.js';
import * as b from './lab-decree45m2.js?v=20270212000000';
import { battlePart } from './lab-battle45mid.js?v=20270212000000';
const pick = () => (globalThis.__fxmatApi ? b : a);
export const { build, load } = battlePart({ code: '4861', kind: 'aimed', set: true, sound: 'decree', mod: { get build() { return pick().build; }, get load() { return pick().load; }, get loadExt() { return pick().loadExt; } } });