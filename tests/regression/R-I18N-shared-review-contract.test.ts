import { readFileSync } from 'node:fs'
import ts from 'typescript'
import { expect, it } from 'vitest'

const files = ['src/components/worldview/WorldviewTextDiff.tsx', 'src/components/agent/CandidateSaveFeedback.tsx', 'src/components/longform/WorldSettingsLayout.tsx']
const displayAttributes = new Set(['title', 'aria-label', 'aria-description', 'placeholder', 'alt'])
function issues(source: string): string[] {
  const ast = ts.createSourceFile('shared-review.tsx', source, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX), found: string[] = []
  const visibleLiteral = (node: ts.Node) => {
    if (ts.isStringLiteralLike(node) || ts.isTemplateExpression(node)) {
      if (/\p{L}/u.test(node.getText(ast))) found.push('inline-display')
    } else if (ts.isConditionalExpression(node)) { visibleLiteral(node.whenTrue); visibleLiteral(node.whenFalse) }
    else if (ts.isBinaryExpression(node) && [ts.SyntaxKind.AmpersandAmpersandToken, ts.SyntaxKind.BarBarToken, ts.SyntaxKind.QuestionQuestionToken].includes(node.operatorToken.kind)) { visibleLiteral(node.left); visibleLiteral(node.right) }
    else if (ts.isParenthesizedExpression(node)) visibleLiteral(node.expression)
  }
  const walk = (node: ts.Node) => {
    if ((ts.isStringLiteralLike(node) || ts.isTemplateHead(node) || ts.isTemplateMiddle(node) || ts.isTemplateTail(node) || ts.isJsxText(node)) && /\p{Script=Han}/u.test(node.text)) found.push('owned-Han')
    if (ts.isJsxText(node) && /\p{L}/u.test(node.text)) found.push('inline-display')
    if (ts.isJsxAttribute(node) && displayAttributes.has(node.name.getText(ast)) && node.initializer && ts.isStringLiteral(node.initializer) && /\p{L}/u.test(node.initializer.text)) found.push('inline-attribute')
    if (ts.isJsxExpression(node) && node.expression && !ts.isJsxAttribute(node.parent)) visibleLiteral(node.expression)
    if (ts.isPropertyAccessExpression(node) && node.name.text === 'message') found.push('flattened-error')
    ts.forEachChild(node, walk)
  }
  walk(ast); return found
}
it.each(files)('%s keeps owned display strings in resources and errors as render-time identities', file => {
  expect(issues(readFileSync(file, 'utf8'))).toEqual([])
})
it('rejects newly introduced Chinese, English text, conditional text, accessibility literals and flattened errors while allowing protocols, resources and original leaves', () => {
  for (const source of ['<p>新增中文</p>', '<p>New English</p>', '<p>{ok ? "New text" : "Other text"}</p>', '<p>{ok && "New text"}</p>', '<p>{`New ${value}`}</p>', '<button title="Retry"/>', '<p>{error.message}</p>', 'new Error("新增错误")']) expect(issues(source).length, source).toBeGreaterThan(0)
  expect(issues('const side="left";const state="failed";/* 中文开发注释 */;<section aria-label={t("comparisonLabel")}><p>{t(state==="failed"?"failedHelp":"saved")}</p><span data-i18n-original-text="text-diff">{map.domText}</span><pre data-i18n-original-diagnostic="author-save">{diagnostic}</pre></section>')).toEqual([])
})
