# Known issues

Last reviewed: 2026-12-09 (each open issue checked again against the code; fixed ones removed). Scope: `backend/` in full (static checks, route/auth review); `front/` only where noted.

This file lists **open issues only** (a fixed one is removed: its fix is described in `CLAUDE.md`, the roadmap and git history), **ranked by how easy they are to fix** (cheapest first, severity breaking ties). **Numbers were reassigned on 2026-11-28 and follow the ranking of that day**; they then stay the same until the next reordering, and a new issue takes the next free number. They start at 101 so that the former numbers (1 to 99, still used by the roadmap, git history and comments about closed issues) keep one meaning: the "Was" column maps them. **P0** = the app cannot run or is trivially compromised; **P1** = serious security/correctness defect; **P2** = latent bug or hardening; **P3** = cosmetic or housekeeping.

Whatever the ease, **#119 comes before any production deploy**. The upgrade from `main` is described in [`../deployment/preproduction.md`](../deployment/preproduction.md); what it was blocked by is in [`release-blockers.md`](release-blockers.md) (2026-12-03).

## Ranking

| # | Issue | Sev. | Effort | Was |
|---|---|---|---|---|
| 159 | Android app refused by CORS (`https://localhost` removed) | P1 | under 1 h | new |
| 160 | A refused avatar upload is not reported | P2 | 1 h | new |
| 164 | Without a built front, any non-API address answers 500 instead of 404 | P3 | under 1 h | new |
| 165 | In a mobile browser the `--safe-area-*` variables are forced to 0 | P2 | under 1 h | new |
| 105 | An unknown user address answers "admin rights required" instead of 404 | P3 | under 1 h | 94 |
| 108 | Overlapping shifts counted twice in the 48 h total | P2 | 1-2 h | 47 |
| 109 | Cascaded cancellation mails give no reason | P2 | 1-2 h | 23 |
| 110 | A cycle move cleans a member's whole future, not only their days in the team | P2 | 1-2 h | 73 |
| 111 | An administrator is not told when an approval or rejection mail fails | P3 | 1 h | 57 |
| 150 | A front build run from a lowercase drive path (`c:...`) produces an app that does not start | P2 | 1 h | new |
| 112 | A network error at session resume ends the session | P2 | 2 h | 69 |
| 113 | Intermittent router error when a page is opened directly | P2 | to investigate | 78 |
| 114 | A full backend test run can hang | P2 | to investigate | 79 |
| 116 | Request bodies and avatar upload | P1 | 2 h | 11 |
| 117 | No brute-force protection or throttling | P1 | half a day | 8, 6, 25 |
| 118 | SNS inbound-mail webhook is unauthenticated | P1 | half a day | 7 |
| 119 | Production MongoDB standalone, flows need transactions | P1 | half a day (ops) | 21 |
| 120 | Moving a team in the cycle also rewrites its past planning | P1 | 1-2 days | 67 |
| 121 | A day of an activated rotation can be edited after a simple confirmation | P1 | 1 h to remove, days to version | 68 |
| 122 | The `confirmed` flag is not bound to what was previewed | P2 | 1 day | 22 |
| 123 | Navigation restructuring only partly verified | P2 | 1 day of testing | 56 |
| 124 | Duplicate day and variation names are never detected | P3 | under 1 h, after a decision | 84 |
| 155 | The points chart is wrong before a balance reset or a deleted transfer | P3 | half a day, after a decision | new |
| 157 | The server lets a swap-only demand be accepted as a replacement | P2 | under 1 h | new |
| 162 | Mobile calendar: the Sunday tile wraps onto its own line at 390 px | P2 | under 1 h | new |
| 163 | Light theme: the switches of the parameters page barely show their state | P2 | under 1 h | new |
| 166 | On touch devices tooltips now need a long press | P3 | 1-2 h, after a decision | new |
| 126 | Mails never checked in real mail clients | P3 | half a day, needs the clients | 61 |
| 142 | Demand mails ignore the opt-out their footer promises | P2 | 2 h, after a decision | new |
| 127 | Stale calendar entries after a rotation, cycle or team change | P2 | 1-2 days | 35 |
| 128 | Inactive accounts | P2 | 2 days | 52 |
| 140 | The cycle migration can change past planning and leaves deleted teams out | P1 | 1-2 days, after a decision | new |
| 129 | Day-field and cycle migrations are not finished | P1 | ops, several steps | 40 |
| 130 | Concurrent shifts on one day: what remains | P3 | several days | 82 |

---

## Under an hour

### 163. Light theme: the switches of the parameters page barely show their state — P2
`front/src/pages/profile/[userId]/parameters.vue` (scoped `:deep(.v-switch__track)`: a 5 % white track): in the light theme an enabled and a disabled switch look nearly the same and the thumb is hard to see. Seen on 2026-12-05 in headless Edge (e-mail switches, on by default, and the level frame one, whose subtitle also says the state).
**Fix:** drop those overrides, or colour them from the theme.

### 162. Mobile calendar: the Sunday tile wraps onto its own line at 390 px — P2
`front/src/components/Calendar/CalendarMonth.vue` (formerly `CalendarMobile.vue`; week rows, `v-row` with `px-4 ga-1`): in some weeks the seventh day goes to the next line and takes the full width. Seen on 2026-12-05 in headless Edge at 390 px, on the committed code before the planning issues as well; not checked on a device.
**Fix:** lay the week out as a 7-column grid.

### 166. On touch devices tooltips now need a long press — P3
Since Vuetify 4.4 a hover `v-tooltip` no longer opens on tap. Touched: the concurrent-shifts icon of `CalendarDayBlock.vue:57`, the bars of `MonthlyActivityCard.vue:32`, the variation hours of `VariationSelector.vue:37`, the refused swap of `DemandCard.vue:109`, the day type icons of `DayList.vue:4` and the icon buttons' labels (`ShiftCard.vue`, `CalendarPanel.vue`, `VariationSelector.vue`). `TeamGrid.vue` opens on click on touch devices and is not touched. Read in the installed code on 2026-12-11, not tried on a device.
**Fix:** decide which of these must answer a tap; give those `:open-on-hover="false"` and `open-on-click` on touch devices, or write the information on screen.

### 159. Android app refused by CORS — P1
`backend/server.js:47` (origin allowlist) no longer allows `https://localhost`, the origin of the Capacitor Android app, which `main` allowed. Preflight verified on the built image on 2026-12-03; the app itself not tested. Only matters if an Android build is distributed.
**Fix:** add the origin back.

### 160. A refused avatar upload is not reported — P2
`updateAvatar` (`front/src/services/userService.js:113`) calls `fetch` directly: it does not look at the response status and does not renew an expired access token. After 15 minutes, or on any refusal, the dialog says the avatar was saved and the picture disappears. Read in the code on 2026-12-03, not reproduced.
**Fix:** go through `apiFetch`, without the JSON content type for a `FormData` body.

### 164. Without a built front, any non-API address answers 500 instead of 404 — P3
`backend/server.js:90` (SPA catch-all) sends `public/index.html`, which only exists in the Docker image (the Dockerfile copies the built front there). In development the file is missing, so every GET outside `/api` (a mistyped address, or a front whose `VITE_API_URL` lacks `/api`) logs `ENOENT ... public/index.html` and answers a generic 500. Seen on 2026-12-08: a local `front/.env.local` with `VITE_API_URL=http://<host>:3000` filled the backend log with these errors at every page load.
**Fix:** answer 404 (`AppError`) when `index.html` does not exist, or register the catch-all only when it does.

### 165. In a mobile browser the `--safe-area-*` variables are forced to 0 — P2
`front/src/App.vue:32` (`watchSafeArea`): outside the native app the `capacitor-plugin-safe-area` web implementation does not fail, it answers 0 for every inset, so `applyInsets` overwrites `--safe-area-top/bottom/left/right` (set to `env(safe-area-inset-*, 20px)` in `styles/settings.scss`) with `0px`. In a mobile browser (an iPhone with a notch or home indicator, `viewport-fit=cover`) whatever reads these variables ignores the real inset: the app container's side margins, the mobile drawer's height, the full-screen dialog footer. The bottom bar, the `app` FABs and the page bottom are not affected: they read `env(safe-area-inset-bottom)` directly (`styles/safe-area.css`, 2026-12-09). Read in the plugin's code on 2026-12-09, not seen on a device.
**Fix:** apply the plugin's insets only on a native platform (`Capacitor.isNativePlatform()`).

### 105. An unknown user address answers "admin rights required" instead of 404 — P3
`backend/routes/user.routes.js:80` and `:91`: `router.use(isAdmin)` and `router.use(isMasterAdmin)` also run for requests that no route of the file matches, so any unknown `/api/user/...` address (for instance the former `/user/:id/points/transfer`, still called by an app not updated) answers 403 about admin rights to everyone but the master admin, who gets the 404. Nothing is exposed; the message misleads the person and whoever debugs. Seen in `test/routeAccess.db.test.js` on 2026-11-28; the other route files with a `router.use` guard were not checked.
**Fix:** put those guards on a sub-router, or on each route of the two sections.

---

## A few hours, or to investigate

### 108. Overlapping shifts counted twice in the 48 h total — P2
`checkWeeklyWorkHours` (`compatibility.rules.js`) sums the minutes of overlapping shifts instead of their union (the test is marked `todo`). It only matters once overlapping data exist (such a planning already fails the 11 h rule on the shifts involved, but not on unrelated targets).

### 109. Cascaded cancellation mails give no reason — P2
Cascaded children get the same cancellation mail as the demand that caused it, with nothing saying that their request depended on another one that was cancelled.

### 110. A cycle move cleans a member's whole future, not only their days in the team — P2
`setTeamCyclePosition` (`services/team/team.cyclePosition.js`) sanitizes every affected member from the date with no end. A member whose time in the moved team is bounded (a reinforcement, or a move to another team later on) also loses demands and shift entries on days outside the team. Found by reading the code on 2026-11-26, older than the fix of former #72.
**Fix:** sanitize only the periods where the member holds a moved team (`buildTeamSegments`, clipped to the date).

### 150. A front build run from a lowercase drive path (`c:...`) produces an app that does not start — P2
Windows only. When the working directory of `vite build` has a lowercase drive letter, Pinia and vue-router are bundled twice (two `pinia-*.js` chunks, two `RouterView`) and the app stays blank (`TypeError: Invalid value used in weak set`, in the layouts plugin). The same sources built from `C:...` work. Reproduced on 2026-11-30 with Node `spawnSync` and `cwd: 'c:\...'`, on the code before and after the Pinia Colada move (so it is not caused by it); a Git Bash or PowerShell `cd` normalises the letter and does not show it. The Docker (Linux) build is not concerned. `vite dev` was not checked.
**Fix:** to investigate (`front/vite.config.js`: normalise the root, or `resolve.dedupe`); until then, build from a path with an uppercase drive letter.

### 111. An administrator is not told when an approval or rejection mail fails — P3
`approveUser` and `rejectPendingUser` (`services/user/user.account.js`) ignore the result of the mail: the account is changed, the failure is only logged. The other callers read it since 2026-11-29. The announcement and new-ticket mails count their failures.
**Fix:** return `mailSent` and say so on screen.

### 112. A network error at session resume ends the session — P2
Read in the code, not reproduced: any failure of the token refresh, a network error included, calls the server logout (`front/src/stores/authStore.js`, `initializeAuth`). `handleResponse` (`front/src/config/api.js`) turns a 200 that is not JSON into `{}` (seen on 2026-11-26).
**Fix:** log out only when the session is refused, otherwise offer a retry; treat a successful non-JSON response as an error.

### 113. Intermittent router error when a page is opened directly — P2
`TypeError: Invalid value used in weak set`, thrown from the setup of a component calling `useScrollRestoration()` (`front/src/layouts/alternative.vue`, from the stack of the built router chunk; the exact caller is not proven). Seen on 2026-11-27 on production builds with a **mock API**, opening `/information/patchnotes` directly in a fresh headless Edge (through the loading screen): 1 load out of 5 on the current code logged it and still showed the page; on an earlier build that also held a temporary extra page, 6 out of 6 stayed on `/loading`. `/dashboard`: 0 out of 5. Cause unknown; not checked with the real backend or another browser. May be related to #112 (stuck loading screen) and #123.

### 114. A full backend test run can hang — P2
`npm test` (`backend/package.json`, test files run in parallel against the same MongoDB) has sometimes never ended, stuck on `test/demandExpiry.db.test.js`, which passes alone in about 1 s (seen several times on 2026-11-28; other full runs that day ended normally). With `--test-timeout=90000` the failure is reported at line 30, its `after` hook (`dropDatabase` / `disconnect`). Cause not found; use `--test-timeout` so that a hang is reported.

### 116. Request bodies and avatar upload — P1
`server.js` applies `REQUEST_BODY_LIMIT` (`config/limits.js`, `50mb`) to `express.json` and `urlencoded` globally, unauthenticated. The avatar upload is better than before (multer size limit, and `updateAvatar` refuses a declared type that does not start with `image/`) but still trusts the client: the type is the browser's header, any content is saved with a `.png` extension into `public/avatars`, which is served statically.
**Fix:** a small global body limit with a larger one only where needed; check the file's real signature.

---

## Half a day

### 155. The points chart is wrong before a balance reset or a deleted transfer — P3
No past balance is stored: `front/src/utils/pointsTrack.js` rebuilds it from today's balance by undoing completed transfers. Two things change balances or history without a matching transfer: accepting a center transfer sets `points` to 0 (`backend/services/centerTransfer/centerTransfer.accept.js:35`), and deleting an account for good removes its transfers, colleagues' balances unchanged (`backend/services/user/user.delete.js:53`). What the past line shows from before either one is shifted by the missing amount; today's balance and the estimate are right. Read from the code on 2026-12-01.
**Decide** whether to record these (a reset as a history entry, or a stored balance per transfer), or to start the line at the last reset.

### 117. No brute-force protection or throttling — P1
`package.json` has no `express-rate-limit` or `helmet`. `/auth/login`, `/auth/reset-password`, `/otp/verify` (6-digit codes) and `/otp/send` are open to unlimited guessing, and OTP verification has no attempt limit. The routes that must stay public (a screen needs them before an account exists) stay open to abuse until this is done: `POST /api/ticket/create` (spam and mail flooding to administrators), `POST /api/user/check-email`, `GET /api/user/info/:email`, `POST /api/user/create`, `POST /api/otp/*` (account enumeration, OTP guessing), and the scrapeable but harmless `GET /api/team/public/:centerId`, `GET /api/center`, `GET /api/stat*`. Because there is no limit, `previewUserPeriodImpact` (an N+1 walk of `dependsOn` children, with a period without `to` matching all future rows) is cheap to trigger and comparatively expensive to serve.

### 118. SNS inbound-mail webhook is unauthenticated — P1
`POST /api/ticket/inbound` (`services/email/email.inbound.js`) accepts any body: it does not verify the SNS signature or `TopicArn`, and it calls `confirmSubscription(message.SubscribeURL)` with a URL taken from the request (server-side request forgery). Anyone can inject ticket replies on behalf of any user, or make the server fetch arbitrary URLs.

### 169. The production backup cron turns the database back into a standalone server — P1
The cron line of the production server (`docker compose run --rm backup`, every 6 hours) reads `docker-compose.yml` alone, and `backup` depends on `database`: once production runs with `docker-compose.replicaset.yml`, Compose sees a different configuration and recreates the database container without its replica set, so the application (`replicaSet=rs0`) loses its database. Reproduced on 2026-12-21 in a copy on the test server. Production is not affected before the cut-over.
**Fix:** `docker compose run --rm --no-deps backup` in the crontab (checked: the container is kept and the backup works), step 5.2 of `docs/deployment/preproduction.md`. Since the same day the replica set is in `docker-compose.yml` itself and the second file is gone, so once production has the merged file no command can forget it.

### 119. Production MongoDB is a standalone server but several flows need transactions — P1
`inTransaction` (`utils/mongo.js`, used by team changes, cycle position changes, rotation activation, demand accept, cancel and withdraw, center transfer, and since 2026-11-28 every point transfer, a user's own and the job's) uses `session.withTransaction`, which fails on a standalone `mongod` ("Transaction numbers are only allowed on a replica set member or mongos"). The root `docker-compose.yml` starts `mongo:8.0` with `--bind_ip_all --port 27017` and no `--replSet`; only `backend/docker-compose.yml` (dev) sets `--replSet rs0`. If production runs this way, all of those flows return 500 (the transfer job moves nothing and leaves its transfers `pending`).
Production runs as a one-member replica set since 2026-12-21; the setting is in the root `docker-compose.yml` (first in a separate `docker-compose.replicaset.yml`, merged the same day), with `&replicaSet=rs0` in `MONGO_URI`.
Center deletion stays without a transaction for this reason (it marks the center last, so it can be run again after a failure). Once production is a replica set, it can be wrapped in `inTransaction`.

---

## A day or two

### 120. Moving a team in the cycle also rewrites its past planning — P1
A team has one start of cycle (`Center.cycleAnchorDate` + `Team.cycleOffset`, `services/team/team.cycleIndex.js`) with no effective date, and base shifts are computed, not stored. `PUT /team/:id/cycle-position` (`services/team/team.cyclePosition.js`) cleans demands and entries from today on, but the new offset also applies to every earlier day: past calendars and work checks change. Found by reading the code on 2026-11-26, not reproduced.
**Fix:** needs a decision: keep dated cycle positions (one per change, resolved per day like rotation activations).

### 121. A day of an activated rotation can be edited after a simple confirmation — P1
`PUT /rotation/:id/day` with `confirmed: true` (`services/rotation/rotation.update.js`) changes the `Shift` document in place, on purpose and provisionally (decision 2026-11-26). Past plannings and work checks change, open and accepted demands silently get the new hours (no compatibility check, no email, points unchanged), and a variation's new hours apply to every demand or entry that chose it.
**Fix:** remove the bypass (refuse whenever there is an activation date, offering to duplicate the rotation), or version the days so that an edit only applies from a date.

### 122. The `confirmed` flag is advisory and not bound to what was previewed — P2
The client may send `confirmed: true` at any time; the server does not check that the caller saw the impact. Between the 409 preview and the confirmation, new substitutions or entries can appear and be cancelled without the user having seen them. The rotation activation flow and the team cycle position flow (`PUT /team/:id/cycle-position`) behave the same (the confirm path recomputes the changes instead of applying the previewed ones). Not a privilege issue, the safeguard is only UX.

### 123. Navigation restructuring only partly verified — P2
`router/index.js`, `router/tabMemory.js`, `layouts/*`, the root pages and the per-tab piles were checked with the route table, a Node model of the piles and the back rule, and the real browser history on a scratch build with the auth guard skipped; **nothing was run signed in**. The history handling (back to the dashboard from a tab root, dashboard seeded below pages opened directly) is switched off in `router/index.js`, so points 3 and 4 only apply once it is back. Open points:
1. the bare root addresses `/admin`, `/center` and `/demand-page` match a root page with nothing inside (blank page): they have no redirect;
2. the shell's `<transition>` and `@enter` scroll hook do not run between two pages of one section (the root page stays mounted), and a sub-page registered by the `alternative` layout restores scroll when the layout updates, which can clamp to the previous page's height (see the scroll-restoration note in `CLAUDE.md`);
3. Android's hardware back has no handler (`@capacitor/app` is not installed), untested on a device, and cannot exit the app from the dashboard on purpose;
4. a back to `/loading` is redirected to the dashboard; the pending-route flow after login was not exercised;
5. the modals (assistance, dashboard transaction history), the toolbar back arrow, the redirects of the old addresses and the users pages for non-admin members were not exercised.

---

## Several days, or a decision first

### 124. Duplicate day and variation names are never detected — P3
`registerShift` and `registerVariation` (`rotation.create.js`) look for the same name in `newRotation.days` / `shift.variations`, which hold ids, not documents: the check never matches (the first one also compares ids with an array). Two days or two variations of a day can have the same name. **Decide** whether this can legitimately happen before enforcing it; if not, check the received names in `rotation.days.js`.

### 157. The server lets a swap-only demand be accepted as a replacement — P2
`POST /demand/:id/accept` never reads `demand.type` (`assertCanAccept`, `services/demand/demand.acceptCheck.js`): a demand of type `switch` can be taken as a replacement by a direct call. The front hides « Remplacer » for it (`DemandModal.vue`). The author asked for a shift in return and would be left replaced. Found by reading on 2026-12-01, not reproduced. It matters more since users without a team, who cannot swap, may accept replacements.
**Fix:** refuse `accept` (not `swap`) when `demand.type === 'switch'`, with a test.

### 126. Mails never checked in real mail clients — P3
No mail has been checked in Gmail, Outlook or Apple Mail, light or dark. On 2026-11-29 eight of them were looked at in headless Edge only, which says nothing about those clients (Outlook uses its own layout engine, and some clients recolor in dark mode).
**Fix:** send each sample of `/preview` to test mailboxes and check them.

### 142. Demand mails ignore the opt-out their footer promises — P2
The footer of every mail (`services/email/templates/base.mjml`) says to turn mails off in the profile. `acceptedDemand`, `withdrawal`, `cancelledDemand` and `systemCancel` are sent whatever `preferences.emails` says (`demand.emails.js`, `demand.changeNotifications.js`). The pool mail checks `all` and the category; the reminder, announcement, rotation, transfer and points mails check preferences too. The same footer is on mails that cannot be turned off (verification code, password reset, administrators). Found on 2026-11-29; who receives these mails was left unchanged.
**Fix:** needs a decision: which mails are mandatory. Then check the others with `wantsMail` and show the footer sentence only where it is true.

### 127. Stale calendar entries after a rotation, cycle or team change — P2
How a stale entry behaves (`applyEntries`, `planning.userShifts.js`; checked on 2026-11-26): an **assignment** with a shift (substitution, switch, assignment on a shift) replaces the base shift, so the old shift stays on screen and counts as work; a replaced poster stays "replaced". A **modification** is ignored when its shift no longer matches, except that `pres`, `variation` or `vic` still confirm an optional day of another shift. An **hour patch** is ignored when its shift no longer matches.
- **Activation added or removed** (`rotation.activation.js`): only demands are converted or cancelled. Cancelled and reopened ones clean their substitution entries; **converted** accepted demands keep entries on the old shifts, and no other entry is touched.
- Converted demands also keep `posterShift.selectedVariation` of the old shift.
- **Rotation day edit with `confirmed`** (#121): same `Shift` id, so entries stay attached with new hours, past included; a removed variation stays on the entries that use it; a day turned to rest drops its hour patches from the planning.
- **Cycle position** (`team.cyclePosition.js`): entries are cleaned only from the `date` sent by the client, which is not checked to be today, while the new offset applies to every day (#120).
- **`deleteCenter`**: demands and entries from today on are not cleaned; sanitizing them needs a transaction (#119).
- **Outdated demands**: a demand whose author no longer holds the shift cannot be accepted, but it stays listed until cancelled or expired.

### 128. Inactive accounts — P2
- Undecided: the scheduled transfer of a demand (work already done) still runs for an inactive account or a user with a pending center transfer.

### 140. The cycle migration can change past planning and leaves deleted teams out — P1
`backend/scripts/migrateCycleOffsets.js`. Do not drop `Team.cycleStartDate` before these are solved: past planning is computed from it.
- Deleted teams (`:62`) and deleted centers (`:123`) are never migrated and are not reported, although `computeUserShifts` reads deleted teams for past days. The local database holds 13 deleted teams with a `cycleStartDate` and no `cycleOffset`.
- `offset` is reduced modulo the **current** rotation length, and equivalence (`verifyEquivalence`, `:50`) is only checked with that length. A day under a rotation of another length changes when a team's start is a full current cycle or more after the anchor. Reproduced (past rotation 3 days, current 4, starts 7 days apart): the center is reported ready, is written, and that team's past day moves from cycle index 2 to 0. Future activations of another length are affected the same way.
- Read in the code, not reproduced: a center only partly migrated gets a new anchor (`:97`), while a deleted team that already has a `cycleOffset` keeps one relative to the old anchor.
- There is no `--check`: skipped and blocked centers exit 0, so nothing says when no team depends on the old field any more.

**Fix:** needs a decision. Check equivalence for every rotation length in the center's activation history (without reducing the offset modulo the current length, if the formula allows it), include deleted teams and centers, and add a `--check` that counts every team still read through `cycleStartDate`.

### 129. Day-field (`Date` → `YYYY-MM-DD`) and cycle migrations are not finished — P1
The twin fields, dual write and dual read are in place, but the data is only consistent once `node backend/scripts/migrateDayFields.js --apply --confirm=<db>` has run in each environment, then `--check` is clean and no `[jours]` line appears in the logs. Until then, rows without a twin work through the legacy fallback (logged), and any writer added without the twin silently creates drift. `Transaction.effectiveDate` has not been decided (day or instant). Everything to delete at cut-over is tagged `TEMPORARY(day-fields)` (`grep -rn "TEMPORARY(day-fields)" backend front/src`). The cycle migration (`migrateCycleOffsets.js`) has the same status per center: on the local database (dry-runs of 2026-11-29) one "Bordeaux" center is blocked (11 teams for a 12-day rotation) and another is ready; the day fields show 10 demands to fill and 1 rotation whose twin differs, all explained by data older than the dual write. See also #140.

### 130. Concurrent shifts on one day: what remains — P3
A day that holds two shifts is flagged (`concurrentShifts`, see `CLAUDE.md`), but by decision it is not modelled with several shifts, so on such a day:
- rest and workload rules count the latest shift only (they are only marked as possibly incomplete); the demand lists, the eligible user pool and the switch candidates carry no such mark;
- the hidden shift cannot be posted as a demand or modified;
- possible false flag: a dispo on one's own shift is deactivated by a later modification of the received shift (`calendarEntry.register.js`, `registerModification` replaces the day's latest modification whatever its shift); a swap entry created before `substitution.gave` existed reads as a replacement.

---

## Ignored for now
Open on purpose: the owner decided not to act on these yet. They are not ranked above.

### 138. A test announcement goes to two hardcoded personal addresses — P2
`getMailList` (`backend/controllers/announcement.controller.js`) returns two fixed personal addresses when `testMode` is true, whoever sends it: any administrator's "Envoi test" mails those people, and the addresses are in the source.
**If taken up:** send a test to the sender's own address.
*(Made on purpose, owner's decision of 2026-11-28.)*

### 137. The contact-message feature is unused and half-wired — P3
Nothing in the front creates a message (`createMessage` of `messageStore.js` is called by no screen) and no link leads to `pages/messages.vue`; tickets do that job. In `backend/controllers/message.controller.js`, `senderId` reads `req.user._id` (the token carries `userId`), so it is always empty; a message to a "local" administrator goes to the first one found in any center; `Message.centerId` is never filled. Since 2026-11-28 only the master reads messages. Found by reading the code; the local database holds none.
**If taken up:** delete the feature (model, routes, store, service, page), or finish it with a center per message.
*(Ignored, owner's decision of 2026-11-28.)*

### 106. The rotation creation form keeps its content once closed — P3
`front/src/components/Rotations/AddRotation/AddRotation.vue`: nothing resets `newRotation` and `currentWindow` when the dialog closes (it stays mounted), so the next "Ajouter" shows the previous name and days, and a failed save keeps them only by that accident (the dialog closes on submit).
*(Made on purpose, owner's decision of 2026-11-28.) Was #87.*

### 131. `FranceSection.vue` is used nowhere — P3
`components/Landing/FranceSection.vue` (the France map for the landing page) is imported nowhere since the placeholder comment was removed from `landing.vue` on 2026-11-25. The project rule is that dead front code is deleted.
**Fix:** delete it (it stays in git history) or put it back on the landing page.
*(Ignored on 2026-11-25.)*
*Was #65.*

### 132. Local admin passwords in production are guessable — P0
Existing production accounts `admin-<oaci>@celeste-app.fr` still have the old guessable password `admin-<oaci>` until changed by hand (operations, not code; not checkable from the repository). `backend/dev/seedDefaultConfig.js` also hardcodes the passwords `user` and `admin-lfbb` (acceptable only if strictly dev, see the `ensureDev` guard in `dev.routes.js`).
*(Ignored on 2026-11-26 by the owner's decision. The accounts have not been checked or changed.)*
*Was #2.*

### 133. Account recovery does not prove ownership of the legacy account — P1
`initiateAccountRecovery` (`controllers/accountRecovery.controller.js`, public route) lets anyone who knows a legacy account's `login` or old email claim it: nothing proves the caller owns it, because the OTP step is client side only. Proof of ownership would need, for instance, a code sent to the old address.
*(By design and not critical, owner's decision of 2026-11-26.)*
*Was #50.*

### 134. Startup admin accounts count as ordinary members — P2
`backend/bootstrap/seedAdmin.js:17` and `:62` give the master and each center's `admin-<oaci>` account `Number.MAX_SAFE_INTEGER` points, reset at every startup; the local ones are verified, active members of their center. Statistics leave them out (`personAccount()`, `utils/accounts.js`). Member and user lists still include them (so the admin panel's « Utilisateurs » tile does not equal the length of the list it opens), and they can send any number of points to a colleague. Read from the code, not reproduced.
Seen on the test server (2026-12-21): three transfers sent from `admin-lff1` on 2026-12-13 (10 million to 100 trillion points) gave three ordinary members huge balances. `personAccount()` leaves out the sending account, not the people who received its points, so the center's average balance (`services/stat/stat.center.js`) read about 588 billion instead of about 7.
*(Considered okay, owner's decision of 2026-11-28.)*
*Was #91.*

### 135. Center and role in the access token can be stale — P2
`middleware/centerAuth.js` (`loadCaller`) and the role guards trust `centerId`, `adminType` and `isAdmin` from the access token, so a user moved to another center or demoted keeps the old center and rights, **writes included**, until the token expires. The refresh reads them again from the database. The delay is `ACCESS_TOKEN_EXPIRY` (default 15 min): raising it widens the window. Deactivated and deleted accounts are not concerned: `verifyToken` re-reads the account on every authenticated route and refuses them.
*(15 minutes of stale data is acceptable, owner's decision of 2026-11-28.)*
*Was #39.*

### 136. `Demand.reservedForUserId` is not enforced — P3
The field is in `models/Demand.js` and nothing reads or writes it, so no demand can be reserved today. Whoever starts writing it must also enforce it in `assertCanAccept`, and clean it in `user.delete.js`.
*(Unused for now and might be used later: not an issue, owner's decision of 2026-11-28.)*
*Was part of S9.*

---

### 167. The donation card of the dashboard shows what looks like a sample IBAN — P1
`front/src/components/Financement/Donations.vue` (`paymentItems`): `FR76 3000 6000 0112 3456 7890 189` has the digits of the usual documentation example. Users are invited to copy it: a donation would not arrive. Put the real account (or remove the line) before release. Not checked: the phone number.

### 168. The figures of the financing page are typed by hand and stop in January 2026 — P3
`front/src/data/funding.js`: no expense after 2026-01-11, and the recurring costs counted the AI agent at 15 € a month (fixed 2026-12-15). Impact: the page can show a budget that is better than the real one. Update 2026-12-15: the six missing Hetzner invoices (Feb to Dec 2026) were added from the Hetzner invoice list; AWS mails run through December 2026 and Anthropic from November 2026. The recurring costs now hold the averages actually paid (server 4.99 €/month, agent IA 9.34 €/month averaged over the 19 months since June 2025, unpaid months included, mails 3.36 €/month, domain 18.70 €/year, database and backups 0). Still missing: Cursor / Anthropic between February and October 2026 and a domain renewal in 2026.

---

## Not covered
- `front/` beyond the issues listed above (auth storage in the browser, Capacitor config, XSS in rendered content). Mail layouts were checked in a desktop browser only.
- Runtime behaviour in production: tests run on scratch databases (`backend/test/`); the app was never exercised end to end against the production topology (replica set, team-change, cycle-position and rotation approval flows).
- Business-rule correctness of the shift/substitution computation beyond what the tests cover.
- Docker/nginx configuration beyond the files already noted.
- Front ESLint errors (about 150, see the roadmap) and the optional legacy-CSS leftovers (see the roadmap line of 2026-11-25).
