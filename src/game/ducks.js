import * as THREE from 'three';
import { clamp, turnToward } from '../core/util.js';

/**
 * 鸭子的程序化行为：闲逛、给玩家让路、喂食后围到谷子边啄食。
 * 不播任何动画片段，全部靠位移 + 朝向 + 俯仰/摇摆这些基础变换合成。
 *
 * 每只鸭子被包进一个 holder：holder 负责位置与姿态（先偏航、再俯仰、再摇摆），
 * 内部模型只做一次固定校正，让"视觉中心"落在 holder 原点、"前向"对齐 holder 的 +Z。
 */

const Y = new THREE.Vector3(0, 1, 0);
const AREA = { minX: 0.2, maxX: 3.0, minZ: 3.2, maxZ: 6.2 };   // 鸭子能走的安全范围

/** 模型的前向（嘴相对髋部的方向）对应多大的偏航角；找不到骨骼就假设朝 +Z */
function forwardYaw(obj) {
  let hips = null, mouth = null;
  obj.traverse(o => {
    if (!o.isBone) return;
    if (o.name === 'Hips') hips = o;
    else if (o.name === 'Mouth') mouth = o;
  });
  if (!hips || !mouth) return 0;
  obj.updateWorldMatrix(true, true);
  const d = mouth.getWorldPosition(new THREE.Vector3()).sub(hips.getWorldPosition(new THREE.Vector3()));
  d.y = 0;
  return d.lengthSq() < 1e-8 ? 0 : Math.atan2(d.x, d.z);
}

function setup(obj, index) {
  const parent = obj.parent;
  const p0 = obj.position.clone();
  const ry0 = obj.rotation.y;

  // 在"无位移、无朝向"的状态下量出视觉中心与前向
  obj.position.set(0, 0, 0);
  obj.rotation.set(0, 0, 0);
  obj.updateMatrixWorld(true);
  const c = new THREE.Box3().setFromObject(obj).getCenter(new THREE.Vector3());
  const f0 = forwardYaw(obj);

  const holder = new THREE.Group();
  holder.rotation.order = 'YXZ';           // 先偏航，再俯仰（低头啄食），再左右摇摆
  const center = new THREE.Vector3(c.x, 0, c.z).applyAxisAngle(Y, ry0).add(new THREE.Vector3(p0.x, 0, p0.z));
  holder.position.set(center.x, 0, center.z);
  holder.rotation.y = ry0 + f0;
  parent.add(holder);
  holder.add(obj);

  const off = new THREE.Vector3(c.x, 0, c.z).applyAxisAngle(Y, -f0);
  obj.rotation.set(0, -f0, 0);
  obj.position.set(-off.x, p0.y, -off.z);

  return { holder, obj, home: { x: center.x, z: center.z }, yaw0: ry0 + f0, index };
}

/**
 * @param {THREE.Object3D[]} objects 场景里已经摆好的鸭子模型
 * @param {{quack: () => void}|null} sfx 鸭叫音效
 * @param {{x:number,z:number}} grain 谷子撒在哪
 */
export function createDucks({ objects = [], sfx = null, grain = { x: 1.95, z: 4.9 } }) {
  const ducks = objects.map((o, i) => {
    const d = setup(o, i);
    return {
      ...d,
      x: d.home.x, z: d.home.z, yaw: d.yaw0,
      state: 'idle', timer: 1 + i * 1.3, tx: d.home.x, tz: d.home.z,
      t: i * 2.1, pitch: 0
    };
  });

  function pickWander(d) {
    const a = Math.random() * Math.PI * 2;
    const r = 0.25 + Math.random() * 0.65;
    d.tx = clamp(d.home.x + Math.cos(a) * r, AREA.minX, AREA.maxX);
    d.tz = clamp(d.home.z + Math.sin(a) * r, AREA.minZ, AREA.maxZ);
  }

  /** 回到初始位置与姿态（重开一局时调用） */
  function reset() {
    for (const d of ducks) {
      d.x = d.home.x; d.z = d.home.z; d.yaw = d.yaw0;
      d.state = 'idle';
      d.timer = 1 + d.index * 1.3;
      d.pitch = 0;
      d.holder.position.set(d.x, 0, d.z);
      d.holder.rotation.set(0, d.yaw, 0);
    }
  }

  /** 喂食：每只鸭子走到谷子边，然后低头啄食 */
  function feed() {
    ducks.forEach((d, i) => {
      const a = (i / Math.max(1, ducks.length)) * Math.PI * 2 + 0.6;
      d.tx = grain.x + Math.cos(a) * 0.32;
      d.tz = grain.z + Math.sin(a) * 0.32;
      d.state = 'toGrain';
    });
    sfx?.quack({ x: grain.x, y: 0.25, z: grain.z });
  }

  /** @returns {boolean} 这一帧有没有鸭子在位移（决定要不要重算阴影；原地摇摆不算） */
  function update(dt, playerPos = null) {
    let moved = false;
    for (const d of ducks) {
      d.t += dt;
      let walking = false;
      const px = d.x, pz = d.z;
      // 玩家靠得太近就让开（正在啄食时顾不上）
      if (playerPos && d.state !== 'peck') {
        const dx = d.x - playerPos.x, dz = d.z - playerPos.z;
        const dist = Math.hypot(dx, dz);
        if (dist < 0.6) {
          const k = dist > 1e-3 ? 0.9 / dist : 0;
          d.tx = clamp(d.x + (dist > 1e-3 ? dx * k : 0.9), AREA.minX, AREA.maxX);
          d.tz = clamp(d.z + (dist > 1e-3 ? dz * k : 0), AREA.minZ, AREA.maxZ);
          if (d.state === 'idle' || d.state === 'wander') d.state = 'flee';
        }
      }

      switch (d.state) {
        case 'idle':
          d.timer -= dt;
          if (d.timer <= 0) { pickWander(d); d.state = 'wander'; }
          break;

        case 'wander':
        case 'flee':
        case 'toGrain': {
          const speed = d.state === 'wander' ? 0.45 : d.state === 'flee' ? 1.1 : 0.85;
          const dx = d.tx - d.x, dz = d.tz - d.z;
          const dist = Math.hypot(dx, dz);
          if (dist < 0.06) {
            if (d.state === 'toGrain') { d.state = 'peck'; d.timer = 7 + Math.random() * 4; }
            else { d.state = 'idle'; d.timer = 2 + Math.random() * 4; }
          } else {
            const step = Math.min(dist, speed * dt);
            d.x = clamp(d.x + (dx / dist) * step, AREA.minX, AREA.maxX);
            d.z = clamp(d.z + (dz / dist) * step, AREA.minZ, AREA.maxZ);
            d.yaw = turnToward(d.yaw, Math.atan2(dx, dz), dt * 6);
            walking = true;
          }
          break;
        }

        case 'peck':
          d.timer -= dt;
          if (Math.random() < dt * 0.25) sfx?.quack({ x: d.x, y: 0.25, z: d.z });
          if (d.timer <= 0) {
            // 吃完在谷子边挪两步
            const a = Math.random() * Math.PI * 2;
            const r = 0.3 + Math.random() * 0.35;
            d.tx = clamp(grain.x + Math.cos(a) * r, AREA.minX, AREA.maxX);
            d.tz = clamp(grain.z + Math.sin(a) * r, AREA.minZ, AREA.maxZ);
            d.state = 'wander';
          }
          break;
      }

      // 姿态：走路时左右摇摆 + 上下颠；啄食时一下一下低头
      const roll = walking ? Math.sin(d.t * 13) * 0.09 : 0;
      const bob = walking ? Math.abs(Math.sin(d.t * 13)) * 0.015 : Math.sin(d.t * 2.2) * 0.004;
      const peck = d.state === 'peck' ? Math.max(0, Math.sin(d.t * 5.2)) * 0.55 : 0;
      d.pitch += (peck - d.pitch) * Math.min(1, dt * 14);
      // 低头时把身体垫高一点，让嘴尖刚好碰到地面而不是扎进去
      d.holder.position.set(d.x, bob + d.pitch * 0.12, d.z);
      d.holder.rotation.set(d.pitch, d.yaw, roll);
      if (Math.abs(d.x - px) + Math.abs(d.z - pz) > 1e-4) moved = true;
    }
    return moved;
  }

  return {
    update, reset, feed,
    get count() { return ducks.length; },
    /** 仅供自动化验证读取 */
    state: () => ducks.map(d => ({ state: d.state, x: +d.x.toFixed(2), z: +d.z.toFixed(2) })),
    /** 仅供调试：每只鸭子的实际渲染位置与包围盒 */
    debug: () => ducks.map(d => {
      d.holder.updateWorldMatrix(true, true);
      const box = new THREE.Box3().setFromObject(d.holder);
      return {
        holder: d.holder.position.toArray().map(v => +v.toFixed(2)),
        holderVisible: d.holder.visible,
        modelVisible: d.obj.visible,
        min: box.min.toArray().map(v => +v.toFixed(2)),
        max: box.max.toArray().map(v => +v.toFixed(2)),
        inScene: !!d.holder.parent
      };
    })
  };
}
