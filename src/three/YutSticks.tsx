import { useEffect, useMemo, useRef } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import { CylinderGeometry, DoubleSide, Group, PlaneGeometry } from 'three'
import type { Sticks } from '../game/engine'
import type { Animation } from '../game/useGame'
import { stickBackTexture, stickFlatTexture } from './textures'

const LENGTH = 2.9
const RADIUS = 0.3

// 가락은 x축으로 눕고, 평평한 배가 +y를, 둥근 등이 -y를 본다.
const BACK = new CylinderGeometry(RADIUS, RADIUS, LENGTH, 20, 1, false, 0, Math.PI).rotateZ(-Math.PI / 2)
// 무늬의 가로가 가락의 길이 방향이 되도록 UV를 눕힌다.
const backUv = BACK.getAttribute('uv')
for (let i = 0; i < backUv.count; i++) backUv.setXY(i, backUv.getY(i), backUv.getX(i))
const FLAT = new PlaneGeometry(LENGTH, RADIUS * 2).rotateX(-Math.PI / 2)

const clamp = (v: number) => Math.min(1, Math.max(0, v))
/** 던질 때마다 달라지는 0~1 값 */
const noise = (seed: number, i: number) => {
  const v = Math.sin(seed * 12.9898 + i * 78.233) * 43758.5453
  return v - Math.floor(v)
}

interface Props {
  x: number
  z: number
  lastSticks: Sticks | null
  animation: Animation | null
  backDo: boolean
}

export function YutSticks({ x, z, lastSticks, animation, backDo }: Props) {
  const group = useRef<Group>(null)
  const seed = useRef(1)
  const invalidate = useThree((s) => s.invalidate)
  const shadowMap = useThree((s) => s.gl.shadowMap)
  const textures = useMemo(
    () => ({ back: stickBackTexture(), flat: stickFlatTexture(false), marked: stickFlatTexture(true) }),
    [],
  )
  useEffect(() => () => Object.values(textures).forEach((t) => t.dispose()), [textures])

  const throwing = animation?.kind === 'throw' ? animation : null
  const sticks = throwing?.sticks ?? lastSticks ?? [false, false, false, false]
  if (throwing) seed.current = throwing.startedAt % 1000
  useEffect(() => invalidate(), [invalidate, sticks, throwing, x, z])

  useFrame(() => {
    if (!group.current) return
    const progress = throwing ? clamp((performance.now() - throwing.startedAt) / throwing.duration) : 1
    const s = seed.current
    group.current.children.forEach((stick, i) => {
      // 0.72까지 날아가고, 그 뒤로 한 번 작게 튄다.
      const delay = i * 0.02
      const t = clamp((progress - delay) / (0.94 - delay))
      const air = clamp(t / 0.72)
      const bounce = clamp((t - 0.72) / 0.28)
      const height = 4 * air * (1 - air) * (4.2 + noise(s, i + 20)) + 4 * bounce * (1 - bounce) * 0.35
      const flatUp = sticks[i]
      const spread = air
      const yaw = (noise(s, 9) - 0.5) * 0.9 + (noise(s, i) - 0.5) * 0.12
      const base = flatUp ? RADIUS : 0
      const left = 1 - air
      const across = (i - 1.5) * (0.45 + 0.37 * spread)
      const slide = (noise(s, i + 5) - 0.5) * 0.35
      const c = Math.cos((noise(s, 9) - 0.5) * 0.9)
      const n = Math.sin((noise(s, 9) - 0.5) * 0.9)
      stick.position.set(c * slide + n * across, base + 0.06 + height, c * across - n * slide)
      const roll = flatUp ? 0 : Math.PI
      stick.rotation.set(
        roll + left * Math.PI * 2 * (2 + (i % 2)),
        yaw + left * (noise(s, i + 30) - 0.5) * 5,
        left * Math.PI * 2 * (noise(s, i + 40) > 0.5 ? 1 : -1) + Math.sin(bounce * Math.PI) * 0.12,
        'YZX',
      )
    })
    if (throwing) shadowMap.needsUpdate = true
    if (progress < 1) invalidate()
  })

  return (
    <group ref={group} position={[x, 0, z]}>
      {[0, 1, 2, 3].map((i) => (
        <group key={i}>
          <mesh geometry={BACK} castShadow>
            <meshStandardMaterial map={textures.back} roughness={0.6} />
          </mesh>
          <mesh geometry={FLAT} castShadow>
            <meshStandardMaterial map={i === 0 && backDo ? textures.marked : textures.flat} roughness={0.55} side={DoubleSide} />
          </mesh>
        </group>
      ))}
    </group>
  )
}
