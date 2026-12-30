import crypto from 'node:crypto';

/**
 * Menghasilkan ID berurutan dengan prefix dan padding nol (misal PG-005, USR-003, SL-010).
 */
export function formatPrefixedSequence(prefix, lastId, padLength = 3) {
  let nextNumber = 1;
  if (lastId && typeof lastId === 'string') {
    const match = lastId.match(/(\d+)$/);
    if (match) {
      nextNumber = Number(match[1]) + 1;
    }
  }
  return `${prefix}-${String(nextNumber).padStart(padLength, '0')}`;
}

/**
 * Menghasilkan nomor referensi BAST resmi (misal BAST/2026/SL-010).
 */
export function formatBastRef(distributionId, dateValue) {
  const parsedDate = dateValue ? new Date(dateValue) : new Date();
  const year = Number.isNaN(parsedDate.getTime())
    ? new Date().getFullYear()
    : parsedDate.getFullYear();
  return `BAST/${year}/${distributionId}`;
}

/**
 * Menghasilkan referensi gateway unik (misal PGW-QRS-882319).
 */
export function generateGatewayRef(channelId = 'snap') {
  const codeMap = {
    snap: 'SNP',
    qris: 'QRS',
    bca_va: 'BCA',
    mandiri_va: 'MND',
    bri_va: 'BRI',
    gopay: 'GPY',
    manual: 'MNL',
  };
  const channelCode = codeMap[channelId] || 'PGW';
  const randomDigits = crypto.randomInt(100000, 999999);
  return `PGW-${channelCode}-${randomDigits}`;
}

/**
 * Menghasilkan ID event webhook unik (misal EVT-9022).
 */
export function generateWebhookEventId(lastId) {
  if (lastId) {
    return formatPrefixedSequence('EVT', lastId, 4);
  }
  return `EVT-${crypto.randomInt(1000, 9999)}`;
}
