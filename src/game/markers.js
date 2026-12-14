import * as THREE from 'three';

/**
 * 目标指示：每个"下一步"交互点上方一个发光标记（悬浮菱形 + 细光柱 + 地面圆环），缓慢脉动。
 * 纯程序化几何，不参与碰撞。
 */
export function createMarkers(scene, max = 5) {
  const group = new THREE.Group();
  group.name = 'markers';

  const mat = (opacity) => new THREE.MeshBasicMaterial({
    color: 0xffc878, transparent: true, opacity, depthWrite: false, toneMapped: false, fog: false
  });
  const beamMat = mat(0.3);
  const ringMat = mat(0.7);
  const gemMat = mat(0.95);

  const items = [];
  for (let i = 0; i < max; i++) {
    const g = new THREE.Group();
    const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 2.3, 8, 1, true), beamMat);
    beam.position.y = 1.35;
    const ring = new THREE.Mesh(new THREE.TorusGeometry(1.25, 0.03, 8, 40), ringMat);
    ring.rotation.x = Math.PI / 2;
    ring.position.y = 0.05;
    const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.16), gemMat);
    gem.position.y = 2.6;
    g.add(beam, ring, gem);
    g.visible = false;
    group.add(g);
    items.push({ g, ring, gem });
  }
  scene.add(group);

  let t = 0;
  return {
    /** @param {{x:number,z:number}[]} targets 当前可做的下一步 */
    update(dt, targets) {
      t += dt;
      const pulse = 0.5 + 0.5 * Math.sin(t * 3.2);
      beamMat.opacity = 0.18 + 0.2 * pulse;
      ringMat.opacity = 0.45 + 0.4 * pulse;
      items.forEach((it, i) => {
        const tg = targets[i];
        it.g.visible = !!tg;
        if (!tg) return;
        it.g.position.set(tg.x, 0, tg.z);
        it.ring.scale.setScalar(1 + 0.1 * pulse);
        it.gem.rotation.y = t * 1.6;
        it.gem.position.y = 2.6 + 0.08 * Math.sin(t * 2.4 + i);
      });
    },
    get visibleCount() { return items.filter(it => it.g.visible).length; }
  };
}
