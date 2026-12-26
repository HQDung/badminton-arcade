// Hash-addressed URLs of the Forma-built Casilô GLBs. Keeping them in one
// tiny module lets the viewer and the city adapter load only the model they
// need, while Vite still fingerprints every file in the production build.
import type { CasiloModelId } from './casiloLayout'
import exterior from './assets/casilo/exterior.glb?url&no-inline'
import lobby from './assets/casilo/lobby.glb?url&no-inline'
import floor1 from './assets/casilo/floor-1.glb?url&no-inline'
import floor2 from './assets/casilo/floor-2.glb?url&no-inline'
import floor3 from './assets/casilo/floor-3.glb?url&no-inline'
import xiDach from './assets/casilo/xi-dach.glb?url&no-inline'
import holdem from './assets/casilo/holdem.glb?url&no-inline'
import tienLen from './assets/casilo/tien-len.glb?url&no-inline'
import chess from './assets/casilo/chess.glb?url&no-inline'
import xiangqi from './assets/casilo/xiangqi.glb?url&no-inline'
import bowling from './assets/casilo/bowling.glb?url&no-inline'
import pool from './assets/casilo/pool.glb?url&no-inline'
import darts from './assets/casilo/darts.glb?url&no-inline'
import dominoes from './assets/casilo/dominoes.glb?url&no-inline'
import carrom from './assets/casilo/carrom.glb?url&no-inline'
import airHockey from './assets/casilo/air-hockey.glb?url&no-inline'

export const casiloModelUrls: Record<CasiloModelId, string> = {
  exterior, lobby, 'floor-1': floor1, 'floor-2': floor2, 'floor-3': floor3,
  'xi-dach': xiDach, holdem, 'tien-len': tienLen, chess, xiangqi, bowling, pool, darts, dominoes, carrom, 'air-hockey': airHockey,
}

export const casiloModelGlb = (id: CasiloModelId): string => `src/assets/casilo/${id}.glb`
