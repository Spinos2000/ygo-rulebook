// ミラーフォース（案2：電子盤の点々。lab-bt-mirror.js の写し）。電子盤の卓がある時は点々版（lab-mirror45d.js）、無ければ今までの演出
import * as a from './lab-mirror45.js?v=20261217210000';
import * as b from './lab-mirror45d.js?v=20270202000000';
import { battlePart } from './lab-battle45fm.js?v=20270202000000';
const pick = () => ((globalThis.__fxmatPlan ?? '2') === '2' && globalThis.__fxmatApi ? b : a);
export const { build, load } = battlePart({ code: '4887', kind: 'aimed', set: true, sound: 'mirror', spin: true, mod: { get build() { return pick().build; }, get load() { return pick().load; }, get loadExt() { return pick().loadExt; } } });