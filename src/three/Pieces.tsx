import { memo, useCallback, useEffect, useMemo, useRef } from 'react'
import { useFrame, useThree, type ThreeEvent } from '@react-three/fiber'
import { Group, MathUtils, SpriteMaterial, Vector3 } from 'three'
import { NODE_POSITIONS } from '../game/board'
import type { GameState, PlayerConfig } from '../game/engine'
import type { Animation } from '../game/useGame'
import type { SceneLayout, Tray } from './layout'
import { getDesign, type PieceDesign } from './pieceDesigns'
import { countTexture } from './textures'

/** 한 밭에 이보다 많이 업으면 더 쌓지 않고 개수로만 보여준다. */
export const MAX_VISIBLE_STACK = 5
const TRAY_PIECE_SCALE = 0.85
/** 말이 이보다 많으면 대기 중인 말의 그림자를 생략해 그리는 양을 줄인다. */
const SHADOW_PIECE_LIMIT = 60
const EXIT = new Vector3(6, 0, 5.6)

interface Pose { x: number; y: number; z: number; scale: number }

/** 나란히 서는 말이 1~5개일 때의 자리와 크기 */
const GROUP_SPOTS: ReadonlyArray<{ scale: number; at: ReadonlyArray<readonly [number, number]> }> = [
  { scale: 1, at: [[0, 0]] },
  { scale: 0.7, at: [[-0.31, 0], [0.31, 0]] },
  { scale: 0.62, at: [[-0.28, 0.17], [0.28, 0.17], [0, -0.31]] },
  { scale: 0.56, at: [[-0.25, 0.25], [0.25, 0.25], [-0.25, -0.25], [0.25, -0.25]] },
  { scale: 0.46, at: [[-0.3, 0.3], [0.3, 0.3], [0, 0], [-0.3, -0.3], [0.3, -0.3]] },
]

/** 한 밭에 업은 count개 중 order번째 말이 밭 중심에서 놓이는 자리 */
function groupPose(design: PieceDesign, order: number, count: number): Pose {
  if (order >= MAX_VISIBLE_STACK) return { x: 0, y: 0, z: 0, scale: 0 }
  if (!design.individual) return { x: 0, y: order * design.stackHeight, z: 0, scale: 1 }
  const { scale, at } = GROUP_SPOTS[Math.min(count, MAX_VISIBLE_STACK) - 1]
  return { x: at[order][0], y: 0, z: at[order][1], scale }
}

/** 말판에서 index번째 말의 자리. 나란히 서는 말은 하나가 나가도 제자리를 지킨다. */
export function trayPose(tray: Tray, index: number, total: number): Pose {
  const [cols, rows] = total <= 4 ? [2, 2] : total <= 6 ? [3, 2] : total <= 12 ? [4, 3] : [5, 4]
  const width = 1.76 / cols
  const depth = 1.4 / rows
  return {
    x: tray.x + ((index % cols) - (cols - 1) / 2) * width * tray.scale,
    y: 0.02,
    z: tray.z + (-0.19 + (Math.floor(index / cols) - (rows - 1) / 2) * depth) * tray.scale,
    scale: (Math.min(width, depth) / 0.92) * tray.scale,
  }
}

const nodePoint = (node: number, y = 0) => new Vector3(NODE_POSITIONS[node][0], y, NODE_POSITIONS[node][1])

function piecePoses(game: GameState, layout: SceneLayout): Pose[][] {
  return game.pieces.map((list, player) => {
    const design = getDesign(game.players[player].design)
    const tray = layout.trays[player]
    const counts = new Map<number, number>()
    for (const { node } of list) if (node !== null) counts.set(node, (counts.get(node) ?? 0) + 1)
    const stacked = new Map<number, number>()
    let waiting = 0
    return list.map((piece, i): Pose => {
      if (piece.done) return { x: EXIT.x, y: 0, z: EXIT.z, scale: 0 }
      if (piece.node !== null) {
        const level = stacked.get(piece.node) ?? 0
        stacked.set(piece.node, level + 1)
        const [x, z] = NODE_POSITIONS[piece.node]
        const spot = groupPose(design, level, counts.get(piece.node)!)
        return { ...spot, x: x + spot.x, z: z + spot.z }
      }
      if (design.individual) return trayPose(tray, i, list.length)
      const slot = waiting % 4
      const level = Math.floor(waiting++ / 4)
      const scale = tray.scale * TRAY_PIECE_SCALE
      return {
        x: tray.x + (slot % 2 ? 0.4 : -0.4) * tray.scale,
        y: 0.06 + level * design.stackHeight * scale,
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
  variant: number
  pose: Pose
  animation: Extract<Animation, { kind: 'move' }> | null
  castShadow: boolean
  pickable: boolean
  onPick: (piece: number) => void
}

const samePose = (a: Pose, b: Pose) => a.x === b.x && a.y === b.y && a.z === b.z && a.scale === b.scale

/** 말이 수백 개일 수 있으므로 자기 일이 바뀐 말만 다시 그린다. */
const PieceView = memo(function PieceView({ config, player, index, variant, pose, animation, castShadow, pickable, onPick }: PieceProps) {
  const ref = useRef<Group>(null)
  const settled = useRef(false)
  const start = useRef<{ from: Vector3; scale: number; key: number; time: number } | null>(null)
  const invalidate = useThree((s) => s.invalidate)
  const shadowMap = useThree((s) => s.gl.shadowMap)
  const design = getDesign(config.design)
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
        // 첫 프레임이 늦어도 앞부분을 건너뛰지 않게 실제로 그리기 시작한 때부터 잰다.
        start.current = { from: g.position.clone(), scale: g.scale.x, key: animation.startedAt, time: performance.now() }
      }
      const { path, finished } = animation.option
      const spot = groupPose(design, order, animation.option.pieces.length)
      const offset = new Vector3(spot.x, spot.y, spot.z)
      const points = [start.current.from, ...path.map((n) => nodePoint(n).add(offset))]
      if (finished) points.push(EXIT.clone().add(offset))
      const t = (performance.now() - start.current.time) / animation.stepMs
      const segment = Math.min(Math.floor(t), points.length - 2)
      const f = MathUtils.clamp(t - segment, 0, 1)
      g.position.lerpVectors(points[segment], points[segment + 1], f)
      g.position.y += Math.sin(f * Math.PI) * 0.75
      const leaving = finished && segment === points.length - 2 ? 1 - f : 1
      const grow = Math.min(1, t)
      g.scale.setScalar(MathUtils.lerp(start.current.scale, spot.scale, grow) * leaving)
      if (design.individual) {
        const [a, b] = [points[segment], points[segment + 1]]
        g.rotation.y = Math.atan2(b.x - a.x, b.z - a.z)
      }
      shadowMap.needsUpdate = true
      // 요청할 때만 그리므로, 도착할 때까지 매 프레임 다음 그리기를 요청한다.
      if (t < points.length - 1) invalidate()
    } else {
      // 잡힌 말은 포물선을 그리며 말판으로 돌아간다.
      const k = 1 - Math.exp(-Math.min(delta, 0.05) * 9)
      g.position.x += (pose.x - g.position.x) * k
      g.position.z += (pose.z - g.position.z) * k
      const away = Math.hypot(pose.x - g.position.x, pose.z - g.position.z)
      g.position.y += (pose.y + Math.min(away * 0.5, 2) - g.position.y) * Math.min(1, k * 1.6)
      g.scale.setScalar(MathUtils.lerp(g.scale.x, pose.scale, k))
      g.rotation.y *= 1 - k
      const moving = away + Math.abs(g.rotation.y) + Math.abs(g.position.y - pose.y) + Math.abs(g.scale.x - pose.scale) > 0.004
      if (moving) {
        shadowMap.needsUpdate = true
        invalidate()
      }
      else {
        g.position.set(pose.x, pose.y, pose.z)
        g.scale.setScalar(pose.scale)
        g.rotation.y = 0
      }
    }
    g.visible = g.scale.x > 0.01
  })

  const click = pickable ? ((e: ThreeEvent<MouseEvent>) => {
    // 시점을 돌리려고 끈 것은 선택으로 치지 않는다.
    if (e.delta > 8) return
    e.stopPropagation()
    onPick(index)
  }) : undefined
  return (
    <group ref={ref} onClick={click}>
      <design.Model color={config.color} label={String(player + 1)} variant={variant} castShadow={castShadow} />
    </group>
  )
}, (a, b) =>
  a.config === b.config && a.animation === b.animation && a.castShadow === b.castShadow &&
  a.pickable === b.pickable && a.onPick === b.onPick && samePose(a.pose, b.pose))

// 매번 새로 만들면 셰이더를 다시 컴파일하느라 화면이 멈칫하므로 계속 들고 있는다.
const badgeMaterials = new Map<number, SpriteMaterial>()
function badgeMaterial(count: number) {
  let material = badgeMaterials.get(count)
  if (!material) {
    material = new SpriteMaterial({ map: countTexture(count), depthTest: false, transparent: true })
    badgeMaterials.set(count, material)
  }
  return material
}

function CountBadge({ count, position }: { count: number; position: [number, number, number] }) {
  return (
    <sprite position={position} scale={0.62} renderOrder={5} material={badgeMaterial(count)} />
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
  const manyPieces = game.pieces.length * game.pieces[0].length > SHADOW_PIECE_LIMIT

  // 말마다 넘기는 함수가 바뀌지 않도록 최신 선택지는 ref로 읽는다.
  const picker = useRef(pickerFor)
  useEffect(() => { picker.current = pickerFor })
  const onPick = useCallback((piece: number) => picker.current(piece)?.(), [])

  const stacks = game.pieces.flatMap((list, player) => {
    const counts = new Map<number, number>()
    list.forEach((p, i) => {
      if (p.node === null || (move?.player === player && move.option.pieces.includes(i))) return
      counts.set(p.node, (counts.get(p.node) ?? 0) + 1)
    })
    const design = getDesign(game.players[player].design)
    const top = (n: number) => (design.individual ? 0.75 : Math.min(n, MAX_VISIBLE_STACK) * design.stackHeight)
    return [...counts].filter(([, n]) => n > 1).map(([node, n]) => ({ node, n, y: top(n) }))
  })

  return (
    <>
      {game.players.map((config, player) =>
        game.pieces[player].map((piece, i) => (
          <PieceView
            key={`${player}-${i}`}
            config={config}
            player={player}
            index={i}
            variant={player * game.pieces[player].length + i}
            pose={poses[player][i]}
            animation={move?.player === player && move.option.pieces.includes(i) ? move : null}
            castShadow={!manyPieces || piece.node !== null}
            pickable={player === game.turn && pickerFor(i) !== undefined}
            onPick={onPick}
          />
        )),
      )}
      {stacks.map(({ node, n, y }) => (
        <CountBadge key={node} count={n} position={[NODE_POSITIONS[node][0] + 0.42, y + 0.4, NODE_POSITIONS[node][1] - 0.2]} />
      ))}
    </>
  )
}
