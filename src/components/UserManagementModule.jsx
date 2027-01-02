import React, { useState, useMemo, useEffect } from 'react'
import {
  Users, ShieldCheck, CheckCircle2, Search,
  Pencil, KeyRound, Plus, Heart, FileText, Trash2,
  MapPin, Phone, MessageCircle, Eye, X, RefreshCw, Calendar, Send, ExternalLink
} from 'lucide-react'
import { rupiah, seedDonors } from '../data'
import { normalizeRole, userApi, whatsappApi } from '../services/api'

const money = (n) => rupiah(n).replace(',00', '')

function normalizeWhatsappFrontend(rawContact, fallbackId = '') {
  const raw = String(rawContact || '').trim()
  if (!raw || raw === '-') {
    return { groupKey: `NO-WA-${fallbackId}`, whatsappKey: '-', displayPhone: '-', waDigits: '' }
  }
  if (raw.includes('@')) {
    const clean = raw.toLowerCase()
    return { groupKey: `EMAIL-${clean}`, whatsappKey: clean, displayPhone: raw, waDigits: '' }
  }
  const digits = raw.replace(/\D/g, '')
  if (digits.length < 7) {
    return { groupKey: `RAW-${raw.toLowerCase()}`, whatsappKey: raw.toLowerCase(), displayPhone: raw, waDigits: '' }
  }
  let localDigits = digits
  if (digits.startsWith('62')) localDigits = `0${digits.slice(2)}`
  else if (digits.startsWith('8')) localDigits = `0${digits}`
  const waDigits = localDigits.startsWith('0') ? `62${localDigits.slice(1)}` : digits
  return { groupKey: `WA-${localDigits}`, whatsappKey: localDigits, displayPhone: raw, waDigits }
}

function buildFallbackGroupedDonors(donations = [], crmSeeds = []) {
  const groups = new Map()
  for (const d of donations) {
    const rawContact = d.phone || d.contact || d.donorPhone || ''
    const norm = normalizeWhatsappFrontend(rawContact, d.id)
    if (!groups.has(norm.groupKey)) {
      groups.set(norm.groupKey, {
        id: norm.groupKey,
        whatsappKey: norm.whatsappKey,
        waDigits: norm.waDigits,
        phone: norm.displayPhone,
        name: d.donor || 'Hamba Allah',
        aliases: new Set([d.donor || 'Hamba Allah']),
        email: '',
        address: '',
        avatar: 'https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?auto=format&fit=crop&w=120&q=80',
        bio: 'Donatur langsung (Guest Checkout tanpa wajib login).',
        role: 'Donatur (Guest Checkout)',
        status: 'Aktif',
        totalDonated: 0,
        pendingAmount: 0,
        donationsCount: 0,
        verifiedCount: 0,
        pendingCount: 0,
        lastDonationDate: d.date || '',
        programsSet: new Set(),
        donations: []
      })
    }
    const g = groups.get(norm.groupKey)
    const amt = Number(d.amount || 0)
    g.donationsCount += 1
    g.aliases.add(d.donor || 'Hamba Allah')
    if (d.donor && d.donor !== 'Hamba Allah' && g.name === 'Hamba Allah') {
      g.name = d.donor
    }
    if (d.program) g.programsSet.add(d.program)
    if (d.status === 'Terverifikasi') {
      g.totalDonated += amt
      g.verifiedCount += 1
    } else if (d.status === 'Menunggu') {
      g.pendingAmount += amt
      g.pendingCount += 1
    }
    g.donations.push({
      id: d.id,
      program: d.program || '-',
      donorNameUsed: d.donor || 'Hamba Allah',
      phone: rawContact || '-',
      amount: amt,
      date: d.date || '-',
      method: d.method || '-',
      status: d.status || 'Menunggu',
      notes: d.notes || ''
    })
  }
  for (const s of crmSeeds) {
    const norm = normalizeWhatsappFrontend(s.phone, s.id)
    if (groups.has(norm.groupKey)) {
      const g = groups.get(norm.groupKey)
      g.email = g.email || s.email || ''
      g.address = g.address || s.address || ''
      g.avatar = s.avatar || g.avatar
    }
  }
  return Array.from(groups.values())
    .map((g) => ({
      ...g,
      aliases: Array.from(g.aliases),
      programsSupported: Array.from(g.programsSet)
    }))
    .sort((a, b) => b.totalDonated - a.totalDonated || b.donationsCount - a.donationsCount)
}

export default function UserManagementModule({
  users,
  setUsers,
  currentUser,
  donations,
  onShowToast,
  defaultTab = 'roles',
  donorOnly = false
}) {
  // Main view tabs: 'roles' | 'donor-directory'
  const [activeSubTab, setActiveSubTab] = useState(
    donorOnly ? 'donor-directory' : defaultTab
  )

  useEffect(() => {
    setActiveSubTab(donorOnly ? 'donor-directory' : defaultTab)
  }, [defaultTab, donorOnly])

  // Search & modal state for Roles tab
  const [query, setQuery] = useState('')
  const [showEditModal, setShowEditModal] = useState(false)
  const [modalMode, setModalMode] = useState('edit') // 'add' | 'edit'
  const [editingUser, setEditingUser] = useState(null)

  // Form state for Add/Edit Admin
  const [formData, setFormData] = useState({
    name: '',
    email: '',
    phone: '',
    role: 'Admin Sedekah',
    status: 'Aktif',
    password: '',
    address: '',
    bio: ''
  })

  // Donor Directory state (Database semua donatur termasuk guest checkout dikelompokkan berdasarkan No. WhatsApp)
  const [donorsList, setDonorsList] = useState(() =>
    buildFallbackGroupedDonors(donations, seedDonors)
  )
  const [donorQuery, setDonorQuery] = useState('')
  const [donorFilter, setDonorFilter] = useState('Semua') // 'Semua' | 'Terverifikasi' | 'Repeat' | 'Menunggu'
  const [selectedDonorDetail, setSelectedDonorDetail] = useState(null)
  const [loadingDonors, setLoadingDonors] = useState(false)
  const [waDonorModal, setWaDonorModal] = useState(null)
  const [waDonorPhone, setWaDonorPhone] = useState('')
  const [waDonorMessage, setWaDonorMessage] = useState('')
  const [waDonorSending, setWaDonorSending] = useState(false)

  const loadDonorsDirectory = () => {
    setLoadingDonors(true)
    userApi.listDonors()
      .then((res) => {
        if (Array.isArray(res.data)) {
          setDonorsList(res.data)
        }
      })
      .catch(() => {
        setDonorsList(buildFallbackGroupedDonors(donations, seedDonors))
      })
      .finally(() => setLoadingDonors(false))
  }

  useEffect(() => {
    loadDonorsDirectory()
  }, [donations])

  // Filtered users
  const filteredUsers = useMemo(() => {
    return users.filter((u) => {
      const text = `${u.name} ${u.email} ${u.role} ${u.phone || ''} ${u.address || ''}`.toLowerCase()
      return text.includes(query.toLowerCase())
    })
  }, [users, query])

  // Filtered & grouped donors (by No. WhatsApp)
  const filteredDonors = useMemo(() => {
    const q = donorQuery.trim().toLowerCase()
    const qDigits = q.replace(/\D/g, '')
    return donorsList.filter((d) => {
      if (donorFilter === 'Terverifikasi' && (d.verifiedCount || 0) === 0) return false
      if (donorFilter === 'Menunggu' && (d.pendingCount || 0) === 0) return false
      if (donorFilter === 'Repeat' && (d.donationsCount || 0) < 2) return false
      if (!q) return true
      const text = [
        d.name,
        d.phone,
        d.whatsappKey,
        d.email,
        ...(d.aliases || []),
        ...(d.programsSupported || []),
        ...(d.donations || []).map((trx) => `${trx.id} ${trx.program}`),
      ]
        .join(' ')
        .toLowerCase()
      return text.includes(q) || (qDigits.length >= 4 && String(d.whatsappKey || '').includes(qDigits))
    })
  }, [donorsList, donorQuery, donorFilter])

  const donorStats = useMemo(() => {
    const totalUniqueDonors = donorsList.length
    const totalTransactions = donorsList.reduce((s, d) => s + Number(d.donationsCount || 0), 0)
    const totalVerifiedSum = donorsList.reduce((s, d) => s + Number(d.totalDonated || 0), 0)
    const repeatDonors = donorsList.filter((d) => Number(d.donationsCount || 0) >= 2).length
    return {
      totalUniqueDonors,
      totalTransactions,
      totalVerifiedSum,
      repeatDonors,
    }
  }, [donorsList])

  // Open Add User Modal
  const handleOpenAdd = () => {
    setModalMode('add')
    setEditingUser(null)
    setFormData({
      name: '',
      email: '',
      phone: '',
      role: 'Admin Sedekah',
      status: 'Aktif',
      password: '',
      address: '',
      bio: ''
    })
    setShowEditModal(true)
  }

  // Open Edit User Modal
  const handleOpenEdit = (user) => {
    setModalMode('edit')
    setEditingUser(user)
    setFormData({
      name: user.name,
      email: user.email,
      phone: user.phone || '',
      role: normalizeRole(user.role),
      status: user.status,
      password: '',
      address: user.address || '',
      bio: user.bio || ''
    })
    setShowEditModal(true)
  }

  // Toggle user active status
  const handleToggleStatus = async (userId) => {
    const target = users.find((u) => u.id === userId)
    if (!target) return
    const newStatus = target.status === 'Aktif' ? 'Nonaktif' : 'Aktif'
    try {
      const res = await userApi.updateStatus(userId, newStatus)
      setUsers((prev) => prev.map((u) => (u.id === userId ? res.data : u)))
      onShowToast('Status Pengguna', `${target.name} kini berstatus ${newStatus}.`)
    } catch (error) {
      onShowToast('Gagal', error.message || 'Gagal mengubah status pengurus.')
    }
  }

  // Delete user
  const handleDeleteUser = async (user) => {
    if (user.id === currentUser?.id) {
      onShowToast('Tidak Diizinkan', 'Akun yang sedang login tidak dapat dihapus.')
      return
    }
    if (!confirm(`Hapus pengurus "${user.name}"?`)) return
    try {
      await userApi.remove(user.id)
      setUsers((prev) => prev.filter((u) => u.id !== user.id))
      onShowToast('Dihapus', `Pengurus ${user.name} berhasil dihapus.`)
    } catch (error) {
      onShowToast('Gagal', error.message || 'Gagal menghapus pengurus.')
    }
  }

  // Submit Add/Edit User
  const handleSubmitUser = async (e) => {
    e.preventDefault()
    if (!formData.name || !formData.email) {
      onShowToast('Validasi Gagal', 'Mohon isi nama lengkap dan alamat email.')
      return
    }

    if (modalMode === 'add') {
      if (!formData.password || formData.password.length < 6) {
        onShowToast('Validasi Gagal', 'Kata sandi minimal 6 karakter untuk akun baru.')
        return
      }
      try {
        const res = await userApi.create(formData)
        setUsers((prev) => [res.data, ...prev])
        onShowToast('Sukses', `Pengurus ${formData.name} berhasil ditambahkan.`)
      } catch (error) {
        onShowToast('Gagal', error.message || 'Gagal membuat pengurus baru.')
        return
      }
    } else if (editingUser) {
      try {
        const payload = { ...formData }
        delete payload.password
        const res = await userApi.update(editingUser.id, payload)
        setUsers((prev) =>
          prev.map((u) => (u.id === editingUser.id ? res.data : u))
        )
        onShowToast('Sukses', `Data pengurus ${formData.name} berhasil diperbarui.`)
      } catch (error) {
        onShowToast('Gagal', error.message || 'Gagal memperbarui data pengurus.')
        return
      }
    }
    setShowEditModal(false)
  }

  const formatDonorDate = (val) => {
    if (!val) return '-'
    const parsed = new Date(val)
    if (Number.isNaN(parsed.getTime())) return String(val)
    return parsed.toLocaleDateString('id-ID', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    })
  }

  const handleOpenDonorWa = (donor) => {
    const latestTrx = donor.donations?.[0] || null
    const programTitle =
      latestTrx?.program || donor.programsSupported?.[0] || 'Program Sedekah KitaSedekah.id'
    setWaDonorModal(donor)
    setWaDonorPhone(donor.phone && donor.phone !== '-' ? donor.phone : '')
    setWaDonorMessage(
      `Assalamu'alaikum Warahmatullahi Wabarakatuh, Bpk/Ibu *${donor.name}*.\n\nTerima kasih atas amanah kebaikan Anda pada program *${programTitle}* melalui Komunitas KitaSedekah.id (Yayasan Ponpes Motivator Qur'an Ciampea Kab. Bogor).\n\nSemoga Allah SWT membalas kebaikan Anda dengan pahala berlipat ganda, kesehatan, dan keberkahan rezeki. Aamiin.`
    )
  }

  const handleSendDonorWaFonnte = async (e) => {
    e.preventDefault()
    if (!waDonorModal || !waDonorPhone.trim() || !waDonorMessage.trim()) {
      onShowToast('Validasi Gagal', 'Nomor WhatsApp dan isi pesan wajib diisi.')
      return
    }
    setWaDonorSending(true)
    try {
      const latestVerifiedOrAny = waDonorModal.donations?.[0] || null
      await whatsappApi.send({
        donationId: latestVerifiedOrAny?.id || null,
        phone: waDonorPhone.trim(),
        templateType: 'receipt',
        message: waDonorMessage.trim(),
      })
      onShowToast(
        'WhatsApp Terkirim via Fonnte',
        `Pesan berhasil dikirim ke ${waDonorPhone.trim()} melalui perangkat Fonnte (+62 882-1466-7600).`
      )
      setWaDonorModal(null)
    } catch (error) {
      onShowToast('Gagal Kirim Fonnte', error.message || 'Gagal mengirim pesan WhatsApp via Fonnte.')
    } finally {
      setWaDonorSending(false)
    }
  }

  const getRoleBadgeStyle = (role) => {
    const normalized = normalizeRole(role)
    if (normalized === 'super_admin') {
      return 'bg-purple-50 text-purple-800 border-purple-200'
    }
    if (normalized === 'Admin Sedekah') {
      return 'bg-emerald-50 text-emerald-800 border-emerald-200'
    }
    if (normalized === 'Admin Konten') {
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
            {donorOnly ? 'Direktori & Audit Donatur' : 'Manajemen Pengurus & Hak Akses'}
          </h2>
          <p className="mt-1 text-xs text-muted sm:text-sm">
            {donorOnly
              ? 'Daftar donatur otomatis dari transaksi sedekah publik tanpa wajib login.'
              : 'Kelola akun pengurus internal yayasan (khusus Super Admin) serta direktori donatur.'}
          </p>
        </div>

        {/* Sub-tab Navigation (tanpa switch-role atau login bypass) */}
        {!donorOnly && (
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
          </div>
        )}
      </div>

      {/* Sesi Pengguna Aktif Banner (Tanpa Beralih Akun) */}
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

          <span className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-200 bg-emerald-50/70 px-3 py-1.5 text-xs font-bold text-forest">
            <KeyRound size={13} /> Autentikasi JWT &amp; Session Aktif
          </span>
        </div>
      </div>

      {/* TAB 1: MANAJEMEN AKTOR PENGURUS & HAK AKSES */}
      {activeSubTab === 'roles' && (
        <div className="space-y-6">
          {/* KPI Role Stats (Super Admin, Admin Sedekah, Admin Konten) */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3 lg:gap-4">
            <div className="rounded-2xl border border-purple-200 bg-purple-50/50 p-4 shadow-soft">
              <div className="flex items-center justify-between">
                <span className="rounded-lg bg-purple-600 p-1.5 text-white">
                  <ShieldCheck size={16} />
                </span>
                <span className="rounded-full bg-purple-100 px-2.5 py-0.5 text-[10px] font-black text-purple-800">
                  Pengawas Sistem
                </span>
              </div>
              <p className="mt-3 text-xs font-medium text-purple-800">Super Admin</p>
              <p className="mt-0.5 text-lg font-black text-purple-950">
                {users.filter((u) => normalizeRole(u.role) === 'super_admin').length} Akun
              </p>
              <p className="mt-1 text-[11px] text-purple-700">Manajemen Pengurus &amp; Laporan Lintas Admin</p>
            </div>

            <div className="rounded-2xl border border-emerald-200 bg-emerald-50/50 p-4 shadow-soft">
              <div className="flex items-center justify-between">
                <span className="rounded-lg bg-emerald-600 p-1.5 text-white">
                  <ShieldCheck size={16} />
                </span>
                <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 text-[10px] font-black text-emerald-800">
                  Keuangan &amp; Donatur
                </span>
              </div>
              <p className="mt-3 text-xs font-medium text-emerald-800">Admin Sedekah</p>
              <p className="mt-0.5 text-lg font-black text-emerald-950">
                {users.filter((u) => normalizeRole(u.role) === 'Admin Sedekah').length} Akun
              </p>
              <p className="mt-1 text-[11px] text-emerald-700">Transaksi, Kas Sedekah &amp; Direktori Donatur</p>
            </div>

            <div className="rounded-2xl border border-blue-200 bg-blue-50/50 p-4 shadow-soft">
              <div className="flex items-center justify-between">
                <span className="rounded-lg bg-blue-600 p-1.5 text-white">
                  <FileText size={16} />
                </span>
                <span className="rounded-full bg-blue-100 px-2.5 py-0.5 text-[10px] font-black text-blue-800">
                  Konten &amp; Program
                </span>
              </div>
              <p className="mt-3 text-xs font-medium text-blue-800">Admin Konten</p>
              <p className="mt-0.5 text-lg font-black text-blue-950">
                {users.filter((u) => normalizeRole(u.role) === 'Admin Konten').length} Akun
              </p>
              <p className="mt-1 text-[11px] text-blue-700">Program Donasi, Kabar Berita, &amp; Galeri</p>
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
              <button
                type="button"
                onClick={handleOpenAdd}
                className="inline-flex items-center gap-1.5 rounded-xl bg-forest px-3.5 py-2 text-xs font-bold text-white shadow-xs hover:bg-forest/90 transition"
              >
                <Plus size={14} /> Tambah Pengurus
              </button>
            </div>
          </div>

          {/* Users Table */}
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
                            <button
                              type="button"
                              onClick={() => handleOpenEdit(user)}
                              title="Ubah Data Profil"
                              className="rounded-lg border border-slate-200 bg-white p-1.5 text-slate-600 hover:border-forest hover:text-forest transition"
                            >
                              <Pencil size={14} />
                            </button>
                            {user.id !== currentUser?.id && (
                              <button
                                type="button"
                                onClick={() => handleDeleteUser(user)}
                                title="Hapus Pengurus"
                                className="rounded-lg border border-slate-200 bg-white p-1.5 text-rose-600 hover:border-rose-300 hover:bg-rose-50 transition"
                              >
                                <Trash2 size={14} />
                              </button>
                            )}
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
              Pemisahan tanggung jawab sistem antara Super Admin, Admin Sedekah, dan Admin Konten:
            </p>

            <div className="mt-4 grid gap-4 sm:grid-cols-3">
              {/* Super Admin */}
              <div className="rounded-2xl border border-purple-200 bg-purple-50/50 p-4 text-xs">
                <div className="flex items-center gap-2 mb-2">
                  <span className="rounded-lg bg-purple-600 p-1.5 text-white">
                    <ShieldCheck size={16} />
                  </span>
                  <p className="font-extrabold text-purple-900 text-sm">1. Super Admin</p>
                </div>
                <p className="text-[11px] text-purple-800 mb-3">
                  Wewenang penuh manajemen pengurus, laporan lintas admin, dan pengawasan seluruh modul:
                </p>
                <ul className="space-y-1.5 text-[11px] text-purple-950 font-medium">
                  <li className="flex items-center gap-2">✓ Manajemen akun &amp; role pengurus yayasan</li>
                  <li className="flex items-center gap-2">✓ Laporan analitik lintas Admin Sedekah &amp; Konten</li>
                  <li className="flex items-center gap-2">✓ Penugasan operasional antar admin</li>
                  <li className="flex items-center gap-2">✓ Audit direktori donatur &amp; keuangan</li>
                </ul>
              </div>

              {/* Admin Sedekah */}
              <div className="rounded-2xl border border-emerald-200 bg-emerald-50/50 p-4 text-xs">
                <div className="flex items-center gap-2 mb-2">
                  <span className="rounded-lg bg-emerald-600 p-1.5 text-white">
                    <ShieldCheck size={16} />
                  </span>
                  <p className="font-extrabold text-emerald-900 text-sm">2. Admin Sedekah</p>
                </div>
                <p className="text-[11px] text-emerald-800 mb-3">
                  Wewenang operasional transaksi, direktori donatur, dan perbendaharaan kas:
                </p>
                <ul className="space-y-1.5 text-[11px] text-emerald-950 font-medium">
                  <li className="flex items-center gap-2">✓ Verifikasi mutasi transaksi donasi masuk &amp; Midtrans</li>
                  <li className="flex items-center gap-2">✓ Realisasi penyaluran dana santunan</li>
                  <li className="flex items-center gap-2">✓ Audit direktori donatur terdaftar</li>
                  <li className="flex items-center gap-2">✓ Akses neraca keuangan &amp; ekspor laporan kas</li>
                </ul>
              </div>

              {/* Admin Konten */}
              <div className="rounded-2xl border border-blue-200 bg-blue-50/50 p-4 text-xs">
                <div className="flex items-center gap-2 mb-2">
                  <span className="rounded-lg bg-blue-600 p-1.5 text-white">
                    <FileText size={16} />
                  </span>
                  <p className="font-extrabold text-blue-900 text-sm">3. Admin Konten</p>
                </div>
                <p className="text-[11px] text-blue-800 mb-3">
                  Wewenang publikasi program, kategori, berita, dan dokumentasi lapangan (diblokir dari Direktori Donatur):
                </p>
                <ul className="space-y-1.5 text-[11px] text-blue-950 font-medium">
                  <li className="flex items-center gap-2">✓ Mengelola kampanye sedekah, kategori manual &amp; durasi</li>
                  <li className="flex items-center gap-2">✓ Publikasi berita kegiatan penyaluran dan artikel</li>
                  <li className="flex items-center gap-2">✓ Upload foto dokumentasi lapangan</li>
                  <li className="flex items-center gap-2">✓ Pengaturan materi landing page publik</li>
                </ul>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: DATABASE & DIREKTORI DONATUR (DIKELOMPOKKAN BERDASARKAN NO. WHATSAPP) */}
      {activeSubTab === 'donor-directory' && (
        <div className="space-y-6">
          {/* KPI Summary */}
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:gap-4">
            <div className="rounded-2xl border border-slate-200/70 bg-white p-4 shadow-soft">
              <p className="text-xs font-medium text-muted">Donatur Unik (By No. WA)</p>
              <p className="mt-1.5 text-2xl font-black text-ink">{donorStats.totalUniqueDonors}</p>
              <p className="mt-1 text-[11px] text-emerald-600 font-semibold">Termasuk Guest Checkout</p>
            </div>
            <div className="rounded-2xl border border-emerald-100 bg-emerald-50/40 p-4 shadow-soft">
              <p className="text-xs font-medium text-emerald-800">Total Sedekah Terverifikasi</p>
              <p className="mt-1.5 text-xl font-black text-forest">{money(donorStats.totalVerifiedSum)}</p>
              <p className="mt-1 text-[11px] text-emerald-700">Akumulasi seluruh donatur</p>
            </div>
            <div className="rounded-2xl border border-slate-200/70 bg-white p-4 shadow-soft">
              <p className="text-xs font-medium text-muted">Total Riwayat Transaksi</p>
              <p className="mt-1.5 text-2xl font-black text-slate-800">{donorStats.totalTransactions}</p>
              <p className="mt-1 text-[11px] text-muted">Seluruh status donasi</p>
            </div>
            <div className="rounded-2xl border border-sky-100 bg-sky-50/40 p-4 shadow-soft">
              <p className="text-xs font-medium text-sky-800">Donatur Berulang (≥ 2x)</p>
              <p className="mt-1.5 text-2xl font-black text-sky-900">{donorStats.repeatDonors}</p>
              <p className="mt-1 text-[11px] text-sky-700">Loyal berdasarkan No. WA</p>
            </div>
          </div>

          {/* Search & Filter Bar */}
          <div className="flex flex-col gap-3 rounded-2xl border border-slate-200/70 bg-white p-4 shadow-soft sm:flex-row sm:items-center sm:justify-between">
            <div className="relative flex-1 max-w-md">
              <Search size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={donorQuery}
                onChange={(e) => setDonorQuery(e.target.value)}
                placeholder="Cari No. WhatsApp, nama donatur, ID transaksi, atau program..."
                className="w-full rounded-xl border border-slate-200 bg-slate-50/60 py-2.5 pl-10 pr-3 text-xs outline-none focus:border-forest focus:bg-white"
              />
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div className="flex items-center rounded-xl bg-slate-100 p-1">
                {[
                  { id: 'Semua', label: 'Semua' },
                  { id: 'Terverifikasi', label: 'Terverifikasi' },
                  { id: 'Menunggu', label: 'Menunggu' },
                  { id: 'Repeat', label: 'Donatur ≥ 2x' },
                ].map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setDonorFilter(tab.id)}
                    className={`rounded-lg px-2.5 py-1 text-xs font-bold transition ${
                      donorFilter === tab.id
                        ? 'bg-white text-forest shadow-xs'
                        : 'text-slate-600 hover:text-ink'
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>

              <button
                type="button"
                onClick={loadDonorsDirectory}
                disabled={loadingDonors}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
              >
                <RefreshCw size={13} className={loadingDonors ? 'animate-spin' : ''} />
                <span>Segarkan</span>
              </button>
            </div>
          </div>

          {/* Database Table Grouped by WhatsApp Number */}
          <div className="overflow-hidden rounded-2xl border border-slate-200/70 bg-white shadow-soft">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 border-b border-slate-100 px-5 py-3.5">
              <div>
                <h3 className="text-sm font-extrabold text-ink">
                  Database Donatur Platform (Dikelompokkan per No. WhatsApp)
                </h3>
                <p className="text-[11px] text-muted">
                  Menampilkan {filteredDonors.length} dari {donorsList.length} kontak donatur yang pernah bertransaksi (termasuk Guest Checkout tanpa login).
                </p>
              </div>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-3 py-1 text-[10px] font-bold text-forest border border-emerald-200 self-start sm:self-auto">
                <Phone size={12} /> Grouped by WhatsApp
              </span>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full min-w-[820px] text-left">
                <thead className="bg-slate-50/70 text-[10px] uppercase tracking-wider text-slate-400">
                  <tr>
                    <th className="px-5 py-3 font-bold">Donatur &amp; No. WhatsApp</th>
                    <th className="px-4 py-3 font-bold">Frekuensi Donasi</th>
                    <th className="px-4 py-3 font-bold">Total Terverifikasi</th>
                    <th className="px-4 py-3 font-bold">Program Didukung</th>
                    <th className="px-4 py-3 font-bold">Transaksi Terakhir</th>
                    <th className="px-4 py-3 font-bold text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-xs text-ink">
                  {filteredDonors.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="px-5 py-10 text-center text-muted">
                        Tidak ada data donatur yang cocok dengan pencarian atau filter saat ini.
                      </td>
                    </tr>
                  ) : (
                    filteredDonors.map((d) => {
                      const extraAliases = (d.aliases || []).filter((a) => a && a !== d.name)
                      return (
                        <tr key={d.id} className="hover:bg-slate-50/70 transition">
                          <td className="px-5 py-3.5">
                            <div className="flex items-center gap-3">
                              <div className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-emerald-50 text-forest font-extrabold text-xs border border-emerald-200">
                                {(d.name || 'HA').slice(0, 2).toUpperCase()}
                              </div>
                              <div className="min-w-0">
                                <div className="flex flex-wrap items-center gap-1.5">
                                  <span className="font-extrabold text-ink text-sm">{d.name}</span>
                                  <span className="rounded-md bg-slate-100 px-1.5 py-0.5 text-[9px] font-bold text-slate-600">
                                    Guest
                                  </span>
                                </div>
                                <div className="mt-0.5 flex items-center gap-1.5">
                                  <span className="font-mono text-[11px] font-bold text-forest">
                                    {d.phone && d.phone !== '-' ? d.phone : 'Tanpa No. WhatsApp'}
                                  </span>
                                  {d.waDigits && (
                                    <button
                                      type="button"
                                      onClick={() => handleOpenDonorWa(d)}
                                      className="inline-flex items-center gap-0.5 rounded bg-emerald-50 px-1.5 py-0.5 text-[10px] font-bold text-emerald-700 hover:bg-emerald-100"
                                      title="Kirim pesan WhatsApp via Fonnte (+62 882-1466-7600)"
                                    >
                                      <MessageCircle size={10} /> Kirim WA
                                    </button>
                                  )}
                                </div>
                                {extraAliases.length > 0 && (
                                  <p className="mt-0.5 text-[10px] text-muted truncate max-w-[240px]">
                                    Nama lain: {extraAliases.join(', ')}
                                  </p>
                                )}
                              </div>
                            </div>
                          </td>
                          <td className="px-4 py-3.5">
                            <p className="font-extrabold text-ink">{d.donationsCount || 0}x Donasi</p>
                            <p className="text-[10px] text-muted">
                              <span className="text-emerald-700 font-semibold">{d.verifiedCount || 0} sah</span>
                              {(d.pendingCount || 0) > 0 && (
                                <span className="text-amber-600 font-semibold"> · {d.pendingCount} pending</span>
                              )}
                            </p>
                          </td>
                          <td className="px-4 py-3.5">
                            <p className="font-extrabold text-forest text-sm">{money(d.totalDonated || 0)}</p>
                            {(d.pendingAmount || 0) > 0 && (
                              <p className="text-[10px] text-amber-700">
                                +{money(d.pendingAmount)} menunggu
                              </p>
                            )}
                          </td>
                          <td className="px-4 py-3.5">
                            <div className="flex flex-wrap gap-1 max-w-[220px]">
                              {(d.programsSupported || []).slice(0, 2).map((prog) => (
                                <span
                                  key={prog}
                                  className="rounded-md bg-slate-100 px-2 py-0.5 text-[10px] font-semibold text-slate-700 truncate max-w-[200px]"
                                >
                                  {prog}
                                </span>
                              ))}
                              {(d.programsSupported || []).length > 2 && (
                                <span className="text-[10px] font-bold text-forest">
                                  +{d.programsSupported.length - 2} program
                                </span>
                              )}
                              {(d.programsSupported || []).length === 0 && (
                                <span className="text-[11px] text-muted">-</span>
                              )}
                            </div>
                          </td>
                          <td className="px-4 py-3.5">
                            <p className="font-semibold text-slate-700 flex items-center gap-1">
                              <Calendar size={12} className="text-slate-400" />
                              {formatDonorDate(d.lastDonationDate)}
                            </p>
                          </td>
                          <td className="px-4 py-3.5 text-right">
                            <button
                              type="button"
                              onClick={() => setSelectedDonorDetail(d)}
                              className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-200 bg-emerald-50/70 px-3 py-1.5 text-[11px] font-bold text-forest hover:bg-emerald-100 transition"
                            >
                              <Eye size={13} /> Detail &amp; Riwayat
                            </button>
                          </td>
                        </tr>
                      )
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* MODAL DETAIL DONATUR & RIWAYAT TRANSAKSI PER NO. WHATSAPP */}
      {selectedDonorDetail && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/45 p-4 backdrop-blur-xs"
          onClick={() => setSelectedDonorDetail(null)}
        >
          <div
            className="w-full max-w-3xl max-h-[90vh] overflow-y-auto rounded-3xl bg-white p-6 shadow-2xl border border-slate-100"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3 border-b border-slate-100 pb-4">
              <div className="flex items-center gap-3">
                <div className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-emerald-50 text-forest font-black text-base border border-emerald-200">
                  {(selectedDonorDetail.name || 'HA').slice(0, 2).toUpperCase()}
                </div>
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="text-lg font-black text-ink">{selectedDonorDetail.name}</h3>
                    <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 text-[10px] font-bold text-forest border border-emerald-200">
                      Guest Checkout (Tanpa Login)
                    </span>
                  </div>
                  <div className="mt-1 flex flex-wrap items-center gap-3 text-xs text-muted">
                    <span className="inline-flex items-center gap-1 font-mono font-bold text-forest">
                      <Phone size={12} /> {selectedDonorDetail.phone || '-'}
                    </span>
                    {selectedDonorDetail.email && (
                      <span>· {selectedDonorDetail.email}</span>
                    )}
                    {selectedDonorDetail.address && (
                      <span className="inline-flex items-center gap-1">
                        <MapPin size={12} /> {selectedDonorDetail.address}
                      </span>
                    )}
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setSelectedDonorDetail(null)}
                className="rounded-xl p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
                aria-label="Tutup modal detail donatur"
              >
                <X size={18} />
              </button>
            </div>

            {/* Ringkasan Statistik Kontak WA Ini */}
            <div className="mt-4 grid grid-cols-3 gap-3 text-xs">
              <div className="rounded-2xl bg-emerald-50/60 border border-emerald-100 p-3.5">
                <p className="text-[11px] text-emerald-800 font-medium">Total Sedekah Sah</p>
                <p className="mt-1 text-base font-black text-forest">
                  {money(selectedDonorDetail.totalDonated || 0)}
                </p>
              </div>
              <div className="rounded-2xl bg-slate-50 border border-slate-100 p-3.5">
                <p className="text-[11px] text-muted font-medium">Total Transaksi</p>
                <p className="mt-1 text-base font-black text-ink">
                  {selectedDonorDetail.donationsCount || 0} Kali
                </p>
              </div>
              <div className="rounded-2xl bg-slate-50 border border-slate-100 p-3.5">
                <p className="text-[11px] text-muted font-medium">Menunggu Verifikasi</p>
                <p className="mt-1 text-base font-black text-amber-700">
                  {money(selectedDonorDetail.pendingAmount || 0)}
                </p>
              </div>
            </div>

            {/* Tabel Riwayat Transaksi */}
            <div className="mt-5">
              <div className="flex items-center justify-between mb-2.5">
                <h4 className="text-xs font-extrabold text-ink">
                  Riwayat Semua Donasi ({(selectedDonorDetail.donations || []).length})
                </h4>
                {selectedDonorDetail.waDigits && (
                  <button
                    type="button"
                    onClick={() => handleOpenDonorWa(selectedDonorDetail)}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-forest px-3 py-1.5 text-[11px] font-bold text-white hover:bg-forest/90"
                  >
                    <MessageCircle size={13} /> Kirim WA via Fonnte
                  </button>
                )}
              </div>
              <div className="overflow-x-auto rounded-2xl border border-slate-200/80">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 text-[10px] uppercase tracking-wider text-slate-400">
                    <tr>
                      <th className="px-3.5 py-2.5 font-bold">ID &amp; Tanggal</th>
                      <th className="px-3.5 py-2.5 font-bold">Nama Tercatat</th>
                      <th className="px-3.5 py-2.5 font-bold">Program</th>
                      <th className="px-3.5 py-2.5 font-bold">Nominal</th>
                      <th className="px-3.5 py-2.5 font-bold">Metode</th>
                      <th className="px-3.5 py-2.5 font-bold">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {(selectedDonorDetail.donations || []).length === 0 ? (
                      <tr>
                        <td colSpan={6} className="py-6 text-center text-muted">
                          Belum ada riwayat transaksi tercatat untuk kontak ini.
                        </td>
                      </tr>
                    ) : (
                      selectedDonorDetail.donations.map((trx) => (
                        <tr key={trx.id} className="hover:bg-slate-50">
                          <td className="px-3.5 py-2.5">
                            <p className="font-mono font-bold text-forest">{trx.id}</p>
                            <p className="text-[10px] text-muted">{formatDonorDate(trx.date)}</p>
                          </td>
                          <td className="px-3.5 py-2.5 font-semibold text-ink">
                            {trx.donorNameUsed || selectedDonorDetail.name}
                          </td>
                          <td className="px-3.5 py-2.5 text-slate-700">{trx.program}</td>
                          <td className="px-3.5 py-2.5 font-extrabold text-ink">{money(trx.amount)}</td>
                          <td className="px-3.5 py-2.5 text-slate-600">{trx.method}</td>
                          <td className="px-3.5 py-2.5">
                            <span
                              className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold ${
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
      )}

      {/* MODAL KIRIM WHATSAPP DONATUR VIA FONNTE */}
      {waDonorModal && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4 backdrop-blur-xs"
          onClick={() => setWaDonorModal(null)}
        >
          <div
            className="w-full max-w-md rounded-3xl bg-white p-6 shadow-2xl border border-slate-100"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between border-b border-slate-100 pb-3">
              <div>
                <span className="text-[10px] font-bold uppercase tracking-wider text-forest">
                  Fonnte WhatsApp Gateway · +62 882-1466-7600
                </span>
                <h3 className="text-base font-extrabold text-ink">
                  Kirim Pesan ke {waDonorModal.name}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setWaDonorModal(null)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100"
                aria-label="Tutup modal WhatsApp"
              >
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleSendDonorWaFonnte} className="mt-4 space-y-3 text-xs">
              <div>
                <label className="block font-bold text-ink mb-1">Nomor WhatsApp Tujuan</label>
                <input
                  type="text"
                  required
                  value={waDonorPhone}
                  onChange={(e) => setWaDonorPhone(e.target.value)}
                  placeholder="08xxxxxxxxxx"
                  className="w-full rounded-xl border border-slate-200 p-2.5 font-mono font-bold outline-none focus:border-forest"
                />
              </div>

              <div>
                <label className="block font-bold text-ink mb-1">Isi Pesan &amp; Doa</label>
                <textarea
                  rows={6}
                  required
                  value={waDonorMessage}
                  onChange={(e) => setWaDonorMessage(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 p-2.5 outline-none focus:border-forest leading-relaxed"
                />
              </div>

              <div className="flex flex-wrap items-center justify-end gap-2 pt-2 border-t border-slate-100">
                {waDonorModal.waDigits && (
                  <a
                    href={`https://wa.me/${waDonorModal.waDigits}?text=${encodeURIComponent(waDonorMessage)}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 rounded-xl border border-slate-200 px-3 py-2 font-bold text-slate-600 hover:bg-slate-50"
                  >
                    <ExternalLink size={13} /> WA Web
                  </a>
                )}
                <button
                  type="submit"
                  disabled={waDonorSending}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-forest px-4 py-2 font-bold text-white shadow-md hover:bg-forest/90 disabled:opacity-60"
                >
                  <Send size={13} />
                  <span>{waDonorSending ? 'Mengirim...' : 'Kirim via Fonnte'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL TAMBAH / EDIT PENGURUS */}
      {showEditModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/40 p-4 backdrop-blur-xs">
          <div className="w-full max-w-md max-h-[90vh] overflow-y-auto rounded-3xl bg-white p-6 shadow-2xl animate-fade-in border border-slate-100">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div>
                <h3 className="text-base font-extrabold text-ink">
                  {modalMode === 'add' ? 'Tambah Pengurus Baru' : 'Edit Profil Pengurus'}
                </h3>
                <p className="text-xs text-muted">
                  {modalMode === 'add'
                    ? 'Buat akun pengurus internal yayasan'
                    : `Perbarui data profil ${editingUser?.name}`}
                </p>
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

              {modalMode === 'add' && (
                <div>
                  <label className="block font-bold text-ink">Kata Sandi Awal</label>
                  <input
                    type="password"
                    required
                    minLength={6}
                    value={formData.password}
                    onChange={(e) => setFormData({ ...formData, password: e.target.value })}
                    placeholder="Minimal 6 karakter"
                    className="mt-1 w-full rounded-xl border border-slate-200 p-2.5 outline-none focus:border-forest"
                  />
                </div>
              )}

              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="block font-bold text-ink">Peran (Role Sistem)</label>
                  <select
                    value={formData.role}
                    onChange={(e) => setFormData({ ...formData, role: e.target.value })}
                    className="mt-1 w-full rounded-xl border border-slate-200 p-2.5 outline-none focus:border-forest font-bold text-slate-700"
                  >
                    <option value="super_admin">Super Admin</option>
                    <option value="Admin Sedekah">Admin Sedekah</option>
                    <option value="Admin Konten">Admin Konten</option>
                  </select>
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
                  {modalMode === 'add' ? 'Tambah Pengurus' : 'Simpan Perubahan'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  )
}
