import * as THREE from 'three';

/**
 * 跟随相机避障：角色与相机之间有墙体/房屋时，把相机沿视线拉近到遮挡物之前。
 * 复用碰撞盒（Box3）做射线求交，开销很小；只改距离，不改方向，保留鼠标环绕。
 */
export function createCameraRig(camera, controls, boxes) {
  const ray = new THREE.Ray();
  const hit = new THREE.Vector3();
  const dir = new THREE.Vector3();
  let dist = 4.4;

  return {
    update(dt) {
      dir.subVectors(camera.position, controls.target);
      const want = dir.length();
      if (want < 1e-4) return;
      dir.divideScalar(want);

      ray.origin.copy(controls.target);
      ray.direction.copy(dir);
      let limit = want;
      for (const b of boxes) {
        const p = ray.intersectBox(b, hit);
        if (!p) continue;
        const d = p.distanceTo(controls.target);
        if (d < limit) limit = d;
      }

      const goal = Math.max(1.1, Math.min(want, limit - 0.35));
      // 被挡住时拉近要快，放开时慢慢退回去，避免抖动
      dist += (goal - dist) * (1 - Math.exp(-dt * (goal < dist ? 12 : 4)));
      camera.position.copy(controls.target).addScaledVector(dir, Math.min(dist, want));
    },
    get distance() { return dist; }
  };
}
