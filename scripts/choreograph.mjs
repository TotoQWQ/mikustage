// 程序化编舞生成器:按 BPM/曲风/时长 生成 MMD 舞蹈 VMD
// 用法: node scripts/choreograph.mjs <BPM> <时长秒> <风格> <输出.vmd>
// 风格: playful | cute | energetic | gentle | emotional | bright | cool
//
// 分层动作模型(全部按节拍网格驱动):
//   bounce  双膝弯曲+身体下沉(每拍)      | groove  重心左右移动(每 2 拍)
//   twist   上半身左右拧转(每 4 拍)      | head    点头/歪头(每小节)
//   arms    手臂姿态短语库(每 8 拍换)     | spin    每 32 拍原地转一圈(可选)
// 每拍输出 2 个关键帧(拍点+半拍),骨骼名均为 Lat 式 miku_v2 实测存在。
import { readFileSync, writeFileSync } from 'node:fs';

const [bpmArg, durArg, styleArg, dst] = process.argv.slice(2);
if (!bpmArg || !durArg || !styleArg || !dst) {
  console.error('用法: node scripts/choreograph.mjs <BPM> <时长秒> <风格> <输出.vmd>');
  process.exit(1);
}
const BPM = parseFloat(bpmArg);
const DUR = parseFloat(durArg);
const STYLE = styleArg;

// ---- 风格参数 ----
const STYLES = {
  playful:   { knee: 0.44, drop: 1.7, sway: 2.4, twist: 0.17, arm: 1.65, spin: true,  nod: 0.24 },
  cute:      { knee: 0.30, drop: 1.1, sway: 1.5, twist: 0.12, arm: 1.15, spin: false, nod: 0.18 },
  energetic: { knee: 0.50, drop: 2.0, sway: 2.8, twist: 0.20, arm: 1.9,  spin: true,  nod: 0.26 },
  gentle:    { knee: 0.16, drop: 0.6, sway: 1.2, twist: 0.07, arm: 0.7,  spin: false, nod: 0.10 },
  emotional: { knee: 0.24, drop: 0.85, sway: 1.5, twist: 0.10, arm: 1.0, spin: false, nod: 0.13 },
  bright:    { knee: 0.40, drop: 1.5, sway: 2.2, twist: 0.16, arm: 1.5,  spin: false, nod: 0.21 },
  cool:      { knee: 0.22, drop: 1.0, sway: 1.7, twist: 0.09, arm: 0.95, spin: true,  nod: 0.12 }
};
const P = STYLES[STYLE] || STYLES.playful;

// ---- 节拍网格 ----
const FPS = 30;
const spb = 60 / BPM;                 // 每拍秒数
const totalFrames = Math.floor(DUR * FPS);
const totalBeats = Math.floor((DUR / spb) * 2) / 2;   // 半拍分辨率
const frameOf = (beat) => Math.round(beat * spb * FPS);

// 键帧存储: boneName → Map(frame → {pos?, quat?})
const bones = new Map();
const setRot = (name, frame, rx, ry, rz) => {
  if (!bones.has(name)) bones.set(name, new Map());
  const cur = bones.get(name).get(frame) || { pos: [0, 0, 0] };
  bones.get(name).set(frame, { rot: [rx, ry, rz], pos: cur.pos });
};
const setPos = (name, frame, x, y, z) => {
  if (!bones.has(name)) bones.set(name, new Map());
  const cur = bones.get(name).get(frame) || { rot: [0, 0, 0], pos: [0, 0, 0] };
  bones.get(name).set(frame, {
    rot: cur.rot,
    pos: [x ?? cur.pos[0], y ?? cur.pos[1], z ?? cur.pos[2]]
  });
};

// 缓动:拍点处最大,半拍回落(sine 半周期)
const pulse = (beatPhase) => Math.sin(Math.PI * (beatPhase % 1));   // 每拍 0→1→0
const slow = (beat, beats) => (0.5 - 0.5 * Math.cos(Math.PI * (beat % beats) / beats));

// ---- 分层生成(半拍步进) ----
for (let b = 0; b < totalBeats; b += 0.5) {
  const frame = frameOf(b);
  const beatPulse = pulse(b);              // 本拍内的弹跳包络
  const isDown = Number.isInteger(b);      // 整拍

  // --- 1. bounce:双膝弯曲 + センター下沉 ---
  const knee = P.knee * (0.55 + 0.45 * beatPulse) * (isDown ? 1 : 0.75);
  setRot('左ひざ', frame, knee, 0, 0);
  setRot('右ひざ', frame, knee, 0, 0);
  setRot('左足', frame, -knee * 0.45, 0, 0);
  setRot('右足', frame, -knee * 0.45, 0, 0);
  setPos('センター', frame, 0, -P.drop * 0.22 * (0.5 + 0.5 * beatPulse), 0);

  // --- 2. groove:重心左右移动(每 2 拍换边) ---
  const side = (Math.floor(b / 2) % 2 === 0) ? 1 : -1;
  const gv = slow(b, 2) * side;
  setPos('センター', frame, P.sway * 0.5 * gv * 0.3, undefined, 0);
  setRot('下半身', frame, 0, 0, -P.sway * 0.06 * gv);

  // --- 3. twist:上半身拧转(每 4 拍方向交替) ---
  const twDir = (Math.floor(b / 4) % 2 === 0) ? 1 : -1;
  const tw = slow(b, 4) * twDir;
  setRot('上半身', frame, 0.03 + P.nod * 0.1, P.twist * tw, P.sway * 0.03 * gv);

  // --- 4. head:整拍点头 + 每 8 拍歪头 ---
  const nod = isDown ? P.nod * beatPulse : 0;
  const tilt8 = (Math.floor(b / 8) % 2 === 0 ? 1 : -1) * (slow(b, 8) * P.nod * 0.5);
  setRot('首', frame, nod * 0.5, 0, tilt8 * 0.6);
  setRot('頭', frame, nod, 0, tilt8);

  // --- 5. arms:每 8 拍从短语库换一组手臂姿态,拍内摆动 ---
  const phrase = Math.floor(b / 8) % 4;
  const armSwing = P.arm * (0.35 + 0.4 * slow(b, 4));
  // MMD 腕 Z:左臂负值=抬起外展,右臂正值=抬起外展(镜像)
  let lArmZ = -0.55 * armSwing, rArmZ = 0.55 * armSwing, lArmX = 0.1, rArmX = 0.1;
  let lElb = -0.5, rElb = -0.5;
  if (phrase === 1) { lArmZ = -0.35 * P.arm; rArmZ = 1.35 * P.arm; lElb = -0.15; rElb = -1.0; } // 右手上左手下
  if (phrase === 2) { lArmZ = -1.35 * P.arm; rArmZ = 0.35 * P.arm; lElb = -1.0; rElb = -0.15; } // 左手上
  if (phrase === 3) { lArmZ = -1.25 * P.arm * (0.6 + 0.4 * beatPulse); rArmZ = 1.25 * P.arm * (0.6 + 0.4 * beatPulse); lElb = rElb = -0.6; } // 双臂开合
  const beatLift = isDown ? 0.25 * beatPulse : 0;
  setRot('左腕', frame, lArmX + beatLift * 0.4, 0, lArmZ);
  setRot('右腕', frame, rArmX + beatLift * 0.4, 0, rArmZ);
  setRot('左ひじ', frame, lElb, 0, 0);
  setRot('右ひじ', frame, rElb, 0, 0);

  // --- 6. spin:每 32 拍原地转一圈(前 4 拍完成,之后回正) ---
  if (P.spin && b % 32 >= 24 && b % 32 < 28) {
    const sp = (b % 32 - 24) / 4;         // 0→1
    setRot('センター', frame, 0, sp * Math.PI * 2, 0);
  }
}

// ---- 四元数转换 + VMD 写出 ----
function quatFromEuler(rx, ry, rz) {
  // ZYX 顺序(近似 MMD 惯例)
  const cx = Math.cos(rx / 2), sx = Math.sin(rx / 2);
  const cy = Math.cos(ry / 2), sy = Math.sin(ry / 2);
  const cz = Math.cos(rz / 2), sz = Math.sin(rz / 2);
  return [
    sx * cy * cz - cx * sy * sz,
    cx * sy * cz + sx * cy * sz,
    cx * cy * sz - sx * sy * cz,
    cx * cy * cz + sx * sy * sz
  ];
}

// ---- Shift-JIS 骨骼名字节:从 wavefile_v2 骨骼帧 + VPD 姿势文本中提取(Node 无 sjis 编码器) ----
const nameBytes15 = new Map();   // 解码后的骨骼名 → 15 字节 sjis 名
{
  const sjis = new TextDecoder('shift-jis');
  const wave = readFileSync(new URL('../public/assets/mmd/vmds/wavefile_v2.vmd', import.meta.url));
  const dv = new DataView(wave.buffer, wave.byteOffset, wave.byteLength);
  const cnt = dv.getUint32(50, true);
  let off = 54;
  for (let i = 0; i < cnt; i++) {
    const nameBytes = Buffer.from(wave.subarray(off, off + 15));
    off += 111;
    const decoded = sjis.decode(nameBytes).replace(/\0.*$/, '');
    if (decoded && !nameBytes15.has(decoded)) nameBytes15.set(decoded, nameBytes);
  }
  // VPD 文本里补齐 wavefile 未覆盖的骨骼(VPD 中名字是 raw sjis 字节,位于 "BoneN{" 之后)
  try {
    const vpdRaw = readFileSync(new URL('../public/assets/mmd/vpds/01.vpd', import.meta.url));
    const brace = 0x7b, cr = 0x0d, lf = 0x0a, sp = 0x20, semi = 0x3b;
    let i = 0;
    while (i < vpdRaw.length) {
      if (vpdRaw[i] !== brace) { i++; continue; }
      // 找到 'Bone{名' 的开头:回退到行首/非名区
      let end = i + 1;
      while (end < vpdRaw.length && vpdRaw[end] !== cr && vpdRaw[end] !== lf && vpdRaw[end] !== semi && vpdRaw[end] !== sp) end++;
      const nameBytes = Buffer.from(vpdRaw.subarray(i + 1, end));
      const decoded = sjis.decode(nameBytes).replace(/\0.*$/, '').trim();
      if (decoded && decoded.length > 0 && !nameBytes15.has(decoded)) {
        const padded = Buffer.alloc(15);
        nameBytes.copy(padded, 0, 0, Math.min(15, nameBytes.length));
        nameBytes15.set(decoded, padded);
      }
      i = end;
    }
  } catch { /* VPD 兜底失败就靠 wavefile 的名字表 */ }
}
function nameBuf15(name) {
  const b = nameBytes15.get(name);
  if (!b) throw new Error(`骨骼名未在参考文件中找到: ${name}`);
  return b;
}

// 从 wavefile_v2 提取真实插值字节(保证 MMDLoader 接受)
const wave = readFileSync(new URL('../public/assets/mmd/vmds/wavefile_v2.vmd', import.meta.url));
const interp = Buffer.from(wave.subarray(54 + 31, 54 + 31 + 64)); // 首骨骼帧的插值段(名15+帧4+位置12 之后)

// 组装骨骼帧(按骨骼分组,帧号升序)
const records = [];
for (const [name, frames] of bones) {
  const padded = Buffer.alloc(15);
  nameBuf15(name).copy(padded);
  const sorted = [...frames.entries()].sort((a, b) => a[0] - b[0]);
  for (const [frame, d] of sorted) {
    const rec = Buffer.alloc(111);
    padded.copy(rec, 0);
    rec.writeUInt32LE(frame, 15);
    const pos = d.pos || [0, 0, 0];
    rec.writeFloatLE(pos[0], 19);
    rec.writeFloatLE(pos[1], 23);
    rec.writeFloatLE(pos[2], 27);
    const q = quatFromEuler(d.rot[0], d.rot[1], d.rot[2]);
    for (let i = 0; i < 4; i++) rec.writeFloatLE(q[i], 31 + i * 4);
    interp.copy(rec, 47);
    records.push(rec);
  }
}
records.sort((a, b) => a.readUInt32LE(15) - b.readUInt32LE(15));

// ---- 写文件 ----
const header = Buffer.alloc(50);
header.write('Vocaloid Motion Data 0002', 0, 'latin1');
header.write('procedural dance'.padEnd(20, '\0'), 30, 'latin1');

const out = Buffer.concat([
  header,
  (() => { const b = Buffer.alloc(4); b.writeUInt32LE(records.length, 0); return b; })(),
  ...records,
  (() => { const b = Buffer.alloc(4); b.writeUInt32LE(0, 0); return b; })(),  // 表情 0
  (() => { const b = Buffer.alloc(4); b.writeUInt32LE(0, 0); return b; })(),  // 相机 0
  (() => { const b = Buffer.alloc(4); b.writeUInt32LE(0, 0); return b; })(),  // 灯光 0
  (() => { const b = Buffer.alloc(4); b.writeUInt32LE(0, 0); return b; })()   // 自阴影 0
  // IK 段省略(无 IK 轨道)
]);

writeFileSync(dst, out);
console.log(`✓ 生成 ${dst}: ${records.length} 骨骼帧 / ${STYLE} ${BPM}bpm / ${Math.round(DUR)}s`);
