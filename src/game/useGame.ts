import { useCallback, useEffect, useRef, useState } from 'react'
import {
  applyMove, applyThrow, continueForRanks, randomSticks,
  type GameState, type MoveOption, type Sticks, type ThrowName,
} from './engine'
import { playMove, playThrow } from './sound'
import { saveGame } from './storage'
import { landingAt, SETTLED_AT } from './throwMotion'

const reducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches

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
    const duration = reducedMotion() ? 250 : 1500
    run(applyThrow(view, sticks), { kind: 'throw', sticks, startedAt: performance.now(), duration }, duration)
    const seconds = duration / 1000
    playThrow([0, 1, 2, 3].map((i) => landingAt(i) * seconds), SETTLED_AT * seconds)
  }, [run, view])

  const move = useCallback((result: ThrowName, option: MoveOption) => {
    if (busy.current || view.phase !== 'move') return
    const stepMs = reducedMotion() ? 60 : 260
    const steps = option.path.length + (option.finished ? 1 : 0)
    run(
      applyMove(view, result, option.pieces[0]),
      { kind: 'move', player: view.turn, option, startedAt: performance.now(), stepMs },
      steps * stepMs + 100,
    )
    playMove(steps, stepMs / 1000)
  }, [run, view])

  const playOn = useCallback(() => {
    const next = continueForRanks(view)
    saveGame(next)
    setView(next)
  }, [view])

  return { view, animation, throwSticks, move, playOn }
}
