import { NullEngine } from '@babylonjs/core/Engines/nullEngine'
import { Quaternion, Vector3 } from '@babylonjs/core/Maths/math.vector'
import { TransformNode } from '@babylonjs/core/Meshes/transformNode'
import { Scene } from '@babylonjs/core/scene'
import { describe, expect, it } from 'vitest'
import { makeAthlete } from './athlete'
import {
  allowsHairAccessory, availableStyles, changeGender, defaults, encodeAppearance, migrateLegacyGoku, normalizeAppearance, normalizePresenceLook,
  randomAppearance, readAppearance, styleId, styles,
} from './characterAppearance'
import { thumbnails } from './characterThumbnails'
import { makeGeometry } from './geometry'
import { parseClubClientMessage, parseClubServerMessage } from './multiplayer/clubProtocol'

describe('Character Studio appearance', () => {
  it('restores the original for absent, corrupt and unsupported saves', () => {
    for (const input of [null, '{', '[]', 'null', JSON.stringify({ version: 2 }), ' '.repeat(1025)]) {
      expect(readAppearance(input)).toBe(defaults)
    }
    expect(readAppearance(JSON.stringify(defaults))).toBe(defaults)
  })

  it('keeps the chosen build, on the club player too, and gives older saves the original one', () => {
    const tall = { ...defaults, build: 'tall' as const }
    expect(readAppearance(JSON.stringify(tall))).toEqual(tall)
    expect(normalizePresenceLook(encodeAppearance(tall) ?? undefined)).toBe(encodeAppearance(tall))
    const { build: _, ...older } = { ...defaults, original: false }
    expect(readAppearance(JSON.stringify(older)).build).toBe('classic')
    expect(normalizeAppearance({ ...defaults, original: false, build: 'giant' }).build).toBe('classic')
    expect(changeGender(tall, 'female').build).toBe('tall')
  })

  it('normalizes individual IDs, palette colors and boolean toggles without accepting arbitrary fields', () => {
    expect(normalizeAppearance({
      version: 1, original: false, gender: 'female', skin: '#CB8A5B', eyeColor: '#000', hair: 'ponytail',
      shoes: 'prototype', backpack: true, freckles: 1, unrelated: 'value',
    })).toMatchObject({ original: false, gender: 'female', hair: 'ponytail', backpack: true })
    expect(normalizeAppearance({ version: 1, original: 'false', hair: 'short' })).toBe(defaults)
  })

  it('round-trips randomized picks across the catalog and keeps every style thumbnail available', () => {
    for (const draw of [0, .17, .5, .99]) {
      const appearance = randomAppearance(() => draw)
      expect(appearance.original).toBe(false)
      expect(readAppearance(JSON.stringify(appearance))).toEqual(appearance)
      expect(appearance).not.toEqual(defaults)
    }
    for (const field of Object.keys(styles) as (keyof typeof styles)[]) {
      for (const label of styles[field]) expect(thumbnails[field][styleId(label)]).toBeTruthy()
    }
  })

  it('exposes exact gender hairstyle catalogs and normalizes legacy curl saves', () => {
    expect(availableStyles('hair', 'male')).toEqual(['Original', 'Bald', 'Short', 'Side Part', 'Spiky', 'Undercut', 'Short Curly'])
    expect(availableStyles('hair', 'female')).toEqual(['Original', 'Bob', 'Long', 'Long Straight', 'Braids', 'Pigtails', 'Long Curly', 'Ponytail', 'Bun'])
    const hairColor = '#a55239' as const
    const male = { ...defaults, original: false as const, hairColor, hair: 'short-curly' }
    const female = changeGender(male, 'female')
    expect(female).toMatchObject({ hair: 'bob', hairColor })
    const legacyMale = readAppearance(JSON.stringify({ ...male, hair: 'curly' }))
    expect(legacyMale).toMatchObject({ gender: 'male', hair: 'short-curly', hairColor })
    const legacyFemale = readAppearance(JSON.stringify({ ...male, gender: 'female', hair: 'curly' }))
    expect(legacyFemale).toMatchObject({ gender: 'female', hair: 'long-curly', hairColor })
    expect(readAppearance(JSON.stringify(legacyFemale))).toEqual(legacyFemale)
    for (const gender of ['male', 'female'] as const) {
      const catalog = availableStyles('hair', gender).map(styleId)
      for (const draw of [0, .2, .55, .99]) expect(catalog).toContain(randomAppearance(() => draw, gender).hair)
    }
  })

  it('keeps the exact compatible top lists and round-trips hidden legacy styles', () => {
    const femaleList = ['Original', 'Plain Tee', 'Hoodie', 'Badminton Jersey', 'Blouse', 'Crop Top', 'Puff Sleeve',
      'Off Shoulder', 'Camisole', 'Bow Blouse', 'Cropped Cardigan', 'Peplum Top', 'Cute Sweater']
    const maleList = ['Original', 'Plain Tee', 'Striped Tee', 'Polo', 'Long Sleeve', 'Hoodie', 'Jacket',
      'Badminton Jersey', 'Tank', 'Varsity Jacket', 'T-Shirt']
    expect(availableStyles('top', 'female')).toEqual(femaleList)
    expect(availableStyles('top', 'male')).toEqual(maleList)
    const added = ['puff-sleeve', 'off-shoulder', 'camisole', 'bow-blouse',
      'cropped-cardigan', 'peplum-top', 'cute-sweater']
    const female = availableStyles('top', 'female').map(styleId)
    const male = availableStyles('top', 'male').map(styleId)
    for (const id of added) {
      expect(female).toContain(id)
      expect(male).not.toContain(id)
      expect(thumbnails.top[id]).toBeTruthy()
      const random = (topIndex: number) => {
        let draw = 0
        return randomAppearance(() => draw++ === 4 ? (topIndex + .1) / female.length : 0, 'female')
      }
      const appearance = random(female.indexOf(id))
      expect(appearance.top).toBe(id)
      expect(readAppearance(JSON.stringify(appearance))).toEqual(appearance)
    }
    const selected = { ...defaults, original: false as const, gender: 'female' as const, top: 'bow-blouse', dress: 'none' }
    expect(normalizeAppearance(selected)).toMatchObject({ top: 'bow-blouse', gender: 'female' })
    expect(normalizeAppearance({ ...selected, gender: 'male' })).toMatchObject({ top: 'varsity-jacket', gender: 'male' })
    expect(changeGender(selected, 'male').top).toBe('varsity-jacket')
    for (const top of ['wrap-top', 'cardigan', 'sportswear', 'sailor-blouse', 'halter-top']) {
      const legacy = normalizeAppearance({ ...selected, top })
      expect(legacy.top).toBe(top)
      expect(readAppearance(JSON.stringify(legacy)).top).toBe(top)
      expect(availableStyles('top', 'female')).not.toContain(top)
      expect(availableStyles('top', 'male')).not.toContain(top)
    }
    for (const top of ['striped-tee', 'polo', 'long-sleeve', 'jacket', 'tank', 'varsity-jacket', 't-shirt']) {
      expect(availableStyles('top', 'female').map(styleId)).not.toContain(top)
    }
    for (const top of ['striped-tee', 'polo', 'long-sleeve', 'jacket', 'tank', 'varsity-jacket', 't-shirt']) {
      const coloredLegacy = { ...defaults, original: false as const, top, topColor: '#c45054' as const }
      expect(normalizeAppearance({ ...coloredLegacy, gender: 'female' })).toMatchObject({
        top: 'badminton-jersey', topColor: '#c45054', gender: 'female',
      })
      expect(changeGender(coloredLegacy, 'female')).toMatchObject({
        top: 'badminton-jersey', topColor: '#c45054', gender: 'female',
      })
    }
    for (const top of ['sailor-blouse', 'halter-top']) expect(thumbnails.top[top]).toBeTruthy()
  })

  it('builds female top details on animated shoulders without dress color bleed', () => {
    const engine = new NullEngine()
    try {
      const scene = new Scene(engine)
      scene.useRightHandedSystem = true
      const athlete = makeAthlete(scene, makeGeometry(scene), new TransformNode('player', scene), true)
      const added = ['puff-sleeve', 'off-shoulder', 'camisole', 'sailor-blouse', 'bow-blouse',
        'cropped-cardigan', 'peplum-top', 'halter-top', 'cute-sweater']
      for (const top of added) {
        athlete.setAppearance({ ...defaults, original: false, gender: 'female', top })
        const topNode = scene.getTransformNodeByName('cosmetic top')!
        expect(topNode.parent).toBe(athlete.shoulders)
        expect(topNode.getChildMeshes().length).toBeGreaterThan(0)
        const materials = topNode.getChildMeshes().map(mesh => mesh.material?.name)
        expect(materials).toContain('cosmetic ' + defaults.topColor)
        expect(materials).not.toContain('cosmetic ' + defaults.dressColor)
        if (top === 'puff-sleeve') {
          expect(scene.getTransformNodeByName('cosmetic off sleeve')?.parent?.name).toBe('off sleeve')
          expect(scene.getTransformNodeByName('cosmetic racket sleeve')?.parent?.name).toBe('racket sleeve')
        }
      }
      for (const top of ['off-shoulder', 'camisole', 'halter-top']) {
        athlete.setAppearance({ ...defaults, original: false, gender: 'female', top })
        const throat = scene.getTransformNodeByName('cosmetic exposed neckline')!
        const neck = scene.getMeshByName('neck')!
        expect(throat.parent).toBe(athlete.shoulders)
        const patch = throat.getChildMeshes()[0]!
        patch.computeWorldMatrix(true)
        neck.computeWorldMatrix(true)
        const patchBounds = patch.getBoundingInfo().boundingBox
        const neckBounds = neck.getBoundingInfo().boundingBox
        expect(patchBounds.maximumWorld.y).toBeGreaterThan(neckBounds.minimumWorld.y)
        expect(patchBounds.minimumWorld.y).toBeLessThan(neckBounds.maximumWorld.y)
        const necklineY = athlete.shoulders.computeWorldMatrix(true).getTranslation().y +
          (top === 'off-shoulder' ? .4245 : top === 'camisole' ? .485 : .47)
        expect(patchBounds.minimumWorld.y).toBeLessThan(necklineY)
        expect(patchBounds.maximumWorld.y).toBeGreaterThan(necklineY)
      }
      athlete.setAppearance({ ...defaults, original: false, gender: 'female', dress: 'summer-dress', top: 'bow-blouse' })
      expect(scene.getTransformNodeByName('cosmetic top')?.getChildMeshes()).toHaveLength(0)
    } finally {
      engine.dispose()
    }
  })

  it('filters all three clothing groups and preserves compatible customization when switching', () => {
    const male = { ...defaults, original: false as const, top: 'varsity-jacket', bottom: 'cargo-pants',
      shoes: 'high-tops', hair: 'short', freckles: true, eyewear: 'glasses', backpack: true }
    const female = changeGender(male, 'female')
    expect(female).toEqual({ ...male, gender: 'female', hair: 'bob', top: 'badminton-jersey', bottom: 'skirt', shoes: 'strap-flats' })
    expect(changeGender(female, 'male')).toEqual({ ...male, gender: 'male', hair: 'short', top: 'badminton-jersey' })
    expect(readAppearance(encodeAppearance(female))).toEqual(female)
    expect(changeGender({ ...female, top: 'hoodie', shoes: 'sneakers' }, 'male'))
      .toMatchObject({ top: 'hoodie', bottom: 'cargo-pants', shoes: 'sneakers' })
    for (const gender of ['male', 'female'] as const) {
      const other = gender === 'male' ? female : male
      for (const field of ['top', 'bottom', 'shoes'] as const) {
        const ids = availableStyles(field, gender).map(styleId)
        expect(ids).toContain((gender === 'male' ? male : female)[field])
        if (field !== 'top') expect(ids).not.toContain(other[field])
        expect(ids).toContain(defaults[field])
        for (const draw of [0, .3, .7, .99]) expect(ids).toContain(randomAppearance(() => draw, gender)[field])
      }
    }
  })

  it('filters hair accessories consistently across gender, hair and headwear changes', () => {
    const female = { ...defaults, original: false, gender: 'female' as const, hairAccessory: 'ribbon' }
    expect(allowsHairAccessory('none', female)).toBe(true)
    expect(allowsHairAccessory('ribbon', female)).toBe(true)
    expect(allowsHairAccessory('ribbon', { ...female, hair: 'bald' })).toBe(false)
    expect(allowsHairAccessory('hair-clip', { ...female, headwear: 'cap' })).toBe(false)
    expect(allowsHairAccessory('ribbon', { ...female, headwear: 'sports-headband' })).toBe(false)
    expect(allowsHairAccessory('earrings', { ...female, headwear: 'headphones' })).toBe(false)
    expect(allowsHairAccessory('earrings', female)).toBe(true)
    expect(allowsHairAccessory('earrings', { ...female, gender: 'male' })).toBe(false)
    expect(changeGender(female, 'male').hairAccessory).toBe('none')
    expect(readAppearance(JSON.stringify({ ...female, hair: 'bald' })).hair).toBe('bob')
    expect(randomAppearance(() => .1, 'male').hairAccessory).not.toBe('earrings')
  })

  it('preserves legacy skirt looks and safely replaces incompatible clothing from saved data', () => {
    const legacy = { ...defaults, original: false, gender: undefined, bottom: 'skirt' }
    expect(readAppearance(JSON.stringify(legacy))).toMatchObject({ gender: 'female', bottom: 'skirt' })
    expect(normalizeAppearance({ ...legacy, gender: 'invalid' })).toMatchObject({ gender: 'male', bottom: 'cargo-pants' })
    expect(normalizeAppearance({ ...legacy, bottom: 'jeans' })).toMatchObject({ gender: 'male', bottom: 'jeans' })
  })

  it('keeps the Goku sample in the look, round-trips it and migrates the old switch', () => {
    const goku = { ...defaults, character: 'goku' as const }
    expect(normalizeAppearance(goku)).toEqual(goku)
    expect(normalizeAppearance({ ...goku, character: 'vegeta' })).toEqual(defaults)
    expect(encodeAppearance(goku)).toBe(JSON.stringify(goku))
    expect(readAppearance(encodeAppearance(goku))).toEqual(goku)
    expect(normalizePresenceLook(encodeAppearance(goku))).toBe(encodeAppearance(goku))
    const tall = { ...defaults, build: 'tall' as const, character: 'goku' as const }
    expect(readAppearance(encodeAppearance(tall))).toEqual(tall)
    const custom = { ...defaults, original: false as const, character: 'goku' as const, top: 'hoodie' as const }
    expect(readAppearance(encodeAppearance(custom))).toEqual(custom)
    for (const draw of [0, .3, .7, .99]) expect(randomAppearance(() => draw).character).toBeUndefined()
    const migrated = migrateLegacyGoku(null, '1')
    expect(migrated).toEqual({ appearance: { ...defaults, character: 'goku' }, save: true, clearLegacy: true })
    expect(readAppearance(JSON.stringify(migrated.appearance))).toEqual(migrated.appearance)
    expect(migrateLegacyGoku(null, '0')).toEqual({ appearance: defaults, save: false, clearLegacy: true })
    expect(migrateLegacyGoku(null, null)).toEqual({ appearance: defaults, save: false, clearLegacy: false })
    expect(migrateLegacyGoku(encodeAppearance(goku), '1')).toEqual({ appearance: goku, save: false, clearLegacy: true })
  })

  it('keeps the Harry sample and finish, preserving old saves and multiplayer looks', () => {
    const bright = { ...defaults, character: 'harry' as const, harryFinish: 'bright' as const }
    const muted = { ...defaults, character: 'harry' as const, harryFinish: 'muted' as const }
    expect(normalizeAppearance({ ...defaults, character: 'harry' })).toEqual(bright)
    expect(normalizeAppearance(muted)).toEqual(muted)
    expect(normalizeAppearance({ ...muted, harryFinish: 'chrome' })).toEqual(bright)
    expect(encodeAppearance(bright)).toBe(JSON.stringify(bright))
    expect(readAppearance(encodeAppearance(bright))).toEqual(bright)
    expect(readAppearance(encodeAppearance(muted))).toEqual(muted)
    expect(normalizePresenceLook(encodeAppearance(muted))).toBe(encodeAppearance(muted))
    expect(normalizeAppearance({ ...defaults, harryFinish: 'muted' })).toEqual(defaults)
    expect(normalizeAppearance({ ...defaults, original: false, character: 'harry', harryFinish: 'muted', top: 'hoodie' }))
      .toEqual({ ...defaults, original: false, top: 'hoodie', character: 'harry', harryFinish: 'muted' })
    for (const draw of [0, .3, .7, .99]) expect(randomAppearance(() => draw).character).toBeUndefined()
    const pose = { x: 0, z: 3, yaw: .4, moving: false, action: 'idle' }
    const state = { type: 'club_state', ...pose, look: encodeAppearance(muted) }
    expect(parseClubClientMessage(JSON.stringify(state))).toMatchObject({ look: encodeAppearance(muted) })
    expect(parseClubServerMessage(JSON.stringify({
      type: 'club_player_joined', player: { playerId: 'x', name: 'Player', ...pose, look: encodeAppearance(bright) },
    }))).toMatchObject({ player: { look: encodeAppearance(bright) } })
  })

  it('keeps older club packets valid and bounds the optional look across snapshots and updates', () => {
    const pose = { x: 0, z: 3, yaw: .4, moving: false, action: 'idle' }
    const look = encodeAppearance(randomAppearance(() => .84))
    const state = { type: 'club_state', ...pose }
    expect(JSON.stringify({ ...state, look }).length).toBeLessThan(1024)
    expect(parseClubClientMessage(JSON.stringify(state))).not.toHaveProperty('look')
    expect(parseClubClientMessage(JSON.stringify({ ...state, look }))).toMatchObject({ look })
    expect(parseClubClientMessage(JSON.stringify({ ...state, look: null }))).toMatchObject({ look: null })
    expect(parseClubClientMessage(JSON.stringify({ ...state, look: '<unsafe>' }))).toMatchObject({ look: null })
    expect(normalizePresenceLook('x'.repeat(1025))).toBeNull()
    expect(parseClubServerMessage(JSON.stringify({
      type: 'club_player_joined', player: { playerId: 'x', name: 'Player', ...pose, look },
    }))).toMatchObject({ player: { look } })
  })

  it('keeps both custom sleeves at the voxel shoulders after the original model loads', () => {
    const engine = new NullEngine()
    try {
      const scene = new Scene(engine)
      scene.useRightHandedSystem = true
      const root = new TransformNode('player', scene)
      root.position.set(2, 0, -3)
      root.rotation.y = .65
      const athlete = makeAthlete(scene, makeGeometry(scene), root, true)
      const body = new TransformNode('original body', scene)
      function joint(name: string, parent: TransformNode, x = 0, y = 0) {
        const node = new TransformNode(name, scene)
        node.parent = parent
        node.position.set(x, y, 0)
        node.rotationQuaternion = Quaternion.Identity()
        return node
      }
      const upper = joint('original shoulder', body, .265, .88)
      const lower = joint('original elbow', upper, 0, -.22)
      const hand = joint('original hand', lower, 0, -.18)
      const leftLeg = joint('original left leg', body, -.13)
      const rightLeg = joint('original right leg', body, .13)
      const outfit = { ...defaults, original: false as const, top: 'polo' as const }
      athlete.setAppearance(outfit)
      const sleeve = scene.getMeshByName('racket sleeve')!
      const offSleeve = scene.getMeshByName('off sleeve')!
      function checkShoulders() {
        athlete.walk(1, true, .25)
        const torso = athlete.shoulders.computeWorldMatrix(true)
        // Each beam starts at its shoulder-facing end on the negative local Y axis.
        const racketShoulder = Vector3.TransformCoordinates(new Vector3(0, -.5, 0), sleeve.computeWorldMatrix(true))
        const balanceShoulder = Vector3.TransformCoordinates(
          new Vector3(0, -Math.hypot(.11, .18, .02) / 2, 0), offSleeve.computeWorldMatrix(true),
        )
        expect(Vector3.Distance(racketShoulder, Vector3.TransformCoordinates(new Vector3(.22, .41, 0), torso))).toBeLessThan(.001)
        expect(Vector3.Distance(balanceShoulder, Vector3.TransformCoordinates(new Vector3(-.22, .407, 0), torso))).toBeLessThan(.001)
      }

      checkShoulders()
      athlete.mountTun({
        body, head: joint('head', body), eyes: [], offArm: joint('original balance arm', body),
        arm: { upper, lower, hand },
        legs: [{ leg: leftLeg, foot: joint('left foot', leftLeg) }, { leg: rightLeg, foot: joint('right foot', rightLeg) }],
        setMood() {},
      })
      checkShoulders()
      athlete.setAppearance(defaults)
      expect(athlete.racket.parent).toBe(hand)
      athlete.setAppearance(outfit)
      checkShoulders()
    } finally {
      engine.dispose()
    }
  })

  it('covers both animated thighs for dresses and representative separates', () => {
    const engine = new NullEngine()
    try {
      const scene = new Scene(engine)
      const root = new TransformNode('player', scene)
      const athlete = makeAthlete(scene, makeGeometry(scene), root, true)
      const thighs = scene.meshes.filter(mesh => mesh.name === 'shorts leg')
      expect(thighs).toHaveLength(2)
      const looks = [
        { ...defaults, original: false as const, gender: 'female' as const, dress: 'casual-dress', bottom: 'jeans' },
        { ...defaults, original: false as const, gender: 'female' as const, dress: 'summer-dress' },
        { ...defaults, original: false as const, gender: 'female' as const, dress: 'elegant-dress' },
        { ...defaults, original: false as const, gender: 'female' as const, dress: 'sports-dress' },
        { ...defaults, original: false as const, bottom: 'leggings' },
      ]
      for (const look of looks) {
        athlete.setAppearance(look)
        const coverage = scene.transformNodes.filter(node => node.name === 'cosmetic bottoms')
        expect(coverage).toHaveLength(2)
        for (let step = 0; step < 3; step++) {
          athlete.walk(step * .4, true)
          athlete.pose(step * 90)
          for (const thigh of thighs) {
            const covering = coverage.find(node => node.parent === thigh)
            expect(covering).toBeDefined()
            expect(covering!.getChildMeshes().length).toBeGreaterThan(0)
            expect(covering!.getChildMeshes().every(mesh => mesh.isVisible)).toBe(true)
            expect(covering!.getChildMeshes()[0].material?.name).toBe(look.dress !== 'none' || look.bottom === 'skirt'
              ? 'cosmetic ' + look.skin : 'cosmetic ' + look.bottomColor)
            expect(covering!.getChildMeshes()[0].getBoundingInfo().boundingBox.extendSize.x * 2).toBeCloseTo(look.dress !== 'none' || look.bottom === 'skirt' ? .143 : .198)
          }
        }
      }
    } finally {
      engine.dispose()
    }
  })

  it('keeps the playing pose and equipped racket while rebuilding and disposing cosmetic meshes', () => {
    const engine = new NullEngine()
    try {
      const scene = new Scene(engine)
      scene.useRightHandedSystem = true
      const root = new TransformNode('player', scene)
      root.position.set(2, 0, 1)
      const athlete = makeAthlete(scene, makeGeometry(scene), root, true)
      const equip = new TransformNode('equipped racket', scene)
      equip.parent = athlete.racketMount
      const grip = () => equip.computeWorldMatrix(true).getTranslation().asArray()
      const fallback = scene.getMeshByName('jersey chest')!
      const arm = scene.getMeshByName('forearm')!
      const armMaterial = arm.material
      const baseline = [scene.meshes.length, scene.materials.length, scene.transformNodes.length]
      expect(fallback.isVisible).toBe(true)
      expect(scene.getTransformNodeByName('cosmetic head')).toBeNull()
      athlete.walk(2, true)
      const before = grip()
      const first = randomAppearance(() => .71)
      athlete.setAppearance(first)
      expect(grip()).toEqual(before)
      expect(root.position.asArray()).toEqual([2, 0, 1])
      expect(fallback.isVisible).toBe(false)
      // The outfit brings its own arms.
      expect(arm.isVisible).toBe(false)
      expect(scene.getMeshByName('cosmetic racket forearm')!.isVisible).toBe(true)
      const facing = scene.getTransformNodeByName('cosmetic head')!
      athlete.setExpression('normal', .2, -.1)
      expect(facing.rotation.asArray()).toEqual([-.1, .2, 0])
      athlete.pose(-1000)
      expect(grip()).not.toEqual(before)
      const swinging = grip()
      athlete.setAppearance(changeGender({ ...first, top: 'varsity-jacket', shoes: 'high-tops' }, 'female'))
      expect(grip()).toEqual(swinging)
      expect(equip.parent).toBe(athlete.racketMount)
      expect(facing.isDisposed()).toBe(true)
      athlete.setAppearance(defaults)
      expect(equip.parent).toBe(athlete.racketMount)
      expect(arm.material).toBe(armMaterial)
      expect(fallback.isVisible).toBe(true)
      expect([scene.meshes.length, scene.materials.length, scene.transformNodes.length]).toEqual(baseline)
    } finally {
      engine.dispose()
    }
  })
})
