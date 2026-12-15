/**
 * 当天进度存档（局内进度）：刷新页面或切走窗口后回来，可以接着上次做到的地方做。
 * 每天一份，存在 localStorage（seeHome.day.<n>）；当天结算或重开时清除。
 * 读写都做了容错：存储不可用时静默降级，不影响游戏。
 */
const VERSION = 1;
const KEY = (n) => `seeHome.day.${n}`;

export function saveDayProgress(n, data) {
  try {
    localStorage.setItem(KEY(n), JSON.stringify({ v: VERSION, day: n, at: Date.now(), ...data }));
  } catch { /* 存储不可用时忽略 */ }
}

export function loadDayProgress(n) {
  try {
    const raw = localStorage.getItem(KEY(n));
    if (!raw) return null;
    const d = JSON.parse(raw);
    return d && d.v === VERSION && d.day === n ? d : null;
  } catch {
    return null;
  }
}

export function clearDayProgress(n) {
  try { localStorage.removeItem(KEY(n)); } catch { /* 忽略 */ }
}
