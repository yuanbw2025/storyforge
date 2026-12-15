import type { LangCode } from '../../i18n/catalog'
import { projectCopyTranslator } from '../../i18n/project-copy'

/**
 * The owning provider supplies its own row suffix before it is qualified by
 * the session and actor. Never search, classify or translate arbitrary data
 * by matching a title, a character name or any other value in a user record.
 */
export function openContextCaptionV1(source: string, slot: string, title: string, locale: LangCode) {
  const copy = projectCopyTranslator(locale)
  const [category, ...parts] = slot.split('.')
  const id = parts.join('.')
  switch (source) {
    case 'ttrpgOpenAuthority':
      switch (slot) {
        case 'authority':
        case 'authority.v3': return copy.text('/source_103ab68b14e94e4c42903145')
        case 'rules-core': return copy.text('/source_c1b1745e91ee7cf5a6bb0ab7')
        case 'interactions': return copy.text('/source_dc388413dd2ba44952a46110')
      }
      if (category === 'pressure') return copy.text('/source_5a51dab5abd628f0ea95fadf', { p0: id })
      break
    case 'ttrpgOpenKnowledge':
      if (slot === 'knowledge-contract') return copy.text('/source_38eb0081b537f815de6cf35e')
      break
    case 'ttrpgOpenFacts':
      if (slot === 'session-fact-contract') return copy.text('/source_e503d472594ebabdf4721728')
      break
    case 'ttrpgOpenOracleHistory':
      if (slot === 'oracle-contract') return copy.text('/source_49b6b214d50baeea9b181815')
      break
    case 'ttrpgOpenLearnedIdentities':
      if (slot === 'learned-identity-contract') return copy.text('/source_6848c99e47f7053eaffc67eb')
      break
    case 'ttrpgOpenCommonIdentities':
      if (slot === 'common-identity-contract') return copy.text('/source_74759cfa0a34721cb64fa499')
      break
    case 'ttrpgOpenCommonOracleInput':
      if (slot === 'common-oracle-contract') return copy.text('/source_ead35117ab03ca3bdd74b347')
      break
    case 'ttrpgOpenGmOracleInput':
      if (slot === 'gm-oracle-contract') return copy.text('/source_ecd9642d6493ca5f80097629')
      if (slot === 'normalization-review') return copy.text('/source_474d0fc0edfe994aafd4b914')
      if (category === 'review') return copy.text('/source_5f84e11044b84cdd5b971a13')
      break
    case 'ttrpgOpenActorContext':
    case 'ttrpgOpenPartyContext':
    case 'ttrpgOpenGmContext':
      if (category === 'context-contract') return copy.text('/source_a801eb839a6c853a9fe8b096')
      if (category === 'trigger') return copy.text('/source_5760ec7b3ef22d25aa2af1ce', { p0: id.slice(0, 12) })
      if (category === 'recent') return copy.text('/source_85cb079433b4a92c9ddfcc98', { p0: id.slice(0, 12) })
      break
    case 'ttrpgOpenKpInput':
      switch (slot) {
        case 'kp-contract': return copy.text('/source_b554bce5238390264b1efbe8')
        case 'kp-input': return copy.text('/source_13360eb5df46f564bcfe9fc9')
        case 'kp-contract.v2':
        case 'kp-contract.v3': return copy.text('/source_5d9d2894cab50242277d6873')
        case 'kp-input.v2': return copy.text('/source_d13cfc3cb63ecd9134dba30c')
        case 'kp-input.v3': return copy.text('/source_ea50194dee19fc5940ce5d27')
      }
      if (category === 'kp-entry') return copy.text('/source_4e148a50e3820e2ff8ec90d7', { p0: id })
      break
    case 'ttrpgOpenBriefInput':
      if (slot === 'brief-contract') return copy.text('/source_5927b6b034ea6b6aee903330')
      if (slot === 'brief-frame') return copy.text('/source_e9554d202f20482445cc197f')
      if (category === 'brief-entry') return copy.text('/source_d77f5a86fe4a114de01f7dad', { p0: titleValue(title) })
      break
    case 'ttrpgOpenMemory':
    case 'ttrpgOpenPartyMemory':
      if (category === 'memory-contract') return copy.text('/source_8e5e9b84131673551b78b474')
      if (category === 'memory') {
        const [, reliability, turn, ...revision] = title.split(' · ')
        return copy.text('/source_b76affd8dc5113c31794070b', { p0: reliability, p1: turn, p2: revision.join(' · ') })
      }
      break
    case 'ttrpgOpenEntityInput':
      switch (category) {
        case 'entity-contract': return copy.text('/source_0f8b6d22f2184f2c08768f5e')
        case 'entity-template': return copy.text('/source_945889c3c0ce4b4ebc6eb132')
        case 'entity-placement': return copy.text('/source_014f34d66d2f39b8787e96c4')
        case 'entity-oracle': return copy.text('/source_088d1a9455d8eec2a3ecfc67')
      }
      break
    case 'ttrpgOpenPublicSituationInput':
      switch (category) {
        case 'public-situation-contract': return copy.text('/source_5e9e8473f97c75925f5591c4')
        case 'public-situation-frame': return copy.text('/source_65c47e1410d135a96982fa07')
        case 'public-situation-predicates': return copy.text('/source_5244192e7e284c1683f15978')
        case 'public-situation-rules': return copy.text('/source_cda611229f901595231c4d2f')
        case 'public-situation-identities': return copy.text('/source_e072feb43c685273ea275a17')
        case 'public-situation-instances': return copy.text('/source_cf63e1ca6a89e668efac4099')
        case 'public-situation-shared-input': return copy.text('/source_aa4aaf71d8fdbabe6727f054')
        case 'public-situation-assignment': return copy.text('/source_2ee639938df529a6d253d631')
        case 'public-situation-entry': return copy.text('/source_7c447a4f8001f20747a4b53d', { p0: titleValue(title) })
      }
      break
    case 'ttrpgOpenSituationInput':
      switch (category) {
        case 'situation-contract': return copy.text('/source_eb41ded69864805bda3d20ee')
        case 'situation-frame': return copy.text('/source_bf3674709620fd72e28e0ef1')
        case 'situation-recent-history': return copy.text('/source_6f0629e127981b869e9770dd')
        case 'runtime-entity-references': return copy.text('/source_06838be4815e9ff642563490')
        case 'campaign-premise': return copy.text('/source_d9216578aa8b637fafe78d46')
        case 'rules-core': return copy.text('/source_c92fcc532ba1174a048ba2a5')
        case 'current-ledgers': return copy.text('/source_1981bc9f8d8d86f1ed00b83f')
        case 'situation-directory': return copy.text('/source_f60e8a85e4463e01cc2c7a63')
        case 'action': return copy.text('/source_312f1f8371ad36a4e1444645', { p0: id })
        case 'check': return copy.text('/source_3a806459f759faa280d6dd27', { p0: id })
        case 'interaction': return copy.text('/source_9a335c8790c3e2eb3ede4e8f', { p0: id })
        case 'effect': return copy.text('/source_54b5942c0da8f61dcca8195f', { p0: id })
        case 'actor': return copy.text('/source_0dd76211e60b8e9b00895b9e', { p0: id })
        case 'entity': return copy.text('/source_da221ac1cf379e8ede8d2267', { p0: id })
        case 'dynamic-template': return copy.text('/source_c52d0d73cf2b13820b2285cf', { p0: id })
        case 'item-definition': return copy.text('/source_270e8195439fc5dcd26a68f9', { p0: id })
        case 'world-fact': return copy.text('/source_8128ea990e0e3686aac307ed', { p0: id })
        case 'session-fact': return copy.text('/source_ac8944013715626162f53a1a', { p0: id })
        case 'clock': return copy.text('/source_310e43fe2c1f1b7f4ab848ee', { p0: id })
        case 'front': return copy.text('/source_249707993dafd7a09ef944ae', { p0: id })
        case 'secret': return copy.text('/source_61e805e652c837a53a48bff4', { p0: id })
        case 'quest': return copy.text('/source_277ce270ceb199ddb209b65a', { p0: id })
        case 'compendium': return copy.text('/source_2615735369fc7c11a548fc8e', { p0: id })
        case 'situation-history': return copy.text('/source_80b91bd9d7e66372deb3df4f', { p0: id })
        case 'instance': return copy.text('/source_198c04c2ed49d60512ac6428', { p0: titleValue(title) })
        case 'adopted-situation': return copy.text('/source_ca29a03a250dc1bc15812e54') + id
        case 'situation-definition': return copy.text('/source_05d6ba4bf10cbea982d19acd') + id
        case 'personalization': return copy.text('/source_f67a77135661665d18742ce9', { p0: titleValue(title).split(' · ')[0], p1: id })
      }
  }
  return undefined
}

// Only used on software-formatted labels with one fixed prefix. A name
// containing punctuation, braces or another separator passes through intact.
function titleValue(title: string) {
  return title.slice(title.indexOf(' · ') + 3)
}

export function openContextSummaryV1(source: string, slot: string, title: string, original: string, locale: LangCode) {
  if (source === 'ttrpgOpenMemory' || source === 'ttrpgOpenPartyMemory') {
    return slot.startsWith('memory-contract.')
      ? projectCopyTranslator(locale).text('/source_f836f25f4662eead11fa1aa6')
      : original
  }
  if (slot.startsWith('brief-entry.') || slot.startsWith('public-situation-entry.')) return original
  return title
}
