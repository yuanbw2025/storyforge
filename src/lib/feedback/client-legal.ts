/** Bundled, offline-readable legal copy. The document is available on demand; application startup is never gated. */
export const CLIENT_LEGAL_VERSION = '2026-12-01.1'
export const CLIENT_AGREEMENT_KEY = 'storyforge-client-agreement-v1'
export const clientAgreementRequired = () => !import.meta.env.DEV && ['portable', 'android'].includes(import.meta.env.MODE)
export function clientLegalLinks(chinese: boolean) {
  return chinese ? { privacy: 'https://storyforge-lab.com/privacy', terms: 'https://storyforge-lab.com/terms' }
    : { privacy: 'https://global.storyforge-lab.com/en/privacy', terms: 'https://global.storyforge-lab.com/en/terms' }
}
export const USAGE_NOTICE = '在您同意本协议后，我们会处理必要的软件使用情况及故障诊断信息，用于维护软件运行、排查问题和改善使用体验。相关信息限于软件版本、系统类型、发行渠道、使用日期、随机生成的标识及经过处理的错误摘要，不收集您的作品正文、提示词、模型回复或 API 密钥。您主动提交的问题或建议，将用于处理反馈和改进产品。'
export interface LegalSection { title: string; text: string }
export const CLIENT_TERMS: LegalSection[] = [
  { title: '邮箱账号与客户端使用统计', text: '新版首次使用需验证邮箱，可沿用官网和社区账号。账号中心记录账号、随机安装标识、软件版本、系统平台、发行方式和联网前台使用日期，用于分别统计注册账号和实际客户端使用；不接收作品、提示词、模型回复或密钥。日记录保留13个月，首次使用记录随账号保留，完成注销后删除。账号会话连续90天未使用会过期，可在设置退出；本机作品不会随账号切换或退出而删除，也不自动跨设备同步。登录不会自动开启额外故障诊断。账号数据导出和注销可在官网账号中心办理。' },
  { title: '一、协议范围与接受', text: '本协议适用于北京悬象科技有限公司提供的 StoryForge 故事熔炉官方客户端及相关支持服务。请在使用前阅读本协议（含个人信息与隐私保护条款），尤其是内容规范、第三方服务、责任限制及信息处理条款。您可以在设置页底部随时查阅本协议；继续使用本软件表示您接受本协议；不同意时可停止使用官方客户端。开源代码及第三方组件仍按各自许可证授权，本协议不撤销或缩减您已依法取得的开源许可权利。' },
  { title: '二、软件用途与使用条件', text: 'StoryForge 是辅助创作、整理和管理叙事作品的软件。功能范围以实际版本及页面说明为准，实验性功能可能调整。请使用与设备兼容的版本，并自行保管设备、备份和服务凭据。未成年人应在监护人的指导下使用；涉及未成年人个人信息的事项，请由监护人与我们联系。' },
  { title: '三、第三方 AI 与外部服务', text: '使用 AI 功能时，您自行选择并配置第三方服务。软件会将完成您所请求任务所需的输入及相关上下文发送给该服务。服务可用性、模型输出、费用及信息处理遵循该服务提供方的规则。我们不销售模型调用额度，也不保证第三方服务持续可用。请勿提供无权提交的材料、个人信息或保密资料。' },
  { title: '四、作品与知识产权', text: '您原有作品及材料的权利不因使用软件而转移。您应确保输入、导入、使用和发布的材料具有合法来源和相应授权。我们不会仅因您使用软件而取得作品的公开发布、销售或模型训练授权。AI 生成内容的权利归属、独创性及可商用性应结合适用法律、输入材料和服务条款判断，软件不作统一保证。软件源代码适用仓库中的 MIT 许可证，第三方组件和插件适用各自许可。' },
  { title: '五、内容与行为规范', text: '不得利用本软件制作、传播或协助实施法律法规禁止的内容和行为，包括危害国家安全、泄露国家秘密、煽动恐怖主义或暴力犯罪、淫秽色情、涉及未成年人的性剥削或性虐待、诈骗、侵害他人隐私或知识产权等。不得上传恶意代码、窃取凭据、攻击服务或伪造反馈。正常文学创作中的冲突、犯罪和战争描写，应结合语境及适用法律判断；本条不表示所有相关题材均被禁止。' },
  { title: '六、AI 输出与发布责任', text: 'AI 输出可能存在错误、偏见、遗漏、重复或不适当内容，不构成专业意见或事实保证。请在采纳、导出和发布前检查内容及权利来源，依法履行涉及 AI 生成内容的标识等义务。软件提供辅助工具不代表对每项输出完成了人工审核，也不保证您提交给第三方平台的作品能够通过审核。' },
  { title: '七、本地保存与备份', text: '作品默认保存在本地。卸载、清理浏览器或应用数据、设备故障及存储空间不足可能影响内容保存。请定期导出并检查备份，在升级或安装插件前保留重要作品副本。上述提醒不免除我们依法应承担的产品或服务责任。' },
  { title: '八、软件使用与故障诊断', text: USAGE_NOTICE },
  { title: '九、反馈与功能建议', text: '您可以通过内置入口报告未造成崩溃的问题或提交建议。请在发送前检查填写内容及附带信息，避免包含无关敏感内容。反馈用于排查问题、联系支持和改进产品，未经授权不会直接转为公开内容。提交反馈不意味着我们承诺实现全部建议或在固定期限内修复全部问题。' },
  { title: '十、更新、插件与服务调整', text: '请从官方渠道获取软件和更新。客户端可提示可用更新，下载和安装按页面确认流程进行；更新前请保存工作并备份。第三方插件可能需要访问本地内容或外部服务，请检查来源、权限及许可。我们可以为维护、安全或产品调整更新相关服务，对重大变化作合理通知；不会据此擅自删除您的本地作品。' },
  { title: '十一、责任范围与违规处理', text: '我们会采取合理措施维护软件和支持服务，但不能保证不存在故障或中断。因第三方服务、网络、设备或不可抗力造成的问题，依法根据实际原因和责任处理。对于违法或滥用在线服务的行为，我们可采取与风险相称的限制措施，并提供联系渠道。任何免责条款均不排除法律禁止排除的责任，也不排除因故意或重大过失依法应承担的责任。' },
  { title: '十二、协议变更、法律适用与联系', text: '协议更新时会提供可查阅的新版本；影响您的重要权利或需要重新授权的变更，会重新提示确认。本协议适用中华人民共和国法律，争议可先协商解决，协商不成时向依法有管辖权的人民法院提起诉讼。运营主体：北京悬象科技有限公司。联系及投诉邮箱：BJxuanxiangkeji@163.com。' },
  { title: '十三、个人信息与隐私保护', text: '您的作品及创作资料默认保存在本地。仅在您主动使用第三方 AI、外部连接或插件时，完成任务所需的内容才会发送给相应服务，其处理适用该服务自身规则。我们在中国境内保存收到的支持服务记录，并采取访问控制等保护措施；使用记录保存约 38 天，故障摘要 30 天，主动反馈 90 天，随机标识在连续 400 天未使用后清理。因法定义务确需延长的，仅在必要范围内保留；恢复备份随轮换清理。' },
  { title: '十四、您的权利与未成年人保护', text: '您可以通过 BJxuanxiangkeji@163.com 联系我们，申请查询、更正或删除相关记录，或撤回相关授权；主动反馈可提供提交编号。撤回不影响此前基于授权进行的处理。未满十四周岁的用户应由监护人阅读本协议并就个人信息处理联系支持，不应自行提交个人信息。' },
]
export function clientAgreementAccepted(): boolean {
  try {
    const value = JSON.parse(localStorage.getItem(CLIENT_AGREEMENT_KEY) ?? 'null')
    return value?.terms === CLIENT_LEGAL_VERSION && typeof value?.acceptedAt === 'string' && Number.isFinite(Date.parse(value.acceptedAt))
  } catch { return false }
}
export function acceptClientAgreement(): boolean {
  try {
    localStorage.setItem(CLIENT_AGREEMENT_KEY, JSON.stringify({ terms: CLIENT_LEGAL_VERSION, acceptedAt: new Date().toISOString() }))
    return clientAgreementAccepted()
  } catch { return false }
}
