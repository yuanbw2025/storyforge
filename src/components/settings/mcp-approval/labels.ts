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

export const ATLAS_STYLES = { sketch: '简笔地图', illustrated: '绘本地图', painted: '连续绘画' }

export const ATLAS_SYMBOL_STYLES = { watercolor: '水彩图标', ink: '墨线图标' }

export const ATLAS_DISPLAY_MODES = { procedural: { zh: '程序绘制', en: 'Procedural rendering' }, artwork: { zh: '已保存的增强底图', en: 'Saved artwork' } }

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
