import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { getSession } from '@/lib/auth'

function unauthorized() {
  return NextResponse.json({ error: 'Not authenticated' }, { status: 401 })
}

export async function GET(request: NextRequest) {
  try {
    const user = await getSession()
    if (!user) return unauthorized()

    const { searchParams } = new URL(request.url)
    const filamentId = searchParams.get('filamentId')
    const limit = searchParams.get('limit') ? parseInt(searchParams.get('limit')!) : undefined

    const where: { filamentId?: string; filament?: { userId: string } } = { filament: { userId: user.id } }
    if (filamentId) where.filamentId = filamentId

    const usages = await prisma.usage.findMany({
      where,
      orderBy: { usedAt: 'desc' },
      take: limit,
      include: {
        filament: {
          select: { id: true, name: true, brand: true, color: true, material: true }
        }
      }
    })
    return NextResponse.json(usages)
  } catch {
    return NextResponse.json({ error: 'Failed to fetch usages' }, { status: 500 })
  }
}

export async function POST(request: NextRequest) {
  try {
    const user = await getSession()
    if (!user) return unauthorized()

    const body = await request.json()
    const { filamentId, amount, project, notes, usedAt } = body

    if (!filamentId || !amount || amount <= 0) {
      return NextResponse.json({ error: 'Filament ID and positive amount are required' }, { status: 400 })
    }

    const filament = await prisma.filament.findFirst({ where: { id: filamentId, userId: user.id } })
    if (!filament) {
      return NextResponse.json({ error: 'Filament not found' }, { status: 404 })
    }

    if (filament.remaining < amount) {
      return NextResponse.json({ error: 'Not enough filament remaining' }, { status: 400 })
    }

    const usage = await prisma.$transaction(async (tx) => {
      const newUsage = await tx.usage.create({
        data: {
          filamentId,
          amount,
          project,
          notes,
          usedAt: usedAt ? new Date(usedAt) : new Date(),
        },
        include: {
          filament: {
            select: { id: true, name: true, brand: true, color: true, material: true }
          }
        }
      })

      await tx.filament.update({
        where: { id: filamentId },
        data: { remaining: { decrement: amount } }
      })

      return newUsage
    })

    return NextResponse.json(usage, { status: 201 })
  } catch {
    return NextResponse.json({ error: 'Failed to record usage' }, { status: 500 })
  }
}