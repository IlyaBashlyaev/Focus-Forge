# Coding Standards

This document collects the rules for working on Focus Forge. It currently contains two rules; add further rules as new sections.

---

## 1. Write the tests together with the code

A change is not finished until its tests exist and pass. Write them in this order, and run them before you commit.

1. **Unit test with Vitest.** Every new TypeScript file in `src/` gets a test file next to it, with the same name and the ending `.test.ts` or `.test.tsx` (for example `src/lib/host.ts` and `src/lib/host.test.ts`). If you change the behavior of an existing file, change its test as well. Test what the file promises: the normal case, the edges (empty input, limits, invalid data) and the errors. Code that uses `chrome.storage`, `chrome.tabs` or `chrome.webNavigation` is tested with the fake in `src/test/chromeMock.ts`. A file with only types, such as `src/types/index.ts`, is checked at type level.
2. **Integration test, if parts work together.** If the feature connects several parts, for example a page, a hook and the service worker, add a test for the whole path in `src/integration/`, as `pauseFlow.test.tsx` does.
3. **E2E test with Playwright, if it is a new page.** A new page of the app gets its own file `e2e/<page>.spec.ts`. It starts the built extension through `e2e/fixtures.ts` and covers what a user does on the page: open it, use each control, reload and check that the data is kept. A page that is only available in the extension is tested in the extension, not in a normal tab. Websites are never loaded from the network; answer them with `stubWebsites()` or `context.route()`. A change to an existing page only needs a changed or added E2E test if the user-visible behavior changes.
4. **Run the tests.** Run `npm test` for the unit and integration tests, and `npm run test:e2e` if you added or changed an E2E test (it builds the project first). Run `npm run build` and `npm run lint` as well, because the build also type-checks the test files. The commands are described in the chapter "Testing" of `README.md`.

---

## 2. Keep `README.md` up to date after a new feature

After implementing a new feature, check `README.md` before you commit. The README is the first thing a new developer reads, so it must match what the project does. Check these parts:

1. **Features.** Add the feature to the list in the chapter "Features". If it needs more than one or two sentences (settings, limits, how to use it), add a section of its own, as for "Pause Websites".
2. **Tech stack.** Add a new library, a new storage location or a new platform API that the feature relies on.
3. **Google Chrome Extension.** If the feature changes `public/manifest.json`, for example a new permission or a background script, update the permissions paragraph of this chapter and say what each permission is used for.
4. **Scripts, installation and testing.** If the feature changes a command, a setup step or the way the tests are run, update "Installation", "Available scripts" and "Testing".
5. **Concept documents.** If a document in `docs/concept/` describes the feature, make sure it still matches what was built, or note the deviation.

Do not list the project structure (a tree of folders and files) in `README.md`. Such a list grows with every file, and with a test file next to each source file it would make the README too long to read. It also falls out of date with every new file. The folders and file names are the documentation of the structure; browse them with `find src public docs e2e -type f`. Describe a file in the README only when a developer needs to know about it to use the project, as for the commands in "Available scripts".

A feature is not finished until the README describes it.
