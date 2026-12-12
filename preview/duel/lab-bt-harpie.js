// ハーピィの羽根帚：CPU対戦の卓につなぐ部品（演出の中身は lab-harpie.js。土台は lab-battle45.js）
import * as part from './lab-harpie.js';
import { battlePart } from './lab-battle45.js?v=20261212220000';
export const { build, load } = battlePart({ code: '4678', kind: 'harpie', sound: 'harpie', mod: part });
