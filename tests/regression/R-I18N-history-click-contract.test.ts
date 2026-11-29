import fs from 'node:fs'
import path from 'node:path'
import ts from 'typescript'
import { expect, it } from 'vitest'

type FunctionBody = ts.FunctionDeclaration | ts.FunctionExpression | ts.ArrowFunction | ts.MethodDeclaration
const isFunction = (node: ts.Node): node is FunctionBody => ts.isFunctionDeclaration(node) || ts.isFunctionExpression(node) || ts.isArrowFunction(node) || ts.isMethodDeclaration(node)
function audit(source: string) {
  const tree = ts.createSourceFile('history.tsx', source, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX)
  const issues: string[] = []
  let preparations = 0
  const visit = (node: ts.Node) => {
    if (ts.isCallExpression(node) && ts.isPropertyAccessExpression(node.expression)) {
      const name = node.expression.name.text
      if (['submitRequest', 'submitTargetedRequest'].includes(name)) issues.push('I18N_UNPREPARED_HISTORY_SUBMISSION')
      if (name === 'prepareTargetedRequest') {
        preparations++
        let owner: ts.Node | undefined = node.parent
        while (owner && !isFunction(owner)) owner = owner.parent
        if (!owner || !isFunction(owner) || !owner.body) issues.push('I18N_SUBMISSION_WITHOUT_EVENT_OWNER')
        else {
          if (ts.isCallExpression(owner.parent) && owner.parent.expression.getText(tree) === 'guarded') issues.push('I18N_SUBMISSION_PREPARED_INSIDE_DEFERRED_GUARD')
          const before = (part: ts.Node) => {
            if (isFunction(part)) return
            if (ts.isAwaitExpression(part) && part.getStart(tree) < node.getStart(tree)) issues.push('I18N_SUBMISSION_PREPARED_AFTER_AWAIT')
            ts.forEachChild(part, before)
          }
          before(owner.body)
        }
      }
    }
    ts.forEachChild(node, visit)
  }
  visit(tree)
  return { preparations, issues }
}
const names = ['HistoryTextAuthoring', 'HistoryEventAuthoring', 'HistoryKeywordSuggestions', 'HistoryKeywordContent', 'HistoryKeywordRefineAuthoring']
it.each(names)('%s freezes its complete submitted task before its first editor/save await', name => {
  const source = fs.readFileSync(path.resolve('src/components/history', name + '.tsx'), 'utf8')
  expect(audit(source)).toEqual({ preparations: 1, issues: [] })
})
it('rejects deferred language/template selection even when all visible labels are translated', () => {
  expect(audit('async function run(){ await save(); const action = copilot.prepareTargetedRequest(request, task); await action() }').issues).toContain('I18N_SUBMISSION_PREPARED_AFTER_AWAIT')
  expect(audit('function click(){ return guarded(() => copilot.prepareTargetedRequest(request, task)()) }').issues).toContain('I18N_SUBMISSION_PREPARED_INSIDE_DEFERRED_GUARD')
  expect(audit('async function run(){ await save(); await copilot.submitTargetedRequest(request, task) }').issues).toContain('I18N_UNPREPARED_HISTORY_SUBMISSION')
})
it('accepts synchronous capture before saving and ignores awaits inside a separate uninvoked helper', () => {
  expect(audit('async function run(){ const readLater = async () => { await read() }; const action = copilot.prepareTargetedRequest(request, task); await save(); await action() }')).toEqual({ preparations: 1, issues: [] })
})
