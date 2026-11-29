import React, { useState } from 'react'
import { adminUsers } from '../../data'
import {
  UserPlus, Pencil, Trash2, X, Save, ShieldCheck,
  ShieldAlert, Search, User
} from 'lucide-react'

const ROLES = ['Admin Sedekah', 'Admin Konten']
const STATUS_OPT = ['Aktif', 'Nonaktif']

const emptyForm = {
  name: '', email: '', password: '', role: 'Admin Sedekah', status: 'Aktif',
  phone: '', address: '', bio: ''
}

function Badge({ status }) {
  return (
    <span className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[10px] font-bold ${
      status === 'Aktif'
        ? 'bg-emerald-100 text-emerald-700'
        : 'bg-slate-100 text-slate-500'
    }`}>
      {status === 'Aktif' ? <ShieldCheck size={10} /> : <ShieldAlert size={10} />}
      {status}
    </span>
  )
}

export default function ManajemenAkun() {
  const [users, setUsers] = useState(() =>
    adminUsers.map((u) => ({ ...u }))
  )
  const [search, setSearch] = useState('')
  const [modal, setModal] = useState(null) // null | { mode: 'add'|'edit', data }
  const [form, setForm] = useState(emptyForm)
  const [deleteTarget, setDeleteTarget] = useState(null)
  const [errors, setErrors] = useState({})

  const filtered = users.filter(
    (u) =>
      u.name.toLowerCase().includes(search.toLowerCase()) ||
      u.email.toLowerCase().includes(search.toLowerCase()) ||
      u.role.toLowerCase().includes(search.toLowerCase())
  )

  /* ── Form helpers ── */
  const openAdd = () => {
    setForm(emptyForm)
    setErrors({})
    setModal({ mode: 'add' })
  }

  const openEdit = (user) => {
    setForm({ ...user, password: '' })
    setErrors({})
    setModal({ mode: 'edit', data: user })
  }

  const closeModal = () => setModal(null)

  const validate = () => {
    const e = {}
    if (!form.name.trim()) e.name = 'Nama wajib diisi'
    if (!form.email.trim()) e.email = 'Email wajib diisi'
    else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email)) e.email = 'Format email tidak valid'
    if (modal?.mode === 'add' && !form.password) e.password = 'Kata sandi wajib diisi untuk akun baru'
    // Cek duplikat email
    const dup = users.find(
      (u) => u.email === form.email.trim() && u.id !== modal?.data?.id
    )
    if (dup) e.email = 'Email sudah digunakan akun lain'
    return e
  }

  const handleSave = (e) => {
    e.preventDefault()
    const e2 = validate()
    if (Object.keys(e2).length) { setErrors(e2); return }

    if (modal.mode === 'add') {
      const newUser = {
        ...form,
        id: `USR-${String(Date.now()).slice(-4)}`,
        joinedDate: new Date().toLocaleDateString('id-ID', { day: '2-digit', month: 'short', year: 'numeric' }),
        avatar: `https://ui-avatars.com/api/?name=${encodeURIComponent(form.name)}&background=10b981&color=fff&size=120`,
        totalDonated: 0,
        donationsCount: 0
      }
      setUsers((prev) => [newUser, ...prev])
    } else {
      setUsers((prev) =>
        prev.map((u) =>
          u.id === modal.data.id
            ? { ...u, ...form, password: form.password || u.password }
            : u
        )
      )
    }
    closeModal()
  }

  const handleDelete = () => {
    setUsers((prev) => prev.filter((u) => u.id !== deleteTarget.id))
    setDeleteTarget(null)
  }

  const Field = ({ id, label, required, error, children }) => (
    <div>
      <label htmlFor={id} className="mb-1 block text-xs font-semibold text-ink">
        {label}{required && <span className="ml-0.5 text-red-500">*</span>}
      </label>
      {children}
      {error && <p className="mt-1 text-[11px] text-red-500">{error}</p>}
    </div>
  )

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-xl font-black text-ink">Manajemen Akun Admin</h2>
          <p className="text-xs text-muted mt-0.5">Kelola akun admin internal — data dummy prototype</p>
        </div>
        <button
          type="button"
          onClick={openAdd}
          className="flex items-center gap-2 rounded-xl bg-forest px-4 py-2.5 text-xs font-bold text-white shadow-md shadow-emerald-900/20 transition hover:bg-emerald-700"
        >
          <UserPlus size={14} /> Tambah Admin
        </button>
      </div>

      {/* Search */}
      <div className="relative max-w-xs">
        <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
        <input
          type="search"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Cari nama, email, atau role…"
          className="w-full rounded-xl border border-slate-200 bg-white py-2.5 pl-8 pr-4 text-xs text-ink focus:border-forest focus:outline-none focus:ring-2 focus:ring-emerald-100"
        />
      </div>

      {/* Tabel */}
      <div className="overflow-x-auto rounded-2xl border border-slate-100 bg-white shadow-sm">
        <table className="min-w-full text-xs">
          <thead>
            <tr className="border-b border-slate-100 bg-slate-50 text-[11px] font-bold uppercase tracking-wider text-muted">
              <th className="px-5 py-3 text-left">Admin</th>
              <th className="px-5 py-3 text-left">Role</th>
              <th className="px-5 py-3 text-left">Status</th>
              <th className="px-5 py-3 text-left">Bergabung</th>
              <th className="px-5 py-3 text-right">Aksi</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-50">
            {filtered.length === 0 && (
              <tr>
                <td colSpan={5} className="py-10 text-center text-muted">
                  Tidak ada akun ditemukan.
                </td>
              </tr>
            )}
            {filtered.map((u) => (
              <tr key={u.id} className="hover:bg-slate-50/60 transition">
                <td className="px-5 py-3">
                  <div className="flex items-center gap-3">
                    <img
                      src={u.avatar}
                      alt={u.name}
                      className="h-8 w-8 rounded-xl object-cover border border-slate-100"
                    />
                    <div>
                      <p className="font-bold text-ink">{u.name}</p>
                      <p className="text-[10px] text-muted">{u.email}</p>
                    </div>
                  </div>
                </td>
                <td className="px-5 py-3">
                  <span className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold ${
                    u.role === 'Admin Sedekah'
                      ? 'bg-emerald-100 text-emerald-700'
                      : 'bg-sky-100 text-sky-700'
                  }`}>
                    {u.role}
                  </span>
                </td>
                <td className="px-5 py-3"><Badge status={u.status} /></td>
                <td className="px-5 py-3 text-muted">{u.joinedDate || '—'}</td>
                <td className="px-5 py-3 text-right">
                  <div className="flex items-center justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => openEdit(u)}
                      aria-label={`Edit ${u.name}`}
                      className="rounded-lg border border-slate-200 p-1.5 text-slate-500 transition hover:border-forest hover:text-forest"
                    >
                      <Pencil size={13} />
                    </button>
                    <button
                      type="button"
                      onClick={() => setDeleteTarget(u)}
                      aria-label={`Hapus ${u.name}`}
                      className="rounded-lg border border-slate-200 p-1.5 text-slate-500 transition hover:border-red-400 hover:text-red-500"
                    >
                      <Trash2 size={13} />
                    </button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* ── Modal Tambah / Edit ── */}
      {modal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 px-4 backdrop-blur-sm">
          <div className="w-full max-w-lg rounded-3xl bg-white p-6 shadow-2xl">
            <div className="mb-5 flex items-center justify-between">
              <h3 className="text-base font-black text-ink">
                {modal.mode === 'add' ? 'Tambah Admin Baru' : 'Edit Akun Admin'}
              </h3>
              <button type="button" onClick={closeModal} aria-label="Tutup modal" className="rounded-xl p-1.5 text-slate-400 hover:bg-slate-100">
                <X size={16} />
              </button>
            </div>

            <form onSubmit={handleSave} noValidate className="space-y-4">
              <div className="grid gap-4 sm:grid-cols-2">
                <Field id="adm-name" label="Nama Lengkap" required error={errors.name}>
                  <input
                    id="adm-name"
                    type="text"
                    value={form.name}
                    onChange={(e) => setForm({ ...form, name: e.target.value })}
                    className={`w-full rounded-xl border py-2.5 px-3 text-sm text-ink focus:border-forest focus:outline-none focus:ring-2 focus:ring-emerald-100 ${errors.name ? 'border-red-300' : 'border-slate-200 bg-slate-50'}`}
                    placeholder="Nama admin"
                  />
                </Field>

                <Field id="adm-email" label="Email" required error={errors.email}>
                  <input
                    id="adm-email"
                    type="email"
                    value={form.email}
                    onChange={(e) => setForm({ ...form, email: e.target.value })}
                    className={`w-full rounded-xl border py-2.5 px-3 text-sm text-ink focus:border-forest focus:outline-none focus:ring-2 focus:ring-emerald-100 ${errors.email ? 'border-red-300' : 'border-slate-200 bg-slate-50'}`}
                    placeholder="admin@kitasedekah.id"
                  />
                </Field>

                <Field id="adm-role" label="Role" required>
                  <select
                    id="adm-role"
                    value={form.role}
                    onChange={(e) => setForm({ ...form, role: e.target.value })}
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2.5 px-3 text-sm text-ink focus:border-forest focus:outline-none"
                  >
                    {ROLES.map((r) => <option key={r}>{r}</option>)}
                  </select>
                </Field>

                <Field id="adm-status" label="Status" required>
                  <select
                    id="adm-status"
                    value={form.status}
                    onChange={(e) => setForm({ ...form, status: e.target.value })}
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2.5 px-3 text-sm text-ink focus:border-forest focus:outline-none"
                  >
                    {STATUS_OPT.map((s) => <option key={s}>{s}</option>)}
                  </select>
                </Field>

                <Field id="adm-pass" label={modal.mode === 'add' ? 'Kata Sandi' : 'Kata Sandi Baru (opsional)'} required={modal.mode === 'add'} error={errors.password}>
                  <input
                    id="adm-pass"
                    type="password"
                    value={form.password}
                    onChange={(e) => setForm({ ...form, password: e.target.value })}
                    className={`w-full rounded-xl border py-2.5 px-3 text-sm text-ink focus:border-forest focus:outline-none focus:ring-2 focus:ring-emerald-100 ${errors.password ? 'border-red-300' : 'border-slate-200 bg-slate-50'}`}
                    placeholder={modal.mode === 'edit' ? 'Biarkan kosong jika tidak diubah' : 'Minimal 6 karakter'}
                  />
                </Field>

                <Field id="adm-phone" label="Nomor Telepon">
                  <input
                    id="adm-phone"
                    type="tel"
                    value={form.phone}
                    onChange={(e) => setForm({ ...form, phone: e.target.value })}
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2.5 px-3 text-sm text-ink focus:border-forest focus:outline-none"
                    placeholder="08xx-xxxx-xxxx"
                  />
                </Field>
              </div>

              <Field id="adm-bio" label="Bio / Keterangan">
                <textarea
                  id="adm-bio"
                  value={form.bio}
                  onChange={(e) => setForm({ ...form, bio: e.target.value })}
                  rows={2}
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2.5 px-3 text-sm text-ink focus:border-forest focus:outline-none resize-none"
                  placeholder="Deskripsi singkat tugas admin…"
                />
              </Field>

              <div className="flex justify-end gap-2 pt-2">
                <button type="button" onClick={closeModal} className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-50">
                  Batal
                </button>
                <button type="submit" className="flex items-center gap-1.5 rounded-xl bg-forest px-5 py-2 text-xs font-bold text-white shadow-md shadow-emerald-900/20 transition hover:bg-emerald-700">
                  <Save size={13} />
                  {modal.mode === 'add' ? 'Simpan Admin' : 'Perbarui'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ── Modal Konfirmasi Hapus ── */}
      {deleteTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 px-4 backdrop-blur-sm">
          <div className="w-full max-w-sm rounded-3xl bg-white p-6 shadow-2xl text-center">
            <div className="mx-auto mb-3 grid h-12 w-12 place-items-center rounded-2xl bg-red-50">
              <Trash2 size={22} className="text-red-500" />
            </div>
            <h3 className="text-base font-black text-ink">Hapus Akun?</h3>
            <p className="mt-1 text-xs text-muted">
              Akun <span className="font-bold text-ink">{deleteTarget.name}</span> akan dihapus secara permanen dari sistem.
            </p>
            <div className="mt-5 flex justify-center gap-3">
              <button type="button" onClick={() => setDeleteTarget(null)} className="rounded-xl border border-slate-200 px-5 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-50">
                Batal
              </button>
              <button type="button" onClick={handleDelete} className="rounded-xl bg-red-500 px-5 py-2 text-xs font-bold text-white transition hover:bg-red-600">
                Ya, Hapus
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
