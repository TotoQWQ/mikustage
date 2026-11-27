/**
 * 设备画质分级:按输入方式/UA/DPR 自动选择渲染预算。
 * 手机(pointer:coarse 或移动 UA)降低分辨率上限、粒子数、几何细分,
 * 关闭抗锯齿(高 DPR 下收益很小,开销大)。
 */
export function detectProfile() {
  const coarse = typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches;
  const mobileUA = /Android|iPhone|iPad|Mobile|HarmonyOS/i.test(navigator.userAgent || '');
  const isMobile = coarse || mobileUA;
  const dpr = devicePixelRatio || 1;

  return {
    isMobile,
    // 手机 DPR 普遍 2~4,全分辨率跑不动;封顶到 1.75
    pixelRatioCap: isMobile ? Math.min(dpr, 1.75) : Math.min(dpr, 2),
    antialias: isMobile ? dpr < 2 : true,
    particles: { a: isMobile ? 70 : 150, b: isMobile ? 50 : 120 },
    // 阴影贴图分辨率
    shadowMap: isMobile ? 512 : 1024,
    ringSegments: isMobile ? 48 : 96,
    floorSegments: isMobile ? 40 : 72,
    outline: true
  };
}
