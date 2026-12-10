// IAMJARL Design Tokens v1.41.0: generated, do not edit

export const meta = {"name":"IAMJARL Design System","version":"1.41.0"} as const;

export const spacing = {"xs":4,"sm":8,"md":12,"lg":16,"xl":20,"xxl":24,"xxxl":32} as const;

export const radius = {"sm":8,"md":12,"lg":16} as const;

export const typography = {
  "family": {
    "ui": "system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif",
    "mono": "ui-monospace, SFMono-Regular, Menlo, Consolas, 'Liberation Mono', monospace"
  },
  "weights": {
    "regular": 400,
    "semibold": 600,
    "bold": 700
  },
  "sizes": {
    "xs": 12,
    "sm": 14,
    "base": 16,
    "lg": 18,
    "xl": 24,
    "xxl": 36
  },
  "lineHeights": {
    "xs": 16,
    "sm": 20,
    "base": 24,
    "lg": 28,
    "xl": 32,
    "xxl": 44
  },
  "numerals": {
    "sm": 32,
    "md": 56,
    "lg": 80
  }
} as const;

export const icons = {
  "library": "phosphor",
  "defaultWeight": "regular",
  "weightsAllowed": [
    "thin",
    "light",
    "regular",
    "bold",
    "fill",
    "duotone"
  ],
  "defaultSizes": [
    16,
    20,
    24,
    28
  ]
} as const;

export const colors = {
  static: {"black":"#000000","white":"#FFFFFF"},
  shared: {"success":"#4CAF50","onSuccess":"#000000","warning":"#FF6B35","onWarning":"#000000","error":"#D70015","onError":"#FFFFFF"},
  light: {
      "primary": "#A435D2",
      "onPrimary": "#FFFFFF",
      "primaryHover": "#8E2BB8",
      "primaryPressed": "#7A2499",
      "primarySubtle": "rgba(164, 53, 210, 0.12)",
      "text": {
          "primary": "#000000",
          "secondary": "rgba(0, 0, 0, 0.70)",
          "tertiary": "rgba(0, 0, 0, 0.55)",
          "disabled": "rgba(0, 0, 0, 0.35)",
          "inverse": "#FFFFFF"
      },
      "background": {
          "app": "#FFFFFF",
          "muted": "rgba(0, 0, 0, 0.04)",
          "card": "rgba(0, 0, 0, 0.04)",
          "disabled": "rgba(0, 0, 0, 0.06)"
      },
      "surface": {
          "default": "#FFFFFF",
          "raised": "rgba(0, 0, 0, 0.02)",
          "overlay": "#FFFFFF"
      },
      "border": {
          "subtle": "rgba(0, 0, 0, 0.10)",
          "default": "rgba(0, 0, 0, 0.16)"
      },
      "state": {
          "success": "#2E7D32",
          "warning": "#C2410C",
          "error": "#D70015"
      },
      "category": {
          "blue": "#AFCBFF",
          "teal": "#7FDFCF",
          "amber": "#EAC582",
          "rose": "#FFB2BF"
      },
      "gradients": {
          "primary": "linear-gradient(135deg, #A435D2, #E0529C)",
          "brand": "linear-gradient(135deg, #D0FF00, #A435D2)"
      }
  },
  dark: {
      "primary": "#D0FF00",
      "onPrimary": "#000000",
      "primaryHover": "#B8E000",
      "primaryPressed": "#A0C400",
      "primarySubtle": "rgba(208, 255, 0, 0.15)",
      "text": {
          "primary": "#FFFFFF",
          "secondary": "rgba(255, 255, 255, 0.75)",
          "tertiary": "rgba(255, 255, 255, 0.60)",
          "disabled": "rgba(255, 255, 255, 0.35)",
          "inverse": "#000000"
      },
      "background": {
          "app": "#000000",
          "muted": "rgba(255, 255, 255, 0.05)",
          "card": "rgba(255, 255, 255, 0.05)",
          "disabled": "rgba(255, 255, 255, 0.07)"
      },
      "surface": {
          "default": "#000000",
          "raised": "rgba(255, 255, 255, 0.03)",
          "overlay": "#1C1C1E"
      },
      "border": {
          "subtle": "rgba(255, 255, 255, 0.12)",
          "default": "rgba(255, 255, 255, 0.18)"
      },
      "state": {
          "success": "#4CAF50",
          "warning": "#FF6B35",
          "error": "#FF453A"
      },
      "category": {
          "blue": "#335189",
          "teal": "#036056",
          "amber": "#6B4D01",
          "rose": "#7F3848"
      },
      "gradients": {
          "primary": "linear-gradient(135deg, #D0FF00, #5DE0A6, #37B6E9)",
          "brand": "linear-gradient(135deg, #A435D2, #D0FF00)"
      }
  },
} as const;

export type ColorMode = "light" | "dark";

/** Get mode-aware colors */
export function modeColors(mode: ColorMode) {
  return colors[mode];
}

export const shadows = {
  "sm": {
    "x": 0,
    "y": 1,
    "blur": 2,
    "opacity": 0.05
  },
  "md": {
    "x": 0,
    "y": 4,
    "blur": 8,
    "opacity": 0.08
  },
  "lg": {
    "x": 0,
    "y": 8,
    "blur": 24,
    "opacity": 0.12
  }
} as const;

/** Format a shadow token as a CSS box-shadow string */
export function shadowCss(name: keyof typeof shadows): string {
  const s = shadows[name];
  return `${s.x}px ${s.y}px ${s.blur}px rgba(0, 0, 0, ${s.opacity})`;
}

export const motion = {
  "duration": {
    "fast": 150,
    "normal": 250,
    "slow": 400
  },
  "easing": {
    "standard": [
      0.4,
      0,
      0.2,
      1
    ],
    "emphasized": [
      0.2,
      0,
      0,
      1
    ]
  }
} as const;

/** Format an easing token as a CSS cubic-bezier string */
export function easingCss(name: keyof typeof motion.easing): string {
  return `cubic-bezier(${motion.easing[name].join(", ")})`;
}

export const container = {"sm":680,"md":900,"lg":1080,"xl":1400} as const;

export const marketing = {"viewport":{"min":375,"max":1280},"type":{"display":{"min":52,"max":96,"leading":1.02,"tracking":-0.02},"headline":{"min":34,"max":56,"leading":1.08,"tracking":-0.015},"title":{"min":22,"max":28,"leading":1.25,"tracking":-0.005},"lead":{"min":19,"max":23,"leading":1.5,"tracking":0},"body":{"min":18,"max":19,"leading":1.6,"tracking":0},"small":{"min":15,"max":16,"leading":1.5,"tracking":0},"numeral":{"min":64,"max":128,"leading":1,"tracking":-0.03},"wordmark":{"min":76,"max":240,"leading":0.9,"tracking":-0.03}},"space":{"gutter":{"min":20,"max":64},"stack":{"min":20,"max":32},"block":{"min":48,"max":88},"section":{"min":88,"max":168}},"width":{"content":1100,"text":640,"narrow":760}} as const;

export const breakpoints = {"popup":320,"sm":640,"md":768,"lg":1024,"xl":1280,"xxl":1536} as const;

export const focus = {"width":2,"offset":2} as const;

export const zIndex = {"base":0,"dropdown":1000,"sticky":1100,"overlay":1200,"modal":1300,"popover":1400,"toast":1500,"tooltip":1600} as const;

export const opacity = {"disabled":0.4,"muted":0.65} as const;

// Type aliases
export type Spacing = typeof spacing;
export type SpacingKey = keyof Spacing;
export type Radius = typeof radius;
export type RadiusKey = keyof Radius;
export type Typography = typeof typography;
export type FontSize = keyof Typography["sizes"];
export type FontWeight = keyof Typography["weights"];
export type LineHeight = keyof Typography["lineHeights"];
export type Numeral = keyof Typography["numerals"];
export type ThemeColors = typeof colors.light;
export type StaticColors = typeof colors.static;
export type SharedColors = typeof colors.shared;
export type Shadows = typeof shadows;
export type ShadowKey = keyof Shadows;
export type Motion = typeof motion;
export type DurationKey = keyof Motion["duration"];
export type EasingKey = keyof Motion["easing"];
export type Container = typeof container;
export type Marketing = typeof marketing;
export type Breakpoints = typeof breakpoints;
export type BreakpointKey = keyof Breakpoints;
export type Focus = typeof focus;
export type ZIndex = typeof zIndex;
export type ZIndexKey = keyof ZIndex;
export type Opacity = typeof opacity;
export type OpacityKey = keyof Opacity;
