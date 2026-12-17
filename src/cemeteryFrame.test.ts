import { describe, expect, it, vi } from 'vitest'
import { NullEngine } from '@babylonjs/core/Engines/nullEngine'
import { Scene } from '@babylonjs/core/scene'
import { makeCity } from './city'
import { makeGeometry } from './geometry'
import { cityStops } from './walkmap'
import { cemeteryNightGraves } from './cemeteryNight'

function stubOffscreenCanvas() {
  vi.stubGlobal('OffscreenCanvas', class {
    getContext() {
      return {
        fillRect() {}, clearRect() {}, beginPath() {}, arc() {}, stroke() {}, fill() {}, fillText() {},
        moveTo() {}, lineTo() {}, bezierCurveTo() {}, ellipse() {}, closePath() {},
        measureText: () => ({ width: 100 }), createRadialGradient: () => ({ addColorStop() {} }),
        createLinearGradient: () => ({ addColorStop() {} }),
      }
    }
  })
}

describe('cemetery frame update', () => {
  it('never throws wherever the walker is, with the night off or on', () => {
    stubOffscreenCanvas()
    const scene = new Scene(new NullEngine())
    scene.useRightHandedSystem = true
    const geometry = makeGeometry(scene)
    const material = geometry.paint('test', '#ffffff')
    const city = makeCity(scene, geometry, (color, x, y, z, w, h, d, into) => {
      const mesh = geometry.box(color, x, y, z, w, h, d, material)
      into?.push(mesh)
      return mesh
    })
    const spots = [
      cityStops['am-thuc'], cityStops.cho, cityStops.race, cityStops.pho, cityStops.grocery,
      { x: -140, z: -8 }, { x: -140, z: -22 }, cemeteryNightGraves[0], cemeteryNightGraves[1], cemeteryNightGraves[2],
      { x: 0, z: 0 },
    ]
    let now = 1000
    for (const night of [false, true]) {
      city.setCemeteryNight({ ember: 0.8, hurt: 1, steps: [0, 1, 2, 3, 0, 0], active: night, charm: true, phase: night ? 'night' : 'idle', wrongSeq: night ? 1 : 0, wrongGrave: night ? 2 : -1 })
      city.setCemeteryIncense(night ? 128 : 0)
      for (const spot of spots) {
        for (let frame = 0; frame < 20; frame++) {
          now += 33
          expect(() => city.animateCemetery(now, spot.x, spot.z, false), `${night} ${spot.x},${spot.z}`).not.toThrow()
        }
      }
    }
    for (const phase of ['won', 'lost', 'left']) {
      city.setCemeteryNight({ ember: 0, hurt: 3, steps: [3, 3, 3, 3, 3, 3], active: false, charm: false, phase, wrongSeq: 1, wrongGrave: -1 })
      for (let frame = 0; frame < 30; frame++) {
        now += 100
        expect(() => city.animateCemetery(now, -140, -25, false), phase).not.toThrow()
      }
    }
    scene.dispose()
  }, 90000)
})
