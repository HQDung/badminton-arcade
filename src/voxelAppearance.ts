import type { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial'
import { Mesh } from '@babylonjs/core/Meshes/mesh'
import { TransformNode } from '@babylonjs/core/Meshes/transformNode'
import type { Scene } from '@babylonjs/core/scene'
import { color, type makeGeometry } from './geometry'
import { bendRound } from './softShapes'
import type { Appearance } from './characterAppearance'

type Box = [x: number, y: number, z: number, width: number, height: number, depth: number]
type Geometry = ReturnType<typeof makeGeometry>
type AddBox = (material: StandardMaterial, shape: Box) => void

const headWidth = .378
const front = -.179
const back = .179

/** Build and own only the cosmetics. Animation joints and equipment belong to the athlete. */
export function buildVoxelAppearance(scene: Scene, geometry: Geometry, a: Appearance, rig: {
  pelvis: TransformNode
  shoulders: TransformNode
  sleeve: Mesh
  lower: Mesh
  offSleeve: Mesh
  offForearm: Mesh
  legs: { thigh: Mesh; calf: Mesh; foot: TransformNode }[]
}) {
  const materials = new Map<string, StandardMaterial>()
  const nodes: TransformNode[] = []
  function paint(hex: string) {
    let mat = materials.get(hex)
    if (!mat) {
      mat = geometry.paint('cosmetic ' + hex, hex, .1)
      materials.set(hex, mat)
    }
    return mat
  }
  function shade(hex: string, value: number) {
    return paint(color(hex).scale(value).toHexString())
  }
  function group(name: string, parent: TransformNode, draw: (add: AddBox) => void) {
    const batches = new Map<StandardMaterial, Mesh[]>()
    const shapes: [StandardMaterial, Box][] = []
    draw((mat, shape) => shapes.push([mat, shape]))
    const bend = shapes.length ? bendRound(shapes.map(([, shape]) => shape), name === 'cosmetic head' ? 'ball' : 'column', name === 'cosmetic head' ? 2.15 : undefined) : undefined
    for (const [mat, shape] of shapes) {
      const mesh = geometry.soft(name, ...shape, mat, bend)
      const batch = batches.get(mat)
      if (batch) batch.push(mesh)
      else batches.set(mat, [mesh])
    }
    const node = new TransformNode(name, scene)
    for (const meshes of batches.values()) {
      const mesh = meshes.length === 1 ? meshes[0] : Mesh.MergeMeshes(meshes, true)!
      mesh.parent = node
      mesh.isPickable = false
    }
    node.parent = parent
    nodes.push(node)
    return node
  }

  const skin = paint(a.skin)
  const skinShade = shade(a.skin, .82)
  const blush = paint(color(a.skin).scale(.82).add(color('#270d13')).toHexString())
  const hair = paint(a.hairColor)
  const hairLight = paint(color(a.hairColor).scale(.92).add(color('#1c1716')).toHexString())
  const iris = paint(a.eyeColor)
  const line = paint('#251d28')
  const lip = shade(a.skin, .54)
  const ivory = paint('#fff1dd')
  const top = paint(a.topColor)
  const seam = shade(a.topColor, .7)
  const trim = paint(a.trimColor)
  const bottom = paint(a.bottomColor)
  const hem = shade(a.bottomColor, .69)
  const shoe = paint(a.shoeColor)
  const tread = shade(a.shoeColor, .52)

  const dressOn = a.gender === 'female' && a.dress !== 'none'
  const dress = paint(a.dressColor)
  const dressTrim = paint(a.dressTrimColor)
  const hood = a.top === 'hoodie'
  const cap = a.headwear === 'cap'
  const head = group('cosmetic head', rig.shoulders, box => {
    box(skin, [0, 0, 0, headWidth, .342, .35])
    box(skinShade, [0, -.153, .009, .357, .052, .329])
    box(skin, [0, -.038, front - .014, .052, .052, .041])
    box(skinShade, [0, -.061, front - .016, .05, .014, .037])
    for (const side of [-1, 1]) {
      box(skin, [side * .195, -.025, .015, .044, .095, .079])
      box(blush, [side * .103, -.071, front, .057, .02, .009])
      drawEye(box, side)
      if (a.freckles) {
        box(lip, [side * .082, -.052, front - .004, .013, .011, .01])
        box(lip, [side * .118, -.057, front - .004, .012, .01, .01])
        box(lip, [side * .144, -.046, front - .004, .011, .012, .01])
      }
    }
    if (a.beard) {
      box(hair, [0, -.139, front - .008, .217, .055, .023])
      for (const side of [-1, 1]) {
        box(hair, [side * .113, -.109, front - .005, .04, .067, .023])
        box(hairLight, [side * .075, -.164, front + .009, .048, .026, .044])
      }
    }
    if (a.moustache) {
      box(hair, [0, -.083, front - .018, .127, .022, .016])
      for (const side of [-1, 1]) box(hair, [side * .064, -.093, front - .015, .038, .016, .017])
    }
    drawMouth(box, a.beard ? front - .026 : front - .01)
    drawHair(box)
    drawHeadwear(box)
    drawEyewear(box)
  })
  head.position.set(0, .751, -.031)

  function drawEye(box: AddBox, side: number) {
    const x = side * (a.eyes === 'wide' ? .106 : .091)
    const squint = a.eyes === 'happy' || (a.eyes === 'wink' && side < 0)
    const h = a.eyes === 'sleepy' ? .022 : a.eyes === 'bright' ? .069 : .049
    if (squint) {
      box(line, [x, .027, front - .004, .066, .014, .013])
      for (const offset of [-1, 1]) box(line, [x + offset * .027, .017, front - .004, .014, .015, .013])
    } else {
      box(line, [x, .018, front, .081, h + .018, .018])
      box(ivory, [x, .017, front - .009, .069, h, .014])
      box(iris, [x - side * .006, .017, front - .018, a.eyes === 'bright' ? .039 : .03, h, .009])
      if (h > .03) box(ivory, [x - side * .013, .028, front - .023, .011, .012, .007])
    }
    const brow = a.eyebrows
    const y = a.eyes === 'bright' ? .079 : .069
    box(hair, [x, y, front, brow === 'soft' ? .057 : .064, .015, .013])
    if (brow === 'arched') box(hair, [x, y + .012, front, .037, .013, .013])
    if (brow === 'angled') box(hair, [x + side * .03, y + .012, front, .033, .014, .013])
    if (brow === 'soft') box(hairLight, [x - side * .026, y - .008, front, .021, .012, .013])
  }

  function drawMouth(box: AddBox, z: number) {
    const curved = a.mouth === 'smile' || a.mouth === 'smirk'
    const open = a.mouth === 'grin' || a.mouth === 'open'
    box(lip, [0, -.11, z, open ? .089 : .067, open ? .034 : .012, .011])
    if (curved) {
      box(lip, [.043, -.1, z, .024, .014, .011])
      if (a.mouth === 'smile') box(lip, [-.043, -.1, z, .024, .014, .011])
    }
    if (a.mouth === 'grin') box(ivory, [0, -.104, z - .007, .071, .012, .009])
    if (a.mouth === 'open') box(blush, [0, -.121, z - .007, .042, .01, .009])
  }

  function drawHair(box: AddBox) {
    const style = a.hair
    if (style === 'bald') return
    const cropped = style === 'undercut' || style === 'short' || style === 'short-curly' || style === 'spiky'
    const longHair = style === 'long' || style === 'long-straight' || style === 'long-curly' || style === 'braids' || style === 'pigtails'
    const length = longHair ? .44 : style === 'bob' ? .29 : cropped ? .125 : .19
    box(hair, [0, .169, .012, .393, .078, .363])
    box(hair, [0, .194 - length / 2, .133, .393, length, .11])
    for (const side of [-1, 1]) {
      if (style !== 'undercut') {
        const sideLength = longHair ? .334 : style === 'bob' ? .258 : cropped ? .071 : .116
        box(hair, [side * .184, .158 - sideLength / 2, .027, .063, sideLength, .256])
        box(hairLight, [side * .21, .137 - sideLength / 2, .052, .018, sideLength * .65, .078])
      } else box(shade(a.hairColor, .77), [side * .187, .095, .001, .029, .085, .274])
    }
    if (style === 'side-part' || style === 'bob' || longHair) {
      box(hair, [-.079, .122, front + .002, .226, .095, .056])
      box(hairLight, [-.111, .135, front - .028, .129, .025, .013])
      box(hair, [.154, .149, front + .002, .076, .068, .042])
    } else if (style !== 'undercut') {
      box(hair, [0, .132, front + .002, .285, .065, .048])
      box(hairLight, [.067, .135, front - .02, .118, .02, .015])
    }
    if (style === 'spiky' && !cap) {
      for (const [x, y, z] of [[-.133, .218, .052], [-.025, .245, .005], [.094, .231, -.086]]) {
        box(hair, [x, y, z, .073, .115, .065])
        box(hairLight, [x, y + .056, z, .069, .015, .051])
      }
    }
    if ((style === 'short-curly' || style === 'long-curly') && !cap) {
      for (let i = 0; i < 7; i++) {
        const x = (i % 4 - 1.5) * .102
        box(i % 2 ? hair : hairLight, [x, .212 + (i % 3) * .015, i < 4 ? -.103 : .082, .112, .082, .118])
      }
    }
    if (style === 'long-straight') {
      for (const side of [-1, 1]) {
        box(hair, [side * .176, -.035, .061, .072, .39, .206])
        box(hairLight, [side * .184, -.12, -.031, .018, .17, .012])
      }
    }
    if (style === 'braids' || style === 'pigtails') {
      for (const side of [-1, 1]) {
        const x = side * (style === 'braids' ? .17 : .23)
        box(trim, [x, .112, .01, .088, .047, .09])
        for (let i = 0; i < 4; i++) {
          const braidX = x + side * (i % 2 ? .013 : -.013)
          box(i % 2 ? hair : hairLight, [braidX, .019 - i * .069, .035, .081, .09, .096])
        }
        box(hair, [x, -.265, .035, .077, .052, .093])
      }
    }
    if (style === 'long-curly') {
      for (const side of [-1, 1]) {
        for (let i = 0; i < 4; i++) box(i % 2 ? hair : hairLight, [side * (.17 + (i % 2) * .012), -.01 - i * .09, .055, .078, .11, .19])
      }
    }
    if (style === 'ponytail') {
      box(trim, [0, .116, back + .04, .13, .09, .094])
      box(hair, [0, -.008, back + .081, .153, .25, .13])
      box(hairLight, [0, -.13, back + .09, .105, .093, .091])
    }
    if (style === 'bun') {
      box(trim, [0, .142, back + .034, .136, .085, .08])
      box(hair, [0, cap ? .144 : .195, back + .096, .17, .146, .129])
      box(hairLight, [0, cap ? .19 : .258, back + .109, .111, .034, .089])
    }
  }

  function drawHeadwear(box: AddBox) {
    if (a.hairAccessory === 'ribbon') {
      box(trim, [0, .176, .2, .182, .036, .038])
      for (const side of [-1, 1]) box(dressTrim, [side * .104, .191, .2, .079, .067, .026])
    }
    if (a.hairAccessory === 'hair-clip') {
      box(trim, [.153, .104, front - .028, .096, .032, .022])
      box(ivory, [.153, .104, front - .043, .054, .012, .009])
    }
    if (a.hairAccessory === 'earrings') {
      for (const side of [-1, 1]) {
        box(trim, [side * .198, -.061, -.007, .024, .024, .022])
        box(dressTrim, [side * .198, -.098, -.007, .015, .055, .015])
      }
    }
    if (cap) {
      box(top, [0, .215, -.009, .415, .101, .398])
      box(trim, [0, .21, -.277, .323, .034, .167])
      box(ivory, [0, .227, -.209, .053, .039, .013])
    }
    if (a.headwear === 'sports-headband') {
      for (const side of [-1, 1]) box(trim, [side * .198, .109, .011, .045, .042, .385])
      box(trim, [0, .109, front - .035, .392, .042, .022])
      box(trim, [0, .109, back + .02, .392, .042, .023])
      box(ivory, [0, .109, front - .049, .048, .023, .012])
    }
    if (a.headwear === 'headphones') {
      const height = ['spiky', 'short-curly', 'long-curly'].includes(a.hair) ? .31 : .236
      box(line, [0, height, .009, .476, .035, .106])
      for (const side of [-1, 1]) {
        box(line, [side * .229, (height + .065) / 2, .009, .032, height - .043, .092])
        box(line, [side * .233, -.025, .014, .083, .128, .126])
        box(trim, [side * .276, -.025, .014, .016, .08, .079])
      }
    }
  }

  function drawEyewear(box: AddBox) {
    if (a.eyewear === 'none') return
    const z = front - .043
    for (const side of [-1, 1]) {
      const x = side * .096
      for (const edge of [-1, 1]) {
        box(line, [x, .024 + edge * .044, z, .154, .015, .021])
        box(line, [x + edge * .07, .024, z, .015, .084, .021])
      }
      box(line, [side * .183, .035, z + .103, .021, .024, .213])
      if (a.eyewear === 'sunglasses') {
        box(paint('#364053'), [x, .024, z, .128, .074, .017])
        box(paint('#818c9f'), [x - .024, .045, z - .012, .042, .012, .009])
      }
    }
    box(line, [0, .036, z, .05, .019, .019])
  }

  group('cosmetic top', rig.shoulders, box => {
    if (dressOn) return
    if (a.top === 'off-shoulder') {
      box(top, [0, .202, 0, .426, .388, .304])
      box(top, [0, .386, 0, .493, .077, .326])
    } else if (a.top === 'camisole') {
      box(top, [0, .245, 0, .416, .48, .3])
      box(seam, [0, .026, 0, .418, .046, .31])
    } else if (a.top === 'cropped-cardigan') {
      box(top, [0, .337, 0, .493, .315, .313])
      box(trim, [0, .176, 0, .499, .039, .326])
      box(seam, [0, .153, 0, .417, .045, .307])
    } else {
      box(top, [0, .248, 0, a.top === 'tank' ? .423 : .49, .493, .308])
      box(seam, [0, .026, 0, .492, .052, .322])
    }
    const z = -.159
    if (a.top === 'puff-sleeve') {
      for (const side of [-1, 1]) {
        box(top, [side * .23, .421, 0, .12, .158, .32])
        box(seam, [side * .23, .337, -.012, .123, .035, .326])
        box(trim, [side * .23, .5, 0, .074, .021, .29])
      }
    } else if (a.top === 'off-shoulder') {
      box(trim, [0, .375, -.17, .492, .035, .025])
      box(seam, [0, .337, 0, .438, .027, .32])
    } else if (a.top === 'camisole') {
      for (const side of [-1, 1]) {
        box(trim, [side * .138, .463, -.015, .043, .155, .25])
        box(seam, [side * .138, .492, .13, .043, .086, .049])
      }
      box(trim, [0, .054, 0, .421, .026, .314])
    } else if (a.top === 'sailor-blouse') {
      box(trim, [0, .49, -.172, .29, .052, .034])
      for (const side of [-1, 1]) {
        box(trim, [side * .087, .435, -.174, .057, .078, .033])
        box(seam, [side * .082, .431, -.194, .014, .065, .009])
        box(trim, [side * .083, .438, .174, .063, .071, .024])
        box(seam, [side * .078, .433, .19, .014, .056, .008])
      }
      box(ivory, [0, .377, -.19, .025, .12, .018])
    } else if (a.top === 'bow-blouse') {
      box(trim, [0, .487, -.16, .22, .051, .035])
      box(trim, [-.045, .429, -.189, .085, .074, .044])
      box(trim, [.045, .429, -.189, .085, .074, .044])
      box(seam, [0, .428, -.217, .043, .045, .022])
      box(ivory, [0, .25, -.165, .018, .2, .012])
    } else if (a.top === 'cropped-cardigan') {
      box(trim, [-.122, .338, -.174, .104, .305, .027])
      box(trim, [.122, .338, -.174, .104, .305, .027])
      box(seam, [0, .34, -.163, .12, .31, .018])
      for (const y of [.235, .33, .425]) box(ivory, [0, y, -.187, .017, .017, .012])
      box(top, [0, .181, 0, .415, .054, .305])
    } else if (a.top === 'peplum-top') {
      box(top, [0, .12, 0, .523, .117, .35])
      box(seam, [0, .184, 0, .497, .035, .329])
      box(trim, [0, .056, 0, .525, .022, .352])
    } else if (a.top === 'halter-top') {
      box(top, [0, .235, 0, .433, .47, .303])
      for (const side of [-1, 1]) {
        box(trim, [side * .117, .477, -.145, .045, .16, .055])
        box(trim, [side * .117, .483, .145, .045, .148, .055])
      }
      box(seam, [0, .048, 0, .437, .033, .312])
    } else if (a.top === 'cute-sweater') {
      box(seam, [0, .025, 0, .493, .063, .33])
      for (const y of [.102, .127, .152, .39, .415]) box(trim, [0, y, 0, .486, .014, .318])
      box(ivory, [-.104, .292, -.166, .054, .054, .014])
      box(ivory, [.104, .292, -.166, .054, .054, .014])
      box(trim, [0, .239, -.17, .081, .026, .014])
    } else if (a.top === 'striped-tee') {
      for (const y of [.113, .215, .317, .419]) box(trim, [0, y, 0, .494, .04, .32])
    }
    if (a.top === 'polo') {
      for (const side of [-1, 1]) box(trim, [side * .069, .466, z, .094, .064, .037])
      box(trim, [0, .411, z, .033, .074, .028])
      box(ivory, [0, .396, z - .019, .014, .014, .009])
    } else if (hood) {
      box(seam, [0, .49, .12, .351, .156, .238])
      box(top, [0, .524, .147, .302, .129, .194])
      for (const side of [-1, 1]) box(ivory, [side * .062, .409, z, .013, .101, .024])
      box(seam, [0, .123, z, .249, .106, .034])
      box(top, [0, .116, z - .021, .184, .055, .019])
    } else if (a.top === 'varsity-jacket') {
      box(trim, [0, .488, -.01, .23, .045, .235])
      box(trim, [0, .026, 0, .498, .044, .327])
      box(seam, [0, .252, z, .034, .427, .024])
      for (const y of [.14, .23, .32, .41]) box(ivory, [0, y, z - .015, .015, .015, .009])
      box(trim, [-.139, .353, z, .068, .073, .033])
    } else if (a.top === 'wrap-top') {
      for (let step = 0; step < 5; step++) {
        box(seam, [-.12 + step * .05, .433 - step * .063, z, .063, .071, .022])
      }
      box(trim, [0, .118, 0, .498, .047, .324])
      box(trim, [.176, .082, z - .016, .075, .118, .027])
    } else if (a.top === 'blouse') {
      box(top, [0, .248, 0, .49, .493, .308])
      box(trim, [0, .49, -.025, .215, .047, .225])
      box(trim, [0, .35, z - .016, .035, .29, .021])
      for (const y of [.22, .31, .40]) box(ivory, [0, y, z - .03, .017, .017, .012])
      for (const side of [-1, 1]) box(seam, [side * .155, .13, z, .09, .037, .025])
    } else if (a.top === 'crop-top') {
      box(top, [0, .335, 0, .478, .32, .307])
      box(trim, [0, .174, 0, .491, .05, .322])
      box(trim, [0, .493, -.02, .24, .039, .23])
      box(top, [0, .135, 0, .14, .062, .17])
    } else if (a.top === 'cardigan') {
      box(top, [0, .248, 0, .493, .493, .313])
      for (const side of [-1, 1]) {
        box(seam, [side * .108, .248, z - .011, .194, .493, .027])
        box(trim, [side * .108, .46, z - .03, .027, .027, .014])
        box(trim, [side * .108, .35, z - .03, .027, .027, .014])
        box(trim, [side * .108, .24, z - .03, .027, .027, .014])
      }
      box(trim, [0, .49, -.02, .2, .035, .22])
    } else if (a.top === 'sportswear') {
      box(top, [0, .248, 0, .486, .493, .31])
      for (const side of [-1, 1]) {
        box(trim, [side * .184, .32, -.012, .057, .27, .318])
        box(ivory, [side * .183, .32, -.035, .018, .20, .326])
      }
      box(trim, [0, .047, -.01, .49, .045, .322])
      box(ivory, [0, .37, z - .02, .055, .074, .018])
    } else if (a.top === 't-shirt') {
      box(top, [0, .248, 0, .49, .493, .308])
      box(trim, [0, .49, -.018, .182, .029, .219])
      box(ivory, [0, .25, z - .018, .15, .043, .016])
    } else if (a.top === 'jacket') {
      box(trim, [0, .256, z, .064, .454, .029])
      box(ivory, [0, .253, z - .02, .013, .42, .01])
      for (const side of [-1, 1]) box(seam, [side * .148, .139, z, .119, .031, .03])
    } else if (a.top === 'badminton-jersey') {
      for (const side of [-1, 1]) box(trim, [side * .189, .336, 0, .082, .278, .325])
      box(ivory, [.067, .358, z, .037, .067, .023])
      box(ivory, [.052, .38, z, .065, .023, .023])
      box(trim, [0, .335, .158, .195, .055, .018])
    } else {
      box(a.top === 'tank' ? trim : seam, [0, .49, -.018, a.top === 'tank' ? .267 : .169, .029, .231])
      if (a.top === 'long-sleeve') box(seam, [-.132, .37, z, .087, .081, .025])
    }
    if (a.backpack && !dressOn) {
      const zBack = hood ? .33 : .29
      box(line, [0, .27, zBack, .365, .353, .236])
      box(seam, [0, .29, zBack + .101, .312, .278, .072])
      box(trim, [0, .209, zBack + .139, .229, .111, .05])
      box(ivory, [0, .238, zBack + .169, .151, .016, .013])
      box(line, [0, .466, zBack, .107, .053, .055])
      for (const side of [-1, 1]) box(line, [side * .165, .319, 0, .048, .355, .334])
    }
  })

  if (!dressOn && ['off-shoulder', 'camisole', 'halter-top'].includes(a.top)) {
    group('cosmetic exposed neckline', rig.shoulders, box => {
      box(skin, [0, .49, -.08, a.top === 'off-shoulder' ? .27 : .22, .145, .08])
    })
  }

  if (dressOn && a.backpack) {
    group('cosmetic dress backpack', rig.shoulders, box => {
      box(line, [0, .26, .297, .35, .35, .19])
      box(dressTrim, [0, .28, .396, .29, .26, .035])
      box(dress, [0, .198, .42, .21, .09, .027])
      for (const side of [-1, 1]) box(line, [side * .163, .31, .11, .044, .32, .31])
    })
  }

  const varsity = a.top === 'varsity-jacket'
  const croppedCardigan = a.top === 'cropped-cardigan'
  const puffSleeves = !dressOn && a.top === 'puff-sleeve'
  const bareArms = a.top === 'tank' || a.top === 'camisole' || a.top === 'halter-top' || a.top === 'off-shoulder'
  const longSleeves = !dressOn && (hood || a.top === 'long-sleeve' || a.top === 'jacket' || varsity || croppedCardigan || a.top === 'cute-sweater')
  const sleeveMaterial = dressOn ? (a.dress === 'sports-dress' ? dress : skin) : bareArms ? skin : varsity ? trim : top
  group('cosmetic off sleeve', rig.offSleeve, box => {
    box(sleeveMaterial, [0, 0, 0, .168, .219, .168])
    if (puffSleeves) {
      box(top, [0, -.035, 0, .226, .178, .217])
      box(seam, [0, -.115, 0, .19, .036, .19])
    }
    if (!dressOn && a.top === 'striped-tee') box(trim, [0, .059, 0, .177, .038, .177])
  })
  group('cosmetic racket sleeve', rig.sleeve, box => {
    box(sleeveMaterial, [0, 0, 0, .161, 1, .161])
    if (puffSleeves) {
      box(top, [0, -.36, 0, .225, .31, .22])
      box(seam, [0, -.505, 0, .19, .038, .19])
    }
    if (!dressOn && a.top === 'striped-tee') box(trim, [0, -.32, 0, .173, .164, .173])
  })
  if (dressOn) {
    group('cosmetic dress forearm', rig.offForearm, box => box(a.dress === 'sports-dress' ? dress : skin, [0, -.04, 0, .096, .2, .096]))
    group('cosmetic dress racket cuff', rig.lower, box => box(a.dress === 'sports-dress' ? dress : skin, [0, .16, 0, .096, .36, .096]))
  } else if (longSleeves) {
    group('cosmetic off cuff', rig.offForearm, box => {
      box(sleeveMaterial, [0, -.024, 0, .119, .17, .119])
      box(varsity ? seam : trim, [0, .066, 0, .122, .03, .122])
    })
    group('cosmetic racket cuff', rig.lower, box => {
      box(sleeveMaterial, [0, -.082, 0, .118, .78, .118])
      box(varsity ? seam : trim, [0, .281, 0, .125, .104, .125])
    })
  }

  const skirt = a.bottom === 'skirt'
  const bareLeg = dressOn || skirt
  const cargo = a.bottom === 'cargo-pants'
  const flared = a.bottom === 'flared-trousers'
  const leggings = a.bottom === 'leggings'
  const pants = a.bottom === 'jeans' || a.bottom === 'trousers' || cargo || flared || leggings
  group('cosmetic waistband', rig.pelvis, box => {
    if (dressOn) {
      return
    }
    box(bottom, [0, .027, 0, .443, .22, .305])
    if (skirt) {
      box(bottom, [0, -.082, 0, .504, .148, .39])
      box(hem, [0, -.156, 0, .545, .041, .425])
      for (const x of [-.16, -.052, .052, .16]) box(hem, [x, -.085, -.196, .021, .128, .017])
    }
    if (pants) {
      box(hem, [0, .071, -.156, .436, .034, .017])
      box(a.bottom === 'jeans' ? trim : ivory, [0, .07, -.168, .04, .029, .012])
    }
  })
  if (dressOn) {
    group('cosmetic dress bodice', rig.shoulders, box => {
      const collar = a.dress === 'elegant-dress' ? .188 : .25
      box(dress, [0, .245, 0, .488, .478, .308])
      box(dressTrim, [0, .024, 0, .493, .039, .319])
      if (a.dress === 'summer-dress') {
        box(dressTrim, [0, .495, -.02, .218, .035, .211])
        for (const side of [-1, 1]) box(dressTrim, [side * .18, .43, -.04, .034, .104, .058])
        for (const y of [.13, .22, .31]) box(dressTrim, [0, y, -.161, .045, .045, .012])
      } else if (a.dress === 'elegant-dress') {
        box(dressTrim, [0, .473, -.162, .188, .035, .026])
        box(dressTrim, [0, .35, -.169, .031, .211, .016])
        box(ivory, [.12, .32, -.168, .04, .04, .018])
      } else if (a.dress === 'sports-dress') {
        for (const side of [-1, 1]) box(dressTrim, [side * .186, .33, 0, .043, .236, .318])
        box(ivory, [.09, .36, -.162, .047, .07, .019])
      } else {
        for (const side of [-1, 1]) box(dressTrim, [side * .174, .474, -.045, .055, .08, .061])
        box(dressTrim, [0, collar, -.163, .16, .033, .024])
      }
    })
    group('cosmetic dress skirt', rig.pelvis, box => {
      const width = a.dress === 'elegant-dress' ? .43 : a.dress === 'sports-dress' ? .47 : .52
      const length = a.dress === 'casual-dress' ? .23 : .29
      box(dress, [0, -.095, 0, width, length, .37])
      box(dressTrim, [0, -.095 - length / 2, 0, width + .025, .026, .39])
      if (a.dress === 'summer-dress') {
        for (const x of [-.14, -.07, 0, .07, .14]) box(dressTrim, [x, -.12, -.19, .018, .19, .012])
      }
      if (a.dress === 'elegant-dress') {
        box(dressTrim, [0, -.11, 0, .18, .25, .382])
        box(dressTrim, [0, -.25, -.192, .30, .035, .014])
      }
      if (a.dress === 'sports-dress') {
        box(dressTrim, [0, -.08, 0, .19, .20, .378])
        box(ivory, [0, -.12, -.2, .047, .063, .014])
      }
    })
  }

  for (const { thigh, calf, foot } of rig.legs) {
    group('cosmetic bottoms', thigh, box => {
      box(bareLeg ? skin : bottom, [0, 0, 0, bareLeg ? .143 : .198, 1, bareLeg ? .143 : .198])
      if (dressOn) return
      if (a.bottom === 'sports-shorts') box(hem, [0, -.4, 0, .205, .109, .205])
      if (a.bottom === 'jeans') box(hem, [.079, .284, -.103, .036, .25, .015])
      if (cargo) {
        box(hem, [0, -.146, -.1, .148, .32, .037])
        box(bottom, [0, -.031, -.127, .155, .073, .028])
      }
    })
    if (!dressOn && (pants || a.bottom === 'long-shorts')) group('cosmetic lower leg', calf, box => {
      const jeans = a.bottom === 'jeans'
      const length = pants ? .99 : .47
      box(bottom, [0, .5 - length / 2, 0, jeans ? .164 : .144, length, jeans ? .164 : .144])
      box(hem, [0, .53 - length, 0, jeans ? .174 : .151, .1, jeans ? .174 : .151])
      if (jeans) box(hem, [.079, 0, 0, .014, .83, .022])
      if (leggings) {
        box(bottom, [0, .50, 0, .136, .98, .136])
        box(trim, [0, -.015, -.074, .138, .045, .014])
      }
      if (flared) {
        box(bottom, [0, -.17, 0, .17, .4, .17])
        box(bottom, [0, -.36, 0, .198, .27, .19])
        box(hem, [0, -.46, 0, .201, .074, .193])
      }
    })
    group('cosmetic shoe', foot, box => {
      const sandal = a.shoes === 'sandals'
      const sport = a.shoes === 'sports-shoes'
      const casual = a.shoes === 'casual-shoes'
      const highTop = a.shoes === 'high-tops'
      const flats = a.shoes === 'strap-flats'
      const boots = a.shoes === 'boots'
      const heels = a.shoes === 'heels'
      if (heels) {
        box(tread, [0, .018, -.053, .17, .034, .28])
        box(shoe, [0, .068, -.071, .159, .062, .265])
        box(shoe, [0, .118, -.148, .15, .061, .116])
        box(shoe, [0, .125, .025, .132, .087, .093])
        box(shoe, [0, .014, .092, .043, .117, .055])
        box(trim, [0, .155, -.07, .164, .025, .041])
        return
      }
      if (boots) {
        box(tread, [0, .022, -.054, .183, .044, .31])
        box(shoe, [0, .071, -.07, .17, .083, .284])
        box(shoe, [0, .222, .012, .159, .30, .14])
        box(hem, [0, .35, .012, .17, .044, .151])
        for (const y of [.16, .22, .28]) box(trim, [0, y, -.067, .087, .017, .012])
        return
      }
      if (flats) {
        box(tread, [0, .018, -.063, .176, .035, .308])
        box(shoe, [0, .061, -.069, .168, .059, .282])
        box(shoe, [0, .102, -.161, .167, .063, .098])
        box(shoe, [0, .112, .031, .149, .092, .092])
        box(trim, [0, .118, -.048, .166, .027, .043])
        box(ivory, [.062, .137, -.048, .028, .017, .035])
        return
      }
      box(tread, [0, .024, -.063, .181, .047, .323])
      box(sandal ? skin : shoe, [0, sandal ? .073 : .091, -.066, .171, sandal ? .06 : .087, .294])
      box(sandal ? skin : casual ? hem : ivory, [0, .148, .028, .116, sport ? .124 : .073, .117])
      if (highTop) {
        box(shoe, [0, .156, .019, .164, .135, .124])
        box(trim, [0, .219, .019, .169, .028, .128])
        box(ivory, [0, .164, -.06, .104, .025, .042])
        box(ivory, [0, .111, -.14, .108, .019, .026])
      } else if (sandal) {
        box(shoe, [0, .101, -.142, .18, .047, .082])
        box(shoe, [0, .116, .024, .169, .037, .071])
      } else if (casual) {
        box(hem, [0, .133, -.086, .123, .035, .097])
        box(trim, [0, .152, -.092, .099, .012, .036])
      } else {
        for (const z of [-.126, -.077]) box(ivory, [0, .142, z, .101, .018, .021])
        if (sport) {
          box(trim, [0, .071, -.059, .182, .031, .28])
          box(trim, [0, .116, .069, .171, .076, .047])
        } else box(ivory, [0, .078, -.197, .16, .063, .051])
      }
    })
  }

  return {
    head, skin, coveredElbow: longSleeves ? sleeveMaterial : undefined,
    dispose() {
      for (const node of nodes) node.dispose()
      for (const mat of materials.values()) mat.dispose()
    },
  }
}
