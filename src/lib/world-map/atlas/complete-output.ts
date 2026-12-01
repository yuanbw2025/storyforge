import type { ChatMessage } from '../../types'

export const WORLD_MAP_MAX_PARTS_PER_STAGE_V1 = 3
export const WORLD_MAP_CONTINUATION_INSTRUCTION_V1 = '当前请求只续写上一条已保存 JSON 的剩余后缀；这条输出格式要求替代上文“输出完整 JSON 对象”的要求。不要重新开始对象，不要复述已有前缀；直接从前缀末尾的下一个字符继续。原文来源、名称和布局约束仍全部有效。'

export class WorldMapOutputIncompleteErrorV1 extends Error {
  constructor() {
    super('模型连续达到输出长度上限，地图仍未完整返回。已保留原答，未保存地图，也不会自动重发。')
  }
}

/** Continue only a provider-confirmed length stop. Transport errors and unknown
 * outcomes are never retried; every partial answer is saved before another call. */
export async function completeWorldMapOutputV1(input: {
  messages: ChatMessage[]
  dispatch: (messages: ChatMessage[], result: { finishReason?: string }, part: number) => Promise<string>
  savePartial: (raw: string, part: number) => Promise<void>
  beforeContinue: (messages: ChatMessage[], part: number) => Promise<void>
}): Promise<string> {
  let raw = ''
  for (let part = 1; part <= WORLD_MAP_MAX_PARTS_PER_STAGE_V1; part++) {
    const messages: ChatMessage[] = part === 1 ? input.messages : [...input.messages.map(message => message.role === 'system'
      ? { ...message, content: message.content + '\n' + WORLD_MAP_CONTINUATION_INSTRUCTION_V1 } : message),
      { role: 'assistant', content: raw },
      { role: 'user', content: '上条回答已被服务的输出长度上限截断，以上是已保存的完整前缀。只输出该 JSON 从最后一个字符之后紧接着的剩余内容；不要重写、复述前缀，不要 Markdown、说明或额外字符。保留本阶段既定字段与资料约束，直到完整 JSON 结束。' }]
    if (part > 1) await input.beforeContinue(messages, part)
    const result: { finishReason?: string } = {}
    raw += await input.dispatch(messages, result, part)
    if (result.finishReason !== 'length') return raw
    await input.savePartial(raw, part)
  }
  throw new WorldMapOutputIncompleteErrorV1()
}
