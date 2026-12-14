import { defineConfig } from 'vite';
import fs from 'node:fs';
import path from 'node:path';

/**
 * 发行包必须随附第三方许可（three.js 为 MIT，要求保留版权与许可声明）。
 * 构建结束后把 licenses/ 与 LICENSES.md 拷进 dist/，避免部署时漏带。
 */
function copyLicenses() {
  return {
    name: 'copy-licenses',
    closeBundle() {
      const out = path.resolve('dist');
      if (!fs.existsSync(out)) return;
      fs.cpSync(path.resolve('licenses'), path.join(out, 'licenses'), { recursive: true });
      fs.copyFileSync(path.resolve('LICENSES.md'), path.join(out, 'LICENSES.md'));
    }
  };
}

export default defineConfig({
  plugins: [copyLicenses()],
  build: {
    // three.js 单独成块：体积大且与业务代码无关，拆开后业务改动不会让引擎缓存失效
    rollupOptions: {
      output: {
        manualChunks: { three: ['three'] }
      }
    },
    chunkSizeWarningLimit: 800
  }
});
