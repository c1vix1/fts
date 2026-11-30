'use client'

import Link from 'next/link'
import { usePathname, useRouter } from 'next/navigation'
import { useEffect, useState } from 'react'

const navigation = [
  { name: 'Inventory', href: '/home' },
  { name: 'Record Usage', href: '/usage' },
  { name: 'Scan QR', href: '/scan' },
]

export function Navigation() {
  const pathname = usePathname()
  const router = useRouter()
  const [isOpen, setIsOpen] = useState(false)
  const [user, setUser] = useState<string | null>(null)
  const [isAdmin, setIsAdmin] = useState(false)

  useEffect(() => {
    setIsOpen(false)
  }, [pathname])

  useEffect(() => {
    let cancelled = false
    fetch('/api/auth/me')
      .then(res => (res.ok ? res.json() : null))
      .then(data => {
        if (cancelled) return
        if (data?.username) { setUser(data.username); setIsAdmin(Boolean(data.isAdmin)) }
        else { setUser(null); setIsAdmin(false) }
      })
      .catch(() => { if (!cancelled) { setUser(null); setIsAdmin(false) } })
    return () => { cancelled = true }
  }, [pathname])

  const handleLogout = async () => {
    await fetch('/api/auth/logout', { method: 'POST' })
    router.push('/')
    router.refresh()
  }

  return (
    <nav className="bg-white border-b border-gray-200 sticky top-0 z-40">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between h-16">
          <Link href="/home" className="flex items-center gap-2">
            <svg className="w-8 h-8 text-blue-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 16.5v2.25A2.25 2.25 0 005.25 21h13.5A2.25 2.25 0 0021 18.75V16.5m-13.5-9L12 3m0 0l8.25 9.75M12 3v13.5" />
            </svg>
            <span className="text-xl font-bold text-gray-900">Crates</span>
          </Link>

          <div className="hidden sm:flex items-center gap-2">
            {navigation.map(item => (
              <Link
                key={item.name}
                href={item.href}
                className={`px-3 py-2 rounded-lg text-sm font-medium transition-colors ${
                  pathname === item.href
                    ? 'bg-blue-50 text-blue-700'
                    : 'text-gray-500 hover:text-gray-700 hover:bg-gray-50'
                }`}
              >
                {item.name}
              </Link>
            ))}
            {isAdmin && (
              <Link
                href="/admin/users"
                className={`px-3 py-2 rounded-lg text-sm font-medium transition-colors ${
                  pathname === '/admin/users'
                    ? 'bg-blue-50 text-blue-700'
                    : 'text-gray-500 hover:text-gray-700 hover:bg-gray-50'
                }`}
              >
                Users
              </Link>
            )}
            {user && (
              <button
                type="button"
                onClick={handleLogout}
                className="px-3 py-2 rounded-lg text-sm font-medium text-gray-500 hover:text-gray-700 hover:bg-gray-50 transition-colors"
              >
                Sign out
              </button>
            )}
          </div>

          <button
            type="button"
            onClick={() => setIsOpen(open => !open)}
            aria-expanded={isOpen}
            aria-controls="mobile-navigation"
            aria-label={isOpen ? 'Close navigation menu' : 'Open navigation menu'}
            className="sm:hidden -mr-2 p-2 rounded-lg text-gray-600 hover:bg-gray-100 hover:text-gray-900"
          >
            {isOpen ? (
              <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
              </svg>
            ) : (
              <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16M4 18h16" />
              </svg>
            )}
          </button>
        </div>
      </div>

      {isOpen && (
        <div id="mobile-navigation" className="sm:hidden border-t border-gray-200 px-4 py-2 space-y-1">
          {navigation.map(item => (
            <Link
              key={item.name}
              href={item.href}
              className={`block px-3 py-3 rounded-lg text-base font-medium transition-colors ${
                pathname === item.href
                  ? 'bg-blue-50 text-blue-700'
                  : 'text-gray-600 hover:text-gray-900 hover:bg-gray-50'
              }`}
            >
              {item.name}
            </Link>
          ))}
          {isAdmin && (
            <Link
              href="/admin/users"
              className={`block px-3 py-3 rounded-lg text-base font-medium transition-colors ${
                pathname === '/admin/users'
                  ? 'bg-blue-50 text-blue-700'
                  : 'text-gray-600 hover:text-gray-900 hover:bg-gray-50'
              }`}
            >
              Users
            </Link>
          )}
          {user && (
            <button
              type="button"
              onClick={handleLogout}
              className="block w-full text-left px-3 py-3 rounded-lg text-base font-medium text-gray-600 hover:text-gray-900 hover:bg-gray-50"
            >
              Sign out
            </button>
          )}
        </div>
      )}
    </nav>
  )
}
