import { finishedCount, type GameState } from '../game/engine'
import { inkOn } from '../three/textures'

/** 플레이어별로 난(들어온) 말 개수 */
export function Scoreboard({ game }: { game: GameState }) {
  const total = game.pieces[0].length
  return (
    <ol className="score" data-many={game.players.length > 6 || undefined} aria-label="들어온 말">
      {game.players.map((p, i) => {
        const done = finishedCount(game, i)
        const rank = game.ranks.indexOf(i)
        return (
          <li key={i} aria-current={i === game.turn || undefined} title={p.name}>
            <span className="coin" style={{ background: p.color, color: inkOn(p.color) }}>{i + 1}</span>
            <span className="name">{p.name}</span>
            <span className="count" aria-label={`${p.name} ${total}개 중 ${done}개 들어옴`}>
              <b>{done}</b>/{total}
            </span>
            {rank >= 0 && <span className="rank">{rank + 1}등</span>}
          </li>
        )
      })}
    </ol>
  )
}
