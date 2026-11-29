import { describe, it, expect } from 'vitest'
import {
  buildOpenTag3DJson,
  generateOpenTag3DId,
  openTag3DToFilamentDraft,
  parseOpenTag3DPayload,
} from '../opentag3d'
import { Filament } from '../types'

function buildSampleBinaryTag(): Uint8Array {
  const bytes = new Uint8Array(0xe0)
  // tag_version = 2004 -> 2.004
  bytes[0x00] = (2004 >> 8) & 0xff
  bytes[0x01] = 2004 & 0xff

  const enc = new TextEncoder()
  bytes.set(enc.encode('PETG'), 0x02)
  bytes.set(enc.encode('HF'), 0x07)
  bytes.set(enc.encode('Polar Filament'), 0x0c)
  bytes.set(enc.encode('Electric Blue'), 0x1c)
  // color_1 RGBA
  bytes[0x3c] = 16
  bytes[0x3d] = 128
  bytes[0x3e] = 255
  bytes[0x3f] = 255
  bytes.set(enc.encode('PF-PETG-042'), 0x4c)
  bytes.set(enc.encode('SKU-99'), 0x6c)
  // diameter = 1750 -> 1.75mm
  bytes[0x8c] = (1750 >> 8) & 0xff
  bytes[0x8d] = 1750 & 0xff
  // print_temp = 48 * 5 = 240C, bed_temp = 16 * 5 = 80C
  bytes[0x90] = 48
  bytes[0x94] = 16
  // weight = 1000g
  bytes[0x9e] = (1000 >> 8) & 0xff
  bytes[0x9f] = 1000 & 0xff
  // empty_spool_weight = 150g, measured_weight = 900g
  bytes[0xa0] = (150 >> 8) & 0xff
  bytes[0xa1] = 150 & 0xff
  bytes[0xa4] = (900 >> 8) & 0xff
  bytes[0xa5] = 900 & 0xff
  bytes.set(enc.encode('pfil.us?i=8078-RQSR'), 0xb8)
  return bytes
}

describe('opentag3d parser', () => {
  it('parses direct OpenTag3D JSON payloads', () => {
    const raw = JSON.stringify({
      tag_version: '2.004',
      material: 'PLA',
      material_mod: 'Silk',
      manufacturer: 'Sunlu',
      color_name: 'Gold',
      color_1: [255, 215, 0, 255],
      serial: 'SUN-GOLD-001',
      diameter: 1.75,
      weight: 1000,
    })

    const parsed = parseOpenTag3DPayload(raw)
    expect(parsed).not.toBeNull()
    expect(parsed?.sourceFormat).toBe('json')
    expect(parsed?.manufacturer).toBe('Sunlu')
    expect(parsed?.material).toBe('PLA')
    expect(parsed?.materialMod).toBe('Silk')
    expect(parsed?.colorHex).toBe('#ffd700')
    expect(parsed?.tagId).toBe('SUN-GOLD-001')

    const draft = openTag3DToFilamentDraft(parsed!)
    expect(draft.brand).toBe('Sunlu')
    expect(draft.material).toBe('PLA')
    expect(draft.color).toBe('Gold')
    expect(draft.colorHex).toBe('#ffd700')
    expect(draft.tagId).toBe('SUN-GOLD-001')
  })

  it('parses OpenTag3D Web API wrapper payloads', () => {
    const raw = JSON.stringify({
      opentag_version: '2.002',
      price: { us: '$19.99' },
      notes: 'Dries at 55C',
      tag_data: {
        material: 'ASA',
        manufacturer: 'Prusament',
        color_name: 'Signal White',
        color_1: [245, 245, 245, 255],
        diameter: 1750,
        weight: 850,
        serial: 'PRUSA-ASA-12',
      },
    })

    const parsed = parseOpenTag3DPayload(raw)
    expect(parsed?.sourceFormat).toBe('web_api')
    expect(parsed?.diameter).toBe(1.75)
    expect(parsed?.price).toBe(19.99)
    expect(parsed?.notes).toBe('Dries at 55C')
    expect(parsed?.tagId).toBe('PRUSA-ASA-12')
  })

  it('parses base64 binary OpenTag3D payloads according to spec offsets', () => {
    const bytes = buildSampleBinaryTag()
    const base64 = `data:application/opentag3d;base64,${Buffer.from(bytes).toString('base64')}`

    const parsed = parseOpenTag3DPayload(base64)
    expect(parsed).not.toBeNull()
    expect(parsed?.sourceFormat).toBe('binary')
    expect(parsed?.tagVersion).toBe('2.004')
    expect(parsed?.material).toBe('PETG')
    expect(parsed?.materialMod).toBe('HF')
    expect(parsed?.manufacturer).toBe('Polar Filament')
    expect(parsed?.colorName).toBe('Electric Blue')
    expect(parsed?.colorHex).toBe('#1080ff')
    expect(parsed?.serial).toBe('PF-PETG-042')
    expect(parsed?.diameter).toBe(1.75)
    expect(parsed?.printTemp).toBe(240)
    expect(parsed?.bedTemp).toBe(80)
    expect(parsed?.weight).toBe(1000)
    expect(parsed?.emptySpoolWeight).toBe(150)
    expect(parsed?.measuredWeight).toBe(900)
    expect(parsed?.dataUrl).toBe('pfil.us?i=8078-RQSR')
    expect(parsed?.tagId).toBe('PF-PETG-042')

    const draft = openTag3DToFilamentDraft(parsed!)
    expect(draft.remaining).toBe(750)
  })

  it('parses OpenTag3D URLs without protocol', () => {
    const parsed = parseOpenTag3DPayload('pfil.us?i=8078-RQSR')
    expect(parsed?.sourceFormat).toBe('url')
    expect(parsed?.dataUrl).toBe('https://pfil.us?i=8078-RQSR')
    expect(parsed?.tagId).toBe('pfil.us?i=8078-RQSR')
  })

  it('returns null for unrecognized strings', () => {
    expect(parseOpenTag3DPayload('just random text')).toBeNull()
    expect(parseOpenTag3DPayload('')).toBeNull()
  })

  it('builds valid OpenTag3D JSON from a Filament record', () => {
    const filament: Filament = {
      id: 'fil-1',
      name: 'Orange PLA',
      brand: 'Polar',
      material: 'PLA',
      color: '#ff8800',
      colorHex: null,
      location: 'Storage',
      locationDetail: null,
      diameter: 1.75,
      weight: 1000,
      remaining: 700,
      price: 20,
      purchaseDate: null,
      notes: null,
      tagId: 'POLAR-001',
      createdAt: '2026-01-01T00:00:00.000Z',
      updatedAt: '2026-01-01T00:00:00.000Z',
    }

    const jsonStr = buildOpenTag3DJson(filament)
    const reparsed = parseOpenTag3DPayload(jsonStr)
    expect(reparsed?.serial).toBe('POLAR-001')
    expect(reparsed?.colorHex).toBe('#ff8800')
    expect(reparsed?.manufacturer).toBe('Polar')
  })

  it('generates OpenTag3D IDs prefixed by material', () => {
    const id1 = generateOpenTag3DId('PETG')
    const id2 = generateOpenTag3DId('PLA')
    expect(id1).toMatch(/^OT3D-PETG-[0-9A-F]{6}$/)
    expect(id2).toMatch(/^OT3D-PLA-[0-9A-F]{6}$/)
  })
})
