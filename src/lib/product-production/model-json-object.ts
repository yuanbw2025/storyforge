import { ProjectCopyText as SfProjectCopyText, captureProjectCopyParameter as sfCopyParameter, type ProjectCopyFragment as SfProjectCopyFragment } from "../../i18n/project-copy-value"
import { ProjectCopyError as SfProjectCopyError } from "../../i18n/project-copy-value"
/** One shared, bounded provider JSON-object normalizer. Pure transport parsing
 * stays independent of production dispatchers and product Context readers. */
type JsonRecord = Record<string, unknown>
function fail(message: string | SfProjectCopyFragment): never { throw ((sfErrorP0) => new SfProjectCopyError("/source_35356b9875781d4aefc04e33", `[product-production-executor] ${sfErrorP0}`, {p0: sfErrorP0}))(sfCopyParameter(message)) }
function record(value: unknown, label: string | SfProjectCopyFragment): JsonRecord {
  if (!value || typeof value !== 'object' || Array.isArray(value)) fail(((sfDetailP0)=>new SfProjectCopyText("/source_7cf1621755353d73468f17f0",`${sfDetailP0} 必须是对象`,{p0:sfDetailP0}))(sfCopyParameter(label)))
  return value as JsonRecord
}

export function parseProductionModelJsonObjectV1(output: string, label: string | SfProjectCopyFragment): JsonRecord {
  const normalized = output.trim().replace(/^\uFEFF/, '')
  if (!normalized) fail(((sfDetailP02)=>new SfProjectCopyText("/source_cc1e42f8c7ca4c9f70b9ca40",`${sfDetailP02} 模型输出为空或过长`,{p0:sfDetailP02}))(sfCopyParameter(label)))

  try {
    return record(JSON.parse(normalized), label)
  } catch (cause) {
    if (cause instanceof Error && cause.message.startsWith('[product-production-executor]')) throw cause
  }

  // Some OpenAI-compatible providers ignore response_format and wrap the one requested
  // object in prose or a Markdown fence. Recover only one unambiguous, balanced object;
  // the strict artifact parsers below still enforce every field and relationship.
  const spans: Array<{ start: number; end: number }> = []
  let objectStart = -1
  let objectDepth = 0
  let arrayDepth = 0
  let inString = false
  let escaped = false
  let malformedStructure = false
  for (let index = 0; index < normalized.length; index++) {
    const character = normalized[index]
    if (inString) {
      if (escaped) escaped = false
      else if (character === '\\') escaped = true
      else if (character === '"') inString = false
      continue
    }
    if ((objectDepth > 0 || arrayDepth > 0) && character === '"') {
      inString = true
      continue
    }
    if (character === '[') {
      arrayDepth++
      continue
    }
    if (character === ']') {
      if (arrayDepth === 0) malformedStructure = true
      else arrayDepth--
      continue
    }
    if (character === '{') {
      if (objectDepth === 0 && arrayDepth === 0) objectStart = index
      objectDepth++
      continue
    }
    if (character === '}') {
      if (objectDepth === 0) {
        malformedStructure = true
        continue
      }
      objectDepth--
      if (objectDepth === 0 && objectStart >= 0) {
        spans.push({ start: objectStart, end: index + 1 })
        objectStart = -1
      }
    }
  }
  if (inString || objectDepth !== 0 || arrayDepth !== 0 || malformedStructure || spans.length !== 1) {
    fail(((sfDetailP03)=>new SfProjectCopyText("/source_3be753d75fd24b4de9219dc4",`${sfDetailP03} 必须只包含一个完整 JSON 对象`,{p0:sfDetailP03}))(sfCopyParameter(label)))
  }
  try {
    return record(JSON.parse(normalized.slice(spans[0].start, spans[0].end)), label)
  } catch (cause) {
    if (cause instanceof Error && cause.message.startsWith('[product-production-executor]')) throw cause
    fail(((sfDetailP04)=>new SfProjectCopyText("/source_6b829d9a47e0af065d8b8000",`${sfDetailP04} 不是合法 JSON`,{p0:sfDetailP04}))(sfCopyParameter(label)))
  }
}
