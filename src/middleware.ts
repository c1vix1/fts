import { NextResponse } from 'next/server'
import type { NextRequest } from 'next/server'
import { jwtVerify } from 'jose'

const SECRET = new TextEncoder().encode(
  process.env.AUTH_SECRET || 'dev-secret-change-me-in-production-please'
)
const COOKIE = 'fts_session'

const PUBLIC_PATHS = ['/', '/login', '/setup', '/register']

export async function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl

  if (
    pathname.startsWith('/_next') ||
    pathname.startsWith('/favicon') ||
    pathname.startsWith('/api/auth')
  ) {
    return NextResponse.next()
  }

  const isPublic = PUBLIC_PATHS.some(
    p => pathname === p || pathname.startsWith(p + '/')
  )

  const token = request.cookies.get(COOKIE)?.value
  let session: { sub?: string } | null = null
  if (token) {
    try {
      const { payload } = await jwtVerify(token, SECRET)
      session = payload as { sub?: string }
    } catch {
      session = null
    }
  }

  if (isPublic) {
    if (session && (pathname === '/' || pathname === '/login')) {
      return NextResponse.redirect(new URL('/home', request.url))
    }
    return NextResponse.next()
  }

  if (!session) {
    const url = new URL('/', request.url)
    url.searchParams.set('next', pathname)
    return NextResponse.redirect(url)
  }

  return NextResponse.next()
}

export const config = {
  matcher: ['/((?!_next/static|_next/image|favicon.ico).*)'],
}
