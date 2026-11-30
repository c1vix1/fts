import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { userCount, hashPassword, createSessionToken, setSessionCookie } from '@/lib/auth'

export async function POST(request: NextRequest) {
  try {
    const count = await userCount().catch(() => 0)
    if (count > 0) {
      return NextResponse.json({ error: 'Setup already completed' }, { status: 403 })
    }

    const body = await request.json()
    const username = String(body.username ?? '').trim()
    const password = String(body.password ?? '')
    if (!username || !password) {
      return NextResponse.json({ error: 'Username and password are required' }, { status: 400 })
    }
    if (password.length < 6) {
      return NextResponse.json({ error: 'Password must be at least 6 characters' }, { status: 400 })
    }

    const passwordHash = await hashPassword(password)
    const user = await prisma.user.create({
      data: { username, passwordHash, isAdmin: true },
    })

    // Backfill legacy data (filaments without an owner) to this first admin.
    await prisma.filament.updateMany({
      where: { userId: null },
      data: { userId: user.id },
    })

    const token = await createSessionToken({
      id: user.id,
      username: user.username,
      isAdmin: true,
    })
    setSessionCookie(token)

    return NextResponse.json({ id: user.id, username: user.username, isAdmin: true }, { status: 201 })
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Setup failed'
    if (message.includes('Unique constraint')) {
      return NextResponse.json({ error: 'Username already taken' }, { status: 409 })
    }
    return NextResponse.json({ error: 'Setup failed' }, { status: 500 })
  }
}
