// カードが飛ぶ・散る動き（重さ・回転・はね返り）の部品。これから作るカード用（完成済みの演出では使っていない）。
// cannon-es 0.20.0（MIT・版固定の jsdelivr）。始める前に全部の動きを計算して記録するので、再生中の計算はほぼ無く、
// 同じ入力なら毎回同じ動き（?t= の静止画も、同じ絵になる）。読めない時は、はね返りの無い放物線で動く。
// 単位は「札の幅＝1」。床は y＝floor の水平な面
const SRC = 'https://cdn.jsdelivr.net/npm/cannon-es@0.20.0/dist/cannon-es.js';

export const load = (ms = 6000) => Promise.race([import(SRC), new Promise((_, ng) => setTimeout(() => ng(new Error('時間切れ')), ms))])
  .catch(e => { console.warn('動きの計算の部品を使えません', e); return null; });

/**
 * lib＝load() の結果（null でもよい）、cards＝[{ pos:[x,y,z], vel:[x,y,z], spin:[x,y,z], delay: 秒, rot?: [x,y,z] }]
 * 返り値 pose(i, 秒, position, quaternion)＝i 枚目の位置と向きを書き込む（飛び出す前は false）
 */
export function bake(lib, cards, { seconds = 3, floor = 0, gravity = 18, bounce = .32, friction = .45, drag = .12, spinDrag = .18, mass = 1, size = [1, 1.45, .05] } = {}) {
  const STEP = 1 / 60, EVERY = 1, frames = Math.ceil(seconds / (STEP * EVERY)) + 1;
  const data = new Float32Array(frames * cards.length * 7);
  const write = (f, i, p, q) => data.set([p.x, p.y, p.z, q.x, q.y, q.z, q.w], (f * cards.length + i) * 7);

  if (lib) {
    const world = new lib.World({ gravity: new lib.Vec3(0, -gravity, 0), allowSleep: true });
    const card = new lib.Material('card'), table = new lib.Material('table');
    world.addContactMaterial(new lib.ContactMaterial(card, table, { restitution: bounce, friction }));
    const ground = new lib.Body({ mass: 0, material: table, shape: new lib.Plane(), collisionFilterGroup: 1, collisionFilterMask: 2 });
    ground.quaternion.setFromEuler(-Math.PI / 2, 0, 0); ground.position.set(0, floor, 0); world.addBody(ground);
    // 札どうしは当てない（薄い板どうしは暴れやすく、見た目の得が少ない）。床にだけ当てる
    const shape = new lib.Box(new lib.Vec3(size[0] / 2, size[1] / 2, size[2] / 2));
    const bodies = cards.map(c => {
      const b = new lib.Body({ mass, material: card, shape, linearDamping: drag, angularDamping: spinDrag, collisionFilterGroup: 2, collisionFilterMask: 1 });
      b.position.set(...c.pos); b.quaternion.setFromEuler(...(c.rot || [0, 0, 0])); b.velocity.set(...c.vel); b.angularVelocity.set(...c.spin);
      b.sleepSpeedLimit = .25; b.sleepTimeLimit = .25;
      return b;
    });
    let added = cards.map(() => false), n = 0;
    for (let f = 0; f < frames; f++) {
      for (let k = 0; k < (f ? EVERY : 1); k++) {
        if (f) { world.step(STEP); n++; }
        bodies.forEach((b, i) => { if (!added[i] && n * STEP >= (cards[i].delay || 0)) { added[i] = true; world.addBody(b); } });
      }
      bodies.forEach((b, i) => write(f, i, b.position, b.quaternion));
    }
  } else {
    // 予備：放物線で飛び、床の高さで止まる
    const q = (x, y, z) => { const [a, b, c] = [x / 2, y / 2, z / 2].map(Math.cos), [d, e, g] = [x / 2, y / 2, z / 2].map(Math.sin);
      return { x: d * b * c + a * e * g, y: a * e * c - d * b * g, z: a * b * g + d * e * c, w: a * b * c - d * e * g }; };
    cards.forEach((c, i) => {
      const [x, y, z] = c.pos, [vx, vy, vz] = c.vel, rest = floor + size[2] / 2;
      const land = (vy + Math.sqrt(Math.max(0, vy * vy + 2 * gravity * (y - rest)))) / gravity;
      for (let f = 0; f < frames; f++) {
        const t = Math.max(0, f * STEP * EVERY - (c.delay || 0)), s = Math.min(t, land), done = t >= land, r = c.rot || [0, 0, 0];
        write(f, i, { x: x + vx * s, y: done ? rest : y + vy * s - gravity * s * s / 2, z: z + vz * s },
          done ? q(-Math.PI / 2, 0, r[2] + c.spin[2] * land) : q(r[0] + c.spin[0] * s, r[1] + c.spin[1] * s, r[2] + c.spin[2] * s));
      }
    });
  }

  const a = new Float32Array(7);
  return {
    seconds,
    physics: !!lib,
    pose(i, t, position, quaternion) {
      if (t < (cards[i].delay || 0)) return false;
      const x = Math.min(frames - 1, Math.max(0, t / (STEP * EVERY))), f = Math.floor(x), g = Math.min(frames - 1, f + 1), k = x - f;
      const p = (f * cards.length + i) * 7, r = (g * cards.length + i) * 7;
      const sign = data[p + 3] * data[r + 3] + data[p + 4] * data[r + 4] + data[p + 5] * data[r + 5] + data[p + 6] * data[r + 6] < 0 ? -1 : 1;
      for (let j = 0; j < 7; j++) a[j] = data[p + j] * (1 - k) + data[r + j] * k * (j > 2 ? sign : 1);
      position.set(a[0], Math.max(a[1], floor + size[2] / 2), a[2]);   // 着地の瞬間に床へ少し沈むのを防ぐ
      quaternion.set(a[3], a[4], a[5], a[6]).normalize();
      return true;
    },
  };
}
