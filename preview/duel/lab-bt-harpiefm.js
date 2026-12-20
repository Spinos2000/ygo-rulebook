// ハーピィの羽根帚（案2：電子盤の点々。lab-bt-harpie.js の写し）。電子盤の卓がある時は点々版、無ければ今までの演出
import * as a from './lab-harpie.js';
import * as b from './lab-harpied.js?v=20270205000000';
import { battlePart } from './lab-battle45fm.js?v=20270205000000';
const pick = () => ((globalThis.__fxplan ?? '2') === '2' && globalThis.__fxmatApi ? b : a);
export const { build, load } = battlePart({ code: '4678', kind: 'harpie', sound: 'harpie', mod: { get build() { return pick().build; }, get load() { return pick().load; }, get loadExt() { return pick().loadExt; } } });