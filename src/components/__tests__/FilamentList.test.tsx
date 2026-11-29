import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, fireEvent, waitFor } from '@testing-library/react'
import { FilamentList } from '../FilamentList'

const filaments = [
  {
    id: 'fil-1',
    name: 'Silk PLA Gold',
    brand: 'Sunlu',
    material: 'PLA',
    color: 'Gold',
    colorHex: '#d4af37',
    diameter: 1.75,
    weight: 1000,
    remaining: 800,
    price: null,
    purchaseDate: null,
    notes: null,
    tagId: null,
    location: 'Storage',
    locationDetail: 'Zone 1, Spool 2',
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
    usages: [],
  },
  {
    id: 'fil-2',
    name: 'Matte Black PETG',
    brand: 'eSun',
    material: 'PETG',
    color: 'Black',
    colorHex: '#111827',
    diameter: 1.75,
    weight: 1000,
    remaining: 100,
    price: null,
    purchaseDate: null,
    notes: null,
    tagId: null,
    location: 'AMS',
    locationDetail: null,
    createdAt: '2026-01-02T00:00:00.000Z',
    updatedAt: '2026-01-02T00:00:00.000Z',
    usages: [],
  },
]

describe('FilamentList', () => {
  beforeEach(() => {
    vi.restoreAllMocks()
    window.sessionStorage.clear()
  })

  it('filters the grid by search text', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      new Response(JSON.stringify(filaments), { status: 200 })
    )

    render(<FilamentList />)

    await waitFor(() => {
      expect(screen.getByText('Silk PLA Gold')).toBeInTheDocument()
      expect(screen.getAllByText('Matte Black PETG').length).toBeGreaterThan(0)
    })

    fireEvent.change(screen.getByLabelText('Search filaments'), { target: { value: 'petg' } })

    expect(screen.queryByText('Silk PLA Gold')).not.toBeInTheDocument()
    expect(screen.getAllByText('Matte Black PETG').length).toBeGreaterThan(0)
  })

  it('shows a dismissible low-stock banner and dismisses it', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      new Response(JSON.stringify(filaments), { status: 200 })
    )

    render(<FilamentList />)

    await waitFor(() => {
      expect(screen.getByText('1 spool running low')).toBeInTheDocument()
    })

    fireEvent.click(screen.getByLabelText('Dismiss low stock warning'))
    expect(screen.queryByText('1 spool running low')).not.toBeInTheDocument()
  })
})
