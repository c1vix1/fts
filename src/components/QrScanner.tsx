'use client'

import { useState, useRef, useEffect, useCallback } from 'react'
import jsQR from 'jsqr'

interface QrScannerProps {
  onScan: (payload: string) => void
  isResolving?: boolean
}

export function QrScanner({ onScan, isResolving = false }: QrScannerProps) {
  const [isCameraActive, setIsCameraActive] = useState(false)
  const [cameraError, setCameraError] = useState<string | null>(null)
  const [manualPayload, setManualPayload] = useState('')
  const [imageError, setImageError] = useState<string | null>(null)

  const videoRef = useRef<HTMLVideoElement | null>(null)
  const canvasRef = useRef<HTMLCanvasElement | null>(null)
  const streamRef = useRef<MediaStream | null>(null)
  const rafRef = useRef<number | null>(null)
  const lastScanTimeRef = useRef<number>(0)

  const stopCamera = useCallback(() => {
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current)
      rafRef.current = null
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach(track => track.stop())
      streamRef.current = null
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null
    }
    setIsCameraActive(false)
  }, [])

  useEffect(() => {
    return () => {
      stopCamera()
    }
  }, [stopCamera])

  const scanFrame = useCallback(() => {
    const video = videoRef.current
    const canvas = canvasRef.current
    if (!video || !canvas || !streamRef.current) return

    const now = performance.now()
    if (now - lastScanTimeRef.current >= 100 && video.readyState === video.HAVE_ENOUGH_DATA) {
      lastScanTimeRef.current = now
      const width = video.videoWidth
      const height = video.videoHeight
      if (width > 0 && height > 0) {
        canvas.width = width
        canvas.height = height
        const ctx = canvas.getContext('2d', { willReadFrequently: true })
        if (ctx) {
          ctx.drawImage(video, 0, 0, width, height)
          const imageData = ctx.getImageData(0, 0, width, height)
          const code = jsQR(imageData.data, imageData.width, imageData.height, {
            inversionAttempts: 'dontInvert',
          })
          if (code?.data) {
            stopCamera()
            onScan(code.data)
            return
          }
        }
      }
    }

    rafRef.current = requestAnimationFrame(scanFrame)
  }, [onScan, stopCamera])

  const startCamera = async () => {
    setCameraError(null)
    if (!navigator.mediaDevices?.getUserMedia) {
      setCameraError('Camera access is not supported in this browser or requires HTTPS.')
      return
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: { ideal: 'environment' } },
        audio: false,
      })
      streamRef.current = stream
      setIsCameraActive(true)
      if (videoRef.current) {
        videoRef.current.srcObject = stream
        await videoRef.current.play()
      }
      rafRef.current = requestAnimationFrame(scanFrame)
    } catch {
      stopCamera()
      setCameraError('Unable to access camera. Check browser permissions or upload/paste a QR code below.')
    }
  }

  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    setImageError(null)
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return

    try {
      const imageUrl = URL.createObjectURL(file)
      const img = new Image()
      await new Promise<void>((resolve, reject) => {
        img.onload = () => resolve()
        img.onerror = () => reject(new Error('Failed to load image'))
        img.src = imageUrl
      })
      URL.revokeObjectURL(imageUrl)

      const canvas = canvasRef.current || document.createElement('canvas')
      canvas.width = img.width
      canvas.height = img.height
      const ctx = canvas.getContext('2d', { willReadFrequently: true })
      if (!ctx) {
        setImageError('Could not process image.')
        return
      }
      ctx.drawImage(img, 0, 0)
      const imageData = ctx.getImageData(0, 0, img.width, img.height)
      const code = jsQR(imageData.data, imageData.width, imageData.height)
      if (!code?.data) {
        setImageError('No QR code detected in the uploaded image.')
        return
      }
      onScan(code.data)
    } catch {
      setImageError('Failed to read the selected image file.')
    }
  }

  const handleManualSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    if (!manualPayload.trim()) return
    onScan(manualPayload.trim())
  }

  return (
    <div className="space-y-6">
      <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 mb-4">
          <div>
            <h2 className="text-lg font-semibold text-gray-900">Camera QR Scanner</h2>
            <p className="text-sm text-gray-500">Point your camera at an OpenTag3D QR code</p>
          </div>
          {!isCameraActive ? (
            <button
              type="button"
              onClick={startCamera}
              disabled={isResolving}
              className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:opacity-50 text-sm font-medium"
            >
              Start Camera
            </button>
          ) : (
            <button
              type="button"
              onClick={stopCamera}
              className="px-4 py-2 bg-red-600 text-white rounded-lg hover:bg-red-700 text-sm font-medium"
            >
              Stop Camera
            </button>
          )}
        </div>

        {cameraError && (
          <div className="mb-4 bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-lg text-sm">
            {cameraError}
          </div>
        )}

        <div className="relative bg-gray-900 rounded-lg overflow-hidden aspect-video flex items-center justify-center">
          <video
            ref={videoRef}
            playsInline
            muted
            className={`w-full h-full object-cover ${isCameraActive ? 'block' : 'hidden'}`}
          />
          {!isCameraActive && (
            <div className="text-center text-gray-400 p-6">
              <svg className="mx-auto w-12 h-12 mb-2 text-gray-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M3 9a2 2 0 012-2h.93a2 2 0 001.664-.89l.812-1.22A2 2 0 0110.07 4h3.86a2 2 0 011.664.89l.812 1.22A2 2 0 0018.07 7H19a2 2 0 012 2v9a2 2 0 01-2 2H5a2 2 0 01-2-2V9z" />
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M15 13a3 3 0 11-6 0 3 3 0 016 0z" />
              </svg>
              <p className="text-sm">Camera preview inactive</p>
            </div>
          )}
          <canvas ref={canvasRef} className="hidden" />
        </div>

        <div className="mt-4 pt-4 border-t border-gray-200 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <span className="text-sm text-gray-600">Or scan from a QR image file:</span>
          <label className="inline-flex items-center px-4 py-2 bg-gray-100 hover:bg-gray-200 text-gray-700 rounded-lg text-sm font-medium cursor-pointer">
            <span>Upload QR Image</span>
            <input
              type="file"
              accept="image/*"
              onChange={handleImageUpload}
              className="sr-only"
            />
          </label>
        </div>

        {imageError && (
          <p className="mt-2 text-sm text-red-600">{imageError}</p>
        )}
      </div>

      <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6">
        <h3 className="text-base font-semibold text-gray-900 mb-1">Paste / Hardware Scanner Input</h3>
        <p className="text-sm text-gray-500 mb-3">
          Paste an OpenTag3D JSON, Base64/Hex binary payload, or tag URL (or scan with a USB/Bluetooth QR scanner)
        </p>
        <form onSubmit={handleManualSubmit} className="space-y-3">
          <textarea
            value={manualPayload}
            onChange={e => setManualPayload(e.target.value)}
            rows={3}
            aria-label="OpenTag3D QR Payload"
            placeholder='{"tag_version":"2.004","material":"PLA","manufacturer":"Polar Filament","color_name":"Orange","color_1":[255,166,77,255],"diameter":1.75,"weight":1000,"serial":"PF-001"}'
            className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm font-mono focus:outline-none focus:ring-2 focus:ring-blue-500"
          />
          <button
            type="submit"
            disabled={isResolving || !manualPayload.trim()}
            className="px-4 py-2 bg-gray-900 text-white rounded-lg hover:bg-gray-800 disabled:opacity-50 text-sm font-medium"
          >
            {isResolving ? 'Resolving...' : 'Resolve OpenTag3D Tag'}
          </button>
        </form>
      </div>
    </div>
  )
}
