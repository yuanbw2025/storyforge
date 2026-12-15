import { moralAxisColor } from '../character/character-axes'
import type { Character, CharacterRelation } from '../types'

const COLORS: Record<string, string> = {
  family: '#f59e0b', lover: '#ec4899', friend: '#22c55e', rival: '#f97316', enemy: '#ef4444',
  master: '#a78bfa', student: '#60a5fa', ally: '#14b8a6', subordinate: '#94a3b8', other: '#6b7280',
}

const LABELS: Record<string, string> = {
  family: '亲属', lover: '恋人', friend: '朋友', rival: '对手', enemy: '敌人',
  master: '师父', student: '弟子', ally: '盟友', subordinate: '上下级', other: '其他',
}

export const relationshipGraphLegendV1 = Object.entries(COLORS).map(([type, color]) => ({ type, color, label: LABELS[type] }))

export function selectRelationshipGraphRowsV1(projectId: number, worldGroupId: number | null, characters: Character[], relations: CharacterRelation[]) {
  const visibleCharacters = characters.filter(character => character.projectId === projectId
    && (character.isCrossWorld || (character.homeWorldGroupId ?? null) === worldGroupId))
  const characterIds = new Set(visibleCharacters.flatMap(character => character.id == null ? [] : [character.id]))
  const projectRelations = relations.filter(relation => relation.projectId === projectId)
  return { characters: visibleCharacters, relationCount: projectRelations.length,
    relations: projectRelations.filter(relation => characterIds.has(relation.fromCharacterId) && characterIds.has(relation.toCharacterId)) }
}

export function buildRelationshipGraphV1(characters: Character[], relations: CharacterRelation[], labels = LABELS) {
  const nodes = characters.map(character => ({ id: String(character.id), name: character.name,
    role: `${character.roleWeight}/${character.orderAxis}/${character.moralAxis}`, color: moralAxisColor(character.moralAxis) }))
  const links = relations.map(relation => ({ relationId: relation.id, source: String(relation.fromCharacterId), target: String(relation.toCharacterId),
    type: relation.relationType, bidirectional: relation.isBidirectional,
    get label() { return relation.label ?? labels[relation.relationType] ?? relation.relationType },
    color: COLORS[relation.relationType] ?? '#6b7280' }))
  return { nodes, links }
}
