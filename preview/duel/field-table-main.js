// 陵墓の見本用の本番の卓：本番（cpu-demo.html）と同じ卓の部品・同じ電子盤のマット・同じ手札・同じ下のボタン。決まった盤面（手札：死皇帝の陵墓・サイクロン・熟練の黒魔術師）から始める。戦績・保存はしない
import { mountDuel } from './embed.js';
import { buildScene, cpuDecider } from './ai/scenes.js';
import { cardImg, backImg } from './fx.js';
import { CARD_POOL } from './data/cardpool.js';
const FILLER = '4739';
const sc = { id: 'field-shiko', title: '', say: '', check: '', first: 0, turn: 3, sides: [{ mzone: ['4041', '7094'], hand: ['6759', '4909', '5649'] }, { mzone: ['4041', '5649'], hand: [FILLER] }], steps: [] };
window.fx3dMakeBoard = () => buildScene(sc);
window.fx3dCard = code => cardImg(CARD_POOL[code]);
window.fx3dBack = () => backImg();
const cpu = cpuDecider(sc);
mountDuel(document.getElementById('duel-host'), { test: { state: () => buildScene(sc), decide: cpu } });
