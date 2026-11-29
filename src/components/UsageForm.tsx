'use client'

import { useState, useEffect } from 'react'
import { format } from 'date-fns'
import { Filament, UsageFormData } from '@/lib/types'

interface UsageFormProps {
  filaments: Filament[]
  onSubmit: (data: UsageFormData) => Promise<void>
  onCancel: () => void
  defaultFilamentId?: string
}

type UsageFormErrors = Partial<Record<keyof UsageFormData, string>>

/**
 * Parse a `datetime-local` value (`YYYY-MM-DDTHH:mm`) as local wall-clock time.
 * A date-time string without a timezone offset is treated as local time by
 * `new Date()`, which is exactly what the browser's input represents.
 */
function parseLocalDateTime(value?: string): Date | null {
  if (!value) return null
  const parsed = new Date(value)
  return Number.isNaN(parsed.getTime()) ? null : parsed
}

export function UsageForm({ filaments, onSubmit, onCancel, defaultFilamentId }: UsageFormProps) {
  const [formData, setFormData] = useState<UsageFormData>({
    filamentId: defaultFilamentId || '',
    amount: 0,
    project: '',
    notes: '',
    usedAt: format(new Date(), "yyyy-MM-dd'T'HH:mm"),
  })
  const [errors, setErrors] = useState<UsageFormErrors>({})
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [selectedFilament, setSelectedFilament] = useState<Filament | null>(null)

  useEffect(() => {
    if (defaultFilamentId) {
      const filament = filaments.find(f => f.id === defaultFilamentId)
      setSelectedFilament(filament || null)
    }
  }, [defaultFilamentId, filaments])

  useEffect(() => {
    if (formData.filamentId) {
      const filament = filaments.find(f => f.id === formData.filamentId)
      setSelectedFilament(filament || null)
    } else {
      setSelectedFilament(null)
    }
  }, [formData.filamentId, filaments])

  const validate = (): boolean => {
    const newErrors: UsageFormErrors = {}
    if (!formData.filamentId) newErrors.filamentId = 'Please select a filament'
    if (!formData.amount || formData.amount <= 0) newErrors.amount = 'Amount must be greater than 0'
    if (selectedFilament && formData.amount > selectedFilament.remaining) {
      newErrors.amount = `Only ${selectedFilament.remaining.toFixed(0)}g remaining`
    }
    const usedAt = parseLocalDateTime(formData.usedAt)
    if (!usedAt) newErrors.usedAt = 'Please choose a valid date and time'
    setErrors(newErrors)
    return Object.keys(newErrors).length === 0
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!validate()) return
    setIsSubmitting(true)
    try {
      // `datetime-local` holds wall-clock time; send an absolute UTC instant so
      // the server stores the moment the user actually picked.
      const usedAt = parseLocalDateTime(formData.usedAt)
      await onSubmit({
        ...formData,
        usedAt: usedAt ? usedAt.toISOString() : undefined,
      })
    } finally {
      setIsSubmitting(false)
    }
  }

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => {
    const { name, value, type } = e.target
    if (type === 'number') {
      setFormData(prev => ({ ...prev, [name]: parseFloat(value) || 0 }))
    } else if (type === 'datetime-local') {
      setFormData(prev => ({ ...prev, [name]: value }))
    } else {
      setFormData(prev => ({ ...prev, [name]: value }))
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div>
        <label htmlFor="filamentId" className="block text-sm font-medium text-gray-700 mb-1">
          Filament *
        </label>
        <select
          id="filamentId"
          name="filamentId"
          value={formData.filamentId}
          onChange={handleChange}
          className={`w-full px-3 py-2 border rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 ${errors.filamentId ? 'border-red-500' : 'border-gray-300'}`}
        >
          <option value="">Select a filament...</option>
          {filaments.map(f => (
            <option key={f.id} value={f.id}>
              {f.name} ({f.brand} {f.material} - {f.color}) - {f.remaining.toFixed(0)}g left
            </option>
          ))}
        </select>
        {errors.filamentId && <p className="mt-1 text-sm text-red-500">{errors.filamentId}</p>}
      </div>

      {selectedFilament && (
        <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
          <h4 className="font-medium text-blue-900 mb-2">Selected Filament</h4>
          <div className="grid grid-cols-2 gap-2 text-sm">
            <span className="text-blue-700">{selectedFilament.name}</span>
            <span className="text-blue-700">{selectedFilament.brand} · {selectedFilament.material}</span>
            <span className="text-blue-700">{selectedFilament.color}</span>
            <span className="text-blue-700">{selectedFilament.diameter} mm</span>
            <span className="text-blue-700 font-semibold">Remaining: {selectedFilament.remaining.toFixed(0)}g</span>
            <span className="text-blue-700">Total: {selectedFilament.weight.toFixed(0)}g</span>
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div>
          <label htmlFor="amount" className="block text-sm font-medium text-gray-700 mb-1">
            Amount Used (g) *
          </label>
          <input
            type="number"
            id="amount"
            name="amount"
            value={formData.amount}
            onChange={handleChange}
            min="0.1"
            step="0.1"
            className={`w-full px-3 py-2 border rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 ${errors.amount ? 'border-red-500' : 'border-gray-300'}`}
            placeholder="10"
          />
          {errors.amount && <p className="mt-1 text-sm text-red-500">{errors.amount}</p>}
        </div>

        <div>
          <label htmlFor="usedAt" className="block text-sm font-medium text-gray-700 mb-1">
            Date & Time *
          </label>
          <input
            type="datetime-local"
            id="usedAt"
            name="usedAt"
            value={formData.usedAt}
            onChange={handleChange}
            className={`w-full px-3 py-2 border rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 ${errors.usedAt ? 'border-red-500' : 'border-gray-300'}`}
          />
          {errors.usedAt && <p className="mt-1 text-sm text-red-500">{errors.usedAt}</p>}
        </div>
      </div>

      <div>
        <label htmlFor="project" className="block text-sm font-medium text-gray-700 mb-1">
          Project (optional)
        </label>
        <input
          type="text"
          id="project"
          name="project"
          value={formData.project}
          onChange={handleChange}
          className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
          placeholder="e.g., Phone case, Vase, Test print"
        />
      </div>

      <div>
        <label htmlFor="notes" className="block text-sm font-medium text-gray-700 mb-1">
          Notes (optional)
        </label>
        <textarea
          id="notes"
          name="notes"
          value={formData.notes}
          onChange={handleChange}
          rows={3}
          className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
          placeholder="Print settings, issues, etc."
        />
      </div>

      <div className="flex gap-3 pt-4">
        <button
          type="submit"
          disabled={isSubmitting || !formData.filamentId}
          className="px-6 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2 disabled:opacity-50 disabled:cursor-not-allowed"
        >
          {isSubmitting ? 'Recording...' : 'Record Usage'}
        </button>
        <button
          type="button"
          onClick={onCancel}
          className="px-6 py-2 bg-gray-200 text-gray-700 rounded-lg hover:bg-gray-300 focus:outline-none focus:ring-2 focus:ring-gray-500 focus:ring-offset-2"
        >
          Cancel
        </button>
      </div>
    </form>
  )
}