import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, fireEvent, waitFor } from '@testing-library/react'
import ScanPage from '../page'

describe('ScanPage', () => {
  beforeEach(() => {
    vi.restoreAllMocks()
  })

  it('resolves a scanned OpenTag3D QR payload to a matched spool and logs filament usage', async () => {
    const matchedSpool = {
      id: 'fil-1',
      name: 'Polar Filament PLA Orange',
      brand: 'Polar Filament',
      material: 'PLA',
      color: '#ffa64d',
      diameter: 1.75,
      weight: 1000,
      remaining: 800,
      price: null,
      purchaseDate: null,
      notes: null,
      tagId: 'PF-001',
      createdAt: '2026-01-01T00:00:00.000Z',
      updatedAt: '2026-01-01T00:00:00.000Z',
    }

    const fetchMock = vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
      const url = typeof input === 'string' ? input : input.toString()
      if (url === '/api/filaments') {
        return new Response(JSON.stringify([matchedSpool]), { status: 200 })
      }
      if (url === '/api/opentag3d/resolve') {
        return new Response(
          JSON.stringify({
            parsed: {
              sourceFormat: 'json',
              manufacturer: 'Polar Filament',
              material: 'PLA',
              colorName: 'Orange',
              colorHex: '#ffa64d',
              diameter: 1.75,
              weight: 1000,
              tagId: 'PF-001',
              rawPayload: '{}',
            },
            matchedFilament: matchedSpool,
            filamentDraft: {
              name: 'Polar Filament PLA Orange',
              brand: 'Polar Filament',
              material: 'PLA',
              color: '#ffa64d',
              diameter: 1.75,
              weight: 1000,
              remaining: 1000,
              tagId: 'PF-001',
            },
          }),
          { status: 200 }
        )
      }
      if (url === '/api/usages') {
        return new Response(
          JSON.stringify({
            id: 'use-1',
            filamentId: 'fil-1',
            amount: 35,
            project: 'Benchy',
            notes: null,
            usedAt: '2026-03-01T12:00:00.000Z',
            createdAt: '2026-03-01T12:00:00.000Z',
          }),
          { status: 201 }
        )
      }
      return new Response(JSON.stringify({ error: 'Not found' }), { status: 404 })
    })

    render(<ScanPage />)

    fireEvent.change(screen.getByLabelText('OpenTag3D QR Payload'), {
      target: { value: '{"tag_version":"2.004","material":"PLA","manufacturer":"Polar Filament","serial":"PF-001"}' },
    })
    fireEvent.click(screen.getByRole('button', { name: 'Resolve OpenTag3D Tag' }))

    expect(await screen.findByText('Log Usage for This Spool')).toBeInTheDocument()
    expect(screen.getByText('800g / 1000g left')).toBeInTheDocument()

    fireEvent.change(screen.getByLabelText('Amount Used (g) *'), { target: { value: '35' } })
    fireEvent.change(screen.getByLabelText('Project (optional)'), { target: { value: 'Benchy' } })
    fireEvent.click(screen.getByRole('button', { name: 'Record Usage' }))

    expect(
      await screen.findByText('Logged 35g usage for Polar Filament PLA Orange (765g remaining).')
    ).toBeInTheDocument()
    expect(screen.getByText('765g / 1000g left')).toBeInTheDocument()
    expect(fetchMock).toHaveBeenCalledWith(
      '/api/usages',
      expect.objectContaining({ method: 'POST' })
    )
  })

  it('allows linking an unrecognized OpenTag3D tag to an existing spool', async () => {
    const existingSpool = {
      id: 'fil-2',
      name: 'Sunlu Gold PLA',
      brand: 'Sunlu',
      material: 'PLA',
      color: 'Gold',
      diameter: 1.75,
      weight: 1000,
      remaining: 900,
      price: null,
      purchaseDate: null,
      notes: null,
      tagId: null,
      createdAt: '2026-01-01T00:00:00.000Z',
      updatedAt: '2026-01-01T00:00:00.000Z',
    }

    vi.spyOn(globalThis, 'fetch').mockImplementation(async (input, init) => {
      const url = typeof input === 'string' ? input : input.toString()
      if (url === '/api/filaments') {
        return new Response(JSON.stringify([existingSpool]), { status: 200 })
      }
      if (url === '/api/opentag3d/resolve') {
        return new Response(
          JSON.stringify({
            parsed: {
              sourceFormat: 'json',
              manufacturer: 'Sunlu',
              material: 'PLA',
              colorName: 'Gold',
              tagId: 'SUN-123',
              rawPayload: '{}',
            },
            matchedFilament: null,
            filamentDraft: {
              name: 'Sunlu PLA Gold',
              brand: 'Sunlu',
              material: 'PLA',
              color: 'Gold',
              diameter: 1.75,
              weight: 1000,
              remaining: 1000,
              tagId: 'SUN-123',
            },
          }),
          { status: 200 }
        )
      }
      if (url === '/api/filaments/fil-2' && init?.method === 'PUT') {
        return new Response(JSON.stringify({ ...existingSpool, tagId: 'SUN-123' }), { status: 200 })
      }
      return new Response(JSON.stringify({ error: 'Not found' }), { status: 404 })
    })

    render(<ScanPage />)

    fireEvent.change(screen.getByLabelText('OpenTag3D QR Payload'), {
      target: { value: '{"tag_version":"2.004","material":"PLA","manufacturer":"Sunlu","serial":"SUN-123"}' },
    })
    fireEvent.click(screen.getByRole('button', { name: 'Resolve OpenTag3D Tag' }))

    expect(await screen.findByText('Link This Tag or Add New Spool')).toBeInTheDocument()

    await waitFor(() => {
      expect(screen.getByLabelText('Link to an existing spool')).toBeInTheDocument()
    })

    fireEvent.change(screen.getByLabelText('Link to an existing spool'), { target: { value: 'fil-2' } })
    fireEvent.click(screen.getByRole('button', { name: 'Link Tag' }))

    expect(await screen.findByText('Log Usage for This Spool')).toBeInTheDocument()
    expect(screen.getByText('Linked tag "SUN-123" to Sunlu Gold PLA.')).toBeInTheDocument()
  })
})
