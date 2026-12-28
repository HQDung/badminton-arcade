import { useEffect, useRef, useState } from 'react'
import { readMeta, synchronize } from '../../cloudSave/client'
import { playerNameChanged, playerNameKey, profileName } from '../../cloudSave/schema'
import { connectClub, type ParkPresenceEvents } from '../clubClient'
import { readParkChoice, saveParkChoice } from './preferences'

type Presence = { phase: 'offline' | 'connecting' | 'online' | 'error'; count: number }

function savedName() {
  try { return profileName(localStorage.getItem(playerNameKey) ?? '') }
  catch { return null }
}

export function useParkPresence(events: Omit<ParkPresenceEvents, 'status' | 'error'> & { joined: () => void }) {
  const [name, setName] = useState(savedName)
  const [choice, setChoice] = useState(readParkChoice)
  const [attempt, retry] = useState(0)
  const [state, setState] = useState<Presence>({ phase: 'offline', count: 0 })
  const connection = useRef<ReturnType<typeof connectClub> | undefined>(undefined)
  const current = useRef({ name, meet: choice.meet, events })
  current.current = { name, meet: choice.meet, events }
  const enabled = choice.online && !!name

  useEffect(() => {
    const update = () => setName(savedName())
    const onStorage = (event: StorageEvent) => { if (event.key === playerNameKey || event.key === null) update() }
    window.addEventListener(playerNameChanged, update)
    window.addEventListener('storage', onStorage)
    return () => {
      window.removeEventListener(playerNameChanged, update)
      window.removeEventListener('storage', onStorage)
    }
  }, [])

  useEffect(() => {
    if (!enabled) { setState({ phase: 'offline', count: 0 }); return }
    let cancelled = false
    let connected = false
    let connectingTimer: ReturnType<typeof setTimeout> | undefined
    setState({ phase: 'connecting', count: 0 })
    function fail() {
      if (cancelled) return
      cancelled = true
      setState({ phase: 'error', count: 0 })
    }
    async function enter() {
      connectingTimer = setTimeout(fail, 8_000)
      if (!readMeta()?.profile) await synchronize()
      clearTimeout(connectingTimer)
      if (cancelled) return
      const meta = readMeta()
      const { name, meet } = current.current
      if (!name || !meta?.profile) { fail(); return }
      connection.current = connectClub({ type: 'park_enter', name, park: { token: meta.token, meet } }, {
        park: message => current.current.events.park?.(message),
        pose: () => current.current.events.pose(),
        arrive: spot => current.current.events.arrive(spot),
        sync: players => current.current.events.sync(players),
        tracks: players => current.current.events.tracks?.(players),
        ownMusic: track => current.current.events.ownMusic?.(track),
        status: status => {
          if (cancelled) return
          setState({ phase: status.reconnecting ? 'connecting' : 'online', count: status.count })
          if (!status.reconnecting && !connected) current.current.events.joined()
          connected = !status.reconnecting
        },
        error: fail,
      })
    }
    void enter().catch(fail)
    return () => {
      cancelled = true
      clearTimeout(connectingTimer)
      connection.current?.()
      connection.current = undefined
    }
  }, [enabled, attempt])

  useEffect(() => { if (name) connection.current?.rename(name) }, [name])
  useEffect(() => { connection.current?.park({ type: 'park_meet', meet: choice.meet }) }, [choice.meet])

  function choose(online: boolean, meet = choice.meet) {
    const next = { online, meet }
    setChoice(next)
    saveParkChoice(next)
  }

  function enterWithName(saved: string) {
    setName(saved)
    choose(true)
  }

  return { state, connection, name, enabled, meet: choice.meet, choose, enterWithName,
    retry: () => retry(value => value + 1) }
}
