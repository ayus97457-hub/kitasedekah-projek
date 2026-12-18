import { pool } from '../config/db.js';

// ── WEBHOOK LOGS ──────────────────────────────────────────────────────────────

export async function findAllWebhookLogs() {
  const [rows] = await pool.execute(
    `SELECT id, donation_id, event_name, gateway_ref, payment_method,
            amount, http_status_code, payload_json, received_at
     FROM webhook_logs
     ORDER BY received_at DESC, id DESC`
  );
  return rows;
}

export async function findLastWebhookLogId(conn = null) {
  const executor = conn || pool;
  const [rows] = await executor.execute(
    `SELECT id
     FROM webhook_logs
     WHERE id LIKE 'EVT-%'
     ORDER BY CAST(SUBSTRING_INDEX(id, '-', -1) AS UNSIGNED) DESC
     LIMIT 1`
  );
  return rows[0]?.id || null;
}

export async function insertWebhookLog(conn, logData) {
  const executor = conn || pool;
  await executor.execute(
    `INSERT INTO webhook_logs (
       id, donation_id, event_name, gateway_ref, payment_method,
       amount, http_status_code, payload_json
     ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      logData.id,
      logData.donation_id || null,
      logData.event_name,
      logData.gateway_ref,
      logData.payment_method,
      logData.amount,
      logData.http_status_code || 200,
      logData.payload_json ? JSON.stringify(logData.payload_json) : null,
    ]
  );
  return logData.id;
}

// ── WHATSAPP LOGS ─────────────────────────────────────────────────────────────

export async function findAllWhatsappLogs(donationId = '') {
  if (donationId && donationId.trim() !== '') {
    const [rows] = await pool.execute(
      `SELECT id, donation_id, recipient_phone, template_type, message_body,
              delivery_status, gateway_provider, response_payload, sent_at
       FROM whatsapp_logs
       WHERE donation_id = ?
       ORDER BY sent_at DESC, id DESC`,
      [donationId.trim()]
    );
    return rows;
  }

  const [rows] = await pool.execute(
    `SELECT id, donation_id, recipient_phone, template_type, message_body,
            delivery_status, gateway_provider, response_payload, sent_at
     FROM whatsapp_logs
     ORDER BY sent_at DESC, id DESC`
  );
  return rows;
}

export async function insertWhatsappLog(conn, logData) {
  const executor = conn || pool;
  const [result] = await executor.execute(
    `INSERT INTO whatsapp_logs (
       donation_id, recipient_phone, template_type, message_body,
       delivery_status, gateway_provider, response_payload
     ) VALUES (?, ?, ?, ?, ?, ?, ?)`,
    [
      logData.donation_id || null,
      logData.recipient_phone,
      logData.template_type,
      logData.message_body,
      logData.delivery_status || 'Sent',
      logData.gateway_provider || 'Fonnte API Sandbox',
      logData.response_payload || null,
    ]
  );
  return result.insertId;
}
