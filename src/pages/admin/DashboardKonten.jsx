import React, { useEffect, useState } from 'react';
import { BookOpen, Eye, HeartHandshake, Image } from 'lucide-react';
import { dashboardApi, publicApi } from '../../services/api';

export default function DashboardKonten() {
  const [contentStats, setContentStats] = useState(null);
  const [articles, setArticles] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    Promise.all([dashboardApi.content(), publicApi.articles()])
      .then(([cntRes, artRes]) => {
        if (cancelled) return;
        setContentStats(cntRes.data || null);
        setArticles((artRes.data || []).slice(0, 5));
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
      label: 'Program Aktif',
      value: String(contentStats?.activeProgramsCount ?? 0),
      sub: `Total ${contentStats?.totalProgramsCount ?? 0} program donasi`,
      icon: HeartHandshake,
      color: 'text-emerald-600',
      bg: 'bg-emerald-50',
    },
    {
      label: 'Berita Terbit',
      value: String(contentStats?.publishedArticlesCount ?? 0),
      sub: `${contentStats?.draftArticlesCount ?? 0} artikel masih draft`,
      icon: BookOpen,
      color: 'text-sky-600',
      bg: 'bg-sky-50',
    },
    {
      label: 'Foto Galeri',
      value: String(contentStats?.galleryPhotosCount ?? 0),
      sub: 'Dokumentasi kegiatan aktif',
      icon: Image,
      color: 'text-violet-600',
      bg: 'bg-violet-50',
    },
    {
      label: 'Total Tayangan Artikel',
      value: Number(contentStats?.totalArticleViews ?? 0).toLocaleString('id-ID'),
      sub: 'Akumulasi pembaca berita & cerita',
      icon: Eye,
      color: 'text-rose-600',
      bg: 'bg-rose-50',
    },
  ];

  const programProgress = contentStats?.programProgress || [];

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-black text-ink">Dashboard Konten</h2>
        <p className="text-xs text-muted mt-0.5">
          {loading
            ? 'Memuat statistik publikasi real-time dari server...'
            : 'Statistik publikasi program, artikel, dan galeri kegiatan real-time'}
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

      <div className="rounded-2xl border border-slate-100 bg-white p-5 shadow-sm">
        <p className="mb-3 text-sm font-bold text-ink">Progres Kampanye Program</p>
        <div className="space-y-2">
          {programProgress.map((p) => (
            <div key={p.id} className="rounded-xl bg-slate-50 px-4 py-3">
              <div className="flex items-center justify-between mb-1.5">
                <span className="text-xs font-semibold text-ink">{p.title}</span>
                <span className="text-[10px] font-bold text-emerald-600 bg-emerald-100 rounded-full px-2 py-0.5">
                  {p.status}
                </span>
              </div>
              <div className="h-1.5 w-full rounded-full bg-slate-200">
                <div
                  className="h-1.5 rounded-full bg-gradient-to-r from-forest to-emerald-400"
                  style={{ width: `${p.progressPercent}%` }}
                />
              </div>
              <p className="mt-1 text-[10px] text-muted">
                {p.progressPercent}% terkumpul · {p.donors} donatur
              </p>
            </div>
          ))}
        </div>
      </div>

      <div className="rounded-2xl border border-slate-100 bg-white p-5 shadow-sm">
        <p className="mb-3 text-sm font-bold text-ink">Berita &amp; Artikel Terbaru</p>
        <div className="space-y-2">
          {articles.map((b) => (
            <div
              key={b.id}
              className="flex items-center justify-between rounded-xl bg-slate-50 px-4 py-2.5 text-xs"
            >
              <span className="font-semibold text-ink">{b.title}</span>
              <span className="text-muted whitespace-nowrap ml-4">
                {b.date} · {b.status}
              </span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
