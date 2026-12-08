// 威力の飛び出し（演出必須事項6）：割れた・壊れた瞬間に、輪郭のぼけた立体の粒ともやが画面の手前へ飛び出してくる（必須事項13：とがった図形は使わない）
// 短い時間（0.7秒）で画面の外へ抜けるので、卓の情報が見えないままにならない
import { THREE } from './lab-3d.js';
import { softMotes } from './lab-soft.js';

/** burst(scene, {color, count, size}) → update(経過ミリ秒, 中心 {x,y}, カメラ)。経過が0〜DUR の間だけ見える */
export function burst(scene, { color = 0xcfd8ff, count = 34, size = .06 } = {}) {
  const c = new THREE.Color(color), rgb = [c.r * 1.3, c.g * 1.3, c.b * 1.3];
  const chunk = softMotes(scene, count * 4, { order: 8, additive: false }), glow = softMotes(scene, count * 2, { order: 8.1 });
  const R = i => { const v = Math.sin(i * 91.7 + 3.1) * 4373.1; return v - Math.floor(v); };
  const DUR = 700;
  chunk.mesh.visible = glow.mesh.visible = false;
  return (since, at, camera) => {
    const f = since / DUR;
    chunk.begin(); glow.begin();
    if (f > 0 && f < 1) {
      const k = 1 - (1 - f) ** 2, front = camera.position.z * .82, fade = Math.min(1, f * 6) * (1 - Math.max(0, (f - .55) / .45));
      const put = (to, i, s, a) => {
        const g = R(i) * Math.PI * 2, spread = .25 + R(i + 50) * 1.15;
        to.put(at.x + Math.cos(g) * spread * k, at.y + Math.sin(g) * spread * k * 1.2 - f * f * .25, .1 + R(i + 100) * front * k, s, rgb, a * fade);
      };
      for (let i = 0; i < count * 4; i++) put(chunk, i, size * (.15 + R(i + 23) ** 3 * .8), .7);
      for (let i = 0; i < count * 2; i++) put(glow, i + 400, size * (1 + R(i + 29) * 1.5), .08);
    }
    chunk.end(); glow.end();
  };
}
