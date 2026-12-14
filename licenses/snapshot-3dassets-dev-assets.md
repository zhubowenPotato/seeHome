# 快照：3dassets.dev 6 件的逐件来源

- 抓取时间：2026-12-07
- 数据来源：`https://3dassets.dev/api/v1/assets/{slug}`（6 次请求），原始响应存 `snapshot-3dassets-dev-assets.json`
- 资产页 URL 形式：`https://3dassets.dev/assets/{slug}`（另有 Markdown 版 `…/{slug}.md`）
- 许可依据：`snapshot-3dassets-dev-licenses.md`（全站仅 `cc0-1.0`，免署名）；以下 6 件的 `license` 字段逐件确认为 `cc0-1.0`、`attributionRequired: false`，contributor 均为 `3dassets`

## 归源方法

按**三角数 + 顶点数 + 包围盒**三项与 API 逐件对齐，全部精确吻合；GLB 内部的场景名 / 节点名也带出上游 slug。

| 本库文件 | 3dassets.dev slug | 资产页 | 内部命名证据 | API 统计 | 本库实测 |
| --- | --- | --- | --- | --- | --- |
| `麦田_成熟小麦瓦片.glb` | `pixel-modern-farm-crop-tile-wheat-ripe-b23b2773` | /assets/pixel-modern-farm-crop-tile-wheat-ripe-b23b2773 | 场景 `Ripe Wheat Tile`；节点 `crop-tile-wheat-ripe*` | 348 tris / 1044 verts / 4×1.25×4 m | 348 tris / 1044 verts ✓ |
| `麦田_幼麦瓦片.glb` | `pixel-modern-farm-crop-tile-wheat-young-127f63bd` | /assets/pixel-modern-farm-crop-tile-wheat-young-127f63bd | 场景 `Young Wheat Tile`；节点 `crop-tile-wheat-young*` | 264 tris / 792 verts / 4×0.63×4 m | 264 tris / 792 verts ✓ |
| `向日葵田瓦片.glb`（原名 `玉米地_瓦片.glb`） | `pixel-modern-farm-crop-tile-sunflowers-dde96223` | /assets/pixel-modern-farm-crop-tile-sunflowers-dde96223 | 场景 `Sunflower Field Tile`；节点 `crop-tile-sunflowers*` | 684 tris / 2052 verts / 4×1.72×4 m | 684 tris ✓ |
| `独轮车_木质单轮.glb` | `harvest-hearth-harvest-wheelbarrow` | /assets/harvest-hearth-harvest-wheelbarrow | 场景 `Harvest Hearth Harvest Wheelbarrow`；节点 `harvest-hearth-wheelbarrow*` | 488 tris / 1464 verts / 0.75×0.77×2.119 m | 488 tris ✓ |
| `麦田_小麦行.glb` | `harvest-hearth-ripe-wheat-row` | /assets/harvest-hearth-ripe-wheat-row | 场景 `Harvest Hearth Ripe Wheat Row`；节点 `harvest-hearth-wheat-row*` | 5916 tris / 17748 verts / 2.008×0.895×0.35 m | 5916 tris / 17748 verts ✓ |
| `母鸡.glb`（原名 `粮袋_麻袋.glb`） | `harvest-hearth-foraging-hen` | /assets/harvest-hearth-foraging-hen | 场景 `Harvest Hearth Foraging Hen`；节点 `harvest-hearth-hen*` | 1220 tris / 3660 verts / 0.44×0.799×0.71 m | 1220 tris / 3660 verts / dims 与 `catalog.json` 完全一致 ✓ |

## 两处必须纠正的旧记录

1. **件数与文件名**：`asset-manifest.json` 记「3dassets.dev CDN CC0（6 件：麦田_成熟小麦瓦片 / 麦田_幼麦瓦片 / 麦田_小麦丛 / 独轮车 / 甜菜地_瓦片）」。实际 6 件是上表这 6 个，其中 `甜菜地_瓦片.glb` **在库中不存在**，`麦田_小麦丛` 也不存在（实际是 `麦田_小麦行`）。

2. **`threejsassets.dev` 是同一站点的旧名**：其中 3 件的 GLB `asset.generator` 写的是 `threejsassets.dev original launch library`，另外 3 件写 `3dassets.dev ingest`。这 3 件的 slug、tris、verts、sizeMeters 在 3dassets.dev 上完全一致，可判定为站点改名前入库的同一批资产，许可同为 CC0。

## 两处文件名与内容不符（已于 2026-12-07 改名）

| 原文件名 | 实际内容 | 证据 |
| --- | --- | --- |
| `玉米地_瓦片.glb` → **`向日葵田瓦片.glb`** | **向日葵田瓦片**，不是玉米 | 场景名 `Sunflower Field Tile`、节点 `crop-tile-sunflowers*`、slug `…crop-tile-sunflowers-dde96223`、684 tris（玉米瓦片是 732 tris） |
| `粮袋_麻袋.glb` → **`母鸡.glb`** | **一只觅食的母鸡**，不是麻袋 | 场景名 `Harvest Hearth Foraging Hen`、节点 `harvest-hearth-hen*`、slug `harvest-hearth-foraging-hen`、sizeMeters 0.44×0.799×0.71 与 catalog dims 完全一致 |

`courtyard-demo/glb/sack.glb` 是 `粮袋_麻袋.glb` 的副本，已同步改名为 `courtyard-demo/glb/hen.glb`，`courtyard-demo/index.html` 的加载路径与变量名（`sack` → `hen`）一并更新。`catalog.json` 的 `name` 与 `file` 字段同步更新。

改名后 `courtyard-demo` 里原先当作「粮袋」摆在桌边的那件，现在是一只母鸡——场景语义变了，若需要真的粮袋要从 3dassets.dev 另取（`harvest-hearth-tied-grain-sack`，460 tris）。
