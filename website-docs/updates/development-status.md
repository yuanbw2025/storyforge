# 待合并开发记录与分支核对

## 2027-01-02 12:01 UTC · 整书补读、炉娘改稿与模型列表

以下改动尚未进入主干 `4d647397`。已合入的反馈、工坊、音频与备份改进见[更新日志](/updates/changelog)。

- **本地已提交，未推送**。整书解析的两个分支指向同一提交 `b0db46dc`，只计一次。补读按原文点名的对象查找证据，汇总跨章记录并分开标记状态冲突。炉娘 `c443ed8b` 涉及联动改稿时核对原文和采纳后同步设定。
- **待合并**。[#1338](https://github.com/yuanbw2025/storyforge/pull/1338) 涉及保留原模型列表、补充密钥入口和可选的 Xindu 预设。
- **未提交，待核对**。AI 小镇新增建筑与场景布置相关文件，角色聊天涉及 Gemini 消息格式。地图 [#915](https://github.com/yuanbw2025/storyforge/pull/915) 仍为草稿，另有本地修改。

## 12月31日 08:07 UTC · 安卓写作、整书解析与炉娘

主干 `ea326564` 已包含跑团 #1274 和安卓小说 #1293、#1299。安卓第四轮的七个补丁已包含在内，前三轮的重复部分只计一次。操作见[更新日志](/updates/changelog)。

- **本地已提交、未推送**。整书解析 `f38230ca` 包含 `2fc04570`，另有两个提交区分人物证据不足与尚未读完，并按原段和问题合并补读。炉娘 `320d158f` 涉及从长短篇会谈接写现稿、指定返修范围和复核后交接。世界引擎与长篇 `e19d18e7` 涉及随页签切换的用途提示。
- **未提交，范围待核对**。角色聊天涉及对话范围、资料检查和行动指令，AI 小镇涉及场景美术和导航，炉娘涉及正文编辑与派工。地图 [#915](https://github.com/yuanbw2025/storyforge/pull/915) 仍为草稿，另有本地修改。

## 12月29日 08:43 UTC · 整书审阅、世界副本与跑团托管

以下是相对主干 `605ae4a1` 的开发进展，尚未合入。

- **整书解析，本地未推送**。两个分支现指向同一提交 `d7eed397`，只计一次。审阅时分别统计原文位置相同和完整事件相同的条数。例如，同一句中两个人先后做了两件事，命中同一句不代表命中同一事件。统计结果不展示姓名或原文。
- **世界副本，本地已提交、未推送**。前一条记录中的世界引擎改动已提交到 `34c01b75`。涉及回读指定副本，核对原稿和副本中的设定与正文，并按类别展开封存资源，区分已复制、候选、冲突和遗漏。
- **跑团，已推送、待合并**。[#1274](https://github.com/yuanbw2025/storyforge/pull/1274) 在同一次读取中复用行动条件的判断依据。配套用例检查托管行动的预授权是否属于原委托。运行指令和实体核对另有未提交修改，范围待确认。

角色聊天工作区还观察到资料库、体验包和私人角色相关的未提交改动，具体操作尚待核对。

## 12月29日 · 整书解析续跑、安卓小屏与世界地图

以下本地提交尚未推送，也未合入主干 `c7821648`。

- **整书解析**。工作台分支 `a621e1a6` 已包含整书分支 `5287e25e`，合并记录为一项。改动涉及中断后找出缺失任务、复核原句与处理回执。
- **安卓小屏**。第三轮 `48b1d1f6` 涉及章节操作、草稿续写、短篇字数、人物详情和用量筛选。第二轮的三个补丁在第三轮都有对应改动，不重复计入。
- **世界地图**。[#915](https://github.com/yuanbw2025/storyforge/pull/915) 仍是草稿，后续本地提交 `133dda27` 涉及地点实测与球面距离。

另有未提交改动，范围待核对。世界引擎涉及复制摘要、派生世界和版本管理，地图涉及布局和 MCP，AI 小镇涉及街景预览，角色聊天涉及背景资料的读取，炉娘涉及短篇草稿和提示词。这些改动仍在各自的工作区。

## 12月27日 · 整书解析、世界引擎与地图

[MCP 多语言修复 #1234](https://github.com/yuanbw2025/storyforge/pull/1234) 已合入主干。以下是核对到 `5352f2a3` 时仍在开发的内容。

- **整书解析**。本地未推送的 `4036962e` 同时出现在 `feat/text-parsing-whole-book-v11` 和 `feat/text-parsing-workbench-20261225`，只计一次。涉及漏段补读与全量复核分别估价、显示下一批时间，以及续跑时跳过结果未明的请求。
- **世界引擎**。`feat/world-engine-revision-20261202` 的 `547264ea` 尚未推送，涉及按作品复制设定和已保存正文，以及与长篇共用世界观目录和编辑入口。
- **世界地图**。[#915](https://github.com/yuanbw2025/storyforge/pull/915) 仍是草稿。`feat/world-atlas-skill` 的本地后续 `cfafb422` 涉及相对位置表导入、空间依据核对和区域内城市排布，尚未推送。
- **AI 小镇**。`feat/ai-town-development-20261204` 另有未提交的像素场景、房屋和开局世界资料改动，功能范围待确认。

## 12月25日 · 本地改动和待合并的地图草稿

[AI 小镇 #1232](https://github.com/yuanbw2025/storyforge/pull/1232) 已合入 `4cbe4080`。`feat/text-parsing-whole-book-v11` 的整书导入和 MCP 授权、`fix/i18n-mcp-source-review-20261225` 的授权界面另有未提交修改，仅登记观察范围。

从 `39e17ee5` 到 `a88c1336` 的主干变化见[更新日志](/updates/changelog)。以下内容尚未合入，未提交文件只记录核对时看到的范围。

- **未推送**。`fix/android-novels-r1-20261224` 的 `fc881c9d` 调整小说正文空间和章节选择。`feat/luniang-3d-20261118` 的 `59ea9f23` 涉及书斋陪写、长短篇会谈及初稿审阅。
- **草稿与本地后续**。[地图 #915](https://github.com/yuanbw2025/storyforge/pull/915) 仍为草稿。`feat/world-atlas-skill` 的山脊、聚落标记和河道布局另有本地提交，不能从这次 Gemini 连接修复推断这些改动已合入。
- **整书解析**。`feat/text-parsing-whole-book-v11` 和 `codex/text-parsing-longform-import` 同在 `481db358`。章节候选、人物历史、物品与状态核对另有未提交改动。旧快照中的 Agnes 参数处理与导入分支重叠，只记一次。
- **角色聊天**。`refactor/chat-content-development-plan-20261030` 的未推送提交更新了设计方案，角色聊天页与世界资源浏览还存在未提交改动。

## 12月23日 · 已合并的修复与本地开发

从 `8dbb7394` 到 `9d273db2`，[#1169](https://github.com/yuanbw2025/storyforge/pull/1169)及后续语言、恢复与发行检查修正已合入。共享历史、等价补丁和仅合并提交不重复计为新功能。下列是本轮观察到的范围。

- **本地待核对**。`codex/text-parsing-longform-import` 合入主干历史后，仍与旧原文导入分支共用三项开发提交。章节候选、人物历史及导入报告另有未提交修改。`feat/ai-town-development-20261204` 有未提交的入住、布局和行走相关文件。`fix/readme-free-options-20261222` 的多语言说明与配套索引也未提交。
- **待合并或未推送**。邮箱提示 [#1132](https://github.com/yuanbw2025/storyforge/pull/1132) 待合并，本地另两项未推送提交只更新翻译引用和检查证据。跑团配图 #1113、地图配图 #1115 和地图 #915 仍为草稿。坐姿助手 `86d758fd` 的 17 项本地提交仍未推送。

## 12月21日：国际化已合入，发行与本地后续分开核对

从上次成功基线 `bae7c450` 核对至 `f3f1bde0`，本轮初次快照枚举577个本地分支、45个工作区（含2处detached），16处有未提交状态。147次主干合并包含大量来源登记、翻译、类型和发行证据修正，不能计成147项新功能。按祖先、稳定补丁、净差与实际实现去重；完整路径和差异证据保留在维护记录，不改动其他工作区。

- **已合入**：国际化分支 `feat/i18n-implementation-20261127` 的 `9b49d694` 已是main祖先，[#993](https://github.com/yuanbw2025/storyforge/pull/993)及后续修正不再整套登记为待合并。用户步骤见[安装与语言](/getting-started/install)。
- **合并与开放PR**：[#1167](https://github.com/yuanbw2025/storyforge/pull/1167)已合入主干，补齐审批/插件/诊断文案与预算到期核验；[#1132](https://github.com/yuanbw2025/storyforge/pull/1132)的邮箱格式提示待合并，本地 `fix/email-delivery-20261216` 另有2项未推送提交；[#1113](https://github.com/yuanbw2025/storyforge/pull/1113)跑团教程媒资、[#1115](https://github.com/yuanbw2025/storyforge/pull/1115)地图研究配图仍为草稿。其余开放PR未作为主干已交付。
- **发行分支去重**：`fix/release4013-current-combined-20261221` 等整合/复核分支包含共享历史和证据变体；`fix/release4013-engineering-contracts-20261216` 的非合并补丁已等价。部分工程、输入提示和传输身份工作树另有未提交状态，只登记观察范围，不替其他任务提交或宣布验收。
- **坐姿助手本地开发**：`feat/luniang-3d-20261118` 到 `86d758fd`，累计17项未推送提交、431项未提交素材/工程状态；本次新增书页旁案灯、移除多余方灯及已确认布景蓝图。尚未正式上线。
- **其余保留**：小镇方案、AVG布局、原文导入、反馈、旧提取/发行、社区元数据与外部MCP原型等未提交范围分别保留。地图[#915](https://github.com/yuanbw2025/storyforge/pull/915)仍为草稿；#574按已合入跑团消费者去重，#675仅流量归档。
- **后续草稿PR**：[#1169](https://github.com/yuanbw2025/storyforge/pull/1169)已推送，审批/恢复提示、六语参考手册与开发包核验待合并；它与上述发行核验分支共享历史，不重复计为新产品功能。

## 12月15日：MCP已合入，国际化已推送待审

从成功基线 `17ac5013` 核对至 `a22a49ef`，完整枚举374个本地分支、38个工作区（含2处detached），14处有未提交状态。按主干祖先、稳定补丁、净文件差、实际实现、远程可达性和PR去重，不以提交数当功能或验收数量。

- **项目MCP已转入主干**：`feat/storyforge-project-mcp-20261211` 的 `f5f75063` 经[#991](https://github.com/yuanbw2025/storyforge/pull/991)合入；`fix/storyforge-mcp-window-lifetime` 经[#994](https://github.com/yuanbw2025/storyforge/pull/994)合入。共享原型历史不再整套计为待合并。当前范围按作者工作区身份排除随附成品，作者自建同类型作品仍有原生制作能力；此前12月13日的范围收口是当时快照，现行操作见[MCP教程](/guides/local-agent-mcp)。旧源分支的未提交修改仍独立保留，未随提交历史自动采用。
- **国际化已推送**：`feat/i18n-implementation-20261127` 核对到 `8293c2c8`，关联开放[#993](https://github.com/yuanbw2025/storyforge/pull/993)，尚未合入。相对上轮新增169个主干不等价非合并补丁，当前共824个，涉及六语切换、公共语言资源/来源核对、内置示例、客户端与模型任务的冻结语言交接。原247项草稿的提交状态已变化；当前另6项未提交涉及世界验收证据与回归文件，仅登记范围，不排查或宣称其测试已通过。不能据分支页面或PR标题认定官网已启用新语言。
- **坐姿助手继续本地开发**：`feat/luniang-3d-20261118` 为 `aceeb211`，新增3项未推送的书斋预览/右手执笔/中间姿势方案与实现；累计14项本地提交、431项未提交素材/工程状态。私有素材保留，未据此宣布成品体验或正式上线。
- **其余状态**：小镇方案、AVG布局、原文导入、反馈及旧提取/发行等残留按原范围保留。地图[#915](https://github.com/yuanbw2025/storyforge/pull/915)仍为开放草稿；#574继续与主干跑团消费者去重，#675仅流量归档。本任务不合并这些产品PR，不提交、推送或清理其他工作树内容。

正式MCP接入与新增格式事实已写入指南和版本页；以下保留历史正文，不将旧“未合入”快照当成当前状态。

## 12月13日：项目MCP继续收口，国际化仍为本地开发

从成功维护基线 `128faf66` 核对至主干 `6925edd5`，完整枚举372个本地分支、38个工作区（含2处detached），14处有未提交状态。新增主干合并仅为流量归档；产品目录、现有操作入口和最新稳定版v4.0.12未变。以下按祖先、稳定补丁、净文件差、远程引用及开放PR核对，提交数不代表功能或验收数量。

### 项目MCP：已推送，尚未合入

`feat/storyforge-project-mcp-20261211` 已推送至 `bf4c972b`，工作区干净，尚非main祖先，未找到开放PR。相对上轮末次记录的 `5843a821`，新增187个未合入的非合并提交；该分流继承旧外部MCP历史，共享部分不重复计成第二套产品。

实际目录、授权筛选及源码中观察到：

- **范围收口**：授权清单限作品库、新建、导入、工作区与生命周期；作品范围按创作项目判断。运行型产品的制作/游玩及原社区桥不作为该分流的MCP开放范围。原生运行入口与MCP工具清单分开核对，不能把旧原型的广泛适配清单套用到新分流。
- **世界与地图**：原生世界树、程序地图编辑、缩放与地图显示摘要的适配；世界叙事预览还受项目类别和预览授权条件约束。
- **原文与备份**：原文粘贴/选文件、原生预览、分章与重复检查、词条候选审阅采纳，以及从原作创建改编的交接；增加作者选目录并确认多份完整JSON备份的独立恢复、按原操作恢复中断，以及按活动作品owner限制恢复范围。
- **连接与恢复**：本机连接授权、客户端配置、操作查找及原生目录选择的恢复接线。这里只登记分支实现，不将脚本或测试文件的存在写成所有客户端/平台已经验收，也不据此开启正式MCP操作教程。

旧源分支 `feat/storyforge-external-mcp-20261202` 的提交头仍为 `f19479c5`，另14项未提交涉及原跑团提案/授权接线及桌面更新器等；它与项目分流是不同的工作状态，不自动合并或清理。

### 国际化：新增语言接线，仍未推送

`feat/i18n-implementation-20261127` 核对到 `8c25cad2`；相对上轮提交头新增85个主干不等价非合并补丁，当前共655个。该分支本地后续仍未推送，未找到开放PR。

源码差异包含共享面板与播放器固定文字、模型/嵌入/评测说明、参数化校验与错误诊断、冻结任务/候选中的语言传递、节点与插件目录、内置文字冒险原文、游戏元信息/选项及运行反馈。另观察到247项未提交（含已暂存）路径，以语言资源为主，也涉及生成器、来源清单、调用方和夹具；不得把这些草稿与已提交范围混为已完成翻译或正式上线。

现行语言说明仍把完整国际化标为未完成、外语保持未就绪。本次不启用知识库新语言，不以分支统计、翻译格数或已有测试标题宣布全产品多语言验收。

### 其余保留状态

- `feat/ai-town-development-20261204` 仍为6项未推送实现提交，新增1项 `docs/products/AI-TOWN.md` 未提交方案细化，涉及分步施工、地图白模及验收停点；方案不是这些步骤已实现的证明。
- 地图[#915](https://github.com/yuanbw2025/storyforge/pull/915)仍是开放草稿；#574仍与已合入跑团消费者去重，#675仅流量归档。其余已记录的AVG布局、原文导入、反馈、私有坐姿素材和旧残留没有新增提交头，本轮按各自范围保留。

本任务只读核对其他工作树，不提交、推送、合并或清理上述开发。正式操作指南继续依据主干；下方保留历史快照。

## 12月11日：小镇实现、MCP分流及本地后续

从成功维护基线 `7622444d` 核对至主干 `b21280a5`，完整枚举371个本地分支、38个工作区（含2处detached），14处有未提交状态。按祖先、稳定补丁、净文件差、远程可达性及开放PR去重。主干新增的模型提醒与构建依赖修复见[更新日志](/updates/changelog)；最新稳定包仍为v4.0.12。以下是主干之外的开发快照，提交数不代表功能或验收数量。

| 分支 | 当前观察与去重结论 |
| --- | --- |
| `feat/ai-town-development-20261204` | `c5aa8c0e`，工作区已干净，6个主干不等价补丁尚未推送。原6项方案草稿已进入分支提交，并增加像素小镇制作/模拟、冻结世界选取与资源阅读、开场字段AI建议及世界来源提示词。未合入，本轮未找到开放PR，不据此改写现有小镇操作指南 |
| `feat/storyforge-external-mcp-20261202` | 已推送 `f19479c5`，仍未合入；相对上轮新增114个未合入的非合并提交。观察到剧本/漫画/漫剧、AVG媒资与制作、文字冒险、开放世界、跑团角色/地图/场次/裁定及媒资的原生适配；另12项未提交涉及跑团提案与授权接线。当前没有开放PR，不作正式MCP使用教程 |
| `feat/storyforge-project-mcp-20261211` | 新分流分支已推送 `6615e789`：继承上述MCP历史，只多1项项目创作范围筛选提交，不重复计算为另一整套实现；另4项地图面板/节点与编辑命令未提交。仍未合入、未找到开放PR，不能用源分支的广泛工具清单推断该分流实际开放范围 |
| `feat/i18n-implementation-20261127` | `b82ac7ed`，570个主干不等价非合并补丁；相对上轮新增49个此类提交，涉及完整提示词、原生错误与网络校验、参考插件及运行媒资说明的语言接线。另53项未提交涉及插件清单、语言资源与开发包等。尚未推送这些本地后续，不据此启用官网新语言 |
| `feat/luniang-3d-20261118` | `65e6380d`，新增1项未推送的坐姿镜像与笔画可读性提交；现有11项本地提交、430项素材/工程未提交状态。保持私有，不凭素材或测试文件宣布正式助手体验完成 |
| `refactor/chat-content-development-plan-20261030` | 已同步主干，但旧4项补丁对合并基点净文件差仍为0；另2项未提交涉及世界资源浏览与角色聊天页。同步产生的大量历史差异不是新增产品功能 |

地图[#915](https://github.com/yuanbw2025/storyforge/pull/915)仍为开放草稿，本地后续与未提交内容继续单独保留；#574仍与已合入跑团消费者去重，#675仅流量归档。新增Android布局工作区当前停在已合并基线且干净，不能据分支名认定已完成布局修复。AVG布局、原文导入、反馈、旧提取/发行/历史残留等继续按下方快照及实际差异核对；本任务不提交、推送、合并或清理其他开发。以下保留历史正文。

## 12月7日：MCP已推送，小镇方案仍未提交

本轮完整枚举365个本地分支、36个工作区（含2处detached），13处有未提交状态。相对上次成功维护的主干，新增合并仅为流量归档，没有新的主干产品功能或正式安装包；最新稳定版仍为v4.0.12。

### 外部MCP分支：原型范围扩大，尚未合入

`feat/storyforge-external-mcp-20261202` 当前核对到已推送的 `b63250bb`，工作区干净；此前“53个未推送提交、12项未提交”是12月5日快照，已不代表当前状态。该分支仍不是main祖先，本轮未找到其开放PR。

按当前main的祖先关系和补丁等价性去重后，分支有321个独有非合并补丁；相对上轮末次核对，新增74个尚未合入主干的非合并提交。这些不是功能或验收通过的数量。源码、工具目录与提交差异中观察到的后续范围包括：

- **节点与长篇**：画布、模板与上下文选择，暂停/取消/恢复，章纲、场景、正文及人物/故事线候选，整章审校、局部改稿与事实账本交接的原生适配。
- **编辑与创作面板**：正文选区、排版与编辑历史，灵感模板/片段、创作规则、人物关系及角色驱动、力量和修炼编辑的适配。
- **角色聊天与改编**：聊天草稿、角色卡、记忆与视觉/语音偏好、体验包及存档升级；剧本场景编辑与已发布剧本/漫画重新打开为草稿的入口。
- **本机与社区**：账号进入/退出、协议状态、脱敏故障摘要、用量及清理、客户端更新回执和社区公开阅读；另有源码档案、独立克隆与安装验证脚本调整。

以上仅记录分支实现范围。没有据此开放知识库中的MCP操作指南，也没有把分支脚本、测试标题或原生功能的存在当成当前发行已提供这些MCP入口；本轮只读检查，未运行其模型、产品测试或安装流程。

### AI小镇：新增未提交的契约与路由草稿

`feat/ai-town-development-20261204` 仍停在原基线，观察到6项未提交状态：新增 `docs/products/AI-TOWN.md`，修改产品目录、上层产品契约、上下文路由、文档权威登记及相应检查器。此处只登记方案和文档接线范围，不声称小镇实现或验收已完成，不改变现有[小镇指南](/features/interactive/ai-town)的能力状态。

其余已记录分支没有新的提交头变化；国际化、原文导入、AVG布局、地图草稿、私有素材及旧残留仍按下方各次快照去重保留。未提交总数相同不表示内容未变：本轮MCP工作区已干净，小镇方案新增未提交内容。本任务不提交、推送、合并或清理这些开发。以下保留历史正文。

## 12月5日：新增本地原型与待交付范围

初始完整枚举363个本地分支、36个工作区（含2处detached），13处有未提交状态。按主干祖先、补丁等价性、净文件差、远程可达性和PR去重；提交数量不代表功能数量。#963/#965一键长篇已合入，不重复列为本地缺失。

| 分支／工作区标识 | 本轮实际状态与去重 |
| --- | --- |
| `feat/storyforge-external-mcp-20261202` | 外部MCP接入及恢复实现仍未合并；已有同名远程分支，当前head另有53个提交未出现在已获取远程引用中，另12项未提交。当前知识库不将其写成正式可用入口 |
| `feat/document-import-whole-source-candidates-20261202`、`feat/longform-original-import-20261203` | 前者2项本地提交与后者前2项补丁等价；后者另有原文上传后填充工作台的本地提交。前者另5项未提交，均未合并，不当作当前导入流程 |
| `feat/i18n-implementation-20261127` | 521个主干不等价非合并补丁，另3项未提交；本地语言与制作流程继续开发，不据此启用官网新语言。独立国际化规划分支仍保留 |
| `feat/world-atlas-skill` | [#915](https://github.com/yuanbw2025/storyforge/pull/915)仍为开放草稿；本地head另有3个远程不可达提交和5项未提交，包含导入后续。未合并部分不冒充现网地图能力 |
| `fix/remove-warm-xuan-brush-20261201` | 正式主题移除已合入；另外2项未推送提交属于十种青绿视觉研究及说明，不当作已发布主题 |
| `feat/luniang-3d-20261118` | 10项本地提交与430项未提交素材/工程状态，包含坐姿动作后续；素材状态、人工验收与产品交付分开，不公开私有素材 |
| `feat/avg-optimization-20261201` | 7项未提交AVG布局、导航、产品说明与相关用例；只登记观察范围，不声称完成 |
| `refactor/chat-content-development-plan-20261030` | 原4项提交对主干净文件差为0；另2项未提交涉及世界资源浏览和角色聊天页面，不将旧规划重复当遗漏功能 |

其余反馈6项、032导入3项、旧提取9项、旧发行5项、工具元数据2项及历史/备份契约30项未提交状态继续保留。032源分支虽有主干外提交，净文件差仍为0；旧保存、Markdown、布局等来源按补丁等价去重。写作学院资料/分工记录留在其原分支，不等于本轮学院上线。#574仍开放并与现有跑团语义消费者去重，#675只归档流量。本任务不提交、推送、合并或清理这些开发。以下日期保留历史快照。

## 12月2日：教程复核时观察到的未交付开发

本轮只读枚举344个本地分支和34个工作区（含detached），10处有未提交状态，其中一处为本次教程工作。以祖先关系、非合并提交的补丁等价性、净差和PR状态去重；下列数量不是新增功能数量。

- `feat/i18n-implementation-20261127`现有338个主干不等价非合并提交未出现在已获取远程引用中，另观察到12项未提交状态。新增范围包括产品制作的语言冻结、聊天/AVG/跑团提示和本机账号界面；未合并，不据此启用知识库新语言。
- `feat/luniang-3d-20261118`现有5项本地非合并提交，新增长篇中的坐姿助手动作原型，另71项未提交素材/工程状态。原型、美术验收和正式交付分别核对，私有素材不公开。
- `feat/world-atlas-skill`已推送并关联[#915](https://github.com/yuanbw2025/storyforge/pull/915)，仍开放待合并；观察到地图紧凑操作栏、程序地理布局和导入后续，不能冒充当前产品已集成。
- 其余已记录的反馈、导入、提取、旧发行、预算及历史契约残留继续保留。单纯合并主干、等价补丁、缓存或提交数变化不重复登记成缺失功能；本轮不提交、推送、合并或清理这些开发。

当前正式教程按远程主干核对，以上内容只登记状态。历史快照继续保留。


## 12月1日：分支复核与本地语言/地图后续

从成功基线 `335e634c` 核对至 `b074eb64`，初始完整枚举323分支、37工作区（含detached），42个head非main祖先，8处有未提交状态。逐祖先、稳定补丁、净差与实际实现去重；主题与Markdown等主干切片已交付，不重复当成来源分支整项缺失。

- `feat/i18n-implementation-20261127`从上轮198个不等价补丁/767个净文件发展到309个/1579个；原10项未提交状态已转为提交，当前工作树干净。仍未合并，不能把本地语言/协议/运行错误链覆盖当官网已启用全部语言；另3项国际化规划提交仍单独保留。
- `feat/world-atlas-skill`从2项发展到8项不等价提交、54个净文件；独立Skill/地图交付后续仍在产品main外，不冒充应用新增入口或现网集成。
- 写作学院5项提交、私有美术4项提交/430项素材状态及其余既有脏内容与上轮相同。反馈6项、导入3项、旧提取9项、旧发行5项、工具元数据2项、旧预算31项、历史/备份契约30项继续保留；不提交、推送、合并或清理它们。
- 032源分支14个主干外提交净差仍为0；旧模板、保存/Markdown来源、力量与历史已合入切片、验证回执变体及零净差聊天规划按原范围去重。完整037/物理输入法/全设备规模验收未自动完成，会话向视图转交实体补全参数的缺口仍在。

[#574](https://github.com/yuanbw2025/storyforge/pull/574)开放并与已合入消费者去重，[#675](https://github.com/yuanbw2025/storyforge/pull/675)仅流量归档。正式4.0.11与#910后续范围见[版本说明](/updates/compatibility)；完整分支路径、提交与差异证据私有保存。以下为旧日期快照。


## 11月29日：本地开发、来源去重与未合并范围

从成功基线 `22764e67` 核对至 `2d342326` 的137个主干合并；初始完整枚举298分支、37工作区（含detached），41个head非main祖先，校正本任务切换工作树期间的临时Git读数后，其他9处有未提交状态。逐祖先、稳定补丁、净差及实现去重，不按提交数算功能。

- 历史#698、力量#784/#792/#798、导入#737/#777/#800/#801/#846/#848/#854/#857与世界历史#865～#871已合入，旧来源不能重复算整项未交付。032源分支14个主干外提交仍无净文件差；3项导入未提交修改保留。模板旧来源、Markdown原型及旧保存切片按已合入实现去重；完整037、物理输入法与全设备长文验收仍未因此完成，会话转交实体补全参数的缺口仍在。
- `feat/i18n-implementation-20261127`：198个不等价补丁、767个净文件，另10项未提交主Agent界面/语言资源修改；尚无上游，205个远端未含提交包含历史整合，不能当205项功能。观察到多语言目录、运行错误和历史错误链本地化，未合并，不能写成官网已启用全部语言。`feat/internationalization-20261127`另有3项未推送规划提交，分别保留。
- `feat/workshop-marketplace-20261116`：5项已提交的写作学院/现代网文资料库及交接记录，没有开放PR；先前6项脏计划已转为提交，不再说仍是6项未提交。分支中的托管预览与待两站发布记录保留，不声称主干/官网已交付学院。
- `feat/world-atlas-skill`：2项独立世界设定/地图Skill打包和标签说明提交，未进入产品main；不当作应用增加新地图入口。`feat/luniang-3d-20261118`仍4项本地提交，未提交素材状态从6308变为430，数量变化不证明美术/作品验收；私有素材不公开。
- 其余既有未提交：反馈6项、旧提取9项、旧发行5项、工具元数据2项、旧预算31项、历史/备份契约30项均保留。历史旧生产者、力量/目标契约、验证回执变体及零净差聊天规划按原范围待核对，不自动采用。

[#574](https://github.com/yuanbw2025/storyforge/pull/574)仍开放并与#645等消费者去重；[#675](https://github.com/yuanbw2025/storyforge/pull/675)仅流量归档。当前正式v4.0.9与后续主干范围见[兼容页](/updates/compatibility)。本任务只改知识库，不提交、推送、合并或清理上述开发；完整路径、提交与补丁证据私有保存。以下旧日期条目保留当时快照。

## 2026-11-28 · 国际化分支继续施工

`feat/i18n-implementation-20261127` 已在独立工作树写入六语言基础、部分导航、提示词库，以及实验工作流的默认内容、编辑/运行界面和错误处理。本节核对到 `edadc0664`（工作流主要实现 `1943ad153`）；仍是本地未推送、未合并的开发，不表示已发布多语言版本。

- **工作流**：列表、编辑器、画布、步骤状态、保存目标、导入校验和转换预览接入同一个语言选择。切换时保留未保存输入、布局、待连接端口、打开的确认框及编辑结果。转换继续校验原流程，只创建明确副本；无效流程不能部分转换后报成功。
- **提示词与错误**：已迁入 28 条工坊模板和 3 条默认工作流的完整步骤指令。工作流错误与必填字段名可按当前语言更新，原生诊断保留原文并折叠显示；缺译阻止操作。其余 215 条通用模板、完整项目上下文、Skill 与修复指令仍未覆盖。
- **验收范围**：该工作流批次通过实际差异的 11 组、197 项模拟传输/数据库/UI 回归及资源检查，仍须继续真实模型、浏览器布局、正式节点和设定提取下游、全部产品、客户端/播放器、文档与媒资的逐语言验收。

正式语言入口仍仅开放中文；英、法、德、意、西班牙语尚未达到整产品可用标准。知识库当前启用中文和英文，其余目标语言未因此启用。现有[节点指南](/features/nodes)和[提示词指南](/guides/using-prompts)的产品边界不变；本节记录施工进展，不作为发行或在线部署回执。

## 2026-11-27 追加 · 封面与容量已合入，新本地后续待核对

从成功基线 `0a447f38` 核对至 `27d3dffc`，初始枚举 **218个本地分支、47个工作区（含detached）、36个非main祖先head、10个有未提交状态的工作区**。逐稳定补丁、净文件差、PR与实际消费者去重，不按提交数计功能；分支和工作树原现场均保留。

### 已交付范围去重

- **#681已合并**：共享完整资料/自动输出、节点及原答恢复范围进入主干，不再列作待合并；既有有限合同、显式作者/消费授权及真实服务限制保持。
- **#685已合并**：035来源的完整作品卡片生成、预览/采用、原答本地恢复已接通，不再将完整runner/UI笼统列为未交付。历史真实PNG离线回放不是新在线出图、美术或发行验收。
- #688/#692/#693/#694继续合入阅读、首次保存与选区修复；037原型与主干切片按功能去重，完整037、物理输入法及全设备长文性能未据此完成。会话向视图转交实体补全参数的缺口本轮回读仍在。
- 032源分支14个主干外提交仍无净文件差；其3项未提交导入修改与已合入#689参考重复提示分开保留，不重复宣布新功能。模板旧来源由#581/#682、历史生产者由已合入切片去重；聊天规划净差为0，旧验证变体不计产品遗漏。

提交前再次同步主干，#695已合并：初始容量工作树57项状态已转为正式提交并推送，输出/正文/审校后续不再当作未交付；#696候选Markdown保存屏障随后也已正常合入，故事核心/角色/大纲候选阅读按真实草稿落盘后切换，不再列作待合并。

### 新增本地开发与后续，请原作者检查

| 分支 | 当前观察 | 状态与边界 |
| --- | --- | --- |
| `feat/internationalization-20261127` | 3项本地提交、15个净文件：项目国际化清单、验收矩阵与多语言审查规则 | 未推送、无PR、未合并；规划/治理不是全部语言已完成，现知识库启用中文和英文 |
| `fix/ai-output-review-unbounded-20261127` | 初始57项状态涉及输出设置、副驾、审校、上下文与测试，随后已提交/推送 | #695已正常合入，与#681分阶段核对，不再列作待合并 |
| `fix/markdown-history-051-20261127` | 复核新增7项未提交历史年表/关键词/面板、store及测试修改 | 观察中的后续，未完成、未合并，不将#696候选阅读范围扩成历史页已交付 |
| `feat/workshop-marketplace-20261116` | 6项未提交状态：写作学院建设/实施计划与文档索引/检查器登记 | 计划草稿，未提交、未推送，不代表学院或工坊功能已实现 |

复核时原容量工作树只剩3项测试缓存，不当作产品修改。其余8处既有未提交状态保持：反馈6项、导入3项、旧提取9项、旧发行5项、工具元数据2项、私有美术6308项、旧预算31项、历史/备份/契约30项。完整路径、提交和差异仅留私有证据，不公开私人素材。

[#574](https://github.com/yuanbw2025/storyforge/pull/574)仍开放，按#645等已合入语义消费者去重；[#675](https://github.com/yuanbw2025/storyforge/pull/675)仅流量归档。本任务不提交、推送、合并或清理这些开发，也不合并上述产品PR。力量交互、候选目标策略、历史正式导入写入器及私有作品生产继续按各自范围核对；工程回执不代替文学、体验或商业验收。下方旧日期正文是当时快照。


## 2026-11-27 · 模板接线已合入，容量收尾待合并

从成功基线 `965a53a0` 核对至 `9ec67ee7`，初始枚举 **207个本地分支、46个工作区（含detached）、37个非main祖先head、9个有未提交状态的工作区**。逐稳定补丁、净文件差、实际实现和PR去重；9处状态路径与上轮相同，其中一处仅3项测试缓存，工作树现驻容量收尾分支。

- **#581/#682已正常合并**：059模板治理底座与单/多世界反推页面消费者现已接通，保存版本和参数进入实际请求。旧模板源分支虽保留不同提交形态，不重复算作整项未交付；这不改变其它准备任务的模板规则。
- **[#681](https://github.com/yuanbw2025/storyforge/pull/681)仍待合并**：容量收尾源分支有47个净变更文件，涉及长内容请求、候选/采纳及用量回读。只登记其PR和观察范围，不把“未知容量完整发送”等分支行为写成主干能力。该工作树另有3项未提交测试缓存，不是3项新功能。
- **[#574](https://github.com/yuanbw2025/storyforge/pull/574)仍开放**：继续与已合入#645等按调用方去重；[#675](https://github.com/yuanbw2025/storyforge/pull/675)是待合并流量归档，不列作产品开发。
- **037范围**：#677修复了长章输入全篇反复解析；记录的实际挂载10万字密集样式测试输入P95为57.3ms、完整粘贴577.4ms，属于该测试条件。实体补全的会话→视图参数转交缺口本轮回读仍在；物理输入法、所有设备/规模及完整037不能据此宣布完成。
- **其余保留状态**：导入032源分支仍有3项面板/确认/同名检测未提交修改（14个主干外提交净差为0）；反馈6项、旧词条提取9项、预算旧稿31项、旧发行5项、工具临时元数据2项、私有美术6308项、另一工作树历史/备份/契约30项均与上轮相同。原型已合入的编辑器切片、验证变体、零净差聊天规划及旧补丁等价不重复计功能。完整封面、力量交互、历史写入器和私有作品生产仍按原范围验收。

本任务只更新文档，不提交、推送、合并或清理上述开发。具体分支和工作树证据私有保存；上轮逐分支列表继续保留在下方。

## 2026-11-25 · 已合入范围与待核对开发

初始快照从成功基线 `77d1b1c7` 核对到 `71ecc33d`，随后同步测试清理至 `a6362b7e`。完整枚举 **200个本地分支、46个工作区（含detached）**，37个head非main祖先，9个工作区有未提交状态，其中1处仅测试缓存。按稳定补丁、净文件差、实际实现与PR去重，未用提交数当功能数。

### 已从待交付转入主干

- 正文篇幅与章后V2已由 #592/#595/#597/#598 等合入；原正文工作树目前只有3项测试缓存，不再把旧23项草稿重复列作未完成产品。
- #525 精确对照已经实际合并，包含V2冻结基线显示桥；原自动注入测量红项与后续应用窗口/可信粘贴归因证据分别保留，不宣称原红项从未存在或所有设备性能均通过。
- 037已合入标题、实际Markdown导出、独立长篇挂载、节点交接、外部同步、粘贴确认和选区AI接口；原型分支与这些切片按功能去重，不继续写成“完全未挂载”。仍不能据此宣布完整037、物理输入法与全规模性能验收完成。
- #646实体装饰/@补全已有合入记录；本轮静态回读发现 `ChapterEditor` 把 `entityReferences` 传入会话，但会话构造新视图时未转交该参数。此生产接线仍待维护者核对，未作为完整可用功能写入操作指南；本次仅登记，不修产品或新增验收结论。

### 开放PR与本地后续

- [#581](https://github.com/yuanbw2025/storyforge/pull/581) 灵感模板治理基础059-F仍待合并，仅前置。
- [#574](https://github.com/yuanbw2025/storyforge/pull/574) 仍开放，但原答长内容与语义漏网已分别有主干修复（含 #645）；按实际caller去重，不将开放PR误报为整个功能缺失，也不由本任务关闭或合并。
- 032导入已合入文本层检测、CSV预览与同名提示；完整OCR、XLSX、原件随便携备份携带仍不是本轮交付。源分支14个主干外提交净文件差为0，结合下面3项未提交文件观察，不当成14项新功能。
- 封面完整runner/UI、力量交互契约、候选目标策略、历史导入写入器及私有美术生产仍按各自未完成范围保留。验证变体、旧来源补丁等价、聊天规划零净差不重复计功能。

| 有未提交状态的分支 | 当前观察 | 去重结论 |
| --- | --- | --- |
| `fix/bug032-multiformat-import-DSH-20261124` | 3项导入面板/确认/同名检测修改 | 未提交范围，现有主干切片已另行合入，不替作者采用 |
| `fix/world-capacity-bound-route-20261125` | 3项测试结果缓存 | 没有新的未提交产品实现 |
| `fix/bug-audit-20261117` | 6项反馈/附件/测试 | 与上轮相同，旧来源已去重 |
| `fix/codex-extraction-frontier-053-20261119` | 9项旧提取UI/契约/测试 | 已合入V2不重复计算，残留保留 |
| `feat/codex-extraction-budget-v2-b01-20261121` | 31项预算/合同/手册 | 旧来源残留，按 #567 等已合入范围去重 |
| `fix/client-release-4.0.8-20261117` | 5项旧发行文件 | 不当作新发行或未公开新版 |
| `feat/community-works-library-20261029` | 2项工具临时/连接元数据 | 内容私有，不计功能 |
| `feat/luniang-3d-20261118` | 6308项素材/工程/说明状态 | 与上轮相同，不凭数量宣布作品完成 |
| `fix/bug051-markdown-reader-naturalpanel-DSH-20261124` | 工作树另留30项历史/备份/契约修改 | #626/#640读取器验证已合入；旧脏内容未自动采用 |

本任务不提交、推送、合并或清理上述开发；实际工作树路径、提交和差异保留在私有审阅证据中。真实模型的整卷质量、真机大请求传输、长期互动与商业表现仍按专项证据验收。

## 2026-11-23 · 容量修正与后续任务

从成功基线 `cafb4359` 核对至 `e91a0955`；初始完整枚举 **138分支、36工作区（含detached）、8个有未提交状态的工作区**，36个head尚非main祖先。逐稳定补丁与文件净差去重，没有按领先提交数宣布新功能。

### 当前开放PR

- [#525](https://github.com/yuanbw2025/storyforge/pull/525)：精确候选对照，性能待验；不是已交付UI。
- [#574](https://github.com/yuanbw2025/storyforge/pull/574)：完整跑团语义意图；已合入#571只保留原答，不重复计为语义闭环。
- [#581](https://github.com/yuanbw2025/storyforge/pull/581)：灵感模板治理基础059-F；仅前置，不宣称完整入口。
合并前复核时，#582 AI小镇与 #583 剧本布局已先后合入，已同步[AI小镇](/features/interactive/ai-town)与[剧本](/features/screenplay)使用说明，不重复计算本地来源。

#567完整词条V2与#578设定单字段已合入，相关旧提取/预算及世界观前置来源不重复算遗漏功能。封面完整runner/UI、未挂载Markdown编辑器、力量契约与精确对照后续仍按各自原分支保留；`fix/ai-capacity-shared-validation-20261122` 等验证变体不算新产品能力。聊天规划无净文件增量。

| 未提交状态分支 | 观察到的范围 | 去重与边界 |
| --- | --- | --- |
| `fix/ai-capacity-prose-20261123` | 23项正文/流式/合同/测试等 | 正文与章后后续，仅观察，未当作B02完成范围 |
| `fix/codex-extraction-frontier-053-20261119` | 9项旧提取UI/契约/测试 | 与已合入V2分别核对，残留未提交内容不自动采用 |
| `feat/codex-extraction-budget-v2-b01-20261121` | 31项合同/预算/手册等 | 旧来源状态保留，不重复计算已合入#567 |
| `feat/history-world-archive-a0-061-20261121` | 30项历史/导出/合同等 | 已合入纯契约不等于完整正式导入写入器 |
| `fix/bug-audit-20261117` | 6项反馈/附件与测试 | 已合入来源补丁去重，保留工作状态 |
| `fix/client-release-4.0.8-20261117` | 5项旧发行工作流/package/说明 | 不将残留当作新发行，正式4.0.8事实见兼容页 |
| `feat/community-works-library-20261029` | 2项工具临时/连接元数据 | 不公开内容、不计功能 |
| `feat/luniang-3d-20261118` | 6308项美术/工程及说明状态 | 私有素材未公开，不凭数量声称验收完成 |

`fix/bug022-screenplay-layout-DSH-20261123` 与 `fix/bug027-town-layout-DSH-20261123` 的布局已分别由 #583/#582 合入主干，不再算未交付。本任务不提交、推送、合并或清理这些开发。

## 2026-11-21 · 合并范围与待完成工作

从成功基线 `1040c4b6` 核对至 `b4f8bff0`，初始完整枚举 **120分支、30工作区（含detached）、7个有未提交状态的工作区**，32个head非main祖先。逐补丁和文件净差去重；快照时仅有 [PR #525](https://github.com/yuanbw2025/storyforge/pull/525)（精确候选对照，性能待验）开放，不由本任务合并。

- 尺寸、自然字段保存、安全Markdown、旧历史生产者、开发工具隐藏、主题等来源分支已有主干稳定补丁等价，不重复当作遗漏功能。聊天规划仍只有历史提交、无净文件增量。`fix/inspiration-template-config-059-20261120` 等非逐补丁等价来源也需结合 #531/#556 实现核对，不按数量认定缺失。
- `feat/worldview-exact-diff-common-main-054-20261120` 与相关精确对照分支仍待 #525；不能把已合并的目标冲突纯契约 #543 当作对照UI交付。`feat/worldview-expansion-contract-a1-20261119`、`feat/power-authoring-contract-048-a1-20261119` 及 `fix/candidate-target-policy-064-20261120` 等本地契约/变体保留待核对。
- `feat/work-cover-035-20261118` 的后续生成/恢复仍未交付；#508仅修复证明/索引及备份基础。`feat/markdown-authoring-prototype-20261118` 仍未挂载完整编辑器；#515仅五个自然字段阅读。`feat/luniang-3d-20261118` 有4项本地提交及6303项未跟踪美术/工程状态，仅观察，不公开私有素材或声称验收通过。

| 未提交状态分支 | 观察范围 | 处理与限制 |
| --- | --- | --- |
| `fix/codex-extraction-frontier-053-20261119` | 9项提取UI/契约/注册与测试 | 未提交，不称已完成提取新协议 |
| `feat/codex-extraction-budget-v2-b01-20261121` | 31项提取预算/合同/手册等 | 未提交，与已合并容量修正去重后待核对 |
| `feat/history-world-archive-a0-061-20261121` | 28项历史/导出/合同及测试 | head已合入纯契约，未提交后续不等于新导入写入器 |
| `fix/bug-audit-20261117` | 6项反馈源码/附件/测试 | 已合入来源补丁去重，未提交状态保留 |
| `fix/client-release-4.0.8-20261117` | 5项旧发行工作流/package/说明 | 正式v4.0.8已发布，这些本地残留不算新发行 |
| `feat/community-works-library-20261029` | 两项工具临时/连接文件 | 不公开内容、不算新功能 |
| `feat/luniang-3d-20261118` | 6303项未跟踪状态 | 只登记范围，未提交、上传或清理 |

#561 的历史作者分区 API 与 #562 的工作区备份根/审阅契约已合入，均是独立底座；完整061 UI/AI及正式导入写入器待后续。本轮没有改动上述开发或作者工作区。

## 2026-11-20 · 反馈进展通知（#541）

已开始实现应用内“我的反馈”：逐条选择跟进、公开处理进展、经核验的修复版本、离线补收和已读。客户端已随 [PR #545](https://github.com/yuanbw2025/storyforge/pull/545) 合入主干，平台已部署并读回验证；正式安装包仍待发行验收。历史未订阅反馈不自动认领，关闭应用时不承诺即时推送。

## 2026-11-19 · 整合去重与未交付开发

从成功基线 `6b8e1e42` 核对至 `a06d83ba`。初始快照完整枚举 **57 分支、22 工作区（含 detached）、5 个有未提交状态的工作区**，15 个 head 尚非 main 祖先，快照时无开放 PR。未因分支数量推断遗漏功能，未提交、推送、合并或清理其他开发。

### 已合并来源的去重

尺寸输入、Markdown 依赖，以及 `fix/bug-audit-20261117`、012反馈、018世界布局、020导入、026跑团布局、034作品库、042模式选中态、039长篇布局等来源分支，与主干存在稳定补丁等价，不能重复计算为未交付功能。聊天规划分支虽有四项历史提交，相对合并基点没有文件净差。实际交付以相应整合 PR 为准，原分支保留。

### 待原作者检查

| 分支/工作区 | 观察范围与状态 | 去重/限制 |
| --- | --- | --- |
| `feat/work-cover-035-20261118` | 本地封面生成/恢复等后续提交，未推送或未合并 | #492 仅封面存储基础已合入；完整 provider、生成及卡片 UI 仍未交付 |
| `feat/markdown-authoring-prototype-20261118` | 未挂载 Markdown 原型及基础读取修正的本地提交 | #489 依赖与 #496 HTML读取已独立合入，不代表完整编辑器已开放 |
| `feat/power-authoring-contract-048-a1-20261119` | 两项本地纯契约/数值校验提交 | 无正式交互交付，不能按标题宣称力量体系重做完成 |
| `feat/luniang-3d-20261118` | 隔离角色原型、美术方向记录；131 项未跟踪素材/工程文件 | 未集成，美术验收拒绝记录保留；不公开私人素材 |
| `fix/world-map-painted-completion` | 10 项未提交地图绘画/媒资及测试文件 | 主干三画风已交付部分不重复计数；额外连续绘画内容仅为观察范围 |
| `fix/bug-audit-20261117` | 6 项未提交反馈组件、截图支持及测试文件 | 已合入 #488 的来源补丁已去重；剩余未提交状态不冒充新功能 |
| `fix/client-release-4.0.8-20261117` | 5 项未提交发行工作流、package/lock 与说明 | 与远端已存在的 v4.0.8 草稿分别核对，不能宣布正式发布 |
| `feat/community-works-library-20261029` | 两项既有工具临时/连接元数据文件未跟踪 | 不作为功能或公开配置，保留原现场 |

以上仅登记观察到的源码、文件与提交，不替原作者证明测试、体验或发行完成。旧日期段落为当时快照。

## 2026-11-17 · 主干修复与本地开发快照

从成功基线 `ec9f8aed` 核对至 `35c38eab`，完整枚举 **7 个本地分支、11 个登记工作区（含 detached）、2 个有未提交状态的工作区**。2 个分支 head 尚非 main 祖先，快照时无开放 PR。登记数量变化不证明历史文件已安全清理；本任务未清理或恢复其他工作区。

| 分支/工作区 | 观察范围与状态 | 去重结论 |
| --- | --- | --- |
| 作者工作区 `fix/bug-audit-20261117` | 本地提交 `4c1d62577`：地理输入法输入保护、产品草稿删除及对应测试/契约；未推送、未合并 | 与 main 没有稳定补丁等价；仅登记源码变更，不宣称验证或交付完成 |
| `fix/client-release-4.0.8-20261117` | 发行工作区有 5 项未提交状态：客户端/升级工作流、package/lock、v4.0.8 说明 | 未提交的发行准备，不是正式版本或额外产品能力 |
| `refactor/chat-content-development-plan-20261030` | 已推送历史规划，head `62015359f` 尚非 main 祖先 | 4 个非 merge 历史提交虽非逐补丁等价，但合并基点至分支没有文件净差，不计缺失功能 |
| `feat/community-works-library-20261029` | 两个既有 `supabase/.temp/` 工具临时/连接元数据文件未跟踪 | 不公开内容、不当作新功能，保留原现场 |
| `feat/workshop-marketplace-20261116` | head 与当前 main 相同，工作区干净 | 分支名称不代表已有工坊新功能 |

[#460](https://github.com/yuanbw2025/storyforge/pull/460) 已合入并完成官网反馈服务交付；[#462](https://github.com/yuanbw2025/storyforge/pull/462)、[#463](https://github.com/yuanbw2025/storyforge/pull/463) 已合入主干。目录授权的原现场与正式客户端仍待验收，旧日期段落保留历史状态。本任务不提交、推送或合并以上本地开发。

## 2026-11-16 · 桌面目录授权补充排查

[#458](https://github.com/yuanbw2025/storyforge/issues/458) 补充了 [#300](https://github.com/yuanbw2025/storyforge/issues/300) 的 v4.0.7 现场：面板会出现，确认后未绑定。已确认桌面权限回调会拒绝文件系统授权，并遗漏受保护目录的应答；修正限定当前可信窗口和作者确认，受保护位置只能重选或取消，不自动写盘、搬移文件或更换存储身份。隔离 Electron 44.10.0 已验证真实目录权限的拒绝/允许，系统确认答案使用合成控制；这不等于原机器的目录面板验收。正式客户端交付和原现场恢复仍待完成，两工单保持开放。

## 2026-11-15 · 发行完成与本地状态复核

从成功基线 `ff30400a` 核对至 `7ccc1d10`，完整枚举 **444 个本地分支、9 个当前登记工作区（含 detached）、1 个有未提交状态的工作区**；236 个分支 head 尚非 main 祖先。全部远程引用已刷新，快照时没有开放 PR。工作区数量是本轮实际登记结果，不推断已不在列表中的历史目录已被安全清理。

- `fix/client-release-407-browser-20261113` 的 `869a9ba7` 已是 main 祖先，也是正式 v4.0.7 标签；`fix/client-release-407-regressions-20261113` 的 `8e823201` 同样已合入。它们是同一发行链上的修订，不计作两套新功能。v4.0.7 已公开，见[版本兼容](/updates/compatibility)。
- `feat/community-works-library-20261029` 所在工作区仅观察到 `supabase/.temp/cli-latest` 与 `supabase/.temp/linked-project.json` 两个未跟踪状态项。它们是工具临时/本机连接元数据，不是新产品功能；文件内容不公开，未提交、上传或清理。
- 27 个唯一未推送非 merge 提交与上轮相同，没有新增未推送开发提交。沿用并复核祖先、文件差异及稳定补丁证据；已有等价补丁不重报，其他历史变体/探针/回执继续保留待作者核对，不当作遗漏功能自动合并。
- 作者主工作区保持原分支和提交，本任务仅在独立文档分支工作。旧日期段落为历史快照，不表示那些合并冲突仍发生于当前登记工作区。

## 2026-11-13 · 当前合并状态与本地保留工作

从上次成功交付的 `66dc20d7` 核对至 `c101170c`，完整枚举 **442 个本地分支、102 个工作区（含 detached）、78 个有工作文件状态的工作区**。236 个分支 head 尚非 main 祖先，包含历史/试验/整合分支，不能直接解释为未交付功能。快照时没有开放 PR。集中修复的实际主干行为已同步各指南，旧日期段落是当时记录，下面的当前状态优先。

### 工作区增量与保留事项

以下只登记观察范围，均未代替作者提交、推送、合并或清理：

| 分支/位置 | 观察到的内容 | 去重与当前状态 |
| --- | --- | --- |
| 作者主工作区 `main` | 本地 `.worktrees/` 子检出和独立质量检查检出目录 | 是其他检出的目录入口，不计新功能 |
| `fix/sfqa-058-chat-frozen-source-plan-standalone` | README、来源/生产与测试等 35 个状态项 | head 已在 main；存在合并中的暂存残留，待原作者检查 |
| `fix/sfqa-077-consistency-evidence-dsh` | 一致性、修订与测试等 21 项，含冲突 | head 已在 main；保留冲突现场，不重算为一份新修复 |
| `fix/sfqa307-import-registry-migration` | 备份校验、表注册与导入测试等 9 项 | head 已在 main；未提交修改仅记录范围 |
| `fix/sfqa-007008-acp-integrate-20261112` | 工作流及继承的源码/测试等 859 项 | head 已在 main；合并暂存不是 859 个新增功能 |
| `fix/sfqa-007008-coverage-audit-20261112` | 工程文档、依赖、检查器等 17 项 | 尚有一个非 main 祖先提交和合并状态，需原作者核对；不处理这些开发内容 |

### 未推送提交的补丁核对

发现 27 个唯一未推送非 merge 提交，其中 **11 个与已核主干提交的稳定补丁完全等价**，不作为遗漏功能。其余 16 个含历史源码整合变体、恢复探针、回归夹具及回执；补丁不相同并不能证明产品能力缺失，按下表保留具体分支/提交，待作者核对。多个分支承载同一提交只列一次。其他工作区沿用既有观察，不重复声称有新增未交付开发。

| 保留分支示例 | 提交 | 状态 |
| --- | --- | --- |
| `fix/sfqa-096-join-gates-witness-20261112` | `0b49904e0` | 本地变体/探针/回执，未推送，待核对；不计作已完成 |
| `fix/sfqa307-harness-world-fixtures-20261113` | `0d24fdd6e` | 与 main 稳定补丁等价 |
| `fix/sfqa307-gateway-paging-20261113` | `16406a3dc` | 与 main 稳定补丁等价 |
| `fix/sfqa-034039-standalone370-acp` | `20f5c8ccc` | 本地变体/探针/回执，未推送，待核对；不计作已完成 |
| `fix/sfqa-backup-lifecycle-final-contract` | `28268294e` | 与 main 稳定补丁等价 |
| `fix/sfqa-096-097-021-integration-with-417` | `28f634aaf` | 本地变体/探针/回执，未推送，待核对；不计作已完成 |
| `fix/quality-037-canon-read-prep-20261031` | `459ff25f0` | 本地变体/探针/回执，未推送，待核对；不计作已完成 |
| `fix/quality-037-canon-read-prep-20261031` | `57acec982` | 本地变体/探针/回执，未推送，待核对；不计作已完成 |
| `fix/sfqa-025-real-decoder-20261113` | `648c49cb4` | 与 main 稳定补丁等价 |
| `fix/quality-002-node-producers-20261031` | `6759f5544` | 本地变体/探针/回执，未推送，待核对；不计作已完成 |
| `fix/quality-002-node-producers-20261031` | `695e38e38` | 本地变体/探针/回执，未推送，待核对；不计作已完成 |
| `fix/sfqa021-world-publish-transaction-20261112` | `72816a85f` | 与 main 稳定补丁等价 |
| `fix/sfqa030-product-foreign-key-evidence-20261113` | `8c30bd0b1` | 与 main 稳定补丁等价 |
| `fix/quality-002-node-producers-20261031` | `9de2e88d7` | 本地变体/探针/回执，未推送，待核对；不计作已完成 |
| `fix/sfqa-096-021-shared-validation-patch` | `a1fe9c023` | 本地变体/探针/回执，未推送，待核对；不计作已完成 |
| `fix/sfqa370-downstream-contracts-20261112` | `aa09d8812` | 与 main 稳定补丁等价 |
| `fix/quality-linked34-runtime-media-red-tests-20261103` | `ab91d556a` | 本地变体/探针/回执，未推送，待核对；不计作已完成 |
| `fix/sfqa-096-097-021-integration-with-417` | `ad7881834` | 与 main 稳定补丁等价 |
| `fix/sfqa370-domain-lifecycle-integration-20261112` | `b4af8f462` | 与 main 稳定补丁等价 |
| `fix/quality-linked34-runtime-media-20261103` | `c0e3eadc5` | 本地变体/探针/回执，未推送，待核对；不计作已完成 |
| `fix/quality-002-node-producers-20261031` | `c884b475b` | 本地变体/探针/回执，未推送，待核对；不计作已完成 |
| `fix/sfqa-010-merged-tree-20261112-independent370` | `cf6c54678` | 本地变体/探针/回执，未推送，待核对；不计作已完成 |
| `fix/quality-002-node-producers-20261031` | `d0bf498dd` | 本地变体/探针/回执，未推送，待核对；不计作已完成 |
| `fix/sfqa307-inventory-boundaries-20261113` | `d767d8467` | 与 main 稳定补丁等价 |
| `fix/quality-002-node-producers-20261031` | `e2c46b906` | 本地变体/探针/回执，未推送，待核对；不计作已完成 |
| `fix/sfqa307-canon-evidence-20261113` | `ea0a44325` | 与 main 稳定补丁等价 |
| `fix/quality-037-history-delete-feedback-20261031` | `ed364a1ad` | 本地变体/探针/回执，未推送，待核对；不计作已完成 |





## 2026-11-11 · 已合并修复与开发增量

从 `834718d1` 核对 main `5420f854`。枚举317个本地分支、89个注册工作区（含detached），285个head尚非main祖先，72个工作区含工作文件状态。#301已合入并承接#240/#275/#245原head，独立章纲审校#303也已合并。旧日期段落保留历史快照。

### 新增或更新的待合并 PR

下表均仍开放、未合并，路径只标识观察到的源码区域。整合继承内容按祖先、相同head和稳定补丁去重，其余开放PR延续上一轮快照。

| PR / head | 观察到的源码区域 |
| --- | --- |
| [#391](https://github.com/yuanbw2025/storyforge/pull/391) · `e038588b` | `src/components/text-game/TextOpenWorldCreatorProductionStart.tsx`, `src/lib/agent/creative-execution.ts` |
| [#390](https://github.com/yuanbw2025/storyforge/pull/390) · `19002292` | `src/components/comic/ComicSource.tsx`, `src/components/geography/LocationTreeMap.tsx` |
| [#389](https://github.com/yuanbw2025/storyforge/pull/389) · `c1775938` | `src/components/editor/ChapterEditor.tsx`, `src/components/editor/ChapterPostAdoptionSettingsPanel.tsx` |
| [#388](https://github.com/yuanbw2025/storyforge/pull/388) · `ecd0ba53` | `scripts/ai-call-meta.mjs`, `scripts/check-ai-entry-registry.mjs` |
| [#387](https://github.com/yuanbw2025/storyforge/pull/387) · `1374cc2f` | `src/components/product/ProductProductionStudio.tsx`, `src/components/product/TextAdventureMediaReview.tsx` |
| [#386](https://github.com/yuanbw2025/storyforge/pull/386) · `cec18d69` | `src/components/system/ImportDocPanel.tsx`, `src/components/system/import/ImportConfirmModal.tsx` |
| [#385](https://github.com/yuanbw2025/storyforge/pull/385) · `5c6b262e` | `src/lib/comic/qa.ts`, `src/lib/comic/release.ts` |
| [#384](https://github.com/yuanbw2025/storyforge/pull/384) · `bd7bdf92` | `src/lib/product-production/scheduler.ts` |
| [#383](https://github.com/yuanbw2025/storyforge/pull/383) · `b706f4f1` | `src/components/editor/ReviewPanel.tsx`, `src/lib/agent/consistency-agent.ts` |
| [#382](https://github.com/yuanbw2025/storyforge/pull/382) · `05860d6e` | `.github/workflows/deploy-docs.yml`, `scripts/deploy/verify-docs-ssh-host-key.mjs` |
| [#381](https://github.com/yuanbw2025/storyforge/pull/381) · `d2843b0e` | `src/lib/product-production/chat-media-tasks.ts`, `src/lib/product-production/chat-situation-tasks.ts` |
| [#380](https://github.com/yuanbw2025/storyforge/pull/380) · `66e08051` | `src/components/facts/FactLibraryPanel.tsx`, `src/lib/consistency/lifecycle-boundary.ts` |
| [#379](https://github.com/yuanbw2025/storyforge/pull/379) · `1cde5ac9` | `scripts/evaluate-narrative-reader-judge-local-codex.mjs`, `scripts/narrative-reader-judge-continuation.mjs` |
| [#378](https://github.com/yuanbw2025/storyforge/pull/378) · `f2ec7acf` | `src/components/comic/ComicSourcePanel.tsx`, `src/components/comic/ComicStudio.tsx` |
| [#377](https://github.com/yuanbw2025/storyforge/pull/377) · `3362bad5` | `src/lib/product/source-contracts.ts` |
| [#376](https://github.com/yuanbw2025/storyforge/pull/376) · `d46eb0c7` | `src/components/text-game/TextOpenWorldCreatorBriefStudio.tsx`, `src/lib/open-world/creator-brief-persistence.ts` |
| [#375](https://github.com/yuanbw2025/storyforge/pull/375) · `dfb6c61b` | `src/lib/salt-ridge/production.ts`, `src/pages/SaltRidgePage.tsx` |
| [#374](https://github.com/yuanbw2025/storyforge/pull/374) · `94e65980` | `src/components/editor/ChapterEditor.tsx`, `src/components/editor/ReconciliationTable.tsx` |
| [#373](https://github.com/yuanbw2025/storyforge/pull/373) · `772584c9` | `src/components/editor/ChapterContextPreview.tsx`, `src/components/editor/ChapterEditor.tsx` |
| [#372](https://github.com/yuanbw2025/storyforge/pull/372) · `32792ad7` | `src/components/text-game/TextOpenWorldCreatorProductionReadiness.tsx`, `src/lib/open-world/creator-brief.ts` |
| [#371](https://github.com/yuanbw2025/storyforge/pull/371) · `46e9ab7f` | `src/components/data/DataManagementPanel.tsx`, `src/components/home/HomeTools.tsx` |
| [#370](https://github.com/yuanbw2025/storyforge/pull/370) · `a1cccb2d` | `src/components/location/LocationPanel.tsx`, `src/components/location/LocationTreeView.tsx` |
| [#369](https://github.com/yuanbw2025/storyforge/pull/369) · `da90513e` | `src/components/node-authoring/NodeAuthoringWorkspace.tsx` |
| [#368](https://github.com/yuanbw2025/storyforge/pull/368) · `544078d4` | `src/components/character-interaction/useChatMedia.ts`, `src/lib/character-interaction/runtime-visuals.ts` |
| [#367](https://github.com/yuanbw2025/storyforge/pull/367) · `a92bec3c` | `src/components/worldview/WorldRulesPanel.tsx`, `src/stores/world-rules.ts` |
| [#366](https://github.com/yuanbw2025/storyforge/pull/366) · `d41da09c` | `src/components/settings/HarnessEvalPanel.tsx`, `src/lib/ai/client.ts` |
| [#365](https://github.com/yuanbw2025/storyforge/pull/365) · `54f04267` | `src/components/outline/OutlinePanel.tsx`, `src/components/outline/OutlineVolumeSidebar.tsx` |
| [#364](https://github.com/yuanbw2025/storyforge/pull/364) · `2a4d6997` | `src/components/text-game/TextOpenWorldScenePanel.tsx`, `src/components/text-game/TextOpenWorldVNextPlayer.tsx` |
| [#363](https://github.com/yuanbw2025/storyforge/pull/363) · `8d6416e6` | `src/components/text-game/TextOpenWorldCreatorBriefStudio.tsx`, `src/lib/open-world/creator-brief.ts` |
| [#362](https://github.com/yuanbw2025/storyforge/pull/362) · `c071628b` | `src/components/text-game/AdventureGamePlayer.tsx`, `src/lib/adventure/harness.ts` |
| [#361](https://github.com/yuanbw2025/storyforge/pull/361) · `0238c7dd` | `src/components/ai-town/Consultation.tsx`, `src/components/avg/Consultation.tsx` |
| [#360](https://github.com/yuanbw2025/storyforge/pull/360) · `27278756` | `src/components/settings/HarnessEvalPanel.tsx`, `src/lib/ai/client.ts` |
| [#359](https://github.com/yuanbw2025/storyforge/pull/359) · `b92975c6` | `src/lib/agent/character-copilot.ts`, `src/lib/agent/character-supplement-copilot.ts` |
| [#358](https://github.com/yuanbw2025/storyforge/pull/358) · `c7229971` | `src/lib/product-production/capabilities.ts`, `src/lib/product-production/production-executor.ts` |
| [#357](https://github.com/yuanbw2025/storyforge/pull/357) · `eefb698e` | `src/lib/agent/run/extraction-adoption.ts`, `src/lib/agent/run/inventory-extraction-durable.ts` |
| [#356](https://github.com/yuanbw2025/storyforge/pull/356) · `90c11cb3` | `src/lib/product/runtime-media-library.ts` |
| [#355](https://github.com/yuanbw2025/storyforge/pull/355) · `5fd27635` | `src/lib/node-authoring/bindings.ts`, `src/lib/node-authoring/chapter-source.ts` |
| [#354](https://github.com/yuanbw2025/storyforge/pull/354) · `1b6fdc02` | `src/lib/open-world/action-executor.ts`, `src/lib/open-world/runtime-intent-recovery.ts` |
| [#353](https://github.com/yuanbw2025/storyforge/pull/353) · `860a7ab6` | `src/components/agent/useMasterCopilot.ts`, `src/components/worldview/WorldviewAgentControls.tsx` |
| [#352](https://github.com/yuanbw2025/storyforge/pull/352) · `6aa9ada8` | `src/components/editor/EntityRenamePanel.tsx`, `src/lib/editor/entity-rename.ts` |
| [#351](https://github.com/yuanbw2025/storyforge/pull/351) · `eebed79b` | `src/components/ai-town/Consultation.tsx`, `src/components/avg/Consultation.tsx` |
| [#350](https://github.com/yuanbw2025/storyforge/pull/350) · `6c480363` | `src/components/facts/FactLibraryPanel.tsx`, `src/lib/consistency/lifecycle-boundary.ts` |
| [#349](https://github.com/yuanbw2025/storyforge/pull/349) · `81cf761f` | `src/components/location/LocationPanel.tsx`, `src/components/location/LocationTreeView.tsx` |
| [#348](https://github.com/yuanbw2025/storyforge/pull/348) · `d618de1f` | `docs/ENGINEERING-QUALITY-STANDARD.md`, `package-lock.json` |
| [#347](https://github.com/yuanbw2025/storyforge/pull/347) · `0e59e8f9` | `src/components/ai-town/Consultation.tsx`, `src/components/avg/Consultation.tsx` |
| [#346](https://github.com/yuanbw2025/storyforge/pull/346) · `1b4daada` | `src/lib/agent/orchestrator.ts` |
| [#345](https://github.com/yuanbw2025/storyforge/pull/345) · `0e22b609` | `src/components/comic/ComicStudio.tsx`, `src/components/comic/ComicVisualPanel.tsx` |
| [#344](https://github.com/yuanbw2025/storyforge/pull/344) · `84dd2c81` | `docs/ENGINEERING-QUALITY-STANDARD.md`, `scripts/quality/critical-coverage-scopes.json` |
| [#343](https://github.com/yuanbw2025/storyforge/pull/343) · `59e39ba1` | `scripts/avg-local-foreground/README.md`, `scripts/avg-local-foreground/runtime_guard.py` |
| [#342](https://github.com/yuanbw2025/storyforge/pull/342) · `2ac13a9e` | `src/lib/aphelion/scene.ts`, `src/lib/tidemark/scene.ts` |
| [#341](https://github.com/yuanbw2025/storyforge/pull/341) · `2801f1bc` | `src/lib/adventure/runtime.ts`, `src/lib/product-production/preview-manifest.ts` |
| [#340](https://github.com/yuanbw2025/storyforge/pull/340) · `63e283b8` | `src/components/settings/AIConfigPanel.tsx`, `src/lib/ai/model-list.ts` |
| [#339](https://github.com/yuanbw2025/storyforge/pull/339) · `85f9dbbd` | `docs/AI-FUNCTIONS-MANUAL.generated.md`, `scripts/ai-manual-context-sources.mjs` |
| [#338](https://github.com/yuanbw2025/storyforge/pull/338) · `56de9ba8` | `src/components/community/CommunityReviewPanel.tsx`, `src/components/community/CommunitySafetyPanel.tsx` |
| [#337](https://github.com/yuanbw2025/storyforge/pull/337) · `7d65daa9` | `src/components/text-game/AvgGamePlayer.tsx` |
| [#336](https://github.com/yuanbw2025/storyforge/pull/336) · `4c8f7520` | `src/components/character/CharacterDetailCard.tsx`, `src/components/character/CharacterStatusPanel.tsx` |
| [#335](https://github.com/yuanbw2025/storyforge/pull/335) · `aeda7d16` | `src/components/settings/CreativeReliabilityEvalPanel.tsx`, `src/components/settings/H86StoryArcEvalPanel.tsx` |
| [#334](https://github.com/yuanbw2025/storyforge/pull/334) · `a118cc01` | `src/lib/product-production/original-response-author-source.ts`, `src/lib/product-production/original-response-booking.ts` |
| [#333](https://github.com/yuanbw2025/storyforge/pull/333) · `29ba9061` | `src/components/ai-town/Consultation.tsx`, `src/components/avg/Consultation.tsx` |
| [#332](https://github.com/yuanbw2025/storyforge/pull/332) · `c1994b1e` | `src/components/geography/GeographyPanel.tsx`, `src/components/world-group/ScopedWorldAuthoringBoundary.tsx` |
| [#331](https://github.com/yuanbw2025/storyforge/pull/331) · `9f93e983` | `src/components/outline/DetailedOutlinePanel.tsx`, `src/lib/agent/run/detailed-outline-batch-durable.ts` |
| [#330](https://github.com/yuanbw2025/storyforge/pull/330) · `e15540e9` | `src/lib/memory/workspace-projection.ts`, `src/lib/types/memory-engineering.ts` |
| [#329](https://github.com/yuanbw2025/storyforge/pull/329) · `12b3096c` | `src/components/location/LocationPanel.tsx`, `src/components/location/LocationTreeView.tsx` |
| [#328](https://github.com/yuanbw2025/storyforge/pull/328) · `fe69aa11` | `src/App.tsx`, `src/components/data/DataManagementPanel.tsx` |
| [#327](https://github.com/yuanbw2025/storyforge/pull/327) · `848c637c` | `src/components/product/WorldSharingPanel.tsx`, `src/lib/db/ensure-schema.ts` |
| [#326](https://github.com/yuanbw2025/storyforge/pull/326) · `9baf6e83` | `src/components/ttrpg/TtrpgRuntimeMediaPanel.tsx`, `src/lib/open-world/checkpoints.ts` |
| [#325](https://github.com/yuanbw2025/storyforge/pull/325) · `f84f28b3` | `src/components/product/WorldSharingPanel.tsx`, `src/lib/editor/find-replace.ts` |
| [#324](https://github.com/yuanbw2025/storyforge/pull/324) · `fdc4a38c` | `src/lib/extensions/domain.ts`, `src/lib/types/world-ownership.ts` |
| [#323](https://github.com/yuanbw2025/storyforge/pull/323) · `c10f3791` | `src/components/outline/OutlinePanel.tsx`, `src/components/outline/OutlineVolumeSidebar.tsx` |
| [#322](https://github.com/yuanbw2025/storyforge/pull/322) · `43c622ae` | `src/lib/product-production/media-blob-store.ts` |
| [#321](https://github.com/yuanbw2025/storyforge/pull/321) · `5ded129f` | `src/components/ttrpg/TtrpgRuntimeMediaPanel.tsx`, `src/lib/open-world/checkpoints.ts` |
| [#320](https://github.com/yuanbw2025/storyforge/pull/320) · `fd8c3052` | `src/lib/product-production/artifact-store.ts`, `src/lib/product-production/contracts.ts` |
| [#319](https://github.com/yuanbw2025/storyforge/pull/319) · `51ae322a` | `CLAUDE.md`, `docs/ARCHITECTURE.md` |
| [#318](https://github.com/yuanbw2025/storyforge/pull/318) · `39fe5b69` | `src/lib/editor/find-replace.ts` |
| [#317](https://github.com/yuanbw2025/storyforge/pull/317) · `03d235e5` | `src/lib/screenplay/renderers.ts` |
| [#316](https://github.com/yuanbw2025/storyforge/pull/316) · `0b79f7b2` | `src/lib/open-world/checkpoints.ts`, `src/lib/product/runtime-branch-lineage.ts` |
| [#315](https://github.com/yuanbw2025/storyforge/pull/315) · `dabb50eb` | `src/lib/open-world/player-preferences.ts` |
| [#314](https://github.com/yuanbw2025/storyforge/pull/314) · `ecc99701` | `src/components/editor/ChapterEditor.tsx`, `src/hooks/useAIStream.ts` |
| [#313](https://github.com/yuanbw2025/storyforge/pull/313) · `20f8fa0a` | `src/lib/commercial/authority.ts`, `src/lib/community/commercial-release-policy.ts` |
| [#312](https://github.com/yuanbw2025/storyforge/pull/312) · `9dbf6ad2` | `src/lib/motion-drama/contracts.ts`, `src/lib/motion-drama/delivery.ts` |
| [#311](https://github.com/yuanbw2025/storyforge/pull/311) · `5703deea` | `.github/workflows/traffic-archive.yml`, `data/traffic/README.md` |
| [#310](https://github.com/yuanbw2025/storyforge/pull/310) · `a1c42b7e` | `src/lib/context-gateway/canon-provider.ts` |
| [#309](https://github.com/yuanbw2025/storyforge/pull/309) · `765a4906` | `src/lib/open-world/runtime-ai-context-provider.ts`, `src/lib/registry/assemble-context.ts` |
| [#308](https://github.com/yuanbw2025/storyforge/pull/308) · `8371513e` | `src/lib/open-world/creator-artifact-edit-dispatch.ts`, `src/lib/open-world/creator-artifact-edit.ts` |
| [#307](https://github.com/yuanbw2025/storyforge/pull/307) · `d4d42acf` | `src/components/ai-town/Consultation.tsx`, `src/components/avg/Consultation.tsx` |
| [#306](https://github.com/yuanbw2025/storyforge/pull/306) · `8103cc53` | `src/components/comic/ComicSourcePanel.tsx`, `src/lib/comic/production.ts` |
| [#305](https://github.com/yuanbw2025/storyforge/pull/305) · `0bef1578` | `src/components/product/WorldSharingPanel.tsx`, `src/lib/world-engine/world-package.ts` |
| [#304](https://github.com/yuanbw2025/storyforge/pull/304) · `23a32a5a` | `src/lib/export/backup-trust.ts`, `src/lib/export/portable-table-structure.ts` |
| [#302](https://github.com/yuanbw2025/storyforge/pull/302) · `57945be8` | `src/lib/editor/find-replace.ts` |
| [#295](https://github.com/yuanbw2025/storyforge/pull/295) · `5145a169` | `src/App.tsx`, `src/components/agent/useMasterCopilot.ts` |

### 未提交观察的变化

- `quality-secondline-closeout-20261111` · `fix/quality021-purpose-on-foundation-20261111` · 49 项工作/暂存条目 · `src/components/product/ProductProductionStudio.tsx`, `src/components/text-game/TextOpenWorldCreatorStudio.tsx`, `src/components/ttrpg/AuthorProposal.tsx`
- `quality028032021-final-20261104` · `fix/quality-shared-regression-closure-20261104` · 1 项工作/暂存条目 · `tests/e2e/quality004-product-entry-admission.spec.ts`
- `quality098099-split-20261111` · `fix/quality129-independent-20261111` · 19 项工作/暂存条目 · `docs/AI-FUNCTIONS-MANUAL.generated.md`, `docs/ARCHITECTURE.md`, `docs/DATA-GOVERNANCE.md`

此前11个唯一未推送非合并提交保留本地差异，新观察的3个未推送提交仅为合并历史。其它工作文件条目延续上轮登记范围。完整分支/工作区路径、差异和祖先证明保留私有证据，文件观察不作为产品完成验收。

## 2026-11-10 · 当前整合核对

从成功基线 `79c022c5` 核对 main `1304d29a`。枚举220个本地分支、79个注册工作区（含 detached），193个head尚非main祖先。#255/#256已合并，承接#250～#254及其原head，社区#234也已合入。旧日期正文保留当时快照。

### 待合并 PR

| PR / head | 负责人记录的范围 |
| --- | --- |
| [#295](https://github.com/yuanbw2025/storyforge/pull/295) · `4c5ace3f` | test(avg): 恢复真实作者来源后验证声音继承修订 |
| [#294](https://github.com/yuanbw2025/storyforge/pull/294) · `855f10ca` | fix(quality): 补齐开发依赖审计与关键业务覆盖率门 |
| [#293](https://github.com/yuanbw2025/storyforge/pull/293) · `e5bed6db` | fix(quality): 收口来源用途、失败恢复与维护热点 |
| [#292](https://github.com/yuanbw2025/storyforge/pull/292) · `972f1d65` | fix: repair seven data and authoring audit findings |
| [#291](https://github.com/yuanbw2025/storyforge/pull/291) · `870c9498` | fix(quality): preserve import, adoption recovery and frozen product sources |
| [#290](https://github.com/yuanbw2025/storyforge/pull/290) · `1d2e0b9f` | fix: close five node and world production audit findings |
| [#289](https://github.com/yuanbw2025/storyforge/pull/289) · `cc6329d7` | fix(quality): reconcile saves, runtime media and evaluation evidence (081/082/083/120/137) |
| [#288](https://github.com/yuanbw2025/storyforge/pull/288) · `5a394e51` | fix(quality): preserve runtime owners and AVG assembly compatibility |
| [#287](https://github.com/yuanbw2025/storyforge/pull/287) · `0ecb3dc2` | fix: retain production charges and pause stale agent recovery |
| [#286](https://github.com/yuanbw2025/storyforge/pull/286) · `41786f24` | fix(quality): bind runtime reads and adopt only visible saved candidates |
| [#285](https://github.com/yuanbw2025/storyforge/pull/285) · `2ed4a7bc` | fix(quality): preserve active eval workspaces and checkpoint branches |
| [#284](https://github.com/yuanbw2025/storyforge/pull/284) · `ccef5349` | fix: integrate nine reviewed authoring and runtime quality corrections |
| [#283](https://github.com/yuanbw2025/storyforge/pull/283) · `c4e1362f` | fix: 对齐文字冒险骰式准入并修复 Canon 目录并发失效 |
| [#282](https://github.com/yuanbw2025/storyforge/pull/282) · `cf23f644` | fix: preserve adventure scene speed at low frame rates (SFQA-128) |
| [#281](https://github.com/yuanbw2025/storyforge/pull/281) · `03c14ab3` | fix(backup): show automatic snapshot failures and preserve recovery |
| [#280](https://github.com/yuanbw2025/storyforge/pull/280) · `8cb0aee3` | fix(media): restore verified OPFS assets after transient read failures |
| [#279](https://github.com/yuanbw2025/storyforge/pull/279) · `15be60a5` | fix: 校验备份字段并提供损坏地点标签的显式修复（SFQA-129） |
| [#278](https://github.com/yuanbw2025/storyforge/pull/278) · `b3676c67` | fix(audit): restore author recovery, sparse backups and complete CI validation |
| [#277](https://github.com/yuanbw2025/storyforge/pull/277) · `b3cbb470` | fix(settings): 隔离模型列表异步响应归属（SFQA-103） |
| [#276](https://github.com/yuanbw2025/storyforge/pull/276) · `2f843cab` | fix(SFQA-142): preserve stream usage and prose recovery receipts |
| [#275](https://github.com/yuanbw2025/storyforge/pull/275) · `6f1acb8a` | fix(desktop): 修复自定义中转模型、聊天与嵌入的 CORS 阻断 |
| [#274](https://github.com/yuanbw2025/storyforge/pull/274) · `5cb30f87` | fix: 保留 Fountain 导出的中文对白与字面文本（SFQA-029） |
| [#273](https://github.com/yuanbw2025/storyforge/pull/273) · `4613d54a` | fix: 让产品成熟度贯通实际入口与正式写入（SFQA-004） |
| [#272](https://github.com/yuanbw2025/storyforge/pull/272) · `3806ee8f` | fix(comic): 固定视觉主体身份并撤销过期视觉复核 |
| [#271](https://github.com/yuanbw2025/storyforge/pull/271) · `bbc9192d` | fix: 收口累计质量整改的备份恢复、旧版兼容与验收阻塞 |
| [#270](https://github.com/yuanbw2025/storyforge/pull/270) · `4f8fd009` | fix(world): preserve verified source wire receipts and exact D binding |
| [#269](https://github.com/yuanbw2025/storyforge/pull/269) · `1172b155` | fix(ttrpg): expose busy navigation until save acknowledgement |
| [#268](https://github.com/yuanbw2025/storyforge/pull/268) · `9212302c` | fix(distribution): 锁定Android发行源码与升级实测APK（v4.0.6候选） |
| [#267](https://github.com/yuanbw2025/storyforge/pull/267) · `b1af4dea` | fix: 冻结提供方路由并修复运行媒资并发（SFQA-050/056） |
| [#265](https://github.com/yuanbw2025/storyforge/pull/265) · `5fa88fb3` | fix(production): 外发前核对冻结供应商与配置（SFQA-050） |
| [#264](https://github.com/yuanbw2025/storyforge/pull/264) · `bd75de32` | fix(quality): preserve runtime recovery, content identity and AVG reading delay |
| [#259](https://github.com/yuanbw2025/storyforge/pull/259) · `d3426692` | refactor(world): 添加便携来源声明基础（SFQA-021 F1） |
| [#258](https://github.com/yuanbw2025/storyforge/pull/258) · `3ac7ef74` | fix: 恢复映射命令的原始授权与中断结算（SFQA-072） |
| [#257](https://github.com/yuanbw2025/storyforge/pull/257) · `26ece3ba` | fix(quality): 集成27项整改并验证跨作用域恢复 |
| [#245](https://github.com/yuanbw2025/storyforge/pull/245) · `1258a5c1` | fix(ttrpg): 避免无存档时空选择反复更新导致React185 |
| [#244](https://github.com/yuanbw2025/storyforge/pull/244) · `eec8ad5e` | fix(ai): 新建豆包配置采用当前LTS并补官方退役提示 |
| [#240](https://github.com/yuanbw2025/storyforge/pull/240) · `55485908` | fix: 交付批量细纲确认、豆包型号与备份引用保护 |
| [#238](https://github.com/yuanbw2025/storyforge/pull/238) · `4d295c81` | docs(chat): 以完整故事质量重写内容生产与回合计划 |
| [#236](https://github.com/yuanbw2025/storyforge/pull/236) · `5b52b35f` | fix(quality): 修复手稿生命周期、生成恢复、来源准入与安全边界 |
| [#235](https://github.com/yuanbw2025/storyforge/pull/235) · `3a5b3722` | docs(quality): audit baseline, world-source rule and staged remediation |
| [#233](https://github.com/yuanbw2025/storyforge/pull/233) · `ca120a73` | fix(backup): preserve history-bound outline and chapter targets (#179) |

后续质量PR继承前序修复。相同head、祖先topic和仅合并历史已按私有审计去重。11个唯一未推送非合并提交在本轮获取的origin比较集合中未命中等价补丁，保留各自本地差异，由原负责人继续交付。

### 未提交工作区

- `ed9f` · `feat/community-works-library-20261029` — 2 项观察到的工作/暂存条目 · 本地CLI元数据
- `quality-002-semantic-raw` · `fix/quality-002-longform-semantic-raw-20261102` — 5 项观察到的工作/暂存条目 · `src/lib/agent/prose-semantic-review.ts`, `src/lib/agent/run/prose-generation-durable.ts`
- `quality-audit-baseline` · `fix/quality011-home-results-20261104` — 7 项观察到的工作/暂存条目 · `src/components/editor/ChapterEditor.tsx`, `src/components/ttrpg/TtrpgCampaignGuide.tsx`
- `quality-audit-plan` · `fix/quality-036-brief-atomic-20261102` — 26 项观察到的工作/暂存条目 · `src/components/editor/ChapterEditor.tsx`, `src/components/editor/ChapterEditorToolbar.tsx`
- `quality-ci-complete-coverage-20261103` · `fix/quality-node-admission-scope-20261103` — 2 项观察到的工作/暂存条目 · `src/lib/node-authoring/executor.ts`, `tests/regression/R-SFQA-node-admission-transaction.test.ts`
- `quality-ci278-catalog-consistency-20261104` · `fix/quality-ci278-catalog-consistency-20261104` — 4 项观察到的工作/暂存条目 · `src/lib/context-gateway/canon-provider.ts`, `src/lib/context-gateway/provider-cache.ts`
- `quality-ci278-third-shard-20261104` · `fix/quality-ci278-third-shard-20261104` — 4 项观察到的工作/暂存条目 · `tests/helpers/sfqa105-creator-source-refs.ts`, `tests/regression/R-SFQA004-product-entry-admission.test.tsx`
- `quality-client-round1` · `fix/quality-048-original-counterfactual-20261031` — 1 项观察到的工作/暂存条目 · `tests/regression/R-SFQA048-foreshadow-delete-refs.test.ts`
- `quality-context-round1` · `fix/quality085-memory-session-guard-20261104` — 4 项观察到的工作/暂存条目 · `src/components/text-game/TextOpenWorldScenePanel.tsx`, `src/components/text-game/TextOpenWorldVNextPlayer.tsx`
- `quality-data-round1` · `fix/quality-037-canon-read-prep-20261031` — 6 项观察到的工作/暂存条目 · `scripts/check-architecture.mjs`, `src/lib/context-gateway/canon-provider.ts`
- `quality-extra-data9-20261102` · `fix/quality257-memory-roundtrip-20261103` — 2 项观察到的工作/暂存条目 · `src/lib/export/registry-import.ts`, `tests/regression/R-MEMORY-CLOSE3-longform-acceptance.test.ts`
- `quality-extra-runtime9-20261102` · `fix/quality257-canon-compat-20261103` — 3 项观察到的工作/暂存条目 · `src/lib/agent/run/narrative-annotation-durable.ts`, `tests/regression/R-NW-1C-target-state.test.ts`
- `quality-extra-web8-20261102` · `fix/quality143-auto-backup-status-20261103` — 10 项观察到的工作/暂存条目 · `docs/ARCHITECTURE.md`, `docs/DATA-GOVERNANCE.md`
- `quality-game-controls-20261103` · `fix/quality128-direct-movement-20261103` — 4 项观察到的工作/暂存条目 · `src/lib/aphelion/scene.ts`, `src/lib/tidemark/scene.ts`
- `quality-independent79-20261102` · `fix/quality141-context-manual-20261103` — 7 项观察到的工作/暂存条目 · `docs/AI-FUNCTIONS-MANUAL.generated.md`, `scripts/ai-manual-context-sources.mjs`
- `quality-intent-round1` · `fix/quality-002-node-producers-20261031` — 20 项观察到的工作/暂存条目 · `docs/AI-FUNCTIONS-MANUAL.generated.md`, `docs/ARCHITECTURE.md`
- `quality-linked34-20261102` · `fix/quality-world-source-library-ui-20261103` — 5 项观察到的工作/暂存条目 · `docs/ARCHITECTURE.md`, `docs/products/WORLD-ENGINE.md`
- `quality-main-docs-delta-20261103` · `fix/quality257-browser-causality-20261103` — 2 项观察到的工作/暂存条目 · `tests/e2e/core-workflow.spec.ts`, `tests/e2e/longform-chapter-review.spec.ts`
- `quality-next-three-20261104` · `fix/quality044-attempt-recovery-20261104` — 27 项观察到的工作/暂存条目 · `docs/DATA-GOVERNANCE.md`, `src/components/data/DataManagementPanel.tsx`
- `quality-node002-delivery` · `fix/quality-002-node-delivery-20261102` — 46 项观察到的工作/暂存条目 · `scripts/ai-call-meta.mjs`, `scripts/check-ai-entry-registry.mjs`
- `quality-round1-integration` · `fix/quality002-runtime-raw-evidence-20261102` — 8 项观察到的工作/暂存条目 · `src/lib/adventure/harness.ts`, `src/lib/agent/run/creation-response-evidence.ts`
- `quality-studio005-20261031` · `fix/quality144-tooling-gates-20261102` — 10 项观察到的工作/暂存条目 · `docs/ENGINEERING-QUALITY-STANDARD.md`, `package-lock.json`
- `quality002-master-raw` · `fix/quality002-master-raw-20261102` — 7 项观察到的工作/暂存条目 · `src/lib/agent/detailed-outline-authoring.ts`, `src/lib/agent/orchestrator.ts`
- `quality021-world-source-library-20261104` · `fix/quality021-purpose-admission-20261104` — 50 项观察到的工作/暂存条目 · `docs/AI-FUNCTIONS-MANUAL.generated.md`, `docs/products/WORLD-ENGINE.md`
- `quality022-author-confirmed-import-20261104` · `fix/quality022-author-confirmed-import-20261104` — 35 项观察到的工作/暂存条目 · `docs/AI-FUNCTIONS-MANUAL.generated.md`, `scripts/check-ai-entry-registry.mjs`
- `quality022-durable-import-candidate-20261104` · `fix/quality022-durable-import-candidate-20261104` — 25 项观察到的工作/暂存条目 · `docs/AI-FUNCTIONS-MANUAL.generated.md`, `scripts/check-ai-entry-registry.mjs`
- `quality022-final-dispatch-r6` · `fix/quality022-final-dispatch-r6` — 27 项观察到的工作/暂存条目 · `docs/AI-FUNCTIONS-MANUAL.generated.md`, `scripts/check-ai-entry-registry.mjs`
- `quality022-full-source-admission-r8` · `fix/quality022-full-source-admission-r8` — 18 项观察到的工作/暂存条目 · `src/components/system/ImportDocPanel.tsx`, `src/components/system/import/ImportConfirmModal.tsx`
- `quality022-legacy-import-admission-20261104` · `fix/quality022-legacy-import-admission-20261104` — 18 项观察到的工作/暂存条目 · `src/components/system/ImportDocPanel.tsx`, `src/components/system/import/ImportConfirmModal.tsx`
- `quality022-reference-start-r2` · `fix/quality044-reference-attempt-20261104` — 41 项观察到的工作/暂存条目 · `docs/AI-FUNCTIONS-MANUAL.generated.md`, `scripts/check-ai-entry-registry.mjs`
- `quality028-ttrpg-continuation-20261104` · `fix/quality028-ttrpg-continuation-20261104` — 2 项观察到的工作/暂存条目 · `src/lib/product/runtime-instances.ts`, `tests/regression/R-SFQA028-ttrpg-continuation-group.test.ts`
- `quality028032021-final-20261104` · `fix/quality-shared-regression-closure-20261104` — 9 项观察到的工作/暂存条目 · `tests/registry/ai-manual.test.ts`, `tests/regression/R-CHAT-01-role-profile.test.ts`
- `quality030-portable-required-refs-20261104` · `fix/quality007-dev-dependency-report-20261104` — 32 项观察到的工作/暂存条目 · `scripts/ai-call-meta.mjs`, `scripts/check-ai-entry-registry.mjs`
- `quality031-runtime-branch-atomic-20261103` · `fix/quality066-detail-parser-consistency-20261103` — 2 项观察到的工作/暂存条目 · `src/lib/agent/orchestrator.ts`, `tests/regression/R-SFQA066-detail-parser-consistency.test.ts`
- `quality032-runtime-event-boundary-20261104` · `fix/quality032-runtime-event-boundary-20261104` — 2 项观察到的工作/暂存条目 · `src/lib/product/runtime-core.ts`, `tests/regression/R-SFQA032-runtime-event-boundary.test.ts`
- `quality033-traffic-assets-20261104` · `fix/quality133-docs-host-pin-20261104` — 8 项观察到的工作/暂存条目 · `.github/workflows/deploy-docs.yml`, `.github/workflows/traffic-archive.yml`
- `quality034039-comic-visual-20261103` · `fix/quality136-context-preview-20261103` — 5 项观察到的工作/暂存条目 · `src/components/editor/ChapterContextPreview.tsx`, `src/components/editor/ChapterEditor.tsx`
- `quality040-045-067-final-20261104` · `fix/quality018-source-plan-conditional-20261104` — 2 项观察到的工作/暂存条目 · `src/lib/product/source-contracts.ts`, `tests/regression/R-SFQA018-source-plan-conditional.test.ts`
- `quality040045-atomic-budget-seal-20261104` · `fix/quality040045-atomic-budget-seal-20261104` — 6 项观察到的工作/暂存条目 · `src/lib/product-production/artifact-store.ts`, `src/lib/product-production/contracts.ts`
- `quality040045-production-budget-ledger-20261104` · `fix/quality040045-production-budget-ledger-20261104` — 5 项观察到的工作/暂存条目 · `src/lib/product-production/artifact-store.ts`, `src/lib/product-production/contracts.ts`
- `quality041-118-final-20261104` · `fix/quality058-chat-frozen-plan-20261104` — 4 项观察到的工作/暂存条目 · `src/lib/product-production/chat-media-tasks.ts`, `src/lib/product-production/chat-situation-tasks.ts`
- `quality041-runtime-context-scope-20261104` · `fix/quality041-runtime-context-scope-20261104` — 4 项观察到的工作/暂存条目 · `src/lib/open-world/runtime-ai-context-provider.ts`, `src/lib/registry/assemble-context.ts`
- `quality051-node-resume-freshness-20261104` · `fix/quality051-node-resume-freshness-20261104` — 26 项观察到的工作/暂存条目 · `src/lib/agent/character-copilot.ts`, `src/lib/agent/character-supplement-copilot.ts`
- `quality052-node-source-fingerprint-20261104` · `fix/quality052-node-source-fingerprint-20261104` — 5 项观察到的工作/暂存条目 · `src/lib/node-authoring/bindings.ts`, `src/lib/node-authoring/domain-execution.ts`
- `quality064-adoption-recovery-stale-20261104` · `fix/quality064-adoption-recovery-stale-20261104` — 9 项观察到的工作/暂存条目 · `docs/AI-FUNCTIONS-MANUAL.generated.md`, `src/lib/agent/character-revision-copilot.ts`
- `quality065-chat-visual-recovery-20261104` · `fix/quality065-chat-visual-recovery-20261104` — 4 项观察到的工作/暂存条目 · `src/components/character-interaction/useChatMedia.ts`, `src/lib/character-interaction/runtime-visuals.ts`
- `quality067-master-stale-policy-20261104` · `fix/quality067-master-stale-policy-20261104` — 3 项观察到的工作/暂存条目 · `src/lib/agent/run/master-adoption.ts`, `src/lib/agent/run/master-durable.ts`
- `quality068-character-cold-cas-20261104` · `fix/quality068-character-cold-cas-20261104` — 3 项观察到的工作/暂存条目 · `src/lib/agent/orchestrator.ts`, `tests/regression/R-SFQA066-detail-parser-consistency.test.ts`
- `quality069-parent-timeline-branch-20261104` · `fix/quality069-parent-timeline-branch-20261104` — 2 项观察到的工作/暂存条目 · `src/lib/open-world/checkpoints.ts`, `tests/regression/R-SFQA069-parent-timeline-branch.test.ts`
- `quality081-chapter-reconciliation-20261104` · `fix/quality081-chapter-reconciliation-20261104` — 6 项观察到的工作/暂存条目 · `src/components/editor/ChapterEditor.tsx`, `src/components/editor/ReconciliationTable.tsx`
- `quality082083-cut-history-r10-20261104` · `fix/quality082083-cut-history-r10-20261104` — 11 项观察到的工作/暂存条目 · `src/components/ttrpg/TtrpgRuntimeMediaPanel.tsx`, `src/lib/product/runtime-core.ts`
- `quality082083-late-fee-cut-r11-20261104` · `fix/quality082083-late-fee-cut-r11-20261104` — 11 项观察到的工作/暂存条目 · `src/components/ttrpg/TtrpgRuntimeMediaPanel.tsx`, `src/lib/product/runtime-core.ts`
- `quality082083-runtime-media-attempts-20261104` · `fix/quality082083-runtime-media-attempts-20261104` — 11 项观察到的工作/暂存条目 · `src/components/ttrpg/TtrpgRuntimeMediaPanel.tsx`, `src/lib/product/runtime-core.ts`
- `quality084-dialogue-window-20261104` · `fix/quality084-dialogue-window-20261104` — 7 项观察到的工作/暂存条目 · `src/components/text-game/TextOpenWorldScenePanel.tsx`, `src/lib/open-world/runtime-ai-contract.ts`
- `quality089-creator-consultation-usage-20261104` · `fix/quality089-creator-consultation-usage-20261104` — 4 项观察到的工作/暂存条目 · `src/components/text-game/TextOpenWorldCreatorProductionReadiness.tsx`, `src/lib/open-world/creator-brief.ts`
- `quality096-creator-protagonist-handoff-20261104` · `fix/quality096-creator-protagonist-handoff-20261104` — 13 项观察到的工作/暂存条目 · `src/components/text-game/TextOpenWorldCreatorBriefStudio.tsx`, `src/lib/open-world/creator-brief-persistence.ts`
- `quality096-creator-scheduler-admission-r10-20261104` · `fix/quality096-creator-scheduler-admission-r10-20261104` — 16 项观察到的工作/暂存条目 · `src/components/text-game/TextOpenWorldCreatorBriefStudio.tsx`, `src/lib/open-world/creator-brief-persistence.ts`
- `quality096-historical-start-proof-20261104` · `fix/quality096-historical-start-proof-20261104` — 1 项观察到的工作/暂存条目 · `tests/regression/R-SFQA096-historical-proof-only.test.ts`
- `quality103-ai-config-20261103` · `fix/quality129-missing-location-tags-probe-20261103` — 11 项观察到的工作/暂存条目 · `src/components/location/LocationPanel.tsx`, `src/components/location/LocationTreeView.tsx`
- `quality109-adventure-dice-20261103` · `fix/quality109-adventure-dice-admission-20261103` — 7 项观察到的工作/暂存条目 · `src/lib/adventure/runtime.ts`, `src/lib/product-production/preview-manifest.ts`
- `quality111-eval-cleanup-ownership-20261104` · `fix/quality111-eval-cleanup-ownership-20261104` — 18 项观察到的工作/暂存条目 · `src/components/settings/CreativeReliabilityEvalPanel.tsx`, `src/components/settings/H86StoryArcEvalPanel.tsx`
- `quality116-intent-session-guard-20261104` · `fix/quality116-intent-session-guard-20261104` — 6 项观察到的工作/暂存条目 · `docs/products/TEXT-ADVENTURE.md`, `src/components/text-game/AdventureGamePlayer.tsx`
- `quality118-visible-candidate-draft-20261104` · `fix/quality118-visible-candidate-draft-20261104` — 6 项观察到的工作/暂存条目 · `src/components/agent/useMasterCopilot.ts`, `src/components/worldview/WorldviewAgentControls.tsx`
- `quality120-h4-usage-provenance-20261104` · `fix/quality120-h4-usage-provenance-20261104` — 13 项观察到的工作/暂存条目 · `src/components/settings/HarnessEvalPanel.tsx`, `src/lib/ai/client.ts`
- `quality123-community-request-intents-20261104` · `fix/quality123-community-request-intents-20261104` — 8 项观察到的工作/暂存条目 · `src/components/community/CommunityReviewPanel.tsx`, `src/components/community/CommunitySafetyPanel.tsx`
- `quality129-backup-field-shapes-20261103` · `fix/quality131-svg-preview-isolation-20261103` — 4 项观察到的工作/暂存条目 · `src/components/geography/GeographyPanel.tsx`, `tests/e2e/quality131-svg-preview-isolation.spec.ts`
- `quality132-salt-ridge-resource-hashes-20261104` · `fix/quality132-salt-ridge-resource-hashes-20261104` — 5 项观察到的工作/暂存条目 · `src/lib/salt-ridge/production.ts`, `src/pages/SaltRidgePage.tsx`
- `quality135-sam-source-20261104` · `fix/quality135-sam-source-20261104` — 5 项观察到的工作/暂存条目 · `scripts/avg-local-foreground/README.md`, `scripts/avg-local-foreground/server.py`
- `quality137-judge-continuation-20261104` · `fix/quality137-judge-continuation-20261104` — 3 项观察到的工作/暂存条目 · `scripts/evaluate-narrative-reader-judge-local-codex.mjs`, `scripts/narrative-reader-judge-continuation.mjs`
- `quality271-browser-recovery-20261103` · `fix/quality009-domain-evidence-leaves-20261104` — 75 项观察到的工作/暂存条目 · `docs/AI-FUNCTIONS-MANUAL.generated.md`, `scripts/quality/coverage-shards.mjs`

以上仅登记文件范围，部分保留已整合或重叠改动、测试材料及生成文件。完整路径、摘要与差异保留在私有证据中，工作内容和交付继续由原负责人维护。

## 2026-11-03 · 当前开发核对

从成功基线 `a3317feb` 核对至远程 main `054d8a06`：**110 个本地分支、24 个注册工作区（含 detached）、103 个 head 尚非 main 祖先**。这些是核对数量，不是功能数。正式 v4.0.5 已发布，#246 已合入；下表其它开放 PR 均未进入 main。旧日期正文保留历史快照。

| PR / 分支 / head | 观察范围与状态 |
| --- | --- |
| [#259](https://github.com/yuanbw2025/storyforge/pull/259) · `fix/quality-world-sharing-foundation-20261103` · `d3426692` | 世界分享来源声明基础；用途门与正式接线未完成；open |
| [#258](https://github.com/yuanbw2025/storyforge/pull/258) · `fix/quality-mapped-recovery072-20261103` · `3ac7ef74` | 开放世界映射命令恢复；open |
| [#257](https://github.com/yuanbw2025/storyforge/pull/257) · `fix/quality-ready24-integration-20261103` · `26ece3ba` | 编辑归属、迟到读写、来源采纳、分享与媒资边界整合；open |
| [#256](https://github.com/yuanbw2025/storyforge/pull/256) · `fix/quality-ready17-integration-20261103` · `2cd0e6eb` | 依赖 #255 的 17 项后续整改；draft |
| [#255](https://github.com/yuanbw2025/storyforge/pull/255) · `fix/quality-priority31-final-20261102` · `23c3be69` | 其余 27 项优先整改的集成交付；完整检查仍待终态；open |
| [#254](https://github.com/yuanbw2025/storyforge/pull/254) · `fix/quality-036-completion-delivery-20261102` · `1496d2e9` | 正文、细纲及影响补丁原子采纳与确认恢复；open |
| [#253](https://github.com/yuanbw2025/storyforge/pull/253) · `fix/quality144-delivery-20261102` · `cc5508f3` | 工程类型与工具检查交付；open |
| [#252](https://github.com/yuanbw2025/storyforge/pull/252) · `fix/quality-002-036-adoption-delivery-20261102` · `df9fa441` | 生成原响应留存与 Brief 采纳恢复；open |
| [#251](https://github.com/yuanbw2025/storyforge/pull/251) · `fix/quality-005-world-lineage-delivery-20261102` · `d17d2c42` | 开放世界封存来源与历史只读边界；open |
| [#250](https://github.com/yuanbw2025/storyforge/pull/250) · `fix/quality-ready-delivery-20-20261102` · `44e86d4e` | 优先修复整合中的后续交付；open |
| [#245](https://github.com/yuanbw2025/storyforge/pull/245) · `fix/ttrpg-empty-session-loop-20261102` · `1258a5c1` | 跑团空会话循环修复；draft |
| [#244](https://github.com/yuanbw2025/storyforge/pull/244) · `fix/doubao-default-lifecycle-20261102` · `eec8ad5e` | 新建豆包默认型号与生命周期提示；open |
| [#240](https://github.com/yuanbw2025/storyforge/pull/240) · `fix/batch-detail-confirmation-20261031` · `0b58a5c4` | 批量细纲确认、豆包与备份引用保护；open |
| [#238](https://github.com/yuanbw2025/storyforge/pull/238) · `refactor/chat-content-development-plan-20261030` · `4d295c81` | 角色聊天完整故事质量研发方案；不是功能交付；draft |
| [#236](https://github.com/yuanbw2025/storyforge/pull/236) · `fix/quality-round1-integration-20261030` · `5b52b35f` | 首轮质量整改历史集成链；draft |
| [#235](https://github.com/yuanbw2025/storyforge/pull/235) · `feat/quality-audit-plan-20261029` · `3a5b3722` | 固定基线审查与分阶段整改方案；draft |
| [#234](https://github.com/yuanbw2025/storyforge/pull/234) · `feat/community-works-library-20261029` · `72a231b5` | 作者显式选择的社区投稿与阅读；仍待最终交付；draft |
| [#233](https://github.com/yuanbw2025/storyforge/pull/233) · `fix/issue-179-run-backup-lifecycle-20261029` · `ca120a73` | 历史 Run 引用目标删除保护；不恢复已有坏备份；open |

#255 → #256 → #257 → #258 是依赖整合链，#250～#254 与 #236 含前序交付输入；祖先提交、相同 head、仅合并历史和等价补丁不重复计数。#259 是单独的部分基础，不代表公共分享用途授权或新 schema。

### 未提交工作区

- `ed9f` · `feat/community-works-library-20261029`：仅两项本地 Supabase CLI 元数据，不算产品功能，内容保留私有。
- `quality-002-semantic-raw` · `fix/quality-002-longform-semantic-raw-20261102`：5 项工作/暂存条目，包含 `src/lib/agent/prose-semantic-review.ts`, `src/lib/agent/run/prose-generation-durable.ts`；只登记观察范围，不称已完成实现。
- `quality-audit-plan` · `fix/quality-036-brief-atomic-20261102`：26 项工作/暂存条目，包含 `src/components/editor/ChapterEditor.tsx`, `src/components/editor/ChapterEditorToolbar.tsx`；只登记观察范围，不称已完成实现。
- `quality-client-round1` · `fix/quality-048-original-counterfactual-20261031`：1 项工作/暂存条目，包含 `tests/regression/R-SFQA048-foreshadow-delete-refs.test.ts`；只登记观察范围，不称已完成实现。
- `quality-data-round1` · `fix/quality-037-canon-read-prep-20261031`：6 项工作/暂存条目，包含 `scripts/check-architecture.mjs`, `src/lib/context-gateway/canon-provider.ts`；只登记观察范围，不称已完成实现。
- `quality-extra-runtime9-20261102` · `fix/quality056-runtime-media-concurrency-20261103`：4 项工作/暂存条目，包含 `docs/ARCHITECTURE.md`, `src/lib/product/runtime-media-library.ts`；只登记观察范围，不称已完成实现。
- `quality-extra-web8-20261102` · `fix/quality-ready-followups-20261103`：5 项工作/暂存条目，包含 `docs/AI-FUNCTIONS-MANUAL.generated.md`, `scripts/quality/engineering-debt-baseline.json`；只登记观察范围，不称已完成实现。
- `quality-independent79-20261102` · `fix/quality050-provider-dispatch-binding-20261103`：4 项工作/暂存条目，包含 `src/lib/product-production/capabilities.ts`, `src/lib/product-production/production-executor.ts`；只登记观察范围，不称已完成实现。
- `quality-intent-round1` · `fix/quality-002-node-producers-20261031`：20 项工作/暂存条目，包含 `docs/AI-FUNCTIONS-MANUAL.generated.md`, `docs/ARCHITECTURE.md`；只登记观察范围，不称已完成实现。
- `quality-linked34-20261102` · `fix/quality-world-source-receipts-20261103`：15 项工作/暂存条目，包含 `docs/DATA-GOVERNANCE.md`, `src/lib/db/ensure-schema.ts`；只登记观察范围，不称已完成实现。
- `quality-node002-delivery` · `fix/quality-002-node-delivery-20261102`：46 项工作/暂存条目，包含 `scripts/ai-call-meta.mjs`, `scripts/check-ai-entry-registry.mjs`；只登记观察范围，不称已完成实现。
- `quality-round1-integration` · `fix/quality002-runtime-raw-evidence-20261102`：8 项工作/暂存条目，包含 `src/lib/adventure/harness.ts`, `src/lib/agent/run/creation-response-evidence.ts`；只登记观察范围，不称已完成实现。
- `quality-studio005-20261031` · `fix/quality144-tooling-gates-20261102`：10 项工作/暂存条目，包含 `docs/ENGINEERING-QUALITY-STANDARD.md`, `package-lock.json`；只登记观察范围，不称已完成实现。
- `quality002-master-raw` · `fix/quality002-master-raw-20261102`：7 项工作/暂存条目，包含 `src/lib/agent/detailed-outline-authoring.ts`, `src/lib/agent/orchestrator.ts`；只登记观察范围，不称已完成实现。

12 个分支 head 含 origin 尚未包含的提交，其中 `fix/quality-ready-followups-20261103` 两项只有合并历史。11 个唯一未推送非合并提交中，1 个存在 origin 等价补丁，其余保留本地差异证据。037 读取帧/备份/引用链、节点生产生命周期链和 linked34 媒资/测试分支有重叠，按祖先及补丁去重，不各算独立交付。完整路径和差异保留私有。本任务不代提交、推送、合并或清理产品开发，也不运行产品测试。

## 2026-10-30 · 当前分支与待交付范围

从成功基线 `3b524e11` 核对至远程 main `8707bb8a`，编辑前枚举 **12 个本地分支、11 个注册工作区（含 detached）**，9 个 head 尚非 main 祖先，全部已有提交均被 origin 引用包含。分支数量不代表独立功能数；旧目录与引用不再登记时不重建、不推断内容丢失。下方旧日期正文保留当时状态，以本节为当前核对。

### 已合并

长篇保存、候选采纳和启动恢复 #215、正文百科引用保护 #231、仓库外 API 发现规则 #232、v4.0.5 发行准备 #228 已合入 main。#232 是开发治理契约，不新增用户模型服务。#228 合并不代表已经公开新安装包；当前正式版仍 v4.0.4。#215 的 160 项矩阵仍为 72 执行中、88 待执行、0 整项验收通过，不由本批修复推断全部原生崩溃或文学质量通过。

### 待合并与未提交观察

| 分支 / head | 内容与状态 | 去重与边界 |
| --- | --- | --- |
| `fix/issue-179-run-backup-lifecycle-20261029` · `925323b0` | 开放 [PR #233](https://github.com/yuanbw2025/storyforge/pull/233)：历史运行合同仍引用的章纲/正文，在局部删除前明确拒绝以保留备份引用 | 未合并；只预防新悬空引用，不代表原有坏备份已无损恢复。 |
| `feat/community-works-library-20261029` · `78dba682` | 草稿 [PR #234](https://github.com/yuanbw2025/storyforge/pull/234)：小说章节、已有书籍解析结果的作者逐项选择、公开预览与封存分享 | 未合并；入口默认隐藏，公开构建配置未设，独立图库、认证、私有上传、权限及审核等真实服务验收未完成，不宣称已开放社区。 |
| `feat/quality-audit-plan-20261029` · `3a5b3722` | 草稿 [PR #235](https://github.com/yuanbw2025/storyforge/pull/235)：固定基线审查、144 项分阶段整改及小说先派生世界的来源规则草案 | 方案与审查记录，不计 144 项功能或修复完成。 |
| `fix/quality-round1-integration-20261030` · `d9522134` | 草稿 [PR #236](https://github.com/yuanbw2025/storyforge/pull/236)：owner 删除原生主键、剧本冻结作者意图恢复、桌面运行时更新 | 未合并，依赖 #235；006/014/017 单项分支已是此整合 head 祖先，不重复算四套开发。全平台、真实覆盖升级与完整交付仍待验收。 |
| `fix/quality-035-adoption-reference-validation-20261030`；工作区 `quality-data-round1` | 3 项未提交：细纲写作、采纳引用校验和回归文件 | head 与 #235 相同；只登记观察范围，不声称实现完成。 |
| `fix/quality-005-world-source-admission-20261030` · `38cbcd5f`；工作区 `quality-intent-round1` | 45 项未提交：文字开放世界来源准入、小说派生世界草稿、生产/运行路径和测试材料 | 已提交 head 是 #236 祖先；工作文件尚未整合，不能按 45 项完成修复或直接小说来源已开放发布。 |

其余本地发行/维护分支已是 main 祖先，detached 旧版/审查工作区是冻结核验输入。本任务保留所有工作文件与浏览器数据，不代提交、推送、合并或清理产品开发。完整路径、提交与差异留在私有维护证据。




## 2026-10-28 · 合并链与现存分支核对

从成功维护基线 `7b974fbf` 核对至远程 main `46a90c0b`。本轮枚举 **127 个本地分支和 65 个现存注册工作区**（含本维护分支与 detached），30 个分支 head 尚非 main 祖先。只检查现存内容与前轮证据，不重建已清理的开发目录；分支减少不作为功能丢失的证据。

### 已合并与使用步骤

- 文字冒险 [#208](https://github.com/yuanbw2025/storyforge/pull/208)（`69e2a928`）、逐章提示/主题 [#209](https://github.com/yuanbw2025/storyforge/pull/209)（`ddd673eb`）、模型配置 [#217](https://github.com/yuanbw2025/storyforge/pull/217)（`f9deb5e3`）已合并，补齐[导航](/features/interactive/text-adventure)、[本章要求](/features/longform/writing)与[型号/用量](/getting-started/model-config)步骤。模型配置不再静默替换手填型号，缺少用量仍显示未知。
- 跑团 [#196](https://github.com/yuanbw2025/storyforge/pull/196)（`301d38ef`）、角色聊天 [#172](https://github.com/yuanbw2025/storyforge/pull/172)（`42e4fdf1`）和 AVG [#219](https://github.com/yuanbw2025/storyforge/pull/219)（`d4f92c80`）已合入，不再列为整条未交付分支。补齐各自的实验入口、媒资采用、原型/团局和恢复说明，仍保持产品目录的预览状态。跑团长局与听感、聊天稳定多轮与人物跨图一致性、AVG 专业剧情与商业艺术质量都没有据工程成功提升验收结论。
- 故事线阶段读取与明确修复 [#226](https://github.com/yuanbw2025/storyforge/pull/226) 已合入 `bcdf9463`，操作见[正文指南](/features/longform/writing#故事线提示阶段数据格式异常)。坏值写入来源、原生退出及其它长篇故障不据此结案。
- [#210](https://github.com/yuanbw2025/storyforge/pull/210)、[#220](https://github.com/yuanbw2025/storyforge/pull/220)是阶段交接与交付记录，流量归档是统计资料，均不重复计产品功能。当前 schema v13、备份 v17；正式 v4.0.4 与后续候选范围见[兼容说明](/updates/compatibility)。

### 仍待交付或核对

| 分支 / head | 内容 | 状态与去重 |
| --- | --- | --- |
| `fix/longform-state-card-recovery-20261026` · `1d758d2f` | 分步骤长篇异常读取、编辑、候选保存/采纳与启动恢复 | [草稿 PR #215](https://github.com/yuanbw2025/storyforge/pull/215)已推送、未合并，工作区干净；原始失败和当前 head 分开记录，160 项矩阵仍为 72 执行中、88 待执行、0 整项验收通过，不当作全部故障已经解决。 |
| `fix/longform-step-stability-plan-20261026` · `6860b23d` | ST00～ST07 逐功能修复与验收计划 | [草稿 PR #212](https://github.com/yuanbw2025/storyforge/pull/212)未合并，是方案文档，不计已实现功能，也不替 #215 的最终验证。 |
| `fix/client-release-4.0.5-20261028` · `1b31536e` | 版本绑定的新旧客户端造数、备份转换与签名升级验证输入 | 开放 [PR #228](https://github.com/yuanbw2025/storyforge/pull/228)已推送、未合并，候选输入未公开为正式发行。仅对应该 PR 冻结来源，后续 main 前进不自动证明已包含；不使用旧候选平台成功替代最终树检查。 |
| `fix/state-card-context-20261026` · `6ff319e2` | 异常状态卡读取保护的早期本地变体 | 2 个提交未被 origin 包含，其中 1 个为仅合并/指标更新；实际维护主题与 #215 重叠，但未证明逐文件等价，保留源码与差异，不另算已交付功能，不代推送。 |

三个带状态条目的工作区中，两个含工作文件变化，一个仅测试缓存。`wechat-articles-screenshots` 有 2 项宣传界面样式修改；旧 `storyforge-builtin-games-release` 保留未完成历史整合，72 项状态中 47 项与当前 main 同 blob，其余 25 项保留差异，不列作 72 项新功能。归档角色录制目录的 78 项仅测试缓存。旧备份、内置作品、同 head、仅 merge 与等价补丁沿证据去重；本轮没有接管、清理、提交或合并其它产品分支，也没有运行产品测试。

## 2026-10-27 · 分步骤稳定性首批修复

[PR #215](https://github.com/yuanbw2025/storyforge/pull/215)基于[施工计划 #212](https://github.com/yuanbw2025/storyforge/pull/212)，目前均未合并。本批实现损坏状态字段定位、逐字段修复、原始导出与并发保护，正文候选独立保存和切页保存屏障，并修复320px工具栏遮挡候选保存。非法值及稀疏数组在正式写回前拒绝。

最终产品源码`82436e01`的完整CI通过：928文件、5649测试通过、3项跳过；全套隔离浏览器347通过、5跳过。74项定向回归与390/320px六条触屏链通过。Agnes两条真实主链通过（含最终源码一次）；另有HTTP200无候选和未确认传输各一次，原失败与未知用量保留，不自动结案。

Windows/Android修复包、覆盖升级、原生Crash/OOM和正式发行仍待验证。工程通过不代表158项全范围验收完成。操作说明见[连续性与修复](/features/longform/continuity)。

## 2026-10-26 · 待合并开发续核

从成功维护基线 `648b6746` 核对至远程 main `63af1fba`，主干仅新增流量归档，产品指南继续沿用上轮已交付说明。本轮重新枚举 **196 个本地分支和 114 个工作区**（含维护分支及 detached），其中 136 个分支 head 尚非 main 祖先。以下记录核对时的新进展，旧日期段落保留历史快照。

| 分支 / 核对 head | 新进展 | 当前状态与去重 |
| --- | --- | --- |
| `fix/adventure-ui-integration-20261026` · `42caa40b` | 文字冒险复用产品外壳，保留工作区与存档导航，防止过期加载覆盖当前页面 | 已从早先 7 项未提交观察推进至[草稿 PR #208](https://github.com/yuanbw2025/storyforge/pull/208)，工作区干净；不再列作同一批未提交文件。原偶发整窗崩溃仍未稳定复现，新 head 检查待终态，不把旧测试失败或取消当通过。 |
| `fix/chapter-prompt-theme-20261026` · `0b1cbd51` | 逐章生成/续写前的多行要求确认，取消保留临时输入且不调用模型；辅助文字的主题对比度改进 | 开放 [PR #209](https://github.com/yuanbw2025/storyforge/pull/209)已推送、未合并，工作区干净；仍沿原候选与作者采纳链，未新增模型入口。当前检查按最终 head 记录，不由本任务重跑或排查产品测试。 |
| `fix/chat-narrative-flow-20261023` · `86318826` | 内容、系统配置、媒资三线装配；真实制作图片与运行中按剧情生成画面，含失败恢复和存档归属 | [草稿 PR #172](https://github.com/yuanbw2025/storyforge/pull/172)已更新并推送；原本地 `6ce48b22` 现为其祖先，不再报为未推送功能。工作区干净。技术主路径已有真实模型/图片记录；429、领域拒绝与跨图一致性限制保留，不宣称连续对话稳定或人工验收完成。 |
| `feat/ttrpg-entity-ai-20261016` · `ff7fcb4e` | 整合开放世界 #134 与知识库 #206，保留各产品独立的来源、恢复与运行合同 | 开放 [PR #196](https://github.com/yuanbw2025/storyforge/pull/196)未合并，head 已推送、工作区干净；世界实现与主干一致，历史失败与新回执分开保存。30+ 回合、独立真人与听感仍待验证。 |
| `feat/avg-media-integration-20261021` · `2d756dd5` | 有界只读音频输入校准及最终集成验收目标；正在整合主干 | 本地 head 有 1 个未被 origin 包含的目标文档提交。`avg-extension-contracts-20261015` 的 `MERGE_HEAD=63af1fba`；262 个状态条目中，243 个工作文件与 main 同 blob，其余 19 个涉及共享生产、恢复、注册表、包版本和回归的整合差异，不能算作 262 项新增功能。[草稿 PR #160](https://github.com/yuanbw2025/storyforge/pull/160)仍为 `534b3812`，不代表后续集成链已交付。 |
| `fix/open-world-pr134-handoff-20261026` · `ab408ba4` | PR134 阶段总结、已完成中央路线与后置验收的接续入口 | 开放 [PR #210](https://github.com/yuanbw2025/storyforge/pull/210)仅更新内部交接文档，尚未合并；不计新的玩家功能，也不代替后置校准与真人双结局验收。 |

22 个带状态条目的工作区分为 **8 个含工作文件变化、13 个退役静态资产核验副本、1 个纯测试缓存目录**。13 份删除逐项匹配退役清单与 HEAD blob；归档角色录制目录只有测试缓存，单独归类，不列为新增产品开发。AVG 两份音频工作区仍分别有 31、33 项，旧媒资恢复工作区有 100 项；原角色聊天工作区仍有 3 项计划/验收材料。相同 head、祖先、旧备份与已确认等价补丁继续去重，未替其他分支提交、推送、合并或清理。


## 2026-10-26 本轮完整核对

从上次成功维护基线 `c5a1cab7` 核对至远程 main `51688aee`。本轮完整枚举 **194 个本地分支（含维护分支）和 114 个关联工作区**，包含 detached；133 个分支 head 尚非 main 祖先。数量不是功能数，完整分支、路径、提交、差异与去重证据保存在维护记录。下方旧日期正文保留当时快照，当前状态以本节为准。

### 已进入主干

- [PR #195](https://github.com/yuanbw2025/storyforge/pull/195) 已合入 `87eec76a`：模块加载失败后的重试先保存编辑，再重新加载；保存失败保留页面。见[故障排查](/guides/troubleshooting#模块加载失败时怎样重试)。
- [PR #197](https://github.com/yuanbw2025/storyforge/pull/197) 已合入 `7cfdf8d9`：叙事世界工程成果及来源、查询、封存与修改影响链已整合，增强入口仍仅本地开发显式预览。原叙事世界分支不再整体列作待合并功能；语义准确度、正式规模性能、读者完整性与作者改稿/用时验收仍未完成。见[世界引擎](/features/world-engine#叙事世界的本地实验预览)。
- [PR #201](https://github.com/yuanbw2025/storyforge/pull/201) 已合入 `dc0f1e3a`：角色候选无效编辑显示错误并阻止采纳，原生历史故障按实际发生去重；不据此关闭原生崩溃、异常中断或内存问题。
- 大型合同修复已由 #185/#190 进入正式 v4.0.4，双语实际发行说明 #189/#191 也已合并。当前正式版本仍是 **v4.0.4**；上述后续主干增量与数据库 v12 的边界见[版本兼容说明](/updates/compatibility)。其余流量归档不计产品功能。

- 提交前主干前进至 `51688aee`：[PR #134](https://github.com/yuanbw2025/storyforge/pull/134) 已正常合并，开放世界三线制作、逐图确认、子 Build 返修与本地体验记录不再列作待合并功能。[指南](/features/interactive/open-world)已同步；Build18 仍为未发布预览，同一存档中央路线完成不代替双结局、独立模型和真人验收。

### 新增或推进的待交付开发

“未推送”以本轮获取的全部 origin 引用为准；未提交条目只说明观察范围，不表示已经完成。此轮不替产品分支提交、推送或合并。

| 分支 / head / 工作区 | 观察到的内容 | 状态与去重 |
| --- | --- | --- |
| `feat/avg-media-integration-20261021` · `cd0865b6`；`avg-extension-contracts-20261015/storyforge` | 两张来源图的区域编辑、本地有界表情处理、合成采纳与立绘播放 | 集成 head 已推送，但[草稿 PR #160](https://github.com/yuanbw2025/storyforge/pull/160)仍是 `534b3812`，不能代表这批增量已审完或合入。工作区另有 6 项文档、AVG 样式与配音回归修改。旧图声/前景系列分支为相关依赖或核验链，逐项保留差异，不按分支数计产品。 |
| `feat/avg-audio-consumption-20261022`、`feat/avg-audio-derived-production-20261022` · `17c9081f`；`avg-base00a-20261014`、`avg-base00b-20261014` | 配音制作/审阅、音频处理与消费、局部恢复控件及回归材料 | 同 head 的两个工作区仍分别有 31、33 项未提交内容，不是已完成的新功能；旧 `avg-media-recovery-20261016` 另有 100 项，`avg-media-harness-20261016` 有 2 项样式/回归修改。部分旧本地分支仍有未推送提交，已按补丁、依赖与实际文件去重，不自动补交。 |
| `fix/chat-narrative-flow-20261023` · `2bece4d0`；原角色聊天分支 `26fd6e29` | 开场行动归属、证据引用、角色表达与首轮恢复的单角色技术预览 | [草稿 PR #172](https://github.com/yuanbw2025/storyforge/pull/172)已推进到 `2bece4d0`，尚未合并。旧角色聊天与兼容分支属于同一后续链；真实模型仍保留预算中止、上游失败及领域拒绝，不宣称多轮质量验收。本地叙事流程 head 已推进到未推送的 `6ce48b22`，涉及图片绑定与文字任务路由；工作区另有 5 项制作服务/UI/媒资回归修改，原角色聊天工作区有 3 项计划/验收材料，均未提交。 |
| `feat/ttrpg-entity-ai-20261016` · `b372c41d` | 开放跑团作者设计、生产、发布开团、私域运行，以及本地旁白试听、调速和声线 | 已推送至开放 [PR #196](https://github.com/yuanbw2025/storyforge/pull/196)，未合并，工作区干净；不再沿用旧快照“12 个提交未推送、18 项未提交”的状态。后续数据库/备份桥仍属于该 PR；30+ 回合、独立真人与听感待验证，Qwen 本地合成限已配置运行库的 Apple 芯片 Mac。 |
| `feat/project-governance-api-20261023` · `5f0ff1a5` | 开发治理与本地 API 读取合同文档 | 2 个主干外提交已推送，未合入 main；属于工程规则，不列为用户产品功能，也不公开本机 API 配置。 |

`fix/adventure-ui-integration-20261026` 位于主干祖先 `dc0f1e3a`，`adventure-branch-transcript/storyforge` 另有 7 项未提交的文字冒险播放器、产品框架、导航、加载与回归文件；只登记观察范围，不宣称完成。

### 保留与去重

除本轮文档工作区外，24 个带状态条目的工作区中，**11 个含工作文件变化**；另外 13 个为旧跑团核验副本，删除项逐一匹配 `.codex-retired-assets.json` 与 HEAD blob，未把退役静态资产当成遗漏代码。未接管或清理任何副本。

历史备份、旧 UI、内置作品、仅 merge 提交、同 head 与补丁等价内容继续去重；主干已接纳的叙事世界工程和大型合同修复不再重复要求补交。保留分支并不等于发现新功能。本轮只运行直接相关的文档内容、双语、链接与构建检查；未运行产品测试。

## 2026-10-23 · 大型合同修复正式交付

本节仅专项更新发行状态，不重新核对下方其他开发分支。[PR #185](https://github.com/yuanbw2025/storyforge/pull/185) 已合入 `e4f2496d`，[发行准备 PR #190](https://github.com/yuanbw2025/storyforge/pull/190) 已合入 `8e82486a`；独立[发行流程](https://github.com/yuanbw2025/storyforge/actions/runs/39873499281)全部成功，正式 **v4.0.4** 已公开，固定源码 `d90961a2`。本次大型运行合同修复不再处于待发行状态，且不包含于 v4.0.3。准确发布时间、升级与数据边界集中见[版本兼容说明](/updates/compatibility)。下方 2026-10-22 的完整分支核对保留当时快照，不据发行自动判断其他工单或产品完成。


## 2026-10-22 本轮完整核对

从上次成功维护基线 `50062745` 核对至远程 main `463b6473`。本轮枚举 **186 个本地分支（含本轮维护分支）和 115 个关联工作区**，包含 detached；其中 136 个开发分支 head 尚非 main 祖先。提交数、文件条目数均不是功能数；本节为核对时的状态快照，完整路径、哈希、祖先、补丁及工作文件证据保存在维护记录。

### 已进入主干

- [PR #171](https://github.com/yuanbw2025/storyforge/pull/171) 的精细章纲前序候选快照及文风缺失统计修复已合入 `47d2c665`。本轮补齐[章纲恢复步骤](/features/longform/writing#精细章纲中断后怎样继续)和[文风统计说明](/features/longform/style-learning#sample-statistics-not-recorded)，不再把它们列为待合并功能。
- [PR #184](https://github.com/yuanbw2025/storyforge/pull/184) 已合入 `463b6473`，统一官网/后台问题的脱敏工单、修复、发行和回写流程，并准备 v4.0.3。当前正式发行仍为 v4.0.2；v4.0.3 的[发行工作流](https://github.com/yuanbw2025/storyforge/actions/runs/39765160155)尚在进行，版本事实见[兼容说明](/updates/compatibility)。
- 其余主干变化为交付验收、验证日期与流量归档，未据此新增产品操作或提高产品成熟度。长篇 #141/#165/#166 已合并的范围继续沿用现有指南。

### 新增或推进的开发

“未推送”按本轮获取的全部 origin 引用判断；未提交内容只登记观察到的范围，不代表已完成或验收。

| 分支 / head / 工作区 | 观察到的内容 | 状态与去重 |
| --- | --- | --- |
| `feat/avg-media-integration-20261021` · `88bfaea4`；`feat/avg-audio-consumption-20261022`、`feat/avg-audio-derived-production-20261022` · `17c9081f` | 前景和 PCM 音频处理基础、逐句增益草稿、已采纳处理语音的消费、立绘布局及保留恢复 | `88bfaea4` 有 15 个未被 origin 包含的提交，其中 13 个非 merge；多个音频/前景/图片分支是同一依赖链或核验副本。已推送的[草稿 PR #160](https://github.com/yuanbw2025/storyforge/pull/160)仍为 `534b3812`，不能用它代表后续本地提交已交付。 |
| `avg-base00a-20261014/storyforge`、`avg-base00b-20261014/storyforge` · `17c9081f`；`avg-extension-contracts-20261015/storyforge` · `88bfaea4` | 语音制作/审阅、音频处理与消费、局部修复控件、方案和回归材料 | 分别有 31、33、24 个未提交条目，包含未跟踪文件或已暂存修改；同基线副本仍有不同工作文件，保留各副本，不合并或覆盖。`avg-media-harness-20261016` 另有 2 项样式/回归修改，旧 `avg-media-recovery-20261016` 的 100 项观察范围继续保留。 |
| `feat/character-chat-optimization-20261006`、`fix/chat-regression-compat-20261022` · `26fd6e29` | 角色聊天行动依据、跨轮未答询问、开场审阅与可恢复制作链 | 已推送至[草稿 PR #172](https://github.com/yuanbw2025/storyforge/pull/172)，270 个主干外提交不能换算成功能数。两个分支同 head；作者工作区另有 2 项计划/验收材料，兼容核验工作区有 5 项历史读取/测试修改，未提交部分不据此宣称完成。 |
| `feat/ttrpg-entity-ai-20261016` · `34fc430a`；同名工作区 | 显式方法与 Oracle 预算版本、线索分享、待确认阶段策略、冻结版本中的下一阶段和兼容版本会话保持 | 216 个主干外提交中，12 个提交未被 origin 包含；工作区另有 18 项待提交的开放制作/兼容开场及方案修改。沿用现有 owner 与候选边界，尚未合并，未替作者提交或推送。 |
| `feat/text-open-world-productization-20261013` · `d330c653`；`open-world-productization/storyforge` | 三线生产、图片确认、网页分发与本地反馈；正在同步最新主干 | [PR #134](https://github.com/yuanbw2025/storyforge/pull/134)仍未合并；本地仅 1 个未被 origin 包含的 merge，无新增未推送非 merge 提交。工作区实际 `MERGE_HEAD=463b6473`，22 个状态条目中 16 个与最新 main 完全同 blob，其余含版本、指标和双方更新记录；不把主干同步文件重复计为开放世界新功能。 |
| `fix/agent-contract-event-size-20261021` · `9653011a` | 合法大合同与 accepted/revised 事件快照统一有限 UTF-8 字节预算 | 已于 2026-10-22 正常合并 [PR #185](https://github.com/yuanbw2025/storyforge/pull/185)，合并提交 `e4f2496d`；最终完整 CLI 4602 项、浏览器 311 通过/4 按环境跳过，常规 CI 成功。关联 [Issue #178](https://github.com/yuanbw2025/storyforge/issues/178)，待后续正式 v4.0.4 交付，不含于 v4.0.3。 |
| `narrative-world-design`、`nw2e-retrieval-repair`、`nw-mainline-refresh-20261016` | 原有叙事投影、来源、检索及治理整合，附大量验收材料 | 原开发链仍未合并。`nw-mainline-refresh` 的实际 merge parent 为 `16b006fd`；大量未跟踪验收产物和同步文件不代表新增功能。与旧设计/备份的等价补丁、同 head 和祖先关系继续去重，不接管或清理工作区。 |

### 保留与去重

28 个带状态条目的工作区中，14 个含工作文件变化，13 个是旧 TTRPG 核验副本中登记退役的静态资产，1 个只有测试缓存。13 份副本的每项删除都重新匹配 `.codex-retired-assets.json` 与 Git blob，不当作待提交代码，也不自动恢复。已合并长篇、历史 UI、内置作品、备份、仅 merge 与等价补丁继续保留先前的去重结论。

本轮仅维护知识库，不运行产品测试或修改其他开发内容；下方旧日期正文保留为历史快照，当前状态以上述记录为准。



## 2026-10-20 本轮完整核对

从成功维护基线 `9e480ac7` 核对至远程 main `38104e61`。本轮完整枚举 **175 个本地分支（含维护分支）和 112 个关联工作区**，包含 detached；127 个分支 head 尚非 main 祖先。分支数量、提交数量和工作文件条目均不是功能完成数，完整路径、提交、补丁与差异证据保存在本轮维护记录。

### 已进入主干

- [PR #165](https://github.com/yuanbw2025/storyforge/pull/165) 的长篇入口整合、替换和保存保护已合入 `a45cb1db`；[PR #141](https://github.com/yuanbw2025/storyforge/pull/141) 的系统文规划、全章评审与范围修订已合入 `1b96e80a`。这些原待交付能力已有[长篇指南](/features/longform/)、[规划](/features/longform/planning)、[正文与审修](/features/longform/writing)和[节点说明](/features/nodes)，不再重复列作遗漏功能。
- [PR #166](https://github.com/yuanbw2025/storyforge/pull/166) 已合入 `b344cc0b`。本轮补齐续写准备失败的错误提示、拒绝细纲失败时保留候选的[处理步骤](/features/longform/writing)，以及[更新日志](/updates/changelog)。
- [PR #169](https://github.com/yuanbw2025/storyforge/pull/169) 的长篇交付说明已合入 `66763953` 并完成知识库部署。文档中的独立评测状态继续保留，不把工程通过当作文学收益。
- 最新正式发行仍为 [v4.0.2](https://github.com/yuanbw2025/storyforge/releases/tag/v4.0.2)，固定源码 `04de86d7`；版本事实集中见[兼容说明](/updates/compatibility)。流量 CSV 归档不计产品能力。

### 活动分支与工作区

以下为核对时的快照。“未推送”按全部已获取的 origin 引用判断；未提交内容只登记观察范围，不宣称完成，也不替作者提交、推送或合并。

| 分支 / head / 工作区 | 内容 | 状态与去重 |
| --- | --- | --- |
| `feat/avg-combined-stage-20261020`、`feat/avg-publisher-stage-release-20261020`、`feat/avg-v5-native-workbench-20261019`、`feat/avg-v5-review-validation-20261018` · `534b3812` | 图声制作工作台、视觉方案和本地衍生、固定声线与本地音乐、作者配置、原型版本、声音后继版本及冻结恢复 | 已推送至[草稿 PR #160](https://github.com/yuanbw2025/storyforge/pull/160)，未合并。V5 配置、媒资、历史、声音等系列分支是依赖链；同 head 不重复算多套能力。 |
| `feat/avg-combined-native-20261020`、`fix/avg-pending-voice-recovery-implementation-20261020`、`fix/avg-pending-voice-recovery-revision-20261020` · `f44bf5f8`；`feat/avg-foreground-processing-contract-20261020` · `d08d2610` | 环境音来源/许可核验、生成语音写入范围、一次性音频恢复、中断声道独立恢复；前景处理工作包方案 | `f44bf5f8` 链有 6 个未被 origin 引用包含的提交；`d08d2610` 继承该链并增加 1 个方案文档提交，前景处理不据此声明已实现。不同集成或核验分支 `55ea0efa`、`f451b4d9`、`a8e8d961`、`628f6f1f` 保留各自差异与证据，公共范围去重。 |
| `avg-base00a-20261014/storyforge`、`avg-extension-contracts-20261015/storyforge`、`avg-media-harness-20261016/storyforge` · `f44bf5f8`；`avg-media-recovery-20261016/storyforge` · `4b40877b` | 音频恢复控件、组装和资料、核验用例/CI/展示样式；旧媒资处理与恢复开发 | 分别有 2、9、14、100 个未提交条目。前三处共享同一提交基线，但工作文件不同，不覆盖或合并副本；第四处沿用原有未提交观察范围。未提交条目不当作已验收功能。 |
| `feat/character-chat-optimization-20261006` · `2a2aae10`；`character-chat-plan/storyforge` | 角色聊天播放器媒资、作品包流程、会话导航恢复；工作区另涉及行动选择/预算、控制权交接、开场延续与修复、来源观察 | 239 个主干外提交均未被 origin 引用包含，其中 231 个非 merge；无对应开放 PR。另有 252 个未提交条目，包含实现、方案、用例和核验材料；相较上轮继续推进，完成范围仍待作者收口。临时核验 head 按祖先关系并入同一链。 |
| `feat/ttrpg-entity-ai-20261016` · `0c99f468`；`ttrpg-entity-ai-20261016/storyforge` | 开放制作、原请求与配音恢复、本机双声线、拒绝作者输入后恢复而不确认、按已登记用途限制输出 | 已推送，[草稿 PR #128](https://github.com/yuanbw2025/storyforge/pull/128) 未合并；其记忆、局势、回顾和声音系列分支按依赖链去重。工作区另有 35 个未提交条目，涉及行动输入、公共局势、调用证据和原请求恢复，只登记观察范围。 |
| `feat/text-open-world-productization-20261013` · `aa8f6d2b`；`open-world-productization/storyforge` | 三线生产、图片确认、人审、本地反馈及生产/预算恢复 | 已推送，[PR #134](https://github.com/yuanbw2025/storyforge/pull/134) 未合并。工作区正合入主干 `fe87ece4`，144 个状态条目包含同步与产品改动；按真实 merge 父提交保留比较证据，不将所有条目当作新增功能。 |
| `feat/narrative-domain-projection-20261014`、`feat/narrative-reader-provenance-20261015` · `16b006fd`；`feat/narrative-world-integration-20261016` · `8197579a` | 叙事投影、IR、语义索引、精确读取、来源和采纳/生命周期集成 | 仍有 5 个主干外仅本地提交（含 1 个 merge）。`narrative-world-design`、`nw2e-retrieval-repair`、`nw-mainline-refresh-20261016` 三处保留未提交开发与大量核验材料；原有未交付结论未变，不将产物增多当作新增功能。设计副本的同 head 与等价补丁继续去重。 |

### 已去重与保持原状的内容

长篇主体及 Q01～Q10 相关开发已随 #141 进入 main。`e95f188d`、`f44ef5c6`、`3521a8d4` 与 main 中补丁等价；旧核验分支余下的是测试同步、核验或历史文档，不登记为另一套未交付长篇功能。AVG 既有别名 `22bafcf4`、`a522a380`、`969d1928`、`691154d0` 有已推送等价补丁；`023310fb` 与后续 `e2a0ae36` 的生产/测试文件相同，沿用此前去重证据。

26 个有状态工作区中，**12 个有工作文件改动，13 个是旧跑团核验目录的静态资产回收，1 个仅有测试缓存**。13 处删除再次逐项匹配 `.codex-retired-assets.json` 与 Git blob，不当作待补交代码，也不自动恢复。旧内置游戏和宣传截图 CSS 范围沿用原结论；旧内置作品已由 #111 进入 main。历史雾港、世界媒资、旧开放世界、青铜 UI、备份及已明确废弃的 9 月 12 日 UI 不重新提出合并。

本轮只维护公开知识库，未运行产品测试，也未改动或清理作者分支、工作区及浏览器数据。下方旧日期记录保留为历史快照，当前状态以上文为准。

## 2026-10-20 长篇质量专项已进入主干

[PR #141](https://github.com/yuanbw2025/storyforge/pull/141) 已于 10 月 20 日合并为 `1b96e80a`。原系统文元素、场景任务、全文评审与范围修订不再是待合并开发；使用步骤已转入[规划](/features/longform/planning)和[正文与审修](/features/longform/writing)，版本边界见[更新日志](/updates/changelog)。节点模式整体继续为预览。

`fb682a28` 的完整 CLI（824 文件 / 4594 项）、完整浏览器（309 通过 / 4 项环境条件跳过）及最新主干合并树的常规 CI 均通过。三题材两组各十章共 60 稿 / 30 对另加双模型新设定 12 稿 / 6 对已完成流程、请求与生命周期核验，差稿与失败保留。用户将独立读者盲评、独立作者修稿计时移为后续自愿研究；本轮不再需要招募，缺失结果未记为通过，独立质量和省时收益仍未验证。生成侧实验标签暴露与采样评审要求遗漏等限制保留，不作严格盲测或平台质量认证。

以下较早日期段落保留当时的分支快照；其中 #141 尚未合并的描述以本节为准。本次只更新该长篇专项，不重判其它开发分支。

## 2026-10-19 长篇质量反馈迭代（开发分支）

[PR #141](https://github.com/yuanbw2025/storyforge/pull/141) 继续处理实际作者修稿暴露的人物反应、对白衔接与结尾问题；正文、全章评审、范围修订和复核共用策略与作者确认链。评审区分内部事实矛盾、明确任务遗漏和表达偏好，避免润色时删掉原有关键条件。四份项目内作者微场景修稿已回收，尚不足以证明正式独立文学收益或修稿成本下降。

在正文的“质量审校”中，可分别填写“本轮评审补充要求”和“本轮修稿要求”；先选实际问题、可改段落和保护原句，再运行一次修订与一次复核。保存的报告和修订对照能回查实际作者要求，刷新后恢复。模型建议仍须作者判断，失败、未知结果和旧候选保持原有恢复与过期边界。

旧源码 `1b854005` 的完整工程检查已通过（4495 测试，生产代理 3 项，浏览器 293 通过 / 2 跳过）；同步主干后的新提交按实际 head 重新验证，以 PR 记录为准。该分支尚未合并、部署或进入现有下载包；下方旧日期段落保留当时快照。

## 2026-10-19：角色聊天候选流程 {#character-chat-candidate}

本节仅核对 `feat/character-chat-optimization-20261006`：已提交基线为 `a4f16fd9`，其后观察到尚未提交的角色聊天增量。它们尚未合入 main、进入固定下载包或公开部署；下方10月16日“工作区干净”的记录只代表当时状态。

候选界面增加图片与设备语音、外部角色卡转换、完整体验包安装/导出、兼容版本的存档副本，以及三类默认隐藏的原创起稿。存档升级保留原档，剧情或人物知识改变时不能强行承接。原创起稿仍须作者完成来源检查、制作与发布，不是已交付体验包。候选操作说明见[角色聊天](/features/interactive/character-chat#开发分支中的新流程-尚未发布)。

上一整合候选的完整浏览器回归为402项通过、4项环境条件跳过；完整CI出现5项超时，原限制下的定向复查已通过，但不能代替完整CI。最新已获取主干 `d3df49a3` 新增共享采纳与长篇改动，整合后版本须重新完成工程验证；真实模型剧情效果与独立试玩尚未收口。工程长负载通过不能代替故事质量或商业验收。本节不重判其他产品分支。

候选增量现还包括随发行冻结的作品署名与使用说明，并修正了先装新版导致完整备份失败的安装编号问题；完整验证仍在进行。

## 2026-10-18 本轮核对

从上次成功维护基线 `404ee3bf` 核对至最新远程 main `9cc1f4cf`。完整枚举 **136 个本地分支（含维护分支）和 112 个关联工作区**，包含 detached；102 个分支 head 尚非 main 祖先。这些是 Git 身份数量，不是遗漏功能数。完整分支、路径、提交、补丁和工作文件差异保存在本轮维护证据中。

### 已交付与使用说明

- [PR #153](https://github.com/yuanbw2025/storyforge/pull/153) 已合入 main `8197579a`；[v4.0.2](https://github.com/yuanbw2025/storyforge/releases/tag/v4.0.2) 于 10 月 16 日发布，固定源码 `04de86d7`。Windows/Mac 安装器、Android APK 与四平台便携 ZIP 均有正式附件。[安装指南](/getting-started/install)列出平台选择、首次协议、更新及备份步骤。
- “通用设置 → 问题与建议”里的“报告问题”“功能建议”进入维护者私有收件箱，可选择附带预览过的诊断摘要。备用网页表单创建公开 GitHub Issue。本轮修正仍写“开发中”的反馈说明并补齐[操作步骤](/guides/troubleshooting#下载版的问题与故障反馈)及[隐私说明](/guides/privacy)。
- 上轮文案调整 [PR #162](https://github.com/yuanbw2025/storyforge/pull/162) 已合入并完成部署。两天内其余主干提交为流量归档，不计产品功能更新。

### 活动开发与待交付内容

| 分支 / 核对 head | 观察到的内容 | 状态与去重结论 |
| --- | --- | --- |
| `feat/avg-v5-formal-foundation-20261018`、`feat/avg-versioned-planning-validation-20261018`、`feat/avg-visual-recovery-20261017` · 同为 `b5a2f629` | 专业媒资用途和人物/道具家族、视觉方案与请求编译、原图保存/导入/恢复、显式复用与新版本、历史只读核验、费用与失败证据、配音制作衔接 | 已推送至[草稿 PR #160](https://github.com/yuanbw2025/storyforge/pull/160)，未合并。视觉/历史/原图/本地处理系列分支为依赖链，三个相同 head 只计一次。`avg-extension-contracts-20261015/storyforge` 有 34 个未提交条目，涉及版本化视觉方案、来源与组装；只记录观察范围。 |
| `feat/avg-media-recovery-20261016` · `4b40877b`；`avg-media-recovery-20261016/storyforge` | 媒资工作台、受治理图片处理、组装、采纳及恢复 | head 已推送，尚未进入 main；工作区另有 100 个未提交条目，包含代码与用例，不能据此声称新功能已完成。与上一行共享 AVG 基础，重叠不重复计算。 |
| `feat/character-chat-optimization-20261006` · `a4f16fd9`；`character-chat-plan/storyforge` | 角色定向、行动与历史、关系与私域记忆、咨询和来源；工作区另涉及会话范围、受众、开场审阅、私有角色与运行恢复 | 233 个主干外提交均未被 origin 引用包含，其中 226 个为非 merge 提交；无对应开放 PR。相较上轮继续推进，另有 162 个未提交条目。临时核验 head 是这条链的祖先，不当作多套功能。 |
| `feat/ttrpg-entity-ai-20261016` · `9e053308` | 模板内实体与逐人确认、局势采用、原始配音任务、审阅和试听；最新提交在作者明确审阅后结束原始配音生成 | [草稿 PR #128](https://github.com/yuanbw2025/storyforge/pull/128) 已推送至 `9e053308`，尚未合并；提交文档前已重新获取远程并确认包含最新配音审阅提交。记忆、回顾、局势和语音分支属于同一后续链，方案 [#124](https://github.com/yuanbw2025/storyforge/pull/124) 与共享读取底座 [#150](https://github.com/yuanbw2025/storyforge/pull/150) 仍未合并。 |
| `feat/narrative-domain-projection-20261014`、`feat/narrative-reader-provenance-20261015` · `16b006fd`；`feat/narrative-world-integration-20261016` · `8197579a` | NW-0B/1A/1B 已提交底座；工作区继续包含语义索引、投影、精确读取、来源、候选采纳、生命周期及集成改动 | 前两个 head 的 5 个主干外提交仍仅本地（含 1 个 merge）；设计分支同 head/等价补丁已去重。三个相关工作区有未提交内容：`narrative-world-design`、`nw2e-retrieval-repair`、`nw-mainline-refresh-20261016`。集成 head 在 main 不代表其未提交开发已合入；核验材料和产物不按文件数计成功能。 |
| `feat/text-open-world-productization-20261013` · `aa8f6d2b`；`open-world-productization/storyforge` | 三线生产、图片确认、人审与本地反馈；工作区继续涉及规则、目录生产、任务预算及恢复 | 已推送，[PR #134](https://github.com/yuanbw2025/storyforge/pull/134) 未合并；另有 39 个未提交条目，其中 2 个工作文件与最新 main 相同，37 个不同。既有内容、主干同步和当前改动分开记录，不替作者提交。 |
| `feat/longform-quality-m2-20261014` · `1b854005`；既有 AVG 系统链 `36b3e55f` | 长篇系统文要求、质量审校和范围修订；AVG 规则、播放器、作者工作台、组装及资源窗口 | 长篇 [#135](https://github.com/yuanbw2025/storyforge/pull/135)、[#141](https://github.com/yuanbw2025/storyforge/pull/141) 与 AVG [#133](https://github.com/yuanbw2025/storyforge/pull/133)、[#137](https://github.com/yuanbw2025/storyforge/pull/137)、[#140](https://github.com/yuanbw2025/storyforge/pull/140)、[#143](https://github.com/yuanbw2025/storyforge/pull/143) 及后续系统链仍未合并，head 范围与上轮相同；不重复作为新增遗漏提醒。#156/#157 同 head。 |

### 等价提交、旧核验目录与未提交内容

以下本地提交已有推送的相同补丁：AVG `22bafcf4` → `336b3f6c`、`a522a380` → `537bb309`、`969d1928` → `c2d955db`、`691154d0` → `ad51277b`；长篇 `3521a8d4` → `ff257777`、`f44ef5c6` → `3ccb0acc`、`e95f188d` → `bcc2c908`。`023310fb` 与 `e2a0ae36` 的生产代码和测试文件完全相同，差异只在生成的架构指标。它们不算待补交的新产品功能。

23 个有状态工作区分为：**9 个包含工作文件改动的工作区**、13 个已按 `.codex-retired-assets.json` 回收静态资产的旧跑团核验目录，以及 1 个纯 `.vite-e2e-cache/` 目录。13 处删除逐项匹配清单与 Git blob，不当作产品文件遗漏，也不自动恢复。9 处中的旧内置游戏、宣传截图 CSS 范围与前轮相同；旧内置作品已由 #111 进入 main，不重复算新增开发。

历史雾港、世界媒资、旧开放世界、青铜 UI 与备份分支继续沿用已核对结论；仅 merge 的提供商备份不计功能，已明确废弃的 9 月 12 日 UI 不重新提出合并。本轮未提交、推送、合并或清理其他开发，未运行产品测试。下方旧日期内容保留为历史快照。

## 2026-10-16：客户端交付更新

[PR #153](https://github.com/yuanbw2025/storyforge/pull/153) 的 4.0.2 客户端提供 Windows、Mac 和 Android 安装包、应用内更新与问题建议入口，iOS 暂缓。首次启动直接显示可离线阅读的统一《用户协议》，个人信息与隐私保护内容包含在正文内；阅读并同意后进入软件。设置中可再次查阅协议，手动问题与建议仍需检查后确认发送。

安装方式与系统限制见[安装说明](/getting-started/install)，正式附件以 [v4.0.2 发行页](https://github.com/yuanbw2025/storyforge/releases/tag/v4.0.2)实际公开的文件为准。下方核对记录保留为当时的分支快照，其中客户端待交付状态以本节及发行页为准。

## 2026-10-16 本轮核对

增量范围：上次成功维护基线 `1c6bb315` → 远程 main `451ac153`。本轮完整枚举 **103 个本地分支（含维护分支）和 121 个关联工作区**，包含 detached；74 个分支 head 尚非 main 祖先，20 个工作区有未提交状态。这些是核对时的 Git 快照，不是功能数或完成数。全部路径、提交、文件差异与补丁等价证据保存在本轮维护记录，作者工作区只读。

### 主干、固定包与知识库

- [PR #139](https://github.com/yuanbw2025/storyforge/pull/139) 的不透明知识库导航、[PR #144](https://github.com/yuanbw2025/storyforge/pull/144) 的主动故障反馈已合入并完成知识库部署，本轮保留已有双语说明，不重复制造功能更新。
- 当前最新正式下载为 [v4.0.1](https://github.com/yuanbw2025/storyforge/releases/tag/v4.0.1)，固定源码 `e8ce0a0d`，已提供四平台便携 ZIP。它包含故障摘要预览和作者主动反馈，**不包含首次启动、日活和留存统计**。
- [PR #158](https://github.com/yuanbw2025/storyforge/pull/158) 的大纲候选采纳修复于北京时间 10 月 16 日合入 `ce49309b`，晚于固定 v4.0.1；本轮补齐[操作说明](/features/longform/writing)及[更新日志](/updates/changelog)。流量 CSV 归档不计产品功能。

### 尚未进入 main 的开发

“仅本地”指提交不被已获取的任何 origin 分支包含；领先旧 upstream 不等于未推送。下表描述分支中观察到的实现或文档范围，不表示本轮验收产品、已合并或已发布。存在祖先/同 head 的分支合为开发链；旧历史结论继续保留在下方。

| 分支 / 核对 head | 观察到的范围 | 状态与去重 |
| --- | --- | --- |
| `feat/character-chat-optimization-20261006` · `35b5c545`；`character-chat-plan/storyforge` | 角色定向、行动与历史分支、咨询候选、私域记忆审阅、来源选择、恢复、历史读取和缓存预算 | 222 个主干外提交均未被 origin 引用包含，含合并/文档，不是 222 项功能；无对应开放 PR。工作区当前干净；10 个临时 detached 核验 head 是这条链的祖先，不重复登记为独立实现。 |
| `feat/longform-quality-m2-20261014` · `1b854005` | 系统文作者要求、可选场景任务、全文质量审校、问题范围修订与复核、正文草稿恢复、节点同源流程、试读/修稿 HTML | 已推送，[草稿 PR #141](https://github.com/yuanbw2025/storyforge/pull/141) 未合并；Q01 [#135](https://github.com/yuanbw2025/storyforge/pull/135)、Q02–Q10、问卷、模型目录校准及质量集成分支属于同源链，不能累加当作独立产品。文学效果与真人验收不能由本轮文档核对证明。 |
| `fix/longform-quality-final-docs-20261015` · `3521a8d4`；`fix/longform-chapter-clear-receipt-20261015` · `e95f188d` | 长篇试用文档、质量里程碑与测试等待调整 | 分别有 2 个和 1 个未被 origin 引用包含的提交记录；双语试用文档已有后续推送版本 `ff257777`，清章等待有后续 `bcc2c908`。按实际文档/测试范围核对，不误报为三项缺失产品功能；不替作者提交或推送旧副本。 |
| `feat/avg-base00a-20261014` · `18218f73`、`feat/avg-base00b-20261014` · `13ce6792`，到 `feat/avg-extension-contracts-20261015` · `36b3e55f` | AVG 版本化承载与旧包兼容、作者规则采纳、确定性编译、播放器/背包/阅读历史、音频屏障、作者工作台、组装、场景资源窗口、原型发布与舞台效果 | 已推送；[#133](https://github.com/yuanbw2025/storyforge/pull/133)、[#137](https://github.com/yuanbw2025/storyforge/pull/137)、[#140](https://github.com/yuanbw2025/storyforge/pull/140)、[#143](https://github.com/yuanbw2025/storyforge/pull/143)、[#145](https://github.com/yuanbw2025/storyforge/pull/145)、[#146](https://github.com/yuanbw2025/storyforge/pull/146)、[#148](https://github.com/yuanbw2025/storyforge/pull/148)～[#149](https://github.com/yuanbw2025/storyforge/pull/149)、[#151](https://github.com/yuanbw2025/storyforge/pull/151)～[#152](https://github.com/yuanbw2025/storyforge/pull/152)、[#154](https://github.com/yuanbw2025/storyforge/pull/154)～[#157](https://github.com/yuanbw2025/storyforge/pull/157) 均未合并。多为依赖式分支，同 head 的 #156/#157 不算两套功能。 |
| `feat/avg-media-production-20261016` · `eab861ce`、`feat/avg-media-harness-20261016` · `4d51e5eb`、`feat/avg-media-recovery-20261016` · `ada77ead` | owner 范围内参考图交接、可选生图工作台、显式选择与草稿配置、恢复构建、人像家族和继承舞台图 | 已推送，[草稿 PR #160](https://github.com/yuanbw2025/storyforge/pull/160) head 为恢复链 `ada77ead`，尚未合并；三分支共享既有 AVG 基础，不当作主干已具备的完整媒资生产。 |
| `feat/ttrpg-open-main-integration-20261015`、`feat/ttrpg-public-situation-adoption-20261016`、`feat/ttrpg-public-situation-runtime-20261016` · 同为 `8dc5d3cf` | open 规则结算与恢复、私域记忆/检索、阶段回顾候选与显式确认、会话局势目录、局势生成与审阅、确认事实交回世界作者审查 | 已推送，[草稿 PR #128](https://github.com/yuanbw2025/storyforge/pull/128) 未合并；读取/记忆/回顾/局势系列分支是依赖链，三个同 head 合为一次实现。方案 [#124](https://github.com/yuanbw2025/storyforge/pull/124) 与链中共享文档；共享读取底座 [#150](https://github.com/yuanbw2025/storyforge/pull/150) 也未合并。`public-situation-delegation` 工作区另有 11 个未提交条目，涉及授权、候选、采用与局势核验，只登记观察范围。 |
| `feat/narrative-domain-projection-20261014`、`feat/narrative-reader-provenance-20261015` · 同为 `16b006fd`；`feat/narrative-world-integration-20261016` · `ce49309b` | 已提交 NW-0B 基线、NW-1A 身份/时间与 IR、NW-1B 叙事投影；工作区另涉及语义索引、精确读取、来源、采纳、生命周期与集成 | 前两个 head 的 5 个主干外提交均仅本地（含 1 个 merge）；集成分支 head 已在 main，但工作区有未提交开发，不能因此判断开发已合入。15 个相关工作区（含 detached）有大量重叠代码、核验材料与产物；不把核验副本和文件数算作新功能。设计双分支同 head，设计补丁等价于链内提交，去重。 |
| `feat/client-feedback-metrics-20261015` · `04de86d7`；`feat/windows-android-clients-20261015` · `059cd745` | Windows/Mac/Android 客户端、应用内更新、首次协议、私有反馈、用户可控的活跃与错误统计、原生保存/升级衔接 | 均已推送，[PR #153](https://github.com/yuanbw2025/storyforge/pull/153) 及[草稿 PR #142](https://github.com/yuanbw2025/storyforge/pull/142) 未合并。后续分支的 4.0.2 版本声明不代表正式发行；当前下载仍为 v4.0.1，不能据此声称已统计安装、日活或留存。 |
| `feat/text-open-world-productization-20261013` · `7ebb2fe5` | 三线生产、图片逐项确认、装配/发布人审与本地反馈；当前工作区还观察到恢复、生产核验相关差异 | 已推送，[PR #134](https://github.com/yuanbw2025/storyforge/pull/134) 未合并。64 个状态条目中，49 个工作区文件与最新 main 内容一致，为同步内容；其余 15 个仍不同，不能把全部 64 个都说成新功能或全部已完成。 |
| `fix/test-temp-lifecycle-20261015` · `707b30fd` | 测试临时目录清理与活动运行保护 | 已推送，[草稿 PR #147](https://github.com/yuanbw2025/storyforge/pull/147) 未合并；工程工具变化，不是用户新产品。 |

### 未提交与历史副本的处理

20 个有状态工作区中，15 个属于上面的叙事底座及核验副本，另有开放世界、跑团局势、旧内置游戏、宣传截图 CSS 各 1 处，以及 1 处纯 `.vite-e2e-cache/` 缓存。核验目录中的运行证据和反复生成的材料不按文件数报告为产品开发；不同副本仍有差异，保留证据待作者收口，不自动覆盖或清理。

旧内置作品已由 #111 迁入 main，旧雾港、世界媒资、历史开放世界、青铜 UI 与备份分支继续沿用下方已核对结论。`feat/codex-provider-merge-20261010` 仅剩独有 merge，无新增普通补丁。9 月 12 日旧 UI 已明确废弃；不重新提出合并。历史分支存在不代表应采用旧架构。

本轮只更新公开知识库，未提交、推送、合并或清理任何上述产品开发；不运行产品测试、整仓 CI 或浏览器回归。下方旧日期正文完整保留为历史快照，不覆盖本节状态。

## 2026-10-15 长篇质量专项（开发分支） {#longform-quality-trial}

本节只核对系统文长篇 Q02～Q10，不更新下方其它产品的历史快照。[草稿 PR #141](https://github.com/yuanbw2025/storyforge/pull/141) 的产品源码为 `c2836ba8`，尚未合并或部署；现有 v4.0.0 下载包与官网体验不包含本节新增操作。以下供该开发分支试用，节点模式继续标为预览。

### 从元素到正文

1. 在“作品概况”选择题材，在“故事设计 → 创作规则 → 系统文元素”填写主角处境与目标、系统机制、奖励与成长、限制与代价、对抗力量与人物关系。勾选“启用这些系统文作者要求”，点击“保存元素”，核对“元素已保存”。各项可留白；停用保留内容，奖励计划不会自动成为已获得物品，也不会替换你选中的提示词模板。
2. 在“大纲与章纲”选中本章，进入“场景细纲”。展开“场景任务（可选，可留白）”，按需填写进入状态、本场目标、关键选择、行动后果、退出状态、场景功能与读者期待。日常、缓冲与收尾也可以使用，不要求每场都有敌人或惩罚。
3. 使用本章细纲与正文之间的跳转，等待当前修改保存，再进入同一章节。保存失败先保留并重试当前输入。生成或手写正文后，核对内容与候选，再决定是否采纳；字数目标不是精确长度保证。

### 全章评审与范围修订

1. 在正文工具栏打开“质量审校”，选择“审校”“表达与重复”或“追读力”，点击“开始检测”。报告针对当前已保存正文，显示完整送审与引文依据；无法完整送审时会阻止检测。完整送审不保证模型发现全部问题。
2. 勾选本轮要处理的问题。默认只修改问题所在段落；可展开“选择其它可改段落”，并在“保护原句”中每行填一句需要原样保留的文字。
3. 点击“生成修订并复核”。本轮最多一次修订和一次复核，额外最多两次模型请求。等待复核结果后比较原稿与修订稿，再选择“确认采纳修订”或“放弃修订”。未通过复核只保留预演，不写回正文。
4. 重新打开可回读保存的报告和决定，不会因此自动重发。正文或相关资料变化后，旧报告和候选可能过期；先处理变化，再明确开始新一轮。模型建议、未发现问题和“模型认为已有改善”都不能代替作者判断。

### 在节点模式使用同一流程

连接“全文评审与修订”与“定向修订与复核”节点，在修订节点选择问题和范围；可接入 Prompt、温度、输出上限及 AI 配置。运行后等待正式候选和完整复核结果，再在运行结果中确认采纳或拒绝，返回分步骤核对同一正文及格式。

确认上游后继续下游会重读当前资料，并复用仍有效的已确认内容。改变资料、目标或连线后，旧候选仍可能失效；刷新恢复不会自动再次生成。

### 正式试读文件怎样交回

组织者按参与者和题材分配正式 HTML，同一编号不要分给多人。用浏览器打开，点选参与情况和阅读答案，点击“保存已填写 HTML”，将文件名带 `result` 的新 HTML 交回。答案已在文件内，换设备或离线打开可继续，无需导入额外数据；最初的空白文件不会自动覆盖。群内预览无法操作时请改用浏览器或电脑。

可以先读首组并交回，再分次完成；首组约 19～37 分钟，完整十组因题材不同约 197～453 分钟，均为篇幅估计。实际作者使用另发的修稿 HTML，亲自修改四份稿并保存修稿与计时，估计约 66～137 分钟。作者任务需要改正文，读者问卷无需输入文字评语。网页自动回收尚未部署。

### 已有证据与待完成项

正式对照已冻结为三题材 60 章 / 30 对，另有不同模型的三组成对稿。已有 1900 项主对照精确核对及六个工作区的备份、导入与删除证据；[Linux 四条审修路径](https://github.com/yuanbw2025/storyforge/actions/runs/38682424600)通过；产品源码 `c2836ba8` 的[主 CI](https://github.com/yuanbw2025/storyforge/actions/runs/38682961173)与[完整 CLI](https://github.com/yuanbw2025/storyforge/actions/runs/38682961091/job/116251468491)通过，主 CI 的完整浏览器检查为 288 项通过、1 项重试后通过、2 项跳过。另一独立整套浏览器运行仍有 1 项失败和 2 项重试后通过：原始轨迹显示自动清空未实际删除文字、战斗操作尚在结算。三文件测试同步补丁保留结果断言与总时限，本地五条相关路径通过；补丁后的 Linux 与最终版本整套验收仍待收口。独立读者答卷和实际作者修稿结果尚为零，不能据此宣称文学质量提升、达到平台签约要求或完成 Q10。

## 2026-10-14 本轮核对

增量范围：上次成功基线 `ce1cfd6c` → 最新远程 main `cfc5ed3f`。完整枚举 **51 个本地分支（含本轮维护分支）及 68 个关联工作区**，含 detached；23 个本地分支 head 尚非 main 祖先。数字是 Git 身份关系，不是 23 项遗漏功能。作者工作区只读，下面记录的是核对时快照，后续提交和 PR 状态可能继续变化。

### 已交付变化

- [PR #119](https://github.com/yuanbw2025/storyforge/pull/119) 已合入 `e40fadce`：文字冒险保图定稿修订、生产证据和备份恢复、任务结算、分支正文隔离及独立网页游戏导出已进入 main。详见[操作指南](/features/interactive/text-adventure)和[更新日志](/updates/changelog)。原快照中的“PR #119 待合并”已失效。
- v4.0.0 已在 2026-10-13 正式发布，固定源码 `78416965`；[安装指南](/getting-started/install)、[模型配置](/getting-started/model-config)和[兼容说明](/updates/compatibility)区分便携下载、后续 main 与官网体验。#119 晚于固定发布包，不宣称已有下载自动包含这些改动。
- 官网体验、顶部导航、README 和公开统计隐私说明已有主干文档，本轮补查后保留；流量 CSV 归档不计作产品功能。官网图形替换属于独立平台仓库的展示调整，不代表编辑器新增能力。

### 新增或仍活动的未交付开发

“仅本地”按当前获取的全部 origin 引用判断，不按落后 upstream 的领先数判断。以下均未进入 main，不能按此表当作已上线操作指南。工作区名相对本机 `.codex/worktrees/`；完整路径、提交与补丁证据保存在本轮维护记录。

| 分支 / 核对 head | 观察到的范围 | 状态与去重 |
| --- | --- | --- |
| `feat/character-chat-optimization-20261006` · `b2aefa94`；`character-chat-plan/storyforge` | 角色定向与情境、行动候选、历史修订/分支、逐轮节奏、上下文证据、会谈采纳、草稿持久化、失败和备份恢复 | 99 个主干外提交均未被 origin 引用包含，含文档与合并历史；尚无对应开放 PR。另有 7 个未提交条目。10 个临时 detached 核验工作区的 head 均为此分支祖先，只计同一开发链，不计十项独立功能。 |
| `feat/longform-system-quality-plan-20261013` · `e3499e6e` | 正文采纳与记忆冻结时序修复、系统文 Q01 基线及问题清单 | 已推送，[草稿 PR #135](https://github.com/yuanbw2025/storyforge/pull/135) 未合并；包含在下列 Q02–Q10 开发链中，不重复算一项缺失功能。 |
| `feat/longform-quality-m2-20261014` 与 `feat/longform-system-quality-q02-q10-20261014` · 同为 `744d84b9`；`longform-quality-m2/storyforge`、`longform-node-experience/storyforge` | 系统文技法/元素、场景任务到正文、上下文一致性、作者要求与文风、可保存的单页问卷 | 两分支同 head，合计作为一条链；18 个主干外提交中 12 个仅本地，不能当作 12 个功能。前者另有 17 个未提交条目，涉及正文请求证据、长度观察与中断处理，仅登记观察范围。 |
| `feat/avg-production-research-20261013-latest` · `8df94be1`；`feat/avg-base00a-20261014` · `18218f73` | AVG 三线制作设计、工作包；BASE-00A 版本化承载和旧包兼容边界 | 分别已推送至[草稿 PR #133](https://github.com/yuanbw2025/storyforge/pull/133)、[PR #137](https://github.com/yuanbw2025/storyforge/pull/137)，均未合并；设计已包含在 BASE-00A，设计文件不证明完整 AVG 已实现。 |
| `feat/avg-base00b-20261014` · `1d64da10`；`avg-base00b-20261014/storyforge` | 私有工件/运行契约、设置、准入与采纳规则等后续改动 | 唯一仅本地提交为合入 BASE-00A 的 merge，无新增普通提交；21 个未提交条目才是观察到的新开发，不能声称已完成或已推送。 |
| `feat/narrative-domain-projection-20261014` · `f52f5d4d`；`narrative-world-design/storyforge` | 叙事领域设计、NW-0B 评估基线、NW-1A 身份/时间与 IR 编解码；工作区另涉及投影、采纳、生命周期与后续语义索引 | 4 个主干外提交均仅本地，其中 1 个 merge；116 个未提交状态条目，不能按条目数认定完成。NW-0B、NW-1A 为此链祖先；两个设计分支同 head `ab9e5ed0`，其设计补丁与链内 `4861441b` 等价。`nw1b-verification/storyforge` 是同 head 的 detached 核验副本，另有 86 个未提交条目，重叠范围去重、剩余差异待核对。 |
| `feat/text-open-world-productization-20261013` · `2e9146a4`；`open-world-productization/storyforge` | W1–W3 制作职责和进度、图片逐项审查、装配证据、发布人审与本地反馈导出 | 已推送，[PR #134](https://github.com/yuanbw2025/storyforge/pull/134) 未合并；不是主干已上线能力。 |
| `feat/ttrpg-handoff-20261013` · `2bda43a7`；`ttrpg-handoff-20261013/storyforge` | open 规则结算授权、因果恢复、冻结角色上下文和持久调用证据 | 已推送，[草稿 PR #128](https://github.com/yuanbw2025/storyforge/pull/128) 未合并；与方案 [PR #124](https://github.com/yuanbw2025/storyforge/pull/124) 共享 `a207227c` 文档提交，不能算两套独立实现。 |

8 个工作区有未提交状态：上述 5 处活动工作区（含 detached 核验副本），以及既有内置游戏旧工作区、宣传截图 CSS 工作区和一处仅含 `.vite-e2e-cache/` 的历史录制工作区。后三处范围与上次相同，缓存不计功能，旧内置作品已由 PR #111 迁入 main；不重复提醒为新开发。历史雾港、世界媒资、旧开放世界、UI 与备份分支的 head 未变，继续沿用下方去重结论；不自动采用、合并或清理。

本轮只维护知识库并做文档必要检查；产品分支的验收、模型效果与完整游戏质量不在本轮验证范围。下方所有旧日期内容保留为历史快照，不覆盖本节当前结论。

## 2026-10-13 · 文字开放世界产品化（待合并）

分支 `feat/text-open-world-productization-20261013` 从 `45c541e9` 建立；审计提交 `351bb52f`；实现提交 `614fe1ca`、`3216158f`、`ae1b3f3a`、`2505ef9d`、`404f5cf0`。本轮在原生产工作台增加三线职责与阻塞总览、带来源 Hash 的新版组装报告、逐图人工确认和本地体验反馈导出。操作见[文字开放世界](/features/interactive/open-world)。无新增业务表或迁移，历史 v1 报告和旧发布保留，最终发布质量证据使用 v2 记录校准/视觉回执引用。

此处记录开发分支，不表示已合入 main、官网部署或新正式版本。G7-11 独立模型、G7-13 真人双结局、G7-14 真实问题修复版与旧档复测仍待外部证据；G7-15 的最终状态仍依赖 G7-14。WPS 云知识库不在本轮同步范围。

## 2026-10-12 专项交付 · 官网体验与导航

官网真实界面的源码交付见 [PR #122](https://github.com/yuanbw2025/storyforge/pull/122)：独立展示构建复用项目界面、工作台与示例，隔离浏览器存储并关闭模型配置和 AI 调用。普通下载版继续保留完整创作能力；没有新增业务表、迁移或改变作品归属。官网入口、青绿山水主题和公开工坊平台的主干交付见 [平台 PR #2](https://github.com/yuanbw2025/storyforge-platform/pull/2)。

[官网项目体验](https://storyforge-lab.com/storyforge/)已独立部署；顶部常驻导航已通过 [PR #126](https://github.com/yuanbw2025/storyforge/pull/126) 合入主干并自动部署。主干源码、固定线上体验包与正式版本仍分别核对；当前公开工坊提供目录与下载，在线投稿尚未开放。下方是本次整合前的分支核对快照，其中官网分支的未合并描述不能代替上述 PR 的当前状态。

## 2026-10-12 整合前核对快照

基线：远程 main `ce10e774`。完整枚举 31 个本地分支（含本轮维护分支）、48 个工作区，包含 detached。QQ 机器人指南已通过 [PR #123](https://github.com/yuanbw2025/storyforge/pull/123) 合入，且[知识库部署成功](https://github.com/yuanbw2025/storyforge/actions/runs/38239411813)；指南和更新日志已同步，本轮不重复补写。

- `feat/text-adventure-delivery-20261010`：20 个主干外提交，0 个仅本地，[草稿 PR #119](https://github.com/yuanbw2025/storyforge/pull/119) 仍未合并。此前记录的保图修订与任务恢复之外，新增备份导出账本索引、冻结场景与转录文本绑定、分支行动反馈、结局提示、分支播放与生成正文隔离、拒绝后恢复凭据保护。最新 PR head `38c5e1c8` 的[远端检查已通过](https://github.com/yuanbw2025/storyforge/actions/runs/38108748168)，不等于合入或上线。
- `fix/adventure-branch-transcript` 与 `fix/flagship-backup-export-index` 指向同一 head `5642c839`，均为上面文字冒险分支的祖先；备份索引与分支转录修复只记一次，不作为两个遗漏产品重复合并。
- `feat/website-experience-20261012`：4 个主干外提交，0 个仅本地，已推送至[草稿 PR #122](https://github.com/yuanbw2025/storyforge/pull/122)，尚未合并。实现独立展示构建中的真实界面体验及 AI 调用限制、展示入口隔离、知识库顶部导航；本轮未发现该 PR 的检查记录，不把分支中的入口描述写成已上线指南。
- `/Users/qinyingying/.codex/worktrees/character-chat-plan/storyforge`：观察到 5 个未提交条目，包含角色聊天开发方案、文档路由、权威清单与检查器调整。
- `/Users/qinyingying/.codex/worktrees/ttrpg-plan-20261012/storyforge`：观察到 8 个未提交条目，包含跑团开发方案、产品契约、能力基线、路由与检查器调整。上述两处仅登记观察范围，不表示方案已定稿或产品已实现。
- 旧首页 CSS 两处未提交、内置游戏旧工作区 72 项差异、归档测试缓存和其余历史分支仍按下方去重结论处理。没有提交、推送、合并或清理作者的开发工作。


## 2026-10-10 历史核对

本轮基线为远程 main `6da4c2dc`，完整枚举 25 个本地分支（含本轮维护分支）与 44 个工作区。下方 10 月 8 日快照保留作历史证据。

- PR #113（插件与创意工坊）、#115（节点维护与自由编排）、#118（未命名设定记录冲突修复）、#120（Codex 本机提供商）均已合入 main。工坊、节点和模型配置指南已由[官网部署](https://github.com/yuanbw2025/storyforge/actions/runs/38046659880)发布；合并不代表新正式版本或应用部署状态。
- `feat/text-adventure-delivery-20261010`：12 个主干外提交，0 个仅本地；已推送至[草稿 PR #119](https://github.com/yuanbw2025/storyforge/pull/119)，尚未合并。开发范围包括备份导入后的封存生产凭据恢复、实际任务结算、受控定稿修订、保留授权原图、缺少视觉凭据时的失败收口和存档作品版本显示。远端检查仍在运行，本轮只读取状态，不把开发实现当作已上线功能。
- `feat/codex-provider-merge-20261010` 的 1 个仅本地提交是同步流量归档的 merge；没有独有普通补丁，不是遗漏功能。正式提供商分支已合入 #120。
- 其余主干外历史分支的 head 与上次相同；旧备份、已迁移内置作品、旧开放世界架构仍按下方去重结论处理。两处开发工作区未提交范围未变，另有一处测试缓存；不重复提交、推送或合并这些内容。

## 历史快照（2026-10-08）

> 核对快照：2026-10-08 15:07（北京时间）· 远程 main `7629a7fa`。本页记录开发证据，不是已发布功能清单。

本轮完整核对 19 个本地分支（含本次知识库维护分支）和 41 个已登记工作区，包含 detached 与已移入归档目录的工作区。排除维护分支后，18 个分支中有 8 个 head 仍在主干之外。“仅本地提交”指未被已获取的任何 origin 分支包含的提交，不能直接当作遗漏功能数量。

## 2026-10-10 专项补充 · Codex 本机提供商

实现依据：[d492fe3e](https://github.com/yuanbw2025/storyforge/commit/d492fe3e)；交付与当前检查：[PR #120](https://github.com/yuanbw2025/storyforge/pull/120)。

分支 `feat/codex-provider-20261010` 增加基于 Codex app-server 的可选本机文本传输。检测并复用现有 ChatGPT 登录，无需 API Key，候选审查与采纳继续由现有 StoryForge 流程管理。操作见[模型配置](/getting-started/model-config)。合并、CI 和官网文档部署需分别核对；本条不刷新下方旧分支清单。

## 2026-10-10 · 节点自由编排预览

[PR #115](https://github.com/yuanbw2025/storyforge/pull/115) 在原节点维护基础上补双向拖线、搜索兼容节点、画布新建、断线重连和提示词选择。节点维护与自由编排通过本 PR 交付；请按 PR 的最新完整检查和合并状态判断交付，在线部署需单独核对。操作与限制见[节点创作](/features/nodes)。

## 10 月 8 日 · 长篇节点维护历史开发记录

10 月 8 日核对时，`feat/longform-node-experience-20261008` 正在独立工作树验证节点作者要求、候选修改和拒绝的保存、局部执行、固定角色采纳、中断恢复与窄屏视图。当时该分支尚未合入主干；当前交付状态以 PR #115 为准，不能据历史快照声明线上已更新。跨模式、非法连接与备份删除路径由隔离浏览器验收；所有官方长篇模板的完整生产验收仍待完成。详见[节点创作](/features/nodes)。

## 2026年10月9日专项补充 插件与创意工坊

插件 1.0 体验版通过 PR #113 交付，基础实现为 [53c276f3](https://github.com/yuanbw2025/storyforge/commit/53c276f3)，交付与评审见 [PR #113](https://github.com/yuanbw2025/storyforge/pull/113)。新增[工坊能力说明](/workshop/)、安装与开发教程、AI 指令与 Skill 资料包、发布维护和恢复流程；应用内提供帮助及下载入口。请按 PR 的最新检查与合并状态判断交付，官网部署需单独核对。下方保留 2026-10-08 的历史分支快照，其中的未合并状态和旧 CI 结果不代表当前状态。

## 已进入主干

- [PR #107](https://github.com/yuanbw2025/storyforge/pull/107)：游戏生产分工与生命周期文档，以及长篇候选保存后的审阅保护。
- [PR #108](https://github.com/yuanbw2025/storyforge/pull/108)：首次加载制作进度时保留已输入的任务修订稿。
- [PR #109](https://github.com/yuanbw2025/storyforge/pull/109)：首页布局、文字显示及世界起源中的统一力量体系入口。原“本地未推送”记录已失效。
- [PR #110](https://github.com/yuanbw2025/storyforge/pull/110)：《末班来信》预制漫画动态样片；对应知识库说明已通过[官网部署](https://github.com/yuanbw2025/storyforge/actions/runs/37356743763)。样片不代表漫画生产自动获得同等动画能力。
- [PR #111](https://github.com/yuanbw2025/storyforge/pull/111)：三款内置叙事游戏已合入主干，包含慢帧移动与暂停场景修复；原“待合并、CI 失败”和活动工作区的临时未提交记录已由后续提交取代。Word 导入的间接依赖安全修复也已合入，最新主干[完整 CI](https://github.com/yuanbw2025/storyforge/actions/runs/37477830226) 已通过。

操作说明见[更新日志](/updates/changelog)、[长篇设定](/features/longform/planning)、[候选与恢复](/guides/ai-workflow)。合入 main、应用部署与知识库部署分别核对，不把合并时间当成正式版本发布日期。

## 历史快照中的主干外分支（非当前状态）

- `feat/plugin-workshop-v1-20261008`：主干外 1 个提交，0 个仅本地，工作区干净。

  `53c276f3` 已推送到[草稿 PR #113](https://github.com/yuanbw2025/storyforge/pull/113)，尚未合并。16:14（北京时间）补查确认[远端 CI 失败](https://github.com/yuanbw2025/storyforge/actions/runs/37734889246)：229 项浏览器用例通过、1 项失败、2 项跳过；文字开放世界完整旅程等待战斗结果失败，原因待定位。插件与本地创意工坊体验版含 12 个参考包；本地测试通过不等于上线。完整范围、试用步骤、数据保护与验收边界见[体验版简报](/updates/plugin-workshop-v1)。

- `feat/builtin-3d-adventure`：主干外 9 个提交，其中 9 个仅在本地。

  三款内置作品的旧本地开发，相关作品已通过 PR #111 迁移到主干。旧提交身份与实现有差异，不直接重复合并，也不把三个作品重新列为未交付。

- `feat/mist-harbor-builtin`：主干外 1 个提交，其中 1 个仅在本地。

  `6ddbdb8c`：雾港 AVG 音效、配乐与录制文案；归档工作区中的未推送提交，是否仍需采用待核对。

- `fix/avg-production-world-media-reuse`：主干外 1 个提交，其中 1 个仅在本地。

  `618d388e`：冻结世界媒资复用，也被旧开放世界架构分支包含；只保留一项待核对内容。

- `codex/backup-text-open-world-before-main-sync-20260906-3f38495f`：主干外 45 个提交，其中 45 个仅在本地。

  旧备份，43 个普通补丁与主干等价；剩余差异包含历史文档及生成元数据，不能按 SHA 数字重复合并。

- `feat/public-product-presentation`：主干外 53 个提交，其中 53 个仅在本地。

  旧开放世界生产分支，45 个普通补丁与主干等价；其余来源、规则、主角、故事架构及文档差异仍需结合后续实现判断。

- `feat/text-open-world-product-architecture`：主干外 38 个提交，其中 38 个仅在本地。

  旧开放世界架构，部分已被后续实现覆盖；不是 38 项缺失功能，不恢复旧产品边界。

- `refactor/storyforge-bronze-ui`：主干外 3 个提交，其中 0 个仅在本地。

  已推送的历史 UI 分支，[PR #84](https://github.com/yuanbw2025/storyforge/pull/84) 尚未合并；不据此替换当前界面指南。

## 未提交内容与归档去重

- `feat/builtin-games-release`：观察到 72 个状态条目，涉及内置作品、入口、素材、依赖和文档，与已合入的 PR #111 迁移范围关联；保留为旧工作区差异，不能按文件数当作遗漏功能，暂存与未暂存文件不是已验收发布快照。
- `codex/wechat-articles-screenshots-20260922`：两份首页/工作区 CSS 未提交，仍需区分截图调整与正式产品修改。
- `feat/character-chat-recording`：78 个未跟踪条目均在 `.vite-e2e-cache/`，仅为测试缓存。
- `feat/character-chat-optimization-20261006`：核对时没有独立功能提交或未提交文件，分支名称不能证明优化已完成。

此前按维护者要求清理了 74 个旧分支引用，并将 33 个旧工作区移入归档目录；目录仍存在不等于分支仍在开发。归档中的 detached `c5e04d3c` 仅保留独有 merge 历史，相对合并基线没有文件差异。9 月 12 日 UI 重建的 detached `e08ffd7e` 已由维护者明确废弃，不再列为待补交功能。旧文字冒险修订中的等价补丁已去重，不重新提出合并。

本轮维护不提交、推送、合并或清理上述开发工作，也不修改作者浏览器数据。历史记录完整保留在 [2026-10-04 核对快照](/updates/development-status-20261004)，该快照不参与本地搜索，不代表当前待办。

## 每轮基线同步

每次维护先获取最新远程引用，再把维护分支同步至最新主干并核对新增变化；仅获取远程引用不等于工作分支已更新。提交和合并前再次复核主干，主干变化时补查并重跑受影响验证。作者活动工作区只读检查，维护在独立工作树执行。

继续阅读：[更新日志](/updates/changelog) · [版本与兼容](/updates/compatibility)。
