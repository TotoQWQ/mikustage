/**
 * 曲目歌单 —— 全 VOCALOID 术曲歌单
 *
 * 字段:
 *  - music: 音频路径。文件不存在时该曲目以"无声舞蹈"模式演出(页面会提示)
 *  - dance: 舞蹈 VMD;为 null 时回退使用 fallback 舞蹈
 *  - camera: 镜头 VMD(可选);为 null 时使用固定全景机位
 *  - bpm / danceBpm: 可选手动标注;不填则歌曲 BPM 自动检测(回退舞蹈继承 WAVEFILE 检测值)
 *
 * 自备音频方法:网易云等平台下载后,改名为对应文件放进 public/assets/mmd/music/。
 * 版权歌曲仅限个人娱乐,不要公开发布或商用。
 */
const BASE = import.meta.env.BASE_URL || '/';

export const PLAYLIST = [
  {
    id: 'wavefile',
    name: 'WAVEFILE(ラマーズP)',
    music: BASE + 'assets/mmd/audios/wavefile_short.mp3',
    dance: BASE + 'assets/mmd/vmds/wavefile_v2.vmd',
    camera: BASE + 'assets/mmd/vmds/wavefile_camera.vmd',
    audioDelay: 160 / 30
  },
  {
    id: 'blessing',
    name: 'Blessing(halyosy)',
    music: BASE + 'assets/mmd/music/blessing.mp3',
    dance: BASE + 'assets/mmd/dances/wavefile_mirror.vmd',
    camera: BASE + 'assets/mmd/dances/wavefile_camera_mirror.vmd'
  },
  {
    id: 'lovetrial',
    name: '恋爱裁判(40mP)',
    music: BASE + 'assets/mmd/music/love-trial.mp3',
    dance: BASE + 'assets/mmd/vmds/wavefile_v2.vmd',
    camera: BASE + 'assets/mmd/vmds/wavefile_camera.vmd'
  },
  {
    id: 'mikumiku',
    name: 'みくみくにしてあげる(ika)',
    music: BASE + 'assets/mmd/music/miku-miku.mp3',
    dance: BASE + 'assets/mmd/dances/wavefile_mirror.vmd',
    camera: BASE + 'assets/mmd/dances/wavefile_camera_mirror.vmd'
  },
  {
    id: 'senbonzakura',
    name: '千本桜(黒うさP)',
    music: BASE + 'assets/mmd/music/senbonzakura.mp3',
    dance: BASE + 'assets/mmd/vmds/wavefile_v2.vmd',
    camera: BASE + 'assets/mmd/vmds/wavefile_camera.vmd'
  },
  {
    id: 'romeo',
    name: 'ロミオとシンデレラ(doriko)',
    music: BASE + 'assets/mmd/music/romeo.mp3',
    dance: BASE + 'assets/mmd/vmds/wavefile_v2.vmd',
    camera: BASE + 'assets/mmd/vmds/wavefile_camera.vmd'
  },
  {
    id: 'shinkaishoujo',
    name: '深海少女(ゆうゆ)',
    music: BASE + 'assets/mmd/music/shinkaishoujo.mp3',
    dance: BASE + 'assets/mmd/dances/wavefile_mirror.vmd',
    camera: BASE + 'assets/mmd/dances/wavefile_camera_mirror.vmd'
  },
  {
    id: 'melancholic',
    name: 'メランコリック(Junky)',
    music: BASE + 'assets/mmd/music/melancholic.mp3',
    dance: BASE + 'assets/mmd/vmds/wavefile_v2.vmd',
    camera: BASE + 'assets/mmd/vmds/wavefile_camera.vmd'
  },
  {
    id: 'bestofme',
    name: 'Best of Me(自备音频)',
    music: BASE + 'assets/mmd/music/best-of-me.mp3',
    dance: BASE + 'assets/mmd/dances/bestofme_mirror.vmd',
    camera: BASE + 'assets/mmd/dances/bestofme_mirror-cam.vmd'
  },
  {
    id: 'unravel',
    name: 'Unravel(TK cover·自备音频)',
    music: BASE + 'assets/mmd/music/unravel.mp3',
    dance: BASE + 'assets/mmd/dances/unravel_rize.vmd',
    camera: BASE + 'assets/mmd/dances/unravel_cam.vmd'
  },
  {
    id: 'damdadi',
    name: 'Dam Dadi Doo(完整版)',
    music: BASE + 'assets/mmd/music/dam-dadi-doo.mp3',
    dance: BASE + 'assets/mmd/dances/damdadi.vmd',
    camera: BASE + 'assets/mmd/dances/damdadi_cam.vmd'
  }
];

export const FALLBACK_DANCE = BASE + 'assets/mmd/vmds/wavefile_v2.vmd';

export function getSong(id) {
  return PLAYLIST.find(s => s.id === id) || PLAYLIST[0];
}
