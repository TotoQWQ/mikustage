import * as THREE from 'three';

/**
 * Miku 角色控制:
 *  - 舞蹈模式:VMD 动画 + 节拍叠加律动(上半身 bounce)+ 自动眨眼
 *  - 对话模式:暂停舞蹈,表情 morph 组合 + 程序化待机摇摆 + 手势(点头/歪头/鞠躬)
 *  - morph 名全部来自 miku_v2.pmd 实测(见 scripts/inspect-pmd.mjs):
 *    眉:真面目/困る/にこり/怒り/上/下  眼:まばたき/笑い/ウィンク/はぅ/なごみ/びっくり/じと目/なぬ！
 *    嘴:あ/い/う/お/えー/▲/∧/ω…  其他:瞳小/ぺろっ
 *
 * 所有叠加效果都在 helper.update() 之后应用(混合在动画之上)。
 */

// emotion → [morph名, 权重] 组合
const FACE_MAP = {
  happy:     [['にこり', 0.6], ['なごみ', 0.8]],
  love:      [['はぅ', 0.55], ['ウィンク２', 0.6], ['なごみ', 0.7]],
  surprised: [['びっくり', 0.9], ['なぬ！', 0.5]],
  sad:       [['困る', 0.7], ['じと目', 0.6]],
  angry:     [['怒り', 0.7], ['真面目', 0.45]],
  neutral:   []
};

// 口型:语义键 → 模型实际 morph 名
const MOUTH_MAP = { a: 'あ', i: 'い', u: 'う', e: 'えー', o: 'お' };

export class Dancer {
  constructor(mesh, helper) {
    this.mesh = mesh;
    this.helper = helper;
    this.mode = 'dance';           // 'dance' | 'chat'
    this.speaking = false;
    this.expression = 'neutral';
    this._exprWeight = 0;
    this._gesture = null;          // { type, t, dur }
    this._speakT = 0;
    this._silentTalkRemain = 0;    // 无 TTS 时的“默剧口型”剩余秒数

    this._bones = this._findBones(['センター', '上半身', '首', '頭']);
    this._snapshots = new Map();

    // 转身用:各骨骼的绑定姿势(聊天时计算身体整体朝向偏差)
    this._rest = this._bones.map(b => (b ? b.quaternion.clone() : null));
    this._faceYaw = 0;

    // morph 索引解析
    const dict = mesh.morphTargetDictionary || {};
    this._dict = dict;
    this._faceIdx = {};   // emotion → [{idx, w}]
    for (const [emo, combos] of Object.entries(FACE_MAP)) {
      const found = combos.map(([name, w]) => (dict[name] !== undefined ? { idx: dict[name], w } : null)).filter(Boolean);
      if (found.length) this._faceIdx[emo] = found;
    }
    this._mouthIdx = {};
    for (const [key, name] of Object.entries(MOUTH_MAP)) {
      if (dict[name] !== undefined) this._mouthIdx[key] = dict[name];
    }
    this._blinkIdx = dict['まばたき'] !== undefined ? dict['まばたき'] : -1;
    this._blinkT = 2 + Math.random() * 3; // 距下次眨眼的秒数

    console.log('[dancer] 表情映射:', Object.fromEntries(Object.entries(this._faceIdx).map(([k, v]) => [k, v.map(f => f.w).join('/')])));
    console.log('[dancer] 口型映射:', Object.fromEntries(Object.entries(this._mouthIdx).map(([k, i]) => [k, `${i}`])));
    console.log('[dancer] 眨眼morph idx:', this._blinkIdx);
    console.log('[dancer] 主要骨骼:', this._bones.map(b => b?.name));
  }

  _findBones(names) {
    const bones = this.mesh.skeleton ? this.mesh.skeleton.bones : [];
    return names.map(n => bones.find(b => b && b.name === n) || null);
  }

  get boneCenter() { return this._bones[0]; }
  get boneUpper()  { return this._bones[1]; }
  get boneHead()   { return this._bones[2]; }
  get boneNeck()   { return this._bones[3]; }

  headWorldPos(out = new THREE.Vector3()) {
    if (this.boneHead) return this.boneHead.getWorldPosition(out);
    return out.set(0, 8, 0);
  }

  // ---------- 状态切换 ----------

  setExpression(name) {
    this.expression = FACE_MAP[name] ? name : 'neutral';
  }

  playGesture(type) {
    const durs = { nod: 0.65, tilt: 0.9, bow: 1.3, bounce: 0.5 };
    if (!durs[type]) return;
    this._gesture = { type, t: 0, dur: durs[type] };
  }

  enterChat() {
    if (this.mode === 'chat') return;
    this.mode = 'chat';
    this.helper.enable('animation', false); // 舞蹈暂停,物理(裙摆/头发)继续
    // 记录骨骼基准姿势(聊天期间每帧从快照重建,避免叠加累积)
    for (const b of this._bones) {
      if (b) this._snapshots.set(b, b.quaternion.clone());
    }
    this._faceYaw = 0;
    this.mesh.rotation.y = 0;
    // 清掉 VMD 冻结的表情/口型
    this.mesh.morphTargetInfluences.fill(0);
  }

  exitChat() {
    if (this.mode !== 'chat') return;
    this.mode = 'dance';
    this.speaking = false;
    this._silentTalkRemain = 0;
    this.mesh.morphTargetInfluences.fill(0);
    this.helper.enable('animation', true);
    this._snapshots.clear();
  }

  startSpeak(silentDuration = 0) {
    this.speaking = true;
    this._speakT = 0;
    this._silentTalkRemain = silentDuration;
  }

  stopSpeak() {
    this.speaking = false;
    this._silentTalkRemain = 0;
    const infl = this.mesh.morphTargetInfluences;
    for (const idx of Object.values(this._mouthIdx)) infl[idx] = 0;
  }

  // ---------- 每帧更新(helper.update 之后调用) ----------

  postUpdate(dt, beat) {
    const infl = this.mesh.morphTargetInfluences;
    const t = performance.now() / 1000;

    // --- 1. 骨骼叠加 ---
    if (this.mode === 'dance') {
      // 聊天时的转身角度平滑回正
      if (this._faceYaw !== 0) {
        this._faceYaw *= Math.max(0, 1 - dt * 4);
        this.mesh.rotation.y = this._faceYaw;
      }
      // 节拍 bounce:上半身随鼓点轻压(动画每帧重写骨骼,叠加安全)
      if (this.boneUpper && beat && beat.flash > 0.01) {
        const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(0.055 * beat.flash, 0, 0));
        this.boneUpper.quaternion.multiply(q);
      }
      // 自动眨眼
      this._updateBlink(dt, infl, false);
    } else {
      // 聊天待机:从快照重建 + 轻微摇摆
      this._faceAudience(dt);
      const sway = 0.035;
      if (this.boneUpper) {
        const snap = this._snapshots.get(this.boneUpper);
        const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(0, 0, Math.sin(t * 0.9) * sway));
        this.boneUpper.quaternion.copy(snap).multiply(q);
      }
      if (this.boneHead) {
        const snap = this._snapshots.get(this.boneHead);
        const q = new THREE.Quaternion().setFromEuler(
          new THREE.Euler(Math.sin(t * 0.7) * 0.04 - 0.05, Math.sin(t * 0.45) * 0.1, Math.sin(t * 0.8) * 0.03)
        );
        this.boneHead.quaternion.copy(snap).multiply(q);
      }
      // 手势包络
      this._updateGesture(dt);
      // 自动眨眼(惊讶/害羞时闭眼,跳过)
      this._updateBlink(dt, infl, this.expression === 'surprised' || this.expression === 'love');
    }

    // --- 2. 表情 morph(用 max 叠加,不打断舞蹈 VMD 自带表情) ---
    const targetW = this.mode === 'chat' || this.expression !== 'neutral' ? 1 : 0;
    this._exprWeight += (targetW - this._exprWeight) * Math.min(1, dt * 5);
    if (this._exprWeight > 0.01) {
      for (const { idx, w } of (this._faceIdx[this.expression] || [])) {
        infl[idx] = Math.max(infl[idx], w * this._exprWeight);
      }
    }

    // --- 3. 口型(说话时) ---
    if (this.speaking) {
      this._speakT += dt;
      // 140ms 一个音节周期,拟随机驱动元音 morph
      const cyc = Math.floor(this._speakT / 0.14);
      const r1 = this._rand(cyc, 12.9898);
      const r2 = this._rand(cyc, 78.233);
      const r3 = this._rand(cyc, 39.391);
      infl[this._mouthIdx.a] = 0.3 + r1 * 0.7;
      infl[this._mouthIdx.i] = r2 < 0.3 ? 0.55 : 0.12;
      infl[this._mouthIdx.u] = (r3 > 0.85 ? 0.5 : 0.1);
      infl[this._mouthIdx.o] = (r1 > 0.7 ? 0.45 : 0.08);
      if (this._silentTalkRemain > 0) {
        this._silentTalkRemain -= dt;
        if (this._silentTalkRemain <= 0) this.speaking = false;
      }
    }
  }

  _rand(n, seed) {
    const x = Math.abs(Math.sin(n * seed) * 43758.5453);
    return x - Math.floor(x);
  }

  /** 聊天时全身平滑转向观众(+z):舞蹈定格时可能背对或侧对镜头,不转的话特写只能看到后脑勺。
   *  朝向取「センター→上半身→首→頭」骨骼链的复合旋转(转身主要发生在上半身);
   *  修正旋转加在整个模型上——足部 IK 与物理跟着转,不会出现身体转了脚还朝前的扭曲 */
  _faceAudience(dt) {
    if (!this._snapshots.size) return;
    const facing = new THREE.Vector3(0, 0, 1);
    for (let i = 0; i < this._bones.length; i++) {
      const snap = this._snapshots.get(this._bones[i]);
      if (!snap || !this._rest[i]) continue;
      const rel = snap.clone().multiply(this._rest[i].clone().invert());
      facing.applyQuaternion(rel);
    }
    const need = -Math.atan2(facing.x, facing.z);   // 让朝向回到 +z 所需的整体 Y 旋转
    this._faceYaw += (need - this._faceYaw) * Math.min(1, dt * 5);
    this.mesh.rotation.y = this._faceYaw;
  }

  chestWorldPos(out = new THREE.Vector3()) {
    if (this.boneUpper) return this.boneUpper.getWorldPosition(out);
    return out.set(0, 13, 0);
  }

  _updateBlink(dt, infl, skip) {
    if (this._blinkIdx < 0) return;
    this._blinkT -= dt;
    if (this._blinkT <= 0) {
      this._blinkT = 2 + Math.random() * 3.5;
      this._blinkAnim = 0.13; // 一次眨眼时长
    }
    if (this._blinkAnim > 0 && !skip) {
      this._blinkAnim -= dt;
      const p = 1 - Math.max(0, this._blinkAnim) / 0.13;
      infl[this._blinkIdx] = Math.max(infl[this._blinkIdx], Math.sin(Math.PI * Math.min(1, p)));
    }
  }

  _updateGesture(dt) {
    const g = this._gesture;
    if (!g) return;
    g.t += dt;
    const p = Math.min(1, g.t / g.dur);
    const env = Math.sin(Math.PI * p); // 0→1→0
    if (this.boneHead) {
      const snap = this._snapshots.get(this.boneHead);
      let e;
      if (g.type === 'nod')  e = new THREE.Euler(0.38 * env, 0, 0);
      if (g.type === 'tilt') e = new THREE.Euler(0, 0, 0.3 * env);
      if (g.type === 'bow')  e = new THREE.Euler(0.25 * env, 0, 0);
      this.boneHead.quaternion.copy(snap).multiply(new THREE.Quaternion().setFromEuler(e));
    }
    if (this.boneUpper && (g.type === 'bow' || g.type === 'bounce')) {
      const snap = this._snapshots.get(this.boneUpper);
      const pitch = g.type === 'bow' ? 0.5 * env : 0.08 * env;
      this.boneUpper.quaternion.copy(snap).multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(pitch, 0, 0)));
    }
    if (p >= 1) this._gesture = null;
  }
}
