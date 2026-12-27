import { useEffect, useState } from 'react'
import type { Copy } from '../i18n'
import {
  acceptDevice, applyIncoming, CloudError, cloudRequest, localBackups, pendingDevice, previewDevice, readMeta,
  readyForPair, requestDevice, resolveConflict, restoreBackup, saveSummary, synchronize,
  type CloudState, type Conflict, type Device, type SyncView,
} from './client'

type PairView = { code: string; expires: number; qr: string; epoch: number }

export function DevicePanel({ text, initialCode }: { text: Copy['arcadeCloud']; initialCode: string }) {
  const [view, setView] = useState<SyncView>({ status: 'offline', conflicts: [] })
  const [pair, setPair] = useState<PairView>()
  const [fingerprint, setFingerprint] = useState<string>()
  const [pending, setPending] = useState(() => pendingDevice())
  const [joined, setJoined] = useState<{ state: CloudState; preview: Conflict[] }>()
  const [code, setCode] = useState(initialCode)
  const [recovery, setRecovery] = useState('')
  const [showSecret, setShowSecret] = useState(false)
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState('')
  const [devices, setDevices] = useState<Device[]>([])

  async function refresh() {
    const next = await synchronize()
    setView(next)
    if (!readyForPair(next)) setPair(undefined)
    if (next.state) {
      const result = await cloudRequest<{ devices: Device[] }>(readMeta()!.token, 'devices')
      setDevices(result.devices)
    } else setDevices([])
    return next
  }

  useEffect(() => { void refresh().catch(() => setMessage(text.failed)) }, [])

  useEffect(() => {
    if (!pair && (!pending || joined)) return
    let active = true
    let checking = false
    const update = async () => {
      if (checking || !active) return
      checking = true
      try {
        if (pair && pair.expires <= Date.now()) { setPair(undefined); setMessage(text.expired) }
        else if (pair) {
          try {
            const result = await cloudRequest<{ fingerprint: string | null }>(readMeta()!.token, 'pair-state', { code: pair.code, epoch: pair.epoch })
            if (active) setFingerprint(result.fingerprint ?? undefined)
          } catch (error) {
            if (active && error instanceof CloudError && [401, 404, 409].includes(error.status)) {
              setPair(undefined)
              void refresh().catch(() => setMessage(text.failed))
            }
          }
        }
        if (!pending || joined || !active) return
        if (pending.expires <= Date.now()) {
          setPending(null)
          setMessage(text.expired)
          return
        }
        try {
          const result = await cloudRequest<{ approved: boolean }>(pending.token, 'join-state')
          if (!result.approved || !active) return
          const state = await cloudRequest<CloudState>(pending.token, 'state')
          if (active) setJoined({ state, preview: previewDevice(state) })
        } catch { /* Retry pending requests after a network error. */ }
      } finally { checking = false }
    }
    void update()
    const timer = window.setInterval(update, 2000)
    function offline() { setPair(undefined); setView({ status: 'offline', conflicts: [] }) }
    window.addEventListener('offline', offline)
    return () => {
      active = false
      window.clearInterval(timer)
      window.removeEventListener('offline', offline)
    }
  }, [pair, pending, joined, text.expired])

  async function run(action: () => Promise<unknown>) {
    setBusy(true)
    setMessage('')
    try { await action() } catch (error) { setMessage(error instanceof DOMException && error.name === 'QuotaExceededError' ? text.storageFull : text.failed) } finally { setBusy(false) }
  }

  async function createPair() {
    setPair(undefined)
    const next = await refresh()
    if (!readyForPair(next) || !next.state) return
    const epoch = next.state.epoch
    const result = await cloudRequest<Omit<PairView, 'qr' | 'epoch'>>(readMeta()!.token, 'pair', { epoch })
    const url = new URL(location.pathname, location.origin)
    url.hash = 'arcade-pair=' + result.code
    const { toDataURL } = await import('qrcode')
    setFingerprint(undefined)
    setPair({ ...result, epoch, qr: await toDataURL(url.href, { width: 192, margin: 4 }) })
  }

  async function join(value: string, recover: boolean) {
    setJoined(undefined)
    await requestDevice(value, recover)
    setPending(pendingDevice())
    setRecovery('')
  }

  function downloadBackup() {
    const data = localBackups()
    if (!data.length) { setMessage(text.noBackup); return }
    const url = URL.createObjectURL(new Blob([JSON.stringify(data)], { type: 'application/json' }))
    const link = document.createElement('a')
    link.download = 'arcade-save-local-backup.json'
    link.href = url
    link.click()
    setTimeout(() => URL.revokeObjectURL(url), 0)
  }

  function summary(item: Conflict) {
    if (item.group !== 'park') return null
    const local = saveSummary(item.local)
    const cloud = saveSummary(item.remote.values)
    return <p>{text.localVersion} {local.xu} xu · {local.owned} {text.items}
      <br />{text.cloudVersion} {cloud.xu} xu · {cloud.owned} {text.items}</p>
  }

  return <section className="cloud-device" aria-label={text.devices}>
    <p role="status">{message || text[view.status]}</p>
    <button type="button" disabled={busy} onClick={() => void run(refresh)}>{text.refresh}</button>
    <button type="button" disabled={busy || view.status !== 'synced'} onClick={() => void run(createPair)}>{text.pair}</button>
    {pair && <div>
      <img width={192} height={192} src={pair.qr} alt={text.qr} />
      <p>{text.pairCode} <strong>{pair.code}</strong></p>
      {fingerprint && <p>{text.verify} <strong>{fingerprint}</strong></p>}
      {fingerprint && <button type="button" disabled={busy} onClick={() => void run(async () => {
        setPair(undefined)
        const next = await refresh()
        if (!readyForPair(next) || next.state?.epoch !== pair.epoch) return
        await cloudRequest(readMeta()!.token, 'approve', { code: pair.code, fingerprint, epoch: pair.epoch })
        await refresh()
      })}>{text.approve}</button>}
    </div>}
    <div>
      <label>{text.pairCode} <input value={code} inputMode="numeric" autoComplete="off" maxLength={6}
        onChange={event => setCode(event.target.value.replace(/[^0-9]/g, ''))} /></label>
      <button type="button" disabled={busy || !/^\d{6}$/.test(code)} onClick={() => void run(() => join(code, false))}>{text.join}</button>
    </div>
    <div>
      <label>{text.recovery} <input type="password" autoComplete="off" value={recovery}
        onChange={event => setRecovery(event.target.value)} /></label>
      <button type="button" disabled={busy || !/^[a-f0-9]{64}$/.test(recovery.trim())}
        onClick={() => void run(() => join(recovery.trim(), true))}>{text.recover}</button>
    </div>
    {pending && !joined && <p>{text.waiting} <PendingFingerprint token={pending.token} /></p>}
    {pending && joined && <div>
      <p>{text.restoreInfo}</p>
      {joined.preview.map(item => <div key={item.group}>
        <strong>{text.groups[item.group]}</strong>
        {summary(item)}
      </div>)}
      <button type="button" disabled={busy} onClick={() => {
        if (!window.confirm(text.restoreConfirm)) return
        void run(async () => {
          try { await acceptDevice(pending.token, joined.state, joined.preview) }
          catch (error) {
            if (error instanceof CloudError && error.status === 409) setJoined(undefined)
            throw error
          }
        })
      }}>{text.restore}</button>
    </div>}
    {view.state && !view.state.writable && <div>
      <p>{text.takeoverInfo}</p>
      <button type="button" disabled={busy} onClick={() => void run(async () => {
        await cloudRequest(readMeta()!.token, 'takeover', { epoch: view.state!.epoch })
        await refresh()
      })}>{text.takeover}</button>
    </div>}
    {!!view.incoming?.length && <button type="button" disabled={busy}
      onClick={() => void run(applyIncoming)}>{text.applyIncoming}</button>}
    {view.conflicts.map(item => <div key={item.group}>
      <p>{text.groups[item.group]} · {text.conflict}</p>
      {summary(item)}
      <button type="button" disabled={busy || !view.state?.writable} onClick={() => void run(async () => {
        await resolveConflict(item, false)
        await refresh()
      })}>{text.keepLocal}</button>
      <button type="button" disabled={busy} onClick={() => void run(() => resolveConflict(item, true))}>{text.useCloud}</button>
    </div>)}
    {devices.filter(device => !device.current).map(device => <div key={device.id}>
      <span>{text.device} {device.id.slice(0, 8)} {device.writer ? text.writer : ''}</span>
      <button type="button" disabled={busy} onClick={() => {
        if (!window.confirm(text.revokeConfirm)) return
        void run(async () => {
          await cloudRequest(readMeta()!.token, 'revoke', { device: device.id })
          await refresh()
        })
      }}>{text.revoke}</button>
    </div>)}
    {view.state && !readMeta()?.recovery && <p>{text.pairedNoKey}</p>}
    {view.state && !!readMeta()?.recovery && <div>
      <button type="button" aria-pressed={showSecret} onClick={() => setShowSecret(value => !value)}>{text.recovery}</button>
      {showSecret && <><p>{text.secretInfo}</p><output className="cloud-secret">{readMeta()?.recovery}</output></>}
    </div>}
    <button type="button" onClick={downloadBackup}>{text.backup}</button>
    {localBackups().map((item, index) => <div key={index}>
      <p>{new Date(item.at).toLocaleString()}</p>
      <button type="button" disabled={busy} onClick={() => {
        if (window.confirm(text.backupConfirm)) void run(() => restoreBackup(index))
      }}>{text.restoreBackup}</button>
      <button type="button" disabled={busy} onClick={() => {
        if (window.confirm(text.backupConfirm)) void run(() => restoreBackup(index, true))
      }}>{text.restoreCloudBackup}</button>
    </div>)}
  </section>
}

function PendingFingerprint({ token }: { token: string }) {
  const [value, setValue] = useState('')
  useEffect(() => {
    void crypto.subtle.digest('SHA-256', new TextEncoder().encode(token)).then(bytes => {
      setValue(Array.from(new Uint8Array(bytes, 0, 4), byte => byte.toString(16).padStart(2, '0')).join(''))
    })
  }, [token])
  return <strong>{value}</strong>
}
