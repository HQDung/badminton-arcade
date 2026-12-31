/** Whether the site has a newer build than the page that is open: its front page no longer starts this page's own script. False when nobody can tell. */
export async function outdated(ask: typeof fetch = fetch, page: Document = document) {
  const script = page.querySelector<HTMLScriptElement>('script[type="module"][src*="/assets/"]')?.getAttribute('src')
  if (!script) return false
  try {
    const answer = await ask(import.meta.env.BASE_URL, { cache: 'no-store' }), front = answer.ok ? await answer.text() : ''
    return front.includes('/assets/') && !front.includes(script)
  } catch {
    return false
  }
}
