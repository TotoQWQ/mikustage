import * as THREE from 'three';

/**
 * 追光颜色(右上角"追光"按钮循环切换,平滑过渡)。
 */
export const SPOT_TINTS = [
  { id: 'warm', name: '暖白', color: 0xfff1dc },
  { id: 'cool', name: '冷白', color: 0xe8f1ff },
  { id: 'sakura', name: '樱粉', color: 0xffd9e8 }
];

/**
 * 舞台 = 真实演唱会的样子:全场纯黑,一束追光打在歌手身上。
 *  - 人物有明暗面(背光面沉入黑暗),不再是大平光
 *  - 追光开启阴影:地板上有真实的人物影子
 *  - 背后一盏轮廓光,把人物从纯黑里勾出来
 *  - 没有任何可见灯组/光圈/粒子/背景幕
 */
export class Stage {
  constructor(scene, quality = {}) {
    this.scene = scene;
    this.quality = quality;

    // 纯黑背景,无雾
    scene.background = new THREE.Color(0x000000);

    // 极暗环境光:演唱会的黑暗里,背光面沉入阴影但仍能分辨轮廓
    scene.add(new THREE.AmbientLight(0x2b2b36, 1.0));

    // 追光:正面高位白色聚光,唯一主光源;地板留下光池与人物影子
    this.spot = new THREE.SpotLight(0xfff1dc, 130, 0, 0.3, 0.45, 1.2);
    this.spot.position.set(0, 26, 18);
    this.spot.castShadow = true;
    const sh = this.spot.shadow;
    const res = quality.shadowMap ?? 1024;
    sh.mapSize.set(res, res);
    sh.bias = -0.0006;
    sh.camera.near = 8;
    sh.camera.far = 90;
    scene.add(this.spot);

    // 轮廓光:背后高位冷光,只勾边缘
    this.rim = new THREE.SpotLight(0xbfd4ff, 70, 0, 0.6, 0.7, 1.2);
    this.rim.position.set(0, 22, -16);
    scene.add(this.rim);

    // 追光/轮廓光的追随目标(人物胸口)
    this.focus = new THREE.Object3D();
    this.focus.position.set(0, 12, 0);
    this.spot.target = this.focus;
    this.rim.target = this.focus;
    scene.add(this.focus);

    // 舞台地板:接收光池与影子
    const floor = new THREE.Mesh(
      new THREE.CircleGeometry(17, quality.floorSegments ?? 72),
      new THREE.MeshStandardMaterial({ color: 0x181822, metalness: 0.5, roughness: 0.5 })
    );
    floor.rotation.x = -Math.PI / 2;
    floor.receiveShadow = true;
    scene.add(floor);

    this._tint = new THREE.Color(SPOT_TINTS[0].color);
    this.spot.color.copy(this._tint);
  }

  /** 切换追光颜色(随后几帧平滑过渡) */
  setTheme(t) {
    this._tint = new THREE.Color(t.color);
  }

  /**
   * @param {number} dt
   * @param {{flash:number,bass:number}|null} beat 节拍检测
   * @param {THREE.Vector3} [focus] 人物胸口位置(追光与轮廓光追随)
   */
  update(dt, beat, focus) {
    if (focus) this.focus.position.lerp(focus, Math.min(1, dt * 5));

    // 追光灯位横向跟随人物:大幅走位的舞蹈也不会脱出光锥、光池永远在脚下
    if (focus) {
      this.spot.position.x += (focus.x - this.spot.position.x) * Math.min(1, dt * 5);
      this.rim.position.x += (focus.x * 0.5 - this.rim.position.x) * Math.min(1, dt * 5);
    }

    // 追光轻微呼吸(±8%),绝不爆闪;轮廓光随低频略强
    const flash = beat ? beat.flash : 0;
    const bass = beat ? beat.bass : 0;
    this.spot.intensity = 130 * (1 + flash * 0.08);
    this.rim.intensity = 70 * (1 + bass * 0.18);
    this.spot.color.lerp(this._tint, Math.min(1, dt * 5));
  }
}
