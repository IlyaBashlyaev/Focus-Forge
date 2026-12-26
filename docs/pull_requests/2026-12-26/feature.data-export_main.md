# Pull Request (feature/data-export -> main)

> Commit: `feat(data): Develop the tab "Data" with CSV export and import, sortable lists and narrower popup`

---

|          | Value                 |
| -------- | --------------------- |
| Date     | `26.12.2026`          |
| Number   | `#2`           |
| Source   | `feature/data-export` |
| Target   | `main`                |

---

This pull request brings the changes of the branch `feature/data-export` to `main`: four commits that were added since the latest state of `main` (25.12.2026, 22:35).

## Data export and import, sorting, counts and a narrower popup (`feature/data-export`)

Focus Forge gets a third tab "Data" right of "Focus" and "Tools". Like "Pause Websites", it appears only in the Chrome extension. Its second layer has the buttons "Export" and "Import". Export downloads `focus-forge-data-yyyy-mm-dd-hhmmss.csv` with the two columns `domain` and `addiction`: one row for each paused website, then one row with an empty `domain` for each addiction without a website. Import accepts only these two columns, in any letter case, and adds every addiction name once. It cleans each domain like the input of "Pause Websites", so `https://youtube.com/` becomes `youtube.com`, links it to the addiction of its row, and skips values that are not websites and websites that are in the list already. It only adds to the existing lists and removes nothing. Files with other columns or above 1 MB are refused and nothing is changed. The new page `DataPage` explains the format and reports the result.

The rows of "Addictions" and "Pause Websites" can now be ordered by dragging a grip handle, or with the arrow keys while the handle is focused. The order is the order of the stored list, so it is saved in `localStorage` for the addictions and in `chrome.storage.local` for the websites. The dropdowns and the export follow it.

Above each list there is now the number of entries, for example "3 addictions" and "2 websites". The popup in `public/popup.html` is 400 x 600 px instead of 450 x 600 px, and every page was checked for horizontal overflow at that width.

The branch adds unit, integration and end-to-end tests for all of this and describes it in the README. It also removes the entry `data` from `.gitignore`, because on case-insensitive file systems it matched folders named `Data`.

## Deployment Notes

The branch changes 48 files with 3443 added and 103 removed lines, including this description. The files are listed here.

| File | Added | Removed |
| ---- | ----- | ------- |
| `.gitignore` | 0 | 1 |
| `README.md` | 27 | 3 |
| `docs/concept/friction_page_concept.md` | 3 | 3 |
| `docs/pull_requests/2026-12-26/feature.data-export_main.md` | 91 | 0 |
| `e2e/addictions.spec.ts` | 24 | 0 |
| `e2e/data.spec.ts` | 325 | 0 |
| `e2e/fixtures.ts` | 2 | 2 |
| `e2e/navigation.spec.ts` | 36 | 2 |
| `e2e/pause-websites.spec.ts` | 21 | 0 |
| `e2e/sorting.spec.ts` | 196 | 0 |
| `public/popup.html` | 1 | 1 |
| `src/App.test.tsx` | 59 | 0 |
| `src/App.tsx` | 13 | 3 |
| `src/components/Addictions/Addictions.test.tsx` | 58 | 3 |
| `src/components/Addictions/Addictions.tsx` | 39 | 23 |
| `src/components/DataPage/DataPage.test.tsx` | 38 | 0 |
| `src/components/DataPage/DataPage.tsx` | 37 | 0 |
| `src/components/Nav.test.tsx` | 72 | 3 |
| `src/components/Nav.tsx` | 64 | 9 |
| `src/components/PauseWebsites/PauseWebsites.test.tsx` | 98 | 0 |
| `src/components/PauseWebsites/PauseWebsites.tsx` | 31 | 17 |
| `src/components/PauseWebsites/SiteRow.test.tsx` | 27 | 2 |
| `src/components/PauseWebsites/SiteRow.tsx` | 48 | 26 |
| `src/components/SortableItem.test.tsx` | 155 | 0 |
| `src/components/SortableItem.tsx` | 71 | 0 |
| `src/hooks/useAddictions.test.ts` | 63 | 0 |
| `src/hooks/useAddictions.ts` | 10 | 1 |
| `src/hooks/useDataTransfer.test.ts` | 214 | 0 |
| `src/hooks/useDataTransfer.ts` | 67 | 0 |
| `src/hooks/usePauseSites.test.ts` | 49 | 0 |
| `src/hooks/usePauseSites.ts` | 7 | 1 |
| `src/hooks/useSortable.test.ts` | 152 | 0 |
| `src/hooks/useSortable.ts` | 59 | 0 |
| `src/integration/dataFlow.test.tsx` | 164 | 0 |
| `src/integration/orderFlow.test.tsx` | 162 | 0 |
| `src/lib/csv.test.ts` | 99 | 0 |
| `src/lib/csv.ts` | 65 | 0 |
| `src/lib/dataTransfer.test.ts` | 398 | 0 |
| `src/lib/dataTransfer.ts` | 164 | 0 |
| `src/lib/download.test.ts` | 63 | 0 |
| `src/lib/download.ts` | 18 | 0 |
| `src/lib/host.test.ts` | 26 | 0 |
| `src/lib/host.ts` | 6 | 0 |
| `src/lib/reorder.test.ts` | 70 | 0 |
| `src/lib/reorder.ts` | 14 | 0 |
| `src/test/sortable.ts` | 34 | 0 |
| `src/types/index.test.ts` | 2 | 2 |
| `src/types/index.ts` | 1 | 1 |

Migrations: none. There is no database or server. The order of the lists is the order of the existing stored lists, so no new storage key is added and existing data stays valid.

Dependencies: none. `package.json` and `package-lock.json` are unchanged.

Environment variables, services and volumes: none. The build config is unchanged.

Extension manifest: unchanged. The export is a download through a link and the import reads a file that the user chooses, so no new permission is needed.

After the deployment: run `npm run build` and reload the extension in `chrome://extensions`, otherwise Chrome keeps the old popup size and the tab "Data" stays hidden. `npm run build`, `npm test` (471 tests) and `npm run test:e2e` (78 tests) pass. `npm run lint` reports one error in `src/components/UsefulVideos/UsefulVideos.tsx` that this branch does not change. Not tested in the real toolbar popup: Chrome may close a popup when a file chooser opens, which would interrupt "Import"; if so, the import has to run from a tab. Dragging rows needs a mouse, on touch devices only the keyboard way works.
