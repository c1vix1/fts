import { describe, it, expect, vi } from 'vitest'
import { render, screen, fireEvent, waitFor } from '@testing-library/react'
import { FilamentQrModal } from '../FilamentQrModal'
import { Filament } from '@/lib/types'

vi.mock('qrcode', () => ({
  default: {
    toDataURL: vi.fn().mockResolvedValue('data:image/png;base64,fakeqr'),
  },
}))

const sampleFilament: Filament = {
  id: 'fil-1',
  name: 'Orange PLA',
  brand: 'Polar',
  material: 'PLA',
  color: '#ffa64d',
  colorHex: null,
  location: 'Storage',
  locationDetail: null,
  diameter: 1.75,
  weight: 1000,
  remaining: 800,
  price: 20,
  purchaseDate: null,
  notes: null,
  tagId: null,
  createdAt: '2026-01-01T00:00:00.000Z',
  updatedAt: '2026-01-01T00:00:00.000Z',
}

describe('FilamentQrModal', () => {
  it('auto-generates a Tag ID when missing and allows editing and saving it', async () => {
    const onSaveTagId = vi.fn().mockResolvedValue(undefined)
    render(
      <FilamentQrModal
        filament={sampleFilament}
        onClose={vi.fn()}
        onSaveTagId={onSaveTagId}
      />
    )

    const input = screen.getByLabelText('QR / OpenTag3D Tag ID') as HTMLInputElement
    expect(input.value).toMatch(/^OT3D-PLA-[0-9A-F]{6}$/)

    fireEvent.change(input, { target: { value: 'CUSTOM-QR-007' } })
    fireEvent.click(screen.getByRole('button', { name: 'Save Tag ID to Spool' }))

    await waitFor(() => {
      expect(onSaveTagId).toHaveBeenCalledWith('fil-1', 'CUSTOM-QR-007')
    })
    expect(await screen.findByText('Tag ID saved to spool')).toBeInTheDocument()
  })

  it('generates a new Tag ID when Generate is clicked', () => {
    render(
      <FilamentQrModal
        filament={{ ...sampleFilament, tagId: 'EXISTING-TAG' }}
        onClose={vi.fn()}
      />
    )

    const input = screen.getByLabelText('QR / OpenTag3D Tag ID') as HTMLInputElement
    expect(input.value).toBe('EXISTING-TAG')

    fireEvent.click(screen.getByRole('button', { name: 'Generate' }))
    expect(input.value).toMatch(/^OT3D-PLA-[0-9A-F]{6}$/)
  })
})
