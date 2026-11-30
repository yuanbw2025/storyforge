# 世界设定与地图 Skill 工具包

独立桌面 Agent 商品的 v0.2 制作源。边界见 CONTRACT.md；现有 app 仍使用原注册生成/采纳链。本目录只复用纯制图与创作指导，不访问 app 数据。销售包不包含 StoryForge、模型账号、密钥或后台服务。

## 构建

```sh
node tools/world-atlas-skill/build.mjs /绝对路径/新的发布目录
node /绝对路径/新的发布目录/storyforge-world-atlas/scripts/atlas.mjs doctor
node --test tools/world-atlas-skill/skill.test.mjs
```

构建使用仓库已有 esbuild，输出单独可分发的 Skill 目录，无需买家安装 npm 包。不要把 node_modules 或开发服务器打入包。构建输出及演示图位于仓库外。实际后台渲染需要 Node 22+ 与 Chrome/Edge/Chromium；自定义路径通过 STORYFORGE_ATLAS_BROWSER 选择。

## 核对

对发布包在仓库外执行 doctor、create、export、revise、reference、enhance、adopt-paint；离线 HTML 应在禁用网络后可以切换画风/图层/文字、平移缩放和导出。完整原创地图为折潮诸国；另有仙侠流域、群岛和近代幻想三个最小测试样例，不以第三方小说 IP 作为销售授权示例。

文档中的原生图片能力是宿主可选项；没有图片服务照常导出程序地图。实际图片服务调用、协议接入和模拟回包测试分别记证据，不互相冒充。宿主发现/调用能力和不同系统兼容性必须以各自实测为准。销售、上传和价格不由这套工具自动执行。

## 素材与字体

制图与世界构建方法来自 StoryForge MIT 源码；三画风共用 `src/lib/world-map/atlas`。绘本素材沿用项目现有 AI 生成符号，详情见 examples/world-map-atlas/ART.md；未导入 Inkarnate 付费素材或 SDK。字体来自 Noto Serif SC 的 SIL OFL 1.1 版本，保留许可证；转换 WOFF2 并更名为 StoryForge Atlas Serif，字符未裁剪。原始字体来源与 SHA-256 在发布包 assets/font-source.json。源字体的分发条件仅适用于字体，不改变其它内容许可。
