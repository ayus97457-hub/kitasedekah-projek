/**
 * Mengirim respons sukses terstandar sesuai kontrak API_SPECH.md.
 */
export function sendSuccess(
  res,
  { statusCode = 200, message = 'Permintaan berhasil diproses', data = null, meta = null } = {}
) {
  return res.status(statusCode).json({
    success: true,
    message,
    data,
    meta,
  });
}

/**
 * Mengirim respons error terstandar sesuai kontrak API_SPECH.md.
 */
export function sendError(
  res,
  {
    statusCode = 500,
    message = 'Terjadi kesalahan pada server',
    code = 'INTERNAL_SERVER_ERROR',
    details = [],
  } = {}
) {
  return res.status(statusCode).json({
    success: false,
    message,
    data: null,
    meta: {
      code,
      details: Array.isArray(details) ? details : [details],
    },
  });
}
