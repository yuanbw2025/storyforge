import { editorUiTextV1 } from '../../i18n/editor-ui'
import { useLayoutEffect, useRef, useState } from 'react'
import { useTranslation } from '../../i18n'
import { ShortNovelMessageErrorV1, shortNovelTranslatorV1, shortNovelOwnedLabelV1 } from '../../i18n/short-novel'
import type { ShortNovelArtifactKindV1 } from '../../lib/short-novel/prompts'

type Field = [string, string, 'text' | 'area' | 'list' | 'number' | 'pov' | 'tense']
const brief: Field[] = [['premise','故事前提','area'],['coreChange','核心变化','area'],['dominantEmotion','主导情绪','text'],['pointOfView','叙事视角','pov'],['tense','叙事时态','tense'],['audience','目标读者','text'],['storyPromise','阅读承诺','area'],['mustKeep','必须保留（每行一项）','list'],['forbidden','避免内容（每行一项）','list'],['targetWordCount','目标字数','number'],['chapterCount','章节数量','number']]
const design: Field[] = [['protagonist','主人公','area'],['desire','主人公的欲望','area'],['pressure','开场压力','area'],['escalation','逐次升级（每行一项）','list'],['irreversibleTurn','不可逆转折','area'],['climaxChoice','高潮选择','area'],['endingImage','结尾画面','area'],['aftertaste','余韵','area'],['thematicQuestion','主题问题','area']]
const plan: Field[] = [['title','章节标题','text'],['purpose','叙事目标','area'],['viewpoint','本章视角','text'],['openingPressure','开场压力','area'],['conflict','本章冲突','area'],['turn','本章转折','area'],['exitState','离场状态','area'],['targetWordCount','字数预算','number']]
interface FieldIssue {
  field: string
  chapter?: number
  error: ShortNovelMessageErrorV1
}

// Match the registered parser's structured diagnostics, never the translated text.
// Other failures (including stale edits and invalid JSON) keep their original alert.
export function shortFieldIssue(stage: string, error: unknown): FieldIssue | undefined {
  if (!(error instanceof ShortNovelMessageErrorV1)) return
  const path = String(error.params?.p0 ?? '')
  if (stage === 'plan' && error.key === 'contract_parseShortNovelChapterPlanV1_3e2dc5' && /^[1-8]$/.test(path)) {
    return { field: 'targetWordCount', chapter: Number(path) - 1, error }
  }
  if (error.key !== 'contract_text_d51326' && error.key !== 'contract_strings_cc5e64') return
  const match = /^(Brief|StoryDesign|Review|ChapterPlan\[([0-7])\])\.([a-zA-Z]+)$/.exec(path)
  if (!match) return
  const [, owner, chapter, field] = match
  if (stage === 'plan' && chapter != null && plan.some(([key]) => key === field)) {
    return { field, chapter: Number(chapter), error }
  }
  if ((stage === 'brief' && owner === 'Brief' && brief.some(([key]) => key === field)) ||
      (stage === 'design' && owner === 'StoryDesign' && design.some(([key]) => key === field)) ||
      (stage === 'review' && owner === 'Review' && ['summary', 'strengths'].includes(field))) {
    return { field, error }
  }
}

function FieldAlert({ issue, label }: { issue: FieldIssue; label: string }) {
  const { lang } = useTranslation()
  const ref = useRef<HTMLElement>(null)
  useLayoutEffect(() => {
    ref.current?.closest('label')?.scrollIntoView({ block: 'center', inline: 'nearest' })
  }, [issue])
  const error = issue.field === 'targetWordCount' ? issue.error :
    new ShortNovelMessageErrorV1(issue.error.key, { p0: label })
  const message = error.key === 'contract_text_d51326'
    ? editorUiTextV1(lang, 'androidNovelField', { p0: label }) : error.formatNative(lang).replace(/^\[short-novel\]\s*/, '')
  return <small ref={ref} className="an-field-alert" role="alert">{message}</small>
}

function Fields({ fields, value, change, issue, prefix = '' }: { issue?: FieldIssue; fields: Field[]; value: Record<string, unknown>; change: (value: Record<string, unknown>) => void; prefix?: string }) {
  const { lang } = useTranslation()
  const labelText = (source: string) => shortNovelOwnedLabelV1(lang, source)
  return <div className="short-fields">{fields.map(([key,label,type]) => <label key={key} data-short-field={key} className={['area','list'].includes(type) ? 'wide' : ''}><span>{labelText(label)}</span>{issue?.field === key && <FieldAlert issue={issue} label={labelText(label)} />}{type === 'pov' || type === 'tense' ? <select aria-invalid={issue?.field === key || undefined} aria-label={prefix+labelText(label)} value={String(value[key] ?? '')} onChange={event => change({...value,[key]:event.target.value})}>{(type === 'pov' ? [['first-person','第一人称'],['third-limited','第三人称限知'],['third-omniscient','第三人称全知']] : [['past','过去时'],['present','现在时']]).map(([id,text]) => <option key={id} value={id}>{labelText(text)}</option>)}</select> : type === 'area' || type === 'list' ? <textarea aria-invalid={issue?.field === key || undefined} aria-label={prefix+labelText(label)} rows={3} value={type === 'list' ? (Array.isArray(value[key]) ? (value[key] as string[]).join('\n') : '') : String(value[key] ?? '')} onChange={event => change({...value,[key]:type === 'list' ? event.target.value.split('\n') : event.target.value})} onBlur={() => { if(type === 'list') change({...value,[key]:(value[key] as string[] ?? []).map(item=>item.trim()).filter(Boolean)}) }}/> : <input aria-invalid={issue?.field === key || undefined} aria-label={prefix+labelText(label)} type={type === 'number' ? 'number' : 'text'} value={String(value[key] ?? '')} onChange={event => change({...value,[key]:type === 'number' ? Number(event.target.value) : event.target.value})}/>}</label>)}</div>
}

function ChapterCards({ cards, change, issue }: {
  issue?: FieldIssue
  cards: Record<string, unknown>[]
  change: (cards: Record<string, unknown>[]) => void
}) {
  const { lang } = useTranslation(), t = shortNovelTranslatorV1(lang)
  const [page, setPage] = useState(0)
  const nav = useRef<HTMLElement>(null)
  useLayoutEffect(() => {
    if (issue?.chapter == null) return
    setPage(issue.chapter)
    nav.current?.children[issue.chapter]?.scrollIntoView({ block: 'nearest', inline: 'nearest' })
  }, [issue])
  const index = Math.min(page, cards.length - 1)
  const card = cards[index]
  if (!card) return <p role="alert">{t('orderedCards')}</p>
  const title = t('chapterNumber', { number: index + 1 })
  return <div className="short-card-list an-plan">
    <nav ref={nav} aria-label={t('chapterSelectionAria')}>
      {cards.map((row, i) => <button type="button" key={i}
        aria-current={i === index ? 'step' : undefined}
        aria-label={t('chapterNumber', { number: i + 1 }) + ' ' + String(row.title ?? '')}
        onClick={e => {
          setPage(i)
          e.currentTarget.scrollIntoView({ block: 'nearest', inline: 'nearest' })
          const scroll = nav.current?.closest('.lf-content')
          if (scroll && nav.current) scroll.scrollTop += nav.current.parentElement!.getBoundingClientRect().top - scroll.getBoundingClientRect().top
        }}>{i + 1}</button>)}
    </nav>
    <section className="short-chapter-card" key={index}>
      <h4>{title} <small>{index + 1} / {cards.length}</small></h4>
      <Fields fields={plan} value={card} issue={issue?.chapter === index ? issue : undefined} prefix={t('chapterPrefix', { number: index + 1 })}
        change={next => change(cards.map((item, i) => i === index ? next : item))} />
    </section>
  </div>
}

export default function ShortNovelFields({ kind, text, onChange, issue, chapters }: { chapters?: readonly { stableKey: string; title: string }[]; issue?: FieldIssue; kind: ShortNovelArtifactKindV1; text: string; onChange: (text:string)=>void }) {
  const { lang } = useTranslation(), t = shortNovelTranslatorV1(lang)
  let value: any
  try { value = JSON.parse(text) } catch { return <label>{t('formatNeedsRepair')}<textarea aria-label={t('formatRepairAria')} value={text} onChange={event=>onChange(event.target.value)}/></label> }
  if (!value || typeof value !== 'object') return <p role="alert">{t('formatInvalid')}</p>
  if ((kind === 'scene-plan' && (!Array.isArray(value) || value.some((item:unknown)=>!item || typeof item !== 'object'))) || (kind === 'continuity-review' && (!Array.isArray(value.issues) || value.issues.some((item:unknown)=>!item || typeof item !== 'object')))) return <label>{t('formatNeedsRepair')}<textarea aria-label={t('formatRepairAria')} value={text} onChange={event=>onChange(event.target.value)}/></label>
  const change = (next: unknown) => onChange(JSON.stringify(next, null, 2))
  if (kind === 'brief' || kind === 'story-design') return <Fields issue={issue} fields={kind === 'brief' ? brief : design} value={value} change={change}/>
  if (import.meta.env.MODE === 'android' && kind === 'scene-plan' && Array.isArray(value)) {
    return <ChapterCards cards={value} change={change} issue={issue} />
  }
  if (kind === 'scene-plan') return Array.isArray(value) ? <div className="short-card-list">{value.map((card,index)=><section className="short-chapter-card" key={card.stableKey ?? index}><h4>{t('chapterNumber', { number: index+1 })}</h4><Fields fields={plan} value={card} prefix={t('chapterPrefix', { number: index+1 })} change={next=>change(value.map((item:any,i:number)=>i===index?next:item))}/></section>)}</div> : <p role="alert">{t('orderedCards')}</p>
  if (kind === 'chapter-draft' || kind === 'targeted-rewrite') return <><p>{t('target')}{chapters?.find(item => item.stableKey === value.chapterKey)?.title || value.chapterKey} · {kind === 'targeted-rewrite' ? t('rewriteScope') : t('writeOnlyChapter')}</p><Fields fields={[['title','候选章节标题','text'],['content','候选正文','area']]} value={value} change={change}/></>
  return <><Fields issue={issue} fields={[['summary','审校结论','area'],['strengths','优点（每行一项）','list']]} value={value} change={change}/><div className="short-card-list">{(value.issues ?? []).map((issue:any,index:number)=><section className="short-chapter-card" key={issue.stableKey}><h4>{t('issueNumber', { number: index+1 })}</h4><label>{t('severity')}<select aria-label={t('issueSeverityAria', { number: index+1 })} value={issue.severity} onChange={event=>change({...value,issues:value.issues.map((item:any,i:number)=>i===index?{...item,severity:event.target.value}:item)})}>{[['critical','阻塞'],['major','重要'],['minor','一般']].map(([id,label])=><option key={id} value={id}>{shortNovelOwnedLabelV1(lang, label)}</option>)}</select></label><Fields fields={[['chapterKeys','关联章节（每行一个，如 chapter-1）','list'],['evidence','原文证据（含带引号的短引文）','area'],['problem','问题描述','area'],['suggestion','修改建议','area']]} value={issue} prefix={t('issuePrefix', { number: index+1 })} change={next=>change({...value,issues:value.issues.map((item:any,i:number)=>i===index?next:item)})}/><button onClick={()=>change({...value,issues:value.issues.filter((_:unknown,i:number)=>i!==index)})}>{t('removeIssue')}</button></section>)}</div><button onClick={()=>change({...value,issues:[...(value.issues??[]),{stableKey:crypto.randomUUID(),severity:'major',category:'continuity',chapterKeys:['chapter-1'],evidence:'',problem:'',suggestion:'',status:'open'}]})}>{t('addIssue')}</button></>
}
