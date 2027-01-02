// 場面の撮影台（web/scene-check.html?case=名前）：決めた盤面から始めて、決めた手を自動で進める。ふだんの対戦では使わない（試作版の duel/ の中だけ）。
// 盤面と手は「札の番号（code）」で書く。同じ盤面は、エンジンだけでも（ブラウザなしで）最後まで進められる（test/scenes.test.ts が確かめる）。
import { createGame, moveCard, legalActions } from '../engine/game.js?v=20270102-1038-bc15240044';
import { CARD_POOL } from '../data/cardpool.js?v=20270102-1038-bc15240044';
import { DECKS } from '../data/decks.js?v=20270102-1038-bc15240044';
                                                                      

const FILLER = '4739'; // 千眼の邪教神（効果を使わせない埋め草）

/** CPU同士の本物の対戦（自動の対戦・画面を通す数戦）：real＝全デッキの2つと乱数、both＝自分の側も CPU が打つ */
                                                                   
                       
                  
                                                                                              
                                               
                                    
                                    
                
                   
                                                                               
                                          
                                                                                                                                                          
 
/** 手の書き方：{ do:'activate', code } など。answer は選択待ちへの答え */
                  
                                                   
                                                       
                                                                    
                                                          
                                                          
                                                                                            
                                                                    
                                                   
                                                                 
                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               
                                                                                   
                        
                                                                    
                         
                         
                                                                        
                      
                                  
                                                        
                                                       
                                                              
                                                     
                                                   
                                                                                                                                                                                                                                 
                                      
                
                
 

const S0 = [0, 500, 1000, 1800, 2800, 4200]; // 標準の撮影の時刻（ms）
const dragons = ['6118', '7094', '7193', '4007', '6076']; // 未来融合の素材（ドラゴン族 5体）

export const SCENES          = [
  {
    id: 'win-direct', title: '勝ちの画面：直接攻撃1回で相手のLPが0になる（54番）', say: '12-23 CODE：勝った時に、何が起きたか・次に何を押すかが分かるか',
    check: '決着の3秒後・8秒後：勝ちの表示が読める・次に押す所が分かる・文字が切れない',
    first: 0, turn: 3, lp: [8000, 100], sides: [{ mzone: ['6118'], hand: [FILLER] }, { hand: [FILLER] }],
    steps: [{ name: 'バトルへ', spec: { do: 'nextPhase', to: 'battle' }, shots: [300] }, { name: '直接攻撃で勝つ', spec: { do: 'attack', code: '6118', target: null }, shots: [0, 1000, 2000, 3000, 5000, 8000] }],
  },
  {
    id: 'mc-ra', title: 'マリクリバース：ラーの翼神竜の召喚（③でLPを払って攻守アップ）', say: '12-23 先輩の目の点検：ラーを3体リリースで召喚 → ③ 100LPになるまでLPを払い、攻守が上がる',
    check: '召喚の演出が出る（2Dに落ちない）。LPが減る数字と攻守アップが分かる。文字が切れない。終わる',
    first: 0, turn: 3, sides: [{ hand: ['5000', FILLER], mzone: ['6118', '7094', '4007'] }, { hand: [FILLER] }],
    steps: [{ name: 'ラーを3体リリースで召喚', spec: { do: 'summon', code: '5000', tributes: ['6118', '7094', '4007'] }, shots: [0, 500, 1000, 1800, 2800, 4200, 6000, 8000] }],
  },
  {
    id: 'mc-lava', title: 'マリクリバース：溶岩魔神ラヴァ・ゴーレムを相手の場に出す', say: '12-23 先輩の目の点検：相手のモンスター2体をリリースして、相手の場に特殊召喚',
    check: '相手の2体が消えて、相手の場にラヴァ・ゴーレムが出る。演出か2Dか、何が起きたか分かる',
    first: 0, turn: 3, sides: [{ hand: ['5496', FILLER] }, { mzone: ['6118', '7094'], hand: [FILLER] }],
    steps: [{ name: 'ラヴァ・ゴーレムを出す（相手の2体をリリース）', spec: { do: 'summon', code: '5496' }, shots: [0, 500, 1000, 1800, 2800, 4200, 6000] }],
  },
  {
    id: 'mc-xeno', title: 'マリクリバース：X・E・N・Oのリバース（相手モンスターのコントロール奪取）', say: '12-23 先輩の目の点検：太陽の書でX・E・N・Oを表にして、相手のモンスターを奪う',
    check: 'リバースの表示とコントロールが移る動きが分かる。文字が切れない',
    first: 0, turn: 3, sides: [{ hand: ['5431', FILLER], mzone: [{ code: '5035', down: true }] }, { mzone: ['6118'], hand: [FILLER] }],
    steps: [{ name: '太陽の書を発動', spec: { do: 'activate', code: '5431' }, shots: [0, 500, 1000, 1800, 2800, 4200, 6000, 8000] }],
  },
  {
    id: 'token-goat', title: 'トークンが出る重さ：スケープ・ゴート（羊トークン4体）', say: '12-24 先輩「どのデッキもトークンが出る時やたら重い」。演出係の測り用',
    check: '羊トークンが4体、自分の場に出る。出る時にコマが止まらない',
    first: 0, turn: 3, sides: [{ hand: ['4818', FILLER] }, { hand: [FILLER] }],
    steps: [{ name: 'スケープ・ゴートを発動', spec: { do: 'activate', code: '4818' }, shots: [0, 1000, 2800, 4200, 6000, 8000, 10000] }],
  },
  {
    id: 'mc-ojama', title: 'マリクリバース：おジャマトリオ（相手の場におジャマトークン3体）', say: '12-23 先輩の目の点検：相手の場に守備表示のおジャマトークン3体',
    check: 'トークンが3体、相手の場に出る。何が起きたか分かる',
    first: 0, turn: 3, sides: [{ hand: ['5738', FILLER], set: ['5738'] }, { hand: [FILLER] }],
    steps: [{ name: 'おジャマトリオを発動', spec: { do: 'activate', code: '5738' }, shots: [0, 1000, 2800, 4200, 6000, 7000, 8000, 8500, 9000, 9500, 10000, 10500, 11000, 12000, 13500] }],
  },
  {
    id: 'mc-seal', title: 'マリクリバース：生贄封じの仮面（お互いリリースできない）', say: '12-23 先輩の目の点検：生贄封じの仮面を発動した後、アドバンス召喚ができない',
    check: '発動が分かる。リリースが要る札が使えない理由が出る',
    first: 0, turn: 3, sides: [{ hand: ['4041', FILLER], mzone: ['6118', '7094'], set: ['5106'] }, { hand: [FILLER] }],
    steps: [{ name: '生贄封じの仮面を発動', spec: { do: 'activate', code: '5106' }, shots: [0, 500, 1000, 1800, 2800, 4200, 6000] }],
  },
  {
    id: 'mc-parasite', title: 'マリクリバース：寄生虫パラサイドのリバース（相手のデッキに混ざる。※相手がドローして場に出る所は、山の並びを決められず撮れない→実戦で見る）', say: '12-23 先輩の目の点検：太陽の書でパラサイドを表にして相手のデッキへ。相手がドローしたら相手の場に特殊召喚＋1000ダメージ',
    check: 'デッキに混ざる動き・相手がドローして場に出る動き・1000ダメージが分かる',
    first: 0, turn: 3, sides: [{ hand: ['5431', FILLER], mzone: [{ code: '4769', down: true }] }, { hand: [FILLER], deck: [] }],
    steps: [{ name: '太陽の書を発動', spec: { do: 'activate', code: '5431' }, shots: [0, 500, 1000, 1800, 2800, 4200] },
      { name: 'ターンを終える（相手がドロー）', spec: { do: 'endTurn' }, shots: [500, 1500, 3000, 5000, 8000] }],
  },
  {
    id: 'mc-parasite-draw', title: 'マリクリバース：寄生虫パラサイドを相手が引く（相手の場に表側守備で特殊召喚・相手に1000ダメージ・相手の表側モンスターが昆虫族）', say: 'CODE 12-24（残り表60番）：通し遊びで一度も起きない、相手のドローで出る所を撮る',
    check: 'ターンを終えると、CPUがドローした寄生虫パラサイドがCPUの場に表側守備表示で出て、CPUのLPが1000減る。CPUの場の表側モンスターが昆虫族になる（札を押すと種族が昆虫族）。何が起きたかが記録と演出で分かる。止まらない',
    first: 0, turn: 3, sides: [{ hand: [FILLER], deck: ['4769'] }, { hand: [FILLER], mzone: ['6118'], top: [{ code: '4769', from: 'opp' }] }],
    steps: [{ name: '卓が開き終わるのを待つ', spec: { do: 'wait' }, shots: [2500] },
      { name: 'ENDを押す（もう一度で確定）', spec: { do: 'click', sel: '.ov-r' }, shots: [400] },
      { name: 'ENDをもう一度押してターンを渡す（CPUがドローして、寄生虫パラサイドが出る）', spec: { do: 'click', sel: '.ov-r' }, shots: [1000, 2500, 4000, 6000, 9000, 12000, 16000] }],
  },
  {
    id: 'hand-destruction', title: '手札抹殺', say: '手札抹殺発動時にカードがフィールドに置かれない',
    check: '手札抹殺が魔法ゾーンに置かれ、発動時エフェクトが出てから、手札が捨てられてドローする',
    sides: [{ hand: ['4821', FILLER, FILLER] }, { hand: [FILLER, FILLER, FILLER] }],
    steps: [{ name: '手札抹殺を発動', spec: { do: 'activate', code: '4821' }, shots: S0 }],
  },
  {
    id: 'opp-chickenrace', title: '相手が自分のチキンレースを使う', say: '相手が自分のチキンレースを使用した際もまず、発動時エフェクトを入れて、のちに破壊とかして',
    check: '相手のフィールドゾーンに置かれ、発動時エフェクトが出てから、こちらのフィールド魔法が壊れる',
    first: 1, turn: 4, sides: [{ fz: '7916' }, { hand: ['11851', FILLER] }],
    cpu: [{ code: '11851', zone: 'hand' }],
    steps: [{ name: 'CPUの発動を見る', spec: { do: 'wait' }, shots: [0, 700, 1500, 2400, 3500, 5000, 7000] }],
  },
  {
    id: 'opp-pay-say', title: 'CPUがLPを払って発動する時の一言（早すぎた埋葬・138番）', say: '結果が先：CPUの発動の一言が、札が場に見える前・LPを払って減る前に出る（ラー・死皇帝の陵墓・チキンレース）',
    check: 'CPUの早すぎた埋葬が場に見えて、発動の窓が閉じて、見えるLPが800減ってから、CPUの一言が出る',
    first: 1, turn: 4, sides: [{ hand: [FILLER], set: ['4909'] }, { hand: ['4966', FILLER], gy: ['4041'] }], // 自分にサイクロンを伏せる：チェーンの問いが出て、発動と処理が別の時に届く（ふだんの対戦で一言が出る形）
    cpu: [{ code: '4966', zone: 'hand' }],
    steps: [{ name: 'CPUの発動を見る', spec: { do: 'wait' }, shots: [0, 1500, 3000, 4500, 6000, 8000, 10000] }],
  },
  {
    id: 'counter-chain', title: 'カウンター罠でチェーン2', say: 'カウンタートラップ発動時にもチェーンマークを出し、適切な間隔で進行するように設定',
    check: '鎖と番号（1・2）が出て、読める間を置いてから、神の宣告 → 死者蘇生の順に処理される',
    sides: [{ hand: ['4842', FILLER], gy: ['4041'] }, { set: ['4861'], hand: [FILLER] }],
    cpu: [{ code: '4861', zone: 'szone', topCode: '4842' }],
    steps: [{ name: '死者蘇生を発動', spec: { do: 'activate', code: '4842' }, shots: [0, 500, 1000, 1700, 2500, 3500, 5000] }],
  },
  {
    id: 'chain-cpu-living', title: 'CPUがチェーンしてリビングデッドの呼び声を発動', say: 'これチェーンだと思うんだけどチェーンエフェクトが出てない（相手がチェーンして発動した時）',
    check: '自分のサイクロンに、CPUが伏せたリビングデッドの呼び声でチェーン。鎖と番号（1・2）が出て、読める間を置いてから処理される',
    sides: [{ set: ['4909'], hand: [FILLER] }, { set: ['4989'], gy: ['6118'], hand: [FILLER] }],
    cpu: [{ code: '4989', zone: 'szone', topCode: '4909' }],
    steps: [{ name: 'サイクロンを発動', spec: { do: 'activate', code: '4909' }, shots: [0, 1000, 2500, 5000, 7000, 8500, 9300, 9800, 10300, 10800, 11300, 12000, 14000, 16000] }],
  },
  {
    id: 'future-fusion', title: '未来融合', say: '未来融合の効果発動で炎と矢印が出ない',
    check: '未来融合の発動・①の効果に、縁の光や炎・矢印が出ない（出るのは発動時エフェクトだけ）',
    sides: [{ hand: ['6782', FILLER], extra: ['5502'], deck: dragons }, { hand: [FILLER] }],
    steps: [
      { name: '未来融合を発動', spec: { do: 'activate', code: '6782' }, shots: S0 },
      { name: 'ターンを終える', spec: { do: 'endTurn' }, shots: [2500, 6000] },
    ],
  },
  {
    id: 'demon-axe', title: 'デーモンの斧', say: 'デーモンの斧（装備）の効果発動の見え方',
    check: '装備の矢印と光が装備先に出る（未来融合とちがい、出てよい）',
    sides: [{ hand: ['4310', FILLER], mzone: ['6118'] }, { hand: [FILLER] }],
    steps: [{ name: 'デーモンの斧を発動', spec: { do: 'activate', code: '4310' }, shots: S0 }],
  },
  {
    id: 'hexagram', title: '六芒星の呪縛', say: '六芒星の呪縛（デバフ）の見え方',
    check: '相手のモンスターに「攻撃できない・表示形式を変えられない」の印が付く。つながりの光が出る',
    sides: [{ set: ['4355'], hand: [FILLER] }, { mzone: ['6118'], hand: [FILLER] }],
    steps: [{ name: '六芒星の呪縛を発動', spec: { do: 'activate', code: '4355' }, shots: S0 }],
  },
  {
    id: 'guard-ctr', title: 'マジック・ガードナーのカウンター（ガラスのおはじき）', say: 'マジックガードナーのカウンターを製作して、物理的にカードに乗せたい',
    check: '軽量化の上に、マジック・ガードナーのカウンターの数だけガラスのおはじきが乗る。サイクロンで軽量化が破壊される代わりに、粒が1つ取り除かれる',
    sides: [{ hand: ['5395', '5395', '4909'], up: ['6215'] }, { hand: [FILLER] }],
    auto: Array.from({ length: 6 }, () => ({ do: 'answer'         , pick: ['6215'], yes: true })), // 対象は軽量化
    steps: [{ name: 'マジック・ガードナーを発動', spec: { do: 'activate', code: '5395' }, shots: S0 }, { name: 'マジック・ガードナーをもう1枚発動', spec: { do: 'activate', code: '5395' }, shots: S0 }, { name: 'サイクロンで軽量化を壊す', spec: { do: 'activate', code: '4909' }, shots: S0 }],
  },
  {
    id: 'guard-toon', title: 'マジック・ガードナーのカウンター：トゥーン・ワールドに乗せる（手札から発動した永続魔法）', say: 'マジック・ガードナーのカウンターが、トゥーン・ワールドに置いた時にまったく出ていない（iPhone・本当の対戦）',
    check: '手札から発動したトゥーン・ワールドの上に、ガードのカウンターの粒が出る（390×714でも）',
    sides: [{ hand: ['4798', '5395', FILLER] }, { hand: [FILLER] }],
    auto: Array.from({ length: 6 }, () => ({ do: 'answer'         , pick: ['4798'], yes: true })), // 対象はトゥーン・ワールド
    steps: [{ name: 'トゥーン・ワールドを発動', spec: { do: 'activate', code: '4798' }, shots: S0 }, { name: 'マジック・ガードナーを発動', spec: { do: 'activate', code: '5395' }, shots: S0 }],
  },
  {
    id: 'magic-ctr', title: '魔力カウンターの立体のおはじき', say: 'マジックガードナーのカウンターを製作して、物理的にカードに乗せたい（ガラスのおはじき）',
    check: '熟練の黒魔術師の上に、魔力カウンターの数だけガラスのおはじきが乗る。札の名前・攻守・数字を隠さない。増えると上から乗り、減ると1つ消える',
    sides: [{ hand: ['8136', FILLER], mzone: ['5649'], deck: ['8136'] }, { hand: [FILLER] }],
    auto: [{ do: 'answer', yes: true }],
    steps: [{ name: '魔力掌握を発動', spec: { do: 'activate', code: '8136' }, shots: S0 }],
  },
  {
    id: 'mana-search', title: '魔力掌握のサーチ', say: '魔力掌握の効果で魔力掌握を手札に加える際のアニメーションがなかった',
    check: 'デッキから札が飛んで手札に入り、「手札に加えた：「魔力掌握」」と出る（ドローとは別の文）',
    sides: [{ hand: ['8136', FILLER], mzone: ['5649'], deck: ['8136'] }, { hand: [FILLER] }],
    auto: [{ do: 'answer', yes: true }],
    steps: [{ name: '魔力掌握を発動', spec: { do: 'activate', code: '8136' }, shots: S0 }],
  },
  {
    id: 'hand-trigger', title: '手札で発動する効果', say: '全てのカードの効果発動時に発動時エフェクトを適応して（手札はその場所で）',
    check: '手札のその札の上で光り、そのあと効果の窓 → 処理',
    sides: [{ hand: ['7106', FILLER], deck: ['5533'] }, { hand: [FILLER] }],
    steps: [{ name: '墓守の司令官の効果', spec: { do: 'activate', code: '7106' }, shots: S0 }],
  },
  {
    id: 'gy-effect', title: '墓地で発動する効果', say: '全てのカードの効果発動時に発動時エフェクトを適応して（墓地はその場所で）',
    check: '墓地の束の一番上で光り、そのあと効果の窓 → 処理',
    sides: [{ gy: ['6949'], deck: ['6949'], hand: [FILLER] }, { hand: [FILLER] }],
    steps: [{ name: 'ディアボリックガイの効果', spec: { do: 'activate', code: '6949' }, shots: S0 }],
  },
  {
    id: 'advance-lv7', title: 'レベル7のアドバンス召喚', say: 'レベル5以上の召喚の演出（3D演出が優先）',
    check: 'リリースが先に消え、召喚の演出が出る。演出が重ならない',
    sides: [{ hand: ['4041', FILLER], mzone: ['6118', '7094'] }, { hand: [FILLER] }],
    steps: [{ name: 'ブラック・マジシャンをアドバンス召喚', spec: { do: 'summon', code: '4041', tributes: ['6118', '7094'] }, shots: S0 }],
  },
  {
    id: 'hand-views', title: '操作・卓の形の切り替え', say: '手札の2つの見え方（ふだん・卓）。操作の形は無くなった',
    check: '2つの形とも、卓の端が全部入る',
    sides: [{ hand: ['4821', FILLER, FILLER, FILLER], mzone: ['6118'], set: ['4355'], fz: '7916', gy: ['4041'] }, { mzone: ['7094'], set: ['5400'], hand: [FILLER, FILLER] }],
    steps: [
      { name: 'ふだんの形', spec: { do: 'wait' }, shots: [800] },
      { name: '卓を見る形', spec: { do: 'view', mode: 'look' }, shots: [900] },
      { name: 'ふだんへ戻す', spec: { do: 'view', mode: 'normal' }, shots: [900] },
    ],
  },
  {
    id: 'opp-turn-view', title: '相手の番の見え方', say: '相手のターン中は常に手札が見えている・どちらの番か色で分かる・フェイズは盤の真ん中に表示',
    check: '相手の番でも自分の手札の扇が開いたまま。CPUのLPの欄と相手側のマスの枠が青、フェイズの軸が進む。相手の手札は裏',
    first: 1, turn: 4, sides: [{ hand: ['4821', FILLER, FILLER], mzone: ['6118'] }, { hand: [FILLER, FILLER, FILLER], mzone: ['7094'] }],
    cpu: [],
    steps: [{ name: 'CPUの番を見る', spec: { do: 'wait' }, shots: [0, 1500, 3500, 6000] }],
  },
  {
    id: 'surrender-btn', title: '左に払った並び（英語のボタン）', say: '左に払う＝Menu・Log・Undo・Surrender・Exit。最初の番から降参が出る',
    check: 'Menu／Log／Undo の段と Surrender／Exit の段。英語の太字。Surrender・Exit は押すと Tap again で確認',
    turn: 1, sides: [{ hand: [FILLER, FILLER], mzone: ['6118'] }, { hand: [FILLER, FILLER], mzone: ['7094'] }],
    steps: [{ name: '左に払った形', spec: { do: 'view', mode: 'ops' }, shots: [900] }, { name: '下に払った形', spec: { do: 'view', mode: 'look' }, shots: [900] }],
  },
  {
    id: 'opp-search', title: '相手のサーチ（効果の窓）', say: '相手がカードをサーチして効果が見れる際も、効果の窓は出してください',
    check: '相手がデッキから探して見せた札の横（下）に、札の名前・種類・効果の文の窓が出る。相手の手札は裏のまま',
    first: 1, turn: 4, sides: [{ hand: [FILLER, FILLER] }, { hand: ['5328', FILLER], deck: ['5017', '5244', '5503'] }],
    cpu: [{ code: '5328', zone: 'hand' }],
    steps: [{ name: 'CPUのサーチを見る（窓が出たまま止まる）', spec: { do: 'wait' }, shots: [7000, 8000, 9000, 10000, 12000, 14000] }, { name: '確認した を押す', spec: { do: 'tap', sel: '.cpu-eff-ok' }, shots: [300, 900, 1800] }],
  },
  {
    id: 'draw-open', title: '自分のドローで手札が開く', say: '自分のターンでドローしたら手札を展開している状態に必ずしてください',
    check: '相手の番に左へ払って操作の形にしても、自分の番になってドローしたら、手札が開いたふだんの形に戻る',
    first: 1, turn: 4, sides: [{ hand: ['4821', FILLER, FILLER] }, { hand: [FILLER, FILLER] }],
    cpu: [],
    steps: [{ name: '操作の形にする', spec: { do: 'view', mode: 'ops' }, shots: [300] }, { name: '自分の番になる', spec: { do: 'wait' }, shots: [1500, 3500, 6000] }],
  },
  {
    id: 'flip-metamorpot', title: 'リバース効果：メタモルポット（戦闘でリバース）', say: '自分が攻撃 → 相手の裏守備のメタモルポットがリバース → お互い手札を全部捨てて5枚引く',
    check: '①メタモルポットが光り、名前と効果がセリフ欄に出る ②お互いの手札が墓地へ ③5枚引く、が順に見える。終わった画面に飛ばない',
    first: 0, turn: 3, sides: [{ mzone: ['6118'], hand: [FILLER, FILLER] }, { mzone: [{ code: '4597', down: true }], hand: [FILLER, FILLER, FILLER] }],
    steps: [{ name: 'バトルへ', spec: { do: 'nextPhase', to: 'battle' }, shots: [300] }, { name: '攻撃する', spec: { do: 'attack', code: '6118', target: '4597' }, shots: [300, 700, 1000, 1250, 1500, 1750, 2000, 2300, 2700, 3200, 4000, 5500, 8000] }],
  },
  {
    id: 'blackflame', title: '終焉の焔：黒焔トークン2体（そのターンは召喚できない）', say: '「トゥーンデッキ変わってます。すぐに適応して」（先輩 12-25・162番）',
    check: '①終焉の焔の確認の窓 → ②自分の場に「黒焔トークン」2体が守備表示で出る ③終焉の焔は墓地へ ④手札の仮面竜は、そのターン召喚・特殊召喚できない（押しても召喚が出ない）。セットはできる',
    first: 0, turn: 3, sides: [{ hand: ['7454', '6118', FILLER] }, { hand: [FILLER, FILLER] }],
    steps: [{ name: '終焉の焔を発動', spec: { do: 'activate', code: '7454' }, shots: [300, 800, 1500, 2500, 4000, 6000] }, { name: '待つ', spec: { do: 'wait' }, shots: [500, 2000] }],
  },
  {
    id: 'attack-break', title: '攻撃が通って割れる', say: '攻撃宣言のあと、間を置いてから割れるように（先輩 12-17）',
    check: '攻撃宣言 → 読める間 → 相手のモンスターが割れる',
    first: 0, turn: 3, sides: [{ mzone: ['6118'], hand: [FILLER] }, { mzone: ['7094'], hand: [FILLER] }],
    steps: [{ name: 'バトルへ', spec: { do: 'nextPhase', to: 'battle' }, shots: [300] }, { name: '攻撃する', spec: { do: 'attack', code: '6118', target: '7094' }, shots: [300, 700, 1100, 1500, 2000, 2600, 3400] }],
  },
  {
    id: 'attack-both', title: '相打ち', say: '攻撃宣言のあと、間を置いてから割れるように（先輩 12-17）',
    check: '攻撃宣言 → 読める間 → 両方が割れる',
    first: 0, turn: 3, sides: [{ mzone: ['6118'], hand: [FILLER] }, { mzone: ['6118'], hand: [FILLER] }],
    steps: [{ name: 'バトルへ', spec: { do: 'nextPhase', to: 'battle' }, shots: [300] }, { name: '攻撃する', spec: { do: 'attack', code: '6118', target: '6118' }, shots: [300, 700, 1100, 1500, 2000, 2600, 3400] }],
  },
  {
    id: 'attack-direct', title: '直接攻撃', say: '攻撃宣言のあと、間を置いてから割れるように（先輩 12-17）',
    check: '攻撃宣言 → 読める間 → LPが減る数字',
    first: 0, turn: 3, sides: [{ mzone: ['6118'], hand: [FILLER] }, { hand: [FILLER] }],
    steps: [{ name: 'バトルへ', spec: { do: 'nextPhase', to: 'battle' }, shots: [300] }, { name: '攻撃する', spec: { do: 'attack', code: '6118', target: null }, shots: [300, 700, 1100, 1500, 2000, 2600, 3400] }],
  },
  {
    id: 'cpu-direct-attack', title: 'CPUの直接攻撃：矢印が手前（自分の側）へ', say: '先輩 12-22「ダイレクトアタックの方向をこちらにむけて」（相手のバトルフェイズ・手札は開いたまま・確認中）',
    check: 'CPUが直接攻撃した時、攻撃の矢印が相手の札から手前（自分の陣地の奥・画面の下）へ伸び、赤く光るのも自分の側',
    first: 1, turn: 4, sides: [{ hand: [FILLER, FILLER, FILLER], set: ['6278'] }, { mzone: ['6118'], hand: [FILLER] }],
    cpu: [{ code: '6118', act: 'battle' }, { code: '6118', act: 'direct' }],
    steps: [{ name: '相手のバトルフェイズ・直接攻撃を見る', spec: { do: 'wait' }, shots: [2000, 4000, 6000, 6150, 6300, 6450, 6600, 6750, 6900, 7050, 7200, 7350, 7500, 8000, 10000] }],
  },
  {
    // 170番（画面係X 12代目 12-27）：通し遊びの決着はCPUの勝ち（CPUの攻撃で自分のLPが0）。win-direct（自分の勝ち）は3.8秒で窓が出るが、通し遊びでは5〜14秒かかった
    id: 'lose-direct', title: '負けの画面：CPUの直接攻撃1回で自分のLPが0になる（170番）', say: '170番：決着の帯「あなたの負け…」とCPUの最後のセリフは同時（帯と場所は重ならない）、帯が消えたら結果の窓（4秒以内）',
    check: 'CPUの直接攻撃で自分のLPが0 → 帯「あなたの負け…」とCPUのセリフが同時 → 帯が消えたら結果の窓。決着から窓まで4秒以内・文字が切れない',
    first: 1, turn: 4, lp: [100, 8000], sides: [{ hand: [FILLER, FILLER, FILLER] }, { mzone: ['6118'], hand: [FILLER] }],
    cpu: [{ code: '6118', act: 'battle' }, { code: '6118', act: 'direct' }],
    steps: [{ name: 'CPUの直接攻撃で負ける', spec: { do: 'wait' }, shots: [2000, 4000, 6000, 8000, 10000] }],
  },
  {
    // 163番（画面係X 11代目 12-26）：T3のバトルで「CPUが発動：トゥーン・ヂェミナイ・エルフ」の窓の［OK 処理へ］が効かず止まった（出たり出なかったり）
    id: 'cpu-gemini-trigger', title: 'CPUの直接攻撃のダメージで、トゥーン・ヂェミナイ・エルフの効果（手札を1枚捨てる）', hold: true, chainWait: 'wait',
    say: '163番：戦闘ダメージの後に出る「CPUが発動」の窓の［OK 処理へ］を押すと、すぐ処理へ進む（押しても進まない止まりを出さない）',
    check: '直接攻撃のダメージ → 「CPUが発動：トゥーン・ヂェミナイ・エルフ」の窓 → 下の楕円の OK を押す → 窓が閉じて手札が1枚墓地へ。止まらない',
    first: 1, turn: 4, sides: [{ hand: [FILLER, FILLER, FILLER] }, { mzone: ['5476'], up: ['4798'], hand: [FILLER] }],
    cpu: [{ code: '5476', act: 'battle' }, { code: '5476', act: 'direct' }],
    steps: [{ name: 'CPUの直接攻撃とヂェミナイ・エルフの窓（門は、ダメージの直後に墓地の一覧を開いてから、下の楕円の OK を指で押す）', spec: { do: 'wait' }, shots: [2000, 4000, 6000, 8000, 10000] }],
  },
  {
    id: 'moon-grave', title: '月の書：裏返ってから墓地へ', say: '月の書を発動した際にモンスターが裏返ると同時に月の書が墓地に行った。裏返る、その後で墓地へ、を間を開けて',
    check: '相手のモンスターが裏守備に裏返る → 少し間 → 月の書が墓地へ。同時にならない',
    sides: [{ hand: ['5432', FILLER], mzone: ['6118'] }, { mzone: ['7094'], hand: [FILLER] }],
    steps: [{ name: '月の書を発動', spec: { do: 'activate', code: '5432' }, shots: [300, 900, 1500, 2100, 2700, 3400, 4300] }],
  },
  {
    id: 'opp-moon-grave', title: '相手の月の書', say: '全てのカードは効果処理後にそのカードが墓地に行くように。如何なる時も（相手の番）',
    check: '自分のモンスターが裏返る → 少し間 → 相手の月の書が墓地へ',
    first: 1, turn: 4, sides: [{ mzone: ['6118'], hand: [FILLER] }, { hand: ['5432', FILLER] }],
    cpu: [{ code: '5432', zone: 'hand' }],
    steps: [{ name: 'CPUの月の書を見る', spec: { do: 'wait' }, shots: [1500, 2500, 3500, 4500, 5500, 7000] }],
  },
  {
    id: 'cyclone-grave', title: 'サイクロン：壊れてから墓地へ', say: '全てのカードは効果処理後にそのカードが墓地に行くように（破壊）',
    check: '相手の伏せ札が壊れる → 少し間 → サイクロンが墓地へ',
    sides: [{ hand: ['4909', FILLER] }, { set: ['4355'], hand: [FILLER] }],
    steps: [{ name: 'サイクロンを発動', spec: { do: 'activate', code: '4909' }, shots: [300, 900, 1500, 2100, 2700, 3400, 4300] }],
  },
  {
    id: 'revive-grave', title: '死者蘇生：特殊召喚してから墓地へ', say: '全てのカードは効果処理後にそのカードが墓地に行くように（特殊召喚）',
    check: '墓地のモンスターが場に出る → 少し間 → 死者蘇生が墓地へ',
    sides: [{ hand: ['4842', FILLER], gy: ['4041'] }, { hand: [FILLER] }],
    steps: [{ name: '死者蘇生を発動', spec: { do: 'activate', code: '4842' }, shots: [300, 900, 1500, 2100, 2700, 3400, 4300] }],
  },
  {
    id: 'raikou-shrink', title: '自分のライコウの選択中に、CPUが収縮をチェーン', hold: true, chainWait: 'wait',
    say: 'これはライコウと収縮の窓がダブってる。処理をひとつひとつ丁寧にやる（12-24）',
    check: '「CPUが発動（収縮）」の窓 → ［処理へ］→ 収縮の処理 → そのあとでライコウの「破壊するカードを選ぶ」が出る。答えや確認を求める物が同時に2つ出ない',
    first: 1, turn: 3, sides: [{ mzone: [{ code: '7595', down: true }], hand: [FILLER] }, { mzone: ['7094'], hand: ['5355', FILLER] }],
    cpu: [{ code: '', act: 'battle' }, { code: '7094', act: 'attack' }, { code: '5355', zone: 'hand', topCode: '7595' }],
    steps: [{ name: 'CPUの攻撃でライコウが表になり、CPUが収縮をチェーン', spec: { do: 'wait' }, shots: [1000, 2500, 4000, 6000, 8000, 10000, 13000] },
      // 95番（画面係X 10代目 12-25）：窓の［処理へ］を人と同じく押して、ライコウの「破壊するカードを選ぶ」（0〜1枚）の案内まで進める
      { name: '収縮の窓の［処理へ］を押す', spec: { do: 'tap', sel: '#askDlg:not([hidden]) [data-askok]', optional: true }, shots: [600, 1500, 3000] },
      { name: '次の窓があれば［処理へ］を押す', spec: { do: 'tap', sel: '#askDlg:not([hidden]) [data-askok]', optional: true }, shots: [600, 1500, 3000] },
      { name: 'ライコウの「破壊するカードを選ぶ」の案内を見る', spec: { do: 'wait' }, shots: [1000, 2500] }],
  },
  {
    id: 'shrink-grave', title: '収縮：攻撃力が変わってから墓地へ', say: '全てのカードは効果処理後にそのカードが墓地に行くように（攻守の変化）',
    check: '相手モンスターの攻撃力が半分になる → 少し間 → 収縮が墓地へ',
    sides: [{ hand: ['5355', FILLER], mzone: ['6118'] }, { mzone: ['7094'], hand: [FILLER] }],
    steps: [{ name: '収縮を発動', spec: { do: 'activate', code: '5355' }, shots: [300, 900, 1500, 2100, 2700, 3400, 4300] }],
  },
  {
    id: 'card-look', title: '札の見た目をそろえる（立体）', say: 'ドローした直後の手札も3Dにして、引いた直後とその後でデザインに差がないように。効果の窓なども全て3Dのものに統一',
    check: 'ドロー直後の札・手札・効果の窓・墓地の一覧の札が、同じ立体の札の見た目。文字（名前・ATK/DEF・種族）が読める',
    sides: [{ hand: ['4821', FILLER, FILLER], gy: ['4041', '6118', '7094'], mzone: ['6118'] }, { hand: [FILLER, FILLER] }],
    steps: [
      { name: '手札抹殺で引き直す', spec: { do: 'activate', code: '4821' }, shots: [900, 2600, 4200, 4700, 5200, 5700, 6300] },
      { name: '墓地の一覧', spec: { do: 'pile', who: 0, kind: 'gy' }, shots: [800] },
    ],
  },
  {
    id: 'hand-demo', title: '手札の動きのデモ（相手の番・自分は伏せた罠あり）', say: '手札の動きのデモ（hand-demo.html）の土台。相手が死者蘇生を発動し、自分が伏せた神の宣告を発動できる',
    check: '相手の発動に、自分の伏せた神の宣告が「発動できる」と返る（光る札は本物のエンジンの答え）',
    first: 1, turn: 4, sides: [{ hand: ['5328', '5017', '5244', '5503', '4739'], set: ['4861'] }, { hand: ['4842', FILLER], gy: ['4041'] }],
    cpu: [{ code: '4842', zone: 'hand' }],
    steps: [{ name: '相手の発動を見る', spec: { do: 'wait' }, shots: [2000, 4000] }],
  },
  {
    id: 'hn-draw', title: '新しい手札の動き：ドローで手札の段が上がる／相手のドロー（?hand=new）', say: 'ドローで手札が1段上がる・相手のドローは相手の扇がせり上がる',
    check: '自分のドローで手札が1段上がり、加わった札が光って下がる。相手のドローでは相手の扇が盤のほうへせり上がる',
    first: 1, turn: 4, sides: [{ hand: ['4821', FILLER, FILLER], deck: ['5017', '5244', '5503'] }, { hand: [FILLER, FILLER, '5017', '5244', '5503'], deck: ['5017', '5244', '5503'] }],
    cpu: [],
    steps: [{ name: '相手の番が終わって、自分がドローする', spec: { do: 'wait' }, shots: [800, 1500, 2100, 2700, 3300, 3700, 4100, 4500, 4900, 5300, 5700, 6100, 6500, 6900, 7300, 7700, 8400, 9200] }],
  },
  {
    id: 'hn-opp5', title: '相手の手札5枚（?hand=new・デモ）', say: '相手の手札は5枚。扇型で、卓のマットに垂直に立ち、先輩から見て左の札ほど手前に重なる',
    check: '相手の手札5枚が、卓の上に垂直に立った扇に見える。先輩から見て左の札ほど手前。LP・中央の段・除外ゾーンに重ならず、中身は見えない',
    first: 0, turn: 3, sides: [{ hand: ['4821', FILLER, FILLER], deck: ['5017', '5244', '5503'] }, { hand: [FILLER, FILLER, '5017', '5244', '5503'], deck: ['5017', '5244', '5503'] }],
    cpu: [], hold: true,
    steps: [{ name: '相手の手札を見る', spec: { do: 'wait' }, shots: [3200, 4500] }],
  },
  {
    id: 'hn-lock', title: '使えない手札の警告：魔法族の里（赤い枠・赤い波紋）', say: '注意書きの箱をやめて、使えない手札の枠を赤く光らせ、原因のカードから赤い波紋が出る。理由の文は、札を押した時の説明に出す',
    check: '手札の魔法カードの枠が赤く光る・魔法族の里に赤い波紋・赤い文字の箱が出ない。魔法カードを押すと、右の欄（スマホは詳細）に理由の文が出る',
    first: 0, turn: 3, sides: [{ hand: ['5017', '5244', FILLER, '4821'], fz: '7916' }, { hand: [FILLER, FILLER] }],
    cpu: [], hold: true,
    steps: [{ name: '手札を見る', spec: { do: 'wait' }, shots: [3000] }, { name: '手札抹殺を押す', spec: { do: 'tap', sel: '#hand0 .card.lockbad' }, shots: [800, 2500] }],
  },
  {
    id: 'hn-lock3', title: '使えない手札が3枚：赤い札が交じる並び（重なりの順番）', say: '赤い札（使えない魔法）が3枚、ふつうの札と交じって並ぶ。重なりの順番は、ほかの札と同じ（左の札ほど後ろ）',
    check: '赤い札が、となりの札の上に出ず、並びの順番どおりに重なる。赤い枠と光は残る',
    first: 0, turn: 3, sides: [{ hand: ['4821', '5017', '4821', '5244', '4821', FILLER], fz: '7916' }, { hand: [FILLER, FILLER] }],
    cpu: [], hold: true,
    steps: [{ name: '手札を見る', spec: { do: 'wait' }, shots: [3000] }],
  },
  {
    id: 'ask-opp-say', title: '相手が召喚した札を、相手のセリフ欄に（卓の上の帯・緑の発動ボタンは出さない）', say: '相手がボマー・ドラゴンを召喚。自分は伏せた神の宣告で返せる。札の名前と効果の全文が、相手のセリフ欄に出る',
    check: '卓の上に［確認］の帯が出ない。画面下に緑の「〜を発動」ボタンが出ない。上に相手の名前＋「ボマー・ドラゴン」＋効果の全文（長ければ中で動かして読める）',
    first: 1, turn: 4, sides: [{ mzone: ['6118'], set: ['4861'], hand: [FILLER] }, { mzone: ['5511'], hand: [FILLER] }],
    hold: true,
    steps: [{ name: '相手の札を、相手のセリフ欄に出す（点検用）', spec: { do: 'asksay' }, shots: [300, 1500, 3000] }],
  },
  {
    id: 'ask-long-text', title: '長い効果の板が、下のボタンの後ろに隠れない（デビルズ・サンクチュアリ）', say: '相手がデビルズ・サンクチュアリを発動。長い文の板の最後の行まで、下の楕円ボタンの上に全部見える',
    check: '紺色の板の最後の行「または、LPを払わずにこのトークンを破壊する。」と板の下の端が、下のボタン（正円・輪を含む）の上に見える',
    first: 1, turn: 4, sides: [{ mzone: ['6118'], set: ['4861'], hand: [FILLER] }, { hand: ['5632', FILLER] }],
    cpu: [{ code: '5632', zone: 'hand' }], hold: true,
    steps: [{ name: 'CPUの発動を待つ', spec: { do: 'wait' }, shots: [2500, 4000] }, { name: '板の「▼」を押して全文にする', spec: { do: 'tap', sel: '#chain .ch-more', optional: true }, shots: [600, 1800] }],
  },
  {
    id: 'sheet-long', title: '詳細の板：長い文の最後の行と発動ボタンが、下のボタンの上に全部見える（デビルズ・サンクチュアリ）', say: '手札のデビルズ・サンクチュアリを選ぶ。説明の板の最後の行と［発動］が、下の楕円ボタンに隠れない',
    check: '板の最後の行「または、LPを払わずにこのトークンを破壊する。」と下の端が、下のボタン（正円・輪を含む）の上に見える',
    hold: true, sides: [{ hand: ['5632', FILLER] }, { hand: [FILLER] }],
    steps: [{ name: '手札のデビルズ・サンクチュアリを選ぶ', spec: { do: 'select', code: '5632' }, shots: [800, 2000] }],
  },
  {
    id: 'chain-ask', title: 'チェーンできる場面：相手の月の書に、伏せた神の宣告でチェーン', say: '相手が月の書を発動した時、自分の伏せ罠（神の宣告）でチェーンできる。楕円＋正円のデモ版（?btn=oval）では、正円を長押し→YES（光る札をタップ）／NO',
    check: '相手の発動の確認の帯が出て、下の正円（CHAIN）が橙に光る。長押しで左YES・右NOが開く',
    first: 1, turn: 4, sides: [{ mzone: ['6118'], set: ['4861'], hand: [FILLER] }, { hand: ['5432', FILLER] }],
    cpu: [{ code: '5432', zone: 'hand' }], hold: true,
    steps: [{ name: 'CPUの月の書を待つ', spec: { do: 'wait' }, shots: [2500, 4000] },
      { name: '窓を押して開く（全文）', spec: { do: 'tap', sel: '#chain .ch-more', optional: true }, shots: [800, 1800] },
      { name: 'もう一度押して閉じる', spec: { do: 'tap', sel: '#chain .ch-more', optional: true }, shots: [800] }],
  },
  {
    id: 'ask-long', chainWait: 'wait', title: '長い文の窓：CPUがD-HERO ダッシュガイを発動（文が長くても「処理へ」が下の帯より上で押せる）', say: '残り表4番（12-23 遊ぶ係・種162・390×714）：文が長いと窓の下の「処理へ」が BACK/NEXT/END の帯の下に隠れて、デュエルが進まなかった',
    check: '窓のボタン（処理へ）が帯より上に全部見えて押せる。カードの文は窓の中でスクロールする',
    first: 1, turn: 4, sides: [{ mzone: ['6118'], hand: [FILLER] }, { mzone: ['6753', '6118'], hand: [FILLER] }],
    cpu: [{ code: '6753', zone: 'mzone' }], hold: true,
    steps: [{ name: 'CPUのダッシュガイを待つ（確かめの窓が出る・処理へが帯の上）', spec: { do: 'wait' }, shots: [1500, 2200] }],
  },
  {
    id: 'chain-target-gone', title: 'チェーン：対象が場を離れたら、矢印と対象の枠が消える', say: '相手の月の書（チェーン1）が自分の仮面竜を対象に。自分が伏せたサンダー・ブレイクで、その仮面竜を破壊（チェーン2）',
    check: 'チェーン2の処理のあと、矢印と対象の枠が残っていない',
    first: 1, turn: 4, sides: [{ mzone: ['6118'], set: ['5544'], hand: [FILLER, FILLER] }, { hand: ['5432', FILLER] }],
    cpu: [{ code: '5432', zone: 'hand' }], hold: true,
    auto: [{ do: 'answer'         , pick: [FILLER], yes: true }, ...Array.from({ length: 5 }, () => ({ do: 'answer'         , pick: ['6118'], yes: true }))], // 1つ目の答え＝捨てる手札（コスト）、あとは対象
    steps: [{ name: 'CPUの月の書を待つ', spec: { do: 'wait' }, shots: [2500] },
      { name: 'サンダー・ブレイクでチェーン', spec: { do: 'activate', code: '5544' }, shots: [800, 1500] },
      { name: '捨てる手札を、これを選ぶ（1）', spec: { do: 'tap', sel: '[data-hnpick]', optional: true }, shots: [800, 1500] },
      { name: '破壊する札（自分の仮面竜）を押す', spec: { do: 'tap', sel: '#board [data-zone="0:mz:0"]' }, shots: [300, 700, 1100, 1400, 1700, 2000, 2300, 2600, 3000, 3500, 4200] },
      { name: '処理が終わるまで見る', spec: { do: 'wait' }, shots: [250, 500, 800, 1100, 1450, 1800, 2200, 2700, 3300, 4000, 5000, 7000] }],
  },
  {
    id: 'fx-hole', title: '演出（案2）：ブラック・ホール（電子盤の点々）', say: '手札のブラック・ホールを発動。電子盤の卓のまま、渦と光が点々で流れ、黒い穴が卓の真ん中に出る（手札とボタンは下がる）',
    check: '穴が全部見える・中心が卓の真ん中・上の端に切れない。始まりで卓が暗くなり、終わりで元の卓に戻る。手札とボタンが演出にかぶらない',
    sides: [{ hand: ['4342', FILLER, '4909'], mzone: ['6118', '4041'] }, { mzone: ['7094', '7193'], set: ['4909'] }],
    steps: [{ name: 'ブラック・ホールを発動', spec: { do: 'activate', code: '4342' }, shots: [300, 4500, 6500, 8000, 9500, 11000, 12500, 14000, 15500, 17000] }],
  },
  {
    id: 'fx-living', title: '演出（案2）：リビングデッドの呼び声（電子盤の点々）', say: '伏せたリビングデッドの呼び声を発動。電子盤の卓のまま、紫の煙と空が点々で流れる',
    check: '煙と空が点々で流れ、卓の真ん中からずれない。終わりで元の卓に戻る',
    sides: [{ hand: [FILLER, '4909'], set: ['4989'], mzone: ['6118'], gy: ['4041', '7094', '7193', '4007'] }, { mzone: ['6076'] }],
    hold: true,
    steps: [{ name: 'リビングデッドの呼び声を発動', spec: { do: 'activate', code: '4989' }, shots: [300, 4500, 6500, 8000, 9500] },
      { name: '3Dの中の札を押して選ぶ（1回目）', spec: { do: 'click', sel: 'body > div button.lab-pm-glow', optional: true }, shots: [900, 3000, 6000, 9000, 12000] },
      { name: '3Dの中の候補（左端のブラック・マジシャン）を押す', spec: { do: 'click', fx: 0.28, fy: 0.34, n: { fx: 0.27, fy: 0.36 }, three: true, optional: true }, shots: [900, 2000] },
      { name: '出すマス（左から3番目）を押す', soft: true, spec: { do: 'tap', sel: '#board [data-zone="0:mz:2"]' }, shots: [900, 2000] },
      { name: '向き（表側攻撃）を、3Dの中で押す', spec: { do: 'click', fx: 0.293, fy: 0.54, n: { fx: 0.4, fy: 0.52 }, three: true }, shots: [900, 3000, 6000, 9000, 12000] }],
  },
  {
    id: 'fx-pit', title: '演出（案2）：奈落の落とし穴（電子盤の点々）', say: '相手の伏せた奈落の落とし穴が、こちらの召喚に発動する。電子盤の卓のまま、渦と光が点々で流れる',
    check: '渦の中心が卓の真ん中からずれない・始まりで卓が暗くなり終わりで戻る・手札とボタンが演出にかぶらない',
    sides: [{ hand: ['4041', FILLER], mzone: ['6118', '7094'] }, { set: ['5400'], hand: [FILLER] }],
    cpu: [{ code: '5400', zone: 'szone' }],
    steps: [{ name: 'ブラック・マジシャンをアドバンス召喚', spec: { do: 'summon', code: '4041', tributes: ['6118', '7094'] }, shots: [300, 8000, 11000, 13000, 15000, 17000, 19000, 21000, 23500, 26000] }],
  },
  {
    id: 'fx-mirror', title: '演出（案2）：ミラーフォース（電子盤の点々）', say: '相手の伏せたミラーフォースが、こちらの攻撃に発動する',
    check: '背景が点々で流れ、卓の真ん中からずれない・終わりで元の卓に戻る',
    first: 0, turn: 3, sides: [{ mzone: ['6118'], hand: [FILLER] }, { mzone: ['7094'], set: ['4887'], hand: [FILLER] }],
    cpu: [{ code: '4887', zone: 'szone' }],
    steps: [{ name: 'バトルへ', spec: { do: 'nextPhase', to: 'battle' }, shots: [300] }, { name: '攻撃する', spec: { do: 'attack', code: '6118', target: '7094' }, shots: [300, 8000, 11000, 13000, 15000, 17000, 19000, 21000, 23500, 26000] }],
  },
  {
    // 231番（即時修正担当 1-1・門A 0121 664）：魔法の筒の効果ダメージで、台のLPが処理の始まりから約2.7秒動かなかった
    id: 'cpu-cylinder', title: 'CPUの伏せた魔法の筒が、こちらの攻撃をはね返す（効果ダメージ・231番）', say: '自分のモンスターで攻撃 → CPUの魔法の筒でその攻撃力分のダメージ',
    check: '効果の処理が始まってから0.5秒以内に、自分の台のLPが動き始める',
    first: 0, turn: 3, sides: [{ mzone: ['6118'], hand: [FILLER] }, { mzone: ['7094'], set: ['5124'], hand: [FILLER] }],
    cpu: [{ code: '5124', zone: 'szone' }],
    steps: [{ name: 'バトルへ', spec: { do: 'nextPhase', to: 'battle' }, shots: [300] }, { name: '攻撃する', spec: { do: 'attack', code: '6118', target: '7094' }, shots: [300, 3000, 6000, 9000, 12000, 15000] }],
  },
  {
    // 234番（即時修正担当 1-1・門A 0426 664 種13）：「置けません：通常召喚…」の知らせが出ている間に、自分の発動の問いの窓が開き、1.8秒重なった
    id: 'toast-ask', title: '「置けません」の知らせの後に、自分の発動の問いの窓が開く（知らせは1つずつ・234番）', say: '通常召喚の後、手札のモンスターを引っ張る（置けません）→ すぐライラの効果を発動',
    check: '問いの窓が開いた時、「置けません」の知らせが消えていて、2つが同時に見えない',
    sides: [{ mzone: ['7592'], hand: [FILLER, FILLER, FILLER] }, { set: ['4842'], hand: [FILLER] }],
    steps: [{ name: '手札のモンスターを通常召喚', spec: { do: 'summon', code: FILLER }, shots: [300, 3000] },
      { name: '手札のもう1枚を上へ払う（置けません）', spec: { do: 'flick', sel: '#hand0 > [data-uid]:nth-child(1)', fy: .5, dy: -260, hold: 60 }, shots: [300] },
      { name: 'ライラの効果を発動', spec: { do: 'activate', code: '7592' }, shots: [300, 1000, 2000, 3500] }],
  },
  {
    // 235番（画面係X 1-1・門A 0835 664/PC）：CPUのセリフが、列で番が来てから話すまでの間に出た「置けません」と重なり、読めない速さで消えた
    id: 'speech-toast', title: '「置けません」とCPUのセリフ（切り札への反応）を続けて出す（知らせは1つずつ・235番）', say: 'サイバー・ダーク・エッジを通常召喚 → 手札を上へ払う（置けません）→ その間にCPUが一言 → もう一度払う',
    check: 'セリフと「置けません」が同時に見えない（セリフは「置けません」が消えてから出る・セリフの間の「置けません」は後から出る）。セリフは2.4秒以上続けて読める',
    sides: [{ hand: ['6831', FILLER, FILLER] }, { hand: [FILLER] }],
    steps: [{ name: 'サイバー・ダーク・エッジを通常召喚', spec: { do: 'summon', code: '6831' }, shots: [300, 4000] },
      { name: '手札の1枚を上へ払う（置けません）', spec: { do: 'flick', sel: '#hand0 > [data-uid]:nth-child(1)', fy: .5, dy: -260, hold: 60 }, shots: [50] },
      { name: 'CPUの一言を列に並べる（切り札への反応と同じ道）', spec: { do: 'asksay', cpu: 'サイバー・ダーク・エッジかぁ……ちょっとピンチかも。' }, shots: [300, 1500, 3000, 4500, 6000, 7500] },
      { name: 'もう一度、手札を上へ払う（置けません）', spec: { do: 'flick', sel: '#hand0 > [data-uid]:nth-child(1)', fy: .5, dy: -260, hold: 60 }, shots: [300, 1500, 3000, 4500] }],
  },
  {
    id: 'fx-cyclone', title: '演出（案2）：サイクロン（電子盤の点々）', say: '手札のサイクロンで相手の伏せ札を壊す',
    check: '背景が点々で流れ、卓の真ん中からずれない・終わりで元の卓に戻る',
    sides: [{ hand: ['4909', FILLER] }, { set: ['4355'], hand: [FILLER] }],
    steps: [{ name: 'サイクロンを発動', spec: { do: 'activate', code: '4909' }, shots: [300, 8000, 11000, 13000, 15000, 17000, 19000, 21000, 23500, 26000] }],
  },
  {
    id: 'fx-reborn', title: '演出（案2）：死者蘇生（電子盤の点々）', say: '手札の死者蘇生で墓地のモンスターを呼び戻す',
    check: '背景が点々で流れ、卓の真ん中からずれない・終わりで元の卓に戻る',
    sides: [{ hand: ['4842', FILLER], gy: ['4041'] }, { hand: [FILLER] }],
    hold: true,
    steps: [{ name: '死者蘇生を発動', spec: { do: 'activate', code: '4842' }, shots: [300, 8000, 11000, 13000] },
      { name: '3Dの中の札を押して選ぶ（1回目）', spec: { do: 'click', sel: 'body > div button.lab-pm-glow', optional: true }, shots: [900, 3000, 6000, 9000, 12000] },
      { name: '出すマス（左から3番目）を押す', soft: true, spec: { do: 'tap', sel: '#board [data-zone="0:mz:2"]' }, shots: [900, 2000] },
      { name: '向き（表側攻撃）を、3Dの中で押す', spec: { do: 'click', fx: 0.293, fy: 0.54, n: { fx: 0.4, fy: 0.52 }, three: true }, shots: [900, 3000, 6000, 9000, 12000] }],
  },
  {
    id: 'fx-terra', title: '演出（案2）：テラ・フォーミング（電子盤の点々）', say: '手札のテラ・フォーミングを発動する',
    check: '背景が点々で流れ、卓の真ん中からずれない・終わりで元の卓に戻る・手札とボタンが演出にかぶらない',
    hold: true, sides: [{ hand: ['5537', FILLER], deck: ['7916', '4739'] }, { hand: [FILLER] }],
    steps: [{ name: 'テラ・フォーミングを発動', spec: { do: 'activate', code: '5537' }, shots: [300, 4000, 8000, 11000] },
      { name: '3Dの中の札を押して選ぶ（出た時だけ）', spec: { do: 'click', sel: 'body > div button.lab-pm-glow', optional: true }, shots: [900, 3000, 6000, 9000, 12000, 15000, 18000, 21000, 24000] }],
  },
  {
    id: 'fx-dimension', title: '演出（案2）：ディメンション・マジック（電子盤の点々）', say: '場のモンスターがいる時に、手札のディメンション・マジックを発動する',
    check: '背景が点々で流れ、卓の真ん中からずれない・終わりで元の卓に戻る・手札とボタンが演出にかぶらない',
    sides: [{ hand: ['5752', '4041'], mzone: ['4041'] }, { hand: [FILLER], mzone: ['6118'] }],
    auto: Array.from({ length: 6 }, () => ({ do: 'answer'         , pick: ['6118'], yes: true })), // どの質問にも「はい」。札を選ぶ時は相手の6118（合わなければ一番上）＝リリースは自分の4041・壊すのは相手の6118
    // 出すマス・壊す相手は auto が自動で答える。途中で手を足して押すと、演出が途中で切れる（棺・鎖の前に終わる）ので、発動の1手だけを長く撮る（部品を初めて読む時は、始まるまで約8秒）
    steps: [{ name: 'ディメンション・マジックを発動', spec: { do: 'activate', code: '5752' }, shots: [300, 1200, 2400, 4000, 6000, 8000, 9500, 11000, 12500, 14000, 15500, 17000, 18500, 20000, 22000, 24000, 26000, 28000, 30000] }],
  },
  {
    id: 'fx-dimension-nofoe', title: '演出：ディメンション・マジック（壊さない形）', say: '相手のモンスターがいない時に、手札のディメンション・マジックを発動する',
    check: '壊す札の無い／自分の札を壊す形でも、3Dの棺と鎖が出る（今の2Dの演出に切り替わらない）・終わりで元の卓に戻る',
    sides: [{ hand: ['5752', '4041'], mzone: ['4041'] }, { hand: [FILLER], mzone: [] }],
    auto: Array.from({ length: 6 }, () => ({ do: 'answer'         , pick: ['4041'], yes: false })),
    steps: [{ name: 'ディメンション・マジックを発動', spec: { do: 'activate', code: '5752' }, shots: [1200, 4000, 8000, 11000, 14000, 17000, 20000, 24000] }],
  },
  {
    id: 'fx-dimension-own', title: '演出：ディメンション・マジック（自分の札を壊す形）', say: '相手のモンスターがいない時に、自分のモンスターを壊す',
    check: '壊す札の無い／自分の札を壊す形でも、3Dの棺と鎖が出る（今の2Dの演出に切り替わらない）・終わりで元の卓に戻る',
    sides: [{ hand: ['5752', '4041'], mzone: ['4041', '6118'] }, { hand: [FILLER], mzone: [] }],
    auto: Array.from({ length: 6 }, () => ({ do: 'answer'         , pick: ['6118'], yes: true })),
    steps: [{ name: 'ディメンション・マジックを発動', spec: { do: 'activate', code: '5752' }, shots: [1200, 4000, 8000, 11000, 14000, 17000, 20000, 24000] }],
  },
  {
    id: 'fx-foolish', title: '演出（案2）：おろかな埋葬（電子盤の点々）', say: '手札のおろかな埋葬で、デッキのモンスターを墓地へ送る',
    check: '背景が点々で流れ、卓の真ん中からずれない・終わりで元の卓に戻る・手札とボタンが演出にかぶらない',
    hold: true, sides: [{ hand: ['5236', FILLER], deck: ['4041', '4739'] }, { hand: [FILLER] }],
    steps: [{ name: 'おろかな埋葬を発動', spec: { do: 'activate', code: '5236' }, shots: [300, 4000, 8000, 11000] },
      { name: '3Dの中の札を押して選ぶ', spec: { do: 'click', sel: 'body > div button.lab-pm-glow', optional: true }, shots: [900, 3000, 6000, 9000, 12000, 15000, 18000, 21000, 24000] }],
  },
  {
    id: 'pick-foolish', title: '選ぶ所（ダイヤ）：デッキから選ぶ（おろかな埋葬）', say: '手札のおろかな埋葬で、デッキのモンスターを3Dの中でダイヤで選ぶ（背景の演出は止まらない）',
    check: 'デッキの候補が3Dの中に並び、ダイヤで選べる。選ぶと墓地へ送られる',
    hold: true, sides: [{ hand: ['5236', FILLER], deck: ['4041', '6118', '7094', '4739'] }, { hand: [FILLER] }],
    steps: [{ name: 'おろかな埋葬を発動', spec: { do: 'activate', code: '5236' }, shots: [2500, 5000, 8000] },
      { name: '3Dの中の札を押して選ぶ', spec: { do: 'click', sel: 'body > div button.lab-pm-glow', optional: true }, shots: [900, 2500, 5000, 8000] }],
  },
  {
    id: 'pick-dealing', title: '選ぶ所：暗黒界の取引（引く→卓に戻る→捨てる札を3Dの中で選ぶ）', say: '手札の暗黒界の取引を発動。引いたあと、捨てる札を3Dの中で選ぶ（途切れず1回で流れる）',
    check: '引く→卓に戻る→捨てる札を選ぶ、が途切れず続く。選んだ札が墓地へ行く',
    hold: true, sides: [{ hand: ['7002', '5017', '5244', '5503', '4739'], deck: ['5017', '5244', '5503'] }, { hand: [FILLER], deck: ['5017', '5244'] }],
    steps: [{ name: '暗黒界の取引を発動', spec: { do: 'activate', code: '7002' }, shots: [3000, 7000, 11000] },
      { name: '捨てる札を押す（1回目：大きく）', spec: { do: 'click', sel: 'body > div [data-uid]' }, shots: [700, 1500] },
      { name: 'もう一度押して決める', spec: { do: 'click', sel: 'body > div [data-uid]' }, shots: [900, 3000, 6000] }],
  },
  {
    id: 'fx-dealing', title: '演出（案2）：暗黒界の取引（電子盤の点々）', say: '手札の暗黒界の取引を発動する',
    check: '背景が点々で流れ、卓の真ん中からずれない・終わりで元の卓に戻る・手札とボタンが演出にかぶらない',
    hold: true, sides: [{ hand: ['7002', '5017', '5244', '5503', '4739'], deck: ['5017', '5244', '5503'] }, { hand: [FILLER], deck: ['5017', '5244'] }],
    steps: [{ name: '暗黒界の取引を発動', spec: { do: 'activate', code: '7002' }, shots: [300, 4000, 8000, 11000] },
      { name: '捨てる札を押す（1回目：大きく）', spec: { do: 'click', sel: 'body > div [data-uid]', optional: true }, shots: [700, 1500] },
      { name: 'もう一度押して決める', spec: { do: 'click', sel: 'body > div [data-uid]', optional: true }, shots: [900, 3000, 6000, 9000, 12000, 15000, 18000, 21000, 24000] }],
  },
  {
    id: 'fx-sword', title: '演出（案2）：光の護封剣（電子盤・卓に残る）', say: '手札の光の護封剣を発動する。剣が卓に残る',
    check: '電子盤の卓の上に、立体の剣が出て残る・卓の背景が元の卓に戻らない・手札とボタンが演出にかぶらない',
    sides: [{ hand: ['4354', FILLER] }, { hand: [FILLER], mzone: ['6118'] }],
    steps: [{ name: '光の護封剣を発動', spec: { do: 'activate', code: '4354' }, shots: [300, 6000, 9000, 11000, 13000, 15000, 17000, 19000, 21000, 24000, 27000, 30000] }],
  },
  {
    id: 'fx-premature', title: '演出（案2）：早すぎた埋葬（電子盤の点々）', say: '手札の早すぎた埋葬で、墓地のモンスターを呼び戻す',
    check: '背景が点々で流れ、卓の真ん中からずれない・終わりで元の卓に戻る・手札とボタンが演出にかぶらない',
    sides: [{ hand: ['4966', FILLER], gy: ['4041'] }, { hand: [FILLER] }],
    hold: true,
    steps: [{ name: '早すぎた埋葬を発動', spec: { do: 'activate', code: '4966' }, shots: [300, 8000, 11000, 13000] },
      { name: '3Dの中の札を押して選ぶ（1回目）', spec: { do: 'click', sel: 'body > div button.lab-pm-glow', optional: true }, shots: [900, 3000, 6000, 9000, 12000] },
      { name: '出すマス（左から3番目）を押す', soft: true, spec: { do: 'tap', sel: '#board [data-zone="0:mz:2"]' }, shots: [900, 2000] },
      { name: '向き（表側攻撃）を、3Dの中で押す', spec: { do: 'click', fx: 0.293, fy: 0.54, n: { fx: 0.4, fy: 0.52 }, three: true }, shots: [900, 3000, 6000, 9000, 12000] }],
  },
  {
    id: 'fx-torrent', title: '演出（案2）：激流葬（電子盤の点々）', say: '相手の伏せた激流葬が、こちらの召喚に発動する',
    check: '背景が点々で流れ、卓の真ん中からずれない・終わりで元の卓に戻る・手札とボタンが演出にかぶらない',
    sides: [{ hand: ['4041', FILLER], mzone: ['6118', '7094'] }, { set: ['5114'], hand: [FILLER] }],
    cpu: [{ code: '5114', zone: 'szone' }],
    steps: [{ name: 'ブラック・マジシャンをアドバンス召喚', spec: { do: 'summon', code: '4041', tributes: ['6118', '7094'] }, shots: [300, 8000, 11000, 13000, 15000, 17000, 19000, 21000, 23500, 26000] }],
  },
  {
    id: 'fx-harpie', title: '演出（案2）：ハーピィの羽根帚（電子盤の点々）', say: '手札のハーピィの羽根帚で、相手の伏せ札を全部壊す',
    check: '背景が点々で流れ、卓の真ん中からずれない・終わりで元の卓に戻る・手札とボタンが演出にかぶらない',
    sides: [{ hand: ['4678', FILLER] }, { set: ['4355', '4861'], hand: [FILLER] }],
    steps: [{ name: 'ハーピィの羽根帚を発動', spec: { do: 'activate', code: '4678' }, shots: [300, 8000, 11000, 13000, 15000, 17000, 19000, 21000, 23500, 26000] }],
  },
  {
    id: 'fx-decree', title: '演出（案2）：神の宣告（電子盤の点々）', say: '相手の伏せた神の宣告が、こちらの死者蘇生にチェーンする',
    check: '背景が点々で流れ、卓の真ん中からずれない・終わりで元の卓に戻る・手札とボタンが演出にかぶらない',
    sides: [{ hand: ['4842', FILLER], gy: ['4041'] }, { set: ['4861'], hand: [FILLER] }],
    cpu: [{ code: '4861', zone: 'szone', topCode: '4842' }],
    steps: [{ name: '死者蘇生を発動', spec: { do: 'activate', code: '4842' }, shots: [300, 8000, 11000, 13000, 15000, 17000, 19000, 21000, 23500, 26000] }],
  },
  {
    id: 'pick-field', title: '選ぶ所（ダイヤ）：場の札を選ぶ（サイクロン）', say: '手札のサイクロンで、相手の伏せ札を選んで壊す',
    check: '選べる相手の伏せ札それぞれの上にダイヤの印が浮く。吹き出しと光る枠も残る。相手の伏せ札の中身は見えない',
    hold: true, sides: [{ hand: ['4909', FILLER] }, { set: ['4355', '4861'], hand: [FILLER] }],
    steps: [{ name: 'サイクロンを発動', spec: { do: 'activate', code: '4909' }, shots: [300, 1500, 3500, 6000] },
      { name: '壊す相手の伏せ札を、発動の光の中で押す', spec: { do: 'tap', sel: '#board [data-zone^="1:st:"] [data-uid]', three: true }, shots: [600, 2000, 4000, 7000] }],
  },
  {
    id: 'pick-gy', title: '選ぶ所（ダイヤ）：墓地から選ぶ（死者蘇生）', say: '手札の死者蘇生で、墓地のモンスターを選ぶ',
    check: '扇の選べる札それぞれの上にダイヤの印が浮く。タップすると色が変わる',
    hold: true, sides: [{ hand: ['4842', FILLER], gy: ['4041', '6118'] }, { hand: [FILLER], gy: ['7094'] }],
    steps: [{ name: '死者蘇生を発動', spec: { do: 'activate', code: '4842' }, shots: [2500, 4500, 7000] }, { name: '墓地の1枚目を、発動の光の中で押す', spec: { do: 'click', fx: 0.285, fy: 0.38, n: { fx: 0.32, fy: 0.38 }, three: true }, shots: [900, 2500] },
      { name: '出すマスを、3Dの中で押す', spec: { do: 'click', fx: 0.26, fy: 0.59, n: { fx: 0.34, fy: 0.526 }, three: true }, shots: [900, 1800] },
      { name: '向き（表側攻撃）を、3Dの中で押す', spec: { do: 'click', fx: 0.18, fy: 0.59, n: { fx: 0.245, fy: 0.526 }, three: true }, shots: [900, 3000, 6000, 9000] }],
  },
  {
    id: 'pick-prem', title: '選ぶ所（ダイヤ）：出すマスを3Dの中で選ぶ（早すぎた埋葬）', say: '手札の早すぎた埋葬で、墓地のモンスターを選び、出すマスを3Dの中で選ぶ',
    check: '扇で選ぶ→3Dの中の空きマスのダイヤを押す→選んだマスに降りる。向きは選ばない（攻撃表示）',
    hold: true, sides: [{ hand: ['4966', FILLER], gy: ['4041', '6118'] }, { hand: [FILLER], gy: ['7094'] }],
    steps: [{ name: '早すぎた埋葬を発動', spec: { do: 'activate', code: '4966' }, shots: [2500, 4500] }, { name: '墓地の1枚目を、発動の光の中で押す', spec: { do: 'click', fx: 0.32, fy: 0.38, n: { fx: 0.4, fy: 0.38 }, three: true }, shots: [900, 2500] },
      { name: '出すマスを、3Dの中で押す', spec: { do: 'click', fx: 0.26, fy: 0.59, n: { fx: 0.34, fy: 0.526 }, three: true }, shots: [900, 3000, 6000, 9000] }],
  },
  {
    id: 'back-in-pick', title: 'BACK：選ぶ窓の間に押す', say: '手札の軽量化の効果で、選ぶ窓が出ている間に、BACKを押す',
    check: 'BACKを押すと、選ぶ窓が閉じて、効果を発動する前（軽量化を場に置いただけ）に戻る',
    hold: true, sides: [{ hand: ['6215', '4007', '4041'] }, { hand: [FILLER] }],
    steps: [{ name: '軽量化を発動（置く）', spec: { do: 'activate', code: '6215' }, shots: [1500] },
      { name: '場の軽量化の効果を発動', spec: { do: 'activate', code: '6215' }, shots: [1500, 3000] },
      { name: '選ぶ窓の間に BACK ボタンを指で押す', spec: { do: 'tap', sel: '.ov-l' }, shots: [300, 1200, 2500] }],
  },
  {
    id: 'back-cpu-turn', title: 'BACK：CPUの番の間に押す（案A）', say: '自分の番に魔法・罠を1枚伏せて、ENDでターンを渡す。CPUの番が動いている間に、BACKを押す',
    check: 'BACKを押すと、CPUの番が止まって消え、自分の番の「ENDを押す前」（エンドフェイズ）に戻る。伏せた札はそのまま場にある。LP・盤面は元通り',
    first: 0, turn: 3, sides: [{ hand: ['4887', FILLER] }, { hand: [FILLER, FILLER, FILLER] }],
    steps: [{ name: 'ミラーフォースを伏せる', spec: { do: 'set', code: '4887', zone: 2 }, shots: [600] },
      { name: 'ENDを押す（もう一度で確定）', spec: { do: 'click', sel: '.ov-r' }, shots: [400] },
      { name: 'ENDをもう一度押してターンを渡す', spec: { do: 'click', sel: '.ov-r' }, shots: [2500, 4500] },
      { name: 'CPUの番の間に BACK ボタンを指で押す', spec: { do: 'tap', sel: '.ov-l' }, shots: [300, 1200, 2500] }],
  },
  {
    id: 'foe-turn-free-trap', title: '相手の番を通す：自分がフリーチェーンの罠（威嚇する咆哮）を伏せている', say: '自分の番を終えて、CPUの番を1つ通す。CPUは攻撃役がいる。ドロー〜エンドの間、卓と手札が動かない',
    check: '相手のドロー・スタンバイ・メイン・バトルの間、卓の位置と大きさが変わらず、自分の手札が出たまま。確認の窓が出る時だけ「発動しない」のボタンが出る',
    first: 0, turn: 3, sides: [{ hand: [FILLER, FILLER, FILLER], set: ['6278'] }, { hand: [FILLER, FILLER, FILLER], mzone: ['7094'] }],
    steps: [{ name: 'ENDを押す（もう一度で確定）', spec: { do: 'click', sel: '.ov-r' }, shots: [400] },
      { name: 'ENDをもう一度押してターンを渡す', spec: { do: 'click', sel: '.ov-r' }, shots: [500, 1000, 1500, 2000, 2500, 3000, 3500, 4000, 6000, 8000, 10000, 12000, 14000, 16000, 18000, 20000] }],
  },
  {
    id: 'roar-free-chain', hold: true, title: '威嚇する咆哮：相手の召喚に、確認の窓で指で押して発動する（フリーチェーン）', say: '先輩 12-22「なぜか威嚇する咆哮がチェーンで発動できない」。自分は伏せてある咆哮1枚。CPUがモンスターを召喚した時の確認で、咆哮を押して発動する',
    check: 'CPUの召喚のあと（バトルフェイズ以外）、伏せた威嚇する咆哮が光る。指で押して発動でき、ログに「このターン、相手は攻撃宣言できない」が出る',
    first: 1, turn: 4, sides: [{ hand: [FILLER, FILLER, FILLER], set: ['6278'] }, { hand: ['5244', FILLER, FILLER] }],
    cpu: [{ code: '5244', act: 'normalSummon' }],
    steps: [{ name: 'CPUの召喚を見る', spec: { do: 'wait' }, shots: [1500, 3000, 4500, 6000] },
      { name: '確認の真ん中の「CHAIN」を指で押す', spec: { do: 'tap', sel: '#ovBar .ov-c[data-ovc]' }, shots: [500] },
      { name: '光っている伏せ札（威嚇する咆哮）を指で押す', spec: { do: 'tap', sel: '[data-zone^="0:st"] [data-uid]' }, shots: [800, 1800] },
      { name: '出てきた「発動」を押す', spec: { do: 'tap', sel: '.acts .btn.act.go', optional: true }, shots: [1000, 2500, 4500], soft: true }],
  },
  {
    id: 'roar-own-turn', hold: true, title: '威嚇する咆哮：自分の番にも、伏せ札を押して発動できる（フリーチェーン）', say: '先輩 12-22「なぜか威嚇する咆哮がチェーンで発動できない」。自分の番のメインフェイズに、伏せてある咆哮を押して発動する',
    check: '伏せ札を押すと「発動」が出て、押すと咆哮が発動する（ログに「このターン、相手は攻撃宣言できない」）。390とPCの両方',
    first: 0, turn: 3, sides: [{ hand: [FILLER, FILLER, FILLER], set: ['6278'] }, { hand: [FILLER, FILLER] }],
    steps: [{ name: '伏せ札を指で押す', spec: { do: 'tap', sel: '[data-zone^="0:st"] [data-uid]' }, shots: [800, 1800] },
      { name: '「発動」を押す', spec: { do: 'tap', sel: '.acts .btn.act.go' }, shots: [1000, 2500, 4500] }],
  },
  {
    id: 'pick-reopen', chainWait: 'wait', title: '選ぶ窓を閉じた後：楕円の真ん中が「PICK」になり、押すと選ぶ窓に戻る（マンジュ・ゴッド）', say: '残り表21番（12-23）：はい・いいえの窓を閉じると、楕円が灰色のNEXTのままで進めなかった',
    check: '窓を閉じたら真ん中が PICK。押すと窓が戻る',
    hold: true, sides: [{ hand: ['5900', FILLER], deck: ['6996'] }, { hand: [FILLER] }],
    steps: [{ name: 'マンジュ・ゴッドを召喚（発動しますか？の窓）', spec: { do: 'summon', code: '5900' }, shots: [2500] }],
  },
  {
    id: 'clock-ctr', title: '相手のフィールドゾーンの幽獄の時計塔：時計カウンターの表示が画面からはみ出さない', say: '残り表33番（12-23）：664で「時計」が画面の右にはみ出した',
    check: '「🕰0 時計」が画面の中に収まる（664・714・844・PC）',
    hold: true, sides: [{ hand: ['5900', FILLER] }, { fz: '6668', hand: [FILLER] }],
    steps: [{ name: '置いたまま見る', spec: { do: 'wait' }, shots: [600] }, { name: '効果の無い札を召喚（残り表35：演出の間は NEXT・END が押せない形になる）', spec: { do: 'summon', code: FILLER }, shots: [300, 1500] }],
  },
  {
    id: 'pick-long', title: '選ぶ所（扇）：説明が長い札（D-HERO ドレッドガイ）。説明の欄の下の端がぼけて、続きがあると分かる', say: '残り表39番（12-23）：選ぶ窓の説明が途中で切れ、続きがあるのか分からない',
    check: '説明の欄の下がぼける。なぞって下まで読むと消える',
    hold: true, sides: [{ hand: ['6215', '6661', '4007'] }, { hand: [FILLER] }],
    steps: [{ name: '軽量化を発動（置く）', spec: { do: 'activate', code: '6215' }, shots: [1500] },
      { name: '場の軽量化の効果を発動', spec: { do: 'activate', code: '6215' }, shots: [1500, 3500] },
      { name: '右の札（ドレッドガイ）を押す：説明の下の端がぼける', spec: { do: 'tap', sel: '.fan-layer .fan-area [data-fan]:last-child' }, shots: [800, 1800] }],
  },
  {
    id: 'pick-window', title: '選ぶ所（扇）：手札から選ぶ（軽量化）。扇のまま前に出て、真ん中の札の効果が読める', say: '手札の軽量化を発動。手札の扇で、デッキに加えるレベル7以上のモンスターを押して真ん中に出し→これを選ぶ',
    check: '白い窓ではなく手札の扇で選ぶ（先輩 12-23）。説明の箱は青い光る板。押した札が真ん中に来て、これを選ぶで進む',
    hold: true, sides: [{ hand: ['6215', '4007', '4041'] }, { hand: [FILLER] }],
    steps: [{ name: '軽量化を発動（置く）', spec: { do: 'activate', code: '6215' }, shots: [1500, 3500] },
      { name: '場の軽量化の効果を発動', spec: { do: 'activate', code: '6215' }, shots: [1500, 3500] },
      { name: '右の札を押す（真ん中に来て、効果が読める）', spec: { do: 'tap', sel: '.fan-layer .fan-area [data-fan]:last-child' }, shots: [800, 1800] },
      { name: '「これを選ぶ」を押す', spec: { do: 'tap', sel: '[data-hnpick]' }, shots: [1000, 3000] }],
  },
  {
    id: 'pick-token', title: '選ぶ所（ダイヤ）：トークンを出すマスを選ぶ（デビルズ・サンクチュアリ）', say: '手札のデビルズ・サンクチュアリを発動。メタルデビル・トークンの向きを選び、出すマスをダイヤで選ぶ',
    check: '向きを選んだあと、空きマスにダイヤが浮く。押したマスにトークンが出る',
    hold: true, sides: [{ hand: ['5632', FILLER] }, { hand: [FILLER] }],
    steps: [{ name: 'デビルズ・サンクチュアリを発動', spec: { do: 'activate', code: '5632' }, shots: [1500, 3500] },
      { name: '向き（表側攻撃表示）を押す', spec: { do: 'tap', sel: 'button[data-ans="0"]' }, shots: [1200, 2500] },
      { name: '出すマスを押す（左から3番目）', spec: { do: 'tap', sel: '#board [data-zone="0:mz:2"]' }, shots: [1500, 3500] }],
  },
  {
    id: 'pick-dim', title: '選ぶ所（ダイヤ）：リリースする自分のモンスター（ディメンション・マジック）', say: '手札のディメンション・マジックで、リリースする自分のモンスターを選ぶ',
    check: '場の選べる自分のモンスターの上にダイヤの印が浮く',
    hold: true, sides: [{ hand: ['5752', '4041'], mzone: ['4041', '6118'] }, { hand: [FILLER], mzone: ['7094'] }],
    steps: [{ name: 'ディメンション・マジックを発動', spec: { do: 'activate', code: '5752' }, shots: [300, 3500, 8000] },
      { name: '①リリースするモンスターを、3Dの中のダイヤで押す', spec: { do: 'tap', sel: '#board [data-zone="0:mz:0"] [data-uid]', three: true }, shots: [1200] },
      { name: '②手札の魔法使いを押す（1回目：大きく）', spec: { do: 'tap', sel: 'button[data-s="1"][data-i="0"]', three: true }, shots: [500] },
      { name: '②もう一度押して決める', spec: { do: 'tap', sel: 'button[data-s="1"][data-i="0"]', three: true }, shots: [900] },
      { name: '③出すマスを押す', spec: { do: 'tap', sel: '#board [data-zone="0:mz:2"]', three: true }, shots: [900] },
      { name: '④壊す相手を、3Dの中のダイヤで押す', spec: { do: 'tap', sel: '#board [data-zone^="1:mz:"] [data-uid]', three: true }, shots: [900, 3500, 6500, 10000] }],
  },
  {
    id: 'pick-tribute', title: '選ぶ所（ダイヤ）：アドバンス召喚の生け贄を盤の札で選ぶ', say: 'ブラック・マジシャンをアドバンス召喚する。生け贄を、場の札を押して選ぶ',
    check: '生け贄にできる場の札の上にダイヤが浮く。押すと青に変わり、そろうと出すマスを選ぶ。説明欄の「リリース：…」の名前も残る',
    hold: true, sides: [{ hand: ['4041'], mzone: ['6118', '7094'] }, { hand: [FILLER] }],
    steps: [
      { name: '手札のブラック・マジシャンを選ぶ', spec: { do: 'select', code: '4041' }, shots: [1200] },
      { name: '「召喚する（リリース…）」を押す', spec: { do: 'tap', sel: '[data-act*="normalSummon"]' }, shots: [900] },
      { name: '1体目を押す', spec: { do: 'tap', sel: '#board [data-zone="0:mz:0"] [data-uid]' }, shots: [700] },
      { name: '2体目を押す', spec: { do: 'tap', sel: '#board [data-zone="0:mz:1"] [data-uid]' }, shots: [900] },
    ],
  },
  {
    id: 'pick-zone', title: '選ぶ所（ダイヤ）：召喚するマスを選ぶ', say: '手札のモンスターを召喚する。置くマスを押して選ぶ',
    check: '置けるマスそれぞれの上にダイヤが浮き、吹き出しと点線の光も残る',
    hold: true, sides: [{ hand: [FILLER] }, { hand: [FILLER] }],
    steps: [
      { name: '手札のモンスターを選ぶ', spec: { do: 'select', code: FILLER }, shots: [1200] },
      { name: '「召喚する」を押す', spec: { do: 'tap', sel: '[data-act*="normalSummon"]' }, shots: [900] },
    ],
  },
  {
    id: 'spell-swipe', title: '手札の魔法・罠を払う：上＝置いて発動、横＝セットに切りかえ（モンスターと同じ）', say: '先輩 12-23「モンスターとおんなじにしたい」。手札のスケープ・ゴート・死者蘇生・サイクロン・ミラーフォースを1枚ずつ持ち上げて上へ払い、置いた後に横へ払うとセット、押して決定',
    check: '上へ払うとマスに置かれ「発動」の札。横に払うと裏の「セット」に変わる。押すと決まる。罠は置くとそのまま伏せる。モンスターの動きは変わらない',
    hold: true, first: 0, turn: 3, sides: [{ hand: ['4818', '4842', '4909', '4887', '4041'], gy: ['6118'] }, { hand: [FILLER], set: ['5400'] }],
    steps: [{ name: '自分の番（手で払って確かめる）', spec: { do: 'wait' }, shots: [800] }],
  },
  {
    id: 'spell-swipe-grab', title: '持ち上げた札のどこをつかんで払っても払いになる・窓を閉じても立体の卓のまま', say: 'CODE 12-23：390×664で、札の下のほうをつかむと払いにならず詳しい窓が開いた。窓を閉じると卓が平らなままになった',
    check: '札の下のほうを0.45秒押してから上へ払っても、マスに「発動する」の札が置かれる（詳しい窓のままにならない）。窓を開いて閉じた後も、真ん中の光る板（LP）が残る',
    hold: true, first: 0, turn: 3, sides: [{ hand: ['4818', '4842', '4909', '4887', '4041'], gy: ['6118'] }, { hand: [FILLER], set: ['5400'] }],
    steps: [
      { name: 'サイクロンを押して持ち上げる', spec: { do: 'tap', sel: '#hand0 > [data-uid]:nth-child(3)' }, shots: [600] },
      { name: '札の下のほうを0.45秒押してから上へ払う', spec: { do: 'flick', sel: '#hand0 > [data-uid]:nth-child(3)', fy: .8, dy: -230, hold: 450 }, shots: [700] },
      { name: '置く形になっている（窓のままでない）', spec: { do: 'expect', sel: '.place-chip', msg: '払いにならなかった（置く形が出ない）' }, shots: [] },
      { name: '置くのをやめる', spec: { do: 'tap', sel: '.place-x' }, shots: [800] },
      { name: '札を長く押して詳しい窓を開く', spec: { do: 'flick', sel: '#hand0 > [data-uid]:nth-child(2)', fy: .5, dy: 0, hold: 700 }, shots: [900] },
      { name: '窓を閉じる', spec: { do: 'tap', sel: '#detailSheet [data-close]' }, shots: [3000] },
      { name: '立体の卓のまま（真ん中の光る板がある）', spec: { do: 'expect', sel: '#pmBand', msg: '窓を閉じたら平らな卓になった' }, shots: [] },
    ],
  },
  {
    id: 'barbaros-place', title: '神獣王バルバロスを置く：案内が押した時の召喚の方法と合う（リリースなし）', say: 'ルール 12-29（182番）：バルバロスを置くと案内が「召喚する（2体リリース）」なのに、押すとリリースなしで攻1900の召喚になった',
    check: '自分の場にモンスターがいない時、バルバロスを持ち上げて上へ払うと、案内が「召喚する（リリースなし・攻1900）」。押すと攻1900で召喚される',
    hold: true, first: 0, turn: 3, sides: [{ hand: ['7346', FILLER] }, { hand: [FILLER] }],
    steps: [
      { name: 'バルバロスを押して持ち上げる', spec: { do: 'tap', sel: '#hand0 > [data-uid]:nth-child(1)' }, shots: [600] },
      { name: '上へ払う', spec: { do: 'flick', sel: '#hand0 > [data-uid]:nth-child(1)', fy: .5, dy: -230, hold: 80 }, shots: [700] },
      { name: '置く形になっている', spec: { do: 'expect', sel: '.place-chip', msg: '置く形が出ない' }, shots: [300] },
    ],
  },
  {
    id: 'barbaros-place2', title: '神獣王バルバロスを置く：2体リリースもできる時は「リリースの数を選ぶ」', say: 'ルール 12-29（182番）の出し分け：場に2体いる時は、リリースなし・2体の両方が選べる',
    check: '自分の場にモンスターが2体いる時、バルバロスを上へ払うと、案内が「召喚する（リリースの数を選ぶ）」。押すと、リリースの方法を選ぶ窓が出る',
    hold: true, first: 0, turn: 3, sides: [{ hand: ['7346', FILLER], mzone: ['6118', '7094'] }, { hand: [FILLER] }],
    steps: [
      { name: 'バルバロスを押して持ち上げる', spec: { do: 'tap', sel: '#hand0 > [data-uid]:nth-child(1)' }, shots: [600] },
      { name: '上へ払う', spec: { do: 'flick', sel: '#hand0 > [data-uid]:nth-child(1)', fy: .5, dy: -230, hold: 80 }, shots: [700] },
      { name: '置く形になっている', spec: { do: 'expect', sel: '.place-chip', msg: '置く形が出ない' }, shots: [300] },
    ],
  },
  // 12-29 先輩「モンスター召喚時の操作を統一したい」（案A 置いて払う形に）：召喚の種類にかかわらず、出すマスに札を置いて見せ→横に払って形を切り替え→タップで決定
  {
    id: 'pos-proc-hand', title: '手札から特殊召喚（トゥーン・マーメイド）：置いて横に払うと表側攻撃⇔表側守備、タップで決定', say: '先輩 12-29「モンスター召喚時の操作を統一したい」（案A 置いて払う形に）',
    check: '持ち上げて上へ払うと、マスに札が置かれ「特殊召喚する（表側攻撃表示）」。横に払うと横向きの「表側守備表示」に変わり、タップでそのマスに表側守備表示で出る（表示形式の窓は出ない）',
    hold: true, first: 0, turn: 3, sides: [{ hand: ['4734', FILLER], up: ['4798'] }, { hand: [FILLER] }],
    steps: [
      { name: 'マーメイドを押して持ち上げる', spec: { do: 'tap', sel: '#hand0 > [data-uid]:nth-child(1)' }, shots: [600] },
      { name: '上へ払う', spec: { do: 'flick', sel: '#hand0 > [data-uid]:nth-child(1)', fy: .5, dy: -230, hold: 80 }, shots: [700] },
      { name: '置く形になっている', spec: { do: 'expect', sel: '.place-chip', msg: '置く形が出ない' }, shots: [] },
      { name: '横に払う（表側守備表示へ）', spec: { do: 'flick', sel: '.place-ghost', dx: 120, dy: 0, hold: 60 }, shots: [600] },
      { name: 'タップで決定', spec: { do: 'tap', sel: '.place-ghost' }, shots: [900, 3000] },
      { name: '表示形式の窓が出ていない', spec: { do: 'expect', sel: '#detailSheet.open', none: true, msg: '表示形式の窓が出た' }, shots: [] },
    ],
  },
  {
    id: 'pos-proc-adv', title: '特殊召喚もアドバンス召喚もできる札（レッドアイズ・ダークネスメタルドラゴン）：横に払う切り替えに特殊召喚も入る', say: '先輩 12-29（案A）：置く画面が「召喚する（2体リリース）」だけで、タップ後に窓で特殊召喚を選び、さらに表示形式の窓が出た',
    check: '置くと「召喚する（2体リリース）」1/4。横に払うたびに セット→特殊召喚（表側攻撃）→特殊召喚（表側守備）。特殊召喚でタップすると、除外するドラゴンを場で選び、そのまま置いたマスに出る（窓は出ない）',
    hold: true, first: 0, turn: 3, sides: [{ hand: ['7557', FILLER], mzone: ['6118', '6118'] }, { hand: [FILLER] }],
    steps: [
      { name: 'ダークネスメタルを押して持ち上げる', spec: { do: 'tap', sel: '#hand0 > [data-uid]:nth-child(1)' }, shots: [600] },
      { name: '上へ払う', spec: { do: 'flick', sel: '#hand0 > [data-uid]:nth-child(1)', fy: .5, dy: -230, hold: 80 }, shots: [700] },
      { name: '置く形になっている', spec: { do: 'expect', sel: '.place-chip', msg: '置く形が出ない' }, shots: [] },
      { name: '横に払う（セット）', spec: { do: 'flick', sel: '.place-ghost', dx: 120, dy: 0, hold: 60 }, shots: [500] },
      { name: '横に払う（特殊召喚）', spec: { do: 'flick', sel: '.place-ghost', dx: 120, dy: 0, hold: 60 }, shots: [600] },
      { name: 'タップで決定', spec: { do: 'tap', sel: '.place-ghost' }, shots: [1200] },
      { name: '除外するドラゴンを場で押す', spec: { do: 'tap', sel: '#board .fp-on' }, shots: [900, 3000] },
      { name: '表示形式の窓が出ていない', spec: { do: 'expect', sel: '#detailSheet.open', none: true, msg: '表示形式の窓が出た' }, shots: [] },
    ],
  },
  {
    id: 'pos-adv-many', title: 'アドバンス召喚でリリースの組が2つ以上：置いて決めた方だけを出し、組は場の札で選ぶ', say: '先輩 12-29（案A）：置く画面で召喚かセットかを選んだのに、タップ後の窓に両方がまた並んだ',
    check: 'レベル5を置いて横に払い「セットする（1体リリース）」でタップすると、窓は出ず、場のリリースする札にダイヤ。押すと置いたマスに裏側守備でセットされる',
    hold: true, first: 0, turn: 3, sides: [{ hand: ['4368', FILLER], mzone: ['6118', '6118'] }, { hand: [FILLER] }],
    steps: [
      { name: '千年の盾を押して持ち上げる', spec: { do: 'tap', sel: '#hand0 > [data-uid]:nth-child(1)' }, shots: [600] },
      { name: '上へ払う', spec: { do: 'flick', sel: '#hand0 > [data-uid]:nth-child(1)', fy: .5, dy: -230, hold: 80 }, shots: [700] },
      { name: '置く形になっている', spec: { do: 'expect', sel: '.place-chip', msg: '置く形が出ない' }, shots: [] },
      { name: '横に払う（セット）', spec: { do: 'flick', sel: '.place-ghost', dx: 120, dy: 0, hold: 60 }, shots: [500] },
      { name: 'タップで決定', spec: { do: 'tap', sel: '.place-ghost' }, shots: [800] },
      { name: '両方の並ぶ窓が出ていない', spec: { do: 'expect', sel: '#detailSheet.open', none: true, msg: '召喚・セットの両方が並ぶ窓が出た' }, shots: [] },
      { name: 'リリースする札を押す', spec: { do: 'tap', sel: '#board .fp-on' }, shots: [900, 2500] },
    ],
  },
  {
    id: 'pos-oldrule', title: '古のルール（効果の特殊召喚）：出すマスに札が置かれ、横に払うと表側守備、ほかのマスを押すと置き直し、タップで決定', say: '先輩 12-29（案A）：下の窓で OK＝表側攻撃・SKIP＝表側守備だった',
    check: '処理の後、窓ではなく真ん中のマスに青眼が置かれる。横に払うと横向き（表側守備表示）、左のマスを押すとそこへ移り、タップでそのマスに出る',
    hold: true, first: 0, turn: 3, sides: [{ hand: ['6995', '4007', FILLER] }, { hand: [FILLER] }],
    steps: [
      { name: '古のルールを発動（青眼を選ぶ）', spec: { do: 'activate', code: '6995' }, shots: [2500, 5000] },
      { name: '置く形になっている', spec: { do: 'expect', sel: '.place-chip', msg: '置く形が出ない（窓のまま）' }, shots: [] },
      { name: '横に払う（表側守備表示へ）', spec: { do: 'flick', sel: '.place-ghost', dx: 120, dy: 0, hold: 60 }, shots: [600] },
      { name: '左のマスを押して置き直す', spec: { do: 'tap', sel: '#board [data-zone="0:mz:0"]' }, shots: [600] },
      { name: 'タップで決定', spec: { do: 'tap', sel: '.place-ghost' }, shots: [900, 3000] },
    ],
  },
  {
    id: 'pull-bh-chaos', title: '手札から引っ張る：ブラック・ホールの発動と混沌帝龍の特殊召喚（残り表224）', say: '門A 12-31 版1814 PC「手札を引っ張って何も起きない」（ブラック・ホール・混沌帝龍）',
    check: '自分のメインで、ブラック・ホールを上へ引っ張って置くと発動できる。混沌帝龍は墓地の光（青眼）と闇（ブラック・マジシャン）を除外して手札から特殊召喚できる',
    hold: true, first: 0, turn: 3, sides: [{ hand: ['4342', '5860', FILLER], gy: ['4041', '4007'] }, { hand: [FILLER], mzone: ['7094'] }],
    steps: [{ name: '見る', spec: { do: 'wait' }, shots: [1500] }],
  },
  {
    id: 'cpu-hand-delete', title: 'CPUが手札から手札抹殺を発動（名前の切れ・残り表226）', say: '門A 12-31 版1814 PC「手札抹殺」の字が枠で切れた',
    check: 'CPUの手札から発動する手札抹殺の札の名前が、枠で切れない',
    first: 1, turn: 4, sides: [{ hand: [FILLER, FILLER] }, { hand: ['4821', FILLER, FILLER] }],
    cpu: [{ code: '4821', zone: 'hand' }],
    steps: [{ name: 'CPUの発動を見る', spec: { do: 'wait' }, shots: [1500, 3000, 4500, 6000] }],
  },
  {
    id: 'pos-reborn', title: '死者蘇生：3Dの中で横に滑らせるのでなく、卓のマスに置いて横に払う→タップ', say: '先輩 12-29（案A）：死者蘇生だけ3Dの中で横に滑らせて守備だった',
    check: '発動の後、真ん中のマスに青眼が置かれ「特殊召喚する（表側攻撃表示）」。横に払って表側守備、タップで決定すると蘇生の演出がそのマスに降りる',
    hold: true, first: 0, turn: 3, sides: [{ hand: ['4842', FILLER], gy: ['4007'] }, { hand: [FILLER] }],
    steps: [
      { name: '死者蘇生を発動（青眼を選ぶ）', spec: { do: 'activate', code: '4842' }, shots: [3000, 6000] },
      { name: '置く形になっている', spec: { do: 'expect', sel: '.place-chip', msg: '置く形が出ない' }, shots: [] },
      { name: '横に払う（表側守備表示へ）', spec: { do: 'flick', sel: '.place-ghost', dx: 120, dy: 0, hold: 60 }, shots: [600] },
      { name: 'タップで決定', spec: { do: 'tap', sel: '.place-ghost' }, shots: [1000, 4000, 8000] },
    ],
  },
  {
    id: 'pick-reborn-both', title: '死者蘇生：自分と相手の墓地の札を、大きい札を横に送って選ぶ', say: '先輩 12-31 14:58「これだと小さすぎてどれがどのカードだかわからない」（残り表220）',
    check: '発動の後、盤の上に小さく並ばず、大きい札が横に並ぶ（左＝自分・右＝相手の印）。真ん中の札の名前・攻守が読め、真ん中の札を押すとマスに置く形になる',
    hold: true, first: 0, turn: 3, sides: [{ hand: ['4842', FILLER], gy: ['4041', '6118', '4007'] }, { hand: [FILLER], gy: ['7094', '7193', '6076'] }],
    steps: [
      { name: '死者蘇生を発動', spec: { do: 'activate', code: '4842' }, shots: [3000, 6000] },
      { name: '大きい札の扇が出ている', spec: { do: 'expect', sel: '.fan-layer.hn .own-tag.foe', msg: '自分と相手の印のある扇が出ない' }, shots: [] },
      { name: '真ん中の札（ブラック・マジシャン）を押して選ぶ', spec: { do: 'tap', sel: '.fan-layer.hn .fan-area .card' }, shots: [1500, 4000] },
      { name: '置く形になっている', soft: true, spec: { do: 'expect', sel: '.place-chip', msg: '置く形が出ない' }, shots: [] },
      { name: 'タップで決定', soft: true, spec: { do: 'tap', sel: '.place-ghost' }, shots: [1000, 4000] },
    ],
  },
  {
    id: 'pos-fusion', title: '融合：EXデッキから出す札も、マスに置いて横に払う→タップ', say: '先輩 12-29（案A）：融合・儀式は下の窓で OK＝表側攻撃・SKIP＝表側守備だった',
    check: '融合の後、出るマスにサウザンド・アイズ・サクリファイスが置かれ、横に払うと表側守備、タップで決定',
    hold: true, first: 0, turn: 3, sides: [{ hand: ['4837', '4737', '4739'], extra: ['4740'] }, { hand: [FILLER] }],
    steps: [
      { name: '融合を発動', spec: { do: 'activate', code: '4837' }, shots: [3000, 6000] },
      { name: '置く形になっている', spec: { do: 'expect', sel: '.place-chip', msg: '置く形が出ない' }, shots: [] },
      { name: '横に払う（表側守備表示へ）', spec: { do: 'flick', sel: '.place-ghost', dx: 120, dy: 0, hold: 60 }, shots: [600] },
      { name: 'タップで決定', spec: { do: 'tap', sel: '.place-ghost' }, shots: [1000, 4000] },
    ],
  },
  {
    id: 'pos-ritual', title: '儀式：リリースを選んだ後、出すマスに置いて横に払う→タップ', say: '先輩 12-29（案A）：融合・儀式は下の窓で OK＝表側攻撃・SKIP＝表側守備だった',
    check: 'リリースを選ぶと、出すマスにマジシャン・オブ・ブラックカオスが置かれ、横に払うと表側守備、タップで決定',
    hold: true, first: 0, turn: 3, sides: [{ hand: ['4727', '4728', FILLER], mzone: ['4007'] }, { hand: [FILLER] }],
    auto: [{ do: 'answer'         , pick: ['4007'] }], // ブラウザ無しの確かめ（test/scenes.test.ts）が答えるリリース。画面では指で選ぶ
    steps: [
      { name: '儀式魔法を発動', spec: { do: 'activate', code: '4727' }, shots: [3000] },
      { name: '（処理を待つ）', spec: { do: 'wait' }, shots: [4000] },
      { name: 'リリースする青眼を押す', spec: { do: 'tap', sel: '#detailSheet .optlist .cardopt:last-child' }, shots: [800] },
      { name: '決める（真ん中の OK）', spec: { do: 'tap', sel: '#ovBar .ov-c[data-ovc]', optional: true }, shots: [2500, 5000] },
      { name: '置く形になっている', spec: { do: 'expect', sel: '.place-chip', msg: '置く形が出ない' }, shots: [] },
      { name: '横に払う（表側守備表示へ）', spec: { do: 'flick', sel: '.place-ghost', dx: 120, dy: 0, hold: 60 }, shots: [600] },
      { name: 'タップで決定', spec: { do: 'tap', sel: '.place-ghost' }, shots: [1000, 4000] },
    ],
  },
  // 12-29 先輩「PCも置いて払う形に」：PC（マウス）で、手札を押すと空いているマスに置いて見せ、横にドラッグで切り替え、クリックで決定（右の欄の召喚・セットのボタンは出さない）
  {
    id: 'pc-place-click', title: 'PC：手札のモンスターを押すとマスに置かれ、横にドラッグでセット、ほかのマスを押すと置き直し、クリックで決定', say: '先輩 12-29「PCも置いて払う形に」',
    check: '仮面竜を押すと真ん中のマスに置かれ「召喚する（攻撃表示）」。横にドラッグで裏の「セットする」。左のマスを押すとそこへ移り、クリックで裏側守備でセット。右の欄に召喚・セットのボタンは無い',
    hold: true, first: 0, turn: 3, sides: [{ hand: ['6118', FILLER] }, { hand: [FILLER] }],
    steps: [
      { name: '仮面竜を押す', spec: { do: 'tap', sel: '#hand0 > [data-uid]:nth-child(1)' }, shots: [600] },
      { name: '置く形になっている', spec: { do: 'expect', sel: '.place-chip', msg: '置く形が出ない（右の欄のボタンのまま）' }, shots: [] },
      { name: '右の欄に召喚のボタンが無い', spec: { do: 'expect', sel: '#detail .btn.act.go', none: true, msg: '右の欄に召喚のボタンが出た' }, shots: [] },
      { name: '横にドラッグ（セット）', spec: { do: 'flick', sel: '.place-ghost', dx: 120, dy: 0, hold: 60 }, shots: [500] },
      { name: '左のマスを押して置き直す', spec: { do: 'tap', sel: '#board [data-zone="0:mz:1"]' }, shots: [500] },
      { name: 'クリックで決定', spec: { do: 'tap', sel: '.place-ghost' }, shots: [900, 2500] },
    ],
  },
  {
    id: 'pc-place-drag', title: 'PC：手札のモンスターを押して✕でやめる・上へドラッグしてマスで離すと置かれる', say: '先輩 12-29「PCも置いて払う形に」',
    check: '押して置いた札は✕で手札に戻る。上へドラッグすると矢印が出て、マスで離すとそこに置かれ、クリックで召喚',
    hold: true, first: 0, turn: 3, sides: [{ hand: ['6118', FILLER] }, { hand: [FILLER] }],
    steps: [
      { name: '仮面竜を押す', spec: { do: 'tap', sel: '#hand0 > [data-uid]:nth-child(1)' }, shots: [500] },
      { name: '✕でやめる', spec: { do: 'tap', sel: '.place-x' }, shots: [500] },
      { name: '置く形が消えた', spec: { do: 'expect', sel: '.place-layer', none: true, msg: '✕でやめられない' }, shots: [] },
      { name: '上へドラッグしてマスで離す', spec: { do: 'flick', sel: '#hand0 > [data-uid]:nth-child(1)', fy: .5, dy: -230, hold: 80 }, shots: [700] },
      { name: '置く形になっている', spec: { do: 'expect', sel: '.place-chip', msg: 'ドラッグで置けない' }, shots: [] },
      { name: 'クリックで決定', spec: { do: 'tap', sel: '.place-ghost' }, shots: [900, 2500] },
    ],
  },
  {
    id: 'hand-noplace', title: '置けない手札を引っ張ると、理由が出る', say: '遊ぶ係 12-23：引っ張って札を置けない時、盤面も窓も変わらず何も知らせなかった',
    check: '通常召喚を使った後に、手札のモンスターを持ち上げて上へ引っ張ると、「置けません：通常召喚（セット含む）は1ターンに1度…」が赤く出る',
    hold: true, first: 0, turn: 3, sides: [{ hand: [FILLER, FILLER] }, { hand: [FILLER] }],
    steps: [
      { name: '1体目を召喚する', spec: { do: 'summon', code: FILLER }, shots: [1500] },
      { name: '2体目を押して持ち上げる', spec: { do: 'tap', sel: '#hand0 > [data-uid]:nth-child(1)' }, shots: [600] },
      { name: '上へ引っ張る', spec: { do: 'flick', sel: '#hand0 > [data-uid]:nth-child(1)', fy: .5, dy: -230, hold: 80 }, shots: [500] },
      { name: '理由が出ている', spec: { do: 'expect', sel: '#toast:not([hidden])', msg: '置けない時に何も知らせない' }, shots: [] },
    ],
  },
  {
    id: 'toast-tap', title: '知らせ（置けません）が出ている間も、その下の手札・ボタンを押せる', say: '門A 12-28（176番）：664の1戦で、下のボタン・手札が知らせ（div#toast）の裏にある記録が53回（長いもので7秒）',
    check: '「置けません」が赤く出ている間に、知らせの真下の手札を指で押すと、その札が持ち上がる（知らせが押しを受け止めない）。下の楕円のボタンも押せる',
    hold: true, first: 0, turn: 3, sides: [{ hand: [FILLER, FILLER, FILLER, FILLER, FILLER] }, { hand: [FILLER] }],
    steps: [
      { name: '1体目を召喚する', spec: { do: 'summon', code: FILLER }, shots: [1500] },
      { name: '2枚目を押して持ち上げる', spec: { do: 'tap', sel: '#hand0 > [data-uid]:nth-child(2)' }, shots: [600] },
      { name: '上へ引っ張る（置けない）', spec: { do: 'flick', sel: '#hand0 > [data-uid]:nth-child(2)', fy: .5, dy: -230, hold: 80 }, shots: [300] },
      { name: '知らせが出ている', spec: { do: 'expect', sel: '#toast:not([hidden])', msg: '置けない時に何も知らせない' }, shots: [] },
    ],
  },
  {
    id: 'opp-tomb-ov', title: 'CPUが3D演出のあとに死皇帝の陵墓を発動：窓の間も下の楕円が画面の中で押せる（177番）', say: '門A 12-28（177番）：トゥーン844のターン1、CPUがテラ・フォーミング（3D演出）のあとに死皇帝の陵墓を発動した窓の間、下の楕円が y=1149 に下がって画面の外に出て、押す所が無くなり12分進まない',
    check: '3D演出のあと（#fxmat-lower が残った卓）で、死皇帝の陵墓の「CPUが発動」の窓が出ている間、下の楕円（BACK・OK・SKIP）が画面の中に見えていて、真ん中の OK を指で押すと窓が閉じて先へ進む',
    first: 1, turn: 4, chainWait: 'wait', sides: [{ hand: [FILLER] }, { hand: ['6759', FILLER] }],
    cpu: [{ code: '6759', zone: 'hand' }], // 3D演出のあとに残る「演出の間は楕円を下げる」style（#fxmat-lower）は、門・点検が開いた直後に足す（ずれる操作）
    steps: [{ name: 'CPUの発動を見る', spec: { do: 'wait' }, shots: [0, 3000, 8000, 14000, 20000] }],
  },
  {
    id: 'own-tomb', title: '自分が死皇帝の陵墓を発動：燃える→ホログラム→オベリスク→夜まで最後まで（陵墓の演出・対戦つなぎ）', say: '01-01 先輩：陵墓の演出を対戦につなぐ。止まり・コマ落ちを通し遊びより先に、決めた場面で毎回見る',
    check: '発動→窓の［処理へ］→燃える縁が広がる→階段と土台→松明→オベリスク→夜まで流れ、カード・LP・ボタンが読める。止まり0・エラー0',
    first: 0, turn: 3, sides: [{ hand: ['6759', FILLER] }, { hand: [FILLER, FILLER] }],
    steps: [{ name: '死皇帝の陵墓を発動', spec: { do: 'activate', code: '6759' }, shots: [0, 1500, 4000, 7000, 10000, 13000, 16000, 20000] }],
  },
  {
    id: 'own-tomb-skip', title: '自分が死皇帝の陵墓を発動して、演出の途中でダブルタップで飛ばす（すぐ最後の形）', say: '01-01 先輩：画面を押すと飛ばせる（すぐ最後の形になる。止まり0）',
    check: '演出の途中で下の OK（またはダブルタップ）→約0.5秒で階段・オベリスク・松明・夜の最後の形になり、止まりなく先へ進む',
    first: 0, turn: 3, sides: [{ hand: ['6759', FILLER] }, { hand: [FILLER, FILLER] }],
    steps: [{ name: '死皇帝の陵墓を発動', spec: { do: 'activate', code: '6759' }, shots: [0, 2500, 5000, 7500] },
      { name: '下の真ん中の OK を押して飛ばす（スマホの楕円。同じ働きがダブルタップ）', spec: { do: 'tap', sel: '#ovBar .ov-c[data-ovc]', optional: true }, shots: [200, 500, 1000, 2000, 4000] },
      { name: '画面をダブルタップ（演出が終わっていれば何も起きない）', spec: { do: 'click', fx: .5, fy: .42, twice: true, three: true }, shots: [500], soft: true }],
  },
  {
    id: 'own-tomb-summon', title: '陵墓が場にいる間に、高い召喚の3D演出を出す（WebGL の面の数・エラー0）', say: '監査室 01-01：陵墓が場に出ている間に高い召喚などの3D演出が重なると、WebGL の面が上限に近づき「null の trim」が出た',
    check: '陵墓の演出のあと、ブラック・マジシャンをアドバンス召喚しても、生きている WebGL の面が増えすぎない（12以下）・エラー0・召喚の演出が最後まで出る',
    first: 0, turn: 3, sides: [{ hand: ['6759', '4041', FILLER], mzone: ['6118', '7094'] }, { hand: [FILLER, FILLER] }],
    steps: [{ name: '死皇帝の陵墓を発動', spec: { do: 'activate', code: '6759' }, shots: [0, 9000, 14000] },
      { name: 'ブラック・マジシャンをアドバンス召喚', spec: { do: 'summon', code: '4041', tributes: ['6118', '7094'] }, shots: [300, 3000, 6000, 9000, 12000, 16000] }],
  },
  {
    id: 'own-tomb-break', title: '死皇帝の陵墓が壊されて、全てがガラスのように割れて元のマットに戻る', say: '01-01 先輩：場から除かれた時（破壊・張り替え）は、全てが一瞬にしてガラスのように割れる',
    check: '陵墓の演出が出たあと、サイクロンで陵墓が壊れると、3Dの景色が三角の破片になって砕け落ち、元のマットが出る。止まり0・エラー0',
    first: 0, turn: 3, sides: [{ hand: ['6759', '4909', FILLER] }, { hand: [FILLER, FILLER] }],
    steps: [{ name: '死皇帝の陵墓を発動', spec: { do: 'activate', code: '6759' }, shots: [0, 6000, 12000, 16000] },
      { name: 'サイクロンで陵墓を壊す', spec: { do: 'activate', code: '4909' }, shots: [300, 800, 1300, 2000, 3500, 6000] }],
  },
  {
    id: 'opp-tomb-fx', title: 'CPUが死皇帝の陵墓を発動：自分の時と同じ演出が最後まで流れる', say: '01-01 先輩：相手（CPU）が発動した時も、自分と全く同じ演出にする',
    check: 'CPUの発動で、自分の時と同じ流れ（燃える→ホログラム→オベリスク→夜）が出る。下のボタンが押せる。止まり0・エラー0',
    first: 1, turn: 4, sides: [{ hand: [FILLER] }, { hand: ['6759', FILLER] }],
    cpu: [{ code: '6759', zone: 'hand' }],
    steps: [{ name: 'CPUの発動を見る', spec: { do: 'wait' }, shots: [0, 3000, 6000, 9000, 12000, 15000, 19000, 24000] },
      { name: '窓があれば［処理へ］を押す', spec: { do: 'tap', sel: '#askDlg:not([hidden]) [data-askok]', optional: true }, shots: [600, 3000] }],
  },
  {
    id: 'own-necro', title: '自分が王家の眠る谷－ネクロバレーを発動：燃える→ホログラム→柱→夜まで最後まで（ネクロバレーの演出・対戦つなぎ）', say: '01-02 先輩：ネクロバレーの演出を対戦につなぐ。止まり・コマ落ちを通し遊びより先に、決めた場面で毎回見る',
    check: '発動→窓の［処理へ］→燃える縁が広がる→階段と土台→小さな柱の炎→柱→夜まで流れ、カード・LP・ボタンが読める。止まり0・エラー0',
    first: 0, turn: 3, sides: [{ hand: ['5533', FILLER] }, { hand: [FILLER, FILLER] }],
    steps: [{ name: '王家の眠る谷－ネクロバレーを発動', spec: { do: 'activate', code: '5533' }, shots: [0, 1500, 4000, 7000, 10000, 13000, 16000, 20000] }],
  },
  {
    id: 'own-necro-skip', title: '自分が王家の眠る谷－ネクロバレーを発動して、演出の途中でダブルタップで飛ばす（すぐ最後の形）', say: '01-01 先輩：画面を押すと飛ばせる（すぐ最後の形になる。止まり0）',
    check: '演出の途中で下の OK（またはダブルタップ）→約0.5秒で階段・柱・小さな柱の炎・夜の最後の形になり、止まりなく先へ進む',
    first: 0, turn: 3, sides: [{ hand: ['5533', FILLER] }, { hand: [FILLER, FILLER] }],
    steps: [{ name: '王家の眠る谷－ネクロバレーを発動', spec: { do: 'activate', code: '5533' }, shots: [0, 2500, 5000, 7500] },
      { name: '下の真ん中の OK を押して飛ばす（スマホの楕円。同じ働きがダブルタップ）', spec: { do: 'tap', sel: '#ovBar .ov-c[data-ovc]', optional: true }, shots: [200, 500, 1000, 2000, 4000] },
      { name: '画面をダブルタップ（演出が終わっていれば何も起きない）', spec: { do: 'click', fx: .5, fy: .42, twice: true, three: true }, shots: [500], soft: true }],
  },
  {
    id: 'own-necro-summon', title: 'ネクロバレーが場にいる間に、高い召喚の3D演出を出す（WebGL の面の数・エラー0）', say: '監査室 01-01：ネクロバレーが場に出ている間に高い召喚などの3D演出が重なると、WebGL の面が上限に近づき「null の trim」が出た',
    check: 'ネクロバレーの演出のあと、ブラック・マジシャンをアドバンス召喚しても、生きている WebGL の面が増えすぎない（12以下）・エラー0・召喚の演出が最後まで出る',
    first: 0, turn: 3, sides: [{ hand: ['5533', '4041', FILLER], mzone: ['6118', '7094'] }, { hand: [FILLER, FILLER] }],
    steps: [{ name: '王家の眠る谷－ネクロバレーを発動', spec: { do: 'activate', code: '5533' }, shots: [0, 9000, 14000] },
      { name: 'ブラック・マジシャンをアドバンス召喚', spec: { do: 'summon', code: '4041', tributes: ['6118', '7094'] }, shots: [300, 3000, 6000, 9000, 12000, 16000] }],
  },
  {
    id: 'own-necro-break', title: '王家の眠る谷－ネクロバレーが壊されて、全てがガラスのように割れて元のマットに戻る', say: '01-01 先輩：場から除かれた時（破壊・張り替え）は、全てが一瞬にしてガラスのように割れる',
    check: 'ネクロバレーの演出が出たあと、サイクロンでネクロバレーが壊れると、3Dの景色が三角の破片になって砕け落ち、元のマットが出る。止まり0・エラー0',
    first: 0, turn: 3, sides: [{ hand: ['5533', '4909', FILLER] }, { hand: [FILLER, FILLER] }],
    steps: [{ name: '王家の眠る谷－ネクロバレーを発動', spec: { do: 'activate', code: '5533' }, shots: [0, 6000, 12000, 16000] },
      { name: 'サイクロンでネクロバレーを壊す', spec: { do: 'activate', code: '4909' }, shots: [300, 800, 1300, 2000, 3500, 6000] }],
  },
  {
    id: 'opp-necro-fx', title: 'CPUが王家の眠る谷－ネクロバレーを発動：自分の時と同じ演出が最後まで流れる', say: '01-01 先輩：相手（CPU）が発動した時も、自分と全く同じ演出にする',
    check: 'CPUの発動で、自分の時と同じ流れ（燃える→ホログラム→柱→夜）が出る。下のボタンが押せる。止まり0・エラー0',
    first: 1, turn: 4, sides: [{ hand: [FILLER] }, { hand: ['5533', FILLER] }],
    cpu: [{ code: '5533', zone: 'hand' }],
    steps: [{ name: 'CPUの発動を見る', spec: { do: 'wait' }, shots: [0, 3000, 6000, 9000, 12000, 15000, 19000, 24000] },
      { name: '窓があれば［処理へ］を押す', spec: { do: 'tap', sel: '#askDlg:not([hidden]) [data-askok]', optional: true }, shots: [600, 3000] }],
  },
  {
    id: 'own-set3', title: '自分が魔法・罠を3枚伏せる（手札あり）', say: '自分の番に、手札から魔法・罠を3枚続けて伏せる。着いた札が立体の手札の上に重ならない',
    check: '伏せた札は、着いたあとも立体の手札の後ろにある（手札の上に描かれない）。手札から持ち上げて出す動きは見える',
    first: 0, turn: 3, sides: [{ hand: ['4887', '4842', '4909', '4821', FILLER] }, { hand: [FILLER, FILLER] }],
    steps: [{ name: 'ミラーフォースを伏せる', spec: { do: 'set', code: '4887', zone: 2 }, shots: [200, 700, 1300] },
      { name: '死者蘇生を伏せる', spec: { do: 'set', code: '4842', zone: 1 }, shots: [200, 700, 1300] },
      { name: 'サイクロンを伏せる', spec: { do: 'set', code: '4909', zone: 3 }, shots: [200, 700, 1300, 2000] }],
  },
  {
    id: 'own-set3-short', title: '自分が魔法・罠を3枚伏せる（手札あり・背の低い画面 390×664）', say: '自分の番に、手札から魔法・罠を3枚続けて伏せる。着いた札が立体の手札の上に重ならない',
    check: '伏せた札は、着いたあとも立体の手札の後ろにある（手札の上に描かれない）。手札から持ち上げて出す動きは見える',
    first: 0, turn: 3, sides: [{ hand: ['4887', '4842', '4909', '4821', FILLER] }, { hand: [FILLER, FILLER] }],
    steps: [{ name: 'ミラーフォースを伏せる', spec: { do: 'set', code: '4887', zone: 2 }, shots: [200, 700, 1300] },
      { name: '死者蘇生を伏せる', spec: { do: 'set', code: '4842', zone: 1 }, shots: [200, 700, 1300] },
      { name: 'サイクロンを伏せる', spec: { do: 'set', code: '4909', zone: 3 }, shots: [200, 700, 1300, 2000] }],
  },
  {
    id: 'cpu-place3', title: 'CPUが1つの番で3枚置く（召喚＋伏せ2枚）', say: 'CPUはカードをひとつひとつ間を置いて、相手の扇から置き場へ動かして置く（一度に出ない）',
    check: '召喚・伏せ・伏せの3手が、0.7秒以上あいて、1枚ずつ相手の扇から置き場へ動いて置かれる。伏せは裏のまま',
    first: 1, turn: 3, sides: [{ hand: [FILLER, FILLER, FILLER, FILLER, FILLER] }, { hand: ['5244', '4821', '4861', FILLER, FILLER] }],
    cpu: [{ code: '5244', act: 'normalSummon' }, { code: '4821', act: 'setSpellTrap' }, { code: '4861', act: 'setSpellTrap' }],
    steps: [{ name: 'CPUの3手を見る', spec: { do: 'wait' }, shots: [300, 900, 1500, 2100, 2700, 3300, 3900, 4500, 5100, 5700, 6300, 7000] }],
  },
  {
    id: 'hn-deck', title: '新しい手札の動き：デッキから選ぶ（?hand=new）', say: 'デッキからの選択も扇で横スクロール、真ん中のものがメインに映る',
    check: '選ぶ窓が扇のまま出て、横に送れる。真ん中の札が大きく映り、下に名前と効果の文が出る',
    sides: [{ hand: ['5328', FILLER], deck: ['5017', '5244', '5503', '5017', '5244'] }, { hand: [FILLER] }],
    steps: [{ name: '5328を発動', spec: { do: 'activate', code: '5328' }, shots: [1500, 2600, 3600] }],
  },
  {
    id: 'hn-hand', title: '新しい手札の動き：手札から選ぶ（?hand=new）', say: '手札からの選択は扇のままずいっと前に出る',
    check: '手札の扇のまま前に出て、真ん中の札が大きく映り、効果が読める。選んだら元に戻る',
    sides: [{ hand: ['7002', '5017', '5244', '5503', '4739'], deck: ['5017', '5244', '5503'] }, { hand: [FILLER], deck: ['5017', '5244'] }],
    hold: true,
    steps: [{ name: '暗黒界の取引を発動', spec: { do: 'activate', code: '7002' }, shots: [3000, 4500, 6000] }, { name: '3枚目を真ん中に', spec: { do: 'tap', sel: '.fan-area .card:nth-child(3)' }, shots: [700] }, { name: '選ぶ', spec: { do: 'tap', sel: '[data-hnpick]' }, shots: [500, 1500] }],
  },
  {
    id: 'cpu-think-real', title: '本物のCPUが考える間（台本なし）：卓・手札が動かない', say: '先輩 12-22「相手が考えている間ずっと、卓がガクガク動く」。CPUが先攻で、本物の探索で考える',
    check: 'CPUが考えている間（考え中…の表示）、卓の上端・大きさ・手札の位置が変わらず、立体の絵のコマが飛ばない',
    real: { decks: ['dno15', '7n2h41w'], seed: 11 }, first: 1, sides: [{}, {}],
    steps: [{ name: 'CPUの番を見る', spec: { do: 'wait' }, shots: [1000, 2000, 3000, 4000, 5000, 6000, 7000, 8000, 10000, 12000, 14000, 16000, 20000] }],
  },
  {
    id: 'foe-turn-tray-closed', title: '相手の番に手札を閉じる（ピクピクの再現）', say: '先輩 12-22「手札のピクピクは、相手のターンで自分が手札を閉じている時に起きている」。ENDで相手の番にして、手札を下へ払って閉じる',
    check: '閉じた手札（MENUの形）のまま、相手のドロー〜エンドの間、手札が出てきて下がる動きが無い。卓の上端・大きさも動かない',
    real: { decks: ['dno15', '7n2h41w'], seed: 11 }, first: 0, sides: [{}, {}],
    steps: [{ name: 'エンドフェイズへ', spec: { do: 'nextPhase', to: 'end' }, shots: [200] },
      { name: '払う動きを予約（ターンを渡した2秒後＝相手の番）', spec: { do: 'swipe', after: 2600 }, shots: [50] },
      { name: 'ターンを渡す', spec: { do: 'endTurn' }, shots: [500, 1000, 1500, 2000, 2500, 3000, 3500, 4000, 4500, 5000, 5500, 6000, 7000, 8000, 10000, 12000] }],
  },
  {
    id: 'foe-turn-closed-real', title: '手札を閉じたまま、CPUの番（台本なし・カードを出す）', say: '先輩 12-22「ガクガクしてる」（iPhone・手札を閉じた形・相手が死皇帝の陵墓を発動していた）。CPUが先攻で、自分は始めから手札を閉じておく',
    check: '閉じた手札のまま、CPUが召喚・伏せ・発動する間、卓の上端・大きさが動かない',
    real: { decks: ['dno15', 'dno10'], seed: 21 }, first: 1, sides: [{}, {}],
    steps: [{ name: '手札を下へ払って閉じる', spec: { do: 'swipe' }, shots: [500] },
      { name: 'CPUの番を見る', spec: { do: 'wait' }, shots: [1500, 3000, 4500, 6000, 8000, 10000, 12000, 15000, 18000, 22000] }],
  },
  {
    id: 'back-into-foe-turn', title: 'BACK：自分の番の最初から、相手の番へ戻る（相手が同じ手を打ち直す）', say: '先輩 12-22「自分のターンから相手のターンに戻れるように」。自分の番の最初でBACKを押す',
    check: '自分の番の最初でBACKを押すと、相手の最後の1手の前に戻り、相手が同じ手をすぐ打ち直す。続けて押せば、さらに前の1手へ。相手の手札・伏せ札は見えない',
    real: { decks: ['dno15', 'dno10'], seed: 21 }, first: 1, sides: [{}, {}],
    steps: [{ name: 'CPUの番が終わり、自分の番になるまで見る', spec: { do: 'wait' }, shots: [8000, 12000] },
      { name: 'BACKを指で押す（1回目）', spec: { do: 'tap', sel: '.ov-l' }, shots: [300, 900, 2500] },
      { name: 'BACKを指で押す（2回目）', spec: { do: 'tap', sel: '.ov-l' }, shots: [300, 900, 2500] },
      { name: 'BACKを指で押す（3回目）', spec: { do: 'tap', sel: '.ov-l' }, shots: [300, 900, 4000] }],
  },
  {
    id: 'back-into-foe-turn-summon', title: 'BACK：相手が召喚した番を、自分の番の最初から戻る（相手が召喚を打ち直す）', say: '先輩 12-22「相手のターンに戻れるように」。相手が召喚して終えた番のあと、BACKを押し続ける',
    check: 'BACKを押すと、相手の最後の1手の前に戻り、相手が同じ手を自動で打ち直す。相手の手札は見えない',
    first: 1, turn: 4, sides: [{ hand: [FILLER, FILLER, FILLER] }, { hand: ['5244', FILLER, FILLER] }],
    cpu: [{ code: '5244', act: 'normalSummon' }],
    steps: [{ name: '相手の召喚と、自分の番を見る', spec: { do: 'wait' }, shots: [3000, 6000, 9000] },
      { name: 'BACKを指で押す（1回目）', spec: { do: 'tap', sel: '.ov-l' }, shots: [300, 900, 2500] },
      { name: 'BACKを指で押す（2回目）', spec: { do: 'tap', sel: '.ov-l' }, shots: [300, 900, 2500] },
      { name: 'BACKを指で押す（3回目：召喚の前へ）', spec: { do: 'tap', sel: '.ov-l' }, shots: [300, 900, 3500, 6000] }],
  },
  {
    id: 'token-break-battle', title: 'トークンの割れ：羊トークンを戦闘で破壊', say: 'COLO 12-22「トークン破壊の割れ」。相手の場の羊トークンに攻撃する',
    check: '羊トークンが戦闘で破壊された時、ふつうのモンスターと同じ割れが出る（墓地へは飛ばない）',
    sides: [{ mzone: ['6118'], hand: [FILLER] }, { tokens: ['token:sheep'], hand: [FILLER] }],
    steps: [{ name: 'バトルへ', spec: { do: 'nextPhase', to: 'battle' }, shots: [300] }, { name: '羊トークンに攻撃する', spec: { do: 'attack', code: '6118', target: 'token:sheep' }, shots: [0, 700, 1500, 2400, 3500, 5000] }],
  },
  {
    id: 'token-break-effect', title: 'トークンの割れ：ブラック・ホールでトークンごと全部破壊', say: 'COLO 12-22「トークン破壊の割れ」。相手の場にメタルデビル・トークンとモンスター',
    check: 'ブラック・ホールで、トークンもモンスターと同じように割れる（トークンは墓地へ飛ばない・墓地の山は光らない）',
    sides: [{ hand: ['4342', FILLER] }, { mzone: ['7094'], tokens: ['token:metaldevil', 'token:sheep'], hand: [FILLER] }],
    steps: [{ name: 'ブラック・ホールを発動', spec: { do: 'activate', code: '4342' }, shots: [0, 700, 1500, 2400, 3500, 5000, 7000, 9000] }],
  },
  {
    id: 'roar-every-phase', hold: true, cpuWalk: true, title: '威嚇する咆哮：相手の番のどのフェイズでも聞かれ、2.5秒で流れる（相手は召喚も発動もしない）', say: '先輩 12-22「咆哮が攻撃宣言の時にしかチェーンできない」。全部のフェイズで聞いて、2.5秒何も押さなければ流す',
    check: '相手のドロー・スタンバイ・メイン1…の各フェイズで、確認（YES/NO）が出て、細い線が2.5秒で縮み、押さなければ次へ進む',
    first: 1, turn: 4, sides: [{ hand: [FILLER, FILLER, FILLER], set: ['6278'] }, { hand: [FILLER, FILLER, FILLER] }],
    steps: [{ name: '相手の番を、最初から最後まで見る', spec: { do: 'wait' }, shots: [800, 1600, 2400, 3200, 4000, 5000, 6000, 7000, 8000, 9500, 11000, 13000, 15000] }],
  },
  {
    id: 'roar-every-phase-tap', hold: true, chainWait: 'wait', title: '威嚇する咆哮：相手のメイン1（召喚も発動も無い）で、確認のYESでそのまま発動できる', say: '先輩 12-22。フェイズの確認から、そのまま指で発動する',
    check: '確認が出た所でYESを押すと、そのまま発動。ログに咆哮の発動が出て、そのターン相手は攻撃宣言できない',
    first: 1, turn: 4, sides: [{ hand: [FILLER, FILLER, FILLER], set: ['6278'] }, { hand: [FILLER, FILLER, FILLER] }],
    steps: [{ name: '確認が出るのを待つ', spec: { do: 'wait' }, shots: [800, 1500] },
      { name: '確認の真ん中の「CHAIN」を指で押す（発動できる札が1枚なので、そのまま発動）', spec: { do: 'tap', sel: '#ovBar .ov-c[data-ovc]' }, shots: [500, 1500, 2500, 4500, 7000, 10000] }],
  },
  {
    id: 'chain-back', hold: true, chainWait: 'wait', title: 'チェーンの確認：左 BACK・真ん中 CHAIN・右 SKIP。BACK でひとつ前の確認に戻り、選び直せる。2秒押さないと CHAIN が点滅', say: '先輩 12-24「真ん中をチェーンボタン、左をバック、右をスキップ(チェーンしない)に。反応が2秒以上ない場合は真ん中のチェーンボタンを強く点滅」',
    check: '1つ目の確認で SKIP → 次の確認で左の BACK を押すと1つ前の確認に戻る。2秒待つと真ん中の CHAIN が点滅。CHAIN で咆哮をそのまま発動。戻る先が無い時の BACK は薄い',
    first: 1, turn: 4, sides: [{ hand: [FILLER, FILLER, FILLER], set: ['6278'] }, { hand: [FILLER, FILLER, FILLER] }],
    steps: [{ name: '確認が出るのを待つ（BACK は薄い・2.5秒で CHAIN が点滅）', spec: { do: 'wait' }, shots: [1000, 2600, 2750] },
      { name: '右の「SKIP」を指で押す', spec: { do: 'tap', sel: '.ov .ov-no' }, shots: [800, 2500, 4500] },
      { name: '次の確認で、左の BACK を指で押す', spec: { do: 'tap', sel: '.ov .ov-yes' }, shots: [800, 2000] },
      { name: '戻った確認で、真ん中の CHAIN を指で押す（咆哮がそのまま発動）', spec: { do: 'tap', sel: '#ovBar .ov-c[data-ovc]' }, shots: [1000, 3000, 6000] }],
  },
  {
    id: 'waboku-every-phase-tap', hold: true, chainWait: 'wait', title: '和睦の使者：相手のメイン1（召喚も発動も無い）で、確認のYESでそのまま発動できる（フリーチェーン）', say: '先輩 12-22「和睦はSS2なので発動できるのでは？」。咆哮と同じ、フリーチェーンの通常罠',
    check: '確認が出た所でYESを押すと、そのまま発動。ログに和睦の発動と効果が出る',
    first: 1, turn: 4, sides: [{ hand: [FILLER, FILLER, FILLER], set: ['4886'] }, { hand: [FILLER, FILLER, FILLER] }],
    steps: [{ name: '確認が出るのを待つ', spec: { do: 'wait' }, shots: [800, 1500] },
      { name: '確認の真ん中の「CHAIN」を指で押す（発動できる札が1枚なので、そのまま発動）', spec: { do: 'tap', sel: '#ovBar .ov-c[data-ovc]' }, shots: [500, 1500, 2500, 4500, 7000] }],
  },
  {
    id: 'roar-yes-timed', hold: true, cpuWalk: true, title: '威嚇する咆哮：確認でYESを押したら、2.5秒で流れず、そのまま発動する（背の低い画面）', say: 'COLO 12-22：714・664で、伏せ札が手札に隠れて押せない。YESのあとも線が流れた',
    check: 'YESを押すと線が止まり、伏せ札を探さずにそのまま発動する。4秒待っても流れない',
    first: 1, turn: 4, sides: [{ hand: [FILLER, FILLER, FILLER, FILLER, FILLER], set: ['6278'] }, { hand: [FILLER, FILLER, FILLER] }],
    steps: [{ name: '確認が出るのを待つ', spec: { do: 'wait' }, shots: [600, 1200] },
      { name: '確認の真ん中の「CHAIN」を指で押す（発動できる札が1枚なので、そのまま発動）', spec: { do: 'tap', sel: '#ovBar .ov-c[data-ovc]' }, shots: [500, 1500, 3500, 5500] }],
  },
  {
    id: 'roar-yes-human-714', h: 714, hold: true, chainWait: 'wait', title: '威嚇する咆哮：人の速さ（確認が出て0.5秒でYES、そのあと1.5秒待つ）で、390×714でもそのまま発動する', say: 'COLO 12-22（3回目の差し戻し）：YESの1秒ほど後に伏せ札を押すと発動できなかった。YESで直接発動する形に作り直した',
    check: 'YESの後に何も押さなくても、チェーン1に咆哮が乗り、線が出ない',
    first: 1, turn: 4, sides: [{ hand: [FILLER, FILLER, FILLER, FILLER, FILLER], set: ['6278'] }, { hand: [FILLER, FILLER, FILLER] }],
    steps: [{ name: '確認が出るのを待つ', spec: { do: 'wait' }, shots: [800, 1500] },
      { name: '確認の真ん中の「CHAIN」を指で押す', spec: { do: 'tap', sel: '#ovBar .ov-c[data-ovc]' }, shots: [500] },
      { name: 'YESの後1.5秒待つ（人の速さ）', spec: { do: 'wait' }, shots: [1500, 3500, 6000] }],
  },
  {
    id: 'roar-waboku-pick-714', h: 714, hold: true, chainWait: 'wait', title: '咆哮と和睦の両方が伏せてある：YESで「発動する札を選ぶ」窓が出て、1.5秒後に名前を押すと発動する（390×714）', say: 'COLO 12-22：発動できる札が2枚以上なら選ぶ窓',
    check: 'YESで窓に「威嚇する咆哮」「和睦の使者」「やめる」が並び、1.5秒待っても流れない。1つ目を押すとチェーン1に乗る',
    first: 1, turn: 4, sides: [{ hand: [FILLER, FILLER, FILLER, FILLER, FILLER], set: ['6278', '4886'] }, { hand: [FILLER, FILLER, FILLER] }],
    steps: [{ name: '確認が出るのを待つ', spec: { do: 'wait' }, shots: [800, 1500] },
      { name: '確認の真ん中の「CHAIN」を指で押す', spec: { do: 'tap', sel: '#ovBar .ov-c[data-ovc]' }, shots: [500] },
      { name: 'YESの後1.5秒待つ（人の速さ）', spec: { do: 'wait' }, shots: [1500] },
      { name: '窓の1つ目の札の名前を指で押す', spec: { do: 'tap', sel: '#yesPick [data-yespick]' }, shots: [800, 2500, 5000] }],
  },
  {
    id: 'goat-set-714', h: 714, hold: true, title: 'スケープ・ゴートを手札から伏せる（召喚の前）：手札の札を押す→「セット」→伏せ札が場に出る（390×714）', say: '先輩 12-22「スケープゴートが伏せれない」',
    check: '手札のスケープ・ゴートを押すと「セット」が選べ、押すと魔法・罠ゾーンに裏で置かれる',
    sides: [{ hand: ['4818', FILLER, FILLER] }, { hand: [FILLER] }],
    steps: [{ name: 'はじめ', spec: { do: 'wait' }, shots: [500] }],
  },
  {
    id: 'goat-set-after-summon-714', h: 714, hold: true, title: 'スケープ・ゴートを手札から伏せる（召喚した後）（390×714）', say: '先輩 12-22「スケープゴートが伏せれない」：召喚した後でも伏せられる',
    check: 'モンスターを召喚した後でも、手札のスケープ・ゴートを押すと「セット」が選べ、伏せられる',
    sides: [{ hand: ['4818', FILLER, FILLER] }, { hand: [FILLER] }],
    steps: [{ name: 'モンスターを召喚', spec: { do: 'summon', code: FILLER }, shots: [500, 1500] }],
  },
  {
    id: 'cpu-duel-1', title: 'CPU同士の対戦（7n2h41w対dno9）', say: '365日24時間、最新版でCPU同士が最後まで対戦して、おかしな所を数える（自動の対戦・画面を通す数戦）',
    check: '止まらず進む・エラー0・手札が閉じない・相手の手札と伏せ札の中身が出ない・動きの列の数が0',
    real: { decks: ['7n2h41w', 'dno9'], seed: 11 }, both: true, first: 0, sides: [{}, {}],
    steps: [{ name: '自動で進む', spec: { do: 'wait' }, shots: [10000, 20000, 30000, 40000, 50000, 60000, 75000, 90000] }],
  },
  {
    id: 'cpu-duel-2', title: 'CPU同士の対戦（dno12対5m2qcka）', say: '365日24時間、最新版でCPU同士が最後まで対戦して、おかしな所を数える（自動の対戦・画面を通す数戦）',
    check: '止まらず進む・エラー0・手札が閉じない・相手の手札と伏せ札の中身が出ない・動きの列の数が0',
    real: { decks: ['dno12', '5m2qcka'], seed: 12 }, both: true, first: 1, sides: [{}, {}],
    steps: [{ name: '自動で進む', spec: { do: 'wait' }, shots: [10000, 20000, 30000, 40000, 50000, 60000, 75000, 90000] }],
  },
  // 制作システム監査官5代目 12-24：130番・135番を門で必ず回す場面（即時修正担当の写しから。門 gate-play が1回ずつ回す）
  {
    id: 'pick-2rows', hold: true, title: '選ぶ印：上と下の2列に対象（サンダー・ブレイク）', say: '12-24 先輩「ダイヤが枠より下になっているのを修正。」',
    check: '自分と相手の、モンスターの列と魔法・罠の列の両方に札があり、自分のモンスターの列と魔法・罠の列の両方に選べるダイヤが出て、どのダイヤも上の枠に隠れず、全部見える',
    first: 0, turn: 3, sides: [{ mzone: ['6118', '4041', '6118'], set: ['5544'], up: ['6215', '6215'], hand: [FILLER, FILLER] }, { mzone: ['6118', '4041', '6118'], up: ['6215', '6215', '6215'], hand: [FILLER] }],
    steps: [{ name: 'サンダー・ブレイクを発動', spec: { do: 'activate', code: '5544' }, shots: [800] },
      { name: '捨てる手札を、これを選ぶ（1）', spec: { do: 'tap', sel: '[data-hnpick]', optional: true }, shots: [800, 1500] }],
  },
  {
    id: 'pick-gy10', title: '選ぶ所（扇）：墓地の10枚から1枚選ぶ（デスグレムリン）。指で払うと付いてきて、速く払うと何枚も進む', say: '先輩 12-24「墓地のカード選択の時本当にスクロールしづらい。」',
    check: '払った指に札が付いてくる。速く払うと何枚も進み、札1枚ずつにぴたっと止まる。端まで送れて、1枚目と10枚目を選べる',
    hold: true, sides: [{ hand: ['5431', FILLER], mzone: [{ code: '5359', down: true }], gy: ['4041', '6118', '7094', '4842', '4909', '4355', '4861', '6215', '4007', '6661'] }, { hand: [FILLER] }],
    steps: [{ name: '太陽の書を発動', spec: { do: 'activate', code: '5431' }, shots: [1500] },
      { name: '裏側のデスグレムリンを選ぶ', spec: { do: 'answer', pick: ['5359'] }, shots: [1500, 3500] }],
  },
  {
    id: 'pick-discard7', hold: true, title: '選ぶ所（扇）：捨てる手札を7枚から選ぶ（サンダー・ブレイクのコスト）。真ん中の大きな札がいちばん手前', say: '先輩 12-24 155番「選ぶ扇で、真ん中の大きな札が両隣の下に潜る」（監査官5代目：門と precheck の⑭で見る）',
    check: '扇の真ん中の札が、どこへ送っても両隣より手前。外の札ほど奥',
    first: 0, turn: 3, sides: [{ mzone: ['6118'], set: ['5544'], hand: ['4041', '6118', '7094', '4842', '4909', '4355', '4861'] }, { mzone: ['6118', '4041'], hand: [FILLER] }],
    steps: [{ name: 'サンダー・ブレイクを発動', spec: { do: 'activate', code: '5544' }, shots: [800, 1500] }],
  },
];

export const sceneOf = (id        )                    => SCENES.find(s => s.id === id);

/** 場面の始まりの盤面（自分の番のメインフェイズ1・3ターン目） */
export function buildScene(sc       )            {
  if (sc.real) { const s = createGame({ pool: CARD_POOL, decks: [DECKS[sc.real.decks[0]], DECKS[sc.real.decks[1]]], seed: sc.real.seed, firstPlayer: sc.first ?? 0 }); s.anim = []; return s; }
  const decks = sc.sides.map(side => {
    const listed = [...(side.hand || []), ...(side.mzone || []).map(m => (typeof m === 'string' ? m : m.code)), ...(side.set || []), ...(side.up || []), ...(side.fz ? [side.fz] : []), ...(side.gy || [])];
    return { main: [...(side.deck || []), ...Array        (30).fill(FILLER), ...listed], extra: side.extra || [] };
  })                                                                              ;
  const s = createGame({ pool: CARD_POOL, decks, seed: 7, firstPlayer: sc.first ?? 0, shuffle: false });
  for (const p of [0, 1]              ) {
    const pl = s.players[p], side = sc.sides[p];
    for (const u of [...pl.hand]) moveCard(s, u, 'deck');
    const used = new Set        ();
    const take = (code        )         => {
      const u = pl.deck.find(x => s.cards[x].code === code && !used.has(x));
      if (u === undefined) throw new Error(`場面の札がない: ${code}`);
      used.add(u); return u;
    };
    for (const code of side.hand || []) moveCard(s, take(code), 'hand');
    (side.mzone || []).forEach((m, i) => {
      const code = typeof m === 'string' ? m : m.code, u = take(code);
      moveCard(s, u, 'mzone', { index: i, faceUp: typeof m === 'string' ? true : !m.down, position: typeof m === 'string' ? 'atk' : m.down ? 'def' : m.pos || 'atk', controller: p });
      s.cards[u].enteredTurn = -1;
    });
    (side.tokens || []).forEach((code, i) => {
      const u = s.nextUid++, zi = (side.mzone || []).length + i;
      s.cards[u] = { uid: u, code, owner: p, controller: p, zone: 'none', index: 0, serial: 0, faceUp: true, position: null, enteredTurn: null, positionChangedTurn: null, attackedTurn: null, counters: {}, equippedTo: null, equipSerial: null, equipBy: null, link: null, linkSerial: null, proper: false, summoning: false, noAttack: false, pub: false, mods: [], summonedHow: 'special', summonedTurn: null }                                     ; // エンジンの createTokens と同じ形
      moveCard(s, u, 'mzone', { index: zi, faceUp: true, position: 'atk', controller: p }); s.cards[u].enteredTurn = -1;
    });
    (side.set || []).forEach((code, i) => { const u = take(code); moveCard(s, u, 'szone', { index: i, faceUp: false, controller: p }); s.cards[u].enteredTurn = -1; });
    (side.up || []).forEach((code, i) => { const u = take(code); moveCard(s, u, 'szone', { index: 4 - i, faceUp: true, controller: p }); s.cards[u].enteredTurn = -1; });
    if (side.fz) { const u = take(side.fz); moveCard(s, u, 'fzone', { faceUp: true, controller: p }); s.cards[u].enteredTurn = -1; }
    for (const code of side.gy || []) moveCard(s, take(code), 'gy');
  }
  // 山の一番上（12-24 ルール係・60番）：左が一番上なので、右から順に上へ積む
  for (const p of [0, 1]              ) [...(sc.sides[p].top || [])].reverse().forEach(t => { const code = typeof t === 'string' ? t : t.code, fromOpp = typeof t !== 'string' && t.from === 'opp', owner = (fromOpp ? 1 - p : p)            ; const u = s.players[owner].deck.find(x => s.cards[x].code === code); if (u === undefined) throw new Error(`場面の山の上の札がない: ${code}`); moveCard(s, u, 'deck', { pile: p, faceUp: fromOpp }); if (fromOpp) s.cards[u].pub = true; });
  s.turn = sc.turn ?? 3;
  if (sc.lp) { s.players[0].lp = sc.lp[0]; s.players[1].lp = sc.lp[1]; }
  s.turnPlayer = sc.first ?? 0;
  s.phase = sc.phase ?? 'main1';
  s.anim = [];
  s.log = [{ ...s.log[0], text: `場面：${sc.title}` }];
  return s;
}

const codeOf = (s           , uid        ) => s.cards[uid].code;
/** 手（Spec）を、いま出せる行動の中から探す。無ければ null */
export function actionFor(s           , spec      )                {
  if (spec.do === 'answer' || spec.do === 'view' || spec.do === 'wait' || spec.do === 'pile' || spec.do === 'tap' || spec.do === 'select' || spec.do === 'dimpick' || spec.do === 'click' || spec.do === 'key') return null;
  const legal = legalActions(s);
  if (spec.do === 'pass') return legal.find(a => a.type === 'pass') ?? null;
  if (spec.do === 'endTurn') return legal.find(a => a.type === 'endTurn') ?? legal.find(a => a.type === 'nextPhase' && a.to === 'end') ?? null; // メインからは、エンドフェイズへ→ターン終了の2手
  if (spec.do === 'nextPhase') return legal.find(a => a.type === 'nextPhase' && a.to === spec.to) ?? null;
  if (spec.do === 'activate') return legal.find(a => a.type === 'activate' && codeOf(s, a.card) === spec.code && (!spec.zone || s.cards[a.card].zone === spec.zone)) ?? null;
  if (spec.do === 'attack') return legal.find(a => a.type === 'attack' && codeOf(s, a.attacker) === spec.code && (spec.target === undefined || (spec.target === null ? a.target === null : a.target !== null && codeOf(s, a.target) === spec.target))) ?? null;
  if (spec.do === 'set') { const a = legal.find(x => x.type === 'setSpellTrap' && codeOf(s, x.card) === spec.code); return a && spec.zone !== undefined ? { ...a, zone: spec.zone }           : a ?? null; } // zone＝魔法・罠ゾーンの左から数えた番号（2＝真ん中。手札の真後ろ）
  if (spec.do === 'summon' && !spec.tributes) { const p = legal.find(x => x.type === 'procSummon' && codeOf(s, x.card) === spec.code); if (p) return p; }   // 召喚方法が決まった特殊召喚（溶岩魔神ラヴァ・ゴーレムなど）
  if (spec.do === 'summon') {
    const want = spec.tributes || [];
    return legal.find(a => a.type === 'normalSummon' && codeOf(s, a.card) === spec.code
      && a.tributes.length === want.length && want.every(c => a.tributes.some(u => codeOf(s, u) === c))) ?? null;
  }
  return null;
}

/** 選び待ちへの答え（指定が無ければ「いちばん上」・はい） */
export function answerFor(s           , spec       )         {
  const r = s.pending .request;
  const sp = spec && spec.do === 'answer' ? spec : null;
  if (r.kind === 'cards') {
    const picked = sp?.pick ? r.options.filter(u => sp.pick .includes(codeOf(s, u))) : [];
    const value = picked.length >= r.min ? picked.slice(0, Math.max(1, r.max)) : r.options.slice(0, Math.max(1, r.min));
    return { type: 'answer', value };
  }
  if (r.kind === 'yesno') return { type: 'answer', value: sp?.yes ?? true };
  return { type: 'answer', value: sp?.index ?? 0 };
}

/** 相手（CPU）の手。cpu の並びを1つずつ試し、当たらなければ答え・パス・ターン終了 */
export function cpuDecider(sc       )                           {
  const used = new Set        ();
  return s => {
    if (s.pending) return answerFor(s);
    const legal = legalActions(s), top = s.chain[s.chain.length - 1];
    if (sc.cpuWalk && !top) { const ORD = ['draw', 'standby', 'main1', 'battle', 'main2', 'end']; const np = legal.filter(a => a.type === 'nextPhase').sort((a, b) => ORD.indexOf((a       ).to) - ORD.indexOf((b       ).to))[0]; if (np) return np; }
    for (let i = 0; i < (sc.cpu || []).length; i++) {
      const r = sc.cpu [i];
      if (used.has(i)) continue;
      if (r.topCode && !(top && codeOf(s, top.uid) === r.topCode)) continue;
      const a = r.act === 'battle' ? legal.find(x => x.type === 'nextPhase' && x.to === 'battle') : r.act === 'direct' ? legal.find(x => x.type === 'attack' && codeOf(s, x.attacker) === r.code && x.target === null) : r.act === 'attack' ? legal.find(x => x.type === 'attack' && codeOf(s, x.attacker) === r.code && x.target !== null) : r.act ? legal.find(x => x.type === r.act && codeOf(s, x.card) === r.code) : legal.find(x => x.type === 'activate' && codeOf(s, x.card) === r.code && (!r.zone || s.cards[x.card].zone === r.zone));
      if (a) { used.add(i); return a; }
    }
    return legal.find(a => a.type === 'pass') ?? legal.find(a => a.type === 'endTurn') ?? legal.find(a => a.type === 'nextPhase' && a.to === 'end') ?? legal[0];
  };
}
