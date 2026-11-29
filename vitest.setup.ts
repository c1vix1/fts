import '@testing-library/jest-dom/vitest'
import { cleanup } from '@testing-library/react'
import { afterEach, vi } from 'vitest'

const TEST_USER = { id: 'test-user', username: 'tester', isAdmin: true }

vi.mock('@/lib/auth', () => ({
  getSession: async () => TEST_USER,
  requireUser: async () => TEST_USER,
  hashPassword: vi.fn().mockResolvedValue('hashed'),
  verifyPassword: vi.fn().mockResolvedValue(true),
  createSessionToken: vi.fn().mockResolvedValue('token'),
  verifySessionToken: async () => TEST_USER,
  setSessionCookie: vi.fn(),
  clearSessionCookie: vi.fn(),
  userCount: async () => 0,
}))

afterEach(() => {
  cleanup()
})