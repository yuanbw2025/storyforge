export const WORKSHOP_PREVIEW_KEY = 'storyforge.plugins.preview'
export const WORKSHOP_PREFERENCES_CHANGED = 'storyforge-workshop-preferences-changed'
const safeModeKey = 'storyforge.plugins.safe'

export function workshopPreviewEnabled(): boolean {
  return localStorage.getItem(WORKSHOP_PREVIEW_KEY) === '1'
}

export function enableWorkshopPreview(): void {
  localStorage.setItem(WORKSHOP_PREVIEW_KEY, '1')
  window.dispatchEvent(new Event(WORKSHOP_PREFERENCES_CHANGED))
}

export function workshopSafeModeState() {
  const forcedByUrl = new URLSearchParams(location.search).get('safe-plugins') === '1'
  const tabPreference = sessionStorage.getItem(safeModeKey) === '1'
  return { forcedByUrl, tabPreference, safeMode: forcedByUrl || tabPreference }
}

export function safeStartup(): boolean {
  return workshopSafeModeState().safeMode
}

export function setSafeStartup(enabled: boolean): void {
  if (enabled) sessionStorage.setItem(safeModeKey, '1')
  else sessionStorage.removeItem(safeModeKey)
  window.dispatchEvent(new Event(WORKSHOP_PREFERENCES_CHANGED))
}

export function workshopSafeModePath(): string {
  const query = new URLSearchParams(location.search)
  query.delete('safe-plugins')
  return '/workshop/installed' + (query.size ? `?${query}` : '')
}

export function reloadWorkshopWithSafeMode(enabled: boolean, path = workshopSafeModePath()): void {
  setSafeStartup(enabled)
  const href = import.meta.env.BASE_URL.replace(/\/$/, '') + path
  if (location.pathname + location.search === href) location.reload()
  else location.assign(href)
}
