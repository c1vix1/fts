'use client'

import { useState, useEffect, useCallback, useMemo } from 'react'
import { Filament, FilamentFormData } from '@/lib/types'
import { FilamentCard } from './FilamentCard'
import { FilamentForm } from './FilamentForm'
import { Modal } from './Modal'
import { FILAMENT_LOCATIONS, getLocationOption, isLowStock } from '@/lib/filament-options'

const LOAD_TIMEOUT_MS = 20000
const LOW_STOCK_DISMISS_KEY = 'fts.lowStockDismissed'

const SELECT_CLASS =
  'w-full px-3 py-2 border border-gray-300 rounded-lg text-sm bg-white focus:outline-none focus:ring-2 focus:ring-blue-500'

function readDismissedCount(): number | null {
  if (typeof window === 'undefined') return null
  const raw = window.sessionStorage.getItem(LOW_STOCK_DISMISS_KEY)
  if (!raw) return null
  const parsed = Number.parseInt(raw, 10)
  return Number.isNaN(parsed) ? null : parsed
}

export function FilamentList() {
  const [filaments, setFilaments] = useState<Filament[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [showForm, setShowForm] = useState(false)
  const [editingFilament, setEditingFilament] = useState<Filament | null>(null)
  const [error, setError] = useState<string | null>(null)

  const [search, setSearch] = useState('')
  const [materialFilter, setMaterialFilter] = useState('')
  const [brandFilter, setBrandFilter] = useState('')
  const [colorFilter, setColorFilter] = useState('')
  const [locationFilter, setLocationFilter] = useState('')
  const [lowStockOnly, setLowStockOnly] = useState(false)
  const [dismissedLowStockCount, setDismissedLowStockCount] = useState<number | null>(null)

  useEffect(() => {
    setDismissedLowStockCount(readDismissedCount())
  }, [])

  const fetchFilaments = useCallback(async () => {
    setIsLoading(true)
    setLoadError(null)
    const controller = new AbortController()
    // Without a timeout a slow/failed first compile leaves the page spinning forever.
    const timeout = setTimeout(() => controller.abort(), LOAD_TIMEOUT_MS)
    try {
      const res = await fetch('/api/filaments', { signal: controller.signal, cache: 'no-store' })
      if (!res.ok) throw new Error(`Request failed (${res.status})`)
      const data: Filament[] = await res.json()
      setFilaments(data)
    } catch (err: unknown) {
      const aborted = err instanceof DOMException && err.name === 'AbortError'
      setLoadError(
        aborted
          ? 'The server took too long to respond. It may still be compiling — try again.'
          : 'Failed to load filaments. Check that the server is running.'
      )
    } finally {
      clearTimeout(timeout)
      setIsLoading(false)
    }
  }, [])

  useEffect(() => {
    fetchFilaments()
  }, [fetchFilaments])

  const handleCreate = async (data: FilamentFormData) => {
    try {
      const res = await fetch('/api/filaments', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data),
      })
      if (!res.ok) {
        const errData = await res.json().catch(() => ({}))
        throw new Error(errData.error || 'Failed to create')
      }
      const newFilament = await res.json()
      setFilaments(prev => [newFilament, ...prev])
      setShowForm(false)
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to create filament')
    }
  }

  const handleUpdate = async (data: FilamentFormData) => {
    if (!editingFilament) return
    try {
      const res = await fetch(`/api/filaments/${editingFilament.id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data),
      })
      if (!res.ok) {
        const errData = await res.json().catch(() => ({}))
        throw new Error(errData.error || 'Failed to update')
      }
      const updated = await res.json()
      setFilaments(prev => prev.map(f => f.id === editingFilament.id ? updated : f))
      setEditingFilament(null)
      setShowForm(false)
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to update filament')
    }
  }

  const handleSaveTagId = async (filamentId: string, tagId: string) => {
    const res = await fetch(`/api/filaments/${filamentId}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ tagId }),
    })
    if (!res.ok) {
      const errData = await res.json().catch(() => ({}))
      throw new Error(errData.error || 'Failed to save Tag ID')
    }
    const updated: Filament = await res.json()
    setFilaments(prev => prev.map(f => (f.id === filamentId ? updated : f)))
  }

  const handleDelete = async (id: string) => {
    if (!confirm('Are you sure you want to delete this filament?')) return
    try {
      const res = await fetch(`/api/filaments/${id}`, { method: 'DELETE' })
      if (!res.ok) throw new Error('Failed to delete')
      setFilaments(prev => prev.filter(f => f.id !== id))
    } catch {
      setError('Failed to delete filament')
    }
  }

  const handleEdit = (filament: Filament) => {
    setEditingFilament(filament)
    setShowForm(true)
  }

  const handleCancel = () => {
    setShowForm(false)
    setEditingFilament(null)
  }

  const materials = useMemo(
    () => Array.from(new Set(filaments.map(f => f.material))).sort((a, b) => a.localeCompare(b)),
    [filaments]
  )
  const brands = useMemo(
    () => Array.from(new Set(filaments.map(f => f.brand))).sort((a, b) => a.localeCompare(b)),
    [filaments]
  )
  const colors = useMemo(
    () => Array.from(new Set(filaments.map(f => f.color))).sort((a, b) => a.localeCompare(b)),
    [filaments]
  )

  const lowStockFilaments = useMemo(() => filaments.filter(isLowStock), [filaments])

  const visibleFilaments = useMemo(() => {
    const needle = search.trim().toLowerCase()
    return filaments.filter(f => {
      if (materialFilter && f.material !== materialFilter) return false
      if (brandFilter && f.brand !== brandFilter) return false
      if (colorFilter && f.color !== colorFilter) return false
      if (locationFilter && getLocationOption(f.location).value !== locationFilter) return false
      if (lowStockOnly && !isLowStock(f)) return false
      if (!needle) return true
      return [f.name, f.brand, f.material, f.color, f.locationDetail, f.tagId, f.notes]
        .filter(Boolean)
        .join(' ')
        .toLowerCase()
        .includes(needle)
    })
  }, [filaments, materialFilter, brandFilter, colorFilter, locationFilter, lowStockOnly, search])

  const hasFilters =
    search.trim() !== '' ||
    materialFilter !== '' ||
    brandFilter !== '' ||
    colorFilter !== '' ||
    locationFilter !== '' ||
    lowStockOnly

  const clearFilters = () => {
    setSearch('')
    setMaterialFilter('')
    setBrandFilter('')
    setColorFilter('')
    setLocationFilter('')
    setLowStockOnly(false)
  }

  const dismissLowStock = () => {
    setDismissedLowStockCount(lowStockFilaments.length)
    if (typeof window !== 'undefined') {
      window.sessionStorage.setItem(LOW_STOCK_DISMISS_KEY, String(lowStockFilaments.length))
    }
  }

  if (isLoading) {
    return (
      <div className="flex flex-col items-center justify-center gap-3 h-64 text-gray-500">
        <div className="animate-spin rounded-full h-12 w-12 border-4 border-blue-500 border-t-transparent"></div>
        <p className="text-sm">Loading inventory…</p>
      </div>
    )
  }

  if (loadError) {
    return (
      <div className="text-center py-16 bg-white rounded-xl border border-gray-200">
        <h2 className="text-lg font-medium text-gray-900">Could not load inventory</h2>
        <p className="mt-2 text-gray-500">{loadError}</p>
        <button
          onClick={fetchFilaments}
          className="mt-4 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700"
        >
          Try again
        </button>
      </div>
    )
  }

  return (
    <>
      <div className="space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <h1 className="text-2xl sm:text-3xl font-bold text-gray-900">Filament Inventory</h1>
            <p className="text-gray-500 mt-1">Track your 3D printing filaments</p>
          </div>
          <button
            onClick={() => { setEditingFilament(null); setShowForm(true); }}
            className="inline-flex items-center justify-center px-4 py-2.5 bg-blue-600 text-white rounded-lg hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2 transition-colors"
          >
            <svg className="w-5 h-5 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
            </svg>
            Add Filament
          </button>
        </div>

        {error && (
          <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-lg flex items-center justify-between gap-3">
            <span>{error}</span>
            <button onClick={() => setError(null)} aria-label="Dismiss error" className="text-red-500 hover:text-red-700">✕</button>
          </div>
        )}

        {lowStockFilaments.length > 0 && dismissedLowStockCount !== lowStockFilaments.length && (
          <div className="bg-amber-50 border border-amber-200 text-amber-900 px-4 py-3 rounded-lg flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
            <div className="min-w-0">
              <p className="font-medium">
                {lowStockFilaments.length} spool{lowStockFilaments.length === 1 ? '' : 's'} running low
              </p>
              <p className="text-sm text-amber-800 truncate">
                {lowStockFilaments.slice(0, 3).map(f => f.name).join(', ')}
                {lowStockFilaments.length > 3 ? ` +${lowStockFilaments.length - 3} more` : ''}
              </p>
            </div>
            <div className="flex items-center gap-2 flex-shrink-0">
              <button
                onClick={() => setLowStockOnly(true)}
                className="px-3 py-1.5 bg-amber-600 text-white rounded-lg hover:bg-amber-700 text-sm font-medium"
              >
                Show low stock
              </button>
              <button
                onClick={dismissLowStock}
                aria-label="Dismiss low stock warning"
                className="p-1.5 text-amber-700 hover:text-amber-900 hover:bg-amber-100 rounded-lg"
              >
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            </div>
          </div>
        )}

        <div className="bg-white rounded-xl border border-gray-200 p-4 space-y-3">
          <div className="flex flex-col lg:flex-row gap-3">
            <div className="relative flex-1">
              <svg className="w-5 h-5 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-4.35-4.35M17 11a6 6 0 11-12 0 6 6 0 0112 0z" />
              </svg>
              <input
                type="search"
                aria-label="Search filaments"
                value={search}
                onChange={e => setSearch(e.target.value)}
                placeholder="Search name, brand, colour, tag…"
                className="w-full pl-9 pr-9 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
              {search && (
                <button
                  onClick={() => setSearch('')}
                  aria-label="Clear search"
                  className="absolute right-2 top-1/2 -translate-y-1/2 p-1 text-gray-400 hover:text-gray-600"
                >
                  ✕
                </button>
              )}
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 lg:w-auto">
              <select aria-label="Filter by material" value={materialFilter} onChange={e => setMaterialFilter(e.target.value)} className={SELECT_CLASS}>
                <option value="">All materials</option>
                {materials.map(m => <option key={m} value={m}>{m}</option>)}
              </select>
              <select aria-label="Filter by brand" value={brandFilter} onChange={e => setBrandFilter(e.target.value)} className={SELECT_CLASS}>
                <option value="">All brands</option>
                {brands.map(b => <option key={b} value={b}>{b}</option>)}
              </select>
              <select aria-label="Filter by color" value={colorFilter} onChange={e => setColorFilter(e.target.value)} className={SELECT_CLASS}>
                <option value="">All colors</option>
                {colors.map(c => <option key={c} value={c}>{c}</option>)}
              </select>
              <select aria-label="Filter by location" value={locationFilter} onChange={e => setLocationFilter(e.target.value)} className={SELECT_CLASS}>
                <option value="">All locations</option>
                {FILAMENT_LOCATIONS.map(option => (
                  <option key={option.value} value={option.value}>{option.label}</option>
                ))}
              </select>
            </div>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <label className="inline-flex items-center gap-2 text-sm text-gray-700">
              <input
                type="checkbox"
                checked={lowStockOnly}
                onChange={e => setLowStockOnly(e.target.checked)}
                className="h-4 w-4 rounded border-gray-300 text-blue-600 focus:ring-blue-500"
              />
              Low stock only
            </label>
            <div className="flex items-center gap-3 text-sm text-gray-500">
              <span>
                Showing {visibleFilaments.length} of {filaments.length}
              </span>
              {hasFilters && (
                <button onClick={clearFilters} className="text-blue-600 hover:text-blue-700 font-medium">
                  Clear filters
                </button>
              )}
            </div>
          </div>
        </div>

        {filaments.length === 0 ? (
          <div className="text-center py-16 bg-white rounded-xl border border-gray-200">
            <svg className="mx-auto h-16 w-16 text-gray-300" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M20 7l-8-4-8 4m16 0l-8 4m8-4v10l-8 4m0-10L4 7m8 4v10M4 7v10l8 4" />
            </svg>
            <h3 className="mt-4 text-lg font-medium text-gray-900">No filaments yet</h3>
            <p className="mt-2 text-gray-500">Get started by adding your first filament.</p>
            <button
              onClick={() => { setEditingFilament(null); setShowForm(true); }}
              className="mt-4 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700"
            >
              Add Filament
            </button>
          </div>
        ) : visibleFilaments.length === 0 ? (
          <div className="text-center py-16 bg-white rounded-xl border border-gray-200">
            <h3 className="text-lg font-medium text-gray-900">No matching filaments</h3>
            <p className="mt-2 text-gray-500">Try a different search or clear the filters.</p>
            <button
              onClick={clearFilters}
              className="mt-4 px-4 py-2 bg-gray-100 text-gray-700 rounded-lg hover:bg-gray-200"
            >
              Clear filters
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
            {visibleFilaments.map(filament => (
              <FilamentCard
                key={filament.id}
                filament={filament}
                onEdit={handleEdit}
                onDelete={handleDelete}
                onSaveTagId={handleSaveTagId}
              />
            ))}
          </div>
        )}
      </div>

      {showForm && (
        <Modal
          title={editingFilament ? 'Edit Filament' : 'Add Filament'}
          onClose={handleCancel}
        >
          <FilamentForm
            initialData={editingFilament || undefined}
            onSubmit={editingFilament ? handleUpdate : handleCreate}
            onCancel={handleCancel}
          />
        </Modal>
      )}
    </>
  )
}
