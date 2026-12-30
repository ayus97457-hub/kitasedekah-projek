import { donationApi } from './api';

const DEFAULT_SANDBOX_SNAP_JS = 'https://app.sandbox.midtrans.com/snap/snap.js';
const DEFAULT_PRODUCTION_SNAP_JS = 'https://app.midtrans.com/snap/snap.js';

let cachedConfig = null;
let snapScriptPromise = null;

/**
 * Mengambil konfigurasi publik Midtrans dari backend (/donations/midtrans-config)
 * dengan fallback ke environment Vite jika disetel.
 */
export async function getMidtransConfig(forceRefresh = false) {
  if (cachedConfig && !forceRefresh) {
    return cachedConfig;
  }

  try {
    const res = await donationApi.midtransConfig();
    if (res?.data) {
      cachedConfig = res.data;
      return cachedConfig;
    }
  } catch {
    // Gunakan fallback env Vite jika backend belum merespons
  }

  const envClientKey = import.meta.env.VITE_MIDTRANS_CLIENT_KEY || '';
  const isProd =
    String(import.meta.env.VITE_MIDTRANS_IS_PRODUCTION || 'false').toLowerCase() ===
    'true';

  cachedConfig = {
    configured: Boolean(envClientKey),
    mode: isProd ? 'production' : 'sandbox',
    clientKey: envClientKey || null,
    snapScriptUrl:
      import.meta.env.VITE_MIDTRANS_SNAP_JS_URL ||
      (isProd ? DEFAULT_PRODUCTION_SNAP_JS : DEFAULT_SANDBOX_SNAP_JS),
  };

  return cachedConfig;
}

/**
 * Memeriksa apakah clientKey cocok dengan mode sandbox/production Snap.js popup.
 * Key Sandbox Midtrans berawalan 'SB-Mid-client-'.
 */
export function isClientKeyCompatibleWithMode(clientKey, mode) {
  if (!clientKey || typeof clientKey !== 'string') return false;
  if (mode === 'sandbox') {
    return clientKey.startsWith('SB-Mid-client-');
  }
  return clientKey.startsWith('Mid-client-');
}

/**
 * Memuat script Midtrans Snap.js secara dinamis ke DOM (<script data-client-key="...">).
 */
export function loadMidtransSnapScript({ snapScriptUrl, clientKey }) {
  if (typeof window === 'undefined') {
    return Promise.reject(new Error('Snap.js hanya dapat dimuat di browser.'));
  }

  if (window.snap && typeof window.snap.pay === 'function') {
    return Promise.resolve(window.snap);
  }

  if (snapScriptPromise) {
    return snapScriptPromise;
  }

  snapScriptPromise = new Promise((resolve, reject) => {
    const existing = document.querySelector('script[data-midtrans-snap="true"]');
    if (existing) {
      const existingKey = existing.getAttribute('data-client-key') || '';
      const existingSrc = existing.getAttribute('src') || '';
      const desiredSrc = snapScriptUrl || DEFAULT_SANDBOX_SNAP_JS;
      if (existingKey === (clientKey || '') && existingSrc === desiredSrc) {
        if (window.snap && typeof window.snap.pay === 'function') {
          resolve(window.snap);
          return;
        }
        existing.addEventListener('load', () => resolve(window.snap));
        existing.addEventListener('error', () => {
          snapScriptPromise = null;
          reject(new Error('Gagal memuat Midtrans Snap.js'));
        });
        return;
      }
      existing.remove();
    }

    const script = document.createElement('script');
    script.src = snapScriptUrl || DEFAULT_SANDBOX_SNAP_JS;
    script.async = true;
    script.setAttribute('data-midtrans-snap', 'true');
    if (clientKey) {
      script.setAttribute('data-client-key', clientKey);
    }

    script.onload = () => {
      if (window.snap && typeof window.snap.pay === 'function') {
        resolve(window.snap);
      } else {
        reject(new Error('Objek window.snap tidak tersedia setelah script dimuat.'));
      }
    };
    script.onerror = () => {
      snapScriptPromise = null;
      reject(new Error('Gagal mengunduh script Midtrans Snap.js.'));
    };

    document.body.appendChild(script);
  });

  return snapScriptPromise;
}

/**
 * Membuat atau menyegarkan token Snap dari backend untuk ID transaksi donasi tertentu.
 * @returns {Promise<{ token: string, redirectUrl: string, mode: string, clientKey: string | null }>}
 */
export async function createSnapSession(donationId) {
  const res = await donationApi.createSnapToken(donationId);
  if (!res?.data?.token && !res?.data?.redirectUrl) {
    throw new Error('Backend tidak mengembalikan token maupun redirectUrl Midtrans.');
  }
  return res.data;
}

/**
 * Menyinkronkan status transaksi langsung dari Midtrans Core API v2 melalui backend.
 */
export async function syncMidtransPaymentStatus(donationId) {
  const res = await donationApi.syncMidtransStatus(donationId);
  return res?.data || null;
}

/**
 * Menjalankan pembayaran Midtrans Snap terpadu untuk frontend:
 * - Jika clientKey cocok dengan mode (popup Snap.js) -> buka popup window.snap.pay(token)
 * - Jika tidak cocok / popup gagal -> fallback aman membuka redirectUrl Midtrans hosted checkout
 */
export async function payWithMidtransSnap({
  donationId,
  snapToken = null,
  redirectUrl = null,
  clientKey = null,
  mode = null,
  preferPopup = true,
  onSuccess,
  onPending,
  onError,
  onClose,
}) {
  let session =
    snapToken || redirectUrl
      ? { token: snapToken, redirectUrl, clientKey, mode }
      : await createSnapSession(donationId);

  if (!session.token && !session.redirectUrl) {
    session = await createSnapSession(donationId);
  }

  const config = await getMidtransConfig();
  const effectiveMode = mode || session.mode || config.mode || 'sandbox';
  const effectiveClientKey = clientKey || session.clientKey || config.clientKey;
  const canUsePopup =
    preferPopup &&
    Boolean(session.token) &&
    isClientKeyCompatibleWithMode(effectiveClientKey, effectiveMode);

  if (canUsePopup) {
    try {
      const snap = await loadMidtransSnapScript({
        snapScriptUrl: config.snapScriptUrl,
        clientKey: effectiveClientKey,
      });

      return await new Promise((resolve) => {
        snap.pay(session.token, {
          onSuccess: async (result) => {
            const synced = await syncMidtransPaymentStatus(donationId).catch(
              () => null
            );
            if (onSuccess) onSuccess(result, synced);
            resolve({ channel: 'popup', status: 'success', result, synced });
          },
          onPending: (result) => {
            if (onPending) onPending(result);
            resolve({ channel: 'popup', status: 'pending', result });
          },
          onError: (result) => {
            if (onError) onError(result);
            resolve({ channel: 'popup', status: 'error', result });
          },
          onClose: () => {
            if (onClose) onClose();
            resolve({ channel: 'popup', status: 'closed' });
          },
        });
      });
    } catch {
      // Lanjut fallback ke redirectUrl bila Snap.js diblokir adblocker/jaringan
    }
  }

  if (session.redirectUrl) {
    const openedWindow = window.open(
      session.redirectUrl,
      '_blank',
      'noopener,noreferrer'
    );
    const popupBlocked = !openedWindow;
    return {
      channel: 'redirect',
      status: popupBlocked ? 'blocked' : 'opened',
      popupBlocked,
      redirectUrl: session.redirectUrl,
      token: session.token || null,
    };
  }

  throw new Error('URL checkout Midtrans Snap tidak tersedia.');
}

export const midtransService = {
  getMidtransConfig,
  isClientKeyCompatibleWithMode,
  loadMidtransSnapScript,
  createSnapSession,
  syncMidtransPaymentStatus,
  payWithMidtransSnap,
};

export default midtransService;
