// 演出の差しこみ口（12-11・MEME）：完成した演出（3Dなど）を、対戦の中身に触れずに後から足せるようにする
//
// ・「カード → 演出ファイル」の一覧表は fx-table.js 1つだけ（このファイルと同じ場所に置く。作り直し（build）の対象外なので、
//   完成した演出は「演出ファイル＋表の1行」を置くだけで動く。表は版の印を付けずに読むので、いつも最新）。
// ・表に無いカード、表や演出の読み込みの失敗・時間切れ、重い端末、表の1行の off:true、表全体の off:true は、
//   tryPluginFx が false を返す → 呼び出し側が今までの演出（sig.js の playSignature）を出す。対戦は止まらない。
// ・演出には「盤面の写し（座標・カード番号・名前・表裏）」と、札の絵を作る窓口（host）だけを渡す。写しは凍らせてあり、
//   対戦の状態（S）・乱数・エンジンには触れない（2台がずれないため）。演出ファイルは engine / ai / net / cards / data を import しない（test/fx-plugin.test.ts が見張る）。
// ・演出の中の失敗で止まらない：始まる前の失敗は false（今の演出へ）、始まった後は急いで片付けて true（対戦は続く）。
// 使い方の手順は docs/fx-plugin.md
const TABLE_FILE = 'fx-table.js';
const STAGE_FILE = 'lab-stage.js';

const freeze = o => { if (o && typeof o === 'object' && !Object.isFrozen(o)) { Object.freeze(o); for (const k of Object.keys(o)) freeze(o[k]); } return o; };
const rectOf = r => r ? { left: r.left, top: r.top, width: r.width, height: r.height, right: r.right ?? r.left + r.width, bottom: r.bottom ?? r.top + r.height } : null;
const withTimeout = (p, ms, what) => new Promise((ok, ng) => { const t = setTimeout(() => ng(new Error(`${what}：${ms}ms で終わらない`)), ms); p.then(v => { clearTimeout(t); ok(v); }, e => { clearTimeout(t); ng(e); }); });

/** sig.js に渡す info（DOM や盤面を含む）から、演出に渡してよい「写し」だけを作る */
export function snapshotOf(info) {
  const defs = new Map();
  const card = c => {
    if (!c) return null;
    const d = c.d || null;
    if (d && d.code !== undefined && !defs.has(String(d.code))) defs.set(String(d.code), { d, atk: c.atk, def: c.def });
    return { uid: c.uid, code: d ? String(d.code) : null, name: d ? d.name : (c.name || ''), rect: rectOf(c.rect), faceUp: !!c.faceUp, defPos: !!c.defPos };
  };
  const list = a => (a || []).map(card).filter(Boolean);
  const snap = {
    key: info.key, name: info.name || null, uid: info.uid ?? null, // uid＝発動した札の番号（手札から発動した札は self が無いので、これで分かる）
    me: !!info.me, speed: info.speed || 1, board: rectOf(info.board),
    self: card(info.self), selfAt: info.selfAt ? String(info.selfAt) : null, dest: list(info.dest), target: card(info.target), att: card(info.att),
    mons: list(info.mons), opp: list(info.opp), traps: list(info.traps),
    dim: info.dim ? { rel: { ...card(info.dim.rel), atk: info.dim.rel.atk, def: info.dim.rel.def, zone: String(info.dim.rel.zone) }, hand: info.dim.hand.map(c => ({ ...card(c), atk: c.atk, def: c.def })),
      foes: info.dim.foes.map(c => ({ ...card(c), atk: c.atk, def: c.def, zone: String(c.zone) })), pick: info.dim.pick, zone: String(info.dim.zone), def: !!info.dim.def, foe: info.dim.foe,
      choose: info.dim.choose ? { rels: info.dim.choose.rels.map(c => ({ ...card(c), atk: c.atk, def: c.def, zone: String(c.zone) })), hand: info.dim.choose.hand.map(c => ({ ...card(c), atk: c.atk, def: c.def })), zones: info.dim.choose.zones.map(String),
        foes: info.dim.choose.foes.map(c => ({ ...card(c), atk: c.atk, def: c.def, zone: String(c.zone) })), def: !!info.dim.choose.def, onDone: info.dim.choose.onDone } : null } : null, // ディメンション・マジック：選んだ札
    deal: info.deal ? { phase: info.deal.phase, hand: list(info.deal.hand), draw: card(info.deal.draw), discard: card(info.deal.discard), oppDraw: !!info.deal.oppDraw, oppDiscard: card(info.deal.oppDiscard) } : null, // 暗黒界の取引：引いた札・捨てた札（相手が引いた札は渡さない）
    deckPick: info.deckPick ? { list: info.deckPick.list.map(c => ({ ...card(c), atk: c.atk, def: c.def })), pick: info.deckPick.pick, count: info.deckPick.count } : null, // テラ・フォーミング／おろかな埋葬：デッキの候補と選んだ札
    graves: info.graves ? info.graves.map(a => a.map(c => ({ ...card(c), kind: c.d.kind, atk: c.atk, def: c.def }))) : null, want: info.tgtUid ?? null, choose: info.reviveChoose ? { card: info.tgtUid, onDone: info.reviveChoose.onDone } : info.deckChoose ? { list: info.deckChoose.list.map(c => ({ ...card(c) })), onDone: info.deckChoose.onDone } : info.dealChoose ? { onDone: info.dealChoose.onDone } : undefined, land: info.landAt ? { zone: String(info.landAt.zone), def: !!info.landAt.def, self: info.selfAt ? String(info.selfAt) : null } : null, // 蘇生の演出が使う（両方の墓地の札・降りるマス・発動した札が残るマス）
  };
  return { snap: freeze(snap), defs };
}

/* WebGL が使えるかは、1回だけ調べる（調べた描く面はすぐ捨てる）。毎回作ると描く面がたまり、上限を超えて演出の面が古い順に消され、何も映らなくなる（12-14） */
const glOk = new WeakSet();
function webglOk(doc) {
  if (glOk.has(doc)) return true;
  const c = doc.createElement('canvas'), g = c.getContext('webgl2') || c.getContext('webgl');
  if (!g) return false;
  glOk.add(doc); g.getExtension?.('WEBGL_lose_context')?.loseContext();
  return true;
}

/** 端末が重い・動きを減らす設定・WebGLが無い時は、差しこみ口を使わない（今の演出のまま） */
export function deviceCanPlugin(env = globalThis) {
  try {
    if (env.navigator && env.navigator.hardwareConcurrency && env.navigator.hardwareConcurrency <= 2) return false;
    if (env.navigator && env.navigator.deviceMemory && env.navigator.deviceMemory <= 2) return false;
    if (env.matchMedia && env.matchMedia('(prefers-reduced-motion: reduce)').matches) return false;
    const off = (() => { try { return env.localStorage && env.localStorage.getItem('ygo-fx-plugin'); } catch { return null; } })();
    if (off === 'off') return false;
    if (/[?&]fx=2d(&|$)/.test(String((env.location && env.location.search) || ''))) return false;
    if (env.document && !webglOk(env.document)) return false;
    return true;
  } catch { return false; }
}

/**
 * 盤面の見た目の窓口（12-12・MOMO）：3Dデモと同じ描き方（盤面の下と上に描く・盤面を暗くする・壊れる札を隠す）をする演出のための窓口。
 * 触るのは見た目だけ（style と、演出が持ちこむ描く面）。対戦の状態には触れない。演出が終わったら・失敗したら restore() で全部もとに戻す
 */
export function boardWindow(root, env = globalThis) {
  const saved = new Map(), added = [];
  const $ = q => (root && root.querySelector ? root.querySelector(q) : null), all = q => (root && root.querySelectorAll ? [...root.querySelectorAll(q)] : []);
  const keep = e => { if (e && !saved.has(e)) saved.set(e, e.getAttribute('style')); return e; };
  const boardEl = () => { const b = $('#board'); if (!b) throw new Error('盤面が無い'); return b; };
  const box = e => rectOf(e && e.getBoundingClientRect());
  /** 今の盤面の形：m＝傾きの行列（画面の点＝中心＋透視）、w・h＝傾きを外した大きさ、cx・cy＝中心、cards／zones／piles＝今の画面上の四角 */
  const view = () => {
    const b = boardEl(), t = env.getComputedStyle(b).transform, m = new env.DOMMatrix(t && t !== 'none' ? t : undefined), w = b.offsetWidth, h = b.offsetHeight, r = b.getBoundingClientRect();
    const q = [[-w / 2, -h / 2], [w / 2, -h / 2], [w / 2, h / 2], [-w / 2, h / 2]].map(([x, y]) => { const k = m.m14 * x + m.m24 * y + m.m44; return [(m.m11 * x + m.m21 * y + m.m41) / k, (m.m12 * x + m.m22 * y + m.m42) / k]; });
    const cards = {}, zones = {}, piles = {};
    for (const e of all('#board [data-uid], #hand0 [data-uid], #hand1 [data-uid]')) { const z = e.closest('[data-zone]'); cards[e.dataset.uid] = { rect: box(e), zone: z ? z.dataset.zone : null, back: e.classList.contains('back') }; }
    for (const e of all('#board [data-zone]')) zones[e.dataset.zone] = box(e);
    for (const e of all('#board [data-pile]')) piles[e.dataset.pile] = box(e);
    const mz = $('#board [data-zone*=":mz:"]'), size = mz ? { w: mz.offsetWidth, h: mz.offsetHeight } : null; // 傾ける前のマスの大きさ
    return freeze({ m: [m.m11, m.m21, m.m41, m.m12, m.m22, m.m42, m.m14, m.m24, m.m44], w, h, size, cx: r.left - Math.min(...q.map(p => p[0])), cy: r.top - Math.min(...q.map(p => p[1])), cards, zones, piles, hand0: box($('#hand0')), hand1: box($('#hand1')) });
  };
  /** 盤面の下（low）と上（high）に描く面を差しこむ。盤面の地の色・枠は下の板に移す（下の面が隠れないように） */
  const mount = (low, high) => {
    const b = boardEl(), v = view(), cs = env.getComputedStyle(b), doc = b.ownerDocument;
    const mat = doc.createElement('div');
    mat.style.cssText = `position:fixed;left:${v.cx - v.w / 2}px;top:${v.cy - v.h / 2}px;width:${v.w}px;height:${v.h}px;z-index:0;pointer-events:none;border-radius:${cs.borderRadius}`;
    mat.style.backgroundImage = cs.backgroundImage; mat.style.backgroundColor = cs.backgroundColor;
    mat.style.transform = cs.transform === 'none' ? '' : cs.transform;
    b.parentNode.insertBefore(mat, b); added.push(mat);
    const q = mat.getBoundingClientRect(), r = b.getBoundingClientRect(); // 親が変形していると fixed の場所がずれるので合わせ直す
    if (Math.abs(q.left - r.left) > 1 || Math.abs(q.top - r.top) > 1) { mat.style.left = (parseFloat(mat.style.left) + r.left - q.left) + 'px'; mat.style.top = (parseFloat(mat.style.top) + r.top - q.top) + 'px'; }
    for (const [c, z] of [[low, 0], [high, 3]]) { c.style.cssText = `position:fixed;left:0;top:0;width:100%;height:100%;pointer-events:none;z-index:${z};opacity:0;transition:opacity .3s ease`; b.parentNode.insertBefore(c, b); added.push(c); env.requestAnimationFrame?.(() => { c.style.opacity = '1'; }); }
    const bare = doc.createElement('style');
    bare.textContent = '#board{background:transparent!important;border-color:transparent!important;box-shadow:none!important}#board [data-zone],#board [data-pile]{background:transparent!important;border-color:transparent!important;box-shadow:none!important}';
    (root.appendChild ? root : b.parentNode).appendChild(bare); added.push(bare);
    keep(b); if (cs.position === 'static') b.style.position = 'relative'; b.style.zIndex = 1;
    for (const e of all('header, .top, #side0, #side1, #hand0, #hand1, #dock, #tray, #chain, #handHold')) {
      keep(e); if (env.getComputedStyle(e).position === 'static') e.style.position = 'relative';
      if (/^(tray|hand0|handHold|dock|chain)$/.test(e.id)) e.style.zIndex = 30; else e.style.zIndex = 5;
    }
    return { mat };
  };
  const cardEls = uid => all(`#board [data-uid="${uid}"], #hand0 [data-uid="${uid}"], #hand1 [data-uid="${uid}"]`);
  const own = new Set(); // 演出の間だけ隠して、終わったら戻す札
  const placed = []; // 演出が盤に置いた札（蘇った札。卓が描き直して本物が出たら消す）
  /** マス key に札の絵を置く（大きさは卓の札と同じ：マスの幅の72%）。def＝守備（横向き）。uid＝本物の札 */
  const place = (key, canvas, def, uid) => {
    const z = $(`#board [data-zone="${key}"]`); if (!z) return null;
    const el = z.ownerDocument.createElement('canvas'); el.width = canvas.width; el.height = canvas.height; el.getContext('2d').drawImage(canvas, 0, 0);
    const w = z.offsetWidth * .72;
    if (env.getComputedStyle(z).position === 'static') { keep(z); z.style.position = 'relative'; }
    el.style.cssText = `position:absolute;left:50%;top:50%;width:${w}px;height:${w * 86 / 59}px;transform:translate(-50%,-50%)${def ? ' rotate(-90deg)' : ''};border-radius:5px;z-index:2;pointer-events:none`;
    z.appendChild(el); placed.push({ el, z, uid }); return el;
  };
  const unplace = el => { const i = placed.findIndex(p => p.el === el); if (i >= 0) placed.splice(i, 1); el && el.remove(); };
  return {
    view, mount, place, unplace,
    /** 札を隠す。back:true は終わったら戻す（発動した札）。false は戻さない（壊れた札：このあと卓が描き直す） */
    hide(uid, back) { for (const e of cardEls(uid)) { if (back) { keep(e); own.add(e); } if (e.style.visibility !== 'hidden') e.style.visibility = 'hidden'; } },
    /** 盤面と下の板の明るさ（1＝ふつう）と画面の揺れ */
    look(light, sx, sy) {
      const b = keep(boardEl()), mat = added[0];
      if (mat) { const t = env.getComputedStyle(b).transform, v = t === 'none' ? '' : t; if (mat.style.transform !== v) mat.style.transform = v; } // 盤面が傾いていく間も、地の板をぴったり重ねる
      for (const e of [b, mat]) { if (!e) continue; const f = Math.abs(light - 1) < .004 ? '' : `brightness(${light})`, m = sx || sy ? `${sx}px ${sy}px` : ''; if (e.style.filter !== f) e.style.filter = f; if (e.style.translate !== m) e.style.translate = m; }
    },
    restore() {
      for (const { el, z, uid } of placed.splice(0)) { // 本物の札が描かれるまで残して、すき間を作らない（長くても約1.5秒）
        let n = 0; const wait = () => { if (!env.requestAnimationFrame || n++ > 90 || z.querySelector(`[data-uid="${uid}"]`)) el.remove(); else env.requestAnimationFrame(wait); };
        setTimeout(wait, 0); // 下で見た目を戻した後に確かめる
      }
      for (const [e, st] of saved) { try { st == null ? e.removeAttribute('style') : e.setAttribute('style', st); } catch { /* 消えた札 */ } }
      saved.clear(); own.clear();
      for (const e of added.splice(0)) { try { e.remove(); } catch { /* 片付けは任意 */ } }
    },
  };
}

const BARS = ':is(.pstrip,.clock,#hand1,#hand1 + canvas.hand3d,#pmBand,.phase-axis)'; // canvas.hand3d＝相手の手札を立体で描いている面
/**
 * 対戦の3D演出の間だけ、上の LP の枠（.pstrip）・その間のタイマー（.clock）・相手の手札（#hand1）をふわっと消す（先輩 12-12・12-17）。自分の手札や、押す必要のある窓には触れない。
 * 返り値の hide(root) は「戻す」関数を返す（何度呼んでもよい。戻したら true）。変えるのは足した <style> 1つだけなので、
 * 演出が失敗しても画面が作り直されても枠は出る。戻し忘れの保険に、maxMs が過ぎたら自分で戻す
 */
export function lpCurtain(maxMs) {
  const held = new Set(); let style = null;
  const paint = () => { if (style) style.textContent = `${BARS}{transition:opacity .3s ease}` + (held.size ? `${BARS}{opacity:0!important}` : ''); };
  return root => {
    const key = {}; let timer = 0;
    const back = () => { if (!held.delete(key)) return false; clearTimeout(timer); paint(); return true; };
    try {
      if (!style || !style.isConnected) { style = root.ownerDocument.createElement('style'); root.appendChild(style); }
      held.add(key); paint(); timer = setTimeout(back, maxMs);
    } catch { /* 枠を消せなくても、演出は出す */ }
    return back;
  };
}

/**
 * deps（試験では差しかえる）：
 *   cardImg(d, atk, def)・backImg()：札の絵（fx.js）
 *   importer(url)：import の代わり　　base：この場所の URL　　canPlugin()：端末の判定
 *   loadMs：表の読み込みと、発動の時に準備を待つ時間（間に合わなければその回だけ今の演出。準備は続く）　　maxPlayMs：始まった演出を打ち切る時間
 *   prepMs：裏で進める読み込みと描く準備を、固まったと見なしてあきらめる時間
 */
export function createFxPlugin(deps = {}) {
  const importer = deps.importer || (u => import(u));
  const base = deps.base || (typeof import.meta !== 'undefined' ? import.meta.url : 'http://localhost/');
  const loadMs = deps.loadMs ?? 2500, maxPlayMs = deps.maxPlayMs ?? 30000, prepMs = deps.prepMs ?? 60000, warmDelayMs = deps.warmDelayMs ?? 3000, warmGapMs = deps.warmGapMs ?? 600, barsMs = deps.barsMs ?? 320;
  const hideBars = lpCurtain(maxPlayMs + 2000);
  // LP の枠を戻し、出きってから次へ進む（演出の間に変わった LP は、この後の描き直しで数字が動くので、枠が見えてから分かる）
  const showBars = back => (back && back() ? new Promise(ok => setTimeout(ok, barsMs)) : Promise.resolve());
  const canPlugin = deps.canPlugin || (() => deviceCanPlugin());
  const url = (rel, v) => new URL(rel, base).href + (v ? `?v=${encodeURIComponent(v)}` : ''); // 文字を組み立てるので、build の版の印の書きかえには当たらない
  let table = null, tablePromise = null, stagePromise = null, playing = 0; // playing＝いま出している演出の数（出している間は先の準備を止める）
  const parts = new Map(); // カード名 → Promise<{ mod, file } | null>（失敗は null で覚える）
  const holds = new Map(); // 卓に残る演出（光の護封剣）：札の番号 → { handle, turns, name }
  const loaded = new Map(); // 読み終わった「残る演出」の部品（カード名 → mod）。ひとつ戻した時などに、すぐ出し直す
  const logRing = [], partState = new Map(); // ?diag=1 の板用：直近のログ5行・札ごとの準備の状態
  const log = (...a) => { try { logRing.push(a.map(x => String(x)).join(' ').slice(0, 110)); if (logRing.length > 5) logRing.shift(); } catch { /* 板用 */ } try { (deps.log || console.warn)('[演出の差しこみ口]', ...a); } catch { /* 記録できなくても続ける */ } };

  /* 表が loadMs（2.5秒）で読めなくても、読み込みは続ける。後から読めたら、覚えていた「出せない」を捨てて、以降の演出（墓地・召喚・発動）を戻す
     （12-29 先輩「リリースのエフェクトってちゃんと出てる？」：新しいブラウザの1回目は、表が2.5秒を越えると、その対戦じゅう3Dの演出が全部出ず今の動きだけになっていた） */
  const loadTable = () => tablePromise ||= (() => {
    const imp = Promise.resolve(importer(url(TABLE_FILE)));
    return withTimeout(imp, loadMs, '表').then(m => table = (m && m.default) || {}).catch(e => {
      log('表を読めない→今の演出（読み込みは続ける）', e && e.message);
      imp.then(m => { table = (m && m.default) || {}; castPromise = gravePromise = summonPromise = glowPromise = linkPromise = chainPromise = null; parts.clear(); log('表が後から読めた→演出を戻す'); }, () => {});
      return table = {};
    });
  })();
  const rowOf = name => {
    const r = table && table[name];
    if (!r || typeof r !== 'object' || r.off || !r.part || (table.__off === true)) return null;
    return r;
  };
  const loadStage = () => stagePromise ||= (async () => {
    const g = deps.global || globalThis;
    g.__fx3d = { q: 'sp' }; // lab-stage.js を読む前に置く（卓のページの中で描く合図）
    return withTimeout(importer(url(STAGE_FILE)), prepMs, '描く場');
  })();
  const sleep = ms => new Promise(ok => setTimeout(ok, ms));
  /* ---------- 発動の演出と「相手が考え中」の待ち（表の __cast の部品と、cast:true の行。12-13 MOMO） ----------
   * castStart（発動した時）→ 置き終わるまで待つ → その後は光と霧が流れ続ける → 効果の演出（tryPluginFx に info.castUid）へ重ねて渡す。
   * 出せない時は castReady が false（呼び出し側は今までの光と移動のまま） */
  let castMod = null, castPromise = null, cast = null; // cast＝{ uid, player, h }：いま出ている発動の演出
  const shown = new Set(); // 発動の演出を見せた札：効果の演出は、部品の「発動の動き」の分を飛ばして始める
  const loadCast = () => castPromise ||= (async () => {
    await loadTable();
    const row = table.__cast;
    if (!row || row.off || !row.part || table.__off === true) return null;
    const [, m] = await withTimeout(Promise.all([loadStage(), importer(url(row.part, row.v))]), prepMs, '発動の演出');
    await withTimeout(Promise.resolve(m.prepare()), prepMs, '発動の演出の準備');
    return (castMod = m);
  })().catch(e => { log('発動の演出を読めない→今の光と移動', e && e.message); return null; });
  /* ---------- 墓地へ行く共通の演出（表の __grave の部品。12-14 演出） ----------
   * grave(root, { kind, cards })：kind＝'break'破壊｜'release'リリース｜'banish'除外｜'spent'使用後｜'discard'手札から捨てる｜'mill'デッキから墓地へ
   * cards＝[{ uid, d（札の定義）, owner（持ち主の番号 0|1）, zone?（'0:mz:2' など。省くと今の盤から探す） }]。何枚でも・ほかの演出と重ねて呼べる。
   * 盤を描き直す前に呼ぶ（札の場所を呼んだ瞬間に測る）。返り値は Promise<boolean>（false＝出していない）
   * 表の __grave.spent が true の間は、3D演出の「発動した札が墓地へ行く所」も止めて、この「使用後」に入れ替える */
  const GRAVE = ['break', 'release', 'banish', 'spent', 'discard', 'mill'];
  let graveMod = null, gravePromise = null;
  const graveRow = () => { const r = table?.__grave; return r && !r.off && r.part && table.__off !== true ? r : null; };
  const loadGrave = () => gravePromise ||= (async () => {
    await loadTable();
    const row = graveRow();
    if (!row) return null;
    const [, m] = await withTimeout(Promise.all([loadStage(), importer(url(row.part, row.v))]), prepMs, '墓地の演出');
    await withTimeout(Promise.resolve(m.prepare()), prepMs, '墓地の演出の準備');
    return (graveMod = m);
  })().catch(e => { log('墓地の演出を読めない→出さない', e && e.message); return null; });
  const spentOn = () => !!graveMod && !!graveRow()?.spent;
  /* 手札の札の傾き（扇の形に開いている分） */
  const tiltOf = (el, env) => {
    let a = 0;
    for (let e = el; e && e.nodeType === 1; e = e.parentElement) {
      const s = env.getComputedStyle(e);
      if (s.transform && s.transform !== 'none') { const m = new env.DOMMatrix(s.transform); if (m.is2D) a += Math.atan2(m.b, m.a); }
      if (s.rotate && s.rotate !== 'none') a += (parseFloat(s.rotate) || 0) * Math.PI / 180;
    }
    return a;
  };
  /** 読み込みを待つ間、動く札そのものに光を付ける（止まって見えない。先輩 12-21）。返り値＝消す関数 */
  const waitGlow = (root, o) => { const els = []; try { for (const c of o.cards || []) for (const e of root.querySelectorAll?.(`#board [data-uid="${c.uid}"], #hand0 [data-uid="${c.uid}"], #hand1 [data-uid="${c.uid}"]`) || []) { e.classList.add('fx-wait'); els.push(e); } } catch { /* 光は任意 */ } return () => els.forEach(e => e.classList.remove('fx-wait')); };
  function grave(root, o) {
    try {
      if (!o || !GRAVE.includes(o.kind) || !o.cards?.length || !canPlugin()) return Promise.resolve(false);
      if (!graveMod) { const off = waitGlow(root, o); return withTimeout(loadGrave(), loadMs, '墓地の演出の読み込み').then(() => { off(); return graveMod ? grave(root, o) : false; }, () => { off(); return false; }); } // 読み込み前なら、少し待ってから出す（間に合わなければ今回だけ飛ばす。false＝何も描かない）
      const env = deps.global || globalThis;
      for (const a of root.querySelector?.('#board')?.getAnimations?.() || []) { try { a.finish(); } catch { /* 終わりの無い動きはそのまま */ } } // 傾きの途中で測ると場所がずれる
      const view = boardWindow(root, env), now = view.view(), defs = new Map();
      const cards = o.cards.map(c => {
        const d = c.d || null, owner = c.owner ?? 0, code = d ? String(d.code ?? d.name) : null;
        if (code) defs.set(code, d);
        const x = { uid: c.uid, code, type: d?.kind || 'monster', seat: owner, zone: c.zone || now.cards[c.uid]?.zone || null, ...(c.token ? { token: true } : {}) }; // トークン（墓地へ行かない）は部品が墓地の山の光を出さない
        if (o.kind === 'spent' && !x.zone) x.zone = `${owner}:st:2`;
        if (o.kind === 'discard') { // 手札の札の場所と傾き。見えない札（相手の伏せた手札）は手札の真ん中
          const el = c.uid != null ? root.querySelector?.(`#hand0 [data-uid="${c.uid}"], #hand1 [data-uid="${c.uid}"]`) : null;
          const gy = now.piles[`${owner}:gy`], other = now.piles[`${1 - owner}:gy`];
          const area = !gy || !other || gy.top >= other.top ? now.hand0 : now.hand1;
          const r = el ? el.getBoundingClientRect() : area;
          if (r) { const w = el ? Math.min(el.offsetWidth || r.width, 200) : Math.min(40, r.width); x.rect = { left: r.left + (r.width - w) / 2, top: r.top + (r.height - w * 86 / 59) / 2, width: w, height: w * 86 / 59 }; }
          if (el) x.angle = tiltOf(el, env);
        }
        return x;
      });
      const hideAll = () => { for (const c of cards) if (c.uid != null) view.hide(c.uid, false); }; // 本物の札は、演出が描く写しと入れ替える（このあと対戦が描き直す）
      const host = {
        fx3dRoot: () => root, fx3dView: () => now, fx3dBack: () => deps.backImg(),
        fx3dCard: code => deps.cardImg(defs.get(String(code))), fx3dCardFull: code => deps.cardImg(defs.get(String(code)), undefined, undefined, true),
        fx3dHide: (uid, back) => view.hide(uid, back), fx3dOverlay: canvas => { root.appendChild(canvas); if (o.kind !== 'mill') hideAll(); requestAnimationFrame(ts => { try { o.onStart?.(ts); } catch { /* 任意 */ } }); }, // onStart(ts)：3Dが卓に出た時。ts＝3Dの時計の始まり（同じ回の requestAnimationFrame の時刻。残り表87：着いた順に墓地の数を足す）
      };
      const run = graveMod.play({ host, kind: o.kind, cards, ...(o.stag > 0 ? { stag: o.stag } : {}) });
      const abortG = () => { try { run.stop(); } catch { /* 任意 */ } };
      aborters.add(abortG);
      playing++;
      return withTimeout(run.done, maxPlayMs, '墓地の演出').then(() => true, e => { log('墓地の演出の途中で失敗', e && e.message); return true; }).finally(() => { playing--; aborters.delete(abortG); run.stop(); });
    } catch (e) { log('墓地の演出を出せない', e && e.message); return Promise.resolve(false); }
  }
  /* ---------- 普通の召喚の演出（表の __summon の部品。12-14 演出） ----------
   * summon(root, { kind, cards })：kind＝'normal'通常召喚｜'advance'アドバンス召喚｜'set'裏向きセット｜'flip'反転召喚
   * cards＝[{ uid, d（札の定義）, owner（持ち主の番号 0|1）, zone（'0:mz:2'）, atk?, def?, rect?（出発点の四角。省くと今の手札の札）, angle? }]
   * 盤を描き直す前に呼んで await する（描き直した後でも呼べる）。返り値は Promise<boolean>（false＝出していない）。
   * アドバンスは grave(release) を await してから呼ぶ。相手のセットは表の絵を読まない */
  const SUMMON = ['normal', 'advance', 'set', 'flip', 'high']; // high＝レベル5以上（どの召喚方法でも。cards[].from＝出てくる前の場所。12-16）
  let summonMod = null, summonPromise = null;
  const summonRow = () => { const r = table?.__summon; return r && !r.off && r.part && table.__off !== true ? r : null; };
  const loadSummon = () => summonPromise ||= (async () => {
    await loadTable();
    const row = summonRow();
    if (!row) return null;
    const [, m] = await withTimeout(Promise.all([loadStage(), importer(url(row.part, row.v))]), prepMs, '召喚の演出');
    await withTimeout(Promise.resolve(m.prepare()), prepMs, '召喚の演出の準備');
    return (summonMod = m);
  })().catch(e => { log('召喚の演出を読めない→出さない', e && e.message); return null; });
  async function summon(root, o) {
    try {
      if (!o || !SUMMON.includes(o.kind) || !o.cards?.length || !canPlugin()) return false;
      if (!summonMod) { const off = waitGlow(root, o); return withTimeout(loadSummon(), loadMs, '召喚の演出の読み込み').then(() => { off(); return summonMod ? summon(root, o) : false; }, () => { off(); return false; }); } // 読み込み前なら、少し待ってから出す（アドバンス召喚の演出が飛ぶ件・先輩 12-21）
      const env = deps.global || globalThis;
      for (const a of root.querySelector?.('#board')?.getAnimations?.() || []) { try { a.finish(); } catch { /* 終わりの無い動きはそのまま */ } }
      const view = boardWindow(root, env), now = view.view(), defs = new Map();
      const bottom = (now.zones['0:st:2']?.top ?? 1) >= (now.zones['1:st:2']?.top ?? 0) ? 0 : 1; // 画面の下側の席
      const els = uid => [...(root.querySelectorAll?.(`#board [data-uid="${uid}"], #hand0 [data-uid="${uid}"], #hand1 [data-uid="${uid}"]`) || [])];
      const onBoard = uid => root.querySelector?.(`#board [data-uid="${uid}"]`) || null;
      const jobs = [], cards = [];
      for (const c of o.cards) {
        const side = (c.owner ?? 0) === bottom ? 0 : 1, zone = c.zone || now.cards[c.uid]?.zone;
        if (!zone || c.uid == null) continue;
        const b = onBoard(c.uid), hand = root.querySelector?.(`#hand0 [data-uid="${c.uid}"], #hand1 [data-uid="${c.uid}"]`) || null;
        const after = !!b && !(o.kind === 'flip' && b.classList.contains('back')); // 盤を描き直した後で呼ばれた
        const secret = o.kind === 'set' && (side === 1 || !!hand?.classList.contains('back')); // 中身を見せないセット
        const code = c.d && !secret ? String(c.d.code ?? c.d.name) : null;
        if (code) defs.set(code, c.d);
        const x = { uid: c.uid, code, seat: side, zone, atk: c.atk ?? c.d?.atk, def: c.def ?? c.d?.def, rect: c.rect, angle: c.angle, ...(c.defense ? { defense: true } : {}), ...(c.from ? { from: c.from } : {}) };
        if (!x.rect && o.kind !== 'flip' && (o.kind !== 'high' || (c.from ?? 'hand') === 'hand')) { // high は、手札から出す時だけ手札の四角を渡す（それ以外は置き場の真上に現れる）
          const r = (hand || (side ? root.querySelector?.('#hand1') : root.querySelector?.('#hand0')))?.getBoundingClientRect();
          if (r) { const w = hand ? Math.min(hand.offsetWidth || r.width, 200) : Math.min(40, r.width); x.rect = { left: r.left + (r.width - w) / 2, top: r.top + (r.height - w * 86 / 59) / 2, width: w, height: w * 86 / 59 }; }
          if (hand && x.angle === undefined) x.angle = tiltOf(hand, env);
        }
        cards.push(x); jobs.push({ uid: c.uid, after, old: new Set(els(c.uid)) });
      }
      if (!cards.length) return false;
      /* 本物の札は、流れている間ずっと隠す（途中で盤が描き直されて新しい札が出ても隠し直す） */
      const hidden = new Map();
      const hide = () => { for (const j of jobs) for (const e of els(j.uid)) { if (!hidden.has(e)) hidden.set(e, { j, style: e.style.visibility }); if (e.style.visibility !== 'hidden') e.style.visibility = 'hidden'; } };
      /* 戻すのは「後から出た本物の札」だけ。呼んだ時の手札・伏せ札は、描き直しで消えるまで隠したまま */
      const show = all => { for (const [e, h] of hidden) if (all || h.j.after || !h.j.old.has(e)) e.style.visibility = h.style; };
      const host = {
        fx3dRoot: () => root, fx3dView: () => now, fx3dBack: () => deps.backImg(),
        fx3dCard: code => deps.cardImg(defs.get(String(code))), fx3dHide: () => {},
        fx3dOverlay: canvas => { root.appendChild(canvas); hide(); },
      };
      const run = summonMod.play({ host, kind: o.kind, cards, onFrame: hide });
      playing++;
      const ok = await withTimeout(run.done, maxPlayMs, '召喚の演出').then(() => true, e => { log('召喚の演出の途中で失敗', e && e.message); return false; });
      playing--;
      const arrived = () => jobs.every(j => j.after || [...root.querySelectorAll(`#board [data-uid="${j.uid}"]`)].some(e => !j.old.has(e)));
      const end = all => { show(all); run.stop(); };
      if (!ok || arrived()) end(!ok);
      else { // 呼んだ側が盤を描き直すまで、最後のコマを残す（すき間を作らない）。描き直されなければ元に戻す
        const until = Date.now() + 6000;
        const wait = () => { hide(); if (arrived()) end(false); else if (Date.now() > until) end(true); else (env.requestAnimationFrame || (f => setTimeout(f, 16)))(wait); };
        wait();
      }
      return ok;
    } catch (e) { log('召喚の演出を出せない', e && e.message); return false; }
  }
  /* ---------- 光を札について行かせる（12-16 COLO。先輩「装備魔法とかの枠がズレる」） ----------
   * 描く面は画面に貼りついているので、光を出した後に画面が動く（スクロール・盤の伸び縮み）と、枠だけ元の場所に残っていた。
   * attach(描く面)＝出した時の盤と札の位置を覚える／step(時刻)＝毎コマ、盤が動いた分だけ描く面もずらす。大きさや札の並びが変わって落ち着いたら true（呼んだ側が作り直す）
   * hand＝手札の札（盤ではなく、その札について行く） */
  function follower(root, env, uids, { hand = false, pile = null } = {}) {
    if (pile) hand = true; // 墓地の束の光：束の四角そのものに付けて動かす（束が動いても、枠が右隣へずれて残らない。先輩 12-21）
    let canvas = null, base = null, pend = null, since = 0, shifted = false;
    const read = () => {
      const card = u => (pile ? root.querySelector(`#board [data-pile="${pile}"]`) : null) || root.querySelector(`#board [data-uid="${u}"]`) || root.querySelector(`#hand0 [data-uid="${u}"], #hand1 [data-uid="${u}"]`);
      const a = (hand ? card(uids[0]) : root.querySelector('#board'))?.getBoundingClientRect();
      if (!a || !a.width) return null;
      const H = env.innerHeight || 0, geo = [a.width, a.height]; let cut = false, box = null, n = 0; // box＝結んでいる札をまとめて囲む四角（札が全部ある時だけ使う）
      if (!hand) for (const u of uids) {
        const q = card(u)?.getBoundingClientRect();
        if (q && q.width) { geo.push(q.left - a.left, q.top - a.top, q.width, q.height); if (q.top < 0 || q.bottom > H) cut = true; n++; box = box ? { l: Math.min(box.l, q.left), t: Math.min(box.t, q.top), r: Math.max(box.r, q.left + q.width), b: Math.max(box.b, q.top + q.height) } : { l: q.left, t: q.top, r: q.left + q.width, b: q.top + q.height }; } else geo.push(null, null, null, null);
      }
      const all = n && n === uids.length;
      return { x: a.left, y: a.top, geo, cut, all, box: all ? box : { l: a.left, t: a.top, r: a.left + a.width, b: a.top + a.height } };
    };
    const far = (p, q) => p.some((v, i) => v !== null && q[i] !== null && Math.abs(v - q[i]) > 1.5);
    return {
      attach(c) { canvas = c; base = read(); pend = null; shifted = false; if (env.innerWidth) { c.style.width = env.innerWidth + 'px'; c.style.height = env.innerHeight + 'px'; } }, // 描いた時の大きさのまま置く（スマホのバーが動いても伸び縮みしない）
      step(now) {
        if (!canvas) return false;
        const p = read(); if (!p) return false;
        if (!base) { base = p; return false; }
        const dx = p.x - base.x, dy = p.y - base.y, move = Math.abs(dx) > .25 || Math.abs(dy) > .25;
        // 描いた時の札の四角が、いまの札の四角に重なるように動かす（卓の大きさ・角度が変わった時は伸び縮みもする。作り直せない端末でもズレを残さない）
        const same = p.all === base.all, A = same ? base.box : { l: base.x, t: base.y, r: base.x + base.geo[0], b: base.y + base.geo[1] }, B = same ? p.box : { l: p.x, t: p.y, r: p.x + p.geo[0], b: p.y + p.geo[1] };
        const ratio = (n, o) => { const k = n / o; return Math.abs(n - o) > .5 && Number.isFinite(k) && k > 0 ? k : 1; };
        const sx = ratio(B.r - B.l, A.r - A.l), sy = ratio(B.b - B.t, A.b - A.t), tx = B.l - A.l * sx, ty = B.t - A.t * sy, on = Math.abs(tx) > .25 || Math.abs(ty) > .25 || sx !== 1 || sy !== 1;
        if (on || shifted) { canvas.style.transformOrigin = '0 0'; canvas.style.transform = on ? `translate(${tx}px, ${ty}px)${sx !== 1 || sy !== 1 ? ` scale(${sx}, ${sy})` : ''}` : ''; shifted = on; }
        if (hand || !(far(p.geo, base.geo) || (move && base.cut && !p.cut))) { pend = null; return false; } // cut＝出した時に画面の外へはみ出ていた札（描かれていない所がある）
        if (!pend || far(p.geo, pend.geo) || Math.abs(p.y - pend.y) > .5) { pend = p; since = now; return false; }
        return now - since >= 180; // 動いている途中では作り直さない
      },
    };
  }
  /* ---------- 効果発動の光（表の __glow の部品 lab-activate-glow.js。12-16 演出） ----------
   * glow(root, { uid, kind:'spell'|'trap'|'monster', owner })：場に出ている札の縁が、止めるまで光り続ける（札の絵は読まない・動かさない・隠さない＝伏せ札の中身は出ない）。
   * glowStop(uid)：0.3秒で消える（チェーンの窓が閉じて処理が始まる時）。返り値は glow の始まったか（false＝まだ読み込み中・出せない・もう出している時は true） */
  let onLoaded = null; const kicked = new WeakSet();
  const loadedKick = pr => { if (!pr || kicked.has(pr)) return; kicked.add(pr); pr.then(m => { if (m && onLoaded) try { onLoaded(); } catch { /* 付け直しは任意 */ } }); }; // 部品を初めて読み終えた時に1回だけ、app に「いまの盤で光を出し直して」と知らせる
  let glowMod = null, glowPromise = null;
  const glows = new Map(); // 札の番号 → { api, stopped }
  const glowRow = () => { const r = table?.__glow; return r && !r.off && r.part && table.__off !== true ? r : null; };
  const loadGlow = () => glowPromise ||= (async () => {
    await loadTable();
    const row = glowRow();
    if (!row) return null;
    const [, m] = await withTimeout(Promise.all([loadStage(), importer(url(row.part, row.v))]), prepMs, '発動の光');
    for (const k of ['spell', 'trap', 'monster']) { const a = m.build({ host: null, kind: k }); await withTimeout(Promise.resolve(a.compile(() => false)), prepMs, '発動の光の準備'); a.draw(0); a.dispose(); }
    return (glowMod = m);
  })().catch(e => { log('発動の光を読めない→出さない', e && e.message); return null; });
  function glow(root, o) {
    try {
      if (!o || o.uid == null) return false;
      if (glows.has(o.uid) && !glows.get(o.uid).stopped) return true;
      if (!canPlugin()) return false;
      if (!glowMod) { loadedKick(loadGlow()); return false; } // 初めて読む時：読み終わったら、いまの盤に光を付け直す（次の描き直しまで待たない）
      const env = deps.global || globalThis, kind = ['spell', 'trap', 'monster', 'lock'].includes(o.kind) ? o.kind : 'spell';
      const view = boardWindow(root, env), now = view.view(), inPlay = now.cards[o.uid]?.zone;
      const zone = o.at === 'hand' || o.at === 'grave' ? o.at : inPlay; // 手札・墓地で発動する効果は、その場所で光らせる（部品が手札の札の形・墓地の束の一番上に合わせる。相手の手札は縁だけ）
      if (!zone) return false;
      const bottom = (now.zones['0:st:2']?.top ?? 1) >= (now.zones['1:st:2']?.top ?? 0) ? 0 : 1;
      const follow = follower(root, env, [o.uid], { hand: zone === 'hand' });
      const host = { fx3dRoot: () => root, fx3dView: () => view.view(), fx3dBack: () => deps.backImg(), fx3dCard: () => deps.backImg(), fx3dHide: () => {}, fx3dOverlay: canvas => { canvas.style.zIndex = '20'; root.appendChild(canvas); follow.attach(canvas); } };
      const api = glowMod.build({ host, kind, cards: [{ uid: o.uid, code: null, seat: (o.owner ?? 0) === bottom ? 0 : 1, zone, ...(zone === 'grave' ? { owner: o.owner ?? 0 } : {}) }] }); // 墓地の束の名前は「持ち主の番号:gy」（画面の上下の番号ではない）。自分が後攻の時、自分の墓地の光が相手の墓地に付いていた（先輩 12-21）
      try { api.draw(0); } catch (e) { api.dispose(); throw e; }
      const g = { api, stopped: false }; glows.set(o.uid, g);
      const raf = env.requestAnimationFrame || (f => setTimeout(() => f(Date.now()), 16));
      let t0 = null;
      const tick = now2 => {
        if (t0 === null) t0 = now2;
        try { api.draw(now2 - t0); follow.step(now2); } catch { api.end = 0; }
        if (now2 - t0 >= api.end) { api.dispose(); if (glows.get(o.uid) === g) glows.delete(o.uid); return; }
        raf(tick);
      };
      raf(tick);
      return true;
    } catch (e) { log('発動の光を出せない', e && e.message); return false; }
  }
  /* 使えない手札の原因の札（対戦が付ける印 .locksrc）：発動の波紋と同じ見た目の赤い波紋を、その札の縁から出す。印が消えたら止める（対戦のCSSは触らない＝光が出ている間だけ、赤い輪のCSSを隠す） */
  const lockRoots = new WeakSet(), lockOn = new Set();
  function lockWatch(root) {
    try {
      if (!root || lockRoots.has(root) || typeof MutationObserver === 'undefined') return; lockRoots.add(root);
      let busy = false, hid = false;
      const scan = () => {
        busy = false;
        const want = new Map();
        for (const e of root.querySelectorAll('.card.locksrc[data-uid]')) { const z = e.closest('[data-zone]'), p = z && parseInt(z.dataset.zone, 10); want.set(e.dataset.uid, Number.isFinite(p) ? p : 0); }
        for (const [uid, owner] of want) if (!lockOn.has(uid) || !glowHas(uid)) { if (glow(root, { uid, kind: 'lock', owner })) { lockOn.add(uid); if (!hid && glowMod) { hid = true; const st = (root.ownerDocument || document).createElement('style'); st.textContent = '.card.locksrc::before, .card.locksrc::after { display: none !important }'; root.appendChild(st); } } }
        for (const uid of [...lockOn]) if (!want.has(uid)) { lockOn.delete(uid); glowStop(uid); }
        if (lockOn.size < want.size) setTimeout(() => { if (!busy) { busy = true; scan(); } }, 400);   // 部品を読み終えるまで待ってもう一度
      };
      const kick = () => { if (busy) return; busy = true; (deps.global || globalThis).requestAnimationFrame ? (deps.global || globalThis).requestAnimationFrame(scan) : setTimeout(scan, 16); };
      new MutationObserver(kick).observe(root, { subtree: true, childList: true, attributes: true, attributeFilter: ['class'] });
      kick();
    } catch (e) { log('使えない手札の波紋を付けられない', e && e.message); }
  }
  const glowHas = uid => glows.has(uid) && !glows.get(uid).stopped;
  const glowStop = uid => { const g = glows.get(uid); if (g && !g.stopped) { g.stopped = true; try { g.api.stop(); } catch { /* 消す時は任意 */ } } };
  const glowStopAll = () => { for (const u of [...glows.keys()]) glowStop(u); };
  const glowUids = () => [...glows.keys()].filter(glowHas);
  /* ---------- つながりの光（表の __link の部品 lab-link-glow.js。12-16 演出） ----------
   * link(root, list)：list＝[{ from:{uid,owner}, to:{uid,owner}, buff }]（付けた札 → 付けられたモンスター。buff＝強くする＝true、弱める＝false、結びつくだけ＝null：炎と矢印なし）。
   *   いま場にある組を丸ごと渡す（同じなら何もしない・変わったら作り直す・空なら消す）。札の絵は渡さない（伏せ札の中身は出ない）。
   * linkHide(true)：ほかの3D演出の間は隠す（3D演出が優先）／linkPulse(uid)：その札の組の線をもう一度走らせる／linkUids()：いま結んでいる札の番号 */
  let linkMod = null, linkPromise = null;
  let linkCur = null; // { api, canvas, sig, stopped, list, root, hidden }
  let linkHidden = false, linkBound = false;
  const linkRow = () => { const r = table?.__link; return r && !r.off && r.part && table.__off !== true ? r : null; };
  const loadLink = () => linkPromise ||= (async () => {
    await loadTable();
    const row = linkRow();
    if (!row) return null;
    const [, m] = await withTimeout(Promise.all([loadStage(), importer(url(row.part, row.v))]), prepMs, 'つながりの光');
    // 196番（12-30）：空の組で試し描きしても光の材（シェーダー）が作られず、六芒星の呪縛など最初の1回目の描き出しで0.23秒止まっていた。実物と同じ形の組（強める・弱める・結ぶだけ）で試し描きして先に作っておく（見た目は変えない）
    try { const R = (l, t, w, h) => ({ left: l, top: t, width: w, height: h }), P = (i, b) => ({ from: { zone: `0:st:${i}`, seat: 0, uid: i * 2, rect: R(100 + i * 50, 300, 40, 58) }, to: { zone: `1:mz:${i}`, seat: 1, uid: i * 2 + 1, rect: R(200 + i * 50, 100, 40, 58) }, buff: b }); const a = m.build({ host: null, pairs: [P(0, true), P(1, false), P(2, null)] }); await withTimeout(Promise.resolve(a.compile(() => false)), prepMs, 'つながりの光の準備'); a.draw(0); a.dispose(); } catch (e) { log('つながりの光の先の準備に失敗（出す時に準備する）', e && e.message); }
    return (linkMod = m);
  })().catch(e => { log('つながりの光を読めない→出さない', e && e.message); return null; });
  const linkStop = () => { const c = linkCur; if (!c) return; linkCur = null; if (!c.stopped) { c.stopped = true; try { c.api.stop(); } catch { c.api.end = 0; } } };
  function link(root, list, at = 0) { // at＝作り直す時に、前の光の続きの時刻から始める（線をもう一度走らせない）
    try {
      if (!list || !list.length) { linkStop(); return false; }
      if (!canPlugin()) return false;
      if (!linkMod) { loadedKick(loadLink()); return false; }
      const env = deps.global || globalThis, view = boardWindow(root, env), now = view.view();
      const bottom = (now.zones['0:st:2']?.top ?? 1) >= (now.zones['1:st:2']?.top ?? 0) ? 0 : 1;
      const side = o => ({ uid: o.uid, zone: now.cards[o.uid]?.zone, seat: (o.owner ?? 0) === bottom ? 0 : 1 });
      const pairs = list.map(p => ({ from: side(p.from), to: side(p.to), buff: p.buff === undefined ? true : p.buff })).filter(p => p.from.zone && p.to.zone); // 場にいない札には付けない
      if (!pairs.length) { linkStop(); return false; }
      const sig = JSON.stringify([pairs.map(p => [p.from.uid, p.to.uid, p.from.zone, p.to.zone, p.buff]), env.innerWidth, env.innerHeight]); // 画面の大きさが変わったら作り直す（盤が動いた時は follow がついて行く）
      if (!at && linkCur && !linkCur.stopped && linkCur.sig === sig) { linkCur.list = list; linkCur.root = root; return true; }
      const old = at ? linkCur : null;
      if (!old) linkStop();
      else { old.dead = true; linkCur = null; old.api.dispose(); } // 前の光の面を先に返してから作る（スマホは面を何枚も作れず、作り直しに失敗して古い枠がズレたまま残っていた。同じコマの中なので、すき間は見えない）
      const cur = { api: null, canvas: null, sig, stopped: false, list, root, pairs, t: at, dead: false }, follow = follower(root, env, [...new Set(pairs.flatMap(p => [p.from.uid, p.to.uid]))]);
      const host = { fx3dRoot: () => root, fx3dView: () => view.view(), fx3dBack: () => deps.backImg(), fx3dCard: () => deps.backImg(), fx3dHide: () => {}, fx3dOverlay: canvas => { cur.canvas = canvas; canvas.style.pointerEvents = 'none'; canvas.style.visibility = linkHidden ? 'hidden' : ''; canvas.style.zIndex = '20'; root.appendChild(canvas); follow.attach(canvas); } };
      const api = linkMod.build({ host, cards: [{ uid: pairs[0].from.uid, code: null, seat: pairs[0].from.seat, zone: pairs[0].from.zone }], pairs });
      cur.api = api;
      try { api.draw(0); } catch (e) { api.dispose(); throw e; }
      if (at) try { api.draw(at); } catch { /* 次のコマで描く */ }
      linkCur = cur;
      const raf = env.requestAnimationFrame || (f => setTimeout(() => f(Date.now()), 16));
      let t0 = null;
      const tick = now2 => {
        if (t0 === null) t0 = now2 - at;
        if (cur.dead) { api.dispose(); return; }
        let moved = false; cur.t = now2 - t0;
        try { if (!linkHidden) { api.draw(now2 - t0); moved = follow.step(now2); } } catch { api.end = 0; }
        if (now2 - t0 >= api.end) { api.dispose(); if (linkCur === cur) linkCur = null; return; }
        if (moved && linkCur === cur && !cur.stopped) { link(cur.root, cur.list, Math.max(1, cur.t)); if (cur.dead) { api.dispose(); return; } }
        raf(tick);
      };
      raf(tick);
      if (!linkBound && typeof env.addEventListener === 'function') { // 画面の大きさが変わったら作り直す（少し待ってから1回）
        linkBound = true; let timer = 0;
        env.addEventListener('resize', () => { clearTimeout(timer); timer = setTimeout(() => { const c = linkCur; if (c && !c.stopped) link(c.root, c.list, Math.max(1, c.t)); }, 250); });
      }
      return true;
    } catch (e) { log('つながりの光を出せない', e && e.message); return false; }
  }
  const linkHide = on => { linkHidden = !!on; if (linkCur?.canvas) linkCur.canvas.style.visibility = linkHidden ? 'hidden' : ''; };
  const linkPulse = uid => { const c = linkCur; if (!c || c.stopped || linkHidden) return false; if (uid != null && !c.pairs.some(p => p.from.uid === uid || p.to.uid === uid)) return false; try { c.api.pulse(); return true; } catch { return false; } };
  const linkUids = () => (linkCur && !linkCur.stopped ? linkCur.pairs.flatMap(p => [p.from.uid, p.to.uid]) : []);
  /* ---------- チェーンの演出（表の __chain の部品 lab-chain45.js。12-16 演出） ----------
   * chain(root, list)：list＝いまのチェーン [{ uid, owner, n }]（n＝チェーン番号。下から順）。呼ぶたびに差分を見る：
   *   増えた札＝add（鎖と番号が出る。場にいない札・手札から発動した札には付けない）／消えた札＝resolve（鎖がほどける）／空になった＝ほどけ終わってから stop（全部消す）。
   *   札の絵は渡さない（伏せ札の中身は出ない）。chainHide(true)＝ほかの3D演出の間は隠す（3D演出が優先）。画面の大きさが変わったら作り直す */
  let chainMod = null, chainPromise = null, chainCur = null, chainHidden = false, chainBound = false;
  const chainRow = () => { const r = table?.__chain; return r && !r.off && r.part && table.__off !== true ? r : null; };
  const loadChain = () => chainPromise ||= (async () => {
    await loadTable();
    const row = chainRow();
    if (!row) return null;
    const [, m] = await withTimeout(Promise.all([loadStage(), importer(url(row.part, row.v))]), prepMs, 'チェーンの演出');
    try { const a = m.start({ host: null, links: [] }); await withTimeout(Promise.resolve(a.compile(() => false)), prepMs, 'チェーンの演出の準備'); a.draw(0); a.dispose(); } catch (e) { log('チェーンの演出の先の準備に失敗（出す時に準備する）', e && e.message); }
    return (chainMod = m);
  })().catch(e => { log('チェーンの演出を読めない→出さない', e && e.message); return null; });
  const chainEnd = c => { if (!c || c.stopped) return; c.stopped = true; try { c.api.stop(); } catch { c.api.end = 0; } if (chainCur === c) chainCur = null; };
  function chainOpen(root, links, at = 0) { // 部品を作って回し始める（links＝最初から積む札。at＝作り直す時の続きの時刻）。作れなければ null
    const env = deps.global || globalThis, view = boardWindow(root, env);
    const cur = { api: null, canvas: null, stopped: false, root, alive: new Map(), timer: 0, view, t: at }, follow = follower(root, env, links.map(l => l.uid));
    const host = { fx3dRoot: () => root, fx3dView: () => view.view(), fx3dBack: () => deps.backImg(), fx3dCard: () => deps.backImg(), fx3dHide: () => {}, fx3dOverlay: canvas => { cur.canvas = canvas; canvas.style.pointerEvents = 'none'; canvas.style.visibility = chainHidden ? 'hidden' : ''; canvas.style.zIndex = '20'; root.appendChild(canvas); follow.attach(canvas); } };
    for (const l of links) cur.alive.set(l.uid, l);
    const api = chainMod.start({ host, links: links.map(l => ({ uid: l.uid, zone: l.zone, seat: l.seat, n: l.n })) });
    cur.api = api;
    try { api.draw(0); if (at) api.draw(at); } catch (e) { api.dispose(); throw e; }
    const raf = env.requestAnimationFrame || (f => setTimeout(() => f(Date.now()), 16));
    let t0 = null;
    const tick = now2 => {
      if (t0 === null) t0 = now2 - at;
      let moved = false; cur.t = now2 - t0;
      try { if (!chainHidden) { api.draw(now2 - t0); moved = follow.step(now2); } } catch { api.end = 0; }
      if (moved && chainCur === cur && !cur.stopped && !cur.dead) chainRemake(cur);
      if (now2 - t0 >= api.end || cur.dead) { api.dispose(); clearTimeout(cur.timer); if (chainCur === cur) chainCur = null; return; }
      raf(tick);
    };
    raf(tick);
    return cur;
  }
  function chainRemake(c) { // いま積まれている札で、続きの時刻から作り直す
    if (!c || c.stopped || c.dead || !c.alive.size) return;
    c.dead = true; if (chainCur === c) chainCur = null; clearTimeout(c.timer); // 前の面を先に返してから作る（つながりの光と同じ）
    try { c.api.dispose(); chainCur = chainOpen(c.root, [...c.alive.values()], Math.max(1, c.t)); } catch (e) { log('チェーンの演出の作り直しに失敗', e && e.message); }
  }
  function chain(root, list) {
    try {
      const env = deps.global || globalThis;
      if (chainCur && chainCur.root !== root) { chainCur.dead = true; chainCur = null; }
      if (!list || !list.length) { // 空：最後の札がほどけ終わってから全部を消す
        const c = chainCur; if (!c || c.stopped) return false;
        for (const u of [...c.alive.keys()]) { try { c.api.resolve(u); } catch { /* 任意 */ } c.alive.delete(u); }
        clearTimeout(c.timer); c.timer = setTimeout(() => { if (chainCur === c && !c.alive.size) chainEnd(c); }, 900);
        return false;
      }
      if (!canPlugin()) return false;
      if (!chainMod) { loadChain(); return false; }
      const view = boardWindow(root, env), now = view.view();
      const bottom = (now.zones['0:st:2']?.top ?? 1) >= (now.zones['1:st:2']?.top ?? 0) ? 0 : 1;
      const links = list.map(l => ({ uid: l.uid, zone: now.cards[l.uid]?.zone, seat: (l.owner ?? 0) === bottom ? 0 : 1, n: l.n })).filter(l => l.zone); // 場にいない札には付けない
      if (!chainCur || chainCur.stopped) { if (!links.length) return false; chainCur = chainOpen(root, links); bindChainResize(env); return !!chainCur; }
      const c = chainCur; clearTimeout(c.timer);
      const keep = new Set(list.map(l => l.uid));
      for (const u of [...c.alive.keys()]) if (!keep.has(u)) { try { c.api.resolve(u); } catch { /* 任意 */ } c.alive.delete(u); } // 処理が済んだ札
      for (const l of links) if (!c.alive.has(l.uid)) { c.alive.set(l.uid, l); try { c.api.add({ uid: l.uid, zone: l.zone, seat: l.seat, n: l.n }); } catch { /* 任意 */ } } // 積まれた札
      return true;
    } catch (e) { log('チェーンの演出を出せない', e && e.message); return false; }
  }
  function bindChainResize(env) {
    if (chainBound || typeof env.addEventListener !== 'function') return;
    chainBound = true; let timer = 0;
    env.addEventListener('resize', () => { clearTimeout(timer); timer = setTimeout(() => { // 画面の大きさが変わったら、いま積まれている札で作り直す
      chainRemake(chainCur);
    }, 250); });
  }
  const chainHide = on => { chainHidden = !!on; if (chainCur?.canvas) chainCur.canvas.style.visibility = chainHidden ? 'hidden' : ''; };
  const chainOn = () => !!chainCur && !chainCur.stopped;
  const trapOn = () => !!table && !!table.__trap && !table.__trap.off; // 伏せた罠は、カードの行が無くても発動の場面を出す
  const castReady = (name, kind, wait = false) => { // wait＝まだ読み込み中でも「出す」と答える（castStart が、待つ間の光を付けて読み終わるまで待つ。先輩 12-21：始めてすぐの死者蘇生が2Dに落ちた）
    try {
      if (!canPlugin() || !table || table.__off === true || table[name]?.off || !(kind === 'trap' ? trapOn() : (kind === 'spell' || kind === 'monster') && table[name]?.cast !== false)) return false; // 魔法は、表に cast:true が無くても「置く→発動時エフェクト」を出す（切る時は cast:false）
      if (!castMod) { loadCast(); return !!wait; }
      return true;
    } catch { return false; }
  };
  const castEnd = () => { const c = cast; cast = null; try { c?.h.end(); } catch (e) { log('発動の演出の片付けに失敗', e && e.message); } };
  const castWait = on => { try { cast?.h.wait(on); } catch { /* 任意 */ } };
  const castAsk = () => { try { cast?.h.ask?.(); } catch { /* 任意 */ } };
  /** 発動の光と霧の中で対象を選ぶ（12-21）。items＝[{ el, side }]、onDone(i)、text＝案内、marks＝{ sync, clear }。使えなければ false（画面上のダイヤで選ぶ） */
  const castChooseCancel = () => { try { cast?.h.chooseCancel?.(); } catch { /* 消せなくても進む */ } };
  const castChoose = (items, onDone, text, marks) => { try { return !!cast?.h.choose?.(items, onDone, text, marks); } catch (e) { log('発動の演出の中で選べない', e && e.message); return false; } };
  const casting = () => (cast && cast.h.alive ? { uid: cast.uid, player: cast.player } : null);
  /** o：{ uid, player, me, code, d, kind, zone, from, fromSet, speed }。返り値は、置き終わったら解ける Promise */
  function castStart(root, o) {
    if (!castMod) { // 未読込：待つ間の光を付けて、読み終わるまで待ってから始める（loadMs で間に合わなければ、その回だけ今の演出＝2D）
      const off = waitGlow(root, { cards: [{ uid: o.uid }] });
      return withTimeout(loadCast(), loadMs, '発動の演出の読み込み').then(() => { off(); return castMod ? castStart(root, o) : undefined; }, e => { off(); log(`${e && e.message}→今回は今の演出`); });
    }
    castEnd();
    try {
      const view = boardWindow(root, deps.global || globalThis), bars = hideBars(root);
      const h = castMod.start(root, { ...o, view: () => view.view(), card: () => deps.cardImg(o.d), cardFull: () => deps.cardImg(o.d, undefined, undefined, true), back: () => deps.backImg() });
      const landed = Promise.race([h.landed, new Promise(ok => setTimeout(ok, 8000))]); // 描き直しが止まる端末でも、対戦は先へ進む
      cast = { uid: o.uid, player: o.player, h, landed };
      shown.add(o.uid);
      const row = rowOf(o.d?.name); if (row) loadPart(o.d.name, row); // 効果の演出の準備は、置く動きの間に始める（置き終わってから待たせない）
      return landed.then(() => { bars(); });
    } catch (e) { log('発動の演出を始められない', e && e.message); castEnd(); return Promise.resolve(); }
  }

  /** 描く準備。シェーダーは裏で作るので時間がかかっても画面は止まらない。演出が始まったら中断して、終わってからやり直す */
  async function prepared(stage, mod, row, opts = {}) {
    opts.keepLive = true;
    if (row.hold) { while (playing) await sleep(200); return mod.prepare(); } // hold:true＝自分で描く面を持つ「残る演出」
    while (!opts.stop) { // opts.stop＝打ち切られた（60秒で終わらなかった）：裏で回し続けて GPU を使わない（12-29 演出）
      while (playing && !opts.stop) await sleep(200);
      if (opts.stop) return;
      if ((await stage.prepare(row.part, mod, opts)) !== false) return;
      await sleep(200);
    }
  }
  const prepOpts = new Map();   // 準備のしかた（calm＝押した直後を避けて裏で進める。押されて今すぐ要る時は false にする）
  const loadPart = (name, row, bg) => {
    if (parts.has(name) && !bg) { const o = prepOpts.get(name); if (o) o.calm = false; }   // 先に裏で始めていても、要る時は待たせない
    if (!parts.has(name)) {
      const popts = { calm: !!bg }; prepOpts.set(name, popts);
      let mine = null;
      partState.set(name, '途中');
      parts.set(name, mine = (async () => {
        const [stage, mod] = await withTimeout(Promise.all([loadStage(), importer(url(row.part, row.v))]), prepMs, `演出（${name}）`);
        if (mod.load) await withTimeout(Promise.resolve(mod.load()), prepMs, `演出の絵（${name}）`);
        await withTimeout(Promise.resolve(prepared(stage, mod, row, popts)), prepMs * 3, `描く準備（${name}）`); // 発動の前に済ませる（本番で固まらない）。iPhone では60秒で終わらず演出が全部出なかった（12-30）ので、打ち切りは3倍の長さにする
        if (row.hold) loaded.set(name, mod);
        partState.set(name, '済');
        return { stage, mod, file: row.part, hold: !!row.hold };
      })().catch(e => { popts.stop = true; partState.set(name, /終わらない/.test(String(e && e.message)) ? '打ち切り' : '失敗'); log(`${name}：読めない→今の演出（裏の準備は止める・30秒後にもう一度）`, e && e.message); setTimeout(() => { if (parts.get(name) === mine) parts.delete(name); }, 30000); return null; }));
    }
    return parts.get(name);
  };

  /** デュエルを始める時などに、デッキに入っているカード名を渡して先に準備する（任意。しなくても、初めて出る時に準備する） */
  /** 先読みの全部が終わった時に解ける約束を、点検（門）が待てるように __fxWarmP に置く（12-29 演出・見た目も動きも変えない） */
  const warm = names => { const p = warm0(names); if (names && names.length) globalThis.__fxWarmP = globalThis.__fxWarmP ? Promise.all([globalThis.__fxWarmP, p]) : p; return p; };
  async function warm0(names) {
    try {
      if (!canPlugin()) return;
      await loadTable();
      const list = (names || []).filter(n => rowOf(n) && !parts.has(n)), needCast = !!names?.length; // 発動の演出は、どの魔法・罠でも使う
      const needGrave = !!graveRow() && !!names?.length && !graveMod;
      const needSummon = !!summonRow() && !!names?.length && !summonMod;
      const needGlow = !!glowRow() && !!names?.length && !glowMod;
      const needLink = !!linkRow() && !!names?.length && !linkMod;
      const needChain = !!chainRow() && !!names?.length && !chainMod;
      if (!list.length && !needCast && !needGrave && !needSummon && !needGlow && !needLink && !needChain) return;
      const early = Math.min(warmDelayMs, 1000); // 召喚・墓地の演出は、どの対戦でも最初の数手で使う（アドバンス召喚が約4秒止まった・先輩 12-21）ので、一番先に、少し早く読む
      await sleep(early);
      if (needCast) { await loadCast(); await sleep(warmGapMs); } // 発動の演出（霧の中で選ぶ死者蘇生・サイクロンなど）も、最初の数手で使う：遅れると2Dの選びに落ちる（先輩 12-21）
      if (needSummon) { await loadSummon(); await sleep(warmGapMs); }
      if (needGrave) { await loadGrave(); await sleep(warmGapMs); }
      await sleep(Math.max(0, warmDelayMs - early)); // 残りは盤が落ち着いてから（開いた直後の固まりを重ねない）

      if (needGlow) { await loadGlow(); await sleep(warmGapMs); } // 効果発動の光もどの対戦でも使う
      if (needChain) { await loadChain(); await sleep(warmGapMs); } // チェーンの演出（2つ以上積まれた時）もどの対戦でも使う
      if (needLink) { await loadLink(); await sleep(warmGapMs); } // つながりの光（装備・ユニオン・永続罠）もどの対戦でも使う
      for (const n of list) { await loadPart(n, rowOf(n), true); await sleep(warmGapMs); } // 1つずつ順に。間は画面に譲る
    } catch (e) { log('先の準備に失敗', e && e.message); }
  }

  /** 対戦の始めの「読み込み」（12-31 先輩）：共通の3D（発動・召喚・リリース・墓地・光・チェーン・つながり）と、渡された札の部品を、休まず（calm なし）順に準備する。
   *  onProgress(済んだ数, 全部の数)。全部終わるか maxMs（既定40秒。越えたら対戦を始め、準備は裏で続く）で解ける。1つ失敗しても続ける（その分は今の演出） */
  async function warmNow(names, onProgress, maxMs = 40000) {
    let commonDone = false, onCommon = null; // 12-31 先輩「召喚やリリースの演出を先に」：共通の演出（発動・召喚・リリース／墓地・光・チェーン・つながり）は、40秒を越えても済むまで待つ（最長150秒）。札ごとの3Dだけ40秒で打ち切って裏で続ける
    const rep = (d, t) => { try { onProgress?.(d, t); } catch { /* 表示は任意 */ } };
    const body = (async () => {
      if (!canPlugin()) return 0;
      await loadTable();
      const steps = [];
      let nCommon = 0;
      steps.push(loadCast);
      if (summonRow()) steps.push(loadSummon);
      if (graveRow()) steps.push(loadGrave);
      if (glowRow()) steps.push(loadGlow);
      if (chainRow()) steps.push(loadChain);
      if (linkRow()) steps.push(loadLink);
      nCommon = steps.length;
      for (const n of [...new Set(names || [])]) { const row = rowOf(n); if (row) steps.push(() => loadPart(n, row, false)); }
      let done = 0; rep(0, steps.length);
      for (const st of steps) { try { await st(); } catch (e) { log('読み込みの1つが失敗', e && e.message); } rep(++done, steps.length); if (done >= nCommon && !commonDone) { commonDone = true; onCommon?.(); } await sleep(0); }
      return steps.length;
    })().catch(e => { log('読み込みに失敗', e && e.message); return 0; });
    return new Promise(ok => {
      body.then(ok);
      setTimeout(() => ok(-1), 150000);
      setTimeout(() => { if (commonDone) ok(-1); else onCommon = () => ok(-1); }, maxMs);
    });
  }

  /** true＝演出を出した（呼び出し側は今の演出を出さない）／false＝何も出していない（今の演出を出す） */
  /** 動いている演出を途中で止めるための登録（BACK：先輩 12-22「いつでも一つ戻る」）。止めると、片付けて盤面を元の見た目に戻す */
  const aborters = new Set();
  const abortAll = () => {
    for (const a of [...aborters]) { try { a(); } catch { /* 止められなくても進む */ } }
    aborters.clear();
    try { castEnd(); } catch { /* 任意 */ }
    try { glowStopAll?.(); } catch { /* 任意 */ }
    try { linkStop(); } catch { /* 任意 */ }
    try { chainEnd(chainCur); } catch { /* 任意 */ }
  };
  async function tryPluginFx(root, info) {
    try {
      if (!info || !canPlugin()) return false;
      await loadTable();
      const castUid = info.castUid, skipLead = castUid != null && shown.delete(castUid) && !!castMod; // 発動の動きはもう見せた
      const name = info.name || (info.self && info.self.d && info.self.d.name);
      const row = name ? rowOf(name) : null;
      if (!row) return false;
      const got = await withTimeout(loadPart(name, row), loadMs, `準備が間に合わない（${name}）`).catch(e => { log(`${e && e.message}→今回は今の演出`); return null; }); // 12-31：待ちを loadMs の8倍にしたら、決めた場面（117番）が公開で戻った。待ちは元のまま。押された札の準備は、loadPart が calm を外して急ぐ
      if (!got) return false;
      if (cast && cast.uid === castUid) await cast.landed; // 置く途中で返事が決まっても、置き終わってから効果へ
      const { snap, defs } = snapshotOf({ ...info, name });
      if (info.d && info.d.code !== undefined && !defs.has(String(info.d.code))) defs.set(String(info.d.code), { d: info.d }); // 手札から発動した札（盤面に無い）の絵
      const view = boardWindow(root, deps.global || globalThis);
      const chosen = snap.dest[0] || snap.target || null;
      /* 発動の演出から渡す：盤の見た目を戻して光と霧を一番手前に残し、効果の演出の面はすぐ出して上に重ねる（間があかないように） */
      const handoff = () => { if (cast && cast.uid === castUid) { castEnd(); return true; } return false; };
      const mountFx = (low, high) => { const over = handoff(); view.mount(low, high); if (over) for (const c of [low, high]) { c.style.transition = 'none'; c.style.opacity = '1'; } };
      const host = {
        fx3dCard: code => { const x = defs.get(String(code)); if (!x) throw new Error(`札の絵が無い：${code}`); return deps.cardImg(x.d, x.atk, x.def); },
        fx3dBack: () => deps.backImg(),
        fx3dChosen: () => chosen,
        fx3dBoard: () => snap.board,
        fx3dSnapshot: () => snap, // 演出が使えるのはこの写しだけ
        fx3dRoot: () => root,
        fx3dView: () => view.view(), fx3dMount: mountFx, fx3dHide: (uid, back) => view.hide(uid, back), fx3dLook: (light, sx, sy) => view.look(light, sx, sy), // 盤面の見た目の窓口（boardWindow）
        fx3dPlace: (key, canvas, def, uid) => view.place(key, canvas, def, uid), fx3dUnplace: el => view.unplace(el),
      };
      /* 発動した札が墓地へ行く所を、共通の「使用後」に入れ替える（卓に残る札＝stays の行は、入れ替えない） */
      if (graveRow()?.spent && !graveMod) await withTimeout(loadGrave(), loadMs, '墓地の演出が間に合わない').catch(e => log(e && e.message));
      const env = deps.global || globalThis, selfDef = info.self?.d || info.d || null, selfUid = snap.self?.uid ?? snap.uid;
      let spend = null;
      if (spentOn() && !row.stays && !info.stays && selfDef) { // info.stays＝札はまだ場にある（墓地へ行く時に対戦の側が出す）
        const now = view.view(), mineSeat = (now.zones['0:st:2']?.top ?? 1) >= (now.zones['1:st:2']?.top ?? 0) ? 0 : 1;
        const zone = now.cards[selfUid]?.zone || snap.selfAt || `${snap.me ? mineSeat : 1 - mineSeat}:st:2`;
        spend = { uid: selfUid, d: selfDef, owner: Number(zone.split(':')[0]), zone };
      }
      if (env.__fx3d) env.__fx3d.stay = spentOn() && (got.hold || !!spend || !!info.stays); // true＝部品は発動した札を墓地へ運ばない
      if (got.hold) { handoff(); return await startHold(root, got.mod, host, snap, name, true, undefined, skipLead); }
      playing++;
      try {
      return await new Promise(resolve => {
        let handle = null, done = false;
        const bars = hideBars(root);
        const abortMe = () => finish(false);
        aborters.add(abortMe);
        const finish = (ok = true) => {
          if (done) return;
          done = true; aborters.delete(abortMe); clearTimeout(guard); clearTimeout(after);
          try { handle && handle.close && handle.close(); } catch (e) { log('片付けに失敗', e && e.message); }
          try { view.restore(); } catch (e) { log('盤面を戻すのに失敗', e && e.message); }
          const used = ok && spend ? grave(root, { kind: 'spent', cards: [spend] }) : null; // 同じコマの中で続けて描く（間があかない）
          if (ok) Promise.resolve(used).then(() => showBars(bars)).then(() => resolve(ok)); else { bars(); resolve(ok); }
        };
        const playMs = snap && ((snap.dim && snap.dim.choose) || snap.choose) ? Math.max(maxPlayMs, 600000) : maxPlayMs; // 人が3Dの中で選ぶ間は、30秒で切らない（選び終わるまで待つ）
        const guard = setTimeout(() => { log(`${name}：${playMs}ms 経っても終わらない→切り上げ`); finish(true); }, playMs);
        let after = 0;
        try {
          handle = got.stage.play(got.file, got.mod, host, () => { after = setTimeout(() => finish(true), 60); }, skipLead ? castMod.LEAD : 0);
          if (!handle) { finish(false); return; }
        } catch (e) { log(`${name}：始まる前に失敗→今の演出`, e && e.message); try { got.stage.clear?.(); } catch { /* 片付けは任意 */ } finish(false); }
      });
      } finally { playing--; }
    } catch (e) { log('差しこみ口で失敗→今の演出', e && e.message); return false; }
  }

  /** 卓に残る演出を始める。activate＝発動の再生から（終わるまで待つ）。失敗は false（今の演出へ） */
  async function startHold(root, mod, host, snap, name, activate, card, skipLead) {
    let counted = false;
    let bars = null; // LP の枠を消すのは発動の演出の間だけ（剣が卓に残る3ターンの間は出したまま）
    try {
      const uid = card ? card.uid : (snap.self && snap.self.uid) ?? snap.uid, zone = card ? card.zone : snap.selfAt, turns = card ? card.turns : 0;
      if (uid == null || !zone) return false; // 置き場（zone の頭の数字）で、どちらの席の札か分かる
      holds.get(uid)?.handle.close();
      if (activate) { bars = hideBars(root); playing++; counted = true; }
      const handle = mod.hold({ ...host, fx3dRoot: () => root }, { activate, zone, turns, uid, skipLead });
      holds.set(uid, { handle, turns, name });
      await withTimeout(handle.done, maxPlayMs, name);
      await showBars(bars);
      return true;
    } catch (e) { log(`${name}：始まる前に失敗→今の演出`, e && e.message); return false; }
    finally { bars?.(); if (counted) playing--; }
  }

  /**
   * 卓に残る演出を、今の盤に合わせる。cards＝表の魔法・罠 [{ uid, name, d, zone, turns }]（自分の分が先）、why(uid)＝無くなった訳（'expire'｜'break'｜'gone'）
   */
  function sustain(root, cards = [], why = () => 'gone') {
    try {
      for (const [uid, h] of holds) {
        const c = cards.find(x => x.uid === uid);
        if (!c) {
          const reason = why(uid);
          holds.delete(uid); h.handle.end(reason);
          if (reason === 'expire' && spentOn() && h.d && h.zone) { // 役目を終えた剣：消えきってから「使用後」
            const after = () => (h.handle.alive ? setTimeout(after, 30) : grave(root, { kind: 'spent', cards: [{ uid: null, d: h.d, owner: Number(h.zone.split(':')[0]), zone: h.zone }] }));
            after();
          }
          continue;
        }
        h.d = c.d; h.zone = c.zone;
        if (c.turns !== h.turns) { h.turns = c.turns; h.handle.turns(c.turns); }
        if (!h.handle.alive) holds.delete(uid);
      }
      if (holds.size || !canPlugin()) return; // 残すのは1枚分
      const c = cards.find(x => rowOf(x.name)?.hold);
      if (!c) return;
      const mod = loaded.get(c.name);
      if (!mod) { loadPart(c.name, rowOf(c.name)); return; }
      const view = boardWindow(root, deps.global || globalThis);
      const host = { fx3dCard: () => deps.cardImg(c.d), fx3dBack: () => deps.backImg(), fx3dSnapshot: () => null, fx3dView: () => view.view() };
      startHold(root, mod, host, null, c.name, false, c);
    } catch (e) { log('残る演出を合わせるのに失敗', e && e.message); }
  }
  /** ほかのカードの演出の間は、残る演出をうすくする */
  const busy = on => { for (const h of holds.values()) { try { h.handle.busy(!!on); } catch { /* 任意 */ } } };

  /** このカードの3D演出を出せる見込みがあるか（表をまだ読んでいなければ読み始めて false） */
  const has = name => { try { if (!canPlugin()) return false; if (!table) { loadTable(); return false; } return !!rowOf(name); } catch { return false; } };

  const api = { lockWatch, setOnLoaded: f => { onLoaded = f; }, tryPluginFx, warm, warmNow, has, sustain, busy, castReady, castStart, castWait, castAsk, castChoose, castChooseCancel, abortAll, castEnd, casting, grave, summon, glow, glowHas, glowStop, glowStopAll, glowUids, link, linkHide, linkPulse, linkUids, chain, chainHide, chainOn };
  /* ?diag=1 の板用（先輩の実機で、演出が出ない原因を決める。ふだんの画面には出ない） */
  const last = {};
  for (const k of ['tryPluginFx', 'grave', 'summon']) { const f = api[k]; if (typeof f !== 'function') continue; api[k] = (...a) => { const r = f(...a); try { Promise.resolve(r).then(v => { last[k] = `${v ? 'true' : 'false'}@${Math.round(performance.now() / 1000)}s`; }, () => { last[k] = 'エラー'; }); } catch { /* 板用 */ } return r; }; }
  api.diag = () => {
    const nav = globalThis.navigator || {}, rm = (() => { try { return globalThis.matchMedia('(prefers-reduced-motion: reduce)').matches; } catch { return '?'; } })();
    const off = (() => { try { return globalThis.localStorage.getItem('ygo-fx-plugin'); } catch { return '?'; } })();
    let gl = '?'; try { gl = webglOk(globalThis.document) ? 'ok' : 'NG'; } catch (e) { gl = 'エラー'; }
    const st = m => (m ? '済' : '無'), card = [...partState].map(([n, s]) => `${n.slice(0, 5)}:${s}`).join(' ');
    return [
      `使える:${canPlugin()}  CPU${nav.hardwareConcurrency}・メモリ${nav.deviceMemory}・動き減${rm}・off=${off}・webgl:${gl}`,
      `表:${table ? '読めた' : '未'}  共通 発動${st(castMod)}・召喚${st(summonMod)}・墓地${st(graveMod)}・光${st(glowMod)}・鎖${st(chainMod)}・つながり${st(linkMod)}`,
      `札ごと ${card || '(まだ無し)'}`,
      `直近 tryPluginFx:${last.tryPluginFx || '-'} grave:${last.grave || '-'} summon:${last.summon || '-'}`,
      `GLの面 組${(globalThis.__fxPairs || []).length}(×2)・作った${globalThis.__glMade ?? '?'}・失われた${globalThis.__glLost ?? '?'}`,
      ...logRing.map(l => `ログ ${l}`),
    ];
  };
  globalThis.__fxPlugin = api;   // 電子パネルの卓（panelmat-table.js）が、使えない手札の原因の波紋を付けるための口
  return api;
}
