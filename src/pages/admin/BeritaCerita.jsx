import React, { useState, useMemo } from 'react'
import {
  Newspaper, Plus, Search, Filter, Calendar, User,
  Pencil, Trash2, Eye, X, CheckCircle2, FileText,
  Sparkles, ExternalLink, Image as ImageIcon, Upload
} from 'lucide-react'
import { contentApi } from '../../services/api'

const CATEGORIES = ['Semua', 'Kabar Penyaluran', 'Inspirasi', 'Kisah Penerima', 'Pengumuman']
const STATUS_OPTIONS = ['Semua', 'Terbit', 'Draft']

const emptyForm = {
  id: '',
  title: '',
  category: 'Kabar Penyaluran',
  author: '',
  date: '',
  status: 'Terbit',
  image: 'https://images.unsplash.com/photo-1593113598332-cd288d649433?auto=format&fit=crop&w=900&q=85',
  summary: '',
  content: ''
}

export default function BeritaCerita({
  articles,
  setArticles,
  onShowToast,
  currentUser
}) {
  const [query, setQuery] = useState('')
  const [selectedCategory, setSelectedCategory] = useState('Semua')
  const [selectedStatus, setSelectedStatus] = useState('Semua')

  // Modals
  const [modalMode, setModalMode] = useState(null) // null | 'add' | 'edit'
  const [form, setForm] = useState(emptyForm)
  const [previewArticle, setPreviewArticle] = useState(null)
  const [deleteTarget, setDeleteTarget] = useState(null)
  const [errors, setErrors] = useState({})

  // Filtered
  const filteredArticles = useMemo(() => {
    return articles.filter((a) => {
      const matchCat = selectedCategory === 'Semua' || a.category === selectedCategory
      const matchStat = selectedStatus === 'Semua' || a.status === selectedStatus
      const text = `${a.title} ${a.summary} ${a.author} ${a.category}`.toLowerCase()
      const matchQuery = text.includes(query.toLowerCase())
      return matchCat && matchStat && matchQuery
    })
  }, [articles, selectedCategory, selectedStatus, query])

  // Stats
  const stats = useMemo(() => {
    const total = articles.length
    const published = articles.filter((a) => a.status === 'Terbit').length
    const draft = articles.filter((a) => a.status === 'Draft').length
    const totalViews = articles.reduce((sum, a) => sum + (a.views || 0), 0)
    return { total, published, draft, totalViews }
  }, [articles])

  // Handlers
  const handleOpenAdd = () => {
    setForm({
      ...emptyForm,
      author: currentUser?.name || 'Admin Konten',
      date: new Date().toLocaleDateString('id-ID', { day: '2-digit', month: 'short', year: 'numeric' })
    })
    setErrors({})
    setModalMode('add')
  }

  const handleOpenEdit = (article) => {
    setForm({ ...article })
    setErrors({})
    setModalMode('edit')
  }

  const handleImageFileChange = (e) => {
    const file = e.target.files?.[0]
    if (!file) return
    const reader = new FileReader()
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setForm((prev) => ({ ...prev, image: reader.result }))
      }
    }
    reader.readAsDataURL(file)
  }

  const validate = () => {
    const err = {}
    if (!form.title.trim()) err.title = 'Judul berita wajib diisi'
    if (!form.summary.trim()) err.summary = 'Ringkasan singkat wajib diisi'
    if (!form.content.trim()) err.content = 'Konten berita lengkap wajib diisi'
    return err
  }

  const handleSave = async (e) => {
    e.preventDefault()
    const err = validate()
    if (Object.keys(err).length > 0) {
      setErrors(err)
      return
    }

    try {
      if (modalMode === 'add') {
        const res = await contentApi.createArticle(form)
        const newArticle = res.data
        setArticles((prev) => [newArticle, ...prev])
        onShowToast('Berita Diterbitkan', `Artikel "${newArticle.title}" berhasil disimpan sebagai ${newArticle.status}.`)
      } else {
        const res = await contentApi.updateArticle(form.id, form)
        const updated = res.data
        setArticles((prev) =>
          prev.map((a) => (a.id === form.id ? updated : a))
        )
        if (previewArticle?.id === form.id) {
          setPreviewArticle(updated)
        }
        onShowToast('Berita Diperbarui', `Artikel "${updated.title}" berhasil diperbarui.`)
      }
      setModalMode(null)
    } catch (error) {
      onShowToast('Gagal Menyimpan', error.message || 'Gagal menyimpan artikel.')
    }
  }

  const handleDelete = async () => {
    if (!deleteTarget) return
    try {
      await contentApi.removeArticle(deleteTarget.id)
      setArticles((prev) => prev.filter((a) => a.id !== deleteTarget.id))
      if (previewArticle?.id === deleteTarget.id) setPreviewArticle(null)
      onShowToast('Berita Dihapus', `Artikel "${deleteTarget.title}" telah dihapus.`)
      setDeleteTarget(null)
    } catch (error) {
      onShowToast('Gagal Menghapus', error.message || 'Gagal menghapus artikel.')
    }
  }

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-3 py-1 text-xs font-bold text-forest">
            <Newspaper size={14} /> Modul Konten Publik
          </span>
          <h2 className="mt-2 text-2xl font-extrabold tracking-tight text-ink sm:text-3xl">
            Berita, Cerita & Kabar Penyaluran
          </h2>
          <p className="mt-1 text-xs text-muted sm:text-sm">
            Kelola publikasi artikel transparansi, kisah mustahik penerima sedekah, dan kabar terbaru untuk donatur.
          </p>
        </div>
        <button
          type="button"
          onClick={handleOpenAdd}
          className="inline-flex items-center justify-center gap-2 rounded-xl bg-forest px-4 py-2.5 text-xs font-bold text-white shadow-lg shadow-emerald-900/15 transition hover:bg-forest/90"
        >
          <Plus size={16} />
          <span>Tulis Artikel Baru</span>
        </button>
      </div>

      {/* KPI Stats */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:gap-4">
        <div className="rounded-2xl border border-slate-200/70 bg-white p-4 shadow-soft">
          <p className="text-xs font-medium text-muted">Total Artikel</p>
          <p className="mt-1.5 text-2xl font-extrabold text-ink">{stats.total}</p>
          <p className="mt-1 text-[11px] text-muted">Seluruh arsip konten</p>
        </div>
        <div className="rounded-2xl border border-emerald-100 bg-emerald-50/40 p-4 shadow-soft">
          <p className="text-xs font-medium text-emerald-800">Artikel Terbit</p>
          <p className="mt-1.5 text-2xl font-extrabold text-forest">{stats.published}</p>
          <p className="mt-1 text-[11px] text-emerald-700">Tampil di portal donatur</p>
        </div>
        <div className="rounded-2xl border border-amber-100 bg-amber-50/40 p-4 shadow-soft">
          <p className="text-xs font-medium text-amber-800">Draft / Konsep</p>
          <p className="mt-1.5 text-2xl font-extrabold text-amber-900">{stats.draft}</p>
          <p className="mt-1 text-[11px] text-amber-700">Belum dipublikasikan</p>
        </div>
        <div className="rounded-2xl border border-sky-100 bg-sky-50/40 p-4 shadow-soft">
          <p className="text-xs font-medium text-sky-800">Total Pembaca</p>
          <p className="mt-1.5 text-2xl font-extrabold text-sky-900">{stats.totalViews.toLocaleString('id-ID')}</p>
          <p className="mt-1 text-[11px] text-sky-700">Akumulasi tayangan artikel</p>
        </div>
      </div>

      {/* Filter and Search Bar */}
      <div className="flex flex-col gap-3 rounded-2xl border border-slate-200/70 bg-white p-4 shadow-soft sm:flex-row sm:items-center sm:justify-between">
        <div className="relative flex-1">
          <Search size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Cari judul berita, topik, atau penulis..."
            className="w-full rounded-xl border border-slate-200 bg-slate-50/50 py-2 pl-9 pr-3 text-xs text-ink outline-none transition focus:border-forest focus:bg-white"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Category Filter */}
          <select
            value={selectedCategory}
            onChange={(e) => setSelectedCategory(e.target.value)}
            className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 outline-none focus:border-forest"
          >
            {CATEGORIES.map((c) => (
              <option key={c} value={c}>{c === 'Semua' ? 'Semua Kategori' : c}</option>
            ))}
          </select>

          {/* Status Filter */}
          <select
            value={selectedStatus}
            onChange={(e) => setSelectedStatus(e.target.value)}
            className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 outline-none focus:border-forest"
          >
            {STATUS_OPTIONS.map((s) => (
              <option key={s} value={s}>{s === 'Semua' ? 'Semua Status' : s}</option>
            ))}
          </select>
        </div>
      </div>

      {/* Articles Grid */}
      <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-2 xl:grid-cols-3">
        {filteredArticles.length === 0 ? (
          <div className="col-span-full rounded-2xl border border-dashed border-slate-200 p-12 text-center text-muted">
            <Newspaper size={36} className="mx-auto mb-2 text-slate-300" />
            <p className="font-bold text-ink">Tidak ada artikel ditemukan</p>
            <p className="mt-1 text-xs text-muted">Coba ubah kata kunci pencarian atau filter status.</p>
          </div>
        ) : (
          filteredArticles.map((art) => (
            <div
              key={art.id}
              className="group flex flex-col overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-soft transition hover:shadow-lg"
            >
              {/* Thumbnail */}
              <div className="relative h-44 w-full overflow-hidden bg-slate-100">
                <img
                  src={art.image}
                  alt={art.title}
                  className="h-full w-full object-cover transition duration-300 group-hover:scale-105"
                />
                <div className="absolute left-3 top-3">
                  <span className="rounded-full bg-slate-900/70 px-2.5 py-1 text-[10px] font-bold text-white backdrop-blur-sm">
                    {art.category}
                  </span>
                </div>
                <div className="absolute right-3 top-3">
                  <span
                    className={`rounded-full px-2.5 py-1 text-[10px] font-bold shadow-sm ${
                      art.status === 'Terbit'
                        ? 'bg-emerald-500 text-white'
                        : 'bg-amber-500 text-white'
                    }`}
                  >
                    {art.status}
                  </span>
                </div>
              </div>

              {/* Body */}
              <div className="flex flex-1 flex-col p-5">
                <div className="flex items-center gap-2 text-[11px] text-muted">
                  <span className="flex items-center gap-1 font-semibold text-slate-600">
                    <Calendar size={12} /> {art.date}
                  </span>
                  <span>·</span>
                  <span className="flex items-center gap-1 text-slate-500">
                    <User size={12} /> {art.author}
                  </span>
                </div>

                <h3 className="mt-2 text-base font-extrabold text-ink line-clamp-2 leading-snug">
                  {art.title}
                </h3>

                <p className="mt-2 text-xs text-muted line-clamp-2 leading-relaxed">
                  {art.summary}
                </p>

                {/* Footer and Action */}
                <div className="mt-5 flex items-center justify-between gap-2 border-t border-slate-100 pt-3">
                  <button
                    type="button"
                    onClick={() => setPreviewArticle(art)}
                    className="inline-flex items-center gap-1 text-xs font-bold text-forest hover:underline"
                  >
                    <Eye size={14} /> Baca Detail
                  </button>

                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => handleOpenEdit(art)}
                      className="rounded-lg p-1.5 text-slate-400 hover:bg-emerald-50 hover:text-forest"
                      title="Edit Berita"
                    >
                      <Pencil size={15} />
                    </button>
                    <button
                      type="button"
                      onClick={() => setDeleteTarget(art)}
                      className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                      title="Hapus Berita"
                    >
                      <Trash2 size={15} />
                    </button>
                  </div>
                </div>
              </div>
            </div>
          ))
        )}
      </div>

      {/* ── Modal Tambah / Edit Berita ── */}
      {modalMode && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 grid place-items-center bg-slate-950/50 p-4 backdrop-blur-sm"
          onClick={() => setModalMode(null)}
        >
          <div
            className="w-full max-w-xl max-h-[90vh] overflow-y-auto rounded-3xl bg-white p-6 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div>
                <h3 className="text-lg font-extrabold text-ink">
                  {modalMode === 'add' ? 'Tulis Artikel / Berita Baru' : 'Edit Konten Artikel'}
                </h3>
                <p className="text-xs text-muted">
                  {modalMode === 'add'
                    ? 'Buat artikel cerita transparansi dan kabar penyaluran sedekah.'
                    : 'Perbarui judul, narasi, status publikasi, atau foto utama artikel.'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setModalMode(null)}
                className="rounded-xl p-1.5 text-slate-400 hover:bg-slate-100"
              >
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleSave} noValidate className="mt-4 space-y-3.5 text-xs">
              <div>
                <label className="block font-bold text-ink">
                  Judul Artikel <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  value={form.title}
                  onChange={(e) => setForm({ ...form, title: e.target.value })}
                  placeholder="Contoh: Senyum Bahagia Warga Penerima Sembako Berkah"
                  className={`mt-1 w-full rounded-xl border p-2.5 outline-none focus:border-forest ${
                    errors.title ? 'border-red-400 bg-red-50/20' : 'border-slate-200'
                  }`}
                />
                {errors.title && <p className="mt-1 text-[11px] text-red-500">{errors.title}</p>}
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="block font-bold text-ink">Kategori Berita</label>
                  <select
                    value={form.category}
                    onChange={(e) => setForm({ ...form, category: e.target.value })}
                    className="mt-1 w-full rounded-xl border border-slate-200 p-2.5 outline-none focus:border-forest bg-white"
                  >
                    {CATEGORIES.filter((c) => c !== 'Semua').map((c) => (
                      <option key={c} value={c}>{c}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block font-bold text-ink">Status Publikasi</label>
                  <select
                    value={form.status}
                    onChange={(e) => setForm({ ...form, status: e.target.value })}
                    className="mt-1 w-full rounded-xl border border-slate-200 p-2.5 outline-none focus:border-forest bg-white"
                  >
                    <option value="Terbit">Terbit (Publik)</option>
                    <option value="Draft">Draft (Konsep Internal)</option>
                  </select>
                </div>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="block font-bold text-ink">Nama Penulis</label>
                  <input
                    type="text"
                    value={form.author}
                    onChange={(e) => setForm({ ...form, author: e.target.value })}
                    className="mt-1 w-full rounded-xl border border-slate-200 p-2.5 outline-none focus:border-forest"
                  />
                </div>
                <div>
                  <label className="block font-bold text-ink">Tanggal Publikasi</label>
                  <input
                    type="text"
                    value={form.date}
                    onChange={(e) => setForm({ ...form, date: e.target.value })}
                    placeholder="Contoh: 16 Okt 2026"
                    className="mt-1 w-full rounded-xl border border-slate-200 p-2.5 outline-none focus:border-forest"
                  />
                </div>
              </div>

              <div>
                <label className="block font-bold text-ink mb-1.5">Foto Dokumentasi Utama</label>
                {form.image && (
                  <div className="relative mb-2.5 h-40 w-full overflow-hidden rounded-2xl border border-slate-200 bg-slate-100">
                    <img
                      src={form.image}
                      alt="Preview Dokumentasi"
                      className="h-full w-full object-cover"
                    />
                    <span className="absolute bottom-2 right-2 rounded-lg bg-black/65 px-2.5 py-0.5 text-[10px] font-bold text-white backdrop-blur-xs">
                      Pratinjau Foto
                    </span>
                  </div>
                )}
                <label className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-xs font-bold text-slate-700 transition hover:border-forest hover:bg-emerald-50 hover:text-forest">
                  <Upload size={14} />
                  <span>Unggah Foto dari Perangkat</span>
                  <input
                    type="file"
                    accept="image/*"
                    onChange={handleImageFileChange}
                    className="hidden"
                  />
                </label>
              </div>

              <div>
                <label className="block font-bold text-ink">
                  Ringkasan Singkat (Lead Paragraph) <span className="text-red-500">*</span>
                </label>
                <textarea
                  rows={2}
                  required
                  value={form.summary}
                  onChange={(e) => setForm({ ...form, summary: e.target.value })}
                  placeholder="Ringkasan 1-2 kalimat pengantar artikel..."
                  className={`mt-1 w-full rounded-xl border p-2.5 outline-none focus:border-forest resize-none ${
                    errors.summary ? 'border-red-400 bg-red-50/20' : 'border-slate-200'
                  }`}
                />
                {errors.summary && <p className="mt-1 text-[11px] text-red-500">{errors.summary}</p>}
              </div>

              <div>
                <label className="block font-bold text-ink">
                  Isi Lengkap Berita / Narasi <span className="text-red-500">*</span>
                </label>
                <textarea
                  rows={5}
                  required
                  value={form.content}
                  onChange={(e) => setForm({ ...form, content: e.target.value })}
                  placeholder="Tuliskan cerita lengkap penyaluran, kutipan mustahik, suasana lapangan, dan rasa terima kasih kepada para donatur..."
                  className={`mt-1 w-full rounded-xl border p-2.5 outline-none focus:border-forest ${
                    errors.content ? 'border-red-400 bg-red-50/20' : 'border-slate-200'
                  }`}
                />
                {errors.content && <p className="mt-1 text-[11px] text-red-500">{errors.content}</p>}
              </div>

              <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setModalMode(null)}
                  className="rounded-xl border border-slate-200 px-4 py-2 font-bold text-slate-600 hover:bg-slate-50"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="rounded-xl bg-forest px-5 py-2 font-bold text-white shadow-md hover:bg-forest/90"
                >
                  {modalMode === 'add' ? 'Terbitkan Artikel' : 'Simpan Perubahan'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ── Modal Baca Artikel / Preview ── */}
      {previewArticle && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 grid place-items-center bg-slate-950/50 p-4 backdrop-blur-sm"
          onClick={() => setPreviewArticle(null)}
        >
          <div
            className="w-full max-w-2xl max-h-[90vh] overflow-y-auto rounded-3xl bg-white p-6 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between border-b border-slate-100 pb-3">
              <div>
                <span className="inline-block rounded-full bg-emerald-50 px-3 py-0.5 text-[10px] font-bold text-forest">
                  {previewArticle.category} · {previewArticle.id}
                </span>
                <h3 className="mt-1 text-xl font-extrabold text-ink leading-snug">
                  {previewArticle.title}
                </h3>
                <p className="mt-1 text-[11px] text-muted">
                  Oleh <span className="font-semibold text-slate-700">{previewArticle.author}</span> · {previewArticle.date} · Status: <span className="font-bold text-emerald-600">{previewArticle.status}</span>
                </p>
              </div>
              <button
                type="button"
                onClick={() => setPreviewArticle(null)}
                className="rounded-xl p-1 text-slate-400 hover:bg-slate-100"
              >
                <X size={18} />
              </button>
            </div>

            <div className="mt-4 space-y-4 text-xs">
              <img
                src={previewArticle.image}
                alt={previewArticle.title}
                className="h-64 w-full rounded-2xl object-cover"
              />

              <div className="rounded-2xl bg-slate-50 p-4 border border-slate-100">
                <p className="font-semibold text-slate-700 italic leading-relaxed">
                  "{previewArticle.summary}"
                </p>
              </div>

              <div>
                <h4 className="font-bold text-ink mb-2">Isi Artikel</h4>
                <p className="text-slate-600 leading-relaxed whitespace-pre-line text-sm">
                  {previewArticle.content}
                </p>
              </div>

              <div className="flex items-center justify-between border-t border-slate-100 pt-4">
                <button
                  type="button"
                  onClick={() => {
                    setPreviewArticle(null)
                    setDeleteTarget(previewArticle)
                  }}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-rose-200 bg-rose-50/50 px-3 py-2 font-bold text-rose-600 hover:bg-rose-100"
                >
                  <Trash2 size={14} /> Hapus Artikel
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setPreviewArticle(null)
                    handleOpenEdit(previewArticle)
                  }}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-forest px-4 py-2 font-bold text-white shadow-md hover:bg-forest/90"
                >
                  <Pencil size={14} /> Edit Artikel Ini
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ── Modal Konfirmasi Hapus ── */}
      {deleteTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 px-4 backdrop-blur-sm">
          <div className="w-full max-w-sm rounded-3xl bg-white p-6 text-center shadow-2xl">
            <div className="mx-auto mb-3 grid h-12 w-12 place-items-center rounded-2xl bg-rose-50">
              <Trash2 size={22} className="text-rose-500" />
            </div>
            <h3 className="text-base font-black text-ink">Hapus Artikel Ini?</h3>
            <p className="mt-1 text-xs text-muted">
              Artikel <span className="font-bold text-ink">"{deleteTarget.title}"</span> akan dihapus dari data sistem.
            </p>
            <div className="mt-5 flex justify-center gap-3">
              <button
                type="button"
                onClick={() => setDeleteTarget(null)}
                className="rounded-xl border border-slate-200 px-5 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-50"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={handleDelete}
                className="rounded-xl bg-rose-500 px-5 py-2 text-xs font-bold text-white transition hover:bg-rose-600"
              >
                Ya, Hapus
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
