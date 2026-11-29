import { describe, it, expect, vi, beforeEach } from 'vitest'
import { NextRequest } from 'next/server'
import { GET, POST } from '../route'
import { prisma } from '@/lib/prisma'

vi.mock('@/lib/prisma', () => ({
  prisma: {
    usage: {
      findMany: vi.fn(),
      create: vi.fn(),
    },
    filament: {
      findFirst: vi.fn(),
      findUnique: vi.fn(),
      update: vi.fn(),
    },
    $transaction: vi.fn(),
  },
}))

const mockUsageFindMany = vi.mocked(prisma.usage.findMany)
const mockFilamentFindFirst = vi.mocked(prisma.filament.findFirst)
const mockTransaction = vi.mocked(prisma.$transaction)

describe('/api/usages', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  describe('GET', () => {
    it('fetches usages with filamentId and limit query parameters', async () => {
      mockUsageFindMany.mockResolvedValue([])

      const req = new NextRequest('http://localhost:3000/api/usages?filamentId=fil-1&limit=10')
      const response = await GET(req)

      expect(response.status).toBe(200)
      expect(mockUsageFindMany).toHaveBeenCalledWith({
        where: { filamentId: 'fil-1', filament: { userId: 'test-user' } },
        orderBy: { usedAt: 'desc' },
        take: 10,
        include: {
          filament: {
            select: { id: true, name: true, brand: true, color: true, material: true },
          },
        },
      })
    })

    it('fetches all usages when no query params are supplied', async () => {
      mockUsageFindMany.mockResolvedValue([])

      const req = new NextRequest('http://localhost:3000/api/usages')
      const response = await GET(req)

      expect(response.status).toBe(200)
      expect(mockUsageFindMany).toHaveBeenCalledWith({
        where: { filament: { userId: 'test-user' } },
        orderBy: { usedAt: 'desc' },
        take: undefined,
        include: {
          filament: {
            select: { id: true, name: true, brand: true, color: true, material: true },
          },
        },
      })
    })

    it('returns 500 when fetch fails', async () => {
      mockUsageFindMany.mockRejectedValue(new Error('DB error'))

      const req = new NextRequest('http://localhost:3000/api/usages')
      const response = await GET(req)
      const data = await response.json()

      expect(response.status).toBe(500)
      expect(data).toEqual({ error: 'Failed to fetch usages' })
    })
  })

  describe('POST', () => {
    it('returns 400 when filamentId is missing or amount is not positive', async () => {
      const req = new NextRequest('http://localhost:3000/api/usages', {
        method: 'POST',
        body: JSON.stringify({ filamentId: '', amount: 0 }),
      })

      const response = await POST(req)
      const data = await response.json()

      expect(response.status).toBe(400)
      expect(data).toEqual({ error: 'Filament ID and positive amount are required' })
    })

    it('returns 404 when filament does not exist', async () => {
      mockFilamentFindFirst.mockResolvedValue(null)

      const req = new NextRequest('http://localhost:3000/api/usages', {
        method: 'POST',
        body: JSON.stringify({ filamentId: 'missing', amount: 25 }),
      })

      const response = await POST(req)
      const data = await response.json()

      expect(response.status).toBe(404)
      expect(data).toEqual({ error: 'Filament not found' })
    })

    it('returns 400 when amount exceeds remaining filament', async () => {
      mockFilamentFindFirst.mockResolvedValue({
        id: 'fil-1',
        userId: null,
        name: 'PLA',
        brand: 'Sunlu',
        material: 'PLA',
        color: 'Red',
        colorHex: null,
        location: 'Storage',
        locationDetail: null,
        diameter: 1.75,
        weight: 1000,
        remaining: 20,
        price: null,
        purchaseDate: null,
        notes: null,
        tagId: null,
        createdAt: new Date(),
        updatedAt: new Date(),
      })

      const req = new NextRequest('http://localhost:3000/api/usages', {
        method: 'POST',
        body: JSON.stringify({ filamentId: 'fil-1', amount: 50 }),
      })

      const response = await POST(req)
      const data = await response.json()

      expect(response.status).toBe(400)
      expect(data).toEqual({ error: 'Not enough filament remaining' })
    })

    it('records usage and decrements remaining stock in a transaction', async () => {
      mockFilamentFindFirst.mockResolvedValue({
        id: 'fil-1',
        userId: null,
        name: 'PLA',
        brand: 'Sunlu',
        material: 'PLA',
        color: 'Red',
        colorHex: null,
        location: 'Storage',
        locationDetail: null,
        diameter: 1.75,
        weight: 1000,
        remaining: 500,
        price: null,
        purchaseDate: null,
        notes: null,
        tagId: null,
        createdAt: new Date(),
        updatedAt: new Date(),
      })

      const createdUsage = {
        id: 'use-1',
        filamentId: 'fil-1',
        amount: 75,
        project: 'Bracket',
        notes: '0.2mm layer',
        usedAt: new Date('2026-03-01T12:00:00Z'),
        createdAt: new Date('2026-03-01T12:00:00Z'),
        filament: {
          id: 'fil-1',
          userId: null,
          name: 'PLA',
          brand: 'Sunlu',
          color: 'Red',
          colorHex: null,
          location: 'Storage',
          locationDetail: null,
          material: 'PLA',
        },
      }

      const txUsageCreate = vi.fn().mockResolvedValue(createdUsage)
      const txFilamentUpdate = vi.fn().mockResolvedValue({})

      mockTransaction.mockImplementation(async (callback) => {
        const tx = {
          usage: { create: txUsageCreate },
          filament: { update: txFilamentUpdate },
        } as unknown as Parameters<typeof callback>[0]
        return callback(tx)
      })

      const req = new NextRequest('http://localhost:3000/api/usages', {
        method: 'POST',
        body: JSON.stringify({
          filamentId: 'fil-1',
          amount: 75,
          project: 'Bracket',
          notes: '0.2mm layer',
          usedAt: '2026-03-01T12:00:00Z',
        }),
      })

      const response = await POST(req)
      const data = await response.json()

      expect(response.status).toBe(201)
      expect(txUsageCreate).toHaveBeenCalledWith({
        data: {
          filamentId: 'fil-1',
          amount: 75,
          project: 'Bracket',
          notes: '0.2mm layer',
          usedAt: new Date('2026-03-01T12:00:00Z'),
        },
        include: {
          filament: {
            select: { id: true, name: true, brand: true, color: true, material: true },
          },
        },
      })
      expect(txFilamentUpdate).toHaveBeenCalledWith({
        where: { id: 'fil-1' },
        data: { remaining: { decrement: 75 } },
      })
      expect(data.id).toBe('use-1')
    })
  })
})
