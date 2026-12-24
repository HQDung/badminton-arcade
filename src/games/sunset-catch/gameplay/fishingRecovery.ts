export type CanvasRecoveryHandle = {
  isLost: () => boolean
  markLost: () => void
  markRestored: () => void
  dispose: () => void
}

/**
 * Watches Canvas2D contextlost/contextrestored events on an offscreen or display canvas.
 * Does NOT call preventDefault() on Canvas2D contextlost: per MDN/HTML spec, preventing
 * default blocks automatic browser restoration of a 2D context. Keep preventDefault()
 * strictly for webglcontextlost handlers.
 */
export function bindCanvasRecovery(
  canvas: HTMLCanvasElement,
  callbacks: { onLost?: () => void; onRestored?: () => void },
): CanvasRecoveryHandle {
  let lost = false
  function handleLost() {
    lost = true
    callbacks.onLost?.()
  }
  function handleRestored() {
    lost = false
    callbacks.onRestored?.()
  }
  canvas.addEventListener('contextlost', handleLost)
  canvas.addEventListener('contextrestored', handleRestored)
  return {
    isLost: () => lost,
    markLost: () => { lost = true },
    markRestored: () => { lost = false },
    dispose: () => {
      canvas.removeEventListener('contextlost', handleLost)
      canvas.removeEventListener('contextrestored', handleRestored)
    },
  }
}

/**
 * Re-applies the expected uniform scale transform on the display Canvas2D if it was
 * silently reset (for example after a backgrounded tab backing-store wipe).
 */
export function ensureSurfaceTransform(ctx: CanvasRenderingContext2D, expectedScale: number): boolean {
  if (!(expectedScale > 0) || typeof ctx.getTransform !== 'function') return false
  const m = ctx.getTransform()
  if (Math.abs(m.a - expectedScale) > 0.001 || Math.abs(m.d - expectedScale) > 0.001 || m.e !== 0 || m.f !== 0) {
    ctx.setTransform(expectedScale, 0, 0, expectedScale, 0, 0)
    ctx.imageSmoothingEnabled = false
    return true
  }
  return false
}

export type RecoveryControllerOptions = {
  isHidden: () => boolean
  isDone: () => boolean
  resetClock: () => void
  onRestore: (rebuildCaches: boolean) => void
  onDraw: () => void
  scheduleFrame: () => number
  cancelFrame: (id: number) => void
}

/**
 * Coordinates visibilitychange, pageshow, and context loss/restore recovery without
 * duplicating rAF loops, skipping paused redraws, or reading pixels per frame.
 */
export function createRecoveryController(options: RecoveryControllerOptions) {
  let handle = 0
  let wasHidden = false
  let pendingRestore = false
  let pendingRebuild = false

  function stopLoop() {
    if (handle) {
      options.cancelFrame(handle)
      handle = 0
    }
  }

  function startLoop() {
    stopLoop()
    if (!options.isHidden() && !options.isDone()) {
      handle = options.scheduleFrame()
    }
  }

  function setFrameHandle(next: number) {
    handle = next
  }

  function clearFrameHandle() {
    handle = 0
  }

  function flushRestore(forceRebuild: boolean) {
    const rebuild = forceRebuild || pendingRebuild
    pendingRestore = false
    pendingRebuild = false
    options.onRestore(rebuild)
  }

  function onVisibilityChange() {
    stopLoop()
    options.resetClock()
    if (options.isHidden()) {
      wasHidden = true
      return
    }
    const shouldRestore = wasHidden || pendingRestore || pendingRebuild
    const rebuild = wasHidden || pendingRebuild
    wasHidden = false
    if (shouldRestore) flushRestore(rebuild)
    else options.onDraw()
    startLoop()
  }

  function onPageShow() {
    stopLoop()
    options.resetClock()
    if (options.isHidden()) {
      pendingRestore = true
      pendingRebuild = true
      return
    }
    wasHidden = false
    flushRestore(true)
    startLoop()
  }

  function onAssetLost(rebuildCaches: boolean) {
    pendingRestore = true
    if (rebuildCaches) pendingRebuild = true
    if (options.isHidden()) return
    // Immediate fallback redraw while visible so lost layers do not keep flashing blank.
    options.onDraw()
  }

  function onAssetRestored(rebuildCaches: boolean) {
    if (options.isHidden()) {
      pendingRestore = true
      if (rebuildCaches) pendingRebuild = true
      return
    }
    flushRestore(rebuildCaches)
  }

  return {
    get handle() { return handle },
    get pendingRestore() { return pendingRestore },
    get pendingRebuild() { return pendingRebuild },
    startLoop,
    stopLoop,
    setFrameHandle,
    clearFrameHandle,
    onVisibilityChange,
    onPageShow,
    onAssetLost,
    onAssetRestored,
    dispose() {
      stopLoop()
      pendingRestore = false
      pendingRebuild = false
    },
  }
}
