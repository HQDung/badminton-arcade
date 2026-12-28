import type { IncomingMessage, ServerResponse } from 'node:http'
import { handleArcadeCloud } from '../../worker/arcadeCloud.ts'
import type { D1Database } from '../../worker/fishingCloud.ts'

// The Vite development proxy preserves Host and Origin so the existing cloud
// handler applies the same origin and payload checks as the Worker.
export async function serveParkCloud(req: IncomingMessage, res: ServerResponse, database: D1Database) {
  try {
    const chunks: Buffer[] = []
    let size = 0
    for await (const part of req) {
      const chunk = Buffer.from(part)
      size += chunk.length
      if (size > 1024 * 1024) { res.writeHead(413).end(); return }
      chunks.push(chunk)
    }
    const headers = new Headers()
    for (const [key, value] of Object.entries(req.headers))
      if (typeof value === 'string') headers.set(key, value)
    const response = await handleArcadeCloud(new Request('http://' + req.headers.host + req.url, {
      method: req.method, headers, ...(req.method === 'POST' && { body: new Uint8Array(Buffer.concat(chunks)) }),
    }), database)
    res.writeHead(response.status, Object.fromEntries(response.headers))
    res.end(await response.text())
  } catch { res.writeHead(503).end() }
}
