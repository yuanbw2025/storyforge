import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router'
import { useTranslation } from '../../i18n'
import type { LangCode } from '../../i18n/catalog'
import { exampleTranslatorV1, exampleFailureTextV1 } from '../../i18n/examples'
import { createWorkspace } from '../../lib/workspace/create-workspace'
import { useProjectStore } from '../../stores/project'
import { flushPendingEditsV1 } from '../../lib/authoring/pending-edit-coordinator'

const sources = import.meta.glob('../../../showcase/{screenplay,comic}/*/source-novel.md', { query: '?raw', import: 'default', eager: true }) as Record<string, string>
const editions = import.meta.glob<string>('../../../showcase/{screenplay,comic}/*/locales/*/source-novel.md', { query: '?raw', import: 'default' })

export default function SourceExamples() {
  const { lang } = useTranslation(), t=exampleTranslatorV1(lang)
  const navigate = useNavigate()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<unknown>('')
  const [native, setNative]=useState<{locale:LangCode;sources:Record<string,string>;errors:Record<string,unknown>}>({locale:'zh-CN',sources:{},errors:{}})
  useEffect(()=>{
    if(lang==='zh-CN')return
    let current=true
    void Promise.all(Object.keys(sources).map(async path=>{
      const edition=editions[path.replace('/source-novel.md',`/locales/${lang}/source-novel.md`)]
      try {if(!edition)throw new Error('MISSING_BUILTIN_SOURCE_EDITION');return {path,source:await edition()}}
      catch(error){return {path,error}}
    })).then(rows=>{if(current)setNative({locale:lang,sources:Object.fromEntries(rows.flatMap(row=>row.source==null?[]:[[row.path,row.source]])),errors:Object.fromEntries(rows.flatMap(row=>row.error==null?[]:[[row.path,row.error]]))})})
    return()=>{current=false}
  },[lang])
  const create = async (title: string, source: string) => {
    if (busy) return
    const locale=lang, text=exampleTranslatorV1(locale)
    setBusy(true); setError('')
    try {
      await flushPendingEditsV1()
      const result = await createWorkspace({ name: text('exampleCopyTitle',{p0:title}), genres: [], description: text('exampleDescription'), targetWordCount: 300000, status: 'drafting' }, { purpose: 'independent-work', kind: 'novel', novelProfile: 'long', importedNovelText: source, locale })
      await useProjectStore.getState().loadProjects()
      navigate(`/workspace/${result.project.id}?module=chapters-list`)
    } catch (cause) { setError(cause); setBusy(false) }
  }
  return <><p>{t('exampleHelp')}</p>{Boolean(error) && <p role="alert">{exampleFailureTextV1(lang,error)}</p>}<div className="example-grid">{Object.entries(sources).map(([path, original]) => {
    const source=lang==='zh-CN'?original:native.locale===lang?native.sources[path]:undefined
    if(source==null)return <article className="example-tile" key={path}><p role="status">{native.locale===lang&&native.errors[path]?exampleFailureTextV1(lang,native.errors[path]):t('loading')}</p></article>
    const title = source.match(/^#\s+(.+)/m)?.[1]?.replace(/[《》]/g, '') || path.split('/').slice(-2)[0]
    return <article className="example-tile" key={path}><small>{t('exampleSource')}</small><h4>{title}</h4><details><summary>{t('readSource')}</summary><pre className="example-source">{source}</pre></details><button className="lf-action" disabled={busy} onClick={() => void create(title, source)}>{busy ? t('creatingExample') : t('createExample')}</button></article>
  })}</div></>
}
