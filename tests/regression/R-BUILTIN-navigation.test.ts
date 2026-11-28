import { describe, expect, it } from 'vitest'
import { advanceWalkingPath, gridWalkingPath, walkingFrameSeconds, type Point } from '../../src/lib/builtin-adventure/navigation'
import { PLACES } from '../../src/lib/aphelion/definition'
import { walkable, walkingPath } from '../../src/lib/aphelion/navigation'
import { PLACES as ECHO_PLACES } from '../../src/lib/tidemark-echo/definition'
import { echoWalkable, echoWalkingPath } from '../../src/lib/tidemark-echo/navigation'

describe('内置 3D 导航在慢帧中的位移与碰撞', () => {
  it.each([1 / 60, 1 / 5, 1])('以 %f 秒步长穿过全部空间站区域，不在路径拐点停顿', dt => {
    let position = { x: PLACES[0].x, z: PLACES[0].z + 2 }
    for (const destination of [...PLACES.slice(1), PLACES[0]]) {
      const path = walkingPath(position, destination)
      expect(path.length).toBeGreaterThan(0)
      for (let elapsed = 0; path.length && elapsed < 30; elapsed += dt) {
        position = advanceWalkingPath(position, path, 6.5 * walkingFrameSeconds(dt * 1000), walkable)
        expect(walkable(position)).toBe(true)
      }
      expect(path, `到达 ${destination.title}`).toHaveLength(0)
      expect(Math.hypot(position.x - destination.x, position.z - destination.z)).toBeLessThan(0.001)
    }
  })

  it.each([1 / 60, 1 / 5, 1])('短篇以 %f 秒步长完成开闸后的救援路线，保持碰撞边界', dt => {
    let position = { x: ECHO_PLACES[0].x, z: ECHO_PLACES[0].z }
    const boat = ECHO_PLACES.find(place => place.key === 'boat')!
    expect(echoWalkingPath(position, boat, false)).toHaveLength(0)
    for (const destination of [...ECHO_PLACES.slice(1), ECHO_PLACES[0]]) {
      const path = echoWalkingPath(position, destination, true)
      expect(path.length).toBeGreaterThan(0)
      for (let elapsed = 0; path.length && elapsed < 10; elapsed += dt) {
        position = advanceWalkingPath(position, path, 5.6 * walkingFrameSeconds(dt * 1000), point => echoWalkable(point, true))
        expect(echoWalkable(position, true)).toBe(true)
      }
      expect(path, `到达 ${destination.title}`).toHaveLength(0)
      expect(Math.hypot(position.x - destination.x, position.z - destination.z)).toBeLessThan(0.001)
    }
  })

  it('合法桥口的最后一个碰撞子步精确落在原路点，不因舍入停走', () => {
    // Reached by the real boat-to-quay route with seeded uneven render frames.
    const from = { x: 8.049579254424206, z: 1.3761007451375476e-18 }
    const waypoint = { x: 8, z: 0 }, path = [waypoint]
    expect(echoWalkable(from, true)).toBe(true)
    expect(echoWalkable(waypoint, true)).toBe(true)
    expect(advanceWalkingPath(from, path, 1, point => echoWalkable(point, true))).toEqual(waypoint)
    expect(path).toHaveLength(0)
  })

  it('不均匀慢帧能完成真实桥口返岸路线，不重复卡在同一合法路点', () => {
    const boat = ECHO_PLACES.find(place => place.key === 'boat')!
    const quay = ECHO_PLACES.find(place => place.key === 'quay')!
    let position: Point = { x: boat.x, z: boat.z }, seed = 738
    const path = echoWalkingPath(position, quay, true)
    for (let elapsed = 0; path.length && elapsed < 10;) {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
      const milliseconds = 10 + seed / 2 ** 32 * 990
      elapsed += milliseconds / 1000
      position = advanceWalkingPath(position, path, 5.6 * walkingFrameSeconds(milliseconds), point => echoWalkable(point, true))
      expect(echoWalkable(position, true)).toBe(true)
    }
    expect(path).toHaveLength(0)
    expect(Math.hypot(position.x - quay.x, position.z - quay.z)).toBeLessThan(0.001)
  })

  it('精确落点仍拒绝不可行走目标，不放宽碰撞边界', () => {
    const from = { x: 8, z: 0.05 }, blocked = { x: 8, z: -0.05 }, path = [blocked]
    expect(echoWalkable(from, true)).toBe(true)
    expect(echoWalkable(blocked, true)).toBe(false)
    expect(advanceWalkingPath(from, path, 1, point => echoWalkable(point, true))).toEqual(from)
    expect(path).toEqual([blocked])
  })

  it('恢复长时间停顿时位移有界，不接受倒流或无效时钟', () => {
    expect(walkingFrameSeconds(10_000)).toBe(1)
    expect(walkingFrameSeconds(-100)).toBe(0)
    expect(walkingFrameSeconds(Number.NaN)).toBe(0)
  })

  it('路径能绕过障碍，长帧也不能穿墙或越过目标', () => {
    const allowed = (p: { x: number; z: number }) => Math.abs(p.x) <= 12 && Math.abs(p.z) <= 12
      && !(Math.abs(p.x) < 3 && Math.abs(p.z) < 4)
    let position = { x: -8, z: 0 }
    const target = { x: 8, z: 0 }
    const path = gridWalkingPath(position, target, allowed)
    for (let frame = 0; path.length && frame < 100; frame++) {
      position = advanceWalkingPath(position, path, 8, allowed)
      expect(allowed(position)).toBe(true)
    }
    expect(path).toHaveLength(0)
    expect(position.x).toBeCloseTo(target.x, 6)
    expect(position.z).toBeCloseTo(target.z, 6)
    const direct = [target]
    const blocked = advanceWalkingPath({ x: -4, z: 0 }, direct, 10, allowed)
    expect(blocked.x).toBeLessThanOrEqual(-3)
    expect(direct).toHaveLength(1)
  })
})
