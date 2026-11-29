import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { getSession } from '@/lib/auth'
import {
  OpenTag3DData,
  normalizeDataUrl,
  openTag3DToFilamentDraft,
  parseOpenTag3DJson,
  parseOpenTag3DPayload,
} from '@/lib/opentag3d'

function isBlockedHostname(hostname: string): boolean {
  const lower = hostname.toLowerCase()
  if (lower === 'localhost' || lower === '::1' || lower.endsWith('.local')) return true

  const ipv4Match = lower.match(/^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/)
  if (!ipv4Match) return false

  const [a, b] = ipv4Match.slice(1).map(Number)
  if (a === 10 || a === 127 || a === 0) return true
  if (a === 169 && b === 254) return true
  if (a === 172 && b >= 16 && b <= 31) return true
  if (a === 192 && b === 168) return true
  return false
}

async function fetchOpenTag3DWebApi(urlString: string): Promise<{ data: OpenTag3DData | null; warning?: string }> {
  let url: URL
  try {
    url = new URL(urlString.startsWith('http') ? urlString : `https://${urlString}`)
  } catch {
    return { data: null, warning: 'Invalid OpenTag3D URL format' }
  }

  if (url.protocol !== 'https:' && url.protocol !== 'http:') {
    return { data: null, warning: 'Only HTTP/HTTPS OpenTag3D URLs are supported' }
  }

  if (isBlockedHostname(url.hostname)) {
    return { data: null, warning: 'Local or private network URLs are not fetched automatically' }
  }

  try {
    const res = await fetch(url.toString(), {
      headers: { Accept: 'application/json' },
      signal: AbortSignal.timeout(5000),
    })
    if (!res.ok) {
      return { data: null, warning: `Remote tag URL returned HTTP ${res.status}` }
    }
    const json = await res.json()
    const parsed = parseOpenTag3DJson(json, urlString)
    if (!parsed) {
      return { data: null, warning: 'Remote URL did not return valid OpenTag3D JSON data' }
    }
    return { data: parsed }
  } catch {
    return { data: null, warning: 'Could not reach remote OpenTag3D tag URL; using URL identifier only' }
  }
}

export async function POST(request: NextRequest) {
  try {
    const user = await getSession()
    if (!user) {
      return NextResponse.json({ error: 'Not authenticated' }, { status: 401 })
    }

    const body = await request.json()
    const rawPayload = typeof body?.payload === 'string' ? body.payload.trim() : ''

    if (!rawPayload) {
      return NextResponse.json({ error: 'QR payload is required' }, { status: 400 })
    }

    let parsed = parseOpenTag3DPayload(rawPayload)
    if (!parsed) {
      return NextResponse.json(
        { error: 'Unrecognized OpenTag3D QR payload. Expected OpenTag3D JSON, Base64/Hex binary data, or an OpenTag3D URL.' },
        { status: 400 }
      )
    }

    let fetchWarning: string | undefined
    if (parsed.sourceFormat === 'url' && parsed.dataUrl) {
      const remote = await fetchOpenTag3DWebApi(parsed.dataUrl)
      fetchWarning = remote.warning
      if (remote.data) {
        parsed = {
          ...remote.data,
          dataUrl: parsed.dataUrl,
          tagId: remote.data.serial || normalizeDataUrl(parsed.dataUrl),
          rawPayload,
        }
      }
    }

    const candidateTagIds = Array.from(
      new Set([
        parsed.tagId,
        parsed.serial,
        parsed.dataUrl ? normalizeDataUrl(parsed.dataUrl) : undefined,
        parsed.sku,
      ].filter((v): v is string => Boolean(v)))
    )

    const matchedFilament = candidateTagIds.length > 0
      ? await prisma.filament.findFirst({
          where: { tagId: { in: candidateTagIds }, userId: user.id },
        })
      : null

    const filamentDraft = openTag3DToFilamentDraft(parsed)

    return NextResponse.json({
      parsed,
      matchedFilament,
      filamentDraft,
      ...(fetchWarning ? { warning: fetchWarning } : {}),
    })
  } catch {
    return NextResponse.json({ error: 'Failed to resolve OpenTag3D QR payload' }, { status: 500 })
  }
}
