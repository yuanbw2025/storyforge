import { act } from 'react'
import { createRoot } from 'react-dom/client'
import { expect, it } from 'vitest'
import { changeLanguage, prepareLocale } from '../../src/i18n'
import { ProjectCopyText, projectCopyParts } from '../../src/i18n/project-copy-value'
import { AuthorTextReview } from '../../src/components/settings/mcp-approval/Manuscript'

Reflect.set(globalThis, 'IS_REACT_ACT_ENVIRONMENT', true)

it('redisplays pending consent in the selected language while preserving matching author text and request values', async () => {
  const transcript = '本次麦克风识别文字'
  const label = new ProjectCopyText('/source_0e1f8d9a477229e2acab0079', transcript)
  const proposal = new ProjectCopyText('/source_57d99d93ea0b345f3fb907a8', '将这份识别文字交给当前 MCP 连接。')
  const service = new ProjectCopyText('/source_6efdf180758a54427a42cb4f', '助手设置中已配置的识别服务')
  const microphone = new ProjectCopyText('/source_c36f1b54593800b145a62a43',
    `使用当前设备麦克风，录音由${service}处理。识别文字进入当前输入框供编辑。`, { p0: service })
  const witness = '$& {p0} <原文>'
  const edit = { fields: [
    { label, value: transcript, proposed: proposal },
    { label: projectCopyParts([label, ' · ', witness]), value: proposal.original, proposed: microphone },
  ] }
  const host = document.createElement('div')
  const root = createRoot(host)
  const labels = new Set<string>()
  try {
    const locales = ['zh-CN', 'en', 'fr', 'de', 'it', 'es'] as const
    await Promise.all(locales.map(locale => prepareLocale(locale)))
    await act(async () => { await changeLanguage('zh-CN'); root.render(<AuthorTextReview edit={edit} zh />) })
    for (const locale of locales) {
      await act(async () => { await changeLanguage(locale) })
      const values = Array.from(host.querySelectorAll('pre'), node => node.textContent)
      expect(values).toEqual([transcript, proposal.formatNative(locale), proposal.original, microphone.formatNative(locale)])
      expect(values[3]).toContain(service.formatNative(locale))
      expect(host.textContent).toContain(label.formatNative(locale) + ' · ' + witness)
      if (locale === 'en') expect(values[1]).toEqual('Share this transcript with the current MCP connection.')
      labels.add(label.formatNative(locale))
      expect(edit.fields[0].label).toBe(label)
      expect(String(label)).toBe(transcript)
    }
    expect(labels.size).toBe(6)
  } finally {
    await act(async () => { root.unmount(); await changeLanguage('zh-CN') })
  }
})
