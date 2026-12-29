import React, { useState, useEffect, useCallback } from 'react'
import { useAuth, useLanguage } from '@/hooks'
import { type ContactMessage } from '@/features/auth'
import { SITE_CONFIG } from '@/config/site'
import type { ErrorLogItem } from '@/types/errorLog'
import { clientLogger } from '@/services/logger/clientLogger'
import {
  X,
  Shield,
  Mail,
  Trash2,
  CheckCircle,
  Clock,
  Send,
  Sparkles,
  Users,
  AlertTriangle,
  Download,
  RefreshCw,
  ChevronDown,
  ChevronRight,
  Server,
  Laptop,
  Crown,
} from 'lucide-react'

interface RegisteredUserItem {
  uid: string
  email: string
  displayName: string
  photoURL?: string
  role: string
  provider: string
  createdAt?: string
}

const MESSAGES_STORAGE_KEY = SITE_CONFIG.storageKeys.inbox

const defaultSeedMessages: ContactMessage[] = [
  {
    id: 'msg-seed-1',
    name: 'Tech Talent Acquisition (FPT Software)',
    email: 'hr.talent@fpt-software.com',
    subject: 'Trao đổi cơ hội Software Engineer & Logistics Solution',
    message:
      'Chào Kiệt, chúng tôi rất ấn tượng với profile kết hợp giữa Software Engineering tại ĐH FPT và 2 năm kinh nghiệm thực chiến điều phối ~50 tài xế tại Hub 63BDG02. Chúng tôi muốn mời bạn trao đổi về dự án giải pháp phần mềm sắp tới.',
    timestamp: new Date(Date.now() - 3600000 * 4).toISOString(),
    isVerifiedUser: true,
    read: false,
  },
  {
    id: 'msg-seed-2',
    name: 'Logistics Automation Lab',
    email: 'research.lead@automation-lab.io',
    subject: 'Chia sẻ kinh nghiệm xử lý điểm nghẽn ngày Mega Sale',
    message:
      'Chào bạn! Đọc case study về trực giác vận hành và xử lý nghẽn băng chuyền ngày sale của bạn rất thực tế. Rất mong có dịp kết nối và chia sẻ thêm về hệ thống.',
    timestamp: new Date(Date.now() - 3600000 * 28).toISOString(),
    isVerifiedUser: false,
    read: true,
  },
]

export const AdminDashboardModal: React.FC = () => {
  const { user, isAdmin, isAdminModalOpen, closeAdminModal, signOutUser, updateUserRoleByAdmin } = useAuth()
  const { language } = useLanguage()

  const handleToggleUserVip = async (uid: string, currentRole: string) => {
    const nextRole = currentRole === 'vip' ? 'member' : 'vip'
    const success = await updateUserRoleByAdmin(uid, nextRole)
    if (success) {
      setRegisteredUsers((prev) =>
        prev.map((u) => (u.uid === uid ? { ...u, role: nextRole } : u))
      )
    }
  }
  const [messages, setMessages] = useState<ContactMessage[]>(() => {
    try {
      const stored = localStorage.getItem(MESSAGES_STORAGE_KEY)
      if (stored) {
        return JSON.parse(stored)
      }
    } catch {
      // fallback
    }
    return defaultSeedMessages
  })
  const [activeTab, setActiveTab] = useState<'inbox' | 'users' | 'logs' | 'telemetry'>('inbox')
  const [registeredUsers, setRegisteredUsers] = useState<RegisteredUserItem[]>([])
  const [isLoadingUsers, setIsLoadingUsers] = useState(false)
  const [visibleUserCount, setVisibleUserCount] = useState(6)
  const [errorLogs, setErrorLogs] = useState<ErrorLogItem[]>([])
  const [isLoadingLogs, setIsLoadingLogs] = useState(false)
  const [logFilter, setLogFilter] = useState<'all' | 'system' | 'client' | 'critical'>('all')
  const [expandedLogId, setExpandedLogId] = useState<string | null>(null)

  const fetchLogs = useCallback(async () => {
    setIsLoadingLogs(true)
    const token = localStorage.getItem(SITE_CONFIG.storageKeys.jwtToken)
    try {
      const res = await fetch('/api/telemetry/errors', {
        headers: token ? { Authorization: `Bearer ${token}` } : {},
      })
      const data = await res.json()
      if (data?.success && Array.isArray(data.data?.logs)) {
        setErrorLogs(data.data.logs)
        setIsLoadingLogs(false)
        return
      }
    } catch {
      // fallback
    }
    const localLogs = clientLogger.getLocalLogs()
    setErrorLogs(localLogs)
    setIsLoadingLogs(false)
  }, [])

  const clearAllLogs = useCallback(async () => {
    clientLogger.clearLocalLogs()
    const token = localStorage.getItem(SITE_CONFIG.storageKeys.jwtToken)
    try {
      await fetch('/api/telemetry/errors', {
        method: 'DELETE',
        headers: token ? { Authorization: `Bearer ${token}` } : {},
      })
    } catch {
      // ignore
    }
    setErrorLogs([])
  }, [])

  useEffect(() => {
    if (!isAdminModalOpen || !isAdmin) return
    let isCancelled = false
    const token = localStorage.getItem(SITE_CONFIG.storageKeys.jwtToken)

    fetch('/api/auth/users', {
      headers: token ? { Authorization: `Bearer ${token}` } : {},
    })
      .then((res) => res.json())
      .then((data) => {
        if (isCancelled) return
        if (data?.success && Array.isArray(data.data?.users)) {
          setRegisteredUsers(data.data.users)
        } else {
          loadLocalUsers()
        }
      })
      .catch(() => {
        if (!isCancelled) loadLocalUsers()
      })
      .finally(() => {
        if (!isCancelled) setIsLoadingUsers(false)
      })

    function loadLocalUsers() {
      try {
        const local = JSON.parse(localStorage.getItem(SITE_CONFIG.storageKeys.usersDb) || '[]')
        setRegisteredUsers(
          local.map((u: Record<string, string | undefined>) => ({
            uid: u.uid || '',
            email: u.email || '',
            displayName: u.name || u.displayName || u.email || 'User',
            photoURL: u.avatarUrl || u.photoURL,
            role: u.role || 'member',
            provider: u.provider || 'email',
            createdAt: u.createdAt,
          }))
        )
      } catch {
        setRegisteredUsers([])
      }
    }

    return () => {
      isCancelled = true
    }
  }, [isAdminModalOpen, isAdmin])

  if (!isAdminModalOpen || !isAdmin) return null

  const markAsRead = (id: string) => {
    const updated = messages.map((m) => (m.id === id ? { ...m, read: true } : m))
    setMessages(updated)
    localStorage.setItem(MESSAGES_STORAGE_KEY, JSON.stringify(updated))
  }

  const deleteMessage = (id: string) => {
    const updated = messages.filter((m) => m.id !== id)
    setMessages(updated)
    localStorage.setItem(MESSAGES_STORAGE_KEY, JSON.stringify(updated))
  }

  const unreadCount = messages.filter((m) => !m.read).length

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#080d24]/85 backdrop-blur-md animate-in fade-in duration-200"
      role="dialog"
      aria-modal="true"
      aria-labelledby="admin-dashboard-title"
    >
      <div className="relative w-full max-w-4xl max-h-[90vh] flex flex-col rounded-sm bg-[#101735] border border-[#38bdf8]/40 shadow-[0_0_60px_rgba(56,189,248,0.2)] overflow-hidden">
        {/* Top lightning highlight */}
        <div className="absolute top-0 left-0 right-0 h-[2px] bg-gradient-to-r from-transparent via-[#38bdf8] to-transparent" />

        {/* Header */}
        <div className="flex items-center justify-between p-6 border-b border-[#303a68] bg-[#0b102b]">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-sm bg-[#202954] border border-[#38bdf8]/50 flex items-center justify-center text-[#38bdf8] shadow-[0_0_15px_rgba(56,189,248,0.3)]">
              <Shield className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="text-[10px] font-mono text-[#38bdf8] tracking-widest uppercase">
                  ROOT_ACCESS // CLEARANCE_LEVEL_5
                </span>
                <span className="px-1.5 py-0.2 rounded-xs bg-[#38bdf8]/20 text-[#38bdf8] text-[9px] font-mono font-bold">
                  VERIFIED_OWNER
                </span>
              </div>
              <h2 id="admin-dashboard-title" className="text-lg font-bold font-mono text-[#f8faff]">
                {language === 'vi'
                  ? `Bảng Điều Khiển Quản Trị // ${SITE_CONFIG.author.name}`
                  : `Admin Command Center // ${SITE_CONFIG.author.name}`}
              </h2>
            </div>
          </div>

          <button
            type="button"
            onClick={closeAdminModal}
            className="p-1.5 rounded-sm text-[#a7b1d1] hover:text-[#f8faff] hover:bg-[#202954] transition-colors cursor-pointer"
            aria-label="Close modal"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Profile Identity Bar */}
        <div className="px-6 py-3 bg-[#0b102b] border-b border-[#303a68] flex flex-wrap items-center justify-between gap-4 text-xs font-mono">
          <div className="flex items-center gap-3">
            <img
              src={user?.photoURL || 'https://api.dicebear.com/7.x/bottts/svg?seed=Kietteve'}
              alt={user?.displayName || 'Admin'}
              className="w-7 h-7 rounded-sm border border-[#38bdf8]"
            />
            <div>
              <span className="text-[#f8faff] font-bold block">{user?.displayName}</span>
              <span className="text-[#38bdf8] text-[11px]">{user?.email || SITE_CONFIG.admin.email}</span>
            </div>
          </div>

          <div className="flex items-center gap-4 text-[11px] text-[#a7b1d1]">
            <span>HUB: {SITE_CONFIG.author.stationName} ({SITE_CONFIG.author.stationCode})</span>
            <span>ROLE: Senior Analyst & Developer</span>
          </div>
        </div>

        {/* Body Container */}
        <div className="flex-1 overflow-y-auto p-6 space-y-6">
          {/* Quick Stats Grid */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="p-3.5 rounded-sm bg-[#202954] border border-[#303a68]">
              <div className="text-[10px] font-mono text-[#a7b1d1] uppercase mb-1">
                Hộp Thư Liên Hệ
              </div>
              <div className="text-xl font-bold font-mono text-[#38bdf8] flex items-center justify-between">
                <span>{messages.length}</span>
                {unreadCount > 0 && (
                  <span className="text-[10px] px-1.5 py-0.5 rounded-xs bg-[#38bdf8] text-[#080d24] font-bold">
                    {unreadCount} MỚI
                  </span>
                )}
              </div>
            </div>

            <div className="p-3.5 rounded-sm bg-[#202954] border border-[#303a68]">
              <div className="text-[10px] font-mono text-[#a7b1d1] uppercase mb-1">
                Tài Khoản Đăng Ký
              </div>
              <div className="text-xl font-bold font-mono text-[#38bdf8] flex items-center justify-between">
                <span>{registeredUsers.length}</span>
                <span className="text-[10px] px-1.5 py-0.5 rounded-xs bg-[#38bdf8]/20 text-[#38bdf8] font-bold">
                  USERS
                </span>
              </div>
            </div>

            <div className="p-3.5 rounded-sm bg-[#202954] border border-[#303a68]">
              <div className="text-[10px] font-mono text-[#a7b1d1] uppercase mb-1">
                Nhật Ký Lỗi & Logs
              </div>
              <div className="text-xl font-bold font-mono text-amber-400 flex items-center justify-between">
                <span>{errorLogs.length}</span>
                <span className="text-[10px] px-1.5 py-0.5 rounded-xs bg-amber-400/20 text-amber-300 font-bold">
                  TELEMETRY
                </span>
              </div>
            </div>

            <div className="p-3.5 rounded-sm bg-[#202954] border border-[#303a68]">
              <div className="text-[10px] font-mono text-[#a7b1d1] uppercase mb-1">
                Quyền Hạn
              </div>
              <div className="text-xl font-bold font-mono text-[#38bdf8]">ROOT ADMIN</div>
            </div>
          </div>

          {/* Nav Tabs */}
          <div className="flex items-center gap-2 border-b border-[#303a68] pb-3 text-xs font-mono overflow-x-auto">
            <button
              type="button"
              onClick={() => setActiveTab('inbox')}
              className={`px-3 py-1.5 rounded-sm transition-colors cursor-pointer flex items-center gap-2 whitespace-nowrap ${
                activeTab === 'inbox'
                  ? 'bg-[#38bdf8] text-[#080d24] font-bold'
                  : 'text-[#a7b1d1] hover:text-[#f8faff]'
              }`}
            >
              <Mail className="w-3.5 h-3.5" />
              <span>Hộp Thư Tin Nhắn ({messages.length})</span>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('users')}
              className={`px-3 py-1.5 rounded-sm transition-colors cursor-pointer flex items-center gap-2 whitespace-nowrap ${
                activeTab === 'users'
                  ? 'bg-[#38bdf8] text-[#080d24] font-bold'
                  : 'text-[#a7b1d1] hover:text-[#f8faff]'
              }`}
            >
              <Users className="w-3.5 h-3.5" />
              <span>Tài Khoản Users ({registeredUsers.length})</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setActiveTab('logs')
                fetchLogs()
              }}
              className={`px-3 py-1.5 rounded-sm transition-colors cursor-pointer flex items-center gap-2 whitespace-nowrap ${
                activeTab === 'logs'
                  ? 'bg-[#38bdf8] text-[#080d24] font-bold'
                  : 'text-[#a7b1d1] hover:text-[#f8faff]'
              }`}
            >
              <AlertTriangle className="w-3.5 h-3.5 text-amber-400" />
              <span>Nhật Ký Lỗi ({errorLogs.length})</span>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('telemetry')}
              className={`px-3 py-1.5 rounded-sm transition-colors cursor-pointer flex items-center gap-2 whitespace-nowrap ${
                activeTab === 'telemetry'
                  ? 'bg-[#38bdf8] text-[#080d24] font-bold'
                  : 'text-[#a7b1d1] hover:text-[#f8faff]'
              }`}
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>Hồ Sơ & Hoạt Động</span>
            </button>
          </div>

          {/* Tab Content: Messages Inbox */}
          {activeTab === 'inbox' && (
            <div className="space-y-3">
              {messages.length === 0 ? (
                <div className="p-8 text-center rounded-sm bg-[#202954]/40 border border-[#303a68] text-[#a7b1d1] text-xs font-mono">
                  Hộp thư hiện đang trống. Chưa có tin nhắn mới nào.
                </div>
              ) : (
                messages.map((msg) => (
                  <div
                    key={msg.id}
                    className={`p-4 rounded-sm border transition-all ${
                      msg.read
                        ? 'bg-[#202954]/50 border-[#303a68]'
                        : 'bg-[#171f45] border-[#38bdf8]/40 shadow-[0_0_15px_rgba(56,189,248,0.08)]'
                    }`}
                  >
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-2">
                      <div className="flex items-center gap-2">
                        {!msg.read && (
                          <span className="w-2 h-2 rounded-full bg-[#38bdf8] shadow-[0_0_6px_#38bdf8]" />
                        )}
                        <span className="font-mono font-bold text-sm text-[#f8faff]">
                          {msg.name}
                        </span>
                        <span className="text-xs text-[#38bdf8] font-mono">
                          &lt;{msg.email}&gt;
                        </span>
                        {msg.isVerifiedUser && (
                          <span className="text-[9px] font-mono px-1.5 py-0.5 rounded-xs bg-[#34a853]/20 text-[#34a853] border border-[#34a853]/30">
                            GOOGLE_VERIFIED
                          </span>
                        )}
                      </div>

                      <div className="flex items-center gap-2 text-[11px] font-mono text-[#8490b5]">
                        <Clock className="w-3 h-3" />
                        <span>{new Date(msg.timestamp).toLocaleString()}</span>
                      </div>
                    </div>

                    <div className="text-xs font-mono text-[#dbe4ff] font-semibold mb-2">
                      {msg.subject}
                    </div>

                    <p className="text-xs text-[#a7b1d1] font-['Be_Vietnam_Pro',sans-serif] leading-relaxed mb-4">
                      {msg.message}
                    </p>

                    <div className="flex items-center justify-between pt-3 border-t border-[#303a68] text-xs font-mono">
                      <a
                        href={`mailto:${msg.email}?subject=Re: ${encodeURIComponent(msg.subject)}`}
                        className="inline-flex items-center gap-1.5 text-[#38bdf8] hover:underline"
                      >
                        <Send className="w-3 h-3" />
                        <span>Phản Hồi Qua Email</span>
                      </a>

                      <div className="flex items-center gap-2">
                        {!msg.read && (
                          <button
                            type="button"
                            onClick={() => markAsRead(msg.id)}
                            className="inline-flex items-center gap-1 text-[#a7b1d1] hover:text-[#34a853] transition-colors cursor-pointer"
                          >
                            <CheckCircle className="w-3.5 h-3.5" />
                            <span>Đã đọc</span>
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => deleteMessage(msg.id)}
                          className="inline-flex items-center gap-1 text-[#a7b1d1] hover:text-red-400 transition-colors cursor-pointer ml-2"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          <span>Xóa</span>
                        </button>
                      </div>
                    </div>
                  </div>
                ))
              )}
            </div>
          )}

          {/* Tab Content: Registered Users */}
          {activeTab === 'users' && (
            <div className="space-y-3">
              {isLoadingUsers ? (
                <div className="p-8 text-center rounded-sm bg-[#202954]/40 border border-[#303a68] text-[#38bdf8] text-xs font-mono">
                  Đang tải danh sách tài khoản từ cơ sở dữ liệu...
                </div>
              ) : registeredUsers.length === 0 ? (
                <div className="p-8 text-center rounded-sm bg-[#202954]/40 border border-[#303a68] text-[#a7b1d1] text-xs font-mono">
                  Chưa có tài khoản nào được đăng ký trong hệ thống.
                </div>
              ) : (
                <>
                  {registeredUsers.slice(0, visibleUserCount).map((regUser) => (
                    <div
                      key={regUser.uid}
                      className="p-4 rounded-sm bg-[#171f45] border border-[#303a68] hover:border-[#38bdf8]/40 transition-colors"
                    >
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                        <div className="flex items-center gap-3">
                          <img
                            src={
                              regUser.photoURL ||
                              `https://api.dicebear.com/7.x/bottts/svg?seed=${encodeURIComponent(
                                regUser.email
                              )}`
                            }
                            alt={regUser.displayName}
                            className="w-9 h-9 rounded-sm border border-[#38bdf8]/50 bg-[#0b102b]"
                          />
                          <div>
                            <div className="flex items-center gap-2">
                              <span className="font-mono font-bold text-sm text-[#f8faff]">
                                {regUser.displayName}
                              </span>
                              {regUser.role === 'admin' ? (
                                <span className="text-[9px] font-mono px-1.5 py-0.5 rounded-xs bg-[#38bdf8]/20 text-[#38bdf8] border border-[#38bdf8]/30 font-bold">
                                  ROOT_ADMIN
                                </span>
                              ) : regUser.role === 'vip' ? (
                                <span className="text-[9px] font-mono px-1.5 py-0.5 rounded-xs bg-amber-500/20 text-amber-300 border border-amber-500/40 font-bold flex items-center gap-1 shadow-sm">
                                  <Crown className="w-3 h-3 text-amber-400" />
                                  VIP_MEMBER
                                </span>
                              ) : (
                                <span className="text-[9px] font-mono px-1.5 py-0.5 rounded-xs bg-slate-800 text-slate-300 border border-slate-700">
                                  STANDARD_MEMBER
                                </span>
                              )}
                              <span className="text-[9px] font-mono px-1.5 py-0.5 rounded-xs bg-[#34a853]/20 text-[#34a853] border border-[#34a853]/30 uppercase">
                                {regUser.provider}
                              </span>
                            </div>
                            <span className="text-xs text-[#38bdf8] font-mono">{regUser.email}</span>
                          </div>
                        </div>

                        <div className="flex items-center gap-3">
                          {/* Role switch action for Admin */}
                          {regUser.role !== 'admin' && (
                            <button
                              type="button"
                              onClick={() => handleToggleUserVip(regUser.uid, regUser.role)}
                              className={`px-2.5 py-1 rounded text-xs font-mono font-bold flex items-center gap-1 transition-all cursor-pointer border ${
                                regUser.role === 'vip'
                                  ? 'border-slate-700 bg-slate-800 hover:bg-slate-700 text-slate-300'
                                  : 'border-amber-500/40 bg-amber-500/15 hover:bg-amber-500/25 text-amber-300 shadow-[0_0_10px_rgba(245,158,11,0.2)]'
                              }`}
                              title={
                                regUser.role === 'vip'
                                  ? 'Hạ cấp về Thành viên thường'
                                  : 'Phân quyền nâng cấp lên Tài khoản VIP'
                              }
                            >
                              <Crown className="w-3 h-3 text-amber-400" />
                              <span>{regUser.role === 'vip' ? 'Hạ cấp Thường' : '⭐ Cấp VIP'}</span>
                            </button>
                          )}

                          <div className="flex items-center gap-1.5 text-[11px] font-mono text-[#8490b5]">
                            <Clock className="w-3 h-3" />
                            <span>
                              {regUser.createdAt
                                ? new Date(regUser.createdAt).toLocaleDateString()
                                : 'Mới tạo'}
                            </span>
                          </div>
                        </div>
                      </div>
                    </div>
                  ))}

                  {registeredUsers.length > visibleUserCount && (
                    <div className="pt-2 text-center">
                      <button
                        type="button"
                        onClick={() => setVisibleUserCount((prev) => prev + 6)}
                        className="inline-flex items-center gap-1.5 px-4 py-2 rounded-sm border border-[#303a68] bg-[#202954] hover:border-[#38bdf8] text-xs font-mono text-[#a7b1d1] hover:text-[#38bdf8] transition-all cursor-pointer"
                      >
                        <span>Xem thêm ({registeredUsers.length - visibleUserCount} tài khoản còn lại)</span>
                      </button>
                    </div>
                  )}
                </>
              )}
            </div>
          )}

          {/* Tab Content: Central Error Logging & Telemetry */}
          {activeTab === 'logs' && (
            <div className="space-y-4">
              {/* Log Controls Header */}
              <div className="flex flex-wrap items-center justify-between gap-3 p-3 bg-[#101735] border border-[#303a68] rounded-sm text-xs font-mono">
                {/* Filter Pills */}
                <div className="flex flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => setLogFilter('all')}
                    className={`px-2.5 py-1 rounded-xs transition-colors cursor-pointer ${
                      logFilter === 'all'
                        ? 'bg-[#38bdf8] text-[#080d24] font-bold'
                        : 'bg-[#202954] text-[#a7b1d1] hover:text-[#f8faff]'
                    }`}
                  >
                    Tất Cả ({errorLogs.length})
                  </button>

                  <button
                    type="button"
                    onClick={() => setLogFilter('system')}
                    className={`px-2.5 py-1 rounded-xs transition-colors cursor-pointer flex items-center gap-1 ${
                      logFilter === 'system'
                        ? 'bg-[#38bdf8] text-[#080d24] font-bold'
                        : 'bg-[#202954] text-[#a7b1d1] hover:text-[#f8faff]'
                    }`}
                  >
                    <Server className="w-3 h-3" />
                    <span>Hệ Thống ({errorLogs.filter((l) => l.source === 'system').length})</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setLogFilter('client')}
                    className={`px-2.5 py-1 rounded-xs transition-colors cursor-pointer flex items-center gap-1 ${
                      logFilter === 'client'
                        ? 'bg-[#38bdf8] text-[#080d24] font-bold'
                        : 'bg-[#202954] text-[#a7b1d1] hover:text-[#f8faff]'
                    }`}
                  >
                    <Laptop className="w-3 h-3" />
                    <span>Người Dùng ({errorLogs.filter((l) => l.source === 'client').length})</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setLogFilter('critical')}
                    className={`px-2.5 py-1 rounded-xs transition-colors cursor-pointer text-red-400 ${
                      logFilter === 'critical'
                        ? 'bg-red-500/20 border border-red-500/40 font-bold'
                        : 'bg-[#202954] hover:text-red-300'
                    }`}
                  >
                    Nghiêm Trọng ({errorLogs.filter((l) => l.level === 'critical').length})
                  </button>
                </div>

                {/* Operations */}
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={fetchLogs}
                    disabled={isLoadingLogs}
                    className="p-1.5 rounded-xs bg-[#202954] border border-[#303a68] text-[#a7b1d1] hover:text-[#38bdf8] transition-colors cursor-pointer"
                    title="Làm mới danh sách logs"
                  >
                    <RefreshCw className={`w-3.5 h-3.5 ${isLoadingLogs ? 'animate-spin' : ''}`} />
                  </button>

                  <button
                    type="button"
                    onClick={() => clientLogger.downloadLogsFile()}
                    className="px-2.5 py-1 rounded-xs bg-[#202954] border border-[#303a68] text-[#38bdf8] hover:bg-[#303a68] transition-colors cursor-pointer flex items-center gap-1"
                    title="Tải toàn bộ file log dạng JSON"
                  >
                    <Download className="w-3 h-3" />
                    <span>Xuất JSON</span>
                  </button>

                  <button
                    type="button"
                    onClick={clearAllLogs}
                    className="px-2.5 py-1 rounded-xs bg-red-950/30 border border-red-500/30 text-red-300 hover:bg-red-900/40 transition-colors cursor-pointer flex items-center gap-1"
                    title="Xóa toàn bộ nhật ký lỗi"
                  >
                    <Trash2 className="w-3 h-3" />
                    <span>Xóa</span>
                  </button>
                </div>
              </div>

              {/* Log List */}
              {isLoadingLogs ? (
                <div className="p-8 text-center rounded-sm bg-[#202954]/40 border border-[#303a68] text-[#38bdf8] text-xs font-mono">
                  Đang đồng bộ nhật ký lỗi từ hệ thống và client...
                </div>
              ) : errorLogs.length === 0 ? (
                <div className="p-8 text-center rounded-sm bg-[#202954]/40 border border-[#303a68] text-[#34a853] text-xs font-mono space-y-1">
                  <div className="font-bold">✓ HỆ THỐNG HOẠT ĐỘNG HOÀN HẢO</div>
                  <p className="text-[#a7b1d1]">Không có lỗi nào được ghi nhận từ cả máy chủ lẫn người dùng.</p>
                </div>
              ) : (
                <div className="space-y-2.5">
                  {errorLogs
                    .filter((item) => {
                      if (logFilter === 'system') return item.source === 'system'
                      if (logFilter === 'client') return item.source === 'client'
                      if (logFilter === 'critical') return item.level === 'critical'
                      return true
                    })
                    .map((item) => {
                      const isExpanded = expandedLogId === item.id
                      const isSystem = item.source === 'system'
                      const isCritical = item.level === 'critical'

                      return (
                        <div
                          key={item.id}
                          className={`p-3.5 rounded-sm border transition-all text-xs font-mono ${
                            isCritical
                              ? 'bg-[#180a0a] border-red-500/40 shadow-[0_0_15px_rgba(239,68,68,0.1)]'
                              : 'bg-[#171f45] border-[#303a68] hover:border-[#38bdf8]/40'
                          }`}
                        >
                          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-2">
                            <div className="flex flex-wrap items-center gap-2">
                              {/* Source Badge */}
                              <span
                                className={`text-[9px] px-1.5 py-0.5 rounded-xs font-bold border ${
                                  isSystem
                                    ? 'bg-[#38bdf8]/10 text-[#38bdf8] border-[#38bdf8]/30'
                                    : 'bg-[#10b981]/10 text-[#10b981] border-[#10b981]/30'
                                }`}
                              >
                                {isSystem ? 'HỆ THỐNG / SERVER' : 'NGƯỜI DÙNG / CLIENT'}
                              </span>

                              {/* Level Badge */}
                              <span
                                className={`text-[9px] px-1.5 py-0.5 rounded-xs font-bold ${
                                  item.level === 'critical'
                                    ? 'bg-red-500/20 text-red-400 border border-red-500/40'
                                    : item.level === 'warn'
                                    ? 'bg-amber-500/20 text-amber-300 border border-amber-500/40'
                                    : 'bg-rose-500/10 text-rose-300 border border-rose-500/20'
                                }`}
                              >
                                {item.level.toUpperCase()}
                              </span>

                              {/* Error Name */}
                              <span className="font-bold text-[#f8faff]">{item.name || 'Error'}</span>

                              {/* Endpoint / Path */}
                              {item.path && (
                                <span className="text-[11px] text-slate-400">
                                  [{item.method ? `${item.method} ` : ''}
                                  {item.path}]
                                </span>
                              )}
                            </div>

                            {/* Timestamp */}
                            <div className="text-[10px] text-[#8490b5] flex items-center gap-1.5">
                              <Clock className="w-3 h-3" />
                              <span>{new Date(item.timestamp).toLocaleString()}</span>
                            </div>
                          </div>

                          {/* Message Body */}
                          <div className="text-slate-300 text-xs mb-2 leading-relaxed break-words">
                            {item.message}
                          </div>

                          {/* Context Details (User / Hardware) */}
                          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[10px] text-[#a7b1d1] pt-2 border-t border-[#303a68]/70">
                            {item.userEmail && (
                              <span>
                                User: <strong className="text-slate-200">{item.userEmail}</strong> ({item.userRole || 'visitor'})
                              </span>
                            )}
                            {item.clientContext?.viewport && (
                              <span>Màn hình: {item.clientContext.viewport}</span>
                            )}
                            {item.clientContext?.effectiveTier && (
                              <span>Tier: {item.clientContext.effectiveTier.toUpperCase()}</span>
                            )}
                            {item.ip && <span>IP: {item.ip}</span>}

                            {/* Stack Trace Toggle */}
                            {item.stack && (
                              <button
                                type="button"
                                onClick={() => setExpandedLogId(isExpanded ? null : item.id)}
                                className="ml-auto text-[#38bdf8] hover:underline cursor-pointer flex items-center gap-1"
                              >
                                <span>{isExpanded ? 'Ẩn Stack Trace' : 'Chi tiết Stack Trace'}</span>
                                {isExpanded ? <ChevronDown className="w-3 h-3" /> : <ChevronRight className="w-3 h-3" />}
                              </button>
                            )}
                          </div>

                          {/* Expandable Stack Trace */}
                          {isExpanded && item.stack && (
                            <div className="mt-2.5 p-2.5 bg-[#080d24] rounded-xs border border-[#303a68] text-[10px] text-red-300 overflow-x-auto">
                              <pre className="whitespace-pre-wrap leading-tight">{item.stack}</pre>
                            </div>
                          )}
                        </div>
                      )
                    })}
                </div>
              )}
            </div>
          )}

          {/* Tab Content: Telemetry */}
          {activeTab === 'telemetry' && (
            <div className="p-4 rounded-sm bg-[#202954]/60 border border-[#303a68] space-y-4 text-xs font-mono text-[#dbe4ff]">
              <div className="font-bold text-[#38bdf8] uppercase">[ACTIVE_SYSTEM_CREDENTIALS]</div>
              <ul className="space-y-2 text-[#a7b1d1]">
                <li>• Quản trị viên: {SITE_CONFIG.author.name}</li>
                <li>• Email xác thực: {user?.email || SITE_CONFIG.admin.email}</li>
                <li>• Cơ sở hoạt động: {SITE_CONFIG.author.stationName} (Mã trạm: {SITE_CONFIG.author.stationCode})</li>
                <li>• Nền tảng học thuật: Đại học FPT, Cơ sở TP.HCM</li>
                <li>• Trạng thái Git Remote: {SITE_CONFIG.author.github}</li>
              </ul>
            </div>
          )}
        </div>

        {/* Modal Footer */}
        <div className="p-4 bg-[#0b102b] border-t border-[#303a68] flex items-center justify-between text-xs font-mono">
          <button
            type="button"
            onClick={() => signOutUser()}
            className="px-3 py-1.5 rounded-sm bg-red-950/30 hover:bg-red-900/40 text-red-300 border border-red-500/30 transition-colors cursor-pointer"
          >
            Đăng Xuất Quyền Admin
          </button>

          <button
            type="button"
            onClick={closeAdminModal}
            className="px-4 py-1.5 rounded-sm bg-[#202954] hover:bg-[#303a68] text-[#f8faff] transition-colors cursor-pointer"
          >
            Đóng Bảng Điều Khiển
          </button>
        </div>
      </div>
    </div>
  )
}

