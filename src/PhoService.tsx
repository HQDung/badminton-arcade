import { useEffect, useEffectEvent, useRef, useState } from 'react'
import type { GameController } from './court'
import { navigatePhoMenu, PhoStars } from './PhoLevelPicker'
import { phoLevels, type PhoLevel } from './phoLevels'
import type { PhoReceipt } from './phoWallet'
import type { Copy } from './i18n'
import { Sheet } from './Sheet'
import { choosePhoIngredient, isPhoEnter, phoArrow, phoCommand } from './phoInput'
import {
  advancePhoShift, closePhoShift, discardPhoBowl, nearbyPhoTarget, nextPhoTarget, noodleQuality,
  phoAverageSatisfaction, phoCoinDelta, phoQueueSlots, phoRecipes,
  startPhoShift, usePhoStation, type PhoShift, type PhoTarget, type PhoToppings,
} from './phoShift'

const defaultToppings: PhoToppings = { recipe: 'tai', onions: true, extra: false }

function orderLabel(order: PhoToppings, copy: Copy['phoShift']) {
  return [copy.recipes[order.recipe], !order.onions && copy.noOnions, order.extra && copy.extraNoodles]
    .filter(Boolean).join(' · ')
}

type Props = {
  game: GameController
  text: Copy
  level: PhoLevel
  practice: boolean
  onEarn: (coins: number) => void
  onFinish: (shift: PhoShift) => PhoReceipt
  onExit: (back?: boolean) => void
  onBlockInput: () => void
}

export function PhoService({ game, text, level, practice, onEarn, onFinish, onExit, onBlockInput }: Props) {
  const copy = text.phoShift
  const [shift] = useState(() => startPhoShift(practice, level))
  const [paused, setPaused] = useState(false)
  const [target, setTarget] = useState<PhoTarget | null>(null)
  const [toppings, setToppings] = useState<PhoToppings | null>(null)
  const [, render] = useState(0)
  const [ticketsOpen, setTicketsOpen] = useState(true)
  const lastTick = useRef<number | null>(null)
  const credited = useRef(0)
  const receipt = useRef<PhoReceipt | null>(null)
  const resumeButton = useRef<HTMLButtonElement>(null)
  const restartButton = useRef<HTMLButtonElement>(null)
  const finished = shift.finished || shift.tutorial === 'ready'

  const earnNow = useRef(onEarn)
  earnNow.current = onEarn
  const finishNow = useRef(onFinish)
  finishNow.current = onFinish

  function advance() {
    const now = performance.now()
    const elapsed = lastTick.current === null ? 0 : Math.max(0, now - lastTick.current)
    lastTick.current = now
    advancePhoShift(shift, shift.elapsed + elapsed)
    const payment = phoCoinDelta(shift, credited.current)
    if (payment > 0) {
      credited.current = shift.coins
      earnNow.current(payment)
      game.phoSound('pay')
    }
    if (shift.finished && !receipt.current) {
      receipt.current = finishNow.current(shift)
      if (receipt.current.bonus > 0) game.phoSound('pay')
    }
  }

  function currentTarget() {
    const { x, z } = game.getPlayerPosition()
    return nearbyPhoTarget(x, z, shift)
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
    if (finished) {
      game.showPhoShift(null)
      onBlockInput()
    }
  }, [finished])

  function useStation(station: PhoTarget, selection?: PhoToppings) {
    if (paused || finished || document.hidden) return
    advance()
    if (currentTarget() !== station) return
    if (station === 'assembly' && shift.bowl.stage === 'noodles' && !selection) {
      onBlockInput()
      setToppings(defaultToppings)
      game.phoSound('interact')
      return
    }
    const before = shift.bowl.stage
    if (usePhoStation(shift, station, selection)) {
      game.phoSound(station === 'noodles' ? (before === 'empty' ? 'boil' : 'drain')
        : station === 'broth' ? 'broth' : typeof station === 'number' ? 'serve' : 'interact')
    }
    setToppings(null)
    game.showPhoShift(shift)
    render((count) => count + 1)
  }

  function discard() {
    if (paused || finished || document.hidden) return
    advance()
    if (!discardPhoBowl(shift)) return
    setToppings(null)
    game.phoSound('interact')
    game.showPhoShift(shift)
    render((count) => count + 1)
  }

  function restart(nextLevel = shift.level) {
    if ((!shift.finished && shift.tutorial !== 'ready') || !game.enterPhoShift()) return
    Object.assign(shift, startPhoShift(shift.tutorial !== null, nextLevel))
    receipt.current = null
    credited.current = 0
    setTicketsOpen(true)
    lastTick.current = null
    setToppings(null)
    setTarget(null)
    setPaused(false)
    game.showPhoShift(shift)
    game.phoSound('interact')
    render((count) => count + 1)
  }

  function closeService() {
    if (shift.tutorial || finished) {
      onExit(true)
      return
    }
    closePhoShift(shift)
    setToppings(null)
    setPaused(false)
  }

  const practiceOrder = shift.tutorial ? shift.customers[0]?.order : undefined
  const practiceMatches = !practiceOrder || (toppings?.recipe === practiceOrder.recipe
    && toppings.onions === practiceOrder.onions && toppings.extra === practiceOrder.extra)

  const keyDown = useEffectEvent((event: KeyboardEvent) => {
    if (event.repeat && isPhoEnter(event.code)) {
      event.preventDefault()
      return
    }
    if (paused || finished || document.hidden || event.defaultPrevented || event.isComposing
      || event.ctrlKey || event.metaKey || event.altKey || event.shiftKey) return
    const element = event.target instanceof HTMLElement ? event.target : null
    if (element?.isContentEditable || element?.matches('input[type="text"], textarea, select')) return
    const nativeButton = !!element?.closest('button, input, a[href]')
    const command = phoCommand(event.code, toppings !== null, nativeButton, !!document.querySelector('dialog[open]'))
    if (!command || (command === 'confirm' && nativeButton && !element?.closest('form.pho-station'))) return
    event.preventDefault()
    if (command === 'walk') {
      if (!event.repeat) game.setLobbyKey(event.code, true)
      return
    }
    if (event.repeat) return
    if (command === 'context') {
      const station = currentTarget()
      if (station !== null) useStation(station)
    } else if (command === 'confirm') {
      if (toppings && practiceMatches) useStation('assembly', toppings)
    } else if (command === 'ingredient') {
      setToppings((selection) => selection && choosePhoIngredient(selection, event.code))
    } else if (command === 'discard') {
      discard()
    } else if (command === 'orders') {
      setTicketsOpen((open) => !open)
    } else if (toppings) {
      setToppings(null)
    } else {
      pause()
    }
  })

  useEffect(() => {
    function down(event: KeyboardEvent) { keyDown(event) }
    function up(event: KeyboardEvent) {
      if (phoArrow(event.code)) game.setLobbyKey(event.code, false)
    }
    window.addEventListener('keydown', down)
    window.addEventListener('keyup', up)
    window.addEventListener('blur', game.stopLobbyWalk)
    return () => {
      window.removeEventListener('keydown', down)
      window.removeEventListener('keyup', up)
      window.removeEventListener('blur', game.stopLobbyWalk)
      game.stopLobbyWalk()
    }
  }, [game])

  const seconds = shift.closing || shift.level.durationMs === null ? 0 : Math.max(0, Math.ceil((shift.level.durationMs - shift.elapsed) / 1000))
  const clock = `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`
  const bowl = shift.bowl
  const orders = shift.customers.flatMap((customer, table) => customer?.phase === 'waiting'
    ? [{ table, order: customer.order, remaining: Math.ceil(shift.level.patienceMs / 1000 - (shift.elapsed - customer.seatedAt!) / 1000) }]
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

  const next = nextPhoTarget(shift)
  const hint = next === 'noodles' ? copy.towardNoodles
    : next === 'assembly' ? copy.towardAssembly
      : next === 'broth' ? copy.towardBroth : bowl.stage === 'ready' ? copy.towardTable : null
  const lesson = next === 'noodles' ? cookingMs === null ? copy.lessonCook : copy.lessonDrain
      : next === 'assembly' ? copy.lessonAssemble : next === 'broth' ? copy.lessonBroth : copy.lessonServe
  const payment = shift.lastPayment && shift.elapsed - shift.lastPayment.at < 1_700 ? shift.lastPayment : null
  const discardable = !shift.tutorial && !shift.closing && bowl.stage !== 'empty' && bowl.stage !== 'cooking'
  const keyboard = text.phoShift.keys

  const result = receipt.current
  const nextLevel = result?.stars ? phoLevels[shift.level.id] : undefined
  const average = phoAverageSatisfaction(shift)
  const namedLevel = copy.namedLevel(shift.level.id, copy.levelNames[shift.level.id - 1])
  const goal = shift.level.mode === 'rush' ? shift.level.thresholds.find((value) => value > shift.completed) ?? shift.level.thresholds[2] : shift.level.target
  const resultMessage = shift.closing === 'quit' ? copy.endedEarly
    : shift.closing === 'impatience' ? copy.failedImpatience
      : result?.stars ? null : copy.missedGoals

  return (
    <>
      {!finished && (
        <>
          <section className="pho-hud" aria-label={copy.orders}>
            <div className="pho-hud-top">
              {shift.tutorial ? <b>{copy.practice}</b> : <>
                {shift.level.durationMs === null || shift.closing ? <b>{copy.modes[shift.level.mode]}</b> : <span aria-label={copy.time} role="timer">{clock}</span>}
                <span>{copy.coins} <b>{shift.coins}</b></span>
              </>}
            </div>
            {shift.tutorial ? <p className="pho-lesson">{lesson}</p> : (
              <div className="pho-aims">
                <b>{namedLevel}</b>
                <span data-met={shift.completed >= goal}>{copy.servedProgress(shift.completed, goal)}</span>
                {shift.level.mode !== 'rush' && <span>{copy.liveSatisfaction(average)}</span>}
                {shift.level.impatienceLimit && <span>{copy.impatienceProgress(shift.impatient, shift.level.impatienceLimit)}</span>}
              </div>
            )}
            {!shift.tutorial && <div className="pho-queue-status">
              <span>{shift.closing ? copy.closing : copy.queue(shift.queue.length, phoQueueSlots.length)}</span>
              <span>{shift.departing?.phase === 'checkout' && copy.checkout}</span>
            </div>}
            {shift.tutorial !== 'ready' && !shift.closing && (
              <button className="pho-ticket-toggle" type="button" aria-expanded={ticketsOpen}
                onClick={() => setTicketsOpen((open) => !open)}>{copy.orders} <kbd>{keyboard.orders}</kbd></button>
            )}
            {ticketsOpen && shift.tutorial !== 'ready' && !shift.closing && (
              <ul className="pho-orders">
                {orders.length === 0 && <li>{copy.noOrders}</li>}
                {orders.map(({ table, order, remaining }) => (
                  <li key={table} data-urgent={!shift.tutorial && remaining <= 12}>
                    <span className="pho-order-meta">
                      <b>{copy.table(table + 1)}</b>
                      <small>{shift.tutorial ? copy.practiceOrder : copy.patience(remaining)}</small>
                    </span>
                    <span className="pho-order-recipe">{copy.recipes[order.recipe]}</span>
                    {(!order.onions || order.extra) && (
                      <span className="pho-order-modifiers">
                        {!order.onions && <small>{copy.noOnions}</small>}
                        {order.extra && <small>{copy.extraNoodles}</small>}
                      </span>
                    )}
                    {!shift.tutorial && <progress max={shift.level.patienceMs / 1000} value={remaining} aria-label={copy.patience(remaining)} />}
                  </li>
                ))}
              </ul>
            )}
            <div className="pho-carry">{copy.carried} <b>{carried}</b>
              {'quality' in bowl && <span> · {copy.quality[bowl.quality]}</span>}
            </div>
          </section>
          <button className="game-menu-button pho-pause" type="button" aria-label={copy.pause} title={keyboard.pause} onClick={pause}>
            <span aria-hidden="true">Ⅱ</span>
          </button>
          {!paused && (
            <>
              {payment && <div className="pho-payment" role="status">
                <b>{copy.paid(payment.coins)}</b> <span>{copy.checkoutPaid}</span>
              </div>}
              {cookingMs !== null && (

                <div className="pho-station" data-quality={noodleQuality(cookingMs)}>
                  <b>{copy.quality[noodleQuality(cookingMs)]}</b>
                  <span>{copy.cookTime((cookingMs / 1000).toFixed(1))}</span>
                  <div className="pho-cook-meter" role="meter" aria-label={copy.cookProgress}
                    aria-valuemin={0} aria-valuemax={7} aria-valuenow={Math.min(7, cookingMs / 1000)}>
                    <i style={{ left: `${Math.min(100, cookingMs / 70)}%` }} />
                  </div>
                </div>
              )}
              {target === 'assembly' && toppings && (
                <form className="pho-station" onSubmit={(event) => { event.preventDefault(); useStation('assembly', toppings) }}>
                  <fieldset>
                    <legend>{copy.assemble}</legend>
                    {phoRecipes.map((recipe, i) => (
                      <label key={recipe}>
                        <input type="radio" name="pho-recipe" checked={toppings.recipe === recipe}
                          onChange={() => setToppings({ ...toppings, recipe })} /> {copy.recipes[recipe]} <kbd>{i + 1}</kbd>
                      </label>
                    ))}
                    <label>
                      <input type="checkbox" checked={!toppings.onions}
                        onChange={(event) => setToppings({ ...toppings, onions: !event.target.checked })} /> {copy.noOnions} <kbd>4</kbd>
                    </label>
                    <label>
                      <input type="checkbox" checked={toppings.extra}
                        onChange={(event) => setToppings({ ...toppings, extra: event.target.checked })} /> {copy.extraNoodles} <kbd>5</kbd>
                    </label>
                  </fieldset>
                  <button className="primary" type="submit" disabled={!practiceMatches}>{copy.addToppings} <kbd>{keyboard.confirm}</kbd></button>
                </form>
              )}
              {action && target !== null && !toppings && (
                <button type="button" id="city-action-pill" className="action-pill" onClick={() => useStation(target)}>{action} <kbd>{keyboard.context}</kbd></button>
              )}
              {hint && !action && !toppings && shift.tutorial !== 'ready' && !shift.closing && (
                <div className="pho-walk-hint">{hint} <kbd>↑ ↓ ← →</kbd></div>
              )}
              {discardable && (
                <button type="button" className="pho-discard" onClick={discard}>{copy.discard} <kbd>{keyboard.discard}</kbd></button>
              )}
            </>
          )}
        </>
      )}
      <Sheet open={paused && !finished} title={copy.paused} closeLabel={text.city.close} initialFocus={resumeButton} onClose={() => setPaused(false)}>
        <div className="pho-sheet-actions">
          <button ref={resumeButton} type="button" className="primary" onClick={() => setPaused(false)}>{copy.resume}</button>
          <button type="button" className="city-talk" onClick={closeService}>{shift.tutorial ? copy.leave : copy.closeShift}</button>
        </div>
      </Sheet>
      <Sheet open={finished && (!!result || shift.tutorial === 'ready')}
        title={shift.tutorial ? copy.tutorialDone : copy.levelResult(shift.level.id)}
        closeLabel={text.city.close} initialFocus={restartButton} onClose={() => onExit(true)}>
        {shift.tutorial ? <p>{copy.lessonReady}</p> : (
          <dl className="pho-results">
            <div><dt>{copy.completed}</dt><dd>{shift.completed}</dd></div>
            <div><dt>{copy.impatient}</dt><dd>{shift.impatient}</dd></div>
            <div><dt>{copy.satisfaction}</dt><dd>{average}%</dd></div>
            <div><dt>{copy.coins}</dt><dd>{shift.coins + (result?.bonus ?? 0)}</dd></div>
          </dl>
        )}
        {result && <p className="pho-rating">
          {resultMessage ? <strong>{resultMessage}</strong> : <PhoStars count={result.stars} label={copy.stars(result.stars)} />}
          {result.best > 0 && <span>{copy.bestStars(result.best)}</span>}
          {result.bestScore > 0 && <span>{copy.bestServed(result.bestScore)}</span>}
          {shift.cancelled > 0 && <span>{copy.cancelled(shift.cancelled)}</span>}
          {result.bonus > 0 && <b>{copy.bonusEarned(result.bonus)}</b>}
        </p>}
        <div className="pho-sheet-actions" onKeyDown={navigatePhoMenu}>
          {nextLevel && <button ref={restartButton} data-pho-option type="button" className="primary"
            onClick={() => restart(nextLevel)}>{copy.nextLevel}</button>}
          <button ref={nextLevel ? undefined : restartButton} data-pho-option type="button"
            className={nextLevel ? 'city-talk' : 'primary'} onClick={() => restart()}>{copy.retry}</button>
          <button data-pho-option type="button" className="city-talk" onClick={() => onExit(true)}>{copy.backToLevels}</button>
          <button data-pho-option type="button" className="city-talk" onClick={() => onExit()}>{copy.leave}</button>
        </div>
      </Sheet>
    </>
  )
}
