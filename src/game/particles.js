import * as THREE from 'three';

/**
 * 极简粒子池：固定数量的小球体，按需复用。
 * 用来做尘土、水花、谷粒、火星、炊烟这类一次性或持续的小反馈。
 * 粒子用 MeshBasicMaterial（不吃光照），数量控制在百级以内。
 */
export function createParticles(scene, max = 90) {
  const geo = new THREE.SphereGeometry(1, 6, 5);
  const items = [];
  for (let i = 0; i < max; i++) {
    const mat = new THREE.MeshBasicMaterial({
      color: 0xffffff, transparent: true, opacity: 0, depthWrite: false, fog: false
    });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.visible = false;
    scene.add(mesh);
    items.push({ mesh, mat, life: 0, max: 1, vx: 0, vy: 0, vz: 0, grav: 0, size: 0.05, grow: 0, opacity: 1, floor: false });
  }
  let cursor = 0;
  let spawned = 0;

  function spawn(o) {
    const p = items[cursor];
    cursor = (cursor + 1) % max;
    spawned++;
    p.life = p.max = o.life ?? 0.6;
    p.vx = o.vx ?? 0; p.vy = o.vy ?? 0; p.vz = o.vz ?? 0;
    p.grav = o.grav ?? 0;
    p.size = o.size ?? 0.05;
    p.grow = o.grow ?? 0;
    p.opacity = o.opacity ?? 0.8;
    p.floor = !!o.floor;                       // 落地后停住（谷粒）
    p.mesh.position.set(o.x, o.y, o.z);
    p.mesh.scale.setScalar(p.size);
    p.mat.color.set(o.color ?? 0xffffff);
    p.mat.opacity = p.opacity;
    p.mesh.visible = true;
    return p;
  }

  /** 在一点向四周迸发 count 个粒子 */
  function burst(x, y, z, count, o = {}) {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const r = (o.spread ?? 1) * (0.4 + Math.random() * 0.6);
      spawn({
        x, y, z,
        vx: Math.cos(a) * r * (o.hSpeed ?? 0.6),
        vy: (o.vSpeed ?? 1.6) * (0.6 + Math.random() * 0.6),
        vz: Math.sin(a) * r * (o.hSpeed ?? 0.6),
        grav: o.grav ?? 6,
        life: (o.life ?? 0.6) * (0.7 + Math.random() * 0.5),
        size: (o.size ?? 0.05) * (0.7 + Math.random() * 0.6),
        color: o.color,
        opacity: o.opacity,
        floor: o.floor
      });
    }
  }

  function update(dt) {
    for (const p of items) {
      if (p.life <= 0) continue;
      p.life -= dt;
      if (p.life <= 0) { p.mesh.visible = false; continue; }
      p.vy -= p.grav * dt;
      p.mesh.position.x += p.vx * dt;
      p.mesh.position.y += p.vy * dt;
      p.mesh.position.z += p.vz * dt;
      if (p.floor && p.mesh.position.y < 0.02) {
        p.mesh.position.y = 0.02;
        p.vx = p.vy = p.vz = 0;
      }
      const t = 1 - p.life / p.max;
      p.mesh.scale.setScalar(p.size * (1 + p.grow * t));
      p.mat.opacity = p.opacity * (1 - t * t);
    }
  }

  function reset() {
    for (const p of items) { p.life = 0; p.mesh.visible = false; }
  }

  return { spawn, burst, update, reset, get spawned() { return spawned; } };
}
