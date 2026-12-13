// サイクロン：CPU対戦の卓につなぐ部品（演出の中身は完成版の lab-cyclone45.js。土台は lab-battle45.js）。壊す札に雷が落ちる
import * as part from './lab-cyclone45.js';
import { battlePart } from './lab-battle45.js?v=20261217210000';
export const { build, load } = battlePart({ code: '4909', kind: 'cyclone', sound: 'cyclone', mod: part });
