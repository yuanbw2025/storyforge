import type { Character } from '../types'

export function isChapterPerspectiveCharacter(
  character: Pick<Character, 'homeWorldGroupId' | 'isCrossWorld'>,
  multiWorldEnabled: boolean | undefined,
  worldGroupId: number | null,
): boolean {
  return !multiWorldEnabled || character.isCrossWorld === true || (character.homeWorldGroupId ?? null) === worldGroupId
}
