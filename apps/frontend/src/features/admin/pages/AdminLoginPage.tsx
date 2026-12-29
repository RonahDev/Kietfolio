import React, { useState } from 'react'
import { Eye, EyeOff, Shield, Lock, Mail, ArrowRight, AlertCircle, ArrowLeft } from 'lucide-react'
import { useAdminAuth } from '../context'

interface AdminLoginPageProps {
  onBackToHome?: () => void
}

export const AdminLoginPage: React.FC<AdminLoginPageProps> = ({ onBackToHome }) => {
  const { login, isLoading, error } = useAdminAuth()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [formError, setFormError] = useState<string | null>(null)
  const [dismissError, setDismissError] = useState(false)

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setFormError(null)
    setDismissError(false)

    if (!email.trim() || !password) {
      setFormError('Vui lòng nhập đầy đủ Email và Mật khẩu quản trị.')
      return
    }

    await login(email.trim(), password)
  }

  const activeError = formError || (!dismissError ? error : null)

  return (
    <div className="min-h-screen w-full bg-[#050817] text-[#fafafa] flex flex-col justify-center items-center p-4 relative overflow-hidden select-none">
      {/* Ambient purple-blue cinema lighting */}
      <div className="absolute top-0 left-1/2 -translate-x-1/2 w-[800px] h-[400px] bg-gradient-to-b from-[#8b5cff]/15 via-transparent to-transparent blur-3xl pointer-events-none" />
      <div className="absolute -bottom-20 -right-20 w-96 h-96 bg-[#c4a7ff]/5 rounded-full blur-3xl pointer-events-none" />

      {/* Back to Home / Cinema Button */}
      {onBackToHome && (
        <button
          type="button"
          onClick={onBackToHome}
          className="absolute top-6 left-6 flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-[#171f45] border border-[#2e3760] text-xs font-mono text-[#a1a1aa] hover:text-white hover:border-[#8b5cff] transition-all cursor-pointer z-20"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>VỀ RẠP CHIẾU (CINEMA)</span>
        </button>
      )}

      {/* Login Card */}
      <div className="w-full max-w-md bg-[#101735] border border-[#2e3760] rounded-xl p-8 shadow-[0_0_50px_rgba(0,0,0,0.8)] relative z-10 space-y-6">
        {/* Brand Header */}
        <div className="text-center space-y-2">
          <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-[#8b5cff] to-[#423084] flex items-center justify-center text-white mx-auto shadow-[0_0_25px_rgba(139,92,255,0.5)]">
            <Shield className="w-6 h-6 text-white" />
          </div>
          <h2 className="text-xl sm:text-2xl font-bold font-['Plus_Jakarta_Sans',sans-serif] text-white tracking-wide">
            KIETFOLIO ADMIN
          </h2>
          <p className="text-xs font-mono text-[#a1a1aa]">
            Cổng Đăng Nhập Quản Trị Hệ Thống Movie Hub & Digital Ecosystem
          </p>
        </div>

        {/* Error Notification */}
        {activeError && (
          <div className="p-3 rounded-md bg-rose-950/40 border border-rose-700/60 flex items-start gap-2.5 text-xs text-rose-300">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-rose-400" />
            <span>{activeError}</span>
          </div>
        )}

        {/* Login Form */}
        <form onSubmit={handleSubmit} className="space-y-4 text-xs font-mono">
          <div className="space-y-1.5">
            <label className="text-[#a1a1aa] font-semibold flex items-center gap-1.5">
              <Mail className="w-3.5 h-3.5 text-[#8b5cff]" />
              <span>EMAIL QUẢN TRỊ VIÊN</span>
            </label>
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="admin@kietfolio.dev"
              className="w-full px-3.5 py-2.5 rounded-lg bg-[#171f45] border border-[#2e3760] text-white placeholder-[#71717a] outline-none focus:border-[#8b5cff] transition-colors"
              required
            />
          </div>

          <div className="space-y-1.5">
            <label className="text-[#a1a1aa] font-semibold flex items-center justify-between">
              <span className="flex items-center gap-1.5">
                <Lock className="w-3.5 h-3.5 text-[#c4a7ff]" />
                <span>MẬT KHẨU</span>
              </span>
            </label>
            <div className="relative">
              <input
                type={showPassword ? 'text' : 'password'}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••••••"
                className="w-full px-3.5 py-2.5 pr-10 rounded-lg bg-[#171f45] border border-[#2e3760] text-white placeholder-[#71717a] outline-none focus:border-[#8b5cff] transition-colors"
                required
              />
              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-[#71717a] hover:text-white transition-colors cursor-pointer"
              >
                {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
          </div>

          <button
            type="submit"
            disabled={isLoading}
            className="w-full mt-2 py-3 px-4 rounded-lg bg-gradient-to-r from-[#8b5cff] to-[#423084] hover:opacity-95 text-white font-bold tracking-wider flex items-center justify-center gap-2 shadow-[0_0_20px_rgba(139,92,255,0.4)] transition-all cursor-pointer disabled:opacity-50"
          >
            {isLoading ? (
              <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
            ) : (
              <>
                <span>XÁC THỰC PHIÊN QUẢN TRỊ</span>
                <ArrowRight className="w-4 h-4" />
              </>
            )}
          </button>

        </form>

      </div>
    </div>
  )
}
