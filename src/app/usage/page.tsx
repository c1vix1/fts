'use client'

import { useState, useEffect } from 'react'
import { Filament, Usage } from '@/lib/types'
import { UsageForm } from '@/components/UsageForm'
import { UsageHistory } from '@/components/UsageHistory'
import { Modal } from '@/components/Modal'
import { resolveColorHex } from '@/lib/filament-options'

export default function UsagePage() {
  const [filaments, setFilaments] = useState<Filament[]>([])
  const [usages, setUsages] = useState<Usage[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [showForm, setShowForm] = useState(false)
  const [defaultFilamentId, setDefaultFilamentId] = useState<string>('')
  const [error, setError] = useState<string | null>(null)
  const [activeTab, setActiveTab] = useState<'record' | 'history'>('record')

  const fetchData = async () => {
    try {
      setIsLoading(true)
      const [filamentsRes, usagesRes] = await Promise.all([
        fetch('/api/filaments'),
        fetch('/api/usages?limit=50')
      ])
      if (!filamentsRes.ok || !usagesRes.ok) throw new Error('Failed to fetch')
      const [filamentsData, usagesData] = await Promise.all([
        filamentsRes.json(),
        usagesRes.json()
      ])
      setFilaments(filamentsData)
      setUsages(usagesData)
    } catch {
      setError('Failed to load data')
    } finally {
      setIsLoading(false)
    }
  }

  useEffect(() => {
    fetchData()
  }, [])

  const handleRecordUsage = async (data: { filamentId: string; amount: number; project?: string; notes?: string; usedAt?: string }) => {
    try {
      const res = await fetch('/api/usages', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data),
      })
      if (!res.ok) {
        const err = await res.json()
        throw new Error(err.error || 'Failed to record usage')
      }
      const newUsage = await res.json()
      setUsages(prev => [newUsage, ...prev])
      setFilaments(prev => prev.map(f => f.id === data.filamentId ? { ...f, remaining: f.remaining - data.amount } : f))
      setShowForm(false)
      setActiveTab('history')
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to record usage')
    }
  }

  const handleDeleteUsage = async (id: string) => {
    if (!confirm('Delete this usage record? This will restore the filament amount.')) return
    try {
      const usageToDelete = usages.find(u => u.id === id)
      const res = await fetch(`/api/usages/${id}`, { method: 'DELETE' })
      if (!res.ok) throw new Error('Failed to delete')
      setUsages(prev => prev.filter(u => u.id !== id))
      if (usageToDelete) {
        setFilaments(prev => prev.map(f => f.id === usageToDelete.filamentId ? { ...f, remaining: f.remaining + usageToDelete.amount } : f))
      }
    } catch {
      setError('Failed to delete usage')
    }
  }

  const handleQuickRecord = (filamentId: string) => {
    setDefaultFilamentId(filamentId)
    setActiveTab('record')
    setShowForm(true)
  }

  const closeForm = () => {
    setShowForm(false)
    setDefaultFilamentId('')
  }

  if (isLoading) {
    return (
      <main className="min-h-screen bg-gray-50">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
          <div className="flex items-center justify-center h-64">
            <div className="animate-spin rounded-full h-12 w-12 border-4 border-blue-500 border-t-transparent"></div>
          </div>
        </div>
      </main>
    )
  }

  return (
    <main className="min-h-screen bg-gray-50">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <div className="mb-6">
          <h1 className="text-3xl font-bold text-gray-900">Record Filament Usage</h1>
          <p className="text-gray-500 mt-1">Track how much filament you use for each print</p>
        </div>

        {error && (
          <div className="mb-6 bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-lg flex items-center justify-between">
            <span>{error}</span>
            <button onClick={() => setError(null)} className="text-red-500 hover:text-red-700">✕</button>
          </div>
        )}

        <div className="border-b border-gray-200 mb-6">
          <nav className="flex gap-4" aria-label="Tabs">
            <button
              onClick={() => setActiveTab('record')}
              className={`px-4 py-2 border-b-2 font-medium text-sm ${activeTab === 'record' ? 'border-blue-500 text-blue-600' : 'border-transparent text-gray-500 hover:text-gray-700'}`}
            >
              Record Usage
            </button>
            <button
              onClick={() => { setActiveTab('history'); setShowForm(false); }}
              className={`px-4 py-2 border-b-2 font-medium text-sm ${activeTab === 'history' ? 'border-blue-500 text-blue-600' : 'border-transparent text-gray-500 hover:text-gray-700'}`}
            >
              History
            </button>
          </nav>
        </div>

        {activeTab === 'record' && (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <div className="lg:col-span-2">
              <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6">
                <h2 className="text-xl font-semibold text-gray-900 mb-4">Record New Usage</h2>
                <UsageForm
                  filaments={filaments}
                  onSubmit={handleRecordUsage}
                  onCancel={() => setShowForm(false)}
                  defaultFilamentId={defaultFilamentId}
                />
              </div>
            </div>

            <div>
              <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6 sticky top-24">
                <h3 className="text-lg font-semibold text-gray-900 mb-4">Quick Record</h3>
                <p className="text-sm text-gray-500 mb-4">Click a filament to quickly record usage</p>
                <div className="space-y-2 max-h-96 overflow-y-auto">
                  {filaments.map(filament => (
                    <button
                      key={filament.id}
                      onClick={() => handleQuickRecord(filament.id)}
                      className="w-full text-left p-3 rounded-lg border border-gray-200 hover:border-blue-300 hover:bg-blue-50 transition-colors"
                    >
                      <div className="flex items-center gap-2 mb-1">
                        <div
                          className="w-6 h-6 rounded border border-gray-300 flex-shrink-0"
                          style={{ backgroundColor: resolveColorHex(filament.color, filament.colorHex) || filament.color }}
                        ></div>
                        <span className="font-medium text-gray-900 truncate">{filament.name}</span>
                      </div>
                      <div className="flex items-center gap-2 text-xs text-gray-500">
                        <span>{filament.brand} · {filament.material}</span>
                        <span className="px-1.5 py-0.5 bg-gray-100 rounded">{filament.remaining.toFixed(0)}g left</span>
                      </div>
                    </button>
                  ))}
                  {filaments.length === 0 && (
                    <p className="text-center text-gray-500 py-8">No filaments available. Add some first.</p>
                  )}
                </div>
              </div>
            </div>
          </div>
        )}

        {activeTab === 'history' && (
          <div className="bg-white rounded-xl shadow-sm border border-gray-200">
            <div className="p-6 border-b border-gray-200">
              <h2 className="text-xl font-semibold text-gray-900">Usage History</h2>
            </div>
            <div className="p-6">
              <UsageHistory usages={usages} onDelete={handleDeleteUsage} />
            </div>
          </div>
        )}

        {showForm && activeTab === 'record' && (
          <Modal title="Record Usage" onClose={closeForm}>
            <UsageForm
              filaments={filaments}
              onSubmit={handleRecordUsage}
              onCancel={closeForm}
              defaultFilamentId={defaultFilamentId}
            />
          </Modal>
        )}
      </div>
    </main>
  )
}