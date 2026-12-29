# Contributing to IAMJARL Design System

Thanks for your interest! This is primarily a personal design system, but PRs and issues are welcome.

## Reporting issues

- **Bug in tokens** (wrong value, missing token) → [open an issue](https://github.com/jarllyng/iamjarl-design/issues/new?template=bug-report.md)
- **Token request** (need a new token category or value) → [open an issue](https://github.com/jarllyng/iamjarl-design/issues/new?template=token-request.md)

## Proposing changes

1. Fork the repo
2. Edit `tokens.json` (never edit generated files in `Sources/` or `dist/` directly: CI rebuilds them)
   - Adding or changing an app in the footer? Edit `apps.json`, not a site's markup. `dist/components/` is generated from it.
3. Bump `meta.version` in `tokens.json` following [SemVer](https://semver.org/):
   - **Patch** (x.x.0 → x.x.1): value tweaks to existing tokens (e.g. a color adjustment); no new or renamed keys
   - **Minor** (x.0 → x.1): new tokens or token categories, added without breaking existing keys
   - **Major** (1.0 → 2.0): breaking changes, such as renamed/removed keys or structural changes
4. Set `meta.updated` in `tokens.json` to the release's date, the same date as its `CHANGELOG.md` heading. `scripts/test.js` checks it
5. Run locally to verify:
   ```bash
   node scripts/validate.js   # checks structure + WCAG contrast
   node scripts/build.js      # regenerates platform files
   ```
6. Update `CHANGELOG.md` with your change: add both a `## [x.y.z]` section and the matching `[x.y.z]: <release url>` link reference at the bottom
7. Open a PR

Your changelog entry becomes the GitHub Release body verbatim (`scripts/release-notes.js` extracts it, and the workflow publishes it), so write it for someone reading it on its own rather than scrolling the file.

The version has to be written in four places and `scripts/validate.js` fails if they disagree: `meta.version` in `tokens.json`, `version` in `package.json`, the `CHANGELOG.md` entry, and the `(vX.Y.Z)` marker in the `design.md` heading. Run it before pushing.

## Development

No dependencies required. Scripts use only Node.js built-ins (Node 22 or later, as `.nvmrc` says).

```bash
# Validate token structure and contrast (fails on WCAG AA violations)
node scripts/validate.js

# Generate platform files
node scripts/build.js

# Run contract tests against generated outputs
node scripts/test.js

# Check the components, the docs page and the kit's examples in Chrome
node scripts/test-browser.js
```

PR CI runs all four on Node 22 and 24, and `npm pack --dry-run`. It also builds and tests the Swift package, and compiles and tests the Kotlin output. Generated files in `Sources/`, `Tests/`, `dist/` and `android/` must be in sync with `tokens.json` and `apps.json`, or it fails.

- **No checks is not green.** PR CI starts only when a file under `paths` in `.github/workflows/pr-ci.yml` changes. A pull request that touches only this file, for example, shows no checks at all, so run the four yourself.
- **The Kotlin tests** need Gradle and a JDK. The command and the versions are at the top of `android/settings.gradle.kts`.
- **The browser tests stop after 150 seconds.** If they do on your own machine, it is most likely busy: run them alone.
- **Chrome sometimes doesn't start on GitHub's runners,** which says nothing about the change. The tests try three times (#152). If a job still fails with `(tried 3 times)`, run it again with `gh run rerun <run> --failed`. If that keeps happening, look at the runner's image.

## Releasing

**Merging a new version to `main` is the release.** `build-tokens.yml` tags it, publishes the GitHub Release from the changelog and asks jsDelivr for every file. A merge that leaves the version alone releases nothing.

- **One pull request at a time.** Wait for `build-tokens.yml` to finish before you merge the next. Nothing keeps two runs apart, and each may push to `main` and set a tag. Auto-merge is turned off.
- **Look at a README block before the release, not on a branch with the new version.** The blocks in `dist/store/*.readme.md` and `docs/readme-example.md` load their badges from the release's own tag, which doesn't exist until the merge, so the pictures are broken until then. To show one on GitHub first, keep the old version on the branch, with the changelog entry under `## [Unreleased]`, and add the new version last. A badge file that is new in the release can't be shown this way.

### Checking a release

```bash
gh release view vX.Y.Z
node scripts/warm-cdn.js X.Y.Z   # jsDelivr serves every file, and those in dist/sri.json match
```

**A `503` from jsDelivr is not a broken release.** Its `/gh/` path has answered `503 No healthy backends` for minutes at a time while the files were fine (#100). An error page has a hash of its own, so a script that only compares hashes calls every file wrong. Ask GitHub itself before you decide:

```bash
V=vX.Y.Z
for f in dist/sri.json dist/css/tokens.css dist/components/ij-nav.js; do
  want=$(git show "${V}:$f" | shasum -a 256)
  got=$(curl -sfL "https://raw.githubusercontent.com/JarlLyng/iamjarl-design/$V/$f" | shasum -a 256)
  [ "$want" = "$got" ] && echo "ok $f" || echo "differs $f"
done
```

If GitHub's files are right, wait for jsDelivr. A live site serves its own copy, so it isn't affected.

### Telling the apps

- **Read the issue that asked for the change first.** If it says who files the adoption issues, follow that, or an app gets two.
- **Try the change in a throwaway copy of the app's repo** before you write the steps. That is how we found a site whose published pages were newer than its source, where a rebuild would have removed text.

## Decided

- **No social card or GitHub social preview for this repo** (#38). That standard is for the product repos.

## Code style

- Keep `tokens.json` human-readable (2-space indentation)
- Generated files are committed: don't `.gitignore` them
- Never invent new tokens locally in consuming projects; always update `tokens.json` first
