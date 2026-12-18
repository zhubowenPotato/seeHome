/**
 * localStorage 读写：隐私模式或存储被禁用时退化为内存态，不影响游戏。
 */
const mem = new Map();

function raw(key) {
  try { return localStorage.getItem(key); } catch { return mem.get(key) ?? null; }
}

/** 读原始字符串（不做 JSON 解析） */
export const readRaw = (key) => raw(key);

/** 读对象；读不到或解析失败时返回 fallback 的浅拷贝 */
export function read(key, fallback) {
  try {
    const s = raw(key);
    return s ? { ...fallback, ...JSON.parse(s) } : { ...fallback };
  } catch {
    return { ...fallback };
  }
}

export function write(key, value) {
  const s = JSON.stringify(value);
  mem.set(key, s);
  try { localStorage.setItem(key, s); } catch { /* 存储不可用时忽略 */ }
}

export function writeRaw(key, value) {
  mem.set(key, value);
  try { localStorage.setItem(key, value); } catch { /* 忽略 */ }
}

export function remove(key) {
  mem.delete(key);
  try { localStorage.removeItem(key); } catch { /* 忽略 */ }
}
