/**
 * Ping pong hero: canvas drawing only (Abeed, 2026-11-26).
 *
 * Ported 1:1 from the approved preview. Nothing here changes the game state;
 * it only paints what PingPongSim says is there.
 */
import { CONFIG, type Ball, type Note, type PingPongSim, type Point } from './ping-pong-sim'

type Ctx = CanvasRenderingContext2D

/** Halo, rotating rays: the gold ball "emits light" while staying the same size as the rest. */
function drawLight(cx: Ctx, b: Ball, r: number, t: number) {
  const pulse = 0.5 + 0.5 * Math.sin(t * 0.06)
  const glow = r * 8
  const halo = cx.createRadialGradient(b.x, b.y, r * 0.5, b.x, b.y, glow)
  halo.addColorStop(0, `rgba(255,226,122,${0.5 + pulse * 0.15})`)
  halo.addColorStop(0.3, 'rgba(255,201,0,0.13)')
  halo.addColorStop(1, 'rgba(255,201,0,0)')
  cx.fillStyle = halo
  cx.beginPath()
  cx.arc(b.x, b.y, glow, 0, Math.PI * 2)
  cx.fill()

  // 8 thin rays that slowly turn and breathe at different rates.
  cx.save()
  cx.translate(b.x, b.y)
  cx.rotate(t * 0.006)
  for (let i = 0; i < 8; i++) {
    const len = r * (4.2 + 1.6 * Math.sin(t * 0.05 + i * 1.7))
    const width = 0.13
    cx.rotate(Math.PI / 4)
    const g = cx.createLinearGradient(0, 0, len, 0)
    g.addColorStop(0, 'rgba(255,236,160,0.5)')
    g.addColorStop(1, 'rgba(255,236,160,0)')
    cx.fillStyle = g
    cx.beginPath()
    cx.moveTo(r * 0.9, 0)
    cx.lineTo(len, -len * width)
    cx.lineTo(len, len * width)
    cx.closePath()
    cx.fill()
  }
  cx.restore()
}

function drawBall(cx: Ctx, b: Ball, t: number) {
  // Grow in over 40 steps when spawned (the gold ball after a pop).
  const r = b.r * Math.min(1, (t - b.born) / 40)
  if (r <= 0) return
  if (b.gold) drawLight(cx, b, r, t)

  cx.beginPath()
  cx.arc(b.x, b.y, r, 0, Math.PI * 2)
  if (b.gold) {
    const g = cx.createRadialGradient(b.x - r * 0.3, b.y - r * 0.3, r * 0.1, b.x, b.y, r)
    g.addColorStop(0, '#fffbe6')
    g.addColorStop(0.6, '#ffe066')
    g.addColorStop(1, '#ffc900')
    cx.fillStyle = g
  } else {
    cx.fillStyle = b.color
  }
  cx.fill()
  cx.lineWidth = 2
  cx.strokeStyle = b.gold ? '#7a5a00' : '#111'
  cx.stroke()

  if (!b.gold) {
    // The small shine that makes it read as a ball, not a dot.
    cx.beginPath()
    cx.arc(b.x - r * 0.35, b.y - r * 0.35, r * 0.3, 0, Math.PI * 2)
    cx.fillStyle = 'rgba(255,255,255,.75)'
    cx.fill()
  }
}

/** Red dimpled rubber, flared wooden handle, soft shadow; drawn at CONFIG.racketScale. */
function drawRacket(cx: Ctx, p: Point) {
  cx.save()
  cx.translate(p.x, p.y)
  cx.rotate(-0.45) // tilted like it's held in a right hand
  cx.scale(CONFIG.racketScale, CONFIG.racketScale)

  cx.fillStyle = 'rgba(0,0,0,.35)'
  cx.beginPath()
  cx.ellipse(2.5, 3, 12, 14, 0, 0, Math.PI * 2)
  cx.fill()

  const wood = cx.createLinearGradient(-4, 0, 4, 0)
  wood.addColorStop(0, '#d99a4e')
  wood.addColorStop(0.5, '#f7c77a')
  wood.addColorStop(1, '#d18e40')
  cx.fillStyle = wood
  cx.beginPath()
  cx.moveTo(-6.5, 9)
  cx.quadraticCurveTo(-3, 12, -3.2, 16)
  cx.lineTo(-3.6, 29)
  cx.quadraticCurveTo(0, 31, 3.6, 29)
  cx.lineTo(3.2, 16)
  cx.quadraticCurveTo(3, 12, 6.5, 9)
  cx.closePath()
  cx.fill()
  cx.strokeStyle = 'rgba(120,70,20,.6)'
  cx.lineWidth = 1
  cx.stroke()
  cx.beginPath()
  cx.moveTo(-1.2, 15)
  cx.lineTo(-1.4, 28)
  cx.strokeStyle = 'rgba(255,255,255,.35)'
  cx.stroke()

  const rubber = cx.createRadialGradient(-4, -5, 2, 0, 0, 15)
  rubber.addColorStop(0, '#f0403a')
  rubber.addColorStop(0.7, '#d4211c')
  rubber.addColorStop(1, '#a8140f')
  cx.fillStyle = rubber
  cx.beginPath()
  cx.ellipse(0, 0, 12, 14, 0, 0, Math.PI * 2)
  cx.fill()
  cx.strokeStyle = '#5c0a07'
  cx.lineWidth = 1.6
  cx.stroke()

  // Dimples: a staggered dot grid clipped to the rubber.
  cx.save()
  cx.beginPath()
  cx.ellipse(0, 0, 11, 13, 0, 0, Math.PI * 2)
  cx.clip()
  cx.fillStyle = 'rgba(0,0,0,.12)'
  for (let y = -13; y < 14; y += 2.4) {
    for (let x = -11 + (((y + 13) / 2.4) % 2) * 1.2; x < 12; x += 2.4) {
      cx.beginPath()
      cx.arc(x, y, 0.5, 0, Math.PI * 2)
      cx.fill()
    }
  }
  cx.restore()

  cx.beginPath()
  cx.ellipse(-4, -6, 3.5, 5, -0.5, 0, Math.PI * 2)
  cx.fillStyle = 'rgba(255,255,255,.18)'
  cx.fill()
  cx.restore()
}

function drawNote(cx: Ctx, n: Note, font: string) {
  const age = CONFIG.noteLife - n.life
  const alpha = Math.min(1, age / 10, n.life / 40) // quick fade in, slower fade out
  const scale = age < 10 ? 0.85 + age * 0.015 : 1 // small pop as it appears
  cx.save()
  cx.globalAlpha = alpha
  cx.translate(n.x + n.w / 2, n.y + n.h / 2)
  cx.rotate(n.rot)
  cx.scale(scale, scale)
  cx.beginPath()
  cx.roundRect(-n.w / 2, -n.h / 2, n.w, n.h, 5)
  cx.fillStyle = '#ffc900'
  cx.fill()
  cx.lineWidth = 2
  cx.strokeStyle = '#111'
  cx.stroke()
  cx.fillStyle = '#111'
  cx.font = font
  cx.textAlign = 'center'
  cx.textBaseline = 'middle'
  cx.fillText(n.text, 0, 1)
  cx.restore()
}

/** Paint one frame. `showRacket` is false for touch (a finger needs no cursor). */
export function drawFrame(cx: Ctx, sim: PingPongSim, font: string, showRacket: boolean) {
  cx.clearRect(0, 0, sim.width, sim.height)
  for (const b of sim.balls) drawBall(cx, b, sim.t)
  for (const p of sim.sparks) {
    cx.globalAlpha = p.life / CONFIG.sparkLife
    cx.beginPath()
    cx.arc(p.x, p.y, p.small ? 1.4 : 2.5, 0, Math.PI * 2)
    cx.fillStyle = p.color
    cx.fill()
  }
  cx.globalAlpha = 1
  for (const n of sim.notes) drawNote(cx, n, font)
  if (showRacket && sim.pointer) drawRacket(cx, sim.pointer)
}
