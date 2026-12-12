// 激流葬：CPU対戦の卓につなぐ部品（演出の中身は lab-torrent45.js。土台は lab-battle45.js）。実際に壊れた両者のモンスターが割れて墓地へ
import * as part from './lab-torrent45.js?v=20261215010000';
import { battlePart } from './lab-battle45.js?v=20261215020000';
export const { build, load } = battlePart({ code: '5114', kind: 'aimed', set: true, depth: true, stay: true, mod: part });
