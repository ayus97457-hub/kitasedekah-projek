import React from 'react'
import {
  Wallet, Clock, TrendingUp, CheckCircle2, AlertCircle, BarChart3
} from 'lucide-react'

// Placeholder Dashboard Keuangan untuk Admin Sedekah
// Data akan diteruskan dari App router context (Modul berikutnya)
const stats = [
  {
    label: 'Total Dana Masuk',
    value: 'Rp 28.750.000',
    sub: 'Dana terverifikasi bulan ini',
    icon: Wallet,
    color: 'text-emerald-600',
    bg: 'bg-emerald-50'
  },
  {
    label: 'Transaksi Pending',
    value: '4',
    sub: 'Menunggu verifikasi',
    icon: Clock,
    color: 'text-amber-600',
    bg: 'bg-amber-50'
  },
  {
    label: 'Dana Tersalurkan',
    value: 'Rp 19.200.000',
    sub: 'Total penyaluran terkonfirmasi',
    icon: TrendingUp,
    color: 'text-sky-600',
    bg: 'bg-sky-50'
  },
  {
    label: 'Saldo Kas',
    value: 'Rp 9.550.000',
    sub: 'Dana masuk dikurangi tersalurkan',
    icon: BarChart3,
    color: 'text-violet-600',
    bg: 'bg-violet-50'
  }
]

export default function DashboardKeuangan() {
  return (
    <div className="space-y-6">
      {/* Page title */}
      <div>
        <h2 className="text-xl font-black text-ink">Dashboard Keuangan</h2>
        <p className="text-xs text-muted mt-0.5">
          Ringkasan keuangan dan transaksi donasi — data dummy ilustratif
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

      {/* Placeholder grafik */}
      <div className="rounded-2xl border border-slate-100 bg-white p-6 shadow-sm">
        <p className="mb-1 text-sm font-bold text-ink">Grafik Dana Mingguan</p>
        <p className="text-xs text-muted mb-4">
          Visualisasi data transaksi — akan tersedia setelah integrasi data nyata
        </p>
        <div className="flex h-40 items-end justify-around gap-2">
          {[40, 65, 50, 80, 55, 90, 70].map((h, i) => (
            <div key={i} className="flex flex-1 flex-col items-center gap-1">
              <div
                className="w-full rounded-t-lg bg-gradient-to-t from-forest to-emerald-400 opacity-80 transition-all duration-300"
                style={{ height: `${h}%` }}
              />
              <span className="text-[10px] text-muted">
                {['Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab', 'Min'][i]}
              </span>
            </div>
          ))}
        </div>
      </div>

      {/* Status list */}
      <div className="rounded-2xl border border-slate-100 bg-white p-5 shadow-sm">
        <p className="mb-3 text-sm font-bold text-ink">Transaksi Terbaru</p>
        <div className="space-y-2">
          {[
            { id: 'TRX-001', donor: 'Nadia Putri', amount: 'Rp 200.000', status: 'Terverifikasi' },
            { id: 'TRX-002', donor: 'Rizky Maulana', amount: 'Rp 150.000', status: 'Menunggu' },
            { id: 'TRX-003', donor: 'Anonim', amount: 'Rp 500.000', status: 'Terverifikasi' },
            { id: 'TRX-004', donor: 'Hani Susanti', amount: 'Rp 100.000', status: 'Menunggu' }
          ].map((tx) => (
            <div
              key={tx.id}
              className="flex items-center justify-between rounded-xl bg-slate-50 px-4 py-2.5 text-xs"
            >
              <div className="flex items-center gap-2">
                {tx.status === 'Terverifikasi' ? (
                  <CheckCircle2 size={14} className="text-emerald-500" />
                ) : (
                  <AlertCircle size={14} className="text-amber-500" />
                )}
                <span className="font-semibold text-ink">{tx.id}</span>
                <span className="text-muted">· {tx.donor}</span>
              </div>
              <div className="flex items-center gap-3">
                <span className="font-bold text-ink">{tx.amount}</span>
                <span
                  className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                    tx.status === 'Terverifikasi'
                      ? 'bg-emerald-100 text-emerald-700'
                      : 'bg-amber-100 text-amber-700'
                  }`}
                >
                  {tx.status}
                </span>
              </div>
            </div>
          ))}
        </div>
      </div>

      <p className="text-center text-[11px] text-slate-300">
        ⚠ Data di atas adalah data dummy ilustratif — bukan transaksi nyata
      </p>
    </div>
  )
}
