// サイクロン（案2：電子盤の点々。lab-bt-cyclone.js の写し）。電子盤の卓がある時は点々版（lab-cyclone45d.js）、無ければ今までの演出
import * as a from './lab-cyclone45.js';
import * as b from './lab-cyclone45d.js?v=20270202000000';
import { battlePart } from './lab-battle45fm.js?v=20270202000000';
const pick = () => ((globalThis.__fxmatPlan ?? '2') === '2' && globalThis.__fxmatApi ? b : a);
export const { build, load } = battlePart({ code: '4909', kind: 'cyclone', sound: 'cyclone', mod: { get build() { return pick().build; }, get load() { return pick().load; }, get loadExt() { return pick().loadExt; } } });