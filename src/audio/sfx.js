/**
 * 程序化音效：全部用 Web Audio 实时合成，不使用任何第三方音频文件。
 *
 * 浏览器要求用户手势后才能出声，所以首次按键/点击时要调用 unlock()。
 * 环境里没有 AudioContext（老浏览器、无头环境）时所有方法静默降级，
 * 但 stats 计数照常累加，便于自动化验证。
 */
export function createSfx() {
  const stats = { steps: 0, interact: 0, fire: 0, settle: 0 };
  let ctx = null;
  let master = null;
  let fire = null;          // 灶火循环节点
  let muted = false;
  let volume = 0.8;

  function applyGain() {
    if (master) master.gain.value = muted ? 0 : 0.6 * volume;
  }

  function ensure() {
    if (ctx) return ctx;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    try { ctx = new AC(); } catch { ctx = null; return null; }
    master = ctx.createGain();
    applyGain();
    master.connect(ctx.destination);
    return ctx;
  }

  function noiseBuffer(seconds) {
    const n = Math.max(1, Math.floor(ctx.sampleRate * seconds));
    const buf = ctx.createBuffer(1, n, ctx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
    return buf;
  }

  function tone(freq, t0, dur, type = 'sine', peak = 0.2) {
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(peak, t0 + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(g).connect(master);
    osc.start(t0);
    osc.stop(t0 + dur + 0.02);
  }

  return {
    stats,
    get muted() { return muted; },
    get volume() { return volume; },
    setMuted(m) {
      muted = !!m;
      applyGain();
    },
    /** 主音量 0..1 */
    setVolume(v) {
      volume = Math.min(1, Math.max(0, Number(v) || 0));
      applyGain();
    },

    /** 首次用户手势时调用，解除浏览器的自动播放限制 */
    unlock() {
      const c = ensure();
      if (c && c.state === 'suspended') c.resume().catch(() => {});
    },

    /** 脚步：短促的带通噪声，音高每次随机 */
    step(running = false) {
      stats.steps++;
      if (muted || !ensure()) return;
      const t0 = ctx.currentTime;
      const src = ctx.createBufferSource();
      src.buffer = noiseBuffer(0.09);
      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.value = 320 + Math.random() * 160;
      filter.Q.value = 1.2;
      const g = ctx.createGain();
      g.gain.setValueAtTime(running ? 0.28 : 0.2, t0);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.08);
      src.connect(filter).connect(g).connect(master);
      src.start(t0);
    },

    /** 交互：两声短音 */
    interact() {
      stats.interact++;
      if (muted || !ensure()) return;
      const t0 = ctx.currentTime;
      tone(660, t0, 0.09, 'triangle', 0.18);
      tone(880, t0 + 0.07, 0.12, 'triangle', 0.16);
    },

    /** 灶火：低通噪声循环，开/关带淡入淡出 */
    setFire(on) {
      if (on) stats.fire++;
      if (!ensure()) return;
      if (on && !fire) {
        const src = ctx.createBufferSource();
        src.buffer = noiseBuffer(2);
        src.loop = true;
        const filter = ctx.createBiquadFilter();
        filter.type = 'lowpass';
        filter.frequency.value = 520;
        const g = ctx.createGain();
        g.gain.setValueAtTime(0.0001, ctx.currentTime);
        g.gain.exponentialRampToValueAtTime(0.12, ctx.currentTime + 0.6);
        src.connect(filter).connect(g).connect(master);
        src.start();
        fire = { src, g };
      } else if (!on && fire) {
        const { src, g } = fire;
        fire = null;
        g.gain.cancelScheduledValues(ctx.currentTime);
        g.gain.setValueAtTime(Math.max(g.gain.value, 0.0001), ctx.currentTime);
        g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.4);
        src.stop(ctx.currentTime + 0.45);
      }
    },

    /** 灶火噼啪：着着火时由主循环随机触发 */
    crackle() {
      if (muted || !ctx || !fire) return;
      const t0 = ctx.currentTime;
      const src = ctx.createBufferSource();
      src.buffer = noiseBuffer(0.04);
      const filter = ctx.createBiquadFilter();
      filter.type = 'highpass';
      filter.frequency.value = 1800;
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.12 + Math.random() * 0.12, t0);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.035);
      src.connect(filter).connect(g).connect(master);
      src.start(t0);
    },

    /** 结算提示音：按评级不同 */
    settle(grade) {
      stats.settle++;
      if (muted || !ensure()) return;
      const t0 = ctx.currentTime + 0.05;
      if (grade === '利索') {
        [523, 659, 784, 1047].forEach((f, i) => tone(f, t0 + i * 0.11, 0.28, 'triangle', 0.2));
      } else if (grade === '还行') {
        [523, 659].forEach((f, i) => tone(f, t0 + i * 0.14, 0.3, 'triangle', 0.18));
      } else {
        [392, 330, 262].forEach((f, i) => tone(f, t0 + i * 0.16, 0.34, 'sine', 0.2));
      }
    }
  };
}
