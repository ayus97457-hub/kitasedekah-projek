import React, { useState, useMemo } from 'react'
import {
  Users, ShieldCheck, CheckCircle2, Search,
  Pencil, KeyRound, Phone, Mail, UserCheck, AlertCircle,
  Check, ArrowRight, Lock, Eye, EyeOff, Heart,
  FileText, MapPin, Sparkles, LogIn, ExternalLink, HelpCircle
} from 'lucide-react'
import { rupiah, seedDonors } from '../data'

const money = (n) => rupiah(n).replace(',00', '')

export default function UserManagementModule({
  users,
  setUsers,
  currentUser,
  setCurrentUser,
  donations,
  onShowToast
}) {
  // Main view tabs: 'roles' | 'donor-directory' | 'auth-portal'
  const [activeSubTab, setActiveSubTab] = useState('roles')

  // Search state for Roles tab
  const [query, setQuery] = useState('')
  const [showEditModal, setShowEditModal] = useState(false)
  const [editingUser, setEditingUser] = useState(null)

  // Form state for Edit Admin
  const [formData, setFormData] = useState({
    name: '',
    email: '',
    phone: '',
    role: 'Admin Sedekah',
    status: 'Aktif',
    address: '',
    bio: ''
  })

  // Donor Directory state (CRM data donatur tanpa login)
  const [donorsList, setDonorsList] = useState(seedDonors)
  const [selectedDonorId, setSelectedDonorId] = useState(seedDonors[0]?.id || '')

  // Auth Portal Simulator State (Hanya untuk 2 Pengurus Resmi)
  const [authView, setAuthView] = useState('login') // 'login' | 'forgot'
  const [loginEmail, setLoginEmail] = useState(currentUser?.email || 'ahmad.fauzi@kitasedekah.id')
  const [loginPassword, setLoginPassword] = useState('demo123')
  const [showPass, setShowPass] = useState(false)

  // Forgot password flow
  const [forgotStep, setForgotStep] = useState(1) // 1: input email, 2: input OTP, 3: new password, 4: success
  const [forgotEmail, setForgotEmail] = useState('')
  const [otpCode, setOtpCode] = useState('')
  const [newPassword, setNewPassword] = useState('')

  // Filtered users (Hanya 2 Aktor Pengurus)
  const filteredUsers = useMemo(() => {
    return users.filter((u) => {
      const text = `${u.name} ${u.email} ${u.role} ${u.phone || ''} ${u.address || ''}`.toLowerCase()
      return text.includes(query.toLowerCase())
    })
  }, [users, query])

  // Active Donor Profile data
  const currentDonorProfile = useMemo(() => {
    return donorsList.find((d) => d.id === selectedDonorId) || donorsList[0]
  }, [donorsList, selectedDonorId])

  // Donor's personal donation history
  const donorDonations = useMemo(() => {
    if (!currentDonorProfile) return []
    return donations.filter((d) =>
      d.donor.toLowerCase().includes(currentDonorProfile.name.toLowerCase())
    )
  }, [donations, currentDonorProfile])

  const donorTotalDonated = useMemo(() => {
    return donorDonations
      .filter((d) => d.status === 'Terverifikasi')
      .reduce((sum, d) => sum + (d.amount || 0), currentDonorProfile?.totalDonated || 0)
  }, [donorDonations, currentDonorProfile])

  // Open Edit User Modal
  const handleOpenEdit = (user) => {
    setEditingUser(user)
    setFormData({
      name: user.name,
      email: user.email,
      phone: user.phone || '',
      role: user.role,
      status: user.status,
      address: user.address || '',
      bio: user.bio || ''
    })
    setShowEditModal(true)
  }

  // Toggle user active status
  const handleToggleStatus = (userId) => {
    setUsers((prev) =>
      prev.map((u) => {
        if (u.id === userId) {
          const newStatus = u.status === 'Aktif' ? 'Nonaktif' : 'Aktif'
          onShowToast('Status Pengguna', `${u.name} kini berstatus ${newStatus}.`)
          return { ...u, status: newStatus }
        }
        return u
      })
    )
  }

  // Switch current active user
  const handleSwitchUser = (user) => {
    setCurrentUser(user)
    setLoginEmail(user.email)
    onShowToast('Sesi Berubah', `Sekarang Anda aktif sebagai ${user.name} (${user.role}).`)
  }

  // Submit Edit User
  const handleSubmitUser = (e) => {
    e.preventDefault()
    if (!formData.name || !formData.email) {
      onShowToast('Validasi Gagal', 'Mohon isi nama lengkap dan alamat email.')
      return
    }

    if (editingUser) {
      setUsers((prev) =>
        prev.map((u) => (u.id === editingUser.id ? { ...u, ...formData } : u))
      )
      if (currentUser?.id === editingUser.id) {
        setCurrentUser((prev) => ({ ...prev, ...formData }))
      }
      onShowToast('Sukses', `Data pengurus ${formData.name} berhasil diperbarui.`)
    }
    setShowEditModal(false)
  }

  // Submit Donor Profile Update
  const handleUpdateDonorProfile = (e) => {
    e.preventDefault()
    setDonorsList((prev) =>
      prev.map((d) => (d.id === currentDonorProfile.id ? { ...d, ...currentDonorProfile } : d))
    )
    onShowToast('Data Donatur Disimpan', `Informasi donatur ${currentDonorProfile.name} berhasil diperbarui.`)
  }

  // Authentication: Handle Login Submit (Pengurus)
  const handleLoginSubmit = (e) => {
    e.preventDefault()
    const found = users.find((u) => u.email.toLowerCase() === loginEmail.toLowerCase())
    if (found) {
      setCurrentUser(found)
      onShowToast('Login Berhasil', `Selamat bertugas, ${found.name} (${found.role}).`)
    } else {
      onShowToast('Login Gagal', 'Alamat email pengurus tidak ditemukan dalam sistem.')
    }
  }

  // Authentication: Handle Forgot Password
  const handleSendResetLink = (e) => {
    e.preventDefault()
    if (!forgotEmail) {
      onShowToast('Peringatan', 'Masukkan alamat email pengurus Anda.')
      return
    }
    setOtpCode('829140')
    setForgotStep(2)
    onShowToast('Kode OTP Terkirim', `Kode verifikasi dikirim ke ${forgotEmail} (Kode demo: 829140).`)
  }

  const handleVerifyOtp = (e) => {
    e.preventDefault()
    setForgotStep(3)
    onShowToast('Verifikasi Berhasil', 'Kode OTP valid. Silakan tentukan kata sandi baru pengurus.')
  }

  const handleSaveNewPassword = (e) => {
    e.preventDefault()
    setForgotStep(4)
    onShowToast('Kata Sandi Diperbarui', 'Kata sandi pengurus berhasil diubah. Silakan masuk kembali.')
  }

  const getRoleBadgeStyle = (role) => {
    if (role === 'Admin Sedekah') {
      return 'bg-emerald-50 text-emerald-800 border-emerald-200'
    } else if (role === 'Admin Konten') {
      return 'bg-blue-50 text-blue-800 border-blue-200'
    }
    return 'bg-slate-100 text-slate-700 border-slate-200'
  }

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <h2 className="text-2xl font-black tracking-tight text-ink sm:text-3xl">
            Manajemen Pengurus &amp; Hak Akses
          </h2>
          <p className="mt-1 text-xs text-muted sm:text-sm">
            Kelola akses pengurus internal yayasan serta direktori donatur terdaftar.
          </p>
        </div>

        {/* Sub-tab Navigation */}
        <div className="flex items-center rounded-xl bg-slate-100 p-1">
          <button
            type="button"
            onClick={() => setActiveSubTab('roles')}
            className={`flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-bold transition ${
              activeSubTab === 'roles'
                ? 'bg-white text-forest shadow-sm'
                : 'text-slate-600 hover:text-ink'
            }`}
          >
            <ShieldCheck size={14} />
            <span>Akun Pengurus</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveSubTab('donor-directory')}
            className={`flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-bold transition ${
              activeSubTab === 'donor-directory'
                ? 'bg-white text-forest shadow-sm'
                : 'text-slate-600 hover:text-ink'
            }`}
          >
            <Heart size={14} />
            <span>Direktori Donatur</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveSubTab('auth-portal')}
            className={`flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-bold transition ${
              activeSubTab === 'auth-portal'
                ? 'bg-white text-forest shadow-sm'
                : 'text-slate-600 hover:text-ink'
            }`}
          >
            <KeyRound size={14} />
            <span>Keamanan &amp; Akses</span>
          </button>
        </div>
      </div>

      {/* Sesi Pengguna Aktif Banner */}
      <div className="rounded-2xl border border-slate-200/70 bg-white p-4 shadow-soft">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-3">
            <img
              src={currentUser?.avatar}
              alt={currentUser?.name}
              className="h-11 w-11 rounded-xl border border-slate-200 object-cover"
            />
            <div>
              <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">
                Sesi Pengurus Aktif Saat Ini
              </p>
              <h3 className="text-sm font-extrabold text-ink">{currentUser?.name || 'Belum Login'}</h3>
              <p className="text-xs text-forest font-semibold">{currentUser?.role || '-'} · {currentUser?.email || '-'}</p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-xs text-slate-400 mr-1">Beralih Akun:</span>
            {users.map((admin) => (
              <button
                key={admin.id}
                type="button"
                onClick={() => handleSwitchUser(admin)}
                className={`rounded-xl px-3 py-1.5 text-xs font-bold transition flex items-center gap-1.5 ${
                  admin.id === currentUser?.id
                    ? 'bg-forest text-white shadow-xs'
                    : 'border border-slate-200 bg-white text-slate-700 hover:border-forest hover:text-forest'
                }`}
              >
                <UserCheck size={13} />
                <span>{admin.name.split(' ')[0]} ({admin.role.replace('Admin ', '')})</span>
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* TAB 1: MANAJEMEN 2 AKTOR PENGURUS & HAK AKSES */}
      {activeSubTab === 'roles' && (
        <div className="space-y-6">
          {/* KPI Role Stats (3 Kartu Khusus 2 Aktor) */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3 lg:gap-4">
            <div className="rounded-2xl border border-emerald-200 bg-emerald-50/50 p-4 shadow-soft">
              <div className="flex items-center justify-between">
                <span className="rounded-lg bg-emerald-600 p-1.5 text-white">
                  <ShieldCheck size={16} />
                </span>
                <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 text-[10px] font-black text-emerald-800">
                  Keuangan &amp; Kas
                </span>
              </div>
              <p className="mt-3 text-xs font-medium text-emerald-800">Admin Sedekah</p>
              <p className="mt-0.5 text-lg font-black text-emerald-950">Ahmad Fauzi</p>
              <p className="mt-1 text-[11px] text-emerald-700">Pengelolaan Kampanye, Transaksi, &amp; Kas Sedekah</p>
            </div>

            <div className="rounded-2xl border border-blue-200 bg-blue-50/50 p-4 shadow-soft">
              <div className="flex items-center justify-between">
                <span className="rounded-lg bg-blue-600 p-1.5 text-white">
                  <FileText size={16} />
                </span>
                <span className="rounded-full bg-blue-100 px-2.5 py-0.5 text-[10px] font-black text-blue-800">
                  Konten &amp; Media
                </span>
              </div>
              <p className="mt-3 text-xs font-medium text-blue-800">Admin Konten</p>
              <p className="mt-0.5 text-lg font-black text-blue-950">Budi Santoso</p>
              <p className="mt-1 text-[11px] text-blue-700">Publikasi Artikel, Berita, Galeri &amp; Dokumentasi</p>
            </div>

            <div className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-soft">
              <div className="flex items-center justify-between">
                <span className="rounded-lg bg-slate-800 p-1.5 text-white">
                  <Users size={16} />
                </span>
                <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[10px] font-black text-slate-700">
                  Terproteksi
                </span>
              </div>
              <p className="mt-3 text-xs font-medium text-muted">Struktur Hak Akses</p>
              <p className="mt-0.5 text-lg font-black text-ink">Role-Based Access (RBAC)</p>
              <p className="mt-1 text-[11px] text-slate-500">Pemisahan wewenang finansial dan publikasi</p>
            </div>
          </div>

          {/* Action and Filter Bar */}
          <div className="flex flex-col gap-3 rounded-2xl border border-slate-200/70 bg-white p-4 shadow-soft sm:flex-row sm:items-center sm:justify-between">
            <div className="relative flex-1 max-w-md">
              <Search size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Cari pengurus atau wewenang..."
                className="w-full rounded-xl border border-slate-200 bg-slate-50/60 py-2.5 pl-10 pr-3 text-xs outline-none focus:border-forest focus:bg-white"
              />
            </div>

            <div className="flex items-center gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-200 bg-emerald-50/70 px-3 py-2 text-xs font-bold text-forest">
                <ShieldCheck size={14} /> Pengurus Berwenang Resmi
              </span>
            </div>
          </div>

          {/* Users Table: Hanya 2 Aktor Pengurus */}
          <div className="overflow-hidden rounded-2xl border border-slate-200/70 bg-white shadow-soft">
            <div className="overflow-x-auto">
              <table className="w-full min-w-[700px] text-left">
                <thead className="bg-slate-50/70 text-[10px] uppercase tracking-wider text-slate-400">
                  <tr>
                    <th className="px-5 py-3 font-bold">Pengurus</th>
                    <th className="px-4 py-3 font-bold">Email &amp; Kontak</th>
                    <th className="px-4 py-3 font-bold">Peran (Role)</th>
                    <th className="px-4 py-3 font-bold">Status</th>
                    <th className="px-4 py-3 font-bold">Tipe Akses</th>
                    <th className="px-4 py-3 font-bold text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-xs text-ink">
                  {filteredUsers.map((user) => {
                    const isCurrent = user.id === currentUser?.id

                    return (
                      <tr
                        key={user.id}
                        className={`hover:bg-slate-50/60 transition ${
                          isCurrent ? 'bg-emerald-50/30' : ''
                        }`}
                      >
                        <td className="px-5 py-4">
                          <div className="flex items-center gap-3">
                            <img
                              src={user.avatar}
                              alt={user.name}
                              className="h-10 w-10 rounded-xl object-cover border border-slate-200"
                            />
                            <div>
                              <div className="flex items-center gap-1.5">
                                <span className="font-extrabold text-ink text-sm">{user.name}</span>
                                {isCurrent && (
                                  <span className="rounded-md bg-forest px-1.5 py-0.2 text-[9px] font-bold text-white">
                                    Aktif
                                  </span>
                                )}
                              </div>
                              <p className="text-[11px] text-muted line-clamp-1 mt-0.5">{user.bio}</p>
                            </div>
                          </div>
                        </td>
                        <td className="px-4 py-4">
                          <p className="font-semibold text-slate-800">{user.email}</p>
                          <p className="text-[11px] text-muted">{user.phone}</p>
                        </td>
                        <td className="px-4 py-4">
                          <span
                            className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-[11px] font-bold ${getRoleBadgeStyle(
                              user.role
                            )}`}
                          >
                            <ShieldCheck size={12} />
                            {user.role}
                          </span>
                        </td>
                        <td className="px-4 py-4">
                          <button
                            type="button"
                            onClick={() => handleToggleStatus(user.id)}
                            className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-semibold transition ${
                              user.status === 'Aktif'
                                ? 'bg-emerald-50 text-emerald-700 hover:bg-emerald-100'
                                : 'bg-rose-50 text-rose-700 hover:bg-rose-100'
                            }`}
                          >
                            <span
                              className={`h-1.5 w-1.5 rounded-full ${
                                user.status === 'Aktif' ? 'bg-emerald-500' : 'bg-rose-500'
                              }`}
                            />
                            {user.status}
                          </button>
                        </td>
                        <td className="px-4 py-4">
                          <span className="text-[11px] font-bold px-2.5 py-1 rounded-lg bg-emerald-100/70 text-emerald-900 inline-flex items-center gap-1">
                            <KeyRound size={12} /> Akses Administrator
                          </span>
                        </td>
                        <td className="px-4 py-4 text-right">
                          <div className="flex items-center justify-end gap-1.5">
                            {!isCurrent && (
                              <button
                                type="button"
                                onClick={() => handleSwitchUser(user)}
                                title="Beralih ke Akun Pengurus Ini"
                                className="inline-flex items-center gap-1 rounded-lg border border-emerald-200 bg-emerald-50 px-2.5 py-1.5 text-xs font-bold text-forest hover:bg-emerald-100 transition"
                              >
                                <UserCheck size={13} />
                                <span>Beralih Akun</span>
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => handleOpenEdit(user)}
                              title="Ubah Data Profil"
                              className="rounded-lg border border-slate-200 bg-white p-1.5 text-slate-600 hover:border-forest hover:text-forest transition"
                            >
                              <Pencil size={14} />
                            </button>
                          </div>
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          </div>

          {/* Matriks Hak Akses Peran Pengurus */}
          <div className="rounded-2xl border border-slate-200/70 bg-white p-5 shadow-soft">
            <h3 className="text-sm font-extrabold text-ink">
              Matriks Hak Akses Resmi Pengurus Kitasedekah.id
            </h3>
            <p className="mt-0.5 text-xs text-muted">
              Pemisahan tanggung jawab sistem antara Admin Sedekah dan Admin Konten:
            </p>

            <div className="mt-4 grid gap-4 sm:grid-cols-2">
              {/* Admin Sedekah */}
              <div className="rounded-2xl border border-emerald-200 bg-emerald-50/50 p-4 text-xs">
                <div className="flex items-center gap-2 mb-2">
                  <span className="rounded-lg bg-emerald-600 p-1.5 text-white">
                    <ShieldCheck size={16} />
                  </span>
                  <p className="font-extrabold text-emerald-900 text-sm">1. Admin Sedekah (Ahmad Fauzi)</p>
                </div>
                <p className="text-[11px] text-emerald-800 mb-3">
                  Wewenang operasional penggalangan dana, transaksi, dan perbendaharaan kas:
                </p>
                <ul className="space-y-1.5 text-[11px] text-emerald-950 font-medium">
                  <li className="flex items-center gap-2">✓ Mengelola kampanye sedekah (Target dana, sisa hari, status program)</li>
                  <li className="flex items-center gap-2">✓ Verifikasi mutasi transaksi donasi masuk &amp; simulasi Payment Gateway</li>
                  <li className="flex items-center gap-2">✓ Realisasi penyaluran dana santunan ke penerima manfaat</li>
                  <li className="flex items-center gap-2">✓ Akses neraca keuangan, arus kas, dan ekspor laporan kas</li>
                </ul>
              </div>

              {/* Admin Konten */}
              <div className="rounded-2xl border border-blue-200 bg-blue-50/50 p-4 text-xs">
                <div className="flex items-center gap-2 mb-2">
                  <span className="rounded-lg bg-blue-600 p-1.5 text-white">
                    <FileText size={16} />
                  </span>
                  <p className="font-extrabold text-blue-900 text-sm">2. Admin Konten (Budi Santoso)</p>
                </div>
                <p className="text-[11px] text-blue-800 mb-3">
                  Wewenang publikasi informasi, artikel kabar lapangan, dan transparansi sosial:
                </p>
                <ul className="space-y-1.5 text-[11px] text-blue-950 font-medium">
                  <li className="flex items-center gap-2">✓ Publikasi berita kegiatan penyaluran dan kabar dampak donasi</li>
                  <li className="flex items-center gap-2">✓ Upload foto dokumentasi penyerahan bantuan di lapangan</li>
                  <li className="flex items-center gap-2">✓ Pengaturan materi landing page publik dan artikel yayasan</li>
                  <li className="flex items-center gap-2">✓ Mengelola rubrik Tanya Jawab (FAQ) donatur</li>
                </ul>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: DIREKTORI & PROFIL DONATUR (TANPA LOGIN) */}
      {activeSubTab === 'donor-directory' && (
        <div className="space-y-6">
          {/* Header Info */}
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 rounded-2xl border border-slate-200/70 bg-white p-4 shadow-soft">
            <div>
              <div className="flex items-center gap-2">
                <h3 className="text-sm font-extrabold text-ink">Direktori Donatur (CRM Non-Login)</h3>
                <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-bold text-forest border border-emerald-200">
                  Data Otomatis dari Transaksi
                </span>
              </div>
              <p className="text-xs text-muted">
                Data donatur dicatat otomatis dari formulir donasi tanpa mewajibkan donatur membuat akun atau login.
              </p>
            </div>

            <div className="flex items-center gap-2">
              <span className="text-xs text-slate-500 font-semibold">Pilih Donatur:</span>
              <select
                value={selectedDonorId}
                onChange={(e) => setSelectedDonorId(e.target.value)}
                className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-bold text-slate-800 outline-none focus:border-forest"
              >
                {donorsList.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.name} ({d.email})
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Donor Detail Grid */}
          <div className="grid gap-6 lg:grid-cols-3">
            {/* Left Card: Donor Identity & Stats */}
            <div className="rounded-2xl border border-slate-200/70 bg-white p-6 shadow-soft space-y-6">
              <div className="text-center">
                <img
                  src={currentDonorProfile.avatar}
                  alt={currentDonorProfile.name}
                  className="mx-auto h-24 w-24 rounded-3xl object-cover border-4 border-white shadow-md ring-4 ring-emerald-100"
                />
                <h3 className="mt-4 text-lg font-black text-ink">{currentDonorProfile.name}</h3>
                <p className="text-xs text-muted">{currentDonorProfile.email}</p>
                <div className="mt-2 inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-3 py-1 text-xs font-bold text-forest border border-emerald-200">
                  <Heart size={13} className="fill-forest text-forest" />
                  <span>Donatur Tamu (Tanpa Akun)</span>
                </div>
              </div>

              {/* Personal Sedekah Stats */}
              <div className="rounded-2xl bg-slate-50 p-4 border border-slate-100 space-y-3 text-xs">
                <div className="flex justify-between items-center">
                  <span className="text-muted">Total Sedekah Disalurkan:</span>
                  <span className="font-extrabold text-forest text-sm">{money(donorTotalDonated)}</span>
                </div>
                <div className="flex justify-between items-center">
                  <span className="text-muted">Frekuensi Berdonasi:</span>
                  <span className="font-bold text-ink">{donorDonations.length || currentDonorProfile.donationsCount || 1} Transaksi</span>
                </div>
                <div className="flex justify-between items-center">
                  <span className="text-muted">Metode Donasi:</span>
                  <span className="font-bold text-slate-700">QRIS &amp; VA Bank (Direct Checkout)</span>
                </div>
                <div className="flex justify-between items-center">
                  <span className="text-muted">Kontak WhatsApp:</span>
                  <span className="text-slate-800 font-medium">{currentDonorProfile.phone}</span>
                </div>
              </div>

              <div className="text-xs text-muted space-y-2">
                <p className="flex items-center gap-2">
                  <MapPin size={14} className="text-slate-400" /> {currentDonorProfile.address || 'Bogor, Jawa Barat'}
                </p>
                <p className="text-[11px] text-slate-500 italic">"{currentDonorProfile.bio}"</p>
              </div>
            </div>

            {/* Right Card: Form Edit Data Kontak Donatur & Riwayat */}
            <div className="lg:col-span-2 rounded-2xl border border-slate-200/70 bg-white p-6 shadow-soft">
              <h4 className="text-sm font-extrabold text-ink border-b border-slate-100 pb-3">
                Informasi Kontak Donatur
              </h4>

              <form onSubmit={handleUpdateDonorProfile} className="mt-4 space-y-4 text-xs">
                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <label className="block font-bold text-ink">Nama Donatur</label>
                    <input
                      type="text"
                      value={currentDonorProfile.name}
                      onChange={(e) => {
                        const updated = { ...currentDonorProfile, name: e.target.value }
                        setDonorsList((prev) => prev.map((d) => (d.id === updated.id ? updated : d)))
                      }}
                      className="mt-1 w-full rounded-xl border border-slate-200 p-2.5 outline-none focus:border-forest"
                    />
                  </div>
                  <div>
                    <label className="block font-bold text-ink">Nomor WhatsApp</label>
                    <input
                      type="tel"
                      value={currentDonorProfile.phone}
                      onChange={(e) => {
                        const updated = { ...currentDonorProfile, phone: e.target.value }
                        setDonorsList((prev) => prev.map((d) => (d.id === updated.id ? updated : d)))
                      }}
                      className="mt-1 w-full rounded-xl border border-slate-200 p-2.5 outline-none focus:border-forest"
                    />
                  </div>
                </div>

                <div>
                  <label className="block font-bold text-ink">Alamat Tempat Tinggal</label>
                  <input
                    type="text"
                    value={currentDonorProfile.address}
                    onChange={(e) => {
                      const updated = { ...currentDonorProfile, address: e.target.value }
                      setDonorsList((prev) => prev.map((d) => (d.id === updated.id ? updated : d)))
                    }}
                    className="mt-1 w-full rounded-xl border border-slate-200 p-2.5 outline-none focus:border-forest"
                  />
                </div>

                <div className="flex justify-end">
                  <button
                    type="submit"
                    className="rounded-xl bg-forest px-4 py-2 font-bold text-white shadow-xs hover:bg-forest/90"
                  >
                    Simpan Perubahan Kontak
                  </button>
                </div>
              </form>

              {/* Riwayat Donasi Pribadi */}
              <div className="mt-6 border-t border-slate-100 pt-5">
                <h5 className="font-extrabold text-ink text-xs mb-3">
                  Riwayat Sedekah {currentDonorProfile.name}
                </h5>
                <div className="overflow-x-auto rounded-xl border border-slate-200/70">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-slate-50 text-[10px] uppercase tracking-wider text-slate-400">
                      <tr>
                        <th className="px-3 py-2 font-bold">ID Transaksi</th>
                        <th className="px-3 py-2 font-bold">Program</th>
                        <th className="px-3 py-2 font-bold">Nominal</th>
                        <th className="px-3 py-2 font-bold">Kanal</th>
                        <th className="px-3 py-2 font-bold">Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {donorDonations.length === 0 ? (
                        <tr>
                          <td colSpan={5} className="py-4 text-center text-muted">
                            Belum ada riwayat transaksi sedekah untuk nama ini.
                          </td>
                        </tr>
                      ) : (
                        donorDonations.map((trx) => (
                          <tr key={trx.id} className="hover:bg-slate-50">
                            <td className="px-3 py-2 font-mono font-bold text-forest">{trx.id}</td>
                            <td className="px-3 py-2 font-medium text-slate-800">{trx.program}</td>
                            <td className="px-3 py-2 font-extrabold text-ink">{money(trx.amount)}</td>
                            <td className="px-3 py-2 text-slate-600">{trx.method}</td>
                            <td className="px-3 py-2">
                              <span
                                className={`rounded-md px-2 py-0.5 text-[10px] font-bold ${
                                  trx.status === 'Terverifikasi'
                                    ? 'bg-emerald-100 text-emerald-800'
                                    : trx.status === 'Menunggu'
                                    ? 'bg-amber-100 text-amber-800'
                                    : 'bg-rose-100 text-rose-800'
                                }`}
                              >
                                {trx.status}
                              </span>
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB 3: PENGATURAN KEAMANAN & AKSES PENGURUS */}
      {activeSubTab === 'auth-portal' && (
        <div className="mx-auto max-w-2xl rounded-3xl border border-slate-200/80 bg-white p-6 sm:p-8 shadow-soft">
          <div className="text-center mb-6">
            <span className="rounded-full bg-emerald-50 px-3 py-1 text-xs font-bold text-forest border border-emerald-100">
              Keamanan Akun Yayasan
            </span>
            <h3 className="mt-2 text-xl font-black text-ink">Pengaturan Akses Pengurus</h3>
            <p className="mt-1 text-xs text-muted">
              Pusat otentikasi resmi untuk <strong>Admin Sedekah</strong> dan <strong>Admin Konten</strong>.
            </p>
          </div>

          <div className="flex items-center justify-center gap-3 border-b border-slate-100 pb-4">
            <button
              type="button"
              onClick={() => setAuthView('login')}
              className={`rounded-xl px-5 py-2 text-xs font-bold transition ${
                authView === 'login'
                  ? 'bg-forest text-white shadow-xs'
                  : 'text-slate-600 hover:text-ink hover:bg-slate-50'
              }`}
            >
              Akses Masuk Pengurus
            </button>
            <button
              type="button"
              onClick={() => {
                setAuthView('forgot')
                setForgotStep(1)
              }}
              className={`rounded-xl px-5 py-2 text-xs font-bold transition ${
                authView === 'forgot'
                  ? 'bg-forest text-white shadow-xs'
                  : 'text-slate-600 hover:text-ink hover:bg-slate-50'
              }`}
            >
              Pemulihan Kata Sandi
            </button>
          </div>

          {/* VIEW: LOGIN PENGURUS */}
          {authView === 'login' && (
            <div className="mt-6 space-y-4">
              {/* Quick Login Buttons */}
              <div className="rounded-2xl border border-emerald-100 bg-emerald-50/60 p-4">
                <p className="text-xs font-bold text-emerald-900 mb-2">1-Klik Pilih Akun Pengurus:</p>
                <div className="grid gap-2 sm:grid-cols-2">
                  <button
                    type="button"
                    onClick={() => {
                      setLoginEmail('ahmad.fauzi@kitasedekah.id')
                      setLoginPassword('demo123')
                    }}
                    className="flex items-center gap-2.5 rounded-xl border border-emerald-200 bg-white p-2.5 text-left text-xs transition hover:border-forest"
                  >
                    <div className="grid h-8 w-8 place-items-center rounded-lg bg-emerald-100 font-bold text-forest text-xs">
                      AF
                    </div>
                    <div>
                      <p className="font-bold text-ink">Ahmad Fauzi</p>
                      <p className="text-[10px] text-forest font-semibold">Admin Sedekah</p>
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setLoginEmail('budi.santoso@kitasedekah.id')
                      setLoginPassword('demo123')
                    }}
                    className="flex items-center gap-2.5 rounded-xl border border-blue-200 bg-white p-2.5 text-left text-xs transition hover:border-blue-600"
                  >
                    <div className="grid h-8 w-8 place-items-center rounded-lg bg-blue-100 font-bold text-blue-700 text-xs">
                      BS
                    </div>
                    <div>
                      <p className="font-bold text-ink">Budi Santoso</p>
                      <p className="text-[10px] text-blue-700 font-semibold">Admin Konten</p>
                    </div>
                  </button>
                </div>
              </div>

              <form onSubmit={handleLoginSubmit} className="space-y-3.5 text-xs">
                <div>
                  <label className="block font-bold text-ink">Alamat Email Pengurus</label>
                  <input
                    type="email"
                    required
                    value={loginEmail}
                    onChange={(e) => setLoginEmail(e.target.value)}
                    placeholder="nama@kitasedekah.id"
                    className="mt-1 w-full rounded-xl border border-slate-200 p-2.5 outline-none focus:border-forest"
                  />
                </div>

                <div>
                  <div className="flex justify-between items-center">
                    <label className="block font-bold text-ink">Kata Sandi</label>
                    <button
                      type="button"
                      onClick={() => {
                        setAuthView('forgot')
                        setForgotStep(1)
                      }}
                      className="text-[11px] font-bold text-forest hover:underline"
                    >
                      Lupa Password?
                    </button>
                  </div>
                  <div className="relative mt-1">
                    <input
                      type={showPass ? 'text' : 'password'}
                      required
                      value={loginPassword}
                      onChange={(e) => setLoginPassword(e.target.value)}
                      className="w-full rounded-xl border border-slate-200 p-2.5 pr-10 outline-none focus:border-forest"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPass(!showPass)}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400"
                    >
                      {showPass ? <EyeOff size={15} /> : <Eye size={15} />}
                    </button>
                  </div>
                </div>

                <button
                  type="submit"
                  className="w-full rounded-xl bg-forest py-3 font-extrabold text-white shadow-md hover:bg-forest/90"
                >
                  Masuk sebagai Pengurus
                </button>
              </form>
            </div>
          )}

          {/* VIEW: FORGOT PASSWORD */}
          {authView === 'forgot' && (
            <div className="mt-6">
              {forgotStep === 1 && (
                <form onSubmit={handleSendResetLink} className="space-y-4 text-xs">
                  <p className="text-muted text-center">
                    Masukkan email pengurus terdaftar untuk menerima kode verifikasi OTP simulasi.
                  </p>
                  <div>
                    <label className="block font-bold text-ink">Email Pengurus</label>
                    <input
                      type="email"
                      required
                      value={forgotEmail}
                      onChange={(e) => setForgotEmail(e.target.value)}
                      placeholder="Misal: ahmad.fauzi@kitasedekah.id"
                      className="mt-1 w-full rounded-xl border border-slate-200 p-2.5 outline-none focus:border-forest"
                    />
                  </div>
                  <button
                    type="submit"
                    className="w-full rounded-xl bg-forest py-2.5 font-bold text-white shadow-xs"
                  >
                    Kirim Kode OTP Simulasi
                  </button>
                </form>
              )}

              {forgotStep === 2 && (
                <form onSubmit={handleVerifyOtp} className="space-y-4 text-xs text-center">
                  <div className="rounded-xl bg-emerald-50 p-3 text-forest border border-emerald-200">
                    <p className="font-bold">Kode OTP Demo: 829140</p>
                    <p className="text-[11px] mt-0.5">Ketik kode 6 digit di bawah ini:</p>
                  </div>
                  <input
                    type="text"
                    maxLength={6}
                    required
                    value={otpCode}
                    onChange={(e) => setOtpCode(e.target.value)}
                    placeholder="829140"
                    className="w-48 mx-auto tracking-widest text-center text-lg font-black rounded-xl border border-slate-200 p-2.5 outline-none focus:border-forest"
                  />
                  <button
                    type="submit"
                    className="w-full rounded-xl bg-forest py-2.5 font-bold text-white shadow-xs"
                  >
                    Verifikasi OTP
                  </button>
                </form>
              )}

              {forgotStep === 3 && (
                <form onSubmit={handleSaveNewPassword} className="space-y-4 text-xs">
                  <p className="text-muted text-center">Tentukan kata sandi baru untuk akun pengurus Anda.</p>
                  <div>
                    <label className="block font-bold text-ink">Kata Sandi Baru</label>
                    <input
                      type="password"
                      required
                      value={newPassword}
                      onChange={(e) => setNewPassword(e.target.value)}
                      placeholder="Minimal 6 karakter"
                      className="mt-1 w-full rounded-xl border border-slate-200 p-2.5 outline-none focus:border-forest"
                    />
                  </div>
                  <button
                    type="submit"
                    className="w-full rounded-xl bg-forest py-2.5 font-bold text-white shadow-xs"
                  >
                    Simpan Kata Sandi Baru
                  </button>
                </form>
              )}

              {forgotStep === 4 && (
                <div className="text-center py-4 space-y-3">
                  <div className="mx-auto grid h-12 w-12 place-items-center rounded-2xl bg-emerald-100 text-forest">
                    <Check size={24} />
                  </div>
                  <h4 className="text-base font-extrabold text-ink">Kata Sandi Berhasil Diperbarui</h4>
                  <p className="text-xs text-muted max-w-sm mx-auto">
                    Kata sandi baru telah tersimpan di state simulasi. Silakan masuk kembali dengan kredensial baru.
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      setAuthView('login')
                      setForgotStep(1)
                    }}
                    className="rounded-xl bg-forest px-6 py-2.5 text-xs font-bold text-white"
                  >
                    Kembali ke Form Login
                  </button>
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* MODAL EDIT PROFIL PENGURUS */}
      {showEditModal && editingUser && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/40 p-4 backdrop-blur-xs">
          <div className="w-full max-w-md max-h-[90vh] overflow-y-auto rounded-3xl bg-white p-6 shadow-2xl animate-fade-in border border-slate-100">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div>
                <h3 className="text-base font-extrabold text-ink">Edit Profil Pengurus</h3>
                <p className="text-xs text-muted">Perbarui data profil {editingUser.name}</p>
              </div>
              <button
                type="button"
                onClick={() => setShowEditModal(false)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleSubmitUser} className="mt-4 space-y-3.5 text-xs">
              <div>
                <label className="block font-bold text-ink">Nama Lengkap</label>
                <input
                  type="text"
                  required
                  value={formData.name}
                  onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                  className="mt-1 w-full rounded-xl border border-slate-200 p-2.5 outline-none focus:border-forest"
                />
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="block font-bold text-ink">Email Yayasan</label>
                  <input
                    type="email"
                    required
                    value={formData.email}
                    onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                    className="mt-1 w-full rounded-xl border border-slate-200 p-2.5 outline-none focus:border-forest"
                  />
                </div>
                <div>
                  <label className="block font-bold text-ink">Nomor WhatsApp</label>
                  <input
                    type="tel"
                    value={formData.phone}
                    onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                    className="mt-1 w-full rounded-xl border border-slate-200 p-2.5 outline-none focus:border-forest"
                  />
                </div>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="block font-bold text-ink">Peran (Role Sistem)</label>
                  <input
                    type="text"
                    disabled
                    value={formData.role}
                    className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-100 p-2.5 font-bold text-slate-600 cursor-not-allowed"
                  />
                </div>
                <div>
                  <label className="block font-bold text-ink">Status Akun</label>
                  <select
                    value={formData.status}
                    onChange={(e) => setFormData({ ...formData, status: e.target.value })}
                    className="mt-1 w-full rounded-xl border border-slate-200 p-2.5 outline-none focus:border-forest"
                  >
                    <option value="Aktif">Aktif</option>
                    <option value="Nonaktif">Nonaktif</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block font-bold text-ink">Deskripsi Tugas / Bio</label>
                <textarea
                  rows={2}
                  value={formData.bio}
                  onChange={(e) => setFormData({ ...formData, bio: e.target.value })}
                  className="mt-1 w-full rounded-xl border border-slate-200 p-2.5 outline-none focus:border-forest"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowEditModal(false)}
                  className="rounded-xl border border-slate-200 px-4 py-2 font-bold text-slate-600 hover:bg-slate-50"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="rounded-xl bg-forest px-4 py-2 font-bold text-white shadow-md hover:bg-forest/90"
                >
                  Simpan Perubahan
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  )
}
