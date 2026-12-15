/**
 * 傍晚家务循环（纯逻辑，不依赖 three / DOM，可单独验证）。
 *
 * 一局：天黑前把 5 件家务做完。每件由 1~2 步组成，每步对应一个交互点（POI）。
 * 两步的任务第一步会拿到东西（carry），第二步需要带着它（need）去交付。
 */

export const TOTAL_TIME = 240;   // 秒：天黑前的总时长

/** 交互点：世界坐标 + 触发半径（米）。半径按"角色被碰撞体挡在多远处还能摸到"定的。 */
export const POI = {
  well:  { x: -4.6, z: 1.6,  r: 2.2, label: '水井' },
  vat:   { x: 3.6,  z: 6.9,  r: 1.6, label: '水缸' },
  line:  { x: -6.2, z: 5.2,  r: 3.0, label: '晾衣绳' },
  door:  { x: 0,    z: -5.0, r: 1.8, label: '北屋门口' },
  ducks: { x: 1.95, z: 4.9,  r: 1.8, label: '鸭子' },
  stove: { x: 6.4,  z: 5.4,  r: 2.9, label: '灶台' },
  gate:  { x: 0,    z: 9.0,  r: 1.8, label: '院门' }
};

export const TASKS = [
  { id: 'water',   name: '挑水',   steps: [
    { poi: 'well', verb: '打水', carry: 'bucket', hold: 1.2 },
    { poi: 'vat',  verb: '把水倒进水缸', need: 'bucket', hold: 1.0 }
  ] },
  { id: 'clothes', name: '收衣服', steps: [
    { poi: 'line', verb: '收下衣服', carry: 'bundle', hold: 1.2 },
    { poi: 'door', verb: '把衣服送进屋', need: 'bundle', hold: 0.8 }
  ] },
  { id: 'feed',  name: '喂鸭',   steps: [{ poi: 'ducks', verb: '撒谷子喂鸭', hold: 1.0 }] },
  { id: 'fire',  name: '生火',   steps: [{ poi: 'stove', verb: '添柴生火', hold: 1.5 }] },
  { id: 'gate',  name: '关院门', steps: [{ poi: 'gate',  verb: '关上院门', hold: 1.2 }] }
];

const fmt = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;

/**
 * @param {number} totalTime 本局时长（秒）
 * @param {string[]|null} taskIds 只做这些家务；null = 全部
 */
export function createChores(totalTime = TOTAL_TIME, taskIds = null) {
  let time, finished, result, step;
  let holdKey = null;      // 正在按住的那一步（"任务 id:交互点"）
  let holdT = 0;           // 已经按住多久（秒）

  const list = taskIds ? TASKS.filter(t => taskIds.includes(t.id)) : TASKS;
  const taskOf = (id) => list.find(t => t.id === id);
  const isDone = (id) => step[id] >= taskOf(id).steps.length;
  const currentStep = (id) => {
    const t = taskOf(id);
    return step[id] < t.steps.length ? t.steps[step[id]] : null;
  };

  function reset() {
    time = totalTime;
    finished = false;
    result = null;
    step = Object.fromEntries(list.map(t => [t.id, 0]));
    holdKey = null;
    holdT = 0;
  }
  reset();

  /** 玩家当前位置能触发哪些"当前这一步"，按距离取最近的一个。 */
  function candidates(x, z) {
    const out = [];
    for (const t of list) {
      const s = currentStep(t.id);
      if (!s) continue;
      const p = POI[s.poi];
      const d = Math.hypot(x - p.x, z - p.z);
      if (d <= p.r) out.push({ task: t, step: s, poi: p, d });
    }
    return out.sort((a, b) => a.d - b.d);
  }

  /** 当前能交互的那一步（提示文案 + 已经按住多少） */
  function promptAt(x, z) {
    if (finished) return null;
    const c = candidates(x, z)[0];
    if (!c) return null;
    const need = c.step.hold ?? 0.8;
    return {
      taskId: c.task.id,
      poi: c.step.poi,
      text: `按住 E ${c.step.verb}`,
      t: `${c.task.id}:${c.step.poi}` === holdKey ? Math.min(1, holdT / need) : 0
    };
  }

  /**
   * 按住交互：按住交互键并站在范围内时进度累加，读满才算完成这一步；
   * 松手、走开或换到别的一步都会清零重来。
   *
   * @param {number} dt
   * @param {number} x 玩家位置
   * @param {number} z
   * @param {boolean} pressing 交互键是否按着
   * @returns {null | {t: number, poiId: string, poi: object, started?: boolean, done?: boolean, ev?: object}}
   */
  function hold(dt, x, z, pressing) {
    if (finished || !pressing) { holdKey = null; holdT = 0; return null; }
    const c = candidates(x, z)[0];
    if (!c) { holdKey = null; holdT = 0; return null; }
    const key = `${c.task.id}:${c.step.poi}`;
    const need = c.step.hold ?? 0.8;
    const started = key !== holdKey;
    if (started) { holdKey = key; holdT = 0; }
    holdT += dt;
    const info = { poiId: c.step.poi, poi: c.poi };
    if (holdT < need) return { ...info, t: holdT / need, started };
    holdKey = null;
    holdT = 0;
    step[c.task.id]++;
    const ev = { taskId: c.task.id, poi: c.step.poi, taskDone: isDone(c.task.id) };
    if (list.every(t => isDone(t.id))) finish('all');
    return { ...info, t: 1, started, done: true, ev };
  }

  function finish(reason) {
    finished = true;
    const left = list.filter(t => !isDone(t.id)).length;
    const done = list.length - left;
    let grade, title;
    if (reason === 'all' && time >= 60) { grade = '利索'; title = '赶在天黑前收工'; }
    else if (reason === 'all') { grade = '还行'; title = '忙到点灯才收工'; }
    else { grade = '手忙脚乱'; title = `天黑了，还有 ${left} 件没干完`; }
    // 星级：3 = 全部完成且剩 ≥60 秒；2 = 全部完成；1 = 完成一半以上；0 = 其余
    const stars = reason === 'all' ? (time >= 60 ? 3 : 2) : (done * 2 >= list.length ? 1 : 0);
    result = {
      reason, grade, title, stars,
      done, total: list.length,
      used: totalTime - time, left
    };
  }

  function update(dt) {
    if (finished) return;
    time = Math.max(0, time - dt);
    if (time <= 0) finish('timeout');
  }

  /** 手上正拿着的东西：处于"需要交付"的那一步时才有；可能同时拿着水桶和衣服 */
  function holding() {
    const out = [];
    for (const t of list) {
      const s = currentStep(t.id);
      if (s?.need && !out.includes(s.need)) out.push(s.need);
    }
    return out;
  }

  function snapshot() {
    return {
      time, total: totalTime, finished, result,
      dusk: 1 - time / totalTime,                       // 0 = 刚开工，1 = 天黑
      holding: holding(),
      tasks: list.map(t => ({
        id: t.id, name: t.name,
        done: isDone(t.id),
        step: step[t.id], steps: t.steps.length,
        hint: currentStep(t.id)?.verb ?? ''
      }))
    };
  }

  /** 存档用：剩余时间与每件家务做到第几步 */
  function serialize() {
    return { time: +time.toFixed(2), steps: { ...step } };
  }

  /** 读档：只接受属于当天的家务 id，步骤数夹在合法范围内；读不到就保持初始状态 */
  function restore(s) {
    if (!s || typeof s !== 'object') return false;
    const left = Number(s.time);
    time = Number.isFinite(left) ? Math.min(totalTime, Math.max(0, left)) : totalTime;
    for (const t of list) {
      const v = Number(s.steps?.[t.id]);
      step[t.id] = Number.isFinite(v) ? Math.min(t.steps.length, Math.max(0, Math.floor(v))) : 0;
    }
    finished = false;
    result = null;
    holdKey = null;
    holdT = 0;
    return true;
  }

  return {
    update, promptAt, hold, snapshot, restart: reset, fmt, serialize, restore,
    /** 手上正拿着的东西（读档后用来恢复手里的水桶 / 衣服，劳作姿态也靠它） */
    holding,
    /** 本局是否已结算（结算后主循环会冻结角色移动） */
    get finished() { return finished; },
    /** 仅供自动化验证：直接把剩余时间拨到 t 秒 */
    setTime(t) { time = Math.max(0, Math.min(totalTime, t)); }
  };
}
