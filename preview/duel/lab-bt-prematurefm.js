// 早すぎた埋葬（案2：電子盤の点々。lab-bt-premature.js の写し）。電子盤の卓がある時は点々版、無ければ今までの演出
import * as a from './lab-premature45.js?v=20261217200000';
import * as b from './lab-premature45d.js?v=20270204000000';
import { battlePart } from './lab-battle45fm.js?v=20270204000000';
const pick = () => ((globalThis.__fxplan ?? '2') === '2' && globalThis.__fxmatApi ? b : a);
export const { build, load } = battlePart({ code: '4966', kind: 'premature', mod: { get build() { return pick().build; }, get load() { return pick().load; }, get loadExt() { return pick().loadExt; } } });