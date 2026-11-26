import { ArrowDown, Pause, Play } from 'lucide-react'
import { useRef, useState, type MouseEvent } from 'react'
import { Link } from 'react-router-dom'
import { Logo } from '@/components/logo'
import { buttonVariants } from '@/components/ui/button'
import { PingPongCanvas } from '@/features/landing/ping-pong-canvas'
import { cn } from '@/lib/utils'
import { useAuth } from '@/providers/auth-provider'

/**
 * Landing page (Abeed, 2026-11-26; design approved in the ping pong previews).
 * Decisions are logged in docs/landing-decisions.md.
 *
 * Two parts:
 * 1. Hero: full-screen dark "table" with ~20 ping pong balls, a racket
 *    cursor and a glowing gold ball that pops into a short message.
 * 2. About us: what the app is, the 4 features and the team.
 *
 * The hero is ALWAYS dark, in light and dark mode. The gold ball's glow and
 * the pin-coloured balls only read on a dark backdrop, and it is the look
 * that was approved. Its colours are therefore fixed hex values instead of
 * theme tokens (same reasoning as the logo). The About section below follows
 * the theme like the rest of the app.
 *
 * This page no longer uses PublicLayout: its nav floats inside the hero.
 * Sign-in and onboarding still use PublicLayout, unchanged.
 */

const HERO_BG = '#161614'
const HERO_INK = '#f3f1ea' // cream text/borders on the dark hero
const HERO_PILL = '#1f1f1b'

const FEATURES = [
  { label: 'Map', text: "See what's live around campus right now.", color: 'bg-brand-mint' },
  { label: 'Clubs', text: 'Find a club and follow it, or start your own.', color: 'bg-brand-lavender' },
  { label: 'Events', text: 'Every club event and campus activity in one place.', color: 'bg-brand-pink' },
  { label: 'Issues', text: "Spot it. Report it. Track it until it's fixed.", color: 'bg-brand-orange' },
]

/**
 * Initials come from the name each of us goes by, not first + last name:
 * that would give "MH" for both Muhammad Abeed Hassan and Mir Shabab Hasnat.
 * No roles yet (agreed); add them here when the team decides.
 */
const TEAM = [
  { name: 'Muhammad Abeed Hassan', initials: 'AH', color: 'bg-brand-yellow' },
  { name: 'Mir Shabab Hasnat', initials: 'SH', color: 'bg-brand-pink' },
  { name: 'Harris Massroor', initials: 'HM', color: 'bg-brand-mint' },
  { name: 'Borhan Uddin', initials: 'BU', color: 'bg-brand-lavender' },
]

const prefersReducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches

// Yellow CTA. border-ink is forced because in dark mode `foreground` is cream,
// which would put a cream outline on the yellow button.
const yellowCta = cn(buttonVariants({ variant: 'secondary' }), 'cursor-pointer border-ink bg-brand-yellow text-ink')
// Outline CTA drawn for the dark hero (the app's outline button is ink on cream).
const darkCta = cn(
  buttonVariants({ variant: 'outline' }),
  'cursor-pointer border-[#f3f1ea] bg-transparent text-[#f3f1ea] hover:bg-white/10 hover:text-[#f3f1ea]',
)

export function LandingPage() {
  const stageRef = useRef<HTMLElement>(null)
  // WCAG 2.2.2: moving content needs a pause control, and people who asked
  // their OS for less motion get a still hero until they press play.
  const [paused, setPaused] = useState(prefersReducedMotion)
  const { session } = useAuth()
  // Both CTAs go to Google sign-in (it signs up and signs in). Someone already
  // signed in skips straight into the app.
  const startHref = session ? '/dashboard' : '/sign-in'

  // "About" scrolls instead of jumping, then moves keyboard focus to the
  // section so Tab continues from there.
  const goToAbout = (e: MouseEvent<HTMLAnchorElement>) => {
    e.preventDefault()
    const heading = document.getElementById('about-heading')
    heading?.scrollIntoView({ behavior: prefersReducedMotion() ? 'auto' : 'smooth', block: 'start' })
    heading?.focus({ preventScroll: true })
  }

  return (
    <div className="min-h-svh bg-background">
      <section
        ref={stageRef}
        aria-label="Welcome to University Hub"
        // cursor-none: the canvas draws the racket instead. select-none: a
        // fast swing across the headline shouldn't select its text.
        // min-h keeps room to play on short laptop screens.
        className="relative h-svh min-h-[600px] cursor-none overflow-hidden select-none"
        style={{ backgroundColor: HERO_BG, color: HERO_INK }}
      >
        {/* Same floating pill as the app nav (80px strip, 64px pill, 20px corners). */}
        <header className="absolute inset-x-0 top-0 z-10 flex h-20 items-center px-2 sm:px-3">
          <nav
            aria-label="Main"
            data-ball-obstacle="2"
            className="flex h-16 w-full cursor-auto items-center gap-2 rounded-[20px] border-2 pr-2.5 pl-4"
            style={{ borderColor: HERO_INK, backgroundColor: HERO_PILL }}
          >
            <Link to="/" aria-label="University Hub home" className="cursor-pointer">
              <span className="hidden sm:block">
                <Logo size="sm" />
              </span>
              <span className="sm:hidden">
                <Logo compact size="sm" />
              </span>
            </Link>
            <a href="#about" onClick={goToAbout} className="ml-auto cursor-pointer px-2 text-[14px] opacity-85 hover:opacity-100">
              About
            </a>
            {/* Phones: Sign in stays in the hero below, so the pill doesn't overflow at 375px. */}
            <Link to={startHref} className={cn(darkCta, 'hidden h-9 sm:inline-flex')}>
              Sign in
            </Link>
            <Link to={startHref} className={cn(yellowCta, 'h-9')}>
              Get started <span aria-hidden="true">↗</span>
            </Link>
          </nav>
        </header>

        {/* Position (Abeed, 2026-11-26 review): moved right and lower than the
            preview so the headline sits in the table instead of hugging the
            left edge and the nav. Both offsets scale with the screen (8vw / 18svh)
            with min/max so it stays balanced from a laptop to a big monitor. */}
        <div className="absolute top-28 right-5 left-5 z-10 sm:top-[clamp(8rem,18svh,13rem)] sm:right-auto sm:left-[clamp(2.25rem,8vw,10rem)] sm:max-w-[860px]">
          {/* Padding 8: balls keep a little distance from the letters. */}
          <div data-ball-obstacle="8">
            <div className="text-eyebrow opacity-80">USask · Main campus</div>
            {/* Always exactly 2 lines, like the approved preview:
                "EVERYTHING ON" / "CAMPUS. ONE MAP." (review 2026-11-26: "ONE
                MAP." must stay on one line). The second line is nowrap, so the
                size is chosen to always fit it: that line is ~7.5x the font
                size wide, and 6.5vw x 7.5 = ~49% of the screen, which leaves
                the right half free for the balls. Also capped by height
                (14svh) so the buttons fit on short laptop screens.
                Font: Impact first, as in the preview (heavier and wider than
                Anton, so the headline reads as one solid block); Anton is the
                fallback where Impact isn't installed (Linux, some phones). */}
            <h1
              className="text-display mt-3 text-[clamp(34px,min(6.5vw,14svh),120px)] leading-[0.92]"
              style={{ fontFamily: "Impact, 'Anton', sans-serif" }}
            >
              Everything on
              <br />
              <span className="whitespace-nowrap">
                campus. <span className="text-brand-yellow">One map.</span>
              </span>
            </h1>
            <p className="mt-4 max-w-lg text-[15px] leading-relaxed opacity-85 sm:text-[17px]">
              Clubs, events and campus issues for USask students, live as they happen.
            </p>
          </div>
          {/* Each button is its own obstacle so balls can pass through the gap.
              They don't react to hits (agreed: no animation on impact). */}
          <div className="mt-7 flex flex-wrap gap-3">
            <Link to={startHref} data-ball-obstacle="2" className={cn(yellowCta, 'h-12 px-5')}>
              Get started <span aria-hidden="true">↗</span>
            </Link>
            <Link to={startHref} data-ball-obstacle="2" className={cn(darkCta, 'h-12 px-5')}>
              Sign in
            </Link>
          </div>
        </div>

        {/* Scroll cue from the preview: tells people there's more below the
            full-screen hero. Same action as the nav's "About". */}
        <a
          href="#about"
          onClick={goToAbout}
          aria-label="Scroll to About us"
          data-ball-obstacle="2"
          className="absolute bottom-4 left-1/2 z-10 flex size-12 -translate-x-1/2 cursor-pointer items-center justify-center rounded-full border-2 border-white/15 bg-white/5 hover:bg-white/10"
        >
          <ArrowDown className="size-5" aria-hidden="true" />
        </a>

        {/* No "hit the balls" hint (removed in review 2026-11-26): the racket
            cursor already invites it, and the corner stays clean. */}
        <button
          type="button"
          data-ball-obstacle="2"
          onClick={() => setPaused((p) => !p)}
          aria-label={paused ? 'Play animation' : 'Pause animation'}
          aria-pressed={paused}
          className="absolute right-3 bottom-3 z-10 flex size-[30px] cursor-pointer items-center justify-center rounded-full border-[1.5px] focus-visible:ring-3 focus-visible:ring-ring focus-visible:outline-none"
          style={{ borderColor: HERO_INK, backgroundColor: HERO_BG }}
        >
          {paused ? <Play className="size-3.5" aria-hidden="true" /> : <Pause className="size-3.5" aria-hidden="true" />}
        </button>

        <PingPongCanvas stageRef={stageRef} paused={paused} />
      </section>

      <section id="about" aria-labelledby="about-heading" className="border-t-2 border-foreground">
        <div className="mx-auto w-full max-w-[1200px] px-4 py-16 sm:px-6 sm:py-24">
          <div className="text-eyebrow">About us</div>
          <h2
            id="about-heading"
            tabIndex={-1}
            className="text-display mt-3 scroll-mt-6 text-[clamp(40px,6vw,80px)] leading-[0.9] outline-none"
          >
            One place for campus life.
          </h2>
          <p className="mt-5 max-w-2xl text-[16px] leading-relaxed">
            Campus life is spread across websites, social pages, emails and posters. University Hub puts it on one
            map: find and follow clubs, see every event on campus and what's happening right now, and report a
            campus problem, like broken equipment or a maintenance issue, then follow it until it's fixed.
          </p>

          <div className="mt-10 grid overflow-hidden rounded-xl border-2 border-foreground bg-card shadow-hard-lg sm:grid-cols-2 lg:grid-cols-4">
            {FEATURES.map((item) => (
              <div
                key={item.label}
                className="border-b-2 border-foreground p-5 last:border-b-0 sm:[&:nth-child(odd)]:border-r-2 lg:border-r-2 lg:border-b-0 lg:last:border-r-0"
              >
                <div className="flex items-center gap-2">
                  <span className={cn('size-3 rounded-[3px] border-2 border-foreground', item.color)} />
                  <span className="text-eyebrow">{item.label}</span>
                </div>
                <p className="mt-2 text-[15px]">{item.text}</p>
              </div>
            ))}
          </div>

          <h3 className="text-eyebrow mt-16">The team</h3>
          <ul className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {TEAM.map((person) => (
              <li
                key={person.name}
                className="flex items-center gap-3 rounded-xl border-2 border-foreground bg-card p-4 shadow-hard"
              >
                <span
                  aria-hidden="true"
                  className={cn(
                    'text-display flex size-12 shrink-0 items-center justify-center rounded-full border-2 border-ink text-[18px] text-ink',
                    person.color,
                  )}
                >
                  {person.initials}
                </span>
                <span className="text-[15px] font-medium">{person.name}</span>
              </li>
            ))}
          </ul>
        </div>

        <footer className="text-eyebrow border-t-2 border-foreground px-4 py-6 text-center">
          Built for CMPT 370 · University of Saskatchewan · 2026
        </footer>
      </section>
    </div>
  )
}
