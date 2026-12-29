// The Casilô model viewer and floor directory. A lazy full-screen dialog: the
// Forma exterior, lobby and three furnished upper floors can be orbited on any
// screen, while every game room is listed with its floor and a clear Coming
// soon badge. Nothing here starts a session, takes chips or changes Xu.
import { useEffect, useRef, useState, type KeyboardEvent } from 'react'
import { CasiloGameIcon, OrbitIcon, VenueViewIcon } from './icons'
import { Sheet } from './Sheet'
import type { CasiloPreview, CasiloPreviewState } from './casiloPreview'
import {
  casiloFloors, casiloGamesOnFloor, casiloPlayableGames, type CasiloFloorId, type CasiloGameId,
} from './casiloLayout'
import { casiloViewIds, type CasiloViewId } from './casiloView'
import type { Copy } from './i18n'
import './casiloViewer.css'

type PreviewState = CasiloPreviewState | 'unavailable'


const floorOfView = (view: CasiloViewId): CasiloFloorId | null =>
  view === 'lobby' ? 0 : view === 'floor-1' ? 1 : view === 'floor-2' ? 2 : view === 'floor-3' ? 3 : null

export type CasiloOverlayProps = {
  text: Copy
  initialView?: CasiloViewId
  /** Reduced motion keeps the exterior LED signs at a steady glow. */
  reduced?: boolean
  /** Opens a playable game from the floor directory (Xì dách for now). */
  onPlay?: (game: CasiloGameId) => void
  onClose: () => void
  /** A child card table owns its live hand; keep the viewer behind it too. */
  closeDisabled?: boolean
}

export function CasiloOverlay({ text, initialView = 'exterior', reduced = false, onPlay, onClose, closeDisabled = false }: CasiloOverlayProps) {
  const copy = text.casilo
  const [view, setView] = useState<CasiloViewId>(initialView)
  const [state, setState] = useState<PreviewState>('loading')
  const canvas = useRef<HTMLCanvasElement>(null)
  const preview = useRef<CasiloPreview | null>(null)
  const viewRef = useRef(view)
  viewRef.current = view

  useEffect(() => {
    let active = true
    import('./casiloPreview').then(({ mountCasiloPreview }) => {
      if (!active || !canvas.current) return
      preview.current = mountCasiloPreview(canvas.current, (next) => {
        if (active) setState(next)
      }, { motion: !reduced })
      setState('loading')
      preview.current.show(viewRef.current)
    }).catch(() => { if (active) setState('unavailable') })
    return () => {
      active = false
      preview.current?.dispose()
      preview.current = null
    }
  }, [])

  useEffect(() => {
    preview.current?.show(view)
  }, [view])

  function keyboard(event: KeyboardEvent<HTMLCanvasElement>) {
    const action = event.key
    const handled = ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', '+', '=', '-', '_', '0', 'r', 'R']
    if (!handled.includes(action)) return
    event.preventDefault()
    const current = preview.current
    if (!current) return
    if (action === 'ArrowLeft') current.rotate(-0.2, 0)
    else if (action === 'ArrowRight') current.rotate(0.2, 0)
    else if (action === 'ArrowUp') current.rotate(0, -0.12)
    else if (action === 'ArrowDown') current.rotate(0, 0.12)
    else if (action === '+' || action === '=') current.zoom(0.88)
    else if (action === '-' || action === '_') current.zoom(1.14)
    else current.resetView()
  }

  const activeFloor = floorOfView(view)
  const previewLabel = view === 'exterior'
    ? copy.exterior
    : copy.floorNames[casiloFloors[activeFloor!].model]

  return (
    <Sheet title={copy.title} closeLabel={copy.close} onClose={onClose} dismissible={!closeDisabled} closeDisabled={closeDisabled} placement="center"
      className="casilo-sheet casilo-viewer" badge={<span className="casilo-kicker">{copy.kicker}</span>}>
      <div className="casilo-body">
        <section className="casilo-stage" aria-label={copy.previewAria} data-view={view}>
          <canvas ref={canvas} tabIndex={0} aria-label={copy.previewInstructions}
            onKeyDown={keyboard} />
          <span className="casilo-state" role="status" data-state={state}>
            {state === 'loading' ? copy.loading
              : state === 'ready' ? copy.ready
                : state === 'fallback' ? copy.fallback
                  : copy.unavailable}
          </span>
          <div className="casilo-current" aria-hidden="true">
            <span>{previewLabel}</span>
            <small>{copy.modelOnlyNote}</small>
          </div>
          <div className="casilo-camera" role="group" aria-label={copy.cameraAria}>
            <button type="button" aria-label={copy.rotateLeft} title={copy.rotateLeft}
              onClick={() => preview.current?.rotate(-0.3, 0)}><OrbitIcon kind="left" /></button>
            <button type="button" aria-label={copy.rotateRight} title={copy.rotateRight}
              onClick={() => preview.current?.rotate(0.3, 0)}><OrbitIcon kind="right" /></button>
            <button type="button" aria-label={copy.tiltUp} title={copy.tiltUp}
              onClick={() => preview.current?.rotate(0, -0.16)}><OrbitIcon kind="up" /></button>
            <button type="button" aria-label={copy.tiltDown} title={copy.tiltDown}
              onClick={() => preview.current?.rotate(0, 0.16)}><OrbitIcon kind="down" /></button>
            <button type="button" aria-label={copy.zoomOut} title={copy.zoomOut}
              onClick={() => preview.current?.zoom(1.16)}><span aria-hidden="true">−</span></button>
            <button type="button" aria-label={copy.zoomIn} title={copy.zoomIn}
              onClick={() => preview.current?.zoom(0.86)}><span aria-hidden="true">+</span></button>
            <button type="button" aria-label={copy.resetView} title={copy.resetView}
              onClick={() => preview.current?.resetView()}><OrbitIcon kind="reset" /></button>
          </div>
        </section>

        <aside className="casilo-directory" aria-label={copy.directoryAria}>
          <nav className="casilo-views" aria-label={copy.viewsAria}>
            {casiloViewIds.map((id) => (
              <button key={id} type="button" aria-pressed={view === id}
                onClick={() => setView(id)}>
                <span aria-hidden="true" className="casilo-view-mark">
                  {id === 'exterior' ? <VenueViewIcon view="exterior" /> : id === 'lobby' ? <VenueViewIcon view="lobby" /> : <span className="casilo-view-floor">{id.slice(-1)}</span>}
                </span>
                {id === 'exterior' ? copy.exterior : copy.floorTabs[casiloFloors[floorOfView(id)!].model]}
              </button>
            ))}
          </nav>

          {casiloFloors.map((floor) => {
            const games = casiloGamesOnFloor(floor.id)
            const active = activeFloor === floor.id
            return (
              <section key={floor.id} className="casilo-floor" data-active={active || undefined}
                aria-labelledby={`casilo-floor-${floor.id}`}>
                <button type="button" className="casilo-floor-head" aria-pressed={active}
                  onClick={() => setView(floor.model)}>
                  <span id={`casilo-floor-${floor.id}`}>{copy.floorNames[floor.model]}</span>
                  <small>{copy.clearHeight(floor.clearHeight)}</small>
                </button>
                {games.length > 0 ? (
                  <ul className="casilo-games" aria-label={copy.floorGamesAria(copy.floorNames[floor.model])}>
                    {games.map((game) => casiloPlayableGames.includes(game.id) ? (
                      <li key={game.id} data-playable>
                        <button type="button" onClick={() => setView(floor.model)}
                          aria-label={copy.gameRow(copy.games[game.id], copy.playable)}>
                          <span className="casilo-game-icon" aria-hidden="true"><CasiloGameIcon game={game.id} /></span>
                          <span className="casilo-game-copy">
                            <strong>{copy.games[game.id]}</strong>
                            <small>{copy.roomOnFloor(floor.id)}</small>
                          </span>
                          <span className="casilo-ready">{copy.playable}</span>
                        </button>
                        <button type="button" className="casilo-play" onClick={() => onPlay?.(game.id)}>
                          {copy.playGames[game.id]}
                        </button>
                      </li>
                    ) : (
                      <li key={game.id}>
                        <button type="button" onClick={() => setView(floor.model)}
                          aria-label={copy.gameRow(copy.games[game.id], copy.comingSoon)}>
                          <span className="casilo-game-icon" aria-hidden="true"><CasiloGameIcon game={game.id} /></span>
                          <span className="casilo-game-copy">
                            <strong>{copy.games[game.id]}</strong>
                            <small>{game.id === 'bowling' ? copy.bowlingNote : copy.roomOnFloor(floor.id)}</small>
                          </span>
                          <span className="casilo-soon">{copy.comingSoon}</span>
                        </button>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="casilo-lobby-note">{copy.lobbyNote}</p>
                )}
              </section>
            )
          })}
        </aside>
      </div>
    </Sheet>
  )
}
