import { ProjectCopyText } from '../../i18n/project-copy-value'
import { flushPendingEditsV1 } from '../authoring/pending-edit-coordinator'
import { McpActionError } from './action-error'

const LOCK_NAME = 'storyforge-active-author-windows'
// Desktop approvals can finish after their original IDE connection is closed.
const desktopApprovals = new Map<string, { installsUpdate: boolean; done: Promise<void> }>()
let desktopRestart: { id: string; cancel: () => void; releaseInput: () => void } | undefined

export function trackDesktopMcpApproval(id: string, installsUpdate: boolean): (() => void) | undefined {
  if (!window.storyforgeClient?.onRestartPreparation) return () => {}
  if (desktopRestart || desktopApprovals.has(id)) return undefined
  let settle = () => {}
  const done = new Promise<void>(resolve => { settle = () => resolve() })
  desktopApprovals.set(id, { installsUpdate, done })
  return () => { desktopApprovals.delete(id); settle() }
}

export class McpAuthorWindow {
  private release?: () => void
  private shared?: Promise<void>
  private readonly closed = new AbortController()
  private writing = false
  private composing = false

  private startComposition = () => { this.composing = true }
  private endComposition = () => { this.composing = false }

  constructor() {
    window.addEventListener('compositionstart', this.startComposition, true)
    window.addEventListener('compositionend', this.endComposition, true)
  }

  async start() {
    if (!navigator.locks || this.closed.signal.aborted) return
    await new Promise<void>(resolve => {
      this.shared = navigator.locks.request(LOCK_NAME, { mode: 'shared', signal: this.closed.signal }, async () => {
        // The browser can grant the lock before it runs this callback. An
        // unmounted window must release a grant whose callback arrives later.
        if (this.closed.signal.aborted) {
          resolve()
          return
        }
        await new Promise<void>(release => { this.release = release; resolve() })
      }).then(() => {}, () => resolve())
    })
  }

  close() {
    this.closed.abort()
    this.release?.()
    window.removeEventListener('compositionstart', this.startComposition, true)
    window.removeEventListener('compositionend', this.endComposition, true)
  }

  listenForDesktopRestart() {
    const subscribe = window.storyforgeClient?.onRestartPreparation
    if (!subscribe) return () => {}
    let ownAttempt: string | undefined
    const resume = (id: string) => {
      if (desktopRestart?.id !== id || ownAttempt !== id) return
      const attempt = desktopRestart
      desktopRestart = undefined
      ownAttempt = undefined
      attempt.releaseInput()
      attempt.cancel()
    }
    const unsubscribe = subscribe(async ({ id, installOperationId }) => {
      if (desktopRestart || this.closed.signal.aborted) return false
      let cancel = () => {}
      const cancelled = new Promise<boolean>(resolve => { cancel = () => resolve(false) })
      const attempt = { id, cancel, releaseInput: () => {} }
      desktopRestart = attempt
      ownAttempt = id
      const waitForSavedEdits = async () => {
        const running = [...desktopApprovals.entries()].filter(([operationId, approval]) =>
          operationId !== installOperationId || !approval.installsUpdate)
        await Promise.all(running.map(([, approval]) => approval.done))
        if (desktopRestart !== attempt || this.composing || this.closed.signal.aborted) return false
        // Keep the saved draft current while the native updater verifies the installer.
        const body = document.body
        if (!body.hasAttribute('inert')) {
          body.setAttribute('inert', '')
          attempt.releaseInput = () => { body.removeAttribute('inert') }
        }
        await flushPendingEditsV1()
        return desktopRestart === attempt && !this.composing && !this.closed.signal.aborted
      }
      return Promise.race([cancelled, waitForSavedEdits().catch(() => false)])
    }, resume)
    return () => {
      unsubscribe()
      if (ownAttempt) resume(ownAttempt)
    }
  }

  async withSavedAuthorState<T>(run: () => Promise<T>): Promise<T> {
    return this.withLiveAuthorState(async () => {
      await flushPendingEditsV1()
      return run()
    })
  }

  async withLiveAuthorState<T>(run: () => Promise<T>): Promise<T> {
    if (!navigator.locks || this.closed.signal.aborted || this.writing || !this.release) {
      throw new McpActionError('conflict', new ProjectCopyText('/source_acb528666e3113e155366784', 'StoryForge cannot confirm that its authoring windows are ready.'))
    }
    this.writing = true
    this.release()
    this.release = undefined
    try {
      await this.shared
      return await navigator.locks.request(LOCK_NAME, { mode: 'exclusive', ifAvailable: true }, async lock => {
        if (!lock || this.composing || this.closed.signal.aborted) {
          throw new McpActionError('conflict', new ProjectCopyText('/source_e450d83c76060348f21ed5c8', 'Finish active text composition and close other StoryForge tabs for this profile.'))
        }
        return run()
      })
    } finally {
      await this.start()
      this.writing = false
    }
  }
}
