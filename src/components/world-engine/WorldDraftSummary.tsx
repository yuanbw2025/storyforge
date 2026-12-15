import { useEffect, useState } from 'react'
import { liveQuery } from 'dexie'
import type { Project } from '../../lib/types'
import { loadWorldProjection, type WorldProjection } from '../../lib/world-engine/domain'
import { useTranslation } from '../../i18n'
import { worldEngineTranslator, type WorldEngineFailure } from '../../i18n/world-engine'
import { worldDomainLabel } from './world-engine-presentation'
import WorldEngineIssueMessage from './WorldEngineIssueMessage'
export default function WorldDraftSummary({project}:{project:Project}) {
  const { lang } = useTranslation(), t = worldEngineTranslator(lang)
  const [summary,setSummary]=useState<WorldProjection|null>(null),[error,setError]=useState<WorldEngineFailure|null>(null)
  useEffect(()=>{setSummary(null);setError(null);const sub=liveQuery(()=>loadWorldProjection(project)).subscribe({next:setSummary,error:cause=>setError({cause,fallback:'loadFailed'})});return()=>sub.unsubscribe()},[project])
  return <section className="lf-paper"><h3>{t('summaryHeading')}</h3><p>{t('summaryHelp')}</p>{error&&<div role="alert"><WorldEngineIssueMessage failure={error}/></div>}{summary&&<dl className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">{Object.values(summary.domains).map(domain=><div key={domain.key}><dt>{worldDomainLabel(lang,domain)}</dt><dd className="text-sm text-text-secondary">{t('summaryCounts',{count:domain.rowCount,active:domain.activeTableCount,total:domain.tableCount})}</dd></div>)}</dl>}</section>
}
