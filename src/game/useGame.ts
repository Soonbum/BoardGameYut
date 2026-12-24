import { useCallback, useEffect, useRef, useState } from 'react'
import {
  applyMove, applyThrow, continueForRanks, randomSticks,
  type GameState, type MoveOption, type Sticks, type ThrowName,
} from './engine'
import { playMove, playThrow } from './sound'
import { saveGame } from './storage'
import { landingAt, SETTLED_AT } from './throwMotion'

/**
 * 던지기와 이동은 결과를 읽는 데 필요한 움직임이라 기기 설정과 상관없이 같은 속도로 보여준다.
 * '동작 줄이기'(Windows의 애니메이션 효과 끔)에 맞춰 시간을 줄이면 오히려 너무 빨라 따라갈 수 없다.
 */
const THROW_MS = 1500
const STEP_MS = 260

export type Animation =
  | { kind: 'throw'; sticks: Sticks; startedAt: number; duration: number }
  | { kind: 'move'; player: number; option: MoveOption; startedAt: number; stepMs: number }

/**
 * 결과는 행동하는 즉시 확정해 저장하고(새로고침으로 다시 던질 수 없다),
 * 화면에는 애니메이션이 끝난 뒤에 반영한다.
 */
export function useGame(initial: GameState) {
  const [view, setView] = useState(initial)
  const [animation, setAnimation] = useState<Animation | null>(null)
  const timer = useRef<number | undefined>(undefined)
  const busy = useRef(false)

  useEffect(() => () => {
    window.clearTimeout(timer.current)
    busy.current = false
  }, [])

  const run = useCallback((next: GameState, anim: Animation, duration: number) => {
    busy.current = true
    saveGame(next)
    setAnimation(anim)
    timer.current = window.setTimeout(() => {
      busy.current = false
      setAnimation(null)
      setView(next)
    }, duration)
  }, [])

  const throwSticks = useCallback(() => {
    if (busy.current || view.phase !== 'throw') return
    const sticks = randomSticks()
    run(applyThrow(view, sticks), { kind: 'throw', sticks, startedAt: performance.now(), duration: THROW_MS }, THROW_MS)
    const seconds = THROW_MS / 1000
    playThrow([0, 1, 2, 3].map((i) => landingAt(i) * seconds), SETTLED_AT * seconds)
  }, [run, view])

  const move = useCallback((result: ThrowName, option: MoveOption) => {
    if (busy.current || view.phase !== 'move') return
    const steps = option.path.length + (option.finished ? 1 : 0)
    run(
      applyMove(view, result, option.pieces[0]),
      { kind: 'move', player: view.turn, option, startedAt: performance.now(), stepMs: STEP_MS },
      steps * STEP_MS + 100,
    )
    playMove(steps, STEP_MS / 1000)
  }, [run, view])

  const playOn = useCallback(() => {
    const next = continueForRanks(view)
    saveGame(next)
    setView(next)
  }, [view])

  return { view, animation, throwSticks, move, playOn }
}
