import { getAdminTaskCounts, findAllAdminTasks } from '../repositories/adminTaskRepository.js';
import {
  getCategoryBreakdown,
  getContentAggregates,
  getFinanceAggregates,
  getPublicOverviewData,
} from '../repositories/dashboardRepository.js';
import { findAllUsers } from '../repositories/userRepository.js';

function mergeMonthlyCashflow(inflows, outflows) {
  const map = new Map();

  for (const row of inflows) {
    map.set(row.month_key, {
      month: row.month_key,
      inflow: Number(row.total_in || 0),
      outflow: 0,
    });
  }

  for (const row of outflows) {
    const existing = map.get(row.month_key) || {
      month: row.month_key,
      inflow: 0,
      outflow: 0,
    };
    existing.outflow = Number(row.total_out || 0);
    map.set(row.month_key, existing);
  }

  return Array.from(map.values()).sort((a, b) => a.month.localeCompare(b.month));
}

/**
 * Dashboard Keuangan khusus Admin Sedekah.
 */
export async function getFinanceDashboard() {
  const agg = await getFinanceAggregates();
  const totalVerifiedIn = Number(agg.donationTotals.total_verified_in || 0);
  const totalDistributed = Number(agg.distributionTotals.total_distributed || 0);
  const netBalance = totalVerifiedIn - totalDistributed;
  const absorptionRatio =
    totalVerifiedIn > 0
      ? Math.round((totalDistributed / totalVerifiedIn) * 1000) / 10
      : 0;

  return {
    totalVerifiedIn,
    pendingAmount: Number(agg.donationTotals.pending_amount || 0),
    pendingCount: Number(agg.donationTotals.pending_count || 0),
    verifiedCount: Number(agg.donationTotals.verified_count || 0),
    rejectedCount: Number(agg.donationTotals.rejected_count || 0),
    totalDistributed,
    totalBeneficiaries: Number(agg.distributionTotals.total_beneficiaries || 0),
    distributionsCount: Number(agg.distributionTotals.distributions_count || 0),
    netBalance,
    absorptionRatio,
    recentPendingDonations: agg.recentPending.map((d) => ({
      id: d.id,
      programId: d.program_id,
      program: d.program_title || '-',
      donor: d.donor_name,
      phone: d.donor_phone || '-',
      isAnonymous: Boolean(d.is_anonymous),
      amount: Number(d.amount || 0),
      date: d.transaction_date,
      method: d.payment_method,
      channel: d.channel_id,
      gatewayRef: d.gateway_ref,
      gatewayStatus: d.gateway_status,
      status: d.donation_status,
      notes: d.notes_text || '',
    })),
    channelBreakdown: agg.channelBreakdown.map((c) => ({
      channelId: c.channel_id,
      method: c.payment_method,
      transactionsCount: Number(c.total_transactions || 0),
      verifiedAmount: Number(c.verified_amount || 0),
    })),
    monthlyCashflow: mergeMonthlyCashflow(agg.monthlyInflow, agg.monthlyOutflow),
  };
}

/**
 * Dashboard Konten khusus Admin Konten.
 */
export async function getContentDashboard() {
  const agg = await getContentAggregates();

  return {
    activeProgramsCount: Number(agg.programStats.active_programs || 0),
    achievedProgramsCount: Number(agg.programStats.achieved_programs || 0),
    totalProgramsCount: Number(agg.programStats.total_programs || 0),
    totalProgramDonors: Number(agg.programStats.total_program_donors || 0),
    publishedArticlesCount: Number(agg.articleStats.published_articles || 0),
    draftArticlesCount: Number(agg.articleStats.draft_articles || 0),
    totalArticlesCount: Number(agg.articleStats.total_articles || 0),
    totalArticleViews: Number(agg.articleStats.total_article_views || 0),
    galleryPhotosCount: Number(agg.activityStats.active_gallery_photos || 0),
    totalActivitiesCount: Number(agg.activityStats.total_activities || 0),
    programProgress: agg.programProgress.map((p) => {
      const target = Number(p.target_amount || 0);
      const collected = Number(p.collected_amount || 0);
      const progressPercent =
        target > 0 ? Math.min(100, Math.round((collected / target) * 1000) / 10) : 0;
      return {
        id: p.id,
        title: p.title,
        category: p.category,
        target,
        collected,
        days: p.is_unlimited ? null : p.days_remaining !== null ? Number(p.days_remaining) : null,
        isUnlimited: Boolean(p.is_unlimited),
        startDate: p.start_date ? new Date(p.start_date).toISOString().slice(0, 10) : null,
        endDate: p.end_date ? new Date(p.end_date).toISOString().slice(0, 10) : null,
        status: p.program_status,
        donors: Number(p.donors_count || 0),
        image: p.image_url,
        progressPercent,
      };
    }),
  };
}

/**
 * Dashboard Analitik Gabungan untuk seluruh pengurus.
 */
export async function getExecutiveAnalytics() {
  const [financeAgg, contentAgg, categories] = await Promise.all([
    getFinanceAggregates(),
    getContentAggregates(),
    getCategoryBreakdown(),
  ]);

  const totalVerifiedIn = Number(financeAgg.donationTotals.total_verified_in || 0);
  const totalDistributed = Number(financeAgg.distributionTotals.total_distributed || 0);

  return {
    summary: {
      totalVerifiedIn,
      totalDistributed,
      netBalance: totalVerifiedIn - totalDistributed,
      pendingCount: Number(financeAgg.donationTotals.pending_count || 0),
      activeProgramsCount: Number(contentAgg.programStats.active_programs || 0),
      totalDonorsCount: Number(contentAgg.programStats.total_program_donors || 0),
      totalBeneficiaries: Number(
        financeAgg.distributionTotals.total_beneficiaries || 0
      ),
    },
    monthlyCashflow: mergeMonthlyCashflow(
      financeAgg.monthlyInflow,
      financeAgg.monthlyOutflow
    ),
    categoryBreakdown: categories.map((cat) => ({
      category: cat.category,
      programsCount: Number(cat.programs_count || 0),
      targetAmount: Number(cat.target_amount || 0),
      collectedAmount: Number(cat.collected_amount || 0),
      donorsCount: Number(cat.donors_count || 0),
    })),
    channelBreakdown: financeAgg.channelBreakdown.map((c) => ({
      channelId: c.channel_id,
      method: c.payment_method,
      transactionsCount: Number(c.total_transactions || 0),
      verifiedAmount: Number(c.verified_amount || 0),
    })),
  };
}

/**
 * Data ringkasan publik untuk Landing Page (stats, organisasi, kanal bayar, FAQ).
 */
export async function getPublicOverview() {
  const raw = await getPublicOverviewData();

  const organization = {};
  for (const cfg of raw.configs) {
    organization[cfg.config_key] = cfg.config_value;
  }

  return {
    stats: {
      totalCollected: Number(raw.programAggregate.total_collected || 0),
      totalDistributed: Number(raw.distributionAggregate.total_distributed || 0),
      totalBeneficiaries: Number(raw.distributionAggregate.total_beneficiaries || 0),
      totalDonors: Number(raw.programAggregate.total_donors || 0),
      activeProgramsCount: Number(raw.programAggregate.active_programs_count || 0),
    },
    organization,
    paymentChannels: raw.paymentChannels.map((ch) => ({
      id: ch.id,
      name: ch.channel_name,
      type: ch.channel_type,
      fee: ch.fee_label,
      provider: ch.provider_name,
      settlement: ch.settlement_mode,
      status: ch.channel_status,
      icon: ch.icon_name,
    })),
    faqs: raw.faqs.map((f) => ({
      id: f.id,
      q: f.question_text,
      a: f.answer_text,
    })),
  };
}

/**
 * Laporan Lintas Admin khusus Super Admin (gabungan KPI keuangan, konten, pengurus, dan tugas admin).
 */
export async function getCrossAdminReport() {
  const [analytics, taskCounts, tasks, users] = await Promise.all([
    getExecutiveAnalytics(),
    getAdminTaskCounts(),
    findAllAdminTasks(),
    findAllUsers(),
  ]);

  return {
    ...analytics,
    adminsOverview: {
      totalAdmins: users.length,
      activeAdmins: users.filter((u) => u.account_status === 'Aktif').length,
      byRole: users.reduce((acc, u) => {
        acc[u.user_role] = (acc[u.user_role] || 0) + 1;
        return acc;
      }, {}),
    },
    tasksSummary: {
      totalTasks: Number(taskCounts?.total_tasks || 0),
      newTasks: Number(taskCounts?.new_tasks || 0),
      inProgressTasks: Number(taskCounts?.in_progress_tasks || 0),
      completedTasks: Number(taskCounts?.completed_tasks || 0),
    },
    recentTasks: tasks.slice(0, 10).map((t) => ({
      id: t.id,
      title: t.title,
      assignedTo: t.assigned_to,
      assignedToName: t.assigned_to_name,
      assignedRole: t.assigned_role,
      priority: t.priority,
      status: t.task_status,
      dueDate: t.due_date,
    })),
  };
}
