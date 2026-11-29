'use client'

import { useState } from 'react'
import { Filament, FilamentFormData } from '@/lib/types'
import { generateOpenTag3DId } from '@/lib/opentag3d'
import {
  DIAMETERS,
  FILAMENT_COLORS,
  FILAMENT_LOCATIONS,
  MATERIALS,
  colorNameForHex,
  getLocationOption,
  normalizeHex,
  resolveColorHex,
} from '@/lib/filament-options'

interface FilamentFormProps {
  initialData?: Filament
  onSubmit: (data: FilamentFormData) => Promise<void>
  onCancel: () => void
}

type FilamentFormErrors = Partial<Record<keyof FilamentFormData, string>>

export function FilamentForm({ initialData, onSubmit, onCancel }: FilamentFormProps) {
  const [formData, setFormData] = useState<FilamentFormData>({
    name: initialData?.name || '',
    brand: initialData?.brand || '',
    material: initialData?.material || 'PLA',
    color: initialData?.color || '',
    colorHex: initialData?.colorHex || '',
    diameter: initialData?.diameter || 1.75,
    weight: initialData?.weight || 1000,
    remaining: initialData?.remaining ?? (initialData?.weight || 1000),
    price: initialData?.price || undefined,
    purchaseDate: initialData?.purchaseDate ? initialData.purchaseDate.split('T')[0] : '',
    notes: initialData?.notes || '',
    tagId: initialData ? (initialData.tagId || '') : generateOpenTag3DId('PLA'),
    location: initialData?.location || 'Storage',
    locationDetail: initialData?.locationDetail || '',
  })
  const [errors, setErrors] = useState<FilamentFormErrors>({})
  const [isSubmitting, setIsSubmitting] = useState(false)

  const locationOption = getLocationOption(formData.location)
  const swatchHex = resolveColorHex(formData.color, formData.colorHex)
  const pickerValue = normalizeHex(formData.colorHex) || normalizeHex(formData.color) || '#888888'

  const validate = (): boolean => {
    const newErrors: FilamentFormErrors = {}
    if (!formData.name.trim()) newErrors.name = 'Name is required'
    if (!formData.brand.trim()) newErrors.brand = 'Brand is required'
    if (!formData.color.trim()) newErrors.color = 'Color is required'
    if (formData.colorHex && formData.colorHex.trim() && !normalizeHex(formData.colorHex)) {
      newErrors.colorHex = 'Hex must look like #RRGGBB'
    }
    if (formData.diameter <= 0) newErrors.diameter = 'Diameter must be positive'
    if (formData.weight <= 0) newErrors.weight = 'Weight must be positive'
    if (formData.remaining < 0) newErrors.remaining = 'Remaining cannot be negative'
    setErrors(newErrors)
    return Object.keys(newErrors).length === 0
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!validate()) return
    setIsSubmitting(true)
    try {
      await onSubmit({
        ...formData,
        colorHex: normalizeHex(formData.colorHex) || undefined,
        locationDetail:
          locationOption.detailLabel && formData.locationDetail?.trim()
            ? formData.locationDetail.trim()
            : undefined,
      })
    } finally {
      setIsSubmitting(false)
    }
  }

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => {
    const { name, value, type } = e.target
    if (type === 'number') {
      setFormData(prev => ({ ...prev, [name]: parseFloat(value) || 0 }))
    } else {
      setFormData(prev => ({ ...prev, [name]: value }))
    }
  }

  const handleColorNameChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const color = e.target.value
    const paletteMatch = FILAMENT_COLORS.find(
      option => option.name.toLowerCase() === color.trim().toLowerCase()
    )
    setFormData(prev => ({
      ...prev,
      color,
      colorHex: paletteMatch ? paletteMatch.hex : prev.colorHex,
    }))
  }

  const handleSwatchClick = (name: string, hex: string) => {
    setFormData(prev => ({ ...prev, color: name, colorHex: hex }))
  }

  const handlePickerChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const hex = e.target.value
    setFormData(prev => ({
      ...prev,
      colorHex: hex,
      color: prev.color.trim() ? prev.color : (colorNameForHex(hex) || hex),
    }))
  }

  const handleHexChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setFormData(prev => ({ ...prev, colorHex: e.target.value }))
  }

  const handleLocationChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    const location = e.target.value
    setFormData(prev => ({
      ...prev,
      location,
      locationDetail: getLocationOption(location).detailLabel ? prev.locationDetail : '',
    }))
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div>
          <label htmlFor="name" className="block text-sm font-medium text-gray-700 mb-1">
            Name *
          </label>
          <input
            type="text"
            id="name"
            name="name"
            value={formData.name}
            onChange={handleChange}
            className={`w-full px-3 py-2 border rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 ${errors.name ? 'border-red-500' : 'border-gray-300'}`}
            placeholder="e.g., Silk PLA Gold"
          />
          {errors.name && <p className="mt-1 text-sm text-red-500">{errors.name}</p>}
        </div>

        <div>
          <label htmlFor="brand" className="block text-sm font-medium text-gray-700 mb-1">
            Brand *
          </label>
          <input
            type="text"
            id="brand"
            name="brand"
            value={formData.brand}
            onChange={handleChange}
            className={`w-full px-3 py-2 border rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 ${errors.brand ? 'border-red-500' : 'border-gray-300'}`}
            placeholder="e.g., Sunlu, eSun, Prusament"
          />
          {errors.brand && <p className="mt-1 text-sm text-red-500">{errors.brand}</p>}
        </div>

        <div>
          <label htmlFor="material" className="block text-sm font-medium text-gray-700 mb-1">
            Material *
          </label>
          <select
            id="material"
            name="material"
            value={formData.material}
            onChange={handleChange}
            className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
          >
            {MATERIALS.map(m => (
              <option key={m} value={m}>{m}</option>
            ))}
          </select>
        </div>

        <div>
          <label htmlFor="diameter" className="block text-sm font-medium text-gray-700 mb-1">
            Diameter (mm) *
          </label>
          <select
            id="diameter"
            name="diameter"
            value={formData.diameter}
            onChange={handleChange}
            className={`w-full px-3 py-2 border rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 ${errors.diameter ? 'border-red-500' : 'border-gray-300'}`}
          >
            {DIAMETERS.map(d => (
              <option key={d} value={d}>{d} mm</option>
            ))}
          </select>
          {errors.diameter && <p className="mt-1 text-sm text-red-500">{errors.diameter}</p>}
        </div>

        <div className="md:col-span-2">
          <label htmlFor="color" className="block text-sm font-medium text-gray-700 mb-1">
            Color *
          </label>
          <div className="flex items-center gap-2">
            <div
              className="h-10 w-10 flex-shrink-0 rounded-lg border border-gray-300"
              style={swatchHex ? { backgroundColor: swatchHex } : undefined}
              aria-hidden="true"
              data-testid="color-swatch"
            />
            <input
              type="text"
              id="color"
              name="color"
              value={formData.color}
              onChange={handleColorNameChange}
              className={`flex-1 px-3 py-2 border rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 ${errors.color ? 'border-red-500' : 'border-gray-300'}`}
              placeholder="e.g., Gold, Transparent"
            />
          </div>
          {errors.color && <p className="mt-1 text-sm text-red-500">{errors.color}</p>}

          <div className="mt-2 flex flex-wrap gap-1.5" role="group" aria-label="Preset colours">
            {FILAMENT_COLORS.map(option => {
              const isSelected = normalizeHex(formData.colorHex) === option.hex.toLowerCase()
              return (
                <button
                  key={option.name}
                  type="button"
                  onClick={() => handleSwatchClick(option.name, option.hex)}
                  aria-label={`Use ${option.name}`}
                  aria-pressed={isSelected}
                  title={option.name}
                  className={`h-7 w-7 rounded-full border transition-transform hover:scale-110 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-1 ${
                    isSelected ? 'border-blue-600 ring-2 ring-blue-300' : 'border-gray-300'
                  }`}
                  style={{ backgroundColor: option.hex }}
                />
              )
            })}
          </div>

          <div className="mt-2 flex flex-wrap items-center gap-2">
            <input
              type="color"
              aria-label="Colour picker"
              value={pickerValue}
              onChange={handlePickerChange}
              className="h-9 w-12 cursor-pointer rounded border border-gray-300 bg-white p-0.5"
            />
            <input
              type="text"
              id="colorHex"
              name="colorHex"
              value={formData.colorHex || ''}
              onChange={handleHexChange}
              className={`w-32 px-3 py-1.5 border rounded-lg font-mono text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 ${errors.colorHex ? 'border-red-500' : 'border-gray-300'}`}
              placeholder="#d4af37"
            />
            <span className="text-xs text-gray-500">
              Hex makes the swatch exact; name is shown on cards and QR tags.
            </span>
          </div>
          {errors.colorHex && <p className="mt-1 text-sm text-red-500">{errors.colorHex}</p>}
        </div>

        <div>
          <label htmlFor="location" className="block text-sm font-medium text-gray-700 mb-1">
            Location
          </label>
          <select
            id="location"
            name="location"
            value={formData.location || 'Storage'}
            onChange={handleLocationChange}
            className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
          >
            {FILAMENT_LOCATIONS.map(option => (
              <option key={option.value} value={option.value}>{option.label}</option>
            ))}
          </select>
        </div>

        <div>
          {locationOption.detailLabel ? (
            <>
              <label htmlFor="locationDetail" className="block text-sm font-medium text-gray-700 mb-1">
                {locationOption.detailLabel}
              </label>
              <input
                type="text"
                id="locationDetail"
                name="locationDetail"
                value={formData.locationDetail || ''}
                onChange={handleChange}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                placeholder={locationOption.detailPlaceholder}
              />
            </>
          ) : (
            <p className="pt-6 text-xs text-gray-500">
              Empty spools are hidden from low-stock warnings.
            </p>
          )}
        </div>

        <div>
          <label htmlFor="weight" className="block text-sm font-medium text-gray-700 mb-1">
            Total Weight (g) *
          </label>
          <input
            type="number"
            id="weight"
            name="weight"
            value={formData.weight}
            onChange={handleChange}
            min="1"
            step="1"
            className={`w-full px-3 py-2 border rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 ${errors.weight ? 'border-red-500' : 'border-gray-300'}`}
            placeholder="1000"
          />
          {errors.weight && <p className="mt-1 text-sm text-red-500">{errors.weight}</p>}
        </div>

        <div>
          <label htmlFor="remaining" className="block text-sm font-medium text-gray-700 mb-1">
            Remaining (g) *
          </label>
          <input
            type="number"
            id="remaining"
            name="remaining"
            value={formData.remaining}
            onChange={handleChange}
            min="0"
            step="1"
            className={`w-full px-3 py-2 border rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 ${errors.remaining ? 'border-red-500' : 'border-gray-300'}`}
            placeholder="1000"
          />
          {errors.remaining && <p className="mt-1 text-sm text-red-500">{errors.remaining}</p>}
        </div>

        <div>
          <label htmlFor="price" className="block text-sm font-medium text-gray-700 mb-1">
            Price ($)
          </label>
          <input
            type="number"
            id="price"
            name="price"
            value={formData.price || ''}
            onChange={handleChange}
            min="0"
            step="0.01"
            className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
            placeholder="24.99"
          />
        </div>

        <div>
          <label htmlFor="purchaseDate" className="block text-sm font-medium text-gray-700 mb-1">
            Purchase Date
          </label>
          <input
            type="date"
            id="purchaseDate"
            name="purchaseDate"
            value={formData.purchaseDate || ''}
            onChange={handleChange}
            className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
          />
        </div>

        <div className="md:col-span-2">
          <label htmlFor="tagId" className="block text-sm font-medium text-gray-700 mb-1">
            OpenTag3D Tag ID
          </label>
          <div className="flex gap-2">
            <input
              type="text"
              id="tagId"
              name="tagId"
              value={formData.tagId || ''}
              onChange={handleChange}
              className="flex-1 px-3 py-2 border border-gray-300 rounded-lg font-mono text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
              placeholder="e.g., OT3D-PLA-A1B2C3 or pfil.us?i=8078-RQSR"
            />
            <button
              type="button"
              onClick={() =>
                setFormData(prev => ({
                  ...prev,
                  tagId: generateOpenTag3DId(prev.material),
                }))
              }
              className="px-3 py-2 bg-gray-100 text-gray-700 rounded-lg hover:bg-gray-200 text-sm font-medium whitespace-nowrap"
            >
              Generate
            </button>
          </div>
          <p className="mt-1 text-xs text-gray-500">
            Auto-generated for QR scanning; edit anytime to match an existing tag.
          </p>
        </div>
      </div>

      <div>
        <label htmlFor="notes" className="block text-sm font-medium text-gray-700 mb-1">
          Notes
        </label>
        <textarea
          id="notes"
          name="notes"
          value={formData.notes || ''}
          onChange={handleChange}
          rows={3}
          className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
          placeholder="Additional notes..."
        />
      </div>

      <div className="flex gap-3 pt-4">
        <button
          type="submit"
          disabled={isSubmitting}
          className="px-6 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2 disabled:opacity-50 disabled:cursor-not-allowed"
        >
          {isSubmitting ? 'Saving...' : (initialData ? 'Update' : 'Create')}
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
