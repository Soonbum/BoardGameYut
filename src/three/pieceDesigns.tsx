import { useEffect, useMemo, type ComponentType } from 'react'
import { BufferGeometry, Float32BufferAttribute, LatheGeometry, Vector2 } from 'three'
import cubePetsUrl from '../assets/cube-pets.glb?url'
import miniCharactersUrl from '../assets/mini-characters.glb?url'
import { figureModel, preloadFigures, type FigureSet } from './figureModel'
import { pieceFaceTexture } from './textures'

/** 모든 말은 이 반지름 안에, 바닥이 y=0에 오도록 그린다. */
export const PIECE_RADIUS = 0.44

export interface PieceModelProps {
  color: string
  /** 플레이어 번호. 색이 비슷해도 구분할 수 있게 표시한다. */
  label: string
  /** 게임 안에서 말마다 다른 번호. 말마다 모습이 다른 디자인이 쓴다. */
  variant: number
  castShadow: boolean
}

/**
 * 말 디자인 하나. 새 디자인은 PIECE_DESIGNS에 추가하면
 * 설정 화면의 선택 목록과 게임에 바로 나타난다. (README 참고)
 */
export interface PieceDesign {
  id: string
  name: string
  /** 겹쳐 쌓을 때 말 하나가 차지하는 높이. individual이면 쓰지 않는다. */
  stackHeight: number
  /** 말마다 모습이 다르다. 쌓지 않고 나란히 세우며, 대기 중인 말도 골라서 낸다. */
  individual?: boolean
  /** 모델 파일을 미리 받는다. 설정 화면에서 이 디자인을 고르면 부른다. */
  preload?: () => void
  Model: ComponentType<PieceModelProps>
}

/** 회전체 말. 위에서 본 평면 좌표를 UV로 써서 메시 하나로 윗면 무늬까지 그린다. */
function lathe(profile: Array<[number, number]>, segments: number): BufferGeometry {
  const raw = new LatheGeometry(profile.map(([x, y]) => new Vector2(x, y)), segments)
  // 각진 모양은 면마다 법선을 따로 둔다.
  const geometry = segments <= 8 ? raw.toNonIndexed() : raw
  if (segments <= 8) geometry.computeVertexNormals()
  const position = geometry.getAttribute('position')
  const uv: number[] = []
  for (let i = 0; i < position.count; i++) {
    uv.push(0.5 + position.getX(i) / (2 * PIECE_RADIUS), 0.5 - position.getZ(i) / (2 * PIECE_RADIUS))
  }
  geometry.setAttribute('uv', new Float32BufferAttribute(uv, 2))
  return geometry
}

function latheModel(geometry: BufferGeometry): ComponentType<PieceModelProps> {
  return function LatheModel({ color, label, castShadow }) {
    const map = useMemo(() => pieceFaceTexture(color, label), [color, label])
    useEffect(() => () => map.dispose(), [map])
    return (
      <mesh geometry={geometry} castShadow={castShadow} receiveShadow>
        <meshStandardMaterial map={map} roughness={0.42} metalness={0.08} />
      </mesh>
    )
  }
}

const COIN = lathe(
  [[0, 0], [0.41, 0], [0.44, 0.03], [0.44, 0.12], [0.41, 0.15], [0.36, 0.15], [0.34, 0.125], [0, 0.125]],
  40,
)
const JANGGI = lathe([[0, 0], [0.44, 0], [0.44, 0.13], [0.37, 0.2], [0, 0.2]], 8)
const PAWN = lathe(
  [[0, 0], [0.4, 0], [0.42, 0.05], [0.38, 0.13], [0.24, 0.2], [0.15, 0.42], [0.22, 0.47], [0.27, 0.6], [0.22, 0.73], [0.12, 0.79], [0, 0.8]],
  28,
)

const figureDesign = (id: string, name: string, set: FigureSet): PieceDesign => ({
  id,
  name,
  stackHeight: 0,
  individual: true,
  preload: () => preloadFigures(set),
  Model: figureModel(set),
})

export const PIECE_DESIGNS: readonly PieceDesign[] = [
  { id: 'coin', name: '동전', stackHeight: 0.15, Model: latheModel(COIN) },
  { id: 'janggi', name: '장기알', stackHeight: 0.2, Model: latheModel(JANGGI) },
  { id: 'pawn', name: '졸', stackHeight: 0.3, Model: latheModel(PAWN) },
  // 이미 저장된 설정이 있으므로 id는 바꾸지 않는다.
  figureDesign('character', '미니캐릭터', { url: miniCharactersUrl, scale: 1.35, z: -0.07 }),
  figureDesign('cubepet', '큐브펫', { url: cubePetsUrl, scale: 0.5, z: -0.12 }),
]

export const getDesign = (id: string): PieceDesign =>
  PIECE_DESIGNS.find((d) => d.id === id) ?? PIECE_DESIGNS[0]
