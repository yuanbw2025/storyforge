import { beforeEach, afterEach, expect, it, vi } from 'vitest'
import { db } from '../../src/lib/db/schema'
import { useAIConfigStore } from '../../src/stores/ai-config'
import * as visualReadiness from '../../src/lib/avg/visual-planning-brief-v5'
import * as soundReadiness from '../../src/lib/avg/sound-production-brief'
import { avgVisualPlanningMethodV5 } from '../../src/lib/avg/visual-planning-roles-v5'
import { avgSoundPlanningMethodV1 } from '../../src/lib/avg/sound-planning-role'
import { avgV5RegisteredProposalsFixture, adoptAvgV5Sources, cycleAvgV5Until, avgV5Accepted, adoptAvgV5Artifact } from '../helpers/avg-v5-registered-proposals-fixture'
import { avgSoundHarnessFixtureV1, adoptAvgSoundSourcesV1, cycleAvgSoundUntilV1, acceptedAvgSoundArtifactV1, adoptAvgSoundArtifactV1 } from '../helpers/avg-sound-harness-fixture'
import { readAvgVisualProposalEvidenceV5 } from '../../src/lib/avg/visual-planning-evidence'
import { readAvgSoundProposalEvidenceV1 } from '../../src/lib/avg/sound-planning-evidence'
import { canonicalProductProductionJsonV2 } from '../../src/lib/product-production/hash'

beforeEach(async () => {
  await db.delete(); await db.open()
  vi.stubEnv('VITE_STORYFORGE_AVG_MEDIA_PRODUCTION', '1')
  vi.stubEnv('VITE_STORYFORGE_AVG_VISUAL_PLANNING', '1')
  vi.spyOn(visualReadiness, 'avgVisualPlanningExecutionReadyV5').mockReturnValue(true)
  vi.spyOn(soundReadiness, 'avgSoundProductionExecutionReadyV1').mockReturnValue(true)
  vi.stubGlobal('fetch', vi.fn(() => { throw new Error('Unconfigured external request forbidden') }))
})
afterEach(() => { vi.restoreAllMocks(); vi.unstubAllGlobals(); vi.unstubAllEnvs(); db.close() })

it('delivers one English visual proposal through the shared runner and exact producer/author admission', async () => {
  useAIConfigStore.getState().setConfig({ provider: 'agnes', baseUrl: 'https://v5-proposal.fixture.invalid/v1',
    apiKey: 'test-only-intercepted-no-external-network', model: 'agnes-2.5-flash', temperature: .7, maxTokens: 0 })
  const s = await avgV5RegisteredProposalsFixture({ locale: 'en' })
  await adoptAvgV5Sources(s)
  await cycleAvgV5Until(s, 'avg.proposal.visual-bible')
  expect(s.calls).toHaveLength(1)
  const raw = (await avgV5Accepted(s, 'avg.proposal.visual-bible'))!
  const proof = await readAvgVisualProposalEvidenceV5(s.scope, raw)
  expect(proof.request.systemPrompt).toBe(avgVisualPlanningMethodV5(null, 'en'))
  expect(s.calls[0].body.messages[0].content).toBe(proof.request.systemPrompt)
  expect(proof.request.systemPrompt).not.toMatch(/\p{Script=Han}/u)
  const authored = structuredClone(s.author.visualBible)
  authored.style.composition = 'Original e\u0301 {p0} 作者原文'
  const adopted = await adoptAvgV5Artifact(s, 'avg.media.visual-bible', authored)
  // The existing author codec serializes canonical NFC JSON in every locale.
  expect(adopted.payloadJson).toBe(canonicalProductProductionJsonV2(authored))
  expect(s.calls).toHaveLength(1)
}, 30000)

it('delivers one English sound proposal and compiles the exact author-selected original without another model call', async () => {
  useAIConfigStore.getState().setConfig({ provider: 'agnes', baseUrl: 'https://sound-proposal.fixture.invalid/v1',
    apiKey: 'test-only-intercepted-no-external-network', model: 'agnes-2.5-flash', temperature: .7, maxTokens: 0 })
  const s = await avgSoundHarnessFixtureV1({ configureSource: async source => { source.brief.instructionLocale = 'en' } })
  await adoptAvgSoundSourcesV1(s)
  await cycleAvgSoundUntilV1(s, 'avg.proposal.sound-plan')
  expect(s.calls).toHaveLength(1)
  const raw = (await acceptedAvgSoundArtifactV1(s, 'avg.proposal.sound-plan'))!
  const proof = await readAvgSoundProposalEvidenceV1(s.scope, raw)
  expect(proof.request.systemPrompt).toBe(avgSoundPlanningMethodV1('en'))
  expect(s.calls[0].body.messages[0].content).toBe(proof.request.systemPrompt)
  expect(proof.request.systemPrompt).not.toMatch(/\p{Script=Han}/u)
  const authored = structuredClone(s.author.plan)
  authored.direction.dialogueSpace = 'Original e\u0301 {p0} 作者原文'
  await adoptAvgSoundArtifactV1(s, 'avg.media.sound-plan', authored)
  await cycleAvgSoundUntilV1(s, 'avg.media.compiled-sound-requirements')
  expect(await acceptedAvgSoundArtifactV1(s, 'avg.media.compiled-sound-requirements')).toBeDefined()
  expect(s.calls).toHaveLength(1)
}, 30000)
