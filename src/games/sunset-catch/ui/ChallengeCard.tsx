import { Sheet } from '../../../Sheet'
import fishUrl from '../../../assets/fishing/flat/fish.webp?no-inline'
import { useEffect, useRef, useState } from 'react'
import type { Locale } from '../i18n/fishingI18n'
import { replayCopy } from '../i18n/replayCopy'
import { drawCatchCard, participationKey, readLocal } from '../modes/challenge/catchCard'
import { challengeLink, decodeDailyBest, earnedWeeklyFrame, type Challenge } from '../modes/challenge/dailyChallenge'

export function ChallengeCard({ locale, headline, challenge, frame }: {
  locale: Locale
  headline: string
  challenge: Challenge
  frame?: boolean
}) {
  const copy = replayCopy(locale)
  const [open, setOpen] = useState(false)
  const isOpen = useRef(false)
  const canvas = useRef<HTMLCanvasElement>(null)
  const [savedFrame] = useState(() => frame ?? earnedWeeklyFrame(decodeDailyBest(readLocal(participationKey))))
  const [notice, setNotice] = useState('')
  const [message, setMessage] = useState(copy.invite)
  const [zoomed, setZoomed] = useState(false)
  const [manual, setManual] = useState(false)
  const invitation = (message.trim() || copy.invite) + '\n' + challengeLink(location.href, challenge)
  const [inviteFirst, inviteSecond] = copy.cardInvite
  useEffect(() => {
    const target = canvas.current
    if (!target) return
    const lines = [inviteFirst, inviteSecond] as const
    drawCatchCard(target, headline, lines, frame ?? savedFrame)
    const sprite = new Image()
    sprite.onload = () => drawCatchCard(target, headline, lines, frame ?? savedFrame, sprite)
    sprite.src = fishUrl
    return () => { sprite.onload = null }
  }, [headline, inviteFirst, inviteSecond, frame, savedFrame])
  async function copyInvite() {
    try {
      await navigator.clipboard.writeText(invitation)
      if (isOpen.current) setNotice(copy.copied)
    } catch {
      if (isOpen.current) {
        setManual(true)
        setNotice(copy.manual)
      }
    }
  }
  function download() {
    try {
      if (!canvas.current?.toBlob) { setNotice(copy.downloadError); return }
      canvas.current.toBlob(blob => {
        if (!isOpen.current) return
        if (!blob) { setNotice(copy.downloadError); return }
        const url = URL.createObjectURL(blob)
        const link = document.createElement('a')
        link.href = url
        link.download = 'sunset-catch.png'
        link.click()
        window.setTimeout(() => URL.revokeObjectURL(url), 1000)
      }, 'image/png')
    } catch { setNotice(copy.downloadError) }
  }
  return <>
    <button type="button" className="view-button" onClick={() => {
      setNotice('')
      setManual(false)
      setZoomed(false)
      setMessage(copy.invite)
      isOpen.current = true
      setOpen(true)
    }}>{copy.preview}</button>
    <div onKeyDown={event => event.stopPropagation()}>
      <Sheet open={open} onClose={() => { isOpen.current = false; setOpen(false) }}
        placement="center" className={zoomed ? 'catch-share-sheet catch-share-zoomed' : 'catch-share-sheet'}
        title={copy.preview} closeLabel={copy.close}>
      <button className="catch-share-image" type="button" aria-label={zoomed ? copy.unzoom : copy.zoom}
        aria-pressed={zoomed} onClick={() => setZoomed(!zoomed)}>
        <canvas ref={canvas} role="img" aria-label={headline + ' · ' + copy.invite} />
      </button>
      <div className="catch-share-actions" hidden={zoomed}>
        <button type="button" className="view-button" onClick={download}>{copy.download}</button>
        <textarea rows={2} value={message} maxLength={160} onChange={event => setMessage(event.currentTarget.value)} aria-label={copy.invite} />
        <button type="button" className="view-button" onClick={() => void copyInvite()}>{copy.copy}</button>
        <p role="status">{notice}</p>
        {manual && <textarea rows={2} readOnly value={invitation} onFocus={event => event.currentTarget.select()} aria-label={copy.copy} />}
      </div>
      </Sheet>
    </div>
  </>
}
