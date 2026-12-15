import { translateWorldGenerationSource } from '../../i18n/world-generation-source'

export type WholeJSONErrorFormatter = (key: 'wholeTextRequired' | 'wholeJSONRequired', label: string) => string

/** Accept only the entire JSON text or one whole JSON code block. The model's
 * raw response remains in the durable run; this never repairs the JSON body. */
export function wholeJSONContainerTextV1(output: string, label = translateWorldGenerationSource('candidateLabel'), format: WholeJSONErrorFormatter = (key, label) => translateWorldGenerationSource(key, { label })): string {
  if (typeof output !== 'string') throw new Error(format('wholeTextRequired', label))
  const input = output.trim()
  if (!input.startsWith('```') && !input.endsWith('```')) return input
  const block = /^```(?:json)?[ \t]*\r?\n([\s\S]*)\r?\n```$/i.exec(input)
  if (!block) throw new Error(format('wholeJSONRequired', label))
  return block[1].trim()
}
