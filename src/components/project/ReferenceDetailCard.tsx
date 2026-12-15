import { useTranslation } from '../../i18n'
import {getProjectCopy as getSfHelperCopy} from "../../i18n/project-copy-browser"
import {getLang as getSfDisplayLocale} from "../../i18n"
import { useProjectCopy as useSfDisplayCopy } from "../../i18n/project-copy-react"
import { ProjectCopyMessage as SfProjectMessage2, useProjectCopy as useSfProjectCopy2 } from "../../i18n/project-copy-react"
import { ProjectCopyMessage as SfProjectMessage, useProjectCopy as useSfProjectCopy } from "../../i18n/project-copy-react"
import { useEffect, useMemo, useState } from 'react'
import { ProjectCopyText } from '../../i18n/project-copy-value'
import { useProjectMessageState, preserveProjectUiMessage } from '../../i18n/project-message-state'
import {
  BookMarked,
  ChevronDown,
  ChevronRight,
  Globe,
  ListTree,
  Microscope,
  Trash2,
  Users2,
} from 'lucide-react'
import type { Reference, ReferenceType } from '../../lib/types'
import { InlineInput, InlineTextarea } from '../shared/InlineEdit'
import ReferenceDeepAnalysisTab from './ReferenceDeepAnalysisTab'
import { useAuthorRecordSavesV1 } from '../shared/AuthorRecordSaveScope'
import type { LocalSaveAckV1, LocalSaveIntentV1 } from '../../lib/authoring/local-save-evidence'
import { flushPendingEditsV1 } from '../../lib/authoring/pending-edit-coordinator'
import { projectImportedReferenceV1, type ImportedReferenceOutlineNodeV1, type ImportedReferenceViewV1 } from '../../lib/reference-analysis/imported-reference-view'
import {
  REFERENCE_GLYPH_COLORS,
  REFERENCE_TYPE_CONFIG,
} from './reference-view'



type DetailTab = 'worldview' | 'characters' | 'outline' | 'deep-analysis' | 'info'

interface Props {
  reference: Reference
  referenceIndex: number
  onUpdate: (data: Partial<Reference>, confirmation?: LocalSaveIntentV1) => void | Promise<void | LocalSaveAckV1>
  onDelete: () => void
}

export default function ReferenceDetailCard({ reference, referenceIndex, onUpdate, onDelete }: Props) {
  const sfProjectCopy = useSfProjectCopy()

  const { lang } = useTranslation()
  const data = reference.importedData
  const glyphColor = REFERENCE_GLYPH_COLORS[referenceIndex % REFERENCE_GLYPH_COLORS.length]
  const config = REFERENCE_TYPE_CONFIG[reference.type]
  const { worldview: worldviewEntries = [], characters = [], outline = [] } =
    useMemo(() => projectImportedReferenceV1(data, undefined, lang), [data, lang])

  const availableTabs = useMemo(() => {
    const tabs: { key: DetailTab; label: string; icon: React.ComponentType<{ className?: string }>; count?: number }[] = [
      { key: 'deep-analysis', label: sfProjectCopy.text("/source_8cf96513736c1f70c9190777"), icon: Microscope },
    ]
    if (data) {
      if (worldviewEntries.length > 0) tabs.push({ key: 'worldview', label: sfProjectCopy.text("/source_6c4144d9addce6c7447b9682"), icon: Globe, count: worldviewEntries.length })
      if (characters.length > 0) tabs.push({ key: 'characters', label: sfProjectCopy.text("/source_acae74bd42b4e88a0af84292"), icon: Users2, count: characters.length })
      if (outline.length > 0) tabs.push({ key: 'outline', label: sfProjectCopy.text("/source_dbd2d7ec9164bc7885374631"), icon: ListTree, count: outline.length })
    }
    tabs.push({ key: 'info', label: sfProjectCopy.text("/source_0b8d5fe02654193d867ff6cf"), icon: BookMarked })
    return tabs
  }, [characters.length, data, outline.length, worldviewEntries.length, sfProjectCopy])
  const [activeTab, setActiveTab] = useState<DetailTab>(availableTabs[0]?.key || 'info')
  const [navigationError, setNavigationError] = useProjectMessageState('')

  useEffect(() => {
    const validTabs = availableTabs.map(tab => tab.key)
    if (!validTabs.includes(activeTab)) setActiveTab(validTabs[0] || 'info')
  }, [activeTab, availableTabs])

  return (
    <div className="space-y-4">
      <div className="flex items-start gap-4">
        <div className={`w-14 h-14 rounded-xl flex items-center justify-center text-2xl font-serif font-bold shrink-0 ${glyphColor}`}>
          {reference.title.charAt(0)}
        </div>
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-1.5 text-xs mb-0.5">
            <span className={`px-1.5 py-0.5 rounded text-[10px] font-medium border ${config.color}`}>{config.label}</span>
            {data && (
              <span className="text-[10px] px-1.5 py-0.5 rounded border border-blue-400/30 text-blue-400 bg-blue-400/10"><SfProjectMessage2 id="/source_94a86172c9480ac714be9885" /></span>
            )}
          </div>
          <h3 className="text-xl font-bold font-serif text-text-primary">{reference.title}</h3>
          {reference.author && <p className="text-sm text-text-muted">{reference.author}</p>}
          {data?.sourceFilename && (
            <p className="text-[10px] text-text-muted mt-0.5"><SfProjectMessage id="/source_343aff9c52879da03a827a5f" params={{p0: (data.sourceFilename), p1: (data.importedAt && getSfHelperCopy().text("/source_7af051d93f1d47f608427190",{p0:(`${(new Date(data.importedAt).toLocaleString(getSfDisplayLocale()))}`)}))}} /></p>
          )}
        </div>
        <button onClick={onDelete} className="p-1.5 text-text-muted hover:text-error rounded transition-colors shrink-0" aria-label={sfProjectCopy.text("/source_d3a7664078d128a6e433437a")}>
          <Trash2 className="w-4 h-4" />
        </button>
      </div>

      {availableTabs.length > 1 && (
        <div className="flex gap-1 border-b border-border pb-0">
          {availableTabs.map(tab => {
            const Icon = tab.icon
            return (
              <button
                key={tab.key}
              onClick={() => { void flushPendingEditsV1().then(() => { setActiveTab(tab.key); setNavigationError('') }).catch(error => setNavigationError(preserveProjectUiMessage(error, error instanceof Error ? error.message : new ProjectCopyText("/source_e1ae6a6812a417b1cc5d9341", '参考输入尚未保存。')))) }}
                aria-pressed={activeTab === tab.key}
                className={`flex items-center gap-1.5 px-3 py-2 text-xs rounded-t transition-colors border-b-2 ${
                  activeTab === tab.key
                    ? 'border-accent text-accent font-medium'
                    : 'border-transparent text-text-muted hover:text-text-secondary'
                }`}
              >
                <Icon className="w-3.5 h-3.5" /> {tab.label}
                {tab.count != null && <span className="opacity-60">({tab.count})</span>}
              </button>
            )
          })}
        </div>
      )}

      <div>
        {navigationError && <p role="alert" className="text-sm text-error">{navigationError}</p>}
        {activeTab === 'info' && <ReferenceInfoTab reference={reference} onUpdate={onUpdate} />}
        {activeTab === 'worldview' && <ReferenceWorldviewTab entries={worldviewEntries} />}
        {activeTab === 'characters' && <ReferenceCharactersTab characters={characters} />}
        {activeTab === 'outline' && <ReferenceOutlineTab outline={outline} />}
        {activeTab === 'deep-analysis' && <ReferenceDeepAnalysisTab reference={reference} />}
      </div>
    </div>
  )
}

function ReferenceInfoTab({ reference, onUpdate }: Pick<Props, 'reference' | 'onUpdate'>) {
  const sfProjectCopy3 = useSfProjectCopy2()

  const sfProjectCopy2 = useSfProjectCopy()

  const localSave = useAuthorRecordSavesV1('references', reference)
  return (
    <div className="space-y-0 divide-y divide-border/40">
      <ReferenceInfoRow label={sfProjectCopy3.text("/source_2d1fa0952a814b79353f4e49")}>
        <InlineInput value={reference.title} onChange={value => onUpdate({ title: value })} className="text-sm font-medium text-text-primary" />
      </ReferenceInfoRow>
      <ReferenceInfoRow label={sfProjectCopy3.text("/source_60f7e8b8869c6ddca0cde554")}>
        <InlineInput value={reference.author} onChange={value => onUpdate({ author: value })} placeholder={sfProjectCopy2.text("/source_a14634face3f23ac8359dd84")} className="text-sm text-text-primary" />
      </ReferenceInfoRow>
      <ReferenceInfoRow label={sfProjectCopy3.text("/source_7b656ed69c4053d6ec19aeb6")}>
        <select value={reference.type} onChange={event => onUpdate({ type: event.target.value as ReferenceType })}
          aria-label={sfProjectCopy2.text("/source_e02dd4d24e8f57b7d1dd0485")} className="bg-bg-elevated border border-border rounded px-2 py-1 text-xs text-text-primary focus:outline-none focus:border-accent">
          <option value="story"><SfProjectMessage id="/source_1a46a577f406d92cd318ede6" /></option>
          <option value="style"><SfProjectMessage id="/source_458113a12520256326c16c89" /></option>
          <option value="historical"><SfProjectMessage id="/source_cd6e4d84ed8423cd49928bab" /></option>
        </select>
      </ReferenceInfoRow>
      <ReferenceInfoRow label={sfProjectCopy2.text("/source_3b9a41a31183145408992967")}>
        <InlineTextarea localSave={localSave('note')} markdownRead value={reference.note} onChange={(value, confirmation) => confirmation ? onUpdate({ note: value }, confirmation) : onUpdate({ note: value })} placeholder={sfProjectCopy2.text("/source_aadcfbacd1f3f8f3e4098955")} />
      </ReferenceInfoRow>
    </div>
  )
}

function ReferenceInfoRow({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex gap-4 py-3">
      <span className="w-16 shrink-0 text-xs text-text-muted pt-0.5 text-right">{label}</span>
      <div className="flex-1 min-w-0">{children}</div>
    </div>
  )
}

function ReferenceWorldviewTab({ entries }: { entries: [string, string][] }) {
 const sfDisplayCopy=useSfDisplayCopy()
const WORLDVIEW_LABELS: Record<string, string> = {
  worldOrigin: sfDisplayCopy.text("/source_7c2de9530df8b5e698ad9d6c"),
  powerHierarchy: sfDisplayCopy.text("/source_c10c4cc8fb71a911005248a6"),
  worldStructure: sfDisplayCopy.text("/source_7a7207bc4944699e5efe2e56"),
  worldDimensions: sfDisplayCopy.text("/source_d3d2d4db39bd7d642785bb13"),
  continentLayout: sfDisplayCopy.text("/source_dd26bb511e65e5885cea53c1"),
  regionDimensions: sfDisplayCopy.text("/source_d5fb2675432b62f625c463e8"),
  mountainsRivers: sfDisplayCopy.text("/source_2d5a90ec3b7874ffc08517c8"),
  climateByRegion: sfDisplayCopy.text("/source_5a9ff0c17ac8835b9028a9a2"),
  geographyOverview: sfDisplayCopy.text("/source_74d2d8023c1272e931783032"),
  historyOverview: sfDisplayCopy.text("/source_d3e10e5889a7dcdbd7a0be21"),
  races: sfDisplayCopy.text("/source_d6412a8b23b2db1c0a952923"),
  factionLayout: sfDisplayCopy.text("/source_1cd6a45fc0c01d2321a15204"),
  politicsOverview: sfDisplayCopy.text("/source_5852bb6f9891f29c5d2332c1"),
  economyOverview: sfDisplayCopy.text("/source_b5661e44d5b369e3323434fd"),
  cultureOverview: sfDisplayCopy.text("/source_6e30afe724c97a57ddad1761"),
  internalConflicts: sfDisplayCopy.text("/source_c19e3aea4b27311303cec650"),
  itemDesign: sfDisplayCopy.text("/source_3209824be3c819f341fc6fa5"),
}

  return (
    <div className="space-y-0 divide-y divide-border/40">
      {entries.map(([key, value], index) => (
        <div key={index} className="flex gap-4 py-3">
          <span className="w-24 shrink-0 text-xs text-accent pt-0.5 text-right font-medium">{WORLDVIEW_LABELS[key] || key}</span>
          <div className="flex-1 min-w-0 text-sm text-text-primary leading-relaxed whitespace-pre-wrap">{value}</div>
        </div>
      ))}
    </div>
  )
}

function ReferenceCharactersTab({ characters }: { characters: ImportedReferenceViewV1['characters'] }) {
  const [expanded, setExpanded] = useState<number | null>(null)
  return (
    <div className="space-y-0.5">
      {characters.map(({ name, role, shortDescription, details }, index) => {
        const isExpanded = expanded === index
        return (
          <div key={index}>
            <button onClick={() => setExpanded(isExpanded ? null : index)}
              className={`w-full flex items-center gap-2.5 px-2 py-2 rounded-lg text-left transition-all ${isExpanded ? 'bg-accent/8' : 'hover:bg-bg-hover'}`}>
              <span className={`w-8 h-8 rounded-full flex items-center justify-center text-sm font-bold shrink-0 ${REFERENCE_GLYPH_COLORS[index % REFERENCE_GLYPH_COLORS.length]}`}>{name.charAt(0)}</span>
              <div className="flex-1 min-w-0">
                <p className="text-sm font-medium text-text-primary">{name}</p>
                {shortDescription && <p className="text-[10px] text-text-muted truncate">{shortDescription}</p>}
              </div>
              {role && <span className="text-[10px] px-1.5 py-0.5 rounded border border-border text-text-muted shrink-0">{role}</span>}
              {isExpanded ? <ChevronDown className="w-3.5 h-3.5 text-text-muted shrink-0" /> : <ChevronRight className="w-3.5 h-3.5 text-text-muted shrink-0" />}
            </button>
            {isExpanded && details.length > 0 && (
              <div className="ml-12 space-y-0 divide-y divide-border/30 mb-2">
                {details.map(({ field, label, value }) => (
                  <div key={field} className="flex gap-4 py-2">
                    <span className="w-12 shrink-0 text-xs text-text-muted text-right">{label}</span>
                    <div className="flex-1 text-sm text-text-primary leading-relaxed whitespace-pre-wrap">{value}</div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )
      })}
    </div>
  )
}

function ReferenceOutlineTab({ outline }: { outline: ImportedReferenceOutlineNodeV1[] }) {
  return <div className="space-y-1">{outline.map((node, index) => <ReferenceOutlineNode key={index} node={node} depth={0} />)}</div>
}

function ReferenceOutlineNode({ node: { title, summary, children }, depth }: { node: ImportedReferenceOutlineNodeV1; depth: number }) {
  const [collapsed, setCollapsed] = useState(depth > 1)
  return (
    <div style={{ paddingLeft: depth * 16 }}>
      <button onClick={() => children.length > 0 && setCollapsed(current => !current)}
        className="w-full text-left flex items-center gap-1.5 py-1.5 px-2 rounded hover:bg-bg-hover transition-colors">
        {children.length > 0 && (collapsed
          ? <ChevronRight className="w-3 h-3 text-text-muted shrink-0" />
          : <ChevronDown className="w-3 h-3 text-text-muted shrink-0" />)}
        <span className="text-sm font-medium text-text-primary">{title}</span>
      </button>
      {summary && <p className="text-xs text-text-muted pl-8 pb-1">{summary}</p>}
      {!collapsed && children.map((child, index) => (
        <ReferenceOutlineNode key={index} node={child} depth={depth + 1} />
      ))}
    </div>
  )
}
