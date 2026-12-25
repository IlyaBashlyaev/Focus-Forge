# Coding Standards

This document collects the rules for working on Focus Forge. It currently contains one rule; add further rules as new sections.

---

## 1. Keep `README.md` up to date after a new feature

After implementing a new feature, check `README.md` before you commit. The README is the first thing a new developer reads, and it is the only place that describes the whole project, so it must match the code. Check these parts, and especially the chapter "Project structure":

1. **Project structure.** Compare the tree in the chapter "Project structure" with the real folders and files (for example with `find src public docs -type f`). Add every new file or folder, remove entries for deleted or moved files, and update the one-line comment of a file whose purpose changed. This includes files outside `src/`: new entry pages such as `friction.html`, files in `public/` (manifest, icons, sounds, data), documents in `docs/`, and the build entries in `vite.config.ts`.
2. **Features.** Add the feature to the list in the chapter "Features". If it needs more than one or two sentences (settings, limits, how to use it), add a section of its own, as for "Pause Websites".
3. **Tech stack.** Add a new library, a new storage location or a new platform API that the feature relies on.
4. **Google Chrome Extension.** If the feature changes `public/manifest.json`, for example a new permission or a background script, update the permissions paragraph of this chapter and say what each permission is used for.
5. **Scripts and installation.** If the feature changes a command or a setup step, update "Installation" and "Available scripts".
6. **Concept documents.** If a document in `docs/concept/` describes the feature, make sure it still matches what was built, or note the deviation.

A feature is not finished until the README describes it and its files in the tree exist exactly as listed.
