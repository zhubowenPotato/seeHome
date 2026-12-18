import { QUALITY } from './pipeline.js';

/**
 * 画质档位与自动降档。
 *
 * 不指定 ?q= 且设置里是"自动"时启用：每 2 秒算一次真实帧率，
 * 连续两个窗口低于 28 fps 就降一档（高 → 中 → 低），只降不升，避免来回抖动。
 * 手动选档或带 ?q= 会关闭自动。
 */

export const ORDER = ['high', 'med', 'low'];
export const LABEL = { high: '高', med: '中', low: '低' };

/** 每隔几帧刷新一次阴影贴图（静态院子不需要每帧重算） */
export const SHADOW_EVERY = { high: 1, med: 2, low: 3 };

/**
 * @param {(q: object, name: string) => void} apply 真正切换画质（渲染管线 + 阴影贴图）
 * @param {(text: string) => void} note            在 HUD 上提示降档原因
 */
export function createQuality({ apply, note }) {
  const perf = {
    quality: 'high',
    auto: true,
    fps: 0,
    frames: 0,
    acc: 0,
    slowWindows: 0,
    warmup: 2,            // 跳过着色器编译阶段
    last: performance.now(),
    downgrades: []
  };

  /** 每帧调用，统计真实帧率并在必要时降档 */
  function track(now) {
    const real = (now - perf.last) / 1000;
    perf.last = now;
    if (perf.warmup > 0) { perf.warmup -= real; return; }
    perf.frames++;
    perf.acc += real;
    if (perf.acc < 2) return;
    perf.fps = perf.frames / perf.acc;
    perf.frames = 0;
    perf.acc = 0;
    if (!perf.auto) return;
    perf.slowWindows = perf.fps < 28 ? perf.slowWindows + 1 : 0;
    if (perf.slowWindows < 2) return;
    perf.slowWindows = 0;
    const i = ORDER.indexOf(perf.quality);
    if (i >= ORDER.length - 1) return;              // 已经是最低档
    perf.quality = ORDER[i + 1];
    perf.downgrades.push({ to: perf.quality, fps: +perf.fps.toFixed(1) });
    apply(QUALITY[perf.quality], perf.quality);
    note(`帧率偏低（${perf.fps.toFixed(0)} fps），已自动降到「${LABEL[perf.quality]}」画质`);
  }

  /** 应用设置里的画质：'auto' 从高画质起步并允许自动降档，否则固定档位 */
  function use(q, { silent = false } = {}) {
    perf.auto = q === 'auto';
    perf.quality = perf.auto ? 'high' : q;
    apply(QUALITY[perf.quality], perf.quality);
    if (silent) return;
    note(perf.auto ? '自动画质：帧率偏低时会自动降档' : '');
  }

  return { perf, track, use };
}
