# iamjarl-design

[![Version](https://img.shields.io/github/v/tag/jarllyng/iamjarl-design?label=version&sort=semver)](https://github.com/jarllyng/iamjarl-design/releases)
[![License](https://img.shields.io/badge/license-MIT-blue)](LICENSE)
[![Build Tokens](https://github.com/jarllyng/iamjarl-design/actions/workflows/build-tokens.yml/badge.svg)](https://github.com/jarllyng/iamjarl-design/actions/workflows/build-tokens.yml)
[![SPM compatible](https://img.shields.io/badge/SPM-compatible-brightgreen.svg)](https://swift.org/package-manager/)

Shared design system for all IAMJARL products (apps + web).

This repository is the **single source of truth** for colors, typography, spacing, radius and icon usage across all IAMJARL projects.
It is written to work equally well for **people** (the design overview) and **AI assistants**, whichever tool (fixed tokens and rules, in [AGENTS.md](AGENTS.md)).

[![Co-created with AI](https://madebyhuman.iamjarl.com/badges/co-created-white.svg)](https://madebyhuman.iamjarl.com)

> **⚠️ Upgrading?** Every 1.x release is a safe bump: no token or CSS variable has been renamed or removed since v1.0. The last breaking change was v1.0, which renamed the `typography.lineHeights` keys (`tight/normal/relaxed/…` → `xs/sm/base/lg/xl/xxl`). Earlier: v0.4 changed the error color and switched the npm package to ESM; v0.3 prefixed all CSS variables with `--ij-`. See **[MIGRATION.md](MIGRATION.md)** for step-by-step upgrade guides.

---

## What's inside

**The sources, edited by hand:**
- `tokens.json`: the design tokens (colour with interaction, disabled and state-text colours, spacing, radius, typography, icons, shadows, motion, breakpoints, focus, z-index, opacity). `tokens.schema.json` describes its shape.
- `design.md`: the rules, principles and non-negotiables.
- `apps.json`: the product registry. It holds each app's store facts, its site identity and its category, which the footer's cross-links use.
- `components/`: the sources of the web components (`<ij-footer>`, `<ij-nav>`, `<ij-store-cta>`) and the logic they share. `COMPONENTS.md` explains why there is a components layer.
- `kit/`: the marketing kit's sources (`kit.css`, `kit.js`, the drawing and waveform helpers) and its example pages, one per app site that has its own identity.
- `badges/`: the official store badges, per store, tone and language.
- `fonts/`: the approved display faces as latin woff2 files, each with its OFL licence.
- `hooks.json`: the custom properties a site may set that are not tokens, with their defaults.
- `tools/vendor.mjs`: the copy script, below.
- `index.html`: the docs page. It renders every token in both modes, the identities, the faces and live components from `tokens.json` and `apps.json`, and a browser test fails if a token is missing from it.
- `scripts/`: the build (`build.js`), the checks (`validate.js`, `test.js`, `test-browser.js`) and the release helpers.
- `patterns/`: page patterns that are rules rather than code, such as the photographic hero.
- `docs/readme-example.md`: the README store block, rendered as GitHub shows it.
- `icons/`: each app icon's motif, one line drawn in `currentColor`, [below](#app-icons-disticonsappicon).
- `Package.swift`, `Sources/` and `Tests/`: the Swift package and its tests.
- `android/`: a Gradle module that compiles the Kotlin file and runs its tests in CI. It doesn't ship.
- The documents: `design.md`, `COMPONENTS.md`, `CHANGELOG.md`, `MIGRATION.md`, `CONTRIBUTING.md`, `SECURITY.md`, and `AGENTS.md` for AI assistants.

### Generated outputs
Built by `scripts/build.js` and committed, so a tag holds exactly what it ships:
- `Sources/IAMJARLDesignTokens/DesignTokens.swift`: Swift, as a Swift package.
- `dist/kotlin/DesignTokens.kt`: Kotlin for Jetpack Compose, one file an Android app copies at a tag, [above](#android-jetpack-compose). Its tests are generated into `android/`.
- `dist/css/tokens.css`: CSS custom properties, light and dark. `tokens.shadow.css` scopes the same variables to `:host`, for Shadow DOM and content scripts.
- `dist/ts/`: an ESM runtime (`tokens.js`, the npm entry), its TypeScript declarations and the TypeScript source.
- `dist/components/`: `ij-footer.js`, `ij-nav.js` and `ij-store-cta.js`, one file each, with the registry inlined.
- `dist/footers/<app>.html`: each app's cross-links, pre-rendered for pasting into served HTML.
- `dist/store/`: each app's store pieces per store language. That means the button for each spot and tone, the nav's call to action, the JSON-LD offer, Safari's Smart App Banner and the block for its README.
- `dist/identity/<app>.css`: each app site's identity (ground, text, accent, face).
- `dist/icons/<app>.icon`: each app's icon, as an Icon Composer document.
- `dist/fonts/<face>.css`: one `@font-face` sheet per face, pointing at the woff2 in `fonts/`.
- `dist/kit/`: the marketing kit (`kit.css`, `kit.js`, and `stage.js` for a scene on the first screen) and its build-time helpers (`loose.js`, `wave.js`).
- `dist/drawings/`, `dist/scenes/`: the drawings and the photo scenes' lines.
- `dist/vendor.mjs`: the copy script, as a site keeps it.
- `dist/sri.json`: the integrity hash of every file a page loads by URL.
- `dist/hooks.json`: `hooks.json`, with the names each identity sheet sets.

---

## Quick start: Install in your project

### SwiftUI (iOS / macOS / watchOS / tvOS) via Swift Package Manager

In Xcode: File > Add Package Dependencies, enter:

```
https://github.com/jarllyng/iamjarl-design.git
```

Or in your `Package.swift`:

```swift
dependencies: [
    .package(url: "https://github.com/jarllyng/iamjarl-design.git", from: "1.46.0")
]
```

Then use in code:

```swift
import IAMJARLDesignTokens

// Colours that resolve light or dark by themselves: nothing to pass
Text("Start")
  .foregroundStyle(DesignTokens.Palette.Text.primary)
  .background(DesignTokens.Palette.Background.app)

// Text that follows Dynamic Type, at the token's size by default
Text("Rounds").ijFont(.lg, weight: .semibold)

// A number that is the interface: tabular digits, capped growth
Text("12:30").ijNumeral(.lg)

// Spacing and radius
let padding = DesignTokens.Spacing.md
let corner = DesignTokens.Radius.lg
```

**Why `Palette` rather than `Common`:** `Common.primary(scheme)` needs the `ColorScheme` passed in,
so it only works inside a view that has read it, and every app ended up wrapping it. `Palette`
resolves by itself, in a widget, a `.tint()`, a `ShapeStyle` or a UIKit/AppKit view as well.
`Common` and `ColorToken` stay. For an app's own derived colours, `DesignTokens.adaptive(light:dark:)`
makes one that adapts the same way.

**Why `.ijFont` rather than `.font(.system(size: DesignTokens.Typography.Size.base))`:** the fixed
version stays 16 pt for someone who has asked their phone for larger text. `.ijFont` is exactly the
token at the default size and scales along the nearest Apple text style (`caption` for `xs` up to
`largeTitle` for `xxl`), with the token's line height. On macOS and tvOS, which have no Dynamic
Type, it is the token.

**Numerals** (`sm` 32, `md` 56, `lg` 80) were derived from what ships: WODrounds' 80 pt timer
and 56 pt values, and the watch timers of WODrounds (34) and Anvil (30). `.ijNumeral` sets
tabular digits, so a timer does not shift sideways as its digits change, and caps Dynamic Type
at 1.5×, because an 80 pt timer that keeps growing leaves the screen. Pick the design for your
app: `.ijNumeral(.lg, design: .rounded)`.

On watchOS `Palette` is always the dark value, because the watch has one appearance.

### Android (Jetpack Compose)

One generated Kotlin file, `dist/kotlin/DesignTokens.kt`, that the app copies from the release tag
it pins (#128). There is nothing to sign in to: a fresh checkout and an app's CI build read it from
GitHub as anyone can.

```bash
curl -sfL https://raw.githubusercontent.com/JarlLyng/iamjarl-design/v1.46.0/dist/kotlin/DesignTokens.kt \
  -o app/src/main/java/com/iamjarl/design/DesignTokens.kt
```

- **Commit the copy** with the app, so it builds offline and a diff shows what a new release changes.
- **The version is in the file:** its first line, and `DesignTokens.VERSION` at runtime.
- **To upgrade,** run the line again with the new tag.
- **Don't edit it.** A change belongs in `tokens.json` here.
- **It needs** `androidx.compose.ui` and `androidx.compose.material3`, which a Compose app already has. The package is `com.iamjarl.design`.

```kotlin
import com.iamjarl.design.DesignTokens

// Colours that follow the system's light or dark setting
Text(
    "Start",
    color = DesignTokens.Palette.Text.primary,
    style = DesignTokens.Typography.Style.lg.textStyle,
)
Box(Modifier.background(DesignTokens.Palette.Background.app).padding(DesignTokens.Spacing.md))

// Material 3's type scale with the token sizes in their slots
MaterialTheme(typography = DesignTokens.Typography.material3()) { /* ... */ }

// A number that is the interface: tabular digits, capped growth
Text("12:30", style = DesignTokens.Typography.numeral(DesignTokens.Typography.Numeral.lg))
```

**The same groups as the Swift package:**
- `Palette` and `ColorToken` (with `Light`, `Dark` and the shared `State` fills);
- `Spacing`, `Radius` and `Focus` in `dp`;
- `Typography`;
- `Shadow`;
- `Motion`, with durations in milliseconds and easings as `CubicBezierEasing`;
- `Container` and `Breakpoint`;
- `ZIndex` and `Opacity`.

The gradients and the marketing scale are web only, here as there.

**Type follows the system font size.** Every size is in `sp`, so the phone's font size scales it.
- **`material3()`** puts each size in the Material 3 slot nearest it, so `MaterialTheme` carries the scale. The slots run from `bodySmall` for `xs` to `displaySmall` for `xxl`.
- **`numeral()`** caps that growth at 1.5×, as `.ijNumeral` does on iOS.

**`DesignTokens.adaptive(light, dark)`** makes an app's own derived colour follow the setting, as it
does in SwiftUI.

### React web (npm)

```bash
npm install github:jarllyng/iamjarl-design#v1.46.0
```

Pin the tag, as above. To upgrade, change the tag and install again: `npm update` doesn't move a
`#vX.Y.Z` pin.

CSS custom properties:

```css
@import '@iamjarl/design-tokens/css';

.button {
  background: var(--ij-color-primary);
  color: var(--ij-color-on-primary);
  border-radius: var(--ij-radius-md);
  padding: var(--ij-spacing-md) var(--ij-spacing-xl);
}
.button:hover  { background: var(--ij-color-primary-hover); }
.button:active { background: var(--ij-color-primary-pressed); }
.button:disabled {
  background: var(--ij-color-bg-disabled);
  color: var(--ij-color-text-disabled);
}

/* Inline validation text uses the AA-safe state colors, not the fills */
.error-text { color: var(--ij-color-state-error); }
```

TypeScript imports:

```typescript
import { colors, spacing, radius } from '@iamjarl/design-tokens';

const theme = colors.light;
// theme.primary, theme.text.primary, etc.
```

### Expo / React Native

```bash
npm install github:jarllyng/iamjarl-design#v1.46.0
```

```typescript
import { colors, spacing, typography } from '@iamjarl/design-tokens';
import { useColorScheme } from 'react-native';

function useTheme() {
  const scheme = useColorScheme() ?? 'light';
  return colors[scheme];
}

// In a component:
const theme = useTheme();
// theme.primary, theme.text.primary, theme.background.app, etc.
```

### Chrome extension (Manifest V3)

```bash
npm install github:jarllyng/iamjarl-design#v1.46.0
```

**Popup, options page, side panel:** link the standard CSS file:

```html
<!-- popup.html / options.html / sidepanel.html -->
<link rel="stylesheet" href="dist/css/tokens.css">
<style>
  body {
    width: var(--ij-breakpoint-popup);  /* 320px popup width */
    padding: var(--ij-spacing-lg);
    background: var(--ij-color-bg-app);
    color: var(--ij-color-text-primary);
  }
</style>
```

Add the file to `web_accessible_resources` in `manifest.json` if needed:

```json
{
  "web_accessible_resources": [{
    "resources": ["dist/css/tokens.css"],
    "matches": ["<all_urls>"]
  }]
}
```

**Content script with Shadow DOM:** use the `:host`-scoped variant to isolate from the host page:

```typescript
import shadowCss from '@iamjarl/design-tokens/css/shadow' with { type: 'css' };

const container = document.createElement('div');
const shadow = container.attachShadow({ mode: 'open' });
shadow.adoptedStyleSheets = [shadowCss];

shadow.innerHTML = `
  <style>
    .card {
      background: var(--ij-color-bg-card);
      color: var(--ij-color-text-primary);
      padding: var(--ij-spacing-md);
      border-radius: var(--ij-radius-md);
    }
  </style>
  <div class="card">Hello from extension</div>
`;
document.body.appendChild(container);
```

If your bundler doesn't support CSS imports as `CSSStyleSheet`, fetch and inject as text:

```typescript
const cssUrl = chrome.runtime.getURL('dist/css/tokens.shadow.css');
const cssText = await fetch(cssUrl).then(r => r.text());

const style = document.createElement('style');
style.textContent = cssText;
shadow.appendChild(style);
```

**Background/service worker:** use the TS module for color values without DOM:

```typescript
import { colors } from '@iamjarl/design-tokens';
chrome.action.setBadgeBackgroundColor({ color: colors.light.primary });
```

---

## Web component: `<ij-footer>`

A shared footer that builds its cross-links from [`apps.json`](apps.json), so adding an app updates
every site instead of nine hand-kept lists. Works in any page, with no build step and no framework.

```html
<script type="module"
  src="https://cdn.jsdelivr.net/gh/jarllyng/iamjarl-design@v1.46.0/dist/components/ij-footer.js"></script>

<ij-footer app="tonvault" tagline="An IAMJARL app. Pay once, own it.">
  <a slot="links" href="/privacy">Privacy</a>
  <a slot="links" href="/support">Support</a>

  <!-- Copyright, legal disclaimers, attribution -->
  <p slot="fineprint">&copy; 2026 IAMJARL. Not affiliated with Elektron.</p>

  <!-- No slot attribute: shown only until the component upgrades, so this is
       what a visitor sees if the script never loads. Always include one. -->
  <p>&copy; 2026 TonVault · <a href="/privacy">Privacy</a></p>
</ij-footer>
```

**Without JavaScript the browser shows every child,** the slotted ones too, so the links and the
copyright line came twice (#84). `kit.css` hides the slotted children of a footer that has a fallback,
until it upgrades. A site without the kit adds the same rule to its own stylesheet:

```css
ij-footer:not(:defined):has(> :not([slot])) > [slot] { display: none; }
```

| Attribute | |
| --- | --- |
| `app` | **Required.** An `id` from `apps.json` |
| `tagline` | Optional line above the links |
| `layout` | `stacked` (default, the WODrounds shape) or `columns` (the Wean Nicotine shape) |
| `links-label` | Heading above your own `slot="links"` links; defaults to the app's name. With no `slot="links"` there is no group and no heading |
| `more-label`, `projects-label` | The cross-links heading, "More from IAMJARL", and the portfolio link, "All projects". Both follow the page's language on their own (below); set these only for another language or your own phrasing |

**In the page's language.** The footer and `<ij-nav>` print a few words of their own: "More from
IAMJARL", "All projects", "Skip to content" and "Menu". They read the language from the nearest `lang`
attribute and say them in English, Danish, German, Spanish, French, Norwegian or Swedish, the languages
the sites are written in (#80). A Danish page with `<html lang="da">` gets "Mere fra IAMJARL" and
"Alle projekter" without setting anything. Any other language falls back to English.

| Custom property | |
| --- | --- |
| `--ij-footer-links-justify` | How the link rows align: any `justify-content` value, default `flex-start`. Labels, tagline and fineprint already follow the page's `text-align`; the rows are flex and cannot, so a centred footer sets both: `ij-footer { text-align: center; --ij-footer-links-justify: center; }`. In `layout="columns"` the links stack and follow `text-align` on their own |

### Three ways to take it, and which one you want

**A site serves the design system from its own origin** (#100).
A hand-edited static site serves [a checked copy](#a-copy-served-from-the-site-itself), and a site with
a build step installs it. The pinned CDN URLs in this README are for trying something out, not for a
live site.

| | A copy in the site | npm dependency | Pinned CDN URL |
|---|---|---|---|
| Best for | **a live static site** | **a live site with a build** | trying something out |
| Where the version lives | in the folder's name and the markup | in `package.json`, where Dependabot can see it | in the markup |
| Reproducibility | the tag's hashes, checked when you copy | the lockfile pins the exact commit | the tag |
| Runtime dependency | none: served from your own origin | none: served from your own origin | a third-party CDN |
| Needs `integrity`? | worth keeping: the same hashes | no: nothing crosses an origin | yes, worth it |

```bash
npm install github:jarllyng/iamjarl-design#v1.46.0
```

```js
import '@iamjarl/design-tokens/components';   // registers <ij-footer>
import '@iamjarl/design-tokens/css';          // the token layer
```

Pin the tag in the dependency, not just the range. The lockfile then resolves the tag to an exact
commit, which is a stronger guarantee than a tag URL: a tag can in principle be moved, a commit
cannot.

The cross-link fragment works either way: fetch `dist/footers/<app>.html` during the build, or read
it from `node_modules/@iamjarl/design-tokens/dist/footers/`.

#### A copy served from the site itself

**Why it's the default for a static site:**
- **A CDN can blank the page.** The token sheet, your identity sheet and `kit.css` block the first paint, so a page shows nothing until they arrive.
- **jsDelivr has failed in practice.** Its `/gh/` path has answered `503` or timed out on files of a new tag (#100), even after the release had warmed its cache, because each of its edge servers still fetches a file the first time a visitor near it asks.
- **No third party.** A copy means no third-party request on a page that says it has none, the same reason the faces are self-hosted.

Copy the files your page loads into the site's repo, and check each one against the tag's hashes.

**In one command: `dist/vendor.mjs`** (since 1.35.0). It reads your pages and does everything below,
for just the files they load:
- copies them, with each font and its licence, the store badges and the `LICENSE`, and checks every `dist/` file against the tag's `sri.json`;
- points every page at the copy, with the tag's `integrity` on each script and stylesheet;
- pastes the store buttons, the nav's call to action, the footer's cross-links, the Smart App Banner and the JSON-LD offer again from the same tag. It recognises each by what it is, not by a comment;
- takes the cross-links in the footer's language, as `<ij-footer>` reads it: the nearest `lang`, else `<html lang>`. A Danish page gets `<app>.da.html`, and English, or a language without a file, gets `<app>.html` (#141);
- removes older copies no page loads any more, and checks that git tracks the new one.

It needs Node 18 or later and the system's `tar`, and nothing else. It downloads from GitHub, never from jsDelivr.

```bash
# Once: keep the script in the site's repo, checked against the tag's own hash.
curl -sfL https://raw.githubusercontent.com/JarlLyng/iamjarl-design/v1.46.0/dist/vendor.mjs -o scripts/iamjarl-vendor.mjs
curl -sfL https://raw.githubusercontent.com/JarlLyng/iamjarl-design/v1.46.0/dist/sri.json | grep '"dist/vendor.mjs"'
echo "sha384-$(openssl dgst -sha384 -binary scripts/iamjarl-vendor.mjs | openssl base64 -A)"

# Each release: your pages under docs/, the copy at /assets/iamjarl-design@vX.Y.Z/.
node scripts/iamjarl-vendor.mjs v1.46.0 --root docs
```

- **Check mode:** `--check` writes nothing and exits 1 if anything would change, which suits a site's CI.
- **Updating the script:** `--self` replaces the script with the copy the release ships.
- **A copy elsewhere:** `--base /static` serves the copy from `/static` instead of `/assets`.

**A site with a build of its own** installs the package, or keeps a sync of its own. By hand, the recipe is:

```bash
# 1. The release, from GitHub's own archive of the tag, into a scratch folder.
SRC=$(mktemp -d)
curl -sfL https://github.com/JarlLyng/iamjarl-design/archive/refs/tags/v1.46.0.tar.gz | tar -xz --strip-components=1 -C "$SRC"

# 2. The files your page loads, in the same layout, so the font sheet still finds its font.
DEST=assets/iamjarl-design@v1.46.0
mkdir -p "$DEST"
#    The licences travel with them: OFL-1.1 asks for the face's beside its font, and MIT for the rest.
#    The store fragments' badges come from here too: take the ones your fragments name.
(cd "$SRC" && tar -cf - dist/css/tokens.css dist/identity/<app>.css dist/fonts/<face>.css fonts/<face>-*.woff2 \
  fonts/LICENSE-<face>.txt dist/kit/kit.css dist/kit/kit.js dist/components/ij-nav.js dist/components/ij-footer.js \
  badges/<badge>.svg LICENSE) | tar -xf - -C "$DEST"

# 3. Check every copy against the tag's own hashes.
(cd "$DEST" && find dist -type f) | while read -r f; do
  want=$(grep -o "\"$f\": \"sha384-[^\"]*" "$SRC/dist/sri.json" | cut -d'"' -f4)
  got="sha384-$(openssl dgst -sha384 -binary "$DEST/$f" | openssl base64 -A)"
  if [ "$want" = "$got" ]; then echo "ok $f"; else echo "MISMATCH $f"; fi
done

# 4. Check that git takes all of it. A repo-wide `dist/` in .gitignore, kept for a build's
#    output, silently drops the copy's dist/ folder. Anchor that line as `/dist/`.
git add "$DEST"
[ "$(git ls-files "$DEST" | wc -l)" -eq "$(find "$DEST" -type f | wc -l)" ] && echo "all tracked" ||
  git check-ignore -v $(find "$DEST" -type f)
```

Then link the copies with the same `integrity` as the CDN snippets, from `/assets/iamjarl-design@v1.46.0/dist/…`.
Keep the version in the folder's name, so a bump is a new folder and a changed link, never a file
edited in place. Take only what your page loads, and the badges your store fragments name.

**Serve the folder at that path, `/assets/iamjarl-design@vX.Y.Z/` from your site's root:** the store
fragments point their badge there (#104).

**Check that `integrity` is enforced, not just present.** Change
one byte in your copy of `tokens.css` and reload. The browser must refuse the sheet, with an SRI error in
the console. Then restore the byte. A wrong hash fails the same way a missing file does, and a page with
fallback values can look almost right while it runs without the design system.

### Pinning with Subresource Integrity

For the CDN path, and for a copy in the site, which uses the same hashes. A bundled dependency is
served from your own origin and needs none of this.

A pinned tag says *which* file you want; an `integrity` hash proves you got it. jsDelivr serves
`/gh/` paths byte-for-byte, so these hashes are valid for the URLs below. They are generated at
build time and regenerate every release &mdash; copy them from here, never from an older version.

<!-- SRI:BEGIN -->
```html
<link rel="stylesheet"
  href="https://cdn.jsdelivr.net/gh/jarllyng/iamjarl-design@v1.46.0/dist/css/tokens.css"
  integrity="sha384-pnIxgGSOg38J2qofi6Ejwn2ccYX+dnN1sBkYT7r7br/6jo1z6zzUWkznNp3Qfsaz"
  crossorigin="anonymous">

<script type="module"
  src="https://cdn.jsdelivr.net/gh/jarllyng/iamjarl-design@v1.46.0/dist/components/ij-footer.js"
  integrity="sha384-yh2mQPHcA66H7IjJHS2Z/q6UE/q++vbXhkzcPs8IoPSFpOS1BLVG29EIKkfupQHK"
  crossorigin="anonymous"></script>

<script type="module"
  src="https://cdn.jsdelivr.net/gh/jarllyng/iamjarl-design@v1.46.0/dist/components/ij-nav.js"
  integrity="sha384-1ar7Feu3KMpuAKV/UG3bBuw+T/LTr2fw962dsRz2wswc6ShTgA7VdjZ7IdTqFdIV"
  crossorigin="anonymous"></script>

<script type="module"
  src="https://cdn.jsdelivr.net/gh/jarllyng/iamjarl-design@v1.46.0/dist/components/ij-store-cta.js"
  integrity="sha384-7JBgRFhecNuQDtBSLvqnpx9TwE16YJTYdIl0BA/rRSTEnm5smiCxI4Qahnr/D5eD"
  crossorigin="anonymous"></script>
```
<!-- SRI:END -->

Machine-readable equivalents live in [`dist/sri.json`](dist/sri.json), exported as
`@iamjarl/design-tokens/sri.json` if your build wants to inject them.

---

**Know the failure mode before you add it.** A mismatched hash fails closed: the browser blocks the
resource outright. For the component that means the pre-upgrade fallback footer. **For
`tokens.css` it means the page renders with no tokens at all**, which is a far louder failure than
a stale stylesheet would have been. Both are safe when the tag and hash move together &mdash; which
is why they are published together here &mdash; but bump them in the same commit, and never carry a
hash across a version change.

### Mixing versions

Nothing breaks when a page loads files from different releases. Every file loads only files from
its own tag, and the components fall back to their own value for any token the page lacks. What a
file that trails behind misses is content: the footer's cross-links and the store facts are as of
its tag. The simple rule is one version for everything, changed in one go, with the hashes from
that release's notes.

### Cross-links in your served HTML

The component builds the cross-links at runtime, so crawlers that do not execute JavaScript
(GPTBot, ClaudeBot, CCBot, PerplexityBot) never see them. If your site has a build step, inline the
pre-rendered fragment for your app and the component will slot it instead of regenerating:

```bash
curl -sO https://cdn.jsdelivr.net/gh/jarllyng/iamjarl-design@v1.46.0/dist/footers/botlens.html
```

```html
<ij-footer app="botlens">
  <a slot="links" href="/privacy">Privacy</a>
  <!-- contents of dist/footers/botlens.html -->
  <a slot="cross-links" href="https://pagelens.iamjarl.com">PageLens</a>
  <a slot="cross-links" href="https://tonvault.iamjarl.com">TonVault</a>
</ij-footer>
```

**A translated page takes the fragment in its language:** `dist/footers/<app>.<locale>.html`, one for
each language your store listing has, where "All projects" is translated. App names stay as they are.
English is `<app>.html`.

Both paths come from the same registry and the same selection rule, so they render the same links.
The difference is freshness: a fragment is a snapshot that refreshes when you rebuild, where the
generated version is current on every load. Omit the slot entirely and nothing changes.

Two slots, because a footer carries two kinds of per-site content. `links` holds your own
navigation; `fineprint` holds the colophon: copyright, legal text, attribution. **Put legal text in
`fineprint`, not loose in the tag,** because unslotted content is hidden once the component upgrades.
The group labels and the fineprint are set in your tertiary text colour, which the identity validator
holds to AA on your ground (#98). A link nested inside your fineprint takes your page's own link style.

**Pin the tag.** A version-pinned jsDelivr URL is immutable and supports SRI. Serving always-latest
means one bad commit reaches every site at once.

`app` must match an `id` in `apps.json`. Links are grouped by that app's category, so a training app
links the other training apps; `Made by Human` and `All projects` appear everywhere. A category with
fewer than three members is topped up with the apps the fewest footers link to, and a site never links
to itself.

### Theming

The component **inherits** your tokens and declares none of its own. Import `dist/css/tokens.css`
on the page and the footer follows it, including a pinned `.light` or `.dark` class. Without a token
layer it falls back to the system's own values and follows `prefers-color-scheme`.

**A page that is light whatever the visitor's setting** (or dark) and loads a sheet that follows it,
`tokens.css` or a both-mode identity sheet, pins its mode with `<html class="light">`. Without it, a
visitor in dark mode gets the dark values, such as a light accent for hover, on your light page.

**A page that maps its own palette onto the footer** instead of loading `tokens.css` sets the variables
it reads: `--ij-color-text-primary`, `--ij-color-text-secondary` and `--ij-color-text-tertiary`,
`--ij-color-border-subtle` and `--ij-color-accent-text`. Without a tertiary, the labels and fineprint
take your secondary (#98). Without a variable at all, the footer uses its own fallback for the visitor's
mode, which may not be your page's.

Do **not** feed it `tokens.shadow.css`: those `:host` declarations would beat the page's and override
the mode your site chose.

### Adding an app

Edit [`apps.json`](apps.json), run `node scripts/validate.js && node scripts/build.js`, and open a
PR. Every consuming site picks it up on its next version bump. Its `status` says who links to it:

| `status` | Its own site's `<ij-footer>` | Other sites' footers |
|---|---|---|
| `shipped` | Works | Link to it |
| `upcoming` | Works, with its fragment in `dist/footers/` | Don't link to it. Change it to `shipped`, and add its store facts, when the app is out in every store it launches in |
| `side-project` | Works, without a fragment | Don't link to it |

---

## Web component: `<ij-nav>`

The shared site navigation. Where the footer is the same on every site, the nav carries each site's
name and its most important button, so **it shares behaviour, not content**: you supply the links,
it supplies the landmark, the sticky translucent bar, the phone layout and the keyboard handling.

```html
<script type="module"
  src="https://cdn.jsdelivr.net/gh/jarllyng/iamjarl-design@v1.46.0/dist/components/ij-nav.js"></script>

<ij-nav>
  <a slot="brand" href="/">Echolume</a>
  <a slot="links" href="/how-it-works.html">How it works</a>
  <a slot="links" href="/obs-guide.html">OBS Guide</a>
  <a slot="links" href="/twitch-guide.html">Twitch</a>
  <a slot="secondary" href="https://github.com/JarlLyng/echolume">GitHub</a>
  <a slot="cta" href="https://apps.apple.com/app/…"
     data-umami-event="store-click" data-umami-event-placement="nav">Download</a>
</ij-nav>
<main id="main">…</main>
```

Place it **directly in `<body>`**: it is `position: sticky`, and a sticky element only sticks within
its parent. For the pinned-with-`integrity` version, use the SRI block above.

| Slot | |
| --- | --- |
| `brand` | **Required.** Your wordmark, linking home. A dot in your site's accent sits beside it, unless the link carries its own mark (an `<svg>` or `<img>`) |
| `links` | Up to three. The one for this page gets `aria-current="page"`, unless you set it yourself |
| `secondary` | Optional, one. A quiet button, such as GitHub or a changelog |
| `cta` | One. Your store link, filled with your site's accent, with its on-accent text. For an app on Google Play too, the generated link carries that address in `data-ij-android`, and an Android visitor goes there |

| Attribute | |
| --- | --- |
| `label` | The landmark's `aria-label`. Default `Main`, in the page's language ("Hovedmenu" on a Danish page) |
| `skip-to` | The id the skip link jumps to. Default `main`. No element with that id, no skip link, and a console warning. A page with its own skip link to it, before the nav (such as the kit's `.ij-skip`), gets none from the nav, so there is one stop |
| `skip-label`, `menu-label` | The skip link's words and the menu button's hidden label. Both follow the page's language on their own, like the footer's; set these only for another language or your own phrasing |
| `cta-after` | A selector for your hero's CTA. While it is on screen, the nav's CTA waits, so there is one call to action above the fold |

**What it does for you:**

- **Sticky, translucent at 0.75, blurred.** Solid where `backdrop-filter` is missing or the visitor
  prefers reduced transparency. 0.75 is above the floor at which `text.*` stays AA over anything that
  scrolls underneath (see design.md, *Text on a translucent surface*).
- **One row below 768px.** Brand and CTA stay, the links and secondary item fold behind a button
  with `aria-expanded`. Escape closes it and returns focus; so does a click outside.
- **Focus in visual order**, a skip link first, and a visible ring on everything.
- **Console warnings** for what the rules say does not belong: a fourth link, Privacy or Support in
  the nav, a second CTA, a CTA reporting `placement="hero"`. Nothing is hidden: every link still
  renders, and the site decides.

**Before the script loads**, `<ij-nav>` is a row of plain links, which is also what a crawler sees.
To make that state look like a bar and avoid a jump on upgrade:

```css
ij-nav:not(:defined) {
  display: flex; flex-wrap: wrap; align-items: center; gap: var(--ij-spacing-lg);
  padding: var(--ij-spacing-md) var(--ij-spacing-xxxl);
}
```

**A global link colour overrides the component.** Page CSS beats a component's `::slotted()` rules,
so a site-wide `a { color: var(--accent) }` paints every slotted nav link in the accent, which is
exactly what the bar cannot carry (design.md, *Text on a translucent surface*). Scope the rule to
links outside the components:

```css
a:where(:not([slot])) { color: var(--accent); }
```

The same holds for `<ij-footer>` (#57).

Attributes and slots only, so it works unchanged in React, where `<ij-nav>` is just an element.

---

## Store button: `<ij-store-cta>`

The badge, the campaign link, the `store-click` event and the facts line, all from `apps.json`.
**Paste the fragment** into your page; it is plain HTML and needs no JavaScript:

```html
<!-- dist/store/<app>.<locale>.html, e.g. anvil-workout.en.html -->
<div class="ij-store" data-ij-store="anvil-workout" data-ij-store-locale="en">
  <a class="ij-store-badge" href="https://apps.apple.com/app/id6760627760?pt=128512007&amp;ct=site&amp;mt=8"
     data-umami-event="store-click" data-umami-event-store="app-store"
     data-umami-event-placement="hero" data-umami-event-locale="en">
    <picture>…black and white badge…</picture>
  </a>
  <p class="ij-store-facts">$2.99 once · iOS 17 or later</p>
</div>
```

**Pick the file for the spot and the site.** Each one is right as served, so a site that pastes the
right file needs no script:

| File | For |
| --- | --- |
| `dist/store/<app>.<locale>.html` | the hero; the badge follows the visitor's light or dark setting |
| `dist/store/<app>.<locale>.<placement>.html` | `midpage` or `footer`: a later repeat, so the click event says where it was |
| `dist/store/<app>.<locale>[.<placement>].<tone>.html` | `black` or `white` fixed, for a site that is always light or always dark. One `<img>`, no `<source>` |
| `dist/store/<app>.<locale>.nav.html` | `<ij-nav>`'s call to action: a text link, since the badge belongs in the page. Its `slot="cta"` does nothing outside `<ij-nav>`, so a site's own nav can keep it |
| `dist/store/<app>.<locale>.offer.json` | the JSON-LD `Offer`, below |
| `dist/store/<app>.head.html` | Safari's Smart App Banner, for an iPhone app or a Mac app with an iPhone sibling |
| `dist/store/<app>.<locale>.readme.md` | the app's README on GitHub, [below](#in-a-readme) |

So Echolume, always dark, uses `echolume.en.white.html` in the hero and `echolume.en.footer.white.html`
at the end of the page.

**An app on Google Play too** (#127) has a `play` entry beside its `store`, in the same page languages:
`"play": { "id": "com.iamjarl.weannicotine", "minOS": "7.0", "price": { "us": "$2.99" } }`. Its files
have the same names, and show both stores:

```html
<div class="ij-store" data-ij-store="wean-nicotine" data-ij-store-locale="en">
  <span class="ij-store-badges">
    <a class="ij-store-badge" href="https://apps.apple.com/app/…" data-umami-event-store="app-store" …>…</a>
    <a class="ij-store-badge" href="https://play.google.com/store/apps/details?id=…" data-umami-event-store="google-play" …>…</a>
  </span>
  <p class="ij-store-facts">$2.99 once · iOS 16.4 or later · Android 7 or later</p>
</div>
```

- **The App Store badge stands first, and both are black in every tone.** That is Apple's rule wherever
  another platform's badge is shown, and Google Play's badge has one colour. The `.black` and `.white`
  files are therefore the same as the plain one.
- **Each badge has its own link and its own `store` in the click event.** Google Play's link says
  `utm_source=site`, or `github` in a README, as `ct` does for the App Store.
- **At two prices, each store gets its own:** "App Store: $2.99 once, iOS 16.4 or later · Google Play: …".
- **`offer.json` is a list** with an `Offer` per store, which `offers` in the JSON-LD takes as it is.
- **The nav's link goes to the App Store,** and on an Android device `<ij-nav>` takes it to Google Play.
  A nav of your own needs the same: the address is in the link's `data-ij-android`.
- **Copy both badges,** for example `app-store-black-en-us.svg` and `google-play-en-us.svg`.

**An iPad-only app names iPadOS,** as the store does: `"os": "iPadOS"` in its store entry (#126).
Whiskerling's facts line reads "Free · iPadOS 17 or later".

**A free download with a trial** (#114) keeps Apple's own `"Free"` as its price, so the weekly check
against the store still holds. It adds what the store's lookup doesn't show, the trial and the
one-time unlock: `"trial": { "days": 14, "then": { "us": "$9.99" } }`. Its facts line then reads
"Free to try for 14 days, then $9.99 once · macOS 14 or later", and its Offer carries the $9.99.

**The badge comes from your copy of the release** (#104):
`/assets/iamjarl-design@vX.Y.Z/badges/<file>.svg`. That is the path [the copy recipe](#a-copy-served-from-the-site-itself)
serves, so a self-hosted page makes no request to a third party.
- **Copy the badges your fragments name.** A fragment without a tone names both the black and the white one.
- **Paste fragments from the same release as your copy,** because the version is in the path.
- **Serving your copy somewhere else?** Then the badge won't load until you serve it at that path.

**A site with no build step pastes by hand, and refreshes by hand.** The comment on the first line
names the version it came from: when a release changes a price or an OS floor, paste the files
from that release again (#63). `dist/vendor.mjs --check` reports a page whose pasted copy no longer
matches its release.

### In a README

`<app>.<locale>.readme.md` is the hero's badge, link and facts line for the app's README on GitHub,
with the site after the facts line (#107). It goes under the README's one-line description, the
way [the example](docs/readme-example.md) shows:

```html
<!-- IAMJARL README store block for Anvil Workout (en). Generated from apps.json, vX.Y.Z. Do not edit. -->
<p>
  <a href="https://apps.apple.com/app/id6760627760?pt=128512007&amp;ct=github&amp;mt=8"><picture>…black and white badge…</picture></a>
  <br>
  $2.99 once · iOS 17 or later · <a href="https://anvilworkout.iamjarl.com">anvilworkout.iamjarl.com</a>
</p>
```

- **The campaign is `ct=github`**, and `utm_source=github` on the Chrome Web Store, so the stores
  count README visitors apart from the site's.
- **The badge is the official one, unaltered,** black on GitHub's light theme and white on its dark
  one. It loads from this repo at the release's tag,
  `https://raw.githubusercontent.com/JarlLyng/iamjarl-design/vX.Y.Z/badges/<file>`, because a README
  has no origin of its own to serve a copy from, and a tag never changes under a pasted block.
- **An app in two stores gets both badges,** black on both themes, as on its site. The example is one.
- **There is no click event.** GitHub strips `class`, `data-*` and scripts, so the campaign does that
  job.
- **Paste the file whole.** A blank line inside would end GitHub's HTML block and turn the rest into
  Markdown, so the block has none.
- **Refresh it the way a site refreshes its fragments.** The first line names the release; when one
  changes a price or an OS floor, paste the file from that release again.

**The hero goes under the block.** An iPhone app shows the first two posters of its set side by
side. A Mac app, an extension or a web project shows one image. Give each image a width and no
height: GitHub caps an image at the page's width, and without a height it keeps its shape.

```html
<!-- iPhone: side by side on a desktop, one above the other on a phone -->
<p>
  <img src="<poster 1>.png" alt="<its caption>. <what the screen shows>." width="240">
  <img src="<poster 2>.png" alt="<its caption>. <what the screen shows>." width="240">
</p>

<!-- Mac, extension or web: one image, which shrinks to fit a phone -->
<p>
  <img src="<image>.png" alt="<what it shows>." width="640">
</p>
```

Not a `<table>`: GitHub gives a table its own scrollbar on a phone instead of letting it wrap.

**The developer half opens with the badges.** First Made by Human's Co-created with AI badge, the
real file, black on light and white on dark, then the repo's CI and license badges:

```html
<p>
  <a href="https://madebyhuman.iamjarl.com"><picture>
    <source media="(prefers-color-scheme: dark)" srcset="https://madebyhuman.iamjarl.com/badges/co-created-white.svg">
    <img src="https://madebyhuman.iamjarl.com/badges/co-created-black.svg" alt="Co-created with AI" width="120" height="40"></picture></a>
  <a href="https://github.com/JarlLyng/<repo>/actions/workflows/<workflow>.yml"><img src="https://github.com/JarlLyng/<repo>/actions/workflows/<workflow>.yml/badge.svg" alt="<workflow name>"></a>
  <a href="LICENSE"><img src="https://img.shields.io/badge/license-<license>-blue" alt="<license> License"></a>
</p>
```

- **40 px tall,** like the store badge, the smallest size where its words still read. Never a
  shields.io stand-in for it.
- **The link closes right after the image.** Whitespace inside it would show as an underlined space
  before the CI badge.
- **The CI badge is GitHub's own,** for the workflow that runs the tests.
- **The license badge is static.** Its URL names the license, with any dash written twice:
  `license-MIT-blue`, `license-AGPL--3.0-blue`. A badge that asks GitHub for the license on
  every view sometimes reads "license: invalid", and GitHub's image proxy keeps that answer for
  hours (#110). A license almost never changes, so a fixed label costs nothing.

### Structured data: the `Offer`

`<app>.<locale>.offer.json` is the `offers` value of the page's `SoftwareApplication`, in the
currency of the storefront the page quotes, so the JSON-LD and the facts line agree. For an app with
a trial, its price is the unlock's:

```html
<script type="application/ld+json">
{
  "@context": "https://schema.org",
  "@type": "SoftwareApplication",
  "name": "Anvil Workout",
  "operatingSystem": "iOS",
  "offers": { "@type": "Offer", "price": "2.99", "priceCurrency": "USD", "url": "https://apps.apple.com/app/id6760627760" }
}
</script>
```

The Offer's `url` is the plain store page: the campaign counts visitors who click, and a search
engine reading the markup is not one.

### Layout

The fragment brings no styles. These defaults cover what every site ended up writing:

```css
ij-store-cta { display: block; }          /* a custom element is inline by default */

.ij-store {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: var(--ij-spacing-xs);
}
.ij-store .ij-store-facts {               /* doubled, to outrank a section's own `p` rule */
  margin: 0;
  font-size: var(--ij-font-size-sm);
  color: var(--ij-color-text-secondary);
}
.ij-store-badge img { height: 52px; width: auto; }   /* a hero size; never below 40 (Chrome: 58) */
.ij-store-badges { display: flex; flex-wrap: wrap; gap: var(--ij-spacing-lg); }   /* two stores; at least a quarter of the badge's height */

.cta-row { display: flex; align-items: flex-start; gap: var(--ij-spacing-md); }  /* badge beside a plain button */
```

The fragment sets the badge at its minimum, 40 px for Apple and 58 px for the Chrome Web Store.
Set a larger hero size on the `img` with `height`, and leave `width` to follow.

### The element

**Wrap a fragment in `<ij-store-cta>`** to change the placement or tone of one you pasted once and
reuse. Left empty, the element renders the fragment itself from the registry, which suits a site
without a build step, but crawlers will not see that copy:

```html
<script type="module" src="https://cdn.jsdelivr.net/gh/jarllyng/iamjarl-design@v1.46.0/dist/components/ij-store-cta.js"></script>
<ij-store-cta app="anvil-workout" placement="midpage" tone="white">…fragment…</ij-store-cta>
```

Its `integrity` hash is in the [SRI block](#pinning-with-subresource-integrity) above, and every
release's notes list the hashes for all its files.

| Attribute | |
| --- | --- |
| `app` | An `id` from `apps.json`, needed when the element renders the fragment itself |
| `placement` | `hero` (default), `midpage` or `footer`, written to the click event |
| `locale` | The page's language; the element otherwise reads `<html lang>` |
| `tone` | `black` or `white`. Leave it out and the badge follows the visitor's setting; set it on a site that is always dark |

The facts come from `apps.json`, and a weekly workflow checks them against the App Store and Google
Play, opening one issue here if they differ. Google Play's page doesn't state the Android version, so
that one is not checked.

---

## Marketing kit: `dist/kit/kit.css`

Sections an app site composes, in plain HTML with these classes (#65). Every colour comes from
`tokens.css` and your identity sheet, and every size from the marketing scale (`--ij-mkt-*`), so the
same markup is Walkful's sand and magenta or a cool grey-blue. Each section reads in full without
JavaScript. See the nine live demos: [Walkful](https://jarllyng.github.io/iamjarl-design/kit/walkful.html),
[Wean](https://jarllyng.github.io/iamjarl-design/kit/wean.html),
[Anvil Workout](https://jarllyng.github.io/iamjarl-design/kit/anvil-workout.html),
[TrimrPix for iOS](https://jarllyng.github.io/iamjarl-design/kit/trimrpix-ios.html) and, dark,
[WODrounds](https://jarllyng.github.io/iamjarl-design/kit/wodrounds.html), and for Mac apps,
[Echolume](https://jarllyng.github.io/iamjarl-design/kit/echolume.html), dark, with a scene on its first screen,
[It's mono](https://jarllyng.github.io/iamjarl-design/kit/its-mono-yo.html), dark,
[TonVault](https://jarllyng.github.io/iamjarl-design/kit/tonvault.html) and
[TrimrPix](https://jarllyng.github.io/iamjarl-design/kit/trimrpix.html), light.

```html
<link rel="stylesheet" href="…/dist/css/tokens.css" integrity="…" crossorigin="anonymous">
<link rel="stylesheet" href="…/dist/identity/<app>.css" integrity="…" crossorigin="anonymous">
<link rel="stylesheet" href="…/dist/fonts/<face>.css" integrity="…" crossorigin="anonymous">
<link rel="stylesheet"
  href="https://cdn.jsdelivr.net/gh/jarllyng/iamjarl-design@v1.46.0/dist/kit/kit.css"
  integrity="<from sri.json>" crossorigin="anonymous">

<body class="ij-page">
  <section class="ij-hero ij-hero--split">
    <div class="ij-container ij-hero__inner">
      <div class="ij-hero__text">
        <h1 class="ij-display">Every step counts.</h1>
        <p class="ij-lede">One line that carries the outcome.</p>
        <!-- the store fragment, e.g. dist/store/walkful.en.black.html -->
      </div>
      <div class="ij-hero__media">
        <div class="ij-phone"><div class="ij-phone__screen"><img src="today.png" alt="…" fetchpriority="high"></div></div>
      </div>
    </div>
  </section>
  <section class="ij-section">…</section>
</body>
```

| Section | Classes | Without JavaScript |
| --- | --- | --- |
| Hero, split or centred | `.ij-hero--split`, `.ij-hero--centred`, `.ij-hero__text`, `.ij-hero__media` | Complete |
| A scene on the first screen | `.ij-stage` on the hero, `.ij-stage__scene`, `.ij-stage__still`, `.ij-stage__live`, `.ij-stage__controls`, `.ij-stage__toggle` | The still, with no button |
| A button for the page's own controls | `.ij-button`, and `.ij-buttons` round a set, with `aria-pressed` on each | Complete; serve it `hidden` if it needs a script |
| A clip with its sound | `.ij-clip`: a `figure` with `<video controls preload="none" poster>` and a `figcaption` | Complete |
| Many stills, one name each | `.ij-stills`, `.ij-still` | Complete |
| The phone, straight | `.ij-phone`, `.ij-phone__screen`, `.ij-phone__frame`, `.ij-phone--drawn` | Complete |
| Apple TV and Watch | `.ij-tv`, `.ij-tv__screen`, `.ij-watch`, `.ij-watch__screen` | Complete |
| A Mac window | `.ij-window` around the capture's `<img>` or `<video class="ij-loop">` | Complete; the video shows its poster |
| Reviews, set as type | `.ij-reviews`, `.ij-review` (a `figure` with a `blockquote` and a `figcaption`) | Complete |
| Statements, one drawing each | `.ij-statements`, `.ij-statement`, `.ij-drawing` | Complete |
| Frameless pieces | `.ij-bento` with `.ij-card` (`--half`, `--wide`), or `.ij-rows` with `.ij-row` | Complete |
| The phone that stays | `.ij-tour`, `.ij-tour__screens`, `.ij-tour__steps`; `.ij-tour--window` with windows in place of phones | The screens in a row, the texts below |
| Where it works | `.ij-traits`, `.ij-trait`, `.ij-trait--number`, `.ij-trait--wide`, `.ij-numeral`; `.ij-traits--pairs` for many short ones, two a row on a phone | Complete |
| Privacy and price | `.ij-assurances`, `.ij-assurance`, `.ij-assurance--label` | Complete |
| A note from the maker | `.ij-maker`, `.ij-maker__sign` | Complete |
| A dated source | `.ij-source`, `.ij-source__fact`, `.ij-source__meta` | Complete |
| A photo scene, for the mood | `.ij-scene`, `.ij-scene__photo` | Complete |
| Figures in a table | `.ij-data`, with `.ij-num` on the cells that hold numbers | Complete |
| A waveform, from real audio | `.ij-wave` around the path `kit/wave.js` draws | Complete |
| A highlighter, a label | `<mark>` or `.ij-highlight`; `.ij-label` | Complete |
| Before and after | `.ij-compare`, `.ij-compare__item` | Complete |
| Sizes as chips | `.ij-chips`, `.ij-chip` | Complete |
| Closing wordmark | `.ij-closing`, `.ij-wordmark` | Complete |

**A skip link that works without JavaScript:** put `<a class="ij-skip" href="#main">Skip to content</a>`
first in the body. It stays hidden until it takes focus, then shows above the sticky `<ij-nav>` in your
accent with its on-accent text, and `<ij-nav>` leaves out its own. Don't style it yourself: the kit's
link rule leaves it alone, and a page's own skip link under that rule came out lime on lime (#84).

Type roles: `.ij-display`, `.ij-headline`, `.ij-title`, `.ij-lede`, `.ij-small`, `.ij-numeral`,
`.ij-wordmark`. Layout: `.ij-container`, `.ij-section`, `.ij-section--band` (a section on the card
colour), `.ij-measure`, `.ij-stack`. Eight hooks, listed with their defaults in [`hooks.json`](hooks.json) and in `dist/hooks.json`, which a check for counterfeit tokens can read (#80): `--ij-phone-width`, `--ij-tv-width`, `--ij-watch-width` and `--ij-window-width`; `--ij-scene-height`, a photo band's height; `--ij-stage-height`, the first screen's when it has a scene; `--ij-display-weight`, for a face
whose regular weight reads too light (the kit never synthesises bold, since a face like Young Serif has
only one); and `--ij-wordmark-em`, the closing wordmark's width in em. The wordmark grows to the scale's
size but never past its column, which a long name or a wide face would otherwise run over: set it to
about 5.2 for "WODrounds" in JetBrains Mono. The default, 4, suits a name of six or seven letters in a
proportional face.

**A site that is dark whatever the visitor's setting** gives its identity `"scheme": "dark"`, and the
sheet holds every colour in dark mode. Use the `.white` store fragments, and the kit does the rest: the
phone takes an edge from `--ij-color-border-default`, so it doesn't vanish into the ground, and a drawing's
ink follows `--ij-color-text-primary` to light. The [WODrounds example](https://jarllyng.github.io/iamjarl-design/kit/wodrounds.html)
runs the kit that way, tested for a visitor in light and in dark mode.

`.ij-numeral` sets tabular figures, so a running time doesn't shift as its digits change.

**The phone frame is drawn, never Apple's.** Apple's licence for its Design Resources forbids using
them as website content or redistributing them, so no bezel ships from here. `.ij-phone` is a generic
phone drawn in CSS until your drawn frame lands: put the SVG in `<img class="ij-phone__frame">` and
add `.ij-phone--drawn`. Apple's marketing rules also say a drawn device must not carry details unique
to its products, so the drawing has no island and no side buttons.

**An Apple TV or a Watch is framed the same way:** `.ij-tv` (a 16:9 screen on a short foot,
560 px by default) and `.ij-watch` (a 416:496 screen between two plain straps, 170 px), both black
with the border colour's edge and no crown or button. In a `.ij-traits` grid, give the TV's trait
`.ij-trait--wide` so it spans two columns on a wide screen:

```html
<div class="ij-trait ij-trait--wide">
  <div class="ij-tv" style="--ij-tv-width: 420px"><div class="ij-tv__screen"><img src="tv.jpg" alt="…" loading="lazy"></div></div>
  <h3 class="ij-title">Readable across the room</h3><p>…</p>
</div>
```

Or show the screen frameless, as a piece in a `.ij-card`.

**A waveform from real audio** (#91): `kit/wave.js`, published as `dist/kit/wave.js` with SRI, is two
pure functions you run at build time, like `loosePath`. `peaksOf(samples, buckets)` takes a sample's
raw values and gives the loudest in each of `buckets` runs, from 0 to 1; `wavePath(peaks, box)` turns
them into SVG path data, a closed outline mirrored about the middle (or `{ shape: 'bars' }`, one stroke
per peak). Put the path in `<svg class="ij-wave">`: the kit fills it with your accent and edges it in
your text colour, so a light accent such as lime still reads on a light page. Nothing ships to the
browser, and the line is clean, because a waveform is a measurement.

```js
import { peaksOf, wavePath } from '@iamjarl/design-tokens/kit/wave.js';
const d = wavePath(peaksOf(samples, 240), { width: 960, height: 120 });
// <svg class="ij-wave" viewBox="0 0 960 120" role="img" aria-label="…"><path d="${d}"/></svg>
```

**Before and after** (#96): `.ij-compare` puts the same picture twice, side by side when there's
room and stacked on a phone, each a `figure.ij-compare__item` with its size in the caption as a
`.ij-num`, which now sets a figure in the numeral face anywhere on the page, not only in a table. Use the same photo, the original and the app's result, so the size is the only difference a
visitor is asked to look for. A `figcaption` straight in `.ij-compare` spans both. `.ij-chips` is a
list of `li.ij-chip`, short facts in the numeral face, tabular, never broken, such as
`4.2 MB → 0.9 MB <mark>−79%</mark>`. Label example numbers as examples.

```html
<div class="ij-compare">
  <figure class="ij-compare__item"><img src="…" alt="…" width="1200" height="800" loading="lazy">
    <figcaption><span>Original</span><span class="ij-num">4.2 MB</span></figcaption></figure>
  <figure class="ij-compare__item"><img src="…" alt="…" width="1200" height="800" loading="lazy">
    <figcaption><span>After</span><span class="ij-num"><mark>0.9 MB</mark></span></figcaption></figure>
  <figcaption>An example. The result depends on the photo.</figcaption>
</div>
<ul class="ij-chips"><li class="ij-chip">4.2 MB → 0.9 MB <mark>−79%</mark></li></ul>
```

**The app's data as the picture** (#91): `.ij-data` is a table of figures, names in the body face and
numbers (`.ij-num`) in the numeral face with tabular figures, ruled in the border colour. `<mark>` or
`.ij-highlight` puts the accent behind on-accent text, the way TonVault uses its lime: never as text on
a light ground. `.ij-label` sets a short label in the display face's capitals, the way a manual numbers
its sections. `.ij-numeral` never breaks across lines.

**A Mac window needs no frame** (#83): a Mac capture carries its own window chrome. `.ij-window`
clips the capture to the window's own corners, at 2% of its width, a hair over macOS's own, so a video
whose corners are masked to black never shows black against your ground, and a still's transparent
corners match. It adds your border colour's edge and a soft shadow. `--ij-window-width` sets its width,
900px by default, a capture's width in points. A screen recording in it is a `video.ij-loop`, as in a
phone. For "the window that stays", give the tour `.ij-tour--window` and put windows where the phones go:
the window takes the wider column and holds still while the texts pass.

**A `<picture>` works wherever the kit sizes an image** (#99): in `.ij-window`, `.ij-phone__screen`,
`.ij-tv__screen`, `.ij-watch__screen`, `.ij-card__piece` and `.ij-compare__item`, so you can serve
AVIF and WebP with a PNG or JPEG fallback. Keep the `<img>`'s `width` and `height`; the kit treats the
`<picture>` as if it weren't there and sizes the `<img>` inside it.

```html
<div class="ij-window">
  <video class="ij-loop" muted playsinline loop preload="none" width="1260" height="896"
    poster="hero-poster-1260.png" aria-label="…"><source src="hero-loop-1260.mp4" type="video/mp4"></video>
</div>
```

**A photo scene sets a site's mood, never its content** (#81). `.ij-scene` lays a photo across the page:
on its own between two sections, with nothing on it, or behind a section's words, such as the closing
wordmark and the store button. The kit turns the photo black and white, so your accent stays the only
colour, and dims it toward your ground, fading into the ground at the foot. Words on a scene keep the
photo's room above them, sit on a scrim of the ground that follows them, and all take the primary text
colour, so they read at AA over any photo: the browser tests paint a white photo under a dark site and a
black one under a light site.

```html
<!-- a band of its own -->
<div class="ij-scene" aria-hidden="true">
  <img class="ij-scene__photo" src="gym-960.jpg" srcset="gym-960.jpg 960w, gym-1920.jpg 1920w" sizes="100vw"
    width="1920" height="1280" alt="" loading="lazy" decoding="async" style="object-position: 50% 35%">
</div>

<!-- behind the closing -->
<section class="ij-scene" aria-label="Download WODrounds">
  <img class="ij-scene__photo" src="…" alt="" loading="lazy" decoding="async">
  <div class="ij-container ij-closing">…the wordmark and the store fragment…</div>
</section>
```

For below the first screen, whose own scene is `.ij-stage` (next); at most two on a page; loaded lazily;
and nothing moves. The photos are your site's, not this repo's. A photo of people is a cropped body shot with no face
and no brand, under a licence that allows commercial use. Set `object-position` to keep the subject in
frame.

**A scene can carry the site's one magenta line** (#90): Walkful's walked path, Wean's waterline. The
line is drawn on the photo by hand and ships as an SVG the size of the photo in `dist/scenes/<app>/`,
generated from `kit/scenes.js`. Inline it after the photo: with `preserveAspectRatio="xMidYMid slice"` it
crops exactly as the photo does under `object-fit: cover`, so it stays on the path at any width. It sits
above the scene's dimming, so it stays vivid on the quiet picture. Keep the photo's `object-position` at
its centre when it has a line. `.ij-scene__photo--mirrored` shows a photo mirrored, where the brief needs
the line to run the other way. Wean's waterline must fall from left to right, and its photo's rises.

```html
<div class="ij-scene" aria-hidden="true">
  <img class="ij-scene__photo ij-scene__photo--mirrored" src="tidal-flats-1280.jpg" srcset="…" sizes="100vw"
    width="1600" height="1067" alt="" loading="lazy" decoding="async">
  <!-- dist/scenes/wean-nicotine/tidal-flats.svg -->
  <svg class="ij-scene__line" viewBox="0 0 1600 1067" preserveAspectRatio="xMidYMid slice" aria-hidden="true">…</svg>
</div>
```

**A scene on the first screen** (#147). `.ij-stage` on the hero puts one scene of your site's own behind
the words: a photo in colour, graded to your ground, and, when your app's job is something that moves, a
live layer over it. The kit supplies the ground, the scrim, the order on a phone, the button and the
signals. The photo and the drawing are your site's.

```html
<section class="ij-hero ij-stage" id="hero">
  <div class="ij-stage__scene" aria-hidden="true">
    <img class="ij-stage__still" src="club-1200.jpg" srcset="club-800.jpg 800w, club-1600.jpg 1600w" sizes="100vw"
      width="1600" height="1067" alt="" fetchpriority="high">
    <canvas class="ij-stage__live"></canvas>
  </div>
  <div class="ij-container">
    <div class="ij-hero__text">…the h1, the line, the store fragment…</div>
    <div class="ij-stage__controls">
      <p>What is moving, in a few words.</p>
      <button class="ij-button ij-stage__toggle" type="button" hidden
        data-stop="Stop the visuals" data-play="Play the visuals">Stop the visuals</button>
    </div>
  </div>
</section>
<script type="module"
  src="https://cdn.jsdelivr.net/gh/jarllyng/iamjarl-design@v1.46.0/dist/kit/stage.js"
  integrity="<from sri.json>" crossorigin="anonymous"></script>
```

Your canvas listens first, then says it is ready:

```js
stage.addEventListener('ij-stage-start', () => { /* start drawing */ });
stage.addEventListener('ij-stage-stop', () => { /* stop, and silence any sound */ });
canvas.dataset.ready = '';   // remove it again if the context is lost, and the still comes back
```

- **It runs** only on screen, in a visible tab and until the visitor stops it. A muted
  `<video class="ij-stage__live" muted loop playsinline preload="none">` works too, and needs no script of yours.
- **The still is the whole scene** without JavaScript, when the canvas never says it is ready, and under
  reduce motion, where the button offers to play instead.
- **The button is required.** The scene starts by itself, so it needs a way to stop (WCAG 2.2.2). Without
  `.ij-stage__toggle` the module leaves the still and says so in the console. Never flash more than three
  times a second (WCAG 2.3.1).
- **The words** are at AA over any picture: the browser tests paint the scene all white under a dark site and
  all black under a light one. Past the words the scene is shown as it is.
- **More layers**, such as the photo's foreground again in front of the light, go in `.ij-stage__scene`; each
  fills it. [Echolume's example](kit/echolume.html) does that.
- **A photo and nothing moving:** leave out the live layer, the button and the module.

**Two things move further down, from `dist/kit/kit.js`.** One small module of the system's own (3 KB, no
dependencies), loaded after the page; nothing waits for it:

```html
<script type="module"
  src="https://cdn.jsdelivr.net/gh/jarllyng/iamjarl-design@v1.46.0/dist/kit/kit.js"
  integrity="<from sri.json>" crossorigin="anonymous"></script>
```

- **A screen recording in the phone** plays while it is on screen and pauses when it is not. Give it
  no `autoplay`, so that without the module, and under reduce motion, it shows its poster:

  ```html
  <div class="ij-phone__screen">
    <video class="ij-loop" muted loop playsinline preload="none"
      poster="today-poster.jpg" width="1206" height="2622" aria-label="Walkful's Today screen">
      <source src="today.mp4" type="video/mp4">
    </video>
  </div>
  ```

  Encode it at the size it is shown, around 300 to 600 KB, and keep it to the hero: a poster loads
  with the page wherever the video is.
- **The phone that stays.** On a wide screen with motion allowed, `.ij-tour` becomes one phone that
  holds still while the feature texts scroll past, and its screen crossfades to the one whose text is
  in the middle. The texts are never dimmed. On a phone, under reduce motion, or without the module,
  the screens sit in a row.

Beyond these and the first screen's scene nothing animates, and nothing animates in. There is no motion library: the crossfade is CSS
with the motion tokens, and the module only decides when.

**Drawings, and a data line in their hand** (#75). A site's drawings (It's mono's, today) ship as SVG in
`dist/drawings/<app>/`, generated from their descriptions in `kit/drawings/`. Inline each one in the
page, since a CSS variable can't reach into an `<img>`: the magenta takes `--ij-color-accent` and the
ink `--ij-color-text-primary`, and `kit.css` keeps the strokes' width on screen at any size. For a
line drawn from data, such as a taper staircase, run `kit/loose.js` at build time and give the
path `.ij-loose`, so it reads as one of the drawings and not as a chart:

```js
import { loosePath, stairsPoints } from '@iamjarl/design-tokens/kit/loose.js';
// values: the allowance week by week, from the app's own maths
const d = loosePath(stairsPoints(values, { x: 16, y: 14, width: 608, height: 176, max: values[0] }), { seed: 7 });
// <svg class="ij-staircase" viewBox="0 0 640 210" role="img" aria-labelledby="stairs-text">
//   <path class="ij-loose" d="${d}"/></svg>, and the values as text in the page
```

The same points and seed give the same path, so the page builds the same every time.

**No Made by Human badge and no AI-authorship wording on an app site.** The badge belongs in your
README. If your drawings were made with AI, say so in one plain line in the footer's fineprint,
`<span slot="fineprint">Illustrations drawn with AI, finished by hand.</span>`, and nowhere else
(design.md, *Marketing pages*).

**Load the first screen at once and everything else lazily.** The hero's image takes
`fetchpriority="high"`; every image below it `loading="lazy"`. The browser tests hold both demos to
it, and to every text reading at AA on whatever it sits on.

## Site identity: `dist/identity/<app>.css`

Your site's own ground, text, accent and display face, declared for your app in
[`apps.json`](apps.json) under `identity` (#65), and listed live on the
[docs page](https://jarllyng.github.io/iamjarl-design/#identities). It replaces the family accent of 1.12 to
1.21: every app's accent and face were copied over unchanged, so loading the new sheet changes
nothing on a site that did not ask for a new identity. If your app has no file in
[`dist/identity/`](dist/identity), it has no identity of its own and renders with the tokens.

```html
<!-- tokens.css first, from the SRI block above, then the identity sheet -->
<link rel="stylesheet"
  href="https://cdn.jsdelivr.net/gh/jarllyng/iamjarl-design@v1.46.0/dist/identity/<app>.css"
  integrity="<from sri.json, see below>"
  crossorigin="anonymous">
```

**The hash is in `sri.json`, at the same version as the tag.** Every sheet has an entry. This prints
yours:

```bash
curl -s https://cdn.jsdelivr.net/gh/jarllyng/iamjarl-design@v1.46.0/dist/sri.json | grep 'identity/<app>.css'
```

Each sheet carries the version in its header, so its hash changes every release. Move the tag and
the hash together, as with `tokens.css`.

**What the sheet sets.** Only what your identity declares, plus what follows from it:

| Variable | For |
| --- | --- |
| `--ij-color-bg-app`, `--ij-color-bg-card`, `--ij-color-text-primary` | Your ground, your cards and your text, if your identity has its own. The tokens' names, so everything built on them, `<ij-nav>` and `<ij-footer>` included, follows |
| `--ij-color-text-secondary`, `--ij-color-text-tertiary` | Mixed from your text toward your ground, so they keep its warmth or coolness. Both clear AA |
| `--ij-color-accent` | Strokes, fills, the one line in a drawing. It may be too light to read as text: Walkful's magenta is 2.7:1 on its sand |
| `--ij-color-on-accent` | Text on an accent fill: black or white, whichever reads, at AA at least |
| `--ij-color-accent-text` | Links, small highlights, focus rings: at least 4.5:1 on your ground and your cards |
| `--ij-color-accent-family` | The 1.12 to 1.21 name, now the same as `--ij-color-accent-text`. A site that uses it keeps working |
| `--ij-font-display` | Your display face's stack |
| `--ij-font-display-axes` | The face's variation settings, if it has any: Fraunces is soft only at `'SOFT' 100`. Put `font-variation-settings: var(--ij-font-display-axes, normal)` beside your `font-family`; the kit and `<ij-nav>` already do |
| `--ij-font-numeral`, `--ij-font-numeral-axes` | Set when your identity has `"numerals"` (Anvil): the face `.ij-numeral` and the figures in a `.ij-data` table use, so the numbers can have a face of their own. Load that face's sheet too |
| `--ij-panel-border` | Set when your identity says `"panels": "bordered"` (It's mono): a thin line in your border colour, which the kit draws around its cards, traits and reviews, as in a hardware manual. Absent, the cards are flat |

Translucent: `color-mix(in srgb, var(--ij-color-accent) 15%, transparent)`, or the
`--ij-color-accent-rgb` triplet the sheet also sets.

**A site with one mode is held in it.** If your identity says `"scheme": "light"` (Walkful) or
`"dark"`, the sheet sets `color-scheme` and holds every colour in that mode, whatever the visitor's
setting. Nothing to add to the page. A site that follows the visitor gets both modes, switched under
`prefers-color-scheme` as in `tokens.css`. A site without a `scheme` that is nevertheless always dark
needs `class="dark"` on `<html>`, or a visitor in light mode gets the light accent on a dark page.
Giving it `"scheme": "dark"` makes the class unnecessary.

**The display face comes from here too.** The sheet sets `--ij-font-display` to the face's stack; load the face itself from the same tag:

```html
<link rel="stylesheet"
  href="https://cdn.jsdelivr.net/gh/jarllyng/iamjarl-design@v1.46.0/dist/fonts/<face>.css"
  integrity="<from sri.json>" crossorigin="anonymous">
```

`<face>` is the one your identity names (the docs page lists them): `jetbrains-mono`, `outfit`, `instrument-sans`, `fraunces` or `bricolage-grotesque`. With a build step, `import '@iamjarl/design-tokens/fonts/outfit.css'` serves it from your own origin instead. Then put it where your voice belongs: `h1, h2, h3 { font-family: var(--ij-font-display); }`. Never from Google Fonts; design.md says why.

**Not listed in `sri.json`: the footer fragments.** You copy them into your own HTML at build time,
and the browser never fetches them as a resource, so an `integrity` attribute has nothing to check.

---

## App icons: `dist/icons/<app>.icon`

Each app's icon, as an Icon Composer document for Xcode 27 (#124).
- **Built from:** a motif in [`icons/`](icons) and its family in `tokens.json`.
- **The spec:** the line, the box, the layers and the appearances are in [`design.md`](design.md#app-icons).
- **What's included:** default, dark, clear and tinted, on iPhone and Mac, and on the watch for an app that has one.
- **One drawing for TrimrPix:** the iPhone and Mac apps share it, each in its own family's colours.

**Take it from the release your app pins,** as the app's `AppIcon`:

```bash
SRC=$(mktemp -d)
curl -sfL https://github.com/JarlLyng/iamjarl-design/archive/refs/tags/v1.46.0.tar.gz | tar -xz --strip-components=1 -C "$SRC"
rm -rf "<App>/AppIcon.icon" && cp -R "$SRC/dist/icons/<app>.icon" "<App>/AppIcon.icon"
```

Then, in Xcode:
1. Add `AppIcon.icon` to the app's target, and to the watch app's target if it has one.
2. Set the target's App Icon to `AppIcon`.
3. Delete the old `AppIcon.appiconset` from the asset catalog, so there is one icon.

tvOS keeps its own `.brandassets`: Icon Composer doesn't make tvOS icons.

**Open it in Icon Composer to look, not to change.** A change belongs in `icons/` here. Otherwise the next release won't keep it, and the icons drift apart again.

### A Chrome extension: `dist/icons/<app>/`

Chrome draws an icon file as it is, so a Chrome extension gets finished files instead of an `.icon` (#142). They are lime on black, with the corners drawn in.

| File | For |
|---|---|
| `icon-16.png`, `icon-32.png`, `icon-48.png` | the manifest's `icons` and `action.default_icon` |
| `icon-64.png` | larger screens |
| `icon-128.png` | the manifest's 128 and the Chrome Web Store: the art in the middle 96, transparent padding round it |
| `apple-touch-icon.png` | the extension's site, `<link rel="apple-touch-icon">`: 180, square and opaque |
| `icon.svg`, `icon-512.png` | READMEs, the site and share images |

Copy them from the tag, as the app icons above:

```bash
cp "$SRC"/dist/icons/<app>/icon-{16,32,48,128}.png <extension>/icons/
```

The PNGs are drawn by the build itself, from the motif, and `npm test` draws them again and compares them pixel for pixel.

## Token reference & naming

The **[live viewer](https://jarllyng.github.io/iamjarl-design/)** and [`tokens.json`](tokens.json) are the canonical, always-current list of every token. The rules below let you derive a CSS variable or Swift accessor name without looking it up.

### CSS variable naming
Every variable is prefixed `--ij-` and the token path is lower-kebab-cased:

| Token (in `tokens.json`) | CSS variable |
| --- | --- |
| `spacing.md` | `--ij-spacing-md` |
| `radius.lg` | `--ij-radius-lg` |
| `colors.modes.*.primary` | `--ij-color-primary` |
| `colors.modes.*.onPrimary` | `--ij-color-on-primary` |
| `colors.modes.*.primaryHover` | `--ij-color-primary-hover` |
| `colors.modes.*.text.secondary` | `--ij-color-text-secondary` |
| `colors.modes.*.text.disabled` | `--ij-color-text-disabled` |
| `colors.modes.*.background.card` | `--ij-color-bg-card` ⚠️ `background` → `bg` |
| `colors.modes.*.state.error` | `--ij-color-state-error` (text-safe; AA on `background.app`) |
| `colors.shared.error` | `--ij-color-error` (fill; pair with `--ij-color-on-error`) |
| `colors.modes.*.gradients.primary` | `--ij-gradient-primary` ⚠️ not `--ij-color-gradients-*` |
| `shadows.md` | `--ij-shadow-md` |
| `motion.duration.normal` | `--ij-duration-normal` |
| `motion.easing.standard` | `--ij-easing-standard` |
| `breakpoints.md` | `--ij-breakpoint-md` |
| `focus.width` | `--ij-focus-width` |
| `zIndex.modal` | `--ij-z-modal` |
| `opacity.disabled` | `--ij-opacity-disabled` |

Rule: `--ij-` + group + kebab(key). Two non-obvious mappings: **`background` → `bg`**, and **gradients get their own `--ij-gradient-*` namespace** rather than being flattened under `--ij-color-`. Mode colors (`primary`, `text.*`, `background.*`, `surface.*`, `border.*`, `state.*`) switch automatically via `prefers-color-scheme`, or manually with a `.light` / `.dark` class on a parent.

### Gradients and tints
- `--ij-gradient-primary` / `--ij-gradient-brand` are mode-aware CSS gradient values. Web only: they have no SwiftUI equivalent.
- For a tint, glow or translucent border, use `color-mix()` against an existing token rather than a hardcoded `rgba()`:
  ```css
  background: color-mix(in srgb, var(--ij-color-primary) 30%, transparent);
  ```
- `--ij-color-primary-rgb` is **deprecated** since 1.6.0 (removal in 2.0.0). It only covered `primary`; `color-mix()` works on every color token.

### State colors: fill vs. text
- `--ij-color-{success,warning,error}` are **fills**: use them as backgrounds, paired with `--ij-color-on-*`.
- `--ij-color-state-{success,warning,error}` are **text/foreground** colors, tuned per mode to meet WCAG AA on `--ij-color-bg-app`. Never use a raw fill color as text.

### Swift accessors
Mode-aware colours resolve by themselves through `DesignTokens.Palette`: `.primary`, `.Text.disabled`, `.State.error`. The older `DesignTokens.Common.primary(scheme)` form, which takes the `ColorScheme`, still works. Text: `.ijFont(.base)` and `.ijNumeral(.lg)`. Non-color scales are static: `DesignTokens.Spacing.md`, `.Radius.lg`, `.ZIndex.modal`, `.Opacity.disabled`. See [AGENTS.md](AGENTS.md) for the full accessor list.

---

## Upgrading

When updating to a new version, check **[MIGRATION.md](MIGRATION.md)** for breaking changes and step-by-step instructions.

| From → To | Breaking? | Affects |
| --- | --- | --- |
| 1.2.x → any later 1.x | No | All additive: no CSS variable renamed or removed. One caveat: don't adopt `--ij-color-primary-rgb`, deprecated in 1.6.0 in favour of `color-mix()`. MIGRATION.md has a row for every release |
| 1.1.x → 1.2.0 | No | Nothing in the tokens. Repo maintenance only: Node floor raised to 22, version-coherence checks, CI fixes |
| 1.0.x → 1.1.0 | No | SwiftUI only: macOS deployment floor lowered 13 → 11. No token values changed |
| 0.5.x → 1.0.0 | Yes | `typography.lineHeights` keys renamed (`tight/normal/relaxed/…` → `xs/sm/base/lg/xl/xxl`). Otherwise additive: state-text colors, primary hover/pressed/subtle, disabled tokens, z-index, opacity |
| 0.4.x → 0.5.0 | No | Additive only (Chrome extension support, popup breakpoint, shadow CSS) |
| 0.3.x → 0.4.0 | Yes | Error color (visual) + npm package now ESM |
| 0.2.x → 0.3.0 | Yes | CSS variables now prefixed with `--ij-` |
| 0.1.x → 0.2.0 | No | Additive only (new shadow/motion/breakpoint/focus tokens) |

For SwiftUI: **File → Packages → Update to Latest Package Versions**.
For npm: change the tag in `package.json` (`github:jarllyng/iamjarl-design#vX.Y.Z`) and run `npm install`.
`npm update` doesn't move a tag pin.
For a static site with a copy: `node scripts/iamjarl-vendor.mjs vX.Y.Z --root <dir>`.

---

## Working with an AI assistant

[AGENTS.md](AGENTS.md) holds the rules for any assistant, whichever tool it is, working in this repo
or in a project that uses it: the tokens, the non-negotiables and how to install. Point yours at it,
together with `design.md` and `tokens.json`.

---

## Update workflow (when changing the design system)

### 1) Make the change
- [ ] Update `tokens.json` (preferred) or `design.md` (rules)
- [ ] Bump `meta.version` in `tokens.json` per [SemVer](https://semver.org/), as [CONTRIBUTING.md](CONTRIBUTING.md) explains (patch = value tweak, minor = new token, major = rename/removal). Keep it in sync with `package.json`.
- [ ] Set `meta.updated` in `tokens.json` to the release's date, the same as its CHANGELOG heading. A test checks it.

### 2) Verify locally
```bash
node scripts/validate.js   # check structure + contrast
node scripts/build.js       # regenerate platform files
```
- [ ] `node scripts/test-browser.js` covers the docs page; `node scripts/test-browser.js --serve` serves it for looking at (it fetches `tokens.json`, so it needs http, not `file://`)

### 3) Publish
- [ ] Commit everything (including generated files in `Sources/` and `dist/`)
- [ ] Push to GitHub
- [ ] GitHub Actions will auto-regenerate and tag the version

### 4) Sync projects
- **SwiftUI**: In Xcode, update the package version (File > Packages > Update)
- **React/Expo**: Change the tag in `package.json` and run `npm install`
- Visually verify key screens in light + dark mode

---

## Building locally

```bash
# Validate tokens.json
node scripts/validate.js

# Generate platform files
node scripts/build.js
```

No dependencies: the scripts use only Node.js built-ins.

---

## Hosting

This repo is hosted on GitHub Pages, from `main`:

```
https://jarllyng.github.io/iamjarl-design/
```

The page renders `tokens.json` and `apps.json` at the commit it is served from, so it is never behind a release. It also cannot quietly stop covering one: a browser test walks every token in `tokens.json` and fails if the page does not show it, and checks that every CSS variable and Swift name it prints exists. The previous page stopped at v1.0.0's tokens for seventeen releases, while still showing the current version number.
