'use client'

import { Usage } from '@/lib/types'
import { formatDistanceToNow, format } from 'date-fns'
import { resolveColorHex } from '@/lib/filament-options'

interface UsageHistoryProps {
  usages: Usage[]
  onDelete: (id: string) => void
}

export function UsageHistory({ usages, onDelete }: UsageHistoryProps) {
  if (usages.length === 0) {
    return (
      <div className="text-center py-12 bg-white rounded-xl border border-gray-200">
        <svg className="mx-auto h-12 w-12 text-gray-300" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2m-6 9l2 2 4-4" />
        </svg>
        <h3 className="mt-4 text-lg font-medium text-gray-900">No usage records yet</h3>
        <p className="mt-2 text-gray-500">Record your first filament usage to see it here.</p>
      </div>
    )
  }

  return (
    <div className="space-y-3">
      {usages.map(usage => (
        <div
          key={usage.id}
          className="bg-white rounded-xl shadow-sm border border-gray-200 p-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3"
        >
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-3 flex-wrap">
              {usage.filament && (
                <>
                  <div
                    className="w-8 h-8 rounded border border-gray-300 flex-shrink-0"
                    style={{ backgroundColor: resolveColorHex(usage.filament.color, usage.filament.colorHex) || usage.filament.color }}
                    title={usage.filament.color}
                  ></div>
                  <div>
                    <p className="font-medium text-gray-900">{usage.filament.name}</p>
                    <p className="text-sm text-gray-500">{usage.filament.brand} · {usage.filament.material} · {usage.filament.color}</p>
                  </div>
                </>
              )}
              <span className="px-2 py-1 bg-blue-100 text-blue-700 text-sm font-medium rounded-lg">
                {usage.amount.toFixed(1)}g used
              </span>
            </div>

            <div className="mt-2 flex flex-wrap gap-3 text-sm text-gray-500">
              {usage.project && (
                <span className="px-2 py-0.5 bg-gray-100 rounded">{usage.project}</span>
              )}
              <span className="px-2 py-0.5 bg-gray-100 rounded">
                {format(new Date(usage.usedAt), 'MMM d, yyyy h:mm a')}
              </span>
              <span className="px-2 py-0.5 bg-gray-100 rounded">
                {formatDistanceToNow(new Date(usage.usedAt), { addSuffix: true })}
              </span>
            </div>

            {usage.notes && (
              <p className="mt-2 text-sm text-gray-600 bg-gray-50 p-2 rounded">{usage.notes}</p>
            )}
          </div>

          <button
            onClick={() => onDelete(usage.id)}
            className="text-gray-400 hover:text-red-600 hover:bg-red-50 p-2 rounded-lg transition-colors flex-shrink-0"
            aria-label="Delete usage record"
          >
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
            </svg>
          </button>
        </div>
      ))}
    </div>
  )
}