# Profile page - decisions

Owner: Muhammad Abeed Hassan. Branch: `feat/user-profile` (built on `feat/club-page`).
Opened from **View profile** in the account menu (top-right picture). Route: `/profile`.

## Changes to files owned by others (for the MR)

Shabab agreed to these changes to his files. All are **additive**: nothing existing changed meaning or was removed except the email line in the menu.

| File (owner) | Change |
|---|---|
| `backend/src/backend/models/user.py` (Shabab) | 2 new nullable columns on `users`: `avatar_url`, `cover_url`. |
| `backend/sql/2026-11-25-abeed-user-profile.sql` (new, touches Shabab's `users` table) | Adds those columns (and drops a `bio` column if an earlier draft added it); storage rules so each user can only upload into `users/<their id>/` in the `club-media` bucket. |
| `backend/src/backend/api_types/users.py` (Shabab) | `UserOut` gains `avatar_url`, `cover_url` (default `None`). |
| `backend/src/backend/routers/users.py` (Shabab) | `_to_out` fills those 2 fields. No route changed. |
| `backend/src/backend/backend_api.py` (shared) | Registers `routers/profile.py`. |
| `frontend/src/types/user.ts` (Shabab) | `UserProfile` gains `avatar_url`, `cover_url`. |
| `frontend/src/components/app-shell.tsx` (Shabab, shared shell) | Account menu redesigned: YouTube-style header (picture + name + "View profile", one click to the profile, **email removed**), rounded corners, hairline dividers, theme as a compact Light / Dark / System switch, Sign out with an icon. The round account button shows the **profile picture** (initials as fallback). **2026-11-26 rework:** floating pill nav (icon + label tabs, Map first as Home, lavender active tab), "Report incident" became a yellow **Report issue** chip, the phone slide-out menu was replaced by a bottom pill bar, the menu opens below the bar (`sideOffset`), and `<main>` got `isolate` so map legends no longer cover the menu. |
| `frontend/src/components/logo.tsx` (Shabab) | New "smiling H" mark replaces the tilted yellow "U" circle. Adds `LogoMark` and a `size` prop; the wordmark is unchanged. Also shows on the public pages (`public-layout.tsx` uses `Logo`). |
| `frontend/public/favicon.svg` (Shabab) | Same smiling H, so the browser tab matches. |
| `frontend/src/features/dashboard/map-overlays.tsx` (Shabab) | Legend moved from top right to bottom right, beside the zoom buttons. |
| `frontend/src/pages/dashboard-page.tsx` (Harris / Shabab) | Map height `calc(100svh - 4rem)` → `5rem` to match the taller nav. |
| `frontend/src/features/map/pages/campus-map-page.tsx` (Borhan / Shabab) | Same `4rem` → `5rem` change. |
| `frontend/src/features/incidents/pages/heat-map-page.tsx` (Shabab) | Same `4rem` → `5rem` change. |
| `frontend/src/App.tsx` (shared) | New route `/profile`. |

Everything else is new, in Abeed's own files: `routers/profile.py`, `api_types/profile.py`, `tests/test_profile_api.py`, `frontend/src/features/profile/**`, plus small refactors in his club page folder (`photo-viewer.tsx`, `storage.ts`, `types.ts`, new `live.ts` and `happening-now.tsx`).

## Product decisions

| Decision | Why |
|---|---|
| **Private**: only you see your profile. No `/users/:id`; the backend serves `/users/me/page` for whoever is signed in. | Abeed's choice. No privacy questions (liked/saved photos, events you're going to) and no id to guess. Public profiles can come later. |
| Layout mirrors the club page (cover, round picture overlapping it, big name, Instagram-style counts), but it's about you. | One consistent look across the app. |
| Shows name, major (`program`), year of study and pronouns. **No bio.** | Major/year already existed from onboarding. A bio was built and then removed (Abeed, 2026-11-26): the profile is private, so only its author would ever read it. |
| Counts: clubs followed, liked photos, saved photos. | Instagram-style "posts / followers / following" equivalent for this app. |
| Sections: **Following** (same club cards as the directory) → **Clubs you might like** → **Happening now** (only when something is live) → **Upcoming events** (3, then "See all") → **Liked photos** → **Saved photos**. | Abeed's spec. Hiding an empty "Happening now" avoids empty boxes. |
| Events = upcoming and live events **from clubs you follow + events you said "I'm going" to** (any club). Published only, soonest first. Cards say which club and show a pink **Going** tag. | Matches the earlier plan ("followed clubs' events plus events they're going to"). Cancelled/draft events aren't "what's on for me". |
| Live = started and not ended, same rule and same mint "Happening now" badge as the club page (moved into shared `live.ts` / `happening-now.tsx`). | One rule everywhere. |
| Liked / Saved use **the gallery's photo row** (see Carousel below) and **the same Tinder-style viewer**. | Abeed: "same implementation as the gallery". |
| Unlike / unsave in the viewer → the photo disappears from the profile **when you close the viewer**, not instantly. | Like Instagram: the photo doesn't vanish while you're looking at it (and you can change your mind). |
| The viewer reads each photo's own club (`photo.club`) on the profile; on the club page it uses the page's club. Edit/Delete never appear on the profile. | Profile photos come from many clubs. The profile is for browsing, not managing club galleries. |
| **Edit profile** window like the club's Edit page: overview (picture, cover, details) → Edit switches the same window; shortcuts on the page (camera on picture, Edit cover photo) open the matching editor directly. | Same Facebook-style pattern Abeed chose for clubs. |
| Picture and cover: **upload from your computer** only (the "paste a link" fallback was removed on 2026-11-26); preview before saving; upload only on Save; old file deleted after the profile stops pointing at it. | Same flow and rules as club logos/covers (JPG/PNG/WebP/GIF, 5 MB). The API only accepts files in your own `users/<id>/` folder of the `club-media` bucket, so an outside host can never log who views your picture once avatars show anywhere public. |
| Files go in the same `club-media` bucket under `users/<your id>/avatar|cover/`, and a storage rule only lets **you** write to your own folder. | One bucket, one set of rules; nobody can overwrite someone else's picture. |
| Name / major / year save through the **existing `PATCH /users/me`** (onboarding's endpoint); picture / cover through the new `PATCH /users/me/page`. | One place to edit each field. `PATCH /users/me` replaces all wizard fields, so the page sends the current values for the ones it doesn't edit (pronouns, campus role, interests). |
| Year picker only for students. | The backend already clears the year for non-students (wizard rule). |
| No picture → initials on yellow; no cover → lavender. | Never an empty box; lavender = neutral in the design system. |
| Account menu header = picture + name + "View profile" as **one item** (no separate View profile row), menu 288px wide with rounded corners. | Abeed's spec, YouTube's pattern: the block that says who you are is also the way to your profile. |
| Dividers are **hairlines** (1px, 10% ink) instead of 2px ink rules; theme is a **3-way switch** with icons instead of a label + three rows. | Abeed found the dividers too prominent. Grouping by spacing and a soft line reads cleaner; the switch shows the current theme at a glance in half the height. It stays a real radio group (keyboard and screen-reader friendly). |

## Your clubs (2026-11-26)

- Club executives get a **Your clubs** section at the top of their profile: the approved clubs they run, A-Z, with the same cards as the directory (a "You run this" badge instead of Follow). It's a shortcut to the clubs they manage.
- It's hidden when you run no clubs, because an empty box would only confuse a regular student. Pending club requests stay on `/clubs/requests`.
- API: `managing` was added to `GET /users/me/page`. The approved-club cards are loaded once and shared with "Clubs you might like", so the page doesn't make an extra query. Test: `test_your_clubs_only_for_executives`.

## Small fixes (2026-11-26)

- **Profile stats:** only "clubs followed" is left. The liked and saved counts were removed because they repeated the Liked and Saved sections underneath.
- **Photo counts:** the "N photos" labels next to the gallery and profile headings were removed, because "View all N photos" already shows the number.
- **Account menu position:** the menu now opens below the bar instead of on top of its bottom border.
- **Map legend over the menu:** the maps use z-index 1000 for their legend and controls, so they were drawn above the menu (z-50). `isolate` on `<main>` gives the page its own stacking layer, so nothing inside a page can rise above the nav or its menus.

## Nav bar and logo (2026-11-26)

- **Logo, the "smiling H":** the U of "University" is the H's crossbar. Two letters make one shape, and the curve reads as a smile. It won over 5 other U+H ideas because it stays readable at favicon size. It's inline SVG, so it's crisp at any size, and it uses the same yellow and ink in light and dark mode.
- **Floating pill:** the old full-width ruled strip became a rounded pill with a thick bottom edge. It's lighter and still neo-brutalist: flat colours, 2px ink border, no glass or blur.
- **Tabs:** each tab is an icon above a label. Map comes first because it's the first thing people see, so it acts as Home. The current page gets a lavender pill.
- **Report issue chip:** reporting is an action, not a page you browse, so it's a yellow chip instead of a tab.
- **Phones:** the same pill sits at the bottom of the screen, where thumbs reach, with the report chip floating above it. Every page is one tap away, instead of two with the old slide-out menu. The avatar stays at the top for the theme switch and sign out.
- **v2, after the first review:** the 5px bottom edge read as a heavy shadow, so the bar now has an even 2px border. It also felt too short, so the pill is 64px tall with bigger icons, labels and chip.
- **v3:** the corners are now 20px instead of fully round ends, matching the mockup and the cards on the pages. The profile header in the account menu is a real link, with a pointer cursor, a hover tint and a chevron.
- **Map legend:** moved from the top right, where the open account menu covered it, to the bottom right next to the zoom buttons (`map-overlays.tsx`).
- **Header height:** 80px (`h-20`). The map pages size themselves as `calc(100svh - 5rem)`, so the header and those three pages have to change together.

## Carousel (photo rows and "Clubs you might like")

| Decision | Why |
|---|---|
| Photos show **4 at a time** with **arrows** for the next 4; **View all** turns the row into the full grid and the arrows disappear. Used for the club gallery and the profile's Liked / Saved, from one shared `PhotoRow`. | Abeed's idea, like Facebook's "People you may know". One component = same behaviour everywhere. |
| It's a real **swipeable row with scroll-snap**, not a slideshow. Arrows on bigger screens; phones and trackpads swipe. | Swiping is the natural move on a phone; snapping always stops neatly on a photo. |
| Left arrow hidden at the start, right arrow hidden at the end (measured live, also after resizing). | Arrows never point at nothing. |
| The row has inner padding pulled back with negative margins. | A scrolling box clips anything that sticks out; the hover pop needs room. |
| The club page now loads the whole gallery (max 30) so the row can page through it; the page data still only carries the first 4. | Paging needs the photos; 30 small rows is cheap. |

## Clubs you might like

| Decision | Why |
|---|---|
| A swipeable row of club cards (with Follow) on the profile: approved clubs in **your onboarding interest categories** that you don't follow or run, most followed first, up to 12. No interests (or no matches) → the most followed clubs. Hidden when there's nothing to suggest. | Uses data onboarding already collects (interests = club categories, "so interests can match clubs later"). Gives the profile a reason to visit and helps clubs grow. A new student never sees an empty row. |
| Following one moves it into **Following** (page reloads). | It's no longer a suggestion. |

## API

| Endpoint | What it does |
|---|---|
| `GET /users/me/page` | Everything the page shows: followed clubs and suggested clubs (directory card shape), events, liked photos, saved photos (each photo with its club and event). One request. |
| `PATCH /users/me/page` | Picture and cover. Partial; `null` or `""` clears; URLs must be files in `{SUPABASE_URL}/storage/v1/object/public/club-media/users/<your id>/`, anything else is a 422. |

Liking/saving still uses the club page endpoints (`/clubs/{id}/media/{photo}/like|save`), so a heart is the same heart everywhere.

## Setup

1. Run `backend/sql/2026-11-25-abeed-user-profile.sql` in Supabase (after the club page SQL files).
2. Restart the backend.

## Tests

`backend/tests/test_profile_api.py`: followed clubs and events (live, upcoming, going, cancelled and past excluded), liked/saved come and go, privacy between users, partial edits, validation, suggestions by interest. Full suite passes.
