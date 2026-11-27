// 打印 MMDAnimationHelper 的 _syncDuration 后半段与 update() 主体
import { readFileSync } from 'node:fs';
const helper = readFileSync('node_modules/@takahirox/three-mmd/dist/animation/MMDAnimationHelper.js', 'utf8');
const a = helper.indexOf('max += this.configuration.afterglow');
console.log(helper.slice(a, a + 1500));
const b = helper.indexOf('    update(delta) {');
console.log('\n===== update() =====');
console.log(helper.slice(b, b + 2200));
