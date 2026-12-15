/* あのころ遊戯王：開いたページをスマホに取っておき、電波がなくても開けるようにする。Workbox（Google・MIT）を使う（MEME）
   ・版の印（?v=日付-時刻-指紋）が付いた卓の部品：中身が変わると印も変わるので、取っておいた物をすぐ使う（速く開く）
   ・ページや、印の無い部品：電波があれば最新を取り、無い時・3秒で来ない時は取っておいた物（古いページが残らない）
   ・Firebaseのデータ通信は触らない。試作版は preview/sw.js を使う（入れ物の名前も別） */
importScripts('https://storage.googleapis.com/workbox-cdn/releases/7.4.0/workbox-sw.js');
workbox.setConfig({debug:false});
['workbox-core','workbox-routing','workbox-strategies','workbox-cacheable-response'].forEach(function(m){workbox.loadModule(m);});/* 電波なしでも起動できるように、最初に全部読む */
var S=workbox.strategies,route=workbox.routing.registerRoute;
workbox.core.skipWaiting();workbox.core.clientsClaim();
var PAGES='ygo-pages',STAMPED='ygo-stamped',LIB='ygo-lib',FONT='ygo-font';
/* 前の作り（ygo-v1）の入れ物は消す。試作版の入れ物（ygo-pv-…）は触らない */
self.addEventListener('activate',function(e){e.waitUntil(caches.delete('ygo-v1'));});
var STAMP=/[?&]v=(\d{8}-\d{4}-[0-9a-f]{10})\b/;
var ok=new workbox.cacheableResponse.CacheableResponsePlugin({statuses:[0,200]});
/* 印の無いファイルは、?以降を外した名前で1つだけ持つ */
function plainKey(href){var u=new URL(href);u.search='';u.hash='';u.pathname=u.pathname.replace(/\/index\.html$/,'/');return u.href;}
var fresh=new S.NetworkFirst({cacheName:PAGES,networkTimeoutSeconds:3,plugins:[ok,{/* ブラウザ自身の覚え（10分）も使わず、毎回サーバーに新しいかを聞く（公開の直後に古い画面が出ないように。12-11） */requestWillFetch:function(o){return Promise.resolve(new Request(o.request.url,{cache:'no-cache',credentials:'same-origin'}));},cacheKeyWillBeUsed:function(o){return Promise.resolve(plainKey(o.request.url));}}]});
var stamped=new S.CacheFirst({cacheName:STAMPED,plugins:[ok]});
var lib=new S.CacheFirst({cacheName:LIB,plugins:[ok]});
var font=new S.StaleWhileRevalidate({cacheName:FONT,plugins:[ok]});
function isLib(u){return u.hostname==='cdnjs.cloudflare.com'||(u.hostname==='www.gstatic.com'&&u.pathname.indexOf('/firebasejs/')===0);}
function isFont(u){return u.hostname==='fonts.googleapis.com'||u.hostname==='fonts.gstatic.com';}
function strategyFor(u){
  if(u.origin===self.location.origin)return STAMP.test(u.search)?stamped:fresh;
  return isLib(u)?lib:isFont(u)?font:null;}
route(function(o){return o.request.method==='GET'&&!!strategyFor(o.url);},{handle:function(o){return strategyFor(new URL(o.request.url)).handle(o);}});

/* 開いた後に、CPU対戦で使う部品を先に取っておく（読み込みの行をたどるので、ファイルが増えても直さなくていい） */
var REF=/(?:\bfrom\s*|\bimport\s*\(?\s*|new URL\(\s*|\bsrc=)['"]((?:\.{1,2}\/|https:\/\/cdnjs\.cloudflare\.com\/)?[\w@.\/-]+\.(?:js|css)(?:\?[^'"\s]*)?)['"]/g;
async function warm(event,extra){
  var seen={},stamps={},missed=0;
  async function get(href){
    if(seen[href])return;seen[href]=1;
    var u=new URL(href),st=strategyFor(u);if(!st)return;
    var m=STAMP.exec(u.search);if(m&&u.origin===self.location.origin)stamps[m[1]]=1;
    var req=new Request(href,u.origin===self.location.origin?{cache:'no-cache'}:{mode:isFont(u)||u.hostname==='www.gstatic.com'?'no-cors':'cors'});
    var done=st.handleAll({event:event,request:req}),res;
    try{res=await done[0];await done[1];}catch(e){missed++;return;}
    if(!res||res.type==='opaque'||!/\.(js|html)(\?|$)/.test(u.pathname+u.search))return;
    var text=await res.clone().text(),next=[],r;REF.lastIndex=0;
    /* 演出の差しこみ口の表（duel/fx-table.js）：載っている演出ファイルも取っておく（part と v は文字で組み立てて読まれるので、行をたどっても見つからない） */
    if(/\/fx-table\.js$/.test(u.pathname)){var RW=/part:\s*['"]([^'"]+\.js)['"](?:\s*,\s*v:\s*['"]([^'"]*)['"])?/g,w;while((w=RW.exec(text)))next.push(new URL(w[1],href).href+(w[2]?'?v='+encodeURIComponent(w[2]):''));}
    while((r=REF.exec(text)))next.push(new URL(r[1],href).href);
    await Promise.all(next.map(get));}
  var base=self.registration.scope;
  await Promise.all(['./','duel/version.json','duel/embed.js','duel/calc3d.html','duel/fx-table.js','duel/lab-stage.js','manifest.webmanifest','sounds/duel-start.mp3','icons/icon-192.png','icons/apple-touch-icon.png']
    .map(function(p){return new URL(p,base).href;}).concat(extra||[]).map(get));
  /* 新しい版がそろったら、前の版の部品を消す */
  var now=Object.keys(stamps);
  if(!missed&&now.length===1){var c=await caches.open(STAMPED);(await c.keys()).forEach(function(k){var m=STAMP.exec(new URL(k.url).search);if(m&&m[1]!==now[0])c.delete(k);});}
  return {files:Object.keys(seen).length,missed:missed};
}
self.addEventListener('message',function(e){var d=e.data||{};if(d.type!=='warm')return;
  e.waitUntil(warm(e,d.urls).then(function(r){if(e.source)e.source.postMessage({type:'warmed',files:r.files,missed:r.missed});}));});
