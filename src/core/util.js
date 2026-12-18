/**
 * 通用小工具：数学、格式化、随机数。全项目共用，避免各模块各写一份。
 */

export const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

/** 把角度差折到 (-π, π] */
export const angDiff = (a) => Math.atan2(Math.sin(a), Math.cos(a));

/** 朝目标角度转，最多转 maxStep 弧度 */
export function turnToward(cur, target, maxStep) {
  const d = angDiff(target - cur);
  return cur + clamp(d, -maxStep, maxStep);
}

export const mmss = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;

export const stars = (n) => '★'.repeat(n) + '☆'.repeat(Math.max(0, 3 - n));

/** 固定种子随机（mulberry32）：保证每次构建出的场景完全一致 */
export function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const $ = (id) => document.getElementById(id);
