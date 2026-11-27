import * as THREE from 'three';
import { CONFIG } from './config.js';

/**
 * 音乐播放 + 节拍检测。
 * helper.add(audio, ...) 会让音乐与舞蹈动画同步自动开始,
 * 这里只负责:音量控制(对话压低)、FFT 低频能量、节拍闪烁包络。
 */
export class ShowAudio {
  constructor(audio) {
    this.audio = audio;
    this.baseVolume = audio.getVolume();
    this.duckVolume = 0;

    // FFT 分析器(挂在 audio 输出上,不影响正常播放链路)
    this.analyser = new THREE.AudioAnalyser(audio, 1024);
    this.freq = new Uint8Array(this.analyser.analyser.frequencyBinCount);

    this.bass = 0;        // 平滑后的低频能量 0..1
    this.flash = 0;       // 节拍闪烁包络 0..1(检测到 beat 时置 1,快速衰减)
    this.beatCount = 0;
    this._cooldown = 0;
    this._fluxHist = [];  // 能量通量滑窗(自适应阈值)
    this._sinceBeat = 0;  // 距上次检测到节拍的秒数
    this._synthT = 0;     // 合成心跳计时
  }

  duck(on) {
    const target = on ? CONFIG.show.duckVolume : this.baseVolume;
    this.audio.setVolume(target);
    this.duckVolume = on ? 1 : 0;
  }

  update(dt) {
    this.analyser.analyser.getByteFrequencyData(this.freq);
    // 44.1kHz / 1024 ≈ 43Hz/bin → 取 bin 1..3 (~43-130Hz) 鼓点频段
    let sum = 0;
    for (let i = 1; i <= 3; i++) sum += this.freq[i];
    const bass = sum / (3 * 255);

    // 自适应能量通量:通量 > 滑窗均值×2.2 时判定为一拍
    const flux = Math.max(0, bass - this._prevBass);
    this._fluxHist.push(flux);
    if (this._fluxHist.length > 90) this._fluxHist.shift();
    const fluxMean = this._fluxHist.reduce((a, b) => a + b, 0) / this._fluxHist.length;
    const threshold = Math.max(0.045, fluxMean * 2.2);

    this._cooldown -= dt;
    if (flux > threshold && bass > 0.12 && this._cooldown <= 0) {
      this.flash = 1;
      this.beatCount++;
      this._cooldown = 0.15;
      this._sinceBeat = 0;
    } else {
      this._sinceBeat += dt;
    }

    // 合成心跳兜底:有些歌曲低音连续无鼓点,2 秒没检测到拍子但音乐响亮时,
    // 按 0.5s 间隔补拍,保证灯光始终有呼吸
    this._synthT -= dt;
    if (this._sinceBeat > 2 && bass > 0.4 && this._synthT <= 0) {
      this.flash = Math.max(this.flash, 0.7);
      this._synthT = 0.5;
    }

    this._prevBass = bass;
    this.bass += (bass - this.bass) * Math.min(1, dt * 8);
    this.flash = Math.max(0, this.flash - dt * 3.2);
  }
}
