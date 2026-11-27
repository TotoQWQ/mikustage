import * as THREE from 'three';
import { CONFIG } from './config.js';

/**
 * 音乐播放 + 节拍检测。
 * helper.add(audio, ...) 会让音乐与舞蹈动画同步自动开始,
 * 这里只负责:音量控制(对话压低)、FFT 双通道节拍检测、合成心跳兜底。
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
    this.mid = 0;         // 平滑后的中频能量(低频饱和的曲目靠它打拍)
    this.level = 0;       // 全频段能量(管弦乐等无鼓点曲目的"在响"判据)
    this.flash = 0;       // 节拍闪烁包络 0..1(检测到 beat 时置 1,快速衰减)
    this.beatCount = 0;
    this._cooldown = 0;
    this._fluxHistB = []; // 低频通量滑窗(自适应阈值)
    this._fluxHistM = []; // 中频通量滑窗
    this._prevBass = 0;
    this._prevMid = 0;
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
    const avg = (lo, hi) => {
      let s = 0;
      for (let i = lo; i <= hi; i++) s += this.freq[i];
      return s / ((hi - lo + 1) * 255);
    };
    // 44.1kHz / 1024 ≈ 43Hz/bin:低频取 1..3(鼓点),中频取 12..40(~0.5-1.7kHz 旋律/军鼓)
    const bass = avg(1, 3);
    const mid = avg(12, 40);

    // 双通道自适应能量通量:有些曲目低频全程饱和(恒满),中频起伏仍可打拍
    const fluxB = Math.max(0, bass - this._prevBass);
    const fluxM = Math.max(0, mid - this._prevMid);
    this._fluxHistB.push(fluxB);
    if (this._fluxHistB.length > 90) this._fluxHistB.shift();
    this._fluxHistM.push(fluxM);
    if (this._fluxHistM.length > 90) this._fluxHistM.shift();
    const mean = (arr) => arr.reduce((a, b) => a + b, 0) / arr.length;
    const thrB = Math.max(0.045, mean(this._fluxHistB) * 2.2);
    const thrM = Math.max(0.025, mean(this._fluxHistM) * 2.2);

    this._cooldown -= dt;
    const hitB = fluxB > thrB && bass > 0.12;
    const hitM = fluxM > thrM && mid > 0.08;
    if ((hitB || hitM) && this._cooldown <= 0) {
      this.flash = 1;
      this.beatCount++;
      this._cooldown = 0.15;
      this._sinceBeat = 0;
    } else {
      this._sinceBeat += dt;
    }

    // 合成心跳兜底:管弦乐等无鼓点曲目打不出拍,只要音乐在响,
    // 2 秒没检测到拍就按 0.55s 间隔补轻微脉冲,保证灯光始终有呼吸
    this._synthT -= dt;
    if (this._sinceBeat > 2 && (bass > 0.4 || this.level > 0.08) && this._synthT <= 0) {
      this.flash = Math.max(this.flash, 0.55);
      this._synthT = 0.55;
    }

    this._prevBass = bass;
    this._prevMid = mid;
    this.bass += (bass - this.bass) * Math.min(1, dt * 8);
    this.mid += (mid - this.mid) * Math.min(1, dt * 8);
    this.level += (avg(1, 160) - this.level) * Math.min(1, dt * 8);
    this.flash = Math.max(0, this.flash - dt * 3.2);
  }
}
