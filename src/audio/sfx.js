/**
 * 程序化音效与配乐：全部用 Web Audio 实时合成，不使用任何第三方音频文件。
 *
 * 浏览器要求用户手势后才能出声，所以首次按键/点击时要调用 unlock()。
 * 环境里没有 AudioContext（老浏览器、无头环境）时所有方法静默降级，
 * 但 stats 计数照常累加，便于自动化验证。
 *
 * 声音分层：
 *   - 事件音：脚步、交互、读条、灶火、结算、鸭叫
 *   - 环境音：风声（低通噪声 + 缓慢起伏）、虫鸣、远处犬吠
 *   - 配乐：五声音阶的拨弦音，缓慢随机游走
 *
 * 灶火与鸭叫带 3D 定位（PannerNode），音量随与镜头的距离衰减；
 * 其余声音是"玩家身边"的，不做定位。
 */
export function createSfx() {
  const stats = { steps: 0, interact: 0, fire: 0, settle: 0, ambient: 0, music: 0, quack: 0, work: 0, spatial: 0 };
  let ctx = null;
  let master = null;
  let fire = null;          // 灶火循环节点
  let muted = false;
  let volume = 0.8;

  let bedsStarted = false;
  let ambientGain = null;
  let musicGain = null;
  let ambientOn = true;
  let musicVolume = 0.5;
  let ambientTimer = null;
  let musicTimer = null;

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

  /* ---------------- 3D 定位 ---------------- */

  /** 建一个带距离衰减的定位节点；pos 为 {x, y, z}（世界坐标） */
  function panner(pos) {
    const p = ctx.createPanner();
    try { p.panningModel = 'HRTF'; } catch { p.panningModel = 'equalpower'; }
    p.distanceModel = 'inverse';
    p.refDistance = 2.5;        // 2.5 米内不衰减
    p.maxDistance = 40;
    p.rolloffFactor = 1.4;      // 10 米处大约剩 19% 音量
    setPos(p, pos);
    stats.spatial++;
    return p;
  }

  function setPos(p, pos) {
    if (!pos) return;
    const y = pos.y ?? 0.5;
    if (p.positionX) {
      p.positionX.value = pos.x; p.positionY.value = y; p.positionZ.value = pos.z;
    } else if (p.setPosition) {
      p.setPosition(pos.x, y, pos.z);
    }
  }

  /* ---------------- 环境音与配乐（常驻背景层） ---------------- */

  /** 风声：低通噪声 + 极慢的音量起伏 */
  function startWind() {
    const src = ctx.createBufferSource();
    src.buffer = noiseBuffer(4);
    src.loop = true;
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 380;
    lp.Q.value = 0.4;
    const g = ctx.createGain();
    g.gain.value = 0.05;
    const lfo = ctx.createOscillator();
    lfo.frequency.value = 0.09;
    const lfoGain = ctx.createGain();
    lfoGain.gain.value = 0.03;
    lfo.connect(lfoGain).connect(g.gain);
    src.connect(lp).connect(g).connect(ambientGain);
    src.start();
    lfo.start();
  }

  /** 虫鸣：几声高频短音 */
  function cricket() {
    const t0 = ctx.currentTime + 0.05;
    const n = 3 + Math.floor(Math.random() * 3);
    for (let i = 0; i < n; i++) {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      const t = t0 + i * 0.07;
      osc.type = 'sine';
      osc.frequency.value = 4200 + Math.random() * 500;
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(0.012, t + 0.01);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.045);
      osc.connect(g).connect(ambientGain);
      osc.start(t);
      osc.stop(t + 0.06);
    }
  }

  /** 远处犬吠：两声带通锯齿波，音量很低 */
  function dog() {
    const t0 = ctx.currentTime + 0.05;
    for (let i = 0; i < 2; i++) {
      const osc = ctx.createOscillator();
      const bp = ctx.createBiquadFilter();
      const g = ctx.createGain();
      const t = t0 + i * 0.28;
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(340, t);
      osc.frequency.exponentialRampToValueAtTime(190, t + 0.12);
      bp.type = 'bandpass';
      bp.frequency.value = 500;
      bp.Q.value = 2;
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(0.02, t + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.16);
      osc.connect(bp).connect(g).connect(ambientGain);
      osc.start(t);
      osc.stop(t + 0.2);
    }
  }

  function scheduleAmbient() {
    ambientTimer = setTimeout(() => {
      if (ctx && ctx.state === 'running' && ambientOn && !muted) {
        if (Math.random() < 0.75) cricket(); else dog();
      }
      scheduleAmbient();
    }, 2500 + Math.random() * 5000);
  }

  /** 配乐：D 大调五声音阶上的拨弦音，音高缓慢随机游走 */
  const SCALE = [293.66, 329.63, 369.99, 440.0, 493.88, 587.33, 659.25];
  let noteIdx = 3;

  function pluck(freq, t, peak = 0.09) {
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(freq, t);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(peak, t + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 1.6);
    osc.connect(g).connect(musicGain);
    osc.start(t);
    osc.stop(t + 1.7);
  }

  function scheduleMusic() {
    musicTimer = setTimeout(() => {
      if (ctx && ctx.state === 'running' && musicVolume > 0 && !muted) {
        noteIdx = Math.min(SCALE.length - 1, Math.max(0, noteIdx + Math.floor(Math.random() * 3) - 1));
        const t0 = ctx.currentTime + 0.05;
        pluck(SCALE[noteIdx], t0);
        if (Math.random() < 0.35) pluck(SCALE[Math.max(0, noteIdx - 2)] / 2, t0 + 0.02, 0.05);
        stats.music++;
      }
      scheduleMusic();
    }, 1400 + Math.random() * 1600);
  }

  /** 首次解锁后启动背景层（只启动一次） */
  function startBeds() {
    if (bedsStarted || !ctx) return;
    bedsStarted = true;
    ambientGain = ctx.createGain();
    ambientGain.gain.value = ambientOn ? 1 : 0;
    ambientGain.connect(master);
    musicGain = ctx.createGain();
    musicGain.gain.value = musicVolume;
    musicGain.connect(master);
    startWind();
    stats.ambient++;
    scheduleAmbient();
    scheduleMusic();
  }

  return {
    stats,
    get muted() { return muted; },
    get volume() { return volume; },
    get musicVolume() { return musicVolume; },
    get ambient() { return ambientOn; },
    /** AudioContext 状态（'none' = 环境里没有音频设备）；配乐只在 running 时才排程 */
    get state() { return ctx ? ctx.state : 'none'; },
    setMuted(m) {
      muted = !!m;
      applyGain();
    },
    /** 主音量 0..1 */
    setVolume(v) {
      volume = Math.min(1, Math.max(0, Number(v) || 0));
      applyGain();
    },
    /** 配乐音量 0..1 */
    setMusicVolume(v) {
      musicVolume = Math.min(1, Math.max(0, Number(v) || 0));
      if (musicGain) musicGain.gain.value = musicVolume;
    },
    /** 环境音开关 */
    setAmbient(on) {
      ambientOn = !!on;
      if (ambientGain) ambientGain.gain.value = ambientOn ? 1 : 0;
    },

    /** 每帧调用：把听者放到相机位置（Web Audio 与 three.js 都是 Y 朝上、右手系） */
    setListener(pos, fwd) {
      if (!ctx) return;
      const l = ctx.listener;
      if (l.positionX) {
        l.positionX.value = pos.x; l.positionY.value = pos.y; l.positionZ.value = pos.z;
        l.forwardX.value = fwd.x; l.forwardY.value = fwd.y; l.forwardZ.value = fwd.z;
        l.upX.value = 0; l.upY.value = 1; l.upZ.value = 0;
      } else if (l.setPosition) {
        l.setPosition(pos.x, pos.y, pos.z);
        l.setOrientation(fwd.x, fwd.y, fwd.z, 0, 1, 0);
      }
    },

    /** 首次用户手势时调用，解除浏览器的自动播放限制，并启动环境音与配乐 */
    unlock() {
      const c = ensure();
      if (!c) return;
      if (c.state === 'suspended') c.resume().catch(() => {});
      startBeds();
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

    /** 读条过程中的轻微"笃笃"声 */
    work() {
      stats.work++;
      if (muted || !ensure()) return;
      tone(300 + Math.random() * 40, ctx.currentTime, 0.05, 'triangle', 0.07);
    },

    /** 鸭叫：锯齿波过带通，音高和共振峰一起下滑；pos 给了就做 3D 定位 */
    quack(pos = null) {
      stats.quack++;
      if (muted || !ensure()) return;
      const t0 = ctx.currentTime;
      const osc = ctx.createOscillator();
      const bp = ctx.createBiquadFilter();
      const g = ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(520, t0);
      osc.frequency.exponentialRampToValueAtTime(360, t0 + 0.14);
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(1100, t0);
      bp.frequency.exponentialRampToValueAtTime(700, t0 + 0.14);
      bp.Q.value = 3;
      g.gain.setValueAtTime(0.0001, t0);
      g.gain.exponentialRampToValueAtTime(0.07, t0 + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.16);
      osc.connect(bp).connect(g);
      if (pos) g.connect(panner(pos)).connect(master); else g.connect(master);
      osc.start(t0);
      osc.stop(t0 + 0.2);
    },

    /** 灶火：低通噪声循环，开/关带淡入淡出；pos 给了就做 3D 定位 */
    setFire(on, pos = null) {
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
        src.connect(filter).connect(g);
        const pn = pos ? panner(pos) : null;
        if (pn) g.connect(pn).connect(master); else g.connect(master);
        src.start();
        fire = { src, g, pn };
      } else if (!on && fire) {
        const { src, g, pn } = fire;
        fire = null;
        g.gain.cancelScheduledValues(ctx.currentTime);
        g.gain.setValueAtTime(Math.max(g.gain.value, 0.0001), ctx.currentTime);
        g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.4);
        src.stop(ctx.currentTime + 0.45);
        if (pn) setTimeout(() => pn.disconnect(), 600);
      }
    },

    /** 灶火噼啪：着着火时由主循环随机触发（跟着灶火一起定位） */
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
      src.connect(filter).connect(g);
      if (fire.pn) g.connect(fire.pn); else g.connect(master);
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
