export const gripSettingKey = 'badminton-arcade.grip'
export const legacyGripQuestKey = 'badminton-arcade.grip-quest'
export const lilacGrip = '#d899ff'

export type Grip = 'original' | 'lilac'

export function readGrip(saved: string | null, legacy: string | null): Grip {
  if (saved === 'original' || saved === 'lilac') return saved
  if (legacy) {
    try {
      if (JSON.parse(legacy)?.status === 'equipped') return 'lilac'
    } catch {
      // Ignore unreadable legacy settings.
    }
  }
  return 'original'
}

export type TrailPalette = { rim: [number, number, number]; core: [number, number, number] }

// Pure mapping from equipped grip hex color to custom shuttle trail RGB palette (0..1).
// Returns undefined when default grip is equipped so classic amber/gold trail is preserved.
export function trailPaletteForGrip(hex?: string): TrailPalette | undefined {
  if (!hex) return undefined
  const clean = hex.replace('#', '')
  if (clean.length !== 6) return undefined
  const value = Number.parseInt(clean, 16)
  if (Number.isNaN(value)) return undefined
  const r = ((value >> 16) & 255) / 255
  const g = ((value >> 8) & 255) / 255
  const b = (value & 255) / 255
  return {
    rim: [r * 0.92, g * 0.72, Math.min(1, b * 1.05)],
    core: [Math.min(1, r * 0.6 + 0.4), Math.min(1, g * 0.6 + 0.4), Math.min(1, b * 0.6 + 0.4)],
  }
}
