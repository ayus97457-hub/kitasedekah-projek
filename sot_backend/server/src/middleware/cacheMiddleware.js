/**
 * Menambahkan header anti-cache ketat pada endpoint autentikasi dan endpoint privat
 * agar token, profil pengurus, serta data sensitif tidak tersimpan di browser/proxy cache.
 */
export function setNoCacheHeaders(res) {
  res.setHeader(
    'Cache-Control',
    'no-store, no-cache, must-revalidate, private'
  );
  res.setHeader('Pragma', 'no-cache');
  res.setHeader('Expires', '0');
  res.setHeader('Surrogate-Control', 'no-store');
}

/**
 * Middleware Express untuk menyisipkan header anti-cache pada seluruh respons route privat/auth.
 */
export function noCacheHeaders(req, res, next) {
  setNoCacheHeaders(res);
  return next();
}
