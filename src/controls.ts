export const defaults = {
  City: {
    Forward: 'KeyW',
    Back: 'KeyS',
    Left: 'KeyA',
    Right: 'KeyD',
    Interact: 'KeyE',
    Jump: 'Space',
    Punch: 'KeyJ',
    Slap: 'KeyK',
    Dance: 'KeyB',
    Spin: 'KeyR',
    'Push-up': 'KeyP',
    'Middle finger': 'KeyF',
    Arcade: 'KeyM',
  },
  Race: { Left: 'KeyA', Right: 'KeyD', Boost: 'KeyW' },
  Badminton: { Left: 'ArrowLeft', Right: 'ArrowRight' },
  Skyline: { Drop: 'Space' },
  Board: {
    Up: 'ArrowUp',
    Down: 'ArrowDown',
    Left: 'ArrowLeft',
    Right: 'ArrowRight',
    Place: 'Enter',
    Undo: 'KeyU',
  },
}
export type Mode = keyof typeof defaults
export type Keys = Record<Mode, Record<string, string>>
export function load<T>(key: string, fallback: T): T {
  try {
    return JSON.parse(localStorage.getItem('badminton-arcade.' + key) ?? 'null') ?? fallback
  } catch {
    return fallback
  }
}
export function save(key: string, value: unknown) {
  try {
    localStorage.setItem('badminton-arcade.' + key, JSON.stringify(value))
  } catch {
    /* private browsing */
  }
}
export function allowed(code: string) {
  return /^(Key[A-Z]|Digit[0-9]|Arrow(Left|Right|Up|Down)|Space|Enter)$/.test(code)
}
export function bindings(): Keys {
  const value = load<Keys>('controls.v1', defaults)
  for (const mode of Object.keys(defaults) as Mode[]) {
    const codes = Object.keys(defaults[mode]).map((k) => value[mode]?.[k])
    if (codes.some((c) => typeof c !== 'string' || !allowed(c)) || new Set(codes).size !== codes.length)
      return defaults
  }
  return value
}
export function mapped(keys: Keys, mode: Mode, code: string) {
  const name = Object.keys(defaults[mode]).find((n) => keys[mode][n] === code)
  if (name) return (defaults[mode] as Record<string, string>)[name]
  if ((mode === 'Race' || mode === 'City') && code.startsWith('Arrow')) return code
  return ''
}
