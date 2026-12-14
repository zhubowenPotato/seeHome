# 部署说明

## 产物

```bash
npm ci            # 按 package-lock.json 安装（依赖版本已锁定）
npm run build     # 产物在 dist/
```

`dist/` 内容：

```
index.html
assets/index-*.js      业务代码（约 205 KB，gzip 约 80 KB）
assets/three-*.js      three.js（约 573 KB，gzip 约 147 KB）
assets/models|Textures 6 件 CC0 模型与贴图
licenses/              第三方许可凭据（含 three.js MIT）
LICENSES.md            资产与依赖许可清单
```

`licenses/` 与 `LICENSES.md` 由 `vite.config.js` 的 `copy-licenses` 插件在构建结束时自动拷入，**不要手工删掉**——three.js 是 MIT，发行包必须保留版权与许可声明。

## 托管

`dist/` 是纯静态站点，任意静态服务器都能跑：

```bash
npx serve dist                       # 本地快速验证
# 或
python -m http.server 8080 --directory dist
```

生产托管（Nginx 示例）：

```nginx
server {
    listen 80;
    root /var/www/seeHome;
    index index.html;

    # 带哈希的静态资源可以长缓存
    location /assets/ {
        add_header Cache-Control "public, max-age=31536000, immutable";
    }
    # 入口文件不要缓存，保证发版后立刻生效
    location = /index.html {
        add_header Cache-Control "no-cache";
    }
}
```

### 部署到子路径

当前 `vite.config.js` 没有设置 `base`，默认按站点根路径（`/`）部署。
如果要放到子路径（例如 `https://example.com/seeHome/`），在 `vite.config.js` 里加：

```js
export default defineConfig({
  base: '/seeHome/',
  // …其余保持不变
});
```

然后重新构建。`public/` 下的资源路径是绝对路径（`/assets/models/...`），改 `base` 后需要一起确认能正确解析。

## 运行环境

- 桌面浏览器，支持 WebGL2。
- 建议开启硬件加速；没有独显时可用 `?q=low`，或依赖自动降档。

## 发版前检查

1. `npm ci && npm run build` 通过，`dist/licenses/` 与 `dist/LICENSES.md` 存在。
2. `python scripts/verify.py` 全部通过（先起 `npm run dev`）。
3. 在**真实显卡**上重跑 `python scripts/perf.py`，确认三档帧率与自动降档符合预期；软件渲染下的数字不能作为结论。
4. `package.json` / `package-lock.json` 的依赖版本保持锁定（three `0.170.0`、vite `6.4.6`）。
5. 不要把 `assets-1995/`（含授权未证与受限资产）、`backups/`、`node_modules/` 一起发布。

## 版本与缓存

- JS 文件名带内容哈希，可长期缓存；`index.html` 不缓存。
- 依赖升级后必须重新构建并提交新的 `package-lock.json`。
