// 激流葬（中間版：立体＋電子の質感）。電子盤の卓がある時は中間版（lab-torrent45m2.js）、無ければ今までの演出
import * as a from './lab-torrent45.js?v=20261215010000';
import * as b from './lab-torrent45m2.js?v=20270212000000';
import { battlePart } from './lab-battle45mid.js?v=20270302000000';
const pick = () => (globalThis.__fxmatApi ? b : a);
export const { build, load } = battlePart({ code: '5114', kind: 'aimed', set: true, depth: true, stay: true, mod: { get build() { return pick().build; }, get load() { return pick().load; }, get loadExt() { return pick().loadExt; } } });