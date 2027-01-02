import { pool } from '../config/db.js';

/**
 * Mengambil seluruh transaksi donasi (termasuk guest checkout tanpa login)
 * beserta metadata profil donatur CRM bila terhubung untuk pengelompokan berdasarkan No. WhatsApp.
 */
export async function findAllDonationsForDonorDirectory() {
  const [rows] = await pool.execute(
    `SELECT d.id, d.program_id, p.title AS program_title, d.donor_id,
            d.donor_name, d.donor_phone, d.is_anonymous, d.wa_notified,
            d.amount, d.transaction_date, d.payment_method, d.channel_id,
            d.gateway_ref, d.gateway_status, d.donation_status, d.notes_text,
            dn.email AS crm_email, dn.address_text AS crm_address,
            dn.avatar_url AS crm_avatar, dn.bio_text AS crm_bio,
            dn.donor_status AS crm_status
     FROM donations d
     LEFT JOIN programs p ON p.id = d.program_id
     LEFT JOIN donors dn ON dn.id = d.donor_id
     ORDER BY d.transaction_date DESC, d.created_at DESC`
  );
  return rows;
}

/**
 * Mengambil direktori CRM donatur tamu dengan filter pencarian opsional.
 */
export async function findAllDonors(search = '') {
  const trimmed = search.trim();
  if (trimmed) {
    const like = `%${trimmed}%`;
    const [rows] = await pool.execute(
      `SELECT id, full_name, email, donor_role, donor_status, avatar_url,
              joined_date, phone_number, address_text, bio_text,
              total_donated, donations_count, created_at, updated_at
       FROM donors
       WHERE full_name LIKE ? OR email LIKE ? OR phone_number LIKE ?
       ORDER BY total_donated DESC, created_at DESC`,
      [like, like, like]
    );
    return rows;
  }

  const [rows] = await pool.execute(
    `SELECT id, full_name, email, donor_role, donor_status, avatar_url,
            joined_date, phone_number, address_text, bio_text,
            total_donated, donations_count, created_at, updated_at
     FROM donors
     ORDER BY total_donated DESC, created_at DESC`
  );
  return rows;
}

/**
 * Mengambil profil donatur CRM berdasarkan ID.
 */
export async function findDonorById(id) {
  const [rows] = await pool.execute(
    `SELECT id, full_name, email, donor_role, donor_status, avatar_url,
            joined_date, phone_number, address_text, bio_text,
            total_donated, donations_count, created_at, updated_at
     FROM donors
     WHERE id = ?
     LIMIT 1`,
    [id]
  );
  return rows[0] || null;
}

/**
 * Mengambil riwayat donasi milik donatur CRM tertentu.
 */
export async function findDonationsByDonorId(donorId) {
  const [rows] = await pool.execute(
    `SELECT d.id, d.program_id, p.title AS program_title, d.amount,
            d.transaction_date, d.payment_method, d.channel_id,
            d.gateway_ref, d.gateway_status, d.donation_status, d.notes_text
     FROM donations d
     LEFT JOIN programs p ON p.id = d.program_id
     WHERE d.donor_id = ?
     ORDER BY d.transaction_date DESC`,
    [donorId]
  );
  return rows;
}

/**
 * Mencari donatur CRM berdasarkan nomor telepon atau nama untuk sinkronisasi donasi publik.
 */
export async function findDonorByPhoneOrName(conn, phone, name) {
  const executor = conn || pool;
  if (phone && phone.trim() !== '' && phone.trim() !== '-') {
    const [byPhone] = await executor.execute(
      `SELECT id, full_name, phone_number, total_donated, donations_count
       FROM donors
       WHERE phone_number = ?
       LIMIT 1`,
      [phone.trim()]
    );
    if (byPhone[0]) return byPhone[0];
  }

  if (name && name.trim() !== '' && name.trim() !== 'Hamba Allah') {
    const [byName] = await executor.execute(
      `SELECT id, full_name, phone_number, total_donated, donations_count
       FROM donors
       WHERE full_name = ?
       LIMIT 1`,
      [name.trim()]
    );
    if (byName[0]) return byName[0];
  }

  return null;
}

/**
 * Mengambil ID donatur terakhir dengan format DON-xxx.
 */
export async function findLastDonorId(conn) {
  const executor = conn || pool;
  const [rows] = await executor.execute(
    `SELECT id
     FROM donors
     WHERE id LIKE 'DON-%'
     ORDER BY CAST(SUBSTRING_INDEX(id, '-', -1) AS UNSIGNED) DESC
     LIMIT 1`
  );
  return rows[0]?.id || null;
}

/**
 * Menambahkan profil donatur tamu baru ke CRM.
 */
export async function insertDonor(conn, donorData) {
  const executor = conn || pool;
  await executor.execute(
    `INSERT INTO donors (
       id, full_name, email, donor_role, donor_status, avatar_url,
       joined_date, phone_number, address_text, bio_text,
       total_donated, donations_count
     ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      donorData.id,
      donorData.full_name,
      donorData.email || null,
      donorData.donor_role || 'Donatur (Tamu/Guest)',
      donorData.donor_status || 'Aktif',
      donorData.avatar_url || null,
      donorData.joined_date || null,
      donorData.phone_number || null,
      donorData.address_text || null,
      donorData.bio_text || null,
      donorData.total_donated || 0,
      donorData.donations_count || 0,
    ]
  );
  return donorData.id;
}

/**
 * Menambahkan akumulasi total_donated & donations_count pada CRM donatur saat transaksi terverifikasi.
 */
export async function incrementDonorStats(conn, donorId, amount) {
  const executor = conn || pool;
  await executor.execute(
    `UPDATE donors
     SET total_donated = total_donated + ?,
         donations_count = donations_count + 1
     WHERE id = ?`,
    [amount, donorId]
  );
}
