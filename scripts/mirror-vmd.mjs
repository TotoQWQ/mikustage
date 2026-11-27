// VMD 镜像变换:把舞蹈左右翻转生成一支"新"舞。
// 原理:关于 x=0 平面镜像——位置 x 取反;旋转 = 镜面共轭 → 四元数 (x,-y,-z,w),欧拉 (x,-y,-z);
//      骨骼/表情名中的 左↔右 互换;相机与灯光位置同样镜像。
// 记录尺寸(含插值段,与 mmd-parser 一致):
//   骨骼 15+4+12+16+64=111  表情 15+4+4=23  相机 4+4+12+12+24+4=40  灯光 4+12+12=28  自阴影 8
// 用法: node scripts/mirror-vmd.mjs <输入.vmd> <输出.vmd>
import { readFileSync, writeFileSync } from 'node:fs';

const [, , src, dst] = process.argv;
if (!src || !dst) {
  console.error('用法: node scripts/mirror-vmd.mjs <输入.vmd> <输出.vmd>');
  process.exit(1);
}

const buf = readFileSync(src);
const dv = new DataView(buf.buffer, buf.byteOffset, buf.byteLength);
const u32 = (o) => dv.getUint32(o, true);
const f32 = (o) => dv.getFloat32(o, true);
const setF32 = (o, v) => dv.setFloat32(o, v, true);
const len = buf.length;

// Shift-JIS 字节对:左=0x8D 0xB6,右=0x89 0x45
const LEFT = Buffer.from([0x8d, 0xb6]);
const RIGHT = Buffer.from([0x89, 0x45]);

function swapLR(nameBytes) {
  const hasL = nameBytes.indexOf(LEFT);
  const hasR = nameBytes.indexOf(RIGHT);
  if (hasL >= 0 && hasR < 0) nameBytes.set(RIGHT, hasL);
  else if (hasR >= 0 && hasL < 0) nameBytes.set(LEFT, hasR);
}

let off = 50; // 30 字节头 + 20 字节模型名

// 骨骼帧(111 字节/条)
const boneCount = u32(off); off += 4;
const boneStart = off;
for (let i = 0; i < boneCount && off + i * 111 + 111 <= len; i++) {
  const p = boneStart + i * 111;
  swapLR(buf.subarray(p, p + 15));          // 骨骼名 左↔右
  setF32(p + 19, -f32(p + 19));             // position.x 取反(15+4=19)
  setF32(p + 35, -f32(p + 35));             // quat.y 取反(19+12+4=35)
  setF32(p + 39, -f32(p + 39));             // quat.z 取反(35+4=39)
  // 47..111 为插值曲线,原样保留
}
off += boneCount * 111;
console.log(`骨骼帧 ${boneCount}`);

// 表情帧(23 字节/条)
const morphCount = u32(off); off += 4;
for (let i = 0; i < morphCount && off + i * 23 + 23 <= len; i++) {
  swapLR(buf.subarray(off + i * 23, off + i * 23 + 15)); // 表情名 左↔右
}
off += morphCount * 23;
console.log(`表情帧 ${morphCount}`);

// 相机帧(40 字节/条,旋转为欧拉角)
const camCount = u32(off); off += 4;
for (let i = 0; i < camCount && off + i * 40 + 40 <= len; i++) {
  const p = off + i * 40;
  setF32(p + 8, -f32(p + 8));               // position.x 取反(帧4+距离4=8)
  setF32(p + 24, -f32(p + 24));             // 欧拉 ry 取反(8+12+4=24)
  setF32(p + 28, -f32(p + 28));             // 欧拉 rz 取反(24+4=28)
}
off += camCount * 40;
console.log(`相机帧 ${camCount}`);

// 灯光帧(28 字节/条)
const lightCount = u32(off); off += 4;
for (let i = 0; i < lightCount && off + i * 28 + 28 <= len; i++) {
  const p = off + i * 28;
  setF32(p + 16, -f32(p + 16));             // position.x 取反(帧4+颜色12=16)
}
off += lightCount * 28;
console.log(`灯光帧 ${lightCount}`);

// 自阴影与 IK 段原样保留(镜像不改变长度与语义)
console.log(`输出: ${dst}(剩余 ${len - off} 字节原样保留)`);
writeFileSync(dst, buf);
