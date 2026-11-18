# Harris Runtime Validation Report

**Generated:** 2026-11-17  
**Branch:** `test/harris`  
**Target:** University Hub (`backend/` FastAPI + `frontend/` React SPA)

## Summary

| Step | Status | Exit code | Details |
|---|---|---:|---|
| Backend focused tests | PASS | 0 | 15 Harris tests passed in 6.70 s |
| Backend regression | PASS | 0 | 32 tests passed in 9.97 s |
| Frontend build | PASS | 0 | TypeScript and Vite production build completed |
| Frontend lint | PASS | 0 | ESLint completed with no errors |
| Browser acceptance | PASS | n/a | AT-3.6, AT-1.3A, AT-H1 and AT-H2 passed |

**Overall:** PASS — all Harris automated and manual QA checks pass.

## Automated tests

New files:

- `backend/tests/test_club_portfolio_api.py` — IT-H1 through IT-H9
- `backend/tests/test_event_signups_api.py` — IT-H10 through IT-H15

Focused command:

```text
poetry run pytest -v tests/test_club_portfolio_api.py tests/test_event_signups_api.py
```

Result: **15 passed in 6.70 seconds**, with JUnit evidence in `harris-results.xml`.

Full regression:

```text
poetry run pytest -v
```

Result: **32 passed in 9.97 seconds**.

The tests use isolated in-memory SQLite databases, overridden auth/database dependencies, unique user IDs, and a fixed event clock. Each endpoint case is independent and verifies response status, response shape, ordering, persistence, or role rejection.

## Acceptance evidence

### AT-3.6 — Club portfolio

**Result: PASS**

- Implemented the deterministic seed in `backend/src/backend/seed/portfolio.py`.
- The completed portfolio at `/clubs/14` shows **3 executives, 3 members, and 5 past events**.
- `/clubs/15` shows zero executives, zero members, no upcoming events, and no past events.
- Re-running the seed is idempotent and retains exactly five published past events.

Evidence: [completed portfolio](harris-at-3.6-pass.png), [empty-state portfolio](harris-at-3.6-empty-state.png)

### AT-1.3A — Event RSVP

**Result: PASS**

- Opened a published event with 0 attendees.
- Selected **I'm Going**.
- Button changed to **You're going**.
- Attendee count changed from 0 to 1.
- Event appeared under Upcoming in My Events.

Evidence: [RSVP state](harris-at-1.3a-rsvp.png), [My Events](harris-at-1.3a-my-events.png)

### AT-H1 — Event lifecycle

**Result: PASS**

- Cancelled an event after RSVPing.
- The event page displayed the cancelled notice.
- My Events moved the event into the Cancelled section.
- An ended, RSVP'd event appeared in Past.
- The manager UI displayed **"Ended events can't be edited."**

Evidence: [cancelled event](harris-at-h1-cancelled-event.png), [cancelled in My Events](harris-at-h1-cancelled-in-my-events.png), [ended event](harris-at-h1-ended-event.png)

Temporary QA memberships, signups, and the cancelled status were restored after the checks.

### AT-H2 — Building search and outline

**Result: PASS**

- Entered `PAC` in the dashboard search.
- Pressed Enter and selected the PAC building result.
- The map flew to Physical Activity Complex.
- The PAC outline was highlighted in yellow and the building row remained selected.

Evidence: [PAC search and outline](harris-at-h2-building-search.png)

## Non-functional checks

### NF-1 — 375 px layout

**Result: PASS**

Club portfolio and My Events were checked at a 375 px configured viewport. Neither page had horizontal overflow:

- Portfolio: `clientWidth = scrollWidth = 276`
- My Events: `clientWidth = scrollWidth = 360`

Evidence: [portfolio mobile](harris-nf-1-mobile-portfolio.png), [My Events mobile](harris-nf-1-mobile-my-events.png)

### NF-2 — List performance

**Result: PASS**

Browser resource timing for `GET http://localhost:8000/events/mine` was:

- 870 ms
- 1,801 ms

Both observed API loads were below the 2-second requirement.

## Static and environment evidence

Borhan-owned event/map code was also inspected as required by the QA ownership matrix. The review confirmed overlap filtering, 422 range validation, complete coordinate-pair fallback, published/not-ended visibility, RSVP idempotency, lifecycle edit blocking, and cancelled-event authorization. No new defect was found in `services/events.py`, `routers/map.py`, `api_types/map.py`, or `seed/buildings.py`; the existing building SQL BOM issue remains outside these Harris test files.

```text
environment:
  docker: UNAVAILABLE — docker info produced no responding daemon in the environment
  node: AVAILABLE — v24.21.0
  playwright: AVAILABLE — integrated Chromium browser and screenshots completed
  infra-tier: PRIMARY(real Supabase/Postgres for manual QA); isolated SQLite for pytest
  browser-tier: PRIMARY(integrated Chromium manual E2E)
startup: PASS — uvicorn started on http://127.0.0.1:8000; Vite started on http://localhost:5173
integration: PASS — exit_code: 0, passed: 32, failed: 0, skipped: 0
e2e: PASS — exit_code: n/a, AT-3.6/AT-1.3A/AT-H1/AT-H2 passed
overall: PASS — all Harris automated and manual checks passed
```

## Defects

| # | Severity | Description | Status |
|---|---|---|---|
| H-QA-1 | Medium | AT-3.6 portfolio seed was incomplete: 1 executive/3 past events instead of 3/5. | Fixed and re-tested |

## Proof

- [Pytest screenshot](harris-pytest-proof.png)
- [JUnit XML](harris-results.xml)
- All acceptance and responsive screenshots are linked above.
