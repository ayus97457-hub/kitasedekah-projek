import React, { useRef, useState, useMemo, useEffect } from 'react'
import { useParams, Link } from 'react-router-dom'
import {
  FileText, Download, Share2, Copy, Check, ArrowLeft,
  CheckCircle2, Heart, ShieldCheck, ExternalLink, Printer,
  Sparkles, Calendar, User, Phone, Landmark, MessageSquare
} from 'lucide-react'
import html2canvas from 'html2canvas'
import { rupiah } from '../../data'
import { donationApi } from '../../services/api'

const money = (n) => rupiah(n).replace(',00', '')

export default function InvoicePage({
  donations = [],
  onShowToast
}) {
  const { trxId } = useParams()
  const invoiceRef = useRef(null)
  const [isDownloading, setIsDownloading] = useState(false)
  const [copiedLink, setCopiedLink] = useState(false)
  const [fetchedInvoice, setFetchedInvoice] = useState(null)

  useEffect(() => {
    let cancelled = false
    donationApi.invoice(trxId)
      .then((res) => {
        if (!cancelled && res.data) {
          setFetchedInvoice(res.data)
        }
      })
      .catch(() => {})
    return () => { cancelled = true }
  }, [trxId])

  // Find transaction
  const donation = useMemo(() => {
    return fetchedInvoice || donations.find((d) => d.id === trxId) || null
  }, [fetchedInvoice, donations, trxId])

  // Download Invoice as PNG using html2canvas
  const handleDownloadPng = async () => {
    if (!invoiceRef.current) return
    setIsDownloading(true)
    onShowToast('Menyiapkan Gambar', 'Sedang memproses nota sedekah beresolusi tinggi...')

    try {
      const canvas = await html2canvas(invoiceRef.current, {
        scale: 2.5,
        useCORS: true,
        backgroundColor: '#ffffff'
      })

      const dataUrl = canvas.toDataURL('image/png')
      const link = document.createElement('a')
      link.download = `nota-sedekah-${donation ? donation.id : 'kitasedekah'}.png`
      link.href = dataUrl
      link.click()

      onShowToast('Berhasil Diunduh', 'Nota tanda terima sedekah tersimpan sebagai gambar PNG.')
    } catch (err) {
      console.error('Failed to download invoice image:', err)
      onShowToast('Gagal Mengunduh', 'Terjadi kesalahan saat memproses gambar nota.')
    } finally {
      setIsDownloading(false)
    }
  }

  // Copy Link
  const handleCopyLink = () => {
    navigator.clipboard.writeText(window.location.href)
    setCopiedLink(true)
    setTimeout(() => setCopiedLink(false), 2000)
    onShowToast('Tautan Disalin', 'Link nota digital berhasil disalin ke papan klip.')
  }

  // Share via WhatsApp
  const handleShareWa = () => {
    if (!donation) return
    const text = encodeURIComponent(
      `Alhamdulillah, saya telah menyalurkan sedekah untuk program "${donation.program}" melalui Kitasedekah.id.\n\nLihat bukti tanda terima resmi di sini:\n${window.location.href}\n\nMari tebarkan lebih banyak kebaikan bersama Kitasedekah!`
    )
    window.open(`https://wa.me/?text=${text}`, '_blank')
  }

  if (!donation) {
    return (
      <div className="min-h-screen bg-[#f7faf7] flex items-center justify-center p-4 text-center">
        <div className="max-w-md rounded-3xl border border-slate-200 bg-white p-8 shadow-xl">
          <FileText size={44} className="mx-auto text-slate-400 mb-3" />
          <h2 className="text-lg font-black text-ink">Nota Tidak Ditemukan</h2>
          <p className="mt-1 text-xs text-muted">
            ID Transaksi <span className="font-mono font-bold text-slate-800">{trxId}</span> tidak ditemukan pada sistem data lokal.
          </p>
          <div className="mt-6">
            <Link
              to="/"
              className="inline-flex items-center gap-2 rounded-2xl bg-forest px-5 py-2.5 text-xs font-bold text-white shadow-md hover:bg-forest/90"
            >
              <ArrowLeft size={14} />
              <span>Kembali ke Beranda</span>
            </Link>
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-[#f7faf7] text-ink antialiased">
      {/* Top Header */}
      <header className="sticky top-0 z-30 border-b border-emerald-950/5 bg-white/95 px-4 py-3.5 backdrop-blur-md sm:px-8">
        <div className="mx-auto flex max-w-4xl items-center justify-between">
          <Link to="/" className="flex items-center gap-2 text-xs font-bold text-slate-600 hover:text-forest">
            <ArrowLeft size={16} />
            <span>Beranda</span>
          </Link>

          <Link to="/">
            <img
              src="/kitasedekah-logo.png"
              alt="Kitasedekah.id Logo"
              className="h-8 object-contain"
            />
          </Link>

          <Link
            to="/donasi"
            className="inline-flex items-center gap-1.5 rounded-xl bg-forest px-3.5 py-1.5 text-xs font-bold text-white shadow-xs hover:bg-forest/90"
          >
            <Heart size={13} className="fill-white" />
            <span className="hidden sm:inline">Sedekah Lagi</span>
          </Link>
        </div>
      </header>

      {/* Main Content */}
      <main className="mx-auto max-w-2xl px-4 py-8 sm:px-6 sm:py-10">
        {/* Action Buttons Toolbar */}
        <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
          <div>
            <span className="text-[10px] font-bold uppercase tracking-widest text-forest">
              Bukti Transaksi Resmi
            </span>
            <h1 className="text-xl font-black text-ink">Nota Terima Sedekah Digital</h1>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={isDownloading}
              onClick={handleDownloadPng}
              className="inline-flex items-center gap-1.5 rounded-2xl bg-forest px-4 py-2.5 text-xs font-bold text-white shadow-md shadow-emerald-900/15 hover:bg-forest/90 transition disabled:opacity-50"
            >
              <Download size={14} />
              <span>{isDownloading ? 'Menyimpan...' : 'Unduh Gambar (.PNG)'}</span>
            </button>

            <button
              type="button"
              onClick={handleShareWa}
              className="inline-flex items-center gap-1.5 rounded-2xl border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs font-bold text-forest hover:bg-emerald-100 transition"
            >
              <Share2 size={14} />
              <span>WhatsApp</span>
            </button>

            <button
              type="button"
              onClick={handleCopyLink}
              title="Salin Link Nota"
              className="rounded-2xl border border-slate-200 bg-white p-2.5 text-slate-600 hover:bg-slate-50 transition"
            >
              {copiedLink ? <Check size={16} className="text-forest" /> : <Copy size={16} />}
            </button>
          </div>
        </div>

        {/* WhatsApp Notification Card for Donors */}
        <div className="mt-6 rounded-3xl border border-emerald-200/80 bg-white p-5 sm:p-6 shadow-soft">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-start gap-3.5">
              <div className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-[#25D366]/15 text-[#128c7e]">
                <MessageSquare size={22} className="fill-[#128c7e]" />
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <h3 className="text-sm font-extrabold text-ink">Notifikasi Tanda Terima WhatsApp Resmi</h3>
                  <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-bold text-emerald-800">
                    Otomatis
                  </span>
                </div>
                <p className="mt-0.5 text-xs text-muted max-w-lg leading-relaxed">
                  Bukti sah tanda terima sedekah digital dan ucapan doa keberkahan dari santri tahfidz Ponpes Motivator Qur'an Ciampea siap diteruskan langsung ke nomor WhatsApp Anda atau dibagikan ke kerabat.
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={handleShareWa}
                className="inline-flex items-center gap-2 rounded-2xl bg-[#075e54] px-4 py-2.5 text-xs font-bold text-white shadow-md hover:bg-[#128c7e] transition"
              >
                <Share2 size={14} />
                <span>Buka / Teruskan ke WhatsApp</span>
              </button>
            </div>
          </div>
        </div>

        {/* ── THE PRINTABLE / EXPORTABLE INVOICE CARD ── */}
        <div
          ref={invoiceRef}
          className="relative overflow-hidden rounded-3xl border border-emerald-900/10 bg-white p-6 sm:p-10 shadow-xl"
        >
          {/* Top Decorative Header */}
          <div className="flex items-start justify-between border-b-2 border-emerald-100/80 pb-6">
            <div>
              <img
                src="/kitasedekah-logo.png"
                alt="Kitasedekah.id"
                className="h-10 object-contain"
              />
              <p className="mt-2 text-[10px] font-bold uppercase tracking-widest text-slate-400">
                Sistem Informasi Manajemen Platform Sedekah
              </p>
            </div>

            <div className="text-right">
              <span className="inline-block rounded-full bg-emerald-50 px-3 py-1 font-mono text-xs font-black text-forest border border-emerald-200">
                {donation.id}
              </span>
              <p className="mt-1 text-[11px] text-muted">
                Tanggal: <span className="font-semibold text-slate-700">{donation.date}</span>
              </p>
            </div>
          </div>

          {/* Verification Watermark Badge */}
          <div className="my-6 flex items-center justify-between rounded-2xl border border-emerald-200 bg-gradient-to-r from-emerald-50/80 via-mint/30 to-white p-4">
            <div className="flex items-center gap-3">
              <div className="grid h-10 w-10 place-items-center rounded-xl bg-forest text-white shadow-sm">
                <CheckCircle2 size={22} />
              </div>
              <div>
                <p className="text-[10px] font-bold uppercase tracking-wider text-muted">
                  Status Pembayaran
                </p>
                <p className="text-sm font-black text-forest">
                  {donation.status === 'Terverifikasi' ? 'LUNAS / TERVERIFIKASI RESMI' : donation.status}
                </p>
              </div>
            </div>

            <div className="text-right hidden sm:block">
              <span className="text-[10px] text-muted font-mono">{donation.gatewayRef}</span>
              <p className="text-[11px] font-bold text-slate-700">Payment Gateway Sandbox</p>
            </div>
          </div>

          {/* Rincian Transaksi */}
          <div className="space-y-4 text-xs">
            <h3 className="font-extrabold text-slate-900 uppercase tracking-wider text-[11px]">
              Rincian Penerimaan Sedekah
            </h3>

            <div className="rounded-2xl border border-slate-100 bg-slate-50/60 p-4 divide-y divide-slate-100">
              <div className="flex justify-between py-2">
                <span className="text-muted">Nama Donatur:</span>
                <span className="font-bold text-slate-900">{donation.donor}</span>
              </div>
              {donation.contact && (
                <div className="flex justify-between py-2">
                  <span className="text-muted">Kontak Donatur:</span>
                  <span className="font-mono text-slate-700">{donation.contact}</span>
                </div>
              )}
              <div className="flex justify-between py-2">
                <span className="text-muted">Program Sedekah Dituju:</span>
                <span className="font-bold text-forest text-right max-w-[280px]">
                  {donation.program}
                </span>
              </div>
              <div className="flex justify-between py-2">
                <span className="text-muted">Metode Pembayaran:</span>
                <span className="font-bold text-slate-800">{donation.method}</span>
              </div>
              <div className="flex justify-between py-2">
                <span className="text-muted">Biaya Layanan:</span>
                <span className="font-semibold text-emerald-600">Rp 0 (Bebas Biaya)</span>
              </div>
              <div className="flex justify-between items-center pt-3 text-sm">
                <span className="font-extrabold text-slate-900">Total Sedekah Disalurkan:</span>
                <span className="text-xl font-black text-forest">{money(donation.amount)}</span>
              </div>
            </div>

            {donation.notes && (
              <div className="rounded-2xl border border-emerald-100 bg-emerald-50/30 p-3.5">
                <span className="text-[10px] font-bold uppercase tracking-wider text-muted">
                  Doa &amp; Pesan Kebaikan Donatur:
                </span>
                <p className="mt-1 text-slate-700 italic">"{donation.notes}"</p>
              </div>
            )}

            {/* Doa dari Yayasan */}
            <div className="rounded-2xl border border-slate-100 bg-white p-4 text-center">
              <p className="text-xs font-semibold text-slate-700 leading-relaxed">
                "Jazakumullahu khairan katsiran. Semoga Allah SWT menerima amal sedekah ini, melipatgandakan pahala kebaikan, serta melimpahkan keberkahan rezeki bagi Anda dan keluarga. Aamiin."
              </p>
            </div>
          </div>

          {/* Footer Signature Bar */}
          <div className="mt-8 border-t border-slate-100 pt-6 flex flex-col sm:flex-row items-center justify-between gap-4 text-[10px] text-muted">
            <div>
              <p className="font-bold text-slate-700">Komunitas KitaSedekah.id — Ponpes Motivator Qur'an Ciampea</p>
              <p>Bukti tanda terima ini sah dan dicatat secara digital di bawah naungan Yayasan Pondok Pesantren Motivator Qur'an.</p>
            </div>

            <div className="flex items-center gap-2 rounded-xl bg-slate-50 px-3 py-1.5 border border-slate-200">
              <ShieldCheck size={14} className="text-forest" />
              <span className="font-mono font-bold text-slate-800">DIGITALLY VERIFIED</span>
            </div>
          </div>
        </div>

        {/* WhatsApp Notification Card for Donors */}
        <div className="mt-6 rounded-3xl border border-emerald-200/80 bg-white p-5 sm:p-6 shadow-soft">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-start gap-3.5">
              <div className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-[#25D366]/15 text-[#128c7e]">
                <MessageSquare size={22} className="fill-[#128c7e]" />
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <h3 className="text-sm font-extrabold text-ink">Notifikasi Tanda Terima WhatsApp Resmi</h3>
                  <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-bold text-emerald-800">
                    Otomatis
                  </span>
                </div>
                <p className="mt-0.5 text-xs text-muted max-w-lg leading-relaxed">
                  Bukti sah tanda terima sedekah digital dan ucapan doa keberkahan dari santri tahfidz Ponpes Motivator Qur'an Ciampea siap diteruskan langsung ke nomor WhatsApp Anda atau dibagikan ke kerabat.
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={handleShareWa}
                className="inline-flex items-center gap-2 rounded-2xl bg-[#075e54] px-4 py-2.5 text-xs font-bold text-white shadow-md hover:bg-[#128c7e] transition"
              >
                <Share2 size={14} />
                <span>Buka / Teruskan ke WhatsApp</span>
              </button>
            </div>
          </div>
        </div>

        {/* Back and Navigation Actions */}
        <div className="mt-8 flex flex-col sm:flex-row items-center justify-center gap-3">
          <Link
            to="/donasi"
            className="w-full sm:w-auto inline-flex items-center justify-center gap-2 rounded-2xl bg-forest px-6 py-3 text-xs font-extrabold text-white shadow-lg shadow-emerald-900/15 hover:bg-forest/90"
          >
            <Heart size={14} className="fill-white" />
            <span>Sedekah untuk Program Lain</span>
          </Link>
          <Link
            to="/"
            className="w-full sm:w-auto inline-flex items-center justify-center gap-2 rounded-2xl border border-slate-200 bg-white px-6 py-3 text-xs font-bold text-slate-700 hover:bg-slate-50"
          >
            <ArrowLeft size={14} />
            <span>Kembali ke Beranda Utama</span>
          </Link>
        </div>
      </main>
    </div>
  )
}
