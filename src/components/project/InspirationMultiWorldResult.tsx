import { useTranslation } from '../../i18n'
import { inspirationUITranslator } from '../../i18n/inspiration-ui'
import { inspirationCharacterAxesLabelV1, inspirationWorldTypeLabelV1 } from '../../i18n/inspiration-presentation'
import { ArrowDownToLine, BookOpen, Check, Globe, Loader2, UserCircle } from 'lucide-react'
import type { ReverseMultiWorldResult } from '../../lib/ai/inspiration-reverse'

interface Props {
  result: ReverseMultiWorldResult
  adopted: boolean
  adopting: boolean
  adoptionLocked?: boolean
  onAdopt: () => void
}

export default function InspirationMultiWorldResult({
  result,
  adopted,
  adopting,
  adoptionLocked = false,
  onAdopt,
}: Props) {
  const { lang } = useTranslation(), t = inspirationUITranslator(lang)
  return (
    <section className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-sm font-medium text-text-primary">{t('multiTitle', { count: result.worlds.length })}</h3>
        <button
          onClick={onAdopt}
          disabled={adopting || adopted || adoptionLocked}
          className="flex items-center gap-1 px-3 py-1.5 bg-green-600 text-white rounded text-xs font-medium hover:bg-green-700 disabled:opacity-40 transition-colors"
        >
          {adopting ? <Loader2 className="w-3 h-3 animate-spin" /> : adopted ? <Check className="w-3 h-3" /> : <ArrowDownToLine className="w-3 h-3" />}
          {adopted ? t('adopted') : adoptionLocked ? t('confirmBeforeAdoption') : t('createWorlds')}
        </button>
      </div>

      <div className="bg-bg-surface border border-border rounded-lg p-3 space-y-1 text-sm">
        <div className="flex items-center gap-1.5 text-xs font-medium text-text-secondary mb-1">
          <BookOpen className="w-3.5 h-3.5" />{t('storyLine')}</div>
        {result.storyCore.logline && <FieldRow label={t('oneLine')} value={result.storyCore.logline} />}
        {result.storyCore.mainPlot && <FieldRow label={t('mainPlot')} value={result.storyCore.mainPlot} />}
        {result.storyCore.centralConflict && <FieldRow label={t('centralConflict')} value={result.storyCore.centralConflict} />}
      </div>

      {result.worlds.map((world, index) => (
        <div key={index} className="bg-bg-surface border border-border rounded-lg p-3 space-y-1 text-sm">
          <div className="flex items-center gap-1.5 text-xs font-medium text-text-secondary mb-1">
            <Globe className="w-3.5 h-3.5" /> <span data-i18n-origin="model-original">{world.name}</span>
            <span className="text-[10px] px-1.5 py-0.5 rounded-full bg-bg-elevated text-text-muted">{inspirationWorldTypeLabelV1(lang, world.type)}</span>
          </div>
          {world.worldOrigin && <FieldRow label={t('worldOrigin')} value={world.worldOrigin} />}
          {world.powerHierarchy && <FieldRow label={t('powerHierarchy')} value={world.powerHierarchy} />}
          {world.historyOverview && <FieldRow label={t('worldHistory')} value={world.historyOverview} />}
          {world.factionLayout && <FieldRow label={t('factionLayout')} value={world.factionLayout} />}
          {world.entryCondition && <FieldRow label={t('entryCondition')} value={world.entryCondition} />}
          {world.powerRestriction && <FieldRow label={t('powerRestriction')} value={world.powerRestriction} />}
        </div>
      ))}

      {result.characters.length > 0 && (
        <div className="bg-bg-surface border border-border rounded-lg p-3 space-y-1.5 text-sm">
          <div className="flex items-center gap-1.5 text-xs font-medium text-text-secondary mb-1">
            <UserCircle className="w-3.5 h-3.5" /> {t('charactersTitle', { count: result.characters.length })}
          </div>
          {result.characters.map((character, index) => (
            <div key={index} className="text-xs">
              <span data-i18n-origin="model-original" className="text-text-primary font-medium">{character.name}</span>
              <span className="text-text-muted"> · {inspirationCharacterAxesLabelV1(lang, character)}</span>
              {character.isCrossWorld
                ? <span className="ml-1 text-accent">{t('crossWorld')}</span>
                : character.homeWorld && <span data-i18n-origin="model-original" className="ml-1 text-text-muted">@{character.homeWorld}</span>}
              {character.shortDescription && <span data-i18n-origin="model-original" className="text-text-muted"> — {character.shortDescription}</span>}
            </div>
          ))}
        </div>
      )}

      {adopted && (
        <p className="text-xs text-green-400">
          {t('worldsCreated', { count: result.worlds.length })}
        </p>
      )}
    </section>
  )
}

function FieldRow({ label, value }: { label: string; value: string }) {
  const { lang } = useTranslation(), t = inspirationUITranslator(lang)
  return (
    <div>
      <span className="text-xs text-text-muted">{t('fieldLabel', { label })}</span>
      <span data-i18n-origin="model-original" className="text-text-primary">{value}</span>
    </div>
  )
}
