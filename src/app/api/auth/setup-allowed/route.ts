import { NextResponse } from 'next/server'
import { userCount } from '@/lib/auth'

export async function GET() {
  const count = await userCount()
  return NextResponse.json({ allowed: count === 0 })
}
