import type { ChatMessage, Location, LocationType } from '../../types'
import { getLang, type LangCode } from '../../../i18n'
import { getProjectCopy } from '../../../i18n/project-copy-browser'
import type { ProjectCopyKey } from '../../../i18n/project-copy-core.mjs'
import { usePromptStore } from '../../../stores/prompt'
import { useWorldviewStore } from '../../../stores/worldview'
import { renderPrompt } from '../prompt-engine'

/** 从世界观 store 提取与地理相关的上下文 */
function getWorldviewGeoContext(copy: ReturnType<typeof getProjectCopy>): string {
  const wv = useWorldviewStore.getState().worldview
  if (!wv) return ''
  const parts: string[] = []
  if (wv.worldOrigin) parts.push(copy.text('/source_959a558a6c4973a42eecdb8c', { p0: wv.worldOrigin }))
  if (wv.worldStructure) parts.push(copy.text('/source_dcb7f5f5c049dddf809f91a9', { p0: wv.worldStructure }))
  if (wv.continentLayout) parts.push(copy.text('/source_facdae44ccefa3f87c82cece', { p0: wv.continentLayout }))
  if (wv.mountainsRivers) parts.push(copy.text('/source_f0ec7b17ad1f4c5e43a73c5b', { p0: wv.mountainsRivers }))
  if (wv.climateByRegion) parts.push(copy.text('/source_aa44e8e1a3afb53bbd96f598', { p0: wv.climateByRegion }))
  if (wv.regionDimensions) parts.push(copy.text('/source_132746b637ce57dd548262db', { p0: wv.regionDimensions }))
  return parts.length ? copy.text('/source_09fec0785cb89d84beb6b0f3', { p0: parts.join('\n') }) : ''
}

export const locationTypeLabels: Record<LocationType, ProjectCopyKey> = {
  continent: '/source_3010a09a9c634b7733edb4e4', country: '/source_0cc659a9f57c24934d08e517',
  city: '/source_ed84a1665f79b6ca43e821a4', sect: '/source_b3152bb47ac05b0087d066a7',
  secret: '/source_61cc0e09dfda1a19d382dab0', ruin: '/source_2b12c4022b2dc316bdfa025d',
  battlefield: '/source_0d99042570b3f3ac41fe685d', nature: '/source_b504be0d6f99ab29769bda9c',
  building: '/source_1b2299f1f97fa6200160a53b', other: '/source_a49c2b845353beef18d2328c',
}

export function locationType(copy: ReturnType<typeof getProjectCopy>, value: LocationType) {
  return Object.prototype.hasOwnProperty.call(locationTypeLabels, value) ? copy.text(locationTypeLabels[value]) : value
}

/**
 * 构建 AI 概念地图 prompt（API 与旧 src/lib/ai/prompts/geography.ts 一致）
 * AI 返回一段合法的 SVG 代码，描绘各地点的位置关系。
 */
export function buildConceptMapPrompt(
  overview: string,
  locations: Location[],
  locale: LangCode = getLang(),
): ChatMessage[] {
  const copy = getProjectCopy(locale)
  const names = new Map(locations.map(l => [l.id, l.name]))
  const locationList = locations.map(l => {
    const description = l.description || copy.text('/source_cb8266069d0c544590526d08')
    const parent = l.parentId ? copy.text('/source_531bbbccb2ab9d6c23433a2d', {
      p0: names.get(l.parentId) || copy.text('/source_f1632d9b47563ba85c183880'),
    }) : ''
    const kind = locationType(copy, l.type)
    return locale === 'zh-CN' ? `- ${l.name}（${kind}）：${description}${parent}` : `- ${l.name} (${kind}): ${description}${parent}`
  }).join('\n')

  // 注入世界观自然环境上下文，让概念地图与世界观设定保持一致
  const worldCtx = getWorldviewGeoContext(copy)

  const tpl = usePromptStore.getState().getActive('geography.concept-map', locale)
  const { messages } = renderPrompt(tpl, {
    overview: (overview || copy.text('/source_2a8699b2e007a15725fa5e64')) + worldCtx,
    locationList: locationList || copy.text('/source_36d359549c90e14d5d538e2e'),
  }, { locale })
  return messages
}

/** 构建世界地图图像生成 prompt（用于 Midjourney / DALL-E / Stable Diffusion） */
export function buildImageMapPrompt(
  projectName: string,
  overview: string,
  locations: Location[],
  locale: LangCode = getLang(),
): string {
  const copy = getProjectCopy(locale)
  const locationNames = locations.map(l => l.name).join(', ') || copy.text('/source_bee004360065f3036f0f08cf')
  const locationTypes = [...new Set(locations.map(l => locationType(copy, l.type)))].join(', ')

  const hasFantasy = overview.includes('修') || overview.includes('仙') || overview.includes('魔') || overview.includes('武')
  const imageStyle = hasFantasy ? copy.text('/source_2937c3e000c02a7e65199d52') : copy.text('/source_e2850ff2c91e6ca088c88eee')

  const tpl = usePromptStore.getState().getActive('geography.image-map-prompt', locale)
  const { messages } = renderPrompt(tpl, {
    imageStyle,
    projectName,
    locationNames,
    locationTypes,
  }, { locale })
  // 该模板没有 system prompt，messages[0] 即 user 内容字符串
  return messages[0]?.content ?? ''
}
