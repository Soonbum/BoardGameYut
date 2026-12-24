import { backward, forward } from './board'

export const MIN_PLAYERS = 2
export const MAX_PLAYERS = 20
export const MIN_PIECES = 1
export const MAX_PIECES = 20

export type ThrowName = 'backdo' | 'do' | 'gae' | 'geol' | 'yut' | 'mo'

export const THROWS: Record<ThrowName, { label: string; steps: number; again: boolean }> = {
  backdo: { label: '백도', steps: -1, again: false },
  do: { label: '도', steps: 1, again: false },
  gae: { label: '개', steps: 2, again: false },
  geol: { label: '걸', steps: 3, again: false },
  yut: { label: '윷', steps: 4, again: true },
  mo: { label: '모', steps: 5, again: true },
}

export interface PlayerConfig {
  name: string
  color: string
  /** three/pieceDesigns의 디자인 id */
  design: string
}

export interface Piece {
  /** null: 대기 중 */
  node: number | null
  done: boolean
  /** 지나온 밭. 백도 때 되짚는다. */
  trail: number[]
}

/** 젖혀진(평평한 면이 위로 온) 가락이 true. 0번이 백도 표시 가락. */
export type Sticks = [boolean, boolean, boolean, boolean]

/**
 * throw: 던질 차례 / move: 말을 고를 차례
 * won: 첫 완주자가 나와 순위전을 이어갈지 묻는 중 / over: 끝
 */
export type Phase = 'throw' | 'move' | 'won' | 'over'

export interface GameState {
  players: PlayerConfig[]
  pieces: Piece[][]
  backDo: boolean
  turn: number
  phase: Phase
  throwsLeft: number
  results: ThrowName[]
  lastSticks: Sticks | null
  /** 완주한 순서대로의 플레이어 번호 */
  ranks: number[]
  notice: string
}

/** 함께 움직이는 말 묶음과 그 결과 */
export interface MoveOption {
  /** 움직일 말 번호. 업은 말은 모두 포함한다. */
  pieces: number[]
  from: number | null
  path: number[]
  finished: boolean
  trail: number[]
}

export function createGame(players: PlayerConfig[], pieceCount: number, backDo: boolean): GameState {
  return {
    players,
    pieces: players.map(() =>
      Array.from({ length: pieceCount }, (): Piece => ({ node: null, done: false, trail: [] })),
    ),
    backDo,
    turn: 0,
    phase: 'throw',
    throwsLeft: 1,
    results: [],
    lastSticks: null,
    ranks: [],
    notice: '',
  }
}

/** 윷가락은 둥근 등보다 평평한 배가 위로 오기 쉽다. 그래서 모가 윷보다 드물다. */
export const FLAT_UP_CHANCE = 0.6

export function randomSticks(random: () => number = Math.random): Sticks {
  const flat = () => random() < FLAT_UP_CHANCE
  return [flat(), flat(), flat(), flat()]
}

export function readSticks(sticks: Sticks, backDo: boolean): ThrowName {
  const flats = sticks.filter(Boolean).length
  if (flats === 1 && sticks[0] && backDo) return 'backdo'
  return (['mo', 'do', 'gae', 'geol', 'yut'] as const)[flats]
}

export const finishedCount = (game: GameState, player: number) =>
  game.pieces[player].filter((p) => p.done).length

export const waitingPieces = (game: GameState, player: number) =>
  game.pieces[player].flatMap((p, i) => (!p.done && p.node === null ? [i] : []))

/** 현재 플레이어가 result로 움직일 수 있는 모든 선택지. 대기 중인 말은 하나로 묶는다. */
export function moveOptions(game: GameState, result: ThrowName): MoveOption[] {
  const mine = game.pieces[game.turn]
  const options: MoveOption[] = []
  const stacks = new Map<number, number[]>()
  mine.forEach((p, i) => {
    if (p.node !== null && !p.done) stacks.set(p.node, [...(stacks.get(p.node) ?? []), i])
  })

  for (const [node, pieces] of stacks) {
    const { trail } = mine[pieces[0]]
    if (result === 'backdo') {
      const back = backward(node, trail)
      options.push({ pieces, from: node, path: [back.to], finished: false, trail: back.trail })
    } else {
      const { path, finished } = forward(node, THROWS[result].steps)
      options.push({ pieces, from: node, path, finished, trail: [...trail, node, ...path.slice(0, -1)] })
    }
  }

  const waiting = waitingPieces(game, game.turn)
  if (waiting.length > 0 && result !== 'backdo') {
    const { path } = forward(null, THROWS[result].steps)
    // 가장 위에 놓인(마지막) 말부터 나간다.
    options.push({
      pieces: [waiting[waiting.length - 1]],
      from: null,
      path,
      finished: false,
      trail: [0, ...path.slice(0, -1)],
    })
  }
  return options
}

/** 대기 중인 말 가운데 어느 것을 낼지 바꾼다. 가는 길은 모두 같다. */
export const withWaitingPiece = (option: MoveOption, piece: number): MoveOption =>
  option.from === null ? { ...option, pieces: [piece] } : option

const activePlayers = (game: GameState) =>
  game.players.flatMap((_, i) => (game.ranks.includes(i) ? [] : [i]))

function nextTurn(game: GameState): GameState {
  let turn = game.turn
  do turn = (turn + 1) % game.players.length
  while (game.ranks.includes(turn))
  return { ...game, turn, phase: 'throw', throwsLeft: 1, results: [] }
}

/** 던질 기회와 남은 결과를 보고 다음 단계를 정한다. */
function settle(game: GameState): GameState {
  if (game.throwsLeft > 0) return { ...game, phase: 'throw' }
  if (game.results.some((r) => moveOptions(game, r).length > 0)) return { ...game, phase: 'move' }
  if (game.results.length > 0) {
    const name = game.players[game.turn].name
    return nextTurn({ ...game, notice: `${name}: 백도로 물릴 말이 없어 차례가 넘어갑니다.` })
  }
  return nextTurn(game)
}

export function applyThrow(game: GameState, sticks: Sticks): GameState {
  if (game.phase !== 'throw') return game
  const result = readSticks(sticks, game.backDo)
  const { again } = THROWS[result]
  return settle({
    ...game,
    lastSticks: sticks,
    results: [...game.results, result],
    throwsLeft: game.throwsLeft - 1 + (again ? 1 : 0),
    notice: again ? '한 번 더 던지세요!' : '',
  })
}

export function applyMove(game: GameState, result: ThrowName, pieceIndex: number): GameState {
  if (game.phase !== 'move' || !game.results.includes(result)) return game
  const options = moveOptions(game, result)
  const entering = options.find((o) => o.from === null)
  const option = entering && waitingPieces(game, game.turn).includes(pieceIndex)
    ? withWaitingPiece(entering, pieceIndex)
    : options.find((o) => o.pieces.includes(pieceIndex))
  if (!option) return game

  const results = [...game.results]
  results.splice(results.indexOf(result), 1)

  const me = game.turn
  const target = option.finished ? null : option.path[option.path.length - 1]
  let captured = 0
  const victims = new Set<string>()
  const pieces = game.pieces.map((list, player) =>
    list.map((piece, i): Piece => {
      if (player === me) {
        if (option.pieces.includes(i)) return { node: target, done: option.finished, trail: option.finished ? [] : option.trail }
        // 업힌 말은 이제 같은 길을 되짚는다.
        if (target !== null && piece.node === target) return { ...piece, trail: option.trail }
        return piece
      }
      if (target !== null && piece.node === target) {
        captured++
        victims.add(game.players[player].name)
        return { node: null, done: false, trail: [] }
      }
      return piece
    }),
  )

  let next: GameState = { ...game, pieces, results, notice: '' }
  if (captured > 0) {
    next.throwsLeft += 1
    next.notice = `${[...victims].join(', ')}의 말 ${captured}개를 잡았습니다. 한 번 더!`
  } else if (option.finished) {
    next.notice = `${game.players[me].name}의 말 ${option.pieces.length}개가 났습니다.`
  }

  if (pieces[me].every((p) => p.done)) {
    next = { ...next, ranks: [...game.ranks, me], results: [], throwsLeft: 0 }
    const rest = activePlayers(next)
    if (rest.length === 1) return { ...next, ranks: [...next.ranks, rest[0]], phase: 'over' }
    if (next.ranks.length === 1) return { ...next, phase: 'won' }
    return nextTurn({ ...next, notice: `${game.players[me].name} ${next.ranks.length}등으로 완주!` })
  }
  return settle(next)
}

/** 1등이 나온 뒤 남은 사람끼리 순위를 가린다. */
export function continueForRanks(game: GameState): GameState {
  return game.phase === 'won' ? nextTurn({ ...game, notice: '' }) : game
}
