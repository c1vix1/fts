'use client'

import { useState, useEffect } from 'react'
import { Filament, FilamentFormData } from '@/lib/types'
import { FilamentCard } from './FilamentCard'
import { FilamentForm } from './FilamentForm'
import { Modal } from './Modal'

export function FilamentList() {
  const [filaments, setFilaments] = useState<Filament[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [showForm, setShowForm] = useState(false)
  const [editingFilament, setEditingFilament] = useState<Filament | null>(null)
  const [error, setError] = useState<string | null>(null)

  const fetchFilaments = async () => {
    try {
      setIsLoading(true)
      const res = await fetch('/api/filaments')
      if (!res.ok) throw new Error('Failed to fetch')
      const data = await res.json()
      setFilaments(data)
    } catch {
      setError('Failed to load filaments')
    } finally {
      setIsLoading(false)
    }
  }

  useEffect(() => {
    fetchFilaments()
  }, [])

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

  const totalFilaments = filaments.length
  const totalWeight = filaments.reduce((sum, f) => sum + f.weight, 0)
  const totalRemaining = filaments.reduce((sum, f) => sum + f.remaining, 0)
  const lowStock = filaments.filter(f => (f.remaining / f.weight) * 100 < 20).length

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="animate-spin rounded-full h-12 w-12 border-4 border-blue-500 border-t-transparent"></div>
      </div>
    )
  }

  return (
    <>
      <div className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <h1 className="text-3xl font-bold text-gray-900">Filament Inventory</h1>
            <p className="text-gray-500 mt-1">Track your 3D printing filaments</p>
          </div>
          <button
            onClick={() => { setEditingFilament(null); setShowForm(true); }}
            className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2 transition-colors"
          >
            <svg className="w-5 h-5 inline mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
            </svg>
            Add Filament
          </button>
        </div>

        {error && (
          <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-lg flex items-center justify-between">
            <span>{error}</span>
            <button onClick={() => setError(null)} className="text-red-500 hover:text-red-700">✕</button>
          </div>
        )}

        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
          <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-5">
            <p className="text-sm text-gray-500">Total Filaments</p>
            <p className="text-3xl font-bold text-gray-900">{totalFilaments}</p>
          </div>
          <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-5">
            <p className="text-sm text-gray-500">Total Weight</p>
            <p className="text-3xl font-bold text-gray-900">{totalWeight.toFixed(0)}g</p>
          </div>
          <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-5">
            <p className="text-sm text-gray-500">Remaining</p>
            <p className="text-3xl font-bold text-gray-900">{totalRemaining.toFixed(0)}g</p>
          </div>
          <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-5">
            <p className="text-sm text-gray-500">Low Stock</p>
            <p className={`text-3xl font-bold ${lowStock > 0 ? 'text-red-600' : 'text-gray-900'}`}>{lowStock}</p>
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
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {filaments.map(filament => (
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
