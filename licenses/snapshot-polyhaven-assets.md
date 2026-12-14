# 快照：Poly Haven 8 件写实植被的逐件来源

- 抓取时间：2026-12-07
- 数据来源：`https://api.polyhaven.com/info/{slug}`（8 次请求），原始响应存 `snapshot-polyhaven-assets.json`
- 资产页 URL 形式：`https://polyhaven.com/a/{slug}`
- 许可依据：`snapshot-polyhaven-license.md`（全站 CC0）

## 归源方法（为什么可以确定）

每件本库 GLB 内部保留着上游的**节点名 / 材质名 / 贴图名**，直接带出 Poly Haven slug；再与 API 返回的 `dimensions`、`polycount` 交叉验证。命名证据比尺寸更硬，因为多网格资产（只取了部分变体）尺寸对不上。

| 本库文件 | Poly Haven slug | 资产页 | 内部命名证据 | API 尺寸 mm | 本库实测包围盒 m |
| --- | --- | --- | --- | --- | --- |
| `阔叶树_写实.glb` | `island_tree_02` | /a/island_tree_02 | 节点 `island_tree_02_LOD0`；材质 `island_tree_02` / `_leaves` / `_branches`；9 张贴图名均以 `island_tree_02_` 开头 | 8486 × 4079 × 3409 | 4.200 × 3.407 × 4.071 |
| `枯树_写实.glb` | `dead_tree_trunk_02` | /a/dead_tree_trunk_02 | 节点 `dead_tree_trunk_02`；材质同名；贴图 `dead_tree_trunk_02_{diff,nor_gl,arm}_1k` | 4054 × 1057 × 1055 | 4.052 × 1.057 × 1.056（完全一致） |
| `树桩_写实.glb` | `tree_stump_02` | /a/tree_stump_02 | 节点 `tree_stump_02`；材质同名；贴图 `tree_stump_02_*_1k` | 1522 × 1393 × 522 | 1.522 × 0.522 × 1.393（轴置换后一致） |
| `荨麻_写实.glb` | `nettle_plant` | /a/nettle_plant | 6 个节点 `nettle_plant_{medium,small,tall}_{a,b}_LOD0`；材质 `nettle_plant` | 1084 × 95 × 219 | 1.083 × 0.218 × 0.095（轴置换后一致） |
| `杂草_写实.glb` | `weed_plant_02` | /a/weed_plant_02 | 5 个节点 `weed_plant_02_{a..e}_LOD0`；材质 `weed_plant_02(.001)` | 2125 × 291 × 75 | 2.125 × 0.075 × 0.291（轴置换后一致） |
| `蕨_写实.glb` | `fern_02` | /a/fern_02 | 4 个节点 `fern_02_{a,b,c,d}`；材质 `fern_02`；**三角数 6232 与 API polycount 6232 完全相同** | 1973 × 1724 × 428 | 1.973 × 0.428 × 1.724（轴置换后一致） |
| `矮草_写实.glb` | `grass_bermuda_01` | /a/grass_bermuda_01 | 21 个节点 `grass_bermuda_01_{dead,flattened,medium,seedling}_*`；材质 `grass_bermuda_01` | 3136 × 1073 × 1060 | 1.686 × 0.158 × 0.142（只取部分变体，故尺寸不同） |
| `草丛_写实.glb` | `grass_medium_01` | /a/grass_medium_01 | 17 个节点 `grass_medium_01_{tiny,small,mid,large,tall}_*_LOD0`；材质 `grass_medium_01` | 7266 × 1259 × 1177 | 5.604 × 0.343 × 0.327（只取部分变体，故尺寸不同） |

## 说明

- **阔叶树**：本库只保留了 `island_tree_02_LOD0` 单个 LOD（上游资产把多个 LOD/变体横向排开，x 方向 8.486 m），所以本库 x 只有 4.200 m，y/z 与上游一致（3.407 vs 3.409、4.071 vs 4.079）。归源成立。
- **矮草 / 草丛**：本库只取了上游套件里的部分变体（21 / 17 个节点），因此包围盒小于上游整体尺寸。归源依据是节点名与材质名，不是尺寸。
- **三角数差异**：`枯树`（本库 README 记原始 83,128，API 现为 155,864）、`树桩`（约 6 万 vs 62,345）、`荨麻`（31,000 vs 46,195）、`杂草`（11,000 vs 17,062）不一致，应为上游资产在 2026-11 之后更新过；`蕨` 与 `矮草` 未减面，三角数与上游一致。**这不影响许可结论**（CC0 覆盖该资产的所有版本），但如果要求逐字节可复现，需重新下载当前版本比对。
- 全部 8 件均为 Poly Haven 摄影测量/扫描资产，非 AI 生成（与 `vegetation-photoreal/README.md` 的说法一致）。

## 附带发现：`catalog.json` 的 dims 对多网格资产是错的

`catalog.json` 记录的 dims 未应用节点变换，导致多网格资产尺寸偏小：

| 文件 | catalog.json dims | 实测（含节点变换） |
| --- | --- | --- |
| `荨麻_写实.glb` | 0.104 × 0.218 × 0.095 | 1.083 × 0.218 × 0.095 |
| `蕨_写实.glb` | 0.990 × 0.428 × 0.894 | 1.973 × 0.428 × 1.724 |
| `杂草_写实.glb` | 0.219 × 0.075 × 0.291 | 2.125 × 0.075 × 0.291 |
| `矮草_写实.glb` | 0.105 × 0.159 × 0.135 | 1.686 × 0.158 × 0.142 |
| `草丛_写实.glb` | 0.318 × 0.343 × 0.327 | 5.604 × 0.343 × 0.327 |

单网格资产（枯树、树桩、阔叶树）的 dims 是对的。**未修改 `catalog.json`**，待确认是否要全库重算。
