// The sheet `src/assets/studio/styles.webp`: every style of the character settings, worn by the game's own character.
// Not part of the game: see README.md in this folder.
import { Camera } from '@babylonjs/core/Cameras/camera'
import { FreeCamera } from '@babylonjs/core/Cameras/freeCamera'
import { Engine } from '@babylonjs/core/Engines/engine'
import { HemisphericLight } from '@babylonjs/core/Lights/hemisphericLight'
import { Color4 } from '@babylonjs/core/Maths/math.color'
import { Vector3 } from '@babylonjs/core/Maths/math.vector'
import { TransformNode } from '@babylonjs/core/Meshes/transformNode'
import { Scene } from '@babylonjs/core/scene'
import { makeAthlete } from '../../src/athlete'
import { availableStyles, changeGender, customLook, defaults, plainLook, normalizeAppearance, styleId, styles, type Appearance, type StyleField } from '../../src/characterAppearance'
import { styleCell, styleColumns, styleOrder } from '../../src/characterThumbnails'
import { flatWorld } from '../../src/flatTone'
import { makeGeometry } from '../../src/geometry'
import { loadTun } from '../../src/tunModel'

const sharp = 4, size = styleCell * sharp
const canvas = document.querySelector('canvas')!
canvas.width = canvas.height = size
const engine = new Engine(canvas, true, { preserveDrawingBuffer: true, premultipliedAlpha: false })
flatWorld()
const scene = new Scene(engine)
scene.useRightHandedSystem = true
scene.clearColor = new Color4(0, 0, 0, 0)
new HemisphericLight('sky', new Vector3(0, 1, 0), scene)
const root = new TransformNode('figure', scene), athlete = makeAthlete(scene, makeGeometry(scene), root, true)
athlete.racket.setEnabled(false)
await loadTun(scene, athlete, () => {})
const eye = new FreeCamera('eye', new Vector3(0, 1, -10), scene)
eye.mode = Camera.ORTHOGRAPHIC_CAMERA
eye.minZ = 0.1

/** What each kind of style looks at: the height of the middle, how much is seen, the turn, how far the eye is raised, and a shift. */
const views: Record<StyleField, readonly [y: number, tall: number, turn: number, up: number, x?: number]> = {
  eyes: [1.19, 0.37, 0, 0], mouth: [1.065, 0.28, 0, 0], eyebrows: [1.225, 0.35, 0, 0],
  hair: [1.22, 0.9, 0.5, 1.4], top: [0.72, 0.62, 0.35, 0.8], bottom: [0.31, 0.68, 0.4, 0.8], shoes: [0.12, 0.38, 1.0, 2.6, -0.06],
  dress: [0.58, 0.88, 0.35, 0.8], eyewear: [1.18, 0.6, 0.35, 0.4], headwear: [1.26, 0.84, 0.5, 0.8], hairAccessory: [1.2, 0.84, -0.7, 0.8],
}
// Clear colours that read on the dark panel.
const colors: Partial<Appearance> = { skin: '#f8bc95', hairColor: '#674137', topColor: '#e7a94e', trimColor: '#eee3cd', bottomColor: '#436ea1', shoeColor: '#eee3cd', dressColor: '#c45054', dressTrimColor: '#eee3cd' }

const sheet = document.createElement('canvas')
sheet.width = styleCell * styleColumns
sheet.height = styleCell * Math.ceil(styleOrder.length / styleColumns)
const pen = sheet.getContext('2d')!
pen.imageSmoothingQuality = 'high'
for (const [i, [field, id]] of styleOrder.entries()) {
  const male = (availableStyles(field, 'male') as readonly string[]).some((name) => styleId(name) === id)
  const girl = !male || field === 'dress' || field === 'hairAccessory'
  const look = normalizeAppearance({
    // The club player's own pieces are pictured in its own colours.
    ...(id === 'original' ? customLook(defaults) : { ...plainLook(changeGender(defaults, girl ? 'female' : 'male')), ...colors, headwear: 'none' }), original: false, dress: 'none',
    ...(field === 'shoes' && { bottom: girl ? 'skirt' : 'sports-shorts' }), ...(['eyes', 'eyebrows', 'mouth'].includes(field) && { hair: 'undercut' }),
    ...(field === 'hairAccessory' && { hair: 'bob' }), [field]: id,
  })
  athlete.setAppearance(look)
  athlete.walk(0, false)
  // What sits behind the head is seen from behind.
  const back = ['ribbon', 'ponytail', 'bun'].includes(id) ? Math.PI - 0.9 : views[field][2], [y, tall, , up, x = 0] = views[field]
  root.rotation.y = back
  root.position.set(-Math.sin(back) * athlete.baseZ, 0, -Math.cos(back) * athlete.baseZ)
  for (const mesh of scene.meshes) if (/shadow/.test(mesh.name)) mesh.setEnabled(false)
  eye.position.set(x, y + up, -10)
  eye.setTarget(new Vector3(x, y, 0))
  eye.orthoTop = eye.orthoRight = tall / 2
  eye.orthoBottom = eye.orthoLeft = -tall / 2
  await scene.whenReadyAsync()
  scene.render()
  scene.render()
  pen.drawImage(canvas, i % styleColumns * styleCell, Math.floor(i / styleColumns) * styleCell, styleCell, styleCell)
}
if (styleOrder.length !== Object.values(styles).flat().length) throw new Error('A style has no picture')
const link = document.createElement('a')
link.href = sheet.toDataURL('image/webp', 0.8)
link.download = 'styles.webp'
link.append(sheet)
document.body.append(link)
document.body.dataset.done = 'yes'
