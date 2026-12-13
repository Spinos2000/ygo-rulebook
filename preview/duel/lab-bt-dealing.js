// 暗黒界の取引：卓につなぐ部品（演出の中身は lab-dealing45.js。土台は lab-battle45.js、対戦の卓は lab-dealing-battle.js）。対戦と見本（lab-scenes.html）で使う。12-13 MOMO
import * as part from './lab-dealing45.js?v=20261217130000';
import { battlePart } from './lab-battle45.js?v=20261217200000';
export const { build, load } = battlePart({ code: '7002', kind: 'dealing', mod: part });
