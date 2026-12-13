// リビングデッドの呼び声：CPU対戦の卓につなぐ部品（演出の中身は lab-living45.js。土台は lab-battle45.js）
import * as part from './lab-living45.js?v=20261217210000';
import { battlePart } from './lab-battle45.js?v=20261217210000';
export const { build, load } = battlePart({ code: '4989', kind: 'living', set: true, sound: 'living', spin: true, mod: part });
