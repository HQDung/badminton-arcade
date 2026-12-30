export function fishingVisit() {
  let id = 0, open = false, direct = false, cast = false
  return {
    start(shortcut: boolean) { id++; open = true; direct = shortcut; cast = false; return id },
    markCast(session: number) { if (open && id === session) cast = true },
    close() { const award = open && (!direct || cast); open = false; return award },
    cancel() { open = false },
    get id() { return id },
  }
}
