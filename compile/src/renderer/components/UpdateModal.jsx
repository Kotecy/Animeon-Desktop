import React, { useEffect, useState } from 'react'
import iconUrl from '../icon.png'

function formatMb(bytes) {
  const n = Number(bytes) || 0
  if (!n) return ''
  return `${(n / (1024 * 1024)).toFixed(1)} МБ`
}

function parseReleaseHighlights(raw) {
  if (!raw || typeof raw !== 'string') return []
  return raw
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => /^[-*•]\s+/.test(line))
    .map((line) => line.replace(/^[-*•]\s+/, '').replace(/\*\*/g, '').trim())
    .filter(Boolean)
    .slice(0, 5)
}

export default function UpdateModal({
  info,
  appIconUrl,
  autoUpdateEnabled = false,
  onToggleAutoUpdate,
  autoStart = false,
  onClose,
  onOpenRelease
}) {
  const [phase, setPhase] = useState('idle') // idle | downloading | installing | error
  const [percent, setPercent] = useState(0)
  const [downloaded, setDownloaded] = useState(0)
  const [total, setTotal] = useState(info?.assetSize || 0)
  const [error, setError] = useState('')

  useEffect(() => {
    const unsub = window.api?.onUpdateProgress?.((p) => {
      if (!p) return
      if (p.stage === 'downloading') {
        setPhase('downloading')
        setPercent(Number(p.percent) || 0)
        setDownloaded(Number(p.downloaded) || 0)
        if (p.total) setTotal(Number(p.total))
      } else if (p.stage === 'installing') {
        setPhase('installing')
        setPercent(100)
      } else if (p.stage === 'error') {
        setPhase('error')
        setError(p.error || 'Не удалось установить обновление')
      }
    })
    return () => { unsub?.() }
  }, [])

  const startSelfUpdate = async () => {
    if (phase === 'downloading' || phase === 'installing') return
    if (!info?.downloadUrl) return
    setError('')
    setPhase('downloading')
    setPercent(0)
    try {
      const res = await window.api?.appInstallUpdate?.(info.downloadUrl)
      if (!res?.ok) {
        setPhase('error')
        setError(res?.error || 'Не удалось установить обновление')
      }
    } catch {
      setPhase('error')
      setError('Не удалось установить обновление')
    }
  }

  useEffect(() => {
    if (autoStart && info?.canSelfUpdate && phase === 'idle') {
      void startSelfUpdate()
    }
  }, [autoStart, info?.canSelfUpdate])

  if (!info) return null

  const busy = phase === 'downloading' || phase === 'installing'
  const highlights = parseReleaseHighlights(info.releaseNotes)
  const sizeLabel = formatMb(total || info.assetSize)

  return (
    <div className="upd-backdrop" onClick={() => { if (!busy) onClose?.() }}>
      <div
        className="upd-card"
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
        aria-labelledby="update-modal-title"
      >
        <div className="upd-hero">
          <div className="upd-hero-top">
            <div className="upd-brand">
              <img src={appIconUrl || iconUrl} alt="" aria-hidden="true" />
              <span>AnimeOn Desktop</span>
            </div>
            {!busy && (
              <button type="button" className="upd-close" onClick={onClose} aria-label="Закрыть">×</button>
            )}
          </div>

          <div className="upd-hero-main">
            <h2 id="update-modal-title">v{info.latest}</h2>
            <div className="upd-meta">
              <span className="upd-pill">с v{info.current}</span>
              {sizeLabel && <span className="upd-pill is-dim">{sizeLabel}</span>}
            </div>
          </div>
        </div>

        <div className="upd-content">
          {highlights.length > 0 ? (
            <div className="upd-changes">
              <span className="upd-section-label">Что нового</span>
              <ul className="upd-list">
                {highlights.map((item, idx) => <li key={idx}>{item}</li>)}
              </ul>
            </div>
          ) : (
            <p className="upd-lead">
              Вышла новая версия <strong>AnimeOn Desktop v{info.latest}</strong> с исправлениями и обновлениями интерфейса.
            </p>
          )}

          {busy && (
            <div className="upd-progress">
              <div className="upd-progress-row">
                <span>{phase === 'installing' ? 'Подмена .exe и перезапуск…' : 'Скачивание обновления…'}</span>
                <b>{percent}%{downloaded > 0 ? ` · ${formatMb(downloaded)}${total > 0 ? ` / ${formatMb(total)}` : ''}` : ''}</b>
              </div>
              <div className="upd-progress-bar">
                <i style={{ width: `${Math.max(4, percent)}%` }} />
              </div>
            </div>
          )}

          {error && <div className="upd-error" role="alert">{error}</div>}

          <div className="upd-actions">
            {info.canSelfUpdate ? (
              <button type="button" className="upd-cta" disabled={busy} onClick={startSelfUpdate}>
                <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <path d="M8 2.5v8M4.8 7.3 8 10.5l3.2-3.2M3 13h10" />
                </svg>
                <span>{busy ? (phase === 'installing' ? 'Перезапуск…' : `Загрузка ${percent}%`) : 'Обновить и перезапустить'}</span>
              </button>
            ) : (
              <button type="button" className="upd-cta" onClick={onOpenRelease}>
                <span>Открыть релиз на GitHub</span>
              </button>
            )}

            <div className="upd-bottom-bar">
              <label className="upd-auto-inline">
                <button
                  type="button"
                  role="switch"
                  aria-checked={Boolean(autoUpdateEnabled)}
                  aria-label="Автоматически обновляться до новой версии"
                  disabled={busy}
                  className="signal-switch upd-switch"
                  onClick={() => onToggleAutoUpdate?.(!autoUpdateEnabled)}
                >
                  <i aria-hidden="true" />
                </button>
                <span>Обновлять автоматически</span>
              </label>

              <div className="upd-links">
                {info.canSelfUpdate && (
                  <button type="button" className="upd-link" disabled={busy} onClick={onOpenRelease}>GitHub</button>
                )}
                <button type="button" className="upd-link" disabled={busy} onClick={onClose}>Позже</button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
