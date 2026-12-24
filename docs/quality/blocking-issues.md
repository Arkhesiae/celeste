# Known issues

Started on 2026-12-22 from the open issues of [`../archive/2026-12-22-v1.1/blocking-issues.md`](../archive/2026-12-22-v1.1/blocking-issues.md). Production runs v1.1 since that day, as a MongoDB replica set. Last full review: 2026-12-23 (#170 to #197; what it covered is under "Not covered").

This file lists **open issues only**: a fixed one is removed, and its fix is described in `CLAUDE.md`, the roadmap and git history. Issues are **grouped by how easy they are to fix**, simplest first, most serious first inside a group. Numbers stay the same (code and `CLAUDE.md` refer to them); a new issue takes the next free number, **199**.

Severity: P0 exploitable or data loss, P1 serious, P2 wrong but limited, P3 untidy.

## Ranking

| # | Issue | Sev. | Effort |
|---|---|---|---|
| | **First: small and serious** | | |
| 173 | The public legacy-account lookup returns the old password field | P1 | under 1 h |
| 175 | Password changes skip the rules of the sign-up | P2 | 1-2 h |
| | **Quick cleanups: less code** | | |
| 174 | `POST /demand/recategorize` returns demands of other centers, and nothing calls it | P2 | under 1 h |
| 176 | Front components used nowhere | P3 | under 1 h |
| 178 | Backend code that nothing calls | P3 | 1 h |
| 179 | `ticket.controller.js` repeats checks the route already makes | P3 | 1-2 h |
| 180 | Dependencies that are not used or are listed twice | P3 | under 1 h |
| 181 | Debug logs, commented code and references to closed issues | P3 | 1 h |
| 177 | The centers map is not displayed any more | P3 | 1 h, after a decision |
| | **Under an hour** | | |
| 159 | Android app refused by CORS | P1 | under 1 h |
| 182 | Demand cards: a swap shows 0 points, and an interest is never confirmed | P2 | under 1 h |
| 185 | Two variables for the address of the front | P2 | under 1 h |
| 186 | The default of the delayed demand mails differs between code and description | P2 | under 1 h, after a decision |
| 165 | In a mobile browser the `--safe-area-*` variables are forced to 0 | P2 | under 1 h |
| 188 | Unexpected errors are replaced before being logged | P2 | under 1 h |
| 160 | A refused avatar upload is not reported | P2 | 1 h |
| 184 | The announcement page shows more recipients than will be mailed | P3 | under 1 h |
| 164 | Without a built front, any non-API address answers 500 instead of 404 | P3 | under 1 h |
| 105 | An unknown user address answers "admin rights required" instead of 404 | P3 | under 1 h |
| 124 | Duplicate day and variation names are never detected | P3 | under 1 h, after a decision |
| 196 | The cycle check of `Demand.dependsOn` only follows part of the graph | P3 | under 1 h, after a decision |
| 197 | The Docker image is not reproducible | P3 | 1 h |
| 198 | No test checks which writes a plain member may do | P3 | 1-2 h |
| | **Harmonisation** | | |
| 187 | "Today" is computed in several ways, some a day late after midnight | P2 | 1-2 h |
| 189 | Styles and colours that escape the shared ones | P3 | 1-2 h |
| 191 | Small duplicates | P3 | 2-3 h |
| 190 | Three demand cards rewrite the same display logic | P3 | half a day |
| 192 | Shared helpers that are not used everywhere | P3 | half a day |
| 193 | Conventions that drift | P3 | as files are touched |
| | **A few hours, or to investigate** | | |
| 116 | Request bodies and avatar upload | P1 | 2 h |
| 183 | Ticket replies lose who wrote them | P2 | 1-2 h |
| 194 | The contents of a new demand are not limited | P2 | 1-2 h |
| 108 | Overlapping shifts counted twice in the 48 h total | P2 | 1-2 h |
| 109 | Cascaded cancellation mails give no reason | P2 | 1-2 h |
| 110 | A cycle move cleans a member's whole future, not only their days in the team | P2 | 1-2 h |
| 150 | A front build run from a lowercase drive path (`c:...`) produces an app that does not start | P2 | 1 h |
| 112 | A network error at session resume ends the session | P2 | 2 h |
| 142 | Demand mails ignore the opt-out their footer promises | P2 | 2 h, after a decision |
| 111 | An administrator is not told when an approval or rejection mail fails | P3 | 1 h |
| 119 | Center deletion still runs without a transaction | P3 | 1-2 h |
| 166 | On touch devices tooltips now need a long press | P3 | 1-2 h, after a decision |
| 113 | Intermittent router error when a page is opened directly | P2 | to investigate |
| 114 | A full backend test run can hang | P2 | to investigate |
| | **Half a day** | | |
| 117 | No brute-force protection or throttling | P1 | half a day |
| 118 | SNS inbound-mail webhook is unauthenticated | P1 | half a day |
| 195 | Creating or renaming a center bypasses the shared rules | P2 | half a day |
| 155 | The points chart is wrong before a balance reset or a deleted transfer | P3 | half a day, after a decision |
| | **A day or more** | | |
| 121 | A day of an activated rotation can be edited after a simple confirmation | P1 | 1 h to remove, days to version |
| 129 | The cycle migration is not started | P1 | ops: dry-run, then `--apply` |
| 120 | Moving a team in the cycle also rewrites its past planning | P1 | 1-2 days |
| 122 | The `confirmed` flag is not bound to what was previewed | P2 | 1 day |
| 123 | Navigation restructuring only partly verified | P2 | 1 day of testing |
| 127 | Stale calendar entries after a rotation, cycle or team change | P2 | 1-2 days |
| 128 | Inactive accounts | P2 | 2 days |
| 130 | Concurrent shifts on one day: what remains | P3 | several days |

---

## First: small and serious

Security holes that take an hour or two each, reproduced on 2026-12-23.

### 173. The public legacy-account lookup returns the old password field — P1
`fetchLegacyUser` (`backend/controllers/accountRecovery.controller.js:34`, `GET /account-recovery/legacy-user`, no login) answers the whole `LegacyUser` document, `pass` included, to anyone who knows a login. Reproduced on 2026-12-23. #133 (accepted) is about proving ownership, not about this.
**Fix:** return only what the page shows: `prenom`, `nom`, `email`, `compte`, `equipe`, `tel`, `mailing`, `rappel`.

### 175. Password changes skip the rules of the sign-up — P2
`updatePassword` and `resetPassword` (`auth.passwordReset.js`) do not apply `MIN_PASSWORD_LENGTH` (one character accepted by `update-password`, reproduced on 2026-12-23). `update-password` does not ask for the current password: the check is a separate call (`/auth/verify-password`) that a client can skip. Neither change ends the other sessions (`refreshTokens`, valid 180 days; the comment of `auth.refreshToken.js:30` says 365).
**Fix:** one `assertPassword` for the three flows, the current password sent with the new one, `refreshTokens` emptied on both.

---

## Quick cleanups: less code

Mostly deletions, no behaviour to design. Each one is a commit of its own.

### 174. `POST /demand/recategorize` returns demands of other centers, and nothing calls it — P2
`recategorizeDemands` (`backend/services/demand/demand.list.js:123`) reads the ids of the body without looking at their center. Reproduced on 2026-12-23. Nothing calls the front method (`demandService.recategorizeDemands`) since the move to Pinia Colada.
**Fix:** delete the route, the handler, the service function and the front method, and the mention in `CLAUDE.md` ("Route file layout").

### 176. Front components used nowhere — P3
`common/ListHeader.vue` (226 lines, only named in a commented import, `UserList.vue:123`), `Financement/DevelopmentCostsCard.vue` (99), `Financement/Forecast12Months.vue` (51), `Dashboard/DashboardTeamCard.vue` (45). Also unused: `FRANCE_VIEWBOX` (`assets/map/franceOutline.js`).
**Fix:** delete them (about 420 lines). `FranceSection.vue` is #131, `CentersMapCard.vue` is #177.

### 178. Backend code that nothing calls — P3
- `announcement.controller.js:10-60` (commented code), `GET /announcement/stats` with `getStats`; in `models/Announcement.js`, the statics `getStats`, `getTemplateStats`, `getRecentActivity` and the fields `templateType` and `duration`, never written.
- `demand.controller.js`: `getAvailableUsers`. `GET /demand/user/:userId` and `GET /center/:centerId/active-rotation` have no caller in the front.
- `models/Banner.js`: `isCurrentlyVisible`, `isAcknowledgedBy`. `models/CalendarEntry.js`: two commented blocks (lines 70-81 and 163-165).
- `models/Demand.js`: `rotation` and `isTrueSwitch` are never stored; `demand.userPool.js:92` returns `user.currentTeam`, which is not a field.
**Fix:** delete; adjust `test/routeAccess.db.test.js` and `test/removedRoutes.db.test.js` for the removed routes.

### 179. `ticket.controller.js` repeats checks the route already makes — P3
272 lines: the id format is checked again by hand in eight places although `router.param('id', authorizeTicketAccess)` has loaded the ticket, the dead `addEmailReply` has its own email pattern, and nearly every `next(error)` follows a `console.error`. Dead: `addEmailReply` with `addEmailReplyToTicket` (`ticket.reply.js:48`), and `markReplySent` with its route and front method.
**Fix:** the form of `rotation.controller.js` (read, call the service, answer), about 100 lines.

### 180. Dependencies that are not used or are listed twice — P3
Backend: `@vueuse/core` and `sass` are never imported, `nodemon` is in both lists, `uuid` only fills a `User` field that the schema does not have (`user.create.js:27`). Root `package.json`: `git-filter-repo`, `mongosh`. Front: `npm-check-updates`, and both `sass` and `sass-embedded` (check which one Vite takes before removing the other).

### 181. Debug logs, commented code and references to closed issues — P3
- Logs: `team.controller.js:53`, `calendarEntry.controller.js:99-123` (user id and result), `demand.userPool.js:32,110,116` (timings), `demand.withdraw.js:59` (a person's first name), `email.inbound.js` (the whole response object).
- Commented code: `TicketList.vue:147`, `UserList.vue:123`, `teams.vue:342`, `CalendarEntry.js`.
- Comments naming issues closed long ago, unreadable without the archive: #13, #45, #48, #72, #74, #75, #76 (`demand.switches.js`, `calendarEntry.cancel.js`, `demand.accept.js`, `demand.pendingTransactions.js`, two pages, tests); #119 in `team.delete.js`, `user.deactivate.js`, `user.delete.js` and `mongo.js` no longer concerns them.
**Fix:** delete; replace a reference by the reason in words.

### 177. The centers map is not displayed any more — P3
No page uses `Dashboard/CentersMapCard.vue` (378 lines), while `CLAUDE.md` described it as on the dashboard. Only it needs `GET /center/map`, `center.map.js`, `center.geocode.js`, `config/geocoding.js`, `test/centerMap.test.js`, `leaflet`, `world-atlas`, `topojson-client`, `npm run map:build` and `countries.json`.
**Decide:** put it back, or delete all of it (over 500 lines, three dependencies and the calls to Nominatim).

---

## Under an hour

### 159. Android app refused by CORS — P1
`backend/server.js:47` (origin allowlist) no longer allows `https://localhost`, the origin of the Capacitor Android app, which `main` allowed. Preflight verified on the built image on 2026-12-03; the app itself not tested. Only matters if an Android build is distributed.
**Fix:** add the origin back.

### 182. Demand cards: a swap shows 0 points, and an interest is never confirmed — P2
- `OwnDemandCard.vue:418` looks for the accepted swap with `s.id === demand.accepterShift.shift`: the items have no `id` and `shift` is an object, so an accepted swap always shows 0 points. Use `sameId(s.shift, demand.accepterShift.shift)`.
- `DemandCard.vue:377` waits for the text `'Interest added'`, the server answers `'Intérêt ajouté'`: the notification never appears. Read `demand.interested` instead of a message.
- `DemandModal.vue:395`: initials of a compound last name are joined with commas, and the fallback « Accepteur » can never apply.

Read in the code on 2026-12-23, not seen in a browser.

### 185. Two variables for the address of the front — P2
`auth.passwordReset.js:32` builds the reset link from `FRONTEND_URL` alone and falls back to `http://localhost:3000`; the rest uses `FRONT_URL`. A server where only `FRONT_URL` is set mails a dead link.
**Fix:** `FRONT_URL` everywhere, in one helper; remove `FRONTEND_URL` from `.env.example`, `email.renderer.js` and `deploy/preprod/docker-compose.yml`.

### 186. The default of the delayed demand mails differs between code and description — P2
`rule.predefined.js` creates « Envoi différé des demandes » **enabled**, with bands of 5 points and 15 minutes. The comment of `demand.mailWaves.js` says off by default, and its fallback values are 10 points and 30 minutes. A new installation therefore delays the mails.
**Decide** which is right, and keep the values in one place (`config/`).

### 165. In a mobile browser the `--safe-area-*` variables are forced to 0 — P2
`front/src/App.vue:32` (`watchSafeArea`): outside the native app the `capacitor-plugin-safe-area` web implementation does not fail, it answers 0 for every inset, so `applyInsets` overwrites `--safe-area-top/bottom/left/right` (set to `env(safe-area-inset-*, 20px)` in `styles/settings.scss`) with `0px`. In a mobile browser (an iPhone with a notch or home indicator, `viewport-fit=cover`) whatever reads these variables ignores the real inset: the app container's side margins, the mobile drawer's height, the full-screen dialog footer. The bottom bar, the `app` FABs and the page bottom are not affected: they read `env(safe-area-inset-bottom)` directly (`styles/safe-area.css`, 2026-12-09). Read in the plugin's code on 2026-12-09, not seen on a device.
**Fix:** apply the plugin's insets only on a native platform (`Capacitor.isNativePlatform()`).

### 188. Unexpected errors are replaced before being logged — P2
`demand.cancel.js:47`, `demand.withdraw.js:31,45,49` and `calendarEntry.cancel.js:107` turn any error into `new AppError('...', 500)` without logging it: the cause is lost. `demand.accept.js:42` and `calendarEntry.register.js:320` log it first, then do the same. `demand.controller.js:387` sends the mail server's error text to the client.
**Fix:** remove these `catch` blocks (`errorHandler` logs and answers a generic 500); 502 with a fixed message for the mail.

### 160. A refused avatar upload is not reported — P2
`updateAvatar` (`front/src/services/userService.js:113`) calls `fetch` directly: it does not look at the response status and does not renew an expired access token. After 15 minutes, or on any refusal, the dialog says the avatar was saved and the picture disappears. Read in the code on 2026-12-03, not reproduced.
**Fix:** go through `apiFetch`, without the JSON content type for a `FormData` body.

### 184. The announcement page shows more recipients than will be mailed — P3
`getUserCount` (`announcement.controller.js:65`) counts every account; `getRecipients` leaves out deactivated accounts and those who turned these mails off.
**Fix:** one filter for both.

### 164. Without a built front, any non-API address answers 500 instead of 404 — P3
`backend/server.js:90` (SPA catch-all) sends `public/index.html`, which only exists in the Docker image (the Dockerfile copies the built front there). In development the file is missing, so every GET outside `/api` (a mistyped address, or a front whose `VITE_API_URL` lacks `/api`) logs `ENOENT ... public/index.html` and answers a generic 500. Seen on 2026-12-08: a local `front/.env.local` with `VITE_API_URL=http://<host>:3000` filled the backend log with these errors at every page load.
**Fix:** answer 404 (`AppError`) when `index.html` does not exist, or register the catch-all only when it does.

### 105. An unknown user address answers "admin rights required" instead of 404 — P3
`backend/routes/user.routes.js:80` and `:91`: `router.use(isAdmin)` and `router.use(isMasterAdmin)` also run for requests that no route of the file matches, so any unknown `/api/user/...` address (for instance the former `/user/:id/points/transfer`, still called by an app not updated) answers 403 about admin rights to everyone but the master admin, who gets the 404. Nothing is exposed; the message misleads the person and whoever debugs. Seen in `test/routeAccess.db.test.js` on 2026-11-28; the other route files with a `router.use` guard were not checked.
**Fix:** put those guards on a sub-router, or on each route of the two sections.

### 124. Duplicate day and variation names are never detected — P3
`registerShift` and `registerVariation` (`rotation.create.js`) look for the same name in `newRotation.days` / `shift.variations`, which hold ids, not documents: the check never matches (the first one also compares ids with an array). Two days or two variations of a day can have the same name. **Decide** whether this can legitimately happen before enforcing it; if not, check the received names in `rotation.days.js`.

### 196. The cycle check of `Demand.dependsOn` only follows part of the graph — P3
The `pre('save')` of `models/Demand.js` was written for one parent; `dependsOn` is now a list. It follows a single branch, compares joined ids, and reads outside the transaction, for one or more queries at every save.
**Decide:** new demands only depend on existing ones, and an acceptance adds the demand its shift came from: if a cycle cannot occur, delete the check; otherwise rewrite it at acceptance.

### 197. The Docker image is not reproducible — P3
`Dockerfile` runs `npm install` instead of `npm ci`, so the lock files do not bind it, and ships the development dependencies and the tests. No `engines` in the `package.json` files.
**Fix:** `npm ci` for the front, `npm ci --omit=dev` for the backend, `backend/test` in `.dockerignore`, `engines` on Node 20.

### 198. No test checks which writes a plain member may do — P3
`test/routeAccess.db.test.js` calls the routes that carry an id as the administrator of another center. It does not call the writes as a plain member, which is how the rule routes stayed open to everyone until 2026-12-24.
**Fix:** call every write as a plain member of the center and expect 403, except for a written list of the allowed ones.

---

## Harmonisation

One way to do each thing. The rules to follow are in `CLAUDE.md`, "Coding guidelines".

### 187. "Today" is computed in several ways, some a day late after midnight — P2
`todayKey()` (`front/src/utils/dayFields.js:18`), the shared helper, gives the **UTC** day: between midnight and 1 or 2 a.m. in Paris it is still yesterday. Same in `ShiftCard.vue:248` (is the day past), `VacationCards.vue:39` (the « Aujourd'hui » card), `BirthDateDialog.vue:57` and `TeamChangeDialog.vue:148`. `TeamMembersList.vue:40` and `TeamTimeline.vue:70` use the browser's day, `DemandHeatmapCard.vue:105` and `UpcomingWorkWindow.vue:36` the center's, which is the right one. In the backend, `user.create.js` starts the first team on the UTC day.
**Fix:** make `todayKey` return the day of the user's center and use it everywhere.

### 189. Styles and colours that escape the shared ones — P3
- `DemandCard.vue:401` and `patchnotes.vue:392` have a `<style>` without `scoped`: they redefine `.cursor-pointer`, `.disabled`, `.order-1`, `.order-2`, `.dashed` and `.transition-all` for the whole app once loaded.
- `BannerList.vue` and `pages/admin/banners.vue` hold the same table of eight hex colours.
- About 40 scoped classes are declared and not used in their file, most in `CalendarMonth.vue`, `TicketList.vue`, `EmailButton.vue`, `MainTitle.vue` and `WelcomeTitle.vue` (from a scan: check each before deleting).

### 191. Small duplicates — P3
- `Dashboard/DemandCards.vue` and `Demands/OwnDemands.vue` compute the same three lists (pending, upcoming, replacements): move them to `useDemands()`. The filter of the first one is never changed.
- `TicketStatus.vue` and `MobileStatusChip.vue`: same labels and colours, and only the second knows `done` (« Traité »), which the server accepts.
- `AddOrEditDay.vue`: the empty day is written three times.
- `PasswordDialog.vue` and `reset-password.vue`: same password fields and rules.
- The master's center picker in `RotationsView`, `UserCandidatures`, `UserList` and `admin/demands.vue`.
- `demand.creation.js:52`: its own copy of `hasOpenDemandOn`.
- `'Europe/Paris'`: rewritten in `demand.reminder.js:30`, `ActivateRotationDialog.vue`, `CycleDayPicker.vue` and `queries/centers.js`.

### 190. Three demand cards rewrite the same display logic — P3
`DemandCard.vue`, `OwnDemandCard.vue` and `DemandModal.vue` (`components/Demands/DemandCards/`) each have their own `poster`, `accepter`, `getShiftHours`, `getShiftEndsNextDay`, `hasVariablePoints`, `totalPoints` or `timeSinceCreation`; `Admin/AdminDemandCard.vue` has another version that ignores the chosen variation, shows raw English types and statuses, and keeps a dead Vue 2 `filters` block (line 244). The wrong points of #182 come from this.
**Fix:** one composable `useDemandDisplay(demand)`, then the four files. Best done with #182.

### 192. Shared helpers that are not used everywhere — P3
- Ids compared with `===` in about 30 front files, and with `String()` or `toString()` in `Rule.js:36`, `center.map.js:57`, `stat.center.js:94,114`, `demand.creation.js:68`, `user.sanitizePeriod.js:96,207,210`: `sameId`.
- « Is this the master admin » written 27 times in 18 front files: a getter of `authStore`.
- Errors shown with `showNotification` and `error` or `onError` (20 calls) next to 49 `showError`; successes in `success`, `onSuccess` or `onPrimary` (47 calls): add `showSuccess`.
- Dates formatted by hand in `TicketList.vue`, `TransactionHistory.vue`, `UserCardDetails.vue`, `TeamOccurrence.vue`: `utils/formatDate.js`, `formatDay`.

One helper per change, across the whole front, rather than file by file.

### 193. Conventions that drift — P3
- Events: 58 in kebab-case, 35 in camelCase. `<script>` before `<template>` in 16 files. `lang="ts"` in 7 components, plain JavaScript elsewhere.
- Backend: 2 or 4 spaces (81 and 118 files); English messages in `rule.service.js`, `user.list.js:59`, `user.points.js:16`, `rotation.activation.js:366`; `{ success: true }` in the answers of `announcement`, `banner` and `stat`, against the documented shape; the same populate list of `posterShift` about ten times.

**Fix:** let the tools decide (Prettier and ESLint, in the front's planned formatting commit, then for the backend too). Correct the rest when a file is touched.

---

## A few hours, or to investigate

### 116. Request bodies and avatar upload — P1
`server.js` applies `REQUEST_BODY_LIMIT` (`config/limits.js`, `50mb`) to `express.json` and `urlencoded` globally, unauthenticated. The avatar upload is better than before (multer size limit, and `updateAvatar` refuses a declared type that does not start with `image/`) but still trusts the client: the type is the browser's header, any content is saved with a `.png` extension into `public/avatars`, which is served statically.
**Fix:** a small global body limit with a larger one only where needed; check the file's real signature.

### 183. Ticket replies lose who wrote them — P2
`sendTicketReply` (`services/ticket/ticket.reply.js`) receives the token's content, which has no name: every reply is signed « Support ». `senderEmail` is written by both reply paths but is not in the `replies` schema, so it is dropped. For a reply by mail, `email.inbound.js` looks the account up with `Name <address>` instead of the address, so it finds nobody as soon as the sender has a display name.
**Fix:** read the administrator's account, add the field to the schema (or stop writing it), use `parsed.from.value[0].address`.

### 194. The contents of a new demand are not limited — P2
`createDemand` (`services/demand/demand.creation.js`) accepts any number of points (only negative ones are refused, by the schema; `MAX_SHIFT_POINTS` is applied by the form only), a comment of any length, and `acceptedSwitches` naming shifts of any rotation or center. Read in the code, not reproduced.
**Fix:** validate in the controller; keep only shifts of the rotation in force that day.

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

### 112. A network error at session resume ends the session — P2
Read in the code, not reproduced: any failure of the token refresh, a network error included, calls the server logout (`front/src/stores/authStore.js`, `initializeAuth`). `handleResponse` (`front/src/config/api.js`) turns a 200 that is not JSON into `{}` (seen on 2026-11-26).
**Fix:** log out only when the session is refused, otherwise offer a retry; treat a successful non-JSON response as an error.

### 142. Demand mails ignore the opt-out their footer promises — P2
The footer of every mail (`services/email/templates/base.mjml`) says to turn mails off in the profile. `acceptedDemand`, `withdrawal`, `cancelledDemand` and `systemCancel` are sent whatever `preferences.emails` says (`demand.emails.js`, `demand.changeNotifications.js`). The pool mail checks `all` and the category; the reminder, announcement, rotation, transfer and points mails check preferences too. The same footer is on mails that cannot be turned off (verification code, password reset, administrators). Found on 2026-11-29; who receives these mails was left unchanged.
**Fix:** needs a decision: which mails are mandatory. Then check the others with `wantsMail` and show the footer sentence only where it is true.

### 111. An administrator is not told when an approval or rejection mail fails — P3
`approveUser` and `rejectPendingUser` (`services/user/user.account.js`) ignore the result of the mail: the account is changed, the failure is only logged. The other callers read it since 2026-11-29. The announcement and new-ticket mails count their failures.
**Fix:** return `mailSent` and say so on screen.

### 119. Center deletion still runs without a transaction — P3
`services/center/center.delete.js` (`deleteCenter`) does not use `inTransaction`: it was written for a standalone production `mongod`, which refuses transactions. Production runs as a one-member replica set since 2026-12-21 (setting in the root `docker-compose.yml`, `&replicaSet=rs0` in `MONGO_URI`), so every other flow that needs a transaction works there. A failed deletion still leaves the center visible and can be run again (it marks the center last), and demands and entries from today on are not cleaned (#127).
**Fix:** wrap `deleteCenter` in `inTransaction` and clean the upcoming period of its users with `sanitizeUserPeriods`.

### 166. On touch devices tooltips now need a long press — P3
Since Vuetify 4.4 a hover `v-tooltip` no longer opens on tap. Touched: the concurrent-shifts icon of `CalendarDayBlock.vue:57`, the bars of `MonthlyActivityCard.vue:32`, the variation hours of `VariationSelector.vue:37`, the refused swap of `DemandCard.vue:109`, the day type icons of `DayList.vue:4` and the icon buttons' labels (`ShiftCard.vue`, `CalendarPanel.vue`, `VariationSelector.vue`). `TeamGrid.vue` opens on click on touch devices and is not touched. Read in the installed code on 2026-12-11, not tried on a device.
**Fix:** decide which of these must answer a tap; give those `:open-on-hover="false"` and `open-on-click` on touch devices, or write the information on screen.

### 113. Intermittent router error when a page is opened directly — P2
`TypeError: Invalid value used in weak set`, thrown from the setup of a component calling `useScrollRestoration()` (`front/src/layouts/alternative.vue`, from the stack of the built router chunk; the exact caller is not proven). Seen on 2026-11-27 on production builds with a **mock API**, opening `/information/patchnotes` directly in a fresh headless Edge (through the loading screen): 1 load out of 5 on the current code logged it and still showed the page; on an earlier build that also held a temporary extra page, 6 out of 6 stayed on `/loading`. `/dashboard`: 0 out of 5. Cause unknown; not checked with the real backend or another browser. May be related to #112 (stuck loading screen) and #123.

### 114. A full backend test run can hang — P2
`npm test` (`backend/package.json`, test files run in parallel against the same MongoDB) has sometimes never ended, stuck on `test/demandExpiry.db.test.js`, which passes alone in about 1 s (seen several times on 2026-11-28; other full runs that day ended normally). With `--test-timeout=90000` the failure is reported at line 30, its `after` hook (`dropDatabase` / `disconnect`). Cause not found; use `--test-timeout` so that a hang is reported.

---

## Half a day

### 117. No brute-force protection or throttling — P1
`package.json` has no `express-rate-limit` or `helmet`. `/auth/login`, `/auth/reset-password`, `/otp/verify` (6-digit codes) and `/otp/send` are open to unlimited guessing, and OTP verification has no attempt limit. The routes that must stay public (a screen needs them before an account exists) stay open to abuse until this is done: `POST /api/ticket/create` (spam and mail flooding to administrators), `POST /api/user/check-email`, `GET /api/user/info/:email`, `POST /api/user/create`, `POST /api/otp/*` (account enumeration, OTP guessing), and the scrapeable but harmless `GET /api/team/public/:centerId`, `GET /api/center`, `GET /api/stat*`. Because there is no limit, `previewUserPeriodImpact` (an N+1 walk of `dependsOn` children, with a period without `to` matching all future rows) is cheap to trigger and comparatively expensive to serve.

### 118. SNS inbound-mail webhook is unauthenticated — P1
`POST /api/ticket/inbound` (`services/email/email.inbound.js`) accepts any body: it does not verify the SNS signature or `TopicArn`, and it calls `confirmSubscription(message.SubscribeURL)` with a URL taken from the request (server-side request forgery). Anyone can inject ticket replies on behalf of any user, or make the server fetch arbitrary URLs.

### 195. Creating or renaming a center bypasses the shared rules — P2
`center.controller.js`: `addCenter` sets the `centerId` of an existing account directly, while `leaveCenter` is meant to be the only way (its demands, team and entries in the old center stay), and creates centers, then teams, then the administrator without a transaction. `updateCenter` accepts a deleted center and writes `adminId`, a field the schema does not have. The three reads per center run one query per center, deleted ones included.
**Fix:** move to `services/center/` with `inTransaction`, `findLiveCenter` and `leaveCenter`. **To confirm:** is a new center ever given an administrator who already belongs to another one?

### 155. The points chart is wrong before a balance reset or a deleted transfer — P3
No past balance is stored: `front/src/utils/pointsTrack.js` rebuilds it from today's balance by undoing completed transfers. Two things change balances or history without a matching transfer: accepting a center transfer sets `points` to 0 (`backend/services/centerTransfer/centerTransfer.accept.js:35`), and deleting an account for good removes its transfers, colleagues' balances unchanged (`backend/services/user/user.delete.js:53`). What the past line shows from before either one is shifted by the missing amount; today's balance and the estimate are right. Read from the code on 2026-12-01.
**Decide** whether to record these (a reset as a history entry, or a stored balance per transfer), or to start the line at the last reset.

---

## A day or more

### 121. A day of an activated rotation can be edited after a simple confirmation — P1
`PUT /rotation/:id/day` with `confirmed: true` (`services/rotation/rotation.update.js`) changes the `Shift` document in place, on purpose and provisionally (decision 2026-11-26). Past plannings and work checks change, open and accepted demands silently get the new hours (no compatibility check, no email, points unchanged), and a variation's new hours apply to every demand or entry that chose it.
**Fix:** remove the bypass (refuse whenever there is an activation date, offering to duplicate the rotation), or version the days so that an edit only applies from a date.

### 129. The cycle migration is not started — P1
**Day fields: fixed on 2026-12-21.** Production and test hold every day as a string, the code no longer writes or reads the old `Date` fields. `scripts/dropOldDayFields.js` was run in production on 2026-12-22 after deploying v1.1 (0 old field left); the test server and local databases are cloned from production, so the script was deleted (last present in commit `0520e9d`).
**Remains, cycle:** on 2026-12-21 no team has a `cycleOffset` and no center an anchor, in production and test: 97 teams are read through `Team.cycleStartDate`, so that field and its fallback (tagged `TEMPORARY(day-fields)`) must stay until `migrateCycleOffsets.js` is run (it can be since #140 was fixed on 2026-12-22; deleted teams stay on `cycleStartDate` after it). On the local database (dry-runs of 2026-11-29) one "Bordeaux" center was blocked (11 teams for a 12-day rotation).

### 120. Moving a team in the cycle also rewrites its past planning — P1
A team has one start of cycle (`Center.cycleAnchorDay` + `Team.cycleOffset`, `services/team/team.cycleIndex.js`) with no effective date, and base shifts are computed, not stored. `PUT /team/:id/cycle-position` (`services/team/team.cyclePosition.js`) cleans demands and entries from today on, but the new offset also applies to every earlier day: past calendars and work checks change. Found by reading the code on 2026-11-26, not reproduced.
**Fix:** needs a decision: keep dated cycle positions (one per change, resolved per day like rotation activations).

### 122. The `confirmed` flag is advisory and not bound to what was previewed — P2
The client may send `confirmed: true` at any time; the server does not check that the caller saw the impact. Between the 409 preview and the confirmation, new substitutions or entries can appear and be cancelled without the user having seen them. The rotation activation flow and the team cycle position flow (`PUT /team/:id/cycle-position`) behave the same (the confirm path recomputes the changes instead of applying the previewed ones). Not a privilege issue, the safeguard is only UX.

### 123. Navigation restructuring only partly verified — P2
`router/index.js`, `router/tabMemory.js`, `layouts/*`, the root pages and the per-tab piles were checked with the route table, a Node model of the piles and the back rule, and the real browser history on a scratch build with the auth guard skipped; **nothing was run signed in**. The history handling (back to the dashboard from a tab root, dashboard seeded below pages opened directly) is switched off in `router/index.js`, so points 3 and 4 only apply once it is back. Open points:
1. the bare root addresses `/admin`, `/center` and `/demand-page` match a root page with nothing inside (blank page): they have no redirect;
2. the shell's `<transition>` and `@enter` scroll hook do not run between two pages of one section (the root page stays mounted), and a sub-page registered by the `alternative` layout restores scroll when the layout updates, which can clamp to the previous page's height (see the scroll-restoration note in `CLAUDE.md`);
3. Android's hardware back has no handler (`@capacitor/app` is not installed), untested on a device, and cannot exit the app from the dashboard on purpose;
4. a back to `/loading` is redirected to the dashboard; the pending-route flow after login was not exercised;
5. the modals (assistance, dashboard transaction history), the toolbar back arrow, the redirects of the old addresses and the users pages for non-admin members were not exercised.

### 127. Stale calendar entries after a rotation, cycle or team change — P2
How a stale entry behaves (`applyEntries`, `planning.userShifts.js`; checked on 2026-11-26): an **assignment** with a shift (substitution, switch, assignment on a shift) replaces the base shift, so the old shift stays on screen and counts as work; a replaced poster stays "replaced". A **modification** is ignored when its shift no longer matches, except that `pres`, `variation` or `vic` still confirm an optional day of another shift. An **hour patch** is ignored when its shift no longer matches.
- **Activation added or removed** (`rotation.activation.js`): only demands are converted or cancelled. Cancelled and reopened ones clean their substitution entries; **converted** accepted demands keep entries on the old shifts, and no other entry is touched.
- Converted demands also keep `posterShift.selectedVariation` of the old shift.
- **Rotation day edit with `confirmed`** (#121): same `Shift` id, so entries stay attached with new hours, past included; a removed variation stays on the entries that use it; a day turned to rest drops its hour patches from the planning.
- **Cycle position** (`team.cyclePosition.js`): entries are cleaned only from the `date` sent by the client, which is not checked to be today, while the new offset applies to every day (#120).
- **`deleteCenter`**: demands and entries from today on are not cleaned; sanitizing them needs a transaction, possible since production is a replica set (#119).
- **Outdated demands**: a demand whose author no longer holds the shift cannot be accepted, but it stays listed until cancelled or expired.

### 128. Inactive accounts — P2
- Undecided: the scheduled transfer of a demand (work already done) still runs for an inactive account or a user with a pending center transfer.

### 130. Concurrent shifts on one day: what remains — P3
A day that holds two shifts is flagged (`concurrentShifts`, see `CLAUDE.md`), but by decision it is not modelled with several shifts, so on such a day:
- rest and workload rules count the latest shift only (they are only marked as possibly incomplete); the demand lists, the eligible user pool and the switch candidates carry no such mark;
- the hidden shift cannot be posted as a demand or modified;
- possible false flag: a dispo on one's own shift is deactivated by a later modification of the received shift (`calendarEntry.register.js`, `registerModification` replaces the day's latest modification whatever its shift); a swap entry created before `substitution.gave` existed reads as a replacement.

---

## Ignored for now
Open on purpose: the owner decided not to act on these yet. They are not ranked above.

### 126. Mails never checked in real mail clients — P3
No mail has been checked in Gmail, Outlook or Apple Mail, light or dark. On 2026-11-29 eight of them were looked at in headless Edge only, which says nothing about those clients (Outlook uses its own layout engine, and some clients recolor in dark mode).
**Fix:** send each sample of `/preview` to test mailboxes and check them.
*(Ignored on purpose, owner's decision of 2026-12-23.)*

### 138. A test announcement goes to two hardcoded personal addresses — P2
`getMailList` (`backend/controllers/announcement.controller.js`) returns two fixed personal addresses when `testMode` is true, whoever sends it: any administrator's "Envoi test" mails those people, and the addresses are in the source.
**If taken up:** send a test to the sender's own address.
*(Made on purpose, owner's decision of 2026-11-28.)*

### 137. The contact-message feature is unused and half-wired — P3
Nothing in the front creates a message (`createMessage` and `deleteMessage` of `messageService.js` are called by no screen) and no link leads to `pages/messages.vue`; tickets do that job. In `backend/controllers/message.controller.js`, `senderId` reads `req.user._id` (the token carries `userId`), so it is always empty; a message to a "local" administrator goes to the first one found in any center; `Message.centerId` is never filled. Since 2026-11-28 only the master reads messages. Found by reading the code; the local database holds none.
**If taken up:** delete the feature (model, routes, service, page), or finish it with a center per message.
*(Ignored, owner's decision of 2026-11-28.)*

### 106. The rotation creation form keeps its content once closed — P3
`front/src/components/Rotations/AddRotation/AddRotation.vue`: nothing resets `newRotation` and `currentWindow` when the dialog closes (it stays mounted), so the next "Ajouter" shows the previous name and days, and a failed save keeps them only by that accident (the dialog closes on submit).
*(Made on purpose, owner's decision of 2026-11-28.) Was #87.*

### 163. Light theme: the switches of the parameters page barely show their state — INTENTIONAL, do not fix
`front/src/pages/profile/[userId]/parameters.vue` (scoped `:deep(.v-switch__track)`: a 5 % white track) and the same styling on `front/src/pages/admin/rules.vue` (`custom-switch`): the faint track is the owner's design, the state is given by the icon and the thumb. Do not drop or recolour these overrides, and do not report them again (decision of 2026-12-23).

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

## Not covered
Review of 2026-12-23: the backend was read (routes, controllers, models, middleware and the `auth`, `rule`, `demand`, `ticket` and `email` services line by line; `planning`, `rotation`, `team`, `user`, `stat` and `onboarding` mostly by scans); the front was scanned as a whole and its demand, ticket and day components read. ESLint: 0 errors, 45 warnings. Backend tests: all pass, except the known `todo` of #108.
- Nothing was opened in a browser or on a device: front defects come from reading the code.
- Front: auth storage in the browser, Capacitor configuration, XSS in rendered content.
- Mail templates, Docker, nginx and `deploy/` beyond the points listed above.
- Runtime behaviour in production: tests run on scratch databases (`backend/test/`); the app was never exercised end to end against the production topology (replica set, team-change, cycle-position and rotation approval flows).
- Business-rule correctness of the shift/substitution computation beyond what the tests cover.
