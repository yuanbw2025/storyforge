import { ProjectCopyText } from '../../i18n/project-copy-value'
import type { McpToolArguments } from '../../../scripts/storyforge-mcp/catalog.mjs'
import * as facts from '../ttrpg/open-fact-desk'
import * as entities from '../ttrpg/open-entity-desk'
import * as identities from '../ttrpg/open-identity-knowledge-service'
import { ttrpgOpenScopedKeyV1 } from '../ttrpg/open-coordination'
import { loadTtrpgOpenMemoryReadStateV1 } from '../ttrpg/open-memory-read-state'
import { ttrpgOpenOperationCommandIdV1, type FormalTtrpgCommandEnvelope } from '../ttrpg/runtime-commands'
import { McpActionError, mcpUnavailable } from './authorization'

type Change = McpToolArguments['storyforge_ttrpg_open_desk_change']['change']
type Seat = facts.TtrpgOpenFactDeskInputV1
type Command = {
  commandId: string
  display?: unknown
  commit: (assert: NonNullable<FormalTtrpgCommandEnvelope['assertCurrentCommit']>) => Promise<unknown>
}

export const deskEvents = {
  'start-facts': 'ttrpg.open.epoch.started', 'close-facts': 'ttrpg.open.epoch.closed', 'consult-facts': 'ttrpg.oracle.consulted',
  'assert-fact': 'ttrpg.fact.asserted', 'retire-fact': 'ttrpg.fact.retired',
  'start-entities': 'ttrpg.open.epoch.started', 'close-entities': 'ttrpg.open.epoch.closed', 'consult-entities': 'ttrpg.oracle.consulted',
  'propose-entities': 'ttrpg.open.entity.proposed', 'review-entities': 'ttrpg.open.entity.confirmed',
  'create-entities': 'ttrpg.open.entity.materialized', 'dispose-entities': 'ttrpg.open.entity.disposed',
  'observe-identities': 'ttrpg.open.knowledge.identity-confirmed', 'share-identities': 'ttrpg.open.knowledge.identity-shared',
} as const

async function sessionKey(input: Seat) {
  const loaded = await loadTtrpgOpenMemoryReadStateV1({ ...input, reader: { kind: 'human', viewerKey: input.viewerKey } })
  await loaded.assertCurrent()
  return loaded.runtime.sessionKey
}

// Bind the exact human projection and command to the review. Keep native nonce-bearing
// review objects in this preparation only. The approval path prepares a fresh copy.
export async function prepareDeskAction(address: Seat, change: Change, submissionKey: string): Promise<Command> {
  const input = { ...address, submissionKey }
  switch (change.kind) {
    case 'assert-fact':
    case 'retire-fact': {
      const review = change.kind === 'assert-fact'
        ? await facts.prepareTtrpgOpenFactDeskAssertionV1({ ...input, proposal: change.proposal,
          oracleSourceRef: change.oracleSourceRef, includeRuntimeEntities: change.includeRuntimeEntities })
        : await facts.prepareTtrpgOpenFactDeskRetirementV1({ ...input, factKey: change.factKey, reason: change.reason })
      return { commandId: review.envelope.commandId, display: review.rows, commit: assert =>
        facts.confirmTtrpgOpenFactDeskV1({ ...address, review, decision: 'confirm-this-exact-fact-change' }, assert) }
    }
    case 'start-facts':
    case 'consult-facts':
    case 'close-facts': {
      const page = await facts.readTtrpgOpenFactDeskV1(address)
      if (!page || !(change.kind === 'start-facts' ? page.canStart : change.kind === 'consult-facts' ? page.canConsult : page.canClose)) throw mcpUnavailable()
      if (change.kind === 'start-facts') return { commandId: 'fact.desk.start.' + submissionKey, commit: assert =>
        facts.startTtrpgOpenFactDeskConsultationV1({ ...input, decision: 'start-this-fact-consultation' }, assert) }
      if (change.kind === 'close-facts') return { commandId: 'fact.desk.close.' + submissionKey, commit: assert =>
        facts.closeTtrpgOpenFactDeskV1({ ...input, decision: 'close-this-fact-consultation' }, assert) }
      const { oracleKey, likelihoodTierKey, question } = change
      return { commandId: 'fact.desk.oracle.' + submissionKey, commit: assert =>
        facts.consultTtrpgOpenFactDeskV1({ ...input, decision: 'consult-this-once', oracleKey, likelihoodTierKey, question }, assert) }
    }
    case 'observe-identities':
    case 'share-identities': {
      const { kind, ...details } = change
      const review = await identities.prepareTtrpgOpenIdentityKnowledgeV1({ ...input, request: { ...details,
        mode: kind === 'share-identities' ? 'share' : 'observation' } })
      const { reviewKey: _key, ...display } = review
      return { commandId: await ttrpgOpenScopedKeyV1(await sessionKey(address), 'identity-control', [address.viewerKey, submissionKey]),
        display, commit: assert => identities.confirmTtrpgOpenIdentityKnowledgeReviewV1({ ...address, review,
          decision: 'confirm-these-identities-and-recipients' }, assert) }
    }
    case 'start-entities':
    case 'close-entities':
    case 'consult-entities':
    case 'propose-entities': {
      const page = await entities.readTtrpgOpenEntityDeskV1(address)
      if (!page || !(change.kind === 'start-entities' ? page.canStart : change.kind === 'close-entities' ? page.canClose
        : change.kind === 'consult-entities' ? page.canConsult : page.canPropose)) throw mcpUnavailable()
      if (change.kind === 'start-entities') return { commandId: 'entity.desk.start.' + submissionKey, commit: assert =>
        entities.startTtrpgOpenEntityDeskV1({ ...input, decision: 'start-this-consultation' }, assert) }
      if (change.kind === 'close-entities') return { commandId: 'entity.desk.close.' + submissionKey, commit: assert =>
        entities.closeTtrpgOpenEntityDeskV1(input, assert) }
      if (change.kind === 'propose-entities') {
        const { proposals, oracleSourceRef } = change
        const display = page.oracles.find(o => o.sourceRef.sessionKey === oracleSourceRef.sessionKey && o.sourceRef.sequence === oracleSourceRef.sequence)
        if (!display) throw mcpUnavailable()
        return { commandId: 'entity.desk.propose.' + submissionKey, display, commit: assert =>
          entities.proposeTtrpgOpenEntityDeskV1({ ...input, proposals, oracleSourceRef }, assert) }
      }
      const { oracleKey, likelihoodTierKey, question } = change
      return { commandId: 'entity.desk.oracle.' + submissionKey, commit: assert =>
        entities.consultTtrpgOpenEntityDeskV1({ ...input, oracleKey, likelihoodTierKey, question }, assert) }
    }
    case 'review-entities':
    case 'create-entities':
    case 'dispose-entities': {
      const { operationKey, planHash } = change
      const display = (await entities.readTtrpgOpenEntityDeskV1(address))?.pending
      if (!display || display.operationKey !== operationKey || display.planHash !== planHash) {
        throw new McpActionError('conflict', new ProjectCopyText('/source_0b1786c2125595d3400a0d2c', 'Read the current entity plan and review its effects again.'))
      }
      const step = change.kind === 'review-entities' ? 'entity.approval.' + change.actorKey
        : change.kind === 'create-entities' ? 'entity.materialize' : 'entity.dispose'
      const commandId = await ttrpgOpenOperationCommandIdV1(await sessionKey(address), operationKey, step)
      const plan = { ...address, operationKey, planHash }
      if (change.kind === 'review-entities') {
        const { actorKey, decision } = change
        if (!display.canConfirm || !display.approvals.some(row => row.actorKey === actorKey && !row.decision)) throw mcpUnavailable()
        return { commandId, display, commit: assert =>
          entities.confirmTtrpgOpenEntityDeskV1({ ...plan, actorKey, decision, review: 'reviewed-this-plan' }, assert) }
      }
      if (change.kind === 'create-entities') {
        if (!display.canMaterialize) throw mcpUnavailable()
        return { commandId, display, commit: assert =>
          entities.materializeTtrpgOpenEntityDeskV1({ ...plan, decision: 'create-this-confirmed-plan' }, assert) }
      }
      if (!display.canDispose) throw mcpUnavailable()
      return { commandId, display, commit: assert => entities.disposeTtrpgOpenEntityDeskV1({ ...plan, reason: change.reason }, assert) }
    }
    default: throw mcpUnavailable()
  }
}
