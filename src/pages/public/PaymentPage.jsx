import React, { useState, useEffect, useMemo, useRef, useCallback } from 'react'
import { useParams, useNavigate, useLocation, Link } from 'react-router-dom'
import {
  Clock, CheckCircle2, XCircle, ArrowLeft, Copy, Check,
  QrCode, Landmark, CreditCard, ShieldCheck, Zap, AlertCircle,
  ExternalLink, FileText, ChevronDown, ChevronUp, Sparkles
} from 'lucide-react'
import { rupiah } from '../../data'
import { donationApi } from '../../services/api'
import {
  getMidtransConfig,
  isClientKeyCompatibleWithMode,
  payWithMidtransSnap,
  syncMidtransPaymentStatus,
} from '../../services/midtrans'

const money = (n) => rupiah(n).replace(',00', '')

export default function PaymentPage({
  donations,
  onVerifyDonation,
  onDonationSynced,
  onShowToast
}) {
  const { trxId } = useParams()
  const navigate = useNavigate()
  const location = useLocation()
  const skipAutoSnap = Boolean(location.state?.skipAutoSnap)

  const [copiedVa, setCopiedVa] = useState(false)
  const [copiedAmount, setCopiedAmount] = useState(false)
  const [timeLeft, setTimeLeft] = useState(899) // 15 mins for QRIS/VA
  const [openGuide, setOpenGuide] = useState('mbanking')
  const [isProcessing, setIsProcessing] = useState(false)
  const [isOpeningSnap, setIsOpeningSnap] = useState(false)
  const [isSyncingMidtrans, setIsSyncingMidtrans] = useState(false)
  const [fetchedDonation, setFetchedDonation] = useState(null)
  const [midtransConfig, setMidtransConfig] = useState(null)
  const [initialLoadDone, setInitialLoadDone] = useState(false)
  const autoSnapTriggeredRef = useRef('')

  useEffect(() => {
    let cancelled = false
    setInitialLoadDone(false)
    Promise.allSettled([
      donationApi.invoice(trxId),
      getMidtransConfig(),
    ]).then(([invRes, cfgRes]) => {
      if (cancelled) return
      if (invRes.status === 'fulfilled' && invRes.value?.data) {
        setFetchedDonation(invRes.value.data)
      }
      if (cfgRes.status === 'fulfilled' && cfgRes.value) {
        setMidtransConfig(cfgRes.value)
      }
      setInitialLoadDone(true)
    })
    return () => { cancelled = true }
  }, [trxId])

  // Find transaction from API and shared state, preserving midtrans token/redirectUrl from creation
  const donation = useMemo(() => {
    const fromState = donations.find((d) => d.id === trxId) || null
    if (!fetchedDonation) return fromState
    if (!fromState) return fetchedDonation
    return {
      ...fromState,
      ...fetchedDonation,
      midtrans: fetchedDonation.midtrans || fromState.midtrans || null,
    }
  }, [fetchedDonation, donations, trxId])

  // Timer countdown simulation
  useEffect(() => {
    if (!donation || donation.status !== 'Menunggu') return
    const timer = setInterval(() => {
      setTimeLeft((prev) => (prev > 0 ? prev - 1 : 0))
    }, 1000)
    return () => clearInterval(timer)
  }, [donation])

  const formatTimer = (seconds) => {
    const mins = Math.floor(seconds / 60)
    const secs = seconds % 60
    return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`
  }

  // Simulated VA Number based on ID
  const vaNumber = useMemo(() => {
    if (!donation) return '880812345678'
    const cleanId = (donation.id || '').replace(/\D/g, '') || '9901'
    const methodName = donation.method || ''
    if (methodName.includes('BCA')) return `8277 08${cleanId} 9921`
    if (methodName.includes('Mandiri')) return `8950 80${cleanId} 4410`
    if (methodName.includes('BRI')) return `1288 00${cleanId} 7732`
    return `8808 12${cleanId} 5541`
  }, [donation])

  const handleCopyVa = () => {
    navigator.clipboard.writeText(vaNumber.replace(/\s/g, ''))
    setCopiedVa(true)
    setTimeout(() => setCopiedVa(false), 2000)
    onShowToast('Nomor VA Disalin', 'Nomor Virtual Account telah disalin ke papan klip.')
  }

  const handleCopyAmount = () => {
    if (!donation) return
    navigator.clipboard.writeText(String(donation.amount))
    setCopiedAmount(true)
    setTimeout(() => setCopiedAmount(false), 2000)
    onShowToast('Nominal Disalin', `Nominal ${money(donation.amount)} telah disalin.`)
  }

  // Trigger Settlement
  const handleSimulateSettlement = async () => {
    if (!donation) return
    setIsProcessing(true)
    try {
      const updated = await onVerifyDonation(donation.id, 'Terverifikasi', { isPublicSimulate: true })
      if (updated) setFetchedDonation(updated)
      onShowToast('Pembayaran Sukses', 'Alhamdulillah! Pembayaran sedekah telah terverifikasi.')
      navigate(`/nota/${donation.id}`)
    } catch (error) {
      onShowToast('Gagal Memproses', error.message || 'Simulasi pembayaran gagal.')
    } finally {
      setIsProcessing(false)
    }
  }

  const handleSimulateCancel = async () => {
    if (!donation) return
    try {
      const updated = await onVerifyDonation(donation.id, 'Ditolak', { isPublicSimulate: true })
      if (updated) setFetchedDonation(updated)
      onShowToast('Transaksi Dibatalkan', 'Transaksi telah ditandai kedaluwarsa/dibatalkan.')
    } catch (error) {
      onShowToast('Gagal Membatalkan', error.message || 'Pembatalan transaksi gagal.')
    }
  }

  const handleOpenMidtransSnap = useCallback(async ({ isAuto = false } = {}) => {
    if (!donation) return
    setIsOpeningSnap(true)
    try {
      const outcome = await payWithMidtransSnap({
        donationId: donation.id,
        snapToken: donation.midtrans?.token || null,
        redirectUrl: donation.midtrans?.redirectUrl || null,
        clientKey: donation.midtrans?.clientKey || null,
        mode: donation.midtrans?.mode || null,
        onSuccess: async (_result, synced) => {
          if (synced) {
            setFetchedDonation(synced)
            await onDonationSynced?.(synced)
          }
          onShowToast('Pembayaran Terkonfirmasi', 'Alhamdulillah! Pembayaran Midtrans berhasil terverifikasi.')
          navigate(`/nota/${donation.id}`)
        },
        onPending: () => {
          onShowToast('Menunggu Pembayaran', 'Instruksi pembayaran Midtrans aktif. Selesaikan lalu klik Cek Status Midtrans.')
        },
        onError: () => {
          onShowToast('Pembayaran Gagal', 'Terjadi kendala pada proses pembayaran Midtrans.')
        },
        onClose: () => {
          onShowToast('Popup Ditutup', 'Jika Anda sudah membayar, silakan klik "Cek Status Midtrans" atau buka ulang Snap.')
        }
      })

      if (outcome.channel === 'redirect') {
        if (outcome.popupBlocked) {
          onShowToast('Klik Bayar via Midtrans Snap', 'Browser menahan tab baru otomatis. Klik tombol "Bayar via Midtrans Snap" untuk melanjutkan.')
        } else {
          onShowToast('Midtrans Snap Dibuka', 'Silakan selesaikan pembayaran pada halaman Midtrans Sandbox, lalu klik Cek Status Midtrans.')
        }
      }
    } catch (error) {
      if (!isAuto) {
        onShowToast('Gagal Membuka Midtrans', error.message || 'Gagal membuat sesi Midtrans Snap.')
      }
    } finally {
      setIsOpeningSnap(false)
    }
  }, [donation, navigate, onDonationSynced, onShowToast])

  // Langsung munculkan modal Midtrans Snap saat halaman payment dibuka untuk transaksi Menunggu
  useEffect(() => {
    if (skipAutoSnap || !initialLoadDone || !donation || donation.status !== 'Menunggu') return
    if (autoSnapTriggeredRef.current === donation.id) return
    autoSnapTriggeredRef.current = donation.id
    handleOpenMidtransSnap({ isAuto: true })
  }, [skipAutoSnap, initialLoadDone, donation, handleOpenMidtransSnap])

  const handleSyncMidtransStatus = async () => {
    if (!donation) return
    setIsSyncingMidtrans(true)
    try {
      const updated = await syncMidtransPaymentStatus(donation.id)
      if (updated) {
        setFetchedDonation(updated)
        await onDonationSynced?.(updated)
        if (updated.status === 'Terverifikasi') {
          onShowToast('Pembayaran Terkonfirmasi', 'Status Midtrans berhasil disinkronkan (Settlement).')
          navigate(`/nota/${donation.id}`)
          return
        }
        onShowToast('Status Midtrans', `Status saat ini: ${updated.status} (${updated.gatewayStatus}).`)
      }
    } catch (error) {
      onShowToast('Cek Status Midtrans', error.message || 'Transaksi belum diselesaikan di Midtrans.')
    } finally {
      setIsSyncingMidtrans(false)
    }
  }

  if (!donation) {
    return (
      <div className="min-h-screen bg-[#f7faf7] flex items-center justify-center p-4 text-center">
        <div className="max-w-md rounded-3xl border border-slate-200 bg-white p-8 shadow-xl">
          <AlertCircle size={44} className="mx-auto text-amber-500 mb-3" />
          <h2 className="text-lg font-black text-ink">Transaksi Tidak Ditemukan</h2>
          <p className="mt-1 text-xs text-muted">
            ID Transaksi <span className="font-mono font-bold text-slate-800">{trxId}</span> tidak ditemukan pada sistem data lokal.
          </p>
          <div className="mt-6">
            <Link
              to="/donasi"
              className="inline-flex items-center gap-2 rounded-2xl bg-forest px-5 py-2.5 text-xs font-bold text-white shadow-md hover:bg-forest/90"
            >
              <ArrowLeft size={14} />
              <span>Buat Donasi Baru</span>
            </Link>
          </div>
        </div>
      </div>
    )
  }

  const isVerified = donation.status === 'Terverifikasi'
  const isRejected = donation.status === 'Ditolak'
  const channelCode = donation.channel || ''
  const methodLabel = donation.method || 'Midtrans Snap'
  const isMidtransOnly = !channelCode && methodLabel.toLowerCase().includes('midtrans')
  const isQris = !isMidtransOnly && (channelCode === 'qris' || methodLabel.includes('QRIS'))
  const isVa = !isMidtransOnly && (channelCode.includes('va') || methodLabel.includes('Virtual Account'))

  return (
    <div className="min-h-screen bg-[#f7faf7] text-ink antialiased">
      {/* Top Bar */}
      <header className="sticky top-0 z-30 border-b border-emerald-950/5 bg-white/95 px-4 py-3.5 backdrop-blur-md sm:px-8">
        <div className="mx-auto flex max-w-4xl items-center justify-between">
          <Link to="/donasi" className="flex items-center gap-2 text-xs font-bold text-slate-600 hover:text-forest">
            <ArrowLeft size={16} />
            <span>Kembali</span>
          </Link>

          <img
            src="/kitasedekah-logo.png"
            alt="Kitasedekah.id Logo"
            className="h-8 object-contain"
          />

          <span className="font-mono text-xs font-black text-slate-700">
            {donation.id}
          </span>
        </div>
      </header>

      {/* Main Payment Container */}
      <main className="mx-auto max-w-2xl px-4 py-8 sm:px-6 sm:py-10">
        {/* Status Card */}
        <div className="rounded-3xl border border-slate-200/80 bg-white p-6 shadow-soft">
          {/* Header Status Bar */}
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 border-b border-slate-100 pb-5">
            <div>
              <span className="text-[10px] font-bold uppercase tracking-wider text-muted">
                Status Pembayaran
              </span>
              <div className="mt-1 flex items-center gap-2">
                <span
                  className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-extrabold ${
                    isVerified
                      ? 'bg-emerald-100 text-emerald-800'
                      : isRejected
                      ? 'bg-rose-100 text-rose-800'
                      : 'bg-amber-100 text-amber-900 animate-pulse'
                  }`}
                >
                  {isVerified ? (
                    <CheckCircle2 size={14} className="text-forest" />
                  ) : isRejected ? (
                    <XCircle size={14} className="text-rose-600" />
                  ) : (
                    <Clock size={14} className="text-amber-600" />
                  )}
                  {donation.status}
                </span>

                {!isVerified && !isRejected && (
                  <span className="font-mono text-xs font-bold text-amber-800">
                    Batas Bayar: {formatTimer(timeLeft)}
                  </span>
                )}
              </div>
            </div>

            <div className="text-left sm:text-right">
              <span className="text-[10px] font-bold uppercase tracking-wider text-muted">
                Total Tagihan Sedekah
              </span>
              <div className="mt-0.5 flex items-center gap-2 sm:justify-end">
                <span className="text-xl font-black text-forest">
                  {money(donation.amount)}
                </span>
                <button
                  type="button"
                  onClick={handleCopyAmount}
                  title="Salin Nominal"
                  className="rounded-lg border border-slate-200 p-1 text-slate-500 hover:bg-slate-100"
                >
                  {copiedAmount ? <Check size={14} className="text-forest" /> : <Copy size={14} />}
                </button>
              </div>
            </div>
          </div>

          {/* Program & Donor Summary */}
          <div className="my-5 rounded-2xl bg-slate-50 p-4 text-xs space-y-2 border border-slate-100">
            <div className="flex justify-between">
              <span className="text-muted">Program Sedekah:</span>
              <span className="font-bold text-ink text-right">{donation.program}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-muted">Nama Donatur:</span>
              <span className="font-bold text-ink">{donation.donor}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-muted">Metode Pembayaran:</span>
              <span className="font-bold text-forest">{methodLabel === 'Midtrans Snap' ? 'Dipilih di Midtrans Snap' : methodLabel}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-muted">ID Referensi Gateway:</span>
              <span className="font-mono text-[11px] text-slate-600">{donation.gatewayRef}</span>
            </div>
          </div>

          {/* MIDTRANS SNAP LIVE SANDBOX CHECKOUT (PRIMARY) */}
          {!isVerified && !isRejected && (
            <div className="mb-6 rounded-2xl border border-sky-200 bg-sky-50/50 p-5">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-sky-900">
                  <ShieldCheck size={16} className="text-sky-600" />
                  <span className="text-xs font-black uppercase tracking-wider">
                    Midtrans Snap Payment Gateway
                  </span>
                </div>
                <span className="rounded-full bg-sky-100 px-2.5 py-0.5 text-[10px] font-bold text-sky-800">
                  {midtransConfig?.mode === 'production' ? 'Production Live' : 'Sandbox Live API'}
                  {midtransConfig && isClientKeyCompatibleWithMode(midtransConfig.clientKey, midtransConfig.mode)
                    ? ' · Snap Popup'
                    : ' · Redirect Checkout'}
                </span>
              </div>
              <p className="mt-1 text-xs text-slate-600 leading-relaxed">
                Pilih metode pembayaran (QRIS, Virtual Account Bank, GoPay/ShopeePay) langsung di dalam modal Midtrans Snap, kemudian klik Cek Status Midtrans bila belum otomatis teralihkan.
              </p>
              <div className="mt-4 flex flex-col sm:flex-row gap-2.5">
                <button
                  type="button"
                  disabled={isOpeningSnap}
                  onClick={() => handleOpenMidtransSnap({ isAuto: false })}
                  className="flex-1 flex items-center justify-center gap-2 rounded-xl bg-sky-600 py-3 text-xs font-black text-white shadow-sm hover:bg-sky-700 transition disabled:opacity-50"
                >
                  <ExternalLink size={15} />
                  <span>{isOpeningSnap ? 'Membuka Modal Snap Midtrans...' : 'Buka Pembayaran Midtrans Snap'}</span>
                </button>
                <button
                  type="button"
                  disabled={isSyncingMidtrans}
                  onClick={handleSyncMidtransStatus}
                  className="rounded-xl border border-sky-300 bg-white px-4 py-3 text-xs font-bold text-sky-800 hover:bg-sky-50 transition disabled:opacity-50"
                >
                  {isSyncingMidtrans ? 'Mengecek...' : 'Cek Status Midtrans'}
                </button>
              </div>
            </div>
          )}

          {/* Conditional Status / Fallback Details */}
          {isVerified ? (
            <div className="rounded-2xl border border-emerald-200 bg-emerald-50/50 p-6 text-center">
              <div className="mx-auto mb-2 grid h-12 w-12 place-items-center rounded-2xl bg-forest text-white shadow-md">
                <CheckCircle2 size={26} />
              </div>
              <h3 className="text-base font-black text-ink">Pembayaran Berhasil Diverifikasi!</h3>
              <p className="mt-1 text-xs text-muted max-w-sm mx-auto">
                Terima kasih atas sedekah terbaik Anda. Dana donasi telah masuk ke program terkait.
              </p>
              <div className="mt-5">
                <Link
                  to={`/nota/${donation.id}`}
                  className="inline-flex items-center gap-2 rounded-2xl bg-forest px-6 py-3 text-xs font-extrabold text-white shadow-lg shadow-emerald-900/15 hover:bg-forest/90"
                >
                  <FileText size={15} />
                  <span>Buka Nota Sedekah Digital</span>
                </Link>
              </div>
            </div>
          ) : isRejected ? (
            <div className="rounded-2xl border border-rose-200 bg-rose-50/50 p-6 text-center">
              <div className="mx-auto mb-2 grid h-12 w-12 place-items-center rounded-2xl bg-rose-500 text-white shadow-md">
                <XCircle size={26} />
              </div>
              <h3 className="text-base font-black text-ink">Transaksi Dibatalkan / Kedaluwarsa</h3>
              <p className="mt-1 text-xs text-muted max-w-sm mx-auto">
                Waktu pembayaran telah habis atau transaksi dibatalkan oleh sistem.
              </p>
              <div className="mt-5">
                <Link
                  to="/donasi"
                  className="inline-flex items-center gap-2 rounded-2xl bg-slate-800 px-6 py-3 text-xs font-extrabold text-white hover:bg-slate-900"
                >
                  <ArrowLeft size={14} />
                  <span>Ulangi Donasi</span>
                </Link>
              </div>
            </div>
          ) : isMidtransOnly ? (
            null
          ) : isQris ? (
            /* QRIS VIEW */
            <div className="space-y-4">
              <div className="rounded-2xl border-2 border-dashed border-emerald-200 bg-emerald-50/30 p-6 text-center">
                <p className="text-xs font-bold text-slate-800">Scan QRIS Dinamis Kitasedekah</p>
                <p className="mt-0.5 text-[11px] text-muted">
                  Buka aplikasi BCA Mobile, GoPay, OVO, Dana, ShopeePay, atau Livin Mandiri
                </p>

                {/* Simulated QR Code Canvas Frame */}
                <div className="mx-auto my-4 max-w-[220px] rounded-2xl bg-white p-4 shadow-md border border-slate-200">
                  <div className="relative aspect-square w-full rounded-xl bg-slate-900 p-2 flex flex-col items-center justify-between">
                    {/* Simulated QR pattern representation */}
                    <div className="flex w-full justify-between">
                      <div className="h-9 w-9 rounded-md border-4 border-white bg-slate-900" />
                      <div className="h-9 w-9 rounded-md border-4 border-white bg-slate-900" />
                    </div>
                    <div className="my-auto text-center">
                      <QrCode size={56} className="text-white mx-auto opacity-90" />
                      <span className="text-[9px] font-black uppercase tracking-widest text-emerald-400">
                        QRIS RESMI
                      </span>
                    </div>
                    <div className="flex w-full justify-between">
                      <div className="h-9 w-9 rounded-md border-4 border-white bg-slate-900" />
                      <div className="h-3 w-3 bg-emerald-400 rounded-full" />
                    </div>
                  </div>
                  <p className="mt-2 text-[10px] font-bold text-slate-600">NMID: ID1020268892109</p>
                </div>

                <p className="text-xs font-extrabold text-forest">
                  Nominal Pas: {money(donation.amount)}
                </p>
              </div>
            </div>
          ) : isVa ? (
            /* VIRTUAL ACCOUNT VIEW */
            <div className="space-y-4">
              <div className="rounded-2xl border border-slate-200 bg-gradient-to-r from-emerald-50/60 to-white p-5">
                <span className="text-[11px] font-bold uppercase tracking-wider text-muted">
                  Nomor Virtual Account ({donation.method})
                </span>
                <div className="mt-2 flex items-center justify-between rounded-2xl bg-white p-3.5 border border-emerald-200 shadow-xs">
                  <span className="font-mono text-lg sm:text-2xl font-black text-slate-900 tracking-wider">
                    {vaNumber}
                  </span>
                  <button
                    type="button"
                    onClick={handleCopyVa}
                    className="flex items-center gap-1.5 rounded-xl bg-forest px-3.5 py-2 text-xs font-bold text-white shadow-sm hover:bg-forest/90"
                  >
                    {copiedVa ? <Check size={14} /> : <Copy size={14} />}
                    <span>{copiedVa ? 'Tersalin' : 'Salin'}</span>
                  </button>
                </div>
                <p className="mt-2 text-[11px] text-muted">
                  Nama Akun VA: <span className="font-bold text-slate-800">Kitasedekah - {donation.donor}</span>
                </p>
              </div>

              {/* Collapsible Payment Guides */}
              <div className="space-y-2 text-xs">
                <div className="rounded-2xl border border-slate-200 overflow-hidden">
                  <button
                    type="button"
                    onClick={() => setOpenGuide(openGuide === 'mbanking' ? '' : 'mbanking')}
                    className="flex w-full items-center justify-between bg-slate-50 p-3.5 font-bold text-slate-800 text-left"
                  >
                    <span>Petunjuk Transfer via Mobile Banking (M-Banking)</span>
                    {openGuide === 'mbanking' ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
                  </button>
                  {openGuide === 'mbanking' && (
                    <ol className="list-decimal space-y-1.5 p-4 pl-8 text-slate-600 bg-white">
                      <li>Buka aplikasi Mobile Banking pilihan Anda lalu lakukan login.</li>
                      <li>Pilih menu <strong>Transfer</strong> &gt; <strong>Virtual Account</strong>.</li>
                      <li>Masukkan Nomor Virtual Account: <strong className="font-mono text-ink">{vaNumber.replace(/\s/g, '')}</strong>.</li>
                      <li>Periksa nama penerima dan nominal tagihan (<strong className="text-forest">{money(donation.amount)}</strong>).</li>
                      <li>Konfirmasi transaksi dan masukkan PIN transaksi Anda. Selesai.</li>
                    </ol>
                  )}
                </div>

                <div className="rounded-2xl border border-slate-200 overflow-hidden">
                  <button
                    type="button"
                    onClick={() => setOpenGuide(openGuide === 'atm' ? '' : 'atm')}
                    className="flex w-full items-center justify-between bg-slate-50 p-3.5 font-bold text-slate-800 text-left"
                  >
                    <span>Petunjuk Transfer via Mesin ATM</span>
                    {openGuide === 'atm' ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
                  </button>
                  {openGuide === 'atm' && (
                    <ol className="list-decimal space-y-1.5 p-4 pl-8 text-slate-600 bg-white">
                      <li>Masukkan Kartu ATM dan PIN Anda di mesin ATM.</li>
                      <li>Pilih menu <strong>Transaksi Lainnya</strong> &gt; <strong>Pembayaran</strong> &gt; <strong>Virtual Account</strong>.</li>
                      <li>Ketikkan Nomor Virtual Account <strong>{vaNumber.replace(/\s/g, '')}</strong> lalu tekan Benar.</li>
                      <li>Pastikan nominal sedekah sesuai, lalu selesaikan pembayaran.</li>
                    </ol>
                  )}
                </div>
              </div>
            </div>
          ) : (
            /* E-WALLET DIRECT */
            <div className="rounded-2xl border border-slate-200 p-5 text-center">
              <CreditCard size={32} className="mx-auto text-forest mb-2" />
              <p className="text-xs font-bold text-ink">Aplikasi E-Wallet Siap Memproses</p>
              <p className="mt-1 text-[11px] text-muted">
                Silakan buka aplikasi {donation.method} pada ponsel Anda untuk menyelesaikan otorisasi pembayaran.
              </p>
            </div>
          )}

          {/* SIMULATED PAYMENT GATEWAY WEBHOOK (CORE FEATURE) */}
          {!isVerified && !isRejected && (
            <div className="mt-8 rounded-2xl border-2 border-emerald-300 bg-gradient-to-r from-emerald-50 via-mint/40 to-white p-5 shadow-sm">
              <div className="flex items-center gap-2 text-forest">
                <Zap size={16} className="fill-forest" />
                <span className="text-xs font-black uppercase tracking-wider">
                  Payment Gateway Sandbox Simulator
                </span>
              </div>
              <p className="mt-1 text-xs text-slate-600 leading-relaxed">
                Uji alur otomatisasi donatur: klik tombol di bawah untuk menyimulasikan webhook settlement resmi dari Midtrans/Xendit secara real-time.
              </p>

              <div className="mt-4 flex flex-col sm:flex-row gap-2.5">
                <button
                  type="button"
                  disabled={isProcessing}
                  onClick={handleSimulateSettlement}
                  className="flex-1 flex items-center justify-center gap-2 rounded-xl bg-forest py-3 text-xs font-black text-white shadow-md shadow-emerald-900/15 hover:bg-forest/90 transition disabled:opacity-50"
                >
                  <CheckCircle2 size={15} />
                  <span>{isProcessing ? 'Memproses Webhook...' : 'Simulasikan Pembayaran Berhasil'}</span>
                </button>

                <button
                  type="button"
                  onClick={handleSimulateCancel}
                  className="rounded-xl border border-rose-200 bg-white px-4 py-3 text-xs font-bold text-rose-600 hover:bg-rose-50"
                >
                  Batalkan Transaksi
                </button>
              </div>
            </div>
          )}
        </div>
      </main>
    </div>
  )
}
