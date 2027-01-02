import React, { useState } from 'react'
import { KeyRound, X, Lock, Mail, ArrowRight } from 'lucide-react'
import { useAuth } from '../context/AuthContext'

/**
 * AuthModal — Portal login resmi pengurus berbasis email & kata sandi (JWT).
 * Tidak ada fitur 1-klik beralih role / bypass session.
 * Donatur publik tetap dapat berdonasi tanpa wajib login.
 */
export default function AuthModal({ isOpen, onClose, onShowToast }) {
  const { login } = useAuth()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [errorMsg, setErrorMsg] = useState('')

  if (!isOpen) return null

  const handleLoginSubmit = async (e) => {
    e.preventDefault()
    setErrorMsg('')
    setSubmitting(true)
    const result = await login(email.trim(), password)
    setSubmitting(false)

    if (result.ok) {
      onShowToast?.(
        'Login Berhasil',
        `Selamat bertugas, ${result.user.name} (${result.user.role}).`
      )
      onClose()
    } else {
      setErrorMsg(result.message || 'Email atau kata sandi tidak valid.')
    }
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      className="fixed inset-0 z-50 grid place-items-center bg-slate-950/50 p-4 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md overflow-hidden rounded-3xl bg-white shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="bg-gradient-to-br from-emerald-800 to-forest p-6 text-white">
          <div className="flex items-start justify-between">
            <div className="grid h-10 w-10 place-items-center rounded-2xl bg-white/10 backdrop-blur-sm">
              <KeyRound size={20} className="text-white" />
            </div>
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl p-1 text-white/70 hover:bg-white/10 hover:text-white"
            >
              <X size={18} />
            </button>
          </div>
          <h3 className="mt-4 text-xl font-black">Portal Masuk Pengurus</h3>
          <p className="mt-1 text-xs text-emerald-100">
            Khusus pengurus terdaftar. Donatur publik tidak perlu login untuk bersedekah.
          </p>
        </div>

        <form onSubmit={handleLoginSubmit} className="space-y-4 p-6 text-xs">
          {errorMsg && (
            <div className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-rose-700 font-semibold">
              {errorMsg}
            </div>
          )}

          <div>
            <label className="block font-bold text-ink mb-1">Email Pengurus</label>
            <div className="relative">
              <Mail size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="nama@kitasedekah.id"
                className="w-full rounded-xl border border-slate-200 py-2.5 pl-9 pr-3 outline-none focus:border-forest"
              />
            </div>
          </div>

          <div>
            <label className="block font-bold text-ink mb-1">Kata Sandi</label>
            <div className="relative">
              <Lock size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Masukkan kata sandi"
                className="w-full rounded-xl border border-slate-200 py-2.5 pl-9 pr-3 outline-none focus:border-forest"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-forest py-3 font-extrabold text-white shadow-md hover:bg-forest/90 disabled:opacity-60"
          >
            <span>{submitting ? 'Memverifikasi...' : 'Masuk dengan Akun Resmi'}</span>
            <ArrowRight size={14} />
          </button>
        </form>
      </div>
    </div>
  )
}
