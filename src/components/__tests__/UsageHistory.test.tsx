import { describe, it, expect, vi } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'
import { UsageHistory } from '../UsageHistory'
import { Usage } from '@/lib/types'

const sampleUsage: Usage = {
  id: 'use-1',
  filamentId: 'fil-1',
  amount: 32.5,
  project: 'Headphone Stand',
  notes: 'Printed cleanly',
  usedAt: '2026-03-01T14:30:00.000Z',
  createdAt: '2026-03-01T14:30:00.000Z',
  filament: {
    id: 'fil-1',
    name: 'Matte Black',
    brand: 'eSun',
    material: 'PLA',
    color: 'Black',
    colorHex: null,
    location: 'Storage',
    locationDetail: null,
    diameter: 1.75,
    weight: 1000,
    remaining: 967.5,
    price: null,
    purchaseDate: null,
    notes: null,
    tagId: null,
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
  },
}

describe('UsageHistory', () => {
  it('renders empty state when there are no usage records', () => {
    render(<UsageHistory usages={[]} onDelete={vi.fn()} />)

    expect(screen.getByText('No usage records yet')).toBeInTheDocument()
  })

  it('renders usage entries and invokes onDelete', () => {
    const onDelete = vi.fn()
    render(<UsageHistory usages={[sampleUsage]} onDelete={onDelete} />)

    expect(screen.getByText('Matte Black')).toBeInTheDocument()
    expect(screen.getByText('32.5g used')).toBeInTheDocument()
    expect(screen.getByText('Headphone Stand')).toBeInTheDocument()
    expect(screen.getByText('Printed cleanly')).toBeInTheDocument()

    fireEvent.click(screen.getByLabelText('Delete usage record'))
    expect(onDelete).toHaveBeenCalledWith('use-1')
  })
})
