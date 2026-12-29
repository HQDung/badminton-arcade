import { useEffect, useEffectEvent, useRef, useState } from 'react'
import type { GameController } from './court'
import { navigatePhoMenu, PhoStars } from './PhoLevelPicker'
import { phoLevels, type PhoLevel } from './phoLevels'
import type { PhoReceipt } from './phoWallet'
import type { Copy } from './i18n'
import { PauseIcon } from './icons'
import { Sheet } from './Sheet'
import { choosePhoIngredient, isPhoConfirmKey, phoArrow, phoCommand } from './phoInput'
import {
  advancePhoShift, closePhoShift, matchesPhoOrder, nearbyPhoTarget, nextPhoTarget, noodleQuality,
  phoArrivalAction, phoAverageSatisfaction, phoCanDiscard, phoCoinDelta, phoDiscardCost, phoInteractionZone, phoQualityPenalty, phoQueueSlots, phoRecipes, phoServingOpen, phoWaitingSatisfaction,
  startPhoShift, usePhoStation, type PhoShift, type PhoTarget, type PhoToppings,
} from './phoShift'

const defaultToppings: PhoToppings = { recipe: 'tai', onions: true, extra: false }

function orderLabel(order: PhoToppings, copy: Copy['phoShift']) {
  return [copy.recipes[order.recipe], !order.onions && copy.noOnions, order.extra && copy.extraNoodles]
    .filter(Boolean).join(' · ')
}

type Props = {
  game: Pick<GameController, 'enterPhoShift' | 'getPlayerPosition' | 'phoSound' | 'setLobbyKey' | 'showPhoShift' | 'stopLobbyWalk'>
  text: Copy
  level: PhoLevel
  practice: boolean
  onEarn: (coins: number) => void
  onDiscard: () => number
  onFinish: (shift: PhoShift) => PhoReceipt
  onExit: (back?: boolean) => void
  onBlockInput: () => void
}

export function PhoService({ game, text, level, practice, onEarn, onDiscard, onFinish, onExit, onBlockInput }: Props) {
  const copy = text.phoShift
  const [shift] = useState(() => startPhoShift(practice, level))
  const [paused, setPaused] = useState(false)
  const [celebrationDone, setCelebrationDone] = useState(false)
  const [target, setTarget] = useState<PhoTarget | null>(null)
  const [toppings, setToppings] = useState<PhoToppings | null>(null)
  const [, render] = useState(0)
  const [ticketsOpen, setTicketsOpen] = useState(true)
  const celebrationStarted = useRef<number | null>(null)
  const lastZone = useRef<PhoTarget | null>(null)
  const lastTick = useRef<number | null>(null)
  const credited = useRef(0)
  const fees = useRef(0)
  const lastDiscard = useRef<{ at: number; cost: number } | null>(null)
  const receipt = useRef<PhoReceipt | null>(null)
  const resumeButton = useRef<HTMLButtonElement>(null)
  const restartButton = useRef<HTMLButtonElement>(null)
  const finished = shift.finished || shift.tutorial === 'ready'
  const celebrating = finished && receipt.current?.stars === 3 && !celebrationDone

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
      if (receipt.current.bonus > 0 && receipt.current.stars !== 3) game.phoSound('pay')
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
      const { x, z } = game.getPlayerPosition()
      const zone = phoInteractionZone(x, z)
      const action = phoArrivalAction(shift, zone, lastZone.current)
      lastZone.current = zone
      if (action !== null) performStation(action)
      setTarget(nearbyPhoTarget(x, z, shift))
      if (zone !== 'assembly') setToppings(null)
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
    lastTick.current = null
    setPaused(true)
  }

  function resume() {
    lastTick.current = null
    setPaused(false)
  }

  useEffect(() => {
    if (!finished) return
    onBlockInput()
    if (!celebrating) {
      game.showPhoShift(null)
      return
    }

    let frame = requestAnimationFrame(step)
    function step(now: number) {
      if (celebrationStarted.current === null) {
        celebrationStarted.current = now
        game.phoSound('clear')
      }
      const elapsed = now - celebrationStarted.current
      if (elapsed >= 2500) {
        game.showPhoShift(null)
        setCelebrationDone(true)
        return
      }
      game.showPhoShift(null, elapsed)
      frame = requestAnimationFrame(step)
    }
    return () => cancelAnimationFrame(frame)
  }, [game, finished, celebrating])

  function performStation(station: PhoTarget, selection?: PhoToppings) {
    if (station === 'assembly' && shift.bowl.stage === 'noodles' && !selection) {
      onBlockInput()
      setToppings(defaultToppings)
      game.phoSound('interact')
      return
    }
    const before = shift.bowl.stage
    const rejection = shift.lastRejection
    if (usePhoStation(shift, station, selection)) {
      if (station === 'trash') {
        const cost = onDiscard()
        fees.current += cost
        lastDiscard.current = { at: shift.elapsed, cost }
        game.phoSound('discard')
      } else {
        game.phoSound(station === 'noodles' ? (before === 'empty' ? 'boil' : 'drain')
          : station === 'broth' ? 'broth' : typeof station === 'number' ? 'serve' : 'interact')
      }
    } else if (shift.lastRejection !== rejection) {
      game.phoSound('reject')
    }
    setToppings(null)
  }

  function useStation(station: 'noodles' | 'assembly', selection?: PhoToppings) {
    if (paused || finished || document.hidden) return
    advance()
    if (currentTarget() !== station || (station === 'noodles' && shift.bowl.stage !== 'cooking')) return
    if (station === 'assembly') {
      const { x, z } = game.getPlayerPosition()
      if (!selection || !practiceMatches || phoInteractionZone(x, z) !== station) return
    }
    performStation(station, selection)
    game.showPhoShift(shift)
    render((count) => count + 1)
  }

  function discard() {
    if (paused || finished || document.hidden) return
    advance()
    if (!phoCanDiscard(shift)) return
    performStation('trash')
    game.showPhoShift(shift)
    render((count) => count + 1)
  }

  function restart(nextLevel = shift.level) {
    if ((!shift.finished && shift.tutorial !== 'ready') || !game.enterPhoShift()) return
    Object.assign(shift, startPhoShift(shift.tutorial !== null, nextLevel))
    receipt.current = null
    credited.current = 0
    fees.current = 0
    lastDiscard.current = null
    lastZone.current = null
    setTicketsOpen(true)
    lastTick.current = null
    setToppings(null)
    setTarget(null)
    setPaused(false)
    celebrationStarted.current = null
    setCelebrationDone(false)
    game.showPhoShift(shift)
    game.phoSound('interact')
    render((count) => count + 1)
  }

  function closeService() {
    if (shift.tutorial || finished) {
      onExit(true)
      return
    }
    if (shift.closing) return
    closePhoShift(shift)
    setToppings(null)
    resume()
  }

  const practiceOrder = shift.tutorial ? shift.customers[0]?.order : undefined
  const practiceMatches = !practiceOrder || (toppings !== null && matchesPhoOrder(toppings, practiceOrder))

  const keyDown = useEffectEvent((event: KeyboardEvent) => {
    if (document.hidden || event.defaultPrevented || event.isComposing
      || event.ctrlKey || event.metaKey || event.altKey || event.shiftKey) return
    const element = event.target instanceof HTMLElement ? event.target : null
    if (element?.isContentEditable || element?.matches('input[type="text"], textarea, select')) return
    if (event.key === 'Enter' || (event.repeat && (isPhoConfirmKey(event.code) || event.code === 'Escape'))) {
      event.preventDefault()
      return
    }
    const nativeButton = element?.closest('button')
    if ((paused || finished) && !celebrating && isPhoConfirmKey(event.code) && nativeButton?.closest('dialog[open]')) {
      event.preventDefault()
      nativeButton.click()
      return
    }
    if (paused || finished) return
    const command = phoCommand(event.code, toppings !== null, !!document.querySelector('dialog[open]'))
    if (!command || (command === 'confirm' && nativeButton && !element?.closest('form.pho-station'))) return
    event.preventDefault()
    if (command === 'walk') {
      if (!event.repeat) game.setLobbyKey(event.code, true)
      return
    }
    if (event.repeat) return
    if (command === 'context') {
      useStation('noodles')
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

  const seconds = shift.level.durationMs === null ? 0 : Math.max(0, Math.ceil((shift.level.durationMs - shift.elapsed) / 1000))
  const clock = `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`
  const bowl = shift.bowl
  const foodPatience = shift.level.foodPatienceMs
  const orders = shift.customers.flatMap((customer, table) => {
    if (customer?.phase !== 'waiting') return []
    const waited = shift.elapsed - customer.seatedAt!
    return [{ table, order: customer.order, remaining: Math.max(0, foodPatience - waited),
      satisfaction: phoWaitingSatisfaction(waited, foodPatience) }]
  })
  const carried = bowl.stage === 'ready' ? orderLabel(bowl.toppings, copy)
    : bowl.stage === 'assembled' ? copy.assembled
      : bowl.stage === 'noodles' ? copy.plainNoodles : copy.empty
  const cookingMs = bowl.stage === 'cooking' ? shift.elapsed - bowl.since : null

  const canLift = target === 'noodles' && bowl.stage === 'cooking'

  const next = nextPhoTarget(shift)
  const hint = next === 'noodles' ? copy.towardNoodles
    : next === 'assembly' ? copy.towardAssembly
      : next === 'broth' ? copy.towardBroth : bowl.stage === 'ready' ? copy.towardTable : null
  const lesson = next === 'noodles' ? cookingMs === null ? copy.lessonCook : copy.lessonDrain
      : next === 'assembly' ? copy.lessonAssemble : next === 'broth' ? copy.lessonBroth : copy.lessonServe
  const served = shift.lastServe && shift.elapsed - shift.lastServe.at < 1_700 ? shift.lastServe : null
  const payment = shift.lastPayment && shift.elapsed - shift.lastPayment.at < 1_700 ? shift.lastPayment : null
  const discarded = lastDiscard.current
  const wrongOrder = shift.lastRejection && shift.elapsed - shift.lastRejection.at < 1_700
  const serving = phoServingOpen(shift)
  const finalOrders = serving && (orders.length > 0 || shift.queue.length > 0 || shift.customers.some((guest) => guest?.phase === 'entering'))
  const discardable = phoCanDiscard(shift)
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
                {shift.level.durationMs === null || seconds === 0 ? <b>{copy.modes[shift.level.mode]}</b> : <span aria-label={copy.time} role="timer">{clock}</span>}
                <span>{copy.coins} <b>{shift.coins - fees.current}</b></span>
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
              <span>{shift.closing && !finalOrders ? copy.settling : copy.queue(shift.queue.length, phoQueueSlots.length)}</span>
              <span>{shift.departing?.phase === 'checkout' && copy.checkout}</span>
            </div>}
            {shift.closing && finalOrders && <p className="pho-lesson">{copy.closing}</p>}
            {serving && (
              <button className="pho-ticket-toggle" type="button" aria-expanded={ticketsOpen}
                onClick={() => setTicketsOpen((open) => !open)}>{copy.orders} <kbd>{keyboard.orders}</kbd></button>
            )}
            {ticketsOpen && serving && (
              <ul className="pho-orders">
                {orders.length === 0 && <li>{copy.noOrders}</li>}
                {orders.map(({ table, order, remaining, satisfaction }) => (
                  <li key={table} data-urgent={!shift.tutorial && remaining <= Math.min(12_000, foodPatience / 3)}>
                    <span className="pho-order-meta">
                      <b>{copy.table(table + 1)}</b>
                      <small>{shift.tutorial ? copy.practiceOrder : `${copy.patience(Math.ceil(remaining / 1000))} · ${copy.liveSatisfaction(satisfaction)}`}</small>
                    </span>
                    <span className="pho-order-recipe">{copy.recipes[order.recipe]}</span>
                    {(!order.onions || order.extra) && (
                      <span className="pho-order-modifiers">
                        {!order.onions && <small>{copy.noOnions}</small>}
                        {order.extra && <small>{copy.extraNoodles}</small>}
                      </span>
                    )}
                    {!shift.tutorial && <progress max={foodPatience} value={remaining} aria-label={copy.patience(Math.ceil(remaining / 1000))} />}
                  </li>
                ))}
              </ul>
            )}
            <div className="pho-carry">{copy.carried} <b>{carried}</b>
              {'quality' in bowl && <span> · {copy.quality[bowl.quality]}</span>}
            </div>
          </section>
          <button className="game-menu-button pho-pause" type="button" aria-label={copy.pause} title={keyboard.pause} onClick={pause}>
            <PauseIcon />
          </button>
          {!paused && (
            <>
              {payment && <div className="pho-payment" role="status">
                <b>{copy.paid(payment.coins)}</b> <span>{copy.checkoutPaid}</span>
              </div>}
              {wrongOrder && <div className="pho-payment pho-feedback" role="status">{copy.wrongOrder}</div>}
              {discarded && shift.elapsed - discarded.at < 1_700 && !wrongOrder && (
                <div key={discarded.at} className="pho-payment pho-feedback pho-discard-fee" role="status">
                  <b>{copy.discardFee(discarded.cost)}</b>
                </div>
              )}
              {served && !wrongOrder && !(discarded && shift.elapsed - discarded.at < 1_700) && (
                <div className="pho-payment pho-feedback" role="status">
                  {copy.quality[served.quality]} · {copy.liveSatisfaction(served.score)}
                  {phoQualityPenalty[served.quality].xu > 0 && ` · -${phoQualityPenalty[served.quality].xu} Xu`}
                </div>
              )}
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
              {canLift && (
                <button type="button" id="city-action-pill" className="action-pill" onClick={() => useStation('noodles')}>{copy.drain} <kbd>{keyboard.context}</kbd></button>
              )}
              {hint && !canLift && !toppings && serving && (!shift.closing || finalOrders) && (
                <div className="pho-walk-hint">{hint} <kbd>{keyboard.walk}</kbd></div>
              )}
              {discardable && (
                <button type="button" className="pho-discard" onClick={discard}>{copy.discard(phoDiscardCost)} <kbd>{keyboard.discard}</kbd></button>
              )}
            </>
          )}
        </>
      )}
      <Sheet open={paused && !finished} title={shift.tutorial ? copy.tutorialPaused : copy.paused} closeLabel={text.city.close} initialFocus={resumeButton} onClose={resume}>
        <div className="pho-sheet-actions" onKeyDown={navigatePhoMenu}>
          <button ref={resumeButton} data-pho-option type="button" className="primary" onClick={resume}>{shift.tutorial ? copy.resumeTutorial : copy.resume}</button>
          {!shift.closing && (
            <button data-pho-option type="button" className="city-talk" onClick={closeService}>
              {shift.tutorial ? copy.leaveTutorial : copy.closeShift}
            </button>
          )}
          {!shift.tutorial && !shift.closing && <p>{copy.closeShiftDetails}</p>}
        </div>
      </Sheet>
      {celebrating && <div className="pho-celebration" role="status"><PhoStars count={3} label={copy.stars(3)} /></div>}
      <Sheet open={finished && !celebrating && (!!result || shift.tutorial === 'ready')}
        title={shift.tutorial ? copy.tutorialDone : copy.levelResult(shift.level.id)}
        closeLabel={text.city.close} initialFocus={restartButton} onClose={() => onExit(true)}>
        {shift.tutorial ? <p>{copy.lessonReady}</p> : (
          <dl className="pho-results">
            <div><dt>{copy.completed}</dt><dd>{shift.completed}</dd></div>
            <div><dt>{copy.impatient}</dt><dd>{shift.impatient}</dd></div>
            <div><dt>{copy.satisfaction}</dt><dd>{average}%</dd></div>
            <div><dt>{copy.coins}</dt><dd>{shift.coins - fees.current + (result?.bonus ?? 0)}</dd></div>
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
