// ブラック・ホール（卓と演出の見せ方デモ用。lab-bt-hole.js の写し）。案2の時だけ、点々版の演出（lab-hole45d.js）を使う
import * as a from './lab-hole45m.js?v=20270199000000';
import * as b from './lab-hole45d.js?v=20270199000000';
import { battlePart } from './lab-battle45fm.js?v=20270199000000';
export const { build, load } = battlePart({ code: '4342', kind: 'aimed', sound: 'hole', core: true, mod: globalThis.__fxmatPlan === '2' ? b : a });
