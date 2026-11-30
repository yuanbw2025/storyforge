import { useState, useSyncExternalStore } from 'react'
import { Check } from 'lucide-react'
import { useTranslation } from '../../i18n'
import { themeTranslator } from '../../i18n/theme-ui'
import sourceMessages from '../../i18n/domains/theme-ui/zh-CN.json'
import {
  applyStoryForgeTheme, getStoryForgeTheme, subscribeStoryForgeTheme, THEME_OPTIONS,
  getThemeWorkspaceOpacity, setThemeWorkspaceOpacity, subscribeThemeWorkspaceOpacity,
  supportsThemeWorkspaceOpacity, MIN_WORKSPACE_OPACITY,
} from '../../lib/theme'
import './theme-selector.css'

function ThemeWorkspaceOpacity() {
  const { lang } = useTranslation()
  const t = themeTranslator(lang)
  const opacity = useSyncExternalStore(subscribeThemeWorkspaceOpacity, getThemeWorkspaceOpacity)
  const percent = new Intl.NumberFormat(lang, { style: 'percent', maximumFractionDigits: 0 }).format(opacity / 100)
  return <div className="theme-opacity-control">
    <label htmlFor="theme-workspace-opacity">{t('opacity')}</label>
    <input id="theme-workspace-opacity" type="range" min={MIN_WORKSPACE_OPACITY} max={100} step={1}
      value={opacity} aria-valuetext={percent}
      onChange={event => setThemeWorkspaceOpacity(Number(event.target.value))} />
    <output htmlFor="theme-workspace-opacity">{percent}</output>
    <button type="button" className="theme-opacity-reset" onClick={() => setThemeWorkspaceOpacity(null)}>{t('reset')}</button>
    <p>{t('opacityHint')}</p>
  </div>
}

export default function ThemeSelector() {
  const { lang } = useTranslation()
  const t = themeTranslator(lang)
  const current = useSyncExternalStore(subscribeStoryForgeTheme, getStoryForgeTheme)
  const [group, setGroup] = useState(sourceMessages.group_all)
  const themes = THEME_OPTIONS.filter(theme => group === sourceMessages.group_all || theme.group === group)
  const groups = ['all', 'light', 'dark', 'mixed'] as const
  const currentTheme = THEME_OPTIONS.find(theme => theme.id === current)!
  return <section className="theme-selector" aria-labelledby="theme-selector-heading">
    <div className="theme-toolbar">
      <h3 id="theme-selector-heading">{t('heading')}</h3>
      <p className="theme-hint">{t('hint')}</p>
      <select className="theme-filter" value={group} onChange={event => setGroup(event.target.value)} aria-label={t('category')}>{groups.map(key => <option key={key} value={sourceMessages[`group_${key}`]}>{t(`group_${key}`)}</option>)}</select>
      <span className="theme-count">{t('count', { count: THEME_OPTIONS.length })}</span>
    </div>
    <div className="theme-options" role="group" aria-label={t('themes')}>
      {themes.map(theme => <button key={theme.id} type="button" className="theme-option"
        aria-label={t(theme.nameKey)} aria-pressed={current === theme.id}
        onClick={() => applyStoryForgeTheme(theme.id)}>
        <span className="theme-sample" data-theme-swatch={theme.id} aria-hidden="true">
          <span className="theme-sample-nav"><i /><i /><i /></span>
          <span className="theme-sample-paper"><b>{t('sample')}</b><i /><i /><i /><em /></span>
        </span>
        <span className="theme-option-title">{t(theme.nameKey)}{current === theme.id && <Check size={16} aria-hidden="true" />}</span>
        <span className="theme-option-description" title={t(theme.descriptionKey)}>{t(theme.descriptionKey)}</span>
      </button>)}
    </div>
    <p className="theme-current" role="status">{t('current', { name: t(currentTheme.nameKey) })}</p>
    {supportsThemeWorkspaceOpacity(current) && <ThemeWorkspaceOpacity />}
  </section>
}
