/** Versioned lexical analysis, independent of the current UI language. Original
 * manifests without this marker retain their original matching algorithm. */
export const MULTILINGUAL_PROSE_BOUNDARY_V1 = 'multilingual-prose-v1' as const
export const PROSE_BOUNDARY_NATIVE_RULES_V1 = {
  split: /[。！？；.!?;\n]+/u,
  future: /(?<![\p{L}\p{N}_])(?:will|shall|later|eventually|ultimately|future|destined|deviendra|deviendront|finira|finiront|ultérieurement|finalement|futur[es]?|später|zukünftig|letztlich|schließlich|wird|werden|diventerà|diventeranno|sarà|saranno|infine|futuro|futura|diventeranno|diverrà|morirà|diventare|será|serán|convertirá|convertirán|posteriormente|finalmente|futuro|futura)(?![\p{L}\p{N}_])/iu,
  graphemes: /\P{M}\p{M}*|\p{M}+/gu,
}

/** Short words such as French reflexive `se` and Italian conditional `se`
 * cannot safely share a negation/speculation matcher. Callers pass the captured
 * instruction locale; no current preference participates in validation. */
export const PROSE_BOUNDARY_LOCALE_RULES_V1 = {
  en: {
    cognition: /(?<![\p{L}\p{N}_])(?:know|knows|knew|known|remember|remembers|remembered|realize[ds]?|realise[ds]?|recognize[ds]?|recognise[ds]?|understand|understands|understood)(?![\p{L}\p{N}_])/iu,
    acquisition: /(?<![\p{L}\p{N}_])(?:told|heard|saw|seen|found|read|received|learned|learnt|witnessed)(?![\p{L}\p{N}_])/iu,
    speculative: /(?<![\p{L}\p{N}_])(?:if|perhaps|maybe|might|could|imagined|dreamed|dreamt|suppos(?:e|ed))(?![\p{L}\p{N}_])/iu,
    negative: /(?<![\p{L}\p{N}_])(?:not|never|no\s+longer|nothing\s+about|didn['’]?t|doesn['’]?t|hasn['’]?t|hadn['’]?t)(?![\p{L}\p{N}_])/iu,
    contrast: /(?<![\p{L}\p{N}_])(?:but|however)(?![\p{L}\p{N}_])/giu,
    narrator: /(?<![\p{L}\p{N}_])(?:he|she|they|the\s+(?:protagonist|viewpoint\s+character))(?![\p{L}\p{N}_])/iu,
  },
  fr: {
    cognition: /(?<![\p{L}\p{N}_])(?:sait|savait|savent|savaient|su|connaît|connaissait|connaissent|comprit|comprend|souvenait|souvient|reconnaît|reconnut)(?![\p{L}\p{N}_])/iu,
    acquisition: /(?<![\p{L}\p{N}_])(?:dit|raconté|entendit|entendu|vit|vu|découvert|lu|reçu|apprit|appris)(?![\p{L}\p{N}_])/iu,
    speculative: /(?<![\p{L}\p{N}_])(?:si|peut-être|pourrait|pourraient|imaginait|rêvait)(?![\p{L}\p{N}_])/iu,
    negative: /(?<![\p{L}\p{N}_])(?:pas|jamais|aucun|aucune)(?![\p{L}\p{N}_])/iu,
    contrast: /(?<![\p{L}\p{N}_])(?:mais|pourtant)(?![\p{L}\p{N}_])/giu,
    narrator: /(?<![\p{L}\p{N}_])(?:il|elle|ils|elles|le\s+protagoniste|la\s+protagoniste)(?![\p{L}\p{N}_])/iu,
  },
  de: {
    cognition: /(?<![\p{L}\p{N}_])(?:weiß|weiss|wusste|wissen|wussten|erinnert|erinnerte|erkennt|erkannte|versteht|verstand)(?![\p{L}\p{N}_])/iu,
    acquisition: /(?<![\p{L}\p{N}_])(?:erfuhr|erfahren|hörte|gehört|sah|gesehen|entdeckte|gelesen|erhielt|gesagt)(?![\p{L}\p{N}_])/iu,
    speculative: /(?<![\p{L}\p{N}_])(?:wenn|falls|vielleicht|könnte|könnten|träumte)(?![\p{L}\p{N}_])/iu,
    negative: /(?<![\p{L}\p{N}_])(?:nicht|nie|noch\s+nicht)(?![\p{L}\p{N}_])/iu,
    contrast: /(?<![\p{L}\p{N}_])(?:aber|jedoch)(?![\p{L}\p{N}_])/giu,
    narrator: /(?<![\p{L}\p{N}_])(?:er|sie|die\s+perspektivfigur)(?![\p{L}\p{N}_])/iu,
  },
  it: {
    cognition: /(?<![\p{L}\p{N}_])(?:sa|sapeva|sanno|sapevano|seppe|ricorda|ricordava|capisce|capì|riconosce|riconobbe)(?![\p{L}\p{N}_])/iu,
    acquisition: /(?<![\p{L}\p{N}_])(?:disse|detto|sentì|sentito|vide|visto|scoprì|scoperto|lesse|letto|ricevette|ricevuto|apprese)(?![\p{L}\p{N}_])/iu,
    speculative: /(?<![\p{L}\p{N}_])(?:se|forse|potrebbe|potrebbero|immaginava|sognava)(?![\p{L}\p{N}_])/iu,
    negative: /(?<![\p{L}\p{N}_])(?:non|mai|nessun[oa]?)(?![\p{L}\p{N}_])/iu,
    contrast: /(?<![\p{L}\p{N}_])(?:ma|però)(?![\p{L}\p{N}_])/giu,
    narrator: /(?<![\p{L}\p{N}_])(?:lui|lei|il\s+protagonista|la\s+protagonista)(?![\p{L}\p{N}_])/iu,
  },
  es: {
    cognition: /(?<![\p{L}\p{N}_])(?:sabe|sabía|saben|sabían|supo|recuerda|recordaba|comprende|comprendió|reconoce|reconoció)(?![\p{L}\p{N}_])/iu,
    acquisition: /(?<![\p{L}\p{N}_])(?:dijo|dicho|oyó|oído|vio|visto|descubrió|descubierto|leyó|leído|recibió|recibido|aprendió)(?![\p{L}\p{N}_])/iu,
    speculative: /(?<![\p{L}\p{N}_])(?:si|quizás|quizá|tal\s+vez|podría|podrían|imaginaba|soñaba)(?![\p{L}\p{N}_])/iu,
    negative: /(?<![\p{L}\p{N}_])(?:no|nunca|todavía\s+no|aún\s+no)(?![\p{L}\p{N}_])/iu,
    contrast: /(?<![\p{L}\p{N}_])(?:pero|sin\s+embargo)(?![\p{L}\p{N}_])/giu,
    narrator: /(?<![\p{L}\p{N}_])(?:él|ella|ellos|ellas|el\s+protagonista|la\s+protagonista)(?![\p{L}\p{N}_])/iu,
  },
}

export interface ProseBoundaryTextIndexV1 { normalized: string; starts: number[]; ends: number[] }
/** Keep raw UTF16 offsets while normalizing a comparison view. Latin combining
 * marks remain with their base; supplementary characters are never split. */
export function indexProseBoundaryTextV1(value: string, normalize: (value: string) => string): ProseBoundaryTextIndexV1 {
  const chunks: string[] = [], starts: number[] = [], ends: number[] = []
  for (const match of value.matchAll(PROSE_BOUNDARY_NATIVE_RULES_V1.graphemes)) {
    const text = normalize(match[0]), start = match.index, end = start + match[0].length
    chunks.push(text)
    for (let index = 0; index < text.length; index++) { starts.push(start); ends.push(end) }
  }
  return { normalized: chunks.join(''), starts, ends }
}

export function proseBoundaryRawSentenceV1(value: string, start: number, end: number, contrast?: RegExp): { text: string; prefix: string } {
  const markers = ['。', '！', '？', '；', '.', '!', '?', ';', '\n']
  const before = Math.max(-1, ...markers.map(marker => value.lastIndexOf(marker, start - 1)))
  const stops = markers.map(marker => value.indexOf(marker, end)).filter(index => index >= 0)
  const after = stops.length ? Math.min(...stops) : value.length
  let prefix = value.slice(before + 1, start).slice(-160)
  const contrasts = contrast ? [...prefix.matchAll(contrast)] : []
  const last = contrasts[contrasts.length - 1]
  if (last) prefix = prefix.slice(last.index + last[0].length)
  return { text: value.slice(before + 1, after + 1), prefix }
}
