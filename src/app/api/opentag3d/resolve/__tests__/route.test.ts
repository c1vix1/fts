import { describe, it, expect, vi, beforeEach } from 'vitest'
import { NextRequest } from 'next/server'
import { POST } from '../route'
import { prisma } from '@/lib/prisma'

vi.mock('@/lib/prisma', () => ({
  prisma: {
    filament: {
      findFirst: vi.fn(),
    },
  },
}))

const mockFindFirst = vi.mocked(prisma.filament.findFirst)

describe('POST /api/opentag3d/resolve', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    vi.restoreAllMocks()
  })

  it('returns 400 when payload is empty', async () => {
    const req = new NextRequest('http://localhost:3000/api/opentag3d/resolve', {
      method: 'POST',
      body: JSON.stringify({ payload: '   ' }),
    })

    const res = await POST(req)
    expect(res.status).toBe(400)
  })

  it('returns 400 when payload is not valid OpenTag3D data', async () => {
    const req = new NextRequest('http://localhost:3000/api/opentag3d/resolve', {
      method: 'POST',
      body: JSON.stringify({ payload: 'not a valid tag' }),
    })

    const res = await POST(req)
    expect(res.status).toBe(400)
  })

  it('resolves OpenTag3D JSON and returns the matching filament by tagId', async () => {
    const matched = {
      id: 'fil-1',
      userId: null,
      name: 'Polar Filament PLA Orange',
      brand: 'Polar Filament',
      material: 'PLA',
      color: '#ffa64d',
      colorHex: null,
      location: 'Storage',
      locationDetail: null,
      diameter: 1.75,
      weight: 1000,
      remaining: 650,
      price: null,
      purchaseDate: null,
      notes: null,
      tagId: 'PF-001',
      createdAt: new Date(),
      updatedAt: new Date(),
    }
    mockFindFirst.mockResolvedValue(matched)

    const payload = JSON.stringify({
      tag_version: '2.004',
      material: 'PLA',
      manufacturer: 'Polar Filament',
      color_name: 'Orange',
      color_1: [255, 166, 77, 255],
      diameter: 1.75,
      weight: 1000,
      serial: 'PF-001',
    })

    const req = new NextRequest('http://localhost:3000/api/opentag3d/resolve', {
      method: 'POST',
      body: JSON.stringify({ payload }),
    })

    const res = await POST(req)
    const data = await res.json()

    expect(res.status).toBe(200)
    expect(mockFindFirst).toHaveBeenCalledWith({
      where: { tagId: { in: ['PF-001'] }, userId: 'test-user' },
    })
    expect(data.matchedFilament.id).toBe('fil-1')
    expect(data.filamentDraft.tagId).toBe('PF-001')
  })

  it('fetches public Web API OpenTag3D URLs and merges tag_data', async () => {
    mockFindFirst.mockResolvedValue(null)
    const fetchMock = vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      new Response(
        JSON.stringify({
          opentag_version: '2.004',
          tag_data: {
            material: 'PETG',
            manufacturer: 'Polar Filament',
            color_name: 'Red',
            color_1: [220, 20, 60, 255],
            diameter: 1750,
            weight: 1000,
            serial: '8078-RQSR',
          },
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      )
    )

    const req = new NextRequest('http://localhost:3000/api/opentag3d/resolve', {
      method: 'POST',
      body: JSON.stringify({ payload: 'https://pfil.us?i=8078-RQSR' }),
    })

    const res = await POST(req)
    const data = await res.json()

    expect(res.status).toBe(200)
    expect(fetchMock).toHaveBeenCalled()
    expect(data.parsed.manufacturer).toBe('Polar Filament')
    expect(data.parsed.material).toBe('PETG')
    expect(data.parsed.tagId).toBe('8078-RQSR')
    expect(data.matchedFilament).toBeNull()
  })

  it('blocks private/localhost URLs from being fetched automatically', async () => {
    mockFindFirst.mockResolvedValue(null)
    const fetchMock = vi.spyOn(globalThis, 'fetch')

    const req = new NextRequest('http://localhost:3000/api/opentag3d/resolve', {
      method: 'POST',
      body: JSON.stringify({ payload: 'http://127.0.0.1:8080/tag.json' }),
    })

    const res = await POST(req)
    const data = await res.json()

    expect(res.status).toBe(200)
    expect(fetchMock).not.toHaveBeenCalled()
    expect(data.warning).toContain('Local or private network URLs')
  })
})
