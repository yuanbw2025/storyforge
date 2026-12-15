import { getProjectCopy as getSfNativeCaptionCopy } from "../../i18n/project-copy-browser"
import {getProjectCopy as getSfHelperCopy} from "../../i18n/project-copy-browser"
import { ProjectCopyMessage as SfProjectMessage3 } from "../../i18n/project-copy-react"
import { ProjectCopyMessage as SfProjectMessage2, useProjectCopy as useSfProjectCopy2 } from "../../i18n/project-copy-react"
import { ProjectCopyMessage as SfProjectMessage, useProjectCopy as useSfProjectCopy } from "../../i18n/project-copy-react"
import { useEffect, useMemo, useRef, useState } from 'react'
import {
  Footprints,
  Heart,
  Package,
  RotateCcw,
  Shield,
  Sparkles,
  Swords,
} from 'lucide-react'
import type {
  TextOpenWorldPlayerCombatActionGroupV1,
  TextOpenWorldPlayerCombatActionV1,
  TextOpenWorldPlayerCombatProjectionV1,
} from '../../lib/open-world/player-combat'

export interface TextOpenWorldCombatActionRequestV1 {
  sessionId: number
  /** Submission guard only; never render this value. */
  combatInstanceKey: string
  expectedBaseSequence: number
  actionKey: string
  targetKey: string | null
}

interface TextOpenWorldCombatPanelProps {
  projection: TextOpenWorldPlayerCombatProjectionV1 | null
  synchronizing?: boolean
  busy: boolean
  onExecute(request: TextOpenWorldCombatActionRequestV1): void
  onRetry(): void
  onDismissResult(): void
}

const GROUPS: ReadonlyArray<{
  key: TextOpenWorldPlayerCombatActionGroupV1
  title: string
  description: string
  icon: typeof Swords
}> = [
  { key: 'attack', get title() { return getSfNativeCaptionCopy().text("/source_d90c73f75ac24cd1d042b256") }, get description() { return getSfNativeCaptionCopy().text("/source_8a8030b510d3581fe09babf0") }, icon: Swords },
  { key: 'skill', get title() { return getSfNativeCaptionCopy().text("/source_99aea2f9131ad6dad0e5f8ee") }, get description() { return getSfNativeCaptionCopy().text("/source_d2968661b309d0f5f65a7d3c") }, icon: Sparkles },
  { key: 'item', get title() { return getSfNativeCaptionCopy().text("/source_7483f8ec95d8906cd501ce8d") }, get description() { return getSfNativeCaptionCopy().text("/source_ff6de6745423d4156b347c16") }, icon: Package },
  { key: 'escape', get title() { return getSfNativeCaptionCopy().text("/source_2f6b0db7ddab870db198d22b") }, get description() { return getSfNativeCaptionCopy().text("/source_8ccf13efb9506731c2a79aa5") }, icon: Footprints },
]

function percentage(value: number): number {
  return Math.max(0, Math.min(100, Math.round(value * 100)))
}

function actionMeta(action: TextOpenWorldPlayerCombatActionV1): string[] {
  const values: string[] = [...action.effectDetails]
  if (action.resourceCost > 0) values.push(getSfNativeCaptionCopy().text("/source_9ecec22a0140f5ab635128ec", {p0: (`${(action.resourceCost)}`)}))
  if (action.cooldownTurns > 0) values.push(getSfNativeCaptionCopy().text("/source_fbe835f058c6254cea38e9e1", {p0: (`${(action.cooldownTurns)}`)}))
  if (action.cooldownRemainingTurns > 0) values.push(getSfNativeCaptionCopy().text("/source_8cf18fb05613a9e07511f67a", {p0: (`${(action.cooldownRemainingTurns)}`)}))
  if (action.quantity != null) values.push(getSfNativeCaptionCopy().text("/source_dcd36d6038050f67696a2796", {p0: (`${(action.quantity)}`)}))
  if (action.targetMode === 'all-enemies') values.push(getSfNativeCaptionCopy().text("/source_b390dacc5b044c8faacec200"))
  if (action.targetMode === 'self') values.push(getSfNativeCaptionCopy().text("/source_9d4130ab9e6700d4687dbb9c"))
  return values
}

export default function TextOpenWorldCombatPanel({
  projection,
  synchronizing = false,
  busy,
  onExecute,
  onRetry,
  onDismissResult,
}: TextOpenWorldCombatPanelProps) {
  const sfProjectCopy2 = useSfProjectCopy2()

  const sfProjectCopy = useSfProjectCopy()

  const headingRef = useRef<HTMLHeadingElement>(null)
  const previousIdentityRef = useRef<string | null>(null)
  const announcementCursorRef = useRef<{ identity: string; sequence: number } | null>(null)
  const [selectedEnemy, setSelectedEnemy] = useState<{ identity: string; key: string } | null>(null)
  const [announcement, setAnnouncement] = useState('')
  const identity = projection
    ? `${projection.operationIdentity.sessionId}:${projection.operationIdentity.combatInstanceKey ?? 'legacy'}`
    : null
  const selectedEnemyKey = selectedEnemy?.identity === identity
    && projection?.enemies.some(enemy => enemy.combatantKey === selectedEnemy.key && !enemy.defeated)
    ? selectedEnemy.key
    : null
  const latestLog = projection?.log[projection.log.length - 1] ?? null

  useEffect(() => {
    if (!identity || previousIdentityRef.current === identity) return
    previousIdentityRef.current = identity
    announcementCursorRef.current = {
      identity,
      sequence: latestLog?.eventSequence ?? projection?.operationIdentity.expectedBaseSequence ?? 0,
    }
    setAnnouncement('')
    queueMicrotask(() => headingRef.current?.focus())
  }, [identity, latestLog?.eventSequence, projection?.operationIdentity.expectedBaseSequence])

  useEffect(() => {
    if (!identity || !latestLog) return
    const cursor = announcementCursorRef.current
    if (!cursor || cursor.identity !== identity) {
      announcementCursorRef.current = { identity, sequence: latestLog.eventSequence }
      return
    }
    if (latestLog.eventSequence <= cursor.sequence) return
    announcementCursorRef.current = { identity, sequence: latestLog.eventSequence }
    setAnnouncement(latestLog.summary)
  }, [identity, latestLog])

  const actionsByGroup = useMemo(() => new Map(GROUPS.map(group => [
    group.key,
    projection?.actions.filter(action => action.group === group.key) ?? [],
  ])), [projection])

  if (synchronizing || !projection) return <section
    className="open-world-combat-panel is-synchronizing"
    data-testid="text-open-world-combat-panel"
    data-open-world-ui-key="overlay.combat"
    role="status"
    aria-live="polite"
  >
    <header className="open-world-combat-heading">
      <span><SfProjectMessage id="/source_be6624bc005be1608e821a9b" params={{p0: (<Shield aria-hidden="true" />)}} /></span>
      <small><SfProjectMessage id="/source_e2ed1fbe0b49294320357251" /></small>
    </header>
    <p><SfProjectMessage id="/source_e22896651e05705c64e68bfb" /></p>
  </section>

  const execute = (action: TextOpenWorldPlayerCombatActionV1) => {
    const combatInstanceKey = projection.operationIdentity.combatInstanceKey
    if (!combatInstanceKey || !action.available || busy) return
    const targetKey = action.targetMode === 'single-enemy'
      ? selectedEnemyKey && action.validEnemyTargetKeys.includes(selectedEnemyKey) ? selectedEnemyKey : null
      : action.targetMode === 'fixed-item' ? action.fixedTargetKey : null
    if (action.targetMode === 'single-enemy' && !targetKey) return
    onExecute({
      sessionId: projection.operationIdentity.sessionId,
      combatInstanceKey,
      expectedBaseSequence: projection.operationIdentity.expectedBaseSequence,
      actionKey: action.actionKey,
      targetKey,
    })
  }

  return <section
    className={`open-world-combat-panel is-${projection.mode}`}
    data-testid="text-open-world-combat-panel"
    data-open-world-ui-key="overlay.combat"
    aria-labelledby="text-open-world-combat-title"
  >
    <div className="open-world-game-live-announcement" role="status" aria-live="polite" aria-atomic="true">
      {announcement}
    </div>

    <header className="open-world-combat-hero">
      <div>
        <span><Swords aria-hidden="true" />{projection.encounter.intensityLabel}</span>
        <h1 id="text-open-world-combat-title" ref={headingRef} tabIndex={-1}>{projection.encounter.title}</h1>
        <p>{projection.encounter.openingText}</p>
      </div>
      <dl>
        <div><dt><SfProjectMessage3 id="/source_e0a17c9963046f3ca48d2f61" /></dt><dd>{projection.phase.statusLabel}</dd></div>
        {projection.phase.round != null && <div><dt><SfProjectMessage id="/source_9fb1d89660c28e488f979606" /></dt><dd>{projection.phase.round}</dd></div>}
        <div><dt><SfProjectMessage id="/source_59eb8d03efea005720fdae40" /></dt><dd>{projection.phase.phaseLabel}</dd></div>
        <div><dt><SfProjectMessage id="/source_0e2bd07faebd6cc3f1997663" /></dt><dd>{projection.phase.actorLabel ?? <SfProjectMessage2 id="/source_7c335c603c354df1bc289465" />}</dd></div>
        <div><dt><SfProjectMessage id="/source_f6d0c821269907403b06a260" /></dt><dd>{projection.encounter.recommendedLevel}</dd></div>
      </dl>
    </header>

    {projection.compatibility.notice && <aside className="open-world-combat-compatibility" role="note">
      {projection.compatibility.notice}
    </aside>}

    <div className="open-world-combat-board">
      <article className={`open-world-combat-player ${projection.player.activeActor ? 'is-active' : ''}`}>
        <header><strong>{projection.player.label}</strong><small><SfProjectMessage id="/source_f09f44054b4f5dbd8464cd0e" params={{p0: (projection.player.level)}} /></small></header>
        <label>
          <span><SfProjectMessage id="/source_161f390b5b48d4ba6fb371e6" params={{p0: (<Heart aria-hidden="true" />), p1: (projection.player.currentHealth), p2: (projection.player.maximumHealth)}} /></span>
          <progress value={projection.player.currentHealth} max={projection.player.maximumHealth} />
          <small>{percentage(projection.player.healthRatio)}%</small>
        </label>
        <label>
          <span><SfProjectMessage id="/source_87e3944eaff0694032f54070" params={{p0: (<Sparkles aria-hidden="true" />), p1: (projection.player.skillResource), p2: (projection.player.maximumSkillResource)}} /></span>
          <progress value={projection.player.skillResource} max={projection.player.maximumSkillResource} />
        </label>
        <div className="open-world-combat-statuses" aria-label={sfProjectCopy.text("/source_96b47526d94cd6de60cbe8aa")}>
          {projection.player.statuses.map((status, index) => <span
            key={`${status.title}:${index}`}
            data-polarity={status.polarity}
            title={[status.description, ...status.effectDetails].join('；')}
            aria-label={[status.title, ...status.effectDetails].join('；')}
          >
            {status.title}{status.stacks != null && status.stacks > 1 ? ` ×${status.stacks}` : ''}
            {status.remainingTurns != null ? <SfProjectMessage2 id="/source_94d06ea14414e9163c2b834d" params={{p0: (`${(status.remainingTurns)}`)}} /> : ''}
          </span>)}
          {!projection.player.statuses.length && <small><SfProjectMessage id="/source_3f091b31b8a59aca24985097" /></small>}
        </div>
      </article>

      {projection.compatibility.turnState && <fieldset className="open-world-combat-enemies">
        <legend><SfProjectMessage id="/source_d3453c98e4c28680f3d15e0b" /></legend>
        {projection.enemies.map((enemy, index) => {
          const inputId = `text-open-world-combat-target-${index}`
          return <label key={enemy.combatantKey} className={`${enemy.activeActor ? 'is-active' : ''} ${enemy.defeated ? 'is-defeated' : ''}`} htmlFor={inputId}>
            <input
              id={inputId}
              type="radio"
              name="text-open-world-combat-target"
              value={String(index)}
              checked={selectedEnemyKey === enemy.combatantKey}
              disabled={busy || enemy.defeated}
              onChange={() => identity && setSelectedEnemy({ identity, key: enemy.combatantKey })}
            />
            <span>
              <strong>{enemy.label}</strong>
              <small><SfProjectMessage id="/source_8d62e11612539fb2a21155b1" params={{p0: (enemy.level), p1: (enemy.defeated ? getSfHelperCopy().text("/source_7437ce3a9efd10f57780ab8f") : enemy.activeActor ? getSfHelperCopy().text("/source_cf3969b4c3d7b31614300bdc") : '')}} /></small>
            </span>
            <span className="open-world-combat-enemy-health">
              <span><SfProjectMessage id="/source_1195a2681ad4046dea6bea25" params={{p0: (enemy.currentHealth), p1: (enemy.maximumHealth)}} /></span>
              <progress value={enemy.currentHealth} max={enemy.maximumHealth} />
              <small>{percentage(enemy.healthRatio)}%</small>
            </span>
            {enemy.description && <small>{enemy.description}</small>}
            {!!enemy.statuses.length && <span className="open-world-combat-statuses" aria-label={sfProjectCopy2.text("/source_824aab3cb61e49c043bbba38", {p0: (`${(enemy.label)}`)})}>
              {enemy.statuses.map((status, statusIndex) => <span
                key={`${status.title}:${statusIndex}`}
                data-polarity={status.polarity}
                title={[status.description, ...status.effectDetails].join('；')}
                aria-label={[status.title, ...status.effectDetails].join('；')}
              >
                {status.title}{status.stacks != null && status.stacks > 1 ? ` ×${status.stacks}` : ''}
                {status.remainingTurns != null ? <SfProjectMessage2 id="/source_94d06ea14414e9163c2b834d" params={{p0: (`${(status.remainingTurns)}`)}} /> : ''}
              </span>)}
            </span>}
          </label>
        })}
        {!projection.enemies.length && <p><SfProjectMessage id="/source_a6e9dbd4e224bf77d9f377c7" /></p>}
      </fieldset>}
    </div>

    {projection.phase.waitingForSettlement && !projection.compatibility.readOnly && <p className="open-world-combat-settling" role="status">
      {projection.phase.actorLabel && !projection.phase.playerTurn
        ? <SfProjectMessage2 id="/source_e09ebef6425209b9d31d4c8d" params={{p0: (`${(projection.phase.actorLabel)}`)}} />
        : <SfProjectMessage2 id="/source_334ae20b205d4038da19714a" />}
    </p>}

    {!projection.compatibility.readOnly && projection.result.status === 'none' && <section className="open-world-combat-actions" aria-label={sfProjectCopy.text("/source_1288c642aaca5781930643df")}>
      {GROUPS.map(group => {
        const Icon = group.icon
        const actions = actionsByGroup.get(group.key) ?? []
        return <article key={group.key} data-action-group={group.key}>
          <header><span><Icon aria-hidden="true" /><strong>{group.title}</strong></span><small>{group.description}</small></header>
          <div>
            {actions.map((action, index) => {
              const reasons = [...action.unavailableReasons]
              const targetMissing = action.targetMode === 'single-enemy'
                && (!selectedEnemyKey || !action.validEnemyTargetKeys.includes(selectedEnemyKey))
              if (targetMissing) reasons.push(sfProjectCopy.text('/source_7e2fdb4a3a7d299ab1ffe7d8'))
              const disabled = busy || !action.available || targetMissing
              const reasonId = `text-open-world-combat-${group.key}-reason-${index}`
              const meta = actionMeta(action)
              return <div key={action.actionKey}>
                <button
                  type="button"
                  disabled={disabled}
                  aria-describedby={reasons.length ? reasonId : undefined}
                  onClick={() => execute(action)}
                >
                  <strong>{action.label}</strong>
                  <span>{action.description}</span>
                  {!!meta.length && <small>{meta.join(' · ')}</small>}
                </button>
                {!!reasons.length && <small id={reasonId} className="open-world-combat-action-reason">{uniqueForRender(reasons).join('；')}</small>}
              </div>
            })}
            {!actions.length && <p><SfProjectMessage id="/source_ad1b7b542ac0e7b1dd93df6a" /></p>}
          </div>
        </article>
      })}
    </section>}

    {!!projection.log.length && <section className="open-world-combat-log" aria-label={sfProjectCopy.text("/source_6f8fbb539d5bf320a72bbf86")}>
      <header><strong><SfProjectMessage id="/source_267c8e791f954117828f54e7" /></strong><small><SfProjectMessage id="/source_b95456216e4009566b1d1067" /></small></header>
      <ol>
        {projection.log.slice(-16).reverse().map(entry => <li key={entry.id} data-tone={entry.tone}>
          <div><span>{entry.round == null ? <SfProjectMessage2 id="/source_0e4062a72843c486eea997bd" /> : <SfProjectMessage2 id="/source_4225ce3bac5cb5d74c414c4e" params={{p0: (`${(entry.round)}`)}} />}</span><p>{entry.summary}</p></div>
          {!!entry.details.length && <details>
            <summary><SfProjectMessage id="/source_a9c3b76cfa6de646f565e5e3" /></summary>
            <ul>{entry.details.map((detail, index) => <li key={index}>{detail}</li>)}</ul>
          </details>}
        </li>)}
      </ol>
    </section>}

    {projection.result.status !== 'none' && <section
      className={`open-world-combat-result is-${projection.result.status}`}
      data-testid="text-open-world-combat-result"
      role={projection.result.status === 'defeat' ? 'alert' : 'status'}
    >
      <header>
        <strong>{projection.result.status === 'defeat' ? <SfProjectMessage2 id="/source_45be57b67b2b891b1b2e2ef9" /> : projection.result.title}</strong>
        <small>{projection.phase.statusLabel}</small>
      </header>
      {projection.result.text && <p>{projection.result.text}</p>}
      {projection.result.status === 'victory' && <div className="open-world-combat-reward">
        <strong>{projection.reward.status === 'granted' ? projection.reward.title ?? <SfProjectMessage2 id="/source_90b4a34a35fb1db4efd80e22" /> : <SfProjectMessage2 id="/source_90b4a34a35fb1db4efd80e22" />}</strong>
        {projection.reward.status === 'granted' ? <ul>
          {projection.reward.items.map((item, index) => <li key={`${item.kind}:${index}`}>{item.label}</li>)}
          {!projection.reward.items.length && <li><SfProjectMessage id="/source_8678333b3f9b09f7b19f504e" /></li>}
        </ul> : projection.reward.status === 'settling'
          ? <p><SfProjectMessage id="/source_eaaa285f0dc907b8ccdc20e8" /></p>
          : projection.reward.status === 'none' ? <p><SfProjectMessage id="/source_193c6ca3e1d1be492b172932" /></p>
            : <p><SfProjectMessage id="/source_02b320a5cc08b377532bdc2e" /></p>}
      </div>}
      {projection.result.status === 'defeat' && <div className="open-world-combat-recovery" data-testid="text-open-world-defeat-recovery">
        <p><SfProjectMessage id="/source_9405d0b9969387365c0b14b2" /></p>
        <div>
          <button type="button" disabled={busy || !projection.recovery.retryAvailable} onClick={onRetry}><SfProjectMessage id="/source_23520002fce66d36f6e69949" params={{p0: (<RotateCcw aria-hidden="true" />)}} /></button>
          {projection.recovery.respawnActions.map(action => <button
            key={action.actionKey}
            type="button"
            disabled={busy || !action.available}
            onClick={() => {
              const combatInstanceKey = projection.operationIdentity.combatInstanceKey
              if (!combatInstanceKey || !action.available) return
              onExecute({
                sessionId: projection.operationIdentity.sessionId,
                combatInstanceKey,
                expectedBaseSequence: projection.operationIdentity.expectedBaseSequence,
                actionKey: action.actionKey,
                targetKey: null,
              })
            }}
          ><SfProjectMessage id="/source_e88a1de857a1927156acab90" params={{p0: (<Heart aria-hidden="true" />), p1: (action.title)}} /></button>)}
        </div>
        {projection.recovery.retryUnavailableReason && <small>{projection.recovery.retryUnavailableReason}</small>}
        {!projection.recovery.respawnActions.some(action => action.available) && <small><SfProjectMessage id="/source_3b9bb5b4f2f5b54e858e3c33" /></small>}
      </div>}
      {(projection.result.status === 'victory' || projection.result.status === 'escaped') && <button
        type="button"
        className="open-world-combat-return"
        disabled={busy || projection.reward.status === 'settling'}
        onClick={onDismissResult}
      >
        <SfProjectMessage id="/source_f8b38cea80ac026469408b92" /></button>}
    </section>}
  </section>
}

function uniqueForRender(values: string[]): string[] {
  return [...new Set(values.map(value => value.trim()).filter(Boolean))]
}
