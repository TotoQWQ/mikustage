// 用 mmd-parser 解析 VMD,输出真实结构
import { readFileSync } from 'node:fs';
import { Parser } from 'mmd-parser';

const buf = readFileSync(process.argv[2]);
const parser = new Parser();
const vmd = parser.parseVmd(buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength));

console.log('全部键:', Object.keys(vmd).join(', '));
for (const k of Object.keys(vmd)) {
  if (Array.isArray(vmd[k])) console.log(`${k}: ${vmd[k].length} 条`);
}
const cam = vmd.cameras?.[0];
if (cam) {
  console.log('相机首帧:', JSON.stringify({
    frame: cam.frameNum, distance: cam.distance,
    pos: cam.position?.map(n => +n.toFixed(1)),
    rot: cam.rotation?.map(n => +n.toFixed(2))
  }));
}
