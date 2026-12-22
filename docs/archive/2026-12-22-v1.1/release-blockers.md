# Release blockers (upgrade from the last public version) (archive)

> Archived on 2026-12-22, when v1.1 went to production. Frozen, with no successor: blockers 1 to 3 are done, 4 is #159 in `docs/quality/blocking-issues.md`.

Review of 2026-12-03, branch `cherry-picking` (`0bc4e1c`), compared with `main` (`8e71db9`, 2026-01-26), **taken to be the last public version**. Front and back deployed together, same database. Only blocking issues are listed; everything else stays in `blocking-issues.md`.

**Update (2026-12-22):** 1, 2 and 3 are done in production (2026-12-21), and v1.1 is deployed there.

**Update (2026-12-03, later the same day):** 2 and 3 are fixed in the code and 1 has its configuration file; what remains is to run them. 4 is still open, left for the mobile work: [`../deployment/preproduction.md`](../../deployment/preproduction.md).

| # | Status |
|---|---|
| 1 | Replica set in `docker-compose.yml` (merged from `docker-compose.replicaset.yml` on 2026-12-21) |
| 2 | **Done** in production on 2026-12-21 (`upgradeFromV1.js`, removed since) |
| 3 | **Done** the same day |
| 4 | **Open** (the fix was reverted on 2026-12-04 with the other mobile changes) |

The findings below are as written before those changes: follow the deployment guide for what to do.

| # | Blocker | Applies | Issue |
|---|---|---|---|
| 1 | Production MongoDB is not a replica set | If production runs the root `docker-compose.yml` | #119 |
| 2 | Replacements and swaps already accepted vanish from the planning | If any demand is `accepted` on deploy day | #139 |
| 3 | Rotations deleted under the old version come back into force | If any deleted rotation still has activation dates | #158 |
| 4 | The Android app can no longer call the API | Only if an Android build is distributed | #159 |

---

## 1. Production MongoDB must be a replica set

The root `docker-compose.yml` starts `mongo:8.0` without `--replSet`. Accepting, cancelling and withdrawing a demand, team changes, rotation activation, center transfer and every points transfer use transactions, which a standalone server refuses. The app starts and logs in normally, so this only shows when users act. `main` did not need it.

**To do** (not tested here):
1. Create a key file (required for a replica set when authentication is on): `openssl rand -base64 756 > mongo-keyfile && chmod 400 mongo-keyfile && sudo chown 999:999 mongo-keyfile`.
2. In the `database` service: mount it (`./mongo-keyfile:/etc/mongo-keyfile:ro`) and use `command: ["--replSet", "rs0", "--keyFile", "/etc/mongo-keyfile", "--bind_ip_all", "--port", "27017"]`.
3. Start the database alone, then once, as root: `rs.initiate({ _id: "rs0", members: [{ _id: 0, host: "database:27017" }] })`.
4. Add `replicaSet=rs0` to `MONGO_URI` in `.env.prod` (keep `authSource=admin`).
5. After deployment, accept and cancel one test demand.

## 2. Accepted demands are ignored by the new planning

`main` computed the planning from the demands with status `accepted`. The new planning only reads `CalendarEntry`, a collection `main` never wrote, and no script creates the missing entries.

**Reproduced** on a scratch database in `main`'s format, one accepted replacement (user 1 replaced by user 2):

| | `main` | new version |
|---|---|---|
| User 1 (replaced) | Remplacé | works the shift |
| User 2 (replacement) | works the shift | rest |

Both people see a wrong planning, the replaced user can publish the same shift again, and the pending points transfer still runs.

**Count in production:** `db.substitutions.countDocuments({ status: "accepted", deleted: false })`

**To do:** a one-off migration that creates, for each of these demands, the calendar entries the current acceptance flow creates, run before the app is opened to users. It does not exist yet.

## 3. Deleted rotations come back

`main` ignored deleted rotations when computing the planning, and its deletion guard only protected the most recently activated rotation **across all centers**: a center could delete the rotation it was actually using. The new version deliberately keeps deleted rotations in the timeline (`services/rotation/rotation.timeline.js`), because it now only allows deleting one that is no longer in force.

**Reproduced:** a rotation deleted in `main`'s format, with the latest activation date, is ignored by `main` and drives the whole planning in the new version. The local development database also holds a deleted rotation with two activation dates.

**Check in production:** `db.rotations.find({ deleted: true, "activationDates.0": { $exists: true } }, { name: 1, centerId: 1, activationDates: 1 })`

**To do**, once, after a backup, with the old version stopped and before anyone uses the new one:
`db.rotations.updateMany({ deleted: true }, { $set: { activationDates: [], activationDays: [] } })`
This keeps the planning as users saw it on `main`. Never run it later: deletions made by the new version must keep their dates.

## 4. Android: origin `https://localhost` removed from CORS

`main` allowed `https://localhost`, the default origin of a Capacitor Android app (`front/capacitor.config.ts` sets no other). It is no longer in the list in `backend/server.js`. **Verified** on the built image: the login preflight from that origin gets no `Access-Control-Allow-Origin`. The website is not affected.

**To do:** add `'https://localhost'` back to the list. The Android app itself was not tested.

---

## Before deploying

- **Commit the three modified files** (`pages/(public)/creation.vue`, `pages/admin/rules.vue`, `services/ruleService.js`): a deployment from git would not include them.
- **`.env.prod` must define `JWT_SECRET` and `JWT_REFRESH_SECRET`**: `main` had fallback values, the new version has none. `.env.prod` was not available to this review.
- **Back up the database.**
- **Do not run `migrateCycleOffsets.js --apply` as part of this release.** It is not needed (the old field is still read) and can change past planning (#140).

## Old database: what is compatible

- Base planning (rotation and team, no demands): **identical** between `main` and the new code for 2 users over 577 days each, on a synthetic database in `main`'s format (one 2-day rotation), once the deleted rotation of blocker 3 was cleared. Data without the new day fields is read through the fallback (it logs `[jours]` lines until `migrateDayFields.js` is run, which can wait).
- Model changes add fields and collections; the renamed models keep their old collection names.
- The new image starts on that database (rules and master account are created at startup).
- Old absences and chosen variations (`planningmodifications`) disappear. This is the decision of 2026-11-29, not counted as a blocker.

## Checks run, and limits

- Backend tests: 315, 314 pass, 0 fail, 1 `todo` (#108).
- Production Docker image built from a clean export of `HEAD`.
- Front API calls matched against backend routes by a script (path and method): no mismatch (one flagged call checked as a false positive of the script).
- **Not done:** no run against production data or `.env.prod`; no screen exercised in a browser; nginx, certbot and the backup job not run; no review of mobile builds. This was a targeted review for blockers, not a line-by-line reading of the whole codebase.
