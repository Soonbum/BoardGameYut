import { useEffect, useMemo, useRef } from 'react'
import { Canvas, useFrame, useThree, type ThreeEvent } from '@react-three/fiber'
import { MeshBasicMaterial, Vector3, type Mesh } from 'three'
import { NODE_POSITIONS } from '../game/board'
import { waitingPieces, withWaitingPiece, type GameState, type MoveOption } from '../game/engine'
import type { Animation } from '../game/useGame'
import { CameraRig } from './CameraRig'
import { MAX_DPR, SHADOW_MAP_SIZE } from './device'
import { BOARD_HALF, MAT_HALF, sceneLayout, type SceneLayout, type Tray } from './layout'
import { getDesign } from './pieceDesigns'
import { Pieces, trayPose } from './Pieces'
import { boardTexture, nameTexture } from './textures'
import { YutSticks } from './YutSticks'

const GOLD = '#ffc93c'

function Board() {
  const top = useMemo(() => boardTexture(), [])
  useEffect(() => () => top.dispose(), [top])
  return (
    <>
      <mesh position={[0, -0.21, 0]} receiveShadow castShadow>
        <boxGeometry args={[BOARD_HALF * 2 + 0.3, 0.4, BOARD_HALF * 2 + 0.3]} />
        <meshStandardMaterial color="#5d3a20" roughness={0.6} />
      </mesh>
      <mesh rotation-x={-Math.PI / 2} receiveShadow>
        <planeGeometry args={[BOARD_HALF * 2, BOARD_HALF * 2]} />
        <meshLambertMaterial map={top} />
      </mesh>
    </>
  )
}

/** 멍석. 눌러서도 던질 수 있다. */
function Mat({ x, z, active, onThrow }: { x: number; z: number; active: boolean; onThrow: () => void }) {
  const rings = [2.05, 1.72, 1.39, 1.06, 0.73, 0.4]
  return (
    <group position={[x, 0, z]} onClick={(e) => { if (e.delta <= 8) onThrow() }}>
      {rings.map((r, i) => (
        <mesh key={r} rotation-x={-Math.PI / 2} position-y={-0.02 + i * 0.006} receiveShadow>
          <circleGeometry args={[r, 48]} />
          <meshLambertMaterial color={i % 2 ? '#c69a55' : '#b48543'} />
        </mesh>
      ))}
      <mesh rotation-x={-Math.PI / 2} position-y={-0.03}>
        <ringGeometry args={[2.03, MAT_HALF, 64]} />
        <meshBasicMaterial color={active ? GOLD : '#8a6230'} />
      </mesh>
    </group>
  )
}

function TrayView({ tray, name, color, active }: { tray: Tray; name: string; color: string; active: boolean }) {
  const map = useMemo(() => nameTexture(name), [name])
  useEffect(() => () => map.dispose(), [map])
  return (
    <group position={[tray.x, 0, tray.z]} scale={tray.scale}>
      <mesh position-y={-0.03} receiveShadow>
        <boxGeometry args={[1.84, 0.08, 1.88]} />
        <meshLambertMaterial color={active ? '#3f5f7d' : '#223a50'} />
      </mesh>
      <mesh position={[0, 0.02, 0.92]}>
        <boxGeometry args={[1.84, 0.1, 0.07]} />
        <meshStandardMaterial color={active ? GOLD : color} emissive={active ? GOLD : '#000000'} emissiveIntensity={0.4} />
      </mesh>
      <mesh rotation-x={-Math.PI / 2} position={[0, 0.02, 0.73]}>
        <planeGeometry args={[1.7, 0.32]} />
        <meshBasicMaterial map={map} transparent />
      </mesh>
    </group>
  )
}

interface MarkerProps {
  option: MoveOption
  color: string
  tray: Tray
  focused: boolean
  dimmed: boolean
  onPick: (e: ThreeEvent<MouseEvent>) => void
  onHover: (on: boolean) => void
}

// 차례마다 새로 만들면 셰이더를 다시 컴파일하느라 말이 움직이는 순간 멈칫한다.
const markerMaterials = new Map<string, MeshBasicMaterial>()
function markerMaterial(color: string, opacity: number) {
  const key = `${color}/${opacity}`
  let material = markerMaterials.get(key)
  if (!material) {
    material = new MeshBasicMaterial({ color, opacity, transparent: true })
    markerMaterials.set(key, material)
  }
  return material
}

/** 고를 수 있는 말 둘레의 금빛 고리와 도착 밭 표시 */
function OptionMarker({ option, color, tray, focused, dimmed, onPick, onHover }: MarkerProps) {
  const ring = useRef<Mesh>(null)
  const invalidate = useThree((s) => s.invalidate)
  useFrame(({ clock }) => {
    if (!ring.current) return
    ring.current.scale.setScalar(1 + Math.sin(clock.elapsedTime * 5) * 0.06)
    invalidate()
  })
  const waiting = option.from === null
  const [x, z] = waiting ? [tray.x, tray.z] : NODE_POSITIONS[option.from!]
  const target = option.path.at(-1)
  const pick = (e: ThreeEvent<MouseEvent>) => {
    if (e.delta > 8) return
    e.stopPropagation()
    onPick(e)
  }
  const radius = waiting ? 1.02 * tray.scale : 0.58
  return (
    <>
      <mesh ref={ring} rotation-x={-Math.PI / 2} position={[x, 0.07, z]} material={markerMaterial(GOLD, dimmed ? 0.35 : 1)}>
        <ringGeometry args={[radius, radius + 0.13, 48]} />
      </mesh>
      {/* 손가락으로도 누르기 쉽게 판정 범위를 넓힌다. */}
      <mesh
        position={[x, 0.25, z]}
        onClick={pick}
        onPointerOver={() => onHover(true)}
        onPointerOut={() => onHover(false)}
      >
        <cylinderGeometry args={[waiting ? tray.scale : 0.78, waiting ? tray.scale : 0.78, 0.5, 12]} />
        <meshBasicMaterial visible={false} />
      </mesh>
      {target !== undefined && !option.finished && (
        <mesh rotation-x={-Math.PI / 2} position={[NODE_POSITIONS[target][0], 0.03, NODE_POSITIONS[target][1]]} material={markerMaterial(color, dimmed ? 0.3 : 0.95)}>
          <ringGeometry args={focused ? [0.3, 0.72, 40] : [0.52, 0.66, 40]} />
        </mesh>
      )}
      {focused && option.path.slice(0, option.finished ? undefined : -1).map((n) => (
        <mesh key={n} rotation-x={-Math.PI / 2} position={[NODE_POSITIONS[n][0], 0.035, NODE_POSITIONS[n][1]]} material={markerMaterial(color, 1)}>
          <circleGeometry args={[0.17, 24]} />
        </mesh>
      ))}
    </>
  )
}

export interface SceneProps {
  game: GameState
  animation: Animation | null
  options: MoveOption[]
  focused: number | null
  resetKey: number
  onFocus: (piece: number | null) => void
  onPick: (option: MoveOption) => void
  onThrow: () => void
}

function World({ layout, ...props }: SceneProps & { layout: SceneLayout }) {
  const { game, animation, options, focused, onFocus, onPick, onThrow } = props
  const tray = layout.trays[game.turn]
  const individual = getDesign(game.players[game.turn].design).individual ?? false
  const { gl, invalidate } = useThree()

  /** 말판을 눌렀을 때 낼 말. 말마다 모습이 다르면 누른 곳에서 가장 가까운 말이다. */
  const waitingPieceAt = (e: ThreeEvent<MouseEvent>) => {
    const waiting = waitingPieces(game, game.turn)
    if (!individual) return waiting[waiting.length - 1]
    const total = game.pieces[game.turn].length
    const distance = (piece: number) => {
      const { x, y, z, scale } = trayPose(tray, piece, total)
      return e.ray.distanceSqToPoint(new Vector3(x, y + 0.55 * scale, z))
    }
    return waiting.reduce((a, b) => (distance(b) < distance(a) ? b : a))
  }

  // 그림자는 무언가 움직일 때만 다시 그린다. (움직이는 쪽에서 needsUpdate를 켠다)
  useEffect(() => {
    gl.shadowMap.needsUpdate = true
    invalidate()
  }, [gl, invalidate, game, layout])
  return (
    <>
      <color attach="background" args={['#1c3247']} />
      <hemisphereLight args={['#fff6e4', '#31475c', 1.7]} />
      <directionalLight
        position={[-7, 16, 7]}
        intensity={2.3}
        color="#fff1d6"
        castShadow
        shadow-mapSize={[SHADOW_MAP_SIZE, SHADOW_MAP_SIZE]}
        shadow-camera-left={-17}
        shadow-camera-right={17}
        shadow-camera-top={17}
        shadow-camera-bottom={-17}
        shadow-camera-far={50}
        shadow-bias={-0.0004}
        shadow-normalBias={0.03}
      />
      <CameraRig layout={layout} resetKey={props.resetKey} />
      <group>
        <mesh rotation-x={-Math.PI / 2} position-y={-0.42} receiveShadow>
          <planeGeometry args={[160, 160]} />
          <meshLambertMaterial color="#1f3850" />
        </mesh>
        <Board />
        <Mat {...layout.mat} active={game.phase === 'throw' && !animation} onThrow={onThrow} />
        <YutSticks {...layout.mat} lastSticks={game.lastSticks} animation={animation} backDo={game.backDo} />
        {game.players.map((p, i) => (
          <TrayView key={i} tray={layout.trays[i]} name={p.name} color={p.color} active={i === game.turn} />
        ))}
        <Pieces
          game={game}
          layout={layout}
          animation={animation}
          pickerFor={(piece) => {
            const option = options.find((o) => o.pieces.includes(piece))
              ?? (individual && waitingPieces(game, game.turn).includes(piece) ? options.find((o) => o.from === null) : undefined)
            return option && (() => onPick(option.from === null ? withWaitingPiece(option, piece) : option))
          }}
        />
        {options.map((o) => (
          <OptionMarker
            key={o.pieces[0]}
            option={o}
            tray={tray}
            color={game.players[game.turn].color}
            focused={focused === o.pieces[0]}
            dimmed={focused !== null && focused !== o.pieces[0]}
            onPick={(e) => onPick(o.from === null ? withWaitingPiece(o, waitingPieceAt(e)) : o)}
            onHover={(on) => onFocus(on ? o.pieces[0] : null)}
          />
        ))}
      </group>
    </>
  )
}

/** 화면 비율에 따라 배치를 고른다. */
function Responsive(props: SceneProps) {
  const portrait = useThree((s) => s.size.width < s.size.height * 1.15)
  const count = props.game.players.length
  const layout = useMemo(() => sceneLayout(portrait, count), [portrait, count])
  return <World {...props} layout={layout} />
}

export function Scene(props: SceneProps) {
  return (
    <Canvas
      shadows="percentage"
      frameloop="demand"
      dpr={[1, MAX_DPR]}
      camera={{ fov: 38, near: 0.5, far: 200 }}
      onCreated={({ gl }) => {
        gl.shadowMap.autoUpdate = false
        gl.shadowMap.needsUpdate = true
      }}
    >
      <Responsive {...props} />
    </Canvas>
  )
}
