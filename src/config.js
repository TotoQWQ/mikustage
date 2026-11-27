// 全局配置
// 资源相对路径:开发环境 BASE_URL='/',GitHub Pages 子路径部署时为 './',
// 这样无论部署在哪一级子路径都能正确加载
const BASE = import.meta.env.BASE_URL || '/';

export const CONFIG = {
  llm: {
    // OpenAI 兼容接口(默认智谱 GLM;留空 apiKey 则走本地演示模式,不联网)
    baseURL: 'https://open.bigmodel.cn/api/paas/v4/chat/completions',
    apiKey: '',
    model: 'glm-4-flash',
    historyTurns: 6
  },
  tts: {
    // 语音策略(硬性要求):不允许非 Miku 声音朗读。
    //  'silent' = 不朗读,仅文字气泡 + 默剧口型(默认)
    //  'sovits' = 调用本地 GPT-SoVITS 合成 Miku 音色;服务未启动时自动退回 silent
    // 启用方法:
    //  1. 部署 GPT-SoVITS,启动 api_v2(默认 http://127.0.0.1:9880)
    //  2. 准备一段 3~10 秒干净的 Miku 音色参考音频(仅限个人使用,注意音源授权),
    //     填 refAudioPath(GPT-SoVITS 服务器上的路径)与 promptText(参考音频台词)
    mode: 'silent',
    sovits: {
      url: 'http://127.0.0.1:9880/tts',
      refAudioPath: '',
      promptText: '',
      textLang: 'zh',
      promptLang: 'zh'
    }
  },
  show: {
    // 对话时音乐压低的音量比例
    duckVolume: 0.22,
    // 说完话到恢复舞蹈的缓冲秒数
    resumeDelay: 1.2,
    // 资源路径(相对部署子路径)
    modelFile: BASE + 'assets/mmd/miku/miku_v2.pmd',
    danceVmd: BASE + 'assets/mmd/vmds/wavefile_v2.vmd',
    cameraVmd: BASE + 'assets/mmd/vmds/wavefile_camera.vmd',
    audioFile: BASE + 'assets/mmd/audios/wavefile_short.mp3',
    // 与官方示例一致:音频相对动画的起始延迟(30fps 下的 160 帧)
    audioDelayTime: (160 * 1) / 30
  }
};
