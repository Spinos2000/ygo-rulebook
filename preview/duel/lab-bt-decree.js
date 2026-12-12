// 神の宣告：CPU対戦の卓につなぐ部品（演出の中身は lab-decree45.js。土台は lab-battle45.js）
import * as part from './lab-decree45.js';
import { battlePart } from './lab-battle45.js?v=20261212233000';
export const { build, load } = battlePart({ code: '4861', kind: 'aimed', set: true, sound: 'decree', mod: part });
