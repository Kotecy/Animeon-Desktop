import { APP_VERSION } from '../version'
import { useEffect, useRef, useState } from 'react'
import iconUrl from '../icon.png'
import { DEFAULT_BASE_URL, DEFAULT_SITE_ADDRESSES, SITE_HOSTS_HINT, formatSiteAddress, normalizeSiteOrigin } from '../../shared/siteHosts'

const normalizeSiteBaseUrl = value => { try { return new URL(String(value || '')).origin } catch { return DEFAULT_BASE_URL } }

const PROFILE_TONES = [
  { bg: '#2d2347', fg: '#bba7ec', br: '#564385' },
  { bg: '#1b312b', fg: '#90d4bc', br: '#346354' },
  { bg: '#362819', fg: '#f0c987', br: '#664b2a' },
  { bg: '#381f2c', fg: '#f0a3b4', br: '#6b3650' }
]

const MoreIcon = () => (
  <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" style={{ pointerEvents: 'none', display: 'block' }}>
    <circle cx="5" cy="12" r="2" /><circle cx="12" cy="12" r="2" /><circle cx="19" cy="12" r="2" />
  </svg>
)

const CHANGELOG = [
  { version: '0.5.5', date: '06.12.2026', items: [
    'Обновлённый интерфейс: компактная шапка, собственное меню профилей, гибкие вкладки, кнопки «Назад/Вперёд» и горячие клавиши (Ctrl+T/W/Shift+T/Tab)',
    'Новый дизайн «Настроек», «Истории изменений», окна «Заменить адрес» с живой проверкой доступных зеркал v1–v8 и второй адрес по умолчанию v4.animeon.co',
    'Новое окно обновления с автоматическим скачиванием и заменой .exe прямо из приложения (тумблер автообновления в настройках)',
    'Новогоднее оформление: праздничная иконка, падающий снег, единый сугроб на вкладках и процедурный иней (отключается в настройках)',
    'Улучшенные «Функции» (счётчики слотов, перетаскивание .js, «Перезапустить») и навигация с клавиатуры в палитре Ctrl+K'
  ] },
  { version: '0.5.4', date: '22.11.2026', items: [
    'Новая вкладка «Секреты»: иконки и награды как на сайте, сводка, фильтры, поиск; полученные бейджи анимированы',
    'Список секреток сверен с сайтом: настоящие коды, уточнённые гайды, добавлены «Опенинг — святое», «Ва-банк» и «Шведский стол»',
    'Гайды по шагам: разделы, выделение главного и кликабельные ссылки на сайт',
    'Секретка, которой ещё нет в списке, появляется сама после получения — с названием, описанием и иконкой с сайта'
  ] },
  { version: '0.5.3', date: '20.11.2026', items: [
    'Список секреток и инструкции обновляются с GitHub без новой версии приложения',
    'Без сети показывается последний сохранённый список',
    'Новая версия обновляет существующий ярлык, а старые дубли уходят в корзину'
  ] },
  { version: '0.5.2', date: '20.11.2026', items: [
    'Новые адреса сайта и кнопка «Заменить адрес» с переносом входа в аккаунты',
    'Добавлены секретки «Пятница, 13-е» и «Ценитель»'
  ] },
  { version: '0.5.0', date: '05.11.2026', items: [
    'Обновлены Electron, React и инструменты сборки',
    'Сохранена ленивая загрузка вкладок при смене профиля, сокращены повторные записи настроек',
    'Добавлены пять особых секреток с инструкциями'
  ] },
  { version: '0.4.20', date: '04.10.2026', items: [
    'Количество слотов для пользовательских скриптов увеличено до 12 с перетаскиванием и горячими клавишами',
    'Улучшен импорт скриптов: распознавание метаданных и описаний, лимит размера до 300 КБ'
  ] },
  { version: '0.4.10', date: '22.09.2026', items: [
    'Загрузка собственных JavaScript-скриптов (.js) с отдельными переключателями и поиском Ctrl+K',
    'Иконки вкладок, отображение звука, контекстные меню и поддержка до семи вкладок',
    'Очистка кэша без сброса авторизации и сохранённых профилей'
  ] },
  { version: '0.4.0', date: '06.09.2026', items: [
    'Новый интерфейс приложения: вкладки, профили, функции и секреты',
    'Часы с московским временем и компактные карточки функций'
  ] },
  { version: '0.3.14', date: '04.09.2026', items: [
    'Безопасная адресная строка, кнопка обновления и горячие клавиши F5 и F12',
    'Синхронизация секреток с аккаунтом и работа в фоне'
  ] },
  { version: '0.3.0', date: '03.09.2026', items: ['Первый публичный релиз AnimeOn Desktop'] }
]

function SettingSwitch({ checked, onClick, label, disabled = false }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={Boolean(checked)}
      aria-label={label}
      disabled={disabled}
      onClick={onClick}
      className="signal-switch"
    >
      <i aria-hidden="true" />
    </button>
  )
}

export default function Settings({
  baseUrl,
  onBaseUrl,
  appIconUrl,
  autoUpdateEnabled = false,
  onToggleAutoUpdate,
  festiveTheme = true,
  onToggleFestiveTheme,
  onShowUpdateModal
}) {
  const [nyaVisible, setNyaVisible] = useState(false)
  useEffect(() => {
    let keys = '', hideTimer, lastKeyAt = 0
    const onKey = event => {
      if (event.ctrlKey || event.altKey || event.metaKey || event.repeat || event.target.closest?.('input, textarea, [contenteditable]:not([contenteditable="false"])')) { keys = ''; return }
      if (Date.now() - lastKeyAt > 2000) keys = ''
      lastKeyAt = Date.now()
      keys = (keys + event.key.toLowerCase()).slice(-3)
      if (keys !== 'nya') return
      keys = ''; setNyaVisible(true); clearTimeout(hideTimer)
      hideTimer = setTimeout(() => setNyaVisible(false), 10000)
    }
    window.addEventListener('keydown', onKey)
    return () => { window.removeEventListener('keydown', onKey); clearTimeout(hideTimer) }
  }, [])

  const [version, setVersion] = useState(APP_VERSION)
  const [profileBusy, setProfileBusy] = useState(false)
  const [openProfileMenu, setOpenProfileMenu] = useState(null)
  const [url, setUrl] = useState(() => normalizeSiteBaseUrl(baseUrl))
  const [acc, setAcc] = useState(1)
  const [msg, setMsg] = useState('')
  const [checking, setChecking] = useState(false)
  const [updateUpToDate, setUpdateUpToDate] = useState(false)
  const [accounts, setAccounts] = useState([{ id: '1', nickname: '' }])
  const [cacheBusy, setCacheBusy] = useState(false)
  const [cacheDone, setCacheDone] = useState(false)
  const [showChangelog, setShowChangelog] = useState(false)

  const [siteAddresses, setSiteAddresses] = useState([...DEFAULT_SITE_ADDRESSES])
  const [replaceOpen, setReplaceOpen] = useState(false)
  const [replaceSlot, setReplaceSlot] = useState(0)
  const [replaceValue, setReplaceValue] = useState('')
  const [replaceError, setReplaceError] = useState('')
  const [replaceBusy, setReplaceBusy] = useState(false)
  const [probingMirrors, setProbingMirrors] = useState(false)
  const [availableMirrors, setAvailableMirrors] = useState([])
  const replaceInput = useRef(null)
  const probeGen = useRef(0)
  const updateMsgTimer = useRef(null)

  useEffect(() => {
    if (openProfileMenu === null) return
    const outside = event => { if (!event.target.closest?.('.signal-profile-menu')) setOpenProfileMenu(null) }
    const escape = event => {
      if (event.key !== 'Escape') return
      document.querySelector('.signal-profile-menu[open] summary')?.focus()
      setOpenProfileMenu(null)
    }
    document.addEventListener('pointerdown', outside, true)
    document.addEventListener('keydown', escape)
    return () => {
      document.removeEventListener('pointerdown', outside, true)
      document.removeEventListener('keydown', escape)
    }
  }, [openProfileMenu])

  useEffect(() => { window.api?.appVersion?.().then(setVersion).catch(() => {}) }, [])
  useEffect(() => setUrl(normalizeSiteBaseUrl(baseUrl)), [baseUrl])

  useEffect(() => {
    if (!replaceOpen && !showChangelog) return undefined
    const onKey = (event) => {
      if (event.key === 'Escape') {
        setReplaceOpen(false)
        setShowChangelog(false)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [replaceOpen, showChangelog])

  useEffect(() => {
    if (replaceOpen) setTimeout(() => replaceInput.current?.focus(), 0)
  }, [replaceOpen])

  useEffect(() => {
    window.api?.storeGetAll?.().then(s => {
      const saved = Number(s?.activeAccountId)
      if (saved >= 1 && saved <= 5) setAcc(saved)
      if (Array.isArray(s?.accounts) && s.accounts.length) setAccounts(s.accounts)
      if (s?.baseUrl) { const savedBaseUrl = normalizeSiteBaseUrl(s.baseUrl); setUrl(savedBaseUrl); onBaseUrl?.(savedBaseUrl) }
    })
  }, [])

  const refreshAccounts = async () => {
    const [next, activeId] = await Promise.all([
      window.api?.accountsList?.(),
      window.api?.storeGet?.('activeAccountId')
    ])
    const list = Array.isArray(next) ? next : (Array.isArray(next?.accounts) ? next.accounts : null)
    if (list && list.length) setAccounts(list)
    const selected = Number(activeId || next?.activeId)
    if (selected >= 1 && selected <= 5) setAcc(selected)
  }

  useEffect(() => { refreshAccounts(); const timer = setInterval(refreshAccounts, 90000); return () => clearInterval(timer) }, [])
  useEffect(() => {
    const unsubscribe = window.api?.onAccountsUpdated?.((next, activeId) => {
      if (Array.isArray(next) && next.length) setAccounts(next)
      const selected = Number(activeId)
      if (selected >= 1 && selected <= 5) setAcc(selected)
    })
    return () => { if (typeof unsubscribe === 'function') unsubscribe() }
  }, [])

  useEffect(() => {
    window.api?.siteGetAddresses?.().then(result => {
      if (Array.isArray(result?.addresses) && result.addresses.length) setSiteAddresses(result.addresses)
    }).catch(() => {})
    const unsubscribe = window.api?.onSiteAddressesUpdated?.((addresses, nextBase) => {
      if (addresses.length) setSiteAddresses(addresses)
      if (nextBase) { setUrl(normalizeSiteBaseUrl(nextBase)); onBaseUrl?.(normalizeSiteBaseUrl(nextBase)) }
    })
    return () => { if (typeof unsubscribe === 'function') unsubscribe() }
  }, [])

  const handleClearCache = async () => {
    if (cacheBusy) return
    setCacheBusy(true)
    try {
      await window.api?.appClearCache?.()
      setCacheDone(true)
      setTimeout(() => setCacheDone(false), 3000)
    } catch {
      setMsg('Не удалось очистить кэш')
    } finally {
      setCacheBusy(false)
    }
  }

  const saveAccount = async (id) => {
    setAcc(Number(id))
    await window.api?.accountsSelect?.(String(id))
    refreshAccounts()
  }

  const removeAccount = async (id) => {
    if (profileBusy) return
    setOpenProfileMenu(null)
    setProfileBusy(true)
    try {
      const removed = await window.api?.accountsRemove?.(String(id))
      if (!removed) setMsg('Не удалось удалить профиль')
      await refreshAccounts()
    } catch { setMsg('Не удалось очистить сессию профиля. Повторите удаление.') }
    finally { setProfileBusy(false) }
  }

  const addAccount = async () => {
    if (profileBusy || accounts.length >= 4) return
    setProfileBusy(true)
    try {
      const profile = await window.api?.accountsAdd?.()
      if (!profile) setMsg('Не удалось добавить профиль')
      await refreshAccounts()
    } catch { setMsg('Не удалось добавить профиль') }
    finally { setProfileBusy(false) }
  }

  const selectBase = async next => {
    try {
      const saved = await window.api?.siteSetBaseUrl?.(next)
      if (saved === false) { setMsg('Не удалось изменить адрес'); return }
      setUrl(next)
      onBaseUrl?.(next)
    } catch { setMsg('Не удалось изменить адрес') }
  }

  const checkUpdates = async () => {
    if (checking) return
    setChecking(true)
    setMsg('')
    setUpdateUpToDate(false)
    if (updateMsgTimer.current) { clearTimeout(updateMsgTimer.current); updateMsgTimer.current = null }
    try {
      const res = await window.api?.appCheckUpdate?.()
      if (!res?.ok) {
        setMsg(res?.error || 'Не удалось проверить обновления')
        updateMsgTimer.current = setTimeout(() => setMsg(''), 4000)
      } else if (res.newer && res.latest) {
        onShowUpdateModal?.(res)
      } else {
        setUpdateUpToDate(true)
        updateMsgTimer.current = setTimeout(() => setUpdateUpToDate(false), 3500)
      }
    } catch {
      setMsg('Не удалось проверить обновления')
      updateMsgTimer.current = setTimeout(() => setMsg(''), 4000)
    } finally {
      setChecking(false)
    }
  }

  useEffect(() => () => { if (updateMsgTimer.current) clearTimeout(updateMsgTimer.current) }, [])

  const runMirrorProbe = async () => {
    const gen = ++probeGen.current
    setProbingMirrors(true)
    setAvailableMirrors([])
    try {
      const res = await window.api?.siteProbeMirrors?.()
      if (gen !== probeGen.current) return
      if (Array.isArray(res?.mirrors)) setAvailableMirrors(res.mirrors)
    } catch {}
    finally {
      if (gen === probeGen.current) setProbingMirrors(false)
    }
  }

  const openReplace = () => {
    const selected = siteAddresses.indexOf(url)
    setReplaceSlot(selected >= 0 ? selected : 0)
    setReplaceValue('')
    setReplaceError('')
    setReplaceOpen(true)
    void runMirrorProbe()
  }
  const replaceCandidate = normalizeSiteOrigin(replaceValue)
  const replaceDuplicate = replaceCandidate && siteAddresses.some((item, index) => index !== replaceSlot && item === replaceCandidate)
  const replaceHint = !replaceValue.trim() ? '' : !replaceCandidate ? 'Разрешены только ' + SITE_HOSTS_HINT + '.' : replaceDuplicate ? 'Этот адрес уже есть в списке.' : ''
  const submitReplace = async event => {
    event.preventDefault()
    if (replaceBusy) return
    if (!replaceCandidate || replaceDuplicate) { setReplaceError(replaceHint || 'Введите новый адрес.'); return }
    setReplaceBusy(true); setReplaceError('')
    try {
      const result = await window.api?.siteReplaceAddress?.(replaceSlot, replaceCandidate)
      if (!result?.ok) { setReplaceError(result?.error || 'Не удалось заменить адрес'); return }
      setSiteAddresses(result.addresses)
      if (result.baseUrl) { setUrl(normalizeSiteBaseUrl(result.baseUrl)); onBaseUrl?.(normalizeSiteBaseUrl(result.baseUrl)) }
      setReplaceOpen(false)
    } catch { setReplaceError('Не удалось заменить адрес') }
    finally { setReplaceBusy(false) }
  }

  const activeProfile = accounts.find((p) => Number(p.id) === acc) || accounts[0]
  const activeProfileName = activeProfile?.nickname || `Профиль ${activeProfile?.id || 1}`

  return (
    <div className="signal-page settings-v3">
      {/* Верхний Hero-бар клиента */}
      <section className="settings-hero">
        <div className="settings-hero-left">
          <img src={appIconUrl || iconUrl} alt="AnimeOn Desktop" className="settings-hero-logo" />
          <div className="settings-hero-copy">
            <div className="settings-hero-title">
              <h1>Настройки</h1>
              <span className="settings-ver-badge">v{version || APP_VERSION}</span>
            </div>
            <div className="settings-hero-meta">
              <span className={activeProfile?.nickname ? 'is-mint' : ''}>
                {activeProfile?.nickname ? '●' : '○'} {activeProfileName}
              </span>
              <span className="settings-dot-sep" aria-hidden="true">·</span>
              <span className="is-mono">{formatSiteAddress(url)}</span>
            </div>
          </div>
        </div>
        <div className="settings-hero-actions">
          <button
            type="button"
            className={'signal-primary settings-check-btn' + (updateUpToDate ? ' is-uptodate' : '')}
            disabled={checking}
            onClick={checkUpdates}
          >
            {checking ? 'Проверка…' : updateUpToDate ? 'Актуальная версия ✓' : 'Проверить обновления'}
          </button>
          <button
            type="button"
            className="settings-secondary-btn"
            onClick={() => setShowChangelog(true)}
          >
            История изменений
          </button>
        </div>
      </section>

      {msg && (
        <div className="settings-banner-msg" role="status">
          <span>{msg}</span>
          <button type="button" onClick={() => setMsg('')} aria-label="Скрыть">×</button>
        </div>
      )}

      {/* Секция 1: Профили — ровная адаптивная сетка без пустых колонок */}
      <section className="settings-section">
        <div className="settings-section-head signal-nya-anchor">
          <div>
            <h2>Профили</h2>
            <p>Изолированные сессии и cookies — переключайтесь в один клик.</p>
          </div>
          {nyaVisible && <span className="signal-nya-code" role="status">NYA-D7E6-0187</span>}
          <div className="settings-section-actions">
            <span className="settings-counter">{accounts.length} / 4</span>
            {accounts.length < 4 && (
              <button
                type="button"
                disabled={profileBusy}
                onClick={addAccount}
                className="settings-add-profile-btn"
              >
                + {profileBusy ? 'Добавление…' : 'Добавить профиль'}
              </button>
            )}
          </div>
        </div>

        <div className="profile-tiles">
          {accounts.map((profile, idx) => {
            const active = Number(profile.id) === acc
            const name = profile.nickname || 'Профиль ' + profile.id
            const tone = PROFILE_TONES[(Number(profile.id) - 1 + PROFILE_TONES.length) % PROFILE_TONES.length] || PROFILE_TONES[idx % PROFILE_TONES.length]
            return (
              <div key={profile.id} className={'profile-tile' + (active ? ' is-active' : '')}>
                <button
                  type="button"
                  className="profile-tile-main"
                  aria-pressed={active}
                  onClick={() => saveAccount(profile.id)}
                >
                  <span
                    className="profile-tile-ava"
                    style={{ background: tone.bg, color: tone.fg, borderColor: tone.br }}
                  >
                    {name[0].toUpperCase()}
                  </span>
                  <div className="profile-tile-body">
                    <b title={name}>{name}</b>
                    <span className={profile.nickname ? 'is-signed' : ''}>
                      {profile.nickname ? '● Вход выполнен' : '○ Не авторизован'}
                    </span>
                  </div>
                  <div className="profile-tile-foot">
                    <span className={'profile-tile-state' + (active ? ' is-active' : '')}>
                      {active ? 'Активен' : 'Выбрать'}
                    </span>
                  </div>
                </button>
                <details className="signal-profile-menu profile-tile-menu" open={openProfileMenu === String(profile.id)}>
                  <summary
                    aria-label={'Действия профиля ' + name}
                    aria-expanded={openProfileMenu === String(profile.id)}
                    onClick={event => {
                      event.preventDefault()
                      setOpenProfileMenu(current => current === String(profile.id) ? null : String(profile.id))
                    }}
                  ><MoreIcon /></summary>
                  <button disabled={profileBusy} onClick={() => removeAccount(profile.id)}>
                    {Number(profile.id) === 1 ? 'Очистить профиль' : 'Удалить профиль'}
                  </button>
                </details>
              </div>
            )
          })}
        </div>
      </section>

      {/* Секция 2: Нижний сбалансированный ряд — Адрес сайта + Приложение */}
      <div className="settings-bottom">
        <section className="settings-panel">
          <div className="settings-panel-head">
            <div>
              <h2>Адрес сайта</h2>
              <p>Переключение и замена зеркала с автоматическим переносом входа.</p>
            </div>
          </div>

          <div className="site-slots">
            {siteAddresses.map((address, index) => {
              const selected = url === address
              return (
                <button
                  key={address + ':' + index}
                  type="button"
                  className={'site-slot' + (selected ? ' is-selected' : '')}
                  aria-pressed={selected}
                  onClick={() => selectBase(address)}
                >
                  <span className="site-slot-dot" aria-hidden="true" />
                  <span className="site-slot-copy">
                    <b>{formatSiteAddress(address)}</b>
                    <small>{selected ? 'Активный адрес' : index === 0 ? 'Основной слот' : 'Запасной слот'}</small>
                  </span>
                </button>
              )
            })}
          </div>

          <button type="button" className="site-replace-trigger" onClick={openReplace}>
            Заменить адрес
          </button>
        </section>

        <section className="settings-panel">
          <div className="settings-panel-head">
            <div>
              <h2>Поведение и оформление</h2>
              <p>Автообновление клиента, зимняя тема и кэш страниц.</p>
            </div>
          </div>

          <div className="settings-list">
            <div className="settings-row">
              <div className={'settings-row-icon' + (autoUpdateEnabled ? ' is-festive' : '')} aria-hidden="true">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round"><path d="M12 3v12" /><path d="m7 10 5 5 5-5" /><path d="M5 20h14" /></svg>
              </div>
              <div className="settings-row-copy">
                <b>Автоматически обновляться до новой версии</b>
                <span>Скачивать новый .exe и перезапускать клиент при выходе релиза</span>
              </div>
              <SettingSwitch
                checked={autoUpdateEnabled}
                onClick={() => onToggleAutoUpdate?.(!autoUpdateEnabled)}
                label="Автоматически обновляться до новой версии"
              />
            </div>

            <div className="settings-row">
              <div className={'settings-row-icon' + (festiveTheme ? ' is-festive' : '')} aria-hidden="true">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round"><path d="M12 2v20M2 12h20M4.93 4.93l14.14 14.14M19.07 4.93 4.93 19.07" /></svg>
              </div>
              <div className="settings-row-copy">
                <b>Новогоднее оформление</b>
                <span>Мелкий снег, морозный иней и пушистые сугробы</span>
              </div>
              <SettingSwitch
                checked={festiveTheme}
                onClick={() => onToggleFestiveTheme?.(!festiveTheme)}
                label="Новогоднее оформление"
              />
            </div>

            <div className="settings-row">
              <div className="settings-row-icon" aria-hidden="true">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round"><path d="M3 6h18M8 6V4h8v2M6 6l1 14h10l1-14" /></svg>
              </div>
              <div className="settings-row-copy">
                <b>Кэш страниц</b>
                <span>Удаляет временные файлы и картинки, входы не сбрасываются</span>
              </div>
              <button
                type="button"
                className={'settings-mini-btn' + (cacheDone ? ' is-done' : '')}
                disabled={cacheBusy}
                onClick={handleClearCache}
              >
                {cacheBusy ? 'Очистка…' : cacheDone ? 'Очищено' : 'Очистить кэш'}
              </button>
            </div>
          </div>
        </section>
      </div>

      {/* Полностью обновлённый диалог «Заменить адрес» с живой проверкой зеркал */}
      {replaceOpen && (
        <div className="modal-backdrop" onClick={() => setReplaceOpen(false)}>
          <section
            className="replace-dialog"
            role="dialog"
            aria-modal="true"
            aria-label="Заменить адрес"
            onClick={event => event.stopPropagation()}
          >
            <header className="replace-head">
              <div className="replace-head-icon" aria-hidden="true">
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="9" /><path d="M3 12h18M12 3a14 14 0 0 1 0 18M12 3a14 14 0 0 0 0 18" /></svg>
              </div>
              <div className="replace-head-copy">
                <h2>Заменить адрес</h2>
                <p>Выберите слот и кликните по зеркалу или введите адрес вручную.</p>
              </div>
              <button type="button" className="replace-close" aria-label="Закрыть" onClick={() => setReplaceOpen(false)}>×</button>
            </header>

            <div className="replace-block">
              <span className="replace-label">Какой слот заменить</span>
              <div className="replace-slots" role="radiogroup" aria-label="Слот адреса">
                {siteAddresses.map((address, index) => (
                  <button
                    key={address + ':replace:' + index}
                    type="button"
                    role="radio"
                    className={'replace-slot-btn' + (replaceSlot === index ? ' is-selected' : '')}
                    aria-checked={replaceSlot === index}
                    aria-pressed={replaceSlot === index}
                    onClick={() => { setReplaceSlot(index); setReplaceError('') }}
                  >
                    <b>{formatSiteAddress(address)}</b>
                    <small>{replaceSlot === index ? 'Будет заменён' : 'Слот ' + (index + 1)}</small>
                  </button>
                ))}
              </div>
            </div>

            <div className="replace-block">
              <div className="replace-label-row">
                <span className="replace-label">Доступные зеркала (v1–v8)</span>
                <button
                  type="button"
                  className="replace-recheck"
                  disabled={probingMirrors}
                  onClick={runMirrorProbe}
                  title="Проверить доступность зеркал снова"
                >
                  {probingMirrors ? 'Проверка…' : 'Перепроверить'}
                </button>
              </div>

              {probingMirrors ? (
                <div className="replace-probing" role="status">
                  <span className="replace-spinner" aria-hidden="true" />
                  <span>Проверяем доступность зеркал v1–v8…</span>
                </div>
              ) : availableMirrors.length > 0 ? (
                <div className="replace-presets">
                  {availableMirrors.map((preset) => {
                    const takenByOther = siteAddresses.some((item, index) => index !== replaceSlot && item === preset)
                    const picked = replaceCandidate === preset
                    return (
                      <button
                        key={preset}
                        type="button"
                        disabled={takenByOther}
                        className={'replace-preset' + (picked ? ' is-picked' : '')}
                        onClick={() => { setReplaceValue(formatSiteAddress(preset)); setReplaceError('') }}
                        title={takenByOther ? 'Уже используется в другом слоте' : `Выбрать ${formatSiteAddress(preset)}`}
                      >
                        <span className="replace-preset-dot" aria-hidden="true" />
                        {formatSiteAddress(preset)}
                      </button>
                    )
                  })}
                </div>
              ) : (
                <div className="replace-empty-mirrors">Актуальные зеркала не ответили — введите адрес вручную ниже.</div>
              )}
            </div>

            <form className="replace-form" onSubmit={submitReplace}>
              <input
                ref={replaceInput}
                type="text"
                aria-label="Новый адрес"
                placeholder="Например, v5.animeon.co"
                value={replaceValue}
                onChange={event => { setReplaceValue(event.target.value); setReplaceError('') }}
              />
              <button type="submit" className="signal-primary replace-submit" disabled={replaceBusy || !replaceCandidate || Boolean(replaceDuplicate)}>
                {replaceBusy ? 'Замена…' : 'Заменить'}
              </button>
            </form>
            {(replaceError || replaceHint) && <p className="signal-replace-error" role="alert">{replaceError || replaceHint}</p>}
          </section>
        </div>
      )}

      {/* Обновлённая «История изменений» — чистый вертикальный таймлайн */}
      {showChangelog && (
        <div className="modal-backdrop" onClick={() => setShowChangelog(false)}>
          <section
            className="changelog-dialog"
            role="dialog"
            aria-modal="true"
            aria-label="История изменений"
            onClick={event => event.stopPropagation()}
          >
            <header className="changelog-head">
              <div>
                <h2>История изменений</h2>
                <p>Основные обновления AnimeOn Desktop</p>
              </div>
              <button type="button" className="changelog-close" onClick={() => setShowChangelog(false)} aria-label="Закрыть">×</button>
            </header>

            <div className="changelog-timeline">
              {CHANGELOG.map((rel, idx) => (
                <article key={rel.version} className={'changelog-entry' + (idx === 0 ? ' is-latest' : '')}>
                  <div className="changelog-rail" aria-hidden="true">
                    <span className="changelog-node" />
                  </div>
                  <div className="changelog-content">
                    <div className="changelog-meta">
                      <span className="changelog-ver">v{rel.version}</span>
                      {idx === 0 && <span className="changelog-tag">Последний</span>}
                      <time>{rel.date}</time>
                    </div>
                    <ul className="changelog-list">
                      {rel.items.map((item, i) => <li key={i}>{item}</li>)}
                    </ul>
                  </div>
                </article>
              ))}
            </div>
          </section>
        </div>
      )}
    </div>
  )
}
