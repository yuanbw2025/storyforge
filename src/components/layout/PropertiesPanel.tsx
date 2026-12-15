import { getLang, useTranslation } from '../../i18n'
import { useProjectCopy as useSfProjectCopy3 } from "../../i18n/project-copy-react"
import { useProjectCopy as useSfProjectCopy2 } from "../../i18n/project-copy-react"
import { ProjectCopyMessage as SfProjectMessage, useProjectCopy as useSfProjectCopy } from "../../i18n/project-copy-react"
import { X, BookOpen, PenTool, Globe, Users, Heart, MapPin, Eye, FileText, Info } from 'lucide-react'
import { useOutlineStore } from '../../stores/outline'
import { useChapterStore } from '../../stores/chapter'
import { useCharacterStore } from '../../stores/character'
import { useCharacterRelationStore } from '../../stores/character-relation'
import { useGeographyStore } from '../../stores/project-singletons'
import { useForeshadowStore } from '../../stores/foreshadow'
import type { SidebarModule } from './sidebar-tree'

interface Props {
  activeModule: SidebarModule
  onClose: () => void
}

function formatDate(ts: number) {
  return new Date(ts).toLocaleDateString(getLang(), { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })
}

function Stat({ label, value }: { label: string; value: string | number }) {
  return (
    <div className="flex items-start justify-between gap-2 py-1.5 border-b border-border last:border-0">
      <span className="text-xs text-text-muted shrink-0">{label}</span>
      <span className="text-xs text-text-primary text-right">{value}</span>
    </div>
  )
}

function Section({ title, icon: Icon, children }: { title: string; icon: React.ComponentType<{ className?: string }>; children: React.ReactNode }) {
  return (
    <div className="mb-4">
      <div className="flex items-center gap-1.5 mb-2">
        <Icon className="w-3.5 h-3.5 text-accent" />
        <span className="text-xs font-semibold text-text-secondary uppercase tracking-wide">{title}</span>
      </div>
      <div className="bg-bg-elevated rounded-lg px-3 py-1">
        {children}
      </div>
    </div>
  )
}

/** 大纲 & 写作 属性 */
function OutlineProps() {
  const { lang } = useTranslation()
  const sfProjectCopy8 = useSfProjectCopy3()

  const sfProjectCopy6 = useSfProjectCopy2()

  const sfProjectCopy = useSfProjectCopy()

  const { nodes } = useOutlineStore()
  const { chapters, currentChapter } = useChapterStore()

  const volumes = nodes.filter(n => n.type === 'volume').length
  const arcs = nodes.filter(n => n.type === 'arc').length
  const chapterNodes = nodes.filter(n => n.type === 'chapter').length
  const totalWords = chapters.reduce((s, c) => s + (c.wordCount || 0), 0)
  const writtenChapters = chapters.filter(c => c.wordCount > 0).length

  return (
    <>
      <Section title={sfProjectCopy.text("/source_dc26d43414104cb226786a31")} icon={BookOpen}>
        <Stat label={sfProjectCopy6.text("/source_efdc5aa0e9bb450d741bc352")} value={volumes} />
        <Stat label={sfProjectCopy.text("/source_84e313762ba6f79ee5121a1b")} value={arcs} />
        <Stat label={sfProjectCopy8.text("/source_97595b2c59bbf46f1a6fc5f1")} value={chapterNodes} />
        <Stat label={sfProjectCopy.text("/source_e7e3810983f86025e3d3d42c")} value={`${writtenChapters} / ${chapterNodes}`} />
        <Stat label={sfProjectCopy.text("/source_7ee5561de211a9bb454e64b4")} value={sfProjectCopy.text("/source_7dc3fb221de0ea16dbfbc59d", {p0: `${totalWords.toLocaleString(lang)}`})} />
      </Section>
      {currentChapter && (
        <Section title={sfProjectCopy.text("/source_66a743057542c0651fba74d0")} icon={PenTool}>
          <Stat label={sfProjectCopy6.text("/source_2d1fa0952a814b79353f4e49")} value={currentChapter.title} />
          <Stat label={sfProjectCopy8.text("/source_e0a17c9963046f3ca48d2f61")} value={currentChapter.status} />
          <Stat label={sfProjectCopy6.text("/source_c0eef5418f2e13922718e241")} value={sfProjectCopy.text("/source_7dc3fb221de0ea16dbfbc59d", {p0: `${currentChapter.wordCount.toLocaleString(lang)}`})} />
          <Stat label={sfProjectCopy.text("/source_0a5f9a892960a00a6c0f42d2")} value={formatDate(currentChapter.updatedAt)} />
        </Section>
      )}
    </>
  )
}

/** 角色属性 */
function CharacterProps() {
  const sfProjectCopy2 = useSfProjectCopy()

  const { characters } = useCharacterStore()
  const { relations } = useCharacterRelationStore()

  const weightCount = {
    main: characters.filter(c => c.roleWeight === 'main').length,
    secondary: characters.filter(c => c.roleWeight === 'secondary').length,
    npc: characters.filter(c => c.roleWeight === 'npc').length,
    extra: characters.filter(c => c.roleWeight === 'extra').length,
  }
  const moralCount = {
    good: characters.filter(c => c.moralAxis === 'good').length,
    neutral: characters.filter(c => c.moralAxis === 'neutral').length,
    evil: characters.filter(c => c.moralAxis === 'evil').length,
  }

  return (
    <Section title={sfProjectCopy2.text("/source_b5e1c39f2fcdc0484841c6e9")} icon={Users}>
      <Stat label={sfProjectCopy2.text("/source_00df80a3068bc5237dd52566")} value={characters.length} />
      <Stat label={sfProjectCopy2.text("/source_d55c86842a832ba54b4d60e2")} value={`${weightCount.main} / ${weightCount.secondary}`} />
      <Stat label={sfProjectCopy2.text("/source_d4e800ec8f71d32f9797ec47")} value={`${weightCount.npc} / ${weightCount.extra}`} />
      <Stat label={sfProjectCopy2.text("/source_d7457d06c1931e35e16fa2ac")} value={`${moralCount.good} / ${moralCount.neutral} / ${moralCount.evil}`} />
      <Stat label={sfProjectCopy2.text("/source_a965c1dd743610c49deaadab")} value={relations.length} />
    </Section>
  )
}

/** 角色关系属性 */
function RelationProps() {
  const sfProjectCopy3 = useSfProjectCopy()

  const { relations } = useCharacterRelationStore()
  const { characters } = useCharacterStore()

  const typeCount: Record<string, number> = {}
  relations.forEach(r => { typeCount[r.relationType] = (typeCount[r.relationType] || 0) + 1 })
  const topType = Object.entries(typeCount).sort((a, b) => b[1] - a[1])[0]

  return (
    <Section title={sfProjectCopy3.text("/source_9744171e33af9f0a4ada0a4e")} icon={Heart}>
      <Stat label={sfProjectCopy3.text("/source_dc584a653c4b3ea8b6f8e567")} value={characters.length} />
      <Stat label={sfProjectCopy3.text("/source_8f13801e563951a683d656ca")} value={relations.length} />
      <Stat label={sfProjectCopy3.text("/source_e3fda290c854aebe0b74a61d")} value={relations.filter(r => r.isBidirectional).length} />
      <Stat label={sfProjectCopy3.text("/source_0a214ca4c26033f20054a32f")} value={relations.filter(r => !r.isBidirectional).length} />
      {topType && <Stat label={sfProjectCopy3.text("/source_5d0827a6ca3c51c269554a63")} value={sfProjectCopy3.text("/source_8e178e669e9099f32b956824", {p0: `${topType[0]}`, p1: `${topType[1]}`})} />}
    </Section>
  )
}

/** 地理属性 */
function GeographyProps() {
  const sfProjectCopy4 = useSfProjectCopy()

  const { geography } = useGeographyStore()

  let locations: { type: string }[] = []
  try { locations = JSON.parse(geography?.locations || '[]') } catch { /* ignore */ }

  const typeCount: Record<string, number> = {}
  locations.forEach((l) => { typeCount[l.type] = (typeCount[l.type] || 0) + 1 })

  return (
    <Section title={sfProjectCopy4.text("/source_8e5ca1ba9c8ab10f66e9cf31")} icon={MapPin}>
      <Stat label={sfProjectCopy4.text("/source_ab9a4aed98b8254bc7fb2ecd")} value={locations.length} />
      {Object.entries(typeCount).map(([type, count]) => (
        <Stat key={type} label={type} value={count} />
      ))}
    </Section>
  )
}

/** 伏笔属性 */
function ForeshadowProps() {
  const sfProjectCopy7 = useSfProjectCopy2()

  const sfProjectCopy5 = useSfProjectCopy()

  const { foreshadows } = useForeshadowStore()

  const planned = foreshadows.filter(f => f.status === 'planned').length
  const planted = foreshadows.filter(f => f.status === 'planted').length
  const echoed = foreshadows.filter(f => f.status === 'echoed').length
  const resolved = foreshadows.filter(f => f.status === 'resolved').length

  return (
    <Section title={sfProjectCopy5.text("/source_50686918a2d75f7ce35bf036")} icon={Eye}>
      <Stat label={sfProjectCopy5.text("/source_63cdeeadfcd3627dcf6a596c")} value={foreshadows.length} />
      <Stat label={sfProjectCopy7.text("/source_eb58927e73540de1981c3802")} value={planned} />
      <Stat label={sfProjectCopy5.text("/source_5aaeac5dda45e5f6ba45624a")} value={planted} />
      <Stat label={sfProjectCopy5.text("/source_0d597dd64fe1b7f9a7bbac29")} value={echoed} />
      <Stat label={sfProjectCopy5.text("/source_414d25c63df11a35b092208b")} value={resolved} />
      <Stat label={sfProjectCopy5.text("/source_5c1db691778a6b9d46e085ff")} value={planned + planted + echoed} />
    </Section>
  )
}

/** 通用提示 */
function GenericProps({ module }: { module: SidebarModule }) {
  const sfProjectCopy = useSfProjectCopy()
  const tips: Record<string, { icon: React.ComponentType<{ className?: string }>; title: string; tips: string[] }> = {
    worldview: {
      icon: Globe,
      title: sfProjectCopy.text("/source_6c4144d9addce6c7447b9682"),
      tips: [sfProjectCopy.text("/source_0a30a892901e832dcb8fb839"), sfProjectCopy.text("/source_5204d44be6c084f890fdc46f"), sfProjectCopy.text("/source_338e7e562dadd5f44a3eeac0")],
    },
    'story-design': {
      icon: FileText,
      title: sfProjectCopy.text("/source_d6a46897afa83acc4a2219e3"),
      tips: [sfProjectCopy.text("/source_9222ff7483ba81376a3f9936"), sfProjectCopy.text("/source_2684bfef4e496b4fcf051a23")],
    },
    'power-system': {
      icon: Info,
      title: sfProjectCopy.text("/source_c10c4cc8fb71a911005248a6"),
      tips: [sfProjectCopy.text("/source_c1a5606b74771ca4893507a2"), sfProjectCopy.text("/source_5dd2f47a06773096cbe8f005")],
    },
    history: {
      icon: Info,
      title: sfProjectCopy.text("/source_12e715d180da5efbe0e5c75f"),
      tips: [sfProjectCopy.text("/source_ae68cfd23ef8d7cb9ea34756"), sfProjectCopy.text("/source_9401060cf62b00bd543f4c44")],
    },
    rules: {
      icon: Info,
      title: sfProjectCopy.text("/source_ca73a9cbe1c02d2943218f87"),
      tips: [sfProjectCopy.text("/source_9c199f9c7970a6ac37fae8eb"), sfProjectCopy.text("/source_85292d4ff5e29a18a3898622")],
    },
    backup: {
      icon: Info,
      title: sfProjectCopy.text("/source_bb58d709f19dedbfee7df2da"),
      tips: [sfProjectCopy.text("/source_25c8fd04006a748586c201ef"), sfProjectCopy.text("/source_e090cdaf2d5efd539482e1fa")],
    },
    export: {
      icon: Info,
      title: sfProjectCopy.text("/source_d685e5b5b7b8be81e4d7e29d"),
      tips: [sfProjectCopy.text("/source_c031c1a981fb65feaed5347a"), sfProjectCopy.text("/source_3506911d60c7a10e59ad4b53")],
    },
    settings: {
      icon: Info,
      title: sfProjectCopy.text("/source_b2eff15c5c4bb3cfe731be39"),
      tips: [sfProjectCopy.text("/source_4469fa3369959aeb8b53fd00"), sfProjectCopy.text("/source_ec2bd704191e4044f3da4d12")],
    },
    info: {
      icon: FileText,
      title: sfProjectCopy.text("/source_0b8d5fe02654193d867ff6cf"),
      tips: [sfProjectCopy.text("/source_6e0d70047fcaeaa8657c1e0f"), sfProjectCopy.text("/source_c90c4baf49713f65f7b04403")],
    },
  }

  const data = tips[module]
  if (!data) return null
  const Icon = data.icon

  return (
    <Section title={data.title} icon={Icon}>
      <div className="py-1 space-y-2">
        {data.tips.map((tip, i) => (
          <p key={i} className="text-xs text-text-muted leading-relaxed">
            · {tip}
          </p>
        ))}
      </div>
    </Section>
  )
}

/** 属性面板主体 */
export default function PropertiesPanel({ activeModule, onClose }: Props) {
  const renderContent = () => {
    switch (activeModule) {
      case 'outline':
      case 'editor':
        return <OutlineProps />
      case 'characters':
        return <CharacterProps />
      case 'relations':
        return <RelationProps />
      case 'geography':
        return <GeographyProps />
      case 'foreshadow':
        return <ForeshadowProps />
      default:
        return <GenericProps module={activeModule} />
    }
  }

  return (
    <aside className="w-60 bg-bg-surface border-l border-border flex flex-col h-full shrink-0">
      {/* 标题栏 */}
      <div className="flex items-center justify-between px-3 py-2.5 border-b border-border">
        <span className="text-xs font-semibold text-text-secondary uppercase tracking-wide"><SfProjectMessage id="/source_86de52d178203799951d818b" /></span>
        <button
          onClick={onClose}
          className="p-1 rounded text-text-muted hover:text-text-primary hover:bg-bg-hover transition-colors"
        >
          <X className="w-3.5 h-3.5" />
        </button>
      </div>

      {/* 内容 */}
      <div className="flex-1 overflow-y-auto p-3">
        {renderContent()}
      </div>
    </aside>
  )
}
