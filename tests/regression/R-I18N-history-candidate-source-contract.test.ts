import fs from 'node:fs'
import ts from 'typescript'
import { expect, it } from 'vitest'
import { SUPPORTED_LOCALES } from '../../src/i18n/catalog'
import { prepareProjectCopyLocale } from '../../src/i18n/project-copy'
import { HISTORY_TEXT_LABELS_V1, historyTextLabelsV1 } from '../../src/lib/agent/history-text-copilot'
import { displayHistoryUI, historyTextLabel, type HistoryUIKey } from '../../src/i18n/history-ui'

const files = ['event-creation-contract', 'event-creation-adoption', 'keyword-drafts', 'keyword-draft-creation', 'keyword-suggestions', 'keyword-content', 'keyword-refine', 'authoring-scope', 'agent-baseline'].map(name => `src/lib/history/${name}.ts`)
it('requires finite error identities in every maintained history candidate source', () => {
  for (const file of files) {
    const source = ts.createSourceFile(file, fs.readFileSync(file, 'utf8'), ts.ScriptTarget.Latest, true), bare: string[] = []
    const visit = (node: ts.Node) => {
      if (ts.isNewExpression(node) && ts.isIdentifier(node.expression) && node.expression.text === 'Error') bare.push(node.getText(source))
      ts.forEachChild(node, visit)
    }
    visit(source); expect(bare, file).toEqual([])
  }
})
it('requires native editable labels and rejects every unbound Han literal in maintained candidate sources', () => {
  const retained: Array<{ file: string; text: string }> = []
  for (const file of files) {
    const source = ts.createSourceFile(file, fs.readFileSync(file, 'utf8'), ts.ScriptTarget.Latest, true)
    const visit = (node: ts.Node) => {
      if ((ts.isStringLiteralLike(node) || ts.isTemplateHead(node) || ts.isTemplateMiddle(node) || ts.isTemplateTail(node)) && /\p{Script=Han}/u.test(node.text)) {
        if (file.endsWith('/keyword-content.ts') && ts.isPropertyAssignment(node.parent) && node.parent.initializer === node) {
          const property = node.parent.name.getText(source)
          let parent: ts.Node | undefined = node.parent
          while (parent && !ts.isVariableDeclaration(parent)) parent = parent.parent
          expect(parent && ts.isVariableDeclaration(parent) ? parent.name.getText(source) : undefined).toBe('HISTORY_KEYWORD_CONTENT_FIELDS_V1')
          expect(displayHistoryUI('zh-CN', `contentField_${property}` as HistoryUIKey)).toBe(node.text)
          for (const locale of SUPPORTED_LOCALES.filter(locale => locale !== 'zh-CN')) expect(displayHistoryUI(locale, `contentField_${property}` as HistoryUIKey)).not.toMatch(/\p{Script=Han}/u)
        } else retained.push({ file, text: node.text })
      }
      ts.forEachChild(node, visit)
    }
    visit(source)
  }
  expect(retained).toEqual([])
})
it('keeps error identity and diagnostic projection passive, independent of stores, UI language state and database work', () => {
  const file = 'src/lib/history/guard-errors.ts', source = ts.createSourceFile(file, fs.readFileSync(file, 'utf8'), ts.ScriptTarget.Latest, true)
  const imports = source.statements.filter(ts.isImportDeclaration).map(node => (node.moduleSpecifier as ts.StringLiteral).text)
  expect(imports.every(path => path === '../../i18n/domains/history-errors/zh-CN.json' || path === '../../i18n/message-contract.mjs')).toBe(true)
  const visit = (node: ts.Node) => {
    if (ts.isIdentifier(node)) expect(['getLang', 'getState', 'db', 'fetch', 'window', 'localStorage'].includes(node.text)).toBe(false)
    ts.forEachChild(node, visit)
  }
  visit(source)
})

it('requires finite errors throughout history Copilot admission and dedicated shared-adoption branches', () => {
  const paths = ['text', 'events', 'keyword-suggestions', 'keyword-content', 'keyword-refine'].map(name => `src/lib/agent/history-${name}-copilot.ts`)
  paths.push('src/lib/agent/history-authoring-context.ts', 'src/lib/registry/adopt.ts')
  const protectedFunctions = new Set(['adoptWorldHistoryTextV1', 'adoptWorkHistoryTextV1', 'adoptHistoryTextInTransactionV1', 'adoptWorldHistoryAnalysisV1'])
  for (const file of paths) {
    const source = ts.createSourceFile(file, fs.readFileSync(file, 'utf8'), ts.ScriptTarget.Latest, true)
    const visit = (node: ts.Node) => {
      if (ts.isNewExpression(node) && ts.isIdentifier(node.expression) && node.expression.text === 'Error') {
        let parent: ts.Node | undefined = node.parent
        while (parent && !ts.isFunctionDeclaration(parent)) parent = parent.parent
        const dedicated = file !== 'src/lib/registry/adopt.ts' || !!(parent && ts.isFunctionDeclaration(parent) && protectedFunctions.has(parent.name?.text ?? ''))
        expect(dedicated, `${file}: ${node.getText(source)}`).toBe(false)
        if (node.arguments?.[0] && ts.isStringLiteralLike(node.arguments[0])) expect(node.arguments[0].text).not.toContain('历史')
      }
      ts.forEachChild(node, visit)
    }
    visit(source)
  }
})

it('binds all three history source labels to fixed keys and preserves the legacy values', () => {
  const file = 'src/lib/agent/history-text-copilot.ts', source = ts.createSourceFile(file, fs.readFileSync(file, 'utf8'), ts.ScriptTarget.Latest, true)
  const keys = {
    overview: '/source_d3e10e5889a7dcdbd7a0be21',
    eraSystem: '/source_d6a8d5bda13db31f91064838',
    joint: '/source_a1d87162034f815d9867c160',
  }
  const retained: string[] = []
  const visit = (node: ts.Node) => {
    if ((ts.isStringLiteralLike(node) || ts.isTemplateHead(node) || ts.isTemplateMiddle(node) || ts.isTemplateTail(node)) && /\p{Script=Han}/u.test(node.text)) {
      const call = node.parent
      if (!ts.isCallExpression(call) || call.expression.getText(source) !== 'formatProjectCopyText'
        || call.arguments.length !== 3 || call.arguments[2] !== node || !ts.isPropertyAssignment(call.parent)) {
        throw new Error('Unbound history label: ' + node.getText(source))
      }
      expect(call.arguments[0].getText(source)).toBe('locale')
      const key = call.parent.name.getText(source)
      if (key !== 'overview' && key !== 'eraSystem' && key !== 'joint') throw new Error('Unknown history field: ' + key)
      const id = call.arguments[1]
      expect(ts.isStringLiteral(id) && id.text).toBe(keys[key])
      let parent: ts.Node | undefined = call.parent
      while (parent && !ts.isFunctionDeclaration(parent)) parent = parent.parent
      expect(parent?.name?.text).toBe('historyTextLabelsV1')
      expect(HISTORY_TEXT_LABELS_V1[key]).toBe(node.text)
      expect(historyTextLabel('zh-CN', key)).toBe(node.text)
      retained.push(key)
    }
    ts.forEachChild(node, visit)
  }
  visit(source)
  expect(retained.sort()).toEqual(['eraSystem', 'joint', 'overview'])
})

it.each(SUPPORTED_LOCALES)('matches the history UI in %s without changing stored labels', async locale => {
  await prepareProjectCopyLocale(locale)
  const labels = historyTextLabelsV1(locale)
  for (const field of ['overview', 'eraSystem', 'joint'] as const) {
    expect(labels[field]).toBe(historyTextLabel(locale, field))
    expect(labels[field].trim()).not.toBe('')
    if (locale !== 'zh-CN') expect(labels[field]).not.toMatch(/\p{Script=Han}/u)
    expect(HISTORY_TEXT_LABELS_V1[field]).toBe(historyTextLabel('zh-CN', field))
  }
})
