# 素材来源与署名

仅限个人娱乐学习使用,**禁止商用与公开发布**。各素材原作者条款以原文为准。

## 模型

- `public/assets/mmd/miku/` — Lat式ミク Ver2.3 White(PMD),来自 three.js r171 官方示例资产
  (three.js 提交 `2898f5b1`,SHA 校验清单见 `scripts/download-assets.mjs` 拉取的 manifest)
  Hatsune Miku © CRYPTON FUTURE MEDIA, INC.

## 舞蹈 / 镜头 / 音乐

| 曲目 | 舞蹈 | 音乐 |
|---|---|---|
| WAVEFILE | 「WAVEFILE」モーション配布 hino(トレース:かんな＠むーみん,niconico sm13147122) | 「WAVEFILE」ラマーズP(LamazeP),Piapro 非商用可,niconico sm11938255 |
| Heroic Adventure | Ry3yr/SampleWebMMD 仓库示例动作(GitHub) | 「Heroic Adventure」Kevin MacLeod,FreePD(公有领域) |
| Bollywood Groove | Ry3yr/SampleWebMMD 仓库示例动作(GitHub) | 「Bollywood Groove」Kevin MacLeod,FreePD(公有领域) |
| Boss Battle | bestofme 动作镜像变体(本仓库 scripts/mirror-vmd.mjs 生成) | 「Boss Battle」Kevin MacLeod,FreePD(公有领域) |
| Discoed | WAVEFILE 动作(自动变速) | 「Electronic L Discoed」Kevin MacLeod,FreePD(公有领域) |
| Chase Pulse | Ry3yr/SampleWebMMD 仓库示例动作(GitHub) | 「Chase Pulse Faster」Kevin MacLeod,FreePD(公有领域) |
| Percussive Party | bestofme 动作镜像变体(本仓库 scripts/mirror-vmd.mjs 生成) | 「Electronic G Percussive Party」Kevin MacLeod,FreePD(公有领域) |
| Best of Me | bestofme 动作镜像变体 | **自备音频**(`music/best-of-me.mp3`,版权音乐请自行取得) |
| Blessing | WAVEFILE 动作镜像变体 + 镜像镜头(自动变速贴合曲速) | 「Blessing」halyosy feat. 初音ミク&鏡音リン&鏡音レン&巡音ルカ&KAITO&MEIKO,KARENT《初音ミク「マジカルミライ」10th Anniversary OFFICIAL ALBUM》(2022),音频取自网易云音乐(`music/blessing.mp3`,128kbps) |
| 恋爱裁判 | bestofme 动作(自动变速) | 「恋愛裁判」40mP feat. 初音ミク,**自备音频**(`music/love-trial.mp3`,版权音乐请自行取得) |
| みくみくにしてあげる | 001 动作 | 「みくみくにしてあげる♪【してやんよ】」ika feat. 初音ミク,**自备音频**(`music/miku-miku.mp3`,版权音乐请自行取得) |

## 工具链

- three.js + `@takahirox/three-mmd`(MIT)
- Vite(MIT)
- Bullet Physics(WASM,随 three-mmd 分发,见 `public/vendor/bullet/` 内的 LICENSE 文件)

## 替换舞蹈

把你拥有使用权的 VMD 放进 `public/assets/mmd/dances/`,在 `src/playlist.js` 里改路径即可。
