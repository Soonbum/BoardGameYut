import { Component, useEffect, useRef, useState, type ReactNode } from 'react'
import { NODE_NAMES } from '../game/board'
import {
  moveOptions, readSticks, THROWS, waitingPieces,
  type GameState, type MoveOption, type ThrowName,
} from '../game/engine'
import { isSoundOn, setSoundOn } from '../game/sound'
import { useGame } from '../game/useGame'
import { Scene } from '../three/Scene'
import { inkOn } from '../three/textures'
import { RulesDialog } from './RulesDialog'
import { Scoreboard } from './Scoreboard'

/** 3D를 못 띄우는 기기에서도 아래 버튼만으로 게임할 수 있게 둔다. */
class SceneBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false }
  static getDerivedStateFromError() {
    return { failed: true }
  }
  render() {
    return this.state.failed
      ? <p className="no-webgl">이 브라우저에서 3D 화면을 열지 못했습니다. WebGL을 켜거나 다른 브라우저로 열어 주세요. 아래 버튼으로는 계속 진행할 수 있습니다.</p>
      : this.props.children
  }
}

function describe(game: GameState, option: MoveOption): { title: string; detail: string } {
  const count = option.pieces.length
  const title = option.from === null
    ? `새 말 (${waitingPieces(game, game.turn).length}개 대기)`
    : `${NODE_NAMES[option.from]}${count > 1 ? ` ×${count}` : ''}`
  if (option.finished) return { title, detail: '나기' }
  const target = option.path[option.path.length - 1]
  const at = (player: number) => game.pieces[player].some((p) => p.node === target)
  const captures = game.players.some((_, i) => i !== game.turn && at(i))
  const joins = target !== option.from && at(game.turn)
  return { title, detail: `→ ${NODE_NAMES[target]}${captures ? ' · 잡기' : joins ? ' · 업기' : ''}` }
}

interface Props {
  initial: GameState
  onExit: () => void
  onRestart: () => void
}

export function GameScreen({ initial, onExit, onRestart }: Props) {
  const { view: game, animation, throwSticks, move, playOn } = useGame(initial)
  const [chosen, setChosen] = useState<ThrowName | null>(null)
  const [focused, setFocused] = useState<number | null>(null)
  const [sound, setSound] = useState(isSoundOn)
  const [resetKey, setResetKey] = useState(0)
  const [flash, setFlash] = useState<string | null>(null)
  const rules = useRef<HTMLDialogElement>(null)

  const player = game.players[game.turn]
  const choosing = game.phase === 'move' && !animation
  const usable = [...new Set(game.results)].filter((r) => moveOptions(game, r).length > 0)
  const result = chosen && usable.includes(chosen) ? chosen : usable[0]
  const options = choosing && result ? moveOptions(game, result) : []

  const pick = (option: MoveOption) => {
    setFocused(null)
    if (result) move(result, option)
  }

  // 윷이 떨어지면 나온 결과를 잠깐 크게 띄운다.
  const landed = useRef<string | null>(null)
  useEffect(() => {
    if (animation?.kind === 'throw') {
      landed.current = THROWS[readSticks(animation.sticks, game.backDo)].label
      setFlash(null)
      return
    }
    if (!landed.current) return
    setFlash(landed.current)
    landed.current = null
  }, [animation, game.backDo])
  useEffect(() => {
    if (!flash) return
    const id = window.setTimeout(() => setFlash(null), 1300)
    return () => window.clearTimeout(id)
  }, [flash])

  const finished = (game.phase === 'won' || game.phase === 'over') && !animation

  return (
    <div className="game">
      <header className="top">
        <Scoreboard game={game} />
        <nav>
          <button type="button" onClick={() => setResetKey((k) => k + 1)}>시점 초기화</button>
          <button
            type="button"
            role="switch"
            aria-checked={sound}
            aria-label="소리"
            onClick={() => {
              setSoundOn(!sound)
              setSound(!sound)
            }}
          >
            {sound ? '소리 켬' : '소리 끔'}
          </button>
          <button type="button" onClick={() => rules.current?.showModal()}>규칙</button>
          <button type="button" onClick={onExit}>나가기</button>
        </nav>
      </header>

      <div className="stage">
        <SceneBoundary>
          <Scene
            game={game}
            animation={animation}
            options={options}
            focused={focused}
            resetKey={resetKey}
            onFocus={setFocused}
            onPick={pick}
            onThrow={throwSticks}
          />
        </SceneBoundary>
        <div className="flash" role="status">{flash && <span key={flash}>{flash}</span>}</div>
      </div>

      <footer className="panel">
        {finished ? (
          <div className="result">
            <h2>{game.players[game.ranks[0]].name} 승리!</h2>
            {game.phase === 'over' && game.ranks.length > 2 && (
              <ol>{game.ranks.map((i) => <li key={i}>{game.players[i].name}</li>)}</ol>
            )}
            <div className="buttons">
              {game.phase === 'won' && <button type="button" className="primary" onClick={playOn}>남은 순위 가리기</button>}
              <button type="button" className={game.phase === 'over' ? 'primary' : ''} onClick={onRestart}>같은 설정으로 다시</button>
              <button type="button" onClick={onExit}>설정 바꾸기</button>
            </div>
          </div>
        ) : (
          <>
            <div className="turn">
              <span className="coin" style={{ background: player.color, color: inkOn(player.color) }}>{game.turn + 1}</span>
              <strong>{player.name}</strong>
              <div className="results" role="group" aria-label="쓸 결과">
                {game.results.map((r, i) => (
                  <button
                    key={i}
                    type="button"
                    aria-pressed={choosing && r === result}
                    disabled={!choosing || !usable.includes(r)}
                    onClick={() => setChosen(r)}
                  >
                    {THROWS[r].label}
                  </button>
                ))}
              </div>
            </div>
            <p className="notice" aria-live="polite">
              {game.notice || (choosing ? (usable.length > 1 ? '쓸 결과를 고르고, 움직일 말을 누르세요.' : '움직일 말을 누르세요.') : '')}
            </p>
            {game.phase === 'throw' || animation?.kind === 'throw' ? (
              <button type="button" className="primary throw" disabled={!!animation} onClick={throwSticks}>
                {animation?.kind === 'throw' ? '던지는 중' : '윷 던지기'}
              </button>
            ) : (
              <div className="options">
                {options.map((o) => {
                  const { title, detail } = describe(game, o)
                  const id = o.pieces[0]
                  return (
                    <button
                      key={id}
                      type="button"
                      onClick={() => pick(o)}
                      onPointerEnter={(e) => e.pointerType === 'mouse' && setFocused(id)}
                      onPointerLeave={() => setFocused(null)}
                      onFocus={(e) => e.currentTarget.matches(':focus-visible') && setFocused(id)}
                      onBlur={() => setFocused(null)}
                    >
                      <b>{title}</b>
                      <span>{detail}</span>
                    </button>
                  )
                })}
              </div>
            )}
          </>
        )}
      </footer>
      <RulesDialog ref={rules} backDo={game.backDo} />
    </div>
  )
}
