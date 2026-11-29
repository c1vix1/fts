import { describe, it, expect, vi } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'
import { QrScanner } from '../QrScanner'

describe('QrScanner', () => {
  it('submits manual OpenTag3D payload input to onScan', () => {
    const onScan = vi.fn()
    render(<QrScanner onScan={onScan} />)

    const textarea = screen.getByLabelText('OpenTag3D QR Payload')
    const button = screen.getByRole('button', { name: 'Resolve OpenTag3D Tag' })
    expect(button).toBeDisabled()

    fireEvent.change(textarea, {
      target: { value: '  {"tag_version":"2.004","material":"PLA","manufacturer":"Sunlu"}  ' },
    })
    expect(button).toBeEnabled()

    fireEvent.click(button)
    expect(onScan).toHaveBeenCalledWith('{"tag_version":"2.004","material":"PLA","manufacturer":"Sunlu"}')
  })

  it('shows a helpful error if camera API is unavailable', () => {
    render(<QrScanner onScan={vi.fn()} />)

    fireEvent.click(screen.getByRole('button', { name: 'Start Camera' }))
    expect(
      screen.getByText('Camera access is not supported in this browser or requires HTTPS.')
    ).toBeInTheDocument()
  })
})
