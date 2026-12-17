import { useEffect, useRef, useState } from 'react'
import type { GameController } from './court'
import type { Copy } from './i18n'
import { Sheet } from './Sheet'
import {
  advancePhoShift, nearbyPhoTarget, noodleQuality, phoAverageSatisfaction, phoPatienceMs, phoShiftMs,
  startPhoShift, usePhoStation, type PhoTarget, type PhoToppings,
} from './phoShift'

const defaultToppings: PhoToppings = { recipe: 'tai', onions: true, extra: false }

function orderLabel(order: PhoToppings, copy: Copy['phoShift']) {
  return [copy.recipes[order.recipe], !order.onions && copy.noOnions, order.extra && copy.extraNoodles]
    .filter(Boolean).join(' · ')
}

type Props = {
  game: GameController
  text: Copy
  onEarn: (coins: number) => void
  onExit: () => void
  onBlockInput: () => void
}

export function PhoService({ game, text, onEarn, onExit, onBlockInput }: Props) {
  const copy = text.phoShift
  const [shift] = useState(startPhoShift)
  const [paused, setPaused] = useState(false)
  const [target, setTarget] = useState<PhoTarget | null>(null)
  const [toppings, setToppings] = useState<PhoToppings | null>(null)
  const [, render] = useState(0)
  const lastTick = useRef<number | null>(null)
  const finished = shift.elapsed === phoShiftMs

  function advance() {
    const now = performance.now()
    const elapsed = lastTick.current === null ? 0 : Math.max(0, now - lastTick.current)
    lastTick.current = now
    advancePhoShift(shift, shift.elapsed + elapsed)
  }

  function currentTarget() {
    const { x, z } = game.getPlayerPosition()
    return nearbyPhoTarget(x, z)
  }

  useEffect(() => {
    if (paused || finished) return
    function tick() {
      if (document.hidden) return
      advance()
      const near = currentTarget()
      setTarget(near)
      if (near !== 'assembly') setToppings(null)
      game.showPhoShift(shift)
      render((count) => count + 1)
    }
    function visibility() {
      if (document.hidden) {
        lastTick.current = null
        game.stopLobbyWalk()
      } else {
        tick()
      }
    }
    tick()
    const timer = window.setInterval(tick, 100)
    document.addEventListener('visibilitychange', visibility)
    return () => {
      window.clearInterval(timer)
      document.removeEventListener('visibilitychange', visibility)
      lastTick.current = null
    }
  }, [game, shift, paused, finished])

  useEffect(() => () => game.showPhoShift(null), [game])

  function pause() {
    if (paused || finished) return
    advance()
    onBlockInput()
    setPaused(true)
  }

  useEffect(() => {
    if (paused || finished) return
    function escape(event: KeyboardEvent) {
      if (event.key !== 'Escape' || event.repeat || document.querySelector('dialog[open]')) return
      event.preventDefault()
      pause()
    }
    window.addEventListener('keydown', escape)
    return () => window.removeEventListener('keydown', escape)
  })

  useEffect(() => {
    if (finished) {
      game.showPhoShift(null)
      onBlockInput()
    }
  }, [finished])

  function useStation(station: PhoTarget, selection?: PhoToppings) {
    if (paused || finished || document.hidden || currentTarget() !== station) return
    advance()
    if (station === 'assembly' && shift.bowl.stage === 'noodles' && !selection) {
      setToppings(defaultToppings)
      return
    }
    const coins = usePhoStation(shift, station, selection)
    if (coins) onEarn(coins)
    setToppings(null)
    game.showPhoShift(shift)
    render((count) => count + 1)
  }

  function discard() {
    if (paused || finished || currentTarget() !== 'broth') return
    shift.bowl = { stage: 'empty' }
    game.showPhoShift(shift)
    render((count) => count + 1)
  }

  function restart() {
    if (!game.enterPhoShift()) return
    Object.assign(shift, startPhoShift())
    lastTick.current = null
    setToppings(null)
    setTarget(null)
    setPaused(false)
    game.showPhoShift(shift)
    render((count) => count + 1)
  }

  const seconds = Math.ceil((phoShiftMs - shift.elapsed) / 1000)
  const clock = `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`
  const bowl = shift.bowl
  const orders = shift.customers.flatMap((customer, table) => customer?.phase === 'waiting'
    ? [{ table, order: customer.order, remaining: Math.ceil((phoPatienceMs - shift.elapsed + customer.since) / 1000) }]
    : [])
  const carried = bowl.stage === 'ready' ? orderLabel(bowl.toppings, copy)
    : bowl.stage === 'assembled' ? copy.assembled
      : bowl.stage === 'noodles' ? copy.plainNoodles : copy.empty
  const cookingMs = bowl.stage === 'cooking' ? shift.elapsed - bowl.since : null

  const action = target === 'noodles'
    ? bowl.stage === 'empty' ? copy.cook : bowl.stage === 'cooking' ? copy.drain : null
    : target === 'assembly' && bowl.stage === 'noodles' ? copy.assemble
      : target === 'broth' && bowl.stage === 'assembled' ? copy.broth
        : typeof target === 'number' && bowl.stage === 'ready' && shift.customers[target]?.phase === 'waiting'
          ? copy.serve(target + 1) : null

  return (
    <>
      {!finished && (
        <>
          <section className="pho-hud" aria-label={copy.orders}>
            <div className="pho-hud-top">
              <span aria-label={copy.time} role="timer">{clock}</span>
              <span>{copy.coins} <b>{shift.coins}</b></span>
            </div>
            <ul className="pho-orders">
              {orders.length === 0 && <li>{copy.noOrders}</li>}
              {orders.map(({ table, order, remaining }) => (
                <li key={table}>
                  <span><b>{copy.table(table + 1)}</b><small>{copy.patience(remaining)}</small></span>
                  <span>{orderLabel(order, copy)}</span>
                  <progress max={phoPatienceMs / 1000} value={remaining} aria-label={copy.patience(remaining)} />
                </li>
              ))}
            </ul>
            <div className="pho-carry">{copy.carried} <b>{carried}</b>
              {'quality' in bowl && <span> · {copy.quality[bowl.quality]}</span>}
            </div>
          </section>
          <button className="game-menu-button pho-pause" type="button" aria-label={copy.pause} onClick={pause}>
            <span aria-hidden="true">Ⅱ</span>
          </button>
          {!paused && (
            <>
              {target === 'noodles' && cookingMs !== null && (
                <div className="pho-station" data-quality={noodleQuality(cookingMs)}>
                  <b>{copy.quality[noodleQuality(cookingMs)]}</b>
                  <span>{copy.cookTime((cookingMs / 1000).toFixed(1))}</span>
                </div>
              )}
              {target === 'assembly' && toppings && (
                <form className="pho-station" onSubmit={(event) => { event.preventDefault(); useStation('assembly', toppings) }}>
                  <fieldset>
                    <legend>{copy.assemble}</legend>
                    {(['tai', 'nam', 'taiNam'] as const).map((recipe) => (
                      <label key={recipe}>
                        <input type="radio" name="pho-recipe" checked={toppings.recipe === recipe}
                          onChange={() => setToppings({ ...toppings, recipe })} /> {copy.recipes[recipe]}
                      </label>
                    ))}
                    <label>
                      <input type="checkbox" checked={!toppings.onions}
                        onChange={(event) => setToppings({ ...toppings, onions: !event.target.checked })} /> {copy.noOnions}
                    </label>
                    <label>
                      <input type="checkbox" checked={toppings.extra}
                        onChange={(event) => setToppings({ ...toppings, extra: event.target.checked })} /> {copy.extraNoodles}
                    </label>
                  </fieldset>
                  <button className="primary" type="submit">{copy.addToppings}</button>
                </form>
              )}
              {action && target !== null && !toppings && (
                <button type="button" id="city-action-pill" className="action-pill" onClick={() => useStation(target)}>{action}</button>
              )}
              {target === 'broth' && !action && (bowl.stage === 'ready' || bowl.stage === 'noodles') && (
                <button type="button" id="city-action-pill" className="action-pill" onClick={discard}>{copy.discard}</button>
              )}
            </>
          )}
        </>
      )}
      <Sheet open={paused && !finished} title={copy.paused} closeLabel={text.city.close} onClose={() => setPaused(false)}>
        <div className="pho-sheet-actions">
          <button type="button" className="primary" onClick={() => setPaused(false)}>{copy.resume}</button>
          <button type="button" className="city-talk" onClick={onExit}>{copy.leave}</button>
        </div>
      </Sheet>
      <Sheet open={finished} title={copy.results} closeLabel={text.city.close} onClose={onExit}>
        <dl className="pho-results">
          <div><dt>{copy.completed}</dt><dd>{shift.completed}</dd></div>
          <div><dt>{copy.failed}</dt><dd>{shift.failed}</dd></div>
          <div><dt>{copy.satisfaction}</dt><dd>{phoAverageSatisfaction(shift)}%</dd></div>
          <div><dt>{copy.coins}</dt><dd>{shift.coins}</dd></div>
        </dl>
        <div className="pho-sheet-actions">
          <button type="button" className="primary" onClick={restart}>{copy.restart}</button>
          <button type="button" className="city-talk" onClick={onExit}>{copy.leave}</button>
        </div>
      </Sheet>
    </>
  )
}
