import { describe, it, expect, vi, beforeEach } from 'vitest'
import { NextRequest } from 'next/server'
import { GET, POST } from '../route'
import { prisma } from '@/lib/prisma'

vi.mock('@/lib/prisma', () => ({
  prisma: {
    filament: {
      findMany: vi.fn(),
      create: vi.fn(),
    },
  },
}))

const mockFindMany = vi.mocked(prisma.filament.findMany)
const mockCreate = vi.mocked(prisma.filament.create)

describe('/api/filaments', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  describe('GET', () => {
    it('returns filaments ordered by createdAt desc', async () => {
      const filaments = [
        {
          id: 'fil-1',
          userId: null,
          name: 'Silk PLA Gold',
          brand: 'Sunlu',
          material: 'PLA',
          color: 'Gold',
          colorHex: null,
          location: 'Storage',
          locationDetail: null,
          diameter: 1.75,
          weight: 1000,
          remaining: 800,
          price: 24.99,
          purchaseDate: null,
          notes: null,
          tagId: null,
          createdAt: new Date('2026-01-02T00:00:00Z'),
          updatedAt: new Date('2026-01-02T00:00:00Z'),
        },
      ]
      mockFindMany.mockResolvedValue(filaments)

      const req = new NextRequest('http://localhost:3000/api/filaments')
      const response = await GET(req)
      const data = await response.json()

      expect(response.status).toBe(200)
      expect(mockFindMany).toHaveBeenCalledWith({
        where: { userId: 'test-user' },
        orderBy: { createdAt: 'desc' },
        include: {
          usages: {
            orderBy: { usedAt: 'desc' },
            take: 1,
            select: { id: true, amount: true, usedAt: true },
          },
        },
      })
      expect(data).toHaveLength(1)
      expect(data[0].id).toBe('fil-1')
    })

    it('returns 500 when database query fails', async () => {
      mockFindMany.mockRejectedValue(new Error('DB error'))

      const req = new NextRequest('http://localhost:3000/api/filaments')
      const response = await GET(req)
      const data = await response.json()

      expect(response.status).toBe(500)
      expect(data).toEqual({ error: 'Failed to fetch filaments' })
    })
  })

  describe('POST', () => {
    it('creates a filament with default diameter, weight, and remaining', async () => {
      const created = {
        id: 'fil-2',
        userId: null,
        name: 'Matte Black PLA',
        brand: 'eSun',
        material: 'PLA',
        color: 'Black',
        colorHex: null,
        location: 'Storage',
        locationDetail: null,
        diameter: 1.75,
        weight: 1000,
        remaining: 1000,
        price: null,
        purchaseDate: null,
        notes: null,
        tagId: null,
        createdAt: new Date('2026-01-03T00:00:00Z'),
        updatedAt: new Date('2026-01-03T00:00:00Z'),
      }
      mockCreate.mockResolvedValue(created)

      const req = new NextRequest('http://localhost:3000/api/filaments', {
        method: 'POST',
        body: JSON.stringify({
          name: 'Matte Black PLA',
          brand: 'eSun',
          material: 'PLA',
          color: 'Black',
          colorHex: null,
          location: 'Storage',
          locationDetail: null,
        }),
      })

      const response = await POST(req)
      const data = await response.json()

      expect(response.status).toBe(201)
      expect(mockCreate).toHaveBeenCalledWith({
        data: {
          userId: 'test-user',
          name: 'Matte Black PLA',
          brand: 'eSun',
          material: 'PLA',
          color: 'Black',
          colorHex: null,
          location: 'Storage',
          locationDetail: null,
          diameter: 1.75,
          weight: 1000,
          remaining: 1000,
          price: undefined,
          purchaseDate: null,
          notes: undefined,
          tagId: expect.stringMatching(/^OT3D-PLA-[0-9A-F]{6}$/),
        },
      })
      expect(data.id).toBe('fil-2')
    })

    it('parses purchaseDate and preserves explicit remaining and tagId', async () => {
      const purchaseDate = '2026-01-15'
      const created = {
        id: 'fil-3',
        userId: null,
        name: 'PETG Blue',
        brand: 'Prusament',
        material: 'PETG',
        color: 'Blue',
        colorHex: null,
        location: 'Storage',
        locationDetail: null,
        diameter: 2.85,
        weight: 2000,
        remaining: 500,
        price: 39.5,
        purchaseDate: new Date(purchaseDate),
        notes: 'Dry box',
        tagId: 'CUSTOM-TAG-99',
        createdAt: new Date('2026-01-15T00:00:00Z'),
        updatedAt: new Date('2026-01-15T00:00:00Z'),
      }
      mockCreate.mockResolvedValue(created)

      const req = new NextRequest('http://localhost:3000/api/filaments', {
        method: 'POST',
        body: JSON.stringify({
          name: 'PETG Blue',
          brand: 'Prusament',
          material: 'PETG',
          color: 'Blue',
          colorHex: null,
          location: 'Storage',
          locationDetail: null,
          diameter: 2.85,
          weight: 2000,
          remaining: 500,
          price: 39.5,
          purchaseDate,
          notes: 'Dry box',
          tagId: 'CUSTOM-TAG-99',
        }),
      })

      const response = await POST(req)

      expect(response.status).toBe(201)
      expect(mockCreate).toHaveBeenCalledWith({
        data: {
          userId: 'test-user',
          name: 'PETG Blue',
          brand: 'Prusament',
          material: 'PETG',
          color: 'Blue',
          colorHex: null,
          location: 'Storage',
          locationDetail: null,
          diameter: 2.85,
          weight: 2000,
          remaining: 500,
          price: 39.5,
          purchaseDate: new Date(purchaseDate),
          notes: 'Dry box',
          tagId: 'CUSTOM-TAG-99',
        },
      })
    })

    it('returns 409 when tagId is already assigned', async () => {
      mockCreate.mockRejectedValue({ code: 'P2002' })

      const req = new NextRequest('http://localhost:3000/api/filaments', {
        method: 'POST',
        body: JSON.stringify({ name: 'Duplicate', tagId: 'DUP-1' }),
      })

      const response = await POST(req)
      const data = await response.json()

      expect(response.status).toBe(409)
      expect(data).toEqual({ error: 'Tag ID is already assigned to another filament' })
    })

    it('returns 500 when creation fails', async () => {
      mockCreate.mockRejectedValue(new Error('Insert failed'))

      const req = new NextRequest('http://localhost:3000/api/filaments', {
        method: 'POST',
        body: JSON.stringify({ name: 'Broken' }),
      })

      const response = await POST(req)
      const data = await response.json()

      expect(response.status).toBe(500)
      expect(data).toEqual({ error: 'Failed to create filament' })
    })
  })
})
