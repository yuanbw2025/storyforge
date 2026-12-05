import { flushPendingEditsV1 } from '../authoring/pending-edit-coordinator'
import { McpActionError } from './authorization'

const LOCK_NAME = 'storyforge-active-author-windows'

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

  async withSavedAuthorState<T>(run: () => Promise<T>): Promise<T> {
    return this.withLiveAuthorState(async () => {
      await flushPendingEditsV1()
      return run()
    })
  }

  async withLiveAuthorState<T>(run: () => Promise<T>): Promise<T> {
    if (!navigator.locks || this.closed.signal.aborted || this.writing || !this.release) {
      throw new McpActionError('conflict', 'StoryForge cannot confirm that its authoring windows are ready.')
    }
    this.writing = true
    this.release()
    this.release = undefined
    try {
      await this.shared
      return await navigator.locks.request(LOCK_NAME, { mode: 'exclusive', ifAvailable: true }, async lock => {
        if (!lock || this.composing || this.closed.signal.aborted) {
          throw new McpActionError('conflict', 'Finish active text composition and close other StoryForge tabs for this profile.')
        }
        return run()
      })
    } finally {
      await this.start()
      this.writing = false
    }
  }
}
