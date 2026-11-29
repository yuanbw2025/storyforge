import { useTranslation } from '../../i18n'
import { inspirationUITranslator } from '../../i18n/inspiration-ui'
import { inspirationCharacterAxesLabelV1 } from '../../i18n/inspiration-presentation'
import {
  ArrowDownToLine,
  BookOpen,
  Check,
  ChevronDown,
  ChevronRight,
  Globe,
  Loader2,
  UserCircle,
} from 'lucide-react'
import type { ReactNode } from 'react'
import type { ReverseCharacter, ReverseResult } from '../../lib/ai/inspiration-reverse'

interface Props {
  result: ReverseResult
  expandedSections: ReadonlySet<string>
  adoptedSections: ReadonlySet<string>
  selectedChars: ReadonlySet<number>
  adopting: boolean
  adoptionLocked?: boolean
  onToggleSection: (key: string) => void
  onToggleCharacter: (index: number) => void
  onAdoptWorldview: () => void
  onAdoptStoryCore: () => void
  onAdoptCharacters: () => void
  onAdoptAll: () => void
}

export default function InspirationSingleResult({
  result,
  expandedSections,
  adoptedSections,
  selectedChars,
  adopting,
  adoptionLocked = false,
  onToggleSection,
  onToggleCharacter,
  onAdoptWorldview,
  onAdoptStoryCore,
  onAdoptCharacters,
  onAdoptAll,
}: Props) {
  const { lang } = useTranslation(), t = inspirationUITranslator(lang)
  const allAdopted = adoptedSections.has('worldview')
    && adoptedSections.has('storyCore')
    && adoptedSections.has('characters')

  return (
    <section className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-sm font-medium text-text-primary">{t('reverseResult')}</h3>
        {!allAdopted && (
          <button
            onClick={onAdoptAll}
            disabled={adopting || adoptionLocked}
            className="flex items-center gap-1 px-3 py-1.5 bg-green-600 text-white rounded text-xs font-medium hover:bg-green-700 disabled:opacity-40 transition-colors"
          >
            {adopting ? <Loader2 className="w-3 h-3 animate-spin" /> : <ArrowDownToLine className="w-3 h-3" />}
            {adoptionLocked ? t('confirmBeforeAdoption') : t('adoptAll')}
          </button>
        )}
      </div>

      <ResultCard
        title={t('worldFoundationDraft')}
        icon={<Globe className="w-4 h-4 text-blue-500" />}
        expanded={expandedSections.has('worldview')}
        onToggle={() => onToggleSection('worldview')}
        adopted={adoptedSections.has('worldview')}
        onAdopt={onAdoptWorldview}
        adopting={adopting}
        adoptionLocked={adoptionLocked}
        adoptLabel={t('adoptWorld')}
      >
        <div className="space-y-2 text-sm">
          {result.worldview.worldOrigin && <FieldRow label={t('worldOrigin')} value={result.worldview.worldOrigin} />}
          {result.worldview.powerHierarchy && <FieldRow label={t('powerHierarchy')} value={result.worldview.powerHierarchy} />}
          {result.worldview.continentLayout && <FieldRow label={t('continentLayout')} value={result.worldview.continentLayout} />}
          {result.worldview.climateByRegion && <FieldRow label={t('climateByRegion')} value={result.worldview.climateByRegion} />}
          {result.history.overview && <FieldRow label={t('worldHistory')} value={result.history.overview} />}
          {result.worldview.races && <FieldRow label={t('races')} value={result.worldview.races} />}
          {result.worldview.factionLayout && <FieldRow label={t('factionLayout')} value={result.worldview.factionLayout} />}
        </div>
      </ResultCard>

      <ResultCard
        title={t('storyCore')}
        icon={<BookOpen className="w-4 h-4 text-purple-500" />}
        expanded={expandedSections.has('storyCore')}
        onToggle={() => onToggleSection('storyCore')}
        adopted={adoptedSections.has('storyCore')}
        onAdopt={onAdoptStoryCore}
        adopting={adopting}
        adoptionLocked={adoptionLocked}
        adoptLabel={t('adoptStory')}
      >
        <div className="space-y-2 text-sm">
          {result.storyCore.logline && <FieldRow label={t('oneLineStory')} value={result.storyCore.logline} highlight />}
          {result.storyCore.theme && <FieldRow label={t('theme')} value={result.storyCore.theme} />}
          {result.storyCore.centralConflict && <FieldRow label={t('centralConflict')} value={result.storyCore.centralConflict} />}
          {result.storyCore.plotPattern && <FieldRow label={t('plotPattern')} value={result.storyCore.plotPattern} />}
          {result.storyCore.mainPlot && <FieldRow label={t('mainPlot')} value={result.storyCore.mainPlot} />}
        </div>
      </ResultCard>

      <ResultCard
        title={t('charactersTitle', { count: result.characters.length })}
        icon={<UserCircle className="w-4 h-4 text-orange-500" />}
        expanded={expandedSections.has('characters')}
        onToggle={() => onToggleSection('characters')}
        adopted={adoptedSections.has('characters')}
        onAdopt={onAdoptCharacters}
        adopting={adopting}
        adoptionLocked={adoptionLocked}
        adoptLabel={t('adoptCharacters', { count: selectedChars.size })}
      >
        <div className="space-y-3">
          {result.characters.map((character, index) => (
            <CharacterCard
              key={index}
              char={character}
              selected={selectedChars.has(index)}
              onToggle={() => onToggleCharacter(index)}
              adopted={adoptedSections.has('characters')}
            />
          ))}
        </div>
      </ResultCard>
    </section>
  )
}

function ResultCard({
  title,
  icon,
  expanded,
  onToggle,
  adopted,
  onAdopt,
  adopting,
  adoptionLocked,
  adoptLabel,
  children,
}: {
  title: string
  icon: ReactNode
  expanded: boolean
  onToggle: () => void
  adopted: boolean
  onAdopt: () => void
  adopting: boolean
  adoptionLocked: boolean
  adoptLabel: string
  children: ReactNode
}) {
  const { lang } = useTranslation(), t = inspirationUITranslator(lang)
  return (
    <div className="border border-border rounded-lg overflow-hidden">
      <div
        className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5 bg-bg-surface cursor-pointer hover:bg-bg-hover transition-colors"
        onClick={onToggle}
      >
        <div className="flex min-w-0 items-center gap-2">
          {expanded ? <ChevronDown className="w-3.5 h-3.5 text-text-muted" /> : <ChevronRight className="w-3.5 h-3.5 text-text-muted" />}
          {icon}
          <span className="break-words text-sm font-medium text-text-primary">{title}</span>
        </div>
        {adopted ? (
          <span className="flex items-center gap-1 text-xs text-green-600">
            <Check className="w-3.5 h-3.5" />{t('adopted')}</span>
        ) : (
          <button
            onClick={event => {
              event.stopPropagation()
              onAdopt()
            }}
            disabled={adopting || adoptionLocked}
            className="flex items-center gap-1 px-2.5 py-1 bg-green-600 text-white rounded text-xs hover:bg-green-700 disabled:opacity-40 transition-colors"
          >
            {adopting ? <Loader2 className="w-3 h-3 animate-spin" /> : <ArrowDownToLine className="w-3 h-3" />}
            {adoptionLocked ? t('confirmBeforeAdoption') : adoptLabel}
          </button>
        )}
      </div>
      {expanded && <div className="px-4 py-3 border-t border-border">{children}</div>}
    </div>
  )
}

function FieldRow({ label, value, highlight }: { label: string; value: string; highlight?: boolean }) {
  const { lang } = useTranslation(), t = inspirationUITranslator(lang)
  return (
    <div>
      <span className="text-xs text-text-muted">{t('fieldLabel', { label })}</span>
      <span data-i18n-origin="model-original" className={`text-text-primary ${highlight ? 'font-medium text-accent' : ''}`}>{value}</span>
    </div>
  )
}

function CharacterCard({
  char,
  selected,
  onToggle,
  adopted,
}: {
  char: ReverseCharacter
  selected: boolean
  onToggle: () => void
  adopted: boolean
}) {
  const { lang } = useTranslation(), t = inspirationUITranslator(lang)
  return (
    <div className={`border rounded-lg p-3 transition-colors ${selected ? 'border-accent bg-accent/10' : 'border-border'}`}>
      <div className="flex items-center gap-2 mb-2">
        {!adopted && (
          <input
            type="checkbox"
            checked={selected}
            onChange={onToggle}
            className="accent-accent"
          />
        )}
        <span data-i18n-origin="model-original" className="text-sm font-medium text-text-primary">{char.name}</span>
        <span className="text-xs px-1.5 py-0.5 bg-bg-hover rounded text-text-muted">
          {inspirationCharacterAxesLabelV1(lang, char)}
        </span>
      </div>
      {char.shortDescription && <p data-i18n-origin="model-original" className="text-xs text-accent mb-1">{char.shortDescription}</p>}
      <div className="grid min-w-0 grid-cols-1 gap-x-4 gap-y-1 break-words text-xs text-text-muted sm:grid-cols-2">
        {char.personality && <span>{t('fieldLabel', { label: t('personality') })}<span data-i18n-origin="model-original">{char.personality}</span></span>}
        {char.motivation && <span>{t('fieldLabel', { label: t('motivation') })}<span data-i18n-origin="model-original">{char.motivation}</span></span>}
        {char.background && <span className="col-span-2">{t('fieldLabel', { label: t('background') })}<span data-i18n-origin="model-original">{char.background}</span></span>}
        {char.arc && <span className="col-span-2">{t('fieldLabel', { label: t('arc') })}<span data-i18n-origin="model-original">{char.arc}</span></span>}
      </div>
    </div>
  )
}
