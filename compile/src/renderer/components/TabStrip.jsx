import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import MoscowClock from './MoscowClock'
import iconUrl from '../icon.png'
import { getTabOrder, moveTab, sameTabOrder } from '../../shared/tabOrder'
import { DEFAULT_BASE_URL } from '../../shared/siteHosts'

const useIsomorphicLayoutEffect = typeof window !== 'undefined' ? useLayoutEffect : useEffect

function TabAudio({ tab }) {
  const visible = Boolean(tab.audible)
  return <span className={'tab-audio-slot' + (visible ? ' visible' : '')} aria-hidden={!visible}>
    <button className="tab-audio" tabIndex={visible ? 0 : -1} aria-label={tab.muted ? 'Включить звук вкладки' : 'Отключить звук вкладки'} title={tab.muted ? 'Звук отключён' : 'Вкладка воспроизводит звук'} onClick={event => { event.stopPropagation(); window.api?.tabsToggleMuted(tab.id) }}>
      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M3 9v6h4l5 4V5L7 9H3Z"/>{tab.muted ? <path d="m16 9 5 6m0-6-5 6"/> : <><path d="M16 9a5 5 0 0 1 0 6"/><path d="M19 6a9 9 0 0 1 0 12"/></>}</svg>
    </button>
  </span>
}

function TabFavicon({ tab, className = '', fallbackIcon = iconUrl }) {
  const [errored, setErrored] = useState(false)
  useEffect(() => { setErrored(false) }, [tab.favicon, tab.url])
  const fallback = (() => { try { return `https://${new URL(tab.url || '').hostname}/favicon.ico` } catch { return '' } })()
  const src = (!errored && tab.favicon) || (!errored && fallback) || fallbackIcon || iconUrl
  return <img className={'tab-favicon ' + className} src={src} alt="" aria-hidden="true" onError={() => setErrored(true)} />
}

export default function TabStrip({ tabs = [], order = [], activeId, onReorder, onSwitch, baseUrl, appIconUrl }) {
  const listRef = useRef(null)
  const addressRef = useRef(null)
  const dragRef = useRef(null)
  const suppressClick = useRef(false)
  const positions = useRef(new Map())
  const [dragOrder, setDragOrder] = useState(null)
  const [dragId, setDragId] = useState(null)
  const [editing, setEditing] = useState(false)
  const [address, setAddress] = useState('')
  const [error, setError] = useState('')
  const [scroll, setScroll] = useState({ before: false, after: false })
  const [navState, setNavState] = useState({ canGoBack: false, canGoForward: false })
  const activeTab = tabs.find(tab => tab.id === activeId)
  const savedOrder = getTabOrder(tabs, order)
  const tabLayout = JSON.stringify(savedOrder.map(id => [id, Boolean(tabs.find(tab => tab.id === id)?.pinned)]))
  const preview = dragRef.current?.layout === tabLayout ? dragOrder : null
  const display = (preview || savedOrder).map(id => tabs.find(tab => tab.id === id))
  const url = activeTab?.url || baseUrl || DEFAULT_BASE_URL
  const visibleAddress = url.replace(/^https:\/\//i, '')
  let domain = 'AnimeOn'
  try { domain = new URL(url).hostname } catch {}
  useEffect(() => { setAddress(visibleAddress); setEditing(false); setError('') }, [visibleAddress, activeId])
  useEffect(() => {
    if (!editing) return
    const cancel = () => { setEditing(false); setAddress(visibleAddress); setError('') }
    const outside = event => { if (!addressRef.current?.querySelector('form')?.contains(event.target)) cancel() }
    document.addEventListener('pointerdown', outside, true)
    window.addEventListener('blur', cancel)
    const unsubscribe = window.api?.onSiteFocused?.(cancel)
    return () => { document.removeEventListener('pointerdown', outside, true); window.removeEventListener('blur', cancel); unsubscribe?.() }
  }, [editing, url])
  useIsomorphicLayoutEffect(() => {
    if (!positions.current.size) return
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    listRef.current.querySelectorAll('[data-tab-id]').forEach(element => {
      const previous = positions.current.get(element.dataset.tabId)
      element.getAnimations().forEach(animation => animation.cancel())
      if (previous == null || reduce) return
      const delta = previous - element.getBoundingClientRect().left
      if (Math.abs(delta) > 1) element.animate([{ transform: `translateX(${delta}px)` }, { transform: 'translateX(0)' }], { duration: 180, easing: 'cubic-bezier(.2,.8,.2,1)' })
    })
    positions.current.clear()
  }, [dragOrder])
  useIsomorphicLayoutEffect(() => {
    if (dragRef.current && dragRef.current.layout !== tabLayout) finishDrag(false)
  }, [tabLayout])
  const updateScroll = () => { const el = listRef.current; if (el) setScroll({ before: el.scrollLeft > 2, after: el.scrollLeft < el.scrollWidth - el.clientWidth - 2 }) }
  useEffect(() => {
    const el = listRef.current
    const wheel = event => { if (Math.abs(event.deltaY) > Math.abs(event.deltaX)) { event.preventDefault(); el.scrollLeft += event.deltaY } }
    el.addEventListener('wheel', wheel, { passive: false })
    const observer = new ResizeObserver(updateScroll); observer.observe(el)
    return () => { el.removeEventListener('wheel', wheel); observer.disconnect() }
  }, [])
  useEffect(updateScroll, [tabs, editing])
  useEffect(() => window.api?.onTabMenuAction?.((id, action) => {
    if (action === 'pin') window.api?.tabsTogglePinned(id)
    if (action === 'mute') window.api?.tabsToggleMuted(id)
    if (action === 'reload') window.api?.tabsReloadActive()
  }), [])
  useEffect(() => {
    window.api?.tabsGetNavState?.().then((state) => {
      if (state) setNavState({ canGoBack: Boolean(state.canGoBack), canGoForward: Boolean(state.canGoForward) })
    }).catch(() => {})
    const unsub = window.api?.onTabsNavState?.((state) => {
      setNavState({ canGoBack: Boolean(state?.canGoBack), canGoForward: Boolean(state?.canGoForward) })
    })
    return () => { unsub?.() }
  }, [activeId])
  useEffect(() => {
    const unsubPasted = window.api?.onAddressPasted?.((text) => {
      setAddress(text)
      setEditing(true)
    })
    const unsubPasteAndGo = window.api?.onAddressPasteAndGo?.((text) => {
      setAddress(text)
      setEditing(false)
      window.api?.tabsNavigate(activeId, text)
    })
    return () => { unsubPasted?.(); unsubPasteAndGo?.() }
  }, [activeId])
  const reorder = (event, id) => {
    event.preventDefault()
    const dragged = dragRef.current
    if (!dragged || dragged.id === id) return
    const from = dragged.order.indexOf(dragged.id), to = dragged.order.indexOf(id)
    const next = moveTab(tabs, dragged.order, from, to)
    if (!next) return
    const rect = event.currentTarget.getBoundingClientRect()
    if ((from < to && event.clientX < rect.left + rect.width / 2) || (from > to && event.clientX > rect.left + rect.width / 2)) return
    positions.current = new Map([...listRef.current.querySelectorAll('[data-tab-id]')].map(element => [element.dataset.tabId, element.getBoundingClientRect().left]))
    dragged.order = next
    setDragOrder(next)
  }
  const finishDrag = async (commit) => {
    const dragged = dragRef.current
    if (!dragged) return
    dragRef.current = null; setDragId(null); setDragOrder(null)
    if (!commit || dragged.layout !== tabLayout || sameTabOrder(dragged.initialOrder, dragged.order)) return
    try {
      if (await window.api?.tabsReorder(dragged.order, dragged.id, dragged.initialOrder)) onReorder(dragged.order)
    } catch {}
  }
  const startPointerDrag = (event, id) => {
    if (event.button !== 0 || event.target.closest('button')) return
    suppressClick.current = false
    dragRef.current = { id, order: savedOrder, initialOrder: savedOrder, layout: tabLayout, x: event.clientX, started: false }
  }
  const movePointerDrag = event => {
    const dragged = dragRef.current
    if (!dragged || dragged.layout !== tabLayout) return
    if (!dragged.started) {
      if (Math.abs(event.clientX - dragged.x) < 6) return
      dragged.started = true
      suppressClick.current = true
      listRef.current.setPointerCapture(event.pointerId)
      setDragId(dragged.id)
      setDragOrder(dragged.order)
    }
    event.preventDefault()
    const list = listRef.current, bounds = list.getBoundingClientRect()
    if (event.clientX < bounds.left + 30) list.scrollLeft -= 14
    if (event.clientX > bounds.right - 30) list.scrollLeft += 14
    const target = [...list.querySelectorAll('[data-tab-id]')].find(element => {
      const left = bounds.left + element.offsetLeft - list.scrollLeft
      return event.clientX >= left && event.clientX <= left + element.offsetWidth
    })
    if (target) reorder({ preventDefault() {}, clientX: event.clientX, currentTarget: target }, target.dataset.tabId)
  }
  const submit = async event => {
    event.preventDefault()
    try { const result = await window.api?.tabsNavigate(activeId, address); if (!result?.ok) { setError(result?.error || 'Введите адрес AnimeOn'); return } setEditing(false); setError('') }
    catch { setError('Не удалось открыть адрес') }
  }
  const copyAddress = event => {
    const fullUrl = /^https:\/\//i.test(url) ? url : `https://${url}`
    event.preventDefault()
    if (event.clipboardData) {
      event.clipboardData.setData('text/plain', fullUrl)
    }
    if (event.nativeEvent?.clipboardData) {
      event.nativeEvent.clipboardData.setData('text/plain', fullUrl)
    }
    try { navigator.clipboard?.writeText(fullUrl) } catch {}
    try { window.api?.clipboardWriteText?.(fullUrl) } catch {}
  }
  return <div className="signal-tabs">
    {scroll.before && <button className="signal-tab-scroll" aria-label="Прокрутить вкладки назад" onClick={() => listRef.current.scrollBy({ left: -220, behavior: 'smooth' })}>‹</button>}
    <div ref={listRef} onMouseDown={event => { if (event.button === 1) event.preventDefault() }} onScroll={updateScroll} onPointerMove={movePointerDrag} onPointerUp={() => finishDrag(!!dragRef.current?.started)} onPointerCancel={() => finishDrag(false)} onPointerLeave={() => { if (!dragRef.current?.started) dragRef.current = null }} onClickCapture={event => { if (suppressClick.current) { event.preventDefault(); event.stopPropagation(); suppressClick.current = false } }} className="signal-tablist">
      {display.map((tab, index) => <div key={tab.id} data-tab-id={tab.id} role="button" tabIndex={0} aria-label={tab.title || tab.url} title={tab.title || tab.url}
        onPointerDown={event => startPointerDrag(event, tab.id)} onDragStart={event => event.preventDefault()}
        onMouseDown={event => { if (event.button === 1) { event.preventDefault(); event.stopPropagation() } }}
        onClick={() => onSwitch(tab.id)} onKeyDown={event => { if (event.target !== event.currentTarget) return; if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); onSwitch(tab.id) } }}
        onContextMenu={event => { event.preventDefault(); window.api?.tabsContextMenu?.(tab.id) }}
        onAuxClick={event => { if (event.button === 1) { event.preventDefault(); event.stopPropagation(); if (!tab.pinned) window.api?.tabsClose(tab.id) } }}
        className={'signal-tab' + (activeId === tab.id ? ' active' : '') + (tab.pinned ? ' pinned' : '') + (index === display.length - 1 ? ' last' : '') + (dragId === tab.id ? ' dragging' : '')}>
        {!tab.pinned && <TabFavicon tab={tab} fallbackIcon={appIconUrl || iconUrl} />} <span className="tab-title">{tab.title || 'Новая вкладка'}</span>
        <TabAudio tab={tab} />
        {tab.pinned && <TabFavicon tab={tab} className="tab-pinned-favicon" fallbackIcon={appIconUrl || iconUrl} />}
        {!tab.pinned && <button className="tab-close" aria-label="Закрыть вкладку" onMouseDown={event => { if (event.button === 1) event.preventDefault() }} onClick={event => { event.stopPropagation(); window.api?.tabsClose(tab.id) }}><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true"><path d="m6 6 12 12M18 6 6 18" /></svg></button>}
      </div>)}
      <button className="signal-tab-add" title="Новая вкладка" aria-label="Новая вкладка" onClick={() => window.api?.tabsCreate(baseUrl || DEFAULT_BASE_URL)}><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true"><path d="M12 5v14M5 12h14" /></svg></button>
    </div>
    {scroll.after && <button className="signal-tab-scroll" aria-label="Прокрутить вкладки вперёд" onClick={() => listRef.current.scrollBy({ left: 220, behavior: 'smooth' })}>›</button>}
    <div className="signal-nav-group">
      <button
        type="button"
        className="signal-tab-nav"
        disabled={!navState.canGoBack}
        title="Назад (Alt+←)"
        aria-label="Назад"
        onClick={() => window.api?.tabsGoBack?.()}
      >
        <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M10 3.5 5.5 8 10 12.5" /></svg>
      </button>
      <button
        type="button"
        className="signal-tab-nav"
        disabled={!navState.canGoForward}
        title="Вперёд (Alt+→)"
        aria-label="Вперёд"
        onClick={() => window.api?.tabsGoForward?.()}
      >
        <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M6 3.5 10.5 8 6 12.5" /></svg>
      </button>
      <button type="button" className="signal-tab-reload" title="Обновить страницу (F5)" aria-label="Обновить страницу" onClick={() => window.api?.tabsReloadActive()}><svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M13 8a5 5 0 1 1-1.46-3.54L13 6" /><path d="M13 3v3h-3" /></svg></button>
    </div>
    <div ref={addressRef} className="signal-address">
      {editing ? <form onSubmit={submit}><input autoFocus aria-label="Адрес AnimeOn" value={address} onFocus={event => event.target.select()} onCopy={copyAddress} onContextMenu={event => { event.preventDefault(); window.api?.addressContextMenu?.(address || url) }} onChange={event => setAddress(event.target.value)} onKeyDown={event => { if (event.key === 'Escape') { setEditing(false); setError('') } }} /><button type="submit" title="Открыть">↵</button></form>
        : <button className="signal-domain" onClick={() => { setAddress(visibleAddress); setEditing(true) }} onKeyDown={event => { if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'c') { event.preventDefault(); const fullUrl = /^https:\/\//i.test(url) ? url : `https://${url}`; try { navigator.clipboard?.writeText(fullUrl) } catch {}; try { window.api?.clipboardWriteText?.(fullUrl) } catch {} } }} onContextMenu={event => { event.preventDefault(); window.api?.addressContextMenu?.(url) }} title={visibleAddress + ' · Нажмите, чтобы изменить адрес'}>{domain}</button>}
      <MoscowClock />
    </div>
    {error && (
      <div className="signal-address-error" role="alert">
        <span className="signal-address-error-icon" aria-hidden="true">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <circle cx="12" cy="12" r="10" />
            <line x1="12" y1="8" x2="12" y2="12" />
            <line x1="12" y1="16" x2="12.01" y2="16" />
          </svg>
        </span>
        <span className="signal-address-error-text">{error}</span>
        <button type="button" onClick={() => setError('')} aria-label="Закрыть" title="Закрыть">×</button>
      </div>
    )}
  </div>
}
