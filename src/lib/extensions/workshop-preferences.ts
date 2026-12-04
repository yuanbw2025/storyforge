const previewKey = 'storyforge.plugins.preview'

export function workshopPreviewEnabled(): boolean {
  return localStorage.getItem(previewKey) === '1'
}

export function enableWorkshopPreview(): void {
  localStorage.setItem(previewKey, '1')
}
