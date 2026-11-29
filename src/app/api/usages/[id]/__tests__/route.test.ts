import { describe, it, expect, vi, beforeEach } from 'vitest'
import { NextRequest } from 'next/server'
import { DELETE } from '../route'
import { prisma } from '@/lib/prisma'

vi.mock('@/lib/prisma', () => ({
  prisma: {
    usage: {
      findFirst: vi.fn(),
      findUnique: vi.fn(),
      delete: vi.fn(),
    },
    filament: {
      update: vi.fn(),
    },
    $transaction: vi.fn(),
  },
}))

const mockFindFirst = vi.mocked(prisma.usage.findFirst)
const mockFindUnique = vi.mocked(prisma.usage.findUnique)
const mockTransaction = vi.mocked(prisma.$transaction)

const context = (id: string) => ({ params: Promise.resolve({ id }) })

describe('/api/usages/[id]', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('returns 404 when usage record is not found', async () => {
    mockFindFirst.mockResolvedValue(null)

    const req = new NextRequest('http://localhost:3000/api/usages/missing', {
      method: 'DELETE',
    })
    const response = await DELETE(req, context('missing'))
    const data = await response.json()

    expect(response.status).toBe(404)
    expect(data).toEqual({ error: 'Usage record not found' })
  })

  it('deletes usage and restores filament remaining amount in a transaction', async () => {
    mockFindFirst.mockResolvedValue({
      id: 'use-1',
      filamentId: 'fil-1',
      amount: 42.5,
      project: 'Test',
      notes: null,
      usedAt: new Date(),
      createdAt: new Date(),
    })

    const txUsageDelete = vi.fn().mockResolvedValue({})
    const txFilamentUpdate = vi.fn().mockResolvedValue({})

    mockTransaction.mockImplementation(async (callback) => {
      const tx = {
        usage: { delete: txUsageDelete },
        filament: { update: txFilamentUpdate },
      } as unknown as Parameters<typeof callback>[0]
      return callback(tx)
    })

    const req = new NextRequest('http://localhost:3000/api/usages/use-1', {
      method: 'DELETE',
    })
    const response = await DELETE(req, context('use-1'))
    const data = await response.json()

    expect(response.status).toBe(200)
    expect(txUsageDelete).toHaveBeenCalledWith({ where: { id: 'use-1' } })
    expect(txFilamentUpdate).toHaveBeenCalledWith({
      where: { id: 'fil-1' },
      data: { remaining: { increment: 42.5 } },
    })
    expect(data).toEqual({ success: true })
  })

  it('returns 500 when transaction fails', async () => {
    mockFindFirst.mockResolvedValue({
      id: 'use-1',
      filamentId: 'fil-1',
      amount: 42.5,
      project: 'Test',
      notes: null,
      usedAt: new Date(),
      createdAt: new Date(),
    })
    mockTransaction.mockRejectedValue(new Error('DB error'))

    const req = new NextRequest('http://localhost:3000/api/usages/use-1', {
      method: 'DELETE',
    })
    const response = await DELETE(req, context('use-1'))
    const data = await response.json()

    expect(response.status).toBe(500)
    expect(data).toEqual({ error: 'Failed to delete usage' })
  })
})
