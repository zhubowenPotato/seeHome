import * as THREE from 'three';

/**
 * 极简粒子池：固定数量的小圆点，按需复用，全部合成一次 draw call。
 * 用来做尘土、水花、谷粒、火星、炊烟这类一次性或持续的小反馈。
 *
 * 用 Points + 自定义着色器而不是 90 个独立 Mesh：
 * 原来每个粒子一个 Mesh + 一份材质，同时活跃时就是 90 次 draw call。
 */
export function createParticles(scene, max = 90) {
  const pos = new Float32Array(max * 3);
  const col = new Float32Array(max * 3);
  const aux = new Float32Array(max * 2);          // x = 世界尺寸，y = 透明度

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('aColor', new THREE.BufferAttribute(col, 3));
  geo.setAttribute('aAux', new THREE.BufferAttribute(aux, 2));

  const material = new THREE.ShaderMaterial({
    uniforms: { uH: { value: 800 } },            // 绘图缓冲高度（像素），用于把世界尺寸换算成点大小
    transparent: true,
    depthWrite: false,
    fog: false,
    vertexShader: /* glsl */`
      attribute vec3 aColor;
      attribute vec2 aAux;
      uniform float uH;
      varying vec3 vC;
      varying float vA;
      void main() {
        vC = aColor;
        vA = aAux.y;
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        gl_PointSize = aAux.x * projectionMatrix[1][1] * uH * 0.5 / max(-mv.z, 0.001);
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: /* glsl */`
      varying vec3 vC;
      varying float vA;
      void main() {
        float a = smoothstep(0.5, 0.3, length(gl_PointCoord - 0.5)) * vA;
        if (a < 0.01) discard;
        gl_FragColor = vec4(vC, a);
      }`
  });

  const points = new THREE.Points(geo, material);
  points.frustumCulled = false;
  points.name = 'particles';
  scene.add(points);

  const items = Array.from({ length: max }, () => ({
    life: 0, max: 1, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, grav: 0, size: 0.05, grow: 0, opacity: 1, floor: false
  }));
  const c = new THREE.Color();
  let cursor = 0;
  let spawned = 0;

  function spawn(o) {
    const i = cursor;
    const p = items[i];
    cursor = (cursor + 1) % max;
    spawned++;
    p.life = p.max = o.life ?? 0.6;
    p.x = o.x; p.y = o.y; p.z = o.z;
    p.vx = o.vx ?? 0; p.vy = o.vy ?? 0; p.vz = o.vz ?? 0;
    p.grav = o.grav ?? 0;
    p.size = o.size ?? 0.05;
    p.grow = o.grow ?? 0;
    p.opacity = o.opacity ?? 0.8;
    p.floor = !!o.floor;                       // 落地后停住（谷粒）
    c.set(o.color ?? 0xffffff);
    col[i * 3] = c.r; col[i * 3 + 1] = c.g; col[i * 3 + 2] = c.b;
    geo.attributes.aColor.needsUpdate = true;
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
    for (let i = 0; i < max; i++) {
      const p = items[i];
      if (p.life <= 0) { aux[i * 2 + 1] = 0; continue; }
      p.life -= dt;
      if (p.life <= 0) { aux[i * 2 + 1] = 0; continue; }
      p.vy -= p.grav * dt;
      p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt;
      if (p.floor && p.y < 0.02) { p.y = 0.02; p.vx = p.vy = p.vz = 0; }
      const t = 1 - p.life / p.max;
      pos[i * 3] = p.x; pos[i * 3 + 1] = p.y; pos[i * 3 + 2] = p.z;
      aux[i * 2] = p.size * (1 + p.grow * t);
      aux[i * 2 + 1] = p.opacity * (1 - t * t);
    }
    geo.attributes.position.needsUpdate = true;
    geo.attributes.aAux.needsUpdate = true;
  }

  function reset() {
    for (let i = 0; i < max; i++) { items[i].life = 0; aux[i * 2 + 1] = 0; }
    geo.attributes.aAux.needsUpdate = true;
  }

  return {
    spawn, burst, update, reset,
    /** 绘图缓冲高度变化时调用（换画质档位、改窗口大小） */
    resize(h) { material.uniforms.uH.value = h; },
    get spawned() { return spawned; }
  };
}
