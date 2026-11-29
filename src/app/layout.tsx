import type { Metadata } from 'next'
import localFont from 'next/font/local'
import { Navigation } from '@/components/Navigation'
import './globals.css'

// Self-hosted Inter (latin + latin-ext) so builds and dev compiles never depend
// on fetching fonts.googleapis.com. The variable font covers weights 400-700.
const inter = localFont({
  src: [
    { path: './fonts/inter-latin.woff2', weight: '400 700', style: 'normal' },
    { path: './fonts/inter-latin-ext.woff2', weight: '400 700', style: 'normal' },
  ],
  display: 'swap',
  variable: '--font-inter',
  fallback: ['system-ui', 'Segoe UI', 'Helvetica Neue', 'Arial', 'sans-serif'],
})

export const metadata: Metadata = {
  title: 'Crates — Filament Tracking',
  description: 'Track your 3D printing filaments',
}

export default function RootLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <html lang="en" className={inter.variable}>
      <body className={`${inter.className} antialiased`}>
        <Navigation />
        <main>{children}</main>
      </body>
    </html>
  )
}
