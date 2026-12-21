import type { LangCode } from './catalog'
import { messageCatalogSourceHash } from './catalog-source-contract.mjs'
import { ProjectCopyText } from './project-copy-value'

// Only for the local bridge's diagnostic slots. Never call on model output,
// request contents, account addresses, or arbitrary nested error messages.
function localNotice(value: string): ProjectCopyText | undefined {
  switch (messageCatalogSourceHash(value)) {
    case 'b04bcfb81aec1a8b85a9fa37adb6a2d35b557e46dde7b292047c70e12bcc2f52':
      return new ProjectCopyText('/source_9386260bf36e7533b10f9f7b', "Codex 请求已变化，请重新检查要断开的连接。")
    case '577b2b1d45905a685c4a114845385b8a53a8c90b92f28be6767b955fb72eec7d':
      return new ProjectCopyText('/source_4f4ce91054a823f9f9b39bc1', "仅接受 JSON 请求。")
    case '25bfa95f8d316eb49dd4bd9cf5a4bf823a2a7c68402138cfcb07c3d3e3eff923':
      return new ProjectCopyText('/source_696543d1fe9eaaa3958a875a', "无效的 Codex 文本请求。")
    case '66b3c46b3fa86de123bd42eaccca6f707ca663cede9df4bdc216e561fa0d15c8':
      return new ProjectCopyText('/source_12ae1c4c60a3f13442011283', "Codex 记录锁无法识别。")
    case '9f5081940de0593c49fb6374fd9e59c3e471696334ef942d4ef852ddcecf65df':
      return new ProjectCopyText('/source_93b38b1996541c166bea8899', "已有 StoryForge 服务使用此 Codex 记录目录。请停止另一服务。")
    case 'c570fe2a4031ef7e44d8b209e8aefdf7afca971ae557ab380965e9f076340cfe':
      return new ProjectCopyText('/source_ed0e3e947497c7413d2f5ab7', "服务重启，先前请求结果未知；不会自动重发。")
    case 'e13c9ab7a5cefb39f842b54863f9ef9d8cbeb90623f6f38666dba0b451cbf2c5':
      return new ProjectCopyText('/source_6fdb89211406b9d519f4d02e', "Codex 恢复记录无法读取；请保留文件并检查，避免重复生成。")
    case 'd300c3fe83cf9109fbee932c41a8d66e1ed030e1100af655063d4ab22c684e9e':
      return new ProjectCopyText('/source_3f56d022c79106ce6fc510c4', "Codex 返回空结果，未接受为成功生成。")
    case 'd226112f6045b40a239a195a2ef60b1e7823f3a622b5b52c69b676aed84ba1dc':
      return new ProjectCopyText('/source_0f5375dac65c9b5e0fa5527e', "Codex 请求失败。")
    case '8585fb91e37d1c4902dd094259955ea607e6e456c50ad224ddf0b247f56b7125':
      return new ProjectCopyText('/source_fa138cc94a7e2333a925d3c8', "恢复记录保存失败；已阻止新请求，请检查本机磁盘。")
    case '4d561660296efc0c5e6ab5d8ac2d2c8d8623a402dac1ff8520d6e007b7a22422':
      return new ProjectCopyText('/source_4ec6ea52deec27985a4b4c26', "Codex 仅允许本机同源页面访问。")
    case '2f5f76256729c9710d51622fd76ff5aa7cd8d286629eb7bb21af94f3a682d5de':
      return new ProjectCopyText('/source_e4e52ba1dd2569ad05197c9a', "请先停止或完成现有请求，再切换 Codex 登录。")
    case '268073451fd97208fb0f4492581e61b0a74f17d3a3abbcaf70be901147d99241':
      return new ProjectCopyText('/source_38f1cf105d8556a804433d42', "连接已断开；请检查记录后再决定是否重试。")
    case '41fc613adb90b73ab361d80e9f9430855ce5058cd305dccdfd6dd7ce63f1a3d9':
      return new ProjectCopyText('/source_45e46b0d723ebb7fc896e12e', "恢复记录保存失败，已停止接收请求。请检查磁盘并重启本地服务。")
    case '7aa8a2962928f75917bd3ac02729f4009393420283c1ef641aa7a95bc5e7cc70':
      return new ProjectCopyText('/source_02b6d7281e65bbc283944f57', "请求编号已用于不同内容。")
    case '99fbf3230c779822f1826c833d9e0403d00f601170f9339208d5b68329604ea1':
      return new ProjectCopyText('/source_bf75e8276e3eb3080118c50f', "已有 32 条待原作品回收的 Codex 回执；请核对原记录后继续，不会删除旧答复或自动重发。")
    case '915a024832695721a80c6d6abac5cef5810d35feff467fca52683fe9015fae24':
      return new ProjectCopyText('/source_ebbf302e0a4ea568c1af24e9', "Codex 待处理请求已达 32 条。请等待或取消已有请求；不会自动重试。")
    case 'e4c12ee758bd9ba2c0ec112cd58f8f55710dae222f3261760d6d2cc7f66ad2a4':
      return new ProjectCopyText('/source_5ac30744b45f37fa43b24c9a', "无法保存请求记录，未发送模型请求。")
    case '833e47bc90eed1c03f87105bd5040d0c99a71af145bd2c1e8eff9f257dd84f91':
      return new ProjectCopyText('/source_d25adf8bd5c3448a16c8e4d4', "请求记录不存在或已超过保留期限。")
    case '6362c6e1fc112eb7e6a28419b894b22a03009426b157c8f13f0abe29ebd83be0':
      return new ProjectCopyText('/source_47ffcdcd51f18a573d2e1833', "需要原作品明确确认已保存这条回执。")
    case '8e8b29fc36677ab7f734fdff987418f06de4205b51099196510cd8175b1895a5':
      return new ProjectCopyText('/source_5bc6347360369712a7231a36', "原回执尚未形成可交接终态或未登记持有，请保留原记录。")
    case '723ca9f4485059ad4edbf4555fedf3222d07dbeaf1f71d1197afc8f823ed77dd':
      return new ProjectCopyText('/source_cb4330cd16189ce08fe245b1', "原模型、请求摘要或原文摘要不一致；回执继续保留。")
    case '7c6ca64dc79e391175f08177bde9e3219bf4d6e3eb7a99ec6f19279c2a2cef1d':
      return new ProjectCopyText('/source_ee44faf725e245926161d471', "请求已取消。")
    case 'ba64e12e5856f6835cde72a5b94f15355013a64e67a433aeaeb3bf9cb7ffed03':
      return new ProjectCopyText('/source_b8ca46a424699d594b550217', "不支持的 Codex 操作。")
    case '972becfcd6b0da523cd446a3c691405c63b599441dce5be89bf1cab157aae073':
      return new ProjectCopyText('/source_da2a7bd8d1c46925ecf16b48', "无效的 JSON。")
    case '6816620b6baf3b6b758269abaac181fc839061881454a860080ad5fdb3ef0d89':
      return new ProjectCopyText('/source_46eea2704ea2714bec11c4ad', "服务停止，未完成请求不会自动重发。")
    case '47370fea6144e079f8ce8696a66929851fa4d1e22d99b35bac5596220558e235':
      return new ProjectCopyText('/source_00a0c1c8fbccc0d2a8667e3a', "无法启动 Codex 连接服务，请检查本机恢复记录目录的权限。")
    case '8fccb9ad68361295985f3a61e7ca82ee954c493a189aaeb02717de3a2fa18f57':
      return new ProjectCopyText('/source_056d5c1816cac6b43f94f52a', "Codex 已确认本次生成被中断；未完成内容不会成为正式候选，不会自动重发。")
    case 'e2758303b8e8fad7e1364503a7ba20a1eecd765b8eeadee053b2e744a146b46d':
      return new ProjectCopyText('/source_e88ab0a2082956ed95362495', "Codex 未返回可核验的指令来源列表；未发送生成请求。")
    case '7f2b68b3f289037fe7c0c1efef79fd8d051baa160e6640bc1749f1c8ca9efc37':
      return new ProjectCopyText('/source_9f17247118b2df9b44b6f428', "Codex 会话含有未预期的指令来源；未发送生成请求。")
    case 'de08943def6da5a60c52645fbc3b2391f32809f21416c503417f847975ad7ceb':
      return new ProjectCopyText('/source_bec8c13c569e45b0c3678762', "Codex 模型或上下文隔离检查失败；已停止生成。")
    case '39976b0fca9c4788cfd15b4a736ea017ddb52cc56fc28bdc476cff3c924d28f9':
      return new ProjectCopyText('/source_3ed0a3ecad70bc6cdc29a956', "未能启动 Codex。请安装 Codex CLI，或设置 STORYFORGE_CODEX_BIN 为可执行文件路径。")
    case '21bed7f22c4676b1b6e23bfdea0c10e011180cd55ba769faafa5244da83a870b':
      return new ProjectCopyText('/source_e63983408bed29c53e7fd145', "Codex 服务已退出；在途请求结果未知，请检查记录后再重试。")
    case '3fd9b17c65d6ddaf3d9a5caaf5cfdc75eb8e9487a3ac1f97d3392ee17cffa723':
      return new ProjectCopyText('/source_69b3dc7c289eebd3881ab856', "Codex 协议请求失败，请检查版本、登录或模型权限。")
    case '50ee11444bf70b2a936a73056dc1b2f28a9ce2981358c45eaa2513f7e0cd0154':
      return new ProjectCopyText('/source_f2ceacb61139151004c0cddb', "Codex CLI 版本不支持已验证的隔离协议；请升级到 0.162.0 或更高版本。")
    case '77bf916858ce4350fac0b3b172961584f20b6553800e85bc4adda231062a2b86':
      return new ProjectCopyText('/source_d348f8f92d598ee48d538bef', "Codex MCP 配置名称无法安全隔离。")
    case 'bcdbdff0add4ed94a5f3511cb63e3c9358fe77128372c34fe9e492b518708fbd':
      return new ProjectCopyText('/source_c44197922bea64b02b11c3f4', "当前 Codex 配置无法隔离为文本提供商；已阻止生成。请检查版本与受管理配置。")
    case 'cdd785d8e7743cee2a2a9f00b804f13af448686e70c6584cdd2ae22a0c439403':
      return new ProjectCopyText('/source_5a5aa1d682baa7a3203a7961', "Codex 连接已停止。")
    case '95612f0694acf4ca35ee392cbbdf878aee9b8da183b3ac1b426d3c5f1da51fc6':
      return new ProjectCopyText('/source_442298c8129ff95f8bb87b34', "Codex 请求超时；请检查服务状态。")
    case '5c54a0e60994dc87a05d90f0be46181e8250356f4d15cf9ab3cb5b0b0098bd12':
      return new ProjectCopyText('/source_2154930d0f218d49aa0c7b58', "Codex 连接已断开。")
    case '237d0ce80e4416e6fb3957d1e259026067b3e793dfaef7a0c552a69ebee1ee82':
      return new ProjectCopyText('/source_33d2b7997273ffe5668f5901', "当前 Codex 未使用 ChatGPT 登录；不会使用 API Key 或其他提供商代替。")
    case '7a14b958aaa1aac761df98f2ca9af4cfd0c6212a8b794a8ad2473ebdf509c30f':
      return new ProjectCopyText('/source_1dcf32a354864d4d9d733599', "ChatGPT 账号")
    case 'a233488a4f182985fa4c900a38a5eb0ecc19e0f3e81177ca0ebf06386cc2fe9c':
      return new ProjectCopyText('/source_89735dc16418650b91d7ceae', "请先在本机 Codex 中使用 ChatGPT 登录。")
    case 'd7b62a6da247adeb619fdf4c9fc041ecba1a9903216197d154447d5a6e1437ed':
      return new ProjectCopyText('/source_63c4c31143f43a67280871cb', "Codex 模型目录过大，请升级连接服务。")
    case 'bd0ac8fa928c9905003eda5441b351e1e4b7232625b8429d025a4b3c8929d1f3':
      return new ProjectCopyText('/source_6cde4c7f8ba24af5545337a0', "Codex 返回了不受支持的登录地址。")
    case '1f7543d6eec2e9c4780228e5581244e95c39c942cbf843a1513684a1d88d395d':
      return new ProjectCopyText('/source_e853dcda4d2d8ceb933f1dc6', "Codex 登录不可用。请检查本机 ChatGPT 登录；不会切换付费 API。")
    case 'e2f50dfcab72321a87c37b2170e2a3e6ace80f175309552c4548f129d20e5841':
      return new ProjectCopyText('/source_6a35f21a6086d712d73d9d9f', "当前 Codex 模型目录没有所选模型，请刷新模型并重新选择。")
    case 'b9cf498703c55a8cd843b59efc5b2e42cf09a0eb62e79c792c8e35cd51a7cbde':
      return new ProjectCopyText('/source_19bc1d46bfbda4301f76d235', "Codex 实际模型或提供商与 StoryForge 的请求不一致；未发送生成请求。")
    case 'a1a6d437a348d2c44318d8503b839152a150a51fb23eadddbc77e332d853dc32':
      return new ProjectCopyText('/source_486dd7eb47146310f08e7b37', "请求已取消；未完成内容不会成为正式候选。")
    case '7026a3b5807a9d46da7e1222f9c75570f82ce3c68471906672ec355f89dd9cb2':
      return new ProjectCopyText('/source_f29cbf07672a00987beb44ba', "Codex 生成超过 20 分钟，已停止。")
    case '171a93c51f1132ccc19d1c62654d0efa720bc8d6165df04faf179cd37ef75aea':
      return new ProjectCopyText('/source_7c37c47af8c0b6890babb599', "Codex 已断开，在途请求结果未知。")
    case 'e179ac5048f5e8273dec878d2769d9c638088480e7f0517f687f43907b82ca59':
      return new ProjectCopyText('/source_182d841ff9636811f6bfb0a4', "Codex 请求了不允许的工具；本次结果已被阻止。")
    case '7ff5e302d820d971cd4920507a49ab4f36ee3af40145454cf6c681dbd0dcd27e':
      return new ProjectCopyText('/source_fde00c8813d137ab48390c2a', "Codex 尝试执行文本生成范围外的工具；已阻止本次结果。")
    case '317ed23e5bba3430241892d35793a86218c4a22e005475624104deaaff0d36da':
      return new ProjectCopyText('/source_22e59a287f14d70a44fc9a1a', "Codex 返回或恢复记录处理失败，已停止本次请求。")
    case '17c15ee7696d48451478643f6d1353428daefe8dfdb779968dfad2663c435763':
      return new ProjectCopyText('/source_648c2bc249a96b92087fb6f7', "Codex 登录状态已改变，已阻止发送。")
    case '04add384c8196f90b32b6ebad857f783cbae055f8f35b62387ac89dec363779b':
      return new ProjectCopyText('/source_75c306b563bfac58e8f44a28', "Codex 结束通知无法核验，本次结果未知；不会自动重发。")
  }
}

function turnLabel(code: string): ProjectCopyText | undefined {
  switch (code) {
    case 'contextWindowExceeded': return new ProjectCopyText('/source_7e483eb7d0f629a7f2157bcb', "上下文长度超限")
    case 'sessionBudgetExceeded': return new ProjectCopyText('/source_b3557fcacecf93041fa399ae', "单次会话预算超限")
    case 'usageLimitExceeded': return new ProjectCopyText('/source_de8fca721ca5db403bffbce9', "使用额度已达上限")
    case 'rateLimitExceeded': return new ProjectCopyText('/source_c2ba2a9370e791954d4fdffc', "请求频率受限")
    case 'flexUnavailable': return new ProjectCopyText('/source_9b2eb5d378c93703c7de700a', "弹性处理暂不可用")
    case 'serverOverloaded': return new ProjectCopyText('/source_75889c7f2226c4642d4071e9', "服务暂时过载")
    case 'cyberPolicy': return new ProjectCopyText('/source_9e0999918b08b1c5f00ea5d5', "请求受提供商策略限制")
    case 'misalignmentPolicyViolation': return new ProjectCopyText('/source_9e0999918b08b1c5f00ea5d5', "请求受提供商策略限制")
    case 'tooManyDenials': return new ProjectCopyText('/source_2cfa7a6ab5ed93ef55586ba8', "请求被提供商停止")
    case 'internalServerError': return new ProjectCopyText('/source_040a4dae059bdfd5800f2d06', "提供商内部错误")
    case 'unauthorized': return new ProjectCopyText('/source_831bea11aa583ee1f40cd7c8', "提供商未授权本次请求")
    case 'badRequest': return new ProjectCopyText('/source_eb2589593135f68900ae9f58', "请求参数未被提供商接受")
    case 'threadRollbackFailed': return new ProjectCopyText('/source_e538f553f3ffb81af05bf4de', "提供商无法回退会话")
    case 'sandboxError': return new ProjectCopyText('/source_352ebff48f47bcbb9955aca7', "提供商隔离环境错误")
    case 'other': return new ProjectCopyText('/source_cbbbc48efe50d3aecd5c6a5d', "提供商未给出可识别原因")
    case 'httpConnectionFailed': return new ProjectCopyText('/source_2338ecfbae99cc63bd934563', "上游连接失败")
    case 'responseStreamConnectionFailed': return new ProjectCopyText('/source_b5c6baf613fe6a180448a875', "回复流连接失败")
    case 'responseStreamDisconnected': return new ProjectCopyText('/source_2c3981ab36e91a1326c325f0', "回复流已断开")
    case 'responseTooManyFailedAttempts': return new ProjectCopyText('/source_eee546f1e1737f5cb762b7d1', "提供商已停止失败尝试")
  }
}

// Reconstruct a public turn envelope only from allowlisted protocol fields.
// Exact round-trip rejects unknown variants, non-canonical status and suffixes.
function publicTurn(raw: string): ProjectCopyText | undefined {
  const parts = /([a-zA-Z]+)(?:，HTTP ([45]\d{2}))?）/u.exec(raw)
  let detail: ProjectCopyText | '' = ''
  if (parts) {
    const code = parts[1], label = turnLabel(code)
    if (!label) return
    if (parts[2] && !['httpConnectionFailed', 'responseStreamConnectionFailed', 'responseStreamDisconnected', 'responseTooManyFailedAttempts'].includes(code)) return
    const status = parts[2] ? '，HTTP ' + parts[2] : ''
    detail = new ProjectCopyText('/source_6a37a3e949cacb692a5c4648', `（提供商报告：${label}；${code}${status}）`,
      { p0: label, p1: code, p2: parts[2] ? ' HTTP ' + parts[2] : '' })
  }
  const message = new ProjectCopyText('/source_f5ee55af8b6fa336e9ba603b', `Codex 已确认本次生成失败${detail}；未完成内容不会成为正式候选，不会自动重发。`, { p0: detail })
  return message.original === raw ? message : undefined
}

export function codexDiagnostic(raw: string): ProjectCopyText | string {
  if (!raw || raw.length > 512) return raw
  return localNotice(raw) ?? publicTurn(raw) ?? raw
}

export function codexNoticeText(raw: string, locale: LangCode): string {
  const notice = codexDiagnostic(raw)
  return typeof notice === 'string' || locale === 'zh-CN' ? raw : notice.formatNative(locale)
}
