# University Hub: Test / QA Plan

CMPT 370 · Product Version 2 · Mir Shabab Hasnat, Borhan Uddin, Muhammad Abeed Hassan, Harris Massroor

This plan covers how the four of us check Product Version 2: what gets tested, who tests it, the tools and test data we use, and how bugs are reported. Section 5 holds each person's unit test cases and is where each person records their own evidence: results, screenshot and defects.

---

## 1. Introduction

University Hub is a FastAPI backend and a React frontend that share one Supabase database. Our quality assurance combines **preventive** checks (catching problems before code reaches `main`) and **detective** checks (finding problems in code that's already written):

| Strategy | Type | What we do |
|---|---|---|
| Static checks | Preventive | `npm run lint` (ESLint) and `npm run build` (TypeScript) must pass, and the backend must start, before any merge request is merged. |
| Unit testing | Detective | Automated pytest tests for business rules and request validation, called directly with fixed inputs. |
| Integration testing | Detective | Automated pytest tests that call each endpoint through the real FastAPI app (routing, role checks, database queries and response shape together). |
| Code review and inspection | Preventive | Every merge request is reviewed by a teammate before merging (for example, the reviews of MR !13 and the `feat/map` MR this week). Each person also inspects another person's code (section 4). |
| Acceptance testing | Detective | The D1 acceptance tests (AT-x.x) run by hand in the browser on the merged `main`, with pass/fail recorded (section 6). |
| Regression testing | Detective | All of the above re-run on `main` after the last merge and before the demo (section 7). |

Everyone tests the features they wrote (section 4), so the person who knows the rules best writes the test cases, and a different person inspects that code.

---

## 2. Scope

### 2.1 In scope: functional (user stories and features)

"Unit" and "Integration" are automated pytest tests. "Acceptance" is a manual browser test from section 6. "System" is a manual end-to-end flow across features.

| Issue | Story / feature | Implemented by | Tested by | Test levels | Acceptance test |
|---|---|---|---|---|---|
| #26 | Sign up, roles (user / admin) and the three-step setup wizard | Shabab | Shabab | Unit, Integration, Acceptance | AT-S1 to AT-S3 |
| #4 | US-2.1A Structured incident report | Shabab | Shabab | Unit, Integration, Acceptance | AT-2.1A (positive, negative) |
| #6 | US-2.2A Incident heat map with filters, voting, moderation, resolution status | Shabab | Shabab | Unit, Integration, Acceptance | AT-2.2A (main, edge) |
| (new) | US-2.3A Unique reporters vs total reports | Shabab | Shabab | Integration, Acceptance | AT-2.3A (main, privacy) |
| (new) | "Incident now" instant signals (12 h window, 10 min cooldown) | Shabab | Shabab | Integration, Acceptance | AT-S4 |
| (new) | Map dashboard (pins, search, filters, heat layer, building labels) | Shabab, Harris | Shabab | Acceptance | AT-S5 |
| #14 | US-1.1A Browse upcoming events | Borhan | Borhan | Unit, Integration, Acceptance | AT-1.1A |
| #15 | US-1.2A Filter events by free / paid + search | Borhan | Borhan | Unit, Integration, Acceptance | AT-1.2A |
| (new) | Event management backend (create, publish, edit, cancel) | Borhan | Borhan | Unit, Integration | covered by AT-A3 |
| #11 | US-4.1A Campus map (`GET /map/events`, `/map` page, date filter) | Borhan | Borhan | Integration, Acceptance | AT-4.1 (main, edge) |
| #12 | US-4.2A Interactable event pins (side panel, refresh, Move pin) | Borhan | Borhan | Acceptance | AT-4.2 (main, edge) |
| (data) | Building coordinates corrected from OpenStreetMap | Borhan | Borhan | Acceptance | AT-B1 |
| #23 | US-3.4 Create a club and add founding executives | Abeed | Abeed | Unit, Integration, Acceptance | AT-3.4 (main, negative) |
| (new) | General admin: club review queue, approve / reject, user directory | Abeed | Abeed | Integration, System | AT-A1, AT-A2 |
| (new) | Event create / edit / manage pages for club executives | Abeed | Abeed | Acceptance | AT-A3 |
| (new) | US-4.2 Advertise an event with a pin (place / move pin) | Abeed | Abeed | Integration, Acceptance | AT-A4 |
| #25 | US-3.6 Club portfolio page | Harris | Harris | Integration, Acceptance | AT-3.6 (main, edge) |
| (stretch) | Join / leave a club, admin removes a member | Harris | Harris | Integration | – |
| (stretch) | US-1.3A Event RSVP ("I'm Going"), My Events, event lifecycle (ended / cancelled) | Harris | Harris | Unit, Integration, Acceptance | AT-1.3A bullets 1–2 |
| (new) | Building labels, building search and building outlines | Harris | Harris | Acceptance | AT-H2 |

### 2.2 In scope: non-functional

| Requirement | Owner | How it is checked |
|---|---|---|
| **Authentication:** every endpoint except `/health` needs a valid `Authorization: Bearer` token | Shabab (`auth.py`, `deps.py`) | Integration: a request with no profile gets 403; a token for a deleted Supabase user gets 401, not 500 |
| **Authorization:** the three roles (team plan §2) | Each owner, for their own endpoints | Integration: a normal user calling an admin or club-manager endpoint gets 403 |
| **Privacy:** incident responses never reveal the reporter | Shabab | Integration: `GET /incidents/{id}` has no reporter id, name or email |
| **Validation:** bad input gives 422 naming the field | Each owner | Unit tests on each `api_types` model |
| **Performance:** lists load in under 2 s with seed data | Each owner | Manual: Network tab in Chrome DevTools |
| **Usability / design:** team plan §6 (loading, empty, error and data states; works at 375 px wide) | Each owner | Manual: DevTools device mode |
| **Maintainability:** code passes lint and type checks | Everyone | `npm run lint` and `npm run build` with no errors |

### 2.3 Out of scope

- **Google sign-in and Supabase themselves.** They're third-party services. We only test that our API rejects requests without a valid session.
- **Features out of scope in the team plan:** event reminders and notifications, room bookings, budgets, expenses, elections, poster upload.
- **Automated frontend tests.** No frontend test runner is installed, and the team plan forbids new packages without agreement. The frontend is covered by lint, build and the manual acceptance tests.
- **Load testing, mobile apps and older browsers.** We test in current Chrome and Edge only.
- **The real Postgres database in automated tests.** Tests use an in-memory SQLite database (section 3.4). Postgres-only behaviour, such as the pgbouncer connection settings, is covered by the manual acceptance tests on Supabase.

---

## 3. Test methodology

### 3.1 Test deliverables

1. This QA plan (`docs/qa-plan.md`), owned by the group.
2. Automated test files in `backend/tests/`, one or more per person (section 4).
3. Unit testing evidence (section 5): test cases, test data, a screenshot of `pytest -v` for your files, and defects found and resolved. Each person fills in their own part.
4. Acceptance test results (section 6): pass/fail for every AT, filled in during the regression pass.
5. Bug reports as GitLab issues (section 3.6).

### 3.2 Test levels and approach

| Level | What it checks | How | When |
|---|---|---|---|
| **Unit** | Pure rules and request validation, for example `is_free`, `is_happening_now`, `severity_from_votes`, "end time after start time" and "at least one executive" | pytest, calling the function or Pydantic model directly with fixed inputs | While coding |
| **Integration** | One endpoint end to end: route, role check, database query and response shape (team plan §5) | pytest + `httpx.AsyncClient` against the real FastAPI app, with an in-memory database and a signed-in user swapped in | Before opening a merge request |
| **System** | A flow across features, for example an admin approves a club, its executive publishes an event, and the event appears on the map | Manual, in the browser with seed data | After merging to `main` |
| **Acceptance** | Each D1 acceptance test, with pass/fail recorded | Manual script (section 6), demoed to the TA | Before the demo |
| **Regression** | Everything above again | pytest + lint/build + section 7 | After the last merge and before the demo |

**Test case design.** For each rule we test a normal value, a boundary value and an invalid value (equivalence partitioning and boundary value analysis). For each endpoint we test the success case, each role that must be refused, and a missing or not-found id. Black-box cases come from the API contracts (team plan §5) and the D1 acceptance tests. White-box cases come from reading each `if` in the service code, so every branch that raises an error has a test.

### 3.3 Test tools

| Purpose | Tool |
|---|---|
| Backend unit and integration tests | pytest, pytest-asyncio, httpx (`AsyncClient` + `ASGITransport`), aiosqlite. Installed as dev dependencies with `poetry install` |
| Frontend static checks | ESLint (`npm run lint`), TypeScript (`npm run build`) |
| Manual API testing | Swagger UI at http://localhost:8000/docs |
| Manual UI testing | Chrome DevTools: device mode at 375 px, Network tab, Console |
| Database checks | Supabase SQL Editor |
| Bug tracking | GitLab Issues with `bug` and severity labels, on the issue board |
| Code review | GitLab merge requests, plus Claude Code for the LLM-assisted inspection |

### 3.4 Test data

- **Automated tests use their own data, not the shared database.** Each test file builds an in-memory SQLite database with `Base.metadata.create_all(..., tables=app_tables())`, adds the users, clubs, events and reports it needs, and overrides `get_db` and `get_current_user`, so no Supabase project or Google sign-in is needed. This is the pattern already used in `test_users_api.py`, `test_signals_api.py` and `test_clubs_api.py`; copy the `env` fixture from one of them. Because every test gets a fresh database, tests never affect each other or the shared data.
- **Fixed clock.** Time-based tests build their times from a fixed `NOW = 2026-10-20 12:00 UTC`, passed into functions that take a `now` argument (for example `is_happening_now`), or set events relative to the real current time with large margins (for example "starts in 2 days"), so results never depend on the day the test runs.
- **Manual tests use the seed data:** `poetry run python -m backend.seed` loads buildings, incident categories, clubs, events and incidents. After pulling the `feat/map` changes, run `backend/sql/2026-11-10-borhan-building-coordinates.sql` once on your own Supabase so existing events sit at the corrected building positions.
- **Known issue:** the seed uses fixed event dates, so seeded events disappear from the lists once they've passed. Before the regression pass, Shabab moves them forward (after posting in the group chat): `update events set start_time = start_time + interval '7 days', end_time = end_time + interval '7 days';`

### 3.5 Rules

1. **Test your own features, in your own test files** (section 4). Never edit someone else's test file, even to fix a failing test: open a bug for them instead.
2. **Tests never depend on each other or on today's date.** Each test sets up its own data.
3. **A failing test blocks the merge.** Fix the code or the test before merging; never skip or delete it.
4. **A fixed bug gets a test** that would have caught it.
5. **Run before you push:** `poetry run pytest -v` in `backend/`, and `npm run build && npm run lint` in `frontend/`.
6. **Bugs in someone else's code are reported, not fixed** (team plan §3.3). Open a GitLab issue (section 3.6) and assign the owner.
7. **No new packages.** The test dependencies are already in `pyproject.toml`; nobody else runs `poetry add`, `poetry lock` or `poetry update`.

### 3.6 Bug reporting

Every bug becomes a GitLab issue labelled `bug` plus a severity label, assigned to the owner of the file (team plan §3.3). An issue has: a title, the story affected (for example "#15 US-1.2A"), steps to reproduce, expected result, actual result, a screenshot or error output, severity, and who found it.

| Label | Meaning | Example | Fix by |
|---|---|---|---|
| `sev::critical` | App won't start, data is lost, or a role check is bypassed | A normal user can publish another club's event | Immediately; blocks every merge |
| `sev::high` | A Must story's acceptance test fails | The Free filter shows a paid event | Before the demo |
| `sev::medium` | Works, but wrong in some cases | Event pins sit 300 m from their building | This version if time allows |
| `sev::low` | Cosmetic | A badge is misaligned at 375 px | When convenient |

**Lifecycle on the GitLab board:** **To Do** (the finder opens it and assigns the owner) → **Doing** (the owner fixes it on a branch and adds a test that fails without the fix) → **Test** (merged with `Closes #<issue>` in the MR) → **Done** (the finder re-tests; if it still fails, it goes back to Doing with a comment).

---

## 4. Division of work

You test the features you implemented and inspect someone else's code. Nobody inspects their own code.

| Person | Tests the features | Test files (`backend/tests/`) | Manual tests (section 6) | Inspects the code of |
|---|---|---|---|---|
| **Mir Shabab Hasnat** | Roles and setup wizard (#26), incidents E2A, "Incident now" signals, map dashboard | `test_users_api.py` (exists), `test_signals_api.py` (exists), `test_incidents_api.py` (new) | AT-S1 to AT-S5, AT-2.1A, AT-2.2A, AT-2.3A | Muhammad Abeed Hassan |
| **Borhan Uddin** | Events E1A and the event management backend, campus map core E4, building coordinates | `test_events_api.py` (new), `test_map_api.py` (new) | AT-1.1A, AT-1.2A, AT-4.1, AT-4.2, AT-B1 | Mir Shabab Hasnat |
| **Muhammad Abeed Hassan** | Clubs E3, general admin controls, event management pages, pin placement | `test_clubs_api.py` (exists, add the missing cases) | AT-3.4, AT-A1 to AT-A4 | Harris Massroor |
| **Harris Massroor** | Club portfolio US-3.6, join / leave, event RSVP and lifecycle, building labels / search / outlines | `test_club_portfolio_api.py` (new), `test_event_signups_api.py` (new) | AT-3.6, AT-1.3A, AT-H1, AT-H2 | Borhan Uddin |

Each person works on their own branch, `test/<name>` (for example `test/borhan`), created from `main` after the test-setup MR (`test/qa-plan`, which adds pytest and this plan) is merged. Rebase on `origin/main` before opening your MR.

---

## 5. Unit testing evidence

**Approach.** Each person writes automated pytest tests for their rules (unit) and endpoints (integration), using the test design in section 3.2 and the data approach in section 3.4. The cases below come from the API contracts (team plan §5), the D1 acceptance tests and the service code; add rows as you write more tests.

**What each person adds to their section:**
1. Fill in the **Result** column (Pass / Fail) for every row.
2. Paste a screenshot of `poetry run pytest -v tests/<your files>` (run in `backend/`) as proof of success. Optionally also save a report with `poetry run pytest -v --junitxml=../docs/qa/<name>-results.xml tests/<your files>`.
3. List the defects your tests or reviews found and how each was resolved.

Rows marked **(existing)** are already covered by a test in the repo; just confirm they pass and record the test name.

### 5.1 Mir Shabab Hasnat: Roles, setup wizard, incidents (E2A), signals

Files under test: `auth.py`, `deps.py`, `routers/users.py`, `api_types/users.py`, `routers/incidents.py`, `services/incidents.py`, `api_types/incidents.py`, `routers/signals.py`, `services/signals.py`.
Test files: `test_users_api.py`, `test_incidents_api.py`, `test_signals_api.py`.

| ID | Story | Unit / endpoint | Test data | Expected result | Result |
|---|---|---|---|---|---|
| UT-S1 | #26 | `POST /users/me` | email listed in `ADMIN_EMAILS` (listed in a different letter case) | `role = "admin"` | Pass |
| UT-S2 | #26 | `POST /users/me` | email not listed | `role = "user"` | Pass |
| UT-S3 | #26 | `get_current_profile` (via `GET /incidents/mine`) | valid token, no profile row | 403 "Complete onboarding first" | Pass |
| UT-S4 | #26 | `GET /users/me` | existing user; email added to `ADMIN_EMAILS`, then removed again | promoted to admin; stays admin after removal (never demoted) | Pass |
| UT-S5 | #26 | `UserCreate` model | `campus_role = "staff"` / `"student"`, `year_of_study = "2"` | year cleared to `null` / kept | Pass |
| UT-S6 | #26 | `UserCreate` model | `interests = ["Sports", "Juggling"]` | 422 "Unknown interest: Juggling" | Pass |
| IT-S1 | #26 | `POST /users/me` | wizard fields, name with extra spaces, a repeated interest | 201, trimmed name, interests de-duplicated, `onboarded_at` set (`test_new_account_finishes_the_wizard_in_one_post`) | Pass |
| IT-S2 | #26 | `PATCH /users/me` | profile with `onboarded_at = null` | `onboarded_at` set once (`test_existing_profile_is_sent_through_the_wizard_once`) | Pass |
| IT-S2b | #26 | `POST /users/me` | blank name, unknown campus role, unknown interest, year "9"; only a name | 422 for each; only a name gives 201 (`test_wizard_validation`) | Pass |
| IT-S3 | #26 | `POST /users/me` | profile already exists | 409 | Pass |
| UT-S7 | US-2.1A | `incident_reference` | id = 123, id = 1 | `"INC-000123"`, `"INC-000001"` | Pass |
| UT-S8 | US-2.1A | `IncidentCreate` model | description of 9 characters (boundary), 9 characters padded with spaces, 10 characters | 422 on `description`, 422, accepted | Pass |
| UT-S9 | US-2.1A | `IncidentCreate` model | `occurred_at` = tomorrow / now + 4 min | 422 "Incident time can't be in the future" / accepted (5 min clock allowance) | Pass |
| UT-S10 | US-2.1A | `IncidentCreate` model | latitude 0.03° off campus, longitude 0.03° off, latitude 0.019° (just inside) | 422 "Location must be on campus", 422, accepted | Pass |
| UT-S11 | US-2.2A | `severity_from_votes` | (`medium`, +5), (`medium`, +4), (`medium`, −5), (`medium`, −4), (`high`, +7), (`low`, −9), (`low`, +12) | `high`, `medium`, `low`, `medium`, `high` (clamped), `low` (clamped), `medium` (one level only) | Pass (7 cases) |
| UT-S12 | US-2.2A | `HEAT_WEIGHT` | severity low / medium / high | 0.4 / 0.7 / 1.0 | Pass |
| UT-S13 | US-2.2A | `VoteIn` model | values −1, 0, 1 / 2, −2 | accepted / 422 | Pass |
| IT-S4 | US-2.1A | `POST /incidents`, then `GET /incidents/mine` | valid report | 201, `moderation_status = "pending"`, reference `INC-…` matching the id; listed as pending in My reports | Pass |
| IT-S5 | US-2.1A | `POST /incidents` | `category_id = 999` | 422 with `loc = ["body", "category_id"]` | Pass |
| IT-S6 | US-2.1A | `GET /incidents/mine` | 2 reports by me, 1 by someone else | only my 2, newest first | Pass, after fixing defect 5 |
| IT-S7 | US-2.2A | `GET /incidents/heatmap` | 1 approved (high), 1 pending | only the approved point, weight 1.0 | Pass |
| IT-S8 | US-2.2A | `GET /incidents/heatmap?severity=high&category_id=2` | one matching both, one wrong category, one wrong severity | only the report matching both filters (AND) | Pass |
| IT-S9 | US-2.2A | `GET /incidents/heatmap?from=…&to=…` | reports 2 and 20 days old, last-7-days range / `from` after `to` | only the 2-day-old report / 422 | Pass |
| IT-S10 | US-2.2A | `PUT /incidents/{id}/vote` | same user votes +1 twice, changes to −1, then 0 | score 1, 1, −1, 0; vote counted once, 0 removes it | Pass |
| IT-S11 | US-2.2A | `PUT /incidents/{id}/vote` ×5 | 5 users vote +1 on a `medium` report | stays `medium` for votes 1–4, becomes `high` at the 5th; `reported_severity` unchanged | Pass |
| IT-S12 | US-2.3A | `GET /incidents/summary?building_id=1` | 25 reports from 1 user + 5 from 5 users, plus 1 in another building and 1 pending | `total_reports = 30`, `unique_reporters = 6` | Pass |
| IT-S13 | Privacy | `GET /incidents/{id}`, `/incidents/heatmap`, `/incidents`, `/incidents/summary` | a report by Sam, viewed by Kai | no response has a reporter field or Sam's id, name or email | Pass |
| IT-S14 | Roles | `POST /admin/incidents/{id}/approve`, `GET /admin/incidents`, `DELETE /admin/incidents/{id}` | as a normal user / as admin | 403 for all three / approve gives 200 `approved` | Pass |
| IT-S15 | US-2.2A | `PATCH /admin/incidents/{id}/status` | pending report / approved report / status `"closed"` | 409 "Approve this report before tracking its status" / 200 / 422 (also `test_admin_sets_incident_status`) | Pass |
| IT-S16 | US-2.2A | `DELETE /admin/incidents/{id}` | as admin, then again | 204; gone from heat map and detail (404); second delete 404 | Pass |
| IT-S17 | Signals | `POST /signals` then `GET /signals` | on-campus point | shown immediately, gone after 12 h (`test_signal_is_created_instantly_and_shown_for_12_hours`) | Pass |
| IT-S18 | Signals | `POST /signals` twice in 10 min | same kind / other kind | 429 with `retry_after` / 201 (`test_cooldown_per_kind`) | Pass |
| IT-S19 | Signals | `POST /signals` | point off campus | 422 (`test_signal_must_be_on_campus`) | Pass |

**Proof of success:** 40 automated tests, 40 passed in 1.4 s (10 in `test_users_api.py`, 26 in `test_incidents_api.py`, 4 in `test_signals_api.py`). New tests are named after their ID, for example `test_ut_s11_…` or `test_it_s13_…`.

- Full `pytest -v` output: [`docs/qa/shabab-pytest-output.txt`](qa/shabab-pytest-output.txt)
- Generated JUnit report: [`docs/qa/shabab-results.xml`](qa/shabab-results.xml)
- Reproduce: `cd backend && poetry run pytest -v tests/test_users_api.py tests/test_incidents_api.py tests/test_signals_api.py`
- Static checks on the same commit: `npm run lint` (no errors) and `npm run build` (built successfully).
- Screenshot: *(paste a screenshot of the command above)*

**Defects found and resolved:**

| # | Defect | Found by | Severity | Status |
|---|---|---|---|---|
| 1 | Creating a profile for a Supabase user that had been deleted crashed with 500 | Manual testing | high | Fixed: returns 401 (commit 82f426e) |
| 2 | A stored browser session for a deleted Supabase user stayed signed in and every request failed | Manual testing | high | Fixed: the session is signed out (300d90e) |
| 3 | The `INITIAL_SESSION` auth event let an unchecked session through before verification | Code review | medium | Fixed (c8b8b57) |
| 4 | Google sign-in silently reused the last account, so you couldn't switch accounts | Manual testing | low | Fixed: always shows the account picker (d1e9769) |
| 5 | Reports created at the same moment came back in an arbitrary order in My reports, the heat map, the incident list and the moderation queue, because they were sorted by time only. It happens with seeded reports, which all share one timestamp | IT-S6 (failed: `[1, 2] != [2, 1]`) | low | Fixed: newest id breaks ties in all four queries; IT-S6 now passes (6a07e17) |

### 5.2 Borhan Uddin: Events (E1A), event management backend, campus map core (E4)

Files under test: `services/events.py`, `api_types/events.py`, `routers/events.py`, `routers/map.py`, `api_types/map.py`, `seed/buildings.py`.
Test files: `test_events_api.py`, `test_map_api.py`.

| ID | Story | Unit / endpoint | Test data | Expected result | Result |
|---|---|---|---|---|---|
| UT-B1 | US-1.2A | `is_free` | cost = 0, 0.00, `None` | `True` | |
| UT-B2 | US-1.2A | `is_free` | cost = 0.01, 25 | `False` | |
| UT-B3 | US-1.1A | `is_happening_now` | start = NOW − 30 min, end = NOW + 1 h | `True` | |
| UT-B4 | US-1.1A | `is_happening_now` | start = NOW exactly / end = NOW exactly (boundaries) | `True` / `False` | |
| UT-B5 | Manage events | `EventWrite` model | `end_time = start_time` | 422 "End time must be after the start time" | |
| UT-B6 | Manage events | `EventWrite` model | cost = −5 | 422 on `cost` | |
| UT-B7 | Manage events | `EventWrite` model | `title = "   "` | 422 on `title` | |
| UT-B8 | Manage events | `EventWrite` model | `poster_url = "ftp://x"` | 422 "Poster URL must start with http:// or https://" | |
| UT-B9 | US-1.2A | `_escape_like` | `q = "50%_off"` | `%` and `_` escaped, so they match literally | |
| IT-B1 | US-1.1A | `GET /events` | 1 published future, 1 draft, 1 ended, 1 cancelled | only the published future event | |
| IT-B2 | US-1.2A | `GET /events?cost=free` / `?cost=paid` | 3 free, 2 paid | exactly 3, all `is_free = true` / exactly 2 | |
| IT-B3 | US-1.2A | `GET /events?q=CHESS` | "Chess Lessons", "Board Games" | only "Chess Lessons" (case-insensitive) | |
| IT-B4 | US-1.1A | `GET /events/{id}` as a normal user | a draft event | 404 | |
| IT-B5 | Manage events | `POST /events` as a normal user | valid body | 403 | |
| IT-B6 | Manage events | `POST /events` as a club executive | valid body | 201, `status = "draft"` | |
| IT-B7 | Manage events | `POST /events/{id}/publish` then `/cancel` | the executive's draft | `published`, then `cancelled`; gone from `GET /events` | |
| IT-B8 | Manage events | `PUT /events/{id}` as an executive of a different club | valid body | 403 | |
| IT-B9 | Manage events | `GET /events/managed` | executive of club A; events in clubs A and B | only club A's events, all statuses | |
| IT-B10 | US-4.1A | `GET /map/events` | event with its own coordinates, event with only a building, event with neither | first two returned (the second with the building's coordinates); third left out | |
| IT-B11 | US-4.1A | `GET /map/events` | 1 draft, 1 cancelled, 1 ended, 1 published future | only the published future event | |
| IT-B12 | US-4.1A | `GET /map/events?from=…&to=…` | event that started before `from` but is still running | included (overlap, not containment) | |
| IT-B13 | US-4.1A | `GET /map/events?from=X&to=X` | `to` equal to `from` | 422 "'to' must be after 'from'" | |
| IT-B14 | US-4.2A | `GET /map/events` | executive of the event's club / normal user | `can_manage = true` / `false` | |

**Proof of success:** *(Borhan: screenshot of `pytest -v` for both files)*

**Defects found and resolved:**

| # | Defect | Found by | Severity | Status |
|---|---|---|---|---|
| 1 | 10 of 13 seeded buildings were 100–726 m from the real building (Engineering was south of College Drive), so every event and pin in them was misplaced | Code review against the OpenStreetMap outlines | medium | Fixed: coordinates from OpenStreetMap + a one-off SQL to move existing events (9089b4f, fa8a81b) |
| 2 | `GET /map/events` was empty and the `/map` page was a placeholder, so a pin saved with "Place a pin" vanished | Manual testing (reported by Abeed) | high | Fixed: B5–B7 implemented; the page refetches after a save (aa608dc, 336a033) |
| 3 | `/map?event=ID` deep-link code could never run, because `/map?event=` redirects to the dashboard | Code review of the `feat/map` MR | low | Fixed: dead code removed (6edcad6) |
| 4 | The building-coordinates SQL file starts with a hidden UTF-8 byte-order mark, which `psql` can reject | Code review | low | Open |
| | *(add any found by your new tests)* | | | |

### 5.3 Muhammad Abeed Hassan: Clubs (E3), general admin, event management pages, pin placement

Files under test: `routers/clubs.py`, `services/clubs.py`, `api_types/clubs.py`, `routers/admin_users.py`, `routers/map_pins.py`, `api_types/map_pins.py`.
Test file: `test_clubs_api.py`.

| ID | Story | Unit / endpoint | Test data | Expected result | Result |
|---|---|---|---|---|---|
| UT-A1 | US-3.4 | `ClubRequestCreate` model | `executives = []` | 422 (at least one executive) | |
| UT-A2 | US-3.4 | `ClubRequestCreate` model | blank name | 422 on `name` | |
| UT-A3 | US-3.4 | `ClubRequestCreate` model | 21 executives (boundary: max 20) | 422 on `executives` | |
| IT-A1 | US-3.4 | `POST /clubs` | valid request | 201, `status = "pending"`, requester added as executive **(existing:** `test_create_request_pending_with_requester_as_founder`**)** | |
| IT-A2 | US-3.4 | `POST /clubs` | executive email not registered | 422 naming that email **(existing:** `test_validation_and_unknown_email`**)** | |
| IT-A3 | US-3.4 | `POST /clubs` | a club name already taken / resubmitted after a rejection | 409 / 201 **(existing:** `test_duplicate_name_409_and_resubmit_after_reject`**)** | |
| IT-A4 | Admin | `POST /admin/clubs/{id}/approve` | pending club | `approved`, `ratified_on` = today, `reviewed_by` set **(existing:** `test_admin_review_flow_and_roles`**)** | |
| IT-A5 | Admin | `POST /admin/clubs/{id}/reject` | no reason / with reason | 422 / reason shown to the requester **(existing:** `test_reject_stores_reason_for_requester`**)** | |
| IT-A6 | Roles | `GET /admin/clubs` | as a normal user | 403 | |
| IT-A7 | Admin | `GET /admin/users` | as admin | read-only user directory **(existing:** `test_admin_users_directory_is_read_only`**)** | |
| IT-A8 | US-3.4 | `GET /clubs?category=…&q=…` | mixed approved and pending clubs | only approved clubs matching the filters **(existing:** `test_directory_filters`**)** | |
| IT-A9 | Roles | `GET /users/me` | executive of a pending club, then of an approved club | `is_club_admin` false, then true **(existing:** `test_executive_manages_club_once_it_is_approved`**)** | |
| IT-A10 | US-4.2 | `PATCH /map/events/{id}/location` | executive of a different club | 403 **(existing:** `test_pin_placement_permissions_and_validation`**)** | |
| IT-A11 | US-4.2 | `PATCH /map/events/{id}/location` | the event's executive, point on campus | 200; event coordinates updated | |
| IT-A12 | US-4.2 | `PATCH /map/events/{id}/location` | point off campus / unknown `building_id` | 422 / 422 | |
| IT-A13 | US-4.2 | `GET /map/events/placeable` | as a normal user | 403 "Club executives only" | |

**Proof of success:** *(Abeed: screenshot of `pytest -v tests/test_clubs_api.py`)*

**Defects found and resolved:** *(Abeed to fill)*

| # | Defect | Found by | Severity | Status |
|---|---|---|---|---|
| | | | | |

### 5.4 Harris Massroor: Club portfolio (US-3.6), join / leave, event RSVP and lifecycle

Files under test: `routers/club_portfolio.py`, `api_types/club_portfolio.py`, and the RSVP / lifecycle code Harris added to `routers/events.py` and `services/events.py` (`sign_up`, `is_signed_up`, `list_my_events`, the ended-event edit check, cancelled-event visibility).
Test files: `test_club_portfolio_api.py`, `test_event_signups_api.py`.

| ID | Story | Unit / endpoint | Test data | Expected result | Result |
|---|---|---|---|---|---|
| IT-H1 | US-3.6 | `GET /clubs/{id}` | approved club with 3 executives | portfolio lists the 3 executives | Pass |
| IT-H2 | US-3.6 | `GET /clubs/{id}` as a normal user | pending club | 404 | Pass |
| IT-H3 | US-3.6 | `GET /clubs/{id}` as the requester / as an admin | own pending club | 200 / 200 | Pass |
| IT-H4 | US-3.6 | `member_count` | 3 executives + 4 members | 7 (executives included) | Pass |
| IT-H5 | US-3.6 | `upcoming_events` / `past_events` | 2 future, 5 past published, 1 draft | 2 upcoming; 5 past, newest first; the draft never shown | Pass |
| IT-H6 | US-3.6 | `GET /clubs/9999` | id doesn't exist | 404 | Pass |
| IT-H7 | Join | `POST /clubs/{id}/join` | approved club / pending club / already a member | 200 / 404 / 409 "Already a member" | Pass |
| IT-H8 | Leave | `DELETE /clubs/{id}/join` | a member / an executive / not a member | 200 / 400 "Executives cannot leave…" / 409 "Not a member" | Pass |
| IT-H9 | Members | `DELETE /clubs/{id}/members/{user}` | as admin on a member / on an executive / as a normal user | 200 / 400 / 403 | Pass |
| IT-H10 | US-1.3A | `POST /events/{id}/signup` | published future event | 200, `attendee_count` + 1; `GET …/signup` returns `true` | Pass |
| IT-H11 | US-1.3A | `POST /events/{id}/signup` twice | same user | counted once | Pass |
| IT-H12 | US-1.3A | `POST /events/{id}/signup` | draft / cancelled / ended event | 404 / 409 / 409 | Pass |
| IT-H13 | US-1.3A | `GET /events/mine` | signed up for an upcoming, an ended and a cancelled event | all 3 returned, newest first | Pass |
| IT-H14 | Lifecycle | `PUT /events/{id}` | an event that has already ended | 409 "…can no longer be edited" | Pass |
| IT-H15 | Lifecycle | `GET /events/{id}` | cancelled event, as a user who signed up / who didn't / as its executive | 200 / 404 / 200 | Pass |

**Proof of success:** [pytest screenshot](qa/harris-pytest-proof.png), [JUnit XML](qa/harris-results.xml), and [runtime validation report](qa/harris-runtime-validation-report.md). Focused command: `poetry run pytest -v tests/test_club_portfolio_api.py tests/test_event_signups_api.py` — **15 passed in 6.70 s**. Full backend regression: **32 passed in 9.97 s**.

**Peer inspection completed:** Harris reviewed Borhan's `services/events.py`, `routers/map.py`, `api_types/map.py`, and `seed/buildings.py`. No new defect was found. Findings and scope are recorded in [Harris's runtime validation report](qa/harris-runtime-validation-report.md).

**Manual evidence:** [AT-3.6 completed portfolio](qa/harris-at-3.6-pass.png), [AT-3.6 empty state](qa/harris-at-3.6-empty-state.png), [AT-1.3A RSVP](qa/harris-at-1.3a-rsvp.png), [AT-1.3A My Events](qa/harris-at-1.3a-my-events.png), [AT-H1 cancelled](qa/harris-at-h1-cancelled-event.png), [AT-H1 in My Events](qa/harris-at-h1-cancelled-in-my-events.png), [AT-H1 ended](qa/harris-at-h1-ended-event.png), [AT-H2 PAC outline](qa/harris-at-h2-building-search.png), [NF-1 portfolio](qa/harris-nf-1-mobile-portfolio.png), and [NF-1 My Events](qa/harris-nf-1-mobile-my-events.png).

**Defects found and resolved:**

| # | Defect | Found by | Severity | Status |
|---|---|---|---|---|
| 1 | MR !13 conflicted with `main` (the quick-report flow had been removed) and mixed three features in one MR | Code review | high | Fixed: rebased and split into three MRs |
| 2 | Building outlines were fetched from Nominatim in each user's browser without an identifying User-Agent, and fuzzy name matching could pick the wrong building | Code review | medium | Fixed: outlines checked in as GeoJSON, fetched once by a script with a User-Agent (8a844a2) |
| 3 | Cancelled events became visible to every user | Code review | medium | Fixed: visible only to managers and people who signed up (e80f77b) |
| 4 | A second copy of the building icon table, hard-coded hex colours, and clicks within 45 m of a building hijacked empty-map clicks | Code review | low | Fixed: shared `lib/building-icons.ts`, design tokens, select by label only |
| 5 | The edit form allowed an end time before the start time (only the backend rejected it) | Code review | low | Fixed: checked in the form (e80f77b) |
| 6 | The live portfolio seed scenario had 1 executive and 3 past events, but AT-3.6 expects 3 executives and 5 past events | Manual acceptance test | medium | Fixed: `backend/seed/portfolio.py` now creates three real-user executives, five published past events, and an empty-state club; AT-3.6 re-tested and passed |
| | *(add any found by your new tests)* | | | |

---

## 6. Acceptance tests (manual)

Run on the merged `main` with seed data, in Chrome. Record **Pass / Fail** and, for a fail, the GitLab issue number. Each owner runs their own rows; for the D1 tests use the exact wording of the D1 document.

| ID | Owner | Steps | Expected result | Result |
|---|---|---|---|---|
| AT-S1 | Shabab | Sign in with a new Google account | Setup wizard (3 steps), then the dashboard | |
| AT-S2 | Shabab | Sign in with an `ADMIN_EMAILS` account | **Admin** appears in the nav | |
| AT-S3 | Shabab | Visit `/admin` as a normal user | Redirected; `GET /admin/clubs` in Swagger returns 403 | |
| AT-2.1A | Shabab | Report an incident with all fields / with a missing category | `INC-…` reference, Pending in My reports / inline error, entered values kept | |
| AT-2.2A | Shabab | Admin approves the report → heat map → filter by severity and date → vote | Point appears; filters combine; severity shifts at ±5 net votes | |
| AT-2.3A | Shabab | Open the building summary for the seeded building | "30 reports from 6 unique reporters"; no reporter names shown | |
| AT-S4 | Shabab | Press **Incident now** twice | First adds a heat point; second is blocked with a countdown | |
| AT-S5 | Shabab | Dashboard: search "Arts", filter chips, heat toggle, Re-center | Results and pins narrow correctly; map follows the user | |
| AT-1.1A | Borhan | Open `/events` | Only published, not-ended events; poster or placeholder, date, location, cost, attendee count, club link, "Happening now" pill | |
| AT-1.2A | Borhan | Free / Paid toggle and search "chess" | 3 free / 2 paid in the seed scenario; search is case-insensitive | |
| AT-4.1 | Borhan | Open `/map`; switch Today / This week / All upcoming | Pins in design colours at the right buildings; filter narrows them; "No events available" when empty | |
| AT-4.2 | Borhan | Click a pin → side panel → View details; press Refresh | Panel shows the event; refresh keeps the selection | |
| AT-B1 | Borhan | Create an event in the Engineering Building | Pin sits on the Engineering building (NE of the core on Campus Drive) | |
| AT-3.4 | Abeed | Request a club with a founding executive / with an unregistered executive email | Pending in My requests / inline error naming the email | |
| AT-A1 | Abeed | Admin → Clubs: approve one request, reject one with a reason | Approved club appears in `/clubs`; requester sees the reason | |
| AT-A2 | Abeed | Admin → Users: search for a user | Read-only directory with roles | |
| AT-A3 | Abeed | Events → Manage: create a draft, edit it, publish it, cancel it | Each step shows the right status; cancelled event disappears from `/events` | |
| AT-A4 | Abeed | On `/map`, **Place a pin** for an event; then **Move pin**; refresh | The pin stays where it was saved | |
| AT-3.6 | Harris | Open the seeded portfolio club / the new club with no events | 3 executives, member count, 5 past events / empty states | **Pass** — `/clubs/14` has 3 executives and 5 past events; `/clubs/15` renders empty executive, member, upcoming and past-event states |
| AT-1.3A | Harris | Open a published event → **I'm Going** → My Events | Button changes to "You're going", count + 1, event listed under Upcoming | **Pass** — count changed 0→1; "You're going"; event appeared in My Events |
| AT-H1 | Harris | Cancel an event you RSVP'd to; let one end | Cancelled notice on the event page; ended event moves to Past and can't be edited | **Pass** — cancelled notice and Cancelled section shown; ended event shown in Past with "Ended events can't be edited" |
| AT-H2 | Harris | Dashboard: search "PAC", press Enter; click a building label | The building outline is highlighted and the map flies to it | **Pass** — PAC result selected, map flew to PAC, and outline highlighted |
| NF-1 | Everyone | Each of your pages at 375 px wide (DevTools device mode) | No horizontal scroll; loading, empty and error states shown | **Harris: Pass** — portfolio and My Events had no horizontal overflow; loading, populated and empty states were exercised |
| NF-2 | Everyone | Network tab with seed data | Each list loads in under 2 s | **Harris: Pass** — `/events/mine` measured 870 ms and 1,801 ms |

---

## 7. Regression pass (together, before the demo)

1. Merge every `test/<name>` branch to `main`, re-run `poetry run python -m backend.seed`, and move event dates forward if needed (section 3.4).
2. `poetry run pytest -v` in `backend/` → every test passes. Screenshot it.
3. `npm run build && npm run lint` in `frontend/` → no errors.
4. Walk through the team plan §9 end-to-end script: sign-up and roles → club request and approval → event created and published → events list and filter → portfolio → RSVP → map pin and Move pin → incident report → approval, heat map, vote, building summary.
5. Record pass/fail for every row in section 6, and open a bug (section 3.6) for each failure.

**Harris QA execution record (2026-11-17):** focused tests 15/15 pass; full backend 32/32 pass; frontend build pass; frontend lint pass; AT-3.6, AT-1.3A, AT-H1, AT-H2, NF-1 and NF-2 pass. AT-3.6 was re-tested after implementing its deterministic portfolio seed. Temporary QA memberships, RSVPs and the cancelled event status were restored after testing.

---

## 8. Claude Code prompts

**How to use them:** once the `test/qa-plan` MR is merged, run `git checkout main && git pull`, create your branch (`git checkout -b test/<name>`), run `poetry install` in `backend/`, open Claude Code in the repo root and paste your prompt. Review every test it writes: you must be able to explain each one to the TA. Run the tests, commit, push and open one MR.

**Common footer** (paste at the end of your prompt):

> Follow CLAUDE.md, docs/team-plan.md (ownership §3.3, contracts §5) and docs/qa-plan.md (rules §3.5). Only create or edit the test files listed for me in qa-plan §4. Do not edit `pyproject.toml`, `poetry.lock`, `tests/__init__.py`, `docs/qa-plan.md` or any application code. If the code under test has a bug, write the test so it shows the bug and describe the bug to me instead of fixing it. Use the same setup as `backend/tests/test_clubs_api.py`: an in-memory SQLite database built from `app_tables()`, `get_db` and `get_current_user` overridden, and an `httpx.AsyncClient` with `ASGITransport`, with the fixture defined at the top of my own file. Unit tests call the functions and Pydantic models directly. Tests must not depend on today's date or on each other. Name each test after its ID (for example `test_it_b10_map_events_fall_back_to_building_coordinates`). When done, run `poetry run pytest -v` on my files in `backend/` and give me: pass/fail per test ID, any defect found, and a one-line explanation of each test that I can say in the demo.

**Mir Shabab Hasnat**

> Write the tests in qa-plan §5.1. Add UT-S1 to UT-S6 and IT-S3 to the existing `backend/tests/test_users_api.py` (keep the existing tests), and put UT-S7 to UT-S13 and IT-S4 to IT-S16 in a new `backend/tests/test_incidents_api.py`. Seed incident categories and a building in the fixture. For the privacy test (IT-S13), check that no key in the response contains the reporter's id, name or email. [Common footer]

**Borhan Uddin**

> Write the tests in qa-plan §5.2 (UT-B1 to UT-B9, IT-B1 to IT-B9) in `backend/tests/test_events_api.py` and (IT-B10 to IT-B14) in `backend/tests/test_map_api.py`. Unit tests call `is_free`, `is_happening_now` and `_escape_like` from `services/events.py`, and the `EventWrite` model, directly. The fixture needs a normal user, an executive of an approved club (an `executive` row in `club_members`), an executive of a second club, and one building. [Common footer]

**Muhammad Abeed Hassan**

> Add the missing tests from qa-plan §5.3 (UT-A1 to UT-A3, IT-A6, IT-A11 to IT-A13) to `backend/tests/test_clubs_api.py`, reusing its existing `env` fixture, and keep the existing tests. For each row marked "(existing)", check that the named existing test really covers it, and tell me if anything is missing. [Common footer]

**Harris Massroor**

> Write the tests in qa-plan §5.4: IT-H1 to IT-H9 in a new `backend/tests/test_club_portfolio_api.py`, and IT-H10 to IT-H15 in a new `backend/tests/test_event_signups_api.py`. The fixture needs an approved club with executives and members, a pending club with its requester, a normal user and an admin, plus published, draft, cancelled and ended events. [Common footer]
