/**
 * 曲目歌单。
 *
 * 字段:
 *  - music: 音频路径(相对部署子路径,BASE 前缀已加)。文件不存在时该曲目以"无声舞蹈"模式演出(节点会提示)
 *  - dance: 舞蹈 VMD;为 null 时回退使用 fallback 舞蹈
 *  - camera: 镜头 VMD(可选);为 null 时使用固定全景机位
 *  - bpm / danceBpm: 可选手动标注;不填则歌曲 BPM 自动检测,
 *    回退舞蹈的原生 BPM 自动继承其配套音乐(WAVEFILE)的检测值,
 *    两者都有时舞蹈自动变速贴合歌曲节奏(限 0.7~1.4 倍,防止离谱)
 *
 * Kevin MacLeod 曲目为 FreePD 公有领域(archive.org/details/freepd 镜像)。
 * 想加自己的歌:把 mp3 放到 public/assets/mmd/music/ 下,加一个条目即可。
 * 版权歌曲请自备音频,仅限个人娱乐使用。
 */
const BASE = import.meta.env.BASE_URL || '/';

export const PLAYLIST = [
  {
    id: 'wavefile',
    name: 'WAVEFILE(ラマーズP)',
    music: BASE + 'assets/mmd/audios/wavefile_short.mp3',
    dance: BASE + 'assets/mmd/vmds/wavefile_v2.vmd',
    camera: BASE + 'assets/mmd/vmds/wavefile_camera.vmd',
    // 官方示例的对齐参数:音乐在舞蹈开始后 160 帧(30fps)才进
    audioDelay: 160 / 30
  },
  {
    id: 'heroic',
    name: 'Heroic Adventure(Kevin MacLeod)',
    music: BASE + 'assets/mmd/music/heroic-adventure.mp3',
    dance: BASE + 'assets/mmd/dances/001.vmd',
    camera: BASE + 'assets/mmd/dances/001-cam.vmd'
  },
  {
    id: 'bollywood',
    name: 'Bollywood Groove(Kevin MacLeod)',
    music: BASE + 'assets/mmd/music/bollywood-groove.mp3',
    dance: BASE + 'assets/mmd/dances/bestofme.vmd',
    camera: BASE + 'assets/mmd/dances/bestofme-cam.vmd'
  },
  {
    id: 'bossbattle',
    name: 'Boss Battle(Kevin MacLeod)',
    music: BASE + 'assets/mmd/music/boss-battle.mp3',
    dance: BASE + 'assets/mmd/dances/bestofme_mirror.vmd',
    camera: BASE + 'assets/mmd/dances/bestofme_mirror-cam.vmd'
  },
  {
    id: 'discoed',
    name: 'Discoed(Kevin MacLeod)',
    music: BASE + 'assets/mmd/music/discoed.mp3',
    dance: BASE + 'assets/mmd/vmds/wavefile_v2.vmd',
    camera: BASE + 'assets/mmd/vmds/wavefile_camera.vmd'
  },
  {
    id: 'chasepulse',
    name: 'Chase Pulse(Kevin MacLeod)',
    music: BASE + 'assets/mmd/music/chase-pulse.mp3',
    dance: BASE + 'assets/mmd/dances/bestofme.vmd',
    camera: BASE + 'assets/mmd/dances/bestofme-cam.vmd'
  },
  {
    id: 'party',
    name: 'Percussive Party(Kevin MacLeod)',
    music: BASE + 'assets/mmd/music/percussive-party.mp3',
    dance: BASE + 'assets/mmd/dances/bestofme_mirror.vmd',
    camera: BASE + 'assets/mmd/dances/bestofme_mirror-cam.vmd'
  },
  {
    id: 'bestofme',
    name: 'Best of Me(自备音频)',
    music: BASE + 'assets/mmd/music/best-of-me.mp3',      // ← 把音频放到这个路径即可点亮
    dance: BASE + 'assets/mmd/dances/bestofme_mirror.vmd',
    camera: BASE + 'assets/mmd/dances/bestofme_mirror-cam.vmd'
  },
  {
    id: 'blessing',
    name: 'Blessing(halyosy)',
    music: BASE + 'assets/mmd/music/blessing.mp3',
    dance: BASE + 'assets/mmd/dances/wavefile_mirror.vmd',          // 镜像变体 + 自动变速
    camera: BASE + 'assets/mmd/dances/wavefile_camera_mirror.vmd'   // 镜像镜头编排
  },
  {
    id: 'lovetrial',
    name: '恋爱裁判(40mP·自备音频)',
    music: BASE + 'assets/mmd/music/love-trial.mp3',
    dance: BASE + 'assets/mmd/dances/bestofme.vmd',
    camera: BASE + 'assets/mmd/dances/bestofme-cam.vmd'
  },
  {
    id: 'mikumiku',
    name: 'みくみくにしてあげる(自备音频)',
    music: BASE + 'assets/mmd/music/miku-miku.mp3',
    dance: BASE + 'assets/mmd/dances/001.vmd',
    camera: BASE + 'assets/mmd/dances/001-cam.vmd'
  }
];

export const FALLBACK_DANCE = BASE + 'assets/mmd/vmds/wavefile_v2.vmd';

export function getSong(id) {
  return PLAYLIST.find(s => s.id === id) || PLAYLIST[0];
}
