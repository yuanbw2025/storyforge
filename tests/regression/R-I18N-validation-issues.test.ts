import { expect, it } from 'vitest'
import { SUPPORTED_LOCALES } from '../../src/i18n/catalog'
import { prepareProjectCopyLocale, projectCopyTranslator } from '../../src/i18n/project-copy'
import { ProjectCopyDiagnosticError, ProjectCopyFragment } from '../../src/i18n/project-copy-value'
import { appendIssue, appendIssues, issueAt, joinIssues, uniqueIssues } from '../../src/i18n/validation-issues'
import { validateNarrativeContentGraph } from '../../src/lib/product/narrative-content'
import { inspectWorldPackageMetadata } from '../../src/lib/world-engine/world-package-metadata'
import { inspectWorldPackage } from '../../src/lib/world-engine/world-package'

it('preserves the original serialized package and narrative reports with a separate native presentation', async () => {
  const metadata = inspectWorldPackageMetadata(null, -1)
  const graph = validateNarrativeContentGraph({ entryNodeKey: null, nodes: [], beats: [], choices: [] })
  const world = await inspectWorldPackage('invalid')
  expect(metadata.errors).toHaveLength(2)
  expect(world.valid).toBe(false)
  expect(graph.valid).toBe(false)
  const baseline = JSON.stringify({metadata, graph, world})
  const lists = [metadata.errors, graph.errors, world.errors]
  for (const locale of SUPPORTED_LOCALES) {
    await prepareProjectCopyLocale(locale)
    const expected = projectCopyTranslator(locale)
    for (const list of lists) {
      expect(list.every(item => typeof item === 'string')).toBe(true)
      const view = new ProjectCopyDiagnosticError(joinIssues(list))
      expect(view.message).toEqual(list.join('；'))
      if (locale === 'zh-CN') expect(view.formatNative(locale)).toBe(view.message)
      else expect(view.formatNative(locale)).not.toMatch(/\p{Script=Han}/u)
    }
    const report = new ProjectCopyDiagnosticError(joinIssues(metadata.errors))
    expect(report.formatNative(locale)).toEqual([
      expected.text('/source_9c419399d04c7a0590fd0c96'), expected.text('/source_a0262d0e6ce8c71395032f2d'),
    ].join('；'))
  }
  expect(JSON.stringify({ metadata, graph, world })).toBe(baseline)
})

it('does not translate an untagged copy, externally replaced text or an author string that matches a diagnostic', () => {
  const { errors } = inspectWorldPackageMetadata(null, -1)
  const merged: string[] = []
  appendIssues(merged, errors)
  appendIssues(merged, errors)
  expect(uniqueIssues(merged)).toEqual(errors)
  expect(issueAt(uniqueIssues(merged), 0)).toBeInstanceOf(ProjectCopyFragment)
  expect(issueAt([...errors], 0)).toBe(errors[0])
  merged[0] = 'author'
  expect(issueAt(merged, 0)).toBe('author')
  merged.length = 0
  appendIssue(merged, errors[0])
  expect(issueAt(merged, 0)).toBe(errors[0])
})
