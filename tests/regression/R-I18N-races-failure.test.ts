import { expect, it } from 'vitest'
import { SUPPORTED_LOCALES } from '../../src/i18n/catalog'
import { prepareProjectCopyLocale, projectCopyTranslator } from '../../src/i18n/project-copy'
import { racesGatewayFailureText } from '../../src/lib/evals/races-gateway/scoring'

it.each(SUPPORTED_LOCALES)('renders each RACE failure from a preserved score in %s', async locale => {
  await prepareProjectCopyLocale(locale)
  const copy = projectCopyTranslator(locale)
  const messages = [
    ['样本未全部成功执行', '/source_ae85c438dc43e5c51edd0d31'],
    ['空项目占位率超标', '/source_d24611899f6332f0e31544a0'],
    ['标题过度锚定率超标', '/source_fb22face7a7ec0a59fa43808'],
    ['空项目具体设定率不足', '/source_c6a0821be56c926dec7db9cf'],
    ['部分世界观约束正确率不足', '/source_60e146ecf82b3841aaec6b54'],
    ['部分世界观新信息率不足', '/source_9131f83c3c157705fccaa44f'],
    ['末位证据 recall@20 不足', '/source_8e523b2ded2d79d3c5c27fb6'],
    ['末位证据送达后使用率不足', '/source_a2c483f4528a6f5b34650f81'],
    ['Mandatory 交付率不足', '/source_6fc4429d342c0cf7ca9e0da9'],
    ['Mandatory 事实保留率不足', '/source_c3452a9da9c00bf4f9682f99'],
    ['跨 scope 泄漏', '/source_8ca938a4f6b02b416a459051'],
    ['双版本候选交付率不足', '/source_7ec9115184a43e11c3b2c201'],
    ['CAS stale 阻断率不足', '/source_a11ed2238fbfd49362c57722'],
    ['存在非 Provider 的失败尝试', '/source_2dcf6385e2fae0fc684180a1'],
  ] as const
  for (const [original, key] of messages) {
    expect(racesGatewayFailureText(locale, original)).toBe(copy.text(key))
    expect(racesGatewayFailureText(locale, original + ' #1')).toBe(original + ' #1')
  }
})
