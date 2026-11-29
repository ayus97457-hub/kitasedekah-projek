import React, { createContext, useContext, useState } from 'react'
import { adminUsers } from '../data'

const AuthContext = createContext(null)

export function AuthProvider({ children }) {
  // null = belum login
  const [currentUser, setCurrentUser] = useState(null)

  /**
   * Login: cocokkan email + password dari daftar adminUsers.
   * Kembalikan { ok: true, user } atau { ok: false, message }.
   */
  const login = (email, password) => {
    const found = adminUsers.find(
      (u) => u.email === email && u.password === password
    )
    if (!found) {
      return { ok: false, message: 'Email atau kata sandi salah.' }
    }
    setCurrentUser(found)
    return { ok: true, user: found }
  }

  const logout = () => setCurrentUser(null)

  /** Helper: cek apakah role user sesuai */
  const hasRole = (role) => currentUser?.role === role

  const value = { currentUser, setCurrentUser, login, logout, hasRole }

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

/** Hook shortcut */
export function useAuth() {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth harus digunakan di dalam AuthProvider')
  return ctx
}
