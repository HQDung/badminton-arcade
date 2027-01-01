// @vitest-environment happy-dom
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import { expect, it, vi } from 'vitest'
import { copyFor } from '../../../i18n'
import { createManualDriftState, stepManualDrift, stepFreeDrive } from '../gameplay/raceTuning'
import { isInRumbleZone } from '../gameplay/raceRules'
import { streetHalfWidth } from '../track/grandPrix'
import { RacePad } from './RacePad'

it.each([true, false])('keeps gas and steering independent, steering first: %s', async steeringFirst => {
  const host = document.createElement('div')
  document.body.append(host)
  const root = createRoot(host)
  const drive = vi.fn(), drift = vi.fn(), cancel = vi.fn()
  const button = (key: string) => host.querySelector<HTMLButtonElement>(`[data-race-key="${key}"]`)!
  const fire = async (key: string, type: string, id: number) => {
    await act(async () => {
      button(key).dispatchEvent(new PointerEvent(type, {
        pointerId: id, isPrimary: id === 1, pointerType: 'touch', bubbles: true,
      }))
    })
  }
  const hit = vi.spyOn(document, 'elementFromPoint')
  const env = globalThis as typeof globalThis & { IS_REACT_ACT_ENVIRONMENT?: boolean }
  const old = env.IS_REACT_ACT_ENVIRONMENT
  env.IS_REACT_ACT_ENVIRONMENT = true
  try {
    await act(async () => root.render(<RacePad text={copyFor.en} tier={0} onDrive={drive} onDrift={drift} onDriftCancel={cancel} />))
    const left = steeringFirst ? 1 : 2
    const gas = 3 - left
    await fire(steeringFirst ? 'left' : 'gas', 'pointerdown', 1)
    await fire(steeringFirst ? 'gas' : 'left', 'pointerdown', 2)
    expect(drive).toHaveBeenLastCalledWith(-1, 1, 0)
    hit.mockReturnValue(button('drift'))
    await fire('gas', 'pointermove', gas)
    expect(drift).toHaveBeenCalledWith(true)
    const slide = createManualDriftState()
    const car = { speed: 8, velS: 8, velLat: 0, total: 0, lat: 0, heading: 0, yawRate: 0 }
    function frame() {
      const [x, throttle, brake] = drive.mock.lastCall!
      const steer = -x
      const dt = 1 / 60
      const result = stepManualDrift(slide, {
        driftHeld: drift.mock.lastCall![0], steer, speed: car.speed, dt,
        onEdge: isInRumbleZone(car.lat), hitRock: false,
      })
      stepFreeDrive(car, { dt, steer, throttle, brake, halfWidth: streetHalfWidth, maxSpeed: 9,
        trackTurn: 0, driftActive: slide.active, driftSign: slide.sign })
      return result
    }
    for (let i = 0; i < 8; ++i) frame()
    await fire('left', 'pointerup', left)
    expect(drive).toHaveBeenLastCalledWith(0, 1, 0)
    expect(drift).toHaveBeenCalledTimes(1)
    expect(cancel).not.toHaveBeenCalled()
    for (let i = 0; i < 75; ++i) frame()
    expect(slide.level).toBe(2)
    expect(car.speed).toBeGreaterThan(8)
    hit.mockReturnValue(button('gas'))
    await fire('gas', 'pointermove', gas)
    expect(drift).toHaveBeenLastCalledWith(false)
    expect(frame().boostMs).toBe(1500)
    expect(frame().boostMs).toBe(0)
    expect(drive).toHaveBeenLastCalledWith(0, 1, 0)
    await fire('gas', 'pointerup', gas)
    await fire('right', 'pointerdown', left)
    await fire('drift', 'pointerdown', gas)
    expect(drive).toHaveBeenLastCalledWith(1, 0, 0)
    await fire('drift', 'pointercancel', gas)
    await fire('drift', 'lostpointercapture', gas)
    expect(cancel).toHaveBeenCalledTimes(1)
    expect(drive).toHaveBeenLastCalledWith(1, 0, 0)
    await fire('brake', 'pointerdown', gas)
    expect(drive).toHaveBeenLastCalledWith(1, 0, 1)
    await act(async () => { window.dispatchEvent(new Event('blur')) })
    expect(drive).toHaveBeenLastCalledWith(0, 0, 0)
  } finally {
    await act(async () => root.unmount())
    host.remove()
    hit.mockRestore()
    env.IS_REACT_ACT_ENVIRONMENT = old
  }
})
