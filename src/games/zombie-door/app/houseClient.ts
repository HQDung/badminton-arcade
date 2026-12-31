// The line to the room that guards one house together (server/houseRoom.ts). It comes back by itself for as long as the room keeps the seat.
import { houseRoomPath, type HouseCommand, type HouseEntry, type HouseEvent } from '../gameplay/houseProtocol'

export type HouseHandlers = {
  /** Everything the room says, `house_error` included. */
  heard(event: HouseEvent): void
  /** The line is cut and is being tried again. */
  waiting(): void
  /** Over for good: `replaced` when the same person opened it somewhere else. */
  closed(replaced: boolean): void
}
/** The room keeps a seat for fifteen seconds. */
export const keptFor = 15_000
const again = 1000, patience = 8000

export function connectHouse(entry: HouseEntry, on: HouseHandlers) {
  let socket: WebSocket | null = null, timer: ReturnType<typeof setTimeout> | undefined, over = false, until = 0
  let code = entry.type === 'house_join' ? entry.code : '', seat = entry.type === 'house_join' ? entry.resume : undefined
  // Whoever has loaded the page anew has the same seconds to come back.
  if (seat) until = Date.now() + keptFor
  const { type: _, ...guest } = entry
  const send = (command: HouseCommand) => { if (socket?.readyState === WebSocket.OPEN) socket.send(JSON.stringify(command)) }
  function end(replaced = false) {
    if (over) return
    over = true
    clearTimeout(timer)
    const old = socket
    socket = null
    old?.close()
    on.closed(replaced)
  }
  function open() {
    const ws = new WebSocket(`${location.protocol === 'https:' ? 'wss:' : 'ws:'}//${location.host}${houseRoomPath}`)
    socket = ws
    let inside = false
    const lost = (replaced = false) => {
      if (socket !== ws || over) return
      clearTimeout(timer)
      socket = null
      ws.close()
      if (inside) until = Date.now() + keptFor
      if (replaced || !seat || Date.now() + again >= until) return end(replaced)
      on.waiting()
      timer = setTimeout(open, again)
    }
    timer = setTimeout(lost, patience)
    ws.addEventListener('open', () => { if (socket === ws) send(seat ? { ...guest, type: 'house_join', code, resume: seat, ticket: undefined } : entry) })
    ws.addEventListener('close', ({ code: why }) => lost(why === 4001))
    ws.addEventListener('message', ({ data }) => {
      if (socket !== ws || over) return
      let event: HouseEvent
      try { event = JSON.parse(data) } catch { return }
      if (event.type === 'house_joined') {
        clearTimeout(timer)
        inside = true
        code = event.code
        seat = event.seat
      }
      on.heard(event)
      // Refused at the door: nothing more will come.
      if (event.type === 'house_error' && !inside) end()
    })
  }
  open()
  return {
    send,
    leave() {
      send({ type: 'house_leave' })
      over = true
      clearTimeout(timer)
      const old = socket
      socket = null
      old?.close()
    },
  }
}
export type HouseClient = ReturnType<typeof connectHouse>
