# Components

> **Status: shipped.** The layer this document proposed is built: three web components, each one file
> in `dist/components/` with its own integrity hash.
> - `<ij-footer>`, since 1.4.0;
> - `<ij-nav>`, since 1.14.0;
> - `<ij-store-cta>`, the store button, since 1.20.0.
>
> The app sites use them, and the README documents each one.
>
> Everything below is the reasoning written in August 2026, before and while the footer was built. It
> is kept because the decisions in it still hold. Where it describes the sites, or says what is
> proposed, it describes them as they were then.

This document proposed adding a **components** layer to a repo that shipped only design **tokens**,
and records the reasoning so the decision is reviewable rather than implied by a commit. It was
written 2026-08-12, revised 2026-08-13 after an audit of five of the marketing sites overturned one of
its premises, and revised again 2026-08-29 when the footer was built.

## Why

Every marketing site re-implements its own navigation, footer and call-to-action. That is duplicated
work and it drifts.

The intended split, decided at portfolio level:

| Layer | Shared? | Lives in |
|---|---|---|
| Tokens (colour, type, spacing) | yes, but **not yet actually adopted** | this repo |
| **Components (footer, nav, CTA)** | **yes, proposed** | **this repo** |
| Page patterns (hero, storytelling arc) | shared rules, not shared layout | outside this repo |
| Content, imagery, tone | per app | the app's own repo |

The sites should not look identical. They serve different audiences and that difference is
deliberate. They should be identical only where nothing but craft is at stake.

### Two scopes, two counts

The numbers below differ on purpose, and the two layers are not scoped the same way.

- **Tokens belong on every site, all nine.** There is no reason for a concept site to hold a
  different set of colours or spacing than an app site.
- **Components belong on the app marketing sites**, the ones that sell an app. The concept sites
  are deliberately excluded: their whole point is that they look like themselves.

Where this document says *five*, it is reporting the audit, which read five sites. That is a fact
about the evidence, not a statement of scope.

## The premise that had to be corrected

The first draft of this document claimed the sites already share tokens and differ only in
structure. **They do not share tokens.** Read against the five sites:

| Site | Token layer | `<nav>` element | Footer cross-links |
|---|---|---|---|
| WODrounds | **none**, hand-rolled CSS | yes | 7 |
| Echolume | **23 invented `--ij-*` names** | yes | 4 |
| Walkful | **none**, hand-rolled CSS | **none at all** | 6 |
| TonVault | vendored copy, **v1.0.0** | yes | inside a prose sentence |
| BotLens | vendored copy, **v0.5.0** | yes | **no cross-link section at all** |

Two sites carry vendored snapshots of `tokens.css`, three and four releases behind v1.2.1. Two use
no tokens at all. Echolume declares 23 variables **inside the `--ij-` namespace** using names this
repo does not define, so `--ij-color-bg` where the real token is `--ij-color-bg-app`, `--ij-space-md`
where it is `--ij-spacing-md`. BotLens on v0.5.0 predates the entire v1.0 layer, so it has no
`state.*` text colours, no `primaryHover` or `primaryPressed`, no disabled tokens, no z-index scale,
and still uses the pre-rename `lineHeights` keys.

This matters directly for theming. A component reading `var(--ij-color-bg-card)` resolves to
**nothing** on three of the five sites.

### Echolume is not a rename job

Six of Echolume's 23 names are not invented at all: they are **real tokens, redefined with
different values**:

| Token | Echolume | Design system (light) |
|---|---|---|
| `--ij-color-primary` | `#d0ff00` | `#A435D2` |
| `--ij-color-text-tertiary` | `rgba(255, 255, 255, …)` | `rgba(0, 0, 0, 0.55)` |
| `--ij-radius-md` | `16px` | `12px` (the system's `lg`) |
| `--ij-duration-fast` | `0.2s` | `150ms` |
| `--ij-shadow-md` | `0 8px 24px` | `0 4px 8px` |
| `--ij-radius-sm` | `8px` | `8px` (the only match) |

Two consequences. First, both files declare on `:root` at equal specificity, so which one wins is
decided by **stylesheet load order**, a bug that can look correct locally and break on a deploy
that reorders them.

Second, and larger: those overrides are **dark-mode values used as fixed constants**. `#d0ff00` is
the system's dark primary, and the text colour is white-based. Echolume is a permanently dark site.
So adopting tokens there is not a rename in passing: it is a decision about whether the site
becomes mode-aware at all. Step one has to treat Echolume as that decision, not as cleanup.

## Step zero is not a component

Get **all nine sites** onto **one pinned, current `tokens.css`** first, and clean up the counterfeit
namespace in the same pass. This is not a detour. It is a prerequisite for any component to theme
correctly, it is cheap, and it tests the exact distribution mechanism this proposal is least sure
about, a pinned CDN URL, on something with near-zero rendering risk. Once they share one token
layer through one URL, a component rides a mechanism that has already proven itself.

## Distribution: web components, from a pinned tag

Components should ship as **custom elements**, not as framework components.

The reason is the actual shape of the consuming sites. Seven of the ten are plain static HTML with
no build step (Anvil Workout, WODrounds, TrimrPix, Echolume, It's 404 yo!, Walkful, BotLens), and
three are framework-based (PageLens and Made by Human on React, Wean Nicotine; plus the
iamjarl.com hub on Nuxt). A React component cannot be used in a static HTML page. A custom element
works in every one of them, with a single script tag and no tooling.

Proposed shape, alongside the existing token outputs:

```
dist/components/          # ESM, one self-contained file per component
```

*As built:* one file per component (`ij-footer.js`, `ij-nav.js`, `ij-store-cta.js`), each with its own SRI hash, and no index. An index would make every site load every component and would tie their hashes together.

Serve it from a **pinned tag**, not GitHub Pages. Pages serves always-latest, so one bad commit would
hit every site at once. A tag URL is immutable, supports SRI, and needs no infrastructure. *Since
1.32.2 a live site goes one step further and serves a checked copy of the tag from its own origin;
the README has the recipe and `dist/vendor.mjs`.* The original example:

```html
<script type="module"
  src="https://cdn.jsdelivr.net/gh/jarllyng/iamjarl-design@vX.Y.Z/dist/components/ij-footer.js"
  integrity="…" crossorigin="anonymous"></script>
<ij-footer app="…"></ij-footer>
```

The README carries this pinned to the current release, with its hash.

## Theming: not with `tokens.shadow.css`

The first draft proposed reusing `dist/css/tokens.shadow.css`, since Shadow DOM scoping is what a
custom element needs. **That would break per-site theming.**

Custom properties inherit *through* the shadow boundary, so a component reading
`var(--ij-color-primary)` picks up the host's value for free, which is exactly what we want. But
`tokens.shadow.css` declares `:host { --ij-color-*: ... }`, and a declaration on `:host` beats an
inherited value. The component would override whatever mode the site had chosen and follow the OS
instead.

An earlier draft claimed Walkful pins light mode with a class and would therefore render dark on a
light page. **That was wrong.** Checked against all seven sites, none pins a mode: every one follows
`prefers-color-scheme`, and the only `classList` toggles are tabs and carousels. The example was
invented; the mechanism is not. `:host` beating inheritance is verified against a test page, and the
day a site does pin a mode (a manual theme switch is the likely reason), importing
`tokens.shadow.css` would silently override it.

`tokens.shadow.css` was built for the opposite need, a content script that wants isolation *from* a
hostile host page. Keep it for the Chrome extension case.

Because the hosts mostly do not define tokens yet, a component needs defaults a host can still
override. Two-tier variables do that:

```css
:host {
  /* the host wins if it has tokens, otherwise fall back to the system's own value */
  --_bg:   var(--ij-color-bg-card, rgba(0, 0, 0, 0.04));
  --_text: var(--ij-color-text-secondary, rgba(0, 0, 0, 0.70));
}
```

Plus `prefers-color-scheme` inside the shadow stylesheet, so mode still works on the three sites
with no token layer.

## Scope of the first release: the footer

Revised from "navigation first". Nav is the wrong pilot, for a sharper reason than "nav varies":
**each site's nav CTA points at a different store.** TonVault to the App Store, BotLens to the
Chrome Web Store, and Walkful has no nav element at all. The most important thing in a nav is
per-site by nature.

The footer is semantically identical on all five: tagline, own links, cross-links to the other
apps, copyright. It is also low-value and low-risk, which is the point of a pilot.

The footer has a live defect that a component fixes structurally. Counting inbound cross-links from
the five sites:

| Linked app | Inbound links |
|---|---|
| Made by Human | 5 |
| Anvil Workout, TrimrPix, Wean Nicotine, It's mono yo!, It's 404 yo! | 2 each |
| **Get to the Movie!** (not in the portfolio) | **2** |
| Walkful, WODrounds | 1 each |
| **Echolume, TonVault, BotLens, PageLens** | **0** |

Four apps get nothing, including Echolume and a live PageLens site, while a project outside the
portfolio is linked from two sites. TonVault shows the mechanism: it names Echolume in a prose
sentence **with no href**, so both ends score zero. Hand-written cross-links don't just drift: they
quietly stop being links.

That carries a design consequence. The footer's app list must come from **data in this repo**, not
from per-site markup, or the duplication has only moved house.

### The content varies, and that is the point

A component shares **structure**, not content. Layout, spacing, type, mobile collapse, focus
handling and token-driven colour are identical everywhere; the app name, the links and the CTA are
per site. That split is the normal division of labour in a component, not a complication.

It is worth being precise about why this argues *for* a component rather than against one. If every
footer showed the same links, copy-paste would very nearly do. It is because the links vary **by
rule** that they should be computed rather than written out once per site.

The rule is relevance: cross-promotion works between apps whose audiences overlap. So a site
declares only who it is:

```html
<ij-footer app="wodrounds"></ij-footer>
```

The component resolves the rest from the registry: WODrounds gets the other training apps,
TonVault gets the other audio apps. Different content, one component, nothing to maintain per site.

### `apps.json`

```jsonc
{
  "clusters": {
    "training": "Training, movement and health",
    "audio":    "Audio and music production",
    "web":      "Browser and web-page tools"
  },
  "apps": [
    {
      "id": "wodrounds",
      "name": "WODrounds",
      "url": "https://wodrounds.iamjarl.com",
      "cluster": "training",
      "listed": true,     // may appear in other footers
      "consumes": true,   // renders <ij-footer> itself
      "pinned": false     // shown regardless of cluster
    }
  ]
}
```

Three flags, each earning its place against something real in the current footers:

- **`listed`**: appears in other sites' footers. Separate from `consumes`, because a site can
  belong in the list without rendering the component, and because anything not in the registry stops
  being linked by accident. Today a project that is not part of the portfolio is linked from two
  sites while four portfolio apps are linked from none.
- **`consumes`**: renders the component. Lets the rollout go one site at a time.
- **`always`**: shown in every footer regardless of cluster, for the portfolio-wide links that are
  a statement rather than a cross-sell. (`COMPONENTS.md` proposed calling this `pinned`; the shipped
  field is `always`.)

Two edge cases the current data forces:

**Thin clusters.** The web-tools cluster has two members, so one of them would see a single sibling.
Rule: if a cluster yields fewer than three, top up from the rest of the registry, **least-connected
first**, ranked by how many footers an app's own category already reaches.

The first version of this rule said *newest first*, reasoning that new apps need exposure most.
Measured against the live sites, that was wrong in a way worth recording: the newest app was picked
for every top-up and ended up in nine footers, while the two apps in the two-member category sat at
**one inbound link each**. Ranking by category reach is the accurate version of the same intent, and
it levels the distribution: nothing below three, spread down from 2.33 to 0.87.

The ranking is computed from the registry's content alone, so two runs always agree and the committed
fragments stay reproducible.

**Since 1.40.0 the top-up takes turns** (#126). Each footer used to choose on its own, by category
reach alone. An app alone in its category then had reach 0 and went into every topped-up footer,
and the last app in a tie went into none. Edwell (#114) and then Whiskerling each pushed TrimrPix
for iOS down to two footers.
- **The turns:** footers now take turns in id order. Each tops up with the apps that have the fewest
  links so far: what their category gives them, plus every top-up handed out before.
- **The result:** every app is in at least three footers.
- **Still reproducible:** the turns go by id, never by the order of `apps.json`.

**Ordering.** Leave it to the registry, not to each site, or the footers drift again in a subtler
way. Cluster siblings first, then the top-up, then the always-links, each group sorted by id, so
re-sorting `apps.json` cannot rewrite a committed fragment.

### Attribution: the component carries it, the site does not

Every site in the portfolio links `madebyhuman.iamjarl.com` from its fine print, usually worded
**"Co-created with AI"**, and the component adds `Made by Human` as an always-link. Adopting the
component therefore produces the same destination twice under two labels, on every site: a
question nine sites would otherwise answer nine different ways.

**Decision: the site drops its own badge link, and the component carries the attribution.**

The reason is the same one behind the registry itself. A badge maintained per site is a hand-kept
link, and hand-kept links drift. That is the problem this component exists to remove. Carrying it
in `apps.json` means the wording, the destination and its position are consistent everywhere and
change in one place.

The cost is real and worth naming: the visual "Co-created with AI" badge gives way to a plain text
link in a list. If a site has a deliberate reason to keep the badge as a graphic (a launch page, a
manifesto), keep it and accept the duplicate there rather than reopening this for the whole
portfolio.

So when adopting the component, remove the `madebyhuman` link from the fine print. Everything else
in the fine print (copyright, legal disclaimers, anything specific to that product) stays.

### Graceful degradation

A component loaded from a CDN is a dependency: if the script fails, the footer disappears. Custom
elements render their own children until they upgrade, so the fallback is free:

```html
<ij-footer app="wodrounds">
  <!-- shown if the script never loads -->
  <p>© 2026 WODrounds · <a href="/privacy.html">Privacy</a></p>
</ij-footer>
```

Worst case is a plainer footer, not a missing one. Every consuming site should ship this.

### Nav

Nav is as tokenisable as the footer: wordmark, links, CTA: three slots, and the CTA pointing at a
different store per site is an argument for a prop, not against the component. An earlier draft of
this document used that difference as a reason to defer nav, which overstated it.

The real reason to start with the footer is duller: it sits below the fold, so a mistake there is
cheap, and it is the one already asked for. Nav follows once the footer has held in production on at
least two sites.

**Shipped in 1.14.0 as `<ij-nav>`**, when the footer had held on seven. It differs from the footer
in one way that shaped everything else: the footer's links are generated from the registry, the
nav's are all slotted. A site's own navigation is the most important thing a crawler reads on it,
and a link built in JavaScript inside a shadow root is invisible to the ones that do not run it.
So the component owns behaviour (landmark, sticky bar, the phone layout, focus, `aria-current`)
and never content. The rules it checks are in `components/nav-rules.js`, pure, like the footer's.

## Decisions, now resolved

**Package naming: do not rename.** The audit settles it. Two sites vendored `tokens.css` by hand and
none of the five consume npm at all, so the package name barely reaches the actual consumers, while
a rename forces a coordinated edit across every Swift and framework consumer for no functional
gain. Add `./components` as a subpath export, the way `./css` and `./css/shadow` already work.
`design-tokens` stays an accurate name for what the main entry ships. Revisit if this repo genuinely
becomes components-first, when there is evidence.

**Versioning: minor, `1.3.0`** (1.2.0 and 1.2.1 are taken). Semver describes the contract, not the
ambition. A `2.0.0` sends every consumer to `MIGRATION.md` to read "nothing to do", which cries wolf
and devalues the signal for when a break is real, as the v1.0 `lineHeights` rename genuinely was.
This repo has just come out of a state where version numbers did not mean anything precise (#11),
and the whole fix was making them mean something exact. Inflating a version for narrative reasons is
the same mistake in a different coat. Communicate the change of identity through the README, the
changelog and a release note.

## Two costs to price before building

**Testing.** This repo's quality rests on hard-failing contrast checks, drift checks and contract
tests, all built on "no dependencies required, Node built-ins only". Components bring DOM, focus
handling and keyboard navigation, which none of that can reach. The choice is components tested to a
lower standard than the tokens, or breaking the zero-dependency promise with a real test runner.
Worth deciding on purpose now rather than discovering it half-built.

**Asymmetry.** Components are web-only and unusable from the SwiftUI apps, so this repo becomes
asymmetric by design: tokens for every platform, components for web. That is fine, but it has to be
written down, because a Swift consumer should not have to work it out.

## Testing: what CI covers, and what it does not

Decided when the footer was built rather than left to settle later, because the honest answer
constrains the design.

The repo's quality rests on hard-failing checks with **no dependencies**. A component brings DOM,
shadow roots, focus and keyboard behaviour, none of which that harness can reach. Rather than break
the zero-dependency promise for a single component, the decisions were moved out of the DOM:

**`components/select-links.js` is pure:** no DOM, no fetch, no globals. Every rule with a judgement
in it lives there (exclude self, group by category, top up a thin cluster, always-links last, filter
by status) and is covered by contract tests in the existing harness. The custom element is a
rendering shell over it.

`validate.js` gates `apps.json` the way it gates the tokens, and contract tests assert the built
artifact is self-contained, inlines the registry, defines the element once, and pulls in no
stylesheet.

**What that did not cover:** shadow-DOM rendering, slot behaviour, focus order, and the
pre-upgrade fallback. Those need a browser, and for the footer they were checked by hand against
`components/TESTING.md`. That checklist found a real bug on its first run: attaching a shadow root
before validating the `app` attribute hid the fallback content precisely when an unknown id made it
necessary.

**Revisited for the second component, and the dependency turned out not to be needed.** This
section expected a browser test runner to cost the zero-dependency promise. It does not:
`scripts/browser.js` drives Chrome over the DevTools protocol with Node's built-in `WebSocket`, and
GitHub's Ubuntu runners ship Chrome. `scripts/test-browser.js` checks focus order, the disclosure,
Escape, sticky, translucency and its reduced-transparency fallback, `aria-current`, `cta-after`, the
console warnings and the pre-upgrade state for `<ij-nav>`, plus the two footer checks that have
already caught bugs. It runs in PR CI and fails there if Chrome is missing; locally it skips.

It found a real bug before release, the way the checklist did: the first version of `cta-after` let
the nav's CTA paint and then fade out on every page load, focusable while it did. Invisible in a
screenshot taken after the fade.

The manual checklist remains for what a headless browser cannot judge: whether it looks right on a
real site.

## Non-negotiables that already apply

Everything in `design.md` holds for components too. Light and dark mode, WCAG AA contrast, keyboard
focus never removed without a replacement, no hardcoded colour, spacing or radius. A component that
breaks one of those is a bug, not a variant.

## Suggested order

1. One pinned, current `tokens.css` on all nine sites; clean up the counterfeit namespace at the
   same time.
2. `apps.json`, the canonical app registry.
3. `<ij-footer>` reading `apps.json`, rolled out to one site first.
4. Nav, once the footer has held in production on at least two sites. **Done in 1.14.0**; pilots on
   Echolume and TonVault before any wider rollout.

## What deliberately does not live here

The *reasoning* behind page structure stays out of this repo: which hero converts, what the
storytelling arc should be, what the audience data says. That is kept outside this repo, along with
anything competitive. This repo holds values and components, the things a consuming app
needs in order to build. Keeping that line clean is why this repo can stay public.
