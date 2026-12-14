// おろかな埋葬：CPU対戦の卓につなぐ部品（演出の中身は lab-burial45.js。土台は lab-battle45.js）
import * as part from './lab-burial45.js?v=20261217200000';
import { battlePart } from './lab-battle45.js?v=20261218010000';
export const { build, load } = battlePart({ code: '5236', kind: 'burial', mod: part });
