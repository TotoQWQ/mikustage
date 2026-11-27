// 合成音频单测 detectBPM:28 秒、134 BPM 低频鼓点
import { detectBPM } from '../src/bpm.js';

const sr = 44100;
const dur = 28;
const len = sr * dur;
const data = new Float32Array(len);
// 每拍(60/134 秒)一个低频脉冲
const beatSec = 60 / 134;
for (let t = 0; t < dur; t += beatSec) {
  const start = Math.floor(t * sr);
  const pulseLen = Math.floor(sr * 0.12);
  for (let i = 0; i < pulseLen && start + i < len; i++) {
    const env = 1 - i / pulseLen;
    data[start + i] = Math.sin((2 * Math.PI * 60 * i) / sr) * env;
  }
}
const buffer = { sampleRate: sr, length: len, numberOfChannels: 1, getChannelData: () => data };
const bpm = await detectBPM(buffer);
console.log('合成 134 BPM → 检测结果:', bpm, bpm && Math.abs(bpm - 134) <= 2 ? '✓ 通过' : '✗ 失败');
