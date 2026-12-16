import type { FieldGenerationMode } from '../ai/field-generation-context'

const politePrefix = /^(?:please|s[’']il (?:te|vous) plaît|bitte|per favore|por favor)[,\s]+/iu
const rewriteActions = [
  /^(?:rewrite|riscri(?:vi|vere)|reescrib(?:e|a|ir))(?=$|[^\p{L}\p{M}\p{N}_])/iu,
  /^réécri(?:s|vez|re)(?!\s+pas\b)(?=$|[^\p{L}\p{M}\p{N}_])/iu,
  /^(?:schreib(?:e|en)?\s+(?:(?:dieses|das|den|die)\s+)?(?:feld|abschnitt|text|beschreibung|stelle)\s+neu|neu schreiben)\b/iu,
]
const polishActions = [
  /^(?:polish|improve the wording|peaufin(?:e|ez|er)|amélior(?:e|ez|er) la formulation|verbessere die formulierung)(?=$|[^\p{L}\p{M}\p{N}_])/iu,
  /^(?:rifin(?:isci|ire)|migliora la formulazione|pul(?:e|a|ir)|mejora la redacción)(?=$|[^\p{L}\p{M}\p{N}_])/iu,
]

export function resolveFieldGenerationRequestModeV1(request: string): FieldGenerationMode {
  const explicit = /(?:生成模式|\bgenerationMode)\s*=\s*(expand|rewrite|polish)\b/i.exec(request)?.[1]?.toLowerCase()
  if (explicit === 'rewrite' || explicit === 'polish' || explicit === 'expand') return explicit
  const action = request.trimStart().normalize('NFC').replace(politePrefix, '')
  if (rewriteActions.some(pattern => pattern.test(action))) return 'rewrite'
  if (polishActions.some(pattern => pattern.test(action))) return 'polish'
  if (/重写|重做|推倒重来/.test(request)) return 'rewrite'
  if (/润色|优化表达/.test(request)) return 'polish'
  return 'expand'
}
