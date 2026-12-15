import { expect, it } from 'vitest'
import { readFileSync } from 'node:fs'
import ts from 'typescript'
import { SUPPORTED_LOCALES } from '../../src/i18n/catalog'
import { CODEX_UI_CATALOGS, codexUiTranslator } from '../../src/i18n/codex-ui'
import { CODEX_PANEL_GUARD_KEYS, CodexPanelGuardErrorV1, codexPanelConfigMessage, codexPanelErrorText } from '../../src/i18n/codex-panel-ui'
import { CodexExtractionAdmissionUnavailableV2 } from '../../src/lib/agent/run/codex-extraction-v2-contract'
import { getAIConfigRequiredMessage } from '../../src/lib/ai/config-readiness'

const originals = [
  '请回到已加载的原作品再处理；输入和已保存候选仍保留，不创建或转挂运行。',
  '原作品作用域已变化。',
  '原作品活动指针已变化；输入保留，不创建运行。',
  '当前入口没有已核验的原作品；输入保留，不创建运行。',
  '当前入口没有原作品；输入保留，不创建运行。',
  '缺少本次新请求授权；输入已保留，不借用旧授权或降级发送。',
]
it.each(SUPPORTED_LOCALES)('%s displays guard/config/admission causes natively while retaining original error identity', locale => {
  const t = codexUiTranslator(locale)
  expect(CODEX_PANEL_GUARD_KEYS).toHaveLength(originals.length)
  for (const [index, key] of CODEX_PANEL_GUARD_KEYS.entries()) {
    const error = new CodexPanelGuardErrorV1(key)
    expect(error.message).toBe(originals[index])
    expect(codexPanelErrorText(locale, error, 'extractFailed')).toBe(t(key))
    if (locale !== 'zh-CN') expect(codexPanelErrorText(locale, error, 'extractFailed')).not.toMatch(/\p{Script=Han}/u)
    expect(codexPanelErrorText(locale, new Error(originals[index]), 'extractFailed')).toBe(t('extractFailed'))
  }
  for (const key of ['admissionBrowser', 'admissionOccupied'] as const) {
    const error = new CodexExtractionAdmissionUnavailableV2(CODEX_UI_CATALOGS['zh-CN'][key])
    expect(codexPanelErrorText(locale, error, 'extractFailed')).toBe(t(key))
    expect(error.message).toBe(CODEX_UI_CATALOGS['zh-CN'][key])
  }
  const message = codexUiTranslator('zh-CN')('admissionPendingRun', { id: 23 })
  expect(codexPanelErrorText(locale, new CodexExtractionAdmissionUnavailableV2(message), 'extractFailed')).toBe(t('admissionPendingRun', { id: '23' }))
  for (const id of ['0', '-1', '23 extra', '23\n']) {
    const error = new CodexExtractionAdmissionUnavailableV2(codexUiTranslator('zh-CN')('admissionPendingRun', { id }))
    expect(codexPanelErrorText(locale, error, 'extractFailed')).toBe(t('admissionUnknown'))
  }
  for (const provider of ['custom', 'ollama', 'codex', 'openai'] as const) {
    const text = codexPanelConfigMessage(locale, { provider })
    if (locale === 'zh-CN') expect(text).toBe(getAIConfigRequiredMessage({ provider }))
    else expect(text).not.toMatch(/\p{Script=Han}/u)
  }
  for (const key of ['extractWritten', 'extractWrittenRefreshFailed', 'candidateWriteSelected', 'blockedCount'] as const) {
    for (const count of [0, 1, 2, 23]) expect(t(key, { count })).toContain(String(count))
  }
})

it('keeps fixed panel text in resources and locale changes outside immutable scope/recovery callbacks', () => {
  const path = 'src/components/codex/CodexPanel.tsx'
  const source = ts.createSourceFile(path, readFileSync(path, 'utf8'), ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX)
  const failures: string[] = [], callbacks = new Set<string>()
  function walk(node: ts.Node) {
    if ((ts.isStringLiteralLike(node) || ts.isTemplateHead(node) || ts.isTemplateMiddle(node) || ts.isTemplateTail(node)) && /\p{Script=Han}/u.test(node.text)) failures.push(node.text)
    if (ts.isJsxText(node) && /\p{Letter}/u.test(node.text)) failures.push(node.text)
    if (ts.isJsxAttribute(node) && ['title', 'placeholder', 'alt', 'aria-label', 'aria-description'].includes(node.name.getText(source))
      && node.initializer && ts.isStringLiteral(node.initializer) && /\p{Letter}/u.test(node.initializer.text)) failures.push(node.initializer.text)
    if (ts.isVariableDeclaration(node) && ['assertExtractionScope', 'extractionScope', 'reconcileExtractionState'].includes(node.name.getText(source))) {
      callbacks.add(node.name.getText(source))
      expect(node.initializer?.getText(source)).not.toMatch(/\b(?:lang|t|getLang)\b/)
    }
    ts.forEachChild(node, walk)
  }
  walk(source)
  expect(failures).toEqual([])
  expect([...callbacks]).toEqual(['assertExtractionScope', 'extractionScope', 'reconcileExtractionState'])
})
