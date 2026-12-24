import type { LoosePiece } from './impostor'

// What has dropped tumbles off and out of sight.
export function stepLoose(pieces: readonly LoosePiece[], delta: number): void {
  for (let i = 0; i < pieces.length; i++) {
    const piece = pieces[i]
    if (!piece.node.isEnabled()) continue
    piece.up -= 9 * delta
    piece.node.position.y += piece.up * delta
    piece.node.position.x += 0.5 * piece.side * delta
    piece.node.rotation.z += 5 * piece.side * delta
    if (piece.node.position.y < -1) piece.node.setEnabled(false)
  }
}
