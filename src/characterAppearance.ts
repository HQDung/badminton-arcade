export const appearanceKey = 'badminton-arcade.character.v1'

export const styles = {
  eyes: ['Classic', 'Bright', 'Wide', 'Sleepy', 'Wink', 'Happy'],
  mouth: ['Smile', 'Neutral', 'Grin', 'Open', 'Smirk'],
  eyebrows: ['Straight', 'Arched', 'Angled', 'Soft'],
  hair: ['Bald', 'Short', 'Side Part', 'Spiky', 'Undercut', 'Curly', 'Bob', 'Long', 'Ponytail', 'Bun'],
  top: ['Plain Tee', 'Striped Tee', 'Polo', 'Long Sleeve', 'Hoodie', 'Jacket', 'Badminton Jersey', 'Tank'],
  bottom: ['Jeans', 'Trousers', 'Sports Shorts', 'Long Shorts', 'Skirt'],
  shoes: ['Sneakers', 'Sports Shoes', 'Casual Shoes', 'Sandals'],
  eyewear: ['None', 'Glasses', 'Sunglasses'],
  headwear: ['None', 'Cap', 'Sports Headband', 'Headphones'],
} as const

export const palettes = {
  skin: [
    ['Porcelain', '#ffdec4'], ['Peach', '#f8bc95'], ['Warm beige', '#e4a67c'], ['Golden tan', '#cb8a5b'],
    ['Copper', '#af704b'], ['Chestnut', '#8b5439'], ['Umber', '#6d402e'], ['Deep umber', '#4f3027'],
  ],
  hairColor: [
    ['Ink', '#231d29'], ['Espresso', '#403033'], ['Chestnut', '#674137'], ['Copper', '#a55239'],
    ['Honey', '#ce9655'], ['Ash blonde', '#e8cf99'], ['Silver', '#b5b9c5'], ['Plum', '#794771'],
  ],
  eyeColor: [
    ['Espresso', '#36252d'], ['Amber', '#936034'], ['Hazel', '#79763f'],
    ['Jade', '#327667'], ['Blue', '#39639b'], ['Lilac', '#7656a0'],
  ],
  clothing: [
    ['Lagoon', '#507d75'], ['Ink', '#212b45'], ['Ivory', '#eee3cd'], ['Coral', '#c45054'],
    ['Goldenrod', '#e7a94e'], ['Violet', '#8467b9'], ['Ocean', '#436ea1'], ['Lime', '#a7ba58'],
    ['Stone', '#84828c'], ['Cocoa', '#79584c'],
  ],
} as const

export function styleId(label: string) {
  return label.toLowerCase().replaceAll(' ', '-')
}

export type StyleField = keyof typeof styles
type Swatch = typeof palettes[keyof typeof palettes][number][1]
export type ColorField = 'skin' | 'hairColor' | 'eyeColor' | 'topColor' | 'trimColor' | 'bottomColor' | 'shoeColor'
export type ToggleField = 'freckles' | 'moustache' | 'beard' | 'backpack'

export type Appearance = Readonly<{ version: 1; original: boolean } &
  Record<StyleField, string> & Record<ColorField, Swatch> & Record<ToggleField, boolean>>

export const colorPalettes = {
  skin: palettes.skin, hairColor: palettes.hairColor, eyeColor: palettes.eyeColor,
  topColor: palettes.clothing, trimColor: palettes.clothing,
  bottomColor: palettes.clothing, shoeColor: palettes.clothing,
} as const

export const defaults: Appearance = Object.freeze({
  version: 1, original: true, eyes: 'classic', mouth: 'smile', eyebrows: 'straight',
  hair: 'short', top: 'badminton-jersey', bottom: 'sports-shorts', shoes: 'sneakers',
  eyewear: 'none', headwear: 'none', skin: '#cb8a5b', hairColor: '#231d29', eyeColor: '#36252d',
  topColor: '#507d75', trimColor: '#e7a94e', bottomColor: '#212b45', shoeColor: '#eee3cd',
  freckles: false, moustache: false, beard: false, backpack: false,
})

export const detailFields = ['freckles', 'moustache', 'beard', 'backpack'] as const
const styleFields = Object.keys(styles) as StyleField[]
const colorFields = Object.keys(colorPalettes) as ColorField[]
const styleIds = Object.fromEntries(styleFields.map(field => [field, styles[field].map(styleId)])) as Record<StyleField, string[]>

export function normalizeAppearance(value: unknown): Appearance {
  if (!value || typeof value !== 'object' || !('version' in value) || value.version !== 1 ||
      !('original' in value) || value.original !== false) return defaults

  const record = value as Record<string, unknown>
  const clean = { ...defaults, original: false }
  for (const field of styleFields) {
    const id = record[field]
    if (typeof id === 'string' && styleIds[field].includes(id)) clean[field] = id
  }
  for (const field of colorFields) {
    const value = record[field]
    const hex = typeof value === 'string' && value.length === 7 ? value.toLowerCase() : ''
    clean[field] = colorPalettes[field].find(([, color]) => color === hex)?.[1] ?? defaults[field]
  }
  for (const field of detailFields) clean[field] = record[field] === true
  return clean
}

export function readAppearance(raw: string | null): Appearance {
  if (!raw || raw.length > 1024) return defaults
  try { return normalizeAppearance(JSON.parse(raw)) } catch { return defaults }
}

export function randomAppearance(random = Math.random): Appearance {
  const next = { ...defaults, original: false }
  for (const field of styleFields) next[field] = styleIds[field][Math.floor(random() * styleIds[field].length)]
  for (const field of colorFields) {
    const palette = colorPalettes[field]
    next[field] = palette[Math.floor(random() * palette.length)][1]
  }
  for (const field of detailFields) next[field] = random() < 0.26
  return next
}

// Existing presence messages carry this bounded, optional field. Null restores the original.
export function encodeAppearance(appearance: Appearance): string | null {
  return appearance.original ? null : JSON.stringify(appearance)
}

export function normalizePresenceLook(value: unknown): string | null | undefined {
  if (value === undefined) return undefined
  return typeof value === 'string' ? encodeAppearance(readAppearance(value)) : null
}
