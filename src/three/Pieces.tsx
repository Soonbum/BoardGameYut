import { useEffect, useMemo, useRef } from 'react'
import { useFrame, useThree, type ThreeEvent } from '@react-three/fiber'
import { Group, MathUtils, Vector3 } from 'three'
import { NODE_POSITIONS } from '../game/board'
import type { GameState, PlayerConfig } from '../game/engine'
import type { Animation } from '../game/useGame'
import type { SceneLayout } from './layout'
import { getDesign } from './pieceDesigns'
import { countTexture } from './textures'

/** 한 밭에 이보다 많이 업으면 더 쌓지 않고 개수로만 보여준다. */
export const MAX_VISIBLE_STACK = 5
const TRAY_PIECE_SCALE = 0.85
const EXIT = new Vector3(6, 0, 5.6)

interface Pose { x: number; y: number; z: number; scale: number }

const nodePoint = (node: number, y = 0) => new Vector3(NODE_POSITIONS[node][0], y, NODE_POSITIONS[node][1])

function piecePoses(game: GameState, layout: SceneLayout): Pose[][] {
  return game.pieces.map((list, player) => {
    const height = getDesign(game.players[player].design).stackHeight
    const tray = layout.trays[player]
    const stacked = new Map<number, number>()
    let waiting = 0
    return list.map((piece): Pose => {
      if (piece.done) return { x: EXIT.x, y: 0, z: EXIT.z, scale: 0 }
      if (piece.node !== null) {
        const level = stacked.get(piece.node) ?? 0
        stacked.set(piece.node, level + 1)
        const [x, z] = NODE_POSITIONS[piece.node]
        return { x, y: Math.min(level, MAX_VISIBLE_STACK - 1) * height, z, scale: level < MAX_VISIBLE_STACK ? 1 : 0 }
      }
      const slot = waiting % 4
      const level = Math.floor(waiting++ / 4)
      const scale = tray.scale * TRAY_PIECE_SCALE
      return {
        x: tray.x + (slot % 2 ? 0.4 : -0.4) * tray.scale,
        y: 0.06 + level * height * scale,
        z: tray.z + (slot < 2 ? -0.58 : 0.2) * tray.scale,
        scale,
      }
    })
  })
}

interface PieceProps {
  config: PlayerConfig
  player: number
  index: number
  pose: Pose
  animation: Extract<Animation, { kind: 'move' }> | null
  onPick?: () => void
}

function PieceView({ config, player, index, pose, animation, onPick }: PieceProps) {
  const ref = useRef<Group>(null)
  const settled = useRef(false)
  const start = useRef<{ from: Vector3; scale: number; key: number } | null>(null)
  const invalidate = useThree((s) => s.invalidate)
  const { Model, stackHeight } = getDesign(config.design)
  const order = animation ? animation.option.pieces.indexOf(index) : -1

  useEffect(() => invalidate(), [invalidate, pose, animation])

  useFrame((_, delta) => {
    const g = ref.current
    if (!g) return
    if (!settled.current) {
      settled.current = true
      g.position.set(pose.x, pose.y, pose.z)
      g.scale.setScalar(pose.scale)
    }
    if (animation && order >= 0) {
      if (start.current?.key !== animation.startedAt) {
        start.current = { from: g.position.clone(), scale: g.scale.x, key: animation.startedAt }
      }
      const { path, finished } = animation.option
      const lift = Math.min(order, MAX_VISIBLE_STACK - 1) * stackHeight
      const points = [start.current.from, ...path.map((n) => nodePoint(n, lift))]
      if (finished) points.push(EXIT.clone().setY(lift))
      const t = (performance.now() - animation.startedAt) / animation.stepMs
      const segment = Math.min(Math.floor(t), points.length - 2)
      const f = MathUtils.clamp(t - segment, 0, 1)
      g.position.lerpVectors(points[segment], points[segment + 1], MathUtils.smoothstep(f, 0, 1))
      g.position.y += Math.sin(f * Math.PI) * 0.75
      const leaving = finished && segment === points.length - 2 ? 1 - f : 1
      const grow = Math.min(1, t)
      g.scale.setScalar(MathUtils.lerp(start.current.scale, order < MAX_VISIBLE_STACK ? 1 : 0, grow) * leaving)
    } else {
      // 잡힌 말은 포물선을 그리며 말판으로 돌아간다.
      const k = 1 - Math.exp(-Math.min(delta, 0.05) * 9)
      g.position.x += (pose.x - g.position.x) * k
      g.position.z += (pose.z - g.position.z) * k
      const away = Math.hypot(pose.x - g.position.x, pose.z - g.position.z)
      g.position.y += (pose.y + Math.min(away * 0.5, 2) - g.position.y) * Math.min(1, k * 1.6)
      g.scale.setScalar(MathUtils.lerp(g.scale.x, pose.scale, k))
      const moving = away + Math.abs(g.position.y - pose.y) + Math.abs(g.scale.x - pose.scale) > 0.004
      if (moving) invalidate()
      else {
        g.position.set(pose.x, pose.y, pose.z)
        g.scale.setScalar(pose.scale)
      }
    }
    g.visible = g.scale.x > 0.01
  })

  const click = onPick && ((e: ThreeEvent<MouseEvent>) => {
    // 시점을 돌리려고 끈 것은 선택으로 치지 않는다.
    if (e.delta > 8) return
    e.stopPropagation()
    onPick()
  })
  return (
    <group ref={ref} onClick={click}>
      <Model color={config.color} label={String(player + 1)} />
    </group>
  )
}

function CountBadge({ count, position }: { count: number; position: [number, number, number] }) {
  const map = useMemo(() => countTexture(count), [count])
  useEffect(() => () => map.dispose(), [map])
  return (
    <sprite position={position} scale={0.62} renderOrder={5}>
      <spriteMaterial map={map} depthTest={false} transparent />
    </sprite>
  )
}

interface Props {
  game: GameState
  layout: SceneLayout
  animation: Animation | null
  /** 지금 고를 수 있는 말이면 선택 함수를 돌려준다. */
  pickerFor: (piece: number) => (() => void) | undefined
}

export function Pieces({ game, layout, animation, pickerFor }: Props) {
  const poses = useMemo(() => piecePoses(game, layout), [game, layout])
  const move = animation?.kind === 'move' ? animation : null

  const stacks = game.pieces.flatMap((list, player) => {
    const counts = new Map<number, number>()
    list.forEach((p, i) => {
      if (p.node === null || (move?.player === player && move.option.pieces.includes(i))) return
      counts.set(p.node, (counts.get(p.node) ?? 0) + 1)
    })
    const height = getDesign(game.players[player].design).stackHeight
    return [...counts].filter(([, n]) => n > 1).map(([node, n]) => ({ node, n, y: Math.min(n, MAX_VISIBLE_STACK) * height }))
  })

  return (
    <>
      {game.players.map((config, player) =>
        game.pieces[player].map((_, i) => (
          <PieceView
            key={`${player}-${i}`}
            config={config}
            player={player}
            index={i}
            pose={poses[player][i]}
            animation={move?.player === player ? move : null}
            onPick={player === game.turn ? pickerFor(i) : undefined}
          />
        )),
      )}
      {stacks.map(({ node, n, y }) => (
        <CountBadge key={node} count={n} position={[NODE_POSITIONS[node][0] + 0.42, y + 0.4, NODE_POSITIONS[node][1] - 0.2]} />
      ))}
    </>
  )
}
