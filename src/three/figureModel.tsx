import { Component, Suspense, useEffect, useLayoutEffect, useMemo, type ComponentType, type ReactNode } from 'react'
import { useLoader, useThree } from '@react-three/fiber'
import { CylinderGeometry, Mesh, MeshLambertMaterial, type MeshStandardMaterial } from 'three'
import { GLTFLoader, type GLTF } from 'three/addons/loaders/GLTFLoader.js'
import type { PieceModelProps } from './pieceDesigns'
import { figureBaseTexture } from './textures'

/** 여러 모델을 담은 GLB 하나. scripts/bake-figures.mjs로 만든다. */
export interface FigureSet {
  url: string
  /** 받침에 맞춘 크기 */
  scale: number
  /** 받침 중심에서 앞뒤로 옮긴 거리. 뒤(-)로 물려 앞쪽 번호가 보이게 한다. */
  z: number
}

const BASE_HEIGHT = 0.1
const BASE = new CylinderGeometry(0.44, 0.44, BASE_HEIGHT, 32).translate(0, BASE_HEIGHT / 2, 0)
// 옆면까지 재질 하나로 그려 말이 많을 때 부담을 줄인다.
BASE.clearGroups()
// 위에서 내려다본 방향 그대로 무늬가 놓이게 한다.
const basePosition = BASE.getAttribute('position')
const baseUv = BASE.getAttribute('uv')
for (let i = 0; i < baseUv.count; i++) {
  baseUv.setXY(i, 0.5 + basePosition.getX(i) / 0.88, 0.5 - basePosition.getZ(i) / 0.88)
}

/** 게임을 시작하자마자 보이도록 설정 화면에서 미리 받아 둔다. */
export const preloadFigures = ({ url }: FigureSet) => useLoader.preload(GLTFLoader, url)

const materials = new WeakMap<GLTF, MeshLambertMaterial>()
/** 한 묶음의 모델은 색상표 한 장을 함께 쓰므로 재질도 하나면 된다. */
function sharedMaterial(gltf: GLTF, mesh: Mesh) {
  let material = materials.get(gltf)
  if (!material) {
    material = new MeshLambertMaterial({ map: (mesh.material as MeshStandardMaterial).map })
    materials.set(gltf, material)
  }
  return material
}

function Figure({ set, variant, castShadow }: { set: FigureSet; variant: number; castShadow: boolean }) {
  const gltf = useLoader(GLTFLoader, set.url)
  const { gl, invalidate } = useThree()
  const meshes = gltf.scene.children as Mesh[]
  const source = meshes[variant % meshes.length]
  useLayoutEffect(() => {
    // 늦게 불러온 모델의 그림자도 그려지게 한다.
    gl.shadowMap.needsUpdate = true
    invalidate()
  }, [gl, invalidate, source])
  return (
    <mesh
      geometry={source.geometry}
      material={sharedMaterial(gltf, source)}
      position={[0, BASE_HEIGHT, set.z]}
      // 정점 좌표를 줄여 저장했으므로 노드 크기도 곱한다.
      scale={source.scale.x * set.scale}
      castShadow={castShadow}
    />
  )
}

/** 모델을 받지 못해도 색 받침만으로 게임은 계속할 수 있다. */
class FigureBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false }
  static getDerivedStateFromError() {
    return { failed: true }
  }
  render() {
    return this.state.failed ? null : this.props.children
  }
}

/** 플레이어 색 받침 위에 모델을 세우는 말. 말마다 묶음 안의 다른 모델을 쓴다. */
export function figureModel(set: FigureSet): ComponentType<PieceModelProps> {
  return function FigureModel({ color, label, variant, castShadow }) {
    const map = useMemo(() => figureBaseTexture(color, label), [color, label])
    useEffect(() => () => map.dispose(), [map])
    return (
      <>
        <mesh geometry={BASE} castShadow={castShadow} receiveShadow>
          <meshLambertMaterial map={map} />
        </mesh>
        <FigureBoundary>
          <Suspense fallback={null}>
            <Figure set={set} variant={variant} castShadow={castShadow} />
          </Suspense>
        </FigureBoundary>
      </>
    )
  }
}
