# 安装与启动

## 切换应用语言

当前主干提供简体中文、English、Français、Deutsch、Italiano、Español。在首页侧栏底部或“通用设置 → 语言 → 应用语言”选择；手机上先展开首页菜单。切换后检查按钮和提示是否已更新，刷新仍保留选择。首次打开参考浏览器语言，不支持的语言使用英文。

![实际设置中的语言选择器，图为简体中文界面](/images/tutorials/settings/language-settings.png)

切换不会翻译你的手稿、作品标题、自定义模板或已有模型回复。正在执行的分段任务继续使用开始时冻结的语言；需要新语言时先处理原任务，再明确开始新任务。随附游戏及其专用页面保留各自语言。知识库可用页面顶部的语言菜单切换六种版本。

## 启动时提示数据库版本不兼容

先保留错误和原环境，不清库、不卸载数据、不反复换端口。若提示由较新版本建立的数据，请在原地址或原用户目录使用兼容的新版本；已有备份保留原件。修正程序或环境后再使用页面的重新加载入口，仍失败则附版本和诊断提交反馈。主干修复只约束数据库打开版本，不新增迁移；具体版本见[兼容说明](/updates/compatibility)。

## 源码启动后连接本地Agent

当前主干已接入StoryForge MCP。启动后打开“通用设置 → StoryForge MCP”，选择范围并复制客户端配置，保持授权窗口在线；连接本身不会开始模型任务。按[MCP实操](/guides/local-agent-mcp)操作，固定包包含范围见[兼容说明](/updates/compatibility)。

## 下载前先选一种运行方式

- **只想直接用：** 按设备选安装器或便携 ZIP；便携包先完整解压，再运行包内启动文件，不执行源码安装命令。
- **希望用 Git 持续更新或开发：** 选下面的源码路径，准备 Node.js 24；`Source code` ZIP 也是源码，不是带运行环境的便携包。
- **只想看看界面：** 使用下文体验页。正式创作先确认功能与数据保存位置。

从正式发行页下载后，用 `SHA256SUMS.txt` 核对文件名和摘要。Windows 可用 `Get-FileHash "下载文件" -Algorithm SHA256`；macOS 用 `shasum -a 256 "下载文件"`；Linux 用 `sha256sum "下载文件"`。只比较同名文件，摘要不符先保留下载记录并重新核对来源，不继续安装。

**便携包里的启动说明**。完整解压后先看顶层的 `README.txt`（中文）。带六语说明的包还提供 `README.en.txt`、`README.fr.txt`、`README.de.txt`、`README.it.txt`、`README.es.txt`。选择自己的语言，按包内说明启动并保留服务窗口。若浏览器只显示加载失败，先看[启动排查](/guides/troubleshooting)。

## 已有 Git 源码怎样更新

先保存作品并导出完整备份，再在源码目录运行 `git status --short --branch`。有本地修改或自建分支时，先保留它们并让本地 Agent 核对差异，不直接覆盖。干净且跟踪正确远程分支时，先 `git fetch --all --prune`，再用 `git pull --ff-only` 更新；拒绝快进时停下看分支差异，不用 reset 或强推消除提示。依赖变化后执行 `npm ci`，再按原地址启动。

升级安装包也要保留应用数据；从浏览器换到客户端需先导出再导入，不会因同一账号自动搬迁作品。


## 新版客户端邮箱登录

包含此功能的新版源码和安装包首次使用时需要邮箱验证码登录；已有社区账号可以直接使用，新邮箱首次验证即注册。下载和 Git 克隆仍然公开，旧安装包不变。

1. 打开客户端，填写邮箱，点击“发送验证码”。
2. 在同一页面填写最新邮件中的验证码，点击“验证并进入”。未收到时检查垃圾箱，等倒计时结束后重发。
3. 登录状态会保存在这台设备。后续可以离线创作；长期未联网、退出登录或账号会话被撤销后需要重新验证。

设置中的“StoryForge 账号”支持切换和退出。账号不会把本机作品自动同步至其他设备，也不会因切换而隔离或清除这台设备已有的作品；共用设备时请使用独立的系统账户。登录失败时可通过“先打开本机已有作品”进入已有工作区，继续保存与导出。不要清除应用数据来排查登录问题。


## 源码多端口与桌面共用本机登录

包含本次主干修正的源码服务、便携包与桌面本地服务可共用**当前操作系统用户**的账号缓存。已有登录在服务正常重启后恢复；切换分支或端口不必再次取码。普通托管网页与 Android 仍使用原来的登录存储。

- 账号共用不等于作品共用：不同浏览器地址/端口的作品库、模型设置仍独立。先导出再迁移，不靠改端口找回作品。
- 退出会保存退出状态，旧窗口不能重新恢复已退出凭据；其他窗口回到前台时刷新身份。共用电脑请用各自的系统用户。
- 登录页的“发送验证码”有发送中、冷却及服务返回的有效期提示。同一标签页刷新后可以继续填写原请求的验证码，不保存验证码本身；邮件到达速度仍取决于实际邮件服务。
- 账号缓存写入失败时保留错误，先检查本机存储状态；不要为排查而删除作品或反复请求验证码。

实现及后续恢复修正见 [#939](https://github.com/yuanbw2025/storyforge/pull/939)、[#940](https://github.com/yuanbw2025/storyforge/pull/940)、[#956](https://github.com/yuanbw2025/storyforge/pull/956)。

## 当前稳定版：v4.0.12

下载 [v4.0.12](https://github.com/yuanbw2025/storyforge/releases/tag/v4.0.12) 并核对 `SHA256SUMS.txt`。Arch x86_64 使用 `sudo pacman -U StoryForge-4.0.12-arch-x64.pkg.tar.zst`；其他 Linux 可使用便携 ZIP。升级前保存编辑、导出完整备份，替换程序时保留用户目录。详见[版本兼容](/updates/compatibility)。

<details>
<summary>早期安装说明（历史）</summary>

## 11月21日：正式 v4.0.8 与 Arch 桌面包

[v4.0.8](https://github.com/yuanbw2025/storyforge/releases/tag/v4.0.8) 已正式发布，新增 Arch Linux x86_64 桌面 `StoryForge-4.0.8-arch-x64.pkg.tar.zst`。下载并核对 `SHA256SUMS.txt` 后，在 Arch 使用 `sudo pacman -U StoryForge-4.0.8-arch-x64.pkg.tar.zst`，由系统确认安装；其他 Linux 可继续便携 ZIP。包内启动项、图标与应用内下载更新沿既有入口，首次 Arch 版本没有旧版覆盖升级结论，不代表全部 Wayland/GPU 配置已验收。

Windows、两种 Mac、Android 和四平台便携包均在同一正式页。升级前保存并导出完整备份，覆盖安装并保留用户目录。v4.0.9 仍是草稿，反馈跟进等后续客户端内容等待正式发行。日期与固定源码见[兼容说明](/updates/compatibility)。

## 11月19日：主干安装行为与 Arch 准备

主干将用户协议放在设置底部，默认折叠、可离线阅读，不再强制首启勾选；查看协议不自动开启上报。主题卡片和设置标题更紧凑。已发布 v4.0.7 的首启流程仍按该版本执行。依据 #467/#468。

Arch Linux x86_64 桌面 `.pkg.tar.zst` 与 pacman 安装、更新验证已进入 v4.0.8 准备，当前尚未正式发行；v4.0.7 的 Linux 下载仍选择便携 ZIP。不要从草稿版本推断可下载包，见[版本兼容](/updates/compatibility)。依据 #476。


</details>

从[最新版本下载页](https://github.com/yuanbw2025/storyforge/releases/latest)选择客户端安装包或便携 ZIP。Windows 和 Mac 可安装桌面客户端，Android 使用 APK；Arch x86_64 可用桌面包，其他 Linux 使用便携 ZIP。便携包自带运行环境和内置媒资，无需先安装开发环境。

## Windows / macOS / Android 客户端 {#开发中的-windows-android-客户端}

[v4.0.12](https://github.com/yuanbw2025/storyforge/releases/tag/v4.0.12) 已正式发布，提供桌面安装器、Arch 桌面包、Android APK 与四平台便携 ZIP。iOS 本次暂缓。升级前请保存编辑并导出完整备份，详见[版本兼容](/updates/compatibility)。

| 设备 | 下载文件 | 安装方式 |
|---|---|---|
| Windows x64 | `StoryForge-4.0.12-windows-x64-setup.exe` | 运行安装器 |
| Mac，M 系列芯片 | `StoryForge-4.0.12-macos-arm64.dmg` | 将 StoryForge 拖入“应用程序” |
| Mac，Intel 芯片 | `StoryForge-4.0.12-macos-x64.dmg` | 将 StoryForge 拖入“应用程序” |
| Android | `StoryForge-4.0.12-android.apk` | 允许该下载来源安装应用，再确认安装 |

Windows 安装器尚无发布者证书；macOS 使用本地签名，尚未通过 Apple 公证。系统可能要求明确允许打开。请先核对官方发行来源及校验值，不要关闭系统整体安全防护。

用户协议位于设置底部，可展开离线阅读；查看协议不自动开启上报。在“通用设置 → 问题与建议”可主动提交 Bug 或功能建议。

客户端启动后检查更新，设置中也提供“检查更新”“下载更新”“安装更新”。保存编辑并结束生成任务后再安装：Windows 运行安装器；Android 需系统确认；macOS 打开已下载并校验的 DMG，由您替换“应用程序”里的旧版。检查或下载失败不影响继续使用当前版本。

首次从浏览器切换客户端，请先导出完整 JSON，再在客户端明确导入。浏览器与客户端分别保存作品，各设备不会自动同步。升级前保留备份，直接覆盖安装，不要卸载或清除应用数据。Android 模型服务需使用 HTTPS，不能使用电脑本机 Codex 登录或文件夹备份；长时间生成请保持应用前台。移动布局和专用导出入口仍保留当前适配限制。

## 便携包：无需安装 Node.js

| 电脑 | 选择的 ZIP | 解压后的启动文件 |
|---|---|---|
| Windows 64 位 | `StoryForge-vX.Y.Z-windows-x64.zip` | 双击 `Start-StoryForge.cmd` |
| Mac，M 系列芯片 | `StoryForge-vX.Y.Z-macos-arm64.zip` | 双击 `Start-StoryForge.command` |
| Mac，Intel 芯片 | `StoryForge-vX.Y.Z-macos-x64.zip` | 双击 `Start-StoryForge.command` |
| Linux x64 | `StoryForge-vX.Y.Z-linux-x64.zip` | 在解压目录运行 `bash Start-StoryForge.sh` |

1. 下载适合电脑的 ZIP，**先解压整个文件夹**，不要在压缩包内直接启动。
2. 打开对应启动文件。包内已包含 Node.js 和构建好的界面，不需要运行 `npm install`。
3. 浏览器会打开 `http://localhost:1111/storyforge/`。若没有自动打开，手动访问这个地址。
4. 使用期间保持启动窗口运行；退出按 `Ctrl+C`。端口被占用时先关闭旧服务，程序不会自动更换端口。

macOS 若阻止双击启动，可在解压目录的终端运行 `bash Start-StoryForge.command`；macOS/Linux 若解压工具没有保留运行权限，先运行 `chmod +x runtime/node`。便携包不是已签名的系统安装程序。

首页内置《雾港：失潮钟声》等作品可先体验，不需要模型 API。正式 AI 创作需要[配置自己的模型服务](/getting-started/model-config)；本地包提供同源提供商代理。Codex 订阅连接仍需另外安装并登录 Codex CLI。打包不会改变产品成熟度，预览功能仍保留预览标记。

发布页的 `SHA256SUMS.txt` 可核对 ZIP 是否下载完整。包内 `release.json` 标明版本、源码提交、平台与 Node.js 校验值。

## 开发者或其他架构：使用源码

当前主干使用 **Node.js 24.15.0或更高的24.x补丁版本**和 npm。先运行 `node --version` 核对；仅满足“24”主版本但补丁过旧仍可能不符合构建依赖要求。更新Node后重新打开终端，再在源码目录运行 `npm ci`：

```bash
git clone -c core.longpaths=true https://github.com/yuanbw2025/storyforge.git
cd storyforge
npm ci
npm run dev
```

Windows 请使用 Git for Windows，并选择较短的目录路径。上述克隆命令在检出前为本仓库启用长路径。若出现 `Filename too long` 或 fatal 检出错误，先停止，不要继续运行 npm。保留不完整目录及其中的本地修改，另选新目录克隆，避免覆盖文件。`npm run dev` 现在会在关键源码或配置缺失时拒绝启动 Vite；这项检查不能保证全部文件完整。参见 [Git 克隆配置说明](https://git-scm.com/docs/git-clone#Documentation/git-clone.txt--ckeyvalue)。

不使用 Git 也可以下载 [最新 main 源码 ZIP](https://github.com/yuanbw2025/storyforge/archive/refs/heads/main.zip)，解压后运行同样的 `npm ci` 和 `npm run dev`。固定源码版本可从发布页的 `Source code (zip)` 获取。

默认地址同样是 `http://localhost:1111/storyforge/`。源码 ZIP 不包含依赖，需要联网安装；它与上面的便携 ZIP 是不同文件。

## 在线版与作品数据

[在线应用](https://yuanbw.vercel.app/storyforge/)当前保留旧副本，升级前先查看[版本兼容](/updates/compatibility)中的已核构建及待验证数据交接边界。[官网项目体验页](https://storyforge-lab.com/storyforge/)关闭 AI 与外部服务，适合先看界面，不能替代完整本地版。

升级前先在旧版导出[完整 JSON 备份](/guides/backup-restore)。作品保存在当前浏览器，同一浏览器、同一 `http://localhost:1111` 地址下的旧数据可以继续使用；在线版、不同地址、端口和浏览器之间不自动转移数据。不要通过清除站点数据升级。正文导出不能代替完整备份。

涉及本地文件夹读写时，浏览器对 File System Access API 的支持会影响部分体验。下一步：[五分钟上手](/getting-started/quick-start)。
