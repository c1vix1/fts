import { describe, it, expect, vi } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'
import { FilamentCard } from '../FilamentCard'
import { Filament } from '@/lib/types'

const baseFilament: Filament = {
  id: 'fil-1',
  name: 'Silk PLA Gold',
  brand: 'Sunlu',
  material: 'PLA',
  color: 'Gold',
  colorHex: null,
  location: 'Storage',
  locationDetail: null,
  diameter: 1.75,
  weight: 1000,
  remaining: 750,
  price: 24.99,
  purchaseDate: '2026-01-10T00:00:00.000Z',
  notes: 'Great shine on vases',
  tagId: null,
  createdAt: '2026-01-10T00:00:00.000Z',
  updatedAt: '2026-01-10T00:00:00.000Z',
}

describe('FilamentCard', () => {
  it('renders filament details, remaining percentage, price, and notes', () => {
    render(<FilamentCard filament={baseFilament} onEdit={vi.fn()} onDelete={vi.fn()} />)

    expect(screen.getByText('Silk PLA Gold')).toBeInTheDocument()
    expect(screen.getByText('Sunlu • PLA')).toBeInTheDocument()
    expect(screen.getByText('75% left')).toBeInTheDocument()
    expect(screen.getByText('750g / 1000g')).toBeInTheDocument()
    expect(screen.getByText('$24.99')).toBeInTheDocument()
    expect(screen.getByText('Great shine on vases')).toBeInTheDocument()
  })

  it('applies low-stock badge styling when remaining is below 20%', () => {
    const lowStockFilament: Filament = {
      ...baseFilament,
      remaining: 150,
    }
    render(<FilamentCard filament={lowStockFilament} onEdit={vi.fn()} onDelete={vi.fn()} />)

    const badge = screen.getByText('15% left')
    expect(badge).toHaveClass('bg-red-100', 'text-red-700')
  })

  it('calls onEdit and onDelete when action buttons are clicked', () => {
    const onEdit = vi.fn()
    const onDelete = vi.fn()

    render(<FilamentCard filament={baseFilament} onEdit={onEdit} onDelete={onDelete} />)

    fireEvent.click(screen.getByLabelText('Edit filament'))
    expect(onEdit).toHaveBeenCalledWith(baseFilament)

    fireEvent.click(screen.getByLabelText('Delete filament'))
    expect(onDelete).toHaveBeenCalledWith('fil-1')
  })
})
