'use client'

import { useState } from 'react'
import { Filament } from '@/lib/types'
import { formatDistanceToNow } from 'date-fns'
import { FilamentQrModal } from './FilamentQrModal'
import { getLocationOption, isLowStock, resolveColorHex } from '@/lib/filament-options'

interface FilamentCardProps {
  filament: Filament
  onEdit: (filament: Filament) => void
  onDelete: (id: string) => void
  onSaveTagId?: (filamentId: string, tagId: string) => Promise<void>
}

export function FilamentCard({ filament, onEdit, onDelete, onSaveTagId }: FilamentCardProps) {
  const [showQr, setShowQr] = useState(false)
  const percentage = filament.weight > 0 ? Math.round((filament.remaining / filament.weight) * 100) : 0
  const isLow = isLowStock(filament)
  const location = getLocationOption(filament.location)
  const isUsed = location.value === 'Used'
  const swatchHex = resolveColorHex(filament.color, filament.colorHex)
  const lastUsage = filament.usages?.[0]

  return (
    <div className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden hover:shadow-md transition-shadow">
      <div className="p-4 sm:p-5">
        <div className="flex items-start justify-between gap-2 mb-3">
          <div className="min-w-0">
            <h3 className="text-lg font-semibold text-gray-900 truncate">{filament.name}</h3>
            <p className="text-sm text-gray-500 truncate">{filament.brand} • {filament.material}</p>
          </div>
          <div className="flex items-center gap-1 sm:gap-2 flex-shrink-0">
            <span
              className={`px-2 py-1 text-xs font-medium rounded-full whitespace-nowrap ${
                isUsed
                  ? 'bg-gray-100 text-gray-600'
                  : isLow
                    ? 'bg-red-100 text-red-700'
                    : 'bg-green-100 text-green-700'
              }`}
            >
              {isUsed ? 'Used' : `${percentage}% left`}
            </span>
            <div className="flex gap-0.5 sm:gap-1">
              <button
                onClick={() => setShowQr(true)}
                className="p-2 text-gray-500 hover:text-blue-600 hover:bg-blue-50 rounded-lg transition-colors"
                aria-label="Show OpenTag3D QR code"
                title="OpenTag3D QR Code"
              >
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4h6v6H4V4zm10 0h6v6h-6V4zM4 14h6v6H4v-6zm10 3h3m3 0h-3m0 0v3m0-6v3" />
                </svg>
              </button>
              <button
                onClick={() => onEdit(filament)}
                className="p-2 text-gray-500 hover:text-gray-700 hover:bg-gray-100 rounded-lg transition-colors"
                aria-label="Edit filament"
              >
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
                </svg>
              </button>
              <button
                onClick={() => onDelete(filament.id)}
                className="p-2 text-gray-500 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors"
                aria-label="Delete filament"
              >
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                </svg>
              </button>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3 mb-3">
          <div>
            <span className="text-xs text-gray-400">Color</span>
            <div className="flex items-center gap-2 mt-1 min-w-0">
              <div
                className="w-6 h-6 flex-shrink-0 rounded border border-gray-300"
                style={swatchHex ? { backgroundColor: swatchHex } : undefined}
                title={swatchHex || filament.color}
              ></div>
              <span className="text-sm font-medium text-gray-900 truncate">{filament.color}</span>
            </div>
          </div>
          <div>
            <span className="text-xs text-gray-400">Diameter</span>
            <p className="text-sm font-medium text-gray-900">{filament.diameter} mm</p>
          </div>
        </div>

        <div className="mb-3 flex flex-wrap items-center gap-2">
          <span className={`px-2 py-0.5 text-xs font-medium rounded ${location.badgeClass}`}>
            {location.shortLabel}
          </span>
          {filament.locationDetail && (
            <span className="text-xs text-gray-600 truncate">{filament.locationDetail}</span>
          )}
        </div>

        <div className="mb-4">
          <div className="flex justify-between text-xs mb-1">
            <span className="text-gray-500">Remaining</span>
            <span className="font-medium text-gray-900">{filament.remaining.toFixed(0)}g / {filament.weight.toFixed(0)}g</span>
          </div>
          <div className="w-full bg-gray-200 rounded-full h-2">
            <div
              className={`h-2 rounded-full transition-all ${
                isUsed ? 'bg-gray-400' : isLow ? 'bg-red-500' : 'bg-blue-500'
              }`}
              style={{ width: `${Math.min(100, Math.max(0, percentage))}%` }}
            ></div>
          </div>
        </div>

        <div className="flex flex-wrap gap-2 text-xs text-gray-500">
          {filament.price && (
            <span className="px-2 py-0.5 bg-gray-100 rounded">
              ${filament.price.toFixed(2)}
            </span>
          )}
          {filament.purchaseDate && (
            <span className="px-2 py-0.5 bg-gray-100 rounded">
              Bought {formatDistanceToNow(new Date(filament.purchaseDate), { addSuffix: true })}
            </span>
          )}
          {lastUsage && (
            <span className="px-2 py-0.5 bg-blue-50 text-blue-700 rounded">
              Last used {formatDistanceToNow(new Date(lastUsage.usedAt), { addSuffix: true })}
              {lastUsage.amount ? ` · ${lastUsage.amount.toFixed(0)}g` : ''}
            </span>
          )}
          {filament.tagId && (
            <span className="px-2 py-0.5 bg-blue-50 text-blue-700 rounded font-mono truncate max-w-full">
              Tag: {filament.tagId}
            </span>
          )}
        </div>

        {filament.notes && (
          <p className="mt-3 text-sm text-gray-600 bg-gray-50 p-3 rounded-lg line-clamp-3">{filament.notes}</p>
        )}
      </div>

      {showQr && (
        <FilamentQrModal filament={filament} onClose={() => setShowQr(false)} onSaveTagId={onSaveTagId} />
      )}
    </div>
  )
}
