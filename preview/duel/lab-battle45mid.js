// 【中間版の土台（演出 12-20）】lab-battle45fm.js の写し。環境の層は立体の面にも描き（電子の質感つき）、真上から撮った点の光は弱めに敷く。
// 【卓と演出の見せ方デモ用】lab-battle45.js の写し（もとは触らない）。blendMat の所だけ足した（案1の溶ける・案2の点の光）。
// CPU対戦の卓で、3Dデモ（lab-45.html）と同じ見え方の演出を出す土台（lab-stage.js の部品の形）。12-12 MOMO
// 演出の部品（lab-○○45.js）は中身を変えずに使う。盤面は host の窓口（fx3dSnapshot・fx3dView・fx3dMount・fx3dHide・fx3dLook・fx3dCard・fx3dBack）だけで知る
// 作り：盤面の下の面（雲・床など）と上の面（札・光）を差しこみ、傾いた盤面と同じカメラ（遠近900px・同じ角度と大きさ）で描く
// （中間版は __fxplan を触らない：点々版の部品と同じ画面に出ても、お互いの切り替えが乱れないように）
import { THREE, environment, bloomPipeline, sharedSurfaces } from './lab-3d.js';
import { release } from './lab-stage.js';
import { battleDealTable } from './lab-dealing-battle.js?v=20270227000000';
import * as momo from './lab-momo.js?v=20261205230933';
import { activation, LEAD } from './lab-activate.js?v=20261207010000';
import { shakeOf } from './lab-deck.js?v=20261205233405';
import { SEEDS } from './lab-common.js';
import { puff3d } from './lab-harpie-solid.js?v=20261205230533';

const P = 900, clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
const tex = c => { const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; };

/* ---------- 効果音とBGM（3Dデモと同じ組み合わせ）。読み込みは load() で、組み立ては build で ---------- */
const SOUNDS = {
  harpie: { files: () => Promise.all([import('./lab-sfx45.js?v=20261209700000'), import('./lab-bgmharpie.js?v=20261212180000')]), make: ([s, b], fx) => { const br = fx.breaks.map(ms => ms / 1000); return b.withBgm(s.cardSound(br), br); }, unlock: null },
  decree: { files: () => Promise.all([import('./lab-sfxdecree.js?v=20261209600000'), import('./lab-bgmdecree.js?v=20261212180000')]), make: ([s, b], fx) => b.withBgm(s.decreeSound(fx.cues, LEAD / 1000), fx.cues, LEAD / 1000), unlock: 'unlockDecree' },
  mirror: { files: () => Promise.all([import('./lab-sfxmirror.js?v=20261209660000'), import('./lab-bgmmirror.js?v=20261212180000')]), make: ([s, b], fx) => b.withBgm(s.mirrorSound(fx.cues, LEAD / 1000), fx.cues, LEAD / 1000), unlock: 'unlockMirror' },
  pit: { files: () => Promise.all([import('./lab-sfxpit.js?v=20261209680000'), import('./lab-bgmpit.js?v=20261212180000')]), make: ([s, b], fx) => b.withBgm(s.pitSound(fx.cues, LEAD / 1000), fx.cues, LEAD / 1000), unlock: 'unlockPit' },
  reborn: { files: () => Promise.all([import('./lab-sfxreborn.js?v=20261212200000'), import('./lab-bgmreborn.js?v=20261212200000')]), make: ([s, b], fx) => b.withBgm(s.rebornSound(fx.times, LEAD), fx.times, LEAD), unlock: null },
  living: { files: () => Promise.all([import('./lab-sfxliving.js?v=20261212200000'), import('./lab-bgmliving.js?v=20261212200000')]), make: ([s, b], fx) => b.withBgm(s.livingSound(fx.times, LEAD), fx.times, LEAD), unlock: null },
  terra: { files: () => Promise.all([import('./lab-sfxterra.js?v=20261209770002'), import('./lab-bgmterra.js?v=20261212234000')]), make: ([s, b], fx) => b.withBgm(s.terraSound(fx.times, LEAD), fx.times, LEAD), unlock: null },
  cyclone: { files: () => Promise.all([import('./lab-sfxcyclone.js?v=20261209640000'), import('./lab-bgmcyclone.js?v=20261216000000')]), make: ([s, b], fx) => b.withBgm(s.cycloneSound(fx.times, LEAD), fx.times, LEAD), unlock: null },
  hole: { files: () => Promise.all([import('./lab-sfxhole.js?v=20261209690000'), import('./lab-bgmhole.js?v=20261212180000')]), make: ([s, b], fx) => b.withBgm(s.holeSound(fx.cues, LEAD / 1000), fx.cues, LEAD / 1000), unlock: 'unlockHole' },
};
const muted = () => { try { return localStorage.getItem('gx-duel-sound') === 'off'; } catch { return false; } };

/* ---------- 描く面は、ページに下・上の1組だけ ---------- */
let core = null;
export function surfaces(prep = false) {
  return core = sharedSurfaces(prep);   // 描く面は、ページで1組を共用（lab-3d.js）
}

/* ---------- 画面の四角 → 傾きを外した盤面の四角（3Dデモは、傾ける前の場所を測って使う） ---------- */
export function geometry(view) {
  const [m11, m21, m41, m12, m22, m42, m14, m24, m44] = view.m, { cx, cy } = view;
  const project = (u, v) => { const k = m14 * u + m24 * v + m44; return [cx + (m11 * u + m21 * v + m41) / k, cy + (m12 * u + m22 * v + m42) / k]; };
  const unproject = (X, Y) => {
    const dx = X - cx, dy = Y - cy, a = m11 - dx * m14, b = m21 - dx * m24, c = m12 - dy * m14, d = m22 - dy * m24, e = dx * m44 - m41, f = dy * m44 - m42, det = a * d - b * c;
    return [(e * d - b * f) / det, (a * f - e * c) / det];
  };
  const rect = (l, t, w, h) => ({ left: l, top: t, width: w, height: h, right: l + w, bottom: t + h });
  const flat = q => {
    if (!q) return null;
    const [u, v] = unproject(q.left + q.width / 2, q.top + q.height / 2), sx = Math.abs(project(u + 1, v)[0] - project(u, v)[0]), sy = Math.abs(project(u, v + 1)[1] - project(u, v - 1)[1]) / 2;
    const w = q.width / sx, h = q.height / sy;
    return rect(cx + u - w / 2, cy + v - h / 2, w, h);
  };
  return { flat, board: rect(cx - view.w / 2, cy - view.h / 2, view.w, view.h), deg: Math.asin(clamp(-m24 * P, -1, 1)), k: m11, up: m42 / m44 };
}

/** 描く準備（発動の前）の時の、仮の盤面（45度に傾けた形） */
export function dummyView() {
  const w = Math.min(innerWidth, 412), h = w * 1.35, d = Math.PI / 4, box = (x, y) => ({ left: x, top: y, width: 46, height: 46, right: x + 46, bottom: y + 46 });
  const cx = innerWidth / 2, cy = innerHeight / 2;
  return { m: [1, 0, 0, 0, Math.cos(d), 0, 0, -Math.sin(d) / P, 1], w, h, cx, cy, size: { w: 50, h: 58 }, hand0: box(cx - 23, cy + h / 2), hand1: box(cx - 23, cy - h / 2), cards: {},
    zones: { '0:st:2': box(cx - 23, cy + 90), '0:mz:2': box(cx - 23, cy + 30), '1:mz:2': box(cx - 23, cy - 70), '1:st:2': box(cx - 23, cy - 130) },
    piles: { '0:gy': box(cx + 120, cy + 40), '1:gy': box(cx - 170, cy - 90), '0:banished': box(cx + 120, cy - 10), '1:banished': box(cx - 170, cy - 40), '0:deck': box(cx + 120, cy + 90), '1:deck': box(cx - 170, cy - 140) } };
}

/**
 * cfg：{ code（発動する札の番号）, mod（演出の部品）, kind: 'aimed'（壊す相手を持つ）|'harpie', set（伏せ札から発動）, sound（SOUNDS の名前）, mine（自分が使った時だけ出す）,
 *   spin（相手が使った時は、部品の立体を盤の中心で半回転する）,
 *   depth（上の面に奥行きの記録を持つ）, stay（札がめくれて発動する間も、壊れる札を盤に見せておく） }
 * 返り値：lab-stage.js の部品の { build, load }
 */
const tick = () => new Promise(ok => setTimeout(ok, 30));
/**
 * シェーダーを少しずつ裏で用意する（待つ間も画面は動く・12-13 MOMO）。描く時と同じ条件（描く面・描き先・環境・層・明かり）で頼む。
 * まとめてやると数秒止まるので、少しずつ進めて間で画面に順番を返す。
 * faces＝[描く面, 描き先, 層, 環境]、steps＝場面を進める関数（途中で増える物・点いたり消えたりする明かりの組み合わせも先に作る）。
 * stopped() が true になったら（演出が始まった）そこでやめて false
 */
export async function compileBit(scene, camera, faces, steps, stopped, opts) {
  const gone = () => !!stopped?.();
  const frame = () => new Promise(ok => { let d = false; const go = () => { if (!d) { d = true; ok(); } }; requestAnimationFrame(go); setTimeout(go, 120); });
  let last = performance.now();
  const breathe = async (force) => { if (!force && performance.now() - last < 40) return; await tick(); if (opts?.calm) await globalThis.__fxCalm?.(500, 300); last = performance.now(); };   // 裏の準備は、押した直後を避ける
  const empty = new THREE.Scene();
  // 切り抜き面を使う素材は、面の数が違うと別のシェーダーになる。three はその数を「直前に描いた時の値」で決めるので、空の場を1回描いて合わせる
  const count = (R, n) => { R.clippingPlanes = Array.from({ length: n }, () => new THREE.Plane()); R.render(empty, camera); R.clippingPlanes = []; };
  const clips = (R, o) => (R.localClippingEnabled ? [o.material].flat()[0].clippingPlanes?.length || 0 : 0);
  // 点の明かりが消えている時は別の部品になるので、全部消した組み合わせも最後に作る（明かりは後で元に戻す）
  const lamps = []; scene.traverse(o => { if (o.isPointLight || o.isSpotLight) lamps.push(o); });
  let lit = null;
  const dark = () => { lit = lamps.map(l => l.visible); for (const l of lamps) l.visible = false; };
  const relight = () => { if (lit) lamps.forEach((l, i) => { l.visible = lit[i]; }); lit = null; };
  for (const step of lamps.length ? [...steps, dark] : steps) {
    if (gone()) return false;
    await breathe(true);   // 場面を進める1回（最初の1回は札の部品の組み立てで 0.26〜0.33秒）が、前の仕事と続けて走らないよう、前後に必ず道を譲る（演出係 12-24・14番）
    step();
    await breathe(true);
    if (gone()) return false;
    for (const [R, target, layer, around, tm] of faces) {
      const list = []; scene.traverse(o => { if (o.material && o.layers.mask & (1 << layer)) list.push(o); });
      list.sort((x, y) => clips(R, x) - clips(R, y));
      let now = 0, nth = 0;
      for (const o of list) {
        if (gone()) return false;
        const n = clips(R, o), only = { traverse: f => f(o), traverseVisible: () => {} }; // three の compile はこの2つしか呼ばない
        const mask = camera.layers.mask, kept = scene.environment;
        if (n !== now) count(R, now = n);
        const tm0 = R.toneMapping; if (tm !== undefined) R.toneMapping = tm;   // 真上撮り（層3）は色の調整なしで描くので、その条件でも用意する
        camera.layers.set(layer); scene.environment = around; R.setRenderTarget(target);
        R.compile(only, camera, scene);
        R.setRenderTarget(null); camera.layers.mask = mask; scene.environment = kept; R.toneMapping = tm0;
        await breathe(); if (++nth % (opts?.calm ? 4 : 8) === 0) { await frame(); if (opts?.calm) await frame(); }   // 押された（opts.calm が false）時は8枚に1コマだけ待って急ぐ（12-31：WebKit で1枚 35→約8秒。待ちを全部やめると 117番の場面が戻った）   // 4枚に1回だけ2コマ空ける（12-30：1枚ごとだと iPhone で準備が60秒を越え、演出が全部出なかった）。元：1枚ごとに2コマ空ける：GPUのリンクが続くと、メインが空いていても1コマが0.3秒遅れる（8番）
      }
      if (now) count(R, 0);
    }
  }
  // 全部できるまで待つ（待つ間、画面は止まらない）
  const all = () => [...new Set(faces.map(f => f[0]))].every(R => (R.info.programs || []).every(p => !p || p.isReady()));
  for (let i = 0; i < 400 && !all(); i++) await tick();
  relight();
  for (const R of new Set(faces.map(f => f[0]))) { await keepPrograms(R, breathe); if (gone()) return false; }
  return true;
}

/** 用意した描く部品（シェーダー）は捨てずに持ち続ける。捨てると発動の時に作り直して止まる（大きな部品はブラウザが覚えてくれない）。
 * three は使う素材が無くなると捨てるので、使っている数を1つ多くしておく。中身もここで一度読んでおく（発動の時に読みに行かない） */
async function keepPrograms(R, breathe) {
  for (const p of [...(R.info.programs || [])]) {
    if (!p || p.kept || !p.isReady()) continue;
    p.kept = true; p.usedTimes++;
    p.getUniforms(); p.getAttributes();
    await breathe();
  }
}

export function battlePart(cfg) {
  let sounds = null;
  const made = new Map(); // 作った音は使い回す（同じ場面なら同じ音）
  const soundFor = fx => {
    if (!cfg.sound || !sounds || muted()) return null;
    const key = JSON.stringify(cfg.sound === 'harpie' ? fx.breaks : timed ? fx.times : fx.cues || null);
    if (!made.has(key)) try { made.set(key, SOUNDS[cfg.sound].make(sounds, fx)); } catch (e) { console.warn('[演出] 音を作れません', e); made.set(key, null); }
    return made.get(key);
  };
  const revive = cfg.kind === 'reborn' || cfg.kind === 'living' || cfg.kind === 'premature'; // 早すぎた埋葬も死者蘇生と同じ「卓」で動く
  const deckKind = cfg.kind === 'terra' || cfg.kind === 'burial'; // テラ・フォーミング／おろかな埋葬：デッキから選ぶ見本
  const storm = cfg.kind === 'cyclone'; // サイクロン（完成版 lab-cyclone45.js）
  const picking = revive || deckKind || storm || cfg.kind === 'dimension' || cfg.kind === 'dealing'; // 見本が指を待つ演出（対戦では選び終わっているので自動で進める）
  const timed = revive || storm || cfg.kind === 'terra'; // 音が時刻表（times）で決まる演出
  let arms = null; // おろかな埋葬の地面から出る手（見本と同じ模型。読めない時は無しで続ける）
  /* 追加の部品（postprocessing など）は中で 'three' などの名前で読むので、見本（lab-45.html）と同じ対応表を足してから読む */
  const addNames = () => {
    if (document.querySelector('script[data-fx3d-names]')) return;
    const m = document.createElement('script'); m.type = 'importmap'; m.dataset.fx3dNames = '';
    m.textContent = JSON.stringify({"imports":{"three":new URL('./three.module.min.js', import.meta.url).href,"quarks.core":new URL('./vend-quarks-core.js', import.meta.url).href,"troika-three-utils":new URL('./vend-troika-utils.js', import.meta.url).href,"troika-worker-utils":new URL('./vend-troika-worker.js', import.meta.url).href,"bidi-js":new URL('./vend-bidi.js', import.meta.url).href,"webgl-sdf-generator":new URL('./vend-sdf.js', import.meta.url).href}});
    document.head.appendChild(m);
  };
  let ext = null, extWait = null; // 見本の追加の部品（光の筋・ゆがみ・火花と煙・3Dの文字）。遅い時は待たずに、そろった後の発動から使う
  let physics = null; // サイクロン：砕けた札が跳ねる動きの部品（読めない時や遅い時は、はね返りの無い放物線）
  async function load() {
    await cfg.mod.load?.();
    if (cfg.kind === 'burial') await Promise.race([import('./lab-arm-hand.js?v=20270216000000').then(async kit => { await kit.loadHands(); arms = side => kit.makeHand('dig', side); }).catch(e => console.warn('[演出] 手の模型を使えません', e)), new Promise(ok => setTimeout(ok, 1500))]);
    if (storm) {
      addNames();
      const ph = await import('./lab-physics.js?v=20261209413000');
      physics ||= { bake: ph.bake, lib: null };
      extWait ||= Promise.all([
        ph.load().then(lib => { physics.lib = lib; }),
        import('./lab-reborn-fx.js?v=20261209400000').then(async mod => { ext = { mod, ...await cfg.mod.loadExt() }; }),
      ]).catch(e => console.warn('[演出] 追加の部品を使えません', e));
      await Promise.race([extWait, new Promise(ok => setTimeout(ok, 1500))]);
    }
    if (revive) {
      addNames();
      extWait ||= import('./lab-reborn-fx.js?v=20261209400000').then(async mod => { ext = { mod, ...await mod.load() }; }).catch(e => console.warn('[演出] 追加の部品を使えません', e));
      await Promise.race([extWait, new Promise(ok => setTimeout(ok, 1500))]);
    }
    const s = SOUNDS[cfg.sound];
    if (s) try {
      sounds = await s.files();
      // 音は画面を一度でも押した後でないと出せない端末がある
      if (typeof requestIdleCallback === 'function') requestIdleCallback(() => { try { globalThis.__fxAudioCtx ||= new (window.AudioContext || window.webkitAudioContext)(); } catch { /* 音の無い端末 */ } }, { timeout: 4000 }); // 押す前に音の入れ物を作っておく（押した瞬間の止まりをなくす）
      if (s.unlock) document.addEventListener('pointerdown', () => sounds[0][s.unlock](), { capture: true, once: true });
    } catch (e) { console.warn('[演出] 音を読めません（絵だけ出します）', e); sounds = null; }
  }

  function build(ctx) {
    const host = ctx.host || null, snap = host ? host.fx3dSnapshot() : null;
    if (snap && cfg.mine && !snap.me) throw new Error('相手が使った時の見え方はまだ無い');
    /* 卓が傾いている途中で測ると置き場・マスがずれる（下へ約25px）。傾きの動きを終わらせてから測る（先輩 12-14） */
    for (const a of host?.fx3dRoot?.()?.querySelector('#board')?.getAnimations?.() || []) { try { a.finish(); } catch { /* 終わりの無い動きはそのまま */ } }
    const view = host ? host.fx3dView() : dummyView(), G = geometry(view), { low, high, env } = surfaces(!host);
    const W = innerWidth, H = innerHeight;

    /* 席：下半分が自分の側 */
    const rowY = p => { const r = view.zones[`${p}:st:2`] || view.zones[`${p}:mz:2`]; return r ? r.top : 0; };
    const mineSeat = rowY(0) >= rowY(1) ? 0 : 1, caster = !snap || snap.me ? mineSeat : 1 - mineSeat;

    const partHost = {
      fx3dBoard: () => ({ board: G.board, hand0: view.hand0, hand1: view.hand1 }),
      fx3dCard: code => (host ? host.fx3dCard(code) : momo.faceCanvas('カード', '#1d9e74', 200)),
      fx3dBack: () => (host ? host.fx3dBack() : momo.backCanvas()),
      fx3dPicked: () => cfg.code,
    };
    momo.begin({ host: partHost });
    const at = r => momo.at3d(r), flatAt = r => at(G.flat(r));

    /* 壊す・打ち消す札（画面の上の場所・絵・行き先） */
    const self = snap?.self || null, selfView = self ? view.cards[self.uid] : null;
    const listed = snap ? (snap.dest.length ? snap.dest : snap.target ? [snap.target] : []) : [{ uid: 1, code: cfg.code, faceUp: true }];
    const targets = listed.map(c => {
      const v = view.cards[c.uid] || (c.rect && { rect: c.rect, zone: null, back: !c.faceUp });
      const zone = v?.zone || (!snap ? `${1 - caster}:mz:2` : null);
      if (!v && snap) return null;
      const seat = zone ? Number(zone.split(':')[0]) : 1 - caster;
      return { uid: c.uid, code: c.code, seat, zone, back: !!v?.back, rect: G.flat(v?.rect || view.zones[`${seat}:mz:2`]) };
    }).filter(Boolean);
    if (snap && !targets.length && cfg.kind === 'aimed') throw new Error('壊す札が見つからない');
    if (picking) targets.length = 0; // 蘇生・ディメンションは、この土台では壊さない（部品が自分で描く）

    /* 発動した札：盤面にあればその場所、手札からの発動は空いている魔法・罠の場所 */
    const used = Object.values(view.cards).map(c => c.zone);
    const emptySt = [2, 1, 3, 0, 4].map(i => `${caster}:st:${i}`).find(z => view.zones[z] && !used.includes(z)) || `${caster}:st:2`;
    const slotRect = G.flat(selfView?.zone ? view.zones[selfView.zone] : view.zones[snap?.selfAt] || view.zones[emptySt]);
    const s = at(slotRect), side = Math.min(s.w, s.h), hand = at((caster === mineSeat ? view.hand0 : view.hand1) || slotRect), g = at(G.flat(view.piles[`${caster}:gy`]));
    const w = cfg.kind === 'aimed' || picking ? side : s.w;
    const cast = { face: partHost.fx3dCard(cfg.code), placed: true, from: { x: hand.x, y: hand.y, w }, to: { x: s.x, y: s.y, w: w * .86 }, gy: { x: g.x, y: g.y, w: w * .7 } };

    let aimed = null, guarded;
    const aim = () => aimed ||= targets.map(t => ({
      owner: t.seat, to: t.seat, destroy: true,
      attacker: !!snap?.att && t.uid === snap.att.uid,
      at: across(at(t.rect)), face: t.back && cfg.code !== '4861' && cfg.code !== '5400' ? partHost.fx3dBack() : partHost.fx3dCard(t.code),
      gy: across(at(G.flat(view.piles[`${t.seat}:gy`]))), ban: cfg.code === '5400' ? across(flatAt(view.piles[`${t.seat}:banished`])) : null,
    }));
    /* ミラーフォースが守る自分のモンスター */
    const guard = () => {
      if (guarded !== undefined) return guarded;
      const mons = Object.entries(view.cards).filter(([, c]) => c.zone && c.zone.startsWith(`${caster}:mz`)), one = mons[Math.floor(mons.length / 2)];
      const code = one && snap?.mons.find(m => m.uid === Number(one[0]))?.code;
      return guarded = one ? { at: across(flatAt(one[1].rect)), face: one[1].back || !code ? partHost.fx3dBack() : partHost.fx3dCard(code) } : { at: across(flatAt(view.zones[`${caster}:mz:2`])) };
    };

    /* ハーピィの羽根帚は「卓の状態」から壊す札を読むので、壊れる札だけを写した小さな卓を作って渡す */
    if (cfg.kind === 'harpie' && snap) {
      const cards = { 0: { code: cfg.code, zone: 'szone', controller: caster, owner: caster } };
      const fakes = targets.map(t => {
        cards[t.uid] = { code: t.code, zone: 'gy', owner: t.seat, controller: t.seat };
        const zone = { dataset: { zone: `${1 - caster}:st:0` } };
        return { dataset: { uid: String(t.uid) }, closest: () => zone, classList: { contains: c => c === 'back' && t.back }, querySelector: () => null, getBoundingClientRect: () => t.rect };
      });
      const root = { querySelectorAll: () => fakes, querySelector: q => { const m = /data-pile="(\d:gy)"/.exec(q), r = m && G.flat(view.piles[m[1]]); return r ? { getBoundingClientRect: () => r } : null; } };
      Object.assign(partHost, { __duel: { state: { cards } }, document: { getElementById: () => ({ shadowRoot: root }) } });
    }

    /* 相手（CPU・対戦相手）が使った時（12-13 MOMO）：テラ・フォーミング・おろかな埋葬と spin の演出は、部品の立体を盤の中心で半回転して、相手側からの見え方にする。
     * 部品には、発動した札の場所を盤の中心で点対称にして渡す（半回転した後で、本当の場所に重なる） */
    const foe = caster !== mineSeat, spun = foe && (!!cfg.spin || cfg.kind === 'terra' || cfg.kind === 'burial');
    
    const mid = at(G.board), across = q => (q && spun ? { ...q, x: 2 * mid.x - q.x, y: 2 * mid.y - q.y } : q); // 点対称は、部品を半回転する時だけ（いつも掛けると、壊す札と墓地・除外の行き先が盤の反対側になる）
    const partCast = spun ? { ...cast, from: across(cast.from), to: across(cast.to), gy: across(cast.gy) } : cast;

    let built = false;
    const R = revive ? revival({ snap, host, view, G, caster, mineSeat, selfZone: selfView?.zone || (snap?.land?.self && view.zones[snap.land.self] ? snap.land.self : emptySt), self, partHost, cast, isBuilt: () => built })
      : cfg.kind === 'dimension' ? sealing({ snap, host, view, G, caster, mineSeat, partHost, isBuilt: () => built })
      : deckKind ? decking({ snap, host, view, G, caster, mineSeat, partHost, isBuilt: () => built })
      : cfg.kind === 'dealing' ? dealing({ snap, host, partHost, mineSeat, caster })
      : storm ? storming({ snap, host, view, G, mineSeat, caster, partHost, isBuilt: () => built }) : null;
    const manual = !!R?.manual; // 見本：指で選ぶまで待つ（対戦は自動）

    let camera, fxPost = null;
    if ((revive || storm) && ext?.pp) { // 追加の仕上げ（衝撃波・光の筋）は、専用のカメラで1回だけ作る
      core.camera ||= new THREE.PerspectiveCamera(35, 1, .1, 400);
      camera = core.camera; camera.position.set(0, 0, 0); camera.quaternion.identity(); camera.zoom = 1; camera.clearViewOffset();
      try { core.fxPost ||= ext.mod.pipeline(ext.pp, high.r, camera, high.post); fxPost = core.fxPost; } catch (e) { console.warn('[演出] 追加の仕上げを使えません', e); }
    } else camera = new THREE.PerspectiveCamera(35, 1, .1, 400);
    camera.fov = 2 * Math.atan(H / 2 / P) * 180 / Math.PI; camera.aspect = W / H;
    const scene = new THREE.Scene();
    let fx; // 組み立てに失敗した時は、足した部品を片づけてから今の演出へ
    try { fx = cfg.mod.build({ renderer: high.r, scene, camera, host: partHost, tex, stand: true, wide: true, chain: true, redraw: () => {}, cast: partCast, foe: spun, board: G.board, reborn: revive ? R : undefined, terra: cfg.kind === 'terra' ? R : undefined, dealing: cfg.kind === 'dealing' ? R : undefined, burial: cfg.kind === 'burial' ? R : undefined, dimension: cfg.kind === 'dimension' ? R : undefined, cyclone: storm ? R : undefined, physics: storm ? physics : undefined, ext: fxPost && ext ? Object.assign(ext, { look: fxPost.look }) : ext,
      get guard() { return guard(); }, get targets() { return cfg.kind === 'aimed' ? aim() : null; } }); } catch (e) { R?.box.remove(); R?.done?.(); throw e; }
    built = true;
    const highPost = () => fxPost || high.post;

    for (const o of fx.low || []) { const dot = o.layers.isEnabled(3); o.layers.set(o.userData.dotOnly ? 3 : 1); if (dot) o.layers.enable(3); }   // 点々版（案2）：環境の層は、普通の絵には描かず、点の地図（層3）にだけ
    const world = new THREE.Group();
    let holder = world;
    if (spun) { holder = new THREE.Group(); holder.position.set(2 * mid.x, 2 * mid.y, 0); holder.rotation.z = Math.PI; world.add(holder); }
    for (const o of [...scene.children]) if (!o.isLight) holder.add(o);
    scene.add(world);

    /* 盤の外の舞台（羽根帚だけ） */
    const puffs = [];
    if (cfg.kind === 'harpie') {
      const sky = new THREE.Group(), gem = new THREE.IcosahedronGeometry(.45, 2);
      for (let i = 0; i < 54; i++) {
        const [a, b, c, d] = SEEDS[(i * 3 + 7) % 400], glow = i % 3 === 0;
        const m = glow ? new THREE.Mesh(gem, new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })) : puff3d(i);
        m.traverse(o => o.layers.set(1)); m.renderOrder = -1; sky.add(m); puffs.push({ m, a: a * 6.283, rad: 3.4 + b * 3.2, z: .3 + c * 2.6, glow, size: glow ? .08 + d * .14 : 1.4 + d * 2.4 });
      }
      world.add(sky);
    }
    const weather = (t, on) => {
      const dim = clamp(Math.max(0, t) / 500) * clamp((fx.end - t) / 900), k = clamp((t - 3900) / 1500);
      for (const p of puffs) {
        const a = p.a + t / 1000 * (.06 + k * .35) * (p.glow ? 1.6 : 1), sz = p.size * (p.glow ? .6 : .8);
        p.m.position.set(Math.cos(a) * p.rad, Math.sin(a) * p.rad * 1.35, p.z + Math.sin(t / 900 + p.a * 3) * .15);
        p.m.scale.set(sz, sz * (p.glow ? 1.4 : .62), sz * .8); p.m.rotation.z = p.glow ? a * 3 : 0;
        p.m.material.color.setRGB(...(p.glow ? (k < .5 ? [.7, 1.5, 1.5] : [1.6, .6, .9]) : [.55 - k * .3, .75 - k * .7, .8 - k * .65]));
        p.m.material.opacity = on ? dim * (p.glow ? .8 : .36) : 0;
      }
    };

    const size = () => {
      const ratio = Math.min(1.25, devicePixelRatio || 1);
      for (const x of [low, high]) { x.r.setPixelRatio(ratio); x.r.setSize(W, H, false); const b = x.r.getDrawingBufferSize(new THREE.Vector2()); (x === high ? highPost() : x.post).size(b.x, b.y); }
      const deep = cfg.depth || cfg.kind === 'living' || cfg.kind === 'premature' || cfg.kind === 'dealing' || cfg.kind === 'dimension' || deckKind, t = high.post.target; // 墓・札・煙の前後が正しく隠れるように奥行きの記録を持つ（見本と同じ）
      if (t.depthBuffer !== deep) { t.depthBuffer = deep; t.dispose(); }
    };
    size();
    camera.updateProjectionMatrix();
    fx.layout(W, H, high.r.getDrawingBufferSize(new THREE.Vector2()));
    const camHome = camera.position.clone();

    /* 置き場の枠（盤面の枠の代わりの立体の枠。下の面） */
    const frames = new THREE.Group(); world.add(frames);
    const frameMat = new THREE.MeshBasicMaterial({ color: 0x5c8c78, transparent: true, opacity: .9, depthWrite: false, depthTest: false });
    for (const [key, r] of [...Object.entries(view.zones), ...Object.entries(view.piles)]) {
      if (key.includes(':fz:')) continue;
      const a = flatAt(r), T = .03; if (!a) continue;
      for (const [fw, fh, x, y] of [[a.w, T, 0, a.h / 2], [a.w, T, 0, -a.h / 2], [T, a.h, a.w / 2, 0], [T, a.h, -a.w / 2, 0]]) {
        const m = new THREE.Mesh(new THREE.BoxGeometry(fw, fh, .05), frameMat); m.position.set(a.x + x, a.y + y, .03); m.renderOrder = -2; m.layers.set(1); frames.add(m);
      }
    }

    /* ---- 卓の見せ方デモ（演出 12-20）：案1＝演出の間だけ電子盤の点が溶けて今までの卓へ／案2＝電子盤のまま、環境の層（空・渦・光の粒・煙）を真上から撮って点の光にする／0＝今の対戦 ---- */
    const FMP = new URLSearchParams(location.search).get('fxplan') === '0' ? '0' : '3', fmIo = x => x * x * (3 - 2 * x);
    let fmDummy = null, fmRt = null, fmBuf = null, fmCam = null, fmLut = null, fmK0 = 0, fmUp = true, castT0 = null;
    const fmPageK = k => { if (Math.abs(k - fmK0) > .004) { fmUp = k > fmK0; fmK0 = k; } return fmUp ? 1 - (1 - k) * (1 - k) : k * k; };   // 入り（暗くする）は 1-(1-k)^2、出（明るくする）は k^2
    const fmPage = k => { const c = [244, 245, 247].map((v, i) => Math.round(v + ([8, 12, 22][i] - v) * Math.max(0, Math.min(1, k)))).join(','); const bg = k > .004 ? 'rgb(' + c + ')' : ''; document.documentElement.style.background = document.body.style.background = bg; const dr = host?.fx3dRoot?.()?.querySelector?.('.droot'); if (dr) dr.style.setProperty('background', bg, bg ? 'important' : ''); };   // 電子盤の外の画面も、演出の間は暗くする（演出の上の黒い球などが、白い地に浮かないように）
    const fmReset = () => { fmPage(0); const pm = globalThis.__fxmatApi; if (!pm) return; try { pm.setDis(0); pm.setFx(null, 0); } catch { /* 無くてもよい */ } globalThis.__fxAmt = 0; globalThis.__fxLift = 0; };
    const fmLower = () => { const r = host?.fx3dRoot?.(); if (!r || r.getElementById?.('fxmat-lower')) return; const s = r.ownerDocument.createElement('style'); s.id = 'fxmat-lower'; s.textContent = '.droot canvas.hand3d, #tray, #handHold, #dock, #ovBar { transition: transform .5s ease, opacity .4s ease; } .droot.fx-stage canvas.hand3d, .droot.fx-stage #tray, .droot.fx-stage #handHold, .droot.fx-stage #dock, .droot.fx-stage #ovBar { transform: translateY(46vh) !important; opacity: 0 !important; pointer-events: none !important; }'; r.appendChild(s); };   // 演出の間は、手札とボタンを下へ下げる（演出にかぶらないように）
    const blendMat = (t, on) => {
      const pm = globalThis.__fxmatApi; if (!pm || FMP === '0') return; fmLower();
      { const dg = globalThis.__fxDig, i0 = pm.info(), br0 = host.fx3dRoot?.()?.getElementById?.('board'); if (dg) { if (i0 && i0.cols && br0) dg.value.x = Math.max(5, br0.offsetWidth / i0.cols * 1.5 * low.r.getPixelRatio()); dg.value.y = 1; dg.value.z = t / 1000; dg.value.w = camera.position.length() || 900; } }   // 電子の質感の点の大きさ（卓の点の1.5倍）
      const p = FMP === '1' && t > -LEAD ? fmIo(clamp((t + 1100) / 1300)) * (1 - fmIo(clamp((t - fx.end + 1100) / 1000))) : 0;
      low.r.domElement.style.zIndex = '1';   // 下の面（今までの卓の枠）は、電子盤の面（0）より手前に
      pm.setDis(p); frames.visible = FMP === '1' && p > .02; frameMat.opacity = .9 * Math.min(1, p * 1.4);
      /* 発動の中で選んでいた時（lab-castwait.js の舞台）：その最後の姿と地の色から、0.8秒かけて自分の姿へ混ぜて引き継ぐ（一度消えて、また出る、にしない） */
      globalThis.__fxBodyTs = performance.now();
      const cb = globalThis.__fxCastBuf; let cw = 0;
      if (cb) { castT0 ??= performance.now(); cw = 1 - fmIo(clamp((performance.now() - castT0) / 800)); if (cw < .003) { globalThis.__fxCastBuf = null; cw = 0; castT0 = null; } }
      const amt0 = on ? Math.min(1, globalThis.__fxAmt || 0) * .85 : 0, inf = pm.info();
      const amt = Math.max(amt0, cw * (globalThis.__fxCastAmt || 0));
      fmPage(Math.max(on ? fmPageK(Math.min(1, globalThis.__fxAmt || 0)) * .9 : 0, (cw > 0 ? 1 : 0) * (globalThis.__fxCastPage || 0) * .9));   // 画面の地の色：入りは早く暗く・出は遅くまで暗く（灰色のベールの時間を縮める）   // 中間版：卓の点には立体の真上の姿を8割半だけ。画面は少し暗く
      if (!inf || !inf.cols || amt < .003) { pm.setFx(null, 0); return; }
      if (cw > 0 && cb && cb.length === inf.cols * inf.rows * 4 && amt0 < .003) { pm.setFx(cb, amt); return; }   // 自分の姿がまだ無い間は、発動の舞台の姿のまま
      if (!fmRt || fmRt.width !== inf.cols || fmRt.height !== inf.rows) { fmRt?.dispose(); fmRt = new THREE.WebGLRenderTarget(inf.cols, inf.rows, { minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, depthBuffer: false }); fmBuf = new Uint8Array(inf.cols * inf.rows * 4); fmCam ||= new THREE.OrthographicCamera(-1, 1, 1, -1, -50, 50); fmCam.layers.set(3); }
      const bw = at(G.board), brd = host.fx3dRoot?.()?.getElementById?.('board'), s = (brd?.offsetWidth || G.board.width) / bw.w, hw = inf.W / 2 / s, hh = inf.H / 2 / s;
      fmCam.left = -hw; fmCam.right = hw; fmCam.top = hh; fmCam.bottom = -hh; fmCam.position.set(bw.x, bw.y + inf.oy / s, 10); fmCam.updateProjectionMatrix(); fmCam.updateMatrixWorld();
      const R = high.r, rot = world.rotation.x, env0 = scene.environment, ac = R.autoClear, tm = R.toneMapping;
      world.rotation.x = 0; world.updateMatrixWorld(true); scene.environment = null; R.toneMapping = THREE.NoToneMapping;
      const dg2 = globalThis.__fxDig; if (dg2) dg2.value.y = 0;
      R.setRenderTarget(fmRt); R.setClearColor(0x000000, 1); R.autoClear = true; R.clear(); R.render(scene, fmCam);
      if (dg2) dg2.value.y = 1;
      R.readRenderTargetPixels(fmRt, 0, 0, inf.cols, inf.rows, fmBuf);
      const lift = globalThis.__fxLift; if (lift) { if (!fmLut || fmLut.k !== lift) { fmLut = new Uint8Array(256); fmLut.k = lift; for (let i = 0; i < 256; i++) fmLut[i] = Math.round(255 * Math.pow(i / 255, lift)); } for (let i = 0; i < fmBuf.length; i += 4) { fmBuf[i] = fmLut[fmBuf[i]]; fmBuf[i + 1] = fmLut[fmBuf[i + 1]]; fmBuf[i + 2] = fmLut[fmBuf[i + 2]]; } }   // 暗い背景（奈落の渦など）は、点にすると消えてしまうので、暗い所を持ち上げる
      R.setRenderTarget(null); R.setClearColor(0x000000, 0); R.autoClear = ac; R.toneMapping = tm; scene.environment = env0; world.rotation.x = rot; world.updateMatrixWorld(true);
      if (cw > 0 && cb && cb.length === fmBuf.length) { const own = amt0 / Math.max(.001, amt), a = cw * (globalThis.__fxCastAmt || 0) / Math.max(.001, amt); for (let i = 0; i < fmBuf.length; i += 4) { fmBuf[i] = Math.min(255, fmBuf[i] * own + cb[i] * a); fmBuf[i + 1] = Math.min(255, fmBuf[i + 1] * own + cb[i + 1] * a); fmBuf[i + 2] = Math.min(255, fmBuf[i + 2] * own + cb[i + 2] * a); } }
      pm.setFx(fmBuf, amt);
    };
    const prepared = soundFor(fx); // 描く準備（host なし）の時に作っておくと、発動の時に遅れない

    const set = !!cfg.set || (storm && !!selfView?.back); // サイクロンは伏せてからも使う：伏せ札ならその場でめくれる
    const act = activation(world, { from: cast.from, to: cast.to, face: tex(cast.face), back: tex(partHost.fx3dBack()), set, flat: set });

    /* カメラ：傾いた盤面と同じ角度・大きさ・上下の位置 */
    world.rotation.x = -G.deg;
    camera.zoom = G.k;
    camera.setViewOffset(W, H, -(view.cx - W / 2) * (1 - G.k), -((view.cy - H / 2) * (1 - G.k) + G.up), W, H);
    camera.updateProjectionMatrix();
    camera.updateProjectionMatrix();

    const render = on => {
      const keepVis = on ? null : world.children.map(o => o.visible);
      if (!on) for (const o of world.children) if (o !== frames && o !== act.group) o.visible = false;
      scene.environment = null; camera.layers.set(1); low.post.render(scene, camera);
      scene.environment = env; camera.layers.set(0); highPost().render(scene, camera);
      // 黒い球の芯（ブラック・ホール）は、光のにじみを足した後に描く
      if (cfg.core) { const R = high.r, was = R.autoClear; R.autoClear = false; R.setRenderTarget(null); R.clearDepth(); camera.layers.set(2); R.render(scene, camera); camera.layers.set(0); R.autoClear = was; }
      if (keepVis) world.children.forEach((o, i) => { o.visible = keepVis[i]; });
    };

    let white = null, sound = null, clock = 0, sounded = false, mounted = false, shown = false, drawn = 0, failed = false, quiet = false, skipped = false; // quiet＝飛ばしている途中（描かない）。skipped＝飛ばした（音を出さない）
    /* 蘇生：見本は「選ぶ所」で指を待つ。対戦は卓でもう選んでいるので、同じ指の動きを順に自動で行う（待ちの間は見本と同じ場面で止まる） */
    const steps = R?.steps || [], PUT = steps.length ? steps[steps.length - 1][0] : 0; // [指を待ち始めてからの時間, 操作]。最後の操作で先へ進む
    let putTime = null, step = 0;
    /* 暗黒界の取引（対戦）：引く所（'draw'）は選ぶ手前で終わる。捨てる所（'discard'）は選ぶ場面（hold）から始める */
    const half = R?.phase, off = half === 'discard' ? LEAD + fx.hold : 0;
    const partTime = at_ => { const t = at_ - LEAD; return !picking || t < fx.hold ? t : putTime === null ? fx.hold : fx.hold + (t - putTime); };
    const auto = at_ => {
      const wait = at_ - LEAD - fx.hold; if (!picking || !host || putTime !== null || half === 'draw') return;
      if (manual) { // 指で選ぶまで、この場面で待つ
        if (wait < 0) return;
        if (fx.chosen()) { putTime = at_ - LEAD; api.end = LEAD + putTime + fx.end - fx.hold; R.ask(false); } else R.ask(true);
        return;
      }
      while (step < steps.length && wait >= steps[step][0]) steps[step++][1]();
      if (step === steps.length) { putTime = at_ - LEAD; api.end = LEAD + putTime + fx.end - fx.hold - off; }
    };
    /* 発動の間（3Dの札はまだ出ない）：壊れる札の写しを盤に置いておき、3Dの札が出る時に下げる */
    let held = null;
    const stay = t => {
      if (t < 0 && !held) held = targets.map((x, i) => { const c = listed.find(l => l.uid === x.uid); return host.fx3dPlace(x.zone, aim()[i].face, !!c?.defPos, x.uid); });
      else if (t >= 0 && held) { for (const el of held) if (el) host.fx3dUnplace(el); held = []; }
    };
    const frame = at_ => {
      const t = partTime(at_), on = t >= 0 && t <= fx.end;
      fx.draw(clamp(t, 0, fx.end)); weather(t, on);
      auto(at_);
      if (host) {
        const [sx, sy] = on ? shakeOf(camera, camHome, H) : [0, 0];
        let light = 1;
        if (cfg.kind === 'aimed' || picking) { light = on ? fx.light(t) : 1; white.style.opacity = on && fx.white ? fx.white(t) : 0; }
        else if (on) { const dark = clamp((t - 3900) / 900) * (1 - clamp((t - 7750) / 600)), shine = Math.max(0, 1 - Math.abs(t - 8300) / 700); light = 1 - .52 * dark + .28 * shine; }
        host.fx3dLook(light, sx, sy);
        if (self) host.fx3dHide(self.uid, true); // 発動した札は、演出の札に入れ替わる
        if (t >= 0) for (const x of targets) host.fx3dHide(x.uid, false);
        if (cfg.stay) stay(at_ - LEAD);
      }
      act.draw(at_);
      if (host && !quiet) blendMat(t, on);
      if (!quiet) render(on);
    };

    const api = {
      end: manual ? Infinity : half === 'draw' ? LEAD + fx.hold - 20 : LEAD + fx.end + (picking ? PUT : 0) - off,
      /** 指で選ぶのを待っている間（この間は2回押しで飛ばさない） */
      waiting: () => manual && putTime === null,
      layout() {},
      /** 描く前に、シェーダーを裏で用意する（compileBit）。主な場面の本番の描画も1つずつして、間で画面に順番を返す */
      async compile(stopped, opts) {
        const was = quiet, empty = new THREE.Scene(), at = [.25, .5, .8].map(k => LEAD + fx.end * k);
        if (picking) putTime = fx.hold;
        const faces = [[low.r, low.post.target, 1, null], [high.r, high.post.target, 0, env], ...(cfg.core ? [[high.r, null, 2, env]] : []), ...(FMP === '0' ? [] : [[high.r, (fmDummy ||= new THREE.WebGLRenderTarget(8, 8, { minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, depthBuffer: false }), fmDummy), 3, null, THREE.NoToneMapping]])];   // 卓の点にする真上撮り（層3）も
        // 始まりと終わりの場面も見る（明かりが消えている間は別の部品になる。抜けると発動の出だしで止まる）
        const steps = [1, LEAD + fx.end * .02, ...at, LEAD + fx.end * .97].map(a => () => { quiet = true; globalThis.__fxQuiet = true; try { frame(a); } finally { quiet = was; globalThis.__fxQuiet = false; } }); // 描かずにその場面へ進める（__fxQuiet＝裏の用意の最中。重い下準備を、ここでその場で済ませない）
        if (!(await compileBit(scene, camera, faces, steps, stopped, opts))) return;
        // 光のにじみなどの仕上げの分と、主な場面の描画。ここで描くので、この後の draw() は描かない
        for (const draw of [() => low.post.render(empty, camera), () => highPost().render(empty, camera), ...at.map(a => () => frame(a))]) {
          if (stopped?.()) return;
          draw(); await tick();
        }
        for (const R of [low.r, high.r]) await keepPrograms(R, tick);
        mounted = true;
      },
      draw(at_) {
        if (failed) return;
        drawn = at_;
        try {
          if (!host) { if (!mounted) { mounted = true; if (picking) putTime = fx.hold; for (const t of [fx.end * .25, fx.end * .5, fx.end * .8]) frame(LEAD + t); } return; } // 描く準備：主な場面を1回ずつ
          if (!mounted) {
            mounted = true;
            host.fx3dMount(low.r.domElement, high.r.domElement);
            white = document.createElement('div'); white.style.cssText = 'position:fixed;inset:0;background:#fff;pointer-events:none;opacity:0;z-index:49'; document.body.appendChild(white);
            sound = prepared; sound?.unlock?.();
            if (timed && sound) { fx.listen?.(k => { if (!skipped) sound.ui(k); }); sounded = true; sound.play(); }
          }
          clock = at_;
          if (sound && !skipped && !sounded && (cfg.kind !== 'harpie' || at_ >= LEAD)) { sounded = true; sound.play(cfg.kind === 'harpie' ? () => clock - LEAD : () => clock); }
          frame(at_ + off); shown = true;
          if (timed && !skipped) sound?.frame(at_ < LEAD ? at_ : LEAD + partTime(at_), fx.chosen());
        } catch (e) {
          white?.remove(); sound?.stop(); R?.box.remove();
          if (!host || !shown) { R?.box.remove(); throw e; } // 描く準備・最初のコマの失敗は投げる：差しこみ口が今の演出（sig.js）に戻す
          console.warn('[演出の差しこみ口] 途中で描けない→切り上げ', e && e.message || e); // 途中の失敗：すぐ終わりにして、対戦を続ける
          failed = true; this.end = 0; low.r.clear(); high.r.clear();
        }
      },
      /** ダブルタップで飛ばす：音を止め、指の手順（蘇生などの自動で押す所）を順に済ませてから、最後のコマを描けるようにする */
      skip() {
        if (failed || skipped) return;
        skipped = quiet = true;
        sound?.stop();
        for (let a = drawn + 100, n = 0; a < this.end && n < 600; a += 100, n++) this.draw(a);
        quiet = false;
      },
      dispose() {
        white?.remove(); R?.box.remove(); fmReset(); fmRt?.dispose();
        if (core.fxPost && !this.aborted) { core.fxPost.look.source = null; core.fxPost.look.wave = -1; core.fxPost.look.rays = 0; }
        if (host && (skipped || drawn < api.end - 200)) sound?.stop(); // 途中で閉じた時だけ音を止める（最後まで出た時は余韻を残す）
        release({ part: fx, scene });
        R?.done?.(); // 部品を片づけた後に、盤に置いた札も消す
        if (!this.aborted) for (const x of [low, high]) { x.r.setRenderTarget(null); x.r.clear(); } // 用意の途中でやめた分は、出ている演出の面を消さない
      },
    };
    return api;
  }

  /**
   * サイクロンの完成版が使う「卓」（ctx.cyclone）を、対戦の写しから作る。
   * 対戦：壊す札はゲームで決まっているので、その1枚だけを渡し、指の代わりに自動で押す。
   * 見本（host.fx3dChoose がある時）：場の魔法・罠を全部渡し、指で選ぶまで待つ（選べない札は沈める）
   */
  function storming({ snap, host, view, G, mineSeat, caster, partHost, isBuilt }) {
    /* 口：人が3Dの中で選ぶ時は snap.choose = { targets:[{uid,code,name,faceUp}], onDone(uid) }（従来の host.fx3dChoose でも手動）。対戦で選び終えている時は、選ぶ場面を飛ばす（skipPick。snap.skipPick===false か __cycSkipPick=false で従来の自動の指） */
    const CHS = snap?.choose || null, manual = typeof host?.fx3dChoose === 'function' || !!CHS, skip = !CHS && !!globalThis.__fxmatApi && (manual ? snap?.skipPick === true || globalThis.__cycSkipPick === true : snap?.skipPick !== false && globalThis.__cycSkipPick !== false);   // 飛ばせるのは中間版の部品（電子盤の卓がある時）だけ
    const list = !snap ? [{ uid: 1, code: cfg.code, name: '', faceUp: false }] : CHS ? CHS.targets : manual ? snap.traps : [snap.dest[0] || snap.target].filter(Boolean);
    if (!list.length) throw new Error('壊す札が無い');
    /* 傾ける前の場所は、画面の場所から戻して測る（組み立ての間）。組み立てた後は画面の場所 */
    const spot = now => ({ getBoundingClientRect: () => (isBuilt() ? now() : G.flat(now())) });
    const root = manual ? host.fx3dRoot?.() : null, copies = [];
    const targets = list.map(c => {
      const zone = view.cards[c.uid]?.zone || (!snap ? `${1 - caster}:st:2` : null);
      if (!zone || !view.zones[zone]) throw new Error('壊す札が盤に無い');
      const seat = Number(zone.split(':')[0]), face = partHost.fx3dCard(c.code);
      let el = root?.querySelector(`#board [data-uid="${c.uid}"]`) || null, last = view.cards[c.uid]?.rect || view.zones[zone];
      /* 対戦：壊れる札は演出の前に卓から隠されているので、当たるまでは同じ絵の写しを同じマスに置いておく */
      if (!el && host) { el = host.fx3dPlace(zone, c.faceUp ? face : partHost.fx3dBack(), false, c.uid); if (!el) throw new Error('壊す札を置けない'); copies.push(el); }
      const measure = () => (el?.isConnected ? (last = el.getBoundingClientRect()) : last);
      const style = { set visibility(v) {
        if (v !== 'hidden' || !host) return;
        const i = copies.indexOf(el);
        if (i >= 0) { copies.splice(i, 1); host.fx3dUnplace(el); }
        else if (manual) host.fx3dHide(c.uid, false);
      } };
      return { el: { ...spot(measure), style }, side: seat === mineSeat ? 0 : 1, owner: seat === mineSeat ? 0 : 1, col: Number(zone.split(':')[2]) || 0, faceUp: !!c.faceUp, name: c.name || 'カード', face };
    });
    const others = root ? [...root.querySelectorAll('#board [data-uid]')].filter(e => !list.some(c => String(c.uid) === e.dataset.uid)) : [];
    const box = document.createElement('div');
    box.className = 'fx3d-auto'; box.style.cssText = 'position:fixed;inset:0;z-index:48;pointer-events:none';
    if (!manual) { const css = document.createElement('style'); css.textContent = '.fx3d-auto *{pointer-events:none!important}'; box.appendChild(css); } // 自動で進むので、指は受けない
    if (host) document.body.appendChild(box);
    let asked = false;
    return {
      box, ui: box, targets, others, manual, skipPick: skip ? { i: Math.max(0, list.findIndex(c => c.uid === (snap?.dest?.[0] || snap?.target)?.uid)) } : undefined, onDone: CHS ? i => CHS.onDone?.(list[i].uid) : undefined,
      piles: [mineSeat, 1 - mineSeat].map(p => spot(() => view.piles[`${p}:gy`])), counts: [null, null], base: [0, 0],
      steps: manual && !skip || skip ? [] : [[450, () => box.querySelector('button[data-t="0"]')?.click()], [450, () => {}]],
      ask(on) { if (skip || on === asked) return; asked = on; host?.fx3dChoose?.(on); },
      done() {
        for (const el of copies.splice(0)) host.fx3dUnplace(el);
        for (const e of others) e.style.filter = '';
        if (asked) host?.fx3dChoose?.(asked = false);
      },
    };
  }
  /**
   * 死者蘇生・リビングデッドの呼び声の見本が使う「卓」（ctx.reborn）を、対戦の写しから作る。
   * 墓地の扇・出せるマス・選んだ札は対戦と同じ。指の操作（札→向き→マス）は tapCard・turn・tapZone で自動で行う
   */
  function revival({ snap, host, view, G, caster, mineSeat, selfZone, self, partHost, cast, isBuilt }) {
    /* 口：snap.choose = { card: 蘇る札の uid（発動時に cast で選び済み）, onDone({uid, zone, def}) } で、出すマスと向き（リビング・早すぎたは向き無し）だけ、人が本体の3Dの中でダイヤで選ぶ（選ぶまで待つ・霧と背景は動いたまま）。choose が無く選び終えている時は、選ぶ場面を飛ばして進む（snap.skipPick===false か __rebSkipPick=false で従来の自動の指） */
    const CH = snap?.choose || globalThis.__rebChoose?.(snap) || null;   // __rebChoose＝試験用の差しこみ口
    const land = snap ? snap.land : { zone: `${caster}:mz:2`, def: false };
    if (!land && !CH) throw new Error('降りるマスが無い');
    const own = cfg.kind !== 'reborn';
    const seats = own ? [caster] : [mineSeat, 1 - mineSeat]; // 死者蘇生は両方の墓地、リビングデッド・早すぎた埋葬は使った側の墓地だけ
    let monsters = seats.flatMap(seat => (snap ? snap.graves?.[seat] || [] : [{ uid: 1, code: cfg.code, kind: 'monster', name: '', atk: 0, def: 0 }])
      .filter(c => c.kind === 'monster').map(c => ({ code: c.code, uid: c.uid, owner: seat === mineSeat ? 0 : 1, def: { name: c.name, atk: c.atk, def: c.def } })));
    const want = CH?.card ?? (snap ? snap.want : 1);
    if (!monsters.some(m => m.uid === want)) throw new Error('蘇る札が墓地に見つからない');
    if (monsters.length > 12) { const keep = new Set([want, ...monsters.filter(m => m.uid !== want).slice(-11).map(m => m.uid)]); monsters = monsters.filter(m => keep.has(m.uid)); } // 扇が細かくなりすぎないように
    for (const m of monsters) m.face = partHost.fx3dCard(m.code);
    const chosenIdx = monsters.findIndex(m => m.uid === want);

    const taken = new Set(Object.values(view.cards).map(c => c.zone));
    const keys = [0, 1, 2, 3, 4].map(i => `${caster}:mz:${i}`).filter(k => view.zones[k] && !taken.has(k)).sort((a, b) => view.zones[a].left - view.zones[b].left);
    const landIdx = CH ? -1 : keys.indexOf(land.zone);
    if (!CH && landIdx < 0) throw new Error('降りるマスが空いていない');
    const SKIPR = !CH && !!globalThis.__fxmatApi && snap?.skipPick !== false && globalThis.__rebSkipPick !== false;

    /* 見本は、組み立ての時は傾ける前の場所・その後は画面の場所を測る */
    const spot = q => ({ getBoundingClientRect: () => (isBuilt() ? q() : G.flat(q())), querySelector: () => null });
    const sampleRect = () => { const f = G.flat(view.zones[land?.zone || keys[0]]), w = (view.size?.w || f.width) * .72, h = w * 86 / 59, l = f.left + (f.width - w) / 2, t = f.top + (f.height - h) / 2; return { left: l, top: t, width: w, height: h, right: l + w, bottom: t + h }; };
    let placed = null, trap = null;
    const sample = {
      getBoundingClientRect: sampleRect,
      getRootNode: () => ({ querySelector: () => placed, querySelectorAll: () => [0, 1, 2, 3, 4].map(i => `${caster}:mz:${i}`).filter(k => view.zones[k]).map(k => spot(() => view.zones[k])) }),
    };
    const piles = seats.map(seat => spot(() => view.piles[`${seat}:gy`]));
    const zoneObjs = keys.map(k => ({ el: spot(() => view.zones[k]), col: Number(k.split(':')[2]) })), ZI = z => Math.max(0, zoneObjs.findIndex(o => o.col === z?.col));
    const box = document.createElement('div');
    box.className = CH ? '' : 'fx3d-auto'; box.style.cssText = 'position:fixed;inset:0;z-index:48;pointer-events:none';
    if (!CH) { const css = document.createElement('style'); // 自動で進むので、押す案内は出さない・指は受けない
      css.textContent = '.fx3d-auto *{pointer-events:none!important}.fx3d-auto .say{display:none!important}';
      box.appendChild(css); }
    if (host) document.body.appendChild(box);
    const tap = q => box.querySelector(q)?.click(); // 部品はキーボードの押下（click）でも同じに動く
    const turn = () => { const pad = box.querySelector('.pad'), o = { bubbles: true, isPrimary: true, pointerId: 7, button: 0, clientY: 200 }; pad?.dispatchEvent(new PointerEvent('pointerdown', { ...o, clientX: 100 })); pad?.dispatchEvent(new PointerEvent('pointerup', { ...o, clientX: 170 })); }; // 横に滑らせる＝守備表示
    return {
      box, foe: caster !== mineSeat, manual: !!CH, ask() {}, skipPick: CH ? { card: chosenIdx } : SKIPR ? { card: chosenIdx, zone: landIdx, def: !!land.def } : undefined,
      onDone: CH ? ({ card, zone, def }) => CH.onDone?.({ uid: monsters[card].uid, zone: keys[zone], def: !!def }) : undefined,
      steps: CH || SKIPR ? [] : [[450, () => tap(`[data-card="${chosenIdx}"]`)],
        ...(land.def ? [[900, () => turn()]] : []), [land.def ? 1900 : 1400, () => tap(`[data-zone="${landIdx}"]`)]],
      ui: box, defRatio: 1, monsters, sample, piles,
      zones: zoneObjs,
      counts: [null, null], base: seats.map(seat => snap?.graves?.[seat]?.length || 0),
      put(z, m, def) { if (!placed && host) placed = host.fx3dPlace(CH ? keys[ZI(z)] : land.zone, m.face, def, m.uid); },
      clear() { if (placed) { host.fx3dUnplace(placed); placed = null; } },
      live() { if (!trap && host && self) trap = host.fx3dPlace(selfZone, cast.face, false, self.uid); return trap; },
      unlive() { if (trap) { host.fx3dUnplace(trap); trap = null; } },
    };
  }
  /**
   * テラ・フォーミング（ctx.terra）・おろかな埋葬（ctx.burial）の「卓」。デッキの候補と選んだ札は対戦の写しから。指は選んだ札を自動で押す
   */
  function decking({ snap, host, view, G, caster, mineSeat, partHost, isBuilt }) {
    /* 口：snap.choose = { list:[{uid,code,name}]（自分のデッキから選べる札を全部・同じ名前もまとめない）, count?, onDone(uid) } で、人が3Dの中で選ぶ（選ぶまで待つ・霧と背景は動いたまま）。
       choose が無く選び終えている時は、選ぶ場面を飛ばして進む（snap.skipPick===false か __deckSkipPick=false で従来の自動の指） */
    const CH = snap?.choose || globalThis.__deckChoose?.(snap) || null;   // __deckChoose＝試験用の差しこみ口
    const d = CH ? { list: CH.list, pick: null, count: CH.count ?? snap.deckPick?.count ?? CH.list.length } : snap ? snap.deckPick : { list: [{ uid: 1, code: cfg.code, name: '' }], pick: 1, count: 20 };
    if (!d) throw new Error('選んだ札が無い');
    const at = CH ? -1 : d.list.findIndex(c => c.uid === d.pick);
    if (!CH && at < 0) throw new Error('選んだ札が候補に無い');
    const SKIPD = !CH && !!globalThis.__fxmatApi && snap?.skipPick !== false && globalThis.__deckSkipPick !== false;
    /* 人が選ぶ時は、同じ札（code が同じ）を1枚にまとめて枚数を付ける（先輩 12-21）。選んだらまとめた中の1枚の uid を返す。code の無い伏せた札はまとめない */
    const srcList = CH ? (() => { const seen = new Map(), out = []; for (const c of d.list) { const k = c.code ? String(c.code) : null; if (k && seen.has(k)) { seen.get(k).n++; continue; } const o = { uid: c.uid, code: c.code, name: c.name, n: 1 }; if (k) seen.set(k, o); out.push(o); } return out; })() : d.list;
    const list = srcList.map(c => ({ n: c.n || 1, uid: c.uid, code: c.code, name: c.name || '', face: c.code ? partHost.fx3dCard(c.code) : partHost.fx3dBack() })); // code の無い札＝相手の山札の、伏せたままの候補
    const count = { textContent: String(d.count) };
    const spot = key => ({ getBoundingClientRect: () => (isBuilt() ? view.piles[key] : G.flat(view.piles[key])), querySelector: q => (q === '.cnt' ? count : null) });
    if (!view.piles[`${caster}:deck`] || !view.piles[`${caster}:gy`]) throw new Error('デッキか墓地の置き場が見つからない');
    const box = document.createElement('div');
    box.className = CH ? '' : 'fx3d-auto'; box.style.cssText = 'position:fixed;inset:0;z-index:48;pointer-events:none';
    if (!CH) { const css = document.createElement('style');
      css.textContent = '.fx3d-auto *{pointer-events:none!important}.fx3d-auto p{display:none!important}'; // 自動で進むので、押す案内は出さない
      box.appendChild(css); }
    if (host) document.body.appendChild(box);
    const area = view.hand0 || view.hand1 || { left: innerWidth / 2 - 30, top: innerHeight - 110, width: 60, height: 90, right: innerWidth / 2 + 30, bottom: innerHeight - 20 };
    const hand = { querySelectorAll: () => [{ getBoundingClientRect: () => area }], getBoundingClientRect: () => area };
    let added = null;
    const to = (caster === mineSeat ? view.hand0 : view.hand1) || area; // 選んだ札が降りる手札
    const tap = () => box.querySelectorAll('button')[at]?.click();
    return {
      box, ui: box, manual: !!CH, ask() {}, skipPick: SKIPD ? { card: at } : undefined, onDone: CH ? i => CH.onDone?.(list[i].uid) : undefined,
      foe: caster !== mineSeat, hand, deck: spot(`${caster}:deck`), grave: spot(`${caster}:gy`), arm: arms, fields: list, monsters: list, graves: [[], []],
      add(i) { // テラ・フォーミング：選んだ札が手札へ降りる先
        added?.remove();
        const face = list[i].face, w = Math.min(70, to.height * .7 || 60), h = w * 86 / 59;
        added = document.createElement('canvas'); added.width = face.width; added.height = face.height; added.getContext('2d').drawImage(face, 0, 0);
        added.style.cssText = `position:fixed;left:${to.left + to.width / 2 - w / 2}px;top:${Math.max(8, Math.min(innerHeight - h - 8, to.top + 4))}px;width:${w}px;height:${h}px;border-radius:5px`;
        box.appendChild(added); return added;
      },
      remove() { added?.remove(); added = null; },
      counts() {}, // 枚数の表示は、演出の後で卓が描き直す
      steps: CH || SKIPD ? [] : [[500, tap], [560, () => {}]],
    };
  }
  /**
   * 暗黒界の取引（ctx.dealing）の「卓」。手札を動かす窓口は host.fx3dDealing()（lab-dealing-table.js の prepare の返り値）。
   * 対戦：写しの deal（引いた札・捨てた札の実際の結果）と本当の手札から作る（lab-dealing-battle.js）。捨てる札は、指の代わりに自動で2回押す（大きくする→決める）
   */
  function dealing({ snap, host, partHost, mineSeat, caster }) {
    const box = document.createElement('div');
    box.className = 'fx3d-auto'; box.style.cssText = 'position:fixed;inset:0;z-index:48;pointer-events:none';
    const css = document.createElement('style'); // 自動で進むので、押す案内は出さない・指は受けない
    css.textContent = '.fx3d-auto *{pointer-events:none!important}.fx3d-auto .ask,.fx3d-auto .back,.fx3d-auto .cap{display:none!important}';
    box.appendChild(css);
    if (host) document.body.appendChild(box);
    let table = host?.fx3dDealing?.();
    const deal = !table && host ? snap?.deal : null;
    /* 口：snap.choose = { onDone(uid) }（deal.phase は 'full'・deal.discard は無しでよい）で、引く所から捨てる所まで途切れず流し、捨てる札は人が3Dの中で選ぶ（選ぶまで待つ・霧と背景は動いたまま）。
       choose が無く deal.discard が決まっている時は、捨てる所で選び直す場面を飛ばす（snap.skipPick===false か __dealSkipPick=false で従来の自動の指） */
    const CH = deal ? snap.choose || globalThis.__dealChoose?.(snap) || null : null, SKIPD = !CH && !!deal && !!globalThis.__fxmatApi && deal.phase !== 'draw' && snap.skipPick !== false && globalThis.__dealSkipPick !== false;
    if (CH) box.className = '';
    if (deal) table = battleDealTable({ root: host.fx3dRoot(), ui: box, deal, self: snap.uid, seat: mineSeat, casterIsMe: caster === mineSeat, face: partHost.fx3dCard, back: partHost.fx3dBack, choose: !!CH });
    if (host && !table) throw new Error('取引の手札の窓口が無い');
    const spot = { getBoundingClientRect: () => ({ left: 0, top: 0, width: 46, height: 66, right: 46, bottom: 66 }), querySelector: () => null, children: [], style: {} };
    const none = () => spot.getBoundingClientRect(); // 描く準備（host なし）。相手の分の札も用意しておく
    const stub = { hand: spot, piles: [spot], drawn: { face: partHost.fx3dCard(cfg.code), name: '', def: null }, list: () => [], add: () => null, discard() {}, restore() {}, counts() {},
      foe: host ? null : { draw: true, back: partHost.fx3dBack(), discard: { face: partHost.fx3dCard(cfg.code) }, add: () => null, slot: none, from: none, width: () => 30, take() {} } };
    const C = { ...(table || stub), ui: box };
    if (SKIPD) C.skipPick = { index: Math.max(0, C.pickIndex()) };
    if (CH) C.onDone = (_i, e) => CH.onDone?.(Number(e.el.dataset.uid));
    const tap = () => { const n = C.list(true).length; (deal ? box.querySelector(`button[data-i="${Math.max(0, C.pickIndex())}"]`) : box.querySelectorAll('button[data-i]')[n > 2 ? 1 : 0])?.click(); };   // 対戦は番号で押す（「選び直す」も data-i を持つので、並びで押すと1つ左になる）
    const steps = !deal ? [[500, tap], [1100, tap], [1180, () => {}]] : deal.phase === 'draw' ? [] : [[200, tap], [750, tap], [830, () => {}]];
    return { ...C, box, steps: CH || SKIPD ? [] : steps, manual: !!CH, ask() {}, done: deal ? () => C.restore() : undefined };
  }
  /**
   * ディメンション・マジックの見本が使う「卓」（ctx.dimension）を、対戦の写しから作る。
   * リリースする札・手札の魔法使い・壊す札は対戦で選び終わっているので、同じ順に自動で指を動かす。
   * 盤の札は、その場所に置いた札（place）を「選べる札」として渡す（部品が隠したり光らせたりする）
   */
  function sealing({ snap, host, view, G, caster, mineSeat, partHost, isBuilt }) {
    const d = snap ? snap.dim : { rel: { uid: 1, code: cfg.code, name: '', zone: `${caster}:mz:2` }, hand: [{ uid: 2, code: cfg.code, name: '' }], foes: [{ uid: 3, code: cfg.code, name: '', zone: `${1 - caster}:mz:2` }], pick: 2, zone: `${caster}:mz:2`, def: false, foe: 3 };
    if (!d) throw new Error('この形（壊さない・自分の札を壊す）は見本に無い');
    /* 人が3Dの中で選ぶ形（d.choose）：{ rels:[{uid,code,name,zone}], hand:[…], zones:[マスの名前…], foes:[{uid,code,name,zone}]（空でもよい）, def, onDone({rel,hand,zone,foe|null}) }（返すのは uid とマスの名前） */
    const CH = d.choose || globalThis.__dimChoose?.(d, view, caster) || null, MANUAL = !!(CH && host);   // __dimChoose＝点検・試し用の差しこみ口
    const rels = CH ? CH.rels : [d.rel], foeList = CH ? CH.foes : d.foes, zoneList = CH ? CH.zones : [];
    const hi = CH ? -1 : d.hand.findIndex(c => c.uid === d.pick), fi = CH ? -1 : d.foes.findIndex(c => c.uid === d.foe);
    const noFoe = !CH && d.foe == null && !d.foes.length && !!globalThis.__fxmatApi;   // 壊さない形は、電子盤の卓の見本（lab-dimension45m2.js）だけが対応（無い時は今の演出）
    if (!CH && (hi < 0 || (fi < 0 && !noFoe))) throw new Error('選んだ札が見つからない');
    for (const k of [...rels.map(c => c.zone), ...(CH ? zoneList : [d.zone]), ...foeList.map(c => c.zone)]) if (!view.zones[k]) throw new Error(`マスが見つからない：${k}`);

    /* 盤の上の札の大きさ（傾ける前）。部品は組み立ての時に傾ける前の場所を測る */
    const flatCard = k => { const f = G.flat(view.zones[k]), w = (view.size?.w || f.width) * .72, h = w * 86 / 59, l = f.left + (f.width - w) / 2, t = f.top + (f.height - h) / 2; return { left: l, top: t, width: w, height: h, right: l + w, bottom: t + h }; };
    const blank = () => { const c = document.createElement('canvas'); c.width = 59 * 3; c.height = 86 * 3; return c; };
    const placed = [];
    const onBoard = (key, canvas, uid) => { const el = host ? host.fx3dPlace(key, canvas, false, uid) : null; if (el) placed.push(el); return el; };
    const rectOn = (el, key) => () => (isBuilt() && el ? el.getBoundingClientRect() : flatCard(key));

    const rel = rels.map(rc => { const relFace = partHost.fx3dCard(rc.code), relEl = onBoard(rc.zone, relFace, rc.uid); return { el: { getBoundingClientRect: rectOn(relEl, rc.zone), style: relEl ? relEl.style : {} }, side: 0, col: Number(rc.zone.split(':')[2]), code: rc.code, name: rc.name, face: relFace }; });
    const zones = zoneList.map(k => ({ el: { getBoundingClientRect: () => flatCard(k), style: {} }, side: 0, col: Number(k.split(':')[2]), key: k }));
    const foes = foeList.map(c => {
      const mark = onBoard(c.zone, blank(), `mark-${c.uid}`), own = mark ? mark.style : {};
      const style = new Proxy({}, { get: (_, k) => own[k], set: (_, k, v) => { if (k === 'visibility') { if (v === 'hidden') host?.fx3dHide(c.uid, false); } else own[k] = v; return true; } });
      return { el: { getBoundingClientRect: rectOn(mark, c.zone), style }, side: 1, col: Number(c.zone.split(':')[2]), code: c.code, name: c.name, face: partHost.fx3dCard(c.code) };
    });

    const box = document.createElement('div');
    box.className = MANUAL ? '' : 'fx3d-auto'; box.style.cssText = 'position:fixed;inset:0;z-index:48;pointer-events:none';
    if (!MANUAL) { const css = document.createElement('style'); // 自動で進むので、押す案内は出さない・指は受けない
      css.textContent = '.fx3d-auto *{pointer-events:none!important}.fx3d-auto .ask,.fx3d-auto .back{display:none!important}';
      box.appendChild(css); }
    if (host) document.body.appendChild(box);
    /* 手札の魔法使い：手札の場所に並べる */
    const away = caster !== mineSeat, area = (away ? view.hand1 : view.hand0) || view.hand0 || view.hand1, cw = Math.min(84, innerWidth / (d.hand.length + 1)), ch = cw * 86 / 59;
    const cx = area ? area.left + area.width / 2 : innerWidth / 2, top = Math.max(8, Math.min(innerHeight - ch - 8, area ? area.top : innerHeight - ch - 8));
    const hand = d.hand.map((c, i) => {
      const face = partHost.fx3dCard(c.code), el = document.createElement('canvas'); el.width = face.width; el.height = face.height; el.getContext('2d').drawImage(face, 0, 0);
      el.style.cssText = `position:fixed;left:${cx + (i - (d.hand.length - 1) / 2) * cw * 1.08 - cw / 2}px;top:${top}px;width:${cw}px;height:${ch}px;border-radius:5px`;
      box.appendChild(el);
      return { el, code: c.code, name: c.name, def: null, face };
    });
    const gy = seat => ({ getBoundingClientRect: () => G.flat(view.piles[`${seat}:gy`]) });
    let landed = null;
    const tap = (row, i) => box.querySelector(`button[data-s="${row}"][data-i="${i}"]`)?.click();
    return {
      box, ui: box, away, rel, hand, foes, zones, manual: MANUAL, skipPick: !CH && !!globalThis.__fxmatApi && globalThis.__dimSkipPick !== false && d.skipPick !== false ? { rel: 0, hand: hi, foe: fi } : undefined,   // 対戦では選び終えているので、選ぶ場面（HOLD）と自動の指は飛ばす（d.skipPick===false か __dimSkipPick=false で従来の自動の指）
       ask() {}, handBox: null, piles: [gy(caster), gy(1 - caster)], counts: [null, null], base: [0, 0],
      landAt: CH ? null : d.zone === d.rel.zone ? null : { getBoundingClientRect: () => flatCard(d.zone) },
      onDone: MANUAL ? a => CH.onDone?.({ rel: rels[a.rel].uid, hand: d.hand[a.hand].uid, zone: zoneList[a.zone], foe: a.foe == null ? null : foeList[a.foe].uid }) : undefined,
      land(on, h, _r, z) {
        const hh = CH ? h : hi, zk = CH ? zoneList[z] : d.zone;
        if (on && !landed && host && zk && hh >= 0) landed = host.fx3dPlace(zk, hand[hh].face, CH ? !!CH.def : d.def, d.hand[hh].uid);
        else if (!on && landed) { host.fx3dUnplace(landed); landed = null; }
      },
      steps: MANUAL || (!CH && !!globalThis.__fxmatApi && globalThis.__dimSkipPick !== false && d.skipPick !== false) ? [] : [[450, () => tap(0, 0)], [950, () => tap(1, hi)], [1600, () => tap(1, hi)], [2150, () => tap(2, fi)], [2500, () => {}]],
      done() { for (const el of placed.splice(0)) host.fx3dUnplace(el); },
    };
  }
  return { build, load, warm: surfaces };   // warm＝描く面と景色だけ先に作る（土台の prepare が、部品を作る前に別の仕事として頼む）
}
