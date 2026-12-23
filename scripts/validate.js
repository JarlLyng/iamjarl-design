#!/usr/bin/env node

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseColor, contrastRatio, deltaEOK } from './color.js';
import { LOCALES, OS_OVERRIDES, appFacts, badgeFile, factsLine, offer, storeLink, storesOf } from '../components/store.js';
import { identityFor, MODES, COLOR_FIELDS, PANELS } from '../components/identity.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const TOKENS_PATH = path.join(__dirname, '..', 'tokens.json');

let errors = 0;

function fail(msg) {
  console.error(`  ✗ ${msg}`);
  errors++;
}

function pass(msg) {
  console.log(`  ✓ ${msg}`);
}

// --- Validation ---

function validateStructure(tokens) {
  console.log('\nSchema validation:');

  // Meta
  if (!tokens.meta || !tokens.meta.version) {
    fail('meta.version is missing');
  } else if (!/^\d+\.\d+\.\d+$/.test(tokens.meta.version)) {
    fail(`meta.version "${tokens.meta.version}" is not valid semver`);
  } else {
    pass(`meta.version: ${tokens.meta.version}`);
  }

  if (!tokens.meta.updated) {
    fail('meta.updated is missing');
  } else if (!/^\d{4}-\d{2}-\d{2}$/.test(tokens.meta.updated) || isNaN(Date.parse(tokens.meta.updated))) {
    fail(`meta.updated "${tokens.meta.updated}" is not a valid ISO date (YYYY-MM-DD)`);
  } else {
    pass(`meta.updated: ${tokens.meta.updated}`);
  }

  validateVersionCoherence(tokens.meta.version);
  validateNumerals(tokens);
  validateMarketing(tokens);
  validateShippedFaces(tokens);
  validateFontStacks(tokens);

  // Tokens
  if (!tokens.tokens) {
    fail('tokens section is missing');
    return;
  }

  // Spacing - all positive numbers
  if (tokens.tokens.spacing) {
    const invalid = Object.entries(tokens.tokens.spacing).filter(([, v]) => typeof v !== 'number' || v <= 0);
    if (invalid.length) fail(`Invalid spacing values: ${invalid.map(([k]) => k).join(', ')}`);
    else pass(`spacing: ${Object.keys(tokens.tokens.spacing).length} values`);
  } else {
    fail('tokens.spacing is missing');
  }

  // Radius
  if (tokens.tokens.radius) {
    const invalid = Object.entries(tokens.tokens.radius).filter(([, v]) => typeof v !== 'number' || v < 0);
    if (invalid.length) fail(`Invalid radius values: ${invalid.map(([k]) => k).join(', ')}`);
    else pass(`radius: ${Object.keys(tokens.tokens.radius).length} values`);
  } else {
    fail('tokens.radius is missing');
  }

  // Shadows (optional)
  if (tokens.tokens.shadows) {
    let bad = 0;
    for (const [k, v] of Object.entries(tokens.tokens.shadows)) {
      const hasAll = ['x', 'y', 'blur', 'opacity'].every(f => typeof v[f] === 'number');
      if (!hasAll) { fail(`Shadow "${k}" missing x/y/blur/opacity numeric fields`); bad++; }
    }
    if (!bad) pass(`shadows: ${Object.keys(tokens.tokens.shadows).length} values`);
  }

  // Motion (optional)
  if (tokens.tokens.motion) {
    const m = tokens.tokens.motion;
    if (!m.duration || !m.easing) {
      fail('motion must have duration and easing');
    } else {
      const badDur = Object.entries(m.duration).filter(([, v]) => typeof v !== 'number' || v < 0);
      const badEase = Object.entries(m.easing).filter(([, v]) => !Array.isArray(v) || v.length !== 4);
      if (badDur.length) fail(`Invalid duration values: ${badDur.map(([k]) => k).join(', ')}`);
      if (badEase.length) fail(`Invalid easing values (must be [x1,y1,x2,y2]): ${badEase.map(([k]) => k).join(', ')}`);
      if (!badDur.length && !badEase.length) {
        pass(`motion: ${Object.keys(m.duration).length} durations, ${Object.keys(m.easing).length} easings`);
      }
    }
  }

  // Breakpoints (optional)
  if (tokens.tokens.breakpoints) {
    const invalid = Object.entries(tokens.tokens.breakpoints).filter(([, v]) => typeof v !== 'number' || v <= 0);
    if (invalid.length) fail(`Invalid breakpoint values: ${invalid.map(([k]) => k).join(', ')}`);
    else pass(`breakpoints: ${Object.keys(tokens.tokens.breakpoints).length} values`);
  }

  // Focus (optional)
  if (tokens.tokens.focus) {
    const invalid = Object.entries(tokens.tokens.focus).filter(([, v]) => typeof v !== 'number' || v < 0);
    if (invalid.length) fail(`Invalid focus values: ${invalid.map(([k]) => k).join(', ')}`);
    else pass(`focus: ${Object.keys(tokens.tokens.focus).length} values`);
  }

  // Z-index (optional) — non-negative numbers, strictly ascending by value
  if (tokens.tokens.zIndex) {
    const entries = Object.entries(tokens.tokens.zIndex);
    const invalid = entries.filter(([, v]) => typeof v !== 'number' || v < 0);
    if (invalid.length) {
      fail(`Invalid zIndex values: ${invalid.map(([k]) => k).join(', ')}`);
    } else {
      const vals = entries.map(([, v]) => v);
      const ascending = vals.every((v, i) => i === 0 || v > vals[i - 1]);
      if (!ascending) fail('zIndex values must be strictly ascending in declaration order');
      else pass(`zIndex: ${entries.length} layers`);
    }
  }

  // Opacity (optional) — numbers in [0, 1]
  if (tokens.tokens.opacity) {
    const invalid = Object.entries(tokens.tokens.opacity).filter(([, v]) => typeof v !== 'number' || v < 0 || v > 1);
    if (invalid.length) fail(`Invalid opacity values (must be 0–1): ${invalid.map(([k]) => k).join(', ')}`);
    else pass(`opacity: ${Object.keys(tokens.tokens.opacity).length} values`);
  }

  // Container widths (optional) — positive numbers, strictly ascending by value
  if (tokens.tokens.container) {
    const entries = Object.entries(tokens.tokens.container);
    const invalid = entries.filter(([, v]) => typeof v !== 'number' || v <= 0);
    if (invalid.length) {
      fail(`Invalid container values: ${invalid.map(([k]) => k).join(', ')}`);
    } else {
      const vals = entries.map(([, v]) => v);
      const ascending = vals.every((v, i) => i === 0 || v > vals[i - 1]);
      if (!ascending) fail('container values must be strictly ascending in declaration order');
      else pass(`container: ${entries.length} widths`);
    }
  }

  // Colors structure
  const colors = tokens.tokens.colors;
  if (!colors) {
    fail('tokens.colors is missing');
    return;
  }

  if (!colors.modes || !colors.modes.light || !colors.modes.dark) {
    fail('tokens.colors.modes.light and/or .dark is missing');
    return;
  }

  // Verify light and dark have same keys
  const lightKeys = getDeepKeys(colors.modes.light).sort();
  const darkKeys = getDeepKeys(colors.modes.dark).sort();

  if (JSON.stringify(lightKeys) === JSON.stringify(darkKeys)) {
    pass(`light/dark modes have matching keys (${lightKeys.length} each)`);
  } else {
    const onlyLight = lightKeys.filter(k => !darkKeys.includes(k));
    const onlyDark = darkKeys.filter(k => !lightKeys.includes(k));
    if (onlyLight.length) fail(`Keys only in light: ${onlyLight.join(', ')}`);
    if (onlyDark.length) fail(`Keys only in dark: ${onlyDark.join(', ')}`);
  }

  // The CSS build derives --ij-color-primary-rgb from each mode's primary by
  // parsing it as hex. A non-hex primary is silently skipped there, so one mode
  // would ship the variable and the other would not. Require hex instead.
  for (const mode of ['light', 'dark']) {
    const primary = colors.modes[mode]?.primary;
    if (typeof primary !== 'string' || !/^#[0-9a-fA-F]{6}([0-9a-fA-F]{2})?$/.test(primary)) {
      fail(`${mode}.primary must be a 6- or 8-digit hex color (got "${primary}") — --ij-color-primary-rgb is derived from it`);
    } else {
      pass(`${mode}.primary is hex, so --ij-color-primary-rgb can be derived`);
    }
  }

  // Gradients (optional) — CSS value strings, and each must begin at a color the
  // system already names. That constraint is what keeps a gradient's second stop
  // an implementation detail rather than an unnamed color leaking into general
  // use. See COMPONENTS.md and design.md.
  const systemColors = new Set(
    [
      ...Object.values(colors.static ?? {}),
      ...Object.values(colors.shared ?? {}),
      colors.modes.light.primary,
      colors.modes.dark.primary,
    ].map(c => String(c).toUpperCase())
  );

  for (const mode of ['light', 'dark']) {
    const gradients = colors.modes[mode].gradients;
    if (!gradients) continue;
    let bad = 0;
    for (const [key, val] of Object.entries(gradients)) {
      if (typeof val !== 'string' || !/-gradient\(/.test(val)) {
        fail(`${mode}.gradients.${key} is not a CSS gradient value`);
        bad++;
        continue;
      }
      const first = (val.match(/#[0-9a-fA-F]{6}/) || [])[0];
      if (!first) {
        fail(`${mode}.gradients.${key} has no hex color stop`);
        bad++;
      } else if (!systemColors.has(first.toUpperCase())) {
        fail(
          `${mode}.gradients.${key} starts at ${first}, which is not a system color. ` +
            `A gradient must begin at a named token; later stops may be literals.`
        );
        bad++;
      }
    }
    if (!bad) pass(`${mode}.gradients: ${Object.keys(gradients).length}, each starting at a system color`);

    // Whether any single foreground clears AA across the whole ramp. Not a
    // failure: a decorative gradient is allowed to span extremes. But the
    // system refuses to ship an inaccessible on*-pair, so it should not ship a
    // gradient that invites the same mistake without saying so. Reported here
    // and emitted as a comment beside each value in the CSS.
    for (const [key, val] of Object.entries(gradients)) {
      const stops = (String(val).match(/#[0-9a-fA-F]{6}/g) || []).map(parseColor).filter(Boolean);
      if (!stops.length) continue;
      const safe = [['black', parseColor('#000000')], ['white', parseColor('#FFFFFF')]]
        .filter(([, fg]) => stops.every(s => contrastRatio(fg, s) >= 4.5))
        .map(([name]) => name);
      if (safe.length) {
        pass(`${mode}.gradients.${key}: text-safe with ${safe.join(' or ')}`);
      } else {
        pass(`${mode}.gradients.${key}: decorative only — no foreground clears AA across the ramp`);
      }
    }
  }

  // Validate all color values
  // Gradients are CSS value strings, not colors, and are checked above.
  const allColors = getAllColorValues(colors).filter(c => !c.path.includes('.gradients.'));
  let invalidColors = 0;
  for (const { path: p, value } of allColors) {
    if (!parseColor(value)) {
      fail(`Invalid color at ${p}: "${value}"`);
      invalidColors++;
    }
  }
  if (invalidColors === 0) {
    pass(`All ${allColors.length} color values are valid hex or rgba`);
  }
}

// Every place the version is written down must agree with tokens.json.
// v1.1.0 shipped as a tag with meta.version still at 1.0.0 and no changelog
// entry — these checks make that state impossible to commit.
function validateVersionCoherence(version) {
  const read = name => fs.readFileSync(path.join(__dirname, '..', name), 'utf-8');

  try {
    const pkg = JSON.parse(read('package.json'));
    if (pkg.version !== version) {
      fail(`version mismatch: tokens.json=${version}, package.json=${pkg.version}`);
    } else {
      pass(`version sync: tokens.json and package.json both at ${version}`);
    }
  } catch (e) {
    fail(`Could not read package.json: ${e.message}`);
  }

  try {
    const changelog = read('CHANGELOG.md');
    if (!changelog.includes(`## [${version}]`)) {
      fail(`CHANGELOG.md has no "## [${version}]" entry — every release needs one`);
    } else if (!new RegExp(`^\\[${version.replace(/\./g, '\\.')}\\]:`, 'm').test(changelog)) {
      fail(`CHANGELOG.md is missing the "[${version}]: <release url>" link reference`);
    } else {
      pass(`CHANGELOG.md documents ${version}`);
    }
  } catch (e) {
    fail(`Could not read CHANGELOG.md: ${e.message}`);
  }

  try {
    const heading = read('design.md').split('\n', 1)[0];
    const found = heading.match(/\(v(\d+\.\d+\.\d+)\)/);
    if (!found) {
      fail('design.md heading is missing a "(vX.Y.Z)" version marker');
    } else if (found[1] !== version) {
      fail(`design.md heading says v${found[1]}, tokens.json says ${version}`);
    } else {
      pass(`design.md heading matches ${version}`);
    }
  } catch (e) {
    fail(`Could not read design.md: ${e.message}`);
  }

  // MIGRATION.md is the one place written for consumers several releases
  // behind, and it is hand-written, so it cannot be generated. 1.7.1 filled a
  // five-release gap in it; by 1.11.1 the gap was back at eight. A release now
  // cannot ship without its row, even when the row says "No".
  try {
    const migration = read('MIGRATION.md');
    const row = new RegExp(`^\\| \\*\\*${version.replace(/\./g, '\\.')}\\*\\* \\|`, 'm');
    if (!row.test(migration)) {
      fail(`MIGRATION.md has no row for ${version} — add "| **${version}** | … | … |", even if the answer is "No"`);
    } else {
      pass(`MIGRATION.md has a row for ${version}`);
    }
    // Read row by row, so a table out of order sends a reader the wrong way.
    // From 1.16.0 to 1.20.0 each new row went in under 1.15.0, upside down.
    const tables = migration.split(/\n(?!\| \*\*)/).map(chunk => [...chunk.matchAll(/^\| \*\*(\d+)\.(\d+)\.(\d+)\*\* \|/gm)]
      .map(m => m.slice(1).map(Number))).filter(t => t.length > 1);
    const behind = (a, b) => a[0] - b[0] || a[1] - b[1] || a[2] - b[2];
    const unordered = tables.flatMap(t => t.slice(1).filter((v, i) => behind(t[i], v) > 0).map(v => v.join('.')));
    if (unordered.length) fail(`MIGRATION.md rows out of order at ${unordered.join(', ')}: each table runs oldest first`);
    else pass('MIGRATION.md tables run oldest first');
  } catch (e) {
    fail(`Could not read MIGRATION.md: ${e.message}`);
  }
}

// Every stack must end in a generic family the browser actually implements.
// `--ij-font-mono` was `ui-monospace` alone for its whole life, and Chrome
// accepts that name but draws it as serif — so mono text was Times there.
function validateFontStacks(tokens) {
  const ty = tokens.brand?.typography ?? {};
  const stacks = [
    ...Object.entries(ty.family ?? {}).map(([k, v]) => [`family.${k}`, v]),
    ...Object.entries(ty.display ?? {}).map(([k, v]) => [`display.${k}`, v.stack]),
  ];
  const bad = stacks.filter(([, s]) => !/,\s*(sans-serif|serif|monospace)\s*$/.test(String(s)));
  if (bad.length) bad.forEach(([k, s]) => fail(`typography.${k} "${s}" must end in sans-serif, serif or monospace`));
  else pass(`${stacks.length} font stacks, each ending in a generic family browsers implement`);
}

// Every approved face ships: its woff2 and its OFL licence in fonts/. The
// licence is not optional — OFL-1.1 permits redistribution only with it.
function validateShippedFaces(tokens) {
  const faces = Object.entries(tokens.brand?.typography?.display ?? {});
  const dir = path.join(__dirname, '..', 'fonts');
  let problems = 0;
  for (const [slot, f] of faces) {
    if (!f.file || !fs.existsSync(path.join(dir, f.file))) { fail(`display.${slot}: fonts/${f.file} is missing`); problems++; continue; }
    const head = fs.readFileSync(path.join(dir, f.file)).subarray(0, 4).toString('latin1');
    if (head !== 'wOF2') { fail(`display.${slot}: fonts/${f.file} is not a woff2 file`); problems++; }
    const licence = path.join(dir, `LICENSE-${f.file.replace(/-latin-[a-z0-9]+-normal\.woff2$/, '')}.txt`);
    if (!fs.existsSync(licence) || !/SIL OPEN FONT LICENSE Version 1\.1/.test(fs.readFileSync(licence, 'utf-8'))) {
      fail(`display.${slot}: no OFL-1.1 licence beside fonts/${f.file}`); problems++;
    }
    if (!/^\d+ \d+$/.test(f.weights ?? '')) { fail(`display.${slot}: weights must be a range like "100 900"`); problems++; }
  }
  if (!problems) pass(`${faces.length} display faces ship, each a woff2 with its OFL licence`);
}

// The marketing scale (#65), separate from the app scale. What #65 asked of it
// is held here: body text at 18 px or more, headlines from about 48 to 96 px,
// and every size growing, never shrinking, as the viewport widens.
function validateMarketing(tokens) {
  const m = tokens.tokens?.marketing;
  if (!m) { fail('tokens.marketing is missing'); return; }
  let problems = 0;
  const bad = msg => { fail(`marketing: ${msg}`); problems++; };
  if (!(m.viewport?.min > 0 && m.viewport.max > m.viewport.min)) bad('viewport.min must be below viewport.max');
  for (const [k, v] of Object.entries(m.type ?? {})) {
    if (!(v.min > 0 && v.max >= v.min)) bad(`type.${k}: min must be positive and no larger than max`);
    if (!(v.leading >= 0.8 && v.leading <= 2)) bad(`type.${k}: leading ${v.leading} is not a line height`);
    if (typeof v.tracking !== 'number' || Math.abs(v.tracking) > 0.1) bad(`type.${k}: tracking must be a small em value`);
  }
  for (const k of ['display', 'headline', 'title', 'lead', 'body']) if (!m.type?.[k]) bad(`type.${k} is missing`);
  if (m.type?.body?.min < 18) bad(`type.body starts at ${m.type.body.min} px; marketing body text is 18 px or more`);
  if (m.type?.display && (m.type.display.min < 44 || m.type.display.max > 120)) bad('type.display must run within roughly 48 to 96 px');
  for (const [k, v] of Object.entries(m.space ?? {})) if (!(v.min >= 0 && v.max >= v.min)) bad(`space.${k}: min must be no larger than max`);
  if (!(m.width?.text < m.width?.content)) bad('width.text must be narrower than width.content');
  if (!problems) pass(`marketing scale: ${Object.keys(m.type).length} type roles from ${m.type.body.min} px body to ${m.type.display.max} px display, ${Object.keys(m.space).length} spaces`);
}

// Numbers that are the interface. What sets them apart from text is how they
// are set — tabular digits, a cap on Dynamic Type — not their size: the watch
// timers they were derived from (30 and 34 pt) are smaller than the largest
// heading. So the scale only has to be whole points, stepping upward.
function validateNumerals(tokens) {
  const vals = Object.values(tokens.brand?.typography?.numerals ?? {});
  if (!vals.length) { fail('typography.numerals is missing'); return; }
  if (!vals.every(Number.isInteger)) fail('typography.numerals must be whole points');
  else if (!vals.every((n, i) => i === 0 || n > vals[i - 1])) fail(`typography.numerals must ascend: ${vals.join(', ')}`);
  else pass(`numerals ${vals.join(' / ')} ascend`);
}

// surface.overlay (#130) is what a dialog, a sheet or a menu is drawn on, above
// the screen and its scrim. It must be opaque, because Compose's AlertDialog
// takes one colour and a translucent one lets the page show through; the text
// and the state colours must read on it; and in dark mode it must stand off the
// black ground, or the dialog's edges disappear.
function validateOverlay(tokens) {
  console.log('\nOverlay surface:');
  const over = (fg, bg) => { const f = parseColor(fg), b = parseColor(bg), a = f.a ?? 1;
    return { r: f.r * a + b.r * (1 - a), g: f.g * a + b.g * (1 - a), b: f.b * a + b.b * (1 - a), a: 1 }; };
  for (const mode of ['light', 'dark']) {
    const m = tokens.tokens.colors.modes[mode];
    const ov = m.surface?.overlay;
    const c = parseColor(ov ?? '');
    if (!c) { fail(`${mode}.surface.overlay is missing or not a colour`); continue; }
    if ((c.a ?? 1) < 1) { fail(`${mode}.surface.overlay is translucent (${ov}); it must be opaque`); continue; }
    const low = [['text.primary', m.text.primary], ['text.secondary', m.text.secondary], ['text.tertiary', m.text.tertiary],
      ['state.success', m.state.success], ['state.warning', m.state.warning], ['state.error', m.state.error]]
      .map(([k, v]) => [k, contrastRatio(over(v, ov), c)]).sort((x, y) => x[1] - y[1]);
    if (low[0][1] < 4.5) fail(`${mode}: ${low[0][0]} is ${low[0][1].toFixed(2)}:1 on surface.overlay, below AA`);
    else pass(`${mode}.surface.overlay ${ov}: opaque, text and state colours at AA on it (lowest ${low[0][0]} ${low[0][1].toFixed(2)}:1)`);
    if (mode === 'dark') {
      const d = deltaEOK(c, parseColor(m.background.app));
      if (d < 0.1) fail(`dark.surface.overlay is ${d.toFixed(3)} from background.app in OKLab; a dialog would not stand off the screen`);
      else pass(`dark.surface.overlay stands off background.app (OKLab ${d.toFixed(3)})`);
    }
  }
}

// The categorical fills (#112) exist to tell kinds of things apart at a glance,
// so they must be told apart: from the colours that already mean something
// (primary, which marks a selection, and the state colours, which mark a
// problem) and from each other. Distances in OKLab, where 0.1 is plain at a glance.
const CATEGORY_FROM_RESERVED = 0.15;
const CATEGORY_FROM_EACH_OTHER = 0.1;
function validateCategories(tokens) {
  console.log('\nCategorical fills (OKLab distance):');
  const { modes, shared } = tokens.tokens.colors;
  let problems = 0;
  for (const mode of ['light', 'dark']) {
    const m = modes[mode];
    const cats = Object.entries(m.category ?? {});
    if (!cats.length) { fail(`${mode}.category is missing`); problems++; continue; }
    const reserved = {
      primary: m.primary, 'state.success': m.state.success, 'state.warning': m.state.warning, 'state.error': m.state.error,
      'shared.success': shared.success, 'shared.warning': shared.warning, 'shared.error': shared.error,
    };
    let nearest = Infinity;
    for (const [k, v] of cats) {
      for (const [rk, rv] of Object.entries(reserved)) {
        const d = deltaEOK(parseColor(v), parseColor(rv));
        nearest = Math.min(nearest, d);
        if (d < CATEGORY_FROM_RESERVED) { fail(`${mode}.category.${k} is ${d.toFixed(3)} from ${rk}, under ${CATEGORY_FROM_RESERVED}`); problems++; }
      }
    }
    let closest = Infinity;
    for (let i = 0; i < cats.length; i++) for (let j = i + 1; j < cats.length; j++) {
      const d = deltaEOK(parseColor(cats[i][1]), parseColor(cats[j][1]));
      closest = Math.min(closest, d);
      if (d < CATEGORY_FROM_EACH_OTHER) { fail(`${mode}.category.${cats[i][0]} and .${cats[j][0]} are ${d.toFixed(3)} apart, under ${CATEGORY_FROM_EACH_OTHER}`); problems++; }
    }
    if (!problems) pass(`${mode}: ${cats.length} fills, at least ${nearest.toFixed(3)} from primary and the state colours, at least ${closest.toFixed(3)} from each other`);
  }
}

function validateContrast(tokens) {
  console.log('\nContrast checks (WCAG 2.1 AA ≥ 4.5:1):');

  const pairs = [];

  // Shared state colors
  const shared = tokens.tokens.colors.shared;
  pairs.push({ fg: 'onSuccess', bg: 'success', fgVal: shared.onSuccess, bgVal: shared.success });
  pairs.push({ fg: 'onWarning', bg: 'warning', fgVal: shared.onWarning, bgVal: shared.warning });
  pairs.push({ fg: 'onError', bg: 'error', fgVal: shared.onError, bgVal: shared.error });

  // Mode-specific
  for (const mode of ['light', 'dark']) {
    const m = tokens.tokens.colors.modes[mode];
    pairs.push({ fg: `${mode}.onPrimary`, bg: `${mode}.primary`, fgVal: m.onPrimary, bgVal: m.primary });

    // Categorical fills (#112) carry a label in text.primary, so it must read on
    // each of them without a chip.
    for (const [key, value] of Object.entries(m.category ?? {})) {
      pairs.push({ fg: `${mode}.text.primary`, bg: `${mode}.category.${key}`, fgVal: m.text.primary, bgVal: value });
    }

    // State colors used as foreground/text must pass AA against the app background.
    // (The shared state colors are fills; these mode-aware variants are for text.)
    if (m.state) {
      for (const key of ['success', 'warning', 'error']) {
        pairs.push({
          fg: `${mode}.state.${key}`,
          bg: `${mode}.background.app`,
          fgVal: m.state[key],
          bgVal: m.background.app,
        });
      }
    }
  }

  for (const { fg, bg, fgVal, bgVal } of pairs) {
    const c1 = parseColor(fgVal);
    const c2 = parseColor(bgVal);
    if (!c1 || !c2) {
      fail(`Cannot parse colors for ${fg} on ${bg}`);
      continue;
    }
    const ratio = contrastRatio(c1, c2);
    const ratioStr = ratio.toFixed(2);
    if (ratio >= 4.5) {
      pass(`${fg} on ${bg}: ${ratioStr}:1`);
    } else {
      fail(`${fg} on ${bg}: ${ratioStr}:1 — below WCAG AA (4.5:1). Semantic on-color pairs are non-negotiable.`);
    }
  }
}

// apps.json feeds <ij-footer>'s cross-links. A bad entry here ships a broken or
// missing link on every consuming site, so it is gated like the tokens are.
function validateApps(tokensRef) {
  console.log('\nApp registry (apps.json):');

  let registry;
  try {
    registry = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'apps.json'), 'utf-8'));
  } catch (e) {
    fail(`Could not read apps.json: ${e.message}`);
    return;
  }

  const apps = registry.apps;
  if (!Array.isArray(apps) || apps.length === 0) {
    fail('apps.json has no apps array');
    return;
  }

  const categories = Object.keys(registry.categories ?? {});
  if (!categories.length) fail('apps.json has no categories');

  const ids = new Set();
  const problems = [];
  for (const a of apps) {
    if (!a.id || !/^[a-z0-9-]+$/.test(a.id)) problems.push(`bad id "${a.id}"`);
    else if (ids.has(a.id)) problems.push(`duplicate id "${a.id}"`);
    else ids.add(a.id);

    if (!a.name) problems.push(`${a.id}: missing name`);
    if (!/^https:\/\/[^\s"']+$/.test(a.url ?? '')) problems.push(`${a.id}: url must be https`);
    if (!['shipped', 'upcoming', 'side-project'].includes(a.status)) problems.push(`${a.id}: unknown status "${a.status}"`);
    // Store facts are checked against the App Store every week and printed on
    // buttons, so they arrive with the listing, when the app becomes shipped.
    if (a.status === 'upcoming' && (a.store || a.play)) problems.push(`${a.id}: an upcoming app carries no store facts; set it to "shipped" when it is in every store it launches in`);

    // An app is either in a known category or marked always — never neither,
    // or it can never be selected and silently disappears from every footer.
    if (a.always === true) {
      if (a.category) problems.push(`${a.id}: always-links must not also have a category`);
    } else if (!categories.includes(a.category)) {
      problems.push(`${a.id}: category "${a.category}" is not declared in categories`);
    }
  }

  if (problems.length) {
    for (const p of problems) fail(p);
  } else {
    pass(`${apps.length} apps, ${categories.length} categories, ids unique`);
  }

  // Site identity (#65). Each app declares its own ground, text, accent and
  // face; the family layer that set them per category until 1.21.0 is gone,
  // and a value left on a category would silently do nothing, so it fails.
  for (const [k, c] of Object.entries(registry.categories ?? {})) {
    for (const field of ['accent', 'display']) {
      if (c[field] !== undefined) fail(`category "${k}": "${field}" moved to each app's identity in 1.22.0 (#65); set it there`);
    }
  }
  for (const a of apps) {
    for (const field of ['accent', 'display']) {
      if (a[field] !== undefined) fail(`app "${a.id}": "${field}" now lives under "identity" (#65)`);
    }
  }
  validateIdentities(apps, tokensRef);

  const always = apps.filter(a => a.always === true);
  if (!always.length) fail('no always-links — every footer would lack a portfolio link');
  else pass(`${always.length} always-links: ${always.map(a => a.name).join(', ')}`);

  const consumers = apps.filter(a => a.consumes === true);
  if (!consumers.length) fail('no app has consumes:true — nothing renders the component');
  else pass(`${consumers.length} component consumer(s): ${consumers.map(a => a.name).join(', ')}`);

  validateStores(apps);
}

// Every colour an identity declares is held to what its role needs, on every
// ground it can land on: text at 7:1, because it is the body copy of a
// marketing page; the text-safe accent and both derived greys at AA; the accent
// able to carry black or white, so it can be a button. The accent itself may be
// too light to read (Walkful's magenta is 2.7:1 on sand), which is what
// accentText is for, and why nothing else checks it as text.
function validateIdentities(apps, tokensRef, one = 'site identity', many = 'site identities') {
  const faces = Object.keys(tokensRef?.brand?.typography?.display ?? {});
  const withIdentity = apps.filter(a => a.identity);
  let problems = 0;
  const bad = (a, msg) => { fail(`app "${a.id}".identity: ${msg}`); problems++; };
  const ratio = (fg, bg) => contrastRatio(parseColor(fg), parseColor(bg));
  for (const a of withIdentity) {
    const id = a.identity;
    const known = ['scheme', 'display', 'numerals', 'panels', ...MODES];
    for (const k of Object.keys(id)) if (!known.includes(k)) bad(a, `unknown field "${k}"`);
    if (id.scheme !== undefined && !MODES.includes(id.scheme)) bad(a, `scheme must be "light" or "dark", not "${id.scheme}"`);
    if (id.panels !== undefined && !PANELS.includes(id.panels)) bad(a, `panels must be ${PANELS.map(p => `"${p}"`).join(' or ')}, not "${id.panels}"`);
    if (id.numerals !== undefined && !faces.includes(id.numerals)) {
      bad(a, `numerals "${id.numerals}" is not in the approved set (${faces.join(', ')})`);
    }
    if (id.display !== undefined && !faces.includes(id.display)) {
      bad(a, `display "${id.display}" is not in the approved set (${faces.join(', ')})`);
    }
    if (id.scheme) {
      const other = id.scheme === 'light' ? 'dark' : 'light';
      if (id[other]) bad(a, `a ${id.scheme}-only site declares no ${other} colours`);
    } else {
      // A site that follows the visitor needs each colour in both modes, or it
      // would carry a light-mode accent onto a dark page.
      for (const f of COLOR_FIELDS) {
        if (Boolean(id.light?.[f]) !== Boolean(id.dark?.[f])) bad(a, `"${f}" is declared for one mode only; a site that follows the visitor needs both`);
      }
    }
    for (const mode of MODES) {
      const own = id[mode];
      if (!own) continue;
      for (const k of Object.keys(own)) if (!COLOR_FIELDS.includes(k)) bad(a, `${mode}: unknown colour "${k}"`);
      if (Object.entries(own).some(([k, v]) => COLOR_FIELDS.includes(k) && !parseColor(v))) { bad(a, `${mode}: a colour is not a colour`); continue; }
      if (Boolean(own.background) !== Boolean(own.text)) bad(a, `${mode}: background and text are declared together, or the tokens' text lands on the new ground`);
      if ((own.textSecondary || own.textTertiary) && !(own.textSecondary && own.textTertiary && own.text)) bad(a, `${mode}: textSecondary and textTertiary come together, with the text they step down from`);
    }
    if (problems) continue;
    let r;
    try { r = identityFor({ apps }, a.id, tokensRef); } catch (e) { bad(a, e.message); continue; }
    for (const [mode, m] of Object.entries(r.modes)) {
      const grounds = [['background', m.background], ...(m.surface ? [['surface', m.surface]] : [])];
      for (const [gname, g] of grounds) {
        if (m.declared.text || m.declared.background) {
          if (ratio(m.text, g) < 7) bad(a, `${mode}: text is ${ratio(m.text, g).toFixed(2)}:1 on ${gname}, below 7:1`);
          for (const [n, c] of [['secondary text', m.textSecondary], ['tertiary text', m.textTertiary]]) {
            if (ratio(c, g) < 4.5) bad(a, `${mode}: ${n} (${c}) is ${ratio(c, g).toFixed(2)}:1 on ${gname}, below AA`);
          }
        }
        if (m.declared.accent || m.declared.accentText) {
          if (ratio(m.accentText, g) < 4.5) {
            bad(a, `${mode}: accent${m.declared.accentText ? 'Text' : ''} is ${ratio(m.accentText, g).toFixed(2)}:1 on ${gname}, below AA, so it cannot be used as text${m.declared.accentText ? '' : '; declare an accentText'}`);
          }
        }
      }
      if (m.declared.accent && ratio(m.onAccent, m.accent) < 4.5) {
        bad(a, `${mode}: accent carries neither black nor white at AA, so it cannot be used as a fill`);
      }
    }
  }
  if (!problems) pass(`${withIdentity.length} ${withIdentity.length === 1 ? one : many}: text at 7:1, accents readable as text or carried by a text-safe variant, every face approved`);
}

// Store facts (#58). Everything the store button prints comes from here, so a
// wrong entry would put a wrong price or a broken badge on a live page.
function validateStores(apps) {
  const ID = { 'app-store': /^\d{9,10}$/, 'mac-app-store': /^\d{9,10}$/, 'chrome-web-store': /^[a-p]{32}$/ };
  const badgeDir = path.join(__dirname, '..', 'badges');
  const withStore = apps.filter(a => a.store);
  const lonePlay = apps.filter(a => a.play && !a.store);
  let problems = 0;
  const bad = (a, msg) => { fail(`${a.id}.store: ${msg}`); problems++; };
  for (const a of lonePlay) bad(a, 'play goes beside a store entry, and there is none');
  for (const a of withStore) {
    const s = a.store;
    if (!ID[s.platform]) { bad(a, `unknown platform "${s.platform}"`); continue; }
    if (!ID[s.platform].test(String(s.id))) bad(a, `id "${s.id}" is not a ${s.platform} id`);
    if (s.platform === 'chrome-web-store' && !s.slug) bad(a, 'a Chrome Web Store listing needs its slug');
    if (s.platform !== 'chrome-web-store' && !/^\d+(\.\d+){0,2}$/.test(String(s.minOS))) bad(a, `minOS "${s.minOS}" is not a version`);
    if (s.os !== undefined && !OS_OVERRIDES[s.platform]?.includes(s.os)) bad(a, `os "${s.os}" is not one ${s.platform} can name`);
    if (!Array.isArray(s.locales) || !s.locales.includes('en')) { bad(a, 'locales must include "en"'); continue; }
    for (const code of s.locales) {
      if (!LOCALES[code]) { bad(a, `no store locale "${code}"`); continue; }
      const price = s.price?.[LOCALES[code].front];
      if (typeof price !== 'string' || !(price === 'Free' || /\d/.test(price))) bad(a, `no ${LOCALES[code].front} price for locale "${code}"`);
      for (const tone of ['black', 'white']) {
        const f = badgeFile(s.platform, code, tone);
        if (!fs.existsSync(path.join(badgeDir, f))) bad(a, `badges/${f} is missing for locale "${code}"`);
      }
      // offer() reads the price as a number for the JSON-LD, so a price it cannot
      // read would put a wrong one in the structured data.
      try { factsLine(s, code); storeLink(s); offer(s, code); } catch (e) { bad(a, e.message); }
    }
    // The Google Play listing beside it (#127), in the same page languages.
    if (a.play) {
      const p = storesOf(a)[1];
      if (s.platform !== 'app-store') bad(a, `play goes beside an App Store entry, not ${s.platform}`);
      if (!/^[a-z]\w*(\.[a-z]\w*)+$/i.test(String(p.id))) bad(a, `play.id "${p.id}" is not a package name`);
      if (!/^\d+(\.\d+){0,2}$/.test(String(p.minOS))) bad(a, `play.minOS "${p.minOS}" is not a version`);
      if (!/\bAndroid\b/.test(a.platform)) bad(a, `it is on Google Play, so its platform must name Android, not only "${a.platform}"`);
      for (const code of s.locales.filter(c => LOCALES[c])) {
        const price = p.price?.[LOCALES[code].front];
        if (typeof price !== 'string' || !(price === 'Free' || /\d/.test(price))) bad(a, `no ${LOCALES[code].front} price on Google Play for locale "${code}"`);
        const f = badgeFile('google-play', code);
        if (!fs.existsSync(path.join(badgeDir, f))) bad(a, `badges/${f} is missing for locale "${code}"`);
        try { appFacts(a, code); storeLink(p); offer(p, code); } catch (e) { bad(a, e.message); }
      }
    }
    if (s.iphoneSibling) {
      const sib = apps.find(x => x.id === s.iphoneSibling);
      if (sib?.store?.platform !== 'app-store') bad(a, `iphoneSibling "${s.iphoneSibling}" is not an App Store app`);
    }
  }
  if (!problems) pass(`${withStore.length} store entries, each with an id, a readable price per locale and its badges`);
}

// --- Helpers ---

function getDeepKeys(obj, prefix = '') {
  let keys = [];
  for (const [key, val] of Object.entries(obj)) {
    const path = prefix ? `${prefix}.${key}` : key;
    if (typeof val === 'object' && val !== null) {
      keys = keys.concat(getDeepKeys(val, path));
    } else {
      keys.push(path);
    }
  }
  return keys;
}

function getAllColorValues(obj, prefix = 'colors') {
  let results = [];
  for (const [key, val] of Object.entries(obj)) {
    const path = `${prefix}.${key}`;
    if (typeof val === 'object' && val !== null) {
      results = results.concat(getAllColorValues(val, path));
    } else if (typeof val === 'string') {
      results.push({ path, value: val });
    }
  }
  return results;
}

// --- Main ---

function main() {
  console.log('Validating tokens.json...');

  let tokens;
  try {
    const raw = fs.readFileSync(TOKENS_PATH, 'utf-8');
    tokens = JSON.parse(raw);
    pass('Valid JSON');
  } catch (e) {
    fail(`Invalid JSON: ${e.message}`);
    process.exit(1);
  }

  validateStructure(tokens);
  validateContrast(tokens);
  validateCategories(tokens);
  validateOverlay(tokens);
  validateApps(tokens);

  console.log();
  if (errors > 0) {
    console.error(`❌ ${errors} error(s) found.`);
    process.exit(1);
  } else {
    console.log('✅ All checks passed.');
  }
}

main();
