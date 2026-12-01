# 导出与筛选

`export --project 工程目录 --out 新目录 --style all` 输出三个 PNG、可离线打开的 HTML、世界设定 Markdown、完整 world.json、地图数据.json 和回执。目标输出目录须不存在，避免覆盖旧成果。工程数据可通过 create 往返；地图数据.json 只包含几何，不是完整世界设定。PNG 是实际程序渲染，不是 SVG 或游戏引擎场景。

--style 可选 all、sketch、illustrated、painted。--symbols 可选 watercolor（默认）或 ink（中式插画素材）。--text-scale 调整文字大小，范围 0.7～1.8。三种画风共用同一世界和坐标，导出回执记录原工程哈希和修订。

--layers 可指向仅含布尔值的 JSON，例如 `{"forests":false,"roads":false}`。支持 regionAreas（地区推测范围，非已确认国界）、terrain、coastlines、mountains、forests、rivers、roads、borders、provinces、burgIcons、fortresses、walls、passages、rifts、waterBodies、stateLabels、burgLabels、scaleBar、vignette。程序地图与分层增强图共用筛选；完整绘画底图中的山林和地表合在图片内，切回程序绘制后才能单独筛选。

离线 HTML 可选画风、图层、字号，拖动平移，滚轮缩放，双击回全图，并下载当前 PNG 和完整世界工程；界面内的选择只改变查看，不改写磁盘上的世界工程。世界设定及待确认项在下方展开。嵌入字体、素材和脚本，不需 CDN 或模型连接。画面和 PNG 来自同一个制图实现。

已采纳增强图位于工程 art 目录，导出时按当前地形、画风、素材核对；过期图暂停，改用程序绘制并在命令回执列出 stalePaintStyles。备份整个工程目录可保留 art/history；单独 world.json 保留设定与地理，不包含美术图片。

--mode native 可明确只导出程序图，保留已采纳的增强包而不使用；缓存图片损坏时可先用此模式恢复出图，再核对原图片包。HTML 与 world.json 包含来源原文，分享前确认适合公开。
