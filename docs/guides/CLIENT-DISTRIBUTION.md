# Windows、macOS、Android 与 Arch Linux 客户端分发

[ZH](CLIENT-DISTRIBUTION.md) · [EN](CLIENT-DISTRIBUTION.en.md) · [FR](CLIENT-DISTRIBUTION.fr.md) · [DE](CLIENT-DISTRIBUTION.de.md) · [IT](CLIENT-DISTRIBUTION.it.md) · [ES](CLIENT-DISTRIBUTION.es.md)

> L4 工程操作说明。正式客户端的版本、附件和更新说明以 [GitHub Releases](https://github.com/yuanbw2025/storyforge/releases) 为准。

## 边界与关联闭包

- 产品：共享运行与分发底座；属于 StoryForge 产品能力研发，不改变作品生产的 S1/S2/S3。
- 交接物：Windows NSIS 安装器、macOS DMG、更新元数据、Android APK、构建与校验结果。
- 数据 owner：Work、World 和各产品媒资 owner 沿用现有契约；不新增数据库表、AI 上下文源或 AI 写字段。
- 入口：`scripts/desktop/main.mjs`、Android `MainActivity` → 已有 React 入口 → 原三注册表与 schema。Windows 复用 `createPortableServer()` 与本机 Codex bridge；Android 只适配 HTTPS 流与系统文件保存，不复制模型生成、候选采纳或导入导出链。
- 更新入口：启动后检查、设置中的客户端更新 → 固定 GitHub 仓库 → 用户确认下载 → 完整性校验 → 用户确认安装。更新不读写作品表、不上传作品或 API Key。
- 备份：`downloadJSON()` 继续调用原有备份序列化；Android 保存文件必须收到系统写入结果后，调用方才可继续替换等操作。取消保存应阻断依赖这次备份的操作。

## 构建

使用 Node.js 24 和锁文件安装依赖：

```sh
npm ci
npm run test:clients
npm run build:windows
```

Windows 推荐在 Windows 机器或 `Build Windows and Android Clients` Actions 上构建，输出 `release/windows/StoryForge-<version>-windows-x64-setup.exe`、`latest.yml` 与 `.blockmap`。macOS 交叉构建还依赖 electron-builder 的 Windows 工具运行环境。`npm run desktop:dev` 可启动本机开发窗口。

Android 需要 JDK 21、Android SDK Platform 36，构建工具由当前 Android Gradle Plugin 解析（本地验证使用 Build Tools 35.0.0），设置 `JAVA_HOME`、`ANDROID_HOME`：

```sh
npm run build:android
```

默认得到 `release/android/StoryForge-<version>-android-debug.apk`。测试包的应用 ID 为 `com.storyforge.client.dev`，不参与正式更新。正式包使用固定 `com.storyforge.client`，先提供下列环境变量，再运行：

```sh
npm run build:android:web
node scripts/distribution/build-android.mjs --release
```

| 环境变量 | 含义 |
|---|---|
| `ANDROID_KEYSTORE_PATH` | 本机永久签名文件的绝对路径 |
| `ANDROID_KEYSTORE_PASSWORD` | 签名库密码 |
| `ANDROID_KEY_ALIAS` | 固定密钥别名 |
| `ANDROID_KEY_PASSWORD` | 密钥密码 |

签名文件和密码不得提交 Git。它们需要由维护者另作安全备份；丢失签名通常无法更新已安装 APK。CI 使用 `ANDROID_KEYSTORE_BASE64` 保存签名文件，另外三个同名密码/别名 Secrets；工作流只在临时目录还原并在结束时删除。未配置签名会阻断正式构建，不能改成 debug 签名绕过。

## 更新与发布

1. 版本唯一来源为 `package.json`。Android `versionCode = major × 1,000,000 + minor × 1,000 + patch`；每段 0–999，正式渠道只接受稳定 `x.y.z`。版本必须递增，不要改公式、应用 ID 或签名。
2. 先通过项目既有 CI、E2E、客户端定向检查，并完成两版本覆盖安装与备份恢复验证；在维护者授权的版本范围内发布。
3. 现有 `release.yml` 在便携包、三平台客户端和正式签名 Android 两版本覆盖升级都成功后，核对发行源码已合入 `main`，再向同一个 GitHub Release 上传 `.exe`、`.dmg`、`.blockmap`、`latest.yml`、`.apk`、便携 ZIP 与 `SHA256SUMS.txt`，最后公开 Release。客户端构建工作流手动执行只生成 Actions artifacts，不公开 Release。
4. 公开后的版本不可覆盖。不要单独提前发布更新元数据，也不要在缺少 Android 包时把 Windows 更新先置为 latest。新版本应使用新 tag 和 release notes。
5. 安装操作先等待现有待保存编辑协调器完成写入，失败则阻断安装。Windows 由 `electron-updater` 检查与下载；禁用自动下载、退出时自动安装、预发布和降级。下载与退出安装各有原生确认窗口。GitHub 下载失败仍可使用当前安装。可通过 `CSC_LINK` / `CSC_KEY_PASSWORD` 接入 Windows 代码签名；未配置时为未签名安装器，系统可能提示未知发布者。
6. Android 只检查固定仓库最新稳定 Release，精确匹配 APK 名称与 URL，验证 GitHub asset SHA-256、APK 包名、递增版本号和当前签名，再调用系统安装器。首次需要用户允许“安装未知应用”。下载或校验失败不得启动安装；用户取消系统安装时旧版保留。

正式发行的完整 CLI 与浏览器检查分别运行在独立 runner；两者都成功后才继续便携构建，公开仍同时依赖全部目标包、客户端和正式签名 Android 覆盖升级。两个检查都记录实际检出 SHA，不以拆分或 PR 条件不适用代替正式发行验收。

## 桌面第三方声明

桌面构建继续先运行 `scripts/distribution/notices.mjs` 生成当前依赖声明。`electron-builder.config.cjs` 的 `afterExtract` 钩子在平台运行时清理前，把本次实际解包的 Electron 许可、完整 Chromium 声明及 NPM 声明原字节保留到应用资源的 `third-party/`，记录 builder 解析且与锁核对的运行时版本，以及声明文件大小与 SHA-256；实际进程版本由 smoke 另行验证。Mac 的文件随 `.app` 一起保留；Windows/Linux 使用同一资源合同。缺文件、空文件、符号链接或缺少当前依赖声明会中止构建，不产出一个只带部分声明的目录。此构建元数据不包含个人目录，不属于作品表或模型上下文；它不替代具体模型、媒资和发布用途的独立许可审阅。

2026-10-30 的 SFQA-006 候选将 Electron 固定到 44.10.0，并针对[上游证书安全公告](https://github.com/electron/electron/security/advisories/GHSA-jr5w-w6x2-84p9)建立最低 44.9.1 的运行时门。`check:dependencies` 先执行 `check:desktop-runtime`，核对精确稳定版声明、根锁记录、实际解析条目和本机安装包版本；该门独立于 npm 的 `--omit=dev`，不把全部工具依赖风险宣布为已解决。打包钩子还要求 builder 解析版本与锁一致；客户端 smoke 及覆盖升级的新版本阶段从实际启动进程读取 Electron/Node/Chromium，再核对包内声明并输出无个人路径的 JSON 证据。旧版升级基线保留原运行时，不据此放行新候选。版本门和合成测试不代表正式安装包已替换、所有平台已运行或用户数据升级已验收，这些状态分别取证。

## 数据保持

Windows 固定用户目录 `%APPDATA%/StoryForge`，固定本地地址 `http://localhost:17831/storyforge/`；端口冲突时停止，不改端口。Android 固定 `https://localhost/storyforge/` 和应用 ID。升级不执行清库或卸载；数据库仍由现有 Dexie 发布迁移管理。不要用卸载、清除应用数据、改 origin 或降级来解决升级错误。

桌面安装版的自定义模型列表、聊天及嵌入等既有模型端点通过受控 IPC 使用 Electron 原生网络，支持系统代理，无需中转站允许页面 CORS。仅受信任主窗口可调用，保留网页安全、沙箱与上下文隔离；不转发浏览器 Cookie、不跟随重定向、不在网络错误后隐藏换地址或重发，流可取消。原有本地固定代理、普通网页请求和浏览器/便携版路径保持各自实现；浏览器版仍需要上游支持 CORS。原生窗口冒烟用无 CORS 的合成中转覆盖模型列表、流式聊天、嵌入、401、重定向拒绝与取消，不读取作者密钥或调用真实模型。

浏览器便携版、Windows 客户端、Android 是独立存储容器。首次迁移应在旧版导出完整 JSON，在客户端显式导入。原浏览器数据不会自动移动。应用更新不等于跨设备同步。

Android 禁用系统自动云备份，避免把用户选择保存的密钥交给系统备份；完整备份由用户自行导出。APK 在后台可能被系统终止，长时间生成应保持应用前台；结果不确定时不要自动重发。Android 无法使用电脑上的本机 Codex CLI，也不支持浏览器目录句柄备份；普通模型服务使用 HTTPS。

## 验收与当前限制

### 跑团本机配音的安装包接入（开发候选）

桌面端和浏览器便携版复用现有 `/storyforge/local-tts/v1` 产品 bridge。操作者须在启动应用的进程中明确配置已有的 `STORYFORGE_TTRPG_LOCAL_TTS_RUNTIME_DIR`；使用 Qwen 时还须配置已完成独立资产准入的 `STORYFORGE_TTRPG_QWEN_TTS_RUNTIME_DIR`。运行库安装、资产核验与许可边界见 [本机语音说明](../../scripts/ttrpg-local-tts/README.md)。本增量不下载模型、不安装 Python、不调用模型或自动采用音轨；当前固定运行库仅在 macOS Apple Silicon 验证，不因 Windows/Linux 包含脚本就宣称这些平台支持新生成。Android 和静态网页不提供本机 Python 服务，已采用音频的播放另按原媒资兼容路径验收。

`local-tts-files.cjs` 从三个当前 product profile 派生同一份精确源码闭包，逐文件校验原 SHA-256，并携带必要的描述、登记证明及许可。便携包保留相对路径；Electron 把同一闭包放在 `resources/local-tts/`，由固定的主进程路径加载，使 Python 能读取实际文件。相关 TypeScript/AI 登记文件只用于原有实现核验，不需要作者的仓库、Git 或 npm 依赖，也不通过网页提供。模型、运行库、任务目录、个人路径和浏览器资料不打入资源包。

未配置或初始化失败时接口返回明确的 JSON 不可用结果，普通应用仍能启动。接口继续要求 loopback、同源和 `X-StoryForge-TTS: 1`；查询及创建等待任务不启动语音，启动、租约、停止、原始结果核查仍沿原唯一任务。初始化失败不在后台反复重试；修正配置后重新启动应用。不能通过修改包中脚本绕过原 profile 校验或为旧任务取得新执行权。

打包回归覆盖独立资源目录的三 profile 核验、真实便携复制函数、Electron 资源路径、同源 HTTP、等待任务幂等与取消后不能启动；使用合成运行库记录，模型调用为零。`smoke-package.py` 再用包内 Node 核验物理资源。实际安装后的 Qwen 生成、两种声线听感、权利确认、采用与完整游戏仍须单独验证，不能以这些工程检查代替。

### 客户端通用验收

- `npm run test:clients`：更新状态、原生确认门、非法 IPC、网络异常、SSE 分块/取消、网页不出现客户端更新入口。
- `node scripts/desktop/smoke.mjs`：独立临时 profile 中启动、renderer 无 Node 权限、重启后 IndexedDB/localStorage 保留。Windows Actions 对真正的解包程序执行此检查。
- Android `testDebugUnitTest`：稳定版本顺序、下载来源白名单与反例。
- Android `:app:connectedDebugAndroidTest`：在隔离模拟器中启动打包 WebView，检查固定 origin、原生插件、HTTPS 限制及 Activity 重建后的 IndexedDB/localStorage；不等于两版本覆盖升级验收。只执行本应用测试，不运行依赖库自带的测试应用。
- 发版前人工/设备验证：旧版保存实际作品与媒资 → 导出备份 → 安装更高版本 → 核对内容与存档 → 重启 → 导入备份；取消安装、网络中断、磁盘不足、签名不匹配均应保留旧版。
- 单元测试和重启探针不等于两版本安装器升级验收。当前还需 Windows 真机与 Android 真机的覆盖升级验收、移动端所有产品的触屏/键盘布局验收，以及首次公开 Release 后的真实 GitHub 更新验证。
- Android 完整 JSON 和数据管理页文本导出已接系统保存；其他专用媒资/独立网页游戏导出入口仍需逐项设备验收，不能因此宣称所有网页能力已完成移动适配。

参考：[Electron 更新](https://www.electron.build/v26/docs/features/auto-update/)、[Capacitor 原生代码](https://capacitorjs.com/docs/android/custom-code)、[Android 签名](https://developer.android.com/studio/publish/app-signing)。

## 客户端反馈与观测候选增量

### 我的反馈与修复进展

支持本协议的客户端在提交时可逐条选择“接收本条反馈的处理进展”；默认不选择，不开启统计或自动错误上报。需服务端 capabilities 明确支持 `feedbackFollowup:1`，旧后台不支持时保留草稿，作者可以取消跟进选择后使用原反馈方式，不静默丢弃选择。

本机“我的反馈”保留回执、独立随机跟进凭据和最小公开进展，不保存完整表单或截图，不进入作品/世界表或项目备份。凭据在发送前保存，用 Web Locks 串行保护多标签；没有安全存储能力时不发送无法认领的跟进请求。原手稿、三注册表和 AI 写回没有变化。旧反馈不自动认领，清除浏览器/客户端数据后不凭编号找回私人进展。

源码运行、便携和原生安装版共用应用内入口。启动、恢复前台和联网后有界检查；每条通常10分钟，每轮最多两批各三个10秒请求，失败指数退避，五次后暂停至明确重试。关闭应用不承诺实时推送。进展revision去重，客户端接收与用户标为已读分开回执；停止跟进保留离线待办，晚到的查询或提交回执不能恢复订阅。

用户可见说明与后台内部备注分开。只有服务端核实正式发行、修复提交包含、完整发行门与附件后才发布“修复已上线”；按平台和运行渠道判断适用性。APP_BUILD_ID精确匹配经核验的发行源码才称当前构建已包含修复，local或仅版号较新的源码不据此宣称已修复。不会自动修改用户仓库、升级软件或写入作品。

跟进沿用90天期限，应用打开时清理到期本机凭据；到期不等于问题解决。平台schema5、代理/管理界面部署、源码入口及正式安装包须分别验收，未交付的旧版本不具备此能力。跨仓库验证见平台 `Feedback client integration`：冻结两个精确commit，以隔离后端和浏览器完成提交→认证管理→公开进展→补收→已读→离线撤回；不使用作者项目或生产样本。

本增量依赖客户端 PR #142 与本地故障摘要 PR #144；未发布前不代表固定下载包具备这些能力。属于总纲 §8 共享工程底座的产品研发，数据 owner 为安装环境及维护者反馈服务；不涉及 S1/S2/S3、世界引用、作品媒资、AI 上下文/采纳或 PROJECT_TABLES。安装偏好和有界队列使用独立 localStorage 键，不进入作品导出。服务器独立 SQLite 保存运营数据，由 platform 仓库管理迁移、过期与删除。

统一 HTTPS 接口 `/v1/client-support/{events,feedback,forget}`，协议 version=1。客户端包不携带后台管理凭证。反馈必须点击确认；只有回执 id 与请求 id 一致才显示成功，未知结果保留同一请求 id 供手动重试。错误正文、手稿、Prompt、模型回复、密钥、完整 URL/磁盘路径、屏幕和内存转储不进入自动协议。

统计首次观测与活跃采用安装随机 UUID，服务器使用私有 HMAC 摘要；按北京时间和独立安装/日期去重。D1/D7 为精确自然日 cohort，未成熟显示 null；离线补传最长 30 天，cohort 在延迟窗口后固化汇总。Debug APK 和 Windows 测试用户目录禁用自动采集；CI 不创建安装标识。GitHub 工作流同时验证 shared feedback/diagnostics 变动。

Windows 只保存固定枚举的进程异常摘要；主进程原生硬崩溃未能捕获时只能以未正常退出提示，不能冒称已获得转储。Android Java handler 保持系统终止行为，Android 11+ 读取本应用 ApplicationExitInfo 元数据，不读取 trace 流。原生数据返回后再通过统一白名单校验。原生历史回放按原发生时间、类型、构建和脱敏位置去重，避免已收到回执的摘要换新编号重复计数；本机支持队列最多记住 20 条已授权原生发生记录，沿用七天保留边界，关闭故障处理或确认删除时一并清除。不同发生时间的真实新事件仍独立记录，原有队列、重试与服务器限额保持；不修改历史服务器计数，也不以此宣称崩溃根因已解决。

验证包括：同安装跨升级及日内去重、离线乱序与成熟留存、删明细后的迟到重传、权限/过载/非法字段、普通 Bug 无日志提交、建议不带诊断、失败保留输入与同编号重试、关闭采集、真实打包启动和独立浏览器操作。

## 用户协议与首次启动（2026-10-16 候选）

共享客户端版本准备为 4.0.2，尚未发布正式 Release。Windows、Android 和便携包复用 `ClientAgreement` 与随包提供的 `client-legal.ts`。官网体验与开发预览不使用安装版启动门。

2026-11-17 起，客户端直接进入产品，不再显示首启协议页或要求勾选确认。设置页底部仅保留一行「用户协议」小字入口，默认收起，作者点击后可离线阅读全文。协议阅读状态不阻挡编辑器、更新提示或本地存储失败后的使用；不自动写入点击同意记录，也不以移除首启门为由开启统计或故障上报。历史同意记录和诊断选择仍按原支持处理保护读取；主动反馈继续逐次预览、确认和获取回执。

软件使用与故障诊断处理只在统一协议正文说明；客户端不解释后台指标。随机标识为去标识处理，不将其冒称为完全匿名。手动问题或建议仍逐次预览、确认和获取回执。

独立安装态浏览器验证：先运行 `npm run build:portable`，再运行 `npx playwright test --config playwright.clients.config.ts`。便携包在 4182 端口验证登录、反馈与协议。另有两项账号测试依赖源码模块和本机 MCP 服务，在 4183 端口使用隔离源码快照，要求实际走登录流程。开发模式完整 E2E 不替代此生产模式门禁测试。Windows smoke 与 Android WebView instrumentation 同时验证单一协议入口、接受前不上传与重启持久化。

## macOS 与正式覆盖更新验证（4.0.2）

`npm run build:macos -- --arm64` 或 `--x64` 生成对应 DMG；应用使用同一桌面入口、固定 origin 和 `~/Library/Application Support/StoryForge`。当前采用 ad-hoc 签名，不是 Developer ID 签名或 Apple 公证。macOS 更新固定读取官方仓库最新稳定版，选择当前 CPU 的精确文件名，验证大小与 GitHub SHA-256；用户确认后再次验 hash、打开 DMG 并退出，由用户拖入“应用程序”替换，不假装完成无人值守安装。

`upgrade-smoke.mjs` 在隔离目录运行既有正式版本和本次候选，旧源码 SHA 与版本由客户端工作流的 `PREVIOUS_CLIENT_REF` / `PREVIOUS_CLIENT_VERSION` 一起指定；探针必须传入旧版号并核对实际应用版本，不能沿用固定旧值。v4.0.6 候选从正式 v4.0.5 验证覆盖升级；每次发行都必须同步两个工作流的旧版号与精确源码基线。Windows 实际运行两个 NSIS 安装器，Mac 从新 DMG 替换应用。生产 `createWorkspace()`、注册表派生的完整导出/导入是测试唯一作品入口；比较完整导出，验证正文、封面、OPFS 探针、非法备份零写入与恢复后重启。此证据不代替全部产品媒资/游戏存档或真人移动布局验收。

原生升级用的测试脚本由 `build-upgrade-fixture.mjs` 单独打包，须沿用生产代码的 `?raw` 文本导入语义，准确内嵌源码而非把其当模块执行。该支持只用于测试包构建，不改生产导入导出流程，保留完整旧数据比较和安装替换断言；测试包编译通过仍须继续实际 Windows/Mac 升级与恢复验证。

旧版造数与替换前重启必须使用 `PREVIOUS_CLIENT_REF` 对应的生产代码。构建器显式接收源码目录、输出路径与期望版本，分别生成 `native-upgrade-old.js` 和 `native-upgrade.js`；每阶段核对实际应用版本与脚本来源版本。不得把新版脚本注入旧版，提前升级旧库来绕过真实迁移。新版本只通过现有只读备份转换器补齐注册表声明的新增空表和格式版本，再逐值比较完整旧数据；不忽略差异、丢行或改写旧备份。Android 测试 runner 同时携带两份脚本，正式应用不包含测试脚本。

Android 正式验证用永久密钥在本机签署测试 runner；新正式 APK 与测试 runner 暂存于 Release 草稿，CI 只接收签名后的 APK，不接收密钥。手动升级检查从本次草稿取得新 APK；正式 release 调用升级检查时使用本轮 `client-android` 不可变 artifact，覆盖本机签名回退和 CI 密钥签名两种生产路径，避免重新读取可变草稿或重建另一份包替代验收。旧 APK 从既有正式发行下载。分别安装旧 APK、执行 seed、`adb install -r` 新 APK、执行恢复和重启校验。旧版号在升级工作流的 `PREVIOUS_CLIENT_VERSION` 指定，与桌面旧版基线一致。测试 JS 只进入 androidTest 的 assets，不进入公开应用。发布前删除临时 `upgrade-test-*.apk` 附件。

没有 Actions 签名 Secrets 时，正式发布工作流读取草稿中维护者已上传的同版本 APK，校验正式应用 ID、版本和固定证书指纹。未提供正式 APK 则发布失败；不会退回 debug 包。Windows/macOS 仍由 GitHub 自动构建。iOS 本次暂缓。

本机签名构建须与 `clients.yml` 的六项公开社区 `VITE_STORYFORGE_COMMUNITY_*` 输入一致。Actions 未配置的变量会作为空字符串传入；本机直接省略会产生不同的编译字节。先记录公开构建输入并核对独立 Web 载荷，再签名、暂存和运行升级；私有签名参数继续只在本机环境中读取。

Android 构建还在包内携带 `storyforge/build-source.json`：精确源码 commit/tree、版本、是否存在未提交内容及全部应用 Web 文件的大小/SHA-256，不包含机器路径、作者数据或凭据。PR 的合成检出与候选 head 可有不同 SHA，但必须同 tree；Android 构建的可见 build ID 与声明都绑定实际候选 head。正式消费只接受 clean 来源；旧同版本包、缺声明或载荷增删改均拒绝。客户端 job 同时对照当前源码独立构建的完整 Web 文件，包名/版本/原证书检查仍保留。此声明和逐文件比较不是对未知原生字节码的独立反编译证明，原生启动与升级门仍须实际通过。

正式四阶段升级前保存新 APK 的来源与摘要，四阶段全部成功后再次核对原摘要并生成不可变 run artifact。publish 在任何 tag/Release 写入前，逐项验证四阶段日志摘要、源码、版本及最终客户端 APK 与已测 APK 的完整字节相同；不同则失败，不重新从同名草稿取另一份作为测试凭据。公开旧 Release 不回填新声明或覆盖资产。

已公开 v4.0.5 Android 的已核验原始输入属于 `372af8bdba34f2ea3b3e3cf2020d0815d0072ce4`，与正式 tag `4dd8a4a1c9b6ef49924520c65cff5fb652f123c5` 的来源范围不同。验证该旧 APK 时，旧 Android 造数脚本应从实际 372 源编译并另存证明；不能直接套用桌面 `PREVIOUS_CLIENT_REF` 后声称准确旧库验收。新版本仍使用固定永久证书、应用 ID 和存储 origin，不卸载或清库绕过。

## 模块加载失败的明确恢复

React 页面模块或预加载样式失败时，错误页的“重试”先等待既有编辑保存屏障成功，再由用户这一次操作重新加载页面，避免只重置错误边界而反复显示缓存的加载失败。保存失败时保留错误页并阻止重新加载；持续资源故障仍显示失败，不后台循环重试，不清空浏览器数据、不切换 origin。普通渲染/业务错误继续走原有边界重置，不自动刷新。此恢复不等于已确认首次加载失败的网络、构建或缓存根因。


## 社区作品集的公开构建配置

正常 Git 运行、便携构建、桌面及 Android 构建共用 `src/lib/community-works/public-deployment.json` 的正式公开连接信息，无需私有密钥或另建账号系统。本地创作仍可离线使用；仅在作者主动投稿或参与社区互动时验证邮箱。社区页面为 <https://yuanbw.vercel.app/community-works/>。

需要禁用入口时设置 `VITE_STORYFORGE_COMMUNITY_SHARING=0`。连接独立测试或自建服务时，必须同时设置开关为 `1`，并完整设置 `VITE_STORYFORGE_COMMUNITY_API_URL`、`VITE_STORYFORGE_COMMUNITY_SUPABASE_URL` 和 `VITE_STORYFORGE_COMMUNITY_SUPABASE_PUBLISHABLE_KEY`；缺项或不安全 URL 会拒绝连接，不混用正式与测试环境。publishable key 是公开客户端标识；数据库服务端 secret key、审核模型密钥和管理授权凭据不得写入这些变量。

本次交付范围为源码主干和官网社区入口；各平台正式客户端由维护者随后依照本文现有流程打包、验证并发行。

### 可选增强故障诊断

现行主干在偏好缺省时默认启用有限本机操作轨迹，已移除旧设置开关；已有明确关闭、异常值和存储失败仍关闭（PR #535）。这不启用自动故障上报。启用时只保存最近五分钟最多20项闭集页面类别/动作代号，不读取输入值、DOM文字、作品/章节ID、URL、手稿或模型内容。错误附带闭集分类和既有脱敏代码位置；桌面原生通知可附进程类别、退出原因和数值退出码。操作代号表示作者触发动作，不表示保存/采纳已经成功。未标注动作的按钮只记 button，不从按钮文字猜测语义。

网页错误捕获时冻结轨迹；原生崩溃在当前进程尽力写入，桌面异常中断只在下次启动检测，不能当成确认崩溃。Android在下次启动时只关联此前持久化轨迹中时间吻合的动作，不将新会话动作倒填旧故障。操作轨迹按事件之前五分钟过滤；本机历史仍沿原七天/有界摘要，后台错误详情仍30天。退出、断电、磁盘/权限错误可能让最后的轨迹缺失，不保证每次故障都有报告。

客户端先读取原支持域名的 capabilities，仅服务端明确支持时发送可选details；旧部署/离线仍按原格式提交基础错误。人工反馈和公开URL交接保持原有确认，URL不附新详情。增强选择关闭后清除操作缓存及待发详情，旧数据不补造，不采集console原文/转储。客户端源码、平台API/代理与受保护后台展示分别验证，未实际发行/部署不得宣称已上线。


## Arch Linux x86_64 桌面包

Arch 使用同一 Electron 主进程、React 入口、三注册表与作品 owner。属于共享分发能力研发，交接物为 `StoryForge-<version>-arch-x64.pkg.tar.zst`，不新增作品表或模型写入入口。客户端默认用户目录为 `~/.config/StoryForge`（遵循系统 XDG 配置），固定 origin 为 `http://localhost:17831/storyforge/`。

`npm run build:linux` 生成 Linux 桌面目录。`arch-client.yml` 在 GitHub 的 Ubuntu 构建机生成该目录，随后在 Arch Linux 容器中使用 `makepkg` 生成原生软件包，以 `pacman` 实际安装。测试使用非 root 用户、Xvfb 的 X11 显示服务和隔离用户数据，保留 Electron 沙箱。容器仅为 Chromium 沙箱开放命名空间权限。测试覆盖应用菜单与图标、窗口启动、协议确认、渲染进程崩溃恢复、重启、重复安装、卸载后重装及原生产备份/OPFS 内容保留。正式发行同时使用准确旧生产源码、旧正式软件包与当前源码的隔离夹具完成跨版本覆盖升级；原同版本重装、卸载与恢复检查保留。该环境不代表各桌面环境及 Wayland 的人工验收。

安装或更新下载的软件包时，在文件所在目录运行 `sudo pacman -U StoryForge-<version>-arch-x64.pkg.tar.zst`。启动菜单中的 StoryForge 或运行 `storyforge`。卸载使用 `sudo pacman -R storyforge`，作品保存在用户目录。便携版的浏览器作品可通过现有完整备份导入客户端。

应用内更新检查只选择官方仓库、当前架构的稳定版包，下载并校验 GitHub 提供的大小和 SHA-256。用户确认后退出并定位已校验文件，由用户通过终端执行上述 `pacman` 命令。软件包的系统安装授权由操作系统处理。

完整发行通过 `clients.yml` 调用 Arch 工作流，验收成功才上传 `client-arch-x64`。`release.yml` 将其纳入所有平台的发布依赖、附件上传及 `SHA256SUMS.txt`。


对已生成的精确候选包补做 Arch 升级取证，使用独立的 `arch-upgrade-candidate.yml` 手动入口，并提供 `candidate_run` 与 `candidate_source`。它只读指定正式运行的不可变 `client-arch-x64` artifact；需要的 `actions: read` 仅属于该独立诊断。常规 `arch-client.yml` 不接受这两个诊断参数，也不嵌套诊断入口；正式调用链不因可选补验而增加权限，Arch 全部必需检查继续无条件执行。

## 客户端邮箱身份（2026-12-01 增量）

归属共享账号基础设施的产品研发，不属于作品生产阶段，不调用AI、不新增作品表。平台账号中心是身份与统计 owner；客户端独立本机键只保存安装编号及限定用途凭据，不进入 PROJECT_TABLES、Context Gateway、Field Registry 或作品备份。

正常源码、portable、Android、Electron 共用 main.tsx 的 ClientAccountGate，默认启用。仅静态 no-AI showcase/独立玩家沿用既有产品边界；开发浏览器测试显式 DEV fixture 可跳过，生产构建忽略该测试开关。公开地址默认 accounts.storyforge-lab.com，不需要在打包机注入密码。自建服务可通过 VITE_STORYFORGE_ACCOUNTS_URL 指定完整 HTTPS origin，保存状态按 origin 隔离。

客户端邮箱协议是自有第一方OTP接入，不伪称OAuth confidential client。单次随机proof经服务端专用HMAC隔离，复用中央邮件全局/邮箱/IP限流，最多5次猜码、10分钟到期。成功只发用途限定的不透明客户端凭据，不下发Supabase access/refresh、service role或管理密钥。仅能查询本人客户端身份、记录前台使用与退出；不能操作账号管理、社区内容或官网会话。

首次登录成功之后可离线使用。远端故障不卸载编辑器；身份失效时停止账号上报并提示在设置重新登录。已有作品有明确恢复入口，不锁住导出；它不是防篡改/授权许可系统。切换账号不迁移、清空或自动共享本机作品。注销在线身份不删除本机作品。

使用统计是联网前台观察：启动/恢复前台与近期交互、30分钟节流，同日同安装去重，再按账号去重。无离线补造、无后台轮询活跃。网站注册/网站活跃/客户端活跃/安装数分别呈现。匿名诊断设置维持原值。客户端会话连续90天无使用过期，账号版本撤销/停用/注销/恢复作业会撤销凭据；旧客户端、旧包不回改。

验证：独立 account Playwright 配置启用真实门；普通产品场景使用 DEV-only 账号fixture。单元覆盖响应校验、限流、端点校验、存储隔离、离线/后台/前台统计；数据库迁移、RLS、撤销、聚合、到期清理、导出与关闭由 platform 仓库验证。正式发行由用户的独立打包任务执行。
