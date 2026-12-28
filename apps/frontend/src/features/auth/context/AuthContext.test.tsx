import { describe, it, expect, beforeEach, vi } from 'vitest'
import { renderHook, act } from '@testing-library/react'
import React from 'react'
import { AuthProvider } from './AuthContext'
import { useAuth } from '../hooks/useAuth'
import { ADMIN_EMAIL } from '../types/auth'

describe('AuthContext & Google Authentication Flow', () => {
  beforeEach(() => {
    localStorage.clear()
  })

  const wrapper: React.FC<{ children: React.ReactNode }> = ({ children }) => (
    <AuthProvider>{children}</AuthProvider>
  )

  it('initializes with null user and isAdmin as false by default', () => {
    const { result } = renderHook(() => useAuth(), { wrapper })
    expect(result.current.user).toBeNull()
    expect(result.current.isAdmin).toBe(false)
    expect(result.current.isAuthModalOpen).toBe(false)
    expect(result.current.isAdminModalOpen).toBe(false)
  })

  it('allows logging in as a verified visitor in demo mode', () => {
    const { result } = renderHook(() => useAuth(), { wrapper })

    act(() => {
      result.current.signInDemo(false)
    })

    expect(result.current.user).not.toBeNull()
    expect(result.current.user?.role).toBe('member')
    expect(result.current.isAdmin).toBe(false)
    expect(result.current.user?.email).not.toBe(ADMIN_EMAIL)
  })

  it('grants full Admin clearance when logging in as Kiệt (kietteve22102005@gmail.com)', () => {
    const { result } = renderHook(() => useAuth(), { wrapper })

    act(() => {
      result.current.signInDemo(true)
    })

    expect(result.current.user).not.toBeNull()
    expect(result.current.user?.email).toBe(ADMIN_EMAIL)
    expect(result.current.user?.role).toBe('admin')
    expect(result.current.isAdmin).toBe(true)
  })

  it('correctly logs out and clears active user session', async () => {
    const { result } = renderHook(() => useAuth(), { wrapper })

    act(() => {
      result.current.signInDemo(true)
    })
    expect(result.current.isAdmin).toBe(true)

    await act(async () => {
      await result.current.signOutUser()
    })

    expect(result.current.user).toBeNull()
    expect(result.current.isAdmin).toBe(false)
  })

  it('opens and closes auth modal and admin modal correctly with modes', () => {
    const { result } = renderHook(() => useAuth(), { wrapper })

    act(() => {
      result.current.openAuthModal('signup')
    })
    expect(result.current.isAuthModalOpen).toBe(true)
    expect(result.current.authModalMode).toBe('signup')

    act(() => {
      result.current.closeAuthModal()
    })
    expect(result.current.isAuthModalOpen).toBe(false)

    act(() => {
      result.current.openAuthModal('signin')
    })
    expect(result.current.isAuthModalOpen).toBe(true)
    expect(result.current.authModalMode).toBe('signin')

    act(() => {
      result.current.closeAuthModal()
    })

    act(() => {
      result.current.openAdminModal()
    })
    expect(result.current.isAdminModalOpen).toBe(true)

    act(() => {
      result.current.closeAdminModal()
    })
    expect(result.current.isAdminModalOpen).toBe(false)
  })

  it('rejects unverified email sign-in and prevents admin elevation', () => {
    const { result } = renderHook(() => useAuth(), { wrapper })

    act(() => {
      result.current.signInWithCustomGmail(ADMIN_EMAIL, 'Impersonated Admin')
    })
    expect(result.current.user).toBeNull()
    expect(result.current.error).toBeTruthy()
    expect(result.current.isAdmin).toBe(false)

    act(() => {
      result.current.signInWithCustomGmail('visitor.guest@gmail.com', 'Visitor Guest')
    })
    expect(result.current.user).toBeNull()
    expect(result.current.error).toBeTruthy()
    expect(result.current.isAdmin).toBe(false)
  })

  it('keeps Google sign-in unavailable when Firebase is not configured', async () => {
    const { result } = renderHook(() => useAuth(), { wrapper })

    act(() => {
      result.current.openAuthModal('signin')
    })

    await act(async () => {
      await result.current.signInWithGoogle()
    })

    expect(result.current.user).toBeNull()
    expect(result.current.isAuthModalOpen).toBe(true)
    expect(result.current.authModalMode).toBe('signin')
    expect(result.current.error).toContain('Google sign-in is not configured')
    expect(result.current.isLoading).toBe(false)
  })

  it('handles email registration and sign in with password', async () => {
    const { result } = renderHook(() => useAuth(), { wrapper })
    let registeredName = 'Test User'
    const fetchMock = vi.spyOn(globalThis, 'fetch').mockImplementation(async (input, init) => {
      const requestBody = JSON.parse(String(init?.body || '{}')) as { email?: string; password?: string; displayName?: string }
      const isLogin = String(input).endsWith('/api/auth/login')
      if (!isLogin && requestBody.displayName) registeredName = requestBody.displayName
      const rejected = isLogin && requestBody.password === 'wrongPassword'
      return {
        ok: !rejected,
        status: rejected ? 401 : 200,
        json: async () => rejected
          ? { success: false, error: 'Invalid credentials.' }
          : {
              success: true,
              data: {
                token: 'test-token',
                user: {
                  uid: 'test-user',
                  email: requestBody.email,
                  displayName: requestBody.displayName || registeredName,
                  role: 'user',
                  provider: 'password',
                },
              },
            },
      } as Response
    })

    let regSuccess = false
    await act(async () => {
      regSuccess = await result.current.registerWithEmail(
        'Nguyễn Thành Nam',
        'nam.nguyen@testcorp.com',
        'securePass123'
      )
    })

    expect(regSuccess).toBe(true)
    expect(result.current.user?.email).toBe('nam.nguyen@testcorp.com')
    expect(result.current.user?.displayName).toBe('Nguyễn Thành Nam')
    expect(result.current.user?.role).toBe('member')

    // Sign out
    await act(async () => {
      await result.current.signOutUser()
    })
    expect(result.current.user).toBeNull()

    // Sign back in with registered credentials
    let loginSuccess = false
    await act(async () => {
      loginSuccess = await result.current.signInWithEmail(
        'nam.nguyen@testcorp.com',
        'securePass123'
      )
    })

    expect(loginSuccess).toBe(true)
    expect(result.current.user?.email).toBe('nam.nguyen@testcorp.com')
    expect(result.current.user?.displayName).toBe('Nguyễn Thành Nam')

    // Sign in with wrong password fails
    await act(async () => {
      await result.current.signOutUser()
    })

    let wrongPassSuccess = false
    await act(async () => {
      wrongPassSuccess = await result.current.signInWithEmail(
        'nam.nguyen@testcorp.com',
        'wrongPassword'
      )
    })

    expect(wrongPassSuccess).toBe(false)
    expect(result.current.user).toBeNull()
    expect(result.current.error).toBeTruthy()
    fetchMock.mockRestore()
  })
})

