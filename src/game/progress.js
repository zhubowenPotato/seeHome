import { read, write, remove } from '../core/store.js';

/**
 * 当天进度存档（局内进度）：刷新页面或切走窗口后回来，可以接着上次做到的地方做。
 * 每天一份，存在 localStorage（seeHome.day.<n>）；当天结算或重开时清除。
 */
const VERSION = 1;
const KEY = (n) => `seeHome.day.${n}`;

export const saveDayProgress = (n, data) => write(KEY(n), { v: VERSION, day: n, at: Date.now(), ...data });

export function loadDayProgress(n) {
  const d = read(KEY(n), null);
  return d && d.v === VERSION && d.day === n ? d : null;
}

export const clearDayProgress = (n) => remove(KEY(n));
