// 傾く卓（lab-table45.js）に乗せる札の名簿（MOMOが書く。COLOは形だけ決める）。空なら、どの札も今までどおり。
//   '一覧の名前（lab-harpie など）': { part: './3Dの部品.js', two: './2Dの部品.js'（任意） }
// 2Dの部品の約束：export async function load?()、export function play({ host, root, onDone }) → { close() }
//   host＝卓の窓口（fx3dCard など）、root＝卓の shadow root。出す要素は自分で作って自分で片付け、終わったら onDone() を1回呼ぶ
export default { 'lab-harpie': { part: './lab-harpie45.js?v=20261206011954', two: './lab-harpie-2d.js' }, 'lab-hole': { part: './lab-hole45-table.js?v=20261206034006', two: './lab-hole-2d.js' } };
