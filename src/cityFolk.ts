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

const looks = {
  pupil: { shirt: '#f4efe3', pants: '#3f4f74', style: 'short' }, mint: { shirt: '#7fbf9f', pants: '#3c4148', style: 'thin' },
  aunt: { shirt: '#c98fb0', pants: '#4a4a58', style: 'bun' }, sun: { shirt: '#ffb35c', pants: '#5d4029', style: 'long' }, sky: { shirt: '#8fb7d9', pants: '#6b5a48', style: 'bob' },
} as const satisfies Record<string, PersonLook>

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
  // The busy town: more of them, so that a flood has somebody to bite. They share a few looks, which are built once (folkStage.ts).
  person('nu-sinh', 'street', -47.5, 28.5, looks.pupil, { x1: -43.4, z1: 28.5, speed: 0.26 }),
  person('anh-ship', 'street', -55, 29.2, looks.mint, { yaw: 1.2 }),
  person('ba-ngoai', 'street', -43, 31.6, looks.aunt, { x1: -38.6, z1: 31.6, speed: 0.18 }),
  person('ban-than-1', 'street', -50.6, 28.6, looks.sun, { yaw: 1.3 }),
  person('ban-than-2', 'street', -49.6, 28.8, looks.sky, { yaw: -1.5 }),
  beast('cho-nau', 'street', -48.6, 30.9, 'dog', '#a8703f', { x1: -45, z1: 30.7, speed: 0.5 }),
  beast('meo-den', 'street', -54.6, 26.6, 'cat', '#5a5560', { yaw: 0.4 }),
  person('di-dao', 'square', -76, 23.4, looks.sky, { x1: -70, z1: 23.4, speed: 0.2 }),
  person('cho-ban', 'square', -60.5, 28.4, looks.pupil, { yaw: -1.2 }),
  person('chu-tu', 'square', -61.5, 33.3, looks.mint, { yaw: 3 }),
  person('ban-gai-1', 'square', -79.6, 28.5, looks.sun, { yaw: 1.1 }),
  person('ban-gai-2', 'square', -78.6, 29.1, looks.aunt, { yaw: -1.8 }),
  beast('cho-trang', 'square', -64.6, 24.3, 'dog', '#efe6d6', { x1: -60.4, z1: 24.3, speed: 0.45 }),
  beast('ga-nau', 'square', -74.6, 27.6, 'hen', '#a8643a', { yaw: 2.2 }),
  person('hong-gio', 'park', -157, 11.2, looks.aunt, { x1: -161.6, z1: 9, speed: 0.2 }),
  person('chup-anh', 'park', -148.5, 10.4, looks.mint, { yaw: -1.4 }),
  person('tap-the-duc', 'park', -160, 13.4, looks.sun, { yaw: 1.6 }),
  person('ngam-canh', 'park', -160.6, 16.4, looks.sky, { yaw: 2.6 }),
  person('di-choi', 'park', -163, 10.6, looks.pupil, { yaw: 0.8 }),
  beast('cho-vang-2', 'park', -147.6, 8.8, 'dog', '#d9a15c', { x1: -147.4, z1: 11.8, speed: 0.4 }),
  beast('meo-trang', 'park', -158.8, 9.6, 'cat', '#f1ece2', { yaw: 0.7 }),
  person('sang-nha', 'lane', -110.6, 36, looks.aunt, { x1: -117, z1: 36, speed: 0.22 }),
  person('tan-gau-1', 'lane', -126.2, 36.1, looks.mint, { yaw: 1.3 }),
  person('tan-gau-2', 'lane', -125.2, 36.4, looks.sun, { yaw: -1.8 }),
  person('di-hoc-ve', 'lane', -130.4, 37.2, looks.pupil, { x1: -127.6, z1: 38.4, speed: 0.3 }),
  beast('cho-xom', 'lane', -121.4, 34.9, 'dog', '#a8703f', { x1: -115.4, z1: 34.6, speed: 0.5 }),
  beast('ga-xom', 'lane', -110.8, 38, 'hen', '#c9793e', { yaw: -1.1 }),
  person('khach-1', 'plaza', -12, 30.6, looks.sky, { x1: -6.4, z1: 30.5, speed: 0.22 }),
  person('khach-2', 'plaza', -4.7, 29.5, looks.sun, { yaw: 1.2 }),
  person('khach-3', 'plaza', -3.8, 30, looks.mint, { yaw: -2 }),
  person('khach-4', 'plaza', 8.2, 31.6, looks.pupil, { x1: 13.8, z1: 31.6, speed: 0.24 }),
  person('khach-5', 'plaza', 10, 28.8, looks.aunt, { yaw: 0.3 }),
  beast('cho-san', 'plaza', -9.4, 32, 'dog', '#efe6d6', { x1: -13, z1: 32.4, speed: 0.45 }),
  beast('meo-san', 'plaza', 12.6, 29.8, 'cat', '#e0a04e', { yaw: -0.6 }),
]
