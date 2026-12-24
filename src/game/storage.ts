import { NODE_COUNT } from './board'
import {
  MAX_PIECES, MAX_PLAYERS, MIN_PIECES, MIN_PLAYERS, THROWS,
  type GameState, type PlayerConfig,
} from './engine'

const SETTINGS_KEY = 'yut:settings:v1'
const GAME_KEY = 'yut:game:v1'
const SOUND_KEY = 'yut:sound:v1'

export interface Settings {
  playerCount: number
  pieceCount: number
  backDo: boolean
  /** 항상 20명분을 보관해 인원을 줄였다 늘려도 이름과 색이 남는다. */
  players: PlayerConfig[]
}

const DEFAULT_COLORS = [
  '#d9402f', '#2f6fd0', '#f2b61f', '#2e9e5b', '#8b4fc4',
  '#f07f2e', '#1fa9b8', '#e86aa6', '#7a4a2b', '#f4efe2',
  '#2b2f38', '#9ccb3b', '#7fb7ea', '#a3203f', '#c9a36a',
  '#14605a', '#c7a6ec', '#ffd98a', '#5b6b7c', '#3a2f8f',
]

export const defaultSettings = (): Settings => ({
  playerCount: 2,
  pieceCount: 4,
  backDo: true,
  players: DEFAULT_COLORS.map((color, i) => ({ name: `플레이어 ${i + 1}`, color, design: 'coin' })),
})

type Json = Record<string, unknown>
const isObject = (v: unknown): v is Json => typeof v === 'object' && v !== null && !Array.isArray(v)
const isInt = (v: unknown, min: number, max: number): v is number =>
  Number.isInteger(v) && (v as number) >= min && (v as number) <= max
const isColor = (v: unknown): v is string => typeof v === 'string' && /^#[0-9a-f]{6}$/i.test(v)
const isPlayer = (v: unknown): v is PlayerConfig =>
  isObject(v) && typeof v.name === 'string' && isColor(v.color) && typeof v.design === 'string'

export function parseSettings(raw: unknown): Settings {
  const base = defaultSettings()
  if (!isObject(raw)) return base
  const players = Array.isArray(raw.players) ? raw.players : []
  return {
    playerCount: isInt(raw.playerCount, MIN_PLAYERS, MAX_PLAYERS) ? raw.playerCount : base.playerCount,
    pieceCount: isInt(raw.pieceCount, MIN_PIECES, MAX_PIECES) ? raw.pieceCount : base.pieceCount,
    backDo: typeof raw.backDo === 'boolean' ? raw.backDo : base.backDo,
    players: base.players.map((p, i) => (isPlayer(players[i]) ? players[i] : p)),
  }
}

/** 저장본이 망가졌거나 형식이 다르면 null */
export function parseGame(raw: unknown): GameState | null {
  if (!isObject(raw)) return null
  const { players, pieces, results, ranks, lastSticks } = raw
  if (!Array.isArray(players) || !isInt(players.length, MIN_PLAYERS, MAX_PLAYERS)) return null
  if (!players.every(isPlayer)) return null
  const count = players.length
  const pieceOk = (p: unknown) =>
    isObject(p) && typeof p.done === 'boolean' &&
    (p.node === null || isInt(p.node, 0, NODE_COUNT - 1)) &&
    Array.isArray(p.trail) && p.trail.every((n) => isInt(n, 0, NODE_COUNT - 1))
  if (!Array.isArray(pieces) || pieces.length !== count) return null
  if (!pieces.every((l) => Array.isArray(l) && isInt(l.length, MIN_PIECES, MAX_PIECES) && l.every(pieceOk))) return null
  if (!Array.isArray(results) || !results.every((r) => typeof r === 'string' && Object.hasOwn(THROWS, r))) return null
  if (!Array.isArray(ranks) || !ranks.every((r) => isInt(r, 0, count - 1))) return null
  if (lastSticks !== null && !(Array.isArray(lastSticks) && lastSticks.length === 4)) return null
  if (!isInt(raw.turn, 0, count - 1) || !isInt(raw.throwsLeft, 0, 1000)) return null
  if (!['throw', 'move', 'won', 'over'].includes(raw.phase as string)) return null
  if (typeof raw.backDo !== 'boolean' || typeof raw.notice !== 'string') return null
  return raw as unknown as GameState
}

function read(key: string): unknown {
  try {
    return JSON.parse(localStorage.getItem(key) ?? 'null')
  } catch {
    return null
  }
}

function write(key: string, value: unknown) {
  try {
    localStorage.setItem(key, JSON.stringify(value))
  } catch {
    // 사생활 보호 모드 등에서 저장이 막혀도 게임은 계속한다.
  }
}

export const loadSettings = () => parseSettings(read(SETTINGS_KEY))
export const saveSettings = (settings: Settings) => write(SETTINGS_KEY, settings)
export const loadSound = () => read(SOUND_KEY) !== false
export const saveSound = (on: boolean) => write(SOUND_KEY, on)
export const loadGame = () => parseGame(read(GAME_KEY))
export const saveGame = (game: GameState) => write(GAME_KEY, game)
