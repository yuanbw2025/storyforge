import {getProjectCopy as getSfHelperCopy} from "../../i18n/project-copy-browser"
import { useProjectCopy as useSfDisplayCopy } from "../../i18n/project-copy-react"
import { ProjectCopyMessage as SfProjectMessage } from "../../i18n/project-copy-react"
import { Store, UserRound } from 'lucide-react'
import { projectTextOpenWorldActorsV1 } from '../../lib/open-world/actors'
import { parseTextOpenWorldModulesV1 } from '../../lib/open-world/modules'
import type { TextOpenWorldEffectStateV1, TextOpenWorldRuntimePackageV1 } from '../../lib/types'
import type { TextOpenWorldPlayerMediaVisualV1 } from '../../lib/open-world/player-media'





export default function TextOpenWorldActorsPanel(props: {
  runtimePackage: TextOpenWorldRuntimePackageV1
  state: TextOpenWorldEffectStateV1
  attitudeByActorKey: Record<string, 'bad' | 'neutral' | 'good'>
  portraitByActorKey?: Readonly<Record<string, TextOpenWorldPlayerMediaVisualV1>>
}) {
 const sfDisplayCopy=useSfDisplayCopy()
const TIER_LABELS = {
  mainline: sfDisplayCopy.text("/source_ed7a61439f0a9edcf5d91b17"),
  significant: sfDisplayCopy.text("/source_b3675a134f870e0744ec90cf"),
  resident: sfDisplayCopy.text("/source_1b8dde6fdbabedeb7b2e552d"),
  transient: sfDisplayCopy.text("/source_0c9054e78547a33228697dcd"),
} as const
const ATTITUDE_LABELS = { good: sfDisplayCopy.text("/source_b09958f8d9bd99ee9baafffb"), neutral: sfDisplayCopy.text('/source_5ad8a6ce49fc5e3ca14713c8'), bad: sfDisplayCopy.text("/source_f7e3b0481c82457c94e09649") } as const

  const modules = parseTextOpenWorldModulesV1(props.runtimePackage)
  const actors = projectTextOpenWorldActorsV1({
    runtimePackage: props.runtimePackage,
    state: props.state,
    attitudeByActorKey: props.attitudeByActorKey,
  })
  return <article className="rounded border border-border bg-bg-surface p-4" data-testid="text-open-world-current-actors">
    <div className="mb-2 flex items-center gap-2 text-sm font-semibold"><SfProjectMessage id="/source_22f5292d6ba9dfe835c4e94d" params={{p0: (<UserRound className="h-4 w-4 text-accent" />)}} /></div>
    <div className="space-y-2">{actors.map(actor => {
      const faction = actor.factionKey ? modules.actors.factions.find(item => item.key === actor.factionKey)?.title ?? actor.factionKey : getSfHelperCopy().text("/source_5ad8a6ce49fc5e3ca14713c8")
      const portrait = props.portraitByActorKey?.[actor.key]
      return <div key={actor.key} className="open-world-actor-card rounded bg-bg-base p-2 text-xs" data-actor-key={actor.key}>
        {portrait && <figure
          className="open-world-actor-portrait"
          data-media-slot={portrait.slotKey}
          data-media-fallback={!portrait.url ? 'true' : undefined}
        >
          {portrait.url
            ? <img src={portrait.url} alt={portrait.altText} data-asset-key={portrait.assetKey ?? undefined} />
            : <span aria-label={portrait.fallbackText}>{actor.name.slice(0, 1)}</span>}
        </figure>}
        <div className="open-world-actor-copy">
          <span className="flex flex-wrap items-center justify-between gap-2"><strong>{actor.name}</strong><small className="text-text-muted">{TIER_LABELS[actor.tier]}</small></span>
          <p className="mt-1 text-text-muted">{actor.activity} · {faction} · {ATTITUDE_LABELS[actor.attitude]}</p>
          <p className="mt-1 text-[10px] text-text-muted"><SfProjectMessage id="/source_f1b7d997c6e20705ed0a9e9e" params={{p0: (actor.greetingTone), p1: (actor.optionalInteractionPolicy === 'may-refuse' ? getSfHelperCopy().text("/source_8eaf970366c983f98f0c3669") : '')}} /></p>
          {actor.availableServices.map(service => <p key={service.key} className="mt-1 flex items-center gap-1 text-accent"><SfProjectMessage id="/source_ef9f710749c35c111a123da4" params={{p0: (<Store className="h-3 w-3" />), p1: (service.title)}} /></p>)}
        </div>
      </div>
    })}{!actors.length && <p className="text-xs text-text-muted"><SfProjectMessage id="/source_d5bbe18ddb0f16f3676e13a2" /></p>}</div>
  </article>
}
