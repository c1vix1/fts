'use client'

import { useEffect, useState } from 'react'
import QRCode from 'qrcode'
import { Filament } from '@/lib/types'
import { buildOpenTag3DJson, generateOpenTag3DId } from '@/lib/opentag3d'
import { Modal } from './Modal'

interface FilamentQrModalProps {
  filament: Filament
  onClose: () => void
  onSaveTagId?: (filamentId: string, tagId: string) => Promise<void>
}

export function FilamentQrModal({ filament, onClose, onSaveTagId }: FilamentQrModalProps) {
  const [tagIdInput, setTagIdInput] = useState<string>(
    () => filament.tagId || generateOpenTag3DId(filament.material)
  )
  const [qrDataUrl, setQrDataUrl] = useState<string>('')
  const [copied, setCopied] = useState(false)
  const [isSaving, setIsSaving] = useState(false)
  const [saveMessage, setSaveMessage] = useState<string | null>(null)
  const [saveError, setSaveError] = useState<string | null>(null)
  const [isWritingNfc, setIsWritingNfc] = useState(false)
  const [nfcMessage, setNfcMessage] = useState<string | null>(null)
  const [nfcError, setNfcError] = useState<string | null>(null)

  const effectiveTagId = tagIdInput.trim() || filament.id
  const payload = buildOpenTag3DJson({ ...filament, tagId: effectiveTagId })
  const hasUnsavedChange = (filament.tagId || '') !== tagIdInput.trim()

  useEffect(() => {
    let active = true
    QRCode.toDataURL(payload, { width: 256, margin: 2 })
      .then(url => {
        if (active) setQrDataUrl(url)
      })
      .catch(() => {
        if (active) setQrDataUrl('')
      })
    return () => {
      active = false
    }
  }, [payload])

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(payload)
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    } catch {
      // Clipboard unavailable
    }
  }

  const handleGenerate = () => {
    setSaveMessage(null)
    setSaveError(null)
    setTagIdInput(generateOpenTag3DId(filament.material))
  }

  const handleWriteNfc = async () => {
    if (typeof window === 'undefined' || !('NDEFReader' in window)) {
      setNfcError('Web NFC is not supported on this device/browser.')
      return
    }
    setIsWritingNfc(true)
    setNfcMessage(null)
    setNfcError(null)
    try {
      const ReaderCtor = (window as { NDEFReader?: new () => { write: (m: { records: Array<Record<string, unknown>> }, o?: { overwrite?: boolean }) => Promise<void> } }).NDEFReader
      if (!ReaderCtor) throw new Error('Web NFC is not supported.')
      const writer = new ReaderCtor()
      await writer.write({ records: [{ recordType: 'text', data: payload }] }, { overwrite: true })
      setNfcMessage('Tag written. Hold it near a reader to verify.')
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'NFC write failed.'
      setNfcError(message.includes('NotAllowed') ? 'NFC permission denied.' : message)
    } finally {
      setIsWritingNfc(false)
    }
  }

  const handleSave = async () => {
    if (!onSaveTagId) return
    const nextTagId = tagIdInput.trim()
    if (!nextTagId) {
      setSaveError('Tag ID cannot be empty')
      return
    }
    setIsSaving(true)
    setSaveMessage(null)
    setSaveError(null)
    try {
      await onSaveTagId(filament.id, nextTagId)
      setSaveMessage('Tag ID saved to spool')
    } catch (err: unknown) {
      setSaveError(err instanceof Error ? err.message : 'Failed to save Tag ID')
    } finally {
      setIsSaving(false)
    }
  }

  return (
    <Modal title="OpenTag3D QR Code" onClose={onClose} size="sm">
      <div className="space-y-4">
        <div className="text-center">
          <p className="font-semibold text-gray-900">{filament.name}</p>
          <p className="text-sm text-gray-500">
            {filament.brand} • {filament.material}
          </p>
        </div>

        <div className="space-y-2">
          <label htmlFor="modal-tag-id" className="block text-xs font-medium text-gray-600">
            QR / OpenTag3D Tag ID
          </label>
          <div className="flex gap-2">
            <input
              id="modal-tag-id"
              type="text"
              value={tagIdInput}
              onChange={e => {
                setTagIdInput(e.target.value)
                setSaveMessage(null)
                setSaveError(null)
              }}
              className="flex-1 px-3 py-1.5 border border-gray-300 rounded-lg font-mono text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
            <button
              type="button"
              onClick={handleGenerate}
              className="px-3 py-1.5 bg-gray-100 text-gray-700 rounded-lg hover:bg-gray-200 text-sm font-medium"
            >
              Generate
            </button>
          </div>
          {onSaveTagId && hasUnsavedChange && (
            <button
              type="button"
              onClick={handleSave}
              disabled={isSaving || !tagIdInput.trim()}
              className="w-full px-3 py-1.5 bg-green-600 text-white rounded-lg hover:bg-green-700 disabled:opacity-50 text-sm font-medium"
            >
              {isSaving ? 'Saving...' : 'Save Tag ID to Spool'}
            </button>
          )}
          {saveMessage && <p className="text-xs text-green-700">{saveMessage}</p>}
          {saveError && <p className="text-xs text-red-600">{saveError}</p>}
        </div>

        {qrDataUrl && (
          <div className="flex justify-center">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={qrDataUrl}
              alt={`OpenTag3D QR code for ${filament.name}`}
              className="w-56 h-56 border border-gray-200 rounded-lg p-2 bg-white"
            />
          </div>
        )}

        <div className="flex flex-wrap justify-center gap-3">
          {qrDataUrl && (
            <a
              href={qrDataUrl}
              download={`opentag3d-${effectiveTagId}.png`}
              className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 text-sm font-medium"
            >
              Download PNG
            </a>
          )}
          <button
            type="button"
            onClick={handleCopy}
            className="px-4 py-2 bg-gray-100 text-gray-700 rounded-lg hover:bg-gray-200 text-sm font-medium"
          >
            {copied ? 'Copied JSON' : 'Copy Tag JSON'}
          </button>
        </div>

        <div className="border-t border-gray-200 pt-4 space-y-2">
          <p className="text-xs font-medium text-gray-600">NFC tag (Android Chrome)</p>
          <button
            type="button"
            onClick={handleWriteNfc}
            disabled={isWritingNfc}
            className="w-full px-4 py-2 bg-gray-900 text-white rounded-lg hover:bg-gray-800 disabled:opacity-50 text-sm font-medium"
          >
            {isWritingNfc ? 'Writing…' : 'Write to NFC tag'}
          </button>
          {nfcMessage && <p className="text-xs text-green-700">{nfcMessage}</p>}
          {nfcError && <p className="text-xs text-red-600">{nfcError}</p>}
        </div>
      </div>
    </Modal>
  )
}
