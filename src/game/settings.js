import { read, write, writeRaw, readRaw } from '../core/store.js';

/**
 * 设置与存档（localStorage）。
 *
 *   seeHome.settings  { quality: 'auto'|'low'|'med'|'high', volume, muted, music, ambient }
 *   seeHome.best      { stars, used, date }        最佳成绩
 *   seeHome.tutorial  'done'                       新手引导是否已完成
 */
const KEY = { settings: 'seeHome.settings', best: 'seeHome.best', tutorial: 'seeHome.tutorial' };
const DEFAULT = { quality: 'auto', volume: 0.8, muted: false, music: 0.5, ambient: true };

export function createSettings() {
  const state = read(KEY.settings, DEFAULT);
  if (!['auto', 'low', 'med', 'high'].includes(state.quality)) state.quality = 'auto';
  state.volume = Math.min(1, Math.max(0, Number(state.volume) || 0));
  state.muted = !!state.muted;
  state.music = Math.min(1, Math.max(0, Number(state.music ?? DEFAULT.music)));
  state.ambient = state.ambient !== false;

  const set = (k, v) => { state[k] = v; write(KEY.settings, state); };
  return {
    get quality() { return state.quality; },
    get volume() { return state.volume; },
    get muted() { return state.muted; },
    get music() { return state.music; },
    get ambient() { return state.ambient; },
    setQuality: (q) => set('quality', q),
    setVolume: (v) => set('volume', Math.min(1, Math.max(0, v))),
    setMuted: (m) => set('muted', !!m),
    setMusic: (v) => set('music', Math.min(1, Math.max(0, v))),
    setAmbient: (on) => set('ambient', !!on)
  };
}

/** 最佳成绩：stars 越多越好；同星数用时越短越好。 */
export function loadBest() {
  const b = read(KEY.best, null);
  return b && typeof b.stars === 'number' ? b : null;
}

/** @returns {{best: object|null, isNew: boolean}} */
export function saveBest(result) {
  const prev = loadBest();
  const isNew = !prev || result.stars > prev.stars ||
    (result.stars === prev.stars && result.used < prev.used);
  if (isNew) write(KEY.best, { stars: result.stars, used: Math.round(result.used), date: new Date().toISOString() });
  return { best: isNew ? loadBest() : prev, isNew };
}

export const isTutorialDone = () => readRaw(KEY.tutorial) === 'done';
export const markTutorialDone = () => writeRaw(KEY.tutorial, 'done');
