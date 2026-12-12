// 演出の差しこみ口の表（カード名 → 演出ファイル）。完成した演出は「演出ファイル（lab-○○.js・lab-stage.js の部品の形）＋ここに1行」を足すだけで卓に出る。
// 作り直し（node scripts/build.mjs）の対象外。preview/duel に置く（同じ場所の fx-plugin.js が読む）。手順：docs/fx-plugin.md
//   part：演出ファイル（このファイルからの相対）　v：演出ファイルを直した時に変える文字（ブラウザの覚えを新しくする）
//   slow：初回の描く準備が長くかかる演出だけに書く（ミリ秒。ふつうは 2000 を超えると3Dを全部やめる）
//   hold：卓に残る演出（部品は prepare と hold を持つ）
//   off:true：そのカードだけ今の演出（sig.js）に戻す　　表の中の __off:true：全部を今の演出に戻す（緊急用）
// 表に無いカード・読み込みの失敗・時間切れ・重い端末は、自動で今の演出に戻る。
export default {
  'サイクロン': { part: 'lab-bt-cyclone.js', v: '20261216000000', slow: 6000 },
  'ハーピィの羽根帚': { part: 'lab-bt-harpie.js', v: '20261216000000' },
  '神の宣告': { part: 'lab-bt-decree.js', v: '20261216000000' },
  '聖なるバリア －ミラーフォース－': { part: 'lab-bt-mirror.js', v: '20261216000000' },
  '奈落の落とし穴': { part: 'lab-bt-pit.js', v: '20261216000000' },
  'ディメンション・マジック': { part: 'lab-bt-dimension.js', v: '20261216000000' },
  '死者蘇生': { part: 'lab-bt-reborn.js', v: '20261216000000' },
  'リビングデッドの呼び声': { part: 'lab-bt-living.js', v: '20261216000000' },
  '早すぎた埋葬': { part: 'lab-bt-premature.js', v: '20261216000000' },
  'テラ・フォーミング': { part: 'lab-bt-terra.js', v: '20261216000000', slow: 6000 },
  'おろかな埋葬': { part: 'lab-bt-foolish.js', v: '20261216000000', slow: 6000 },
  '光の護封剣': { part: 'lab-bt-sword.js', v: '20261216000000', hold: true, slow: 8000 },
  'ブラック・ホール': { part: 'lab-bt-hole.js', v: '20261216000000' },
  '激流葬': { part: 'lab-bt-torrent.js', v: '20261216000000', slow: 6000 },
};
