import React, { useState, useMemo } from 'react'
import { useNavigate, useSearchParams, Link } from 'react-router-dom'
import {
  Heart, ArrowLeft, ArrowRight, ShieldCheck, CheckCircle2,
  Lock, User, Mail, Phone, MessageSquare, Sparkles, QrCode,
  CreditCard, Landmark, AlertCircle
} from 'lucide-react'
import { rupiah, paymentChannels } from '../../data'

const money = (n) => rupiah(n).replace(',00', '')

const QUICK_AMOUNTS = [10000, 25000, 50000, 100000, 250000, 500000]

export default function DonationPage({
  programs,
  donations,
  onAddDonation,
  onShowToast
}) {
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const paramProgramId = searchParams.get('programId')

  // Find targeted program
  const defaultProgram = useMemo(() => {
    if (paramProgramId) {
      const match = programs.find((p) => p.id === paramProgramId)
      if (match) return match
    }
    return programs[0] || null
  }, [programs, paramProgramId])

  const [selectedProgramId, setSelectedProgramId] = useState(defaultProgram ? defaultProgram.id : '')
  const selectedProgram = useMemo(() => {
    return programs.find((p) => p.id === selectedProgramId) || programs[0] || null
  }, [programs, selectedProgramId])

  // Form State
  const [amount, setAmount] = useState(50000)
  const [customAmount, setCustomAmount] = useState('')
  const [isAnonymous, setIsAnonymous] = useState(false)
  const [donorName, setDonorName] = useState('')
  const [contact, setContact] = useState('') // WhatsApp or Email
  const [notes, setNotes] = useState('')
  const [selectedChannel, setSelectedChannel] = useState('qris')
  const [errors, setErrors] = useState({})

  const handleSelectQuick = (val) => {
    setAmount(val)
    setCustomAmount('')
    if (errors.amount) setErrors((prev) => ({ ...prev, amount: null }))
  }

  const handleCustomChange = (e) => {
    const val = Number(e.target.value) || 0
    setAmount(val)
    setCustomAmount(e.target.value)
    if (errors.amount) setErrors((prev) => ({ ...prev, amount: null }))
  }

  const validate = () => {
    const err = {}
    if (!amount || amount < 10000) {
      err.amount = 'Minimal nominal sedekah adalah Rp 10.000'
    }
    if (!isAnonymous && !donorName.trim()) {
      err.donorName = 'Nama donatur wajib diisi jika tidak memilih opsi anonim'
    }
    if (!contact.trim()) {
      err.contact = 'Nomor WhatsApp atau Email wajib diisi untuk verifikasi donasi'
    }
    return err
  }

  const handleSubmit = (e) => {
    e.preventDefault()
    const err = validate()
    if (Object.keys(err).length > 0) {
      setErrors(err)
      return
    }

    const channelObj = paymentChannels.find((c) => c.id === selectedChannel) || paymentChannels[0]
    const trxId = `KS-${Math.floor(24000 + Math.random() * 9000)}`
    const gatewayRef = `PGW-${selectedChannel.toUpperCase()}-${Math.floor(100000 + Math.random() * 900000)}`
    const finalDonor = isAnonymous ? 'Hamba Allah' : donorName.trim()

    const newDonation = {
      id: trxId,
      donor: finalDonor,
      contact: contact.trim(),
      program: selectedProgram ? selectedProgram.title : 'Sedekah Umum',
      programId: selectedProgram ? selectedProgram.id : null,
      amount: Number(amount),
      date: new Date().toLocaleDateString('id-ID', { day: '2-digit', month: 'short', year: 'numeric' }) + ', ' + new Date().toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' }),
      method: channelObj.name,
      channel: selectedChannel,
      gatewayRef: gatewayRef,
      gatewayStatus: 'Pending',
      status: 'Menunggu',
      notes: notes.trim()
    }

    // Save initial transaction
    onAddDonation(newDonation)
    onShowToast('Transaksi Dibuat', `Menunggu pembayaran untuk transaksi ${trxId}.`)

    // Navigate to simulated payment screen
    navigate(`/bayar/${trxId}`)
  }

  return (
    <div className="min-h-screen bg-[#f7faf7] text-ink antialiased">
      {/* Header */}
      <header className="sticky top-0 z-30 border-b border-emerald-950/5 bg-white/95 px-4 py-3.5 backdrop-blur-md sm:px-8">
        <div className="mx-auto flex max-w-4xl items-center justify-between">
          <Link to="/" className="flex items-center gap-2 text-xs font-bold text-slate-600 hover:text-forest">
            <ArrowLeft size={16} />
            <span>Kembali ke Beranda</span>
          </Link>

          <Link to="/" className="flex items-center">
            <img
              src="/kitasedekah-logo.png"
              alt="Kitasedekah.id Logo"
              className="h-8 object-contain"
            />
          </Link>

          <div className="flex items-center gap-1.5 text-xs font-bold text-forest">
            <ShieldCheck size={16} />
            <span className="hidden sm:inline">Pembayaran Aman</span>
          </div>
        </div>
      </header>

      {/* Main Form */}
      <main className="mx-auto max-w-4xl px-4 py-8 sm:px-6 sm:py-12">
        <div className="mb-8 text-center">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-3.5 py-1 text-xs font-bold text-forest shadow-xs">
            <Heart size={13} className="fill-forest" /> Formulir Sedekah &amp; Donasi Online
          </span>
          <h1 className="mt-3 text-2xl font-black text-ink sm:text-3xl">
            Tunaikan Sedekah Terbaik Anda
          </h1>
          <p className="mt-1 text-xs text-muted sm:text-sm">
            Proses cepat, transparan, dan terverifikasi otomatis melalui Payment Gateway terintegrasi.
          </p>
        </div>

        <form onSubmit={handleSubmit} className="grid gap-6 md:grid-cols-3">
          {/* Left Column: Form Steps (2 cols) */}
          <div className="space-y-6 md:col-span-2">
            {/* Step 1: Program Pilihan */}
            <div className="rounded-3xl border border-slate-200/80 bg-white p-6 shadow-soft">
              <div className="mb-4 flex items-center gap-2.5">
                <div className="grid h-7 w-7 place-items-center rounded-xl bg-forest text-xs font-black text-white">
                  1
                </div>
                <div>
                  <h2 className="text-sm font-extrabold text-ink">Pilih Program Donasi</h2>
                  <p className="text-[11px] text-muted">Salurkan sedekah pada kampanye yang Anda inginkan</p>
                </div>
              </div>

              <select
                value={selectedProgramId}
                onChange={(e) => setSelectedProgramId(e.target.value)}
                className="w-full rounded-2xl border border-slate-200 bg-slate-50/70 p-3 text-xs font-bold text-ink outline-none transition focus:border-forest focus:bg-white"
              >
                {programs.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.title} ({p.category} · Target {money(p.target)})
                  </option>
                ))}
              </select>

              {selectedProgram && (
                <div className="mt-3 flex items-center gap-3 rounded-2xl bg-emerald-50/50 p-3 border border-emerald-100/60">
                  <img
                    src={selectedProgram.image}
                    alt={selectedProgram.title}
                    className="h-12 w-16 rounded-xl object-cover"
                  />
                  <div className="min-w-0 flex-1 text-xs">
                    <p className="font-extrabold text-ink truncate">{selectedProgram.title}</p>
                    <p className="text-[11px] text-forest font-semibold mt-0.5">
                      Terkumpul {money(selectedProgram.collected)} dari target {money(selectedProgram.target)}
                    </p>
                  </div>
                </div>
              )}
            </div>

            {/* Step 2: Nominal Sedekah */}
            <div className="rounded-3xl border border-slate-200/80 bg-white p-6 shadow-soft">
              <div className="mb-4 flex items-center gap-2.5">
                <div className="grid h-7 w-7 place-items-center rounded-xl bg-forest text-xs font-black text-white">
                  2
                </div>
                <div>
                  <h2 className="text-sm font-extrabold text-ink">Pilih Nominal Sedekah</h2>
                  <p className="text-[11px] text-muted">Pilih paket nominal cepat atau isi nominal bebas</p>
                </div>
              </div>

              {/* Quick Buttons */}
              <div className="grid grid-cols-3 gap-2.5 sm:grid-cols-3">
                {QUICK_AMOUNTS.map((amt) => {
                  const isSelected = amount === amt && !customAmount
                  return (
                    <button
                      key={amt}
                      type="button"
                      onClick={() => handleSelectQuick(amt)}
                      className={`rounded-2xl border p-3 text-center transition ${
                        isSelected
                          ? 'border-forest bg-forest text-white shadow-md shadow-emerald-900/15'
                          : 'border-slate-200 bg-white text-slate-800 hover:border-emerald-300 hover:bg-emerald-50/30'
                      }`}
                    >
                      <span className="block text-xs font-extrabold">{money(amt)}</span>
                    </button>
                  )
                })}
              </div>

              {/* Custom Input */}
              <div className="mt-4">
                <label className="block text-[11px] font-bold text-slate-700 mb-1">
                  Atau Masukkan Nominal Bebas Lainnya:
                </label>
                <div className="relative">
                  <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-xs font-bold text-slate-400">
                    Rp
                  </span>
                  <input
                    type="number"
                    min="10000"
                    step="5000"
                    value={customAmount}
                    onChange={handleCustomChange}
                    placeholder="Contoh: 150000 (Minimal Rp 10.000)"
                    className={`w-full rounded-2xl border py-2.5 pl-11 pr-4 text-xs font-extrabold text-ink outline-none transition focus:border-forest ${
                      errors.amount ? 'border-red-400 bg-red-50/20' : 'border-slate-200 bg-slate-50/50'
                    }`}
                  />
                </div>
                {errors.amount && (
                  <p className="mt-1 text-[11px] font-semibold text-red-500">{errors.amount}</p>
                )}
              </div>
            </div>

            {/* Step 3: Identitas Donatur & Doa */}
            <div className="rounded-3xl border border-slate-200/80 bg-white p-6 shadow-soft">
              <div className="mb-4 flex items-center gap-2.5">
                <div className="grid h-7 w-7 place-items-center rounded-xl bg-forest text-xs font-black text-white">
                  3
                </div>
                <div>
                  <h2 className="text-sm font-extrabold text-ink">Identitas &amp; Doa Kebaikan</h2>
                  <p className="text-[11px] text-muted">Data untuk nota resmi dan pelacakan donasi tanpa akun</p>
                </div>
              </div>

              {/* Anonymous Checkbox */}
              <label className="mb-4 flex cursor-pointer items-center gap-2.5 rounded-2xl border border-emerald-100 bg-emerald-50/40 p-3">
                <input
                  type="checkbox"
                  checked={isAnonymous}
                  onChange={(e) => {
                    setIsAnonymous(e.target.checked)
                    if (e.target.checked && errors.donorName) {
                      setErrors((prev) => ({ ...prev, donorName: null }))
                    }
                  }}
                  className="h-4 w-4 rounded accent-emerald-600"
                />
                <span className="text-xs font-bold text-slate-800">
                  Sembunyikan nama saya (Tampil sebagai <span className="text-forest">Hamba Allah</span>)
                </span>
              </label>

              <div className="space-y-3.5 text-xs">
                {!isAnonymous && (
                  <div>
                    <label className="block font-bold text-ink mb-1">
                      Nama Lengkap Donatur <span className="text-red-500">*</span>
                    </label>
                    <div className="relative">
                      <User size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
                      <input
                        type="text"
                        value={donorName}
                        onChange={(e) => {
                          setDonorName(e.target.value)
                          if (errors.donorName) setErrors((prev) => ({ ...prev, donorName: null }))
                        }}
                        placeholder="Misal: Bapak H. Hendra / Siti Fatimah"
                        className={`w-full rounded-2xl border py-2.5 pl-10 pr-4 text-xs font-medium text-ink outline-none transition focus:border-forest ${
                          errors.donorName ? 'border-red-400 bg-red-50/20' : 'border-slate-200 bg-slate-50/50'
                        }`}
                      />
                    </div>
                    {errors.donorName && (
                      <p className="mt-1 text-[11px] font-semibold text-red-500">{errors.donorName}</p>
                    )}
                  </div>
                )}

                <div>
                  <label className="block font-bold text-ink mb-1">
                    No. WhatsApp atau Email <span className="text-red-500">*</span>
                  </label>
                  <div className="relative">
                    <Phone size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
                    <input
                      type="text"
                      value={contact}
                      onChange={(e) => {
                        setContact(e.target.value)
                        if (errors.contact) setErrors((prev) => ({ ...prev, contact: null }))
                      }}
                      placeholder="08xxxxxxxxxx atau email@anda.com"
                      className={`w-full rounded-2xl border py-2.5 pl-10 pr-4 text-xs font-medium text-ink outline-none transition focus:border-forest ${
                        errors.contact ? 'border-red-400 bg-red-50/20' : 'border-slate-200 bg-slate-50/50'
                      }`}
                    />
                  </div>
                  {errors.contact ? (
                    <p className="mt-1 text-[11px] font-semibold text-red-500">{errors.contact}</p>
                  ) : (
                    <p className="mt-1 text-[10px] text-muted">
                      Dipakai untuk verifikasi status donasi &amp; pengiriman tautan nota digital.
                    </p>
                  )}
                </div>

                <div>
                  <label className="block font-bold text-ink mb-1">
                    Doa / Pesan Khusus (Opsional)
                  </label>
                  <div className="relative">
                    <MessageSquare size={15} className="absolute left-3.5 top-3 text-slate-400" />
                    <textarea
                      rows={2}
                      value={notes}
                      onChange={(e) => setNotes(e.target.value)}
                      placeholder="Tuliskan niat sedekah, doa untuk keluarga, atau harapan berkah..."
                      className="w-full rounded-2xl border border-slate-200 bg-slate-50/50 py-2.5 pl-10 pr-4 text-xs font-medium text-ink outline-none transition focus:border-forest resize-none"
                    />
                  </div>
                </div>
              </div>
            </div>

            {/* Step 4: Pilihan Metode Pembayaran */}
            <div className="rounded-3xl border border-slate-200/80 bg-white p-6 shadow-soft">
              <div className="mb-4 flex items-center gap-2.5">
                <div className="grid h-7 w-7 place-items-center rounded-xl bg-forest text-xs font-black text-white">
                  4
                </div>
                <div>
                  <h2 className="text-sm font-extrabold text-ink">Metode Pembayaran (Payment Gateway)</h2>
                  <p className="text-[11px] text-muted">Pilih saluran transfer resmi real-time</p>
                </div>
              </div>

              <div className="space-y-2.5">
                {paymentChannels.map((ch) => {
                  const isChecked = selectedChannel === ch.id
                  return (
                    <label
                      key={ch.id}
                      className={`flex cursor-pointer items-center justify-between rounded-2xl border p-3.5 transition ${
                        isChecked
                          ? 'border-forest bg-emerald-50/40 shadow-xs'
                          : 'border-slate-200 bg-white hover:border-slate-300'
                      }`}
                    >
                      <div className="flex items-center gap-3">
                        <input
                          type="radio"
                          name="channel"
                          checked={isChecked}
                          onChange={() => setSelectedChannel(ch.id)}
                          className="h-4 w-4 accent-emerald-600"
                        />
                        <div className="grid h-9 w-9 place-items-center rounded-xl bg-slate-100 text-slate-700">
                          {ch.icon === 'QrCode' ? (
                            <QrCode size={18} />
                          ) : ch.icon === 'Landmark' ? (
                            <Landmark size={18} />
                          ) : (
                            <CreditCard size={18} />
                          )}
                        </div>
                        <div>
                          <p className="text-xs font-extrabold text-ink">{ch.name}</p>
                          <p className="text-[10px] text-muted">{ch.type} · Verifikasi Otomatis</p>
                        </div>
                      </div>

                      <span className="text-[10px] font-bold text-forest bg-emerald-50 px-2.5 py-1 rounded-full border border-emerald-200">
                        Bebas Biaya
                      </span>
                    </label>
                  )
                })}
              </div>
            </div>
          </div>

          {/* Right Column: Order Summary & Action (1 col) */}
          <div className="space-y-4">
            <div className="sticky top-20 rounded-3xl border border-slate-200/80 bg-white p-6 shadow-soft">
              <h3 className="text-sm font-extrabold text-ink border-b border-slate-100 pb-3">
                Ringkasan Donasi
              </h3>

              <div className="mt-4 space-y-3 text-xs">
                <div>
                  <span className="text-muted text-[11px]">Program Donasi:</span>
                  <p className="font-extrabold text-ink leading-snug mt-0.5">
                    {selectedProgram ? selectedProgram.title : 'Sedekah Umum'}
                  </p>
                </div>

                <div>
                  <span className="text-muted text-[11px]">Nama Donatur:</span>
                  <p className="font-bold text-slate-800">
                    {isAnonymous ? 'Hamba Allah (Anonim)' : donorName || 'Belum diisi'}
                  </p>
                </div>

                <div className="border-t border-slate-100 pt-3 space-y-2">
                  <div className="flex justify-between">
                    <span className="text-muted">Nominal Sedekah:</span>
                    <span className="font-bold text-ink">{money(amount)}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-muted">Biaya Administrasi:</span>
                    <span className="font-bold text-emerald-600">Rp 0 (Gratis)</span>
                  </div>
                  <div className="flex justify-between items-center border-t border-slate-100 pt-3">
                    <span className="font-extrabold text-slate-800">Total Pembayaran:</span>
                    <span className="text-lg font-black text-forest">{money(amount)}</span>
                  </div>
                </div>
              </div>

              <button
                type="submit"
                className="mt-6 flex w-full items-center justify-center gap-2 rounded-2xl bg-forest py-3.5 text-xs font-extrabold text-white shadow-xl shadow-emerald-900/20 transition hover:bg-forest/90 hover:scale-[1.01]"
              >
                <span>Lanjut ke Pembayaran</span>
                <ArrowRight size={16} />
              </button>

              <div className="mt-4 flex items-center justify-center gap-1.5 text-[10px] text-muted">
                <Lock size={12} className="text-emerald-600" />
                <span>Simulasi Payment Gateway Terenkripsi</span>
              </div>
            </div>
          </div>
        </form>
      </main>
    </div>
  )
}
