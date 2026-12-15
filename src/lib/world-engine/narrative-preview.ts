export function worldNarrativePreviewEnabled(): boolean {
  return import.meta.env.DEV && new URLSearchParams(window.location.search).has('narrative-preview')
}
