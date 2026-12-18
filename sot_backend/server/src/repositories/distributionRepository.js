import { pool } from '../config/db.js';

const DISTRIBUTION_SELECT = `
  SELECT d.id, d.program_id, p.title AS program_title, p.category AS program_category,
         d.recipient_name, d.mustahik_category, d.bast_ref, d.beneficiary_count,
         d.amount, d.distribution_date, d.distribution_status,
         d.documentation_url, d.notes_text, d.validated_by, d.created_by,
         d.created_at, d.updated_at
  FROM distributions d
  LEFT JOIN programs p ON p.id = d.program_id
`;

export async function findAllDistributions({ programId, category, q } = {}) {
  const conditions = [];
  const params = [];

  if (programId && programId !== 'Semua') {
    conditions.push('d.program_id = ?');
    params.push(programId);
  }
  if (category && category !== 'Semua' && category !== 'Semua Kategori') {
    conditions.push('d.mustahik_category = ?');
    params.push(category);
  }
  if (q && q.trim() !== '') {
    const like = `%${q.trim()}%`;
    conditions.push(
      '(d.id LIKE ? OR d.bast_ref LIKE ? OR d.recipient_name LIKE ? OR d.mustahik_category LIKE ? OR p.title LIKE ? OR d.notes_text LIKE ?)'
    );
    params.push(like, like, like, like, like, like);
  }

  const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
  const [rows] = await pool.execute(
    `${DISTRIBUTION_SELECT}
     ${whereClause}
     ORDER BY d.distribution_date DESC, d.created_at DESC`,
    params
  );
  return rows;
}

export async function findDistributionById(id, conn = null) {
  const executor = conn || pool;
  const [rows] = await executor.execute(
    `${DISTRIBUTION_SELECT}
     WHERE d.id = ?
     LIMIT 1`,
    [id]
  );
  return rows[0] || null;
}

export async function findLastDistributionId(conn = null) {
  const executor = conn || pool;
  const [rows] = await executor.execute(
    `SELECT id
     FROM distributions
     WHERE id LIKE 'SL-%'
     ORDER BY CAST(SUBSTRING_INDEX(id, '-', -1) AS UNSIGNED) DESC
     LIMIT 1`
  );
  return rows[0]?.id || null;
}

export async function getProgramAndGlobalBalanceForUpdate(conn, programId, excludeDistId = null) {
  const [[programTotals]] = await conn.execute(
    'SELECT COALESCE(SUM(collected_amount), 0) AS total_collected FROM programs FOR UPDATE'
  );
  const [[progRow]] = await conn.execute(
    'SELECT id, title, collected_amount FROM programs WHERE id = ? LIMIT 1 FOR UPDATE',
    [programId]
  );

  const distExcludeSql = excludeDistId ? 'AND id <> ?' : '';
  const distParams = excludeDistId ? [excludeDistId] : [];
  const [[globalDist]] = await conn.execute(
    `SELECT COALESCE(SUM(amount), 0) AS total_distributed
     FROM distributions
     WHERE distribution_status = 'Tersalurkan' ${distExcludeSql}`,
    distParams
  );

  const progDistParams = excludeDistId ? [programId, excludeDistId] : [programId];
  const [[progDist]] = await conn.execute(
    `SELECT COALESCE(SUM(amount), 0) AS prog_distributed
     FROM distributions
     WHERE program_id = ? AND distribution_status = 'Tersalurkan' ${distExcludeSql}`,
    progDistParams
  );

  return {
    program: progRow || null,
    globalCollected: Number(programTotals.total_collected || 0),
    globalDistributed: Number(globalDist.total_distributed || 0),
    programCollected: Number(progRow?.collected_amount || 0),
    programDistributed: Number(progDist.prog_distributed || 0),
  };
}

export async function insertDistribution(conn, data) {
  const executor = conn || pool;
  await executor.execute(
    `INSERT INTO distributions (
       id, program_id, recipient_name, mustahik_category, bast_ref,
       beneficiary_count, amount, distribution_date, distribution_status,
       documentation_url, notes_text, validated_by, created_by
     ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      data.id,
      data.program_id,
      data.recipient_name,
      data.mustahik_category,
      data.bast_ref,
      data.beneficiary_count,
      data.amount,
      data.distribution_date,
      data.distribution_status,
      data.documentation_url || null,
      data.notes_text || null,
      data.validated_by,
      data.created_by || null,
    ]
  );
  return findDistributionById(data.id, executor);
}

export async function updateDistributionById(conn, id, fields) {
  const executor = conn || pool;
  await executor.execute(
    `UPDATE distributions
     SET program_id = ?,
         recipient_name = ?,
         mustahik_category = ?,
         beneficiary_count = ?,
         amount = ?,
         distribution_date = ?,
         distribution_status = ?,
         documentation_url = ?,
         notes_text = ?,
         validated_by = ?
     WHERE id = ?`,
    [
      fields.program_id,
      fields.recipient_name,
      fields.mustahik_category,
      fields.beneficiary_count,
      fields.amount,
      fields.distribution_date,
      fields.distribution_status,
      fields.documentation_url || null,
      fields.notes_text || null,
      fields.validated_by,
      id,
    ]
  );
  return findDistributionById(id, executor);
}

export async function deleteDistributionById(id) {
  const [result] = await pool.execute('DELETE FROM distributions WHERE id = ?', [id]);
  return result.affectedRows > 0;
}

export async function getFinancialReportQueries() {
  const [[programAggregate]] = await pool.execute(
    `SELECT COALESCE(SUM(collected_amount), 0) AS total_program_collected
     FROM programs`
  );

  const [[verifiedDonationAggregate]] = await pool.execute(
    `SELECT COALESCE(SUM(amount), 0) AS total_verified_donations
     FROM donations
     WHERE donation_status = 'Terverifikasi'`
  );

  const [[distributionAggregate]] = await pool.execute(
    `SELECT
       COALESCE(SUM(CASE WHEN distribution_status = 'Tersalurkan' THEN amount ELSE 0 END), 0) AS total_distributed,
       COALESCE(SUM(CASE WHEN distribution_status = 'Tersalurkan' THEN beneficiary_count ELSE 0 END), 0) AS total_beneficiaries
     FROM distributions`
  );

  const [programBreakdown] = await pool.execute(
    `SELECT p.id, p.title, p.category, p.program_status, p.target_amount,
            p.collected_amount,
            COALESCE(don.verified_donations, 0) AS verified_donations,
            COALESCE(dist.distributed_amount, 0) AS distributed_amount,
            COALESCE(dist.beneficiaries_count, 0) AS beneficiaries_count
     FROM programs p
     LEFT JOIN (
       SELECT program_id, SUM(amount) AS verified_donations
       FROM donations
       WHERE donation_status = 'Terverifikasi'
       GROUP BY program_id
     ) don ON don.program_id = p.id
     LEFT JOIN (
       SELECT program_id,
              SUM(CASE WHEN distribution_status = 'Tersalurkan' THEN amount ELSE 0 END) AS distributed_amount,
              SUM(CASE WHEN distribution_status = 'Tersalurkan' THEN beneficiary_count ELSE 0 END) AS beneficiaries_count
       FROM distributions
       GROUP BY program_id
     ) dist ON dist.program_id = p.id
     ORDER BY p.created_at DESC, p.id ASC`
  );

  return {
    programAggregate,
    verifiedDonationAggregate,
    distributionAggregate,
    programBreakdown,
  };
}
