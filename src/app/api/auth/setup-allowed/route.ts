import { NextResponse } from 'next/server'
import { userCount } from '@/lib/auth'

export async function GET() {
  let count = 0
  try {
    count = await userCount()
  } catch {
    // User table may not exist yet on a completely fresh database; treat as empty.
    count = 0
  }
  return NextResponse.json({ allowed: count === 0 })
}
