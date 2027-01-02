import { pool } from '../config/db.js';

/**
 * Mengambil agregasi keuangan untuk Dashboard Keuangan & Analitik.
 */
export async function getFinanceAggregates() {
  const [[donationTotals]] = await pool.execute(
    `SELECT
       COALESCE(SUM(CASE WHEN donation_status = 'Terverifikasi' THEN amount ELSE 0 END), 0) AS total_verified_in,
       COALESCE(SUM(CASE WHEN donation_status = 'Menunggu' THEN amount ELSE 0 END), 0) AS pending_amount,
       COUNT(CASE WHEN donation_status = 'Menunggu' THEN 1 END) AS pending_count,
       COUNT(CASE WHEN donation_status = 'Terverifikasi' THEN 1 END) AS verified_count,
       COUNT(CASE WHEN donation_status = 'Ditolak' THEN 1 END) AS rejected_count
     FROM donations`
  );

  const [[distributionTotals]] = await pool.execute(
    `SELECT
       COALESCE(SUM(CASE WHEN distribution_status = 'Tersalurkan' THEN amount ELSE 0 END), 0) AS total_distributed,
       COALESCE(SUM(CASE WHEN distribution_status = 'Tersalurkan' THEN beneficiary_count ELSE 0 END), 0) AS total_beneficiaries,
       COUNT(CASE WHEN distribution_status = 'Tersalurkan' THEN 1 END) AS distributions_count
     FROM distributions`
  );

  const [recentPending] = await pool.execute(
    `SELECT d.id, d.program_id, p.title AS program_title, d.donor_name, d.donor_phone,
            d.is_anonymous, d.amount, d.transaction_date, d.payment_method,
            d.channel_id, d.gateway_ref, d.gateway_status, d.donation_status, d.notes_text
     FROM donations d
     LEFT JOIN programs p ON p.id = d.program_id
     WHERE d.donation_status = 'Menunggu'
     ORDER BY d.transaction_date DESC
     LIMIT 10`
  );

  const [channelBreakdown] = await pool.execute(
    `SELECT
       COALESCE(channel_id, 'manual') AS channel_id,
       payment_method,
       COUNT(*) AS total_transactions,
       COALESCE(SUM(CASE WHEN donation_status = 'Terverifikasi' THEN amount ELSE 0 END), 0) AS verified_amount
     FROM donations
     GROUP BY COALESCE(channel_id, 'manual'), payment_method
     ORDER BY verified_amount DESC`
  );

  const [monthlyInflow] = await pool.execute(
    `SELECT DATE_FORMAT(transaction_date, '%Y-%m') AS month_key,
            COALESCE(SUM(amount), 0) AS total_in
     FROM donations
     WHERE donation_status = 'Terverifikasi'
     GROUP BY DATE_FORMAT(transaction_date, '%Y-%m')
     ORDER BY month_key ASC`
  );

  const [monthlyOutflow] = await pool.execute(
    `SELECT DATE_FORMAT(distribution_date, '%Y-%m') AS month_key,
            COALESCE(SUM(amount), 0) AS total_out
     FROM distributions
     WHERE distribution_status = 'Tersalurkan'
     GROUP BY DATE_FORMAT(distribution_date, '%Y-%m')
     ORDER BY month_key ASC`
  );

  return {
    donationTotals,
    distributionTotals,
    recentPending,
    channelBreakdown,
    monthlyInflow,
    monthlyOutflow,
  };
}

/**
 * Mengambil agregasi konten untuk Dashboard Konten.
 */
export async function getContentAggregates() {
  const [[programStats]] = await pool.execute(
    `SELECT
       COUNT(*) AS total_programs,
       COUNT(CASE WHEN program_status = 'Aktif' THEN 1 END) AS active_programs,
       COUNT(CASE WHEN program_status = 'Tercapai' THEN 1 END) AS achieved_programs,
       COALESCE(SUM(donors_count), 0) AS total_program_donors
     FROM programs`
  );

  const [[articleStats]] = await pool.execute(
    `SELECT
       COUNT(*) AS total_articles,
       COUNT(CASE WHEN article_status = 'Terbit' THEN 1 END) AS published_articles,
       COUNT(CASE WHEN article_status = 'Draft' THEN 1 END) AS draft_articles,
       COALESCE(SUM(view_count), 0) AS total_article_views
     FROM articles`
  );

  const [[activityStats]] = await pool.execute(
    `SELECT
       COUNT(*) AS total_activities,
       COUNT(CASE WHEN activity_status = 'Aktif' THEN 1 END) AS active_gallery_photos
     FROM activities`
  );

  const [programProgress] = await pool.execute(
    `SELECT p.id, p.title, p.category, p.target_amount,
            COALESCE(don.collected_amount, 0) AS collected_amount,
            p.days_remaining, p.is_unlimited, p.start_date, p.end_date,
            p.program_status,
            COALESCE(don.donors_count, 0) AS donors_count,
            p.image_url
     FROM programs p
     LEFT JOIN (
       SELECT program_id,
              COALESCE(SUM(amount), 0) AS collected_amount,
              COUNT(*) AS donors_count
       FROM donations
       WHERE donation_status = 'Terverifikasi'
       GROUP BY program_id
     ) don ON don.program_id = p.id
     ORDER BY p.created_at DESC, p.id ASC`
  );

  return {
    programStats,
    articleStats,
    activityStats,
    programProgress,
  };
}

/**
 * Mengambil agregasi kategori program untuk analitik eksekutif.
 */
export async function getCategoryBreakdown() {
  const [rows] = await pool.execute(
    `SELECT category,
            COUNT(*) AS programs_count,
            COALESCE(SUM(target_amount), 0) AS target_amount,
            COALESCE(SUM(collected_amount), 0) AS collected_amount,
            COALESCE(SUM(donors_count), 0) AS donors_count
     FROM programs
     GROUP BY category
     ORDER BY collected_amount DESC`
  );
  return rows;
}

/**
 * Mengambil data ringkasan publik (stats, platform_configs, payment_channels, faqs).
 */
export async function getPublicOverviewData() {
  const [[programAggregate]] = await pool.execute(
    `SELECT
       COALESCE(SUM(collected_amount), 0) AS total_collected,
       COALESCE(SUM(donors_count), 0) AS total_donors,
       COUNT(CASE WHEN program_status = 'Aktif' THEN 1 END) AS active_programs_count
     FROM programs`
  );

  const [[distributionAggregate]] = await pool.execute(
    `SELECT
       COALESCE(SUM(CASE WHEN distribution_status = 'Tersalurkan' THEN amount ELSE 0 END), 0) AS total_distributed,
       COALESCE(SUM(CASE WHEN distribution_status = 'Tersalurkan' THEN beneficiary_count ELSE 0 END), 0) AS total_beneficiaries
     FROM distributions`
  );

  const [configs] = await pool.execute(
    `SELECT config_key, config_value, config_group
     FROM platform_configs
     WHERE config_group = 'organization'`
  );

  const [paymentChannels] = await pool.execute(
    `SELECT id, channel_name, channel_type, fee_label, provider_name,
            settlement_mode, channel_status, icon_name
     FROM payment_channels
     ORDER BY sort_order ASC, id ASC`
  );

  const [faqs] = await pool.execute(
    `SELECT id, question_text, answer_text
     FROM faqs
     WHERE is_active = 1
     ORDER BY sort_order ASC, id ASC`
  );

  return {
    programAggregate,
    distributionAggregate,
    configs,
    paymentChannels,
    faqs,
  };
}
