import { Filament, FilamentFormData } from './types'
import { resolveColorHex } from './filament-options'

export interface OpenTag3DData {
  sourceFormat: 'json' | 'web_api' | 'binary' | 'url'
  tagVersion?: string
  material?: string
  materialMod?: string
  manufacturer?: string
  colorName?: string
  colorHex?: string
  serial?: string
  sku?: string
  barcode?: string
  diameter?: number
  weight?: number
  emptySpoolWeight?: number
  measuredWeight?: number
  printTemp?: number
  bedTemp?: number
  chamberTemp?: number
  density?: number
  dataUrl?: string
  notes?: string
  price?: number
  tagId: string
  rawPayload: string
}

const KNOWN_MATERIALS = ['PLA', 'ABS', 'PETG', 'TPU', 'ASA', 'PC', 'Nylon', 'HIPS', 'PVA']

function trimNullBytes(bytes: Uint8Array): string {
  const end = bytes.indexOf(0)
  const slice = end === -1 ? bytes : bytes.subarray(0, end)
  return new TextDecoder('utf-8', { fatal: false }).decode(slice).trim()
}

function readUint16BE(bytes: Uint8Array, offset: number): number {
  if (offset + 2 > bytes.length) return 0
  return (bytes[offset] << 8) | bytes[offset + 1]
}

function readUint48BE(bytes: Uint8Array, offset: number): number {
  if (offset + 6 > bytes.length) return 0
  let value = 0
  for (let i = 0; i < 6; i++) {
    value = value * 256 + bytes[offset + i]
  }
  return value
}

export function rgbaToHex(rgba: unknown): string | undefined {
  if (typeof rgba === 'string') {
    const trimmed = rgba.trim()
    if (/^#[0-9a-fA-F]{6}([0-9a-fA-F]{2})?$/.test(trimmed)) {
      return trimmed.slice(0, 7).toLowerCase()
    }
    return undefined
  }
  if (Array.isArray(rgba) && rgba.length >= 3) {
    const [r, g, b, a = 255] = rgba.map(Number)
    if ([r, g, b, a].some(n => Number.isNaN(n) || n < 0 || n > 255)) return undefined
    if (a === 0) return undefined
    const hex = [r, g, b].map(v => Math.round(v).toString(16).padStart(2, '0')).join('')
    return `#${hex}`
  }
  return undefined
}

export function normalizeDataUrl(url: string): string {
  return url.trim().replace(/^https?:\/\//i, '').replace(/\/+$/, '')
}

export function isLikelyUrl(input: string): boolean {
  const trimmed = input.trim()
  if (/^https?:\/\/\S+$/i.test(trimmed)) return true
  return /^[a-z0-9.-]+\.[a-z]{2,}(\/\S*)?(\?\S*)?$/i.test(trimmed) && !trimmed.includes(' ')
}

function deriveTagId(data: Partial<OpenTag3DData>, rawPayload: string): string {
  if (data.serial) return data.serial
  if (data.dataUrl) return normalizeDataUrl(data.dataUrl)
  if (data.sku && data.barcode) return `${data.sku}:${data.barcode}`
  if (data.sku) return data.sku
  if (data.barcode) return data.barcode
  const fallback = [data.manufacturer, data.material, data.colorName || data.colorHex]
    .filter(Boolean)
    .join('-')
    .toLowerCase()
    .replace(/[^a-z0-9-]+/g, '-')
    .replace(/^-|-$/g, '')
  return fallback || `ot3d-${simpleHash(rawPayload)}`
}

function simpleHash(input: string): string {
  let hash = 2166136261
  for (let i = 0; i < input.length; i++) {
    hash ^= input.charCodeAt(i)
    hash = Math.imul(hash, 16777619)
  }
  return (hash >>> 0).toString(16).padStart(8, '0')
}

function parsePriceValue(price: unknown): number | undefined {
  if (typeof price === 'number' && Number.isFinite(price) && price >= 0) return price
  if (typeof price === 'string') {
    const num = parseFloat(price.replace(/[^0-9.]/g, ''))
    return Number.isFinite(num) ? num : undefined
  }
  if (price && typeof price === 'object') {
    const record = price as Record<string, unknown>
    const candidate = record.us ?? record.global ?? Object.values(record)[0]
    return parsePriceValue(candidate)
  }
  return undefined
}

export function parseOpenTag3DJson(raw: unknown, rawPayload: string): OpenTag3DData | null {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null
  const obj = raw as Record<string, unknown>

  const isWebApi = typeof obj.opentag_version === 'string' || (obj.tag_data && typeof obj.tag_data === 'object')
  const tagObj = (isWebApi && obj.tag_data && typeof obj.tag_data === 'object'
    ? obj.tag_data
    : obj) as Record<string, unknown>

  const hasOpenTagFields =
    'material' in tagObj ||
    'manufacturer' in tagObj ||
    'tag_version' in tagObj ||
    'opentag_version' in obj ||
    'color_1' in tagObj ||
    'data_url' in tagObj

  if (!hasOpenTagFields) return null

  const rawDiameter = typeof tagObj.diameter === 'number' ? tagObj.diameter : Number(tagObj.diameter)
  const diameter = Number.isFinite(rawDiameter) && rawDiameter > 0
    ? Number((rawDiameter > 10 ? rawDiameter / 1000 : rawDiameter).toFixed(2))
    : undefined

  const rawWeight = typeof tagObj.weight === 'number' ? tagObj.weight : Number(tagObj.weight)
  const weight = Number.isFinite(rawWeight) && rawWeight > 0 ? rawWeight : undefined

  const rawEmptyWeight = typeof tagObj.empty_spool_weight === 'number'
    ? tagObj.empty_spool_weight
    : Number(tagObj.empty_spool_weight)
  const emptySpoolWeight = Number.isFinite(rawEmptyWeight) && rawEmptyWeight >= 0 ? rawEmptyWeight : undefined

  const rawMeasuredWeight = typeof tagObj.measured_weight === 'number'
    ? tagObj.measured_weight
    : Number(tagObj.measured_weight)
  const measuredWeight = Number.isFinite(rawMeasuredWeight) && rawMeasuredWeight > 0 ? rawMeasuredWeight : undefined

  const rawTagVersion = tagObj.tag_version ?? obj.opentag_version
  const tagVersion = typeof rawTagVersion === 'number'
    ? (rawTagVersion > 100 ? (rawTagVersion / 1000).toFixed(3) : rawTagVersion.toFixed(3))
    : typeof rawTagVersion === 'string'
      ? rawTagVersion
      : undefined

  const parsed: Partial<OpenTag3DData> = {
    sourceFormat: isWebApi ? 'web_api' : 'json',
    tagVersion,
    material: typeof tagObj.material === 'string' ? tagObj.material.trim() : undefined,
    materialMod: typeof tagObj.material_mod === 'string' ? tagObj.material_mod.trim() : undefined,
    manufacturer: typeof tagObj.manufacturer === 'string' ? tagObj.manufacturer.trim() : undefined,
    colorName: typeof tagObj.color_name === 'string' ? tagObj.color_name.trim() : undefined,
    colorHex: rgbaToHex(tagObj.color_1),
    serial: typeof tagObj.serial === 'string' && tagObj.serial.trim() ? tagObj.serial.trim() : undefined,
    sku: typeof tagObj.sku === 'string' && tagObj.sku.trim() ? tagObj.sku.trim() : undefined,
    barcode: tagObj.barcode !== undefined && tagObj.barcode !== null && String(tagObj.barcode).trim()
      ? String(tagObj.barcode).trim()
      : undefined,
    diameter,
    weight,
    emptySpoolWeight,
    measuredWeight,
    printTemp: typeof tagObj.print_temp === 'number' ? tagObj.print_temp : undefined,
    bedTemp: typeof tagObj.bed_temp === 'number' ? tagObj.bed_temp : undefined,
    chamberTemp: typeof tagObj.chamber_temp === 'number' ? tagObj.chamber_temp : undefined,
    density: typeof tagObj.density === 'number'
      ? (tagObj.density > 100 ? tagObj.density / 1000 : tagObj.density)
      : undefined,
    dataUrl: typeof tagObj.data_url === 'string' && tagObj.data_url.trim()
      ? tagObj.data_url.trim()
      : undefined,
    notes: typeof obj.notes === 'string' && obj.notes.trim() ? obj.notes.trim() : undefined,
    price: parsePriceValue(obj.price),
  }

  return {
    ...parsed,
    sourceFormat: isWebApi ? 'web_api' : 'json',
    tagId: deriveTagId(parsed, rawPayload),
    rawPayload,
  }
}

function decodeHexOrBase64(input: string): Uint8Array | null {
  const trimmed = input.trim()
  const base64Body = trimmed.startsWith('data:application/opentag3d;base64,')
    ? trimmed.slice('data:application/opentag3d;base64,'.length)
    : trimmed

  if (/^[0-9a-fA-F]+$/.test(trimmed) && trimmed.length >= 64 && trimmed.length % 2 === 0) {
    const out = new Uint8Array(trimmed.length / 2)
    for (let i = 0; i < trimmed.length; i += 2) {
      out[i / 2] = parseInt(trimmed.slice(i, i + 2), 16)
    }
    return out
  }

  if (/^[A-Za-z0-9+/]+={0,2}$/.test(base64Body) && base64Body.length >= 44) {
    try {
      if (typeof Buffer !== 'undefined') {
        return new Uint8Array(Buffer.from(base64Body, 'base64'))
      }
      const binary = atob(base64Body)
      const out = new Uint8Array(binary.length)
      for (let i = 0; i < binary.length; i++) {
        out[i] = binary.charCodeAt(i)
      }
      return out
    } catch {
      return null
    }
  }

  return null
}

export function parseOpenTag3DBinary(bytes: Uint8Array, rawPayload: string): OpenTag3DData | null {
  if (bytes.length < 32) return null

  const versionInt = readUint16BE(bytes, 0x00)
  const material = trimNullBytes(bytes.subarray(0x02, 0x07))
  const materialMod = trimNullBytes(bytes.subarray(0x07, 0x0c))
  const manufacturer = trimNullBytes(bytes.subarray(0x0c, 0x1c))

  if (versionInt === 0 || (!material && !manufacturer)) {
    return null
  }

  const colorName = bytes.length >= 0x3c ? trimNullBytes(bytes.subarray(0x1c, 0x3c)) : ''
  const colorHex = bytes.length >= 0x40
    ? rgbaToHex([bytes[0x3c], bytes[0x3d], bytes[0x3e], bytes[0x3f]])
    : undefined
  const serial = bytes.length >= 0x6c ? trimNullBytes(bytes.subarray(0x4c, 0x6c)) : ''
  const sku = bytes.length >= 0x7c ? trimNullBytes(bytes.subarray(0x6c, 0x7c)) : ''
  const barcodeNum = bytes.length >= 0x82 ? readUint48BE(bytes, 0x7c) : 0
  const diameterUm = bytes.length >= 0x8e ? readUint16BE(bytes, 0x8c) : 0
  const printTemp = bytes.length > 0x90 ? bytes[0x90] * 5 : 0
  const chamberTemp = bytes.length > 0x93 ? bytes[0x93] * 5 : 0
  const bedTemp = bytes.length > 0x94 ? bytes[0x94] * 5 : 0
  const densityRaw = bytes.length >= 0x9e ? readUint16BE(bytes, 0x9c) : 0
  const weight = bytes.length >= 0xa0 ? readUint16BE(bytes, 0x9e) : 0
  const emptySpoolWeight = bytes.length >= 0xa2 ? readUint16BE(bytes, 0xa0) : 0
  const measuredWeight = bytes.length >= 0xa6 ? readUint16BE(bytes, 0xa4) : 0
  const dataUrl = bytes.length >= 0xd8 ? trimNullBytes(bytes.subarray(0xb8, 0xd8)) : ''

  const parsed: Partial<OpenTag3DData> = {
    sourceFormat: 'binary',
    tagVersion: (versionInt * 0.001).toFixed(3),
    material: material || undefined,
    materialMod: materialMod || undefined,
    manufacturer: manufacturer || undefined,
    colorName: colorName || undefined,
    colorHex,
    serial: serial || undefined,
    sku: sku || undefined,
    barcode: barcodeNum > 0 ? String(barcodeNum) : undefined,
    diameter: diameterUm > 0 ? Number((diameterUm * 0.001).toFixed(2)) : undefined,
    weight: weight > 0 ? weight : undefined,
    emptySpoolWeight: emptySpoolWeight > 0 ? emptySpoolWeight : undefined,
    measuredWeight: measuredWeight > 0 ? measuredWeight : undefined,
    printTemp: printTemp > 0 ? printTemp : undefined,
    bedTemp: bedTemp > 0 ? bedTemp : undefined,
    chamberTemp: chamberTemp > 0 ? chamberTemp : undefined,
    density: densityRaw > 0 ? Number((densityRaw * 0.001).toFixed(3)) : undefined,
    dataUrl: dataUrl || undefined,
  }

  return {
    ...parsed,
    sourceFormat: 'binary',
    tagId: deriveTagId(parsed, rawPayload),
    rawPayload,
  }
}

export function parseOpenTag3DPayload(payload: string): OpenTag3DData | null {
  const trimmed = payload.trim()
  if (!trimmed) return null

  if (trimmed.startsWith('{')) {
    try {
      const json = JSON.parse(trimmed)
      const parsed = parseOpenTag3DJson(json, trimmed)
      if (parsed) return parsed
    } catch {
      // Fall through to binary / URL checks
    }
  }

  const binaryBytes = decodeHexOrBase64(trimmed)
  if (binaryBytes) {
    const parsed = parseOpenTag3DBinary(binaryBytes, trimmed)
    if (parsed) return parsed
  }

  if (isLikelyUrl(trimmed)) {
    const normalized = normalizeDataUrl(trimmed)
    return {
      sourceFormat: 'url',
      dataUrl: trimmed.startsWith('http') ? trimmed : `https://${normalized}`,
      tagId: normalized,
      rawPayload: trimmed,
    }
  }

  return null
}

function normalizeMaterial(material?: string): string {
  if (!material) return 'PLA'
  const upper = material.trim().toUpperCase()
  const matched = KNOWN_MATERIALS.find(m => m.toUpperCase() === upper)
  return matched || 'Other'
}

export function openTag3DToFilamentDraft(tag: OpenTag3DData): FilamentFormData {
  const brand = tag.manufacturer || 'Unknown'
  const material = normalizeMaterial(tag.material)
  const materialLabel = [tag.material || material, tag.materialMod].filter(Boolean).join(' ')
  const colorLabel = tag.colorName || tag.colorHex || 'Unknown'
  const name = [tag.manufacturer, materialLabel, colorLabel].filter(Boolean).join(' ')

  const weight = tag.weight && tag.weight > 0 ? tag.weight : 1000
  let remaining = weight
  if (tag.measuredWeight && tag.emptySpoolWeight !== undefined && tag.measuredWeight > tag.emptySpoolWeight) {
    remaining = tag.measuredWeight - tag.emptySpoolWeight
  }

  const metaNotes: string[] = []
  if (tag.colorName && tag.colorHex) metaNotes.push(`Color: ${tag.colorName} (${tag.colorHex})`)
  if (tag.printTemp) metaNotes.push(`Print: ${tag.printTemp}°C`)
  if (tag.bedTemp) metaNotes.push(`Bed: ${tag.bedTemp}°C`)
  if (tag.serial) metaNotes.push(`Serial: ${tag.serial}`)
  if (tag.sku) metaNotes.push(`SKU: ${tag.sku}`)
  if (tag.notes) metaNotes.push(tag.notes)

  return {
    name: name || 'OpenTag3D Spool',
    brand,
    material,
    color: tag.colorName || tag.colorHex || 'Unknown',
    colorHex: tag.colorHex,
    diameter: tag.diameter && tag.diameter > 0 ? tag.diameter : 1.75,
    weight,
    remaining,
    price: tag.price,
    notes: metaNotes.length > 0 ? metaNotes.join(' | ') : undefined,
    tagId: tag.tagId,
    location: 'Storage',
  }
}

export function generateOpenTag3DId(material?: string): string {
  const cleanMat = (material || 'FIL')
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, '')
    .slice(0, 4) || 'FIL'

  let suffix = ''
  if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
    const bytes = new Uint8Array(3)
    crypto.getRandomValues(bytes)
    suffix = Array.from(bytes, b => b.toString(16).padStart(2, '0')).join('').toUpperCase()
  } else {
    suffix = Math.floor(Math.random() * 0xffffff)
      .toString(16)
      .padStart(6, '0')
      .toUpperCase()
  }

  return `OT3D-${cleanMat}-${suffix}`
}

export function buildOpenTag3DJson(filament: Filament): string {
  const payload: Record<string, unknown> = {
    tag_version: '2.004',
    material: filament.material,
    manufacturer: filament.brand,
    color_name: filament.color,
    diameter: filament.diameter,
    weight: filament.weight,
    serial: filament.tagId || filament.id,
  }
  const colorHex = resolveColorHex(filament.color, filament.colorHex)
  if (colorHex) {
    const r = parseInt(colorHex.slice(1, 3), 16)
    const g = parseInt(colorHex.slice(3, 5), 16)
    const b = parseInt(colorHex.slice(5, 7), 16)
    payload.color_1 = [r, g, b, 255]
  }
  return JSON.stringify(payload)
}
