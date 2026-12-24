export interface Tray { x: number; z: number; scale: number }
export interface SceneLayout {
  trays: Tray[]
  mat: { x: number; z: number }
  /** 카메라가 담아야 할 바닥 범위 */
  bounds: { minX: number; maxX: number; minZ: number; maxZ: number }
}

export const BOARD_HALF = 5
export const MAT_HALF = 2.1
const GAP = 0.35

/**
 * 세로 화면은 말판을 위, 멍석을 아래에 두고
 * 가로 화면은 말판을 왼쪽, 멍석을 오른쪽에 둔다.
 */
export function sceneLayout(portrait: boolean, players: number): SceneLayout {
  const perLine = players > 10 ? 7 : 5
  const pitch = (BOARD_HALF * 2) / perLine
  const lines = Math.ceil(players / perLine)
  const depth = BOARD_HALF + GAP + lines * pitch
  const matCenter = BOARD_HALF + GAP + MAT_HALF
  const trays = Array.from({ length: players }, (_, i): Tray => {
    const line = Math.floor(i / perLine)
    const inLine = Math.min(perLine, players - line * perLine)
    const along = ((i % perLine) - (inLine - 1) / 2) * pitch
    const away = -(BOARD_HALF + GAP + (line + 0.5) * pitch)
    return { x: portrait ? along : away, z: portrait ? away : along, scale: pitch / 2 }
  })
  const far = matCenter + MAT_HALF
  return portrait
    ? { trays, mat: { x: 0, z: matCenter }, bounds: { minX: -BOARD_HALF, maxX: BOARD_HALF, minZ: -depth, maxZ: far } }
    : { trays, mat: { x: matCenter, z: 0 }, bounds: { minX: -depth, maxX: far, minZ: -BOARD_HALF, maxZ: BOARD_HALF } }
}
