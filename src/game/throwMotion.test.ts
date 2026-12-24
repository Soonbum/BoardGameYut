import { expect, it } from 'vitest'
import { landingAt, SETTLED_AT, stickMotion } from './throwMotion'

it('소리를 내는 때와 가락이 닿는 때가 같다', () => {
  for (const stick of [0, 1, 2, 3]) {
    expect(stickMotion(landingAt(stick) - 0.01, stick).air).toBeLessThan(1)
    expect(stickMotion(landingAt(stick) + 0.001, stick).air).toBe(1)
    expect(stickMotion(landingAt(stick), stick).bounce).toBeCloseTo(0)
    expect(stickMotion(SETTLED_AT, stick).bounce).toBeCloseTo(1)
  }
})
