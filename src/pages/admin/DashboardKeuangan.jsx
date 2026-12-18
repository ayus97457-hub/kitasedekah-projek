import React, { useEffect, useState } from 'react';
import {
  AlertCircle,
  BarChart3,
  CheckCircle2,
  Clock,
  TrendingUp,
  Wallet,
} from 'lucide-react';
import { rupiah } from '../../data';
import { dashboardApi, donationApi } from '../../services/api';

const money = (n) => rupiah(Number(n || 0)).replace(',00', '');

export default function DashboardKeuangan() {
  const [finance, setFinance] = useState(null);
  const [recentDonations, setRecentDonations] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    Promise.all([dashboardApi.finance(), donationApi.list()])
      .then(([finRes, donRes]) => {
        if (cancelled) return;
        setFinance(finRes.data || null);
        setRecentDonations((donRes.data || []).slice(0, 6));
      })
      .catch(() => {})
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const stats = [
    {
      label: 'Total Dana Masuk',
      value: money(finance?.totalVerifiedIn ?? 0),
      sub: `${finance?.verifiedCount ?? 0} transaksi terverifikasi`,
      icon: Wallet,
      color: 'text-emerald-600',
      bg: 'bg-emerald-50',
    },
    {
      label: 'Transaksi Pending',
      value: String(finance?.pendingCount ?? 0),
      sub: `Nominal menunggu: ${money(finance?.pendingAmount ?? 0)}`,
      icon: Clock,
      color: 'text-amber-600',
      bg: 'bg-amber-50',
    },
    {
      label: 'Dana Tersalurkan',
      value: money(finance?.totalDistributed ?? 0),
      sub: `${finance?.distributionsCount ?? 0} penyaluran (${finance?.totalBeneficiaries ?? 0} penerima)`,
      icon: TrendingUp,
      color: 'text-sky-600',
      bg: 'bg-sky-50',
    },
    {
      label: 'Rasio Penyerapan',
      value: `${finance?.absorptionRatio ?? 0}%`,
      sub: 'Rasio penyaluran terhadap donasi terverifikasi',
      icon: BarChart3,
      color: 'text-violet-600',
      bg: 'bg-violet-50',
    },
  ];

  const channels = finance?.channelBreakdown || [];
  const maxChannelAmount = Math.max(
    ...channels.map((c) => Number(c.verifiedAmount || 0)),
    1
  );

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-black text-ink">Dashboard Keuangan</h2>
        <p className="text-xs text-muted mt-0.5">
          {loading
            ? 'Memuat ringkasan keuangan real-time dari server...'
            : 'Ringkasan kas masuk, antrean verifikasi, dan penyaluran real-time'}
        </p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {stats.map((s) => {
          const Icon = s.icon;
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
          );
        })}
      </div>

      <div className="rounded-2xl border border-slate-100 bg-white p-6 shadow-sm">
        <p className="mb-1 text-sm font-bold text-ink">Distribusi Kanal Pembayaran</p>
        <p className="text-xs text-muted mb-4">
          Nominal terverifikasi berdasarkan metode pembayaran
        </p>
        {channels.length === 0 ? (
          <p className="text-xs text-muted">Belum ada data transaksi per kanal.</p>
        ) : (
          <div className="space-y-3">
            {channels.map((c) => {
              const pct = Math.round(
                (Number(c.verifiedAmount || 0) / maxChannelAmount) * 100
              );
              return (
                <div key={c.method} className="space-y-1">
                  <div className="flex justify-between text-xs">
                    <span className="font-semibold text-ink">
                      {c.method} ({c.transactionsCount} trx)
                    </span>
                    <span className="font-bold text-forest">
                      {money(c.verifiedAmount)}
                    </span>
                  </div>
                  <div className="h-2 w-full rounded-full bg-slate-100">
                    <div
                      className="h-2 rounded-full bg-gradient-to-r from-forest to-emerald-400"
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      <div className="rounded-2xl border border-slate-100 bg-white p-5 shadow-sm">
        <p className="mb-3 text-sm font-bold text-ink">Transaksi Terbaru</p>
        <div className="space-y-2">
          {recentDonations.map((tx) => (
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
                <span className="font-bold text-ink">{money(tx.amount)}</span>
                <span
                  className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                    tx.status === 'Terverifikasi'
                      ? 'bg-emerald-100 text-emerald-700'
                      : tx.status === 'Ditolak'
                        ? 'bg-rose-100 text-rose-700'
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
    </div>
  );
}
