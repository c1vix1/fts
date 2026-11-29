import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { generateOpenTag3DId } from '@/lib/opentag3d'
import { getSession } from '@/lib/auth'
import {
  normalizeColorHex,
  normalizeLocation,
  normalizeLocationDetail,
} from '@/lib/filament-options'

function unauthorized() {
  return NextResponse.json({ error: 'Not authenticated' }, { status: 401 })
}

function isUniqueConstraintError(error: unknown): boolean {
  return (
    typeof error === 'object' &&
    error !== null &&
    'code' in error &&
    (error as { code?: string }).code === 'P2002'
  )
}

export async function GET(request: NextRequest) {
  try {
    const user = await getSession()
    if (!user) return unauthorized()

    const tagId = new URL(request.url).searchParams.get('tagId')
    const filaments = await prisma.filament.findMany({
      where: {
        userId: user.id,
        ...(tagId ? { tagId } : {}),
      },
      orderBy: { createdAt: 'desc' },
      include: {
        usages: {
          orderBy: { usedAt: 'desc' },
          take: 1,
          select: { id: true, amount: true, usedAt: true },
        },
      },
    })
    return NextResponse.json(filaments)
  } catch {
    return NextResponse.json({ error: 'Failed to fetch filaments' }, { status: 500 })
  }
}

export async function POST(request: NextRequest) {
  try {
    const user = await getSession()
    if (!user) return unauthorized()

    const body = await request.json()
    const tagId =
      typeof body.tagId === 'string' && body.tagId.trim()
        ? body.tagId.trim()
        : generateOpenTag3DId(typeof body.material === 'string' ? body.material : undefined)
    const filament = await prisma.filament.create({
      data: {
        userId: user.id,
        name: body.name,
        brand: body.brand,
        material: body.material,
        color: body.color,
        diameter: body.diameter || 1.75,
        weight: body.weight || 1000,
        remaining: body.remaining ?? (body.weight || 1000),
        price: body.price,
        purchaseDate: body.purchaseDate ? new Date(body.purchaseDate) : null,
        notes: body.notes,
        tagId,
        colorHex: normalizeColorHex(body.colorHex),
        location: normalizeLocation(body.location),
        locationDetail: normalizeLocationDetail(body.locationDetail),
      }
    })
    return NextResponse.json(filament, { status: 201 })
  } catch (error) {
    if (isUniqueConstraintError(error)) {
      return NextResponse.json({ error: 'Tag ID is already assigned to another filament' }, { status: 409 })
    }
    return NextResponse.json({ error: 'Failed to create filament' }, { status: 500 })
  }
}