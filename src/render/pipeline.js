import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { GTAOPass } from 'three/addons/postprocessing/GTAOPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { Pass, FullScreenQuad } from 'three/addons/postprocessing/Pass.js';
import { SMAAPass } from 'three/addons/postprocessing/SMAAPass.js';

/**
 * 画质档位：后处理与阴影的预算开关。
 * 合成器在线性 HDR 空间渲染，色调映射在 FinalPass 才做，
 * 所以 Bloom 阈值要高于 1，否则受光浅色面会整片溢光。
 * ao 是环境光遮蔽的渲染分辨率比例（0 = 关闭）。
 */
export const QUALITY = {
  low:  { pixelRatio: 1.0,  shadow: 1024, ao: 0,   bloom: false, smaa: false },
  med:  { pixelRatio: 1.25, shadow: 2048, ao: 0.5, bloom: true,  smaa: true },
  high: { pixelRatio: 2.0,  shadow: 2048, ao: 0.5, bloom: true,  smaa: true }
};

/**
 * 收尾通道：环境光遮蔽叠乘 + 调色（暖调 / 对比 / 饱和 / 暗角）+ ACES 色调映射 + sRGB 输出。
 * 原来这是四个全屏通道（GTAO 的 copy + blend、GradePass、OutputPass），
 * 现在 AO 只算不写回、结果直接在着色器里乘进颜色，每帧少三次全屏读写。
 */
class FinalPass extends Pass {
  constructor() {
    super();
    this.uniforms = {
      tDiffuse: { value: null },
      tAO: { value: null },
      aoIntensity: { value: 0 },
      toneMappingExposure: { value: 1 },
      vignette: { value: 0.42 },
      contrast: { value: 1.06 },
      saturation: { value: 1.05 },
      warm: { value: new THREE.Vector3(1.03, 1.0, 0.96) }
    };
    this.material = new THREE.RawShaderMaterial({
      name: 'FinalShader',
      uniforms: this.uniforms,
      defines: { ACES_FILMIC_TONE_MAPPING: '', SRGB_TRANSFER: '' },
      vertexShader: /* glsl */`
        precision highp float;
        uniform mat4 modelViewMatrix, projectionMatrix;
        attribute vec3 position;
        attribute vec2 uv;
        varying vec2 vUv;
        void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
      fragmentShader: /* glsl */`
        precision highp float;
        uniform sampler2D tDiffuse, tAO;
        uniform float aoIntensity, vignette, contrast, saturation;
        uniform vec3 warm;
        #include <tonemapping_pars_fragment>
        #include <colorspace_pars_fragment>
        varying vec2 vUv;
        void main() {
          vec4 c = texture2D(tDiffuse, vUv);
          // AO 用的是"目标色 × 遮蔽"的乘法混合，这里等价地直接乘
          vec3 col = c.rgb * mix(vec3(1.0), texture2D(tAO, vUv).rgb, aoIntensity) * warm;
          float l = dot(col, vec3(0.2126, 0.7152, 0.0722));
          col = mix(vec3(l), col, saturation);
          col = (col - 0.18) * contrast + 0.18;
          vec2 p = vUv - 0.5;
          col *= 1.0 - vignette * smoothstep(0.25, 0.85, length(p) * 1.25);
          gl_FragColor = sRGBTransferOETF(vec4(ACESFilmicToneMapping(max(col, 0.0)), c.a));
        }`
    });
    this.fsQuad = new FullScreenQuad(this.material);
  }

  render(renderer, writeBuffer, readBuffer) {
    this.uniforms.tDiffuse.value = readBuffer.texture;
    this.uniforms.toneMappingExposure.value = renderer.toneMappingExposure;
    renderer.setRenderTarget(this.renderToScreen ? null : writeBuffer);
    this.fsQuad.render(renderer);
  }
}

export function createPipeline(renderer, scene, camera) {
  const size = renderer.getDrawingBufferSize(new THREE.Vector2());

  // 合成器的两个缓冲都带深度贴图：GTAO 直接复用主通道的深度，
  // 不再为了拿法线把整个场景重画一遍（那是一整趟额外的几何 + 光栅开销）。
  const target = new THREE.WebGLRenderTarget(size.x, size.y, {
    type: THREE.HalfFloatType,
    depthTexture: new THREE.DepthTexture(size.x, size.y)
  });
  const composer = new EffectComposer(renderer, target);
  composer.addPass(new RenderPass(scene, camera));

  // 环境光遮蔽：低模最缺的接触暗部，是"廉价感"的主要来源
  const ao = new GTAOPass(scene, camera, size.x, size.y);
  ao.setGBuffer(target.depthTexture, undefined);          // 不传法线贴图 → 法线由深度重建
  ao.updateGtaoMaterial({ radius: 0.6, distanceExponent: 1.2, thickness: 1.2, scale: 1.15, samples: 12 });
  ao.updatePdMaterial({ lumaPhi: 10, depthPhi: 2, normalPhi: 3, radius: 6, rings: 2, samples: 12 });

  // 合成器每帧会交换读写缓冲，深度贴图也跟着换，所以每次渲染前重新指向当前读缓冲
  const aoRender = ao.render.bind(ao);
  ao.render = (r, writeBuffer, readBuffer, dt, mask) => {
    const depth = readBuffer.depthTexture;
    if (depth) {
      ao.gtaoMaterial.uniforms.tDepth.value = depth;
      ao.pdMaterial.uniforms.tDepth.value = depth;
    }
    aoRender(r, writeBuffer, readBuffer, dt, mask);
  };

  // AO 以低于主画面的分辨率计算（按档位），再双线性放大；它只写自己的降噪目标，
  // 不再 copy + blend 回主缓冲（那是两次全屏读写），结果交给 FinalPass 直接乘。
  let aoScale = 1;
  const aoSetSize = ao.setSize.bind(ao);
  ao.setSize = (w, h) => aoSetSize(Math.max(1, Math.round(w * aoScale)), Math.max(1, Math.round(h * aoScale)));
  ao.output = GTAOPass.OUTPUT.Off;
  ao.needsSwap = false;
  composer.addPass(ao);

  const bloom = new UnrealBloomPass(new THREE.Vector2(size.x, size.y), 0.28, 0.6, 1.25);
  composer.addPass(bloom);

  const final = new FinalPass();
  final.uniforms.tAO.value = ao.pdRenderTarget.texture;
  composer.addPass(final);

  const smaa = new SMAAPass(size.x, size.y);
  composer.addPass(smaa);

  function applyQuality(q) {
    ao.enabled = q.ao > 0;
    aoScale = q.ao || 1;
    final.uniforms.aoIntensity.value = ao.enabled ? ao.blendIntensity : 0;
    bloom.enabled = q.bloom;
    smaa.enabled = q.smaa;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, q.pixelRatio));
    renderer.setSize(window.innerWidth, window.innerHeight, false);
    // 合成器自己缓存了一份像素比，改渲染器像素比后必须同步，否则后处理仍按旧分辨率跑
    composer.setPixelRatio(renderer.getPixelRatio());
    composer.setSize(window.innerWidth, window.innerHeight);
  }

  return { composer, ao, bloom, smaa, final, applyQuality };
}
