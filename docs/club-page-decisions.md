# Club page redesign - decisions

Owner: Muhammad Abeed Hassan (took over the portfolio page from Harris on 2026-11-24; the team agreed).
Source plan: "Club page plan" PDF and the published "Club Portfolio Wireframes" artifact.

This file records **what** was decided and **why**, so each choice can be explained in review or a demo.
Code comments point back here.

How users get to the page: Clubs directory (`/clubs`) -> click a club card -> portfolio (`/clubs/:id`).

## Product decisions

| Decision | Why |
|---|---|
| **Follow fully replaces Join.** Existing members became followers. | Students wanted to keep up with clubs, not formally join them. "Join" implied membership duties the app doesn't track. One action is simpler than two. |
| **Executives see "Edit page" instead of Follow.** They can't follow or unfollow their own club. | They already run the club. Letting them "unfollow" would delete their executive row and lock the club out of its own page. |
| **Only the club's executives can edit its page.** General admins can't edit or remove photos (may change later). | The club owns its public image. Admins approve clubs; they shouldn't silently rewrite them. Kept strict now because loosening a rule later is easier than tightening it. |
| **In-place editing** (camera buttons on cover/logo, "Edit details" window, caption/delete on photos) behind an "Edit page" toggle. | Matches Facebook/Instagram, which students already know. The toggle stops accidental edits while browsing. |
| **Sections:** cover, logo, name, category, follower count, Follow, links, About, executives, upcoming events, past events, gallery. No newsletter, membership, volunteer or donations. | Kept to what stakeholders asked for; the removed sections had no data or workflow behind them. |
| **Upcoming events** show date, time, place and a "View event" button. Cancelled events stay, crossed out. | "I'm going" already lives on the event page, so we link to it instead of duplicating it. Keeping cancelled events tells students who planned to go that it's off. |
| **Past events** show date and photo count only. | Time and place no longer matter after an event; the photos are what people come back for. |
| **Gallery:** 4 photos then "View all", optional captions, Instagram-style viewer. Max 30 photos per club. | 4 fits one row of the 4-column layout. The cap keeps storage bounded for a course project. |
| **Cover fallback order:** cover image -> colour picked by an executive -> category colour. | Every club looks finished even with no image uploaded. |
| **Colour picker** is the browser's native `<input type="color">`. | Returns a hex value directly and adds no npm dependency (team rule). |
| **Directory:** 4 cards per row on wide screens (3 laptop, 2 tablet, 1 phone), larger cards, new "Following" tab. | Larger covers make clubs recognisable; the tab gives followers a quick personal list. |
| **Images by URL first, Supabase Storage uploads later.** | Lets the page and editing be built and tested before the storage setup, which every developer must do in their own Supabase project. |

## Data decisions

| Decision | Why |
|---|---|
| Follow reuses `club_members` (role `member`). | No new table, no data migration, and existing queries keep working. |
| **Follower count = followers only** (executives excluded). | The number means "people who chose to follow". The old `member_count` (which includes executives) is unchanged so the current UI doesn't break. |
| Followers are never listed by name publicly. | Privacy: following a club (e.g. a faith or identity club) can be personal. The old `members` list is still returned until the new page replaces the old one (TODO in code). |
| New `clubs` columns are all nullable (or defaulted). | Safe to run the SQL while teammates are on older code; existing clubs just use the fallbacks. |
| `about` (max 2000) is separate from `description` (max 200 when edited). | `description` is the short directory-card blurb; About is the long text on the page. |
| `cover_color` must be `#rrggbb`, stored lower-case. | One format the CSS can use directly; lower-case so the same colour is always stored the same way. Checked in the API **and** by a SQL CHECK (the CHECK is only in the SQL file because the SQLite test database has no regex operator). |
| Image and link URLs must be `https://`. | The site runs on https, so http images would be blocked, and this also rejects `javascript:` / `data:` links. |
| Logo, cover and gallery URLs must be files in the club's own folder of the `club-media` bucket (`{SUPABASE_URL}/storage/v1/object/public/club-media/clubs/<id>/…`); anything else is a 422 (2026-11-26). | An image from an outside host lets that host log the IP of everyone who opens the page, and a link into another club's folder would show, and later delete, that club's file. Seeded demo photos are written straight to the DB, so they are not affected. |
| Instagram/Facebook accept `@handle`, `handle` or a link; we store one clean link. | People type these many ways; storing one format means the page never has to guess. |
| `contact_email_public` flag. | An executive can save the club email without showing it. Executives still see it so the edit window shows the saved value. |
| `club_media.event_id` is optional and set to NULL if the event is deleted. | Every photo lives in the one gallery; the event tag is just a label for "Past events". Deleting an event shouldn't delete memories. |
| `sort_order` column on photos. | Reordering isn't built yet, but the column means it can be added without another migration. |

## API decisions

| Decision | Why |
|---|---|
| One shared check, `require_club_executive` (`services/club_page.py`), on every write. Not `deps.ensure_can_manage_club`. | `ensure_can_manage_club` also lets general admins through (correct for events, wrong here). One function means one place to change if the rule changes. Hiding buttons in the UI is not security; the backend check is. |
| Pending/missing clubs return **404**, not 403. | Doesn't reveal that an unapproved club exists. Same message as the original portfolio endpoint. |
| Another club's photo id returns **404**. | Ids can't be probed across clubs. |
| Follow/unfollow are **idempotent**. | A double-click or retry never shows an error for something that worked. |
| `PATCH /clubs/{id}/page` is **partial**: omitted = unchanged, `null` or `""` = cleared. | The edit window can send just what changed; an empty input clears a field without a separate "remove" action. `description` can't be cleared because the card needs it. |
| `name` and `category` aren't editable on the page. | They were approved by an admin with the club request. |
| Writes return the updated object (whole page after PATCH). | The frontend swaps its state in one step instead of merging or re-fetching. |
| Photo URL isn't editable; replacing a photo is delete + add. | Keeps future likes/saves tied to the image people actually liked. |
| `GET /clubs/following` is declared in `routers/clubs.py`. | That router is registered first, so the literal path wins over `/clubs/{club_id}` (which would otherwise try to read "following" as an id and return 422). |
| Old `/join` routes kept as aliases. | The current frontend keeps working until step 2 switches it to `/follow`. |
| All schema changes are additive (new fields have defaults). | Team contract rule: nothing that the current frontend reads changes or disappears. |

## Frontend decisions (step 2)

| Decision | Why |
|---|---|
| Page split into small components in `features/clubs/portfolio/` (hero, links, about, events, past events, gallery, Edit page window, photo windows). | Each part can change in later steps (gallery viewer, uploads) without touching the rest, and each file is small enough to review. |
| No `<Page>` title header; the club name is the headline inside the hero. | The cover + logo + name is the page's identity, like a Facebook/Instagram profile. A second big title above it would repeat the name. |
| One edit window open at a time; each saves on its own. | Two open windows could save conflicting copies of the page. Small saves also mean nothing big is lost if one fails. |
| Saves use the response (the whole updated page) to replace state. | No merge logic to get wrong, and the page always shows exactly what the server stored (e.g. a cleaned-up Instagram link). |
| Edit windows are mounted only while open. | Each opening starts from the saved values, not leftovers from a cancelled edit. |
| "Discard your changes?" on Cancel/close when dirty, plus the browser's leave-page prompt. | Same pattern and wording as the event form. In-app navigation can't be blocked because the app uses `<Routes>`, not a data router (same limitation the event form documents). |
| 422 errors are shown under the matching input. | The form uses the backend's field names, so `fieldErrors()` maps each message 1:1. |
| Colour wheel = native `<input type="color">`, with "Use category colour" to clear. | Returns `#rrggbb` directly, no npm dependency. Clearing gets back to the default fallback. |
| Picked cover colour is applied as an inline style. | It's user data, not a design value, so it can't be a Tailwind class. Everything else uses design tokens. |
| Images use `<img>` with an `onError` fallback, not CSS `background-image`. | No URL escaping inside CSS, and a broken link falls back to the colour / initials instead of a blank box. |
| Follow button uses the server's returned count, not +1/-1. | Never shows a wrong number if the request raced with someone else's follow. |
| Executives see "Edit page" instead of Follow. | Plan decision; they run the club. |
| Upcoming events: 3 cards, "See all N events" expands in place. | 3 fits one desktop row; expanding in place keeps students on the page (plan decision). |
| Day number in a pink block. | Pink means "events / upcoming" in the design system; pink *text* on cream would be too low-contrast. |
| Event Edit / Cancel / New event reuse the existing event form and cancel endpoint. | One implementation of event editing for the whole app. Cancel asks first because it can't be undone. |
| Past events hidden when there are none; gallery hidden when empty. | These sections are "proof the club is active"; an empty box says the opposite. |
| About falls back to the short description when empty. | The section is never blank for students. |
| **Facebook-style editing, no edit mode** (changed 2026-11-24 after trying the first version). Executives always see small shortcuts where things are: "Edit cover photo" on the cover, a camera on the logo, a pencil on About us, "Edit links", Edit / Cancel on event cards, and edit / delete on each photo. | Abeed's decision after testing: a whole-page yellow edit mode felt heavier than the apps students already use. Shortcuts in place are quicker and need no explaining. |
| **"Edit page" opens one window with an overview** (logo, cover photo, About info), each with Edit. Edit switches the *same* window to that editor, with a back arrow. The page shortcuts open that window straight on the matching editor. | Mirrors Facebook's "Edit profile" → "Edit your About info". One place where each thing is edited, two ways to get there. |
| Back arrow / close with unsaved changes asks "Discard your changes?" first. | Same rule as every other form; switching views must not silently drop edits. |
| After saving: opened from the overview → back to the overview; opened from a page shortcut → window closes. | Returns people to where they started. |
| About info sends only the fields that changed. | The PATCH is partial, so saving can't overwrite a field another executive changed in the meantime. |
| **Upload from your computer** is the only way to set the logo, cover and gallery photos. (Was step 5; moved forward at Abeed's request. The "Use a link" fallback was removed on 2026-11-26 when the API started refusing outside image links.) | Executives have photos on their phone or computer, not links. |
| Files go **straight from the browser to Supabase Storage** (bucket `club-media`), then the public URL is saved through our API. | No file handling in FastAPI: no new dependency (python-multipart) and no service-role key on the backend. |
| Bucket rules in SQL: public to view; **only executives of that approved club** can upload/replace/delete under `clubs/<id>/`; images only (JPG/PNG/WebP/GIF), 5 MB max. | Same rule as the API, enforced by Postgres too, so nobody can upload into another club's folder by calling Storage directly. This closes the earlier open item about the storage policy. |
| Random file names (`clubs/<id>/<logo|cover|gallery>/<uuid>.<ext>`). | No clashes, nothing personal in the URL, and a new picture is a new URL, so browsers never show a cached old one. |
| Upload happens on **Save**, not when a file is picked; preview uses a local object URL. | Cancelling leaves nothing behind in storage. |
| Old file deleted from storage only **after** the page or photo record stops pointing at it (best effort). | The page never points at a missing image; a failed cleanup only leaves an unused file. |
| Add photos: pick several at once, optional caption each, one optional event tag; uploaded one by one with "Uploading 2 of 5…". | Simple progress, gallery order matches pick order, and a failure is reported per file. |
| **"⋯" menu** on each event card and gallery photo (executives only) holds the actions: Edit event / Cancel event, Edit caption / Delete photo. Shared component `card-menu.tsx`. | Abeed's decision: one quiet button instead of a row of buttons keeps cards clean, and it's the pattern Facebook/Instagram use on posts. Destructive actions are red and last, after a divider. |
| The menu button is always visible (not hover-only), as a dark translucent chip. | Hover doesn't exist on phones; the dark chip reads on top of any photo. |
| Event menu offers **Cancel event**, not delete. | The events API (Borhan's) has no delete, and the plan keeps cancelled events visible, crossed out, so people who planned to go see it's off. A real delete would need a new events endpoint agreed with Borhan. |
| "View all N photos" expands the gallery in place. | Same pattern as "See all events". |
| **Gallery: 4 equal square photos in one row, tight gaps (4px), the rest behind "View all"** (2026-11-25, replaces the 6-photo mosaic). Captions only appear in the photo viewer, never on the grid. | Abeed's decision: "4 pictures in a row, rest with View all", photos close together and larger. Equal squares keep the rhythm even as View all adds rows, and fill the full page width so each photo is big. |
| **Larger cover and logo** (cover up to 384px tall on wide screens, logo 160px). | The cover is the first thing people see; it should read like a Facebook cover, not a strip. |
| **Follower / executive counts as big bold numbers with a small label**, like Instagram's profile stats. | They were small grey caps that were easy to miss. |
| **Whole event card is clickable** (the title link is stretched over the card); the ⋯ menu and View event sit above it. | One real link per card for keyboards and screen readers, without wrapping the menu inside a link (invalid nesting). |
| **Event dates in readable text** ("Tue, Nov 24 · 10:51 PM–2:51 AM"), larger titles. Past events 3 per row (was 4) so their pictures are larger. | The 11px grey mono caps were hard to read. |
| **Captions only in the photo viewer**, never on the grid. | Abeed: "like Instagram". The grid stays a clean wall of photos. |
| ~~Instagram-style viewer: photo left, details panel right~~ - replaced 2026-11-25 by the Tinder / story card (see "Photo viewer" below). | Abeed preferred the photo filling the whole card with buttons and caption on top of it. |
| Move between photos with arrows, ← → keys, or a swipe (50 px threshold). Double-click / double-tap the photo to like. | All the ways people expect from Instagram; the threshold stops a tap being read as a swipe. |
| Clicking a gallery photo opens the viewer on the **whole** gallery, even if only 4 are on screen. | You can keep swiping through every photo. |
| **Past events are clickable**: with photos → the viewer on just that event's photos; without photos → the event page. | Abeed's request; the click always leads somewhere useful, and swiping stays inside the event. |
| Upcoming event cards: the picture and title also open the event page. | Bigger click target than the "View event" button alone. |
| **Likes**: one row per (photo, user) in `club_media_likes`; count is public. **Saves**: `club_media_saves`, private to the saver. Any signed-in user can like/save. | Idempotent by design (primary key), simple counts, and cascade-deleted with the photo or user. Where saved photos are listed is decided later (profile page). |
| Like/save buttons show the **server's** returned state and count. | Never a wrong number if someone else liked at the same time. |
| Like/save endpoints are idempotent (like twice = still one like). | Double-taps and retries can't error or double count. |
| **Event cards show a picture**: the club's first photo tagged to that event, else the event's poster, else the hatched placeholder. | The club's real photos show what actually happened; seeded posters are random stock images. Reuses the events feature's `EventPoster`. |
| Old members tab and admin "remove member" removed from the page. | Followers are never listed by name (privacy). The `/join` and remove-member endpoints still exist on the backend until every branch has switched. |
| Links open in a new tab with `rel="noopener noreferrer"`. | Students don't lose the club page, and the external site can't control this tab. |

## Photo viewer (Tinder / Instagram-story style, 2026-11-25)

| Decision | Why |
|---|---|
| One tall portrait card; the photo fills it (`object-cover`), like Tinder, instead of photo + separate details panel. | Abeed's reference (Tinder card, Instagram story): the photo is the whole experience. |
| Heart and save **float on the photo** as dark-glass round buttons. Heart turns **red** when liked, save turns **yellow** when saved. | Abeed's decision. Dark glass reads on any photo, light or dark. Red/yellow use the design tokens (`brand-red`, `brand-yellow`). |
| Caption, like count and the event ("Diwali Night · Nov 12, 2026") sit on a dark fade at the bottom of the photo. No caption = no text block. Long captions scroll inside a capped height. | Tinder-style text on the image; the fade keeps white text readable; the cap stops a long caption covering the picture. |
| Buttons-vs-caption placement is one constant, `ACTIONS_LAYOUT` (`'beside'` = buttons on the right edge next to the caption, like an Instagram story; `'above'` = a row above the caption, like Tinder). Default `'beside'`. | Abeed is still choosing; switching is a one-word change. |
| Story bars at the top show which photo you're on; header has the club logo/name, "5d" style time, the executive ⋯ menu and a close X. | Same orientation cues as Instagram stories. |
| Navigation: tap left third = back / rest = forward (phones), swipe, ← → keys, arrow buttons (desktop only). | Story habits on phones, explicit buttons on desktop where tapping the photo would be surprising. |
| Double-tap / double-click likes with a heart burst. A single tap waits 260 ms before moving. | Instagram habit; the short wait stops a double-tap from also skipping two photos. |
| Like / save update instantly, then take the server's real state; flip back on error. | Feels immediate, and the count is still exact when several people like at once. |
| **Liking launches a red heart that flies up off the button**, drifting and fading (random drift/tilt each time). Done with the Web Animations API (`element.animate`). | Abeed's request. No CSS keyframes added to the shared `index.css` and no animation package (team rule). Skipped when the user's system asks for reduced motion. |

## Gallery row (2026-11-26)

| Decision | Why |
|---|---|
| The gallery shows **4 photos with arrows / swipe** for the next 4, and **View all** switches to the whole grid (arrows hidden). Shared `PhotoRow` / `Carousel` components, also used on the profile. | Abeed's idea. Details and reasons in `docs/profile-decisions.md`, "Carousel". |

## Live events and hover (2026-11-25)

| Decision | Why |
|---|---|
| An event is **live** when it has started and not ended (and isn't cancelled) - the same rule as the dashboard's "Live now". Worked out in the browser from start/end times; re-checked every 30 s. | No API change needed, and a card turns live when the event starts without a page reload. |
| Live events show a **mint "Happening now" pill with a pulsing dot**, a mint frame, and come first in Upcoming events. | Abeed's request. Mint already means "live now" in the design system. Only the dot pulses so the text stays easy to read; the pulse stops for reduced-motion users. |
| Live events stay in **Upcoming** (not a separate section) and move to Past automatically when they end. | The backend splits by end time; one section keeps the page simple. |
| Live event cards get an **"Add photos"** button for executives, which opens the upload window with that event already picked. Full gallery → a message instead. | Post photos while the event is happening without hunting for it in the "From an event?" list. Only live events: that's when people are taking photos. |
| **Gallery hover pop**: the photo under the mouse grows 10% and lifts above its neighbours with a shadow. Only with a real mouse (Tailwind v4's `hover:` checks for one), so phones never get stuck enlarged after a tap. | Abeed's request ("only when the mouse hovers"). The whole tile scales, not just the image inside, so it can overlap the others. |

## Clubs directory (/clubs, 2026-11-25)

| Decision | Why |
|---|---|
| **All / Following tabs** with counts, underline style. Following shows only clubs you follow; empty state "You're not following any clubs yet" + "Browse all clubs". | Abeed's spec. Underline tabs look different from the category pills under them, so the two controls aren't confused. |
| The Following tab **filters the list already loaded** (every card has `is_following`) instead of calling `GET /clubs?following=true`. | Instant tab switches, search and categories apply to both tabs, and a club you just followed appears there without reloading. The endpoint stays for the profile page later. |
| Switching tabs resets the category filter. | A category picked on All may have no clubs on Following, which would show an empty grid for no visible reason. |
| **4 cards per row** on wide screens (3 laptop, 2 tablet, 1 phone), larger cards. | Abeed's spec; the cover image needs room to read. |
| Card = **cover across the top + logo overlapping it**, like a small club page; same fallbacks (cover → picked colour → category colour; logo → initials). Reuses `ClubCover` / `ClubLogo`. | A club looks the same in the directory and on its page. |
| **Followers** (bold number) instead of "N members". | "Members" counted executives too and came from the old Join idea; the club page already shows followers. |
| **"Following ✓" tag** on the cover of clubs you follow (All tab). | See your clubs at a glance. Dark chip so it reads on any cover. |
| **Follow button on the card**; executives of that club see "You run this" instead (new `is_executive` flag on each card). | Follow without opening the club. Executives can't follow their own club (backend rule). |
| Unfollowing from the Following tab removes the card straight away. | The tab means "clubs I follow"; it updates the moment that's no longer true. |
| Whole card opens the club (stretched name link); Follow sits above it. | No button nested inside a link. |
| **Sort menu**: A–Z, Z–A, Most followers, Newest (new `created_at` on each card). | Abeed: "a filter button that allows A–Z, followers etc." Ties fall back to the name. |
| **Hover pop** on cards (grow 3%, lift above neighbours), mouse only. | Same feel as the gallery (approved). Smaller than the gallery's 10% because cards are bigger. |
| New short **card descriptions** for every seeded club (≤200 characters), replacing only the original one-liners. | Abeed asked for better descriptions; an executive's own text is never overwritten. |

## Demo data (seed/club_pages.py)

| Decision | Why |
|---|---|
| 19 new events across the 9 seeded clubs (2-3 each, a mix of upcoming and past); re-timed on every seed run. | Every club page shows both upcoming and past events, and they stay upcoming/past whenever you re-seed (same approach as `seed/showcase.py`). |
| **Stock photos** from picsum.photos (2026-11-25, replacing the drawn illustrations at Abeed's request). Fixed seed per photo = same picture every time; plain https URLs like real uploads; same source as the event form's auto poster. | Abeed preferred real photos. They're random, **not** about the event: matching topics needs an image-search API (out of scope). Swap in your own by uploading through the page. |
| Past events get **4 photos** each (to swipe through in the viewer), upcoming events **1** (the card picture). Captions on some, not others. | Shows the viewer working with several photos, and with and without captions. Max 30 per club is never reached (≈5 events per club). |
| Added as gallery photos **tagged to the event**, not as event posters. | The card already prefers the first tagged photo, and Borhan's events data stays untouched. |
| Re-seeding deletes leftover `/demo/...` rows from the old illustrations. | So nobody is left with broken images after the switch. |
| New module runs **last** in `seed/__main__.py`. | It adds to clubs that `showcase` creates. `__main__.py` is shared - flagged in the MR. |
| An event that already has photos gets none added. | Re-seeding never stacks duplicates or mixes with photos an executive uploaded. |
| Longer **"About us" texts** (3 short paragraphs) for every seeded club, written as the club introducing itself; filled in only where About is empty. | Abeed found the one-line descriptions too short for the page. Never overwrites what an executive wrote. `description` stays the short card blurb. |

## Build order and status

| # | Step | Status |
|---|---|---|
| 0 | Branch `feat/club-page` from updated main | Done |
| 1 | SQL, models, follow endpoints, executive-only edits, gallery API, tests | Done (30 new tests, 98 total passing) |
| 2 | Page layout and editing (Facebook-style shortcuts + Edit page window) | Done, needs browser test |
| 3 | Gallery, photo viewer, captions, past-event photos | Done |
| 4 | Directory: 4 columns, larger cards, Following tab | Done |
| 5 | Real image upload to Supabase Storage | Done (moved forward) |
| 6 | Likes and saves done; saved-photos page / user profile still to do | Partly done |

## Open items

- Admin photo removal: deliberately not allowed for now.
- Storage policy: resolved - the bucket policies only let executives of that club write to its folder (see `2026-11-24-abeed-club-media-storage.sql`).
- Drop the public `members` list from `GET /clubs/{id}` once the new page is live.

## Files (step 1)

- `backend/sql/2026-11-24-abeed-club-page.sql` - run once in your Supabase SQL Editor (safe to re-run).
- `backend/sql/2026-11-24-abeed-club-media-storage.sql` - the `club-media` bucket and its executive-only policies. Run after the file above.
- `backend/sql/2026-11-24-abeed-club-media-likes.sql` - likes and saves tables. Run after the club page file.
- `backend/src/backend/models/club.py` - new columns, `ClubMedia`, `CLUB_MEDIA_LIMIT`.
- `backend/src/backend/services/club_page.py` - the executive check and follower count.
- `backend/src/backend/api_types/club_portfolio.py`, `api_types/clubs.py` - schemas and validation.
- `backend/src/backend/routers/club_portfolio.py` - follow, page edit, gallery, extended portfolio.
- `backend/src/backend/routers/clubs.py`, `services/clubs.py` - directory extensions and `/clubs/following`.
- `backend/src/backend/seed/portfolio.py` - demo cover, logo, links and photos.
- `backend/tests/test_club_page_api.py` - tests for all of the above.

## Photo cropping (2026-11-26)

Every photo can be cropped before it's saved: profile picture and cover, club logo and cover, and gallery photos (new and already uploaded). The editor is `portfolio/image-cropper.tsx` and the shapes are in `portfolio/crop-shapes.ts`.

- **How you use it:** drag to reposition, zoom with the slider, the mouse wheel or +/-, and move with the arrow keys. A dark overlay shows the circle that pictures and logos get cut to, and rule-of-thirds guides help line things up.
- **When it opens:** by itself right after you pick a file. "Use as is" skips cropping. A **Crop** button reopens it later, for a new upload or the photo that's already saved.
- **Shapes:** square for pictures and logos, 3:1 for covers (shown at 2:1 to 4:1 depending on screen width, so 3:1 keeps the middle visible everywhere). Gallery photos can be Original, Square, 4:5 or 16:9.
- **The crop is a real new file,** drawn with a `<canvas>`, so every page shows it the same way with nothing extra to store. No npm package was added (team rule). PNG and GIF become PNG so see-through logos stay see-through, everything else becomes JPEG, and a GIF loses its animation. Photos are never enlarged.
- **Re-cropping starts from the whole original,** not from an earlier crop.
- **Gallery photos keep their likes:** `PATCH /clubs/{id}/media/{mid}` now accepts `url`, only for a cropped version of the same photo, and (like adding a photo) only a file in the club's own storage folder, else 422. Swapping in a different picture is still delete + add. The old file is removed once the photo points at the crop.
- **Limit:** a link to another website can only be cropped if that site allows it (CORS). If it doesn't, the editor says to download the image and upload the file instead. Our own Supabase storage allows it.


## Review fixes, 2026-11-26 (photo viewer link, event photo upload, locate button)

| Decision | Why |
| --- | --- |
| In the photo viewer, the club logo + name are one link to `/clubs/<id>` and close the viewer | Like tapping a name on an Instagram story. One link (not two) so keyboard users get one stop; works on the profile page, where photos come from many clubs. |
| Taps and double-clicks on that link are ignored by the viewer's photo gestures | The logo is an `<img>`; without this, tapping it on a phone would also flip to the next photo. |
| Event form: new "Upload photo" option next to Auto image and My own URL | Organizers asked for photos from their own computer. |
| The file is uploaded when the event is saved, not when picked | Cancelling the form leaves nothing in storage (same rule as the club logo and cover). |
| Event photos go to `clubs/<hosting club id>/event/` in the existing `club-media` bucket | The storage policy already lets only that club's executives write under `clubs/<id>/`, which is the same group that may create its events. No new SQL, backend or package. |
| Picked photos open the cropper at 16:9 (max 1600 px wide) first; "Use as is" skips it | Events show their photo wide, and it is the same flow as every other upload. |
| A finished upload is remembered, so retrying a failed save does not upload twice | Otherwise a missing field would leave an orphan file in storage for each retry. |
| Replacing an event's uploaded photo deletes the old file, but only inside `clubs/<id>/event/` (`removeEventImage`) | "My own URL" accepts any link, including a gallery photo; replacing that link must never delete the gallery photo. |
| Map locate button (Shabab's `my-location.tsx`): fixed 34 px icon, black normally, blue while following | Google Maps style, as asked. The old "Re-center" pill grew wider when not following and covered the legend. Blue because no map pin uses it. |
