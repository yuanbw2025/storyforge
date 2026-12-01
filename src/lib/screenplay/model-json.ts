import { ScreenplayMessageErrorV1, screenplayDiagnosticTextV1 } from '../../i18n/screenplay-diagnostics'
import { parseLegacyModelJsonV1 } from '../ai/legacy-model-json'

export function parseScreenplayModelJsonV1(raw: string): unknown {
  try { return parseLegacyModelJsonV1(raw, '[screenplay-run]') }
  catch (error) {
    if (error instanceof Error && error.message === screenplayDiagnosticTextV1('zh-CN','emptyModelOutput')) throw new ScreenplayMessageErrorV1('emptyModelOutput')
    if (error instanceof Error && error.message === screenplayDiagnosticTextV1('zh-CN','invalidModelJson')) throw new ScreenplayMessageErrorV1('invalidModelJson')
    throw error
  }
}
