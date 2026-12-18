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
  let ctx = null, master = null, fire = null;
  let muted = false, volume = 0.8, musicVolume = 0.5, ambientOn = true;
  let bedsStarted = false, ambientGain = null, musicGain = null;
  const noiseCache = new Map();

  const applyGain = () => { if (master) master.gain.value = muted ? 0 : 0.6 * volume; };

  function ensure() {
    if (ctx) return ctx;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    try { ctx = new AC(); } catch { return null; }
    master = ctx.createGain();
    applyGain();
    master.connect(ctx.destination);
    return ctx;
  }

  function noiseBuffer(seconds) {
    if (!noiseCache.has(seconds)) {
      const n = Math.max(1, Math.floor(ctx.sampleRate * seconds));
      const buf = ctx.createBuffer(1, n, ctx.sampleRate);
      const d = buf.getChannelData(0);
      for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
      noiseCache.set(seconds, buf);
    }
    return noiseCache.get(seconds);
  }

  /** 一个带包络的振荡器声部：可滑音、可挂滤波器、可指定输出 */
  function voice({ type = 'sine', f, f1, t = ctx.currentTime, dur, peak, attack = 0.012, filter, q, out = master }) {
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(f, t);
    if (f1) osc.frequency.exponentialRampToValueAtTime(f1, t + dur * 0.85);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(peak, t + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    let node = osc;
    if (filter) {
      const bq = ctx.createBiquadFilter();
      bq.type = filter.type;
      bq.frequency.setValueAtTime(filter.f, t);
      if (filter.f1) bq.frequency.exponentialRampToValueAtTime(filter.f1, t + dur * 0.85);
      bq.Q.value = q ?? 1;
      node = node.connect(bq);
    }
    node.connect(g).connect(out);
    osc.start(t);
    osc.stop(t + dur + 0.02);
  }

  /** 一段带包络的滤波噪声（脚步、噼啪、风声）。loop 为真时只做淡入、不做衰减。 */
  function noise({ t = ctx.currentTime, dur, peak, type = 'bandpass', f, q = 1, attack = 0, out = master, loop = false }) {
    const src = ctx.createBufferSource();
    src.buffer = noiseBuffer(dur);
    src.loop = loop;
    const bq = ctx.createBiquadFilter();
    bq.type = type;
    bq.frequency.value = f;
    bq.Q.value = q;
    const g = ctx.createGain();
    g.gain.setValueAtTime(attack ? 0.0001 : peak, t);
    if (attack) g.gain.exponentialRampToValueAtTime(peak, t + attack);
    if (!loop) g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(bq).connect(g).connect(out);
    src.start(t);
    if (!loop) src.stop(t + dur + 0.02);
    return { src, g };
  }

  /** 建一个定位节点并接到主输出；pos 为空则返回 null（不做定位） */
  function spatial(pos) {
    if (!pos) return null;
    const p = panner(pos);
    p.connect(master);
    return p;
  }

  /** 带距离衰减的 3D 定位节点；pos 为 {x, y, z}（世界坐标） */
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

  const SCALE = [293.66, 329.63, 369.99, 440.0, 493.88, 587.33, 659.25];   // D 大调五声音阶
  let noteIdx = 3;
  let timers = [];

  const loop = (fn, ms) => { const id = setTimeout(fn, ms); timers.push(id); return id; };

  function cricket() {
    const t0 = ctx.currentTime + 0.05;
    const n = 3 + Math.floor(Math.random() * 3);
    for (let i = 0; i < n; i++) {
      voice({ f: 4200 + Math.random() * 500, t: t0 + i * 0.07, dur: 0.045, peak: 0.012, attack: 0.01, out: ambientGain });
    }
  }

  function dog() {
    const t0 = ctx.currentTime + 0.05;
    for (let i = 0; i < 2; i++) {
      voice({
        type: 'sawtooth', f: 340, f1: 190, t: t0 + i * 0.28, dur: 0.16, peak: 0.02, attack: 0.02,
        filter: { type: 'bandpass', f: 500 }, q: 2, out: ambientGain
      });
    }
  }

  const scheduleAmbient = () => loop(() => {
    if (ctx.state === 'running' && ambientOn && !muted) {
      if (Math.random() < 0.75) cricket(); else dog();
    }
    scheduleAmbient();
  }, 2500 + Math.random() * 5000);

  const scheduleMusic = () => loop(() => {
    if (ctx.state === 'running' && musicVolume > 0 && !muted) {
      noteIdx = Math.min(SCALE.length - 1, Math.max(0, noteIdx + Math.floor(Math.random() * 3) - 1));
      const t0 = ctx.currentTime + 0.05;
      voice({ type: 'triangle', f: SCALE[noteIdx], t: t0, dur: 1.6, peak: 0.09, attack: 0.02, out: musicGain });
      if (Math.random() < 0.35) {
        voice({ type: 'triangle', f: SCALE[Math.max(0, noteIdx - 2)] / 2, t: t0 + 0.02, dur: 1.6, peak: 0.05, attack: 0.02, out: musicGain });
      }
      stats.music++;
    }
    scheduleMusic();
  }, 1400 + Math.random() * 1600);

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
    // 风声：低通噪声 + 极慢的音量起伏
    const wind = noise({ dur: 4, peak: 0.05, type: 'lowpass', f: 380, q: 0.4, attack: 0.01, out: ambientGain, loop: true });
    const lfo = ctx.createOscillator();
    lfo.frequency.value = 0.09;
    const lfoGain = ctx.createGain();
    lfoGain.gain.value = 0.03;
    lfo.connect(lfoGain).connect(wind.g.gain);
    lfo.start();
    stats.ambient++;
    scheduleAmbient();
    scheduleMusic();
  }

  /** 没声音或不该出声时返回 true（调用方直接记账后返回） */
  const off = (needCtx = true) => muted || (needCtx && !ensure());

  return {
    stats,
    get muted() { return muted; },
    get volume() { return volume; },
    get musicVolume() { return musicVolume; },
    get ambient() { return ambientOn; },
    /** AudioContext 状态（'none' = 环境里没有音频设备）；配乐只在 running 时才排程 */
    get state() { return ctx ? ctx.state : 'none'; },

    setMuted(m) { muted = !!m; applyGain(); },
    setVolume(v) { volume = Math.min(1, Math.max(0, Number(v) || 0)); applyGain(); },
    setMusicVolume(v) { musicVolume = Math.min(1, Math.max(0, Number(v) || 0)); if (musicGain) musicGain.gain.value = musicVolume; },
    setAmbient(on) { ambientOn = !!on; if (ambientGain) ambientGain.gain.value = ambientOn ? 1 : 0; },

    /** 每帧调用：把听者放到相机位置（Web Audio 与 three.js 都是 Y 朝上、右手系） */
    setListener(pos, fwd) {
      if (!ctx) return;
      const l = ctx.listener;
      if (l.positionX) {
        l.positionX.value = pos.x; l.positionY.value = pos.y; l.positionZ.value = pos.z;
        l.forwardX.value = fwd.x; l.forwardY.value = fwd.y; l.forwardZ.value = fwd.z;
        l.upX.value = 0; l.upY.value = 1; l.upZ.value = 0;
      } else {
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
      if (off()) return;
      noise({ dur: 0.09, peak: running ? 0.28 : 0.2, f: 320 + Math.random() * 160, q: 1.2 });
    },

    /** 交互：两声短音 */
    interact() {
      stats.interact++;
      if (off()) return;
      const t0 = ctx.currentTime;
      voice({ type: 'triangle', f: 660, t: t0, dur: 0.09, peak: 0.18 });
      voice({ type: 'triangle', f: 880, t: t0 + 0.07, dur: 0.12, peak: 0.16 });
    },

    /** 读条过程中的轻微"笃笃"声 */
    work() {
      stats.work++;
      if (off()) return;
      voice({ type: 'triangle', f: 300 + Math.random() * 40, dur: 0.05, peak: 0.07 });
    },

    /** 鸭叫：锯齿波过带通，音高和共振峰一起下滑；pos 给了就做 3D 定位 */
    quack(pos = null) {
      stats.quack++;
      if (off()) return;
      voice({
        type: 'sawtooth', f: 520, f1: 360, dur: 0.16, peak: 0.07, attack: 0.02,
        filter: { type: 'bandpass', f: 1100, f1: 700 }, q: 3,
        out: spatial(pos) ?? master
      });
    },

    /** 灶火：低通噪声循环，开/关带淡入淡出；pos 给了就做 3D 定位 */
    setFire(on, pos = null) {
      if (on) stats.fire++;
      if (!ensure()) return;
      if (on && !fire) {
        const pn = spatial(pos);
        const { src, g } = noise({ dur: 2, peak: 0.12, type: 'lowpass', f: 520, attack: 0.6, loop: true, out: pn ?? master });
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
      noise({ dur: 0.04, peak: 0.12 + Math.random() * 0.12, type: 'highpass', f: 1800, out: fire.pn ?? master });
    },

    /** 结算提示音：按评级不同 */
    settle(grade) {
      stats.settle++;
      if (off()) return;
      const t0 = ctx.currentTime + 0.05;
      const seq = grade === '利索' ? [523, 659, 784, 1047]
        : grade === '还行' ? [523, 659]
        : [392, 330, 262];
      const type = grade === '利索' || grade === '还行' ? 'triangle' : 'sine';
      seq.forEach((f, i) => voice({ type, f, t: t0 + i * (grade === '利索' ? 0.11 : 0.15), dur: 0.3, peak: 0.2 }));
    },

    /** 停掉背景层的排程（测试收尾用） */
    stopAll() { timers.forEach(clearTimeout); timers = []; }
  };
}
