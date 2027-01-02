# 更新日志

## 2027-01-02 · 版本历史、反馈进展与章后整理

- **[版本历史](/guides/backup-restore)**。主干在显示列表时只保留快照摘要，减少多份大备份同时占用的内存。恢复时选中一份，确认“恢复为新项目”（#1344）。
- **[我的反馈](/feedback/bug)**。自动查询期间点击“检查进展”，手动检查会排队。停止跟进未获确认时会延后重试，其他反馈仍可查询（#1337）。
- **[本地 Agent](/guides/local-agent-mcp)**。章后整理恰好在查询时完成，下一次查询会核对采纳结果。请保留原操作编号（#1335）。
- **[创意工坊](/guides/workspace#切换工作区后找不到刚才的插件)**。快速切换工作区时保留所选页签，避免沿用上一个工作区的作品（#1328）。
- **[AVG 声音](/guides/avg-ai-media)**。组装和恢复时复核大段原音所需的临时内存减少，仍会逐字节核验原件（#1324）。
- **[下载与升级](/updates/compatibility)**。1 月 1 日发布了 v4.0.14 和 v4.0.15，按安装包版本核对修复范围。

## 2026-12-31 · 长篇创作、安卓写作与保存恢复

- **长篇**。[角色补全](/features/longform/planning)使用选定的模板和维度。[场景细纲与正文](/features/longform/writing)更注重人物选择、行动和后果。可以只写一场，也可以指定场数，审稿时检查最后一个动作是否符合章纲（#1300）。
- **Android**。点正文顶部章名切换章节，选中文字后先核对修改范围。优化了中文选字中断后的保存和快速换行后首个拼音的输入。[短篇](/features/shortform)可先讨论试写，选中回复加入补充要求，稍后再看候选稿（#1293、#1299）。
- **[AI 小镇](/features/interactive/ai-town)**。保存设置时新勾选的世界资料会保留。确认选择后仍需单独保存出口范围（#1311）。
- **[备份](/guides/backup-restore)与[故障排查](/guides/troubleshooting)**。打开导出页查看自动备份时间时，找到最近有效快照就停止读取。桌面页面进程退出后可确认关闭窗口。客户端刷新模型列表时会保留地址被拒的具体提示（#1284、#1286、#1292）。
- **[本地 Agent](/guides/local-agent-mcp)**。修复语音准备期间取消后仍可能开始录音或朗读的问题（#1281）。[跑团](/features/interactive/ttrpg)在同一次读取中用同一份状态判断可用行动（#1274）。

## 2026-12-29 · 漫画出图与反馈进展

- [小说转漫画](/features/comic)连接 OpenAI 官方接口时会预填图片型号。切换服务时，手动填写或清空的内容会保留。先核对型号，再选一格试生成（#1265）。
- [我的反馈](/feedback/bug)恢复联网后可再次检查进展。标为已读只确认你看到的那次更新，其他窗口收到的新进展仍会提示。停止跟进时只处理选中的反馈（#1262、#1270）。

## 2026-12-27 · 正式版 v4.0.13

[v4.0.13](https://github.com/yuanbw2025/storyforge/releases/tag/v4.0.13) 已修正长篇批量生成卷级大纲时，旧版在发送前误判输入过长的问题（#936）。[升级](/getting-started/install)后点击“重新读取”，核对资料再确认生成。模型服务自身的上下文上限仍然适用。详见[版本兼容](/updates/compatibility)。

## 2026-12-27 · 逐段修订、漫画表单与本地授权

- [节点创作](/features/nodes)保存后读回相同的图时，审校面板保持打开。可继续勾选段落、预览修订，确认采纳后再回正文检查（#1241）。
- [小说转漫画](/features/comic)的列表输入框按实际分组和序号标注。编辑多个人物时，可用读屏软件区分各自的外观描述（#1246）。
- [本机 Codex](/getting-started/model-config)修复了 Windows 检测连接时旧进程占用临时目录可能造成的中断（#1237）。
- [本地 Agent](/guides/local-agent-mcp)的连接与授权提示跟随界面语言。核对节点执行计划、采纳正文或切换语言时，会检查请求与授权是否仍匹配（#1234、#1252）。

## 2026-12-25 · 连接测试、地图重绘与中断恢复

[AI 小镇](/features/interactive/ai-town)修复了选择世界版本后确认消息晚到、资料勾选项消失的问题（#1232）。先定故事起点，再勾选人物和地点，保存后重开草稿核对。重新选择世界版本前，请先记下原来的范围。

- [模型配置](/getting-started/model-config)切换服务或型号后会清除旧测试结果。OpenCode Go 自动按对话传递会话标识，缺失时提示检查代理转发（#1208、#1210、#1218）。
- **模型响应与检索**。修正 Gemini 型号前缀、流式响应的分段读取和出错判断。流式请求只在明确限流或符合条件的服务暂不可用时有限重试。百炼向量 v3、v4 的索引请求每批最多 10 条（#1216）。
- [地图参考图](/features/longform/worlds-maps)通过 Gemini 原生接口重绘时沿用选定的直连或代理。生成后先对照原图，再决定是否使用底图（#1217）。
- [创作助手](/guides/assistant)在检查恢复记录时，停止或切换会谈会阻止旧任务启动。补充了[本地 Agent](/guides/local-agent-mcp)在六种界面语言下核对截断回执的方法（#1222、#1223）。
- [文字冒险](/guides/text-adventure-first-game)修复了产品包面板重复报告同一结果的问题。导出社区包后，先在下载目录检查文件再分享（#1226）。

## 2026-12-23 · 模型连接、启动恢复与多语言回执

- [模型配置](/getting-started/model-config)更新了内置预设和推理模型的测试参数。智谱聊天可在支持的本机环境切换代理和恢复直连，附设置截图（#1201、#1203）。
- [启动与诊断](/guides/troubleshooting)在入口文件加载失败时提供手动重载，保留倒序到达且相隔至少一秒的错误摘要（#1197、#1199）。[便携包](/getting-started/install)增加六语启动说明（#1178）。
- [世界观单项扩写](/features/longform/worlds-maps)保留导入的非空符号文本（#1174）。[采纳与恢复](/guides/ai-workflow)改进章节、角色回执和原始诊断的显示（#1191、#1194）。
- [跑团续团](/guides/ttrpg-first-campaign)、[文字冒险地点审查](/guides/text-adventure-first-game)和[开放世界读档](/guides/open-world-first-game)可按当前语言查看提示，核对原名和旧进度（#1182、#1187–#1189）。
- [MCP 工作流实验](/guides/local-agent-mcp)在模型达到输出上限时会标记截断，保留可用的片段供核对，并阻止把它传给下一步（#1205）。

## 2026-12-21 · 六语言、篇幅选择与任务恢复

- **语言**：主干已合入简中、英、法、德、意、西六语言界面及知识库。补充[切换步骤与实际截图](/getting-started/install)，说明作者原文和运行中任务的语言边界（#993及后续修正）。
- **篇幅由作者决定**：长篇完整短稿保留审阅，默认单次请求；短篇章节分配显示合计和差额，旧预算可按条件退回修改。补充[写章](/features/longform/writing)、[短篇](/features/shortform)与[炉娘整书](/guides/assistant#one-click-book)的补写次数和恢复步骤（#997/#1001）。
- **恢复**：补充[精细章纲确认冲突](/features/longform/planning)、[节点目标被删除](/features/nodes)及[启动版本错误](/getting-started/install)的处理，保留配置、旧结果和原数据（#1015/#1094/#1138）。
- **模型设置**：说明官方OpenAI退役提醒和硅基流动向量密钥换新，按准确服务和型号核对、手动测试后切换，不自动改预设。见[操作步骤](/getting-started/model-config)（#1011/#1144）。
- **开发核对**：发行验证、翻译来源、类型与回归夹具修正不逐项计为新增功能；未合并、未推送和未提交内容见[开发记录](/updates/development-status)，正式包事实见[版本兼容](/updates/compatibility)。

## 2026-12-15 · 本地Agent通过MCP操作项目

- **连接与授权**：新增[MCP实操教程](/guides/local-agent-mcp)及中英文实际界面截图，说明Codex/IDE配置、作品列表、工作区读取/操作、本机设置与删除的独立授权，以及撤销和回执恢复。授权窗口持续在线时没有固定一小时时限；关闭、撤销或切换账号结束访问（#991/#994）。
- **创作与导入**：说明长短篇、节点、世界、改编和作者自建互动作品怎样沿原生流程生成、审阅、采纳及读回；补充原文创建改编、目录内多份完整JSON备份恢复及中断继续。随附成品按工作区身份排除。
- **正文与保存**：正文来源按规范章序排除未来资料，旧检索正确区分相邻章节；角色保存事务和回执接线已修复。相关使用说明见[写章与改稿](/features/longform/writing)、[导入](/guides/import)与[AI流程](/guides/ai-workflow)。
- **升级与开发状态**：主干数据库v22／完整备份v20的操作边界见[版本兼容](/updates/compatibility)。MCP修复已合入；国际化进入PR待合并，坐姿助手等本地后续继续在[开发记录](/updates/development-status)独立登记。

## 2026-12-13 · 更新项目MCP与国际化开发记录

[开发记录](/updates/development-status)补充项目MCP的创作范围收口、世界/地图及原文/备份恢复适配，区分其已推送状态、旧源分支的未提交内容和共享历史；另登记本地国际化的面板、校验、任务语言与内置示例后续，以及小镇方案草稿。各项尚未合入主干，未作为正式功能操作说明。本轮主干仅新增流量归档，现有指南和正式版本事实保持。

## 2026-12-11 · Qwen下线提醒与源码环境

- **模型设置**：补充官方 `qwen-max` 下线计划的实际界面截图，逐步说明查看官方日期、保留原预设、验证替代型号及切换任务路由。提醒不会自动更换作者配置。见[操作步骤](/getting-started/model-config#qwen-retirement-plan)，主干实现[#978](https://github.com/yuanbw2025/storyforge/pull/978)。
- **源码安装**：构建依赖修复后，将Node要求细化到24.15.0或更高的24.x补丁，并说明检查版本与重新安装依赖；安装器/便携包仍直接启动。见[安装指南](/getting-started/install)，构建修复[#982](https://github.com/yuanbw2025/storyforge/pull/982)。
- **开发状态**：[记录](/updates/development-status)新增小镇实现、MCP项目分流及国际化/坐姿助手后续的实际分支状态，区分已推送、未推送、未提交和共享历史；主干同步与等价/零净差不重复计功能。

正式包范围见[版本兼容](/updates/compatibility)。

## 2026-12-07 · 补充分支开发状态

[开发记录](/updates/development-status)补充外部MCP原型的节点、编辑器、角色聊天、改编及本机/社区适配范围，更新为“已推送、工作区干净、未合入主干”；另登记AI小镇6项未提交的契约与路由草稿。旧提交、主干同步、等价补丁与未提交观察分别保留，不将其写成新发布功能。本轮主干只有流量归档，现有操作指南与正式版本事实保持。

## 2026-12-05 · 炉娘全书初稿、登录恢复与完整资料

- **炉娘一键写长篇**：独立长篇的Agent会谈可从一句构思连续准备全书设定、人物、卷章场景、正文与交接记忆；默认100万正文字、21卷334章，可调整篇幅。新增逐步教程与实际界面截图，说明预计调用数、暂停、继续、预览、TXT导出和整书采纳。见[炉娘教程](/guides/assistant#one-click-book)（#963/#965）。
- **本机登录**：源码多端口、便携及桌面本地服务共享当前系统用户的账号缓存；作品与模型设置仍按原地址独立。验证码按钮、同标签页刷新续填、退出状态及缓存失败恢复补齐。见[安装与登录](/getting-started/install)（#939/#940/#956/#967）。
- **完整资料**：取消文本请求/导入/各领域执行的软件Token容量拦截，保留作者显式消费授权、实际计量、来源与候选确认；完整已写章节不再因超过200项必读资源而使卷章纲/细纲准备失败。见[模型配置](/getting-started/model-config)、[导入](/guides/import)、[费用](/guides/token-cost)（#934/#936/#945）。
- **本机Codex**：明确已有全局指令的显式兼容开关及来源检查，保留原请求与错误。见[连接步骤](/getting-started/model-config#已有-codex-全局指令时)（#937）。
- **插件开发包**：中英文下载包与现行来源摘要同步，操作继续按[插件开发指南](/workshop/develop)（#949）。

正式版本范围见[兼容说明](/updates/compatibility)，未合并开发按[本地分支记录](/updates/development-status)核对。

## 2026-12-02 · 互动教程配实际界面截图

为[跑团](/guides/ttrpg-first-campaign)、[文字冒险](/guides/text-adventure-first-game)和[文字开放世界](/guides/open-world-first-game)补充25张实际项目截图，按步骤说明按钮、填写位置与结果，点击可看大图，同步中英文。截图依据主干 `ace5cebe`。

实际操作同时补齐项目启用，以及“分析可玩起点 → 生成严格 Brief → 保存 Brief revision”的遗漏步骤，说明世界交接跑团会建立草稿；修正《雾港：失潮钟声》属于AVG的事实。内置作品游玩与作者制作分开配图，模型连接域名已遮挡。


## 2026-12-02 · 三类互动产品完整实操教程

新增独立的[跑团教程](/guides/ttrpg-first-campaign)、[文字冒险教程](/guides/text-adventure-first-game)和[文字开放世界教程](/guides/open-world-first-game)，以有限范围的示例目标逐步说明准备、实际入口、字段填写、审查、玩家存档、恢复与修订。

跑团补齐规则、席位、车卡、第一轮裁定、续团和开放预览的独立路径；文字冒险补齐来源处理、制作工件、逐图确认、主线与不同路线、正式包和独立网页导出；文字开放世界明确发布前独立校准/灰盒与发布后真人双结局的顺序，再说明后继修复版本和旧档验证。同步中英文目录、侧栏及功能页入口，操作依据主干 `42bed2c7` 核对。


## 2026-12-02 · 补查安装、备份与模型设置说明

[备份教程](/guides/backup-restore)修正当前数据库v16／备份v20，补全恢复独立副本与逐项读回步骤；旧版记录继续按日期保留。[模型配置](/getting-started/model-config)补充字段填写、任务预设、实际路由和失败排查，区分旧输出上限与现行服务容量。

[安装与更新](/getting-started/install)说明安装包、便携包、源码的选择、校验和与保留本地修改的Git更新步骤。示例页补充进入、存档与副本操作；隐私页纠正协议阅读和源码活跃记录说明。能力表前置现行状态，AVG突出实验准入，插件指南明确已合并PR与主干克隆事实。中英文同步，依据主干 `b3676f7b` 的实际代码及PR状态。


## 2026-12-02 · 补齐功能面板实操与通用操作

新增[首页、任务与封面](/guides/workspace)、[炉娘、讨论与语音](/guides/assistant)、[章后工具逐步操作](/guides/longform-tools)。逐步说明状态提取、物品流水、故事年表、修炼事件、场景考证、资料检索及保存回读。

扩写长篇准备、写章、改稿、角色驱动、伏笔事实、参考分析、文风、多世界地图、节点与本地文件同步；短篇、剧本、漫画、漫剧和互动产品补充逐页操作、输入示例、检查点与局部失败处理。AVG补充两个预设的实际试玩顺序、规则与选项区别、素材绑定和演出时机。导入、导出、模板、用量和三类反馈表单增加操作步骤。

同步中英文教程目录与侧栏，修正社区投稿说明；群机器人旧指南标明已停用，历史正文保留。文档站说明补充当前登录入口及查找教程的方法。


## 2026-12-02 · 按任务操作教程

新增[操作教程目录](/guides/tutorials)、[第一个AVG](/guides/avg-first-game)和[AVG图像与声音](/guides/avg-ai-media)。AVG补齐世界封存、工程预设、对白/规则/媒资、逐项候选、组装试玩、存档返修与实验能力关闭时的处理。

短篇、剧本、漫画、漫剧、跑团、角色聊天、小镇、长篇、世界引擎、文风和本地记忆补充可执行步骤与结果核对。功能页的操作说明前置，日期更新移到后方保留；教程目录覆盖节点、文字游戏、导入导出、模型/候选、备份、费用和插件等现有手册。区分草稿、候选、正式作品、预览、发布和存档，不把预览/实验入口写成已完成能力。


## 2026-12-02 · v4.0.12 正式发行

- **开始使用**：邮箱验证码登录，可复用社区账号；已有本机作品可从登录页恢复进入，登录后可离线创作，退出或切换账号不删除作品。
- **生成与恢复**：修复提示词面板延迟加载；旧版候选保留原文供查看和复制，需要重新生成时明确开始新任务；当前候选显示前校验完整性。
- **外观与连接**：新增青绿山水独立副本，旧暖宣毛笔主题迁移到青绿山水；补充 Sonnet 4.5 退役提醒并更新安全依赖。
- **下载与升级**：Windows、两种 Mac、Android、Arch 和便携包均见[安装指南](/getting-started/install)。版本、升级与签名边界见[兼容说明](/updates/compatibility)。

源码固定 `b1fec6612a89024f98e651168248e5e108d8607d`，下载与完整更新说明见[正式发行](https://github.com/yuanbw2025/storyforge/releases/tag/v4.0.12)。

## 新版开发：客户端邮箱登录

首次使用通过邮箱验证码注册或登录，之后保持登录并支持离线创作；已有作品保留恢复打开入口。登录不上传手稿或模型配置，客户端活跃按账号另行统计。下载和Git克隆仍公开，旧包不回改。操作见[安装与登录](/getting-started/install)、[隐私说明](/guides/privacy)。实现提交：[e935fe0ec](https://github.com/yuanbw2025/storyforge/commit/e935fe0ec)。


## 12月1日：场景主题、长文本与正式发行

- **主题外观**：熔炉场景统一，青绿原画补全并独立保留碧水群山，补全水墨并增加雨夜/晨雾、七套水墨与暖宣文楷。首次默认熔炉；25套主题中14套支持0–100%底板调节，当前默认100%，保留旧偏好。两套暖宣字体明确分开。见[快速开始](/getting-started/quick-start)（#885/#888/#890/#891/#894/#895/#896/#898/#899/#901/#902/#907）。
- **显示边界**：透明底板保留工具条文字、浮层、首页作品图片和正式游戏高对比度表面（#900/#906）。自然资源概述、次要人物简介、作者笔记和便签补齐安全Markdown，原文/保存流程不变。见[世界设定](/features/longform/worlds-maps)、[正文](/features/longform/writing)（#904/#905）。
- **正文与桌面**：确认前取消大段粘贴不再产生未处理拒绝；临时文件锁下诊断记录有限重试，撤回/新上下文使旧重试失效。见[排查](/guides/troubleshooting)（#892/#909）。
- **模型与发行**：官方旧Sonnet提示按准确目标适用，不自动替换保存连接（#910）。正式4.0.10与4.0.11的时间、固定标签和升级范围见[兼容页](/updates/compatibility)、[安装](/getting-started/install)。

从成功基线 `335e634c` 核对至 `b074eb64` 的26次主干合并；#884/#903仅统计归档，#887/#897版本准备、#889/#893/#908工程/基线/实际阅读操作修正不另算新产品功能。只读取既有产品验证与发行状态，未重跑产品测试；[开发记录](/updates/development-status)保留未合并范围。


## 11月29日：历史创作、力量体系、导入与真实保存

- **历史创作**：总述/纪年独立或联合起草、当前模板、从零/补充/衔接事件、原事件与关键词仅完善所选字段、推荐多选→独立草稿→明确新建，支持恢复与键盘关闭。见[规划与历史](/features/longform/planning)（#803/#808/#811/#812/#817/#821/#823/#825/#830/#835/#837/#839/#842/#853）。
- **力量体系**：选择同名规则的精确记录，字段AI与整路径规划先候选后采纳，阶段稳定身份及原生命周期保留。见[力量与世界](/features/longform/worlds-maps)（#784/#792/#798）。
- **导入与参考**：TXT/MD至512 MiB有界读取和自动完整请求分块；参考浅深分析按需原块；XLSX投影、Word结构对照、PDF取消；原文新建长篇或追加新卷，保留原件并下载。见[导入](/guides/import)、[参考](/features/longform/references)（#721/#724/#737/#769/#770/#777/#800/#801/#802/#844/#846/#848/#854/#857）。
- **真实保存**：基本信息、规则、世界/神明/资源、历史、角色/关系、大纲/细纲/故事线、力量/修炼、地理、多世界、伏笔、状态卡、便签和作者笔记按实际提交回读显示状态，失败保稿重试。候选另显示“已保存·尚未采纳”，按钮点击和输入法尾字沿原屏障处理。见[备份与保存](/guides/backup-restore)、[AI候选](/guides/ai-workflow)、[人物](/features/longform/character-driven)、[伏笔](/features/longform/facts-foreshadowing)（050系列#707～#793中的相应保存切片，#730/#773/#779）。
- **阅读与正文**：历史、人物/大纲、作品规则和世界候选扩展安全Markdown；源码按钮、首击与失败恢复保持原写口，密集长文减少索引分配。见[正文](/features/longform/writing)（#698/#699/#701/#702/#703/#712/#722/#725/#755/#810）。短篇同修订回读保留作者草稿（[#759](/features/shortform)）。
- **世界独立历史与旧数据**：World专属上下文、草稿、Run、作者生成、考据/风暴及字段采纳；精确退役的旧分类树按原生命周期清理。见[世界引擎](/features/world-engine)、[备份](/guides/backup-restore)（#847/#860/#865/#866/#869/#870/#871）。
- **连接、模板与桌面**：新Kimi默认/协议和旧型号提示、火山旧型号提示、题材包部分切换失败反馈；Windows诊断有界时钟等待和一条内置3D桥口停走修复。见[模型](/getting-started/model-config)、[模板](/guides/using-prompts)、[排查](/guides/troubleshooting)（#716/#735/#813/#867/#882）。
- **正式v4.0.9**：保留#879已上线的真实发行、安装、反馈收件箱与原件说明；固定源码及发行后改进见[版本说明](/updates/compatibility)，不虚构下个版本日期。

本轮完整核对 `22764e67…2d342326` 的137个主干合并。其余容量断言、当前阅读控件/保存等待、严格类型、手册/回执、分块包体和工程检查修正不另计产品功能；#717/#828仅统计归档。未重跑这些产品测试，不把历史失败抹去或把工程结果当文学/设备验收。新增未交付开发见[开发记录](/updates/development-status)。


## 2026-11-29 · v4.0.9 正式发行

- **反馈跟进**：提交时逐条选择接收进展，在“我的反馈”查看受理、排查和已核验修复版本；支持离线补收、提示/已读去重和停止跟进。历史未订阅反馈不会自动认领。见[Bug报告](/feedback/bug)。
- **编辑与恢复**：修复输入事件捕获、源码按钮访问、候选动作保留及世界观连续保存等明确路径；AI结果仍须作者明确采纳。
- **导入与连接**：较大TXT/Markdown采用有界读取和可恢复分块处理已解码内容，实际设备资源与模型预算仍有效；识别方舟官方退役型号，不替换作者已有配置。
- **升级**：提供Windows、两种Mac、Android、Arch x86_64和便携版本。替换前保存编辑、导出备份；固定源码、数据格式及操作见[安装](/getting-started/install)、[兼容](/updates/compatibility)。未确认根因的物理崩溃/异常中断继续开放。

## 2026-11-27 追加 · AI封面、完整长内容与 Markdown 保存

- **作品封面**：长篇卡片输入提示词生成单张，预览后“用作封面”；支持已返回图片/保存原答的本地恢复，未知结果不自动重发。连接、发送范围和费用见[规划指南](/features/longform/planning)（#685）。
- **完整资料与自动输出**：撤下共享单源/角色比例、文本/数量及额外固定输出帽；未知容量不冒充4k/8k，随后#695撤下旧全局/预设/单次API输出帽和长正文要求/全章审校残余上限，内容篇幅目标及真实服务限制保持。节点自动输出、Gateway报告与聊天原答记账恢复同步修正。见[模型](/getting-started/model-config)、[节点](/features/nodes)、[聊天](/features/interactive/character-chat)、[审校](/features/longform/continuity)、[用量](/guides/token-cost)（#681/#695）。
- **阅读与保存**：世界起源、人文、世界引擎、资源/故事核心/力量说明、关系、参考要点及百科详细描述/longtext支持安全Markdown与源码编辑；首次保存保留完整空白，参考保存失败继续编辑。精确对照退出后不再让迟到旧选区覆盖新选择；故事核心/角色/大纲长候选支持Markdown，返回阅读与采纳前等待真实草稿同步。见[设定](/features/longform/worlds-maps)、[源码阅读](/guides/using-prompts)（#688/#692/#693/#694/#696）。
- **导入与反馈**：参考导入前提示当前作品的同原件/同名资料，文件或作品变化拒绝旧确认；“我的反馈”即时更新离线按钮与提示。见[导入](/guides/import)、[Bug报告](/feedback/bug)（#689/#691）。

本轮核对 `0a447f38…27d3dffc` 的13个主干合并。#684/#687是影响分析/参考基线按需加载与回执维护，#686仅平台撤销重做快捷键测试，不另列新产品功能。数据库v16/备份v20未变；[正式版本](/updates/compatibility)和[未合并开发](/updates/development-status)分别核对。


## 2026-11-27 · 灵感模板持久化与正文修复

- **灵感反推**：单/多世界分别为作品保存模板版本、参数和温度，支持跟随默认、固定版本、另存并使用、恢复默认及待处理文字草稿。见[灵感与规划](/features/longform/planning)、[模板用法](/guides/using-prompts)（#581底座、#682页面与生成接线）。
- **正文**：重复分隔回复可由作者保留后段再采纳；Markdown生成/续写候选先提交后同步；长章输入复用未变化片段。见[正文](/features/longform/writing)（#668/#671/#677）。
- **地图与审校**：允许登记证据确认的空地图来源，仍拒绝真正遗漏/截断；一致性审校保留实际服务容量快照。见[世界地图](/features/longform/worlds-maps)、[章后与一致性](/features/longform/continuity)（#670/#672）。

核对 `965a53a0…9ec67ee7` 的17个主干合并：其余 #665/#666/#667/#669/#673/#674/#676/#678/#680 调整工程类型、测试接线或生成说明书，#679归档流量，不另算新产品能力。正式版本与未合并后续见[兼容页](/updates/compatibility)、[开发记录](/updates/development-status)。

## 2026-11-25 · 正文编辑、完整材料与导入核对

- **正文编辑**：独立长篇增加 Markdown 实时预览/源码；新空章默认预览，已有章保留富文本。两种 Markdown 显示共用撤销历史，大段粘贴先确认，外部已提交正文同步，选区 AI 仍需明确采纳。见[正文](/features/longform/writing)（#591/#603/#609/#612/#620）；#594是前置原型、#616是路径验证，不重复算完整产品。
- **导出与节点**：实际 Markdown 序列化保留正文/列表与安全格式边界；正文节点可跳转到同一作品已确认章节。见[导出](/guides/export)、[节点](/features/nodes)（#593/#599）。
- **正文与章后**：篇幅意图、改善偏差的修订、最佳稿和未知请求保留；章后组织/记忆接入V2，完整状态、对账与引文不丢尾。见[正文](/features/longform/writing)、[章后](/features/longform/continuity)（#592/#595/#597/#598）。
- **跨章召回**：各命中章交错选最佳片段，同分按晚章优先，来源/世界/未来章节检查保持。见[记忆](/features/memory-workspace)（#600/#601）。
- **规划和副驾**：大纲、整卷规划/重规划、人物、故事线/核心、灵感、规则与状态演化区分会计预测和真实派发上限，显式作者/模板/技能约束保留。见[规划](/features/longform/planning)、[人物](/features/longform/character-driven)、[用量](/guides/token-cost)（#602/#604～#608/#611/#614/#632）。
- **世界与对照**：世界观候选提供精确变化导航、完整复制与输入定位；扩写/地图按实际创作连接容量装配并冻结，来源不完整先阻止派发。查询保持Provider合同边界，年表重建不再额外压小登记输出。见[世界设定](/features/longform/worlds-maps)、[事实](/features/longform/facts-foreshadowing)（#525/#610/#613/#643/#647/#649/#650）。
- **导入**：无文本层明确保留原件；CSV只读行列预览；章节、人物及同分类/同世界组词条提示同名，保留原写入规则；分块容量按真实请求安排。见[导入](/guides/import)（#617/#619/#624/#625/#628/#629/#633/#637/#644/#648）。
- **各创作产品**：短篇保留完整长字段/审校问题；剧本、漫画、漫剧前期输入随已证实容量安排。漫画、漫剧、AVG、文字冒险、开放世界使用更紧凑的工作区，后两者增加本地标题筛选。见[短篇](/features/shortform)、[剧本](/features/screenplay)、[漫画](/features/comic)、[漫剧](/features/motion-drama)、[AVG](/features/interactive/avg)、[文字冒险](/features/interactive/text-adventure)、[开放世界](/features/interactive/open-world)（#585～#588/#590/#596/#627/#630/#631）。
- **互动运行与朗读**：角色对话、小镇导演、文字游戏输入按各自容量和冻结规则安排；跑团完整语义意图/澄清不丢尾；朗读不再静默截尾，实际TTS和资源上限仍检查。见[角色聊天](/features/interactive/character-chat)、[AI小镇](/features/interactive/ai-town)、[跑团](/features/interactive/ttrpg)（#636/#638/#639/#641/#642/#645）。
- **大任务恢复**：支持新能力的原生桥内部组装一次完整POST，大修订检查点引用完整工件并验证全文；必要压缩输出随真实溢出安排。见[AI恢复](/guides/ai-workflow)、[备份](/guides/backup-restore)、[模型](/getting-started/model-config)（#615/#618/#621/#622）。

本轮从 `77d1b1c7` 核对到 `a6362b7e`。#589/#623为流量归档，#626/#640及#653～#663为测试、回执或检查口径修正，#651为发行说明，#652为旧不可达文件/独立契约入口收口，不另算新产品。#646实体补全接线的实际缺口与037剩余范围见[开发记录](/updates/development-status)；正式版本事实见[兼容页](/updates/compatibility)。

## 2026-11-23 · 完整内容、设定篇幅与短篇布局

- **长内容保留**：适用链路保留完整已返回原答、作者改稿、计划及结构化候选尾部，移除旧共享内容/数量帽；显式有限预算、身份/引用/过期检查和未知请求不重发保持。见[模型配置](/getting-started/model-config)、[规划](/features/longform/planning)（#565/#566/#569/#573）。
- **设定单字段**：完整来源、篇幅意图、实际计数、持续改善的修订与最佳稿恢复/明确采纳闭环。见[设定与地图](/features/longform/worlds-maps)（#570前置、#578产品交付）。
- **词条与跑团**：完整来源词条提取接入V2任务，按实际证据细分、刷新恢复不重发；跑团意图原稿保留完整尾部，后续语义入口仍待合并。见[导入](/guides/import)、[跑团](/features/interactive/ttrpg)（#567/#571，不将#574算作已交付）。
- **备份与世界编译**：默认长JSON/检查点包络及编译内容帽撤下，明确调用方限制、原子导入、真实资源故障与独立分享包规则仍有效，格式不变。见[备份](/guides/backup-restore)、[世界引擎](/features/world-engine)（#572/#575）。
- **界面**：短篇页眉编辑、页签/二级页与逐章下拉更紧凑；AI小镇作品库搜索、制作页与手机表单更紧凑，剧本编辑优先并可展开版本/导出；退役可靠性评分入口，原本机记录和Bug/建议入口保留。见[短篇](/features/shortform)、[排查](/guides/troubleshooting)、[AI小镇](/features/interactive/ai-town)、[剧本](/features/screenplay)（#579/#580/#582/#583）。保存验收#576/#577按当前外部失焦与源码编辑控件核对，不另算新功能。

核对 `cafb4359…e91a0955`；#564/#568仅流量归档。正式版及各未交付范围见[兼容](/updates/compatibility)与[开发记录](/updates/development-status)。

## 2026-11-21 · 保存阅读、准备与参考分析

- **保存与阅读**：五项自然字段按真实提交及回读显示本机保存，支持安全 Markdown 阅读、查看/复制源码、明确编辑；状态冲突保留作者决定。见[自然字段](/features/longform/worlds-maps)（#510/#511/#515）。
- **准备与故事核心**：整理/比较/深化/定位可独立执行，模板跟随动作；故事核心七字段按操作使用作者激活模板，方法不再隐藏追加。见[规划](/features/longform/planning)、[Prompt 使用](/guides/using-prompts)（#526/#531/#556）。
- **拆书**：保留完整来源和后段证据，按实际服务动态分层、保留检查点和各层原答；最终使用代码内置方法，撤回中间拆书模板入口。见[参考分析](/features/longform/references)（#521/#534/#536/#558）。
- **地图与小镇**：三画风均可程序绘制，可独立选择参考图连接并对照采纳增强图；已采纳图支持隔离本机缓存，迁移另存底图包；小镇来源回读不再覆盖刚载入选择。见[地图](/features/longform/worlds-maps)、[小镇](/features/interactive/ai-town)（#507/#517/#519）。
- **入口与反馈**：侧栏收窄，人文历史重复导航下线，示例入口更名，普通开发工具隐藏；反馈跟进与各草稿独立选择/未知请求恢复，熔炉余烬材质更新。见[规划](/features/longform/planning)、[排查](/guides/troubleshooting)、[Bug报告](/feedback/bug)（#527/#532/#535/#539/#540/#545/#550/#559/#560）。
- **发行与底座**：正式 v4.0.8 新增 Arch 桌面包；v4.0.9 待发行。主干封面基础为数据库v16/备份v20；导入容量预检、目标冲突、历史作者API和工作区备份审阅契约仅按底座范围交付。见[安装](/getting-started/install)、[备份](/guides/backup-restore)、[兼容](/updates/compatibility)、[开发记录](/updates/development-status)（#508/#538/#543/#561/#562）。

核对 `1040c4b6…b4f8bff0`。发行分片、严格类型、容量夹具、手册初始化及测量回执修正（#509/#512/#514/#516/#520/#522/#523/#524/#530/#533/#537/#542/#548/#552/#554/#555/#557）不另算新产品功能。

## 2026-11-20 · 反馈处理进展

- 提交反馈时可逐条选择接收进展，在“我的反馈”查看受理、排查、合并待发行和经核验的修复版本；支持提醒去重、显式已读、离线补收和停止跟进。操作与保留限制见 [Bug 报告](/feedback/bug)，依据 [#545](https://github.com/yuanbw2025/storyforge/pull/545)。

## 2026-11-19 · 世界地图可选美术增强

- 简笔、绘本、连续绘画都可直接使用程序地图，或选择支持参考图的图片连接生成增强候选。图片连接与写作连接可分别选择；仅文本、仅看图和仅文生图的连接不能用于地图重绘。
- 候选先与原版对照，由作者选择使用；文字、城镇、河流、道路和图层筛选继续由程序处理。增强按原地貌范围合成，模型细节仍需核对。
- 已采纳增强图可在本机恢复，修改地形会暂停旧图，修改地名无需重绘；备份或换设备请单独导出底图包。保存失败保留当前图，停止等待或接口失败不会自动重发。操作见[世界地图](/features/longform/worlds-maps)，依据[功能提交](https://github.com/yuanbw2025/storyforge/commit/8ef1cbe03)。

## 2026-11-19 · 地图、模型容量与长篇编辑更新

- **世界地图**：二维图集提供简笔、绘本、连续绘画，支持 18 图层、文字大小和当前画风 PNG；底图图片另存底图包。修复相邻陆块接缝，见[地图](/features/longform/worlds-maps)（#493/#495/#501）。
- **模型与检索**：自动发现所选连接容量、共享预览/发送预算；本机索引随作品维护，向量配置移入高级选项；任务路由在结构化提取前冻结。见[模型配置](/getting-started/model-config)、[工作区检索](/features/memory-workspace)、[导入](/guides/import)（#472/#478/#503/#502）。
- **长篇**：作品库卡片与已有手动封面入口整理；世界设定局部紧凑布局，输入区可调尺寸并保留原保存/候选路径；修复工作状态压缩误拒绝及物品/年表采纳挂起。见[规划](/features/longform/planning)、[连续性](/features/longform/continuity)（#480/#504/#505/#485/#498）。
- **来源与互动**：原作按真实标题分章、保留前言；漫画长来源标题不重叠；跑团库和世界编辑优先显示内容；跑团/AVG及未执行的冒险制作草稿提供受约束的删除。见[导入](/guides/import)、[漫画](/features/comic)、[跑团](/features/interactive/ttrpg)、[世界引擎](/features/world-engine)、[AVG](/features/interactive/avg)、[冒险](/features/interactive/text-adventure)（#479/#473/#475/#482/#466）。
- **设置与反馈**：主题/路由/提供商/六角色布局更紧凑，扩写等模式选中态更清楚；协议在设置底部可选查看；反馈表单支持截图草稿和明确重试，Linux 异常退出诊断补全。见[安装](/getting-started/install)、[模型配置](/getting-started/model-config)、[故障排查](/guides/troubleshooting)（#467～#471/#494/#488/#476/#487）。
- **数据与准备**：封面存储基础使主干进入数据库 v15 / 备份 v19，完整 AI 封面与 Markdown 编辑仍未交付；Arch 桌面包随 v4.0.8 准备，正式版仍 v4.0.7。见[备份](/guides/backup-restore)、[兼容](/updates/compatibility)、[开发记录](/updates/development-status)（#492/#489/#496）。

核对范围为 `6b8e1e42…a06d83ba`；发行夹具、日期化测量回执与流量归档不另算用户功能（#477/#481/#491/#497/#498/#499）。

## 2026-11-17 · 历史删除反馈与目录授权排查

- 历史事件、关键词删除等待实际存储结果；失败显示错误并保留原记录，可在同一面板重试。见[世界与历史规划](/features/longform/planning)，依据 [#463](https://github.com/yuanbw2025/storyforge/pull/463)。
- 桌面目录请求增加作者确认，受保护位置可重选或取消。排查步骤和正式客户端待交付范围见[故障排查](/guides/troubleshooting)与[版本兼容](/updates/compatibility)，依据 [#462](https://github.com/yuanbw2025/storyforge/pull/462)。
- 官网已支持搜索原工单、读取评论并明确选择后追加证据，见[反馈中心](/feedback/)。本轮复核已交付的 [#460](https://github.com/yuanbw2025/storyforge/pull/460)，保留原新建和附件入口。未合并本地开发见[开发记录](/updates/development-status)。

## 2026-11-16 · 官网反馈跟进

- 反馈入口增加已有问题搜索、正文与评论读取、明确选择原工单后追加证据和回执链接；原新建与附件流程保留。同一请求编号用于防止重复写入；结果未知时先核对工单。GitHub身份与管理权限继续由GitHub负责。操作及Agent接口见[反馈中心](/feedback/)。

## 2026-11-15 · v4.0.7 下载与源码启动检查

- 正式 v4.0.7 已于 11 月 13 日发布。安装指南更新 Windows、Mac、Android 文件名及升级步骤；数据库 v14、完整备份 v18 和固定源码见[版本兼容](/updates/compatibility)。
- Windows 源码下载使用 `git clone -c core.longpaths=true` 在检出前启用仓库长路径。若关键配置或入口缺失，`npm run dev` 会提前显示缺失项；保留原目录和本地修改，在新的短路径目录重新获取。完整源码 ZIP 无需 `.git`。操作见[安装与启动](/getting-started/install)，依据 [#448](https://github.com/yuanbw2025/storyforge/pull/448)。
- 本轮从 `ff30400a` 核对到 `7ccc1d10`；#447/#449 是发行回归检查调整，#450/#451 是流量归档，没有另计新增产品能力。本地分支保留状态见[开发记录](/updates/development-status)。

## 2026-11-13 · 创作采纳、备份与互动恢复集中修复

- 本地文件同步会核对实际内容，保留外部稿再写回；内置作品补齐低帧率移动与资源核验说明。见[工作区](/features/memory-workspace)、[内置作品](/guides/examples)和[导入](/guides/import)。
- 长篇与节点：细纲和角色候选保存后采纳，章节对账不重复追加，切章立即隔离旧修订入口，emoji 零宽查找可继续前进。见[正文](/features/longform/writing)、[连续性](/features/longform/continuity)、[节点](/features/nodes)。
- 数据与世界来源：补齐严格备份导入、前向父引用恢复、同名工作区快照隔离、自动备份失败提示；参考解析保留原尝试并由作者确认，世界来源与关闭资料按实际用途读取。见[备份](/guides/backup-restore)、[参考分析](/features/longform/references)、[世界引擎](/features/world-engine)。
- 漫画与漫剧：损坏图片解码阻断、视觉设定变化后重新审图、逐镜提示词完整覆盖、并发切集保护和冻结素材包核验。见[漫画](/features/comic)、[漫剧](/features/motion-drama)。
- 互动制作与运行：保存过的聊天图片可补齐确认，长角色回复与迟到记忆保留原存档；制作主角/NPC目标/结局数量检查、续团归属、暂停恢复及实际用量保留。见[开放世界](/features/interactive/open-world)、[角色聊天](/features/interactive/character-chat)、[跑团](/features/interactive/ttrpg)、[文字冒险](/features/interactive/text-adventure)。
- Fountain 对白导出、AVG 检查点保存、世界草稿切换、模型目录迟到响应及实测/估算用量也已补齐操作说明。数据库与备份版本见[兼容说明](/updates/compatibility)，本地未提交整合残留见[开发记录](/updates/development-status)。

本轮按主干 `66dc20d7…c101170c` 的实际产品改动核对；各指南列出对应合并 PR，历史正文保留。





## 2026-11-11 · 章纲审校、批量细纲与可选诊断

[PR #303](https://github.com/yuanbw2025/storyforge/pull/303) 已合入 `5420f854`。章纲诊断显示空回答、非法报告与调用错误并保留原始响应，选择性改写核对真实原文、预览和最终补丁，未选内容逐字保留。操作见[章纲与正文](/features/longform/writing)。

[PR #301](https://github.com/yuanbw2025/storyforge/pull/301) 已合入 `bc18dc84`，整合历史引用删除保护、批量细纲明确采纳、桌面模型连接、豆包新建默认/退役提示及跑团空存档选择循环修复。通用设置新增默认关闭的最近操作轨迹选项，预览、开关与基础摘要回退见[故障排查](/guides/troubleshooting)。正式安装包和后续分支状态见[版本兼容](/updates/compatibility)与[开发记录](/updates/development-status)。

## 2026-11-10 · 社区投稿与质量修复使用说明

社区作品分享 [#234](https://github.com/yuanbw2025/storyforge/pull/234) 已合入 `b1a4bf65`。从小说或已有作品分析中选择内容、逐字预览、确认权利并投稿，审核状态、撤回和申诉见[分享步骤](/features/longform/references#公开分享小说与作品分析)。

[#255](https://github.com/yuanbw2025/storyforge/pull/255) 与 [#256](https://github.com/yuanbw2025/storyforge/pull/256) 已合入 `924d3f37`、`79e30c69`。补齐保存与采纳中断恢复、节点字段版本、漫画/漫剧失败任务、根级章节导出和取消备份后的删除保护。文字开放世界从小说开始时先派生世界草稿并封存。跑团房间取消/超时、嵌入结果校验、历史生成防重复、地图缩放精度及反馈提交期间的新编辑保护也已更新。对应操作见各产品指南，待合并后续见[开发记录](/updates/development-status)。

## 2026-11-03 · 正式版本与连续性证据核对

- 正式 v4.0.5 已于 10 月 30 日发布，包含编辑恢复、逐章要求、模型配置及已合并产品增量。下载、固定源码与数据格式见[版本兼容](/updates/compatibility)。升级先导出完整备份，再在原数据环境覆盖安装。
- [PR #246](https://github.com/yuanbw2025/storyforge/pull/246) 已于 11 月 2 日合入 `501e8548`：来源读取绑定冻结身份，连续性报告拒绝把重叠重复引文当作唯一证据，并加强两类回归检查。核对方式见[连续性指南](/features/longform/continuity)。
- 质量整改、社区分享、跑团空团局和模型默认值等后续分支仍未合入，详见[开发记录](/updates/development-status)。按依赖和补丁去重，不把多个验证分支计作多套功能。

## 2026-10-30 · 长篇保存确认与异常恢复

- [PR #215](https://github.com/yuanbw2025/storyforge/pull/215) 已合入 `f73623b1`。编辑作品资料、人物、设定和大纲时核对保存提示，失败保留输入并明确重试；正文候选先保存再刷新，正式正文仍需采纳。操作见[规划](/features/longform/planning)与[连续性](/features/longform/continuity)。
- 章后整理保留原始回复与已保存勾选；勾选保存失败暂停写入，未选行不写回。启动资源中断提供一次有界恢复，持续失败由作者明确重载，见[故障排查](/guides/troubleshooting)。
- [PR #231](https://github.com/yuanbw2025/storyforge/pull/231) 已合入 `33789191`，异常百科名称/预览不再阻断正文入口，原百科记录不改写。见[正文指南](/features/longform/writing)。
- v4.0.5 准备 #228 已合入，当前公开稳定版仍为 v4.0.4，见[版本兼容](/updates/compatibility)。社区作品分享、历史运行引用删除保护及首轮质量修复的未合并状态见[开发记录](/updates/development-status)。


本页按用户可感知的变化整理功能更新、修复和操作改进。版本信息见[版本与兼容说明](/updates/compatibility)。



## 2026-10-28 · 长篇恢复与互动制作操作更新

- 正文生成与续写前可填写本章要求，取消保留输入且不发请求；故事线阶段格式异常会保留原文，提供备份、检查和明确保存修复的路径。见[正文与故事线恢复](/features/longform/writing)，依据 [#209](https://github.com/yuanbw2025/storyforge/pull/209)、[#226](https://github.com/yuanbw2025/storyforge/pull/226)。
- 文字冒险往返制作台、作品库与存档保留工作区并隔离过期读取；手填型号保存后保留，官方服务的输出上限与流式用量按实际支持传递。见[文字冒险](/features/interactive/text-adventure)和[模型配置](/getting-started/model-config)，依据 [#208](https://github.com/yuanbw2025/storyforge/pull/208)、[#217](https://github.com/yuanbw2025/storyforge/pull/217)。
- 开放跑团补齐试用、团局恢复与旁白试听步骤；角色聊天补齐三线制作、原图确认与存档配图恢复；AVG 补齐图片、逐句配音、本地处理与原型验收。三者仍为预览，见[跑团](/features/interactive/ttrpg)、[角色聊天](/features/interactive/character-chat)、[AVG](/features/interactive/avg)，依据 [#196](https://github.com/yuanbw2025/storyforge/pull/196)、[#172](https://github.com/yuanbw2025/storyforge/pull/172)、[#219](https://github.com/yuanbw2025/storyforge/pull/219)。
- [备份指南](/guides/backup-restore)按主干数据库 v13、备份 v17 修正，保留严格旧格式校验；当前正式版本与发行准备见[兼容说明](/updates/compatibility)。[开发记录](/updates/development-status)重新枚举全部现存分支与工作区，区分已合并链、候选发行和长篇待修复项。

## 2026-10-27 · 分步骤稳定性修复开发版

损坏状态字段可定位并逐项修复，原记录保留；正文候选增加独立保存与切页保存屏障，保存后可刷新再采纳。操作见[连续性与修复](/features/longform/continuity#状态字段异常时如何恢复)。本批仍在未合并的[PR #215](https://github.com/yuanbw2025/storyforge/pull/215)，验证与发行状态见[开发记录](/updates/development-status)。

另修复窄屏固定工具栏遮挡候选保存，拒绝会序列化成坏字段的稀疏数组。

## 2026-10-26 · 开放世界制作与返修整合

制作工作台按游戏内容、产品系统配置、媒资生产检查进度与阻塞；逐张查看并确认图片后再过发布质量门。局部返修生成子 Build，保留旧发布版和存档；玩家可从“更多 → 读取本地体验记录”查看并主动导出本地反馈。操作见[开放世界指南](/features/interactive/open-world#三线制作、图片确认与局部返修)。依据：[PR #134](https://github.com/yuanbw2025/storyforge/pull/134)。通用生产的独立模型校准与真人双结局验收仍待完成。

## 2026-10-26 · 角色候选编辑与知识库核对

角色补全或状态候选的修改无效、未保存时显示原因并禁用采纳；修正后可继续原候选。原生故障上报避免把同一次历史故障反复排队，新发生的故障仍独立保留。见[角色候选编辑](/features/longform/character-driven#角色候选修改后不能采纳)与[故障排查](/guides/troubleshooting)。依据：[PR #201](https://github.com/yuanbw2025/storyforge/pull/201)。[开发记录](/updates/development-status)同步全部本地分支与工作区的状态和去重结论。

## 2026-10-25 · 叙事世界工程预览

本地实验预览增加叙事注释、可恢复的编译封存、按时间与角色视角查询原文，以及修改影响检查清单。增强入口默认隐藏，查询缺口与待复核项明确保留；修改影响语义质量、规模性能和真人改稿收益仍待验收。入口与操作见[世界引擎](/features/world-engine#叙事世界的本地实验预览)。依据：[PR #197](https://github.com/yuanbw2025/storyforge/pull/197)。

## 2026-10-24 · 模块加载失败后的重试

模块或 CSS 资源加载失败时，错误页“重试”先保存编辑再重新加载；保存失败会保留当前页面并提示处理，不直接刷新。见[恢复步骤](/guides/troubleshooting#模块加载失败时怎样重试)。依据：[PR #195](https://github.com/yuanbw2025/storyforge/pull/195)。

## 2026-10-23 · 大型运行合同的保存与恢复

运行资料较多时，合法的运行合同可完整保存、修订，并在刷新或完整备份恢复后继续读取，不再被较小的事件记录限制误拒绝。超出记录容量仍会明确拒绝；不会截断上下文快照，也不改变模型调用预算、候选采纳、权限或过期检查。遇到容量错误时保留原作品与备份，不手工删除合同字段。依据：[PR #185](https://github.com/yuanbw2025/storyforge/pull/185)；操作见[备份与恢复](/guides/backup-restore)。

## 2026-10-22 · 章纲恢复与文风统计操作指引

补齐[精细章纲中断后的检查和重试步骤](/features/longform/writing#精细章纲中断后怎样继续)，以及文风画像[样本统计“未记录”的含义与保存方式](/features/longform/style-learning#sample-statistics-not-recorded)。[开发记录](/updates/development-status)同步本轮全部分支和工作区的核对结果，列出已合并、草稿 PR、本地未推送及未提交开发。

## 2026-10-21 · 精细章纲、文风画像与细纲编辑

- 精细章纲分块生成保留前序候选的完整原文快照，修复候选截断后缺少 exact snapshot 导致中断的问题。处理错误后，可从原入口明确重试。
- 文风画像缺少样本字数时显示“未记录”，页面继续支持阅读和手工修改；已有零值与正常统计保持真实显示。
- 场景细纲即时保留手工输入，改善中文组合输入中断、中途删字后光标跳到末尾及保存回读问题。
- 官网与应用内反馈统一关联仓库 Issue，公开排查、修复与发行进展；私人反馈只提炼必要的脱敏技术摘要。

操作见[大纲、细纲与正文](/features/longform/writing)。依据：[PR #141](https://github.com/yuanbw2025/storyforge/pull/141)、[PR #171](https://github.com/yuanbw2025/storyforge/pull/171)；问题跟进见 [Issue #183](https://github.com/yuanbw2025/storyforge/issues/183)。

## 开发中：角色聊天候选流程（未发布）

角色聊天开发分支正在整合角色卡转换、体验包安装/导出、兼容存档升级副本及三类原创起稿。已提交基线为 `a4f16fd9`，本次观察的后续内容尚未提交，不计为已发布功能。操作与限制见[角色聊天](/features/interactive/character-chat#开发分支中的新流程-尚未发布)，具体交付状态见[待合并开发记录](/updates/development-status#character-chat-candidate)。

候选增量现还包括随发行冻结的作品署名与使用说明，并修正了先装新版导致完整备份失败的安装编号问题；完整验证仍在进行。

## 2026-10-20 · 系统文规划、全章评审与范围修订

[PR #141](https://github.com/yuanbw2025/storyforge/pull/141) 已合入主干 `1b96e80a`。

- 在原作品资料中填写可选系统文元素；独立“场景细纲”记录目标、选择、后果与承接，可在本章章纲、细纲和正文间跳转。见[规划指南](/features/longform/planning)。
- 全章评审支持本轮补充要求和原文定位。作者选择问题、可改段落与保护原句后，运行一次修订及一次复核，再确认采纳；未通过复核保留预演和原稿。分步骤与节点读取同一作品，见[正文与审修](/features/longform/writing)。
- 修复快速切章草稿保存、章后授权准备中断恢复、结构化章节记忆请求和同名物品多次流水的资料读取。来源过期或模型结果未知时不隐藏重发。
- 工程版本 `fb682a28` 的完整 CLI 为 4594 项通过，完整浏览器为 309 通过 / 4 项按环境跳过；最新主干合并树的常规 CI 也通过。两组十章流程、双模型新设定抽测与生命周期证据均保留失败，不能据此认定文学优势。

独立读者盲评与独立作者修稿计时已移为后续自愿研究，本轮发布无需招募或填写问卷。已有内部反馈继续保留；故事吸引力、独立修稿省时和平台签约质量仍未验证。

## 2026-10-19 · 续写准备报错与细纲拒绝恢复

- 正文续写在保存当前编辑、准备资料或生成依据时出错，会在正文区域显示原因，便于处理后明确重试。
- 拒绝场景细纲或批量细纲候选失败时，保留候选并提示错误，不再把拒绝失败当作成功清空。

操作见[正文与审修](/features/longform/writing)。依据：[PR #166](https://github.com/yuanbw2025/storyforge/pull/166) · [主干提交 b344cc0b](https://github.com/yuanbw2025/storyforge/commit/b344cc0b)。

## 2026-10-19 · 长篇入口整合与保存保护

实现见[提交 d32b2471](https://github.com/yuanbw2025/storyforge/commit/d32b2471d0d89e9ef09057e89e8f6fd15b27db91)和 [PR #165](https://github.com/yuanbw2025/storyforge/pull/165)。

- 查找与替换复用同一实现，跨设定替换先预览、保存快照，再整批提交；修复同一词条多字段互相覆盖、正文标签被误替换的问题。过期预览和撤销不会覆盖后续手稿。
- 细纲与情绪节拍协调等待真实保存，不再用计时器报告成功；失败保留原内容并可重试。
- 炉娘增加明确的自由讨论与试写方式，可留白构思，有用回复通过现有设定候选链确认写入。旧设定查询保留检索，未标记归属的旧问答由作者查看、导出和明确认领。
- 正式节点统一在长篇工作台。旧提示词工作流保留为实验资产，运行默认关闭，兼容图可预览后复制；不删除原流程，也不静默忽略不兼容配置。
- 地点、地理、地图和城池词条进入同一工作区，旧链接保持可达，原始资料与身份保留。生成预览及运行详情补充实际提示词、文风来源与覆盖关系。

操作见[长篇与炉娘](/features/longform/)、[替换与保存](/features/longform/writing)、[节点创作](/features/nodes)和[地点与地图](/features/longform/worlds-maps)。本次不自动合并同名地点，不迁移作者浏览器中的真实作品；工程回归不等价于模型文学质量验收。

## 2026-10-16 · v4.0.2 桌面与 Android 客户端

本次发行提供 Windows、Mac Apple Silicon/Intel 安装包与 Android APK，加入统一的首次启动用户协议，以及私有的应用内问题与建议。iOS 暂缓。通用设置中的“问题与建议”提供应用内私有反馈，操作见[故障排查](/guides/troubleshooting#下载版的问题与故障反馈)。可下载状态以[发行页](https://github.com/yuanbw2025/storyforge/releases/tag/v4.0.2)公开附件为准。见[安装说明](/getting-started/install)与[隐私说明](/guides/privacy)。实现依据：[PR #153](https://github.com/yuanbw2025/storyforge/pull/153)。

## 2026-10-16 · 大纲 Agent 候选采纳修复

修复自动编排卷章大纲时，有效候选因生成与采纳的策略身份不一致而被误判为过期、无法采纳的问题。保留来源、权限与内容变化的真实过期检查，不自动采纳。操作见[大纲、细纲与正文](/features/longform/writing)。

依据：[修复 5f59e4a4](https://github.com/yuanbw2025/storyforge/commit/5f59e4a4) · [PR #158](https://github.com/yuanbw2025/storyforge/pull/158)，已合入 main `ce49309b`（北京时间 10 月 16 日）。

## 2026-10-15 · v4.0.1 故障反馈构建

通用设置、渲染报错页和启动失败页增加摘要预览与官方反馈入口。浏览器错误刷新后保留，便携启动器记录有限启动故障与待核对中断。用户检查后才带入官网表单，表单不自动提交；作品、提示词和密钥不自动上传。操作与限制见[故障排查](/guides/troubleshooting#下载版的问题与故障反馈)。适用于 v4.0.1 及之后的便携构建；正式附件以[最新发行页](https://github.com/yuanbw2025/storyforge/releases/latest)为准；固定 v4.0.0 下载保持原样。

依据：[故障反馈实现 80e48bc9](https://github.com/yuanbw2025/storyforge/commit/80e48bc9) · [PR #144](https://github.com/yuanbw2025/storyforge/pull/144)。

## 2026-10-15 · 客户端候选实现（未发布）

新增 Windows 独立窗口和 Android APK 的开发构建，以及应用内检查、下载和确认安装更新的链路。Android 完整 JSON 备份接系统保存窗口，取消或保存失败时不继续依赖该备份的操作。该增量仍在开发分支，尚未正式发行或完成两平台真机覆盖升级验收；现有 v4.0.0 下载包不含这些能力。见[安装与启动](/getting-started/install#开发中的-windows-android-客户端)。

## 2026-10-15 · 长篇质量开发分支使用说明（未发布）

[草稿 PR #141](https://github.com/yuanbw2025/storyforge/pull/141) 的系统文元素、可选场景任务、全章评审与范围修订已有[试用操作说明](/updates/development-status)，并说明返回含答案 HTML 的方式。产品源码 `c2836ba8` 尚未合并或部署，完整工程与独立真人验收仍待完成；本条是开发文档更新，不改变 v4.0.0 下载包或官网体验。

## 2026-10-14 · 知识库滚动阅读

顶部标题栏与导航统一采用随浅色、深色主题切换的不透明背景，滚动正文时不再与导航文字叠在一起；桌面和窄屏继续保留常驻页签。

## 2026-10-14 · 文字冒险保图修订、恢复与网页导出

本轮核对确认 [PR #119](https://github.com/yuanbw2025/storyforge/pull/119) 已合入 main（`e40fadce`）。这是 **v4.0.0 固定发布包之后的主干更新**，不会自动出现在现有下载包或官网体验包中；产品仍标为预览。

- “修订定稿并保留插图（高级）”允许下载当前定稿 JSON、导入文字修改并显式确认保图，创建新版本重新审校、检查连贯性和视觉依据；旧 Build、图片与存档保留，未通过审查仍不能发布。
- 完整备份导入后重新绑定生产证据，恢复受授权图片；优化大备份中的运行账本导出。缺失、损坏或不能复核的素材继续明确阻断，不以空白图片代替成功恢复。
- 任务完成与奖励按冻结规则显式结算；行动反馈和生成正文绑定当前场景、已提交行动及分支，避免把另一条路线的内容混入当前存档。存档界面显示经核验的作品版本。
- 已签发且满足既有真人验收与候选资格的作品可“导出独立网页游戏”，生成静态 ZIP；玩家无需安装 StoryForge 或配置 AI。导出不会自动上传公开，未发布试玩不能绕过资格门。

操作见[文字冒险](/features/interactive/text-adventure)、[备份与恢复](/guides/backup-restore)和[版本与兼容](/updates/compatibility)。技术用例与代码交付不代表《潮钟群岛》等具体作品已完成真人验收或公开发布。

## 2026-10-13 · 文字开放世界产品化分支预览

开发分支增加三线制作总览、缺件与费用定位、新版组装来源快照、逐图人工确认，以及玩家本地体验记录和分类反馈导出。详情见[功能说明](/features/interactive/open-world)和[待合并记录](/updates/development-status)。

施工基线 `45c541e9`，W0 审计提交 `351bb52f`；实现提交 [614fe1ca](https://github.com/yuanbw2025/storyforge/commit/614fe1ca)、[3216158f](https://github.com/yuanbw2025/storyforge/commit/3216158f)、[ae1b3f3a](https://github.com/yuanbw2025/storyforge/commit/ae1b3f3a)、[2505ef9d](https://github.com/yuanbw2025/storyforge/commit/2505ef9d)、[404f5cf0](https://github.com/yuanbw2025/storyforge/commit/404f5cf0)。本条是分支开发记录，不代表已合并、上线或完成真实模型/真人验收。

## 2026-10-13 · v4.0.0 本地便携版

[最新发行页](https://github.com/yuanbw2025/storyforge/releases/latest)提供 Windows x64、Mac Apple Silicon/Intel 和 Linux x64 便携包，包含发布时冻结的界面、内置媒资与 Node.js。解压后启动，不需要安装 npm 依赖；固定地址为 `http://localhost:1111/storyforge/`。官网和 README 下载入口同步指向最新发行，旧版继续作为历史记录。

[安装指南](/getting-started/install)说明平台选择、启动、模型配置和升级备份。内置作品可先体验；AI 创作需自行配置服务，Codex CLI 需另外安装登录，预览功能保持原成熟度标记。

## 2026-10-12 · 官网外观与知识库导航

官网首屏沿用项目默认的青绿山水背景和配色；点击“进入项目体验”按钮，前往独立的[项目体验页](https://storyforge-lab.com/storyforge/)，浏览真实界面、阅读示例和尝试编辑。体验页不开放 API 配置或 AI 生成，正式创作请下载项目。

知识库的回到官网、首页、创作方法、更新日志、反馈与 GitHub 页签直接显示在页面上方，窄屏分行排列，不再藏进右上角菜单。搜索、语言切换和明暗主题保持可用。

本次只调整公开网站与知识库展示，不改变作品数据或发布新的项目版本。源码审查：[项目 PR #122](https://github.com/yuanbw2025/storyforge/pull/122)、[官网 PR #2](https://github.com/yuanbw2025/storyforge-platform/pull/2)；官网部署与主干合并独立核对。

导航修复单独纳入正式部署分支，后续知识库更新继续保留顶部页签。

## 2026-10-12 · QQ 群机器人使用说明

新增[故事熔炉 bot 使用说明](/guides/qqbot)，整理项目答疑、公开指令、文字生图、自动细化、同人连续排队、图文结果归属、上传补传、更新通知和隐私边界。当前结果用昵称、任务编号和描述摘要标注，不承诺原生 @ 提醒或原消息引用。

这是已配置群助手的公开文档，不是 StoryForge 网页应用新增生图服务，也不代表发布了新版本。依据：[文档提交 0a2d7fc1](https://github.com/yuanbw2025/storyforge/commit/0a2d7fc1c2964bf4d5c0d37cf153ffbe2770308d)；群助手与应用独立运行。

## 2026-10-10 · 未命名设定记录读取修复

修复故事进程、穿越等多条未命名记录被同一类别标题误判为冲突的问题。AI 读取时按记录身份区分；作者命名记录的冲突检查和世界观标题保持原有规则，不需要迁移数据。操作见[长篇设定](/features/longform/planning)。

依据：[修复提交 8ace5e6c](https://github.com/yuanbw2025/storyforge/commit/8ace5e6c)、[PR #118](https://github.com/yuanbw2025/storyforge/pull/118)，已进入 main；在线应用以部署为准。

## 2026-10-10 · Codex 本机订阅提供商

依据：[实现提交 d492fe3e](https://github.com/yuanbw2025/storyforge/commit/d492fe3e)、[PR #120](https://github.com/yuanbw2025/storyforge/pull/120)。

新增本机登录复用、模型选择、免 Key 任务预设、取消、断线记录和订阅用量区分。操作见[模型配置](/getting-started/model-config)，交付状态见[开发记录](/updates/development-status)。本条不代表新正式版本，也不表示线上静态站点可调用本机订阅。

## 2026-10-10 · 节点自由编排预览

[PR #115](https://github.com/yuanbw2025/storyforge/pull/115) 在原节点维护基础上补双向拖线、搜索兼容节点、画布新建、断线重连和提示词选择。节点维护与自由编排通过本 PR 交付；请按 PR 的最新完整检查和合并状态判断交付，在线部署需单独核对。操作与限制见[节点创作](/features/nodes)。

## 开发预览 插件与创意工坊

[PR #113](https://github.com/yuanbw2025/storyforge/pull/113) 提供插件体验版、安装与开发教程、AI 开发资料包和发布流程。先看[工坊指南](/workshop/)与[开发状态](/updates/development-status)；是否合并及部署以 [PR #113](https://github.com/yuanbw2025/storyforge/pull/113) 为准，入口仍需显式开启开发预览，不代表发布新的正式版本。

## 2026-10-08 · 知识库新增开发简报

新增[插件与创意工坊 1.0 体验版简报](/updates/plugin-workshop-v1)，整理试用方法、项目改动、数据保护、验收结果和限制。在 2026-10-08 核对时 PR #113 尚未合并，本条保留当时的知识库更新记录；当前状态见上方工坊指南与 PR。

## Unreleased / 当前主干

### 2026-10-06 · Word 导入依赖安全维护

- 移除 Word 导入依赖链中的已知漏洞组件，保留现有 `.docx` 文本提取能力。
- 中文、段落、表格文本提取，以及损坏文件明确报错的浏览器回归已通过。

依据：[依赖修复](https://github.com/yuanbw2025/storyforge/commit/f06caf0f)，随 [PR #111](https://github.com/yuanbw2025/storyforge/pull/111) 合入主干。操作说明见[导入与参考资料](/guides/import)。

### 2026-10-06 · 三款可直接游玩的 3D 叙事游戏

- 在“文字开放世界 → 内置叙事游戏”提供《潮痕：最后一盏灯》《远日点：第七码头》和《潮痕：两声之间》，无需 API 配置或额外下载模型。
- 两部长篇保留十章剧情、三万汉字以上主线、五百句以上独立对白和四结局；《两声之间》是约四至五分钟的调查与救援短篇。
- 支持 3D/文字探索、交互与分支、手机操作、刷新恢复和检查点分支；修复低帧率下连续寻路的停顿。
- 内容和程序化场景随源码提供，明确开始后准备独立版本与存档；仅浏览介绍不会安装内容。存档保存在当前浏览器，完整项目备份可恢复。
- 使用冻结脚本，无自由输入 AI 对话或角色配音；不提升通用游戏生产能力的成熟度。旧 Release 压缩包保持原有内容。

入口：[文字开放世界](/features/interactive/open-world) · [内置作品](/guides/examples)。
依据：[游戏本体与入口适配](https://github.com/yuanbw2025/storyforge/commit/41f32066)。

### 2026-10-06 · 首页布局与力量体系统一入口

- 修复首页布局与侧栏文字的显示。
- 长篇和世界引擎的力量体系统一到“世界起源 → 力量体系”，在同一页编辑概述、规则明细与等级词条；旧链接继续定位到新入口。
- 保留已有数据身份与引用，概述与规则明细不自动互相覆盖；多世界编辑按当前世界隔离。

入口：[长篇设定](/features/longform/planning) · [世界引擎](/features/world-engine)。
依据：[PR #109](https://github.com/yuanbw2025/storyforge/pull/109)，主干合并提交 `7b0ac619`。日期为合入主干日期，线上以应用部署为准。

### 2026-10-06 · 漫画动态样片《末班来信》

- “漫画 → 作品库”和“首页 → 示例作品 → 漫画”新增 50 秒有声动态样片，在独立标签页播放；原有四套完整页漫继续提供阅读与下载。
- 支持全屏、暂停、进度拖动、重播、音量及静帧对照，无需模型 API，不创建或修改作者作品。
- 这是独立制作的预制样片，展示有限动作、镜头与声画效果，不代表当前漫画生产流程可以自动生成同等动画。影片按需加载，不进入应用预缓存。

入口：[小说转漫画](/features/comic) · [内置作品与示例](/guides/examples)。
依据：[动态漫画展示接入](https://github.com/yuanbw2025/storyforge/commit/f18c2922)。在线展示以部署完成为准。

### 2026-10-05 · 候选保存与制作恢复输入保护

- 长篇“一键拆场景”和“完善细纲”在输出结束后明确等待候选校验、保存；可恢复候选就绪前，不提前开放编辑、采纳、忽略或重试。
- 互动产品制作首次加载进度时，保留作者已经输入的任务修订稿；切换制作或运行控制版本变化时仍重置相关输入，不承诺未提交草稿刷新后保留。
- 游戏生命周期与生产分工的总纲更新属于开发边界规定，不代表各游戏产品新增了已完成的功能。

入口：[长篇场景细纲](/features/longform/writing) · [AI 候选与失败恢复](/guides/ai-workflow)。
依据：[候选保存保护](https://github.com/yuanbw2025/storyforge/commit/37451b15) · [恢复输入保护](https://github.com/yuanbw2025/storyforge/commit/36b74105)；分别随 [PR #107](https://github.com/yuanbw2025/storyforge/pull/107) 与 [PR #108](https://github.com/yuanbw2025/storyforge/pull/108) 进入主干。

### 2026-10-04 · 文字冒险作品展示、局部修订与大备份

- 作品库贯通封面、详情、开始/继续与存档；未发布试玩有明确标记，同名历史版本归入详情，过期 Build 启动会被阻止。
- 阅读界面提供沉浸与可访问性设置，窄屏工具栏保持可用；选择展示真实缺失条件，人物按冻结出场表出现。
- 支持故事、人物、场景、对白和路线的局部修订，并改善暂停恢复、图片替换、权利声明和视觉审查依赖处理；旧 Build 与存档保留。
- 改进大型项目 JSON 读写及开放世界旅行效果校验性能。
- 《潮钟群岛》的代码交付与具体作品发布分开：本地未发布试玩及其图片、存档不会随 Git 或新安装自动获得。

入口：[文字冒险](/features/interactive/text-adventure) · [大型备份](/guides/backup-restore)。
依据：[PR #100 主干整合](https://github.com/yuanbw2025/storyforge/commit/dd253f85)。

### 2026-10-04 · 长篇上下文修复与炉娘命名

- 修复资料已存在却被误判为缺少必读资源而阻断大纲、细纲或正文生成的问题。
- 事实检查区分可并存事件与单一状态冲突，保留真实冲突的阻断。
- 创作助手统一更名为“炉娘”，包含面板、设置和形象说明；不改变原有作品与语音配置。

入口：[长篇创作](/features/longform/) · [大纲与正文](/features/longform/writing)。
依据：[上下文修复](https://github.com/yuanbw2025/storyforge/commit/0c602f2d) · [助手命名](https://github.com/yuanbw2025/storyforge/commit/db86b01a)。

### 2026-10-03 · 线上模型代理设置

- 线上版不再提供仅适用于开发服务器的“切换到本地代理”按钮，避免保存线上不存在的代理地址。
- 语义检索预设在本地开发时使用本地代理，线上使用服务商直连地址；直连仍受服务商跨域规则约束。
- 已保存的代理地址保持不变，自建代理仍可手动配置，也可显式恢复直连。

入口：[模型与 API 配置](/getting-started/model-config)。
依据：[代理设置修复](https://github.com/yuanbw2025/storyforge/commit/98f7e8a6)。

### 2026-09-29 · 熔炉写作工坊与节点模板

- 新增 28 条原创可选模板，涵盖起步、场景、正文、局部修改、风格诊断、章后交接和发布文案。
- 提示词库支持按工坊作用域和关键词查找；默认不激活，保留作者原有选择。
- 工作流可指定本节点模板、绑定材料并保留作者提示；交接模板用短原文证据区分已发生事实与推测。

入口：[Prompt 用法](/guides/using-prompts) · [工坊目录](/prompts/a/a-index) · [节点创作](/features/nodes)。
依据：[工坊模板](https://github.com/yuanbw2025/storyforge/commit/8d3c1985) · [交接证据](https://github.com/yuanbw2025/storyforge/commit/ac8c0be9)。日期为进入主干日期。

### 2026-09-25～27 · 长篇选写、保存与导入恢复

- 可从最小确认想法或指定卷章、片段、人物字段开始，执行计划保留作者明确的范围与否定要求。
- 候选可编辑、讨论或拒绝；已采纳正文后的可选整理可单独恢复，作品库字数读取已保存手稿。
- 增加可取消的语音输入和朗读；识别文本先供作者编辑，不自动发送或采纳，默认不自动朗读。
- 修复作品资料保存、流式显示、切章状态和候选修订；大纲拖动到边缘时可滚动列表。
- 修复把世界背景误当作世界写入请求的问题，以及含糊章节序号的处理。
- 文档导入可重试失败块并继续未处理部分；不完整 JSON、授权或结果未知时停止，明确可重试的 503 才有限自动重试。

入口：[长篇](/features/longform/) · [正文保存](/features/longform/writing) · [文档导入](/guides/import)。
依据：[选写与候选](https://github.com/yuanbw2025/storyforge/commit/e082dcb0) · [语音](https://github.com/yuanbw2025/storyforge/commit/eeda8bd7) · [保存与切章](https://github.com/yuanbw2025/storyforge/commit/2b6c8499) · [采纳后恢复](https://github.com/yuanbw2025/storyforge/commit/92a6f80b) · [反馈修复](https://github.com/yuanbw2025/storyforge/commit/3ea1c8e3) · [显式恢复](https://github.com/yuanbw2025/storyforge/commit/ab07dee3) · [字数](https://github.com/yuanbw2025/storyforge/commit/ba275db2)。

### 2026-09-22～26 · 文字开放世界制作与盐脊展示作品

- 专属制作流程贯通冻结世界或小说来源、目标确认、授权生产、产物编辑、局部修复、素材、质量与版本发布。
- 玩家界面提供地图、任务、角色、背包、战斗、制作交易、世界记录、教程和存档；运行时 AI 受正式玩法与状态约束。
- 旧存档继续绑定原发布，升级需要兼容检查；制作预览与正式游戏库分开。
- 加入免模型配置的《盐脊：断流之夜》展示作品，可直接开始独立游玩与存档。
- 产品仍为预览；工程检查和展示作品不替代通用生产的真实模型校准与真人验收。

入口：[文字开放世界](/features/interactive/open-world) · [内置作品](/guides/examples)。
依据：[主干整合](https://github.com/yuanbw2025/storyforge/commit/8402d50b) · [专属入口](https://github.com/yuanbw2025/storyforge/commit/541c9d04) · [盐脊展示作品](https://github.com/yuanbw2025/storyforge/commit/a4bc3f62)。

### 2026-09-22 · 文字冒险专业生产、素材与产品包

- 主干接入产品定向、自动制作、质量与素材、发布导出及冒险运行入口。
- 专业生产覆盖故事、人物、任务、场景和对白，并检查决策后果与结局闭环。
- 图片具有版本和绑定依据，视觉要求及图片需要作者确认，并支持独立视觉审查和定向修复。
- 产品包支持校验、导入和独立运行；预算恢复、任务回退及检查点恢复保留已有有效产物。
- 仍为预览，不能把自动检查通过视为真人验收或具体旗舰作品已经发布。

入口：[文字冒险](/features/interactive/text-adventure)。
依据：[主干整合](https://github.com/yuanbw2025/storyforge/commit/58c5723c) · [专业生产](https://github.com/yuanbw2025/storyforge/commit/237f1912) · [产品包](https://github.com/yuanbw2025/storyforge/commit/ecc178b8) · [主干路径](https://github.com/yuanbw2025/storyforge/commit/fdc5b87c)。

### 2026-09-21 · 英文知识库与返回官网入口

- 补齐英文知识库、语言内链接与数据恢复说明；中文继续作为权威源。
- 导航增加“回到官网”，知识库与产品官网保持明确入口。

依据：[双语知识库](https://github.com/yuanbw2025/storyforge/commit/6262e6ed) · [返回官网](https://github.com/yuanbw2025/storyforge/commit/0fcff237)。

### 2026-09-18～19 · 官方知识库与反馈入口

- 建立独立 VitePress 文档站，提供中文目录、本地搜索、Prompt 资料与历史归档。
- 首页改为直接显示侧栏的知识库页面。
- 增加 Bug、功能建议、文档纠错表单，支持附件并显示提交编号。
- 反馈入口保留 GitHub Issue Forms 作为可选渠道。

入口：[知识库首页](/) · [反馈中心](/feedback/)。
依据：[文档站骨架](https://github.com/yuanbw2025/storyforge/commit/a2fe8fee) · [知识库与反馈表单](https://github.com/yuanbw2025/storyforge/commit/58892a5b)。

### 2026-09-14～16 · 新版首页与各产品工作台

- 首页接入真实作品、世界、任务、版本和本地搜索，各产品在自己的作品库管理内容。
- 长篇、短篇、剧本、世界、漫画、漫剧、角色聊天、跑团、小镇与 AVG 的新版界面接入实际流程。
- 恢复内置示例和独立体验副本，统一品牌图标，增加 14 套共享主题并改善工作区可用空间。
- 修复正文编辑器初始化可能触发空正文保存的问题，以及剧本规划编辑被后台刷新影响的问题。
- 文字冒险和文字开放世界继续明确标注为开发中；界面接入不提升其成熟度承诺。

入口：[选择产品](/getting-started/choose-product) · [长篇操作](/features/longform/)。
依据：[正式首页](https://github.com/yuanbw2025/storyforge/commit/62b53d35) · [当前 UI 基础](https://github.com/yuanbw2025/storyforge/commit/2a5f6715) · [主题](https://github.com/yuanbw2025/storyforge/commit/11a07816) · [正文保存修复](https://github.com/yuanbw2025/storyforge/commit/758f0a5f)。

### 2026-09-09～10 · 漫剧前期生产与内置作品

- 漫剧从一句话或小说进入系列设定、分集、物料、单集剧本、分镜和参考帧流程。
- 增加画面与运动提示词、逐镜 Seedance 执行包，以及其他目标工具的适配包；交付止于外部视频生成之前。
- 恢复《雾港：失潮钟声》内置文字冒险与 AVG 体验，不需要模型 API。该作品的可玩性不等于通用游戏产品全部完成。

入口：[漫剧素材](/features/motion-drama) · [内置作品](/guides/examples)。
依据：[漫剧生产](https://github.com/yuanbw2025/storyforge/commit/35d8ab99) · [执行包](https://github.com/yuanbw2025/storyforge/commit/79ae680a) · [内置雾港](https://github.com/yuanbw2025/storyforge/commit/787f8f06)。

### 2026-09-06～08 · 独立创作与互动预览

- 短篇补齐创作意图、章节规划、逐章正文、证据审校、定向重写与版本导出。
- 剧本补齐来源分析、专业改编、场景正文、双重审查与 Fountain / FDX / 打印交付。
- 漫画补齐页格、阅读链、视觉素材、独立排字、审查与分镜版/视觉版交付。
- 增加短篇、剧本、漫画示例作品与作品库入口。
- 跑团增加《雾港：最后一盏灯》社区预览、AI KP 和可恢复游玩；公共联网多人未部署。
- AI 小镇加入居民日程、关系、事件、回放与独立运行演化，当前仍为预览。

入口：[短篇](/features/shortform) · [剧本](/features/screenplay) · [漫画](/features/comic) · [互动产品](/features/interactive/)。
依据：[短篇生产](https://github.com/yuanbw2025/storyforge/commit/9a7e7a71) · [剧本生产](https://github.com/yuanbw2025/storyforge/commit/3167f422) · [漫画生产](https://github.com/yuanbw2025/storyforge/commit/39a01171) · [小镇](https://github.com/yuanbw2025/storyforge/commit/ee93e27e) · [跑团预览](https://github.com/yuanbw2025/storyforge/commit/cdf070b2)。

### 2026-08-31～09-04 · 作品、世界与产品版本边界

- 工作区、作品和世界的身份与数据归属分离，长篇与短篇保持独立创作。
- 作者可以显式派生世界，封存版本供具体产品按需求读取。
- 世界衍生产品统一经历世界封存、产品定向、产品执行；产品素材和运行进度不自动回写世界。
- 当前架构与备份格式有明确校验，升级前保留原环境和完整备份，不要假定任意历史 JSON 均可导入。

入口：[核心概念](/concepts/) · [升级兼容](/updates/compatibility)。
依据：[世界身份分离](https://github.com/yuanbw2025/storyforge/commit/e32d0a56) · [世界版本切换](https://github.com/yuanbw2025/storyforge/commit/c5e2f56d) · [当前架构切换](https://github.com/yuanbw2025/storyforge/commit/a0e0951a)。

### 2026-08-26 · 项目权威与文档体系重建

明确独立创作、世界引擎和上层产品边界，整理现行工程文档与历史归档。旧全景材料继续保留，但不定义当前产品状态。

### 2026-08-17 · 本地记忆工作区与统一 AI 执行

- 增加可读硬盘映像、差异检查、冲突处理、恢复胶囊和作者确认的双向同步。
- AI 结果先成为候选，记录来源、版本、用量和运行证据；作者确认后进入正式内容。
- 文件同步与恢复在本地执行，不消耗模型 Token；AI 生成和语义审校另行计费。

入口：[记忆工作区](/features/memory-workspace) · [AI 工作流程](/guides/ai-workflow)。

## 正式发布版本

### v3.9.1 · 2026-08-04

传统分步骤模式的固定发布版本，保留本地创作、JSON 导入导出和源码 npm 启动方式。它不包含后续 main 的全部独立产品与新版界面。

### 更早版本

历史版本的能力描述保留其当时语境，不能据此判断当前功能入口。查看 [GitHub Releases](https://github.com/yuanbw2025/storyforge/releases)、[仓库 Changelog](https://github.com/yuanbw2025/storyforge/blob/main/CHANGELOG.md)和[历史功能更新全文](/updates/historical-feature-updates)。

## 文档维护记录

2026-09-20：按 main 基线 58892a5b 重建产品指南、上手流程、数据与费用说明，并补齐以上主干阶段记录。这是知识库维护日期，不是新产品版本的发布日期。

2026-10-04：按远程 main `dd253f85` 补齐 9 月下旬以来的主干变化，核对全部 86 个本地分支及关联工作区，并同步中文和英文说明。未合并内容单列于[待合并开发记录](/updates/development-status)，不作为已上线能力；文档部署状态以对应工作流成功记录为准。
