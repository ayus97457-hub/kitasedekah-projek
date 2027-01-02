import React, { useEffect, useState } from 'react'
import { Outlet, NavLink } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import { getAuthToken, normalizeRole } from '../services/api'
import {
  Leaf, LayoutDashboard, HeartHandshake, Landmark, FileChartColumn,
  Globe, Menu, X, LogOut, Bell, CheckCircle2, Newspaper, ImageIcon, Users, ShieldCheck
} from 'lucide-react'

// Menu per role
const MENU_SUPER_ADMIN = [
  {
    to: '/admin/dashboard',
    label: 'Dashboard Super Admin',
    icon: ShieldCheck
  },
  {
    to: '/admin/users',
    label: 'Manajemen Pengurus',
    icon: Users
  },
  {
    to: '/admin/donors',
    label: 'Direktori Donatur',
    icon: HeartHandshake
  },
  {
    to: '/admin/transaksi',
    label: 'Transaksi & Payment Gateway',
    icon: Landmark
  },
  {
    to: '/admin/laporan',
    label: 'Penyaluran & Transparansi',
    icon: FileChartColumn
  },
  {
    to: '/admin/program',
    label: 'Program Donasi',
    icon: LayoutDashboard
  },
  {
    to: '/admin/berita',
    label: 'Kabar & Cerita',
    icon: Newspaper
  },
  {
    to: '/admin/galeri',
    label: 'Galeri Dokumentasi',
    icon: ImageIcon
  }
]

const MENU_SEDEKAH = [
  {
    to: '/admin/dashboard-keuangan',
    label: 'Dashboard Keuangan',
    icon: LayoutDashboard
  },
  {
    to: '/admin/transaksi',
    label: 'Transaksi & Payment Gateway',
    icon: Landmark
  },
  {
    to: '/admin/laporan',
    label: 'Penyaluran & Transparansi',
    icon: FileChartColumn
  },
  {
    to: '/admin/donors',
    label: 'Direktori Donatur',
    icon: Users
  }
]

const MENU_KONTEN = [
  {
    to: '/admin/dashboard-konten',
    label: 'Dashboard Konten',
    icon: LayoutDashboard
  },
  {
    to: '/admin/program',
    label: 'Program Donasi',
    icon: HeartHandshake
  },
  {
    to: '/admin/berita',
    label: 'Kabar & Cerita',
    icon: Newspaper
  },
  {
    to: '/admin/galeri',
    label: 'Galeri Dokumentasi',
    icon: ImageIcon
  }
]

function NavItem({ item }) {
  const Icon = item.icon
  return (
    <NavLink
      to={item.to}
      end
      className={({ isActive }) =>
        `group flex w-full items-center justify-between rounded-xl px-3 py-2.5 text-left text-xs font-semibold transition ${
          isActive
            ? 'bg-forest text-white shadow-md shadow-emerald-900/15'
            : 'text-slate-600 hover:bg-slate-50 hover:text-ink'
        }`
      }
    >
      {({ isActive }) => (
        <>
          <div className="flex items-center gap-2.5 min-w-0">
            <div
              className={`grid h-8 w-8 place-items-center rounded-lg transition ${
                isActive
                  ? 'bg-white/20 text-white'
                  : 'bg-slate-100 text-slate-500 group-hover:bg-emerald-50 group-hover:text-forest'
              }`}
            >
              <Icon size={16} />
            </div>
            <div className="truncate">
              <p className={`font-bold leading-tight ${isActive ? 'text-white' : 'text-slate-800'}`}>
                {item.label}
              </p>
            </div>
          </div>
        </>
      )}
    </NavLink>
  )
}

export default function AdminLayout({
  // state data dari App.jsx (diteruskan via context atau props)
  toast,
  onDismissToast
}) {
  const { currentUser, logout, verifyActiveSession } = useAuth()
  const [mobileOpen, setMobileOpen] = useState(false)

  useEffect(() => {
    const handlePageShow = async (event) => {
      if (event.persisted || !getAuthToken()) {
        const ok = await verifyActiveSession()
        if (!ok) {
          window.location.replace('/login')
        }
      }
    }
    window.addEventListener('pageshow', handlePageShow)
    return () => window.removeEventListener('pageshow', handlePageShow)
  }, [verifyActiveSession])

  const role = normalizeRole(currentUser?.role)
  const menu =
    role === 'super_admin'
      ? MENU_SUPER_ADMIN
      : role === 'Admin Sedekah'
        ? MENU_SEDEKAH
        : MENU_KONTEN

  const roleSectionLabel =
    role === 'super_admin'
      ? 'Menu Super Admin'
      : role === 'Admin Sedekah'
        ? 'Menu Keuangan'
        : 'Menu Konten'

  const handleLogout = async () => {
    await logout({ broadcast: true })
    window.location.replace('/login')
  }

  return (
    <div className="min-h-screen bg-[#f7faf7] text-ink antialiased">
      {/* Mobile backdrop */}
      {mobileOpen && (
        <button
          aria-label="Tutup menu navigasi"
          onClick={() => setMobileOpen(false)}
          className="fixed inset-0 z-40 bg-slate-950/40 backdrop-blur-xs lg:hidden"
        />
      )}

      {/* Sidebar */}
      <aside
        className={`fixed inset-y-0 left-0 z-50 flex w-[272px] flex-col border-r border-emerald-950/5 bg-white transition-transform duration-200 lg:translate-x-0 ${
          mobileOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        {/* Brand */}
        <div className="flex h-[72px] items-center justify-between border-b border-slate-100 px-5">
          <div className="flex items-center">
            <img
              src="/kitasedekah-logo.png"
              alt="Kitasedekah.id Logo"
              className="h-8 max-w-[170px] object-contain"
            />
          </div>
          <button
            type="button"
            onClick={() => setMobileOpen(false)}
            className="text-slate-400 lg:hidden"
            aria-label="Tutup menu"
          >
            <X size={18} />
          </button>
        </div>

        {/* User session bar */}
        <div className="mx-4 mt-4 rounded-2xl bg-gradient-to-r from-emerald-50 via-mint/40 to-white p-3 border border-emerald-100/80">
          <div className="flex items-center gap-2.5">
            <img
              src={currentUser?.avatar}
              alt={currentUser?.name}
              className="h-9 w-9 rounded-xl object-cover border border-emerald-200"
            />
            <div className="flex-1 min-w-0">
              <p className="text-xs font-bold text-ink truncate">{currentUser?.name}</p>
              <p className="text-[10px] text-forest font-semibold">{currentUser?.role}</p>
            </div>
          </div>
        </div>

        {/* Role label */}
        <p className="px-7 pb-1 pt-5 text-[10px] font-bold tracking-[.14em] text-slate-400 uppercase">
          {roleSectionLabel}
        </p>

        {/* Nav items */}
        <nav className="flex-1 overflow-y-auto px-3 space-y-1">
          {menu.map((item) => (
            <NavItem key={item.to} item={item} />
          ))}
        </nav>

        {/* Footer: link publik + logout */}
        <div className="p-4 space-y-2 border-t border-slate-100">
          <a
            href="/"
            target="_blank"
            rel="noopener noreferrer"
            className="flex w-full items-center justify-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50/60 py-2.5 text-xs font-bold text-forest transition hover:bg-emerald-100"
          >
            <Globe size={14} />
            <span>Lihat Website Publik</span>
          </a>
          <button
            type="button"
            onClick={handleLogout}
            className="flex w-full items-center justify-center gap-2 rounded-xl border border-slate-200 py-2.5 text-xs font-semibold text-slate-500 transition hover:border-red-200 hover:bg-red-50 hover:text-red-600"
          >
            <LogOut size={14} />
            <span>Keluar</span>
          </button>
        </div>
      </aside>

      {/* Main content */}
      <div className="min-h-screen lg:pl-[272px]">
        {/* Top header */}
        <header className="sticky top-0 z-20 flex min-h-[72px] items-center justify-between border-b border-slate-200/70 bg-[#f7faf7]/95 px-4 backdrop-blur-md sm:px-8">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              aria-label="Buka menu navigasi"
              className="rounded-xl border border-slate-200 bg-white p-2 text-slate-600 lg:hidden shadow-xs"
            >
              <Menu size={18} />
            </button>
            <div>
              <div className="text-[10px] font-bold uppercase tracking-[.16em] text-forest">
                Kitasedekah.id · Panel {currentUser?.role}
              </div>
              <h1 className="text-lg font-black tracking-tight text-ink sm:text-xl">
                Panel Admin
              </h1>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <button
              type="button"
              aria-label="Notifikasi"
              className="relative rounded-xl border border-slate-200 bg-white p-2 text-slate-500 shadow-xs hover:text-forest transition"
            >
              <Bell size={16} />
            </button>
          </div>
        </header>

        {/* Page content (dari child route) */}
        <main className="mx-auto max-w-[1500px] p-4 sm:p-6 lg:p-8">
          <Outlet />
        </main>
      </div>

      {/* Toast notification */}
      {toast && (
        <aside
          aria-live="polite"
          className="fixed bottom-6 right-6 z-50 flex items-center gap-3 rounded-2xl border border-emerald-200 bg-white px-4 py-3 shadow-2xl"
        >
          <div className="grid h-8 w-8 place-items-center rounded-xl bg-emerald-50 text-forest">
            <CheckCircle2 size={18} />
          </div>
          <div>
            <p className="text-xs font-bold text-ink">{toast.title}</p>
            <p className="text-[11px] text-muted">{toast.message}</p>
          </div>
          <button
            type="button"
            onClick={onDismissToast}
            className="ml-2 rounded-lg p-1 text-slate-400 hover:bg-slate-100"
          >
            <X size={14} />
          </button>
        </aside>
      )}
    </div>
  )
}
