// ブラック・ホール（卓と演出の見せ方デモ用。lab-bt-hole.js の写し）。案2の時だけ、点々版の演出（lab-hole45d.js）を使う
import * as a from './lab-hole45m.js?v=20270201000000';
import * as b from './lab-hole45d.js?v=20270201000000';
import { battlePart } from './lab-battle45fm.js?v=20270201000000';
// 点々の版は、電子盤の卓があって、案2の時だけ。無ければ（スマホの軽い版など）今までの演出
const pick = () => ((globalThis.__fxmatPlan ?? '2') === '2' && globalThis.__fxmatApi ? b : a);
export const { build, load } = battlePart({ code: '4342', kind: 'aimed', sound: 'hole', core: true, mod: { get build() { return pick().build; }, get load() { return pick().load; }, get loadExt() { return pick().loadExt; } } });
