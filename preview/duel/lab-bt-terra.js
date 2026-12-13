// テラ・フォーミング：CPU対戦の卓につなぐ部品（演出の中身は lab-terra45.js。土台は lab-battle45.js）
import * as part from './lab-terra45.js?v=20261217200000';
import { battlePart } from './lab-battle45.js?v=20261217210000';
export const { build, load } = battlePart({ code: '5537', kind: 'terra', sound: 'terra', mod: part });
