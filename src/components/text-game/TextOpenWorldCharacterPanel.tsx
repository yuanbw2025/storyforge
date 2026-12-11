import { useTranslation as usePlayerViewLanguage } from "../../i18n"
import {getProjectCopy as getSfHelperCopy} from "../../i18n/project-copy-browser"
import { ProjectCopyMessage as SfProjectMessage3 } from "../../i18n/project-copy-react"
import { ProjectCopyMessage as SfProjectMessage2, useProjectCopy as useSfProjectCopy2 } from "../../i18n/project-copy-react"
import { ProjectCopyMessage as SfProjectMessage, useProjectCopy as useSfProjectCopy } from "../../i18n/project-copy-react"
import { Activity, BookOpen, HeartPulse, Shield, Sparkles, WandSparkles } from 'lucide-react'
import {
  projectTextOpenWorldPlayerCharacterV1,
  type TextOpenWorldPlayerCharacterProjectionV1,
} from '../../lib/open-world/player-character'
import type { TextOpenWorldSessionProjectionV1 } from '../../lib/types'

function portraitInitial(name: string): string {
  return Array.from(name.trim())[0] ?? getSfHelperCopy().text("/source_9e32fa2b4f94bff5fa697501")
}

function signed(value: number, displayValue: string): string {
  return value > 0 ? `+${displayValue}` : displayValue
}

function ResourceMeter(props: {
  resource: TextOpenWorldPlayerCharacterProjectionV1['resources']['health' | 'skillResource']
}) {
  const { resource } = props
  const hasCapacity = resource.maximum > 0
  return <div className="grid gap-2 rounded border border-border/70 bg-bg-base/70 p-3">
    <span className="flex items-center justify-between gap-3 text-xs">
      <strong>{resource.label}</strong>
      <b className="font-mono text-accent">{resource.current}/{resource.maximum}</b>
    </span>
    <progress
      aria-label={`${resource.label} ${resource.current}/${resource.maximum}`}
      className="h-2 w-full accent-accent"
      max={hasCapacity ? resource.maximum : 1}
      value={hasCapacity ? resource.current : 0}
    />
    {!hasCapacity && <small className="text-text-muted"><SfProjectMessage id="/source_65e99c23b641ef2586f97ee2" /></small>}
  </div>
}

export default function TextOpenWorldCharacterPanel(props: {
  projection: TextOpenWorldSessionProjectionV1
}) {
  const playerViewLocale = usePlayerViewLanguage().lang

  const sfProjectCopy2 = useSfProjectCopy2()

  const sfProjectCopy = useSfProjectCopy()

  // Deliberately recompute from the authoritative Projection on every render.
  // Restores may replace nested state without changing its outer object identity.
  const character = projectTextOpenWorldPlayerCharacterV1(props.projection, playerViewLocale)
  const { identity, progression, resources } = character
  const experiencePercent = progression.atMaximumLevel
    ? 100
    : Math.round(progression.progressRatio * 10_000) / 100

  return <section
    className="grid min-w-0 gap-4"
    data-testid="text-open-world-character-panel"
    data-open-world-ui-key="overlay.character"
    aria-label={sfProjectCopy.text("/source_aa2a1d54719314829fe586aa")}
  >
    <header
      className="grid min-w-0 grid-cols-[72px_minmax(0,1fr)] gap-4 rounded border border-accent/25 bg-gradient-to-br from-accent/10 via-bg-surface to-bg-surface p-4 sm:grid-cols-[88px_minmax(0,1fr)] sm:p-5"
      data-testid="text-open-world-character-identity"
    >
      <span
        role="img"
        aria-label={sfProjectCopy2.text("/source_d235dad3f05b556160b9dc0e", {p0: (`${(identity.name)}`)})}
        className="grid h-[72px] w-[72px] place-items-center rounded-xl border border-accent/35 bg-bg-base font-serif text-3xl text-accent sm:h-[88px] sm:w-[88px]"
        data-testid="text-open-world-character-portrait-placeholder"
      >
        {portraitInitial(identity.name)}
      </span>
      <div className="min-w-0 self-center">
        <small className="font-mono text-[8px] tracking-[0.16em] text-accent"><SfProjectMessage id="/source_fbb48fdbcca1a7e8d4f8514c" /></small>
        <div className="mt-1 flex min-w-0 flex-wrap items-baseline gap-x-3 gap-y-1">
          <h1 className="min-w-0 break-words font-serif text-2xl font-medium text-text-primary sm:text-3xl">
            {identity.name}
          </h1>
          <span className="rounded-full border border-border px-2 py-1 text-[9px] text-text-muted"><SfProjectMessage id="/source_07833c169abe6d450878748c" params={{p0: (progression.level), p1: (identity.pronouns ? ` · ${identity.pronouns}` : '')}} /></span>
        </div>
        <p className="mt-2 break-words text-xs leading-6 text-text-muted">
          {identity.background || <SfProjectMessage2 id="/source_54dd22fe2a4ab4891042c711" />}
        </p>
      </div>
      <div className="col-span-2 grid gap-2 border-t border-border/70 pt-4 sm:grid-cols-2">
        <p className="m-0 min-w-0 break-words text-xs leading-5">
          <strong className="text-accent"><SfProjectMessage id="/source_ef18fd6c52496f221b37a117" /></strong>{identity.shortGoal || <SfProjectMessage3 id="/source_dec7afbcda4627440b354739" />}
        </p>
        <p className="m-0 min-w-0 break-words text-xs leading-5">
          <strong className="text-accent"><SfProjectMessage id="/source_2194d4af63b88ed7185106db" /></strong>{identity.longGoal || <SfProjectMessage3 id="/source_dec7afbcda4627440b354739" />}
        </p>
        {(identity.appearance || identity.personality || identity.publicKnowledge) && <details className="col-span-full text-[10px] text-text-muted">
          <summary className="cursor-pointer text-accent"><SfProjectMessage id="/source_ca1989c1ff3084a23a9acf99" /></summary>
          <div className="mt-2 grid gap-2 rounded bg-bg-base/70 p-3 sm:grid-cols-2">
            {identity.appearance && <p className="m-0 break-words"><strong><SfProjectMessage id="/source_92a4ba3ac1afeec632494079" /></strong>{identity.appearance}</p>}
            {identity.personality && <p className="m-0 break-words"><strong><SfProjectMessage id="/source_355ffd3bd071cd9eebb4a94b" /></strong>{identity.personality}</p>}
            {identity.publicKnowledge && <p className="m-0 break-words sm:col-span-2"><strong><SfProjectMessage id="/source_5def90056e739b4a7c5a25ee" /></strong>{identity.publicKnowledge}</p>}
          </div>
        </details>}
      </div>
    </header>

    <div className="grid min-w-0 gap-4 lg:grid-cols-2">
      <article
        className="rounded border border-border bg-bg-surface p-4"
        data-testid="text-open-world-character-progression"
      >
        <div className="flex items-center gap-2 text-sm font-semibold"><SfProjectMessage id="/source_3a7689332822866a48156068" params={{p0: (<Sparkles className="h-4 w-4 text-accent" aria-hidden="true" />)}} /></div>
        <div className="mt-4 grid gap-2" data-testid="text-open-world-character-experience">
          <span className="flex flex-wrap items-baseline justify-between gap-2 text-xs">
            <strong><SfProjectMessage id="/source_5c790c6817286159215b097c" params={{p0: (progression.level), p1: (progression.maximumLevel)}} /></strong>
            <span className="font-mono text-[10px] text-text-muted"><SfProjectMessage id="/source_70581a558a67abdecef9d125" params={{p0: (progression.experience)}} /></span>
          </span>
          <progress
            aria-label={sfProjectCopy2.text("/source_719b22299f9bd60305e5af0a", {p0: (`${(experiencePercent)}`)})}
            className="h-2 w-full accent-accent"
            max={100}
            value={experiencePercent}
          />
          <small className="text-text-muted">
            {progression.atMaximumLevel
              ? <SfProjectMessage2 id="/source_6d30fa5d465d295ced936ad9" params={{p0: (`${(progression.maximumLevel)}`)}} />
              : <SfProjectMessage2 id="/source_89e14d7dd44d6114f34f918a" params={{p0: (`${(progression.experienceIntoLevel)}`), p1: (`${(progression.experienceForNextLevel)}`)}} />}
          </small>
        </div>
      </article>

      <article
        className="rounded border border-border bg-bg-surface p-4"
        data-testid="text-open-world-character-resources"
      >
        <div className="flex items-center gap-2 text-sm font-semibold"><SfProjectMessage id="/source_188f3bd2179c8b1f6c678db0" params={{p0: (<HeartPulse className="h-4 w-4 text-accent" aria-hidden="true" />)}} /></div>
        <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-1 xl:grid-cols-2">
          <ResourceMeter resource={resources.health} />
          <ResourceMeter resource={resources.skillResource} />
        </div>
      </article>
    </div>

    <div className="grid min-w-0 gap-4 xl:grid-cols-[minmax(0,0.8fr)_minmax(0,1.2fr)]">
      <article
        className="rounded border border-border bg-bg-surface p-4"
        data-testid="text-open-world-character-attributes"
      >
        <div className="flex items-center gap-2 text-sm font-semibold"><SfProjectMessage id="/source_acde13316cdb571ec5d44ed9" params={{p0: (<Activity className="h-4 w-4 text-accent" aria-hidden="true" />)}} /></div>
        <p className="mt-1 text-[10px] text-text-muted"><SfProjectMessage id="/source_b32e132c5107b8cf0263f015" /></p>
        <div className="mt-3 grid gap-2 sm:grid-cols-3 xl:grid-cols-1 2xl:grid-cols-3">
          {character.attributes.map(attribute => <section
            key={attribute.semantic}
            className="rounded border border-border/70 bg-bg-base/70 p-3"
          >
            <span className="flex items-baseline justify-between gap-2">
              <strong className="text-xs">{attribute.label}</strong>
              <b className="font-mono text-lg text-accent">{attribute.value}</b>
            </span>
            <small className="mt-1 block text-text-muted"><SfProjectMessage id="/source_b05c99784fde0a7ce0158ce9" params={{p0: (attribute.initialValue), p1: (attribute.levelGrowth)}} /></small>
          </section>)}
        </div>
      </article>

      <article
        className="rounded border border-border bg-bg-surface p-4"
        data-testid="text-open-world-character-derived-stats"
      >
        <div className="flex items-center gap-2 text-sm font-semibold"><SfProjectMessage id="/source_4f3e0eebb6d84bb7b749c4ff" params={{p0: (<Shield className="h-4 w-4 text-accent" aria-hidden="true" />)}} /></div>
        <div className="mt-3 grid gap-2 sm:grid-cols-2 2xl:grid-cols-3">
          {character.derivedStats.map(stat => <details
            key={stat.semantic}
            className="min-w-0 rounded border border-border/70 bg-bg-base/70 p-3"
            data-testid="text-open-world-character-stat-breakdown"
          >
            <summary className="cursor-pointer list-none">
              <span className="flex items-baseline justify-between gap-2">
                <strong className="text-xs">{stat.label}</strong>
                <b className="font-mono text-base text-accent">{stat.displayValue}</b>
              </span>
              <small className="mt-1 block text-text-muted"><SfProjectMessage id="/source_2104fecdfd525487125c4f82" /></small>
            </summary>
            <ul className="mt-3 grid gap-1 border-t border-border/70 pt-2 text-[10px] text-text-muted">
              {stat.sources.map((source, index) => <li
                key={`${source.kind}:${source.label}:${index}`}
                className="flex min-w-0 justify-between gap-2"
              >
                <span className="min-w-0 break-words">{source.label}</span>
                <strong className="shrink-0 font-mono text-text-primary">{signed(source.value, source.displayValue)}</strong>
              </li>)}
            </ul>
          </details>)}
        </div>
      </article>
    </div>

    <article
      className="rounded border border-border bg-bg-surface p-4"
      data-testid="text-open-world-character-skills"
      data-open-world-ui-key="overlay.skills"
    >
      <div className="flex items-center gap-2 text-sm font-semibold"><SfProjectMessage id="/source_c1edfa4f52773259696626e7" params={{p0: (<WandSparkles className="h-4 w-4 text-accent" aria-hidden="true" />)}} /></div>
      <p className="mt-1 text-[10px] text-text-muted">
        <SfProjectMessage id="/source_76862febc133ae433bb7ef59" /></p>
      <div className="mt-3 grid min-w-0 gap-3 lg:grid-cols-2">
        {character.skills.map((skill, index) => <section
          key={`${skill.title}:${index}`}
          className="grid min-w-0 gap-2 rounded border border-border/70 bg-bg-base/70 p-3"
          data-skill-state={skill.learned ? 'learned' : 'locked'}
        >
          <header className="flex min-w-0 flex-wrap items-start justify-between gap-2">
            <div className="min-w-0">
              <strong className="break-words text-sm">{skill.title}</strong>
              <small className="mt-1 block text-text-muted">{skill.activationLabel} · {skill.kindLabel} · {skill.targetLabel}</small>
            </div>
            <span className={skill.learned
              ? 'rounded-full bg-accent/15 px-2 py-1 text-[9px] text-accent'
              : 'rounded-full bg-bg-elevated px-2 py-1 text-[9px] text-text-muted'}>
              {skill.stateLabel}
            </span>
          </header>
          <p className="m-0 break-words text-xs leading-5 text-text-muted">{skill.description}</p>
          {!!skill.tags.length && <div className="flex flex-wrap gap-1" aria-label={sfProjectCopy.text("/source_72a78e7f82ba271f36c130fb")}>
            {skill.tags.map(tag => <span key={tag} className="rounded border border-border px-2 py-0.5 text-[8px] text-text-muted">{tag}</span>)}
          </div>}
          <dl className="grid grid-cols-2 gap-x-3 gap-y-1 text-[10px]">
            <div><dt className="inline text-text-muted"><SfProjectMessage id="/source_86344fd28ab4ea2d54c4932f" /></dt><dd className="inline">{skill.availabilityLabel}</dd></div>
            <div><dt className="inline text-text-muted"><SfProjectMessage id="/source_409b2c7954c3f2654b989afc" /></dt><dd className="inline">{skill.resourceCost ? <SfProjectMessage2 id="/source_f37d32b303e8a8b193b59f70" params={{p0: (`${(skill.resourceCost)}`)}} /> : <SfProjectMessage3 id="/source_030b6e817d46a1f57ec1c1aa" />}</dd></div>
            <div><dt className="inline text-text-muted"><SfProjectMessage id="/source_47e218e0ad79cc0e308c79f3" /></dt><dd className="inline">{skill.cooldownTurns ? <SfProjectMessage2 id="/source_38a229be9d2e4b309492afc4" params={{p0: (`${(skill.cooldownTurns)}`)}} /> : <SfProjectMessage3 id="/source_030b6e817d46a1f57ec1c1aa" />}</dd></div>
            {skill.learned && skill.activation === 'active' && <div>
              <dt className="inline text-text-muted"><SfProjectMessage id="/source_fca2731847feaa8238780905" /></dt>
              <dd className="inline">{skill.cooldownRemainingTurns ? <SfProjectMessage2 id="/source_8cf18fb05613a9e07511f67a" params={{p0: (`${(skill.cooldownRemainingTurns)}`)}} /> : <SfProjectMessage2 id="/source_d79b1d0e5c61745ba89a882e" />}</dd>
            </div>}
            {skill.scalingAttributeLabel && <div className="col-span-2"><dt className="inline text-text-muted"><SfProjectMessage id="/source_2da8668593278d13f215722c" /></dt><dd className="inline">{skill.scalingAttributeLabel}</dd></div>}
          </dl>
          {!!skill.unavailableReasons.length && <p className="m-0 rounded border border-warning/25 bg-warning/5 px-2 py-1 text-[9px] text-warning">
            {skill.unavailableReasons.join('；')}
          </p>}
          <div className="border-t border-border/70 pt-2">
            <small className="text-text-muted"><SfProjectMessage id="/source_c23985b2d3bd44b434d7690a" /></small>
            <ul className="mt-1 grid gap-1 text-[10px]">
              {skill.acquisition.map((source, sourceIndex) => <li key={`${source.kind}:${sourceIndex}`}>· {source.label}</li>)}
            </ul>
          </div>
        </section>)}
        {!character.skills.length && <p className="text-xs text-text-muted"><SfProjectMessage id="/source_57066784fe04ac2280b4487d" /></p>}
      </div>
    </article>

    <article
      className="rounded border border-border bg-bg-surface p-4"
      data-testid="text-open-world-character-statuses"
    >
      <div className="flex items-center gap-2 text-sm font-semibold"><SfProjectMessage id="/source_5f9d22e5b0ab915bd57d9ae8" params={{p0: (<BookOpen className="h-4 w-4 text-accent" aria-hidden="true" />)}} /></div>
      <div className="mt-3 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
        {character.statuses.map((status, index) => <section
          key={`${status.title}:${index}`}
          className="rounded border border-border/70 bg-bg-base/70 p-3"
        >
          <span className="flex flex-wrap items-center justify-between gap-2">
            <strong className="text-xs">{status.title}</strong>
            <small className="rounded-full border border-border px-2 py-0.5 text-[8px] text-accent">{status.polarityLabel}</small>
          </span>
          <p className="mt-2 break-words text-[10px] leading-5 text-text-muted">{status.description}</p>
        </section>)}
        {!character.statuses.length && <p className="text-xs text-text-muted"><SfProjectMessage id="/source_61841766f588be7f58ff54b9" /></p>}
      </div>
    </article>
  </section>
}
