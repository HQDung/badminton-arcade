// Optional standalone web diagnostics. Nothing is recorded or sent off device.
export function enableFrameSample() {
  const output = document.createElement('output')
  output.style.cssText = 'position:fixed;z-index:99;bottom:0;left:0;background:#081935;color:white;font:12px monospace;pointer-events:none'
  document.body.append(output)
  const samples = new Float64Array(120)
  let count = 0
  let previous = 0
  function tick(now: number) {
    if (document.hidden || !document.querySelector('.fishing[data-screen="play"][data-resting="false"] .catch-hud')) {
      output.textContent = 'Interrupted. Cast to sample again.'
      previous = count = 0
      return
    }
    if (previous) samples[count++] = now - previous
    previous = now
    if (count < samples.length) {
      requestAnimationFrame(tick)
      return
    }
    samples.sort()
    output.textContent = `120 frames · p50 ${samples[60].toFixed(1)} · p95 ${samples[114].toFixed(1)} · max ${samples[119].toFixed(1)} ms`
    previous = count = 0
  }
  let sampling = false
  document.addEventListener('pointerdown', event => {
    if (sampling || previous || !(event.target instanceof Element) || !event.target.closest('.fishing-water')) return
    output.textContent = 'Sampling 120 frames…'
    sampling = true
    requestAnimationFrame(now => {
      sampling = false
      tick(now)
    })
  })
}
