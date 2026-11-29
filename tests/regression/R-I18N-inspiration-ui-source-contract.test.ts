import { readFileSync } from 'node:fs'
import ts from 'typescript'
import { expect, it } from 'vitest'

const files = [
  'src/components/project/InspirationPanel.tsx', 'src/components/project/InspirationFusionReview.tsx',
  'src/components/project/InspirationSingleResult.tsx', 'src/components/project/InspirationMultiWorldResult.tsx',
  'src/components/project/InspirationFailure.tsx', 'src/components/shared/AIStreamOutput.tsx',
  'src/i18n/inspiration-presentation.ts', 'src/i18n/inspiration-export.ts',
]
const displayAttributes = new Set(['title', 'aria-label', 'aria-description', 'placeholder', 'alt'])
function issues(source: string): string[] {
  const ast = ts.createSourceFile('inspiration-ui.tsx', source, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX)
  const found: string[] = []
  const visible = (node: ts.Node) => {
    if ((ts.isStringLiteralLike(node) || ts.isTemplateExpression(node)) && /\p{L}/u.test(node.getText(ast))) found.push('inline-display')
    else if (ts.isConditionalExpression(node)) { visible(node.whenTrue); visible(node.whenFalse) }
    else if (ts.isBinaryExpression(node) && [ts.SyntaxKind.AmpersandAmpersandToken, ts.SyntaxKind.BarBarToken, ts.SyntaxKind.QuestionQuestionToken].includes(node.operatorToken.kind)) { visible(node.left); visible(node.right) }
    else if (ts.isParenthesizedExpression(node)) visible(node.expression)
  }
  const visit = (node: ts.Node) => {
    if ((ts.isStringLiteralLike(node) || ts.isTemplateHead(node) || ts.isTemplateMiddle(node) || ts.isTemplateTail(node) || ts.isJsxText(node)) && /\p{Script=Han}/u.test(node.text)) found.push('owned-Han')
    if (ts.isJsxText(node) && /\p{L}/u.test(node.text)) found.push('inline-display')
    if (ts.isJsxAttribute(node) && displayAttributes.has(node.name.getText(ast)) && node.initializer && ts.isStringLiteral(node.initializer) && /\p{L}/u.test(node.initializer.text)) found.push('inline-attribute')
    if (ts.isJsxExpression(node) && node.expression && !ts.isJsxAttribute(node.parent)) visible(node.expression)
    if (ts.isPropertyAccessExpression(node) && node.name.text === 'message') found.push('flattened-error')
    ts.forEachChild(node, visit)
  }
  visit(ast); return found
}
it.each(files)('%s keeps owned text in language resources and preserves error identity', file => {
  expect(issues(readFileSync(file, 'utf8'))).toEqual([])
})
it('rejects literal text even when falsely marked as an original leaf', () => {
  for (const source of ['<p>新增中文</p>', '<p>New English</p>', '<p>{ok ? "New text" : "Other text"}</p>', '<p>{ok && "New text"}</p>', '<button aria-label="Retry"/>', '<p>{error.message}</p>', '<span data-i18n-origin="model-original">新增中文</span>', '<span data-i18n-origin="model-original">New English</span>']) expect(issues(source).length, source).toBeGreaterThan(0)
  expect(issues('const mode="compare";/* 中文开发注释 */;<p>{t("title")}</p>;<span data-i18n-origin="model-original">{result.summary}</span>')).toEqual([])
})
it('limits the legacy stream compatibility classifier to its two exact historical markers', () => {
  const source = readFileSync('src/i18n/stream-legacy-status.ts', 'utf8')
  const ast = ts.createSourceFile('legacy.ts', source, ts.ScriptTarget.Latest, true), han: string[] = []
  const visit = (node: ts.Node) => {
    if (ts.isStringLiteralLike(node) && /\p{Script=Han}/u.test(node.text)) han.push(node.text)
    ts.forEachChild(node, visit)
  }
  visit(ast)
  expect(han).toEqual(['生成已停止', '未收到模型完成确认'])
  expect(source).not.toMatch(/fetch\(|\.retry\(|\.adopt\(/)
})
