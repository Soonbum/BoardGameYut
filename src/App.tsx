import { useState } from 'react'
import { createGame, type GameState } from './game/engine'
import { loadGame, loadSettings, saveGame, saveSettings, type Settings } from './game/storage'
import { GameScreen } from './ui/GameScreen'
import { SetupScreen } from './ui/SetupScreen'

export function App() {
  const [settings, setSettings] = useState(loadSettings)
  // 진행 중이던 게임이 있으면 바로 이어서 연다.
  const [session, setSession] = useState<{ id: number; game: GameState } | null>(() => {
    const game = loadGame()
    return game && game.phase !== 'over' ? { id: 0, game } : null
  })

  const open = (game: GameState) => setSession({ id: Date.now(), game })
  const updateSettings = (next: Settings) => {
    setSettings(next)
    saveSettings(next)
  }
  const start = () => {
    const players = settings.players
      .slice(0, settings.playerCount)
      .map((p, i) => ({ ...p, name: p.name.trim() || `플레이어 ${i + 1}` }))
    const game = createGame(players, settings.pieceCount, settings.backDo)
    saveGame(game)
    open(game)
  }

  if (session) return <GameScreen key={session.id} initial={session.game} onExit={() => setSession(null)} onRestart={start} />

  const saved = loadGame()
  const resumable = saved && saved.phase !== 'over' ? saved : null
  return (
    <SetupScreen
      settings={settings}
      onChange={updateSettings}
      onStart={start}
      onResume={resumable ? () => open(resumable) : undefined}
    />
  )
}
