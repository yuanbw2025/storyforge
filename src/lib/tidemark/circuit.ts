export const TIDEMARK_CIRCUIT_CLUE = 'circuit'
export const TIDEMARK_CIRCUIT_ACTION = `inspect.${TIDEMARK_CIRCUIT_CLUE}`

export const TIDEMARK_CIRCUIT_PROMPT = {
  title: '三枚铜舌',
  instructions: '赫生在齿轮盒上刻了三行小字：先让船底听见，再让塔顶回答，最后把声音交还岸上的人。',
  hint: '船底 · 低音 / 塔顶 · 高音 / 岸上 · 中音',
  notes: [
    { value: 1, label: '低' },
    { value: 2, label: '中' },
    { value: 3, label: '高' },
  ],
} as const

export function matchesTidemarkCircuitNotes(notes: readonly number[]) {
  return notes.length === 3 && notes[0] === 1 && notes[1] === 3 && notes[2] === 2
}
