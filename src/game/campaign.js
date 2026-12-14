import { TASKS } from './tasks.js';

/**
 * 多日进度：5 天，每天家务逐步增加、时间逐步收紧，配一段爷爷的日记。
 * 进度存在 localStorage（seeHome.campaign）：已解锁到第几天、每天最好星级、当前选中哪天。
 */
const ALL = TASKS.map(t => t.id);

export const DAYS = [
  {
    day: 1, title: '第一晚', time: 180,
    tasks: ['water', 'feed', 'gate'],
    diary: '十月廿三，晴。退伍回来第三天，院子乱得下不去脚。先把水缸填上，鸭子喂了，天黑前把门闩上。'
  },
  {
    day: 2, title: '晾晒', time: 210,
    tasks: ['water', 'clothes', 'feed', 'gate'],
    diary: '十月廿四。今天太阳好，晒的衣裳该收了。缸里的水昨天用掉一半，得再挑一桶。'
  },
  {
    day: 3, title: '生火', time: 240,
    tasks: ALL,
    diary: '十月廿五。天凉得快，灶膛该生火了。柴是劈好的，就是没人点。'
  },
  {
    day: 4, title: '赶工', time: 200,
    tasks: ALL,
    diary: '十月廿六。镇上有人来借农具，得赶在人家到之前把院子收拾利索。'
  },
  {
    day: 5, title: '年关', time: 180,
    tasks: ALL,
    diary: '腊月廿八。明天就是年三十，今晚得把里外都拾掇干净。'
  }
];

const KEY = 'seeHome.campaign';
const DEFAULT = { unlocked: 1, stars: {}, current: 1 };

function load() {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return { ...DEFAULT, stars: {} };
    const s = { ...DEFAULT, ...JSON.parse(raw) };
    s.unlocked = Math.min(DAYS.length, Math.max(1, Number(s.unlocked) || 1));
    s.current = Math.min(s.unlocked, Math.max(1, Number(s.current) || 1));
    s.stars = s.stars && typeof s.stars === 'object' ? s.stars : {};
    return s;
  } catch {
    return { ...DEFAULT, stars: {} };
  }
}

export function createCampaign() {
  const state = load();
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(state)); } catch { /* 存储不可用时忽略 */ } };

  const api = {
    get total() { return DAYS.length; },
    get current() { return state.current; },
    get unlocked() { return state.unlocked; },
    get stars() { return { ...state.stars }; },
    day(n) { return DAYS.find(d => d.day === n) ?? DAYS[0]; },
    isUnlocked(n) { return n >= 1 && n <= state.unlocked; },
    starsOf(n) { return state.stars[n] ?? 0; },
    select(n) {
      if (!api.isUnlocked(n)) return false;
      state.current = n;
      save();
      return true;
    },
    /** 调试/验证用：不做解锁检查，直接把当前天设为 n */
    debugSelect(n) {
      if (n < 1 || n > DAYS.length) return false;
      state.current = n;
      save();
      return true;
    },
    /** 记录某天成绩；返回是否解锁了下一天、是否全部通关 */
    record(n, stars) {
      if (stars > (state.stars[n] ?? -1)) state.stars[n] = stars;
      let unlockedNext = false;
      // 完成第 n 天（至少 1 星）就解锁到第 n+1 天
      const target = Math.min(DAYS.length, n + 1);
      if (stars >= 1 && state.unlocked < target) {
        state.unlocked = target;
        unlockedNext = true;
      }
      save();
      return { unlockedNext, allDone: api.allDone() };
    },
    allDone() { return DAYS.every(d => (state.stars[d.day] ?? 0) >= 1); },
    /** 仅供自动化验证：重置进度 */
    reset() { state.unlocked = 1; state.current = 1; state.stars = {}; save(); }
  };
  return api;
}
