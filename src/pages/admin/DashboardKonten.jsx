import React from 'react'
import {
  BookOpen, Image, HeartHandshake, Eye
} from 'lucide-react'

// Placeholder Dashboard Konten untuk Admin Konten
const stats = [
  {
    label: 'Program Aktif',
    value: '6',
    sub: 'Kampanye donasi berjalan',
    icon: HeartHandshake,
    color: 'text-emerald-600',
    bg: 'bg-emerald-50'
  },
  {
    label: 'Berita Terbit',
    value: '14',
    sub: 'Artikel & cerita publik',
    icon: BookOpen,
    color: 'text-sky-600',
    bg: 'bg-sky-50'
  },
  {
    label: 'Foto Galeri',
    value: '38',
    sub: 'Dokumentasi kegiatan',
    icon: Image,
    color: 'text-violet-600',
    bg: 'bg-violet-50'
  },
  {
    label: 'Tayangan Halaman',
    value: '2.140',
    sub: 'Bulan ini (estimasi dummy)',
    icon: Eye,
    color: 'text-rose-600',
    bg: 'bg-rose-50'
  }
]

export default function DashboardKonten() {
  return (
    <div className="space-y-6">
      {/* Page title */}
      <div>
        <h2 className="text-xl font-black text-ink">Dashboard Konten</h2>
        <p className="text-xs text-muted mt-0.5">
          Statistik publikasi dan pengelolaan konten — data dummy ilustratif
        </p>
      </div>

      {/* Stat cards */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {stats.map((s) => {
          const Icon = s.icon
          return (
            <div
              key={s.label}
              className="rounded-2xl border border-slate-100 bg-white p-5 shadow-sm"
            >
              <div className="flex items-start justify-between">
                <div>
                  <p className="text-xs font-semibold text-muted">{s.label}</p>
                  <p className="mt-1.5 text-2xl font-black text-ink">{s.value}</p>
                  <p className="mt-0.5 text-[11px] text-slate-400">{s.sub}</p>
                </div>
                <div className={`grid h-10 w-10 place-items-center rounded-xl ${s.bg}`}>
                  <Icon size={20} className={s.color} />
                </div>
              </div>
            </div>
          )
        })}
      </div>

      {/* Program aktif list */}
      <div className="rounded-2xl border border-slate-100 bg-white p-5 shadow-sm">
        <p className="mb-3 text-sm font-bold text-ink">Program Aktif Terkini</p>
        <div className="space-y-2">
          {[
            { title: 'Beasiswa Santri Tahfidz Qur\'an', status: 'Aktif', progress: 72 },
            { title: 'Paket Pangan Dhuafa Ramadhan', status: 'Aktif', progress: 58 },
            { title: 'Air Bersih untuk Desa Terpencil', status: 'Aktif', progress: 90 },
            { title: 'Renovasi Masjid At-Taubah', status: 'Aktif', progress: 33 }
          ].map((p) => (
            <div key={p.title} className="rounded-xl bg-slate-50 px-4 py-3">
              <div className="flex items-center justify-between mb-1.5">
                <span className="text-xs font-semibold text-ink">{p.title}</span>
                <span className="text-[10px] font-bold text-emerald-600 bg-emerald-100 rounded-full px-2 py-0.5">
                  {p.status}
                </span>
              </div>
              <div className="h-1.5 w-full rounded-full bg-slate-200">
                <div
                  className="h-1.5 rounded-full bg-gradient-to-r from-forest to-emerald-400"
                  style={{ width: `${p.progress}%` }}
                />
              </div>
              <p className="mt-1 text-[10px] text-muted">{p.progress}% terkumpul</p>
            </div>
          ))}
        </div>
      </div>

      {/* Berita terbaru */}
      <div className="rounded-2xl border border-slate-100 bg-white p-5 shadow-sm">
        <p className="mb-3 text-sm font-bold text-ink">Berita & Artikel Terbaru</p>
        <div className="space-y-2">
          {[
            { title: 'Penyaluran Paket Pangan ke 50 Keluarga di Bogor', date: '25 Okt 2026' },
            { title: 'Peluncuran Program Beasiswa Santri Tahun Ajaran Baru', date: '18 Okt 2026' },
            { title: 'Laporan Kegiatan: Air Bersih Desa Cihideung', date: '10 Okt 2026' }
          ].map((b) => (
            <div
              key={b.title}
              className="flex items-center justify-between rounded-xl bg-slate-50 px-4 py-2.5 text-xs"
            >
              <span className="font-semibold text-ink">{b.title}</span>
              <span className="text-muted whitespace-nowrap ml-4">{b.date}</span>
            </div>
          ))}
        </div>
      </div>

      <p className="text-center text-[11px] text-slate-300">
        ⚠ Data di atas adalah data dummy ilustratif — bukan konten yang dipublikasikan nyata
      </p>
    </div>
  )
}
