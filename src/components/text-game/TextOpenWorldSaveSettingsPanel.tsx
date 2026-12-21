import {getProjectCopy as getSfHelperCopy} from "../../i18n/project-copy-browser"
import {getLang as getSfDisplayLocale,useTranslation as useSfFormatLocale} from "../../i18n"
import { useProjectCopy as useSfProjectCopy2 } from "../../i18n/project-copy-react"
import { ProjectCopyMessage as SfProjectMessage4 } from "../../i18n/project-copy-react"
import { projectUiMessageText, useProjectMessageState as useSfProjectMessageState } from "../../i18n/project-message-state"
import { ProjectCopyText as SfProjectCopyText } from "../../i18n/project-copy-value"
import { ProjectCopyMessage as SfProjectMessage3 } from "../../i18n/project-copy-react"
import { ProjectCopyMessage as SfProjectMessage2 } from "../../i18n/project-copy-react"
import { ProjectCopyMessage as SfProjectMessage, useProjectCopy as useSfProjectCopy } from "../../i18n/project-copy-react"
import { useEffect, useMemo, useRef, useState } from 'react'
import type { KeyboardEvent as ReactKeyboardEvent, ReactNode } from 'react'
import { createPortal } from 'react-dom'
import {
  AlertTriangle,
  CheckCircle2,
  GitBranch,
  History,
  Loader2,
  RefreshCcw,
  Save,
  Settings2,
  ShieldCheck,
  Trash2,
} from 'lucide-react'
import type {
  TextOpenWorldPlayerCheckpointV1,
  TextOpenWorldPlayerSaveBranchV1,
  TextOpenWorldPlayerSaveGroupV1,
  TextOpenWorldPlayerSaveSummaryV1,
  TextOpenWorldPlayerSavesProjectionV1,
} from '../../lib/open-world/player-saves'
import type {
  TextOpenWorldPlayerReleaseVersionV1,
  TextOpenWorldPlayerVersionCompatibilityProjectionV1,
} from '../../lib/open-world/player-version-compatibility'
import type { TextOpenWorldSaveMigrationPreviewV1 } from '../../lib/open-world/player-save-migration'
import TextOpenWorldPlayerPreferencesPanel from './TextOpenWorldPlayerPreferencesPanel'

type SaveSettingsTab = 'saves' | 'branches' | 'versions' | 'settings'

export interface TextOpenWorldSaveSettingsPanelProps {
  sessionKey: number | string
  productionKey: string
  /** Build Preview is disposable and cannot promise a resumable player save. */
  formalSaveAvailable: boolean
  audioAvailable: boolean
  saves: TextOpenWorldPlayerSavesProjectionV1
  versions: TextOpenWorldPlayerVersionCompatibilityProjectionV1 | null
  busy: boolean
  error?: string
  onCreateManualSave(name: string): Promise<unknown>
  onForkCurrent(title: string): Promise<unknown>
  onForkCheckpoint(checkpointId: number, title: string): Promise<unknown>
  onSelectBranch(sessionId: number): Promise<unknown>
  onDeleteCheckpoint(checkpointId: number): Promise<unknown>
  onDeleteBranch(sessionId: number): Promise<unknown>
  onRepairCheckpoint(checkpointId: number): Promise<unknown>
  onRepairRuntimeHead(sessionId: number): Promise<unknown>
  onPreviewReleaseMigration?(targetProductReleaseId: number): Promise<TextOpenWorldSaveMigrationPreviewV1>
  onMigrateRelease?(targetProductReleaseId: number, expectedPreviewHash: string): Promise<unknown>
  onRefresh(): Promise<unknown>
}

interface ConfirmationRequest {
  title: ReactNode
  detail: ReactNode
  confirmLabel: ReactNode
  danger: boolean
  run(): Promise<unknown>
  onSuccess?(): void
}

const CONFIRMATION_FOCUSABLE_SELECTOR = [
  'button:not([disabled])',
  'a[href]',
  'input:not([disabled])',
  'select:not([disabled])',
  'textarea:not([disabled])',
  '[tabindex]:not([tabindex="-1"])',
].join(',')

function confirmationFocusableElements(container: HTMLElement): HTMLElement[] {
  return Array.from(container.querySelectorAll<HTMLElement>(CONFIRMATION_FOCUSABLE_SELECTOR))
    .filter(element => !element.closest('[hidden]') && element.getAttribute('aria-hidden') !== 'true')
}

const PURPOSE_ORDER: ReadonlyArray<TextOpenWorldPlayerCheckpointV1['purpose']> = [
  'manual', 'autosave', 'combat-retry', 'milestone', 'system', 'invalid',
]

function formatTimestamp(timestamp: number): string {
  if (!Number.isFinite(timestamp) || timestamp < 0) return getSfHelperCopy().text("/source_664939a1fa2ef75573f985fd")
  return new Intl.DateTimeFormat(getSfDisplayLocale(), {
    year: 'numeric', month: '2-digit', day: '2-digit',
    hour: '2-digit', minute: '2-digit', hour12: false,
  }).format(new Date(timestamp))
}

function Summary({ value }: { value: TextOpenWorldPlayerSaveSummaryV1 | null }) {
  const { lang } = useSfFormatLocale()
  if (!value) return <p className="open-world-save-summary is-unavailable"><SfProjectMessage id="/source_6653fded2ed78d4e71482bd3" /></p>
  return <dl className="open-world-save-summary">
    {value.level != null && <div><dt><SfProjectMessage id="/source_337717173807004592120874" /></dt><dd>{value.level}</dd></div>}
    {value.regionLabel && <div><dt><SfProjectMessage3 id="/source_0fa6dd0ad1b959316d864893" /></dt><dd>{value.regionLabel}</dd></div>}
    {value.locationLabel && <div><dt><SfProjectMessage4 id="/source_55b8aaed71d132f626a13a11" /></dt><dd>{value.locationLabel}</dd></div>}
    <div><dt><SfProjectMessage4 id="/source_55e535ba46c8d7ec9d3edd56" /></dt><dd>{projectUiMessageText(value.presentation?.mainline ?? value.mainlineLabel, lang)}</dd></div>
    <div><dt><SfProjectMessage3 id="/source_7f5c7c7d5b069c562e15a488" /></dt><dd>{projectUiMessageText(value.presentation?.worldTime ?? value.worldTimeLabel, lang)}</dd></div>
  </dl>
}

function SaveGroupVersion({ group }: { group: TextOpenWorldPlayerSaveGroupV1 }) {
  const { lang } = useSfFormatLocale()
  return <small>
    {projectUiMessageText(group.presentation?.version ?? group.versionLabel, lang)} · {projectUiMessageText(group.presentation?.source ?? group.sourceKind, lang)}
  </small>
}

function versionStatus(version: TextOpenWorldPlayerReleaseVersionV1): string {
  if (version.relationToPinned === 'pinned') return getSfHelperCopy().text("/source_b104b9766ef74022ad540294")
  if (version.relationToPinned === 'older') return getSfHelperCopy().text("/source_51106354ec85488759c5aa12")
  return version.canMigratePinnedSession
    ? getSfHelperCopy().text("/source_e4edf62abe10489b9d5801b7")
    : version.declaredCompatibleWithPinnedRelease
      ? getSfHelperCopy().text("/source_1cb0e22be547438cd40db4c2")
    : getSfHelperCopy().text("/source_6f7a4847307f2a66a60b9cdc")
}

export default function TextOpenWorldSaveSettingsPanel(
  props: TextOpenWorldSaveSettingsPanelProps,
) {
  const { lang } = useSfFormatLocale()
  const sfProjectCopy2 = useSfProjectCopy2()

  const sfProjectCopy = useSfProjectCopy()

  const [tab, setTab] = useState<SaveSettingsTab>(props.formalSaveAvailable ? 'saves' : 'versions')
  const [saveName, setSaveName] = useState('')
  const [branchTitle, setBranchTitle] = useState('')
  const [confirmation, setConfirmation] = useState<ConfirmationRequest | null>(null)
  const [operationPending, setOperationPending] = useState(false)
  const [localError, setLocalError] = useSfProjectMessageState('')
  const operationRevisionRef = useRef(0)
  const panelRef = useRef<HTMLElement | null>(null)
  const confirmationRef = useRef<HTMLElement | null>(null)
  const confirmationCancelRef = useRef<HTMLButtonElement | null>(null)
  const confirmationReturnFocusRef = useRef<HTMLElement | null>(null)
  const restoreConfirmationFocusRef = useRef(false)
  const confirmationOpen = confirmation != null

  useEffect(() => {
    operationRevisionRef.current += 1
    setTab(props.formalSaveAvailable ? 'saves' : 'versions')
    setSaveName('')
    setBranchTitle('')
    setConfirmation(null)
    restoreConfirmationFocusRef.current = false
    confirmationReturnFocusRef.current = null
    setOperationPending(false)
    setLocalError('')
  }, [props.formalSaveAvailable, props.sessionKey, setLocalError])

  useEffect(() => {
    if (!confirmationOpen || typeof document === 'undefined') return
    const panel = panelRef.current
    const background = panel?.closest<HTMLElement>('[data-testid="text-open-world-shell"]') ?? panel
    const backgroundHadInert = background?.hasAttribute('inert') ?? false
    const backgroundAriaHidden = background?.getAttribute('aria-hidden') ?? null
    const cancel = confirmationCancelRef.current
    if (cancel && !cancel.disabled) cancel.focus()
    else confirmationRef.current?.focus()
    background?.setAttribute('inert', '')
    background?.setAttribute('aria-hidden', 'true')
    return () => {
      if (background) {
        if (!backgroundHadInert) background.removeAttribute('inert')
        if (backgroundAriaHidden == null) background.removeAttribute('aria-hidden')
        else background.setAttribute('aria-hidden', backgroundAriaHidden)
      }
      if (!restoreConfirmationFocusRef.current) return
      const target = confirmationReturnFocusRef.current
      restoreConfirmationFocusRef.current = false
      confirmationReturnFocusRef.current = null
      queueMicrotask(() => {
        if (target?.isConnected) target.focus()
      })
    }
  }, [confirmationOpen])

  const allBranches = useMemo(
    () => props.saves.groups.flatMap(group => group.branches.map(branch => ({ group, branch }))),
    [props.saves.groups],
  )
  const currentEntry = allBranches.find(entry => entry.branch.isCurrent) ?? null
  const currentBranch = currentEntry?.branch ?? null
  const disabled = props.busy || operationPending
  const visibleError = props.error || localError

  const execute = async (operation: () => Promise<unknown>, onSuccess?: () => void) => {
    const revision = operationRevisionRef.current + 1
    operationRevisionRef.current = revision
    setOperationPending(true)
    setLocalError('')
    try {
      await operation()
      if (operationRevisionRef.current === revision) onSuccess?.()
    }
    catch {
      if (operationRevisionRef.current === revision) {
        setLocalError(new SfProjectCopyText("/source_452b92c12cff7f33beecbdd0", '操作未能完成，请确认当前状态后重试。'))
      }
    }
    finally {
      if (operationRevisionRef.current === revision) setOperationPending(false)
    }
  }
  const requestConfirmation = (request: ConfirmationRequest) => {
    if (disabled) return
    restoreConfirmationFocusRef.current = false
    confirmationReturnFocusRef.current = document.activeElement instanceof HTMLElement
      ? document.activeElement
      : null
    setConfirmation(request)
  }
  const closeConfirmation = () => {
    restoreConfirmationFocusRef.current = true
    setConfirmation(null)
  }
  const confirmRequestedOperation = async () => {
    const request = confirmation
    if (!request || disabled) return
    restoreConfirmationFocusRef.current = false
    confirmationReturnFocusRef.current = null
    setConfirmation(null)
    await execute(request.run, request.onSuccess)
  }
  const handleConfirmationKeyDown = (event: ReactKeyboardEvent<HTMLElement>) => {
    if (event.key === 'Escape') {
      event.preventDefault()
      event.stopPropagation()
      closeConfirmation()
      return
    }
    if (event.key !== 'Tab') return
    const elements = confirmationFocusableElements(event.currentTarget)
    if (!elements.length) {
      event.preventDefault()
      event.currentTarget.focus()
      return
    }
    const first = elements[0]!
    const last = elements[elements.length - 1]!
    const active = document.activeElement
    if (event.shiftKey && (active === first || !event.currentTarget.contains(active))) {
      event.preventDefault()
      last.focus()
    } else if (!event.shiftKey && (active === last || !event.currentTarget.contains(active))) {
      event.preventDefault()
      first.focus()
    }
  }

  const tabs: ReadonlyArray<{ key: SaveSettingsTab; label: string; count?: number; disabled?: boolean }> = [
    { key: 'saves', label: sfProjectCopy.text("/source_c73a6774d91ca0f610a2d634"), count: props.formalSaveAvailable ? currentBranch?.checkpoints.length ?? 0 : undefined, disabled: !props.formalSaveAvailable },
    { key: 'branches', label: sfProjectCopy.text("/source_a251448a845f061b697a95ef"), count: props.formalSaveAvailable ? props.saves.totalBranches : undefined, disabled: !props.formalSaveAvailable },
    { key: 'versions', label: sfProjectCopy.text("/source_5ca4f3850ccc331aaf8a257d") },
    { key: 'settings', label: sfProjectCopy.text("/source_b2eff15c5c4bb3cfe731be39") },
  ]

  return <section
    ref={panelRef}
    className="open-world-save-settings"
    data-testid="text-open-world-save-settings"
    data-open-world-ui-key="system.save-branches system.settings-help"
    aria-labelledby="text-open-world-save-settings-heading"
  >
    <header className="open-world-save-settings-heading">
      <span><Save aria-hidden="true" /><strong id="text-open-world-save-settings-heading"><SfProjectMessage id="/source_939d2b6b04fea4ed0e9ff296" /></strong></span>
      <button
        type="button"
        disabled={disabled}
        onClick={() => void execute(props.onRefresh)}
      ><SfProjectMessage id="/source_6e57afd2070814d2db6d10ce" params={{p0: (disabled ? <Loader2 className="is-spinning" aria-hidden="true" /> : <RefreshCcw aria-hidden="true" />)}} /></button>
    </header>

    <nav className="open-world-save-settings-tabs" aria-label={sfProjectCopy.text("/source_e0baa6dd52af707255a1c37e")}>
      {tabs.map(item => <button
        key={item.key}
        type="button"
        disabled={item.disabled}
        aria-current={tab === item.key ? 'page' : undefined}
        onClick={() => setTab(item.key)}
      >{item.label}{item.count != null && <span>{item.count}</span>}</button>)}
    </nav>

    {visibleError && <p className="open-world-save-settings-error" role="alert">{visibleError}</p>}

    {confirmation && typeof document !== 'undefined' && createPortal(<div
      data-testid="text-open-world-save-confirmation-backdrop"
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 100,
        display: 'grid',
        placeItems: 'center',
        overflowY: 'auto',
        padding: 16,
        background: 'rgba(0, 0, 0, 0.72)',
      }}
    >
      <section
        ref={confirmationRef}
        className={`open-world-save-settings open-world-save-settings-confirmation${confirmation.danger ? ' is-danger' : ''}`}
        style={{ width: 'min(100%, 34rem)', maxHeight: 'calc(100vh - 2rem)', overflowY: 'auto' }}
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="text-open-world-save-confirmation-title"
        aria-describedby="text-open-world-save-confirmation-detail"
        tabIndex={-1}
        onKeyDown={handleConfirmationKeyDown}
      >
        <AlertTriangle aria-hidden="true" />
        <div>
          <strong id="text-open-world-save-confirmation-title">{confirmation.title}</strong>
          <p id="text-open-world-save-confirmation-detail">{confirmation.detail}</p>
          <span>
            <button type="button" disabled={disabled} onClick={() => void confirmRequestedOperation()}>{confirmation.confirmLabel}</button>
            <button ref={confirmationCancelRef} type="button" disabled={disabled} onClick={closeConfirmation}><SfProjectMessage3 id="/source_215e853d69bb5f2b982b1335" /></button>
          </span>
        </div>
      </section>
    </div>, document.body)}

    {props.formalSaveAvailable && tab === 'saves' && <div className="open-world-save-settings-content" data-testid="text-open-world-save-list">
      {currentBranch ? <>
        <section className="open-world-save-create">
          <header>
            <div>
              {currentEntry && <SaveGroupVersion group={currentEntry.group} />}
              <strong>{currentBranch.title}</strong>
            </div>
            <span><SfProjectMessage id="/source_b55293cd0e8d259ae7d4bab0" params={{p0: (currentBranch.manualSlots.used), p1: (currentBranch.manualSlots.limit)}} /></span>
          </header>
          <Summary value={currentBranch.summary} />
          <form onSubmit={event => {
            event.preventDefault()
            const name = saveName.trim()
            if (!name || disabled || currentBranch.manualSlots.remaining < 1) return
            void execute(() => props.onCreateManualSave(name), () => setSaveName(''))
          }}>
            <label htmlFor="text-open-world-manual-save-name"><SfProjectMessage id="/source_24a0bf489b9c95931aaca574" /></label>
            <div>
              <input
                id="text-open-world-manual-save-name"
                value={saveName}
                maxLength={200}
                disabled={disabled || currentBranch.manualSlots.remaining < 1}
                onChange={event => setSaveName(event.currentTarget.value)}
                placeholder={currentBranch.manualSlots.remaining > 0 ? sfProjectCopy2.text("/source_5031f72ccd91d92e7c48883a") : sfProjectCopy2.text("/source_9e6bd04b42fed49a3ede01a6")}
              />
              <button
                type="submit"
                disabled={disabled || !saveName.trim() || currentBranch.manualSlots.remaining < 1}
              ><SfProjectMessage id="/source_6bdfa7b2ddb5a9bf7e37813c" params={{p0: (<Save aria-hidden="true" />)}} /></button>
            </div>
          </form>
        </section>

        {PURPOSE_ORDER.map(purpose => {
          const entries = currentBranch.checkpoints.filter(checkpoint => checkpoint.purpose === purpose)
          if (!entries.length) return null
          return <section className="open-world-save-category" key={purpose} data-save-purpose={purpose}>
            <header><strong>{projectUiMessageText(entries[0].presentation?.purpose ?? entries[0].purposeLabel, lang)}</strong><span>{entries.length}</span></header>
            <div>
              {entries.map(checkpoint => {
                const health = projectUiMessageText(checkpoint.presentation?.health ?? checkpoint.healthLabel, lang)
                return <article key={checkpoint.uiId} data-save-health={checkpoint.health}>
                  <header>
                    <div>
                      <strong>{checkpoint.name}</strong>
                      <small>{formatTimestamp(checkpoint.createdAt)} · {health}</small>
                    </div>
                    {checkpoint.health === 'available'
                      ? <CheckCircle2 aria-label={sfProjectCopy.text("/source_424b8d2a462ad4441aff8e0c")} />
                      : <AlertTriangle aria-label={health} />}
                  </header>
                  <Summary value={checkpoint.summary} />
                  <footer>
                    <button
                      type="button"
                      disabled={disabled || checkpoint.health !== 'available' || checkpoint.terminal === true}
                      title={checkpoint.terminal ? sfProjectCopy2.text("/source_1539c944848465ae1aefadce") : undefined}
                      onClick={() => requestConfirmation({
                        title: <SfProjectMessage id="/source_33541524f01da171cf62ba47" params={{ p0: checkpoint.name }} />,
                        detail: <SfProjectMessage id="/source_72871bac65d20bbe85af74af" />,
                        confirmLabel: <SfProjectMessage id="/source_11dbd67d39e2dca9cb890c68" />,
                        danger: false,
                        run: () => props.onForkCheckpoint(
                          checkpoint.actionIdentity.checkpointId!,
                          `${currentBranch.title} · ${checkpoint.name}`,
                        ),
                      })}
                    ><SfProjectMessage id="/source_f14bda695ab426aa286db748" params={{p0: (<GitBranch aria-hidden="true" />)}} /></button>
                    {checkpoint.repairable && <button
                      type="button"
                      disabled={disabled}
                      onClick={() => void execute(() => props.onRepairCheckpoint(checkpoint.actionIdentity.checkpointId!))}
                    ><SfProjectMessage id="/source_95872884cdd0da7e9d8324a4" params={{p0: (<ShieldCheck aria-hidden="true" />)}} /></button>}
                    {checkpoint.purpose === 'manual' && <button
                      type="button"
                      disabled={disabled}
                      onClick={() => requestConfirmation({
                        title: <SfProjectMessage id="/source_16f62060635a3885ab8de334" params={{ p0: checkpoint.name }} />,
                        detail: <SfProjectMessage id="/source_f90232ef2c8d5cad3314bb60" />,
                        confirmLabel: <SfProjectMessage id="/source_a1292824e0ed3caa930794b1" />,
                        danger: true,
                        run: () => props.onDeleteCheckpoint(checkpoint.actionIdentity.checkpointId!),
                      })}
                    ><SfProjectMessage id="/source_e4d9a178fa963eefbc2368f5" params={{p0: (<Trash2 aria-hidden="true" />)}} /></button>}
                  </footer>
                </article>
              })}
            </div>
          </section>
        })}
        {!currentBranch.checkpoints.length && <p className="open-world-save-settings-empty">
          <SfProjectMessage id="/source_836603dab521b3efa173e051" /></p>}
      </> : <p className="open-world-save-settings-empty"><SfProjectMessage id="/source_566784c4657670eda58e5aaa" /></p>}
    </div>}

    {props.formalSaveAvailable && tab === 'branches' && <div className="open-world-save-settings-content" data-testid="text-open-world-branch-list">
      {currentBranch && <section className="open-world-branch-create">
        <div><strong><SfProjectMessage id="/source_503d4f77d33e5ace24896248" /></strong><p>{currentBranch.terminal
          ? <SfProjectMessage2 id="/source_c92452899b2960c1b50accf1" />
          : <SfProjectMessage2 id="/source_e8f852d07a14807c9061484d" />}</p></div>
        <form onSubmit={event => {
          event.preventDefault()
          const title = branchTitle.trim()
          if (!title || disabled || currentBranch.terminal) return
          requestConfirmation({
            title: <SfProjectMessage id="/source_e549e6732c66fa12d8b0a30c" params={{ p0: title }} />,
            detail: <SfProjectMessage id="/source_1a1b3934cf23384b3b421da6" />,
            confirmLabel: <SfProjectMessage id="/source_cfcf689d4ceed1bb13d5ce27" />,
            danger: false,
            run: () => props.onForkCurrent(title),
            onSuccess: () => setBranchTitle(''),
          })
        }}>
          <input
            aria-label={sfProjectCopy.text("/source_dae39f1c7f225fc0d632a02e")}
            value={branchTitle}
            maxLength={200}
            disabled={disabled || currentBranch.terminal}
            onChange={event => setBranchTitle(event.currentTarget.value)}
            placeholder={sfProjectCopy.text("/source_dae39f1c7f225fc0d632a02e")}
          />
          <button type="submit" disabled={disabled || currentBranch.terminal || !branchTitle.trim()}><SfProjectMessage id="/source_ad5ef3d76d4c3ee5c2ccf605" params={{p0: (<GitBranch aria-hidden="true" />)}} /></button>
        </form>
      </section>}
      {props.saves.groups.map(group => <section className="open-world-branch-group" key={group.uiId}>
        <header><div><strong>{group.title}</strong><SaveGroupVersion group={group} /></div><span><SfProjectMessage id="/source_c08711743b93c2b7c61dcd9c" params={{p0: (group.branchCount)}} /></span></header>
        <div>
          {group.branches.map(branch => <BranchCard
            key={branch.uiId}
            branch={branch}
            disabled={disabled}
            onSelect={() => void execute(() => props.onSelectBranch(branch.actionIdentity.sessionId))}
            onRepair={() => void execute(() => props.onRepairRuntimeHead(branch.actionIdentity.sessionId))}
            onDelete={() => requestConfirmation({
              title: <SfProjectMessage id="/source_7f25fb9b9f2c67a2d8969b96" params={{ p0: branch.title }} />,
              detail: <SfProjectMessage id="/source_d59f034b91c3cd7172ef25c5" params={{ p0: branch.isCurrent ? <SfProjectMessage id="/source_937601c23321114a57fbebf4" /> : '' }} />,
              confirmLabel: <SfProjectMessage id="/source_7951d2f274bb111986659e28" />,
              danger: true,
              run: () => props.onDeleteBranch(branch.actionIdentity.sessionId),
            })}
          />)}
        </div>
      </section>)}
      {!props.saves.groups.length && <p className="open-world-save-settings-empty"><SfProjectMessage id="/source_e20fa923d1e4f2de646030de" /></p>}
    </div>}

    {tab === 'versions' && <div className="open-world-save-settings-content" data-testid="text-open-world-version-list">
      <VersionPanel
        key={String(props.sessionKey)}
        projection={props.versions}
        disabled={disabled}
        onPreview={props.onPreviewReleaseMigration}
        onMigrate={props.onMigrateRelease}
      />
    </div>}

    {tab === 'settings' && <div className="open-world-save-settings-content">
      <TextOpenWorldPlayerPreferencesPanel
        productionKey={props.productionKey}
        audioAvailable={props.audioAvailable}
      />
    </div>}
  </section>
}

function BranchCard(props: {
  branch: TextOpenWorldPlayerSaveBranchV1
  disabled: boolean
  onSelect(): void
  onRepair(): void
  onDelete(): void
}) {
  const { lang } = useSfFormatLocale()
  const branch = props.branch
  return <article className={branch.isCurrent ? 'is-current' : ''} data-runtime-health={branch.runtimeHealth}>
    <header>
      <div>
        <strong>{branch.title}</strong>
        <small>{projectUiMessageText(branch.presentation?.relationship ?? branch.relationshipLabel, lang)}{branch.parentTitle ? <SfProjectMessage2 id="/source_e0e5738b08e31631be9e4c3b" params={{p0: (`${(branch.parentTitle)}`)}} /> : ''}</small>
      </div>
      <span>{branch.isCurrent ? <SfProjectMessage2 id="/source_2e5430f38c9a932de8f4d343" /> : projectUiMessageText(branch.presentation?.status ?? branch.statusLabel, lang)}</span>
    </header>
    <Summary value={branch.summary} />
    <p className="open-world-branch-health"><SfProjectMessage id="/source_e0e39edecb9f9aedbfbc9a5a" params={{p0: projectUiMessageText(branch.presentation?.health ?? branch.runtimeHealthLabel, lang), p1: (branch.manualSlots.used), p2: (branch.manualSlots.limit)}} /></p>
    <footer>
      <button type="button" disabled={props.disabled || branch.isCurrent || branch.runtimeHealth === 'damaged'} onClick={props.onSelect}>
        <History aria-hidden="true" />{branch.isCurrent ? <SfProjectMessage2 id="/source_8a42dc3971ea07e460a37502" /> : <SfProjectMessage2 id="/source_e751ff8ae665647085f45251" />}
      </button>
      {branch.runtimeRepairable && <button type="button" disabled={props.disabled} onClick={props.onRepair}><SfProjectMessage id="/source_b4515ce4c38e288d3975c7d1" params={{p0: (<ShieldCheck aria-hidden="true" />)}} /></button>}
      <button type="button" disabled={props.disabled} onClick={props.onDelete}><SfProjectMessage id="/source_731eacdea67eff3423fe43fe" params={{p0: (<Trash2 aria-hidden="true" />)}} /></button>
    </footer>
  </article>
}

function VersionPanel(props: {
  projection: TextOpenWorldPlayerVersionCompatibilityProjectionV1 | null
  disabled: boolean
  onPreview?: (targetProductReleaseId: number) => Promise<TextOpenWorldSaveMigrationPreviewV1>
  onMigrate?: (targetProductReleaseId: number, expectedPreviewHash: string) => Promise<unknown>
}) {
  useSfFormatLocale()

  const [preview, setPreview] = useState<TextOpenWorldSaveMigrationPreviewV1 | null>(null)
  const [acknowledged, setAcknowledged] = useState(false)
  const [pending, setPending] = useState(false)
  const [error, setError] = useSfProjectMessageState('')
  const projection = props.projection
  if (!projection) return <p className="open-world-save-settings-empty"><SfProjectMessage id="/source_04349c23455ce47cd8d33dbd" /></p>
  if (projection.availability === 'build-preview-excluded') return <section className="open-world-version-notice">
    <Settings2 aria-hidden="true" />
    <div><strong><SfProjectMessage id="/source_8e6c5e5234ccd4db0ffd9b6a" /></strong><p><SfProjectMessage id="/source_a8953714407a4c03ee16f4fa" /></p></div>
  </section>
  if (projection.availability !== 'ready' || !projection.pinnedRelease) return <section className="open-world-version-notice is-danger">
    <AlertTriangle aria-hidden="true" />
    <div><strong><SfProjectMessage id="/source_fa0d5f4996fa66322ce3cf56" /></strong><p>{projection.diagnostics[0]?.message ?? <SfProjectMessage2 id="/source_b5b36fea574eef0e37f81f3e" />}</p></div>
  </section>
  return <>
    <section className="open-world-version-pinned">
      <ShieldCheck aria-hidden="true" />
      <div>
        <small><SfProjectMessage id="/source_b104b9766ef74022ad540294" /></small>
        <strong><SfProjectMessage id="/source_fe985ae40a56044f9712d862" params={{p0: (projection.pinnedRelease.label), p1: (projection.pinnedRelease.version)}} /></strong>
        <p><SfProjectMessage id="/source_e95413e0bfb3f9adac9b5dfe" /></p>
      </div>
    </section>
    <section className="open-world-version-catalog">
      <header><strong><SfProjectMessage id="/source_8c09afbfb929be054708a365" /></strong><span>{projection.releases.length}</span></header>
      <div>{projection.releases.map((version, index) => <article key={`${version.version}:${version.createdAt}:${index}`}>
        <div><strong><SfProjectMessage id="/source_fe985ae40a56044f9712d862" params={{p0: (version.label), p1: (version.version)}} /></strong><small>{formatTimestamp(version.createdAt)}</small></div>
        <span data-version-relation={version.relationToPinned}>{versionStatus(version)}</span>
        {version.canMigratePinnedSession && props.onPreview && <button
          type="button"
          disabled={props.disabled || pending}
          onClick={() => {
            setPending(true)
            setError('')
            setPreview(null)
            setAcknowledged(false)
            void props.onPreview!(version.actionIdentity.productReleaseId)
              .then(setPreview)
              .catch(() => setError(new SfProjectCopyText("/source_d875621c124e711067d98474", '迁移预演未能通过；原存档没有变化，请刷新版本后重试。')))
              .finally(() => setPending(false))
          }}
        ><SfProjectMessage id="/source_ad78a19c7d8b2054c37c518f" params={{p0: (pending ? <Loader2 className="is-spinning" aria-hidden="true" /> : <GitBranch aria-hidden="true" />)}} /></button>}
      </article>)}</div>
    </section>
    {error && <p className="open-world-save-settings-error" role="alert">{error}</p>}
    {preview && <section className="open-world-version-migration-preview" data-testid="text-open-world-version-migration-preview">
      <header>
        <div><small><SfProjectMessage id="/source_bc0945a1157d62a3193339c0" /></small><strong><SfProjectMessage id="/source_68a045766d683175e65e65a6" params={{p0: (preview.source.releaseVersion), p1: (preview.target.releaseVersion)}} /></strong></div>
        <ShieldCheck aria-hidden="true" />
      </header>
      <dl>
        <div><dt><SfProjectMessage id="/source_bf6705c67a812fbcd0f807ce" /></dt><dd>{preview.summary.playerLevel}</dd></div>
        <div><dt><SfProjectMessage id="/source_6be6c8248ec61181e81c6aaf" /></dt><dd>{preview.summary.locationLabel}</dd></div>
        <div><dt><SfProjectMessage id="/source_c1e2f28f4b7aa5d71b58aa6d" /></dt><dd>{preview.summary.activeQuestCount}</dd></div>
        <div><dt><SfProjectMessage id="/source_e13198544af83597c4a2a02e" /></dt><dd>{preview.summary.worldMinute}</dd></div>
      </dl>
      {preview.warnings.map(warning => <p key={warning}>{warning}</p>)}
      <label><SfProjectMessage id="/source_055f77d912f29be67415e7d6" params={{p0: (<input
          type="checkbox"
          checked={acknowledged}
          disabled={props.disabled || pending}
          onChange={event => setAcknowledged(event.currentTarget.checked)}
        />)}} /></label>
      <button
        type="button"
        disabled={props.disabled || pending || !acknowledged || !props.onMigrate}
        onClick={() => {
          if (!props.onMigrate) return
          setPending(true)
          setError('')
          void props.onMigrate(
            preview.actionIdentity.targetProductReleaseId,
            preview.previewHash,
          ).catch(() => {
            setError(new SfProjectCopyText("/source_c8fb46d04e784e605d19e406", '迁移提交失败或预演已过期；原存档保持不变，请重新预演。'))
            setPreview(null)
            setAcknowledged(false)
          }).finally(() => setPending(false))
        }}
      ><SfProjectMessage id="/source_52d8c88e67cd66ea9dc28231" params={{p0: (pending ? <Loader2 className="is-spinning" aria-hidden="true" /> : <GitBranch aria-hidden="true" />)}} /></button>
    </section>}
    {!!projection.diagnostics.length && <section className="open-world-version-diagnostics">
      <strong><SfProjectMessage id="/source_a68fa9b62f2e060c9c87d337" /></strong>
      {projection.diagnostics.map((diagnostic, index) => <p key={`${diagnostic.code}:${index}`}>{diagnostic.message}</p>)}
    </section>}
    <p className="open-world-version-migration-boundary"><SfProjectMessage id="/source_f93bf3e47954c732564023c6" params={{p0: (<AlertTriangle aria-hidden="true" />)}} /></p>
  </>
}
