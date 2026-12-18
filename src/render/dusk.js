import * as THREE from 'three';

/**
 * 天色：随剩余时间从黄昏走到天黑。
 *
 * 天空三段色、太阳下沉、平行光、环境光强度、曝光、雾色同步变暗；
 * 灯笼点光与窗户自发光随天色变亮。p = 0 刚开工，1 天黑。
 *
 * 灯笼会随每天的装饰增删，所以改了场景之后要调一次 rescan()。
 */
export function createDusk({ scene, renderer, skyMaterial, sun, sunDir, probe }) {
  const lanterns = [];
  const glowMats = new Map();

  function rescan() {
    lanterns.length = 0;
    glowMats.clear();
    scene.traverse(o => {
      if (o.isPointLight) lanterns.push([o, o.intensity]);
      if (o.isMesh && o.material?.emissive) glowMats.set(o.material, o.material.emissiveIntensity);
    });
  }

  const pair = (a, b) => [new THREE.Color(a), new THREE.Color(b)];
  const DUSK = {
    top: pair(0x243252, 0x0e1528),
    mid: pair(0xd07a4e, 0x5c3340),
    bot: pair(0xf2b47a, 0x7a4038),
    fog: pair(0xc98f66, 0x4a3a44)
  };

  function apply(p) {
    const u = skyMaterial.uniforms;
    u.top.value.lerpColors(DUSK.top[0], DUSK.top[1], p);
    u.mid.value.lerpColors(DUSK.mid[0], DUSK.mid[1], p);
    u.bot.value.lerpColors(DUSK.bot[0], DUSK.bot[1], p);
    u.sunDisc.value = 3.0 * Math.pow(1 - p, 1.5);
    sunDir.set(-0.62, 0.2 - 0.17 * p, -0.76).normalize();   // 太阳下沉
    u.sunDir.value.copy(sunDir);
    sun.position.copy(sunDir).multiplyScalar(30);
    sun.intensity = 3.0 - 2.2 * p;
    probe.intensity = 0.9 - 0.35 * p;         // 环境光探针，取代原来的 scene.environmentIntensity
    scene.fog.color.lerpColors(DUSK.fog[0], DUSK.fog[1], p);
    renderer.toneMappingExposure = 1.0 - 0.22 * p;
    for (const [light, base] of lanterns) light.intensity = base * (1 + p * 1.6);
    for (const [mat, base] of glowMats) mat.emissiveIntensity = base * (1 + p * 1.2);
  }

  rescan();
  return { apply, rescan };
}
