import { useEffect, useState } from 'react'
import { PARK_INVITE_MS, type ParkEvent } from './protocol'
import type { ParkRelationship } from './relationship'

export function useParkInteraction() {
  const [event, setEvent] = useState<ParkEvent>()
  const [invitation, setInvitation] = useState<ParkEvent>()
  const [relationships, setRelationships] = useState<Record<string, ParkRelationship>>({})

  useEffect(() => {
    if (event?.kind !== 'wave') return
    const timer = window.setTimeout(() => setEvent(undefined), 3500)
    return () => window.clearTimeout(timer)
  }, [event])

  useEffect(() => {
    if (!invitation) return
    const timer = window.setTimeout(() => {
      setInvitation(undefined)
      setEvent({ type: 'park_event', kind: 'expired' })
    }, PARK_INVITE_MS)
    return () => window.clearTimeout(timer)
  }, [invitation])

  function receive(message: ParkEvent) {
    if (message.kind === 'relationships') {
      setRelationships(message.relationships ?? {})
      return
    }
    if (message.kind === 'invite' && message.invite && message.player) {
      setEvent(undefined)
      setInvitation(message)
      return
    }
    if (message.kind === 'expired' || message.kind === 'declined' || message.kind === 'withdrawn') {
      setInvitation(current => current?.invite === message.invite ? undefined : current)
    }
    setEvent(message)
  }

  function reset() {
    setRelationships({})
    setInvitation(undefined)
    setEvent(undefined)
  }

  return { event, invitation, relationships, receive, reset, clearInvitation: () => { setInvitation(undefined); setEvent(undefined) } }
}
