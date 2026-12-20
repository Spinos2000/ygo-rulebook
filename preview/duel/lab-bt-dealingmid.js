// 暗黒界の取引（中間版）：電子盤の卓のまま、背景は電子の質感を持つ立体。デモ（dealing-compare.html）専用
import * as m from './lab-dealing45m.js?v=20270208020000';
import { battlePart } from './lab-battle45mid.js?v=20270208020000';
export const { build, load } = battlePart({ code: '7002', kind: 'dealing', mod: m });
