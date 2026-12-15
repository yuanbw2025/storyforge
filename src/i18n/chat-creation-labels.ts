import type { LangCode } from './catalog'
import type { ChatUpgradeBlockerV1 } from '../lib/character-interaction/release-upgrade-contract'
import type { ChatRoleProfileCandidateV1 } from '../lib/character-interaction/role-profile'
import type { CHAT_OPENING_CHECKS } from '../lib/character-interaction/situation-production-review'
import { displayMasterUI } from './master-ui'
import { readPreparedProjectCopy } from './project-copy-value'

export function chatRoleTraitLabels(locale: LangCode): Record<ChatRoleProfileCandidateV1['traits'][number]['kind'], string> {
  const copy = readPreparedProjectCopy(locale)
  return {
    identity: copy.text('/source_7aff88c764573b0141e89adb'),
    value: displayMasterUI(locale, 'field_characters_values'),
    goal: copy.text('/source_63bde46d406f90fee519b9a2'),
    concern: copy.text('/source_fb7196c70a5201496add7f8e'),
    boundary: copy.text('/source_66d7344aef5eaa8488818be8'),
    voice: copy.text('/source_21f13f1f13095a238d1fe701'),
  }
}

export function chatOpeningCheckLabels(locale: LangCode): Record<typeof CHAT_OPENING_CHECKS[number], string> {
  const copy = readPreparedProjectCopy(locale)
  return {
    'seed-purpose': copy.text('/source_67d002b3c8f741fa214f18e4'),
    'role-motivation': copy.text('/source_c0db7373592a738691df1236'),
    'viable-agency': copy.text('/source_4dd0ccce2c31c9491daf812a'),
    'open-development': copy.text('/source_6c29d4e7cb028dbc6137e1b5'),
    'knowledge-and-player-boundaries': copy.text('/source_41dfa4310fdbd6c10bc81a61'),
  }
}

export function chatUpgradeBlockerLabels(locale: LangCode): Record<ChatUpgradeBlockerV1, string> {
  const copy = readPreparedProjectCopy(locale)
  return {
    'different-product': copy.text('/source_c2793aadfa7b8687557878e6'),
    'unrelated-release': copy.text('/source_da84eadf408ce8bcb55b8dd9'),
    'author-incompatible': copy.text('/source_d6c85068613cd11055defff5'),
    'world-source': copy.text('/source_6e8da3cc719ffe30668068b2'),
    'runtime-rules': copy.text('/source_d45fd0c5a10768398aeb91db'),
    'narrative-rules': copy.text('/source_61f5eef46db17f56f13ccc59'),
    'character-knowledge': copy.text('/source_c3a2a4459a677c8a13199f23'),
    'scene-rules': copy.text('/source_75701e713425578d179c87dd'),
    'story-contract': copy.text('/source_873c0c6c78840ec2052c8f40'),
    'runtime-extension': copy.text('/source_c96cfa564ac838d83fd52f5e'),
  }
}
