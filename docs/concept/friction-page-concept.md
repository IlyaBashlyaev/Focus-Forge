# Focus Forge - Concept: Friction Page ("Pause Websites")

## Purpose and scope

This document describes how to add a friction page feature to Focus Forge. It covers the new page "Pause Websites" in the extension popup, the two-layered navigation that makes room for it, the friction page itself, the background logic, the data model, the changes to the build, and a phased implementation plan. No code has been written for the app yet; the snippets below are design sketches.

Basis of this concept: the current Focus Forge source (`src/`, `public/manifest.json`, `public/popup.html`, `README.md`). Statements about Chrome APIs are from general knowledge of Manifest V3 and are marked "to verify" where they matter.

## Fit with the product idea

Focus Forge states that it does not block sites; it asks for a pause so the dopamine anticipation can settle. A friction page is the natural place where this idea meets the actual urge: the user is already on the way to the distracting site. A friction page that is only a timer would be a generic blocker. Focus Forge can do more with the same mechanic, because it already owns three building blocks:

1. The circular countdown ring (`CircularProgress`) and the finish sound (`timer_finish.wav`) replace a plain "Wait N seconds" button.
2. The Addictions list gives every paused site a meaning: a site is linked to the addiction it feeds, and the friction page names it ("You are about to feed: Social Media").
3. The light/dark theme and the Tailwind setup are reusable on a second page.

Two features are deliberately left out. A "Quick Peek" (an immediate bypass during the countdown) removes the friction and contradicts the Focus Forge premise. The schedule (active/inactive hours, up to 10 rules) is a large feature on its own and is not needed to prove the concept; it is listed as a later phase.

## Current state and constraints

| Aspect | Today | Consequence for the feature |
|---|---|---|
| Runtime | Manifest V3 extension, no background script, no permissions | A service worker, a manifest `background` entry and permissions must be added. |
| Surface | Toolbar popup, a 450 x 600 px fixed `<iframe>` of `index.html` (`public/popup.html`), scrollbar hidden, `overflow: hidden` | The new page and the nav must fit 450 px width; long lists must scroll inside the page, not the document. |
| Navigation | One pill row with three buttons, `Section = 'timer' \| 'addictions' \| 'videos'` | Four items no longer fit comfortably in one row at 450 px, hence the two layers. |
| Storage | `window.localStorage` via `useLocalStorage` | A service worker has no `localStorage`. Data the worker needs must be in `chrome.storage.local`. |
| Build | Single Vite entry (`index.html`), `dist/` is loaded unpacked | A second HTML entry (friction page) and a worker entry with a stable file name are required. |
| Styling | Tailwind v4 via `@tailwindcss/vite`, `@theme` in `src/index.css`, `dark:` variant on the `.dark` class, `gap-*` for spacing | New UI follows the same conventions (see the Tailwind section). |

## Navigation: two layers

### Structure

The nav uses the order Focus Timer, Addictions, Useful Videos, Pause Websites (the new page comes last) and splits it into two groups of two. The first layer selects the group, the second layer selects the page inside the group.

| Layer 1 (group) | Layer 2 (pages) | Rationale |
|---|---|---|
| Focus | Focus Timer, Addictions | The practice itself: run the timer, name what you resist. |
| Tools | Useful Videos, Pause Websites | Aids for the moment the urge hits: a restorative video, a pause before a site. |

The group names are a proposal and easy to change. I chose two groups of two over three groups because a group with a single page would show a second layer with one button, which is noise. The structure is data-driven, so a fifth page later only means one more array entry.

### Behaviour

Selecting a group opens the last page the user visited in that group (initially the first one). The active page is the only state; the active group is derived from it, so there is no second source of truth. The nav takes focus and keyboard input as a tab list (`role="tablist"`, `role="tab"`, `aria-selected`) on both layers.

### Types and data

```ts
// src/types/index.ts
export type Section = 'timer' | 'addictions' | 'videos' | 'pause'

// src/components/Nav.tsx
const GROUPS: { id: string; label: string; sections: { id: Section; label: string; extensionOnly?: boolean }[] }[] = [
  { id: 'focus', label: 'Focus', sections: [
    { id: 'timer', label: 'Focus Timer' },
    { id: 'addictions', label: 'Addictions' },
  ]},
  { id: 'tools', label: 'Tools', sections: [
    { id: 'videos', label: 'Useful Videos' },
    { id: 'pause', label: 'Pause Websites', extensionOnly: true },
  ]},
]
```

`App.tsx` renders `{section === 'pause' && <PauseWebsites ... />}` after the videos branch. Entries marked `extensionOnly` are filtered out of the nav when the app does not run as an extension (see the next subsection); the second layer is not rendered for a group that is left with a single page.

### Availability: Chrome extension only

`chrome.storage` and `chrome.webNavigation` exist only inside an installed extension. In a plain browser tab (`npm run dev`, `npm run preview`, or the built app served from any web address) the global `chrome` object has no `storage` property, so the page could not save or load anything, and without the service worker the pauses could never be enforced. Therefore "Pause Websites" is available only when the app runs as the Chrome extension. Detection is one small helper, `isExtension()`, which checks `typeof chrome !== 'undefined' && !!chrome.storage?.local && !!chrome.runtime?.id`. When it returns false, the nav does not list the page, `Section` cannot become `'pause'`, and `friction.html` and the worker are not part of what a plain web deployment uses. Consequence: in a normal browser tab the nav shows the group "Focus" with two pages and the group "Tools" with only "Useful Videos", so the second layer is hidden for "Tools" there. The popup inside the extension shows all four pages.

### Visual design (Tailwind v4, following the skill)

Layer 1 is a flat, underlined tab row, layer 2 reuses the existing rounded pill in a smaller size, so the two layers are distinguishable at a glance and the current look is kept. Spacing uses `gap-*`, not margins; every colour has a `dark:` counterpart, as the skill requires for a project with dark mode.

```tsx
<nav className="flex w-full flex-col items-center gap-3" aria-label="Sections">
  <div role="tablist" className="flex w-full justify-center gap-6 border-b border-slate-200 dark:border-slate-700">
    {GROUPS.map((g) => (
      <button key={g.id} role="tab" aria-selected={g.id === activeGroup.id} onClick={() => onChange(lastIn[g.id] ?? g.sections[0].id)}
        className={`-mb-px border-b-2 px-1 pb-2 text-sm font-semibold transition ${
          g.id === activeGroup.id
            ? 'border-blue-600 text-blue-600 dark:border-blue-400 dark:text-blue-400'
            : 'border-transparent text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200'}`}>
        {g.label}
      </button>
    ))}
  </div>
  <div role="tablist" className="flex gap-1 rounded-full border border-slate-200 bg-white p-1 shadow-sm dark:border-slate-700 dark:bg-slate-800">
    {/* the existing pill buttons, px-3 py-1.5 text-sm, for activeGroup.sections */}
  </div>
</nav>
```

Height budget: the popup is 600 px tall and `App.tsx` currently spends `py-10` and `gap-10` (about 160 px) on padding and gaps before any content. The second nav layer adds roughly 45 px. In the popup context the paddings should be reduced (for example `py-6` and `gap-6`), which gives the Pause Websites page a content area of about 400 px. This is an estimate from the class values, not a measurement; it must be checked in the loaded extension.

## The page "Pause Websites"

A single column, `max-w-md` like the Addictions page, with three blocks from top to bottom. The list comes first, so the core control is never buried below secondary settings.

**Block 1, add a site.** A text input and an addiction select on one row, an "Add" button, and below it a link-style button "Add current site" (see Permissions). Input handling is strict: the text is trimmed and lower-cased, a scheme, `www.`, port, path and query are stripped, the remainder must be a valid hostname with a dot, otherwise an inline error appears. A duplicate hostname is rejected with a message (Focus Forge's addictions list currently ignores duplicates silently, and the new page should show a message). The same normaliser is used for every entry point (input, current tab, inline edit), which prevents `www.` mismatches and unvalidated edits. There is no entry limit.

**Block 2, the list.** One row per site: hostname, a badge with the linked addiction (or "No addiction"), the count "today / all-time", a change-addiction control and a remove button. The list scrolls inside the page. An empty state explains the feature in one sentence and points to the input.

**Block 3, pause settings.** A card with a master switch "Pause is on", the wait time as a select (15 s, 30 s, 1 min, 2 min, 5 min; default 1 min, which matches the Focus Forge idea of "one minute of doing nothing") and the bypass duration as a select (5, 10, 15, 30 min; default 10). Both write on change, no save button.

## The friction page

A new extension page `friction.html`, opened by the service worker in the tab that tried to load a listed site, as `friction.html?host=<hostname>&url=<encoded original URL>`.

Layout: one centred column that stacks naturally and works at any window width, with no fixed two-column grid and no large empty areas.

From top to bottom: the app name as a small header with the theme toggle; the heading "Hold on a moment"; the sentence "You are about to open **youtube.com**" showing the hostname only (a full URL can be long and can expose tokens on screen); the linked addiction as a badge ("Feeding: Social Media"), omitted if none is linked; the circular countdown ring with the remaining seconds in the centre; the primary button "Go back" (always enabled); the secondary button "Continue for 10 minutes", disabled and labelled with the remaining time until the ring ends, then enabled with a short finish sound; below, a muted line "Paused 3 times today (4 all-time)" at readable contrast.

Behaviour:

1. On load the page reads the settings and records the visit in the statistics (a ref guard against the React StrictMode double effect). Statistics use the local date, not UTC.
2. The countdown is based on a deadline (`Date.now() + waitSeconds * 1000`) and recomputed on each tick, so it does not drift in a background tab. Open question: whether it should run while the tab is hidden; the concept assumes yes, because the point is elapsed time, not attention.
3. "Go back" increments a global "resisted" counter, then calls `history.back()` when history allows it. Otherwise it closes the tab, and if that is not possible it navigates to `chrome://newtab`. The close behaviour on a tab with no history is to verify in Chrome.
4. "Continue" sends `{ type: 'ALLOW', host, minutes }` to the worker, waits for the answer, then sets `location.replace(url)`. A `replace` keeps the friction page out of the history, so the browser's back button does not return to the pause screen.
5. Dark mode follows the existing `useTheme` hook. The friction page has the same origin as the popup (`chrome-extension://<id>`), so it shares `localStorage` with it, and so it can read the theme and the addictions list directly without messaging.

## Background logic

A module service worker `background.ts`, built to `background.js`.

The `onBeforeNavigate` listener is registered synchronously at the top level, with the list and the settings read inside the handler. Registering it inside an async initialisation after awaits is avoided, because Chrome's guidance for Manifest V3 asks for synchronous top-level registration so that an event waking an idle worker is not missed. The handler runs in this order:

1. Ignore the event unless `frameId === 0` and the URL scheme is `http` or `https`.
2. Read `pauseSettings`; stop if the master switch is off.
3. Parse `new URL(details.url).hostname`, lower-case it and remove a leading `www.`. A malformed URL ends the handler instead of throwing.
4. Find a list entry `e` where `host === e.hostname || host.endsWith('.' + e.hostname)`. This is a plain string comparison, not a generated regular expression, which avoids unescaped dots acting as wildcards and a single malformed entry disabling the whole list. Ports are matched, because `URL.hostname` excludes them.
5. Look up `activeBypasses[e.hostname]` in `chrome.storage.session`; if it exists and has not expired, let the navigation pass. Keying the bypass by the list entry means one bypass covers all subdomains of the site.
6. Otherwise call `chrome.tabs.update(tabId, { url: friction.html?... })`.

The message handler accepts `ALLOW` only from the extension itself (`sender.id === chrome.runtime.id`), writes `now + minutes` into the session map and answers `{ ok: true }`. The worker does not log URLs.

Alternative considered: `declarativeNetRequest` redirect rules would need no wake-up of the worker and no listener, but bypass expiry, statistics and the per-site addiction link are easier with the event approach, and redirect rules need host access anyway. The event approach is the recommendation.

## Data model

All keys use the existing prefix `focus-forge-`. The worker needs `chrome.storage`, so the new data is stored there; the existing addictions and theme stay in `localStorage` and are untouched, so no migration is required.

| Key | Area | Shape | Notes |
|---|---|---|---|
| `focus-forge-pause-sites` | local | `{ id, hostname, addictionId: string \| null }[]` | `hostname` normalised (lower-case, no `www.`). `addictionId` refers to an addiction `id`; if the addiction is later deleted the friction page treats the link as empty. |
| `focus-forge-pause-settings` | local | `{ enabled: boolean, waitSeconds: number, bypassMinutes: number }` | Defaults `true`, 60, 10. |
| `focus-forge-pause-stats` | local | `Record<hostname, { today, allTime, lastDate }>` | `lastDate` in `YYYY-MM-DD`, local time. Removing a site keeps its history until a reset control exists (open question). |
| `focus-forge-pause-resisted` | local | `number` | Count of "Go back" clicks. |
| `activeBypasses` | session | `Record<hostname, expiresAtMs>` | Cleared when the browser closes; expired entries are removed on read. |

A new hook `useChromeStorage<T>(key, initial)` mirrors `useLocalStorage` but reads and writes `chrome.storage.local` and subscribes to `chrome.storage.onChanged`. There is deliberately no `localStorage` fallback: the hook is used only by the extension-only page, which is not reachable when `isExtension()` is false. Developing this page therefore means building and loading `dist/` as an unpacked extension. A hook `usePauseSites()` exposes `sites`, `addSite`, `updateSite`, `removeSite` and uses the shared normaliser `normalizeHost()` in `src/lib/host.ts`, which the worker imports as well.

## Manifest and permissions

```json
{
  "version": "1.1.0",
  "permissions": ["storage", "webNavigation", "activeTab"],
  "background": { "service_worker": "background.js", "type": "module" }
}
```

`friction.html` is not listed under `web_accessible_resources`: the extension itself may navigate a tab to its own page, and not listing it prevents web pages from detecting the extension. The concept also avoids the broad `host_permissions: *://*/*` and the `tabs` permission. `activeTab` is enough for the "Add current site" button, because the user opens the popup by a click and the popup reads `chrome.tabs.query({ active: true, currentWindow: true })`. To verify: whether `webNavigation` delivers the URL of every navigation without host permissions (I believe it does, with the "read your browsing history" install warning), and whether `tabs.update` on a tab needs host access. If either needs it, a fallback is `host_permissions` limited to the sites on the list through optional host permissions requested when a site is added. The install warning text changes either way, which is a trade-off the owner should accept knowingly: a focus tool that watches navigation asks for more trust than a timer.

## Build changes (Vite)

The app currently has one entry. Both new files must end up in `dist/` with predictable names.

```ts
// vite.config.ts (sketch)
build: {
  rollupOptions: {
    input: { main: 'index.html', friction: 'friction.html', background: 'src/background.ts' },
    output: { entryFileNames: (chunk) => chunk.name === 'background' ? 'background.js' : 'assets/[name]-[hash].js' },
  },
},
```

The worker must not import React or DOM code; sharing only `src/lib/host.ts` keeps its bundle small. `friction.html` gets its own `src/friction/main.tsx` that mounts `FrictionPage` and imports `index.css`, so Tailwind and the theme are shared. The type-check (`tsc -b`) needs `@types/chrome` as a dev dependency.

## Tailwind notes (from the skill `tailwindcss-development`)

Tailwind v4 is already configured in CSS (`@import 'tailwindcss'`, `@theme`), so no `tailwind.config.js` is added. New colours, if any, go into the `@theme` block of `src/index.css`; the existing components use the built-in `blue-*` scale while `brand-*` tokens are defined but unused, so the new components follow the components (`blue-*`) for visual consistency and the owner may later migrate both to `brand-*`. Sibling spacing uses `gap-*`, deprecated v3 utilities (`flex-shrink-*`, `bg-opacity-*`) are avoided, `dark:` variants are present on every colour, and repeated class strings (the pill button, the card, the select) are extracted into small components, as the skill advises.

## Files affected

| File | Change |
|---|---|
| `src/types/index.ts` | `Section` gains `'pause'`; types `PauseSite`, `PauseSettings`, `PauseStats`. |
| `src/components/Nav.tsx` | Two-layer nav as above. |
| `src/App.tsx` | New branch for `pause`, reduced paddings. |
| `src/components/PauseWebsites/` (new) | Page, site form, site row, settings card. |
| `src/hooks/useChromeStorage.ts`, `src/hooks/usePauseSites.ts` (new) | Storage hook (no `localStorage` fallback); list logic. |
| `src/lib/env.ts` (new) | `isExtension()`, used by the nav and `App.tsx` to hide extension-only pages. |
| `src/lib/host.ts` (new) | `normalizeHost`, `matchSite`, shared with the worker. |
| `src/background.ts` (new) | Service worker. |
| `friction.html`, `src/friction/` (new) | Friction page, reusing `CircularProgress`. |
| `vite.config.ts`, `package.json` | Entries, `@types/chrome`. |
| `public/manifest.json` | Version, permissions, background. |
| `README.md` | Features, structure (also fixes the existing `Videos/` vs `UsefulVideos/` mismatch), the "does not block" claim reworded to "pauses". |

## Implementation phases

1. Navigation: types, two-layer `Nav`, empty `PauseWebsites` page, reduced paddings; verify the popup height.
2. Data: `host.ts` with unit-testable pure functions, storage hooks, the page with add, edit, remove and settings.
3. Enforcement: worker, manifest, Vite entries; first end-to-end test in Chrome.
4. Friction page: ring, buttons, statistics, sound, theme.
5. Polish: "Add current site", README, version bump. Later: schedule, statistics reset, an option to start the Focus Timer straight from the friction page.

## Verification

The project has no test runner. The pure functions in `host.ts` (normalisation, subdomain matching, bypass expiry, local-date counters) are the part with real logic and should get unit tests if a runner (Vitest fits the Vite setup) is added. Everything else needs a manual pass in a loaded `dist/`: add `youtube.com`, open `m.youtube.com`, expect the pause; wait, continue, expect no pause for the bypass duration on all subdomains; reload after expiry, expect the pause; test "Go back" with and without history; open the app with `npm run dev` in a normal tab and confirm that "Pause Websites" is not listed and the "Tools" group shows no second layer; test a list entry with a port, a `www.` entry, and a deliberately malformed entry typed into the input; restart the browser and confirm bypasses are gone; check dark mode and the 450 x 600 popup with a long list.

## Limits and open questions

This is a nudge, not a lock: the user can disable the extension or change the settings in the popup, and incognito windows are not covered unless the user allows the extension there. Open decisions for the owner: the group names "Focus" and "Tools"; the default wait of one minute; whether a site's history should survive its removal; whether the permission warning is acceptable; and whether the schedule belongs in the first release.
