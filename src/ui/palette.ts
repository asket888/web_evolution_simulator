/** Colours of the page (CSS variables in index.css), so the canvas follows the light / dark theme. */
export interface Palette {
  paper: string
  ink: string
  inkSoft: string
  line: string
  blue: string
  pink: string
  green: string
  yellow: string
  orange: string
  red: string
}

const FALLBACK: Palette = {
  paper: '#fffdf8',
  ink: '#2f2b36',
  inkSoft: '#7d7885',
  line: '#e6e1d8',
  blue: '#c4e4f7',
  pink: '#fbd3de',
  green: '#d9f0b4',
  yellow: '#f7d54a',
  orange: '#f59a3c',
  red: '#e5484d',
}

export const FONT = "'Shantell Sans Variable', 'Comic Sans MS', system-ui, sans-serif"

export function readPalette(): Palette {
  if (typeof document === 'undefined') return FALLBACK
  const css = getComputedStyle(document.documentElement)
  const v = (name: string, fallback: string) => css.getPropertyValue(name).trim() || fallback
  return {
    paper: v('--paper', FALLBACK.paper),
    ink: v('--ink', FALLBACK.ink),
    inkSoft: v('--ink-soft', FALLBACK.inkSoft),
    line: v('--line', FALLBACK.line),
    blue: v('--blue', FALLBACK.blue),
    pink: v('--pink', FALLBACK.pink),
    green: v('--green', FALLBACK.green),
    yellow: v('--yellow', FALLBACK.yellow),
    orange: v('--orange', FALLBACK.orange),
    red: v('--red', FALLBACK.red),
  }
}

/** Colour between `a` (t = 0) and `b` (t = 1); #rrggbb only. */
export function mix(a: string, b: string, t: number): string {
  const ok = (c: string) => /^#[0-9a-f]{6}$/i.test(c)
  if (!ok(a) || !ok(b)) return t < 0.5 ? a : b
  const ca = parseInt(a.slice(1), 16)
  const cb = parseInt(b.slice(1), 16)
  const channel = (shift: number) => Math.round(((ca >> shift) & 255) * (1 - t) + ((cb >> shift) & 255) * t)
  return `#${((channel(16) << 16) | (channel(8) << 8) | channel(0)).toString(16).padStart(6, '0')}`
}

/** Fully transparent `color` -> the same colour with the given alpha (works for #rrggbb only). */
export function withAlpha(color: string, alpha: number): string {
  if (!/^#[0-9a-f]{6}$/i.test(color)) return color
  const n = parseInt(color.slice(1), 16)
  return `rgba(${n >> 16}, ${(n >> 8) & 255}, ${n & 255}, ${alpha.toFixed(3)})`
}
