export const INSPIRATION_PREPARATION_MODES = ['organize', 'compare', 'deepen', 'position-open', 'position-defined'] as const
export type InspirationPreparationMode = typeof INSPIRATION_PREPARATION_MODES[number]
export type InspirationReverseMode = 'single' | 'multiworld'

const preparationMarker = /(灵感准备任务|\binspirationPreparationMode)\s*=\s*([a-z-]+)(?![\w-])/g
const reverseMarker = /(?:灵感反推模式|\binspirationMode)\s*=\s*([a-z-]+)(?![\w-])/g

export function isInspirationPreparationMode(mode: unknown): mode is InspirationPreparationMode {
  return INSPIRATION_PREPARATION_MODES.some(candidate => candidate === mode)
}

export function readInspirationPreparationModeV1(request: string, location: 'anywhere' | 'header' | 'legacy-label' = 'anywhere'): InspirationPreparationMode | undefined {
  for (const match of request.matchAll(preparationMarker)) {
    if (location === 'header' && (match.index !== 0 || /[\r\n]/.test(match[0]))) break
    if (location === 'legacy-label' && match[1] === 'inspirationPreparationMode') continue
    if (isInspirationPreparationMode(match[2])) return match[2]
  }
  return undefined
}

export function readInspirationReverseModeV1(request: string, headerOnly = false): InspirationReverseMode | undefined {
  for (const match of request.matchAll(reverseMarker)) {
    if (headerOnly && (match.index !== 0 || /[\r\n]/.test(match[0]))) break
    const mode = match[1]
    if (mode === 'single' || mode === 'multiworld') return mode
  }
  return undefined
}

export const INSPIRATION_PREPARATION_LABELS: Record<InspirationPreparationMode, string> = {
  organize: '轻量整理', compare: '方向比较', deepen: '局部深化',
  'position-open': '创作定位·方向未定', 'position-defined': '创作定位·方向明确',
}
export const INSPIRATION_PREPARATION_MODULES = {
  organize: 'inspiration.prepare.organize', compare: 'inspiration.prepare.compare', deepen: 'inspiration.prepare.deepen',
  'position-open': 'inspiration.prepare.position-open', 'position-defined': 'inspiration.prepare.position-defined',
} as const satisfies Record<InspirationPreparationMode, string>
export type InspirationPreparationPromptModuleKey = typeof INSPIRATION_PREPARATION_MODULES[InspirationPreparationMode]
