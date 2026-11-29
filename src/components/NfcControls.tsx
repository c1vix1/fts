'use client'

interface NDEFRecord {
  recordType: string
  mediaType?: string
  encoding?: string
  lang?: string
  data: ArrayBuffer
  toRecords?(): NDEFRecord[]
}

interface NDEFMessage {
  records: NDEFRecord[]
}

interface NDEFReadingEvent extends Event {
  serialNumber: string
  message: NDEFMessage
}

interface NDEFReader extends EventTarget {
  scan(options?: { signal?: AbortSignal }): Promise<void>
  write(
    message: { records: Array<Record<string, unknown>> },
    options?: { signal?: AbortSignal; overwrite?: boolean }
  ): Promise<void>
  onreading: ((event: NDEFReadingEvent) => void) | null
  onreadingerror: ((event: Event) => void) | null
}

declare global {
  interface Window {
    NDEFReader?: new () => NDEFReader
  }
}

import { useCallback, useEffect, useRef, useState } from 'react'

interface NfcControlsProps {
  /** OpenTag3D JSON payload to write to a tag. */
  payload: string
  /** Called with the payload read from a tag. */
  onRead: (payload: string) => void
  disabled?: boolean
}

function bytesToBase64(bytes: Uint8Array): string {
  let binary = ''
  const chunk = 0x8000
  for (let i = 0; i < bytes.length; i += chunk) {
    const slice = bytes.subarray(i, i + chunk)
    binary += String.fromCharCode.apply(null, Array.from(slice))
  }
  return btoa(binary)
}

function readRecord(record: NDEFRecord): string {
  if (record.mediaType === 'application/opentag3d' || record.recordType === 'mime') {
    const bytes = new Uint8Array(record.data)
    return `data:application/opentag3d;base64,${bytesToBase64(bytes)}`
  }
  if (record.recordType === 'url') {
    return new TextDecoder().decode(record.data)
  }
  // text / smart-poster / unknown: try UTF-8 decode
  try {
    const decoder = new TextDecoder(record.encoding || 'utf-8')
    return decoder.decode(record.data)
  } catch {
    return new TextDecoder().decode(record.data)
  }
}

export function NfcControls({ payload, onRead, disabled }: NfcControlsProps) {
  const [supported, setSupported] = useState<boolean | null>(null)
  const [scanning, setScanning] = useState(false)
  const [writing, setWriting] = useState(false)
  const [status, setStatus] = useState<string>('')
  const [error, setError] = useState<string>('')
  const readerRef = useRef<NDEFReader | null>(null)
  const abortRef = useRef<AbortController | null>(null)

  useEffect(() => {
    setSupported(typeof window !== 'undefined' && 'NDEFReader' in window)
  }, [])

  const stopScan = useCallback(() => {
    if (abortRef.current) {
      abortRef.current.abort()
      abortRef.current = null
    }
    readerRef.current = null
    setScanning(false)
  }, [])

  useEffect(() => {
    return () => {
      if (abortRef.current) abortRef.current.abort()
    }
  }, [])

  const startScan = useCallback(async () => {
    if (!supported || disabled) return
    setError('')
    setStatus('Hold the phone near an NFC tag…')
    const controller = new AbortController()
    abortRef.current = controller
    try {
      const ReaderCtor = (window as { NDEFReader?: new () => NDEFReader }).NDEFReader
      if (!ReaderCtor) throw new Error('Web NFC is not supported.')
      const reader = new ReaderCtor()
      readerRef.current = reader
      reader.onreading = (event: NDEFReadingEvent) => {
        const records = event.message?.records || []
        if (records.length === 0) {
          setError('Tag has no readable records.')
          return
        }
        const extracted = records.map(readRecord).find(Boolean) || ''
        if (!extracted) {
          setError('Could not read a payload from this tag.')
          return
        }
        setStatus('Tag read successfully.')
        onRead(extracted.trim())
        stopScan()
      }
      reader.onreadingerror = () => {
        setError('Could not read this tag. Try again.')
      }
      await reader.scan({ signal: controller.signal })
      setScanning(true)
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'NFC scan failed.'
      setError(message.includes('NotAllowed') ? 'NFC permission denied.' : message)
      stopScan()
    }
  }, [supported, disabled, onRead, stopScan])

  const writeTag = useCallback(async () => {
    if (!supported || disabled || !payload) return
    setError('')
    setStatus('Tap an NFC tag to write…')
    setWriting(true)
    try {
      const ReaderCtor = (window as { NDEFReader?: new () => NDEFReader }).NDEFReader
      if (!ReaderCtor) throw new Error('Web NFC is not supported.')
      const writer = new ReaderCtor() as NDEFReader
      await writer.write(
        { records: [{ recordType: 'text', data: payload }] },
        { overwrite: true }
      )
      setStatus('Tag written successfully.')
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'NFC write failed.'
      setError(message.includes('NotAllowed') ? 'NFC permission denied.' : message)
    } finally {
      setWriting(false)
    }
  }, [supported, disabled, payload])

  if (supported === null) return null

  if (!supported) {
    return (
      <div className="rounded-lg border border-gray-200 bg-gray-50 p-4 text-sm text-gray-600">
        <p className="font-medium text-gray-800">NFC not available</p>
        <p className="mt-1">
          Web NFC requires Android Chrome over HTTPS (or localhost). Use the QR scanner instead.
        </p>
      </div>
    )
  }

  return (
    <div className="space-y-3">
      <div className="flex flex-col sm:flex-row gap-2">
        <button
          type="button"
          onClick={scanning ? stopScan : startScan}
          disabled={disabled || writing}
          className="flex-1 px-4 py-3 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:opacity-50 text-sm font-medium"
        >
          {scanning ? 'Stop NFC scan' : 'Read NFC tag'}
        </button>
        <button
          type="button"
          onClick={writeTag}
          disabled={disabled || writing || scanning || !payload}
          className="flex-1 px-4 py-3 bg-gray-900 text-white rounded-lg hover:bg-gray-800 disabled:opacity-50 text-sm font-medium"
        >
          {writing ? 'Writing…' : 'Write to NFC tag'}
        </button>
      </div>
      {status && <p className="text-sm text-green-700">{status}</p>}
      {error && <p className="text-sm text-red-600">{error}</p>}
      <p className="text-xs text-gray-500">
        Writes the OpenTag3D JSON payload as a text record. Reading supports text, URL and
        <code className="mx-1">application/opentag3d</code> binary records.
      </p>
    </div>
  )
}