/* デザイン v6（見本）：絵文字を線の記号に置きかえる／記号のない所は絵文字を外す */
(function(){
  var P={ /* 線の記号（24×24） */
    home:'<path d="M3 11l9-7 9 7v9H3z"/><path d="M10 20v-5h4v5"/>',
    swords:'<path d="M4 4l10 10M4 4h4M4 4v4M20 4L10 14M20 4h-4M20 4v4M7 17l-3 3M17 17l3 3"/>',
    chart:'<path d="M4 20V4M4 20h16M8 16v-5M12 16V8M16 16v-3"/>',
    book:'<path d="M4 4h7a2 2 0 0 1 2 2v14a2 2 0 0 0-2-2H4zM20 4h-7a2 2 0 0 0-2 2"/><path d="M20 4v14h-7"/>',
    gear:'<circle cx="12" cy="12" r="3"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3M5 5l2 2M17 17l2 2M5 19l2-2M17 7l2-2"/>',
    user:'<circle cx="12" cy="8" r="4"/><path d="M4 21c0-4 4-6 8-6s8 2 8 6"/>',
    users:'<circle cx="8" cy="8" r="3"/><circle cx="17" cy="9" r="2.5"/><path d="M2 20c0-3 3-5 6-5s6 2 6 5M14 15c3 0 7 1 7 5"/>',
    trophy:'<path d="M7 4h10v5a5 5 0 0 1-10 0z"/><path d="M7 6H4a3 3 0 0 0 3 4M17 6h3a3 3 0 0 1-3 4M12 14v4M8 21h8"/>',
    calc:'<rect x="5" y="3" width="14" height="18" rx="1.5"/><path d="M8 7h8M8 12h2M14 12h2M8 16h2M14 16h2"/>',
    cpu:'<rect x="6" y="6" width="12" height="12" rx="1"/><path d="M9 2v4M15 2v4M9 18v4M15 18v4M2 9h4M2 15h4M18 9h4M18 15h4"/>',
    find:'<circle cx="10" cy="10" r="6"/><path d="M15 15l6 6"/>',
    ban:'<circle cx="12" cy="12" r="8"/><path d="M6.5 6.5l11 11"/>',
    tool:'<path d="M14 6a4 4 0 0 0 5 5l-9 9-3-3 9-9a4 4 0 0 0-2-2z"/>',
    deck:'<rect x="4" y="6" width="11" height="15" rx="1"/><path d="M8 3h11v15"/>',
    monster:'<path d="M5 20v-8a7 7 0 0 1 14 0v8l-3-2-2 2-2-2-2 2-2-2z"/><circle cx="9.5" cy="11" r="1"/><circle cx="14.5" cy="11" r="1"/>',
    wand:'<path d="M4 20L16 8M14 4v2M20 10h-2M18 6l-1.5 1.5M19 3l-1 1"/>',
    help:'<circle cx="12" cy="12" r="9"/><path d="M9.5 9a2.5 2.5 0 1 1 3.5 2.3c-.7.3-1 1-1 1.7M12 17h.01"/>',
    clip:'<rect x="5" y="4" width="14" height="17" rx="1.5"/><path d="M9 4V3h6v1M8 10h8M8 14h8M8 18h5"/>',
    news:'<rect x="3" y="5" width="18" height="14" rx="1"/><path d="M7 9h6M7 13h10M7 16h10"/>',
    crown:'<path d="M3 8l4 4 5-7 5 7 4-4-2 11H5z"/>',
    coin:'<circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="4.5"/>',
    dice:'<rect x="4" y="4" width="16" height="16" rx="3"/><circle cx="9" cy="9" r="1.2"/><circle cx="15" cy="15" r="1.2"/><circle cx="15" cy="9" r="1.2"/><circle cx="9" cy="15" r="1.2"/>',
    film:'<rect x="3" y="5" width="18" height="14" rx="1"/><path d="M7 5v14M17 5v14M3 9h4M3 15h4M17 9h4M17 15h4"/>'
  };
  var MAP={'🏠':'home','⚔️':'swords','📊':'chart','📜':'book','⚙️':'gear','👤':'user','🧑‍🤝‍🧑':'users','👥':'users','🏆':'trophy',
    '🤖':'cpu','🔎':'find','🚨':'ban','🛠️':'tool','👾':'monster','🪄':'wand','🃏':'deck','📖':'book','❓':'help','📋':'clip','📰':'news','🎬':'film','🧮':'calc','👑':'crown','🪙':'coin','🎲':'dice'};
  function svg(n){return '<svg class="ci" viewBox="0 0 24 24" aria-hidden="true">'+P[n]+'</svg>';}
  var EMO=/(?:\p{Extended_Pictographic}|\p{Regional_Indicator})(?:️|‍(?:\p{Extended_Pictographic})️?|[\u{1F3FB}-\u{1F3FF}])*\s?/gu;
  var ICON_SEL='.tabbar button .i,.tile .i,.me-links a > span,.hacc-b > span,.hb > span,.cr-ic,.srch-box > span[aria-hidden],.news-ttl';
  var SKIP='script,style,textarea,input,select,.av,.pfi-emo,.pfi-prev,.cpu-host,.card,[contenteditable]';
  function icons(root){
    (root.querySelectorAll?root:document).querySelectorAll(ICON_SEL).forEach(function(el){
      if(el.dataset.v6) return;
      var t=el.firstChild&&el.firstChild.nodeType===3?el.firstChild.nodeValue.trim():el.textContent.trim();
      var k=MAP[t]||MAP[t.replace(/️/g,'')];
      if(!k){ var m=t.match(/^\S+/); k=m&&(MAP[m[0]]||MAP[m[0].replace(/️/g,'')]); }
      el.dataset.v6=1;
      if(el.classList.contains('news-ttl')){ if(el.firstChild&&el.firstChild.nodeType===3) el.firstChild.nodeValue=''; return; }
      if(k){ el.innerHTML=svg(k); el.classList.add('ic'); }
    });
  }
  function bbIcons(){ document.querySelectorAll('.bb').forEach(function(b){ var t=b.firstChild; if(!t||t.nodeType!==3) return; var v=t.nodeValue.trim(), k=MAP[v]||MAP[v.replace(/️/g,'')]; if(!k) return; var sp=document.createElement('span'); sp.innerHTML=svg(k); t.replaceWith(sp.firstChild); }); }
  function strip(root){
    var w=document.createTreeWalker(root,NodeFilter.SHOW_TEXT,{acceptNode:function(n){
      var p=n.parentElement; if(!p||p.closest(SKIP)) return NodeFilter.FILTER_REJECT;
      EMO.lastIndex=0; return EMO.test(n.nodeValue)?NodeFilter.FILTER_ACCEPT:NodeFilter.FILTER_SKIP;}});
    var a=[],n; while((n=w.nextNode())) a.push(n);
    a.forEach(function(n){
      var nv=n.nodeValue.replace(EMO,''), p=n.parentElement;
      /* 絵文字だけのボタン等：消すと空になる時は、記号があれば記号に、なければ残す */
      if(!nv.trim()&&p&&p.textContent.trim()===n.nodeValue.trim()&&!p.querySelector('svg')){
        var k=MAP[n.nodeValue.trim()]||MAP[n.nodeValue.trim().replace(/️/g,'')];
        if(k){ var sp=document.createElement('span'); sp.innerHTML=svg(k); n.replaceWith(sp.firstChild); }
        return;
      }
      n.nodeValue=nv; });
  }
  /* 太い濃い線（前のデザインの名残り）を細い線に */
  var KEEP='.tile.big,.hacc-b,.lpc-me,.lpc-op,.sec-h,.cpu-host,.cpu-host *,.v6-tag,.av,.me-av';
  function edgeRGB(){ var d=document.createElement('i'); d.style.color='var(--edge)'; document.body.appendChild(d); var c=getComputedStyle(d).color; d.remove(); return c; }
  var DONE=new WeakSet();
  function thin(){
    var e=edgeRGB(), all=document.body.getElementsByTagName('*');
    for(var i=0;i<all.length;i++){ var el=all[i]; if(DONE.has(el)) continue; DONE.add(el); if(el.matches(KEEP)) continue;
      var cs=getComputedStyle(el);
      /* 細い文字は使わない（先輩 12-04）：本文は500以上、13px以下の小さい文字と数字・英字（Oswald）は700以上 */
      var fw=parseInt(cs.fontWeight,10)||400, fs0=parseFloat(cs.fontSize)||16, isNum=/Oswald/.test(cs.fontFamily.split(',')[0]);
      if((isNum||fs0<=13)&&fw<700) el.style.setProperty('font-weight','700'); else if(fw<500) el.style.setProperty('font-weight','500');
      if(el.classList.contains('v6-thin')){ var f0=cs.fontFamily.split(',')[0]; if(/Maru|Rounded|Fredoka/.test(f0)) el.style.setProperty('font-family',/Fredoka/.test(f0)?'var(--num)':'var(--body)'); continue; }
      var ff=cs.fontFamily.split(',')[0]; if(/Maru|Rounded|Fredoka/.test(ff)&&!el.closest('svg')) el.style.setProperty('font-family',/Fredoka/.test(ff)?'var(--num)':'var(--body)');
      if((parseFloat(cs.borderTopWidth)>=2&&cs.borderTopColor===e)||(parseFloat(cs.borderLeftWidth)>=2&&cs.borderLeftColor===e)||(parseFloat(cs.borderBottomWidth)>=2&&cs.borderBottomColor===e)) el.classList.add('v6-thin'); }
  }
  var tt=0; function thinLater(){ clearTimeout(tt); tt=setTimeout(function(){ try{ thin(); }catch(e){} },250); }
  function run(root){ try{ icons(root); bbIcons(); strip(root); }catch(e){} thinLater(); }
  window.v6Run=function(r){ try{ icons(r); strip(r); }catch(e){} };
  var busy=false;
  function later(){ if(busy) return; busy=true; requestAnimationFrame(function(){ busy=false; mo.disconnect(); run(document.body); mo.observe(document.body,{childList:true,subtree:true,characterData:true}); }); }
  var mo=new MutationObserver(later);
  function start(){
    run(document.body); mo.observe(document.body,{childList:true,subtree:true,characterData:true});
    if(/design-v6/.test(location.pathname)){ var t=document.createElement('div'); t.className='v6-tag'; t.textContent='DESIGN v6 見本'; document.body.appendChild(t); }
  }
  if(document.readyState==='loading') document.addEventListener('DOMContentLoaded',start); else start();
})();
/* 並べ方 v6：「カード規制を登録」をカードのタブへ */
(function(){
  function place(){
    var btn=document.getElementById('cr-open'),bar=document.getElementById('tabbar-in'); if(!btn||!bar) return;
    var on=bar.querySelector('[aria-current="page"]'), k=on&&on.dataset.tab;
    var hub=document.getElementById('home-hub');
    if(k==='cards'){
      var first=[].filter.call(document.querySelectorAll('.wrap > section[id]'),function(s){return !s.classList.contains('rt-off')&&!s.hidden&&s.id!=='home-hub';})[0];
      if(first&&btn.nextElementSibling!==first){ first.insertAdjacentElement('beforebegin',btn); btn.classList.add('v6-moved'); }
    }else if(hub&&btn.parentElement!==hub){ hub.appendChild(btn); btn.classList.remove('v6-moved'); }
  }
  function start(){ var bar=document.getElementById('tabbar-in'); if(!bar) return; place();
    new MutationObserver(place).observe(bar,{attributes:true,subtree:true,attributeFilter:['aria-current']}); }
  if(document.readyState==='loading') document.addEventListener('DOMContentLoaded',start); else start();
})();
/* ロゴ：MASTER RULE CLASSIC（清書は design/logo3.html と同じ形） */
(function(){
  function put(){
    var h=document.querySelector('.mrc-logo .mrc-w'); if(!h||h.dataset.v6) return; h.dataset.v6=1;
    h.innerHTML="<svg viewBox=\"-3 -5 432 78\" width=\"100%\" style=\"max-width:340px;display:block\" aria-hidden=\"true\"><defs><clipPath id=\"mrc-cut\"><rect x=\"-5\" y=\"-10\" width=\"450\" height=\"35.3\"/><rect x=\"-5\" y=\"27.5\" width=\"450\" height=\"50\"/></clipPath></defs><polygon points=\"7,12 13,12 6,40 0,40\" style=\"fill:var(--ink)\"/><polygon points=\"17,12 23,12 16,40 10,40\" style=\"fill:var(--sig)\"/><g clip-path=\"url(#mrc-cut)\"><g transform=\"matrix(1 0 -0.2126 1 8.5 0)\" font-family=\"Oswald\" font-weight=\"700\" font-style=\"normal\" font-size=\"34\" letter-spacing=\"3\"><text x=\"30\" y=\"40\" style=\"fill:var(--ink)\" textLength=\"223\" lengthAdjust=\"spacing\">MASTER RULE</text><text x=\"269\" y=\"40\" style=\"fill:var(--sig)\" textLength=\"137\" lengthAdjust=\"spacing\">CLASSIC</text></g></g><line x1=\"30\" y1=\"50.5\" x2=\"406\" y2=\"50.5\" style=\"stroke:var(--ink)\" stroke-opacity=\".55\" stroke-width=\".8\"/><text x=\"30\" y=\"64\" font-family=\"Zen Kaku Gothic New\" font-style=\"normal\" font-weight=\"900\" font-size=\"10\" letter-spacing=\"3\" style=\"fill:var(--muted)\">独自環境ルール</text><text x=\"406\" y=\"64\" text-anchor=\"end\" font-family=\"Oswald\" font-style=\"normal\" font-weight=\"700\" font-size=\"10\" letter-spacing=\"2.5\" style=\"fill:var(--muted)\">SINCE 2008.03</text></svg>";;
  }
  if(document.readyState==='loading') document.addEventListener('DOMContentLoaded',put); else put();
})();
/* CPU対戦の卓（Shadow DOM の中）：まわりの部品だけ v6 の見た目に。カードの絵と3D演出は触らない */
(function(){
  var CSS=[
    ':host{--d-accent:var(--sig)!important;--d-accent-ink:#fff!important;--d-me:var(--sig)!important;--d-opp:var(--obelisk)!important;--d-edge:var(--line)!important;--d-display:var(--display)!important;--d-body:var(--body)!important;--d-num:var(--num)!important}',
    '.btn,.su-deck,.box,.pstrip,button:not(.card){border-width:1px!important;box-shadow:none!important;font-family:var(--body)}',
    '.btn{border-radius:12px!important;box-shadow:0 2px 0 rgba(15,27,51,.18),0 6px 14px -3px rgba(15,27,51,.45)!important}',
    '.btn:active{transform:translateY(2px);box-shadow:0 1px 3px rgba(15,27,51,.35)!important}',
    '.btn.primary{background:var(--sig)!important;color:#fff!important;border-color:var(--sig)!important}',
    '.su-deck{border:1px solid var(--line)!important;border-radius:6px!important;background:var(--surface)!important}',
    '.su-deck.on{border:2px solid var(--sig)!important;background:color-mix(in srgb,var(--sig) 8%,var(--surface))!important}',
    '.box{border:1px solid var(--line)!important;border-radius:8px!important;box-shadow:0 20px 50px -20px rgba(15,27,51,.5)!important}',
    '.pstrip{border:1px solid var(--line)!important;border-radius:6px!important}',
    '.pstrip.me{border-left:4px solid var(--sig)!important}.pstrip.opp{border-left:4px solid var(--obelisk)!important}',
    '.lp{font-family:var(--num)!important;font-weight:700!important}',
    'svg.ci{width:1em;height:1em;stroke:currentColor;fill:none;stroke-width:2;stroke-linecap:round;stroke-linejoin:round;display:inline-block;vertical-align:-.12em}'
  ].join('\n');
  function inject(){ var h=document.querySelector('.cpu-host'); var r=h&&h.shadowRoot; if(!r||r.querySelector('style[data-v6]')) return;
    var st=document.createElement('style'); st.setAttribute('data-v6',''); st.textContent=CSS; r.appendChild(st); }
  setInterval(function(){ inject(); var h=document.querySelector('.cpu-host'); if(h&&h.shadowRoot&&window.v6Run&&!h.hidden) window.v6Run(h.shadowRoot); },1000);
})();
/* ルールの読みもの：横に流れるボタンのかわりに「番号つきの目次」 */
(function(){
  var btn,sheet;
  function build(){
    if(btn) return;
    btn=document.createElement('button'); btn.type='button'; btn.className='v6-toc-btn';
    sheet=document.createElement('div'); sheet.className='v6-toc'; sheet.hidden=true;
    sheet.innerHTML='<div class="v6-toc-in" role="dialog" aria-label="ルールの目次"><div class="v6-toc-h"><b>ルールの目次</b><button type="button" class="v6-toc-x" aria-label="閉じる">×</button></div><ol></ol></div>';
    document.body.appendChild(sheet);
    btn.addEventListener('click',function(){ fill(); sheet.hidden=false; });
    sheet.addEventListener('click',function(e){ if(e.target===sheet||e.target.closest('.v6-toc-x')) sheet.hidden=true; });
  }
  function links(){ return [].slice.call(document.querySelectorAll('#toc a')); }
  function fill(){ var ol=sheet.querySelector('ol'); ol.innerHTML='';
    links().forEach(function(a,i){ var li=document.createElement('li'); var b=document.createElement('button'); b.type='button';
      b.innerHTML='<span class="n">'+String(i+1).padStart(2,'0')+'</span><span class="t"></span>'; b.querySelector('.t').textContent=a.textContent.trim();
      if(a.classList.contains('on')) b.className='on';
      b.addEventListener('click',function(){ sheet.hidden=true; a.click(); }); li.appendChild(b); ol.appendChild(li); }); }
  function update(){
    var on=document.querySelector('#tabbar-in [aria-current="page"]'), rules=on&&on.dataset.tab==='rules';
    document.body.classList.toggle('v6-rules',!!rules); build();
    if(!rules){ btn.remove(); sheet.hidden=true; return; }
    var ls=links(), cur=ls.findIndex(function(a){return a.classList.contains('on');});
    btn.innerHTML='<span class="n">'+String(cur+1).padStart(2,'0')+' / '+String(ls.length).padStart(2,'0')+'</span><span class="t"></span><span class="m">目次</span>';
    btn.querySelector('.t').textContent=cur>=0?ls[cur].textContent.trim():'';
    var bar=document.querySelector('.tabbar'); if(bar&&btn.parentElement!==bar) bar.insertBefore(btn,bar.firstChild);
  }
  function start(){ var bar=document.getElementById('tabbar-in'), toc=document.getElementById('toc'); if(!bar) return; update();
    new MutationObserver(update).observe(bar,{attributes:true,subtree:true,attributeFilter:['aria-current']});
    if(toc) new MutationObserver(update).observe(toc,{childList:true,subtree:true,attributes:true,attributeFilter:['class']}); }
  if(document.readyState==='loading') document.addEventListener('DOMContentLoaded',start); else start();
})();
