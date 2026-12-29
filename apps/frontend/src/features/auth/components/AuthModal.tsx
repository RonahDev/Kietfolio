import React, { useState } from 'react'
import { useAuth } from '../hooks/useAuth'
import { useLanguage } from '@/hooks'
import { GoogleIcon } from '@/components/ui'
import { ADMIN_EMAIL } from '../types/auth'
import {
  X,
  Lock,
  Mail,
  User,
  Eye,
  EyeOff,
  AlertCircle,
  HelpCircle,
  ArrowRight,
  ChevronDown,
  ChevronUp,
  LogIn,
  UserPlus,
} from 'lucide-react'

export const AuthModal: React.FC = () => {
  const {
    isAuthModalOpen,
    authModalMode,
    closeAuthModal,
    registerWithEmail,
    signInWithEmail,
    signInWithGoogle,
    signInDemo,
    isLoading,
    error: authError,
    clearError,
    isFirebaseReady,
  } = useAuth()
  const { language } = useLanguage()

  const [userTab, setUserTab] = useState<'signin' | 'signup' | 'gmail' | null>(null)
  const [prevModalKey, setPrevModalKey] = useState<string | null>(null)
  const [localError, setLocalError] = useState<string | null>(null)

  // Synchronize modal state without cascading effect re-renders
  const currentKey = `${isAuthModalOpen}-${authModalMode}`
  if (prevModalKey !== currentKey) {
    setPrevModalKey(currentKey)
    setUserTab(null)
    setLocalError(null)
  }

  const activeTab: 'signin' | 'signup' | 'gmail' =
    userTab ?? (authModalMode === 'signup' ? 'signup' : authModalMode === 'gmail' ? 'gmail' : 'signin')

  // Sign In form fields
  const [signInEmail, setSignInEmail] = useState('')
  const [signInPassword, setSignInPassword] = useState('')
  const [showSignInPassword, setShowSignInPassword] = useState(false)

  // Sign Up form fields
  const [signUpName, setSignUpName] = useState('')
  const [signUpEmail, setSignUpEmail] = useState('')
  const [signUpPassword, setSignUpPassword] = useState('')
  const [signUpConfirmPassword, setSignUpConfirmPassword] = useState('')
  const [showSignUpPassword, setShowSignUpPassword] = useState(false)

  // Firebase setup guide
  const [showFirebaseGuide, setShowFirebaseGuide] = useState(false)

  if (!isAuthModalOpen) return null

  const handleTabChange = (tab: 'signin' | 'signup' | 'gmail') => {
    setUserTab(tab)
    setLocalError(null)
    clearError()
  }

  const handleGoogleClick = async () => {
    setLocalError(null)
    clearError()
    if (!isFirebaseReady) {
      setUserTab('gmail')
      return
    }
    await signInWithGoogle()
  }

  const handleSignInSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setLocalError(null)
    if (!signInEmail.trim() || !signInPassword) {
      setLocalError(
        language === 'vi'
          ? 'Vui lòng nhập đầy đủ email và mật khẩu.'
          : 'Please enter both email and password.'
      )
      return
    }
    const success = await signInWithEmail(signInEmail.trim(), signInPassword)
    if (success) {
      setSignInEmail('')
      setSignInPassword('')
    }
  }

  const handleSignUpSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setLocalError(null)

    if (!signUpName.trim()) {
      setLocalError(language === 'vi' ? 'Vui lòng nhập họ và tên của bạn.' : 'Please enter your full name.')
      return
    }

    if (!signUpEmail.trim() || !signUpEmail.includes('@')) {
      setLocalError(language === 'vi' ? 'Vui lòng nhập email hợp lệ.' : 'Please enter a valid email address.')
      return
    }

    if (signUpPassword.length < 6) {
      setLocalError(
        language === 'vi'
          ? 'Mật khẩu bảo mật phải có ít nhất 6 ký tự.'
          : 'Password must be at least 6 characters.'
      )
      return
    }

    if (signUpPassword !== signUpConfirmPassword) {
      setLocalError(
        language === 'vi'
          ? 'Mật khẩu xác nhận không khớp. Vui lòng kiểm tra lại!'
          : 'Passwords do not match. Please re-enter.'
      )
      return
    }

    const success = await registerWithEmail(signUpName.trim(), signUpEmail.trim(), signUpPassword)
    if (success) {
      setSignUpName('')
      setSignUpEmail('')
      setSignUpPassword('')
      setSignUpConfirmPassword('')
    }
  }

  const displayedError = localError || authError

  return (
    <div
      className="portfolio-auth-overlay fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-[#080d24]/85 backdrop-blur-md animate-in fade-in duration-200"
      role="dialog"
      aria-modal="true"
      aria-labelledby="auth-modal-title"
    >
      <div className="portfolio-auth-panel relative w-full max-w-lg max-h-[92vh] flex flex-col rounded-sm bg-[#101735] border border-[#303a68] shadow-[0_0_60px_rgba(139,92,255,0.2)] overflow-hidden">
        {/* Top lightning cyan accent bar */}
        <div className="absolute top-0 left-0 right-0 h-[2px] bg-gradient-to-r from-transparent via-[#8b5cff] to-transparent" />

        {/* Modal Header */}
        <div className="portfolio-auth-header flex items-center justify-between p-4 sm:p-5 border-b border-[#303a68] bg-[#0b102b]">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-sm bg-[#202954] border border-[#8b5cff]/40 flex items-center justify-center text-[#8b5cff] shadow-[0_0_10px_rgba(139,92,255,0.2)]">
              {activeTab === 'gmail' ? (
                <GoogleIcon className="w-4 h-4" />
              ) : activeTab === 'signin' ? (
                <LogIn className="w-4 h-4" />
              ) : (
                <UserPlus className="w-4 h-4" />
              )}
            </div>
            <div>
              <span className="text-[10px] font-mono text-[#8b5cff] tracking-widest block uppercase">
                AUTHENTICATION // {activeTab === 'gmail' ? 'GOOGLE_OAUTH' : activeTab === 'signin' ? 'MEMBER_SIGNIN' : 'MEMBER_SIGNUP'}
              </span>
              <h2 id="auth-modal-title" className="text-base sm:text-lg font-bold font-mono text-[#f8faff]">
                {activeTab === 'gmail'
                  ? language === 'vi'
                    ? 'Đăng Nhập Google / Gmail'
                    : 'Google / Gmail Sign In'
                  : activeTab === 'signin'
                  ? language === 'vi'
                    ? 'Đăng Nhập Tài Khoản'
                    : 'Sign In to Your Account'
                  : language === 'vi'
                  ? 'Đăng Ký Tài Khoản Mới'
                  : 'Create a New Account'}
              </h2>
            </div>
          </div>

          <button
            type="button"
            onClick={closeAuthModal}
            className="p-1.5 rounded-sm text-[#a7b1d1] hover:text-[#f8faff] hover:bg-[#202954] transition-colors cursor-pointer"
            aria-label="Close modal"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* 3 Standard Tabs: GOOGLE / GMAIL vs ĐĂNG NHẬP vs ĐĂNG KÝ */}
        <div className="flex items-center border-b border-[#303a68] bg-[#0b102b] text-xs font-mono">
          <button
            type="button"
            onClick={() => handleTabChange('gmail')}
            className={`flex-1 py-3 px-2 text-center transition-all cursor-pointer border-b-2 flex items-center justify-center gap-1.5 ${
              activeTab === 'gmail'
                ? 'border-[#8b5cff] text-[#8b5cff] bg-[#171f45] font-bold shadow-inner'
                : 'border-transparent text-[#a7b1d1] hover:text-[#f8faff] hover:bg-[#101735]'
            }`}
          >
            <GoogleIcon className="w-3.5 h-3.5" />
            <span className="truncate">GOOGLE / GMAIL</span>
          </button>

          <button
            type="button"
            onClick={() => handleTabChange('signin')}
            className={`flex-1 py-3 px-2 text-center transition-all cursor-pointer border-b-2 flex items-center justify-center gap-1.5 ${
              activeTab === 'signin'
                ? 'border-[#8b5cff] text-[#8b5cff] bg-[#171f45] font-bold shadow-inner'
                : 'border-transparent text-[#a7b1d1] hover:text-[#f8faff] hover:bg-[#101735]'
            }`}
          >
            <LogIn className="w-3.5 h-3.5" />
            <span>{language === 'vi' ? 'ĐĂNG NHẬP' : 'SIGN IN'}</span>
          </button>

          <button
            type="button"
            onClick={() => handleTabChange('signup')}
            className={`flex-1 py-3 px-2 text-center transition-all cursor-pointer border-b-2 flex items-center justify-center gap-1.5 ${
              activeTab === 'signup'
                ? 'border-[#8b5cff] text-[#8b5cff] bg-[#171f45] font-bold shadow-inner'
                : 'border-transparent text-[#a7b1d1] hover:text-[#f8faff] hover:bg-[#101735]'
            }`}
          >
            <UserPlus className="w-3.5 h-3.5" />
            <span>{language === 'vi' ? 'ĐĂNG KÝ' : 'SIGN UP'}</span>
          </button>
        </div>

        {/* Scrollable Form Body */}
        <div className="p-4 sm:p-6 space-y-5 overflow-y-auto flex-1 font-['Be_Vietnam_Pro',sans-serif]">
          {/* Display Alert on Error */}
          {displayedError && (
            <div className="p-3.5 rounded-sm bg-red-950/50 border border-red-500/50 flex items-start gap-2.5 text-xs text-red-200 animate-in fade-in">
              <AlertCircle className="w-4 h-4 text-red-400 shrink-0 mt-0.5" />
              <div className="flex-1 leading-relaxed">{displayedError}</div>
            </div>
          )}

          {/* TAB 1: GOOGLE / GMAIL CÁ NHÂN */}
          {activeTab === 'gmail' && (
            <div className="space-y-4 font-mono text-xs animate-in fade-in">
              <div className="p-3 rounded-sm bg-[#101735] border border-[#303a68] flex items-start gap-3">
                <GoogleIcon className="w-5 h-5 shrink-0 mt-0.5" />
                <div className="space-y-1 text-[#dbe4ff] leading-relaxed text-[11px]">
                  <p className="font-bold text-[#f8faff]">
                    {language === 'vi'
                      ? 'Xác thực bằng tài khoản Google'
                      : 'Verify with your Google account'}
                  </p>
                  <p className="text-[#a7b1d1]">
                    {language === 'vi'
                      ? 'Google sẽ xác minh danh tính trước khi tạo phiên đăng nhập. Chỉ nhập địa chỉ Gmail không thể xác thực tài khoản.'
                      : 'Google verifies your identity before a session is created. Entering a Gmail address alone cannot authenticate an account.'}
                  </p>
                </div>
              </div>

              <button
                type="button"
                disabled={isLoading || !isFirebaseReady}
                onClick={() => void signInWithGoogle()}
                className="w-full flex items-center justify-center gap-3 px-4 py-3 rounded-sm bg-white hover:bg-slate-100 text-[#080d24] font-mono font-bold text-xs uppercase tracking-wider transition-all shadow-[0_0_20px_rgba(255,255,255,0.2)] cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed hover:scale-[1.01] active:scale-[0.99]"
              >
                <GoogleIcon className="w-4 h-4 shrink-0" />
                <span>
                  {isLoading
                    ? language === 'vi' ? 'Đang kết nối Google...' : 'Connecting...'
                    : language === 'vi' ? 'Tiếp tục với Google' : 'Continue with Google'}
                </span>
              </button>

              {!isFirebaseReady && (
                <p role="status" className="rounded-sm border border-amber-500/30 bg-amber-950/30 p-3 text-[11px] leading-relaxed text-amber-100">
                  {language === 'vi'
                    ? 'Đăng nhập Google chưa được cấu hình cho môi trường này. Anh có thể dùng đăng nhập email và mật khẩu.'
                    : 'Google sign-in is not configured for this environment. You can use email and password sign-in.'}
                </p>
              )}

              {/* Demo accounts remain separate from Google identity verification. */}
              <div className="pt-2 border-t border-[#303a68] space-y-2">
                <span className="text-[10px] text-[#8490b5] uppercase tracking-wider block text-center">
                  {language === 'vi' ? 'HOẶC DÙNG TÀI KHOẢN DEMO' : 'OR USE A DEMO ACCOUNT'}
                </span>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => signInDemo(true)}
                    className="p-2.5 rounded-sm bg-[#101735] hover:bg-[#171f45] border border-[#303a68] hover:border-[#8b5cff]/60 text-left transition-all cursor-pointer group"
                  >
                    <div className="text-[11px] font-bold text-[#8b5cff] flex items-center gap-1.5">
                      <span>👑 Mai Anh Kiệt</span>
                      <span className="text-[9px] px-1 py-0.2 rounded-xs bg-[#8b5cff]/20 text-[#8b5cff] border border-[#8b5cff]/40">ADMIN</span>
                    </div>
                    <div className="text-[10px] text-[#a7b1d1] truncate font-mono mt-0.5">
                      {ADMIN_EMAIL}
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => signInDemo(false)}
                    className="p-2.5 rounded-sm bg-[#101735] hover:bg-[#171f45] border border-[#303a68] hover:border-[#38bdf8]/60 text-left transition-all cursor-pointer group"
                  >
                    <div className="text-[11px] font-bold text-[#f8faff] flex items-center gap-1.5">
                      <span>👤 Khách Tham Quan Demo</span>
                      <span className="text-[9px] px-1 py-0.2 rounded-xs bg-slate-800 text-slate-300">MEMBER</span>
                    </div>
                    <div className="text-[10px] text-[#a7b1d1] truncate font-mono mt-0.5">
                      {language === 'vi' ? 'Tài khoản demo' : 'Demo account'}
                    </div>
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* TAB 2: FORM ĐĂNG NHẬP (Sign In) */}
          {activeTab === 'signin' && (
            <div className="space-y-4 font-mono text-xs animate-in fade-in">
              {/* Google fast button */}
              <button
                type="button"
                disabled={isLoading}
                onClick={handleGoogleClick}
                className="w-full flex items-center justify-center gap-3 px-4 py-3 rounded-sm bg-white hover:bg-slate-100 text-[#080d24] font-mono font-bold text-xs uppercase tracking-wider transition-all shadow-[0_0_20px_rgba(255,255,255,0.2)] cursor-pointer disabled:opacity-50 hover:scale-[1.01] active:scale-[0.99]"
              >
                <GoogleIcon className="w-4 h-4 shrink-0" />
                <span>
                  {isLoading
                    ? language === 'vi' ? 'Đang kết nối...' : 'Connecting...'
                    : language === 'vi' ? 'Tiếp tục với Google / Gmail' : 'Continue with Google Account'}
                </span>
              </button>

              {/* Divider */}
              <div className="flex items-center gap-3 py-1">
                <div className="flex-1 h-[1px] bg-[#303a68]" />
                <span className="text-[10px] font-mono text-[#8490b5] uppercase tracking-wider">
                  {language === 'vi' ? 'HOẶC ĐĂNG NHẬP VỚI EMAIL CÁ NHÂN' : 'OR SIGN IN WITH PERSONAL EMAIL'}
                </span>
                <div className="flex-1 h-[1px] bg-[#303a68]" />
              </div>

              <form onSubmit={handleSignInSubmit} className="space-y-3.5">
                <div>
                  <label className="block text-[11px] uppercase text-[#a7b1d1] mb-1.5 flex items-center gap-1.5">
                    <Mail className="w-3.5 h-3.5 text-[#8b5cff]" />
                    <span>{language === 'vi' ? 'Địa chỉ Email cá nhân *' : 'Personal Email Address *'}</span>
                  </label>
                  <input
                    type="email"
                    required
                    value={signInEmail}
                    onChange={(e) => setSignInEmail(e.target.value)}
                    placeholder="name@example.com"
                    className="w-full px-3.5 py-2.5 text-xs rounded-sm bg-[#101735] border border-[#303a68] focus:border-[#8b5cff] focus:ring-1 focus:ring-[#8b5cff] text-[#f8faff] placeholder-[#8490b5] transition-all outline-none"
                  />
                </div>

                <div>
                  <label className="block text-[11px] uppercase text-[#a7b1d1] mb-1.5 flex items-center gap-1.5">
                    <Lock className="w-3.5 h-3.5 text-[#8b5cff]" />
                    <span>{language === 'vi' ? 'Mật khẩu *' : 'Password *'}</span>
                  </label>
                  <div className="relative">
                    <input
                      type={showSignInPassword ? 'text' : 'password'}
                      required
                      value={signInPassword}
                      onChange={(e) => setSignInPassword(e.target.value)}
                      placeholder="••••••••"
                      className="w-full px-3.5 py-2.5 pr-10 text-xs rounded-sm bg-[#101735] border border-[#303a68] focus:border-[#8b5cff] focus:ring-1 focus:ring-[#8b5cff] text-[#f8faff] placeholder-[#8490b5] transition-all outline-none"
                    />
                    <button
                      type="button"
                      onClick={() => setShowSignInPassword(!showSignInPassword)}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-[#8490b5] hover:text-[#f8faff] cursor-pointer"
                      aria-label="Toggle password visibility"
                    >
                      {showSignInPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={isLoading}
                  className="w-full flex items-center justify-center gap-2 px-4 py-3 rounded-sm bg-[#8b5cff] hover:bg-[#38bdf8] text-[#080d24] font-mono font-bold text-xs uppercase tracking-wider transition-all shadow-[0_0_20px_rgba(139,92,255,0.35)] cursor-pointer mt-2 disabled:opacity-50 hover:scale-[1.01] active:scale-[0.99]"
                >
                  <LogIn className="w-4 h-4" />
                  <span>
                    {isLoading
                      ? language === 'vi' ? 'Đang xác thực...' : 'Verifying...'
                      : language === 'vi' ? 'ĐĂNG NHẬP' : 'SIGN IN'}
                  </span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>

                <div className="pt-2 text-center text-xs font-['Be_Vietnam_Pro',sans-serif] text-[#a7b1d1]">
                  <span>{language === 'vi' ? 'Chưa có tài khoản? ' : "Don't have an account? "}</span>
                  <button
                    type="button"
                    onClick={() => handleTabChange('signup')}
                    className="font-mono text-[#8b5cff] font-bold hover:underline cursor-pointer ml-1"
                  >
                    {language === 'vi' ? 'Đăng ký ngay' : 'Sign Up now'}
                  </button>
                </div>
              </form>
            </div>
          )}

          {/* TAB 3: FORM ĐĂNG KÝ (Sign Up) */}
          {activeTab === 'signup' && (
            <div className="space-y-4 font-mono text-xs animate-in fade-in">
              {/* Google fast button */}
              <button
                type="button"
                disabled={isLoading}
                onClick={handleGoogleClick}
                className="w-full flex items-center justify-center gap-3 px-4 py-3 rounded-sm bg-white hover:bg-slate-100 text-[#080d24] font-mono font-bold text-xs uppercase tracking-wider transition-all shadow-[0_0_20px_rgba(255,255,255,0.2)] cursor-pointer disabled:opacity-50 hover:scale-[1.01] active:scale-[0.99]"
              >
                <GoogleIcon className="w-4 h-4 shrink-0" />
                <span>
                  {isLoading
                    ? language === 'vi' ? 'Đang kết nối...' : 'Connecting...'
                    : language === 'vi' ? 'Đăng ký nhanh bằng Google' : 'Fast Sign Up with Google'}
                </span>
              </button>

              {/* Divider */}
              <div className="flex items-center gap-3 py-1">
                <div className="flex-1 h-[1px] bg-[#303a68]" />
                <span className="text-[10px] font-mono text-[#8490b5] uppercase tracking-wider">
                  {language === 'vi' ? 'HOẶC ĐĂNG KÝ BẰNG EMAIL CÁ NHÂN MỚI' : 'OR REGISTER WITH NEW EMAIL'}
                </span>
                <div className="flex-1 h-[1px] bg-[#303a68]" />
              </div>

              <form onSubmit={handleSignUpSubmit} className="space-y-3.5">
                <div>
                  <label className="block text-[11px] uppercase text-[#a7b1d1] mb-1.5 flex items-center gap-1.5">
                    <User className="w-3.5 h-3.5 text-[#8b5cff]" />
                    <span>{language === 'vi' ? 'Họ và tên hiển thị *' : 'Full Name *'}</span>
                  </label>
                  <input
                    type="text"
                    required
                    value={signUpName}
                    onChange={(e) => setSignUpName(e.target.value)}
                    placeholder={language === 'vi' ? 'Ví dụ: Nguyễn Văn A' : 'e.g. John Doe'}
                    className="w-full px-3.5 py-2.5 text-xs rounded-sm bg-[#101735] border border-[#303a68] focus:border-[#8b5cff] focus:ring-1 focus:ring-[#8b5cff] text-[#f8faff] placeholder-[#8490b5] transition-all outline-none"
                  />
                </div>

                <div>
                  <label className="block text-[11px] uppercase text-[#a7b1d1] mb-1.5 flex items-center gap-1.5">
                    <Mail className="w-3.5 h-3.5 text-[#8b5cff]" />
                    <span>{language === 'vi' ? 'Địa chỉ Email cá nhân *' : 'Personal Email Address *'}</span>
                  </label>
                  <input
                    type="email"
                    required
                    value={signUpEmail}
                    onChange={(e) => setSignUpEmail(e.target.value)}
                    placeholder="name@example.com"
                    className="w-full px-3.5 py-2.5 text-xs rounded-sm bg-[#101735] border border-[#303a68] focus:border-[#8b5cff] focus:ring-1 focus:ring-[#8b5cff] text-[#f8faff] placeholder-[#8490b5] transition-all outline-none"
                  />
                </div>

                <div>
                  <label className="block text-[11px] uppercase text-[#a7b1d1] mb-1.5 flex items-center gap-1.5">
                    <Lock className="w-3.5 h-3.5 text-[#8b5cff]" />
                    <span>{language === 'vi' ? 'Mật khẩu (tối thiểu 6 ký tự) *' : 'Password (min 6 chars) *'}</span>
                  </label>
                  <div className="relative">
                    <input
                      type={showSignUpPassword ? 'text' : 'password'}
                      required
                      minLength={6}
                      value={signUpPassword}
                      onChange={(e) => setSignUpPassword(e.target.value)}
                      placeholder="••••••••"
                      className="w-full px-3.5 py-2.5 pr-10 text-xs rounded-sm bg-[#101735] border border-[#303a68] focus:border-[#8b5cff] focus:ring-1 focus:ring-[#8b5cff] text-[#f8faff] placeholder-[#8490b5] transition-all outline-none"
                    />
                    <button
                      type="button"
                      onClick={() => setShowSignUpPassword(!showSignUpPassword)}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-[#8490b5] hover:text-[#f8faff] cursor-pointer"
                      aria-label="Toggle password visibility"
                    >
                      {showSignUpPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>

                <div>
                  <label className="block text-[11px] uppercase text-[#a7b1d1] mb-1.5 flex items-center gap-1.5">
                    <Lock className="w-3.5 h-3.5 text-[#8b5cff]" />
                    <span>{language === 'vi' ? 'Nhập lại mật khẩu *' : 'Confirm Password *'}</span>
                  </label>
                  <input
                    type={showSignUpPassword ? 'text' : 'password'}
                    required
                    minLength={6}
                    value={signUpConfirmPassword}
                    onChange={(e) => setSignUpConfirmPassword(e.target.value)}
                    placeholder="••••••••"
                    className="w-full px-3.5 py-2.5 text-xs rounded-sm bg-[#101735] border border-[#303a68] focus:border-[#8b5cff] focus:ring-1 focus:ring-[#8b5cff] text-[#f8faff] placeholder-[#8490b5] transition-all outline-none"
                  />
                </div>

                <button
                  type="submit"
                  disabled={isLoading}
                  className="w-full flex items-center justify-center gap-2 px-4 py-3 rounded-sm bg-[#8b5cff] hover:bg-[#38bdf8] text-[#080d24] font-mono font-bold text-xs uppercase tracking-wider transition-all shadow-[0_0_20px_rgba(139,92,255,0.35)] cursor-pointer mt-2 disabled:opacity-50 hover:scale-[1.01] active:scale-[0.99]"
                >
                  <UserPlus className="w-4 h-4" />
                  <span>
                    {isLoading
                      ? language === 'vi' ? 'Đang tạo tài khoản...' : 'Creating account...'
                      : language === 'vi' ? 'TẠO TÀI KHOẢN' : 'CREATE ACCOUNT'}
                  </span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>

                <div className="pt-2 text-center text-xs font-['Be_Vietnam_Pro',sans-serif] text-[#a7b1d1]">
                  <span>{language === 'vi' ? 'Đã có tài khoản? ' : 'Already have an account? '}</span>
                  <button
                    type="button"
                    onClick={() => handleTabChange('signin')}
                    className="font-mono text-[#8b5cff] font-bold hover:underline cursor-pointer ml-1"
                  >
                    {language === 'vi' ? 'Đăng nhập ngay' : 'Sign In now'}
                  </button>
                </div>
              </form>
            </div>
          )}

          {/* Firebase API Key Guide Accordion */}
          <div className="rounded-sm bg-[#0b102b] border border-[#303a68] p-2.5 text-xs font-mono mt-2">
            <button
              type="button"
              onClick={() => setShowFirebaseGuide(!showFirebaseGuide)}
              className="w-full flex items-center justify-between text-[#a7b1d1] hover:text-[#8b5cff] transition-colors cursor-pointer text-left"
            >
              <span className="flex items-center gap-1.5">
                <HelpCircle className="w-3.5 h-3.5 text-[#8b5cff]" />
                <span className="text-[11px]">
                  {language === 'vi' ? 'Cấu hình liên kết Google OAuth' : 'Google OAuth Setup Guide'}
                </span>
              </span>
              <span className="flex items-center gap-2">
                <span
                  className={`text-[9px] px-1.5 py-0.5 rounded-xs font-bold border ${
                    isFirebaseReady
                      ? 'bg-[#34a853]/20 text-[#34a853] border-[#34a853]/30'
                      : 'bg-amber-950/30 text-amber-400 border-amber-500/30'
                  }`}
                >
                  {isFirebaseReady ? 'ONLINE' : 'CẦN CẤU HÌNH FIREBASE'}
                </span>
                {showFirebaseGuide ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
              </span>
            </button>

            {showFirebaseGuide && (
              <div className="mt-2.5 pt-2.5 border-t border-[#303a68] space-y-2 text-[#a7b1d1] text-[11px] leading-relaxed">
                <p className="text-[#38bdf8] font-bold">
                  ✓ Dự án Firebase đã được tích hợp trực tiếp ({`kietfolio-75531`})
                </p>
                <ol className="list-decimal pl-4 space-y-1.5 text-[#dbe4ff]">
                  <li>
                    Đảm bảo đã Bật <strong>Google</strong> trong <strong>Firebase Console</strong> $\rightarrow$ Authentication $\rightarrow$ Sign-in method.
                  </li>
                  <li>
                    Nếu triển khai trên Vercel hoặc domain riêng, thêm tên miền vào <strong>Firebase Console</strong> $\rightarrow$ Authentication $\rightarrow$ Settings $\rightarrow$ <strong>Authorized domains</strong>.
                  </li>
                </ol>
              </div>
            )}
          </div>
        </div>

        {/* Modal Footer */}
        <div className="px-4 sm:px-5 py-2.5 bg-[#0b102b] border-t border-[#303a68] flex items-center justify-between text-[10px] font-mono text-[#8490b5]">
          <span>AUTH: GOOGLE POPUP GATEWAY</span>
          <span>ADMIN: {ADMIN_EMAIL}</span>
        </div>
      </div>
    </div>
  )
}
