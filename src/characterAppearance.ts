import { actIds, type ActId } from './games/circus/save/circusSave.ts'

export const appearanceKey = 'badminton-arcade.character.v1'

export const styles = {
  eyes: ['Original', 'Classic', 'Bright', 'Wide', 'Sleepy', 'Wink', 'Happy'],
  mouth: ['Original', 'Smile', 'Neutral', 'Grin', 'Open', 'Smirk'],
  eyebrows: ['Original', 'Straight', 'Arched', 'Angled', 'Soft'],
  hair: ['Original', 'Bald', 'Short', 'Side Part', 'Spiky', 'Undercut', 'Short Curly', 'Bob', 'Long', 'Long Straight', 'Braids', 'Pigtails', 'Long Curly', 'Ponytail', 'Bun'],
  top: ['Original', 'Plain Tee', 'Striped Tee', 'Polo', 'Long Sleeve', 'Hoodie', 'Jacket', 'Badminton Jersey', 'Tank', 'Varsity Jacket', 'Wrap Top', 'Blouse', 'Crop Top', 'T-Shirt', 'Cardigan', 'Sportswear', 'Puff Sleeve', 'Off Shoulder', 'Camisole', 'Sailor Blouse', 'Bow Blouse', 'Cropped Cardigan', 'Peplum Top', 'Halter Top', 'Cute Sweater'],
  bottom: ['Original', 'Jeans', 'Trousers', 'Sports Shorts', 'Long Shorts', 'Skirt', 'Cargo Pants', 'Flared Trousers', 'Leggings'],
  shoes: ['Original', 'Sneakers', 'Sports Shoes', 'Casual Shoes', 'Sandals', 'High Tops', 'Strap Flats', 'Boots', 'Heels'],
  dress: ['None', 'Casual Dress', 'Summer Dress', 'Elegant Dress', 'Sports Dress'],
  eyewear: ['None', 'Glasses', 'Sunglasses'],
  headwear: ['None', 'Original', 'Cap', 'Sports Headband', 'Headphones'],
  hairAccessory: ['None', 'Ribbon', 'Hair Clip', 'Earrings'],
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
export const genders = ['Male', 'Female'] as const
export type Gender = Lowercase<typeof genders[number]>
/** `classic` is the club player's own body, `tall` a tall and big one. */
export const builds = ['classic', 'tall'] as const
export type Build = typeof builds[number]
const clothingFields = ['top', 'bottom', 'shoes'] as const
const clothingGender: Partial<Record<string, Gender>> = {
  bald: 'male', short: 'male', 'side-part': 'male', spiky: 'male', undercut: 'male', 'short-curly': 'male',
  bob: 'female', long: 'female', 'long-straight': 'female', braids: 'female', pigtails: 'female', 'long-curly': 'female', ponytail: 'female', bun: 'female',
  'striped-tee': 'male', polo: 'male', 'long-sleeve': 'male', jacket: 'male', tank: 'male',
  'varsity-jacket': 'male', 't-shirt': 'male', 'wrap-top': 'female',
  blouse: 'female', 'crop-top': 'female', cardigan: 'female', sportswear: 'female', leggings: 'female',
  'puff-sleeve': 'female', 'off-shoulder': 'female', camisole: 'female', 'sailor-blouse': 'female', 'bow-blouse': 'female',
  'cropped-cardigan': 'female', 'peplum-top': 'female', 'halter-top': 'female', 'cute-sweater': 'female',
  'cargo-pants': 'male', skirt: 'female', 'flared-trousers': 'female',
'high-tops': 'male', 'strap-flats': 'female', boots: 'female', heels: 'female',
}
const genderOutfits = {
  male: { top: 'varsity-jacket', bottom: 'cargo-pants', shoes: 'high-tops' },
  female: { top: 'badminton-jersey', bottom: 'skirt', shoes: 'strap-flats' },
}

const hiddenStyles: Partial<Record<StyleField, readonly string[]>> = {
  top: ['wrap-top', 'cardigan', 'sportswear', 'sailor-blouse', 'halter-top'],
}

function allowsStyle(id: string, gender: Gender) {
  return !clothingGender[id] || clothingGender[id] === gender
}

export function compatibleHair(id: unknown, gender: Gender): string {
  const migrated = id === 'curly' ? (gender === 'male' ? 'short-curly' : 'long-curly') : id
  return typeof migrated === 'string' && styleIds.hair?.includes(migrated) && allowsStyle(migrated, gender)
    ? migrated : gender === 'female' ? 'bob' : 'short'
}

export function allowsHairAccessory(id: string, options: { gender: Gender; hair: string; headwear: string }) {
  if (id === 'none') return true
  if (options.gender !== 'female') return false
  if ((id === 'ribbon' || id === 'hair-clip') && (options.hair === 'bald' || options.headwear !== 'none')) return false
  if (id === 'earrings' && options.headwear === 'headphones') return false
  return id === 'ribbon' || id === 'hair-clip' || id === 'earrings'
}

export function clearIncompatibleHairAccessory(appearance: Appearance): Appearance {
  return allowsHairAccessory(appearance.hairAccessory, appearance) ? appearance : { ...appearance, hairAccessory: 'none' }
}

export function selectClothingStyle(appearance: Appearance, field: 'top' | 'bottom', value: string): Appearance {
  appearance = changed(appearance, field)
  return { ...appearance, original: false, [field]: value, dress: 'none' }
}

export function availableStyles(field: StyleField, gender: Gender): readonly string[] {
  return styles[field].filter(label => {
    const id = styleId(label)
    return allowsStyle(id, gender) && !hiddenStyles[field]?.includes(id) && (field !== 'dress' || gender === 'female')
  })
}

export function changeGender(appearance: Appearance, gender: Gender): Appearance {
  if (appearance.gender === gender) return appearance
  // The face of the club player stays; only clothes and hair that do not fit are changed.
  const next = { ...customLook(appearance), gender }
  for (const field of clothingFields) {
    if (appearance.original || !allowsStyle(next[field], gender)) next[field] = genderOutfits[gender][field]
  }
  next.hair = compatibleHair(appearance.original ? undefined : next.hair, gender)
  if (gender === 'male') next.dress = 'none'
  return clearIncompatibleHairAccessory(next)
}
type Swatch = typeof palettes[keyof typeof palettes][number][1]
export type ColorField = 'skin' | 'hairColor' | 'eyeColor' | 'topColor' | 'trimColor' | 'bottomColor' | 'shoeColor' | 'dressColor' | 'dressTrimColor'
export type ToggleField = 'freckles' | 'moustache' | 'beard' | 'backpack'

export type HarryFinish = 'bright' | 'muted'
export const harryFinishes: readonly HarryFinish[] = ['bright', 'muted']
/** The slide of the pistol, as it is painted. */
export const harryFinishColor: Record<HarryFinish, string> = { bright: '#d5dbe1', muted: '#8f969d' }

export type Appearance = Readonly<{ version: 1; original: boolean; gender: Gender; build: Build } &
  Record<StyleField, string> & Record<ColorField, Swatch> & Record<ToggleField, boolean> & {
    /** Clothes of a circus act, worn over the chosen ones. */
    costume?: ActId
    /** A Character Studio sample standing in front of the club look underneath. */
    character?: 'goku' | 'harry'
    /** Pistol finish for the Harry sample; bright silver/black by default. */
    harryFinish?: HarryFinish
  }>

export const colorPalettes = {
  skin: palettes.skin, hairColor: palettes.hairColor, eyeColor: palettes.eyeColor,
  topColor: palettes.clothing, trimColor: palettes.clothing,
  dressColor: palettes.clothing, dressTrimColor: palettes.clothing,
  bottomColor: palettes.clothing, shoeColor: palettes.clothing,
} as const

export const defaults: Appearance = Object.freeze({
  version: 1, original: true, gender: 'male', build: 'classic', eyes: 'classic', mouth: 'smile', eyebrows: 'straight',
  hair: 'short', top: 'badminton-jersey', bottom: 'sports-shorts', shoes: 'sneakers',
  eyewear: 'none', headwear: 'none', dress: 'none', hairAccessory: 'none', skin: '#cb8a5b', hairColor: '#231d29', eyeColor: '#36252d',
  topColor: '#507d75', trimColor: '#e7a94e', dressColor: '#c45054', dressTrimColor: '#e7a94e', bottomColor: '#212b45', shoeColor: '#eee3cd',
  freckles: false, moustache: false, beard: false, backpack: false,
})

/** The club player as separate choices: each `original` piece is its own, so changing one thing leaves the rest. */
export const clubLook = {
  eyes: 'original', mouth: 'original', eyebrows: 'original', hair: 'original', top: 'original', bottom: 'original', shoes: 'original', headwear: 'original',
  skin: '#f8bc95', hairColor: '#674137', eyeColor: '#36252d', topColor: '#507d75', trimColor: '#c45054', bottomColor: '#212b45', shoeColor: '#eee3cd',
} as const
export const customLook = (appearance: Appearance): Appearance => appearance.original ? { ...appearance, ...clubLook, original: false } : appearance

/** The nearest wardrobe pieces, for a body that has none of the club player's own. */
export function plainLook(a: Appearance): Appearance {
  const plain = { eyes: 'classic', mouth: 'open', eyebrows: 'straight', hair: 'short', top: 'plain-tee', bottom: 'trousers', shoes: 'sneakers', headwear: 'sports-headband' } as const
  const next = { ...a }
  for (const field of Object.keys(plain) as (keyof typeof plain)[]) if (next[field] === 'original') next[field] = plain[field]
  return next
}

/** Still in the club shirt: races keep their own colour for it. */
export const wearsClubShirt = (a: Appearance) => a.original || (a.dress === 'none' && a.top === 'original' && a.topColor === clubLook.topColor)

const worn: ReadonlySet<string> = new Set(['top', 'bottom', 'shoes', 'dress', 'headwear', 'hairAccessory', 'backpack', 'topColor', 'trimColor', 'bottomColor', 'shoeColor', 'dressColor', 'dressTrimColor'])
/** Puts a costume on, or takes it off again. */
export function wearCostume(appearance: Appearance, costume: ActId | null): Appearance {
  const { costume: _, ...plain } = customLook(appearance)
  return costume ? { ...plain, costume } : plain
}
/** Choosing any piece of clothing takes the costume off; a new face or haircut does not. */
export const changed = (appearance: Appearance, field: keyof Appearance): Appearance => appearance.costume && worn.has(field) ? wearCostume(appearance, null) : appearance

export const detailFields = ['freckles', 'moustache', 'beard', 'backpack'] as const
const styleFields = Object.keys(styles) as StyleField[]
const colorFields = Object.keys(colorPalettes) as ColorField[]
const styleIds = Object.fromEntries(styleFields.map(field => [field, styles[field].map(styleId)])) as Record<StyleField, string[]>

export function normalizeAppearance(value: unknown): Appearance {
  if (!value || typeof value !== 'object' || !('version' in value) || value.version !== 1 || !('original' in value)) return defaults

  const record = value as Record<string, unknown>
  const character = record.character === 'goku' || record.character === 'harry' ? record.character : undefined
  const harryFinish: HarryFinish | undefined = character === 'harry'
    ? (record.harryFinish === 'muted' ? 'muted' : 'bright') : undefined
  // The club player keeps its own clothes and may still be tall.
  if (record.original !== false) {
    if (character) return { ...defaults, ...(record.build === 'tall' ? { build: 'tall' as const } : {}), character, ...(harryFinish ? { harryFinish } : {}) }
    return record.original === true && record.build === 'tall' ? { ...defaults, build: 'tall' } : defaults
  }
  // Older looks could use the skirt without a gender field.
  const gender: Gender = record.gender === 'female' || (record.gender === undefined && record.bottom === 'skirt')
    ? 'female' : 'male'
  const clean = { ...defaults, original: false, gender, build: record.build === 'tall' ? 'tall' as const : 'classic' as const }
  for (const field of styleFields) {
    const id = field === 'hair' ? compatibleHair(record[field], gender) : record[field]
    if (typeof id === 'string' && styleIds[field].includes(id) && (field !== 'dress' || gender === 'female')) clean[field] = id
  }
  for (const field of clothingFields) {
    if (!allowsStyle(clean[field], gender)) clean[field] = genderOutfits[gender][field]
  }

  if (gender === 'male') clean.dress = 'none'
  for (const field of colorFields) {
    const value = record[field]
    const hex = typeof value === 'string' && value.length === 7 ? value.toLowerCase() : ''
    clean[field] = colorPalettes[field].find(([, color]) => color === hex)?.[1] ?? defaults[field]
  }
  Object.assign(clean, clearIncompatibleHairAccessory(clean))
  for (const field of detailFields) clean[field] = record[field] === true
  const costume = actIds.find((id) => id === record.costume)
  const result: Appearance = costume ? { ...clean, costume } : clean
  return character ? { ...result, character, ...(harryFinish ? { harryFinish } : {}) } : result
}

export function readAppearance(raw: string | null): Appearance {
  if (!raw || raw.length > 1024) return defaults
  try { return normalizeAppearance(JSON.parse(raw)) } catch { return defaults }
}

export function randomAppearance(random = Math.random, gender = defaults.gender, build = defaults.build): Appearance {
  const next = { ...defaults, original: false, gender, build }
  for (const field of styleFields) {
    const ids = availableStyles(field, gender).map(styleId)
    next[field] = ids.length ? ids[Math.floor(random() * ids.length)] : defaults[field]
  }
  for (const field of colorFields) {
    const palette = colorPalettes[field]
    next[field] = palette[Math.floor(random() * palette.length)][1]
  }
  Object.assign(next, clearIncompatibleHairAccessory(next))
  for (const field of detailFields) next[field] = random() < 0.26
  return next
}

// Existing presence messages carry this bounded, optional field. Null restores the original.
export function encodeAppearance(appearance: Appearance): string | null {
  return !appearance.character && appearance.original && appearance.build === 'classic' ? null : JSON.stringify(appearance)
}

export const legacyGokuCharacterKey = 'badminton-arcade.goku-character'

/** Moves the old Play as Goku switch into the saved look once. */
export function migrateLegacyGoku(rawAppearance: string | null, legacy: string | null) {
  const appearance = readAppearance(rawAppearance)
  if (legacy === null) return { appearance, save: false, clearLegacy: false }
  if (legacy === '1' && appearance.character !== 'goku')
    return { appearance: { ...appearance, character: 'goku' as const }, save: true, clearLegacy: true }
  return { appearance, save: false, clearLegacy: true }
}

export function normalizePresenceLook(value: unknown): string | null | undefined {
  if (value === undefined) return undefined
  return typeof value === 'string' ? encodeAppearance(readAppearance(value)) : null
}
