import {getProjectCopy as getSfHelperCopy} from "../../i18n/project-copy-browser"
import { useProjectCopy as useSfAttributeCopy } from '../../i18n/project-copy-react'
import { ProjectCopyMessage as SfProjectMessage3 } from "../../i18n/project-copy-react"
import { ProjectCopyMessage as SfProjectMessage2 } from "../../i18n/project-copy-react"
import { ProjectCopyMessage as SfProjectMessage } from "../../i18n/project-copy-react"
import { MapPinned, Sparkles } from 'lucide-react'
import type {
  TextOpenWorldRuntimeQuestPackagingPresentationV1,
  TextOpenWorldRuntimeQuestPackagingSlotV1,
} from '../../lib/open-world/runtime-quest-packaging'
import type { TextOpenWorldRuntimeAIFailureV1 } from '../../lib/open-world/runtime-ai-error'
import TextOpenWorldRuntimeAIFailureNotice from './TextOpenWorldRuntimeAIFailureNotice'

export interface TextOpenWorldQuestPackagingPanelProps {
  slot: TextOpenWorldRuntimeQuestPackagingSlotV1
  presentation: TextOpenWorldRuntimeQuestPackagingPresentationV1 | null
  completed: boolean
  busy: boolean
  /** String is accepted only for restored/legacy callers and is never rendered verbatim. */
  issue: TextOpenWorldRuntimeAIFailureV1 | string | null
  onGenerate(questInstanceKey: string): void
}

export default function TextOpenWorldQuestPackagingPanel(
  props: TextOpenWorldQuestPackagingPanelProps,
) {
  const sfAttributeCopy = useSfAttributeCopy()

  const presentation = props.presentation?.questInstanceKey === props.slot.questInstanceKey
    && props.presentation.templateKey === props.slot.templateKey
    && props.presentation.regionKey === props.slot.regionKey
    ? props.presentation
    : null
  const canGenerate = props.slot.generation.available && !props.busy
  const governedFailure = props.issue && typeof props.issue !== 'string' ? props.issue : null
  return <section
    className="open-world-runtime-quest-packaging"
    data-testid="text-open-world-runtime-quest-packaging"
    data-packaging-state={props.busy ? 'generating' : presentation ? 'generated' : props.issue ? 'fallback' : 'ready'}
    aria-busy={props.busy || undefined}
  >
    <header>
      <span><MapPinned aria-hidden="true" /><strong><SfProjectMessage id="/source_ecd66a6e9ef24235f041e5bb" /></strong></span>
      <small><SfProjectMessage id="/source_478baea0f0409e45ada5dc94" /></small>
    </header>
    {presentation ? <div className="open-world-runtime-quest-packaging-copy">
      <small><SfProjectMessage id="/source_267286cb018e8aa267eae5b7" params={{p0: (props.slot.regionTitle)}} /></small>
      <h3>{presentation.title}</h3>
      <p>{presentation.summary}</p>
      <p>{presentation.introText}</p>
      <div>
        <strong><SfProjectMessage3 id="/source_86324b4b981de46fdc476313" /></strong>
        <p>{presentation.objectiveText}</p>
      </div>
      {props.completed && <div data-testid="text-open-world-runtime-quest-packaging-resolution">
        <strong><SfProjectMessage id="/source_65da2e7a7ab228f3960a5291" /></strong>
        <p>{presentation.resolutionText}</p>
      </div>}
      <small><SfProjectMessage id="/source_82922df20af21c594a915399" /></small>
    </div> : <p><SfProjectMessage id="/source_84f38b8689324eb3dcc9e5f3" params={{p0: (props.slot.fallback.source === 'frozen-release-variant' ? getSfHelperCopy().text("/source_145211e7ca2fc3730ff2b2f5") : getSfHelperCopy().text("/source_f7be575e96a22aeb25e47513"))}} /></p>}
    {governedFailure ? <TextOpenWorldRuntimeAIFailureNotice
      failure={governedFailure}
      busy={props.busy}
      retryLabel={sfAttributeCopy.text("/source_beec1f86bd1381818334a5dd")}
      onRetry={() => props.onGenerate(props.slot.questInstanceKey)}
    /> : props.issue ? <p role="status" className="open-world-runtime-quest-packaging-issue">
      <SfProjectMessage id="/source_23400c52afa61509c4c0e4be" /></p> : null}
    {!props.slot.generation.available && <p role="status" className="open-world-runtime-quest-packaging-issue">
      <SfProjectMessage id="/source_79e30e94437cc6db7c0cbab2" /></p>}
    {(!props.issue || typeof props.issue === 'string') && <button
      type="button"
      disabled={!canGenerate}
      onClick={() => props.onGenerate(props.slot.questInstanceKey)}
    >
      <Sparkles aria-hidden="true" />
      {props.busy ? <SfProjectMessage2 id="/source_1bc4557eb4e92354b27d0419" /> : presentation ? <SfProjectMessage2 id="/source_e4e6c11638d4e3cdad7e0b26" /> : props.issue ? <SfProjectMessage2 id="/source_4b21b67c69da87ffb5f924f2" /> : <SfProjectMessage2 id="/source_06afbfed69793c36602ee379" />}
    </button>}
  </section>
}
