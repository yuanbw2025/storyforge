import type { LangCode } from '../../../i18n/catalog'
import { readPreparedProjectCopy } from '../../../i18n/project-copy-value'
import { ACCEPT_ATTR } from '../../../lib/doc-parser'
import type { WorldPackageUse } from '../../../lib/types/world-sharing'

export const CREATE_PRODUCT_NAMES: Record<string, string> = { longform: '长篇', 'short-novel': '短篇', 'world-engine': '独立世界',
  'character-interaction': '角色聊天', 'ai-town': 'AI 小镇', avg: 'AVG', ttrpg: '跑团' }

export const VIEW_NAMES: Record<string, string> = { workbench: '工作台', settings: '设置', versions: '版本', backups: '数据与备份', map: '地图', geography: '地理设定' }

export const SEARCH_NAMES: Record<string, string> = { all: '全部', works: '作品', worlds: '世界草稿', chapters: '正文', characters: '人物', settings: '设定' }

export const PRODUCTION_ACTIONS: Record<string, string> = { pause: '暂停', stop: '停止并保留 Build', archive: '归档', restore: '恢复归档',
  'delete-adventure-draft': '删除尚未开工的文字冒险制作草稿。保留原作品、世界和其他制作记录。',
  'revalidate-import': '在当前作品复验导入的制作记录。保留原有用量、未完成任务和阻塞状态，不调用模型。',
}

export const WORLD_USE_NAMES: Record<WorldPackageUse, string> = {
  'world-remix': '复制并改编世界', ttrpg: '跑团', 'character-interaction': '角色互动', 'ai-town': 'AI 小镇',
  'text-adventure': '文字冒险', avg: 'AVG', 'text-open-world': '文字开放世界',
}

export const SHORT_NOVEL_STAGES = {
  brief: '创作意图', 'story-design': '故事设计', 'scene-plan': '章节卡', 'chapter-draft': '章节正文',
  'continuity-review': '连续性审校', 'targeted-rewrite': '按审校问题重写',
}

export const ADAPTATION_PRODUCTS = { screenplay: '剧本', comic: '漫画', 'motion-drama': '漫剧素材' }

export const EXTENSION_CHANGE_BUTTONS = {
  enable: { zh: '信任并启用', en: 'Trust and enable' },
  disable: { zh: '停用插件', en: 'Disable plugin' },
  upgrade: { zh: '信任并升级', en: 'Trust and upgrade' },
  restore: { zh: '保留现状并恢复', en: 'Keep current data and restore' },
}

export const PROMPT_ASSET_ACTIONS = {
  read: { zh: '导出原生提示词 JSON', en: 'Export the native prompt JSON' },
  create: { zh: '创建个人模板', en: 'Create a personal template' },
  replace: { zh: '保存模板字段', en: 'Save template fields' },
  clone: { zh: '克隆为个人模板', en: 'Clone as a personal template' },
  activate: { zh: '激活模板', en: 'Activate the template' },
  'restore-default': { zh: '启用系统默认模板', en: 'Activate the system default template' },
  delete: { zh: '永久删除个人模板', en: 'Permanently delete the personal template' },
}

export const PROMPT_WORKFLOW_ACTIONS = {
  read: { zh: '导出原生工作流 JSON', en: 'Export the native workflow JSON' },
  create: { zh: '创建个人工作流', en: 'Create a personal workflow' },
  replace: { zh: '保存工作流图', en: 'Save the workflow graph' },
  clone: { zh: '克隆为个人工作流', en: 'Clone as a personal workflow' },
  delete: { zh: '永久删除个人工作流', en: 'Permanently delete the personal workflow' },
}

export const STYLE_LEARNING_ACTIONS = {
  start: { zh: '按选定章节和已有改稿样本学习文风', en: 'Learn from selected chapters and saved revisions' },
  candidate: { zh: '导出文风画像候选', en: 'Export the style profile candidate' },
  original: { zh: '导出模型原答', en: 'Export the original model response' },
  adopt: { zh: '将此候选采纳为当前作品的文风画像', en: 'Adopt this style profile for the active work' },
  reject: { zh: '拒绝此文风候选', en: 'Reject this style candidate' },
  abandon: { zh: '结束此文风学习运行', en: 'Abandon this style-learning run' },
}

export const STYLE_PROFILE_ACTIONS = {
  read: { zh: '导出画像、改稿样本和校准反馈', en: 'Export the profile, revision samples, and calibration feedback' },
  text: { zh: '保存作者手改的文风画像', en: 'Save the author’s profile edit' },
  enabled: { zh: '调整文风画像在后续写作中的使用', en: 'Change whether writing uses this profile' },
  note: { zh: '保存改稿样本说明', en: 'Save the revision sample’s note' },
  'remove-pair': { zh: '移除此改稿对照', en: 'Remove this revision sample' },
  clear: { zh: '清除本作品的文风画像与学习数据', en: 'Clear the Work’s style profile and learning data' },
}

export const STYLE_CALIBRATION_ACTIONS = {
  start: { zh: '按当前文风画像校准指定短文', en: 'Calibrate the selected passage against the current profile' },
  draft: { zh: '披露校准稿', en: 'Disclose the calibration draft' },
  original: { zh: '披露模型原答', en: 'Disclose the original model response' },
  feedback: { zh: '记录作者的校准反馈', en: 'Record the author’s calibration feedback' },
  pair: { zh: '保存改前改后对照', en: 'Save the before-and-after sample' },
}

export const MODEL_SETTING_NAMES = {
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

export const APPEARANCE_NAMES = {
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

export const FILE_CHOOSERS = {
  'workshop-package': {
    label: locale => readPreparedProjectCopy(locale).text("/source_6178babba2921022be379c50"),
    ariaLabel: locale => readPreparedProjectCopy(locale).text("/source_ce98bb0ad1c98f8fe50ec00f"),
    accept: '.sfplugin,.zip,application/zip',
  },
  'work-cover': {
    label: locale => readPreparedProjectCopy(locale).text("/source_d9be0927314ba54189b18699"),
    ariaLabel: locale => readPreparedProjectCopy(locale).text("/source_cebd6cdcad784705821a863e"),
    accept: '.png,.jpg,.jpeg,.webp,image/png,image/jpeg,image/webp',
  },
  'creator-media': {
    label: locale => readPreparedProjectCopy(locale).text("/source_14480766f7906a0554912ef7"),
    ariaLabel: locale => readPreparedProjectCopy(locale).text("/source_f823da1f5160720606ab2fa4"),
    accept: '.png,.jpg,.jpeg,.webp,image/png,image/jpeg,image/webp',
  },
  'avg-author-media': {
    label: locale => readPreparedProjectCopy(locale).text("/source_bf1e02e21d94f4ed14c4e67e"),
    ariaLabel: locale => readPreparedProjectCopy(locale).text("/source_17a958817600cb2512e4c972"),
    accept: '.png,.jpg,.jpeg,.webp,.wav,.mp3,.ogg,.m4a,image/png,image/jpeg,image/webp,audio/wav,audio/mpeg,audio/ogg,audio/mp4',
  },
  'chat-card': {
    label: locale => readPreparedProjectCopy(locale).text("/source_5becefaf416ca15fe2791f6a"),
    ariaLabel: locale => readPreparedProjectCopy(locale).text("/source_5ccf63de919d312e55fc4118"),
    accept: '.json,.png,application/json,image/png',
  },
  'chat-experience': {
    label: locale => readPreparedProjectCopy(locale).text("/source_a7ace6e313cc3e818ee3ba4b"),
    ariaLabel: locale => readPreparedProjectCopy(locale).text("/source_2fe53e97ab28b4612619309e"),
    accept: '.json,application/json',
  },
  'adventure-package': {
    label: locale => readPreparedProjectCopy(locale).text("/source_bae6d16e90b8fe726debad99"),
    ariaLabel: locale => readPreparedProjectCopy(locale).text("/source_8a9b6ecc456f9bb0bf63e98d"),
    accept: '.storyforge-adventure.json,application/json',
  },
  'adventure-content-revision': {
    label: locale => readPreparedProjectCopy(locale).text("/source_3466cf3a115862c0b2dde62e"),
    ariaLabel: locale => readPreparedProjectCopy(locale).text("/source_3c4d5d4e55ea59c504d7b43d"),
    accept: '.json,application/json',
  },
  'adventure-media-replacement': {
    label: locale => readPreparedProjectCopy(locale).text("/source_c809bba9dbd7dd785e39226b"),
    ariaLabel: locale => readPreparedProjectCopy(locale).text("/source_5fd5fcd96c2f63f5f42a39f5"),
    accept: '.png,.jpg,.jpeg,.webp,image/png,image/jpeg,image/webp',
  },
  'comic-media': {
    label: locale => readPreparedProjectCopy(locale).text("/source_170d355747f0f095be9e445c"),
    ariaLabel: locale => readPreparedProjectCopy(locale).text("/source_13b056f1e361cc9f8a7acd52"),
    accept: '.png,.jpg,.jpeg,.webp,image/png,image/jpeg,image/webp',
  },
  'motion-media': {
    label: locale => readPreparedProjectCopy(locale).text("/source_f154f9a69a02083b01b0ca77"),
    ariaLabel: locale => readPreparedProjectCopy(locale).text("/source_fd8c64bc0a34e6d17ebb8a47"),
    accept: '.png,.jpg,.jpeg,.webp,.wav,.mp3,.ogg,.m4a,image/png,image/jpeg,image/webp,audio/wav,audio/mpeg,audio/ogg,audio/mp4',
  },
  'adaptation-original': {
    label: locale => readPreparedProjectCopy(locale).text("/source_6251f9aecac7925fbf3d56c5"),
    ariaLabel: locale => readPreparedProjectCopy(locale).text("/source_ac383bc738c0726c9ffb2a3a"),
    accept: '.txt,.md,.docx,.pdf,text/plain,text/markdown,application/pdf',
  },
  'motion-novel': {
    label: locale => readPreparedProjectCopy(locale).text("/source_8df3420dce227410cca1100e"),
    ariaLabel: locale => readPreparedProjectCopy(locale).text("/source_475e30677b37643bd20e4373"),
    accept: '.txt,.md,.docx,.pdf,text/plain,text/markdown,application/pdf',
  },
  backup: {
    label: locale => readPreparedProjectCopy(locale).text("/source_13112bda03b661b7f1c2d43f"),
    ariaLabel: locale => readPreparedProjectCopy(locale).text("/source_efe3f8a8efcced53b4430c56"),
    accept: '.json,application/json',
  },
  'workspace-package': {
    label: locale => readPreparedProjectCopy(locale).text("/source_bb65525f612459184484f626"),
    ariaLabel: locale => readPreparedProjectCopy(locale).text("/source_826fea22d79fc808ec43dca1"),
    accept: '.json,application/json',
  },
  original: {
    label: locale => readPreparedProjectCopy(locale).text("/source_255699742b542a169917d7c2"),
    ariaLabel: locale => readPreparedProjectCopy(locale).text("/source_866711aa7254a869dc0c07d8"),
    accept: '.txt,.md,text/plain,text/markdown',
  },
  document: {
    label: locale => readPreparedProjectCopy(locale).text("/source_ff301f63eb74223dd798d677"),
    ariaLabel: locale => readPreparedProjectCopy(locale).text("/source_04e29b6ec44c3a84ea610bed"),
    accept: ACCEPT_ATTR,
  },
  'reference-source': {
    label: locale => readPreparedProjectCopy(locale).text("/source_39dca8813a499554a9c203bf"),
    ariaLabel: locale => readPreparedProjectCopy(locale).text("/source_2a9f8debd56b7bfadd2a956e"),
    accept: '.txt,.md,text/plain,text/markdown',
  },
  'world-package': {
    label: locale => readPreparedProjectCopy(locale).text("/source_b312f95c0e62cc89cafb3ebc"),
    ariaLabel: locale => readPreparedProjectCopy(locale).text("/source_f717f225c909ae43e7266fc8"),
    accept: '.json,application/json',
  },
  'atlas-reference': {
    label: locale => readPreparedProjectCopy(locale).text("/source_15486eaceec81cd0986573a2"),
    ariaLabel: locale => readPreparedProjectCopy(locale).text("/source_00696676e9be18da36fb510f"),
    accept: '.json,application/json',
  },
  'atlas-paint': {
    label: locale => readPreparedProjectCopy(locale).text("/source_98c1e475831248e307c7db95"),
    ariaLabel: locale => readPreparedProjectCopy(locale).text("/source_f9220c0059e3aa4a1e723044"),
    accept: 'image/png,image/jpeg,image/webp,.json',
  },
} satisfies Record<string, { label: (locale: LangCode) => string; ariaLabel: (locale: LangCode) => string; accept: string }>
