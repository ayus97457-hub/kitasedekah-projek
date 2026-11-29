import React, { useState, useMemo } from 'react'
import {
  HeartHandshake, CheckCircle2, XCircle, Search, Filter,
  Clock, Eye, ShieldCheck, AlertCircle, FileText, X,
  ExternalLink, ZoomIn, ArrowUpRight
} from 'lucide-react'
import { rupiah } from '../../data'

const money = (n) => rupiah(n).replace(',00', '')

export default function VerifikasiTransfer({
  donations,
  onVerifyDonation,
  onShowToast
}) {
  const [activeTab, setActiveTab] = useState('pending') // 'pending' | 'history'
  const [query, setQuery] = useState('')
  const [selectedProof, setSelectedProof] = useState(null)
  const [rejectModal, setRejectModal] = useState(null) // target donation
  const [rejectReason, setRejectReason] = useState('Bukti transfer tidak terbaca / tidak valid')

  const pendingList = useMemo(() => {
    return donations.filter((d) => d.status === 'Menunggu')
  }, [donations])

  const historyList = useMemo(() => {
    return donations.filter((d) => d.status !== 'Menunggu')
  }, [donations])

  const currentList = activeTab === 'pending' ? pendingList : historyList

  const filteredList = useMemo(() => {
    return currentList.filter((d) => {
      const text = `${d.id} ${d.donor} ${d.program} ${d.method} ${d.gatewayRef || ''}`.toLowerCase()
      return text.includes(query.toLowerCase())
    })
  }, [currentList, query])

  const handleApprove = (donation) => {
    onVerifyDonation(donation.id, 'Terverifikasi')
  }

  const handleConfirmReject = () => {
    if (!rejectModal) return
    onVerifyDonation(rejectModal.id, 'Ditolak')
    onShowToast('Transaksi Ditolak', `Transaksi ${rejectModal.id} ditandai Ditolak (${rejectReason}).`)
    setRejectModal(null)
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-3 py-1 text-xs font-bold text-forest">
            <HeartHandshake size={14} /> Otorisasi Finansial
          </span>
          <h2 className="mt-2 text-2xl font-extrabold tracking-tight text-ink sm:text-3xl">
            Verifikasi Pembayaran & Transfer
          </h2>
          <p className="mt-1 text-xs text-muted sm:text-sm">
            Tinjau mutasi transfer sedekah dari donatur, periksa bukti transfer, dan setujui alokasi dana ke program.
          </p>
        </div>

        {/* Tab switch */}
        <div className="flex items-center rounded-xl bg-slate-100 p-1">
          <button
            type="button"
            onClick={() => setActiveTab('pending')}
            className={`flex items-center gap-2 rounded-lg px-4 py-2 text-xs font-bold transition ${
              activeTab === 'pending'
                ? 'bg-white text-forest shadow-sm'
                : 'text-slate-600 hover:text-ink'
            }`}
          >
            <Clock size={14} />
            <span>Perlu Diverifikasi</span>
            {pendingList.length > 0 && (
              <span className="grid h-5 min-w-[20px] place-items-center rounded-full bg-amber-500 px-1.5 text-[10px] font-black text-white">
                {pendingList.length}
              </span>
            )}
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('history')}
            className={`flex items-center gap-2 rounded-lg px-4 py-2 text-xs font-bold transition ${
              activeTab === 'history'
                ? 'bg-white text-forest shadow-sm'
                : 'text-slate-600 hover:text-ink'
            }`}
          >
            <CheckCircle2 size={14} />
            <span>Riwayat Verifikasi ({historyList.length})</span>
          </button>
        </div>
      </div>

      {/* Search and Summary */}
      <div className="flex flex-col gap-3 rounded-2xl border border-slate-200/70 bg-white p-4 shadow-soft sm:flex-row sm:items-center sm:justify-between">
        <div className="relative flex-1">
          <Search size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Cari ID transaksi, nama donatur, atau program donasi..."
            className="w-full rounded-xl border border-slate-200 bg-slate-50/50 py-2 pl-9 pr-3 text-xs text-ink outline-none transition focus:border-forest focus:bg-white"
          />
        </div>

        <div className="text-xs text-slate-600 font-medium">
          Menampilkan <span className="font-bold text-ink">{filteredList.length}</span> transaksi
        </div>
      </div>

      {/* List / Cards for Verification */}
      <div className="space-y-3.5">
        {filteredList.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-200 bg-white p-12 text-center text-muted">
            <CheckCircle2 size={36} className="mx-auto mb-2 text-emerald-400" />
            <p className="font-bold text-ink">
              {activeTab === 'pending'
                ? 'Semua transaksi donasi sudah terverifikasi!'
                : 'Belum ada riwayat verifikasi transaksi.'}
            </p>
            <p className="mt-1 text-xs text-muted">
              {activeTab === 'pending'
                ? 'Tidak ada antrian transfer yang menunggu saat ini.'
                : 'Transaksi yang telah disetujui atau ditolak akan muncul di sini.'}
            </p>
          </div>
        ) : (
          filteredList.map((d) => (
            <div
              key={d.id}
              className="flex flex-col justify-between gap-4 rounded-2xl border border-slate-200/80 bg-white p-5 shadow-soft transition hover:border-slate-300 md:flex-row md:items-center"
            >
              {/* Left Column: ID & Donor Info */}
              <div className="flex items-start gap-4">
                <div
                  className={`grid h-12 w-12 shrink-0 place-items-center rounded-2xl ${
                    d.status === 'Menunggu'
                      ? 'bg-amber-50 text-amber-600 border border-amber-200'
                      : d.status === 'Terverifikasi'
                      ? 'bg-emerald-50 text-forest border border-emerald-200'
                      : 'bg-rose-50 text-rose-600 border border-rose-200'
                  }`}
                >
                  {d.status === 'Menunggu' ? (
                    <Clock size={22} />
                  ) : d.status === 'Terverifikasi' ? (
                    <CheckCircle2 size={22} />
                  ) : (
                    <XCircle size={22} />
                  )}
                </div>

                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono text-xs font-black text-ink">{d.id}</span>
                    <span className="text-slate-300">·</span>
                    <span className="text-xs text-muted">{d.date}</span>
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold ${
                        d.status === 'Menunggu'
                          ? 'bg-amber-100 text-amber-800'
                          : d.status === 'Terverifikasi'
                          ? 'bg-emerald-100 text-emerald-800'
                          : 'bg-rose-100 text-rose-800'
                      }`}
                    >
                      {d.status}
                    </span>
                  </div>

                  <h3 className="mt-1 text-base font-extrabold text-ink">{d.donor}</h3>
                  <p className="mt-0.5 text-xs text-muted">
                    Untuk Program: <span className="font-semibold text-slate-800">{d.program}</span>
                  </p>
                  {d.notes && (
                    <p className="mt-1 text-xs italic text-slate-500">
                      Doa/Pesan: "{d.notes}"
                    </p>
                  )}
                </div>
              </div>

              {/* Middle Column: Payment Details */}
              <div className="flex flex-col rounded-xl bg-slate-50 p-3 text-xs md:min-w-[200px]">
                <span className="text-[10px] font-semibold uppercase tracking-wider text-muted">
                  Nominal Sedekah
                </span>
                <span className="text-lg font-extrabold text-forest">{money(d.amount)}</span>
                <span className="mt-0.5 font-medium text-slate-600">{d.method}</span>
                <span className="font-mono text-[10px] text-muted">{d.gatewayRef || 'Manual Transfer'}</span>
              </div>

              {/* Right Column: Actions */}
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => setSelectedProof(d)}
                  className="flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50"
                >
                  <Eye size={14} />
                  <span>Bukti Transfer</span>
                </button>

                {d.status === 'Menunggu' ? (
                  <>
                    <button
                      type="button"
                      onClick={() => setRejectModal(d)}
                      className="flex items-center gap-1.5 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2 text-xs font-bold text-rose-600 hover:bg-rose-100 transition"
                    >
                      <XCircle size={14} />
                      <span>Tolak</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleApprove(d)}
                      className="flex items-center gap-1.5 rounded-xl bg-forest px-4 py-2 text-xs font-bold text-white shadow-md shadow-emerald-900/15 hover:bg-forest/90 transition"
                    >
                      <CheckCircle2 size={14} />
                      <span>Setujui Transaksi</span>
                    </button>
                  </>
                ) : (
                  <span className="text-xs font-semibold text-muted">
                    {d.status === 'Terverifikasi' ? 'Telah Disetujui' : 'Telah Ditolak'}
                  </span>
                )}
              </div>
            </div>
          ))
        )}
      </div>

      {/* ── Modal Bukti Transfer Simulasi ── */}
      {selectedProof && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 grid place-items-center bg-slate-950/60 p-4 backdrop-blur-sm"
          onClick={() => setSelectedProof(null)}
        >
          <div
            className="w-full max-w-md overflow-hidden rounded-3xl bg-white shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-slate-100 p-4">
              <div>
                <h3 className="text-sm font-extrabold text-ink">Bukti Konfirmasi Transfer</h3>
                <p className="text-[11px] text-muted font-mono">{selectedProof.id} · {selectedProof.gatewayRef}</p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedProof(null)}
                className="rounded-xl p-1 text-slate-400 hover:bg-slate-100"
              >
                <X size={18} />
              </button>
            </div>

            {/* Simulated Receipt Preview */}
            <div className="p-5 text-xs space-y-4">
              <div className="rounded-2xl border-2 border-dashed border-emerald-200 bg-emerald-50/40 p-5 text-center">
                <div className="mx-auto mb-2 grid h-12 w-12 place-items-center rounded-2xl bg-white shadow-sm text-forest">
                  <ShieldCheck size={28} />
                </div>
                <p className="text-[11px] font-bold uppercase tracking-wider text-muted">Struk Transfer Resmi Bank</p>
                <p className="text-2xl font-black text-forest mt-1">{money(selectedProof.amount)}</p>
                <p className="text-[11px] text-slate-500 mt-1">{selectedProof.date}</p>

                <div className="mt-4 space-y-2 border-t border-emerald-100 pt-3 text-left">
                  <div className="flex justify-between">
                    <span className="text-muted">Pengirim / Donatur:</span>
                    <span className="font-bold text-ink">{selectedProof.donor}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-muted">Metode Pembayaran:</span>
                    <span className="font-bold text-ink">{selectedProof.method}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-muted">Program Tujuan:</span>
                    <span className="font-bold text-ink truncate max-w-[200px]">{selectedProof.program}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-muted">Status Transaksi:</span>
                    <span className="font-bold text-emerald-700">{selectedProof.status}</span>
                  </div>
                </div>
              </div>

              <div className="rounded-xl bg-slate-50 p-3 text-[11px] text-slate-500">
                <p className="font-semibold text-slate-700">Simulasi Pembayaran Prototype:</p>
                Data mutasi rekening sandbox telah dicocokkan otomatis berdasarkan nomor referensi {selectedProof.gatewayRef || 'VA'}.
              </div>

              {selectedProof.status === 'Menunggu' && (
                <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
                  <button
                    type="button"
                    onClick={() => {
                      const t = selectedProof
                      setSelectedProof(null)
                      setRejectModal(t)
                    }}
                    className="rounded-xl border border-rose-200 px-4 py-2 font-bold text-rose-600 hover:bg-rose-50"
                  >
                    Tolak Transaksi
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      handleApprove(selectedProof)
                      setSelectedProof(null)
                    }}
                    className="rounded-xl bg-forest px-5 py-2 font-bold text-white shadow-md hover:bg-forest/90"
                  >
                    Setujui Transaksi Ini
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* ── Modal Alasan Penolakan ── */}
      {rejectModal && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-sm"
          onClick={() => setRejectModal(null)}
        >
          <div
            className="w-full max-w-sm rounded-3xl bg-white p-6 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mx-auto mb-3 grid h-12 w-12 place-items-center rounded-2xl bg-rose-50">
              <XCircle size={24} className="text-rose-500" />
            </div>
            <h3 className="text-center text-base font-black text-ink">Tolak Transaksi Ini?</h3>
            <p className="mt-1 text-center text-xs text-muted">
              Transaksi <span className="font-bold text-ink">{rejectModal.id}</span> ({money(rejectModal.amount)}) akan ditandai Ditolak.
            </p>

            <div className="mt-4 space-y-2 text-xs text-left">
              <label className="block font-bold text-ink">Pilih Alasan Penolakan:</label>
              <select
                value={rejectReason}
                onChange={(e) => setRejectReason(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-slate-50 p-2.5 outline-none focus:border-forest"
              >
                <option value="Bukti transfer tidak terbaca / tidak valid">Bukti transfer tidak terbaca / tidak valid</option>
                <option value="Nominal transfer tidak sesuai tagihan">Nominal transfer tidak sesuai tagihan</option>
                <option value="Mutasi rekening tidak ditemukan">Mutasi rekening tidak ditemukan</option>
                <option value="Waktu pembayaran kedaluwarsa">Waktu pembayaran kedaluwarsa</option>
                <option value="Duplikasi konfirmasi transaksi">Duplikasi konfirmasi transaksi</option>
              </select>
            </div>

            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setRejectModal(null)}
                className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-50"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={handleConfirmReject}
                className="rounded-xl bg-rose-500 px-5 py-2 text-xs font-bold text-white transition hover:bg-rose-600"
              >
                Konfirmasi Tolak
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
