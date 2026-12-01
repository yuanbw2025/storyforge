import { describe, expect, it, vi } from 'vitest'
import { completeWorldMapOutputV1 } from '../../src/lib/world-map/atlas/complete-output'

const messages = [{ role: 'user' as const, content: '登记资料与目标' }]
describe('大地图仅续接确定的长度中断', () => {
  it('先保存原答前缀，再续接；保留同一来源且不重发首轮', async () => {
    const order: string[] = []
    const dispatch = vi.fn(async (input, result) => {
      order.push('dispatch')
      result.finishReason = order.length === 1 ? 'length' : 'stop'
      if (order.length === 1) return '{"name":"城'
      expect(input[0]).toEqual(messages[0])
      expect(input[1]).toEqual({ role: 'assistant', content: '{"name":"城' })
      return '池"}'
    })
    const raw = await completeWorldMapOutputV1({ messages, dispatch,
      savePartial: async prefix => { expect(prefix).toBe('{"name":"城'); order.push('saved') },
      beforeContinue: async () => { order.push('continue') },
    })
    expect(JSON.parse(raw)).toEqual({ name: '城池' })
    expect(order).toEqual(['dispatch','saved','continue','dispatch'])
  })
  it('达到三段上限就停止，保留全部前缀，不追加调用', async () => {
    const savePartial = vi.fn(async () => {})
    const dispatch = vi.fn(async (_input, result) => { result.finishReason = 'length'; return 'x' })
    await expect(completeWorldMapOutputV1({ messages, dispatch, savePartial,
      beforeContinue: async () => {},
    })).rejects.toThrow(/未完整返回/)
    expect(dispatch).toHaveBeenCalledTimes(3)
    expect(savePartial.mock.calls.map(call => call[0])).toEqual(['x','xx','xxx'])
  })
  it('未知终态、格式错误和网络失败都不触发续接，保存失败也不发送下一次', async () => {
    const unknown = vi.fn(async () => '{"未完成":')
    expect(await completeWorldMapOutputV1({ messages, dispatch: unknown,
      savePartial: async () => {}, beforeContinue: async () => {},
    })).toBe('{"未完成":')
    expect(unknown).toHaveBeenCalledTimes(1)
    const failed = vi.fn(async () => { throw Error('HTTP 403') })
    await expect(completeWorldMapOutputV1({ messages, dispatch: failed,
      savePartial: async () => {}, beforeContinue: async () => {},
    })).rejects.toThrow('403')
    expect(failed).toHaveBeenCalledTimes(1)
    const partial = vi.fn(async (_input, result) => { result.finishReason = 'length'; return 'x' })
    await expect(completeWorldMapOutputV1({ messages, dispatch: partial,
      savePartial: async () => { throw Error('save-failed') }, beforeContinue: async () => {},
    })).rejects.toThrow('save-failed')
    expect(partial).toHaveBeenCalledTimes(1)
  })
})
