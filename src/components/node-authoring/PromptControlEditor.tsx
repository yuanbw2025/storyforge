import { useEffect, useState, useMemo } from 'react'
import { usePromptLibraryTranslation } from '../../i18n/use-prompt-library'
import { builtinPromptView } from '../../i18n/builtin-prompts'
import { translate } from '../../i18n/core'
import { promptParameterValue, validatePromptParameterLabels } from '../../lib/ai/prompt-parameter-labels'
import type { PromptTemplate } from '../../lib/types'
import { isRetiredPromptModuleKey } from '../../lib/types/prompt'
import type { AuthoringNodeInstance } from '../../lib/node-authoring/contracts'
import { usePromptStore } from '../../stores/prompt'
import PromptFailure from '../shared/PromptFailure'

export default function PromptControlEditor(props: { node: AuthoringNodeInstance; onChange: (config: Record<string, unknown>) => void }) {
  const templates = usePromptStore(state => state.templates)
  const { lang, pt } = usePromptLibraryTranslation()
  const views = useMemo(() => templates.map(original => ({ original, ...builtinPromptView(original, lang) })), [templates, lang])
  const [query, setQuery] = useState('')
  const [failure, setFailure] = useState<unknown>()
  useEffect(() => {
    let active = true
    void usePromptStore.getState().init().catch(cause => { if (active) setFailure(cause) })
    return () => { active = false }
  }, [])
  const snapshot = props.node.config.promptSnapshot as PromptTemplate | undefined
  const selectedId = String(props.node.config.templateId ?? '')
  const selected = views.find(view => String(view.original.id) === selectedId && view.template && (!snapshot || view.template.name === snapshot.name))?.template
  const value = selected ? selectedId : snapshot ? 'snapshot' : ''
  const update = (patch: Record<string, unknown>) => props.onChange({ ...props.node.config, ...patch })
  const parameterValues = (props.node.config.parameterValues ?? {}) as Record<string, unknown>
  let parameterFailure: unknown
  try { for (const parameter of snapshot?.parameters ?? []) validatePromptParameterLabels(parameter, lang) }
  catch (cause) { parameterFailure = cause }
  return <section className="space-y-3 text-xs">
    <label className="block">{pt('searchNodePrompts')}<input aria-label={pt('searchNodePrompts')} value={query} onChange={event => setQuery(event.target.value)} className="mt-1 w-full rounded border border-border bg-bg-base p-2" /></label>
    <label className="block">{pt('promptTemplate')}<select aria-label={pt('promptTemplate')} value={value} onChange={event => {
      const template = views.find(item => String(item.original.id) === event.target.value)?.template
      if (template) update({ templateId: String(template.id), promptSnapshot: structuredClone(template), promptLocale: lang, parameterValues: {}, manualValues: {} })
    }} className="mt-1 w-full rounded border border-border bg-bg-base p-2">
      <option value="">{pt('selectPrompt')}</option>
      {snapshot && !selected && <option value="snapshot">{pt('snapshotName', { name: snapshot.name })}</option>}
      {views.filter(({ original, template }) => !isRetiredPromptModuleKey(original.moduleKey) && (template === selected || `${template?.name ?? original.assetId} ${template?.description ?? ''} ${original.moduleKey}`.toLowerCase().includes(query.toLowerCase()))).map(({ original, template }) => <option key={original.id} value={String(original.id)} disabled={!template}>{pt('templateChoice', { name: template?.name ?? translate(lang, 'promptLibrary.translationUnavailableName', { id: original.assetId ?? String(original.id) }), scope: pt(original.scope === 'user' ? 'mine' : 'builtins') })}</option>)}
    </select></label>
    {failure !== undefined && <div><PromptFailure cause={failure} kind="loadFailed" /><button onClick={() => { void usePromptStore.getState().init().then(() => setFailure(undefined), setFailure) }} className="mt-1 text-accent">{pt('retryRead')}</button></div>}
    {snapshot && <>
      {snapshot.description && <p className="leading-5 text-text-muted whitespace-pre-wrap">{snapshot.description}</p>}
      <p className="leading-5 text-text-muted">{pt('snapshotHelp')}</p>
      {parameterFailure !== undefined ? <PromptFailure cause={parameterFailure} /> : (snapshot.parameters ?? []).map(parameter => {
        const current = parameterValues[parameter.key] ?? parameter.default
        const set = (next: unknown) => update({ parameterValues: { ...parameterValues, [parameter.key]: next } })
        return <label key={parameter.key} className="block">{parameter.label}
          {parameter.type === 'select' ? <select aria-label={parameter.label} value={String(current)} onChange={event => set(event.target.value)} className="mt-1 w-full rounded border border-border bg-bg-base p-2">
            {!parameter.options?.includes(String(current)) && <option value={String(current)}>{String(current)}</option>}
            {parameter.options?.map(option => <option key={option} value={option}>{String(promptParameterValue(parameter, option, lang))}</option>)}
          </select>
            : parameter.type === 'boolean' ? <input aria-label={parameter.label} type="checkbox" checked={Boolean(current)} onChange={event => set(event.target.checked)} className="ml-2" />
              : <input aria-label={parameter.label} type={parameter.type === 'text' ? 'text' : 'number'} min={parameter.min} max={parameter.max} step={parameter.step} value={String(current)} onChange={event => set(parameter.type === 'text' ? event.target.value : Number(event.target.value))} className="mt-1 w-full rounded border border-border bg-bg-base p-2" />}
        </label>
      })}
      {(snapshot.variableBindings ?? []).filter(binding => binding.manual || binding.required).map(binding => <label key={binding.variable} className="block">{binding.label}{binding.required ? pt('requiredBinding') : ''}<textarea aria-label={pt('variableAria', { name: binding.label })} value={String((props.node.config.manualValues as Record<string, string> | undefined)?.[binding.variable] ?? '')} onChange={event => update({ manualValues: { ...(props.node.config.manualValues as Record<string, string> | undefined), [binding.variable]: event.target.value } })} className="mt-1 w-full rounded border border-border bg-bg-base p-2" /></label>)}
      <details><summary className="cursor-pointer">{pt('inspectNodePrompt')}</summary>
        <label className="mt-2 block">{pt('systemPrompt')}<textarea aria-label={pt('nodeSystemAria')} rows={5} value={snapshot.systemPrompt} onChange={event => update({ promptSnapshot: { ...snapshot, systemPrompt: event.target.value } })} className="mt-1 w-full rounded border border-border bg-bg-base p-2" /></label>
        <label className="mt-2 block">{pt('userPrompt')}<textarea aria-label={pt('nodeUserAria')} rows={5} value={snapshot.userPromptTemplate} onChange={event => update({ promptSnapshot: { ...snapshot, userPromptTemplate: event.target.value } })} className="mt-1 w-full rounded border border-border bg-bg-base p-2" /></label>
      </details>
    </>}
    <label className="block">{pt('supplement')}<textarea aria-label={pt('supplementAria')} value={String(props.node.config.supplement ?? '')} onChange={event => update({ supplement: event.target.value })} className="mt-1 w-full rounded border border-border bg-bg-base p-2" /></label>
  </section>
}
