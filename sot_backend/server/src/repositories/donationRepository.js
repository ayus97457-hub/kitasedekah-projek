import { pool } from '../config/db.js';

const DONATION_SELECT = `
  SELECT d.id, d.program_id, p.title AS program_title, p.category AS program_category,
         d.donor_id, d.donor_name, d.donor_phone, d.is_anonymous, d.wa_notified,
         d.amount, d.transaction_date, d.payment_method, d.channel_id,
         d.gateway_ref, d.gateway_status, d.donation_status, d.rejection_reason,
         d.proof_image_url, d.notes_text, d.verified_by, d.verified_at,
         d.created_at, d.updated_at
  FROM donations d
  LEFT JOIN programs p ON p.id = d.program_id
`;

export async function findAllDonations({ status, channel, programId, q } = {}) {
  const conditions = [];
  const params = [];

  if (status && status !== 'Semua') {
    conditions.push('d.donation_status = ?');
    params.push(status);
  }
  if (channel && channel !== 'Semua') {
    conditions.push('d.channel_id = ?');
    params.push(channel);
  }
  if (programId && programId !== 'Semua') {
    conditions.push('d.program_id = ?');
    params.push(programId);
  }
  if (q && q.trim() !== '') {
    const like = `%${q.trim()}%`;
    conditions.push(
      '(d.id LIKE ? OR d.donor_name LIKE ? OR d.donor_phone LIKE ? OR d.gateway_ref LIKE ? OR p.title LIKE ?)'
    );
    params.push(like, like, like, like, like);
  }

  const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
  const [rows] = await pool.execute(
    `${DONATION_SELECT}
     ${whereClause}
     ORDER BY d.transaction_date DESC, d.created_at DESC`,
    params
  );
  return rows;
}

export async function findDonationById(id, conn = null) {
  const executor = conn || pool;
  const [rows] = await executor.execute(
    `${DONATION_SELECT}
     WHERE d.id = ?
     LIMIT 1`,
    [id]
  );
  return rows[0] || null;
}

export async function findDonationByIdForUpdate(conn, id) {
  const [rows] = await conn.execute(
    `${DONATION_SELECT}
     WHERE d.id = ?
     LIMIT 1
     FOR UPDATE`,
    [id]
  );
  return rows[0] || null;
}

export async function findDonationByOrderOrRefForUpdate(conn, orderId, gatewayRef) {
  const [rows] = await conn.execute(
    `${DONATION_SELECT}
     WHERE d.id = ? OR d.gateway_ref = ?
     LIMIT 1
     FOR UPDATE`,
    [orderId || '', gatewayRef || '']
  );
  return rows[0] || null;
}

export async function trackDonationsQuery(q) {
  const trimmed = q.trim();
  const like = `%${trimmed}%`;
  const [rows] = await pool.execute(
    `${DONATION_SELECT}
     WHERE d.id = ? OR d.id LIKE ? OR d.donor_name LIKE ? OR d.donor_phone LIKE ?
     ORDER BY d.transaction_date DESC
     LIMIT 20`,
    [trimmed, like, like, like]
  );
  return rows;
}

export async function findLastDonationId(conn = null) {
  const executor = conn || pool;
  const [rows] = await executor.execute(
    `SELECT id
     FROM donations
     WHERE id LIKE 'KS-%'
     ORDER BY CAST(SUBSTRING_INDEX(id, '-', -1) AS UNSIGNED) DESC
     LIMIT 1`
  );
  return rows[0]?.id || null;
}

export async function insertDonation(conn, data) {
  const executor = conn || pool;
  await executor.execute(
    `INSERT INTO donations (
       id, program_id, donor_id, donor_name, donor_phone,
       is_anonymous, wa_notified, amount, transaction_date,
       payment_method, channel_id, gateway_ref, gateway_status,
       donation_status, rejection_reason, proof_image_url, notes_text,
       verified_by, verified_at
     ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      data.id,
      data.program_id,
      data.donor_id || null,
      data.donor_name,
      data.donor_phone || null,
      data.is_anonymous ? 1 : 0,
      data.wa_notified ? 1 : 0,
      data.amount,
      data.transaction_date,
      data.payment_method,
      data.channel_id || null,
      data.gateway_ref || null,
      data.gateway_status,
      data.donation_status,
      data.rejection_reason || null,
      data.proof_image_url || null,
      data.notes_text || null,
      data.verified_by || null,
      data.verified_at || null,
    ]
  );
  return findDonationById(data.id, executor);
}

export async function updateDonationStatusTx(conn, id, fields) {
  await conn.execute(
    `UPDATE donations
     SET donation_status = ?,
         gateway_status = ?,
         rejection_reason = ?,
         verified_by = ?,
         verified_at = ?
     WHERE id = ?`,
    [
      fields.donation_status,
      fields.gateway_status,
      fields.rejection_reason ?? null,
      fields.verified_by ?? null,
      fields.verified_at ?? null,
      id,
    ]
  );
  return findDonationById(id, conn);
}

export async function updateDonationById(id, fields) {
  await pool.execute(
    `UPDATE donations
     SET donor_name = ?,
         donor_phone = ?,
         is_anonymous = ?,
         amount = ?,
         payment_method = ?,
         channel_id = ?,
         notes_text = ?
     WHERE id = ?`,
    [
      fields.donor_name,
      fields.donor_phone || null,
      fields.is_anonymous ? 1 : 0,
      fields.amount,
      fields.payment_method,
      fields.channel_id || null,
      fields.notes_text || null,
      id,
    ]
  );
  return findDonationById(id);
}

export async function markDonationWaNotified(conn, id) {
  const executor = conn || pool;
  await executor.execute(
    'UPDATE donations SET wa_notified = 1 WHERE id = ?',
    [id]
  );
}

export async function deleteDonationById(id) {
  const [result] = await pool.execute('DELETE FROM donations WHERE id = ?', [id]);
  return result.affectedRows > 0;
}
