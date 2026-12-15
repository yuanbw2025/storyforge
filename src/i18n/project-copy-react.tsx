import { Fragment, useCallback, useState, type Dispatch, type ReactNode, type SetStateAction } from 'react'
import { useTranslation } from './index'
import { projectCopyTranslator } from './project-copy'
import type { ProjectCopyKey } from './project-copy-core.mjs'

/** Only the software suggestion follows the UI. An explicitly entered value,
 * including an empty string, belongs to the author for this form's lifetime. */
export function useEditableDefault(defaultText: string): readonly [string, Dispatch<SetStateAction<string>>] {
  const [input, setInput] = useState<string>()
  const update = useCallback<Dispatch<SetStateAction<string>>>(next => {
    setInput(current => typeof next === 'function' ? next(current ?? defaultText) : next)
  }, [defaultText])
  return [input ?? defaultText, update]
}

export function useProjectCopy() {
  const { lang } = useTranslation()
  return projectCopyTranslator(lang)
}

/** Existing React values remain nodes; translation only supplies literal text. */
export function ProjectCopyMessage({ id, params = {} }: {
  id: ProjectCopyKey
  params?: Readonly<Record<string, ReactNode>>
}) {
  const copy = useProjectCopy()
  const placeholders = Object.fromEntries(Object.keys(params).map(name => [name, name]))
  const occurrences = new Map<string, number>()
  return <>{copy.parts(id, placeholders).map((part, index) => {
    const count = part.kind === 'parameter' ? occurrences.get(part.name) ?? 0 : 0
    if (part.kind === 'parameter') occurrences.set(part.name, count + 1)
    const key = part.kind === 'literal' ? `literal-${index}` : `parameter-${part.name}-${count}`
    return <Fragment key={key}>{part.kind === 'literal' ? part.text : params[part.name]}</Fragment>
  })}</>
}
