import { expect, it } from 'vitest'
import { applyThrow, createGame } from './engine'
import { defaultSettings, parseGame, parseSettings } from './storage'

it('저장한 게임을 그대로 되살린다', () => {
  const { players } = defaultSettings()
  const game = applyThrow(createGame(players, 20, true), [true, true, false, false])
  expect(parseGame(JSON.parse(JSON.stringify(game)))).toEqual(game)
})
it('망가진 저장본은 버린다', () => {
  const game = createGame(defaultSettings().players, 4, true)
  for (const bad of [null, 1, {}, { ...game, turn: 99 }, { ...game, pieces: [] }, { ...game, results: ['x'] }])
    expect(parseGame(bad)).toBeNull()
})
it('설정은 쓸 수 있는 값만 살린다', () => {
  const s = parseSettings({ playerCount: 50, pieceCount: 7, players: [{ name: '가', color: '#112233', design: 'coin' }, 3] })
  expect(s).toMatchObject({ playerCount: 2, pieceCount: 7 })
  expect(s.players).toHaveLength(20)
  expect(s.players[0].name).toBe('가')
})
