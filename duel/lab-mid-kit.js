// 【中間版の共通部品（演出 12-20）】電子の質感：描く式の最後に、LEDの点の窓（丸い点とすき間）と走査線、煙のふちが点にほどける光を足す。
// 画面の座標で、その物の色と透け方に直接かける（DOMは重ねない）。点の大きさは奥行きに比例（奥は小さく、手前は大きく）。
// fmDig＝(点の大きさ[画面のpx], 入り切り, 時刻, 基準の奥行き)。土台（lab-battle45mid.js）が毎コマ入れる。真上から撮って卓の点にする時は切る。
// 暗黒界の取引（lab-dealing45m.js）と同じ式。ほかの演出の中間版（lab-○○45m.js）が使う。
import { THREE } from './lab-3d.js';
export const DIG = (globalThis.__fxDig ||= { value: new THREE.Vector4(10, 1, 0, 900) });
const WRAP = `
uniform vec4 fmDig; uniform float fmK, fmE; varying float fmW;
void main(){ fmMain0();
  if (fmDig.y > .5) { gl_FragColor.a *= fmK;
    vec2 g = gl_FragCoord.xy * (fmW / fmDig.w) / fmDig.x; vec2 f = fract(g) - .5; float dm = smoothstep(.5, .2, length(f));
    float sc = .9 + .1 * sin(g.y * 6.2832 + fmDig.z * 2.2), bd = smoothstep(.0, .03, fract(g.y * .045 - fmDig.z * .12) - .94);
    float a0 = gl_FragColor.a, ed = 1. - smoothstep(.02, .2, a0);
    gl_FragColor.a = min(1., a0 * 1.25) * mix(1., mix(.1, 1., dm), ed * .9 * fmE) * sc;
    gl_FragColor.rgb = gl_FragColor.rgb * (1.4 + bd * .25) + vec3(.45, .75, 1.3) * dm * (ed * .55 + .06) * fmE * step(.01, a0);
  } }`;
/** e＝煙のふちを点にほどける強さ（0〜1。暗い幕や渦など、薄くて広いものは小さく）。k＝全体の透け方（空のような大きな背景を、卓の点が透けて見える程度に薄く立体で残す時だけ 1 より小さく） */
export const digi = (m, k, e) => { for (const mm of [].concat(m || [])) { if (!mm || !mm.isShaderMaterial) continue; if (k != null && k < 1) { mm.transparent = true; mm.depthWrite = false; }
  if (mm.userData.digi) { if (k != null) mm.userData.fmK.value = k; if (e != null) mm.userData.fmE.value = e; continue; } mm.userData.digi = 1; mm.userData.fmK = { value: k ?? 1 }; mm.userData.fmE = { value: e ?? 1 }; const prev = mm.onBeforeCompile;
  mm.onBeforeCompile = (sh, r) => { prev && prev.call(mm, sh, r); if (!/void\s+main\s*\(\s*\)\s*\{/.test(sh.fragmentShader)) return; sh.uniforms.fmDig = DIG; sh.uniforms.fmK = mm.userData.fmK; sh.uniforms.fmE = mm.userData.fmE; sh.fragmentShader = sh.fragmentShader.replace(/void\s+main\s*\(\s*\)\s*\{/, 'void fmMain0(){') + WRAP;
    sh.vertexShader = sh.vertexShader.replace(/void\s+main\s*\(\s*\)\s*\{/, 'varying float fmW; void fmVMain0(){') + 'void main(){ fmVMain0(); fmW = gl_Position.w; }'; };
  mm.customProgramCacheKey = () => 'fmdig'; mm.needsUpdate = true; } };
