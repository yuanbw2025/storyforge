/** Bounded lexical hints, not semantic verdicts. Display language and author
 * content stay outside this scanner; it never edits text or admits evidence. */
export const ACQUISITION_TEXT_LANGUAGES = ['en', 'fr', 'de', 'it', 'es'] as const
type Language = typeof ACQUISITION_TEXT_LANGUAGES[number]
type Span = { start: number; end: number }
interface Token extends Span { value: string }
interface Profile {
  language: Language; verbs: string; negatives: string; modals: string; auxiliaries: string
  conditionals: string; agent: string; phrases?: string[]; separated?: [string, string]
}
const profiles: readonly Profile[] = [
  { language: 'en', verbs: 'acquire acquires acquired obtain obtains obtained get gets got gotten take takes took taken find finds found receive receives received retrieve retrieves retrieved regain regains regained reclaim reclaims reclaimed',
    negatives: "not never no didn't doesn't don't hasn't haven't hadn't can't couldn't wouldn't won't isn't wasn't weren't cannot",
    modals: 'will would could might may should must can shall', conditionals: 'if unless', agent: 'by',
    auxiliaries: 'has have had do does did is are was were just again once finally now then already recently quickly slowly suddenly', separated: ['pick picks picked picking', 'up'] },
  { language: 'fr', verbs: 'acquiert acquièrent acquit acquis acquise acquises obtient obtiennent obtint obtenu obtenue obtenus obtenues reçoit reçoivent reçut reçu reçue reçus reçues trouve trouvent trouva trouvé trouvée trouvés trouvées retrouve retrouvent retrouva retrouvé retrouvée retrouvés retrouvées prend prennent prit pris prise prises ramasse ramassent ramassa ramassé ramassée ramassés ramassées récupère récupèrent récupéra récupéré récupérée récupérés récupérées reprend reprennent reprit repris reprise reprises',
    negatives: 'pas jamais aucun aucune ni', modals: 'pourrait pourra va doit devrait peut allait', conditionals: 'si', agent: 'par',
    auxiliaries: "a ont avait avaient vient juste encore enfin déjà soudain alors puis de nouveau en ne l'a l'ont l'avait l'avaient n'a n'ont n'avait n'avaient" },
  { language: 'de', verbs: 'bekommt bekam bekamen bekommen erhält erhielt erhielten erhalten erwirbt erwarb erwarben erworben findet fand fanden gefunden nimmt nahm nahmen genommen empfängt empfing empfingen empfangen holt holte holten geholt zurückerhalten zurückbekommen',
    negatives: 'nicht nie niemals kein keine keinen keinem keiner keines', modals: 'wird würde könnte kann soll sollte muss dürfte möchte zu', conditionals: 'wenn falls', agent: 'von',
    auxiliaries: 'hat haben hatte hatten gerade wieder erneut endlich nun dann bereits kürzlich schnell langsam plötzlich schließlich', separated: ['hebt hob hoben hebt', 'auf'] },
  { language: 'it', verbs: 'acquisisce acquisiscono acquisì acquisito acquisita acquisiti acquisite ottiene ottengono ottenne ottenuto ottenuta ottenuti ottenute riceve ricevono ricevette ricevuto ricevuta ricevuti ricevute trova trovano trovò trovato trovata trovati trovate ritrova ritrovano ritrovò ritrovato ritrovata ritrovati ritrovate prende prendono prese preso presa presi prese raccoglie raccolgono raccolse raccolto raccolta raccolti raccolte recupera recuperano recuperò recuperato recuperata recuperati recuperate',
    negatives: 'non mai nessun nessuna nessuno né', modals: 'potrebbe potrà può deve dovrebbe vorrebbe dovrà', conditionals: 'se qualora', agent: 'da',
    auxiliaries: 'ha hanno aveva avevano appena ancora finalmente già ora poi nuovamente improvvisamente', phrases: ['tornò a ottenere', 'tornò a ricevere', 'tornò a trovare', 'tornò a prendere'] },
  { language: 'es', verbs: 'adquiere adquieren adquirió adquirido adquirida adquiridos adquiridas obtiene obtienen obtuvo obtenido obtenida obtenidos obtenidas recibe reciben recibió recibido recibida recibidos recibidas encuentra encuentran encontró encontrado encontrada encontrados encontradas halla hallan halló hallado hallada hallados halladas toma toman tomó tomado tomada tomados tomadas recoge recogen recogió recogido recogida recogidos recogidas recupera recuperan recuperó recuperado recuperada recuperados recuperadas',
    negatives: 'no nunca jamás ningún ninguna ninguno ni', modals: 'podría podrá puede debe debería va irá quiere quería', conditionals: 'si', agent: 'por',
    auxiliaries: 'ha han había habían acaba otra vez finalmente ya ahora luego nuevamente de nuevo rápidamente', phrases: ['volvió a obtener', 'volvió a recibir', 'volvió a encontrar', 'volvió a tomar', 'volvió a recoger'] },
]
const words = (text: string) => new Set(text.split(' '))
const compiled = profiles.map(profile => ({ ...profile, verbSet: words(profile.verbs), negativeSet: words(profile.negatives),
  modalSet: words(profile.modals), conditionalSet: words(profile.conditionals), auxiliarySet: words(profile.auxiliaries),
  separatedHead: words(profile.separated?.[0] ?? ''), phraseWords: (profile.phrases ?? []).map(phrase => phrase.split(' ')) }))
const nonNegatingPairs = new Set(['not only', 'not just', 'pas seulement', 'nicht nur', 'nicht ohne', 'non solo', 'no solo', 'no sólo', 'no solamente'])
const fold = (text: string) => text.normalize('NFC').toLowerCase().replace(/’/g, "'").replace(/\s+/gu, ' ')
const boundary = (text: string, start: number, end: number, needle: string) =>
  (!/^[\p{L}\p{N}\p{M}]/u.test(needle) || !/[\p{L}\p{N}\p{M}]$/u.test(text.slice(Math.max(0, start - 2), start)))
  && (!/[\p{L}\p{N}\p{M}]$/u.test(needle) || !/^[\p{L}\p{N}\p{M}]/u.test(text.slice(end, end + 2)))

/** Latin decomposed accents and case folding can change UTF16 lengths. Every
 * normalized unit retains the complete original cluster's exact boundaries. */
function indexedText(text: string) {
  let normalized = ''
  const starts: number[] = [], ends: number[] = []
  for (const match of text.matchAll(/\s+|\P{M}\p{M}*|\p{M}+/gu)) {
    const value = fold(match[0]); normalized += value
    for (let i = 0; i < value.length; i++) { starts.push(match.index!); ends.push(match.index! + match[0].length) }
  }
  return { normalized, starts, ends }
}
function fallbackSentences(text: string, offset: number): Span[] {
  const result: Span[] = []; let start = 0
  for (let i = 0; i < text.length; i++) {
    const c = text[i]
    if (!'.!?。！？'.includes(c)) continue
    if (c === '.' && (/\d/u.test(text[i - 1] ?? '') && /\d/u.test(text[i + 1] ?? '')
      || /(?:\b(?:mr|mrs|ms|dr|prof|sr|jr|mme|mlle|sig|sigra|sra|srta|ud|etc)|\b\p{L})$/iu.test(text.slice(start, i)))) continue
    let end = i + 1
    while (end < text.length && /[.!?。！？"'’”»)\]}]/u.test(text[end])) end++
    result.push({ start: offset + start, end: offset + end }); start = end; i = end - 1
  }
  if (start < text.length) result.push({ start: offset + start, end: offset + text.length })
  return result
}
type SentenceSegmenter = new (language: string, options: { granularity: 'sentence' }) => { segment(text: string): Iterable<{ index: number; segment: string }> }
export interface AcquisitionMention extends Span { quote: string; subject: string | null | undefined }

export function createAcquisitionTextScanner(text: string, characterNames: readonly string[], options: { useSegmenter?: boolean } = {}) {
  const indexed = indexedText(text)
  const originalSpan = (start: number, end: number): Span => ({ start: indexed.starts[start], end: indexed.ends[end - 1] })
  const tokens: Token[] = [...indexed.normalized.matchAll(/[\p{L}\p{M}\p{N}]+(?:'[\p{L}\p{M}]+)*/gu)]
    .map(match => ({ ...originalSpan(match.index!, match.index! + match[0].length), value: match[0] }))
  const occurrences = (name: string): Span[] => {
    const needle = fold(name); if (!needle) return []
    const result: Span[] = []; let start = indexed.normalized.indexOf(needle)
    while (start >= 0) {
      const end = start + needle.length
      if (boundary(indexed.normalized, start, end, needle)) result.push(originalSpan(start, end))
      start = indexed.normalized.indexOf(needle, start + Math.max(1, needle.length))
    }
    return result
  }
  const actors = [...new Set(characterNames.filter(Boolean))].flatMap(name => occurrences(name).map(span => ({ ...span, name })))
  const sentences = new Map<Language, Span[]>()
  function sentenceSpans(language: Language): Span[] {
    let cached = sentences.get(language); if (cached) return cached
    const Segmenter = options.useSegmenter === false ? undefined : (Intl as typeof Intl & { Segmenter?: SentenceSegmenter }).Segmenter
    let segmenter: InstanceType<SentenceSegmenter> | undefined
    try { if (Segmenter) segmenter = new Segmenter(language, { granularity: 'sentence' }) } catch { /* Use the punctuation fallback. */ }
    cached = []
    for (const line of text.matchAll(/[^\n]*\n|[^\n]+$/g)) {
      if (segmenter) {
        try {
          for (const part of segmenter.segment(line[0])) cached.push({ start: line.index! + part.index, end: line.index! + part.index + part.segment.length })
          continue
        } catch { /* The tested punctuation fallback needs no runtime locale data. */ }
      }
      cached.push(...fallbackSentences(line[0], line.index!))
    }
    sentences.set(language, cached); return cached
  }
  const triggers = compiled.flatMap(profile => tokens.flatMap((token, index) => {
    const matches: Array<{ start: number; end: number; index: number; slots: number[]; profile: typeof profile }> = []
    if (profile.verbSet.has(token.value)) matches.push({ start: token.start, end: token.end, index, slots: [index], profile })
    if (profile.separatedHead.has(token.value)) {
      const tail = tokens.slice(index + 1, index + 9).find(part => part.value === profile.separated![1])
      if (tail) matches.push({ start: token.start, end: tail.end, index, slots: [index, tokens.indexOf(tail)], profile })
    }
    for (const phrase of profile.phraseWords) if (phrase.every((word, part) => tokens[index + part]?.value === word)) {
      matches.push({ start: token.start, end: tokens[index + phrase.length - 1].end, index, slots: phrase.map((_, part) => index + part), profile })
    }
    return matches
  }))
  function mentions(itemName: string): AcquisitionMention[] {
    const result: AcquisitionMention[] = []
    for (const item of occurrences(itemName)) {
      const protectedSpans = [item, ...actors]
      const protectedToken = (token: Span) => protectedSpans.some(span => span.start <= token.start && span.end >= token.end)
      for (const trigger of triggers) {
        if (trigger.slots.some(slot => protectedToken(tokens[slot]))) continue
        const gapStart = trigger.end <= item.start ? trigger.end : item.end
        const gapEnd = trigger.end <= item.start ? item.start : trigger.start
        if (gapEnd > gapStart && triggers.some(other => other !== trigger && other.start >= gapStart && other.end <= gapEnd
          && !other.slots.some(slot => protectedToken(tokens[slot])))) continue
        const spans = sentenceSpans(trigger.profile.language)
        let first = spans.findIndex(span => span.start <= item.start && span.end > item.start)
        if (first < 0) continue
        let last = first
        while (last + 1 < spans.length && spans[last].end < item.end) last++
        // A literal person's/item's punctuation is part of the identity, not a
        // license to attribute an action to somebody in another sentence.
        let expanded = true
        while (expanded) {
          expanded = false
          for (const span of protectedSpans) {
            if (span.start < spans[first].start && span.end > spans[first].start && first > 0) { first--; expanded = true }
            if (span.start < spans[last].end && span.end > spans[last].end && last + 1 < spans.length) { last++; expanded = true }
          }
        }
        const sentence = { start: spans[first].start, end: spans[last].end }
        if (trigger.start < sentence.start || trigger.end > sentence.end) continue
        const quote = text.slice(sentence.start, sentence.end).trim()
        if (/[?？][\s"'’”»)\]}]*$/u.test(quote)) continue
        let clauseStart = sentence.start, clauseEnd = sentence.end
        for (let p = sentence.start; p < sentence.end; p++) {
          if (!',;'.includes(text[p]) || /\d/u.test(text[p - 1] ?? '') && /\d/u.test(text[p + 1] ?? '') || protectedSpans.some(span => span.start <= p && span.end > p)) continue
          if (p < trigger.start) clauseStart = p + 1
          else if (p >= trigger.end) { clauseEnd = p; break }
        }
        if (item.start < clauseStart || item.end > clauseEnd) continue
        const local = tokens.filter(token => token.start >= clauseStart && token.end <= clauseEnd)
        const verbIndex = local.findIndex(token => token.start === trigger.start)
        if (verbIndex < 0 || local.filter(token => token.start >= Math.min(item.start, trigger.start) && token.end <= Math.max(item.end, trigger.end)).length > 14) continue
        const inItem = (token: Span) => item.start <= token.start && item.end >= token.end
        const before = local.slice(0, verbIndex).filter(token => !inItem(token))
        const after = local.slice(verbIndex).filter(token => !inItem(token) && token.start < Math.max(item.end, trigger.end) + (trigger.profile.language === 'de' ? 24 : 0))
        const p = trigger.profile
        const negated = [...before.slice(-6), ...after].some((token, i, window) => p.negativeSet.has(token.value)
          && !nonNegatingPairs.has(`${token.value} ${window[i + 1]?.value}`))
        const sentencePrefix = tokens.filter(token => token.start >= sentence.start && token.end <= trigger.start && !protectedToken(token))
        if (negated || sentencePrefix.some(token => p.conditionalSet.has(token.value)) || before.slice(-5).some(token => p.modalSet.has(token.value))) continue
        if (p.language === 'en' && ['take', 'takes', 'took', 'taken'].includes(tokens[trigger.index].value)
          && local.filter(token => token.start >= item.end).slice(0, 2).some(token => token.value === 'out')) continue
        const named = actors.filter(actor => actor.start >= clauseStart && actor.end <= clauseEnd)
        const direct = named.filter(actor => {
          if (actor.end > trigger.start) return false
          const gap = local.filter(token => token.start >= actor.end && token.end <= trigger.start)
            .filter((token, i, all) => !nonNegatingPairs.has(`${token.value} ${all[i + 1]?.value}`) && !nonNegatingPairs.has(`${all[i - 1]?.value} ${token.value}`))
          return gap.every(token => p.auxiliarySet.has(token.value)) || p.language === 'de'
            && gap.some(token => ['hat', 'haben', 'hatte', 'hatten'].includes(token.value))
            && gap.every(token => p.auxiliarySet.has(token.value) || ['den', 'die', 'das', 'dem', 'des', 'ein', 'eine', 'einen', 'einem'].includes(token.value)
              || item.start <= token.start && item.end >= token.end)
        })
          .sort((a, b) => b.end - a.end)[0]
        const passive = named.find(actor => local.filter(token => token.end <= actor.start).slice(-1)[0]?.value === p.agent && actor.start >= trigger.end)
        const inverted = p.language === 'de' && ['dann', 'danach', 'darauf', 'später', 'erneut', 'plötzlich', 'schließlich'].includes(before.slice(-1)[0]?.value ?? '')
          ? named.find(actor => actor.start >= trigger.end && !local.some(token => token.start >= trigger.end && token.end <= actor.start)) : undefined
        const subject = direct?.name ?? passive?.name ?? inverted?.name ?? (named.length ? null : undefined)
        result.push({ ...item, quote, subject }); break
      }
    }
    return result
  }
  return { mentions, sameName: (a: string, b: string) => fold(a) === fold(b) }
}
