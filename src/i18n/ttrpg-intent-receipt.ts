import type { TtrpgViewerProjectionV1 } from '../lib/ttrpg/viewer-projection'
import type { LangCode } from './catalog'
import { messageCatalogSourceHash } from './catalog-source-contract.mjs'
import { readPreparedProjectCopy } from './project-copy-value'

type Receipt = Pick<TtrpgViewerProjectionV1['recentIntentReceipts'][number], 'terminalStatus' | 'reason'>
type Read = (locale: LangCode) => string

export function intentStatusText(locale: LangCode, status: Receipt['terminalStatus']): string {
  switch (status) {
    case 'needs-clarification': return readPreparedProjectCopy(locale).text('/source_5d471b10a67ab749fd3b690c')
    case 'rejected-illegal': return readPreparedProjectCopy(locale).text('/source_07f5f4818efd785cdd5ef76a')
    case 'interrupted': return readPreparedProjectCopy(locale).text('/source_c75ac3987cae265a7fe3c132')
    case 'queued/deferred': return readPreparedProjectCopy(locale).text('/source_183c24c79b3c5a457101e7fe')
    case 'cancelled': return readPreparedProjectCopy(locale).text('/source_7bb7be960491445b6fa033b1')
  }
}

// These are the original classifier's finite reasons and recovery triggers.
// A receipt is immutable. Only its two software-controlled fields are read.
const clarification = new Map<string, Read>([
  ['664e31aea331b9408b1c575701d4722fe952b410b699c890bdeb27eaf3d74e40', locale => readPreparedProjectCopy(locale).text('/source_ef5e9cbcae5cfc1b50329fe1')],
  ['fddc780a3afb69815befee9012daf41081a9f1686b04d6d509dc5670d42dd171', locale => readPreparedProjectCopy(locale).text('/source_0305ed1db8fa9f4c3f0ffb2c')],
])
const rejected = new Map<string, Read>([
  ['a8e92245950fbc77f38e43c24a026843a64d5ff6ed51e72f5ad6a50c0fc530fa', locale => readPreparedProjectCopy(locale).text('/source_13126922736f6582f3f9aaf6')],
  ['87aabdeff8d0c34ba21ef4cfe085c7d67ab7b8ff1fb30d3d54bedad02931dacd', locale => readPreparedProjectCopy(locale).text('/source_20c94af887de16c4f7a857cd')],
  ['9ddd99c827e941fa72723fffdc7c8173e082f49c9a414b0f5460e3731ce25580', locale => readPreparedProjectCopy(locale).text('/source_f4115f717523350879b9ab5f')],
  ['366bd4d8f5dc777f8cc31989646c97d732cf1ff26e37b6aa6f5af97776d38994', locale => readPreparedProjectCopy(locale).text('/source_5af0aeae6b5931bbb665d943')],
  ['42a4621a97f42a9ccebefdb7fc2cf00dd8368ac6a526ff90b74e873c9617a214', locale => readPreparedProjectCopy(locale).text('/source_6b33a61b8f7a2e96507a3a26')],
  ['eb9f07177de1f4e53988aeb5ea19a6d07286bb90719ac1a33308da4d8d9247b4', locale => readPreparedProjectCopy(locale).text('/source_119fa5f3b1b7076dbcf9efbe')],
])
const triggers = new Map<string, Read>([
  ['8735770c2979054d3d34e6d970cec8706f29c5c7d0e685b29d37178122afa67a', locale => readPreparedProjectCopy(locale).text('/source_b45645250d519a54c7ff378d')],
  ['026346af4017e25b9ebc763cd2554967f3da51127d023a1419020ea23d75d495', locale => readPreparedProjectCopy(locale).text('/source_e246195c1a39636ea3f94c9b')],
  ['859b40c492bcc82848943468a7f6cb358e0f1738e94a62130b3107fbc673601d', locale => readPreparedProjectCopy(locale).text('/source_81f0b1df66ab6f9f202bf7ac')],
  ['344cc14b03e01aef2fb5e4fbf0723d272414cb4024d91417bd75e21fbddf8731', locale => readPreparedProjectCopy(locale).text('/source_4ab69d4c0f44350623527d08')],
  ['0f8efeb93dfcc4f46bfd27f4c0f1e96a7a1c8f5d7cbc6e2f6c7b21419cbd2dc1', locale => readPreparedProjectCopy(locale).text('/source_7691d77c83914260ccc86f6b')],
  ['9a8402e3f799b1abd3a92e80416daec5c738d909540594ed6542c42ddadab2f1', locale => readPreparedProjectCopy(locale).text('/source_6a46069c80db7041bebd00b7')],
  ['7ad082e51500945535eaa5f12a90ece0d2bb936e99e9d6b43199b70446351baf', locale => readPreparedProjectCopy(locale).text('/source_67d052bf11ef27e52ae31372')],
  ['5d43d76e6716bd98c46b3937da42349d5a5b49ec806a15b74bcc0b097ffb10f2', locale => readPreparedProjectCopy(locale).text('/source_60a6f5e7a1cfca000f6a1713')],
  ['20dba9763e292187003a287f409175377dda04f8d8adf32d2d1755ddd0402786', locale => readPreparedProjectCopy(locale).text('/source_e0e4df56cccc07058fdae759')],
])

function recoveryText(locale: LangCode, raw: string) {
  if (/^当前规则没有自动恢复条件$/u.test(raw)) return readPreparedProjectCopy(locale).text('/source_bef19fd0476c3381559e4968')
  const list = /^(.+)恢复$/u.exec(raw)?.[1]
  if (!list) return raw
  const labels = list.split(/或/u).map(item => triggers.get(messageCatalogSourceHash(item))?.(locale) ?? item)
  const or = readPreparedProjectCopy(locale).text('/source_a2123d69506f51ff112bad06')
  return readPreparedProjectCopy(locale).text('/source_2a8bd20f368f321db6224135', { p0: labels.join(locale === 'zh-CN' ? or : ' ' + or + ' ') })
}

export function intentReasonText(locale: LangCode, { terminalStatus, reason }: Receipt): string {
  if (locale === 'zh-CN') return reason
  if (terminalStatus === 'needs-clarification') return clarification.get(messageCatalogSourceHash(reason))?.(locale) ?? reason
  if (terminalStatus !== 'rejected-illegal') return reason
  const exact = rejected.get(messageCatalogSourceHash(reason))
  if (exact) return exact(locale)

  // Only complete system frames qualify. Names and IDs pass through intact.
  const turn = /^当前轮到 (.+)，本行动不会掷骰或消耗资源。$/su.exec(reason)
  if (turn) {
    const actor = /^其他角色$/u.test(turn[1]) ? readPreparedProjectCopy(locale).text('/source_0dd929da886eaa8fd06d551a') : turn[1]
    return readPreparedProjectCopy(locale).text('/source_b31f8258d9099bebcf0430e3', { p0: actor })
  }
  const disabled = /^能力当前被禁用：(.+)。$/su.exec(reason)
  if (disabled) return readPreparedProjectCopy(locale).text('/source_c1fab24e13ea41a95d59ef51', { p0: disabled[1].split(/、/u).join(', ') })
  const depleted = /^次数已耗尽；(.+)。本次没有掷骰、消耗或重复奖励。$/su.exec(reason)
  if (depleted) return readPreparedProjectCopy(locale).text('/source_7ed98fc4828219ead88aa7ce', { p0: recoveryText(locale, depleted[1]) })
  const cooldown = /^能力冷却到第 (\d+) 轮；当前是第 (\d+) 轮。$/u.exec(reason)
  if (cooldown) return readPreparedProjectCopy(locale).text('/source_74ec83970d84f2b70bec144e', { p0: cooldown[1], p1: cooldown[2] })
  const resource = /^资源不足：(.+) 需要 ([-.\d]+)，当前 ([-.\d]+)。$/su.exec(reason)
  if (resource) return readPreparedProjectCopy(locale).text('/source_bcceb0dde1c6c2149df97f64', { p0: resource[1], p1: resource[2], p2: resource[3] })
  const pool = /^共享次数池 (.+) 不足。$/su.exec(reason)
  if (pool) return readPreparedProjectCopy(locale).text('/source_04f1cb73ec7b9a845d3300da', { p0: pool[1] })
  const maximum = /^行动前置条件未满足：(.+) 必须不高于 ([-.\d]+)，当前为 ([-.\d]+)。$/su.exec(reason)
  if (maximum) return readPreparedProjectCopy(locale).text('/source_fdcd230f5585b6362f38307d', { p0: maximum[1], p1: maximum[2], p2: maximum[3] })
  const minimum = /^行动前置条件未满足：(.+) 必须至少为 ([-.\d]+)，当前为 ([-.\d]+)。$/su.exec(reason)
  if (minimum) return readPreparedProjectCopy(locale).text('/source_2a2d90498896bb1df5d423e7', { p0: minimum[1], p1: minimum[2], p2: minimum[3] })
  const stacks = /^行动前置条件未满足：需要 (.+) 至少 (\d+) 层，当前为 (\d+) 层。$/su.exec(reason)
  if (stacks) return readPreparedProjectCopy(locale).text('/source_57ec4d75b5be151d8e839f1e', { p0: stacks[1], p1: stacks[2], p2: stacks[3] })
  const blocked = /^行动前置条件未满足：处于 (.+) 时不能执行这项行动。$/su.exec(reason)
  if (blocked) return readPreparedProjectCopy(locale).text('/source_eb5de526c9bc094714fd1a36', { p0: blocked[1] })
  return reason
}
