import React, { useEffect, useState } from 'react'
import { useNavigate, useLocation } from 'react-router-dom'
import { useAuth } from '../../context/AuthContext'
import { getDefaultAdminRoute } from '../../services/api'
import { Mail, Lock, Eye, EyeOff, LogIn, ShieldAlert } from 'lucide-react'

export default function LoginPage() {
  const { login } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()

  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [showPass, setShowPass] = useState(false)
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)
  const [emailEditable, setEmailEditable] = useState(false)
  const [passEditable, setPassEditable] = useState(false)

  // Reset form saat mount atau dipulihkan via tombol Back/Forward browser agar tidak terisi otomatis
  useEffect(() => {
    const resetFields = () => {
      setEmail('')
      setPassword('')
      setShowPass(false)
      setError('')
      setEmailEditable(false)
      setPassEditable(false)
    }

    resetFields()

    const handlePageShow = () => resetFields()
    const handlePopState = () => resetFields()

    window.addEventListener('pageshow', handlePageShow)
    window.addEventListener('popstate', handlePopState)
    return () => {
      window.removeEventListener('pageshow', handlePageShow)
      window.removeEventListener('popstate', handlePopState)
    }
  }, [location.key])

  // Tujuan sebelum redirect (jika ada)
  const from = location.state?.from?.pathname || null

  const handleSubmit = async (e) => {
    e.preventDefault()
    setError('')
    setLoading(true)

    const result = await login(email.trim(), password)
    setLoading(false)

    if (!result.ok) {
      setError(result.message)
      return
    }

    const user = result.user
    setEmail('')
    setPassword('')
    // Redirect sesuai role, atau ke halaman yang dituju sebelumnya
    const destination = from || getDefaultAdminRoute(user.role)

    navigate(destination, { replace: true })
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-emerald-50 via-white to-mint/30 flex items-center justify-center px-4">
      <div className="w-full max-w-sm">
        {/* Card */}
        <div className="rounded-3xl border border-slate-200 bg-white p-8 shadow-xl shadow-slate-200/60">
          {/* Logo */}
          <div className="mb-6 flex flex-col items-center gap-2 border-b border-slate-100 pb-6">
            <img
              src="/kitasedekah-logo.png"
              alt="Kitasedekah.id Logo"
              className="h-11 max-w-[220px] object-contain"
            />
            <p className="text-[11px] font-semibold uppercase tracking-widest text-slate-400">
              Portal Admin Internal
            </p>
          </div>

          <h1 className="mb-1 text-xl font-black text-ink">Masuk ke Panel Admin</h1>
          <p className="mb-6 text-xs text-muted">
            Hanya untuk Super Admin, Admin Sedekah, &amp; Admin Konten yang terdaftar.
          </p>

          {error && (
            <div className="mb-4 flex items-center gap-2 rounded-xl border border-red-200 bg-red-50 px-3 py-2.5 text-xs text-red-600">
              <ShieldAlert size={14} className="shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} autoComplete="off" noValidate className="space-y-4">
            {/* Email */}
            <div>
              <label htmlFor="login-email" className="mb-1.5 block text-xs font-semibold text-ink">
                Email
              </label>
              <div className="relative">
                <Mail size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                <input
                  id="login-email"
                  name="ks_staff_email"
                  type="email"
                  autoComplete="off"
                  readOnly={!emailEditable}
                  onFocus={() => setEmailEditable(true)}
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="admin@kitasedekah.id"
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2.5 pl-9 pr-4 text-sm text-ink placeholder:text-slate-300 focus:border-forest focus:outline-none focus:ring-2 focus:ring-emerald-100"
                />
              </div>
            </div>

            {/* Password */}
            <div>
              <label htmlFor="login-password" className="mb-1.5 block text-xs font-semibold text-ink">
                Kata Sandi
              </label>
              <div className="relative">
                <Lock size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                <input
                  id="login-password"
                  name="ks_staff_secret"
                  type={showPass ? 'text' : 'password'}
                  autoComplete="new-password"
                  readOnly={!passEditable}
                  onFocus={() => setPassEditable(true)}
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Kata sandi"
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2.5 pl-9 pr-10 text-sm text-ink placeholder:text-slate-300 focus:border-forest focus:outline-none focus:ring-2 focus:ring-emerald-100"
                />
                <button
                  type="button"
                  onClick={() => setShowPass((v) => !v)}
                  aria-label={showPass ? 'Sembunyikan kata sandi' : 'Tampilkan kata sandi'}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-forest"
                >
                  {showPass ? <EyeOff size={15} /> : <Eye size={15} />}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-forest py-3 text-sm font-bold text-white shadow-md shadow-emerald-900/20 transition hover:bg-emerald-700 disabled:opacity-60"
            >
              {loading ? (
                <span className="h-4 w-4 animate-spin rounded-full border-2 border-white border-t-transparent" />
              ) : (
                <LogIn size={15} />
              )}
              {loading ? 'Memverifikasi…' : 'Masuk'}
            </button>
          </form>
        </div>

        <p className="mt-6 text-center text-[11px] text-slate-400">
          © 2026 Kitasedekah.id · Sistem Internal — Bukan untuk publik
        </p>
      </div>
    </div>
  )
}
