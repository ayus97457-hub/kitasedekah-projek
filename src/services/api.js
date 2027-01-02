const isLocalHost =
  typeof window !== 'undefined' &&
  ['localhost', '127.0.0.1'].includes(window.location.hostname);

const API_BASE_URL =
  import.meta.env.VITE_API_BASE_URL ||
  (isLocalHost
    ? 'http://localhost:5000/api/v1'
    : 'https://kitasedekah-projek-production.up.railway.app/api/v1');
const FONNTE_BASE_URL =
  import.meta.env.VITE_FONNTE_BASE_URL || 'https://api.fonnte.com';

const TOKEN_STORAGE_KEY = 'kitasedekah_jwt_token';
const USER_STORAGE_KEY = 'kitasedekah_auth_user';
const FONNTE_TOKEN_STORAGE_KEY = 'kitasedekah_fonnte_token';
const LOGOUT_BROADCAST_KEY = 'kitasedekah_logout_at';
const AUTH_CHANNEL_NAME = 'kitasedekah_auth_channel';

export function broadcastAuthLogout() {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(LOGOUT_BROADCAST_KEY, String(Date.now()));
  } catch {
    // Abaikan error storage quota/private mode
  }
  if (typeof BroadcastChannel !== 'undefined') {
    try {
      const ch = new BroadcastChannel(AUTH_CHANNEL_NAME);
      ch.postMessage({ type: 'LOGOUT' });
      ch.close();
    } catch {
      // Abaikan jika BroadcastChannel tidak didukung
    }
  }
}

export function getAuthChannelName() {
  return AUTH_CHANNEL_NAME;
}

export function getLogoutBroadcastKey() {
  return LOGOUT_BROADCAST_KEY;
}

export function getFonnteToken() {
  return (
    sessionStorage.getItem(FONNTE_TOKEN_STORAGE_KEY) ||
    import.meta.env.VITE_FONNTE_TOKEN ||
    ''
  );
}

export function setFonnteToken(token) {
  if (token && token.trim()) {
    sessionStorage.setItem(FONNTE_TOKEN_STORAGE_KEY, token.trim());
  } else {
    sessionStorage.removeItem(FONNTE_TOKEN_STORAGE_KEY);
  }
}

export function getAuthToken() {
  if (typeof window === 'undefined') return null;
  return sessionStorage.getItem(TOKEN_STORAGE_KEY);
}

export function setAuthSession(token, user) {
  if (typeof window === 'undefined') return;
  if (token) {
    sessionStorage.setItem(TOKEN_STORAGE_KEY, token);
  }
  if (user) {
    sessionStorage.setItem(USER_STORAGE_KEY, JSON.stringify(user));
  }
}

export function getStoredUser() {
  if (typeof window === 'undefined') return null;
  try {
    const raw = sessionStorage.getItem(USER_STORAGE_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

export function clearAuthSession({ broadcast = false } = {}) {
  if (typeof window === 'undefined') return;
  sessionStorage.removeItem(TOKEN_STORAGE_KEY);
  sessionStorage.removeItem(USER_STORAGE_KEY);
  sessionStorage.removeItem(FONNTE_TOKEN_STORAGE_KEY);
  localStorage.removeItem(TOKEN_STORAGE_KEY);
  localStorage.removeItem(USER_STORAGE_KEY);
  document.cookie = 'ks_session=; Max-Age=0; expires=Thu, 01 Jan 1970 00:00:00 GMT; path=/';
  if (broadcast) {
    broadcastAuthLogout();
  }
}

export function normalizeRole(role) {
  const raw = String(role || '')
    .trim()
    .toLowerCase()
    .replace(/[\s-]+/g, '_');
  if (raw === 'super_admin') return 'super_admin';
  if (raw === 'admin_sedekah') return 'Admin Sedekah';
  if (raw === 'admin_konten') return 'Admin Konten';
  return role || '';
}

export function isSuperAdminRole(role) {
  return normalizeRole(role) === 'super_admin';
}

export function getDefaultAdminRoute(role) {
  const normalized = normalizeRole(role);
  if (normalized === 'super_admin') return '/admin/dashboard';
  if (normalized === 'Admin Sedekah') return '/admin/dashboard-keuangan';
  return '/admin/dashboard-konten';
}

export async function apiRequest(path, options = {}) {
  const token = getAuthToken();
  const headers = {
    'Content-Type': 'application/json',
    ...(options.headers || {}),
  };

  if (token && !headers.Authorization) {
    headers.Authorization = `Bearer ${token}`;
  }

  const response = await fetch(`${API_BASE_URL}${path}`, {
    ...options,
    credentials: 'include',
    headers,
  });

  const payload = await response.json().catch(() => ({
    success: false,
    message: 'Respons server tidak valid',
    data: null,
  }));

  if (!response.ok || payload.success === false) {
    if (response.status === 401 && path !== '/auth/login') {
      clearAuthSession();
      if (typeof window !== 'undefined') {
        window.dispatchEvent(new Event('kitasedekah:unauthorized'));
      }
    }
    const error = new Error(payload.message || `HTTP Error ${response.status}`);
    error.status = response.status;
    error.code = payload.meta?.code || 'API_ERROR';
    error.details = payload.meta?.details || [];
    throw error;
  }

  return payload;
}

export const authApi = {
  login: (email, password) =>
    apiRequest('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    }),
  logout: () =>
    apiRequest('/auth/logout', {
      method: 'POST',
    }),
  me: () => apiRequest('/auth/me'),
  updatePassword: (currentPassword, newPassword) =>
    apiRequest('/auth/password', {
      method: 'PATCH',
      body: JSON.stringify({ currentPassword, newPassword }),
    }),
};

export const publicApi = {
  health: () => apiRequest('/health'),
  overview: () => apiRequest('/public/overview'),
  programs: (params = '') => apiRequest(`/programs${params}`),
  programDetail: (id) => apiRequest(`/programs/${id}`),
  articles: (params = '') => apiRequest(`/articles${params}`),
  articleDetail: (id) => apiRequest(`/articles/${id}`),
  activities: (params = '') => apiRequest(`/activities${params}`),
  distributions: (params = '') => apiRequest(`/distributions${params}`),
  distributionDetail: (id) => apiRequest(`/distributions/${id}`),
  faqs: () => apiRequest('/faqs'),
  paymentChannels: () => apiRequest('/payment-channels'),
  configs: () => apiRequest('/configs'),
  updateConfig: (key, value) =>
    apiRequest(`/configs/${encodeURIComponent(key)}`, {
      method: 'PUT',
      body: JSON.stringify({ value }),
    }),
};

export const donationApi = {
  createPublic: (body) =>
    apiRequest('/donations', {
      method: 'POST',
      body: JSON.stringify(body),
    }),
  track: (q) => apiRequest(`/donations/track?q=${encodeURIComponent(q)}`),
  invoice: (id) => apiRequest(`/donations/${id}/invoice`),
  simulatePayment: (id, action) =>
    apiRequest(`/donations/${id}/simulate-payment`, {
      method: 'POST',
      body: JSON.stringify({ action }),
    }),
  midtransConfig: () => apiRequest('/donations/midtrans-config'),
  createSnapToken: (id) =>
    apiRequest(`/donations/${id}/snap-token`, { method: 'POST' }),
  syncMidtransStatus: (id) => apiRequest(`/donations/${id}/midtrans-status`),
  list: (params = '') => apiRequest(`/donations${params}`),
  createManual: (body) =>
    apiRequest('/donations/manual', {
      method: 'POST',
      body: JSON.stringify(body),
    }),
  verify: (id, status, rejectionReason = null) =>
    apiRequest(`/donations/${id}/verify`, {
      method: 'PATCH',
      body: JSON.stringify({ status, rejectionReason }),
    }),
  update: (id, body) =>
    apiRequest(`/donations/${id}`, {
      method: 'PUT',
      body: JSON.stringify(body),
    }),
  remove: (id) => apiRequest(`/donations/${id}`, { method: 'DELETE' }),
  webhookLogs: () => apiRequest('/webhooks/logs'),
};

export const whatsappApi = {
  device: () => apiRequest('/whatsapp/device'),
  send: (body) =>
    apiRequest('/whatsapp/send', {
      method: 'POST',
      body: JSON.stringify(body),
    }),
  logs: (donationId = '') =>
    apiRequest(
      `/whatsapp/logs${donationId ? `?donationId=${encodeURIComponent(donationId)}` : ''}`
    ),
};

async function fonnteDirectRequest(path, token, formParams = null) {
  const authToken = (token || getFonnteToken() || '').trim();
  if (!authToken) {
    const error = new Error(
      'Token perangkat Fonnte belum diisi. Masukkan token Fonnte terlebih dahulu.'
    );
    error.status = 400;
    throw error;
  }

  const headers = {
    Authorization: authToken,
  };

  const options = {
    method: 'POST',
    headers,
  };

  if (formParams) {
    headers['Content-Type'] = 'application/x-www-form-urlencoded';
    options.body = new URLSearchParams(formParams).toString();
  }

  const response = await fetch(`${FONNTE_BASE_URL}${path}`, options);
  const payload = await response.json().catch(() => ({
    status: false,
    reason: 'Respons Fonnte API tidak valid',
  }));

  if (!response.ok || payload.status === false) {
    const error = new Error(
      payload.reason || payload.detail || `Fonnte HTTP Error ${response.status}`
    );
    error.status = response.status;
    error.payload = payload;
    throw error;
  }

  return payload;
}

export const fonnteDirectApi = {
  device: (token) => fonnteDirectRequest('/device', token),
  send: (token, { target, message, countryCode = '62' }) =>
    fonnteDirectRequest('/send', token, {
      target,
      message,
      countryCode,
    }),
  validate: (token, { target, countryCode = '62' }) =>
    fonnteDirectRequest('/validate', token, {
      target,
      countryCode,
    }),
};

export const programApi = {
  create: (body) =>
    apiRequest('/programs', { method: 'POST', body: JSON.stringify(body) }),
  update: (id, body) =>
    apiRequest(`/programs/${id}`, { method: 'PUT', body: JSON.stringify(body) }),
  remove: (id) => apiRequest(`/programs/${id}`, { method: 'DELETE' }),
};

export const programCategoryApi = {
  list: () => apiRequest('/program-categories'),
  create: (body) =>
    apiRequest('/program-categories', {
      method: 'POST',
      body: JSON.stringify(body),
    }),
  remove: (id) =>
    apiRequest(`/program-categories/${id}`, { method: 'DELETE' }),
};

export const contentApi = {
  createArticle: (body) =>
    apiRequest('/articles', { method: 'POST', body: JSON.stringify(body) }),
  updateArticle: (id, body) =>
    apiRequest(`/articles/${id}`, { method: 'PUT', body: JSON.stringify(body) }),
  removeArticle: (id) => apiRequest(`/articles/${id}`, { method: 'DELETE' }),
  createActivity: (body) =>
    apiRequest('/activities', { method: 'POST', body: JSON.stringify(body) }),
  updateActivity: (id, body) =>
    apiRequest(`/activities/${id}`, { method: 'PUT', body: JSON.stringify(body) }),
  removeActivity: (id) => apiRequest(`/activities/${id}`, { method: 'DELETE' }),
};

export const distributionApi = {
  create: (body) =>
    apiRequest('/distributions', { method: 'POST', body: JSON.stringify(body) }),
  update: (id, body) =>
    apiRequest(`/distributions/${id}`, {
      method: 'PUT',
      body: JSON.stringify(body),
    }),
  remove: (id) => apiRequest(`/distributions/${id}`, { method: 'DELETE' }),
  financialReport: () => apiRequest('/reports/financials'),
  crossAdminReport: () => apiRequest('/reports/cross-admin'),
};

export const adminTaskApi = {
  list: (params = {}) => {
    const query = new URLSearchParams(params).toString();
    return apiRequest(`/admin-tasks${query ? `?${query}` : ''}`);
  },
  create: (body) =>
    apiRequest('/admin-tasks', { method: 'POST', body: JSON.stringify(body) }),
  update: (id, body) =>
    apiRequest(`/admin-tasks/${id}`, {
      method: 'PUT',
      body: JSON.stringify(body),
    }),
  remove: (id) => apiRequest(`/admin-tasks/${id}`, { method: 'DELETE' }),
};

export const dashboardApi = {
  finance: () => apiRequest('/dashboard/finance'),
  content: () => apiRequest('/dashboard/content'),
  analytics: () => apiRequest('/dashboard/analytics'),
};

export const userApi = {
  list: (q = '') =>
    apiRequest(`/users${q ? `?q=${encodeURIComponent(q)}` : ''}`),
  create: (body) =>
    apiRequest('/users', { method: 'POST', body: JSON.stringify(body) }),
  update: (id, body) =>
    apiRequest(`/users/${id}`, { method: 'PUT', body: JSON.stringify(body) }),
  updateStatus: (id, status) =>
    apiRequest(`/users/${id}/status`, {
      method: 'PATCH',
      body: JSON.stringify({ status }),
    }),
  remove: (id) => apiRequest(`/users/${id}`, { method: 'DELETE' }),
  listDonors: (q = '') =>
    apiRequest(`/donors${q ? `?q=${encodeURIComponent(q)}` : ''}`),
  donorDetail: (id) => apiRequest(`/donors/${id}`),
};
