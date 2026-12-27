# Pinia stores review (2026-11-29)

**Status: applied on 2026-11-29** (steps 1 to 5 of section 8). The sections below describe the code as it was found; the rules now in force are in `CLAUDE.md` ("Pinia store rules"). See section 9 for what was done, what the review got wrong and what is left.

Scope: the 22 stores of `front/src/stores/` (about 3 800 lines), the components, pages and composables that load data through them, and the global loading at startup. Installed versions: **Pinia 4.1.0**, Vue 3.5.46. No code was changed.

How far to trust each statement:

- **Reproduced**: run on 2026-11-29 in a production build, in headless Edge, against a fake API (store actions called from the page).
- **Checked**: run in Node against the installed Pinia and Vue.
- **Read**: found in the code, not run. The "unused" lists come from a text search; confirm each name before deleting it.

## 1. Summary

What is already good, keep it:

- Every store is a **setup store**, the right style for this codebase.
- No component destructures a store, and none assigns to or pushes into store state with `store.x = ...` or `store.x.push()` (read).
- `workCheckStore` ignores late responses, `authStore.initializeAuth` and `centerStore.ensureCenters` share a request in flight, `shiftStore` replaces its data for a period, `rotationStore` keys its data by center.

What causes most problems, in order:

1. **One list used for several scopes**: another center's data replaces yours.
2. **Each store hand-writes its loading and errors**, differently (56 `loading = true` lines), so late responses, failures and spinners behave differently everywhere.
3. **Server data and app state are treated the same.**
4. **Large public surface**: many members nothing reads, some of them broken.

## 2. Defects found

| # | Defect | Evidence |
|---|---|---|
| A | `demandStore.fetchAllDemands` only adds and updates. A demand the server stops returning stays listed. | Reproduced |
| B | `shiftStore.fetchShiftsWithSubstitutions` has no protection against a late response: asked January then February, with January answering last, the store holds January. Changing month quickly can do this. | Reproduced |
| C | `userStore.users` is the directory used to show names (`getUser`), badges and the drawer's own profile, but `fetchUsersByCenter(other)` replaces it. A colleague resolved before is no longer found. `teamStore.centerTeams` is overwritten the same way (`RotationsView` loads another center's teams only to count them). | Reproduced for users; read for teams |
| D | `ticketStore.fetchTickets`, `pointStore.fetchUserPoints` and `rotationStore.fetchRotations` swallow errors: the caller sees success, and the `catch` in the pages never runs. `userStore.fetchUsers` throws. | Reproduced |
| E | One `loading` flag per store for several requests: the first to finish turns it off while another is running. | Reproduced (`teamStore`) |
| F | `teamStore.emptyStore` forgets `userTeamTimeline`: it survives logout. The 2026-11-29 cleanup of former issue #146 missed it. | Reproduced |
| G | A response that arrives after logout writes into the emptied store (only `workCheckStore` is protected). | Read; the proposed fix is checked |
| H | `rotationStore.loading` starts `true` and stays `true` if nothing is fetched (no `centerId`). | Read |
| I | `cancelDemand` removes the cancelled demand only. Demands the server cancels in cascade stay listed until reload (see A). | Read |
| J | `acceptDemand`, `swapShifts` and `unacceptDemand` call `recategorizeDemands` without `await` or `catch`, and it rethrows: an unhandled rejection. | Read |
| K | Dead code that would crash if called: `shiftStore.getShiftForDate` / `getShiftsForPeriod` use an undefined `userVacations`; `messageStore.createMessage` uses an undefined `Message` (feature of known issue #137). | Read |

A, C and I mean the user can see **wrong information**. They matter more than style.

## 3. Recent Pinia API: what applies here

| API | Use it? | Notes |
|---|---|---|
| Setup stores `defineStore('id', () => {})` | Already used | Return **all** state refs: Pinia only treats returned refs and reactive objects as state (devtools, plugins). |
| `storeToRefs(store)` | **Yes**, never used today | For state and getters taken out of a store. Replaces the 48 `computed(() => xStore.y)` aliases. Checked: stays reactive when a list is replaced; a plain destructure does not. Actions are destructured directly. |
| `acceptHMRUpdate` | **Yes**, in 0 of 22 stores | Editing a store in development then keeps the app state, without a reload. |
| `getStores(pinia)` | **Yes** | Public. `emptyAllStores` reads the private `pinia._s`; the type definitions of 4.1.0 say to prefer `getStores`. Checked. |
| `$reset()` | **Careful** | Setup stores have **no** working `$reset`: checked, it throws in development (and does nothing in production). A `$reset` you write and return is used. Do not call `$reset` on every store. |
| `storeToRefs` + `shallowRef` | For big server data | A `shallowRef` replaced on write is reactive (checked). Fits the shift map, which is already replaced rather than mutated. |
| `$onAction`, `$subscribe`, plugins | Not needed now | Useful for logging; not a reason to restructure. |
| `mapStores`, `mapState`, `skipHydrate` | No | Options API and server rendering. |

Pinia 4 itself needs no change to setup stores. It is ESM only and has `@vue/devtools-api` as a required peer: 8.2.1 is installed but not listed in `front/package.json`; listing it makes that explicit.

## 4. The readable pattern

### 4.1 One small helper for reads

Three concerns are repeated in most stores: loading, error, and late responses. Write them once (checked against the installed versions: late response ignored, loading on until the last request ends, error reaches the caller and the store, nothing refilled after logout).

```js
// composables/useLatestRequest.js
import { ref, computed } from 'vue';

export function useLatestRequest() {
  const pending = ref(0);
  const error = ref(null);
  let latest = 0;

  /** Applies the answer of the most recent call only. Failures reach the caller. */
  async function run(load, apply) {
    const id = ++latest;
    pending.value++;
    error.value = null;
    try {
      const data = await load();
      if (id === latest) apply(data);
    } catch (err) {
      if (id === latest) error.value = err;
      throw err;
    } finally {
      pending.value--;
    }
  }

  /** Forgets requests in flight */
  function cancel() {
    latest++;
    error.value = null;
  }

  return { run, cancel, error, isPending: computed(() => pending.value > 0) };
}
```

Two rules:

- **One instance per resource** (`const list = ...`, `const occurrences = ...`). Two different resources sharing one would cancel each other.
- **Reads only.** For a write (create, delete), just `await` the service: its result must never be dropped.

It does not cache. Do not grow it into a cache: that is the point where a library is the better choice (section 7).

### 4.2 Store anatomy

Always the same order: state, getters, reads, writes, reset, return, HMR.

```js
import { defineStore, acceptHMRUpdate } from 'pinia';
import { ref, computed } from 'vue';
import { ticketService } from '@/services/ticketService';
import { useLatestRequest } from '@/composables/useLatestRequest';

export const useTicketStore = defineStore('ticket', () => {
  // state
  const tickets = ref([]);
  const list = useLatestRequest();

  // getters
  const unreadCount = computed(() => tickets.value.filter((ticket) => !ticket.isRead).length);

  // reads
  function fetchTickets() {
    return list.run(
      () => ticketService.fetchTickets(),
      (data) => (tickets.value = data),
    );
  }

  // writes: change, then read again
  async function archiveTicket(ticketId) {
    await ticketService.archiveTicket(ticketId);
    await fetchTickets();
  }

  // end of session
  function clearAccountData() {
    list.cancel();
    tickets.value = [];
  }

  return { tickets, unreadCount, isLoading: list.isPending, error: list.error, fetchTickets, archiveTicket, clearAccountData };
});

if (import.meta.hot) import.meta.hot.accept(acceptHMRUpdate(useTicketStore, import.meta.hot));
```

Readability rules that go with it:

- `function name()` for actions, `const` for refs and computed: state and behaviour are told apart at a glance.
- No `try/catch` that only rethrows (7 in `ticketStore`, all lint errors today), no `console.log`, no getter that only renames a ref (`getUsers`, `getError`, `isLoading` in `userStore`).
- A store **throws**; the component decides what to show. A load that may fail quietly says so where it is called (`.catch(() => {})`).
- Formatting (dates, labels) belongs in components or `utils/`: `pointStore` formats dates with its own `Date` code instead of `utils/formatInstant.js`.
- Return only what another file uses.

### 4.3 End of session

```js
import { getActivePinia, getStores } from 'pinia';

export function emptyAllStores() {
  const pinia = getActivePinia();
  if (pinia) getStores(pinia).forEach((store) => store.clearAccountData?.());
  resetTabs();
}
```

One name (`clearAccountData`) instead of `emptyStore ?? resetStore`: the two names are how `workCheckStore` was silently skipped until 2026-11-29. Keeping a custom name (rather than `$reset`) lets a store opt out, as `dialogStore` must.

### 4.4 In components

```js
const pointStore = usePointStore();
const { points, transactions } = storeToRefs(pointStore); // state and getters
const { transferPoints } = pointStore;                    // actions
```

instead of

```js
const points = computed(() => pointStore.points);
const transactions = computed(() => pointStore.transactions);
```

Using `pointStore.points` directly in a template is also fine and often the clearest.

### 4.5 One scope per list

Never let two scopes write the same ref. Either key the data, as `rotationStore` already does:

```js
const teamsByCenter = ref({});                      // { [centerId]: team[] }
const teamsOf = (centerId) => teamsByCenter.value[centerId] ?? [];

async function fetchCenterTeams(centerId) {
  teamsByCenter.value[centerId] = await teamService.getTeams(centerId);
}
```

or keep the screen-specific data in the screen. For users: keep **my center's directory** (names, badges, my profile) in the store and never replace it with another center; the master's "another center" and "all users" lists belong to those screens, or to a second keyed entry. `TransferDialog` already reads the service directly and therefore does not damage the shared list.

## 5. Where data is loaded

Four different places load data today: startup (`useAppInitialization`), the layout widgets, each page's `onMounted`, and composables (`useCalendarData`).

Recommended rule, one sentence per level:

1. **Startup** loads only what the shell needs on every page: session, centers, my center's directory, my team, my points, badge counts.
2. **A page** loads what it shows, in `onMounted`, or with `watch(() => route.params.x, load, { immediate: true })` when the same component can be reused for another id.
3. **A leaf component** reads from a store, and loads only if it owns that data (a dashboard card with its own endpoint).
4. **A composable** holds loading shared by several pages (`useCalendarData`).

Observed (read):

- `pages/(tabs)/center/[centerId]/teams.vue` calls `fetchCenters()` where `ensureCenters()` is enough, as do `RotationsView`, `TeamGridView`, `UserCandidatures` and the admin pages. After create or delete (`CentersComponent`), `fetchCenters()` is the right one, and the store should do it itself inside `createCenter` / `deleteCenter`.
- `UserList` and `UserCandidatures` each repeat "master: all users, otherwise my center". The server already limits `GET /user` to a local admin's center; give the store one action for "the users I manage".
- `ShiftCard`, `CalendarPanel` and `DayCommentDialog` call `planningModificationService`, then `shiftStore.addEntry`. Those writes belong in `shiftStore` actions, so that no caller can forget the second step.
- `shiftStore` and `demandStore` use each other. The only path from shifts to demands (`setEntryWithDetection`) is unused: deleting it removes the cycle.
- `demands.vue` refetches on focus with `demandStore.startDate/endDate`, which are whatever range was loaded last (the calendar's grid after a visit to it).
- 18 files import a service directly. That is fine for data one screen uses once (compatibility, rules, account forms); it is not for data a store also holds.

## 6. Store by store

| Store | Verdict | What to do |
|---|---|---|
| `auth` | Keep | `userData` is assigned whole but also mutated (`avatar`, `preferences`): fine, keep writes inside the store. `setUser` is only used inside. `updateUserPreferences` changes the screen before the server answers and does not restore on failure. |
| `initialization` | Simplify | Two refs and trivial `get`/`set` functions: expose `pendingRoute` and write it directly, or one `takePendingRoute()` that returns and clears it (also needed for known issue #145). Could move into `auth`. |
| `center` | Split concerns | Public list (`ensureCenters`), admin aggregates (counts, admins, active rotations) and `createTeam` (belongs to `team`). Unused: `currentCenter`, `usersByCenter`, `fetchUsersByCenter`, `updateCenter`, `createTeam`, `error`. |
| `user` | Rework first | Defect C. Unused: 5 alias getters, `currentUser`, `fetchCurrentUser`, `fetchUsersOfCenter` (duplicate of `fetchUsersByCenter`), `loading`, `error`. Seven writes repeat the same try/loading/reload block. |
| `team` | Rework | Defects C, E, F. Split "my team" (current, occurrences, timeline) from "a center's teams" keyed by id. `currentCenter` is hidden state that later writes depend on (`renameTeam` reloads whichever center was loaded last): pass the center in. |
| `shift` | Rework | Defects B, K. Remove 8 unused members. `addEntry` does three jobs (normalize, parse dates, write): split into `toDayEntry(entry)` (pure, in `utils/`) and `setDay(entry)`. Use `shallowRef` for the map, which is already replaced on write. |
| `demand` | Rework, last | Defects A, I, J. About 15 filtered getters repeat `if (!userId) return []`: one `openByOthers`, `mine`, then filter from them; unused: 4 getters. Replace the list for the loaded range instead of merging. Move the mailing rule to a rules store or composable. `fetchDemands` shadows `demands`. |
| `rotation` | Good base | Already keyed. Fix H, stop swallowing in `fetchRotations`; nine writes repeat "call, reload, log, rethrow": one `async function thenReload(centerId, call)`. |
| `points` | Small fix | Defect D; move formatting out. Its id is `points`, its file `pointStore`. |
| `ticket` | Small fix | Defect D, useless `try/catch`. See 4.2. |
| `workCheck` | **Model to follow** | Could use the helper of 4.1. |
| `centerTransfer` | Good | Short and clear. `fetchMine` has no loading or error. |
| `banner` | Fine | It shows snackbars from the store: keep user messages in components. `resetStore` leaves `pagination`. |
| `email` | Move | Used by one page: a page composable is enough. |
| `stat` | Split | Public totals and the account's center figures are unrelated. `fetchStats` returns nothing while a caller reads its result. `hasStats`, `getStatsSummary`, `resetStats` unused. |
| `snackbar` | Shrink | Only `showNotification` and the two queues are really used (two components bind them with `v-model`). 4 older ways to show a message remain. |
| `dialog`, `assistance` | Keep or merge | Both open a global window; `assistance` could be `dialogStore.open('assistance')`. Not urgent. |
| `otp` | Remove store | One consumer: local state or a composable. |
| `message` | Decide | The feature is half-wired (known issue #137, ignored for now): 8 of 10 members unused. |
| `patchnotes` | Not a store | Static content (362 lines): a data module. |
| `funding` (`financementStore.js`) | Not a store | Static data and calculations (412 lines), 25 of 32 members unread outside; `updateUserCount` assigns to a computed. A data module plus a composable. |

## 7. Library for server data

[Pinia Colada](https://github.com/posva/pinia-colada) (1.4.9 on npm on 2026-11-29, peers `pinia ^4.0.2`, `vue ^3.5.41`: compatible with the installed versions) gives request sharing, freshness time, background refresh, invalidation after writes and per-query loading and errors. It would remove most of the code of `center`, `rotation`, `team`, `ticket` and `stat`; stores would keep app state (`auth`, `dialog`, `snackbar`). It was not tried in this project.

## 8. Order of work

Each step is useful alone and can be reviewed alone.

| Step | Content | Size |
|---|---|---|
| 1 | Defects F, H, J, A, I | Small |
| 2 | `useLatestRequest` on shifts, demands, teams; stop swallowing errors (B, D, E, G) | Medium; check every caller that relied on silence |
| 3 | One scope per list: users, then teams (C) | Medium |
| 4 | Delete unused members and dead code; `patchnotes`, `funding`, `otp` out of the stores (K) | Small, mechanical |
| 5 | `storeToRefs`, `acceptHMRUpdate`, `getStores`, `clearAccountData` | Small, mechanical |
| 6 | Try Pinia Colada on centers; extend only if the code gets shorter and clearer | Decision |

There is **no front test** in the project. Before steps 2 and 3, add a few store tests (Vitest, `createPinia()` per test, services mocked): the six reproduced defects are ready-made cases.

## 9. What was done (2026-11-29)

Applied: defects A to K, the pattern of section 4 (the helper gained a `key` argument, for one "latest" per period or center, and `track` for writes), `storeToRefs` (39 plain aliases), `acceptHMRUpdate`, `getStores`, `clearAccountData`, one scope per list, the planning writes in `shiftStore`, and `patchnotes`, `funding`, `email` and `otp` moved out of the stores (18 stores left). Known issue #145 was fixed with the `initialization` row.

Corrections to this review, found while applying it:

- It missed **calls to members that did not exist**. A search of every `store.member` use found 10 in the old code: the demands page never reloaded on focus, approving from the user list and sharing a patch note failed, a cancel-or-withdraw error message threw, the second snackbar never showed, and the app bar's avatar and the history page's spinner read nothing. All are fixed. Two others (`emailStore.getTemplateColor` / `Label`) were in a table column that is never displayed: it was deleted.
- "No component destructures or writes store state" still holds.
- Defect I needed the server: cancel and withdraw now return `cancelledIds`.

Left on purpose: Pinia Colada (section 7, not tried); `center` and `stat` are not split, and the mailing rule stays in `demandStore` (cosmetic); `message` keeps its half-wired feature (known issue #137, ignored by decision), only its crash is fixed; `centerTransfer` and `message` do not use the helper. There is still no front test.

How it was checked: a search of every store member used (none missing), the build, a visit of 43 pages as a user, a local admin and the master before and after against a fake API (same five errors on both sides, caused by the fake data or already there; visible text identical except timestamps and one page that now keeps its `?center=`), and behaviour checks of the defects. Clicking through the forms and dialogs was not covered.

## 10. Move to Pinia Colada (2026-11-30)

Section 7 was applied: every store that cached server data was replaced by queries in `front/src/queries/` (rules in `CLAUDE.md`, "Server data goes through Pinia Colada"). Sections 1 to 9 describe the stores as they were.

| | Before | After |
|---|---|---|
| Pinia stores | 18 | 5 (`auth`, `assistance`, `dialog`, `initialization`, `snackbar`) |
| `front/src` | | about 1,180 lines fewer |
| Requests, dashboard / teams page / admin panel (fake API) | 20 / 18 / 17 | 16 / 12 / 11 |

Gone with the stores: the "latest request" helper, the merge of demand periods and the removal of vanished demands, `recategorizeDemands` (the server returns the list categorized), local patches of user and ticket lists, the mailing-rule timer, the two user lists (a list per scope), and the hand-written reloads of the heatmap, the centers map and the team grid.

Behaviour that changed:
- a write now returns once the screens it affects are read again, so its confirmation can appear a little later;
- every screen re-reads stale data on mount, window focus and reconnection. A re-read of the demand list marks it as seen (as the demands page did on focus), so "new" marks can disappear sooner;
- changing month re-reads the demands only when they are older than 5 s; the list covers one period, from the previous month to one year ahead, widened when the calendar leaves it;
- a failed startup read no longer ends the session.

How it was checked: the build; a visit of 43 pages as a visitor, a user, a local admin and the master against a fake API, compared with the previous commit (same visible text apart from times; the same two older console errors, three fewer on the dashboard); `useWrite` run in Node against the real libraries; browser checks of failed startup reads, the end of a session (account data emptied, public list kept, no request afterwards, a late answer ignored), the next account, a write followed by its re-read, and calendar navigation; static searches for names a composable does not return and for template names no longer defined (the latter found one, in the rotations page, fixed); lint (no new error). Not checked: a real backend, a device, and most forms and dialogs by clicking. There is still no front test in the repository.

## Not verified

The fake API stands in for the backend; nothing was run on a device or against real data. The proposed code was checked in isolation, not integrated into the stores. Components were read where they load or use store data, not reviewed in full.
