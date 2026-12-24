import { useEffect, useRef } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import { PerspectiveCamera, Vector3 } from 'three'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'
import type { SceneLayout } from './layout'

/** 가장 먼 줄에 쌓인 말이 잘리지 않게 남기는 높이 */
const STACK_ROOM = 1.2
const ELEVATION = (58 * Math.PI) / 180

/** 범위가 화면에 꽉 차도록 카메라를 놓고, 바라볼 지점을 돌려준다. */
function fit(camera: PerspectiveCamera, { minX, maxX, minZ, maxZ }: SceneLayout['bounds']): Vector3 {
  const target = new Vector3((minX + maxX) / 2, 0, (minZ + maxZ) / 2)
  const tan = Math.tan((camera.fov * Math.PI) / 360)
  const corners = [minX, maxX].flatMap((x) => [
    new Vector3(x, 0, minZ),
    new Vector3(x, STACK_ROOM, minZ),
    new Vector3(x, 0, maxZ),
  ])
  let distance = 25
  for (let i = 0; i < 24; i++) {
    camera.position.set(target.x, Math.sin(ELEVATION) * distance, target.z + Math.cos(ELEVATION) * distance)
    camera.lookAt(target)
    camera.updateMatrixWorld()
    const points = corners.map((c) => c.clone().project(camera))
    const xs = points.map((p) => p.x)
    const ys = points.map((p) => p.y)
    const midX = (Math.max(...xs) + Math.min(...xs)) / 2
    const midY = (Math.max(...ys) + Math.min(...ys)) / 2
    target.x += midX * distance * tan * camera.aspect
    target.z -= (midY * distance * tan) / Math.sin(ELEVATION)
    const spread = Math.max(Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys)) / 2
    distance *= 1 + (spread / 0.94 - 1) * 0.7
  }
  return target
}

/** 회전·줌·패닝. resetKey가 바뀌면 기본 시점으로 돌아간다. */
export function CameraRig({ layout, resetKey }: { layout: SceneLayout; resetKey: number }) {
  const { gl, invalidate, size } = useThree()
  const camera = useThree((s) => s.camera) as PerspectiveCamera
  const controls = useRef<OrbitControls | null>(null)
  const touched = useRef(false)
  const fittedFor = useRef<{ layout: SceneLayout; resetKey: number } | null>(null)

  useEffect(() => {
    const orbit = new OrbitControls(camera, gl.domElement)
    orbit.enableDamping = true
    orbit.minDistance = 5
    orbit.maxDistance = 70
    orbit.maxPolarAngle = 1.4
    // 끌어 옮겨도 바닥을 따라 움직이고, 판에서 너무 멀어지지 않는다.
    orbit.screenSpacePanning = false
    orbit.maxTargetRadius = 14
    const onStart = () => { touched.current = true }
    const onChange = () => invalidate()
    orbit.addEventListener('start', onStart)
    orbit.addEventListener('change', onChange)
    controls.current = orbit
    fittedFor.current = null
    return () => orbit.dispose()
  }, [camera, gl, invalidate])

  useEffect(() => {
    const orbit = controls.current
    if (!orbit) return
    const last = fittedFor.current
    const forced = !last || last.layout !== layout || last.resetKey !== resetKey
    // 직접 맞춘 시점은 창 크기만 바뀌었을 때 건드리지 않는다.
    if (!forced && touched.current) return
    fittedFor.current = { layout, resetKey }
    touched.current = false
    camera.aspect = size.width / size.height
    camera.updateProjectionMatrix()
    // 끌던 관성이 남아 새 시점을 밀지 않도록 먼저 털어 낸다.
    orbit.enableDamping = false
    orbit.update()
    orbit.target.copy(fit(camera, layout.bounds))
    orbit.update()
    orbit.enableDamping = true
    invalidate()
  }, [camera, invalidate, layout, resetKey, size])

  useFrame((_, delta) => {
    if (!controls.current) return
    // 관성은 프레임마다 줄어들므로, 주사율이 높아도 60Hz와 같은 빠르기로 멈추게 맞춘다.
    controls.current.dampingFactor = 1 - 0.95 ** (Math.min(delta, 0.1) * 60)
    controls.current.update()
  })
  return null
}
