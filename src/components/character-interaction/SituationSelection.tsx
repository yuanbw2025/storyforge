import { productProductionText } from '../../i18n/product-production'
import { chatOpeningCheckLabels } from '../../i18n/chat-creation-labels'
import {getProjectCopy as getSfHelperCopy} from "../../i18n/project-copy-browser"
import {useTranslation as useSfHelperLocale} from "../../i18n"
import { ProjectCopyError as SfProjectCopyError } from "../../i18n/project-copy-value"
import { ProjectCopyMessage as SfProjectMessage3 } from "../../i18n/project-copy-react"
import { ProjectCopyMessage as SfProjectMessage2 } from "../../i18n/project-copy-react"
import { ProjectCopyMessage as SfProjectMessage } from "../../i18n/project-copy-react"
import {CHAT_OPENING_REVIEW_KEY, readChatOpeningReviewV1, minimumChatOpeningReviewVersionV1} from '../../lib/character-interaction/situation-production-review'
import {parseProductProductionPlanV3} from '../../lib/product-production/plan'
import {useMemo} from 'react'
import type {ProductProductionReviewArtifactV1} from '../../lib/product-production/service'
import {parseChatSituationCandidatesV1, type ChatNarrativeProductionSourceV1} from '../../lib/character-interaction/narrative-production'

/** Author-facing comparison. Hidden facts are deliberately available here,
 * before publication; the player receives only their filtered runtime view. */
export default function SituationSelection({artifacts, disabled, onSelect, planJson}: {
  artifacts: ProductProductionReviewArtifactV1[]; disabled: boolean; planJson?: string
  onSelect: (selection: {candidatesHash: string; sourceHash: string; selectedOptionKey: string}) => void
}) {
  const { lang } = useSfHelperLocale()
  const checkLabels = chatOpeningCheckLabels(lang)

  const parsed = useMemo(() => {
    try {
      const source = artifacts.find(a => a.artifactKey === 'design.game')
      const candidates = artifacts.find(a => a.artifactKey === 'content.chat-candidates')
      if (!source || !candidates) throw new SfProjectCopyError("/source_30fe05ac5a39865aae669a53", '情境候选尚未加载完整，请重新打开制作页。')
      const content = source.payload as ChatNarrativeProductionSourceV1
      const parsedCandidates = parseChatSituationCandidatesV1(candidates.payload, content)
      const authorTask = planJson ? parseProductProductionPlanV3(planJson).tasks.find(t => t.taskKey === 'content.chat-author-gate') : null
      const minimumVersion = minimumChatOpeningReviewVersionV1(authorTask?.acceptanceGateIds ?? [])
      const required = minimumVersion > 1 || !!authorTask?.inputArtifactKeys.includes(CHAT_OPENING_REVIEW_KEY)
      const reports = artifacts.filter(a => a.artifactKey === CHAT_OPENING_REVIEW_KEY)
      if (reports.length > 1 || required && reports.length !== 1) throw new SfProjectCopyError("/source_ff43b4a20c39ddb977014b49", '开场叙事审查尚未完整加载，请重新打开制作页。')
      const review = reports.length ? readChatOpeningReviewV1(reports[0].payload, {source: content, candidates: parsedCandidates, sourceHash: source.contentHash, candidatesHash: candidates.contentHash}) : null
      if (review && review.version < minimumVersion) throw new SfProjectCopyError("/source_f0454b17695219efb1ae3613", '当前开场需要带行动与背景依据的新审查，请完成制作后再选择。')
      return {source, candidates, content, options: parsedCandidates.options, review, error: null}
    } catch (e) {return {error: e instanceof Error ? e.message : String(e)}}
  }, [artifacts, planJson])
  if (parsed.error || !parsed.options) return <p role="alert" className="mt-3 text-xs text-error">{parsed.error}</p>
  const name = (key: string) => key === 'player' ? parsed.content.settings.narrative.personaName : parsed.content.participants.find(p => p.participantKey === key)?.name ?? key
  return <section className="mt-3 rounded border border-accent/40 bg-accent/5 p-4 text-xs" data-testid="chat-situation-selection">
    <h3 className="font-semibold"><SfProjectMessage id="/source_50acddcee5f35e9b1c24a86e" /></h3>
    <p className="mt-2 text-text-muted"><SfProjectMessage id="/source_e199628a304ae6a8d9c32698" /></p>
    <p className="mt-2 text-text-muted">{parsed.review ? <SfProjectMessage2 id="/source_3609683fedd9960cb1ec8d8d" /> : <SfProjectMessage2 id="/source_10593b18bac867cad04544f8" />}</p>
    <div className="mt-3 grid gap-3 md:grid-cols-2 xl:grid-cols-3">{parsed.options.map(option => {const review = parsed.review?.options.find(row => row.optionKey === option.optionKey); return <article key={option.optionKey} className="rounded border border-border bg-bg-base p-3">
      <h4 className="font-semibold">{option.title}</h4><p className="mt-2">{option.pitch}</p>
      <p className="mt-2 text-text-muted">{option.situation.location} · {option.situation.timeLabel}</p>
      <ul className="mt-3 space-y-2">{option.situation.goals.map(goal => <li key={goal.goalKey}><SfProjectMessage id="/source_9924437a818b592344343ca7" params={{p0: (<strong>{name(goal.actorKey)}</strong>), p1: (goal.desire), p2: (goal.concern), p3: (goal.boundary)}} /></li>)}</ul>
      <ul className="mt-3 space-y-1">{option.situation.threads.map(thread => <li key={thread.threadKey}>{thread.question}<span className="block text-text-muted"><SfProjectMessage id="/source_e7d2738a1858606fe4772084" params={{p0: (thread.closureSignals.join('；'))}} /></span></li>)}</ul>
      {review?.agency && <div className="mt-3 rounded border border-border p-2" data-testid="chat-opening-agency"><p className="font-medium"><SfProjectMessage id="/source_73338fe506069ce531119f10" params={{p0: (name(review.agency.actorKey)), p1: (review.agency.mode === 'wait' ? getSfHelperCopy().text("/source_4e419c234397a11ae8ecbf78") : getSfHelperCopy().text("/source_96ae237f84623eaf559eb32f"))}} /></p><p className="mt-1">{option.situation.possibilities[review.agency.possibilityIndex].text}</p><p className="mt-1"><SfProjectMessage id="/source_71bda6b3316297cd72fcf953" params={{p0: (review.agency.expectedChange)}} /></p><p className="mt-1 text-text-muted"><SfProjectMessage id="/source_1b5294f1eef1d800116873ae" params={{p0: (review.agency.unresolved)}} /></p></div>}
      {review?.development && <div className="mt-3 rounded border border-border p-2" data-testid="chat-opening-development"><p className="font-medium"><SfProjectMessage id="/source_c19455549f92311435c0942d" /></p><p className="mt-1">{option.situation.possibilities[review.development.possibilityIndex].text}</p><p className="mt-1">{review.development.expectedChange}</p><p className="mt-1 text-text-muted"><SfProjectMessage id="/source_eaeaa108e03f7e747f49ed09" params={{p0: (review.development.unresolved)}} /></p></div>}
      {parsed.review && <div className="mt-3 space-y-2" data-testid="chat-opening-review">{parsed.review.options.find(row => row.optionKey === option.optionKey)!.checks.map(check => <details key={check.check} className={check.passed ? 'text-text-muted' : 'text-error'}><summary>{check.passed ? <SfProjectMessage3 id="/source_636e01e0493f5a9244c19d01" /> : <SfProjectMessage2 id="/source_aa5d43168e37415df41d0376" />}{productProductionText(lang, 'labelSeparator')}{checkLabels[check.check]}</summary><p className="mt-1">{check.reason}</p>{check.evidence.map((evidence, i) => <blockquote className="mt-1 border-l border-border pl-2" key={i}>{evidence.quote}</blockquote>)}</details>)}</div>}
      <details className="mt-3"><summary className="cursor-pointer"><SfProjectMessage id="/source_ef15a47b306089aef5bd55d4" /></summary>
        <ul className="mt-2 space-y-2">{option.situation.facts.map(fact => <li key={fact.factKey}>{fact.text}<span className="block text-text-muted"><SfProjectMessage id="/source_69a1ed44ef7f7f581e6e65a7" params={{p0: (fact.audienceKeys.length ? fact.audienceKeys.map(name).join(productProductionText(lang, 'listSeparator')) : getSfHelperCopy().text("/source_945f825957ae8a5052c74fa7"))}} /></span>{fact.discovery && <div className="mt-1 rounded border border-border p-2" data-testid="chat-discovery-rule"><p><SfProjectMessage id="/source_91108180e2e75ac31eef7250" params={{p0: (fact.discovery.actorKeys.map(name).join(productProductionText(lang, 'listSeparator')))}} /></p><p><SfProjectMessage id="/source_539bb9790c68a8837e9a71b1" params={{p0: (fact.discovery.condition)}} /></p><p className="text-text-muted"><SfProjectMessage id="/source_45c1a5abe67974296a8938b4" params={{p0: (fact.discovery.prerequisiteFactKeys.map(key => option.situation.facts.find(f => f.factKey === key)?.text ?? key).join('；'))}} /></p><p className="text-text-muted"><SfProjectMessage id="/source_7dd6722400e85b5e7baaf086" /></p></div>}</li>)}</ul>
        {option.situation.beliefs.map(b => <p className="mt-2" key={b.beliefKey}><SfProjectMessage id="/source_9429b84a1e4278bc426493f9" params={{p0: (name(b.actorKey)), p1: (b.text)}} /></p>)}
        {option.situation.possibilities.map((p, i) => <p className="mt-2 text-text-muted" key={`${p.actorKey}-${i}`}><SfProjectMessage id="/source_9266fa65ffa6c7bfbeb667b8" params={{p0: (name(p.actorKey)), p1: (p.text)}} /></p>)}
      </details>
      <button className="mt-4 rounded bg-accent px-3 py-2 text-white disabled:opacity-40" disabled={disabled || !!parsed.review?.options.find(row => row.optionKey === option.optionKey)?.checks.some(check => !check.passed)} onClick={() => onSelect({candidatesHash: parsed.candidates.contentHash, sourceHash: parsed.source.contentHash, selectedOptionKey: option.optionKey})}><SfProjectMessage id="/source_9012447e63deaef3f2fbf670" params={{p0: (option.title)}} /></button>
    </article>})}</div>
  </section>
}
