/** 손가락으로 쓰는 기기는 대체로 그래픽 성능이 낮고 화면이 촘촘하다. */
const touch = window.matchMedia('(pointer: coarse)').matches

export const MAX_DPR = touch ? 1.5 : 2
export const SHADOW_MAP_SIZE = touch ? 1024 : 2048
