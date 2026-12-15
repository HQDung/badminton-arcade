import type { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial'
import { Mesh } from '@babylonjs/core/Meshes/mesh'
import { TransformNode } from '@babylonjs/core/Meshes/transformNode'
import type { Scene } from '@babylonjs/core/scene'
import { color, type makeGeometry } from './geometry'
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
    draw((mat, shape) => {
      const mesh = geometry.box(name, ...shape, mat)
      const batch = batches.get(mat)
      if (batch) batch.push(mesh)
      else batches.set(mat, [mesh])
    })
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
    const cropped = style === 'undercut' || style === 'short' || style === 'spiky'
    const length = style === 'long' ? .44 : style === 'bob' ? .29 : cropped ? .125 : .19
    box(hair, [0, .169, .012, .393, .078, .363])
    box(hair, [0, .194 - length / 2, .133, .393, length, .11])
    for (const side of [-1, 1]) {
      if (style !== 'undercut') {
        const sideLength = style === 'long' ? .334 : style === 'bob' ? .258 : cropped ? .071 : .116
        box(hair, [side * .184, .158 - sideLength / 2, .027, .063, sideLength, .256])
        box(hairLight, [side * .21, .137 - sideLength / 2, .052, .018, sideLength * .65, .078])
      } else box(shade(a.hairColor, .77), [side * .187, .095, .001, .029, .085, .274])
    }
    if (style === 'side-part' || style === 'bob' || style === 'long') {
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
    if (style === 'curly' && !cap) {
      for (let i = 0; i < 7; i++) {
        const x = (i % 4 - 1.5) * .102
        box(i % 2 ? hair : hairLight, [x, .212 + (i % 3) * .015, i < 4 ? -.103 : .082, .112, .082, .118])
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
      const height = a.hair === 'spiky' || a.hair === 'curly' ? .31 : .236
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
    box(top, [0, .248, 0, a.top === 'tank' ? .423 : .49, .493, .308])
    box(seam, [0, .026, 0, .492, .052, .322])
    const z = -.159
    if (a.top === 'striped-tee') {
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
    if (a.backpack) {
      const zBack = hood ? .33 : .29
      box(line, [0, .27, zBack, .365, .353, .236])
      box(seam, [0, .29, zBack + .101, .312, .278, .072])
      box(trim, [0, .209, zBack + .139, .229, .111, .05])
      box(ivory, [0, .238, zBack + .169, .151, .016, .013])
      box(line, [0, .466, zBack, .107, .053, .055])
      for (const side of [-1, 1]) box(line, [side * .165, .319, 0, .048, .355, .334])
    }
  })

  const longSleeves = hood || a.top === 'long-sleeve' || a.top === 'jacket'
  const sleeveMaterial = a.top === 'tank' ? skin : top
  group('cosmetic off sleeve', rig.offSleeve, box => {
    box(sleeveMaterial, [0, 0, 0, .168, .219, .168])
    if (a.top === 'striped-tee') box(trim, [0, .059, 0, .177, .038, .177])
  })
  group('cosmetic racket sleeve', rig.sleeve, box => {
    box(sleeveMaterial, [0, 0, 0, .161, 1, .161])
    if (a.top === 'striped-tee') box(trim, [0, -.32, 0, .173, .164, .173])
  })
  if (longSleeves) {
    group('cosmetic off cuff', rig.offForearm, box => {
      box(top, [0, -.024, 0, .119, .17, .119])
      box(trim, [0, .066, 0, .122, .03, .122])
    })
    group('cosmetic racket cuff', rig.lower, box => {
      box(top, [0, -.082, 0, .118, .78, .118])
      box(trim, [0, .281, 0, .125, .104, .125])
    })
  }

  const skirt = a.bottom === 'skirt'
  const pants = a.bottom === 'jeans' || a.bottom === 'trousers'
  group('cosmetic waistband', rig.pelvis, box => {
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
  for (const { thigh, calf, foot } of rig.legs) {
    group('cosmetic bottoms', thigh, box => {
      box(skirt ? skin : bottom, [0, 0, 0, skirt ? .143 : .198, 1, skirt ? .143 : .198])
      if (a.bottom === 'sports-shorts') box(hem, [0, -.4, 0, .205, .109, .205])
      if (a.bottom === 'jeans') box(hem, [.079, .284, -.103, .036, .25, .015])
    })
    if (pants || a.bottom === 'long-shorts') group('cosmetic lower leg', calf, box => {
      const jeans = a.bottom === 'jeans'
      const length = pants ? .99 : .47
      box(bottom, [0, .5 - length / 2, 0, jeans ? .164 : .144, length, jeans ? .164 : .144])
      box(hem, [0, .53 - length, 0, jeans ? .174 : .151, .1, jeans ? .174 : .151])
      if (jeans) box(hem, [.079, 0, 0, .014, .83, .022])
    })
    group('cosmetic shoe', foot, box => {
      const sandal = a.shoes === 'sandals'
      const sport = a.shoes === 'sports-shoes'
      const casual = a.shoes === 'casual-shoes'
      box(tread, [0, .024, -.063, .181, .047, .323])
      box(sandal ? skin : shoe, [0, sandal ? .073 : .091, -.066, .171, sandal ? .06 : .087, .294])
      box(sandal ? skin : casual ? hem : ivory, [0, .148, .028, .116, sport ? .124 : .073, .117])
      if (sandal) {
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
    head, skin, coveredElbow: longSleeves ? top : undefined,
    dispose() {
      for (const node of nodes) node.dispose()
      for (const mat of materials.values()) mat.dispose()
    },
  }
}
