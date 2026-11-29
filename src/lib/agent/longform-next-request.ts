export type LongformNextRequestV1 =
  | { kind: 'chapter'; ordinal: number; title: string }
  | { kind: 'review' }
  | { kind: 'choose' }

/** Uses the already-read production state. A language switch never reads data
 * again or changes whether the author is being asked to discuss or generate. */
export function longformNextRequestSpecV1(rows: readonly { written: boolean; ordinal: number; title: string }[]): LongformNextRequestV1 {
  const missing = rows.find(row => !row.written)
  return missing ? { kind: 'chapter', ordinal: missing.ordinal, title: missing.title }
    : rows.length ? { kind: 'review' } : { kind: 'choose' }
}
