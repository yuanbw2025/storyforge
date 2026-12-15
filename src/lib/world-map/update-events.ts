export const WORLD_MAP_CHANGED = 'storyforge-world-map-changed-v1'

export function indicateMapChanged(projectId: number) {
  window.dispatchEvent(new CustomEvent(WORLD_MAP_CHANGED, { detail: { projectId } }))
}
