/**
 * 윷판 29밭.
 *
 *  0        참먹이(출발·도착)          1~19  바깥 길 (5 모, 10 뒷모, 15 찌모)
 *  20,21    모 → 방 안쪽 길            22    방(가운데)
 *  23,24    방 → 찌모 안쪽 길          25,26 뒷모 → 방 안쪽 길
 *  27,28    방 → 참먹이 안쪽 길
 */
export const START = 0
export const CENTER = 22
export const NODE_COUNT = 29

export const NODE_NAMES: readonly string[] = [
  '참먹이', '도', '개', '걸', '윷', '모',
  '뒷도', '뒷개', '뒷걸', '뒷윷', '뒷모',
  '찌도', '찌개', '찌걸', '찌윷', '찌모',
  '날도', '날개', '날걸', '날윷',
  '모도', '모개', '방', '속윷', '속모',
  '뒷모도', '뒷모개', '사려', '안찌',
]

/** 이 밭에 "멈췄다가" 출발할 때만 타는 지름길 */
const SHORTCUT: Record<number, number> = { 5: 20, 10: 25, [CENTER]: 27 }

/** 지나온 길 기록이 없을 때 백도로 물러날 밭 */
const PREVIOUS: Record<number, number> = { 0: 19, 15: 14, 20: 5, 22: 21, 25: 10, 27: 22 }

/** 지나가는 중의 다음 밭. from은 직전에 밟은 밭. */
function passThrough(node: number, from: number): number {
  if (node === CENTER) return from === 26 ? 27 : 23
  if (node === 19 || node === 28) return START
  if (node === 21 || node === 26) return CENTER
  if (node === 24) return 15
  return node + 1
}

export interface ForwardMove {
  /** 차례로 밟는 밭. 마지막이 도착 밭이다. */
  path: number[]
  /** 참먹이를 지나 말이 났는지 */
  finished: boolean
}

/** node가 null이면 대기 중인 말 */
export function forward(node: number | null, steps: number): ForwardMove {
  // 참먹이에 멈춰 있던 말은 한 칸만 움직여도 난다.
  if (node === START) return { path: [], finished: true }
  const path: number[] = []
  let from = -1
  let at = node ?? START
  for (let i = 0; i < steps; i++) {
    const next = i === 0 ? (SHORTCUT[at] ?? passThrough(at, from)) : passThrough(at, from)
    path.push(next)
    from = at
    at = next
    if (at === START && i < steps - 1) return { path, finished: true }
  }
  return { path, finished: false }
}

/** 백도: 온 길을 따라 한 칸 물러난다. */
export function backward(node: number, trail: readonly number[]): { to: number; trail: number[] } {
  if (trail.length > 0) return { to: trail[trail.length - 1], trail: trail.slice(0, -1) }
  return { to: PREVIOUS[node] ?? node - 1, trail: [] }
}

const HALF = 4
const lerp = (a: number, b: number, t: number) => a + (b - a) * t

/** 윷판 위의 좌표 [x, z]. 참먹이가 오른쪽 아래, 진행 방향은 반시계. */
export const NODE_POSITIONS: ReadonlyArray<readonly [number, number]> = Array.from(
  { length: NODE_COUNT },
  (_, n): [number, number] => {
    const step = (HALF * 2) / 5
    if (n <= 5) return [HALF, HALF - n * step]
    if (n <= 10) return [HALF - (n - 5) * step, -HALF]
    if (n <= 15) return [-HALF, -HALF + (n - 10) * step]
    if (n <= 19) return [-HALF + (n - 15) * step, HALF]
    if (n === CENTER) return [0, 0]
    const third = (a: number, t: number) => lerp(a, 0, t)
    switch (n) {
      case 20: return [third(HALF, 1 / 3), third(-HALF, 1 / 3)]
      case 21: return [third(HALF, 2 / 3), third(-HALF, 2 / 3)]
      case 23: return [third(-HALF, 2 / 3), third(HALF, 2 / 3)]
      case 24: return [third(-HALF, 1 / 3), third(HALF, 1 / 3)]
      case 25: return [third(-HALF, 1 / 3), third(-HALF, 1 / 3)]
      case 26: return [third(-HALF, 2 / 3), third(-HALF, 2 / 3)]
      case 27: return [third(HALF, 2 / 3), third(HALF, 2 / 3)]
      default: return [third(HALF, 1 / 3), third(HALF, 1 / 3)]
    }
  },
)
