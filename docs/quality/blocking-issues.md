# Known issues

Last reviewed: 2026-11-25. Every issue below was checked against the code on that date unless it says otherwise. Scope: `backend/` in full (static checks, route/auth review); `front/` only where noted.

This file lists **open issues only** (a fixed one is removed: its fix is described in `CLAUDE.md`, the roadmap and git history), **ranked by how easy they are to fix** (cheapest first, severity breaking ties). Issue numbers are stable identifiers, so the numbering has gaps. **P0** = the app cannot run or is trivially compromised; **P1** = serious security/correctness defect; **P2** = latent bug or hardening; **P3** = cosmetic or housekeeping.

Whatever the ease, **#5 and #21 come before any production deploy**.

## Ranking

| Rank | # | Issue | Sev. | Effort |
|---|---|---|---|---|
| 1 | 36 | Rotation flow, smaller defects | P2 | under 1 h |
| 2 | 74 | The member list by team includes deleted teams | P3 | under 1 h |
| 2 | 76 | `/information` is not redirected to its first section | P3 | under 1 h |
| 2 | 77 | Replaced profile photos stay on disk | P3 | under 1 h |
| 3 | S8 | Cascade children lose the final status of the root | P1 | under 1 h |
| 4 | S4 | Any center member can cancel anyone's demand or mail the administration | P0 | 1 h |
| 6 | 5 | Server details committed to git | P0 | 1 h + rotation of credentials |
| 7 | 47 | Overlapping shifts counted twice in the 48 h total | P2 | 1-2 h |
| 8 | 23 | Cascaded cancellation mails give no reason | P2 | 1-2 h |
| 9 | 73 | A cycle move cleans a member's whole future, not only their days in the team | P2 | 1-2 h |
| 10 | 57 | A failed mail send is silent for most mails | P2 | 2 h |
| 11 | 69 | A failed startup request leaves the app on the loading screen | P2 | 2-3 h |
| 11 | 78 | Intermittent router error when a page is opened directly | P2 | to investigate |
| 12 | 20 | Admin routes without a center guard | P1 | 2 h |
| 13 | 11 | Request bodies and avatar upload | P1 | 2 h |
| 14 | 8 + 6 + 25 | No brute-force protection or throttling | P1 | half a day |
| 15 | 7 | SNS inbound-mail webhook is unauthenticated | P1 | half a day |
| 16 | 21 | Production MongoDB standalone, flows need transactions | P1 | half a day (ops) |
| 17 | 67 | Moving a team in the cycle also rewrites its past planning | P1 | 1-2 days |
| 18 | 68 | A day of an activated rotation can be edited after a simple confirmation | P1 | 1 h to remove, days to version |
| 19 | 39 | Center and role in the access token can be stale | P2 | 1 day |
| 20 | 22 | The `confirmed` flag is not bound to what was previewed | P2 | 1 day |
| 21 | 56 | Navigation restructuring only partly verified | P2 | 1 day of testing |
| 22 | 35 | Stale calendar entries after a rotation, cycle or team change | P2 | 1-2 days |
| 23 | S9 | Acceptance of a demand: two gaps left | P2 | half a day |
| 24 | 52 | Inactive accounts | P2 | 2 days |
| 25 | 61 | Mail leftovers: unused template, wording | P3 | 1 day |
| 26 | 40 | Day-field and cycle migrations are not finished | P1 | ops, several steps |
| — | 79 | A full backend test run can hang | P2 | to investigate |
| — | 80 | Templates reading names that do not exist | P2 | 1-2 h |
| — | 81 | The client chooses the `type` of a point transfer | P2 | under 1 h |
| — | 82 | Concurrent shifts on one day: what remains | P3 | several days |

Rows marked — were added after the ranking and are not ranked yet.

`S4`, `S8` and `S9` come from `docs/quality/calendar-substitution-review.md`, where they are described in full and were rechecked on 2026-11-25.

---

## Under an hour

### 77. Replaced profile photos stay on disk, and stay public — P3
`updateAvatar` (`backend/services/user/user.profile.js:59`) saves each upload under a new file name and does not delete the previous one. The old files remain in `public/avatars/`, served to anyone who has the address, and the hard deletion of an account (`user.delete.js`) only removes the current one. Found by reading the code on 2026-11-27, not reproduced.
**Fix:** delete the previous file after the account is updated. Files already orphaned need a one-off cleanup (those no account references).

### 76. `/information` is not redirected to its first section — P3
`front/src/pages/information/index.vue:5`: the `<route lang="yaml">` block with `redirect` is not applied. Seen on 2026-11-26 on a production build with a mock API: the address stays `/information`, so no section is shown under the toggle. The links of the app point to the sections, so only a typed or shared `/information` address is affected.

### 74. The member list by team includes deleted teams — P3
`getUsersGroupedByTeam` (`services/user/user.teamRead.js`, `GET /user/teams/:centerId`) reads `Team.find({ center })` without `deleted: false`, so a deleted team is returned like a live one. Reproduced on 2026-11-26. What the screens that use it show was not checked.
**Fix:** filter deleted teams, after checking that no screen relies on them (past dates can be asked for, and a team deleted since then had members).

### 36. Rotation flow, smaller defects — P2
- `saveRotation` (`rotation.create.js`) assumes `days` exists and fails with a 500 when it is missing; the `days` branch of `updateRotation` is dead (commented out).

### S8. Cascade children lose the final status of the root — P1
`services/demand/demand.cascade.js:100`: `cancelDemandWithSession(child._id, { visited, session, cancelledDemands })` drops `reason`, so when the root is cancelled with `system-cancelled` the children get `cancelled`. The parameter is also misnamed (it is a final **status**). Details in `calendar-substitution-review.md`.

---

## An hour

### S4. Any center member can cancel anyone's demand or mail the administration — P0
`POST /demand/:id/cancel` and `POST /demand/:id/send-email` are only behind `authorizeDemandAccess` (same center); `cancelDemand` uses `actorId` only for the notification. Rechecked 2026-11-25: still open. Details in `calendar-substitution-review.md`.
**Fix:** require the poster (or an admin of the center) in the service.

### 5. Server details committed to git — P0
Still tracked (`git ls-files`): `ssh_config` (production host IP, login `root`, `StrictHostKeyChecking no`, which disables host verification), `replacement.txt`, `Microsoft/Windows/PowerShell/PSReadLine/ConsoleHost_history.txt` (a shell history file: content not inspected), and an empty `.env`. `front/.env.production` only holds `VITE_API_URL=` (no secret). The JVM crash logs listed in the previous review are no longer tracked.
- History shows MongoDB credentials were committed then deleted (commits `3fe86b8`, `ee2c783`): they remain recoverable, **treat them as leaked and rotate them**.
**Fix:** `git rm --cached` the four files and add them to `.gitignore`; rotate the credentials; the `ssh_config` host-checking line needs fixing wherever it is really used.

---

## A few hours

### 73. A cycle move cleans a member's whole future, not only their days in the team — P2
`setTeamCyclePosition` (`services/team/team.cyclePosition.js`) sanitizes every affected member from the date with no end. A member whose time in the moved team is bounded (a reinforcement, or a move to another team later on) also loses demands and shift entries on days outside the team. Found by reading the code on 2026-11-26, older than the fix of #72.
**Fix:** sanitize only the periods where the member holds a moved team (`buildTeamSegments`, clipped to the date).

### 69. A failed startup request leaves the app on the loading screen — P2
`pages/loading.vue` awaits `initializeApp` (`composables/useAppInitialization.js`) and `App.vue` awaits `initializeCenters`, with no handling on screen: when one of these requests fails (500 or dropped connection), the loading page stays, with no message and no retry, and the errors are unhandled. Also, `handleResponse` (`config/api.js`) turns a 200 that is not JSON (an HTML fallback page) into `{}`, so the stores then fail with `newShifts.forEach is not a function`. Seen on 2026-11-26 in headless Edge against a stub API.
**Fix:** show an error with a retry button on the loading page, and treat a successful non-JSON response as an error.

### 47. Overlapping shifts counted twice in the 48 h total — P2
`checkWeeklyWorkHours` (`compatibility.rules.js`) sums the minutes of overlapping shifts instead of their union (the test is marked `todo`). It only matters once overlapping data exist (such a planning already fails the 11 h rule on the shifts involved, but not on unrelated targets).

### 23. Cascaded cancellation mails give no reason — P2
Cascaded children get the same cancellation mail as the demand that caused it, with nothing saying that their request depended on another one that was cancelled.

### 57. A failed mail send is silent for most mails — P2
`emailService.sendEmail` never throws; it returns `{ sent: false }`. The password reset (`email.resetPassword.js:40`) and the approval and rejection mails (`email.approval.js`) do not look at the result, and `sendMassEmail` / `sendBulkEmail` only count failures (the announcement and the ticket mails return the counts to their callers). A user waiting for a reset link gets "sent" whatever happened. There are no tests of the sender functions, only of the templates and of the points mails.

### 20. Admin routes without a center guard — P1
The center guards (`middleware/centerAuth.js`) cover users, teams, tickets, demands, rotations, grid/heatmap/timeline and announcement sending. Not covered (rechecked 2026-11-25):
- `GET /announcement/history` and `/stats` list **all** centers' announcements to any admin (`Announcement.find()`);
- `GET /message` and `PUT /message/:id/read` show every contact message to any admin (messages have no center; whether they are master-only is undecided);
- the team-change preview names people from cascaded requests of other users when someone previews their own change.

### 11. Request bodies and avatar upload — P1
`server.js` applies `REQUEST_BODY_LIMIT` (`config/limits.js`, `50mb`) to `express.json` and `urlencoded` globally, unauthenticated. The avatar upload is better than before (multer size limit, and `updateAvatar` refuses a declared type that does not start with `image/`) but still trusts the client: the type is the browser's header, any content is saved with a `.png` extension into `public/avatars`, which is served statically.
**Fix:** a small global body limit with a larger one only where needed; check the file's real signature.

---

### 78. Intermittent router error when a page is opened directly — P2
`TypeError: Invalid value used in weak set`, thrown from the setup of a component calling `useScrollRestoration()` (`front/src/layouts/alternative.vue`, from the stack of the built router chunk; the exact caller is not proven). Seen on 2026-11-27 on production builds with a **mock API**, opening `/information/patchnotes` directly in a fresh headless Edge (through the loading screen): 1 load out of 5 on the current code logged it and still showed the page; on an earlier build that also held a temporary extra page, 6 out of 6 stayed on `/loading`. `/dashboard`: 0 out of 5. Cause unknown; not checked with the real backend or another browser. May be related to #69 (stuck loading screen) and #56.

## Half a day

### 8, 6 and 25. No brute-force protection or throttling — P1
`package.json` has no `express-rate-limit` or `helmet`. `/auth/login`, `/auth/reset-password`, `/otp/verify` (6-digit codes) and `/otp/send` are open to unlimited guessing, and OTP verification has no attempt limit. The routes that must stay public (a screen needs them before an account exists) stay open to abuse until this is done: `POST /api/ticket/create` (spam and mail flooding to administrators), `POST /api/user/check-email`, `GET /api/user/info/:email`, `POST /api/user/create`, `POST /api/otp/*` (account enumeration, OTP guessing), and the scrapeable but harmless `GET /api/team/public/:centerId`, `GET /api/center`, `GET /api/stat*`. Because there is no limit, `previewUserPeriodImpact` (an N+1 walk of `dependsOn` children, with a period without `to` matching all future rows) is cheap to trigger and comparatively expensive to serve (#25).

### 7. SNS inbound-mail webhook is unauthenticated — P1
`POST /api/ticket/inbound` (`services/email/email.inbound.js`) accepts any body: it does not verify the SNS signature or `TopicArn`, and it calls `confirmSubscription(message.SubscribeURL)` with a URL taken from the request (server-side request forgery). Anyone can inject ticket replies on behalf of any user, or make the server fetch arbitrary URLs.

### 21. Production MongoDB is a standalone server but several flows need transactions — P1
`inTransaction` (`utils/mongo.js`, used by team changes, cycle position changes, rotation activation, demand accept, cancel and withdraw, center transfer) uses `session.withTransaction`, which fails on a standalone `mongod` ("Transaction numbers are only allowed on a replica set member or mongos"). The root `docker-compose.yml` starts `mongo:8.0` with `--bind_ip_all --port 27017` and no `--replSet`; only `backend/docker-compose.yml` (dev) sets `--replSet rs0`. If production runs this way, all of those flows return 500.
Center deletion stays without a transaction for this reason (it marks the center last, so it can be run again after a failure). Once production is a replica set, it can be wrapped in `inTransaction`.

---

## A day or two

### 68. A day of an activated rotation can be edited after a simple confirmation — P1
`PUT /rotation/:id/day` with `confirmed: true` (`services/rotation/rotation.update.js`) changes the `Shift` document in place, on purpose and provisionally (decision 2026-11-26). Past plannings and work checks change, open and accepted demands silently get the new hours (no compatibility check, no email, points unchanged), and a variation's new hours apply to every demand or entry that chose it.
**Fix:** remove the bypass (refuse whenever there is an activation date, offering to duplicate the rotation), or version the days so that an edit only applies from a date.

### 67. Moving a team in the cycle also rewrites its past planning — P1
A team has one start of cycle (`Center.cycleAnchorDate` + `Team.cycleOffset`, `services/team/team.cycleIndex.js`) with no effective date, and base shifts are computed, not stored. `PUT /team/:id/cycle-position` (`services/team/team.cyclePosition.js`) cleans demands and entries from today on, but the new offset also applies to every earlier day: past calendars and work checks change. Found by reading the code on 2026-11-26, not reproduced.
**Fix:** needs a decision: keep dated cycle positions (one per change, resolved per day like rotation activations).

### 39. Center and role in the access token can be stale — P2
`middleware/centerAuth.js` (`loadCaller`) trusts `centerId`, `adminType` and `isAdmin` from the JWT (access lifetime 15 min). A user moved to another center, demoted or deleted keeps their old center and role until the token expires (`verifyUserActive` already re-reads the account for deactivation, so reading the role and center there too would fix it).

### 22. The `confirmed` flag is advisory and not bound to what was previewed — P2
The client may send `confirmed: true` at any time; the server does not check that the caller saw the impact. Between the 409 preview and the confirmation, new substitutions or entries can appear and be cancelled without the user having seen them. The rotation activation flow and the team cycle position flow (`PUT /team/:id/cycle-position`) behave the same (the confirm path recomputes the changes instead of applying the previewed ones). Not a privilege issue, the safeguard is only UX.

### 56. Navigation restructuring only partly verified — P2
`router/index.js`, `router/tabMemory.js`, `layouts/*`, the root pages and the per-tab piles were checked with the route table, a Node model of the piles and the back rule, and the real browser history on a scratch build with the auth guard skipped; **nothing was run signed in**. The history handling (back to the dashboard from a tab root, dashboard seeded below pages opened directly) is switched off in `router/index.js`, so points 3 and 4 only apply once it is back. Open points:
1. the bare root addresses `/admin`, `/center` and `/demand-page` match a root page with nothing inside (blank page): they have no redirect;
2. the shell's `<transition>` and `@enter` scroll hook do not run between two pages of one section (the root page stays mounted), and a sub-page registered by the `alternative` layout restores scroll when the layout updates, which can clamp to the previous page's height (see the scroll-restoration note in `CLAUDE.md`);
3. Android's hardware back has no handler (`@capacitor/app` is not installed), untested on a device, and cannot exit the app from the dashboard on purpose;
4. a back to `/loading` is redirected to the dashboard; the pending-route flow after login was not exercised;
5. the modals (assistance, dashboard transaction history), the toolbar back arrow, the redirects of the old addresses and the users pages for non-admin members were not exercised.

### 35. Stale calendar entries after a rotation, cycle or team change — P2
How a stale entry behaves (`applyEntries`, `planning.userShifts.js`; checked on 2026-11-26): an **assignment** with a shift (substitution, switch, assignment on a shift) replaces the base shift, so the old shift stays on screen and counts as work; a replaced poster stays "replaced". A **modification** is ignored when its shift no longer matches, except that `pres`, `variation` or `vic` still confirm an optional day of another shift. An **hour patch** is ignored when its shift no longer matches.
- **Activation added or removed** (`rotation.activation.js`): only demands are converted or cancelled. Cancelled and reopened ones clean their substitution entries; **converted** accepted demands keep entries on the old shifts, and no other entry is touched.
- Converted demands also keep `posterShift.selectedVariation` of the old shift.
- **Rotation day edit with `confirmed`** (#68): same `Shift` id, so entries stay attached with new hours, past included; a removed variation stays on the entries that use it; a day turned to rest drops its hour patches from the planning.
- **Cycle position** (`team.cyclePosition.js`): entries are cleaned only from the `date` sent by the client, which is not checked to be today, while the new offset applies to every day (#67).
- **`deleteCenter`**: demands and entries from today on are not cleaned; sanitizing them needs a transaction (#21).
- **Outdated demands**: a demand whose author no longer holds the shift cannot be accepted, but it stays listed until cancelled or expired.

### S9. Acceptance of a demand: what remains — P2
- A past demand that the 30-minute job has not expired yet can still be cancelled or withdrawn.
- `Demand.reservedForUserId` is read nowhere, so a reserved demand is open to everyone.

---

## Several days, or a decision first

### 82. Concurrent shifts on one day: what remains — P3
A day that holds two shifts is flagged (`concurrentShifts`, see `CLAUDE.md`), but by decision it is not modelled with several shifts, so on such a day:
- rest and workload rules count the latest shift only (they are only marked as possibly incomplete); the demand lists, the eligible user pool and the switch candidates carry no such mark;
- the hidden shift cannot be posted as a demand or modified;
- possible false flag: a dispo on one's own shift is deactivated by a later modification of the received shift (`calendarEntry.register.js`, `registerModification` replaces the day's latest modification whatever its shift); a swap entry created before `substitution.gave` existed reads as a replacement.

### 52. Inactive accounts — P2
- Undecided: a demand-linked scheduled transfer (work already done) still runs for an inactive account, and any scheduled transfer runs for a user with a pending center transfer.
- `services/transaction/transaction.scheduled.js` does not check `isActive`: a manual transfer created through another path for an inactive account would run.

### 79. A full backend test run can hang — P2
`npm test` (`backend/package.json`, test files run in parallel against the same MongoDB) has sometimes never ended, stuck on `test/demandExpiry.db.test.js`, which passes alone in about 1 s (seen several times on 2026-11-28; other full runs that day ended normally). With `--test-timeout=90000` the failure is reported at line 30, its `after` hook (`dropDatabase` / `disconnect`). Cause not found; use `--test-timeout` so that a hang is reported.

### 80. Templates reading names that do not exist — P2
Found 2026-11-28 while compiling the dialog templates (both were there before):
- `front/src/components/Tickets/TicketDetails.vue`: `ReplyDialog` has `@reply-sent="handleReplySent"`, which is not defined: nothing happens after a reply.
- `front/src/pages/admin/emails.vue`: the email preview dialog reads `emailPreview`, which is not defined: it always shows the placeholder text (and its trigger `handlePreview` is only in commented-out code). The template there would be rendered with `v-html`, so sanitise it if it is ever wired.

### 81. The client chooses the `type` of a point transfer — P2
`backend/services/user/user.points.js` (`type: type || 'transfer'`, from the request body): a manual transfer can be stored as `replacement` or `swap`, the types of demand transfers. The shared cancellation rules no longer rely on `type` (`transaction.pending.js`), but the history and any later code reading it can be fooled. **Fix:** the server sets `transfer` for a manual one.

### 61. Mail leftovers — P3
- The template `unacceptedDemand` is sent by nothing.
- `rotationChange` is sent when the activation is saved, even for a date far ahead, and nothing is sent when an activation is removed (a rotation announced earlier is not retracted).
- The points template `pointsTransferCancelled` has a reason `cancelledByUser` that nothing triggers (no route cancels a manual deferred transfer).
- `cancelledDemand` always says "demande de remplacement" (even for a switch) and shows the poster's full last name where the other demand mails abbreviate it; its `accepters` and `youWereAccepter` branches never run.
- The announcement mail never receives a date, author, details or link (only title, message, scope and center name) and is not addressed to the user by name.
- `newTicket` ignores `creationDate`, `adminNotification` ignores `center`, `ticketReply` ignores `adminName`.
- Mails of demands are not tested against real mail clients (Gmail, Outlook, Apple Mail, dark mode).

### 40. Day-field (`Date` → `YYYY-MM-DD`) and cycle migrations are not finished — P1
The twin fields, dual write and dual read are in place, but the data is only consistent once `node backend/scripts/migrateDayFields.js --apply --confirm=<db>` has run in each environment, then `--check` is clean and no `[jours]` line appears in the logs. Until then, rows without a twin work through the legacy fallback (logged), and any writer added without the twin silently creates drift. `Transaction.effectiveDate` has not been decided (day or instant). Everything to delete at cut-over is tagged `TEMPORARY(day-fields)` (`grep -rn "TEMPORARY(day-fields)" backend front/src`). The cycle migration (`migrateCycleOffsets.js`) has the same status per center: the local "Bordeaux" center is blocked by an anomaly (12 teams vs a 2-day rotation).

---

## Ignored for now
Open on purpose: the owner decided not to act on these yet. They are not ranked above.

### 65. `FranceSection.vue` is used nowhere — P3
`components/Landing/FranceSection.vue` (the France map for the landing page) is imported nowhere since the placeholder comment was removed from `landing.vue` on 2026-11-25. The project rule is that dead front code is deleted.
**Fix:** delete it (it stays in git history) or put it back on the landing page.
*(Ignored on 2026-11-25.)*

### 2. Local admin passwords in production are guessable — P0
Existing production accounts `admin-<oaci>@celeste-app.fr` still have the old guessable password `admin-<oaci>` until changed by hand (operations, not code; not checkable from the repository). `backend/dev/seedDefaultConfig.js` also hardcodes the passwords `user` and `admin-lfbb` (acceptable only if strictly dev, see the `ensureDev` guard in `dev.routes.js`).
*(Ignored on 2026-11-26 by the owner's decision. The accounts have not been checked or changed.)*

### 50. Account recovery does not prove ownership of the legacy account — P1
`initiateAccountRecovery` (`controllers/accountRecovery.controller.js`, public route) lets anyone who knows a legacy account's `login` or old email claim it: nothing proves the caller owns it, because the OTP step is client side only. Proof of ownership would need, for instance, a code sent to the old address.
*(By design and not critical, owner's decision of 2026-11-26. Nothing changed.)*

---

## Not covered
- `front/` beyond the issues listed above (auth storage in the browser, Capacitor config, XSS in rendered content). Mail layouts were checked in a desktop browser only.
- Runtime behaviour in production: tests run on scratch databases (`backend/test/`); the app was never exercised end to end against the production topology (replica set, team-change, cycle-position and rotation approval flows).
- Business-rule correctness of the shift/substitution computation beyond what the tests cover.
- Docker/nginx configuration beyond the files already noted.
- Front ESLint errors (about 150, see the roadmap) and the optional legacy-CSS leftovers (see the roadmap line of 2026-11-25).
