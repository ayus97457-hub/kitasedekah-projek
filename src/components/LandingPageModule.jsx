import React, { useState, useEffect } from 'react'
import { Link } from 'react-router-dom'
import {
  Heart, ArrowRight, ShieldCheck, CheckCircle2,
  Users, Landmark, QrCode, CreditCard, ChevronDown, ChevronUp,
  Share2, Globe, Clock, Sparkles, AlertCircle, Check, X,
  FileText, ArrowUpRight, Phone, Mail, MapPin
} from 'lucide-react'
import { rupiah, faqs as seedFaqs } from '../data'
import { donationApi, publicApi } from '../services/api'

const money = (n) => rupiah(n).replace(',00', '')

export default function LandingPageModule({
  programs,
  distributions,
  activities,
  donations = [],
  onAddDonation,
  onBackToAdmin,
  onShowToast
}) {
  const [openFaq, setOpenFaq] = useState(0)
  const [faqsList, setFaqsList] = useState(seedFaqs)
  const [overviewStats, setOverviewStats] = useState(null)

  // Cek Status Donasi Mandiri State (Tanpa Login)
  const [searchTrxQuery, setSearchTrxQuery] = useState('')
  const [searchedTrxResult, setSearchedTrxResult] = useState(null)
  const [hasSearched, setHasSearched] = useState(false)
  const [isSearchingTrx, setIsSearchingTrx] = useState(false)

  useEffect(() => {
    let cancelled = false
    publicApi.overview()
      .then((res) => {
        if (cancelled || !res.data) return
        if (res.data.stats) setOverviewStats(res.data.stats)
        if (Array.isArray(res.data.faqs) && res.data.faqs.length > 0) {
          setFaqsList(res.data.faqs.map((f) => ({ q: f.q || f.question_text, a: f.a || f.answer_text })))
        }
      })
      .catch(() => {
        publicApi.faqs()
          .then((res) => {
            if (!cancelled && Array.isArray(res.data) && res.data.length > 0) {
              setFaqsList(res.data.map((f) => ({ q: f.q || f.question_text, a: f.a || f.answer_text })))
            }
          })
          .catch(() => {})
      })
    return () => { cancelled = true }
  }, [])

  // Handle Search Donation Status (Tanpa Login via GET /donations/track)
  const handleSearchDonation = async (e) => {
    e.preventDefault()
    setHasSearched(true)
    const raw = searchTrxQuery.trim()
    const q = raw.toLowerCase()
    if (!q) {
      setSearchedTrxResult(null)
      return
    }

    setIsSearchingTrx(true)
    try {
      const res = await donationApi.track(raw)
      const data = Array.isArray(res.data) ? res.data[0] : res.data
      setSearchedTrxResult(data || null)
    } catch {
      const found = donations.find(
        (d) =>
          d.id.toLowerCase() === q ||
          d.donor.toLowerCase().includes(q) ||
          (d.phone && d.phone.toLowerCase().includes(q)) ||
          (d.contact && d.contact.toLowerCase().includes(q))
      )
      setSearchedTrxResult(found || null)
    } finally {
      setIsSearchingTrx(false)
    }
  }

  const totalCollectedAll = overviewStats?.totalCollected ?? programs.reduce((s, p) => s + (p.collected || 0), 0)
  const totalDistributedAll = overviewStats?.totalDistributed ?? distributions.reduce((s, d) => s + (d.amount || 0), 0)
  const totalBeneficiariesAll = overviewStats?.totalBeneficiaries ?? distributions.reduce((s, d) => s + (Number(d.beneficiaryCount) || 0), 0)

  return (
    <div className="min-h-screen bg-[#f7faf7] text-ink antialiased">
      {/* Public Sticky Header */}
      <header className="sticky top-0 z-30 flex min-h-[72px] items-center justify-between border-b border-emerald-950/5 bg-white/95 px-4 backdrop-blur-md sm:px-8 xl:px-12">
        <div className="flex items-center gap-3">
          <img
            src="/kitasedekah-logo.png"
            alt="Kitasedekah.id Logo"
            className="h-9 sm:h-10 object-contain"
          />
        </div>

        <nav className="hidden items-center gap-6 text-xs font-bold text-slate-600 md:flex">
          <a href="#beranda" className="text-forest hover:text-forest">Beranda</a>
          <a href="#program" className="hover:text-forest transition">Program Sedekah</a>
          <a href="#penyaluran" className="hover:text-forest transition">Kabar Penyaluran</a>
          <a href="#cek-status" className="hover:text-forest transition">Cek Donasi</a>
          <a href="#faq" className="hover:text-forest transition">Tanya Jawab</a>
        </nav>

        <div className="flex items-center gap-2.5">
          <Link
            to="/donasi"
            className="inline-flex items-center gap-1.5 rounded-xl bg-forest px-4 py-2 text-xs font-bold text-white shadow-md shadow-emerald-900/10 transition hover:bg-forest/90"
          >
            <Heart size={14} className="fill-white" />
            <span>Sedekah Sekarang</span>
          </Link>

          <Link
            to="/admin/login"
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-bold text-slate-700 shadow-xs transition hover:bg-slate-50"
          >
            <ShieldCheck size={14} className="text-forest" />
            <span>Panel Admin</span>
          </Link>
        </div>
      </header>

      {/* Hero Section */}
      <section id="beranda" className="relative overflow-hidden pt-12 pb-20 sm:pt-16 sm:pb-28">
        <div className="mx-auto max-w-6xl px-4 sm:px-6">
          <div className="text-center">
            <span className="inline-flex items-center gap-2 rounded-full border border-emerald-200 bg-emerald-50 px-3.5 py-1 text-xs font-bold text-forest shadow-xs">
              <Sparkles size={14} className="text-emerald-600" /> Platform Sedekah &amp; Infaq Digital Amanah
            </span>

            <h1 className="mt-5 text-3xl font-black tracking-tight text-ink sm:text-5xl lg:text-6xl max-w-4xl mx-auto leading-tight">
              Bantu Sesama, Tebar Berkah Melalui <span className="text-forest">Sedekah Nyata</span>
            </h1>

            <p className="mt-5 text-sm sm:text-base text-muted max-w-2xl mx-auto leading-relaxed">
              Platform sedekah digital terpercaya dengan integrasi Payment Gateway instan (QRIS & Virtual Account) serta transparansi bukti penyaluran 100% terbuka untuk publik.
            </p>

            <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
              <Link
                to="/donasi"
                className="inline-flex items-center gap-2 rounded-2xl bg-forest px-6 py-3.5 text-sm font-extrabold text-white shadow-xl shadow-emerald-900/20 transition hover:bg-forest/90 hover:scale-[1.02]"
              >
                <Heart size={16} className="fill-white" />
                <span>Mulai Sedekah Sekarang</span>
              </Link>

              <a
                href="#program"
                className="inline-flex items-center gap-2 rounded-2xl border border-slate-200 bg-white px-6 py-3.5 text-sm font-bold text-slate-700 shadow-soft transition hover:bg-slate-50"
              >
                <span>Lihat Program Pilihan</span>
                <ArrowRight size={16} />
              </a>
            </div>

            {/* Impact Metric Counter Pill */}
            <div className="mt-12 mx-auto max-w-3xl rounded-3xl border border-emerald-100 bg-white/90 p-5 shadow-soft backdrop-blur-sm sm:p-6">
              <div className="grid grid-cols-3 divide-x divide-slate-100 text-center">
                <div className="px-2">
                  <p className="text-xs text-muted font-medium">Dana Terkumpul</p>
                  <p className="mt-1 text-lg sm:text-2xl font-black text-forest">
                    {money(totalCollectedAll)}
                  </p>
                </div>
                <div className="px-2">
                  <p className="text-xs text-muted font-medium">Dana Tersalurkan</p>
                  <p className="mt-1 text-lg sm:text-2xl font-black text-blue-900">
                    {money(totalDistributedAll)}
                  </p>
                </div>
                <div className="px-2">
                  <p className="text-xs text-muted font-medium">Mustahik Terbantu</p>
                  <p className="mt-1 text-lg sm:text-2xl font-black text-ink">
                    {totalBeneficiariesAll > 0 ? `${totalBeneficiariesAll}+ KK` : '150+ KK'}
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 3 Pillars / Keunggulan */}
      <section className="py-12 bg-white border-y border-slate-100">
        <div className="mx-auto max-w-6xl px-4 sm:px-6">
          <div className="grid gap-6 sm:grid-cols-3">
            <div className="rounded-2xl border border-slate-200/70 p-6 bg-[#fcfdfc]">
              <div className="grid h-12 w-12 place-items-center rounded-2xl bg-emerald-50 text-forest mb-4">
                <ShieldCheck size={24} />
              </div>
              <h3 className="font-extrabold text-base text-ink">Amanah & Transparan</h3>
              <p className="mt-2 text-xs text-muted leading-relaxed">
                Setiap rupiah sedekah yang masuk tercatat terbuka dalam sistem keuangan yang dapat dipantau oleh seluruh donatur.
              </p>
            </div>

            <div className="rounded-2xl border border-slate-200/70 p-6 bg-[#fcfdfc]">
              <div className="grid h-12 w-12 place-items-center rounded-2xl bg-amber-50 text-amber-600 mb-4">
                <QrCode size={24} />
              </div>
              <h3 className="font-extrabold text-base text-ink">Payment Gateway Instan</h3>
              <p className="mt-2 text-xs text-muted leading-relaxed">
                Sedekah cepat melalui scan QRIS Dinamis dan Virtual Account bank terkemuka dengan verifikasi otomatis secara real-time.
              </p>
            </div>

            <div className="rounded-2xl border border-slate-200/70 p-6 bg-[#fcfdfc]">
              <div className="grid h-12 w-12 place-items-center rounded-2xl bg-blue-50 text-blue-600 mb-4">
                <CheckCircle2 size={24} />
              </div>
              <h3 className="font-extrabold text-base text-ink">Penyaluran Tepat Sasaran</h3>
              <p className="mt-2 text-xs text-muted leading-relaxed">
                Relawan kami mengantar langsung santunan ke mustahik dan mendokumentasikan foto kegiatan di lapangan.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Program Katalog Sedekah Section */}
      <section id="program" className="py-16">
        <div className="mx-auto max-w-6xl px-4 sm:px-6">
          <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4 mb-8">
            <div>
              <span className="text-xs font-bold uppercase tracking-wider text-forest">
                Katalog Program
              </span>
              <h2 className="mt-1 text-2xl font-black text-ink sm:text-3xl">
                Pilih Kampanye Sedekah Kebaikan
              </h2>
            </div>
            <p className="text-xs text-muted max-w-md">
              Pilih program bantuan sosial atau keagamaan yang ingin Anda dukung hari ini.
            </p>
          </div>

          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {programs.map((p) => {
              const pct = Math.min(Math.round(((p.collected || 0) / (p.target || 1)) * 100), 100)
              return (
                <div
                  key={p.id}
                  className="flex flex-col overflow-hidden rounded-3xl border border-slate-200/80 bg-white shadow-soft transition hover:shadow-xl"
                >
                  <Link to={`/program/${p.id}`} className="relative h-48 w-full overflow-hidden bg-slate-100 block">
                    <img
                      src={p.image}
                      alt={p.title}
                      className="h-full w-full object-cover transition duration-300 hover:scale-105"
                    />
                    <div className="absolute left-3 top-3">
                      <span className="rounded-full bg-slate-900/75 px-3 py-1 text-[10px] font-bold text-white backdrop-blur-sm">
                        {p.category}
                      </span>
                    </div>
                  </Link>

                  <div className="flex flex-1 flex-col p-5">
                    <Link to={`/program/${p.id}`} className="hover:text-forest transition">
                      <h3 className="font-extrabold text-base text-ink line-clamp-2">
                        {p.title}
                      </h3>
                    </Link>
                    <p className="mt-2 text-xs text-muted line-clamp-2">
                      {p.description}
                    </p>

                    <div className="mt-5 pt-3 border-t border-slate-100">
                      <div className="flex justify-between text-xs font-bold">
                        <span className="text-forest">{money(p.collected)}</span>
                        <span className="text-muted">{pct}%</span>
                      </div>
                      <div className="mt-1.5 h-2 w-full overflow-hidden rounded-full bg-slate-100">
                        <div
                          className="h-full bg-forest transition-all"
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                      <div className="mt-2 flex justify-between text-[11px] text-muted">
                        <span>Target: {money(p.target)}</span>
                        <span>{p.days} hari lagi</span>
                      </div>
                    </div>

                    <div className="mt-5 grid grid-cols-2 gap-2">
                      <Link
                        to={`/program/${p.id}`}
                        className="rounded-xl border border-slate-200 py-2.5 text-center text-xs font-bold text-slate-700 hover:border-forest hover:text-forest transition"
                      >
                        Detail Program
                      </Link>
                      <Link
                        to={`/donasi?programId=${p.id}`}
                        className="rounded-xl bg-forest py-2.5 text-center text-xs font-extrabold text-white shadow-md shadow-emerald-900/10 transition hover:bg-forest/90"
                      >
                        Sedekah
                      </Link>
                    </div>
                  </div>
                </div>
              )
            })}
          </div>
        </div>
      </section>

      {/* Kabar Penyaluran Lapangan (Informasi) Section */}
      <section id="penyaluran" className="py-16 bg-white border-y border-slate-100">
        <div className="mx-auto max-w-6xl px-4 sm:px-6">
          <div className="mb-8">
            <span className="text-xs font-bold uppercase tracking-wider text-forest">
              Informasi & Lapangan
            </span>
            <h2 className="mt-1 text-2xl font-black text-ink sm:text-3xl">
              Kabar Realisasi & Penyaluran Sedekah
            </h2>
            <p className="mt-1 text-xs text-muted">
              Dokumentasi nyata kegiatan penyaluran santunan langsung kepada para mustahik.
            </p>
          </div>

          <div className="grid gap-6 sm:grid-cols-3">
            {activities.map((act) => (
              <div
                key={act.id}
                className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-soft"
              >
                <img
                  src={act.image}
                  alt={act.title}
                  className="h-44 w-full object-cover"
                />
                <div className="p-4">
                  <div className="flex items-center gap-2 text-[10px] text-muted font-bold">
                    <span>{act.date}</span>
                    <span>·</span>
                    <span className="text-forest">{act.location}</span>
                  </div>
                  <h3 className="mt-1.5 font-extrabold text-sm text-ink line-clamp-1">
                    {act.title}
                  </h3>
                  <p className="mt-1.5 text-xs text-muted line-clamp-2">
                    {act.description}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Cek Status Donasi Mandiri (Tanpa Login) Section */}
      <section id="cek-status" className="py-16 bg-white border-y border-slate-100">
        <div className="mx-auto max-w-3xl px-4 sm:px-6">
          <div className="text-center mb-8">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-3 py-1 text-xs font-bold text-forest border border-emerald-200">
              <Sparkles size={14} /> Donasi Tanpa Login
            </span>
            <h2 className="mt-2 text-2xl font-black text-ink sm:text-3xl">
              Cek Status & Nota Donasi Mandiri
            </h2>
            <p className="mt-1 text-xs text-muted max-w-md mx-auto">
              Sudah berdonasi? Masukkan ID Transaksi (misal <strong>KS-24080</strong>) atau nama Anda untuk melihat status verifikasi secara langsung tanpa perlu login.
            </p>
          </div>

          <form onSubmit={handleSearchDonation} className="flex gap-2">
            <input
              type="text"
              value={searchTrxQuery}
              onChange={(e) => setSearchTrxQuery(e.target.value)}
              placeholder="Masukkan ID Transaksi (contoh: KS-24080) atau Nama..."
              className="flex-1 rounded-2xl border border-slate-200 bg-slate-50/70 p-3.5 text-xs font-semibold outline-none focus:border-forest focus:bg-white"
            />
            <button
              type="submit"
              disabled={isSearchingTrx}
              className="rounded-2xl bg-forest px-6 font-bold text-white shadow-md hover:bg-forest/90 disabled:opacity-60"
            >
              {isSearchingTrx ? 'Mencari...' : 'Cek Status'}
            </button>
          </form>

          {hasSearched && (
            <div className="mt-6">
              {searchedTrxResult ? (
                <div className="rounded-2xl border border-emerald-200 bg-emerald-50/40 p-5 space-y-3 text-xs">
                  <div className="flex items-center justify-between border-b border-emerald-100 pb-3">
                    <div>
                      <span className="font-mono font-bold text-forest">{searchedTrxResult.id}</span>
                      <h4 className="font-extrabold text-ink text-sm mt-0.5">{searchedTrxResult.donor}</h4>
                    </div>
                    <span
                      className={`rounded-full px-3 py-1 font-bold text-[11px] ${
                        searchedTrxResult.status === 'Terverifikasi'
                          ? 'bg-emerald-600 text-white'
                          : 'bg-amber-500 text-white'
                      }`}
                    >
                      {searchedTrxResult.status}
                    </span>
                  </div>

                  <div className="grid grid-cols-2 gap-2 text-slate-700">
                    <div>
                      <p className="text-muted text-[10px]">Program Tujuan:</p>
                      <p className="font-bold">{searchedTrxResult.program}</p>
                    </div>
                    <div>
                      <p className="text-muted text-[10px]">Nominal Sedekah:</p>
                      <p className="font-extrabold text-forest text-sm">{money(searchedTrxResult.amount)}</p>
                    </div>
                    <div>
                      <p className="text-muted text-[10px]">Metode Pembayaran:</p>
                      <p className="font-semibold">{searchedTrxResult.method}</p>
                    </div>
                    <div>
                      <p className="text-muted text-[10px]">Waktu Transaksi:</p>
                      <p className="font-semibold">{searchedTrxResult.date}</p>
                    </div>
                  </div>

                  {searchedTrxResult.notes && (
                    <div className="pt-2 border-t border-emerald-100/80 text-[11px] italic text-slate-600">
                      Doa/Pesan: "{searchedTrxResult.notes}"
                    </div>
                  )}

                  <div className="pt-3 border-t border-emerald-100 flex items-center justify-end gap-2">
                    {searchedTrxResult.status === 'Terverifikasi' ? (
                      <Link
                        to={`/nota/${searchedTrxResult.id}`}
                        className="inline-flex items-center gap-1.5 rounded-xl bg-forest px-3.5 py-2 text-xs font-bold text-white shadow-xs hover:bg-forest/90"
                      >
                        <FileText size={13} />
                        <span>Lihat & Unduh Nota Digital</span>
                      </Link>
                    ) : (
                      <Link
                        to={`/bayar/${searchedTrxResult.id}`}
                        className="inline-flex items-center gap-1.5 rounded-xl bg-amber-600 px-3.5 py-2 text-xs font-bold text-white shadow-xs hover:bg-amber-700"
                      >
                        <CreditCard size={13} />
                        <span>Lanjutkan Pembayaran Instan</span>
                      </Link>
                    )}
                  </div>
                </div>
              ) : (
                <div className="rounded-2xl border border-slate-200 p-6 text-center text-xs text-muted bg-slate-50">
                  Transaksi dengan kata kunci "{searchTrxQuery}" tidak ditemukan. Pastikan ID transaksi sesuai (contoh: KS-24080).
                </div>
              )}
            </div>
          )}
        </div>
      </section>

      {/* FAQ Accordion Section */}
      <section id="faq" className="py-16">
        <div className="mx-auto max-w-3xl px-4 sm:px-6">
          <div className="text-center mb-8">
            <span className="text-xs font-bold uppercase tracking-wider text-forest">
              Tanya Jawab
            </span>
            <h2 className="mt-1 text-2xl font-black text-ink sm:text-3xl">
              Pertanyaan yang Sering Diajukan
            </h2>
          </div>

          <div className="space-y-3">
            {faqsList.map((faq, idx) => (
              <div
                key={idx}
                className="overflow-hidden rounded-2xl border border-slate-200/70 bg-white shadow-soft"
              >
                <button
                  type="button"
                  onClick={() => setOpenFaq(openFaq === idx ? -1 : idx)}
                  className="flex w-full items-center justify-between p-4 text-left text-xs font-bold text-ink"
                >
                  <span>{faq.q}</span>
                  {openFaq === idx ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
                </button>
                {openFaq === idx && (
                  <div className="px-4 pb-4 text-xs text-muted leading-relaxed border-t border-slate-100 pt-3">
                    {faq.a}
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Public Footer */}
      <footer className="border-t border-slate-200 bg-white py-12 text-xs text-muted">
        <div className="mx-auto max-w-6xl px-4 sm:px-6">
          <div className="grid gap-8 sm:grid-cols-4 mb-8">
            <div className="sm:col-span-2">
              <div className="flex items-center gap-2">
                <img
                  src="/kitasedekah-logo.png"
                  alt="Kitasedekah.id Logo"
                  className="h-8 object-contain"
                />
              </div>
              <p className="mt-2 text-xs text-muted max-w-sm leading-relaxed">
                Platform sistem informasi manajemen sedekah berbasis web Komunitas KitaSedekah.id di bawah naungan <strong>Yayasan Pondok Pesantren Motivator Qur'an Islamic Boarding School</strong> (Ciampea, Kab. Bogor).
              </p>
            </div>
            <div>
              <p className="font-bold text-ink mb-2">Program Utama</p>
              <ul className="space-y-1.5 text-muted">
                <li>Sedekah Pangan Santri & Dhuafa</li>
                <li>Beasiswa Santri Penghafal Qur'an</li>
                <li>Infrastruktur Asrama Pesantren</li>
                <li>Santunan Yatim & Lansia Ciampea</li>
              </ul>
            </div>
            <div>
              <p className="font-bold text-ink mb-2">Sekretariat & Kontak</p>
              <ul className="space-y-1.5 text-muted">
                <li className="flex items-center gap-1.5"><Phone size={13} /> 0812-3456-7890</li>
                <li className="flex items-center gap-1.5"><Mail size={13} /> info@kitasedekah.id</li>
                <li className="flex items-start gap-1.5"><MapPin size={13} className="shrink-0 mt-0.5" /> Ponpes Motivator Qur'an, Ciampea, Kab. Bogor</li>
              </ul>
            </div>
          </div>
          <div className="border-t border-slate-100 pt-6 flex flex-col sm:flex-row justify-between items-center gap-3 text-[11px]">
            <span>© 2026 Kitasedekah.id. Hak cipta dilindungi.</span>
            <span className="flex items-center gap-1 text-forest font-semibold">
              <CheckCircle2 size={13} /> Sistem Donasi Terverifikasi &amp; Transparansi Akuntabel
            </span>
          </div>
        </div>
      </footer>

    </div>
  )
}
