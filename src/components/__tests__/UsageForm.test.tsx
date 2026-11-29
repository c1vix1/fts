import { describe, it, expect, vi } from 'vitest'
import { render, screen, fireEvent, waitFor } from '@testing-library/react'
import { UsageForm } from '../UsageForm'
import { Filament } from '@/lib/types'

const filaments: Filament[] = [
  {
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
    remaining: 150,
    price: 25,
    purchaseDate: null,
    notes: null,
    tagId: null,
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
  },
]

describe('UsageForm', () => {
  it('displays selected filament summary and validates amount against remaining stock', async () => {
    const onSubmit = vi.fn().mockResolvedValue(undefined)
    render(<UsageForm filaments={filaments} onSubmit={onSubmit} onCancel={vi.fn()} defaultFilamentId="fil-1" />)

    expect(screen.getByText('Selected Filament')).toBeInTheDocument()
    expect(screen.getByText('Remaining: 150g')).toBeInTheDocument()

    const form = screen.getByRole('button', { name: 'Record Usage' }).closest('form')!
    fireEvent.change(screen.getByLabelText('Amount Used (g) *'), { target: { value: '200' } })
    fireEvent.submit(form)

    expect(await screen.findByText('Only 150g remaining')).toBeInTheDocument()
    expect(onSubmit).not.toHaveBeenCalled()
  })

  it('validates positive amount and submits valid usage data', async () => {
    const onSubmit = vi.fn().mockResolvedValue(undefined)
    render(<UsageForm filaments={filaments} onSubmit={onSubmit} onCancel={vi.fn()} defaultFilamentId="fil-1" />)

    const form = screen.getByRole('button', { name: 'Record Usage' }).closest('form')!
    fireEvent.submit(form)

    expect(await screen.findByText('Amount must be greater than 0')).toBeInTheDocument()

    fireEvent.change(screen.getByLabelText('Amount Used (g) *'), { target: { value: '45.5' } })
    fireEvent.change(screen.getByLabelText('Project (optional)'), { target: { value: 'Cable Clip' } })
    fireEvent.submit(form)

    await waitFor(() => {
      expect(onSubmit).toHaveBeenCalledWith(
        expect.objectContaining({
          filamentId: 'fil-1',
          amount: 45.5,
          project: 'Cable Clip',
        })
      )
    })
  })
})
