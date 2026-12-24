import { useState } from 'react'
import {
  clearCloudMeta,
  cloudMetaKey,
  cloudStorage,
  createCloudBackup,
  fishingStore,
  readCloudMeta,
  resolveCloudApiBase,
  restoreCloudBackup,
  webStorage,
  type CloudConflict,
  type CloudMeta,
} from './fishingSave'
import type { Locale } from '../i18n/fishingI18n'

interface SaveSummary {
  best: number
  fishCount: number
}

export function summarizeSaveJson(raw: string | null | undefined): SaveSummary {
  if (!raw) return { best: 0, fishCount: 0 }
  try {
    const parsed = JSON.parse(raw) as { fishing?: { best?: unknown; records?: unknown } }
    const fishing = parsed?.fishing
    const best = typeof fishing?.best === 'number' && Number.isFinite(fishing.best) ? Math.max(0, Math.floor(fishing.best)) : 0
    let fishCount = 0
    const records = fishing?.records
    if (records && typeof records === 'object' && !Array.isArray(records)) {
      for (const value of Object.values(records as Record<string, unknown>)) {
        if (typeof value === 'number' && Number.isFinite(value) && value > 0) {
          fishCount += 1
        } else if (value && typeof value === 'object' && !Array.isArray(value)) {
          const rec = value as { count?: unknown }
          if (typeof rec.count === 'number' && Number.isFinite(rec.count) && rec.count > 0) {
            fishCount += Math.floor(rec.count)
          } else {
            fishCount += 1
          }
        }
      }
    }
    return { best, fishCount }
  } catch {
    return { best: 0, fishCount: 0 }
  }
}

function summarizeCurrentSave(): SaveSummary {
  const state = fishingStore.read()
  let fishCount = 0
  if (state.records && typeof state.records === 'object') {
    for (const value of Object.values(state.records as Record<string, unknown>)) {
      if (typeof value === 'number' && Number.isFinite(value) && value > 0) {
        fishCount += 1
      } else if (value && typeof value === 'object' && !Array.isArray(value)) {
        const rec = value as { count?: unknown }
        if (typeof rec.count === 'number' && Number.isFinite(rec.count) && rec.count > 0) {
          fishCount += Math.floor(rec.count)
        } else {
          fishCount += 1
        }
      }
    }
  }
  return { best: state.best ?? 0, fishCount }
}

const copy = {
  vi: {
    openLabel: 'Lưu mây',
    title: 'Lưu tiến độ lên mây',
    close: 'Đóng',
    saveBtn: 'Lưu lên mây',
    saving: 'Đang lưu...',
    yourCode: 'Mã lưu của bạn',
    copyBtn: 'Sao chép',
    copied: 'Đã sao chép',
    keepCodeNote: 'Hãy giữ mã này cẩn thận để khôi phục trên thiết bị khác.',
    synced: 'Đã đồng bộ',
    dirty: 'Đang chờ đồng bộ',
    loadSection: 'Nhập mã khôi phục',
    codePlaceholder: 'Nhập mã lưu',
    loadBtn: 'Tải từ mây',
    loading: 'Đang tải...',
    confirmTitle: 'Ghi đè tiến độ trên máy?',
    confirmBody: 'Tiến độ hiện tại trên máy này sẽ được thay bằng bản lưu của mã này.',
    confirmBtn: 'Ghi đè',
    cancelBtn: 'Hủy',
    conflictTitle: 'Xung đột dữ liệu lưu',
    conflictBody: 'Bản trên máy và bản trên mây đều đã thay đổi. Chọn bản bạn muốn giữ:',
    localLabel: 'Bản trên máy',
    cloudLabel: 'Bản trên mây',
    bestLabel: 'Điểm cao nhất',
    fishLabel: 'Số cá',
    keepLocal: 'Giữ bản máy',
    keepCloud: 'Giữ bản mây',
    errInvalid: 'Mã không hợp lệ. Vui lòng kiểm tra lại.',
    errNotFound: 'Không tìm thấy mã lưu này.',
    errRateLimit: 'Bạn thử quá nhiều lần. Vui lòng đợi một lát.',
    errNetwork: 'Mất kết nối mạng. Vui lòng thử lại sau.',
    errGeneric: 'Không thể đồng bộ lúc này. Vui lòng thử lại.',
    restoredOk: 'Đã tải bản lưu từ mây.',
    savedOk: 'Đã lưu tiến độ lên mây.',
  },
  en: {
    openLabel: 'Cloud save',
    title: 'Cloud Save',
    close: 'Close',
    saveBtn: 'Save to cloud',
    saving: 'Saving...',
    yourCode: 'Your backup code',
    copyBtn: 'Copy',
    copied: 'Copied',
    keepCodeNote: 'Keep this code safe to restore on another device.',
    synced: 'Synced',
    dirty: 'Pending sync',
    loadSection: 'Enter backup code',
    codePlaceholder: 'Enter code',
    loadBtn: 'Load from cloud',
    loading: 'Loading...',
    confirmTitle: 'Overwrite local progress?',
    confirmBody: 'Current progress on this device will be replaced by the cloud save for this code.',
    confirmBtn: 'Overwrite',
    cancelBtn: 'Cancel',
    conflictTitle: 'Save conflict',
    conflictBody: 'Both your local save and cloud save changed. Choose which one to keep:',
    localLabel: 'Local save',
    cloudLabel: 'Cloud save',
    bestLabel: 'Best score',
    fishLabel: 'Fish count',
    keepLocal: 'Keep local',
    keepCloud: 'Keep cloud',
    errInvalid: 'Invalid code format. Please check and try again.',
    errNotFound: 'No backup found for this code.',
    errRateLimit: 'Too many attempts. Please wait a moment.',
    errNetwork: 'Network error. Please try again later.',
    errGeneric: 'Could not sync right now. Please try again.',
    restoredOk: 'Loaded save from cloud.',
    savedOk: 'Saved progress to cloud.',
  },
} as const

export function cloudErrorMessage(err: unknown, locale: Locale): string {
  const t = copy[locale]
  const raw = err instanceof Error ? err.message : String(err ?? '')
  if (raw.includes('invalid_code') || raw.includes('(400)')) return t.errInvalid
  if (raw.includes('code_not_found') || raw.includes('(404)')) return t.errNotFound
  if (raw.includes('rate_limited') || raw.includes('(429)')) return t.errRateLimit
  if (err instanceof TypeError || /network|fetch|offline/i.test(raw)) return t.errNetwork
  return t.errGeneric
}

interface FishingCloudPanelProps {
  locale: Locale
  conflict: CloudConflict | null
  onConflict?: (conflict: CloudConflict) => void
  onClearConflict: () => void
  onRestored?: () => void
  apiBase?: string
  fetchImpl?: typeof fetch
  defaultOpen?: boolean
  showTrigger?: boolean
}

export function FishingCloudPanel({
  locale,
  conflict,
  onConflict,
  onClearConflict,
  onRestored,
  apiBase,
  fetchImpl,
  defaultOpen = false,
  showTrigger = true,
}: FishingCloudPanelProps) {
  const t = copy[locale]
  const [open, setOpen] = useState(defaultOpen)
  const [meta, setMeta] = useState<CloudMeta | null>(() => readCloudMeta())
  const [inputCode, setInputCode] = useState('')
  const [busy, setBusy] = useState(false)
  const [copied, setCopied] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [status, setStatus] = useState<string | null>(null)
  const [confirmCode, setConfirmCode] = useState<string | null>(null)

  const visible = open || Boolean(conflict)

  async function handleSave() {
    setBusy(true)
    setError(null)
    setStatus(null)
    try {
      const res = await createCloudBackup({ apiBase, fetchImpl })
      setMeta({ code: res.code, revision: res.revision, dirty: false, updatedAt: res.updatedAt })
      setStatus(t.savedOk)
    } catch (err) {
      setError(cloudErrorMessage(err, locale))
    } finally {
      setBusy(false)
    }
  }

  async function handleCopy() {
    if (!meta?.code) return
    try {
      await navigator.clipboard.writeText(meta.code)
      setCopied(true)
      setTimeout(() => setCopied(false), 1800)
    } catch {
      setError(t.errGeneric)
    }
  }

  function handleLoadRequest() {
    const trimmed = inputCode.trim()
    setError(null)
    setStatus(null)
    if (!trimmed) {
      setError(t.errInvalid)
      return
    }
    setConfirmCode(trimmed)
  }

  async function handleConfirmLoad() {
    if (!confirmCode) return
    setBusy(true)
    setError(null)
    setStatus(null)
    try {
      const res = await restoreCloudBackup(confirmCode, { apiBase, fetchImpl, onConflict })
      setMeta({ code: confirmCode.toUpperCase(), revision: res.revision, dirty: false, updatedAt: res.updatedAt })
      setConfirmCode(null)
      setInputCode('')
      setStatus(t.restoredOk)
      onRestored?.()
    } catch (err) {
      setConfirmCode(null)
      setError(cloudErrorMessage(err, locale))
    } finally {
      setBusy(false)
    }
  }

  async function handleKeepLocal() {
    if (!conflict) return
    const current = readCloudMeta()
    if (!current) {
      onClearConflict()
      return
    }
    setBusy(true)
    setError(null)
    try {
      const base = resolveCloudApiBase(apiBase)
      const fetcher = fetchImpl ?? globalThis.fetch
      const localJson = (await webStorage.load()) ?? JSON.stringify({ version: 2, fishing: fishingStore.read() })
      const res = await fetcher(`${base}/api/fishing/cloud/save`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          code: current.code,
          saveJson: localJson,
          expectedRevision: conflict.serverRevision,
        }),
      })
      if (!res.ok) {
        const payload = await res.json().catch(() => ({})) as { error?: string }
        throw new Error(payload.error ?? `Cloud save failed (${res.status})`)
      }
      const payload = await res.json() as { revision?: number; updatedAt?: number }
      const nextMeta: CloudMeta = {
        code: current.code,
        revision: payload.revision ?? conflict.serverRevision + 1,
        dirty: false,
        updatedAt: payload.updatedAt ?? Date.now(),
      }
      try { localStorage.setItem(cloudMetaKey, JSON.stringify(nextMeta)) } catch { /* ignore */ }
      setMeta(nextMeta)
      setStatus(t.savedOk)
      onClearConflict()
    } catch (err) {
      setError(cloudErrorMessage(err, locale))
    } finally {
      setBusy(false)
    }
  }

  async function handleKeepCloud() {
    if (!conflict) return
    setBusy(true)
    setError(null)
    try {
      const current = readCloudMeta()
      await webStorage.save(conflict.serverSaveJson)
      if (current) {
        const nextMeta: CloudMeta = {
          code: current.code,
          revision: conflict.serverRevision,
          dirty: false,
          updatedAt: conflict.serverUpdatedAt,
        }
        try { localStorage.setItem(cloudMetaKey, JSON.stringify(nextMeta)) } catch { /* ignore */ }
        setMeta(nextMeta)
      } else {
        clearCloudMeta()
      }
      await fishingStore.init(cloudStorage({ apiBase, fetchImpl, onConflict }))
      setStatus(t.restoredOk)
      onClearConflict()
      onRestored?.()
    } catch (err) {
      setError(cloudErrorMessage(err, locale))
    } finally {
      setBusy(false)
    }
  }

  const localSummary = conflict ? summarizeCurrentSave() : null
  const cloudSummary = conflict ? summarizeSaveJson(conflict.serverSaveJson) : null

  return (
    <>
      {showTrigger && (
        <button
          type="button"
          className="cloud-save-trigger"
          onClick={() => { setOpen(v => !v); setMeta(readCloudMeta()); setError(null); setStatus(null) }}
          style={{
            position: 'fixed',
            left: '10px',
            bottom: '10px',
            zIndex: 40,
            display: 'inline-flex',
            alignItems: 'center',
            gap: '6px',
            minHeight: '34px',
            padding: '6px 11px',
            borderRadius: '999px',
            border: '1px solid #6796a5',
            background: '#0e2037e6',
            color: '#fff0cb',
            font: '700 12px/1 system-ui, sans-serif',
            cursor: 'pointer',
            boxShadow: '0 2px 8px rgba(0,0,0,0.28)',
          }}
        >
          <span
            aria-hidden="true"
            style={{
              width: '8px',
              height: '8px',
              borderRadius: '999px',
              background: conflict ? '#ff8c80' : meta?.dirty ? '#ffd27d' : meta ? '#73ffae' : '#9ac4d4',
            }}
          />
          {t.openLabel}
        </button>
      )}

      {visible && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={conflict ? t.conflictTitle : t.title}
          style={{
            position: 'fixed',
            inset: 0,
            zIndex: 60,
            display: 'grid',
            placeItems: 'center',
            padding: '12px',
            background: 'rgba(5, 14, 26, 0.72)',
            boxSizing: 'border-box',
          }}
        >
          <div
            style={{
              width: 'min(100%, 360px)',
              maxHeight: '90dvh',
              overflowY: 'auto',
              boxSizing: 'border-box',
              borderRadius: '16px',
              border: '1px solid #6796a5',
              background: '#0e2037',
              color: '#fff0cb',
              padding: '16px',
              display: 'grid',
              gap: '12px',
              fontFamily: 'system-ui, sans-serif',
              fontSize: '14px',
              lineHeight: 1.4,
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px' }}>
              <strong style={{ fontSize: '16px' }}>{conflict ? t.conflictTitle : t.title}</strong>
              {!conflict && (
                <button
                  type="button"
                  onClick={() => { setOpen(false); setConfirmCode(null) }}
                  style={{
                    minHeight: '32px',
                    padding: '4px 10px',
                    borderRadius: '8px',
                    border: '1px solid #527d91',
                    background: '#163b52',
                    color: '#fff0cb',
                    font: '700 12px/1 system-ui, sans-serif',
                    cursor: 'pointer',
                  }}
                >
                  {t.close}
                </button>
              )}
            </div>

            {conflict && localSummary && cloudSummary ? (
              <div style={{ display: 'grid', gap: '10px' }}>
                <p style={{ margin: 0, color: '#d6edf4', fontSize: '13px' }}>{t.conflictBody}</p>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px' }}>
                  <div style={{ padding: '10px', borderRadius: '10px', border: '1px solid #4d7b93', background: '#102e49' }}>
                    <div style={{ fontWeight: 800, color: '#ffde7d', marginBottom: '4px' }}>{t.localLabel}</div>
                    <div>{t.bestLabel}: <b>{localSummary.best}</b></div>
                    <div>{t.fishLabel}: <b>{localSummary.fishCount}</b></div>
                  </div>
                  <div style={{ padding: '10px', borderRadius: '10px', border: '1px solid #4d7b93', background: '#102e49' }}>
                    <div style={{ fontWeight: 800, color: '#73ffae', marginBottom: '4px' }}>{t.cloudLabel}</div>
                    <div>{t.bestLabel}: <b>{cloudSummary.best}</b></div>
                    <div>{t.fishLabel}: <b>{cloudSummary.fishCount}</b></div>
                  </div>
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px' }}>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => void handleKeepLocal()}
                    style={{
                      minHeight: '42px',
                      borderRadius: '10px',
                      border: '1px solid #ffde7d',
                      background: '#2a4557',
                      color: '#fff0cb',
                      fontWeight: 800,
                      cursor: 'pointer',
                    }}
                  >
                    {t.keepLocal}
                  </button>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => void handleKeepCloud()}
                    style={{
                      minHeight: '42px',
                      borderRadius: '10px',
                      border: '1px solid #73ffae',
                      background: '#17443a',
                      color: '#e8fff3',
                      fontWeight: 800,
                      cursor: 'pointer',
                    }}
                  >
                    {t.keepCloud}
                  </button>
                </div>
              </div>
            ) : (
              <>
                <div style={{ padding: '10px', borderRadius: '10px', border: '1px solid #4d7b93', background: '#102e49', display: 'grid', gap: '8px' }}>
                  {meta ? (
                    <>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '12px', color: '#b7ebe0' }}>
                        <span>{t.yourCode}</span>
                        <span style={{ color: meta.dirty ? '#ffd27d' : '#73ffae', fontWeight: 700 }}>
                          {meta.dirty ? t.dirty : t.synced}
                        </span>
                      </div>
                      <div style={{ display: 'flex', gap: '8px', alignItems: 'center', minWidth: 0 }}>
                        <code
                          style={{
                            flex: '1 1 auto',
                            minWidth: 0,
                            overflowWrap: 'anywhere',
                            padding: '8px 10px',
                            borderRadius: '8px',
                            background: '#081726',
                            color: '#ffde7d',
                            fontWeight: 800,
                            fontSize: '15px',
                            letterSpacing: '0.06em',
                          }}
                        >
                          {meta.code}
                        </code>
                        <button
                          type="button"
                          onClick={() => void handleCopy()}
                          style={{
                            flex: '0 0 auto',
                            minHeight: '38px',
                            padding: '0 12px',
                            borderRadius: '8px',
                            border: '1px solid #6796a5',
                            background: '#163b52',
                            color: '#fff0cb',
                            fontWeight: 700,
                            cursor: 'pointer',
                          }}
                        >
                          {copied ? t.copied : t.copyBtn}
                        </button>
                      </div>
                      <p style={{ margin: 0, fontSize: '12px', color: '#d6edf4' }}>{t.keepCodeNote}</p>
                    </>
                  ) : (
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => void handleSave()}
                      style={{
                        minHeight: '42px',
                        borderRadius: '10px',
                        border: '1px solid #ffde7d',
                        background: '#d99a2b',
                        color: '#0e2037',
                        fontWeight: 900,
                        fontSize: '14px',
                        cursor: 'pointer',
                      }}
                    >
                      {busy ? t.saving : t.saveBtn}
                    </button>
                  )}
                </div>

                <div style={{ padding: '10px', borderRadius: '10px', border: '1px solid #4d7b93', background: '#102e49', display: 'grid', gap: '8px' }}>
                  <label htmlFor="fishing-cloud-code-input" style={{ fontSize: '12px', color: '#b7ebe0', fontWeight: 700 }}>
                    {t.loadSection}
                  </label>
                  <div style={{ display: 'flex', gap: '8px', minWidth: 0 }}>
                    <input
                      id="fishing-cloud-code-input"
                      type="text"
                      value={inputCode}
                      onChange={e => setInputCode(e.target.value)}
                      placeholder={t.codePlaceholder}
                      autoCapitalize="characters"
                      autoComplete="off"
                      style={{
                        flex: '1 1 0',
                        minWidth: 0,
                        minHeight: '38px',
                        padding: '0 10px',
                        borderRadius: '8px',
                        border: '1px solid #6796a5',
                        background: '#081726',
                        color: '#fff0cb',
                        font: '700 14px/1 system-ui, sans-serif',
                      }}
                    />
                    <button
                      type="button"
                      disabled={busy}
                      onClick={handleLoadRequest}
                      style={{
                        flex: '0 0 auto',
                        minHeight: '38px',
                        padding: '0 12px',
                        borderRadius: '8px',
                        border: '1px solid #6796a5',
                        background: '#163b52',
                        color: '#fff0cb',
                        fontWeight: 800,
                        cursor: 'pointer',
                      }}
                    >
                      {busy ? t.loading : t.loadBtn}
                    </button>
                  </div>

                  {confirmCode && (
                    <div style={{ padding: '8px', borderRadius: '8px', border: '1px solid #ffbe5c', background: '#2a2214', display: 'grid', gap: '8px' }}>
                      <strong style={{ color: '#ffd27d', fontSize: '13px' }}>{t.confirmTitle}</strong>
                      <p style={{ margin: 0, fontSize: '12px', color: '#fff0cb' }}>{t.confirmBody}</p>
                      <div style={{ display: 'flex', gap: '8px', justifyContent: 'flex-end' }}>
                        <button
                          type="button"
                          onClick={() => setConfirmCode(null)}
                          style={{ minHeight: '34px', padding: '0 10px', borderRadius: '8px', border: '1px solid #6796a5', background: '#163b52', color: '#fff0cb', fontWeight: 700, cursor: 'pointer' }}
                        >
                          {t.cancelBtn}
                        </button>
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => void handleConfirmLoad()}
                          style={{ minHeight: '34px', padding: '0 10px', borderRadius: '8px', border: '1px solid #ff8c80', background: '#7c2b24', color: '#ffe2dc', fontWeight: 800, cursor: 'pointer' }}
                        >
                          {t.confirmBtn}
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              </>
            )}

            {error && (
              <div role="alert" style={{ padding: '8px 10px', borderRadius: '8px', border: '1px solid #ff8c80', background: '#4a1c19', color: '#ffe2dc', fontSize: '13px' }}>
                {error}
              </div>
            )}
            {!conflict && status && (
              <div role="status" style={{ padding: '8px 10px', borderRadius: '8px', border: '1px solid #73ffae', background: '#14382d', color: '#e8fff3', fontSize: '13px' }}>
                {status}
              </div>
            )}
          </div>
        </div>
      )}
    </>
  )
}
