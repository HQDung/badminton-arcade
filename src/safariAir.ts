// Each habitat's own sky, light, haze and weather. Near a border they mix, by the
// same shares as the ground, so nothing switches at a line. Pure data.
import { habitatIds, type HabitatId } from './safariLand'

export const weatherIds = ['dust', 'fly', 'sand', 'rain', 'leaf', 'snow', 'petal', 'ash', 'red', 'glow'] as const
export type WeatherId = typeof weatherIds[number]

// Top of the sky, horizon, sunlight, how strong it is, light from the sky, haze,
// what is in the air and how much of it.
type Air = readonly [string, string, string, number, number, number, WeatherId, number]
const airs: Record<HabitatId, Air> = {
  savan: ['#4f9cc4', '#f6cf9d', '#ffdfae', 1.15, 0.95, 0.0028, 'dust', 0.12],
  ho: ['#68b4d4', '#ffe0c4', '#ffe9c4', 1.1, 1, 0.0032, 'fly', 0.1],
  samac: ['#3f98d6', '#ffdc93', '#fff0bd', 1.4, 1, 0.0075, 'sand', 0.9],
  dam: ['#64796c', '#a3b293', '#d5dbae', 0.5, 0.85, 0.019, 'fly', 0.55],
  rung: ['#405a64', '#8aa19c', '#c4d8d0', 0.45, 0.78, 0.0105, 'rain', 1],
  tre: ['#86bdb8', '#e2ebc4', '#f2f3c2', 0.95, 0.95, 0.0075, 'leaf', 0.4],
  tuyet: ['#86a6c4', '#dfe9f0', '#dcebff', 0.7, 0.85, 0.0125, 'snow', 1],
  nui: ['#3f7bb8', '#c9dce8', '#fff3de', 1.15, 0.9, 0.0045, 'snow', 0.18],
  ruong: ['#55aede', '#fff0c0', '#ffefc2', 1.2, 1, 0.0034, 'petal', 0.25],
  bien: ['#2fa6dc', '#d3f1ee', '#fff3cf', 1.35, 1.05, 0.0028, 'dust', 0.05],
  may: ['#a9bcbc', '#d7e2dc', '#e3ece0', 0.55, 0.95, 0.021, 'rain', 0.12],
  uc: ['#3d8fd0', '#ffc48e', '#ffd9a0', 1.4, 0.95, 0.004, 'sand', 0.3],
  lua: ['#4a3236', '#c5684a', '#ffb287', 0.7, 0.75, 0.0095, 'ash', 0.7],
  dem: ['#141a44', '#3a4f86', '#a9b8ff', 0.3, 0.72, 0.0105, 'glow', 0.75],
  thu: ['#6fa9cf', '#ffdcae', '#ffd49a', 1.05, 0.95, 0.0055, 'red', 0.6],
}
export const rgb = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255)

// Twelve numbers a habitat: three colours, then sunlight, sky light and haze.
export const airStride = 12
export const airTable = new Float32Array(habitatIds.flatMap((id) => {
  const [top, low, sun, strength, light, haze] = airs[id]
  return [...rgb(top), ...rgb(low), ...rgb(sun), strength, light, haze]
}))
export const weatherOf = new Uint8Array(habitatIds.map((id) => weatherIds.indexOf(airs[id][6])))
export const weatherShare = new Float32Array(habitatIds.map((id) => airs[id][7]))

// Speed x, y, z; width, height, depth; colour; seconds in the air; sway; how high it starts.
const kinds: Record<WeatherId, readonly [number, number, number, number, number, number, string, number, number, number]> = {
  dust: [1.6, 0.1, 0.6, 0.06, 0.06, 0.06, '#ffe6ae', 6, 0.7, 4.5],
  fly: [0.2, 0.1, 0.1, 0.09, 0.09, 0.09, '#f2ff8a', 5, 1.3, 4.5],
  sand: [12, -0.3, 4, 0.3, 0.04, 0.05, '#f1cb84', 2.2, 0.6, 4.5],
  rain: [1.2, -19, 0, 0.03, 0.8, 0.03, '#bcd9e2', 1.1, 0, 17],
  leaf: [1.3, -1.5, 0.7, 0.2, 0.03, 0.12, '#a3bd4c', 7, 1.6, 13],
  snow: [1.1, -1.9, 0.5, 0.11, 0.11, 0.11, '#ffffff', 7, 1, 13],
  petal: [1, -0.9, 0.5, 0.12, 0.03, 0.12, '#fff6d8', 8, 1.4, 13],
  ash: [0.8, -1.1, 0.4, 0.1, 0.03, 0.1, '#d8cfca', 9, 1.3, 13],
  red: [1.2, -1.3, 0.6, 0.2, 0.03, 0.16, '#e5662d', 8, 1.7, 13],
  glow: [0.2, 0.25, 0.1, 0.1, 0.1, 0.1, '#7ff5ff', 6, 1.5, 5],
}
export const weatherStride = 12
export const weatherTable = new Float32Array(weatherIds.flatMap((id) => {
  const [vx, vy, vz, w, h, d, color, life, sway, high] = kinds[id]
  return [vx, vy, vz, w, h, d, ...rgb(color), life, sway, high]
}))
