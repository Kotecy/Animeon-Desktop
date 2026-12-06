import { useEffect, useRef } from 'react'

// Живой зимний снегопад (в духе Antigravity):
// - Сплошной цельный сугроб поверх всех открытых вкладок (от первой до последней без разрывов).
// - Живые сугробы на Hero-баре и всех модалках с волнистым потолком (никогда не «плашмя»).
// - Тонкий процедурный иней (ультра-тонкие ледяные нити + морозная пыльца с экспоненциальным
//   затуханием от края, без жёсткого круглого клипа), плавно и незаметно проступающий по мере
//   нарастания сугроба.
const MODAL_OR_HERO_SELECTOR = '.settings-hero, .upd-card, .replace-dialog, .changelog-dialog, .signal-palette, .secret-guide'
const FROST_SELECTOR = '.settings-hero, .upd-card, .replace-dialog, .changelog-dialog, .signal-palette, .secret-guide'
const BIN_PX = 3
const MAX_PILE_PX = 7.2
const SETTLE_DELAY_MS = 260

// Ультра-тонкий реалистичный иней для правого-нижнего угла (уникальный seed для каждого угла)
function createFrostCornerTexture(seed, w = 160, h = 96) {
  const off = document.createElement('canvas')
  off.width = w
  off.height = h
  const c = off.getContext('2d')
  if (!c) return null

  let s = (Math.abs(Math.floor(seed)) % 2147483646) + 1
  const rand = () => {
    s = (s * 16807) % 2147483647
    return (s - 1) / 2147483646
  }

  // Едва уловимое ледяное свечение у самого края
  const haze = c.createRadialGradient(w, h, 2, w, h, w * 0.85)
  haze.addColorStop(0, 'rgba(225,238,255,0.14)')
  haze.addColorStop(0.35, 'rgba(210,228,255,0.06)')
  haze.addColorStop(0.75, 'rgba(200,220,255,0.015)')
  haze.addColorStop(1, 'rgba(200,220,255,0)')
  c.fillStyle = haze
  c.fillRect(0, 0, w, h)

  // Тончайшие паутинки-иголочки инея (0.35–0.55px)
  const drawNeedle = (x, y, angle, len, depth, alpha) => {
    if (depth <= 0 || len < 3) return
    const x2 = x + Math.cos(angle) * len
    const y2 = y + Math.sin(angle) * len

    const grad = c.createLinearGradient(x, y, x2, y2)
    grad.addColorStop(0, `rgba(235,244,255,${alpha.toFixed(3)})`)
    grad.addColorStop(1, `rgba(220,235,255,${(alpha * 0.12).toFixed(3)})`)
    c.beginPath()
    c.moveTo(x, y)
    c.lineTo(x2, y2)
    c.strokeStyle = grad
    c.lineWidth = depth === 3 ? 0.55 : depth === 2 ? 0.42 : 0.32
    c.lineCap = 'round'
    c.stroke()

    const count = depth >= 2 ? 3 : 2
    for (let i = 1; i <= count; i++) {
      const t = 0.25 + (i / (count + 0.5)) * 0.65
      const bx = x + (x2 - x) * t
      const by = y + (y2 - y) * t
      const spread = 0.36 + rand() * 0.42
      const side = (i + Math.floor(rand() * 2)) % 2 === 0 ? 1 : -1
      drawNeedle(bx, by, angle + side * spread, len * (0.4 + rand() * 0.22), depth - 1, alpha * 0.68)
    }
  }

  const rays = 10 + Math.floor(rand() * 5)
  for (let i = 0; i < rays; i++) {
    const onRight = i % 2 === 0
    const offset = rand() * (onRight ? h * 0.85 : w * 0.72)
    const rx = onRight ? w : w - offset
    const ry = onRight ? h - offset : h
    const angle = onRight
      ? -Math.PI * (0.68 + rand() * 0.28)
      : -Math.PI * (0.52 + rand() * 0.32)
    const len = 18 + rand() * 52
    const edgeFactor = 1 - offset / (onRight ? h : w)
    drawNeedle(rx, ry, angle, len, rand() > 0.4 ? 3 : 2, (0.1 + edgeFactor * 0.2) * (0.75 + rand() * 0.4))
  }

  // Мельчайшая ледяная пыльца/изморозь (420 микро-кристалликов с плавным спадом)
  for (let i = 0; i < 420; i++) {
    const u = Math.pow(rand(), 2.1)
    const v = Math.pow(rand(), 1.9)
    const px = w - u * w
    const py = h - v * h
    const dist = Math.hypot((w - px) / w, (h - py) / h)
    if (dist > 0.96) continue
    const falloff = Math.pow(1 - dist, 1.5)
    const alpha = falloff * (0.08 + rand() * 0.34)
    const r = 0.35 + rand() * 0.72
    c.beginPath()
    c.arc(px, py, r, 0, Math.PI * 2)
    c.fillStyle = `rgba(240,247,255,${alpha.toFixed(3)})`
    c.fill()
  }

  return off
}

function buildCapProfile(bins) {
  const cap = new Float32Array(bins)
  const p1 = Math.random() * Math.PI * 2
  const p2 = Math.random() * Math.PI * 2
  const p3 = Math.random() * Math.PI * 2
  for (let i = 0; i < bins; i++) {
    const t = bins > 1 ? i / (bins - 1) : 0.5
    const edgeFade = Math.min(1, Math.min(i + 1, bins - i) / 5)
    const dome = 0.72 + 0.28 * Math.sin(t * Math.PI)
    const waves =
      0.56 +
      0.21 * Math.sin(t * Math.PI * 6 + p1) +
      0.14 * Math.sin(t * Math.PI * 13 + p2) +
      0.09 * Math.sin(t * Math.PI * 23 + p3)
    cap[i] = Math.max(1.2, Math.min(MAX_PILE_PX, MAX_PILE_PX * dome * waves * edgeFade))
  }
  return cap
}

export default function FestiveOverlay({ enabled = true }) {
  const canvasRef = useRef(null)

  useEffect(() => {
    if (!enabled || typeof window === 'undefined') return undefined
    const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches
    if (reduced) return undefined

    const canvas = canvasRef.current
    if (!canvas) return undefined
    const ctx = canvas.getContext('2d')
    if (!ctx) return undefined

    let width = 0
    let height = 0
    const flakes = []
    const shelfStates = new WeakMap()
    const frostTextures = new WeakMap()
    // Единое состояние сугроба для всей полосы вкладок
    let tabStripState = null
    let activeShelves = []
    let activeFrostEls = []

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2)
      width = window.innerWidth
      height = window.innerHeight
      canvas.width = Math.max(1, Math.floor(width * dpr))
      canvas.height = Math.max(1, Math.floor(height * dpr))
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    }
    resize()

    const count = 90
    const resetFlake = (f, randomY = false) => {
      const depth = Math.random()
      f.x = Math.random() * width
      f.y = randomY ? Math.random() * height : -4 - Math.random() * 16
      f.r = 0.8 + depth * 1.45
      f.vy = 0.48 + depth * 0.88
      f.vx = (Math.random() - 0.5) * 0.24
      f.phase = Math.random() * Math.PI * 2
      f.alpha = 0.24 + depth * 0.6
    }
    for (let i = 0; i < count; i++) {
      const f = {}
      resetFlake(f, true)
      flakes.push(f)
    }

    const isAnimatedModal = (el) =>
      el.classList.contains('upd-card') ||
      el.classList.contains('signal-palette') ||
      el.classList.contains('replace-dialog') ||
      el.classList.contains('changelog-dialog') ||
      el.classList.contains('secret-guide')

    const scanElements = () => {
      const now = performance.now()
      const list = []
      const nodes = document.querySelectorAll(MODAL_OR_HERO_SELECTOR)
      for (const el of nodes) {
        const rect = el.getBoundingClientRect()
        if (rect.width < 32 || rect.height < 20 || rect.top < 2 || rect.top > height) continue
        const inset = 14
        const span = Math.max(12, rect.width - inset * 2)
        const bins = Math.max(6, Math.floor(span / BIN_PX))
        let state = shelfStates.get(el)
        if (!state || state.arr.length !== bins) {
          const cap = buildCapProfile(bins)
          const arr = new Float32Array(bins)
          const bornAt = state ? state.bornAt : now
          if (!isAnimatedModal(el) && !state) {
            for (let i = 0; i < bins; i++) arr[i] = cap[i] * 0.16
          }
          state = { arr, cap, bornAt, progress: 0, visualFrost: 0 }
          shelfStates.set(el, state)
        }
        list.push({ el, inset, bins, state })
      }
      activeShelves = list

      const frostNodes = document.querySelectorAll(FROST_SELECTOR)
      const frostList = []
      for (const el of frostNodes) {
        if (!frostTextures.has(el)) {
          frostTextures.set(el, {
            rightTex: createFrostCornerTexture(Math.random() * 1e9, 160, 96),
            leftTex: createFrostCornerTexture(Math.random() * 1e9, 140, 86)
          })
        }
        frostList.push(el)
      }
      activeFrostEls = frostList
    }
    scanElements()

    let scanQueued = false
    const scheduleScan = () => {
      if (scanQueued) return
      scanQueued = true
      window.requestAnimationFrame(() => {
        scanQueued = false
        scanElements()
      })
    }

    const mo = new MutationObserver(scheduleScan)
    mo.observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['open', 'class'] })
    window.addEventListener('scroll', scheduleScan, true)

    const computeProgress = (state) => {
      const { arr, cap } = state
      let sumRatio = 0
      let valid = 0
      for (let i = 0; i < arr.length; i++) {
        if (cap[i] > 0.5) {
          sumRatio += Math.min(1, arr[i] / cap[i])
          valid++
        }
      }
      state.progress = valid ? sumRatio / valid : 0
    }

    const deposit = (state, bins, left, x, amount) => {
      const { arr, cap } = state
      const center = Math.floor((x - left) / BIN_PX)
      if (center < 0 || center >= bins) return
      const kernel = [0.22, 0.55, 1.0, 0.55, 0.22]
      for (let k = -2; k <= 2; k++) {
        const idx = center + k
        if (idx < 0 || idx >= bins) continue
        arr[idx] = Math.min(cap[idx], arr[idx] + amount * kernel[k + 2])
      }
      for (let i = 1; i < bins - 1; i++) {
        const avg = (arr[i - 1] + arr[i] * 2 + arr[i + 1]) * 0.25
        arr[i] = Math.min(cap[i], arr[i] * 0.86 + avg * 0.14)
      }
      computeProgress(state)
    }

    const drawPile = (arr, bins, left, right, top) => {
      let hasSnow = false
      for (let i = 0; i < bins; i++) {
        if (arr[i] > 0.2) { hasSnow = true; break }
      }
      if (!hasSnow) return

      const step = (right - left) / Math.max(1, bins - 1)
      ctx.beginPath()
      ctx.moveTo(left, top + 0.5)
      for (let i = 0; i < bins; i++) {
        const px = left + i * step
        const py = top - arr[i]
        if (i === 0) {
          ctx.lineTo(px, py)
        } else {
          const prevX = left + (i - 1) * step
          const prevY = top - arr[i - 1]
          ctx.quadraticCurveTo(prevX, prevY, (prevX + px) * 0.5, (prevY + py) * 0.5)
        }
      }
      ctx.lineTo(right, top + 0.5)
      ctx.closePath()

      const grad = ctx.createLinearGradient(0, top - MAX_PILE_PX, 0, top + 1)
      grad.addColorStop(0, 'rgba(255,255,255,0.96)')
      grad.addColorStop(0.7, 'rgba(229,238,252,0.92)')
      grad.addColorStop(1, 'rgba(198,214,238,0.75)')
      ctx.fillStyle = grad
      ctx.fill()
    }

    const drawFrostForEl = (el, now) => {
      if (!el.isConnected) return
      const state = shelfStates.get(el)
      if (!state) return
      if (isAnimatedModal(el) && now - state.bornAt < SETTLE_DELAY_MS) return

      // Сверхплавное сглаживание (lerp), чтобы иней проступал незаметно и органично
      const target = Math.min(1, state.progress || 0)
      state.visualFrost += (target - state.visualFrost) * 0.025
      if (state.visualFrost < 0.015) return

      const texPair = frostTextures.get(el)
      if (!texPair?.rightTex || !texPair?.leftTex) return

      const rect = el.getBoundingClientRect()
      if (rect.width < 120 || rect.height < 56 || rect.bottom < 0 || rect.top > height) return
      const radius = parseFloat(window.getComputedStyle(el).borderRadius) || 14

      const fwR = Math.min(texPair.rightTex.width, rect.width * 0.44)
      const fhR = Math.min(texPair.rightTex.height, rect.height * 0.74)
      const fwL = Math.min(texPair.leftTex.width, rect.width * 0.36)
      const fhL = Math.min(texPair.leftTex.height, rect.height * 0.64)

      ctx.save()
      ctx.beginPath()
      ctx.roundRect(rect.left + 1, rect.top + 1, rect.width - 2, rect.height - 2, Math.max(0, radius - 1))
      ctx.clip()

      // Правый нижний угол (плавное проступание без жёсткой границы)
      ctx.globalAlpha = state.visualFrost * 0.92
      ctx.drawImage(texPair.rightTex, rect.right - fwR, rect.bottom - fhR, fwR, fhR)

      // Левый нижний угол (зеркально и чуть мягче)
      ctx.globalAlpha = state.visualFrost * 0.68
      ctx.translate(rect.left + fwL, rect.bottom - fhL)
      ctx.scale(-1, 1)
      ctx.drawImage(texPair.leftTex, 0, 0, fwL, fhL)
      ctx.restore()
    }

    const getUnifiedTabStripShelf = () => {
      const tablist = document.querySelector('.signal-tablist')
      if (!tablist) return null
      const tabs = tablist.querySelectorAll('.signal-tab')
      if (!tabs.length) return null
      const listRect = tablist.getBoundingClientRect()
      const firstRect = tabs[0].getBoundingClientRect()
      const lastRect = tabs[tabs.length - 1].getBoundingClientRect()
      const left = Math.max(listRect.left + 4, firstRect.left + 5)
      const right = Math.min(listRect.right - 4, lastRect.right - 5)
      const top = firstRect.top
      const span = right - left
      if (span < 24 || top < 2) return null

      const bins = Math.max(8, Math.floor(span / BIN_PX))
      if (!tabStripState || Math.abs(tabStripState.arr.length - bins) > 3) {
        const cap = buildCapProfile(bins)
        const arr = new Float32Array(bins)
        // Сохраняем накопленный снег при добавлении/удалении вкладки
        if (tabStripState) {
          const old = tabStripState.arr
          for (let i = 0; i < bins; i++) {
            const oldIdx = Math.min(old.length - 1, Math.floor((i / bins) * old.length))
            arr[i] = Math.min(cap[i], old[oldIdx])
          }
        } else {
          for (let i = 0; i < bins; i++) arr[i] = cap[i] * 0.2
        }
        tabStripState = { arr, cap, progress: 0 }
      }
      return { state: tabStripState, bins: tabStripState.arr.length, left, right, top }
    }

    let rafId = 0
    let lastFrame = 0
    let lastScan = 0

    const draw = (ts) => {
      rafId = window.requestAnimationFrame(draw)
      if (document.hidden || ts - lastFrame < 32) return
      lastFrame = ts
      if (ts - lastScan > 450) {
        lastScan = ts
        scanElements()
      }

      ctx.clearRect(0, 0, width, height)

      // Если открыта модалка/палитра поверх затемнения, фоновый снег и иней (Hero, вкладки) не рисуем,
      // чтобы они не просвечивали сквозь открытое окно.
      const hasOpenModal = activeShelves.some(s => s.el.isConnected && isAnimatedModal(s.el))

      // 1. Тонкий процедурный иней, незаметно проступающий от сугроба
      for (const el of activeFrostEls) {
        if (hasOpenModal && !isAnimatedModal(el)) continue
        drawFrostForEl(el, ts)
      }

      // 2. Единый цельный сугроб поверх всей полосы вкладок
      const liveShelves = []
      if (!hasOpenModal) {
        const unifiedTabs = getUnifiedTabStripShelf()
        if (unifiedTabs) {
          liveShelves.push(unifiedTabs)
          drawPile(unifiedTabs.state.arr, unifiedTabs.bins, unifiedTabs.left, unifiedTabs.right, unifiedTabs.top)
        }
      }

      // 3. Сугробы на Hero-баре и открытых модалках
      for (const shelf of activeShelves) {
        const { el, inset, state } = shelf
        if (!el.isConnected) continue
        if (hasOpenModal && !isAnimatedModal(el)) continue
        if (isAnimatedModal(el) && ts - state.bornAt < SETTLE_DELAY_MS) continue
        const rect = el.getBoundingClientRect()
        if (rect.width < 32 || rect.height < 20 || rect.top < 2 || rect.top > height) continue
        const left = rect.left + inset
        const right = rect.right - inset
        const item = { state, bins: shelf.bins, left, right, top: rect.top }
        liveShelves.push(item)
        if (isAnimatedModal(el) && state.progress < 0.85) {
          const idx = Math.floor(Math.random() * shelf.bins)
          deposit(state, shelf.bins, left, left + idx * BIN_PX, 0.28)
        }
        drawPile(state.arr, shelf.bins, left, right, rect.top)
      }

      // 4. Падающие снежинки
      for (const f of flakes) {
        f.phase += 0.013
        const prevY = f.y
        f.y += f.vy
        f.x += f.vx + Math.sin(f.phase) * 0.2

        let landed = false
        for (const item of liveShelves) {
          if (f.x >= item.left && f.x <= item.right) {
            const idx = Math.min(item.bins - 1, Math.max(0, Math.floor((f.x - item.left) / BIN_PX)))
            const surfaceY = item.top - item.state.arr[idx]
            if (prevY <= surfaceY + 2 && f.y >= surfaceY) {
              deposit(item.state, item.bins, item.left, f.x, 0.95 + f.r * 0.65)
              landed = true
              break
            }
          }
        }

        if (landed || f.y > height + 6) {
          resetFlake(f, false)
          continue
        }
        if (f.x < -8) f.x = width + 8
        if (f.x > width + 8) f.x = -8

        ctx.beginPath()
        ctx.arc(f.x, f.y, f.r, 0, Math.PI * 2)
        ctx.fillStyle = `rgba(242,246,255,${f.alpha.toFixed(2)})`
        ctx.fill()
      }
    }

    window.addEventListener('resize', resize)
    rafId = window.requestAnimationFrame(draw)
    return () => {
      mo.disconnect()
      window.removeEventListener('scroll', scheduleScan, true)
      window.removeEventListener('resize', resize)
      window.cancelAnimationFrame(rafId)
    }
  }, [enabled])

  if (!enabled) return null

  return (
    <div className="festive-layer" aria-hidden="true">
      <canvas ref={canvasRef} className="festive-snow" />
    </div>
  )
}
