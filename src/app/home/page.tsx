import { FilamentList } from '@/components/FilamentList'

export default function HomePage() {
  return (
    <main className="min-h-screen bg-gray-50">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <FilamentList />
      </div>
    </main>
  )
}
