import { ProjectCopyText as SfForwardedCopy3 } from "../../i18n/project-copy-value"
import { ProjectCopyText as SfForwardedCopy2 } from "../../i18n/project-copy-value"
import { ProjectCopyText as SfForwardedCopy } from "../../i18n/project-copy-value"
/** Pure citation-bound prose schema shared by replay and candidate validation. */
import * as p from './open-contract-parse'
export interface TtrpgOpenKpNarrationV1 { paragraphs: Array<{ text: string; sourceKeys: string[] }> }
export const TTRPG_OPEN_KP_MAX_PARAGRAPHS_V1 = 8
export const TTRPG_OPEN_KP_MAX_BODY_CHARACTERS_V1 = 16000
export function parseTtrpgOpenKpNarrationV1(value: unknown, allowedSourceKeys: readonly string[]): TtrpgOpenKpNarrationV1 {
  const root = p.record(value, ['paragraphs'], new SfForwardedCopy2("/source_0535982bbc6ce95df1c65edb",'KP narration')), paragraphs = p.list(root.paragraphs, new SfForwardedCopy3("/source_a682d350cd21c8f0b9cf43ef",'KP paragraphs'), value => {
    const row = p.record(value, ['text', 'sourceKeys'], new SfForwardedCopy2("/source_4e086179faac8f2df23dc0d2",'KP paragraph')), sourceKeys = p.keys(row.sourceKeys, new SfForwardedCopy3("/source_8ee242c9e62f0e25cb61215a",'actual KP citations'), 100, 1)
    if (sourceKeys.some(key => !allowedSourceKeys.includes(key))) p.fail(new SfForwardedCopy("/source_61aeddd6ea24a7fb58f3df80",'KP 引用了未交付的事实/结果，不可杜撰来源'))
    return { text: p.text(row.text, new SfForwardedCopy2("/source_ca4ccd300a3a88a74579de1c",'KP paragraph text'), 8000), sourceKeys }
  }, TTRPG_OPEN_KP_MAX_PARAGRAPHS_V1, 1)
  if (paragraphs.reduce((sum, row) => sum + row.text.length, 0) > TTRPG_OPEN_KP_MAX_BODY_CHARACTERS_V1) p.fail(new SfForwardedCopy("/source_870ceea7e3c72f220d86ca61",'KP 叙述正文过长'))
  return { paragraphs }
}
