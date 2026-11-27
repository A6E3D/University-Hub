# Landing page - decisions (Abeed, 2026-11-26)

Design approved in the ping pong previews (`uni_hub_pingpong_racket_light_notes_v2`).
Branch: `feat/landing` (off `feat/user-profile`).

## Files

| File | Owner | What |
| --- | --- | --- |
| `frontend/src/pages/landing-page.tsx` | Shabab (shared, rewritten) | Hero + About us. Old highlight tiles moved into About. |
| `frontend/src/features/landing/ping-pong-sim.ts` | Abeed (new) | Physics only: balls, hits, collisions, gold ball, note placement. |
| `frontend/src/features/landing/ping-pong-draw.ts` | Abeed (new) | Canvas drawing only (balls, light, racket, notes). |
| `frontend/src/features/landing/ping-pong-canvas.tsx` | Abeed (new) | React wiring: resize, pointer, loop, pause, screen reader. |

`public-layout.tsx` is **not** changed: sign-in and onboarding still use it. The landing page just stopped using it.
No new npm packages, no backend or SQL changes.

## Decisions

| Decision | Why |
| --- | --- |
| Headline moved right (8vw) and lower (18svh), font up to 136px, capped by 15svh | Review 2026-11-26: it hugged the left edge; bigger reads better. The height cap keeps the buttons on screen on short laptops. |
| Speed 1.9 px/step, max hit 6.5 (was 1.4 / 5) | Review 2026-11-26: felt slow at full screen. |
| Headline always 2 lines: "EVERYTHING ON" / "CAMPUS. ONE MAP." (second line nowrap, size 6.5vw capped by 14svh) | Review: "ONE MAP." must stay on one line, like the approved preview. Size is picked so that line always fits in about half the screen. |
| Headline font Impact, falling back to Anton | Matches the approved preview (heavier, reads as one block). Anton where Impact isn't installed. |
| No "hit the balls · find the gold one" hint | Review 2026-11-26: removed; the racket cursor invites it and the corner stays clean. |
| Round scroll-down arrow at the bottom centre | From the preview: shows there's more below the full-screen hero. Same action as "About". |
| 32 balls (16 on phones), up from 20 (10); radius 8 (was 6); racket 0.95 with hit radius 14 (was 0.75 / 11) | Review 2026-11-26: more balls, and at full-screen size the balls and racket looked too small. |
| Tuning values (r 8, 32 balls, 1.9 px/step, racket 0.95, hit radius 14, max hit 6.5, gold every ~8 s, note ~2.6 s) live in `CONFIG` in `ping-pong-sim.ts` only | Agreed: speed and size are set in code, no UI. One place to change them. |
| Fixed 60 steps per second instead of one step per frame | The preview moved 1.4 px per *frame*, so a 144 Hz monitor would run 2.4x faster. Fixed steps keep the approved speed on every screen. |
| Canvas on top of the hero with `pointer-events: none`; pointer tracked on the whole stage | The racket can be drawn over the headline, and the links underneath still get clicks. |
| Obstacles = any element with `data-ball-obstacle="<padding>"`, measured from real DOM rects | Balls and notes respect the real layout at every screen size. Re-measured with ResizeObserver and after web fonts load (Anton is narrower than the fallback). |
| Normal pointer and no racket over the nav, links and buttons | Approved design; makes clear what is clickable. |
| Sparks are created in the physics step, not while drawing | In the preview they kept piling up while paused. |
| Hero is always dark, in light and dark mode | The glow only reads on dark, and that is the approved look. About follows the theme. |
| Ball colours read from the `--brand-*` tokens | Balls always match the map pin colours. |
| Pause button, starts paused with `prefers-reduced-motion` | WCAG 2.2.2 (pause, stop, hide). |
| Loop stops when the hero is off screen or the tab is hidden | No CPU/battery use while reading About or in another tab. |
| Phones: 16 balls under 640px wide; tap to hit with a 22px hit area; no racket; a moving finger scrolls | Small screens get crowded; fingers are less precise than a cursor; the page must still scroll to About. |
| Both CTAs go to `/sign-in` (Google signs up and signs in); signed-in users go to `/dashboard` | Avoids sending someone already signed in through sign-in again. |
| "Sign in" hidden from the nav pill on phones | The pill overflowed at 375px; Sign in is still in the hero. |
| "About" smooth-scrolls (instant with reduced motion) and moves focus to the About heading | Keyboard users continue from the right place. |
| Team initials from the name each person goes by (AH, SH, HM, BU) | First + last gives "MH" twice (Muhammad Abeed Hassan, Mir Shabab Hasnat). No roles yet. |
| Messages are announced in an `aria-live` region | The canvas is invisible to screen readers. |

## Later (not built)

- `GET /public/summary` (counts and next public event titles, no personal data) so notes can show real data.
