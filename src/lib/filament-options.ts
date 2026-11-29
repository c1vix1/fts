export const MATERIALS = ['PLA', 'ABS', 'PETG', 'TPU', 'ASA', 'PC', 'Nylon', 'HIPS', 'PVA', 'Other']

export const DIAMETERS = [1.75, 2.85, 3.0]

/** A spool below this percentage of its original weight counts as low stock. */
export const LOW_STOCK_THRESHOLD = 20

export type FilamentLocationValue = 'AMS' | 'External' | 'Storage' | 'Used'

export interface FilamentLocationOption {
  value: FilamentLocationValue
  label: string
  shortLabel: string
  /** Label for the free-text "where exactly" field. Empty means no detail field. */
  detailLabel: string
  detailPlaceholder: string
  badgeClass: string
  /** Excluded from low-stock warnings: an empty spool is not "running low". */
  countsAsLowStock: boolean
}

export const FILAMENT_LOCATIONS: FilamentLocationOption[] = [
  {
    value: 'AMS',
    label: 'In AMS',
    shortLabel: 'AMS',
    detailLabel: 'AMS / slot',
    detailPlaceholder: 'e.g. AMS 1, Slot 3',
    badgeClass: 'bg-emerald-100 text-emerald-700',
    countsAsLowStock: true,
  },
  {
    value: 'External',
    label: 'External holder',
    shortLabel: 'External',
    detailLabel: 'Holder / note',
    detailPlaceholder: 'e.g. Rear spool holder',
    badgeClass: 'bg-sky-100 text-sky-700',
    countsAsLowStock: true,
  },
  {
    value: 'Storage',
    label: 'In storage',
    shortLabel: 'Storage',
    detailLabel: 'Storage spot',
    detailPlaceholder: 'e.g. Zone 1, Spool 2',
    badgeClass: 'bg-amber-100 text-amber-800',
    countsAsLowStock: true,
  },
  {
    value: 'Used',
    label: 'Used / empty',
    shortLabel: 'Used',
    detailLabel: '',
    detailPlaceholder: '',
    badgeClass: 'bg-gray-100 text-gray-600',
    countsAsLowStock: false,
  },
]

export function isFilamentLocation(value: unknown): value is FilamentLocationValue {
  return FILAMENT_LOCATIONS.some(option => option.value === value)
}

export function getLocationOption(value?: string | null): FilamentLocationOption {
  return (
    FILAMENT_LOCATIONS.find(option => option.value === value) ??
    FILAMENT_LOCATIONS.find(option => option.value === 'Storage')!
  )
}

export interface FilamentColorOption {
  name: string
  hex: string
}

/** Common filament colours so names that are not valid CSS still render a swatch. */
export const FILAMENT_COLORS: FilamentColorOption[] = [
  { name: 'Black', hex: '#111827' },
  { name: 'White', hex: '#ffffff' },
  { name: 'Gray', hex: '#9ca3af' },
  { name: 'Silver', hex: '#c0c4cc' },
  { name: 'Red', hex: '#dc2626' },
  { name: 'Orange', hex: '#f97316' },
  { name: 'Amber', hex: '#f59e0b' },
  { name: 'Yellow', hex: '#facc15' },
  { name: 'Gold', hex: '#d4af37' },
  { name: 'Lime', hex: '#84cc16' },
  { name: 'Green', hex: '#16a34a' },
  { name: 'Emerald', hex: '#10b981' },
  { name: 'Teal', hex: '#0d9488' },
  { name: 'Cyan', hex: '#06b6d4' },
  { name: 'Sky Blue', hex: '#0ea5e9' },
  { name: 'Blue', hex: '#2563eb' },
  { name: 'Navy', hex: '#1e3a8a' },
  { name: 'Indigo', hex: '#4f46e5' },
  { name: 'Purple', hex: '#7c3aed' },
  { name: 'Magenta', hex: '#d946ef' },
  { name: 'Pink', hex: '#ec4899' },
  { name: 'Brown', hex: '#92400e' },
  { name: 'Beige', hex: '#e7d8c9' },
  { name: 'Copper', hex: '#b87333' },
  { name: 'Clear', hex: '#eef2f7' },
]

const HEX_PATTERN = /^#[0-9a-fA-F]{6}$/

/** Accepts `#a1b2c3` or `a1b2c3` and returns a normalised lowercase hex, or null. */
export function normalizeHex(value?: string | null): string | null {
  if (!value) return null
  const trimmed = value.trim()
  if (!trimmed) return null
  const withHash = trimmed.startsWith('#') ? trimmed : `#${trimmed}`
  return HEX_PATTERN.test(withHash) ? withHash.toLowerCase() : null
}

/** Best-effort swatch colour for a spool: explicit hex, hex-as-name, or palette name. */
export function resolveColorHex(name?: string | null, hex?: string | null): string | null {
  const explicit = normalizeHex(hex)
  if (explicit) return explicit

  const fromName = normalizeHex(name)
  if (fromName) return fromName

  if (!name) return null
  const match = FILAMENT_COLORS.find(
    option => option.name.toLowerCase() === name.trim().toLowerCase()
  )
  return match ? match.hex.toLowerCase() : null
}

/** Reverse lookup so picking a hex can fill in a friendly colour name. */
export function colorNameForHex(hex?: string | null): string | null {
  const normalized = normalizeHex(hex)
  if (!normalized) return null
  return FILAMENT_COLORS.find(option => option.hex.toLowerCase() === normalized)?.name ?? null
}

export function isLowStock(filament: {
  remaining: number
  weight: number
  location?: string | null
}): boolean {
  const option = getLocationOption(filament.location)
  if (!option.countsAsLowStock) return false
  if (filament.weight <= 0) return false
  return (filament.remaining / filament.weight) * 100 < LOW_STOCK_THRESHOLD
}

/** Shared request-body coercion for the filament API routes. */
export function normalizeColorHex(value: unknown): string | null {
  return typeof value === 'string' ? normalizeHex(value) : null
}

export function normalizeLocation(value: unknown): FilamentLocationValue {
  return isFilamentLocation(value) ? value : 'Storage'
}

export function normalizeLocationDetail(value: unknown): string | null {
  if (typeof value !== 'string') return null
  const trimmed = value.trim()
  return trimmed ? trimmed : null
}
