import { useEffect, useRef, useState } from 'react'
import { Engine } from '@babylonjs/core/Engines/engine'
import { Scene } from '@babylonjs/core/scene'
import { FreeCamera } from '@babylonjs/core/Cameras/freeCamera'
import { HemisphericLight } from '@babylonjs/core/Lights/hemisphericLight'
import { DirectionalLight } from '@babylonjs/core/Lights/directionalLight'
import { Color3, Color4 } from '@babylonjs/core/Maths/math.color'
import { Vector3 } from '@babylonjs/core/Maths/math.vector'
import { CreateGround } from '@babylonjs/core/Meshes/Builders/groundBuilder'
import { CreateBox } from '@babylonjs/core/Meshes/Builders/boxBuilder'
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial'
import { TransformNode } from '@babylonjs/core/Meshes/transformNode'
import type { Mesh } from '@babylonjs/core/Meshes/mesh'
import { laneLimit, levelProgress, pieceAt, pieceIndexAt, runSpeed, streetRunLevelLength, type StreetPiece } from './streetRun'

type Props = { onClose: () => void }

const countdownSeconds = 3
const steerKeys: Record<string, number> = { ArrowLeft: -1, KeyA: -1, ArrowRight: 1, KeyD: 1 }

export function StreetRun({ onClose }: Props) {
  const wrapRef = useRef<HTMLDivElement | null>(null)
  const canvasRef = useRef<HTMLCanvasElement | null>(null)
  const runningRef = useRef(false)
  const steerRef = useRef(0)
  const [countdown, setCountdown] = useState(countdownSeconds)
  const [running, setRunning] = useState(false)
  const [restartKey, setRestartKey] = useState(0)
  const [level, setLevel] = useState(1)
  const [fraction, setFraction] = useState(0)
  const [distance, setDistance] = useState(0)
  const [settingsOpen, setSettingsOpen] = useState(false)

  useEffect(() => {
    runningRef.current = running
  }, [running])

  // 3-2-1 countdown, then the run starts.
  useEffect(() => {
    setRunning(false)
    setCountdown(countdownSeconds)
    setDistance(0)
    setLevel(1)
    setFraction(0)
    steerRef.current = 0
    let left = countdownSeconds
    const id = window.setInterval(() => {
      left -= 1
      if (left <= 0) {
        window.clearInterval(id)
        setCountdown(0)
        setRunning(true)
      } else {
        setCountdown(left)
      }
    }, 1000)
    return () => window.clearInterval(id)
  }, [restartKey])

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const engine = new Engine(canvas, true, { adaptToDeviceRatio: true, powerPreference: 'high-performance' })
    const scene = new Scene(engine)
    scene.clearColor = new Color4(0.62, 0.83, 0.96, 1)

    const materials = new Map<string, StandardMaterial>()
    function paint(hex: string) {
      let material = materials.get(hex)
      if (!material) {
        material = new StandardMaterial(`street run ${hex}`, scene)
        material.diffuseColor = Color3.FromHexString(hex)
        material.specularColor = Color3.Black()
        materials.set(hex, material)
      }
      return material
    }
    function block(name: string, hex: string, x: number, y: number, z: number, w: number, h: number, d: number, parent?: TransformNode): Mesh {
      const mesh = CreateBox(name, { width: w, height: h, depth: d }, scene)
      mesh.position.set(x, y, z)
      mesh.material = paint(hex)
      if (parent) mesh.parent = parent
      return mesh
    }

    const sun = new HemisphericLight('street run sky', new Vector3(0, 1, 0), scene)
    sun.intensity = 0.95
    sun.groundColor = new Color3(0.35, 0.4, 0.3)
    const key = new DirectionalLight('street run key', new Vector3(-0.4, -1, 0.55), scene)
    key.intensity = 0.55

    const camera = new FreeCamera('street run camera', new Vector3(0, 5.2, -6), scene)
    camera.minZ = 0.1
    camera.fov = 0.9

    const grass = CreateGround('street run grass', { width: 500, height: 500 }, scene)
    grass.material = paint('#5c9c3f')
    grass.position.y = -0.12

    // The blocky camper from the reference: white body, black glass, wooden rack.
    const van = new TransformNode('street run van', scene)
    const part = (hex: string, x: number, y: number, z: number, w: number, h: number, d: number) => block('van part', hex, x, y, z, w, h, d, van)
    part('#f2f0ea', 0, 0.9, 0, 2.0, 1.2, 3.6)
    part('#f7f5ef', 0, 1.55, 0.2, 1.9, 0.3, 2.6)
    part('#2b2f33', 0, 1.25, 1.6, 1.7, 0.7, 0.45)
    part('#5a6a72', -0.98, 1.3, 0.5, 0.08, 0.6, 1.6)
    part('#5a6a72', 0.98, 1.3, 0.5, 0.08, 0.6, 1.6)
    part('#8a5a2b', 0, 1.78, -0.2, 1.8, 0.18, 2.2)
    part('#9a6a37', 0, 1.9, 0.4, 1.5, 0.14, 1.2)
    part('#22252a', 0, 2.1, -1.9, 2.6, 0.12, 0.9)
    for (const x of [-1.05, 1.05]) {
      for (const z of [-1.1, 1.15]) part('#22252a', x, 0.35, z, 0.25, 0.7, 0.7)
    }
    part('#ffe9a3', -0.6, 0.7, 1.85, 0.45, 0.28, 0.1)
    part('#ffe9a3', 0.6, 0.7, 1.85, 0.45, 0.28, 0.1)

    const built = new Map<number, Mesh[]>()
    let nextPiece = 0

    function gate(meshes: Mesh[], z: number, half: number) {
      meshes.push(block('gate post', '#7a4b25', -half, 2.2, z, 0.4, 4.4, 0.4))
      meshes.push(block('gate post', '#7a4b25', half, 2.2, z, 0.4, 4.4, 0.4))
      meshes.push(block('gate beam', '#8a5a2b', 0, 4.5, z, half * 2 + 0.8, 0.5, 0.5))
      meshes.push(block('gate sign', '#e8d27a', 0, 4.1, z + 0.3, 2.4, 0.6, 0.2))
    }

    function buildPiece(p: StreetPiece): Mesh[] {
      const meshes: Mesh[] = []
      const length = p.z1 - p.z0
      const mid = (p.z0 + p.z1) / 2
      if (p.kind === 'garden') {
        meshes.push(block('garden lawn', '#6fb54a', 0, 0, mid, p.width, 0.2, length))
        meshes.push(block('garden path', '#c9b98f', 0, 0.12, mid, 3.2, 0.12, length))
        for (let z = p.z0 + 3; z < p.z1 - 2; z += 5) {
          for (const side of [-1, 1]) {
            meshes.push(block('flower bed', '#7a5230', side * 5, 0.2, z, 2.4, 0.3, 2.2))
            meshes.push(block('flowers', side < 0 ? '#e46a8b' : '#f2c14e', side * 5, 0.5, z, 2, 0.3, 1.8))
          }
        }
        for (const side of [-1, 1]) {
          meshes.push(block('garden hedge', '#3f7a33', side * 7.4, 0.6, mid, 1, 1.2, length))
          for (let z = p.z0 + 2; z < p.z1; z += 6) {
            meshes.push(block('garden tree trunk', '#6b4520', side * 6.2, 0.9, z, 0.5, 1.8, 0.5))
            meshes.push(block('garden tree top', '#3f8a35', side * 6.2, 2.4, z, 2.2, 1.8, 2.2))
          }
        }
        gate(meshes, p.z1 - 0.4, 3.2)
      } else if (p.kind === 'street') {
        meshes.push(block('street road', '#4a4f55', 0, 0, mid, p.width, 0.2, length))
        for (const side of [-1, 1]) {
          meshes.push(block('street walk', '#b9b3a6', side * (p.width / 2 + 0.9), 0.06, mid, 1.8, 0.3, length))
          meshes.push(block('street curb', '#8f8a7e', side * (p.width / 2 + 0.05), 0.1, mid, 0.2, 0.24, length))
        }
        for (let z = p.z0 + 2; z < p.z1 - 1; z += 5) {
          meshes.push(block('street dash', '#e8d27a', 0, 0.12, z, 0.25, 0.05, 2.2))
        }
        for (let z = p.z0 + 4; z < p.z1; z += 12) {
          const side = Math.round(z) % 2 === 0 ? 1 : -1
          meshes.push(block('lamp pole', '#3b3f45', side * (p.width / 2 + 0.6), 2.2, z, 0.18, 4.4, 0.18))
          meshes.push(block('lamp head', '#ffe9a3', side * (p.width / 2 + 0.6), 4.5, z, 0.7, 0.3, 0.7))
        }
        const facades = ['#d9b48a', '#c98f6a', '#a9b8c9']
        for (let z = p.z0 + 6; z < p.z1 - 4; z += 14) {
          for (const side of [-1, 1]) {
            const height = 6 + ((p.index * 7 + Math.round(z)) % 5)
            meshes.push(block('house', facades[Math.abs(Math.round(z)) % 3], side * (p.width / 2 + 5.5), height / 2, z, 5, height, 8))
            meshes.push(block('house roof', '#8a4a3a', side * (p.width / 2 + 5.5), height + 0.4, z, 5.6, 0.8, 8.6))
            for (let floor = 1; floor < height / 2; floor++) {
              meshes.push(block('house window', '#d8ecf2', side * (p.width / 2 + 2.9), floor * 2, z, 0.1, 0.9, 1.4))
            }
          }
        }
      } else {
        meshes.push(block('bridge water', '#3f7fb5', 0, -1.4, mid, 90, 0.4, length + 14))
        meshes.push(block('bridge deck', '#8a5a2b', 0, 0, mid, p.width, 0.3, length))
        for (let z = p.z0 + 1; z < p.z1; z += 2.5) {
          meshes.push(block('bridge plank', '#9a6a37', 0, 0.16, z, p.width, 0.08, 2.2))
        }
        for (const side of [-1, 1]) {
          meshes.push(block('bridge rail', '#6b4520', side * (p.width / 2), 0.95, mid, 0.15, 0.15, length))
          for (let z = p.z0 + 1; z < p.z1; z += 3) {
            meshes.push(block('bridge post', '#6b4520', side * (p.width / 2), 0.6, z, 0.15, 1.2, 0.15))
          }
        }
      }
      // A gate marks every new level.
      const firstLevel = Math.ceil((p.z0 + 0.001) / streetRunLevelLength)
      const lastLevel = Math.floor(p.z1 / streetRunLevelLength)
      for (let levelIndex = firstLevel; levelIndex <= lastLevel; levelIndex++) {
        gate(meshes, levelIndex * streetRunLevelLength, p.width / 2 + 0.6)
      }
      return meshes
    }

    function ensureBuilt(upTo: number, behind: number) {
      while (pieceAt(nextPiece).z0 < upTo) {
        built.set(nextPiece, buildPiece(pieceAt(nextPiece)))
        nextPiece += 1
      }
      for (const [index, meshes] of built) {
        if (pieceAt(index).z1 < behind) {
          for (const mesh of meshes) mesh.dispose()
          built.delete(index)
        }
      }
    }
    ensureBuilt(120, -40)

    let distance = 0
    let lane = 0
    let last = performance.now()
    let hudAt = 0

    engine.runRenderLoop(() => {
      const now = performance.now()
      const dt = Math.min(0.05, Math.max(0.001, (now - last) / 1000))
      last = now
      if (runningRef.current) {
        distance += runSpeed(distance) * dt
        const piece = pieceAt(pieceIndexAt(distance + 2))
        lane += steerRef.current * 7 * dt
        lane = Math.max(-laneLimit(piece), Math.min(laneLimit(piece), lane))
        if (now - hudAt > 120) {
          hudAt = now
          const progress = levelProgress(distance)
          setDistance(Math.round(distance))
          setLevel(progress.level)
          setFraction(progress.fraction)
        }
      }
      van.position.set(lane, 0, 2 + distance)
      grass.position.z = distance
      ensureBuilt(distance + 100, distance - 40)
      camera.position.set(lane, 5.2, distance - 7)
      camera.setTarget(new Vector3(lane, 1.1, distance + 8))
      scene.render()
    })

    const onKeyDown = (event: KeyboardEvent) => {
      const steer = steerKeys[event.code]
      if (steer !== undefined) {
        steerRef.current = steer
        event.preventDefault()
      } else if (event.code === 'KeyR') {
        setRestartKey((value) => value + 1)
      }
    }
    const onKeyUp = (event: KeyboardEvent) => {
      if (steerKeys[event.code] !== undefined) steerRef.current = 0
    }
    const onPointer = (event: PointerEvent) => {
      const rect = canvas.getBoundingClientRect()
      const x = (event.clientX - rect.left) / rect.width
      steerRef.current = x < 0.35 ? -1 : x > 0.65 ? 1 : 0
    }
    const onPointerUp = () => { steerRef.current = 0 }
    const onResize = () => engine.resize()
    window.addEventListener('keydown', onKeyDown)
    window.addEventListener('keyup', onKeyUp)
    canvas.addEventListener('pointerdown', onPointer)
    canvas.addEventListener('pointermove', onPointer)
    canvas.addEventListener('pointerup', onPointerUp)
    canvas.addEventListener('pointercancel', onPointerUp)
    window.addEventListener('resize', onResize)

    return () => {
      engine.stopRenderLoop()
      window.removeEventListener('keydown', onKeyDown)
      window.removeEventListener('keyup', onKeyUp)
      canvas.removeEventListener('pointerdown', onPointer)
      canvas.removeEventListener('pointermove', onPointer)
      canvas.removeEventListener('pointerup', onPointerUp)
      canvas.removeEventListener('pointercancel', onPointerUp)
      window.removeEventListener('resize', onResize)
      scene.dispose()
      engine.dispose()
    }
  }, [restartKey])

  return (
    <div className="street-run" ref={wrapRef}>
      <canvas ref={canvasRef} className="street-run-canvas" />
      <div className="street-run-hud">
        <button type="button" className="street-run-icon" aria-label="Cài đặt" onClick={() => setSettingsOpen((open) => !open)}>⚙</button>
        <div className="street-run-level" role="status" aria-live="polite">
          <div className="street-run-bar"><span style={{ width: `${Math.round(fraction * 100)}%` }} /></div>
          <span>Level {level}</span>
        </div>
        <div className="street-run-corner">
          <button type="button" className="street-run-icon" aria-label="Toàn màn hình" onClick={() => { void wrapRef.current?.requestFullscreen?.() }}>⛶</button>
          <button type="button" className="street-run-icon" aria-label="Chơi lại" onClick={() => setRestartKey((value) => value + 1)}>R</button>
        </div>
      </div>
      {countdown > 0 && <div className="street-run-countdown" role="status" aria-live="assertive">{countdown}</div>}
      {settingsOpen && (
        <div className="street-run-settings" role="dialog" aria-label="Cài đặt đường phố">
          <strong>Đường phố mới</strong>
          <p>Chạy từ vườn ra phố, qua cầu. Đường tự dựng tiếp khi bạn đi.</p>
          <p>Đã đi {distance} m · Level {level}</p>
          <button type="button" className="primary" onClick={() => { setSettingsOpen(false); onClose() }}>Thoát về thành phố</button>
        </div>
      )}
      <div className="street-run-hint">◀ ▶ hoặc A/D để lái · R chơi lại</div>
    </div>
  )
}
