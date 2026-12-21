import { expect, it } from 'vitest'
import { SUPPORTED_LOCALES } from '../../src/i18n/catalog'
import { prepareProjectCopyLocale, projectCopyTranslator } from '../../src/i18n/project-copy'
import { ProjectCopyDiagnosticError } from '../../src/i18n/project-copy-value'
import { storyCoreCandidateIssuesV1 } from '../../src/lib/agent/story-core-copilot'
import { readWorldviewFieldSnapshotV2, worldviewFieldCandidateIssuesV1 } from '../../src/lib/agent/worldview-field-copilot'
import { seedCurrentWorkspace } from '../helpers/current-workspace'

function getRejection(check: () => unknown) {
  try { check() } catch (error) {
    if (error instanceof ProjectCopyDiagnosticError) return error
    throw error
  }
  throw Error('Expected a field mismatch')
}

it('preserves original gate messages and renders the two rejected fields in each locale', async () => {
  const draft = { field: 'theme', value: 'Author {p0} 原文' } as const
  const story = { targetField: 'concept', snapshot: { id: null, ragDocumentId: null, updatedAt: null, serialized: '',
    values: { logline: '', concept: '', theme: '', centralConflict: '', plotPattern: '', mainPlot: '', subPlots: '' } } } as const
  const storyGate = storyCoreCandidateIssuesV1(draft, story)
  const storyFailure = getRejection(() => storyCoreCandidateIssuesV1(draft, story, true))
  expect(storyGate).toEqual([{ code: 'story-core-field-mismatch', message: storyFailure.message }])

  const { scope } = await seedCurrentWorkspace('Test draft', { genres: ['fantasy'] })
  const snapshot = await readWorldviewFieldSnapshotV2(scope.projectId, null, scope)
  const world = { targetField: 'worldOrigin', snapshot } as const
  const alternative = { field: 'worldStructure', value: 'Author {p1} 原文' } as const
  const worldGate = worldviewFieldCandidateIssuesV1(alternative, world)
  const worldFailure = getRejection(() => worldviewFieldCandidateIssuesV1(alternative, world, undefined, true))
  expect(worldGate).toEqual([{ code: 'worldview-field-mismatch', message: worldFailure.message }])
  for (const locale of SUPPORTED_LOCALES) {
    await prepareProjectCopyLocale(locale)
    const copy = projectCopyTranslator(locale)
    expect(storyFailure.formatNative(locale)).toBe(copy.text('/source_0fe5e3c49e4f4b4c0c571541', { p0: 'concept', p1: 'theme' }))
    expect(worldFailure.formatNative(locale)).toBe(copy.text('/source_0fe5e3c49e4f4b4c0c571541', { p0: 'worldOrigin', p1: 'worldStructure' }))
  }
  expect(storyCoreCandidateIssuesV1(draft, story)).toEqual(storyGate)
  expect(worldviewFieldCandidateIssuesV1(alternative, world)).toEqual(worldGate)
})
