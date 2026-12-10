import { useCallback, useEffect, useRef, useState } from 'react'
import { useTranslation } from '../../i18n'
import { NodeContextLanguageErrorV1 } from '../../i18n/node-context-source'
import { preserveProjectUiMessage, useProjectMessageState } from '../../i18n/project-message-state'
import { buildRagLibrary, ragLibraryFieldLabelForDisplay, readRecentRagRecalls, type RecentRagRecall } from '../../lib/retrieval/rag-library'
import type { RagLibraryEntry } from '../../lib/types'

interface LibraryInput {
  projectId: number
  worldGroupId: number | null
  includeRecent?: boolean
}

/** Read-only UI projection. Policies and callbacks continue to use canonical IDs. */
export function useRagLibrary({ projectId, worldGroupId, includeRecent = false }: LibraryInput) {
  const { lang } = useTranslation()
  const input = { projectId, worldGroupId, locale: lang, includeRecent }
  const current = useRef(input)
  current.current = input
  const generation = useRef({ value: 0 })
  const [snapshot, setSnapshot] = useState<{
    input: typeof input
    entries: RagLibraryEntry[]
    recalls: RecentRagRecall[]
  } | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useProjectMessageState('')
  const reload = useCallback(async () => {
    const captured = current.current
    const ticket = ++generation.current.value
    const isCurrent = () => ticket === generation.current.value
      && captured.projectId === current.current.projectId
      && captured.worldGroupId === current.current.worldGroupId
      && captured.locale === current.current.locale
      && captured.includeRecent === current.current.includeRecent
    setLoading(true)
    setError('')
    try {
      const [library, recalls] = await Promise.all([
        buildRagLibrary({ projectId: captured.projectId, worldGroupId: captured.worldGroupId, locale: captured.locale }),
        captured.includeRecent ? readRecentRagRecalls(captured.projectId) : Promise.resolve([]),
      ])
      if (!isCurrent()) return
      const entries = captured.locale === 'zh-CN'
        ? library.map(entry => ({ ...entry, fieldLabel: ragLibraryFieldLabelForDisplay(entry, captured.locale) }))
        : library.map(entry => {
        const presentation = entry.presentation
        if (!presentation || presentation.locale !== captured.locale
          || typeof presentation.sourceLabel !== 'string' || typeof presentation.title !== 'string'
          || typeof presentation.fieldLabel !== 'string') throw new NodeContextLanguageErrorV1('errorPresentation')
        return { ...entry, sourceLabel: presentation.sourceLabel, title: presentation.title,
          fieldLabel: presentation.fieldLabel, content: presentation.content }
      })
      setSnapshot({ input: captured, entries, recalls })
    } catch (reason) {
      if (!isCurrent()) return
      setSnapshot({ input: captured, entries: [], recalls: [] })
      setError(preserveProjectUiMessage(reason, reason instanceof Error ? reason.message : String(reason)))
    } finally {
      if (isCurrent()) setLoading(false)
    }
  }, [setError])

  useEffect(() => {
    const active = generation.current
    void reload()
    return () => { active.value++ }
  }, [projectId, worldGroupId, lang, includeRecent, reload])

  const matches = snapshot?.input.projectId === projectId && snapshot.input.worldGroupId === worldGroupId
    && snapshot.input.locale === lang && snapshot.input.includeRecent === includeRecent
  return { entries: matches ? snapshot.entries : [], recalls: matches ? snapshot.recalls : [],
    loading: loading || !matches, error, reload, lang }
}
