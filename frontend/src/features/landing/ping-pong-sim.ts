/**
 * Ping pong hero: the physics, with no React and no drawing (Abeed, 2026-11-26).
 *
 * Ported from the approved preview (uni_hub_pingpong_racket_light_notes_v2).
 * Kept separate from the canvas drawing and from React so the rules of the
 * game (speed, hits, collisions, the gold ball, where notes land) live in one
 * place and can be read without wading through canvas calls.
 *
 * All speeds are "pixels per step". The component runs exactly 60 steps a
 * second (fixed timestep), so 1.4 px/step looks the same on a 60 Hz laptop
 * and a 144 Hz monitor. The preview stepped once per frame, which would have
 * made the balls 2.4x faster on fast screens.
 */

export type Rect = { x: number; y: number; w: number; h: number }
export type Point = { x: number; y: number }

export type Ball = {
  x: number
  y: number
  r: number
  vx: number
  vy: number
  color: string
  gold: boolean
  /** Step it appeared on; used to grow it in instead of popping into view. */
  born: number
}

export type Spark = { x: number; y: number; vx: number; vy: number; life: number; color: string; small: boolean }

export type Note = { x: number; y: number; w: number; h: number; text: string; life: number; rot: number }

/**
 * Every tuning value from the approved design. Speed and size are set here
 * only (no UI for them), as agreed.
 */
export const CONFIG = {
  // Size raised in review (2026-11-26; was r 6, racket 0.75, hit 11): at full
  // screen the balls read as dots. The gold ball's halo scales with r.
  radius: 8, // all balls, gold included: the gold one stands out by its light, not its size
  count: 32, // was 20 in the preview; raised in review (2026-11-26) so the table feels busier
  phoneCount: 16, // fewer balls under 640px so the small screen isn't crowded
  // Speed raised in review (2026-11-26; was 1.4 / hit max 5): felt slow at full
  // screen. Max hit raised by the same ratio so a swing still clearly beats cruising.
  speed: 1.9, // cruise speed every ball relaxes back to
  minHitSpeed: 1.9 * 1.5, // a hit always pushes at least this fast, so it feels like a hit
  maxHitSpeed: 6.5, // a hard swing is capped so balls don't teleport
  relax: 0.015, // 1.5% of the gap to cruise speed is closed each step: a hit fades out in ~2 s
  racketScale: 0.95,
  hitRadius: 14, // mouse: roughly the racket's rubber (11 at the old 0.75 scale, scaled up with it)
  touchHitRadius: 22, // touch: a fingertip is much less precise than a cursor
  firstGold: 120, // ~2 s after load
  goldRespawn: 480, // ~8 s after a pop
  sparkLife: 45,
  noteLife: 155, // ~2.6 s: drift up and fade, no timer bar or close button
  noteGap: 10, // space kept between a note and anything else
  noteRise: 20, // how far a note drifts up; reserved when placing it so it can't drift into the nav
} as const

/** The messages cycle in this order, one per popped gold ball. */
export const MESSAGES = [
  'Join us to follow your favourite clubs',
  'Free events on campus today!',
  'Report an incident on campus',
  'Book your spot in upcoming events!',
  'Something is live on campus right now',
  "Can't find your club? Start your own",
]

const TAU = Math.PI * 2

function overlaps(a: Rect, b: Rect) {
  return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y
}

export class PingPongSim {
  width = 0
  height = 0
  obstacles: Rect[] = []
  balls: Ball[] = []
  sparks: Spark[] = []
  notes: Note[] = []
  /** Steps since start; drives the gold ball's pulse and spin. */
  t = 0
  gold: Ball | null = null
  goldTimer: number = CONFIG.firstGold
  messageIndex = 0

  /** Where the racket is, or null when the pointer is off the stage or over a button. */
  pointer: Point | null = null
  /** Pointer movement since the last step: the swing direction and strength. */
  swing: Point = { x: 0, y: 0 }
  hitRadius: number = CONFIG.hitRadius

  private readonly colors: string[]
  /** Width of a note's text in px (the canvas knows the font, the sim doesn't). */
  private readonly measureText: (text: string) => number
  /** Called with the message when the gold ball pops (screen reader announcement). */
  private readonly onPop: (text: string) => void

  // Plain fields instead of `constructor(private x)`: the project's tsconfig
  // has erasableSyntaxOnly, which forbids parameter properties.
  constructor(colors: string[], measureText: (text: string) => number, onPop: (text: string) => void) {
    this.colors = colors
    this.measureText = measureText
    this.onPop = onPop
  }

  resize(width: number, height: number, obstacles: Rect[]) {
    this.width = width
    this.height = height
    this.obstacles = obstacles
  }

  /** Fill the stage with `count` balls that are already full size (no grow-in on load). */
  seed(count: number) {
    for (let i = 0; i < count; i++) {
      const ball = this.spawn(this.colors[i % this.colors.length], false)
      if (ball) {
        ball.born = -100
        this.balls.push(ball)
      }
    }
  }

  private blocked(x: number, y: number, r: number) {
    const { width: W, height: H } = this
    if (x < r || y < r || x > W - r || y > H - r) return true
    return this.obstacles.some((o) => x + r > o.x && x - r < o.x + o.w && y + r > o.y && y - r < o.y + o.h)
  }

  /** A random spot that is clear of walls, obstacles and other balls (null if the stage is full). */
  private freeSpot(r: number): Point | null {
    for (let k = 0; k < 300; k++) {
      const x = Math.random() * this.width
      const y = Math.random() * this.height
      if (this.blocked(x, y, r + 4)) continue
      if (this.balls.some((b) => Math.hypot(b.x - x, b.y - y) < b.r + r + 4)) continue
      return { x, y }
    }
    return null
  }

  private spawn(color: string, gold: boolean): Ball | null {
    const p = this.freeSpot(CONFIG.radius)
    if (!p) return null
    const a = Math.random() * TAU
    return {
      x: p.x,
      y: p.y,
      r: CONFIG.radius,
      vx: Math.cos(a) * CONFIG.speed,
      vy: Math.sin(a) * CONFIG.speed,
      color,
      gold,
      born: this.t,
    }
  }

  /**
   * Nearest empty spot to the pop for a w x h note. Scans a 6px grid and
   * skips anything within noteGap of an obstacle (nav, headline, buttons,
   * pause), including the strip the note will drift up through.
   */
  private placeNote(px: number, py: number, w: number, h: number): Point {
    const { noteGap: gap, noteRise: rise } = CONFIG
    const padded = this.obstacles.map((o) => ({ x: o.x - gap, y: o.y - gap, w: o.w + 2 * gap, h: o.h + 2 * gap }))
    let best: Point | null = null
    let bestDist = Infinity
    for (let y = gap + rise; y + h <= this.height - gap; y += 6) {
      for (let x = gap; x + w <= this.width - gap; x += 6) {
        const area = { x, y: y - rise, w, h: h + rise }
        if (padded.some((o) => overlaps(area, o))) continue
        const d = Math.hypot(x + w / 2 - px, y + h / 2 - py)
        if (d < bestDist) {
          bestDist = d
          best = { x, y }
        }
      }
    }
    // Only on a tiny stage with no free space: bottom right, above the pause button.
    return best ?? { x: this.width - w - gap, y: this.height - h - 50 }
  }

  private pop(ball: Ball) {
    for (let i = 0; i < 18; i++) {
      const a = (i / 18) * TAU
      const s = 1.2 + Math.random() * 2.4
      this.sparks.push({
        x: ball.x,
        y: ball.y,
        vx: Math.cos(a) * s,
        vy: Math.sin(a) * s,
        life: CONFIG.sparkLife,
        color: i % 3 ? '#ffe27a' : '#fff8d6',
        small: false,
      })
    }
    this.balls = this.balls.filter((b) => b !== ball)
    this.gold = null
    this.goldTimer = CONFIG.goldRespawn

    const text = MESSAGES[this.messageIndex]
    this.messageIndex = (this.messageIndex + 1) % MESSAGES.length
    const w = this.measureText(text) + 22
    const h = 26
    const p = this.placeNote(ball.x, ball.y, w, h)
    this.notes.push({ ...p, w, h, text, life: CONFIG.noteLife, rot: (Math.random() - 0.5) * 0.08 })
    this.onPop(text)
  }

  /** Push a ball out of a rectangle and reflect it (only if it is moving in). */
  private bounceRect(b: Ball, o: Rect) {
    const px = Math.max(o.x, Math.min(b.x, o.x + o.w))
    const py = Math.max(o.y, Math.min(b.y, o.y + o.h))
    let dx = b.x - px
    let dy = b.y - py
    let d = Math.hypot(dx, dy)
    if (d >= b.r) return
    if (d === 0) {
      // Centre is inside the rect (e.g. after a resize): leave by the nearest side.
      const left = b.x - o.x
      const right = o.x + o.w - b.x
      const top = b.y - o.y
      const bottom = o.y + o.h - b.y
      const m = Math.min(left, right, top, bottom)
      dx = m === left ? -1 : m === right ? 1 : 0
      dy = m === top ? -1 : m === bottom ? 1 : 0
      d = 1
    }
    const nx = dx / d
    const ny = dy / d
    b.x = px + nx * (b.r + 0.5)
    b.y = py + ny * (b.r + 0.5)
    const vn = b.vx * nx + b.vy * ny
    if (vn < 0) {
      b.vx -= 2 * vn * nx
      b.vy -= 2 * vn * ny
    }
  }

  /** The racket touching a ball: hit it the way the pointer is moving. */
  private hit(b: Ball, ptr: Point, d: number) {
    const nx = (b.x - ptr.x) / (d || 1)
    const ny = (b.y - ptr.y) / (d || 1)
    const swingSpeed = Math.hypot(this.swing.x, this.swing.y)
    if (swingSpeed > 0.3) {
      let vx = this.swing.x * 0.8
      let vy = this.swing.y * 0.8
      const s = Math.hypot(vx, vy)
      if (s > CONFIG.maxHitSpeed) {
        vx *= CONFIG.maxHitSpeed / s
        vy *= CONFIG.maxHitSpeed / s
      }
      if (s < CONFIG.minHitSpeed) {
        // A slow nudge still sends the ball away from the racket.
        vx = nx * CONFIG.minHitSpeed
        vy = ny * CONFIG.minHitSpeed
      }
      b.vx = vx
      b.vy = vy
    } else {
      // Racket standing still: the ball bounces straight off it.
      b.vx = nx * CONFIG.minHitSpeed
      b.vy = ny * CONFIG.minHitSpeed
    }
    // Move it just outside the racket so it isn't hit again next step.
    b.x = ptr.x + nx * (b.r + this.hitRadius + 0.5)
    b.y = ptr.y + ny * (b.r + this.hitRadius + 0.5)
  }

  step() {
    this.t++
    const { width: W, height: H } = this

    if (!this.gold && --this.goldTimer <= 0) {
      this.gold = this.spawn('#ffd84d', true)
      if (this.gold) this.balls.push(this.gold)
      else this.goldTimer = 30 // no free spot right now; try again in half a second
    }

    const ptr = this.pointer
    for (const b of this.balls) {
      if (ptr) {
        const d = Math.hypot(b.x - ptr.x, b.y - ptr.y)
        if (d < b.r + this.hitRadius) {
          if (b.gold) {
            this.pop(b)
            break // pop() replaced this.balls; the rest move next step
          }
          this.hit(b, ptr, d)
        }
      }
      b.x += b.vx
      b.y += b.vy

      // Walls.
      if (b.x < b.r) { b.x = b.r; b.vx = Math.abs(b.vx) }
      if (b.x > W - b.r) { b.x = W - b.r; b.vx = -Math.abs(b.vx) }
      if (b.y < b.r) { b.y = b.r; b.vy = Math.abs(b.vy) }
      if (b.y > H - b.r) { b.y = H - b.r; b.vy = -Math.abs(b.vy) }

      for (const o of this.obstacles) this.bounceRect(b, o)

      // Relax back to cruise speed (and never stall completely).
      let s = Math.hypot(b.vx, b.vy)
      if (s < 0.02) {
        const a = Math.random() * TAU
        b.vx = Math.cos(a) * CONFIG.speed
        b.vy = Math.sin(a) * CONFIG.speed
        s = CONFIG.speed
      }
      const k = 1 + (CONFIG.speed / s - 1) * CONFIG.relax
      b.vx *= k
      b.vy *= k
    }

    // Equal-mass elastic collisions: swap the velocity along the line between centres.
    const balls = this.balls
    for (let i = 0; i < balls.length; i++) {
      for (let j = i + 1; j < balls.length; j++) {
        const a = balls[i]
        const b = balls[j]
        const dx = b.x - a.x
        const dy = b.y - a.y
        const d = Math.hypot(dx, dy)
        const min = a.r + b.r
        if (d >= min || d === 0) continue
        const nx = dx / d
        const ny = dy / d
        const overlap = (min - d) / 2
        a.x -= nx * overlap
        a.y -= ny * overlap
        b.x += nx * overlap
        b.y += ny * overlap
        const p = (a.vx - b.vx) * nx + (a.vy - b.vy) * ny
        if (p > 0) {
          a.vx -= p * nx
          a.vy -= p * ny
          b.vx += p * nx
          b.vy += p * ny
        }
      }
    }

    // The gold ball sheds a spark every 9 steps. Done here, not while drawing,
    // so sparks stop piling up when the animation is paused.
    if (this.gold && this.t % 9 === 0) {
      const g = this.gold
      this.sparks.push({
        x: g.x + (Math.random() - 0.5) * g.r,
        y: g.y + (Math.random() - 0.5) * g.r,
        vx: (Math.random() - 0.5) * 0.6,
        vy: (Math.random() - 0.5) * 0.6,
        life: CONFIG.sparkLife,
        color: '#fff3b0',
        small: true,
      })
    }

    this.sparks = this.sparks.filter((p) => {
      p.x += p.vx
      p.y += p.vy
      p.vx *= 0.94
      p.vy *= 0.94
      return --p.life > 0
    })
    this.notes = this.notes.filter((n) => {
      n.y -= 0.12
      return --n.life > 0
    })
    // The swing fades fast, so a pointer that stopped moving stops "swinging".
    this.swing.x *= 0.6
    this.swing.y *= 0.6
  }
}
