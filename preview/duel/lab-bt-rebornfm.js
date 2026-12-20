// 死者蘇生（案2：電子盤の点々。lab-bt-reborn.js の写し）。電子盤の卓がある時は点々版（lab-reborn45d.js）、無ければ今までの演出
import * as a from './lab-reborn45.js';
import * as b from './lab-reborn45d.js?v=20270202000000';
import { battlePart } from './lab-battle45fm.js?v=20270202000000';
const pick = () => ((globalThis.__fxmatPlan ?? '2') === '2' && globalThis.__fxmatApi ? b : a);
export const { build, load } = battlePart({ code: '4842', kind: 'reborn', sound: 'reborn', mod: { get build() { return pick().build; }, get load() { return pick().load; }, get loadExt() { return pick().loadExt; } } });