import React, { useState, useMemo, useEffect, useCallback } from 'react'
import {
  HeartHandshake, Plus, Search, Filter, CalendarDays, Users,
  Trash2, Eye, Pencil, CheckCircle2, AlertCircle, ArrowUpRight,
  Sparkles, Check, X, Leaf, Upload, Image as ImageIcon
} from 'lucide-react'
import { rupiah } from '../data'
import { programApi, programCategoryApi } from '../services/api'

const money = (n) => rupiah(n).replace(',00', '')

const PRESET_BANNERS = [
  {
    label: 'Paket Pangan',
    url: 'https://images.unsplash.com/photo-1593113598332-cd288d649433?auto=format&fit=crop&w=900&q=85'
  },
  {
    label: 'Pendidikan Santri',
    url: 'https://images.unsplash.com/photo-1509062522246-3755977927d7?auto=format&fit=crop&w=900&q=85'
  },
  {
    label: 'Air Bersih',
    url: 'https://images.unsplash.com/photo-1538300342682-cf57afb97285?auto=format&fit=crop&w=900&q=85'
  },
  {
    label: 'Layanan Medis',
    url: 'https://images.unsplash.com/photo-1584515979956-d9f6e5d09982?auto=format&fit=crop&w=900&q=85'
  },
  {
    label: 'Santunan Yatim',
    url: 'https://images.unsplash.com/photo-1488521787991-ed7bbaae773c?auto=format&fit=crop&w=900&q=85'
  },
  {
    label: 'Renovasi Fasilitas',
    url: 'https://images.unsplash.com/photo-1542810634-71277d95dcbb?auto=format&fit=crop&w=900&q=85'
  }
]

export default function ProgramsModule({
  programs,
  setPrograms,
  donations = [],
  hideDonorWidget = false,
  onShowToast
}) {
  const [query, setQuery] = useState('')
  const [categoryFilter, setCategoryFilter] = useState('Semua')
  const [statusFilter, setStatusFilter] = useState('Semua')
  const [showAddModal, setShowAddModal] = useState(false)
  const [selectedProgram, setSelectedProgram] = useState(null)

  const [modalMode, setModalMode] = useState('add') // 'add' | 'edit'

  // Form state
  const [form, setForm] = useState({
    id: '',
    title: '',
    category: 'Bantuan Pangan',
    customCategory: '',
    useManualCategory: false,
    target: '',
    startDate: new Date().toISOString().slice(0, 10),
    endDate: '',
    isUnlimited: false,
    status: 'Aktif',
    image: '',
    description: ''
  })

  const [masterCategories, setMasterCategories] = useState([
    'Bantuan Pangan',
    'Pendidikan',
    'Infrastruktur',
    'Kemanusiaan'
  ])

  const loadCategories = useCallback(async () => {
    try {
      const res = await programCategoryApi.list()
      if (Array.isArray(res.data) && res.data.length > 0) {
        setMasterCategories(res.data.map((c) => c.name))
      }
    } catch {
      // Fallback ke daftar kategori dari program eksisting
    }
  }, [])

  useEffect(() => {
    loadCategories()
  }, [loadCategories])

  const availableCategories = useMemo(() => {
    const merged = new Set(masterCategories)
    for (const p of programs) {
      if (p.category) merged.add(p.category)
    }
    return Array.from(merged)
  }, [masterCategories, programs])

  const manualCategoryDuplicate = useMemo(() => {
    if (!form.useManualCategory) return null
    const cleaned = form.customCategory.trim().replace(/\s+/g, ' ').toLowerCase()
    if (!cleaned) return null
    return (
      availableCategories.find(
        (c) => c.trim().replace(/\s+/g, ' ').toLowerCase() === cleaned
      ) || null
    )
  }, [form.useManualCategory, form.customCategory, availableCategories])

  const handleImageFileChange = (e) => {
    const file = e.target.files?.[0]
    if (file) {
      const reader = new FileReader()
      reader.onload = (event) => {
        setForm((prev) => ({ ...prev, image: event.target.result }))
      }
      reader.readAsDataURL(file)
    }
  }

  const categories = useMemo(
    () => ['Semua', ...availableCategories],
    [availableCategories]
  )

  const filteredPrograms = useMemo(() => {
    return programs.filter((p) => {
      const matchCat = categoryFilter === 'Semua' || p.category === categoryFilter
      const matchStatus = statusFilter === 'Semua' || p.status === statusFilter
      const text = `${p.title} ${p.category} ${p.description}`.toLowerCase()
      const matchQuery = text.includes(query.toLowerCase())
      return matchCat && matchStatus && matchQuery
    })
  }, [programs, query, categoryFilter, statusFilter])

  // Stats
  const stats = useMemo(() => {
    const totalTarget = programs.reduce((s, p) => s + (p.target || 0), 0)
    const totalCollected = programs.reduce((s, p) => s + (p.collected || 0), 0)
    const activeCount = programs.filter((p) => p.status === 'Aktif').length
    const finishedCount = programs.filter((p) => p.status === 'Tercapai').length
    return {
      total: programs.length,
      active: activeCount,
      finished: finishedCount,
      totalTarget,
      totalCollected,
      percentage: totalTarget > 0 ? Math.round((totalCollected / totalTarget) * 100) : 0
    }
  }, [programs])

  const handleOpenAdd = () => {
    const todayIso = new Date().toISOString().slice(0, 10)
    const defaultEnd = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000)
      .toISOString()
      .slice(0, 10)
    setModalMode('add')
    setForm({
      id: '',
      title: '',
      category: availableCategories[0] || 'Bantuan Pangan',
      customCategory: '',
      useManualCategory: false,
      target: '',
      startDate: todayIso,
      endDate: defaultEnd,
      isUnlimited: false,
      status: 'Aktif',
      image: 'https://images.unsplash.com/photo-1593113598332-cd288d649433?auto=format&fit=crop&w=900&q=85',
      description: ''
    })
    setShowAddModal(true)
  }

  const handleOpenEdit = (prog) => {
    const isPresetCat = availableCategories.some(
      (c) => c.toLowerCase() === String(prog.category || '').toLowerCase()
    )
    setModalMode('edit')
    setForm({
      id: prog.id,
      title: prog.title,
      category: isPresetCat ? prog.category : '__manual__',
      customCategory: isPresetCat ? '' : prog.category || '',
      useManualCategory: !isPresetCat,
      target: prog.target,
      startDate: prog.startDate || prog.start_date || new Date().toISOString().slice(0, 10),
      endDate: prog.isUnlimited ? '' : prog.endDate || prog.end_date || '',
      isUnlimited: Boolean(prog.isUnlimited),
      status: prog.status,
      image: prog.image,
      description: prog.description || ''
    })
    setShowAddModal(true)
  }

  const handleDelete = async (id, title) => {
    if (confirm(`Hapus program "${title}"?`)) {
      try {
        await programApi.remove(id)
        setPrograms((prev) => prev.filter((p) => p.id !== id))
        if (selectedProgram?.id === id) setSelectedProgram(null)
        onShowToast('Program Dihapus', `Program "${title}" berhasil dihapus dari server.`)
      } catch (error) {
        onShowToast('Gagal Menghapus', error.message || `Program "${title}" tidak dapat dihapus.`)
      }
    }
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    const resolvedCategory = form.useManualCategory
      ? form.customCategory.trim().replace(/\s+/g, ' ')
      : form.category

    if (!form.title || !form.target || !resolvedCategory) {
      onShowToast('Validasi Gagal', 'Harap isi judul kampanye, kategori, dan target dana.')
      return
    }

    if (form.useManualCategory && manualCategoryDuplicate) {
      onShowToast(
        'Kategori Duplikat',
        `Kategori "${manualCategoryDuplicate}" sudah terdaftar. Pilih dari daftar atau gunakan nama kategori baru.`
      )
      return
    }

    if (!form.isUnlimited && !form.endDate) {
      onShowToast(
        'Validasi Gagal',
        'Tanggal berakhir wajib diisi jika kampanye tidak tanpa batas waktu.'
      )
      return
    }

    if (!form.isUnlimited && form.startDate && form.endDate && form.endDate < form.startDate) {
      onShowToast(
        'Validasi Gagal',
        'Tanggal berakhir tidak boleh lebih awal dari tanggal mulai.'
      )
      return
    }

    const payload = {
      title: form.title,
      category: resolvedCategory,
      isManualCategory: Boolean(form.useManualCategory),
      target: Number(form.target),
      is_unlimited: Boolean(form.isUnlimited),
      start_date: form.startDate || null,
      end_date: form.isUnlimited ? null : form.endDate || null,
      status: form.status,
      image: form.image || 'https://images.unsplash.com/photo-1593113598332-cd288d649433?auto=format&fit=crop&w=900&q=85',
      description: form.description || form.title
    }

    try {
      if (modalMode === 'add') {
        const res = await programApi.create(payload)
        const newProg = res.data
        setPrograms((prev) => [newProg, ...prev])
        await loadCategories()
        setShowAddModal(false)
        onShowToast('Kampanye Dibuat', `Program "${newProg.title}" berhasil ditambahkan.`)
      } else {
        const res = await programApi.update(form.id, payload)
        const updatedProg = res.data
        setPrograms((prev) => prev.map((p) => (p.id === form.id ? updatedProg : p)))
        if (selectedProgram?.id === form.id) {
          setSelectedProgram(updatedProg)
        }
        await loadCategories()
        setShowAddModal(false)
        onShowToast('Kampanye Diperbarui', `Program "${updatedProg.title}" berhasil diperbarui.`)
      }
    } catch (error) {
      onShowToast('Gagal Menyimpan', error.message || 'Gagal menyimpan data program.')
    }
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <h2 className="text-2xl font-extrabold tracking-tight text-ink sm:text-3xl">
            Program Donasi &amp; Kampanye Sedekah
          </h2>
          <p className="mt-1 text-xs text-muted sm:text-sm">
            Manajemen kampanye penggalangan dana, target dana sedekah, tenggat waktu, dan transparansi progres.
          </p>
        </div>
        <button
          type="button"
          onClick={handleOpenAdd}
          className="inline-flex items-center justify-center gap-2 rounded-xl bg-forest px-4 py-2.5 text-xs font-bold text-white shadow-lg shadow-emerald-900/15 transition hover:bg-forest/90"
        >
          <Plus size={16} />
          <span>Buat Kampanye Baru</span>
        </button>
      </div>

      {/* KPI Stats */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:gap-4">
        <div className="rounded-2xl border border-slate-200/70 bg-white p-4 shadow-soft">
          <p className="text-xs font-medium text-muted">Total Kampanye</p>
          <p className="mt-1.5 text-2xl font-extrabold text-ink">{stats.total}</p>
          <p className="mt-1 text-[11px] text-emerald-600 font-semibold">{stats.active} Sedang Aktif</p>
        </div>
        <div className="rounded-2xl border border-emerald-100 bg-emerald-50/40 p-4 shadow-soft">
          <p className="text-xs font-medium text-emerald-800">Dana Terkumpul</p>
          <p className="mt-1.5 text-xl font-extrabold text-forest">{money(stats.totalCollected)}</p>
          <p className="mt-1 text-[11px] text-emerald-700">{stats.percentage}% dari seluruh target</p>
        </div>
        <div className="rounded-2xl border border-slate-200/70 bg-white p-4 shadow-soft">
          <p className="text-xs font-medium text-muted">Total Target</p>
          <p className="mt-1.5 text-xl font-extrabold text-slate-800">{money(stats.totalTarget)}</p>
          <p className="mt-1 text-[11px] text-muted">Akumulasi seluruh program</p>
        </div>
        <div className="rounded-2xl border border-sky-100 bg-sky-50/40 p-4 shadow-soft">
          <p className="text-xs font-medium text-sky-800">Target Tercapai</p>
          <p className="mt-1.5 text-2xl font-extrabold text-sky-900">{stats.finished}</p>
          <p className="mt-1 text-[11px] text-sky-700">Kampanye berhasil 100%</p>
        </div>
      </div>

      {/* Filter and Search */}
      <div className="flex flex-col gap-3 rounded-2xl border border-slate-200/70 bg-white p-4 shadow-soft sm:flex-row sm:items-center sm:justify-between">
        <div className="relative flex-1">
          <Search size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Cari judul program atau kategori sedekah..."
            className="w-full rounded-xl border border-slate-200 bg-slate-50/60 py-2.5 pl-10 pr-3 text-xs outline-none focus:border-forest focus:bg-white"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Category Tabs */}
          <div className="flex items-center overflow-x-auto rounded-xl bg-slate-100 p-1">
            {categories.map((c) => (
              <button
                key={c}
                type="button"
                onClick={() => setCategoryFilter(c)}
                className={`whitespace-nowrap rounded-lg px-2.5 py-1 text-xs font-semibold transition ${
                  categoryFilter === c
                    ? 'bg-white text-forest shadow-xs'
                    : 'text-slate-600 hover:text-ink'
                }`}
              >
                {c}
              </button>
            ))}
          </div>

          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 outline-none focus:border-forest"
          >
            <option value="Semua">Semua Status</option>
            <option value="Aktif">Aktif</option>
            <option value="Tercapai">Tercapai</option>
            <option value="Ditutup">Ditutup</option>
            <option value="Draft">Draft</option>
          </select>
        </div>
      </div>

      {/* Programs Grid */}
      <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-2 xl:grid-cols-3">
        {filteredPrograms.length === 0 ? (
          <div className="col-span-full rounded-2xl border border-dashed border-slate-200 p-12 text-center text-muted">
            <HeartHandshake size={36} className="mx-auto mb-2 text-slate-300" />
            <p className="font-bold text-ink">Tidak ada program donasi yang cocok</p>
            <p className="mt-1 text-xs text-muted">Silakan sesuaikan kata kunci pencarian atau kategori.</p>
          </div>
        ) : (
          filteredPrograms.map((p) => {
            const pct = Math.min(Math.round(((p.collected || 0) / (p.target || 1)) * 100), 100)
            return (
              <div
                key={p.id}
                className="group flex flex-col overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-soft transition hover:shadow-lg"
              >
                {/* Image and badges */}
                <div className="relative h-44 w-full overflow-hidden bg-slate-100">
                  <img
                    src={p.image}
                    alt={p.title}
                    className="h-full w-full object-cover transition duration-300 group-hover:scale-105"
                  />
                  <div className="absolute left-3 top-3 flex gap-2">
                    <span className="rounded-full bg-slate-900/70 px-2.5 py-1 text-[10px] font-bold text-white backdrop-blur-sm">
                      {p.category}
                    </span>
                  </div>
                  <div className="absolute right-3 top-3">
                    <span
                      className={`rounded-full px-2.5 py-1 text-[10px] font-bold shadow-sm ${
                        p.status === 'Aktif'
                          ? 'bg-emerald-500 text-white'
                          : p.status === 'Tercapai'
                          ? 'bg-sky-500 text-white'
                          : 'bg-slate-700 text-white'
                      }`}
                    >
                      {p.status}
                    </span>
                  </div>
                </div>

                {/* Content */}
                <div className="flex flex-1 flex-col p-5">
                  <div className="flex items-center gap-2 text-[11px] text-muted">
                    <span>{p.id}</span>
                    <span>·</span>
                    <span>
                      {p.isUnlimited
                        ? 'Tanpa Batas'
                        : p.days > 0
                          ? `${p.days} hari tersisa`
                          : 'Selesai'}
                    </span>
                  </div>

                  <h3 className="mt-1 text-base font-extrabold text-ink line-clamp-2">
                    {p.title}
                  </h3>

                  <p className="mt-2 text-xs text-muted line-clamp-2">
                    {p.description}
                  </p>

                  {/* Progress */}
                  <div className="mt-4 pt-3 border-t border-slate-100">
                    <div className="flex justify-between text-xs font-bold">
                      <span className="text-forest">{money(p.collected)}</span>
                      <span className="text-muted">{pct}%</span>
                    </div>
                    <div className="mt-1.5 h-2 w-full overflow-hidden rounded-full bg-slate-100">
                      <div
                        className="h-full rounded-full bg-forest transition-all"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                    <div className="mt-2 flex items-center justify-between text-[11px] text-muted">
                      <span>Target: {money(p.target)}</span>
                      <span className="flex items-center gap-1 font-semibold text-slate-700">
                        <Users size={12} /> {p.donors || 0} donatur
                      </span>
                    </div>
                  </div>

                  {/* Action buttons */}
                  <div className="mt-5 flex items-center justify-between gap-2 border-t border-slate-100 pt-3">
                    <button
                      type="button"
                      onClick={() => setSelectedProgram(p)}
                      className="inline-flex items-center gap-1 text-xs font-bold text-forest hover:underline"
                    >
                      <Eye size={14} /> {hideDonorWidget ? 'Detail Program' : 'Detail & Donatur'}
                    </button>

                    <div className="flex items-center gap-1">
                      <a
                        href={`/program/${p.id}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="rounded-lg p-1.5 text-slate-400 hover:bg-emerald-50 hover:text-forest transition"
                        title="Lihat Tampilan Publik Donatur"
                      >
                        <ArrowUpRight size={15} />
                      </a>
                      <button
                        type="button"
                        onClick={() => handleOpenEdit(p)}
                        className="rounded-lg p-1.5 text-slate-400 hover:bg-emerald-50 hover:text-forest"
                        title="Edit Kampanye"
                      >
                        <Pencil size={15} />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDelete(p.id, p.title)}
                        className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                        title="Hapus Program"
                      >
                        <Trash2 size={15} />
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            )
          })
        )}
      </div>

      {/* Add / Edit Program Modal */}
      {showAddModal && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 grid place-items-center overflow-y-auto bg-slate-950/45 p-4 backdrop-blur-sm"
          onClick={() => setShowAddModal(false)}
        >
          <div
            className="w-full max-w-lg max-h-[90vh] overflow-y-auto rounded-3xl bg-white p-6 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between border-b border-slate-100 pb-3">
              <div>
                <h3 className="text-lg font-extrabold text-ink">
                  {modalMode === 'edit' ? 'Edit Kampanye Donasi' : 'Buat Kampanye Donasi Baru'}
                </h3>
                <p className="text-xs text-muted">
                  {modalMode === 'edit'
                    ? 'Perbarui rincian target, kategori, status, dan deskripsi kampanye.'
                    : 'Tambahkan program penggalangan dana sedekah baru ke dalam sistem.'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowAddModal(false)}
                className="rounded-xl p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
                aria-label="Tutup modal"
              >
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="mt-4 space-y-3.5 text-xs">
              <div>
                <label className="block font-bold text-ink">Judul Kampanye Donasi</label>
                <input
                  type="text"
                  required
                  value={form.title}
                  onChange={(e) => setForm({ ...form, title: e.target.value })}
                  placeholder="Misal: Sedekah Subuh Paket Pangan Yatim"
                  className="mt-1 w-full rounded-xl border border-slate-200 p-2.5 outline-none focus:border-forest"
                />
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="block font-bold text-ink">Kategori Program</label>
                  <select
                    value={form.useManualCategory ? '__manual__' : form.category}
                    onChange={(e) => {
                      const val = e.target.value
                      if (val === '__manual__') {
                        setForm({ ...form, category: '__manual__', useManualCategory: true })
                      } else {
                        setForm({
                          ...form,
                          category: val,
                          customCategory: '',
                          useManualCategory: false
                        })
                      }
                    }}
                    className="mt-1 w-full rounded-xl border border-slate-200 p-2.5 outline-none focus:border-forest"
                  >
                    {availableCategories.map((cat) => (
                      <option key={cat} value={cat}>
                        {cat}
                      </option>
                    ))}
                    <option value="__manual__">+ Isi Kategori Manual...</option>
                  </select>
                  {form.useManualCategory && (
                    <div className="mt-2">
                      <input
                        type="text"
                        required
                        maxLength={80}
                        value={form.customCategory}
                        onChange={(e) => setForm({ ...form, customCategory: e.target.value })}
                        placeholder="Contoh: Kesehatan Lansia"
                        className={`w-full rounded-xl border p-2.5 outline-none focus:border-forest ${
                          manualCategoryDuplicate
                            ? 'border-rose-400 bg-rose-50/50'
                            : 'border-emerald-200 bg-emerald-50/40'
                        }`}
                      />
                      {manualCategoryDuplicate && (
                        <p className="mt-1 text-[11px] font-semibold text-rose-600">
                          Kategori &quot;{manualCategoryDuplicate}&quot; sudah ada. Pilih dari daftar atau isi nama baru.
                        </p>
                      )}
                    </div>
                  )}
                </div>
                <div>
                  <label className="block font-bold text-ink">Target Dana (Rp)</label>
                  <input
                    type="number"
                    required
                    min="100000"
                    step="50000"
                    value={form.target}
                    onChange={(e) => setForm({ ...form, target: e.target.value })}
                    placeholder="Contoh: 25000000"
                    className="mt-1 w-full rounded-xl border border-slate-200 p-2.5 outline-none focus:border-forest"
                  />
                </div>
              </div>

              <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3 space-y-2.5">
                <label className="flex items-center gap-2 cursor-pointer font-bold text-ink">
                  <input
                    type="checkbox"
                    checked={form.isUnlimited}
                    onChange={(e) => {
                      const checked = e.target.checked
                      setForm({
                        ...form,
                        isUnlimited: checked,
                        endDate: checked ? '' : form.endDate
                      })
                    }}
                    className="h-4 w-4 rounded border-slate-300 text-forest focus:ring-forest"
                  />
                  <span>Tanpa Batas Waktu (Is Unlimited)</span>
                </label>

                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <label className="block font-bold text-ink">Tanggal Mulai</label>
                    <input
                      type="date"
                      value={form.startDate}
                      onChange={(e) => setForm({ ...form, startDate: e.target.value })}
                      className="mt-1 w-full rounded-xl border border-slate-200 bg-white p-2.5 outline-none focus:border-forest"
                    />
                  </div>
                  <div>
                    <label className="block font-bold text-ink">
                      Tanggal Berakhir {!form.isUnlimited ? <span className="text-rose-500">*</span> : '(Nonaktif)'}
                    </label>
                    <input
                      type="date"
                      required={!form.isUnlimited}
                      disabled={form.isUnlimited}
                      min={form.startDate || undefined}
                      value={form.isUnlimited ? '' : form.endDate}
                      onChange={(e) => setForm({ ...form, endDate: e.target.value })}
                      className="mt-1 w-full rounded-xl border border-slate-200 bg-white p-2.5 outline-none focus:border-forest disabled:cursor-not-allowed disabled:bg-slate-100 disabled:text-slate-400"
                    />
                  </div>
                </div>
              </div>

              <div>
                <label className="block font-bold text-ink">Status Kampanye</label>
                <select
                  value={form.status}
                  onChange={(e) => setForm({ ...form, status: e.target.value })}
                  className="mt-1 w-full rounded-xl border border-slate-200 p-2.5 outline-none focus:border-forest"
                >
                  <option value="Aktif">Aktif</option>
                  <option value="Draft">Draft</option>
                  <option value="Tercapai">Tercapai</option>
                  <option value="Ditutup">Ditutup</option>
                </select>
              </div>

              <div>
                <label className="block font-bold text-ink mb-1.5">Foto Banner Kampanye</label>
                
                {/* Live Preview */}
                {form.image && (
                  <div className="relative mb-3 h-44 w-full overflow-hidden rounded-2xl border border-slate-200 bg-slate-100">
                    <img
                      src={form.image}
                      alt="Preview Banner"
                      className="h-full w-full object-cover"
                    />
                    <span className="absolute bottom-2.5 right-2.5 rounded-lg bg-black/65 px-2.5 py-0.5 text-[10px] font-bold text-white backdrop-blur-xs shadow-xs">
                      Live Preview Banner
                    </span>
                  </div>
                )}

                {/* Upload & Preset Options */}
                <div className="space-y-2.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-bold text-slate-700 hover:border-forest hover:bg-emerald-50 hover:text-forest transition">
                      <Upload size={14} />
                      <span>Unggah File Foto</span>
                      <input
                        type="file"
                        accept="image/*"
                        onChange={handleImageFileChange}
                        className="hidden"
                      />
                    </label>
                    <span className="text-[11px] text-muted">atau pilih foto preset:</span>
                  </div>

                  <div className="flex flex-wrap gap-1.5">
                    {PRESET_BANNERS.map((preset) => (
                      <button
                        key={preset.label}
                        type="button"
                        onClick={() => setForm((prev) => ({ ...prev, image: preset.url }))}
                        className={`rounded-lg px-2.5 py-1 text-[11px] font-semibold transition ${
                          form.image === preset.url
                            ? 'bg-forest text-white'
                            : 'border border-slate-200 bg-white text-slate-600 hover:border-forest hover:text-forest'
                        }`}
                      >
                        {preset.label}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              <div>
                <label className="block font-bold text-ink">Deskripsi Lengkap Kampanye</label>
                <textarea
                  rows={3}
                  required
                  value={form.description}
                  onChange={(e) => setForm({ ...form, description: e.target.value })}
                  placeholder="Jelaskan tujuan penggalangan dana, target mustahik, dan urgensi sedekah ini..."
                  className="mt-1 w-full rounded-xl border border-slate-200 p-2.5 outline-none focus:border-forest"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowAddModal(false)}
                  className="rounded-xl border border-slate-200 px-4 py-2 font-bold text-slate-600 hover:bg-slate-50"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="rounded-xl bg-forest px-4 py-2 font-bold text-white shadow-md hover:bg-forest/90"
                >
                  {modalMode === 'edit' ? 'Simpan Perubahan' : 'Terbitkan Kampanye'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Program Detail Modal */}
      {selectedProgram && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 grid place-items-center bg-slate-950/45 p-4 backdrop-blur-sm"
          onClick={() => setSelectedProgram(null)}
        >
          <div
            className="w-full max-w-xl max-h-[90vh] overflow-y-auto rounded-3xl bg-white p-6 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between border-b border-slate-100 pb-3">
              <div>
                <span className="text-[10px] font-bold uppercase tracking-wider text-forest">
                  {selectedProgram.category} · {selectedProgram.id}
                </span>
                <h3 className="text-lg font-extrabold text-ink">{selectedProgram.title}</h3>
              </div>
              <div className="flex items-center gap-2">
                <a
                  href={`/program/${selectedProgram.id}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-xs font-bold text-forest hover:bg-emerald-100 transition shadow-xs"
                  title="Lihat Tampilan Publik Donatur"
                >
                  <span>Halaman Donatur</span>
                  <ArrowUpRight size={13} />
                </a>
                <button
                  type="button"
                  onClick={() => setSelectedProgram(null)}
                  className="rounded-xl p-1 text-slate-400 hover:bg-slate-100"
                >
                  <X size={18} />
                </button>
              </div>
            </div>

            <div className="mt-4 space-y-4 text-xs">
              <img
                src={selectedProgram.image}
                alt={selectedProgram.title}
                className="h-52 w-full rounded-2xl object-cover"
              />

              <div className="rounded-2xl bg-emerald-50/50 p-4 border border-emerald-100">
                <div className="flex justify-between font-bold text-sm">
                  <span className="text-forest">{money(selectedProgram.collected)}</span>
                  <span className="text-slate-600">Target: {money(selectedProgram.target)}</span>
                </div>
                <div className="mt-2 h-2.5 w-full rounded-full bg-slate-200 overflow-hidden">
                  <div
                    className="h-full bg-forest"
                    style={{
                      width: `${Math.min(
                        Math.round((selectedProgram.collected / selectedProgram.target) * 100),
                        100
                      )}%`
                    }}
                  />
                </div>
                <div className="mt-2 flex justify-between text-[11px] text-muted">
                  <span>{selectedProgram.donors} Donatur telah berkontribusi</span>
                  <span>
                    {selectedProgram.isUnlimited
                      ? 'Tanpa Batas Waktu'
                      : selectedProgram.days > 0
                        ? `${selectedProgram.days} hari tersisa`
                        : 'Selesai'}
                  </span>
                </div>
              </div>

              <div>
                <h4 className="font-bold text-ink">Tentang Program Ini</h4>
                <p className="mt-1 text-slate-600 leading-relaxed">
                  {selectedProgram.description}
                </p>
              </div>

              {/* Related Donors (disembunyikan untuk Admin Konten) */}
              {!hideDonorWidget && (
                <div className="pt-2 border-t border-slate-100">
                  <h4 className="font-bold text-ink">Donasi Terkait Program Ini</h4>
                  <div className="mt-2 space-y-1.5">
                    {donations
                      .filter((d) => d.program === selectedProgram.title)
                      .slice(0, 4)
                      .map((d) => (
                        <div
                          key={d.id}
                          className="flex items-center justify-between rounded-xl bg-slate-50 p-2.5"
                        >
                          <div>
                            <p className="font-bold text-ink">{d.donor}</p>
                            <p className="text-[10px] text-muted">{d.date} · {d.method}</p>
                          </div>
                          <div className="text-right">
                            <p className="font-bold text-forest">{money(d.amount)}</p>
                            <span className="text-[10px] font-semibold text-emerald-600">{d.status}</span>
                          </div>
                        </div>
                      ))}
                    {donations.filter((d) => d.program === selectedProgram.title).length === 0 && (
                      <p className="text-center py-3 text-muted">Belum ada donasi untuk program ini.</p>
                    )}
                  </div>
                </div>
              )}

              {/* Action buttons inside detail modal */}
              <div className="mt-6 flex items-center justify-between border-t border-slate-100 pt-4">
                <button
                  type="button"
                  onClick={() => handleDelete(selectedProgram.id, selectedProgram.title)}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-rose-200 bg-rose-50/50 px-3 py-2 font-bold text-rose-600 hover:bg-rose-100"
                >
                  <Trash2 size={14} /> Hapus Program
                </button>
                <button
                  type="button"
                  onClick={() => handleOpenEdit(selectedProgram)}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-forest px-4 py-2 font-bold text-white shadow-md hover:bg-forest/90"
                >
                  <Pencil size={14} /> Edit Data Program
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
