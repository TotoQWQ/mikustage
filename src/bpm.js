/**
 * 从解码后的 AudioBuffer 估计 BPM(低频能量包络 onset + 自相关)。
 * 只分析前 90 秒;置信度不足时返回 null(调用方保持 1.0 变速比)。
 * 纯计算,约 100-300ms,在切歌后台执行,不阻塞听感。
 */
export async function detectBPM(audioBuffer) {
  const sr = audioBuffer.sampleRate;
  const stereo = audioBuffer.numberOfChannels > 1;
  const chA = audioBuffer.getChannelData(0);
  const chB = stereo ? audioBuffer.getChannelData(1) : null;
  const len = Math.min(audioBuffer.length, Math.floor(sr * 90));

  // 低频(~120Hz 单极点低通)能量包络,步长 512 采样(~11.6ms@44.1k)
  const hop = 512;
  const frames = Math.floor(len / hop);
  if (frames < 200) return null;
  const env = new Float32Array(frames);
  let lp = 0;
  const coef = Math.exp((-2 * Math.PI * 120) / sr);
  for (let f = 0; f < frames; f++) {
    let sum = 0;
    const off = f * hop;
    for (let i = 0; i < hop; i++) {
      const s = chB ? (chA[off + i] + chB[off + i]) * 0.5 : chA[off + i];
      lp += coef * (s - lp);
      sum += lp * lp;
    }
    env[f] = Math.sqrt(sum / hop);
  }

  // onset = 包络正差分,标准化
  const onset = new Float32Array(frames);
  let mean = 0;
  for (let f = 1; f < frames; f++) {
    onset[f] = Math.max(0, env[f] - env[f - 1]);
    mean += onset[f];
  }
  mean /= frames - 1;
  let rms = 0;
  for (let f = 1; f < frames; f++) {
    const d = onset[f] - mean;
    rms += d * d;
  }
  rms = Math.sqrt(rms / (frames - 1));
  if (rms < 1e-6) return null;
  for (let f = 1; f < frames; f++) onset[f] = (onset[f] - mean) / rms;

  // 自相关找拍周期(60~180 BPM),主观拍偏好 90~160
  const fps = sr / hop;
  const minLag = Math.floor(fps * 60 / 180);
  const maxLag = Math.ceil(fps * 60 / 60);
  let bestLag = 0;
  let bestScore = 0;
  for (let lag = minLag; lag <= maxLag; lag++) {
    let sum = 0;
    for (let f = lag; f < frames; f++) sum += onset[f] * onset[f - lag];
    const bpm = 60 / (lag / fps);
    const w = Math.exp(-Math.pow((bpm - 120) / 45, 2));
    const score = (sum / (frames - lag)) * w;
    if (score > bestScore) {
      bestScore = score;
      bestLag = lag;
    }
  }
  if (!bestLag || bestScore < 0.15) return null;

  let bpm = 60 / (bestLag / fps);
  // 半速/倍速判别:慢于 95 视为半拍,翻倍(舞蹈匹配用快拍更自然)
  if (bpm < 95 && bpm * 2 <= 185) bpm *= 2;
  bpm = Math.round(bpm * 2) / 2;
  return bpm >= 60 && bpm <= 185 ? bpm : null;
}
