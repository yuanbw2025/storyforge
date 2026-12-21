import { useTranslation } from '../../i18n'
import { characterUiTranslator } from '../../i18n/character-ui'
import { stateFieldsFailureText } from '../../i18n/state-card'
import type { AuthorSaveFailure } from '../../i18n/author-save'
import MasterFailure from '../agent/MasterFailure'
/**
 * 角色动态状态面板 — Phase 23.1
 *
 * 在角色卡片下方展示该角色的当前状态（来自状态卡系统），
 * 包括：位置、实力等级、持有物品、近期事件等。
 */
import { useEffect, useState } from 'react'
import { liveQuery } from 'dexie'
import { MapPin, Zap, Package, History, Swords } from 'lucide-react'
import { db } from '../../lib/db/schema'
import { assertRecordInScope, readOwnedRows, resolveReadScopeLike } from '../../lib/workspace/scope'
import { parseFields } from '../../lib/types/state-card'
import type { Chapter, StateCard, WorkspaceScope } from '../../lib/types'

interface Props {
  scope: WorkspaceScope
  characterId: number | undefined
  characterName: string
}

/** 状态字段图标映射 */
function getFieldIcon(key: string) {
  const label = key.normalize('NFC').toLowerCase()
  const words = ` ${label.replace(/[^\p{L}\p{M}\p{N}]+/gu, ' ')} `
  if (/位置|地点|location/.test(label) || / (?:emplacement|lieu|position|standort|aufenthaltsort|luogo|posizione|ubicación|lugar) /.test(words)) return MapPin
  if (/实力|境界|等级|level/.test(label) || / (?:niveau|stufe|rang|livello|nivel|grado) /.test(words)) return Zap
  if (/物品|装备|持有|item/.test(label) || / (?:objets|inventaire|équipement|gegenstände|ausrüstung|inventar|oggetti|attrezzatura|equipaggiamento|inventario|objetos|equipamiento) /.test(words)) return Package
  if (/战斗|战力|技能/.test(label) || / (?:combat|combate|kampf|kampfstärke|fertigkeiten|compétences|combattimento|abilità|habilidades|destrezas) /.test(words)) return Swords
  return History
}

export default function CharacterStatusPanel({ scope, characterId, characterName }: Props) {
  const { lang } = useTranslation(), t = characterUiTranslator(lang)
  const { projectId, worldId, workId } = scope
  const key = `${projectId}:${worldId}:${workId}:${characterId}:${characterName}`
  const [readback, setReadback] = useState<{ key: string; card: StateCard | null; chapter: Chapter | null; failure?: AuthorSaveFailure } | null>(null)
  useEffect(() => {
    const subscription = liveQuery(async () => {
      const frozenScope = await resolveReadScopeLike({ projectId, worldId, workId })
      const character = characterId == null ? null : await db.characters.get(characterId)
      if (!character || character.name !== characterName || !await assertRecordInScope(frozenScope, 'characters', character, { owner: 'world' })) {
        return { key, card: null, chapter: null }
      }
      const card = (await readOwnedRows<StateCard>(frozenScope, 'stateCards', { owner: 'work' }))
        .find(card => card.category === 'character' && card.entityName === characterName) ?? null
      const chapter = card?.lastChapterId ? await db.chapters.get(card.lastChapterId) : null
      return { key, card, chapter: chapter && await assertRecordInScope(frozenScope, 'chapters', chapter, { owner: 'work' }) ? chapter : null }
    }).subscribe({ next: setReadback, error: cause => setReadback({ key, card: null, chapter: null, failure: { cause } }) })
    return () => subscription.unsubscribe()
  }, [projectId, worldId, workId, characterId, characterName, key])

  const stateCard = readback?.key === key ? readback.card : null
  const sourceChapter = readback?.key === key ? readback.chapter : null
  if (readback?.key === key && readback.failure) return <MasterFailure className="text-xs text-error" cause={readback.failure.cause} message={t('errorStateRead')} />
  if (!stateCard) return null

  let fields: ReturnType<typeof parseFields>
  try { fields = parseFields(stateCard.fields) }
  catch (cause) {
    return <MasterFailure className="mt-2 text-xs text-error" cause={cause} message={stateFieldsFailureText(lang, cause) ?? t('errorStateFields')}><p>{t('stateRepair')}</p></MasterFailure>
  }
  if (fields.length === 0) return null

  return (
    <div className="mt-2 p-2 bg-bg-elevated/50 rounded-lg border border-border/50">
      <p className="text-[10px] text-text-muted font-medium mb-1.5 uppercase tracking-wide">
        {t('currentState')}
      </p>
      <div className="space-y-1">
        {fields.map((f, i) => {
          const Icon = getFieldIcon(f.key)
          return (
            <div key={i} className="flex items-start gap-1.5 text-xs">
              <Icon className="w-3 h-3 text-text-muted flex-shrink-0 mt-0.5" />
              <span className="text-text-muted flex-shrink-0">{f.key}：</span>
              <span className="text-text-secondary">{f.value}</span>
            </div>
          )
        })}
      </div>
      {sourceChapter?.projectId === projectId && sourceChapter.id === stateCard.lastChapterId && (
        <p className="mt-1 text-[10px] text-text-muted">
          {t('lastUpdated', { title: sourceChapter.title })}
        </p>
      )}
    </div>
  )
}
