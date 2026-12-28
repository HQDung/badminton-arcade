// People and animals out and about in the city: who they are, how they look and where
// they stroll. Whoever is `kept` is built elsewhere and only listed here, so that the
// zombies can bite them too. No DOM or Babylon.
import type { FolkArea, Mortal } from './bitten'
import type { PersonLook } from './peopleShapes'

export type Beast = 'dog' | 'cat' | 'hen' | 'duck'
export type CityFolk = Mortal & {
  x: number; z: number
  /** The other end of the stroll; without it they stand still. */
  x1?: number; z1?: number
  speed?: number; yaw?: number
  look?: PersonLook
  beast?: true; kind?: Beast; coat?: string
  kept?: true
}
export const folkAreas: readonly FolkArea[] = ['street', 'square', 'park', 'lane', 'plaza']
const person = (id: string, area: FolkArea, x: number, z: number, look: PersonLook, way: Partial<CityFolk> = {}): CityFolk => ({ id, area, x, z, look, ...way })
const beast = (id: string, area: FolkArea, x: number, z: number, kind: Beast, coat: string, way: Partial<CityFolk> = {}): CityFolk => ({ id, area, x, z, beast: true, kind, coat, ...way })

export const cityFolk: readonly CityFolk[] = [
  person('che', 'street', -45, 29, { shirt: '#e8a7b8', pants: '#5d4029' }, { kept: true }),
  person('di-cho', 'street', -53, 31.7, { shirt: '#5f8fc4', pants: '#4a4a58', style: 'bun' }, { x1: -40, z1: 31.7, speed: 0.22 }),
  person('hoc-tro', 'street', -47.6, 27, { shirt: '#f4efe3', pants: '#3f4f74', style: 'short' }, { yaw: 0.6 }),
  beast('cho-vang', 'street', -51, 27.6, 'dog', '#d9a15c', { x1: -44, z1: 26.9, speed: 0.5 }),
  beast('meo-xam', 'street', -39.6, 27.4, 'cat', '#8f8a90', { yaw: 0.9 }),
  person('ong-gia', 'square', -66.6, 32.5, { shirt: '#a8c9a0', pants: '#5a4a63', hair: '#dcdcdc', style: 'thin' }, { x1: -76, z1: 32.5, speed: 0.2 }),
  person('co-gai', 'square', -63.4, 27, { shirt: '#ffb35c', pants: '#3c4148', style: 'long' }, { yaw: 0.9 }),
  beast('ga-mai', 'square', -72.9, 26.6, 'hen', '#c9793e', { x1: -76.5, z1: 26.3, speed: 0.4 }),
  beast('ga-trang', 'square', -66.9, 28.2, 'hen', '#f4efe3', { yaw: -0.8 }),
  person('chay-bo', 'park', -150.2, 5, { shirt: '#ff8a66', pants: '#33414e', style: 'short' }, { x1: -150.2, z1: 14, speed: 0.3 }),
  person('doc-sach', 'park', -159.5, 12.5, { shirt: '#8fb7d9', pants: '#6b5a48', style: 'bob' }, { yaw: 1.2 }),
  beast('cho-dom', 'park', -155.5, 9.5, 'dog', '#efe6d6', { x1: -152.6, z1: 13, speed: 0.45 }),
  person('co-lan', 'lane', -116.2, 39.4, { shirt: '#d9a27c', pants: '#4b5f7d' }, { kept: true }),
  person('chu-bay', 'lane', -123.4, 39.4, { shirt: '#e6c08b', pants: '#3c4148' }, { kept: true }),
  beast('ga-ri', 'lane', -119.4, 38, 'hen', '#a8643a', { x1: -121.6, z1: 37.4, speed: 0.4 }),
  beast('meo-vang', 'lane', -114.2, 38.2, 'cat', '#e0a04e', { yaw: -0.5 }),
  beast('vit-1', 'plaza', -5.3, 26.8, 'duck', '#e1b677', { kept: true }),
  beast('vit-2', 'plaza', 5.8, 26.2, 'duck', '#89a994', { kept: true }),
  beast('vit-3', 'plaza', -14.3, 28, 'duck', '#bb8167', { kept: true }),
]
