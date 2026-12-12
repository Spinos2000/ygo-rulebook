// 暗黒界の取引：卓につなぐ部品（演出の中身は lab-dealing45.js。土台は lab-battle45.js）。いまは見本（lab-scenes.html）だけで使う。12-13 MOMO
import * as part from './lab-dealing45.js?v=20261212205000';
import { battlePart } from './lab-battle45.js?v=20261215020000';
export const { build, load } = battlePart({ code: '7002', kind: 'dealing', mine: true, mod: part });
