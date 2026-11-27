// 用 mmd-parser 官方解析器检查 PMD 模型的骨骼与 morph(调试用)
import { readFileSync } from 'node:fs';
import { Parser } from 'mmd-parser';

const buf = readFileSync(new URL('../public/assets/mmd/miku/miku_v2.pmd', import.meta.url));
const parser = new Parser();
const pmd = parser.parsePmd(buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength));

console.log('模型名:', pmd.metadata.modelName || pmd.metadata.model_name || '(未知)');
console.log('骨骼数:', pmd.bones.length);
console.log('骨骼:', pmd.bones.map(b => b.name).join(', '));
console.log('morph数:', pmd.morphs.length);
console.log('morph:', pmd.morphs.map(m => `${m.name}(type${m.type})`).join(', '));
console.log('IK数:', pmd.metadata.ikCount, '刚体数:', pmd.metadata.rigidBodyCount);

// 包围盒(判断脚底/头顶的实际高度,舞台地板要对齐到脚底)
const lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity];
for (const v of pmd.vertices) {
  for (let k = 0; k < 3; k++) {
    const c = v.position[k];
    if (c < lo[k]) lo[k] = c;
    if (c > hi[k]) hi[k] = c;
  }
}
console.log('包围盒 min:', lo.map(n => n.toFixed(2)).join(', '), ' max:', hi.map(n => n.toFixed(2)).join(', '));
for (const n of ['センター', '上半身', '下半身', '首', '頭', '左足首', '右足首']) {
  const b = pmd.bones.find(x => x.name === n);
  console.log(`骨骼 ${n}: ${b ? b.position.map(c => c.toFixed(2)).join(', ') + '  parent=' + pmd.bones[b.parentIndex]?.name : '无'}`);
}
