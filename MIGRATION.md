# Migration Guide

Step-by-step instructions for updating consumer projects between versions.

---

## v1.21 → v1.22: per-app site identity (#65)

### What changed
Until 1.21.0 a site took its accent and display face from its **family**, the category it sits in
within `apps.json`. Now each app declares its own **identity**: ground, text, accent, a text-safe
accent and the display face. The family layer is gone.

**Nothing breaks, and for twelve of the thirteen sites nothing changes.**
- Every family's accent and face were copied onto its apps, so their identity sheets carry the same
  values as before.
- The sheets still set `--ij-color-accent-family`, now as the text-safe accent, with the same value
  for every site that kept its family's.
- `<ij-nav>` and `<ij-footer>` read the new names first and fall back to the old ones. A new
  component under an old sheet, or an old one under a new sheet, renders as before.
- A site pinned to an older tag keeps its files; jsDelivr's pinned tags never change.

**Walkful is the exception.** Its identity is new: light only, a sand ground, charcoal text and the
icons' magenta. Its 1.22 sheet turns the site light whatever the visitor's setting.

### Who needs to migrate
- ✅ **Every site except Walkful:** bump the identity sheet with the rest, tag and hash together.
  Nothing renders differently.
- ⚠️ **Walkful:** take the new identity sheet *with* the redesign (walkful#200), not before. Until
  then, stay on 1.21's sheet, or the current dark page gets a sand ground.
- ⚠️ **Anything that reads `apps.json` itself** and looked at `categories.<id>.accent` or `.display`:
  they are gone. Read `apps.<app>.identity` instead. Nothing in the portfolio did, as far as this repo
  knows.

### New capabilities worth adopting
- **`--ij-color-accent-text`** for links and small highlights, and **`--ij-color-accent`** for
  strokes and fills. `--ij-color-accent-family` keeps working; it is the same as the first.
- **`--ij-color-on-accent`** for text on an accent fill, in place of `onPrimary`. It is right for an
  accent of any lightness.
- **A one-mode site** can say so in its identity (`"scheme": "dark"`), and the sheet holds it in that
  mode. Echolume could then drop its `class="dark"`.

---

## v1.7.0 → any later 1.x

Coming from 1.2.x? Read [the section below](#v12x--v170) first — it covers 1.3.0 to 1.7.0 — then this one.

### What changed
**Nothing broke.** No CSS custom property was renamed or removed between v1.7.0 and today; the `diff` recipe in the section below confirms it for any pair of tags. Package exports have only been added (`./sri.json`, `./identity/*`, `./patterns/*`).

This table gets a row for every release, including the ones where the answer is "nothing". A consumer several releases behind should be able to read one table rather than a changelog. `validate.js` fails a release that does not add its row.

| Release | Added | Anything to do? |
|---|---|---|
| **1.7.1** | Documentation only — the previous gap in this file | No |
| **1.8.0** | `dist/sri.json` and paste-ready `integrity` tags in the README | Only if you pin with SRI — see below |
| **1.8.1** | Documentation: installing from npm versus loading from the CDN | No |
| **1.9.0** | Footer top-up now picks the least-connected app; selection no longer depends on the order of `apps.json` | If you inline a footer fragment, re-pull `dist/footers/<app>.html` — every fragment changed. The old one is still valid markup |
| **1.9.1** | Patternaut in the registry | If you inline a fragment for a music app, re-pull it |
| **1.9.2** | Every gradient carries its text-safety verdict in the CSS | Check that no text sits on a gradient — only `dark.gradient.primary` with black clears AA |
| **1.10.0** | The identity layer: `accent` in `apps.json`, per-app sheets | No — it shipped empty |
| **1.11.0** | Approved display faces; per-app sheets move from `dist/accents/` to `dist/identity/` | No — the old path never held a file |
| **1.11.1** | [`patterns/photographic-hero.md`](patterns/photographic-hero.md) | No |
| **1.12.0** | Four families declare an accent, as `--ij-color-accent-family` in `dist/identity/<app>.css`. `ij-footer.js` drops from 16.5 to 14.2 KB, rendering the same links | No — the accent is opt-in, one `<link>` |
| **1.12.1** | Version pins in the README are generated; this table is enforced | No |
| **1.13.0** | `--ij-footer-links-justify` aligns the footer's link rows | Only if your footer is centred or right-aligned — set it alongside `text-align` |
| **1.13.1** | `sri.json` lists every identity sheet; the README documents adopting one | If you pin an identity sheet with `integrity`, take the hash from `sri.json` from now on |
| **1.14.0** | `<ij-nav>`, the shared site navigation, as `dist/components/ij-nav.js` | No — opt in. Echolume and TonVault pilot it first |
| **1.15.0** | Swift: `DesignTokens.Palette` (colours that adapt by themselves), `.ijFont` (Dynamic Type), `.ijNumeral` and the numeral scale (also `--ij-font-size-numeral-*` on the web) | No — the old API stays. Worth adopting: an app's own adaptive-colour wrapper and Dynamic Type bridge can go, and a fixed `.font(.system(size:))` can become `.ijFont`. `uiFontName`/`monoFontName` are deprecated — nothing used them |
| **1.16.0** | Every family's display face, emitted as `--ij-font-display` in its identity sheet (#50) | Nothing, if you do nothing: no site's text changes. **One exception:** with `<ij-nav>` and an identity sheet moved to 1.16.0, the wordmark takes the family face — self-host it first, or a mono family's wordmark falls back to `ui-monospace` |
| **1.17.0** | The three display faces ship as `dist/fonts/<face>.css` + `fonts/*.woff2`. `<ij-nav>`'s `cta-after` fixed | If you self-host a face or load it from Google Fonts, you can load it from here instead. If you use `cta-after`, bump: before this, the nav's CTA could stay hidden for a visitor who landed mid-page |
| **1.17.1** | `--ij-font-mono` and `--ij-font-ui` get real fallback stacks. The docs page is rebuilt | **If you use `var(--ij-font-mono)`, bump.** It was `ui-monospace` alone, which Chrome draws as serif: mono text has been Times there |
| **1.18.0** | Two decisions written down: SF Symbols in native apps and Phosphor on the web; family accents on the sites only. `brand.icons.nativeLibrary` | **Native apps on Phosphor** (Anvil, TrimrPix, TonVault) move to SF Symbols; each has an issue. Nothing changes on the web |
| **1.18.1** | `<ij-footer>` renders no group for your own links when there are none | Only for a footer without `slot="links"` (It's mono): the empty label and its gap go. `links-label=""` is no longer needed for that |
| **1.19.0** | `<ij-footer>` hover and focus ring follow the family accent, with primary as the fallback. Echolume is registered as a consumer | Nothing. A site with an identity sheet sees its accent on footer hover instead of the primary; without one, nothing changes. If your CSS has a global `a { color }`, scope it to `a:where(:not([slot]))` (README) |
| **1.20.0** | `<ij-store-cta>` and the store fragments: badge, campaign link, `store-click` event and facts line from `apps.json`. Official badges ship in `badges/` | No — opt in. Replace a hand-written store link with `dist/store/<app>.<locale>.html`, and the nav's CTA with the `.nav.html` variant. The hub will file the adoption issues |
| **1.21.0** | Store fragments per placement (`midpage`, `footer`) and fixed tone (`black`, `white`), and a JSON-LD `offer.json` per app and locale. The element's hash in the README and in every release's notes. No em-dash in any generated file | No. A site that pasted a fragment by hand can swap in the file for its spot and tone, and take its JSON-LD `offers` from `offer.json` |
| **1.22.0** | Per-app site identity replaces the family layer: ground, cards, text, accent, a text-safe accent, the display face, one mode or both. Fraunces, soft, as a fourth face. The marketing scale (`--ij-mkt-*`), the marketing kit (`dist/kit/kit.css`, `dist/kit/kit.js`) | No, except Walkful: take the new identity sheet with the redesign, not before (see *v1.21 → v1.22* above). Every other sheet carries the values it had |
| **1.22.1** | `kit.css` no longer colours the links slotted into `<ij-nav>` and `<ij-footer>`, and gives a footer placed straight in the page the content width. The rule on Made by Human and AI wording on app sites is written down | No. A site that worked around either (Walkful's `site.css`) can drop the workaround when it moves to 1.22.1 |
| **1.23.0** | Wean's identity: light, a misty grey-blue, charcoal, the icons' magenta, Instrument Sans | No, except Wean: take the new identity sheet with its redesign, not before. It turns today's dark navy and lime site light, whatever the visitor's setting |
| **1.24.0** | Wean's eight drawings, coast and tide, in `dist/drawings/wean/`; the loose stroke for a data line, `dist/kit/loose.js` and `.ij-loose` | No. Wean takes them with its redesign; see the release notes |
| **1.24.1** | The kit on a dark site: the phone keeps an edge, the closing wordmark never runs past its column (`--ij-wordmark-em` for a long name or a wide face), and a dark example | No. A site whose wordmark is long or in a mono face can set `--ij-wordmark-em` |
| **1.25.0** | WODrounds' identity: dark only, near-black, the app's lime, JetBrains Mono. `.ij-tv` and `.ij-watch` frames, `.ij-trait--wide`, and the WODrounds example replacing the dark sketch | No, except WODrounds: take the new identity sheet with the redesign, not before. It turns the site dark, whatever the visitor's setting |
| **1.26.0** | `.ij-scene`: a photo across the page for a site's mood, black and white, dimmed toward the ground, with words on it held at AA over any photo. `--ij-scene-height` | No. WODrounds adds its two gym photos with it; see the release notes |
| **1.27.0** | The tour's row starts at the edge on a phone; `<ij-footer>` without JavaScript shows a fallback once; `.ij-skip`, the kit's skip link; `<ij-nav>` leaves out its own skip link when the page has one before it | No, but worth it on a kit site: bump, and put `.ij-skip` first in the body in place of your own skip link. A non-kit page with its own skip link before `<ij-nav>` now gets one stop instead of two |
| **1.28.0** | It's mono's identity (dark only, blue-black, lime, bordered panels) and eleven sampler drawings; `.ij-window` and `.ij-tour--window` for a Mac app; `.ij-reviews`; `.ij-traits--pairs`; the identity field `panels` | No, except It's mono: take the new identity sheet with the redesign, not before. It turns the site dark, whatever the visitor's setting |
| **1.29.0** | `<ij-nav>` and `<ij-footer>` print their own words in the page's language; a cross-link fragment per store language; `hooks.json` lists the hooks and identity names a check can read | No. A translated page gets its own words when it moves its nav and footer to 1.29.0; it can also take the cross-link fragment in its language |
| **1.29.1** | A stack keeps its spacing whatever its children are; `<ij-nav>`'s landmark name follows the page's language | No. A site that worked around a flush source card or set the nav's `label` for its language can drop that |
| **1.30.0** | Anvil Workout's and TonVault's identities, both light; the identity field `numerals`; `dist/kit/wave.js` (`peaksOf`, `wavePath`) and `.ij-wave`; `.ij-data`, `<mark>`/`.ij-highlight`, `.ij-label`; a numeral never breaks | No, except Anvil and TonVault: take the new identity sheet with the redesign, not before. Each turns its site light, whatever the visitor's setting |
| **1.31.0** | Wean and Walkful get photo scenes with their one magenta line (`.ij-scene__line`, `dist/scenes/<app>/`, `.ij-scene__photo--mirrored`); Wean's drawings (`dist/drawings/wean/`) are removed; statements stand without drawings | **Wean:** `dist/drawings/wean/` is gone; nothing on its pages uses it. **Walkful:** take the scenes and drop the placeholder drawings and underlines. Others: no |
| **1.32.0** | TrimrPix' identity on both its sites, light; Bricolage Grotesque, the fifth face (`dist/fonts/bricolage-grotesque.css`); `.ij-compare` for a before and after; `.ij-chips`; `.ij-num` anywhere on the page | No, except TrimrPix and TrimrPix for iOS: take the new identity sheet with the redesign, not before. Each turns its site light, whatever the visitor's setting |
| **1.32.1** | `<ij-footer>`'s labels and fineprint in the tertiary text colour instead of faded, at AA on every ground; a `<picture>` works wherever the kit sizes an image; the release warms jsDelivr; the README shows how to serve a checked copy from the site itself | No change to make, but every light site with `<ij-footer>` should bump `ij-footer.js`: its fineprint is below AA until then |
| **1.32.2** | `<ij-footer>`'s labels and fineprint fall back to the page's secondary when it maps no tertiary; a live site serves the design system from its own origin, not jsDelivr; the README says how to pin a light page's mode and which variables a hand-mapped footer reads | Nothing breaks. A site that loads from jsDelivr when the page is shown moves to a copy in the site (each has an issue). A page that maps its own palette onto the footer bumps `ij-footer.js`, or maps `--ij-color-text-tertiary` |
| **1.33.0** | Every store fragment's badge points at the site's own copy, `/assets/iamjarl-design@vX.Y.Z/badges/`, not jsDelivr; the copy recipe takes the badges | **Yes, for a site that pastes store fragments:** copy the badges its fragments name into its copy of this release, served at that path, and paste the fragments from the same release |
| **1.33.1** | TonVault's US price is $4.99 in its store fragments and JSON-LD offer | No, except TonVault: paste the new fragments and offer, with a copy of v1.33.1 and its badge, on its release day, after the App Store price has changed |
| **1.34.0** | A README store block per app and store language, `dist/store/<app>.<locale>.readme.md`: the official badge in both tones, the link with `ct=github`, the facts line and the site. The README documents the hero and the developer badge row next to it | No for sites. Each app repo pastes its block from v1.34.0 under its README issue |
| **1.35.0** | `dist/vendor.mjs`: one command to take a release into a static site from its own origin, pasting the generated pieces again, with `--check` for CI | No. A static site may swap its own copy script for it |
| **1.35.1** | WODrounds needs iOS 17 or later in its store fragments and README blocks | No, except WODrounds: paste its fragments and README block from v1.35.1 once its 1.10 is live |
| **1.35.2** | It's mono, yo!'s US price is $1.99 in its store fragments, README block and JSON-LD offer | No, except It's mono: paste its fragments, offer and README block from v1.35.2, now that the App Store shows $1.99 |
| **1.35.3** | The repo's documents tidied (SECURITY, COMPONENTS, CONTRIBUTING, README); `meta.updated` kept to the release date by a test | No |
| **1.35.4** | The photographic hero pattern no longer cites a private repo, and loses its em-dashes | No |
| **1.36.0** | Edwell in the registry, in `images` with a dark identity; `store.trial` for a free download with a one-time unlock; ties in the footer's top-up spread across footers, so three footers link to Edwell | No, except Edwell (take the release on launch day), and BotLens, TrimrPix and TrimrPix for iOS for Edwell in their footer, on their next release |
| **1.37.0** | Each app's icon as an Icon Composer document in `dist/icons/`, built from a motif in `icons/` to the spec in design.md | No, except each app in its Xcode 27 pass: take its `.icon` as `AppIcon` |
| **1.38.0** | Kotlin for Jetpack Compose in `dist/kotlin/DesignTokens.kt`, which an Android app copies at a tag; built and tested in CI | No, except the Android apps: copy the file instead of hand-copied colours |
| **1.38.1** | Echolume's identity takes its icon's lime, with a dark olive for text by day | No, except Echolume: load its identity sheet from v1.38.1 and drop the teal `theme-color` |
| **1.38.2** | It's 404's and Patternaut's identities take their icons' lime, with a dark olive for text by day | No, except It's 404 and Patternaut: take their sheets from v1.38.2; It's 404 also takes `--primary` from the sheet |
| **1.39.0** | Four mode-aware categorical fills, `category.blue/teal/amber/rose`, for telling kinds of things apart | No, except Edwell: a fill per clip type in place of its neutral `clipFill` |
| **1.39.1** | It's mono, yo!'s US price is $0.99 in its store fragments, README block and JSON-LD offer | No, except It's mono: paste its fragments, offer and README block from v1.39.1, now that the App Store shows $0.99 |
| **1.40.0** | Whiskerling in the registry, with its identity and store fragments; `textSecondary`/`textTertiary`, `store.os` and `icon.own`; the footer's top-up takes turns, so four footers change | No, except Whiskerling (take its sheet, fragments and footer), and the four sites whose footer changes, on their next release |
| **1.41.0** | `surface.overlay`: an opaque surface for dialogs, sheets and menus, `#FFFFFF` / `#1C1C1E` | No, except WODrounds on Android: fill its dialog with `Palette.Surface.overlay` |
| **1.42.0** | A Chrome icon family, lime on black; BotLens' and PageLens' icons as finished PNG and SVG files in `dist/icons/<app>/` | No, except BotLens and PageLens: copy their icon files from v1.42.0 |
| **1.42.1** | `dist/vendor.mjs` pastes the footer's cross-links in the page's language; design.md's icon rule on Apple Watch and Apple TV | No, except sites with translated pages that use the copy script: take it with `--self` |
| **1.43.0** | A scene for the first screen in the marketing kit: `.ij-stage` with `dist/kit/stage.js`; also `.ij-button`, `.ij-clip` and `.ij-stills`; Echolume's identity is dark only | No, except Echolume: take the new identity sheet with its new site, not before |
| **1.43.1** | Wean Nicotine's store facts say iOS 16.4, as the App Store does | No, except Wean Nicotine: paste its store fragments from v1.43.1 |
| **1.44.0** | It's chopped, yo! in the registry, with a new status, `upcoming`, for an app whose site is up before the app is | No, except It's chopped: it can now use `<ij-footer>` |
| **1.45.0** | Google Play as a second store: both badges side by side, one facts line, an `Offer` per store, and `<ij-nav>` sends an Android visitor to Google Play. Wean Nicotine is the first | No, except Wean Nicotine: take its fragments, both badges and `<ij-nav>` from v1.45.0 |
| **1.46.0** | WODrounds on Google Play too: both badges, black, in its store fragments and README block, and a list of two Offers | No, except WODrounds: paste its fragments, nav link and README block from v1.46.0, with both badge files |

### Who needs to migrate
- ✅ **Everyone** — bump the version. Nothing you use today changes value or name.
- ⚠️ **If you pin with `integrity`**, move the tag and the hash together, in one commit, and take the hash from the README or `sri.json` *at the version you move to*. `ij-footer.js` carries the version in its header, so its hash changes with every release. A mismatched hash fails closed: for the footer that is the fallback markup, for `tokens.css` a page with no tokens at all.
- ⚠️ **If you inline a footer fragment**, re-pull it when you bump past 1.9.0 or 1.9.1. Nothing breaks if you don't; your cross-links just stay as they were.

### New capabilities worth adopting
- **`integrity` on CDN tags** (1.8.0) — the README block is generated, so the tag and the hash in it always agree.
- **Your family's accent** (1.12.0) — `dist/identity/<app>.css`, if your app's category has declared one. It gives your site a colour of its own without leaving the system; `primary` is unchanged. [design.md](design.md#family-accent-web-only) lists the families.
- **The photographic hero** (1.11.1) — if your hero is text on a flat colour and your app has a mood image.

### Action
- **SPM**: Xcode → File → Packages → Update to Latest Package Versions
- **npm**: change the tag in `package.json` (`github:jarllyng/iamjarl-design#vX.Y.Z`), then `npm install`
- **Pinned CDN URL**: change the tag in the `<link>` and `<script>`, and their `integrity`, all at once

---

## v1.2.x → v1.7.0

### What changed
**Nothing broke.** Verified across every release in the range: no CSS custom property was renamed or removed between v1.2.1 and v1.7.0. Six releases, all additive.

| Release | Added | Anything to do? |
|---|---|---|
| **1.3.0** | `container` max-widths (`--ij-container-*`), `--ij-color-primary-rgb` | No |
| **1.4.0** | `<ij-footer>` web component, `apps.json` registry | No — opt in when you want it |
| **1.5.0** | `fineprint` slot and `layout="columns"` on the footer | Only if you already use the footer |
| **1.6.0** | `gradient` family (`--ij-gradient-*`) | **One thing** — see below |
| **1.6.1** | Registry metadata only | No |
| **1.7.0** | `cross-links` slot, `dist/footers/*.html` fragments | No — opt in if your site has a build step |

### Who needs to migrate
- ✅ **Everyone** — bump the version. Nothing you use today changes value or name.
- ⚠️ **One thing to avoid adopting:** `--ij-color-primary-rgb` was added in 1.3.0 and **deprecated in 1.6.0** (removal in 2.0.0). It only ever covered `primary`, so every other colour would have needed its own triplet. Use `color-mix()` instead, which works on every colour token:
  ```css
  /* not this */   rgba(var(--ij-color-primary-rgb), 0.3)
  /* this */       color-mix(in srgb, var(--ij-color-primary) 30%, transparent)
  ```
  It is still emitted, so existing 1.3–1.5 usage keeps working — just do not reach for it in new code.

### New capabilities worth adopting
- **`--ij-container-*`** if your site hand-rolls a content max-width. Six sites had invented their own before this existed.
- **`--ij-gradient-primary` / `--ij-gradient-brand`** instead of rebuilding a gradient by hand.
- **`<ij-footer>`** if you maintain a "More from IAMJARL" list. It reads `apps.json`, so adding an app stops being an edit in every repo.
- **`dist/footers/<app>.html`** if your site has a build step. The component builds cross-links at runtime, which means crawlers that do not execute JavaScript never see them; inlining the fragment puts them in the served HTML. See the README.

### How to check a bump yourself
This guide is written after the fact because it was missing, and a consuming repo had to establish the same thing by reading the diff. If you want to verify a future bump independently, compare the emitted variable names:

```bash
diff <(curl -s https://cdn.jsdelivr.net/gh/jarllyng/iamjarl-design@v1.2.1/dist/css/tokens.css \
        | grep -o '^\s*--ij-[a-z0-9-]*' | tr -d ' ' | sort -u) \
     <(curl -s https://cdn.jsdelivr.net/gh/jarllyng/iamjarl-design@v1.7.0/dist/css/tokens.css \
        | grep -o '^\s*--ij-[a-z0-9-]*' | tr -d ' ' | sort -u)
```

Lines with `<` are names that disappeared — those are the only ones that can break a site. Anything with `>` is new and optional.

### Action
- **SPM**: Xcode → File → Packages → Update to Latest Package Versions
- **npm**: `npm update @iamjarl/design-tokens`
- **Pinned CDN URL**: change the tag in the `<link>` and `<script>` — both at once, so they cannot drift apart

---

## v1.0.x / v1.1.x → v1.2.0

### What changed
Nothing in the tokens. Every generated file is identical apart from the version stamp, so there is no visual or API change on any platform.

1. **v1.1.0** lowered the SwiftUI macOS deployment floor from 13 to 11.
2. **v1.2.0** is repo maintenance: Node floor raised from 20 (end-of-life) to 22, version-coherence validation, and the CI trigger fix that let 1.1.0 ship untagged.

### Who needs to migrate
- ✅ **Everyone** — bump the version and you're done. No code changes.
- ⚠️ **Only if you build this repo** (not if you consume it): local Node must be 22+. `nvm use` picks up the pinned 24 from `.nvmrc`.

### Action
- **SPM**: Xcode → File → Packages → Update to Latest Package Versions
- **npm**: `npm update @iamjarl/design-tokens`

> If you were pinned to `1.0.0` because `package.json` said that was the latest: it wasn't. `v1.1.0` was tagged with the version files left at `1.0.0`. That's fixed as of 1.2.0.

---

## v0.5.x → v1.0.0

### What changed
1. **`typography.lineHeights` keys renamed** (BREAKING): `tight/normal/relaxed/xxl/sm` → `xs/sm/base/lg/xl/xxl`, now paired 1:1 with `typography.sizes`. Note `sm` still exists but its value changed (18 → 20).
2. **Additive — no migration needed**: mode-aware `state.{success,warning,error}` text colors, `primaryHover`/`primaryPressed`/`primarySubtle`, `text.disabled` + `background.disabled`, the `zIndex` scale, and the `opacity` scale.

### Who needs to migrate
- ⚠️ **Any project referencing line-height tokens by name** (`lineHeights.tight`, `.relaxed`, etc.) — update to the new keys. If you only use sizes/weights, no change.
- ✅ Everything else — bump the version; all other changes are additive.

### Action
- Search your codebase for `lineHeight`/`LineHeight` references to the old keys (`tight`, `normal`, `relaxed`) and map them: `tight→xs` (16), `normal→base` (24), `relaxed→lg` (28). Pick the key that matches the font size you're pairing it with.
- **SPM**: Xcode → File → Packages → Update to Latest Package Versions
- **npm**: `npm update @iamjarl/design-tokens`

### New capabilities worth adopting
- Replace any hand-rolled hover/pressed colors with `primaryHover`/`primaryPressed`.
- Replace colored validation text using raw `error`/`success` fills with the mode-aware `state.*` tokens (the old usage failed WCAG AA).
- Replace magic z-index numbers with the `zIndex` scale.

---

## v0.3.x → v0.4.0

### What changed
1. **Error color updated**: `#FF3B30` → `#D70015` for WCAG AA compliance with white text.
2. **`package.json` is now ESM** with proper `.js` + `.d.ts` artifacts. Runtime entry moved from `.ts` to `.js`.

### Who needs to migrate
- ✅ **SwiftUI projects** — just bump the SPM version. Visual change: error red is slightly darker.
- ⚠️ **React/Expo projects** — bump version. If you imported from the `.ts` source directly (rare), switch to the package's main export.
- ✅ **CSS-only projects** — bump version, no other changes.

### Action
- **SPM**: Xcode → File → Packages → Update to Latest Package Versions
- **npm**: `npm update @iamjarl/design-tokens` (or update the `from:` version in your manifest)
- Visually verify destructive UI in light + dark mode — red is slightly deeper.

If you previously imported via:
```ts
import { colors } from '@iamjarl/design-tokens/dist/ts/tokens.ts';  // ❌ deep import
```
switch to the package main export:
```ts
import { colors } from '@iamjarl/design-tokens';  // ✅ uses exports map
```

---

## v0.2.x → v0.3.0

**Status: Breaking change for web/CSS consumers only.** SwiftUI and TypeScript imports are unaffected.

### What changed
All CSS custom properties have been prefixed with `--ij-` to prevent collisions with third-party libraries (Tailwind, UI kits, etc.).

### Who needs to migrate
- ✅ **SwiftUI projects** — no changes needed
- ⚠️ **React web projects using CSS variables** — must update all `var(--*)` references
- ✅ **React/Expo projects using TS imports** — no changes needed (TS API is unchanged)

### CSS find & replace

In your project, find and replace these patterns:

| Old | New |
| --- | --- |
| `var(--color-` | `var(--ij-color-` |
| `var(--spacing-` | `var(--ij-spacing-` |
| `var(--radius-` | `var(--ij-radius-` |
| `var(--font-` | `var(--ij-font-` |
| `var(--line-height-` | `var(--ij-line-height-` |
| `var(--shadow-` | `var(--ij-shadow-` |
| `var(--duration-` | `var(--ij-duration-` |
| `var(--easing-` | `var(--ij-easing-` |
| `var(--breakpoint-` | `var(--ij-breakpoint-` |
| `var(--focus-` | `var(--ij-focus-` |

### One-liner (macOS/Linux)

From your project root:

```bash
# Preview changes (dry run)
grep -rn "var(--" src/ --include="*.css" --include="*.scss" --include="*.tsx" --include="*.ts"

# Apply changes (creates .bak files first)
find src -type f \( -name "*.css" -o -name "*.scss" -o -name "*.tsx" -o -name "*.ts" \) \
  -exec sed -i.bak -E 's/var\(--(color|spacing|radius|font|line-height|shadow|duration|easing|breakpoint|focus)-/var(--ij-\1-/g' {} +

# Verify, then delete backups
find src -name "*.bak" -delete
```

### Example diff

```diff
.button {
-  background: var(--color-primary);
-  color: var(--color-on-primary);
-  border-radius: var(--radius-md);
-  padding: var(--spacing-md) var(--spacing-xl);
-  box-shadow: var(--shadow-md);
-  transition: transform var(--duration-fast) var(--easing-standard);
+  background: var(--ij-color-primary);
+  color: var(--ij-color-on-primary);
+  border-radius: var(--ij-radius-md);
+  padding: var(--ij-spacing-md) var(--ij-spacing-xl);
+  box-shadow: var(--ij-shadow-md);
+  transition: transform var(--ij-duration-fast) var(--ij-easing-standard);
}
```

### After migrating

1. Run your project's build / dev server
2. Visually verify key screens in light + dark mode
3. Update your project's lockfile to v0.3.0

---

## Pre-v0.2.0

Earlier versions had no breaking changes. Patch and minor bumps were color/value tweaks only — safe to update by re-running `npm update` or Xcode's "Update Package Versions".
