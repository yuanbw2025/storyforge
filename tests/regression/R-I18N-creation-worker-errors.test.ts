import { afterEach, beforeAll, expect, it, vi } from 'vitest'
import { changeLanguage, setLang } from '../../src/i18n'
import { prepareProjectCopyLocale, projectCopyTranslator } from '../../src/i18n/project-copy'
import { ProjectCopyDiagnosticError } from '../../src/i18n/project-copy-value'
import { preserveProjectUiMessage, projectUiMessageText, renderProjectUiMessage } from '../../src/i18n/project-message-state'
import { runAvgAudioGainWorkerV1 } from '../../src/lib/avg/audio-gain-worker-client'
import { executeAvgAudioGainWorkerRequestV1, parseAvgAudioGainWorkerReplyV1, type AvgAudioGainWorkerRequestV1 } from '../../src/lib/avg/audio-gain-worker-protocol'
import { executeAvgAudioDspWorkerRequestV2, parseAvgAudioDspWorkerReplyV2 } from '../../src/lib/avg/audio-dsp-worker-protocol-v2'
import { executeAvgForegroundWorkerRequestV1, parseAvgForegroundWorkerReplyV1 } from '../../src/lib/avg/image-foreground-worker-protocol'
import { executeAvgForegroundWorkerRequestV2, parseAvgForegroundWorkerReplyV2 } from '../../src/lib/avg/image-foreground-worker-protocol-v2'
import { parseAvgRegionCompositeWorkerReplyV1 } from '../../src/lib/avg/image-region-composite-worker-protocol'
import { avgWorkerErrorV1 } from '../../src/lib/avg/worker-diagnostics'

const otherLocales = ['fr', 'de', 'it', 'es'] as const
beforeAll(async () => {
  await Promise.all([changeLanguage('en'), ...otherLocales.map(locale => prepareProjectCopyLocale(locale))])
})
afterEach(() => { vi.unstubAllGlobals(); setLang('zh-CN') })

it('preserves the original failure and renders a held gain error in each selected language without retrying', async () => {
  await changeLanguage('en')
  const post = vi.fn(), stop = vi.fn()
  let original = ''
  vi.stubGlobal('Worker', class {
    onmessage?: (event: { data: unknown }) => void
    terminate = stop
    postMessage(request: AvgAudioGainWorkerRequestV1) {
      post()
      const reply = executeAvgAudioGainWorkerRequestV1({ ...request, version: 0 })
      if (reply.ok) throw Error('Expected invalid test request')
      original = reply.message
      this.onmessage?.({ data: structuredClone({ ...reply, jobId: request.jobId }) })
    }
  })
  const pcm = new Int16Array([1000, -1000, 2000, -2000])
  const error = await runAvgAudioGainWorkerV1({ pcm: pcm.buffer, channelCount: 2, sampleCount: 2,
    gainMilliDb: -6000, recipeHash: 'a'.repeat(64) }).catch((cause: Error) => cause)
  expect(error).toBeInstanceOf(ProjectCopyDiagnosticError)
  if (!(error instanceof Error)) throw Error('Expected a diagnostic')
  expect(error.message).toBe(original)
  const held = preserveProjectUiMessage(error, error.message)
  const display = renderProjectUiMessage(held)
  expect(display()).toBe(projectCopyTranslator('en').text('/source_c2c8eddc9bdd3c153e5a6ed2'))
  for (const locale of otherLocales) {
    const rendered = projectUiMessageText(held, locale)
    expect(rendered).toBe(projectCopyTranslator(locale).text('/source_c2c8eddc9bdd3c153e5a6ed2'))
    expect(rendered).not.toMatch(/\p{Script=Han}|\/source_/u)
  }
  setLang('zh-CN')
  expect(display()).toBe(original)
  expect(post).toHaveBeenCalledTimes(1)
  expect(stop).toHaveBeenCalledTimes(1)
  expect([...pcm]).toEqual([1000, -1000, 2000, -2000])
})

it('transfers nested software messages across all image and audio ports and rejects mismatched metadata', async () => {
  await changeLanguage('en')
  const receive = vi.fn()
  const channel = { onmessage: undefined as undefined | ((event: { data: unknown }) => void), postMessage: receive }
  vi.stubGlobal('self', channel)
  await import('../../src/lib/avg/image-region-composite.worker')
  channel.onmessage!({ data: {} })
  expect(receive).toHaveBeenCalledTimes(1)
  const ports = [
    [executeAvgForegroundWorkerRequestV1({}), parseAvgForegroundWorkerReplyV1],
    [await executeAvgForegroundWorkerRequestV2({}), parseAvgForegroundWorkerReplyV2],
    [receive.mock.calls[0][0] as object, parseAvgRegionCompositeWorkerReplyV1],
    [executeAvgAudioGainWorkerRequestV1({}), parseAvgAudioGainWorkerReplyV1],
    [executeAvgAudioDspWorkerRequestV2({}), parseAvgAudioDspWorkerReplyV2],
  ] as const
  for (const [reply, parse] of ports) {
    const failure = parse(structuredClone(reply))
    if (failure.ok) throw Error('Expected invalid request')
    expect(failure.diagnostic).toBeDefined()
    const error = avgWorkerErrorV1(failure)
    expect(error.message).toBe(failure.message)
    const display = renderProjectUiMessage(preserveProjectUiMessage(error, error.message))
    expect(display()).not.toMatch(/\p{Script=Han}|\/source_/u)
    expect(display()).not.toBe('')
    expect(() => parse({ ...failure, message: 'other text' })).toThrow()
    expect(() => parse({ ...failure, diagnostic: { version: 2 } })).toThrow()
    expect(() => parse({ ...failure, extra: 'unregistered' })).toThrow()
    const legacy = { ...failure, message: 'Original {p0} 诊断' }
    delete legacy.diagnostic
    const parsed = parse(legacy)
    if (parsed.ok) throw Error('Expected untagged diagnostic')
    expect(avgWorkerErrorV1(parsed).message).toBe(legacy.message)
  }
})
