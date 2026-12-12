// 聖なるバリア －ミラーフォース－：CPU対戦の卓につなぐ部品（演出の中身は lab-mirror45.js。土台は lab-battle45.js）
import * as part from './lab-mirror45.js';
import { battlePart } from './lab-battle45.js?v=20261212233000';
export const { build, load } = battlePart({ code: '4887', kind: 'aimed', set: true, sound: 'mirror', mine: true, mod: part });
