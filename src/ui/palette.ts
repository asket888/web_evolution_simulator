/** Colours of the page (CSS variables in index.css), so the canvas follows the light / dark theme. */
export interface Palette {
  paper: string
  ink: string
  inkSoft: string
  line: string
  blue: string
  pink: string
  green: string
}

const FALLBACK: Palette = {
  paper: '#fffdf8',
  ink: '#2f2b36',
  inkSoft: '#7d7885',
  line: '#e6e1d8',
  blue: '#c4e4f7',
  pink: '#fbd3de',
  green: '#d9f0b4',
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
  }
}

/** Fully transparent `color` -> the same colour with the given alpha (works for #rrggbb only). */
export function withAlpha(color: string, alpha: number): string {
  if (!/^#[0-9a-f]{6}$/i.test(color)) return color
  const n = parseInt(color.slice(1), 16)
  return `rgba(${n >> 16}, ${(n >> 8) & 255}, ${n & 255}, ${alpha.toFixed(3)})`
}
