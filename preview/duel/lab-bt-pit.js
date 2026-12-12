// 奈落の落とし穴：CPU対戦の卓につなぐ部品（演出の中身は lab-pit45.js。土台は lab-battle45.js）
import * as part from './lab-pit45.js';
import { battlePart } from './lab-battle45.js?v=20261212210000';
export const { build, load } = battlePart({ code: '5400', kind: 'aimed', set: true, sound: 'pit', mod: part });
