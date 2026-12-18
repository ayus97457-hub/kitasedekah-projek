import React, { useState, useMemo } from 'react'
import {
  ImageIcon, Plus, Search, Filter, Calendar, MapPin,
  Pencil, Trash2, Eye, X, ZoomIn, HeartHandshake, Sparkles, Upload
} from 'lucide-react'
import { contentApi } from '../../services/api'

const emptyForm = {
  id: '',
  title: '',
  program: '',
  location: '',
  date: '',
  image: 'https://images.unsplash.com/photo-1593113598332-cd288d649433?auto=format&fit=crop&w=1200&q=85',
  description: '',
  status: 'Aktif'
}

export default function GaleriFoto({
  activities,
  setActivities,
  programs = [],
  onShowToast
}) {
  const [query, setQuery] = useState('')
  const [selectedProgram, setSelectedProgram] = useState('Semua')

  // Modals
  const [modalMode, setModalMode] = useState(null) // null | 'add' | 'edit'
  const [form, setForm] = useState(emptyForm)
  const [zoomPhoto, setZoomPhoto] = useState(null)
  const [deleteTarget, setDeleteTarget] = useState(null)
  const [errors, setErrors] = useState({})

  // Filtered
  const filteredPhotos = useMemo(() => {
    return activities.filter((act) => {
      const matchProg =
        selectedProgram === 'Semua' ||
        (act.program && act.program === selectedProgram)
      const text = `${act.title} ${act.location} ${act.description} ${act.program || ''}`.toLowerCase()
      const matchQuery = text.includes(query.toLowerCase())
      return matchProg && matchQuery
    })
  }, [activities, selectedProgram, query])

  // Handlers
  const handleOpenAdd = () => {
    setForm({
      ...emptyForm,
      program: programs[0]?.title || '',
      date: new Date().toLocaleDateString('id-ID', { day: '2-digit', month: 'long', year: 'numeric' })
    })
    setErrors({})
    setModalMode('add')
  }

  const handleOpenEdit = (item) => {
    setForm({
      ...item,
      program: item.program || programs[0]?.title || ''
    })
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
    if (!form.title.trim()) err.title = 'Judul kegiatan wajib diisi'
    if (!form.location.trim()) err.location = 'Lokasi wajib diisi'
    if (!form.image.trim()) err.image = 'Foto dokumentasi wajib diunggah'
    return err
  }

  const handleSave = async (e) => {
    e.preventDefault()
    const err = validate()
    if (Object.keys(err).length > 0) {
      setErrors(err)
      return
    }

    const matchedProgram = programs.find(
      (p) => p.id === form.program || p.title === form.program
    )
    const payload = {
      ...form,
      programId: matchedProgram?.id || null,
      description: form.description || form.title,
    }

    try {
      if (modalMode === 'add') {
        const res = await contentApi.createActivity(payload)
        const newAct = res.data
        setActivities((prev) => [newAct, ...prev])
        onShowToast('Foto Ditambahkan', `Dokumentasi "${newAct.title}" berhasil diunggah ke galeri.`)
      } else {
        const res = await contentApi.updateActivity(form.id, payload)
        const updated = res.data
        setActivities((prev) =>
          prev.map((a) => (a.id === form.id ? updated : a))
        )
        if (zoomPhoto?.id === form.id) {
          setZoomPhoto(updated)
        }
        onShowToast('Dokumentasi Diperbarui', `Dokumentasi "${updated.title}" berhasil diperbarui.`)
      }
      setModalMode(null)
    } catch (error) {
      onShowToast('Gagal Menyimpan', error.message || 'Gagal menyimpan foto kegiatan.')
    }
  }

  const handleDelete = async () => {
    if (!deleteTarget) return
    try {
      await contentApi.removeActivity(deleteTarget.id)
      setActivities((prev) => prev.filter((a) => a.id !== deleteTarget.id))
      if (zoomPhoto?.id === deleteTarget.id) setZoomPhoto(null)
      onShowToast('Foto Dihapus', `Dokumentasi "${deleteTarget.title}" telah dihapus.`)
      setDeleteTarget(null)
    } catch (error) {
      onShowToast('Gagal Menghapus', error.message || 'Gagal menghapus foto kegiatan.')
    }
  }

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-3 py-1 text-xs font-bold text-forest">
            <ImageIcon size={14} /> Dokumentasi Publik
          </span>
          <h2 className="mt-2 text-2xl font-extrabold tracking-tight text-ink sm:text-3xl">
            Galeri Foto Dokumentasi Lapangan
          </h2>
          <p className="mt-1 text-xs text-muted sm:text-sm">
            Arsip foto penyerahan santunan, kegiatan sosial, dan bukti nyata penyaluran donasi di lapangan.
          </p>
        </div>
        <button
          type="button"
          onClick={handleOpenAdd}
          className="inline-flex items-center justify-center gap-2 rounded-xl bg-forest px-4 py-2.5 text-xs font-bold text-white shadow-lg shadow-emerald-900/15 transition hover:bg-forest/90"
        >
          <Plus size={16} />
          <span>Tambah Foto Baru</span>
        </button>
      </div>

      {/* Filter and Search Bar */}
      <div className="flex flex-col gap-3 rounded-2xl border border-slate-200/70 bg-white p-4 shadow-soft sm:flex-row sm:items-center sm:justify-between">
        <div className="relative flex-1">
          <Search size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Cari dokumentasi, lokasi kegiatan, atau keterangan..."
            className="w-full rounded-xl border border-slate-200 bg-slate-50/50 py-2 pl-9 pr-3 text-xs text-ink outline-none transition focus:border-forest focus:bg-white"
          />
        </div>

        <div className="flex items-center gap-2">
          <select
            value={selectedProgram}
            onChange={(e) => setSelectedProgram(e.target.value)}
            className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 outline-none focus:border-forest"
          >
            <option value="Semua">Semua Program Donasi</option>
            {programs.map((p) => (
              <option key={p.id} value={p.title}>{p.title}</option>
            ))}
          </select>
        </div>
      </div>

      {/* Gallery Grid */}
      <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
        {filteredPhotos.length === 0 ? (
          <div className="col-span-full rounded-2xl border border-dashed border-slate-200 p-12 text-center text-muted">
            <ImageIcon size={36} className="mx-auto mb-2 text-slate-300" />
            <p className="font-bold text-ink">Tidak ada foto dokumentasi</p>
            <p className="mt-1 text-xs text-muted">Coba ubah kata kunci pencarian atau tambah foto baru.</p>
          </div>
        ) : (
          filteredPhotos.map((act) => (
            <div
              key={act.id}
              className="group flex flex-col overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-soft transition hover:shadow-lg"
            >
              {/* Image Frame */}
              <div className="relative h-52 w-full overflow-hidden bg-slate-100">
                <img
                  src={act.image}
                  alt={act.title}
                  className="h-full w-full object-cover transition duration-300 group-hover:scale-105"
                />
                <button
                  type="button"
                  onClick={() => setZoomPhoto(act)}
                  className="absolute inset-0 flex items-center justify-center bg-slate-950/20 opacity-0 backdrop-blur-2xs transition group-hover:opacity-100"
                  aria-label="Perbesar Foto"
                >
                  <span className="flex items-center gap-1.5 rounded-full bg-white/90 px-3.5 py-1.5 text-xs font-bold text-ink shadow-md backdrop-blur-sm">
                    <ZoomIn size={14} /> Lihat Foto Penuh
                  </span>
                </button>
                <div className="absolute left-3 top-3">
                  <span className="rounded-full bg-slate-900/70 px-2.5 py-1 text-[10px] font-bold text-white backdrop-blur-sm">
                    {act.id}
                  </span>
                </div>
              </div>

              {/* Info */}
              <div className="flex flex-1 flex-col p-4">
                <div className="flex items-center justify-between text-[11px] text-muted">
                  <span className="flex items-center gap-1 font-semibold text-slate-700">
                    <MapPin size={12} className="text-forest" /> {act.location}
                  </span>
                  <span className="flex items-center gap-1">
                    <Calendar size={12} /> {act.date}
                  </span>
                </div>

                <h3 className="mt-2 text-sm font-extrabold text-ink line-clamp-1">
                  {act.title}
                </h3>

                <p className="mt-1 text-xs text-muted line-clamp-2 leading-relaxed">
                  {act.description}
                </p>

                {/* Footer and Actions */}
                <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-3">
                  <span className="text-[10px] font-bold text-emerald-600 bg-emerald-50 px-2 py-0.5 rounded-md">
                    {act.status || 'Aktif'}
                  </span>

                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => handleOpenEdit(act)}
                      className="rounded-lg p-1.5 text-slate-400 hover:bg-emerald-50 hover:text-forest"
                      title="Edit Dokumentasi"
                    >
                      <Pencil size={14} />
                    </button>
                    <button
                      type="button"
                      onClick={() => setDeleteTarget(act)}
                      className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                      title="Hapus Foto"
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                </div>
              </div>
            </div>
          ))
        )}
      </div>

      {/* ── Modal Tambah / Edit Foto ── */}
      {modalMode && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 grid place-items-center bg-slate-950/50 p-4 backdrop-blur-sm"
          onClick={() => setModalMode(null)}
        >
          <div
            className="w-full max-w-lg max-h-[90vh] overflow-y-auto rounded-3xl bg-white p-6 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div>
                <h3 className="text-lg font-extrabold text-ink">
                  {modalMode === 'add' ? 'Tambah Foto Dokumentasi Baru' : 'Edit Dokumentasi Foto'}
                </h3>
                <p className="text-xs text-muted">
                  {modalMode === 'add'
                    ? 'Upload bukti dokumentasi kegiatan penyerahan donasi.'
                    : 'Perbarui judul kegiatan, lokasi, tanggal, atau keterangan.'}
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
                  Judul Kegiatan Dokumentasi <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  value={form.title}
                  onChange={(e) => setForm({ ...form, title: e.target.value })}
                  placeholder="Contoh: Penyerahan 42 Paket Pangan Lansia Dhuafa"
                  className={`mt-1 w-full rounded-xl border p-2.5 outline-none focus:border-forest ${
                    errors.title ? 'border-red-400 bg-red-50/20' : 'border-slate-200'
                  }`}
                />
                {errors.title && <p className="mt-1 text-[11px] text-red-500">{errors.title}</p>}
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="block font-bold text-ink">
                    Lokasi Kegiatan <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    value={form.location}
                    onChange={(e) => setForm({ ...form, location: e.target.value })}
                    placeholder="Contoh: Cibinong, Bogor"
                    className={`mt-1 w-full rounded-xl border p-2.5 outline-none focus:border-forest ${
                      errors.location ? 'border-red-400 bg-red-50/20' : 'border-slate-200'
                    }`}
                  />
                  {errors.location && <p className="mt-1 text-[11px] text-red-500">{errors.location}</p>}
                </div>
                <div>
                  <label className="block font-bold text-ink">Tanggal Kegiatan</label>
                  <input
                    type="text"
                    value={form.date}
                    onChange={(e) => setForm({ ...form, date: e.target.value })}
                    placeholder="Contoh: 14 Oktober 2026"
                    className="mt-1 w-full rounded-xl border border-slate-200 p-2.5 outline-none focus:border-forest"
                  />
                </div>
              </div>

              <div>
                <label className="block font-bold text-ink">Program Donasi Terkait</label>
                <select
                  value={form.program}
                  onChange={(e) => setForm({ ...form, program: e.target.value })}
                  className="mt-1 w-full rounded-xl border border-slate-200 p-2.5 outline-none focus:border-forest bg-white"
                >
                  <option value="">-- Tanpa Program Spesifik --</option>
                  {programs.map((p) => (
                    <option key={p.id} value={p.title}>{p.title}</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block font-bold text-ink mb-1.5">
                  Foto Dokumentasi Kegiatan <span className="text-red-500">*</span>
                </label>
                {form.image && (
                  <div className="relative mb-2.5 h-40 w-full overflow-hidden rounded-2xl border border-slate-200 bg-slate-100">
                    <img
                      src={form.image}
                      alt="Pratinjau Dokumentasi"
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
                {errors.image && <p className="mt-1 text-[11px] text-red-500">{errors.image}</p>}
              </div>

              <div>
                <label className="block font-bold text-ink">Keterangan / Catatan Kegiatan</label>
                <textarea
                  rows={3}
                  value={form.description}
                  onChange={(e) => setForm({ ...form, description: e.target.value })}
                  placeholder="Ceritakan gambaran singkat aktivitas penyaluran di lapangan..."
                  className="mt-1 w-full rounded-xl border border-slate-200 p-2.5 outline-none focus:border-forest resize-none"
                />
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
                  {modalMode === 'add' ? 'Simpan Foto' : 'Perbarui Foto'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ── Modal Zoom Foto Resolusi Penuh ── */}
      {zoomPhoto && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 grid place-items-center bg-slate-950/80 p-4 backdrop-blur-md"
          onClick={() => setZoomPhoto(null)}
        >
          <div
            className="w-full max-w-3xl overflow-hidden rounded-3xl bg-white shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="relative max-h-[65vh] w-full bg-black">
              <img
                src={zoomPhoto.image}
                alt={zoomPhoto.title}
                className="h-full w-full object-contain max-h-[65vh] mx-auto"
              />
              <button
                type="button"
                onClick={() => setZoomPhoto(null)}
                className="absolute right-3 top-3 rounded-full bg-slate-900/60 p-2 text-white hover:bg-slate-900"
              >
                <X size={18} />
              </button>
            </div>

            <div className="p-5 text-xs">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="text-base font-extrabold text-ink">{zoomPhoto.title}</h3>
                  <p className="mt-0.5 text-muted flex items-center gap-2">
                    <span><MapPin size={12} className="inline text-forest" /> {zoomPhoto.location}</span>
                    <span>·</span>
                    <span><Calendar size={12} className="inline" /> {zoomPhoto.date}</span>
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setZoomPhoto(null)
                      handleOpenEdit(zoomPhoto)
                    }}
                    className="rounded-xl border border-slate-200 px-3 py-1.5 font-bold text-slate-700 hover:bg-slate-50"
                  >
                    Edit Data
                  </button>
                </div>
              </div>
              <p className="mt-3 text-slate-600 leading-relaxed">
                {zoomPhoto.description}
              </p>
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
            <h3 className="text-base font-black text-ink">Hapus Foto Ini?</h3>
            <p className="mt-1 text-xs text-muted">
              Dokumentasi <span className="font-bold text-ink">"{deleteTarget.title}"</span> akan dihapus dari galeri.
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
