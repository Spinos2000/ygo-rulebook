// リビングデッドの呼び声（卓と演出の見せ方デモ用。lab-bt-living.js の写し）。案2の時だけ、点々版の演出（lab-living45d.js）を使う
import * as a from './lab-living45.js?v=20261217210000';
import * as b from './lab-living45d.js?v=20270201000000';
import { battlePart } from './lab-battle45fm.js?v=20270201000000';
// 点々の版は、電子盤の卓があって、案2の時だけ。無ければ（スマホの軽い版など）今までの演出
const pick = () => ((globalThis.__fxmatPlan ?? '2') === '2' && globalThis.__fxmatApi ? b : a);
export const { build, load } = battlePart({ code: '4989', kind: 'living', set: true, sound: 'living', spin: true, mod: { get build() { return pick().build; }, get load() { return pick().load; }, get loadExt() { return pick().loadExt; } } });
