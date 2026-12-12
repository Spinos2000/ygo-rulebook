// テラ・フォーミング：CPU対戦の卓につなぐ部品（演出の中身は lab-terra45.js。土台は lab-battle45.js）
import * as part from './lab-terra45.js';
import { battlePart } from './lab-battle45.js?v=20261213010000';
export const { build, load } = battlePart({ code: '5537', kind: 'terra', sound: 'terra', mine: true, mod: part });
