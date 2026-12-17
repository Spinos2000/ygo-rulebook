// 手札の動きのデモ（12-17 先輩「手の動きはリンクとかから見れるの？」）：止めた絵でなく、押すと動く物。設計は docs/handrise-design.md。
// 本物の卓（hand-demo の場面）と lab-panelmat.js のマットを読み込み、本物の手札の札の絵を写した「デモの手札」をここで動かす。
// duel 本体（app.js・duel-ui.js）と演出のファイルは書き換えない。光る札は、本物の画面が engine の「発動できる」で付けた .card.can だけ。
// 相手の手札は、卓（#board）の3Dの中に、マットの面から垂直（78度）に立てる。両端は奥（相手の側）へ巻く。表は見えない（裏の絵だけ）。
const sleep = ms => new Promise(r => setTimeout(r, ms));
const RATIO = 86 / 59;

export function startHandDemo({ host, sr, bar, mat, setTurn }) {
  const dr = sr.querySelector('.droot') || sr;
  const narrow = () => innerWidth < 700;
  let POOL = {};
  import('./data/cardpool.js').then(m => { POOL = m.CARD_POOL || {}; }).catch(() => {});
  const defOf = name => Object.values(POOL).find(d => d.name === name) || {};
  const frameCls = c => [...c.classList].filter(k => /^(f-|r-)/.test(k)).join(' ');

  const st = document.createElement('style');
  st.textContent = `
  canvas:not(.panelmat):not(.table3d), .tg-layer, #askDlg, #tray, #dock, #hvSwitch, #handHold, .hand-hold, canvas.hand3d { visibility: hidden !important }
  #hand0 .card, #hand1 .card { display: none !important }
  header, aside.sidecol { display: none !important }
  #hd { position: fixed; inset: 0; z-index: 60; pointer-events: none; font-family: "Zen Kaku Gothic New", "Hiragino Sans", "Yu Gothic", sans-serif; color: #0f1b33 }
  #hd * { box-sizing: border-box }
  #hd .hc { position: absolute; padding: 0; border: 0; background: none; transform-origin: 50% 120%; transition: left .6s cubic-bezier(.3,.8,.3,1), top .6s cubic-bezier(.3,.8,.3,1), transform .6s cubic-bezier(.3,.8,.3,1), opacity .4s, box-shadow .3s; pointer-events: auto; cursor: pointer }
  #hd .hc.nt { transition: none }
  #hd .hc .sf { width: 100%; height: 100%; display: block; border-radius: 4px; pointer-events: none }
  #hd .hc.lit { box-shadow: 0 0 0 3px #ffe08a, 0 0 14px 4px rgba(255,224,138,.95) }
  #hd .hc.on { box-shadow: 0 0 0 3px #ffe08a, 0 0 12px 3px rgba(255,224,138,.9) }
  #hd .hc.picked { opacity: .5 }
  #hd .mark { position: absolute; left: 50%; top: -11px; transform: translateX(-50%); width: 26px; height: 26px; border-radius: 50%; background: #d2440e; color: #fff; border: 2px solid #fff; font-weight: 800; font-size: 14px; display: flex; align-items: center; justify-content: center; z-index: 5 }
  #hd .strip { position: absolute; left: 0; right: 0; bottom: 0; display: flex; gap: 6px; align-items: center; justify-content: center; padding: 6px 6px calc(6px + env(safe-area-inset-bottom, 0px)); background: #fff; border-top: 2px solid #dde0e6; z-index: 50; pointer-events: auto }
  #hd .strip button, #hd .chainrow button { flex: 1; min-width: 0; max-width: 160px; height: 36px; border: 2px solid #0f1b33; border-radius: 9px; font-family: inherit; font-size: 13px; font-weight: 800; color: #0f1b33; background: #fff; white-space: nowrap; cursor: pointer; padding: 0 4px }
  #hd .strip button.mn { flex: 0 0 46px; font-size: 20px; padding: 0 }
  #hd .strip u { text-decoration: none; margin-left: 4px; padding: 1px 6px; border-radius: 8px; background: #0f1b33; color: #fff; font-size: 11px; font-weight: 800 }
  #hd .chainrow { position: absolute; left: 0; right: 0; display: flex; gap: 8px; justify-content: center; padding: 6px 10px; background: rgba(255,255,255,.97); border-top: 2px solid #dde0e6; z-index: 50; pointer-events: auto }
  #hd .chainrow button { max-width: 230px; height: 42px; font-size: 16px }
  #hd .chainrow button.go { background: #d2440e; color: #fff; box-shadow: 0 0 0 3px #ffe08a }
  #hd .pop { position: absolute; right: 8px; display: grid; gap: 6px; padding: 8px; background: #fff; border: 2px solid #0f1b33; border-radius: 12px; box-shadow: 0 10px 22px rgba(0,0,0,.45); z-index: 120; pointer-events: auto }
  #hd .pop button { min-width: 130px; height: 40px; padding: 0 14px; border: 2px solid #0f1b33; border-radius: 9px; font-family: inherit; font-size: 16px; font-weight: 800; color: #0f1b33; background: #fff; text-align: left; cursor: pointer } #hd .pop button.end { color: #b3260e }
  #hd .head { position: absolute; left: 50%; transform: translateX(-50%); width: min(94vw, 520px); text-align: center; background: rgba(15,27,51,.93); color: #fff; border-radius: 12px; padding: 6px 10px; font-weight: 800; font-size: 14px; line-height: 1.35; z-index: 40 }
  #hd .head small { display: block; font-size: 11px; font-weight: 700; color: #ffd9c7 }
  #hd .panel { position: absolute; background: #fff; border: 2px solid #0f1b33; border-radius: 12px; padding: 8px 12px; font-weight: 700; font-size: 13px; line-height: 1.5; box-shadow: 0 6px 20px rgba(0,0,0,.35); z-index: 45; pointer-events: auto }
  #hd .panel b { display: block; font-size: 16px; font-weight: 800 } #hd .panel small { display: block; color: #5d667a; font-weight: 700; margin: 1px 0 3px; font-size: 11px }
  #hd .panel .tx { display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; font-size: 12px; font-weight: 700; line-height: 1.4 }
  #hd .bh { display: flex; align-items: center; gap: 8px } #hd .bh b { flex: 1; min-width: 0; font-size: 14px } #hd .more { flex: 0 0 auto; font-size: 12px; font-weight: 800; color: #d2440e; white-space: nowrap }
  #hd .ring { position: absolute; z-index: 80; pointer-events: auto; cursor: pointer; border: 4px solid #ffe08a; border-radius: 8px; box-shadow: 0 0 0 3px #d2440e, 0 0 22px 8px rgba(255,224,138,.95); animation: hdpulse .9s ease-in-out infinite alternate }
  @keyframes hdpulse { from { opacity: .55 } to { opacity: 1 } }
  #hd .usable { flex: 1 1 100%; text-align: center; font-size: 12px; font-weight: 800; color: #b3260e }
  #hd .chainrow { flex-wrap: wrap }
  #hd .belt { cursor: pointer } #hd .belt .tx { display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; font-size: 12px; font-weight: 700; line-height: 1.4 } #hd .belt.open .tx { display: block; -webkit-line-clamp: unset }
  #hd .belt .ch { float: left; margin: 2px 8px 0 0; font-size: 11px; font-weight: 800; background: #d2440e; color: #fff; border-radius: 8px; padding: 2px 6px }
  #hd .btn { position: absolute; height: 40px; min-width: 100px; padding: 0 18px; border-radius: 999px; border: 2px solid #0f1b33; background: #fff; color: #0f1b33; font-family: inherit; font-size: 15px; font-weight: 800; z-index: 46; pointer-events: auto; cursor: pointer }
  #hd .btn.dim { background: #e6e8ee; color: #6a7388; border-color: #9aa3b8; cursor: default }
  #hd .btn.glow { background: #d2440e; color: #fff; box-shadow: 0 0 0 3px #ffe08a, 0 0 16px 4px rgba(255,224,138,.8) }
  #hd .lane { position: absolute; left: 0; right: 0; display: flex; gap: 8px; padding: 14px 10px 6px; overflow-x: auto; overflow-y: hidden; background: rgba(15,27,51,.82); border-top: 2px solid #ffe08a; z-index: 30; pointer-events: auto; scroll-snap-type: x proximity; -webkit-overflow-scrolling: touch }
  #hd .lane .hc { position: relative; flex: 0 0 auto; scroll-snap-align: center; transition: opacity .3s, box-shadow .3s, transform .3s }
  #hd .hint { position: absolute; right: 8px; top: -22px; font-size: 11px; font-weight: 800; color: #ffe08a; background: rgba(15,27,51,.92); padding: 1px 7px; border-radius: 6px; z-index: 31 }
  #hd .big { position: absolute; z-index: 44; border-radius: 6px; box-shadow: 0 10px 30px rgba(0,0,0,.6); pointer-events: none }
  #hd .big .sf { width: 100%; height: 100%; display: block; border-radius: 6px }
  #hd .tag { position: absolute; left: 8px; z-index: 55; font-size: 11px; font-weight: 800; color: #ffe08a; background: rgba(15,27,51,.92); padding: 2px 8px; border-radius: 6px; pointer-events: none }
  #board .oc { position: absolute; padding: 0; border: 2px solid #24150b; border-radius: 5px; box-sizing: border-box; background: var(--back-img) center / 100% 100% no-repeat, #5e3517; box-shadow: -5px 4px 9px rgba(0,0,0,.65), 0 0 0 1px rgba(255,235,200,.35); transform-origin: 50% 100% } #board .oc > * { display: none }
  #board .ow { position: absolute; left: 50%; width: 0; height: 0; transform-style: preserve-3d; pointer-events: none; z-index: 30; transition: top .7s cubic-bezier(.3,.8,.3,1) }`;
  sr.appendChild(st);

  const hd = document.createElement('div'); hd.id = 'hd'; dr.appendChild(hd);
  let token = 0, mine = [], oppN = 5, src = [], lit = new Set(), cur = 'idle';
  const cancelled = t => t !== token;

  /* 本物の手札から、札の絵と名前を写し取る */
  const grab = () => {
    const cards = [...sr.querySelectorAll('#hand0 .card')];
    if (cards.length >= 3) {
      src = cards.map(e => ({ html: e.innerHTML, cls: frameCls(e), aria: e.getAttribute('aria-label') || '', can: e.classList.contains('can') }));
      lit = new Set(src.filter(s => s.can).map(s => s.aria));
    }
    const o = sr.querySelectorAll('#hand1 .card').length; if (o) oppN = Math.min(7, Math.max(3, o));
  };
  const mk = s => { const c = document.createElement('div'); c.className = 'hc ' + s.cls; c.innerHTML = s.html; c.setAttribute('role', 'img'); c.setAttribute('aria-label', s.aria); return c; };
  const nameOf = c => c.getAttribute('aria-label');
  const geo = () => {
    const W = innerWidth, H = innerHeight, mw = narrow() ? 66 : 92, mh = mw * RATIO, sh = narrow() ? 50 : 52;
    const b = sr.getElementById('board'), bq = b ? b.getBoundingClientRect() : { left: 0, top: 0, width: W, height: H * .6 };
    const ax = sr.querySelector('.phase-axis'), aq = ax ? ax.getBoundingClientRect() : { top: H * .4, height: 24 };
    window.__handTop = H - sh - mh - 6;
    window.__boardTop = bar.getBoundingClientRect().bottom + (narrow() ? 8 : 6) + Math.min(W, 560) * .12 * RATIO * .98 + 4;
    return { W, H, mw, mh, sh, bq, aq, cx: narrow() ? W / 2 : bq.left + bq.width / 2 };
  };
  const clearHd = () => { [...hd.children].forEach(e => e.remove()); };
  const add = (html, css, cls) => { const d = document.createElement('div'); d.innerHTML = html; const e = d.firstElementChild; if (cls) e.classList.add(...cls.split(' ').filter(Boolean)); Object.assign(e.style, css || {}); hd.appendChild(e); return e; };
  const tag = t => { let e = bar.querySelector('#hdtag'); if (!e) { e = document.createElement('div'); e.id = 'hdtag'; bar.appendChild(e); } e.textContent = t; };

  /* 下のボタン列（いつもある）。［≡］の窓は手札より前（z 120） */
  let strip = null;
  const mkStrip = () => {
    strip = add('<div class="strip"><button>一時停止</button><button>一手戻す</button><button class="ap">自動パス<u>入</u></button><button class="mn" aria-label="記録・降参・終了">≡</button></div>');
    strip.querySelector('.ap').onclick = e => { const u = e.currentTarget.querySelector('u'); u.textContent = u.textContent === '入' ? '切' : '入'; };
    strip.querySelector('.mn').onclick = () => {
      const old = hd.querySelector('.pop'); if (old) { old.remove(); return; }
      const p = add('<div class="pop"><button>記録</button><button>降参</button><button class="end">終了</button></div>', { bottom: strip.offsetHeight + 6 + 'px' });
      p.querySelectorAll('button').forEach(b => { b.onclick = () => p.remove(); });
    };
  };

  /* ---- 自分の扇 ---- */
  const fanPos = (i, n, g, rise, close) => {
    const t = n > 1 ? i / (n - 1) - .5 : 0, spread = close ? g.mw * .35 * (n - 1) : Math.min(narrow() ? 200 : 330, g.W - g.mw - 24, (n - 1) * g.mw * .86);
    const base = (cur === 'chain' ? (narrow() ? g.H - g.sh - 84 - g.mh - 8 : g.H - g.sh - g.mh * .3) : (narrow() ? g.H - g.sh - g.mh - 8 : g.H - g.sh - g.mh * .5)) - (rise ? g.mh * .6 : 0);
    return { left: g.cx + t * spread - g.mw / 2, top: base + t * t * 26 * (close ? .3 : 1), rot: close ? 0 : t * 14 };
  };
  const layoutMine = ({ rise = false, close = false, nt = false } = {}) => {
    const g = geo(), n = mine.length;
    mine.forEach((c, i) => {
      const p = fanPos(i, n, g, rise, close);
      c.classList.toggle('nt', nt);
      Object.assign(c.style, { width: g.mw + 'px', height: g.mh + 'px', left: p.left + 'px', top: p.top + 'px', transform: `rotate(${p.rot}deg)`, zIndex: 10 + i });
    });
  };
  const lightUp = () => mine.forEach(c => c.classList.toggle('lit', cur === 'chain' && lit.has(nameOf(c))));
  const putMine = list => { mine.forEach(c => c.remove()); mine = list.map(mk); mine.forEach(c => hd.appendChild(c)); lightUp(); };

  /* ---- 相手の扇：卓の3Dの中、マットの奥の端に垂直（78度）に立てる。両端は奥（相手の側）へ巻く ---- */
  let ow = null;
  const mkOpp = () => {
    const bd = sr.getElementById('board'); if (!bd) return;
    if (ow) ow.remove();
    bd.style.transformStyle = 'preserve-3d'; bd.style.overflow = 'visible';
    const bw = bd.clientWidth, w = bw * (narrow() ? .12 : .12), h = w * RATIO;
    ow = document.createElement('div'); ow.className = 'ow'; ow.style.top = '2%'; bd.appendChild(ow);
    for (let k = 0; k < oppN; k++) {
      const n = oppN, t = n > 1 ? k / (n - 1) - .5 : 0, c = document.createElement('div'); c.className = 'oc';
      Object.assign(c.style, { width: w + 'px', height: h + 'px', left: -w / 2 + 'px', top: -h + 'px', zIndex: k + 1,
        transform: `translate3d(${t * (n - 1) * w * .68}px, ${-t * t * w * .9}px, 0) rotateX(-78deg) rotateY(${t * 34}deg)` });
      ow.appendChild(c);
    }
  };
  const oppRise = on => { if (ow) ow.style.top = on ? '34%' : '2%'; };

  /* ---- 場面 ---- */
  const base = () => { token++; cur = 'idle'; clearHd(); mkStrip(); setTurn(true); mkOpp(); oppRise(false); };
  const myBase = () => { putMine(src); layoutMine({ nt: true }); void hd.offsetWidth; mine.forEach(c => c.classList.remove('nt')); };

  async function sceneDraw() {
    base(); cur = 'draw'; const t = token; myBase(); const g = geo();
    tag('ドロー：手札が1段上がる → 引いた札が混ざる → 閉じる → 開くと整理');
    await sleep(500); if (cancelled(t)) return;
    layoutMine({ rise: true }); await sleep(800); if (cancelled(t)) return;
    const dk = sr.querySelector('#board [data-pile="0:deck"]'), q = dk ? dk.getBoundingClientRect() : { left: g.W - 60, top: g.H * .6, width: 40 };
    const nc = mk(src[0]); nc.classList.add('nt'); hd.appendChild(nc);
    Object.assign(nc.style, { width: q.width + 'px', height: q.width * RATIO + 'px', left: q.left + 'px', top: q.top + 'px', transform: 'none', zIndex: 30 });
    void nc.offsetWidth; nc.classList.remove('nt');
    mine.splice(Math.floor(mine.length / 2), 0, nc); layoutMine({ rise: true }); await sleep(1000); if (cancelled(t)) return;
    layoutMine({ rise: true, close: true }); await sleep(800); if (cancelled(t)) return;
    mine.sort((a, b) => nameOf(a).localeCompare(nameOf(b), 'ja'));
    layoutMine({ rise: false }); tag('整理されて、開いた');
  }

  async function scenePick(kind) {
    base(); cur = 'pick'; const t = token, hand = kind === 'hand', need = hand ? 2 : 1;
    const list = hand ? src : [...src, ...src.slice(0, 3)];
    myBase();
    await sleep(400); if (cancelled(t)) return;
    layoutMine({ rise: true, close: true }); await sleep(500); if (cancelled(t)) return;
    const g = geo();
    mine.forEach(c => c.remove()); mine = [];
    const laneTop = g.H - g.sh - g.mh - 26;
    const lane = add('<div class="lane"></div>', { top: laneTop + 'px', height: g.mh + 24 + 'px' });
    add('<div class="hint">← 横にスクロール →</div>', { top: laneTop - 22 + 'px' });
    const picks = [], items = list.map(s => { const c = mk(s); Object.assign(c.style, { width: g.mw + 'px', height: g.mh + 'px' }); lane.appendChild(c); return c; });
    add(`<div class="head">${hand ? '墓地へ送る手札を2枚選んでください' : 'デッキから手札に加える1枚を選んでください'}<small id="cnt"></small></div>`, narrow() ? { top: bar.offsetHeight + 6 + 'px' } : { top: '110px', left: g.W - 190 + 'px', width: '340px' });
    const big = narrow() ? 100 : 128, bh = big * RATIO, cx = g.cx;
    let shown = null, panel = null, bigEl = null, selBtn = null, okBtn = null, shownAt = 0;
    const cnt = () => {
      const n = hd.querySelector('#cnt'); if (n) n.textContent = `${picks.length}/${need} 選択中・タップで中央に・ダブルタップか［選択］で選ぶ`;
      if (okBtn) { okBtn.classList.toggle('dim', picks.length < need); okBtn.classList.toggle('glow', picks.length >= need); okBtn.textContent = picks.length >= need ? '決定' : `決定（あと${need - picks.length}枚）`; }
    };
    const mark = () => items.forEach(c => { const m = c.querySelector('.mark'); if (m) m.remove(); const i = picks.indexOf(c); c.classList.toggle('picked', i >= 0); if (i >= 0) c.insertAdjacentHTML('beforeend', `<span class="mark">${i + 1}</span>`); });
    const decide = async () => {
      if (picks.length < need) return;
      picks.forEach(c => { c.style.transform = 'translateY(-26px)'; c.style.opacity = '0'; });
      await sleep(500); if (cancelled(t)) return;
      const names = picks.map(nameOf);
      const keep = hand ? src.filter(s => !names.includes(s.aria)) : [...src, src.find(s => s.aria === names[0]) || src[0]];
      clearHd(); mkStrip(); tag(hand ? '決定：選んだ2枚は墓地へ。手札は元の扇に戻る' : '決定：選んだ札が手札に入った。扇に戻る');
      putMine(keep); layoutMine({ rise: true, close: true, nt: true }); void hd.offsetWidth; layoutMine({ rise: false });
    };
    const pick = () => {
      if (!shown) return;
      const i = picks.indexOf(shown); if (i >= 0) picks.splice(i, 1); else if (picks.length < need) picks.push(shown);
      mark(); selBtn.textContent = picks.includes(shown) ? '選択をやめる' : '選択'; cnt();
      if (need === 1 && picks.length === 1) decide();
    };
    const show = c => {
      shown = c; items.forEach(x => x.classList.toggle('on', x === c));
      if (bigEl) bigEl.remove(); if (panel) panel.remove();
      bigEl = add(`<div class="big">${c.innerHTML}</div>`, { width: big + 'px', height: bh + 'px', left: cx - big / 2 + 'px', top: Math.min(Math.max(g.bq.top + 6, 4), g.aq.top - bh - 10) + 'px' }, frameCls(c));
      const d = defOf(nameOf(c)), py = narrow() ? g.aq.top + g.aq.height / 2 + 28 : 190;
      panel = add(`<div class="panel"><b>${nameOf(c)}</b><small>${d.kind === 'monster' ? 'モンスター' : d.kind === 'spell' ? '魔法' : d.kind === 'trap' ? '罠' : ''}</small><span class="tx">${(d.text || '').slice(0, 120)}</span></div>`, { left: (narrow() ? 12 : g.W - 350) + 'px', width: (narrow() ? g.W - 24 : 330) + 'px', top: py + 'px' });
      const by = py + panel.offsetHeight + 6;
      if (!selBtn) { selBtn = add('<button class="btn glow">選択</button>'); selBtn.onclick = pick; if (need > 1) { okBtn = add('<button class="btn dim">決定（あと2枚）</button>'); okBtn.onclick = decide; } }
      if (narrow()) { const yy = parseFloat(bigEl.style.top) + bh / 2 - 20 + 'px'; selBtn.style.left = '10px'; selBtn.style.top = yy; selBtn.style.minWidth = '104px'; selBtn.style.padding = '0 12px'; if (okBtn) { okBtn.style.left = g.W - 160 + 'px'; okBtn.style.top = yy; okBtn.style.minWidth = '150px'; okBtn.style.padding = '0 8px'; okBtn.style.fontSize = '13px'; } }
      else { const sw = need > 1 ? 232 : 100, bx = g.W - 180; selBtn.style.left = bx - sw / 2 + 'px'; selBtn.style.top = by + 'px'; if (okBtn) { okBtn.style.left = bx - sw / 2 + 122 + 'px'; okBtn.style.top = by + 'px'; } }
      selBtn.textContent = picks.includes(c) ? '選択をやめる' : '選択'; cnt(); shownAt = Date.now();
    };
    items.forEach(c => c.addEventListener('click', () => { if (shown === c && Date.now() - shownAt < 450) { pick(); return; } show(c); }));
    show(items[hand ? 3 : Math.min(2, items.length - 1)]);
  }

  async function sceneOppDraw() {
    base(); cur = 'opp'; const t = token; myBase(); tag('相手のドロー：立った扇が相手のマスの上まで手前に来て、戻る');
    await sleep(700); if (cancelled(t)) return; oppRise(true);
    await sleep(1900); if (cancelled(t)) return; oppRise(false);
  }

  async function sceneChain() {
    base(); cur = 'chain'; setTurn(false); grab(); myBase(); lightUp();
    const g = geo(), hdn = defOf('死者蘇生');
    const canEl = sr.querySelector('#board [data-zone^="0:"] .card.can'), nCan = sr.querySelectorAll('.card.can').length; window.__canCount = nCan;
    const canName = (canEl && (canEl.getAttribute('aria-label') || '').replace(/^裏側：/, '')) || (src.find(s => s.can) || {}).aria || '';
    tag(nCan ? `相手の番：エンジンが「発動できる」と返した札だけが光る（${nCan}枚）` : '相手の番：いま発動できる札はありません（光る札なし）');
    layoutMine({ rise: false });
    const ring = () => { if (!canEl) return null; const q = canEl.getBoundingClientRect(); if (!q.width) return null; return add('<div class="ring"></div>', { left: q.left - 4 + 'px', top: q.top - 4 + 'px', width: q.width + 8 + 'px', height: q.height + 8 + 'px' }); };
    let rg = ring(); const keepRing = setInterval(() => { if (!rg || !rg.isConnected) { clearInterval(keepRing); return; } const q = canEl.getBoundingClientRect(); Object.assign(rg.style, { left: q.left - 4 + 'px', top: q.top - 4 + 'px', width: q.width + 8 + 'px', height: q.height + 8 + 'px' }); }, 300);
    const row = add(`<div class="chainrow"><button class="go">チェーンする</button><button>発動しない</button></div>`, narrow() ? { bottom: strip.offsetHeight + 'px' } : { top: '286px', left: g.W - 350 + 'px', width: '330px', right: 'auto', borderRadius: '12px', border: '2px solid #0f1b33' });
    const bs = row.querySelectorAll('button');
    const belt = add(`<div class="panel belt"><div class="bh"><span class="ch">チェーン1</span><b>相手が「${hdn.name || '死者蘇生'}」を発動</b><span class="more">▼ 全文</span></div><div class="tx">${hdn.text || ''}</div></div>`, { left: (narrow() ? 8 : g.W - 350) + 'px', width: (narrow() ? g.W - 16 : 330) + 'px', top: (narrow() ? g.bq.top + 8 : 190) + 'px' });
    belt.onclick = () => { const o = belt.classList.toggle('open'); belt.querySelector('.more').textContent = o ? '▲ 閉じる' : '▼ 全文'; };
    const finish = async msg => {
      row.remove(); if (rg) { rg.remove(); rg = null; } mine.forEach(c => c.classList.remove('lit'));
      belt.classList.remove('open'); belt.innerHTML = `<div class="bh"><b>${msg}</b></div>`; belt.onclick = null; tag(msg);
      await sleep(1600); belt.style.transition = 'opacity .5s'; belt.style.opacity = '0'; await sleep(600); belt.remove();
    };
    bs[0].onclick = () => finish('チェーン2：あなたが伏せた「' + (canName || '札') + '」を発動');
    if (rg) rg.onclick = () => bs[0].click();
    bs[1].onclick = () => finish('チェーンしませんでした。相手の処理が進みます');
    mine.forEach(c => c.addEventListener('click', () => { if (c.classList.contains('lit')) bs[0].click(); }));
  }

  const SC = [['ドロー', sceneDraw], ['手札から2枚選ぶ', () => scenePick('hand')], ['デッキから1枚選ぶ', () => scenePick('deck')], ['相手のドロー', sceneOppDraw], ['相手の番のチェーン', sceneChain]];
  const btns = SC.map(([l, f]) => { const b = document.createElement('button'); b.type = 'button'; b.textContent = l; b.onclick = () => { btns.forEach(x => { x.dataset.on = x === b ? '1' : '0'; }); f(); }; bar.appendChild(b); return b; });

  /* 本物の札が出そろうのを待ってから始める（最初はドロー） */
  let tries = 0;
  const wait = setInterval(() => {
    grab(); tries++;
    if (src.length >= 3 || tries > 60) { clearInterval(wait); if (src.length < 3) src = [1, 2, 3].map(() => ({ html: '', cls: '', aria: '札' })); btns[0].click(); }
  }, 300);
  addEventListener('resize', () => { if (cur === 'idle') return; if (cur === 'draw' || cur === 'opp' || cur === 'chain') layoutMine({}); mkOpp(); });
}
