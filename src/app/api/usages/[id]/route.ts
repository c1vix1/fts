import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'

export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params
    const usage = await prisma.usage.findUnique({ where: { id } })
    if (!usage) {
      return NextResponse.json({ error: 'Usage record not found' }, { status: 404 })
    }

    await prisma.$transaction(async (tx) => {
      await tx.usage.delete({ where: { id } })
      await tx.filament.update({
        where: { id: usage.filamentId },
        data: { remaining: { increment: usage.amount } }
      })
    })

    return NextResponse.json({ success: true })
  } catch {
    return NextResponse.json({ error: 'Failed to delete usage' }, { status: 500 })
  }
}