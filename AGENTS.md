# Agent notes

Read README.md first, especially "Changing the package". Its rules apply to every change:

- Keep `catalog.html` and the screenshots in `contracts/catalog.spec.js` current for any visible control or state. Wait for open animations to end before a screenshot.
- For a visible change, run `npm test` locally, look at the affected `catalog/<browser>/*.png` files, and attach them to the PR in Chromium and WebKit, light and dark (`gh pr create`/`gh pr edit --attach <path>`, with the same local path in the body). CI doesn't produce them: it sets `CI`, and the catalog contract then skips its screenshots.
- Add a contract in `contracts/` (or a unit test in `tests/`) that fails without the new behaviour.
- Stay app-neutral: code, comments, tests, the README, commits and PR text don't name the apps that use the package or point into their repositories.
- Version: a change that breaks no export is a point release; a breaking change bumps the minor version.

## Workflow

- `npm ci`, `npx playwright install chromium webkit`, then `npm test` (unit tests, bundle build, contracts in Chromium and WebKit, catalog screenshots in `catalog/<browser>/`, local runs only).
- `npm run catalog` serves the catalog with Vite.
- Release: bump `version` in `package.json` and `package-lock.json`, and the install tag in the README. Give the release commit a subject ending in `(X.Y.Z)` and merge the PR into `main` (a normal merge, no squash). Then tag that release commit, not the merge commit, `vX.Y.Z` and push the tag.
- The WebKit status-bar-tap contract is occasionally flaky under load; a rerun passes. It is not caused by unrelated changes.
