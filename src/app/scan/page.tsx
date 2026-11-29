'use client'

import { useState, useEffect, useCallback } from 'react'
import { Filament, FilamentFormData, UsageFormData } from '@/lib/types'
import { OpenTag3DData } from '@/lib/opentag3d'
import { QrScanner } from '@/components/QrScanner'
import { UsageForm } from '@/components/UsageForm'
import { FilamentForm } from '@/components/FilamentForm'
import { NfcControls } from '@/components/NfcControls'
import { buildOpenTag3DJson } from '@/lib/opentag3d'
import { resolveColorHex } from '@/lib/filament-options'

interface ResolveResult {
  parsed: OpenTag3DData
  matchedFilament: Filament | null
  filamentDraft: FilamentFormData
  warning?: string
}

export default function ScanPage() {
  const [filaments, setFilaments] = useState<Filament[]>([])
  const [resolveResult, setResolveResult] = useState<ResolveResult | null>(null)
  const [selectedLinkId, setSelectedLinkId] = useState<string>('')
  const [showCreateForm, setShowCreateForm] = useState(false)
  const [scanView, setScanView] = useState<'info' | 'usage'>('usage')
  const [isResolving, setIsResolving] = useState(false)
  const [isLinking, setIsLinking] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [successMessage, setSuccessMessage] = useState<string | null>(null)

  const loadFilaments = useCallback(async () => {
    try {
      const res = await fetch('/api/filaments')
      if (!res.ok) return
      const data: Filament[] = await res.json()
      setFilaments(data)
    } catch {
      // Ignore background fetch error; scanner still works
    }
  }, [])

  useEffect(() => {
    loadFilaments()
  }, [loadFilaments])

  const handleScan = async (payload: string) => {
    setError(null)
    setSuccessMessage(null)
    setShowCreateForm(false)
    setScanView('usage')
    setIsResolving(true)

    try {
      const res = await fetch('/api/opentag3d/resolve', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ payload }),
      })
      const data = await res.json()
      if (!res.ok) {
        throw new Error(data.error || 'Failed to parse OpenTag3D QR code')
      }
      setResolveResult(data)
      setSelectedLinkId('')
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to parse OpenTag3D QR code')
    } finally {
      setIsResolving(false)
    }
  }

  const handleLinkSpool = async () => {
    if (!resolveResult || !selectedLinkId) return
    const target = filaments.find(f => f.id === selectedLinkId)
    if (!target) return

    setError(null)
    setIsLinking(true)
    try {
      const res = await fetch(`/api/filaments/${target.id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: target.name,
          brand: target.brand,
          material: target.material,
          color: target.color,
          diameter: target.diameter,
          weight: target.weight,
          remaining: target.remaining,
          price: target.price,
          purchaseDate: target.purchaseDate,
          notes: target.notes,
          tagId: resolveResult.parsed.tagId,
        }),
      })
      if (!res.ok) {
        const errData = await res.json().catch(() => ({}))
        throw new Error(errData.error || 'Failed to link tag to spool')
      }
      const updated: Filament = await res.json()
      setFilaments(prev => prev.map(f => (f.id === updated.id ? updated : f)))
      setResolveResult(prev => (prev ? { ...prev, matchedFilament: updated } : null))
      setSuccessMessage(`Linked tag "${resolveResult.parsed.tagId}" to ${updated.name}.`)
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to link tag')
    } finally {
      setIsLinking(false)
    }
  }

  const handleCreateSpool = async (formData: FilamentFormData) => {
    setError(null)
    const res = await fetch('/api/filaments', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(formData),
    })
    if (!res.ok) {
      const errData = await res.json().catch(() => ({}))
      setError(errData.error || 'Failed to create spool from OpenTag3D tag')
      return
    }
    const created: Filament = await res.json()
    setFilaments(prev => [created, ...prev])
    setResolveResult(prev => (prev ? { ...prev, matchedFilament: created } : null))
    setShowCreateForm(false)
    setSuccessMessage(`Added ${created.name} to inventory. You can now log filament usage below.`)
  }

  const handleRecordUsage = async (data: UsageFormData) => {
    setError(null)
    setSuccessMessage(null)
    const res = await fetch('/api/usages', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data),
    })
    const resBody = await res.json()
    if (!res.ok) {
      setError(resBody.error || 'Failed to record usage')
      return
    }

    const updatedRemaining = (resolveResult?.matchedFilament?.remaining ?? 0) - data.amount
    setFilaments(prev =>
      prev.map(f => (f.id === data.filamentId ? { ...f, remaining: f.remaining - data.amount } : f))
    )
    setResolveResult(prev =>
      prev && prev.matchedFilament
        ? {
            ...prev,
            matchedFilament: {
              ...prev.matchedFilament,
              remaining: prev.matchedFilament.remaining - data.amount,
            },
          }
        : prev
    )
    setSuccessMessage(
      `Logged ${data.amount}g usage for ${resolveResult?.matchedFilament?.name ?? 'spool'} (${Math.max(0, updatedRemaining).toFixed(0)}g remaining).`
    )
  }

  const draftInitialFilament: Filament | undefined = resolveResult
    ? {
        id: '',
        name: resolveResult.filamentDraft.name,
        brand: resolveResult.filamentDraft.brand,
        material: resolveResult.filamentDraft.material,
        color: resolveResult.filamentDraft.color,
        colorHex: resolveResult.filamentDraft.colorHex ?? resolveResult.parsed.colorHex ?? null,
        diameter: resolveResult.filamentDraft.diameter,
        weight: resolveResult.filamentDraft.weight,
        remaining: resolveResult.filamentDraft.remaining,
        price: resolveResult.filamentDraft.price ?? null,
        purchaseDate: null,
        notes: resolveResult.filamentDraft.notes ?? null,
        tagId: resolveResult.filamentDraft.tagId ?? resolveResult.parsed.tagId,
        location: resolveResult.filamentDraft.location ?? 'Storage',
        locationDetail: resolveResult.filamentDraft.locationDetail ?? null,
        createdAt: '',
        updatedAt: '',
      }
    : undefined

  const nfcPayload = resolveResult
    ? buildOpenTag3DJson(
        (resolveResult.matchedFilament ?? draftInitialFilament) as Filament
      )
    : ''

  return (
    <main className="min-h-screen bg-gray-50">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <div className="mb-6">
          <h1 className="text-3xl font-bold text-gray-900">Scan OpenTag3D QR Code</h1>
          <p className="text-gray-500 mt-1">
            Scan a spool&apos;s OpenTag3D QR tag to identify the filament and log usage
          </p>
        </div>

        {error && (
          <div className="mb-6 bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-lg flex items-center justify-between">
            <span>{error}</span>
            <button onClick={() => setError(null)} className="text-red-500 hover:text-red-700">✕</button>
          </div>
        )}

        {successMessage && (
          <div className="mb-6 bg-green-50 border border-green-200 text-green-800 px-4 py-3 rounded-lg flex items-center justify-between">
            <span>{successMessage}</span>
            <button onClick={() => setSuccessMessage(null)} className="text-green-600 hover:text-green-800">✕</button>
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div>
            <QrScanner onScan={handleScan} isResolving={isResolving} />
            <div className="mt-4">
              <NfcControls
                payload={nfcPayload}
                onRead={handleScan}
                disabled={isResolving}
              />
            </div>
          </div>

          <div className="space-y-6">
            {!resolveResult ? (
              <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-8 text-center text-gray-500">
                <p className="font-medium text-gray-900 mb-1">Waiting for OpenTag3D QR scan</p>
                <p className="text-sm">
                  Supports OpenTag3D JSON, Web API URLs, and Base64/Hex binary payloads (`application/opentag3d`).
                </p>
              </div>
            ) : (
              <>
                <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6">
                  <div className="flex items-start justify-between gap-4 mb-4">
                    <div>
                      <span className="inline-block px-2 py-0.5 text-xs font-medium bg-blue-100 text-blue-700 rounded mb-1 uppercase">
                        OpenTag3D • {resolveResult.parsed.sourceFormat.replace('_', ' ')}
                      </span>
                      <h2 className="text-xl font-semibold text-gray-900">
                        {resolveResult.filamentDraft.name}
                      </h2>
                      <p className="text-sm text-gray-500">
                        Tag ID: <span className="font-mono text-gray-700">{resolveResult.parsed.tagId}</span>
                      </p>
                    </div>
                    {resolveResult.parsed.colorHex && (
                      <div
                        className="w-10 h-10 rounded-lg border border-gray-300 flex-shrink-0"
                        style={{ backgroundColor: resolveResult.parsed.colorHex }}
                        title={resolveResult.parsed.colorName || resolveResult.parsed.colorHex}
                      />
                    )}
                  </div>

                  {resolveResult.warning && (
                    <div className="mb-4 bg-amber-50 border border-amber-200 text-amber-800 px-3 py-2 rounded-lg text-sm">
                      {resolveResult.warning}
                    </div>
                  )}

                  <dl className="grid grid-cols-2 gap-3 text-sm">
                    <div>
                      <dt className="text-gray-400">Brand</dt>
                      <dd className="font-medium text-gray-900">{resolveResult.parsed.manufacturer || '—'}</dd>
                    </div>
                    <div>
                      <dt className="text-gray-400">Material</dt>
                      <dd className="font-medium text-gray-900">
                        {[resolveResult.parsed.material, resolveResult.parsed.materialMod].filter(Boolean).join(' ') || '—'}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-gray-400">Color</dt>
                      <dd className="font-medium text-gray-900">
                        {resolveResult.parsed.colorName || resolveResult.parsed.colorHex || '—'}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-gray-400">Diameter / Weight</dt>
                      <dd className="font-medium text-gray-900">
                        {resolveResult.parsed.diameter ?? 1.75} mm / {resolveResult.parsed.weight ?? 1000}g
                      </dd>
                    </div>
                    {(resolveResult.parsed.printTemp || resolveResult.parsed.bedTemp) && (
                      <div className="col-span-2">
                        <dt className="text-gray-400">Recommended Temps</dt>
                        <dd className="font-medium text-gray-900">
                          {resolveResult.parsed.printTemp ? `Nozzle ${resolveResult.parsed.printTemp}°C` : ''}
                          {resolveResult.parsed.printTemp && resolveResult.parsed.bedTemp ? ' · ' : ''}
                          {resolveResult.parsed.bedTemp ? `Bed ${resolveResult.parsed.bedTemp}°C` : ''}
                        </dd>
                      </div>
                    )}
                  </dl>
                </div>

                {resolveResult.matchedFilament ? (
                  <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6">
                    <div className="flex items-center justify-between mb-4 gap-3">
                      <div className="min-w-0">
                        <span className="inline-block px-2 py-0.5 text-xs font-medium bg-green-100 text-green-700 rounded mb-1">
                          Matched Spool
                        </span>
                        <h3 className="text-lg font-semibold text-gray-900 truncate">
                          {resolveResult.matchedFilament.name}
                        </h3>
                      </div>
                      <span className="text-sm font-medium text-gray-700 whitespace-nowrap">
                        {resolveResult.matchedFilament.remaining.toFixed(0)}g / {resolveResult.matchedFilament.weight.toFixed(0)}g left
                      </span>
                    </div>

                    <div className="border-b border-gray-200 mb-4">
                      <nav className="flex gap-4" aria-label="Scan result view">
                        <button
                          type="button"
                          onClick={() => setScanView('info')}
                          className={`px-1 py-2 border-b-2 text-sm font-medium transition-colors ${
                            scanView === 'info'
                              ? 'border-blue-500 text-blue-600'
                              : 'border-transparent text-gray-500 hover:text-gray-700'
                          }`}
                        >
                          Info
                        </button>
                        <button
                          type="button"
                          onClick={() => setScanView('usage')}
                          className={`px-1 py-2 border-b-2 text-sm font-medium transition-colors ${
                            scanView === 'usage'
                              ? 'border-blue-500 text-blue-600'
                              : 'border-transparent text-gray-500 hover:text-gray-700'
                          }`}
                        >
                          Record usage
                        </button>
                      </nav>
                    </div>

                    {scanView === 'info' ? (
                      <dl className="grid grid-cols-2 gap-3 text-sm">
                        <div>
                          <dt className="text-gray-400">Brand</dt>
                          <dd className="font-medium text-gray-900">{resolveResult.matchedFilament.brand}</dd>
                        </div>
                        <div>
                          <dt className="text-gray-400">Material</dt>
                          <dd className="font-medium text-gray-900">{resolveResult.matchedFilament.material}</dd>
                        </div>
                        <div>
                          <dt className="text-gray-400">Color</dt>
                          <dd className="font-medium text-gray-900 flex items-center gap-2">
                            <span
                              className="inline-block w-4 h-4 rounded border border-gray-300"
                              style={{
                                backgroundColor:
                                  resolveColorHex(resolveResult.matchedFilament.color, resolveResult.matchedFilament.colorHex) ||
                                  resolveResult.matchedFilament.color,
                              }}
                            />
                            {resolveResult.matchedFilament.color}
                          </dd>
                        </div>
                        <div>
                          <dt className="text-gray-400">Location</dt>
                          <dd className="font-medium text-gray-900">
                            {resolveResult.matchedFilament.location}
                            {resolveResult.matchedFilament.locationDetail ? ` · ${resolveResult.matchedFilament.locationDetail}` : ''}
                          </dd>
                        </div>
                        {resolveResult.matchedFilament.tagId && (
                          <div className="col-span-2">
                            <dt className="text-gray-400">Tag ID</dt>
                            <dd className="font-mono text-gray-900">{resolveResult.matchedFilament.tagId}</dd>
                          </div>
                        )}
                        {resolveResult.matchedFilament.notes && (
                          <div className="col-span-2">
                            <dt className="text-gray-400">Notes</dt>
                            <dd className="text-gray-900">{resolveResult.matchedFilament.notes}</dd>
                          </div>
                        )}
                      </dl>
                    ) : (
                      <>
                        <h3 className="text-lg font-semibold text-gray-900 mb-4">Log Usage for This Spool</h3>
                        <UsageForm
                        key={`${resolveResult.matchedFilament.id}-${resolveResult.matchedFilament.remaining}`}
                        filaments={
                          filaments.some(f => f.id === resolveResult.matchedFilament?.id)
                            ? filaments
                            : [resolveResult.matchedFilament, ...filaments]
                        }
                        defaultFilamentId={resolveResult.matchedFilament.id}
                        onSubmit={handleRecordUsage}
                        onCancel={() => setResolveResult(null)}
                      />
                      </>
                    )}
                  </div>
                ) : (
                  <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6 space-y-5">
                    <div>
                      <span className="inline-block px-2 py-0.5 text-xs font-medium bg-amber-100 text-amber-800 rounded mb-1">
                        Unlinked Tag
                      </span>
                      <h3 className="text-lg font-semibold text-gray-900">
                        Link This Tag or Add New Spool
                      </h3>
                      <p className="text-sm text-gray-500 mt-1">
                        No spool in your inventory is linked to <span className="font-mono">{resolveResult.parsed.tagId}</span> yet.
                      </p>
                    </div>

                    {filaments.length > 0 && (
                      <div className="space-y-2">
                        <label htmlFor="link-spool" className="block text-sm font-medium text-gray-700">
                          Link to an existing spool
                        </label>
                        <div className="flex flex-col sm:flex-row gap-2">
                          <select
                            id="link-spool"
                            value={selectedLinkId}
                            onChange={e => setSelectedLinkId(e.target.value)}
                            className="flex-1 px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                          >
                            <option value="">Select existing spool...</option>
                            {filaments.map(f => (
                              <option key={f.id} value={f.id}>
                                {f.name} ({f.brand} {f.material} - {f.remaining.toFixed(0)}g left)
                              </option>
                            ))}
                          </select>
                          <button
                            type="button"
                            onClick={handleLinkSpool}
                            disabled={!selectedLinkId || isLinking}
                            className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:opacity-50 text-sm font-medium"
                          >
                            {isLinking ? 'Linking...' : 'Link Tag'}
                          </button>
                        </div>
                      </div>
                    )}

                    <div className="pt-3 border-t border-gray-200">
                      {!showCreateForm ? (
                        <button
                          type="button"
                          onClick={() => setShowCreateForm(true)}
                          className="w-full px-4 py-2.5 bg-gray-900 text-white rounded-lg hover:bg-gray-800 text-sm font-medium"
                        >
                          Create New Spool from OpenTag3D Tag
                        </button>
                      ) : (
                        <div className="space-y-3">
                          <h4 className="font-medium text-gray-900">New Spool Details</h4>
                          <FilamentForm
                            initialData={draftInitialFilament}
                            onSubmit={handleCreateSpool}
                            onCancel={() => setShowCreateForm(false)}
                          />
                        </div>
                      )}
                    </div>
                  </div>
                )}
              </>
            )}
          </div>
        </div>
      </div>
    </main>
  )
}
