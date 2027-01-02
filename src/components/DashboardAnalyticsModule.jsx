import React, { useEffect, useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  LayoutDashboard, ArrowUpRight, ArrowDownRight, Users,
  HeartHandshake, Landmark, WalletCards, CheckCircle2,
  Clock3, AlertCircle, Zap, ChevronRight, BarChart3, PieChart,
  Plus, Trash2, ShieldCheck
} from 'lucide-react'
import { rupiah } from '../data'
import { adminTaskApi, distributionApi } from '../services/api'

const money = (n) => rupiah(n).replace(',00', '')

export default function DashboardAnalyticsModule({
  programs,
  donations,
  distributions,
  users = [],
  onVerifyDonation,
  onShowToast
}) {
  const navigate = useNavigate()
  const [crossReport, setCrossReport] = useState(null)
  const [adminTasks, setAdminTasks] = useState([])
  const [newTaskTitle, setNewTaskTitle] = useState('')
  const [newTaskTargetRole, setNewTaskTargetRole] = useState('Admin Sedekah')

  useEffect(() => {
    distributionApi.crossAdminReport()
      .then((res) => {
        if (res?.data) setCrossReport(res.data)
      })
      .catch(() => {})

    adminTaskApi.list()
      .then((res) => {
        if (Array.isArray(res?.data)) setAdminTasks(res.data)
      })
      .catch(() => {})
  }, [])

  const handleCreateTask = async (e) => {
    e.preventDefault()
    if (!newTaskTitle.trim()) return
    try {
      const res = await adminTaskApi.create({
        title: newTaskTitle.trim(),
        assignedRole: newTaskTargetRole,
        priority: 'Tinggi',
      })
      if (res?.data) {
        setAdminTasks((prev) => [res.data, ...prev])
        setNewTaskTitle('')
        onShowToast?.('Tugas Ditambahkan', `Tugas untuk ${newTaskTargetRole} berhasil dibuat.`)
      }
    } catch (error) {
      onShowToast?.('Gagal', error.message || 'Gagal menambah tugas admin.')
    }
  }

  const handleCycleTaskStatus = async (task) => {
    const nextStatus =
      task.status === 'Baru'
        ? 'Dikerjakan'
        : task.status === 'Dikerjakan'
          ? 'Selesai'
          : 'Baru'
    try {
      const res = await adminTaskApi.update(task.id, { status: nextStatus })
      if (res?.data) {
        setAdminTasks((prev) => prev.map((t) => (t.id === task.id ? res.data : t)))
      }
    } catch (error) {
      onShowToast?.('Gagal', error.message || 'Gagal memperbarui status tugas.')
    }
  }

  const handleDeleteTask = async (id) => {
    try {
      await adminTaskApi.remove(id)
      setAdminTasks((prev) => prev.filter((t) => t.id !== id))
    } catch (error) {
      onShowToast?.('Gagal', error.message || 'Gagal menghapus tugas.')
    }
  }
  // Aggregate stats
  const analytics = useMemo(() => {
    const verifiedDonations = donations.filter((d) => d.status === 'Terverifikasi')
    const totalVerifiedIn = verifiedDonations.reduce((s, d) => s + (d.amount || 0), 0)
    const totalDistributed = distributions.reduce((s, d) => s + (d.amount || 0), 0)
    const netBalance = Math.max(totalVerifiedIn - totalDistributed, 0)
    const pendingCount = donations.filter((d) => d.status === 'Menunggu').length
    const uniqueDonors = new Set(donations.map((d) => d.donor)).size

    return {
      totalVerifiedIn,
      totalDistributed,
      netBalance,
      pendingCount,
      uniqueDonors,
      totalTransactions: donations.length
    }
  }, [donations, distributions])

  // Category distribution (mendukung kategori manual dinamis)
  const categoryStats = useMemo(() => {
    const palette = [
      'bg-emerald-500',
      'bg-blue-500',
      'bg-amber-500',
      'bg-rose-500',
      'bg-purple-500',
      'bg-teal-500'
    ]
    const dynamicCategories = Array.from(
      new Set(
        programs
          .map((p) => p.category)
          .filter(Boolean)
          .concat(['Bantuan Pangan', 'Pendidikan', 'Infrastruktur', 'Kemanusiaan'])
      )
    )

    const totalPrograms = programs.length || 1
    return dynamicCategories.map((cat, idx) => {
      const progs = programs.filter((p) => p.category === cat)
      const count = progs.length
      const collected = progs.reduce((s, p) => s + (p.collected || 0), 0)
      const percentage = Math.round((count / totalPrograms) * 100)
      return {
        name: cat,
        count,
        collected,
        percentage,
        color: palette[idx % palette.length]
      }
    })
  }, [programs])

  // Monthly cashflow computed from verified donations & distributions (SSOT)
  const monthlyData = useMemo(() => {
    const map = new Map()
    const extractLabel = (dateStr) => {
      if (!dateStr) return 'Okt 2026'
      const text = String(dateStr)
      const isoMatch = text.match(/^(\d{4})-(\d{2})/)
      const monthNames = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des']
      if (isoMatch) {
        const idx = Math.max(0, Math.min(11, Number(isoMatch[2]) - 1))
        return `${monthNames[idx]} ${isoMatch[1]}`
      }
      const parts = text.split(' ')
      return parts.length >= 3 ? `${parts[1]} ${parts[2].replace(',', '')}` : text
    }

    for (const d of donations) {
      if (d.status !== 'Terverifikasi') continue
      const label = extractLabel(d.date)
      const entry = map.get(label) || { month: label, in: 0, out: 0 }
      entry.in += Number(d.amount || 0)
      map.set(label, entry)
    }

    for (const dist of distributions) {
      if (dist.status && dist.status !== 'Tersalurkan') continue
      const label = extractLabel(dist.date)
      const entry = map.get(label) || { month: label, in: 0, out: 0 }
      entry.out += Number(dist.amount || 0)
      map.set(label, entry)
    }

    const rows = Array.from(map.values())
    return rows.length > 0
      ? rows.slice(-6)
      : [{ month: 'Okt 2026', in: analytics.totalVerifiedIn, out: analytics.totalDistributed }]
  }, [donations, distributions, analytics.totalVerifiedIn, analytics.totalDistributed])

  const paymentSummaryText = useMemo(() => {
    const verified = donations.filter((d) => d.status === 'Terverifikasi')
    if (verified.length === 0) {
      return 'Belum ada transaksi terverifikasi untuk ringkasan kanal pembayaran.'
    }
    const counts = new Map()
    for (const d of verified) {
      const m = d.method || 'Lainnya'
      counts.set(m, (counts.get(m) || 0) + 1)
    }
    return Array.from(counts.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 3)
      .map(([name, cnt]) => `${Math.round((cnt / verified.length) * 100)}% ${name}`)
      .join(', ')
  }, [donations])

  const maxVal = Math.max(...monthlyData.map((m) => Math.max(m.in, m.out)), 1000000)

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
        <div>
          <h2 className="text-2xl font-extrabold tracking-tight text-ink sm:text-3xl">
            Dashboard Analitik &amp; Kinerja Yayasan
          </h2>
          <p className="mt-1 text-xs text-muted sm:text-sm">
            Ringkasan eksekutif data pergerakan donasi, analisis tren dana masuk vs penyaluran, dan kontrol sistem.
          </p>
        </div>

        {analytics.pendingCount > 0 && (
          <button
            type="button"
            onClick={() => navigate('/admin/transaksi?tab=verification')}
            className="inline-flex items-center gap-2 rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2 text-xs font-bold text-amber-800 transition hover:bg-amber-100"
          >
            <Clock3 size={15} className="text-amber-600 animate-spin" />
            <span>{analytics.pendingCount} Donasi Perlu Verifikasi →</span>
          </button>
        )}
      </div>

      {/* Top Metric Cards */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:gap-4">
        <div className="rounded-2xl border border-slate-200/70 bg-white p-5 shadow-soft">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-muted">Donasi Terverifikasi</span>
            <div className="grid h-8 w-8 place-items-center rounded-lg bg-emerald-50 text-forest">
              <Landmark size={16} />
            </div>
          </div>
          <p className="mt-2 text-2xl font-extrabold text-forest">{money(analytics.totalVerifiedIn)}</p>
          <div className="mt-2 flex items-center gap-1 text-[11px] font-bold text-emerald-600">
            <ArrowUpRight size={13} /> +18.4% <span className="text-muted font-normal">dari bulan lalu</span>
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200/70 bg-white p-5 shadow-soft">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-muted">Dana Tersalurkan</span>
            <div className="grid h-8 w-8 place-items-center rounded-lg bg-blue-50 text-blue-600">
              <WalletCards size={16} />
            </div>
          </div>
          <p className="mt-2 text-2xl font-extrabold text-blue-900">{money(analytics.totalDistributed)}</p>
          <p className="mt-2 text-[11px] text-muted">{distributions.length} kegiatan terealisasi</p>
        </div>

        <div className="rounded-2xl border border-slate-200/70 bg-white p-5 shadow-soft">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-muted">Saldo Kas Bersih</span>
            <div className="grid h-8 w-8 place-items-center rounded-lg bg-sky-50 text-sky-600">
              <Zap size={16} />
            </div>
          </div>
          <p className="mt-2 text-2xl font-extrabold text-sky-900">{money(analytics.netBalance)}</p>
          <p className="mt-2 text-[11px] text-emerald-600 font-semibold">Kas siap disalurkan</p>
        </div>

        <div className="rounded-2xl border border-slate-200/70 bg-white p-5 shadow-soft">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-muted">Donatur Terdata</span>
            <div className="grid h-8 w-8 place-items-center rounded-lg bg-purple-50 text-purple-600">
              <Users size={16} />
            </div>
          </div>
          <p className="mt-2 text-2xl font-extrabold text-purple-900">{analytics.uniqueDonors}</p>
          <p className="mt-2 text-[11px] text-muted">{analytics.totalTransactions} Total transaksi</p>
        </div>
      </div>

      {/* Analytics Charts Grid */}
      <div className="grid gap-6 lg:grid-cols-3">
        {/* Trend Bar Chart */}
        <div className="lg:col-span-2 rounded-2xl border border-slate-200/70 bg-white p-5 shadow-soft">
          <div className="flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between border-b border-slate-100 pb-4">
            <div>
              <h3 className="text-sm font-extrabold text-ink">Tren Finansial Bulanan</h3>
              <p className="text-xs text-muted">Perbandingan donasi masuk terverifikasi vs penyaluran dana (6 bulan terakhir)</p>
            </div>
            <div className="flex items-center gap-4 text-xs">
              <span className="flex items-center gap-1.5 font-semibold text-slate-700">
                <span className="h-2.5 w-2.5 rounded-sm bg-forest" /> Donasi Masuk
              </span>
              <span className="flex items-center gap-1.5 font-semibold text-slate-700">
                <span className="h-2.5 w-2.5 rounded-sm bg-blue-500" /> Penyaluran
              </span>
            </div>
          </div>

          <div className="mt-6 flex h-60 items-end justify-between gap-3 pt-4 px-2">
            {monthlyData.map((d) => {
              const inHeight = Math.max(Math.round((d.in / maxVal) * 100), 12)
              const outHeight = Math.max(Math.round((d.out / maxVal) * 100), 12)
              return (
                <div key={d.month} className="flex flex-1 flex-col items-center gap-2">
                  <div className="flex w-full items-end justify-center gap-1.5 h-44">
                    {/* Bar In */}
                    <div
                      title={`Donasi Masuk: ${money(d.in)}`}
                      className="w-1/2 max-w-[26px] rounded-t-lg bg-forest transition-all hover:opacity-85"
                      style={{ height: `${inHeight}%` }}
                    />
                    {/* Bar Out */}
                    <div
                      title={`Penyaluran: ${money(d.out)}`}
                      className="w-1/2 max-w-[26px] rounded-t-lg bg-blue-500 transition-all hover:opacity-85"
                      style={{ height: `${outHeight}%` }}
                    />
                  </div>
                  <span className="text-[11px] font-bold text-slate-600">{d.month}</span>
                </div>
              )
            })}
          </div>
        </div>

        {/* Category Breakdown */}
        <div className="rounded-2xl border border-slate-200/70 bg-white p-5 shadow-soft flex flex-col justify-between">
          <div>
            <div className="border-b border-slate-100 pb-3">
              <h3 className="text-sm font-extrabold text-ink">Distribusi Kategori Program</h3>
              <p className="text-xs text-muted">Proporsi kampanye berdasarkan pilar sedekah</p>
            </div>

            <div className="mt-4 space-y-3.5">
              {categoryStats.map((cat) => (
                <div key={cat.name} className="space-y-1">
                  <div className="flex justify-between text-xs font-semibold">
                    <span className="text-slate-800">{cat.name}</span>
                    <span className="text-muted">{cat.count} Program ({money(cat.collected)})</span>
                  </div>
                  <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100">
                    <div
                      className={`h-full rounded-full ${cat.color}`}
                      style={{ width: `${Math.max(cat.percentage, 10)}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="mt-4 rounded-xl bg-slate-50 p-3 text-xs text-muted">
            <span className="font-bold text-slate-700">Kanal Pembayaran Terverifikasi:</span> {paymentSummaryText}.
          </div>
        </div>
      </div>

      {/* Recent Urgent Queue & Priority Campaigns */}
      <div className="grid gap-6 lg:grid-cols-2">
        {/* Pending Donations Queue */}
        <div className="rounded-2xl border border-slate-200/70 bg-white p-5 shadow-soft">
          <div className="flex items-center justify-between border-b border-slate-100 pb-3">
            <div>
              <h3 className="text-sm font-extrabold text-ink">Antrean Verifikasi Donasi</h3>
              <p className="text-xs text-muted">Transaksi baru yang membutuhkan konfirmasi</p>
            </div>
            <button
              type="button"
              onClick={() => navigate('/admin/transaksi')}
              className="text-xs font-bold text-forest hover:underline"
            >
              Buka Semua Transaksi →
            </button>
          </div>

          <div className="mt-3 divide-y divide-slate-100 text-xs">
            {donations.filter((d) => d.status === 'Menunggu').slice(0, 3).map((d) => (
              <div key={d.id} className="flex items-center justify-between py-2.5">
                <div>
                  <p className="font-bold text-ink">{d.donor}</p>
                  <p className="text-[11px] text-muted">{d.program} · {d.method}</p>
                </div>
                <div className="flex items-center gap-2">
                  <span className="font-extrabold text-forest">{money(d.amount)}</span>
                  <button
                    type="button"
                    onClick={() => onVerifyDonation(d.id, 'Terverifikasi')}
                    className="rounded-lg bg-emerald-50 px-2.5 py-1 text-[11px] font-bold text-emerald-700 hover:bg-emerald-100"
                  >
                    Setujui
                  </button>
                </div>
              </div>
            ))}
            {donations.filter((d) => d.status === 'Menunggu').length === 0 && (
              <p className="py-6 text-center text-xs text-muted">
                Semua donasi telah diverifikasi. Antrean bersih!
              </p>
            )}
          </div>
        </div>

        {/* Priority Programs */}
        <div className="rounded-2xl border border-slate-200/70 bg-white p-5 shadow-soft">
          <div className="flex items-center justify-between border-b border-slate-100 pb-3">
            <div>
              <h3 className="text-sm font-extrabold text-ink">Kampanye Sedekah Prioritas</h3>
              <p className="text-xs text-muted">Program yang mendekati target capaian</p>
            </div>
            <button
              type="button"
              onClick={() => navigate('/admin/program')}
              className="text-xs font-bold text-forest hover:underline"
            >
              Kelola Program →
            </button>
          </div>

          <div className="mt-3 space-y-3">
            {programs.slice(0, 3).map((p) => {
              const pct = Math.min(Math.round(((p.collected || 0) / (p.target || 1)) * 100), 100)
              return (
                <div key={p.id} className="rounded-xl border border-slate-100 p-3 bg-slate-50/50">
                  <div className="flex items-start justify-between">
                    <div>
                      <p className="font-bold text-xs text-ink">{p.title}</p>
                      <p className="text-[11px] text-muted">
                        {p.category} · {p.isUnlimited ? 'Tanpa Batas' : `${p.days ?? 0} hari tersisa`}
                      </p>
                    </div>
                    <span className="text-xs font-bold text-forest">{pct}%</span>
                  </div>
                  <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-slate-200">
                    <div className="h-full bg-forest" style={{ width: `${pct}%` }} />
                  </div>
                  <div className="mt-1.5 flex justify-between text-[10px] text-muted">
                    <span>Terkumpul: {money(p.collected)}</span>
                    <span>Target: {money(p.target)}</span>
                  </div>
                </div>
              )
            })}
          </div>
        </div>
      </div>

      {/* Super Admin: Laporan Lintas Admin & Manajemen Tugas */}
      <div className="grid gap-5 lg:grid-cols-2">
        <div className="rounded-2xl border border-purple-200/80 bg-white p-5 shadow-soft">
          <div className="flex items-center justify-between border-b border-slate-100 pb-3">
            <div>
              <h3 className="text-sm font-extrabold text-ink flex items-center gap-1.5">
                <ShieldCheck size={15} className="text-purple-600" />
                Laporan Lintas Admin (Super Admin)
              </h3>
              <p className="text-xs text-muted">Ringkasan kinerja Admin Sedekah &amp; Admin Konten</p>
            </div>
            <span className="rounded-full bg-purple-50 px-2.5 py-0.5 text-[10px] font-bold text-purple-700">
              {users.length} Pengurus
            </span>
          </div>

          <div className="mt-4 grid gap-3 sm:grid-cols-2 text-xs">
            <div className="rounded-xl border border-emerald-100 bg-emerald-50/40 p-3">
              <p className="font-extrabold text-emerald-900">Divisi Admin Sedekah</p>
              <p className="mt-1 text-slate-600">
                Terverifikasi: <strong>{money(crossReport?.financeSummary?.verifiedDonationsTotal ?? analytics.totalVerifiedIn)}</strong>
              </p>
              <p className="text-slate-600">
                Tersalurkan: <strong>{money(crossReport?.financeSummary?.distributedTotal ?? analytics.totalDistributed)}</strong>
              </p>
              <p className="text-slate-600">
                Antrean: <strong>{crossReport?.financeSummary?.pendingDonationsCount ?? analytics.pendingCount} transaksi</strong>
              </p>
            </div>

            <div className="rounded-xl border border-blue-100 bg-blue-50/40 p-3">
              <p className="font-extrabold text-blue-900">Divisi Admin Konten</p>
              <p className="mt-1 text-slate-600">
                Program: <strong>{crossReport?.contentSummary?.totalPrograms ?? programs.length}</strong> ({crossReport?.contentSummary?.unlimitedPrograms ?? programs.filter((p) => p.isUnlimited).length} tanpa batas)
              </p>
              <p className="text-slate-600">
                Berita Dipublikasi: <strong>{crossReport?.contentSummary?.publishedArticles ?? 0}</strong>
              </p>
              <p className="text-slate-600">
                Galeri Kegiatan: <strong>{crossReport?.contentSummary?.totalActivities ?? 0}</strong>
              </p>
            </div>
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200/70 bg-white p-5 shadow-soft">
          <div className="border-b border-slate-100 pb-3">
            <h3 className="text-sm font-extrabold text-ink">Penugasan Admin Lintas Divisi</h3>
            <p className="text-xs text-muted">Buat dan pantau status tugas untuk Admin Sedekah / Konten</p>
          </div>

          <form onSubmit={handleCreateTask} className="mt-3 flex flex-col sm:flex-row gap-2 text-xs">
            <input
              type="text"
              value={newTaskTitle}
              onChange={(e) => setNewTaskTitle(e.target.value)}
              placeholder="Judul tugas baru..."
              className="flex-1 rounded-xl border border-slate-200 px-3 py-2 outline-none focus:border-forest"
            />
            <select
              value={newTaskTargetRole}
              onChange={(e) => setNewTaskTargetRole(e.target.value)}
              className="rounded-xl border border-slate-200 px-2.5 py-2 outline-none focus:border-forest"
            >
              <option value="Admin Sedekah">Admin Sedekah</option>
              <option value="Admin Konten">Admin Konten</option>
            </select>
            <button
              type="submit"
              className="inline-flex items-center justify-center gap-1 rounded-xl bg-forest px-3 py-2 font-bold text-white hover:bg-forest/90"
            >
              <Plus size={14} /> Tambah
            </button>
          </form>

          <div className="mt-3 space-y-2 max-h-48 overflow-y-auto">
            {adminTasks.length === 0 ? (
              <p className="text-xs text-muted py-3 text-center">Belum ada tugas admin aktif.</p>
            ) : (
              adminTasks.map((t) => (
                <div
                  key={t.id}
                  className="flex items-center justify-between gap-2 rounded-xl border border-slate-100 bg-slate-50/70 px-3 py-2 text-xs"
                >
                  <div className="min-w-0">
                    <p className="font-bold text-ink truncate">{t.title}</p>
                    <p className="text-[10px] text-muted">{t.assignedRole || t.assignedToName || 'Umum'} · Prioritas {t.priority}</p>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => handleCycleTaskStatus(t)}
                      className="rounded-lg bg-white border border-slate-200 px-2 py-1 text-[10px] font-bold text-slate-700 hover:border-forest"
                    >
                      {t.status}
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDeleteTask(t.id)}
                      className="rounded-lg p-1 text-rose-500 hover:bg-rose-50"
                      title="Hapus tugas"
                    >
                      <Trash2 size={13} />
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  )
}
