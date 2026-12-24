import { describe, expect, it } from 'vitest'
import { backward, forward } from './board'
import {
  applyMove, applyThrow, continueForRanks, createGame, moveOptions, randomSticks, readSticks,
  type GameState, type Sticks, type ThrowName,
} from './engine'

const STICKS: Record<ThrowName, Sticks> = {
  backdo: [true, false, false, false],
  do: [false, true, false, false],
  gae: [false, true, true, false],
  geol: [false, true, true, true],
  yut: [true, true, true, true],
  mo: [false, false, false, false],
}
const player = (name: string) => ({ name, color: '#fff', design: 'coin' })
const game = (players = 2, pieces = 4, backDo = true) =>
  createGame(Array.from({ length: players }, (_, i) => player(`P${i}`)), pieces, backDo)
const place = (g: GameState, who: number, piece: number, node: number, trail: number[] = []) => {
  const pieces = g.pieces.map((l) => l.map((p) => ({ ...p })))
  pieces[who][piece] = { node, done: false, trail }
  return { ...g, pieces }
}
const end = (node: number | null, steps: number) => forward(node, steps).path.at(-1)

describe('윷 읽기', () => {
  it('젖혀진 개수대로 도개걸윷모를 읽는다', () => {
    for (const [name, sticks] of Object.entries(STICKS)) expect(readSticks(sticks, true)).toBe(name)
  })
  it('백도를 끄면 도로 읽는다', () => expect(readSticks(STICKS.backdo, false)).toBe('do'))
})

describe('말의 길', () => {
  it('모서리를 지나치면 바깥 길, 멈추면 지름길', () => {
    expect(end(4, 2)).toBe(6)
    expect(forward(5, 5).path).toEqual([20, 21, 22, 23, 24])
    expect(forward(10, 5).path).toEqual([25, 26, 22, 27, 28])
    expect(end(9, 2)).toBe(11)
  })
  it('방에 멈추면 참먹이로, 모 쪽에서 지나치면 찌모로 간다', () => {
    expect(forward(22, 3).path).toEqual([27, 28, 0])
    expect(forward(21, 5).path).toEqual([22, 23, 24, 15, 16])
    expect(forward(26, 2).path).toEqual([22, 27])
  })
  it('참먹이에 멈추면 아직 나지 않고, 지나야 난다', () => {
    expect(forward(19, 1)).toEqual({ path: [0], finished: false })
    expect(forward(19, 2)).toEqual({ path: [0], finished: true })
    expect(forward(28, 5).finished).toBe(true)
    expect(forward(0, 1).finished).toBe(true)
  })
  it('백도는 온 길로 물러난다', () => {
    expect(backward(22, [0, 10, 25, 26]).to).toBe(26)
    expect(backward(1, [0])).toEqual({ to: 0, trail: [] })
    expect(backward(0, []).to).toBe(19)
    expect(backward(15, [5, 20, 21, 22, 23, 24]).to).toBe(24)
  })
})

describe('차례 진행', () => {
  it('윷·모는 한 번 더 던지고 결과를 모아 원하는 순서로 쓴다', () => {
    let g = applyThrow(game(), STICKS.yut)
    expect(g.phase).toBe('throw')
    g = applyThrow(g, STICKS.gae)
    expect(g).toMatchObject({ phase: 'move', results: ['yut', 'gae'], turn: 0 })
    g = applyMove(g, 'gae', 3)
    expect(g).toMatchObject({ phase: 'move', results: ['yut'] })
    g = applyMove(g, 'yut', 3)
    expect(g.pieces[0][3].node).toBe(6)
    expect(g).toMatchObject({ phase: 'throw', turn: 1, throwsLeft: 1 })
  })
  it('잡으면 상대 말은 대기로 돌아가고 한 번 더 던진다', () => {
    let g = place(place(game(), 1, 0, 2), 1, 1, 2)
    g = applyMove(applyThrow(g, STICKS.gae), 'gae', 3)
    expect(g.pieces[1].every((p) => p.node === null)).toBe(true)
    expect(g).toMatchObject({ turn: 0, phase: 'throw', throwsLeft: 1 })
  })
  it('대기 중인 말은 골라서 낼 수 있다', () => {
    const g = applyMove(applyThrow(game(), STICKS.do), 'do', 1)
    expect(g.pieces[0].map((p) => p.node)).toEqual([null, 1, null, null])
  })
  it('업은 말은 함께 움직인다', () => {
    let g = place(place(game(), 0, 0, 3), 0, 1, 1)
    g = applyMove(applyThrow(g, STICKS.gae), 'gae', 1)
    g = { ...g, turn: 0 }
    g = applyMove(applyThrow(g, STICKS.do), 'do', 0)
    expect([g.pieces[0][0].node, g.pieces[0][1].node]).toEqual([4, 4])
  })
  it('백도: 판에 말이 없으면 차례가 넘어간다', () => {
    const g = applyThrow(game(), STICKS.backdo)
    expect(g).toMatchObject({ turn: 1, phase: 'throw', results: [] })
    expect(g.notice).toContain('백도')
  })
  it('백도는 다른 결과로 말을 낸 뒤에 쓸 수 있다', () => {
    let g = applyThrow(applyThrow(game(), STICKS.mo), STICKS.backdo)
    expect(moveOptions(g, 'backdo')).toHaveLength(0)
    g = applyMove(g, 'mo', 3)
    g = applyMove(g, 'backdo', 3)
    expect(g.pieces[0][3].node).toBe(4)
    expect(g.turn).toBe(1)
  })
  it('백도로 물러나 잡아도 한 번 더 던진다', () => {
    let g = place(place(game(), 0, 0, 3), 1, 0, 2)
    g = applyMove(applyThrow(g, STICKS.backdo), 'backdo', 0)
    expect(g.pieces[1][0].node).toBe(null)
    expect(g).toMatchObject({ turn: 0, phase: 'throw' })
  })
  it('두 명이면 첫 완주로 끝나고, 셋 이상이면 순위전을 이어간다', () => {
    const finish = (g: GameState) => applyMove(applyThrow(place(g, g.turn, 0, 0), STICKS.do), 'do', 0)
    expect(finish(game(2, 1))).toMatchObject({ phase: 'over', ranks: [0, 1] })
    let g = finish(game(3, 1))
    expect(g).toMatchObject({ phase: 'won', ranks: [0] })
    g = continueForRanks(g)
    expect(g.turn).toBe(1)
    expect(finish(g)).toMatchObject({ phase: 'over', ranks: [0, 1, 2] })
  })
})

it('무작위로 두어도 항상 끝난다 (20명·20말 포함)', () => {
  let seed = 7
  const random = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646
  for (const [players, pieces, backDo] of [[2, 1, true], [4, 4, true], [3, 5, false], [20, 20, true]] as const) {
    let g = game(players, pieces, backDo)
    let guard = 0
    while (g.phase !== 'over') {
      if (++guard > 400_000) throw new Error('끝나지 않음')
      if (g.phase === 'won') g = continueForRanks(g)
      else if (g.phase === 'throw') g = applyThrow(g, randomSticks(random))
      else {
        const choices = g.results.flatMap((r) => moveOptions(g, r).map((o) => [r, o.pieces[0]] as const))
        const [r, p] = choices[Math.floor(random() * choices.length)]
        g = applyMove(g, r, p)
      }
      // 한 밭에 두 편이 함께 있을 수 없다.
      const owner = new Map<number, number>()
      g.pieces.forEach((l, who) => l.forEach((p) => {
        if (p.node === null) return
        expect(owner.get(p.node) ?? who).toBe(who)
        owner.set(p.node, who)
      }))
    }
    expect(new Set(g.ranks).size).toBe(players)
  }
}, 60_000)
