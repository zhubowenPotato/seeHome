# seeHome — 1995 农家院 · 黄昏家务循环

three.js + Vite 的可玩原型：傍晚的农家小院，天黑前把 5 件家务干完。
低模几何 + 黄昏光照；场景、角色、道具全部代码生成，第三方模型只有 6 件 CC0 资产。

包名 `courtyard-game`，仓库名 `seeHome`。

## 快速开始

```bash
npm install
npm run dev        # 开发服务，默认 http://localhost:5173
npm run build      # 产物在 dist/
npm run preview    # 预览生产产物
```

需要 Node 18+ 和支持 WebGL2 的桌面浏览器。

## 操作

| 按键 | 作用 |
| --- | --- |
| W A S D / 方向键 | 移动（方向相对镜头） |
| Shift | 快走 |
| E / 空格 | 交互 |
| R | 重开一局 |
| 鼠标拖动 / 滚轮 | 环绕视角 / 缩放 |

## 玩法

一局 4 分钟，天黑前做完 5 件家务：

| 家务 | 步骤 |
| --- | --- |
| 挑水 | 水井打水 → 倒进水缸 |
| 收衣服 | 晾衣绳收下 → 送进北屋 |
| 喂鸭 | 鸭子旁撒谷子 |
| 生火 | 灶台添柴，灶口亮火 |
| 关院门 | 院门两扇合上 |

靠近交互点会出现「按 E …」提示。随剩余时间，天色从黄昏走到天黑（天空、太阳、光照、雾色同步变暗）。

结算评级：

- 全部完成且剩余 ≥ 60 秒 → **赶在天黑前收工 · 利索**
- 全部完成 → **忙到点灯才收工 · 还行**
- 超时 → **天黑了，还有 N 件没干完 · 手忙脚乱**

## 画质档位与自动降档

- 左上角按钮可切 **低 / 中 / 高**。
- 不带参数时启用自动降档：每 2 秒统计一次真实帧率，连续两个窗口低于 28 fps 就降一档（高 → 中 → 低），只降不升；手动选档或带 `?q=` 会关闭自动。
- URL 参数：
  - `?q=low|med|high` 固定画质
  - `?view=yard|overview|stove|gate` 固定机位（不走跟随相机）

## 目录结构

```
index.html            页面入口与 HUD 样式
src/main.js           启动、渲染、操控、相机跟随、天色、循环
src/render/           天空（程序化黄昏）与后期管线（GTAO / Bloom / 调色 / SMAA）
src/world/            院落建筑、自然物、CC0 道具摆放
src/game/             角色、输入、碰撞、家务逻辑、家务表现
src/ui/hud.js         任务清单、倒计时、交互提示、结算面板
scripts/              自动化验证与性能实测脚本
public/assets/        6 件 CC0 模型与贴图
licenses/             第三方许可凭据（含 three.js MIT）
docs/                 截图、实测记录、部署说明
```

## 验证

两个脚本都依赖 Playwright（不在 package.json 里，按需安装）：

```bash
pip install playwright && playwright install chromium
npm run dev                                   # 另开一个终端
python scripts/verify.py --url http://127.0.0.1:5179 --shots docs/shots
python scripts/perf.py   --url http://127.0.0.1:5179 --seconds 8 --out docs/PERF.md
```

- `verify.py`：端到端验证（启动、WASD、碰撞、7 步交互、结算、重开、超时），30 项检查。
- `perf.py`：三档画质帧率实测 + 自动降档验证。

`verify.py` 的碰撞检查会从 `/src` 动态导入模块，只在 dev 服务下有效；跑在打包产物上会自动跳过。

## 第三方资产与许可

- 资产清单与逐件凭据见 [`LICENSES.md`](LICENSES.md) 与 `licenses/`。
- 只使用免费 / CC0 来源，不使用 AI 生成模型。
- three.js 为 MIT，发行包必须保留许可声明；`vite build` 会自动把 `licenses/` 与 `LICENSES.md` 拷进 `dist/`。

## 已知限制

- 帧率只在软件渲染（SwiftShader）下测过，见 [`docs/PERF.md`](docs/PERF.md)；真实显卡上的表现未测。
- 草丛、鸭子、木桶按"脚踝高可跨过"处理，可以直接走过。
- 交互是"靠近按 E"，没有读条和动画表演。
- 天色变化不重新烘焙环境贴图，天空与地面光照有轻微不一致。
- 结算后仍可走动；没有存档和音效。
