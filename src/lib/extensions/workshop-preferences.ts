export const WORKSHOP_PREVIEW_KEY = 'storyforge.plugins.preview'
export const WORKSHOP_PREFERENCES_CHANGED = 'storyforge-workshop-preferences-changed'

export function workshopPreviewEnabled(): boolean {
  return localStorage.getItem(WORKSHOP_PREVIEW_KEY) === '1'
}

export function enableWorkshopPreview(): void {
  localStorage.setItem(WORKSHOP_PREVIEW_KEY, '1')
  window.dispatchEvent(new Event(WORKSHOP_PREFERENCES_CHANGED))
}
