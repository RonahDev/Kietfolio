import React, { useState, useEffect, useCallback, useMemo } from 'react'
import {
  auth,
  googleProvider,
  signInWithPopup,
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  updateProfile,
  firebaseSignOut,
  onAuthStateChanged,
  isFirebaseConfigured,
  type User,
} from '@/services/firebase'
import { ADMIN_EMAIL, type AuthUser, type UserRecord, type UserRole, type AuthProviderType } from '../types/auth'
import { SITE_CONFIG } from '@/config/site'
import { AuthContext, type AuthModalMode } from './authTypes'

const SESSION_STORAGE_KEY = SITE_CONFIG.storageKeys.session
const USERS_DB_KEY = SITE_CONFIG.storageKeys.usersDb
const JWT_TOKEN_KEY = SITE_CONFIG.storageKeys.jwtToken

const mapFirebaseUser = (firebaseUser: User): AuthUser => {
  return {
    uid: firebaseUser.uid,
    email: firebaseUser.email,
    displayName: firebaseUser.displayName || 'Google User',
    photoURL: firebaseUser.photoURL,
    role: 'member',
    provider: 'google',
    lastLoginAt: new Date().toISOString(),
  }
}

function triggerCelebratoryWhale() {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(
      new CustomEvent('kietfolio:summon-whale', { detail: { force: true } })
    )
  }
}

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<AuthUser | null>(null)

  const [isLoading, setIsLoading] = useState<boolean>(false)
  const [error, setError] = useState<string | null>(null)
  const [isAuthModalOpen, setIsAuthModalOpen] = useState<boolean>(false)
  const [authModalMode, setAuthModalMode] = useState<AuthModalMode>('signin')
  const [isAdminModalOpen, setIsAdminModalOpen] = useState<boolean>(false)
  const [isVipModalOpen, setIsVipModalOpen] = useState<boolean>(false)

  const isFirebaseReady = useMemo(() => isFirebaseConfigured(), [])

  useEffect(() => {
    // 1. Verify and restore session from backend API if JWT token is stored
    const jwtToken = localStorage.getItem(JWT_TOKEN_KEY)
    if (jwtToken) {
      fetch('/api/auth/me', {
        headers: { Authorization: `Bearer ${jwtToken}` },
      })
        .then((res) => res.json())
        .then((resData) => {
          if (resData?.success && resData?.data?.user) {
            const apiUser = resData.data.user
            const mappedUser: AuthUser = {
              uid: apiUser.uid,
              email: apiUser.email,
              displayName: apiUser.displayName || apiUser.email?.split('@')[0] || 'User',
              photoURL: apiUser.photoURL || null,
              role: apiUser.role === 'admin' ? 'admin' : 'member',
              provider: apiUser.provider === 'google' ? 'google' : 'email',
              lastLoginAt: new Date().toISOString(),
            }
            setUser(mappedUser)
            localStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify(mappedUser))
          } else {
            localStorage.removeItem(JWT_TOKEN_KEY)
          }
        })
        .catch(() => {
          // Backend offline; keep existing local session
        })
    }

    if (!auth || !isFirebaseReady) return

    const unsubscribe = onAuthStateChanged(auth, (firebaseUser) => {
      if (firebaseUser) {
        setUser(mapFirebaseUser(firebaseUser))
      } else setUser(null)
      setIsLoading(false)
    })

    return () => unsubscribe()
  }, [isFirebaseReady])

  // 1. Register with Name, Email & Password (PostgreSQL DB + Bcrypt)
  const registerWithEmail = useCallback(
    async (name: string, email: string, password: string): Promise<boolean> => {
      setError(null)
      setIsLoading(true)

      const trimmedEmail = email.trim().toLowerCase()
      const trimmedName = name.trim()

      if (!trimmedEmail || !trimmedEmail.includes('@')) {
        setError('Vui lòng nhập địa chỉ email hợp lệ.')
        setIsLoading(false)
        return false
      }

      if (password.length < 6) {
        setError('Mật khẩu bảo mật phải có ít nhất 6 ký tự.')
        setIsLoading(false)
        return false
      }

      // Try Backend REST API (PostgreSQL + Bcrypt + JWT)
      try {
        const response = await fetch('/api/auth/register', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            email: trimmedEmail,
            password,
            displayName: trimmedName,
          }),
        })

        const resData = await response.json().catch(() => null)
        if (response.ok && resData?.success && resData?.data) {
          const { user: apiUser, token } = resData.data
          localStorage.setItem(JWT_TOKEN_KEY, token)
          const authUser: AuthUser = {
            uid: apiUser.uid,
            email: apiUser.email,
            displayName: apiUser.displayName || trimmedName,
            photoURL: apiUser.photoURL || null,
            role: apiUser.role === 'admin' ? 'admin' : 'member',
            provider: 'email',
            lastLoginAt: new Date().toISOString(),
          }

          setUser(authUser)
          localStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify(authUser))
          setIsAuthModalOpen(false)
          setIsLoading(false)
          triggerCelebratoryWhale()
          return true
        } else if (!response.ok && resData?.error) {
          // If the backend specifically returned a duplicate error
          if (typeof resData.error === 'string' && resData.error.includes('đã được đăng ký')) {
            setError(resData.error)
            setIsLoading(false)
            return false
          }
        }
      } catch {
        // Backend service is offline/unreachable; proceed to fallback
      }

      // Try Firebase if configured
      if (auth && isFirebaseReady) {
        try {
          const userCredential = await createUserWithEmailAndPassword(auth, trimmedEmail, password)
          if (trimmedName) {
            await updateProfile(userCredential.user, { displayName: trimmedName })
          }
          const newUser = mapFirebaseUser(userCredential.user)
          setUser(newUser)
          localStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify(newUser))
          setIsAuthModalOpen(false)
          setIsLoading(false)
          triggerCelebratoryWhale()
          return true
        } catch {
          // Firebase unavailable or offline, seamlessly fallback to local database
        }
      }

      setError('Unable to create account. Please try again later.')
      setIsLoading(false)
      return false
    },
    [isFirebaseReady]
  )

  // 2. Sign In with Email & Password (PostgreSQL DB + Bcrypt)
  const signInWithEmail = useCallback(
    async (email: string, password: string): Promise<boolean> => {
      setError(null)
      setIsLoading(true)

      const trimmedEmail = email.trim().toLowerCase()

      if (!trimmedEmail || !trimmedEmail.includes('@')) {
        setError('Vui lòng nhập địa chỉ email hợp lệ.')
        setIsLoading(false)
        return false
      }

      // Try Backend REST API (PostgreSQL + Bcrypt + JWT)
      try {
        const response = await fetch('/api/auth/login', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            email: trimmedEmail,
            password,
          }),
        })

        const resData = await response.json().catch(() => null)
        if (response.ok && resData?.success && resData?.data) {
          const { user: apiUser, token } = resData.data
          localStorage.setItem(JWT_TOKEN_KEY, token)
          const authUser: AuthUser = {
            uid: apiUser.uid,
            email: apiUser.email,
            displayName: apiUser.displayName || trimmedEmail.split('@')[0],
            photoURL: apiUser.photoURL || null,
            role: apiUser.role === 'admin' ? 'admin' : 'member',
            provider: 'email',
            lastLoginAt: new Date().toISOString(),
          }
          setUser(authUser)
          localStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify(authUser))
          setIsAuthModalOpen(false)
          setIsLoading(false)
          triggerCelebratoryWhale()
          return true
        } else if (!response.ok && resData?.error) {
          setError(resData.error)
          setIsLoading(false)
          return false
        }
      } catch {
        // Backend service is offline/unreachable; proceed to fallback
      }

      // Try Firebase if configured
      if (auth && isFirebaseReady) {
        try {
          const userCredential = await signInWithEmailAndPassword(auth, trimmedEmail, password)
          const loggedInUser = mapFirebaseUser(userCredential.user)
          setUser(loggedInUser)
          localStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify(loggedInUser))
          setIsAuthModalOpen(false)
          setIsLoading(false)
          triggerCelebratoryWhale()
          return true
        } catch {
          // Firebase unavailable or offline, seamlessly fallback to local database
        }
      }

      setError('Unable to authenticate. Please try again later.')
      setIsLoading(false)
      return false
    },
    [isFirebaseReady]
  )

  // 3. 1-Click Demo Sign In (strictly for test / local demo)
  const signInDemo = useCallback((asAdmin: boolean | 'admin' | 'vip' | 'member' = false) => {
    if (!import.meta.env.DEV) return
    setError(null)
    const isAdminTarget = asAdmin === true || asAdmin === 'admin'
    const isVipTarget = asAdmin === 'vip'

    const demoUser: AuthUser = isAdminTarget
      ? {
          uid: 'demo_admin_kiet_uid',
          email: ADMIN_EMAIL,
          displayName: 'Mai Anh Kiệt (Hub Admin)',
          photoURL: 'https://api.dicebear.com/7.x/bottts/svg?seed=Kietteve',
          role: 'admin',
          provider: 'demo',
          lastLoginAt: new Date().toISOString(),
        }
      : isVipTarget
      ? {
          uid: 'demo_vip_partner_uid',
          email: 'vip.partner@kietfolio.com',
          displayName: 'Đối Tác Doanh Nghiệp VIP',
          photoURL: 'https://api.dicebear.com/7.x/bottts/svg?seed=VipPartner',
          role: 'vip',
          provider: 'demo',
          lastLoginAt: new Date().toISOString(),
        }
      : {
          uid: 'demo_visitor_recruiter_uid',
          email: 'partner.recruiter@example.com',
          displayName: 'Khách Tham Quan (Member)',
          photoURL: 'https://api.dicebear.com/7.x/bottts/svg?seed=GuestVisitor',
          role: 'member',
          provider: 'demo',
          lastLoginAt: new Date().toISOString(),
        }

    setUser(demoUser)
    localStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify(demoUser))
    setIsAuthModalOpen(false)
    triggerCelebratoryWhale()
  }, [])

  // 4. Sign In with Google (Verified Google OAuth & Personal Gmail)
  const signInWithGoogle = useCallback(async () => {
      setError(null)
      setIsLoading(true)

      if (!auth || !googleProvider || !isFirebaseReady) {
        setError('Google sign-in is not configured for this environment. Use email and password or contact support.')
        setIsLoading(false)
        return
      }

      try {
        const result = await signInWithPopup(auth, googleProvider)
        const idToken = await result.user.getIdToken()
        const response = await fetch('/api/auth/google', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ uid: result.user.uid, email: result.user.email, displayName: result.user.displayName, photoURL: result.user.photoURL, idToken }),
        })
        const resultData = await response.json()
        if (!response.ok || !resultData?.success || !resultData?.data?.token) throw new Error('Google account verification failed')
        localStorage.setItem(JWT_TOKEN_KEY, resultData.data.token)
        const mapped: AuthUser = { ...mapFirebaseUser(result.user), role: resultData.data.user.role === 'admin' ? 'admin' : 'member' }
        setUser(mapped)
        localStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify(mapped))

        setIsAuthModalOpen(false)
        setIsLoading(false)
        triggerCelebratoryWhale()
      } catch (err: unknown) {
        const errCode = (err as { code?: string })?.code || ''
        const rawMsg = err instanceof Error ? err.message : ''

        if (errCode === 'auth/popup-closed-by-user' || rawMsg.includes('popup-closed-by-user')) {
          setError(null)
          setIsLoading(false)
          return
        }

        const message = errCode === 'auth/unauthorized-domain'
          ? 'This production domain is not authorized for Google sign-in.'
          : errCode === 'auth/popup-blocked'
            ? 'The Google sign-in popup was blocked. Allow popups and try again.'
            : errCode === 'auth/network-request-failed'
              ? 'Google sign-in could not reach the authentication service. Check your connection and try again.'
              : 'Google sign-in failed. Please try again or use email and password.'
        setError(message)
        setIsLoading(false)
      }
    }, [isFirebaseReady])

  // 5. Direct Custom Gmail Sign In (Safe fallback: never grants Admin)
  const signInWithCustomGmail = useCallback((email: string) => {
    void email
    setError('Use verified Google OAuth to sign in.')
  }, [])

  // 6. Sign Out User
  const signOutUser = useCallback(async () => {
    setError(null)
    setIsLoading(true)
    try {
      if (auth && user?.provider === 'google') {
        await firebaseSignOut(auth)
      }
    } catch (err: unknown) {
      console.warn('Firebase signout warning:', err)
    } finally {
      localStorage.removeItem(SESSION_STORAGE_KEY)
      localStorage.removeItem(JWT_TOKEN_KEY)
      setUser(null)
      setIsAdminModalOpen(false)
      setIsVipModalOpen(false)
      setIsLoading(false)
    }
  }, [user])

  const isAdmin = useMemo(() => {
    return user?.role === 'admin'
  }, [user])

  const isVip = useMemo(() => {
    if (!user) return false
    if (isAdmin) return true
    if (user.role === 'vip') {
      if (user.vipExpiresAt) {
        const expiry = new Date(user.vipExpiresAt).getTime()
        // oxlint-disable-next-line react/purity
        if (expiry < Date.now()) return false
      }
      return true
    }
    return false
  }, [user, isAdmin])

  const isMember = useMemo(() => {
    return Boolean(user)
  }, [user])

  const openAuthModal = useCallback((mode: AuthModalMode = 'signin') => {
    setAuthModalMode(mode)
    setIsAuthModalOpen(true)
    setError(null)
  }, [])

  const closeAuthModal = useCallback(() => {
    setIsAuthModalOpen(false)
    setError(null)
  }, [])

  const openAdminModal = useCallback(() => {
    setIsAdminModalOpen(true)
    if (!isAdmin) {
      setError('Yêu cầu quyền Quản trị viên: Chỉ tài khoản Admin được phân quyền mới có thể truy cập khu vực này!')
    }
  }, [isAdmin])

  const closeAdminModal = useCallback(() => setIsAdminModalOpen(false), [])

  const openVipModal = useCallback(() => {
    setError(null)
    setIsVipModalOpen(true)
  }, [])

  const closeVipModal = useCallback(() => {
    setIsVipModalOpen(false)
    setError(null)
  }, [])

  // Global listener for automatic VIP activation via VNPay return / external webhook
  useEffect(() => {
    const handleVipUpgraded = (e: Event) => {
      const detail = (e as CustomEvent).detail
      if (detail?.user) {
        const u = detail.user
        const freshUser: AuthUser = {
          uid: u.uid || u.id,
          email: u.email || null,
          displayName: u.displayName || u.display_name || null,
          photoURL: u.photoURL || u.photo_url || null,
          role: (u.role === 'admin' || u.role === 'super_admin' ? 'admin' : u.role === 'vip' ? 'vip' : 'member') as UserRole,
          vipExpiresAt: u.vipExpiresAt || u.vip_expires_at || null,
          provider: (u.provider === 'google' ? 'google' : u.provider === 'demo' ? 'demo' : 'email') as AuthProviderType,
          lastLoginAt: u.lastLoginAt || new Date().toISOString(),
        }
        setUser(freshUser)
        localStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify(freshUser))
      } else if (user) {
        const freshUser: AuthUser = {
          ...user,
          role: user.role === 'admin' ? 'admin' : 'vip',
        }
        setUser(freshUser)
        localStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify(freshUser))
      }
      if (detail?.token) {
        localStorage.setItem(JWT_TOKEN_KEY, detail.token)
      }
      triggerCelebratoryWhale()
    }

    window.addEventListener('kietfolio:vip-upgraded', handleVipUpgraded)
    window.addEventListener('kietfolio:user-session-updated', handleVipUpgraded)

    return () => {
      window.removeEventListener('kietfolio:vip-upgraded', handleVipUpgraded)
      window.removeEventListener('kietfolio:user-session-updated', handleVipUpgraded)
    }
  }, [user])

  const upgradeToVip = useCallback(async (plan: string = 'lifetime'): Promise<boolean> => {
    void plan
    if (!user) openAuthModal('signin')
    else setError('VIP access is granted only after the server confirms payment.')
    return false
  }, [user, openAuthModal])

  const updateUserRoleByAdmin = useCallback(
    async (targetUid: string, newRole: UserRole): Promise<boolean> => {
      if (!isAdmin) {
        setError('Chỉ Quản trị viên (Admin) mới có thẩm quyền phân quyền người dùng!')
        return false
      }

      try {
        const existingRaw = localStorage.getItem(USERS_DB_KEY)
        const userList: UserRecord[] = existingRaw ? JSON.parse(existingRaw) : []
        const index = userList.findIndex((u) => u.uid === targetUid)
        if (index !== -1) {
          userList[index].role = newRole
          localStorage.setItem(USERS_DB_KEY, JSON.stringify(userList))
        }

        if (user && user.uid === targetUid) {
          const updatedSession: AuthUser = { ...user, role: newRole }
          setUser(updatedSession)
          localStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify(updatedSession))
        }
        return true
      } catch {
        return false
      }
    },
    [isAdmin, user]
  )

  const clearError = useCallback(() => setError(null), [])

  const contextValue = useMemo(
    () => ({
      user,
      isAdmin,
      isVip,
      isMember,
      isLoading,
      error,
      isFirebaseReady,
      isAuthModalOpen,
      authModalMode,
      isAdminModalOpen,
      isVipModalOpen,
      openAuthModal,
      closeAuthModal,
      openAdminModal,
      closeAdminModal,
      openVipModal,
      closeVipModal,
      upgradeToVip,
      updateUserRoleByAdmin,
      registerWithEmail,
      signInWithEmail,
      signInWithGoogle,
      signInWithCustomGmail,
      signInDemo,
      signOutUser,
      clearError,
    }),
    [
      user,
      isAdmin,
      isVip,
      isMember,
      isLoading,
      error,
      isFirebaseReady,
      isAuthModalOpen,
      authModalMode,
      isAdminModalOpen,
      isVipModalOpen,
      openAuthModal,
      closeAuthModal,
      openAdminModal,
      closeAdminModal,
      openVipModal,
      closeVipModal,
      upgradeToVip,
      updateUserRoleByAdmin,
      registerWithEmail,
      signInWithEmail,
      signInWithGoogle,
      signInWithCustomGmail,
      signInDemo,
      signOutUser,
      clearError,
    ]
  )

  return <AuthContext.Provider value={contextValue}>{children}</AuthContext.Provider>
}
