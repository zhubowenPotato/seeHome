import * as THREE from 'three';

/**
 * 程序化黄昏天空：顶部深蓝 → 中段橙 → 地平线暖黄，外加太阳光晕。
 * 同一份材质既用于可见天空，也用于生成环境光（PMREM），
 * 这样 IBL 与画面光照一致，浅色物体不会被摄影棚式环境光冲白。
 */
export function createSky(sunDir) {
  const material = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
    uniforms: {
      top: { value: new THREE.Color(0x243252) },
      mid: { value: new THREE.Color(0xd07a4e) },
      bot: { value: new THREE.Color(0xf2b47a) },
      sunDir: { value: sunDir.clone().normalize() },
      sunColor: { value: new THREE.Color(0xffb070) },
      // 太阳圆盘亮度：>1 才会被高阈值 Bloom 拾取；压到 3 保留橙色，避免 ACES 后变成纯白块
      sunDisc: { value: 3.0 }
    },
    vertexShader: /* glsl */`
      varying vec3 vP;
      void main(){
        vP = position;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }`,
    fragmentShader: /* glsl */`
      varying vec3 vP;
      uniform vec3 top, mid, bot, sunColor, sunDir;
      uniform float sunDisc;
      void main(){
        vec3 d = normalize(vP);
        float h = d.y;
        vec3 c = h > 0.12 ? mix(mid, top, smoothstep(0.12, 0.75, h))
                          : mix(bot, mid, smoothstep(-0.08, 0.12, h));
        float s = max(dot(d, normalize(sunDir)), 0.0);
        c += sunColor * pow(s, 6.0) * 0.25;                 // 大范围暖晕
        c += sunColor * smoothstep(0.9993, 0.9998, s) * sunDisc; // 日盘
        gl_FragColor = vec4(c, 1.0);
      }`
  });

  const mesh = new THREE.Mesh(new THREE.SphereGeometry(300, 48, 24), material);
  mesh.name = 'sky';
  mesh.frustumCulled = false;
  return { mesh, material };
}

/** 用天空材质生成环境贴图（IBL）。 */
export function buildEnvironment(renderer, skyMaterial) {
  const pmrem = new THREE.PMREMGenerator(renderer);
  const envScene = new THREE.Scene();
  envScene.add(new THREE.Mesh(new THREE.SphereGeometry(50, 32, 16), skyMaterial.clone()));
  const texture = pmrem.fromScene(envScene, 0.04).texture;
  envScene.clear();
  pmrem.dispose();
  return texture;
}
