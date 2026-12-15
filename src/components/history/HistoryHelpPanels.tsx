import { HelpCircle, ShieldCheck, Sparkles } from 'lucide-react'
import { useTranslation } from '../../i18n'
import { historyUITranslator } from '../../i18n/history-ui'
import { formatNumber } from '../../i18n/format'

export function TimelineHistoryHelp() {
  const { lang } = useTranslation(), t = historyUITranslator(lang)
  return (
    <div className="space-y-4">
      <div className="bg-bg-surface border border-border rounded-2xl p-5 space-y-3">
        <h3 className="text-sm font-semibold text-text-primary flex items-center gap-1.5">
          <ShieldCheck className="w-4 h-4 text-accent" />
          {t('timelineHelpTitle')}
        </h3>
        <p className="text-xs text-text-secondary leading-relaxed">
          {t('timelineHelpIntro')}
        </p>
        <div className="space-y-2.5 pt-1">
          <div className="flex gap-2">
            <span className="w-5 h-5 rounded-full bg-blue-500/10 text-blue-400 flex items-center justify-center text-xs shrink-0 font-bold">{formatNumber(lang, 1)}</span>
            <div>
              <h4 className="text-xs font-medium text-text-primary">{t('researchModeTitle')}</h4>
              <p className="text-[11px] text-text-muted mt-0.5">
                {t('researchModeHelp')}
              </p>
            </div>
          </div>
          <div className="flex gap-2">
            <span className="w-5 h-5 rounded-full bg-purple-500/10 text-purple-400 flex items-center justify-center text-xs shrink-0 font-bold">{formatNumber(lang, 2)}</span>
            <div>
              <h4 className="text-xs font-medium text-text-primary">{t('fictionDetailTitle')}</h4>
              <p className="text-[11px] text-text-muted mt-0.5">
                {t('fictionDetailHelp')}
              </p>
            </div>
          </div>
        </div>
      </div>

      <div className="bg-bg-surface border border-border rounded-2xl p-5 space-y-2">
        <h3 className="text-sm font-semibold text-text-primary flex items-center gap-1.5">
          <HelpCircle className="w-4 h-4 text-text-muted" />
          {t('historyTipsTitle')}
        </h3>
        <ul className="text-[11px] text-text-muted space-y-1.5 list-disc pl-4">
          <li>{t('negativeYearBefore')}<code className="bg-bg-base px-1 py-0.5 rounded font-mono">{formatNumber(lang, -221)}</code>{t('negativeYearAfter')}</li>
          <li>{t('yearSortTip')}</li>
          <li>{t('eventChapterTip')}</li>
        </ul>
      </div>
    </div>
  )
}

export function KeywordHistoryHelp() {
  const { lang } = useTranslation(), t = historyUITranslator(lang)
  return (
    <div className="space-y-4">
      <div className="bg-bg-surface border border-border rounded-2xl p-5 space-y-3">
        <h3 className="text-sm font-semibold text-text-primary flex items-center gap-1.5">
          <Sparkles className="w-4 h-4 text-accent" />
          {t('keywordHelpTitle')}
        </h3>
        <p className="text-xs text-text-secondary leading-relaxed">
          {t('keywordHelpIntro')}
        </p>
        <div className="space-y-2.5 pt-1 text-xs text-text-secondary">
          <p>• <strong>{t('category_technology')}</strong>{t('fieldOriginalText', { text: t('helpTechnology') })}</p>
          <p>• <strong>{t('category_institution')}</strong>{t('fieldOriginalText', { text: t('helpInstitution') })}</p>
          <p>• <strong>{t('category_culture')}</strong>{t('fieldOriginalText', { text: t('helpCulture') })}</p>
          <p>• <strong>{t('category_economy')}</strong>{t('fieldOriginalText', { text: t('helpEconomy') })}</p>
          <p>• <strong>{t('category_architecture')}</strong>{t('fieldOriginalText', { text: t('helpArchitecture') })}</p>
        </div>
      </div>

      <div className="bg-bg-surface border border-border rounded-2xl p-5 space-y-2">
        <h3 className="text-sm font-semibold text-text-primary flex items-center gap-1.5">
          <HelpCircle className="w-4 h-4 text-text-muted" />
          {t('historyTipsTitle')}
        </h3>
        <ul className="text-[11px] text-text-muted space-y-1.5 list-disc pl-4">
          <li>{t('keywordFilterTip')}</li>
          <li>{t('brainstormSavedTip')}</li>
          <li>{t('keywordChapterTip')}</li>
        </ul>
      </div>
    </div>
  )
}
