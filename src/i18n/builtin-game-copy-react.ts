import { useMemo } from 'react'
import { useTranslation } from './index'
import { projectCopyTranslator } from './project-copy'
import { builtinChoiceCopy, builtinChoiceText, builtinGameMetadata, builtinMetadataMessage, type BuiltinGame } from './builtin-game-copy'

export function useBuiltinGameCopy<G extends BuiltinGame>(game: G) {
  const { lang } = useTranslation()
  return useMemo(() => {
    const copy = projectCopyTranslator(lang)
    return {
      ...builtinGameMetadata(game, copy),
      metadataMessage: (pointer: string) => builtinMetadataMessage(game, pointer),
      choice: <T extends Parameters<typeof builtinChoiceCopy>[1]>(value: T) => builtinChoiceCopy(game, value, copy),
      choiceText: (key: string, field: Parameters<typeof builtinChoiceText>[2], value: string | undefined) => builtinChoiceText(game, key, field, value, copy),
    }
  }, [game, lang])
}
