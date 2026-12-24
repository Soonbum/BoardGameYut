/** 윷가락 움직임의 시간표. 화면과 소리가 함께 쓴다. 값은 던지기 전체를 1로 본 비율이다. */
const DELAY = 0.05
const END = 0.94
/** 가락 하나의 움직임 중 처음 바닥에 닿을 때까지의 비율 */
const FLIGHT = 0.72

const clamp = (v: number) => Math.min(1, Math.max(0, v))

/** air: 날아가는 정도, bounce: 닿은 뒤 튀는 정도 (각각 0~1) */
export function stickMotion(progress: number, stick: number) {
  const delay = stick * DELAY
  const t = clamp((progress - delay) / (END - delay))
  return { air: clamp(t / FLIGHT), bounce: clamp((t - FLIGHT) / (1 - FLIGHT)) }
}

/** 가락이 처음 바닥에 닿는 때 */
export const landingAt = (stick: number) => stick * DELAY + FLIGHT * (END - stick * DELAY)
/** 튀었던 가락이 멈추는 때 */
export const SETTLED_AT = END
