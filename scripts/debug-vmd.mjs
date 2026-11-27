// 对比各舞蹈 VMD 的 IK 轨道(足部 IK 目标是否适配当前模型)
import { readFileSync } from 'node:fs';
import { Parser } from 'mmd-parser';

const parser = new Parser();
for (const f of process.argv.slice(2)) {
  const buf = readFileSync(f);
  const vmd = parser.parseVmd(buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength));
  const iks = vmd.iks || [];
  console.log(`\n=== ${f} ===`);
  console.log('骨骼帧:', vmd.motions.length, '| IK帧:', iks.length);
  if (iks.length) {
    const names = new Map();
    for (const ikf of iks) {
      for (const ik of ikf.iks || []) {
        names.set(ik.name, (names.get(ik.name) || 0) + 1);
      }
    }
    console.log('涉及 IK 骨骼:', [...names.entries()].map(([n, c]) => `${n}(${c})`).join(', '));
    const sample = iks[Math.floor(iks.length / 2)];
    const firstIk = sample.iks?.[0];
    if (firstIk) console.log('中部采样:', sample.frameNum, '帧 →', firstIk.name, 'pos:', firstIk.position?.map(n => +n.toFixed(2)).join(','));
  } else {
    console.log('无 IK 轨道(腿部直接用骨骼旋转)');
  }
}
