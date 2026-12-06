import { APP_VERSION } from '../version'
import iconUrl from '../icon.png'

export default function Titlebar({ version, onCommands, activeAccount, appIconUrl }) {
  const profileLabel = activeAccount?.nickname
    ? activeAccount.nickname
    : `Профиль #${activeAccount?.id || '1'}`
  const isSigned = Boolean(activeAccount?.nickname)

  return <header className="signal-titlebar" style={{ WebkitAppRegion: 'drag' }}>
    <img className="signal-logo" src={appIconUrl || iconUrl} alt="AnimeOn" />
    <div className="signal-wordmark">ANIMEON<small>DESKTOP · V{version || APP_VERSION}</small></div>
    <button className="signal-command" onClick={onCommands} aria-label="Найти функцию" title="Палитра команд (Ctrl+K)">
      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <circle cx="11" cy="11" r="7" />
        <path d="m20 20-3.5-3.5" />
      </svg>
      <span>Команды</span>
      <kbd>Ctrl+K</kbd>
    </button>
    <div className="signal-titlebar-right">
      <button
        type="button"
        className={'signal-profile-pill' + (isSigned ? ' is-signed' : '')}
        onClick={(e) => {
          const rect = e.currentTarget.getBoundingClientRect()
          window.api?.accountsContextMenu?.({ right: rect.right, bottom: rect.bottom })
        }}
        aria-label={`Активный профиль: ${profileLabel}`}
        title="Переключить профиль"
      >
        <span className="signal-profile-dot" aria-hidden="true" />
        <span className="signal-profile-pill-name">{profileLabel}</span>
        <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="m6 9 6 6 6-6" />
        </svg>
      </button>
      <div className="signal-window">
        <button aria-label="Свернуть" title="Свернуть" onClick={() => window.api?.winMinimize?.()}><svg width="12" height="12" viewBox="0 0 12 12" aria-hidden="true"><path d="M1 6h10" fill="none" stroke="currentColor"/></svg></button>
        <button aria-label="Развернуть или восстановить" title="Развернуть / восстановить" onClick={() => window.api?.winMaximize?.()}><svg width="12" height="12" viewBox="0 0 12 12" aria-hidden="true"><rect x="1.5" y="1.5" width="9" height="9" rx="1" fill="none" stroke="currentColor"/></svg></button>
        <button aria-label="Закрыть" title="Закрыть" onClick={() => window.api?.winClose?.()}><svg width="12" height="12" viewBox="0 0 12 12" aria-hidden="true"><path d="m2 2 8 8M10 2l-8 8" fill="none" stroke="currentColor" strokeWidth="1.2"/></svg></button>
      </div>
    </div>
  </header>
}
