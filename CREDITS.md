# 素材来源与署名

仅限个人娱乐学习使用,**禁止商用**。各素材原作者条款以原文为准。

## 模型

- `public/assets/mmd/miku/` — Lat式ミク Ver2.3 White(PMD),来自 three.js r171 官方示例资产
  (three.js 提交 `2898f5b1`,SHA 校验清单见 `scripts/download-assets.mjs` 拉取的 manifest)
  Hatsune Miku © CRYPTON FUTURE MEDIA, INC.

## 舞蹈 / 镜头 / 音乐

| 曲目 | 舞蹈 | 音乐 |
|---|---|---|
| WAVEFILE | 「WAVEFILE」モーション配布 hino(トレース:かんな＠むーみん,niconico sm13147122) | 「WAVEFILE」ラマーズP(LamazeP),Piapro 非商用可,niconico sm11938255 |
| Blessing | WAVEFILE 动作镜像变体 + 镜像镜头(自动变速贴合曲速) | 「Blessing」halyosy feat. 初音ミク&鏡音リン&鏡音レン&巡音ルカ&KAITO&MEIKO,KARENT《初音ミク「マジカルミライ」10th Anniversary OFFICIAL ALBUM》(2022),音频取自网易云音乐(`music/blessing.mp3`,128kbps) |
| 恋爱裁判 | bestofme 动作(自动变速) | 「恋愛裁判」40mP feat. 初音ミク,专辑《41m》(2014;原曲 2014 年 niconico sm23687692),音频取自网易云音乐(`music/love-trial.mp3`,128kbps) |
| みくみくにしてあげる | 001 动作 | 「みくみくにしてあげる♪【してやんよ】」ika feat. 初音ミク,**自备音频**(`music/miku-miku.mp3`) |
| 千本桜 | bestofme 动作镜像变体 | 「千本桜」黒うさP feat. 初音ミク,**自备音频**(`music/senbonzakura.mp3`) |
| ロミオとシンデレラ | WAVEFILE 动作(自动变速) | 「ロミオとシンデレラ」doriko feat. 初音ミク,**自备音频**(`music/romeo.mp3`) |
| 深海少女 | WAVEFILE 动作镜像变体 | 「深海少女」ゆうゆ feat. 初音ミク,ゆうゆ 自发行单曲(2022;原曲 2010 年 niconico sm11448603),音频取自网易云音乐(`music/shinkaishoujo.mp3`,128kbps) |
| メランコリック | bestofme 动作 | 「メランコリック」Junky feat. 初音ミク,**自备音频**(`music/melancholic.mp3`) |
| Best of Me | bestofme 动作镜像变体 | **自备音频**(`music/best-of-me.mp3`) |

001 / bestofme 动作出自 Ry3yr/SampleWebMMD 仓库示例(GitHub)。
镜像变体由本仓库 `scripts/mirror-vmd.mjs` 从原舞蹈生成。

## 工具链

- three.js + `@takahirox/three-mmd`(MIT)
- Vite(MIT)
- Bullet Physics(WASM,随 three-mmd 分发,见 `public/vendor/bullet/` 内的 LICENSE 文件)

## 替换舞蹈 / 加歌

把你拥有使用权的 VMD 放进 `public/assets/mmd/dances/`,在 `src/playlist.js` 里改路径;
加歌流程见 `public/assets/mmd/music/README.txt`。
