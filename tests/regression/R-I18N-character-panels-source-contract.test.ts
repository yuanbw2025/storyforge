import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import ts from 'typescript'
import { expect, it } from 'vitest'
import gold from '../fixtures/i18n/character-panels-source-v1.json'
import { SUPPORTED_LOCALES } from '../../src/i18n/catalog'
import { characterAxesSummary, characterAlignmentLabel, characterRoleLabel, characterMoralLabel, characterOrderLabel, CharacterUiGuardErrorV1 } from '../../src/i18n/character-ui'
import { AcknowledgedFieldGuardErrorV1 } from '../../src/i18n/acknowledged-field'
import { displayLocalSave } from '../../src/i18n/local-save'
import { authorSaveFailureText } from '../../src/i18n/author-save'
import { ROLE_WEIGHT_LABELS, MORAL_AXIS_LABELS, ORDER_AXIS_LABELS, ROLE_WEIGHTS, MORAL_AXES, ORDER_AXES } from '../../src/lib/character/character-axes'
import { formatCharacterGenerationRequestV1, CharacterCopilotDuplicateError, CharacterCopilotStaleError } from '../../src/lib/agent/character-copilot'
import type { Character } from '../../src/lib/types'
const paths = ['CharacterAxesPicker', 'CharacterDetailCard', 'CharacterDimensionFields', 'CharacterExtraPanel', 'CharacterMinorPanel',
  'CharacterNPCPanel', 'CharacterPanel', 'CharacterReadStatus', 'CharacterStatusPanel', 'CharacterWorldAffiliations']
  .map(name => 'src/components/character/' + name + '.tsx').concat('src/components/shared/AcknowledgedTextField.tsx', 'src/stores/character.ts')
it.each(paths)('%s prevents fixed display copy and permits only the exact original author-field classifier', path => {
  const source = ts.createSourceFile(path, readFileSync(path, 'utf8'), ts.ScriptTarget.Latest, true, path.endsWith('tsx') ? ts.ScriptKind.TSX : ts.ScriptKind.TS)
  const failures: string[] = []
  function visit(node: ts.Node) {
    if (path === gold.authorFieldIconClassifier.path && ts.isFunctionDeclaration(node) && node.name?.text === gold.authorFieldIconClassifier.function) {
      expect(createHash('sha256').update(node.getText(source)).digest('hex')).toBe(gold.authorFieldIconClassifier.sha256)
      return
    }
    if ((ts.isStringLiteralLike(node) || ts.isTemplateHead(node) || ts.isTemplateMiddle(node) || ts.isTemplateTail(node)) && /\p{Script=Han}/u.test(node.text)) failures.push(node.getText(source))
    if (ts.isJsxText(node) && /\p{Letter}/u.test(node.text)) failures.push(node.text)
    if (ts.isJsxAttribute(node) && ['aria-label', 'aria-description', 'placeholder', 'title', 'alt'].includes(node.name.getText(source))
      && node.initializer && ts.isStringLiteral(node.initializer) && /\p{Letter}/u.test(node.initializer.text)) failures.push(node.getText(source))
    ts.forEachChild(node, visit)
  }
  visit(source); expect(failures).toEqual([])
})
it('keeps the original saved axes and original Chinese request results unchanged', () => {
  expect(ROLE_WEIGHT_LABELS).toEqual(gold.roles); expect(MORAL_AXIS_LABELS).toEqual(gold.morals); expect(ORDER_AXIS_LABELS).toEqual(gold.orders)
  expect(ROLE_WEIGHTS).toEqual(gold.roleOrder); expect(MORAL_AXES).toEqual(gold.moralOrder); expect(ORDER_AXES).toEqual(gold.orderOrder)
  for (const row of gold.alignments) expect(characterAxesSummary('zh-CN', { roleWeight: 'main', moralAxis: row.moral, orderAxis: row.order } as Character)).toBe(row.summary)
  for (const row of gold.requests) {
    expect(formatCharacterGenerationRequestV1(row.input)).toBe(row.text)
    expect(formatCharacterGenerationRequestV1(row.input, 'zh-CN')).toBe(row.text)
  }
})
it.each(SUPPORTED_LOCALES)('%s presents all saved axes, unknown values and guard failures in the current language', locale => {
  for (const role of ROLE_WEIGHTS) expect(characterRoleLabel(locale, role)).toBeTruthy()
  for (const moral of MORAL_AXES) expect(characterMoralLabel(locale, moral)).toBeTruthy()
  for (const order of ORDER_AXES) expect(characterOrderLabel(locale, order)).toBeTruthy()
  const labels = gold.alignments.map(row => characterAlignmentLabel(locale, row.order, row.moral, true))
  expect(new Set(labels).size).toBe(9)
  const errors = [new CharacterUiGuardErrorV1('errorInvalidField', { field: 'personality' }), new CharacterCopilotDuplicateError('Original name'), new CharacterCopilotStaleError(),
    new CharacterUiGuardErrorV1('errorNativeCreateReadback'), new CharacterUiGuardErrorV1('errorNativeUpdateReadback'),
    ...(['ackUnreadable', 'ackComposing', 'ackChangedRecord', 'ackMissingReceipt', 'ackFailed'] as const).map(key => new AcknowledgedFieldGuardErrorV1(key))]
  for (const error of errors) {
    expect(error).toBeInstanceOf(Error); expect(error.message).toBeTruthy()
    const native = authorSaveFailureText(locale, error)
    expect(native).toBe(error.formatNative(locale))
    if (locale !== 'zh-CN') expect(native).not.toMatch(/\p{Script=Han}/u)
  }
  for (const raw of [null, undefined, '', '未知旧值']) {
    const label = characterRoleLabel(locale, raw); expect(label).toBeTruthy()
    if (locale !== 'zh-CN') expect(label).not.toMatch(/\p{Script=Han}/u)
  }
  for (const key of ['ackUnreadable', 'ackComposing', 'ackChangedRecord', 'ackMissingReceipt', 'ackFailed'] as const)
    expect(new AcknowledgedFieldGuardErrorV1(key).message).toBe(displayLocalSave('zh-CN', key))
})
