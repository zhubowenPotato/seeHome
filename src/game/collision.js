import * as THREE from 'three';

/**
 * 静态碰撞：把场景里各构筑物/道具的世界包围盒当作 XZ 平面上的 AABB，
 * 角色用圆形近似，逐个推出重叠。够用且开销极低（几十个盒子）。
 */

const _box = new THREE.Box3();

const PLAYER_HEIGHT = 1.7;   // 头顶以上的物件（灯笼）不挡路
const STEP_HEIGHT = 0.5;     // 脚踝高的小物件（草丛、鸭子、木桶）可以直接跨过

/**
 * @param {THREE.Object3D[]} roots 只收集这些根节点下的顶层对象
 * @returns {{boxes: THREE.Box3[], bounds: {minX:number,maxX:number,minZ:number,maxZ:number}}}
 */
export function collectColliders(roots) {
  const boxes = [];
  for (const root of roots) {
    root.updateMatrixWorld(true);
    for (const child of root.children) {
      _box.setFromObject(child);
      if (_box.isEmpty()) continue;
      if (_box.max.y - _box.min.y < 0.25) continue;   // 太薄（压顶、地面装饰）
      if (_box.min.y > PLAYER_HEIGHT) continue;       // 够不着
      if (_box.max.y < STEP_HEIGHT) continue;         // 跨得过去
      boxes.push(_box.clone());
    }
  }
  return { boxes };
}

/**
 * 把半径 r 的圆从所有 AABB 里推出来（XZ 平面），迭代几次处理夹角。
 * @returns {{x:number, z:number, hit:boolean}}
 */
export function resolveCircle(x, z, r, boxes, iterations = 3) {
  let hit = false;
  for (let it = 0; it < iterations; it++) {
    let moved = false;
    for (const b of boxes) {
      // 圆心到盒子的最近点
      const cx = Math.min(Math.max(x, b.min.x), b.max.x);
      const cz = Math.min(Math.max(z, b.min.z), b.max.z);
      let dx = x - cx, dz = z - cz;
      const d2 = dx * dx + dz * dz;
      if (d2 >= r * r) continue;
      hit = true; moved = true;
      if (d2 > 1e-8) {
        const d = Math.sqrt(d2);
        const push = r - d;
        x += (dx / d) * push;
        z += (dz / d) * push;
      } else {
        // 圆心在盒子内部：沿最近的边推出去
        const toMinX = x - b.min.x, toMaxX = b.max.x - x;
        const toMinZ = z - b.min.z, toMaxZ = b.max.z - z;
        const m = Math.min(toMinX, toMaxX, toMinZ, toMaxZ);
        if (m === toMinX) x = b.min.x - r;
        else if (m === toMaxX) x = b.max.x + r;
        else if (m === toMinZ) z = b.min.z - r;
        else z = b.max.z + r;
      }
    }
    if (!moved) break;
  }
  return { x, z, hit };
}
