import { Color3 } from '@babylonjs/core/Maths/math.color'
import { Quaternion, Vector3 } from '@babylonjs/core/Maths/math.vector'
import { CreateGround } from '@babylonjs/core/Meshes/Builders/groundBuilder'
import type { Mesh } from '@babylonjs/core/Meshes/mesh'
import type { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial'
import { TransformNode } from '@babylonjs/core/Meshes/transformNode'
import type { Scene } from '@babylonjs/core/scene'
import type { BlockPattern } from './blockStyle'
import { gymSign } from './gym'
import { makePlazaPaverTexture } from './sunsetSky'
import { approachYaw, driftLat, nextEdgeStuck, pitchAt, pointAt, rockBlocks, rockObstacles, sectorAt, sectorCheckpoints, slopeFactor, streetHalfWidth, trackLength, turnDelta } from './grandPrix'
import type { makeGeometry } from './geometry'
import {
  cityBackLane, cityBridge, cityBuildings, cityEastLane, cityEnterables, cityGarden, cityGardenHedges, cityGate,
  cityLand, cityLanding, cityNorthLand, cityNorthYard, cityProps, citySquare, cityStreet, cityWestLand,
  allotmentPlots, foodStalls, houseSolids, marketStalls, nursingHome, parkLake, pierDeck, pierRails, raceTrack, wallThickness,
} from './walkmap'

type Block = (hex: string, x: number, y: number, z: number, w: number, h: number, d: number, into?: Mesh[], pat?: BlockPattern) => Mesh

export type RaceResult = { seconds: number; place: number; total: number; bestLap?: number; coins?: number }

// Palette for the landward district: sun-faded plaster, teal shutters, terracotta roofs.
const plaster = '#efe0c0'
const plasterWarm = '#f3d9a4'
const ochre = '#c98a55'
const teal = '#2f6f6c'
const timber = '#8a5a3b'
const stone = '#b9ad9d'
const charcoal = '#3c4148'
const terracotta = '#b8503f'
const leafDark = '#2f5a34'
const leafMid = '#4b7f45'
const leafLight = '#6f9c4b'
const water = '#79c1cd'

export function makeCity(scene: Scene, geometry: ReturnType<typeof makeGeometry>, block: Block) {
  const { paint } = geometry
  // Declared before the first person() call below: the interiors block that defines it
  // runs later, and a const there hit the temporal dead zone.
  const residentMat = (hex: string) => paint(`resident ${hex}`, hex)
  const signs: Mesh[] = []
  const windows: Mesh[] = []
  const extra: Mesh[] = []
  const lit = '#ffe3a8'

  // Pavement plate for the district, with a stone quay edge dropping into the sea.
  const landWidth = cityLand.x1 - cityLand.x0
  const landDepth = cityLand.z1 - cityLand.z0
  const landX = (cityLand.x0 + cityLand.x1) / 2
  const landZ = (cityLand.z0 + cityLand.z1) / 2
  const groundMat = paint('city pavement', '#ffffff')
  groundMat.diffuseTexture = makePlazaPaverTexture(scene, 15, 17)
  groundMat.specularColor = Color3.Black()
  const ground = CreateGround('city pavement', { width: landWidth, height: landDepth }, scene)
  ground.position.set(landX, 0.001, landZ)
  ground.material = groundMat
  ground.isPickable = false
  ground.freezeWorldMatrix()
  block(stone, landX, -0.34, landZ, landWidth + 0.5, 0.68, landDepth + 0.5)
  block('#8f8375', landX, -0.7, landZ, landWidth + 0.5, 0.06, landDepth + 0.5)

  // Expansion shell (P2a): pavement plates for the new west and north land.
  for (const rect of [cityWestLand, cityNorthLand]) {
    const width = rect.x1 - rect.x0
    const depth = rect.z1 - rect.z0
    const cx = (rect.x0 + rect.x1) / 2
    const cz = (rect.z0 + rect.z1) / 2
    const plate = CreateGround('city expansion pavement', { width, height: depth }, scene)
    plate.position.set(cx, 0.001, cz)
    plate.material = groundMat
    plate.isPickable = false
    plate.freezeWorldMatrix()
    block(stone, cx, -0.34, cz, width + 0.5, 0.68, depth + 0.5)
  }

  // Roads on the new land: main street runs west, one north avenue, a back lane loop.
  block('#4c5657', -113, 0.012, 29, 114, 0.02, 6.5)
  block('#4c5657', -60, 0.012, 55, 6.5, 0.02, 30)
  block('#4c5657', -113, 0.012, 47, 114, 0.02, 4.5)
  for (const [x, z, name, accent] of [
    [-101, 44, 'CHỢ', '#ffd479'],
    [-101, 26, 'PHỐ ẨM THỰC', '#ff9a3c'],
    [-59, 52, 'HỒ CÔNG VIÊN', '#7ad0ff'],
    [-145, 29, 'BẾN TÀU', '#7ee08a'],
  ] as const) {
    signs.push(gymSign(scene, geometry, name, accent, x, 2.6, z, 2.6, 0.6))
    block('#8d9aa8', x - 1.2, 1.05, z, 0.16, 2.1, 0.16)
    block('#8d9aa8', x + 1.2, 1.05, z, 0.16, 2.1, 0.16)
  }

  // P3a wave 1 visuals: market and food stalls, vendors and string lights.
  {
    for (const [index, rect] of marketStalls.entries()) {
      const cx = (rect.x0 + rect.x1) / 2
      const cz = (rect.z0 + rect.z1) / 2
      for (const dx of [-1.1, 1.1]) block('#8a5a3b', cx + dx, 0.7, cz, 0.14, 1.4, 0.14)
      block('#a9704a', cx, 0.9, cz, 2.2, 0.12, 1.6)
      block(index % 2 ? '#e46f6f' : '#7ad0ff', cx, 1.7, cz, 2.4, 0.14, 1.9)
      for (let crate = 0; crate < 2; crate++) block('#c98a4b', cx - 0.6 + crate * 1.2, 0.3, cz + 0.7, 0.5, 0.5, 0.5)
      for (let pile = 0; pile < 5; pile++) {
        block(['#ff9a3c', '#d34b3f', '#ffe08a', '#9fd06b', '#f2a7c3'][pile], cx - 0.6 + pile * 0.3, 1.02, cz - 0.2, 0.18, 0.18, 0.18)
      }
    }
    person(-95, 33.2, '#a8c9a0', '#3c4148', 0)
    for (const [index, rect] of foodStalls.entries()) {
      const cx = (rect.x0 + rect.x1) / 2
      const cz = (rect.z0 + rect.z1) / 2
      block('#8a5a3b', cx, 0.65, cz, 2.0, 0.1, 2.2)
      block('#6d675e', cx, 0.35, cz, 1.8, 0.6, 2.0)
      block('#e8b23f', cx, 1.5, cz, 2.2, 0.12, 2.4)
      if (index === 0) for (let roll = 0; roll < 4; roll++) block('#f2e6cf', cx - 0.5 + roll * 0.34, 0.85, cz - 0.4, 0.26, 0.18, 0.5)
      if (index === 1) for (const pot of [-0.5, 0, 0.5]) block('#9aa3a0', cx + pot, 0.85, cz, 0.34, 0.3, 0.34)
      if (index === 2) {
        block('#6d6a63', cx + 0.5, 0.8, cz, 0.4, 0.5, 0.4)
        block('#d3f65a', cx + 0.5, 1.1, cz, 0.2, 0.2, 0.2)
      }
      for (const stool of [-0.7, 0.7]) block('#5d4029', cx + stool, 0.22, cz - 1.4, 0.3, 0.44, 0.3)
    }
    person(-57.5, 52.0, '#e6c08b', '#4b5f7d', Math.PI / 2)
    // String lights sagging over the food street.
    for (let z = 47; z <= 61; z += 4.5) {
      for (const side of [-1, 1]) block('#6d6a63', -60 + side * 3.6, 2.2, z, 0.16, 4.4, 0.16)
      for (let i = 0; i <= 8; i++) {
        const t = i / 8
        const sag = Math.sin(t * Math.PI) * 0.5
        block('#ffe3a8', -60 - 3.6 + t * 7.2, 4.3 - sag, z, 0.14, 0.14, 0.14)
      }
    }
  }

  // P3b: park lake with ducks and picnic, plus the small pier and its boat.
  {
    const lakeX = (parkLake.x0 + parkLake.x1) / 2
    const lakeZ = (parkLake.z0 + parkLake.z1) / 2
    const lakeW = parkLake.x1 - parkLake.x0
    const lakeD = parkLake.z1 - parkLake.z0
    block('#3f7f8a', lakeX, 0.02, lakeZ, lakeW, 0.03, lakeD)
    for (const [dx, dz, w, d] of [[0, -1, lakeW + 0.6, 0.3], [0, 1, lakeW + 0.6, 0.3], [-1, 0, 0.3, lakeD + 0.6], [1, 0, 0.3, lakeD + 0.6]] as const) {
      block('#b9b0a0', lakeX + dx * (lakeW / 2), 0.06, lakeZ + dz * (lakeD / 2), w, 0.12, d)
    }
    for (const [dx, dz] of [[-4, 2], [5, -3]] as const) {
      block('#f4efe3', lakeX + dx, 0.12, lakeZ + dz, 0.4, 0.22, 0.5)
      block('#e8b23f', lakeX + dx, 0.18, lakeZ + dz - 0.28, 0.16, 0.16, 0.16)
      block('#f4efe3', lakeX + dx, 0.28, lakeZ + dz - 0.2, 0.14, 0.18, 0.14)
    }
    for (const [bx, bz] of [[-99, 54], [-121, 62]] as const) {
      block('#8a5a3b', bx, 0.28, bz, 1.6, 0.12, 0.4)
      block('#8a5a3b', bx, 0.5, bz - 0.16, 1.6, 0.3, 0.1)
      for (const seat of [-0.6, 0.6]) block('#5d4029', bx + seat, 0.14, bz, 0.12, 0.28, 0.36)
    }
    block('#d34b3f', -110, 0.02, 58, 2.0, 0.02, 1.6)
    block('#a9704a', -109.2, 0.18, 58.5, 0.5, 0.28, 0.4)
    const px = (pierDeck.x0 + pierDeck.x1) / 2
    const pz = (pierDeck.z0 + pierDeck.z1) / 2
    block('#b78351', px, 0.04, pz, pierDeck.x1 - pierDeck.x0, 0.08, pierDeck.z1 - pierDeck.z0)
    for (let x = pierDeck.x0; x <= pierDeck.x1; x += 1.6) {
      for (const z of [pierDeck.z0 + 0.3, pierDeck.z1 - 0.3]) block('#5d4029', x, -0.4, z, 0.2, 0.9, 0.2)
    }
    for (const rail of pierRails) {
      block('#8a5a3b', (rail.x0 + rail.x1) / 2, 0.5, (rail.z0 + rail.z1) / 2, rail.x1 - rail.x0, 0.08, 0.12)
    }
    block('#8a5a3b', -175, 0.05, 45.5, 4.0, 0.4, 1.6)
    block('#d3a166', -175, 0.3, 45.5, 4.2, 0.16, 1.8)
    block('#6d6a63', -175, 1.0, 45.5, 0.14, 1.6, 0.14)
    block('#fff8e8', -174.4, 1.1, 45.5, 1.0, 1.0, 0.06)
    block('#8a5a3b', -176, 0.3, 39.0, 1.4, 0.12, 0.4)
    signs.push(gymSign(scene, geometry, 'BẾN TÀU NHỎ', '#7ee08a', -172, 2.2, 41, 2.4, 0.6, Math.PI / 2))
  }

  // P4a: sports corner (half-court, ping-pong, keeper) and allotment gardens.
  {
    block('#5f8f6a', -140, 0.02, 55, 8, 0.02, 8)
    for (const z of [51.5, 58.5]) block('#f4efe3', -140, 0.03, z, 8, 0.012, 0.08)
    for (const x of [-143.8, -136.2]) block('#f4efe3', x, 0.03, 55, 0.08, 0.012, 7)
    block('#f4efe3', -140, 0.03, 55, 0.08, 0.012, 7)
    for (const side of [-1, 1]) block('#6d6a63', -140 + side * 4, 1.1, 55, 0.14, 2.2, 0.14)
    block('#e8e2d2', -140, 1.3, 55, 8, 0.9, 0.04)
    block('#8a5a3b', -140, 0.35, 50, 2.0, 0.14, 0.4)
    block('#3f6b8a', -132, 0.7, 55, 2.6, 0.1, 1.5)
    block('#e8e2d2', -132, 0.76, 55, 2.6, 0.02, 0.05)
    for (const dx of [-1.1, 1.1]) for (const dz of [-0.6, 0.6]) block('#5d4029', -132 + dx, 0.35, 55 + dz, 0.1, 0.7, 0.1)
    block('#d34b3f', -133.4, 0.82, 55.5, 0.3, 0.05, 0.4)
    block('#d34b3f', -130.6, 0.82, 54.5, 0.3, 0.05, 0.4)
    person(-137, 52.5, '#a8c9a0', '#3c4148', 0)
    for (const plot of allotmentPlots) {
      const cx = (plot.x0 + plot.x1) / 2
      const cz = (plot.z0 + plot.z1) / 2
      block('#6b4b32', cx, 0.08, cz, plot.x1 - plot.x0, 0.16, plot.z1 - plot.z0)
      for (let i = -2; i <= 2; i++) block('#7ee08a', cx + i * 0.9, 0.2, cz, 0.2, 0.18, 0.2)
    }
    block('#8d9aa8', -66, 0.2, 68, 0.4, 0.4, 0.4)
    block('#7ad0ff', -66, 0.45, 68, 0.3, 0.1, 0.1)
  }

  // P4b: residential lane houses and the event stage by the lake.
  {
    const plaster = ['#e8d9b8', '#d9c3a0', '#cfd9c2']
    for (const [index, rect] of houseSolids.entries()) {
      const cx = (rect.x0 + rect.x1) / 2
      const cz = (rect.z0 + rect.z1) / 2
      block(plaster[index % plaster.length], cx, 1.5, cz, 5, 3.0, 4.5)
      block('#b05a45', cx, 3.15, cz, 5.4, 0.3, 4.9)
      block('#5d3829', cx + 1.8, 3.6, cz - 1.2, 0.5, 1.2, 0.5)
      block('#6b4b32', cx, 0.8, cz + 2.30, 1.0, 1.6, 0.1)
      block('#9ec6e0', cx - 1.5, 1.9, cz + 2.30, 0.9, 0.9, 0.08)
      block('#8d9aa8', cx + 2.6, 0.3, cz + 2.6, 0.18, 0.6, 0.18)
      block('#d34b3f', cx + 2.6, 0.7, cz + 2.6, 0.22, 0.22, 0.22)
    }
    person(-147, 24.8, '#d9a27c', '#4b5f7d', 0)
    person(-147, 31.8, '#e6c08b', '#3c4148', 0)
    block('#6b4b32', -90, 0.25, 60, 8, 0.5, 4)
    block('#5d4029', -90, 0.6, 61.8, 8, 0.2, 0.4)
    block('#a9704a', -90, 1.4, 62.2, 8, 2.4, 0.3)
    signs.push(gymSign(scene, geometry, 'SÂN KHẤU BÌNH MINH', '#ffdc79', -90, 2.9, 62.1, 4.2, 0.7))
    for (const side of [-1, 1]) {
      block('#3c4148', -90 + side * 4.4, 1.0, 60.5, 0.8, 2.0, 0.8)
      block('#6d6a63', -90 + side * 4.4, 2.0, 60.5, 0.5, 0.4, 0.5)
    }
    for (const z of [57.2, 56.0]) block('#8a5a3b', -90, 0.3, z, 5, 0.12, 0.4)
    person(-91.5, 60.2, '#e8a7b8', '#3c4148', Math.PI)
    person(-88.5, 60.2, '#8fd0c0', '#4b5f7d', Math.PI)
  }

  // Street: dark asphalt with light kerbs, a dashed centre line and a crosswalk at the bridge landing.
  const roadX = (cityStreet.x0 + cityStreet.x1) / 2
  const streetWidth = cityStreet.x1 - cityStreet.x0
  const roadZ = (cityStreet.z0 + cityStreet.z1) / 2
  const roadDepth = cityStreet.z1 - cityStreet.z0
  block(charcoal, roadX, 0.006, roadZ, streetWidth, 0.02, roadDepth - 2.6)
  block('#5b5952', roadX, 0.018, roadZ, streetWidth - 0.3, 0.012, roadDepth - 3.2)
  for (const side of [-1, 1]) block('#d9cdb8', roadX, 0.03, roadZ + side * 1.55, streetWidth - 0.3, 0.02, 0.09)
  for (let x = cityStreet.x0 + 2; x < cityStreet.x1 - 2; x += 2.6) {
    block('#e6c46d', x, 0.03, roadZ, 1.35, 0.02, 0.09)
  }
  for (let i = -4; i <= 4; i++) block('#e9e2d2', -38.4, 0.032, roadZ + i * 0.62, 1.5, 0.018, 0.34)

  // Back lane behind the shops and the east lane that closes the loop to the bridge landing.
  for (const lane of [cityBackLane, cityEastLane]) {
    const laneX = (lane.x0 + lane.x1) / 2
    const laneZ = (lane.z0 + lane.z1) / 2
    block('#cbbfa6', laneX, 0.008, laneZ, lane.x1 - lane.x0, 0.016, lane.z1 - lane.z0)
    block('#bdb098', laneX, 0.012, laneZ, lane.x1 - lane.x0 - 0.2, 0.008, lane.z1 - lane.z0 - 0.2)
  }
  // Laundry lines and crates give the back lane a lived-in feel.
  for (const [x, z] of [[-63.5, 10.8], [-50.4, 10.2], [-40.2, 11.2]] as const) {
    block(timber, x, 1.5, z, 0.12, 3.0, 0.12)
    block(timber, x + 2.2, 1.5, z, 0.12, 3.0, 0.12)
    block('#d8d2c4', x + 1.1, 2.86, z, 2.3, 0.05, 0.05)
    for (let cloth = 0; cloth < 4; cloth++) {
      block(['#e8d27a', '#cfe2f3', '#f2a7c3', '#d9efb0'][cloth], x + 0.4 + cloth * 0.5, 2.45, z, 0.34, 0.72, 0.04)
    }
    block('#b06a4a', x + 1.5, 0.22, z + 0.35, 0.55, 0.44, 0.55)
    block('#8a5a3b', x + 1.5, 0.48, z + 0.35, 0.6, 0.1, 0.6)
  }

  // Footbridge over the water, with plank decking, pilings and open railings.
  const bridgeZ = (cityBridge.z0 + cityBridge.z1) / 2
  const bridgeWidth = cityBridge.z1 - cityBridge.z0
  block(timber, (cityBridge.x0 + cityBridge.x1) / 2, -0.06, bridgeZ, cityBridge.x1 - cityBridge.x0 + 0.4, 0.2, bridgeWidth + 0.3)
  for (let x = cityBridge.x0 + 0.4; x < cityBridge.x1; x += 0.92) {
    block('#a9704a', x, 0.05, bridgeZ, 0.78, 0.035, bridgeWidth - 0.2)
  }
  for (const z of [cityBridge.z0 + 0.1, cityBridge.z1 - 0.1]) {
    block('#c9b48b', (cityBridge.x0 + cityBridge.x1) / 2, 1.02, z, cityBridge.x1 - cityBridge.x0, 0.1, 0.11)
    block('#8c6b51', (cityBridge.x0 + cityBridge.x1) / 2, 0.5, z, cityBridge.x1 - cityBridge.x0, 0.09, 0.09)
    for (let x = cityBridge.x0 + 0.5; x <= cityBridge.x1 - 0.3; x += 1.35) {
      block(teal, x, 0.55, z, 0.1, 1.0, 0.1)
    }
  }
  for (let x = cityBridge.x0 + 1.6; x < cityBridge.x1; x += 4.2) {
    for (const z of [cityBridge.z0 + 0.35, cityBridge.z1 - 0.35]) {
      block('#6f5a48', x, -0.52, z, 0.3, 1.25, 0.3)
    }
  }
  // Warm bridge lamps on alternating sides, outside the walking width.
  for (const [x, z] of [[-20.4, cityBridge.z0 - 0.12], [-26.8, cityBridge.z1 + 0.12], [-33.2, cityBridge.z0 - 0.12]] as const) {
    block(teal, x, 1.55, z, 0.12, 1.15, 0.12)
    block(lit, x, 2.18, z, 0.26, 0.26, 0.26, windows)
  }

  // City gate arch in the club's left rail: two stone piers and a "KHU PHỐ" lintel sign.
  for (const z of [-1, 1]) {
    block(stone, cityGate.x, 1.28, cityGate.z0 + (z > 0 ? 3.8 : 0), 0.34, 1.2, 0.4)
    block(ochre, cityGate.x, 2.35, cityGate.z0 + (z > 0 ? 3.8 : 0), 0.28, 1.0, 0.34)
  }
  block(teal, cityGate.x, 3.1, (cityGate.z0 + cityGate.z1) / 2, 0.3, 0.34, cityGate.z1 - cityGate.z0 + 0.9)
  signs.push(gymSign(scene, geometry, 'KHU PHỐ BÌNH MINH', '#d7ef9e',
    cityGate.x + 0.18, 3.12, (cityGate.z0 + cityGate.z1) / 2, 3.4, 0.62, Math.PI / 2))

  // --- Shops along the street ---
  const palette: Record<string, { body: string; trim: string; sign: string; accent: string }> = {
    grocery: { body: '#a8c9a0', trim: teal, sign: 'TẠP HOÁ', accent: '#d9efb0' },
    pho: { body: '#d9a27c', trim: '#7c3f2c', sign: 'QUÁN PHỞ CÔ BA', accent: '#ffe1b3' },
    apartments: { body: '#9db3cf', trim: '#4b5f7d', sign: 'CHUNG CƯ SÔNG XANH', accent: '#dfeaff' },
    cafe: { body: '#e6c08b', trim: timber, sign: 'CÀ PHÊ SÓNG', accent: '#ffe9c2' },
  }
  for (const building of cityBuildings) {
    const style = palette[building.id]
    const width = building.x1 - building.x0
    const depth = building.z1 - building.z0
    const cx = (building.x0 + building.x1) / 2
    const cz = (building.z0 + building.z1) / 2
    const north = building.z1 < 30 // facade looks toward +z (the street)
    const faceZ = north ? building.z1 + 0.02 : building.z0 - 0.02
    const front = north ? 1 : -1
    const shell = cityEnterables.find((entry) => entry.id === building.id)
    if (shell) {
      // Hollow shop: floor, walls around a door gap, and a ceiling under the roof.
      block('#d8c8a8', cx, 0.04, cz, width - 0.2, 0.08, depth - 0.2)
      block(style.body, cx, building.height - 0.14, cz, width, 0.28, depth)
      for (const wall of shell.walls) {
        block(style.body, (wall.x0 + wall.x1) / 2, building.height / 2, (wall.z0 + wall.z1) / 2,
          wall.x1 - wall.x0, building.height, wall.z1 - wall.z0)
        block(style.trim, (wall.x0 + wall.x1) / 2, 0.32, (wall.z0 + wall.z1) / 2,
          wall.x1 - wall.x0 + 0.02, 0.64, wall.z1 - wall.z0 + 0.02)
      }
      // Lintel above the open door and a welcome mat inside it.
      const door = shell.door
      const doorX = door.side === 'east' || door.side === 'west' ? cx : door.at
      const doorZ = door.side === 'east' || door.side === 'west' ? door.at : cz
      block(style.trim, doorX, 2.72, doorZ, door.side === 'east' || door.side === 'west' ? wallThickness : door.width, 0.36,
        door.side === 'east' || door.side === 'west' ? door.width : wallThickness)
      block('#8a6b4f', doorX, 0.06, doorZ, door.side === 'east' || door.side === 'west' ? 0.8 : door.width - 0.3, 0.02,
        door.side === 'east' || door.side === 'west' ? door.width - 0.3 : 0.8)
    } else {
      block(style.body, cx, building.height / 2, cz, width, building.height, depth)
      block(style.trim, cx, 0.32, cz, width + 0.08, 0.64, depth + 0.08)
    }
    block('#6d675e', cx, building.height + 0.09, cz, width + 0.42, 0.18, depth + 0.42)
    block(style.trim, cx, building.height - 0.5, cz, width + 0.06, 0.14, depth + 0.06)
    // The apartment block gets three rows of lit windows; shops keep their shopfront glass.
    if (building.id === 'apartments') {
      for (let row = 0; row < 3; row++) {
        const y = 2.8 + row * 3.4
        const columns = Math.max(3, Math.floor(width / 2.6))
        for (let column = 0; column < columns; column++) {
          const x = building.x0 + (column + 0.5) * (width / columns)
          block('#2f3a44', x, y, faceZ + front * 0.03, 1.06, 1.42, 0.06)
          block(lit, x, y, faceZ + front * 0.07, 0.86, 1.2, 0.05, windows)
          block(style.trim, x, y + 0.75, faceZ + front * 0.1, 1.16, 0.1, 0.1)
        }
      }
    }
    // Shopfront: an open doorway for enterable shops, canopy and hanging sign.
    if (shell) {
      const half = shell.door.width / 2
      for (const side of [-1, 1]) {
        block('#33403f', cx + side * (half + 0.12), 1.22, faceZ + front * 0.05, 0.24, 2.44, 0.1)
      }
      block('#33403f', cx, 2.5, faceZ + front * 0.05, shell.door.width + 0.48, 0.2, 0.1)
    } else {
      block('#33403f', cx, 1.22, faceZ + front * 0.05, 1.5, 2.44, 0.08)
      block('#8a6b4f', cx, 1.22, faceZ + front * 0.09, 1.24, 2.2, 0.05)
    }
    block(style.trim, cx, 2.62, faceZ + front * 0.42, width * 0.86, 0.1, 0.95)
    for (let stripe = 0; stripe < Math.floor(width * 0.86 / 0.62); stripe++) {
      if (stripe % 2) block('#f2e6cf', building.x0 + width * 0.07 + stripe * 0.62 + 0.3, 2.7, faceZ + front * 0.42, 0.6, 0.05, 0.92)
    }
    signs.push(gymSign(scene, geometry, style.sign, style.accent, cx, 3.34, faceZ + front * 0.33, width * 0.72, 0.66, north ? 0 : Math.PI))
    // Rooftop water tank / plant for a lived-in skyline.
    if (building.id === 'apartments') {
      block('#8d9aa8', cx + 2.6, building.height + 1.15, cz, 1.8, 1.9, 1.8)
      block('#5f6c79', cx + 2.6, building.height + 2.15, cz, 1.95, 0.16, 1.95)
      block('#8d9aa8', cx - 3.4, building.height + 0.85, cz, 1.1, 1.3, 1.1)
    } else {
      block('#9a8b76', cx - width * 0.3, building.height + 0.55, cz, 0.85, 0.9, 0.85)
      block('#b05a45', cx - width * 0.3, building.height + 1.06, cz, 0.95, 0.12, 0.95)
    }
  }

  // --- Interiors: the shops and the nursing-home lobby, with people living in them ---
  const interiorOf = (id: (typeof cityEnterables)[number]['id']) => cityEnterables.find((entry) => entry.id === id)!.interior
  const walkers: { root: TransformNode; x0: number; x1: number; z0: number; z1: number; speed: number; phase: number }[] = []
  function person(x: number, z: number, shirt: string, pants: string, yaw = 0, skinTone = '#e8b98f', hairTone = '#3a2a22') {
    const root = new TransformNode('city resident', scene)
    const part = (hex: string, px: number, py: number, pz: number, w: number, h: number, d: number) => {
      const mesh = geometry.box('resident part', px, py, pz, w, h, d, residentMat(hex))
      mesh.parent = root
      return mesh
    }
    part(pants, -0.14, 0.38, 0, 0.22, 0.76, 0.28)
    part(pants, 0.14, 0.38, 0, 0.22, 0.76, 0.28)
    part('#3c4148', -0.14, 0.07, 0.06, 0.24, 0.14, 0.36)
    part('#3c4148', 0.14, 0.07, 0.06, 0.24, 0.14, 0.36)
    part(shirt, 0, 1.02, 0, 0.56, 0.56, 0.32)
    part(skinTone, -0.35, 0.96, 0, 0.16, 0.5, 0.18)
    part(skinTone, 0.35, 0.96, 0, 0.16, 0.5, 0.18)
    part(skinTone, 0, 1.48, 0, 0.4, 0.4, 0.36)
    part(hairTone, 0, 1.68, -0.02, 0.42, 0.12, 0.38)
    root.position.set(x, 0, z)
    root.rotation.y = yaw
    extra.push(...root.getChildMeshes() as Mesh[])
    return root
  }
  function walker(x: number, z0: number, z1: number, shirt: string, pants: string, speed: number, phase: number) {
    const root = person(x, z0, shirt, pants)
    walkers.push({ root, x0: x, x1: x, z0, z1, speed, phase })
  }
  // Waypoint walker for a straight segment (used by the street cart and the park kid).
  function pathWalker(x0: number, z0: number, x1: number, z1: number, shirt: string, pants: string, speed: number, phase: number) {
    const root = person(x0, z0, shirt, pants)
    walkers.push({ root, x0, x1, z0, z1, speed, phase })
    return root
  }
  const lamp = (x: number, z: number, y = 3.4) => block(lit, x, y, z, 0.34, 0.16, 0.34, windows)

  // Tạp hoá: shelves of goods, crates and a shopkeeper behind the counter.
  {
    const room = interiorOf('grocery')
    for (let shelf = 0; shelf < 3; shelf++) {
      const y = 0.62 + shelf * 0.66
      for (const side of [0, 1]) {
        const z = room.z0 + 1.1 + side * 1.6
        block(timber, room.x0 + 1.8, y, z, 3.0, 0.1, 0.4)
        for (let item = 0; item < 8; item++) {
          block(['#d9efb0', '#f2a7c3', '#ffe08a', '#cfe2f3'][(item + shelf) % 4],
            room.x0 + 0.5 + item * 0.38, y + 0.22, z, 0.26, 0.32, 0.24)
        }
      }
    }
    for (let crate = 0; crate < 4; crate++) {
      block('#a9704a', room.x0 + 0.45, 0.22 + (crate % 2) * 0.42, room.z1 - 1.4 - Math.floor(crate / 2) * 0.7,
        0.62, 0.4, 0.62)
      block('#cfe2f3', room.x0 + 0.45, 0.44 + (crate % 2) * 0.42, room.z1 - 1.4 - Math.floor(crate / 2) * 0.7,
        0.5, 0.1, 0.5)
    }
    person(-50.6, 19.9, '#a8c9a0', '#3c4148', Math.PI)
    block('#8a5a3b', -50.6, 0.52, 20.8, 2.4, 1.04, 0.6)
    block(timber, -50.6, 1.06, 20.8, 2.5, 0.1, 0.7)
    block('#f2e6cf', -50.2, 1.14, 20.8, 0.5, 0.08, 0.4)
    block('#3c4148', -51.0, 1.2, 20.8, 0.3, 0.22, 0.3)
    lamp(-48.8, 20.2)
    lamp(-50.6, 23.2)
    walker(-47.2, 18.2, 23.2, '#e8d27a', '#4b5f7d', 0.5, 1.2)
  }

  // Quán phở: tables, stools, a steaming pot and the cook.
  {
    const room = interiorOf('pho')
    for (const [x, z] of [[-43.6, 19.5], [-39.7, 19.5], [-43.6, 23.0]] as const) {
      block('#a9704a', x, 0.62, z, 1.0, 0.1, 0.8)
      block('#8a5a3b', x, 0.31, z, 0.18, 0.62, 0.18)
      for (const side of [-1, 1]) {
        block('#5d4029', x + side * 0.72, 0.28, z, 0.3, 0.56, 0.3)
        block('#5d4029', x, 0.28, z + side * 0.58, 0.3, 0.56, 0.3)
      }
      block('#f2e6cf', x, 0.72, z, 0.7, 0.04, 0.52)
      block('#e8e2d2', x - 0.2, 0.78, z, 0.16, 0.12, 0.16)
    }
    block('#8a5a3b', -43.5, 1.02, 20.8, 2.8, 0.1, 0.6)
    block('#6d675e', -43.5, 0.5, 20.8, 2.6, 1.0, 0.5)
    block('#9aa3a0', -42.6, 1.3, 20.8, 0.7, 0.46, 0.7)
    block('#e8e2d2', -42.6, 1.58, 20.8, 0.72, 0.1, 0.72)
    block('#f4efe3', -42.6, 1.85, 20.8, 0.2, 0.5, 0.2, windows)
    person(-43.5, 19.9, '#d9a27c', '#f2e6cf', Math.PI)
    lamp(-41.5, 20.4)
    lamp(-43.4, 22.6)
    walker(-39.9, 18.6, 22.6, '#cfe2f3', '#3c4148', 0.42, 2.4)
  }

  // Cà phê Sóng: a counter, espresso machine and window tables.
  {
    const room = interiorOf('cafe')
    block(timber, -44.8, 1.02, 37.7, 2.8, 0.1, 0.6)
    block('#6d675e', -44.8, 0.5, 37.7, 2.6, 1.0, 0.5)
    block('#9aa3a0', -45.3, 1.28, 37.7, 0.8, 0.42, 0.5)
    block('#3c4148', -43.7, 1.24, 37.7, 0.5, 0.32, 0.4)
    for (const [x, z] of [[-44.6, 35.0], [-40.6, 35.0], [-44.6, 38.4]] as const) {
      block('#a9704a', x, 0.66, z, 0.8, 0.1, 0.8)
      block('#8a5a3b', x, 0.33, z, 0.16, 0.66, 0.16)
      for (const side of [-1, 1]) block('#5d4029', x + side * 0.5, 0.5, z, 0.32, 0.1, 0.32)
    }
    person(-44.8, 38.6, '#e6c08b', '#4b5f7d', Math.PI)
    lamp(-42.7, 35.4)
    lamp(-41.4, 38.6)
    walker(-45.4, 34.2, 38.6, '#f2a7c3', '#3c4148', 0.4, 0.4)
  }

  // Viện dưỡng lão: a lobby with reception, waiting benches, plants and residents.
  {
    const room = interiorOf('nursing')
    block(timber, -69.7, 1.05, 28.9, 0.6, 0.1, 4.0)
    block('#8a5a3b', -69.7, 0.52, 28.9, 0.55, 1.04, 3.9)
    block('#f2e6cf', -69.4, 1.12, 28.9, 0.06, 0.32, 1.2)
    block('#cfe2f3', -69.4, 1.12, 27.6, 0.06, 0.5, 0.7)
    for (const z of [24.2, 31.2, 26.2]) {
      block('#a9704a', -65.2, 0.46, z, 2.0, 0.12, 0.6)
      block('#a9704a', -65.2, 0.78, z + 0.27, 2.0, 0.44, 0.1)
      for (const side of [-1, 1]) block('#5d4029', -65.2 + side * 0.8, 0.22, z, 0.14, 0.44, 0.5)
    }
    for (const [x, z] of [[-70.4, 22.0], [-64.0, 32.2], [-68.8, 32.5]] as const) {
      block('#b06a4a', x, 0.24, z, 0.5, 0.48, 0.5)
      block(leafDark, x, 0.62, z, 0.7, 0.3, 0.7)
      block(leafLight, x, 0.82, z, 0.44, 0.18, 0.44)
    }
    // Dining and reading corners fill the wider west half of the lobby.
    for (const [x, z] of [[-77.5, 24.0], [-77.5, 27.5], [-77.5, 31.0], [-73.5, 24.0], [-73.5, 31.0]] as const) {
      block('#a9704a', x, 0.62, z, 1.2, 0.1, 0.9)
      block('#8a5a3b', x, 0.3, z, 0.16, 0.6, 0.16)
      for (const side of [-1, 1]) {
        block('#5d4029', x + side * 0.8, 0.28, z, 0.3, 0.56, 0.3)
        block('#5d4029', x, 0.28, z + side * 0.65, 0.3, 0.56, 0.3)
      }
      block('#f2e6cf', x, 0.7, z, 0.7, 0.04, 0.5)
    }
    // Bookshelf along the west wall.
    block('#8a5a3b', -81.55, 1.1, 28.0, 0.4, 2.2, 4.0)
    for (let shelf = 0; shelf < 4; shelf++) {
      block('#a9704a', -81.5, 0.4 + shelf * 0.5, 28.0, 0.3, 0.08, 3.7)
      for (let book = 0; book < 8; book++) {
        block(['#d9efb0', '#f2a7c3', '#ffe08a', '#cfe2f3'][book % 4],
          -81.44, 0.55 + shelf * 0.5, 26.5 + book * 0.4, 0.14, 0.3, 0.18)
      }
    }
    // Residents sitting, chatting and doing the rounds.
    person(-77.0, 25.2, '#b76f8a', '#5a4a63', Math.PI / 2, '#d8a878', '#dcdcdc')
    person(-74.2, 30.0, '#5f8fc4', '#3c4148', -Math.PI / 2, '#c98a55', '#dcdcdc')
    person(-66.6, 24.2, '#b76f8a', '#5a4a63', Math.PI / 2, '#d8a878', '#dcdcdc')
    person(-66.7, 31.2, '#5f8fc4', '#3c4148', -Math.PI / 2, '#c98a55', '#dcdcdc')
    person(-64.6, 26.4, '#d97b5a', '#4b5f7d', 0, '#e8b98f', '#8a5a3b')
    person(-70.2, 28.9, '#e8e2d2', '#2f6f6c', Math.PI / 2)
    walker(-68.0, 22.4, 31.8, '#cbe86b', '#3c4148', 0.34, 0.0)
    walker(-65.6, 31.4, 23.0, '#cfe2f3', '#5a4a63', 0.28, 1.7)
    block('#f2e6cf', -63.35, 1.6, 25.4, 0.06, 1.2, 1.6)
    for (let paper = 0; paper < 3; paper++) {
      block(['#d9efb0', '#ffe3a8', '#cfe2f3'][paper], -63.31, 1.78 - paper * 0.32, 25.4, 0.03, 0.24, 0.9)
    }
    lamp(-68.2, 25.2)
    lamp(-68.2, 30.6)
    lamp(-65.0, 28.0, 3.5)
  }

  // Chị bán chè pushes her cart along the street; Bin loops around the north park.
  {
    const che = pathWalker(-38, 29, -52, 29, '#e8a7b8', '#5d4029', 0.35, 0.8)
    const cartWood = residentMat('#c98a4b')
    const canopy = residentMat('#e46f6f')
    for (const mesh of [
      geometry.box('che cart', 0, 0.5, 0.7, 0.9, 0.7, 1.3, cartWood),
      geometry.box('che canopy', 0, 1.2, 0.7, 1.05, 0.1, 1.45, canopy),
      geometry.box('che pot', 0, 0.95, 0.55, 0.5, 0.35, 0.5, residentMat('#d9d2c2')),
    ]) {
      mesh.parent = che
      extra.push(mesh)
    }
  }
  pathWalker(-68, 41, -64, 37, '#8fd0c0', '#3c4148', 0.8, 1.7)

  // --- Binh Minh Grand Prix: floating ribbon, rails, girders, gantry and sector signs ---
  const gpStats = { slabs: 0, railParts: 0, coins: [] as number[] }
  const coinMeshes: Mesh[] = []
  {
    const length = trackLength()
    const step = 2
    let slabs = 0
    let railParts = 0
    // Each slab is a true 3 m ribbon segment pitched along the deck, so the
    // road never bulges sideways into a building, tree or hedge on diagonals.
    const deckQuat = (yaw: number, pitch: number) =>
      Quaternion.RotationAxis(Vector3.Up(), yaw).multiply(Quaternion.RotationAxis(Vector3.Right(), -pitch))
    for (let s = 0; s < length; s += step) {
      const a = pointAt(s)
      const b = pointAt(s + step)
      const elevated = a.y > 1
      const mx = (a.x + b.x) / 2
      const mz = (a.z + b.z) / 2
      const my = (a.y + b.y) / 2
      const segLen = Math.hypot(b.x - a.x, b.y - a.y, b.z - a.z) + 0.6
      const quat = deckQuat(a.yaw, pitchAt(s + step / 2))
      const slab = block(elevated ? '#5f6b6d' : '#c9c1b0', mx, my, mz, 3, 0.18, segLen)
      slab.rotationQuaternion = quat
      slabs++
      // Deep edge girders under the deck make the ribbon self-supporting:
      // the sky track floats with no ground pillars at all, so nothing
      // stands in the streets, squares or gates below.
      if (a.y > 2.5) {
        for (const side of [-1.32, 1.32]) {
          const girder = block('#4b5f6d', mx + Math.cos(a.yaw) * side, my - 0.5, mz - Math.sin(a.yaw) * side, 0.3, 0.65, segLen)
          girder.rotationQuaternion = quat
        }
        railParts += 2
      }
      if (elevated) {
        for (const side of [-1.5, 1.5]) {
          const rail = block('#d3f65a', mx + Math.cos(a.yaw) * side, my + 0.34, mz - Math.sin(a.yaw) * side, 0.14, 0.5, segLen)
          rail.rotationQuaternion = quat
        }
        railParts += 2
      }
    }
    // No ground pillars anywhere: the girder ribbon floats over streets,
    // squares, the lake and the sea, leaving every walkway below clear.
    // Start gantry over the start line with a chequered line, square to the
    // direction of travel so racers pass between its posts.
    const start = pointAt(0)
    const startPerp = { x: Math.cos(start.yaw), z: -Math.sin(start.yaw) }
    for (const side of [-2.1, 2.1]) block('#8d9aa8', start.x + startPerp.x * side, start.y + 2.4, start.z + startPerp.z * side, 0.4, 4.8, 0.4)
    const gantryBar = block('#d3f65a', start.x, start.y + 4.6, start.z, 4.6, 0.4, 0.5)
    gantryBar.rotationQuaternion = deckQuat(start.yaw, 0)
    for (let i = 0; i < 8; i++) {
      const off = -1.4 + i * 0.4
      const cell = block(i % 2 ? '#f4efe3' : '#13252a', start.x + startPerp.x * off, start.y + 0.12, start.z + startPerp.z * off, 0.4, 0.06, 2.4)
      cell.rotationQuaternion = deckQuat(start.yaw, 0)
    }
    for (const { sector, at } of sectorCheckpoints()) {
      const p = pointAt(at)
      const perp = { x: Math.cos(p.yaw), z: -Math.sin(p.yaw) }
      for (const side of [-1.6, 1.6]) block('#8d9aa8', p.x + perp.x * side, p.y + 1.3, p.z + perp.z * side, 0.3, 2.6, 0.3)
      const bar = block('#d3f65a', p.x, p.y + 2.6, p.z, 3.5, 0.3, 0.4)
      bar.rotationQuaternion = deckQuat(p.yaw, 0)
      gymSign(scene, geometry, `SECTOR ${sector + 1}`, sector % 2 ? '#d3f65a' : '#7ad0ff', p.x, p.y + 2.4, p.z, 2.2, 0.6, p.yaw + Math.PI)
    }
    // Boulders on the line: hit one and the chair stops until steered around.
    for (const rock of rockObstacles()) {
      const p = pointAt(rock.s)
      const perp = { x: Math.cos(p.yaw), z: -Math.sin(p.yaw) }
      const rx = p.x + perp.x * rock.lat
      const rz = p.z + perp.z * rock.lat
      const quat = deckQuat(p.yaw, pitchAt(rock.s))
      const base = block('#8a8378', rx, p.y + 0.44, rz, 1.15, 0.7, 0.95)
      base.rotationQuaternion = quat
      const top = block('#9a9284', rx + perp.x * 0.12, p.y + 0.88, rz + perp.z * 0.12, 0.7, 0.45, 0.6)
      top.rotationQuaternion = quat
    }
    // Coin pickups along the racing line; per-coin meshes so GP3 can hide collected ones.
    const coinCount = 50
    const coinMat = paint('gp coin', '#ffd34d')
    for (let i = 0; i < coinCount; i++) {
      const s = (length * i) / coinCount
      const p = pointAt(s)
      coinMeshes.push(geometry.box('gp coin', p.x, p.y + 0.3, p.z, 0.24, 0.24, 0.24, coinMat))
      gpStats.coins.push(s)
    }
    // Corner flags at the hairpin and bunting at the two sky-bridge entries.
    let hairpinS = 0
    let minX = Infinity
    let skyIn = -1
    let skyOut = -1
    for (let s = 0; s < length; s += 1) {
      const p = pointAt(s)
      if (p.x < minX) { minX = p.x; hairpinS = s }
      if (p.y >= 2) { if (skyIn < 0) skyIn = s; skyOut = s }
    }
    const hairpin = pointAt(hairpinS)
    const hairpinPerp = { x: Math.cos(hairpin.yaw), z: -Math.sin(hairpin.yaw) }
    for (const side of [-1.6, 1.6]) {
      block('#ff6f8f', hairpin.x + hairpinPerp.x * side, hairpin.y + 1.2, hairpin.z + hairpinPerp.z * side, 0.12, 2.4, 0.12)
      block('#ffdc79', hairpin.x + hairpinPerp.x * side, hairpin.y + 2.4, hairpin.z + hairpinPerp.z * side, 0.3, 0.2, 0.3)
    }
    for (const s of [skyIn, skyOut]) {
      if (s < 0) continue
      const p = pointAt(s)
      const perp = { x: Math.cos(p.yaw), z: -Math.sin(p.yaw) }
      for (const side of [-1.6, 1.6]) block('#7ad0ff', p.x + perp.x * side, p.y + 1.2, p.z + perp.z * side, 0.12, 2.4, 0.12)
      const skyBar = block('#ffdc79', p.x, p.y + 2.4, p.z, 3.4, 0.14, 0.14)
      skyBar.rotationQuaternion = deckQuat(p.yaw, 0)
    }
    // Expose the primitive count for the phase report.
    Object.assign(gpStats, { slabs, railParts })
  }

  // Residents stroll back and forth inside the buildings.
  const walkerObserver = scene.onBeforeRenderObservable.add(() => {
    if (!walkers.length) return
    const t = performance.now() / 1000
    for (const w of walkers) {
      const swing = Math.sin(t * w.speed + w.phase)
      const k = (swing + 1) / 2
      w.root.position.x = w.x0 + (w.x1 - w.x0) * k
      w.root.position.z = w.z0 + (w.z1 - w.z0) * k
      const dir = Math.cos(t * w.speed + w.phase) >= 0 ? 1 : -1
      w.root.rotation.y = Math.atan2((w.x1 - w.x0) * dir, (w.z1 - w.z0) * dir)
    }
  })
  scene.onDisposeObservable.addOnce(() => scene.onBeforeRenderObservable.remove(walkerObserver))

  // --- The square: paving, gateway, fountain, notice board and pergola ---
  const squareX = (citySquare.x0 + citySquare.x1) / 2
  const squareZ = (citySquare.z0 + citySquare.z1) / 2
  const squareW = citySquare.x1 - citySquare.x0
  const squareD = citySquare.z1 - citySquare.z0
  block('#dbcdb3', squareX, 0.004, squareZ, squareW, 0.008, squareD)
  block('#cdbfa4', squareX, 0.007, squareZ, squareW - 0.35, 0.004, squareD - 0.35)
  for (let z = citySquare.z0 + 0.7; z < citySquare.z1 - 0.2; z += 1.25) {
    block('#e4d8c2', squareX, 0.011, z, squareW - 0.5, 0.004, 0.07)
  }
  for (let x = citySquare.x0 + 0.7; x < citySquare.x1 - 0.2; x += 1.25) {
    block('#e4d8c2', x, 0.011, squareZ, 0.07, 0.004, squareD - 0.5)
  }

  // Gateway from the street: two stone piers and a lintel facing the shops.
  for (const z of [cityProps.squareGate[0].z0 + 0.2, cityProps.squareGate[1].z0 + 0.2]) {
    block(stone, -53.95, 0.75, z, 0.34, 1.5, 0.34)
    block(ochre, -53.95, 1.72, z, 0.28, 0.5, 0.28)
    block(teal, -53.95, 2.0, z, 0.3, 0.12, 0.3)
  }
  block(teal, -53.95, 2.55, squareZ - 0.05, 0.26, 0.2, 7.85)
  signs.push(gymSign(scene, geometry, 'KHU DƯỠNG LÃO BÌNH MINH', '#ffe6b8',
    -53.78, 2.55, squareZ - 0.05, 6.2, 0.66, Math.PI / 2))

  // Fountain: a chunky stone basin with a tiered centre and a slim water jet.
  {
    const fx = -58.6
    const fz = 26.4
    const basin = '#c6b79f'
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2
      block(basin, fx + Math.cos(a) * 1.34, 0.26, fz + Math.sin(a) * 1.34, 0.52, 0.52, 0.52)
    }
    block('#aeb39f', fx, 0.3, fz, 2.25, 0.05, 2.25)
    block(water, fx, 0.34, fz, 2.1, 0.03, 2.1)
    block('#a99a80', fx, 0.66, fz, 0.72, 1.0, 0.72)
    block('#d5c8b0', fx, 1.2, fz, 1.35, 0.16, 1.35)
    block(water, fx, 1.3, fz, 1.15, 0.03, 1.15)
    block('#bfe9ef', fx, 1.62, fz, 0.16, 0.55, 0.16, windows)
    block('#a9dfe8', fx, 1.98, fz, 0.26, 0.16, 0.26, windows)
    for (const [dx, dz] of [[-0.55, 0.4], [0.6, 0.35], [0.15, -0.62]] as const) {
      block('#a9dfe8', fx + dx, 1.52, fz + dz, 0.12, 0.3, 0.12, windows)
    }
  }

  // Notice board with the weekly programme and a small roof.
  {
    const b = cityProps.noticeBoard
    const x = (b.x0 + b.x1) / 2
    const z = (b.z0 + b.z1) / 2
    block('#6b4b32', x, 0.55, z, 0.14, 1.1, 0.14)
    block('#6b4b32', x, 0.55, z, 0.14, 1.1, 0.14)
    block('#8a5a3b', x, 1.3, z, b.x1 - b.x0, 0.96, 0.08)
    block('#f2e6cf', x, 1.3, z - 0.06, b.x1 - b.x0 - 0.12, 0.8, 0.03)
    for (let paper = 0; paper < 3; paper++) {
      block(['#d9efb0', '#ffe3a8', '#cfe2f3'][paper], x - 0.66 + paper * 0.66, 1.44, z - 0.085, 0.5, 0.36, 0.02)
    }
    block(teal, x, 1.86, z, b.x1 - b.x0 + 0.14, 0.1, 0.24)
  }

  // Pergola with climbing vines and a bench beneath it.
  {
    const posts = cityProps.pergola
    for (const post of posts) {
      const x = (post.x0 + post.x1) / 2
      const z = (post.z0 + post.z1) / 2
      block(timber, x, 1.2, z, 0.16, 2.4, 0.16)
    }
    const midX = (posts[0].x0 + posts[3].x0) / 2
    const midZ = (posts[0].z1 + posts[3].z1) / 2
    for (let i = 0; i < 6; i++) {
      block(timber, midX, 2.46, posts[0].z1 + 0.1 + i * 0.3, 1.9, 0.08, 0.16)
    }
    block(leafDark, midX, 2.56, midZ, 1.9, 0.12, 1.7)
    block(leafMid, midX, 2.64, midZ, 1.6, 0.12, 1.4)
    block('#a9704a', midX, 0.46, midZ, 1.35, 0.11, 0.42)
    for (const side of [-1, 1]) block('#5d4029', midX + side * 0.55, 0.22, midZ, 0.12, 0.44, 0.38)
  }

  // Flagpole with a small pennant.
  block('#ded6c6', cityProps.flag.x0 + 0.16, 2.05, cityProps.flag.z0 + 0.16, 0.09, 4.1, 0.09)
  block('#d34b3f', cityProps.flag.x0 + 0.5, 3.72, cityProps.flag.z0 + 0.16, 0.72, 0.42, 0.05)
  block('#e8b23f', cityProps.flag.x0 + 0.5, 3.3, cityProps.flag.z0 + 0.16, 0.48, 0.4, 0.05)

  // --- Viện dưỡng lão Bình Minh: the landmark at the end of the street ---
  const home = nursingHome
  const homeW = home.x1 - home.x0
  const homeD = home.z1 - home.z0
  const homeX = (home.x0 + home.x1) / 2
  const homeZ = (home.z0 + home.z1) / 2
  const floorH = 3.15
  const lobbyH = 3.4
  const roofY = home.floors * floorH + 1.1
  const nursingShell = cityEnterables.find((entry) => entry.id === 'nursing')!
  // Ground-floor lobby is hollow and enterable; the upper floors stay a solid mass.
  block('#d8c8a8', homeX, 0.04, homeZ, homeW - 0.2, 0.08, homeD - 0.2)
  for (const wall of nursingShell.walls) {
    block(plaster, (wall.x0 + wall.x1) / 2, lobbyH / 2, (wall.z0 + wall.z1) / 2,
      wall.x1 - wall.x0, lobbyH, wall.z1 - wall.z0)
    block('#e7d3ae', (wall.x0 + wall.x1) / 2, 0.31, (wall.z0 + wall.z1) / 2,
      wall.x1 - wall.x0 + 0.06, 0.62, wall.z1 - wall.z0 + 0.06)
  }
  block(plaster, homeX, (roofY + lobbyH) / 2, homeZ, homeW, roofY - lobbyH, homeD)
  block(plaster, homeX, lobbyH + 0.1, homeZ, homeW, 0.2, homeD)
  // Floor bands and a teal cornice.
  block(ochre, homeX, 1.26, homeZ, homeW + 0.22, 0.16, homeD + 0.22)
  for (let floor = 1; floor < home.floors; floor++) {
    block('#e2cba4', homeX, floor * floorH, homeZ, homeW + 0.12, 0.16, homeD + 0.12)
  }
  block(teal, homeX, roofY + 0.08, homeZ, homeW + 0.38, 0.2, homeD + 0.38)
  // Stepped terracotta roof with a ridge and two vents.
  for (let step = 0; step < 4; step++) {
    const shrink = step * 0.9
    block(step % 2 ? '#a8463a' : terracotta, homeX, roofY + 0.32 + step * 0.42,
      homeZ, homeW + 0.3 - shrink, 0.44, homeD + 0.3 - shrink)
  }
  block('#8f3b31', homeX, roofY + 1.98, homeZ, 0.5, 0.34, 0.5)
  block('#8d9aa8', homeX + 1.3, roofY + 2.45, homeZ - 2.1, 0.8, 1.0, 0.8)
  block('#5f6c79', homeX + 1.3, roofY + 2.98, homeZ - 2.1, 0.9, 0.12, 0.9)
  // Rooftop terrace rail and planters on the east edge.
  block('#7f8f89', home.x1 - 0.32, roofY + 0.62, homeZ, 0.1, 0.72, homeD - 0.8)
  for (const z of [home.z0 + 1.5, homeZ - 1.4, homeZ + 1.8, home.z1 - 1.5]) {
    block('#b06a4a', home.x1 - 0.85, roofY + 0.62, z, 0.7, 0.34, 0.7)
    block(leafMid, home.x1 - 0.85, roofY + 0.88, z, 0.5, 0.24, 0.5)
  }

  const doorZ = home.doorZ
  const faceX = home.x1
  // Windows and balconies on the east facade facing the square.
  for (let floor = 0; floor < home.floors; floor++) {
    const y = floor === 0 ? 1.9 : floor * floorH + 1.9
    const columns = 5
    for (let column = 0; column < columns; column++) {
      const z = home.z0 + 1.55 + column * ((homeD - 3.1) / (columns - 1))
      if (floor === 0 && Math.abs(z - doorZ) < home.doorHalf + 1.25) continue
      block('#2f3a44', faceX + 0.02, y, z, 0.06, 1.42, 1.02)
      block(lit, faceX + 0.07, y, z, 0.05, 1.2, 0.82, windows)
      block(ochre, faceX + 0.1, y + 0.79, z, 0.11, 0.12, 1.12)
      block(ochre, faceX + 0.11, y - 0.79, z, 0.14, 0.12, 1.12)
    }
    if (floor > 0) {
      block('#cdbfa8', faceX + 0.46, y - 1.16, homeZ, 0.92, 0.14, homeD - 1.4)
      block(teal, faceX + 0.9, y - 0.68, homeZ, 0.08, 0.1, homeD - 1.4)
      for (let z = home.z0 + 1.0; z <= home.z1 - 1.0; z += 1.1) {
        block(teal, faceX + 0.9, y - 0.9, z, 0.06, 0.3, 0.06)
      }
    }
  }
  // Entrance: porch, steps, an open doorway, canopy and the name board.
  for (const side of [-1, 1]) {
    block('#3a4744', faceX + 0.04, 1.35, doorZ + side * (home.doorHalf + 0.06), 0.1, 2.7, 0.12)
  }
  block('#3a4744', faceX + 0.04, 2.76, doorZ, 0.1, 0.24, home.doorHalf * 2)
  // Door leaf swung open against the inner wall, so the lobby entrance reads as open.
  block('#8a6b4f', faceX - 0.45, 1.3, doorZ - home.doorHalf - 0.03, 0.9, 2.2, 0.06)
  block('#caa06a', faceX - 0.82, 1.35, doorZ - home.doorHalf - 0.07, 0.18, 0.18, 0.04)
  for (const side of [-1, 1]) {
    block(plasterWarm, faceX + 0.72, 1.5, doorZ + side * (home.doorHalf + 0.55), 1.44, 3.0, 0.34)
    block(teal, faceX + 1.5, 3.12, doorZ + side * (home.doorHalf + 0.55), 0.16, 0.22, 0.42)
  }
  block(plasterWarm, faceX + 0.72, 3.22, doorZ, 1.5, 0.24, home.doorHalf * 2 + 1.7)
  block(teal, faceX + 1.44, 3.34, doorZ, 0.16, 0.2, home.doorHalf * 2 + 1.8)
  block(stone, faceX + 0.34, 0.09, doorZ, 0.7, 0.18, home.doorHalf * 2 + 1.3)
  block(stone, faceX + 0.62, 0.19, doorZ, 0.5, 0.16, home.doorHalf * 2 + 0.9)
  signs.push(gymSign(scene, geometry, 'VIỆN DƯỠNG LÃO', '#ffe6b8', faceX + 0.2, 3.92, doorZ, 6.2, 0.82, Math.PI / 2))
  signs.push(gymSign(scene, geometry, 'BÌNH MINH', '#cfe9c7', faceX + 0.2, 2.9, doorZ, 1.7, 0.34, Math.PI / 2))

  // Wheelchair ramp on the north side of the entrance, with a teal handrail.
  for (let step = 0; step < 7; step++) {
    const z = doorZ + home.doorHalf + 1.1 + step * 0.34
    const y = Math.max(0.06, 0.48 - step * 0.06)
    block('#cfc3b0', faceX + 0.6, y, z, 1.0, 0.12, 0.36)
  }
  for (const side of [0.25, 0.95]) {
    block(teal, faceX + 0.6 + side, 0.9, doorZ + home.doorHalf + 2.1, 0.05, 0.06, 2.5)
    for (let post = 0; post < 4; post++) {
      block(teal, faceX + 0.6 + side, 0.6, doorZ + home.doorHalf + 1.2 + post * 0.7, 0.05, 0.6, 0.05)
    }
  }
  // Potted plants flanking the door.
  for (const side of [-1, 1]) {
    const z = doorZ + side * (home.doorHalf + 1.35)
    block('#b06a4a', faceX + 0.95, 0.3, z, 0.46, 0.6, 0.46)
    block(leafDark, faceX + 0.95, 0.74, z, 0.7, 0.5, 0.7)
    block(leafLight, faceX + 0.95, 1.0, z, 0.44, 0.34, 0.44)
  }

  // --- The garden: lawn, clipped hedge border, flowers and the wheelchair racing loop ---
  const gardenX = (cityGarden.x0 + cityGarden.x1) / 2
  const gardenZ = (cityGarden.z0 + cityGarden.z1) / 2
  const gardenW = cityGarden.x1 - cityGarden.x0
  const gardenD = cityGarden.z1 - cityGarden.z0
  block('#6d9552', gardenX, 0.004, gardenZ, gardenW, 0.008, gardenD)
  block('#7fa862', gardenX, 0.008, gardenZ, gardenW - 0.3, 0.006, gardenD - 0.3)

  // Clipped hedges around the garden, with gated openings toward the square and the back lane.
  for (const hedge of cityGardenHedges) {
    const x = (hedge.x0 + hedge.x1) / 2
    const z = (hedge.z0 + hedge.z1) / 2
    const hx = (hedge.x1 - hedge.x0) / 2
    const hz = (hedge.z1 - hedge.z0) / 2
    block(leafDark, x, 0.35, z, hx * 2, 0.48, hz * 2)
    block(leafMid, x, 0.66, z, hx * 2 - 0.1, 0.3, hz * 2 - 0.1)
    block(leafLight, x, 0.86, z, hx * 2 - 0.28, 0.14, hz * 2 - 0.28)
  }
  // Stone posts frame the garden gate, wide enough for the racing ribbon to
  // pass between them, with a little sign and bunting above the deck.
  for (const x of [-60.5, -55.9]) {
    block(stone, x, 1.0, 22.05, 0.22, 2.0, 0.22)
    block(ochre, x, 2.06, 22.05, 0.26, 0.16, 0.26)
  }
  signs.push(gymSign(scene, geometry, 'VƯỜN XE LĂN', '#d7ef9e', -58.2, 2.45, 22.06, 1.9, 0.38, 0))
  for (let flag = 0; flag < 7; flag++) {
    block(flag % 2 ? '#e8b23f' : '#d34b3f', -59.2 + flag * 0.34, 2.35 - Math.sin((flag / 6) * Math.PI) * 0.22, 22.03, 0.26, 0.2, 0.03)
  }

  // GP paddock: the old painted loop is gone, replaced by a prize board at the start straight.
  signs.push(gymSign(scene, geometry, 'BẢNG GIẢI THƯỞNG GP', '#d3f65a', -58.2, 2.1, 23.2, 2.4, 0.6, 0))
  const track = raceTrack
  // Flower clumps along the lawn edges, clear of the racing lane.
  for (const [x, z, tint] of [
    [-62.5, 13.6, '#f2957f'], [-62.5, 20.9, '#ffe08a'], [-54.1, 13.5, '#f2a7c3'], [-54.1, 21.5, '#d9efb0'],
    [-60.2, 13.35, '#ffe08a'], [-56.0, 13.35, '#f2957f'], [-60.9, 21.7, '#f2a7c3'], [-55.4, 21.7, '#ffe08a'],
  ] as const) {
    block('#8a5a3b', x, 0.1, z, 0.22, 0.2, 0.22)
    block(leafMid, x, 0.3, z, 0.34, 0.24, 0.34)
    block(tint, x, 0.46, z, 0.22, 0.18, 0.22)
  }

  // Start gantry and the finish scoreboard.
  {
    const [left, right] = cityProps.raceArch
    for (const post of [left, right]) {
      const x = (post.x0 + post.x1) / 2
      const z = (post.z0 + post.z1) / 2
      block(teal, x, 1.55, z, 0.18, 3.1, 0.18)
      block('#e8e2d2', x, 3.14, z, 0.34, 0.16, 0.34)
    }
    block(teal, track.x, 3.15, track.z + track.hz, 8.34, 0.2, 0.2)
    block('#e8b23f', track.x, 3.4, track.z + track.hz, 8.3, 0.08, 0.12)
    signs.push(gymSign(scene, geometry, 'ĐƯỜNG ĐUA XE LĂN', '#ffe6b8', track.x, 3.34, track.z + track.hz + 0.13, 5.6, 0.62, 0))
  }
  {
    const board = cityProps.scoreboard
    const x = (board.x0 + board.x1) / 2
    const z = (board.z0 + board.z1) / 2
    block('#6b4b32', x, 0.7, z, board.x1 - board.x0, 1.4, 0.12)
    block('#f2e6cf', x, 0.92, z + 0.08, board.x1 - board.x0 - 0.14, 0.9, 0.02)
    signs.push(gymSign(scene, geometry, 'BẢNG ĐIỂM', '#d9efb0', x, 1.62, z + 0.09, 2.3, 0.34, 0))
  }

  // --- Two residents already waiting for the race ---
  function staticWheelchair(x: number, z: number, jersey: string, yaw: number) {
    const root = new TransformNode('resident wheelchair', scene)
    const mat = (hex: string) => paint(`resident ${hex}`, hex)
    const at = (hex: string, px: number, py: number, pz: number, w: number, h: number, d: number) => {
      const mesh = geometry.box('resident part', px, py, pz, w, h, d, mat(hex))
      mesh.parent = root
      return mesh
    }
    at(charcoal, -0.36, 0.33, -0.02, 0.1, 0.66, 0.66)
    at(charcoal, 0.36, 0.33, -0.02, 0.1, 0.66, 0.66)
    at('#3c4148', -0.16, 0.12, 0.34, 0.08, 0.22, 0.22)
    at('#3c4148', 0.16, 0.12, 0.34, 0.08, 0.22, 0.22)
    at('#6d6a63', 0, 0.46, -0.1, 0.44, 0.08, 0.44)
    at('#4b5f7d', 0, 0.54, -0.02, 0.44, 0.10, 0.42)
    at('#4b5f7d', 0, 0.78, -0.24, 0.44, 0.46, 0.10)
    at(jersey, 0, 0.76, 0.06, 0.42, 0.36, 0.26)
    at('#f0c8a0', 0, 1.04, 0.1, 0.28, 0.28, 0.26)
    at('#eceae2', 0, 1.16, 0.1, 0.3, 0.12, 0.28)
    at('#f0c8a0', -0.32, 0.68, 0.0, 0.12, 0.38, 0.12)
    at('#f0c8a0', 0.32, 0.68, 0.0, 0.12, 0.38, 0.12)
    root.position.set(x, 0, z)
    root.rotation.y = yaw
    extra.push(...root.getChildMeshes() as Mesh[])
    return root
  }
  staticWheelchair(-62.42, 16.2, '#d97b5a', Math.PI / 2)
  staticWheelchair(-62.42, 19.1, '#5f8fc4', Math.PI / 2)
  staticWheelchair(-54.05, 17.4, '#b76f8a', -Math.PI / 2)

  // A resident out for some sun in the square, waving.
  {
    const x = -60.0
    const z = 24.6
    block('#5a4a63', x, 0.34, z, 0.5, 0.68, 0.34)
    block('#b76f8a', x, 0.92, z, 0.58, 0.62, 0.4)
    block('#f0c8a0', x, 1.12, z, 0.16, 0.5, 0.16)
    block('#f0c8a0', x, 1.44, z, 0.4, 0.42, 0.38)
    block('#dcdcdc', x, 1.66, z, 0.44, 0.2, 0.42)
    block('#dcdcdc', x - 0.05, 1.55, z - 0.24, 0.3, 0.3, 0.24)
    block('#f0c8a0', x + 0.42, 1.12, z - 0.06, 0.16, 0.62, 0.16).rotation.z = -0.85
    block('#f0c8a0', x - 0.4, 0.95, z, 0.16, 0.5, 0.16)
    block('#7c5a3c', x - 0.46, 0.5, z + 0.06, 0.06, 1.0, 0.06)
    block('#5a4a63', x, 0.08, z + 0.4, 0.34, 0.12, 0.3)
  }

  // --- North park behind the nursing home ---
  {
    const yardX = (cityNorthYard.x0 + cityNorthYard.x1) / 2
    const yardZ = (cityNorthYard.z0 + cityNorthYard.z1) / 2
    const yardW = cityNorthYard.x1 - cityNorthYard.x0
    const yardD = cityNorthYard.z1 - cityNorthYard.z0
    block('#7fa862', yardX, 0.006, yardZ, yardW, 0.012, yardD)
    block('#8fb872', yardX, 0.01, yardZ, yardW - 0.4, 0.008, yardD - 0.4)
    // Paved path from the square into the park.
    block('#d9c9a8', -58.4, 0.014, yardZ, 2.4, 0.01, yardD)
    block('#cbb894', -58.4, 0.018, yardZ, 1.8, 0.006, yardD - 0.2)
    // A low pond with a stone rim in the north-west corner.
    block('#8f8375', -74.5, 0.12, 40.5, 5.2, 0.24, 3.6)
    block(water, -74.5, 0.2, 40.5, 4.8, 0.06, 3.2)
    block('#bfe9ef', -74.5, 0.24, 40.5, 4.4, 0.02, 2.8)
    for (const [x, z] of [[-76.6, 39.1], [-72.4, 39.1], [-76.6, 41.9], [-72.4, 41.9]] as const) {
      block('#a99a80', x, 0.2, z, 0.5, 0.4, 0.5)
    }
    // Flower beds along the path.
    for (let bed = 0; bed < 10; bed++) {
      const x = -60.3 + (bed % 2) * 4.6
      const z = 34.4 + Math.floor(bed / 2) * 2.6
      block('#8a5a3b', x, 0.08, z, 0.5, 0.16, 0.5)
      block(leafMid, x, 0.22, z, 0.72, 0.2, 0.72)
      block(['#f2957f', '#ffe08a', '#f2a7c3', '#d9efb0'][bed % 4], x, 0.36, z, 0.46, 0.16, 0.46)
    }
    // A small timber pavilion at the far end.
    for (const [x, z] of [[-57.6, 43.8], [-55.2, 43.8], [-57.6, 41.4], [-55.2, 41.4]] as const) {
      block(timber, x, 1.2, z, 0.16, 2.4, 0.16)
    }
    block(terracotta, -56.4, 2.5, 42.6, 3.0, 0.24, 3.0)
    block('#8f3b31', -56.4, 2.68, 42.6, 3.4, 0.16, 3.4)
    block('#a9704a', -56.4, 0.44, 42.6, 1.6, 0.12, 0.5)
  }

  // --- Street furniture ---
  for (const { x, z } of cityProps.lamps) {
    block(teal, x, 1.55, z, 0.14, 3.1, 0.14)
    block(teal, x, 3.06, z, 0.14, 0.14, 0.9)
    block(lit, x, 2.98, z + 0.44, 0.3, 0.3, 0.3, windows)
    block('#8c6b51', x, 0.05, z, 0.36, 0.1, 0.36)
  }
  for (const bench of cityProps.benches) {
    const x = (bench.x0 + bench.x1) / 2
    const z = (bench.z0 + bench.z1) / 2
    const hx = (bench.x1 - bench.x0) / 2
    block('#a9704a', x, 0.42, z, hx * 2, 0.13, 0.62)
    block('#a9704a', x, 0.78, z + 0.26, hx * 2, 0.44, 0.1)
    for (const side of [-1, 1]) block('#5d4029', x + side * (hx - 0.16), 0.2, z, 0.14, 0.4, 0.5)
  }
  for (const planter of cityProps.planters) {
    const x = (planter.x0 + planter.x1) / 2
    const z = (planter.z0 + planter.z1) / 2
    block('#b06a4a', x, 0.24, z, planter.x1 - planter.x0, 0.48, planter.z1 - planter.z0)
    block(leafDark, x, 0.56, z, (planter.x1 - planter.x0) * 0.8, 0.28, (planter.z1 - planter.z0) * 0.8)
    block(leafLight, x, 0.74, z, (planter.x1 - planter.x0) * 0.55, 0.2, (planter.z1 - planter.z0) * 0.55)
  }
  // Bus shelter with a bench and a route board.
  {
    const b = cityProps.busStop
    const x = (b.x0 + b.x1) / 2
    const z = (b.z0 + b.z1) / 2
    block(teal, x, 1.32, b.z1, 2.5, 0.14, 0.16)
    for (const side of [-1, 1]) block(teal, x + side * 1.2, 0.75, b.z1, 0.12, 1.5, 0.12)
    block('#dfe8e4', x, 1.02, b.z0 + 0.1, 2.3, 1.1, 0.05)
    block('#a9704a', x, 0.46, b.z0 + 0.5, 1.9, 0.1, 0.42)
  }
  // Parked scooter by the shops.
  {
    const s = cityProps.scooter
    const x = (s.x0 + s.x1) / 2
    const z = (s.z0 + s.z1) / 2
    for (const side of [-1, 1]) {
      block('#2b2f33', x + side * 0.66, 0.28, z, 0.2, 0.56, 0.56)
      block('#8e9499', x + side * 0.66, 0.28, z, 0.1, 0.34, 0.34)
    }
    block('#5c9a92', x, 0.5, z, 1.3, 0.34, 0.42)
    block('#40484c', x, 0.72, z, 0.7, 0.12, 0.44)
    block('#40484c', x - 0.62, 0.95, z, 0.1, 0.8, 0.1)
    block('#40484c', x - 0.62, 1.36, z - 0.26, 0.1, 0.1, 0.52)
  }
  block('#c6533f', cityProps.hydrant.x0 + 0.18, 0.28, cityProps.hydrant.z0 + 0.18, 0.26, 0.56, 0.26)
  block('#e07a5f', cityProps.hydrant.x0 + 0.18, 0.6, cityProps.hydrant.z0 + 0.18, 0.34, 0.14, 0.34)

  // Voxel trees along the kerb and in the square, each a trunk plus three leaf tiers.
  for (const tree of cityProps.trees) {
    const s = tree.size
    block('#6b4531', tree.x, 1.1 * s, tree.z, 0.3 * s, 2.2 * s, 0.3 * s, undefined, 'log')
    block(leafDark, tree.x, 2.35 * s, tree.z, 2.0 * s, 0.6 * s, 2.0 * s)
    block(leafMid, tree.x, 2.92 * s, tree.z, 1.65 * s, 0.66 * s, 1.65 * s)
    block(leafLight, tree.x, 3.45 * s, tree.z, 1.0 * s, 0.5 * s, 1.0 * s)
  }

  // --- Dynamic racers: the player and two residents do two laps of the garden loop ---
  const trackColor = (hex: string) => paint(`racer ${hex}`, hex)
  const materials = new Map<string, StandardMaterial>()
  const racerMat = (hex: string) => {
    let material = materials.get(hex)
    if (!material) {
      material = trackColor(hex)
      materials.set(hex, material)
    }
    return material
  }
  function makeRacer(jersey: string, number: string) {
    const root = new TransformNode(`wheelchair racer ${number}`, scene)
    const part = (hex: string, x: number, y: number, z: number, w: number, h: number, d: number) => {
      const mesh = geometry.box('racer part', x, y, z, w, h, d, racerMat(hex))
      mesh.parent = root
      return mesh
    }
    part(charcoal, -0.36, 0.33, -0.02, 0.1, 0.66, 0.66)
    part(charcoal, 0.36, 0.33, -0.02, 0.1, 0.66, 0.66)
    part('#d8d2c4', -0.36, 0.33, -0.02, 0.13, 0.16, 0.16)
    part('#d8d2c4', 0.36, 0.33, -0.02, 0.13, 0.16, 0.16)
    part('#3c4148', -0.16, 0.12, 0.34, 0.08, 0.22, 0.22)
    part('#3c4148', 0.16, 0.12, 0.34, 0.08, 0.22, 0.22)
    part('#6d6a63', 0, 0.32, 0.26, 0.42, 0.06, 0.5)
    part('#6d6a63', 0, 0.46, -0.1, 0.44, 0.08, 0.44)
    part('#4b5f7d', 0, 0.54, -0.02, 0.44, 0.10, 0.42)
    part('#4b5f7d', 0, 0.78, -0.24, 0.44, 0.46, 0.10)
    part(jersey, 0, 0.76, 0.06, 0.42, 0.36, 0.26)
    part('#f0c8a0', 0, 1.04, 0.1, 0.28, 0.28, 0.26)
    part(number === '1' ? '#cbe86b' : '#eeeae0', 0, 1.17, 0.1, 0.3, 0.14, 0.28)
    part('#f0c8a0', -0.32, 0.68, 0.0, 0.12, 0.38, 0.12)
    part('#f0c8a0', 0.32, 0.68, 0.0, 0.12, 0.38, 0.12)
    part('#f4efe3', 0, 0.82, -0.31, 0.26, 0.24, 0.03)
    extra.push(...root.getChildMeshes() as Mesh[])
    return root
  }
  const racers = [makeRacer('#cbe86b', '1'), makeRacer('#d97b5a', '2'), makeRacer('#5f8fc4', '3')]
  // GP3a core driving: every racer advances along the Grand Prix path by arc
  // distance; the player additionally steers laterally. NPCs hold fixed lanes.
  const laps = 2
  const gpLength = trackLength()
  const raceDistance = laps * gpLength
  const drive = racers.map(() => ({ total: 0, lat: 0, speed: 0, stuck: false, visYaw: 0, yawTrack: 0 }))
  const npcSpeeds = [0, 8.3, 8.7]
  const gpRocks = rockObstacles()
  const playerPose = { x: 0, y: 0, z: 0, yaw: 0 }
  let steerInput = 0
  let boostHeld = false
  let boostUntil = 0
  let racing = false
  let raceStartAt = 0
  let lastFrameAt = 0
  let crossedOrder: number[] = []
  let coinListener: ((n: number) => void) | undefined
  const collectedCoins = gpStats.coins.map(() => false)
  let coinsCollected = 0
  let playerLap = 0
  let lapStartAt = 0
  const lapTimes: number[] = []
  const hudState = { lap: 1, place: 1, sector: 0, progress: [0, 0, 0], edge: false, rock: false }
  function setCoinListener(fn: ((n: number) => void) | undefined) {
    coinListener = fn
  }
  function raceHud() {
    return hudState
  }
  function resetCoins() {
    collectedCoins.fill(false)
    coinsCollected = 0
    coinMeshes.forEach((m) => m.setEnabled(true))
  }
  let settle: ((result: RaceResult) => void) | undefined
  let racePromise: Promise<RaceResult> | undefined

  function poseDrive(index: number) {
    const sample = pointAt(drive[index].total)
    const lat = drive[index].lat
    const x = sample.x + Math.cos(sample.yaw) * lat
    const z = sample.z - Math.sin(sample.yaw) * lat
    racers[index].position.set(x, sample.y + 0.09, z)
    // The player's chair yaws into the steer (nose follows the turn) on top
    // of the track heading; yaw with the deck pitch so it noses up climbs
    // and dives down drops. The chase camera follows the same heading.
    const yaw = drive[index].yawTrack + (index === 0 ? drive[index].visYaw : 0)
    racers[index].rotationQuaternion = Quaternion.RotationAxis(Vector3.Up(), yaw)
      .multiply(Quaternion.RotationAxis(Vector3.Right(), -pitchAt(drive[index].total)))
    if (index === 0) {
      playerPose.x = x
      playerPose.y = sample.y + 0.09
      playerPose.z = z
      playerPose.yaw = yaw
    }
  }

  // Compatibility tap: a short boost burst (the old "Đạp!" button behaviour).
  function boostRace() {
    boostUntil = performance.now() + 600
  }
  function setSteer(value: number) {
    steerInput = Math.max(-1, Math.min(1, value))
  }
  function setBoost(down: boolean) {
    boostHeld = down
  }
  function racerPose() {
    return playerPose
  }

  function stepDrive(dt: number) {
    const now = performance.now()
    let playerRockHit = false
    for (let index = 0; index < racers.length; index++) {
      const d = drive[index]
      const slope = slopeFactor(pointAt(d.total + 3).y - pointAt(d.total).y)
      let target: number
      let rockHit = false
      if (index === 0) {
        const boost = boostHeld || now < boostUntil
        // Touching the edge line sticks the chair there until the player
        // steers back well inside; clipping a boulder stops it the same
        // way until the player steers around it. Neither ends the race.
        d.stuck = nextEdgeStuck(d.lat, steerInput, d.stuck)
        d.visYaw += (steerInput * 0.38 - d.visYaw) * Math.min(1, dt * 10)
        const wrappedNow = ((d.total % gpLength) + gpLength) % gpLength
        rockHit = rockBlocks(wrappedNow, d.lat, gpRocks, gpLength)
        playerRockHit = rockHit
        target = d.stuck || rockHit ? 0 : 9 * slope * (boost ? 1.35 : 1)
      } else {
        // Bots drive themselves with a wandering pace and lane: smooth
        // layered sines (phased from their grid slots) so no two laps and
        // no two bots repeat exactly, without any sudden jumps.
        const elapsed = now - raceStartAt
        const phase = index === 1 ? Math.PI + 1.1 : 1.1
        const wander = 1 + 0.13 * Math.sin(elapsed / 1900 + phase * 1.3) + 0.06 * Math.sin(elapsed / 470 + phase * 2.7)
        target = npcSpeeds[index] * slope * Math.max(0.78, wander)
        d.lat = 0.95 * Math.sin(elapsed / 2600 + phase)
        // Bots steer around boulders ahead instead of driving through them.
        const wrappedB = ((d.total % gpLength) + gpLength) % gpLength
        for (const rock of gpRocks) {
          const ds = (((wrappedB - rock.s) % gpLength) + gpLength * 1.5) % gpLength - gpLength / 2
          if (ds > 0 && ds < 7 && Math.abs(d.lat - rock.lat) < 1.15) {
            const away = Math.max(-1.2, Math.min(1.2, rock.lat + (d.lat >= rock.lat ? 1.18 : -1.18)))
            d.lat += (away - d.lat) * Math.min(1, dt * 3)
          }
        }
      }
      d.speed += (target - d.speed) * Math.min(1, dt * 3)
      if (index === 0 && (d.stuck || rockHit)) d.speed = 0
      const beforeYaw = pointAt(d.total).yaw
      d.total += d.speed * dt
      d.yawTrack = approachYaw(d.yawTrack, pointAt(d.total).yaw, dt, 5)
      if (index === 0) {
        // The chair only holds a straight line on its own: every bend pushes it
        // toward the outside, so the player must steer back into the lane.
        // At the street edge the chair stops dead (see nextEdgeStuck above)
        // instead of ending the race or creeping along the line: steer the
        // other way to pull back to the middle and keep racing.
        // Wedged against a boulder: shuffle sideways under steer alone
        // until clear of it, then the normal drift takes over again.
        const nextLat = rockHit
          ? d.lat + steerInput * 1.8 * dt
          : driftLat(d.lat, turnDelta(beforeYaw, pointAt(d.total).yaw), steerInput, dt, d.speed)
        d.lat = Math.max(-streetHalfWidth, Math.min(streetHalfWidth, nextLat))
      }
      poseDrive(index)
      if (d.total >= raceDistance && !crossedOrder.includes(index)) crossedOrder.push(index)
      if (index === 0) {
        const lapNow = Math.floor(Math.max(0, d.total) / gpLength)
        if (lapNow > playerLap) {
          lapTimes.push((now - lapStartAt) / 1000)
          lapStartAt = now
          playerLap = lapNow
          resetCoins()
        }
        const wrapped = ((d.total % gpLength) + gpLength) % gpLength
        for (let c = 0; c < gpStats.coins.length; c++) {
          if (collectedCoins[c]) continue
          const dist = Math.abs(wrapped - gpStats.coins[c])
          if (Math.min(dist, gpLength - dist) < 1.5 && Math.abs(d.lat) < 0.8) {
            collectedCoins[c] = true
            coinsCollected++
            coinMeshes[c]?.setEnabled(false)
            coinListener?.(1)
          }
        }
      }
    }
    hudState.lap = Math.min(laps, Math.floor(Math.max(0, drive[0].total) / gpLength) + 1)
    hudState.place = 1 + drive.filter((d, i) => i !== 0 && d.total > drive[0].total).length
    hudState.sector = sectorAt(drive[0].total)
    drive.forEach((d, i) => { hudState.progress[i] = Math.max(0, Math.min(1, d.total / raceDistance)) })
    hudState.edge = Math.abs(drive[0].lat) > streetHalfWidth - 0.45
    hudState.rock = playerRockHit
  }

  function resetGrid() {
    const stagger = [-6, -2, -4]
    drive.forEach((d, i) => {
      d.total = stagger[i]
      d.lat = i === 0 ? 0 : (i === 1 ? -0.85 : 0.85)
      d.speed = 0
      d.stuck = false
      d.visYaw = 0
      d.yawTrack = pointAt(d.total).yaw
    })
    crossedOrder = []
    lapTimes.length = 0
    playerLap = 0
    lapStartAt = performance.now()
    resetCoins()
    steerInput = 0
    boostHeld = false
    boostUntil = 0
    for (let i = 0; i < racers.length; i++) poseDrive(i)
  }
  resetGrid()

  function finishRace(now: number) {
    racing = false
    const rest = [0, 1, 2].filter((i) => !crossedOrder.includes(i)).sort((a, b) => drive[b].total - drive[a].total)
    const order = [...crossedOrder, ...rest]
    lapTimes.push((now - lapStartAt) / 1000)
    const bestLap = Math.round(Math.min(...lapTimes) * 10) / 10
    const result: RaceResult = { seconds: Math.round(((now - raceStartAt) / 1000) * 10) / 10, place: order.indexOf(0) + 1, total: 3, bestLap, coins: coinsCollected }
    const done = settle
    settle = undefined
    racePromise = undefined
    done?.(result)
  }

  const observer = scene.onBeforeRenderObservable.add(() => {
    if (!racing) return
    const now = performance.now()
    const dt = Math.min(0.05, Math.max(0.001, (now - lastFrameAt) / 1000))
    lastFrameAt = now
    stepDrive(dt)
    if (drive[0].total < raceDistance) return
    finishRace(now)
  })
  scene.onDisposeObservable.addOnce(() => scene.onBeforeRenderObservable.remove(observer))

  function startRace(): Promise<RaceResult> {
    if (racePromise) return racePromise
    // The player starts behind the residents and catches up by steering/boosting.
    resetGrid()
    raceStartAt = performance.now()
    lastFrameAt = raceStartAt
    racing = true
    racePromise = new Promise<RaceResult>((resolve) => { settle = resolve })
    return racePromise
  }

  return { ground, windows, signs, extra, landing: cityLanding, startRace, boostRace, setSteer, setBoost, racerPose, setCoinListener, raceHud, grandPrix: gpStats }
}
