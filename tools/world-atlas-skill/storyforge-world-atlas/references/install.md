# 安装与环境

交付包中的 `storyforge-world-atlas` 是完整 Skill。需要可执行本地脚本的桌面 Agent、Node.js 22+ 和 Chrome/Edge/Chromium。Skill 不在小红书 App 内运行，不包含模型账号或 API 费用。可以使用宿主已有文本能力；图片增强另需宿主可用的参考图编辑能力。

Codex 本机可复制到 `~/.codex/skills/storyforge-world-atlas`，或按当前客户端支持的 Skill 导入方式安装。Claude Code 等采用目录式 Skill 的宿主，可按其当前说明导入同一个目录；未经对应宿主实测，不宣称兼容。先重开 Skill 列表核对名称，再用 `$storyforge-world-atlas` 或宿主相应入口调用。

在任意工作目录执行 `node "安装目录/scripts/atlas.mjs" doctor`，应报告 Node、后台浏览器路径及文件校验成功。自动发现 macOS 常见 Chrome/Edge、Windows 常见安装路径和 Linux Chromium。非标准安装可设置环境变量 STORYFORGE_ATLAS_BROWSER 为浏览器可执行文件的绝对路径，不要填命令或参数。工具不自动下载依赖、不使用现有浏览器 profile，也不打开前台窗口。

工具只访问明确输入的文件和输出目录，渲染时开启临时 127.0.0.1 服务与独立浏览器 profile，结束后清理。没有远程遥测和模型连接。只读权限、磁盘不足、浏览器无法启动会明确失败；原工程不会被渲染覆盖。工程锁异常残留时，先确定没有正在运行的修改，再人工处理 `.world-atlas.lock`，不要自动删除未知锁。

首版实际测试的平台与宿主见随交付提供的验收回执；实现包含的 Windows/Linux 路径不等于已经测试对应系统。内容可以用于作者自己的创作；第三方原作、字体和素材许可分别适用，不附带第三方小说 IP 的商业授权。
