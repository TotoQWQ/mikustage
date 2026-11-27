import * as THREE from 'three';
import { WebGPURenderer } from 'three/webgpu';
import { MMDLoader, MMDAnimationHelper, MMDOutlineEffect } from '@takahirox/three-mmd';

import { CONFIG } from './config.js';
import { PLAYLIST, FALLBACK_DANCE, getSong } from './playlist.js';
import { detectProfile } from './quality.js';
import { Stage, SPOT_TINTS } from './stage.js';
import { Dancer } from './dancer.js';
import { ShowAudio } from './audio.js';
import { Brain } from './chat/brain.js';
import { Speaker } from './chat/speak.js';
import { ChatUI } from './chat/ui.js';
import { detectBPM } from './bpm.js';
// ---------------- 全局状态 ----------------
let renderer, scene, camera, outlines, stage, helper, dancer, beat;
let mesh, loader, listener, mmdAudio;
let showStarted = false;
let switching = false;      // 切歌中(暂停动画更新,避免半卸载状态出错)
let currentSong = null;
let baseRatio = 1;          // bpm/danceBpm 自动变速比
let userSpeed = 1;          // "舞蹈速度"滑杆
let cameraMode = 'fixed';   // 'fixed' = 观众席固定机位(默认) | 'vmd' = VMD 导播运镜
let themeIndex = 0;         // 当前追光颜色
let physicsOn = true;       // 用户开关:裙摆/头发物理
let outlineOn = true;       // 用户开关:卡通描边
let fallbackDanceBpm = null; // 回退舞蹈(WAVEFILE)的原生 BPM,由其配套音乐自动检测
const profile = detectProfile();
const clock = new THREE.Clock();
const brain = new Brain();
const speaker = new Speaker({ onDowngrade: () => ui?.updateStatus(brain, speaker) });

const UP = new THREE.Vector3(0, 1, 0);
const _focus = new THREE.Vector3();

// 镜头过渡:kind = 'none' | 'to'(补间到指定位姿) | 'toLive'(过渡到 helper 刚写入的 VMD 实时位姿)
const camTween = {
  kind: 'none', t: 0, dur: 0.9,
  fromPos: new THREE.Vector3(), toPos: new THREE.Vector3(),
  fromQ: new THREE.Quaternion(), toQ: new THREE.Quaternion(),
  fromFov: 45, toFov: 45, toLook: new THREE.Vector3(0, 10.2, 0)
};
// 固定机位的"摄像师平移":机位不动,取景中心平滑追随走位的歌手(限制在舞台范围)
const camLook = new THREE.Vector3(0, 10.2, 0);

const sleep = (ms) => new Promise(r => setTimeout(r, ms));
const easeInOut = (x) => x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;

// ---------------- 渲染基础 ----------------

async function setupBase() {
  camera = new THREE.PerspectiveCamera(45, innerWidth / innerHeight, 1, 2000);
  listener = new THREE.AudioListener();
  camera.add(listener);
  scene = new THREE.Scene();
  scene.add(camera);
  setCameraPose(staticPose());
  stage = new Stage(scene, profile);

  renderer = new WebGPURenderer({ antialias: profile.antialias });
  renderer.setPixelRatio(profile.pixelRatioCap);
  renderer.setSize(innerWidth, innerHeight);
  renderer.toneMapping = THREE.NoToneMapping; // MMD 卡通材质按无色调映射校准
  renderer.shadowMap.enabled = true;          // 追光下的真实影子
  await renderer.init();
  document.body.prepend(renderer.domElement);

  outlines = new MMDOutlineEffect(renderer);

  renderer.setAnimationLoop(loop);
  window.__backend = renderer.backend?.isWebGPUBackend ? 'WebGPU' : 'WebGL2';
  console.log('[main] 渲染后端:', window.__backend, '设备分级:', profile.isMobile ? '移动' : '桌面');

  addEventListener('resize', () => {
    camera.aspect = innerWidth / innerHeight;
    // 固定机位随屏幕比例重取景(转屏时);聊天/过渡中不打断
    if (cameraMode === 'fixed' && camTween.kind === 'none' && dancer?.mode !== 'chat') {
      setCameraPose(staticPose());
    } else {
      camera.updateProjectionMatrix();
    }
    renderer.setSize(innerWidth, innerHeight);
    outlines.setSize?.(innerWidth, innerHeight);
  });
}

function stepShow(dt) {
  helper.update(dt);
  dancer.postUpdate(dt, beat);
  updateCamera(dt);
  beat?.update(dt);
  stage.update(dt, beat, dancer.chestWorldPos(_focus));
}

function loop() {
  // 60fps 限帧 + 单帧步长限制:
  //  - 高刷屏(120/144Hz)会让 Bullet 物理间歇抖动(three-mmd 已知问题)
  //  - 低帧率环境防止物理/动画/计时器一步跨太大
  acc += Math.min(clock.getDelta(), 0.1);
  if (acc < 1 / 61) return;
  const dt = Math.min(acc, 0.1);
  acc = 0;

  if (showStarted && !switching) {
    stepShow(dt);
  } else {
    stage.update(dt, beat);
  }
  outlines.render(scene, camera);

  // FPS 指示:每 500ms 刷新一次
  fpsFrames++;
  fpsElapsed += dt;
  if (fpsElapsed >= 0.5) {
    const fps = Math.round(fpsFrames / fpsElapsed);
    fpsFrames = 0;
    fpsElapsed = 0;
    const chip = document.getElementById('perfChip');
    if (chip) {
      chip.textContent = `${fps} FPS · ${window.__backend}`;
      chip.dataset.level = fps >= 50 ? 'good' : fps >= 28 ? 'mid' : 'low';
    }
  }
}
let fpsFrames = 0;
let fpsElapsed = 0;
let acc = 0;

// ---------------- 镜头管理 ----------------

/**
 * 固定机位:观众席正前方的长焦全景,像坐在观众席看舞台。
 * 竖屏自动加大视角以保住舞蹈的横向移动范围,并把视线中心下移,
 * 让人物落在歌单胶囊上方的空白区。
 */
function staticPose() {
  const aspect = innerWidth / innerHeight;
  const dist = 50;
  const landscape = THREE.MathUtils.smoothstep(aspect, 0.6, 1.3);  // 0 = 竖屏,1 = 横屏
  const wideFov = THREE.MathUtils.radToDeg(2 * Math.atan(11 / (aspect * dist)));
  return {
    pos: new THREE.Vector3(0, 9, dist),
    look: new THREE.Vector3(0, THREE.MathUtils.lerp(6, 10.2, landscape), 0),
    fov: Math.max(32, wideFov)
  };
}

function setCameraPose({ pos, look, fov }) {
  camera.up.copy(UP);
  camera.position.copy(pos);
  camera.quaternion.setFromRotationMatrix(new THREE.Matrix4().lookAt(pos, look, UP));
  camera.fov = fov;
  camLook.copy(look);
  camera.updateProjectionMatrix();
}

function tweenCameraTo(pose, dur = 0.9) {
  camTween.fromPos.copy(camera.position);
  camTween.fromQ.copy(camera.quaternion);
  camTween.fromFov = camera.fov;
  camTween.toPos.copy(pose.pos);
  // 固定用世界 UP,不继承 VMD 镜头的滚转
  camTween.toQ.setFromRotationMatrix(new THREE.Matrix4().lookAt(pose.pos, pose.look, UP));
  camTween.toFov = pose.fov;
  camTween.toLook.copy(pose.look);
  camTween.t = 0;
  camTween.dur = dur;
  camTween.kind = 'to';
}

// 从当前位姿过渡到 VMD 镜头的实时位姿(消除硬切)
function blendCameraToLive(dur = 0.8) {
  camTween.fromPos.copy(camera.position);
  camTween.fromQ.copy(camera.quaternion);
  camTween.fromFov = camera.fov;
  camTween.t = 0;
  camTween.dur = dur;
  camTween.kind = 'toLive';
}

function updateCamera(dt) {
  if (camTween.kind === 'none') {
    // 固定机位 + 舞蹈中:摄像师缓缓平移取景,把走位的歌手留在画面里(机位本身不动)
    if (cameraMode === 'fixed' && showStarted && dancer?.mode === 'dance') {
      const c = dancer.chestWorldPos(_focus);
      const tx = THREE.MathUtils.clamp(c.x, -9, 9);
      const ty = THREE.MathUtils.clamp(c.y, 9.5, 12);
      camLook.x += (tx - camLook.x) * Math.min(1, dt * 2.2);
      camLook.y += (ty - camLook.y) * Math.min(1, dt * 2.2);
      camera.up.copy(UP);
      camera.lookAt(camLook);
    }
    return;
  }
  camTween.t += dt;
  const p = Math.min(1, camTween.t / camTween.dur);
  const k = easeInOut(p);
  if (camTween.kind === 'toLive') {
    // helper 本帧刚写入的相机位姿就是过渡终点
    camTween.toPos.copy(camera.position);
    camTween.toQ.copy(camera.quaternion);
    camTween.toFov = camera.fov;
  }
  camera.position.lerpVectors(camTween.fromPos, camTween.toPos, k);
  camera.quaternion.slerpQuaternions(camTween.fromQ, camTween.toQ, k);
  camera.fov = camTween.fromFov + (camTween.toFov - camTween.fromFov) * k;
  camera.updateProjectionMatrix();
  if (p >= 1) {
    camTween.kind = 'none';
    camLook.copy(camTween.toLook); // 过渡结束,取景中心同步,避免跳变
  }
}

const vmdCameraActive = () => cameraMode === 'vmd' && Boolean(currentSong?.camera);

/** 让镜头进入当前模式(immediate = 立刻就位,否则平滑过渡) */
function applyCameraMode(immediate = false) {
  const useVmd = vmdCameraActive();
  helper.enable('cameraAnimation', useVmd);
  camera.up.copy(UP);
  if (useVmd) {
    // 固定机位下镜头轨不推进;切到运镜时先把它的进度对齐到舞蹈
    const mm = helper.objects.get(mesh)?.mixer;
    const cm = helper.objects.get(camera)?.mixer;
    if (mm && cm && cm.timeScale) cm.setTime(mm.time * mm.timeScale / cm.timeScale);
    if (immediate) camTween.kind = 'none';   // 清掉可能还在进行的过渡,别盖住 VMD 镜头
    else blendCameraToLive();
  } else {
    if (immediate) {
      camTween.kind = 'none';
      setCameraPose(staticPose());
    } else {
      tweenCameraTo(staticPose());
    }
  }
  syncCameraButton();
}

function syncCameraButton() {
  const btn = document.getElementById('toggleCamera');
  const useVmd = vmdCameraActive();
  btn.textContent = useVmd ? '镜头 运镜' : '镜头 固定';
  btn.dataset.on = String(useVmd);
}

// ---------------- 物理与曲目 ----------------

async function initAmmo() {
  const ammoURL = new URL('./vendor/bullet/ammo.js', document.baseURI);
  globalThis.Ammo = await globalThis.Ammo({
    locateFile: (path) => new URL(path, ammoURL).href
  });
}

/**
 * 装载一首曲目:卸掉旧舞蹈/镜头/音频,换上新的一套。
 * 初次启动和切歌共用这条路径;音频缺失时进入"无声舞蹈"模式。
 */
async function applySong(song) {
  switching = true;
  ui?.setSongListBusy(true);
  try {
    currentSong = song;

    // 1. 停旧音频
    if (mmdAudio) {
      try { mmdAudio.stop(); } catch { /* noop */ }
      try { helper.remove(mmdAudio); } catch { /* noop */ }
      mmdAudio = null;
    }
    beat = null;

    // 2. 角色复位(若正在聊天)
    if (dancer.mode === 'chat') dancer.exitChat();

    // 3. 换舞蹈
    try { helper.remove(mesh); } catch { /* 初次调用时还没加入 */ }
    try { helper.remove(camera); } catch { /* noop */ }

    const danceClip = await new Promise((res, rej) =>
      loader.loadAnimation(song.dance || FALLBACK_DANCE, mesh, res, undefined, rej)
    );
    helper.add(mesh, {
      animation: danceClip,
      physics: physicsOn,
      warmup: 0,
      // 物理迁到 Worker 线程:固定步长独立解算,主线程掉帧也不会带得头发/裙摆抽搐
      // 初始化失败时包内自动回退同步物理
      physicsMode: 'worker',
      workerPhysics: { ammoURL: new URL('./vendor/bullet/ammo.js', document.baseURI).href },
      onFallback: (reason) => console.warn('[main] 物理回退同步模式:', reason)
    });

    // 4. 镜头轨:两种镜头模式下都挂进 helper(保证时间轴一致),是否启用由 cameraMode 决定
    if (song.camera) {
      const camClip = await new Promise((res, rej) =>
        loader.loadAnimation(song.camera, camera, res, undefined, rej)
      );
      helper.add(camera, { animation: camClip });
    }

    // 5. 换音频(缺失 → 无声舞蹈)
    let buffer = null;
    try {
      buffer = await new THREE.AudioLoader().loadAsync(song.music);
    } catch {
      ui?.toast(`「${song.name}」没找到音频文件,先看无声舞蹈~(放好音频再点一次即可)`, 5000);
    }
    if (buffer) {
      mmdAudio = new THREE.Audio(listener).setBuffer(buffer);
      helper.add(mmdAudio, { delayTime: song.audioDelay ?? 0.5 });
      beat = new ShowAudio(mmdAudio);
      // BPM 自动检测(检测结果缓存在 song.bpm,切回来不重测)→ 舞蹈变速贴合节奏
      if (!song.bpm) {
        try {
          const detected = await detectBPM(buffer);
          if (detected) {
            song.bpm = detected;
            if (song.id === 'wavefile' && !fallbackDanceBpm) fallbackDanceBpm = detected;
            console.log(`[main] 「${song.name}」检测 BPM ≈ ${detected}`);
          }
        } catch { /* 检测失败不影响播放 */ }
      }
    }
    baseRatio = resolveRatio(song);
    applySpeed();
    applyCameraMode(true);
    ui?.highlightSong(PLAYLIST, song.id);
    console.log('[main] 曲目已切换:', song.name);
  } finally {
    switching = false;
    ui?.setSongListBusy(false);
  }
}

// 变速比 = BPM匹配 × 滑杆,同步作用于舞蹈/镜头混合器与音频。
// 歌曲 BPM 自动检测;舞蹈原生 BPM:优先歌单标注,回退舞蹈继承其配套音乐(WAVEFILE)的检测结果。
function resolveRatio(song) {
  const danceBpm = song.danceBpm
    ?? ((song.dance === FALLBACK_DANCE || !song.dance) ? fallbackDanceBpm : null);
  if (!song.bpm || !danceBpm) return 1;
  const r = song.bpm / danceBpm;
  return r > 0.7 && r < 1.4 ? r : 1; // 过于离谱(检测偏差)就保持原速
}
function applySpeed() {
  const r = baseRatio * userSpeed;
  const meshMixer = helper?.objects.get(mesh)?.mixer;
  if (meshMixer) meshMixer.timeScale = r;
  const camMixer = helper?.objects.get(camera)?.mixer;
  if (camMixer) camMixer.timeScale = r;
  mmdAudio?.setPlaybackRate(r);
}

async function switchToSong(song) {
  if (!showStarted || switching || song.id === currentSong?.id) return;
  try {
    await applySong(song);
  } catch (err) {
    console.error('[main] 切歌失败:', err);
    ui?.toast('切歌失败,详见控制台');
  }
}

async function startShow(onProgress) {
  await initAmmo();
  helper = new MMDAnimationHelper({ afterglow: 2.0 });
  loader = new MMDLoader();

  // 只加载模型;舞蹈/镜头/音频统一走 applySong
  mesh = await new Promise((res, rej) =>
    loader.load(CONFIG.show.modelFile, res, onProgress, rej)
  );
  mesh.castShadow = true;      // 追光下的人物影子
  mesh.receiveShadow = true;
  scene.add(mesh);
  dancer = new Dancer(mesh, helper);

  await applySong(getSong(CONFIG.show.firstSongId || 'wavefile'));
  showStarted = true;
}

// ---------------- 对话编排 ----------------

const ACTION_GESTURES = { greet: 'bow', wave: 'tilt', nod: 'nod', bow: 'bow' };

function enterChatMode() {
  dancer.enterChat();
  beat?.duck(true);
  helper.enable('cameraAnimation', false);
  // 镜头推近:头(含双马尾)到腰的对话取景;竖屏再拉远一些,否则横向装不下
  const k = innerWidth < innerHeight ? 2.3 : 1.5;
  const head = dancer.headWorldPos();
  tweenCameraTo({
    pos: head.clone().add(new THREE.Vector3(2.8 * k, 0.4 * k, 11.5 * k)),
    look: head.clone().add(new THREE.Vector3(0, -1.8 * k, 0)),
    fov: 42
  });
}

function exitChatMode() {
  dancer.exitChat();
  beat?.duck(false);
  applyCameraMode(false);
}

async function handleUserMessage(text) {
  const reply = await brain.think(text);
  ui.addMiku(reply.reply);
  console.log('[chat] brain →', reply);

  enterChatMode();
  dancer.setExpression(reply.emotion);
  const g = ACTION_GESTURES[reply.action];
  if (g) setTimeout(() => dancer.playGesture(g), 250);

  // 出声仅限 Miku 音色(speak.js 内部保证);否则返回默剧口型时长
  const played = await speaker.speak(reply.reply, () => dancer.startSpeak(0));
  if (played > 0) {
    dancer.startSpeak(played); // 静音模式:只动嘴不出声
    await sleep(played * 1000);
  }
  dancer.stopSpeak();
  await sleep(CONFIG.show.resumeDelay * 1000);
  exitChatMode();
}

// ---------------- 启动入口 ----------------

let ui;
setupBase().then(() => {
  ui = new ChatUI({ onSubmit: handleUserMessage });
  ui.updateStatus(brain, speaker);
  ui.renderSongList(PLAYLIST, PLAYLIST[0].id, switchToSong);
  ui.highlightSong(PLAYLIST, PLAYLIST[0].id);
  syncCameraButton();

  document.getElementById('speedRange').addEventListener('input', (e) => {
    userSpeed = parseFloat(e.target.value);
    if (showStarted) applySpeed();
  });

  // 镜头:固定机位 ↔ VMD 运镜
  document.getElementById('toggleCamera').addEventListener('click', () => {
    if (!showStarted || switching) return;
    if (cameraMode === 'fixed' && !currentSong?.camera) {
      ui.toast('这首歌没有镜头轨,继续用固定机位~');
      return;
    }
    cameraMode = cameraMode === 'fixed' ? 'vmd' : 'fixed';
    if (dancer.mode === 'chat') { syncCameraButton(); return; } // 聊天结束后再生效
    applyCameraMode(false);
  });

  // 灯光配色循环(追光颜色)
  const lightBtn = document.getElementById('toggleLight');
  lightBtn.addEventListener('click', () => {
    themeIndex = (themeIndex + 1) % SPOT_TINTS.length;
    stage.setTheme(SPOT_TINTS[themeIndex]);
    lightBtn.textContent = `追光 ${SPOT_TINTS[themeIndex].name}`;
  });

  // 物理 / 描边 开关(低性能设备可关闭以提速)
  const physBtn = document.getElementById('togglePhysics');
  physBtn.addEventListener('click', () => {
    physicsOn = !physicsOn;
    physBtn.textContent = physicsOn ? '物理 开' : '物理 关';
    physBtn.dataset.on = String(physicsOn);
    if (helper) helper.enable('physics', physicsOn);
  });
  const outBtn = document.getElementById('toggleOutline');
  outBtn.addEventListener('click', () => {
    outlineOn = !outlineOn;
    outBtn.textContent = outlineOn ? '描边 开' : '描边 关';
    outBtn.dataset.on = String(outlineOn);
    if (outlines) outlines.enabled = outlineOn;
  });

  // 纯净演唱会模式:隐藏全部界面(👁 按钮 / 快捷键 H)
  const toggleHud = () => document.body.classList.toggle('ui-hidden');
  document.getElementById('hudToggle').addEventListener('click', toggleHud);
  addEventListener('keydown', (e) => {
    if ((e.key === 'h' || e.key === 'H') && !e.ctrlKey && !e.altKey && !e.metaKey) {
      const t = e.target;
      if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA')) return;
      toggleHud();
    }
  });

  const btn = document.getElementById('startBtn');
  btn.addEventListener('click', async () => {
    btn.disabled = true;
    try {
      // 用户手势后恢复 AudioContext(浏览器自动播放策略)
      await THREE.AudioContext.getContext().resume();
      await startShow((xhr) => {
        if (xhr.lengthComputable) {
          const pct = Math.round((xhr.loaded / xhr.total) * 100);
          btn.textContent = `加载中 ${pct}%`;
        }
      });
      document.getElementById('overlay').remove();
      ui.enable();
      ui.highlightSong(PLAYLIST, currentSong.id);
      console.log('[main] 演出开始!左上角歌单可以切歌。');
    } catch (err) {
      console.error('[main] 启动失败:', err);
      btn.textContent = `启动失败: ${(err && err.message) || err}`.slice(0, 60);
      btn.title = (err && err.stack) || '';
      setTimeout(() => { btn.disabled = false; btn.textContent = '🎤 重试'; }, 2500);
    }
  });
});

// 调试句柄(供自动化测试/控制台排查)
window.__miku = {
  get dancer() { return dancer; },
  get beat() { return beat; },
  get helper() { return helper; },
  get brain() { return brain; },
  get audio() { return mmdAudio; },
  get currentSong() { return currentSong; },
  get cameraMode() { return cameraMode; },
  get theme() { return SPOT_TINTS[themeIndex]; },
  get camera() { return camera; },
  playlist: PLAYLIST,
  switchToSong,
  detectBPM,
  setCameraMode(mode) {
    cameraMode = mode === 'vmd' ? 'vmd' : 'fixed';
    applyCameraMode(false);
  },
  // 调试:手动渲染一帧(内嵌浏览器 rAF 挂起时用于验证画面)
  renderOnce: () => outlines.render(scene, camera),
  // 调试:手动步进一帧逻辑(与 loop() 内部一致,不含渲染)
  advance: (dt = 1 / 60) => {
    if (!showStarted || switching) return false;
    stepShow(dt);
    return true;
  }
};
