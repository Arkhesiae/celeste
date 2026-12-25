# Roadmap

Started on 2026-12-22, when v1.1 went to production. Everything done before that day is in [`../archive/2026-12-22-v1.1/roadmap.md`](../archive/2026-12-22-v1.1/roadmap.md).

One line per item, with the date. Move items between sections as they progress. Known defects are in [`../quality/blocking-issues.md`](../quality/blocking-issues.md), worked through in the order of its ranking table.

## Planned
- (2026-12-24) Major package updates, one at a time (#200), and a maintained Node version in the `Dockerfile`.
- (2026-12-23) Less code: the deletions of `docs/quality/blocking-issues.md`, "Quick cleanups" (#176 to #178, #199).
- (2026-12-23) Harmonisation: one way to do each thing (#187, #190 to #193), following the "Coding guidelines" of `CLAUDE.md`.
- (2026-12-04) Mobile app (Capacitor), later: Android origin in CORS (#159), sign-in without cookies, native features, Android upgrade to Capacitor 8, iOS project (`docs/deployment/preproduction.md`, section 6).
- (2026-11-30) Front tests (Vitest) for `front/src/queries/`: writes re-reading, end of session, calendar periods (`docs/architecture/pinia-stores-review.md`, section 10).
- (2026-11-30) Session resume: do not end the session on a network error (known issue #112, what remains).
- (2026-11-30) Windows: make the front build independent of the drive letter case (known issue #150).
- (2026-11-29) Close the remaining migration gaps before the cycle migration: cycle migration coverage and equivalence (known issue #140). `PlanningModification` data is not migrated (decision).
- (2026-11-24) Store the OLAF / ICNAGENDA declaration reminders of an accepted demand (two-state tiles already in `DemandModal.vue`, local state only): fields on `Demand`, who may set them, whether the other participant sees them.
- (2026-11-24) Decide whether the rotation mails need their own preference category, and which demand mails can be turned off (known issue #142).
- (2026-11-18) Inactive accounts, what remains (known issue #128): decide for the scheduled transfers of demands when the user is inactive or has a pending center transfer.
- (2026-11-18) Move the last raw `v-dialog` (loading spinner of `demand-page/demands/index.vue`) or keep it: the others are done, or kept on purpose (list in `CLAUDE.md`).
- (2026-11-17) Run `npm run format` once over `front/src` (about 260 files differ from Prettier) in its own commit, clear the 45 ESLint warnings (0 errors on 2026-12-22) and add `lint:check` / `format:check` to a pre-commit hook (husky + lint-staged).
- (2026-11-12) Backend restructuring, what remains is listed in `docs/architecture/backend-structure-review.md` (rechecked 2026-11-13): extract the controllers that still query models (`demand`, `center`, `team`, then the small ones) with input validation and the common response shape; a logger, backend lint and `engines`; file-naming and export-style exceptions; URL naming together with the front.
- (2026-11-07) Finish the cycle migration (phase 3): run `backend/scripts/migrateCycleOffsets.js` per environment (dry-run first), enforce teams = rotation days when a rotation is activated or a team is added / deleted (today only warnings), then drop `Team.cycleStartDate`. The local database's center "Bordeaux" is blocked by the script: 12 teams for a 2-day rotation.
- (2026-11-05) Convert remaining native `Date` / `toLocaleDateString({ timeZone })` date logic to Temporal (new convention in `CLAUDE.md`), progressively, when touching the code.
- (2026-11-02) Fix the rest of the rotation change flow: stale variations/entries (#127).
- (2026-11-02) Test the team-change approval flow in a browser against MongoDB (assign, replace, delete; with and without affected substitutions). Expected behaviours to confirm: retroactive changes also deactivate past shift-related calendar entries (completed substitutions are not cancelled, their entries are); `changes[].to` is inclusive; `assignTeamToUser` checks the team (404) before the user (404).
- (2026-11-02) Remove the dead conflict dialogs of the team UI, if any remain (check `Profile/TeamChangeDialog.vue`).
- (2026-11-02) Test team assignment / occurrence deletion end to end against MongoDB (sanitize + save in one transaction).
- (2026-11-02) Authentication and authorization fixes from `docs/quality/blocking-issues.md` (#117, #116, #118).

## In progress
- (2026-12-22) Release v1.1.1 (patch): changes since `v1.1` go into the `1.1.1` entry of `front/src/data/patchNotes.js` (planned date 31/12/2026, to correct on release day). At release: set the date, bump `front/package.json` and `backend/package.json` (and their lock files) to 1.1.1, tag `v1.1.1`.
- (2026-12-11) Donation tracking through Enable Banking (read-only access to the owner's BoursoBank account): stage 1, check what the bank returns with the throwaway `backend/scripts/enableBankingProbe.js`; then the donation records and the dashboard figures.
- (2026-11-02) Backend cleanup after the controllers/services refactor (what remains: `docs/architecture/backend-structure-review.md`).

## Done
- (2026-12-24) Styles (#189): `DemandCard.vue` and the patch notes no longer restyle the whole app (`scoped`), about 40 unused CSS classes removed, one table of banner types with theme colours (`utils/bannerTypes.js`). Computed styles compared before and after on ten screens, dark and light: only the banner colours and the days of other months on the dashboard calendar (opacity 0.5, as on the planning) changed.
- (2026-12-24) `@pinia/colada` 2.0.4 and `vue-router` 5.7.7, updated together (part of #200): scroll restoration adapted to the new API (`key`, `restore` context), `useWrite` no longer catches re-reads that cannot fail any more. Checked with lint, the build and the same tour of the tabs, sub-pages, logout and login on the old and new builds in a headless browser with a mock API, mobile and desktop; not on a phone nor with real data. Found on the way: #201.
- (2026-12-24) `nodemailer` 7 to 10 and `mjml` 4 to 5 (rendering is now asynchronous). Checked on Node 20 and 26: the messages received by a local test mail server are the same as before, and the 30 sample mails are pixel-identical in Edge at 700 and 375 px; no real mail sent, no real mail client tried (#126).
- (2026-12-24) Every compatible package update applied in the backend and the front (`vue-router` held at 5.6.1): critical security alerts from 5 to 0 in the backend and from 1 to 0 in the front. Checked with the backend tests, lint, the build, and a signed-in tour of the main screens in a headless browser; not on a phone.
- (2026-12-24) Unused packages removed (#180): `@vueuse/core`, `sass`, `uuid` and the second `nodemon` (backend), `npm-check-updates` and `sass` (front, Vite uses `sass-embedded`), `git-filter-repo` and `mongosh` (root); no installed version changed.
- (2026-12-24) Debug logs (user id, first name, timings, whole answers), commented code and comments citing closed issues removed (#181); the reason is now written in words. More of the same found on the way: #199.
- (2026-12-24) Backend code that nothing called (#178): dead methods, virtuals and commented code of the announcement, banner, demand and calendar entry files, fields never written (`Announcement.templateType` and `duration`, `Demand.rotation` and `isTrueSwitch`), and the routes `GET /announcement/stats` and `GET /center/:centerId/active-rotation`. `GET /demand/user/:userId` waits for a decision.
- (2026-12-24) Security fixes of the review, end: the public legacy-account lookup returns five fields instead of the whole document, old password included (#173); `POST /demand/recategorize` refuses demands of another center, the route being kept (#174); a new password follows one rule everywhere, a change needs the current password on the server and closes the other sessions, a reset closes them all (#175).
- (2026-12-24) Tickets (#179): `ticket.controller.js` only reads and validates the request, calls the service and answers (272 lines to about 100); an unknown ticket type or a value that is not a text answers 400 instead of 500; `PUT /ticket/:id/reply-sent` and the unused mail reply code removed. Test: `test/ticketRoutes.db.test.js`.
- (2026-12-24) Security fixes of the review: the public account routes refuse an object in place of a text (#170: the password reset could be used to take over an account); one email rule for the controllers, the model and the sign-up form (#171: the former pattern could block the server and refused addresses such as `a+b@c.fr`); a center's rules are changed by its administrator or the master only, at `/rule/center/:centerId/:name` (#172).
- (2026-12-23) Full review of the code: 28 new known issues (#170 to #197), the list grouped by ease of fix, "Coding guidelines" added to `CLAUDE.md`, outdated documentation corrected. Known issue #162 (Sunday tile on its own line) removed: the calendar weeks are now a 7-column grid.
- (2026-12-22) Donation card: says that a donation is not mandatory and that no amount is expected, with a link to the financing page.
- (2026-12-22) Donation card: the sample IBAN replaced by the owner's real one (known issue #167).
- (2026-12-22) Known issue #140 re-assessed and fixed: `migrateCycleOffsets.js` blocks a center when a team's move would change a day under a rotation of another length (deleted rotations and future activations included) and keeps an anchor the center already has; deleted teams and centers stay out of the migration on purpose (read through `cycleStartDate`).
- (2026-12-22) One-time script `backend/scripts/dropOldDayFields.js` deleted with its `lib/` file and its test (last present in commit `0520e9d`): run in production, and the test server and local databases are cloned from production. `Team.cycleStartDate` still goes with the cycle migration (#140).
- (2026-12-22) v1.1 in production (tag `v1.1`): old `Date` fields dropped from the production database (`dropOldDayFields.js`). Roadmap, known issues and release blockers up to that day archived in `docs/archive/2026-12-22-v1.1/`.
