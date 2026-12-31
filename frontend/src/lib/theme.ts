const DEFAULT_THEME = '#c4512c'

function clamp(value: number) {
  return Math.max(0, Math.min(255, Math.round(value)))
}

function hexToRgb(hex: string) {
  const raw = hex.replace('#', '')
  return {
    r: Number.parseInt(raw.slice(0, 2), 16),
    g: Number.parseInt(raw.slice(2, 4), 16),
    b: Number.parseInt(raw.slice(4, 6), 16),
  }
}

function rgbToHex(r: number, g: number, b: number) {
  return `#${[r, g, b].map((part) => clamp(part).toString(16).padStart(2, '0')).join('')}`
}

export function isThemeColor(value?: string) {
  return /^#([0-9a-fA-F]{6})$/.test(String(value || '').trim())
}

export function darkenTheme(hex: string, amount = 0.22) {
  const color = isThemeColor(hex) ? hex : DEFAULT_THEME
  const { r, g, b } = hexToRgb(color)
  return rgbToHex(r * (1 - amount), g * (1 - amount), b * (1 - amount))
}

export function applyThemeColor(hex?: string) {
  const color = isThemeColor(hex) ? String(hex).toLowerCase() : DEFAULT_THEME
  const root = document.documentElement
  root.style.setProperty('--color-ember', color)
  root.style.setProperty('--color-ember-deep', darkenTheme(color))
}
