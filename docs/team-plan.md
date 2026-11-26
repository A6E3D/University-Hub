# University Hub: Deliverable 2 Team Plan

How the prioritized backlog is split across the four of us so each person can work in parallel without waiting on anyone or hitting merge conflicts. Each person gets a set of Claude Code prompts, in the order they should be run.

---

## 1. Scope

### In scope (GitLab issues)

| Issue | Story | Owner | Epic | Status target |
|-------|-------|-------|------|---------------|
| #26 | Sign up for Normal User and Admin (roles) | Mir Shabab Hasnat | Shared | Full |
| #4 | US-2.1A Structured incident report | Mir Shabab Hasnat | E2A | Full |
| #6 | US-2.2A Incident heat map with filters (+ voting and moderation, per the sequence diagram) | Mir Shabab Hasnat | E2A | Full |
| (new) | US-2.3A Unique reporters vs. total reports | Mir Shabab Hasnat | E2A | Full |
| #14 | US-1.1A Browse upcoming events | Borhan Uddin | E1A | Full |
| #15 | US-1.2A Filter events by free or paid | Borhan Uddin | E1A | Full |
| (new) | Event management for club admins (create / publish / edit / cancel), per the E1 use case diagram | Borhan Uddin | E1A | Full |
| #23 | US-3.4 Create a new club and add founding executives | Muhammad Abeed Hassan | E3 | Full |
| #25 | US-3.6 Club portfolio page | Harris Massroor | E3 | Full |
| (new) | General Admin controls: approve/reject club requests, user directory | Muhammad Abeed Hassan | E3 / Shared | Full |
| #11 | US-4.1A Campus map (map page, event pins, list panel) | Borhan Uddin | E4 | Full |
| #12 | US-4.2A Interactable event pins (side panel, deep links, refresh) | Borhan Uddin | E4 | Full |
| (new) | US-4.2 "Advertise an event with a pin": club admins place/move pins | Muhammad Abeed Hassan | E4 | Full |

**Fully implemented epic: E2A (Community Incident Reporting).** All three of its stories (2.1A, 2.2A, 2.3A) ship. E1A, E3 and E4 are partial.

**Stretch:** US-1.3A sign-up *without* the reminder (Borhan, prompt B8). If it lands, E1A is complete too.

**Workload:** Shabab ~12 pts (P0 + E2A), Borhan ~13 pts (events + map core), Abeed ~8 pts (club creation + admin + pin placement), Harris ~3 pts (club portfolio, a backlog Must, plus an optional stretch).

### Out of scope

- **All reminders and notifications**: US-1.3A reminder part, US-3.2, the E4 notification epic, the `ReminderWatcher` and `NotificationService` components. The `REMINDER` and `NOTIFICATION` tables are not created.
- US-1.4B to 1.6B, US-2.4B to 2.6B, US-3.1, 3.3, 3.5, US-4.3 (only the "move a pin" slice of 4.3 is done, inside A4).
- Room bookings, budgets, expenses, elections (no tables are created for them).
- Poster file upload to Supabase Storage. Posters are a URL field for now.

---

## 2. Roles and permissions

There are three kinds of account. All checks happen on the backend (see `CLAUDE.md`, Authorization model).

| Role | How it's stored | Can do |
|------|-----------------|--------|
| **Normal user** | `users.role = 'user'` | Browse events, view map, view clubs and portfolios, submit incident reports, vote on incidents, **request a new club** |
| **Club admin** | an `executive` row in `club_members` for an **approved** club (no admin toggle) | Everything a normal user can, plus create/publish/edit/cancel events **for the clubs they're an executive of**, and place/move pins for those events |
| **General admin** | `users.role = 'admin'` | Everything, plus: approve/reject club requests, moderate (approve/delete) incident reports, manage any event |

- **How the first general admin gets created:** the `ADMIN_EMAILS` env var (comma-separated) in `backend/.env`. A profile created through onboarding with one of those emails gets `role = 'admin'`. Nobody touches SQL by hand.
- **Becoming a club admin:** there is no toggle and no `is_club_admin` column. Anyone who is an executive of an approved club manages that club automatically, so approving a club request is what gives its executives access.
- "Other admins" means the general admins above. For now they share one role (`'admin'`) that covers club approval and incident moderation. If we ever need a separate moderator, add a new `role` value; no schema change is needed.

---

## 3. Working rules (no waiting, no conflicts)

### 3.1 Phase 0 goes first

Shabab runs **prompt P0** and merges it to `main` before anyone else branches. P0 is small (a few hours). It creates **every shared file and every contract** so that afterwards nobody needs to edit anybody else's files:

- all database models (the frozen schema in section 4)
- role dependencies (`deps.py`)
- empty router files for every feature, already registered in `backend_api.py`
- every frontend route, already registered in `App.tsx` and pointing at placeholder pages
- the app shell/nav, the profile context, the admin page with one tab per owner
- shared TypeScript types for the API contracts
- the shared `CampusMap` component, map libraries and all needed shadcn components installed
- a **stub `PinPlacementControl`** map component with frozen props, so Borhan's map page renders Abeed's pin tool from day one, and Abeed fills it in without touching Borhan's page
- seed data (buildings, incident categories) plus one seed module per owner

### 3.2 Branches

```
main
 ├─ feat/incidents   (Shabab)
 ├─ feat/events      (Borhan, B1–B4)
 ├─ feat/map         (Borhan, B5–B7)
 ├─ feat/clubs       (Abeed)
 └─ feat/club-portfolio (Harris)
```

- Branch off `main` **after P0 is merged**. Open one merge request per prompt, or per two prompts, and merge often.
- Before opening an MR: `git fetch && git rebase origin/main`, then `npm run build && npm run lint` in `frontend/` and start the backend once.

### 3.3 File ownership

You only edit files you own. If you need a change in someone else's file, message them; don't edit it yourself.

| Owner | Backend (`backend/src/backend/`) | Frontend (`frontend/src/`) |
|-------|----------------------------------|----------------------------|
| **Shabab** | `models/user.py`, `models/incident.py`, `routers/users.py`, `routers/incidents.py`, `services/incidents.py`, `api_types/users.py`, `api_types/incidents.py`, `seed/incidents.py`, plus all P0 shared files | `features/incidents/**`, `features/admin/incidents-tab.tsx`, plus all P0 shared files |
| **Borhan** | `models/event.py`, `routers/events.py`, `services/events.py`, `api_types/events.py`, `seed/events.py`, `routers/map.py`, `api_types/map.py`, `models/building.py`, `routers/buildings.py`, `api_types/buildings.py`, `seed/buildings.py` | `features/events/**`, `features/map/**` **except** Abeed's pin-placement files below, `components/map/campus-map.tsx` |
| **Abeed** | `models/club.py`, `routers/clubs.py`, `routers/admin_users.py`, `routers/map_pins.py`, `services/clubs.py`, `api_types/clubs.py`, `api_types/admin_users.py`, `api_types/map_pins.py`, `seed/clubs.py` | `features/clubs/**` **except** Harris's portfolio files below, `features/admin/clubs-tab.tsx`, `features/admin/users-tab.tsx`, `features/map/components/pin-placement-control.tsx` (+ any new files under `features/map/pin-placement/`) |
| **Harris** | `routers/club_portfolio.py`, `api_types/club_portfolio.py`, `seed/portfolio.py` | `features/clubs/pages/club-portfolio-page.tsx`, `features/clubs/portfolio/**` |

**Shared files** (frozen after P0; edits need a heads-up in the group chat): `backend_api.py`, `deps.py`, `models/__init__.py`, `models/base.py`, `seed/__main__.py`, `App.tsx`, `main.tsx`, `index.css` (design tokens), `components/app-shell.tsx`, `components/page.tsx`, `components/logo.tsx`, `components/public-layout.tsx`, `providers/**`, `features/admin/admin-page.tsx`, `components/ui/**`, `package.json`, `pyproject.toml`, `CLAUDE.md`.

### 3.4 Rules that keep us conflict-free

1. **Import from submodules, never through `__init__` re-exports.** For example `from backend.api_types.events import EventOut`. Then nobody edits `api_types/__init__.py`.
2. **Reading another feature's table is fine; writing to it is not**, except where this plan says so (Abeed's `PATCH /map/events/{id}/location` writes event coordinates). Import the model and query it directly instead of waiting for the other person's endpoint.
3. **The schema is frozen after P0.** `create_all` creates *new tables* automatically but never alters existing ones. If you truly need a new column, write the `ALTER TABLE` in `backend/sql/<yyyy-mm-dd>-<name>-<what>.sql`, run it in the Supabase SQL editor, and post it in the group chat. New tables go in your own model file and are created on the next backend start.
4. **No new npm/poetry packages without asking**, because `package.json` and the lockfiles are where conflicts happen. P0 installs everything we expect to need. If you must add one, do it in its own tiny MR and merge it immediately.
5. **Contracts in section 5 are the API.** You may *add* fields to your own responses. Never rename or remove a field someone else consumes (marked "consumed by" below).
6. We all share one Supabase database. Prefix any test data you create by hand with your name, so it's easy to spot and clean up.

---

## 4. Database schema (frozen in P0)

Trimmed from the conceptual data model. Postgres enum-like values are stored as `String` with a `CheckConstraint`.

```
users                     (exists; P0 adds columns)
  id uuid PK → auth.users.id
  email text unique, full_name text
  role text  'user' | 'admin'            default 'user'
  created_at, updated_at

buildings                                 (owner: Borhan)
  id serial PK, name text unique, code text null
  latitude float, longitude float

clubs                                     (owner: Abeed)
  id serial PK, name text unique, description text, category text
  status text 'pending' | 'approved' | 'rejected'   default 'pending'
  requested_by uuid → users.id
  reviewed_by uuid → users.id null, reviewed_at timestamptz null
  rejection_reason text null, ratified_on date null
  created_at, updated_at

club_members                              (owner: Abeed)
  club_id → clubs.id, user_id → users.id   PK(club_id, user_id)
  role text 'executive' | 'member', title text null  (e.g. "President")
  joined_on timestamptz default now()

events                                    (owner: Borhan)
  id serial PK, club_id → clubs.id, organizer_id → users.id
  title text, description text, poster_url text null
  start_time timestamptz, end_time timestamptz   (check end > start)
  cost numeric(8,2) default 0              (0 = free)
  free_food bool default false, free_food_updated_at timestamptz null
  what_to_bring text null
  location_text text, building_id → buildings.id null
  latitude float null, longitude float null
  status text 'draft' | 'published' | 'cancelled'   default 'draft'
  created_at, updated_at

event_signups                             (owner: Borhan; only written by stretch B8)
  event_id → events.id, user_id → users.id   PK(event_id, user_id)
  signed_up_at timestamptz default now()

incident_categories                       (owner: Shabab)
  id serial PK, name text unique, is_dangerous bool default false

incident_reports                          (owner: Shabab)
  id serial PK, reporter_id → users.id, is_anonymous bool default false
  category_id → incident_categories.id
  reported_severity text 'low' | 'medium' | 'high'   (what the reporter chose)
  severity text 'low' | 'medium' | 'high'            (current, recalculated from votes)
  description text, occurred_at timestamptz
  location_text text null, building_id → buildings.id null
  latitude float, longitude float
  report_type text 'quick' | 'form'           default 'form'
  moderation_status text 'pending' | 'approved' | 'rejected'   default 'pending'
  resolution_status text 'submitted' | 'in_progress' | 'resolved'   default 'submitted'
  created_at, updated_at

incident_votes                            (owner: Shabab)
  report_id → incident_reports.id ON DELETE CASCADE, user_id → users.id
  value smallint  (+1 or -1)    PK(report_id, user_id)
```

**Severity-from-votes rule (US-2.2A diagram, steps 22 to 25):** `severity = reported_severity` shifted **one level up if net votes ≥ +5**, **one level down if net votes ≤ -5**, clamped to low..high. It's recalculated on every vote.

---

## 5. API contracts

All endpoints need `Authorization: Bearer` unless marked public. Error shape is FastAPI's default (`{"detail": ...}`). Validation errors are 422.

### 5.1 Shared (P0, Shabab)

| Method | Path | Who | Returns |
|--------|------|-----|---------|
| GET | `/users/me` | signed in | `UserOut {id, email, full_name, role, manages_clubs, created_at}` (`manages_clubs` is true when the user is an executive of an approved club), 404 if no profile. **Consumed by everyone.** |
| POST | `/users/me` | signed in | `UserOut` (applies `ADMIN_EMAILS`) |
| GET | `/buildings` | signed in | `BuildingOut[] {id, name, code, latitude, longitude}`. **Consumed by Borhan, Shabab.** |

`backend/deps.py` (P0):
- `get_current_profile` → `User`, raises 403 "Complete onboarding first" if there's no profile
- `require_admin` → `User`, raises 403 unless `role == 'admin'`
- `async def get_managed_club_ids(db, user) -> set[int]`: every approved club for admins; otherwise the approved clubs where the user is an `executive`
- `async def ensure_can_manage_club(db, user, club_id)`: raises 403 if `club_id` isn't in the set above

### 5.2 Events (Borhan)

| Method | Path | Who | Notes |
|--------|------|-----|-------|
| GET | `/events?cost=free\|paid&q=<text>` | signed in | Published, not yet ended, soonest first. Returns `EventCard[]` |
| GET | `/events/{id}` | signed in | `EventDetail`. 404 if missing or not published, unless the caller can manage its club |
| GET | `/events/managed` | club admin | Every event (any status) for clubs the caller manages |
| GET | `/events/hostable-clubs` | club admin | `{id, name}[]` from `get_managed_club_ids` |
| POST | `/events` | club admin of `club_id` | Creates a **draft**. 201 `EventDetail` |
| PUT | `/events/{id}` | manager | Updates. Sets `free_food_updated_at` if `free_food` changed |
| POST | `/events/{id}/publish` | manager | → `published` |
| POST | `/events/{id}/cancel` | manager | → `cancelled` (disappears from lists and map) |

```ts
EventCard   = { id, title, poster_url: string|null, start_time, end_time, location_text,
                building_name: string|null, cost: number, is_free: boolean,
                is_happening_now: boolean, attendee_count: number, club: {id, name} }
EventDetail = EventCard & { description, free_food: boolean, what_to_bring: string|null,
                building_id: number|null, latitude: number|null, longitude: number|null,
                status, can_manage: boolean }
```
Consumed by: Borhan's map (links to `/events/:id`), Abeed (links from the portfolio).

### 5.3 Clubs and admin (Abeed)

| Method | Path | Who | Notes |
|--------|------|-----|-------|
| POST | `/clubs` | signed in | Club request `{name, description, category, executives: [{email, title}]}` (at least one executive; the requester is added as an executive automatically). Unknown emails give a 422 that names the email. Status `pending` |
| GET | `/clubs?q=&category=&following=` | signed in | Approved clubs → `ClubSummary[]` (below). `following=true` keeps only clubs the caller follows |
| GET | `/clubs/following` | signed in | Clubs the caller follows → `ClubSummary[]` (directory's Following tab). Declared in `clubs.py` so it wins over `/clubs/{id}` |
| GET | `/clubs/requests/mine` | signed in | The caller's requests with status and rejection reason |
| GET | `/clubs/{id}` | signed in | **Harris** (`routers/club_portfolio.py`). **Portfolio** (below). 404 unless approved, or the caller is the requester or an admin |
| POST | `/clubs/{id}/follow` / DELETE `/clubs/{id}/follow` | signed in | Follow / unfollow an approved club → `{is_following, follower_count}`. Idempotent (repeating returns the current state). 400 for the club's own executives. A follower is a `club_members` row with role `member` |
| POST | `/clubs/{id}/join` / DELETE `/clubs/{id}/join` | signed in | **Harris**, stretch (H3). Legacy aliases of follow (same rows, `ClubMembership` response) until every branch uses `/follow` |
| PATCH | `/clubs/{id}/page` | executive of this club | Partial `ClubPageUpdate` (below); a field left out is kept, `null`/`""` clears it. Returns the full `ClubPortfolio`. General admins get 403 |
| GET | `/clubs/{id}/media?event_id=` | signed in | Gallery of an approved club, in gallery order → `ClubMedia[]`; `event_id` keeps photos tagged to that event |
| POST | `/clubs/{id}/media` | executive of this club | `{url, caption?, event_id?}` → 201 `ClubMedia`. 409 past 30 photos per club; 422 if `event_id` isn't one of this club's events |
| PATCH | `/clubs/{id}/media/{media_id}` | executive of this club | `{caption?, event_id?}` (partial; `null` clears) → `ClubMedia`. The URL can't be changed (delete and re-add) |
| DELETE | `/clubs/{id}/media/{media_id}` | executive of this club | 204. Another club's photo id is a 404 |
| POST / DELETE | `/clubs/{id}/media/{media_id}/like` | signed in | Like / unlike → `{media_id, like_count, liked_by_me, saved_by_me}`. Idempotent |
| POST / DELETE | `/clubs/{id}/media/{media_id}/save` | signed in | Save / unsave (private to the caller), same response as like. Idempotent |
| GET | `/admin/clubs?status=pending` | admin | Requests with executives |
| POST | `/admin/clubs/{id}/approve` | admin | `approved`, `ratified_on = today`, `reviewed_by` |
| POST | `/admin/clubs/{id}/reject` | admin | `{reason}` (required) |
| GET | `/admin/users?q=` | admin | `{id, email, full_name, role, executive_of: string[]}[]` |

```ts
ClubSummary   = { id, name, category, description, member_count, executive_count,
                  logo_url: string|null, cover_url: string|null, cover_color: string|null,
                  follower_count: number, is_following: boolean, is_executive: boolean,
                  created_at: string|null }
ClubEventRef  = { id, title, start_time,
                  end_time: string|null, location_text: string|null,  // upcoming only
                  status: 'published'|'cancelled', photo_count: number,
                  image_url: string|null }   // first tagged gallery photo, else the event poster
ClubMedia     = { id, url, caption: string|null, event_id: number|null, sort_order, created_at,
                  like_count: number, liked_by_me: boolean, saved_by_me: boolean }
ClubPortfolio = { id, name, description, category, status, ratified_on: string|null,
                  executives: {user_id, full_name, title: string|null}[],
                  members, member_count: number, is_member: boolean,
                  upcoming_events: ClubEventRef[],   // soonest first
                  past_events:     ClubEventRef[],   // newest first
                  logo_url, cover_url, cover_color, about, instagram_url, facebook_url: string|null,
                  contact_email: string|null,        // null for non-executives when hidden
                  contact_email_public: boolean,
                  follower_count: number, is_following: boolean,
                  can_edit: boolean,                 // executives of this approved club only
                  gallery_preview: ClubMedia[],      // first 4
                  photo_count: number }
ClubPageUpdate = { description?, about?, logo_url?, cover_url?, cover_color?, instagram_url?,
                   facebook_url?, contact_email?, contact_email_public? }
```
`member_count` counts every `club_members` row (executives included); `follower_count` counts role `member` rows only. Events come from the `events` table, read directly: upcoming are `published` or `cancelled` (cancelled ones are shown crossed out), past are `published` only.

`description` is required (1-200 chars) and can't be cleared; `about` is at most 2000; `cover_color` is `#rrggbb`; Instagram/Facebook accept `@handle`, `handle` or a profile link and are stored as one `https://www.instagram.com/<handle>` / `https://www.facebook.com/<handle>` link. Image URLs (`logo_url`, `cover_url`, media `url`) must be files in the club's own folder of the `club-media` Storage bucket, `{SUPABASE_URL}/storage/v1/object/public/club-media/clubs/<id>/…`: the browser uploads there first (`backend/sql/2026-11-24-abeed-club-media-storage.sql`), and any other link is a 422.

All rows above are Abeed's (`routers/clubs.py`, `routers/admin_users.py`) except the ones marked **Harris**. `club_portfolio.py` declares `{id}` as an `int` and P0 registers it **after** `clubs.py`, so `/clubs/requests/mine` never collides with `/clubs/{id}`.

### 5.4 Incidents (Shabab)

| Method | Path | Who | Notes |
|--------|------|-----|-------|
| GET | `/incidents/categories` | signed in | `{id, name, is_dangerous}[]` |
| POST | `/incidents` | signed in | `{occurred_at, category_id, severity, description, latitude, longitude, building_id?, location_text?, is_anonymous?}` → 201 `{id, reference: "INC-000123", moderation_status}` |
| GET | `/incidents/mine` | signed in | The caller's reports, any status |
| GET | `/incidents/heatmap?category_id=&severity=&from=&to=` | signed in | Approved reports only → `{count, points: [{id, latitude, longitude, severity, weight}]}` (`weight` is low 0.4, medium 0.7, high 1.0) |
| GET | `/incidents/{id}` | signed in | `{id, reference, category, severity, reported_severity, description, occurred_at, location_text, building_name, score, my_vote}`. **Never includes the reporter's identity** |
| PUT | `/incidents/{id}/vote` | signed in | `{value: 1 \| -1 \| 0}` (0 removes the vote) → `{score, my_vote, severity}` |
| GET | `/incidents/summary?building_id=` | signed in | `{building: {id, name}, total_reports, unique_reporters}` (approved only, same filters as heatmap) |
| GET | `/admin/incidents?moderation_status=pending` | admin | Full report including reporter name, or "Anonymous" when `is_anonymous` |
| POST | `/admin/incidents/{id}/approve` | admin | → `approved`, so it shows on the heat map |
| DELETE | `/admin/incidents/{id}` | admin | Hard delete |

### 5.5 Map (Borhan: core · Abeed: pin placement)

| Method | Path | Owner | Who | Notes |
|--------|------|-------|-----|-------|
| GET | `/map/events?from=&to=` | Borhan (`routers/map.py`) | signed in | Published, not ended, **with coordinates** (the event's own, or else its building's) → `MapEventPin[]` |
| GET | `/map/events/placeable` | Abeed (`routers/map_pins.py`) | club admin | The caller's managed events (`draft` or `published`) with current coordinates, for the "place pin" picker |
| PATCH | `/map/events/{id}/location` | Abeed (`routers/map_pins.py`) | manager of the event's club | `{latitude, longitude, building_id?}`. Writes `events.latitude/longitude/building_id` |

```ts
MapEventPin = { id, title, description, start_time, end_time, location_text,
                building_name: string|null, latitude, longitude, is_free: boolean,
                is_happening_now: boolean, club: {id, name}, can_manage: boolean }
```

**Map slot component.** P0 creates this as a stub (it renders `null`) with **frozen props**. Borhan's map page renders it from day one, and Abeed fills it in without ever touching Borhan's page:

| Component (in `features/map/components/`) | Owner | Rendered by Borhan | Props |
|---|---|---|---|
| `pin-placement-control.tsx` → `PinPlacementControl` | Abeed | inside `<CampusMap>` | `{ moveEventId: number \| null, onDone: (saved: boolean) => void }` |

Borhan's side panel shows a **"Move pin"** button when `can_manage` is true. It sets `moveEventId` on `PinPlacementControl`. `onDone(true)` tells Borhan's page to refresh the pins.

### 5.6 Frontend routes (all registered in P0)

| Path | Page (owner) | Guard |
|------|--------------|-------|
| `/dashboard` | hub with links to every feature (P0) | signed in |
| `/events`, `/events/:id`, `/events/manage`, `/events/new`, `/events/:id/edit`, `/events/mine` (stretch) | Borhan | signed in (manage pages check `useProfile().isClubAdmin`, i.e. the user manages a club) |
| `/clubs`, `/clubs/new`, `/clubs/requests` | Abeed | signed in |
| `/clubs/:id` (club portfolio) | Harris | signed in |
| `/incidents/report`, `/incidents/map`, `/incidents/mine` | Shabab | signed in |
| `/map` (supports `?event=<id>` to focus a pin) | Borhan (with Abeed's pin-placement slot, §5.5) | signed in |
| `/admin` with tabs **Clubs** (Abeed), **Users** (Abeed), **Incidents** (Shabab) | shell P0 | `role === 'admin'` |

Cross-links (each owner builds their own side of these, so nobody waits):
- Event detail → "View on map" → `/map?event=:id` (Borhan, both sides)
- Map pin panel → "View details" → `/events/:id` (Borhan, both sides)
- Map pin panel → "Move pin" → Abeed's `PinPlacementControl` via the `moveEventId` prop (§5.5)
- Club portfolio event rows → `/events/:id` (Harris links)
- Club directory cards and approved requests → `/clubs/:id` (Abeed links, Harris builds the page)
- Event card club name → `/clubs/:id` (Borhan links)

---

## 6. Design system

**Source of truth:** the Claude Design project **"University Hub"**, `University Hub.dc.html` (https://claude.ai/design/p/43ac9cc1-68e9-47f9-8142-bd9ce02ddef6?file=University+Hub.dc.html). Open it before building any screen. It has five reference screens: **01 Map dashboard**, **02 Events table**, **03 Incidents table**, **04 New event form** and **05 Report incident form**. Screens it doesn't cover (clubs, portfolio, admin, my reports) use the same patterns below.

The look is **neo-brutalist**: cream paper, 2px ink borders, hard offset shadows (no blur), loud flat accent colours, big uppercase Anton headlines, Archivo body and DM Mono labels. It's already wired into the skeleton (P0 + theme commits), so **build with the tokens and components below and never hard-code hex values.**

### 6.1 Tokens (`frontend/src/index.css`)

| Use | Class | Notes |
|---|---|---|
| Page background / surfaces | `bg-background` (cream), `bg-card` (paper), `bg-muted` | |
| Text | `text-foreground` (ink), `text-muted-foreground` | |
| Lines | `border-2 border-foreground` for structure, `border-b border-line` between rows | Borders are 2px, except badges (1.5px) and row dividers (1px) |
| Hard shadows | `shadow-hard-sm` (2px), `shadow-hard` (3px), `shadow-hard-lg` (6px), `shadow-hard-xl` (8px) | Cards and panels use `-lg`; floating map controls use `shadow-hard` |
| Radius | `rounded-sm` (4px, controls), `rounded-lg` (6px), `rounded-xl` (8px, cards/panels), `rounded-full` (pills) | |
| Hover / selected | `bg-accent` (pale yellow row hover), `bg-brand-yellow` (selected, focus ring) | |
| Type | `text-display` (Anton, uppercase), `text-eyebrow` (DM Mono 12px uppercase), `font-mono`, `font-sans` | Big numbers such as counts and "86 GOING" use `font-display` |
| Inline links | `text-link` | Underlined, magenta on hover |

**Colour = meaning.** Use these consistently everywhere:

| Colour | Class | Means |
|---|---|---|
| Pink | `bg-brand-pink` | Events / upcoming |
| Mint | `bg-brand-mint` | Live now / success / low priority |
| Orange | `bg-brand-orange` | Incidents |
| Yellow | `bg-brand-yellow` | Selected / medium priority / admin |
| Red | `bg-brand-red` | High priority |
| Lavender | `bg-brand-lavender` | Clubs / neutral info / default table header |

Text on any `bg-brand-*` colour is always `text-ink`, which stays dark in dark mode. Dark mode is an automatic inversion of the semantic tokens, so check your page in both (theme switch in the account menu).

### 6.2 Components (already restyled in `components/ui/`)

- **Buttons** (`Button`): `default` is the ink CTA, mono uppercase. CTAs end with a `↗` glyph (`<span className="text-lg leading-none">↗</span>`) and often use `className="w-full justify-between"`. `secondary` is yellow and `outline` is paper. `ghost`/`link` are for nav and inline actions.
- **Status pills** (`Badge`): variants `mint` / `pink` / `orange` / `yellow` / `red` / `lavender` per the colour table, e.g. `<Badge variant="mint">Live now</Badge>`, `<Badge variant="red">High priority</Badge>`.
- **Filter pills** (`ToggleGroup` + `ToggleGroupItem`): pills that fill ink when pressed, with an optional mono count, e.g. `All 8 · Live now 3 · Today 5`.
- **Segmented choice** (Low / Medium / High, durations): a `ToggleGroup` with `spacing={0}`. For priority, colour the selected segment by meaning (red / yellow / mint).
- **Fields**: `Label` (mono uppercase) above `Input` / `Textarea` / `Select`, all cream-filled with an ink border. Choice chips (categories) are `Toggle` pills.
- **Toggle row**: a bordered row with a bold title, a muted sub-line and a `Switch` on the right (the design's "Open to all students" / "Report anonymously").
- **Tables** (`Table`): already wrapped in a paper card with a lavender header band. Override the header colour per feature with `<TableHeader className="bg-brand-pink">` (events: lavender or pink, incidents: orange, clubs: lavender). Rows hover pale yellow; the last cell is a `↗`; counts render in `font-display text-[22px]`.
- **Cards, dialogs, sheets, menus, popovers**: paper, 2px ink border, hard shadow, Anton titles. Already styled, so just use them.
- **Toasts**: `toast.success()` / `toast.error()` from `sonner`.

### 6.3 Patterns from the reference screens

- **Page header**: `<Page eyebrow="Events · clubs + campus activities" title="What's on campus." actions={filterPills}>`. Headlines are short, punchy and end with a period ("Spot it. Report it. Track it.", "Put it on the map.", "Something broken?").
- **Form page** (screens 04/05): one big card (`rounded-xl border-2 shadow-hard-lg`). Fields go in a `grid gap-x-5 gap-y-4 [grid-template-columns:repeat(auto-fit,minmax(min(100%,280px),1fr))]`, with full-width fields spanning `col-span-full`. The form ends in a **coloured footer strip** (`border-t-2 bg-brand-pink` for events, `bg-brand-orange` for incidents, `bg-brand-lavender` for clubs). The strip holds a mono status message on the left ("Shows on the map + Events tab instantly", or the validation error) and the ink submit button on the right.
- **Data table page** (screens 02/03): page header with filter pills (with counts) on the right, then the `Table`.
- **Stat strip**: a 3-cell bordered grid. Each cell has a brand colour, a big `font-display` number and a mono label ("3 LIVE NOW · 5 UPCOMING · 4 OPEN ISSUES").
- **Detail panel** (map sidebar / incident card): a coloured top strip with a mono "← All activity" back button and the type, then status pills, an Anton title, and a 2-column key/value grid (mono label like "WHEN", bold value). Then the description, a big display count ("86 GOING") and full-width CTA buttons with `↗`.
- **Map** (screen 01, `CampusMap` is already greyscale with an ink zoom control):
  - **Layout**: a 390px paper sidebar on the left with the list or detail panel. Below 860px it stacks under the map.
  - **Overlays**: filter pills top-left over the map (`shadow-hard`), a legend card top-right, big action buttons bottom-centre.
  - **Pins** are `L.divIcon` with `className: 'uh-marker'`:
    - Events: 26px circles, mint if live and pink if upcoming.
    - Incidents: 26px rounded squares in orange, grey once resolved.
    - All pins have a 2px ink border, a `2px 2px 0` ink shadow and a mono glyph (`E`, `A`, `!`).
    - Selected: 36px, yellow, with the `uh-pulse` ring animation (defined in `index.css`).
- **Empty / placeholder**: mono uppercase message ("No events match"), but **use the exact copy from the acceptance test where one exists**. Missing images get the hatched placeholder (`bg-[repeating-linear-gradient(135deg,var(--background)_0_10px,var(--muted)_10px_20px)]` + mono "event photo").
- **States**: every list has loading (`Skeleton`), empty, error (mono `text-destructive` + Retry) and data. Forms highlight invalid fields inline and keep entered values (AT-2.1A, AT-3.4).
- **Responsive**: every page must work at 375px. Tables scroll horizontally inside their card (they already do).

---

## 7. Timeline

| When | Shabab | Borhan | Abeed | Harris |
|------|--------|--------|-------|--------|
| Day 1 | **P0** → merge | read plan, set up env | read plan, set up env | read plan, set up env |
| Days 2–4 | S1 | B1 → B2 | A1 | H1 |
| Days 4–7 | S2 | B3 → B5 | A2 → A3 | H2 |
| Days 7–10 | S3 | B6 → B7 | A4 | H3 (stretch) |
| Days 10–12 | S4 | B4 → B8 (stretch) | help with testing (§9) | help with testing (§9) |
| Last 2 days | **Integration pass** (section 9) together | | | |

Because seed data, every model and the map slot stub exist after P0, **no prompt depends on another person's prompt**. For example, Harris builds the portfolio against the seeded clubs and events before Abeed's club-creation form or Borhan's event form exist, and Abeed's pin placement works against seeded events.

Borhan's order puts the browse/filter Musts first, then the map (Musts #11 and #12), then event management (B4), which matters less since seed data already provides events.

---

## 8. Claude Code prompts

How to use them: open Claude Code in the repo root on your own branch and paste **one prompt at a time**, in order. Review the diff, test it, commit, then move to the next. After P0, `CLAUDE.md` points to this file, so Claude already knows the rules. The prompts still restate what matters.

### Common footer (already included in every prompt below)

> Follow `CLAUDE.md` and `docs/team-plan.md` (ownership §3.3, rules §3.4, schema §4, contracts §5, design §6). Only create or edit files I own per §3.3. If something requires changing a shared file or another owner's file, stop and tell me instead of doing it. Don't add npm/poetry dependencies. When done: run `npm run build` and `npm run lint` in `frontend/`, make sure the backend starts with `poetry run uvicorn backend.backend_api:app --reload --port 8000`, and give me a checklist for manually verifying each acceptance test via the UI and `http://localhost:8000/docs`.

---

### 8.1 Mir Shabab Hasnat: Incidents (E2A, full) + Phase 0 + roles (#26)

#### P0: Foundation (run first, merge before anyone branches) ✅ done

Already implemented and committed on `work`, together with the design system from §6. Kept here for reference.

```text
Implement "Phase 0" from docs/team-plan.md. This creates every shared file and contract so the four of us can work in parallel without touching each other's files. Read docs/team-plan.md fully first, then CLAUDE.md and the existing backend/frontend code.

Backend:
1. Convert backend/src/backend/models.py into a package models/: base.py (Base, TimestampMixin, the auth.users stub), user.py, building.py, club.py (Club, ClubMember), event.py (Event, EventSignup), incident.py (IncidentCategory, IncidentReport, IncidentVote), and __init__.py importing all of them. Implement exactly the schema in §4 with CheckConstraints for the enum-like strings. Add role and is_club_admin to User.
2. In backend_api.py's lifespan, create every table in Base.metadata except schema "auth" (keep the comment explaining why), so new tables in anyone's model file are picked up without editing lifespan.
3. Add `admin_emails: str = ""` to Settings (+ an `admin_emails_list` property) and to backend/.env.example. POST /users/me sets role='admin' when the email is in the list. Extend UserOut with role and is_club_admin.
4. Create backend/src/backend/deps.py with get_current_profile, require_admin, get_managed_club_ids, ensure_can_manage_club exactly as described in §5.1.
5. Move the /users/me endpoints into routers/users.py. Create routers/buildings.py with GET /buildings implemented. Create empty APIRouter files routers/events.py, routers/clubs.py (export `router` and `admin_router`), routers/admin_users.py, routers/incidents.py (export `router` and `admin_router`), routers/map.py, routers/map_pins.py, each with prefix/tags set and a one-line docstring naming the owner. Register all of them in backend_api.py. Create empty services/ and api_types/ modules per §3.3. Do not re-export through api_types/__init__.py (rule §3.4.1); leave the existing exports working.
6. Create package backend/src/backend/seed/ with __main__.py (run via `poetry run python -m backend.seed`; idempotent, using upserts by unique name) that calls seed functions in buildings.py, incidents.py, clubs.py and events.py. Implement buildings.py: ~12 USask buildings (Arts, Thorvaldson, Engineering, Murray Library, Place Riel, Education, Agriculture, Physics, Health Sciences, Geology, Physical Activity Complex, Law, Edwards School of Business) with approximate lat/lng near 52.1324, -106.6340. Implement incidents.py: categories Maintenance, Hazard to Health, Safety (is_dangerous), Other. Implement clubs.py: 3 approved demo clubs with the first admin profile as an executive. Implement events.py: ~8 published events across those clubs and buildings (a mix of free and paid, one happening now, one without a poster, one with free food and what_to_bring, one that ended yesterday). If no admin profile exists, print a message telling the user to sign in once with an ADMIN_EMAILS address first.

Frontend:
7. Install leaflet@1.9.4, react-leaflet@5.0.0, leaflet.heat@0.2.0, @types/leaflet and @types/leaflet.heat (exact versions). Add shadcn components: card, badge, dialog, alert-dialog, select, tabs, table, checkbox, switch, label, textarea, sonner, skeleton, dropdown-menu, sheet, separator, avatar, popover, calendar, toggle-group, scroll-area, tooltip. Mount <Toaster/> in main.tsx.
8. providers/profile-provider.tsx: ProfileProvider + useProfile() (same context+hook pattern as auth-provider) that loads GET /users/me once there's a session and exposes {profile, loading, refresh, isAdmin, isClubAdmin}. Move the 404 → /onboarding redirect here so every protected page gets it. Onboarding calls refresh() after creating the profile.
9. components/app-shell.tsx: a responsive top nav (Events, Clubs, Map, Incidents dropdown → Report / Heat map / My reports, Admin only for admins) plus a user menu with theme toggle and sign-out (keep the navigate-before-signOut order from CLAUDE.md). All protected routes render inside it via a layout route.
10. components/admin-route.tsx (requires profile.role === 'admin', otherwise redirects to /dashboard). features/admin/admin-page.tsx with Tabs Clubs / Users / Incidents rendering features/admin/clubs-tab.tsx, users-tab.tsx and incidents-tab.tsx, each a placeholder.
11. Register every route from §5.6 in App.tsx, pointing at placeholder page components in features/<feature>/pages/ (one file per page, each rendering its title and "Coming soon").
12. Shared contract types: features/events/types.ts (EventCard, EventDetail), features/clubs/types.ts (ClubPortfolio etc.), features/incidents/types.ts, features/map/types.ts (MapEventPin), plus types/user.ts (UserProfile) and types/building.ts, all exactly as in §5.
13. components/map/campus-map.tsx: <CampusMap className? children? center? zoom?> wrapping react-leaflet's MapContainer with OSM tiles, centred on campus at zoom 16, importing leaflet CSS and fixing the default marker icon paths for Vite.
13b. The map slot stub from §5.5: features/map/components/pin-placement-control.tsx with exactly the frozen props, rendering null, and with a top comment naming Abeed as owner. The /map placeholder page should already render <CampusMap> with <PinPlacementControl moveEventId={null} onDone={() => {}}/> inside it, so the wiring is proven. Also create backend routers/club_portfolio.py (Harris; empty router, registered AFTER routers/clubs.py) and seed/portfolio.py (Harris; an empty seed function called last from seed/__main__.py).
14. Dashboard page becomes a hub: a welcome line, then cards linking to Events, Clubs, Campus map, Report an incident, Incident heat map, and Admin (admins only).
15. Update CLAUDE.md: models package, routers/deps/seed layout, roles, ADMIN_EMAILS, and a line saying "Team ownership and contracts: see docs/team-plan.md — only edit files you own". Update README setup with the seed command and ADMIN_EMAILS.

This prompt owns the shared files, so editing them is allowed here. Run `npm run build`, `npm run lint`, start the backend, run the seed, and confirm every placeholder route renders inside the shell.
```

#### S1: US-2.1A Structured incident report (#4)

```text
Implement US-2.1A "Structured incident report" (issue #4). It's in my ownership area (Incidents) in docs/team-plan.md.

Backend (routers/incidents.py, services/incidents.py, api_types/incidents.py): GET /incidents/categories, POST /incidents, GET /incidents/mine, per §5.4. Validation in Pydantic: occurred_at is required and not in the future; category_id must exist; severity is low|medium|high; description is 10–2000 chars; latitude/longitude are required and within the campus bounding box (~0.02° around the centre); building_id is optional and must exist. Set reporter_id from the verified profile (never from the body), reported_severity = severity, report_type='form', moderation_status='pending'. Return `reference` formatted "INC-" + zero-padded id.

Frontend (features/incidents/): pages/report-incident-page.tsx at /incidents/report. The form has date + time (default now), category Select, severity ToggleGroup Low/Medium/High, description Textarea with a character counter, a location picker (components/location-picker.tsx using <CampusMap>; clicking drops/moves a marker; an optional building Select from GET /buildings that recentres the map and, when picked first, places the marker at the building), optional location notes, and an "Anonymous" checkbox. On submit with missing location/category/severity: don't send, highlight each missing field with a message under it, and keep the other values. On success: a confirmation card with the reference number and links to "My reports" and "Report another". pages/my-reports-page.tsx at /incidents/mine lists the caller's reports (reference, category, severity, moderation status badge Pending/Approved, occurred_at) with an empty state of "You haven't reported anything yet".

Design (§6): build the form as reference screen **05 Report incident form**. Use the eyebrow "Report an incident" and title "Something broken?", one big card, and category as choice-chip `Toggle` pills ("Category · routes it to the right department"). Severity is the segmented Low/Medium/High control coloured mint/yellow/red, "Report anonymously" is a toggle row, and the orange footer strip holds the status message and the "Submit report ↗" button. The location picker sits inside the card as a bordered map tile. My reports follows screen **03 Incidents table** (orange table header, priority pills, status, ↗).

Acceptance tests to satisfy: AT-2.1A (positive and negative case).

Follow CLAUDE.md and docs/team-plan.md (ownership §3.3, rules §3.4, schema §4, contracts §5, design §6). Only create or edit files I own per §3.3. If something requires changing a shared file or another owner's file, stop and tell me instead of doing it. Don't add npm/poetry dependencies. When done: run npm run build and npm run lint in frontend/, make sure the backend starts, and give me a checklist for manually verifying each acceptance test via the UI and http://localhost:8000/docs.
```

#### S2: US-2.2A Heat map with filters (#6)

```text
Implement the "Open the heat map", "Filter incidents" and "Clear filters" parts of US-2.2A (issue #6), following the US-2.2A sequence and activity diagrams described in docs/team-plan.md §5.4.

Backend: GET /incidents/heatmap with optional category_id, severity, from, to (inclusive dates). Only moderation_status='approved' reports, combined with AND. Response {count, points} with weight low 0.4 / medium 0.7 / high 1.0. Add a composite index on (moderation_status, occurred_at) in models/incident.py only if the table doesn't exist yet; otherwise write the SQL file per rule §3.4.3. Also extend seed/incidents.py with ~30 approved demo incidents across 3 buildings with mixed categories, severities and dates over the last 30 days (matching the AT-2.2A setup), attributed to the admin profile and 5 other fake reporter ids only if real profiles exist (otherwise all to the admin).

Frontend: features/incidents/pages/heat-map-page.tsx at /incidents/map. A full-width <CampusMap> with a heat layer (components/heat-layer.tsx using leaflet.heat via react-leaflet's useMap, updating when the points change). A filter bar (Sheet on mobile, side panel on desktop) with category Select ("All categories"), severity ToggleGroup (All/Low/Medium/High), a date range with presets (Last 7 days, Last 30 days, Custom with Calendar), Apply and Clear filters buttons. Show "N matching incidents". When count is 0, show an overlay card "No incidents match these filters" on top of the map, which stays rendered and not broken. Clear restores the unfiltered view. Keep the filters in the URL query string so the view is shareable.

Design (§6): use the reference screen **01 Map dashboard** layout. The 390px paper sidebar holds the filters, the "N matching incidents" stat strip and (in S3/S4) the incident card. Severity filter pills overlay the map top-left with `shadow-hard`, and a legend card sits top-right. Heat gradient: mint → yellow → orange → red.

Acceptance tests: AT-2.2A (main and edge case).

Follow CLAUDE.md and docs/team-plan.md (ownership §3.3, rules §3.4, schema §4, contracts §5, design §6). Only create or edit files I own per §3.3. If something requires changing a shared file or another owner's file, stop and tell me instead of doing it. Don't add npm/poetry dependencies. When done: run npm run build and npm run lint in frontend/, make sure the backend starts, and give me a checklist for manually verifying each acceptance test via the UI and http://localhost:8000/docs.
```

#### S3: US-2.2A Incident card, voting and admin moderation

```text
Implement the "View and vote on an incident" and "Admin reviews form reports" parts of the US-2.2A sequence diagram.

Backend: GET /incidents/{id} (never expose reporter identity), PUT /incidents/{id}/vote ({value: 1|-1|0}; upsert/delete the caller's row in incident_votes, then recalculate severity with the rule in §4 and save it, all in one transaction) → {score, my_vote, severity}. Admin router: GET /admin/incidents?moderation_status=pending (newest first, reporter full_name or "Anonymous"), POST /admin/incidents/{id}/approve, DELETE /admin/incidents/{id}. All admin routes use require_admin.

Frontend: on the heat map page, also render small clickable circle markers for each point (toggleable "Show pins" switch, on by default at zoom ≥ 17). Clicking one opens an incident card in the sidebar, as the design's incident detail panel (orange strip with "← All incidents", priority + category pills, Anton title, REPORTED / REPORTS key-value grid, "Status tracker" box), showing category, current severity badge (with "originally <reported_severity>" if it changed), occurred_at, building/location, description, and upvote/downvote as full-width CTA buttons with the score in `font-display` (the design's "I see this too ↗" button style). Voting is optimistic and rolls back with a toast on error. Re-fetch the heatmap after a vote changes severity. Implement features/admin/incidents-tab.tsx: a table of pending reports (reference, category, severity, reporter, submitted at). A row opens a Dialog with the full details and a small read-only map. Approve (removes the row, toast "Report approved — now visible on the heat map") and Delete (AlertDialog confirm). Empty state "No reports waiting for review".

Follow CLAUDE.md and docs/team-plan.md (ownership §3.3, rules §3.4, schema §4, contracts §5, design §6). Only create or edit files I own per §3.3. If something requires changing a shared file or another owner's file, stop and tell me instead of doing it. Don't add npm/poetry dependencies. When done: run npm run build and npm run lint in frontend/, make sure the backend starts, and give me a checklist for manually verifying each acceptance test via the UI and http://localhost:8000/docs.
```

#### S4: US-2.3A Unique reporters vs. total reports (completes E2A)

```text
Implement US-2.3A, which completes epic E2A.

Backend: GET /incidents/summary?building_id=<id> plus the same optional filters as /incidents/heatmap. It counts approved reports for that building → {building: {id, name}, total_reports, unique_reporters} using COUNT(*) and COUNT(DISTINCT reporter_id). Anonymous reports count toward both numbers. Never return reporter ids or names.

Frontend: on the heat map page, show building markers (from GET /buildings, styled differently from incident pins). Selecting one opens a summary panel: "<total> reports from <unique> unique reporters" (with correct singular/plural), the building name, and a note "Reporter identities are never shown". It respects the active filters and updates when they change. If there are 0 reports: "No reports for this building with the current filters".

Also extend seed/incidents.py so one building has the AT-2.3A scenario (25 reports from one account and 5 from five others) when enough profiles exist; otherwise print what's missing.

Acceptance tests: AT-2.3A (main and privacy case).

Follow CLAUDE.md and docs/team-plan.md (ownership §3.3, rules §3.4, schema §4, contracts §5, design §6). Only create or edit files I own per §3.3. If something requires changing a shared file or another owner's file, stop and tell me instead of doing it. Don't add npm/poetry dependencies. When done: run npm run build and npm run lint in frontend/, make sure the backend starts, and give me a checklist for manually verifying each acceptance test via the UI and http://localhost:8000/docs.
```

Optional S5 (only if time allows): **quick reports**. A one-tap "Quick report" (category + location, severity default medium) with `report_type='quick'` that skips moderation. The diagram's "load quick reports + approved form reports" then becomes literal.

---

### 8.2 Borhan Uddin: Events (E1A) + Campus Map core (E4)

#### B1: Events backend

```text
Implement the events backend for my area (Events) in docs/team-plan.md: every endpoint in §5.2 except sign-up, in routers/events.py, services/events.py and api_types/events.py. The Event and EventSignup models already exist in models/event.py.

Details:
- GET /events: status='published' AND end_time > now(); optional cost=free (cost = 0) / paid (cost > 0); optional q (case-insensitive title search, ILIKE). Order by start_time ascending. Compute is_free, is_happening_now (start_time <= now < end_time), attendee_count (COUNT of event_signups, in the same query, not N+1), building_name and club {id, name}. Use selectinload/joins to avoid N+1.
- GET /events/{id}: 404 "Event not found" when missing, or when not published and the caller can't manage the club (use get_managed_club_ids from deps.py). can_manage in the response.
- GET /events/hostable-clubs and GET /events/managed for club admins.
- POST /events: body {club_id, title, description, start_time, end_time, cost (>= 0), poster_url?, free_food, what_to_bring?, location_text, building_id?}. Call ensure_can_manage_club. Validate end > start, start not in the past, and that building_id exists. If building_id is given and there are no coordinates, copy the building's lat/lng onto the event. organizer_id = caller. Status draft. 201.
- PUT /events/{id} (same validation; set free_food_updated_at when free_food changes), POST /events/{id}/publish, POST /events/{id}/cancel. All require the caller to manage the event's club (general admins manage all).
Response models must match the EventCard / EventDetail contract in §5.2 exactly (Abeed consumes them, and the map reuses them). Frontend types already exist in frontend/src/features/events/types.ts.

Follow CLAUDE.md and docs/team-plan.md (ownership §3.3, rules §3.4, schema §4, contracts §5, design §6). Only create or edit files I own per §3.3. If something requires changing a shared file or another owner's file, stop and tell me instead of doing it. Don't add npm/poetry dependencies. When done: run npm run build and npm run lint in frontend/, make sure the backend starts, and give me a checklist for manually verifying each endpoint via http://localhost:8000/docs (seeded events exist from `poetry run python -m backend.seed`).
```

#### B2: US-1.1A Browse upcoming events (#14)

```text
Implement US-1.1A "Browse upcoming events" (issue #14) in frontend/src/features/events/, using my backend from B1.

- features/events/api.ts: typed functions for every events endpoint, using the shared httpClient.
- pages/events-page.tsx (/events): follow reference screen **02 Events table** (§6). Use the eyebrow "Events · clubs + campus activities" and title "What's on campus.", then a `Table` with columns Event / Host / Where / When / Cost / Status / Going / ↗. Rows hover yellow and open /events/:id, and the Going count is `font-display`. To satisfy AT-1.1A the Event cell starts with a small poster thumbnail (40×40, object-cover) or the hatched placeholder (never a broken image; also fall back on img onError). Each row shows the title, date/time formatted like "Thu, Oct 23 · 6:00–8:00 PM", location, a "Free" or "$12.00" badge, attendee count ("14 attending"), a club name linking to /clubs/:id, and a mint "Happening now" status pill when is_happening_now (otherwise a paper "Upcoming" pill). The whole row links to /events/:id. On narrow screens the table scrolls horizontally inside its card. Loading skeletons, an error state with Retry, and an empty state of "No upcoming events".
- pages/event-detail-page.tsx (/events/:id): laid out like the design's event detail panel, but full page. It has a large poster or the hatched "event photo" placeholder, status pills, the Anton title with "Hosted by <club>", and a WHEN / TIME / WHERE / ROOM key-value grid. Below that come the description, "<n> GOING" in `font-display`, and full-width CTA buttons with ↗. Content: the "Happening now" badge, club, date/time, location + building, cost, attendee count, description, a "Free food provided" row only if free_food, and a "What to bring: …" row only if what_to_bring is set (hide empty fields entirely, per AT-1.1A). A "View on map" button links to /map?event=:id when coordinates exist. A 404 shows "Event not found" with a back link. Club admins (can_manage) see Edit / Publish / Cancel buttons that link to or are wired in B4 (render them, but they can be simple links for now).

Acceptance tests: AT-1.1A (all four bullets).

Follow CLAUDE.md and docs/team-plan.md (ownership §3.3, rules §3.4, schema §4, contracts §5, design §6). Only create or edit files I own per §3.3. If something requires changing a shared file or another owner's file, stop and tell me instead of doing it. Don't add npm/poetry dependencies. When done: run npm run build and npm run lint in frontend/, make sure the backend starts, and give me a checklist for manually verifying each acceptance test via the UI and http://localhost:8000/docs.
```

#### B3: US-1.2A Filter by free / paid + search (#15)

```text
Implement US-1.2A "Filter events by free or paid" (issue #15) on /events, plus the "Search events by name" use case from the E1 use case diagram.

- Filter pills (ToggleGroup, §6.2) "All / Free / Paid" with mono counts in the Page header's actions slot, as in screen 02. Add a search Input above the table (debounced 300ms) that calls GET /events?cost=…&q=…. Store both in the URL query string (?cost=free&q=resume) so refresh/back keeps them.
- Show a result count ("3 events"). When nothing matches, show the empty state with the exact text "No event found" and a "Clear filters" button. "All" with an empty search shows every upcoming event.
- Make sure the backend filter is exact: free means cost == 0, paid means cost > 0.

Acceptance tests: AT-1.2A (all four bullets). Add seed events in seed/events.py if needed so the 3-free / 2-paid scenario is easy to demo.

Follow CLAUDE.md and docs/team-plan.md (ownership §3.3, rules §3.4, schema §4, contracts §5, design §6). Only create or edit files I own per §3.3. If something requires changing a shared file or another owner's file, stop and tell me instead of doing it. Don't add npm/poetry dependencies. When done: run npm run build and npm run lint in frontend/, make sure the backend starts, and give me a checklist for manually verifying each acceptance test via the UI and http://localhost:8000/docs.
```

#### B4: Event management for club admins

```text
Implement the "Admin controls (event management)" part of the E1 use case diagram and the "Admin creates and publishes an event" part of the E1 sequence diagram, for club admins and general admins.

- pages/manage-events-page.tsx (/events/manage): only for profile.isClubAdmin (manages a club) or admins (otherwise a friendly "Only club admins can manage events" message). A table of GET /events/managed rows with status badges (Draft / Published / Cancelled) and Edit / Publish / Cancel actions (Cancel uses an AlertDialog). A "New event" button. Empty state "You haven't created any events yet".
- components/event-form.tsx, shared by pages/new-event-page.tsx (/events/new) and pages/edit-event-page.tsx (/events/:id/edit). Build it as reference screen **04 New event form**: eyebrow "New event", title "Put it on the map.", one big card with the auto-fit field grid, the "Free event" and "Free food" options as toggle rows, and the pink footer strip. The strip shows "Shows on the map + Events tab once published" (or the validation error) plus the Save as draft (outline) and "Publish to map ↗" (default) buttons. Fields: club Select (from /events/hostable-clubs; if empty, explain that a general admin has to approve your club and make you a club admin), title, description, start/end date+time, cost (number, 0 = free, with a "Free event" checkbox that sets 0), poster URL with a live preview/placeholder, free food checkbox, what to bring, location text, and a building Select from GET /buildings. Client-side validation mirrors the backend. Map 422 responses onto the matching fields and keep the entered values ("Highlight missing fields"). After saving, toast and navigate to /events/manage.
- Wire the Edit / Publish / Cancel buttons on the event detail page from B2.
- Note in the UI that the pin location can be fine-tuned on the Campus Map (link to /map). Abeed owns the pin-placement tool.

Follow CLAUDE.md and docs/team-plan.md (ownership §3.3, rules §3.4, schema §4, contracts §5, design §6). Only create or edit files I own per §3.3. If something requires changing a shared file or another owner's file, stop and tell me instead of doing it. Don't add npm/poetry dependencies. When done: run npm run build and npm run lint in frontend/, make sure the backend starts, and give me a checklist for manually verifying each flow via the UI and http://localhost:8000/docs.
```

#### B5: Map backend

```text
Implement GET /map/events from docs/team-plan.md §5.5 in routers/map.py and api_types/map.py (I own the map core; Abeed owns routers/map_pins.py, so don't touch it).

- GET /map/events?from=&to=: published events with end_time > now (or within the from/to range if given), with coordinates = the event's lat/lng, else its building's lat/lng; skip events with neither. Return the MapEventPin contract exactly (the frontend type already exists in features/map/types.ts). can_manage comes from deps.get_managed_club_ids. Reuse the is_free / is_happening_now logic from services/events.py instead of duplicating it.
- I also own buildings (models/building.py, routers/buildings.py, seed/buildings.py). Check the seeded building coordinates against the OpenStreetMap map and correct any that are noticeably off.

Follow CLAUDE.md and docs/team-plan.md (ownership §3.3, rules §3.4, schema §4, contracts §5, design §6). Only create or edit files I own per §3.3. If something requires changing a shared file or another owner's file, stop and tell me instead of doing it. Don't add npm/poetry dependencies. When done: make sure the backend starts and give me a checklist for verifying the endpoint via http://localhost:8000/docs.
```

#### B6: US-4.1A Campus map (#11)

```text
Implement US-4.1A "Campus Map" (issue #11) at /map (features/map/pages/campus-map-page.tsx), using the shared <CampusMap> from components/map/campus-map.tsx (which I now own).

- features/map/api.ts with a typed call for GET /map/events.
- Follow reference screen **01 Map dashboard** (§6.3). A full-height layout (calc(100svh - 4rem)) with the 390px paper sidebar on the left and the map filling the rest; below 860px the sidebar stacks under the map. Every event from GET /map/events is a pin per §6.3: mint circle if is_happening_now, pink if upcoming, yellow + `uh-pulse` when selected, glyph "E". Add a legend card top-right. When several events share a building, offset them slightly or show a count badge so none are hidden.
- The sidebar starts with the date eyebrow, the title "Around campus now." and a stat strip (Live now in mint, Upcoming in pink). Then come grouped sections "Happening now" / "Upcoming events", each with a coloured square, a mono title and a count. Rows have a glyph tile, bold title, muted "building · club" sub-line and a time pill. Hovering a row grows its pin, and clicking one selects it.
- Date filter pills overlaid on the map top-left (`shadow-hard`, as in the design): a ToggleGroup "Today / This week / All upcoming" that maps to the from/to query params of GET /map/events (default All).
- Keep rendering Abeed's <PinPlacementControl moveEventId={null} onDone={...}/> inside <CampusMap> as in the P0 placeholder, and don't edit its file. It's a stub until Abeed fills it in.
- When there are no events, show an overlay card "No events available" while the map still renders.
- Loading and error states per §6.

Acceptance tests: AT-4.1 (main and edge case).

Follow CLAUDE.md and docs/team-plan.md (ownership §3.3, rules §3.4, schema §4, contracts §5, design §6). Only create or edit files I own per §3.3. If something requires changing a shared file or another owner's file, stop and tell me instead of doing it. Don't add npm/poetry dependencies. When done: run npm run build and npm run lint in frontend/, make sure the backend starts, and give me a checklist for manually verifying each acceptance test via the UI.
```

#### B7: US-4.2A Interactable event pins (#12)

```text
Implement US-4.2A "Interactable event pins" (issue #12) on /map.

- Clicking a pin (or a list row) switches the sidebar into the design's **detail panel** (§6.3), which works like a tab. It has a mint/pink strip with "← All activity" and the type, status pills, the Anton title, "Hosted by", and the WHEN / TIME / WHERE key-value grid. It shows the event title, club, date/time, a "Happening now" badge, location/building, a Free or cost badge, the description (clamped with "Show more"), and a full-width "View details ↗" button linking to /events/:id. "← All activity" deselects the pin and returns to the list. The selected pin is visually highlighted.
- When pin.can_manage is true, show a "Move pin" button in the panel. It sets state that's passed as moveEventId to Abeed's <PinPlacementControl>. In onDone, clear that state and re-fetch the pins if saved is true. Don't edit pin-placement-control.tsx.
- Support deep links: /map?event=<id> flies to that pin and opens its panel (my event detail page links here). If the id isn't on the map, show a toast "This event has no map location yet".
- A Refresh button (top-right map control) re-fetches pins with a spinner, keeping the selection if the event still exists. This covers the AT-4.2 edge case. Also re-fetch automatically when the window regains focus.

Acceptance tests: AT-4.2 (main and edge case).

Follow CLAUDE.md and docs/team-plan.md (ownership §3.3, rules §3.4, schema §4, contracts §5, design §6). Only create or edit files I own per §3.3. If something requires changing a shared file or another owner's file, stop and tell me instead of doing it. Don't add npm/poetry dependencies. When done: run npm run build and npm run lint in frontend/, make sure the backend starts, and give me a checklist for manually verifying each acceptance test via the UI.
```

#### B8 (stretch): US-1.3A sign-up without reminders (completes E1A)

```text
Implement the sign-up part of US-1.3A (no reminders, which are out of scope) following the "Sign up", "View My events" and "Cancel sign-up" parts of the E1 sequence diagram.

Backend: POST /events/{id}/signup (400 "This event has already ended." if ended; 409 "Already signed up" on duplicate; 201 {attendee_count}), DELETE /events/{id}/signup (204), GET /events/mine (upcoming and past events the caller signed up for, soonest first), GET /events/{id}/attendees (managers only; 403 otherwise) and DELETE /events/{id}/attendees/{user_id}. Add is_signed_up to EventDetail (additive change only). Students only ever see attendee_count, never who signed up.

Frontend: a Sign up / "You're signed up ✓ · Cancel" button on the event detail page with the count updating; a "My events" page at /events/mine with Upcoming/Past tabs, linked from /events (Shabab registered /events/mine in P0; if it's missing, stop and ask). An attendee list Dialog on the manage page with a Remove action.

Acceptance tests: AT-1.3A bullets 1–2 (bullet 3, the reminder, is out of scope).

Follow CLAUDE.md and docs/team-plan.md (ownership §3.3, rules §3.4, schema §4, contracts §5, design §6). Only create or edit files I own per §3.3. If something requires changing a shared file or another owner's file, stop and tell me instead of doing it. Don't add npm/poetry dependencies. When done: run npm run build and npm run lint in frontend/, make sure the backend starts, and give me a checklist for manually verifying each acceptance test via the UI and http://localhost:8000/docs.
```

---

### 8.3 Muhammad Abeed Hassan: Clubs (E3) + General Admin controls + map pin placement

#### A1: Clubs and admin backend

```text
Implement the clubs and general-admin backend for my area (Clubs) in docs/team-plan.md: every endpoint in §5.3 except the rows marked Harris (the GET /clubs/{id} portfolio and join/leave), in routers/clubs.py (`router` and `admin_router`), routers/admin_users.py, services/clubs.py, api_types/clubs.py and api_types/admin_users.py. Club and ClubMember models already exist in models/club.py.

Details:
- POST /clubs: name (unique, case-insensitive check, 3–80 chars), description (required), category (one of: Academic, Cultural, Sports, Arts, Technology, Social, Volunteer, Other), executives (≥1 of {email, title}). Look up each email in users; unknown emails → 422 with a detail that says which email isn't registered. Add the requester as an executive (title "Founder" unless they're listed). Status pending. Return the created request.
- GET /clubs (approved only, optional q/category, with member_count and executive_count from one aggregate query), GET /clubs/requests/mine. (GET /clubs/{id}, the portfolio, is Harris's in routers/club_portfolio.py, so don't implement it.)
- Admin router (all require_admin): GET /admin/clubs?status=, POST /admin/clubs/{id}/approve (only from pending; ratified_on=today, reviewed_by/at), POST /admin/clubs/{id}/reject ({reason} required).
- routers/admin_users.py: GET /admin/users?q= (search name/email, limit 50, including the names of clubs they're an executive of). Read-only: there is no PATCH, because club admins no longer exist as a flag.
Make sure deps.get_managed_club_ids still works with your data (it reads clubs/club_members). Don't change deps.py; tell me if it needs changing.

Follow CLAUDE.md and docs/team-plan.md (ownership §3.3, rules §3.4, schema §4, contracts §5, design §6). Only create or edit files I own per §3.3. If something requires changing a shared file or another owner's file, stop and tell me instead of doing it. Don't add npm/poetry dependencies. When done: run npm run build and npm run lint in frontend/, make sure the backend starts, and give me a checklist for manually verifying each endpoint via http://localhost:8000/docs.
```

#### A2: US-3.4 Create a new club and add founding executives (#23)

```text
Implement the user-facing side of US-3.4 (issue #23) in frontend/src/features/clubs/.

- features/clubs/api.ts: typed functions for all clubs endpoints.
- pages/new-club-page.tsx (/clubs/new): name, category Select, description Textarea, and a "Founding executives" repeater (email + title rows, add/remove; you're included automatically, shown as a locked first row). Required fields (name, category, at least one executive) are highlighted inline with messages, and the club can't be submitted while they're missing. A backend 422 for an unregistered email highlights that exact row. On success: a confirmation screen "Request submitted — a general admin will review it" linking to /clubs/requests.
- pages/my-club-requests-page.tsx (/clubs/requests): your requests with Pending / Approved / Rejected badges and the rejection reason. Approved ones link to the portfolio.
- pages/clubs-page.tsx (/clubs): the directory of approved clubs (cards: name, category badge, short description, member and executive counts) with search and category filter, a "Request a new club" button, and an empty state "No clubs yet".

Design (§6): the design has no clubs screens, so reuse its patterns with **lavender** as the clubs colour. The new-club form is built like screen 04: eyebrow "Clubs · request a new club", title "Start something.", the big card, category as choice-chip Toggle pills, the executives repeater as bordered rows, and a lavender footer strip with "Submit for approval ↗". The directory is a `Page` with category filter pills and a `Table` (lavender header, member/executive counts in `font-display`, ↗). Requests use status pills: Pending = yellow, Approved = mint, Rejected = red.

Acceptance tests: AT-3.4 (main and negative case). "Ratified by the Union" in our system means approved by a general admin (A3).

Follow CLAUDE.md and docs/team-plan.md (ownership §3.3, rules §3.4, schema §4, contracts §5, design §6). Only create or edit files I own per §3.3. If something requires changing a shared file or another owner's file, stop and tell me instead of doing it. Don't add npm/poetry dependencies. When done: run npm run build and npm run lint in frontend/, make sure the backend starts, and give me a checklist for manually verifying each acceptance test via the UI and http://localhost:8000/docs.
```

#### A3: General Admin controls: club approval + user directory

```text
Implement the General Admin UI: the "Club Approval UI" component from our component diagram, plus user promotion. The /admin page and its tabs already exist from Phase 0. Fill in features/admin/clubs-tab.tsx and features/admin/users-tab.tsx only.

- clubs-tab.tsx: a status filter (Pending default / Approved / Rejected) and a table of requests (name, category, requested by, executives count, submitted at). A row opens a Dialog with the full request, including the executive list with emails and titles. Approve: confirm, then toast. The dialog then shows a hint "Make the founding executives club admins in the Users tab so they can create events" with a button that switches to the Users tab pre-filtered by the requester's email. Reject requires a reason in a Textarea. Empty state "No pending club requests".
- users-tab.tsx: debounced search, then a table (name, email, role badge, "Executive of" list, read-only). Read an optional initial search value from the URL (?tab=users&q=).
- Design (§6): both tabs are `Table`s with a lavender header, status pills (Pending = yellow, Approved = mint, Rejected = red), and dialogs built like the design's detail panel (key-value grid, full-width CTAs: "Approve ↗" default, "Reject" destructive).

Follow CLAUDE.md and docs/team-plan.md (ownership §3.3, rules §3.4, schema §4, contracts §5, design §6). Only create or edit files I own per §3.3. If something requires changing a shared file or another owner's file, stop and tell me instead of doing it. Don't add npm/poetry dependencies. When done: run npm run build and npm run lint in frontend/, make sure the backend starts, and give me a checklist for manually verifying each flow via the UI and http://localhost:8000/docs.
```

#### A4: Advertise an event with a pin (club admins, US-4.2)

```text
Implement the "advertise her events on the map with a location pin" part of US-4.2 for club admins. This is my piece of the campus map (docs/team-plan.md §5.5). Borhan owns the map page and only renders my component, so I must not edit his files.

Backend (routers/map_pins.py, api_types/map_pins.py; already registered in backend_api.py):
- GET /map/events/placeable: events (draft or published, not cancelled, not ended) in clubs the caller manages (deps.get_managed_club_ids), with current coordinates (nullable) and status.
- PATCH /map/events/{id}/location {latitude, longitude, building_id?}: deps.ensure_can_manage_club for the event's club; validate that the coordinates are within the campus bounding box (~0.02° around 52.1324, -106.6340) → 422 otherwise; update events.latitude/longitude/building_id and updated_at. Writing these three event columns is the one cross-feature write the plan allows (§3.4.2).

Frontend: implement features/map/components/pin-placement-control.tsx with exactly the frozen props { moveEventId: number | null, onDone: (saved: boolean) => void }. It's rendered inside <CampusMap>, so it can use react-leaflet's useMap / useMapEvents. Put any helpers under features/map/pin-placement/.
- For profile.isClubAdmin (manages a club) or admins only (useProfile()), render a "Place a pin" map button (a Leaflet control or an absolutely positioned Button). It opens a picker of GET /map/events/placeable (title, status, "No pin yet" badge; note that drafts appear on the public map only once published).
- Choosing an event, or receiving a non-null moveEventId, enters placement mode: a banner "Click on the map to place <title>", a draggable marker (starting at the current location if there is one), an optional building Select (GET /buildings) that snaps the marker, and Save / Cancel. Save calls PATCH, toasts and calls onDone(true). Cancel calls onDone(false). A 422 shows "That location is outside campus" and stays in placement mode.
- Design (§6): the draggable placement marker is the design's "draft pin". It's a 40px pink circle with a 2.5px ink border, a `3px 3px 0` ink shadow and an Anton "+", on a short ink stem, as an `L.divIcon` with `className: 'uh-marker'`. The placement banner is a pink strip ("Click on the map to place <title>") with a × button, like the design's quick-post panel.
- To test before Borhan's map page exists: the P0 /map placeholder already renders the slot. Otherwise use a temporary scratch route that you don't commit.

Follow CLAUDE.md and docs/team-plan.md (ownership §3.3, rules §3.4, schema §4, contracts §5, design §6). Only create or edit files I own per §3.3. If something requires changing a shared file or another owner's file, stop and tell me instead of doing it. Don't add npm/poetry dependencies. When done: run npm run build and npm run lint in frontend/, make sure the backend starts, and give me a checklist for manually verifying each flow via the UI and http://localhost:8000/docs.
```

### 8.4 Harris Massroor: Club portfolio (US-3.6, #25)

Harris owns one backlog **Must**: the club portfolio page from Fatima's epic (E3). It's the place the Union uses to judge a club's activity and standing. It's small (one read-only endpoint and one page, about 2 pts) and fully self-contained: it only **reads** the `clubs`, `club_members` and `events` tables, which already exist with seed data after P0. So Harris never waits on Abeed's club-creation form or Borhan's event form, and nobody else edits his files.

#### H1: Portfolio backend

```text
Implement GET /clubs/{id}, the club portfolio for US-3.6 (issue #25), in routers/club_portfolio.py and api_types/club_portfolio.py (I own these; Abeed owns routers/clubs.py, so don't touch it). P0 already registered my router after Abeed's.

- Declare the path param as `club_id: int` so it never collides with Abeed's /clubs/requests/mine.
- Return the ClubPortfolio contract from docs/team-plan.md §5.3 exactly (the frontend type already exists in frontend/src/features/clubs/types.ts): club fields; executives (club_members with role='executive', joined to users for full_name, ordered by joined_on); member_count (every club_members row, via COUNT); upcoming_events (published, end_time > now, soonest first) and past_events (published, end_time <= now, newest first) as {id, title, start_time}. Read the Club, ClubMember, Event and User models directly. Use a few efficient queries, not N+1.
- 404 "Club not found" if it doesn't exist, or if it isn't approved and the caller is neither the requester nor an admin (role == 'admin').
- In seed/portfolio.py (called last by `poetry run python -m backend.seed`, so the seeded clubs and events already exist): make one seeded club match the AT-3.6 scenario (3 executives, as many members as there are profiles, and 5 past published events), and add one newly approved club with no events. It must be idempotent. If there aren't enough real profiles, print what's missing instead of failing.

Follow CLAUDE.md and docs/team-plan.md (ownership §3.3, rules §3.4, schema §4, contracts §5, design §6). Only create or edit files I own per §3.3. If something requires changing a shared file or another owner's file, stop and tell me instead of doing it. Don't add npm/poetry dependencies. When done: make sure the backend starts and give me a checklist for verifying the endpoint via http://localhost:8000/docs, including the 404 cases.
```

#### H2: Portfolio page

```text
Implement the US-3.6 club portfolio page at /clubs/:id in frontend/src/features/clubs/pages/club-portfolio-page.tsx (put helpers and subcomponents under features/clubs/portfolio/). P0 already registered the route. Abeed owns the rest of features/clubs/, so don't edit his files. Put my API call in features/clubs/portfolio/api.ts.

Layout:
- A header with the club name, category badge, "Ratified <date>" and description.
- Stat tiles: Executives, Members, Past events.
- An Executives section (avatar initials, name, title).
- An Upcoming events list and a Past events list (newest first), each row showing the date and title and linking to /events/:id.
- Empty states: past events show exactly "No events recorded yet"; upcoming shows "No upcoming events".
- Pending or rejected clubs (only visible to the requester and admins) show a status banner.
- A 404 shows "Club not found" with a link back to /clubs.
- Loading skeletons and an error state with Retry, per §6. It must look right on mobile (375px).

Design (§6): use clubs **lavender**. Show a lavender strip with the category and "Ratified <date>", the Anton club name as the `Page` title, and a stat strip (Executives in lavender, Members in mint, Past events in pink, with big `font-display` numbers and mono labels). The executives section is a bordered card with yellow initial avatars and the title in mono. Events lists are bordered cards with soft row dividers, pink glyph tiles for upcoming events and grey ones for past events, and ↗ on each row.

Acceptance tests: AT-3.6 (main and edge case).

Follow CLAUDE.md and docs/team-plan.md (ownership §3.3, rules §3.4, schema §4, contracts §5, design §6). Only create or edit files I own per §3.3. If something requires changing a shared file or another owner's file, stop and tell me instead of doing it. Don't add npm/poetry dependencies. When done: run npm run build and npm run lint in frontend/, make sure the backend starts, and give me a checklist for manually verifying each acceptance test via the UI.
```

#### H3 (stretch): Join / leave a club

```text
Add membership to the club portfolio: POST /clubs/{club_id}/join and DELETE /clubs/{club_id}/join in my routers/club_portfolio.py (approved clubs only; joining twice → 409 "Already a member"; executives can't leave through this → 400). Add is_member to my ClubPortfolio response (an additive change only). Don't edit features/clubs/types.ts, since it's Abeed's file; extend the type locally in features/clubs/portfolio/ instead. On the portfolio page, add a Join / Leave button that updates the member count, with toasts. Executives see an "Executive" badge instead of the button.

Follow CLAUDE.md and docs/team-plan.md (ownership §3.3, rules §3.4, schema §4, contracts §5, design §6). Only create or edit files I own per §3.3. If something requires changing a shared file or another owner's file, stop and tell me instead of doing it. Don't add npm/poetry dependencies. When done: run npm run build and npm run lint in frontend/, make sure the backend starts, and give me a manual verification checklist.
```

After that, Harris helps with the integration pass (§9) by walking through the demo script and recording pass/fail for each acceptance test in the D2 report.

---

## 9. Integration pass (last 2 days, together)

Merge all four branches to `main`, re-run `poetry run python -m backend.seed`, then walk through this end-to-end demo script as a team:

1. A new user signs in with Google → onboarding → dashboard hub. An `ADMIN_EMAILS` user signs in → sees **Admin** in the nav. **(#26)**
2. The normal user requests the club "Chess Society" with a founding executive → sees it as Pending. **(US-3.4)**
3. The admin opens **Admin → Clubs** → approves it → the founder can now manage the club's events and pins.
4. The founder opens **Events → Manage** → creates a free event in Thorvaldson → publishes it. **(B4)**
5. The event shows up on `/events` with the Free filter **(US-1.1A, 1.2A)**, and the club's portfolio at `/clubs/:id` lists it under Upcoming, with the executives and member count **(US-3.6: Harris)**.
6. The founder opens `/map` → it's pinned at Thorvaldson → clicks the pin → side panel → "Move pin" → drags it → Save → "View details". **(US-4.1A, 4.2A: Borhan; pin placement: Abeed)**
7. Any user reports an incident → gets the `INC-…` reference → it's Pending in My reports. **(US-2.1A)**
8. The admin approves it in **Admin → Incidents** → it appears on the heat map → filter, vote, building summary "N reports from M unique reporters". **(US-2.2A, 2.3A)**

For each acceptance test in the D1 document, record pass/fail in the D2 report. Afterwards Shabab updates `CLAUDE.md` with anything that changed, and each owner deletes any leftover "Coming soon" placeholders.
