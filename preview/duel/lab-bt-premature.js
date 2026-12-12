// 早すぎた埋葬：CPU対戦の卓につなぐ部品（演出の中身は lab-premature45.js。土台は lab-battle45.js）
import * as part from './lab-premature45.js';
import { battlePart } from './lab-battle45.js?v=20261212233000';
export const { build, load } = battlePart({ code: '4966', kind: 'premature', mine: true, mod: part });
