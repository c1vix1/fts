import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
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

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const user = await getSession()
    if (!user) return unauthorized()

    const { id } = await params
    const filament = await prisma.filament.findFirst({
      where: { id, userId: user.id },
    })
    if (!filament) {
      return NextResponse.json({ error: 'Filament not found' }, { status: 404 })
    }
    return NextResponse.json(filament)
  } catch {
    return NextResponse.json({ error: 'Failed to fetch filament' }, { status: 500 })
  }
}

export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const user = await getSession()
    if (!user) return unauthorized()

    const { id } = await params
    const existing = await prisma.filament.findFirst({ where: { id, userId: user.id } })
    if (!existing) {
      return NextResponse.json({ error: 'Filament not found' }, { status: 404 })
    }

    const body = await request.json()
    const tagIdUpdate =
      body.tagId !== undefined
        ? { tagId: typeof body.tagId === 'string' && body.tagId.trim() ? body.tagId.trim() : null }
        : {}
    const purchaseDateUpdate =
      body.purchaseDate !== undefined
        ? { purchaseDate: body.purchaseDate ? new Date(body.purchaseDate) : null }
        : {}
    const colorHexUpdate =
      body.colorHex !== undefined ? { colorHex: normalizeColorHex(body.colorHex) } : {}
    const locationUpdate =
      body.location !== undefined ? { location: normalizeLocation(body.location) } : {}
    const locationDetailUpdate =
      body.locationDetail !== undefined
        ? { locationDetail: normalizeLocationDetail(body.locationDetail) }
        : {}
    const filament = await prisma.filament.update({
      where: { id },
      data: {
        name: body.name,
        brand: body.brand,
        material: body.material,
        color: body.color,
        diameter: body.diameter,
        weight: body.weight,
        remaining: body.remaining,
        price: body.price,
        notes: body.notes,
        ...purchaseDateUpdate,
        ...tagIdUpdate,
        ...colorHexUpdate,
        ...locationUpdate,
        ...locationDetailUpdate,
      }
    })
    return NextResponse.json(filament)
  } catch (error) {
    if (isUniqueConstraintError(error)) {
      return NextResponse.json({ error: 'Tag ID is already assigned to another filament' }, { status: 409 })
    }
    return NextResponse.json({ error: 'Failed to update filament' }, { status: 500 })
  }
}

export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const user = await getSession()
    if (!user) return unauthorized()

    const { id } = await params
    const existing = await prisma.filament.findFirst({ where: { id, userId: user.id } })
    if (!existing) {
      return NextResponse.json({ error: 'Filament not found' }, { status: 404 })
    }
    await prisma.filament.delete({ where: { id } })
    return NextResponse.json({ success: true })
  } catch {
    return NextResponse.json({ error: 'Failed to delete filament' }, { status: 500 })
  }
}