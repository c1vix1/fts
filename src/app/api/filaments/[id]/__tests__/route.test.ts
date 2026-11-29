import { describe, it, expect, vi, beforeEach } from 'vitest'
import { NextRequest } from 'next/server'
import { GET, PUT, DELETE } from '../route'
import { prisma } from '@/lib/prisma'

vi.mock('@/lib/prisma', () => ({
  prisma: {
    filament: {
      findFirst: vi.fn(),
      findUnique: vi.fn(),
      update: vi.fn(),
      delete: vi.fn(),
    },
  },
}))

const mockFindFirst = vi.mocked(prisma.filament.findFirst)
const mockUpdate = vi.mocked(prisma.filament.update)
const mockDelete = vi.mocked(prisma.filament.delete)

const context = (id: string) => ({ params: Promise.resolve({ id }) })

describe('/api/filaments/[id]', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  describe('GET', () => {
    it('returns the filament when found', async () => {
      const filament = {
        id: 'fil-1',
        userId: null,
        name: 'PLA Red',
        brand: 'Sunlu',
        material: 'PLA',
        color: 'Red',
        colorHex: null,
        location: 'Storage',
        locationDetail: null,
        diameter: 1.75,
        weight: 1000,
        remaining: 750,
        price: 19.99,
        purchaseDate: null,
        notes: null,
        tagId: null,
        createdAt: new Date(),
        updatedAt: new Date(),
      }
      mockFindFirst.mockResolvedValue(filament)

      const req = new NextRequest('http://localhost:3000/api/filaments/fil-1')
      const response = await GET(req, context('fil-1'))
      const data = await response.json()

      expect(response.status).toBe(200)
      expect(mockFindFirst).toHaveBeenCalledWith({ where: { id: 'fil-1', userId: 'test-user' } })
      expect(data.id).toBe('fil-1')
    })

    it('returns 404 when filament is not found', async () => {
      mockFindFirst.mockResolvedValue(null)

      const req = new NextRequest('http://localhost:3000/api/filaments/missing')
      const response = await GET(req, context('missing'))
      const data = await response.json()

      expect(response.status).toBe(404)
      expect(data).toEqual({ error: 'Filament not found' })
    })

    it('returns 500 when fetch fails', async () => {
      mockFindFirst.mockRejectedValue(new Error('DB error'))

      const req = new NextRequest('http://localhost:3000/api/filaments/fil-1')
      const response = await GET(req, context('fil-1'))
      const data = await response.json()

      expect(response.status).toBe(500)
      expect(data).toEqual({ error: 'Failed to fetch filament' })
    })
  })

  describe('PUT', () => {
    it('updates filament fields and returns updated record', async () => {
      const updated = {
        id: 'fil-1',
        userId: null,
        name: 'PLA Crimson',
        brand: 'Sunlu',
        material: 'PLA',
        color: 'Crimson',
        colorHex: null,
        location: 'Storage',
        locationDetail: null,
        diameter: 1.75,
        weight: 1000,
        remaining: 500,
        price: 21.5,
        purchaseDate: new Date('2026-02-01'),
        notes: 'Updated',
        tagId: null,
        createdAt: new Date(),
        updatedAt: new Date(),
      }
      mockFindFirst.mockResolvedValue(updated)
      mockUpdate.mockResolvedValue(updated)

      const req = new NextRequest('http://localhost:3000/api/filaments/fil-1', {
        method: 'PUT',
        body: JSON.stringify({
          name: 'PLA Crimson',
          brand: 'Sunlu',
          material: 'PLA',
          color: 'Crimson',
          colorHex: null,
          location: 'Storage',
          locationDetail: null,
          diameter: 1.75,
          weight: 1000,
          remaining: 500,
          price: 21.5,
          purchaseDate: '2026-02-01',
          notes: 'Updated',
        }),
      })

      const response = await PUT(req, context('fil-1'))
      const data = await response.json()

      expect(response.status).toBe(200)
      expect(mockUpdate).toHaveBeenCalledWith({
        where: { id: 'fil-1' },
        data: {
          name: 'PLA Crimson',
          brand: 'Sunlu',
          material: 'PLA',
          color: 'Crimson',
          colorHex: null,
          location: 'Storage',
          locationDetail: null,
          diameter: 1.75,
          weight: 1000,
          remaining: 500,
          price: 21.5,
          purchaseDate: new Date('2026-02-01'),
          notes: 'Updated',
        },
      })
      expect(data.name).toBe('PLA Crimson')
    })

    it('returns 500 when update fails', async () => {
      mockFindFirst.mockResolvedValue({
        id: 'fil-1', name: 'PLA', brand: 'Sunlu', material: 'PLA', color: 'Red',
        userId: null,
        colorHex: null, location: 'Storage', locationDetail: null, diameter: 1.75,
        weight: 1000, remaining: 1000, price: null, purchaseDate: null, notes: null,
        tagId: null, createdAt: new Date(), updatedAt: new Date(),
      })
      mockUpdate.mockRejectedValue(new Error('Update failed'))

      const req = new NextRequest('http://localhost:3000/api/filaments/fil-1', {
        method: 'PUT',
        body: JSON.stringify({ name: 'PLA' }),
      })

      const response = await PUT(req, context('fil-1'))
      const data = await response.json()

      expect(response.status).toBe(500)
      expect(data).toEqual({ error: 'Failed to update filament' })
    })
  })

  describe('DELETE', () => {
    it('deletes the filament and returns success', async () => {
      mockFindFirst.mockResolvedValue({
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
        remaining: 1000,
        price: null,
        purchaseDate: null,
        notes: null,
        tagId: null,
        createdAt: new Date(),
        updatedAt: new Date(),
      })
      mockDelete.mockResolvedValue({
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
        remaining: 1000,
        price: null,
        purchaseDate: null,
        notes: null,
        tagId: null,
        createdAt: new Date(),
        updatedAt: new Date(),
      })

      const req = new NextRequest('http://localhost:3000/api/filaments/fil-1', {
        method: 'DELETE',
      })

      const response = await DELETE(req, context('fil-1'))
      const data = await response.json()

      expect(response.status).toBe(200)
      expect(mockDelete).toHaveBeenCalledWith({ where: { id: 'fil-1' } })
      expect(data).toEqual({ success: true })
    })

    it('returns 500 when delete fails', async () => {
      mockFindFirst.mockResolvedValue({
        id: 'fil-1', name: 'PLA', brand: 'Sunlu', material: 'PLA', color: 'Red',
        userId: null,
        colorHex: null, location: 'Storage', locationDetail: null, diameter: 1.75,
        weight: 1000, remaining: 1000, price: null, purchaseDate: null, notes: null,
        tagId: null, createdAt: new Date(), updatedAt: new Date(),
      })
      mockDelete.mockRejectedValue(new Error('Delete failed'))

      const req = new NextRequest('http://localhost:3000/api/filaments/fil-1', {
        method: 'DELETE',
      })

      const response = await DELETE(req, context('fil-1'))
      const data = await response.json()

      expect(response.status).toBe(500)
      expect(data).toEqual({ error: 'Failed to delete filament' })
    })
  })
})
