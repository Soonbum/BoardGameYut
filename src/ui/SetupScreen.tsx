import { useEffect, useId } from 'react'
import { MAX_PIECES, MAX_PLAYERS, MIN_PIECES, MIN_PLAYERS, type PlayerConfig } from '../game/engine'
import type { Settings } from '../game/storage'
import { getDesign, PIECE_DESIGNS } from '../three/pieceDesigns'
import { inkOn } from '../three/textures'

interface CounterProps {
  label: string
  unit: string
  value: number
  min: number
  max: number
  onChange: (value: number) => void
}

function Counter({ label, unit, value, min, max, onChange }: CounterProps) {
  const id = useId()
  return (
    <div className="counter">
      <label htmlFor={id}>{label}</label>
      <output htmlFor={id}>{value}{unit}</output>
      <div className="counter-row">
        <button type="button" aria-label={`${label} 줄이기`} disabled={value <= min} onClick={() => onChange(value - 1)}>−</button>
        <input id={id} type="range" min={min} max={max} value={value} onChange={(e) => onChange(Number(e.target.value))} />
        <button type="button" aria-label={`${label} 늘리기`} disabled={value >= max} onClick={() => onChange(value + 1)}>+</button>
      </div>
    </div>
  )
}

interface Props {
  settings: Settings
  onChange: (settings: Settings) => void
  onStart: () => void
  onResume?: () => void
}

export function SetupScreen({ settings, onChange, onStart, onResume }: Props) {
  const set = (patch: Partial<Settings>) => onChange({ ...settings, ...patch })
  const setPlayer = (index: number, patch: Partial<PlayerConfig>) =>
    set({ players: settings.players.map((p, i) => (i === index ? { ...p, ...patch } : p)) })
  const active = settings.players.slice(0, settings.playerCount)
  const designs = [...new Set(active.map((p) => p.design))].map(getDesign)
  const designIds = designs.map((d) => d.id).join()
  useEffect(() => {
    for (const id of designIds.split(',')) getDesign(id).preload?.()
  }, [designIds])
  const individualNames = designs.filter((d) => d.individual).map((d) => d.name).join(', ')
  const sameColor = (color: string) => active.filter((p) => p.color.toLowerCase() === color.toLowerCase()).length > 1

  return (
    <main className="setup">
      <header>
        <h1>윷놀이</h1>
        <p>한 기기에서 돌아가며 던집니다.</p>
      </header>

      {onResume && (
        <section className="resume">
          <p>진행 중인 게임이 있습니다. 새로 시작하면 사라집니다.</p>
          <button type="button" onClick={onResume}>이어하기</button>
        </section>
      )}

      <section className="rules">
        <Counter label="플레이어" unit="명" value={settings.playerCount} min={MIN_PLAYERS} max={MAX_PLAYERS} onChange={(playerCount) => set({ playerCount })} />
        <Counter label="한 사람당 말" unit="개" value={settings.pieceCount} min={MIN_PIECES} max={MAX_PIECES} onChange={(pieceCount) => set({ pieceCount })} />
        <label className="toggle">
          <span>
            백도
            <small>표시된 가락만 젖혀지면 한 칸 뒤로</small>
          </span>
          <input type="checkbox" role="switch" checked={settings.backDo} onChange={(e) => set({ backDo: e.target.checked })} />
        </label>
      </section>

      <section>
        <div className="players-head">
          <h2>플레이어와 말</h2>
          <label>
            모두 바꾸기
            <select
              value={active.every((p) => p.design === active[0].design) ? active[0].design : ''}
              onChange={(e) => set({ players: settings.players.map((p) => ({ ...p, design: e.target.value })) })}
            >
              <option value="" disabled>섞어 씀</option>
              {PIECE_DESIGNS.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
            </select>
          </label>
        </div>
        <ol className="players">
          {active.map((p, i) => (
            <li key={i}>
              <label className="swatch" style={{ background: p.color, color: inkOn(p.color) }}>
                {i + 1}
                <input type="color" aria-label={`${i + 1}번 말 색`} value={p.color} onChange={(e) => setPlayer(i, { color: e.target.value })} />
              </label>
              <input
                type="text"
                aria-label={`${i + 1}번 이름`}
                value={p.name}
                maxLength={12}
                placeholder={`플레이어 ${i + 1}`}
                onChange={(e) => setPlayer(i, { name: e.target.value })}
              />
              <select aria-label={`${i + 1}번 말 모양`} value={p.design} onChange={(e) => setPlayer(i, { design: e.target.value })}>
                {PIECE_DESIGNS.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
              </select>
              {sameColor(p.color) && <small>같은 색을 쓰는 플레이어가 있습니다.</small>}
            </li>
          ))}
        </ol>
        {individualNames && <p className="hint">말마다 모습이 다른 말: {individualNames}. 받침의 색과 번호로 누구 말인지 구분합니다.</p>}
      </section>

      <div className="start">
        <button type="button" className="primary" onClick={onStart}>게임 시작</button>
      </div>
    </main>
  )
}
