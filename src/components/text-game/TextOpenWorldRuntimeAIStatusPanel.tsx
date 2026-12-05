import {getProjectCopy as getSfHelperCopy} from "../../i18n/project-copy-browser"
import {useTranslation as useSfHelperLocale} from "../../i18n"
import { ProjectCopyMessage as SfProjectMessage2 } from "../../i18n/project-copy-react"
import { ProjectCopyMessage as SfProjectMessage } from "../../i18n/project-copy-react"
import { Activity, RefreshCcw, ShieldCheck } from 'lucide-react'
import type { TextOpenWorldRuntimeAIObservabilityV1 } from '../../lib/open-world/runtime-ai-observability'

export interface TextOpenWorldRuntimeAIStatusPanelProps {
  configured: boolean
  loading: boolean
  value: TextOpenWorldRuntimeAIObservabilityV1 | null
  onRefresh(): void
}

function stateLabel(state: TextOpenWorldRuntimeAIObservabilityV1['recentRuns'][number]['state']): string {
  if (state === 'completed') return getSfHelperCopy().text("/source_33d8af75535e9295398dd96d")
  if (state === 'paused') return getSfHelperCopy().text("/source_58b749b911043ea930ed4232")
  if (state === 'failed') return getSfHelperCopy().text("/source_7e9ef4d39655399e914a443b")
  if (state === 'cancelled') return getSfHelperCopy().text("/source_a100520ad68ddbb639fb7493")
  return getSfHelperCopy().text("/source_dc9591e56d502b436c29bdd2")
}

export default function TextOpenWorldRuntimeAIStatusPanel(
  props: TextOpenWorldRuntimeAIStatusPanelProps,
) {
  useSfHelperLocale()

  return <section className="open-world-runtime-ai-status" data-testid="text-open-world-runtime-ai-status">
    <header>
      <span><Activity aria-hidden="true" /><strong><SfProjectMessage id="/source_6149086cb92b32ef3b93929c" /></strong></span>
      <button type="button" disabled={props.loading} onClick={props.onRefresh}>
        <RefreshCcw aria-hidden="true" />{props.loading ? <SfProjectMessage2 id="/source_0d32f419737ded5d42f2d21e" /> : <SfProjectMessage2 id="/source_fda6c41b45feb8653075c6cb" />}
      </button>
    </header>
    <p><SfProjectMessage id="/source_a0e4c52120d66862e9ab4f66" params={{p0: (<ShieldCheck aria-hidden="true" />)}} /></p>
    <dl>
      <div><dt><SfProjectMessage id="/source_8cbcf741e727dbf720174dc3" /></dt><dd>{props.configured ? <SfProjectMessage2 id="/source_4d99c976beb8827ecac5f423" /> : <SfProjectMessage2 id="/source_f51bc1439591bd3c86d3e25f" />}</dd></div>
      <div><dt><SfProjectMessage id="/source_98e8e68493ba4918bbb7b3a4" /></dt><dd><SfProjectMessage id="/source_8025c91e91f2b78443075b09" params={{p0: (props.value?.successfulCalls ?? 0)}} /></dd></div>
      <div><dt><SfProjectMessage id="/source_ef899af5d2c267f2f8641e04" /></dt><dd>{props.value ? `${props.value.inputTokens} / ${props.value.outputTokens} tokens` : <SfProjectMessage2 id="/source_c4cf69f358b6c4fe6c8f6cfe" />}</dd></div>
      <div><dt><SfProjectMessage id="/source_c0d39e9c5692d1423ab9f541" /></dt><dd>{props.value?.estimatedCostUsd == null ? <SfProjectMessage2 id="/source_ad492bfc132ff55de14fea91" /> : `$${props.value.estimatedCostUsd.toFixed(4)}`}</dd></div>
    </dl>
    <small><SfProjectMessage id="/source_47160ab778b2dc7094a46cb4" /></small>
    {props.value && <details>
      <summary><SfProjectMessage id="/source_04e7493935dc6a489399fd60" /></summary>
      <div className="open-world-runtime-ai-budget-grid">
        {props.value.budgets.map(budget => <article key={budget.skillId}>
          <strong>{budget.label}</strong>
          <span><SfProjectMessage id="/source_e34dddb7aa35afe2ad08c2f3" params={{p0: (budget.maxInputTokens), p1: (budget.maxOutputTokens)}} /></span>
          <span><SfProjectMessage id="/source_f0c8503ba18fe9ca12f7c60f" params={{p0: (Math.round(budget.maxDurationMs / 1_000)), p1: (budget.maxEstimatedCostUsd.toFixed(2))}} /></span>
        </article>)}
      </div>
      <ol>
        {props.value.recentRuns.map(run => <li key={run.runId}>
          <span>{run.label}</span>
          <strong>{stateLabel(run.state)}</strong>
          {run.code && <small>{run.code}{run.retryable ? <SfProjectMessage2 id="/source_b60f46247fc20fddd4d3af9a" /> : ''}</small>}
        </li>)}
        {!props.value.recentRuns.length && <li><SfProjectMessage id="/source_29f7a640aef92bd928301994" /></li>}
      </ol>
    </details>}
  </section>
}
