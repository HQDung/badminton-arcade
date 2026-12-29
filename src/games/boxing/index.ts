// Public entrypoint for "Đấm vào mồm" (Jawbreaker Ring).
export const loadBoxing = () => import('./ui/BoxingGame').then((m) => ({ default: m.BoxingGame }))
export type { BoxingGameProps } from './ui/BoxingGame'
