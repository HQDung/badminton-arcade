import { openParkDatabase } from './park/nodeDatabase.ts'
import { createPvpServer } from './roomManager.ts'

const port = Number(process.env.PORT ?? 8787)
const host = process.env.HOST ?? '0.0.0.0'

const database = process.env.ARCADE_PARK_DB ? openParkDatabase(process.env.ARCADE_PARK_DB) : undefined
const handle = await createPvpServer({ port, host, parkDatabase: database })
console.log(`[badminton-pvp] WebSocket server listening on ws://${host}:${handle.port} (GET /health)`)

const shutdown = async () => {
  await handle.close()
  process.exit(0)
}

process.on('SIGINT', shutdown)
process.on('SIGTERM', shutdown)
