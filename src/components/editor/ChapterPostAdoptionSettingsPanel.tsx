
import { editorUiTextV1 } from '../../i18n/editor-ui'

import { getLang, useTranslation } from '../../i18n'
import { useState } from 'react'
import type { ResolvedPostAdoptionSettingsV1 } from '../../lib/prose/post-adoption-policy'

interface Props {
  settings: ResolvedPostAdoptionSettingsV1
  onPersist: (settings: ResolvedPostAdoptionSettingsV1, expected: ResolvedPostAdoptionSettingsV1) => Promise<void>
}

type BudgetLimit = Exclude<keyof ResolvedPostAdoptionSettingsV1['budget'], 'allowUnknownCost'>

function BudgetLimitInput({ field, label, step, settings, onPersist }: Props & { field: BudgetLimit; label: string; step: number }) {
  const [draft, setDraft] = useState<{ value: string; expected: ResolvedPostAdoptionSettingsV1 } | null>(null)
  return <label className="space-y-1">
    <span className="block text-text-muted">{label}</span>
    <input
      type="number"
      min={0}
      step={step}
      value={draft?.value ?? settings.budget[field]}
      onChange={event => {
        const value = event.target.value
        setDraft(current => ({ value, expected: current?.expected ?? settings }))
      }}
      onBlur={() => {
        if (!draft) return
        const { value, expected } = draft
        setDraft(null)
        void onPersist({ ...expected, budget: { ...expected.budget, [field]: Number(value) } }, expected)
      }}
      className="w-full rounded border border-border bg-bg-base px-2 py-1 text-text-primary"
    />
  </label>
}

export default function ChapterPostAdoptionSettingsPanel({ settings, onPersist }: Props) {
  useTranslation()

  return (
    <details className="mb-3 rounded-lg border border-border bg-bg-surface p-3 text-xs text-text-secondary">
      <summary className="cursor-pointer font-medium text-text-primary">{editorUiTextV1(getLang(), 'ChapterPostAdoptionSettingsPanel_b24d4528')}</summary>
      <div className="mt-3 space-y-3">
        <label className="flex flex-wrap items-center gap-2">
          <span>{editorUiTextV1(getLang(), 'ChapterPostAdoptionSettingsPanel_3e5c3ba2')}</span>
          <select
            value={settings.policy}
            onChange={event => void onPersist({
              ...settings,
              policy: event.target.value as ResolvedPostAdoptionSettingsV1['policy'],
            }, settings)}
            className="rounded border border-border bg-bg-base px-2 py-1 text-text-primary"
          >
            <option value="off">{editorUiTextV1(getLang(), 'ChapterPostAdoptionSettingsPanel_7c9a464a')}</option>
            <option value="suggest">{editorUiTextV1(getLang(), 'ChapterPostAdoptionSettingsPanel_b496662c')}</option>
            <option value="auto-with-budget">{editorUiTextV1(getLang(), 'ChapterPostAdoptionSettingsPanel_86a709f8')}</option>
          </select>
        </label>
        <div className="flex flex-wrap gap-3">
          {(['organization', 'memory', 'retrieval', 'consistency'] as const).map(taskType => (
            <label key={taskType} className="inline-flex items-center gap-1">
              <input
                type="checkbox"
                checked={settings.taskTypes.includes(taskType)}
                onChange={event => void onPersist({
                  ...settings,
                  taskTypes: event.target.checked
                    ? [...settings.taskTypes, taskType]
                    : settings.taskTypes.filter(item => item !== taskType),
                }, settings)}
                className="accent-accent"
              />
              {taskType === 'organization' ? editorUiTextV1(getLang(), 'ChapterPostAdoptionSettingsPanel_b0474321')
                : taskType === 'memory' ? editorUiTextV1(getLang(), 'ChapterPostAdoptionSettingsPanel_e92463ed')
                  : taskType === 'retrieval' ? editorUiTextV1(getLang(), 'ChapterPostAdoptionSettingsPanel_87421ad1')
                    : editorUiTextV1(getLang(), 'ChapterPostAdoptionSettingsPanel_919278b8')}
            </label>
          ))}
        </div>
        {settings.policy === 'auto-with-budget' && (
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            {([
              ['maxModelCalls', editorUiTextV1(getLang(), 'ChapterPostAdoptionSettingsPanel_9a763a4d'), 1],
              ['maxInputTokens', editorUiTextV1(getLang(), 'ChapterPostAdoptionSettingsPanel_8b505005'), 1000],
              ['maxOutputTokens', editorUiTextV1(getLang(), 'ChapterPostAdoptionSettingsPanel_538f35fa'), 1000],
              ['maxCostUsd', editorUiTextV1(getLang(), 'ChapterPostAdoptionSettingsPanel_750096ed'), 0.01],
            ] as const).map(([key, label, step]) => (
              <BudgetLimitInput key={key} field={key} label={label} step={step} settings={settings} onPersist={onPersist} />
            ))}
            <label className="col-span-2 inline-flex items-center gap-2 sm:col-span-4">
              <input
                type="checkbox"
                checked={settings.budget.allowUnknownCost}
                onChange={event => void onPersist({
                  ...settings,
                  budget: { ...settings.budget, allowUnknownCost: event.target.checked },
                }, settings)}
                className="accent-accent"
              />
              {editorUiTextV1(getLang(), 'ChapterPostAdoptionSettingsPanel_360bfc75')}</label>
          </div>
        )}
        <p className="text-text-muted">{editorUiTextV1(getLang(), 'ChapterPostAdoptionSettingsPanel_dd48ddf1')}</p>
      </div>
    </details>
  )
}
