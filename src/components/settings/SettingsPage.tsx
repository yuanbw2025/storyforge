import { ClientAccountPanel } from '../account/ClientAccountGate'
import { StoryForgeMcpSettings } from './StoryForgeMcp'
import { lazy, Suspense } from 'react'
import { BookOpen } from 'lucide-react'
import { useLocation, useNavigate } from 'react-router'
import AIConfigPanel from './AIConfigPanel'
import ClientUpdatePanel from './ClientUpdatePanel'
import { ClientLegalDocuments } from './ClientAgreement'
import ProjectStorageWorkspacePanel from './ProjectStorageWorkspacePanel'
import FailureFeedbackPanel from '../shared/FailureFeedbackPanel'
import LanguageSelector from './LanguageSelector'
import { useTranslation } from '../../i18n'
import type { Project } from '../../lib/types'
import {
  parseTextOpenWorldSettingsReturnV1,
  type TextOpenWorldSettingsReturnV1,
} from '../../lib/open-world/creator-settings-navigation'

const HarnessEvalPanel = import.meta.env.DEV
  ? lazy(() => import('./HarnessEvalPanel'))
  : null

interface Props {
  /** Internal opt-in; ordinary settings stay free of development tools. */
  showDeveloperTools?: boolean
  project?: Project
  onOpenDataManagement?: () => void
  textOpenWorldCreatorReturn?: TextOpenWorldSettingsReturnV1 | null
  onReturnToTextOpenWorldCreator?: (resume: TextOpenWorldSettingsReturnV1) => void
}

/**
 * 设置页（Phase 4 之后）：
 * 「提示词管理」已升级为侧边栏一级菜单；这里保留 AI 配置和项目级本地偏好。
 * 项目内设置同时承载存储工作区；全局设置会诚实显示“先进入项目”。
 */
export default function SettingsPage({
  showDeveloperTools = false,
  project,
  onOpenDataManagement,
  textOpenWorldCreatorReturn,
  onReturnToTextOpenWorldCreator,
}: Props) {
  const { t } = useTranslation()
  return (
    <div className="h-full overflow-auto p-6">
      <LanguageSelector />
      {textOpenWorldCreatorReturn && onReturnToTextOpenWorldCreator && <button
        type="button"
        className="lf-action mb-4"
        aria-label={t('settings.returnOpenWorld')}
        onClick={() => onReturnToTextOpenWorldCreator(textOpenWorldCreatorReturn)}
      >{t('settings.returnOpenWorld')}</button>}
      <ClientAccountPanel />
      <StoryForgeMcpSettings project={project} />
      <ClientUpdatePanel />
      <AIConfigPanel showDeveloperTools={import.meta.env.DEV && showDeveloperTools} />
      <div className="mt-6">
        <ProjectStorageWorkspacePanel project={project} onOpenDataManagement={onOpenDataManagement} />
      </div>
      <FailureFeedbackPanel />
      {import.meta.env.DEV && showDeveloperTools && HarnessEvalPanel && (
        <Suspense fallback={null}>
          <HarnessEvalPanel />
        </Suspense>
      )}

      {/* 其他设置 */}
      <div className="w-full min-w-0 mt-6 p-4 bg-bg-surface border border-border rounded-xl">
        <h3 className="text-sm font-semibold text-text-primary mb-3">{t('settings.other')}</h3>
        <div className="flex items-center justify-between">
          <div>
            <p className="text-sm text-text-secondary">{t('settings.examples')}</p>
            <p className="text-xs text-text-muted">{t('settings.examplesDescription')}</p>
          </div>
          <a
            href={`${import.meta.env.BASE_URL}home/examples`}
            className="flex items-center gap-1.5 px-3 py-1.5 text-sm bg-bg-elevated text-text-secondary rounded-lg hover:bg-bg-hover disabled:opacity-50 transition-colors"
          >
            <BookOpen className="w-3.5 h-3.5" />
            {t('settings.browseExamples')}
          </a>
        </div>
      </div>
      <ClientLegalDocuments />
    </div>
  )
}

/** Route-aware shell kept separate so embedded/test settings surfaces remain
 * usable without requiring a Router provider. */
export function RoutedSettingsPage(props: Props) {
  const location = useLocation()
  const navigate = useNavigate()
  const creatorReturn = parseTextOpenWorldSettingsReturnV1(location.state)
  return <SettingsPage
    {...props}
    showDeveloperTools={import.meta.env.DEV && new URLSearchParams(location.search).get('developerTools') === '1'}
    textOpenWorldCreatorReturn={creatorReturn}
    onReturnToTextOpenWorldCreator={(resume) => {
      const params = new URLSearchParams({ mode: 'production' })
      const sourceProjectId = resume.sourceKind === 'novel'
        ? resume.activeWorkProjectId
        : resume.activeWorldProjectId
      if (sourceProjectId != null) params.set('project', String(sourceProjectId))
      navigate(`/openworld/runtime?${params}`, {
        state: { storyforgeProductHubReturn: resume },
      })
    }}
  />
}
