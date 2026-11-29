import { describe, it, expect, vi } from 'vitest'
import { render, screen, fireEvent, waitFor } from '@testing-library/react'
import { FilamentForm } from '../FilamentForm'
import { Filament } from '@/lib/types'

describe('FilamentForm', () => {
  it('shows validation errors when required fields are empty', async () => {
    const onSubmit = vi.fn().mockResolvedValue(undefined)
    render(<FilamentForm onSubmit={onSubmit} onCancel={vi.fn()} />)

    fireEvent.click(screen.getByRole('button', { name: 'Create' }))

    expect(await screen.findByText('Name is required')).toBeInTheDocument()
    expect(screen.getByText('Brand is required')).toBeInTheDocument()
    expect(screen.getByText('Color is required')).toBeInTheDocument()
    expect(onSubmit).not.toHaveBeenCalled()
  })

  it('submits valid form data on create', async () => {
    const onSubmit = vi.fn().mockResolvedValue(undefined)
    render(<FilamentForm onSubmit={onSubmit} onCancel={vi.fn()} />)

    fireEvent.change(screen.getByLabelText('Name *'), { target: { value: 'Galaxy Black' } })
    fireEvent.change(screen.getByLabelText('Brand *'), { target: { value: 'Prusament' } })
    fireEvent.change(screen.getByLabelText('Material *'), { target: { value: 'PETG' } })
    fireEvent.change(screen.getByLabelText('Color *'), { target: { value: 'Black' } })
    fireEvent.change(screen.getByLabelText('Remaining (g) *'), { target: { value: '850' } })

    fireEvent.click(screen.getByRole('button', { name: 'Create' }))

    await waitFor(() => {
      expect(onSubmit).toHaveBeenCalledWith(
        expect.objectContaining({
          name: 'Galaxy Black',
          brand: 'Prusament',
          material: 'PETG',
          color: 'Black',
          colorHex: '#111827',
          location: 'Storage',
          diameter: 1.75,
          weight: 1000,
          remaining: 850,
        })
      )
    })
  })

  it('populates initial data in edit mode and handles cancel', async () => {
    const initialData: Filament = {
      id: 'fil-1',
      name: 'Matte White',
      brand: 'eSun',
      material: 'PLA',
      color: 'White',
      colorHex: null,
      location: 'Storage',
      locationDetail: null,
      diameter: 1.75,
      weight: 1000,
      remaining: 600,
      price: 22,
      purchaseDate: '2026-02-15T00:00:00.000Z',
      notes: 'Good matte finish',
      tagId: null,
      createdAt: '2026-02-15T00:00:00.000Z',
      updatedAt: '2026-02-15T00:00:00.000Z',
    }
    const onSubmit = vi.fn().mockResolvedValue(undefined)
    const onCancel = vi.fn()

    render(<FilamentForm initialData={initialData} onSubmit={onSubmit} onCancel={onCancel} />)

    expect(screen.getByLabelText('Name *')).toHaveValue('Matte White')
    expect(screen.getByLabelText('Purchase Date')).toHaveValue('2026-02-15')
    expect(screen.getByRole('button', { name: 'Update' })).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }))
    expect(onCancel).toHaveBeenCalled()
  })

  it('auto-generates an OpenTag3D Tag ID for new filaments and allows editing or regenerating it', async () => {
    const onSubmit = vi.fn().mockResolvedValue(undefined)
    render(<FilamentForm onSubmit={onSubmit} onCancel={vi.fn()} />)

    const tagInput = screen.getByLabelText('OpenTag3D Tag ID') as HTMLInputElement
    const generatedInitial = tagInput.value
    expect(generatedInitial).toMatch(/^OT3D-PLA-[0-9A-F]{6}$/)

    fireEvent.change(screen.getByLabelText('Material *'), { target: { value: 'PETG' } })
    fireEvent.click(screen.getByRole('button', { name: 'Generate' }))
    expect(tagInput.value).toMatch(/^OT3D-PETG-[0-9A-F]{6}$/)

    fireEvent.change(tagInput, { target: { value: 'MY-CUSTOM-SPOOL-1' } })
    fireEvent.change(screen.getByLabelText('Name *'), { target: { value: 'Custom PETG' } })
    fireEvent.change(screen.getByLabelText('Brand *'), { target: { value: 'Prusament' } })
    fireEvent.change(screen.getByLabelText('Color *'), { target: { value: 'Blue' } })
    fireEvent.click(screen.getByRole('button', { name: 'Create' }))

    await waitFor(() => {
      expect(onSubmit).toHaveBeenCalledWith(
        expect.objectContaining({
          tagId: 'MY-CUSTOM-SPOOL-1',
        })
      )
    })
  })
})
