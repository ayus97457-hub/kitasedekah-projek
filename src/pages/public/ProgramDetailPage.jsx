import React, { useState, useMemo, useEffect } from 'react'
import { useParams, Link, useNavigate } from 'react-router-dom'
import {
  Heart, ShieldCheck, Share2, Copy, Check, Users, Clock,
  Calendar, MapPin, ChevronRight, ArrowLeft, CheckCircle2,
  FileText, Sparkles, MessageCircle, AlertCircle, ArrowUpRight
} from 'lucide-react'
import { rupiah } from '../../data'
import { publicApi } from '../../services/api'

const money = (n) => rupiah(n).replace(',00', '')

export default function ProgramDetailPage({
  programs,
  donations,
  distributions,
  onShowToast
}) {
  const { programId } = useParams()
  const navigate = useNavigate()
  const [activeTab, setActiveTab] = useState('story') // 'story' | 'updates' | 'donors'
  const [copied, setCopied] = useState(false)
  const [detailData, setDetailData] = useState(null)

  useEffect(() => {
    let cancelled = false
    publicApi.programDetail(programId)
      .then((res) => {
        if (!cancelled && res.data) {
          setDetailData(res.data)
        }
      })
      .catch(() => {})
    return () => { cancelled = true }
  }, [programId])

  // Find program
  const program = useMemo(() => {
    return detailData || programs.find((p) => p.id === programId) || null
  }, [detailData, programs, programId])

  // Distributions related to this program
  const programDistributions = useMemo(() => {
    if (detailData?.distributions) return detailData.distributions
    if (!program) return []
    return distributions.filter((d) => d.program.toLowerCase() === program.title.toLowerCase())
  }, [detailData, distributions, program])

  // Donations related to this program (verified only)
  const programDonations = useMemo(() => {
    if (detailData?.donations) return detailData.donations
    if (!program) return []
    return donations.filter(
      (d) => d.program.toLowerCase() === program.title.toLowerCase() && d.status === 'Terverifikasi'
    )
  }, [detailData, donations, program])

  // Other programs for recommendation
  const otherPrograms = useMemo(() => {
    if (!program) return []
    return programs.filter((p) => p.id !== program.id).slice(0, 3)
  }, [programs, program])

  if (!program) {
    return (
      <div className="min-h-screen bg-[#f7faf7] flex items-center justify-center p-4">
        <div className="max-w-md w-full rounded-3xl bg-white p-8 text-center border border-slate-200/80 shadow-soft">
          <div className="mx-auto grid h-16 w-16 place-items-center rounded-2xl bg-amber-50 text-amber-600 mb-4">
            <AlertCircle size={32} />
          </div>
          <h2 className="text-xl font-black text-ink">Program Tidak Ditemukan</h2>
          <p className="mt-2 text-xs text-muted leading-relaxed">
            Program donasi dengan ID <span className="font-mono text-slate-800 font-bold">{programId}</span> tidak tersedia atau telah selesai.
          </p>
          <Link
            to="/"
            className="mt-6 inline-flex items-center justify-center gap-2 rounded-xl bg-forest px-6 py-2.5 text-xs font-bold text-white shadow-md hover:bg-forest/90 transition"
          >
            <ArrowLeft size={14} /> Kembali ke Beranda
          </Link>
        </div>
      </div>
    )
  }

  const pct = Math.min(Math.round(((program.collected || 0) / (program.target || 1)) * 100), 100)

  // Share handlers
  const handleCopyLink = () => {
    navigator.clipboard.writeText(window.location.href)
    setCopied(true)
    onShowToast?.('Tautan Disalin', 'Tautan program donasi berhasil disalin ke clipboard.')
    setTimeout(() => setCopied(false), 2500)
  }

  const handleShareWhatsApp = () => {
    const text = `Mari ikut berinfaq untuk program: "${program.title}" melalui Yayasan Kitasedekah.id. Salurkan kebaikan Anda di sini: ${window.location.href}`
    window.open(`https://api.whatsapp.com/send?text=${encodeURIComponent(text)}`, '_blank')
  }

  return (
    <div className="min-h-screen bg-[#f7faf7] text-ink antialiased">
      {/* Top Navbar */}
      <header className="sticky top-0 z-30 border-b border-slate-200/70 bg-white/95 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6">
          <Link to="/" className="flex items-center gap-2">
            <img
              src="/kitasedekah-logo.png"
              alt="Kitasedekah.id Logo"
              className="h-8 max-w-[170px] object-contain"
            />
          </Link>

          <div className="flex items-center gap-3">
            <Link
              to="/"
              className="hidden sm:inline-flex items-center gap-1.5 text-xs font-bold text-slate-600 hover:text-forest transition"
            >
              <ArrowLeft size={14} /> Beranda
            </Link>
            <Link
              to={`/donasi?programId=${program.id}`}
              className="inline-flex items-center gap-1.5 rounded-xl bg-forest px-4 py-2 text-xs font-bold text-white shadow-md shadow-emerald-900/15 hover:bg-forest/90 transition"
            >
              <Heart size={14} className="fill-white" /> Donasi Sekarang
            </Link>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
        {/* Breadcrumb */}
        <nav className="mb-6 flex items-center gap-2 text-xs text-muted flex-wrap">
          <Link to="/" className="hover:text-forest transition">Beranda</Link>
          <ChevronRight size={12} />
          <Link to="/#program" className="hover:text-forest transition">Program Donasi</Link>
          <ChevronRight size={12} />
          <span className="font-semibold text-slate-700">{program.category}</span>
          <ChevronRight size={12} />
          <span className="text-slate-400 truncate max-w-[200px] sm:max-w-none">{program.title}</span>
        </nav>

        {/* 2-Column Layout */}
        <div className="grid gap-8 lg:grid-cols-12">
          {/* LEFT COLUMN: Story, Updates, Donors (8 Cols) */}
          <div className="space-y-6 lg:col-span-8">
            {/* Hero Image & Badges */}
            <div className="relative overflow-hidden rounded-3xl border border-slate-200/80 bg-white shadow-soft">
              <div className="relative h-64 sm:h-96 w-full overflow-hidden bg-slate-100">
                <img
                  src={program.image}
                  alt={program.title}
                  className="h-full w-full object-cover"
                />
                <div className="absolute left-4 top-4 flex gap-2">
                  <span className="rounded-full bg-slate-900/80 px-3.5 py-1 text-xs font-bold text-white backdrop-blur-sm shadow-sm">
                    {program.category}
                  </span>
                </div>
                <div className="absolute right-4 top-4">
                  <span
                    className={`rounded-full px-3.5 py-1 text-xs font-bold shadow-md ${
                      program.status === 'Aktif'
                        ? 'bg-emerald-500 text-white'
                        : program.status === 'Tercapai'
                        ? 'bg-sky-500 text-white'
                        : 'bg-slate-700 text-white'
                    }`}
                  >
                    {program.status}
                  </span>
                </div>
              </div>

              {/* Title & Metadata inside Card */}
              <div className="p-6 sm:p-8">
                <h1 className="text-2xl sm:text-3xl font-black tracking-tight text-ink leading-tight">
                  {program.title}
                </h1>

                {/* Organizer Info */}
                <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-y border-slate-100 py-3.5">
                  <div className="flex items-center gap-3">
                    <div className="grid h-10 w-10 place-items-center rounded-xl bg-emerald-50 text-forest border border-emerald-100 font-extrabold text-sm">
                      KS
                    </div>
                    <div>
                      <div className="flex items-center gap-1.5">
                        <span className="font-extrabold text-xs text-ink">Yayasan Kitasedekah.id</span>
                        <ShieldCheck size={14} className="text-forest fill-emerald-100" />
                      </div>
                      <p className="text-[11px] text-muted">Akun Pengelola Resmi Terverifikasi · Kota Bogor</p>
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={handleCopyLink}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:border-forest hover:text-forest transition"
                    >
                      {copied ? <Check size={13} className="text-forest" /> : <Copy size={13} />}
                      <span>{copied ? 'Tersalin' : 'Salin Link'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={handleShareWhatsApp}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-500 px-3 py-1.5 text-xs font-bold text-white hover:bg-emerald-600 transition shadow-xs"
                    >
                      <Share2 size={13} />
                      <span>WhatsApp</span>
                    </button>
                  </div>
                </div>
              </div>
            </div>

            {/* Content Tabs Nav */}
            <div className="flex items-center gap-2 rounded-2xl bg-white p-1.5 border border-slate-200/80 shadow-soft">
              <button
                type="button"
                onClick={() => setActiveTab('story')}
                className={`flex-1 rounded-xl py-2.5 text-center text-xs font-bold transition flex items-center justify-center gap-1.5 ${
                  activeTab === 'story'
                    ? 'bg-forest text-white shadow-xs'
                    : 'text-slate-600 hover:text-ink hover:bg-slate-50'
                }`}
              >
                <FileText size={14} />
                <span>Cerita &amp; Rincian</span>
              </button>

              <button
                type="button"
                onClick={() => setActiveTab('updates')}
                className={`flex-1 rounded-xl py-2.5 text-center text-xs font-bold transition flex items-center justify-center gap-1.5 ${
                  activeTab === 'updates'
                    ? 'bg-forest text-white shadow-xs'
                    : 'text-slate-600 hover:text-ink hover:bg-slate-50'
                }`}
              >
                <Sparkles size={14} />
                <span>Kabar Penyaluran ({programDistributions.length})</span>
              </button>

              <button
                type="button"
                onClick={() => setActiveTab('donors')}
                className={`flex-1 rounded-xl py-2.5 text-center text-xs font-bold transition flex items-center justify-center gap-1.5 ${
                  activeTab === 'donors'
                    ? 'bg-forest text-white shadow-xs'
                    : 'text-slate-600 hover:text-ink hover:bg-slate-50'
                }`}
              >
                <Users size={14} />
                <span>Doa &amp; Donatur ({programDonations.length})</span>
              </button>
            </div>

            {/* TAB CONTENT: STORY */}
            {activeTab === 'story' && (
              <div className="rounded-3xl border border-slate-200/80 bg-white p-6 sm:p-8 shadow-soft space-y-6">
                <div>
                  <h3 className="text-base font-extrabold text-ink mb-3">Latar Belakang &amp; Deskripsi Kampanye</h3>
                  <p className="text-xs sm:text-sm text-slate-700 leading-relaxed whitespace-pre-line">
                    {program.description}
                  </p>
                  <p className="mt-3 text-xs sm:text-sm text-slate-700 leading-relaxed">
                    Setiap bantuan sedekah yang Anda tunaikan akan langsung dikonversi menjadi bantuan riil dan disalurkan langsung oleh tim relawan lapangan Yayasan Kitasedekah.id kepada penerima manfaat yang berhak (mustahik) dengan dokumentasi lengkap dan transparan.
                  </p>
                </div>

                {/* Target Penerima Manfaat */}
                <div className="rounded-2xl border border-emerald-100 bg-emerald-50/50 p-4 space-y-2">
                  <h4 className="text-xs font-bold uppercase tracking-wider text-forest flex items-center gap-1.5">
                    <Users size={14} /> Sasaran Penerima Manfaat
                  </h4>
                  <p className="text-xs text-slate-700 leading-relaxed">
                    Program <strong>{program.title}</strong> ditargetkan menjangkau mustahik dhuafa, santri penghafal Al-Qur'an, dan keluarga prasejahtera yang berada di wilayah pelosok dan daerah terpencil Jawa Barat.
                  </p>
                </div>

                {/* Rincian Rencana Alokasi Anggaran */}
                <div className="border-t border-slate-100 pt-5">
                  <h4 className="text-sm font-extrabold text-ink mb-3">Rencana Penggunaan Dana Sedekah</h4>
                  <div className="overflow-hidden rounded-xl border border-slate-200/70">
                    <table className="w-full text-left text-xs">
                      <thead className="bg-slate-50 text-[10px] uppercase tracking-wider text-slate-500 font-bold">
                        <tr>
                          <th className="px-4 py-2.5">Alokasi Anggaran</th>
                          <th className="px-4 py-2.5">Persentase</th>
                          <th className="px-4 py-2.5 text-right">Estimasi Nilai</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 text-slate-700">
                        <tr>
                          <td className="px-4 py-3 font-semibold text-ink">Bantuan Langsung / Logistik Pengadaan</td>
                          <td className="px-4 py-3 text-forest font-bold">85%</td>
                          <td className="px-4 py-3 text-right font-bold text-ink">{money(Math.round(program.target * 0.85))}</td>
                        </tr>
                        <tr>
                          <td className="px-4 py-3 font-semibold text-ink">Distribusi Lapangan &amp; Relawan</td>
                          <td className="px-4 py-3 text-forest font-bold">10%</td>
                          <td className="px-4 py-3 text-right font-bold text-ink">{money(Math.round(program.target * 0.10))}</td>
                        </tr>
                        <tr>
                          <td className="px-4 py-3 font-semibold text-ink">Dokumentasi, Pelaporan &amp; Publikasi</td>
                          <td className="px-4 py-3 text-forest font-bold">5%</td>
                          <td className="px-4 py-3 text-right font-bold text-ink">{money(Math.round(program.target * 0.05))}</td>
                        </tr>
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>
            )}

            {/* TAB CONTENT: UPDATES / DISTRIBUTIONS */}
            {activeTab === 'updates' && (
              <div className="rounded-3xl border border-slate-200/80 bg-white p-6 sm:p-8 shadow-soft">
                <div className="border-b border-slate-100 pb-4 mb-6">
                  <h3 className="text-base font-extrabold text-ink">Kabar Penyaluran Sedekah</h3>
                  <p className="text-xs text-muted">Laporan bukti serah terima bantuan langsung di lapangan</p>
                </div>

                {programDistributions.length === 0 ? (
                  <div className="rounded-2xl border border-dashed border-slate-200 p-8 text-center text-muted">
                    <Sparkles size={32} className="mx-auto mb-2 text-slate-300" />
                    <p className="font-bold text-ink text-sm">Belum Ada Riwayat Penyaluran untuk Program Ini</p>
                    <p className="mt-1 text-xs text-muted max-w-sm mx-auto">
                      Dana sedang dalam proses penghimpunan. Penyaluran tahap pertama akan segera dipublikasikan begitu kuota awal terpenuhi.
                    </p>
                  </div>
                ) : (
                  <div className="space-y-6">
                    {programDistributions.map((dist) => (
                      <div
                        key={dist.id}
                        className="rounded-2xl border border-slate-200/80 bg-[#fcfdfc] p-5 shadow-xs transition hover:border-emerald-200"
                      >
                        <div className="flex flex-col sm:flex-row gap-4">
                          {dist.documentation && (
                            <img
                              src={dist.documentation}
                              alt="Dokumentasi Penyaluran"
                              className="h-36 sm:w-48 rounded-xl object-cover border border-slate-200 shrink-0"
                            />
                          )}
                          <div className="flex-1 space-y-2 text-xs">
                            <div className="flex items-center justify-between gap-2 flex-wrap">
                              <span className="font-mono font-bold text-forest">{dist.id}</span>
                              <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 text-[10px] font-bold text-emerald-800">
                                {dist.status}
                              </span>
                            </div>
                            <div className="flex items-center gap-3 text-muted text-[11px]">
                              <span className="flex items-center gap-1"><Calendar size={12} /> {dist.date}</span>
                              <span className="flex items-center gap-1"><MapPin size={12} /> {dist.recipient}</span>
                            </div>
                            <p className="text-slate-800 leading-relaxed font-medium">
                              {dist.notes}
                            </p>
                            <div className="pt-2 border-t border-slate-100 flex items-center justify-between">
                              <span className="text-muted">Total Dana Disalurkan:</span>
                              <span className="font-extrabold text-forest text-sm">{money(dist.amount)}</span>
                            </div>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* TAB CONTENT: DONORS & PRAYERS */}
            {activeTab === 'donors' && (
              <div className="rounded-3xl border border-slate-200/80 bg-white p-6 sm:p-8 shadow-soft">
                <div className="border-b border-slate-100 pb-4 mb-6">
                  <h3 className="text-base font-extrabold text-ink">Doa &amp; Daftar Donatur</h3>
                  <p className="text-xs text-muted">Daftar transaksi sedekah terverifikasi dari para dermawan</p>
                </div>

                {programDonations.length === 0 ? (
                  <div className="rounded-2xl border border-dashed border-slate-200 p-8 text-center text-muted">
                    <Heart size={32} className="mx-auto mb-2 text-slate-300" />
                    <p className="font-bold text-ink text-sm">Jadilah Donatur Pertama untuk Program Ini</p>
                    <p className="mt-1 text-xs text-muted">
                      Mari alirkan kebaikan pertama Anda dan doakan saudara-saudara kita yang membutuhkan.
                    </p>
                    <Link
                      to={`/donasi?programId=${program.id}`}
                      className="mt-4 inline-flex items-center gap-1.5 rounded-xl bg-forest px-4 py-2 text-xs font-bold text-white shadow-xs"
                    >
                      <Heart size={13} className="fill-white" /> Salurkan Sedekah Pertama
                    </Link>
                  </div>
                ) : (
                  <div className="divide-y divide-slate-100">
                    {programDonations.map((d) => (
                      <div key={d.id} className="py-4 first:pt-0 last:pb-0 flex items-start gap-3.5">
                        <div className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-emerald-50 text-forest border border-emerald-100 font-extrabold text-xs">
                          {d.donor.slice(0, 2).toUpperCase()}
                        </div>
                        <div className="flex-1 min-w-0 text-xs">
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-bold text-ink">{d.donor}</span>
                            <span className="font-black text-forest">{money(d.amount)}</span>
                          </div>
                          <p className="text-[11px] text-muted mt-0.5">{d.date} · via {d.method}</p>
                          {d.notes && (
                            <p className="mt-2 rounded-xl bg-slate-50 p-2.5 text-[11px] text-slate-700 italic border border-slate-100">
                              "{d.notes}"
                            </p>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>

          {/* RIGHT COLUMN: Sticky Donation Box & Quick CTA (4 Cols) */}
          <div className="space-y-6 lg:col-span-4">
            <div className="sticky top-24 space-y-6">
              {/* Donation Metric Card */}
              <div className="rounded-3xl border border-slate-200/80 bg-white p-6 shadow-soft space-y-5">
                <div>
                  <span className="text-xs text-muted font-medium">Dana Terkumpul</span>
                  <div className="mt-1 flex items-baseline gap-2">
                    <span className="text-3xl font-black text-forest tracking-tight">
                      {money(program.collected)}
                    </span>
                    <span className="text-xs font-bold text-muted">({pct}%)</span>
                  </div>

                  {/* Progress Bar */}
                  <div className="mt-3 h-2.5 w-full overflow-hidden rounded-full bg-slate-100">
                    <div
                      className="h-full rounded-full bg-forest transition-all"
                      style={{ width: `${pct}%` }}
                    />
                  </div>

                  {/* Target & Time */}
                  <div className="mt-3 flex items-center justify-between text-xs text-muted font-medium">
                    <span>Target: <strong className="text-ink font-bold">{money(program.target)}</strong></span>
                    <span className="flex items-center gap-1 text-slate-700 font-bold">
                      <Clock size={13} className="text-forest" />
                      {program.isUnlimited
                        ? 'Tanpa Batas Waktu'
                        : program.days > 0
                          ? `${program.days} hari lagi`
                          : 'Selesai'}
                    </span>
                  </div>
                </div>

                {/* Big Donate Button */}
                <Link
                  to={`/donasi?programId=${program.id}`}
                  className="flex w-full items-center justify-center gap-2 rounded-2xl bg-forest py-3.5 text-sm font-extrabold text-white shadow-lg shadow-emerald-900/20 hover:bg-forest/90 transition transform active:scale-[0.98]"
                >
                  <Heart size={16} className="fill-white" />
                  <span>Donasi Sekarang</span>
                </Link>

                {/* Quick Preset Buttons */}
                <div>
                  <p className="text-[11px] font-bold text-slate-400 uppercase tracking-wider mb-2">
                    Pilihan Nominal Cepat:
                  </p>
                  <div className="grid grid-cols-2 gap-2">
                    {[25000, 50000, 100000, 250000].map((nominal) => (
                      <Link
                        key={nominal}
                        to={`/donasi?programId=${program.id}&amount=${nominal}`}
                        className="rounded-xl border border-slate-200 bg-white py-2 text-center text-xs font-extrabold text-slate-700 hover:border-forest hover:bg-emerald-50 hover:text-forest transition"
                      >
                        {money(nominal)}
                      </Link>
                    ))}
                  </div>
                </div>

                {/* Trust Guarantees */}
                <div className="border-t border-slate-100 pt-4 space-y-2 text-[11px] text-muted">
                  <div className="flex items-center gap-2 text-slate-700 font-medium">
                    <CheckCircle2 size={14} className="text-forest shrink-0" />
                    <span>100% Tersalurkan sesuai amanah program</span>
                  </div>
                  <div className="flex items-center gap-2 text-slate-700 font-medium">
                    <ShieldCheck size={14} className="text-forest shrink-0" />
                    <span>Verifikasi instan via QRIS &amp; Virtual Account</span>
                  </div>
                </div>
              </div>

              {/* Share Card */}
              <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-soft space-y-3">
                <h4 className="text-xs font-bold text-ink">Bantu Sebarkan Kebaikan</h4>
                <p className="text-[11px] text-muted leading-relaxed">
                  Setiap orang yang berdonasi melalui tautan yang Anda bagikan menjadi amal jariyah untuk Anda.
                </p>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={handleShareWhatsApp}
                    className="flex items-center justify-center gap-1.5 rounded-xl bg-emerald-500 py-2.5 text-xs font-bold text-white hover:bg-emerald-600 transition"
                  >
                    <Share2 size={13} /> WhatsApp
                  </button>
                  <button
                    type="button"
                    onClick={handleCopyLink}
                    className="flex items-center justify-center gap-1.5 rounded-xl border border-slate-200 py-2.5 text-xs font-bold text-slate-700 hover:border-forest hover:text-forest transition"
                  >
                    {copied ? <Check size={13} className="text-forest" /> : <Copy size={13} />}
                    {copied ? 'Tersalin' : 'Salin Tautan'}
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* BOTTOM: Program Lainnya yang Membutuhkan Dukungan */}
        <div className="mt-16 border-t border-slate-200/80 pt-10">
          <div className="flex items-end justify-between mb-6">
            <div>
              <span className="text-xs font-bold uppercase tracking-wider text-forest">Rekomendasi</span>
              <h3 className="text-xl font-black text-ink mt-0.5">Program Donasi Lainnya</h3>
            </div>
            <Link to="/#program" className="text-xs font-bold text-forest hover:underline flex items-center gap-1">
              Lihat Semua <ArrowUpRight size={13} />
            </Link>
          </div>

          <div className="grid gap-6 sm:grid-cols-3">
            {otherPrograms.map((p) => {
              const otherPct = Math.min(Math.round(((p.collected || 0) / (p.target || 1)) * 100), 100)
              return (
                <div
                  key={p.id}
                  className="flex flex-col overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-soft transition hover:shadow-md"
                >
                  <div className="relative h-40 w-full overflow-hidden bg-slate-100">
                    <img src={p.image} alt={p.title} className="h-full w-full object-cover" />
                    <span className="absolute left-2.5 top-2.5 rounded-full bg-slate-900/70 px-2.5 py-0.5 text-[9px] font-bold text-white">
                      {p.category}
                    </span>
                  </div>
                  <div className="flex flex-1 flex-col p-4">
                    <h4 className="font-extrabold text-xs text-ink line-clamp-2">{p.title}</h4>
                    <div className="mt-3 pt-2 border-t border-slate-100">
                      <div className="flex justify-between text-[11px] font-bold">
                        <span className="text-forest">{money(p.collected)}</span>
                        <span className="text-muted">{otherPct}%</span>
                      </div>
                      <div className="mt-1 h-1.5 w-full rounded-full bg-slate-100">
                        <div className="h-full rounded-full bg-forest" style={{ width: `${otherPct}%` }} />
                      </div>
                    </div>
                    <Link
                      to={`/program/${p.id}`}
                      className="mt-4 block w-full rounded-xl border border-slate-200 py-2 text-center text-xs font-bold text-slate-700 hover:border-forest hover:text-forest transition"
                    >
                      Lihat Rincian
                    </Link>
                  </div>
                </div>
              )
            })}
          </div>
        </div>
      </main>

      {/* Footer */}
      <footer className="mt-16 border-t border-slate-200/80 bg-white py-10 text-xs text-muted">
        <div className="mx-auto max-w-6xl px-4 sm:px-6 flex flex-col sm:flex-row items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <img src="/kitasedekah-logo.png" alt="Logo" className="h-6 object-contain" />
            <span>© 2026 Kitasedekah.id · Amanah &amp; Akuntabel</span>
          </div>
          <div className="flex items-center gap-4 text-slate-500 font-medium">
            <Link to="/" className="hover:text-forest">Beranda</Link>
            <Link to="/donasi" className="hover:text-forest">Form Donasi</Link>
          </div>
        </div>
      </footer>
    </div>
  )
}

