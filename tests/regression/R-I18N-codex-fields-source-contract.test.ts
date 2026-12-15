import { expect, it } from 'vitest'
import { readFileSync } from 'node:fs'
import ts from 'typescript'

it.each(['src/components/codex/CodexCategoryFieldsEditor.tsx', 'src/components/codex/CodexEntryDetail.tsx'])('%s keeps fixed UI and accessibility text in language resources', path => {
  const source = ts.createSourceFile(path, readFileSync(path, 'utf8'), ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX)
  const failures: string[] = []
  function visit(node: ts.Node) {
    if (ts.isStringLiteralLike(node) && /\p{Script=Han}/u.test(node.text)) {
      failures.push(node.text)
    }
    if ((ts.isTemplateHead(node) || ts.isTemplateMiddle(node) || ts.isTemplateTail(node)) && /\p{Script=Han}/u.test(node.text)) failures.push(node.text)
    if (ts.isJsxText(node) && /\p{Letter}/u.test(node.text)) failures.push(node.text)
    if (ts.isJsxAttribute(node) && ['aria-label', 'aria-description', 'title', 'alt', 'placeholder'].includes(node.name.getText(source))
      && node.initializer && ts.isStringLiteral(node.initializer) && /\p{Letter}/u.test(node.initializer.text)) failures.push(node.initializer.text)
    ts.forEachChild(node, visit)
  }
  visit(source)
  expect(failures).toEqual([])
})
