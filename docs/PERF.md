# 画质档位实测

- 渲染器：`ANGLE (Google, Vulkan 1.3.0 (SwiftShader Device (Subzero) (0x0000C0DE)), SwiftShader driver)`
- 视口：1280×800，每档测量 8 秒
- 测量方式：页面内 requestAnimationFrame 计数

| 档位 | 帧率 (fps) | 帧数 | 时长 (s) |
| --- | --- | --- | --- |
| high | 5.4 | 44 | 8.2 |
| med | 5.4 | 45 | 8.31 |
| low | 11.9 | 96 | 8.06 |

## 自动降档

- 触发记录：`[{"to": "med", "fps": 2.6}, {"to": "low", "fps": 1.9}]`
- 最终档位：`low`（auto=True）
- HUD 提示：帧率偏低（2 fps），已自动降到「低」画质

> 软件渲染（SwiftShader）下的数字不代表真实显卡表现；在有 GPU 的机器上重跑本脚本才能得到可用的性能结论。
