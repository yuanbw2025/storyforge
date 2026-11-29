import fs from 'node:fs'
import ts from 'typescript'
import { expect, it } from 'vitest'
import { SUPPORTED_LOCALES } from '../../src/i18n/catalog'
import { displayHistoryUI, type HistoryUIKey } from '../../src/i18n/history-ui'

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
it('retains only explicitly classified legacy metadata Han; editable field labels already have all-six-language native projections', () => {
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
  // Existing private-channel storage label is preserved with its old record
  // bytes. Persisted/system titles are an explicit remaining project surface;
  // this exception does not authorize displaying or adding owned Chinese UI.
  expect(retained).toEqual([{ file: 'src/lib/history/keyword-drafts.ts', text: '历史关键词待处理草稿' }])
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
