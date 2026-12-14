# 快照：`建筑_中式凉亭.glb` 来自 Sketchfab，许可为 CC-BY-4.0

- 记录时间：2026-12-07
- 证据来源：**该 GLB 文件内嵌的 `asset.extras`**（由 Sketchfab 导出器写入），未依赖网络
- 抓取方式：解析 GLB JSON chunk

## 文件内嵌元数据（原文）

```json
"asset": {
  "extras": {
    "author": "AngelNebesniy (https://sketchfab.com/AngelNebesniy)",
    "license": "CC-BY-4.0 (http://creativecommons.org/licenses/by/4.0/)",
    "source": "https://sketchfab.com/3d-models/chinese-gazebo-ac58fa82394e43f895eb64e50ffbd7a7",
    "title": "Chinese gazebo"
  },
  "generator": "Sketchfab-13.7.0",
  "version": "2.0"
}
```

## 结论

- **许可：CC-BY-4.0，不是 CC0。** 必须署名原作者 **AngelNebesniy**，并保留许可声明；可商用、可修改。
- 来源页：`https://sketchfab.com/3d-models/chinese-gazebo-ac58fa82394e43f895eb64e50ffbd7a7`（标题 Chinese gazebo）
- 资产规模：106,537 三角 / 2 个 mesh / 3 张贴图。

## 与旧记录的冲突（两处都错）

1. `catalog.json` 把它的 `source` 记为「GitHub CC0 精选」——**既不是 GitHub，也不是 CC0**。
2. `asset-manifest.json` 的 `github_cc0.chinese_buildings.github_reference` 把它与 `建筑_中式门/影壁/台基/屋顶.glb` 一起归到「GitHub siheyuan 项目（donkvsbin/SiheyuanModel、Lvy7777/gujianliuyun-siheyuanxunzong）」——实测本文件与那两个仓库无关。

## 仍未确定的部分

`建筑_中式门.glb` / `建筑_台基.glb` / `建筑_屋顶.glb` / `建筑_影壁.glb` 这 4 件的 `asset.generator` 是 `glTF-Transform v4.4.2`（说明被 gltf-transform 重新处理过，原始导出器信息已丢失），内部也没有 author/license/source 元数据。它们**很可能同样来自 Sketchfab 或其他站点**，但目前没有任何凭据，许可状态**未知**。

## 发行前必须做

1. 在发行包的署名/致谢清单里加上：`Chinese gazebo by AngelNebesniy, CC-BY-4.0`。
2. 确认 `catalog.json` 与 `LICENSES.md` 的来源标注已改为 CC-BY-4.0（本轮已改 `catalog.json`）。
3. 查清另外 4 件中式建筑件的原始来源与许可；查不清就不能对外分发。
