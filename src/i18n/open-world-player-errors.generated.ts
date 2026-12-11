// Generated from declared player failure fields and the one master table. Do not edit.
import type { TextOpenWorldPlayerIssueV1 } from '../lib/open-world/player-resilience'
import type { TextOpenWorldRuntimeAIFailureV1 } from '../lib/open-world/runtime-ai-error'
import type { LangCode } from './catalog'
import { messageCatalogSourceHash } from './catalog-source-contract.mjs'
import { ProjectCopyFragment, readPreparedProjectCopy } from './project-copy-value'

type Render = (locale: LangCode) => string
class PlayerFailureFieldCopy extends ProjectCopyFragment {
  constructor(original: string, private readonly render: Render) { super(original) }
  formatNative(locale: LangCode): string { return this.render(locale) }
}
const fields = new Map<string, Render>([
  ["failure|provider_authorization|message|c6794ad7441b899a32a3b7a54c742e0a78da5b027c4bf63619681a2e4fe4cf89", locale => readPreparedProjectCopy(locale).text("/source_8a641a4b6efa42bfe5da54c4")],
  ["failure|provider_authorization|recovery|fa1344654ae614e60f4ec51706aa5a3b5100ba54219007c81ab2c07d0198cdef", locale => readPreparedProjectCopy(locale).text("/source_9d035b87be0b277f7c4a32a3")],
  ["failure|provider_quota|message|c41863bfe88ade866b4e886fea4b1de1c6609160f3169f4de104cf48ace3e00d", locale => readPreparedProjectCopy(locale).text("/source_621a27cc41d6c36a9d5a2779")],
  ["failure|provider_quota|recovery|12054c1ed96929bd86544ee1e670012bcf7c9808379d8fac914aded6afa694ac", locale => readPreparedProjectCopy(locale).text("/source_4fe32b56b4f6e83a04273b19")],
  ["failure|provider_rate_limited|message|655f20d8aa1f9e3806863e1bd98ed7dc157ced6f00db58f1659ffc0f4aa486e0", locale => readPreparedProjectCopy(locale).text("/source_81bb077436411b57bff473d5")],
  ["failure|provider_rate_limited|recovery|e811351e3455d12cd20f428b526914b5d604caf73a368b916302565e046612d6", locale => readPreparedProjectCopy(locale).text("/source_c394f4cd970be8d686a5c65c")],
  ["failure|provider_request_rejected|recovery|2c3c7a4c7fe9cf1c037948022d396cbe006af3056d35bda155ecfae21b4870ce", locale => readPreparedProjectCopy(locale).text("/source_bf902e9513fb923a1f957944")],
  ["failure|provider_result_unknown|message|3adb5e787e6b0592a9ae102c94640507056b0ed239e7809a6bc342ad31056729", locale => readPreparedProjectCopy(locale).text("/source_490f9a4d4cb6c101910a6566")],
  ["failure|provider_result_unknown|message|47ccdfa3edb0ffd563dd28f9b828dbf6870a30d45fe7a0a5431680ca369c5922", locale => readPreparedProjectCopy(locale).text("/source_ada8a52897eda39b64e63a32")],
  ["failure|provider_result_unknown|recovery|4890ae4024d6e47c797d6c12ac9ef65363e7394b034301115ddbcbf1afebc266", locale => readPreparedProjectCopy(locale).text("/source_b2b9930f967c522cfc0b23a1")],
  ["failure|provider_timeout_unknown|message|3adb5e787e6b0592a9ae102c94640507056b0ed239e7809a6bc342ad31056729", locale => readPreparedProjectCopy(locale).text("/source_490f9a4d4cb6c101910a6566")],
  ["failure|provider_timeout_unknown|message|47ccdfa3edb0ffd563dd28f9b828dbf6870a30d45fe7a0a5431680ca369c5922", locale => readPreparedProjectCopy(locale).text("/source_ada8a52897eda39b64e63a32")],
  ["failure|provider_timeout_unknown|recovery|4890ae4024d6e47c797d6c12ac9ef65363e7394b034301115ddbcbf1afebc266", locale => readPreparedProjectCopy(locale).text("/source_b2b9930f967c522cfc0b23a1")],
  ["failure|provider_transient|message|b192368c2b9c80618283e175081514dcf1c7a92d5560750f21cc2fa23802cfb7", locale => readPreparedProjectCopy(locale).text("/source_25661e8373d5ff25fa4f7a4c")],
  ["failure|provider_transient|message|e6c2e3fe15c8e5bb0961b92dfdad9e889802dcaaad83b2dbc538ebc3af226451", locale => readPreparedProjectCopy(locale).text("/source_6f7b6de34d331b97f81814c0")],
  ["failure|provider_transient|recovery|8cb7c59a8f726e5df6cf79aface7f9082dc4b179e99809a993729bb5e1015821", locale => readPreparedProjectCopy(locale).text("/source_43b4b21cd273bacce1c513ec")],
  ["failure|provider_transient|recovery|b86f6ff71e714da47d6c0550d3806e490544467c4d315e3d7624eab108924eb1", locale => readPreparedProjectCopy(locale).text("/source_91370c7479a8c28f878cef74")],
  ["failure|runtime_ai_budget_blocked|message|c15abb962c86da86bb631d7cb6e84f99c373b5ed8af1e04e37c4a305dbc1afce", locale => readPreparedProjectCopy(locale).text("/source_05df98f34aecc839f2eb9f77")],
  ["failure|runtime_ai_budget_blocked|recovery|d19597e366f63d9f320bcd2477a5c4802ca1408bcb5d7dec978506d76dafd392", locale => readPreparedProjectCopy(locale).text("/source_a37cc29db9d0a1e4bacad4a6")],
  ["failure|runtime_ai_cancelled|message|c9a458f2a41c8869a192af5c7979725fd4a06c0aadd1674507de08b048590934", locale => readPreparedProjectCopy(locale).text("/source_32d0dde405535744ef48fa26")],
  ["failure|runtime_ai_cancelled|recovery|028566682d127cdcc3b2eefe0d6b72e92e58d39edcdba6424025e263d9354ec8", locale => readPreparedProjectCopy(locale).text("/source_b224721d5e88cc992d937949")],
  ["failure|runtime_ai_candidate_blocked|message|91db47edec74fb084475c501f8bec3eaba5f64b878e5821da150b7593d109b24", locale => readPreparedProjectCopy(locale).text("/source_ef6387522cad6690ae9b04b1")],
  ["failure|runtime_ai_candidate_blocked|recovery|8bda8ccca0dab3232900ed357c5b0edbfbeecc8b0bcd386b60fdb8d00009333d", locale => readPreparedProjectCopy(locale).text("/source_bb0ff8b1155cb0543b83655b")],
  ["failure|runtime_ai_execution_blocked|message|0a62e18159c9a9bb193ec53e4be9e358542ae4a9d2080bf748e49d27e3e5b4b5", locale => readPreparedProjectCopy(locale).text("/source_9610a8ab41c61e3887b6c12d")],
  ["failure|runtime_ai_execution_blocked|recovery|5882f355f8d7175fae9aee7435a53824a5d4bf73390ab8e07dc7af90a50fd862", locale => readPreparedProjectCopy(locale).text("/source_6bdc707a05994d51967909bb")],
  ["failure|runtime_ai_protocol_blocked|message|9865678f324fea46ae27cccaadb303aec6779223e2e577c01dae40e22f277ef3", locale => readPreparedProjectCopy(locale).text("/source_8edeb5d40fac226d87d02ae6")],
  ["failure|runtime_ai_protocol_blocked|recovery|5f09827f354544acce83f6540221a112b945bae92e151d5bb09ef0b77a2c5627", locale => readPreparedProjectCopy(locale).text("/source_55cdb23e7e71d396bc4d8360")],
  ["failure|runtime_ai_timeout|message|018650f487525cf8a765505408d7d0cbe4ff10a1fe288f76a3e31fb1999d20d0", locale => readPreparedProjectCopy(locale).text("/source_43144978333075fabd9eaf57")],
  ["failure|runtime_ai_timeout|message|7751010940ea6d2335c92942a657d524a2c772f3b00df886b59e419aa313450c", locale => readPreparedProjectCopy(locale).text("/source_b0a4061d3148d99dbeb82a9f")],
  ["failure|runtime_ai_timeout|recovery|e575ab2e152bc8562f9483898a901721c61f5ead5894ca9944914cb4622bdcf2", locale => readPreparedProjectCopy(locale).text("/source_570c4d3627aebb2b0f3ff1b7")],
  ["failure|stale_input|message|970e0acec70357f500744989a3d1f7e0d9c461afcd3f5efb2272d84da0b16376", locale => readPreparedProjectCopy(locale).text("/source_6f4a7b65c62f507b6e87c07a")],
  ["failure|stale_input|recovery|7d1c4b9ae6fb6a4f8df01baa34b2dfb4eced65573c4e7370b127be821ab0d45d", locale => readPreparedProjectCopy(locale).text("/source_b4b82b7541c9013a6358e38b")],
  ["issue|TOW-PLAYER-INTEGRITY|guidance|0c030fa372ccf70523639593269dcb361c23dda00bdf175ea0414b9ae2a3ad66", locale => readPreparedProjectCopy(locale).text("/source_c17f120c9bd4ed253deb2a4e")],
  ["issue|TOW-PLAYER-INTEGRITY|guidance|4794459e8174c130ab31bbd8fd2da1fbd9569d70d86dc16d95d0ceb02367ca4c", locale => readPreparedProjectCopy(locale).text("/source_e75f360e0226d2403ff22776")],
  ["issue|TOW-PLAYER-INTEGRITY|guidance|98aeab7f1116dc8c98ae8db061700410c7410250ec264060ffbf1b2d36c47f4e", locale => readPreparedProjectCopy(locale).text("/source_9de7bb6589052aef58bb4785")],
  ["issue|TOW-PLAYER-INTEGRITY|message|4702a66f7f2bfe749a68b8e6621b88b91bd1ba8faab7fc5f3988a69da09a6129", locale => readPreparedProjectCopy(locale).text("/source_16c7b7b3bb8f4ce9e8a39d7a")],
  ["issue|TOW-PLAYER-INTEGRITY|message|8bef4ebef142e4b0f434d1ae4b450f5a6cf526507827ae07ddec06a2b9e3eb54", locale => readPreparedProjectCopy(locale).text("/source_e861b9e06dd408fc243c8134")],
  ["issue|TOW-PLAYER-INTEGRITY|message|96f0bb8038994968d6f8334f7f45c25cb7cb155af6836ce39715ea625b66b32f", locale => readPreparedProjectCopy(locale).text("/source_1a6284872572470891d28254")],
  ["issue|TOW-PLAYER-INTEGRITY|title|460bbbce191c55fd950bfb3d201463ac48f59d459390bfa549e9b5dad5614160", locale => readPreparedProjectCopy(locale).text("/source_b6238aefe924875c9434b3a2")],
  ["issue|TOW-PLAYER-INTEGRITY|title|85fa409e95e8db8ac50b87b67908b77ee8bda36c13c2c91de70cf136bfbb890a", locale => readPreparedProjectCopy(locale).text("/source_a50637a93e176e35db4d8ced")],
  ["issue|TOW-PLAYER-INTEGRITY|title|c61cab5c77cbf298d5a3da50b10d8fc7c1771a6698ae71087d7129a800e6f718", locale => readPreparedProjectCopy(locale).text("/source_7a6fbe48d7e632539f424d95")],
  ["issue|TOW-PLAYER-LOAD|guidance|b49938ec4b3d86876d1b2b95f859824dace1b44b5fad0c6d997bb44b19702acd", locale => readPreparedProjectCopy(locale).text("/source_92c7cbcc5e45feb2e5c834aa")],
  ["issue|TOW-PLAYER-LOAD|message|c1f23eb895ec6bdfb193dc9099e35450044612556cf56dceebf5ba82ee19ce0c", locale => readPreparedProjectCopy(locale).text("/source_e72261eac6cb950314378eca")],
  ["issue|TOW-PLAYER-LOAD|message|f4d54e992e74295b10bcf41622e29df8934e99b65ebdd2d4ad069710f8a301ad", locale => readPreparedProjectCopy(locale).text("/source_1b81412aa339a9494f77b038")],
  ["issue|TOW-PLAYER-LOAD|title|3b1d691f811112065c725249bbebcd63dad4fb1f1c315cb48c9a5038808fd559", locale => readPreparedProjectCopy(locale).text("/source_1bde46408f3fbf461c8dab86")],
  ["issue|TOW-PLAYER-LOAD|title|d2b7f91e9b90c479c26ad2fde698ac080c76bc3e0a81bf1248cdfafcd6e441e5", locale => readPreparedProjectCopy(locale).text("/source_907e4d4c4235909d7fa4c900")],
  ["issue|TOW-PLAYER-OPERATION|guidance|374043eed2122829c96eff94e25a01bc67ac6556ccee5dc16e94b782be8bd6da", locale => readPreparedProjectCopy(locale).text("/source_2c18231faf00fe870ac7545c")],
  ["issue|TOW-PLAYER-OPERATION|message|4ca23aa7add48f65138de08007e8518da8faa8048b2f869cff981ba834c97540", locale => readPreparedProjectCopy(locale).text("/source_a4a30e2159dbec7bb1cadb8d")],
  ["issue|TOW-PLAYER-OPERATION|title|d2fa0b62555cfe3deb1c0a94daf5944a1419f559fc6c1d9a5c3734814cf48ead", locale => readPreparedProjectCopy(locale).text("/source_aad8f3c180a40947493f0aa3")],
  ["issue|TOW-PLAYER-OPTIONAL-AI|guidance|b039239a9de543a4a3d9ac0f46f4d79b17fe237302bb6152fd59d70239fda653", locale => readPreparedProjectCopy(locale).text("/source_32c6815427d37a688a891145")],
  ["issue|TOW-PLAYER-OPTIONAL-AI|message|608a62e7612804d9a1477121533fdc6a49667685d2a52224f3770a09ffe4224b", locale => readPreparedProjectCopy(locale).text("/source_ed6cd2b978e219031537459a")],
  ["issue|TOW-PLAYER-OPTIONAL-AI|title|d113830b7d585b6868cbf49fa501bbae1bccc917eaca5ae810cc3ca4597737ee", locale => readPreparedProjectCopy(locale).text("/source_4dcdf409b673247712557021")],
  ["issue|TOW-PLAYER-STALE|guidance|979197af0b90469a36ca6c763bab3fbc5b1191719eedc0983ad49b68697eca9a", locale => readPreparedProjectCopy(locale).text("/source_3011b6c017a7ea21dd17750e")],
  ["issue|TOW-PLAYER-STALE|message|6a3e6b96d76cca40bb7bccde030d36bf0ef13afde7a958f311d940bad196e769", locale => readPreparedProjectCopy(locale).text("/source_0a07a59f91a7d2ed150e3d0e")],
  ["issue|TOW-PLAYER-STALE|title|90c19160d08945eb47da4a9b424499fed051e740331f71a9040d244ed80c14b7", locale => readPreparedProjectCopy(locale).text("/source_839891007b312bd7408b9320")],
  ["issue|TOW-PLAYER-STORAGE|guidance|89b8fa0e6da1bf89815d1f4042c946a19731d68a50048608fe1d55fb378b3a0f", locale => readPreparedProjectCopy(locale).text("/source_f7164696987b83a64be9b074")],
  ["issue|TOW-PLAYER-STORAGE|message|99e6ea2b725e9e404093372108fb99a93d6edc887ceeb00486018015f805392d", locale => readPreparedProjectCopy(locale).text("/source_0752353d70ee1b709398b36c")],
  ["issue|TOW-PLAYER-STORAGE|title|23793b05c6131b36dd0749cbcab310a4b5bdea452b25e4a5e8301b89198eb404", locale => readPreparedProjectCopy(locale).text("/source_6566065a86337b16adb3dcdd")],
  ["issue|TOW-PLAYER-UNKNOWN-RESULT|guidance|c1b939723ea16a126bbb1d51c1fb6700ae1e871b652fa9fd89741d0b83fcad8d", locale => readPreparedProjectCopy(locale).text("/source_660ccaa2382c30254ff9d5b0")],
  ["issue|TOW-PLAYER-UNKNOWN-RESULT|message|ebd83a9f97648ded810263ad2d8348f5308a32a81dd69fa6c0e76d143750467a", locale => readPreparedProjectCopy(locale).text("/source_b22fb774c9e6dce61eca1986")],
  ["issue|TOW-PLAYER-UNKNOWN-RESULT|title|406acd995a829fbcd3428473d58bbf36fe01a54c8a319fc853f157912478b376", locale => readPreparedProjectCopy(locale).text("/source_c4276dd37533e5c0b4d995db")],
])
function fieldCopy(profile: 'issue' | 'failure', code: string, field: string, original: string): string | ProjectCopyFragment {
  const render = fields.get([profile, code, field, messageCatalogSourceHash(original)].join('|'))
  return render ? new PlayerFailureFieldCopy(original, render) : original
}
/** Exact owned software fields are presented; unknown codes/diagnostics stay verbatim. */
export function textOpenWorldPlayerIssueFieldCopyV1(issue: TextOpenWorldPlayerIssueV1, field: 'title' | 'message' | 'guidance'): string | ProjectCopyFragment {
  return fieldCopy('issue', issue.code, field, issue[field])
}
export function textOpenWorldRuntimeFailureFieldCopyV1(failure: TextOpenWorldRuntimeAIFailureV1, field: 'message' | 'recovery'): string | ProjectCopyFragment {
  if (failure.code === 'provider_request_rejected' && field === 'message' && typeof failure.responseStatus === 'number' && Number.isFinite(failure.responseStatus)) {
    const status = failure.responseStatus, token = String(status), start = failure.message.indexOf(token)
    const frame = start < 0 || failure.message.indexOf(token, start + token.length) >= 0 ? null
      : failure.message.slice(0, start) + '{p0}' + failure.message.slice(start + token.length)
    if (frame !== null && messageCatalogSourceHash(frame) === "be584189e24005f184ff73c109dee103c0c534506d7960ae36f0067714e6b5a5") {
      return new PlayerFailureFieldCopy(failure.message, locale => readPreparedProjectCopy(locale).text("/source_d02306ed6a2d7491e89a744d", {p0: status}))
    }
  }
  return fieldCopy('failure', failure.code, field, failure[field])
}
export function textOpenWorldPlayerIssueFieldTextV1(locale: LangCode, issue: TextOpenWorldPlayerIssueV1, field: 'title' | 'message' | 'guidance'): string {
  const copy = textOpenWorldPlayerIssueFieldCopyV1(issue, field)
  return typeof copy === 'string' ? copy : copy.formatNative(locale)
}
export function textOpenWorldRuntimeFailureFieldTextV1(locale: LangCode, failure: TextOpenWorldRuntimeAIFailureV1, field: 'message' | 'recovery'): string {
  const copy = textOpenWorldRuntimeFailureFieldCopyV1(failure, field)
  return typeof copy === 'string' ? copy : copy.formatNative(locale)
}
