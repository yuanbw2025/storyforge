import { readFileSync } from 'node:fs'
import { expect, it } from 'vitest'
import type { LangCode } from '../../src/i18n/catalog'
import type { HarnessLifecycleStageIdV1, HarnessLifecycleStageStatusV1, HarnessLifecycleEvidenceV1 } from '../../src/lib/agent/harness-evidence'
import { AuthorSaveGuardErrorV1 } from '../../src/lib/authoring/save-errors'
import { authorSaveFailureText } from '../../src/i18n/author-save'
import { HistoryUIGuardErrorV1 } from '../../src/lib/history/ui-errors'
import { historyUIFailureText } from '../../src/i18n/history-ui-failure'
import { PromptTemplateExchangeError } from '../../src/lib/ai/prompt-template-exchange'
import { promptFailureText, promptOriginalDiagnostic } from '../../src/i18n/prompt-failure'
import { historyContentFieldLabel, historyEraLabel, historyCategoryLabel } from '../../src/i18n/history-ui'
import { communityDimensionLabel } from '../../src/i18n/community-sharing'
import { worldGroupTypeText, worldLinkTypeText } from '../../src/components/world-group/world-group-presentation'
import { workshopStagePresentationV1 } from '../../src/i18n/outline-workshop-ui'
import { MasterUIErrorV1 } from '../../src/i18n/master-ui-errors'
import { harnessStagePresentationV1 } from '../../src/i18n/master-evidence'
import { BACKGROUND_COLOR_PRESETS_LABELS, TEXT_COLOR_PRESETS_LABELS, editorTypographyOptions } from '../../src/i18n/editor-option-labels'
import { EDITOR_TYPOGRAPHY_OPTIONS } from '../../src/lib/editor-typography'

type Render = (lang: LangCode, id: string, source: string) => string
const views: Record<string, Render> = {
  save: (lang, id, source) => {
    const failure = new AuthorSaveGuardErrorV1(id as ConstructorParameters<typeof AuthorSaveGuardErrorV1>[0])
    if (failure.message !== source) throw Error('I18N_SAVE_ORIGINAL_CHANGED')
    return authorSaveFailureText(lang, failure)
  },
  history: (lang, id, source) => {
    const cause = new HistoryUIGuardErrorV1(id as ConstructorParameters<typeof HistoryUIGuardErrorV1>[0])
    if (cause.message !== source) throw Error('I18N_HISTORY_ORIGINAL_CHANGED')
    return historyUIFailureText(lang, { cause, fallback: 'operationFailed' })
  },
  exchange: (lang, id, source) => {
    const failure = new PromptTemplateExchangeError('私有字段', id as ConstructorParameters<typeof PromptTemplateExchangeError>[1])
    if (!failure.message.endsWith(source) || promptOriginalDiagnostic(failure) !== '私有字段') throw Error('I18N_EXCHANGE_ORIGINAL_CHANGED')
    return promptFailureText(lang, 'saveFailed', failure)
  },
  master: (lang, id, source) => {
    const failure = new MasterUIErrorV1(id as ConstructorParameters<typeof MasterUIErrorV1>[0])
    if (failure.message !== source) throw Error('I18N_MASTER_ORIGINAL_CHANGED')
    return failure.formatNative(lang)
  },
  stage: (lang, id, source) => harnessStagePresentationV1(lang, { id: id as HarnessLifecycleStageIdV1, label: source, status: 'passed', detail: '' }, {} as HarnessLifecycleEvidenceV1).label,
  detail: (lang, key, source) => {
    const [id, status] = key.split('/')
    const detail = source + (key === 'candidate-persisted/passed' ? '17' : key === 'terminal-verified/blocked' ? 'BLOCK' : '')
    return harnessStagePresentationV1(lang, { id: id as HarnessLifecycleStageIdV1, label: '', status: status as HarnessLifecycleStageStatusV1, detail }, { candidateEventId: 17 } as HarnessLifecycleEvidenceV1).detail
  },
  content: (lang, id) => historyContentFieldLabel(lang, id as Parameters<typeof historyContentFieldLabel>[1]),
  era: (lang, id) => historyEraLabel(lang, id as Parameters<typeof historyEraLabel>[1]),
  category: (lang, id) => historyCategoryLabel(lang, id as Parameters<typeof historyCategoryLabel>[1]),
  dimension: (lang, id) => communityDimensionLabel(lang, id as Parameters<typeof communityDimensionLabel>[1]),
  group: (lang, id) => worldGroupTypeText(lang, id as Parameters<typeof worldGroupTypeText>[1]),
  link: (lang, id) => worldLinkTypeText(lang, id as Parameters<typeof worldLinkTypeText>[1]),
  workshop: (lang, key) => {
    const [stage, field] = key.split('.')
    const data = workshopStagePresentationV1(lang)
    return data[stage as keyof typeof data][field as 'title' | 'description']
  },
  toolbar: (lang, id) => {
    const [group, index] = id.split('/')
    if (group === 'foreground') return TEXT_COLOR_PRESETS_LABELS(lang)[Number(index)]
    if (group === 'background') return BACKGROUND_COLOR_PRESETS_LABELS(lang)[Number(index)]
    const options = editorTypographyOptions(lang)
    const property = group as keyof typeof options
    const row = options[property][Number(index)]
    expect(row.value).toBe(EDITOR_TYPOGRAPHY_OPTIONS[property][Number(index)].value)
    return row.label
  },
}

interface Origin {
  file: string
  start: number
  end: number
  view: string
  id: string
  key: string
  catalog: string
}

it('checks every reviewed presentation against the native six-language catalog and the exact original', () => {
  const { entries }: { entries: Origin[] } = JSON.parse(readFileSync('scripts/i18n/native-views.json', 'utf8'))
  const files = new Map<string, string>()
  const locales = ['zh-CN', 'en', 'fr', 'de', 'it', 'es'] as const
  const catalogs = new Map<string, Record<string, string>>()
  for (const { file, start, end, view, id, key, catalog } of entries) {
    if (!files.has(file)) files.set(file, readFileSync(file, 'utf8'))
    const text = files.get(file)!.slice(start + 1, end - 1)
    for (const locale of locales) {
      const path = 'src/i18n/domains/' + catalog.slice('domain:'.length) + '/' + locale + '.json'
      if (!catalogs.has(path)) catalogs.set(path, JSON.parse(readFileSync(path, 'utf8')))
      const expected = catalogs.get(path)![key.slice(1)]
      expect(typeof expected, path + ' ' + key).toBe('string')
      const actual = views[view](locale, id, text)
      expect(actual, locale + ' ' + view + ' ' + id + ' ' + key).toBe(expected.replace('{id}', '17').replace('{codes}', 'BLOCK'))
    }
  }
  expect(entries.length).toBe(158)
}, 30000)
