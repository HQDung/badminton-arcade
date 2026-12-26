import { thinCells, type FarJob } from './farShape'
self.onmessage = async ({ data }: MessageEvent<FarJob>) => {
  const look = await thinCells(data)
  self.postMessage(look, { transfer: [look.indices.buffer, look.far.buffer] })
}
