# Pull Request (feature/friction-page -> main)

> Commit: `feat(pause-websites): Develop the "Pause Websites" page and the friction page`

---

|          | Value                   |
| -------- | ----------------------- |
| Date     | `25.12.2026`            |
| Number   | `#1`             |
| Source   | `feature/friction-page` |
| Target   | `main`                  |

---

This pull request brings the changes of the branch `feature/friction-page` to `main`: three commits that were added since the latest state of `main` (25.12.2026, 18:32).

## Pause Websites and the friction page (`feature/friction-page`)

Focus Forge can now interrupt the urge at the moment it happens. The new page "Pause Websites" keeps a list of websites, each one optionally linked to the addiction it feeds. When the user opens one of these websites or one of its subdomains, a background service worker (`src/background.ts`) redirects the tab to the new friction page `friction.html`. The friction page shows the hostname, the linked addiction and a circular countdown. The user can always go back, and after the countdown can continue for a chosen time, during which the website and its subdomains open without a pause. The wait time (5, 10, 20 or 30 seconds, default 5 seconds), the bypass time (1, 5, 10, 20 or 30 minutes, default 10 minutes) and a master switch are configurable, and the page shows simple counters per website.

The page needs `chrome.storage` and the service worker, so it is available only in the Chrome extension and is hidden in a normal browser tab. Its data is stored in `chrome.storage.local` under keys with the prefix `focus-forge-pause-`, the active bypasses in `chrome.storage.session`. The existing addictions and theme in `localStorage` are not touched.

To make room for the fourth page, the navigation in `Nav.tsx` now has two layers: the groups "Focus" (Focus Timer, Addictions) and "Tools" (Pause Websites, Useful Videos). The shared `formatTime()` moved into `src/lib/time.ts`, and the outer spacing in `App.tsx` is smaller to fit the popup.

The README describes the new feature and a corrected "Project structure". The new document `docs/Coding-Standards.md` requires checking the README after every new feature, and the concept in `docs/concept/friction-page-concept.md` matches what was built.

## Deployment Notes

The branch changes 27 files with 1195 added and 51 removed lines, including this description. The files are listed here.

| File | Added | Removed |
| ---- | ----- | ------- |
| `README.md` | 80 | 16 |
| `docs/Coding-Standards.md` | 18 | 0 |
| `docs/concept/friction-page-concept.md` | 7 | 7 |
| `docs/pull_requests/2026-12-25/feature.friction-page_main.md` | 70 | 0 |
| `friction.html` | 13 | 0 |
| `package-lock.json` | 18 | 0 |
| `package.json` | 1 | 0 |
| `public/manifest.json` | 6 | 1 |
| `src/App.tsx` | 4 | 1 |
| `src/background.ts` | 61 | 0 |
| `src/components/FocusTimer/FocusTimer.tsx` | 1 | 6 |
| `src/components/Nav.tsx` | 100 | 18 |
| `src/components/PauseWebsites/AddSiteForm.tsx` | 103 | 0 |
| `src/components/PauseWebsites/PauseSettingsCard.tsx` | 67 | 0 |
| `src/components/PauseWebsites/PauseWebsites.tsx` | 59 | 0 |
| `src/components/PauseWebsites/SiteRow.tsx` | 55 | 0 |
| `src/friction/FrictionPage.tsx` | 213 | 0 |
| `src/friction/main.tsx` | 10 | 0 |
| `src/hooks/useChromeStorage.ts` | 57 | 0 |
| `src/hooks/usePauseSites.ts` | 43 | 0 |
| `src/lib/env.ts` | 7 | 0 |
| `src/lib/host.ts` | 64 | 0 |
| `src/lib/pauseStorage.ts` | 89 | 0 |
| `src/lib/time.ts` | 5 | 0 |
| `src/types/index.ts` | 29 | 1 |
| `tsconfig.app.json` | 1 | 1 |
| `vite.config.ts` | 14 | 0 |

Migrations: none. There is no database or server. The new data lives in `chrome.storage` under the prefix `focus-forge-pause-` and the key `activeBypasses`, and it is created on first use.

Dependencies: one new development dependency, `@types/chrome` (`package.json`, `package-lock.json`). Run `npm ci` before the build.

Environment variables, services and volumes: none. The build config in `vite.config.ts` has two new entries, `friction.html` and `src/background.ts`, and the service worker is built to `dist/background.js`.

Extension manifest: `public/manifest.json` goes to version `1.1.0` and adds the permissions `storage`, `webNavigation` and `activeTab` and the service worker `background.js`. Chrome shows `webNavigation` as "Read your browsing history" when the extension is installed or updated.

After the deployment: run `npm run build` and reload the extension in `chrome://extensions`, otherwise Chrome keeps the old manifest and the page "Pause Websites" stays hidden. `npm run build` passes. `npm run lint` reports one error in `src/components/UsefulVideos/UsefulVideos.tsx` that this branch does not change. The behaviour in Chrome (redirect, bypass, "Go back") has not been tested manually yet and should be checked before the release.
