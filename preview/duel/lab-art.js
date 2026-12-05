// 札の絵の見本（試作版だけ）。札は本番の演出の札（fx.js の cardImg）をそのまま細かい画素で描き、絵の欄だけを差し替える。
// 絵はこのファイルのシェーダーで端末の画素そのままに描く抽象画。公式の画像は取得も参照もしない（色の印象は一般に知られるもの）
const FX = new URL('./fx.js', import.meta.url).href;
// 色と割合は、公式カードデータベースの絵を目で見た印象（目安）。画素は拾っていない。[名前, 色, ％]
const ARTS = {
  'ハーピィの羽根帚': [0, [['すみれ色', '#7650a6', 60], ['灰がかった薄緑', '#a6c2b6', 27], ['藤色', '#c6a6de', 8], ['赤茶', '#9c5660', 5]]],
  '聖なるバリア －ミラーフォース－': [1, [['青', '#2452d6', 40], ['水色', '#72ccf4', 20], ['白', '#f4fbff', 30], ['赤', '#e4506c', 10]]],
  '死者蘇生': [2, [['空色', '#2e90d8', 40], ['青緑', '#2c9a7c', 15], ['淡い水色', '#a6e2f8', 15], ['白', '#ffffff', 30]]],
  'ブラック・ホール': [3, [['黒', '#030507', 60], ['深い青緑', '#0f3c44', 25], ['灰青緑', '#538488', 10], ['白', '#d8ecec', 5]]],
  'ブラック・マジシャン': [4, [['濃い青', '#233a82', 25], ['黒紫', '#170f34', 15], ['紫', '#69389c', 30], ['黄緑がかった緑', '#8ed486', 30]]],
};

const FS = `precision highp float;
uniform vec2 res; uniform int kind; uniform vec3 a,b,c,d;
float hash(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);}
float fbm(vec2 p){float s=0.,w=.5;for(int i=0;i<6;i++){s+=w*noise(p);p=mat2(1.6,1.2,-1.2,1.6)*p;w*=.5;}return s;}
/* 細かい光の粒：升目ごとに1つ、ぼんやりした丸 */
float dust(vec2 p,float n,float keep){vec2 g=p*n,i=floor(g),f=fract(g)-.5;vec2 o=vec2(hash(i),hash(i+7.3))-.5;float h=hash(i+3.1);
  return h>keep?smoothstep(.22,0.,length(f-o*.6))*(h-keep)/(1.-keep):0.;}
mat2 rot(float t){return mat2(cos(t),-sin(t),sin(t),cos(t));}
void main(){
  vec2 uv=gl_FragCoord.xy/res; vec2 p=uv-.5; vec3 col=vec3(0);
  if(kind==0){ /* 風に流れる細い毛の束：大きくしなる帯と、その上の細かい筋 */
    vec2 q=rot(-.7)*p; q.y+=.22*sin(q.x*3.6+.6)+.10*fbm(q*3.);
    float n=fbm(vec2(q.x*1.6,q.y*5.));
    col=mix(b*.8,b*1.08,smoothstep(.2,.7,fbm(p*3.+4.)));
    float band=exp(-pow((q.y-.02)*8.5,2.))+.5*exp(-pow((q.y+.34)*14.,2.))+.25*exp(-pow((q.y-.36)*16.,2.));
    col=mix(col,a,clamp(band*(.7+n),0.,1.));
    float hair=pow(noise(vec2(q.x*5.+n*3.,q.y*85.+q.x*38.*sign(q.y-.02))),4.);
    col+=mix(a,vec3(1),.3)*hair*band*.9;
    float line=pow(max(0.,1.-abs(fbm(vec2(q.x*2.,q.y*9.))-.5)*7.),3.);
    col=mix(col,d,smoothstep(.55,.8,fbm(p*4.+11.))*smoothstep(.15,.45,-p.y-p.x*.5)*.85);
    col=mix(col,c*1.15,line*(1.-clamp(band*1.3,0.,1.))*.85);
    col+=vec3(.9,.97,.95)*exp(-pow((q.y-.02)*34.,2.))*smoothstep(.55,-.25,q.x)*.55;
    col+=c*dust(uv,26.,.72)*1.6+vec3(1)*dust(uv+.37,60.,.86)*.9;
  } else if(kind==1){ /* 光を返す水面のような幕：重なる波紋と放射の光 */
    vec2 o=p-vec2(-.12,-.08); float r=length(o),t=atan(o.y,o.x); vec2 w=vec2(fbm(p*3.),fbm(p*3.+5.2));
    col=mix(c*.9,mix(b,a,smoothstep(.12,.42,r)),smoothstep(0.,.2,r));
    col=mix(col,a*.35,smoothstep(.4,.85,r));
    col=mix(col,d,smoothstep(.45,.75,fbm(p*2.2+w*2.))*smoothstep(.08,.4,r)*.85);
    float ray=pow(noise(vec2(t*14.,1.3))*noise(vec2(t*37.,7.)),1.5)*2.4;
    col+=mix(b,c,.5)*ray*smoothstep(.05,.2,r)*exp(-r*1.6);
    float rip=pow(.5+.5*sin((r+.07*w.x)*52.),14.)+.6*pow(.5+.5*sin((length(p-vec2(.34,.28))+.07*w.y)*44.),14.);
    col+=c*rip*.34;
    float caust=pow(max(0.,1.-abs(fbm(p*5.+w*3.)-.5)*9.),4.); col+=b*caust*.55;
    col+=c*exp(-r*r*70.)*1.2+c*dust(uv,34.,.82)*1.3;
  } else if(kind==2){ /* 下から立ちのぼる光の流れ */
    vec2 q=p; q.x+=.09*sin(q.y*7.+1.)+.12*(fbm(vec2(p.x*3.,p.y*2.))-.5)-.06;
    col=mix(a*.7,a,smoothstep(-.5,.5,p.y+fbm(p*4.)*.4));
    float core=exp(-q.x*q.x*46.),wide=exp(-q.x*q.x*9.);
    float st=fbm(vec2(q.x*26.,q.y*3.-q.x*q.x*20.));
    col=mix(col,c,clamp(wide*smoothstep(.35,.75,st)*(1.2-uv.y*.7),0.,1.));
    col=mix(col,b,clamp(core*(.4+st*.8)+wide*pow(noise(vec2(q.x*60.,q.y*5.)),5.)*1.8,0.,1.));
    col+=d*exp(-q.x*q.x*420.)*(.5+.6*fbm(vec2(q.y*8.,2.)));
    vec2 h=p-vec2(.04,.13); float hr=length(h);
    col+=d*exp(-hr*hr*55.)*.85;
    col=mix(col,c,smoothstep(.45,.75,fbm(p*3.+vec2(4.,1.)))*.55);
    col+=b*dust(vec2(uv.x,uv.y*.45),30.,.74)*1.7+d*dust(uv+.21,64.,.88);
  } else if(kind==3){ /* 渦を巻いて吸い込まれる光 */
    vec2 o=rot(.35)*(p-vec2(.02,.01)); o.y*=1.28; float r=length(o),t=atan(o.y,o.x);
    float s=t+log(r+.02)*3.4; vec2 k=vec2(cos(s),sin(s));
    float arm=fbm(k*2.2+vec2(r*5.,0.)),fine=pow(noise(k*13.+vec2(r*22.,3.)),3.);
    col=mix(a,b,smoothstep(.35,.7,arm)*smoothstep(.1,.3,r));
    col=mix(col,c,smoothstep(.5,.8,fbm(k*3.5+7.+r*3.))*smoothstep(.14,.4,r)*.9);
    col+=d*fine*exp(-pow((r-.25)*4.5,2.))*.8;
    col+=mix(d,vec3(1),.5)*exp(-pow((r-.145)*30.,2.))*(.55+.7*noise(k*5.));
    col*=smoothstep(.085,.15,r);
    col+=d*dust(uv,40.,.84)*smoothstep(.2,.42,r)+vec3(1)*dust(uv+.5,75.,.92)*smoothstep(.16,.3,r);
  } else { /* 斜めに巻き上がる魔力の帯と稲光の筋 */
    vec2 w=vec2(fbm(p*2.4+1.7),fbm(p*2.4+8.9))-.5; vec2 q=rot(.85)*(p+w*.55);
    col=mix(b*.5,a,smoothstep(.3,.75,fbm(p*2.+w*3.)));
    float rib=exp(-pow((q.y-.12*sin(q.x*6.))*7.,2.));
    col=mix(col,c,clamp(rib*(.4+fbm(vec2(q.x*3.,q.y*16.))),0.,1.));
    col+=c*pow(noise(vec2(q.x*4.,q.y*70.)),5.)*rib*1.8;
    float bolt=abs(q.y-.12*sin(q.x*6.)-.2*(fbm(vec2(q.x*9.,3.))-.5));
    col+=d*(.0042/(bolt+.004))*smoothstep(.55,.1,abs(q.x))*.8;
    col=mix(col,d*.8,smoothstep(.3,.68,fbm(p*3.4+w*2.+2.))*smoothstep(.72,.12,length(p-vec2(.14,.1)))*.9);
    vec2 m=p-vec2(.18,.2); float mr=length(m),mt=atan(m.y,m.x);
    col+=d*exp(-pow((mr-.16)*80.,2.))*(.35+.5*noise(vec2(mt*6.,1.)))+d*exp(-pow((mr-.125)*120.,2.))*step(.4,fract(mt*5.1))*.55;
    col+=mix(d,vec3(1),.6)*exp(-mr*mr*260.)+d*dust(uv,32.,.8)*1.4+vec3(1)*dust(uv+.13,70.,.9)*.8;
  }
  col*=1.-.55*smoothstep(.28,.74,length(p));
  col=col/(1.+max(col-.85,0.)*.7);
  col+=(hash(gl_FragCoord.xy)-.5)*.018;
  gl_FragColor=vec4(col,1.);
}`;

let gl, loc;
const glc = document.createElement('canvas');
function paint(kind, pal, size) {
  if (!gl) {
    gl = glc.getContext('webgl', { preserveDrawingBuffer: true, antialias: false }); if (!gl) throw new Error('この端末では絵を描けません');
    const pr = gl.createProgram();
    for (const [type, src] of [[gl.VERTEX_SHADER, 'attribute vec2 p;void main(){gl_Position=vec4(p,0,1);}'], [gl.FRAGMENT_SHADER, FS]]) {
      const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
      gl.attachShader(pr, s);
    }
    gl.linkProgram(pr); gl.useProgram(pr);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    loc = n => gl.getUniformLocation(pr, n);
  }
  // 大きめに描いてから縮める（細い線がちらつかない）
  const n = Math.min(2048, size * 2); glc.width = glc.height = n; gl.viewport(0, 0, n, n);
  gl.uniform2f(loc('res'), n, n); gl.uniform1i(loc('kind'), kind);
  // 羽根帚だけは、束の色（2番目）を a、地の色（1番目）を b で使う
  (kind ? ['a', 'b', 'c', 'd'] : ['b', 'a', 'c', 'd']).forEach((u, i) => { const h = (pal[i] || pal[0])[1]; gl.uniform3f(loc(u), ...[1, 3, 5].map(k => parseInt(h.slice(k, k + 2), 16) / 255)); });
  gl.drawArrays(gl.TRIANGLES, 0, 3);
  return glc;
}

/** 本番の cardImg を、そのまま k 倍の画素で描かせる（呼んでいる間だけ、作るキャンバスを大きくする） */
function cardAt(cardImg, d, k) {
  const make = document.createElement;
  document.createElement = function (tag, o) {
    const el = make.call(document, tag, o);
    if (tag !== 'canvas') return el;
    const W = Object.getOwnPropertyDescriptor(HTMLCanvasElement.prototype, 'width'), H = Object.getOwnPropertyDescriptor(HTMLCanvasElement.prototype, 'height'), get = el.getContext.bind(el);
    Object.defineProperty(el, 'width', { configurable: true, get: () => W.get.call(el), set: v => W.set.call(el, Math.round(v * k)) });
    Object.defineProperty(el, 'height', { configurable: true, get: () => H.get.call(el), set: v => H.set.call(el, Math.round(v * k)) });
    el.getContext = (...a) => { const x = get(...a); x.scale(k, k); el.getContext = get; return x; };
    return el;
  };
  try { return cardImg(d); } finally { document.createElement = make; }
}

let withStars = false;
(async () => {
  const main = document.getElementById('main'), btn = document.getElementById('stars');
  try {
    const [{ CARD_POOL }, { cardImg }] = await Promise.all([import('./data/cardpool.js'), import(FX)]);
    await Promise.all(["700 20px 'M PLUS Rounded 1c'", "700 20px 'Zen Maru Gothic'", '600 20px Fredoka'].map(f => document.fonts.load(f, Object.keys(ARTS).join('通常魔法罠闇0123456789/')).catch(() => {})));
    const dpr = Math.min(3, window.devicePixelRatio || 1);
    const list = Object.entries(ARTS).map(([name, [kind, pal]]) => { const d = Object.values(CARD_POOL).find(c => c.name === name); if (!d) throw new Error('カードがありません：' + name); return { d, kind, pal }; });
    /** w＝画面での幅 */
    const card = ({ d, kind, pal, art }, w) => {
      const k = w * dpr / 234, o = cardAt(cardImg, d, k), x = o.getContext('2d');
      x.setTransform(o.width / 78, 0, 0, o.height / 114, 0, 0); x.imageSmoothingQuality = 'high';
      // 絵の欄（fx.js と同じ位置と大きさ）。枠線とつやも同じに引き直す
      const aW = 78 * .76, aX = (78 - aW) / 2, aY = 114 * .2;
      x.imageSmoothingEnabled = true;
      x.drawImage(art || paint(kind, pal, Math.round(aW * o.width / 78)), aX, aY, aW, aW);
      const g = x.createLinearGradient(aX, aY, aX + aW, aY + aW * .7); g.addColorStop(.35, 'rgba(255,255,255,0)'); g.addColorStop(.47, 'rgba(255,255,255,.14)'); g.addColorStop(.58, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(aX, aY, aW, aW);
      x.lineWidth = 1.2; x.strokeStyle = 'rgba(0,0,0,.5)'; x.strokeRect(aX, aY, aW, aW); x.lineWidth = .7; x.strokeStyle = 'rgba(255,255,255,.35)'; x.strokeRect(aX + 1.2, aY + 1.2, aW - 2.4, aW - 2.4);
      if (withStars && d.kind === 'monster') {
        // 案：Bには星の段がないので、絵の上端に重ねる
        const n = Math.min(12, d.level || 0), step = Math.min(6.6, (aW - 4) / n);
        x.font = `700 ${step * 1.15}px sans-serif`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.lineJoin = 'round'; x.lineWidth = 1.4; x.strokeStyle = '#3a1503'; x.fillStyle = '#ffcc3a';
        for (let i = 0; i < n; i++) { const cx = aX + aW - 2 - step / 2 - i * step; x.strokeText('★', cx, aY + 5.2); x.fillText('★', cx, aY + 5.2); }
      }
      o.style.width = w + 'px'; o.style.height = w * 114 / 78 + 'px';
      return o;
    };
    const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text) e.textContent = text; return e; };
    let shots = null, failed = '';
    try { shots = (await import('./lab-art3d.js?v=20261205194846')).harpieArts(1024); } catch (e) { failed = e.message; console.error(e); }
    const draw = () => {
      main.textContent = '';
      const mat = el('div', 'mat'), row = el('div'); for (const c of list) row.appendChild(card(c, 54)); mat.appendChild(row);
      const hand = el('div', 'hand'); list.forEach((c, i) => { const k = card(c, 96); k.style.transform = `rotate(${(i - 2) * 6}deg) translateY(${Math.abs(i - 2) * 7}px)`; hand.appendChild(k); });
      if (shots) {
        main.append(el('h2', '', 'ハーピィ：演出の素材で描いた絵（3案）'));
        const harpie = list.find(c => c.d.name === 'ハーピィの羽根帚'), three = shots.map(s => ({ d: harpie.d, art: s.canvas, name: s.name }));
        for (const c of three) { const b = el('div', 'big'); b.append(el('b', '', c.name), card(c, 300)); main.appendChild(b); }
        const h3 = el('div', 'hand'); three.forEach((c, i) => { const k = card(c, 112); k.style.transform = `rotate(${(i - 1) * 7}deg)`; h3.appendChild(k); });
        const m3 = el('div', 'mat'), r3 = el('div'); r3.style.gridTemplateColumns = 'repeat(3,54px)'; for (const c of three) r3.appendChild(card(c, 54)); m3.appendChild(r3);
        main.append(el('h2', '', '3案の手札の大きさ'), h3, el('h2', '', '3案の盤の大きさ'), m3);
      } else if (failed) main.append(el('p', '', '3Dの絵を描けませんでした：' + failed));
      main.append(el('h2', '', '大きい表示と、使った色'));
      for (const c of list) {
        const b = el('div', 'big'), chips = el('div', 'chips');
        for (const [name, col, pct] of c.pal) { const s = el('span'), i = el('i'); i.style.background = col; s.append(i, `${name} 約${pct}％`); chips.appendChild(s); }
        b.append(card(c, 300), chips); main.appendChild(b);
      }
      main.append(el('h2', '', '手札の大きさ'), hand, el('h2', '', '盤の大きさ'), mat);
    };
    btn.onclick = () => { withStars = !withStars; btn.textContent = '星を足す案：' + (withStars ? '入' : '切'); btn.classList.toggle('on', withStars); draw(); };
    draw();
  } catch (e) { main.textContent = '表示できませんでした：' + e.message; console.error(e); }
})();
