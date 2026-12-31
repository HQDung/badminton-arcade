import type { AbstractEngine } from '@babylonjs/core/Engines/abstractEngine'
import type { DataBuffer } from '@babylonjs/core/Buffers/dataBuffer'
import type { Scene } from '@babylonjs/core/scene'

// Once a shape is on the graphics card the engine still keeps it in the page's own memory, for the one time the
// device takes the graphics away and gives them back, and for whoever measures a mesh. This moves that copy out of
// the page into a packed Blob, which the browser keeps elsewhere. Whoever reads it gets it back from the graphics card at
// once, and stays with it; after the graphics were lost all of it is fetched from the Blobs before anything is drawn.
type List = Float32Array<ArrayBuffer> | Uint8Array<ArrayBuffer> | Uint16Array<ArrayBuffer> | Uint32Array<ArrayBuffer>
type Kept = { _data: unknown; _buffer: DataBuffer | null; _updatable: boolean }
type Shape = { _indices: unknown; _indexBuffer: DataBuffer | null; _indexBufferIsUpdatable: boolean; _totalIndices?: number; _vertexBuffers: Record<string, { _buffer: Kept }> }
type Card = { _gl?: WebGL2RenderingContext; webGLVersion: number; _restoreEngineAfterContextLost(init: () => unknown): void }

/** Smaller ones are not worth a Blob each. */
const least = 32 * 1024
/** How much is moved in one go, and for how long one looks for more: less than a slow phone's frame notices. */
const slice = 256 * 1024, patience = 1
const late = 40
// Read once since, so it would be read again: these stay.
const wanted = new WeakSet<object>()

const through = (blob: Blob, change: CompressionStream | DecompressionStream) => new Response(blob.stream().pipeThrough(change))

export function parkShapes(scene: Scene) {
  const engine = scene.getEngine() as AbstractEngine & Card, parked = new Map<object, () => Promise<void>>()
  let packing: Promise<void> | undefined
  let timer: ReturnType<typeof setTimeout> | undefined, lost = false, stopped = false
  if (!engine._gl || engine.webGLVersion < 2 || typeof Blob === 'undefined') return { rest: () => false, stop() {} }

  /** The list back from the graphics card, in the form it had. */
  function readBack(from: DataBuffer, make: Maker, length: number): List | null {
    const gl = engine._gl!
    // Corners that fit in two bytes are given to the card so, whatever they were kept in.
    const list = new (make === Uint32Array && !from.is32Bits ? Uint16Array : make)(length)
    gl.bindBuffer(gl.COPY_READ_BUFFER, from.underlyingResource as WebGLBuffer)
    gl.getBufferSubData(gl.COPY_READ_BUFFER, 0, list)
    gl.bindBuffer(gl.COPY_READ_BUFFER, null)
    return list.constructor === make ? list : make.from(list)
  }

  function park<K extends string>(owner: Record<K, unknown>, key: K, list: List, card: () => DataBuffer | null) {
    hide(owner, key, new Blob([list]), list.constructor as Maker, list.length, card)
  }
  // Apart from `park`, or what is made here would keep the list itself.
  function hide<K extends string>(owner: Record<K, unknown>, key: K, blob: Blob, make: Maker, length: number, card: () => DataBuffer | null) {
    const show = (value: unknown) => {
      parked.delete(owner)
      Object.defineProperty(owner, key, { value, writable: true, configurable: true, enumerable: true })
      return value
    }
    Object.defineProperty(owner, key, {
      configurable: true, enumerable: true, set: show,
      get() {
        const from = card()
        if (lost || !from) return null
        wanted.add(owner)
        return show(readBack(from, make, length))
      },
    })
    let kept = blob, packed = false
    parked.set(owner, async () => {
      const list = new make(await (packed ? through(kept, new DecompressionStream('deflate-raw')) : kept).arrayBuffer())
      if (parked.has(owner)) show(list)
    })
    // The browser packs it beside the page. Until then, and where it cannot, the plain one is kept.
    if (typeof CompressionStream === 'undefined') return
    packing = through(kept, new CompressionStream('deflate-raw')).blob().then((small) => {
      kept = small
      packed = true
    }, () => {})
  }

  const ready = (list: unknown, owner: object): list is List => (list instanceof Float32Array || list instanceof Uint8Array || list instanceof Uint16Array || list instanceof Uint32Array)
    && list.byteLength >= least && list.byteLength === list.buffer.byteLength && !wanted.has(owner)

  // Where the round through all shapes stands: looking at every one of them each time would cost more than the moving.
  let round: Shape[] = [], at = 0
  /** Moves the next few shapes. False once a whole round is over. */
  function rest(most = slice) {
    if (lost) return false
    if (at >= round.length) {
      for (const owner of parked.keys()) if ((owner as { _isDisposed?: boolean })._isDisposed) parked.delete(owner)
      round = scene.geometries.slice() as unknown as Shape[]
      at = 0
    }
    const until = performance.now() + patience
    for (let moved = 0; at < round.length && moved < most && performance.now() < until;) {
      const taken = parkOne(round[at])
      if (taken) moved += taken
      else at++
    }
    if (at < round.length) return true
    round = []
    at = 0
    return false
  }
  /** Moves one list of a shape, and tells its size; 0 when none is left to move. */
  function parkOne(geometry: Shape) {
    if (!parked.has(geometry) && !geometry._indexBufferIsUpdatable && geometry._indexBuffer) {
      const list = geometry._indices
      if (ready(list, geometry)) {
        geometry._totalIndices = list.length
        park(geometry, '_indices', list, () => geometry._indexBuffer)
        return list.byteLength
      }
    }
    for (const kind in geometry._vertexBuffers) {
      const kept = geometry._vertexBuffers[kind]._buffer
      if (!kept || parked.has(kept) || kept._updatable || !kept._buffer) continue
      const list = kept._data
      if (!ready(list, kept)) continue
      park(kept, '_data', list, () => kept._buffer)
      return list.byteLength
    }
    return 0
  }

  const lose = engine.onContextLostObservable.add(() => { lost = true })
  const back = engine.onContextRestoredObservable.add(() => { lost = false })
  // The engine builds everything anew from its lists, so they come first.
  const restore = engine._restoreEngineAfterContextLost
  engine._restoreEngineAfterContextLost = function (init) {
    restore.call(this, async () => {
      // One that cannot be read must not keep all the others from coming back.
      await Promise.allSettled([...parked.values()].map((fetch) => fetch()))
      return init()
    })
  }

  // A little at a time, and now and then for whatever was built since. A timer that comes late says that the page
  // has its hands full, building or drawing: then this waits, for nothing here is urgent.
  let due = 0
  const next = (wait: number) => {
    due = performance.now() + wait
    timer = setTimeout(step, wait)
  }
  const step = () => {
    if (scene.isDisposed) return
    if (performance.now() - due > late) next(500)
    else {
      const more = rest()
      // One after another, or the plain ones would pile up.
      void Promise.resolve(packing).then(() => { if (!stopped) next(more ? 30 : 10_000) })
    }
  }
  next(1000)
  const stop = () => {
    stopped = true
    clearTimeout(timer)
    parked.clear()
    round = []
    engine.onContextLostObservable.remove(lose)
    engine.onContextRestoredObservable.remove(back)
  }
  scene.onDisposeObservable.addOnce(stop)
  return { rest, stop }
}
type Maker = { new(size: number): List; new(from: ArrayBuffer): List; from(list: ArrayLike<number>): List }
