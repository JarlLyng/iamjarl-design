#!/usr/bin/env node

import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { camelToKebab, modeColorLines, identitySheetCss } from './css-modes.js';
import { iconApps, iconBundle, readMotif, exportApps, iconExports, readSmallMotif } from './icons.js';
import { writePngIfChanged } from './raster.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, '..');
const TOKENS_PATH = path.join(ROOT, 'tokens.json');

function readTokens() {
  const raw = fs.readFileSync(TOKENS_PATH, 'utf-8');
  return JSON.parse(raw);
}

function ensureDir(filePath) {
  const dir = path.dirname(filePath);
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
}

function writeFile(filePath, content) {
  ensureDir(filePath);
  fs.writeFileSync(filePath, content, 'utf-8');
  console.log(`  ✓ ${path.relative(ROOT, filePath)}`);
}

// --- Swift reserved words that need backtick escaping ---
const SWIFT_RESERVED = new Set([
  'default', 'class', 'import', 'return', 'switch', 'case', 'break',
  'continue', 'func', 'var', 'let', 'struct', 'enum', 'protocol',
  'extension', 'self', 'super', 'init', 'true', 'false', 'nil',
  'throw', 'try', 'catch', 'guard', 'where', 'in', 'for', 'while',
  'repeat', 'if', 'else', 'do', 'as', 'is', 'operator', 'static',
  'public', 'private', 'internal', 'open', 'fileprivate', 'type',
]);

function swiftName(key) {
  return SWIFT_RESERVED.has(key) ? '`' + key + '`' : key;
}

function isRgba(value) {
  return typeof value === 'string' && value.startsWith('rgba(');
}

function swiftColorInit(value) {
  return isRgba(value) ? `Color(rgba: "${value}")` : `Color(hex: "${value}")`;
}

// ============================================================
// SWIFT GENERATOR
// ============================================================

// The Apple text style each size scales along under Dynamic Type: the style
// whose default size is nearest, so the token is exact for most people.
//   caption 12 · footnote 13 · callout 16 · body 17 · title2 22 · largeTitle 34
const SWIFT_TEXT_STYLES = {
  xs: 'caption',
  sm: 'footnote',
  base: 'callout',
  lg: 'body',
  xl: 'title2',
  xxl: 'largeTitle',
};

// Every mode-aware colour, as one that resolves light or dark by itself. Walks
// the light mode and requires the dark mode to have the same shape, so a token
// added to one mode only cannot ship half-adaptive.
function paletteEntries(modes) {
  const entries = [];
  const walk = (light, dark, path) => {
    for (const [k, v] of Object.entries(light)) {
      if (k === 'gradients') continue;   // CSS only — see the ColorToken note
      if (!(k in dark)) throw new Error(`colors.modes.dark is missing ${[...path, k].join('.')}`);
      if (typeof v === 'string') entries.push([...path, k]);
      else walk(v, dark[k], [...path, k]);
    }
  };
  walk(modes.light, modes.dark, []);
  return entries;
}

const swiftGroup = k => k.charAt(0).toUpperCase() + k.slice(1);

function swiftPalette(modes) {
  const out = [
    '  // MARK: - Palette',
    '',
    '  /// Every mode-aware colour, resolving light or dark by itself wherever it is',
    '  /// drawn: no `colorScheme` to pass, and correct outside a SwiftUI view too.',
    '  /// Prefer this to `Common`, which needs the scheme handed in.',
    '  ///',
    '  ///     Text("Start").foregroundStyle(DesignTokens.Palette.Text.primary)',
    '  ///',
    '  /// The shared state fills are not mode-dependent and stay in `ColorToken.State`.',
    '  public enum Palette {',
  ];
  const entries = paletteEntries(modes);
  const roots = entries.filter(e => e.length === 1);
  const groups = [...new Set(entries.filter(e => e.length === 2).map(e => e[0]))];
  const line = (indent, e) => {
    const typePath = e.slice(0, -1).map(swiftGroup).join('.');
    const leaf = e[e.length - 1];
    const ref = typePath ? `${typePath}.${swiftName(leaf)}` : swiftName(leaf);
    return `${indent}public static let ${swiftName(leaf)} = DesignTokens.adaptive(light: ColorToken.Light.${ref}, dark: ColorToken.Dark.${ref})`;
  };
  for (const e of roots) out.push(line('    ', e));
  for (const g of groups) {
    out.push('', `    public enum ${swiftGroup(g)} {`);
    for (const e of entries.filter(x => x.length === 2 && x[0] === g)) out.push(line('      ', e));
    out.push('    }');
  }
  out.push('  }');
  return out;
}

// One test per palette colour: it must resolve to the light token in a light
// appearance and the dark token in a dark one. Generated alongside the palette,
// so a new token is tested the moment it exists.
function generateSwiftPaletteTests(tokens) {
  const entries = paletteEntries(tokens.tokens.colors.modes);
  const ref = e => {
    const typePath = e.slice(0, -1).map(swiftGroup).join('.');
    const leaf = swiftName(e[e.length - 1]);
    return typePath ? `${typePath}.${leaf}` : leaf;
  };
  return [
    '// Auto-generated by scripts/build.js. Do not edit manually.',
    `// One check per colour in DesignTokens.Palette (${entries.length}), tokens.json v${tokens.meta.version}.`,
    '',
    'import SwiftUI',
    'import XCTest',
    '@testable import IAMJARLDesignTokens',
    '',
    'final class PaletteTests: XCTestCase {',
    '  func testEveryPaletteColourResolvesPerAppearance() throws {',
    ...entries.map(e =>
      `    try assertAdaptive(DesignTokens.Palette.${ref(e)}, light: DesignTokens.ColorToken.Light.${ref(e)}, dark: DesignTokens.ColorToken.Dark.${ref(e)}, "${e.join('.')}")`),
    '  }',
    '}',
    '',
  ].join('\n');
}

function generateSwift(tokens) {
  const { meta, brand, tokens: t } = tokens;
  const lines = [];
  const w = (line = '') => lines.push(line);

  w('import SwiftUI');
  w();
  w('// MARK: - IAMJARL Design Tokens (SwiftUI)');
  w('//');
  w(`// Auto-generated from tokens.json v${meta.version}. Do not edit manually.`);
  w('// Run: node scripts/build.js');
  w('//');
  w('// Design DNA:');
  w(`// - Neon primary (light: ${t.colors.modes.light.primary}, dark: ${t.colors.modes.dark.primary})`);
  w('// - Subtle translucent surfaces');
  w('// - Consistent state colors (success/warning/error)');
  w();
  w('public enum DesignTokens {');
  w();

  // Spacing
  w('  // MARK: Spacing');
  w('  public enum Spacing {');
  for (const [key, val] of Object.entries(t.spacing)) {
    w(`    public static let ${key}: CGFloat = ${val}`);
  }
  w('  }');
  w();

  // Radius
  w('  // MARK: Radius');
  w('  public enum Radius {');
  for (const [key, val] of Object.entries(t.radius)) {
    w(`    public static let ${key}: CGFloat = ${val}`);
  }
  w('  }');
  w();

  // Typography
  w('  // MARK: Typography');
  w('  // Note: SwiftUI does not use numeric weights directly; these are mapped to Font.Weight.');
  w('  public enum Typography {');
  w('    @available(*, deprecated, message: "A CSS font name with no meaning in SwiftUI, which draws the system font by default. Use .ijFont(_:).")');
  w(`    public static let uiFontName: String = "${brand.typography.family.ui}"`);
  w('    @available(*, deprecated, message: "A CSS font name with no meaning in SwiftUI. Use .ijFont(_:design: .monospaced) or .ijNumeral(_:).")');
  w(`    public static let monoFontName: String = "${brand.typography.family.mono}"`);
  w();
  w('    public enum Size {');
  for (const [key, val] of Object.entries(brand.typography.sizes)) {
    w(`      public static let ${key}: CGFloat = ${val}`);
  }
  w('    }');
  w();
  w('    public enum LineHeight {');
  for (const [key, val] of Object.entries(brand.typography.lineHeights)) {
    w(`      public static let ${key}: CGFloat = ${val}`);
  }
  w('    }');
  w();
  w('    public enum Weight {');
  const weightMap = { 400: '.regular', 600: '.semibold', 700: '.bold' };
  for (const [key, val] of Object.entries(brand.typography.weights)) {
    const swiftWeight = weightMap[val] || '.regular';
    w(`      public static let ${key}: Font.Weight = ${swiftWeight}`);
  }
  w('    }');
  w();

  // The text scale as styles that follow Dynamic Type. Each size scales along
  // the Apple text style nearest to it at the default setting, so a token keeps
  // its exact size for most people and grows for those who asked for larger
  // text. A size without a mapping fails the build rather than silently not
  // scaling.
  const sizeKeys = Object.keys(brand.typography.sizes);
  const missingLh = sizeKeys.filter(k => !(k in brand.typography.lineHeights));
  if (missingLh.length) throw new Error(`typography.sizes without a lineHeight: ${missingLh.join(', ')}`);
  const unmapped = sizeKeys.filter(k => !(k in SWIFT_TEXT_STYLES));
  if (unmapped.length) throw new Error(`typography.sizes without a Dynamic Type style in SWIFT_TEXT_STYLES: ${unmapped.join(', ')}`);
  w('    /// The text scale as styles that follow Dynamic Type. Set one with `.ijFont(_:)`.');
  w('    public enum Style: CaseIterable, Sendable {');
  w(`      case ${sizeKeys.join(', ')}`);
  w();
  w('      /// Size in points at the default text size.');
  w('      public var size: CGFloat {');
  w('        switch self {');
  for (const k of sizeKeys) w(`        case .${k}: return Size.${k}`);
  w('        }');
  w('      }');
  w();
  w('      public var lineHeight: CGFloat {');
  w('        switch self {');
  for (const k of sizeKeys) w(`        case .${k}: return LineHeight.${k}`);
  w('        }');
  w('      }');
  w();
  w('      /// The Dynamic Type style this size scales along.');
  w('      public var textStyle: Font.TextStyle {');
  w('        switch self {');
  for (const k of sizeKeys) w(`        case .${k}: return .${SWIFT_TEXT_STYLES[k]}`);
  w('        }');
  w('      }');
  w('    }');
  w();

  // Numbers that are the interface. Derived from what the fitness apps ship:
  // WODrounds' timer and values, the watch timers of both.
  const numeralKeys = Object.keys(brand.typography.numerals ?? {});
  w('    /// Numbers that are the interface: timers, counters, readouts. Set one with');
  w('    /// `.ijNumeral(_:)`, which adds tabular digits and Dynamic Type.');
  w('    public enum Numeral: CaseIterable, Sendable {');
  w(`      case ${numeralKeys.join(', ')}`);
  w();
  w('      /// Size in points at the default text size.');
  w('      public var size: CGFloat {');
  w('        switch self {');
  for (const k of numeralKeys) w(`        case .${k}: return ${brand.typography.numerals[k]}`);
  w('        }');
  w('      }');
  w('    }');
  w('  }');
  w();

  // Shadows
  if (t.shadows) {
    w('  // MARK: Shadow');
    w('  public enum Shadow {');
    w('    public struct Value {');
    w('      public let x: CGFloat');
    w('      public let y: CGFloat');
    w('      public let blur: CGFloat');
    w('      public let opacity: Double');
    w('    }');
    for (const [key, val] of Object.entries(t.shadows)) {
      w(`    public static let ${key} = Value(x: ${val.x}, y: ${val.y}, blur: ${val.blur}, opacity: ${val.opacity})`);
    }
    w('  }');
    w();
  }

  // Motion
  if (t.motion) {
    w('  // MARK: Motion');
    w('  public enum Motion {');
    w('    public enum Duration {');
    for (const [key, val] of Object.entries(t.motion.duration)) {
      const seconds = val / 1000;
      w(`      public static let ${key}: Double = ${seconds}`);
    }
    w('    }');
    w();
    w('    public enum Easing {');
    for (const [key, val] of Object.entries(t.motion.easing)) {
      const [c1x, c1y, c2x, c2y] = val;
      w(`      public static func ${key}(duration: Double = Duration.normal) -> Animation {`);
      w(`        Animation.timingCurve(${c1x}, ${c1y}, ${c2x}, ${c2y}, duration: duration)`);
      w('      }');
    }
    w('    }');
    w('  }');
    w();
  }

  // Container widths
  if (t.container) {
    w('  // MARK: Container widths');
    w('  public enum Container {');
    for (const [key, val] of Object.entries(t.container)) {
      w(`    public static let ${key}: CGFloat = ${val}`);
    }
    w('  }');
    w();
  }

  // Breakpoints
  if (t.breakpoints) {
    w('  // MARK: Breakpoints');
    w('  public enum Breakpoint {');
    for (const [key, val] of Object.entries(t.breakpoints)) {
      w(`    public static let ${key}: CGFloat = ${val}`);
    }
    w('  }');
    w();
  }

  // Focus
  if (t.focus) {
    w('  // MARK: Focus');
    w('  public enum Focus {');
    for (const [key, val] of Object.entries(t.focus)) {
      w(`    public static let ${key}: CGFloat = ${val}`);
    }
    w('  }');
    w();
  }

  // Z-index
  if (t.zIndex) {
    w('  // MARK: Z-Index');
    w('  public enum ZIndex {');
    for (const [key, val] of Object.entries(t.zIndex)) {
      w(`    public static let ${swiftName(key)}: Double = ${val}`);
    }
    w('  }');
    w();
  }

  // Opacity
  if (t.opacity) {
    w('  // MARK: Opacity');
    w('  public enum Opacity {');
    for (const [key, val] of Object.entries(t.opacity)) {
      w(`    public static let ${swiftName(key)}: Double = ${val}`);
    }
    w('  }');
    w();
  }

  // Color Tokens
  w('  // MARK: Color Tokens');
  w('  public enum ColorToken {');
  w();

  // Static colors
  w('    // Static');
  for (const [key, val] of Object.entries(t.colors.static)) {
    w(`    public static let ${key} = ${swiftColorInit(val)}`);
  }
  w();

  // Shared state colors
  w('    // Shared state colors');
  w('    public enum State {');
  const shared = t.colors.shared;
  const sharedPairs = [
    ['success', 'onSuccess'],
    ['warning', 'onWarning'],
    ['error', 'onError'],
  ];
  for (const [color, onColor] of sharedPairs) {
    w(`      public static let ${color} = ${swiftColorInit(shared[color])}`);
    w(`      public static let ${onColor} = ${swiftColorInit(shared[onColor])}`);
    w();
  }
  // Remove trailing empty line
  if (lines[lines.length - 1] === '') lines.pop();
  w('    }');
  w();

  // Mode-aware colors
  for (const mode of ['light', 'dark']) {
    const label = mode.charAt(0).toUpperCase() + mode.slice(1);
    const m = t.colors.modes[mode];

    w(`    // Mode-aware colors (${label})`);
    w(`    public enum ${label} {`);
    // Scalar color props at the mode root (primary, onPrimary, primaryHover, ...)
    for (const [k, v] of Object.entries(m)) {
      if (typeof v === 'string') {
        w(`      public static let ${swiftName(k)} = ${swiftColorInit(v)}`);
      }
    }
    w();

    // Nested groups: text, background, surface, border, state.
    // gradients is deliberately absent — a CSS gradient string has no SwiftUI
    // equivalent, and the apps do not use them. Do not add it here.
    const groups = [
      { key: 'text', label: 'Text' },
      { key: 'background', label: 'Background' },
      { key: 'surface', label: 'Surface' },
      { key: 'border', label: 'Border' },
      { key: 'state', label: 'State' },
      { key: 'category', label: 'Category' },
    ];

    for (const group of groups) {
      const obj = m[group.key];
      if (!obj) continue;
      w(`      public enum ${group.label} {`);
      for (const [k, v] of Object.entries(obj)) {
        w(`        public static let ${swiftName(k)} = ${swiftColorInit(v)}`);
      }
      w('      }');
      w();
    }
    // Remove trailing empty line before closing enum
    if (lines[lines.length - 1] === '') lines.pop();
    w('    }');
    w();
  }

  // Remove trailing empty line
  if (lines[lines.length - 1] === '') lines.pop();
  w('  }');
  w();

  // Mode helpers
  w('  // MARK: - Mode Helpers');
  w();
  w('  /// Pick a value by ColorScheme.');
  w('  public static func pick<T>(_ light: T, _ dark: T, scheme: ColorScheme) -> T {');
  w('    scheme == .dark ? dark : light');
  w('  }');
  w();
  w('  /// Pick a Color by ColorScheme.');
  w('  public static func color(light: Color, dark: Color, scheme: ColorScheme) -> Color {');
  w('    pick(light, dark, scheme: scheme)');
  w('  }');
  w();

  // Common convenience accessors
  w('  /// Convenient accessors for common colors without nesting.');
  w('  public enum Common {');
  w('    public enum OnPrimary {');
  w('      public static func text(_ scheme: ColorScheme) -> Color {');
  w('        DesignTokens.color(');
  w('          light: ColorToken.Light.onPrimary,');
  w('          dark: ColorToken.Dark.onPrimary,');
  w('          scheme: scheme');
  w('        )');
  w('      }');
  w('    }');

  for (const prop of ['primary', 'primaryHover', 'primaryPressed', 'primarySubtle']) {
    w(`    public static func ${prop}(_ scheme: ColorScheme) -> Color {`);
    w(`      DesignTokens.color(light: ColorToken.Light.${prop}, dark: ColorToken.Dark.${prop}, scheme: scheme)`);
    w('    }');
  }
  w();

  // Common.Text
  w('    public enum Text {');
  for (const prop of ['primary', 'secondary', 'tertiary', 'disabled', 'inverse']) {
    w(`      public static func ${prop}(_ scheme: ColorScheme) -> Color {`);
    w(`        DesignTokens.color(light: ColorToken.Light.Text.${prop}, dark: ColorToken.Dark.Text.${prop}, scheme: scheme)`);
    w('      }');
  }
  w('    }');
  w();

  // Common.Background
  w('    public enum Background {');
  for (const prop of ['app', 'muted', 'card', 'disabled']) {
    w(`      public static func ${prop}(_ scheme: ColorScheme) -> Color {`);
    w(`        DesignTokens.color(light: ColorToken.Light.Background.${prop}, dark: ColorToken.Dark.Background.${prop}, scheme: scheme)`);
    w('      }');
  }
  w('    }');
  w();

  // Common.Border
  w('    public enum Border {');
  for (const prop of ['subtle', 'default']) {
    const escaped = swiftName(prop);
    w(`      public static func ${escaped}(_ scheme: ColorScheme) -> Color {`);
    w(`        DesignTokens.color(light: ColorToken.Light.Border.${prop}, dark: ColorToken.Dark.Border.${prop}, scheme: scheme)`);
    w('      }');
  }
  w('    }');
  w();

  // Common.State — mode-aware state colors safe for use as foreground/text
  w('    public enum State {');
  for (const prop of ['success', 'warning', 'error']) {
    w(`      public static func ${prop}(_ scheme: ColorScheme) -> Color {`);
    w(`        DesignTokens.color(light: ColorToken.Light.State.${prop}, dark: ColorToken.Dark.State.${prop}, scheme: scheme)`);
    w('      }');
  }
  w('    }');
  w('  }');
  w();
  for (const line of swiftPalette(t.colors.modes)) w(line);
  w('}');
  w();

  // Color extensions
  w('// MARK: - Color Parsing Helpers');
  w();
  w('public extension Color {');
  w('  /// Initialize a Color from hex strings like "#RRGGBB" or "#AARRGGBB".');
  w('  init(hex: String) {');
  w('    let hex = hex.trimmingCharacters(in: CharacterSet.alphanumerics.inverted)');
  w('    var int: UInt64 = 0');
  w('    Scanner(string: hex).scanHexInt64(&int)');
  w();
  w('    let a, r, g, b: UInt64');
  w('    switch hex.count {');
  w('    case 6:');
  w('      (a, r, g, b) = (255, (int >> 16) & 0xFF, (int >> 8) & 0xFF, int & 0xFF)');
  w('    case 8:');
  w('      (a, r, g, b) = ((int >> 24) & 0xFF, (int >> 16) & 0xFF, (int >> 8) & 0xFF, int & 0xFF)');
  w('    default:');
  w('      (a, r, g, b) = (255, 0, 0, 0)');
  w('    }');
  w();
  w('    self.init(');
  w('      .sRGB,');
  w('      red: Double(r) / 255.0,');
  w('      green: Double(g) / 255.0,');
  w('      blue: Double(b) / 255.0,');
  w('      opacity: Double(a) / 255.0');
  w('    )');
  w('  }');
  w();
  w('  /// Initialize a Color from a CSS-like rgba() string: "rgba(r, g, b, a)".');
  w('  init(rgba: String) {');
  w('    let cleaned = rgba');
  w('      .replacingOccurrences(of: "rgba(", with: "")');
  w('      .replacingOccurrences(of: ")", with: "")');
  w('      .replacingOccurrences(of: " ", with: "")');
  w();
  w('    let parts = cleaned.split(separator: ",").map(String.init)');
  w('    guard parts.count == 4,');
  w('          let r = Double(parts[0]),');
  w('          let g = Double(parts[1]),');
  w('          let b = Double(parts[2]),');
  w('          let a = Double(parts[3]) else {');
  w('      self = .clear');
  w('      return');
  w('    }');
  w();
  w('    self.init(.sRGB, red: r / 255.0, green: g / 255.0, blue: b / 255.0, opacity: a)');
  w('  }');
  w('}');
  w();

  return lines.join('\n');
}

// ============================================================
// KOTLIN / JETPACK COMPOSE GENERATOR (#128)
// ============================================================
//
// One file an Android app copies from a release tag: the same groups as the
// Swift package, and the same omissions (gradients and the marketing scale are
// web only). It needs androidx.compose.ui and androidx.compose.material3, which
// a Compose app already has. android/ compiles it and runs its tests in CI.

// The Material 3 slot each size sits in: the slot whose default size is
// nearest. Every size is in sp, so the system font size scales it wherever it
// is used; the slot is where MaterialTheme carries it.
//   bodySmall 12 · bodyMedium 14 · bodyLarge 16 · titleMedium 16 · headlineSmall 24 · displaySmall 36
const KOTLIN_TEXT_STYLES = {
  xs: 'bodySmall',
  sm: 'bodyMedium',
  base: 'bodyLarge',
  lg: 'titleMedium',
  xl: 'headlineSmall',
  xxl: 'displaySmall',
};

const KOTLIN_KEYWORDS = new Set([
  'as', 'break', 'class', 'continue', 'do', 'else', 'false', 'for', 'fun', 'if', 'in',
  'interface', 'is', 'null', 'object', 'package', 'return', 'super', 'this', 'throw',
  'true', 'try', 'typealias', 'typeof', 'val', 'var', 'when', 'while',
]);
const kotlinName = key => (KOTLIN_KEYWORDS.has(key) ? '`' + key + '`' : key);
const kotlinNum = n => (Number.isInteger(n) ? String(n) : String(n));
const kotlinFloat = n => `${Number.isInteger(n) ? `${n}` : `${n}`}f`;

// "#RRGGBB" or "rgba(r, g, b, a)" as a Compose Color literal, 0xAARRGGBB. Alpha
// is rounded to 8 bits, as a browser rounds it.
function kotlinColor(value) {
  const hex2 = n => Math.round(n).toString(16).padStart(2, '0').toUpperCase();
  if (isRgba(value)) {
    const [r, g, b, a] = value.slice(5, -1).split(',').map(s => Number(s.trim()));
    return `Color(0x${hex2(a * 255)}${hex2(r)}${hex2(g)}${hex2(b)})`;
  }
  const h = value.replace('#', '').toUpperCase();
  if (h.length !== 6) throw new Error(`Cannot write the colour "${value}" for Kotlin`);
  return `Color(0xFF${h})`;
}

function generateKotlin(tokens) {
  const { meta, brand, tokens: t } = tokens;
  const lines = [];
  const w = (line = '') => lines.push(line);
  const sizeKeys = Object.keys(brand.typography.sizes);
  const unmapped = sizeKeys.filter(k => !(k in KOTLIN_TEXT_STYLES));
  if (unmapped.length) throw new Error(`typography.sizes without a Material 3 slot in KOTLIN_TEXT_STYLES: ${unmapped.join(', ')}`);
  const missingLh = sizeKeys.filter(k => !(k in brand.typography.lineHeights));
  if (missingLh.length) throw new Error(`typography.sizes without a lineHeight: ${missingLh.join(', ')}`);

  w(`// IAMJARL design tokens v${meta.version} for Jetpack Compose. Generated from tokens.json by`);
  w('// scripts/build.js: do not edit. Copy it from the release tag your app pins, as the');
  w('// README says under "Android (Jetpack Compose)"; DesignTokens.VERSION is the version.');
  w('// It needs androidx.compose.ui and androidx.compose.material3.');
  w('@file:Suppress("EnumEntryName", "unused")');
  w();
  w('package com.iamjarl.design');
  w();
  w('import androidx.compose.animation.core.CubicBezierEasing');
  w('import androidx.compose.foundation.isSystemInDarkTheme');
  w('import androidx.compose.runtime.Composable');
  w('import androidx.compose.ui.graphics.Color');
  w('import androidx.compose.ui.platform.LocalDensity');
  w('import androidx.compose.ui.text.TextStyle');
  w('import androidx.compose.ui.text.font.FontWeight');
  w('import androidx.compose.ui.unit.Dp');
  w('import androidx.compose.ui.unit.TextUnit');
  w('import androidx.compose.ui.unit.dp');
  w('import androidx.compose.ui.unit.sp');
  w();
  w('/**');
  w(' * The IAMJARL design tokens: the same groups as the Swift package, from the same');
  w(' * tokens.json. Colours that follow the system\'s light or dark setting are in');
  w(' * [Palette]; their two values are in [ColorToken.Light] and [ColorToken.Dark].');
  w(' *');
  w(' *     Text("Start", color = DesignTokens.Palette.Text.primary,');
  w(' *          style = DesignTokens.Typography.Style.lg.textStyle)');
  w(' */');
  w('object DesignTokens {');
  w('    /** The tokens.json version this file was generated from. */');
  w(`    const val VERSION: String = "${meta.version}"`);
  w();

  const dpGroup = (name, obj, doc) => {
    if (doc) w(`    /** ${doc} */`);
    w(`    object ${name} {`);
    for (const [k, v] of Object.entries(obj)) w(`        val ${kotlinName(k)}: Dp = ${kotlinNum(v)}.dp`);
    w('    }');
    w();
  };
  dpGroup('Spacing', t.spacing);
  dpGroup('Radius', t.radius);

  // Typography
  w('    object Typography {');
  w('        /** Sizes in sp, so the system font size scales them. */');
  w('        object Size {');
  for (const [k, v] of Object.entries(brand.typography.sizes)) w(`            val ${kotlinName(k)}: TextUnit = ${kotlinNum(v)}.sp`);
  w('        }');
  w();
  w('        object LineHeight {');
  for (const [k, v] of Object.entries(brand.typography.lineHeights)) w(`            val ${kotlinName(k)}: TextUnit = ${kotlinNum(v)}.sp`);
  w('        }');
  w();
  w('        object Weight {');
  for (const [k, v] of Object.entries(brand.typography.weights)) w(`            val ${kotlinName(k)}: FontWeight = FontWeight(${v})`);
  w('        }');
  w();
  w('        /**');
  w('         * The text scale, as styles in sp that follow the system font size. [material3]');
  w('         * puts each in the Material 3 slot nearest it, so MaterialTheme carries the scale.');
  w('         */');
  w('        enum class Style(val size: TextUnit, val lineHeight: TextUnit, val material3Slot: String) {');
  sizeKeys.forEach((k, i) => w(`            ${k}(Size.${k}, LineHeight.${k}, "${KOTLIN_TEXT_STYLES[k]}")${i === sizeKeys.length - 1 ? ';' : ','}`));
  w();
  w('            val textStyle: TextStyle get() = TextStyle(fontSize = size, lineHeight = lineHeight)');
  w('        }');
  w();
  w('        /**');
  w(`         * Material 3's type scale with the token sizes in their slots: ${sizeKeys.map(k => `${k} ${KOTLIN_TEXT_STYLES[k]}`).join(', ')}.`);
  w('         * Every other property of a slot is Material 3\'s own. Pass it to MaterialTheme.');
  w('         */');
  w('        fun material3(');
  w('            base: androidx.compose.material3.Typography = androidx.compose.material3.Typography(),');
  w('        ): androidx.compose.material3.Typography = base.copy(');
  for (const k of sizeKeys) {
    const slot = KOTLIN_TEXT_STYLES[k];
    w(`            ${slot} = base.${slot}.copy(fontSize = Size.${k}, lineHeight = LineHeight.${k}),`);
  }
  w('        )');
  w();
  const numeralKeys = Object.keys(brand.typography.numerals ?? {});
  w('        /** Numbers that are the interface: timers, counters, readouts. Set one with [numeral]. */');
  w('        enum class Numeral(val size: TextUnit) {');
  numeralKeys.forEach((k, i) => w(`            ${k}(${brand.typography.numerals[k]}.sp)${i === numeralKeys.length - 1 ? ';' : ','}`));
  w('        }');
  w();
  w('        /** How far a numeral may grow with the system font size, as a multiple of its size. */');
  w('        const val numeralMaxScale: Float = 1.5f');
  w();
  w('        /**');
  w('         * A numeral\'s style: tabular digits, so it does not shift sideways as the digits');
  w('         * change, growing with the system font size up to [numeralMaxScale].');
  w('         */');
  w('        @Composable');
  w('        fun numeral(numeral: Numeral, weight: FontWeight = FontWeight.Bold): TextStyle {');
  w('            val fontScale = LocalDensity.current.fontScale');
  w('            val scale = minOf(fontScale, numeralMaxScale)');
  w('            return TextStyle(');
  w('                fontSize = (numeral.size.value * scale / fontScale).sp,');
  w('                fontWeight = weight,');
  w('                fontFeatureSettings = "tnum",');
  w('            )');
  w('        }');
  w('    }');
  w();

  // Shadows
  if (t.shadows) {
    w('    object Shadow {');
    w('        data class Value(val x: Dp, val y: Dp, val blur: Dp, val opacity: Float)');
    w();
    for (const [k, v] of Object.entries(t.shadows)) {
      w(`        val ${kotlinName(k)}: Value = Value(x = ${kotlinNum(v.x)}.dp, y = ${kotlinNum(v.y)}.dp, blur = ${kotlinNum(v.blur)}.dp, opacity = ${kotlinFloat(v.opacity)})`);
    }
    w('    }');
    w();
  }

  // Motion
  if (t.motion) {
    w('    object Motion {');
    w('        /** Milliseconds, as tween() and the animation specs take them. */');
    w('        object Duration {');
    for (const [k, v] of Object.entries(t.motion.duration)) w(`            const val ${kotlinName(k)}: Int = ${v}`);
    w('        }');
    w();
    w('        object Easing {');
    for (const [k, [a, b, c, d]] of Object.entries(t.motion.easing)) {
      w(`            val ${kotlinName(k)}: CubicBezierEasing = CubicBezierEasing(${kotlinFloat(a)}, ${kotlinFloat(b)}, ${kotlinFloat(c)}, ${kotlinFloat(d)})`);
    }
    w('        }');
    w('    }');
    w();
  }

  if (t.container) dpGroup('Container', t.container);
  if (t.breakpoints) dpGroup('Breakpoint', t.breakpoints, 'Widths in dp, for adaptive layouts.');
  if (t.focus) dpGroup('Focus', t.focus);

  if (t.zIndex) {
    w('    /** For Modifier.zIndex(). */');
    w('    object ZIndex {');
    for (const [k, v] of Object.entries(t.zIndex)) w(`        const val ${kotlinName(k)}: Float = ${kotlinFloat(v)}`);
    w('    }');
    w();
  }
  if (t.opacity) {
    w('    object Opacity {');
    for (const [k, v] of Object.entries(t.opacity)) w(`        const val ${kotlinName(k)}: Float = ${kotlinFloat(v)}`);
    w('    }');
    w();
  }

  // Colours
  const colorLine = (indent, k, v) => `${indent}val ${kotlinName(k)}: Color = ${kotlinColor(v)}${isRgba(v) ? ` // ${v}` : ''}`;
  w('    object ColorToken {');
  for (const [k, v] of Object.entries(t.colors.static)) w(colorLine('        ', k, v));
  w();
  w('        /** The shared state fills. Not mode-dependent; pair each with its on- colour. */');
  w('        object State {');
  for (const [k, v] of Object.entries(t.colors.shared)) w(colorLine('            ', k, v));
  w('        }');
  for (const mode of ['light', 'dark']) {
    const m = t.colors.modes[mode];
    w();
    w(`        object ${swiftGroup(mode)} {`);
    for (const [k, v] of Object.entries(m)) if (typeof v === 'string') w(colorLine('            ', k, v));
    // gradients are CSS only, as in the Swift package.
    for (const [g, obj] of Object.entries(m)) {
      if (typeof obj !== 'object' || g === 'gradients') continue;
      w();
      w(`            object ${swiftGroup(g)} {`);
      for (const [k, v] of Object.entries(obj)) w(colorLine('                ', k, v));
      w('            }');
    }
    w('        }');
  }
  w('    }');
  w();
  w('    /** Light or dark by a flag: the choice [adaptive] makes from the system setting. */');
  w('    fun <T> pick(light: T, dark: T, isDark: Boolean): T = if (isDark) dark else light');
  w();
  w('    /** A colour that follows the system\'s light or dark setting, as DesignTokens.adaptive does in SwiftUI. */');
  w('    @Composable');
  w('    fun adaptive(light: Color, dark: Color): Color = pick(light, dark, isSystemInDarkTheme())');
  w();
  w('    /**');
  w('     * Every mode-aware colour, following the system\'s light or dark setting. The');
  w('     * shared state fills are not mode-dependent and stay in [ColorToken.State].');
  w('     */');
  w('    object Palette {');
  const entries = paletteEntries(t.colors.modes);
  const ref = e => e.slice(0, -1).map(swiftGroup).concat(kotlinName(e[e.length - 1])).join('.');
  const getter = (indent, e) =>
    `${indent}val ${kotlinName(e[e.length - 1])}: Color @Composable get() = adaptive(ColorToken.Light.${ref(e)}, ColorToken.Dark.${ref(e)})`;
  for (const e of entries.filter(x => x.length === 1)) w(getter('        ', e));
  for (const g of [...new Set(entries.filter(x => x.length === 2).map(x => x[0]))]) {
    w();
    w(`        object ${swiftGroup(g)} {`);
    for (const e of entries.filter(x => x.length === 2 && x[0] === g)) w(getter('            ', e));
    w('        }');
  }
  w('    }');
  w('}');
  w();
  return lines.join('\n');
}

// The Kotlin tests, next to the Swift package's: every value against the string
// tokens.json holds, in light and in dark, parsed in Kotlin rather than taken
// from the generator, so a wrong conversion fails.
function generateKotlinTests(tokens) {
  const { meta, brand, tokens: t } = tokens;
  const entries = paletteEntries(t.colors.modes);
  const ref = e => e.slice(0, -1).map(swiftGroup).concat(kotlinName(e[e.length - 1])).join('.');
  const head = cls => [
    `// Auto-generated by scripts/build.js from tokens.json v${meta.version}. Do not edit manually.`,
    '',
    'package com.iamjarl.design',
    '',
  ];
  const palette = [
    ...head(),
    'import org.junit.Assert.assertEquals',
    'import org.junit.Test',
    '',
    `/** One check per mode-aware colour (${entries.length}) in light and in dark, and each shared and static colour. */`,
    'class PaletteTests {',
    '    @Test',
    '    fun everyColourIsItsToken() {',
    `        assertEquals("${meta.version}", DesignTokens.VERSION)`,
    ...Object.entries(t.colors.static).map(([k, v]) => `        assertColour("${v}", DesignTokens.ColorToken.${kotlinName(k)}, "static.${k}")`),
    ...Object.entries(t.colors.shared).map(([k, v]) => `        assertColour("${v}", DesignTokens.ColorToken.State.${kotlinName(k)}, "shared.${k}")`),
    ...['light', 'dark'].flatMap(mode => entries.map(e => {
      const v = e.reduce((o, k) => o[k], t.colors.modes[mode]);
      return `        assertColour("${v}", DesignTokens.ColorToken.${swiftGroup(mode)}.${ref(e)}, "${mode}.${e.join('.')}")`;
    })),
    '    }',
    '',
    '    @Test',
    '    fun pickFollowsTheSetting() {',
    '        assertEquals(DesignTokens.ColorToken.Light.primary, DesignTokens.pick(DesignTokens.ColorToken.Light.primary, DesignTokens.ColorToken.Dark.primary, isDark = false))',
    '        assertEquals(DesignTokens.ColorToken.Dark.primary, DesignTokens.pick(DesignTokens.ColorToken.Light.primary, DesignTokens.ColorToken.Dark.primary, isDark = true))',
    '    }',
    '}',
    '',
  ].join('\n');
  const sizeKeys = Object.keys(brand.typography.sizes);
  const scale = [
    ...head(),
    'import androidx.compose.ui.unit.dp',
    'import androidx.compose.ui.unit.sp',
    'import org.junit.Assert.assertEquals',
    'import org.junit.Test',
    '',
    '/** Spacing, radius, type, motion and opacity against tokens.json. */',
    'class ScaleTests {',
    '    @Test',
    '    fun spacingAndRadiusAreDp() {',
    ...Object.entries(t.spacing).map(([k, v]) => `        assertEquals(${kotlinNum(v)}.dp, DesignTokens.Spacing.${kotlinName(k)})`),
    ...Object.entries(t.radius).map(([k, v]) => `        assertEquals(${kotlinNum(v)}.dp, DesignTokens.Radius.${kotlinName(k)})`),
    '    }',
    '',
    '    @Test',
    '    fun typeIsSpInItsMaterial3Slot() {',
    '        val m3 = DesignTokens.Typography.material3()',
    ...sizeKeys.flatMap(k => [
      `        assertEquals(${brand.typography.sizes[k]}.sp, DesignTokens.Typography.Style.${k}.textStyle.fontSize)`,
      `        assertEquals(${brand.typography.lineHeights[k]}.sp, DesignTokens.Typography.Style.${k}.textStyle.lineHeight)`,
      `        assertEquals(${brand.typography.sizes[k]}.sp, m3.${KOTLIN_TEXT_STYLES[k]}.fontSize)`,
      `        assertEquals("${KOTLIN_TEXT_STYLES[k]}", DesignTokens.Typography.Style.${k}.material3Slot)`,
    ]),
    ...Object.entries(brand.typography.numerals ?? {}).map(([k, v]) => `        assertEquals(${v}.sp, DesignTokens.Typography.Numeral.${k}.size)`),
    ...Object.entries(brand.typography.weights).map(([k, v]) => `        assertEquals(${v}, DesignTokens.Typography.Weight.${kotlinName(k)}.weight)`),
    '    }',
    '',
    '    @Test',
    '    fun motionIsMillisecondsAndOpacityAFraction() {',
    ...Object.entries(t.motion.duration).map(([k, v]) => `        assertEquals(${v}, DesignTokens.Motion.Duration.${kotlinName(k)})`),
    ...Object.entries(t.opacity).map(([k, v]) => `        assertEquals(${kotlinFloat(v)}, DesignTokens.Opacity.${kotlinName(k)}, 0f)`),
    ...Object.entries(t.zIndex).map(([k, v]) => `        assertEquals(${kotlinFloat(v)}, DesignTokens.ZIndex.${kotlinName(k)}, 0f)`),
    '    }',
    '}',
    '',
  ].join('\n');
  return { 'PaletteTests.kt': palette, 'ScaleTests.kt': scale };
}

// ============================================================
// CSS GENERATOR
// ============================================================

function generateCSS(tokens, scope = ':root') {
  const { meta, brand, tokens: t } = tokens;
  const lines = [];
  const w = (line = '') => lines.push(line);
  const isShadow = scope === ':host';

  w(`/* IAMJARL Design Tokens v${meta.version}: generated, do not edit */`);
  if (isShadow) {
    w('/* Shadow DOM variant: variables scoped to :host for content scripts */');
  }
  w();
  w(`${scope} {`);

  // Spacing
  w('  /* Spacing */');
  for (const [key, val] of Object.entries(t.spacing)) {
    w(`  --ij-spacing-${key}: ${val}px;`);
  }
  w();

  // Radius
  w('  /* Radius */');
  for (const [key, val] of Object.entries(t.radius)) {
    w(`  --ij-radius-${key}: ${val}px;`);
  }
  w();

  // Typography
  w('  /* Typography */');
  w(`  --ij-font-ui: ${brand.typography.family.ui};`);
  w(`  --ij-font-mono: ${brand.typography.family.mono};`);
  w();
  for (const [key, val] of Object.entries(brand.typography.sizes)) {
    w(`  --ij-font-size-${key}: ${val}px;`);
  }
  for (const [key, val] of Object.entries(brand.typography.numerals ?? {})) {
    w(`  --ij-font-size-numeral-${key}: ${val}px;`);
  }
  w();
  for (const [key, val] of Object.entries(brand.typography.lineHeights)) {
    w(`  --ij-line-height-${key}: ${val}px;`);
  }
  w();
  for (const [key, val] of Object.entries(brand.typography.weights)) {
    w(`  --ij-font-weight-${key}: ${val};`);
  }
  w();

  // Shadows
  if (t.shadows) {
    w('  /* Shadows */');
    for (const [key, val] of Object.entries(t.shadows)) {
      w(`  --ij-shadow-${key}: ${val.x}px ${val.y}px ${val.blur}px rgba(0, 0, 0, ${val.opacity});`);
    }
    w();
  }

  // Motion
  if (t.motion) {
    w('  /* Motion: duration */');
    for (const [key, val] of Object.entries(t.motion.duration)) {
      w(`  --ij-duration-${key}: ${val}ms;`);
    }
    w();
    w('  /* Motion: easing */');
    for (const [key, val] of Object.entries(t.motion.easing)) {
      w(`  --ij-easing-${key}: cubic-bezier(${val.join(', ')});`);
    }
    w();
  }

  // Breakpoints
  if (t.breakpoints) {
    w('  /* Breakpoints (for JS / SCSS use; CSS media queries need literal px values) */');
    for (const [key, val] of Object.entries(t.breakpoints)) {
      w(`  --ij-breakpoint-${key}: ${val}px;`);
    }
    w();
  }

  // Container widths
  if (t.container) {
    w('  /* Container max-widths */');
    for (const [key, val] of Object.entries(t.container)) {
      w(`  --ij-container-${camelToKebab(key)}: ${val}px;`);
    }
    w();
  }

  // Marketing scale (#65): web only, fluid between two viewport widths
  if (t.marketing) {
    w('  /* Marketing scale (web only): fluid type and space for marketing pages */');
    for (const line of marketingCssLines(t.marketing, '  ')) w(line);
    w();
  }

  // Focus
  if (t.focus) {
    w('  /* Focus ring */');
    for (const [key, val] of Object.entries(t.focus)) {
      w(`  --ij-focus-${camelToKebab(key)}: ${val}px;`);
    }
    w();
  }

  // Z-index
  if (t.zIndex) {
    w('  /* Z-index */');
    for (const [key, val] of Object.entries(t.zIndex)) {
      w(`  --ij-z-${camelToKebab(key)}: ${val};`);
    }
    w();
  }

  // Opacity
  if (t.opacity) {
    w('  /* Opacity */');
    for (const [key, val] of Object.entries(t.opacity)) {
      w(`  --ij-opacity-${camelToKebab(key)}: ${val};`);
    }
    w();
  }

  // Static colors
  w('  /* Static colors */');
  for (const [key, val] of Object.entries(t.colors.static)) {
    w(`  --ij-color-${camelToKebab(key)}: ${val};`);
  }
  w();

  // Shared state colors
  w('  /* Shared state colors */');
  for (const [key, val] of Object.entries(t.colors.shared)) {
    w(`  --ij-color-${camelToKebab(key)}: ${val};`);
  }
  w();

  // Light mode colors (default)
  const light = t.colors.modes.light;
  const dark = t.colors.modes.dark;
  w('  /* Mode colors (light default) */');
  for (const line of modeColorLines(light, '  ')) w(line);

  w('}');
  w();

  // Dark mode
  w('@media (prefers-color-scheme: dark) {');
  w(`  ${scope} {`);
  for (const line of modeColorLines(dark, '    ')) w(line);
  w('  }');
  w('}');
  w();

  // Explicit class overrides
  w('/* Explicit class overrides for manual mode switching */');
  w('.light {');
  for (const line of modeColorLines(light, '  ')) w(line);
  w('}');
  w();
  w('.dark {');
  for (const line of modeColorLines(dark, '  ')) w(line);
  w('}');
  w();

  return lines.join('\n');
}


// A size that grows with the viewport from min px at viewport.min to max px at
// viewport.max, and holds outside it. In rem, so a visitor's own text size
// still scales it.
function fluid(min, max, { min: vmin, max: vmax }) {
  if (min === max) return `${+(min / 16).toFixed(4)}rem`;
  const slope = (max - min) / (vmax - vmin);
  const intercept = min - slope * vmin;
  const r = n => +n.toFixed(4);
  return `clamp(${r(min / 16)}rem, ${r(intercept / 16)}rem + ${r(slope * 100)}vw, ${r(max / 16)}rem)`;
}

// The marketing scale (#65), separate from the app scale: a site's headlines,
// body and section rhythm. Web only, so the Swift package has none of it.
function marketingCssLines(m, indent) {
  const lines = [];
  for (const [k, v] of Object.entries(m.type)) {
    lines.push(`${indent}--ij-mkt-${k}-size: ${fluid(v.min, v.max, m.viewport)};`);
    lines.push(`${indent}--ij-mkt-${k}-leading: ${v.leading};`);
    lines.push(`${indent}--ij-mkt-${k}-tracking: ${v.tracking}em;`);
  }
  for (const [k, v] of Object.entries(m.space)) lines.push(`${indent}--ij-mkt-space-${k}: ${fluid(v.min, v.max, m.viewport)};`);
  for (const [k, v] of Object.entries(m.width)) lines.push(`${indent}--ij-mkt-width-${k}: ${v}px;`);
  return lines;
}


// ============================================================
// TYPESCRIPT GENERATOR
// ============================================================

function generateTS(tokens) {
  const { meta, brand, tokens: t } = tokens;
  const lines = [];
  const w = (line = '') => lines.push(line);

  w(`// IAMJARL Design Tokens v${meta.version}: generated, do not edit`);
  w();
  w(`export const meta = ${JSON.stringify({ name: meta.name, version: meta.version })} as const;`);
  w();
  w(`export const spacing = ${JSON.stringify(t.spacing)} as const;`);
  w();
  w(`export const radius = ${JSON.stringify(t.radius)} as const;`);
  w();
  w(`export const typography = ${JSON.stringify({
    family: brand.typography.family,
    weights: brand.typography.weights,
    sizes: brand.typography.sizes,
    lineHeights: brand.typography.lineHeights,
    numerals: brand.typography.numerals,
  }, null, 2)} as const;`);
  w();
  w(`export const icons = ${JSON.stringify({
    library: brand.icons.library,
    defaultWeight: brand.icons.defaultWeight,
    weightsAllowed: brand.icons.weightsAllowed,
    defaultSizes: brand.icons.defaultSizes,
  }, null, 2)} as const;`);
  w();

  w('export const colors = {');
  w(`  static: ${JSON.stringify(t.colors.static)},`);
  w(`  shared: ${JSON.stringify(t.colors.shared)},`);
  w(`  light: ${JSON.stringify(t.colors.modes.light, null, 4).split('\n').map((l, i) => i === 0 ? l : '  ' + l).join('\n')},`);
  w(`  dark: ${JSON.stringify(t.colors.modes.dark, null, 4).split('\n').map((l, i) => i === 0 ? l : '  ' + l).join('\n')},`);
  w('} as const;');
  w();

  w('export type ColorMode = "light" | "dark";');
  w();
  w('/** Get mode-aware colors */');
  w('export function modeColors(mode: ColorMode) {');
  w('  return colors[mode];');
  w('}');
  w();

  // Shadows
  if (t.shadows) {
    w(`export const shadows = ${JSON.stringify(t.shadows, null, 2)} as const;`);
    w();
    w('/** Format a shadow token as a CSS box-shadow string */');
    w('export function shadowCss(name: keyof typeof shadows): string {');
    w('  const s = shadows[name];');
    w('  return `${s.x}px ${s.y}px ${s.blur}px rgba(0, 0, 0, ${s.opacity})`;');
    w('}');
    w();
  }

  // Motion
  if (t.motion) {
    w(`export const motion = ${JSON.stringify(t.motion, null, 2)} as const;`);
    w();
    w('/** Format an easing token as a CSS cubic-bezier string */');
    w('export function easingCss(name: keyof typeof motion.easing): string {');
    w('  return `cubic-bezier(${motion.easing[name].join(", ")})`;');
    w('}');
    w();
  }

  // Container widths
  if (t.container) {
    w(`export const container = ${JSON.stringify(t.container)} as const;`);
    w();
  }
  if (t.marketing) {
    w(`export const marketing = ${JSON.stringify(t.marketing)} as const;`);
    w();
  }

  // Breakpoints
  if (t.breakpoints) {
    w(`export const breakpoints = ${JSON.stringify(t.breakpoints)} as const;`);
    w();
  }

  // Focus
  if (t.focus) {
    w(`export const focus = ${JSON.stringify(t.focus)} as const;`);
    w();
  }

  // Z-index
  if (t.zIndex) {
    w(`export const zIndex = ${JSON.stringify(t.zIndex)} as const;`);
    w();
  }

  // Opacity
  if (t.opacity) {
    w(`export const opacity = ${JSON.stringify(t.opacity)} as const;`);
    w();
  }

  // Named type aliases for ergonomic consumer use
  w('// Type aliases');
  w('export type Spacing = typeof spacing;');
  w('export type SpacingKey = keyof Spacing;');
  w('export type Radius = typeof radius;');
  w('export type RadiusKey = keyof Radius;');
  w('export type Typography = typeof typography;');
  w('export type FontSize = keyof Typography["sizes"];');
  w('export type FontWeight = keyof Typography["weights"];');
  w('export type LineHeight = keyof Typography["lineHeights"];');
  w('export type Numeral = keyof Typography["numerals"];');
  w('export type ThemeColors = typeof colors.light;');
  w('export type StaticColors = typeof colors.static;');
  w('export type SharedColors = typeof colors.shared;');
  if (t.shadows) {
    w('export type Shadows = typeof shadows;');
    w('export type ShadowKey = keyof Shadows;');
  }
  if (t.motion) {
    w('export type Motion = typeof motion;');
    w('export type DurationKey = keyof Motion["duration"];');
    w('export type EasingKey = keyof Motion["easing"];');
  }
  if (t.container) {
    w('export type Container = typeof container;');
  }
  if (t.marketing) {
    w('export type Marketing = typeof marketing;');
  }
  if (t.breakpoints) {
    w('export type Breakpoints = typeof breakpoints;');
    w('export type BreakpointKey = keyof Breakpoints;');
  }
  if (t.focus) {
    w('export type Focus = typeof focus;');
  }
  if (t.zIndex) {
    w('export type ZIndex = typeof zIndex;');
    w('export type ZIndexKey = keyof ZIndex;');
  }
  if (t.opacity) {
    w('export type Opacity = typeof opacity;');
    w('export type OpacityKey = keyof Opacity;');
  }
  w();

  return lines.join('\n');
}

// ============================================================
// JAVASCRIPT (ESM) GENERATOR — strips types from TS output
// ============================================================

function generateJS(tokens) {
  const { meta, brand, tokens: t } = tokens;
  const lines = [];
  const w = (line = '') => lines.push(line);

  w(`// IAMJARL Design Tokens v${meta.version}: generated, do not edit`);
  w();
  w(`export const meta = ${JSON.stringify({ name: meta.name, version: meta.version })};`);
  w();
  w(`export const spacing = ${JSON.stringify(t.spacing)};`);
  w();
  w(`export const radius = ${JSON.stringify(t.radius)};`);
  w();
  w(`export const typography = ${JSON.stringify({
    family: brand.typography.family,
    weights: brand.typography.weights,
    sizes: brand.typography.sizes,
    lineHeights: brand.typography.lineHeights,
    numerals: brand.typography.numerals,
  })};`);
  w();
  w(`export const icons = ${JSON.stringify({
    library: brand.icons.library,
    defaultWeight: brand.icons.defaultWeight,
    weightsAllowed: brand.icons.weightsAllowed,
    defaultSizes: brand.icons.defaultSizes,
  })};`);
  w();
  w(`export const colors = ${JSON.stringify({
    static: t.colors.static,
    shared: t.colors.shared,
    light: t.colors.modes.light,
    dark: t.colors.modes.dark,
  })};`);
  w();
  w('export function modeColors(mode) { return colors[mode]; }');
  w();
  if (t.shadows) {
    w(`export const shadows = ${JSON.stringify(t.shadows)};`);
    w('export function shadowCss(name) {');
    w('  const s = shadows[name];');
    w('  return `${s.x}px ${s.y}px ${s.blur}px rgba(0, 0, 0, ${s.opacity})`;');
    w('}');
    w();
  }
  if (t.motion) {
    w(`export const motion = ${JSON.stringify(t.motion)};`);
    w('export function easingCss(name) {');
    w('  return `cubic-bezier(${motion.easing[name].join(", ")})`;');
    w('}');
    w();
  }
  if (t.container) {
    w(`export const container = ${JSON.stringify(t.container)};`);
    w();
  }
  if (t.marketing) {
    w(`export const marketing = ${JSON.stringify(t.marketing)};`);
    w();
  }
  if (t.breakpoints) {
    w(`export const breakpoints = ${JSON.stringify(t.breakpoints)};`);
    w();
  }
  if (t.focus) {
    w(`export const focus = ${JSON.stringify(t.focus)};`);
    w();
  }
  if (t.zIndex) {
    w(`export const zIndex = ${JSON.stringify(t.zIndex)};`);
    w();
  }
  if (t.opacity) {
    w(`export const opacity = ${JSON.stringify(t.opacity)};`);
    w();
  }
  return lines.join('\n');
}

// ============================================================
// TYPESCRIPT DECLARATIONS (.d.ts)
// ============================================================

function generateDTS(tokens) {
  const { meta, brand, tokens: t } = tokens;
  const lines = [];
  const w = (line = '') => lines.push(line);

  w(`// IAMJARL Design Tokens v${meta.version}: generated, do not edit`);
  w();
  w(`export declare const meta: { readonly name: string; readonly version: string };`);
  w();
  w(`export declare const spacing: ${JSON.stringify(t.spacing)};`);
  w(`export declare const radius: ${JSON.stringify(t.radius)};`);
  w(`export declare const typography: ${JSON.stringify({
    family: brand.typography.family,
    weights: brand.typography.weights,
    sizes: brand.typography.sizes,
    lineHeights: brand.typography.lineHeights,
    numerals: brand.typography.numerals,
  })};`);
  w(`export declare const icons: ${JSON.stringify({
    library: brand.icons.library,
    defaultWeight: brand.icons.defaultWeight,
    weightsAllowed: brand.icons.weightsAllowed,
    defaultSizes: brand.icons.defaultSizes,
  })};`);
  w(`export declare const colors: ${JSON.stringify({
    static: t.colors.static,
    shared: t.colors.shared,
    light: t.colors.modes.light,
    dark: t.colors.modes.dark,
  })};`);
  w();
  w('export type ColorMode = "light" | "dark";');
  w('export declare function modeColors(mode: ColorMode): typeof colors.light;');
  w();
  if (t.shadows) {
    w(`export declare const shadows: ${JSON.stringify(t.shadows)};`);
    w('export declare function shadowCss(name: keyof typeof shadows): string;');
  }
  if (t.motion) {
    w(`export declare const motion: ${JSON.stringify(t.motion)};`);
    w('export declare function easingCss(name: keyof typeof motion.easing): string;');
  }
  if (t.container) {
    w(`export declare const container: ${JSON.stringify(t.container)};`);
  }
  if (t.marketing) {
    w(`export declare const marketing: ${JSON.stringify(t.marketing)};`);
  }
  if (t.breakpoints) {
    w(`export declare const breakpoints: ${JSON.stringify(t.breakpoints)};`);
  }
  if (t.focus) {
    w(`export declare const focus: ${JSON.stringify(t.focus)};`);
  }
  if (t.zIndex) {
    w(`export declare const zIndex: ${JSON.stringify(t.zIndex)};`);
  }
  if (t.opacity) {
    w(`export declare const opacity: ${JSON.stringify(t.opacity)};`);
  }
  w();
  // Type aliases
  w('export type Spacing = typeof spacing;');
  w('export type SpacingKey = keyof Spacing;');
  w('export type Radius = typeof radius;');
  w('export type RadiusKey = keyof Radius;');
  w('export type Typography = typeof typography;');
  w('export type FontSize = keyof Typography["sizes"];');
  w('export type FontWeight = keyof Typography["weights"];');
  w('export type LineHeight = keyof Typography["lineHeights"];');
  w('export type Numeral = keyof Typography["numerals"];');
  w('export type ThemeColors = typeof colors.light;');
  w('export type StaticColors = typeof colors.static;');
  w('export type SharedColors = typeof colors.shared;');
  if (t.shadows) {
    w('export type Shadows = typeof shadows;');
    w('export type ShadowKey = keyof Shadows;');
  }
  if (t.motion) {
    w('export type Motion = typeof motion;');
    w('export type DurationKey = keyof Motion["duration"];');
    w('export type EasingKey = keyof Motion["easing"];');
  }
  if (t.container) {
    w('export type Container = typeof container;');
  }
  if (t.marketing) {
    w('export type Marketing = typeof marketing;');
  }
  if (t.breakpoints) {
    w('export type Breakpoints = typeof breakpoints;');
    w('export type BreakpointKey = keyof Breakpoints;');
  }
  if (t.focus) {
    w('export type Focus = typeof focus;');
  }
  if (t.zIndex) {
    w('export type ZIndex = typeof zIndex;');
    w('export type ZIndexKey = keyof ZIndex;');
  }
  if (t.opacity) {
    w('export type Opacity = typeof opacity;');
    w('export type OpacityKey = keyof Opacity;');
  }
  w();
  return lines.join('\n');
}

// ============================================================
// COMPONENTS
// ============================================================

// Both components ship as ONE self-contained ESM file each: a single script
// tag, no module resolution on the CDN, and no runtime fetch that could fail or
// hit CORS. Sources stay separate files so the pure logic can be tested without
// a DOM.
const componentSrc = name => fs.readFileSync(path.join(ROOT, 'components', name), 'utf-8');

// Inline a module: drop its local imports, keep everything else.
const inline = code =>
  code
    .split('\n')
    .filter(line => !/^import .* from '\.\/.*';$/.test(line))
    .join('\n')
    .replace(/^export (const|function|class) /gm, '$1 ');

// The footer reads seven fields and nothing else — it never touches
// `categories`, `platform` or `consumes`. Inlining the whole registry shipped
// those to every visitor, and once families declared an accent, that meant
// colour data in a component that cannot use colour. Project it down.
const FOOTER_FIELDS = ['id', 'name', 'url', 'category', 'status', 'listed', 'always'];

function footerRegistry(registry) {
  return {
    apps: registry.apps.map(app =>
      Object.fromEntries(
        FOOTER_FIELDS.filter(k => app[k] !== undefined).map(k => [k, app[k]])
      )
    ),
  };
}

function generateComponent(tokens) {
  const registry = JSON.parse(fs.readFileSync(path.join(ROOT, 'apps.json'), 'utf-8'));
  return [
    `// IAMJARL <ij-footer> v${tokens.meta.version}: generated, do not edit`,
    `// Sources: components/select-links.js, components/labels.js, components/ij-footer.js, apps.json`,
    '',
    `const REGISTRY = ${JSON.stringify(footerRegistry(registry), null, 2)};`,
    '',
    inline(componentSrc('select-links.js')).trim(),
    '',
    inline(componentSrc('labels.js')).trim(),
    '',
    inline(componentSrc('ij-footer.js')).trim(),
    '',
  ].join('\n');
}

// The badges' widths at Apple's 40 px height, read from the files so a
// fragment reserves the right space and nothing shifts when the image lands.
function badgeWidths() {
  const dir = path.join(ROOT, 'badges');
  const out = {};
  for (const f of fs.readdirSync(dir)) {
    const buf = fs.readFileSync(path.join(dir, f));
    if (f.endsWith('.svg')) {
      // Apple's files state a size; Google Play's only a viewBox, "0 0 238.96 70.87".
      const svg = buf.toString('utf-8');
      const m = svg.match(/<svg[^>]*\swidth="([\d.]+)"[^>]*\sheight="([\d.]+)"/) ?? svg.match(/<svg[^>]*\sviewBox="0 0 ([\d.]+) ([\d.]+)"/);
      if (m) out[f] = (Number(m[1]) / Number(m[2])) * 40;
    } else if (f.endsWith('.png')) {
      out[f] = (buf.readUInt32BE(16) / buf.readUInt32BE(20)) * 40;
    }
  }
  return out;
}

const storeApps = registry => registry.apps.filter(a => a.status === 'shipped' && a.store);
const GITHUB_REPO = 'JarlLyng/iamjarl-design';

// <ij-store-cta>, one file, with the store facts it needs inlined — the same
// shape as the footer, and for the same reason: no runtime fetch of apps.json.
function generateStoreCta(tokens) {
  const registry = JSON.parse(fs.readFileSync(path.join(ROOT, 'apps.json'), 'utf-8'));
  const projected = { apps: storeApps(registry).map(a => ({ id: a.id, name: a.name, store: a.store, play: a.play })) };
  return [
    `// IAMJARL <ij-store-cta> v${tokens.meta.version}: generated, do not edit`,
    `// Sources: components/store.js, components/ij-store-cta.js, apps.json, badges/`,
    '',
    `const REGISTRY = ${JSON.stringify(projected, null, 2)};`,
    '',
    `const BADGE_WIDTHS = ${JSON.stringify(badgeWidths(), null, 2)};`,
    '',
    inline(componentSrc('store.js')).trim(),
    '',
    inline(componentSrc('ij-store-cta.js')).trim(),
    '',
  ].join('\n');
}

// The store fragments, per app and page locale: the badge with its facts line
// once per placement and tone, the nav's text link, the JSON-LD Offer, the
// README's store block, and Safari's Smart App Banner where there is an iPhone
// app. Badges load from the
// site's own copy of the release, at /assets/iamjarl-design@vX.Y.Z/badges/, the
// path the README's copy recipe uses (#104): a live site serves the design
// system from its own origin (#100), so a badge from jsDelivr was the one
// third-party request left on a self-hosted page.
//
// Every variant is a file of its own because most of the portfolio's sites have
// no build step: they paste a fragment by hand, so the served HTML is only right
// without JavaScript if the pasted file already is (#63).
async function generateStoreFragments(tokens) {
  const registry = JSON.parse(fs.readFileSync(path.join(ROOT, 'apps.json'), 'utf-8'));
  const store = await import(pathToFileURL(path.join(ROOT, 'components', 'store.js')).href);
  const widths = badgeWidths();
  const badges = {
    base: `/assets/iamjarl-design@v${tokens.meta.version}/badges/`,
    width: f => {
      if (!(f in widths)) throw new Error(`No badge file badges/${f}`);
      return widths[f];
    },
  };
  // A README has no origin of its own to serve a copy from, so its block takes
  // the badge from this repo on GitHub, at the release's tag (#107): the README
  // loads it from the host it is already on, the tag never changes under a
  // pasted block, and the comment's version and the badge's agree. Apple's
  // Marketing Tools URLs are official too, but carry no version and have moved
  // host once already, and Google publishes no embed URL for its badge.
  const readmeBadges = { ...badges, base: `https://raw.githubusercontent.com/${GITHUB_REPO}/v${tokens.meta.version}/badges/` };
  const out = [];
  for (const app of storeApps(registry)) {
    for (const code of app.store.locales) {
      const head = (what, ...variant) => `<!-- IAMJARL ${what} for ${app.name} (${[code, ...variant].filter(Boolean).join(', ')}). ` +
        `Generated from apps.json, v${tokens.meta.version}. Do not edit. -->`;
      for (const placement of store.PLACEMENTS) {
        for (const tone of [undefined, ...store.TONES]) {
          // Two stores' badges are black in every tone (#127), so the three files
          // are the same, first line too: dist/vendor.mjs reads the tone off the
          // badge, and may take any of them.
          out.push([store.fragmentName(app.id, code, { placement, tone }),
            `${head('store button', placement, app.play ? undefined : tone)}\n${store.badgeHtml(app, code, { placement, tone, badges })}\n`]);
        }
      }
      out.push([`${app.id}.${code}.nav.html`, `${head('nav call to action')}\n${store.navLinkHtml(app, code)}\n`]);
      out.push([`${app.id}.${code}.offer.json`, `${JSON.stringify(store.appOffers(app, code), null, 2)}\n`]);
      out.push([`${app.id}.${code}.readme.md`, `${head('README store block')}\n${store.readmeHtml(app, code, { badges: readmeBadges })}\n`]);
    }
    const banner = store.smartBannerHtml(app, registry);
    if (banner) out.push([`${app.id}.head.html`, `<!-- Smart App Banner for ${app.name}: put in <head>. Generated, do not edit. -->\n${banner}\n`]);
  }
  return out;
}

// The marketing kit's stylesheet (#65), from kit/kit.css with the version on
// top, so a pinned copy says which release it came from.
function generateKitCss(tokens) {
  const src = fs.readFileSync(path.join(ROOT, 'kit', 'kit.css'), 'utf-8');
  return `/* IAMJARL marketing kit v${tokens.meta.version}: generated from kit/kit.css, do not edit */\n${src}`;
}

// The kit's motion, the same way: one small module, no dependencies.
function generateKitJs(tokens) {
  const src = fs.readFileSync(path.join(ROOT, 'kit', 'kit.js'), 'utf-8');
  return `// IAMJARL marketing kit v${tokens.meta.version}: generated from kit/kit.js, do not edit\n${src}`;
}

// The drawings (#75), from their descriptions in kit/drawings/: one SVG file
// each in dist/drawings/<app>/, to inline in a page, and the same SVG written
// into the kit's example page, so the files and the page cannot drift apart.
async function generateDrawings(tokens) {
  const { renderDrawing } = await import(pathToFileURL(path.join(ROOT, 'kit', 'drawings', 'render.js')).href);
  const { ITS_MONO_DRAWINGS } = await import(pathToFileURL(path.join(ROOT, 'kit', 'drawings', 'its-mono-yo.js')).href);
  const files = [], inline = {};
  // One set per app: its files in dist/drawings/<app>/, named without the prefix.
  for (const [app, name, source, set] of [['its-mono-yo', 'It\'s mono', 'its-mono-yo.js', ITS_MONO_DRAWINGS]]) {
    for (const d of set) {
      const svg = renderDrawing(d);
      files.push([`${app}/${d.id.replace(new RegExp(`^${app}-`), '')}.svg`,
        `<!-- IAMJARL drawing for ${name}: ${d.title}. For ${d.use.charAt(0).toLowerCase()}${d.use.slice(1)}. ` +
        `Generated from kit/drawings/${source}, v${tokens.meta.version}. Inline it in the page; do not edit. -->\n${svg}\n`]);
      inline[`drawing:${d.id}`] = svg;
    }
  }
  return { files, inline };
}

// Photo scenes with the one magenta line (#90): the line drawn on the photo by
// hand, in an SVG the size of the photo that crops as the photo does. One file
// per scene with a line in dist/scenes/<app>/, and the same SVG written into
// the kit's example page.
async function generateScenes(tokens) {
  const { SCENES } = await import(pathToFileURL(path.join(ROOT, 'kit', 'scenes.js')).href);
  const { loosePath } = await import(pathToFileURL(path.join(ROOT, 'kit', 'loose.js')).href);
  const files = [], inline = {};
  for (const s of SCENES.filter(x => x.line)) {
    const [w, h] = s.photo.size;
    const svg = [
      `<svg class="ij-scene__line" viewBox="0 0 ${w} ${h}" preserveAspectRatio="xMidYMid slice" aria-hidden="true" focusable="false">`,
      `  <path class="ij-loose" d="${loosePath(s.line, { seed: s.seed, wobble: 3, step: 40 })}"/>`,
      `</svg>`,
    ].join('\n');
    files.push([`${s.app}/${s.id.replace(new RegExp(`^${s.app.split('-')[0]}-`), '')}.svg`,
      `<!-- IAMJARL scene line for ${s.app}: ${s.title}. On the photo https://unsplash.com/photos/${s.photo.unsplash} ` +
      `(${s.photo.by}, Unsplash License)${s.mirrored ? ', shown mirrored with .ij-scene__photo--mirrored' : ''}. ` +
      `Generated from kit/scenes.js, v${tokens.meta.version}. Inline it in the .ij-scene after the photo; do not edit. -->\n${svg}\n`]);
    inline[`scene-line:${s.id}`] = svg;
  }
  // Wean's plan in the example, as Wean now shows it: a week-by-week table from
  // its own maths for 10 a day at 10% a week (lib/taper-plan.ts), the weeks with
  // the same allowance joined.
  const values = weanTaperExample(10, 10);
  const runs = [];
  values.forEach((v, i) => (runs.length && runs.at(-1).v === v ? runs.at(-1).to = i + 1 : runs.push({ v, from: i + 1, to: i + 1 })));
  inline['plan:wean-example'] = [
    `<table class="ij-data">`,
    ...runs.map(r => `  <tr><th scope="row">${r.from === r.to ? `Week ${r.from}` : `Weeks ${r.from}–${r.to}`}</th><td class="ij-num">${r.v} a day</td></tr>`),
    `</table>`,
  ].join('\n');
  inline['plan:wean-example-text'] = `An example, not a plan: 10 a day at 10% a week, in whole pouches, over ${values.length} weeks.`;
  return { files, inline };
}

// The TonVault example's waveforms (#91). TonVault feeds wavePath the peaks
// of real samples on a card; the example has no card, so it synthesises four
// sounds a Tonverk card holds (a kick, a snare, a hat and a pad) from their
// physics, deterministically, and draws them the same way.
async function exampleWaves() {
  const { peaksOf, wavePath } = await import(pathToFileURL(path.join(ROOT, 'kit', 'wave.js')).href);
  let seed = 7;
  const noise = () => ((seed = (seed * 16807) % 2147483647) / 2147483647) * 2 - 1;
  const RATE = 8000;
  const sound = (seconds, f) => Array.from({ length: Math.round(seconds * RATE) }, (_, i) => f(i / RATE));
  const sounds = {
    kick: sound(0.6, t => Math.sin(2 * Math.PI * (45 * t + 90 * (1 - Math.exp(-t * 28)) / 28)) * Math.exp(-t * 6) * Math.min(1, t * 400)),
    snare: sound(0.45, t => (0.55 * noise() + 0.45 * Math.sin(2 * Math.PI * 190 * t)) * Math.exp(-t * 11) * Math.min(1, t * 600)),
    hat: sound(0.18, t => noise() * Math.exp(-t * 30) * Math.min(1, t * 900)),
    pad: sound(3.2, t => (Math.sin(2 * Math.PI * 110 * t) + 0.6 * Math.sin(2 * Math.PI * 110.7 * t) + 0.3 * Math.sin(2 * Math.PI * 220.4 * t))
      * Math.min(1, t / 0.9) * Math.min(1, (3.2 - t) / 0.8) * (0.8 + 0.2 * Math.sin(2 * Math.PI * 0.6 * t))),
  };
  // The hero's signature is a beat, two bars at 120 BPM: a kick on one and
  // three, a snare on two and four, a hat on every eighth.
  const beat = sound(4, t => {
    let v = 0;
    for (const start of [0, 1]) { const d = (t - start) % 2; if (d >= 0 && d < 0.6) v += Math.sin(2 * Math.PI * (45 * d + 90 * (1 - Math.exp(-d * 28)) / 28)) * Math.exp(-d * 6); }
    for (const start of [0.5, 1.5]) { const d = (t - start) % 2; if (d >= 0 && d < 0.45) v += 0.8 * (0.55 * noise() + 0.45 * Math.sin(2 * Math.PI * 190 * d)) * Math.exp(-d * 11); }
    const h = t % 0.25; v += 0.35 * noise() * Math.exp(-h * 30);
    return v;
  });
  const svg = (peaks, w, h, label) => [
    `<svg class="ij-wave" viewBox="0 0 ${w} ${h}" role="img" aria-label="${label}">`,
    `  <path d="${wavePath(peaks, { width: w, height: h })}"/>`,
    `</svg>`,
  ].join('\n');
  return {
    'wave:tonvault-hero': svg(peaksOf(beat, 240), 960, 120, 'The waveform of a two-bar beat: kicks, snares and hats'),
    'wave:tonvault-kick': svg(peaksOf(sounds.kick, 64), 320, 64, 'The waveform of a kick: a sharp attack and a long decay'),
    'wave:tonvault-snare': svg(peaksOf(sounds.snare, 64), 320, 64, 'The waveform of a snare: a sharp attack and a short, noisy decay'),
    'wave:tonvault-hat': svg(peaksOf(sounds.hat, 64), 320, 64, 'The waveform of a closed hat: a click and almost nothing after'),
    'wave:tonvault-pad': svg(peaksOf(sounds.pad, 64), 320, 64, 'The waveform of a pad: a slow swell and a long sustain'),
  };
}

// Wean's taper for the example, as lib/taper-plan.ts computes it.
function weanTaperExample(baseline, percent) {
  const out = [];
  for (let week = 0; week < 520; week++) {
    const allowance = Math.max(0, Math.min(baseline, Math.round(baseline * (1 - percent / 100) ** week * 10) / 10));
    const shown = Math.floor(allowance);
    out.push(shown);
    if (shown === 0) break;
  }
  return out;
}

// Writes generated pieces into a hand-written page between markers:
// <!-- name -->…<!-- /name -->, the same way the README's pins are kept true.
function writeExamplePage(file, pieces) {
  const html = fs.readFileSync(file, 'utf-8');
  let next = html;
  for (const [name, content] of Object.entries(pieces)) {
    const [kind] = name.split(':');
    const re = new RegExp(`(<!-- ${name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')} -->)[\\s\\S]*?(<!-- /${kind} -->)`, 'g');
    next = next.replace(re, `$1${content.includes('\n') ? `\n${content}\n` : content}$2`);
  }
  if (next !== html) {
    fs.writeFileSync(file, next, 'utf-8');
    console.log(`  ✓ ${path.relative(ROOT, file)} (generated pieces)`);
  }
}

// docs/readme-example.md shows a README's first screen with a store block
// pasted in (#107). The build pastes it again, the way writeReadmePins keeps the
// README's pins, so the example always shows this release's block.
function writeReadmeExample(storeFragments) {
  const file = path.join(ROOT, 'docs', 'readme-example.md');
  const md = fs.readFileSync(file, 'utf-8');
  const blocks = new Map(storeFragments.filter(([f]) => f.endsWith('.readme.md'))
    .map(([, block]) => [block.split('\n')[0].replace(/ Generated from .*$/, ''), block.trimEnd()]));
  const next = md.replace(/<!-- IAMJARL README store block for [^\n]*-->\n<p>[\s\S]*?\n<\/p>/g, old => {
    const block = blocks.get(old.split('\n')[0].replace(/ Generated from .*$/, ''));
    if (!block) throw new Error(`docs/readme-example.md has a store block the build no longer makes: ${old.split('\n')[0]}`);
    return block;
  });
  if (next !== md) {
    fs.writeFileSync(file, next, 'utf-8');
    console.log('  \u2713 docs/readme-example.md (store block)');
  }
}

// The nav carries no registry: every link is the site's own, slotted in light
// DOM, because a crawler that does not run JavaScript must still see them.
function generateNav(tokens) {
  return [
    `// IAMJARL <ij-nav> v${tokens.meta.version}: generated, do not edit`,
    `// Sources: components/nav-rules.js, components/labels.js, components/ij-nav.js`,
    '',
    inline(componentSrc('nav-rules.js')).trim(),
    '',
    inline(componentSrc('labels.js')).trim(),
    '',
    inline(componentSrc('ij-nav.js')).trim(),
    '',
  ].join('\n');
}

// One pre-rendered cross-link fragment per shipped app, for sites that can
// inline HTML at build time. The component builds these at runtime, which means
// GPTBot, ClaudeBot, CCBot and PerplexityBot never see them — they do not run
// JS. A fragment in the served HTML does reach them.
//
// Generated from the same selectLinks() and apps.json the component uses, so
// there is still one registry and one selection rule. The trade is freshness:
// a fragment is a snapshot, and a site that does not rebuild keeps the links it
// last built with.
async function generateFooterFragments(tokens) {
  const registry = JSON.parse(fs.readFileSync(path.join(ROOT, 'apps.json'), 'utf-8'));
  const { selectLinks } = await import(
    pathToFileURL(path.join(ROOT, 'components', 'select-links.js')).href
  );
  const { labelsFor, PROJECTS_ID } = await import(pathToFileURL(path.join(ROOT, 'components', 'labels.js')).href);

  const esc = str => String(str).replace(/[&<>"]/g, c =>
    ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

  const out = [];
  // An upcoming app's site is up before the app is, and needs its own footer (#138).
  for (const app of registry.apps.filter(a => ['shipped', 'upcoming'].includes(a.status))) {
    const { links } = selectLinks(registry, app.id);
    // One per language the app's store page is in (#80): the portfolio link is
    // a phrase, "All projects", and a Danish page says it in Danish. English
    // keeps the plain name, <app>.html.
    for (const locale of app.store?.locales ?? ['en']) {
      const words = labelsFor(locale);
      const body = links
        .map(l => `<a slot="cross-links" href="${esc(l.url)}">${esc(l.id === PROJECTS_ID ? words.projects : l.name)}</a>`)
        .join('\n');
      out.push([
        locale === 'en' ? app.id : `${app.id}.${locale}`,
        [
          `<!-- IAMJARL cross-links for ${esc(app.name)}${locale === 'en' ? '' : ` (${locale})`}: generated, do not edit -->`,
          `<!-- design system v${tokens.meta.version}, registry updated ${esc(registry.meta.updated)} -->`,
          `<!-- Paste inside <ij-footer app="${esc(app.id)}">. Rebuild to refresh. -->`,
          body,
          '',
        ].join('\n'),
      ]);
    }
  }
  return out;
}


// ============================================================
// SUBRESOURCE INTEGRITY
// ============================================================

// Sites load these from a pinned CDN URL. A hash makes that pin tamper-evident,
// and jsDelivr serves /gh/ paths byte-for-byte, so a hash computed here is valid
// for the URL. Generated rather than hand-kept, because it changes every release
// and a stale integrity attribute fails closed.
//
// The identity sheets and the font-face sheets are loaded the same way — one
// pinned <link> per site — so they are hashed too. The woff2 files a font-face
// sheet points at cannot carry integrity (a CSS url() has no attribute for it);
// they are covered by the tag being immutable. The footer fragments are not: a site copies them into its
// own HTML at build time, and SRI only applies to a resource the browser fetches.
const SRI_FILES = [
  'dist/css/tokens.css',
  'dist/css/tokens.shadow.css',
  'dist/components/ij-footer.js',
  'dist/components/ij-nav.js',
  'dist/components/ij-store-cta.js',
  'dist/kit/kit.css',
  'dist/kit/kit.js',
  'dist/kit/stage.js',
  'dist/kit/loose.js',
  'dist/kit/wave.js',
  'dist/vendor.mjs',
];

// The names a site may meet that tokens.css does not define (#80): the hooks
// from hooks.json, which a site sets, and the names the identity sheets set,
// which a site loads. A check for counterfeit tokens reads this before it
// reports one. The identity names are read from the sheets as written, so the
// list cannot fall behind them.
function generateHooks(tokens) {
  const source = JSON.parse(fs.readFileSync(path.join(ROOT, 'hooks.json'), 'utf-8'));
  const defined = new Set(fs.readFileSync(path.join(ROOT, 'dist', 'css', 'tokens.css'), 'utf-8').match(/--ij-[a-z0-9-]+(?=:)/g));
  const dir = path.join(ROOT, 'dist', 'identity');
  const identity = [...new Set(fs.readdirSync(dir).flatMap(f => fs.readFileSync(path.join(dir, f), 'utf-8').match(/--ij-[a-z0-9-]+(?=:)/g) ?? []))]
    .filter(n => !defined.has(n)).sort();
  return JSON.stringify({
    version: tokens.meta.version,
    description: source.description,
    hooks: source.hooks,
    identity: { description: 'Set by the identity sheets in dist/identity/. A site loads its sheet and does not write these itself.', names: identity },
  }, null, 2) + '\n';
}

function computeSri(identityIds, fontNames = []) {
  const out = {};
  const identity = [...identityIds].sort().map(id => `dist/identity/${id}.css`);
  const fonts = [...fontNames].sort().map(n => `dist/fonts/${n}.css`);
  for (const rel of [...SRI_FILES, ...identity, ...fonts]) {
    const buf = fs.readFileSync(path.join(ROOT, rel));
    out[rel] = 'sha384-' + crypto.createHash('sha384').update(buf).digest('base64');
  }
  return out;
}

// Paste-ready tags, kept in the README between markers so the version and the
// hash can never disagree. A contract test asserts this block is current.
function sriReadmeBlock(version, hashes) {
  const cdn = p => `https://cdn.jsdelivr.net/gh/jarllyng/iamjarl-design@v${version}/${p}`;
  return [
    '```html',
    '<link rel="stylesheet"',
    `  href="${cdn('dist/css/tokens.css')}"`,
    `  integrity="${hashes['dist/css/tokens.css']}"`,
    '  crossorigin="anonymous">',
    '',
    '<script type="module"',
    `  src="${cdn('dist/components/ij-footer.js')}"`,
    `  integrity="${hashes['dist/components/ij-footer.js']}"`,
    '  crossorigin="anonymous"></script>',
    '',
    '<script type="module"',
    `  src="${cdn('dist/components/ij-nav.js')}"`,
    `  integrity="${hashes['dist/components/ij-nav.js']}"`,
    '  crossorigin="anonymous"></script>',
    '',
    '<script type="module"',
    `  src="${cdn('dist/components/ij-store-cta.js')}"`,
    `  integrity="${hashes['dist/components/ij-store-cta.js']}"`,
    '  crossorigin="anonymous"></script>',
    '```',
  ].join('\n');
}

// Every install line in the README names a version, and each one was bumped by
// hand at release time — so each release that forgot one left a consumer
// copying a pin three to five versions old. The SRI block already solved this by
// being generated; the pins outside it are rewritten the same way. The patterns
// are the ways a consumer installs this repo, and nothing else: prose that
// mentions a version ("deprecated since 1.6.0") is history and stays.
const README_PINS = [
  /(iamjarl-design@v)\d+\.\d+\.\d+/g,             // jsDelivr
  /(iamjarl-design#v)\d+\.\d+\.\d+/g,             // npm from GitHub
  /(iamjarl-design\.git", from: ")\d+\.\d+\.\d+/g, // Swift Package Manager
  /(iamjarl-design\/archive\/refs\/tags\/v)\d+\.\d+\.\d+/g, // a copy served from the site itself
  /(raw\.githubusercontent\.com\/JarlLyng\/iamjarl-design\/v)\d+\.\d+\.\d+(?=\/dist\/(?:vendor\.mjs|sri\.json|kotlin\/DesignTokens\.kt))/g, // the copy script, the Kotlin file
  /(iamjarl-vendor\.mjs v)\d+\.\d+\.\d+/g,             // running it
];

function writeReadmePins(version) {
  const readmePath = path.join(ROOT, 'README.md');
  const md = fs.readFileSync(readmePath, 'utf-8');
  const next = README_PINS.reduce((acc, re) => acc.replace(re, `$1${version}`), md);
  if (next !== md) {
    fs.writeFileSync(readmePath, next, 'utf-8');
    console.log('  \u2713 README.md (version pins)');
  }
}

function writeSriReadme(version, hashes) {
  const readmePath = path.join(ROOT, 'README.md');
  const md = fs.readFileSync(readmePath, 'utf-8');
  const begin = '<!-- SRI:BEGIN -->';
  const end = '<!-- SRI:END -->';
  const a = md.indexOf(begin);
  const b = md.indexOf(end);
  if (a === -1 || b === -1) {
    throw new Error('README.md is missing the SRI:BEGIN / SRI:END markers');
  }
  const next =
    md.slice(0, a + begin.length) +
    '\n' + sriReadmeBlock(version, hashes) + '\n' +
    md.slice(b);
  if (next !== md) {
    fs.writeFileSync(readmePath, next, 'utf-8');
    console.log('  \u2713 README.md (SRI block)');
  }
}

// A site's identity is per-app, so it cannot live in tokens.css — that file is
// one stylesheet shared by every site. It ships the way footer cross-links do:
// a small per-app artifact the site links or inlines.
//
// Only apps that actually declare something get a file, so the output stays
// empty until a family opts in rather than restating the defaults once per app.
// The three display faces, shipped once here rather than committed by every
// site. One @font-face per face, generated from tokens.json so the family name
// can never differ from the one --ij-font-display asks for. The url is relative
// to this file, which resolves the same way on jsDelivr (same tag) and inside
// node_modules (the package ships fonts/).
//
// Latin only, which covers English and Danish (æ ø å); the range is the one the
// files were subset to, so the browser never downloads a face it cannot use.
const LATIN_RANGE = 'U+0000-00FF, U+0131, U+0152-0153, U+02BB-02BC, U+02C6, U+02DA, U+02DC, ' +
  'U+0304, U+0308, U+0329, U+2000-206F, U+20AC, U+2122, U+2191, U+2193, U+2212, U+2215, U+FEFF, U+FFFD';

function fontSheetName(face) {
  return face.file.replace(/-latin-[a-z0-9]+-normal\.woff2$/, '');
}

function generateFontFaces(tokens) {
  return Object.values(tokens.brand.typography.display).map(face => {
    const family = face.stack.split(',')[0].trim();
    const name = fontSheetName(face);
    const css = [
      `/* IAMJARL display face: ${face.name} (${face.licence}): generated, do not edit */`,
      `/* design system v${tokens.meta.version}, file from ${face.source}. Licence: fonts/LICENSE-${name}.txt */`,
      '',
      '@font-face {',
      `  font-family: ${family};`,
      '  font-style: normal;',
      `  font-weight: ${face.weights};`,
      '  font-display: swap;',
      `  src: url('../../fonts/${face.file}') format('woff2');`,
      `  unicode-range: ${LATIN_RANGE};`,
      '}',
      '',
    ].join('\n');
    return [name, css];
  });
}

async function generateIdentitySheets(tokens) {
  const registry = JSON.parse(fs.readFileSync(path.join(ROOT, 'apps.json'), 'utf-8'));
  const { identityFor } = await import(
    pathToFileURL(path.join(ROOT, 'components', 'identity.js')).href
  );

  const out = [];

  for (const app of registry.apps.filter(a => a.status === 'shipped')) {
    const id = identityFor(registry, app.id, tokens);
    if (id.isEmpty) continue;
    out.push([app.id, identitySheetCss(app, id, tokens)]);
  }
  return out;
}

// ============================================================
// MAIN
// ============================================================

async function main() {
  const tokens = readTokens();
  console.log(`Building IAMJARL Design Tokens v${tokens.meta.version}...\n`);

  // Swift
  writeFile(path.join(ROOT, 'Sources', 'IAMJARLDesignTokens', 'DesignTokens.swift'), generateSwift(tokens));

  // CSS (default scope :root for normal pages)
  writeFile(path.join(ROOT, 'dist', 'css', 'tokens.css'), generateCSS(tokens, ':root'));

  // CSS (Shadow DOM variant for content scripts)
  writeFile(path.join(ROOT, 'dist', 'css', 'tokens.shadow.css'), generateCSS(tokens, ':host'));

  // TypeScript source (for inspection/import in TS-aware bundlers)
  writeFile(path.join(ROOT, 'dist', 'ts', 'tokens.ts'), generateTS(tokens));

  // JavaScript ESM (the actual runtime entry for npm consumers)
  writeFile(path.join(ROOT, 'dist', 'ts', 'tokens.js'), generateJS(tokens));

  // TypeScript declarations
  writeFile(path.join(ROOT, 'dist', 'ts', 'tokens.d.ts'), generateDTS(tokens));

  // Web component (single self-contained file, registry inlined)
  writeFile(path.join(ROOT, 'dist', 'components', 'ij-footer.js'), generateComponent(tokens));
  writeFile(path.join(ROOT, 'dist', 'components', 'ij-nav.js'), generateNav(tokens));
  writeFile(path.join(ROOT, 'dist', 'components', 'ij-store-cta.js'), generateStoreCta(tokens));
  writeFile(path.join(ROOT, 'dist', 'kit', 'kit.css'), generateKitCss(tokens));
  writeFile(path.join(ROOT, 'dist', 'kit', 'kit.js'), generateKitJs(tokens));
  writeFile(path.join(ROOT, 'dist', 'kit', 'stage.js'),
    `// IAMJARL marketing kit v${tokens.meta.version}: generated from kit/stage.js, do not edit\n${fs.readFileSync(path.join(ROOT, 'kit', 'stage.js'), 'utf-8')}`);
  writeFile(path.join(ROOT, 'dist', 'kit', 'loose.js'),
    `// IAMJARL marketing kit v${tokens.meta.version}: generated from kit/loose.js, do not edit\n${fs.readFileSync(path.join(ROOT, 'kit', 'loose.js'), 'utf-8')}`);
  writeFile(path.join(ROOT, 'dist', 'kit', 'wave.js'),
    `// IAMJARL marketing kit v${tokens.meta.version}: generated from kit/wave.js, do not edit\n${fs.readFileSync(path.join(ROOT, 'kit', 'wave.js'), 'utf-8')}`);
  // The copy script: a site keeps this file and runs it to take a release.
  writeFile(path.join(ROOT, 'dist', 'vendor.mjs'),
    `// IAMJARL design system v${tokens.meta.version}: generated from tools/vendor.mjs, do not edit\n${fs.readFileSync(path.join(ROOT, 'tools', 'vendor.mjs'), 'utf-8')}`);
  const drawings = await generateDrawings(tokens);
  const drawingsDir = path.join(ROOT, 'dist', 'drawings');
  if (fs.existsSync(drawingsDir)) fs.rmSync(drawingsDir, { recursive: true });
  for (const [f, svg] of drawings.files) writeFile(path.join(drawingsDir, f), svg);
  const scenes = await generateScenes(tokens);
  const scenesDir = path.join(ROOT, 'dist', 'scenes');
  if (fs.existsSync(scenesDir)) fs.rmSync(scenesDir, { recursive: true });
  for (const [f, svg] of scenes.files) writeFile(path.join(scenesDir, f), svg);
  writeExamplePage(path.join(ROOT, 'kit', 'wean.html'), scenes.inline);
  writeExamplePage(path.join(ROOT, 'kit', 'walkful.html'), scenes.inline);
  writeExamplePage(path.join(ROOT, 'kit', 'its-mono-yo.html'), drawings.inline);
  writeExamplePage(path.join(ROOT, 'kit', 'tonvault.html'), await exampleWaves());
  const storeFragments = await generateStoreFragments(tokens);
  const storeDir = path.join(ROOT, 'dist', 'store');
  const storeKeep = new Set(storeFragments.map(([f]) => f));
  if (fs.existsSync(storeDir)) {
    for (const f of fs.readdirSync(storeDir)) if (!storeKeep.has(f)) fs.rmSync(path.join(storeDir, f));
  }
  for (const [f, html] of storeFragments) writeFile(path.join(storeDir, f), html);
  writeReadmeExample(storeFragments);
  writeFile(path.join(ROOT, 'Tests', 'IAMJARLDesignTokensTests', 'PaletteTests.swift'), generateSwiftPaletteTests(tokens));

  // Kotlin for Jetpack Compose (#128), and its tests in the Gradle module that
  // compiles it (android/).
  writeFile(path.join(ROOT, 'dist', 'kotlin', 'DesignTokens.kt'), generateKotlin(tokens));
  for (const [name, src] of Object.entries(generateKotlinTests(tokens))) {
    writeFile(path.join(ROOT, 'android', 'tokens', 'src', 'test', 'kotlin', 'com', 'iamjarl', 'design', name), src);
  }

  // Build-time cross-link fragments, one per shipped app
  const fragments = await generateFooterFragments(tokens);
  for (const [id, html] of fragments) {
    writeFile(path.join(ROOT, 'dist', 'footers', `${id}.html`), html);
  }

  // Per-app identity: family accent and display face. The directory is wholly
  // generated, so a sheet for an app that no longer differs is removed rather
  // than left to ship — otherwise dropping a family's accent would keep serving it.
  const identity = await generateIdentitySheets(tokens);
  const identityDir = path.join(ROOT, 'dist', 'identity');
  const keep = new Set(identity.map(([id]) => `${id}.css`));
  if (fs.existsSync(identityDir)) {
    for (const f of fs.readdirSync(identityDir)) {
      if (f.endsWith('.css') && !keep.has(f)) {
        fs.rmSync(path.join(identityDir, f));
        console.log(`  \u2717 dist/identity/${f} (removed — no longer differs)`);
      }
    }
  }
  for (const [id, css] of identity) {
    writeFile(path.join(identityDir, `${id}.css`), css);
  }

  // App icons (#124): one Icon Composer bundle per app, and for a Chrome
  // extension, whose icon nothing masks, the finished files (#142). The folder
  // is wholly generated: anything in it the build doesn't make is removed. A
  // PNG is written only when its pixels change, so its bytes don't churn with
  // the zlib that compressed them.
  const registryForIcons = JSON.parse(fs.readFileSync(path.join(ROOT, 'apps.json'), 'utf-8'));
  const iconsDir = path.join(ROOT, 'dist', 'icons');
  const icons = iconApps(registryForIcons), exported = exportApps(registryForIcons);
  const keepIcons = new Set([...icons.map(a => `${a.id}.icon`), ...exported.map(a => a.id)]);
  if (fs.existsSync(iconsDir)) {
    for (const f of fs.readdirSync(iconsDir)) if (!keepIcons.has(f)) fs.rmSync(path.join(iconsDir, f), { recursive: true, force: true });
  }
  for (const app of icons) {
    fs.rmSync(path.join(iconsDir, `${app.id}.icon`), { recursive: true, force: true });
    const files = iconBundle(app, readMotif(ROOT, app), tokens.brand.appIcons, tokens.meta.version);
    for (const [rel, content] of Object.entries(files)) writeFile(path.join(iconsDir, `${app.id}.icon`, rel), content);
  }
  for (const app of exported) {
    const dir = path.join(iconsDir, app.id);
    const files = iconExports(app, readMotif(ROOT, app), readSmallMotif(ROOT, app), tokens.brand.appIcons, tokens.meta.version);
    if (fs.existsSync(dir)) for (const f of fs.readdirSync(dir)) if (!(f in files)) fs.rmSync(path.join(dir, f), { recursive: true, force: true });
    for (const [name, content] of Object.entries(files)) {
      if (typeof content === 'string') { writeFile(path.join(dir, name), content); continue; }
      ensureDir(path.join(dir, name));
      const wrote = writePngIfChanged(path.join(dir, name), content);
      console.log(`  ${wrote ? '✓' : '='} ${path.relative(ROOT, path.join(dir, name))}`);
    }
  }

  const fontFaces = generateFontFaces(tokens);
  for (const [name, css] of fontFaces) {
    writeFile(path.join(ROOT, 'dist', 'fonts', `${name}.css`), css);
  }

  // Integrity hashes, computed AFTER the files they cover are written
  writeFile(path.join(ROOT, 'dist', 'hooks.json'), generateHooks(tokens));
  const hashes = computeSri(identity.map(([id]) => id), fontFaces.map(([name]) => name));
  writeFile(
    path.join(ROOT, 'dist', 'sri.json'),
    JSON.stringify({ version: tokens.meta.version, algorithm: 'sha384', files: hashes }, null, 2) + '\n'
  );
  writeReadmePins(tokens.meta.version);
  writeSriReadme(tokens.meta.version, hashes);

  console.log(
    `\nDone! Generated 9 platform files, ${fragments.length} footer fragments` +
    `, ${identity.length} identity sheet(s), ${icons.length} app icons, ${exported.length} exported.`
  );
}

await main();
