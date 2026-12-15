import { lazy, Suspense, useCallback, useContext, useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { liveQuery } from 'dexie'
import { useLocation, useNavigate } from 'react-router'
import type { McpGrantScope } from '../../../scripts/storyforge-mcp/catalog.mjs'
import { allowsMcpWorkshopTools, type WorkshopTool } from '../../../scripts/storyforge-mcp/workshop-tools.mjs'
import { describeTaskLengthPlanV1 } from '../../lib/ai/author-length-intent'
import { useAIStream } from '../../hooks/useAIStream'
import { useTranslation } from '../../i18n'
import { subscribeClientAccount } from '../../lib/account/client-account'
import { ClientAccountWindowContext } from '../account/account-window'
import { communityClientConfig } from '../../lib/community-works/config'
import CommunitySnapshotPreview from '../community-works/CommunitySnapshotPreview'
import { feedbackStageLabels } from '../../lib/feedback/followup-contract'
import { ACCEPT_ATTR, UNARCHIVED_TEXT_LAYER_NOTICE_V1 } from '../../lib/doc-parser'
import { REFERENCE_DUPLICATE_RULE_V1 } from '../../lib/import/dedup'
import { WORKSHOP_PREFERENCES_CHANGED, WORKSHOP_PREVIEW_KEY, workshopPreviewEnabled } from '../../lib/extensions/workshop-preferences'
import type { TextOpenWorldCreatorBriefAcknowledgementsV1 } from '../../lib/open-world/creator-brief'
import type { TextOpenWorldCreatorPreflightAcknowledgementV1 } from '../../lib/open-world/creator-production-preflight'
import type { TextOpenWorldCreatorPublicationAcknowledgementV1 } from '../../lib/open-world/creator-release'
import { isTextOpenWorldExperienceFeedbackConfirmedV1, TEXT_OPEN_WORLD_FEEDBACK_CATEGORIES_V1,
  type TextOpenWorldExperienceFeedbackDraftV1 } from '../../lib/open-world/experience-feedback-form'
import type { McpCreatorMediaAcknowledgement } from '../../lib/storyforge-mcp/open-world-creator-media'
import type { McpAvgAudioObservation, McpAvgAudition } from '../../lib/storyforge-mcp/avg-media-stage'
import type { McpModelConnectionDraft } from '../../lib/storyforge-mcp/model-settings'
import type { McpGitHubConnectionDraft } from '../../lib/storyforge-mcp/device-cloud-backup'
import type { PreparedMcpDocument } from '../../lib/storyforge-mcp/document-import'
import { CREATOR_QUALITY_CHECKS, creatorQualityChecksComplete, type McpCreatorQualityChecks } from '../../lib/storyforge-mcp/open-world-creator-quality-checks'
import { isMcpProductPlaytestConfirmed } from '../../lib/storyforge-mcp/production-playtest-attestation'
import { createTextAdventurePlaytestAssessmentDraft, prepareTextAdventurePlaytestAssessment } from '../../lib/product-production/playtest-assessment'
import { TextAdventurePlaytestAssessmentFields } from '../product/TextAdventurePlaytestAssessmentFields'
import { McpApplication, type McpApproval, type McpPerformanceLabActivity } from '../../lib/storyforge-mcp/application'
import type { CommunityRecruitmentDraft } from '../../lib/storyforge-mcp/community-recruitment'
import { McpAuthorWindow } from '../../lib/storyforge-mcp/author-window'
import { prepareMcpGrant, readMcpAccount } from '../../lib/storyforge-mcp/authorization'
import { captureMcpWorkshopSafeModeStartup } from '../../lib/storyforge-mcp/workshop-safe-mode'
import {
  mcpStdioConfiguration, openMcpWindow, publishMcpWorkshopTools, readMcpPublicCommunity, receiveMcpDelivery, replyToMcpDelivery, revokeMcpWindow,
} from '../../lib/storyforge-mcp/channel'
import { McpContext, type McpAuthorizationRequest, type McpConnection, type McpSettingsContext } from '../../lib/storyforge-mcp/connection-context'
import { PROVIDER_PRESETS, type Project } from '../../lib/types'
import { WORLD_PACKAGE_USES, type WorldPackageUse } from '../../lib/types/world-sharing'
import { ATLAS_LAYER_LABELS, type AtlasLayers } from '../../lib/world-map/atlas/layers'
import { IS_MODEL_DISABLED_BUILD } from '../../lib/showcase/policy'
import { ensureFolderPermission, isFSASupported, pickFolder } from '../../lib/storage/folder-backup'
import { CsvPreviewCardV1, DocxPreviewCardV1 } from '../system/import/ImportDocOverview'

const AvgReferencePreview = lazy(() => import('../avg/MediaAssetPreview'))
const AvgVoiceAudition = lazy(() => import('../avg/VoiceAuditionPlayer'))
const AvgSoundAudition = lazy(() => import('../avg/SoundAuditionPlayer'))

async function updateWorkshopCatalog(connection: McpConnection, tools: WorkshopTool[]) {
  const key = JSON.stringify(tools.map(tool => tool.name).sort())
  const signal = connection.controller.signal
  if (signal.aborted || key === connection.workshopCatalogKey) return
  connection.workshopCatalogKey = key
  await publishMcpWorkshopTools(connection.window, ++connection.workshopCatalogSequence, tools, signal)
}

const APPROVAL_TITLES: Record<McpApproval['name'], string> = {
  storyforge_character_generation_read: '披露新角色候选或模型原答',
  storyforge_character_supplement_read: '披露角色维度候选或模型原答',
  storyforge_work_storyline_progress_read: '披露故事线映射候选或模型原答',
  storyforge_work_character_driven_run_read: '披露角色驱动任务中的原件',
  storyforge_work_character_revision_read: '披露角色改动任务的原始证据',
  storyforge_work_character_revision_plan_copy: '复制角色重规划方案',
  storyforge_character_relation_graph_read: '披露原生角色关系图',
  storyforge_character_relation_extract_read: '披露角色关系候选或模型原答',
  storyforge_character_generation_start: '通过原生角色 Agent 生成新角色',
  storyforge_character_generation_change: '确认新角色候选的编辑、采纳或拒绝',
  storyforge_character_supplement_start: '生成所选角色维度的候选',
  storyforge_character_supplement_change: '确认角色维度候选的编辑、采纳或拒绝',
  storyforge_work_storyline_progress_start: '映射当前章节的故事线进度与交汇',
  storyforge_work_storyline_progress_change: '确认故事线映射候选的编辑、采纳或拒绝',
  storyforge_work_character_driven_run_start: '从角色生成卷纲和章纲候选',
  storyforge_work_character_driven_run_change: '确认角色驱动任务的候选决定',
  storyforge_work_character_revision_start: '分析角色改动的三种方案',
  storyforge_work_character_revision_change: '应用所选修订或拒绝角色改动候选',
  storyforge_character_relation_extract_start: '运行原生角色关系抽取',
  storyforge_character_relation_extract_change: '确认、拒绝或续接角色关系候选的采纳',
  storyforge_node_run_recover: '找回原节点运行结果',
  storyforge_node_run_resume: '从已确认的节点断点继续',
  storyforge_node_run_control: '暂停或取消原生活动节点运行',
  storyforge_ttrpg_online_room_manage: '确认在线跑团邀请或主持权交接',
  storyforge_library_open: '打开选定的作品或世界',
  storyforge_device_memory_workspace_set: '启停本机记忆工作区（所有项目）',
  storyforge_device_appearance_set: '更改本机 StoryForge 外观',
  storyforge_device_account_control: '确认本机账号操作',
  storyforge_device_update_control: '确认客户端更新操作',
  storyforge_work_cover_export: '披露已保存的作品封面',
  storyforge_work_cover_upload: '使用你选取的图片保存作品封面',
  storyforge_work_cover_remove: '备份并移除已保存的作品封面',
  storyforge_work_cover_image_generate: '生成这部长篇的封面候选',
  storyforge_work_cover_image_read: '披露这份封面原件',
  storyforge_work_cover_image_select: '选中已返回的封面候选',
  storyforge_work_cover_image_adopt: '将这张原图采用为作品封面',
  storyforge_work_cover_image_recover: '恢复这次封面请求保存的图片',
  storyforge_work_cover_image_stop: '结束这次封面请求的等待',
  storyforge_short_novel_expand: '扩写为长篇',
  storyforge_work_task_center_open: '打开此原生任务或它的作品工作台',
  storyforge_project_folder_snapshot_save: '将完整工作区快照保存到已绑定文件夹',
  storyforge_project_folder_bind: '选取此工作区的存储文件夹',
  storyforge_project_folder_reauthorize: '重新授权当前工作区的存储文件夹',
  storyforge_project_folder_clear: '解除此工作区的文件夹关联',
  storyforge_project_import_folder: '从选定目录恢复原工作区',
  storyforge_project_folder_check_read: '披露此工作区的原生文件夹差异报告',
  storyforge_project_folder_sync: '将已核对的项目改动写入绑定文件夹',
  storyforge_project_folder_resolve_project: '保留文件历史并用项目内容解决已核对的冲突',
  storyforge_project_folder_file_candidates: '披露工作区文件的原生改动候选',
  storyforge_project_folder_file_adopt: '采纳已核对的本地文件改动',
  storyforge_project_folder_missing_chapters_delete: '确认删除目录中缺失的章节',
  storyforge_character_lifecycle_generate: '核对证据并生成角色状态候选',
  storyforge_character_lifecycle_candidate_read: '披露已保存的角色状态候选',
  storyforge_character_lifecycle_response_read: '披露角色状态模型原答',
  storyforge_character_lifecycle_revise: '保存作者修订后的角色状态候选',
  storyforge_work_character_driven_read: '披露原角色驱动方案及卷章候选',
  storyforge_work_character_driven_change: '核对角色驱动方案或角色弧光修改',
  storyforge_work_character_driven_remove: '核对删除方案及子版本影响',
  storyforge_work_character_driven_adopt_volumes: '确认将选中的原候选卷导入大纲',
  storyforge_character_lifecycle_decide: '确认采纳或拒绝角色状态候选',
  storyforge_device_prompt_asset_read: '向连接的客户端披露此提示词模板',
  storyforge_device_prompt_asset_change: '更改本机 StoryForge 提示词模板',
  storyforge_device_prompt_library_change: '审核题材包切换或个人提示词库导入',
  storyforge_device_prompt_export_all: '向连接的客户端导出所选提示词库的全部内容',
  storyforge_node_workflow_experiment: '审核当前项目的提示词实验步骤',
  storyforge_device_workflow_read: '向连接的客户端披露此提示词工作流',
  storyforge_device_workflow_change: '更改本机 StoryForge 提示词工作流',
  storyforge_work_style_start: '使用选定语料生成文风画像候选',
  storyforge_work_style_read: '披露指定文风候选或模型原答',
  storyforge_work_style_control: '决定所选文风学习运行',
  storyforge_work_style_profile_read: '披露当前作品的文风画像与样本',
  storyforge_work_style_profile_change: '编辑当前作品的文风画像与样本',
  storyforge_document_reference_read: '披露选中的项目参考信息',
  storyforge_document_reference_imported_read: '披露项目书架的指定栏目',
  storyforge_document_reference_edit: '确认修改项目参考信息',
  storyforge_document_reference_remove: '确认备份并移除项目参考',
  storyforge_document_reference_analysis_discard: '确认移除选中的拆书分析版本',
  storyforge_document_reference_analysis_read: '披露指定书架分析报告和分块结果',
  storyforge_document_reference_analysis_activate: '激活指定书架分析版本',
  storyforge_document_reference_analysis_prepare: '保存作者选取的拆书原文',
  storyforge_document_reference_analysis_resume: '开始或续跑指定版本的拆书分析',
  storyforge_document_reference_derived_start: '生成指定拆书版本的派生候选',
  storyforge_document_reference_derived_read: '披露指定拆书候选或模型原答',
  storyforge_document_reference_derived_decide: '确认指定拆书候选的处理方式',
  storyforge_work_style_calibration_start: '生成基于当前文风画像的校准稿',
  storyforge_work_style_calibration_read: '披露校准稿或原始模型答复',
  storyforge_work_style_calibration_save: '保存作者确认的校准反馈或改稿样本',
  storyforge_device_model_config_change: '更改本机 StoryForge 模型配置',
  storyforge_device_usage_clear: '清空选定的 AI 消耗统计',
  storyforge_device_model_connection_test: '运行一次本机模型最小连接测试',
  storyforge_device_model_connection_edit: '在本机填写 StoryForge 模型连接',
  storyforge_device_codex_control: '管理 StoryForge 的本机 Codex 连接',
  storyforge_device_model_metadata_refresh: '读取当前模型连接的服务元数据',
  storyforge_workspace_create: '创建工作区',
  storyforge_workspace_open: '打开工作区页面',
  storyforge_workspace_section_open: '打开指定的创作项目页面',
  storyforge_workspace_search: '搜索并披露当前工作区的匹配内容',
  storyforge_workspace_update_metadata: '修改作品或世界资料',
  storyforge_work_info_description_read: '共享原作品简介',
  storyforge_work_info_update: '核对并保存作品基本信息',
  storyforge_project_import_backup: '导入完整项目备份',
  storyforge_project_import_backup_folder: '从文件夹导入项目备份',
  storyforge_project_import_workspace_package: '从工作区包恢复原工作区',
  storyforge_project_import_original: '将原文导入为独立长篇',
  storyforge_project_import_world_package: '导入可编辑的独立世界副本',
  storyforge_work_append_original: '将原文追加到当前长篇',
  storyforge_document_import_prepare: '准备文档导入并保存原件',
  storyforge_document_import_parse_next: '用模型解析下一原文分块',
  storyforge_document_import_candidate_read: '向连接的客户端披露文档候选',
  storyforge_document_import_response_export: '向连接的客户端披露原始文档解析答复',
  storyforge_document_import_candidate_adopt: '采纳选定的文档解析候选',
  storyforge_document_import_reference_analysis_start: '开始已确认导入参考的原生拆书',
  storyforge_document_import_apply_to_project: '将已确认的导入参考复用到项目设定库',
  storyforge_document_import_apply_to_reference: '将已确认的设定导入复用为项目参考',
  storyforge_document_import_cancel: '取消所选文档导入并保留原件',
  storyforge_document_import_clear: '清理所选文档导入会话及本机原件',
  storyforge_document_import_codex_review: '读取导入报告中等待审查的词条',
  storyforge_document_import_codex_adopt: '将选定的文档词条候选采纳到项目',
  storyforge_document_import_report_export: '向连接的客户端导出原生导入报告',
  storyforge_document_import_original_export: '向连接的客户端导出原件',
  storyforge_document_import_original_restore: '恢复导入会话的原件',
  storyforge_project_export_backup: '导出完整项目备份',
  storyforge_project_export_workspace_package: '导出工作区包',
  storyforge_project_cloud_backup_restore: '从 GitHub 云备份恢复为新工作区',
  storyforge_project_cloud_backup_upload: '上传完整工作区备份到 GitHub Gist',
  storyforge_project_cloud_backup_end_waiting: '结束等待本次云备份结果',
  storyforge_community_work_submit: '向社区作品集提交待审稿件',
  storyforge_device_community_works_action: '撤回或申诉社区投稿',
  storyforge_community_creator_submit: '将本人作品的发行物提交社区审核',
  storyforge_community_creator_withdraw: '撤回本人作品的发行申请',
  storyforge_community_lfg_change: '处理社区跑团招募',
  storyforge_community_lfg_prepare_room: '准备已接受邀请的在线房间',
  storyforge_ttrpg_online_room_connect: '连接原生在线跑团房间',
  storyforge_ttrpg_online_room_command: '用当前席位发送在线跑团命令',
  storyforge_ttrpg_online_room_connection: '恢复或离开在线跑团房间',
  storyforge_device_feedback_submit: '向 StoryForge 维护者发送反馈',
  storyforge_device_feedback_diagnostics: '向授权客户端共享脱敏故障摘要',
  storyforge_device_feedback_action: '管理本机反馈进展',
  storyforge_device_cloud_backup_restore: '从 GitHub 账户恢复备份为新工作区',
  storyforge_device_cloud_backup_control: '更改本机 GitHub 云备份设置',
  storyforge_project_snapshot_create: '在版本历史创建手动快照',
  storyforge_project_auto_snapshot_retry: '重试当前工作区的自动快照',
  storyforge_project_snapshot_restore: '将指定快照恢复为新工作区',
  storyforge_project_snapshot_export: '向连接的客户端披露快照原件',
  storyforge_project_snapshot_delete: '永久删除指定备份快照',
  storyforge_work_chapter_open: '核对要进入的正式章纲',
  storyforge_workspace_delete: '永久删除选定工作区或作品',
  storyforge_world_work_select: '更换世界的当前作品',
  storyforge_workshop_open: '打开创意工坊',
  storyforge_workshop_safe_mode: '设置此 StoryForge 窗口的工坊安全模式',
  storyforge_workshop_community_catalog: '读取社区插件目录',
  storyforge_workshop_install_file: '安装选定的插件文件',
  storyforge_workshop_install_catalog: '从工坊目录安装插件',
  storyforge_workshop_uninstall: '卸载指定版本的插件包',
  storyforge_extension_open: '打开作品或世界的插件入口',
  storyforge_extension_change: '更改作品或世界的插件配置',
  storyforge_extension_record_read: '向连接的客户端披露插件记录原件',
  storyforge_extension_tool_start: '确认工坊外部工具请求',
  storyforge_extension_tool_read: '向连接的客户端披露外部工具结果',
  storyforge_extension_tool_task: '确认已登记的外部任务操作',
  storyforge_extension_ai_start: '提交插件 AI 内容生产任务',
  storyforge_extension_ai_read: '向连接的客户端披露插件 AI 原件',
  storyforge_extension_ai_change: '确认插件 AI 任务变更',
  storyforge_extension_publication_apply: '导入已核对的工坊内容',
  storyforge_extension_publication_read: '向连接的客户端披露已保存的工坊内容',
  storyforge_extension_workflow_copy: '复制工坊节点流程到当前作品',
  storyforge_longform_draft_start: '炉娘一键写长篇初稿',
  storyforge_longform_draft_continue: '继续炉娘长篇初稿',
  storyforge_longform_draft_read: '披露炉娘长篇初稿原件',
  storyforge_longform_draft_control: '暂停、停止或结束长篇初稿任务',
  storyforge_longform_draft_adopt: '采纳长篇初稿为新卷',
  storyforge_longform_book_start: '炉娘一键写全书',
  storyforge_longform_book_continue: '继续炉娘全书初稿',
  storyforge_longform_book_read: '披露炉娘全书初稿原件',
  storyforge_longform_book_control: '暂停、停止或结束全书初稿任务',
  storyforge_longform_book_adopt: '采纳全书到当前作品',
  storyforge_longform_conversation_read: '披露炉娘会谈原件',
  storyforge_longform_voice_change: '操作当前炉娘语音',
  storyforge_longform_voice_transcript_read: '共享本次麦克风识别文字',
  storyforge_longform_conversation_send: '提交炉娘会谈请求',
  storyforge_longform_conversation_summary: '保存炉娘会谈的需求摘要',
  storyforge_longform_conversation_start: '开始炉娘待确认的创作计划',
  storyforge_longform_conversation_stop: '停止等待炉娘当前请求',
  storyforge_longform_conversation_resume: '继续炉娘原有的创作执行',
  storyforge_longform_candidate_change: '确认炉娘会谈候选操作',
  storyforge_work_export_text: '导出当前小说正文',
  storyforge_work_chapter_read: '读取已保存的小说章节',
  storyforge_work_editor_read_selection: '共享当前正文选区',
  storyforge_work_text_comparison_copy: '复制当前对照的完整一侧',
  storyforge_work_markdown_source_view: '切换项目 Markdown 源码视图',
  storyforge_work_markdown_source_copy: '复制项目 Markdown 源码',
  storyforge_work_markdown_source_edit_open: '打开项目 Markdown 源码编辑器',
  storyforge_work_editor_context_read: '共享章节上下文预览',
  storyforge_work_editor_settings_search: '确认披露本章的设定查询结果',
  storyforge_work_editor_mode_change: '切换当前正文的编辑模式',
  storyforge_work_editor_position_change: '在当前正文定位或选择文字',
  storyforge_work_editor_history: '执行原生正文撤销或重做',
  storyforge_work_editor_replace_selection: '替换当前正文选区',
  storyforge_work_editor_insert_text: '在当前正文光标处插入文字',
  storyforge_work_editor_format: '修改当前正文的富文本格式',
  storyforge_work_layout_change: '调整当前作品的可见侧栏',
  storyforge_work_chapter_save: '保存作者确认的章节正文',
  storyforge_work_chapter_perspective_change: '修改本章叙事视角角色',
  storyforge_work_chapter_status_change: '修改章节状态',
  storyforge_longform_completion_commit: '全书验收与交付',
  storyforge_work_note_read: '共享作者笔记或便签原文',
  storyforge_work_note_change: '修改作者笔记或便签',
  storyforge_work_outline_read: '披露已保存的大纲摘要',
  storyforge_story_core_field_read: '披露选定的故事核心字段',
  storyforge_story_core_field_save: '保存作者确认的故事核心字段',
  storyforge_story_core_generate: '生成故事核心字段候选',
  storyforge_story_core_candidate_read: '披露故事核心候选',
  storyforge_story_core_response_read: '披露故事核心模型原答',
  storyforge_story_core_candidate_revise: '修订故事核心候选',
  storyforge_story_core_candidate_decide: '处理选定的故事核心候选',
  storyforge_work_outline_review: '审校本卷章纲，按本次确认的范围处理',
  storyforge_work_outline_write: '保存作者确认的大纲改动',
  storyforge_work_outline_generation_start: '确认生成卷章大纲',
  storyforge_work_outline_generation_read: '确认披露原大纲结果',
  storyforge_work_outline_generation_change: '核对大纲候选的作者决定',
  storyforge_work_outline_batch_start: '确认跨卷生成章纲',
  storyforge_work_outline_batch_read: '披露该卷的候选或模型原答',
  storyforge_work_outline_batch_change: '核对跨卷章纲的作者决定',
  storyforge_work_scene_outline_read: '披露已保存的场景细纲',
  storyforge_work_scene_outline_acknowledge_summary: '确认已按当前章纲复核细纲',
  storyforge_work_scene_outline_workshop_read: '披露章纲工坊中的原件',
  storyforge_work_scene_outline_workshop_change: '操作当前章节的五阶段章纲工坊',
  storyforge_work_scene_outline_workshop_generate: '运行章纲工坊的当前步骤',
  storyforge_work_scene_outline_coordination_apply: '核对场景细纲与情感节拍的协调改动',
  storyforge_work_scene_outline_write: '保存作者确认的场景细纲改动',
  storyforge_work_scene_outline_batch_start: '核对批量生成的章节',
  storyforge_work_scene_outline_batch_read: '披露本批次的原生结果',
  storyforge_work_scene_outline_batch_change: '处理本批次的章节候选或停止任务',
  storyforge_work_outline_chunked_start: '核对精细章纲的原卷和分块设置',
  storyforge_work_outline_chunked_read: '披露精细章纲会话的原始内容',
  storyforge_work_outline_chunked_change: '处理原卷的精细章纲进度',
  storyforge_work_retrieval_read: '核对资料库、字段原文或节点召回记录',
  storyforge_work_retrieval_policy: '更改资料库文档或字段的召回策略',
  storyforge_work_retrieval_index: '维护当前作品的检索块和派生摘要',
  storyforge_fact_memory_export: '导出当前作品的事实和派生记忆 Markdown',
  storyforge_fact_candidate_import: '导入事实差异为待确认候选',
  storyforge_work_constitution_generate: '从已登记的设定来源扫描世界宪法候选',
  storyforge_work_constitution_read: '披露世界宪法候选及原始设定证据',
  storyforge_work_constitution_change: '核对世界宪法扫描决定（写入后仍需逐条确认事实）',
  storyforge_work_annotation_generate: '从明确选择的原文生成叙事注释候选',
  storyforge_work_annotation_read: '披露叙事注释候选和模型原答',
  storyforge_work_annotation_change: '核对叙事注释修订、采纳或结束请求',
  storyforge_fact_read: '披露选定事实和来源证据',
  storyforge_fact_decide: '核对并处理选定的事实',
  storyforge_work_knowledge_read: '披露所选角色认知事件原件',
  storyforge_work_knowledge_create: '核对并保存角色认知候选',
  storyforge_work_knowledge_decide: '核对并决定角色认知候选',
  storyforge_work_knowledge_projection_read: '披露所选角色的章前认知',
  storyforge_work_inventory_read: '披露所选物品流水原件',
  storyforge_work_inventory_write: '核对持有人、流水和变更后的持有量',
  storyforge_work_inventory_generate: '核对模型和章节范围后提取物品流水',
  storyforge_work_inventory_resume: '从原检查点继续提取物品流水',
  storyforge_work_inventory_candidate_read: '披露所选物品流水候选',
  storyforge_work_inventory_response_read: '披露物品提取的逐字模型原答',
  storyforge_work_inventory_adopt: '核对并采纳所选物品流水',
  storyforge_work_inventory_abandon: '拒绝候选或放弃尚未采纳的物品提取',
  storyforge_work_state_read: '披露原生状态卡或字段原件',
  storyforge_work_state_write: '核对状态字段并确认保存',
  storyforge_work_state_export: '确认导出作品状态文本',
  storyforge_work_emotion_read: '披露本章的情感节拍卡原件',
  storyforge_work_emotion_write: '核对本章情感节拍与修改',
  storyforge_work_emotion_generate: '核对本章来源与连接后生成情感节拍',
  storyforge_work_emotion_candidate_read: '披露所选原生情感节拍候选',
  storyforge_work_emotion_response_read: '披露情感节拍逐字模型原答',
  storyforge_work_emotion_decide: '核对并决定情感节拍候选',
  storyforge_work_emotion_abandon: '确认结束本章尚无候选的情感节拍运行',
  storyforge_scene_verify_generate: '核对场景和资料后执行场景考证',
  storyforge_scene_verify_report_read: '披露所选场景考证报告原文',
  storyforge_scene_verify_stop: '停止所选场景考证',
  storyforge_work_impact_read: '披露本章的影响图、处理计划和作者复核记录',
  storyforge_work_impact_review: '核对并记录本章影响项的作者决定',
  storyforge_work_impact_handoff_start: '核对目标并开始改稿影响交接',
  storyforge_work_impact_handoff_complete: '核对实际修正并重新生成影响计划',
  storyforge_work_impact_handoff_plan_read: '向客户端披露修正后保存的原生重规划',
  storyforge_work_impact_stale_apply: '核对并标记证据已经失效的事实',
  storyforge_work_impact_patch_create: '核对后续章纲修改并创建修订候选',
  storyforge_work_impact_patch_candidate_read: '披露后续章纲修订候选原件',
  storyforge_work_impact_patch_decide: '核对并决定后续章纲修订候选',
  storyforge_work_impact_rebuild_start: '核对并重建受影响的检索块与摘要',
  storyforge_work_impact_rebuild_resume: '核对并继续原来的检索与摘要重建',
  storyforge_work_impact_regeneration_start: '确认按原影响计划生成重建候选',
  storyforge_work_consistency_start: '确认运行原生一致性审计',
  storyforge_work_consistency_read: '确认披露原生一致性审计原件',
  storyforge_work_consistency_resume: '确认继续保存原一致性报告',
  storyforge_work_impact_regeneration_read: '披露重建候选或模型原答',
  storyforge_work_impact_regeneration_decide: '核对原生重建候选及作者决定',
  storyforge_work_memory_read: '披露原生章节记忆和证据',
  storyforge_work_memory_review: '核对并保存所选计划正文对账决定',
  storyforge_work_memory_foreshadow: '核对对账条目并保存为伏笔',
  storyforge_work_memory_generate: '核对来源与连接后生成章节记忆候选',
  storyforge_work_memory_candidate_read: '披露原生章节记忆候选',
  storyforge_work_memory_response_read: '披露章节记忆逐字模型原答',
  storyforge_work_memory_decide: '核对并决定章节记忆候选',
  storyforge_work_memory_abandon: '确认结束尚无候选的章节记忆运行',
  storyforge_location_read: '披露选定地点主档',
  storyforge_location_write: '核对并保存地点主档变更',
  storyforge_geography_read: '披露地理总述和地点树原件',
  storyforge_geography_change: '核对并保存地理设定',
  storyforge_geography_concept_generate: '按当前地理与世界设定生成 SVG 概念地图',
  storyforge_geography_concept_export: '披露当前概念地图 SVG 原件',
  storyforge_geography_image_prompt_export: '披露原生地图图像提示词',
  storyforge_geography_image_prompt_copy: '复制已保存地理的原生图像提示词',
  storyforge_codex_entry_read: '披露选定词条原件',
  storyforge_codex_entry_change: '核对并保存设定词条',
  storyforge_codex_category_read: '披露词条分类与字段定义',
  storyforge_codex_category_change: '核对词条分类变更',
  storyforge_codex_production_start: '确认词条 AI 拆分或补全',
  storyforge_codex_production_read: '披露词条生产原件',
  storyforge_codex_production_control: '确认词条候选或恢复任务',
  storyforge_character_read: '披露选定的角色主档',
  storyforge_character_create: '核对并新建角色',
  storyforge_character_update: '核对并保存角色主档',
  storyforge_character_remove: '核对原生引用并删除角色',
  storyforge_character_relation_read: '披露选定的角色关系',
  storyforge_character_relation_create: '核对并建立角色关系',
  storyforge_character_relation_update: '核对并修改角色关系',
  storyforge_character_relation_remove: '核对并删除角色关系',
  storyforge_story_arc_read: '披露选定故事线、进度和交汇',
  storyforge_story_arc_create: '核对并新建故事线',
  storyforge_story_arc_update: '核对并保存故事线',
  storyforge_story_arc_remove: '核对并删除整条故事线',
  storyforge_story_arc_stage_edit: '核对并保存故事阶段变更',
  storyforge_story_arc_generate: '生成主支线候选',
  storyforge_story_arc_candidate_read: '披露故事线原生候选',
  storyforge_story_arc_response_read: '披露故事线模型原答',
  storyforge_story_arc_candidate_revise: '核对并修订故事线候选',
  storyforge_story_arc_candidate_decide: '采纳或拒绝故事线候选',
  storyforge_node_flow_read: '披露选定节点图',
  storyforge_node_flow_create: '核对并创建节点图',
  storyforge_node_flow_edit: '核对并保存节点画布操作',
  storyforge_node_flow_remove: '核对并删除节点图',
  storyforge_node_legacy_workflow_copy: '把这个提示词实验复制成当前作品的正式节点图',
  storyforge_node_flow_open: '打开指定的原生节点图',
  storyforge_node_run_read: '披露选定节点运行原件',
  storyforge_node_run_start: '核对并运行所选本地节点',
  storyforge_node_run_model_start: '核对模型与调用预算后运行节点',
  storyforge_node_candidate_read: '披露单个节点候选',
  storyforge_node_candidate_revise: '核对并保存节点候选修订',
  storyforge_node_candidate_decide: '采纳或拒绝节点候选',
  storyforge_history_read: '披露选定历史条目',
  storyforge_history_text_read: '披露历史总述或纪年原文',
  storyforge_history_text_save: '核对并保存历史总述或纪年',
  storyforge_history_text_run_start: '确认起草历史总述或纪年',
  storyforge_history_text_run_read: '披露历史候选或模型原答',
  storyforge_history_text_run_change: '核对原历史候选或任务的处理',
  storyforge_history_event_run_start: '确认起草或完善历史事件',
  storyforge_history_event_run_read: '披露历史事件候选或模型原答',
  storyforge_history_event_run_change: '核对原历史事件候选或任务的处理',
  storyforge_history_keyword_run_start: '确认推荐、起草或完善历史关键词',
  storyforge_history_keyword_run_read: '披露历史关键词候选或模型原答',
  storyforge_history_keyword_run_change: '核对原历史关键词候选或任务的处理',
  storyforge_world_power_record_read: '披露原生力量记录或修炼路径',
  storyforge_world_rules_read: '披露真实与幻想的规则、清单或原草稿',
  storyforge_world_rules_change: '确认真实与幻想的规则修改',
  storyforge_world_rules_remove: '确认清空规则或删除自定义维度',
  storyforge_world_rules_draft_retry: '核对并重试原世界规则草稿',
  storyforge_world_rules_draft_discard: '确认放弃原世界规则草稿',
  storyforge_world_power_change: '核对力量规则或修炼编辑',
  storyforge_world_power_remove: '确认删除境界或修炼路径',
  storyforge_world_power_run_start: '确认起草力量或修炼候选',
  storyforge_world_power_run_read: '披露力量候选或模型原答',
  storyforge_world_power_run_change: '核对原力量候选或任务的处理',
  storyforge_history_analysis_start: '确认历史条目的 AI 任务',
  storyforge_history_analysis_read: '披露历史任务原件',
  storyforge_history_analysis_control: '确认历史任务处理',
  storyforge_history_drafts_read: '披露已保存的历史关键词草稿',
  storyforge_history_drafts_change: '核对历史关键词草稿操作',
  storyforge_history_create: '核对并新建历史条目',
  storyforge_history_edit: '核对并保存历史条目',
  storyforge_history_remove: '核对并删除历史条目',
  storyforge_work_foreshadow_read: '披露当前作品的所选伏笔原件',
  storyforge_work_foreshadow_write: '核对伏笔原文、章节引用和变更',
  storyforge_work_foreshadow_generate: '核对模型和登记来源后生成伏笔建议',
  storyforge_work_cultivation_progress_read: '向客户端披露原修炼进度与正文证据',
  storyforge_work_cultivation_progress_remove: '删除确认的修炼事件并更新实际路径',
  storyforge_work_cultivation_progress_generate: '核对模型与登记来源后提取修炼进度',
  storyforge_work_cultivation_progress_candidate_read: '向客户端披露原修炼进度候选',
  storyforge_work_cultivation_progress_response_read: '向客户端披露修炼进度模型原答',
  storyforge_work_cultivation_progress_decide: '确认修炼进度候选的采纳或拒绝',
  storyforge_work_cultivation_progress_abandon: '结束修炼进度运行并保留凭据',
  storyforge_work_cultivation_progress_context: '确认修炼进度是否用于后续写作',
  storyforge_work_foreshadow_candidate_read: '披露原生伏笔建议候选',
  storyforge_work_foreshadow_response_read: '披露伏笔建议的原始模型回答',
  storyforge_work_foreshadow_candidate_decide: '核对并决定是否采纳所选伏笔建议',
  storyforge_work_foreshadow_abandon: '放弃已暂停的伏笔建议运行',
  storyforge_work_story_timeline_read: '披露当前作品的所选故事年表事件',
  storyforge_work_story_timeline_write: '核对故事年表原文和来源章节',
  storyforge_work_story_timeline_generate: '核对模型与正文来源后提取故事年表',
  storyforge_work_story_timeline_resume: '核对模型并从原检查点续跑故事年表提取',
  storyforge_work_story_timeline_candidate_read: '披露所选的原生年表候选',
  storyforge_work_story_timeline_response_read: '披露所选的逐字模型原答',
  storyforge_work_story_timeline_adopt: '核对并采纳所选年表事件',
  storyforge_work_story_timeline_abandon: '拒绝候选或放弃尚未采纳的年表提取',
  storyforge_world_structure_read: '披露选定世界分组或通道',
  storyforge_world_structure_change: '核对世界分组或通道变更',
  storyforge_world_structure_select_group: '切换当前页面的世界分组',
  storyforge_location_extraction_generate: '从已保存正文提取地点候选',
  storyforge_location_extraction_resume: '继续原地点提取任务',
  storyforge_location_extraction_candidate_read: '披露地点提取候选',
  storyforge_location_extraction_response_read: '披露地点提取模型原答',
  storyforge_location_extraction_decide: '审核选中的地点提取候选',
  storyforge_location_extraction_end: '结束原地点提取任务',
  storyforge_work_chapter_after_candidate_adopt: '核对并采纳选定的章后整理条目',
  storyforge_work_chapter_organization_start: '整理当前章节',
  storyforge_world_structure_generation_start: '生成世界建议或世界观六字段候选',
  storyforge_world_structure_generation_read: '分享原生世界候选或模型原答',
  storyforge_world_structure_generation_change: '确认或恢复原生世界候选',
  storyforge_work_chapter_organization_focus_change: '修改本章的手动整理关注卡',
  storyforge_work_chapter_organization_read: '分享整理本章的候选或模型原答',
  storyforge_work_chapter_organization_selection_save: '只保存整理本章的勾选，暂不采纳',
  storyforge_work_chapter_organization_adopt: '核对并写入选定的整理条目',
  storyforge_work_chapter_after_response_read: '披露章后任务的模型原答',
  storyforge_work_chapter_after_candidate_read: '披露选定章节的整理候选',
  storyforge_work_chapter_after_settings_change: '修改当前作品的章后策略与预算',
  storyforge_work_chapter_after_run: '运行已采纳正文的章后任务',
  storyforge_work_chapter_after_skip: '跳过这次已准备的章后建议',
  storyforge_work_prose_generate: '为选定长篇章节生成正文候选',
  storyforge_work_prose_selection_start: '核对原正文及选区处理方式',
  storyforge_work_prose_selection_read: '披露选区运行的指定内容',
  storyforge_work_prose_selection_change: '处理原生选区候选或运行',
  storyforge_work_prose_task_stop: '停止当前窗口的正文任务',
  storyforge_work_prose_task_end: '结束选定的正文任务并保留证据',
  storyforge_work_prose_task_resume: '恢复选定的正文任务',
  storyforge_work_prose_candidate_read: '披露选定章节的正文候选',
  storyforge_work_prose_response_read: '披露选定章节的模型原答',
  storyforge_work_prose_candidate_revise: '核对并修订正文候选',
  storyforge_work_prose_candidate_decide: '处理选定章节的正文候选',
  storyforge_work_quality_start: '启动选定章节的全文评审',
  storyforge_work_quality_read: '披露选定的全文评审或范围修订原件',
  storyforge_work_quality_revise: '按选定问题范围修订并复核',
  storyforge_work_quality_decide: '审核原生范围修订的正式写入',
  storyforge_work_quality_abandon: '结束未完成的范围修订',
  storyforge_work_inspiration_read: '披露指定灵感碎片或确认版本',
  storyforge_work_inspiration_version_export: '导出确认的灵感版本 Markdown',
  storyforge_work_inspiration_version_apply: '将确认的反推版本采纳为正式设定',
  storyforge_work_inspiration_prompt_read: '披露本作品灵感模板、参数和本机文字草稿',
  storyforge_work_inspiration_prompt_change: '审核本作品的灵感模板选择',
  storyforge_work_inspiration_prompt_draft_change: '审核本作品的灵感提示词草稿',
  storyforge_work_inspiration_fragment_change: '核对并保存灵感碎片改动',
  storyforge_work_inspiration_start: '按选定灵感素材生成原生候选',
  storyforge_work_inspiration_run_read: '披露灵感候选或模型原答',
  storyforge_work_inspiration_run_change: '审核原生灵感候选',
  storyforge_work_creative_rules_read: '披露选定作品已保存的创作规则',
  storyforge_work_creative_rules_write: '审核指定创作规则字段并保存',
  storyforge_work_creative_rules_run_start: '为选定字段生成创作规则候选',
  storyforge_work_creative_rules_run_read: '披露创作规则候选或模型原答',
  storyforge_work_creative_rules_run_change: '处理选定的创作规则候选',
  storyforge_work_scene_outline_generate: '生成场景细纲候选',
  storyforge_work_scene_outline_candidate_read: '披露场景细纲候选',
  storyforge_work_scene_outline_candidate_revise: '保存作者修订后的场景细纲候选',
  storyforge_work_scene_outline_candidate_decide: '处理选定的场景细纲候选',
  storyforge_work_scene_outline_response_read: '披露场景细纲模型原答',
  storyforge_screenplay_generate: '启动选定的剧本制作阶段',
  storyforge_screenplay_start: '确认剧本规划并开始逐场制作',
  storyforge_screenplay_scene_read: '披露已保存的剧本场次',
  storyforge_screenplay_scene_status: '确认剧本场次状态改动',
  storyforge_screenplay_scene_edit: '核对并确认剧本场次编辑',
  storyforge_screenplay_release_publish: '发布确认的剧本版本',
  storyforge_screenplay_candidate_read: '披露剧本制作候选或模型原答',
  storyforge_screenplay_candidate_draft_save: '保存剧本候选草稿',
  storyforge_screenplay_candidate_decide: '处理选定的剧本制作候选',
  storyforge_screenplay_task_close: '结束选定的剧本任务',
  storyforge_comic_media_generate: '为选定漫画目标生成图片候选',
  storyforge_comic_media_upload: '将作者选取的原图导入漫画',
  storyforge_comic_media_select: '采用选定的漫画图片',
  storyforge_comic_media_read: '披露选定的漫画原件',
  storyforge_comic_media_remove: '确认删除指定漫画候选图及其草稿引用',
  storyforge_comic_quality_read: '披露漫画工作台的原生 QA 报告',
  storyforge_comic_draft_export: '导出当前漫画工作台草稿',
  storyforge_comic_visual_subject_read: '披露选定的漫画视觉主体和绑定选项',
  storyforge_comic_visual_subject_change: '核对并确认漫画视觉主体改动',
  storyforge_comic_page_read: '披露已保存的漫画页和排字',
  storyforge_comic_editor_apply: '核对并确认漫画页格编辑',
  storyforge_comic_start: '开始漫画制作',
  storyforge_comic_release_publish: '发布已核对的漫画版本',
  storyforge_comic_generate: '启动选定的漫画制作阶段',
  storyforge_comic_task_stop_waiting: '停止等待选定的漫画任务',
  storyforge_comic_task_recover: '从原检查点恢复漫画候选',
  storyforge_comic_candidate_read: '披露漫画制作候选',
  storyforge_comic_candidate_draft_save: '保存漫画候选草稿',
  storyforge_comic_response_read: '披露漫画制作的模型原答',
  storyforge_comic_candidate_decide: '处理选定的漫画制作候选',
  storyforge_motion_episode_set: '选择漫剧制作集',
  storyforge_motion_manual_read: '披露选定的漫剧手工制作稿',
  storyforge_motion_manual_save: '核对并确认漫剧手工制作稿',
  storyforge_motion_media_read: '披露选定的漫剧参考素材原件',
  storyforge_motion_media_upload: '导入并采用作者选取的漫剧参考素材',
  storyforge_motion_media_select: '确认漫剧参考素材版本的选择',
  storyforge_motion_material_remove: '删除未被引用的漫剧草稿物料',
  storyforge_motion_quality_report: '披露当前集的漫剧质量报告',
  storyforge_motion_review_decide: '确认处理选中的漫剧审查问题',
  storyforge_motion_prompt_read: '披露漫剧岗位提示词与版本历史',
  storyforge_motion_prompt_edit: '核对并保存漫剧岗位提示词修改',
  storyforge_workspace_create_motion_drama: '确认原著和漫剧素材项目的创建',
  storyforge_workspace_create_motion_drama_from_file: '确认导入原著并创建漫剧素材项目',
  storyforge_workspace_create_adaptation_from_original: '确认原作并创建剧本或漫画改编',
  storyforge_motion_generate: '启动选定的漫剧制作阶段',
  storyforge_motion_task_stop_waiting: '停止等待选定的漫剧任务',
  storyforge_motion_task_recover: '从原检查点恢复漫剧候选',
  storyforge_motion_candidate_read: '披露漫剧制作候选',
  storyforge_motion_candidate_draft_save: '保存漫剧候选草稿',
  storyforge_motion_response_read: '披露漫剧制作的模型原答',
  storyforge_motion_candidate_decide: '处理选定的漫剧制作候选',
  storyforge_motion_prompt_pack_compile: '编译选定工具的漫剧制作包',
  storyforge_motion_prompt_pack_read: '披露选定的漫剧制作包',
  storyforge_motion_prompt_pack_shot_copy: '复制当前镜头的 Seedance 提示词',
  storyforge_motion_release_publish: '发布确认的漫剧前期交付包',
  storyforge_work_text_replace_preview: '预览当前作品的批量文字替换',
  storyforge_work_text_replace_apply: '保存快照并执行文字替换',
  storyforge_work_text_replace_undo: '核对并撤销批量文字替换',
  storyforge_work_manuscript_replace_preview: '核对正文查找与替换范围',
  storyforge_work_manuscript_replace_apply: '确认正文替换',
  storyforge_work_entity_rename_preview: '请求智能实体改名预览',
  storyforge_work_entity_rename_apply: '确认智能实体改名',
  storyforge_work_entity_rename_undo: '确认撤销智能改名',
  storyforge_work_world_derive: '从小说派生独立世界',
  storyforge_work_release_export: '导出作品发布版本',
  storyforge_adaptation_create: '冻结原作范围并创建改编作品',
  storyforge_adaptation_reopen: '确认重新打开已完稿作品的审校',
  storyforge_adaptation_planning_read: '披露选定的原生改编规划和作者草稿',
  storyforge_adaptation_planning_save: '核对并确认手工改编规划',
  storyforge_adaptation_issue_read: '披露选定的改编审查问题',
  storyforge_adaptation_issue_dismiss: '核对并驳回选定的改编审查问题',
  storyforge_adaptation_author_review: '确认选定的改编作者审查无问题',
  storyforge_adaptation_source_read: '读取选定的改编原作材料',
  storyforge_adaptation_source_sync: '确认备份与同步改编原著',
  storyforge_worldview_field_read: '披露选定的已保存世界观字段',
  storyforge_worldview_field_save: '保存作者确认的世界观字段',
  storyforge_worldview_field_generate: '生成长篇世界观字段候选',
  storyforge_worldview_candidate_read: '披露选定的世界观候选',
  storyforge_worldview_candidate_revise: '保存修改后的世界观候选',
  storyforge_worldview_candidate_adopt: '采纳选定的世界观候选',
  storyforge_worldview_candidate_reject: '拒绝选定的世界观候选',
  storyforge_worldview_run_received_read: '披露选定世界观运行的已接收模型文本',
  storyforge_worldview_run_end: '结束选定的世界观运行并保留证据',
  storyforge_short_novel_release_publish: '发布短篇的本机版本',
  storyforge_short_novel_authoring_read: '读取短篇创作表单',
  storyforge_short_novel_authoring_write: '确认短篇创作修改',
  storyforge_short_novel_candidate_generate: '生成短篇创作候选',
  storyforge_short_novel_candidate_read: '读取选定的短篇创作候选',
  storyforge_short_novel_candidate_draft_save: '保存短篇候选草稿',
  storyforge_short_novel_candidate_adopt: '采纳选定的短篇创作候选',
  storyforge_short_novel_candidate_reject: '放弃选定的短篇创作候选',
  storyforge_short_novel_task_change: '处理原短篇创作任务',
  storyforge_product_release_export: '导出产品发布游戏包',
  storyforge_product_production_control: '更改产品制作状态',
  storyforge_product_production_resume: '恢复暂停的制作并核对原请求',
  storyforge_product_production_task_evidence_read: '披露所选制作任务的原始证据',
  storyforge_product_production_quality_read: '披露当前 Build 的原生质量回执',
  storyforge_product_production_playtest_confirm: '记录当前 Build 的原生试玩验收',
  storyforge_product_production_performance_start: '开始当前 Build 的浏览器性能验收',
  storyforge_product_production_media_verify: '验收当前 Build 的冻结媒资',
  storyforge_product_production_preview_open: '开启当前 Build 的独立预览存档',
  storyforge_product_production_resolve_blocker: '核对失败任务并确认原生恢复方式',
  storyforge_ttrpg_campaign_proposals_generate: '按已保存方案生成剧本跑团提案',
  storyforge_ttrpg_campaign_proposals_read: '披露剧本跑团提案、候选或模型原答',
  storyforge_ttrpg_campaign_proposals_change: '保存或确认剧本跑团提案选择',
  storyforge_ttrpg_production_original_retain: '从本机保留跑团制作的完整原回答',
  storyforge_ttrpg_production_original_query: '查询所选跑团制作尝试的原本机回执',
  storyforge_ttrpg_production_diagnostics_read: '分享本作品的开放跑团试玩诊断或修订草稿',
  storyforge_ttrpg_production_original_book: '核对并记入跑团原请求的用量',
  storyforge_ttrpg_production_original_read: '披露原回答或从原回答载入的修订草稿',
  storyforge_ttrpg_production_revision_source: '披露暂停轮次中的已采用原稿',
  storyforge_ttrpg_production_revision_apply: '核对并提交跑团制作修订',
  storyforge_product_production_consult: '披露冻结世界的产品起点与来源',
  storyforge_product_production_brief_preview: '披露当前产品的原生 Brief',
  storyforge_product_production_brief_save: '保存所核对的产品 Brief 和来源计划',
  storyforge_product_permissions_set: '核对工作区制作授权',
  storyforge_product_production_authorize: '授权开始此产品制作',
  storyforge_product_production_run: '执行此已授权的产品 Build',
  storyforge_product_production_publish: '发布核对通过的本机产品版本',
  storyforge_product_runtime_create: '从精确的产品发布版本创建存档',
  storyforge_avg_player_action: '执行此 AVG 玩家操作',
  storyforge_avg_player_open: '在当前窗口打开此 AVG 存档',
  storyforge_open_world_player_archive_read: '披露历史小说存档的已核验事件和检查点',
  storyforge_open_world_player_open: '在当前窗口打开此文字开放世界存档',
  storyforge_open_world_player_action: '执行此文字开放世界玩家操作',
  storyforge_open_world_player_media_read: '披露文字开放世界玩家画面的原始图片',
  storyforge_open_world_player_resume: '续接此文字开放世界原命令',
  storyforge_open_world_player_model_start: '执行此文字开放世界的玩家模型动作',
  storyforge_open_world_player_model_read: '披露此文字开放世界的原始表现或模型答复',
  storyforge_open_world_player_experience_feedback_export: '填写并导出文字开放世界体验反馈',
  storyforge_open_world_player_tutorial_change: '更改文字开放世界的本机教程设置',
  storyforge_open_world_player_model_apply: '确认执行自由输入对应的原生动作',
  storyforge_open_world_player_preferences_change: '更改此作品在本机的阅读和声音偏好',
  storyforge_open_world_player_director_change: '更改此作品在本机的叙事导演设置',
  storyforge_open_world_player_head_repair: '从规范事件修复此文字开放世界存档的运行缓存',
  storyforge_open_world_player_checkpoint_save: '保存此文字开放世界检查点',
  storyforge_open_world_player_checkpoint_repair: '从原生事件修复此文字开放世界检查点',
  storyforge_open_world_player_checkpoint_delete: '备份并删除此文字开放世界检查点',
  storyforge_open_world_player_fork: '从文字开放世界检查点另起时间线',
  storyforge_open_world_player_save_delete: '备份并删除此文字开放世界存档',
  storyforge_open_world_player_migrate: '迁移此文字开放世界存档到兼容版本',
  storyforge_open_world_creator_open: '用封存世界建立开放世界 Creator 会谈',
  storyforge_open_world_creator_draft_read: '披露此文字开放世界 Creator 草稿',
  storyforge_open_world_creator_draft_save: '保存此文字开放世界 Creator 草稿',
  storyforge_open_world_creator_brief_confirm: '确认此文字开放世界 Creator 正式简报',
  storyforge_open_world_creator_brief_read: '披露此文字开放世界 Creator 正式简报原件',
  storyforge_open_world_creator_consultation_generate: '核对来源、草稿及补充问题并开始 Creator 会谈',
  storyforge_open_world_creator_consultation_read: '披露原 Creator 会谈、候选或调用证据',
  storyforge_open_world_creator_consultation_change: '核对并恢复或应用 Creator 会谈候选',
  storyforge_open_world_creator_preflight_confirm: '确认此文字开放世界的模型与制作预算',
  storyforge_open_world_creator_start: '授权开始此文字开放世界制作',
  storyforge_open_world_creator_tracks_read: '分享文字开放世界三线制作进度和阻塞明细',
  storyforge_open_world_creator_build_evidence: '披露文字开放世界制作计划原件',
  storyforge_open_world_creator_run: '执行已授权的文字开放世界制作',
  storyforge_open_world_creator_artifact_read: '披露此文字开放世界原生工件原件',
  storyforge_open_world_creator_task_evidence_read: '披露此文字开放世界任务的原始证据',
  storyforge_open_world_creator_quality_read: '披露此文字开放世界的原生质量工作台',
  storyforge_open_world_creator_issue_export: '导出此文字开放世界的问题复现回执',
  storyforge_open_world_creator_calibration_failure_read: '导出此文字开放世界的校准失败原答',
  storyforge_open_world_creator_quality_change: '记录此文字开放世界的质量决定',
  storyforge_open_world_creator_publish: '正式发布此文字开放世界版本',
  storyforge_open_world_creator_play: '创建此文字开放世界 Build 的孤立试玩存档',
  storyforge_open_world_creator_visual_read: '披露此文字开放世界逐图审查的图片原件',
  storyforge_open_world_creator_visual_confirm: '确认此文字开放世界的逐图审查',
  storyforge_open_world_creator_media_stage: '将作者选取的原图导入此媒资槽位',
  storyforge_open_world_creator_media_start: '授权此文字开放世界的媒资子 Build',
  storyforge_open_world_creator_rebuild: '授权此文字开放世界的新修复或续建版本',
  storyforge_open_world_creator_resume: '恢复已暂停的文字开放世界制作',
  storyforge_open_world_creator_edit_basis_read: '披露此文字开放世界工件的可编辑字段原值',
  storyforge_open_world_creator_edit_evidence: '披露此文字开放世界工件候选或模型原答',
  storyforge_open_world_creator_edit_generate: '生成此文字开放世界工件的修改候选',
  storyforge_open_world_creator_edit_control: '处理此文字开放世界工件候选或中断任务',
  storyforge_avg_player_history: '披露 AVG 原生历史回看',
  storyforge_avg_player_media_read: '披露 AVG 当前场景或历史的冻结媒资',
  storyforge_avg_authoring_consult_generate: '用当前 AVG 方案及未归档会谈提问，生成待确认候选',
  storyforge_avg_authoring_consult_read: '分享指定 AVG 会谈记录、候选或原始回答',
  storyforge_avg_authoring_consult_adopt: '将已核对的 AVG 会谈候选保存为当前方案',
  storyforge_avg_authoring_consult_archive: '将当前 AVG 会谈移入历史，从后续提问中排除',
  storyforge_avg_authoring_read: '披露 AVG 原生方案内容',
  storyforge_avg_authoring_save: '保存此 AVG 方案和作品名称',
  storyforge_avg_authoring_world_choices: '披露 AVG 可选择的本机世界版本',
  storyforge_avg_authoring_world_select: '在此 AVG 方案选用指定世界版本',
  storyforge_avg_revision_read: '披露 AVG 当前版本的编辑内容',
  storyforge_avg_revision_save: '备份并保存 AVG 版本编辑草稿',
  storyforge_avg_revision_prepare: '将 AVG 版本编辑草稿提交为待授权的修订方案',
  storyforge_avg_authoring_editor_read: '披露 AVG 工作台的原始配置',
  storyforge_avg_authoring_editor_save: '保存此 AVG 规则、对白和演出草稿',
  storyforge_avg_authoring_sound_change: '核对此 AVG 声音需求和加工设置',
  storyforge_avg_authoring_voice_change: '核对此 AVG 作品的逐句配音和音量设置',
  storyforge_avg_authoring_media_import: '导入此 AVG 作品的作者素材',
  storyforge_avg_authoring_media_read: '披露 AVG 作者素材原件',
  storyforge_avg_authoring_media_candidate_read: '披露此 AVG 制作候选的原件',
  storyforge_avg_authoring_media_candidate_stage: '保存此 AVG 媒资评审或选用候选',
  storyforge_avg_authoring_prototype_route_confirm: '确认已核对的 AVG 原型完整路线',
  storyforge_avg_authoring_prototype_media_verify: '实际解码此 AVG 原型的全部冻结媒资',
  storyforge_avg_authoring_assembly_prepare: '准备此 AVG 工作台制作方案',
  storyforge_avg_authoring_voice_recovery_prepare: '核对原图与原配音后准备恢复方案',
  storyforge_avg_authoring_image_recovery_prepare: '查看选定原图后准备恢复方案',
  storyforge_avg_authoring_image_draft: '修改 AVG 图片需求、加工草稿或人物家族方案',
  storyforge_avg_authoring_reference_read: '核对并披露本作品已采用的生成参考图',
  storyforge_avg_authoring_visual_history_read: '披露原视觉方案或历史图像的来源与可选记录',
  storyforge_avg_authoring_visual_plan_change: '保存待开始方案的图片模型或沿用选择',
  storyforge_avg_authoring_visual_processing_save: '核对并保存专业视觉的本地加工方案',
  storyforge_avg_authoring_visual_restart_prepare: '核对并准备专业视觉续作方案',
  storyforge_avg_authoring_image_retain: '保留已采用演出图并结束图片批次',
  storyforge_avg_authoring_visual_retain: '保留专业演出图片并准备零调用方案',
  storyforge_avg_authoring_assembly_brief_read: '披露 AVG 工作台的原始 Brief 和来源计划',
  storyforge_avg_authoring_assembly_start: '明确开始此 AVG 工作台制作方案',
  storyforge_avg_authoring_design_proposal_read: '披露此 AVG 视觉或声音原方案',
  storyforge_avg_authoring_design_proposal_stage: '保存此 AVG 作者修订方案',
  storyforge_avg_authoring_design_proposal_refuse: '退回此 AVG 视觉方案并停止当前制作',
  storyforge_avg_authoring_assembly_input_stage: '保存此 AVG 原生作者候选',
  storyforge_avg_authoring_assembly_candidate_read: '披露此 AVG 原生作者候选的原文',
  storyforge_avg_authoring_assembly_candidate_adopt: '确认采用此 AVG 原生作者候选',
  storyforge_avg_authoring_assembly_compile: '组装此 AVG 制作版本的已采用输入',
  storyforge_avg_authoring_assembly_preview_read: '披露 AVG 原生试玩预览文件',
  storyforge_avg_authoring_assembly_preview_play: '为此 AVG 预览另开试玩存档',
  storyforge_avg_player_checkpoint_save: '保存当前 AVG 阅读检查点',
  storyforge_avg_player_fork: '从 AVG 检查点另起独立存档',
  storyforge_avg_player_save_delete: '备份并删除此 AVG 存档',
  storyforge_town_player_action: '确认 AI 小镇存档操作',
  storyforge_town_player_open: '在当前窗口打开此 AI 小镇存档',
  storyforge_town_player_history: '向客户端披露小镇公开档案',
  storyforge_town_player_checkpoint_save: '为 AI 小镇保存当前检查点',
  storyforge_town_player_fork: '从原存档创建独立小镇分支',
  storyforge_adventure_player_action: '核对文字冒险存档并执行玩家操作',
  storyforge_adventure_player_open: '在当前窗口打开此文字冒险存档',
  storyforge_adventure_author_review_read: '披露文字冒险工作台原始工件或图片',
  storyforge_adventure_author_visual_confirm: '确认文字冒险的逐图审查',
  storyforge_adventure_author_media_revise: '从此文字冒险图片派生修订版本',
  storyforge_adventure_author_content_revise: '修订选中的文字冒险内容并保留插图',
  storyforge_adventure_player_history: '披露文字冒险原生玩家日志',
  storyforge_adventure_player_checkpoint_save: '保存当前文字冒险检查点',
  storyforge_adventure_player_checkpoint_repair: '从原始事件恢复文字冒险检查点副本',
  storyforge_adventure_player_fork: '建立独立的文字冒险时间线',
  storyforge_adventure_player_save_delete: '快照备份后删除所选文字冒险存档',
  storyforge_adventure_player_media_read: '披露当前可见的文字冒险冻结媒资',
  storyforge_adventure_player_model_start: '运行文字冒险的原生行动理解或结果叙述',
  storyforge_adventure_player_model_candidate_read: '披露文字冒险模型候选',
  storyforge_adventure_player_model_response_read: '披露文字冒险模型原答',
  storyforge_adventure_player_model_decide: '确认采纳或放弃本次文字冒险模型候选',
  storyforge_adventure_player_model_cancel: '结束待核对的文字冒险模型运行',
  storyforge_adventure_package_export: '导出所选文字冒险发布版本',
  storyforge_adventure_package_import: '在当前作品安装文字冒险社区包',
  storyforge_adventure_package_delete: '备份并删除本地文字冒险副本与所属存档',
  storyforge_ttrpg_design_generate: '生成开放跑团设计候选',
  storyforge_ttrpg_design_read: '披露开放跑团设计候选或原答',
  storyforge_ttrpg_design_resolve: '核对开放跑团设计采纳、恢复或结束请求',
  storyforge_ttrpg_authoring_read: '披露跑团方案与当前资料选择',
  storyforge_ttrpg_authoring_rules: '披露本作品的跑团规则与方案模板',
  storyforge_ttrpg_authoring_rule_import: '核对许可并保存开放跑团规则',
  storyforge_ttrpg_authoring_save: '保存跑团作品名称与定向设置',
  storyforge_ttrpg_authoring_world_choices: '披露跑团可用的世界版本',
  storyforge_ttrpg_authoring_world_select: '核对跑团引用的世界版本与使用许可',
  storyforge_ttrpg_authoring_sources: '披露当前跑团世界的起点与可用资料',
  storyforge_ttrpg_authoring_source_save: '保存跑团起点和资料选择',
  storyforge_ttrpg_authoring_brief_preview: '预览并披露当前跑团制作方案',
  storyforge_ttrpg_authoring_brief_prepare: '核对并保存当前跑团制作方案',
  storyforge_town_authoring_read: '披露小镇当前定向设置',
  storyforge_chat_authoring_read: '披露角色聊天已保存的方案',
  storyforge_chat_authoring_save: '核对并保存角色聊天方案',
  storyforge_chat_authoring_world_choices: '披露可选冻结世界',
  storyforge_chat_authoring_world_select: '核对角色聊天使用的冻结世界与用途',
  storyforge_chat_authoring_source_options: '披露可选角色和背景资料',
  storyforge_chat_authoring_source_review_read: '披露已选资料的原始片段',
  storyforge_chat_authoring_source_review_confirm: '确认已选资料的用途和可见范围',
  storyforge_chat_authoring_source_run_start: '核对资料选择并执行原生整理或复核',
  storyforge_chat_authoring_source_run_read: '披露这次资料整理的原始证据',
  storyforge_chat_authoring_source_run_control: '处理这次原生资料整理任务',
  storyforge_chat_authoring_source_state_read: '披露已经保存的人物或事实整理',
  storyforge_chat_authoring_source_edit: '确认人物或事实整理的变更',
  storyforge_chat_authoring_card_import: '核对并导入本地外部角色卡',
  storyforge_chat_authoring_consult_generate: '与原生角色聊天主 Agent 讨论方案',
  storyforge_chat_authoring_consult_candidate_read: '披露角色聊天会谈候选与引用',
  storyforge_chat_authoring_consult_response_read: '披露角色聊天会谈原答',
  storyforge_chat_authoring_consult_adopt: '确认采用勾选的角色聊天方案修改',
  storyforge_chat_authoring_consult_recover: '恢复已留存的角色聊天会谈结果',
  storyforge_chat_authoring_consult_end: '结束这次角色聊天会谈',
  storyforge_chat_authoring_consult_legacy_read: '披露角色聊天旧版会谈记录',
  storyforge_chat_author_consultation_evidence_read: '分享已保存角色互动方案的会谈依据',
  storyforge_chat_author_build_read: '披露当前角色聊天制作成果',
  storyforge_chat_author_build_asset_read: '披露制作版本中的冻结图片原件',
  storyforge_chat_author_situation_read: '披露原生开场候选和独立审查',
  storyforge_chat_author_situation_confirm: '选择角色聊天的开场局面',
  storyforge_chat_author_media_review: '披露待确认图片的来源、许可和用途',
  storyforge_chat_author_media_review_asset: '披露当前待审核的图片原件',
  storyforge_chat_author_media_confirm: '查看原图并确认角色及场景用途',
  storyforge_chat_experience_export: '披露指定冻结版本的完整体验包',
  storyforge_chat_experience_import: '核对并安装本地角色聊天体验包',
  storyforge_chat_player_upgrade_copy: '核对兼容报告并创建角色聊天升级副本',
  storyforge_town_authoring_save: '核对并保存小镇定向设置',
  storyforge_town_authoring_world_select: '核对小镇使用的冻结世界与用途',
  storyforge_town_authoring_sources: '披露小镇已选世界的起点与可用资料',
  storyforge_town_authoring_source_save: '核对起点并保存本小镇的资料选择',
  storyforge_town_authoring_brief_preview: '披露小镇原生 Brief 预览',
  storyforge_town_authoring_brief_prepare: '核对并保存小镇制作 Brief',
  storyforge_town_authoring_consult_generate: '核对问题和模型，开始小镇方案会谈',
  storyforge_town_authoring_consult_candidate_read: '披露小镇会谈的原生方案候选',
  storyforge_town_authoring_consult_response_read: '披露小镇会谈的逐字原答',
  storyforge_town_authoring_consult_adopt: '核对并保存小镇会谈提出的方案',
  storyforge_town_authoring_consult_end: '结束待核对的小镇会谈',
  storyforge_town_authoring_consult_history: '披露选定的小镇会谈记录',
  storyforge_town_authoring_consult_archive: '归档当前小镇会谈',
  storyforge_town_author_build_read: '披露小镇制作版本的作者检查面板',
  storyforge_town_author_build_asset: '披露小镇制作版本的原媒资',
  storyforge_town_author_build_revise: '核对小镇制作版本并创建修订轮次',
  storyforge_town_player_save_delete: '核对小镇原存档和分支后删除',
  storyforge_town_player_media_read: '向客户端披露小镇冻结媒资原件',
  storyforge_town_player_send: '向当前在场的小镇居民发送这条消息',
  storyforge_town_player_conversation_integrate: '核对原对话并记录小镇关系与记忆',
  storyforge_town_player_reply_generate: '核对模型和原消息后生成小镇居民回复',
  storyforge_town_player_reply_read: '向客户端披露玩家能看到的小镇回复候选',
  storyforge_town_player_reply_decide: '确认采用或丢弃此小镇回复候选',
  storyforge_town_player_reply_end: '结束原小镇回复运行并保留凭据',
  storyforge_town_player_director_generate: '核对模型和小镇时段后委托导演',
  storyforge_town_player_director_candidate_read: '向作者客户端披露小镇导演候选',
  storyforge_town_player_director_response_read: '向作者客户端披露小镇导演模型原答',
  storyforge_town_player_director_decide: '确认采用或丢弃小镇导演提议',
  storyforge_town_player_director_end: '结束原小镇导演运行并保留凭据',
  storyforge_chat_player_message_plan: '读取角色聊天历史消息的影响或分支草稿',
  storyforge_chat_player_message_change: '更改消息检索或创建独立改写分支',
  storyforge_chat_player_edit_apply: '处理当前改写分支的草稿',
  storyforge_chat_player_edit_run_read: '披露已审查的角色改写候选',
  storyforge_chat_player_edit_run_decide: '确认、取消或恢复本次改写审查',
  storyforge_chat_player_history: '披露角色聊天中玩家可见的消息',
  storyforge_chat_player_send: '核对并发送角色聊天的玩家消息',
  storyforge_chat_player_draft_read: '确认披露存档中尚未发送的草稿',
  storyforge_chat_player_draft_save: '核对并同步未发送文字和收件人',
  storyforge_chat_player_draft_send: '确认发送原草稿并清空输入框',
  storyforge_chat_player_checkpoint_save: '核对并保存角色聊天检查点',
  storyforge_chat_player_fork: '核对并建立独立角色聊天存档分支',
  storyforge_chat_player_reply_generate: '核对模型后生成指定角色的回复候选',
  storyforge_chat_player_reply_read: '披露玩家可见的角色回复候选',
  storyforge_chat_player_reply_decide: '核对并决定是否采用角色回复',
  storyforge_chat_player_narrative_compare: '生成并审查角色的两个行动方向',
  storyforge_chat_player_narrative_context_read: '披露本次运行时玩家可见的历史上下文',
  storyforge_chat_player_narrative_read: '披露玩家可见的两个行动候选',
  storyforge_chat_player_narrative_select: '确认玩家选择的行动',
  storyforge_chat_player_narrative_resume_review: '续接原行动候选审查',
  storyforge_chat_player_narrative_cancel: '结束原行动比较',
  storyforge_chat_player_records_read: '披露当前玩家可见的聊天记录',
  storyforge_chat_player_memory_change: '确认玩家对记忆的调整',
  storyforge_chat_player_memory_generate: '确认生成并审查指定角色的记忆提议',
  storyforge_chat_player_memory_candidate_read: '披露已审查的玩家可见记忆候选',
  storyforge_chat_player_memory_candidate_record: '确认将原候选保存为待采用的记忆',
  storyforge_chat_player_memory_review_resume: '续接原记忆候选审查',
  storyforge_chat_player_memory_run_cancel: '结束原记忆整理运行',
  storyforge_chat_player_scene_change: '确认当前角色聊天的场景操作',
  storyforge_chat_player_save_delete: '备份工作区并删除指定的角色聊天存档',
  storyforge_chat_player_media_read: '确认披露玩家画面的原始图片',
  storyforge_chat_player_media_generate: '确认当前剧情配图和图片服务',
  storyforge_chat_player_media_auto: '确认自动剧情配图设置',
  storyforge_chat_player_voice_change: '确认更改此设备的角色语音设置',
  storyforge_chat_player_open: '打开此角色聊天存档',
  storyforge_chat_player_voice_session_control: '操作当前角色聊天语音',
  storyforge_chat_player_voice_transcript_read: '共享角色聊天的本次识别文字',
  storyforge_ttrpg_player_open: '在当前窗口打开此本机跑团存档',
  storyforge_ttrpg_scripted_table_read: '核对席位并披露剧本跑团桌面',
  storyforge_ttrpg_scripted_table_change: '确认指定席位的剧本跑团操作',
  storyforge_ttrpg_scripted_character_options: '披露原生角色卡和起始点数',
  storyforge_ttrpg_scripted_media_list: '披露剧本跑团席位的媒资槽位和请求',
  storyforge_ttrpg_scripted_media_read: '披露剧本跑团指定的图片原件',
  storyforge_ttrpg_scripted_media_change: '确认剧本跑团图片请求的生成、补发或取消',
  storyforge_ttrpg_scripted_decision_generate: '使用原生模型生成剧本跑团决策候选',
  storyforge_ttrpg_scripted_decision_read: '披露剧本跑团决策候选或模型原答',
  storyforge_ttrpg_scripted_decision_decide: '确认剧本跑团决策候选的采用决定',
  storyforge_ttrpg_scripted_kp_generate: '使用原生模型生成剧本跑团主持候选',
  storyforge_ttrpg_scripted_kp_read: '披露剧本跑团主持候选或模型原答',
  storyforge_ttrpg_scripted_kp_decide: '确认原生剧本跑团主持候选的采用决定',
  storyforge_ttrpg_scripted_continuation_preview: '披露剧本跑团续团计划',
  storyforge_ttrpg_scripted_continuation_create: '确认冻结发布并创建独立剧本续团',
  storyforge_ttrpg_open_table_recover: '核对本人席位的原回答或修复待处理回执',
  storyforge_ttrpg_open_desk_read: '核对本人席位后披露指定跑团面板',
  storyforge_ttrpg_open_patch_export: '导出所选事实的待审世界补丁文件',
  storyforge_ttrpg_open_desk_change: '以本人席位核对事实、实体、身份、咨询和记忆',
  storyforge_ttrpg_open_model_desk: '核对本次跑团模型请求、候选或原记录',
  storyforge_ttrpg_open_audio: '核对本局音轨或本机配音',
  storyforge_ttrpg_open_table_read: '核对本人实际席位并披露跑团桌面',
  storyforge_ttrpg_open_seat_claim: '本人确认跑团席位和安全约定',
  storyforge_ttrpg_open_start: '核对全员确认的跑团开局约定',
  storyforge_ttrpg_open_continuation_options: '核对续团发行与本席位可见的开局局势',
  storyforge_ttrpg_open_continuation_start: '确认使用新发布建立续团存档',
  storyforge_ttrpg_open_stage_options: '核对主持席位和阶段开局或收束资料',
  storyforge_ttrpg_open_stage_change: '确认跑团阶段开局或收束',
  storyforge_ttrpg_open_checkpoint_save: '保存跑团当前进度的原生检查点',
  storyforge_ttrpg_open_fork: '从核实的进度建立跑团分支',
  storyforge_ttrpg_open_discussion_read: '核对本人实际席位并披露可见讨论',
  storyforge_ttrpg_open_discussion_send: '核对本人实际席位、受众和讨论消息',
  storyforge_ttrpg_open_manual_catalog: '核对席位并披露玩家可见的行动规则',
  storyforge_ttrpg_open_manual_propose: '核对当前玩家的人工行动提案',
  storyforge_ttrpg_open_manual_resume: '继续本人已授权的人工行动提案',
  storyforge_ttrpg_open_intent_generate: '核对本人的行动原文及获准模型',
  storyforge_ttrpg_open_intent_review: '确认披露原行动建议与该席位的规则选项',
  storyforge_ttrpg_open_intent_clarify: '核对本人补充的行动意图、方法和后果对象',
  storyforge_ttrpg_open_intent_adopt: '核对准确行动建议并提交原生风险审查',
  storyforge_ttrpg_open_risk_decide: '以本人席位确认或拒绝跑团风险',
  storyforge_ttrpg_open_private_choice_preview: '核对保密裁定中可告知的代价',
  storyforge_ttrpg_open_intent_reject: '确认放弃跑团行动建议或补齐回执',
  storyforge_ttrpg_open_model_cancel: '核对并取消尚未发送的跑团模型请求',
  storyforge_ttrpg_open_private_choice_disclose: '向有权选择的角色告知必要代价',
  storyforge_ttrpg_open_consequence_choose: '以获准真人席位确认本次行动后果',
  storyforge_ttrpg_open_effect_review: '核对主持可查看的阶段后果',
  storyforge_ttrpg_open_effect_propose: '确认主持裁定并提交相关玩家',
  storyforge_ttrpg_open_effect_decide: '以本人席位接受或拒绝阶段后果',
  storyforge_ttrpg_open_settle: '按当前原生规则继续结算跑团行动',
  storyforge_ttrpg_open_host_narrate: '核对真人主持叙述与实际听众',
  storyforge_ttrpg_open_kp_generate: '确认由 AI KP 起草本次行动的叙述',
  storyforge_ttrpg_open_kp_adopt: '核对并采用本次 AI KP 叙述',
  storyforge_ttrpg_open_kp_response_read: '确认披露 AI KP 的原始叙述答复',
  storyforge_ttrpg_open_hosting_change: '核对本轮跑团自动主持决定',
  storyforge_ttrpg_open_finish_turn: '结束当前跑团轮次的原生授权',
  storyforge_ttrpg_open_safety_change: '确认跑团安全暂停或恢复及原因',
  storyforge_world_map_manual_change: '核对世界树或地图修改',
  storyforge_world_map_recover: '核对中断的地图运行',
  storyforge_world_map_generate: '生成世界地图候选',
  storyforge_world_map_candidate_read: '披露原生世界地图候选',
  storyforge_world_map_adopt: '采纳世界地图候选',
  storyforge_world_map_reject: '拒绝世界地图候选',
  storyforge_world_map_export_native: '导出已保存的世界地图',
  storyforge_world_map_atlas_png: '导出所选画风和图层的地图 PNG',
  storyforge_world_map_basemap_export: '导出地图底图包',
  storyforge_world_map_paint_generate: '生成地图美术增强候选',
  storyforge_world_map_paint_import: '选择地图美术底图或底图包',
  storyforge_world_map_paint_read: '向连接的客户端披露地图美术候选',
  storyforge_world_map_paint_adopt: '采纳选定的地图底图',
  storyforge_world_map_paint_mode_change: '切换地图图集的显示方式',
  storyforge_world_map_view_change: '调整当前世界地图视图',
  storyforge_world_map_view_export_png: '分享当前世界地图的原生 PNG',
  storyforge_world_map_view_offshore_read: '分享当前地图图集的离岸地点',
  storyforge_world_map_paint_reject: '丢弃选定的地图底图候选',
  storyforge_world_map_paint_remove: '移除已保存的本机地图底图',
  storyforge_world_map_paint_cache_clear: '清除已核对的损坏底图缓存',
  storyforge_world_map_reference_import: '导入地图参考布局',
  storyforge_world_release_read: '读取冻结世界的资源或原文',
  storyforge_world_narrative_query_options: '查看封存世界的叙事查询选项',
  storyforge_world_narrative_query: '查询封存世界的叙事内容',
  storyforge_world_narrative_query_read: '披露封存世界的叙事原文证据',
  storyforge_world_revision_freeze: '封存世界草稿',
  storyforge_world_narrative_compile_start: '捕获并编译叙事世界',
  storyforge_world_narrative_compile_control: '继续或取消叙事编译',
  storyforge_world_narrative_compile_read: '披露叙事编译原件',
  storyforge_world_narrative_compile_seal: '将编译结果封存为本机修订',
  storyforge_world_release_publish: '发布已封存的本机世界版本',
  storyforge_world_release_open_product: '用选定世界版本打开产品配置',
  storyforge_world_release_export_package: '导出已发布世界的分享包',
  storyforge_world_source_attach: '保存只读世界来源',
  storyforge_world_source_export: '导出所选的原始世界来源包',
}
const CREATE_PRODUCT_NAMES: Record<string, string> = { longform: '长篇', 'short-novel': '短篇', 'world-engine': '独立世界',
  'character-interaction': '角色聊天', 'ai-town': 'AI 小镇', avg: 'AVG', ttrpg: '跑团' }
const VIEW_NAMES: Record<string, string> = { workbench: '工作台', settings: '设置', versions: '版本', backups: '数据与备份', map: '地图', geography: '地理设定' }
const SEARCH_NAMES: Record<string, string> = { all: '全部', works: '作品', worlds: '世界草稿', chapters: '正文', characters: '人物', settings: '设定' }
const PRODUCTION_ACTIONS: Record<string, string> = { pause: '暂停', stop: '停止并保留 Build', archive: '归档', restore: '恢复归档',
  'delete-adventure-draft': '删除尚未开工的文字冒险制作草稿。保留原作品、世界和其他制作记录。',
  'revalidate-import': '在当前作品复验导入的制作记录。保留原有用量、未完成任务和阻塞状态，不调用模型。',
}
const WORLD_USE_NAMES: Record<WorldPackageUse, string> = {
  'world-remix': '复制并改编世界', ttrpg: '跑团', 'character-interaction': '角色互动', 'ai-town': 'AI 小镇',
  'text-adventure': '文字冒险', avg: 'AVG', 'text-open-world': '文字开放世界',
}
const ATLAS_STYLES = { sketch: '简笔地图', illustrated: '绘本地图', painted: '连续绘画' }
const ATLAS_SYMBOL_STYLES = { watercolor: '水彩图标', ink: '墨线图标' }
const ATLAS_DISPLAY_MODES = { procedural: { zh: '程序绘制', en: 'Procedural rendering' }, artwork: { zh: '已保存的增强底图', en: 'Saved artwork' } }
const SHORT_NOVEL_STAGES = {
  brief: '创作意图', 'story-design': '故事设计', 'scene-plan': '章节卡', 'chapter-draft': '章节正文',
  'continuity-review': '连续性审校', 'targeted-rewrite': '按审校问题重写',
}
const ADAPTATION_PRODUCTS = { screenplay: '剧本', comic: '漫画', 'motion-drama': '漫剧素材' }
const LOCAL_GRANT_TITLES: Partial<Record<McpGrantScope, { zh: string; en: string }>> = {
  library: { zh: '本机作品与世界列表', en: 'Local library' },
  'project-create': { zh: '创建新工作区', en: 'Create a workspace' },
  'project-import': { zh: '导入新工作区', en: 'Import a new workspace' },
  'device-memory-workspace': { zh: '本机记忆工作区启停', en: 'Local memory workspace switch' },
  'device-appearance': { zh: '本机外观、阅读与跑团试用设置', en: 'Device appearance, reading and tabletop preview' },
  'device-model-config': { zh: '本机模型连接与预设', en: 'Local model connections and presets' },
  'device-account': { zh: '本机登录和账号', en: 'Local sign-in and account' },
  'device-client-update': { zh: '桌面客户端更新', en: 'Desktop client updates' },
  'device-usage-maintenance': { zh: '本机 AI 消耗统计清空', en: 'Clearing local AI usage records' },
  'device-cloud-backup': { zh: 'GitHub 云备份账户与本机设置', en: 'GitHub backup account and local settings' },
  'device-community-works': { zh: '当前社区作品集账号的投稿', en: 'Submissions for the current community account' },
  'community-works-discovery': { zh: '社区公开作品', en: 'Public community works' },
  'community-creator': { zh: '当前作品的社区发行申请', en: 'Community submissions for this Work' },
  'community-lfg-discovery': { zh: '社区公开招募', en: 'Public community recruitment' },
  'community-lfg-account': { zh: '当前账号的社区招募与在线席位', en: 'Recruitment and online seats for the current community account' },
  'workspace-ttrpg-online': { zh: '当前在线跑团房间和席位', en: 'The current online tabletop room and seat' },
  'device-feedback': { zh: '本机反馈与处理进展', en: 'Feedback and follow-up in this browser' },
  'device-prompt-assets': { zh: '本机提示词模板与实验工作流', en: 'Local prompt templates and experiments' },
  'device-workshop': { zh: '本机工坊与已安装的插件包', en: 'Local Workshop and installed plugin packages' },
}
const EXTENSION_CHANGE_BUTTONS = {
  enable: { zh: '信任并启用', en: 'Trust and enable' },
  disable: { zh: '停用插件', en: 'Disable plugin' },
  upgrade: { zh: '信任并升级', en: 'Trust and upgrade' },
  restore: { zh: '保留现状并恢复', en: 'Keep current data and restore' },
}
const PROMPT_ASSET_ACTIONS = {
  read: { zh: '导出原生提示词 JSON', en: 'Export the native prompt JSON' },
  create: { zh: '创建个人模板', en: 'Create a personal template' },
  replace: { zh: '保存模板字段', en: 'Save template fields' },
  clone: { zh: '克隆为个人模板', en: 'Clone as a personal template' },
  activate: { zh: '激活模板', en: 'Activate the template' },
  'restore-default': { zh: '启用系统默认模板', en: 'Activate the system default template' },
  delete: { zh: '永久删除个人模板', en: 'Permanently delete the personal template' },
}
const PROMPT_WORKFLOW_ACTIONS = {
  read: { zh: '导出原生工作流 JSON', en: 'Export the native workflow JSON' },
  create: { zh: '创建个人工作流', en: 'Create a personal workflow' },
  replace: { zh: '保存工作流图', en: 'Save the workflow graph' },
  clone: { zh: '克隆为个人工作流', en: 'Clone as a personal workflow' },
  delete: { zh: '永久删除个人工作流', en: 'Permanently delete the personal workflow' },
}
const STYLE_LEARNING_ACTIONS = {
  start: { zh: '按选定章节和已有改稿样本学习文风', en: 'Learn from selected chapters and saved revisions' },
  candidate: { zh: '导出文风画像候选', en: 'Export the style profile candidate' },
  original: { zh: '导出模型原答', en: 'Export the original model response' },
  adopt: { zh: '将此候选采纳为当前作品的文风画像', en: 'Adopt this style profile for the active work' },
  reject: { zh: '拒绝此文风候选', en: 'Reject this style candidate' },
  abandon: { zh: '结束此文风学习运行', en: 'Abandon this style-learning run' },
}
const STYLE_PROFILE_ACTIONS = {
  read: { zh: '导出画像、改稿样本和校准反馈', en: 'Export the profile, revision samples, and calibration feedback' },
  text: { zh: '保存作者手改的文风画像', en: 'Save the author’s profile edit' },
  enabled: { zh: '调整文风画像在后续写作中的使用', en: 'Change whether writing uses this profile' },
  note: { zh: '保存改稿样本说明', en: 'Save the revision sample’s note' },
  'remove-pair': { zh: '移除此改稿对照', en: 'Remove this revision sample' },
  clear: { zh: '清除本作品的文风画像与学习数据', en: 'Clear the Work’s style profile and learning data' },
}
const STYLE_CALIBRATION_ACTIONS = {
  start: { zh: '按当前文风画像校准指定短文', en: 'Calibrate the selected passage against the current profile' },
  draft: { zh: '披露校准稿', en: 'Disclose the calibration draft' },
  original: { zh: '披露模型原答', en: 'Disclose the original model response' },
  feedback: { zh: '记录作者的校准反馈', en: 'Record the author’s calibration feedback' },
  pair: { zh: '保存改前改后对照', en: 'Save the before-and-after sample' },
}
const MODEL_SETTING_NAMES = {
  'preset-create': { zh: '保存为新预设', en: 'Save as new preset' },
  'preset-apply': { zh: '切换活动模型预设', en: 'Apply model preset' },
  'preset-update': { zh: '用当前配置覆盖预设', en: 'Replace preset with current configuration' },
  'preset-rename': { zh: '重命名预设', en: 'Rename preset' },
  'preset-delete': { zh: '删除预设', en: 'Delete preset' },
  'task-route': { zh: '修改任务路由', en: 'Change task routing' },
  'atlas-image': { zh: '配置地图图片连接', en: 'Configure the map image connection' },
  'cover-preset': { zh: '修改封面连接预设', en: 'Change the cover connection preset' },
  temperature: { zh: '修改采样温度', en: 'Change temperature' },
  'team-budget': { zh: '修改 Agent 团队预算', en: 'Change Agent team budget' },
  'embedding-enabled': { zh: '设置语义检索连接开关', en: 'Change whether semantic search uses its connection' },
  'connection-test': { zh: '发送一次最小连接测试', en: 'Send one short connection probe' },
  'metadata-refresh': { zh: '读取服务元数据', en: 'Read service metadata' },
  'connection-edit': { zh: '编辑模型连接', en: 'Edit model connection' },
  'remember-credential': { zh: '设置本机密钥保存期限', en: 'Set local credential retention' },
  'usage-rate': { zh: '修改消耗统计的换算汇率', en: 'Set the usage display exchange rate' },
  'codex-control': { zh: '确认本机 Codex 操作', en: 'Confirm local Codex action' },
}
const APPEARANCE_NAMES = {
  language: { zh: '语言', en: 'Language' },
  theme: { zh: '主题外观', en: 'Theme' },
  workspaceOpacity: { zh: '工作区底板不透明度', en: 'Workspace opacity' },
  inputArea: { zh: '长篇输入框尺寸偏好', en: 'Longform input size preference' },
  memoryWorkspace: { zh: '本机所有项目的记忆工作区开关，目录读取、恢复和同步另行确认', en: 'Device-wide memory workspace switch. Reading, restoring and syncing require separate approval.' },
  openTablePreview: { zh: '开放跑团试用（实验性，仅显示入口）', en: 'Experimental tabletop preview (visibility only)' },
  narratorVoice: { zh: '新旁白声线', en: 'Voice for new narration' },
  narrationRate: { zh: '旁白播放语速', en: 'Narration playback speed' },
  avgReader: { zh: '本机 AVG 阅读偏好', en: 'Local AVG reader preferences' },
  editorTypography: { zh: '正文编辑器排版', en: 'Editor typography' },
  fontFamily: { zh: '正文字体', en: 'Editor font family' },
  fontSize: { zh: '正文字号', en: 'Editor font size' },
  lineHeight: { zh: '正文行距', en: 'Editor line spacing' },
  paragraphSpacing: { zh: '正文段距', en: 'Editor paragraph spacing' },
}
const FILE_CHOOSERS = {
  'workshop-package': {
    zh: ['选择 StoryForge 插件安装包', '选择 MCP 插件安装包'],
    en: ['Choose a StoryForge plugin package', 'Choose the MCP plugin package'],
    accept: '.sfplugin,.zip,application/zip',
  },
  'work-cover': {
    zh: ['选择作品封面的原始图片', '选择 MCP 作品封面'],
    en: ['Choose the original image for the Work cover', 'Choose the MCP Work cover'],
    accept: '.png,.jpg,.jpeg,.webp,image/png,image/jpeg,image/webp',
  },
  'creator-media': {
    zh: ['选择此媒资槽位的原始图片', '选择 MCP Creator 原图'],
    en: ['Choose the original image for this slot', 'Choose the original Creator image'],
    accept: '.png,.jpg,.jpeg,.webp,image/png,image/jpeg,image/webp',
  },
  'avg-author-media': {
    zh: ['选择要导入到 AVG 的原始图片或音频', '选择 MCP AVG 作者素材'],
    en: ['Choose the original AVG image or audio', 'Choose the MCP AVG author media'],
    accept: '.png,.jpg,.jpeg,.webp,.wav,.mp3,.ogg,.m4a,image/png,image/jpeg,image/webp,audio/wav,audio/mpeg,audio/ogg,audio/mp4',
  },
  'chat-card': {
    zh: ['选择本地 Character Card V2 JSON 或 PNG', '选择 MCP 角色卡文件'],
    en: ['Choose a local Character Card V2 JSON or PNG', 'Choose the MCP character card file'],
    accept: '.json,.png,application/json,image/png',
  },
  'chat-experience': {
    zh: ['选择原生角色聊天体验包 JSON', '选择 MCP 角色聊天体验包'],
    en: ['Choose the native character chat experience JSON', 'Choose the MCP character chat experience package'],
    accept: '.json,application/json',
  },
  'adventure-package': {
    zh: ['选择已核验的文字冒险社区包', '选择 MCP 文字冒险社区包'],
    en: ['Choose a verified text adventure community package', 'Choose the MCP text adventure package'],
    accept: '.storyforge-adventure.json,application/json',
  },
  'adventure-content-revision': {
    zh: ['选择原生文字冒险修订 JSON 文件', '选择 MCP 文字冒险修订文件'],
    en: ['Choose a native Text Adventure revision JSON file', 'Choose the MCP Text Adventure revision file'],
    accept: '.json,application/json',
  },
  'adventure-media-replacement': {
    zh: ['选择替换用的原始图片', '选择 MCP 文字冒险替换图片'],
    en: ['Choose the original replacement image', 'Choose the MCP Text Adventure replacement image'],
    accept: '.png,.jpg,.jpeg,.webp,image/png,image/jpeg,image/webp',
  },
  'comic-media': {
    zh: ['选择要上传的漫画原图', '选择 MCP 漫画原图'],
    en: ['Choose the original comic image', 'Choose the MCP comic image'],
    accept: '.png,.jpg,.jpeg,.webp,image/png,image/jpeg,image/webp',
  },
  'motion-media': {
    zh: ['选择漫剧参考图或试听音频原件', '选择 MCP 漫剧参考素材'],
    en: ['Choose the original motion-drama image or audio', 'Choose MCP motion-drama reference media'],
    accept: '.png,.jpg,.jpeg,.webp,.wav,.mp3,.ogg,.m4a,image/png,image/jpeg,image/webp,audio/wav,audio/mpeg,audio/ogg,audio/mp4',
  },
  'adaptation-original': {
    zh: ['选择要导入的改编原作', '选择 MCP 改编原作文件'],
    en: ['Choose an original for the adaptation', 'Choose the MCP adaptation original'],
    accept: '.txt,.md,.docx,.pdf,text/plain,text/markdown,application/pdf',
  },
  'motion-novel': {
    zh: ['选择要导入为漫剧来源的原著', '选择 MCP 漫剧原著文件'],
    en: ['Choose an original manuscript for motion-drama', 'Choose MCP motion-drama manuscript'],
    accept: '.txt,.md,.docx,.pdf,text/plain,text/markdown,application/pdf',
  },
  backup: {
    zh: ['选择要导入的 StoryForge JSON 备份', '选择 MCP 导入备份'],
    en: ['Choose the StoryForge JSON backup to import', 'Choose MCP import backup'],
    accept: '.json,application/json',
  },
  'workspace-package': {
    zh: ['选择可校验的 StoryForge 工作区包', '选择 MCP 工作区包'],
    en: ['Choose the native StoryForge workspace package', 'Choose MCP workspace package'],
    accept: '.json,application/json',
  },
  original: {
    zh: ['选择要导入的 TXT 或 Markdown 原文', '选择 MCP 导入原文'],
    en: ['Choose the TXT or Markdown manuscript', 'Choose MCP import manuscript'],
    accept: '.txt,.md,text/plain,text/markdown',
  },
  document: {
    zh: ['选择要导入解析的文档', '选择 MCP 解析文档'],
    en: ['Choose the document to prepare for import', 'Choose an MCP source document'],
    accept: ACCEPT_ATTR,
  },
  'reference-source': {
    zh: ['选择用于拆书的 TXT 或 Markdown', '选择 MCP 拆书原文'],
    en: ['Choose the TXT or Markdown source for analysis', 'Choose MCP reference analysis source'],
    accept: '.txt,.md,text/plain,text/markdown',
  },
  'world-package': {
    zh: ['选择 StoryForge 世界分享包', '选择 MCP 世界分享包'],
    en: ['Choose a StoryForge world package', 'Choose MCP world package'],
    accept: '.json,application/json',
  },
  'atlas-reference': {
    zh: ['选择地图参考布局 JSON', '选择 MCP 地图参考布局'],
    en: ['Choose the atlas reference layout JSON', 'Choose MCP atlas reference layout'],
    accept: '.json,application/json',
  },
  'atlas-paint': {
    zh: ['选择绘画底图或底图包', '选择 MCP 地图底图'],
    en: ['Choose the local atlas artwork or basemap package', 'Choose MCP atlas artwork'],
    accept: 'image/png,image/jpeg,image/webp,.json',
  },
}

function AtlasConsent({ atlas, zh }: { atlas: NonNullable<McpApproval['atlas']>; zh: boolean }) {
  const changes = Object.entries(atlas.layers ?? {}) as [keyof AtlasLayers, boolean][]
  return <div className="mt-2 space-y-1 break-words text-sm">
    <p>{zh ? ATLAS_STYLES[atlas.style] : atlas.style} · {zh ? ATLAS_SYMBOL_STYLES[atlas.symbols] : atlas.symbols}</p>
    <p>{atlas.artworkState === 'stale'
      ? (zh ? '保留旧底图原有的地形指纹' : 'Keep the old basemap’s original terrain fingerprint')
      : atlas.geometry === 'saved-reference'
      ? (zh ? '使用已保存的参考地形' : 'Use the saved reference geometry')
      : (zh ? '使用地图自动视图的地形' : 'Use the automatic atlas geometry')}</p>
    {atlas.artHash
      ? <p className="break-all">{atlas.artworkState === 'stale'
        ? (zh ? '旧底图包' : 'Old basemap package') : atlas.artworkState === 'temporary'
          ? (zh ? '当前窗口的临时底图' : 'Temporary artwork in this window')
          : (zh ? '目标底图' : 'Selected artwork')} <code>{atlas.artHash}</code></p>
      : <p>{zh ? '程序原图' : 'Procedural original'}</p>}
    {atlas.textScale != null && <p>{zh ? '地图文字大小' : 'Label size'} · {Math.round(atlas.textScale * 100)}%</p>}
    {!!changes.length && <ul>{changes.map(([layer, shown]) => <li key={layer}>
      {zh ? ATLAS_LAYER_LABELS[layer] : layer} · {shown ? (zh ? '显示' : 'Shown') : (zh ? '隐藏' : 'Hidden')}
    </li>)}</ul>}
  </div>
}

function WorldPackageConsent({ declaration, zh }: { declaration: NonNullable<McpApproval['sharing']>; zh: boolean }) {
  return <div className="mt-2 max-h-56 space-y-1 overflow-auto whitespace-pre-wrap break-words text-sm">
    <p>{zh ? '作者' : 'Author'} · {declaration.authorName}</p>
    <p>{zh ? '署名说明' : 'Attribution'} · {declaration.attribution}</p>
    <p>{zh ? '许可' : 'License'} · {declaration.license}</p>
    <ul>{WORLD_PACKAGE_USES.map(use => <li key={use}>
      {zh ? WORLD_USE_NAMES[use] : use} · {declaration.allowedUses[use] ? (zh ? '允许' : 'Allowed') : (zh ? '不允许' : 'Disallowed')}
    </li>)}</ul>
    {!!declaration.contentWarnings.length && <ul aria-label={zh ? '内容警告' : 'Content warnings'}>
      {declaration.contentWarnings.map((warning, index) => <li key={index}>{warning}</li>)}
    </ul>}
    <p className="break-all">{zh ? '发布版本校验' : 'Release hash'} <code>{declaration.releaseHash}</code></p>
  </div>
}

const STORY_GENERATION_MODE = { expand: ['扩展', 'Expand'], rewrite: ['重写', 'Rewrite'], polish: ['润色', 'Polish'] } as const
const RENAME_ENTITY_KIND = { character: ['角色', 'Character'], location: ['地点', 'Location'], codexEntry: ['词条', 'Codex entry'] } as const

function AuthorTextReview({ edit, zh }: { edit: NonNullable<McpApproval['authorText']>; zh: boolean }) {
  const fields = edit.field ? [edit.field] : edit.fields ?? []
  const rename = edit.entityRename
  return <div className="mt-2 max-h-72 space-y-2 overflow-auto break-words text-sm">
    {edit.markdownMode === 'source' && <p>{zh ? '打开源码，向当前 MCP 连接提供原文附件。' : 'Show the source and share its original text with this MCP connection.'}</p>}
    {edit.markdownMode === 'reading' && <p>{zh ? '返回应用的 Markdown 阅读视图。' : 'Return to the native Markdown reading view.'}</p>}
    {edit.markdownMode === 'editing' && <p>{zh ? '打开当前字段的原生源码编辑器。' : 'Open the native source editor for this field.'}</p>}
    {fields.map(field => <div key={field.label}>
      <p className="font-medium">{field.label}</p>
      <p>{field.currentView ? (zh ? '当前状态' : 'Current state') : (zh ? '已保存内容' : 'Saved text')}</p>
      <pre className="whitespace-pre-wrap">{field.value ?? (zh ? '尚未填写' : 'Empty')}</pre>
      {field.remove && <p>{zh ? '确认后删除这条便签。' : 'Confirm to delete this sticky note.'}</p>}
      {field.proposed !== undefined && <div>
        <p>{field.currentView ? (zh ? '将执行的操作' : 'Requested action') : (zh ? '拟保存内容' : 'Proposed text')}</p>
        <pre className="whitespace-pre-wrap">{field.proposed || (zh ? '清空' : 'Clear')}</pre>
      </div>}
    </div>)}
    {edit.generation && <div>
      <p>{STORY_GENERATION_MODE[edit.generation.mode][zh ? 0 : 1]}</p>
      {edit.generation.instruction && <pre className="whitespace-pre-wrap">{edit.generation.instruction}</pre>}
      <p>{zh ? '所列模型会接收本作品经登记的相关上下文。生成结果待作者确认。'
        : 'The listed model receives relevant registered context from this work. The result awaits author review.'}</p>
    </div>}
    {edit.candidateDecision && <p>{edit.candidateDecision === 'adopt' ? (zh ? '采纳此候选。' : 'Adopt this candidate.')
      : (zh ? '拒绝此候选。' : 'Reject this candidate.')}</p>}
    {rename && <div className="space-y-1">
      <p>{rename.workTitle} · {RENAME_ENTITY_KIND[rename.target.kind][zh ? 0 : 1]} #{rename.target.id}</p>
      <p>{rename.oldName} → {rename.newName}</p>
      {rename.impact && <>
        <p>{zh ? `正文命中 ${rename.impact.chapterReplacementCount} 处` : `${rename.impact.chapterReplacementCount} manuscript matches`}</p>
        <ul>{rename.impact.structuredCounts.map(item => <li key={item.label}>{item.label} · {item.count}</li>)}</ul>
        {!!rename.impact.manualReview.length && <details>
          <summary>{zh ? `需人工复核 ${rename.impact.manualReview.length} 条` : `${rename.impact.manualReview.length} items need manual review`}</summary>
          <ul>{rename.impact.manualReview.map(item => <li key={item.source + item.label + item.detail}>{item.source} · {item.label} · {item.detail}</li>)}</ul>
        </details>}
        {rename.impact.warnings.map(warning => <p key={warning}>{warning}</p>)}
      </>}
    </div>}
    {edit.query !== undefined && <dl className="space-y-1">
      <div><dt className="inline font-medium">{zh ? '查找' : 'Find'} · </dt><dd className="inline whitespace-pre-wrap">{edit.query}</dd></div>
      {edit.replacement !== undefined && <div><dt className="inline font-medium">{zh ? '替换为' : 'Replace with'} · </dt>
        <dd className="inline whitespace-pre-wrap">{edit.replacement || (zh ? '删除命中文字' : 'Delete matching text')}</dd></div>}
      <div><dt className="inline font-medium">{zh ? '范围' : 'Scope'} · </dt>
        <dd className="inline">{edit.manuscript
          ? <>{edit.manuscript.workTitle} · {edit.manuscript.kind === 'book' ? (zh ? '全书' : 'Entire manuscript') : edit.manuscript.chapterTitle}
            {edit.manuscript.kind === 'occurrence' && (zh ? ` · 第 ${edit.manuscript.occurrenceIndex + 1} 处命中`
              : ` · Match ${edit.manuscript.occurrenceIndex + 1}`)}</>
          : edit.targets?.join(' · ')}{edit.worldGroupName && <> · {edit.worldGroupName}</>}</dd></div>
      {edit.caseSensitive && <div>{zh ? '区分大小写' : 'Case sensitive'}</div>}
      {edit.wholeWord && <div>{zh ? '全字匹配' : 'Whole words'}</div>}
      {edit.useRegex && <div>{zh ? '正则匹配' : 'Regular expression'}</div>}
    </dl>}
    {edit.unchanged && <p>{zh ? '拟保存内容与当前正文一致。' : 'The proposed text matches the saved chapter.'}</p>}
    {edit.comparePolish && <div>
      <p>{zh ? '对照润色会保留改写前的恢复快照，并将有文字差异的改稿保存为本作品的文风样本。'
        : 'Compare polish keeps a pre-edit snapshot and saves substantive text changes as a style sample for this work.'}</p>
      {edit.comparePolish.warnings.length > 0 && <ul className="mt-1 list-disc space-y-1 pl-4">
        {edit.comparePolish.warnings.map(({ quote, reason }, index) => <li key={index}>{quote} · {reason}</li>)}
      </ul>}
    </div>}
    {rename?.snapshotId ? <p>{zh ? `按原快照 #${rename.snapshotId} 恢复以下字段。相关字段或引用变化时，应用会保留后续编辑。`
      : `Restore the fields below from snapshot #${rename.snapshotId}. StoryForge preserves later edits if the fields or references have changed.`}</p>
      : edit.replacementUndo ? <p>{zh ? `按原快照 #${edit.replacementUndo.snapshotId} 恢复以下字段。替换后相关字段发生变化时，应用会停止撤销。`
      : `Restore the fields below from the original replacement receipt for snapshot #${edit.replacementUndo.snapshotId}. StoryForge stops if an affected field has changed.`}</p>
      : edit.changes && <p>{zh ? '确认后先保存项目快照，再写入以下改动。' : 'Approval saves a workspace snapshot before committing these changes.'}</p>}
    {edit.changes?.map((change, index) => <details key={change.target + ':' + change.id} open={index === 0}>
      <summary>{change.label} · {change.fields.join(' · ')}</summary>
      <div className="grid gap-2 sm:grid-cols-2">
        <div><p>{zh ? '当前内容' : 'Current text'}</p>
          <pre className="max-h-48 overflow-auto whitespace-pre-wrap">{JSON.stringify(change.before, null, 2)}</pre></div>
        <div><p>{zh ? '拟保存内容' : 'Proposed text'}</p>
          <pre className="max-h-48 overflow-auto whitespace-pre-wrap">{JSON.stringify(change.after, null, 2)}</pre></div>
      </div>
    </details>)}
    {!!edit.protectedNames?.length && <ul>{edit.protectedNames.map(name => <li key={name}>{name}</li>)}</ul>}
  </div>
}

const OUTLINE_ACTION_TITLES = {
  add: ['新增节点', 'Add node'], edit: ['修改大纲', 'Edit outline'], move: ['移动章节', 'Move chapter'],
  reorder: ['调整同级顺序', 'Reorder siblings'], remove: ['删除节点及其下级内容', 'Remove node and its descendants'],
  'clear-volume-chapters': ['清空本卷章节', 'Clear chapters in this volume'],
} as const

function OutlineChangeReview({ outline, zh }: { outline: NonNullable<McpApproval['outline']>; zh: boolean }) {
  return <div className="mt-2 max-h-72 space-y-2 overflow-auto break-words text-sm">
    <p className="font-medium">{OUTLINE_ACTION_TITLES[outline.action][zh ? 0 : 1]}</p>
    <p>{zh ? '确认后先保存项目快照，再提交大纲改动。' : 'Approval saves a workspace snapshot before committing the outline change.'}</p>
    {outline.volume && <p>{zh ? '目标卷' : 'Target volume'} · {outline.volume.title} · #{outline.volume.nodeId}</p>}
    {outline.parent && <p>{zh ? '上级节点' : 'Parent'} · {outline.parent}</p>}
    {outline.worldGroup && <p>{zh ? '世界分组' : 'World group'} · {outline.worldGroup}</p>}
    {outline.position !== undefined && <p>{zh ? '目标位置' : 'Destination position'} · {outline.position + 1}</p>}
    {outline.chapterCount !== undefined && <p>
      {zh ? '随同删除的正文与场景细纲' : 'Manuscripts and scene outlines to be removed'} · {outline.chapterCount} / {outline.detailedOutlineCount}
    </p>}
    {!!outline.entries.length && <ol className="list-decimal pl-5">
      {outline.entries.map(entry => <li key={entry.nodeId}>{entry.title} · #{entry.nodeId}</li>)}
    </ol>}
    {outline.before && <div><p>{zh ? '当前大纲' : 'Current outline'}</p>
      <p className="font-medium">{outline.before.title}</p><pre className="whitespace-pre-wrap">{outline.before.summary}</pre>
    </div>}
    {outline.after && <div><p>{zh ? '拟保存大纲' : 'Proposed outline'}</p>
      <p className="font-medium">{outline.after.title}</p><pre className="whitespace-pre-wrap">{outline.after.summary}</pre>
    </div>}
  </div>
}

const LOCATION_REVIEW_ACTIONS = {
  read: ['披露地点', 'Disclose location'], add: ['新增地点', 'Add location'], edit: ['编辑地点', 'Edit location'],
  move: ['移动地点', 'Move location'], remove: ['删除地点子树', 'Remove location subtree'],
} as const
const LOCATION_REVIEW_FIELDS = {
  name: ['名称', 'Name'], tags: ['标签', 'Tags'], description: ['描述', 'Description'], significance: ['剧情作用', 'Story significance'],
} as const

function LocationChangeReview({ location, zh }: { location: NonNullable<McpApproval['location']>; zh: boolean }) {
  const lang = zh ? 0 : 1
  const fields = (values: NonNullable<typeof location.before> | NonNullable<typeof location.after>) =>
    Object.entries(LOCATION_REVIEW_FIELDS).map(([key, labels]) => {
      const value: unknown = Reflect.get(values, key)
      return typeof value === 'string' && <div key={key}><dt>{labels[lang]}</dt><dd className="whitespace-pre-wrap">{value || '—'}</dd></div>
    })
  return <div className="mt-2 max-h-72 space-y-2 overflow-auto break-words text-sm">
    <p className="font-medium">{LOCATION_REVIEW_ACTIONS[location.action][lang]} · {location.name}</p>
    {(location.parent || location.root) && <p>{zh ? '目标上级' : 'Destination parent'} · {location.parent ?? (zh ? '根层级' : 'Root')}</p>}
    {location.before && <dl>{fields(location.before)}</dl>}
    {location.after && <div><p>{zh ? '拟保存字段' : 'Proposed fields'}</p><dl>{fields(location.after)}</dl></div>}
    {!!location.removedLocations?.length && <div><p>{zh ? '以下地点将被删除。' : 'These locations will be removed.'}</p>
      <ul>{location.removedLocations.map(row => <li key={row.id}>#{row.id} · {row.name}</li>)}</ul></div>}
    {!!location.links?.length && <div><p>{zh ? '原生生命周期会清理地点引用。' : 'The native lifecycle clears these location links.'}</p>
      <ul>{location.links.map(link => <li key={link.table + ':' + link.recordId}>{link.table === 'characters'
        ? (zh ? '角色' : 'Character') : (zh ? '词条' : 'Codex entry')} · #{link.recordId} · {link.name}</li>)}</ul></div>}
  </div>
}

const LOCATION_EXTRACTION_ACTIONS = {
  generate: ['从正文提取地点', 'Extract locations from manuscript'], resume: ['继续原检查点', 'Resume the original checkpoint'],
  'read-candidate': ['披露地点候选', 'Disclose location candidates'], 'read-response': ['披露模型原答', 'Disclose the original model reply'],
  adopt: ['采纳选中的地点', 'Adopt the selected locations'], reject: ['拒绝本次地点候选', 'Reject these location candidates'],
  end: ['结束本次提取', 'End this extraction'],
} as const

const GEOGRAPHY_REVIEW_ACTIONS = {
  read: ['披露地理原件', 'Disclose geography'], overview: ['保存地理总述', 'Save geography overview'],
  add: ['新增地理节点', 'Add geography node'], edit: ['编辑地理节点', 'Edit geography node'],
  move: ['移动地理节点', 'Move geography node'], remove: ['删除地理子树', 'Remove geography subtree'],
} as const

function GeographyReview({ geography, zh }: { geography: NonNullable<McpApproval['geography']>; zh: boolean }) {
  return <div className="mt-2 max-h-72 space-y-2 overflow-auto break-words text-sm">
    <p className="font-medium">{GEOGRAPHY_REVIEW_ACTIONS[geography.action][zh ? 0 : 1]} · {geography.title}{geography.groupName && ` · ${geography.groupName}`}</p>
    {geography.action === 'read' && <p>{zh ? '地理总述字符数' : 'Overview characters'} · {geography.overviewLength} · {zh ? '地点树原件字符数' : 'Tree JSON characters'} · {geography.treeLength}</p>}
    {geography.action === 'move' && <p>{zh ? '目标上级' : 'Destination parent'} · {geography.parent ?? (zh ? '根层级' : 'Root')}</p>}
    {geography.original !== undefined && <div><p>{zh ? '当前保存内容' : 'Saved content'}</p><pre className="whitespace-pre-wrap">{geography.original}</pre></div>}
    {geography.revised !== undefined && <div><p>{zh ? '确认保存内容' : 'Content to save'}</p><pre className="whitespace-pre-wrap">{geography.revised}</pre></div>}
    {!!geography.removed?.length && <div><p>{zh ? '删除的地理节点' : 'Geography nodes to remove'}</p>
      <ul>{geography.removed.map(node => <li key={node.id}>{node.name} · {node.id}</li>)}</ul></div>}
  </div>
}

const CODEX_REVIEW_ACTIONS = {
  read: ['披露词条', 'Disclose entry'], add: ['新增词条', 'Add entry'], edit: ['保存词条', 'Save entry'], remove: ['删除词条', 'Remove entry'],
} as const

function CodexReview({ codex, zh }: { codex: NonNullable<McpApproval['codex']>; zh: boolean }) {
  return <div className="mt-2 max-h-72 space-y-2 overflow-auto break-words text-sm">
    <p className="font-medium">{CODEX_REVIEW_ACTIONS[codex.action][zh ? 0 : 1]} · {codex.category} · {codex.name}{codex.groupName && ` · ${codex.groupName}`}</p>
    {codex.original && <div><p>{zh ? '当前保存内容' : 'Saved content'}</p><pre className="whitespace-pre-wrap">{JSON.stringify(codex.original, null, 2)}</pre></div>}
    {codex.proposed && <div><p>{zh ? '确认保存内容' : 'Content to save'}</p><pre className="whitespace-pre-wrap">{JSON.stringify(codex.proposed, null, 2)}</pre></div>}
    {!!codex.links?.length && <div><p>{zh ? '选定的关联' : 'Selected references'}</p>
      <ul>{codex.links.map(link => <li key={`${link.field}:${link.table}:${link.id}`}>{link.name} · #{link.id}</li>)}</ul></div>}
    {!!codex.affected?.length && <div><p>{zh ? '删除词条时会清除这些关联' : 'Removing the entry clears these references'}</p>
      <ul>{codex.affected.map(item => <li key={`${item.table}:${item.id}`}>{item.name && `${item.name} · `}{item.table} · #{item.id}</li>)}</ul></div>}
  </div>
}

const CODEX_CATEGORY_REVIEW_ACTIONS = {
  read: ['披露分类原件', 'Disclose category'], add: ['新增分类', 'Add category'], edit: ['保存分类', 'Save category'], remove: ['删除分类及下属内容', 'Remove category and its contents'],
} as const
const CODEX_CATEGORY_DOMAINS = {
  natural: ['自然环境', 'Natural environment'], humanity: ['人文环境', 'Society'], origin: ['世界起源', 'World origins'],
} as const

function CodexCategoryReview({ category, zh }: { category: NonNullable<McpApproval['codexCategory']>; zh: boolean }) {
  const language = zh ? 0 : 1
  return <div className="mt-2 max-h-72 space-y-2 overflow-auto break-words text-sm">
    <p className="font-medium">{CODEX_CATEGORY_REVIEW_ACTIONS[category.action][language]} · {CODEX_CATEGORY_DOMAINS[category.domain][language]} · {category.title}</p>
    {category.parent !== undefined && <p>{zh ? '目标上级' : 'Destination parent'} · {category.parent ?? (zh ? '根分类' : 'Root')}</p>}
    {category.original && <div><p>{zh ? '当前保存内容' : 'Saved content'}</p><pre className="whitespace-pre-wrap">{JSON.stringify(category.original, null, 2)}</pre></div>}
    {category.proposed && <div><p>{zh ? '确认保存内容' : 'Content to save'}</p><pre className="whitespace-pre-wrap">{JSON.stringify(category.proposed, null, 2)}</pre></div>}
    {!!category.initializing?.length && <p>{zh ? '首次初始化的内置分类' : 'Built-in categories to initialize'} · {category.initializing.join(', ')}</p>}
    {!!category.retainedFields?.length && <p>{zh ? '原字段值仍保存在词条中' : 'Original field values remain stored'} · {category.retainedFieldEntryCount} {zh ? '条词条' : 'entries'} · {category.retainedFields.join(', ')}</p>}
    {!!category.categories?.length && <div><p>{zh ? '将删除的分类' : 'Categories to remove'} · {category.categories.length}</p>
      <ul>{category.categories.map(item => <li key={item.id}>{item.name} · #{item.id}</li>)}</ul></div>}
    {!!category.entries?.length && <div><p>{zh ? '将删除的词条' : 'Entries to remove'} · {category.entries.length}</p>
      <ul>{category.entries.map(item => <li key={item.id}>{item.name} · #{item.id}{item.worldGroupId != null && ` · ${zh ? '世界组' : 'World group'} #${item.worldGroupId}`}</li>)}</ul></div>}
    {!!category.references?.length && <div><p>{zh ? '将清除的关联' : 'References to clear'}</p>
      <ul>{category.references.map(item => <li key={`${item.table}:${item.id}`}>{item.name && `${item.name} · `}{item.table} · #{item.id}</li>)}</ul></div>}
  </div>
}

function HistoryAnalysisReview({ analysis, zh }: { analysis: NonNullable<McpApproval['historyAnalysis']>; zh: boolean }) {
  const task = analysis.mode === 'consult' ? (zh ? '历史考据' : 'Historical research') : (zh ? '头脑风暴' : 'Brainstorming')
  const action = {
    start: zh ? '生成候选' : 'Generate candidate', adopt: analysis.continuingAdoption
      ? (zh ? '继续原确认' : 'Continue the original adoption') : (zh ? '采纳候选' : 'Adopt candidate'),
    reject: zh ? '拒绝候选' : 'Reject candidate', end: zh ? '结束原任务' : 'End original run',
    'read-candidate': zh ? '披露候选' : 'Disclose candidate', 'read-response': zh ? '披露模型原答' : 'Disclose original response',
  }[analysis.action]
  const target = analysis.targetKind === 'event' ? (zh ? '历史事件' : 'History event') : (zh ? '历史关键词' : 'History keyword')
  return <div className="mt-2 max-h-72 space-y-2 overflow-auto break-words text-sm">
    <p className="font-medium">{action} · {task}{analysis.targetId && ` · ${target} ${analysis.item ?? `#${analysis.targetId}`}`}
      {analysis.group && ` · ${analysis.group}`}{analysis.runId && ` · #${analysis.runId}`}</p>
    {analysis.sources?.length ? <p>{zh ? '已登记来源' : 'Registered sources'} · {analysis.sources.join(', ')}</p> : null}
    {analysis.instructions && <pre className="whitespace-pre-wrap">{analysis.instructions}</pre>}
    {analysis.responseHash && <p className="break-all">{analysis.responseHash}</p>}
    {analysis.candidateText && <pre className="whitespace-pre-wrap">{analysis.candidateText}</pre>}
  </div>
}

function CodexProductionReview({ production, zh }: { production: NonNullable<McpApproval['codexProduction']>; zh: boolean }) {
  const action = { start: ['生成候选', 'Generate candidates'], resume: ['恢复原任务', 'Resume original run'],
    revise: ['保存作者稿', 'Save author draft'], adopt: ['采纳所选词条', 'Adopt selected entries'],
    reject: ['拒绝候选', 'Reject candidates'], end: ['结束原任务', 'End original run'], disclose: ['披露原件', 'Disclose original'] }[production.action]
  const mode = production.mode === 'extract' ? (zh ? '原文拆分' : 'Source extraction') : (zh ? '创意补全' : 'Creative enrichment')
  return <div className="space-y-2 text-xs">
    <p className="font-medium">{action[zh ? 0 : 1]} · {mode} · {production.category ?? `#${production.categoryId}`}
      {production.worldGroup && ` · ${production.worldGroup}`}
      {production.runId && ` · #${production.runId}`}
    </p>
    {production.action === 'start' && <p>{production.supplementTags
      ? (zh ? '允许补充标签' : 'Allow supplementary tags') : (zh ? '补充标签关闭' : 'Supplementary tags off')}</p>}
    {production.context && <p>{zh ? '已登记的世界上下文' : 'Registered World context'} · {production.context.sources.join(', ')}</p>}
    {production.recoverySource && <p>{({
      'saved-response': zh ? '使用已保存的模型原答' : 'Use the saved model response',
      'provider-receipt': zh ? '查询原模型请求回执' : 'Check the original model request receipt',
      'original-model': zh ? '用原模型继续尚未派发的内容' : 'Send the remaining input to the original model',
    })[production.recoverySource]}</p>}
    {production.disclosure && <p className="break-all">
      {({ candidate: zh ? '模型候选' : 'Model candidate', draft: zh ? '作者稿' : 'Author draft',
        source: zh ? '原输入' : 'Original input', response: zh ? '模型原答' : 'Original model response' })[production.disclosure.kind]}
      {production.disclosure.hash && ` · ${production.disclosure.hash}`}
    </p>}
    {production.text && <pre className="max-h-48 overflow-auto whitespace-pre-wrap break-words">{production.text}</pre>}
    {production.rows?.map(({ index, name, ...fields }) => <details key={index} className="rounded border border-[var(--color-line)] p-2">
      <summary>{index + 1}. {name}</summary>
      <pre className="max-h-40 overflow-auto whitespace-pre-wrap break-words">{JSON.stringify(fields, null, 2)}</pre>
    </details>)}
  </div>
}

function LocationExtractionReview({ extraction, zh }: { extraction: NonNullable<McpApproval['locationExtraction']>; zh: boolean }) {
  return <div className="mt-2 max-h-72 space-y-2 overflow-auto break-words text-sm">
    <p>{LOCATION_EXTRACTION_ACTIONS[extraction.action][zh ? 0 : 1]}{extraction.runId !== undefined && <> · #{extraction.runId}</>}</p>
    {extraction.source && <div>
      <p>{zh ? '已保存章节' : 'Saved chapters'} · {extraction.source.chapterCount} · {zh ? '模型请求' : 'Model requests'} · {extraction.source.callCount}</p>
      <p>{zh ? '所列模型会接收已保存的正文和地点上下文，可能产生费用。生成结果待作者采纳。'
        : 'The listed model receives saved manuscript and location context and may incur charges. Candidates await adoption.'}</p>
    </div>}
    {extraction.callIndex !== undefined && <p>{zh ? '原始请求' : 'Original request'} · {extraction.callIndex + 1}</p>}
    {extraction.recoveringAdoption && <p>{zh ? '继续原作者确认的采纳，只校验或保存已选地点。'
      : 'Continue the original author-approved adoption and verify or save the selected locations.'}</p>}
    {extraction.rows?.map(row => <div key={row.index}>
      <p className="font-medium">{row.name} {row.tags.join(' · ')}</p>
      {row.description && <p className="whitespace-pre-wrap">{row.description}</p>}
      {row.significance && <p className="whitespace-pre-wrap">{row.significance}</p>}
    </div>)}
  </div>
}

function DetailedSceneChangeReview({ scene, zh }: { scene: NonNullable<McpApproval['detailedScene']>; zh: boolean }) {
  const actions = { add: ['新增场景', 'Add scene'], edit: ['编辑场景', 'Edit scene'], remove: ['删除场景', 'Remove scene'] } as const
  return <div className="mt-2 max-h-72 space-y-2 overflow-auto break-words text-sm">
    <p>{scene.chapterTitle} · {actions[scene.action][zh ? 0 : 1]}{scene.sceneId && <> · {scene.sceneId}</>}</p>
    <p>{zh ? '确认后先保存项目快照，再提交场景改动。' : 'Approval saves a workspace snapshot before committing the scene change.'}</p>
    {scene.before && <div><p>{zh ? '当前场景' : 'Current scene'}</p>
      <pre className="whitespace-pre-wrap">{JSON.stringify(scene.before, null, 2)}</pre></div>}
    {scene.after && <div><p>{zh ? '拟保存场景' : 'Proposed scene'}</p>
      <pre className="whitespace-pre-wrap">{JSON.stringify(scene.after, null, 2)}</pre></div>}
  </div>
}

function ApprovalMediaPreview({ media, label, onImageLoad, onImageError }: {
  media: Blob; label: string; onImageLoad?: () => void; onImageError?: () => void
}) {
  const [url, setUrl] = useState<string>()
  useEffect(() => {
    const url = URL.createObjectURL(media)
    setUrl(url)
    return () => URL.revokeObjectURL(url)
  }, [media])
  if (!url) return null
  return media.type.startsWith('audio/') ? <audio src={url} controls preload="metadata" aria-label={label} />
    : <img className="mx-auto max-h-60 max-w-full object-contain" src={url} alt={label} onLoad={onImageLoad} onError={onImageError} />
}

function TableAudioApproval({ app, id, mode, zh, onChange }: {
  app: McpApplication; id: string; zh: boolean
  mode: NonNullable<NonNullable<McpApproval['ttrpgOpen']>['audio']>
  onChange: (value: import('../../lib/storyforge-mcp/ttrpg-audio').AudioConsent) => void
}) {
  const [file, setFile] = useState<File>()
  const [active, setActive] = useState(false)
  const [url, setUrl] = useState('')
  const [heard, setHeard] = useState(false)
  const [agreed, setAgreed] = useState(false)
  const listening = mode !== 'upload' && mode !== 'usage-rights'
  const opinion = mode === 'listen-accept' || mode === 'listen-reject'
  useEffect(() => {
    if (!active || !listening) return
    let closed = false, link = '', dispose = () => {}
    const close = () => {
      if (closed) return
      closed = true
      dispose()
      if (link) URL.revokeObjectURL(link)
    }
    const invalidate = () => {
      close()
      setActive(false); setUrl(''); setHeard(false); setAgreed(false); onChange({})
    }
    void app.auditionTableAudio(id, invalidate).then(value => {
      if (closed) { value.dispose(); return }
      dispose = value.dispose
      link = URL.createObjectURL(value.blob)
      setUrl(link)
    }).catch(invalidate)
    return close
  }, [app, id, active, listening, onChange])
  const label = mode === 'listen-accept' ? (zh ? '我本人已试听并认可此候选的质量' : 'I listened and accept this candidate’s quality')
    : mode === 'listen-reject' ? (zh ? '我本人已试听并按上述理由拒绝此候选' : 'I listened and reject this candidate for the reason shown')
    : listening ? (zh ? '结束本机试听，不发送音频' : 'End local preview and keep audio on this device')
    : (zh ? '我有权为本局所列接收者使用这份音频' : 'I have the rights to use this audio for the listed recipients')
  return <div className="space-y-2">
    {mode === 'upload' && <input type="file" accept="audio/*" aria-label={zh ? '选择本局音频' : 'Choose session audio'}
      onChange={event => { setFile(event.currentTarget.files?.[0]); setAgreed(false); onChange({}) }} />}
    {listening && !active && <button type="button" className="lf-action" onClick={() => setActive(true)}>{zh ? '读取原音频供本机试听' : 'Load original audio locally'}</button>}
    {url && <audio src={url} controls preload="metadata" onEnded={() => setHeard(true)} />}
    <label><input type="checkbox" checked={agreed} disabled={(listening && !url) || (opinion && !heard) || (mode === 'upload' && !file)}
      onChange={event => { setAgreed(event.currentTarget.checked); onChange({ file, confirmed: event.currentTarget.checked }) }} /> {label}</label>
  </div>
}

function AvgAudioApproval({ app, operationId, onReady, zh }: {
  app: McpApplication; operationId: string; onReady: (ready: boolean) => void; zh: boolean
}) {
  const [source, setSource] = useState<McpAvgAudition>()
  const [loading, setLoading] = useState(false)
  const [failed, setFailed] = useState(false)
  const observe = (proof: McpAvgAudioObservation | null) => onReady(app.observeAvgApprovalAudio(operationId, proof))
  const load = async () => {
    setLoading(true)
    setFailed(false)
    try { setSource(await app.readAvgApprovalAudio(operationId)) }
    catch { setFailed(true) }
    finally { setLoading(false) }
  }
  return <div className="my-2 space-y-1">
    {!source && <button type="button" className="lf-action" disabled={loading} onClick={() => { void load() }}>
      {zh ? '核验并打开准确音频' : 'Open the verified audio'}
    </button>}
    {failed && <p role="alert">{zh ? '准确音频校验失败。' : 'The exact audio could not be verified.'}</p>}
    {source && <Suspense fallback={<p role="status">{zh ? '正在打开原生审听控件…' : 'Opening the native audition player…'}</p>}>
      {source.kind === 'sound' ? <AvgSoundAudition {...source} disabled={false} onObservation={heard => observe(heard && { kind: 'sound', heard })} />
        : <AvgVoiceAudition {...source} onObservation={heard => observe(heard && { kind: 'voice', heard })} />}
    </Suspense>}
  </div>
}

type AvgRecoveryReview = import('../../lib/storyforge-mcp/avg-media-recovery').AvgMediaRecoveryReview

function AvgRecoveryOriginal({ app, operationId, item, zh, onViewed }: {
  app: McpApplication; operationId: string; item: AvgRecoveryReview['items'][number]; zh: boolean; onViewed: (key: string) => void
}) {
  const [media, setMedia] = useState<Blob>()
  const [loading, setLoading] = useState(false)
  const [failed, setFailed] = useState(false)
  const label = item.kind === 'voice' ? (zh ? '打开原音频' : 'Open original audio') : (zh ? '打开原图' : 'Open original image')
  const load = async () => {
    setLoading(true)
    setFailed(false)
    try {
      setMedia(await app.readAvgMediaRecoveryApprovalOriginal(operationId, item.kind, item.requirementKey))
      if (item.kind === 'voice') onViewed(`voice:${item.requirementKey}`)
    } catch { setFailed(true) }
    finally { setLoading(false) }
  }
  return <div className="mt-1">
    {media ? <ApprovalMediaPreview media={media} label={item.label}
      onImageLoad={() => { if (app.observeAvgMediaRecoveryApprovalImage(operationId, item.requirementKey)) onViewed(`image:${item.requirementKey}`) }}
      onImageError={() => { setMedia(undefined); setFailed(true) }} />
      : <button type="button" className="lf-action" aria-label={`${label} · ${item.requirementKey}`} disabled={loading} onClick={() => { void load() }}>{label}</button>}
    {failed && <p role="alert">{zh ? '无法核对这个原件。' : 'This original could not be verified.'}</p>}
  </div>
}

function CoverImageApproval({ review, zh }: { review: NonNullable<McpApproval['coverImageReview']>; zh: boolean }) {
  const artifact = review.artifact && ({
    'candidate-image': ['候选原图', 'Original candidate image'], draft: ['封面草稿', 'Cover brief'],
    'retained-response': ['保存的服务响应原文', 'Retained provider response'],
    'provider-receipt': ['服务响应凭据', 'Provider response receipt'], 'input-manifest': ['实际输入清单', 'Input manifest'],
  })[review.artifact][zh ? 0 : 1]
  return <div className="mt-2 space-y-2 break-words text-sm">
    <p>{review.title}{review.runId && ` · #${review.runId}`}{artifact && ` · ${artifact}`}</p>
    {review.connection && <p>{review.connection}</p>}
    {review.sources && <>
      <p>{zh ? '确认后向所列图片服务发送一次生成请求，可能产生费用。' : 'Approval sends one request to the listed image service and may incur a charge.'}</p>
      <pre className="max-h-44 overflow-auto whitespace-pre-wrap">{JSON.stringify(zh ? {
        作品名: review.title, 简介: review.sources.description, 题材: review.sources.genres, 提示词: review.sources.prompt,
      } : { title: review.title, ...review.sources }, null, 2)}</pre>
    </>}
    {review.unresolvedPrevious && <p role="status">{zh ? '原请求结果未知。此操作将发起另一笔付费请求。'
      : 'The previous request has an unknown outcome. This authorizes a new billable request.'}</p>}
    {(review.action === 'recover' || review.action === 'repair') && <p>{zh ? '从本机已经保存的响应恢复候选。' : 'Recover the candidate from the response saved on this device.'}</p>}
    {review.action === 'stop' && <p>{zh ? '结束本机等待。已发出的请求可能产生费用。' : 'Stop waiting on this device. A dispatched request may still incur a charge.'}</p>}
    {review.digest && <code className="break-all">{review.digest}</code>}
    {review.image && <ApprovalMediaPreview media={review.image} label={zh ? '本次确认的封面候选原图' : 'Original cover candidate for this approval'} />}
  </div>
}

function VisualApprovalImage({ app, operationId, imageKey, asset, onViewed, zh }: {
  app: McpApplication; operationId: string; imageKey: string; onViewed: (key: string) => void; zh: boolean
  asset: { alt: string; width: number; height: number; license: string; decision: { decision: 'approved' | 'rejected'; note: string } }
}) {
  const [requested, setRequested] = useState(false)
  const [url, setUrl] = useState('')
  const [failed, setFailed] = useState(false)
  useEffect(() => {
    if (!requested) return
    let active = true
    let created = ''
    void app.readVisualApprovalImage(operationId, imageKey).then(blob => {
      if (!active) return
      created = URL.createObjectURL(blob)
      setUrl(created)
    }).catch(() => { if (active) setFailed(true) })
    return () => { active = false; if (created) URL.revokeObjectURL(created) }
  }, [app, operationId, imageKey, requested])
  return <details className="rounded border border-border p-2" onToggle={event => { if (event.currentTarget.open) setRequested(true) }}>
    <summary className="cursor-pointer">{asset.alt} · {asset.decision.decision === 'approved'
      ? (zh ? '拟接受' : 'Proposed approval') : (zh ? '拟退回' : 'Proposed rejection')}</summary>
    {failed ? <p role="alert">{zh ? '图片校验或解码失败。' : 'The image could not be verified or decoded.'}</p>
      : url ? <img src={url} alt={asset.alt} className="mx-auto max-h-72 max-w-full object-contain"
        onLoad={() => { if (app.observeVisualApprovalImage(operationId, imageKey)) onViewed(imageKey) }}
        onError={() => setFailed(true)} />
        : requested && <p role="status">{zh ? '正在核验图片' : 'Verifying the image'}</p>}
    <p>{asset.width}×{asset.height} · {asset.license}</p>
    {asset.decision.note && <p className="whitespace-pre-wrap">{asset.decision.note}</p>}
  </details>
}

const LONGFORM_DRAFT_APPROVAL_BUTTONS: Partial<Record<McpApproval['name'], { zh: string; en: string }>> = {
  storyforge_longform_draft_start: { zh: '确认开始写作', en: 'Authorize drafting' },
  storyforge_longform_draft_continue: { zh: '确认继续写作', en: 'Authorize continuation' },
  storyforge_longform_draft_read: { zh: '确认披露初稿原件', en: 'Disclose draft evidence' },
  storyforge_longform_draft_control: { zh: '确认初稿任务操作', en: 'Confirm draft action' },
  storyforge_longform_draft_adopt: { zh: '确认采纳为新卷', en: 'Adopt as a new volume' },
  storyforge_longform_book_start: { zh: '确认开始写全书', en: 'Authorize full-book drafting' },
  storyforge_longform_book_continue: { zh: '确认继续写全书', en: 'Continue the full-book draft' },
  storyforge_longform_book_read: { zh: '确认披露全书原件', en: 'Disclose full-book evidence' },
  storyforge_longform_book_control: { zh: '确认全书任务操作', en: 'Confirm full-book action' },
  storyforge_longform_book_adopt: { zh: '确认采纳全书', en: 'Adopt the full-book draft' },
  storyforge_longform_conversation_read: { zh: '确认披露会谈原件', en: 'Disclose conversation record' },
  storyforge_longform_voice_change: { zh: '确认语音操作', en: 'Confirm voice action' },
  storyforge_longform_voice_transcript_read: { zh: '共享本次识别文字', en: 'Share this transcript' },
  storyforge_chat_player_voice_session_control: { zh: '确认语音操作', en: 'Confirm voice action' },
  storyforge_chat_player_voice_transcript_read: { zh: '共享本次识别文字', en: 'Share this transcript' },
  storyforge_longform_conversation_send: { zh: '确认发送会谈请求', en: 'Send conversation request' },
  storyforge_longform_conversation_summary: { zh: '确认保存需求摘要', en: 'Save the requirements summary' },
  storyforge_longform_conversation_start: { zh: '确认计划并开始', en: 'Approve and start the plan' },
  storyforge_longform_conversation_stop: { zh: '确认停止当前请求', en: 'Stop the current request' },
  storyforge_longform_conversation_resume: { zh: '确认继续原执行', en: 'Continue the original run' },
}

const LONGFORM_DRAFT_CONTROL_LABELS = {
  'pause-after-step': { zh: '本步完成后暂停', en: 'Pause after the current step' },
  'stop-current-request': { zh: '停止等待当前请求', en: 'Stop waiting for the current request' },
  end: { zh: '结束初稿任务', en: 'End the draft' },
}

const LONGFORM_MODEL_LABELS = {
  plan: { zh: '章纲模型', en: 'Outline model' },
  chapter: { zh: '正文模型', en: 'Prose model' },
  foundation: { zh: '全书设定', en: 'Book foundation' },
  volumes: { zh: '全书卷纲', en: 'Volume plan' },
  outline: { zh: '卷内章纲和细纲', en: 'Chapter and scene outlines' },
  prose: { zh: '逐章正文', en: 'Chapter prose' },
  memory: { zh: '章节交接', en: 'Chapter handoffs' },
}

function LongformDraftApproval({ review, zh }: { review: NonNullable<McpApproval['longformDraft'] | McpApproval['longformBook']>; zh: boolean }) {
  const book = 'targetWords' in review ? review : undefined
  return <div className="mt-2 space-y-1 break-words text-sm">
    <p>{'runId' in review && review.runId != null && <>{zh ? '初稿任务' : 'Draft run'} {review.runId} · </>}
      {review.chapterCount} {zh ? '章' : 'chapters'}
      {'readyCount' in review && review.readyCount != null && <> · {zh ? '已完成' : 'Ready'} {review.readyCount}</>}
      {'wordsPerChapter' in review && review.wordsPerChapter != null && <> · {zh ? '每章约' : 'Words per chapter'} {review.wordsPerChapter}</>}
    </p>
    {book && <p>{book.volumeCount} {zh ? '卷' : 'volumes'} · {zh ? '全书目标字数' : 'Book word target'} {book.targetWords.toLocaleString()}
      {'savedWords' in book && <> · {zh ? '已校验' : 'Verified'} {book.savedWords.toLocaleString()}</>}</p>}
    {review.conversationId != null && <p>{zh ? '现有创作会谈' : 'Existing author conversation'} {review.conversationId}</p>}
    {'plannedCalls' in review && review.plannedCalls != null && <p>{zh ? '预计模型调用' : 'Expected model calls'} {review.plannedCalls}
      {' · '}{zh ? '含续接的授权上限' : 'Authorized maximum'} {review.maxModelCalls}</p>}
    {'instruction' in review && review.instruction && <p className="max-h-32 overflow-auto whitespace-pre-wrap">{review.instruction}</p>}
    {'models' in review && review.models?.map(model => <p key={model.stage}>
      {LONGFORM_MODEL_LABELS[model.stage][zh ? 'zh' : 'en']} · {model.model} · {model.destination}
    </p>)}
    {'artifact' in review && review.artifact && <p>{review.artifact.filename} · {review.artifact.size} B</p>}
    {'control' in review && review.control && <p>{LONGFORM_DRAFT_CONTROL_LABELS[review.control][zh ? 'zh' : 'en']}</p>}
    {'candidateHash' in review && review.candidateHash && (book
      ? <p>{zh ? '采纳将补齐缺失设定，并在当前作品中追加已核对的卷章、细纲、正文及章节交接。'
        : 'Adoption fills missing setting fields and appends the verified volumes, chapters, scene outlines, prose, and handoffs to the current work.'}</p>
      : <p>{zh ? '应用将把这份初稿保存为当前作品的新卷。' : 'StoryForge will save this draft as a new volume in the current work.'}</p>)}
  </div>
}

const LONGFORM_DISCUSSION_SOURCES = {
  none: { zh: '会谈与作品概况', en: 'Conversation and Work overview' },
  worldview: { zh: '世界观', en: 'Worldview' },
  characters: { zh: '角色资料', en: 'Characters' },
  'story-core': { zh: '故事核心', en: 'Story core' },
}

function LongformConversationApproval({ review, zh }: { review: NonNullable<McpApproval['longformConversation']>; zh: boolean }) {
  return <div className="mt-2 space-y-1 break-words text-sm">
    <p>{review.conversationId == null ? (zh ? '新会谈' : 'New conversation') : `${zh ? '当前会谈' : 'Current conversation'} #${review.conversationId}`}</p>
    {'text' in review && <p className="max-h-32 overflow-auto whitespace-pre-wrap">{review.text}</p>}
    {'mode' in review && <p>{review.mode === 'plan' ? (zh ? '讨论与规划' : 'Discussion and planning') : (zh ? '自由讨论' : 'Free discussion')}
      {review.source && <> · {LONGFORM_DISCUSSION_SOURCES[review.source][zh ? 'zh' : 'en']}</>}</p>}
    {'artifact' in review && review.artifact && <p>{review.artifact.filename} · {review.artifact.size} B</p>}
    {'runId' in review && review.runId && <p>{zh ? '原执行' : 'Original run'} #{review.runId}</p>}
    {'tasks' in review && review.tasks && <ol className="max-h-44 list-decimal overflow-auto pl-6">
      {review.tasks.map((task, index) => <li key={index}><span className="font-medium">{task.skillId}</span> · {task.instruction}</li>)}
    </ol>}
    {'models' in review && review.models?.map(model => <p key={model.category}>{model.model} · {model.destination}</p>)}
  </div>
}

const LONGFORM_CANDIDATE_BUTTONS = {
  edit: { zh: '确认保存候选修改', en: 'Save the candidate revision' },
  adopt: { zh: '确认采纳候选', en: 'Adopt the candidate' },
  reject: { zh: '确认拒绝候选', en: 'Reject the candidate' },
}

function LongformCandidateApproval({ review, zh }: { review: NonNullable<McpApproval['longformCandidate']>; zh: boolean }) {
  return <div className="mt-2 space-y-2 break-words text-sm">
    <p>{review.label} · {review.skillId}</p>
    <p>{zh ? '运行' : 'Run'} #{review.runId} · {zh ? '候选' : 'Candidate'} #{review.candidateEventId}</p>
    {review.action === 'adopt' && <p>{zh ? '应用将按原生采纳流程写入作品，并依照已确认的创作计划和章后设置推进。'
      : 'StoryForge will adopt into the Work and follow the approved plan and chapter settings.'}</p>}
    {review.reason && <p>{review.reason}</p>}
    <pre className="max-h-48 overflow-auto whitespace-pre-wrap">{review.text}</pre>
  </div>
}

const FEEDBACK_ACTION_BUTTONS = {
  'refresh-inbox': { zh: '检查收件箱进展', en: 'Check inbox progress' },
  refresh: { zh: '检查进展', en: 'Check progress' },
  'mark-read': { zh: '标为已读', en: 'Mark as read' },
  'stop-followup': { zh: '停止跟进并移除', en: 'Stop and remove follow-up' },
  'clear-unavailable': { zh: '清除本机记录', en: 'Clear local record' },
}

const COMMUNITY_LFG_ACTIONS = {
  profile: { zh: '保存社区资料', en: 'Save community profile' },
  create: { zh: '公开发布招募', en: 'Publish recruitment' },
  apply: { zh: '向主持人提交申请', en: 'Send application to host' },
  decide: { zh: '处理招募申请', en: 'Decide application' },
  close: { zh: '结束招募', en: 'End recruitment' },
  attendance: { zh: '登记实际出席情况', en: 'Record attendance' },
  promote: { zh: '将候补补入正式席位', en: 'Promote waitlisted applicant' },
  bind: { zh: '向正式席位发放在线房间交接', en: 'Assign online handoffs to accepted seats' },
}

const ONLINE_SETUP_BUTTONS = {
  create: { zh: '创建并连接', en: 'Create and connect' },
  join: { zh: '加入并连接', en: 'Join and connect' },
  resume: { zh: '恢复账号席位', en: 'Resume account seat' },
}

const ONLINE_MANAGEMENT_BUTTONS = {
  invite: { zh: '签发房间邀请', en: 'Issue room invitation' },
  'propose-transfer': { zh: '提出主持权移交', en: 'Propose GM handover' },
  'accept-transfer': { zh: '确认接任主持', en: 'Confirm as new GM' },
  'cancel-transfer': { zh: '撤销主持权移交', en: 'Cancel GM handover' },
}

function CommunityLfgApproval({ review, zh }: { review: NonNullable<McpApproval['communityLfgChange']>; zh: boolean }) {
  const { kind: _kind, ...fields } = review.action
  const oldRequest = review.originalRequestId
  const { evidence } = review
  const workspace = 'workspace' in evidence ? evidence.workspace : undefined
  const release = 'release' in evidence ? evidence.release : undefined
  const post = 'post' in evidence ? evidence.post : undefined
  const safetyTags = 'safetyTags' in evidence ? evidence.safetyTags : undefined
  return <div className="mt-2 space-y-2 break-words text-sm">
    <p>{review.baseUrl}</p>
    {oldRequest && <p>{zh ? '核对并继续原请求' : 'Review and resume the original request'} · {oldRequest}</p>}
    {workspace && <p>{workspace} · {release?.label}</p>}
    {post && <p>{post.title}</p>}
    {review.action.kind === 'create' && <p>{zh ? '开团时间' : 'Starts at'} · {new Date(review.action.startsAt).toLocaleString()}</p>}
    <pre className="max-h-60 overflow-auto whitespace-pre-wrap">{JSON.stringify(fields, null, 2)}</pre>
    {safetyTags && <p>{zh ? '安全工具' : 'Safety tools'} · {safetyTags.join(' · ')}</p>}
  </div>
}

function FeedbackReportPreview({ review, zh }: { review: NonNullable<McpApproval['feedbackReport']>; zh: boolean }) {
  const { contents } = review
  const details = contents.details
  const bug = contents.kind === 'bug'
  const fields = [
    [zh ? '涉及模块' : 'Module', details?.module],
    [bug ? (zh ? '问题描述' : 'Problem') : (zh ? '建议与使用场景' : 'Suggestion and use case'), contents.description],
    [zh ? '复现步骤' : 'Steps to reproduce', contents.steps],
    [zh ? '实际结果' : 'Actual outcome', details?.actual],
    [zh ? '期望结果' : 'Expected outcome', contents.expected],
    [zh ? '浏览器及版本' : 'Browser and version', details?.browser],
    [zh ? '模型' : 'Model', details?.model],
    [zh ? '建议类型' : 'Suggestion type', details?.requestType],
    [zh ? '期望的使用方式' : 'Proposed workflow', details?.workflow],
    [zh ? '目前的替代办法' : 'Current workaround', details?.workaround],
    [zh ? '参考产品或案例' : 'References', details?.references],
    [zh ? '补充信息' : 'Additional information', details?.extra],
  ]
  return <div className="space-y-2">
    <p>{zh ? '接收方为 StoryForge 维护者。请检查文字和截图中的私人信息。' : 'StoryForge maintainers receive this report. Check the text and screenshots for private information.'}</p>
    <p className="break-all">{review.destination}</p>
    <h3 className="font-medium">{bug ? (zh ? '报告 Bug' : 'Bug report') : (zh ? '功能建议' : 'Feature suggestion')} · {contents.title}</h3>
    {review.originalFeedbackId && <p>{zh ? '原反馈回执' : 'Original feedback receipt'} · {review.originalFeedbackId}</p>}
    <dl>{fields.filter(([, value]) => value).map(([label, value]) => <div key={label} className="mt-2">
      <dt className="font-medium">{label}</dt><dd className="whitespace-pre-wrap break-words">{value}</dd>
    </div>)}</dl>
    <p>{contents.client.build} · {contents.client.platform} · {contents.client.distribution}</p>
    {contents.diagnostics && <details><summary>{zh ? '预览本次附带的脱敏错误记录' : 'Preview redacted diagnostics'} · {contents.diagnostics.length}</summary>
      <pre className="max-h-48 overflow-auto whitespace-pre-wrap">{JSON.stringify(contents.diagnostics, null, 2)}</pre>
    </details>}
  </div>
}

function ChatBuildOriginalImage({ original, alt, onLoad, onError }: { original: Blob; alt: string; onLoad: () => void; onError: () => void }) {
  const node = useRef<HTMLImageElement>(null)
  useEffect(() => {
    const current = node.current
    if (!current) return
    const url = URL.createObjectURL(original)
    current.src = url
    return () => URL.revokeObjectURL(url)
  }, [original])
  return <img ref={node} alt={alt} onLoad={onLoad} onError={onError} className="max-h-44 w-full object-contain" />
}

function ChatExperienceSummary({ summary, zh }: { summary: NonNullable<McpApproval['chatExperience']>['summary']; zh: boolean }) {
  return <div className="space-y-1">
    {summary.experienceInfo && <div className="whitespace-pre-wrap">
      <p>{summary.experienceInfo.author}</p><p>{summary.experienceInfo.attribution}</p><p>{summary.experienceInfo.usageTerms}</p>
    </div>}
    <p>{summary.actors.map(actor => actor.name).join(' · ')}</p>
    <p>{summary.opening.scenes.map(scene => scene.title).join(' · ')}</p>
    {!!summary.credits.length && <details><summary>{zh ? '外部角色卡署名' : 'Character card attribution'}</summary>
      {summary.credits.map((credit, index) => <p key={index}>{[credit.name, credit.creator, credit.version].filter(Boolean).join(' · ')}</p>)}
    </details>}
    {!!summary.media.length && <details><summary>{zh ? '素材与许可' : 'Media and licenses'} · {summary.media.length}</summary>
      {summary.media.map((asset, index) => <p key={index}>{asset.name} · {asset.license}</p>)}
    </details>}
  </div>
}

function ProductResumeReview({ review, zh, restored }: { review: McpApproval['productResume']; zh: boolean; restored?: string }) {
  if (!review) return null
  return <div className="mt-2 max-h-64 space-y-1 overflow-auto break-words text-sm">
    <p>Build #{review.buildNumber} · {zh ? '恢复状态' : 'Resume state'} · {restored ?? review.resumeState} · #{review.controlEpoch}</p>
    <p className="break-all">{zh ? '冻结计划' : 'Frozen plan'} · <code>{review.planHash}</code></p>
    {review.reservations.length > 0 && <>
      <p>{review.accounting === 'confirmed-not-charged'
        ? (zh ? '确认以下请求未计费' : 'Confirm that the following requests were not charged')
        : (zh ? '按以下原请求的冻结预留上限入账' : 'Book the following requests at their frozen reservation limits')}</p>
      <ul>{review.reservations.map(item => <li key={`${item.runId}:${item.attempt}:${item.controlEpoch}`}>
        {item.taskKey} · Run #{item.runId} / {item.attempt} / {item.controlEpoch} · <code>{JSON.stringify(item.upperBoundUsage)}</code>
      </li>)}</ul>
    </>}
  </div>
}

function ProductTaskEvidenceReview({ evidence, zh }: { evidence: McpApproval['productTaskEvidence']; zh: boolean }) {
  if (!evidence) return null
  return <div className="mt-2 space-y-1 break-words text-sm">
    <p>Build #{evidence.buildNumber} · {evidence.taskKey} · Run #{evidence.runId}</p>
    <p>{zh ? '证据类型' : 'Evidence type'} · {evidence.kind} · {zh ? '尝试' : 'Attempt'} {evidence.attempt}</p>
    <p><code>{evidence.contentHash}</code></p>
  </div>
}

function ProductPerformanceApproval({ review, zh }: { review: McpApproval['productPerformance']; zh: boolean }) {
  if (!review) return null
  return <div className="mt-2 space-y-1 break-words text-sm">
    <p>Build #{review.buildNumber} · {Math.round(review.durationMs / 60_000)} {' '}{zh ? '分钟' : 'minutes'}</p>
    <p>{zh ? '验收使用该版本的冻结媒资和当前窗口的实际浏览器采样。'
      : 'The lab samples the actual browser in this window using this Build’s frozen media.'}</p>
  </div>
}

function ProductMediaApproval({ review, zh }: { review: McpApproval['productMedia']; zh: boolean }) {
  if (!review) return null
  return <div className="mt-2 space-y-1 break-words text-sm">
    <p>Build #{review.buildNumber} · {review.assetCount} {zh ? '项冻结媒资' : 'frozen media assets'}</p>
    <p className="break-all">{zh ? '冻结预览' : 'Frozen preview'} · <code>{review.previewHash}</code></p>
    <p>{zh ? '当前浏览器将解码完整目录并保存原生技术回执。' : 'This browser will decode the full catalog and save its native technical receipt.'}</p>
  </div>
}

function WorldPatchReview({ selection, zh }: {
  selection: NonNullable<NonNullable<McpApproval['ttrpgOpen']>['worldPatch']>; zh: boolean
}) {
  const audience = zh
    ? { 'gm-only': '仅主持', private: '私密', party: '队伍', public: '公开' }
    : { 'gm-only': 'Host only', private: 'Private', party: 'Party', public: 'Public' }
  return <section className="space-y-2 rounded border border-border p-3">
    <p>{zh ? '确认后，客户端将收到所选事实、来源证据和世界对照资料。世界内容保持不变。'
      : 'The client will receive selected facts, source evidence and frozen World comparisons. The World stays unchanged.'}</p>
    <p>{zh ? '对照资料可见范围' : 'Comparison scope'} · {audience.public} · {audience.party}
      {selection.includePrivate && ' · ' + audience.private}
      {selection.includeGmOnly && ' · ' + audience['gm-only']}</p>
    <p>{zh ? '选中' : 'Selected'} {selection.facts.length} · {zh ? '仅附待审编号' : 'Pending IDs only'} {selection.pendingCount}</p>
    <ul className="max-h-56 space-y-2 overflow-auto">
      {selection.facts.map(fact => <li key={fact.factKey} className="border-t border-border pt-2">
        <strong>{audience[fact.audience]}</strong> · <code>{fact.factKey}</code>
        <p className="whitespace-pre-wrap">{fact.detail}</p>
        <code>{[fact.subjectRef, fact.predicateKey, fact.objectRef].filter(Boolean).join(' · ')} = {JSON.stringify(fact.canonicalValue)}</code>
      </li>)}
    </ul>
  </section>
}

function OpenWorldExperienceFeedbackApproval({ review, draft, onChange, zh }: {
  review: McpApproval['openWorldExperienceFeedback']; draft: TextOpenWorldExperienceFeedbackDraftV1;
  onChange: (draft: TextOpenWorldExperienceFeedbackDraftV1) => void; zh: boolean;
}) {
  if (!review) return null
  return <fieldset className="mt-3 space-y-3 rounded border border-border p-3 text-sm">
    <legend>{zh ? '当前分支体验反馈' : 'Feedback for this save branch'}</legend>
    <p>{zh ? '存档' : 'Save'} #{review.sessionId} · {zh ? '统计至事件' : 'Through event'} #{review.throughSequence}</p>
    <p>{zh ? '确认后，本次连接的 MCP 客户端可下载含聚合统计与您填写的描述的 JSON。'
      : 'After confirmation, the connected MCP client can download the JSON with aggregate statistics and your description.'}</p>
    <label className="grid gap-1">{zh ? '问题分类' : 'Category'}
      <select value={draft.category} className="rounded border border-border bg-bg-base p-2"
        onChange={event => onChange({ ...draft, category: event.target.value as TextOpenWorldExperienceFeedbackDraftV1['category'] })}>
        {Object.entries(TEXT_OPEN_WORLD_FEEDBACK_CATEGORIES_V1).map(([key, label]) =>
          <option key={key} value={key}>{zh ? label : key}</option>)}
      </select>
    </label>
    <label className="grid gap-1">{zh ? '反馈描述（至少五字）' : 'Feedback description (at least five characters)'}
      <textarea value={draft.note} maxLength={2000} className="w-full rounded border border-border bg-bg-base p-2"
        onChange={event => onChange({ ...draft, note: event.target.value, sourceTextExcluded: false })} />
    </label>
    <label className="flex items-start gap-2">
      <input type="checkbox" checked={draft.sourceTextExcluded} onChange={event => onChange({ ...draft, sourceTextExcluded: event.target.checked })} />
      {zh ? '我已确认描述不含原文或敏感信息。' : 'I confirm the description excludes original text and sensitive information.'}
    </label>
  </fieldset>
}

function ProductRuntimeApproval({ review, zh }: { review: McpApproval['productRuntime']; zh: boolean }) {
  if (!review) return null
  const source = review.kind === 'preview' ? (zh ? '冻结预览' : 'Frozen preview') : (zh ? '产品发布' : 'Product release')
  return <div className="mt-2 space-y-1 break-words text-sm">
    <p>{review.productType} · {review.label}</p>
    <p className="break-all">{source} · <code>{review.sourceHash}</code></p>
    <p className="break-all">{zh ? '存档来源' : 'Save source'} · <code>{review.runtimeSourceHash}</code></p>
    {review.worldGroupId && <p>{zh ? '世界分组' : 'World group'} · #{review.worldGroupId}</p>}
  </div>
}

function ProductBlockerReview({ review, zh }: { review: McpApproval['productBlocker']; zh: boolean }) {
  if (!review) return null
  const { accounting, action, buildNumber, disposition, draft, failureCode, note, originalResponse, taskKey } = review
  const actions = {
    'author-edit': zh ? '提交完整的作者修订稿' : 'Submit the complete author revision',
    'accept-product-private-expansion': zh ? '接受以下补充并继续制作，仅限当前作品，不回写世界' : 'Accept the listed additions only for this production and continue',
    'retry-source-review': zh ? '拒绝现有结论，要求按现有世界和方案重新审查来源' : 'Reject the finding and review the frozen sources again',
    'confirm-character-anchors': zh ? '确认以下视觉锚点，继续图片制作' : 'Confirm these character anchors and continue image production',
    'cancel-build': zh ? '拒绝本次方案，取消当前 Build，保留历史记录' : 'Reject this proposal and cancel the current Build, preserving its history',
    'change-capability': zh ? '调整模型能力后重试' : 'Retry after updating the model capability',
    retry: zh ? '按冻结任务输入重试' : 'Retry using the frozen task inputs',
  }
  return <div className="mt-2 max-h-64 space-y-1 overflow-auto break-words text-sm">
    <p>Build #{buildNumber} · {taskKey ?? failureCode}</p>
    {review.decision && <pre className="whitespace-pre-wrap">{JSON.stringify(review.decision, null, 2)}</pre>}
    <p>{actions[action]}</p>
    {accounting && <div>
      <p>{disposition === 'confirmed-not-charged'
        ? (zh ? '已核对原请求未计费' : 'Confirm that the original request was not charged')
        : (zh ? '按原请求的冻结预留上限记账' : 'Book the original request at its frozen reservation limit')}</p>
      <p>Run #{accounting.runId} · {zh ? '尝试' : 'Attempt'} {accounting.attempt}
        {' · '}{zh ? '控制轮次' : 'Control epoch'} {accounting.controlEpoch}</p>
      {accounting.upperBoundUsage && <p>{zh ? '冻结预留' : 'Frozen reservation'} ·
        {' '}<code>{JSON.stringify(accounting.upperBoundUsage)}</code></p>}
    </div>}
    {originalResponse && <p>{zh ? '已核费原回答' : 'Booked original response'} · Run #{originalResponse.captureRunId} · <code>{originalResponse.rawResponseHash}</code></p>}
    {note && <p className="whitespace-pre-wrap">{note}</p>}
    {draft && <pre className="whitespace-pre-wrap">{draft}</pre>}
  </div>
}

function CreatorEditFields({ fields, zh }: {
  fields: import('../../lib/storyforge-mcp/open-world-creator-edit').McpCreatorFieldReview[]; zh: boolean
}) {
  const display = (value: unknown) => typeof value === 'string' && value.trim() ? value : JSON.stringify(value, null, 2)
  return <dl className="max-h-64 space-y-3 overflow-auto break-words">
    {fields.map(field => <div key={field.fieldId} className="rounded border border-border p-2">
      <dt className="font-medium">{field.label} <code className="break-all text-xs">{field.pointer}</code></dt>
      <dd className="grid gap-2 sm:grid-cols-2">
        <div className="min-w-0"><span className="text-text-muted">{zh ? '原值' : 'Original'}</span>
          <pre className="whitespace-pre-wrap break-words">{field.base === undefined ? (zh ? '原值不可用' : 'Unavailable') : display(field.base)}</pre></div>
        <div className="min-w-0"><span className="text-text-muted">{zh ? '拟改为' : 'Proposed'}</span>
          <pre className="whitespace-pre-wrap break-words">{display(field.value)}</pre></div>
      </dd>
    </div>)}
  </dl>
}

function TtrpgProductionOriginalReview({ review, zh }: { review: McpApproval['ttrpgProductionOriginal']; zh: boolean }) {
  if (!review) return null
  const confirmation = {
    retain: zh ? '读取并保留本机已有的完整原回复，新增模型请求为零。' : 'Read and retain the existing complete local response with zero new model calls.',
    query: zh ? '查询原本机回执并披露其中已有的原文。' : 'Read the original local receipt and disclose any response it already contains.',
    book: review.disposition === 'use-native-token-usage' ? (zh ? '按经核验的原请求用量记账。' : 'Book the verified native usage.')
      : (zh ? '按原请求的冻结预留上限记账。' : 'Book the original request at its frozen reservation limit.'),
    'raw-response': zh ? '向申请的客户端披露原回复的完整字节。' : 'Disclose the complete original response to the requesting client.',
    'author-draft': zh ? '向申请的客户端披露从已核费用的原回答载入的修订草稿。' : 'Disclose the editable draft loaded from the booked original response.',
  }
  return <div className="mt-2 space-y-1 break-words text-sm">
    <p>Build #{review.buildNumber} · {review.taskKey}{review.model && <> · {review.model}</>}</p>
    <p>Run #{review.runId} · {zh ? '尝试' : 'Attempt'} {review.attempt}</p>
    <p>{confirmation[review.kind]}</p>
    {review.requestHash && <p>{zh ? '原请求摘要' : 'Original request hash'} · <code>{review.requestHash}</code></p>}
    {review.proof && <p>{zh ? '原回答回执' : 'Capture receipt'} #{review.proof.runId} · <code>{review.proof.hash}</code></p>}
    {review.usage != null && <p>{zh ? '本次核对的原用量' : 'Original usage for this review'} · <code>{JSON.stringify(review.usage)}</code></p>}
    {review.authorizationBlocked && <p>{zh ? '原授权额度已不足，后续修订需单独保存新方案。' : 'The original budget is insufficient. Continuing requires a new Brief.'}</p>}
  </div>
}

function TtrpgProductionRevisionReview({ review, zh }: { review: McpApproval['ttrpgProductionRevision']; zh: boolean }) {
  if (!review) return null
  if (review.kind === 'budget') return <div className="mt-2 space-y-1 break-words text-sm">
    <p>{zh ? '为下一轮保存新的制作方案' : 'Save a new Brief for the next Build'} · Build #{review.nextBuildNumber}</p>
    <p>{zh ? '模型调用上限' : 'Model call limit'} {review.priorBudget.maximumModelCalls} → {review.values.maximumModelCalls}</p>
    <p>{zh ? '输入 Token 上限' : 'Input token limit'} {review.priorBudget.maximumInputTokens} → {review.values.maximumInputTokens}</p>
    <p>{zh ? '输出 Token 上限' : 'Output token limit'} {review.priorBudget.maximumOutputTokens} → {review.values.maximumOutputTokens}</p>
    <p>{zh ? '保存后需另行授权开始新一轮制作。' : 'Starting the next Build requires separate author approval.'}</p>
  </div>
  return <div className="mt-2 max-h-64 space-y-1 overflow-auto break-words text-sm">
    <p>Build #{review.buildNumber} · {review.artifactKey} · v{review.version}</p>
    <p>{zh ? '原稿摘要' : 'Source hash'} · <code>{review.contentHash}</code></p>
    {review.kind === 'source' && <p>{zh ? '向申请的客户端披露所选原稿。' : 'Disclose the selected source to the requesting client.'}</p>}
    {review.kind === 'book-no-dispatch' && <>
      <p>{zh ? '核对旧记录中的本机未发送证据' : 'Review historical proof of local, undispatched attempts'}</p>
      {review.attempts.map(attempt => <p key={`${attempt.taskKey}:${attempt.controlEpoch}:${attempt.attempt}`}>
        {attempt.taskKey} · #{attempt.attempt} · {attempt.classification}
      </p>)}
    </>}
    {review.kind === 'content' && <>
      <p>{review.note}</p>
      {review.tasks.map(task => <p key={task.taskKey}>{task.taskKey} · {task.execution}</p>)}
      <pre className="whitespace-pre-wrap">{review.draft}</pre>
    </>}
  </div>
}

const EDITOR_MODE_LABELS = {
  richtext: { zh: '富文本', en: 'Rich text' },
  preview: { zh: '实时预览', en: 'Live preview' },
  source: { zh: 'Markdown 源码', en: 'Markdown source' },
}

const CHAPTER_CONTEXT_LABELS = {
  generate: { zh: '生成正文', en: 'Generate prose' },
  continue: { zh: '续写正文', en: 'Continue prose' },
  review: { zh: '评审基础材料', en: 'Review materials' },
}

const EDITOR_POSITION_LABELS = {
  start: { zh: '将光标移到章首', en: 'Move the caret to the start of the chapter' },
  end: { zh: '将光标移到章末', en: 'Move the caret to the end of the chapter' },
  before: { zh: '将光标移到这段文字前', en: 'Move the caret before this quote' },
  after: { zh: '将光标移到这段文字后', en: 'Move the caret after this quote' },
  select: { zh: '选择下方标出的文字', en: 'Select the marked text below' },
}

const EDITOR_FORMAT_LABELS = {
  bold: { zh: '切换加粗', en: 'Toggle bold' },
  italic: { zh: '切换斜体', en: 'Toggle italic' },
  strike: { zh: '切换删除线', en: 'Toggle strikethrough' },
  'inline-code': { zh: '切换行内代码', en: 'Toggle inline code' },
  paragraph: { zh: '设为普通段落', en: 'Set as paragraph' },
  heading: { zh: '切换标题级别', en: 'Toggle heading level' },
  'bullet-list': { zh: '切换无序列表', en: 'Toggle bulleted list' },
  'ordered-list': { zh: '切换有序列表', en: 'Toggle numbered list' },
  blockquote: { zh: '切换引用', en: 'Toggle block quote' },
  'code-block': { zh: '切换代码块', en: 'Toggle code block' },
  'horizontal-rule': { zh: '插入分割线', en: 'Insert divider' },
  'hard-break': { zh: '插入段内换行', en: 'Insert line break' },
  'indent-list': { zh: '增加列表缩进', en: 'Indent list item' },
  'outdent-list': { zh: '减少列表缩进', en: 'Outdent list item' },
  'text-color': { zh: '字色', en: 'Text color' },
  'background-color': { zh: '文字背景色', en: 'Text background color' },
}

function CharacterReferenceList({ records, zh }: { records: NonNullable<NonNullable<McpApproval['character']>['affected']>; zh: boolean }) {
  return <ul>{records.map(item => <li key={item.table + ':' + item.id}>
    {item.action && (item.action === 'delete' ? (zh ? '删除' : 'Remove') : (zh ? '解除引用' : 'Detach'))}
    {item.action && ' · '}{item.table} · #{item.id}{item.title && ' · ' + item.title}
    {!!item.fields?.length && ' · ' + item.fields.join('、')}
  </li>)}</ul>
}

function DocumentImportSourceReview({ review, zh }: { review: PreparedMcpDocument['review']; zh: boolean }) {
  const { csvGrid, docxStructure, volumes, matches } = review
  return <>
    {csvGrid && <CsvPreviewCardV1 grid={csvGrid} />}
    {docxStructure && <DocxPreviewCardV1 structure={docxStructure} />}
    {volumes && (volumes.hasVolumes || volumes.totalChapters > 0) && <details>
      <summary>{zh ? '原文卷章结构' : 'Source volume and chapter structure'} · {volumes.totalVolumes} {zh ? '卷' : 'volumes'} · {volumes.totalChapters} {zh ? '章' : 'chapters'}</summary>
      <ul className="my-1 max-h-48 overflow-auto pl-4">
        {volumes.orphanChapters.map(chapter => <li key={chapter.offset}>{chapter.title}</li>)}
        {volumes.volumes.map(volume => <li key={volume.offset}>{volume.title}
          <ul className="pl-4">{volume.chapters.map(chapter => <li key={chapter.offset}>{chapter.title}</li>)}</ul>
        </li>)}
      </ul>
    </details>}
    {!!matches?.rows.length && <div role="status" className="mt-2 rounded border border-warning/30 bg-warning/10 p-2">
      {matches.kind === 'reference' ? <>
        <p className="font-medium">{zh ? '重复或同名参考' : 'Duplicate or same-title references'} · {matches.rows.length}</p>
        <ul className="my-1 max-h-40 overflow-auto">
          {matches.rows.map((row, index) => <li key={row.existingId ?? index}>
            {row.reason === 'same-file' ? (zh ? '同一原件' : 'Same source') : (zh ? '同名参考' : 'Same title')} · {row.existingTitle}
          </li>)}
        </ul>
        <p>{zh ? REFERENCE_DUPLICATE_RULE_V1 : 'Confirm only if you want to import another copy.'}</p>
      </> : <>
        <p className="font-medium">{zh ? '可能与目标中的大纲同名' : 'Possible outline title matches in the destination'} · {matches.rows.length}</p>
        <ul className="my-1 max-h-40 overflow-auto">
          {matches.rows.map((row, index) => <li key={index}>{row.incomingName}</li>)}
        </ul>
        <p>{zh ? '实际合并由导入器按审查后的大纲层级决定。' : 'The importer determines matches from the reviewed outline hierarchy.'}</p>
      </>}
    </div>}
  </>
}

function NarrativeReviewDetails({ approval, zh }: { approval: McpApproval; zh: boolean }) {
  return <>
    {approval.foreshadowSuggestion && <div className="mt-2 max-h-72 space-y-2 overflow-auto break-words text-sm">
      <p className="font-medium">{approval.foreshadowSuggestion.title}</p>
      {approval.foreshadowSuggestion.sources && <p>{zh ? '本次读取的登记来源' : 'Registered sources for this request'} · {approval.foreshadowSuggestion.sources.join('、')}</p>}
      {approval.foreshadowSuggestion.decision === 'reject' && <p>{zh ? '拒绝本批伏笔建议。' : 'Reject this batch of suggestions.'}</p>}
      {approval.foreshadowSuggestion.decision === 'abandon' && <p>{zh ? '放弃已暂停的运行并保留其记录。' : 'Abandon the paused run and retain its evidence.'}</p>}
      {approval.foreshadowSuggestion.decision === 'adopt' && <p>{zh ? '将以下所选候选正式写入作品伏笔。' : 'Write the selected suggestions to the work’s foreshadowing records.'}</p>}
      {approval.foreshadowSuggestion.rows && <pre className="whitespace-pre-wrap">{JSON.stringify(approval.foreshadowSuggestion.rows, null, 2)}</pre>}
    </div>}
    {approval.cultivationProgress && <div className="mt-2 max-h-72 space-y-2 overflow-auto break-words text-sm">
      <p className="font-medium">{approval.cultivationProgress.title}</p>
      {approval.cultivationProgress.chapterTitle && <p>{approval.cultivationProgress.chapterTitle}</p>}
      {approval.cultivationProgress.context && <p>{zh ?
        `后续写作中的修炼进度：${approval.cultivationProgress.context.enabled ? '开启' : '关闭'} → ${approval.cultivationProgress.context.requested ? '开启' : '关闭'}` :
        `Cultivation progress in later writing · ${approval.cultivationProgress.context.enabled ? 'On' : 'Off'} → ${approval.cultivationProgress.context.requested ? 'On' : 'Off'}`}</p>}
      {approval.cultivationProgress.sources && <p>{zh ? '登记来源' : 'Registered sources'} · {approval.cultivationProgress.sources.join('、')}</p>}
      {approval.cultivationProgress.decision === 'adopt' && <p>{zh ? '将选中的候选正式写入作品的修炼进度。' : 'Write the selected events into the work’s cultivation progress.'}</p>}
      {approval.cultivationProgress.decision === 'reject' && <p>{zh ? '拒绝原候选，保留运行凭据。' : 'Reject this candidate and retain the run evidence.'}</p>}
      {approval.cultivationProgress.decision === 'abandon' && <p>{zh ? '结束原运行，保留已保存的证据。' : 'End the original run and retain its stored evidence.'}</p>}
      {approval.cultivationProgress.decision === 'remove' && <p>{zh ? '删除以下事件，剩余进度会重新投影。' : 'Remove the event and reproject the remaining progress.'}</p>}
      {approval.cultivationProgress.event && <pre className="whitespace-pre-wrap">{JSON.stringify(approval.cultivationProgress.event, null, 2)}</pre>}
      {approval.cultivationProgress.rows && <pre className="whitespace-pre-wrap">{JSON.stringify(approval.cultivationProgress.rows, null, 2)}</pre>}
      {approval.cultivationProgress.revision && <p className="font-mono text-xs">{approval.cultivationProgress.revision}</p>}
    </div>}
    {approval.foreshadow && <div className="mt-2 max-h-72 space-y-2 overflow-auto break-words text-sm">
      <p className="font-medium">{approval.foreshadow.name}</p>
      <p>{approval.foreshadow.action === 'create' ? (zh ? '新建伏笔' : 'Create foreshadowing record')
        : approval.foreshadow.action === 'edit' ? (zh ? '保存伏笔修改' : 'Save foreshadowing edits')
          : approval.foreshadow.action === 'remove' ? (zh ? '删除伏笔及清理引用' : 'Remove record and clean up references')
            : (zh ? '披露已保存的伏笔记录' : 'Disclose the saved record')}</p>
      {approval.foreshadow.before && <div><p>{zh ? '已保存内容' : 'Saved content'}</p>
        <pre className="whitespace-pre-wrap">{JSON.stringify(approval.foreshadow.before, null, 2)}</pre></div>}
      {approval.foreshadow.after && <div><p>{zh ? '拟保存内容' : 'Proposed content'}</p>
        <pre className="whitespace-pre-wrap">{JSON.stringify(approval.foreshadow.after, null, 2)}</pre></div>}
      {!!approval.foreshadow.chapters?.length && <ul>{approval.foreshadow.chapters.map(chapter => <li key={chapter.id}>{chapter.title} · #{chapter.id}</li>)}</ul>}
      {!!approval.foreshadow.affected?.length && <ul>{approval.foreshadow.affected.map(item => <li key={`${item.table}:${item.id}`}>
        {item.title || item.table} · #{item.id} · {item.action === 'delete' ? (zh ? '删除' : 'Remove') : (zh ? '解除引用' : 'Detach')}
      </li>)}</ul>}
    </div>}
    {approval.historyText && <div className="mt-2 max-h-72 space-y-2 overflow-auto break-words text-sm">
      {approval.historyText.group && <p>{approval.historyText.group}</p>}
      {approval.historyText.fields.map(field => <section key={field.field}>
        <h4 className="font-medium">{field.field === 'overview' ? (zh ? '历史总述' : 'History overview') : (zh ? '纪年体系' : 'Calendar system')}</h4>
        {field.length !== undefined && <p>{field.length} {zh ? '字符' : 'characters'}</p>}
        {field.original !== undefined && <><p>{zh ? '已保存原文' : 'Saved text'}</p><pre className="whitespace-pre-wrap">{field.original}</pre></>}
        {field.proposed !== undefined && <><p>{zh ? '拟保存内容' : 'Proposed text'}</p><pre className="whitespace-pre-wrap">{field.proposed}</pre></>}
      </section>)}
    </div>}
    {approval.worldOriginRun && <div className="mt-2 max-h-72 space-y-2 overflow-auto break-words text-sm">
      <p className="font-medium">{approval.worldOriginRun.label}{approval.worldOriginRun.group && ' · ' + approval.worldOriginRun.group}</p>
      <p>{(zh ? { source: '披露原记录', start: '起草候选', candidate: '披露候选', response: '披露模型原答', edit: '保存候选修改',
        adopt: approval.worldOriginRun.mode === 'suggestions' ? '将已选建议加入关键词草稿' : '采纳已选内容',
        reject: '拒绝候选', resume: '恢复原生成', stop: '停止生成', end: '结束原任务' } : {
        source: 'Disclose the saved record', start: 'Draft a candidate', candidate: 'Disclose the candidate', response: 'Disclose the original response', edit: 'Save the candidate edit',
        adopt: approval.worldOriginRun.mode === 'suggestions' ? 'Add selected suggestions to keyword drafts' : 'Adopt the selected content',
        reject: 'Reject the candidate', resume: 'Resume the original run', stop: 'Stop the run', end: 'End the run',
      })[approval.worldOriginRun.action]}
      {approval.worldOriginRun.runId && ' · #' + approval.worldOriginRun.runId}</p>
      {approval.worldOriginRun.action === 'start' && <p>{(zh ? { expand: '扩写', rewrite: '重写', polish: '润色',
        'from-empty': '从零起草', supplement: '补充时间轴', bridge: '衔接两个事件', refine: '完善已有事件',
        suggestions: '推荐待选关键词', 'fill-empty': '仅补写空白字段', power: '起草指定字段或路径' } : {
        expand: 'Expand', rewrite: 'Rewrite', polish: 'Polish', 'from-empty': 'Start a timeline', supplement: 'Supplement the timeline',
        bridge: 'Bridge two events', refine: 'Refine an original event', suggestions: 'Suggest keywords', 'fill-empty': 'Fill empty fields', power: 'Draft the selected field or path',
      })[approval.worldOriginRun.mode]}{approval.worldOriginRun.template && ' · ' + approval.worldOriginRun.template}
      {approval.worldOriginRun.count !== undefined && (zh ? ` · 最多 ${approval.worldOriginRun.count} 项` : ` · up to ${approval.worldOriginRun.count} items`)}</p>}
      {approval.worldOriginRun.references?.map(item => <section key={item.itemId}>
        <p className="font-medium">#{item.itemId} · {item.name}{item.date && ' · ' + item.date}</p>
        {item.fields?.map(field => <div key={field.field}>
          <p>{(zh ? { title: '名称', era: '时期', date: '时间文字', impact: '影响与后果',
            description: approval.worldOriginRun?.kind === 'keyword' ? '条目内容' : '过程与前因',
            conceptNote: '创作方向建议', customTimeRange: '时间范围', location: '地点', aiBrainstorm: '风暴灵感' } : {
            title: 'Name', era: 'Era', date: 'Date text', impact: 'Impact and consequences',
            description: approval.worldOriginRun?.kind === 'keyword' ? 'Entry content' : 'Events and causes',
            conceptNote: 'Creative direction', customTimeRange: 'Time range', location: 'Location', aiBrainstorm: 'Brainstorm',
          })[field.field]}</p>
          <pre className="whitespace-pre-wrap">{field.value}</pre>
        </div>)}
      </section>)}
      {approval.worldOriginRun.power && <section className="space-y-2">
        <p className="font-medium">{approval.worldOriginRun.power.name} · #{approval.worldOriginRun.power.recordId}
          {approval.worldOriginRun.power.stageId && ' · ' + approval.worldOriginRun.power.stageId}</p>
        <p>{zh ? '已保存原值' : 'Saved value'}</p>
        <pre className="whitespace-pre-wrap">{typeof approval.worldOriginRun.power.original === 'string'
          ? approval.worldOriginRun.power.original : JSON.stringify(approval.worldOriginRun.power.original, null, 2)}</pre>
        {approval.worldOriginRun.power.removal && <div aria-label={zh ? '删除阶段及引用影响' : 'Stages to remove and affected references'}>
          <p className="font-medium">{zh ? '拟删除阶段及受影响的引用' : 'Stages to remove and affected references'}</p>
          <ul>{approval.worldOriginRun.power.removal.stages.map(stage => <li key={stage.id}>{stage.name} · {stage.id}</li>)}</ul>
          {approval.worldOriginRun.power.removal.references.length === 0
            ? <p>{zh ? '当前无引用' : 'No current references'}</p>
            : <ul>{approval.worldOriginRun.power.removal.references.map(ref => <li key={`${ref.table}:${ref.id}`}>
              {ref.label} · #{ref.id} · {ref.stageId}{ref.workId !== null && (zh ? ` · 作品 #${ref.workId}` : ` · Work #${ref.workId}`)}
            </li>)}</ul>}
        </div>}
        {!!approval.worldOriginRun.power.facts?.length && <ul aria-label={zh ? '受影响的设定事实' : 'Affected setting facts'}>
          {approval.worldOriginRun.power.facts.map(fact => <li key={fact.id}>{fact.label} · #{fact.id} · {fact.status === 'stale'
            ? (zh ? '待复核' : 'Needs review') : (zh ? '来源缺失' : 'Source missing')}</li>)}
        </ul>}
      </section>}
      {approval.worldOriginRun.text && <pre className="whitespace-pre-wrap">{approval.worldOriginRun.text}</pre>}
      {approval.worldOriginRun.prompt && <details><summary>{zh ? '本次提示词参数和改写' : 'Prompt parameters and overrides'}</summary>
        <pre className="whitespace-pre-wrap">{JSON.stringify(approval.worldOriginRun.prompt, null, 2)}</pre></details>}
    </div>}
    {approval.worldRules && <div className="mt-2 max-h-72 space-y-2 overflow-auto break-words text-sm">
      <p className="font-medium">{(zh ? {
        profile: '披露已保存规则', manifest: '披露给 AI 的规则清单', draft: '导出未保存的原草稿',
        'set-entry': '编辑规则维度', 'set-note': '保存全局补充说明', 'add-node': '新建自定义维度', 'edit-node': '编辑自定义维度',
        'clear-entry': '清空规则维度', 'remove-node': '删除自定义维度及子维度', 'retry-draft': '重试保存原草稿', 'discard-draft': '放弃原草稿',
      } : {
        profile: 'Disclose the saved rules', manifest: 'Disclose the AI rules manifest', draft: 'Export the unsaved draft',
        'set-entry': 'Edit a rule dimension', 'set-note': 'Save the global note', 'add-node': 'Create a custom dimension', 'edit-node': 'Edit a custom dimension',
        'clear-entry': 'Clear the rule dimension', 'remove-node': 'Remove the custom dimension and its children', 'retry-draft': 'Retry saving the draft', 'discard-draft': 'Discard the draft',
      })[approval.worldRules.action]}{approval.worldRules.title && ' · ' + approval.worldRules.title}
        {approval.worldRules.group && ' · ' + approval.worldRules.group}
        {approval.worldRules.recordId !== undefined && ' · #' + approval.worldRules.recordId}</p>
      {approval.worldRules.affected && <ul aria-label={zh ? '受影响的规则维度' : 'Affected rule dimensions'}>
        {approval.worldRules.affected.map(node => <li key={node.id}>{node.label}</li>)}
      </ul>}
      {approval.worldRules.before !== undefined && <div><p>{['draft', 'discard-draft'].includes(approval.worldRules.action)
        ? (zh ? '未保存草稿' : 'Unsaved draft') : (zh ? '原内容' : 'Original content')}</p>
        <pre className="whitespace-pre-wrap">{typeof approval.worldRules.before === 'string' ? approval.worldRules.before : JSON.stringify(approval.worldRules.before, null, 2)}</pre>
      </div>}
      {approval.worldRules.after !== undefined && <div><p>{zh ? '拟保存内容' : 'Proposed content'}</p>
        <pre className="whitespace-pre-wrap">{typeof approval.worldRules.after === 'string' ? approval.worldRules.after : JSON.stringify(approval.worldRules.after, null, 2)}</pre>
      </div>}
    </div>}
    {approval.powerManual && <div className="mt-2 max-h-72 space-y-2 overflow-auto break-words text-sm">
      <p className="font-medium">{(zh ? {
        'save-overview': '保存力量概览', 'save-rules': '保存力量规则', 'create-path': '新建修炼路径', 'edit-path': '编辑修炼路径',
        'add-stage': '新增境界', 'edit-stage': '编辑境界', 'remove-stage': '删除境界', 'remove-path': '删除修炼路径',
      } : {
        'save-overview': 'Save the power overview', 'save-rules': 'Save power rules', 'create-path': 'Create a cultivation path',
        'edit-path': 'Edit the cultivation path', 'add-stage': 'Add a stage', 'edit-stage': 'Edit the stage',
        'remove-stage': 'Remove the stage', 'remove-path': 'Remove the cultivation path',
      })[approval.powerManual.action]} · {approval.powerManual.title}
        {approval.powerManual.group && ' · ' + approval.powerManual.group}
        {approval.powerManual.recordId !== undefined && ' · #' + approval.powerManual.recordId}
        {approval.powerManual.stageId && ' · ' + approval.powerManual.stageId}</p>
      {approval.powerManual.before && <div><p>{zh ? '已保存内容' : 'Saved content'}</p>
        <pre className="whitespace-pre-wrap">{JSON.stringify(approval.powerManual.before, null, 2)}</pre></div>}
      {approval.powerManual.after && <div><p>{zh ? '拟保存内容' : 'Proposed content'}</p>
        <pre className="whitespace-pre-wrap">{JSON.stringify(approval.powerManual.after, null, 2)}</pre></div>}
      {!!approval.powerManual.affected.length && <ul aria-label={zh ? '修炼引用影响' : 'Affected power and cultivation references'}>
        {approval.powerManual.affected.map(ref => <li key={`${ref.table}:${ref.id}`}>
          {ref.title || ref.table} · #{ref.id} · {ref.fields.join(' · ')}</li>)}
      </ul>}
    </div>}
    {approval.historyAnalysis && <HistoryAnalysisReview analysis={approval.historyAnalysis} zh={zh} />}
    {approval.historyDraft && <div className="mt-2 max-h-72 space-y-2 overflow-auto break-words text-sm">
      <p className="font-medium">{({
        read: zh ? '披露原草稿' : 'Disclose saved drafts', add: zh ? '添加草稿' : 'Add a draft', edit: zh ? '保存草稿' : 'Save draft',
        select: zh ? '变更草稿选择' : 'Change draft selection', delete: zh ? '删除草稿' : 'Remove draft',
        restore: zh ? '恢复草稿' : 'Restore draft', 'clear-selection': zh ? '取消全部选择' : 'Clear all selections',
        'create-keywords': zh ? '从所选草稿新建正式关键词' : 'Create formal keywords from selected drafts',
      })[approval.historyDraft.action]}{approval.historyDraft.group && ' · ' + approval.historyDraft.group}</p>
      {!!approval.historyDraft.existingNames?.length && <p>{zh ? '已有同名关键词' : 'Existing keywords with the same name'} · {approval.historyDraft.existingNames.join('、')}</p>}
      {approval.historyDraft.allowSameNames && <p>{zh ? '同名时保留独立的正式条目' : 'Keep separate entries with the same name'}</p>}
      {approval.historyDraft.rows.map((row, index) => <details key={row.draftId ?? index} className="rounded border border-[var(--color-line)] p-2">
        <summary>{row.keyword || (zh ? '未命名草稿' : 'Untitled draft')}</summary>
        <pre className="whitespace-pre-wrap break-words">{JSON.stringify(row, null, 2)}</pre>
      </details>)}
    </div>}
    {approval.history && <div className="mt-2 max-h-72 space-y-2 overflow-auto break-words text-sm">
      <p className="font-medium">{approval.history.label}</p>
      <p>{approval.history.kind === 'event' ? (zh ? '历史事件' : 'History event') : (zh ? '历史关键词' : 'History keyword')}
        {approval.history.group && ' · ' + approval.history.group}</p>
      {approval.history.before && <div><p>{zh ? '已保存内容' : 'Saved content'}</p>
        <pre className="whitespace-pre-wrap">{JSON.stringify(approval.history.before, null, 2)}</pre></div>}
      {approval.history.after && <div><p>{zh ? '拟保存内容' : 'Proposed content'}</p>
        <pre className="whitespace-pre-wrap">{JSON.stringify(approval.history.after, null, 2)}</pre></div>}
      {!!approval.history.chapters?.length && <ul>{approval.history.chapters.map(chapter =>
        <li key={chapter.id}>#{chapter.id} · {chapter.title}</li>)}</ul>}
      {approval.history.affected && <div><p>{zh ? '将随历史条目变更的原生记录' : 'Native records affected by this removal'} · {approval.history.affected.length}</p>
        <ul>{approval.history.affected.map(item => <li key={`${item.table}:${item.id}`}>
          {item.action === 'delete' ? (zh ? '删除' : 'Delete') : (zh ? '断开引用' : 'Detach')} · {item.table} #{item.id} · {item.title}
        </li>)}</ul>
      </div>}
    </div>}
    {approval.worldStructure && <div className="mt-2 max-h-72 space-y-2 overflow-auto break-words text-sm">
      <p className="font-medium">{({
        read: zh ? '读取分组或通道原件' : 'Read the original group or connection',
        enable: zh ? '启用多世界并将已有资料归入主世界' : 'Enable multi-world mode and assign existing records to the primary group',
        disable: zh ? '关闭工作区的多世界模式并保留已有分组与资料' : 'Disable multi-world mode for the workspace and retain its groups and records',
        'select-group': zh ? '在当前页面切换到指定世界分组' : 'Select the specified group in the current page',
        'create-group': zh ? '新建世界分组' : 'Create a World group',
        'edit-group': zh ? '编辑世界分组' : 'Edit a World group',
        'remove-group': zh ? '删除世界分组' : 'Remove a World group',
        'reorder-groups': zh ? '重排世界分组' : 'Reorder the World groups',
        'create-link': zh ? '新建通道' : 'Create a connection',
        'edit-link': zh ? '编辑通道' : 'Edit a connection',
        'remove-link': zh ? '删除通道' : 'Remove a connection',
      })[approval.worldStructure.action]}{approval.worldStructure.title && ' · ' + approval.worldStructure.title}</p>
      {approval.worldStructure.workspaceWorkCount !== undefined && <p>{zh ? '工作区内的作品数' : 'Works in this workspace'} · {approval.worldStructure.workspaceWorkCount}</p>}
      {approval.worldStructure.migrationWorlds?.map(world => <article key={world.worldId} className="rounded border border-border p-2">
        <p className="font-medium">{world.name}</p>
        <p>{world.works.join(' · ')}</p>
        <p>{world.createPrimary ? (zh ? '新建主世界' : 'Create primary group') : (zh ? '沿用主世界' : 'Use existing primary group')} · {world.primaryName}</p>
        <p>{zh ? '归入该主世界的记录数' : 'Records to assign to this primary group'} · {world.records}</p>
      </article>)}
      {!!approval.worldStructure.endpoints?.length && <ul>{approval.worldStructure.endpoints.map(group =>
        <li key={group.id}>#{group.id} · {group.name}</li>)}</ul>}
      {approval.worldStructure.migration && <ul>{approval.worldStructure.migration.map(row =>
        <li key={row.table}>{row.table} · {row.count}</li>)}</ul>}
      {!!approval.worldStructure.affected?.length && <ul>{approval.worldStructure.affected.map(row =>
        <li key={`${row.table}:${row.id}`}>{row.action === 'delete' ? (zh ? '删除' : 'Remove') : (zh ? '解除关联' : 'Detach')} · {row.table} #{row.id} {row.title}</li>)}</ul>}
      {approval.worldStructure.before && <div><p>{zh ? '已保存内容' : 'Saved content'}</p>
        <pre className="whitespace-pre-wrap">{JSON.stringify(approval.worldStructure.before, null, 2)}</pre></div>}
      {approval.worldStructure.after && <div><p>{zh ? '拟保存内容' : 'Proposed content'}</p>
        <pre className="whitespace-pre-wrap">{JSON.stringify(approval.worldStructure.after, null, 2)}</pre></div>}
    </div>}
    {approval.worldMapRecovery && <div className="mt-2 space-y-1 break-words text-sm">
      <p className="font-medium">{approval.worldMapRecovery.action === 'restore-candidate'
        ? (zh ? '找回已保存的地图候选' : 'Restore the saved map candidate')
        : (zh ? '放弃中断的地图运行' : 'Abandon the interrupted map run')} · {approval.worldMapRecovery.nodeName} #{approval.worldMapRecovery.runId}</p>
      <p>{approval.worldMapRecovery.action === 'restore-candidate'
        ? (zh ? '使用原检查点。正式地图仍需要另行确认采纳。' : 'Use the original checkpoint. Adopting the map still requires separate confirmation.')
        : (zh ? '此次不会重发模型请求。此前可能已经发生的用量按原记录保留。' : 'This does not resend the model request. Any prior usage remains recorded.')}</p>
    </div>}
    {approval.worldMapManual && <div className="mt-2 max-h-72 space-y-2 overflow-auto break-words text-sm">
      <p className="font-medium">{({
        'create-node': zh ? '新建世界节点' : 'Create a world node',
        'rename-node': zh ? '重命名世界节点' : 'Rename a world node',
        'remove-node': zh ? '移除世界节点及子节点' : 'Remove a world node and its descendants',
        regenerate: zh ? '保存新种子并重新绘制地图' : 'Save a new seed and redraw the map',
        scale: zh ? '保存地图比例尺' : 'Save the map scale',
      })[approval.worldMapManual.action]} · {approval.worldMapManual.name}</p>
      {approval.worldMapManual.groupName && <p>{zh ? '世界分组' : 'World group'} · {approval.worldMapManual.groupName}</p>}
      {approval.worldMapManual.parentName && <p>{zh ? '父节点' : 'Parent node'} · {approval.worldMapManual.parentName}</p>}
      {approval.worldMapManual.priorName && <p>{zh ? '原名称' : 'Previous name'} · {approval.worldMapManual.priorName}</p>}
      {approval.worldMapManual.kmPerPixel !== undefined && <p>
        {approval.worldMapManual.previousScale ?? (zh ? '自动' : 'Automatic')} → {approval.worldMapManual.kmPerPixel} km/px
      </p>}
      {!!approval.worldMapManual.subtree?.length && <div>
        <p>{zh ? '将移除的节点' : 'Nodes to remove'}</p>
        <ul>{approval.worldMapManual.subtree.map(node => <li key={node.id}>#{node.id} · {node.name}</li>)}</ul>
      </div>}
      {!!approval.worldMapManual.portalSources?.length && <div>
        <p>{zh ? '将解除传送门引用的节点' : 'Nodes losing portal references'}</p>
        <ul>{approval.worldMapManual.portalSources.map(node => <li key={node.id}>#{node.id} · {node.name}</li>)}</ul>
      </div>}
    </div>}
    {approval.location && <LocationChangeReview location={approval.location} zh={zh} />}
    {approval.geography && <GeographyReview geography={approval.geography} zh={zh} />}
    {approval.geographyPreview && <div className="mt-3 space-y-1 break-words text-sm">
      <p>{approval.geographyPreview.title}{approval.geographyPreview.groupName && ` · ${approval.geographyPreview.groupName}`}</p>
      {'locationCount' in approval.geographyPreview && <p>{zh ? '地点数量' : 'Locations'} · {approval.geographyPreview.locationCount}</p>}
      {'size' in approval.geographyPreview && <p>{approval.geographyPreview.size.toLocaleString()} {zh ? '字节' : 'bytes'}</p>}
      {'sha256' in approval.geographyPreview ? <p className="break-all">SHA-256 <code>{approval.geographyPreview.sha256}</code></p>
        : <p className="break-all">{zh ? '来源修订' : 'Source revision'} <code>{approval.geographyPreview.revision}</code></p>}
    </div>}
    {approval.codex && <CodexReview codex={approval.codex} zh={zh} />}
    {approval.codexCategory && <CodexCategoryReview category={approval.codexCategory} zh={zh} />}
    {approval.codexProduction && <CodexProductionReview production={approval.codexProduction} zh={zh} />}
    {approval.locationExtraction && <LocationExtractionReview extraction={approval.locationExtraction} zh={zh} />}
    {approval.emotionBeat && <div className="mt-2 max-h-72 space-y-2 overflow-auto break-words text-sm">
      <p className="font-medium">{approval.emotionBeat.title}</p>
      {approval.emotionBeat.sources && <p>{zh ? '本次读取的登记来源' : 'Registered sources for this request'} · {approval.emotionBeat.sources.join('、')}</p>}
      {approval.emotionBeat.revision && <p className="break-all">{zh ? '原件版本' : 'Original revision'} · {approval.emotionBeat.revision}</p>}
      {approval.emotionBeat.action === 'adopt' && <p>{zh ? '将此候选写入本章情感节拍卡。' : 'Save this proposal to the chapter’s emotion beat card.'}</p>}
      {approval.emotionBeat.action === 'reject' && <p>{zh ? '拒绝所选情感节拍候选。' : 'Reject the selected proposal.'}</p>}
      {approval.emotionBeat.action === 'abandon' && <p>{zh ? '结束此次运行并保留已保存的证据。已发出的模型调用仍可能计费。'
        : 'End this run and keep its saved evidence. Model calls already sent may still be billed.'}</p>}
      {approval.emotionBeat.action === 'remove' && <p>{zh ? '删除本章的情感节拍卡。' : 'Remove this chapter’s emotion beat card.'}</p>}
      {approval.emotionBeat.before && <div><p>{zh ? '已保存节拍卡' : 'Saved emotion beat card'}</p>
        <pre className="whitespace-pre-wrap">{JSON.stringify(approval.emotionBeat.before, null, 2)}</pre></div>}
      {approval.emotionBeat.after && <div><p>{zh ? '拟保存节拍' : 'Proposed emotion beats'}</p>
        <pre className="whitespace-pre-wrap">{JSON.stringify(approval.emotionBeat.after, null, 2)}</pre></div>}
    </div>}
    {approval.sceneVerification && <div className="mt-2 max-h-72 space-y-2 overflow-auto break-words text-sm">
      <p className="font-medium">{approval.sceneVerification.title}{approval.sceneVerification.worldGroup && ` · ${approval.sceneVerification.worldGroup}`}</p>
      {approval.sceneVerification.input && <dl className="space-y-1">
        <dt>{zh ? '考证模式' : 'Research mode'}</dt>
        <dd>{{
          scene: zh ? '场景合理性' : 'Scene plausibility',
          plan: zh ? '制定研究计划' : 'Research plan',
          sources: zh ? '分析所给资料' : 'Analyze supplied sources',
        }[approval.sceneVerification.input.researchMode]}</dd>
        <dt>{zh ? '场景' : 'Scene'}</dt><dd className="whitespace-pre-wrap">{approval.sceneVerification.input.scene}</dd>
        {approval.sceneVerification.input.sceneEra && <><dt>{zh ? '时代' : 'Era'}</dt><dd>{approval.sceneVerification.input.sceneEra}</dd></>}
        {approval.sceneVerification.input.sceneLocation && <><dt>{zh ? '地点' : 'Location'}</dt><dd>{approval.sceneVerification.input.sceneLocation}</dd></>}
        {approval.sceneVerification.input.sources && <><dt>{zh ? '本轮提供的资料' : 'Supplied source text'}</dt>
          <dd className="whitespace-pre-wrap">{approval.sceneVerification.input.sources}</dd></>}
      </dl>}
      {approval.sceneVerification.description && <p className="whitespace-pre-wrap">{approval.sceneVerification.description}</p>}
      {!!approval.sceneVerification.sources?.length && <p>{zh ? '本次读取的登记来源' : 'Registered sources for this request'} · {approval.sceneVerification.sources.join('、')}</p>}
      {approval.sceneVerification.action === 'read' && approval.sceneVerification.reportState !== 'complete' && <p className="text-warning">
        {zh ? '本次运行只留下了部分报告。' : 'Only a partial report is available for this run.'}</p>}
    </div>}
    {approval.chapterImpact && <div className="mt-2 max-h-72 space-y-2 overflow-auto break-words text-sm">
      <p className="font-medium">{approval.chapterImpact.title}</p>
      {approval.chapterImpact.item ? <>
        <p>{approval.chapterImpact.item.reason}</p>
        <p>{zh ? '影响项' : 'Impact item'} · {approval.chapterImpact.item.id}</p>
        <p>{approval.chapterImpact.decision === 'needs-manual-action'
          ? zh ? '需要人工修正' : 'Needs manual correction'
          : zh ? '确认已复核' : 'Acknowledge the review'}</p>
        {approval.chapterImpact.previousNote && <p className="whitespace-pre-wrap">
          {zh ? '原有复核备注' : 'Previous review note'} · {approval.chapterImpact.previousNote}</p>}
        <p className="whitespace-pre-wrap">{approval.chapterImpact.note}</p>
      </> : <p>{zh ? '影响项' : 'Impact items'} · {approval.chapterImpact.count}</p>}
      {approval.chapterImpact.invalidatedFacts && <ul className="space-y-2">
        {approval.chapterImpact.invalidatedFacts.map(fact => <li key={fact.factId}>
          <p>{fact.subject} · {fact.predicate}</p>
          <blockquote className="whitespace-pre-wrap">{fact.quote}</blockquote>
        </li>)}
      </ul>}
    </div>}
    {approval.impactHandoff && <div className="mt-2 max-h-72 space-y-2 overflow-auto break-words text-sm">
      <p className="font-medium">{approval.impactHandoff.title}</p>
      <p>{zh ? '原生编辑目标' : 'Native target'} · {approval.impactHandoff.module} · {approval.impactHandoff.table} #{approval.impactHandoff.recordId}</p>
      {approval.impactHandoff.phase === 'start' && <p>{zh ? '保存当前记录的原始版本并返回应用编辑入口。' : 'Freeze the current record and return its editor link.'}</p>}
      {approval.impactHandoff.phase === 'complete' && <p>{zh ? '核验已保存的实际变化并记录新的影响计划。' : 'Verify the saved change and record the new impact plan.'}</p>}
      {approval.impactHandoff.record && <pre className="whitespace-pre-wrap">{JSON.stringify(approval.impactHandoff.record, null, 2)}</pre>}
      <p className="font-mono text-xs">{approval.impactHandoff.revision}</p>
    </div>}
    {approval.impactPatch && <div className="mt-2 max-h-72 space-y-2 overflow-auto break-words text-sm">
      <p className="font-medium">{approval.impactPatch.title} → {approval.impactPatch.target}</p>
      {approval.impactPatch.action === 'adopt' && <p>{zh ? '将此候选写入所选章纲摘要。' : 'Save this proposal to the selected outline summary.'}</p>}
      {approval.impactPatch.action === 'reject' && <p>{zh ? '放弃此修订候选。' : 'Reject this repair candidate.'}</p>}
      {approval.impactPatch.before !== undefined && <div><p>{zh ? '当前摘要' : 'Current summary'}</p>
        <p className="whitespace-pre-wrap">{approval.impactPatch.before}</p></div>}
      <div><p>{zh ? '拟保存摘要' : 'Proposed summary'}</p><p className="whitespace-pre-wrap">{approval.impactPatch.summary}</p></div>
      <div><p>{zh ? '修订理由' : 'Reason for repair'}</p><p className="whitespace-pre-wrap">{approval.impactPatch.reason}</p></div>
    </div>}
    {approval.consistencyAudit && <div className="mt-2 max-h-72 space-y-2 overflow-auto break-words text-sm">
      <p className="font-medium">{approval.consistencyAudit.title} · {approval.consistencyAudit.mode === 'fast' ? 'Fast Guard' : 'Deep Audit'}</p>
      {approval.consistencyAudit.worldGroup && <p>{approval.consistencyAudit.worldGroup}</p>}
      {approval.consistencyAudit.runId && <p>{zh ? '原运行' : 'Original run'} · #{approval.consistencyAudit.runId}</p>}
      {approval.consistencyAudit.contentHash && <p><code>{approval.consistencyAudit.contentHash}</code></p>}
      {approval.consistencyAudit.current === false && approval.consistencyAudit.action === 'report' && <p>{zh ? '该报告对应较早版本的正文或设定。' : 'This report applies to an earlier manuscript or Canon revision.'}</p>}
    </div>}
    {approval.qualityReview && <div className="mt-2 max-h-72 space-y-2 overflow-auto break-words text-sm">
      <p className="font-medium">{approval.qualityReview.title}
        {approval.qualityReview.mode && ' · ' + ({ quality: zh ? '章节阅读质量' : 'Reading quality',
          style: zh ? '表达与重复' : 'Style and repetition', readability: zh ? '继续阅读的动力' : 'Readability' }[approval.qualityReview.mode])}</p>
      {approval.qualityReview.worldGroup && <p>{approval.qualityReview.worldGroup}</p>}
      {approval.qualityReview.runId && <p>{zh ? '原运行' : 'Original run'} · #{approval.qualityReview.runId}</p>}
      {approval.qualityReview.contentHash && <code className="break-all">{approval.qualityReview.contentHash}</code>}
      {approval.qualityReview.authorRequest && <p className="whitespace-pre-wrap">{approval.qualityReview.authorRequest}</p>}
      {approval.qualityReview.issueQuotes?.map((issue, index) => <div key={index}>
        <blockquote className="whitespace-pre-wrap">{issue.quote}</blockquote><p>{issue.reason}</p>
      </div>)}
      {approval.qualityReview.allowedText && <div>
        <p>{zh ? '允许替换的原文' : 'Original text authorized for replacement'}</p>
        {approval.qualityReview.allowedText.map((span, index) => <p className="whitespace-pre-wrap" key={index}>{span}</p>)}
      </div>}
      {!!approval.qualityReview.protectedQuotes?.length && <div><p>{zh ? '受保护文字' : 'Protected text'}</p>
        <p className="whitespace-pre-wrap">{approval.qualityReview.protectedQuotes.join('\n')}</p></div>}
      {approval.qualityReview.recheckModel && <p>{zh ? '复核模型' : 'Recheck model'} · {approval.qualityReview.recheckModel.model} · {approval.qualityReview.recheckModel.provider} · {approval.qualityReview.recheckModel.destination}</p>}
      {approval.qualityReview.action === 'review' && <p>{zh ? '所列模型将读取已保存的整章正文及已登记的创作资料。' : 'The selected model will receive the saved whole chapter and registered context.'}</p>}
      {approval.qualityReview.action === 'revise' && <p>{zh ? '确认后运行一次修订和一次复核。写入正文需要另行确认。' : 'Approval runs one revision and one recheck. Applying the result requires a separate decision.'}</p>}
      {approval.qualityReview.action === 'adopt' && <p>{zh ? '确认后将修订候选写入本章正文。' : 'Approval applies this revision to the saved chapter.'}</p>}
      {approval.qualityReview.action === 'reject' && <p>{zh ? '确认后放弃此范围修订候选。' : 'Approval rejects the scoped revision.'}</p>}
      {approval.qualityReview.before !== undefined && <div><p>{zh ? '保存的原文' : 'Saved manuscript'}</p>
        <p className="whitespace-pre-wrap">{approval.qualityReview.before}</p></div>}
      {approval.qualityReview.after !== undefined && <div><p>{zh ? '拟保存正文' : 'Proposed manuscript'}</p>
        <p className="whitespace-pre-wrap">{approval.qualityReview.after}</p></div>}
    </div>}
    {approval.inspiration && <div className="mt-2 max-h-72 space-y-2 overflow-auto break-words text-sm">
      <p className="font-medium">{approval.inspiration.title}{approval.inspiration.mode && ` · ${approval.inspiration.mode}`}</p>
      {approval.inspiration.runId && <p>{zh ? '原运行' : 'Original run'} · #{approval.inspiration.runId}</p>}
      {approval.inspiration.template && <p>{approval.inspiration.template.name} · <code>{approval.inspiration.template.hash}</code></p>}
      {approval.inspiration.originals?.map((source, index) => <div key={index}>
        <p>{source.label}</p><blockquote className="whitespace-pre-wrap">{source.text}</blockquote>
      </div>)}
      {approval.inspiration.originalText !== undefined && <div>
        {approval.inspiration.action === 'apply' && <p>{zh ? '当前正式记录' : 'Current creative records'}</p>}
        {approval.inspiration.action === 'prompt-draft-change' && <p>{zh ? '当前浏览器草稿' : 'Current browser draft'}</p>}
        <pre className="whitespace-pre-wrap">{approval.inspiration.originalText}</pre></div>}
      {approval.inspiration.proposedText !== undefined && <div>
        {approval.inspiration.action === 'apply' && <p>{zh ? '选定的反推内容' : 'Selected material to apply'}</p>}
        {approval.inspiration.action === 'prompt-draft-change' && <p>{zh ? '拟保存浏览器草稿' : 'Proposed browser draft'}</p>}
        <pre className="whitespace-pre-wrap">{approval.inspiration.proposedText}</pre></div>}
      {approval.inspiration.action === 'adopt' && <p>{zh ? '确认后保存至本作品的灵感版本。' : 'Save this candidate as an inspiration version of this Work.'}</p>}
      {approval.inspiration.action === 'reject' && <p>{zh ? '确认后放弃当前灵感候选。' : 'Reject the current inspiration candidate.'}</p>}
    </div>}
    {approval.creativeRules && <div className="mt-2 max-h-72 space-y-2 overflow-auto break-words text-sm">
      <p className="font-medium">{approval.creativeRules.title}</p>
      {approval.creativeRules.recordId != null && <p>{zh ? '创作规则记录' : 'Creative rules record'} · #{approval.creativeRules.recordId}</p>}
      {approval.creativeRules.before && <div><p>{zh ? '当前保存内容' : 'Saved values'}</p>
        <pre className="whitespace-pre-wrap">{JSON.stringify(approval.creativeRules.before, null, 2)}</pre></div>}
      {approval.creativeRules.after && <div><p>{zh ? '拟保存字段' : 'Proposed fields'}</p>
        <pre className="whitespace-pre-wrap">{JSON.stringify(approval.creativeRules.after, null, 2)}</pre></div>}
      {approval.creativeRules.originalText !== undefined && <pre className="whitespace-pre-wrap">{approval.creativeRules.originalText}</pre>}
      {approval.creativeRules.proposedText !== undefined && <pre className="whitespace-pre-wrap">{approval.creativeRules.proposedText}</pre>}
    </div>}
    {approval.impactRegeneration && <div className="mt-2 max-h-72 space-y-2 overflow-auto break-words text-sm">
      <p className="font-medium">{approval.impactRegeneration.title} · {approval.impactRegeneration.mode === 'outline'
        ? (zh ? '后续章纲摘要' : 'Downstream outline summary') : (zh ? '故事年表事件' : 'Story timeline event')}</p>
      {approval.impactRegeneration.itemId && <p>{approval.impactRegeneration.itemId}</p>}
      {approval.impactRegeneration.artifactHash && <p><code>{approval.impactRegeneration.artifactHash}</code></p>}
      {approval.impactRegeneration.before && <div><p>{zh ? '原记录' : 'Original record'}</p>
        <pre className="whitespace-pre-wrap">{JSON.stringify(approval.impactRegeneration.before, null, 2)}</pre></div>}
      {approval.impactRegeneration.after && <div><p>{zh ? '重建候选' : 'Rebuild candidate'}</p>
        <pre className="whitespace-pre-wrap">{JSON.stringify(approval.impactRegeneration.after, null, 2)}</pre></div>}
      {approval.impactRegeneration.action === 'resume-adoption' && <p>{zh ? '继续保存作者已确认的原候选。' : 'Continue saving the original author-approved candidate.'}</p>}
    </div>}
    {approval.impactRebuild && <div className="mt-2 max-h-72 space-y-2 overflow-auto break-words text-sm">
      <p className="font-medium">{approval.impactRebuild.title}</p>
      {approval.impactRebuild.chapterRetrieval && <p>{zh ? '重建选中章节的检索块。' : 'Rebuild retrieval chunks for the selected chapter.'}</p>}
      {approval.impactRebuild.bookSummaries && <p>{zh ? '重建当前作品的章、卷和全书摘要树。' : 'Rebuild chapter, volume and full-book summaries for this work.'}</p>}
      {approval.impactRebuild.resume && <p>{zh ? '沿用原检查点及原输入。' : 'Continue from the original checkpoint and inputs.'}</p>}
    </div>}
    {approval.chapterMemory && <div className="mt-2 max-h-72 space-y-2 overflow-auto break-words text-sm">
      <p className="font-medium">{approval.chapterMemory.title}</p>
      {approval.chapterMemory.selections ? <>
        {approval.chapterMemory.existingForeshadow && <p>{zh ? '当前作品已有同一条目的伏笔，将沿用原记录。' : 'The existing foreshadowing record for this item will be reused.'}</p>}
        {approval.chapterMemory.selections.some(row => row.action === 'apply') && <div>
          <p>{zh ? '当前章纲摘要' : 'Current outline summary'}</p>
          <p className="whitespace-pre-wrap">{approval.chapterMemory.outlineSummary}</p>
        </div>}
        <ul className="space-y-2">{approval.chapterMemory.selections.map(row => <li key={`${row.section}:${row.index}`}>
          <p>{{ apply: zh ? '同步到章纲' : 'Sync to outline', confirm: zh ? '接受' : 'Accept', dismiss: zh ? '排除' : 'Dismiss',
            foreshadow: zh ? '设为伏笔' : 'Save as foreshadowing' }[row.action]}</p>
          <p className="whitespace-pre-wrap">{row.text}</p>
        </li>)}</ul>
      </> : <ul>
        {approval.chapterMemory.hasSummary && <li>{zh ? '章节摘要' : 'Chapter summary'}</li>}
        {approval.chapterMemory.hasHandoff && <li>{zh ? '连续性交接记忆' : 'Continuity handoff'}</li>}
        {approval.chapterMemory.hasReconciliation && <li>{zh ? '计划正文对账' : 'Plan-to-manuscript reconciliation'}</li>}
      </ul>}
    </div>}
    {approval.chapterMemoryGeneration && <div className="mt-2 max-h-72 space-y-2 overflow-auto break-words text-sm">
      <p className="font-medium">{approval.chapterMemoryGeneration.title}</p>
      {approval.chapterMemoryGeneration.sourceKeys && <p>{zh ? '本次读取的登记来源' : 'Registered sources for this request'} · {approval.chapterMemoryGeneration.sourceKeys.join('、')}</p>}
      {approval.chapterMemoryGeneration.nextOutlineRead && <p>{zh ? '本轮还会读取下一章章纲。' : 'This request also reads the following chapter outline.'}</p>}
      {approval.chapterMemoryGeneration.action === 'adopt' && <p>{zh ? '将选定的摘要、交接与对账写入原章节。' : 'Save the selected summary, continuity handoff and reconciliation to this chapter.'}</p>}
      {approval.chapterMemoryGeneration.action === 'reject' && <p>{zh ? '放弃所选章节记忆候选。' : 'Reject this chapter memory candidate.'}</p>}
      {approval.chapterMemoryGeneration.action === 'abandon' && <p>{zh ? '结束原运行并保留已保存的记录。' : 'End this run and retain its saved records.'}</p>}
      {approval.chapterMemoryGeneration.draft && <pre className="whitespace-pre-wrap">{JSON.stringify(approval.chapterMemoryGeneration.draft, null, 2)}</pre>}
    </div>}
    {approval.stateCard && <div className="mt-2 max-h-72 space-y-2 overflow-auto break-words text-sm">
      {approval.stateCard.entity && <p className="font-medium">{approval.stateCard.entity}</p>}
      {approval.stateCard.problem && <p className="text-warning">{approval.stateCard.problem}</p>}
      {approval.stateCard.action === 'repair' && <p>{zh ? '以核对后的原文修复这张状态卡。' : 'Repair this state card with the reviewed field text.'}</p>}
      {approval.stateCard.count !== undefined && <p>{zh ? '导出的状态卡' : 'State cards to export'} · {approval.stateCard.count}</p>}
      {approval.stateCard.original !== undefined && <div><p>{zh ? '原始字段' : 'Original fields'}</p>
        <pre className="whitespace-pre-wrap">{approval.stateCard.original}</pre></div>}
      {approval.stateCard.proposed !== undefined && <div><p>{zh ? '拟保存字段' : 'Proposed fields'}</p>
        <pre className="whitespace-pre-wrap">{approval.stateCard.proposed}</pre></div>}
    </div>}
    {approval.inventory && <div className="mt-2 max-h-72 space-y-2 overflow-auto break-words text-sm">
      {approval.inventory.before && <div><p>{zh ? '已保存流水' : 'Saved movement'}</p>
        <pre className="whitespace-pre-wrap">{JSON.stringify(approval.inventory.before, null, 2)}</pre></div>}
      {approval.inventory.after && <div><p>{zh ? '拟保存流水' : 'Proposed movement'}</p>
        <pre className="whitespace-pre-wrap">{JSON.stringify(approval.inventory.after, null, 2)}</pre></div>}
      {approval.inventory.action === 'remove' && <p>{zh ? '删除所选流水。' : 'Remove the selected movement.'}</p>}
      {approval.inventory.totalsBefore && <div><p>{zh ? '变更前持有量' : 'Holdings before change'}</p>
        <ul>{approval.inventory.totalsBefore.map((item, index) => <li key={index}>{item.heldByName} · {item.itemName} · {item.quantity}</li>)}</ul>
      </div>}
      {approval.inventory.totalsAfter && <div><p>{zh ? '变更后持有量' : 'Holdings after change'}</p>
        <ul>{approval.inventory.totalsAfter.map((item, index) => <li key={index}>{item.heldByName} · {item.itemName} · {item.quantity}</li>)}</ul>
      </div>}
    </div>}
    {approval.knowledge && <div className="mt-2 max-h-72 space-y-2 overflow-auto break-words text-sm">
      <p className="font-medium">{approval.knowledge.character}</p>
      {approval.knowledge.chapter && <p>{zh ? '章节' : 'Chapter'} · {approval.knowledge.chapter}</p>}
      {approval.knowledge.factId !== undefined && <p>{zh ? '关联事实' : 'Linked fact'} · #{approval.knowledge.factId}</p>}
      {approval.knowledge.action === 'create' && <p>{zh ? '保存为待确认候选。' : 'Save as a candidate for review.'}</p>}
      {approval.knowledge.action === 'confirm' && <p>{zh ? '确认后纳入符合时点条件的角色认知。' : 'Confirmation makes this event eligible for the character’s subsequent knowledge.'}</p>}
      {approval.knowledge.action === 'reject' && <p>{zh ? '拒绝这条角色认知候选。' : 'Reject this character knowledge candidate.'}</p>}
      {approval.knowledge.action === 'projection' && <p>{zh ? '所选章开场时的角色认知条数' : 'Knowledge entries at the start of the selected chapter'} · {approval.knowledge.count}</p>}
      {approval.knowledge.details && <pre className="whitespace-pre-wrap">{JSON.stringify(approval.knowledge.details, null, 2)}</pre>}
    </div>}
    {approval.fact && <div className="mt-2 max-h-72 space-y-2 overflow-auto break-words text-sm">
      <p>{approval.fact.subject} · {approval.fact.predicate} · {approval.fact.value}</p>
      {approval.fact.quote && <blockquote className="whitespace-pre-wrap">{approval.fact.quote}</blockquote>}
      {approval.fact.decision === 'confirm' && <p>{zh ? '确认此项事实的证据和时序。' : 'Confirm this fact’s evidence and timeline.'}</p>}
      {approval.fact.decision === 'reject' && <p>{zh ? '否决此项事实。' : 'Reject this fact.'}</p>}
      {approval.fact.decision === 'replace-constitution' && <p>{zh ? '确认替换下列现有设定。' : 'Confirm replacement of these existing settings.'}</p>}
      {!!approval.fact.conflicts?.length && <ul>{approval.fact.conflicts.map(row =>
        <li key={row.factId}>#{row.factId} · {row.value}{row.locked && <> · {zh ? '已锁定' : 'Locked'}</>}</li>)}</ul>}
    </div>}
    {approval.selectionEdit && <div className="mt-2 max-h-72 space-y-2 overflow-auto whitespace-pre-wrap break-words text-sm">
      <p>{approval.selectionEdit.title} · {zh ? '章节' : 'Chapter'} #{approval.selectionEdit.chapterId}</p>
      <p>{(new Map<string, string>([
        ['polish', zh ? '润色冻结选区' : 'Polish the frozen selection'], ['expand', zh ? '扩写冻结选区' : 'Expand the frozen selection'],
        ['condense', zh ? '缩写冻结选区' : 'Condense the frozen selection'], ['rewrite', zh ? '改写冻结选区' : 'Rewrite the frozen selection'],
        ['deai', zh ? '对冻结选区去 AI 味' : 'Remove AI-like style from the frozen selection'],
        ['deai-full', zh ? '对整章去 AI 味' : 'Remove AI-like style from the entire chapter'], ['check', zh ? '查漏并保留报告' : 'Check the selection and keep the report'],
        ['adopt', zh ? '确认替换所核对的正文范围' : 'Adopt the exact reviewed replacement'],
        ['acknowledge', zh ? '确认查漏报告' : 'Acknowledge the read-only report'], ['reject', zh ? '拒绝此候选' : 'Reject this candidate'],
        ['recover', zh ? '恢复已保存的候选' : 'Recover the saved candidate'], ['stop', zh ? '停止原请求' : 'Stop the original request'],
        ['abandon', zh ? '结束原选区运行' : 'End the original selection run'],
        ['source', zh ? '披露原选中文字' : 'Disclose the original selection'], ['candidate', zh ? '披露候选' : 'Disclose the candidate'],
        ['response', zh ? '披露原模型输出' : 'Disclose the original model response'],
      ])).get(approval.selectionEdit.action)}</p>
      {approval.selectionEdit.range && <p>{approval.selectionEdit.range.whole ? (zh ? '范围为整章' : 'Scope is the entire chapter')
        : `${zh ? '选区位置' : 'Selection positions'} ${approval.selectionEdit.range.from}–${approval.selectionEdit.range.to}`}</p>}
      {approval.selectionEdit.instruction && <p>{approval.selectionEdit.instruction}</p>}
      {approval.selectionEdit.source !== undefined && <div><p>{zh ? '原正文' : 'Original text'}</p><pre className="whitespace-pre-wrap">{approval.selectionEdit.source}</pre></div>}
      {approval.selectionEdit.proposed !== undefined && <div><p>{zh ? '实际候选' : 'Saved candidate'}</p><pre className="whitespace-pre-wrap">{approval.selectionEdit.proposed}</pre></div>}
    </div>}
    {approval.prose && <div className="mt-2 max-h-72 space-y-2 overflow-auto whitespace-pre-wrap break-words text-sm">
      <p>{approval.prose.title}</p>
      {approval.prose.operation && <p>{approval.prose.operation === 'continue' ? (zh ? '续写' : 'Continue') : (zh ? '生成本章' : 'Generate chapter')}</p>}
      {approval.prose.control === 'stop' && <p>{zh ? '应用会向正在运行的任务发出停止信号，并保留已收到的内容。'
        : 'StoryForge signals the active task to stop and retains the response already received.'}</p>}
      {approval.prose.control === 'resume' && <p>{zh ? '从原检查点恢复。尚未发送的原请求可能会调用模型。'
        : 'Resume the verified checkpoint. A request that has not yet been sent can invoke the model.'}</p>}
      {approval.prose.replacing && <p>{zh ? '采纳生成结果时会替换本章正文。' : 'Adopting a generated draft replaces this chapter’s manuscript.'}</p>}
      {approval.prose.lengthPlan?.mode === 'explicit' && <p>{zh
        ? describeTaskLengthPlanV1(approval.prose.lengthPlan)
        : [approval.prose.lengthPlan.basis === 'additional-text' ? 'New text' : 'Final text',
          approval.prose.lengthPlan.intent.acceptance.minWords ?? '–', approval.prose.lengthPlan.intent.acceptance.maxWords ?? '–'].join(' · ')}</p>}
      {approval.prose.downstream && <div>
        <p>{zh ? '当前作品的章后任务' : 'After-chapter tasks for this Work'} · {approval.prose.downstream.tasks.join('，')}</p>
        <p>{zh ? '已保存策略' : 'Saved policy'} · {approval.prose.downstream.policy}</p>
        {approval.prose.downstream.estimate && <p>
          {zh ? '预计正文后处理的模型调用次数' : 'Estimated after-chapter model calls'} · {approval.prose.downstream.estimate.modelCalls}
          {' · '}{zh ? '费用上限估算' : 'Estimated cost ceiling'} · {approval.prose.downstream.estimate.costUsd
            ? `$${approval.prose.downstream.estimate.costUsd.max.toFixed(4)}` : (zh ? '未知' : 'Unknown')}
        </p>}
        {approval.prose.downstream.reason && <p>{approval.prose.downstream.reason}</p>}
        {approval.prose.action === 'adopt' && approval.prose.downstream.policy === 'auto-with-budget' && !approval.prose.downstream.reason
          && <p>{zh ? '采纳后将按上述授权启动章后任务。' : 'Adoption starts the approved after-chapter tasks.'}</p>}
        {!!approval.prose.downstream.models.length && <ul>{approval.prose.downstream.models.map(model =>
          <li key={model.category}>{model.category} · {model.provider} / {model.model} · {model.destination}</li>)}</ul>}
      </div>}
      {approval.prose.instruction && <p>{approval.prose.instruction}</p>}
      {approval.prose.action && <p>{approval.prose.action === 'adopt' ? (zh ? '采纳下列候选' : 'Adopt this draft')
        : approval.prose.action === 'revise' ? (zh ? '保存下列候选修改' : 'Save the edited draft') : (zh ? '拒绝下列候选' : 'Reject this draft')}</p>}
      {approval.prose.draft && <pre className="whitespace-pre-wrap">{approval.prose.draft}</pre>}
    </div>}
    {approval.candidateDraftSave && <div className="mt-2 max-h-72 space-y-2 overflow-auto whitespace-pre-wrap break-words text-sm">
      <p>{zh ? '保存到作者工作台，正式采纳需要另行确认。' : 'Save to the author workbench. Adoption needs separate confirmation.'}</p>
      <p>{approval.candidateDraftSave.stage} · #{approval.candidateDraftSave.runId}</p>
      <p>{zh ? '当前草稿校验值' : 'Current draft hash'} · {approval.candidateDraftSave.previousHash ?? (zh ? '首次保存' : 'First save')}</p>
      {approval.candidateDraftSave.selectedKeys && <p>{zh ? '勾选条目' : 'Checked items'} · {approval.candidateDraftSave.selectedKeys.join('，') || '–'}</p>}
      <pre className="whitespace-pre-wrap">{approval.candidateDraftSave.text}</pre>
    </div>}
  </>
}

function InteractiveWorkReviewDetails({ approval, zh }: { approval: McpApproval; zh: boolean }) {
  return <>
    {approval.chatExperience && <div className="mt-2 max-h-60 space-y-1 overflow-auto break-words text-sm">
      <p className="font-medium">{approval.chatExperience.label} · {zh ? '版本' : 'Version'} {approval.chatExperience.releaseVersion}</p>
      <code className="text-xs">{approval.chatExperience.releaseHash}</code>
      <ChatExperienceSummary summary={approval.chatExperience.summary} zh={zh} />
    </div>}
    {approval.chatUpgrade && <div className="mt-2 max-h-60 space-y-1 overflow-auto break-words text-sm">
      <p className="font-medium">{approval.chatUpgrade.title}</p>
      <p>{zh ? '原存档' : 'Original save'} · {approval.chatUpgrade.sourceTitle} · #{approval.chatUpgrade.sourceSequence}</p>
      <p>{zh ? '目标发行' : 'Target release'} · {approval.chatUpgrade.targetTitle}</p>
      <code className="text-xs">{approval.chatUpgrade.compatibility.targetReleaseHash}</code>
      {!!approval.chatUpgrade.compatibility.changes.length && <p>{approval.chatUpgrade.compatibility.changes.map(change => ({
        title: zh ? '作品名称' : 'Title', description: zh ? '作品介绍' : 'Description', pictures: zh ? '图片' : 'Pictures',
        'release-metadata': zh ? '版本说明' : 'Release notes',
      })[change]).join(' · ')}</p>}
    </div>}
    {approval.townAuthoring && <div className="mt-2 max-h-56 space-y-1 overflow-auto whitespace-pre-wrap break-words text-sm">
      <p className="font-medium">{approval.townAuthoring.title}</p>
      <p>{zh ? '方案版本' : 'Draft revision'} {approval.townAuthoring.revision}</p>
      {approval.townAuthoring.note && <p>{approval.townAuthoring.note}</p>}
      {approval.townAuthoring.turnCount != null && <p>{zh ? '会谈轮数' : 'Conversation turns'} {approval.townAuthoring.turnCount}</p>}
      {approval.townAuthoring.settings && <pre className="whitespace-pre-wrap">{JSON.stringify(approval.townAuthoring.settings, null, 2)}</pre>}
      {approval.townAuthoring.source && <div>
        <p>{approval.townAuthoring.source.label}</p>
        <code className="text-xs">{approval.townAuthoring.source.hash}</code>
        <p>{[approval.townAuthoring.source.authorName, approval.townAuthoring.source.license].filter(Boolean).join(' · ')}</p>
        {approval.townAuthoring.source.attribution && <p>{approval.townAuthoring.source.attribution}</p>}
        {approval.townAuthoring.source.warnings?.map((warning, index) => <p key={index}>{warning}</p>)}
      </div>}
      {approval.townAuthoring.selection && <div>
        <p>{approval.townAuthoring.selection.label}</p>
        <ul>{approval.townAuthoring.selection.selectedLabels.map((label, index) => <li key={index}>{label}</li>)}</ul>
      </div>}
    </div>}
    {approval.townBuild && <div className="mt-2 max-h-56 space-y-1 overflow-auto whitespace-pre-wrap break-words text-sm">
      <p className="font-medium">{approval.townBuild.title}</p>
      <p>{zh ? '制作版本' : 'Build'} {approval.townBuild.buildNumber}</p>
      <code className="text-xs">{approval.townBuild.previewHash}</code>
      {approval.townBuild.page && <p>{zh ? ({
        characters: '居民与初始关系', schedule: '居民日程与事件', media: '小镇与设施', 'media-all': '素材管理',
      })[approval.townBuild.page] : approval.townBuild.page}</p>}
      {approval.townBuild.asset && <p>{approval.townBuild.asset.name} · {approval.townBuild.asset.mimeType} · {approval.townBuild.asset.license}</p>}
      {approval.townBuild.lanes && <p>{approval.townBuild.lanes.join(' · ')}</p>}
      {approval.townBuild.instruction && <p>{approval.townBuild.instruction}</p>}
    </div>}
    {approval.townPlayer && <div className="mt-2 max-h-56 space-y-1 overflow-auto whitespace-pre-wrap break-words text-sm">
      <p className="font-medium">{approval.townPlayer.title}</p>
      <p>{zh ? `第 ${approval.townPlayer.day} 天` : `Day ${approval.townPlayer.day}`} · {approval.townPlayer.slot} · #{approval.townPlayer.baseSequence}</p>
      <p>{(zh && ({ enter: '进入小镇', move: '前往地点', act: '执行行动', wait: '等待或休息', event: '触发生活事件',
        offline: '推进离线演化', 'major-change': '决定重大变化', history: '披露公开档案', checkpoint: '保存检查点',
        fork: '创建存档分支', send: '发送消息', integrate: '记录实际对话', 'reply-generate': '生成居民回复',
        'reply-candidate': '核对居民回复', 'reply-end': '结束回复运行', 'director-generate': '委托小镇导演',
        'director-candidate': '核对导演提议', 'director-response': '披露导演原答', 'director-end': '结束导演运行',
        'remove-save': '删除小镇存档', media: '披露冻结媒资' } as Record<string, string>)[approval.townPlayer.action]) || approval.townPlayer.action}
        {approval.townPlayer.target && ` · ${approval.townPlayer.target}`}{approval.townPlayer.detail && ` · ${approval.townPlayer.detail}`}</p>
      {approval.townPlayer.days != null && <p>{zh ? `推进 ${approval.townPlayer.days} 个游戏日` : `Advance ${approval.townPlayer.days} in-game days`}</p>}
      {approval.townPlayer.branchCount != null && <p>{zh ? `删除存档后保留 ${approval.townPlayer.branchCount} 个独立分支` : `Keep ${approval.townPlayer.branchCount} independent branches after deleting the save`}</p>}
      {approval.townPlayer.note && <p>{approval.townPlayer.note}</p>}
      {approval.townPlayer.digestCount != null && <p>{zh ? `${approval.townPlayer.digestCount} 份日记 · ${approval.townPlayer.messageCount} 条可见消息` : `${approval.townPlayer.digestCount} daily records · ${approval.townPlayer.messageCount} visible messages`}</p>}
    </div>}
    {approval.chatPlayer && <div className="mt-2 max-h-56 space-y-1 overflow-auto whitespace-pre-wrap break-words text-sm">
      <p>{approval.chatPlayer.scene} · #{approval.chatPlayer.baseSequence}</p>
      {approval.chatPlayer.historyEdit && <>
        <p>{zh ? ({ retrieval: '对话检索', edit: '历史改写', continue: '保留原文续写', option: '历史候选改选', pending: '读取改写草稿',
          cancel: '取消', player: '写入分支中的玩家消息', generate: '生成角色改写候选并独立审查，采纳前不写入对话', adopt: '采纳这条候选及其后果',
          read: '读取候选', 'resume-review': '恢复原审查' })[approval.chatPlayer.historyEdit.kind] : approval.chatPlayer.historyEdit.kind}
          {' · '}{approval.chatPlayer.historyEdit.messageId} {approval.chatPlayer.historyEdit.optionKey}</p>
        {approval.chatPlayer.historyEdit.excluded !== undefined && <p>{approval.chatPlayer.historyEdit.excluded
          ? (zh ? '排除这条对话' : 'Exclude from retrieval') : (zh ? '保留在对话检索中' : 'Include in retrieval')}</p>}
        {approval.chatPlayer.historyEdit.retained && <p>{zh ? '保留事实、线索、记忆和关系' : 'Facts, threads, memories and relationships retained'}
          {' · '}{approval.chatPlayer.historyEdit.retained.join(' / ')}</p>}
        {approval.chatPlayer.historyEdit.removed !== undefined && <p>{zh ? '原存档保留，分支从这条消息之前开始。分支不继承的消息数' :
          'The original is preserved. Messages omitted from the new branch'} · {approval.chatPlayer.historyEdit.removed}</p>}
        {approval.chatPlayer.historyEdit.previous && <pre className="whitespace-pre-wrap break-words">{approval.chatPlayer.historyEdit.previous}</pre>}
        {approval.chatPlayer.text && <pre className="whitespace-pre-wrap break-words">{approval.chatPlayer.text}</pre>}
        {approval.chatPlayer.audience && <p>{zh ? '听众' : 'Audience'} · {approval.chatPlayer.audience.join('、')}</p>}
        {approval.chatPlayer.maxOutputTokens && <p>{zh ? '生成上限' : 'Generation limit'} · {approval.chatPlayer.maxOutputTokens} tokens</p>}
        {approval.chatPlayer.narrativeReviewer && <p>{zh ? '独立审查模型' : 'Independent review model'} · {approval.chatPlayer.narrativeReviewer.model}
          {' · '}{approval.chatPlayer.narrativeReviewer.destination} · {approval.chatPlayer.narrativeReviewer.maxOutputTokens} tokens</p>}
      </>}
      {approval.chatPlayer.action === 'history' && <p>{zh ? '玩家可见消息' : 'Player-visible messages'} · {approval.chatPlayer.messageCount}</p>}
      {approval.chatPlayer.action === 'checkpoint' && <p>{zh ? '检查点名称' : 'Checkpoint name'} · {approval.chatPlayer.saveName}</p>}
      {approval.chatPlayer.action === 'fork' && <p>{zh ? '新存档名称' : 'New save title'} · {approval.chatPlayer.saveName}</p>}
      {approval.chatPlayer.action === 'remove-save' && <p>{approval.chatPlayer.saveName} · {zh
        ? `保留 ${approval.chatPlayer.branchCount ?? 0} 个独立分支` : `Keep ${approval.chatPlayer.branchCount ?? 0} independent branches`}</p>}
      {approval.chatPlayer.sceneChange && <>
        <p>{zh ? ({ start: '打开场景', end: '结束场景并跳过记忆整理', presence: approval.chatPlayer.sceneChange.present ? '让角色回归' : '让角色离场',
          choice: '选择剧情链接', fixed: '使用经典互动选项' })[approval.chatPlayer.sceneChange.kind] : ({ start: 'Open scene', end: 'End scene and skip memory curation',
          presence: approval.chatPlayer.sceneChange.present ? 'Bring character back' : 'Let character leave', choice: 'Choose narrative link',
          fixed: 'Use the classic interaction option' })[approval.chatPlayer.sceneChange.kind]}
          {' · '}{approval.chatPlayer.sceneChange.label}</p>
        {approval.chatPlayer.text && <p>{approval.chatPlayer.text}</p>}
      </>}
      {approval.chatPlayer.media && <>
        <p>{approval.chatPlayer.media.name} · {approval.chatPlayer.media.mimeType} · {approval.chatPlayer.media.byteSize} bytes</p>
        <p>{approval.chatPlayer.media.assetHash}</p>
      </>}
      {approval.chatPlayer.visuals?.slots && <>
        <p>{zh ? `本次新增 ${approval.chatPlayer.visuals.slots.length} 个图片请求` : `${approval.chatPlayer.visuals.slots.length} new image requests`}</p>
        {approval.chatPlayer.visuals.slots.map((slot, index) => <p key={`${slot.kind}-${index}`}>{zh ? ({ background: '背景', cg: '剧情画面', 'character-expression': '角色立绘' })[slot.kind] : slot.kind} · {slot.label}</p>)}
        {approval.chatPlayer.visuals.retryFailed && <p>{zh ? '允许重新请求已确认失败的图片' : 'Retry confirmed image failures'}</p>}
        {!!approval.chatPlayer.visuals.recoverable && <p>{zh ? `补齐 ${approval.chatPlayer.visuals.recoverable} 个原请求的回执` : `Finish ${approval.chatPlayer.visuals.recoverable} retained receipts`}</p>}
      </>}
      {approval.chatPlayer.visuals?.paused !== undefined && <p>{approval.chatPlayer.visuals.paused ? (zh ? '暂停本存档的自动配图' : 'Pause automatic images for this save') :
        (zh ? '恢复本存档的自动配图' : 'Resume automatic images for this save')}</p>}
      {approval.chatPlayer.voice && <p>{approval.chatPlayer.voice.kind === 'volume'
        ? (zh ? '此设备所有角色聊天的音量' : 'Voice volume for all chats on this device')
        : (zh ? `仅此版本的 ${approval.chatPlayer.voice.role}` : `${approval.chatPlayer.voice.role} in this version`)} · {approval.chatPlayer.voice.label || (zh ? '设备默认音色' : 'Default device voice')}
        {approval.chatPlayer.voice.local === false && ` · ${zh ? '网络音色' : 'Network voice'}`}</p>}
      {approval.chatPlayer.action === 'generate-reply' && <>
        <p>{zh ? '回复角色' : 'Speaking character'} · {approval.chatPlayer.audience?.join('、')}</p>
        <p>{zh ? '最多调用一次，输出上限' : 'One model call, output limit'} · {approval.chatPlayer.maxOutputTokens} tokens</p>
        <p>{approval.chatPlayer.text}</p>
      </>}
      {approval.chatPlayer.action === 'review-reply' && <>
        <p>{approval.chatPlayer.decision === 'adopt' ? (zh ? '采用此回复' : 'Adopt this reply')
          : approval.chatPlayer.decision === 'discard' ? (zh ? '放弃此回复' : 'Discard this reply')
            : (zh ? '读取此回复候选' : 'Read this reply candidate')} · {approval.chatPlayer.audience?.join('、')}</p>
        <p>{approval.chatPlayer.text}</p>
      </>}
      {approval.chatPlayer.action === 'narrative-compare' && <>
        <p>{zh ? '行动角色' : 'Acting character'} · {approval.chatPlayer.narrativeActor}</p>
        {approval.chatPlayer.narrativeSource && <p>{zh ? ({ 'scene-start': '开场', 'player-response': '回复玩家消息', continue: '继续演绎',
          return: '返回会话', resume: '补齐原轮次' })[approval.chatPlayer.narrativeSource] : approval.chatPlayer.narrativeSource}</p>}
        <p>{zh ? '对话角色' : 'Conversation participants'} · {approval.chatPlayer.audience?.join('、')}</p>
        {approval.chatPlayer.text && <p>{approval.chatPlayer.text}</p>}
        <p>{zh ? '生成上限' : 'Generation limit'} · {approval.chatPlayer.maxOutputTokens} tokens</p>
        {approval.chatPlayer.narrativeReviewer && <p>{zh ? '独立审查模型' : 'Independent review model'} · {approval.chatPlayer.narrativeReviewer.model} · {approval.chatPlayer.narrativeReviewer.provider}
          {' · '}{approval.chatPlayer.narrativeReviewer.destination} · {approval.chatPlayer.narrativeReviewer.maxOutputTokens} tokens</p>}
      </>}
      {approval.chatPlayer.narrativeActor && approval.chatPlayer.narrativeOptions && <p>{approval.chatPlayer.narrativeActor}</p>}
      {approval.chatPlayer.narrativeOptions?.map(option => <p key={option.key}>{option.key} · {option.text}</p>)}
      {approval.chatPlayer.context && <>
        <p>{approval.chatPlayer.narrativeActor} · {approval.chatPlayer.context.inputTokens} tokens · {approval.chatPlayer.context.hash}</p>
        <details><summary>{zh ? '核对玩家可见的历史上下文' : 'Review the historical player-visible context'}</summary>
          <pre className="whitespace-pre-wrap break-words">{approval.chatPlayer.context.preview}</pre>
        </details>
      </>}
      {approval.chatPlayer.narrativeRunId !== undefined && <p>{zh ? '原运行' : 'Original run'} #{approval.chatPlayer.narrativeRunId}</p>}
      {approval.chatPlayer.memoryRunId !== undefined && <p>{zh ? '原运行' : 'Original run'} #{approval.chatPlayer.memoryRunId}</p>}
      {approval.chatPlayer.action === 'memory-generate' && <>
        <p>{zh ? '整理记忆的角色' : 'Character whose memory is reviewed'} · {approval.chatPlayer.audience?.join('、')}</p>
        <p>{zh ? '生成上限' : 'Generation limit'} · {approval.chatPlayer.maxOutputTokens} tokens</p>
        {approval.chatPlayer.narrativeReviewer && <p>{zh ? '独立审查模型' : 'Independent review model'} · {approval.chatPlayer.narrativeReviewer.model} · {approval.chatPlayer.narrativeReviewer.provider}
          {' · '}{approval.chatPlayer.narrativeReviewer.destination} · {approval.chatPlayer.narrativeReviewer.maxOutputTokens} tokens</p>}
      </>}
      {(approval.chatPlayer.action === 'narrative-resume-review' || approval.chatPlayer.action === 'memory-resume-review') && <p>{approval.chatPlayer.maxOutputTokens
        ? `${zh ? '剩余一次审查调用' : 'One review call remains'} · ${approval.chatPlayer.maxOutputTokens} tokens`
        : zh ? '使用已保存的审查答复' : 'Use the retained review response'}</p>}
      {approval.chatPlayer.record && <>
        <p>{zh ? ({ memory: '记忆', relationship: '关系', commitment: '约定' })[approval.chatPlayer.record.kind] : approval.chatPlayer.record.kind}
          {' · '}{approval.chatPlayer.record.label}{approval.chatPlayer.record.participant && ` · ${approval.chatPlayer.record.participant}`}
          {approval.chatPlayer.record.count !== undefined && ` · ${approval.chatPlayer.record.count}`}</p>
        <p>{approval.chatPlayer.record.identity}</p>
        {approval.chatPlayer.record.change && <p>{zh ? ({ accept: '采用', reject: '拒绝', disable: '停用', enable: '恢复使用', revoke: '撤回',
          pin: '固定', unpin: '取消固定', correct: '依据原话修正' })[approval.chatPlayer.record.change] : approval.chatPlayer.record.change}</p>}
        {approval.chatPlayer.record.text && <p>{approval.chatPlayer.record.text}</p>}
        {approval.chatPlayer.record.evidence && <p>{zh ? '摘录' : 'Excerpt'} · {approval.chatPlayer.record.evidence}</p>}
        {approval.chatPlayer.record.reason && <p>{zh ? '修正原因' : 'Correction reason'} · {approval.chatPlayer.record.reason}</p>}
        {approval.chatPlayer.record.sources?.map(source => <blockquote key={source.messageId}>{source.speaker} · {source.text}</blockquote>)}
      </>}
      {approval.chatPlayer.draftRevision !== undefined && <p>{zh ? '原草稿修订' : 'Original draft revision'} #{approval.chatPlayer.draftRevision}</p>}
      {(approval.chatPlayer.action === 'send' || approval.chatPlayer.draftRevision !== undefined) && <>
        <p>{approval.chatPlayer.privateConversation ? (zh ? '指定在场角色' : 'Selected participants')
          : (zh ? '所有在场角色' : 'All participants present')} · {approval.chatPlayer.audience?.join('、')}</p>
        <p>{approval.chatPlayer.text}</p>
      </>}
    </div>}
    {approval.ttrpgCampaignProposal && <div className="mt-2 space-y-1 break-words text-sm">
      <p>{approval.ttrpgCampaignProposal.title} · {zh ? '方案版本' : 'Brief revision'} #{approval.ttrpgCampaignProposal.revision}</p>
      <p>{({ generate: ['生成所选未锁定分区的提案', 'Generate proposals for the selected unlocked sections'],
        brief: ['披露已保存提案', 'Disclose the saved design'], candidate: ['披露模型提案候选', 'Disclose the model candidate'],
        original: ['披露模型原答', 'Disclose the original response'], stage: ['把下列模型候选保存为待确认方案', 'Save this candidate for selection'],
        base: ['更换基底提案', 'Change the base proposal'], section: ['更换分区来源', 'Change a section source'],
        lock: ['保存分区锁定选择', 'Save the section lock'], notes: ['保存混合说明', 'Save selection notes'],
        confirm: ['保存下列确认状态', 'Save this confirmation state'] })[approval.ttrpgCampaignProposal.action][zh ? 0 : 1]}</p>
      {approval.ttrpgCampaignProposal.text && <p className="max-h-48 overflow-auto whitespace-pre-wrap">{approval.ttrpgCampaignProposal.text}</p>}
      <p className="break-all font-mono text-xs">{approval.ttrpgCampaignProposal.hash}</p>
    </div>}
    {approval.ttrpgScripted && <div className="mt-2 space-y-1 break-words text-sm">
      <p>{approval.ttrpgScripted.title} · #{approval.ttrpgScripted.sequence}</p>
      <p>{({ owner: ['本机作者', 'Local author'], host: ['真人主持席', 'Human host seat'],
        player: ['真人玩家席', 'Human player seat'], spectator: ['公开旁观', 'Public spectator'] })[approval.ttrpgScripted.role][zh ? 0 : 1]}
        {approval.ttrpgScripted.name && ` · ${approval.ttrpgScripted.name}`}</p>
      <p>{({ read: ['读取此席位的桌面', 'Read the tabletop for this seat'], 'configure-seat': ['配置指定席位', 'Configure the selected seat'],
        'session-zero': ['确认原生开团约定', 'Confirm the native opening agreement'], 'scene-open': ['进入指定场景', 'Open the selected scene'],
        'character-options': ['披露此角色的当前车卡资料', 'Disclose this character’s current builder data'],
        'character-build': ['保存下列角色卡内容', 'Save the character card shown below'],
        'character-grow': ['按冻结规则使用角色成长点', 'Spend the character’s growth points under the frozen rules'],
        'media-list': ['披露此席位可见的媒资槽位和请求', 'Disclose the media slots and requests visible to this seat'],
        'media-read': ['披露所选媒资槽位的原始图片', 'Disclose the original image for the selected media slot'],
        'media-generate': ['按冻结视觉设定生成此槽位图片', 'Generate an image for this slot under the frozen visual design'],
        'media-resume': ['继续原图片请求', 'Resume the original image request'],
        'media-retry': ['重试失败的原图片请求', 'Retry the failed original image request'],
        'media-cancel': ['取消原图片请求', 'Cancel the original image request'],
        action: ['按冻结规则提交此行动', 'Submit the action under the frozen rules'], respond: ['记入本人回应', 'Record this seat’s response'],
        'intent-disposition': ({ cancelled: ['撤回并记录这项行动', 'Withdraw and record this action'],
          'queued/deferred': ['延迟并记录这项行动', 'Defer and record this action'], interrupted: ['记录主持裁定打断', 'Record the host’s interruption'] })[approval.ttrpgScripted.disposition ?? 'cancelled'],
        'choose-consequence': ['确认指定后果', 'Choose the selected consequence'],
        'gm-effect-apply': ['一次提交下列行动后果', 'Commit the listed action consequences together'],
        'gm-effect-propose': ['向指定席位提出下列互斥后果', 'Offer the listed alternatives to the selected seat'],
        'gm-narration': approval.ttrpgScripted.narrationSource === 'human' ? ['提交真人叙述', 'Submit the human narration'] : ['使用规则旁白', 'Use narration from the rule result'],
        'gm-clue': ['按所选范围披露线索', 'Disclose the clue to the selected audience'],
        'gm-rest': ['为已确认的队伍完成规则化休息', 'Complete the rules-defined party rest'],
        'gm-campaign-start': ['宣布长期战役本场开始', 'Start this campaign session'],
        'gm-campaign-complete': ['结束本场并保存下列公开回顾', 'Complete this session and save the public recap below'],
        'gm-campaign-roster': ['调整下场的活动角色编组', 'Change the roster for the next session'],
        'gm-campaign-supplement': ['激活当前发布的补充包', 'Activate a supplement for this release'],
        'gm-campaign-world-candidate': ['提交世界引擎复审候选', 'Record a candidate for World Engine review'],
        'gm-campaign-world-decision': ['确认所选世界候选的复审决定', 'Confirm the review decision for the selected world candidate'],
        'gm-campaign-version-plan': ['冻结下一发布的续团计划', 'Record a continuation plan for the next release'],
        inventory: approval.ttrpgScripted.inventoryAction ? ({ grant: ['授予物品', 'Grant the item'], transfer: ['转移物品', 'Transfer the item'],
          use: ['使用一次', 'Use the item once'], equip: ['装备', 'Equip the item'], unequip: ['卸下装备', 'Unequip the item'],
          attune: ['绑定物品', 'Attune to the item'], repair: ['修理一点耐久', 'Repair one point of durability'],
          damage: ['扣除一点耐久', 'Remove one point of durability'], remove: ['移除整组物品', 'Remove the full stack'] })[approval.ttrpgScripted.inventoryAction]
          : ['更新指定物品', 'Update the selected item'],
        tabletop: ['更新当前棋盘', 'Update the current tabletop'],
        safety: approval.ttrpgScripted.detail === 'paused' ? ['使用安全暂停', 'Pause the tabletop'] : ['从安全暂停恢复', 'Resume the tabletop'],
        ending: ['采用可达结局', 'Complete the available ending'],
        'kp-generate': ['根据原生规则结果生成主持候选', 'Generate a narration candidate from the native rule result'],
        'kp-candidate': ['披露指定主持候选', 'Disclose the selected narration candidate'],
        'kp-original': ['披露指定模型原答', 'Disclose the selected original model response'],
        'kp-adopt': ['采用下列主持叙述', 'Adopt this narration'],
        'kp-reject': ['退回下列主持候选', 'Reject this narration candidate'],
        'decision-generate': ({ director: ['根据当前规则回执生成导演候选', 'Generate a director decision from the current rule receipt'],
          'private-guidance': ['为本人席位生成私密指引', 'Generate private guidance for this seat'],
          'npc-action': ['为当前 NPC 生成行动候选', 'Generate an action candidate for the current NPC'],
          'companion-action': ['为当前同伴生成行动候选', 'Generate an action candidate for the current companion'] })[approval.ttrpgScripted.decisionKind ?? 'director'],
        'decision-candidate': ['披露下列决策候选', 'Disclose the selected decision candidate'],
        'decision-original': ['披露指定决策的模型原答', 'Disclose the exact original decision response'],
        'decision-adopt': ['采用下列决策候选', 'Adopt the decision shown below'],
        'decision-reject': ['退回下列决策候选', 'Reject the decision shown below'],
        'continuation-preview': ['披露续团迁移计划', 'Disclose the continuation plan'],
        'continuation-create': ['确认迁移计划并创建独立存档', 'Confirm the plan and create an independent save'] })[approval.ttrpgScripted.action][zh ? 0 : 1]}</p>
      {approval.ttrpgScripted.action !== 'safety' && approval.ttrpgScripted.detail && <p>{approval.ttrpgScripted.detail}</p>}
      {approval.ttrpgScripted.tabletopOperation && <p>{(() => {
        const operation = approval.ttrpgScripted.tabletopOperation
        switch (operation.kind) {
          case 'move-token': return zh ? `移动棋子至 ${operation.x}, ${operation.y}` : `Move token to ${operation.x}, ${operation.y}`
          case 'set-token-hidden': return operation.hidden ? (zh ? '隐藏棋子' : 'Hide token') : (zh ? '公开棋子' : 'Reveal token')
          case 'set-fog': return operation.revealed ? (zh ? '揭开迷雾' : 'Reveal fogged area') : (zh ? '恢复迷雾' : 'Restore fog')
          case 'set-layer': return operation.visible ? (zh ? '显示图层' : 'Show layer') : (zh ? '隐藏图层' : 'Hide layer')
        }
      })()}</p>}
      {approval.ttrpgScripted.action === 'gm-campaign-start' && <p>{approval.ttrpgScripted.characters?.join('、')}</p>}
      {approval.ttrpgScripted.audience && <p>{({ 'gm-only': ['仅自己与主持可见', 'Visible only to you and the host'],
        'clue-recipient': ['仅指定玩家和主持可见', 'Visible to the selected player and the host'],
        party: ['全队可见', 'Visible to the party'] })[approval.ttrpgScripted.audience][zh ? 0 : 1]}</p>}
      {approval.ttrpgScripted.agreement && <div className="max-h-48 space-y-1 overflow-auto rounded bg-bg-base p-2">
        <p>{approval.ttrpgScripted.agreement.premise}</p>
        <p>{approval.ttrpgScripted.characters?.join('、')}</p>
        <ul className="list-disc pl-4">{approval.ttrpgScripted.agreement.consentChecklist.map(item => <li key={item}>{item}</li>)}</ul>
        <p>{zh ? '暂停信号' : 'Pause signal'} · {approval.ttrpgScripted.agreement.pauseSignal}</p>
        {approval.ttrpgScripted.agreement.lines.length > 0 && <p>{zh ? '不出现' : 'Lines'} · {approval.ttrpgScripted.agreement.lines.join('、')}</p>}
        {approval.ttrpgScripted.agreement.veils.length > 0 && <p>{zh ? '淡出处理' : 'Veils'} · {approval.ttrpgScripted.agreement.veils.join('、')}</p>}
        <p>{zh ? '随时离场' : 'Open door'} · {approval.ttrpgScripted.agreement.openDoor
          ? (zh ? '允许' : 'Allowed') : (zh ? '需主持确认' : 'Host confirmation required')}</p>
      </div>}
      {approval.ttrpgScripted.text && <p className="max-h-40 overflow-auto whitespace-pre-wrap">{approval.ttrpgScripted.text}</p>}
      {approval.ttrpgScripted.campaignMemory && <div className="max-h-40 overflow-auto rounded bg-bg-base p-2">
        <p>{({ actor: zh ? `仅角色 ${approval.ttrpgScripted.campaignMemory.name}` : `Only ${approval.ttrpgScripted.campaignMemory.name}`,
          'gm-only': zh ? '仅主持回忆' : 'Host-only memory', party: zh ? '全队回忆' : 'Party memory' })[approval.ttrpgScripted.campaignMemory.audience]}</p>
        <p className="whitespace-pre-wrap">{approval.ttrpgScripted.campaignMemory.summary}</p>
      </div>}
    </div>}
    {approval.ttrpgOpen && <div className="mt-2 space-y-1 break-words text-sm">
      <p>{approval.ttrpgOpen.title} · #{approval.ttrpgOpen.baseSequence}</p>
      <p>{approval.ttrpgOpen.role === 'host' ? (zh ? '真人主持席' : 'Human host seat')
        : (zh ? '真人玩家席' : 'Human player seat')} · {approval.ttrpgOpen.name}</p>
      <p>{approval.ttrpgOpen.part === 'discussion' ? (zh ? '此席位可见的讨论消息' : 'Discussion visible to this seat')
        : approval.ttrpgOpen.part === 'table' ? (zh ? '此席位可见的桌面' : 'Table visible to this seat')
          : approval.ttrpgOpen.part === 'claim-seat' ? (zh ? '本人认领席位并确认安全约定及 AI 身份' : 'Claim your seat and confirm the safety agreement and AI identity')
            : approval.ttrpgOpen.part === 'start' ? (approval.ttrpgOpen.openingResume
              ? (zh ? '继续已确认的开局' : 'Continue the confirmed opening')
              : (zh ? '全体真人已分别确认，确认开局约定并开始冒险' : 'Every human seat has consented. Confirm the agreement and start the adventure'))
          : approval.ttrpgOpen.part === 'host-narration' ? (zh ? '记入主持叙述' : 'Record human host narration')
          : approval.ttrpgOpen.part === 'kp-generate' ? (zh ? '由 AI KP 起草本次行动的叙述' : 'Ask the AI game master for a narration candidate')
          : approval.ttrpgOpen.part === 'kp-adopt' ? (zh ? '将此叙述记入实际跑团存档' : 'Record this narration in the tabletop save')
          : approval.ttrpgOpen.part === 'kp-response' ? (zh ? '披露此席位的原始 AI KP 答复' : 'Disclose this seat’s original AI game master response')
          : approval.ttrpgOpen.part === 'continuation-options' ? (zh ? '披露此席位可见的续团选项' : 'Disclose continuation options visible to this seat')
          : approval.ttrpgOpen.part === 'continuation-start' ? (zh ? '建立绑定新发布的续团存档' : 'Create a continuation bound to the selected release')
          : approval.ttrpgOpen.part === 'stage-options' ? (zh ? '披露当前主持可用的阶段资料' : 'Disclose stage options available to the current host')
          : approval.ttrpgOpen.part === 'stage-change' ? (approval.ttrpgOpen.stage?.kind === 'open'
            ? (zh ? '沿当前团局进入下一阶段' : 'Open the next stage in this save')
            : (zh ? '保存只对主持可见的阶段收束摘要' : 'Record the host-only stage closure summary'))
          : approval.ttrpgOpen.part === 'hosting' ? (zh ? '本轮自动主持' : 'Hosting for this turn')
            : approval.ttrpgOpen.part === 'finish-turn' ? (zh ? '结束本人开启的轮次' : 'Close the window opened by this seat')
              : approval.ttrpgOpen.part === 'safety' ? (approval.ttrpgOpen.safetyStatus === 'paused'
                ? (zh ? '安全暂停冒险' : 'Pause play for safety') : (zh ? '恢复冒险' : 'Resume play'))
            : approval.ttrpgOpen.part === 'settle' ? (zh ? '继续已获确认的行动' : 'Continue the approved action')
            : approval.ttrpgOpen.part === 'risk-decision' ? (zh ? '此席位有权决定的风险' : 'Risk decision for this seat')
            : approval.ttrpgOpen.part === 'private-choice-preview' ? (zh ? '核对可告知的代价' : 'Review the necessary costs')
            : approval.ttrpgOpen.part === 'private-choice-disclose' ? (zh ? '将必要代价告知受影响角色' : 'Disclose the necessary costs to the affected actor')
            : approval.ttrpgOpen.part === 'consequence-choose' ? (zh ? '保存本人对行动后果的选择' : 'Save this seat’s consequence choice')
            : approval.ttrpgOpen.part === 'effect-review' ? (zh ? '披露此主持可查看的后果' : 'Disclose the effects visible to this host')
            : approval.ttrpgOpen.part === 'effect-propose' ? (zh ? '将主持裁定提交相关玩家' : 'Submit the host’s effect for player decisions')
            : approval.ttrpgOpen.part === 'effect-decide' ? (zh ? '记录本人对阶段后果的决定' : 'Record this player’s decision on the stage effect')
            : approval.ttrpgOpen.part === 'manual-catalog' ? (zh ? '玩家可见规则' : 'Player-visible rules')
            : approval.ttrpgOpen.part === 'manual-propose' ? (zh ? '提交至跑团风险审查' : 'Submit for native tabletop risk review')
            : approval.ttrpgOpen.part === 'manual-resume' ? (zh ? '继续原提案并进入风险审查' : 'Continue the original proposal to risk review')
            : approval.ttrpgOpen.part === 'intent-generate' ? (zh ? '以本人的输入起草行动建议' : 'Draft a suggestion from this player’s input')
            : approval.ttrpgOpen.part === 'intent-review' ? (zh ? '披露此席位的行动裁定选项' : 'Disclose the rules and choices visible to this player')
            : approval.ttrpgOpen.part === 'intent-clarify' ? (zh ? '保存本人补充的行动意图' : 'Save this player’s clarification')
            : approval.ttrpgOpen.part === 'intent-adopt' ? (zh ? '将此行动建议提交风险审查' : 'Send this action suggestion to risk review')
            : approval.ttrpgOpen.part === 'intent-reject' ? (zh ? '放弃此行动建议' : 'Reject this action suggestion')
            : approval.ttrpgOpen.part === 'intent-reject-receipt' ? (zh ? '补齐原放弃记录' : 'Reconcile the original rejection receipt')
            : approval.ttrpgOpen.part === 'model-cancel' ? (approval.ttrpgOpen.modelCancellation?.receipt
              ? (zh ? '补齐原取消回执' : 'Reconcile the original cancellation receipt')
              : (zh ? '取消这次尚未发送的请求' : 'Cancel this unsent request'))
          : approval.ttrpgOpen.audience === 'host-private' ? (zh ? '仅提问者与主持可见' : 'Visible to the questioner and host')
            : (zh ? '本桌真人席位可见' : 'Visible to the human seats at this table')}
        {approval.ttrpgOpen.count !== undefined && ' · ' + approval.ttrpgOpen.count}</p>
      {approval.ttrpgOpen.question && <blockquote className="whitespace-pre-wrap">{approval.ttrpgOpen.question}</blockquote>}
      {approval.ttrpgOpen.worldPatch && <WorldPatchReview selection={approval.ttrpgOpen.worldPatch} zh={zh} />}
      {approval.ttrpgOpen.text && <p className="whitespace-pre-wrap">{approval.ttrpgOpen.text}</p>}
      {approval.ttrpgOpen.continuationOptions && <div className="max-h-48 space-y-1 overflow-auto">
        {approval.ttrpgOpen.continuationOptions.releases.map(release => <p key={release.id}>
          {release.label} · {zh ? '版本' : 'Version'} {release.version}
        </p>)}
        {approval.ttrpgOpen.continuationOptions.choices?.pitch && <p>{approval.ttrpgOpen.continuationOptions.choices.pitch}</p>}
        {approval.ttrpgOpen.continuationOptions.choices?.choices.map(choice => <p key={choice.templateKey}>
          {choice.title} · <code>{choice.templateKey}</code>
        </p>)}
      </div>}
      {approval.ttrpgOpen.continuation && <div className="space-y-1">
        <p>{approval.ttrpgOpen.continuation.release.label} · {zh ? '版本' : 'Version'} {approval.ttrpgOpen.continuation.release.version}</p>
        <p>{zh ? '开局局势' : 'Opening situations'} · {approval.ttrpgOpen.continuation.openings.map(choice => choice.title).join('、')}</p>
        <p>{zh ? '保留世界轮次' : 'Retained world turn'} · {approval.ttrpgOpen.continuation.worldTurn}</p>
        <p>{zh ? '中断行动' : 'Interrupted actions'} · {approval.ttrpgOpen.continuation.interruptedCount} · {zh ? '结果未知的请求' : 'Calls with unknown outcomes'} · {approval.ttrpgOpen.continuation.unknownCallCount}</p>
        <p>{zh ? '每位真人须在续团存档中重新确认席位和开团约定。' : 'Each human must confirm their seat and opening agreement in the continuation.'}</p>
        <code className="text-xs">{approval.ttrpgOpen.continuation.planHash}</code>
      </div>}
      {approval.ttrpgOpen.stage?.kind === 'open' && <div className="max-h-48 space-y-1 overflow-auto">
        <p>{zh ? '世界轮次' : 'World turn'} · {approval.ttrpgOpen.stage.worldTurn} / {approval.ttrpgOpen.stage.maximumWorldTurns}</p>
        {approval.ttrpgOpen.stage.choices.map(choice => <p key={choice.templateKey}>{choice.title} · <code>{choice.templateKey}</code></p>)}
        {approval.ttrpgOpen.stage.checkedHumans !== undefined && <p>
          {zh ? '开局条件已核对的真人席位' : 'Human seats checked for opening'} · {approval.ttrpgOpen.stage.checkedHumans}
        </p>}
        {approval.ttrpgOpen.stage.planHash && <code className="text-xs">{approval.ttrpgOpen.stage.planHash}</code>}
      </div>}
      {approval.ttrpgOpen.stage?.kind === 'close' && <div className="space-y-1">
        <p>{zh ? '原行动' : 'Original action'} · <code>{approval.ttrpgOpen.stage.operationKey}</code></p>
        {approval.ttrpgOpen.stage.prompt && <p>{approval.ttrpgOpen.stage.prompt}</p>}
        {approval.ttrpgOpen.stage.maximumReached && <p>{zh ? '已达到本局世界轮次上限' : 'This save reached its world turn limit'}</p>}
      </div>}
      {approval.ttrpgOpen.intent && <div className="space-y-1">
        {approval.ttrpgOpen.intent.maximumCostUsd !== undefined && <p>
          {zh ? '本次保留费用上限' : 'Reserved cost limit'} · USD {approval.ttrpgOpen.intent.maximumCostUsd}
        </p>}
        {approval.ttrpgOpen.intent.candidateHash && <code className="text-xs">{approval.ttrpgOpen.intent.candidateHash}</code>}
        {approval.ttrpgOpen.intent.rawResponseHash && <p className="break-all">
          {zh ? '原始答复' : 'Original response'} · <code>{approval.ttrpgOpen.intent.rawResponseHash}</code></p>}
        {approval.ttrpgOpen.intent.rejectionSequence != null && <p>
          {zh ? '原放弃事件' : 'Original rejection event'} · #{approval.ttrpgOpen.intent.rejectionSequence}</p>}
        {approval.ttrpgOpen.intent.method && <p>{zh ? '行动方式' : 'Method'} · {approval.ttrpgOpen.intent.method}</p>}
        {!!approval.ttrpgOpen.intent.targets?.length && <p>{zh ? '行动对象' : 'Targets'} · {approval.ttrpgOpen.intent.targets.join('、')}</p>}
        {approval.ttrpgOpen.intent.attempt !== undefined && <p>{zh ? '本次补充' : 'Clarification attempt'} · {approval.ttrpgOpen.intent.attempt} / 3</p>}
        {approval.ttrpgOpen.intent.requestedOutcome && <p>{zh ? '期望结果' : 'Requested outcome'} · {approval.ttrpgOpen.intent.requestedOutcome}</p>}
        {approval.ttrpgOpen.intent.clarificationHash && <p>{zh ? '补充说明版本' : 'Clarification revision'} · <code className="text-xs">{approval.ttrpgOpen.intent.clarificationHash}</code></p>}
      </div>}
      {approval.ttrpgOpen.kp && <div>
        <p>{zh ? '行动' : 'Action'} · <code>{approval.ttrpgOpen.kp.operationKey}</code></p>
        {approval.ttrpgOpen.kp.maximumCostUsd !== undefined && <p>{zh ? '本次保留费用上限' : 'Reserved cost limit'} · USD {approval.ttrpgOpen.kp.maximumCostUsd}</p>}
        {approval.ttrpgOpen.kp.candidateHash && <code className="text-xs">{approval.ttrpgOpen.kp.candidateHash}</code>}
        {approval.ttrpgOpen.kp.rawResponseHash && <code className="text-xs">{approval.ttrpgOpen.kp.rawResponseHash}</code>}
      </div>}
      {approval.ttrpgOpen.hosting && <div>
        <p>{approval.ttrpgOpen.hosting.kind === 'delegate' ? (zh ? '只授予当前轮次' : 'Grant hosting for this turn')
          : approval.ttrpgOpen.hosting.kind === 'resume' ? (zh ? '沿用本轮委托继续主持' : 'Continue under the current delegation')
            : (zh ? '停止本轮自动主持' : 'Stop hosting for this turn')} · <code>{approval.ttrpgOpen.hosting.epochKey}</code></p>
        <p>{zh ? '剩余调用' : 'Remaining calls'} · {approval.ttrpgOpen.hosting.remainingCalls} ·
          {' '}{zh ? '单次保留上限' : 'Reserved per call'} USD {approval.ttrpgOpen.hosting.maximumCostUsdPerCall} ·
          {' '}{zh ? '本轮费用上限' : 'Turn limit'} USD {approval.ttrpgOpen.hosting.maximumCostUsd}</p>
        {approval.ttrpgOpen.hosting.models?.map(model => <p key={model.category}>
          {model.category.endsWith('.kp') ? (zh ? '主持模型' : 'Game master model') : (zh ? '队友模型' : 'Companion model')}
          {' · '}{model.model} · {model.destination}
        </p>)}
      </div>}
      {approval.ttrpgOpen.agreement && <div className="max-h-60 space-y-1 overflow-auto">
        <p>{approval.ttrpgOpen.agreement.premise}</p>
        <ul className="list-disc pl-5">{approval.ttrpgOpen.agreement.consentChecklist.map((item, index) => <li key={index}>{item}</li>)}</ul>
        {!!approval.ttrpgOpen.agreement.lines.length && <p>{zh ? '排除内容' : 'Excluded topics'} · {approval.ttrpgOpen.agreement.lines.join('、')}</p>}
        {!!approval.ttrpgOpen.agreement.veils.length && <p>{zh ? '淡出处理' : 'Fade to black'} · {approval.ttrpgOpen.agreement.veils.join('、')}</p>}
        <p>{zh ? '暂停信号' : 'Pause signal'} · {approval.ttrpgOpen.agreement.pauseSignal}</p>
        {approval.ttrpgOpen.part === 'claim-seat' && approval.ttrpgOpen.role === 'player' && <p>{approval.ttrpgOpen.aiAdviceAllowed
          ? (zh ? '允许 AI 根据本人的角色资料提供建议' : 'Allow AI advice using this player’s character materials')
          : (zh ? '关闭基于本人角色资料的 AI 建议' : 'Keep AI advice based on this player’s materials disabled')}</p>}
      </div>}
      {!!approval.ttrpgOpen.pendingOpenings && <p>{zh ? '待启用的原生开局局势' : 'Pending native opening situations'} · {approval.ttrpgOpen.pendingOpenings}</p>}
      {!!approval.ttrpgOpen.listeners?.length && <p>{zh ? '听众' : 'Audience'} · {approval.ttrpgOpen.listeners.join('、')}</p>}
      {!!approval.ttrpgOpen.unknownCalls && <p>{zh ? '仍保留的结果未知调用' : 'Calls retained with unknown outcomes'} · {approval.ttrpgOpen.unknownCalls}</p>}
      {approval.ttrpgOpen.action && <div>
        <p>{approval.ttrpgOpen.action.label} · {approval.ttrpgOpen.action.target}</p>
        <pre className="max-h-52 overflow-auto whitespace-pre-wrap">{JSON.stringify(approval.ttrpgOpen.action.bindings, null, 2)}</pre>
      </div>}
      {approval.ttrpgOpen.risk && <div>
        <p>{approval.ttrpgOpen.risk.decision === 'approve' ? (zh ? '确认风险' : 'Approve risk')
          : (zh ? '拒绝风险' : 'Reject risk')} · {approval.ttrpgOpen.risk.name} · {approval.ttrpgOpen.risk.rule}</p>
        <ul className="max-h-52 overflow-auto">{approval.ttrpgOpen.risk.lines.map((line, index) => <li key={index}>{line}</li>)}</ul>
      </div>}
      {approval.ttrpgOpen.consequenceChoice && <div className="max-h-52 space-y-1 overflow-auto">
        <p>{approval.ttrpgOpen.consequenceChoice.actorName} · <code>{approval.ttrpgOpen.consequenceChoice.templateKey}</code></p>
        {approval.ttrpgOpen.consequenceChoice.alternatives.map(option => <div key={option.alternativeKey}>
          <p className="font-semibold">{option.title}
            {option.alternativeKey === approval.ttrpgOpen?.consequenceChoice?.selectedAlternativeKey
              && (zh ? '（本次选择）' : ' (selected)')}</p>
          <ul>{option.lines.map((line, index) => <li key={index}>{line}</li>)}</ul>
        </div>)}
      </div>}
      {approval.ttrpgOpen.modelCancellation && <div className="space-y-1 break-all">
        <p>{approval.ttrpgOpen.modelCancellation.purpose} · Run #{approval.ttrpgOpen.modelCancellation.runId}</p>
        <p>{zh ? '原请求' : 'Original request'} · <code>{approval.ttrpgOpen.modelCancellation.requestHash}</code></p>
        {approval.ttrpgOpen.modelCancellation.receipt
          ? <p>{zh ? '原取消事件' : 'Original cancellation event'} · #{approval.ttrpgOpen.modelCancellation.receipt.eventSequence}</p>
          : <p>{zh ? '冻结预留上限' : 'Frozen reservation limit'} · USD {approval.ttrpgOpen.modelCancellation.reservedCostUsd}</p>}
      </div>}
      {approval.ttrpgOpen.effect && <div className="max-h-60 space-y-1 overflow-auto break-words">
        {approval.ttrpgOpen.effect.title && <p>{approval.ttrpgOpen.effect.title}</p>}
        {approval.ttrpgOpen.effect.options?.parameters.map(parameter => <p key={parameter.key}>
          {parameter.label} · {parameter.options.map(option => option.name).join('、')}
        </p>)}
        {approval.ttrpgOpen.effect.options?.alternatives.map(option => <p key={option.key}>{option.title}</p>)}
        {approval.ttrpgOpen.effect.draft && <>
          <p>{zh ? '受影响角色' : 'Affected actors'} · {approval.ttrpgOpen.effect.draft.affectedNames.join('、')}</p>
          <ul>{approval.ttrpgOpen.effect.draft.lines.map((line, index) => <li key={index}>{line}</li>)}</ul>
        </>}
        {approval.ttrpgOpen.effect.decision && <>
          <p>{approval.ttrpgOpen.effect.decision.actorName} · {approval.ttrpgOpen.effect.decision.decision === 'approve'
            ? (zh ? '接受后果' : 'Approve effect') : (zh ? '拒绝后果' : 'Reject effect')}</p>
          <ul>{approval.ttrpgOpen.effect.decision.lines.map((line, index) => <li key={index}>{line}</li>)}</ul>
        </>}
      </div>}
      {approval.ttrpgOpen.part === 'settle' && approval.ttrpgOpen.nextStep &&
        <p>{zh ? '待结算步骤' : 'Pending step'} · {approval.ttrpgOpen.nextStep}</p>}
    </div>}
  </>
}

function AuthorApproval({ approval, app, onReview }: { approval: McpApproval; app: McpApplication; onReview: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null)
  const [error, setError] = useState('')
  const [reading, setReading] = useState(false)
  const [pastedSource, setPastedSource] = useState('')
  const [tableAudio, setTableAudio] = useState<import('../../lib/storyforge-mcp/ttrpg-audio').AudioConsent>({})
  const [visualInspectionConfirmed, setVisualInspectionConfirmed] = useState(false)
  const [playtestConfirmed, setPlaytestConfirmed] = useState(false)
  const [playtestParticipant, setPlaytestParticipant] = useState('')
  const [playtestDraft, setPlaytestDraft] = useState(createTextAdventurePlaytestAssessmentDraft)
  const productPlaytest = approval.productPlaytest
  const playtestAttestation = productPlaytest && {
    confirmed: playtestConfirmed, participantLabel: playtestParticipant,
    assessment: prepareTextAdventurePlaytestAssessment(playtestDraft),
  }
  const [avgRights, setAvgRights] = useState({ declaration: '', providerInputAllowed: false, derivativeUseAllowed: false })
  const avgFamily = approval.avgAuthoring?.imageDraft?.kind === 'family'
  const avgReference = approval.avgAuthoring?.referenceImage
  const [avgReferenceHash, setAvgReferenceHash] = useState<string>()
  const [avgAuditionReady, setAvgAuditionReady] = useState(false)
  const [avgRecoveryViewed, setAvgRecoveryViewed] = useState<ReadonlySet<string>>(() => new Set())
  const avgRecovery = approval.avgAuthoring?.mediaRecovery
  const avgRecoveryPending = avgRecovery?.items.some(item => item.retained && !avgRecoveryViewed.has(`${item.kind}:${item.requirementKey}`)) === true
  const [chatImagesViewed, setChatImagesViewed] = useState<ReadonlySet<string>>(() => new Set())
  const [referenceRightsConfirmed, setReferenceRightsConfirmed] = useState(false)
  const [selectedBackups, setSelectedBackups] = useState<string[]>([])
  const [communityRightsConfirmed, setCommunityRightsConfirmed] = useState(false)
  const [experimentEnabled, setExperimentEnabled] = useState(false)
  const [feedbackFollowupConfirmed, setFeedbackFollowupConfirmed] = useState(false)
  const [characterReferencesConfirmed, setCharacterReferencesConfirmed] = useState(false)
  const otherCharacterWorkReferences = approval.character?.otherWorkReferences
  const [openWorldFeedbackDraft, setOpenWorldFeedbackDraft] = useState<TextOpenWorldExperienceFeedbackDraftV1>({
    category: 'narrative', note: '', sourceTextExcluded: false,
  })
  const feedbackImages = approval.feedbackImages ?? []
  const editorFormat = approval.liveEditor?.format
  const editorInsertion = approval.liveEditor?.insertion
  const editorPosition = approval.liveEditor?.position
  const chapterContext = approval.liveEditor?.context
  const [extensionToolToken, setExtensionToolToken] = useState('')
  const [githubConnectionDraft, setGitHubConnectionDraft] = useState<McpGitHubConnectionDraft>({ token: '', rememberOnDevice: false })
  const cloudBackupChange = approval.cloudBackupControl?.change
  const connectingGitHub = cloudBackupChange?.kind === 'connect'
  const connectionEdit = approval.modelSettings?.kind === 'connection-edit' ? approval.modelSettings : undefined
  const [modelConnectionDraft, setModelConnectionDraft] = useState<McpModelConnectionDraft | undefined>(() => connectionEdit
    ? { ...connectionEdit.initial, credential: 'keep', apiKey: '' } : undefined)
  const [creatorAcknowledgements, setCreatorAcknowledgements] = useState<TextOpenWorldCreatorBriefAcknowledgementsV1>({
    sourceIdentityReviewed: false, productBoundaryReviewed: false, unresolvedItemsClosed: false, directPublishWorkflowReviewed: false,
  })
  const [creatorBudgetReview, setCreatorBudgetReview] = useState<TextOpenWorldCreatorPreflightAcknowledgementV1>({
    credentialPolicyReviewed: false, providerAndModelReviewed: false, priceAndBudgetReviewed: false, mediaCostBoundaryReviewed: false,
  })
  const [creatorPublication, setCreatorPublication] = useState<TextOpenWorldCreatorPublicationAcknowledgementV1>({
    sourceAndRightsReviewed: false, buildAndQualityReviewed: false, immutableReleaseReviewed: false, publishNow: false,
  })
  const [creatorQualityChecks, setCreatorQualityChecks] = useState<McpCreatorQualityChecks>({})
  const [reviewImagesViewed, setReviewImagesViewed] = useState<ReadonlySet<string>>(() => new Set())
  const [creatorMediaReview, setCreatorMediaReview] = useState<McpCreatorMediaAcknowledgement>({
    completeBundle: false, rightsAndProvenance: false, costAndProvider: false, oldBuildImmutable: false,
  })
  const [creatorRepairAcknowledged, setCreatorRepairAcknowledged] = useState(false)
  const [creatorWarnings, setCreatorWarnings] = useState<string[]>([])
  const [creatorPossibleCharge, setCreatorPossibleCharge] = useState(false)
  const navigate = useNavigate()
  const { lang } = useTranslation()
  const zh = lang === 'zh-CN'
  const characterAffectedLabel = approval.name === 'storyforge_character_relation_remove'
    ? (zh ? '将标为来源已移除的引用' : 'References whose source will be marked as removed')
    : (zh ? '受影响的原生记录' : 'Affected native records')
  const chatPictures = approval.chatBuild?.pictures
  const chatPicturesComplete = !!chatPictures?.length && chatPictures.every(image => chatImagesViewed.has(image.asset.assetKey))
  const chapterExtraction = approval.inventoryExtraction ?? approval.storyTimelineExtraction
  const creatorRelease = approval.openWorldCreator?.publication
  const creatorQuality = approval.openWorldCreator?.quality
  const creatorVisual = approval.openWorldCreator?.visual
  const adventureVisual = approval.adventureVisual
  const creatorMedia = approval.openWorldCreator?.media
  const creatorRebuild = approval.openWorldCreator?.rebuild
  const creatorEdit = approval.openWorldCreator?.editControl
  const creatorResume = approval.openWorldCreator?.pausedResume
  const creatorEditComplete = !creatorEdit || creatorEdit.warnings.every(warning => creatorWarnings.includes(warning.code))
    && (creatorEdit.decision.kind !== 'abandon-unknown' || creatorPossibleCharge)
  const creatorEditLabels = {
    revise: zh ? '修订候选' : 'Revise the candidate', confirm: zh ? '确认修改意图' : 'Confirm the edit intent',
    reject: zh ? '拒绝候选' : 'Reject the candidate', resume: zh ? '续接原任务' : 'Resume the original Run',
    'cancel-intake': zh ? '取消未派发任务' : 'Cancel the undispatched Run',
    'abandon-unknown': zh ? '放弃结果未知的请求' : 'Abandon the request with an unknown outcome',
  }
  const creatorImagesComplete = creatorVisual?.assets.every(asset => reviewImagesViewed.has(asset.artifactKey)) ?? false
  const adventureImagesComplete = adventureVisual?.assets.every(asset => reviewImagesViewed.has(asset.assetKey)) ?? false
  const qualityCheckLabels: Record<keyof McpCreatorQualityChecks, string> = {
    sourceTextExcluded: zh ? '我确认问题报告没有引用来源原文' : 'I verified the report excludes original source text',
    acceptAdvisoryRisk: zh ? '我接受此非阻断问题的风险' : 'I accept the risk for this advisory issue',
    narrativeAndGuidanceReviewed: zh ? '我已检查叙事与玩家引导' : 'I reviewed narrative and player guidance',
    regionalAndQuestVarietyReviewed: zh ? '我已检查地区与任务差异' : 'I reviewed regional and quest variety',
    dialogueAndKnowledgeReviewed: zh ? '我已检查对话与知识边界' : 'I reviewed dialogue and knowledge boundaries',
    mediaAndAccessibilityReviewed: zh ? '我已检查媒资与无障碍体验' : 'I reviewed media and accessibility',
    issueListComplete: zh ? '我已提交所有发现的问题' : 'I reported all observed issues',
    refreshedAndRecovered: zh ? '我已刷新并验证存档恢复' : 'I verified recovery after refreshing',
    guidanceWasUnderstandable: zh ? '我确认试玩引导清楚' : 'I verified that play guidance was understandable',
    narrativeExperienceReviewed: zh ? '我已检查叙事体验' : 'I reviewed the narrative experience',
    mediaAndFallbacksReviewed: zh ? '我已检查媒资和回退表现' : 'I reviewed media and fallback behavior',
    allObservedProblemsReported: zh ? '我已记录试玩遇到的问题' : 'I reported every problem found during play',
    personallyPlayedAllRoutes: zh ? '我亲手完成了所选路线' : 'I personally played every selected route',
    noAutomationOrModelProxy: zh ? '我亲自完成了本次试玩或核验，没有让脚本、测试样本或模型代替我判断。' : 'I completed the playtest or verification myself. No script, test fixture or model made the judgment for me.',
    freeInputActuallyTested: zh ? '我实际测试了自由输入' : 'I tested free input during play',
    reviewCalibration: zh ? '我确认本次独立质量校准' : 'I authorize this independent quality calibration',
    repairedBehaviorRetested: zh ? '我已复测修复后的行为' : 'I retested the repaired behavior',
    oldVersionStillAvailable: zh ? '我已验证旧版本仍可使用' : 'I verified the old release is still available',
    savePolicyActuallyVerified: zh ? '我已验证所选存档策略' : 'I verified the selected save policy',
  }
  const qualityChangeLabels = {
    'report-issue': zh ? '提交问题' : 'File a problem report',
    'waive-advisory': zh ? '接受非阻断风险' : 'Accept advisory risk',
    finalize: zh ? '冻结发布质量结论' : 'Finalize release quality',
    graybox: zh ? '冻结隔离灰盒试玩' : 'Record the isolated graybox playtest',
    'full-playtest': zh ? '冻结真人完整试玩' : 'Record the full human playtest',
    calibrate: zh ? '独立质量校准' : 'Independent quality calibration',
    'verify-update': zh ? '冻结修复版更新验证' : 'Record the repair release update verification',
  }
  useEffect(() => { if (dialog.current && !dialog.current.open) dialog.current.showModal() }, [])
  const importingBackup = approval.name === 'storyforge_project_import_backup'
  const importingBackupFolder = approval.name === 'storyforge_project_import_backup_folder'
  const backupFolder = approval.backupFolder
  const recoveringPackage = approval.name === 'storyforge_project_import_workspace_package'
  const appending = approval.name === 'storyforge_work_append_original'
  const attachingSource = approval.name === 'storyforge_world_source_attach'
  const choosingWorldPackage = approval.name === 'storyforge_project_import_world_package' || attachingSource
  const importingOriginal = approval.name === 'storyforge_project_import_original' || appending
  const choosingAtlasReference = approval.name === 'storyforge_world_map_reference_import'
  const choosingAtlasPaint = approval.name === 'storyforge_world_map_paint_import'
  const choosingDocument = approval.name === 'storyforge_document_import_prepare'
  const archivingDocument = approval.file?.kind === 'document' && approval.file.preview.textLayer === 'empty'
  const restoringDocumentOriginal = approval.name === 'storyforge_document_import_original_restore'
  const choosingReferenceSource = approval.name === 'storyforge_document_reference_analysis_prepare'
  const choosingComicMedia = approval.name === 'storyforge_comic_media_upload'
  const choosingMotionMedia = approval.name === 'storyforge_motion_media_upload'
  const choosingMotionNovel = approval.name === 'storyforge_workspace_create_motion_drama_from_file'
  const choosingAdventurePackage = approval.name === 'storyforge_adventure_package_import'
  const choosingAvgMedia = approval.name === 'storyforge_avg_authoring_media_import'
  const choosingChatCard = approval.name === 'storyforge_chat_authoring_card_import'
  const choosingChatExperience = approval.name === 'storyforge_chat_experience_import'
  const choosingCreatorMedia = approval.name === 'storyforge_open_world_creator_media_stage'
  const choosingCover = approval.name === 'storyforge_work_cover_upload'
  const choosingWorkshopPackage = approval.name === 'storyforge_workshop_install_file'
  const restoringFolder = approval.name === 'storyforge_project_import_folder'
  const choosingFolder = approval.name === 'storyforge_project_folder_bind' || restoringFolder
  const adventureReplacement = approval.adventureAuthorReview?.replacementRights
  const filePicker = approval.pastedImport ? undefined
    : approval.importedAdaptation?.mode === 'file' ? FILE_CHOOSERS['adaptation-original']
    : adventureReplacement ? FILE_CHOOSERS['adventure-media-replacement']
    : approval.selectAdventureContentRevisionFile ? FILE_CHOOSERS['adventure-content-revision']
    : choosingChatExperience ? FILE_CHOOSERS['chat-experience']
    : choosingChatCard ? FILE_CHOOSERS['chat-card']
    : choosingCreatorMedia ? FILE_CHOOSERS['creator-media']
    : choosingAvgMedia ? FILE_CHOOSERS['avg-author-media']
    : choosingAdventurePackage ? FILE_CHOOSERS['adventure-package']
    : choosingMotionNovel ? FILE_CHOOSERS['motion-novel']
    : choosingMotionMedia ? FILE_CHOOSERS['motion-media']
    : choosingWorkshopPackage ? FILE_CHOOSERS['workshop-package']
    : choosingCover ? FILE_CHOOSERS['work-cover']
    : choosingComicMedia ? FILE_CHOOSERS['comic-media']
    : importingBackup ? FILE_CHOOSERS['backup']
    : recoveringPackage ? FILE_CHOOSERS['workspace-package']
    : importingOriginal ? FILE_CHOOSERS['original']
    : choosingWorldPackage ? FILE_CHOOSERS['world-package']
    : choosingAtlasReference ? FILE_CHOOSERS['atlas-reference']
    : choosingDocument || restoringDocumentOriginal ? FILE_CHOOSERS['document']
    : choosingReferenceSource ? FILE_CHOOSERS['reference-source']
    : choosingAtlasPaint ? FILE_CHOOSERS['atlas-paint'] : undefined
  const title = zh ? APPROVAL_TITLES[approval.name] : approval.title
  const productionReview = approval.screenplay ?? approval.comic ?? approval.motion
  const adventureRevision = approval.adventureContentRevision ?? (approval.file?.kind === 'adventure-content-revision' ? approval.file.preview : undefined)
  const withdraw = () => { void app.cancel(approval.operationId).catch(() => setError(zh ? '操作已不可用。' : 'The operation is unavailable.')) }
  return <dialog
    ref={dialog}
    onCancel={event => { event.preventDefault(); withdraw() }}
    aria-label={zh ? 'StoryForge MCP 操作确认' : 'StoryForge MCP approval'}
    className="w-[min(92vw,36rem)] rounded-xl border border-border bg-bg-surface p-6 text-text-primary shadow-xl backdrop:bg-black/50"
  >
    <h2 className="text-lg font-semibold">{title}</h2>
    {approval.target && <p className="mt-2 break-words text-sm text-text-secondary">{approval.target}</p>}
    {approval.libraryOpen?.destination === 'versions' && <p className="mt-2 text-sm">{zh ? '打开版本页' : 'Open versions page'}</p>}
    {approval.libraryOpen?.activeWorkTitle && <p className="mt-2 break-words text-sm">{zh ? '当前活动作品' : 'Active work'} · {approval.libraryOpen.activeWorkTitle}</p>}
    {approval.folderChapterDeletion && <div className="mt-2 max-h-60 space-y-2 overflow-auto break-words text-sm">
      <p>{approval.folderChapterDeletion.resuming
        ? (zh ? '章节删除已保存。本次核对原回收副本，并完成目录同步。' : 'The chapter deletion was saved. Review the original archive and finish syncing this directory.')
        : (zh ? '确认后先保存下列章节的回收副本，再执行应用的章节删除与目录同步。' : 'StoryForge saves trash copies of these chapters before applying its native chapter deletion and syncing the directory.')}</p>
      <ul>{approval.folderChapterDeletion.chapters.map(chapter => <li key={chapter.relativePath} className="mt-1">
        <span className="font-medium">{chapter.workTitle} · {chapter.title}</span><br />
        <span className="text-text-muted">{chapter.relativePath}</span>
      </li>)}</ul>
      {!!approval.folderChapterDeletion.syncPaths.length && <details>
        <summary>{zh ? '一并核对和同步的其他文件' : 'Other files to verify and sync'}</summary>
        <ul>{approval.folderChapterDeletion.syncPaths.map(path => <li key={path}>{path}</li>)}</ul>
      </details>}
    </div>}
    {approval.folderReviewPaths && <div className="mt-2 max-h-48 overflow-auto break-words text-sm">
      <p>{zh ? '本次涉及的文档数' : 'Documents in this review'} · {approval.folderReviewPaths.length}</p>
      <ul>{approval.folderReviewPaths.map(path => <li key={path}>{path}</li>)}</ul>
      {approval.folderProposedText && <details>
        <summary>{zh ? '文件拟写入的字段' : 'Fields proposed by the files'}</summary>
        <pre className="whitespace-pre-wrap">{approval.folderProposedText}</pre>
      </details>}
    </div>}
    {approval.folderBinding && <div className="mt-2 space-y-2 break-words text-sm">
      {approval.folderBinding.currentName !== undefined && <p>{zh ? '当前目录' : 'Current directory'} · {approval.folderBinding.currentName}</p>}
      {approval.folderBinding.permissionMode && <p>{approval.folderBinding.permissionMode === 'read'
        ? (zh ? '本次申请读取权限' : 'Request read access')
        : (zh ? '本次申请读写权限' : 'Request read and write access')}</p>}
      {choosingFolder && (isFSASupported()
        ? <button type="button" className="lf-action" disabled={reading} onClick={() => {
          setReading(true)
          setError('')
          void pickFolder({ id: restoringFolder ? 'storyforge-workspace-recovery' : 'storyforge-project-location' }).then(async selected => {
            if (!selected) return
            if (!await ensureFolderPermission(selected, !restoringFolder)) throw new Error(zh ? '未获得此文件夹的访问权限。' : 'Access to this folder was not granted.')
            await app.selectFolderBinding(approval.operationId, selected)
          }).catch(reason => setError(reason instanceof Error ? reason.message : String(reason))).finally(() => setReading(false))
        }}>{zh ? '选择 MCP 工作区文件夹' : 'Choose the MCP workspace folder'}</button>
        : <p>{zh ? '当前浏览器可以通过工作区包管理备份。' : 'This browser can manage backups through workspace packages.'}</p>)}
      {approval.folderBinding.selectedName !== undefined && <p>{zh ? '选定目录' : 'Selected directory'} · {approval.folderBinding.selectedName}</p>}
    </div>}
    {approval.folderRestore && <div className="mt-2 space-y-1 break-words text-sm">
      <p>{approval.folderRestore.projectName} · {approval.folderRestore.fileCount} {zh ? '个已核对文件' : 'verified files'}</p>
      <p className="break-all">{zh ? '原工作区' : 'Original workspace'} · <code>{approval.folderRestore.workspaceUid}</code></p>
      {approval.folderRestore.resumePhase === 'directory-binding' && <p role="status">{zh
        ? '浏览器项目已恢复。确认后完成原目录绑定。' : 'The browser workspace was restored. Confirm to finish binding the original directory.'}</p>}
      {approval.folderRestore.resumePhase === 'restoring-database' && <p role="status">{zh
        ? '从上次核对的原目录继续恢复浏览器项目。' : 'Continue restoring the browser workspace from the previously reviewed directory.'}</p>}
      {approval.folderRestore.alreadyExists && !approval.folderRestore.resumePhase && <p role="status">{zh ? '此工作区已存在，可从原生作品库打开。' : 'This workspace is already available in the native library.'}</p>}
    </div>}
    {importingBackupFolder && <div className="mt-2 space-y-2 break-words text-sm">
      {isFSASupported() && <button type="button" className="lf-action" disabled={reading} onClick={() => {
        setReading(true)
        setError('')
        void pickFolder({ id: 'storyforge-json-backup-import', mode: 'read' }).then(async selected => {
          if (!selected) return
          if (!await ensureFolderPermission(selected, false)) {
            throw new Error(zh ? '未获得此文件夹的读取权限。' : 'Read access to this folder was not granted.')
          }
          setSelectedBackups([])
          await app.selectBackupFolder(approval.operationId, selected)
        }).catch(reason => setError(reason instanceof Error ? reason.message : String(reason))).finally(() => setReading(false))
      }}>{zh ? '选择备份文件夹' : 'Choose backup folder'}</button>}
      {backupFolder && <>
        <p>{zh ? '选定目录' : 'Selected directory'} · {backupFolder.directory}</p>
        <p>{backupFolder.resuming
          ? (zh ? '这里只显示原审批中尚未导入且内容仍一致的备份。' : 'Only the unchanged backups still pending in the original approval are shown.')
          : (zh ? '勾选要导入的备份。每份备份会创建一个独立工作区。' : 'Select the backups to import. Each creates an independent workspace.')}</p>
        {!!backupFolder.skipped && <p>{zh ? '跳过的文件' : 'Skipped files'} · {backupFolder.skipped}</p>}
        {backupFolder.entries.length ? <ul className="max-h-60 space-y-2 overflow-auto">
          {backupFolder.entries.map(entry => <li key={entry.fileName}>
            <label className="flex items-start gap-2">
              <input type="checkbox" checked={selectedBackups.includes(entry.fileName)} disabled={reading} onChange={event => {
                const checked = event.currentTarget.checked
                setSelectedBackups(files => checked ? [...files, entry.fileName] : files.filter(name => name !== entry.fileName))
              }} />
              <span>{entry.fileName} · {entry.projectName}</span>
            </label>
            <details className="ml-5">
              <summary>{zh ? '备份详情' : 'Backup details'}</summary>
              <p>v{entry.version} · {entry.recordCount.toLocaleString()} {zh ? '条记录' : 'records'} · {entry.byteSize.toLocaleString()} B</p>
              <code className="break-all">{entry.sourceSha256}</code>
              {entry.warnings.map(warning => <p key={warning}>{warning}</p>)}
            </details>
          </li>)}
        </ul> : <p role="status">{zh ? '此目录没有可导入的备份。' : 'This folder has no eligible backups.'}</p>}
      </>}
    </div>}
    {approval.workCoverImage && <img className="mt-2 max-h-48 w-full object-contain" src={approval.workCoverImage}
      alt={zh ? '当前已保存的封面' : 'Current saved cover'} />}
    {approval.coverImageReview && <CoverImageApproval review={approval.coverImageReview} zh={zh} />}
    {approval.shortNovelExpansion && <div className="mt-2 space-y-1 text-sm">
      <p>{zh ? '原作品正文及短篇历史会保留。应用将下载转换前备份，再进入长篇工作台。'
        : 'The existing manuscript and short-fiction history stay with the Work. StoryForge downloads the pre-expansion backup before opening the longform workbench.'}</p>
      <p>{approval.shortNovelExpansion.chapters} {zh ? '章' : 'chapters'} · {zh ? '长篇目标' : 'Longform target'} {approval.shortNovelExpansion.targetWordCount.toLocaleString()} {zh ? '字' : 'words'}</p>
    </div>}
    {approval.workspaceDeletion && <div className="mt-2 space-y-1 break-words text-sm">
      <p>{approval.workspaceDeletion.deleted === 'workspace'
        ? (zh ? '这将删除整个工作区。' : 'This deletes the entire workspace.')
        : (zh ? '这将删除选定作品及其关联记录。' : 'This deletes the selected work and its dependent records.')}</p>
      <p>{zh ? '工作区' : 'Workspace'} · <code>{approval.workspaceDeletion.workspaceUid}</code></p>
      {approval.workspaceDeletion.workCode && <p>{zh ? '作品' : 'Work'} · <code>{approval.workspaceDeletion.workCode}</code></p>}
      <p>{approval.workspaceDeletion.affectedWorks} {zh ? '部作品' : 'works'} · {approval.workspaceDeletion.affectedWorlds} {zh ? '个世界' : 'worlds'}</p>
      {approval.workspaceDeletion.linkedAdaptations.length > 0 && <>
        <p>{zh ? '以下改编及其冻结的来源版本将保留，实时原作链接将解除。'
          : 'These adaptations retain their frozen source versions and lose the live links to the original work.'}</p>
        <ul className="max-h-36 overflow-auto">
          {approval.workspaceDeletion.linkedAdaptations.map(work => <li key={work.workId}>{work.title} · <code>{work.code}</code></li>)}
        </ul>
      </>}
    </div>}
    {approval.worldWorkSelection && <div className="mt-2 space-y-1 break-words text-sm">
      <p>{approval.worldWorkSelection.worldName} · <code>{approval.worldWorkSelection.worldCode}</code></p>
      <p>{zh ? '当前作品' : 'Current work'} · {approval.worldWorkSelection.previousWorkTitle}</p>
      <p>{approval.worldWorkSelection.selection.kind === 'create'
        ? (zh ? '创建并切换到' : 'Create and switch to') : (zh ? '切换到' : 'Switch to')} · {approval.worldWorkSelection.targetTitle}</p>
    </div>}
    {approval.workshop?.kind === 'open' && approval.workshop.enablePreview && <p className="mt-2 text-sm">
      {zh ? '打开前启用创意工坊开发预览。' : 'Enable Workshop development preview before opening it.'}
    </p>}
    {approval.workshop?.kind === 'safe-mode' && <p className="mt-2 text-sm">
      {approval.workshop.reloading ? (zh ? '确认后此窗口会重载。重新授权同一标签页即可查询这次操作。'
        : 'This window reloads after approval. Authorize the same tab again to check this operation.')
        : (zh ? '当前窗口已经是请求的安全模式状态。' : 'This window already uses the requested safe mode setting.')}
    </p>}
    {(approval.workshop?.kind === 'read-catalog' || approval.workshop?.kind === 'install-catalog') &&
      <div className="mt-2 space-y-1 break-words text-sm">
        <p>{zh ? '目录地址' : 'Catalog address'} · <code className="break-all">{approval.workshop.address}</code></p>
        {approval.workshop.kind === 'install-catalog' && <>
          <p>{approval.workshop.pluginId} · v{approval.workshop.version}</p>
          <p>SHA-256 · <code className="break-all">{approval.workshop.digest}</code></p>
          <p>{zh ? '下载校验后的安装包及依赖。启用时需要作者确认。'
            : 'Download the verified package and dependencies. Activation requires author approval.'}</p>
        </>}
      </div>}
    {approval.workshop?.kind === 'uninstall' && <div className="mt-2 space-y-1 break-words text-sm">
      <p>{approval.workshop.package.name} · v{approval.workshop.package.version}</p>
      <p>SHA-256 · <code className="break-all">{approval.workshop.package.digest}</code></p>
      <p>{zh ? '重装相同文件后，可以继续使用项目里的插件数据。'
        : 'Reinstall the same file to use the plugin’s existing project data again.'}</p>
    </div>}
    {approval.extensionChange && <ExtensionChangeApproval review={approval.extensionChange} zh={zh} />}
    {approval.extensionRecord && <ExtensionRecordApproval review={approval.extensionRecord} zh={zh} />}
    {approval.extensionTool && <>
      <ExtensionToolApproval review={approval.extensionTool} zh={zh} />
      {approval.extensionTool.kind !== 'read' && <label className="mt-2 grid gap-1 text-sm">
        {zh ? '工具访问令牌（服务需要时填写，仅供本次连接）' : 'Tool access token (optional, for this connection)'}
        <input type="password" autoComplete="off" spellCheck={false} value={extensionToolToken}
          onChange={event => setExtensionToolToken(event.target.value)} />
      </label>}
    </>}
    {approval.extensionAi && <ExtensionAiApproval review={approval.extensionAi} zh={zh} />}
    {approval.extensionPublication && <ExtensionPublicationApproval review={approval.extensionPublication} zh={zh} />}
    {approval.extensionPublicationRead && <ExtensionPublicationReadApproval review={approval.extensionPublicationRead} zh={zh} />}
    {approval.workshopWorkflow && <div className="mt-2 space-y-1 break-words text-sm">
      <p>{approval.workshopWorkflow.name} · {approval.workshopWorkflow.pluginId} · v{approval.workshopWorkflow.version}</p>
      <p>SHA-256 · <code className="break-all">{approval.workshopWorkflow.packageDigest}</code></p>
      <p>{approval.workshopWorkflow.nodes} {zh ? '个节点' : 'nodes'} · {approval.workshopWorkflow.edges} {zh ? '条连线' : 'connections'}</p>
      <p>{zh ? '确认后可在节点工作台编辑副本，并在那里另行开始运行。'
        : 'After approval, edit the copy in the node workbench and start it there when ready.'}</p>
    </div>}
    {approval.longformDraft && <LongformDraftApproval review={approval.longformDraft} zh={zh} />}
    {approval.longformBook && <LongformDraftApproval review={approval.longformBook} zh={zh} />}
    {approval.longformConversation && <LongformConversationApproval review={approval.longformConversation} zh={zh} />}
    {approval.longformCandidate && <LongformCandidateApproval review={approval.longformCandidate} zh={zh} />}
    {approval.creation && <div className="mt-2 max-h-56 overflow-auto whitespace-pre-wrap break-words text-sm">
      <p>{zh ? CREATE_PRODUCT_NAMES[approval.creation.product] : approval.creation.product}</p>
      {approval.creation.tabletopFormat && <p>{approval.creation.tabletopFormat === 'open'
        ? (zh ? '新建开放跑团（试用）' : 'Create an open campaign (preview)')
        : (zh ? '新建剧本跑团' : 'Create a scripted campaign')}</p>}
      {approval.creation.chatMode && <p>{approval.creation.chatMode === 'story-preview'
        ? (zh ? '单角色故事（技术预览）' : 'Single-character story (technical preview)') : (zh ? '经典角色聊天' : 'Classic character chat')}</p>}
      {approval.creation.targetWordCount != null && <p>{approval.creation.targetWordCount.toLocaleString()} {zh ? '目标字数' : 'target words'}</p>}
      {approval.creation.description && <p>{approval.creation.description}</p>}
    </div>}
    {approval.name === 'storyforge_world_map_generate' && <p className="mt-2 text-sm text-text-secondary">
      {zh ? '应用会使用此工作区当前配置的模型和地图资料，可能产生模型费用。生成结果会保留为待采纳的候选。'
        : 'This uses the workspace’s configured model and map sources and may incur model charges. The output awaits adoption.'}
    </p>}
    {approval.name === 'storyforge_short_novel_candidate_generate' && <p className="mt-2 text-sm text-text-secondary">
      {zh ? '应用会使用所列模型读取已保存的短篇资料，可能产生模型费用。生成的候选等待作者采纳。'
        : 'The listed model will receive saved short-novel material and may incur model charges. The result awaits author adoption.'}
    </p>}
    {approval.name === 'storyforge_worldview_field_generate' && <p className="mt-2 text-sm text-text-secondary">
      {zh ? '应用会将当前长篇的已保存设定交给所列模型。生成和按篇幅要求的修订可能产生模型费用，结果等待作者采纳。'
        : 'The listed model receives the novel’s saved settings. Generation and native length revisions may incur model charges. The result awaits adoption.'}
    </p>}
    {approval.chunkedOutline && <div className="mt-2 max-h-72 space-y-2 overflow-auto break-words text-sm">
      <p>{approval.chunkedOutline.volume} · {zh ? `${approval.chunkedOutline.chapters} 章 · 已完成 ${approval.chunkedOutline.completedBlocks}/${approval.chunkedOutline.blockCount} 块`
        : `${approval.chunkedOutline.chapters} chapters · ${approval.chunkedOutline.completedBlocks}/${approval.chunkedOutline.blockCount} blocks complete`}</p>
      <p>{({
        start: zh ? '生成首块剧情走向' : 'Generate the first story direction',
        direction: zh ? '披露所选走向的原答' : 'Disclose the selected direction response',
        response: zh ? '披露所选块的章纲模型原答' : 'Disclose the selected block response',
        candidate: zh ? '披露截至所选块的累积章纲' : 'Disclose the candidate through the selected block',
        choose: zh ? '选定此走向并生成本块章纲' : 'Select this direction and generate its chapter outlines',
        favorite: approval.chunkedOutline.favorite ? (zh ? '收藏此剧情走向' : 'Favorite this direction') : (zh ? '取消收藏此剧情走向' : 'Unfavorite this direction'),
        regenerate: zh ? '为当前块生成一个备选走向' : 'Generate another direction for the current block',
        resume: zh ? '继续原精细章纲会话' : 'Continue the original fine-grained outline session',
        stop: zh ? '停止当前模型请求并保留进度' : 'Stop the current request and keep saved progress',
        adopt: zh ? '确认将完整章纲写入所示卷' : 'Adopt the complete outline into this volume',
        dismiss: zh ? '关闭本次会话并保留历史' : 'Close the session and keep its history',
      })[approval.chunkedOutline.action]}</p>
      {approval.chunkedOutline.wordsPerChapter && <p>{zh ? `每章约 ${approval.chunkedOutline.wordsPerChapter} 字` : `Target ${approval.chunkedOutline.wordsPerChapter} words per chapter`}
        {approval.chunkedOutline.narrativeEngine && (zh ? ' · 启用五轨叙事引擎' : ' · Five-track narrative engine enabled')}</p>}
      {approval.chunkedOutline.instruction && <p className="whitespace-pre-wrap">{approval.chunkedOutline.instruction}</p>}
      {approval.chunkedOutline.content && <pre className="whitespace-pre-wrap">{approval.chunkedOutline.content}</pre>}
    </div>}
    {approval.sceneOutlineBatch && <div className="mt-2 max-h-72 space-y-2 overflow-auto break-words text-sm">
      <p>{(zh ? { start: '逐章生成并等待确认', candidate: '披露当前候选', response: '披露模型原答',
        adopt: '采纳此章的细纲', reject: '拒绝此章候选并暂停批次', stop: '停止当前批次' } : {
        start: 'Generate and review one chapter at a time', candidate: 'Disclose the candidate', response: 'Disclose the original model response',
        adopt: 'Adopt this chapter’s outline', reject: 'Reject this candidate and pause the batch', stop: 'Stop the current batch',
      })[approval.sceneOutlineBatch.action]}</p>
      <ul className="space-y-1">{approval.sceneOutlineBatch.chapters.map(chapter => <li key={chapter.nodeId}>
        {chapter.title || `#${chapter.nodeId}`}{chapter.hasOutline && (zh ? ' · 已有细纲，本次跳过' : ' · Existing outline, skipped')}
      </li>)}</ul>
      {approval.sceneOutlineBatch.candidate && <pre className="whitespace-pre-wrap">{approval.sceneOutlineBatch.candidate}</pre>}
    </div>}
    {approval.sceneGeneration && <div className="mt-2 max-h-72 space-y-2 overflow-auto whitespace-pre-wrap break-words text-sm">
      <p>{approval.sceneGeneration.mode === 'scenes' ? (zh ? '拆分场景' : 'Split into scenes') : (zh ? '完善场景细纲' : 'Enhance scene outline')}</p>
      {approval.model && <p>{zh ? '所列模型会接收该章已保存的创作资料，可能产生费用。结果等待作者采纳。'
        : 'The listed model receives saved material for this chapter and may incur charges. The result awaits adoption.'}</p>}
      {approval.sceneGeneration.summary && <pre className="whitespace-pre-wrap">{approval.sceneGeneration.summary}</pre>}
      {approval.sceneGeneration.decision && <p>{approval.sceneGeneration.decision === 'adopt' ? (zh ? '采纳此候选' : 'Adopt this candidate') : (zh ? '拒绝此候选' : 'Reject this candidate')}</p>}
      {approval.sceneGeneration.draft && <div>
        {approval.sceneGeneration.revisedDraft && <p>{zh ? '当前候选' : 'Current candidate'}</p>}
        <pre className="whitespace-pre-wrap">{approval.sceneGeneration.draft}</pre>
      </div>}
      {approval.sceneGeneration.revisedDraft && <div><p>{zh ? '拟保存候选' : 'Proposed candidate'}</p>
        <pre className="whitespace-pre-wrap">{approval.sceneGeneration.revisedDraft}</pre>
      </div>}
    </div>}
    {approval.characterDriven && <div className="mt-2 max-h-72 space-y-2 overflow-auto break-words text-sm">
      <p className="font-medium">{(zh ? {
        read: '披露方案', create: '创建方案', copy: '复制为新版本', rename: '重命名方案', 'set-active': '设置当前作品的活动方案',
        'set-note': '保存作者要求', 'add-character': '加入角色', 'fill-arc': '从原档案预填弧光', 'remove-arc': '移除弧光',
        'set-arc': '编辑角色弧光', 'remove-plan': '删除原方案', 'adopt-volumes': '将选中卷章写入原大纲',
        generate: '为原方案生成卷章候选', 'candidate-read': '披露角色驱动候选', 'response-read': '披露角色驱动模型原答',
        'revise-candidate': '修订角色驱动候选', 'adopt-candidate': '采纳候选到原方案', 'reject-candidate': '拒绝角色驱动候选',
        'analyze-revision': '分析角色变更对故事的影响', 'read-revision': '披露原生角色变更分析', 'copy-revision': '复制原生角色重规划方案',
        'apply-revision': '应用选中的未写章纲修改', 'reject-revision': '拒绝角色变更候选',
      } : {
        read: 'Disclose the plan', create: 'Create a plan', copy: 'Copy as a new version', rename: 'Rename the plan', 'set-active': 'Set the active plan in this Work',
        'set-note': 'Save the author’s notes', 'add-character': 'Add the character', 'fill-arc': 'Fill the arc from the original character', 'remove-arc': 'Remove the arc',
        'set-arc': 'Edit the character arc', 'remove-plan': 'Delete the original plan', 'adopt-volumes': 'Write the selected volumes to the original outline',
        generate: 'Generate volumes and chapters for the saved plan', 'candidate-read': 'Disclose the character-driven candidate',
        'response-read': 'Disclose the original model response', 'revise-candidate': 'Revise the character-driven candidate',
        'adopt-candidate': 'Adopt the candidate into the original plan', 'reject-candidate': 'Reject the character-driven candidate',
        'analyze-revision': 'Analyze how a character change affects the story', 'read-revision': 'Disclose the native character-revision analysis',
        'copy-revision': 'Copy the native character-revision plan',
        'apply-revision': 'Apply the selected unwritten outline changes', 'reject-revision': 'Reject the character-revision candidate',
      })[approval.characterDriven.action]}{approval.characterDriven.title && ' · ' + approval.characterDriven.title}</p>
      {approval.characterDriven.affected && <ul aria-label={zh ? '受影响的方案引用' : 'Affected plan references'}>
        {approval.characterDriven.affected.map(ref => <li key={`${ref.id}:${ref.title}`}>{ref.title} · #{ref.id}</li>)}
      </ul>}
      {approval.characterDriven.before && <div><p>{zh ? '原记录' : 'Original record'}</p>
        <pre className="whitespace-pre-wrap">{JSON.stringify(approval.characterDriven.before, null, 2)}</pre></div>}
      {approval.characterDriven.after && <div><p>{zh ? '拟保存内容' : 'Proposed content'}</p>
        <pre className="whitespace-pre-wrap">{JSON.stringify(approval.characterDriven.after, null, 2)}</pre></div>}
      {approval.characterDriven.originalText !== undefined && <div><p>{zh ? '原文' : 'Original text'}</p>
        <pre className="whitespace-pre-wrap">{approval.characterDriven.originalText}</pre></div>}
      {approval.characterDriven.proposedText !== undefined && <div><p>{zh ? '作者要求或修订' : 'Author instruction or revision'}</p>
        <pre className="whitespace-pre-wrap">{approval.characterDriven.proposedText}</pre></div>}
    </div>}
    {approval.character && <div className="mt-2 max-h-72 space-y-2 overflow-auto break-words text-sm">
      <p className="font-medium">{approval.character.label}</p>
      {approval.character.before && <div><p>{zh ? '已保存字段' : 'Saved fields'}</p>
        <pre className="whitespace-pre-wrap">{JSON.stringify(approval.character.before, null, 2)}</pre></div>}
      {approval.character.after && <div><p>{zh ? '拟保存字段' : 'Proposed fields'}</p>
        <pre className="whitespace-pre-wrap">{JSON.stringify(approval.character.after, null, 2)}</pre></div>}
      {approval.character.originalText !== undefined && <div><p>{zh ? '原文' : 'Original text'}</p>
        <pre className="whitespace-pre-wrap">{approval.character.originalText}</pre></div>}
      {!!approval.character.links?.length && <ul>{approval.character.links.map(link =>
        <li key={link.field}>{link.field} · #{link.id} · {link.title}</li>)}</ul>}
      {approval.character.affected && <div>
        <p>{characterAffectedLabel} · {approval.character.affected.length}</p>
        <CharacterReferenceList records={approval.character.affected} zh={zh} />
      </div>}
      {otherCharacterWorkReferences && <section aria-label={zh ? '受影响的其他作品' : 'Other affected works'}>
        <p className="font-medium">{zh ? '同一世界中受影响的其他作品' : 'Other affected works in this World'}</p>
        {otherCharacterWorkReferences.map(work => <div key={work.workId}>
          <p>{work.title} · #{work.workId}</p>
          <CharacterReferenceList records={work.affected} zh={zh} />
        </div>)}
      </section>}
    </div>}
    {approval.storyArc && <div className="mt-2 max-h-72 space-y-2 overflow-auto break-words text-sm">
      <p className="font-medium">{approval.storyArc.label}</p>
      {approval.storyArc.worldGroup && <p>{zh ? '所属世界分组' : 'World group'} · {approval.storyArc.worldGroup}</p>}
      {approval.storyArc.generation && <div>
        <p>{zh ? '生成操作' : 'Generation action'} · {approval.storyArc.generation.operation}{approval.storyArc.generation.stage && ' · ' + approval.storyArc.generation.stage}</p>
        <pre className="whitespace-pre-wrap">{approval.storyArc.generation.instruction}</pre>
      </div>}
      {approval.storyArc.decision && <p>{approval.storyArc.decision === 'adopt' ? (zh ? '采纳当前候选' : 'Adopt the current candidate') : (zh ? '拒绝当前候选' : 'Reject the current candidate')}</p>}
      {approval.storyArc.draft !== undefined && <div><p>{zh ? '当前候选' : 'Current candidate'}</p>
        <pre className="whitespace-pre-wrap">{approval.storyArc.draft}</pre></div>}
      {approval.storyArc.revisedDraft !== undefined && <div><p>{zh ? '拟保存候选' : 'Proposed current candidate'}</p>
        <pre className="whitespace-pre-wrap">{approval.storyArc.revisedDraft}</pre></div>}
      {approval.storyArc.before && <div><p>{zh ? '已保存内容' : 'Saved content'}</p>
        <pre className="whitespace-pre-wrap">{JSON.stringify(approval.storyArc.before, null, 2)}</pre></div>}
      {approval.storyArc.malformedStageJson !== undefined && <div><p>{zh ? '待修复的原始阶段数据' : 'Original stage data to repair'}</p>
        <pre className="whitespace-pre-wrap">{approval.storyArc.malformedStageJson}</pre></div>}
      {approval.storyArc.after && <div><p>{zh ? '拟保存内容' : 'Proposed content'}</p>
        <pre className="whitespace-pre-wrap">{JSON.stringify(approval.storyArc.after, null, 2)}</pre></div>}
      {approval.storyArc.removeProgressStage && <p>{zh ? '保存时清除原进度的当前阶段引用。' : 'Saving clears the current stage reference from native progress.'}</p>}
      {approval.storyArc.affected && <div>
        <p>{zh ? '将随故事线变更的原生记录' : 'Native records affected by this removal'} · {approval.storyArc.affected.length}</p>
        <ul>{approval.storyArc.affected.map(item => <li key={`${item.table}:${item.id}`}>
          {item.action === 'delete' ? (zh ? '删除' : 'Delete') : (zh ? '断开引用' : 'Detach')} · {item.table} #{item.id} · {item.title}
        </li>)}</ul>
      </div>}
    </div>}
    {approval.nodeFlow && <div className="mt-2 max-h-72 space-y-2 overflow-auto break-words text-sm">
      <p className="font-medium">{approval.nodeFlow.label}</p>
      {approval.nodeFlow.action && <p>{zh ? '动作' : 'Action'} · {approval.nodeFlow.action}</p>}
      {approval.nodeFlow.group && <p>{zh ? '所属世界分组' : 'World group'} · {approval.nodeFlow.group}</p>}
      {!!approval.nodeFlow.models?.length && <ul>{approval.nodeFlow.models.map((entry, index) =>
        <li key={`${entry.node}:${index}`}>{entry.node} · {entry.provider} · {entry.model} · {entry.destination}</li>)}</ul>}
      {approval.nodeFlow.draft !== undefined && <div><p>{zh ? '当前候选' : 'Current candidate'}</p>
        <pre className="whitespace-pre-wrap">{approval.nodeFlow.draft}</pre></div>}
      {approval.nodeFlow.proposedDraft !== undefined && <div><p>{zh ? '拟保存候选' : 'Proposed candidate'}</p>
        <pre className="whitespace-pre-wrap">{approval.nodeFlow.proposedDraft}</pre></div>}
      {approval.nodeFlow.before !== undefined && <div><p>{zh ? '已保存内容' : 'Saved content'}</p>
        <pre className="whitespace-pre-wrap">{JSON.stringify(approval.nodeFlow.before, null, 2)}</pre></div>}
      {approval.nodeFlow.after !== undefined && <div><p>{zh ? '拟保存内容' : 'Proposed content'}</p>
        <pre className="whitespace-pre-wrap">{JSON.stringify(approval.nodeFlow.after, null, 2)}</pre></div>}
      {approval.nodeFlow.affected && <div>
        <p>{zh ? '将随节点图变更的原生记录' : 'Native records affected by this removal'} · {approval.nodeFlow.affected.length}</p>
        <ul>{approval.nodeFlow.affected.map(item => <li key={`${item.table}:${item.id}`}>
          {item.action === 'delete' ? (zh ? '删除' : 'Delete') : (zh ? '断开引用' : 'Detach')} · {item.table} #{item.id} · {item.title}
        </li>)}</ul>
      </div>}
    </div>}
    {approval.storyTimeline && <div className="mt-2 max-h-72 space-y-2 overflow-auto break-words text-sm">
      <p className="font-medium">{approval.storyTimeline.title}</p>
      <p>{approval.storyTimeline.action === 'create' ? (zh ? '新建故事年表事件' : 'Create story timeline event')
        : approval.storyTimeline.action === 'edit' ? (zh ? '保存故事年表事件修改' : 'Save story timeline edits')
          : approval.storyTimeline.action === 'remove' ? (zh ? '删除故事年表事件' : 'Remove story timeline event')
            : (zh ? '披露已保存的故事年表事件' : 'Disclose the saved story timeline event')}</p>
      {approval.storyTimeline.chapter && <p>{zh ? '来源章节' : 'Source chapter'} · {approval.storyTimeline.chapter.title} · #{approval.storyTimeline.chapter.id}</p>}
      {approval.storyTimeline.before && <div><p>{zh ? '已保存内容' : 'Saved content'}</p>
        <pre className="whitespace-pre-wrap">{JSON.stringify(approval.storyTimeline.before, null, 2)}</pre></div>}
      {approval.storyTimeline.after && <div><p>{zh ? '拟保存内容' : 'Proposed content'}</p>
        <pre className="whitespace-pre-wrap">{JSON.stringify(approval.storyTimeline.after, null, 2)}</pre></div>}
      {!!approval.storyTimeline.affected?.length && <ul>{approval.storyTimeline.affected.map(item => <li key={`${item.table}:${item.id}`}>
        {item.title || item.table} · #{item.id} · {item.action === 'delete' ? (zh ? '删除' : 'Remove') : (zh ? '解除引用' : 'Detach')}
      </li>)}</ul>}
    </div>}
    {chapterExtraction && <div className="mt-2 max-h-72 space-y-2 overflow-auto break-words text-sm">
      <p className="font-medium">{chapterExtraction.title}</p>
      {chapterExtraction.modelCalls !== undefined && <p>{zh ? '本次模型调用数' : 'Model calls in this request'} · {chapterExtraction.modelCalls}</p>}
      {chapterExtraction.revision && <p className="break-all">{zh ? '原件版本' : 'Original revision'} · {chapterExtraction.revision}</p>}
      {chapterExtraction.action === 'adopt' && <p>{approval.inventoryExtraction
        ? (zh ? '采纳会替换下列每一章的物品流水。某章没有所选候选时，会清除该章原有流水。'
          : 'Adoption replaces the inventory movements for every chapter below. A chapter with no selected candidates will have its previous movements removed.')
        : (zh ? '采纳会替换下列每一章的年表事件。某章没有所选候选时，会清除该章原有事件。'
          : 'Adoption replaces the timeline events for every chapter below. A chapter with no selected candidates will have its previous events removed.')}</p>}
      {chapterExtraction.action === 'abandon' && <p>{zh
        ? '放弃此次提取，保留已保存的模型原答和正式记录。已发出的模型调用仍可能计费。'
        : 'Abandon this extraction and retain saved model responses and formal records. Model calls already sent may still be billed.'}</p>}
      {chapterExtraction.chapters && <ul className="space-y-1">{chapterExtraction.chapters.map(chapter => <li key={chapter.id}>
        {chapter.title} · #{chapter.id}
        {!!chapter.replaced?.length && <ul className="list-disc pl-5">{chapter.replaced.map((title, index) => <li key={index}>{title}</li>)}</ul>}
      </li>)}</ul>}
      {chapterExtraction.rows && <pre className="whitespace-pre-wrap">{JSON.stringify(chapterExtraction.rows, null, 2)}</pre>}
    </div>}
    <NarrativeReviewDetails approval={approval} zh={zh} />
    {productionReview && <div className="mt-2 max-h-72 space-y-2 overflow-auto whitespace-pre-wrap break-words text-sm">
      <p>{approval.name === 'storyforge_motion_prompt_pack_shot_copy'
        ? (zh ? '写入当前窗口的剪贴板' : 'Copy to this window’s clipboard')
        : productionReview.stage}{productionReview.episodeNumber !== undefined && <> · {zh ? '集号' : 'Episode'} {productionReview.episodeNumber}</>}
        {productionReview.provider && <> · {productionReview.provider}</>}</p>
      {productionReview.providerProfile && <p>{productionReview.providerProfile.label} · {productionReview.providerProfile.id}</p>}
      {productionReview.sourceCount !== undefined && <p>{zh ? '冻结来源单元数' : 'Frozen source units'} · {productionReview.sourceCount}</p>}
      {productionReview.promptVersionHash && <p className="break-all">{zh ? '提示词版本校验值' : 'Prompt version hash'} · {productionReview.promptVersionHash}</p>}
      {approval.model && <p>{zh ? '所列模型将读取下面的冻结来源，可能产生费用。格式有误时，原生流程最多尝试修复一次。'
        : 'The listed model receives the frozen source below and may incur charges. The native workflow may make one format repair attempt.'}</p>}
      {(approval.name === 'storyforge_motion_task_stop_waiting' || approval.name === 'storyforge_comic_task_stop_waiting') && <p>{zh ? '应用将停止等待，并阻止任务继续调用模型。供应方已经收到的请求仍可能返回。'
        : 'StoryForge will stop waiting and prevent any further model calls for this task. A request already sent to the provider may still return.'}</p>}
      {approval.name === 'storyforge_screenplay_task_close' && <p>{zh ? '确认后结束上述任务并保留运行记录。'
        : 'Approval ends this task and keeps its run evidence.'}</p>}
      {approval.name === 'storyforge_comic_task_recover' && <p>{zh ? '确认后恢复已保存的候选，采纳仍需单独确认。'
        : 'Approval restores the saved candidate for a separate adoption decision.'}</p>}
      {productionReview.instruction && <p>{productionReview.instruction}</p>}
      {productionReview.manifestHash && <p className="break-all">{zh ? '冻结来源校验值' : 'Frozen source hash'} · {productionReview.manifestHash}</p>}
      {!!productionReview.sourceUnits?.length && <ul>{productionReview.sourceUnits.map(unit =>
        <li key={unit.key}>{unit.label} · {unit.key}</li>)}</ul>}
      {!!productionReview.targets?.length && <p>{zh ? '本次操作目标' : 'Selected targets'} · {productionReview.targets.join('，')}</p>}
      {productionReview.publication && <div>
        <p>{productionReview.publication.label} · v{productionReview.publication.version}
          {productionReview.publication.sceneCount !== undefined && <> · {productionReview.publication.sceneCount} {zh ? '场' : 'scenes'}</>}
          {productionReview.publication.pageCount !== undefined && <> · {productionReview.publication.pageCount} {zh ? '页' : 'pages'}</>}</p>
        {!!productionReview.publication.warnings.length && <ul>{productionReview.publication.warnings.map(warning => <li key={warning}>{warning}</li>)}</ul>}
      </div>}
      {productionReview.recovery && <p>{zh ? '续验原有作者确认' : 'Resume the original author decision'}</p>}
      {productionReview.decision && <p>{productionReview.decision === 'adopt' ? (zh ? '采纳下列内容' : 'Adopt this content') : (zh ? '拒绝此候选' : 'Reject this candidate')}</p>}
      {productionReview.replaceDownstream && <p className="font-medium">{approval.name === 'storyforge_motion_candidate_decide'
        ? (zh ? '确认后先备份当前项目，再重建本集受影响的场次、分镜、参考帧关联和工具包。' : 'Approval backs up the project and rebuilds the affected scenes, shots, frame links and packs for this episode.')
        : (zh ? '本次确认允许替换受影响的下游规划或场次。' : 'This approval permits replacement of affected downstream planning or scenes.')}</p>}
      {productionReview.image && <ApprovalMediaPreview media={productionReview.image}
        label={approval.name === 'storyforge_comic_media_select'
          ? (zh ? '本次确认所用漫画图片' : 'Comic image selected for this approval')
          : (zh ? '本次确认所用图片' : 'Image selected for this approval')} />}
      {productionReview.imageGeneration && <div>
        <p>{productionReview.imageGeneration.count} {zh ? '张候选' : 'image candidates'} · {productionReview.imageGeneration.width} × {productionReview.imageGeneration.height}</p>
        <p>{zh ? '本次实际发送的参考图' : 'Reference images in this request'} · {productionReview.imageGeneration.sentReferences}</p>
        {productionReview.imageGeneration.regenerate && <p>{zh ? '本次明确发起新请求，可能产生新费用。' : 'This starts a new provider request that can incur charges.'}</p>}
        {productionReview.imageGeneration.warnings.map(warning => <p key={warning} className="font-medium">{warning}</p>)}
      </div>}
      {productionReview.rights && <div>
        <p>{zh ? '作者声明' : 'Author declaration'} · {productionReview.rights.declaration}</p>
        {productionReview.rights.attribution && <p>{zh ? '署名' : 'Attribution'} · {productionReview.rights.attribution}</p>}
        <p>{zh ? '商用及再分发权利' : 'Commercial and redistribution rights'} · {productionReview.rights.commercialUse} / {productionReview.rights.redistribution}</p>
      </div>}
      {productionReview.draft && <pre className="whitespace-pre-wrap">{productionReview.draft}</pre>}
    </div>}
    {approval.model && <p className="mt-2 break-words text-sm">
      {approval.model.model} · {approval.model.provider} · {approval.model.destination} · {approval.mapMode}
    </p>}
    {approval.shortNovel && <div className="mt-2 max-h-56 space-y-1 overflow-auto whitespace-pre-wrap break-words text-sm">
      <p>{zh ? SHORT_NOVEL_STAGES[approval.shortNovel.stage] : approval.shortNovel.stage}</p>
      {approval.shortNovel.runId && <p>{zh ? '原任务' : 'Original task'} · #{approval.shortNovel.runId}</p>}
      {approval.shortNovel.chapterKey && <p>{zh ? '目标章节' : 'Chapter'} · {approval.shortNovel.chapterKey}</p>}
      {approval.shortNovel.issueKey && <p>{zh ? '审校问题' : 'Review issue'} · {approval.shortNovel.issueKey}</p>}
      {approval.shortNovel.authorInstruction && <p>{approval.shortNovel.authorInstruction}</p>}
      {approval.shortNovel.workbenchInput && <details open>
        <summary>{zh ? '将提交模型的工作台草稿和要求' : 'Workbench draft and instructions for the model'}</summary>
        <pre className="whitespace-pre-wrap break-words">{approval.shortNovel.workbenchInput}</pre>
      </details>}
      {approval.shortNovel.sourceHash && <p className="break-all">{zh ? '短篇来源校验' : 'Short novel source hash'} <code>{approval.shortNovel.sourceHash}</code></p>}
      {approval.shortNovel.taskAction && <p className="font-medium">{approval.shortNovel.taskAction === 'close'
        ? (zh ? '结束此任务' : 'Close this task')
        : (zh ? '继续采纳已经确认的内容' : 'Continue adoption of the confirmed content')}</p>}
      {approval.shortNovel.original && <details>
        <summary>{zh ? '原候选' : 'Original candidate'}</summary>
        <pre className="whitespace-pre-wrap break-words">{approval.shortNovel.original}</pre>
      </details>}
      {approval.shortNovel.workingDraft !== undefined && <details open={!approval.shortNovel.proposed}>
        <summary>{zh ? '工作台已保存的修改' : 'Saved workbench edit'}</summary>
        <pre className="whitespace-pre-wrap break-words">{approval.shortNovel.workingDraft ?? (zh ? '没有已保存的修改' : 'No saved edit')}</pre>
      </details>}
      {approval.shortNovel.proposed && <details open>
        <summary>{zh ? '确认后采纳的内容' : 'Content to be adopted'}</summary>
        <pre className="whitespace-pre-wrap break-words">{approval.shortNovel.proposed}</pre>
      </details>}
    </div>}
    {approval.shortNovelAuthoring && <div className="mt-2 space-y-2 text-sm">
      <p className="font-medium">{approval.shortNovelAuthoring.action === 'reopen'
        ? (zh ? '重新打开草稿' : 'Reopen draft')
        : approval.shortNovelAuthoring.action === 'decide-issue'
          ? (zh ? '处理审校问题' : 'Decide review issue')
          : (zh ? SHORT_NOVEL_STAGES[approval.shortNovelAuthoring.stage] : approval.shortNovelAuthoring.stage)}</p>
      <p>{approval.shortNovelAuthoring.action === 'read'
        ? (zh ? '确认后向已授权的客户端发送下方表单内容。' : 'Approval shares the form below with the authorized client.')
        : (zh ? '确认后先保存项目快照，再通过短篇工作台保存修改。' : 'Approval saves a workspace snapshot, then applies the change through the short-novel workbench.')}</p>
      <pre className="max-h-64 overflow-auto whitespace-pre-wrap break-words">{approval.shortNovelAuthoring.detail}</pre>
    </div>}
    {approval.worldview && <div className="mt-2 max-h-56 space-y-1 overflow-auto whitespace-pre-wrap break-words text-sm">
      <p>{[approval.worldview.field, approval.worldview.worldGroupName, approval.worldview.mode].filter(Boolean).join(' · ')}</p>
      {approval.worldview.instruction && <p>{approval.worldview.instruction}</p>}
      {approval.worldview.sourceHash && <p className="break-all">{zh ? '来源校验' : 'Source hash'} <code>{approval.worldview.sourceHash}</code></p>}
      {approval.worldview.authorEdit && <>
        <p>{zh ? '当前字段内容' : 'Current field value'}<br />{approval.worldview.authorEdit.before}</p>
        <p>{zh ? '拟保存的字段内容' : 'Proposed field value'}<br />{approval.worldview.authorEdit.after}</p>
      </>}
      {approval.worldview.draft && <p>{zh ? '当前候选' : 'Current candidate'}<br />{approval.worldview.draft}</p>}
      {approval.worldview.revisedDraft && <p>{zh ? '修改后的候选' : 'Revised candidate'}<br />{approval.worldview.revisedDraft}</p>}
    </div>}
    {approval.productBrief && <div className="mt-2 max-h-56 space-y-1 overflow-auto whitespace-pre-wrap break-words text-sm">
      <p>{approval.productBrief.productType} · {approval.productBrief.source}</p>
      <p className="break-all">{zh ? '冻结来源' : 'Frozen source'} <code>{approval.productBrief.releaseHash}</code></p>
      <p>{[approval.productBrief.authorName, approval.productBrief.license, approval.productBrief.attribution].filter(Boolean).join(' · ')}</p>
      {approval.productBrief.contentWarnings?.length ? <p>{approval.productBrief.contentWarnings.join('；')}</p> : null}
      {approval.productBrief.previewHash && <p className="break-all">{zh ? 'Brief 校验' : 'Brief hash'} <code>{approval.productBrief.previewHash}</code></p>}
      {approval.productBrief.brief && <pre className="whitespace-pre-wrap break-words">{JSON.stringify(approval.productBrief.brief, null, 2)}</pre>}
    </div>}
    {approval.productStart && <div className="mt-2 space-y-1 break-words text-sm">
      <p>{approval.name === 'storyforge_product_production_run'
        ? (zh ? '确认后会执行当前 Build，直到原生调度器停止或需要作者处理。模型及媒资服务可能收费。'
          : 'Confirmation runs this Build until the native scheduler stops or needs author input. Model and media services may incur charges.')
        : (zh ? '确认后会生成正式 Build，并允许产品制作使用所列预算。模型及媒资服务可能收费。'
          : 'Confirmation creates the production Build and permits the stated production budget. Model and media services may incur charges.')}</p>
      <p className="break-all">Brief · <code>{approval.productStart.briefHash}</code></p>
      <p className="break-all">{zh ? '来源计划' : 'Source plan'} · <code>{approval.productStart.sourcePlanHash}</code></p>
      {approval.productStart.revisionBaseHash && <p>{zh ? 'AVG 作者修订 · 无模型或媒资调用 · 原版本' : 'AVG author revision · No model or media requests · Original package'}
        {' · '}<code>{approval.productStart.revisionBaseHash}</code></p>}
      {approval.productStart.avgBuild && <p>Build #{approval.productStart.avgBuild.buildId} · {zh ? '修订' : 'Revision'} {approval.productStart.avgBuild.expectedBuildRevision}
        {' · '}<code>{approval.productStart.avgBuild.planHash}</code></p>}
      {approval.productStart.publicProviders?.image && <p>{approval.productStart.publicProviders.image.model} · {approval.productStart.publicProviders.image.destination}</p>}
      {approval.productStart.publicProviders?.voice && <p>{approval.productStart.publicProviders.voice.model} · {approval.productStart.publicProviders.voice.destination}</p>}
      {approval.productStart.publicProviders?.music && <p>{approval.productStart.publicProviders.music.model} · {approval.productStart.publicProviders.music.destination}</p>}
      {approval.productStart.publicProviders?.relay && <p>{zh ? '媒资中继' : 'Media relay'} · {approval.productStart.publicProviders.relay}</p>}
      {approval.productStart.budget && <pre className="whitespace-pre-wrap break-words">{JSON.stringify(approval.productStart.budget, null, 2)}</pre>}
    </div>}
    {approval.productPublish && <div className="mt-2 space-y-1 break-words text-sm">
      <p>Build #{approval.productPublish.buildNumber} · v{approval.productPublish.releaseVersion}</p>
      {approval.productPublish.label && <p>{approval.productPublish.label}</p>}
      <p className="break-all">{zh ? '运行包' : 'Runtime package'} · <code>{approval.productPublish.packageHash}</code></p>
      <p className="break-all">{zh ? '发布确认' : 'Release intent'} · <code>{approval.productPublish.adoptionIntentHash}</code></p>
    </div>}
    <ProductRuntimeApproval review={approval.productRuntime} zh={zh} />
    {approval.ttrpgSave && <div className="mt-2 space-y-1 break-words text-sm">
      <p>{approval.ttrpgSave.title} · #{approval.ttrpgSave.sequence}</p>
      {approval.ttrpgSave.source && <p>{zh ? '源检查点' : 'Source checkpoint'} · {approval.ttrpgSave.source}</p>}
      <p>{approval.ttrpgSave.name}</p>
      {approval.ttrpgSave.action === 'fork' && <p>{zh ? '新分支将重新确认开局约定和席位授权。' : 'The new branch requires fresh agreement and seat consent.'}</p>}
    </div>}
    {approval.openWorldCreator && <div className="mt-2 max-h-72 space-y-1 overflow-auto whitespace-pre-wrap break-words text-sm">
      <p>{approval.openWorldCreator.label}{approval.openWorldCreator.worldName && ` · ${approval.openWorldCreator.worldName}`}</p>
      {approval.openWorldCreator.buildNumber != null && <p>Build #{approval.openWorldCreator.buildNumber}</p>}
      {approval.openWorldCreator.license && <p>{approval.openWorldCreator.license}</p>}
      {approval.openWorldCreator.releaseHash && <p className="break-all"><code>{approval.openWorldCreator.releaseHash}</code></p>}
      {approval.openWorldCreator.draftHash && <p className="break-all">#{approval.openWorldCreator.sequence} · <code>{approval.openWorldCreator.draftHash}</code></p>}
      {approval.openWorldCreator.briefHash && <p className="break-all">v{approval.openWorldCreator.briefRevision} · <code>{approval.openWorldCreator.briefHash}</code></p>}
      {approval.openWorldCreator.warnings?.map(warning => <p key={warning}>{warning}</p>)}
      {!!approval.openWorldCreator.changes?.length && <p>{approval.openWorldCreator.changes.join(' · ')}</p>}
      {approval.openWorldCreator.draft && <pre className="whitespace-pre-wrap">{JSON.stringify(approval.openWorldCreator.draft, null, 2)}</pre>}
      {approval.openWorldCreator.productBoundary && <pre className="whitespace-pre-wrap">{JSON.stringify(approval.openWorldCreator.productBoundary, null, 2)}</pre>}
      {approval.openWorldCreator.preflight && <pre className="whitespace-pre-wrap">{JSON.stringify(approval.openWorldCreator.preflight, null, 2)}</pre>}
      {approval.openWorldCreator.evidence && <p className="break-all">{approval.openWorldCreator.evidence.kind} · <code>{approval.openWorldCreator.evidence.hash}</code></p>}
      {approval.openWorldCreator.editProposal && <>
        <p className="break-all">{approval.openWorldCreator.editProposal.target.entityIdentity} · {approval.openWorldCreator.editProposal.baseDraftHash}</p>
        {approval.openWorldCreator.editProposal.fields && <CreatorEditFields fields={approval.openWorldCreator.editProposal.fields} zh={zh} />}
        {approval.openWorldCreator.editProposal.edit.mode === 'agent' && <p className="whitespace-pre-wrap break-words">
          {approval.openWorldCreator.editProposal.edit.authorInstruction}</p>}
      </>}
      {approval.openWorldCreator.run && <pre className="whitespace-pre-wrap">{JSON.stringify(approval.openWorldCreator.run, null, 2)}</pre>}
      {approval.openWorldCreator.plan && <div className="space-y-1">
        <p>{approval.openWorldCreator.plan.rightsBasis} · {approval.openWorldCreator.plan.rightsNote}</p>
        <p>{zh ? '正式计划任务数' : 'Tasks in the frozen plan'} · {approval.openWorldCreator.plan.taskCount}</p>
        <p className="break-all">{zh ? '来源方案' : 'Source plan'} · <code>{approval.openWorldCreator.plan.sourcePlanHash}</code></p>
        <p className="break-all">{zh ? '制作计划' : 'Production plan'} · <code>{approval.openWorldCreator.plan.planHash}</code></p>
      </div>}
    </div>}
    {creatorResume && <div className="mt-2 max-h-72 space-y-2 overflow-auto break-words text-sm">
      <p>{creatorResume.action === 'revise' ? (zh ? '保存完整任务修订并恢复制作' : 'Save the complete task revision and resume production')
        : creatorResume.action === 'continue-revision' ? (zh ? '恢复原已授权的修订' : 'Continue the originally authorized revision')
          : (zh ? '恢复暂停的制作' : 'Resume paused production')}</p>
      <ProductResumeReview review={creatorResume} zh={zh} restored={creatorResume.revision ? 'building' : undefined} />
      {creatorResume.revision && <div className="space-y-1">
        <p>{creatorResume.revision.taskKey} · {creatorResume.revision.note}</p>
        <ul>{creatorResume.revision.expectedArtifacts.map(item => <li className="break-all" key={item.artifactKey}>
          {item.artifactKey} · v{item.version} · <code>{item.contentHash}</code>
        </li>)}</ul>
        <pre className="whitespace-pre-wrap break-words">{creatorResume.revision.authorDraftJson}</pre>
      </div>}
    </div>}
    {approval.openWorldCreator?.confirmBrief && <fieldset className="mt-2 space-y-1 text-sm">
      <legend>{zh ? '确认简报' : 'Review the Brief'}</legend>
      {([
        ['sourceIdentityReviewed', zh ? '我确认当前来源身份与 Hash' : 'I verified the source identity and hash'],
        ['productBoundaryReviewed', zh ? '我理解首版的演绎边界与主线保护' : 'I reviewed the creative boundaries and mainline protections'],
        ['unresolvedItemsClosed', zh ? '我确认未决问题已经清空或转为接受的假设' : 'I resolved open questions or accepted them as assumptions'],
        ['directPublishWorkflowReviewed', zh ? '我理解质量门通过后的发布与新版本修复流程' : 'I reviewed the gated publication and revision workflow'],
      ] as const).map(([key, label]) => <label key={key} className="flex items-start gap-2">
        <input type="checkbox" checked={creatorAcknowledgements[key]}
          onChange={event => setCreatorAcknowledgements({ ...creatorAcknowledgements, [key]: event.currentTarget.checked })} />
        <span>{label}</span>
      </label>)}
    </fieldset>}
    {approval.openWorldCreator?.confirmPreflight && <fieldset className="mt-2 space-y-1 text-sm">
      <legend>{zh ? '核对模型与预算' : 'Review the model and budget'}</legend>
      {([
        ['credentialPolicyReviewed', zh ? '我确认凭证的使用方式' : 'I reviewed the credential policy'],
        ['providerAndModelReviewed', zh ? '我确认本次制作的提供商与模型' : 'I verified the provider and model for this Build'],
        ['priceAndBudgetReviewed', zh ? '我确认报价、调用次数和预算上限' : 'I reviewed the quote, call limit and budget cap'],
        ['mediaCostBoundaryReviewed', zh ? '我确认媒资费用需要另行核对' : 'I reviewed the separate media cost approval'],
      ] as const).map(([key, label]) => <label key={key} className="flex items-start gap-2">
        <input type="checkbox" checked={creatorBudgetReview[key]}
          onChange={event => setCreatorBudgetReview({ ...creatorBudgetReview, [key]: event.currentTarget.checked })} />
        <span>{label}</span>
      </label>)}
    </fieldset>}
    {creatorRelease && <fieldset className="mt-2 space-y-1 text-sm">
      <legend>{creatorRelease.label} · v{creatorRelease.releaseVersion}</legend>
      <dl className="max-h-40 overflow-auto break-all">
        {([
          [zh ? '来源凭据' : 'Source pin', creatorRelease.sourcePinHash],
          [zh ? '实际来源清单' : 'Source manifest', creatorRelease.sourceManifestHash],
          [zh ? '装配报告' : 'Integration report', creatorRelease.integrationReportHash],
          [zh ? '治理快照' : 'Governance snapshot', creatorRelease.governanceSnapshotHash],
          [zh ? '运行包' : 'Runtime package', creatorRelease.packageHash],
          [zh ? '最终质量回执' : 'Final quality receipt', creatorRelease.releaseQualityReceiptHash],
          [zh ? '媒资数量' : 'Media count', creatorRelease.mediaAssetCount],
        ] as const).map(([label, value]) => <div key={label}><dt>{label}</dt><dd><code>{value}</code></dd></div>)}
      </dl>
      {([
        ['sourceAndRightsReviewed', zh ? '我已复核来源与权利' : 'I verified the source and rights'],
        ['buildAndQualityReviewed', zh ? '我已复核 Build 与质量证据' : 'I verified the Build and quality evidence'],
        ['immutableReleaseReviewed', zh ? '我理解发布版本不可变' : 'I understand that the release is immutable'],
        ['publishNow', zh ? '我确认立即正式发布' : 'I authorize publication now'],
      ] as const).map(([key, label]) => <label key={key} className="flex items-start gap-2">
        <input type="checkbox" checked={creatorPublication[key]}
          onChange={event => setCreatorPublication({ ...creatorPublication, [key]: event.currentTarget.checked })} />
        <span>{label}</span>
      </label>)}
    </fieldset>}
    {creatorQuality && <fieldset className="mt-2 space-y-1 text-sm">
      <legend>{qualityChangeLabels[creatorQuality.kind]}</legend>
      {creatorQuality.kind === 'calibrate' && <p>{creatorQuality.reuseReceiptHash
        ? (zh ? '复用已保存的评分并复核当前制作账本。' : 'Reuse the saved assessment and verify the current production ledger.')
        : (zh ? '所列审查模型会读取此 Build 的冻结校准资料，调用可能产生费用。' : 'The listed review model receives this Build’s frozen calibration context and may incur charges.')}</p>}
      <pre className="max-h-48 overflow-auto whitespace-pre-wrap break-words">{JSON.stringify(creatorQuality, null, 2)}</pre>
      {CREATOR_QUALITY_CHECKS[creatorQuality.kind].map(key => <label key={key} className="flex items-start gap-2">
        <input type="checkbox" checked={creatorQualityChecks[key] ?? false}
          onChange={event => setCreatorQualityChecks({ ...creatorQualityChecks, [key]: event.currentTarget.checked })} />
        <span>{qualityCheckLabels[key]}</span>
      </label>)}
    </fieldset>}
    {creatorVisual && <fieldset className="mt-2 space-y-2 text-sm">
      <legend>{zh ? '逐图确认' : 'Review each image'} · {reviewImagesViewed.size}/{creatorVisual.assets.length}</legend>
      <div className="max-h-80 space-y-2 overflow-auto break-words">
        {creatorVisual.characterGroups.filter(group => group.artifactKeys.length > 1).map(group => <p key={group.characterKey}>
          {group.characterKey} · {group.artifactKeys.join(' · ')}
        </p>)}
        {creatorVisual.assets.map(asset => <VisualApprovalImage key={asset.artifactKey} imageKey={asset.artifactKey} asset={asset} app={app}
          operationId={approval.operationId} zh={zh} onViewed={key => setReviewImagesViewed(current => current.has(key) ? current : new Set([...current, key]))} />)}
      </div>
      <label className="flex items-start gap-2">
        <input type="checkbox" disabled={!creatorImagesComplete} checked={visualInspectionConfirmed}
          onChange={event => setVisualInspectionConfirmed(event.currentTarget.checked)} />
        <span>{zh ? '我已亲自查看全部图片，核对角色一致性并确认每张图的判断，未使用自动化工具或模型代签。' : 'I personally viewed every image, checked character consistency and confirmed each decision. No automation or model signed off for me.'}</span>
      </label>
    </fieldset>}
    {creatorMedia && <fieldset className="mt-2 space-y-2 text-sm">
      <legend>{zh ? '媒资子 Build' : 'Media Build'} #{creatorMedia.targetBuildNumber}</legend>
      <p>{creatorMedia.capability.adapterId} · {zh ? '费用上限' : 'Cost cap'} US${creatorMedia.capability.maximumCostUsd}</p>
      <p>{zh ? '头像' : 'Portraits'} {creatorMedia.requiredCoverage.portraitSlotCount} · {zh ? '背景' : 'Backgrounds'} {creatorMedia.requiredCoverage.backgroundSlotCount}</p>
      <p className="break-all"><code>{creatorMedia.mediaPlanHash}</code></p>
      {creatorMedia.imports.length > 0 && <ul className="max-h-48 overflow-auto break-words">
        {creatorMedia.imports.map(item => <li key={item.artifactKey}>
          {item.altText} · {item.name} · {item.width}×{item.height}
          <div>{item.source} · {item.license} · {item.rightsBasis} · {item.rightsNote}</div>
        </li>)}
      </ul>}
      {([
        ['completeBundle', zh ? '我确认替换完整媒资组' : 'I confirm the full media replacement'],
        ['rightsAndProvenance', zh ? '我已核对来源、许可和产品使用权' : 'I verified media sources, licenses and product usage rights'],
        ['costAndProvider', zh ? '我已核对媒资提供商与费用上限' : 'I verified the media provider and cost cap'],
        ['oldBuildImmutable', zh ? '我确认创建独立的媒资子 Build' : 'I confirm creation of a new media Build'],
      ] as const).map(([key, label]) => <label key={key} className="flex items-start gap-2">
        <input type="checkbox" checked={creatorMediaReview[key]}
          onChange={event => setCreatorMediaReview({ ...creatorMediaReview, [key]: event.currentTarget.checked })} />
        <span>{label}</span>
      </label>)}
    </fieldset>}
    {creatorRebuild && <fieldset className="mt-2 space-y-2 text-sm">
      <legend>{creatorRebuild.kind === 'budget-recovery' ? (zh ? '预算续建' : 'Budget recovery') : (zh ? '工件修复' : 'Artifact repair')}</legend>
      <p>{zh ? '待执行任务' : 'Remaining tasks'} {creatorRebuild.remainingTasks.length} · {zh ? '复用任务' : 'Reused tasks'} {creatorRebuild.reusedTasks.length}</p>
      <p>{zh ? '预留模型调用' : 'Reserved model calls'} {creatorRebuild.estimatedRerunBudget.modelCalls} · {zh ? '费用上界' : 'Cost cap'} {creatorRebuild.estimatedRerunBudget.maximumCostUsd === null
        ? (zh ? '未标价' : 'Unpriced') : `US$${creatorRebuild.estimatedRerunBudget.maximumCostUsd}`}</p>
      <p className="break-all"><code>{creatorRebuild.evidenceHash}</code></p>
      <details><summary>{zh ? '待执行任务' : 'Remaining tasks'}</summary><p className="break-all">{creatorRebuild.remainingTasks.join(' · ')}</p></details>
      {creatorRebuild.kind === 'artifact-repair' && <label className="flex items-start gap-2">
        <input type="checkbox" checked={creatorRepairAcknowledged} onChange={event => setCreatorRepairAcknowledged(event.currentTarget.checked)} />
        <span>{zh ? '我确认在新 Build 采用修订，重新执行受影响任务，并逐项复验复用任务。'
          : 'I approve the edits for a new Build, rerunning affected tasks and revalidating reused tasks.'}</span>
      </label>}
    </fieldset>}
    {creatorEdit && <fieldset className="mt-2 space-y-2 text-sm">
      <legend>{creatorEditLabels[creatorEdit.decision.kind]}</legend>
      {creatorEdit.unavailableBase && <p>{zh ? '原草稿已无法核对，仅可拒绝候选。' : 'The original draft is no longer available. You can only reject this candidate.'}</p>}
      {creatorEdit.proposedFields && <>
        <p>{zh ? '当前候选' : 'Current candidate'}</p>
        <CreatorEditFields fields={creatorEdit.proposedFields} zh={zh} />
      </>}
      {creatorEdit.revisedFields && <>
        <p>{zh ? '修订后的候选' : 'Revised candidate'}</p>
        <CreatorEditFields fields={creatorEdit.revisedFields} zh={zh} />
      </>}
      {creatorEdit.warnings.map(warning => <label key={warning.code} className="flex items-start gap-2">
        <input type="checkbox" checked={creatorWarnings.includes(warning.code)} onChange={event => {
          const checked = event.currentTarget.checked
          setCreatorWarnings(current => checked ? [...current, warning.code] : current.filter(code => code !== warning.code))
        }} />
        <span>{warning.messages.join(' · ')}</span>
      </label>)}
      {creatorEdit.decision.kind === 'abandon-unknown' && <label className="flex items-start gap-2">
        <input type="checkbox" checked={creatorPossibleCharge} onChange={event => setCreatorPossibleCharge(event.currentTarget.checked)} />
        <span>{zh ? '我确认该请求可能已经计费，仍决定放弃。' : 'I acknowledge the request may have incurred a charge and choose to abandon it.'}</span>
      </label>}
    </fieldset>}
    {approval.openWorldPlayer && <div className="mt-2 max-h-56 space-y-1 overflow-auto whitespace-pre-wrap break-words text-sm">
      <p>{approval.openWorldPlayer.location} · #{approval.openWorldPlayer.baseSequence}</p>
      {approval.openWorldPlayer.archiveCounts && <p>{zh ? '已核验的事件' : 'Verified events'} · {approval.openWorldPlayer.archiveCounts.events}
        {' · '}{zh ? '检查点' : 'Checkpoints'} · {approval.openWorldPlayer.archiveCounts.checkpoints}</p>}
      <p>{approval.openWorldPlayer.label}{approval.openWorldPlayer.subject && ` · ${approval.openWorldPlayer.subject}`}{approval.openWorldPlayer.quantity != null && ` × ${approval.openWorldPlayer.quantity}`}</p>
      {approval.openWorldPlayer.price && <p>{approval.openWorldPlayer.price.amount} {approval.openWorldPlayer.price.currency}</p>}
      {approval.openWorldPlayer.branchCount != null && <p>{zh ? '保留的独立分支数' : 'Independent branches preserved'} {approval.openWorldPlayer.branchCount}</p>}
      {approval.openWorldPlayer.description && <p>{approval.openWorldPlayer.description}</p>}
      {approval.openWorldPlayer.media && <p>{approval.openWorldPlayer.media.mimeType} · {approval.openWorldPlayer.media.byteSize} bytes · <code>{approval.openWorldPlayer.media.assetHash}</code></p>}
    </div>}
    {approval.avgAction && <div className="mt-2 max-h-56 space-y-1 overflow-auto whitespace-pre-wrap break-words text-sm">
      <p>{approval.avgAction.scene}</p>
      <p>{{ choose: zh ? '选择剧情分支' : 'Choose this branch', 'reach-beat': zh ? '读完并继续' : 'Advance after reading',
        item: zh ? '操作当前证物' : 'Use the selected evidence', history: zh ? '披露已读历史' : 'Disclose reading history',
        media: zh ? '披露原始媒资' : 'Disclose original media', checkpoint: zh ? '保存阅读检查点' : 'Save reading checkpoint',
        fork: zh ? '从检查点另起存档' : 'Fork from checkpoint', 'save-delete': zh ? '备份并删除存档' : 'Back up and delete save' }[approval.avgAction.action]} · #{approval.avgAction.baseSequence}</p>
      {approval.avgAction.text && <p>{approval.avgAction.text}</p>}
      {approval.avgAction.entryCount != null && <p>{zh ? '历史条数' : 'History entries'} {approval.avgAction.entryCount}</p>}
      {approval.avgAction.branchCount != null && <p>{zh ? '保留的独立分支数' : 'Independent branches preserved'} {approval.avgAction.branchCount}</p>}
    </div>}
    {approval.avgAuthoring && <div className="mt-2 max-h-56 space-y-1 overflow-auto whitespace-pre-wrap break-words text-sm">
      <p className="font-medium">{approval.avgAuthoring.title}</p>
      <p>{zh ? '方案版本' : 'Draft revision'} {approval.avgAuthoring.revision}</p>
      {approval.avgAuthoring.imageDraft && <>
        <p>{zh ? '仅保存图片草稿。生成、评审与选用需要另行确认。' : 'Save the image draft only. Production, review and selection require separate approval.'}</p>
        <pre className="whitespace-pre-wrap">{approval.avgAuthoring.imageDraft.json}</pre>
        {avgFamily && <fieldset className="grid gap-2">
          <legend>{zh ? '人物家族授权' : 'Character reference permissions'}</legend>
          <label className="grid gap-1">{zh ? '本批基准与衍生授权声明' : 'Reference and derivative rights declaration'}
            <textarea maxLength={2000} value={avgRights.declaration} onChange={event =>
              setAvgRights({ declaration: event.target.value, providerInputAllowed: false, derivativeUseAllowed: false })} />
          </label>
          <label><input type="checkbox" checked={avgRights.providerInputAllowed} onChange={event =>
            setAvgRights({ ...avgRights, providerInputAllowed: event.target.checked })} />
            {zh ? '我有权将此基准发送给本批全部图片请求' : 'I can send this reference for every image in the batch'}</label>
          <label><input type="checkbox" checked={avgRights.derivativeUseAllowed} onChange={event =>
            setAvgRights({ ...avgRights, derivativeUseAllowed: event.target.checked })} />
            {zh ? '我有权以此基准制作本批全部变体' : 'I can use this reference for every proposed variant'}</label>
        </fieldset>}
      </>}
      {approval.avgAuthoring.settings && <pre className="whitespace-pre-wrap">{JSON.stringify(approval.avgAuthoring.settings, null, 2)}</pre>}
      {approval.avgAuthoring.revisionSource && <div>
        <p>{zh ? '制作' : 'Production'} #{approval.avgAuthoring.revisionSource.productionId} · Build #{approval.avgAuthoring.revisionSource.buildId}</p>
        <p>{zh ? '原预览' : 'Original preview'} · <code>{approval.avgAuthoring.revisionSource.previewHash}</code></p>
        {approval.avgAuthoring.revisionSource.replacesPrior && <p>{zh ? '保存后，前一版本的编辑草稿将保留在备份中。' : 'The previous version’s draft will remain in the backup.'}</p>}
        {!approval.avgAuthoring.revisionSource.valid && <p>{zh ? '结构校验未通过，仅能保留草稿。' : 'Structural validation failed. Only a draft can be saved.'}</p>}
        {approval.avgAuthoring.revisionSource.preparing && <p>{zh ? '提交后仍须单独授权制作。旧版本和存档保留。' : 'A new Build needs separate authorization. Existing versions and saves are preserved.'}</p>}
      </div>}
      {approval.avgAuthoring.editor && <div>
        <p>{approval.avgAuthoring.editor.persisted ? (zh ? '已有工作台草稿' : 'Existing workbench draft') : (zh ? '工作台尚无已保存的草稿' : 'No saved workbench draft yet')}</p>
        <code className="text-xs">{approval.avgAuthoring.editor.hash}</code>
        {approval.avgAuthoring.editor.json && <pre className="whitespace-pre-wrap">{approval.avgAuthoring.editor.json}</pre>}
      </div>}
      {approval.avgAuthoring.assembly && <div>
        {approval.avgAuthoring.assembly.productionId != null && <p>{zh ? '既有制作' : 'Existing production'} #{approval.avgAuthoring.assembly.productionId}</p>}
        <p>{zh ? '冻结世界' : 'Frozen world'} <code className="text-xs">{approval.avgAuthoring.assembly.sourceHash}</code></p>
        {approval.avgAuthoring.assembly.editorHash && <p>{zh ? '已保存配置' : 'Saved configuration'} <code className="text-xs">{approval.avgAuthoring.assembly.editorHash}</code></p>}
        {approval.avgAuthoring.assembly.briefHash && <p>Brief <code className="text-xs">{approval.avgAuthoring.assembly.briefHash}</code></p>}
        {approval.avgAuthoring.assembly.sourcePlanHash && <p>{zh ? '来源计划' : 'SourcePlan'} <code className="text-xs">{approval.avgAuthoring.assembly.sourcePlanHash}</code></p>}
        <ul>{approval.avgAuthoring.assembly.scenes.map((scene, index) => <li key={index}>{scene}</li>)}</ul>
        {approval.avgAuthoring.assembly.visualPlanning && <details open><summary>{zh ? '专业视觉制作需求' : 'Professional visual production requirements'}</summary>
          <pre className="whitespace-pre-wrap">{JSON.stringify(approval.avgAuthoring.assembly.visualPlanning, null, 2)}</pre></details>}
      </div>}
      {approval.avgAuthoring.soundDraft && <div className="space-y-1">
        {approval.avgAuthoring.soundDraft.change === 'clear' && <p>{zh ? '清除以下未进入演出的声音需求和加工设置。' : 'Clear these sound requirements and processing settings before stage adoption.'}</p>}
        {approval.avgAuthoring.soundDraft.retained && <div>
          <p>{zh ? '保留原版本已采用声音' : 'Keep the audio adopted in the original build'} · #{approval.avgAuthoring.soundDraft.retained.buildNumber}</p>
          <ul>{approval.avgAuthoring.soundDraft.retained.assets.map(asset => <li key={asset.assetKey}>
            {asset.label} · <code className="text-xs">{asset.audioHash}</code>
          </li>)}</ul>
        </div>}
        {approval.avgAuthoring.soundDraft.repair && <div>
          <p>{approval.avgAuthoring.soundDraft.change === 'cancel-repair'
            ? (zh ? '撤销这项本地返修要求' : 'Withdraw this local repair') : (zh ? '保存此声音的本地返修要求' : 'Save this local sound repair')}
          {' · '}#{approval.avgAuthoring.soundDraft.repair.buildNumber} · {approval.avgAuthoring.soundDraft.repair.asset}</p>
          <p>{approval.avgAuthoring.soundDraft.repair.purpose} · {approval.avgAuthoring.soundDraft.repair.recipe.gainMilliDb / 1000} dB</p>
          <p>{approval.avgAuthoring.soundDraft.repair.recipe.declaration}</p>
          {approval.avgAuthoring.soundDraft.repair.originalHash && <code className="text-xs">{approval.avgAuthoring.soundDraft.repair.originalHash}</code>}
        </div>}
        {approval.avgAuthoring.soundDraft.requirements && <details open>
          <summary>{zh ? '声音用途、触发位置与来源' : 'Sound purposes, cues and sources'}</summary>
          <ul>{approval.avgAuthoring.soundDraft.requirements.templates.map(item => <li key={item.requirementKey} className="mt-1">
            {item.channel} · {item.consumer.sceneKey} · {item.cue.beatKey} · {item.cue.phase} · {item.purpose}
          </li>)}</ul>
          <details><summary>{zh ? '查看完整声音要求' : 'Review exact sound requirements'}</summary>
            <pre className="max-h-56 overflow-auto whitespace-pre-wrap">{JSON.stringify(approval.avgAuthoring.soundDraft.requirements, null, 2)}</pre>
          </details>
        </details>}
        {approval.avgAuthoring.soundDraft.processing ? <details open>
          <summary>{zh ? '本地音频加工设置' : 'Local audio processing settings'}</summary>
          <pre className="max-h-56 overflow-auto whitespace-pre-wrap">{JSON.stringify(approval.avgAuthoring.soundDraft.processing, null, 2)}</pre>
        </details> : approval.avgAuthoring.soundDraft.change === 'processing' && <p>{zh ? '清除已有加工设置。' : 'Clear the saved processing settings.'}</p>}
      </div>}
      {approval.avgAuthoring.voiceDraft && <div className="space-y-1">
        {approval.avgAuthoring.voiceDraft.change === 'clear' && <p>{zh ? '移除以下尚未进入演出的配音批次及音量设置。' : 'Remove these unused voice requirements and volume settings.'}</p>}
        {approval.avgAuthoring.voiceDraft.change === 'cancel-repair' && <p>{zh ? '撤销已保存的这项单句音量返修。' : 'Withdraw this saved local volume repair.'}</p>}
        {approval.avgAuthoring.voiceDraft.retained && <div>
          <p>{approval.avgAuthoring.voiceDraft.change === 'retain'
            ? (zh ? '结束本批需求并保留以下已采用配音' : 'Close this batch and retain the adopted voices below')
            : (zh ? '以这句配音原件为来源保存本地返修要求' : 'Use this original dialogue file for the local repair draft')}
          {' · '}{zh ? '制作版本' : 'Build'} #{approval.avgAuthoring.voiceDraft.retained.buildNumber}</p>
          <ul>{approval.avgAuthoring.voiceDraft.retained.assets.map(asset => <li key={asset.assetKey} className="mt-1">
            <p className="whitespace-pre-wrap">{asset.text}</p>
            <p>{asset.assetKey} · <code className="text-xs">{asset.audioHash}</code></p>
          </li>)}</ul>
        </div>}
        {approval.avgAuthoring.voiceDraft.requirements && <details open>
          <summary>{zh ? '准确台词、音色和使用权' : 'Exact dialogue, voices and usage rights'}</summary>
          <ul>{approval.avgAuthoring.voiceDraft.requirements.batch.requirements.map(line => <li key={line.requirementKey} className="mt-1">
            <p className="whitespace-pre-wrap">{line.text}</p>
            <p>{line.sceneKey} · {line.speakerKey ?? (zh ? '旁白' : 'Narration')} · {line.presetKey}</p>
          </li>)}</ul>
          <ul>{approval.avgAuthoring.voiceDraft.requirements.batch.presets.map(preset => <li key={preset.presetKey} className="mt-1">
            {preset.presetKey} · {preset.voiceId} · {preset.rights.declaration} · {preset.rights.reference}
          </li>)}</ul>
          <details><summary>{zh ? '查看完整演法与服务能力' : 'Review exact performance and service capabilities'}</summary>
            <pre className="max-h-56 overflow-auto whitespace-pre-wrap">{JSON.stringify(approval.avgAuthoring.voiceDraft.requirements, null, 2)}</pre>
          </details>
        </details>}
        {approval.avgAuthoring.voiceDraft.processing ? <details open>
          <summary>{zh ? '本地配音音量设置' : 'Local voice volume settings'}</summary>
          <pre className="max-h-56 overflow-auto whitespace-pre-wrap">{JSON.stringify(approval.avgAuthoring.voiceDraft.processing, null, 2)}</pre>
        </details> : approval.avgAuthoring.voiceDraft.change === 'processing' && <p>{zh ? '清除已有配音音量设置。' : 'Clear the saved voice volume settings.'}</p>}
      </div>}
      {avgRecovery && <div className="space-y-2">
        <p>{zh ? '原制作版本' : 'Original build'} #{avgRecovery.buildId} · {zh ? '修订' : 'Revision'} {avgRecovery.buildRevision}</p>
        <p>{avgRecovery.declaration}</p>
        {avgRecovery.maximumVoiceRequests == null
          ? <p>{zh ? '另行确认开始后，图片允许的最高请求数' : 'Maximum image requests after a separate start approval'} · {avgRecovery.maximumImageRequests}</p>
          : <p>{zh ? '另行确认开始后，配音和图片允许的最高请求数' : 'Maximum voice and image requests after a separate start approval'}
            {' · '}{avgRecovery.maximumVoiceRequests} / {avgRecovery.maximumImageRequests}</p>}
        <ul className="max-h-64 space-y-2 overflow-auto">
          {avgRecovery.items.map(item => <li key={`${item.kind}:${item.requirementKey}`}>
            <p>{item.label} · {item.retained ? (zh ? '保留原件' : 'Retain original') : (zh ? '重做' : 'Regenerate')}
              {item.voiceId && ` · ${item.voiceId}`}</p>
            {item.kind === 'voice' && <p>{zh ? '原始费用' : 'Original cost'} · {item.costUsd == null ? (zh ? '未知' : 'Unknown') : `USD ${item.costUsd}`}</p>}
            {item.retained && <AvgRecoveryOriginal app={app} operationId={approval.operationId} item={item} zh={zh}
              onViewed={key => setAvgRecoveryViewed(loaded => new Set([...loaded, key]))} />}
          </li>)}
        </ul>
      </div>}
      {approval.avgAuthoring.visualSource && <div className="space-y-2 break-words">
        <p>V{approval.avgAuthoring.visualSource.version}
          {approval.avgAuthoring.visualSource.buildNumber > 0 && ' · Build #' + approval.avgAuthoring.visualSource.buildNumber}</p>
        <p>{zh ? '只核对或准备方案。开始制作和采用作品均需单独确认。' : 'Review or prepare only. Starting production and adopting results require separate confirmation.'}</p>
        <code>{approval.avgAuthoring.visualSource.hash}</code>
        <pre className="max-h-56 overflow-auto whitespace-pre-wrap">{approval.avgAuthoring.visualSource.json}</pre>
      </div>}
      {avgReference && <>
        <p>{avgReference.asset.name} · {avgReference.asset.license}</p>
        <p>{zh ? '仅向本次连接披露原图和来源。外发或衍生使用需要另行确认。' : 'Disclose the original image and source to this connection. Sending or adapting it needs separate permission.'}</p>
        <Suspense fallback={<p>{zh ? '核对原图…' : 'Verifying image…'}</p>}>
          <AvgReferencePreview key={avgReference.hash} scope={avgReference.scope} asset={avgReference.asset} generatedSource={avgReference.source}
            onObserved={() => { if (app.observeAvgReference(approval.operationId, avgReference.hash)) setAvgReferenceHash(avgReference.hash) }} />
        </Suspense>
      </>}
      {approval.avgAuthoring.visualPreparation && <div className="space-y-2 break-words">
        <p>{zh ? '原视觉方案' : 'Original visual Brief'} V{approval.avgAuthoring.visualPreparation.version}
          {approval.avgAuthoring.visualPreparation.sourceBuildId != null && ` · Build #${approval.avgAuthoring.visualPreparation.sourceBuildId}`}</p>
        <code className="break-all">{approval.avgAuthoring.visualPreparation.sourceBriefHash}</code>
        {approval.avgAuthoring.visualPreparation.requirements?.map(item => <p key={item.key}>{item.label}</p>)}
        {approval.avgAuthoring.visualPreparation.plan
          ? <pre className="max-h-48 overflow-auto whitespace-pre-wrap">{JSON.stringify(approval.avgAuthoring.visualPreparation.plan, null, 2)}</pre>
          : <p>{zh ? '本地加工设置为空' : 'No local processing is configured'}</p>}
        {approval.avgAuthoring.visualPreparation.budget && <p>
          {zh ? '图片请求上限' : 'Image request limit'} · {approval.avgAuthoring.visualPreparation.budget.maximumMediaCalls}
        </p>}
      </div>}
      {approval.avgAuthoring.retainedStageImages && <div className="space-y-2">
        <p>Build #{approval.avgAuthoring.retainedStageImages.buildNumber} · {approval.avgAuthoring.retainedStageImages.preparesBrief
          ? (zh ? '沿用图片并准备零生成调用方案' : 'Keep the images and prepare a zero-generation Brief')
          : (zh ? '沿用图片并结束已使用的批次' : 'Keep the images and retire the consumed batch')}</p>
        <ul className="max-h-48 overflow-auto">{approval.avgAuthoring.retainedStageImages.images.map(item => <li key={item.assetKey} className="break-all">
          <p>{item.label}</p>
          <p>{zh ? '演出文件' : 'Stage file'} · <code>{item.bytesHash}</code></p>
          <p>{zh ? '原工件' : 'Original artifact'} · <code>{item.artifactHash}</code></p>
        </li>)}</ul>
      </div>}
      {approval.avgAuthoring.artifact && <div>
        <p>Build #{approval.avgAuthoring.artifact.buildId} · {approval.avgAuthoring.artifact.artifactKey}{approval.avgAuthoring.artifact.version != null && ` v${approval.avgAuthoring.artifact.version}`}</p>
        <code className="text-xs">{approval.avgAuthoring.artifact.hash}</code>
        {approval.avgAuthoring.artifact.mediaReview === 'visual' && <p>{zh ? '请核对这份记录是否准确反映你对原图、加工图和参考图的实际观察。'
          : 'Confirm that this record reflects your actual observations of the original, processed and reference images.'}</p>}
        {approval.avgAuthoring.artifact.mediaReview === 'audio' && <AvgAudioApproval app={app} operationId={approval.operationId}
          onReady={setAvgAuditionReady} zh={zh} />}
        <p>{approval.avgAuthoring.artifact.declaration}</p>
        {approval.avgAuthoring.artifact.json && <pre className="whitespace-pre-wrap">{approval.avgAuthoring.artifact.json}</pre>}
      </div>}
      {approval.avgAuthoring.assemblyBuild && <div>
        <p>Build #{approval.avgAuthoring.assemblyBuild.buildNumber}</p>
        <code className="text-xs">{approval.avgAuthoring.assemblyBuild.hash}</code>
        {approval.avgAuthoring.assemblyBuild.acceptedInputs != null && <p>{zh ? '已采用的输入项' : 'Adopted inputs'} {approval.avgAuthoring.assemblyBuild.acceptedInputs}</p>}
      </div>}
      {approval.avgAuthoring.media && <div>
        <p>{approval.avgAuthoring.media.name} · {approval.avgAuthoring.media.kind}</p>
        {approval.avgAuthoring.media.change && <p>{approval.avgAuthoring.media.change === 'remove'
          ? (zh ? '从当前组装移出。原件仍归此作品。' : 'Remove from this assembly. The original stays with this Work.')
          : (zh ? '把这份原件用于当前组装草稿。' : 'Use this original in the current assembly draft.')}</p>}
        {approval.avgAuthoring.media.hash && <code className="text-xs">{approval.avgAuthoring.media.hash}</code>}
        <p>{approval.avgAuthoring.media.license}</p>
        {approval.avgAuthoring.media.altText && <p>{approval.avgAuthoring.media.altText}</p>}
        {approval.avgAuthoring.media.characterTag && <p>{approval.avgAuthoring.media.characterTag}</p>}
      </div>}
      {approval.avgAuthoring.prototype && <div>
        <p>Build #{approval.avgAuthoring.prototype.buildNumber}</p>
        <code className="text-xs">{approval.avgAuthoring.prototype.previewHash}</code>
        {approval.avgAuthoring.prototype.route ? <>
          <p>{zh ? '完整试玩存档' : 'Completed playtest save'} #{approval.avgAuthoring.prototype.route.sessionId} · {approval.avgAuthoring.prototype.route.endingKey}</p>
          <p>{zh ? '路线选择次数' : 'Route choices'} {approval.avgAuthoring.prototype.route.choiceCount}</p>
        </> : <p>{zh ? '需实际解码的冻结媒资' : 'Frozen media to decode'} {approval.avgAuthoring.prototype.assetCount}</p>}
      </div>}
      {approval.avgAuthoring.choices && <ul>{approval.avgAuthoring.choices.labels.map((label, index) => <li key={index}>{label}</li>)}</ul>}
      {approval.avgAuthoring.source && <div>
        <p>{approval.avgAuthoring.source.label}</p>
        <code className="text-xs">{approval.avgAuthoring.source.hash}</code>
        <p>{[approval.avgAuthoring.source.authorName, approval.avgAuthoring.source.license].filter(Boolean).join(' · ')}</p>
        {approval.avgAuthoring.source.attribution && <p>{approval.avgAuthoring.source.attribution}</p>}
        {approval.avgAuthoring.source.warnings?.map((warning, index) => <p key={index}>{warning}</p>)}
      </div>}
    </div>}
    {approval.adventureAuthorReview && <div className="mt-2 space-y-1 break-words text-sm">
      <p className="font-medium">{approval.adventureAuthorReview.title}</p>
      <p>{zh ? '制作版本' : 'Build'} {approval.adventureAuthorReview.buildNumber} · {approval.adventureAuthorReview.artifactKey} v{approval.adventureAuthorReview.version}</p>
      {approval.adventureAuthorReview.label && <p>{approval.adventureAuthorReview.label}</p>}
      {approval.adventureAuthorReview.license && <p>{zh ? '许可' : 'License'} · {approval.adventureAuthorReview.license}</p>}
      <p className="break-all"><code>{approval.adventureAuthorReview.contentHash}</code></p>
      {approval.adventureAuthorReview.action && <>
        <p>{zh ? ({ lock: '锁定图片', unlock: '解锁图片', regenerate: '按原评审意见准备重生成', 'upload-replacement': '上传作者原图替换' })[approval.adventureAuthorReview.action]
          : ({ lock: 'Lock image', unlock: 'Unlock image', regenerate: 'Prepare regeneration from the author review', 'upload-replacement': 'Replace with an original author image' })[approval.adventureAuthorReview.action]}</p>
        {approval.adventureAuthorReview.reason && <p>{approval.adventureAuthorReview.reason}</p>}
        <p>{zh ? '此操作会创建新的制作版本。' : 'This action creates a child Build.'}</p>
      </>}
      {adventureReplacement && <div className="mt-2 space-y-1">
        <p>{zh ? '新图片许可' : 'Replacement license'} · {adventureReplacement.license}</p>
        <p>{zh ? '权利声明' : 'Rights declaration'} · {adventureReplacement.declaration}</p>
        {adventureReplacement.attribution && <p>{zh ? '署名' : 'Attribution'} · {adventureReplacement.attribution}</p>}
        {adventureReplacement.altText && <p>{zh ? '替代文本' : 'Alternative text'} · {adventureReplacement.altText}</p>}
        <p>{zh ? '允许商用' : 'Commercial use'} · {adventureReplacement.commercialUse ? (zh ? '是' : 'Yes') : (zh ? '否' : 'No')}</p>
        <p>{zh ? '允许再分发' : 'Redistribution'} · {adventureReplacement.redistribution ? (zh ? '是' : 'Yes') : (zh ? '否' : 'No')}</p>
      </div>}
    </div>}
    {adventureRevision && <div className="mt-2 max-h-64 space-y-2 overflow-auto break-words text-sm">
      {!approval.selectAdventureContentRevisionFile && <p>{adventureRevision.title} · {zh ? '原制作版本' : 'Original Build'} {adventureRevision.buildNumber}</p>}
      <p>{zh ? '保留原有插图，新版本须重新审图和试玩。' : 'Keep these illustrations and require a separate visual review and playtest for the new Build.'}</p>
      <ul>{adventureRevision.images.map(image => <li key={image.artifactKey}>
        {image.artifactKey} · <code>{image.contentHash}</code>
      </li>)}</ul>
      {adventureRevision.changes.map(({ revision, proposedHash }) => <details key={revision.artifactKey}>
        <summary>{revision.artifactKey} · {revision.note}</summary>
        <p>{zh ? '原稿校验值' : 'Original hash'} · <code>{revision.expectedArtifactHash}</code></p>
        <p>{zh ? '修订校验值' : 'Revision hash'} · <code>{proposedHash}</code></p>
        <pre className="whitespace-pre-wrap">{revision.authorDraftJson}</pre>
      </details>)}
    </div>}
    {adventureVisual && <fieldset className="mt-2 space-y-2 text-sm">
      <legend>{zh ? '逐图确认' : 'Review each image'} · {reviewImagesViewed.size}/{adventureVisual.assets.length}</legend>
      <p>{adventureVisual.title} · {zh ? '制作版本' : 'Build'} {adventureVisual.buildNumber}</p>
      <div className="max-h-80 space-y-2 overflow-auto">
        {adventureVisual.assets.map(asset => <VisualApprovalImage key={asset.assetKey} imageKey={asset.assetKey}
          asset={asset} app={app} operationId={approval.operationId} zh={zh}
          onViewed={key => setReviewImagesViewed(current => current.has(key) ? current : new Set([...current, key]))} />)}
      </div>
      <label className="flex items-start gap-2">
        <input type="checkbox" disabled={!adventureImagesComplete} checked={visualInspectionConfirmed}
          onChange={event => setVisualInspectionConfirmed(event.currentTarget.checked)} />
        {zh ? '我已查看每张原图，确认所列接受和退回决定。' : 'I inspected every original and confirm the listed decisions.'}
      </label>
    </fieldset>}
    {approval.adventurePlayer && <div className="mt-2 max-h-56 space-y-1 overflow-auto whitespace-pre-wrap break-words text-sm">
      <p className="font-medium">{approval.adventurePlayer.title}</p>
      <p>{approval.adventurePlayer.location} · #{approval.adventurePlayer.baseSequence}</p>
      {approval.adventurePlayer.target && <p>{approval.adventurePlayer.target}</p>}
      {approval.adventurePlayer.continuingChoice && <p>{zh ? '继续已结算行动对应的叙事选择' : 'Continue the narrative choice for the settled action'}</p>}
      {approval.adventurePlayer.entryCount != null && <p>{zh ? '日志条数' : 'Journal entries'} {approval.adventurePlayer.entryCount}</p>}
      {approval.adventurePlayer.detail && <p>{approval.adventurePlayer.detail}</p>}
      {approval.adventurePlayer.branchCount != null && <p>{zh ? '保留独立分支' : 'Independent branches kept'} {approval.adventurePlayer.branchCount}</p>}
      {approval.adventurePlayer.modelTask === 'intent' && <p>{zh ? '根据玩家的输入解释行动' : 'Interpret the player’s input as an action'}</p>}
      {approval.adventurePlayer.modelTask === 'narration' && <p>{zh ? '叙述最近一次已完成的原生行动' : 'Narrate the last settled native action'}</p>}
      {approval.adventurePlayer.modelDecision === 'adopt' && <p>{zh ? '采纳候选' : 'Adopt candidate'}</p>}
      {approval.adventurePlayer.modelDecision === 'discard' && <p>{zh ? '放弃候选' : 'Discard candidate'}</p>}
    </div>}
    {approval.adventurePackage && <div className="mt-2 space-y-1 text-sm">
      <p className="font-medium">{approval.adventurePackage.title} · v{approval.adventurePackage.releaseVersion}</p>
      {'format' in approval.adventurePackage ? <>
        <p>{approval.adventurePackage.format === 'web-zip'
          ? (zh ? '独立网页游戏 ZIP' : 'Standalone web game ZIP')
          : (zh ? '文字冒险社区包 JSON' : 'Text adventure community JSON')}</p>
        <p className="break-all">{zh ? '候选包校验' : 'Community package hash'} <code>{approval.adventurePackage.candidateHash}</code></p>
      </> : <>
        <p>{zh ? '将删除的本地存档' : 'Local saves to remove'} {approval.adventurePackage.saveCount}</p>
        <p>{zh ? '受影响的媒资引用' : 'Affected media assets'} {approval.adventurePackage.mediaCount}</p>
      </>}
    </div>}
    {approval.chatAuthoring && <div className="mt-2 max-h-56 space-y-1 overflow-auto whitespace-pre-wrap break-words text-sm">
      <p className="font-medium">{approval.chatAuthoring.title}</p>
      <p>{zh ? '方案版本' : 'Draft revision'} {approval.chatAuthoring.revision}</p>
      {approval.chatAuthoring.cardIdentity && <><p>{zh ? '本体验中的人物身份' : 'Character identity in this experience'}</p>
        <p>{approval.chatAuthoring.cardIdentity}</p></>}
      {approval.chatAuthoring.settings && <pre className="whitespace-pre-wrap">{JSON.stringify(approval.chatAuthoring.settings, null, 2)}</pre>}
      {approval.chatAuthoring.source && <div>
        <p>{approval.chatAuthoring.source.label}</p>
        <code className="text-xs">{approval.chatAuthoring.source.hash}</code>
        <p>{[approval.chatAuthoring.source.authorName, approval.chatAuthoring.source.license].filter(Boolean).join(' · ')}</p>
        {approval.chatAuthoring.source.attribution && <p>{approval.chatAuthoring.source.attribution}</p>}
        {approval.chatAuthoring.source.warnings?.map((warning, index) => <p key={index}>{warning}</p>)}
      </div>}
      {approval.chatAuthoring.disclosure && <p>{zh ? '此次披露项目数' : 'Items in this disclosure'} {approval.chatAuthoring.disclosure.count}</p>}
      {approval.chatAuthoring.review && <>
        <code className="text-xs">{approval.chatAuthoring.review.projectionHash}</code>
        <pre className="whitespace-pre-wrap">{JSON.stringify(approval.chatAuthoring.review.decisions, null, 2)}</pre>
      </>}
    </div>}
    {approval.chatConsultation && <div className="mt-2 max-h-56 space-y-1 overflow-auto whitespace-pre-wrap break-words text-sm">
      <p className="font-medium">{approval.chatConsultation.title}</p>
      <p>{zh ? '方案版本' : 'Draft revision'} {approval.chatConsultation.revision}
        {approval.chatConsultation.runId && ` · #${approval.chatConsultation.runId}`}</p>
      {approval.chatConsultation.question && <p>{approval.chatConsultation.question}</p>}
      {approval.chatConsultation.priorRunId && <p>{zh ? '承接会谈' : 'Continue consultation'} #{approval.chatConsultation.priorRunId}</p>}
      {approval.chatConsultation.fragments?.map(fragment => <blockquote key={fragment.key} className="border-l-2 pl-2">{fragment.value}</blockquote>)}
      {!!approval.chatConsultation.history?.length && <pre>{JSON.stringify(approval.chatConsultation.history, null, 2)}</pre>}
      {approval.chatConsultation.answer && <p>{approval.chatConsultation.answer}</p>}
      {approval.chatConsultation.changes && <pre>{JSON.stringify(approval.chatConsultation.changes, null, 2)}</pre>}
      {approval.chatConsultation.responseHash && <code className="text-xs">{approval.chatConsultation.responseHash}</code>}
      {approval.chatConsultation.frozen && <>
        <p>{zh ? '制作记录' : 'Production'} #{approval.chatConsultation.frozen.productionId}</p>
        <p>{zh ? '可核对的会谈记录 / 已冻结的记录' : 'Available / frozen consultations'} {approval.chatConsultation.frozen.rows.length} / {approval.chatConsultation.frozen.total}</p>
        {approval.chatConsultation.frozen.rows.length < approval.chatConsultation.frozen.total &&
          <p>{zh ? '部分历史正文缺失，保留原有读取记录。' : 'Some historical text is missing. Frozen references are preserved.'}</p>}
        <p>{zh ? '仅分享以下已采纳的内容及其引文。角色知情范围不变。' : 'Share only the adopted changes and citations shown below. Character knowledge stays unchanged.'}</p>
        <pre className="whitespace-pre-wrap">{JSON.stringify(approval.chatConsultation.frozen.rows, null, 2)}</pre>
      </>}
      {approval.chatConsultation.legacyTurns !== undefined && <p>{zh ? '此次披露轮数' : 'Turns in this disclosure'} {approval.chatConsultation.legacyTurns}</p>}
    </div>}
    {approval.chatBuild && <div className="mt-2 max-h-72 space-y-2 overflow-auto whitespace-pre-wrap break-words text-sm">
      <p className="font-medium">{approval.chatBuild.title} · #{approval.chatBuild.buildNumber}</p>
      {approval.chatBuild.previewHash && <code className="text-xs">{approval.chatBuild.previewHash}</code>}
      {approval.chatBuild.page && <p>{({ characters: zh ? '人物快照' : 'Character snapshots', scenes: zh ? '场景与规则' : 'Scenes and rules',
        media: zh ? '人物与场景素材' : 'Character and scene media' })[approval.chatBuild.page]}</p>}
      {approval.chatBuild.asset && <p>{approval.chatBuild.asset.name} · {approval.chatBuild.asset.source} · {approval.chatBuild.asset.license}</p>}
      {approval.chatBuild.opening && <>
        <p className="font-medium">{approval.chatBuild.opening.title}</p><p>{approval.chatBuild.opening.pitch}</p>
        <details><summary>{zh ? '查看开场局面和知情范围' : 'Inspect the opening and who knows each fact'}</summary>
          <pre className="whitespace-pre-wrap">{JSON.stringify(approval.chatBuild.opening.situation, null, 2)}</pre>
        </details>
      </>}
      {chatPictures?.map(({ asset, original, uses }) => <article key={asset.assetKey} className="space-y-1 rounded border border-border p-2">
        <p className="font-medium">{asset.name}</p>
        <p>{uses.map(use => `${use.subject} · ${({ avatar: zh ? '头像' : 'Avatar', portrait: zh ? '在场立绘' : 'Portrait',
          background: zh ? '场景背景' : 'Scene background' })[use.kind]}`).join(' / ')}</p>
        <ChatBuildOriginalImage original={original} alt={asset.altText} onLoad={() => setChatImagesViewed(previous => new Set([...previous, asset.assetKey]))}
          onError={() => setChatImagesViewed(previous => new Set([...previous].filter(key => key !== asset.assetKey)))} />
        <p>{asset.source} · {asset.license}</p>
      </article>)}
    </div>}
    {chatPictures && <label className="mt-3 flex items-start gap-2 text-sm">
      <input type="checkbox" className="mt-1" disabled={!chatPicturesComplete} checked={visualInspectionConfirmed}
        onChange={event => setVisualInspectionConfirmed(event.currentTarget.checked)} />
      {zh ? '我已查看每张原图，并确认来源、许可和对应角色或场景用途。' : 'I inspected each original image and confirmed its source, license, and role or scene use.'}
    </label>}
    <InteractiveWorkReviewDetails approval={approval} zh={zh} />
    {approval.ttrpgOpen?.audio && <TableAudioApproval app={app} id={approval.operationId} mode={approval.ttrpgOpen.audio}
      zh={zh} onChange={setTableAudio} />}
    {approval.candidate && <p className="mt-2 break-all text-sm">
      {zh ? '运行' : 'Run'} #{approval.candidate.runId} · <code>{approval.candidate.hash}</code>
    </p>}
    {approval.worldRevision && <div className="mt-2 break-all text-sm">
      {!!approval.worldRevision.sections?.length && <p>{approval.worldRevision.sections.join(' · ')}</p>}
      <p>{zh ? '修订校验' : 'Revision hash'} <code>{approval.worldRevision.hash}</code></p>
    </div>}
    {approval.format && <p className="mt-2 text-sm">{zh ? '导出格式' : 'Export format'} <strong>{approval.format}</strong></p>}
    {approval.view && <p className="mt-2 text-sm">{zh ? VIEW_NAMES[approval.view] : approval.view}</p>}
    {approval.search && <div className="mt-2 space-y-1 break-words text-sm">
      <p>{zh ? '类型' : 'Content type'} · {zh ? SEARCH_NAMES[approval.search.kind ?? 'all'] : approval.search.kind ?? 'all'}</p>
      <p>{zh ? '搜索词' : 'Search text'} · {approval.search.query}</p>
    </div>}
    {approval.metadata && <div className="mt-2 max-h-56 overflow-auto whitespace-pre-wrap break-words text-sm">
      {approval.metadata.title !== undefined && <p>{zh ? '新名称' : 'New title'} · {approval.metadata.title}</p>}
      {approval.metadata.description !== undefined && <p>{approval.metadata.description || (zh ? '简介将被清空' : 'The description will be cleared')}</p>}
    </div>}
    {approval.appearance && <div className="mt-2 space-y-1 break-words text-sm">
      <p>{APPEARANCE_NAMES[approval.appearance.typographyProperty ?? approval.appearance.setting][zh ? 'zh' : 'en']}</p>
      <p>{zh ? '当前' : 'Current'} · {approval.appearance.current}</p>
      <p>{zh ? '将改为' : 'Change to'} · {approval.appearance.desired ?? (zh ? '当前主题默认' : 'Theme default')}</p>
    </div>}
    {approval.account && <p className="mt-2 text-sm">{({
      'open-login': zh ? '打开 StoryForge 邮箱验证界面。请在应用中填写邮箱和验证码。' : 'Open StoryForge email verification and enter your email and code in the app.',
      'open-existing-work': zh ? '从登录页进入本机已有作品。进入后请在工作台重新授权。' : 'Open existing work on this device. Authorize again in the workbench.',
      'sign-out': zh ? '退出当前本机账号。StoryForge 会撤销这个账号的连接并返回登录界面。' : 'Sign out locally. StoryForge revokes this account’s connections and opens the login screen.',
    })[approval.account.action]}</p>}
    {approval.clientUpdate && <div className="mt-2 space-y-1 text-sm">
      <p>{zh ? '运行版本' : 'Running version'} · {approval.clientUpdate.expected.currentVersion}</p>
      {approval.clientUpdate.expected.version && <p>{zh ? '更新版本' : 'Update version'} · {approval.clientUpdate.expected.version}</p>}
      <p>{({
        check: zh ? '通过客户端检查官方发行版本。' : 'Check official releases through the desktop client.',
        download: zh ? '在系统对话框中确认后，客户端会下载更新。' : 'The client downloads the update after you confirm in the system dialog.',
        install: zh ? '客户端将保存待写入的编辑。请先结束生成任务，再在系统对话框中确认退出并安装。重启后可重新授权并查询原操作。'
          : 'The client saves pending edits. Finish generation tasks before confirming the exit and install in the system dialog. Reauthorize after restart to check the original operation.',
      })[approval.clientUpdate.action]}</p>
    </div>}
    {approval.promptAsset && <div className="mt-2 space-y-1 break-words text-sm">
      <p>{PROMPT_ASSET_ACTIONS[approval.promptAsset.kind][zh ? 'zh' : 'en']} · {approval.promptAsset.target}</p>
      <p>{zh ? '模板模块' : 'Template module'} · {approval.promptAsset.moduleKey}</p>
      {'nextName' in approval.promptAsset && approval.promptAsset.nextName && <p>{zh ? '副本名称' : 'Copy name'} · {approval.promptAsset.nextName}</p>}
      {(approval.promptAsset.kind === 'activate' || approval.promptAsset.kind === 'restore-default') && approval.promptAsset.replacedActive &&
        <p>{zh ? '当前启用' : 'Currently active'} · {approval.promptAsset.replacedActive}</p>}
      {approval.promptAsset.kind === 'delete' && approval.promptAsset.active && <p>{zh
        ? '此模板当前已启用。删除后同模块将使用应用的默认选择。'
        : 'This template is active. The module will use the application’s default selection after deletion.'}</p>}
      {'content' in approval.promptAsset && approval.promptAsset.content && <details open>
        <summary>{zh ? '查看将保存的完整模板' : 'Review the complete template to save'}</summary>
        <pre className="max-h-56 overflow-auto whitespace-pre-wrap">{JSON.stringify(approval.promptAsset.content, null, 2)}</pre>
      </details>}
    </div>}
    {approval.libraryChange && <div className="mt-2 space-y-2 break-words text-sm">
      {approval.libraryChange.kind === 'genre' ? <>
        <p>{zh ? '切换本机题材包，按下列顺序激活模板' : 'Switch the local genre and activate these templates in order'}
          {' · '}{approval.libraryChange.current} → {approval.libraryChange.genre}</p>
        <pre className="max-h-52 overflow-auto whitespace-pre-wrap">{approval.libraryChange.targets.map(item =>
          item.moduleKey + ' · ' + item.name + ' (#' + item.templateId + ')').join('\n')}</pre>
      </> : <>
        <p>{approval.libraryChange.kind === 'templates' ? (zh ? '导入未激活的个人模板' : 'Import inactive personal templates')
          : (zh ? '新增个人工作流' : 'Import new personal workflows')} · {approval.libraryChange.count}</p>
        <details><summary>{zh ? '核对完整内容' : 'Inspect all entries'}</summary>
          <pre className="max-h-52 overflow-auto whitespace-pre-wrap">{JSON.stringify(approval.libraryChange.items, null, 2)}</pre>
        </details>
      </>}
    </div>}
    {approval.libraryExport && <div className="mt-2 space-y-2 break-words text-sm">
      <p>{approval.libraryExport.library === 'templates' ? (zh ? '全部提示词模板' : 'All prompt templates') : (zh ? '全部工作流' : 'All workflows')}
        {' · '}{approval.libraryExport.names.length}</p>
      <p>{zh ? '包含个人条目。确认后，客户端可下载下列条目的完整原生 JSON。'
        : 'Includes personal entries. The client can download the full native JSON of the following items.'}</p>
      <pre className="max-h-52 overflow-auto whitespace-pre-wrap">{approval.libraryExport.names.join('\n')}</pre>
    </div>}
    {approval.experiment && <div className="mt-2 space-y-2 break-words text-sm">
      <p>{approval.experiment.name} · {approval.experiment.label} · {approval.experiment.group}</p>
      {approval.experiment.kind === 'run' ? <>
        <p>{zh ? '模型将接收下列内容，可能产生费用。本次仅生成一步。'
          : 'One model step sends the content below and may incur charges.'} {approval.experiment.template}</p>
        <pre className="max-h-56 overflow-auto whitespace-pre-wrap">{JSON.stringify(approval.experiment.messages, null, 2)}</pre>
      </> : <p>{approval.experiment.kind === 'skip' ? (zh ? '跳过此步' : 'Skip this step') : (zh ? '编辑实验草稿' : 'Edit the experiment draft')}</p>}
      {approval.experiment.original !== undefined && <pre className="max-h-36 overflow-auto whitespace-pre-wrap">
        {zh ? '原稿' : 'Original'} · {approval.experiment.original}</pre>}
      {approval.experiment.edited !== undefined && <pre className="max-h-36 overflow-auto whitespace-pre-wrap">
        {zh ? '修改稿' : 'Edited'} · {approval.experiment.edited}</pre>}
      {!!approval.experiment.invalidated.length && <p>{zh ? '新草稿将丢弃后续步骤' : 'Later steps removed from the new draft'}
        {' · '}{approval.experiment.invalidated.join(', ')}</p>}
      <label className="flex items-start gap-2"><input type="checkbox" checked={experimentEnabled}
        onChange={event => setExperimentEnabled(event.target.checked)} />
        {zh ? '仅本次启用提示词实验，并向客户端返回此步草稿。不会写入作品。'
          : 'Enable this experiment step once and share its draft with the client. No changes to the Work.'}</label>
    </div>}
    {approval.promptWorkflow && <div className="mt-2 space-y-1 break-words text-sm">
      <p>{PROMPT_WORKFLOW_ACTIONS[approval.promptWorkflow.kind][zh ? 'zh' : 'en']} · {approval.promptWorkflow.target}</p>
      <p>{zh ? '步骤数' : 'Steps'} · {approval.promptWorkflow.stepCount}</p>
      {'nextName' in approval.promptWorkflow && approval.promptWorkflow.nextName && <p>{zh ? '副本名称' : 'Copy name'} · {approval.promptWorkflow.nextName}</p>}
      {'content' in approval.promptWorkflow && approval.promptWorkflow.content && <details open>
        <summary>{zh ? '查看将保存的完整工作流' : 'Review the complete workflow to save'}</summary>
        <pre className="max-h-56 overflow-auto whitespace-pre-wrap">{JSON.stringify(approval.promptWorkflow.content, null, 2)}</pre>
      </details>}
    </div>}
    {approval.styleLearning && <div className="mt-2 space-y-1 break-words text-sm">
      <p>{STYLE_LEARNING_ACTIONS[approval.styleLearning.action][zh ? 'zh' : 'en']}</p>
      {!!approval.styleLearning.chapters?.length && <ul className="max-h-32 overflow-auto">
        {approval.styleLearning.chapters.map((chapter, index) => <li key={index}>{chapter}</li>)}
      </ul>}
      {approval.styleLearning.sourcePairCount !== undefined && <p>{approval.styleLearning.sourcePairCount} {zh ? '组已保存改稿对照' : 'saved before-and-after revisions'}</p>}
      {approval.styleLearning.runId !== undefined && <p>{zh ? '文风学习运行' : 'Style-learning run'} #{approval.styleLearning.runId}</p>}
      <p className="break-all"><code>{approval.styleLearning.digest}</code></p>
      {approval.styleLearning.profile && <pre className="max-h-56 overflow-auto whitespace-pre-wrap">{approval.styleLearning.profile}</pre>}
      {approval.styleLearning.action === 'abandon' && <p>{zh
        ? '若已发送模型请求，可能仍会消耗服务额度。'
        : 'A request already sent to the provider may still consume quota.'}</p>}
    </div>}
    {approval.styleProfile && <div className="mt-2 space-y-1 break-words text-sm">
      <p>{STYLE_PROFILE_ACTIONS[approval.styleProfile.action][zh ? 'zh' : 'en']}</p>
      <p className="break-all"><code>{approval.styleProfile.digest}</code></p>
      {approval.styleProfile.current !== undefined && <div>
        <p>{zh ? '当前' : 'Current'}</p>
        <pre className="max-h-32 overflow-auto whitespace-pre-wrap">{approval.styleProfile.current}</pre>
      </div>}
      {approval.styleProfile.proposed !== undefined && <div>
        <p>{zh ? '修改后' : 'Proposed'}</p>
        <pre className="max-h-32 overflow-auto whitespace-pre-wrap">{approval.styleProfile.proposed}</pre>
      </div>}
      {approval.styleProfile.discardedSamples && <p>{zh
        ? `将同时清除 ${approval.styleProfile.discardedSamples.revisions} 组改稿样本和 ${approval.styleProfile.discardedSamples.feedback} 条校准反馈。`
        : `This also clears ${approval.styleProfile.discardedSamples.revisions} revision samples and ${approval.styleProfile.discardedSamples.feedback} calibration records.`}</p>}
    </div>}
    {(approval.name === 'storyforge_document_reference_remove' || approval.name === 'storyforge_document_reference_analysis_discard') &&
      <p className="mt-2 text-sm text-text-secondary">{zh ? '项目备份保存可导出的记录。此操作会删除选中的分析分块和对应的本机原文。'
        : 'The project backup preserves exportable records. This action deletes the selected analysis chunks and their local source copies.'}</p>}
    {approval.referenceAnalysis && <div className="mt-2 space-y-1 break-words text-sm">
      <p>{approval.referenceAnalysis.title} · v{approval.referenceAnalysis.version} · {approval.referenceAnalysis.depth === 'deep'
        ? (zh ? '深层' : 'Deep') : (zh ? '浅层' : 'Quick')} · {approval.referenceAnalysis.completedChunks}/{approval.referenceAnalysis.expectedChunks} {zh ? '块' : 'chunks'}</p>
      <p>{approval.referenceAnalysis.action === 'resume'
        ? (zh ? '应用将用所列模型分析原文未完成的范围，可能消耗服务额度。结果在书架等待作者激活。'
          : 'The listed model will analyze unread source ranges and may consume quota. The result awaits activation in the bookshelf.')
        : approval.referenceAnalysis.action === 'read'
        ? (zh ? '确认后，客户端可读取此版本的报告和已保存的分块分析。' : 'Approval discloses this version’s report and stored chunk analyses to the client.')
        : (zh ? '确认后，当前作品会使用此版本提供创作参考。' : 'Approval makes this version available to the current work as a writing reference.')}</p>
      <p className="break-all"><code>{approval.referenceAnalysis.action === 'activate'
        ? approval.referenceAnalysis.activationRevision : approval.referenceAnalysis.reportRevision}</code></p>
      {approval.referenceAnalysis.summary && <details>
        <summary>{zh ? '查看此版本的实际总结' : 'View this version’s stored summary'}</summary>
        <pre className="max-h-36 overflow-auto whitespace-pre-wrap">{approval.referenceAnalysis.summary}</pre>
      </details>}
    </div>}
    {approval.referenceSource && <div className="mt-2 space-y-1 break-words text-sm">
      <p>{approval.referenceSource.title} · {approval.referenceSource.depth === 'deep' ? (zh ? '深层' : 'Deep') : (zh ? '浅层' : 'Quick')}</p>
      <p>{zh ? {
        'own-work': '本人原创', authorized: '已获授权', 'public-domain': '公版 / 明确许可', research: '研究资料', unknown: '来源待确认',
      }[approval.referenceSource.sourceKind] : approval.referenceSource.sourceKind} · {zh ? {
        'analysis-only': '仅分析', 'creative-reference': '创作参考', 'continuation-authorized': '已获续写授权',
      }[approval.referenceSource.usageScope] : approval.referenceSource.usageScope}</p>
      {approval.referenceSource.rightsNote && <p className="whitespace-pre-wrap">{approval.referenceSource.rightsNote}</p>}
      <label className="flex items-start gap-2">
        <input type="checkbox" className="mt-1" disabled={!approval.file} checked={referenceRightsConfirmed}
          onChange={event => setReferenceRightsConfirmed(event.target.checked)} />
        {zh ? '我确认此文件的来源和使用范围。' : 'I confirm the source and intended use of this file.'}
      </label>
    </div>}
    {approval.styleCalibration && <div className="mt-2 space-y-2 break-words text-sm">
      <p>{STYLE_CALIBRATION_ACTIONS[approval.styleCalibration.action][zh ? 'zh' : 'en']}</p>
      <p className="break-all"><code>{approval.styleCalibration.digest}</code></p>
      {approval.styleCalibration.source && <div>
        <p>{zh ? '原文' : 'Source text'}</p>
        <pre className="max-h-36 overflow-auto whitespace-pre-wrap">{approval.styleCalibration.source}</pre>
      </div>}
      {approval.styleCalibration.result && <div>
        <p>{zh ? '将保存的校准稿' : 'Calibration draft to save'}</p>
        <pre className="max-h-36 overflow-auto whitespace-pre-wrap">{approval.styleCalibration.result}</pre>
      </div>}
      {approval.styleCalibration.verdict && <p>{approval.styleCalibration.verdict === 'closer'
        ? (zh ? '更接近当前文风' : 'Closer to the intended style')
        : (zh ? '仍需调整' : 'Needs adjustment')}</p>}
      {approval.styleCalibration.note && <p className="whitespace-pre-wrap">{approval.styleCalibration.note}</p>}
    </div>}
    {approval.modelSettings && <div className="mt-2 space-y-1 break-words text-sm">
      <p>{MODEL_SETTING_NAMES[approval.modelSettings.kind][zh ? 'zh' : 'en']} · {approval.modelSettings.target}</p>
      {approval.modelSettings.current && <p>{zh ? '当前' : 'Current'} · {approval.modelSettings.current}</p>}
      {approval.modelSettings.next && <p>{zh ? '将改为' : 'Change to'} · {approval.modelSettings.next}</p>}
      {approval.modelSettings.destination && <p>{zh ? '连接目标' : 'Connection destination'} · {approval.modelSettings.destination}</p>}
      {approval.modelSettings.kind === 'connection-test' && <>
        <p>{zh ? '实际发送的固定文本' : 'Fixed text to send'} · {approval.modelSettings.prompt}</p>
        <p>{zh ? '可能消耗少量模型额度。' : 'This may consume a small amount of model quota.'}</p>
      </>}
      {approval.modelSettings.kind === 'metadata-refresh' && <p>{approval.modelSettings.metadata === 'models'
        ? (zh ? '请求模型列表' : 'Request model list')
        : (zh ? '读取所选模型的容量证据' : 'Request capacity evidence for the selected model')}</p>}
      {approval.modelSettings.kind === 'remember-credential' && <p>{zh
        ? '此选项决定聊天和语义检索密钥保存在浏览器本地，还是只保存到当前会话结束。'
        : 'This setting keeps chat and embedding credentials in this browser or limits them to the current session.'}</p>}
      {approval.modelSettings.kind === 'codex-control' && <p>{approval.modelSettings.action === 'login'
        ? (zh ? '准备登录链接，由你在模型设置中打开。' : 'Prepare a sign-in link for you to open in model settings.')
        : (zh ? `停止此连接，并中止当前 ${approval.modelSettings.activeRequestCount} 个请求。`
          : `Stop this connection and interrupt its ${approval.modelSettings.activeRequestCount} active requests.`)}</p>}
      {!!approval.modelSettings.affectedRoutes.length && <p>{zh ? '受影响的任务路由' : 'Affected task routes'} · {approval.modelSettings.affectedRoutes.join(' · ')}</p>}
      {approval.modelSettings.affectsCover && <p>{zh ? '此预设用于作品封面。' : 'This preset is used for work covers.'}</p>}
    </div>}
    {approval.comparisonClipboard && <div className="mt-2 space-y-1 break-words text-sm">
      <p>{approval.comparisonClipboard.label}</p>
      <p>{approval.comparisonClipboard.side === 'original'
        ? (zh ? '复制完整原文' : 'Copy the entire original')
        : (zh ? '复制完整候选正文' : 'Copy the entire candidate')} · {approval.comparisonClipboard.bytes.toLocaleString()} {zh ? '字节' : 'bytes'}</p>
    </div>}
    {approval.liveEditor && <div className="mt-2 space-y-1 break-words text-sm">
      <p>{approval.liveEditor.title} · {EDITOR_MODE_LABELS[approval.liveEditor.mode][zh ? 'zh' : 'en']}</p>
      {chapterContext ? <>
        <p>{CHAPTER_CONTEXT_LABELS[chapterContext.operation][zh ? 'zh' : 'en']} · {zh
          ? `包含 ${chapterContext.packet.sourceRefs.length} 条来源引用`
          : `${chapterContext.packet.sourceRefs.length} source references`}</p>
        <pre className="max-h-56 overflow-auto whitespace-pre-wrap break-words rounded bg-bg-base p-3 text-xs"
          aria-label={zh ? '将共享的上下文原文' : 'Context text to share'}>{chapterContext.packet.content}</pre>
      </> : approval.liveEditor.targetMode ? <>
        <p>{zh ? '切换到' : 'Switch to'} · {EDITOR_MODE_LABELS[approval.liveEditor.targetMode][zh ? 'zh' : 'en']}</p>
        <p>{zh ? '先保存当前章节草稿，再切换此窗口的编辑模式。' : 'Save the current chapter draft before changing the editor mode in this window.'}</p>
        {(approval.liveEditor.mode === 'richtext' || approval.liveEditor.targetMode === 'richtext') &&
          <p>{zh ? '在富文本与 Markdown 之间切换会开始新的撤销历史。'
            : 'Switching between rich text and Markdown starts a new undo history.'}</p>}
      </> : editorPosition ? <>
        <p>{editorPosition.kind === 'chapter' && editorPosition.placement === 'select'
          ? (zh ? '选择整章正文' : 'Select the entire chapter')
          : EDITOR_POSITION_LABELS[editorPosition.placement][zh ? 'zh' : 'en']}</p>
        {editorPosition.quote && <pre className="max-h-56 overflow-auto whitespace-pre-wrap break-words rounded bg-bg-base p-3 text-xs"
          aria-label={zh ? '定位的原文' : 'Quote location'}>{editorPosition.quote.before}<mark
            className="bg-accent/20 text-text-primary">{editorPosition.quote.text}</mark>{editorPosition.quote.after}</pre>}
      </> : editorInsertion ? <>
        <p>{approval.liveEditor.mode === 'richtext' ? (zh ? '在光标处插入纯文本' : 'Insert plain text at the caret')
          : (zh ? '在光标处插入 Markdown' : 'Insert Markdown at the caret')}</p>
        <pre className="whitespace-pre-wrap break-words rounded bg-bg-base p-3 text-xs"
          aria-label={zh ? '光标位置' : 'Caret location'}>{editorInsertion.before}<span className="font-bold text-accent"
            aria-label={zh ? '光标' : 'Caret'}>│</span>{editorInsertion.after}</pre>
        <pre className="max-h-56 overflow-auto whitespace-pre-wrap break-words rounded bg-bg-base p-3 text-xs"
          aria-label={zh ? '将插入的文字' : 'Text to insert'}>{editorInsertion.text}</pre>
      </> : editorFormat ? <>
        <p>{EDITOR_FORMAT_LABELS[editorFormat.command.kind][zh ? 'zh' : 'en']}
          {editorFormat.command.kind === 'heading' && <> · H{editorFormat.command.level}</>}
          {'color' in editorFormat.command && <> · {editorFormat.command.color === null
            ? (zh ? '清除' : 'Clear')
            : <><span aria-hidden="true" className="inline-block size-3 rounded border border-border"
              style={{ backgroundColor: editorFormat.command.color }} /> <code>{editorFormat.command.color}</code></>}</>}
        </p>
        <p>{editorFormat.target === 'selection' ? (zh ? '当前选中文字' : 'Current text selection')
          : (zh ? '当前段落范围' : 'Current paragraph range')}</p>
        <pre className="max-h-56 overflow-auto whitespace-pre-wrap break-words rounded bg-bg-base p-3 text-xs"
          aria-label={zh ? '排版作用范围' : 'Formatting scope'}>{editorFormat.text || (zh ? '空段落' : 'Empty paragraph')}</pre>
        {editorFormat.replacesText && <p>{zh ? '插入操作会替换选中的文字。' : 'Insertion replaces the selected text.'}</p>}
      </> : approval.liveEditor.selection ? <>
        <p>{approval.liveEditor.saved ? (zh ? '已保存正文的选区' : 'Selection from the saved chapter') : (zh ? '编辑中草稿的选区' : 'Selection from the live draft')}</p>
        <pre className="max-h-56 overflow-auto whitespace-pre-wrap break-words rounded bg-bg-base p-3 text-xs"
          aria-label={approval.liveEditor.action === 'replace' ? (zh ? '将替换的原文' : 'Original text to replace')
            : (zh ? '将共享的选中文字' : 'Selected text to share')}>{approval.liveEditor.selection.text}</pre>
        {approval.liveEditor.replacement !== undefined && <>
          <p>{approval.liveEditor.replacement === '' ? (zh ? '删除这段选中的正文。' : 'Delete the selected text.')
            : approval.liveEditor.mode === 'richtext' ? (zh ? '以纯文本替换' : 'Replace with plain text')
            : (zh ? '以 Markdown 替换' : 'Replace with Markdown')}</p>
          {approval.liveEditor.replacement !== '' && <pre className="max-h-56 overflow-auto whitespace-pre-wrap break-words rounded bg-bg-base p-3 text-xs"
            aria-label={zh ? '替换为' : 'Replacement text'}>{approval.liveEditor.replacement}</pre>}
        </>}
      </> : <p>{approval.liveEditor.action === 'undo'
        ? (zh ? '在当前编辑器撤销一步，结果进入正文的自动保存流程。' : 'Undo one step in this editor. The chapter’s normal autosave handles the result.')
        : (zh ? '在当前编辑器重做一步，结果进入正文的自动保存流程。' : 'Redo one step in this editor. The chapter’s normal autosave handles the result.')}</p>}
    </div>}
    {approval.usageClear && <div className="mt-2 space-y-1 break-words text-sm">
      <p>{approval.usageClear.target.kind === 'device' ? (zh ? '本机此浏览器配置的全部消耗记录' : 'All usage records in this browser profile')
        : `${approval.usageClear.title ?? (zh ? '所选本机工作区' : 'Selected local workspace')} · ${approval.usageClear.target.workspaceUid}`}</p>
      <p>{zh ? `将清空 ${approval.usageClear.recordCount.toLocaleString()} 条消耗记录。此操作不可撤销。`
        : `${approval.usageClear.recordCount.toLocaleString()} usage records will be cleared. This action cannot be undone.`}</p>
    </div>}
    {connectionEdit && modelConnectionDraft && <div className="mt-3 grid gap-2 text-sm">
      <label className="grid gap-1">
        {zh ? '模型服务提供商' : 'Model provider'}
        <select value={modelConnectionDraft.provider} onChange={event => {
          const provider = connectionEdit.providers.find(option => option === event.target.value)
          if (!provider) return
          const defaults = PROVIDER_PRESETS[provider]
          setModelConnectionDraft({ provider, baseUrl: defaults?.baseUrl ?? '', model: defaults?.model ?? '',
            credential: 'keep', apiKey: '' })
        }}>
          {connectionEdit.providers.map(provider => <option key={provider} value={provider}>{provider}</option>)}
        </select>
      </label>
      {modelConnectionDraft.provider !== 'codex' && <label className="grid gap-1">
        {zh ? '模型服务地址' : 'Service base URL'}
        <input value={modelConnectionDraft.baseUrl} autoComplete="off" spellCheck={false} onChange={event =>
          setModelConnectionDraft({ ...modelConnectionDraft, baseUrl: event.target.value })} />
      </label>}
      <label className="grid gap-1">
        {zh ? '模型标识' : 'Model identifier'}
        <input value={modelConnectionDraft.model} autoComplete="off" spellCheck={false} onChange={event =>
          setModelConnectionDraft({ ...modelConnectionDraft, model: event.target.value })} />
      </label>
      {modelConnectionDraft.provider !== 'codex' && <label className="grid gap-1">
        {zh ? '连接密钥' : 'Connection credential'}
        <select value={modelConnectionDraft.credential} onChange={event => {
          const credential = event.target.value
          if (credential === 'keep' || credential === 'replace' || credential === 'clear') {
            setModelConnectionDraft({ ...modelConnectionDraft, credential, apiKey: '' })
          }
        }}>
          <option value="keep">{zh ? '沿用匹配此连接的密钥' : 'Keep the credential if it matches this connection'}</option>
          <option value="replace">{zh ? '填写新密钥' : 'Enter a new credential'}</option>
          <option value="clear">{zh ? '清空密钥' : 'Clear the credential'}</option>
        </select>
        {connectionEdit.hasKey && modelConnectionDraft.credential === 'keep' && <span>{zh
          ? '更换到其他连接后需配置该连接的密钥。' : 'A different connection needs its own credential.'}</span>}
      </label>}
      {modelConnectionDraft.provider !== 'codex' && modelConnectionDraft.credential === 'replace' && <label className="grid gap-1">
        {zh ? '新密钥，仅在本机填写' : 'New credential, entered locally'}
        <input type="password" value={modelConnectionDraft.apiKey} autoComplete="off" onChange={event =>
          setModelConnectionDraft({ ...modelConnectionDraft, apiKey: event.target.value })} />
      </label>}
    </div>}
    {approval.importedAdaptation && <div className="mt-2 space-y-2 break-words text-sm">
      <p>{zh ? ADAPTATION_PRODUCTS[approval.importedAdaptation.target.medium] : approval.importedAdaptation.target.medium}
        {' · '}{approval.importedAdaptation.title}</p>
      <p>{approval.importedAdaptation.sourceTitle ?? (approval.importedAdaptation.title + ' · 原作')}</p>
      <details>
        <summary>{zh ? '核对改编目标' : 'Review adaptation settings'}</summary>
        <pre className="max-h-48 overflow-auto whitespace-pre-wrap">{JSON.stringify(approval.importedAdaptation.target.targetSpec, null, 2)}</pre>
      </details>
      {approval.importedAdaptation.original && <details>
        <summary>{zh ? '核对原作正文' : 'Review the original manuscript'}</summary>
        <pre className="max-h-48 overflow-auto whitespace-pre-wrap">{approval.importedAdaptation.original.text}</pre>
      </details>}
    </div>}
    {approval.adaptation && <div className="mt-2 max-h-56 space-y-1 overflow-auto break-words text-sm">
      <p>{zh ? ADAPTATION_PRODUCTS[approval.adaptation.medium] : approval.adaptation.medium}
        {approval.adaptation.title && <> · {approval.adaptation.title}</>}</p>
      <p>{approval.adaptation.unitCount} {zh ? '个来源单元' : 'source units'}
        {approval.adaptation.writtenChapterCount !== undefined && <> · {approval.adaptation.writtenChapterCount} {zh ? '个有正文的章节' : 'chapters with text'}</>}</p>
      <ul>{approval.adaptation.labels.map((label, index) => <li key={index}>{label}</li>)}</ul>
      <p className="break-all">{zh ? '来源校验' : 'Source hash'} <code>{approval.adaptation.hash}</code></p>
      {approval.adaptation.targetSpec && <details>
        <summary>{zh ? '查看实际改编设置' : 'View adaptation settings'}</summary>
        <pre className="whitespace-pre-wrap">{JSON.stringify(approval.adaptation.targetSpec, null, 2)}</pre>
      </details>}
    </div>}
    {approval.document && <div className="mt-2 space-y-1 break-words text-sm">
      {approval.document.filename && <p>{approval.document.filename}</p>}
      {archivingDocument ? <p>{zh ? '原件将存档在当前作品' : 'The original stays in this work’s local archive'}</p>
        : approval.document.target && <p>{approval.document.target === 'reference'
        ? (zh ? '当前作品的项目参考' : 'Reference in the current work')
        : (zh ? '当前作品与世界' : 'Current work and world')}
      {approval.document.worldGroupName && <> · {approval.document.worldGroupName}</>}
      {approval.document.depth && <> · {zh ? (approval.document.depth === 'deep' ? '深度分析' : '浅层分析') : approval.document.depth}</>}</p>}
      {approval.document.chunkIndex !== undefined && <p>{zh ? '分块' : 'Chunk'} {approval.document.chunkIndex + 1}
        {approval.document.charCount != null && <> · {approval.document.charCount.toLocaleString()} {zh ? '字符' : 'characters'}</>}</p>}
      {choosingDocument && !archivingDocument && <p>{approval.document.manualChunkChars === undefined
        ? (zh ? '自动分块' : 'Automatic chunking')
        : (zh ? `手动分块，每块目标 ${approval.document.manualChunkChars.toLocaleString()} 字符`
          : `Manual chunking, aiming for ${approval.document.manualChunkChars.toLocaleString()} characters per chunk`)}</p>}
      {restoringDocumentOriginal && <p>{zh
        ? '确认后将原件存回这个导入会话。'
        : 'Restore the original file to this import session.'}</p>}
      {approval.document.hash && <p className="break-all">SHA-256 <code>{approval.document.hash}</code></p>}
      {approval.name === 'storyforge_document_import_parse_next' && <p>{zh
        ? '应用会将这个原文分块发送给所列模型，可能产生费用。结果会保留为待采纳的候选。'
        : 'The listed model receives this source chunk and may incur charges. The result awaits adoption.'}</p>}
      {approval.document.hasReviewedEdits && <p>{zh
        ? '本次确认会保存预览中的修订内容。词条候选保留原有出处，等导入完成后单独审查。'
        : 'This approval saves the edited result shown below. Setting entries keep their original evidence for a separate review when the import finishes.'}</p>}
      {approval.name === 'storyforge_document_import_reference_analysis_start' && <p>{approval.document.depth === 'deep'
        ? (zh ? '原生深层分析会把原分块发送给所列模型。结果等待另行激活。' : 'Deep analysis sends the original chunks to the listed model. Activation requires a separate decision.')
        : (zh ? '沿用已确认的写作技法。如果产出分析，项目参考会激活这个浅层版本。' : 'The app uses the reviewed techniques and activates the shallow version when analysis is available.')}</p>}
      {approval.name === 'storyforge_document_import_apply_to_project' && <p>{zh
        ? '将预览中的世界观、角色与大纲按原生导入规则写入目标设定库。'
        : 'StoryForge applies the reviewed setting, characters and outline to this destination through the native importer.'}</p>}
      {approval.name === 'storyforge_document_import_codex_review' && <p>{zh
        ? '向连接客户端披露此报告的词条候选、支持引文、可用分类及同名匹配。'
        : 'Share the report’s proposed entries, supporting quotes, categories, and same-name matches with the connected client.'}</p>}
      {approval.name === 'storyforge_document_import_codex_adopt' && <p>{zh
        ? '将列出的候选写入所选世界。对同一分类下的同名词条，只补空字段并合并标签。'
        : 'Adopt the listed candidates into this world. Same-name entries in the same category receive missing fields and additional tags.'}</p>}
      {approval.name === 'storyforge_document_import_apply_to_reference' && <p>{approval.document.depth === 'deep'
        ? (zh ? '沿用已采纳的原文分块，在该参考上启动深层分析。结果等待另行激活。'
          : 'Reuse the approved source chunks for deep analysis of this reference. Activation requires a separate decision.')
        : (zh ? '沿用已确认的写作技法，在该参考上生成浅层分析。'
          : 'Create a shallow analysis for this reference using the reviewed techniques.')}</p>}
      {approval.document.cleanup && <p>{zh
        ? `将删除此会话与 ${approval.document.cleanup.logCount} 条本机日志${approval.document.cleanup.originalBytes == null ? '' : `及原文件（${approval.document.cleanup.originalBytes.toLocaleString()} 字节）`}。保留已入库的项目内容。`
        : `Delete this session and ${approval.document.cleanup.logCount} local logs${approval.document.cleanup.originalBytes == null ? '' : `, along with the original file (${approval.document.cleanup.originalBytes.toLocaleString()} bytes)`}. Adopted project content is retained.`}</p>}
      {approval.document.responseExcerpt !== undefined && <details open>
        <summary>{zh ? '查看原始答复开头' : 'Preview the start of the original response'}</summary>
        <pre className="max-h-48 overflow-auto whitespace-pre-wrap">{approval.document.responseExcerpt}</pre>
      </details>}
      {!!approval.document.characterMatches?.length && <div>
        <p>{zh ? '以下同名角色将按原生规则追加文字' : 'Import will append text to these same-name characters'}</p>
        <ul>{approval.document.characterMatches.map(character => <li key={character.id}>#{character.id} · {character.name}</li>)}</ul>
      </div>}
      {approval.document.candidateResult && <details open>
        <summary>{zh ? '查看本次采纳的完整候选' : 'Review the exact candidate'}</summary>
        <pre className="max-h-48 overflow-auto whitespace-pre-wrap">{JSON.stringify(approval.document.candidateResult, null, 2)}</pre>
      </details>}
    </div>}
    {approval.chapterOpening && <div className="mt-2 space-y-1 break-words text-sm">
      <p>{approval.chapterOpening.title} · {zh ? '章纲' : 'Outline'} #{approval.chapterOpening.outlineNodeId}</p>
      {approval.chapterOpening.chapterId == null
        ? <p>{zh ? '将为此章纲建立所属作品的空白正文。' : 'An empty manuscript will be created for this outline in the authorized work.'}</p>
        : <p>{zh ? '使用已保存正文' : 'Use the saved manuscript'} #{approval.chapterOpening.chapterId}</p>}
      {approval.chapterOpening.openEditor && <p>{zh ? '在此窗口打开章节编辑器。' : 'Open the chapter editor in this window.'}</p>}
    </div>}
    {approval.authorText && <AuthorTextReview edit={approval.authorText} zh={zh} />}
    {approval.outline && <OutlineChangeReview outline={approval.outline} zh={zh} />}
    {approval.outlineGeneration && <div className="mt-2 max-h-72 space-y-2 overflow-auto break-words text-sm">
      <p>{(zh ? { start: '生成待确认候选', candidate: '披露原候选', response: '披露模型原答',
        adopt: '写入以下大纲', reject: '拒绝本次候选', stop: '停止本次大纲生成' } : {
        start: 'Generate an outline for review', candidate: 'Disclose the original candidate', response: 'Disclose the original model response',
        adopt: 'Save the outline below', reject: 'Reject this candidate', stop: 'Stop this outline run',
      })[approval.outlineGeneration.action]}</p>
      <p className="font-medium">{(zh ? { volumes: '新增卷纲', 'single-volume': '指定卷的摘要',
        chapters: '指定卷的章纲', 'single-chapter': '指定章的摘要' } : {
        volumes: 'New volume outlines', 'single-volume': 'Selected volume summary',
        chapters: 'Chapter outlines for the selected volume', 'single-chapter': 'Selected chapter summary',
      })[approval.outlineGeneration.kind]}{approval.outlineGeneration.target && ' · ' + approval.outlineGeneration.target}
      {approval.outlineGeneration.template && ' · ' + approval.outlineGeneration.template}</p>
      {approval.outlineGeneration.items?.map((item, index) => <details key={index} open={approval.outlineGeneration?.items?.length === 1}>
        <summary>{item.title}</summary><p className="whitespace-pre-wrap">{item.summary}</p>
      </details>)}
      {approval.outlineGeneration.instruction && <p className="whitespace-pre-wrap">{approval.outlineGeneration.instruction}</p>}
      {approval.outlineGeneration.prompt && <details><summary>{zh ? '本次提示词参数和改写' : 'Prompt parameters and overrides'}</summary>
        <pre className="whitespace-pre-wrap">{JSON.stringify(approval.outlineGeneration.prompt, null, 2)}</pre></details>}
    </div>}
    {approval.outlineBatch && <div className="mt-2 max-h-72 space-y-2 overflow-auto break-words text-sm">
      <p>{(zh ? { start: '生成待确认候选', candidate: '披露原候选', response: '披露模型原答', adopt: '按原卷顺序写入所列章纲',
        reject: '拒绝本次待确认章纲', stop: '停止本次跨卷生成' } : {
        start: 'Generate candidates for review', candidate: 'Disclose the original candidate', response: 'Disclose the original model response',
        adopt: 'Save the listed outlines in volume order', reject: 'Reject the pending outlines', stop: 'Stop this batch',
      })[approval.outlineBatch.action]}{approval.outlineBatch.template && ' · ' + approval.outlineBatch.template}</p>
      {approval.outlineBatch.volumes.map(volume => <section key={volume.volumeId}>
        <p className="font-medium">#{volume.volumeId} · {volume.title}
          {volume.chapterCount !== undefined && (zh ? ` · ${volume.chapterCount} 章` : ` · ${volume.chapterCount} chapters`)}</p>
        {volume.chapters?.map((chapter, index) => <details key={index}><summary>{chapter.title}</summary>
          <p className="whitespace-pre-wrap">{chapter.summary}</p></details>)}
      </section>)}
      {approval.outlineBatch.instruction && <p className="whitespace-pre-wrap">{approval.outlineBatch.instruction}</p>}
      {approval.outlineBatch.prompt && <details><summary>{zh ? '本次提示词参数和改写' : 'Prompt parameters and overrides'}</summary>
        <pre className="whitespace-pre-wrap">{JSON.stringify(approval.outlineBatch.prompt, null, 2)}</pre></details>}
    </div>}
    {approval.detailedScene && <DetailedSceneChangeReview scene={approval.detailedScene} zh={zh} />}
    {approval.cloudBackupRestore && <div className="mt-2 space-y-1 break-words text-sm">
      <p>{zh ? '将使用以下 GitHub 备份创建独立工作区。' : 'StoryForge will restore this GitHub backup into a separate workspace.'}</p>
      <p>{approval.cloudBackupRestore.projectName ?? approval.cloudBackupRestore.filename} · GitHub @{approval.cloudBackupRestore.account}</p>
      <p>{approval.cloudBackupRestore.filename} · {approval.cloudBackupRestore.size.toLocaleString()} {zh ? '字节' : 'bytes'}</p>
      <p className="break-all">{zh ? '修订' : 'Revision'} <code>{approval.cloudBackupRestore.revision}</code></p>
      <p className="break-all">SHA-256 <code>{approval.cloudBackupRestore.sourceSha256}</code></p>
      {approval.cloudBackupRestore.warnings.map(warning => <p key={warning} className="text-warning">{warning}</p>)}
    </div>}
    {approval.cloudBackupUpload && <div className="mt-2 space-y-1 break-words text-sm">
      <p>{zh ? '将以明文把以下完整工作区 JSON 上传到 GitHub 私密 Gist。' : 'StoryForge will upload this full workspace as plaintext JSON to a secret GitHub Gist.'}</p>
      <p>{approval.cloudBackupUpload.projectName} · GitHub @{approval.cloudBackupUpload.account}</p>
      <p>{new Date(approval.cloudBackupUpload.capturedAt).toLocaleString()}</p>
      <p>{approval.cloudBackupUpload.filename} · {approval.cloudBackupUpload.size.toLocaleString()} {zh ? '字节' : 'bytes'}</p>
      <p className="break-all">SHA-256 <code>{approval.cloudBackupUpload.sourceSha256}</code></p>
      <p className="break-all">{approval.cloudBackupUpload.previousRevision ? <>
        {zh ? '更新当前云备份' : 'Update the existing backup'} · <code>{approval.cloudBackupUpload.previousRevision}</code>
      </> : (zh ? '创建新的云备份' : 'Create a new cloud backup')}</p>
    </div>}
    {approval.cloudBackupEndWaiting && <div className="mt-2 space-y-1 break-words text-sm">
      <p>{zh ? '结束等待后可以另行批准新备份。GitHub 可能已经收到了这次上传。' : 'Ending the wait permits a separate new backup approval. GitHub may have already accepted this upload.'}</p>
      <p>GitHub @{approval.cloudBackupEndWaiting.account} · {new Date(approval.cloudBackupEndWaiting.dispatchedAt).toLocaleString()}</p>
      <p className="break-all">SHA-256 <code>{approval.cloudBackupEndWaiting.sourceSha256}</code></p>
    </div>}
    {approval.cloudBackupControl && <div className="mt-2 space-y-2 text-sm">
      {approval.cloudBackupControl.account && <p>GitHub @{approval.cloudBackupControl.account}</p>}
      {connectingGitHub && <>
        <label className="grid gap-1">GitHub Personal Access Token
          <input type="password" autoComplete="off" spellCheck={false} value={githubConnectionDraft.token}
            onChange={event => setGitHubConnectionDraft({ ...githubConnectionDraft, token: event.target.value })} />
        </label>
        <label className="flex items-center gap-2">
          <input type="checkbox" checked={githubConnectionDraft.rememberOnDevice}
            onChange={event => setGitHubConnectionDraft({ ...githubConnectionDraft, rememberOnDevice: event.target.checked })} />
          {zh ? '在本机记住 GitHub Token' : 'Remember the GitHub token on this device'}
        </label>
      </>}
      {cloudBackupChange?.kind === 'disconnect' && <p>{zh ? '在本机断开 GitHub，并关闭自动云备份。' : 'Disconnect GitHub on this device and turn off automatic cloud backups.'}</p>}
      {cloudBackupChange?.kind === 'automatic' && <>
        <p>{cloudBackupChange.enabled ? (zh ? '开启本机自动云备份' : 'Turn on automatic cloud backups')
          : (zh ? '关闭本机自动云备份' : 'Turn off automatic cloud backups')}</p>
        {cloudBackupChange.enabled && <p>{zh ? '应用会定时将当前作品的完整工作区 JSON 推送到此 GitHub 账户。' : 'StoryForge will periodically send the active workspace’s full JSON to this GitHub account.'}</p>}
      </>}
    </div>}
    {approval.communitySubmission && <div className="mt-2 space-y-2 break-words text-sm">
      <p>{zh ? '以下内容将送交社区作品集审核。' : 'The community works collection will receive the following content for review.'}</p>
      <p>{approval.communitySubmission.account} · {approval.communitySubmission.destination}</p>
      <p>{approval.communitySubmission.publicPenName} · {approval.communitySubmission.license === 'cc-by-4.0'
        ? 'CC BY 4.0' : zh ? '保留所有权利' : 'All rights reserved'}</p>
      <p className="break-all">SHA-256 <code>{approval.communitySubmission.sha256}</code> · {approval.communitySubmission.byteLength.toLocaleString()} {zh ? '字节' : 'bytes'}</p>
      <CommunitySnapshotPreview snapshot={approval.communitySubmission.snapshot} />
      <label className="flex items-start gap-2">
        <input type="checkbox" checked={communityRightsConfirmed} onChange={event => setCommunityRightsConfirmed(event.target.checked)} />
        {zh ? '我有权提交并按所选许可公开这份内容。' : 'I have the rights to submit and publish this content under the selected license.'}
      </label>
    </div>}
    {approval.communityAction && <div className="mt-2 space-y-2 break-words text-sm">
      <p>{approval.communityAction.account} · {approval.communityAction.destination}</p>
      <p>{approval.communityAction.row.id} · {approval.communityAction.row.status} · {approval.communityAction.row.updated_at}</p>
      <p className="break-all">SHA-256 <code>{approval.communityAction.row.sha256}</code></p>
      {approval.communityAction.action.kind === 'appeal' && <p className="whitespace-pre-wrap">{approval.communityAction.action.reason}</p>}
    </div>}
    {approval.communityCreator && <div className="mt-2 space-y-2 break-words text-sm">
      <p>{approval.communityCreator.workTitle} · {approval.communityCreator.release.title} · v{approval.communityCreator.release.version}</p>
      <p className="break-all">{approval.communityCreator.destination} · {approval.communityCreator.release.releaseHash}</p>
      {approval.communityCreator.current && <p>{approval.communityCreator.current.title} · {approval.communityCreator.current.listingId}
        {' · '}{approval.communityCreator.current.status} · {approval.communityCreator.current.releaseHash}</p>}
      {approval.communityCreator.terms && approval.communityCreator.upload ? <>
        <p>{approval.communityCreator.current ? (zh ? '修订后重新送审' : 'Revise and resubmit') : (zh ? '新建发行申请' : 'Create submission')}</p>
        <strong>{approval.communityCreator.terms.title}</strong>
        <p className="whitespace-pre-wrap">{approval.communityCreator.terms.summary}</p>
        <p>CNY {(approval.communityCreator.terms.amountMinor / 100).toFixed(2)} · {zh ? '作者分成' : 'Creator share'} {approval.communityCreator.terms.creatorShareBps / 100}%</p>
        <p>{approval.communityCreator.terms.license.allowRemix ? (zh ? '允许派生' : 'Remix allowed') : (zh ? '禁止派生' : 'No remix')}
          {' · '}{approval.communityCreator.terms.license.requiresAttribution ? (zh ? '要求署名' : 'Attribution required') : (zh ? '无需署名' : 'Attribution optional')}
          {' · '}{zh ? '允许离线导出，禁止商业复用' : 'Offline export allowed, no commercial reuse'}
          {' · '}{approval.communityCreator.terms.license.licenseId} {approval.communityCreator.terms.license.licenseVersion}</p>
        <p className="break-all">{zh ? '完整分发包' : 'Full package'} · {approval.communityCreator.upload.bundleHash}
          {' · '}{approval.communityCreator.upload.mediaCount} {zh ? '项媒资' : 'media assets'} · {approval.communityCreator.upload.mediaBytes} B</p>
        {approval.communityCreator.upload.candidate && <p className="break-all">{zh ? '随包上传候选证据' : 'Included candidate evidence'} · {approval.communityCreator.upload.candidate.hash}</p>}
        <label className="flex items-start gap-2">
          <input type="checkbox" checked={communityRightsConfirmed} onChange={event => setCommunityRightsConfirmed(event.target.checked)} />
          {zh ? '我确认拥有分发权，同意按上述许可上传完整发行物，审核通过后公开。' : 'I hold distribution rights and consent to upload under these terms and publication after review.'}
        </label>
      </> : <p>{zh ? '撤回该发行申请。已导出的合法副本会保留。' : 'Withdraw this submission. Previously exported copies will remain.'}</p>}
    </div>}
    {approval.communityLfgChange && <CommunityLfgApproval review={approval.communityLfgChange} zh={zh} />}
    {approval.communityLfgRoom && <div className="mt-2 space-y-2 break-words text-sm">
      <p>{approval.communityLfgRoom.baseUrl}</p>
      <p>{approval.communityLfgRoom.postTitle} · {approval.communityLfgRoom.applicationId}</p>
      <p>{approval.communityLfgRoom.workTitle} · {approval.communityLfgRoom.releaseTitle} · <code>{approval.communityLfgRoom.releaseHash}</code></p>
      <p>{zh ? 'StoryForge 将在跑团页加载获准的席位。请在跑团页核对房间并确认加入。'
        : 'StoryForge loads the accepted seat in the tabletop page. Review the room there and confirm joining.'}</p>
    </div>}
    {approval.onlineSetup && <div className="mt-2 space-y-2 break-words text-sm">
      <p>{approval.onlineSetup.workTitle} · {approval.onlineSetup.roomId}</p>
      {approval.onlineSetup.displayName && <p>{zh ? '房间显示名' : 'Room display name'} · {approval.onlineSetup.displayName}</p>}
      <p>{zh ? '战役发行版本' : 'Published campaign'} · <code>{approval.onlineSetup.releaseHash}</code></p>
      {approval.onlineSetup.mode === 'create' && <p>{zh ? '选定角色' : 'Selected characters'} · {approval.onlineSetup.selectedCharacterKeys.join(' · ')}</p>}
    </div>}
    {approval.onlineCommand && <div className="mt-2 space-y-2 break-words text-sm">
      <p>{approval.onlineCommand.room.roomId} · {approval.onlineCommand.room.member?.displayName} · {approval.onlineCommand.room.member?.role}</p>
      <p>{approval.onlineCommand.kind} · {zh ? '游标' : 'Cursor'} #{approval.onlineCommand.cursor}{approval.onlineCommand.actorKey && ` · ${approval.onlineCommand.actorKey}`}</p>
      <pre className="max-h-60 overflow-auto whitespace-pre-wrap">{JSON.stringify(approval.onlineCommand.payload, null, 2)}</pre>
    </div>}
    {approval.onlineConnection && <div className="mt-2 space-y-2 break-words text-sm">
      <p>{approval.onlineConnection.roomId} · {approval.onlineConnection.member?.displayName} · {approval.onlineConnection.connection}</p>
      {approval.onlineConnection.pendingRequestIds.length > 0 && <ul>{approval.onlineConnection.pendingRequestIds.map(requestId => <li key={requestId}>{requestId}</li>)}</ul>}
    </div>}
    {approval.onlineManagement && <div className="mt-2 space-y-2 break-words text-sm">
      <p>{approval.onlineManagement.workTitle} · {approval.onlineManagement.roomId} · #{approval.onlineManagement.cursor}</p>
      <p>{approval.onlineManagement.member?.displayName} · {approval.onlineManagement.member?.role}</p>
      {approval.onlineManagement.action.kind === 'invite' && <>
        <p>{approval.onlineManagement.action.role === 'spectator' ? (zh ? '观战席位' : 'Spectator seat')
          : `${zh ? '玩家角色' : 'Player character'} · ${approval.onlineManagement.action.actorKey}`}</p>
        <p>{zh ? '邀请 30 分钟内可用一次。请在跑团房间内复制凭据。' : 'The invitation is single-use and expires after 30 minutes. Copy it in the tabletop room.'}</p>
      </>}
      {approval.onlineManagement.targetMember && <p>{zh ? '新主持人' : 'New GM'} · {approval.onlineManagement.targetMember.displayName} · {approval.onlineManagement.targetMember.actorKey}</p>}
      {approval.onlineManagement.action.kind !== 'invite' && approval.onlineManagement.pending && <p>
        {zh ? '当前待确认移交' : 'Current pending handover'} · {approval.onlineManagement.pending.fromDisplayName} → {approval.onlineManagement.pending.targetDisplayName} · {approval.onlineManagement.pending.transferId}
      </p>}
      {approval.onlineManagement.action.kind === 'propose-transfer' && approval.onlineManagement.pending && <p>
        {zh ? '新移交会取代这项待确认移交。' : 'This proposal will replace the pending handover.'}
      </p>}
      {approval.onlineManagement.action.kind === 'accept-transfer' && <p>{zh
        ? '接任后，旧主持人接管你的角色，未使用邀请失效。请重新授权你的主持席位。'
        : 'The former GM takes over your character and outstanding invitations expire. Reauthorize your new GM seat.'}</p>}
    </div>}
    {approval.feedbackDiagnostics && <pre className="mt-2 max-h-56 overflow-auto whitespace-pre-wrap break-words rounded bg-bg-base p-3 text-xs"
      aria-label={zh ? '将共享的故障摘要' : 'Failure summary to share'}>{approval.feedbackDiagnostics}</pre>}
    {approval.feedbackReport && <div className="mt-2 space-y-3 text-sm">
      <FeedbackReportPreview review={approval.feedbackReport} zh={zh} />
      {approval.feedbackReport.screenshotCount > 0 && <>
        <label className="block">{zh ? '选择要发送的反馈截图' : 'Select screenshots to send'} · {feedbackImages.length}/{approval.feedbackReport.screenshotCount}
          <input className="block" type="file" multiple accept="image/png,image/jpeg,image/gif,image/webp"
            disabled={reading || feedbackImages.length === approval.feedbackReport.screenshotCount} onChange={event => {
              const files = Array.from(event.target.files ?? [])
              event.target.value = ''
              if (!files.length) return
              setError('')
              setReading(true)
              void app.addFeedbackImages(approval.operationId, files)
                .catch(cause => setError(cause instanceof Error ? cause.message : (zh ? '截图读取失败。' : 'Could not read the screenshots.')))
                .finally(() => setReading(false))
            }} />
        </label>
        <ul className="flex flex-wrap gap-2">{feedbackImages.map((image, index) => <li key={`${image.name}-${index}`} className="max-w-44 rounded border border-border p-2">
          <img src={`data:${image.mime};base64,${image.data}`} alt={zh ? `待发送截图 ${index + 1}` : `Screenshot ${index + 1} to send`} className="max-h-28 max-w-full object-contain" />
          <button type="button" className="lf-action" disabled={reading} onClick={() => {
            try { app.removeFeedbackImage(approval.operationId, index) } catch { setError(zh ? '操作已不可用。' : 'The operation is unavailable.') }
          }}>{zh ? `移除截图 ${index + 1}` : `Remove screenshot ${index + 1}`}</button>
        </li>)}</ul>
      </>}
      {approval.feedbackReport.followup && <label className="flex items-start gap-2">
        <input type="checkbox" checked={feedbackFollowupConfirmed} onChange={event => setFeedbackFollowupConfirmed(event.target.checked)} />
        {zh ? '接收本条反馈的处理进展，凭据保存在当前浏览器。' : 'Receive progress on this report and keep its credential in this browser.'}
      </label>}
    </div>}
    {approval.feedbackAction && <div className="mt-2 space-y-2 break-words text-sm">
      <p>{FEEDBACK_ACTION_BUTTONS[approval.feedbackAction.action.kind][zh ? 'zh' : 'en']}</p>
      <ul>{approval.feedbackAction.records.map(row => <li key={row.feedbackId}>
        {row.title} · {row.stage && zh ? feedbackStageLabels[row.stage] : row.stage ?? row.state} · {row.feedbackId}
      </li>)}</ul>
      {approval.feedbackAction.progress && <p className="whitespace-pre-wrap">{approval.feedbackAction.progress.message}</p>}
    </div>}
    {approval.snapshot && <div className="mt-2 space-y-1 break-words text-sm">
      <p><strong>{approval.snapshot.label}</strong></p>
      {approval.snapshot.createdAt != null && <p>{new Date(approval.snapshot.createdAt).toLocaleString(zh ? 'zh-CN' : 'en')}
        {approval.snapshot.type && <> · {zh ? (approval.snapshot.type === 'auto' ? '自动' : '手动') : approval.snapshot.type}</>}
        {approval.snapshot.size != null && <> · {approval.snapshot.size.toLocaleString()} {zh ? '字节' : 'bytes'}</>}</p>}
      {approval.snapshot.sourceSha256 && <p className="break-all">SHA-256 <code>{approval.snapshot.sourceSha256}</code></p>}
      {approval.name === 'storyforge_project_auto_snapshot_retry' && <>
        {approval.snapshot.problem && <p>{zh ? '上次出现问题的步骤' : 'Previous failure'} · {({
          quota: zh ? '本机储存空间' : 'Local storage space', export: zh ? '导出原稿' : 'Export the manuscript',
          serialize: zh ? '保存快照数据' : 'Serialize the snapshot', write: zh ? '写入本机快照' : 'Write the local snapshot',
        } as Record<string, string>)[approval.snapshot.problem]}</p>}
        {!!approval.snapshot.maintenance?.length && <p>{zh ? '待完成快照维护' : 'Pending snapshot maintenance'} · {approval.snapshot.maintenance.map(task =>
          task === 'prune' ? (zh ? '清理旧自动快照' : 'Prune old automatic snapshots') : (zh ? '刷新快照列表' : 'Refresh the snapshot list')).join(' · ')}</p>}
      </>}
      {approval.name === 'storyforge_project_snapshot_restore' && <p>{zh ? '将使用该快照创建独立的工作区副本。' : 'StoryForge will restore this snapshot into a separate workspace.'}</p>}
      {approval.name === 'storyforge_project_snapshot_delete' && <p>{zh ? '所选快照会永久移出版本历史。' : 'The selected snapshot will be removed permanently from history.'}</p>}
    </div>}
    {approval.production && <p className="mt-2 text-sm">
      {zh ? PRODUCTION_ACTIONS[approval.production.action] : approval.production.action}
      {' · '}{zh ? '状态修订' : 'State revision'} {approval.production.expectedStateRevision}
    </p>}
    <ProductBlockerReview review={approval.productBlocker} zh={zh} />
    <ProductResumeReview review={approval.productResume} zh={zh} />
    <ProductTaskEvidenceReview evidence={approval.productTaskEvidence} zh={zh} />
    {approval.productQuality && <div className="mt-2 space-y-1 break-words text-sm">
      <p>Build #{approval.productQuality.buildNumber} · {approval.productQuality.gateId} · {approval.productQuality.status}</p>
      <p>{zh ? '原回执' : 'Original receipt'} · <code>{approval.productQuality.receiptHash}</code></p>
    </div>}
    <ProductPerformanceApproval review={approval.productPerformance} zh={zh} />
    <ProductMediaApproval review={approval.productMedia} zh={zh} />
    <OpenWorldExperienceFeedbackApproval review={approval.openWorldExperienceFeedback} draft={openWorldFeedbackDraft}
      onChange={setOpenWorldFeedbackDraft} zh={zh} />
    {productPlaytest && <fieldset className="mt-3 space-y-3 rounded border border-border p-3 text-sm">
      <legend>{zh ? '试玩验收' : 'Playtest review'} · Build #{productPlaytest.buildNumber}</legend>
      <p>{zh ? '会话' : 'Session'} #{productPlaytest.route.sessionId} · {productPlaytest.route.endingKey}
        {' · '}{productPlaytest.route.choiceCount} {zh ? '次选择' : 'choices'}</p>
      {productPlaytest.review.kind === 'adventure-human' && <>
        <p>{zh ? '实测时长' : 'Recorded playtime'} · {Math.round(productPlaytest.route.elapsedMs / 60_000)} {zh ? '分钟' : 'minutes'}
          {' · '}{productPlaytest.route.meaningfulActionCount} {zh ? '个不同有效行动' : 'distinct effective actions'}</p>
        <label className="grid gap-1">
          <span>{zh ? '试玩者公开代号' : 'Playtester alias'}</span>
          <input value={playtestParticipant} onChange={event => setPlaytestParticipant(event.currentTarget.value)}
            maxLength={200} className="rounded border border-border bg-bg-base p-2" />
        </label>
        <TextAdventurePlaytestAssessmentFields draft={playtestDraft} onChange={setPlaytestDraft} zh={zh} />
      </>}
      <label className="flex items-start gap-2">
        <input type="checkbox" checked={playtestConfirmed} onChange={event => setPlaytestConfirmed(event.currentTarget.checked)} />
        {productPlaytest.review.kind === 'adventure-human' && productPlaytest.review.participantRole === 'independent-player'
          ? (zh ? '我未参与该版本的制作，并亲自在此会话中完成试玩。' : 'I completed this session myself as a playtester independent of production.')
          : (zh ? '我是此版本的作者，并亲自在此会话中完成试玩。' : 'I am the author and completed this playtest session myself.')}
      </label>
    </fieldset>}
    <TtrpgProductionOriginalReview review={approval.ttrpgProductionOriginal} zh={zh} />
    <TtrpgProductionRevisionReview review={approval.ttrpgProductionRevision} zh={zh} />
    {approval.derivation && <div className="mt-2 space-y-1 break-words text-sm">
      <p>{zh ? '新世界' : 'New world'} · {approval.derivation.worldName}</p>
      <p>{approval.derivation.publish
        ? (zh ? '复制已确认的语义内容、封存初始修订并发布到本机。' : 'Copy confirmed source content, seal its initial revision and publish it locally.')
        : (zh ? '复制已确认的语义内容并封存初始修订。' : 'Copy confirmed source content and seal its initial revision.')}</p>
      <p className="break-all"><code>{approval.derivation.sourcePreviewHash}</code></p>
    </div>}
    {approval.sharing && <WorldPackageConsent declaration={approval.sharing} zh={zh} />}
    {approval.atlas && <AtlasConsent atlas={approval.atlas} zh={zh} />}
    {approval.atlasPaint && <div className="mt-2 space-y-1 break-words text-sm">
      <p>{zh ? ATLAS_STYLES[approval.atlasPaint.style] : approval.atlasPaint.style} · {zh ? ATLAS_SYMBOL_STYLES[approval.atlasPaint.symbols] : approval.atlasPaint.symbols}
        {' · '}{approval.atlasPaint.geometry === 'saved-reference' ? (zh ? '已保存的参考布局' : 'Saved reference') : (zh ? '程序地图布局' : 'Procedural layout')}</p>
      {approval.atlasPaint.modeChange && <p>{ATLAS_DISPLAY_MODES[approval.atlasPaint.modeChange.from][zh ? 'zh' : 'en']}
        {' → '}{ATLAS_DISPLAY_MODES[approval.atlasPaint.modeChange.to][zh ? 'zh' : 'en']}</p>}
      {approval.atlasPaint.candidateHash && <p className="break-all">{zh ? '候选校验' : 'Candidate hash'} <code>{approval.atlasPaint.candidateHash}</code></p>}
      {approval.atlasPaint.cacheDamage && <p>{approval.atlasPaint.cacheDamage === 'invalid-entry'
        ? (zh ? '这条本机底图记录格式无效。确认后清除当前地图与画风的损坏缓存。'
          : 'This local basemap record has an invalid format. Approval clears the damaged entry for the selected map and style.')
        : (zh ? '这张缓存的底图无法解码。确认后清除当前地图与画风的损坏缓存。'
          : 'This cached artwork could not be decoded. Approval clears the damaged entry for the selected map and style.')}</p>}
      {approval.name === 'storyforge_world_map_paint_generate' && <p>{zh
        ? '应用会向所列图片连接发送一张由选定布局渲染的地形参考图，可能产生费用。结果等待作者核对。'
        : 'The listed image provider receives a rendered terrain reference and may charge for one request. The result awaits author review.'}</p>}
      {approval.name === 'storyforge_world_map_paint_adopt' && (approval.atlasPaint.temporary
        ? <p>{zh ? '旧版底图只在当前作者窗口查看。' : 'The legacy artwork is shown in the current author window.'}</p>
        : approval.atlasPaint.oldArtHash && <p>{zh ? '当前画风已有底图，确认后会替换它。' : 'Approval replaces the cached artwork for this style.'}</p>)}
      {approval.atlasPaint.image && <img className="max-h-48 w-full object-contain"
        alt={zh ? '拟采纳的地图底图' : 'Proposed atlas artwork'} src={approval.atlasPaint.image} />}
    </div>}
    {(approval.name === 'storyforge_project_export_backup' || approval.name === 'storyforge_project_export_workspace_package') && <p className="mt-2 text-sm text-text-secondary">
      {zh ? '确认后，已连接的客户端可以读取导出的正文和项目资料。'
        : 'After approval, the connected client can read the manuscripts and project data in the export.'}
    </p>}
    {approval.pastedImport && <div className="mt-3 space-y-2 text-sm">
      <label className="block">
        {zh ? '粘贴 MCP 原文' : 'Paste the MCP source text'}
        <textarea className="mt-2 block w-full rounded border border-border bg-bg-base p-2" rows={6}
          value={pastedSource} disabled={reading} onChange={event => {
            app.clearPastedImport(approval.operationId)
            setError('')
            setPastedSource(event.currentTarget.value)
          }} />
      </label>
      <button type="button" className="lf-action" disabled={reading || !pastedSource.trim()} onClick={() => {
        setError('')
        setReading(true)
        void app.selectPastedImport(approval.operationId, pastedSource)
          .catch(reason => setError(reason instanceof Error ? reason.message : String(reason)))
          .finally(() => setReading(false))
      }}>{zh ? '预览粘贴内容' : 'Preview pasted text'}</button>
    </div>}
    {filePicker && <label className="mt-3 block text-sm">
      {filePicker[zh ? 'zh' : 'en'][0]}
      <input
        aria-label={filePicker[zh ? 'zh' : 'en'][1]}
        className="mt-2 block w-full text-sm"
        type="file" accept={filePicker.accept} disabled={reading}
        onChange={event => {
          const file = event.target.files?.[0]
          if (!file) return
          if (choosingReferenceSource) setReferenceRightsConfirmed(false)
          setReading(true)
          setError('')
          void app.selectImportFile(approval.operationId, file)
            .catch(reason => setError(reason instanceof Error ? reason.message : String(reason)))
            .finally(() => setReading(false))
        }}
      />
    </label>}
    {approval.file && <div className="mt-3 space-y-1 break-words text-sm">
      <p><strong>{approval.file.fileName}</strong></p>
      {'projectName' in approval.file.preview && approval.file.preview.projectName && <p>{approval.file.preview.projectName}</p>}
      {approval.file.kind === 'backup' ? <>
        <p>{approval.file.preview.recordCount.toLocaleString()} {zh ? '条记录' : 'records'}</p>
        <p>{zh ? '导入会创建独立工作区副本。' : 'The import creates a separate workspace copy.'}</p>
        {approval.file.preview.warnings.map((warning, index) => <p key={index}>{warning}</p>)}
      </> : approval.file.kind === 'workspace-package' ? <>
        <p>{approval.file.preview.fileCount.toLocaleString()} {zh ? '个文件' : 'files'} · {approval.file.preview.recordCount.toLocaleString()} {zh ? '份绑定文档' : 'bound documents'}</p>
        <p className="break-all">{zh ? '工作区身份' : 'Workspace identity'} · <code>{approval.file.preview.workspaceUid}</code></p>
        {approval.file.preview.resuming
          ? <p>{zh ? '续验上次导入的这个工作区。应用将核对原始文件及现有数据。'
            : 'Verify the interrupted restore against the original file and the existing workspace.'}</p>
          : approval.file.preview.alreadyExists && <p role="alert">{zh ? '此工作区已存在。可在工作区列表打开原作品。' : 'This workspace already exists. Open it from the workspace list.'}</p>}
      </> : approval.file.kind === 'world-package' ? <>
        <p>{attachingSource
          ? (zh ? '保存原始分享包和来源回执。' : 'Store the original package and its source receipt.')
          : (zh ? '导入后将创建独立的可编辑世界。' : 'Import creates a separate editable world.')}</p>
        <WorldPackageConsent declaration={approval.file.preview.declaration} zh={zh} />
      </> : approval.file.kind === 'atlas-reference' ? <>
        <p>{approval.file.preview.width} × {approval.file.preview.height} · {approval.file.preview.features} {zh ? '个地图要素' : 'map features'}</p>
        <p className="break-all">{zh ? '布局校验' : 'Layout hash'} <code>{approval.file.preview.referenceHash}</code></p>
      </> : approval.file.kind === 'atlas-paint' ? <>
        <img className="max-h-48 w-full object-contain"
          alt={zh ? '从选定文件读取的底图' : 'Atlas artwork from the selected file'} src={approval.file.image} />
        <p className="break-all">{zh ? '当前地形校验' : 'Current terrain hash'} <code>{approval.file.preview.terrainHash}</code></p>
        {approval.file.preview.packageVersion === 1 && <p>{zh ? '旧版底图包可在地图页面临时查看。' : 'The map page can display this legacy package temporarily.'}</p>}
      </> : approval.file.kind === 'comic-media' ? <>
        <ApprovalMediaPreview media={approval.file.image} label={zh ? '本次确认所用漫画图片' : 'Comic image selected for this approval'} />
        <p>{approval.file.preview.width} × {approval.file.preview.height} · {approval.file.preview.mimeType}</p>
      </> : approval.file.kind === 'motion-media' ? <>
        <ApprovalMediaPreview media={approval.file.media} label={zh ? '本次确认所用漫剧参考素材' : 'Motion-drama reference selected for this approval'} />
        <p>{approval.file.preview.width != null && `${approval.file.preview.width} × ${approval.file.preview.height} · `}{approval.file.preview.mimeType}</p>
      </> : approval.file.kind === 'adaptation-original' ? <>
        <p>{approval.file.preview.characters.toLocaleString()} {zh ? '个字符' : 'characters'}</p>
        <details>
          <summary>{zh ? '核对提取的原作正文' : 'Review the extracted original manuscript'}</summary>
          <pre className="max-h-48 overflow-auto whitespace-pre-wrap">{approval.file.preview.extractedText}</pre>
        </details>
      </> : approval.file.kind === 'motion-novel' ? <>
        <p>{approval.file.preview.words.toLocaleString()} {zh ? '字词' : 'words and characters'}</p>
        <details>
          <summary>{zh ? '核对提取的原著正文' : 'Review the extracted manuscript text'}</summary>
          <pre className="max-h-48 overflow-auto whitespace-pre-wrap">{approval.file.preview.extractedText}</pre>
        </details>
      </> : approval.file.kind === 'avg-author-media' ? <>
        <p>{approval.file.preview.mimeType}</p>
      </> : approval.file.kind === 'chat-card' ? <>
        <p className="font-medium">{approval.file.card.name}</p>
        <p>{[approval.file.card.origin.creator, approval.file.card.origin.characterVersion].filter(Boolean).join(' · ')}</p>
        <dl className="max-h-56 space-y-1 overflow-auto whitespace-pre-wrap">
          <dt className="font-medium">{zh ? '经历与目标' : 'Background and goals'}</dt><dd>{approval.file.card.background}</dd>
          <dt className="font-medium">{zh ? '性格与顾虑' : 'Personality and concerns'}</dt><dd>{approval.file.card.personality}</dd>
          <dt className="font-medium">{zh ? '说话方式参考' : 'Voice examples'}</dt><dd>{approval.file.card.voice}</dd>
        </dl>
        {(approval.file.card.origin.creatorNotes || approval.file.card.scenario) && <details>
          <summary>{zh ? '原卡作者说明与场景' : 'Original notes and scenario'}</summary>
          <p className="whitespace-pre-wrap">{approval.file.card.origin.creatorNotes}</p><p className="whitespace-pre-wrap">{approval.file.card.scenario}</p>
        </details>}
        {!!approval.file.card.origin.unsupportedFields.length && <p>{zh ? '未转换字段' : 'Unmapped fields'} · {approval.file.card.origin.unsupportedFields.join(' · ')}</p>}
      </> : approval.file.kind === 'chat-experience' ? <div className="max-h-72 space-y-1 overflow-auto">
        <p className="font-medium">{approval.file.review.title} · {zh ? '版本' : 'Version'} {approval.file.preview.releaseVersion}</p>
        <p className="whitespace-pre-wrap">{approval.file.review.description}</p>
        <ChatExperienceSummary summary={approval.file.review.summary} zh={zh} />
        {approval.file.review.existing.map(version => <p key={version.releaseId}>
          {zh ? '本机版本' : 'Local version'} {version.localVersion} · {version.error || (version.sameContent
            ? (zh ? '复用相同版本' : 'Reuse the identical version') : (zh ? '保留现有版本' : 'Keep the existing version'))}</p>)}
        {approval.file.preview.blocked && <p role="alert">{zh ? '该发行版本在当前作品中有冲突或已损坏。请选择另一份有效体验包。'
          : 'The existing release with this version is conflicting or damaged. Choose a different valid package.'}</p>}
      </div> : approval.file.kind === 'creator-media' ? <>
        <ApprovalMediaPreview media={approval.file.image} label={zh ? '本次选取的媒资原图' : 'Original image for this media slot'} />
        <p className="break-all">{approval.file.preview.slotKey} · {approval.file.preview.artifactKey}</p>
        <p>{approval.file.preview.width} × {approval.file.preview.height} · {approval.file.preview.mimeType}</p>
      </> : approval.file.kind === 'work-cover' ? <>
        <img className="max-h-48 w-full object-contain" src={approval.file.image} alt={zh ? '选取的封面' : 'Selected cover'} />
        <p>{approval.file.preview.width} × {approval.file.preview.height} · {approval.file.preview.mimeType}</p>
      </> : approval.file.kind === 'workshop-package' ? <>
        <p>{approval.file.preview.name} · v{approval.file.preview.version} · {approval.file.preview.author}</p>
        <p>{zh ? '声明的能力' : 'Declared capabilities'} · {approval.file.preview.permissions.join('、') || (zh ? '无' : 'None')}</p>
        <p>{zh ? '安装包保存在本机。启用时需要作者确认。' : 'Store the package locally. Activation requires author approval.'}</p>
      </> : approval.file.kind === 'reference-source' ? <>
        <p>{approval.file.preview.characters.toLocaleString()} {zh ? '字符' : 'characters'} · {approval.file.preview.chunks} {zh ? '块' : 'chunks'}</p>
        <p>{zh ? '保存用于续跑的本机原文。模型分析需要另行确认。' : 'Save the local source for resume. Model analysis requires a separate confirmation.'}</p>
      </> : approval.file.kind === 'document-original-restore' ? <>
        <p>{approval.file.preview.chunks > 0
          ? (zh ? `${approval.file.preview.chunks} 个分块已核对` : `${approval.file.preview.chunks} frozen ranges verified`)
          : (zh ? '此原件仅作本机存档' : 'This original is kept in the local archive')}</p>
        <p>{approval.file.preview.verification === 'original-bytes'
          ? (zh ? '原件字节摘要一致。' : 'The stored original digest matches.')
          : (zh ? '旧会话按已保存的分块及文本摘要核对。' : 'This older import was verified against its frozen text and ranges.')}</p>
      </> : approval.file.kind === 'adventure-package' ? <>
        <p>{approval.file.preview.title} · v{approval.file.preview.releaseVersion}</p>
        <p>{approval.file.preview.mediaCount} {zh ? '份冻结媒资' : 'frozen media files'}</p>
        <p className="break-all">{zh ? '候选包校验' : 'Community package hash'} <code>{approval.file.preview.candidateHash}</code></p>
      </> : approval.file.kind === 'adventure-media-replacement' ? <>
        <ApprovalMediaPreview media={approval.file.image} label={zh ? '本次确认的替换原图' : 'Original replacement selected for this approval'} />
        <p>{approval.file.preview.width} × {approval.file.preview.height} · {approval.file.preview.mimeType}</p>
      </> : approval.file.kind === 'adventure-content-revision' ? null : approval.file.kind === 'document' ? <>
        <p>{approval.file.preview.characters.toLocaleString()} {zh ? '字符' : 'characters'}
          {approval.file.preview.pageCount !== undefined && <> · {approval.file.preview.pageCount} {zh ? '页' : 'pages'}</>}
          {approval.file.preview.sheetCount !== undefined && <> · {approval.file.preview.sheetCount} {zh ? '个工作表' : 'worksheets'}</>}</p>
        {approval.file.preview.notices?.map(notice => <p key={notice}>{notice}</p>)}
        {approval.file.preview.warnings?.includes('pdf-text-layer-sparse') && <p>{zh ? '部分页面文字极少' : 'Some pages have very little text.'}</p>}
        {archivingDocument
          ? <p role="status">{zh ? UNARCHIVED_TEXT_LAYER_NOTICE_V1
            : 'The native parser found no copyable text. You can keep the original or provide readable text for a new import.'}</p>
          : <DocumentImportSourceReview review={approval.file.review} zh={zh} />}
        {!archivingDocument && !approval.pastedImport && <details>
          <summary>{zh ? '查看开头的抽取结果' : 'Preview the extracted opening'}</summary>
          <pre className="max-h-48 overflow-auto whitespace-pre-wrap">{approval.file.sourceSnippet}</pre>
        </details>}
      </> : <p>{zh
        ? `${appending ? '将追加一个新卷，写入' : '将创建独立长篇并写入'} ${approval.file.preview.chapterCount} 章，共 ${approval.file.preview.characters.toLocaleString()} 字符。`
        : `${appending ? 'Appends one new volume with' : 'Creates a new long novel with'} ${approval.file.preview.chapterCount} chapters and ${approval.file.preview.characters.toLocaleString()} source characters.`}</p>}
      <details><summary>SHA-256</summary><code className="break-all">{approval.file.digest}</code></details>
    </div>}
    {productionReview?.visualInspection && <label className="mt-3 flex items-start gap-2 text-sm">
      <input type="checkbox" className="mt-1" checked={visualInspectionConfirmed}
        onChange={event => setVisualInspectionConfirmed(event.currentTarget.checked)} />
      {zh ? '我已在漫画制作台查看目标页的每一张实际成图。' : 'I inspected every selected panel image on the target pages in the comic studio.'}
    </label>}
    {otherCharacterWorkReferences && <label className="mt-3 flex items-start gap-2 text-sm">
      <input type="checkbox" className="mt-1" checked={characterReferencesConfirmed}
        onChange={event => setCharacterReferencesConfirmed(event.currentTarget.checked)} />
      {zh ? '我同意本次删除涉及以上其他作品中的已列引用。'
        : 'I approve the listed effects of this deletion on the other works.'}
    </label>}
    {reading && <p role="status" className="mt-3 text-sm">{approval.pastedImport
      ? (zh ? '正在校验原文…' : 'Validating source text…')
      : (zh ? '正在校验文件…' : 'Validating file…')}</p>}
    {error && <p role="alert" className="mt-3 text-sm text-error">{error}</p>}
    <div className="mt-5 flex flex-wrap gap-2">
      <button type="button" className="lf-action" autoFocus onClick={withdraw}>{zh ? '拒绝请求' : 'Decline request'}</button>
      {approval.mapPath && <button type="button" className="lf-action" onClick={() => {
        dialog.current?.close()
        onReview()
        navigate(approval.mapPath!)
      }}>{zh ? '打开地图查看' : 'Open the map to review'}</button>}
      {approval.prose?.path && <button type="button" className="lf-action" onClick={() => {
        dialog.current?.close()
        onReview()
        navigate(approval.prose!.path!)
      }}>{zh ? '打开正文查看' : 'Open chapter to review'}</button>}
      {productionReview?.visualReviewPath && <button type="button" className="lf-action" onClick={() => {
        dialog.current?.close()
        onReview()
        navigate(productionReview.visualReviewPath!)
      }}>{zh ? '在漫画预览查看实际成图' : 'Inspect the original art in comic preview'}</button>}
      {(approval.shortNovel || approval.shortNovelAuthoring) && <button type="button" className="lf-action" onClick={() => {
        dialog.current?.close()
        onReview()
        navigate((approval.shortNovelAuthoring ?? approval.shortNovel)!.path)
      }}>{zh ? '打开短篇工作台查看' : 'Open the short novel to review'}</button>}
      <button type="button" className="lf-action lf-action-primary" disabled={reading || Boolean((filePicker || approval.pastedImport) && !approval.file) ||
        (Boolean(approval.ttrpgOpen?.audio) && !tableAudio.confirmed) ||
        (importingBackupFolder && (!backupFolder || !selectedBackups.length)) ||
        (choosingReferenceSource && !referenceRightsConfirmed) ||
        (Boolean(approval.communitySubmission || approval.communityCreator?.terms) && !communityRightsConfirmed) ||
        (approval.feedbackReport && (feedbackImages.length !== approval.feedbackReport.screenshotCount ||
          approval.feedbackReport.followup && !feedbackFollowupConfirmed)) ||
        (choosingFolder && approval.folderBinding?.selectedName === undefined) ||
        (restoringFolder && (!approval.folderRestore || approval.folderRestore.alreadyExists && !approval.folderRestore.resumePhase)) ||
        (productionReview?.visualInspection === true && !visualInspectionConfirmed) ||
        (approval.experiment && !experimentEnabled) ||
        (otherCharacterWorkReferences && !characterReferencesConfirmed) ||
        (Boolean(chatPictures) && (!chatPicturesComplete || !visualInspectionConfirmed)) ||
        (approval.openWorldCreator?.confirmBrief && !Object.values(creatorAcknowledgements).every(Boolean)) ||
        (approval.openWorldCreator?.confirmPreflight && !Object.values(creatorBudgetReview).every(Boolean)) ||
        (approval.openWorldCreator?.publication && !Object.values(creatorPublication).every(Boolean)) ||
        (creatorQuality && !creatorQualityChecksComplete(creatorQuality.kind, creatorQualityChecks)) ||
        (creatorVisual && (!visualInspectionConfirmed || !creatorImagesComplete)) ||
        (adventureVisual && (!visualInspectionConfirmed || !adventureImagesComplete)) ||
        (productPlaytest && !isMcpProductPlaytestConfirmed(productPlaytest.review, playtestAttestation)) ||
        (approval.openWorldExperienceFeedback && !isTextOpenWorldExperienceFeedbackConfirmedV1(openWorldFeedbackDraft)) ||
        (avgFamily && (!avgRights.providerInputAllowed || !avgRights.derivativeUseAllowed || !avgRights.declaration.trim())) ||
        (!!avgReference && avgReferenceHash !== avgReference.hash) ||
        (approval.avgAuthoring?.artifact?.requiresAudition === true && !avgAuditionReady) || avgRecoveryPending ||
        (creatorMedia && !Object.values(creatorMediaReview).every(Boolean)) ||
        (creatorRebuild?.kind === 'artifact-repair' && !creatorRepairAcknowledged) ||
        !creatorEditComplete ||
        (modelConnectionDraft?.provider !== 'codex' && Boolean(modelConnectionDraft &&
          (!modelConnectionDraft.baseUrl.trim() || !modelConnectionDraft.model.trim() ||
            (modelConnectionDraft.credential === 'replace' && !modelConnectionDraft.apiKey.trim())))) ||
        (connectingGitHub && !githubConnectionDraft.token.trim()) ||
        (approval.file?.kind === 'chat-experience' && approval.file.preview.blocked) ||
        (approval.file?.kind === 'workspace-package' && approval.file.preview.alreadyExists && !approval.file.preview.resuming)}
        onClick={() => { void app.approve(approval.operationId, {
          experimentEnabled,
          creatorAcknowledgements: {
            brief: creatorAcknowledgements, preflight: creatorBudgetReview, publication: creatorPublication,
            quality: creatorQualityChecks, media: creatorMediaReview, repair: creatorRepairAcknowledged,
            edit: { warningCodes: creatorWarnings, possibleCharge: creatorPossibleCharge },
          },
          productPlaytestAttestation: playtestAttestation, openWorldExperienceFeedbackDraft: openWorldFeedbackDraft,
          ttrpgAudioConsent: tableAudio,
          avgFamilyConsent: avgFamily ? avgRights : undefined,
          visualInspectionConfirmed, modelConnectionDraft, referenceRightsConfirmed,
          extensionToolToken: extensionToolToken || undefined,
          githubConnectionDraft: connectingGitHub ? githubConnectionDraft : undefined,
          backupFolderSelection: backupFolder && { reviewId: backupFolder.id, files: selectedBackups },
          communityRightsConfirmed, feedbackFollowupConfirmed, characterReferencesConfirmed,
        })
          .catch(() => setError(zh ? '操作已不可用。' : 'The operation is unavailable.'))
          if (extensionToolToken) setExtensionToolToken('')
          if (connectingGitHub) setGitHubConnectionDraft({ token: '', rememberOnDevice: false }) }}>
        {appending ? (zh ? '确认追加' : 'Confirm append') : attachingSource ? (zh ? '确认保存' : 'Confirm storage')
          : restoringDocumentOriginal ? (zh ? '确认恢复原件' : 'Confirm source restore')
          : archivingDocument ? (zh ? '只保存原件' : 'Keep original only')
          : choosingCover ? (zh ? '保存封面' : 'Save cover') : choosingReferenceSource ? (zh ? '保存原文' : 'Save source')
            : approval.folderBinding?.permissionMode ? (zh ? '重新授权原目录' : 'Renew access to the bound folder')
            : approval.communityCreator ? (approval.communityCreator.upload ? (zh ? '确认提交审核' : 'Submit for review') : (zh ? '确认撤回发行' : 'Withdraw submission'))
            : approval.communitySubmission ? (zh ? '确认投稿' : 'Submit for review')
            : approval.communityAction ? (approval.communityAction.action.kind === 'withdraw'
              ? (zh ? '确认撤回投稿' : 'Withdraw submission') : (zh ? '确认提交申诉' : 'Submit appeal'))
            : approval.communityLfgChange ? COMMUNITY_LFG_ACTIONS[approval.communityLfgChange.action.kind][zh ? 'zh' : 'en']
            : approval.communityLfgRoom ? (zh ? '打开跑团页核对席位' : 'Open tabletop page to review the seat')
            : approval.onlineSetup ? ONLINE_SETUP_BUTTONS[approval.onlineSetup.mode][zh ? 'zh' : 'en']
            : approval.onlineCommand ? (zh ? '发送房间命令' : 'Send tabletop command')
            : approval.onlineConnection ? (approval.onlineConnection.action === 'recover'
              ? (zh ? '恢复房间连接' : 'Recover room connection') : (zh ? '确认离开房间' : 'Leave the room'))
            : approval.onlineManagement ? ONLINE_MANAGEMENT_BUTTONS[approval.onlineManagement.action.kind][zh ? 'zh' : 'en']
            : approval.feedbackReport ? (zh ? '发送反馈' : 'Send feedback')
            : approval.openWorldExperienceFeedback ? (zh ? '确认导出反馈文件' : 'Export the feedback file')
            : (approval.name === 'storyforge_geography_image_prompt_copy' || approval.name === 'storyforge_motion_prompt_pack_shot_copy'
              || approval.name === 'storyforge_work_character_revision_plan_copy' || approval.name === 'storyforge_work_markdown_source_copy' || approval.comparisonClipboard)
              ? (zh ? '复制到本机剪贴板' : 'Copy to the local clipboard')
            : approval.feedbackDiagnostics ? (zh ? '共享故障摘要' : 'Share failure summary')
            : approval.feedbackAction ? FEEDBACK_ACTION_BUTTONS[approval.feedbackAction.action.kind][zh ? 'zh' : 'en']
            : approval.extensionChange ? EXTENSION_CHANGE_BUTTONS[approval.extensionChange.kind][zh ? 'zh' : 'en']
            : approval.extensionRecord ? (zh ? '披露记录 JSON' : 'Disclose record JSON')
            : approval.extensionTool ? EXTENSION_TOOL_BUTTONS[approval.extensionTool.kind][zh ? 'zh' : 'en']
            : approval.extensionAi ? EXTENSION_AI_BUTTONS[approval.extensionAi.kind][zh ? 'zh' : 'en']
            : approval.extensionPublication ? (approval.extensionPublication.kind === 'world-semantics'
              ? (zh ? '导入世界词条' : 'Import world entries') : (zh ? '导入跑团规则' : 'Import tabletop rules'))
            : approval.extensionPublicationRead ? (zh ? '披露已保存内容' : 'Disclose saved content')
            : approval.workshopWorkflow ? (zh ? '创建可编辑节点流程' : 'Create editable node workflow')
            : choosingWorkshopPackage || approval.workshop?.kind === 'install-catalog' ? (zh ? '安装插件包' : 'Install plugin package')
            : approval.workshop?.kind === 'uninstall' ? (zh ? '卸载插件包' : 'Uninstall plugin package')
            : approval.workshop?.kind === 'safe-mode' ? (approval.workshop.enabled ? (zh ? '开启工坊安全模式' : 'Enable Workshop safe mode')
              : (zh ? '退出工坊安全模式' : 'Exit Workshop safe mode'))
            : approval.shortNovelExpansion ? (zh ? '备份并扩写' : 'Back up and expand')
            : approval.name === 'storyforge_longform_completion_commit' ? (zh ? '确认作品完成并备份' : 'Confirm completion and back up')
            : approval.workspaceDeletion ? (zh ? '查看备份选项' : 'Review backup options')
            : approval.liveEditor ? ({ selection: zh ? '共享选中文字' : 'Share selected text',
              context: zh ? '共享预览材料' : 'Share preview materials',
              replace: zh ? '确认替换选区' : 'Replace selection',
              insert: zh ? '确认插入' : 'Insert text',
              format: zh ? '确认排版' : 'Confirm formatting',
              mode: zh ? '确认切换编辑模式' : 'Switch editor mode',
              position: zh ? '确认定位' : 'Confirm location',
              undo: zh ? '撤销一步' : 'Undo one step', redo: zh ? '重做一步' : 'Redo one step' })[approval.liveEditor.action]
            : approval.usageClear ? (zh ? '确认清空' : 'Confirm clear')
            : approval.account?.action === 'sign-out' ? (zh ? '确认退出' : 'Confirm sign-out')
            : approval.longformCandidate ? LONGFORM_CANDIDATE_BUTTONS[approval.longformCandidate.action][zh ? 'zh' : 'en']
            : approval.authorText?.entityRename?.snapshotId ? (zh ? '撤销改名' : 'Undo rename')
            : adventureReplacement ? (zh ? '确认替换原图' : 'Replace with this image')
            : adventureVisual ? (zh ? '保存逐图审查' : 'Save image review')
            : approval.name === 'storyforge_adventure_author_content_revise' ? (zh ? '确认创建修订版' : 'Create revised Build')
            : approval.authorText?.replacementUndo ? (zh ? '撤销本次替换' : 'Undo this replacement')
            : LONGFORM_DRAFT_APPROVAL_BUTTONS[approval.name]?.[zh ? 'zh' : 'en']
              ?? (filePicker || approval.pastedImport || importingBackupFolder
                ? (zh ? '确认导入' : 'Confirm import') : (zh ? '确认执行' : 'Confirm action'))}
      </button>
    </div>
  </dialog>
}

function ExtensionPublicationApproval({ review, zh }: { review: NonNullable<McpApproval['extensionPublication']>; zh: boolean }) {
  return <div className="mt-2 space-y-1 break-words text-sm">
    <p>{review.pluginId} · v{review.version} · {review.contributionId}</p>
    <p>SHA-256 · <code className="break-all">{review.packageDigest}</code></p>
    {review.kind === 'world-semantics' ? <>
      <p>{zh ? '所选内容将写入可编辑的世界词条。' : 'The selected content will be copied into editable world entries.'}</p>
      <div className="max-h-60 space-y-2 overflow-auto">
        {review.entries.map(entry => <article key={entry.key} className="rounded border border-border p-2">
          <p className="font-medium">{entry.name} · {zh ? '记录修订' : 'Record revision'} {entry.revision}</p>
          <p className="whitespace-pre-wrap">{entry.summary}</p>
          <p className="whitespace-pre-wrap">{entry.description}</p>
          {Object.entries(entry.fields).filter(([key]) => key !== 'extensionSource').map(([key, value]) =>
            <p key={key} className="whitespace-pre-wrap">{key} · {value}</p>)}
        </article>)}
      </div>
    </> : <>
      <p>{review.title} · {review.ruleSystemVersion} · {review.actionCount} {zh ? '种行动' : 'actions'}</p>
      <p>{review.ruleSystemId} · {review.attribution}</p>
      <p>SHA-256 · <code className="break-all">{review.contentHash}</code></p>
      <p>{zh ? '规则将保存到当前跑团作品的规则库。制作时可选择这一版本。'
        : 'The rules will be saved in this tabletop Work’s rule library. Select this version when configuring production.'}</p>
    </>}
  </div>
}

function ExtensionPublicationReadApproval({ review, zh }: { review: NonNullable<McpApproval['extensionPublicationRead']>; zh: boolean }) {
  return <div className="mt-2 space-y-1 break-words text-sm">
    <p>{review.pluginId} · {review.contributionId} · {review.size} {zh ? '字节' : 'bytes'}</p>
    <p>SHA-256 · <code className="break-all">{review.sha256}</code></p>
    {review.changedSincePublication && <p>{zh ? '保存的记录在导入后有过更新。' : 'The saved records have changed since the import.'}</p>}
    <details>
      <summary>{zh ? '核对当前保存的 JSON' : 'Review currently saved JSON'}</summary>
      <pre className="max-h-40 overflow-auto whitespace-pre-wrap break-words">{review.preview}</pre>
      {review.previewTruncated && <p>{zh ? '此处显示开头。' : 'The preview shows the beginning.'}</p>}
    </details>
  </div>
}

const EXTENSION_AI_BUTTONS = {
  start: { zh: '确认开始生成', en: 'Confirm generation' },
  read: { zh: '披露任务原件', en: 'Disclose original text' },
  edit: { zh: '保存候选修改', en: 'Save candidate draft' },
  adopt: { zh: '确认写入插件内容', en: 'Adopt into plugin records' },
  discard: { zh: '放弃此候选', en: 'Discard this candidate' },
  stop: { zh: '停止本次请求', en: 'Stop this request' },
}

const EXTENSION_TOOL_BUTTONS = {
  start: { zh: '确认执行一次外部工具', en: 'Run the external tool once' },
  read: { zh: '披露工具结果 JSON', en: 'Disclose tool result JSON' },
  query: { zh: '查询已有外部任务', en: 'Query the existing external task' },
  cancel: { zh: '取消已有外部任务', en: 'Cancel the existing external task' },
}

function ExtensionToolApproval({ review, zh }: { review: NonNullable<McpApproval['extensionTool']>; zh: boolean }) {
  const owner = review.owner === 'world' ? (zh ? '当前世界' : 'Current World') : (zh ? '当前作品' : 'Current Work')
  return <div className="mt-2 space-y-1 break-words text-sm">
    <p>{owner} · {review.kind === 'start' ? `${review.pluginName} · v${review.version}` : review.pluginId} · {review.tool}</p>
    <p>SHA-256 · <code className="break-all">{review.packageDigest}</code></p>
    {review.kind === 'read' ? <>
      <p>{zh ? '运行' : 'Run'} #{review.runId} · {review.size} {zh ? '字节' : 'bytes'} · SHA-256 {review.sha256}</p>
      <details>
        <summary>{zh ? '核对将披露的结果 JSON' : 'Review the result JSON to disclose'}</summary>
        <pre className="max-h-40 overflow-auto whitespace-pre-wrap break-words">{review.preview}</pre>
        {review.previewTruncated && <p>{zh ? '完整结果可在工坊的外部工具记录查看。' : 'Workshop tool history shows the full result.'}</p>}
      </details>
    </> : <>
      <p>{review.connector.title} · {review.connector.url} · {review.connector.protocol}</p>
      {review.kind === 'start' ? <>
        <p>{zh ? '将向此服务发送下列参数，结果保存到工坊工具记录。' : 'These arguments will be sent to this service. Workshop saves the result in tool history.'}</p>
        <pre aria-label={zh ? '将发送的工具参数' : 'Tool arguments to send'} className="max-h-40 overflow-auto whitespace-pre-wrap break-words">{review.input}</pre>
      </> : <p>{zh ? '已登记的外部任务' : 'Existing external task'} {review.taskId} · {review.remoteStatus}</p>}
    </>}
  </div>
}

function ExtensionAiApproval({ review, zh }: { review: NonNullable<McpApproval['extensionAi']>; zh: boolean }) {
  return <div className="mt-2 space-y-1 break-words text-sm">
    <p>{review.pluginName} · v{review.pluginVersion} · {review.taskTitle}</p>
    <p>{review.owner === 'world' ? (zh ? '当前世界' : 'Current World') : (zh ? '当前作品' : 'Current Work')}
      {' · '}{review.recordKey} · {review.outputSchema}</p>
    <p>SHA-256 · <code className="break-all">{review.packageDigest}</code></p>
    {review.kind === 'start' ? <>
      <p>{zh ? '读取来源' : 'Context sources'} · {review.contextSources.join('、')}</p>
      <p>{zh ? '插件修订' : 'Plugin revision'} {review.profileRevision} · {review.recordRevision === null
        ? (zh ? '新记录' : 'New record') : (zh ? '目标记录修订 ' : 'Target record revision ') + review.recordRevision}</p>
      {review.instruction && <pre className="max-h-40 overflow-auto whitespace-pre-wrap break-words">{review.instruction}</pre>}
    </> : <>
      <p>{zh ? '原生运行' : 'Native run'} #{review.runId} · {zh ? '当前序号' : 'Current sequence'} {review.sequence}</p>
      {review.sha256 && <details>
        <summary>{zh ? '核对本次内容' : 'Review the text'}</summary>
        <p>{review.size} {zh ? '字节' : 'bytes'} · SHA-256 · <code className="break-all">{review.sha256}</code></p>
        <pre className="max-h-40 overflow-auto whitespace-pre-wrap break-words">{review.preview}</pre>
        {review.previewTruncated && <p>{zh ? '此处显示开头。' : 'The preview shows the beginning.'}</p>}
      </details>}
    </>}
  </div>
}

function ExtensionRecordApproval({ review, zh }: { review: NonNullable<McpApproval['extensionRecord']>; zh: boolean }) {
  const { plugin, record } = review
  return <div className="mt-2 space-y-1 break-words text-sm">
    <p>{review.owner === 'world' ? (zh ? '当前世界' : 'Current World') : (zh ? '当前作品' : 'Current Work')}
      {' · '}{plugin.pluginId} · v{plugin.version}</p>
    <p>{record.key} · {zh ? '数据代' : 'Data generation'} {record.generation} · {zh ? '记录修订' : 'Record revision'} {record.revision}</p>
    <p>{record.schemaId} v{record.schemaVersion} · {review.size} {zh ? '字节' : 'bytes'}</p>
    <p>SHA-256 · <code className="break-all">{review.sha256}</code></p>
    <details>
      <summary>{zh ? '核对保存的 JSON' : 'Review the saved JSON'}</summary>
      <pre className="max-h-40 overflow-auto whitespace-pre-wrap break-words">{review.preview}</pre>
      {review.previewTruncated && <p>{zh ? '此处显示开头，完整记录可在当前范围的插件工作台查看。'
        : 'The preview shows the beginning. The full record is available in this scope’s Workshop workbench.'}</p>}
    </details>
  </div>
}

function ExtensionChangeApproval({ review, zh }: { review: NonNullable<McpApproval['extensionChange']>; zh: boolean }) {
  const packages = review.packages.length ? review.packages : [review.target ?? review.current].filter(value => value !== undefined)
  return <div className="mt-2 max-h-64 space-y-2 overflow-auto break-words text-sm">
    <p>{review.owner === 'world' ? (zh ? '目标数据归当前世界' : 'The selected World owns the data')
      : (zh ? '目标数据归当前作品' : 'The selected Work owns the data')}</p>
    {review.profile && <p>{zh ? '当前版本和数据代' : 'Current version and data generation'} · v{review.profile.version} · {review.profile.generation}</p>}
    {packages.map(pkg => <div key={pkg.digest} className="rounded border border-border p-2">
      <p>{pkg.name} · {pkg.author} · v{pkg.version}</p>
      <p>{pkg.pluginId} · <code className="break-all">{pkg.digest}</code></p>
      <p>{zh ? '声明的权限' : 'Declared permissions'} · {pkg.permissions.join('、') || (zh ? '无' : 'None')}</p>
      {pkg.networkOrigins.length > 0 && <p>{zh ? '网络来源' : 'Network origins'} · {pkg.networkOrigins.join('、')}</p>}
      {pkg.connectorOrigins.length > 0 && <p>{zh ? '外部工具服务来源' : 'External tool service origins'} · {pkg.connectorOrigins.join('、')}</p>}
    </div>)}
    {review.packages.some(pkg => pkg.kind === 'feature') && <p>
      {zh ? '功能插件属于可信本地代码，可访问同一浏览器中的数据。请确认你信任这些作者和文件。'
        : 'Feature plugins run as trusted local code and can access data in this browser. Confirm you trust these authors and files.'}
    </p>}
    {review.kind === 'upgrade' && <p>{zh ? '升级会执行该版本的迁移并校验结果，旧数据代留作恢复。'
      : 'Upgrade runs this version’s migration and verifies its output. Earlier data generations are kept for recovery.'}</p>}
    {review.kind === 'restore' && <p>{zh ? '将选定数据代复制到新数据代，保留较新的编辑。'
      : 'Copy the selected generation into a new generation and keep the newer records.'}</p>}
    {review.generation != null && <p>{zh ? '所选数据代' : 'Selected generation'} · {review.generation} · {review.records} {zh ? '条记录' : 'records'}</p>}
  </div>
}

export default function StoryForgeMcpProvider({ children, accountOnly = false, mountedAuthorWindow, publishRemoteContext, takeRemoteRequest }: {
  children?: ReactNode
  mountedAuthorWindow?: McpAuthorWindow
  accountOnly?: boolean
  publishRemoteContext?: (context: McpSettingsContext) => void
  takeRemoteRequest?: () => McpAuthorizationRequest | undefined
}) {
  const navigate = useNavigate()
  const accountWindow = useContext(ClientAccountWindowContext)
  const safePluginsInUrl = new URLSearchParams(useLocation().search).get('safe-plugins') === '1'
  const [active, setActive] = useState<McpConnection | null>(null)
  const [performanceActivity, setPerformanceActivity] = useState<McpPerformanceLabActivity | null>(null)
  const performanceHost = useRef<HTMLDivElement>(null)
  const [approvals, setApprovals] = useState<McpApproval[]>([])
  const [notice, setNotice] = useState('')
  const [busy, setBusy] = useState(false)
  const [ready, setReady] = useState(false)
  const current = useRef<McpConnection>(null)
  const authorWindow = useRef<McpAuthorWindow>(null)
  const windowLifetime = useRef<AbortController>(null)
  const opening = useRef(false)
  const [reviewing, setReviewing] = useState<string | null>(null)
  const proseStream = useAIStream()
  const { lang } = useTranslation()
  const zh = lang === 'zh-CN'

  const close = useCallback(() => {
    const connection = current.current
    if (!connection) return
    current.current = null
    connection.controller.abort()
    connection.app.dispose()
    setActive(null)
    setPerformanceActivity(null)
    void revokeMcpWindow(connection.window).catch(() => {})
    if (accountOnly) {
      authorWindow.current?.close()
      authorWindow.current = null
    }
  }, [accountOnly])

  const connectionLost = useCallback((connection: McpConnection) => {
    if (current.current !== connection) return
    close()
    setNotice(zh ? '连接已断开。可以在设置中重新授权。' : 'The connection ended. Authorize again in Settings.')
  }, [close, zh])

  useEffect(() => {
    const lifetime = new AbortController()
    windowLifetime.current = lifetime
    if (!accountOnly) {
      captureMcpWorkshopSafeModeStartup()
      const actor = mountedAuthorWindow ?? new McpAuthorWindow()
      authorWindow.current = actor
      if (mountedAuthorWindow) setReady(true)
      else void actor.start().then(() => { if (authorWindow.current === actor) setReady(true) })
    }
    const unsubscribe = subscribeClientAccount(() => {
      const connection = current.current
      if (connection && connection.app.auth.accountSession !== readMcpAccount().session) close()
    })
    window.addEventListener('pagehide', close)
    return () => {
      lifetime.abort()
      close()
      if (!mountedAuthorWindow) authorWindow.current?.close()
      unsubscribe()
      authorWindow.current = null
      windowLifetime.current = null
      window.removeEventListener('pagehide', close)
    }
  }, [accountOnly, close, mountedAuthorWindow])

  useEffect(() => {
    if (!active || !allowsMcpWorkshopTools(active.app.auth.capability, active.app.auth.product)) return
    let watcher: { unsubscribe(): void } | undefined
    let revision = 0
    let disposed = false
    const fail = () => {
      if (!disposed) connectionLost(active)
    }
    const refresh = async () => {
      const currentRevision = ++revision
      watcher?.unsubscribe()
      if (safePluginsInUrl || !workshopPreviewEnabled()) {
        await updateWorkshopCatalog(active, [])
        return
      }
      const { listMcpWorkshopWorkflows } = await import('../../lib/storyforge-mcp/workshop-workflows')
      if (disposed || revision !== currentRevision || active.controller.signal.aborted) return
      watcher = liveQuery(async () => await listMcpWorkshopWorkflows(active.app.auth)).subscribe({
        next: tools => { void updateWorkshopCatalog(active, tools).catch(fail) }, error: fail,
      })
    }
    const configure = () => { void refresh().catch(fail) }
    const storage = (event: StorageEvent) => { if (event.key === WORKSHOP_PREVIEW_KEY || event.key === null) configure() }
    window.addEventListener(WORKSHOP_PREFERENCES_CHANGED, configure)
    window.addEventListener('storage', storage)
    configure()
    return () => {
      disposed = true
      watcher?.unsubscribe()
      window.removeEventListener(WORKSHOP_PREFERENCES_CHANGED, configure)
      window.removeEventListener('storage', storage)
    }
  }, [active, safePluginsInUrl, connectionLost])

  const receive = useCallback(async (connection: McpConnection) => {
    const signal = connection.controller.signal
    try {
      while (!signal.aborted) {
        const request = await receiveMcpDelivery(connection.window, signal)
        if (!request || signal.aborted) continue
        const result = await connection.app.dispatch(request.name, request.args)
        if (!signal.aborted) await replyToMcpDelivery(connection.window, request.deliveryId, result)
      }
    } catch {
      connectionLost(connection)
    }
  }, [connectionLost])

  const open = useCallback(async (...[capability, projectId, community, onlineBindingKey, pairing]: McpAuthorizationRequest) => {
    const lifetime = windowLifetime.current
    let actor = authorWindow.current
    if (!lifetime || (!actor && !accountOnly) || opening.current || current.current) return
    if ((accountOnly && capability !== 'device-account') || (capability === 'device-account' && !accountWindow?.read().required)) return
    opening.current = true
    setBusy(true)
    setNotice('')
    let authorized: McpConnection | undefined
    try {
      if (capability === 'device-client-update') {
        const bridge = window.storyforgeClient
        if (!bridge?.updateReceipt || !(await bridge.getState()).mcpUpdateReceipts) return
      }
      if (!actor) {
        actor = new McpAuthorWindow()
        authorWindow.current = actor
        await actor.start()
        if (lifetime.signal.aborted || authorWindow.current !== actor) return
      }
      const grant = await prepareMcpGrant(capability, projectId)
      let extra: Awaited<ReturnType<typeof import('../../lib/storyforge-mcp/community-recruitment').prepareCommunityRecruitmentGrant>>
        | Awaited<ReturnType<typeof import('../../lib/storyforge-mcp/community-creator').prepareMcpCreatorGrant>>
        | Awaited<ReturnType<typeof import('../../lib/storyforge-mcp/online-room').prepareMcpOnlineRoomGrant>> | undefined
      if (capability === 'community-creator') {
        if (!community || !('panel' in community)) throw new Error('Open the creator submission panel first.')
        const { prepareMcpCreatorGrant } = await import('../../lib/storyforge-mcp/community-creator')
        extra = await prepareMcpCreatorGrant(community, readMcpAccount().id)
      }
      if (capability === 'community-lfg-discovery' || capability === 'community-lfg-account') {
        if (!community || !('worldGroupId' in community)) throw new Error('Select the community service in the StoryForge group center.')
        const { prepareCommunityRecruitmentGrant } = await import('../../lib/storyforge-mcp/community-recruitment')
        extra = await prepareCommunityRecruitmentGrant(capability, community, readMcpAccount().id)
      }
      if (capability === 'workspace-ttrpg-online') {
        if (!onlineBindingKey) throw new Error('Open the native tabletop room before authorizing it.')
        const { prepareMcpOnlineRoomGrant } = await import('../../lib/storyforge-mcp/online-room')
        extra = await prepareMcpOnlineRoomGrant(onlineBindingKey, readMcpAccount().id)
      }
      const scope = { ...grant, ...extra }
      const connection = await openMcpWindow(capability, scope.product, pairing, (scope.product === 'world-engine' || scope.product === 'independent.longform') && scope.narrativePreview === true)
      if (lifetime.signal.aborted || scope.accountSession !== readMcpAccount().session || authorWindow.current !== actor) {
        void revokeMcpWindow(connection).catch(() => {})
        return
      }
      const controller = new AbortController()
      const app: McpApplication = new McpApplication({
        ...scope, expiresAt: connection.expiresAt, signal: controller.signal,
      }, actor, setApprovals, setNotice, navigate, { start: proseStream.start, stop: proseStream.stop },
      capability === 'community-works-discovery' ? (query, signal) => readMcpPublicCommunity(connection, query, signal) : undefined,
      capability === 'device-account' ? accountWindow : undefined,
      capability === 'device-client-update' ? connection.browserToken : undefined, {
        getHost: () => performanceHost.current,
        onActivity: activity => { if (current.current?.app === app) setPerformanceActivity(activity) },
      })
      authorized = { app, window: connection, controller, workshopCatalogSequence: 0, workshopCatalogKey: '[]' }
      current.current = authorized
      if (app.auth.communityCreator) {
        const { panel } = app.auth.communityCreator
        if (panel.aborted) { close(); return }
        panel.addEventListener('abort', () => { if (current.current === authorized) close() }, { once: true, signal: controller.signal })
      }
      if (allowsMcpWorkshopTools(capability, scope.product) && workshopPreviewEnabled()) {
        const { listMcpWorkshopWorkflows } = await import('../../lib/storyforge-mcp/workshop-workflows')
        await updateWorkshopCatalog(authorized, await listMcpWorkshopWorkflows(app.auth))
      }
      if (current.current !== authorized) return
      setActive(authorized)
      void receive(authorized)
    } catch {
      if (authorized && current.current === authorized) close()
      setNotice(pairing ? (zh ? '远程配对失败。请检查 HTTPS 地址、配对码和允许的数据设备来源。'
        : 'Remote pairing failed. Check the HTTPS URL, pairing code, and allowed data device origin.')
        : capability === 'device-community-works' && !authorized
          ? (zh ? '请先在此窗口的社区作品集投稿界面登录，再授权管理投稿。' : 'Sign in to the community works collection in this window and authorize again.')
          : (zh ? '无法连接到此窗口。请检查应用和项目是否已经打开。' : 'This window could not connect. Check that the application and workspace are open.'))
    } finally {
      if (accountOnly && !current.current && actor && authorWindow.current === actor) {
        actor.close()
        authorWindow.current = null
      }
      opening.current = false
      setBusy(false)
    }
  }, [accountOnly, accountWindow, close, navigate, proseStream.start, proseStream.stop, receive, zh])

  const context = useMemo<McpSettingsContext>(() => ({ connection: active, notice,
    busy: busy || Boolean(publishRemoteContext && !ready && !accountOnly), remote: Boolean(publishRemoteContext), open, disconnect: close,
  }), [active, notice, busy, ready, accountOnly, publishRemoteContext, open, close])
  useEffect(() => { publishRemoteContext?.(context) }, [context, publishRemoteContext])
  useEffect(() => {
    if ((!ready && !accountOnly) || !takeRemoteRequest) return
    const request = takeRemoteRequest()
    if (request) void open(...request)
  }, [accountOnly, open, ready, takeRemoteRequest])

  const approval = approvals[0]
  const visibleApproval = approval && reviewing !== approval.operationId
  return <McpContext.Provider value={context}>
    {accountOnly || ready ? children : !publishRemoteContext && <p role="status" className="p-5 text-sm">{zh ? '正在打开 StoryForge…' : 'Opening StoryForge…'}</p>}
    <section aria-label={zh ? '浏览器性能验收' : 'Browser performance lab'} hidden={!performanceActivity}
      className="fixed bottom-4 left-4 right-4 z-40 max-w-md space-y-2 rounded border border-border bg-bg-surface p-3 shadow-lg">
      {performanceActivity && <>
        <p className="truncate text-sm font-semibold">{performanceActivity.title} · Build #{performanceActivity.buildNumber}</p>
        <div className="flex items-center justify-between gap-2 text-xs">
          <progress aria-label={zh ? '浏览器性能验收进度' : 'Browser performance progress'}
            max={performanceActivity.durationMs} value={performanceActivity.progress?.elapsedMs ?? 0} />
          <span>{performanceActivity.progress?.sceneSamples ?? 0} {zh ? '场景采样' : 'scene samples'}</span>
          <button type="button" className="lf-action" disabled={performanceActivity.stopping}
            onClick={() => { void active?.app.cancel(performanceActivity.operationId).catch(() =>
              setNotice(zh ? '无法停止当前验收。' : 'The lab could not be stopped.')) }}>
            {zh ? '停止性能验收' : 'Stop performance lab'}
          </button>
        </div>
      </>}
      <div ref={performanceHost} data-testid="mcp-product-performance-surface" />
    </section>
    {active && visibleApproval && <AuthorApproval key={approval.operationId} approval={approval} app={active.app}
      onReview={() => setReviewing(approval.operationId)} />}
    {active && approval && !visibleApproval && <button type="button" className="lf-action fixed bottom-4 right-4 z-40"
      onClick={() => setReviewing(null)}>{zh ? '查看 MCP 请求' : 'View MCP request'}</button>}
  </McpContext.Provider>
}

function useMcpPairingControls(context: McpSettingsContext | null) {
  const [url, setUrl] = useState('')
  const [code, setCode] = useState('')
  const ready = !context?.remote || Boolean(url.trim() && /^[A-Za-z0-9_-]{43}$/.test(code.trim()))
  const open = (...request: McpAuthorizationRequest) => {
    if (!context) return
    if (!context.remote) { void context.open(...request); return }
    if (!ready) return
    const [scope, projectId, recruitment, onlineBindingKey] = request
    const pairing = { url, code: code.trim() }
    setCode('')
    void context.open(scope, projectId, recruitment, onlineBindingKey, pairing)
  }
  return { url, setUrl, code, setCode, ready, open }
}

function McpRemotePairingFields({ pairing, disabled, zh }: { pairing: ReturnType<typeof useMcpPairingControls>; disabled: boolean; zh: boolean }) {
  return <div className="my-2 grid w-full gap-2 text-sm">
    <label className="grid gap-1">
      {zh ? '远程 MCP 地址' : 'Remote MCP URL'}
      <input className="rounded border border-border bg-bg-base px-2 py-1" type="url" value={pairing.url} disabled={disabled}
        onChange={event => pairing.setUrl(event.target.value)} autoComplete="off" inputMode="url" />
    </label>
    <label className="grid gap-1">
      {zh ? '一次性配对码' : 'One-time pairing code'}
      <input className="rounded border border-border bg-bg-base px-2 py-1" type="password" value={pairing.code} disabled={disabled}
        onChange={event => pairing.setCode(event.target.value)} autoComplete="off" />
    </label>
    <p className="break-all text-text-secondary">{zh ? '当前数据设备来源' : 'Current data device origin'} · {location.origin}</p>
  </div>
}

export function StoryForgeMcpCreator({ baseUrl, accessToken, scope }: Pick<CommunityRecruitmentDraft, 'baseUrl' | 'accessToken' | 'scope'>) {
  const context = useContext(McpContext)
  const pairing = useMcpPairingControls(context)
  const { lang } = useTranslation()
  const zh = lang === 'zh-CN'
  const lifetime = useRef<AbortController | null>(null)
  useLayoutEffect(() => {
    const panel = new AbortController()
    lifetime.current = panel
    return () => { panel.abort(); lifetime.current = null }
  }, [baseUrl, accessToken, scope?.projectId, scope?.worldId, scope?.workId])
  if (!context || !scope) return null
  if (context.connection?.app.auth.communityCreator) return <StoryForgeMcpSettings />
  const connected = Boolean(baseUrl.trim() && accessToken?.trim())
  return <section aria-label={zh ? '创作者发行 MCP' : 'Creator submission MCP'} className="mb-3 space-y-2 text-sm">
    {context.remote && <McpRemotePairingFields pairing={pairing} disabled={context.busy} zh={zh} />}
    <button type="button" className="lf-action" disabled={context.busy || !pairing.ready || Boolean(context.connection)}
      onClick={() => {
        const panel = lifetime.current?.signal
        if (panel) pairing.open('community-creator', undefined, { baseUrl, accessToken, scope, panel })
      }}>
      {connected ? (zh ? '授权管理当前作品的发行申请' : 'Authorize submissions for this Work')
        : (zh ? '授权复验当前作品的本地发行包' : 'Authorize local package verification')}
    </button>
    <p>{zh ? '仅限所选作品。切换作品、服务、凭据或离开此页会断开授权。' : 'Limited to this Work. Switching Work, service, credentials or leaving this panel disconnects access.'}</p>
    {context.notice && <p role="status">{context.notice}</p>}
  </section>
}

export function StoryForgeMcpRecruitment({ baseUrl, accessToken, scope, worldGroupId }: CommunityRecruitmentDraft) {
  const context = useContext(McpContext)
  const pairing = useMcpPairingControls(context)
  const { lang } = useTranslation()
  const zh = lang === 'zh-CN'
  const connection = context?.connection?.app.auth.communityRecruitment
  const disconnect = context?.disconnect
  const bound = connection?.workspace?.scope
  const browserEndpoint = (baseUrl ?? '').trim().replace(/\/+$/, '')
  const ownerChanged = Boolean(bound && (!scope || bound.projectId !== scope.projectId || bound.worldId !== scope.worldId || bound.workId !== scope.workId
    || connection?.workspace?.worldGroupId !== worldGroupId))
  useEffect(() => {
    if (connection && (connection.baseUrl !== browserEndpoint || ownerChanged ||
      connection.accessToken !== undefined && connection.accessToken !== accessToken?.trim())) disconnect?.()
  }, [connection, browserEndpoint, ownerChanged, accessToken, disconnect])
  if (!context) return null
  if (connection) return <StoryForgeMcpSettings />
  if (!browserEndpoint) return null
  const draft = { baseUrl, accessToken, scope, worldGroupId }
  return <section aria-label={zh ? '社区招募 MCP' : 'Community recruitment MCP'} className="mb-3 flex flex-wrap gap-2 text-sm">
    {context.remote && <McpRemotePairingFields pairing={pairing} disabled={context.busy} zh={zh} />}
    <button type="button" className="lf-action" disabled={context.busy || !pairing.ready || Boolean(context.connection)}
      onClick={() => pairing.open('community-lfg-discovery', undefined, draft)}>
      {zh ? '授权浏览社区招募' : 'Authorize public recruitment'}
    </button>
    <button type="button" className="lf-action" disabled={context.busy || !pairing.ready || Boolean(context.connection) || !accessToken?.trim()}
      onClick={() => pairing.open('community-lfg-account', undefined, draft)}>
      {zh ? '授权管理本账号招募和在线席位' : 'Authorize this account’s recruitment and seats'}
    </button>
    {context.notice && <p role="status">{context.notice}</p>}
  </section>
}

export function StoryForgeMcpOnlineRoom({ bindingKey, roomId }: { bindingKey: string; roomId: string }) {
  const context = useContext(McpContext)
  const pairing = useMcpPairingControls(context)
  const { lang } = useTranslation()
  const zh = lang === 'zh-CN'
  if (!context) return null
  if (context.connection) return <StoryForgeMcpSettings />
  return <section className="mt-3 text-sm" aria-label={zh ? '在线跑团 MCP' : 'Online tabletop MCP'}>
    {context.remote && <McpRemotePairingFields pairing={pairing} disabled={context.busy} zh={zh} />}
    <button type="button" className="lf-action" disabled={context.busy || !pairing.ready || !roomId}
      onClick={() => pairing.open('workspace-ttrpg-online', undefined, undefined, bindingKey)}>
      {zh ? '授权操作当前在线房间' : 'Authorize this online room'}
    </button>
    {context.notice && <p role="status">{context.notice}</p>}
  </section>
}

export function StoryForgeMcpSettings({ project, accountOnly = false }: { project?: Project | null; accountOnly?: boolean }) {
  const context = useContext(McpContext)
  const pairing = useMcpPairingControls(context)
  const accountWindow = useContext(ClientAccountWindowContext)
  const [copied, setCopied] = useState('')
  const [clientUpdatesAvailable, setClientUpdatesAvailable] = useState(false)
  const [pairableProjectId, setPairableProjectId] = useState<number | null>(null)
  const projectId = project?.id
  const connectionAvailable = context !== null
  const { lang } = useTranslation()
  const zh = lang === 'zh-CN'
  useEffect(() => {
    if (projectId == null || accountOnly || !connectionAvailable) return
    const watch = liveQuery(() => prepareMcpGrant('workspace-read', projectId).then(() => projectId, () => null))
      .subscribe(setPairableProjectId)
    return () => watch.unsubscribe()
  }, [projectId, accountOnly, connectionAvailable])
  useEffect(() => {
    const bridge = window.storyforgeClient
    if (accountOnly || !bridge?.updateReceipt) return
    let active = true
    void bridge.getState().then(state => { if (active) setClientUpdatesAvailable(Boolean(state.supported && state.mcpUpdateReceipts)) }).catch(() => {})
    return () => { active = false }
  }, [accountOnly])
  if (!context) return null
  const { connection, notice, busy } = context
  const copy = async (format: 'codex' | 'vscode' | 'copilot' | 'json') => {
    if (!connection) return
    if ('remoteUrl' in connection.window) {
      try {
        await navigator.clipboard.writeText(connection.window.remoteUrl)
        setCopied(zh ? '已复制。请在客户端填入此地址，再通过 OAuth 登录。' : 'Copied. Enter this URL in your client and sign in with OAuth.')
      } catch {
        setCopied(zh ? '无法写入剪贴板。可直接复制上方地址。' : 'Clipboard access is unavailable. Copy the address shown above.')
      }
      return
    }
    const { command, args, env } = mcpStdioConfiguration(connection.window)
    const lines = ['[mcp_servers.storyforge]', 'command = ' + JSON.stringify(command), 'args = ' + JSON.stringify(args), '', '[mcp_servers.storyforge.env]']
    for (const [name, value] of Object.entries(env)) lines.push(name + ' = ' + JSON.stringify(value))
    try {
      const stdio = { type: 'stdio', command, args, env }
      const config = format === 'vscode' ? { servers: { storyforge: stdio } }
        : { mcpServers: { storyforge: format === 'copilot' ? stdio : { command, args, env } } }
      await navigator.clipboard.writeText(format === 'codex' ? lines.join('\n') : JSON.stringify(config, null, 2))
      setCopied(zh ? '已复制。请粘贴到客户端的用户配置。' : 'Copied. Paste into your client’s user configuration.')
    } catch {
      setCopied(zh ? '无法写入剪贴板。请允许浏览器访问剪贴板。' : 'Clipboard access is unavailable. Allow clipboard access in the browser.')
    }
  }
  return <section className="mb-4 rounded-xl border border-border bg-bg-surface p-4" aria-label="StoryForge MCP">
    <h3 className="font-semibold text-text-primary">StoryForge MCP</h3>
    {connection ? <>
      <p className="my-2 text-sm text-text-secondary">
        {connection.app.auth.workspace?.title ?? LOCAL_GRANT_TITLES[connection.app.auth.capability]?.[zh ? 'zh' : 'en']}
        {connection.app.auth.capability === 'workspace-lifecycle' && (zh ? ' · 项目与作品删除' : ' · Project and work deletion')}
        {' · '}{connection.window.expiresAt === null
          ? (zh ? '当前窗口已授权，可随时撤销' : 'This window is authorized. Revoke at any time.')
          : (zh ? '授权至 ' : 'Authorized until ') + new Date(connection.window.expiresAt).toLocaleTimeString()}
      </p>
      {'remoteUrl' in connection.window && <p className="my-2 break-all text-sm"><code>{connection.window.remoteUrl}</code></p>}
      <div className="flex flex-wrap gap-2 text-sm">
        {'remoteUrl' in connection.window ? (
          <button type="button" className="lf-action" onClick={() => { void copy('json') }}>{zh ? '复制远程 MCP 地址' : 'Copy remote MCP URL'}</button>
        ) : <>
          <button type="button" className="lf-action" onClick={() => { void copy('codex') }}>{zh ? '复制 Codex 配置' : 'Copy Codex config'}</button>
          <button type="button" className="lf-action" onClick={() => { void copy('vscode') }}>{zh ? '复制 VS Code 配置' : 'Copy VS Code config'}</button>
          <button type="button" className="lf-action" onClick={() => { void copy('copilot') }}>{zh ? '复制 Copilot Global 配置' : 'Copy Copilot Global config'}</button>
          <button type="button" className="lf-action" onClick={() => { void copy('json') }}>{zh ? '复制 MCP JSON' : 'Copy MCP JSON'}</button>
        </>}
        <button type="button" className="lf-action" onClick={() => { setCopied(''); context.disconnect() }}>{zh ? '撤销连接' : 'Revoke connection'}</button>
      </div>
      {copied && <p role="status" className="mt-2 text-sm">{copied}</p>}
    </> : <>
      <p className="my-2 text-sm text-text-secondary">{context.remote
        ? (zh ? '填写配对信息并选择授权范围。请保持此窗口打开。' : 'Enter the pairing details and choose a scope. Keep this window open.')
        : (zh ? '选择本机客户端的授权范围。请保持此窗口打开。' : 'Choose the local client’s scope. Keep this window open.')}</p>
      {context.remote && <McpRemotePairingFields pairing={pairing} disabled={busy} zh={zh} />}
      <div className="flex flex-wrap gap-2 text-sm">
        {accountWindow?.read().required && <button type="button" className="lf-action" disabled={busy || !pairing.ready} onClick={() => { pairing.open('device-account') }}>
          {zh ? '授权管理本机登录' : 'Authorize local account actions'}
        </button>}
        {!accountOnly && <>
        <button type="button" className="lf-action" disabled={busy || !pairing.ready} onClick={() => { pairing.open('library') }}>
          {zh ? '授权浏览本机作品列表' : 'Authorize local library access'}
        </button>
        {projectId != null && pairableProjectId === projectId && <>
          <button type="button" className="lf-action" disabled={busy || !pairing.ready} onClick={() => { pairing.open('workspace-read', projectId) }}>
            {zh ? '授权读取当前工作区' : 'Authorize workspace reads'}
          </button>
          <button type="button" className="lf-action" disabled={busy || !pairing.ready} onClick={() => { pairing.open('workspace-author', projectId) }}>
            {zh ? '授权操作当前工作区' : 'Authorize workspace actions'}
          </button>
          <button type="button" className="lf-action" disabled={busy || !pairing.ready} onClick={() => { pairing.open('workspace-lifecycle', projectId) }}>
            {zh ? '授权删除当前工作区或其中作品' : 'Authorize deletion in this workspace'}
          </button>
        </>}
        <button type="button" className="lf-action" disabled={busy || !pairing.ready} onClick={() => { pairing.open('project-import') }}>
          {zh ? '授权导入新工作区' : 'Authorize a new workspace import'}
        </button>
        <button type="button" className="lf-action" disabled={busy || !pairing.ready} onClick={() => { pairing.open('project-create') }}>
          {zh ? '授权创建新工作区' : 'Authorize workspace creation'}
        </button>
        <button type="button" className="lf-action" disabled={busy || !pairing.ready} onClick={() => { pairing.open('device-memory-workspace') }}>
          {zh ? '授权启停本机记忆工作区' : 'Authorize the local memory workspace switch'}
        </button>
        <button type="button" className="lf-action" disabled={busy || !pairing.ready} onClick={() => { pairing.open('device-appearance') }}>
          {zh ? '授权调整本机外观、阅读与跑团试用设置' : 'Authorize appearance, reader and tabletop preview settings'}
        </button>
        {clientUpdatesAvailable && <button type="button" className="lf-action" disabled={busy || !pairing.ready} onClick={() => { pairing.open('device-client-update') }}>
          {zh ? '授权桌面客户端更新' : 'Authorize desktop client updates'}
        </button>}
        {!IS_MODEL_DISABLED_BUILD && <button type="button" className="lf-action" disabled={busy || !pairing.ready} onClick={() => { pairing.open('device-model-config') }}>
          {zh ? '授权管理本机模型配置' : 'Authorize local model configuration'}
        </button>}
        {!IS_MODEL_DISABLED_BUILD && <button type="button" className="lf-action" disabled={busy || !pairing.ready} onClick={() => { pairing.open('device-usage-maintenance') }}>
          {zh ? '授权清空本机 AI 消耗记录' : 'Authorize clearing local AI usage records'}
        </button>}
        <button type="button" className="lf-action" disabled={busy || !pairing.ready} onClick={() => { pairing.open('device-cloud-backup') }}>
          {zh ? '授权管理 GitHub 云备份' : 'Authorize GitHub cloud backups'}
        </button>
        {communityClientConfig() && <>
          <button type="button" className="lf-action" disabled={busy || !pairing.ready} onClick={() => { pairing.open('community-works-discovery') }}>
            {zh ? '授权浏览社区公开作品' : 'Authorize public community reading'}
          </button>
          <button type="button" className="lf-action" disabled={busy || !pairing.ready} onClick={() => { pairing.open('device-community-works') }}>
            {zh ? '授权管理社区作品集投稿' : 'Authorize community submissions'}
          </button>
        </>}
        <button type="button" className="lf-action" disabled={busy || !pairing.ready} onClick={() => { pairing.open('device-feedback') }}>
          {zh ? '授权管理本机反馈' : 'Authorize feedback in this browser'}
        </button>
        <button type="button" className="lf-action" disabled={busy || !pairing.ready} onClick={() => { pairing.open('device-prompt-assets') }}>
          {zh ? '授权管理本机提示词模板与工作流' : 'Authorize local prompt assets'}
        </button>
        <button type="button" className="lf-action" disabled={busy || !pairing.ready} onClick={() => { pairing.open('device-workshop') }}>
          {zh ? '授权管理本机工坊插件包' : 'Authorize local Workshop packages'}
        </button>
        </>}
      </div>
    </>}
    {notice && <p role="status" className="mt-2 text-sm">{notice}</p>}
  </section>
}
