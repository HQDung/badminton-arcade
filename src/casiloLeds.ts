// Blinking LED finishes on Casilô's exterior. The Forma exterior GLB and the
// Babylon fallback both name their LED materials ledGold / ledAmber / ... (the
// fallback adds its `casilo-fallback-` prefix), so one list animates whichever
// model is on screen. No DOM.
import type { Color3 } from '@babylonjs/core/Maths/math.color'
import { casiloLedHex, casiloLedMode, type CasiloLedName } from './casiloLayout'

export type CasiloLedMaterial = { name?: string; emissiveColor: Color3 }

const fallbackPrefix = 'casilo-fallback-'

export class CasiloLeds {
  readonly materials: CasiloLedMaterial[] = []
  readonly modes: number[] = []
  readonly red: number[] = []
  readonly green: number[] = []
  readonly blue: number[] = []
  /** False under reduced motion: every LED rests at full, steady brightness. */
  motion = true
  private readonly seen = new Set<CasiloLedMaterial>()

  // Keep only LED finishes; returns true when a new material joined the list.
  add(material: CasiloLedMaterial | null | undefined): boolean {
    if (!material || this.seen.has(material)) return false
    const raw = material.name ?? ''
    const name = raw.startsWith(fallbackPrefix) ? raw.slice(fallbackPrefix.length) : raw
    const mode = casiloLedMode(name)
    if (mode < 0) return false
    const hex = casiloLedHex[name as CasiloLedName]
    const r = parseInt(hex.slice(1, 3), 16) / 255
    const g = parseInt(hex.slice(3, 5), 16) / 255
    const b = parseInt(hex.slice(5, 7), 16) / 255
    this.seen.add(material)
    this.materials.push(material)
    this.modes.push(mode)
    this.red.push(r)
    this.green.push(g)
    this.blue.push(b)
    material.emissiveColor.set(r, g, b)
    return true
  }

  collect(meshes: readonly { material: unknown }[]): void {
    for (const mesh of meshes) this.add(mesh.material as CasiloLedMaterial | null)
  }
}
