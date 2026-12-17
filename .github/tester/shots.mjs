// 画面の見え方を自動で撮る台本（場面の撮影台）。使い方は docs/shots/README.md
//   node scripts/shots.mjs                      … いまの dist を作り直して、ぜんぶの場面を 390px と 1280px で撮る
//   node scripts/shots.mjs --base https://spinos2000.github.io/ygo-rulebook/preview/duel   … 公開した試作版を撮る
//   オプション：--with web/a.js,lab/b.js（まだ出していない手元のファイルに差しかえて撮る）--warm 9000（3Dの部品を読み終わってから始める。短いと、最初の1手の3D演出が出ないことがある）--only id,id（場面を選ぶ）--widths 390,1280 --out docs/shots/<名前> --no-build --chrome <chrome.exe> --no-img（絵を1枚も残さず、数と場面の名前だけの summary.json を書く。自動の点検用）
// PCのChromeを画面なしで動かす。アプリの窓が隠れていても、タイマーが止まらない設定で動く。
import puppeteer from 'puppeteer-core';
import { createServer } from 'node:http';
import { readFile, mkdir, writeFile } from 'node:fs/promises';
import { existsSync, readFileSync } from 'node:fs';
import { join, extname, normalize, resolve, basename } from 'node:path';
import { spawnSync } from 'node:child_process';

const arg = (k, d) => { const i = process.argv.indexOf(k); return i >= 0 ? process.argv[i + 1] : d; };
const flag = k => process.argv.includes(k);
const CHROME = arg('--chrome', ['C:/Program Files/Google/Chrome/Application/chrome.exe', 'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe'].find(existsSync));
const WIDTHS = arg('--widths', '390,1280').split(',').map(Number);
const ONLY = arg('--only', '') ? arg('--only').split(',') : null;
const sleep = ms => new Promise(r => setTimeout(r, ms));
if (!CHROME || !existsSync(CHROME)) { console.error('Chrome が見つかりません。--chrome <chrome.exe> で場所を教えてください'); process.exit(2); }

// ---- 撮る先：--base（公開した試作版など）か、いまの dist を作り直して手元で出す ----
const WITH = arg('--with', '').split(',').filter(Boolean); // 例：--with web/board-tilt.js,lab/lab-table3d.js
let base = arg('--base', ''), server = null, dist = resolve('dist');
if (!base) {
  if (!flag('--no-build')) { const r = spawnSync('node', ['scripts/build.mjs'], { stdio: 'ignore' }); if (r.status !== 0) { console.error('build に失敗しました'); process.exit(2); } }
  const types = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.json': 'application/json', '.css': 'text/css; charset=utf-8' };
  server = createServer(async (req, res) => {
    /* 演出の部品（fx-table.js・lab-*.js）は dist に無ければ lab/ から出す */ const p = normalize(decodeURIComponent(new URL(req.url, 'http://x').pathname)).replace(/^([\\/])+/, '') || 'index.html';
    try { const body = await readFile(join(dist, p)).catch(() => readFile(join(resolve('lab'), p))); res.writeHead(200, { 'content-type': types[extname(p)] || 'application/octet-stream' }); res.end(body); } catch { res.writeHead(404); res.end('not found'); }
  }).listen(0);
  await new Promise(r => server.once('listening', r));
  base = `http://localhost:${server.address().port}`;
}
base = base.replace(/\/$/, '');
let ver = 'dev';
try { ver = (await (await fetch(`${base}/version.json`)).json()).ver || 'dev'; } catch { try { ver = JSON.parse(readFileSync(join(dist, 'version.json'), 'utf8')).ver; } catch { /* 版の名前は任意 */ } }
const stamp = new Date().toISOString().replace(/[-:]/g, '').replace('T', '-').slice(0, 13);
const outDir = resolve(arg('--out', `docs/shots/${ver}-${stamp}`));
const NOIMG = flag('--no-img');
await mkdir(NOIMG ? outDir : join(outDir, 'img'), { recursive: true });

const browser = await puppeteer.launch({
  executablePath: CHROME, headless: 'new',
  args: ['--no-sandbox', ...(flag('--soft') ? ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] : ['--use-angle=d3d11']), '--ignore-gpu-blocklist', '--enable-webgl', // 本物のGPUで描く（ソフトウェア描画だと1コマ/秒になり、演出が何倍も遅くなる）。GPUが無い機械は --soft
    '--disable-background-timer-throttling', '--disable-renderer-backgrounding', '--disable-backgrounding-occluded-windows', '--autoplay-policy=no-user-gesture-required', '--mute-audio'],
});

// 場面の一覧は、撮る先のページから読む（台本に場面を二重に書かない）
const listPage = await browser.newPage();
await listPage.goto(`${base}/scene-check.html`, { waitUntil: 'domcontentloaded' });
const listed = await listPage.evaluate(async () => (await import('./ai/scenes.js')).SCENES.map(s => ({ id: s.id, title: s.title, say: s.say, check: s.check, steps: s.steps.map(t => ({ name: t.name, shots: t.shots })) })));
await listPage.close();
const scenes = listed.filter(s => !ONLY || ONLY.includes(s.id));

const results = [];
for (const sc of scenes) {
  for (const w of WIDTHS) {
    const rec = { id: sc.id, title: sc.title, say: sc.say, check: sc.check, width: w, shots: [], errors: [], notes: [] };
    results.push(rec);
    const page = await browser.newPage();
    const mobile = w < 700;
    await page.setViewport({ width: w, height: Number(arg('--h', 0)) || (mobile ? 844 : 800), deviceScaleFactor: 1, isMobile: mobile, hasTouch: mobile });
    if (WITH.length) { // まだ出していない手元のファイルに差しかえて撮る
      await page.setRequestInterception(true);
      page.on('request', r => { const hit = WITH.find(x => new URL(r.url()).pathname.endsWith('/' + basename(x))); if (hit) r.respond({ status: 200, contentType: 'text/javascript', body: readFileSync(hit, 'utf8') }); else r.continue(); });
    }
    page.on('pageerror', e => rec.errors.push(`pageerror: ${e.message}`.slice(0, 300)));
    page.on('requestfailed', r => { const u = r.url(); if (!/fonts\.g|gstatic/.test(u)) rec.errors.push(`読めない：${u.replace(base, '')}`); });
    const shot = async (label, ms) => {
      const file = `img/${sc.id}-${w}-${String(rec.shots.length).padStart(2, '0')}.jpg`;
      try { if (!NOIMG) await page.screenshot({ path: join(outDir, file), type: 'jpeg', quality: 72 }); rec.shots.push({ file: NOIMG ? null : file, label, ms }); } catch (e) { rec.errors.push(`撮れない：${label} ${e.message}`.slice(0, 200)); }
    };
    try {
      await page.goto(`${base}/scene-check.html?case=${sc.id}${arg("--q", "")}`, { waitUntil: 'domcontentloaded' });
      await page.waitForFunction(() => window.__scene && window.__scene.ready(), { timeout: 30000 });
      await sleep(Number(arg('--warm', 1800))); // 3D演出の部品を読み終わるまで待つ時は --warm 9000
      await shot('はじまり', 0);
      for (let i = 0; i < sc.steps.length; i++) {
        const st = sc.steps[i];
        const r = await page.evaluate(i => window.__scene.runStep(i), i);
        if (!r.ok) { rec.errors.push(r.msg || `手が出せない：${st.name}`); continue; }
        if (r.tap) { // 画面のその場所を実際に押す（上に別の物が重なっていれば、押せなかった回数に数える）
          rec.tapRec ||= { n: 0, blocked: 0, log: [] }; rec.tapRec.n++;
          if (r.tap.blocked) { rec.tapRec.blocked++; rec.tapRec.log.push(`${st.name}：${r.tap.sel} を押せなかった（上に ${r.tap.blocked} が重なっている）`); }
          await page.mouse.click(r.tap.x, r.tap.y);
        }
        const t0 = Date.now();
        // 3D演出の最中を1枚（12-17）：LPが消えて、卓が45度に傾き終わった所。傾かない演出は、LPが消えている所
        let mid = 0, tilted = false; const t45 = [];
        const peek = async () => {
          if (tilted) return;
          const v = await page.evaluate(() => { const r = document.querySelector('#duel-host')?.shadowRoot || document, q = s => r.querySelector(s), o = s => (q(s) ? Number(getComputedStyle(q(s)).opacity) : 0), b = q('#board'), m = b && b.style.transform || '';
            return { lp: Math.max(o('#side0'), o('#side1')), clock: o('#clock'), hand: o('#hand1'), hand3d: o('#hand1 + canvas.hand3d'), deg: Number((m.match(/rotateX\((\d+)/) || [])[1]), k: Number((m.match(/scale\(([\d.]+)/) || [])[1]) }; }).catch(() => null);
          if (!v || v.lp > .02) { t45.length = 0; return; }
          if (v.deg === 45) t45.push(Date.now());
          const still = t45.length && Date.now() - t45[0] > 450; // 傾きの動き（0.35秒）が終わってから
          if (!still && mid) return;
          mid++; tilted = !!still;
          const n = x => (x <= .02 ? '消えている' : `見えている(${x.toFixed(2)})`);
          await shot(`演出の最中【${st.name}】角度${v.deg}度・拡大${v.k}・LP${n(v.lp)}・タイマー${n(v.clock)}・相手の手札${n(Math.max(v.hand, v.hand3d))}`, Date.now() - t0);
        };
        for (const ms of st.shots) { while (t0 + ms - Date.now() > 0) { await peek(); await sleep(Math.max(0, Math.min(60, t0 + ms - Date.now()))); } await shot(st.name, ms); }
        let done = false; const end = page.evaluate(() => window.__scene.settle()).finally(() => { done = true; });
        end.catch(() => {}); while (!done) { await peek(); await sleep(60); }
        await end;
        // エンドは、エンドフェイズへ→ターン終了の2手。ターンが変わるまで続ける
        if (/ターンを終える/.test(st.name)) for (let n = 0; n < 3; n++) { const more = await page.evaluate(i => window.__scene.again(i), i); if (!more) break; await page.evaluate(() => window.__scene.settle()); }
      }
      await sleep(500); await shot('おわり', -1);
      rec.errors.push(...(await page.evaluate(() => window.__scene.errors)));
      rec.info = await page.evaluate(() => window.__scene.info());
      rec.hand = await page.evaluate(() => window.__scene.handStats()); rec.hand.tap = rec.tapRec || { n: 0, blocked: 0, log: [] }; // 手札が閉じた回数（扇の幅が、開いた時の8割より小さいコマ）
    } catch (e) { rec.errors.push(`場面が動かない：${e.message}`.slice(0, 300)); }
    rec.errors = [...new Set(rec.errors)];
    console.log(`${rec.errors.length ? 'NG' : 'ok'}  ${sc.id} ${w}px  ${rec.shots.length}枚  手札が閉じた回数 自分${rec.hand ? rec.hand.episodes[0] : "?"}・相手${rec.hand ? rec.hand.episodes[1] : "?"}  墓地が先・同時 ${rec.hand && rec.hand.grave ? rec.hand.grave.bad + "/" + rec.hand.grave.n : "?"}  割れが早すぎ ${rec.hand && rec.hand.battle ? rec.hand.battle.bad + "/" + rec.hand.battle.n : "?"}  中身が出た${rec.hand && rec.hand.leak ? rec.hand.leak.n : "?"}  押せなかった ${rec.hand && rec.hand.tap ? rec.hand.tap.blocked + "/" + rec.hand.tap.n : "?"}  列：重なり${rec.hand && rec.hand.seq ? rec.hand.seq.overlap : "?"}・短い${rec.hand && rec.hand.seq ? rec.hand.seq.short : "?"}・セリフ前${rec.hand && rec.hand.seq ? rec.hand.seq.speechEarly : "?"}・矢印先${rec.hand && rec.hand.seq ? rec.hand.seq.arrowEarly : "?"}${rec.errors.length ? '  ' + rec.errors.join(' / ') : ''}`);
    await page.close();
  }
}
await browser.close();
if (server) server.close();

// ---- 絵を残さない時（--no-img）：数と場面の名前だけを書いて終わる ----
if (NOIMG) {
  const bad0 = results.filter(r => r.errors.length || !r.shots.length).length;
  const h = r => r.hand || {};
  const summary = { ver, at: new Date().toISOString(), base: arg('--base', 'dist'), scenes: scenes.length, runs: results.length, errorRuns: bad0,
    items: results.map(r => ({ id: r.id, width: r.width, shots: r.shots.length, errors: r.errors, handClosed: h(r).episodes || null, graveBad: h(r).grave ? h(r).grave.bad : null, battleBad: h(r).battle ? h(r).battle.bad : null, seq: h(r).seq ? { overlap: h(r).seq.overlap, short: h(r).seq.short, speechEarly: h(r).seq.speechEarly, arrowEarly: h(r).seq.arrowEarly } : null })) };
  await writeFile(join(outDir, 'summary.json'), JSON.stringify(summary, null, 1));
  console.log(`\n結果：${join(outDir, 'summary.json')}\n場面 ${scenes.length}・撮影 ${results.length}回・エラー ${bad0}回`);
  process.exit(bad0 ? 1 : 0);
}

// ---- 結果のページ ----
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const byScene = scenes.map(sc => ({ sc, rs: results.filter(r => r.id === sc.id) }));
const bad = results.filter(r => r.errors.length || !r.shots.length).length;
const card = ({ sc, rs }) => {
  const ng = rs.some(r => r.errors.length || !r.shots.length);
  return `<section class="${ng ? 'ng' : ''}"><h2>${esc(sc.title)}${ng ? ' <b class="red">エラーあり</b>' : ''}</h2>
<p><b>先輩の言葉</b>　${esc(sc.say)}</p><p><b>確かめる所</b>　${esc(sc.check)}</p>
${rs.map(r => `<h3>${r.width}px${r.info ? `　<small>ターン${r.info.turn}・${esc(r.info.phase)}・LP ${r.info.lp.join(' / ')}</small>` : ''}</h3>
${r.hand ? `<p class="${r.hand.episodes[0] + r.hand.episodes[1] ? 'hc bad' : 'hc'}"><b>手札が閉じた回数</b>　自分 ${r.hand.episodes[0]}回（${r.hand.closed[0]}コマ）・相手 ${r.hand.episodes[1]}回（${r.hand.closed[1]}コマ）　<small>測ったコマ ${r.hand.frames}・いちばん閉じた時の幅 ${r.hand.min[0]} / ${r.hand.min[1]}</small></p>` : ''}
${r.hand && r.hand.grave ? `<p class="${r.hand.grave.bad ? 'hc bad' : 'hc'}"><b>墓地が先・同時（間が足りない）</b>　${r.hand.grave.bad}回／使った札 ${r.hand.grave.n}枚　<small>効果が見え終わってから墓地へ行くまでの間（ミリ秒）：${r.hand.grave.gaps.map(g => g === null ? '動きなし' : g).join('・')}</small></p>` : ''}
${r.hand && r.hand.battle ? `<p class="${r.hand.battle.bad ? 'hc bad' : 'hc'}"><b>割れが早すぎ（攻撃宣言から0.45秒未満）</b>　${r.hand.battle.bad}回／割れた札 ${r.hand.battle.n}枚　<small>宣言から割れ始めまで（ミリ秒）：${r.hand.battle.gaps.join('・') || '割れなし'}</small></p>` : ''}
${r.hand && r.hand.seq ? `<p class="${r.hand.seq.overlap + r.hand.seq.short + r.hand.seq.speechEarly + r.hand.seq.arrowEarly ? 'hc bad' : 'hc'}"><b>動きの列</b>　重なり ${r.hand.seq.overlap}回・間が0.6秒未満 ${r.hand.seq.short}回・セリフを読み終わる前に次が始まった ${r.hand.seq.speechEarly}回・矢印が札より先 ${r.hand.seq.arrowEarly}回／動き ${r.hand.seq.n}個　<small>前の動きの終わりから次の始まりまで（ミリ秒）：${r.hand.seq.gaps.join('・') || '動きなし'}${r.hand.seq.bad.length ? '　問題：' + r.hand.seq.bad.join('／') : ''}</small></p>` : ''}
${r.hand && r.hand.leak ? `<p class="${r.hand.leak.n ? 'hc bad' : 'hc'}"><b>相手の手札・伏せ札の中身が出た</b>　${r.hand.leak.n}回 <small>${r.hand.leak.log.join('／')}</small></p>` : ''}
${r.hand && r.hand.tap && r.hand.tap.n ? `<p class="${r.hand.tap.blocked ? 'hc bad' : 'hc'}"><b>押せなかった（画面のその場所を押した）</b>　${r.hand.tap.blocked}回／押した ${r.hand.tap.n}回 <small>${r.hand.tap.log.join('／')}</small></p>` : ''}
${r.errors.length ? `<ul class="errs">${r.errors.map(e => `<li>${esc(e)}</li>`).join('')}</ul>` : ''}
<div class="row w${r.width}">${r.shots.map(s => `<figure><a href="${s.file}"><img loading="lazy" src="${s.file}" alt=""></a><figcaption>${esc(s.label)}${s.ms >= 0 ? `　${(s.ms / 1000).toFixed(1)}秒` : ''}</figcaption></figure>`).join('')}</div>`).join('')}</section>`;
};
await writeFile(join(outDir, 'index.html'), `<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>場面の撮影 ${esc(ver)}</title>
<style>body{font-family:"Zen Kaku Gothic New","Yu Gothic",sans-serif;font-weight:500;margin:0;padding:16px;background:#f4f5f7;color:#0f1b33;line-height:1.6}
h1{font-size:22px;font-weight:900;margin:0 0 4px}h2{font-size:18px;font-weight:900;margin:0 0 6px}h3{font-size:15px;font-weight:700;margin:14px 0 6px}
section{background:#fff;border:2px solid #dde0e6;border-radius:6px;padding:14px;margin:14px 0}section.ng{border-color:#d8423b;background:#fff5f4}
.red{color:#fff;background:#d8423b;border-radius:3px;padding:1px 8px;font-size:13px;font-weight:700}.errs{color:#b3261e;font-weight:700;margin:4px 0;padding-left:20px}
p{margin:2px 0;font-size:15px}.row{display:flex;gap:8px;overflow-x:auto;padding-bottom:6px}figure{margin:0;flex:none}figcaption{font-size:13px;font-weight:700;color:#5d667a}
.w390 img{height:420px;width:auto;border:1px solid #dde0e6}.w1280 img{height:260px;width:auto;border:1px solid #dde0e6}small{font-weight:500;color:#5d667a}.hc{color:#0b6b3a;font-weight:700}.hc.bad{color:#b3261e;background:#ffe8e6;padding:2px 6px}</style>
<h1>場面の撮影　版 ${esc(ver)}</h1><p>撮った日時 ${esc(new Date().toLocaleString('ja-JP'))}　撮る先 ${esc(arg('--base', '手元の dist'))}　場面 ${scenes.length}・撮影 ${results.length}回・エラーのあった撮影 ${bad}回</p>
${byScene.map(card).join('')}`);
await writeFile(join(outDir, 'results.json'), JSON.stringify({ ver, base: arg('--base', 'dist'), results }, null, 1));
console.log(`\n結果：${join(outDir, 'index.html')}\n場面 ${scenes.length}・撮影 ${results.length}回・エラー ${bad}回`);
process.exit(bad ? 1 : 0);
