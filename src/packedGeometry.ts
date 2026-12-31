import { VertexBuffer } from '@babylonjs/core/Buffers/buffer'
import { Geometry } from '@babylonjs/core/Meshes/geometry'

// The shapes of the world are built as plain lists of numbers, and the engine keeps what it is given for as long
// as the mesh lives (it needs it again when the device takes the graphics away and gives them back). A number in a
// plain list takes eight bytes, and the city has some 40 million of them: enough for a phone to close the page.
// The graphics card is only ever given four bytes for a number, and two for most corners, so nothing is lost by
// keeping no more than that. Imported once, by geometry.ts, before any mesh is made.
type Lists = Pick<Geometry, 'setVerticesData' | 'setIndices'>
const { setVerticesData, setIndices } = Geometry.prototype as Lists

/** A list of corners in as few bytes as its largest number allows. */
export function packIndices(indices: readonly number[]) {
  let most = 0
  for (let i = 0; i < indices.length; i++) if (indices[i] > most) most = indices[i]
  // 65535 itself means "start anew" to some devices.
  return most < 65535 ? Uint16Array.from(indices) : Uint32Array.from(indices)
}

/** Numbers from 0 to 1 in one byte each, or nothing where that would change any of them. Colours written as #rrggbb never change, nor do the corners
 *  of things without a picture, which are all 0. */
export function packBytes(numbers: ArrayLike<number>) {
  const bytes = new Uint8Array(numbers.length)
  for (let i = 0; i < numbers.length; i++) {
    const byte = Math.round(numbers[i] * 255)
    if (!(Math.abs(numbers[i] * 255 - byte) < 1e-4) || byte < 0 || byte > 255) return null
    bytes[i] = byte
  }
  return bytes
}

Object.assign(Geometry.prototype, {
  setVerticesData(this: Geometry, kind, data, updatable, stride) {
    const wide = kind === VertexBuffer.ColorKind ? 4 : kind === VertexBuffer.UVKind || kind === VertexBuffer.UV2Kind ? 2 : 0
    const bytes = wide && !updatable && (stride ?? wide) === wide && data.length % wide === 0 ? packBytes(data) : null
    if (bytes) {
      this.setVerticesBuffer(new VertexBuffer(this.getEngine(), bytes, kind, { updatable: false, postponeInternalCreation: !this.meshes.length, stride: wide, type: VertexBuffer.UNSIGNED_BYTE, normalized: true }))
      return
    }
    setVerticesData.call(this, kind, Array.isArray(data) ? Float32Array.from(data) : data, updatable, stride)
  },
  setIndices(this: Geometry, indices, totalVertices, updatable, keepParts) {
    // A list that is written again later may get larger numbers than it has now.
    setIndices.call(this, Array.isArray(indices) ? updatable ? Uint32Array.from(indices) : packIndices(indices) : indices, totalVertices, updatable, keepParts)
  },
} satisfies Lists)
