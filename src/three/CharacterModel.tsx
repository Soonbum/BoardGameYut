import { Component, Suspense, useEffect, useLayoutEffect, useMemo, type ReactNode } from 'react'
import { useLoader, useThree } from '@react-three/fiber'
import { CylinderGeometry, Mesh, MeshLambertMaterial, type MeshStandardMaterial } from 'three'
import { GLTFLoader, type GLTF } from 'three/addons/loaders/GLTFLoader.js'
import charactersUrl from '../assets/characters.glb?url'
import type { PieceModelProps } from './pieceDesigns'
import { characterBaseTexture } from './textures'

/** 말판 지름에 맞춘 캐릭터 크기 */
const SCALE = 1.35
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
export const preloadCharacters = () => useLoader.preload(GLTFLoader, charactersUrl)

const materials = new WeakMap<GLTF, MeshLambertMaterial>()
/** 모든 캐릭터가 색상표 한 장을 함께 쓰므로 재질도 하나면 된다. */
function sharedMaterial(gltf: GLTF, mesh: Mesh) {
  let material = materials.get(gltf)
  if (!material) {
    material = new MeshLambertMaterial({ map: (mesh.material as MeshStandardMaterial).map })
    materials.set(gltf, material)
  }
  return material
}

function Figure({ variant, castShadow }: { variant: number; castShadow: boolean }) {
  const gltf = useLoader(GLTFLoader, charactersUrl)
  const { gl, invalidate } = useThree()
  const meshes = gltf.scene.children as Mesh[]
  const source = meshes[variant % meshes.length]
  useLayoutEffect(() => {
    // 늦게 불러온 캐릭터의 그림자도 그려지게 한다.
    gl.shadowMap.needsUpdate = true
    invalidate()
  }, [gl, invalidate, source])
  return (
    <mesh
      geometry={source.geometry}
      material={sharedMaterial(gltf, source)}
      position={[0, BASE_HEIGHT, -0.07]}
      scale={SCALE}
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

/** 플레이어 색 받침 위에 선 캐릭터 */
export function CharacterModel({ color, label, variant, castShadow }: PieceModelProps) {
  const map = useMemo(() => characterBaseTexture(color, label), [color, label])
  useEffect(() => () => map.dispose(), [map])
  return (
    <>
      <mesh geometry={BASE} castShadow={castShadow} receiveShadow>
        <meshLambertMaterial map={map} />
      </mesh>
      <FigureBoundary>
        <Suspense fallback={null}>
          <Figure variant={variant} castShadow={castShadow} />
        </Suspense>
      </FigureBoundary>
    </>
  )
}
