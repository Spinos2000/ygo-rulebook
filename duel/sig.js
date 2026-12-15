// どのカードがどの種類の処理かの表（画面の段取りで使う。絵の演出は3D演出＝差しこみ口の表が受け持つ）
const SIG = {
  'ブラック・ホール': 'hole', 'ライトニング・ボルテックス': 'vortex', '激流葬': 'torrent', '聖なるバリアミラーフォース': 'mirror',
  '大嵐': 'storm', 'サイクロン': 'cyclone', 'ハーピィの羽根帚': 'harpie', 'ナイト・ショット': 'night', '神の宣告': 'judgment', '神の警告': 'warning', '奈落の落とし穴': 'pit', '魔宮の賄賂': 'bribe',
  '強欲な壺': 'greed', '強欲で謙虚な壺': 'humble', '増援': 'reinforce', '封印の黄金櫃': 'sarco', 'テラ・フォーミング': 'terra', 'おろかな埋葬': 'foolish', '手札抹殺': 'erase', '手札断殺': 'sever', '次元幽閉': 'prison', 'ディメンション・マジック': 'dimmagic', '混沌帝龍終焉の使者': 'emperor', '融合': 'fusion', 'エネミーコントローラー': 'controller', '死皇帝の陵墓': 'tomb', '月の書': 'moon', '黒き森のウィッチ': 'witch', '苦渋の決断': 'struggle', '龍の鏡': 'mirrordragon', '高等儀式術': 'advritual', '闇の護封剣': 'darksword', '異次元からの帰還': 'dimreturn', '王家の眠る谷ネクロバレー': 'necro', '魔法の筒': 'cylinder', '砂塵のバリアダスト・フォース': 'dust', '死者蘇生': 'revive',
  '早すぎた埋葬': 'burial', 'リビングデッドの呼び声': 'call', '超融合': 'superfusion', '未来融合フューチャー・フュージョン': 'future',
  '洗脳ブレインコントロール': 'brain', '光の護封剣': 'swords', '王宮のお触れ': 'decree', 'スキルドレイン': 'drain',
};
const norm = s => String(s || '').replace(/[\s－\-]/g, '');
/** カード名から専用演出の種類を返す（無ければ null） */
export function sigKey(name) { return SIG[norm(name)] || null; }
