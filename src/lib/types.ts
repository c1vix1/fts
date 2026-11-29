export interface FilamentUsageSummary {
  id: string
  amount: number
  usedAt: string
}

export interface Filament {
  id: string
  name: string
  brand: string
  material: string
  color: string
  colorHex: string | null
  diameter: number
  weight: number
  remaining: number
  price: number | null
  purchaseDate: string | null
  notes: string | null
  tagId: string | null
  location: string
  locationDetail: string | null
  createdAt: string
  updatedAt: string
  /** Present on inventory list responses: most recent usage only. */
  usages?: FilamentUsageSummary[]
}

export interface FilamentFormData {
  name: string
  brand: string
  material: string
  color: string
  colorHex?: string
  diameter: number
  weight: number
  remaining: number
  price?: number
  purchaseDate?: string
  notes?: string
  tagId?: string
  location?: string
  locationDetail?: string
}

export interface Usage {
  id: string
  filamentId: string
  filament?: Filament
  amount: number
  project: string | null
  notes: string | null
  usedAt: string
  createdAt: string
}

export interface UsageFormData {
  filamentId: string
  amount: number
  project?: string
  notes?: string
  usedAt?: string
}
