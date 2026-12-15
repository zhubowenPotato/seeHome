/**
 * 设置与存档（localStorage）。
 *
 * 键名：
 *   seeHome.settings  { quality: 'auto'|'low'|'med'|'high', volume: 0..1, muted: bool,
 *                       music: 0..1, ambient: bool }
 *   seeHome.best      { stars, used, date }        最佳成绩
 *   seeHome.tutorial  'done'                       新手引导是否已完成
 *
 * 读写都做了容错：隐私模式或存储被禁用时退化为内存态，不影响游戏。
 */
const KEY = {
  settings: 'seeHome.settings',
  best: 'seeHome.best',
  tutorial: 'seeHome.tutorial'
};

function read(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    return raw ? { ...fallback, ...JSON.parse(raw) } : { ...fallback };
  } catch {
    return { ...fallback };
  }
}

function write(key, value) {
  try { localStorage.setItem(key, JSON.stringify(value)); } catch { /* 存储不可用时忽略 */ }
}

const DEFAULT_SETTINGS = { quality: 'auto', volume: 0.8, muted: false, music: 0.5, ambient: true };

export function createSettings() {
  const state = read(KEY.settings, DEFAULT_SETTINGS);
  if (!['auto', 'low', 'med', 'high'].includes(state.quality)) state.quality = 'auto';
  state.volume = Math.min(1, Math.max(0, Number(state.volume) || 0));
  state.muted = !!state.muted;
  state.music = Math.min(1, Math.max(0, Number(state.music ?? DEFAULT_SETTINGS.music)));
  state.ambient = state.ambient !== false;

  return {
    get quality() { return state.quality; },
    get volume() { return state.volume; },
    get muted() { return state.muted; },
    get music() { return state.music; },
    get ambient() { return state.ambient; },
    setQuality(q) { state.quality = q; write(KEY.settings, state); },
    setVolume(v) { state.volume = Math.min(1, Math.max(0, v)); write(KEY.settings, state); },
    setMuted(m) { state.muted = !!m; write(KEY.settings, state); },
    setMusic(v) { state.music = Math.min(1, Math.max(0, v)); write(KEY.settings, state); },
    setAmbient(on) { state.ambient = !!on; write(KEY.settings, state); }
  };
}

/** 最佳成绩：stars 越多越好；同星数用时越短越好。 */
export function loadBest() {
  const b = read(KEY.best, null);
  if (!b || typeof b.stars !== 'number') return null;
  return b;
}

/** @returns {{best: object|null, isNew: boolean}} */
export function saveBest(result) {
  const prev = loadBest();
  const isNew = !prev || result.stars > prev.stars ||
    (result.stars === prev.stars && result.used < prev.used);
  if (isNew) write(KEY.best, { stars: result.stars, used: Math.round(result.used), date: new Date().toISOString() });
  return { best: isNew ? loadBest() : prev, isNew };
}

export function isTutorialDone() {
  try { return localStorage.getItem(KEY.tutorial) === 'done'; } catch { return false; }
}

export function markTutorialDone() {
  try { localStorage.setItem(KEY.tutorial, 'done'); } catch { /* 忽略 */ }
}
