# MikuStage ✨

AI 对话 × 音乐舞蹈的**初音未来虚拟演唱会**(Web 版)。

纯黑舞台 + 一束追光 + 真实影子,Miku 随音乐起舞,节拍驱动灯光呼吸;在聊天框和她说话,她会暂停舞蹈、转身面对你、带着表情和口型回答,说完回到舞台继续。

![tech](https://img.shields.io/badge/three.js-r186-blue) ![tech](https://img.shields.io/badge/Vite-8-purple)

## ✨ 功能

- **演唱会舞台**:全场纯黑,追光追随人物,地板上有真实的影子(阴影渲染),背后轮廓光勾边
- **音乐舞蹈**:VMD 舞蹈与音乐同步播放;歌曲 BPM 自动检测,舞蹈自动变速贴合任意歌曲节奏
- **AI 对话**:接 OpenAI 兼容 LLM(默认智谱 GLM 格式),Miku 回复时输出情绪 + 动作,实时驱动表情 morph、手势、口型
- **固定机位**:观众席视角;走位舞蹈由"摄像师平移"平滑跟拍;也可一键切换 VMD 导播运镜
- **歌单系统**:6 首曲目点击切换,音频缺失自动进入无声舞蹈模式;右上滑杆微调舞蹈速度
- **纯净模式**:按 `H` 或点 👁 隐藏全部界面,只剩舞台
- **移动端适配**:自动画质分级,手机可玩

## 🚀 快速开始

```bash
npm install
npm run fetch-assets   # 下载 three.js 官方示例的 MMD 资源(模型/舞蹈/音乐,SHA 校验)
npm run dev
```

打开 http://127.0.0.1:5173,点"🎤 开始演唱会"。

**自备音频**:`Blessing` / `Best of Me` 两首是版权歌曲,请把音频放到
`public/assets/mmd/music/`(对应 `blessing.mp3`、`best-of-me.mp3`),仅限个人娱乐。

## 🕹 操作

| 操作 | 方式 |
|---|---|
| 切歌 | 左上角歌单 |
| 隐藏/显示界面 | `H` 键 或 顶部 👁 |
| 舞蹈速度 / 追光颜色 / 镜头模式 / 物理 / 描边 | 右上控制栏 |
| 和 Miku 聊天 | 底部输入框(Enter 发送) |

## 🔧 配置

`src/config.js`:

```js
llm: { apiKey: '', ... }   // 填入任意 OpenAI 兼容 API Key(默认智谱格式);留空 = 本地演示模式
tts: { mode: 'silent', ... } // 出声仅支持 GPT-SoVITS 本地推理(Miku 音色);否则静音口型
```

## 📦 技术

- three.js r186 + [`@takahirox/three-mmd`](https://github.com/takahirox/three-mmd)(three.js 官方 MMD 模块的继任维护版)
- WebGPURenderer(TSL)渲染,Bullet WASM 物理,自动回退 WebGL2
- Vite 8;无后端,全部计算在浏览器

## 📄 素材与版权

见 [CREDITS.md](CREDITS.md)。**仅限个人学习娱乐,禁止商用**。
Hatsune Miku © CRYPTON FUTURE MEDIA, INC. 模型/舞蹈/音乐版权归原作者所有,
请遵守各素材原作者的使用条款;版权歌曲音频请自备且勿公开传播。
