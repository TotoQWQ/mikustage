import { CONFIG } from '../config.js';

/**
 * 语音策略(硬性要求):绝不允许使用非 Miku 声音朗读,浏览器 speechSynthesis 已禁用。
 *
 *  - silent(默认):不朗读,只有文字气泡 + 默剧口型,speak() 返回估算时长
 *  - sovits:调用本地 GPT-SoVITS(api_v2, http://127.0.0.1:9880)合成 Miku 音色,
 *    需自行启动推理服务并在 config.js 填好参考音频;首次调用失败自动降级为 silent
 */
export class Speaker {
  constructor({ onDowngrade } = {}) {
    this.mode = CONFIG.tts?.mode === 'sovits' ? 'sovits' : 'silent';
    this.ok = this.mode === 'sovits';   // sovits 服务可用性(首次调用后修正)
    this._onDowngrade = onDowngrade;    // 服务不可用降级时通知 UI
  }

  get label() {
    if (this.mode === 'silent') return '静音口型';
    return this.ok ? 'Miku语音(GPT-SoVITS)' : '静音口型(语音服务未连接)';
  }

  /**
   * 朗读一段话。
   * @param {string} text
   * @param {() => void} onPlayStart 真正开始出声(或默剧开始)时回调,用于驱动口型
   * @returns {Promise<number>} 0 = 真实语音已播放;>0 = 未出声,返回应做默剧口型的秒数
   */
  async speak(text, onPlayStart = () => {}) {
    if (this.mode !== 'sovits' || !this.ok) {
      return this._estimate(text);
    }
    try {
      const blob = await this._synthesize(text);
      const dur = await this._play(blob, onPlayStart);
      return 0;
    } catch (err) {
      console.warn('[speak] GPT-SoVITS 调用失败,本次降级为静音口型:', err.message);
      this.ok = false;
      this._onDowngrade?.();
      return this._estimate(text);
    }
  }

  async _synthesize(text) {
    const c = CONFIG.tts.sovits;
    const res = await fetch(c.url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        text,
        text_lang: c.textLang,
        ref_audio_path: c.refAudioPath,
        prompt_text: c.promptText,
        prompt_lang: c.promptLang,
        media_type: 'wav',
        streaming_mode: false
      }),
      signal: AbortSignal.timeout(20000)
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const blob = await res.blob();
    if (!blob.type.includes('audio') && blob.size < 1000) throw new Error('返回的不是音频');
    return blob;
  }

  _play(blob, onPlayStart) {
    return new Promise((resolve, reject) => {
      const audio = new Audio(URL.createObjectURL(blob));
      let failed = false;
      audio.onplaying = () => onPlayStart();
      audio.onended = () => resolve();
      audio.onerror = () => { if (!failed) { failed = true; reject(new Error('音频播放失败')); } };
      // 播放卡死兜底
      setTimeout(() => { if (!failed && audio.paused) { failed = true; reject(new Error('音频未能开始播放')); } }, 3000);
      audio.play().catch(() => { if (!failed) { failed = true; reject(new Error('audio.play 被拒绝')); } });
    });
  }

  _estimate(text) {
    return Math.max(1.2, text.length * 0.11);
  }
}
