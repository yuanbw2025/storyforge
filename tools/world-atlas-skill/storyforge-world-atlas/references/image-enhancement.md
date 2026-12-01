# 可选参考图增强

文本宿主没有参考图生图能力时，继续交付程序地图即可。看图能力与文生图能力都不能作为参考图重绘能力。使用作者明确选择的宿主工具，不固定 Agnes 或其他供应商，不内置凭据，不承诺免费。

1. `reference --project 工程目录 --style painted --out 新参考目录`（也可 sketch/illustrated）。得到 reference.png、reference.json 和 image-prompt.txt。参考图无地名、道路、河流、城镇或装饰；保留 metadata 不修改。
2. 将 reference.png 与 image-prompt.txt 交给宿主参考图工具，按 metadata 的 ratio 生成一张图。先核对是否会扣费，使用本次授权；失败、额度错误或未知结果时停止，不隐藏重试或换服务。模型输出保存为本地 PNG/JPEG/WebP。不能用纯提示重新发明整张地图。
3. `enhance --project 工程目录 --reference 参考目录/reference.json --image 返回图片.png --out 新候选目录 --model 实际型号 [--composition layered|complete]`。程序验证参考归属、地形和原画幅，只裁去原留边，按选择合成，再叠加程序注记。默认 layered 按原地貌范围取图；complete 保留整幅绘画的地表细节，海陆边界仍由程序限定，山林与地表合在图内，不能单独筛选这些图片细节。错误比例拒绝，不拉伸。该命令只是候选，不会替换工程中的图。
4. 打开候选离线 HTML 切换程序/增强对照，并核对实际 PNG。模型原图只作为美术材料，不是最终导出的地图。作者确认后：`adopt-paint --project 工程目录 --input 候选目录/增强底图.json --accept`。
5. 后续 export 自动读取对应画风/素材的增强图；改变海陆、山林或种子会暂停旧图，改地名、城镇或道路不必重新调用图片模型。图片包与世界工程分开保存，不改世界语义。

新图片再好看，也不保证符合全部地理事实；地形遮罩仅限制材料作用范围。需要展示的最终效果始终从本工具导出。
