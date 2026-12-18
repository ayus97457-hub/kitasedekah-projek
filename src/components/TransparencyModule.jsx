import React, { useState, useMemo } from 'react'
import {
  FileChartColumn, WalletCards, Plus, Download, Search,
  Calendar, Users, CheckCircle2, ArrowUpRight, ArrowDownRight,
  Landmark, Sparkles, Image as ImageIcon, X, Eye, Pencil, Trash2, Upload,
  ShieldCheck, Printer, FileText, HeartHandshake, UserCheck, MessageSquare, Send
} from 'lucide-react'
import { rupiah } from '../data'
import { distributionApi, whatsappApi } from '../services/api'

const money = (n) => rupiah(n).replace(',00', '')

const MUSTAHIK_CATEGORIES = [
  'Semua Kategori',
  'Fakir Miskin & Dhuafa',
  'Yatim Piatu',
  'Santri & Pendidikan',
  'Lansia & Janda Dhuafa',
  'Bantuan Medis/Kesehatan',
  'Fasilitas Umum & Sanitasi',
  'Tanggap Bencana'
]

export default function TransparencyModule({
  distributions,
  setDistributions,
  programs,
  donations,
  onShowToast
}) {
  const [activeTab, setActiveTab] = useState('distributions') // 'distributions' | 'financials'
  const [showAddModal, setShowAddModal] = useState(false)
  const [modalMode, setModalMode] = useState('add') // 'add' | 'edit'
  const [query, setQuery] = useState('')
  const [selectedProgramFilter, setSelectedProgramFilter] = useState('Semua')
  const [selectedCategoryFilter, setSelectedCategoryFilter] = useState('Semua Kategori')
  const [selectedDoc, setSelectedDoc] = useState(null)
  const [deleteTarget, setDeleteTarget] = useState(null)
  const [waDistTarget, setWaDistTarget] = useState(null)
  const [waDistPhone, setWaDistPhone] = useState('')
  const [waDistMessage, setWaDistMessage] = useState('')
  const [waDistSending, setWaDistSending] = useState(false)

  // Form for new distribution
  const [form, setForm] = useState({
    id: '',
    bastRef: '',
    program: programs[0] ? programs[0].title : '',
    recipient: '',
    category: 'Fakir Miskin & Dhuafa',
    beneficiaryCount: '1',
    amount: '',
    date: 'Hari ini',
    documentation: 'https://images.unsplash.com/photo-1593113598332-cd288d649433?auto=format&fit=crop&w=900&q=85',
    notes: ''
  })

  // Financial calculations
  const financials = useMemo(() => {
    // 1. Total Verified Donations
    const totalVerifiedIn = donations
      .filter((d) => d.status === 'Terverifikasi')
      .reduce((sum, d) => sum + (d.amount || 0), 0)

    // 2. Total Distributed
    const totalDistributed = distributions.reduce((sum, d) => sum + (d.amount || 0), 0)

    // 3. Net Balance
    const netBalance = Math.max(totalVerifiedIn - totalDistributed, 0)

    // 4. Realization Ratio
    const ratio = totalVerifiedIn > 0 ? Math.min(Math.round((totalDistributed / totalVerifiedIn) * 100), 100) : 0

    return {
      totalVerifiedIn,
      totalDistributed,
      netBalance,
      ratio
    }
  }, [donations, distributions])

  // Total Beneficiaries
  const totalBeneficiaries = useMemo(() => {
    return distributions.reduce((sum, d) => sum + (Number(d.beneficiaryCount) || 1), 0)
  }, [distributions])

  // Program Breakdown
  const programBreakdown = useMemo(() => {
    return programs.map((p) => {
      const progDonations = donations
        .filter((d) => d.program === p.title && d.status === 'Terverifikasi')
        .reduce((s, d) => s + (d.amount || 0), 0)

      const progDistributions = distributions
        .filter((d) => d.program === p.title)
        .reduce((s, d) => s + (d.amount || 0), 0)

      const remaining = progDonations - progDistributions

      return {
        id: p.id,
        title: p.title,
        category: p.category,
        collected: progDonations,
        distributed: progDistributions,
        balance: remaining,
        status: p.status
      }
    })
  }, [programs, donations, distributions])

  // Filtered distributions
  const filteredDistributions = useMemo(() => {
    return distributions.filter((d) => {
      const matchProgram =
        selectedProgramFilter === 'Semua' || d.program === selectedProgramFilter
      const matchCategory =
        selectedCategoryFilter === 'Semua Kategori' ||
        (d.category && d.category === selectedCategoryFilter)
      const text = `${d.id} ${d.bastRef || ''} ${d.program} ${d.recipient} ${d.category || ''} ${d.notes || ''}`.toLowerCase()
      const matchQuery = text.includes(query.toLowerCase())
      return matchProgram && matchCategory && matchQuery
    })
  }, [distributions, query, selectedProgramFilter, selectedCategoryFilter])

  const handleOpenAdd = () => {
    setModalMode('add')
    const nextNum = distributions.length + 1
    const nextId = `SL-${String(nextNum).padStart(3, '0')}`
    setForm({
      id: '',
      bastRef: `BAST/${new Date().getFullYear()}/${nextId}`,
      program: programs[0] ? programs[0].title : '',
      recipient: '',
      category: 'Fakir Miskin & Dhuafa',
      beneficiaryCount: '1',
      amount: '',
      date: new Date().toLocaleDateString('id-ID', { day: '2-digit', month: 'short', year: 'numeric' }),
      documentation: 'https://images.unsplash.com/photo-1593113598332-cd288d649433?auto=format&fit=crop&w=900&q=85',
      notes: ''
    })
    setShowAddModal(true)
  }

  const handleOpenEdit = (dist) => {
    setModalMode('edit')
    setForm({
      id: dist.id,
      bastRef: dist.bastRef || `BAST/${new Date().getFullYear()}/${dist.id}`,
      program: dist.program,
      recipient: dist.recipient,
      category: dist.category || 'Fakir Miskin & Dhuafa',
      beneficiaryCount: String(dist.beneficiaryCount || 1),
      amount: dist.amount,
      date: dist.date,
      documentation: dist.documentation || '',
      notes: dist.notes || ''
    })
    setShowAddModal(true)
  }

  const handleDocFileChange = (e) => {
    const file = e.target.files?.[0]
    if (!file) return
    const reader = new FileReader()
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setForm((prev) => ({ ...prev, documentation: reader.result }))
      }
    }
    reader.readAsDataURL(file)
  }

  const handleDeleteDistribution = async (dist) => {
    if (confirm(`Hapus catatan penyaluran ${dist.id} (${money(dist.amount)}) untuk ${dist.recipient}?`)) {
      try {
        await distributionApi.remove(dist.id)
        setDistributions((prev) => prev.filter((d) => d.id !== dist.id))
        if (selectedDoc?.id === dist.id) setSelectedDoc(null)
        onShowToast('Penyaluran Dihapus', `Catatan penyaluran ${dist.id} berhasil dihapus.`)
      } catch (error) {
        onShowToast('Gagal Menghapus', error.message || 'Gagal menghapus catatan penyaluran.')
      }
    }
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    if (!form.program || !form.recipient || !form.amount) {
      onShowToast('Validasi Gagal', 'Mohon lengkapi program, penerima manfaat, dan jumlah dana.')
      return
    }

    const matchedProgram = programs.find(
      (p) => p.id === form.program || p.title === form.program
    )
    const payload = {
      programId: matchedProgram?.id || programs[0]?.id,
      recipient: form.recipient,
      category: form.category || 'Fakir Miskin & Dhuafa',
      beneficiaryCount: Number(form.beneficiaryCount) || 1,
      amount: Number(form.amount),
      date:
        form.date && form.date !== 'Hari ini'
          ? form.date
          : new Date().toISOString().slice(0, 10),
      status: 'Tersalurkan',
      documentation: form.documentation,
      notes: form.notes
    }

    try {
      if (modalMode === 'add') {
        const res = await distributionApi.create(payload)
        const newDist = res.data
        setDistributions((prev) => [newDist, ...prev])
        setShowAddModal(false)
        onShowToast('Penyaluran Dicatat', `Penyaluran ${money(newDist.amount)} untuk ${newDist.recipient} (${newDist.bastRef}) berhasil disimpan.`)
      } else {
        const res = await distributionApi.update(form.id, payload)
        const updatedDist = res.data
        setDistributions((prev) =>
          prev.map((d) => (d.id === form.id ? updatedDist : d))
        )
        if (selectedDoc?.id === form.id) {
          setSelectedDoc(updatedDist)
        }
        setShowAddModal(false)
        onShowToast('Penyaluran Diperbarui', `Penyaluran ${updatedDist.id} berhasil diperbarui.`)
      }
    } catch (error) {
      onShowToast('Gagal Menyimpan', error.message || 'Gagal mencatat penyaluran dana.')
    }
  }

  const handleDownloadCSV = () => {
    onShowToast('Laporan Keuangan', 'Laporan keuangan transparansi format CSV berhasil diekspor (Simulasi).')
  }

  const handleDownloadPDF = () => {
    onShowToast('Laporan Keuangan', 'Berkas ringkasan akuntabilitas PDF berhasil disiapkan untuk cetak.')
  }

  const handleOpenDistributionWa = (dist) => {
    setWaDistTarget(dist)
    setWaDistPhone('')
    setWaDistMessage(
      `Assalamu'alaikum Warahmatullahi Wabarakatuh.\n\nKabar kebaikan: amanah sedekah Anda untuk program *${dist.program}* telah disalurkan kepada *${dist.recipient}* sebesar *${money(dist.amount)}* (${dist.bastRef || dist.id}).\n\nSemoga menjadi amal jariyah dan keberkahan bagi Anda sekeluarga. Aamiin.`
    )
  }

  const handleSendDistributionWa = async (e) => {
    e.preventDefault()
    if (!waDistPhone.trim() || !waDistMessage.trim()) {
      onShowToast('Validasi Gagal', 'Masukkan nomor WhatsApp donatur/penerima dan isi pesan.')
      return
    }
    setWaDistSending(true)
    try {
      await whatsappApi.send({
        phone: waDistPhone.trim(),
        templateType: 'distribution',
        message: waDistMessage.trim()
      })
      onShowToast('Kabar Penyaluran Terkirim', `Notifikasi BAST berhasil dikirim ke ${waDistPhone} via Fonnte API.`)
      setWaDistTarget(null)
    } catch (error) {
      onShowToast('Gagal Kirim WA', error.message || 'Gagal mengirim kabar penyaluran via Fonnte.')
    } finally {
      setWaDistSending(false)
    }
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-3 py-1 text-xs font-bold text-forest">
            <FileChartColumn size={14} /> Modul 4 · Akuntabilitas Publik
          </span>
          <h2 className="mt-2 text-2xl font-extrabold tracking-tight text-ink sm:text-3xl">
            Penyaluran Dana &amp; Transparansi Realisasi (Mustahik)
          </h2>
          <p className="mt-1 text-xs text-muted sm:text-sm">
            Pencatatan realisasi dana sedekah keluar, bukti penyerahan santunan kepada mustahik, dan akuntabilitas keuangan program.
          </p>
        </div>

        {/* Tab switch */}
        <div className="flex items-center rounded-xl bg-slate-100 p-1">
          <button
            type="button"
            onClick={() => setActiveTab('distributions')}
            className={`flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-bold transition ${
              activeTab === 'distributions'
                ? 'bg-white text-forest shadow-sm'
                : 'text-slate-600 hover:text-ink'
            }`}
          >
            <WalletCards size={14} />
            <span>Realisasi Penyaluran</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('financials')}
            className={`flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-bold transition ${
              activeTab === 'financials'
                ? 'bg-white text-forest shadow-sm'
                : 'text-slate-600 hover:text-ink'
            }`}
          >
            <FileChartColumn size={14} />
            <span>Laporan Keuangan &amp; Saldo</span>
          </button>
        </div>
      </div>

      {/* KPI Financial Overview Cards */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:gap-4">
        <div className="rounded-2xl border border-slate-200/70 bg-white p-4 shadow-soft">
          <p className="text-xs font-medium text-muted">Total Donasi Masuk</p>
          <p className="mt-1.5 text-xl font-extrabold text-forest">{money(financials.totalVerifiedIn)}</p>
          <p className="mt-1 text-[11px] text-emerald-600 font-semibold">100% Terverifikasi Kas</p>
        </div>
        <div className="rounded-2xl border border-emerald-100 bg-emerald-50/40 p-4 shadow-soft">
          <p className="text-xs font-medium text-emerald-800">Realisasi Dana Keluar</p>
          <p className="mt-1.5 text-xl font-extrabold text-emerald-900">{money(financials.totalDistributed)}</p>
          <p className="mt-1 text-[11px] text-emerald-700">{distributions.length} Aksi Penyaluran Lapangan</p>
        </div>
        <div className="rounded-2xl border border-sky-100 bg-sky-50/40 p-4 shadow-soft">
          <p className="text-xs font-medium text-sky-800">Mustahik Terbantu</p>
          <p className="mt-1.5 text-xl font-extrabold text-sky-900">{totalBeneficiaries} Jiwa / KK</p>
          <p className="mt-1 text-[11px] text-sky-700">Penerima manfaat langsung</p>
        </div>
        <div className="rounded-2xl border border-purple-100 bg-purple-50/40 p-4 shadow-soft">
          <p className="text-xs font-medium text-purple-800">Saldo Kas Bersih</p>
          <p className="mt-1.5 text-xl font-extrabold text-purple-900">{money(financials.netBalance)}</p>
          <p className="mt-1 text-[11px] text-purple-700">Rasio penyerapan: {financials.ratio}%</p>
        </div>
      </div>

      {activeTab === 'distributions' ? (
        /* SUB-TAB 1: REALISASI PENYALURAN DANA */
        <div className="space-y-4">
          <div className="flex flex-col gap-3 rounded-2xl border border-slate-200/70 bg-white p-4 shadow-soft sm:flex-row sm:items-center sm:justify-between">
            <div className="relative flex-1">
              <Search size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Cari ID penyaluran, no. BAST, program, atau penerima manfaat..."
                className="w-full rounded-xl border border-slate-200 bg-slate-50/60 py-2.5 pl-10 pr-3 text-xs outline-none focus:border-forest focus:bg-white"
              />
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <select
                value={selectedProgramFilter}
                onChange={(e) => setSelectedProgramFilter(e.target.value)}
                className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 outline-none focus:border-forest"
              >
                <option value="Semua">Semua Program Donasi</option>
                {programs.map((p) => (
                  <option key={p.id} value={p.title}>{p.title}</option>
                ))}
              </select>

              <select
                value={selectedCategoryFilter}
                onChange={(e) => setSelectedCategoryFilter(e.target.value)}
                className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 outline-none focus:border-forest"
              >
                {MUSTAHIK_CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>{cat}</option>
                ))}
              </select>

              <button
                type="button"
                onClick={handleOpenAdd}
                className="inline-flex items-center justify-center gap-2 rounded-xl bg-forest px-4 py-2.5 text-xs font-bold text-white shadow-md shadow-emerald-900/10 hover:bg-forest/90"
              >
                <Plus size={16} />
                <span>Catat Penyaluran Baru</span>
              </button>
            </div>
          </div>

          {/* Distribution Table */}
          <div className="overflow-hidden rounded-2xl border border-slate-200/70 bg-white shadow-soft">
            <div className="overflow-x-auto">
              <table className="w-full min-w-[850px] text-left">
                <thead className="bg-slate-50/70 text-[10px] uppercase tracking-wider text-slate-400">
                  <tr>
                    <th className="px-5 py-3 font-bold">ID &amp; No. BAST</th>
                    <th className="px-4 py-3 font-bold">Program Donasi</th>
                    <th className="px-4 py-3 font-bold">Mustahik &amp; Kategori</th>
                    <th className="px-4 py-3 font-bold">Penerima</th>
                    <th className="px-4 py-3 font-bold">Jumlah Dana</th>
                    <th className="px-4 py-3 font-bold">Dokumentasi</th>
                    <th className="px-4 py-3 font-bold">Status</th>
                    <th className="px-4 py-3 font-bold text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-xs text-ink">
                  {filteredDistributions.length === 0 ? (
                    <tr>
                      <td colSpan={8} className="px-4 py-8 text-center text-muted">
                        Tidak ada data penyaluran yang cocok dengan kriteria filter.
                      </td>
                    </tr>
                  ) : (
                    filteredDistributions.map((d) => (
                      <tr key={d.id} className="hover:bg-slate-50/60 transition">
                        <td className="px-5 py-3.5">
                          <p className="font-extrabold text-ink">{d.id}</p>
                          <p className="font-mono text-[10px] text-forest font-semibold">{d.bastRef || `BAST/2026/${d.id}`}</p>
                          <p className="text-[11px] text-muted">{d.date}</p>
                        </td>
                        <td className="px-4 py-3.5">
                          <p className="font-semibold text-slate-800">{d.program}</p>
                        </td>
                        <td className="px-4 py-3.5">
                          <p className="font-bold text-slate-900">{d.recipient}</p>
                          <span className="inline-block mt-0.5 rounded-md bg-emerald-50 text-forest font-semibold px-2 py-0.5 text-[10px] border border-emerald-100">
                            {d.category || 'Fakir Miskin & Dhuafa'}
                          </span>
                          {d.notes && <p className="text-[11px] text-muted line-clamp-1 mt-0.5">{d.notes}</p>}
                        </td>
                        <td className="px-4 py-3.5">
                          <span className="font-bold text-slate-700">{d.beneficiaryCount || 1} Jiwa / KK</span>
                        </td>
                        <td className="px-4 py-3.5">
                          <p className="font-extrabold text-emerald-700">{money(d.amount)}</p>
                        </td>
                        <td className="px-4 py-3.5">
                          {d.documentation ? (
                            <button
                              type="button"
                              onClick={() => setSelectedDoc(d)}
                              className="group relative h-10 w-16 overflow-hidden rounded-lg border border-slate-200"
                              title="Perbesar Foto"
                            >
                              <img
                                src={d.documentation}
                                alt="Dokumentasi"
                                className="h-full w-full object-cover transition group-hover:scale-110"
                              />
                            </button>
                          ) : (
                            <span className="text-muted">-</span>
                          )}
                        </td>
                        <td className="px-4 py-3.5">
                          <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-0.5 text-[11px] font-bold text-emerald-700 border border-emerald-200">
                            <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                            {d.status || 'Tersalurkan'}
                          </span>
                        </td>
                        <td className="px-4 py-3.5 text-right">
                          <div className="flex items-center justify-end gap-1.5">
                            <button
                              type="button"
                              onClick={() => setSelectedDoc(d)}
                              className="rounded-lg border border-slate-200 bg-white p-1.5 text-slate-600 hover:border-forest hover:text-forest"
                              title="Lihat Berita Acara & Foto"
                            >
                              <Eye size={14} />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleOpenEdit(d)}
                              className="rounded-lg border border-slate-200 bg-white p-1.5 text-slate-600 hover:border-emerald-500 hover:text-forest"
                              title="Edit Penyaluran"
                            >
                              <Pencil size={14} />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDeleteDistribution(d)}
                              className="rounded-lg border border-slate-200 bg-white p-1.5 text-slate-600 hover:border-rose-400 hover:text-rose-600"
                              title="Hapus Penyaluran"
                            >
                              <Trash2 size={14} />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      ) : (
        /* SUB-TAB 2: LAPORAN KEUANGAN & SALDO */
        <div className="space-y-6">
          {/* Action Bar */}
          <div className="flex flex-col gap-3 rounded-2xl border border-slate-200/70 bg-white p-4 shadow-soft sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h3 className="text-sm font-extrabold text-ink">Laporan Transparansi Keuangan Terbuka</h3>
              <p className="text-xs text-muted">Rekapitulasi resmi arus donasi terverifikasi, penyaluran santunan, dan sisa kas.</p>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleDownloadCSV}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50"
              >
                <Download size={14} /> Unduh CSV
              </button>
              <button
                type="button"
                onClick={handleDownloadPDF}
                className="inline-flex items-center gap-1.5 rounded-xl bg-forest px-3.5 py-2 text-xs font-bold text-white shadow-sm hover:bg-forest/90"
              >
                <Download size={14} /> Cetak PDF Ringkasan
              </button>
            </div>
          </div>

          {/* Breakdown Per Program Table */}
          <div className="overflow-hidden rounded-2xl border border-slate-200/70 bg-white shadow-soft">
            <div className="border-b border-slate-100 p-4">
              <h4 className="text-xs font-extrabold uppercase tracking-wider text-forest">
                Rincian Realisasi Finansial per Program Kampanye
              </h4>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[760px] text-left">
                <thead className="bg-slate-50/70 text-[10px] uppercase tracking-wider text-slate-400">
                  <tr>
                    <th className="px-5 py-3 font-bold">Program Sedekah</th>
                    <th className="px-4 py-3 font-bold">Kategori</th>
                    <th className="px-4 py-3 font-bold">Donasi Terkumpul</th>
                    <th className="px-4 py-3 font-bold">Dana Tersalurkan</th>
                    <th className="px-4 py-3 font-bold">Sisa Saldo Kas</th>
                    <th className="px-4 py-3 font-bold">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-xs text-ink">
                  {programBreakdown.map((row) => (
                    <tr key={row.id} className="hover:bg-slate-50/60 transition">
                      <td className="px-5 py-3.5">
                        <p className="font-bold text-ink">{row.title}</p>
                        <p className="text-[11px] text-muted">{row.id}</p>
                      </td>
                      <td className="px-4 py-3.5 text-muted">{row.category}</td>
                      <td className="px-4 py-3.5 font-bold text-forest">
                        {money(row.collected)}
                      </td>
                      <td className="px-4 py-3.5 font-bold text-emerald-800">
                        {money(row.distributed)}
                      </td>
                      <td className="px-4 py-3.5 font-bold text-sky-800">
                        {money(row.balance)}
                      </td>
                      <td className="px-4 py-3.5">
                        <span
                          className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold ${
                            row.status === 'Aktif'
                              ? 'bg-emerald-50 text-emerald-700'
                              : 'bg-slate-100 text-slate-700'
                          }`}
                        >
                          {row.status}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* Add Distribution Modal */}
      {showAddModal && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 grid place-items-center bg-slate-950/45 p-4 backdrop-blur-sm"
          onClick={() => setShowAddModal(false)}
        >
          <div
            className="w-full max-w-lg max-h-[90vh] overflow-y-auto rounded-3xl bg-white p-6 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="border-b border-slate-100 pb-3">
              <h3 className="text-lg font-extrabold text-ink">
                {modalMode === 'edit' ? 'Edit Catatan Penyaluran' : 'Catat Penyaluran Dana Baru'}
              </h3>
              <p className="text-xs text-muted">
                {modalMode === 'edit'
                  ? 'Perbarui rincian nominal, penerima manfaat, tanggal, atau foto dokumentasi.'
                  : 'Dokumentasikan penyerahan santunan atau bantuan logistik ke penerima manfaat.'}
              </p>
            </div>

            <form onSubmit={handleSubmit} className="mt-4 space-y-3.5 text-xs">
              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="block font-bold text-ink">Program Sedekah Terkait</label>
                  <select
                    value={form.program}
                    onChange={(e) => setForm({ ...form, program: e.target.value })}
                    className="mt-1 w-full rounded-xl border border-slate-200 p-2.5 outline-none focus:border-forest bg-white"
                  >
                    {programs.map((p) => (
                      <option key={p.id} value={p.title}>
                        {p.title}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block font-bold text-ink">Kategori Mustahik (Asnaf)</label>
                  <select
                    value={form.category}
                    onChange={(e) => setForm({ ...form, category: e.target.value })}
                    className="mt-1 w-full rounded-xl border border-slate-200 p-2.5 outline-none focus:border-forest bg-white"
                  >
                    {MUSTAHIK_CATEGORIES.filter((c) => c !== 'Semua Kategori').map((cat) => (
                      <option key={cat} value={cat}>
                        {cat}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid gap-3 sm:grid-cols-3">
                <div className="sm:col-span-2">
                  <label className="block font-bold text-ink">Penerima Manfaat / Wilayah Sasaran</label>
                  <input
                    type="text"
                    required
                    value={form.recipient}
                    onChange={(e) => setForm({ ...form, recipient: e.target.value })}
                    placeholder="Misal: 45 KK Keluarga Dhuafa — Cibinong, Bogor"
                    className="mt-1 w-full rounded-xl border border-slate-200 p-2.5 outline-none focus:border-forest"
                  />
                </div>
                <div>
                  <label className="block font-bold text-ink">Jumlah Jiwa / KK</label>
                  <input
                    type="number"
                    min="1"
                    value={form.beneficiaryCount}
                    onChange={(e) => setForm({ ...form, beneficiaryCount: e.target.value })}
                    placeholder="Contoh: 45"
                    className="mt-1 w-full rounded-xl border border-slate-200 p-2.5 outline-none focus:border-forest"
                  />
                </div>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="block font-bold text-ink">Jumlah Dana Tersalurkan (Rp)</label>
                  <input
                    type="number"
                    required
                    min="10000"
                    step="10000"
                    value={form.amount}
                    onChange={(e) => setForm({ ...form, amount: e.target.value })}
                    placeholder="Contoh: 5000000"
                    className="mt-1 w-full rounded-xl border border-slate-200 p-2.5 outline-none focus:border-forest"
                  />
                </div>
                <div>
                  <label className="block font-bold text-ink">Tanggal Penyaluran</label>
                  <input
                    type="text"
                    value={form.date}
                    onChange={(e) => setForm({ ...form, date: e.target.value })}
                    placeholder="Misal: 18 Okt 2026"
                    className="mt-1 w-full rounded-xl border border-slate-200 p-2.5 outline-none focus:border-forest"
                  />
                </div>
              </div>

              <div>
                <label className="block font-bold text-ink">No. Berita Acara Serah Terima (BAST)</label>
                <input
                  type="text"
                  value={form.bastRef}
                  onChange={(e) => setForm({ ...form, bastRef: e.target.value })}
                  placeholder="Misal: BAST/2026/SL-010"
                  className="mt-1 w-full rounded-xl border border-slate-200 p-2.5 outline-none focus:border-forest font-mono"
                />
              </div>

              <div>
                <label className="block font-bold text-ink mb-1.5">Foto Dokumentasi Penyerahan</label>
                {form.documentation && (
                  <div className="relative mb-2.5 h-40 w-full overflow-hidden rounded-2xl border border-slate-200 bg-slate-100">
                    <img
                      src={form.documentation}
                      alt="Pratinjau Dokumentasi Penyerahan"
                      className="h-full w-full object-cover"
                    />
                    <span className="absolute bottom-2 right-2 rounded-lg bg-black/65 px-2.5 py-0.5 text-[10px] font-bold text-white backdrop-blur-xs">
                      Pratinjau Foto
                    </span>
                  </div>
                )}
                <label className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-xs font-bold text-slate-700 transition hover:border-forest hover:bg-emerald-50 hover:text-forest">
                  <Upload size={14} />
                  <span>Unggah Foto Bukti Penyerahan</span>
                  <input
                    type="file"
                    accept="image/*"
                    onChange={handleDocFileChange}
                    className="hidden"
                  />
                </label>
              </div>

              <div>
                <label className="block font-bold text-ink">Catatan Lapangan &amp; Rincian Logistik</label>
                <textarea
                  rows={3}
                  value={form.notes}
                  onChange={(e) => setForm({ ...form, notes: e.target.value })}
                  placeholder="Rincian barang/bantuan yang diserahkan, kondisi lapangan, dsb..."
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
                  {modalMode === 'edit' ? 'Simpan Perubahan' : 'Simpan Penyaluran'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* View Detail & Photo Modal (Berita Acara Serah Terima) */}
      {selectedDoc && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 grid place-items-center bg-slate-950/50 p-4 backdrop-blur-sm"
          onClick={() => setSelectedDoc(null)}
        >
          <div
            className="w-full max-w-xl max-h-[90vh] overflow-y-auto rounded-3xl bg-white p-6 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between border-b border-slate-100 pb-3">
              <div>
                <span className="inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider text-forest">
                  <ShieldCheck size={13} /> Berita Acara Serah Terima (BAST) Penyaluran
                </span>
                <h3 className="text-lg font-extrabold text-ink mt-0.5">{selectedDoc.recipient}</h3>
                <p className="font-mono text-xs text-muted">{selectedDoc.bastRef || `BAST/2026/${selectedDoc.id}`} · {selectedDoc.id}</p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedDoc(null)}
                className="rounded-xl p-1 text-slate-400 hover:bg-slate-100"
              >
                <X size={18} />
              </button>
            </div>

            <div className="mt-4 space-y-4 text-xs">
              {selectedDoc.documentation && (
                <div className="relative h-60 w-full overflow-hidden rounded-2xl border border-slate-200 bg-slate-100">
                  <img
                    src={selectedDoc.documentation}
                    alt={selectedDoc.recipient}
                    className="h-full w-full object-cover"
                  />
                  <span className="absolute bottom-2.5 right-2.5 rounded-lg bg-black/65 px-2.5 py-1 text-[10px] font-bold text-white backdrop-blur-xs">
                    Dokumentasi Resmi Lapangan
                  </span>
                </div>
              )}

              <div className="rounded-2xl border border-slate-100 bg-slate-50 p-4 space-y-2">
                <div className="flex justify-between items-center">
                  <span className="text-muted">Nomor BAST:</span>
                  <span className="font-mono font-bold text-ink">{selectedDoc.bastRef || `BAST/2026/${selectedDoc.id}`}</span>
                </div>
                <div className="flex justify-between items-center">
                  <span className="text-muted">Program Penyaluran:</span>
                  <span className="font-bold text-slate-800">{selectedDoc.program}</span>
                </div>
                <div className="flex justify-between items-center">
                  <span className="text-muted">Kategori Mustahik (Asnaf):</span>
                  <span className="rounded-md bg-emerald-100/70 px-2 py-0.5 font-bold text-forest">
                    {selectedDoc.category || 'Fakir Miskin & Dhuafa'}
                  </span>
                </div>
                <div className="flex justify-between items-center">
                  <span className="text-muted">Penerima Manfaat / Jiwa:</span>
                  <span className="font-bold text-ink">{selectedDoc.beneficiaryCount || 1} Jiwa / KK ({selectedDoc.recipient})</span>
                </div>
                <div className="flex justify-between items-center">
                  <span className="text-muted">Total Dana Diserahkan:</span>
                  <span className="text-base font-extrabold text-emerald-700">{money(selectedDoc.amount)}</span>
                </div>
                <div className="flex justify-between items-center">
                  <span className="text-muted">Tanggal Pelaksanaan:</span>
                  <span className="font-semibold text-slate-700">{selectedDoc.date}</span>
                </div>
                <div className="flex justify-between items-center pt-2 border-t border-slate-200/70">
                  <span className="text-muted">Status Akuntabilitas:</span>
                  <span className="rounded-full bg-emerald-50 border border-emerald-200 px-2.5 py-0.5 text-[10px] font-bold text-emerald-800">
                    Tersalurkan Sah 100%
                  </span>
                </div>
              </div>

              {selectedDoc.notes && (
                <div className="rounded-xl border border-slate-200 bg-white p-3.5">
                  <h4 className="font-bold text-ink flex items-center gap-1.5">
                    <FileText size={14} className="text-forest" />
                    <span>Catatan Logistik &amp; Lapangan:</span>
                  </h4>
                  <p className="mt-1 text-slate-600 leading-relaxed italic">
                    "{selectedDoc.notes}"
                  </p>
                </div>
              )}

              {/* Stempel & Otorisasi Resmi */}
              <div className="rounded-2xl border border-emerald-200 bg-emerald-50/50 p-3.5 flex items-center gap-3">
                <div className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-white text-forest shadow-xs">
                  <ShieldCheck size={22} />
                </div>
                <div className="text-[11px]">
                  <p className="font-bold text-forest">Tervalidasi Sah — Yayasan Pondok Pesantren Motivator Qur'an</p>
                  <p className="text-emerald-800/80">Dokumentasi dan Berita Acara Serah Terima (BAST) tercatat resmi dalam pembukuan Komunitas KitaSedekah.id Ciampea Kab. Bogor.</p>
                </div>
              </div>

              {/* Action Buttons in Modal */}
              <div className="mt-5 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3">
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      const target = selectedDoc
                      setSelectedDoc(null)
                      handleDeleteDistribution(target)
                    }}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-rose-200 bg-rose-50/50 px-3 py-2 font-bold text-rose-600 hover:bg-rose-100"
                  >
                    <Trash2 size={14} /> Hapus
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      onShowToast('Cetak Berita Acara', `Dokumen ${selectedDoc.bastRef || selectedDoc.id} berhasil disiapkan untuk dicetak.`)
                    }}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 font-bold text-slate-700 hover:bg-slate-50"
                  >
                    <Printer size={14} /> Cetak BAST
                  </button>
                  <button
                    type="button"
                    onClick={() => handleOpenDistributionWa(selectedDoc)}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 font-bold text-forest hover:bg-emerald-100"
                  >
                    <MessageSquare size={14} /> Kabar BAST (WA)
                  </button>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    const target = selectedDoc
                    setSelectedDoc(null)
                    handleOpenEdit(target)
                  }}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-forest px-4 py-2 font-bold text-white shadow-md hover:bg-forest/90"
                >
                  <Pencil size={14} /> Edit Penyaluran Ini
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Modal Kirim Kabar Penyaluran via Fonnte WhatsApp */}
      {waDistTarget && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 grid place-items-center bg-slate-950/60 p-4 backdrop-blur-sm"
          onClick={() => setWaDistTarget(null)}
        >
          <div
            className="w-full max-w-md rounded-3xl bg-white p-6 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div>
                <h3 className="text-sm font-extrabold text-ink">Kirim Kabar Penyaluran (Fonnte WA)</h3>
                <p className="text-[11px] text-muted">{waDistTarget.bastRef || waDistTarget.id}</p>
              </div>
              <button
                type="button"
                onClick={() => setWaDistTarget(null)}
                className="rounded-xl p-1 text-slate-400 hover:bg-slate-100"
              >
                <X size={18} />
              </button>
            </div>
            <form onSubmit={handleSendDistributionWa} className="mt-4 space-y-3 text-xs">
              <div>
                <label className="block font-bold text-ink mb-1">Nomor WhatsApp Donatur / Tujuan</label>
                <input
                  type="text"
                  required
                  value={waDistPhone}
                  onChange={(e) => setWaDistPhone(e.target.value)}
                  placeholder="08xxxxxxxxxx"
                  className="w-full rounded-xl border border-slate-200 p-2.5 font-mono outline-none focus:border-forest"
                />
              </div>
              <div>
                <label className="block font-bold text-ink mb-1">Isi Pesan Kabar Penyaluran</label>
                <textarea
                  rows={5}
                  required
                  value={waDistMessage}
                  onChange={(e) => setWaDistMessage(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 p-2.5 outline-none focus:border-forest"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setWaDistTarget(null)}
                  className="rounded-xl border border-slate-200 px-4 py-2 font-bold text-slate-600 hover:bg-slate-50"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={waDistSending}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-forest px-4 py-2 font-bold text-white shadow-md hover:bg-forest/90 disabled:opacity-60"
                >
                  <Send size={14} />
                  <span>{waDistSending ? 'Mengirim...' : 'Kirim via Fonnte'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  )
}
