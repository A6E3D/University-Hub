import { useEffect, useRef, type RefObject } from 'react'
import { drawFrame } from './ping-pong-draw'
import { CONFIG, PingPongSim, type Rect } from './ping-pong-sim'

/**
 * The ping pong layer of the landing hero (Abeed, 2026-11-26).
 *
 * How it fits on the page:
 * - The canvas sits ON TOP of the hero with pointer-events: none. The
 *   pointer is tracked on the whole stage instead, so the headline and
 *   buttons underneath still get clicks, and the racket can be drawn over
 *   everything. (In the preview the canvas was underneath, which hid the
 *   racket behind the text.)
 * - Anything in the stage marked `data-ball-obstacle` is a wall the balls
 *   bounce off and notes never cover. The attribute value is extra padding
 *   in px (e.g. the headline gets 8 so balls don't graze the letters).
 *   Rects are measured from the real DOM, re-measured with a ResizeObserver
 *   and once the web fonts finish loading (Anton is much narrower than the
 *   fallback font, so the headline box shrinks).
 * - Over the nav, a link or a button the racket is hidden and the normal pointer shows,
 *   so it's obvious what is clickable.
 *
 * Accessibility: the parent owns the pause button (WCAG 2.2.2) and starts
 * paused for prefers-reduced-motion. Each popped message is also written to
 * an aria-live region. The loop fully stops while the hero is off screen or
 * the tab is hidden, so scrolling to About or switching tabs costs nothing.
 *
 * No npm packages: plain canvas + requestAnimationFrame.
 */

/** 60 physics steps per second, whatever the screen's refresh rate. */
const STEP_MS = 1000 / 60
/** After a long gap (debugger, slow device) catch up at most this much, instead of fast-forwarding. */
const MAX_CATCH_UP_MS = 100

/** Pin colours, read from the theme tokens so the balls always match the map pins. */
const BALL_TOKENS: [string, string][] = [
  ['--brand-mint', '#8be3b5'],
  ['--brand-pink', '#ff90e8'],
  ['--brand-orange', '#ff7a1a'],
  ['--brand-yellow', '#ffc900'],
  ['--brand-lavender', '#c9ccff'],
]

export function PingPongCanvas({ stageRef, paused }: { stageRef: RefObject<HTMLElement | null>; paused: boolean }) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const liveRef = useRef<HTMLDivElement>(null)
  // The loop reads `paused` through a ref so toggling it doesn't restart the effect (and reset the balls).
  const pausedRef = useRef(paused)
  useEffect(() => {
    pausedRef.current = paused
  }, [paused])

  useEffect(() => {
    const stage = stageRef.current
    const canvas = canvasRef.current
    const ctx = canvas?.getContext('2d')
    if (!stage || !canvas || !ctx) return

    const rootStyle = getComputedStyle(document.documentElement)
    const colors = BALL_TOKENS.map(([token, fallback]) => rootStyle.getPropertyValue(token).trim() || fallback)
    let font = `500 12px ${getComputedStyle(stage).fontFamily}`

    const sim = new PingPongSim(
      colors,
      (text) => {
        ctx.font = font
        return ctx.measureText(text).width
      },
      (text) => {
        if (liveRef.current) liveRef.current.textContent = text
      },
    )
    let showRacket = true

    const obstacleEls = () => Array.from(stage.querySelectorAll<HTMLElement>('[data-ball-obstacle]'))

    function layout() {
      if (!stage || !canvas || !ctx) return
      const dpr = window.devicePixelRatio || 1
      const width = stage.clientWidth
      const height = stage.clientHeight
      canvas.width = Math.round(width * dpr)
      canvas.height = Math.round(height * dpr)
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
      const s = stage.getBoundingClientRect()
      const obstacles: Rect[] = obstacleEls().map((el) => {
        const pad = Number(el.dataset.ballObstacle) || 2
        const r = el.getBoundingClientRect()
        return { x: r.left - s.left - pad, y: r.top - s.top - pad, w: r.width + 2 * pad, h: r.height + 2 * pad }
      })
      font = `500 12px ${getComputedStyle(stage).fontFamily}`
      sim.resize(width, height, obstacles)
    }

    layout()
    sim.seed(stage.clientWidth < 640 ? CONFIG.phoneCount : CONFIG.count)

    const resizeObserver = new ResizeObserver(layout)
    resizeObserver.observe(stage)
    obstacleEls().forEach((el) => resizeObserver.observe(el))
    let disposed = false
    void document.fonts?.ready.then(() => {
      if (!disposed) layout()
    })

    // ---- Pointer -----------------------------------------------------------
    const local = (e: PointerEvent) => {
      const s = stage.getBoundingClientRect()
      return { x: e.clientX - s.left, y: e.clientY - s.top }
    }
    // The whole nav counts, not only its links: the approved design shows a normal pointer there.
    const overControl = (e: PointerEvent) => e.target instanceof Element && !!e.target.closest('a, button, nav')

    const onMove = (e: PointerEvent) => {
      // A moving finger is scrolling the page, not swinging a racket.
      if (e.pointerType === 'touch') return
      if (overControl(e)) {
        sim.pointer = null
        return
      }
      const p = local(e)
      if (sim.pointer) {
        sim.swing.x = p.x - sim.pointer.x
        sim.swing.y = p.y - sim.pointer.y
      }
      sim.pointer = p
      sim.hitRadius = CONFIG.hitRadius
      showRacket = true
    }
    const onDown = (e: PointerEvent) => {
      if (overControl(e)) return
      const touch = e.pointerType === 'touch'
      // Touch: a tap is a hit at that spot, with a bigger hit area for fingers.
      sim.hitRadius = touch ? CONFIG.touchHitRadius : CONFIG.hitRadius
      showRacket = !touch
      if (touch) sim.swing = { x: 0, y: 0 }
      sim.pointer = local(e)
    }
    const onUp = (e: PointerEvent) => {
      if (e.pointerType === 'touch') sim.pointer = null
    }
    const onLeave = () => {
      sim.pointer = null
    }
    stage.addEventListener('pointermove', onMove)
    stage.addEventListener('pointerdown', onDown)
    stage.addEventListener('pointerup', onUp)
    stage.addEventListener('pointercancel', onUp)
    stage.addEventListener('pointerleave', onLeave)

    // ---- Loop: fixed 60 Hz steps, stopped when nobody can see it ----------
    let raf = 0
    let last = 0
    let pending = 0
    let onScreen = true
    const canRun = () => onScreen && document.visibilityState === 'visible'

    const frame = (now: number) => {
      raf = 0
      if (!canRun()) return
      pending += Math.min(now - last, MAX_CATCH_UP_MS)
      last = now
      while (pending >= STEP_MS) {
        if (!pausedRef.current) sim.step()
        pending -= STEP_MS
      }
      // Still drawn while paused, so the racket keeps following the mouse.
      drawFrame(ctx, sim, font, showRacket)
      raf = requestAnimationFrame(frame)
    }
    const start = () => {
      if (raf || !canRun()) return
      last = performance.now()
      pending = 0
      raf = requestAnimationFrame(frame)
    }

    const visibility = new IntersectionObserver(([entry]) => {
      onScreen = entry.isIntersecting
      start() // frame() stops itself when it can't run
    })
    visibility.observe(stage)
    document.addEventListener('visibilitychange', start)
    start()

    return () => {
      disposed = true
      cancelAnimationFrame(raf)
      resizeObserver.disconnect()
      visibility.disconnect()
      document.removeEventListener('visibilitychange', start)
      stage.removeEventListener('pointermove', onMove)
      stage.removeEventListener('pointerdown', onDown)
      stage.removeEventListener('pointerup', onUp)
      stage.removeEventListener('pointercancel', onUp)
      stage.removeEventListener('pointerleave', onLeave)
    }
  }, [stageRef])

  return (
    <>
      <canvas ref={canvasRef} aria-hidden="true" className="pointer-events-none absolute inset-0 z-20 size-full" />
      {/* The popped messages, for screen readers (the canvas itself is invisible to them). */}
      <div ref={liveRef} className="sr-only" aria-live="polite" />
    </>
  )
}
