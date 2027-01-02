import React, { useState, useMemo, useEffect, useCallback, useRef } from 'react'
import { Routes, Route, Navigate, useLocation } from 'react-router-dom'
import { CheckCircle2, X } from 'lucide-react'

// Data & API
import {
  initialUsers,
  programs as seedPrograms,
  donations as seedDonations,
  distributions as seedDistributions,
  activities as seedActivities,
  articles as seedArticles,
  rupiah
} from './data'
import { donationApi, getDefaultAdminRoute, normalizeRole, publicApi, userApi } from './services/api'

// Auth
import { useAuth } from './context/AuthContext'
import ProtectedRoute from './guards/ProtectedRoute'

// Layout
import AdminLayout from './layouts/AdminLayout'

// Pages — Publik (Modul Donasi & Gateway)
import DonationPage from './pages/public/DonationPage'
import PaymentPage from './pages/public/PaymentPage'
import InvoicePage from './pages/public/InvoicePage'
import ProgramDetailPage from './pages/public/ProgramDetailPage'

// Pages — Admin
import LoginPage from './pages/admin/LoginPage'
import DashboardKeuangan from './pages/admin/DashboardKeuangan'
import DashboardKonten from './pages/admin/DashboardKonten'
import BeritaCerita from './pages/admin/BeritaCerita'
import GaleriFoto from './pages/admin/GaleriFoto'
import VerifikasiTransfer from './pages/admin/VerifikasiTransfer'

// Modules lama (dipertahankan, akan di-refactor bertahap per modul)
import UserManagementModule from './components/UserManagementModule'
import ProgramsModule from './components/ProgramsModule'
import TransactionsGatewayModule from './components/TransactionsGatewayModule'
import TransparencyModule from './components/TransparencyModule'
import DashboardAnalyticsModule from './components/DashboardAnalyticsModule'
import LandingPageModule from './components/LandingPageModule'

const money = (n) => rupiah(n).replace(',00', '')

export default function App() {
  const { currentUser, logout } = useAuth()
  const location = useLocation()
  const wasInAdminRef = useRef(false)

  // Jika tab yang sedang login admin berpindah keluar dari /admin/* (misal klik tombol Back browser ke / atau /login),
  // akhiri sesi secara otomatis agar klik Forward (->) tidak bisa kembali masuk ke admin tanpa login ulang.
  useEffect(() => {
    const isAdminRoute = location.pathname.startsWith('/admin')
    if (isAdminRoute && currentUser) {
      wasInAdminRef.current = true
    } else if (!isAdminRoute && wasInAdminRef.current) {
      wasInAdminRef.current = false
      logout({ broadcast: false })
    }
  }, [location.pathname, currentUser, logout])

  // Shared reactive state (diteruskan ke modul lama)
  const [users, setUsers] = useState(initialUsers)
  const [programs, setPrograms] = useState(seedPrograms)
  const [donations, setDonations] = useState(seedDonations)
  const [distributions, setDistributions] = useState(seedDistributions)
  const [activities, setActivities] = useState(seedActivities)
  const [articles, setArticles] = useState(seedArticles)
  const [toast, setToast] = useState(null)

  const showToast = (title, message) => {
    setToast({ title, message })
    setTimeout(() => setToast(null), 4500)
  }

  const refreshPublicData = useCallback(async () => {
    try {
      const [progRes, distRes, actRes, artRes] = await Promise.all([
        publicApi.programs(),
        publicApi.distributions(),
        publicApi.activities(),
        publicApi.articles(),
      ])
      if (Array.isArray(progRes.data)) setPrograms(progRes.data)
      if (Array.isArray(distRes.data)) setDistributions(distRes.data)
      if (Array.isArray(actRes.data)) setActivities(actRes.data)
      if (Array.isArray(artRes.data)) setArticles(artRes.data)
    } catch {
      // Tetap gunakan fallback data lokal jika backend belum dijalankan
    }
  }, [])

  useEffect(() => {
    refreshPublicData()
  }, [refreshPublicData])

  useEffect(() => {
    if (!currentUser) {
      setUsers([])
      return
    }
    const role = normalizeRole(currentUser.role)

    if (role === 'super_admin') {
      userApi.list()
        .then((res) => {
          if (Array.isArray(res.data)) setUsers(res.data)
        })
        .catch(() => {})
    } else {
      setUsers([])
    }

    if (role === 'Admin Sedekah' || role === 'super_admin') {
      donationApi.list()
        .then((res) => {
          if (Array.isArray(res.data)) setDonations(res.data)
        })
        .catch(() => {})
    }

    if (role === 'Admin Konten' || role === 'super_admin') {
      publicApi.articles()
        .then((res) => {
          if (Array.isArray(res.data)) setArticles(res.data)
        })
        .catch(() => {})
    }
  }, [currentUser])

  const pendingCount = useMemo(
    () => donations.filter((d) => d.status === 'Menunggu').length,
    [donations]
  )

  const handleVerifyDonation = async (donationId, newStatus, options = {}) => {
    try {
      let updatedDonation = null
      if (options.isPublicSimulate) {
        const action = newStatus === 'Terverifikasi' ? 'settlement' : 'expired'
        const res = await donationApi.simulatePayment(donationId, action)
        updatedDonation = res.data
      } else {
        const res = await donationApi.verify(donationId, newStatus, options.rejectionReason || null)
        updatedDonation = res.data
      }

      if (updatedDonation) {
        setDonations((prev) => {
          const exists = prev.some((d) => d.id === updatedDonation.id)
          return exists
            ? prev.map((d) => (d.id === updatedDonation.id ? updatedDonation : d))
            : [updatedDonation, ...prev]
        })
        await refreshPublicData()
      }

      if (newStatus === 'Terverifikasi') {
        showToast('Verifikasi Berhasil', `Transaksi ${donationId} disetujui.`)
      } else {
        showToast('Transaksi Ditolak', `Transaksi ${donationId} telah ditandai Ditolak.`)
      }
      return updatedDonation
    } catch (error) {
      showToast('Gagal Memproses', error.message || `Gagal memproses transaksi ${donationId}.`)
      throw error
    }
  }

  const handleAddDonation = async (newDonation) => {
    try {
      const isManualAdmin = newDonation.status === 'Terverifikasi'
      const res = isManualAdmin
        ? await donationApi.createManual(newDonation)
        : await donationApi.createPublic(newDonation)
      const created = res.data
      setDonations((prev) => [created, ...prev])
      if (created.status === 'Terverifikasi') {
        await refreshPublicData()
      }
      return created
    } catch (error) {
      showToast('Gagal Membuat Donasi', error.message || 'Terjadi kesalahan saat menyimpan donasi.')
      return null
    }
  }

  const handleDonationSynced = async (updatedDonation) => {
    if (!updatedDonation?.id) return
    setDonations((prev) => {
      const exists = prev.some((d) => d.id === updatedDonation.id)
      return exists
        ? prev.map((d) => (d.id === updatedDonation.id ? updatedDonation : d))
        : [updatedDonation, ...prev]
    })
    if (updatedDonation.status === 'Terverifikasi') {
      await refreshPublicData()
    }
  }

  // Props umum untuk AdminLayout (toast)
  const layoutProps = {
    toast,
    onDismissToast: () => setToast(null)
  }

  return (
    <>
      <Routes>
        {/* ── Halaman Publik ── */}
        <Route
          path="/"
          element={
            <LandingPageModule
              programs={programs}
              distributions={distributions}
              activities={activities}
              donations={donations}
              onAddDonation={handleAddDonation}
              onBackToAdmin={() => {}}
              onShowToast={showToast}
            />
          }
        />

        {/* ── Modul Donasi & Pembayaran Publik ── */}
        <Route
          path="/donasi"
          element={
            <DonationPage
              programs={programs}
              donations={donations}
              onAddDonation={handleAddDonation}
              onDonationSynced={handleDonationSynced}
              onShowToast={showToast}
            />
          }
        />
        <Route
          path="/program/:programId"
          element={
            <ProgramDetailPage
              programs={programs}
              donations={donations}
              distributions={distributions}
              onShowToast={showToast}
            />
          }
        />
        <Route
          path="/bayar/:trxId"
          element={
            <PaymentPage
              donations={donations}
              onVerifyDonation={handleVerifyDonation}
              onDonationSynced={handleDonationSynced}
              onShowToast={showToast}
            />
          }
        />
        <Route
          path="/nota/:trxId"
          element={
            <InvoicePage
              donations={donations}
              onShowToast={showToast}
            />
          }
        />

        {/* ── Login Admin ── */}
      <Route path="/login" element={<LoginPage />} />
      <Route
        path="/admin/login"
        element={<Navigate to="/login" replace />}
      />

      {/* ── Admin Shell (semua route admin terlindungi) ── */}
      <Route
        path="/admin"
        element={
          <ProtectedRoute>
            <AdminLayout {...layoutProps} />
          </ProtectedRoute>
        }
      >
        {/* Redirect /admin → dashboard sesuai role */}
        <Route
          index
          element={
            <Navigate to={getDefaultAdminRoute(currentUser?.role)} replace />
          }
        />

        {/* Dashboard Keuangan — Admin Sedekah & Super Admin */}
        <Route
          path="dashboard-keuangan"
          element={
            <ProtectedRoute allowedRoles={['Admin Sedekah', 'super_admin']}>
              <DashboardKeuangan />
            </ProtectedRoute>
          }
        />

        {/* Dashboard Konten — Admin Konten & Super Admin */}
        <Route
          path="dashboard-konten"
          element={
            <ProtectedRoute allowedRoles={['Admin Konten', 'super_admin']}>
              <DashboardKonten />
            </ProtectedRoute>
          }
        />

        {/* ── Dashboard Analytics & Tugas Lintas Admin (Hanya Super Admin) ── */}
        <Route
          path="dashboard"
          element={
            <ProtectedRoute allowedRoles={['super_admin']}>
              <DashboardAnalyticsModule
                programs={programs}
                donations={donations}
                distributions={distributions}
                users={users}
                onVerifyDonation={handleVerifyDonation}
                onShowToast={showToast}
              />
            </ProtectedRoute>
          }
        />
        <Route
          path="super-admin"
          element={
            <ProtectedRoute allowedRoles={['super_admin']}>
              <DashboardAnalyticsModule
                programs={programs}
                donations={donations}
                distributions={distributions}
                users={users}
                onVerifyDonation={handleVerifyDonation}
                onShowToast={showToast}
              />
            </ProtectedRoute>
          }
        />
        {/* ── Menu Admin Sedekah ── */}
        <Route
          path="transaksi"
          element={
            <ProtectedRoute allowedRoles={['Admin Sedekah', 'super_admin']}>
              <TransactionsGatewayModule
                donations={donations}
                setDonations={setDonations}
                onAddDonation={handleAddDonation}
                onVerifyDonation={handleVerifyDonation}
                onDonationSynced={handleDonationSynced}
                programs={programs}
                onShowToast={showToast}
              />
            </ProtectedRoute>
          }
        />
        <Route
          path="verifikasi"
          element={<Navigate to="/admin/transaksi?tab=verification" replace />}
        />
        <Route
          path="laporan"
          element={
            <ProtectedRoute allowedRoles={['Admin Sedekah', 'super_admin']}>
              <TransparencyModule
                distributions={distributions}
                setDistributions={setDistributions}
                programs={programs}
                donations={donations}
                onShowToast={showToast}
              />
            </ProtectedRoute>
          }
        />

        {/* ── Pengelolaan Program Donasi (Admin Konten & Super Admin) ── */}
        <Route
          path="program"
          element={
            <ProtectedRoute allowedRoles={['Admin Konten', 'super_admin']}>
              <ProgramsModule
                programs={programs}
                setPrograms={setPrograms}
                donations={
                  normalizeRole(currentUser?.role) === 'Admin Konten' ? [] : donations
                }
                hideDonorWidget={normalizeRole(currentUser?.role) === 'Admin Konten'}
                onShowToast={showToast}
              />
            </ProtectedRoute>
          }
        />
        <Route
          path="berita"
          element={
            <ProtectedRoute allowedRoles={['Admin Konten', 'super_admin']}>
              <BeritaCerita
                articles={articles}
                setArticles={setArticles}
                onShowToast={showToast}
                currentUser={currentUser}
              />
            </ProtectedRoute>
          }
        />
        <Route
          path="galeri"
          element={
            <ProtectedRoute allowedRoles={['Admin Konten', 'super_admin']}>
              <GaleriFoto
                activities={activities}
                setActivities={setActivities}
                programs={programs}
                onShowToast={showToast}
              />
            </ProtectedRoute>
          }
        />

        {/* Manajemen Pengurus — Hanya Super Admin */}
        <Route
          path="users"
          element={
            <ProtectedRoute allowedRoles={['super_admin']}>
              <UserManagementModule
                users={users}
                setUsers={setUsers}
                currentUser={currentUser}
                donations={donations}
                onShowToast={showToast}
              />
            </ProtectedRoute>
          }
        />

        {/* Direktori Donatur (CRM Audit) — Admin Sedekah & Super Admin (Admin Konten diblokir) */}
        <Route
          path="donors"
          element={
            <ProtectedRoute allowedRoles={['Admin Sedekah', 'super_admin']}>
              <UserManagementModule
                users={users}
                setUsers={setUsers}
                currentUser={currentUser}
                donations={donations}
                onShowToast={showToast}
                defaultTab="donor-directory"
                donorOnly={true}
              />
            </ProtectedRoute>
          }
        />
      </Route>

      {/* Fallback — redirect ke halaman utama */}
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>

    {/* Global Toast Notification */}
    {toast && (
      <div className="fixed bottom-5 right-5 z-50 flex items-start gap-3 rounded-2xl border border-emerald-300 bg-white p-4 shadow-xl shadow-emerald-950/10 animate-fade-in max-w-sm">
        <CheckCircle2 className="h-5 w-5 text-forest shrink-0 mt-0.5" />
        <div className="flex-1 text-xs">
          <p className="font-bold text-ink">{toast.title}</p>
          <p className="text-muted mt-0.5 leading-relaxed">{toast.message}</p>
        </div>
        <button
          type="button"
          onClick={() => setToast(null)}
          className="text-slate-400 hover:text-slate-600 transition"
        >
          <X size={15} />
        </button>
      </div>
    )}
  </>
)
}
