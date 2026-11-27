把你的音频文件放到这个目录:

  blessing.mp3      → 歌单里的 "Blessing(自备音频)"
  best-of-me.mp3    → 歌单里的 "Best of Me(自备音频)"

然后在 src/playlist.js 里调整 music 路径即可(默认已指向这两个文件名)。
音频缺失时该曲目会以"无声舞蹈"模式演出。

注意:版权歌曲请自备音频,仅限个人娱乐,不要公开发布或商用。
若歌曲 BPM 和舞蹈节奏不搭,在 playlist.js 里填 bpm 与 danceBpm 可自动变速匹配,
或直接用右上角的"舞蹈速度"滑杆微调。
