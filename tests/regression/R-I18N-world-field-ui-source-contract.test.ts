import { expect, it } from 'vitest'
import { readFileSync } from 'node:fs'
import ts from 'typescript'

const paths = ['src/components/worldview/WorldviewAgentControls.tsx', 'src/components/worldview/WorldviewFieldCandidateReview.tsx']
it.each(paths)('%s keeps fixed visible text and accessibility labels in language resources', path => {
  const source = ts.createSourceFile(path, readFileSync(path, 'utf8'), ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX)
  const found: { line: number; value: string }[] = []
  const letters = /\p{Letter}/u
  const check = (node: ts.Node, value: string) => {
    if (letters.test(value)) found.push({ line: source.getLineAndCharacterOfPosition(node.getStart(source)).line + 1, value })
  }
  function visit(node: ts.Node) {
    if (ts.isJsxText(node)) check(node, node.text.trim())
    if (ts.isJsxAttribute(node) && ['aria-label', 'aria-description', 'title', 'placeholder', 'alt'].includes(node.name.getText(source))
      && node.initializer && ts.isStringLiteral(node.initializer)) check(node, node.initializer.text)
    ts.forEachChild(node, visit)
  }
  visit(source)
  expect(found).toEqual([])
})

it('allows the saved explanation only as one exact original-diagnostic leaf, never a translated-container exemption', () => {
  const path = paths[0], source = ts.createSourceFile(path, readFileSync(path, 'utf8'), ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX)
  const leaves: ts.JsxElement[] = []
  function visit(node: ts.Node) {
    if (ts.isJsxElement(node) && node.openingElement.attributes.properties.some(item => ts.isJsxAttribute(item)
      && item.name.getText(source) === 'data-i18n-original-diagnostic')) leaves.push(node)
    ts.forEachChild(node, visit)
  }
  visit(source)
  expect(leaves).toHaveLength(1)
  expect(leaves[0].openingElement.tagName.getText(source)).toBe('pre')
  expect(leaves[0].children.filter(node => !ts.isJsxText(node) || node.text.trim()).map(node => node.getText(source)))
    .toEqual(['{candidate.payload.worldviewFieldV2.reason}'])
})
