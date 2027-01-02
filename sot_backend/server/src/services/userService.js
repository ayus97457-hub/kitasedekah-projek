import bcrypt from 'bcryptjs';
import { isValidEmail } from '../middleware/validateMiddleware.js';
import {
  findAllDonationsForDonorDirectory,
  findAllDonors,
  findDonationsByDonorId,
  findDonorById,
} from '../repositories/donorRepository.js';
import { revokeAllSessionsForUser } from '../repositories/sessionRepository.js';
import {
  deleteUserById,
  findAllUsers,
  findLastUserId,
  findUserById,
  insertUser,
  updateUserById,
  updateUserStatusById,
} from '../repositories/userRepository.js';
import { AppError } from '../utils/appError.js';
import { formatPrefixedSequence } from '../utils/idGenerator.js';

const ROLE_STORAGE_MAP = {
  super_admin: 'super_admin',
  'super admin': 'super_admin',
  superadmin: 'super_admin',
  admin_sedekah: 'Admin Sedekah',
  'admin sedekah': 'Admin Sedekah',
  admin_konten: 'Admin Konten',
  'admin konten': 'Admin Konten',
};
const VALID_STATUSES = ['Aktif', 'Nonaktif'];
const DEFAULT_AVATAR =
  'https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?auto=format&fit=crop&w=120&q=80';

function resolveStoredRole(inputRole) {
  if (!inputRole || typeof inputRole !== 'string') return null;
  const key = inputRole.trim().toLowerCase().replace(/[\s-]+/g, '_');
  return ROLE_STORAGE_MAP[key] || ROLE_STORAGE_MAP[inputRole.trim().toLowerCase()] || null;
}

/**
 * Memetakan baris tabel users menjadi DTO API (tanpa password_hash).
 */
export function mapUserDto(row) {
  if (!row) return null;
  return {
    id: row.id,
    name: row.full_name,
    email: row.email,
    role: row.user_role,
    status: row.account_status,
    avatar: row.avatar_url || DEFAULT_AVATAR,
    joinedDate: row.joined_date || '',
    phone: row.phone_number || '',
    address: row.address_text || '',
    bio: row.bio_text || '',
    totalDonated: Number(row.total_donated || 0),
    donationsCount: Number(row.donations_count || 0),
  };
}

/**
 * Memetakan baris tabel donors menjadi DTO CRM donatur tamu.
 */
export function mapDonorDto(row) {
  if (!row) return null;
  return {
    id: row.id,
    name: row.full_name,
    email: row.email || '',
    role: row.donor_role,
    status: row.donor_status,
    avatar: row.avatar_url || DEFAULT_AVATAR,
    joinedDate: row.joined_date || '',
    phone: row.phone_number || '',
    address: row.address_text || '',
    bio: row.bio_text || '',
    totalDonated: Number(row.total_donated || 0),
    donationsCount: Number(row.donations_count || 0),
  };
}

function formatCurrentIndonesianDate() {
  return new Date().toLocaleDateString('id-ID', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

export async function listUsers(search = '') {
  const rows = await findAllUsers(search);
  return rows.map(mapUserDto);
}

export async function createUser(payload) {
  const name = String(payload.name || '').trim();
  const email = String(payload.email || '').trim().toLowerCase();
  const password = String(payload.password || '');
  const role = resolveStoredRole(payload.role);
  const status = payload.status || 'Aktif';

  if (!name || !email || !password || !payload.role) {
    throw new AppError(
      'Nama, email, kata sandi, dan peran wajib diisi',
      400,
      'BAD_REQUEST'
    );
  }

  if (!isValidEmail(email)) {
    throw new AppError('Format alamat email tidak valid', 400, 'BAD_REQUEST');
  }

  if (password.length < 6) {
    throw new AppError(
      'Kata sandi minimal harus terdiri dari 6 karakter',
      422,
      'UNPROCESSABLE_ENTITY'
    );
  }

  if (!role) {
    throw new AppError(
      'Peran harus salah satu dari: super_admin, Admin Sedekah, Admin Konten',
      422,
      'UNPROCESSABLE_ENTITY'
    );
  }

  if (!VALID_STATUSES.includes(status)) {
    throw new AppError(
      `Status akun harus salah satu dari: ${VALID_STATUSES.join(', ')}`,
      422,
      'UNPROCESSABLE_ENTITY'
    );
  }

  const lastId = await findLastUserId();
  const newId = formatPrefixedSequence('USR', lastId, 3);
  const passwordHash = await bcrypt.hash(password, 10);

  const created = await insertUser({
    id: newId,
    full_name: name,
    email,
    password_hash: passwordHash,
    user_role: role,
    account_status: status,
    avatar_url: payload.avatar || DEFAULT_AVATAR,
    joined_date: payload.joinedDate || formatCurrentIndonesianDate(),
    phone_number: payload.phone || null,
    address_text: payload.address || null,
    bio_text: payload.bio || null,
    total_donated: 0,
    donations_count: 0,
  });

  return mapUserDto(created);
}

export async function updateUser(id, payload) {
  const existing = await findUserById(id);
  if (!existing) {
    throw new AppError(`Pengurus dengan ID ${id} tidak ditemukan`, 404, 'NOT_FOUND');
  }

  const nextEmail =
    payload.email !== undefined
      ? String(payload.email).trim().toLowerCase()
      : existing.email;

  if (!isValidEmail(nextEmail)) {
    throw new AppError('Format alamat email tidak valid', 400, 'BAD_REQUEST');
  }

  const nextRole =
    payload.role !== undefined ? resolveStoredRole(payload.role) : existing.user_role;
  if (!nextRole) {
    throw new AppError(
      'Peran harus salah satu dari: super_admin, Admin Sedekah, Admin Konten',
      422,
      'UNPROCESSABLE_ENTITY'
    );
  }

  const nextStatus =
    payload.status !== undefined ? payload.status : existing.account_status;
  if (!VALID_STATUSES.includes(nextStatus)) {
    throw new AppError(
      `Status akun harus salah satu dari: ${VALID_STATUSES.join(', ')}`,
      422,
      'UNPROCESSABLE_ENTITY'
    );
  }

  const updated = await updateUserById(id, {
    full_name:
      payload.name !== undefined ? String(payload.name).trim() : existing.full_name,
    email: nextEmail,
    user_role: nextRole,
    account_status: nextStatus,
    avatar_url: payload.avatar !== undefined ? payload.avatar : existing.avatar_url,
    phone_number: payload.phone !== undefined ? payload.phone : existing.phone_number,
    address_text:
      payload.address !== undefined ? payload.address : existing.address_text,
    bio_text: payload.bio !== undefined ? payload.bio : existing.bio_text,
  });

  if (nextStatus === 'Nonaktif') {
    await revokeAllSessionsForUser(id);
  }

  return mapUserDto(updated);
}

export async function updateUserStatus(id, requestedStatus, actorId) {
  const existing = await findUserById(id);
  if (!existing) {
    throw new AppError(`Pengurus dengan ID ${id} tidak ditemukan`, 404, 'NOT_FOUND');
  }

  const nextStatus =
    requestedStatus || (existing.account_status === 'Aktif' ? 'Nonaktif' : 'Aktif');

  if (!VALID_STATUSES.includes(nextStatus)) {
    throw new AppError(
      `Status akun harus salah satu dari: ${VALID_STATUSES.join(', ')}`,
      422,
      'UNPROCESSABLE_ENTITY'
    );
  }

  if (id === actorId && nextStatus === 'Nonaktif') {
    throw new AppError(
      'Anda tidak dapat menonaktifkan akun Anda sendiri yang sedang login',
      409,
      'CONFLICT'
    );
  }

  const updated = await updateUserStatusById(id, nextStatus);
  if (nextStatus === 'Nonaktif') {
    await revokeAllSessionsForUser(id);
  }
  return mapUserDto(updated);
}

export async function deleteUser(id, actorId) {
  const existing = await findUserById(id);
  if (!existing) {
    throw new AppError(`Pengurus dengan ID ${id} tidak ditemukan`, 404, 'NOT_FOUND');
  }

  if (id === actorId) {
    throw new AppError(
      'Anda tidak dapat menghapus akun Anda sendiri yang sedang aktif',
      409,
      'CONFLICT'
    );
  }

  await revokeAllSessionsForUser(id);
  await deleteUserById(id);
  return { deletedId: id };
}

function normalizeWhatsappContact(rawContact, fallbackId = '') {
  const raw = String(rawContact || '').trim();
  if (!raw || raw === '-') {
    return {
      groupKey: `NO-WA-${fallbackId || 'UNKNOWN'}`,
      whatsappKey: '-',
      displayPhone: '-',
      waDigits: '',
    };
  }
  if (raw.includes('@')) {
    const cleanEmail = raw.toLowerCase();
    return {
      groupKey: `EMAIL-${cleanEmail.replace(/[^a-z0-9]/g, '_')}`,
      whatsappKey: cleanEmail,
      displayPhone: raw,
      waDigits: '',
    };
  }
  const digits = raw.replace(/\D/g, '');
  if (digits.length < 7) {
    return {
      groupKey: `RAW-${raw.toLowerCase().replace(/[^a-z0-9]/g, '_')}`,
      whatsappKey: raw.toLowerCase(),
      displayPhone: raw,
      waDigits: '',
    };
  }
  let localDigits = digits;
  if (digits.startsWith('62')) {
    localDigits = `0${digits.slice(2)}`;
  } else if (digits.startsWith('8')) {
    localDigits = `0${digits}`;
  }
  const waDigits = localDigits.startsWith('0') ? `62${localDigits.slice(1)}` : digits;
  return {
    groupKey: `WA-${localDigits}`,
    whatsappKey: localDigits,
    displayPhone: raw,
    waDigits,
  };
}

function buildGroupedDonorsFromDonations(donationRows = [], crmDonors = []) {
  const crmByPhone = new Map();
  const crmById = new Map();
  for (const c of crmDonors) {
    crmById.set(c.id, c);
    const norm = normalizeWhatsappContact(c.phone_number, c.id);
    if (norm.whatsappKey && norm.whatsappKey !== '-') {
      crmByPhone.set(norm.whatsappKey, c);
    }
  }

  const groups = new Map();

  for (const row of donationRows) {
    const norm = normalizeWhatsappContact(row.donor_phone, row.id);
    const crm = (row.donor_id && crmById.get(row.donor_id)) || crmByPhone.get(norm.whatsappKey) || null;
    const isAnon = Boolean(row.is_anonymous);
    const displayDonorName = isAnon ? 'Hamba Allah' : (row.donor_name || 'Hamba Allah');

    if (!groups.has(norm.groupKey)) {
      groups.set(norm.groupKey, {
        id: norm.groupKey,
        donorRecordId: row.donor_id || crm?.id || null,
        whatsappKey: norm.whatsappKey,
        waDigits: norm.waDigits,
        phone: norm.displayPhone,
        name: displayDonorName,
        aliases: new Set([displayDonorName]),
        email: row.crm_email || crm?.email || '',
        address: row.crm_address || crm?.address_text || '',
        avatar: row.crm_avatar || crm?.avatar_url || DEFAULT_AVATAR,
        bio: row.crm_bio || crm?.bio_text || 'Donatur langsung melalui platform Kitasedekah.id (Guest Checkout).',
        role: 'Donatur (Guest Checkout)',
        status: row.crm_status || crm?.donor_status || 'Aktif',
        totalDonated: 0,
        pendingAmount: 0,
        rejectedAmount: 0,
        donationsCount: 0,
        verifiedCount: 0,
        pendingCount: 0,
        rejectedCount: 0,
        lastDonationDate: row.transaction_date,
        firstDonationDate: row.transaction_date,
        programsSet: new Set(),
        methodsSet: new Set(),
        donations: [],
      });
    }

    const g = groups.get(norm.groupKey);
    const amt = Number(row.amount || 0);
    g.donationsCount += 1;
    g.aliases.add(displayDonorName);

    // Prioritaskan nama asli non-anonim terbaru sebagai nama utama grup
    if (!isAnon && g.name === 'Hamba Allah' && row.donor_name) {
      g.name = row.donor_name;
    }
    if (g.phone === '-' && norm.displayPhone !== '-') {
      g.phone = norm.displayPhone;
    }
    if (row.program_title) g.programsSet.add(row.program_title);
    if (row.payment_method) g.methodsSet.add(row.payment_method);

    if (row.donation_status === 'Terverifikasi') {
      g.totalDonated += amt;
      g.verifiedCount += 1;
    } else if (row.donation_status === 'Menunggu') {
      g.pendingAmount += amt;
      g.pendingCount += 1;
    } else {
      g.rejectedAmount += amt;
      g.rejectedCount += 1;
    }

    if (row.transaction_date && (!g.lastDonationDate || new Date(row.transaction_date) > new Date(g.lastDonationDate))) {
      g.lastDonationDate = row.transaction_date;
    }
    if (row.transaction_date && (!g.firstDonationDate || new Date(row.transaction_date) < new Date(g.firstDonationDate))) {
      g.firstDonationDate = row.transaction_date;
    }

    g.donations.push({
      id: row.id,
      programId: row.program_id,
      program: row.program_title || '-',
      donorNameUsed: displayDonorName,
      phone: row.donor_phone || '-',
      isAnonymous: isAnon,
      amount: amt,
      date: row.transaction_date,
      method: row.payment_method,
      channel: row.channel_id,
      gatewayRef: row.gateway_ref,
      gatewayStatus: row.gateway_status,
      status: row.donation_status,
      notes: row.notes_text || '',
    });
  }

  // Sertakan donatur CRM yang belum punya baris transaksi di donations (jika ada)
  for (const crm of crmDonors) {
    const norm = normalizeWhatsappContact(crm.phone_number, crm.id);
    if (!groups.has(norm.groupKey)) {
      groups.set(norm.groupKey, {
        id: norm.groupKey,
        donorRecordId: crm.id,
        whatsappKey: norm.whatsappKey,
        waDigits: norm.waDigits,
        phone: crm.phone_number || '-',
        name: crm.full_name,
        aliases: new Set([crm.full_name]),
        email: crm.email || '',
        address: crm.address_text || '',
        avatar: crm.avatar_url || DEFAULT_AVATAR,
        bio: crm.bio_text || '',
        role: crm.donor_role || 'Donatur (Tamu/Guest)',
        status: crm.donor_status || 'Aktif',
        totalDonated: Number(crm.total_donated || 0),
        pendingAmount: 0,
        rejectedAmount: 0,
        donationsCount: Number(crm.donations_count || 0),
        verifiedCount: Number(crm.donations_count || 0),
        pendingCount: 0,
        rejectedCount: 0,
        lastDonationDate: crm.joined_date || null,
        firstDonationDate: crm.joined_date || null,
        programsSet: new Set(),
        methodsSet: new Set(),
        donations: [],
      });
    }
  }

  return Array.from(groups.values())
    .map((g) => ({
      id: g.id,
      donorRecordId: g.donorRecordId,
      whatsappKey: g.whatsappKey,
      waDigits: g.waDigits,
      phone: g.phone,
      name: g.name,
      aliases: Array.from(g.aliases),
      email: g.email,
      address: g.address,
      avatar: g.avatar,
      bio: g.bio,
      role: g.role,
      status: g.status,
      totalDonated: g.totalDonated,
      pendingAmount: g.pendingAmount,
      rejectedAmount: g.rejectedAmount,
      donationsCount: g.donationsCount,
      verifiedCount: g.verifiedCount,
      pendingCount: g.pendingCount,
      rejectedCount: g.rejectedCount,
      joinedDate: g.firstDonationDate || '',
      lastDonationDate: g.lastDonationDate || '',
      programsSupported: Array.from(g.programsSet),
      methodsUsed: Array.from(g.methodsSet),
      donations: g.donations,
    }))
    .sort((a, b) => {
      if (b.totalDonated !== a.totalDonated) return b.totalDonated - a.totalDonated;
      return b.donationsCount - a.donationsCount;
    });
}

export async function listDonors(search = '') {
  const [donationRows, crmDonors] = await Promise.all([
    findAllDonationsForDonorDirectory(),
    findAllDonors(''),
  ]);
  const grouped = buildGroupedDonorsFromDonations(donationRows, crmDonors);
  const q = String(search || '').trim().toLowerCase();
  if (!q) return grouped;

  const qDigits = q.replace(/\D/g, '');
  return grouped.filter((d) => {
    const text = [
      d.name,
      d.phone,
      d.whatsappKey,
      d.email,
      ...(d.aliases || []),
      ...(d.programsSupported || []),
      ...(d.donations || []).map((t) => `${t.id} ${t.program}`),
    ]
      .join(' ')
      .toLowerCase();
    return text.includes(q) || (qDigits.length >= 4 && d.whatsappKey.includes(qDigits));
  });
}

export async function getDonorDetail(id) {
  const [donationRows, crmDonors] = await Promise.all([
    findAllDonationsForDonorDirectory(),
    findAllDonors(''),
  ]);
  const grouped = buildGroupedDonorsFromDonations(donationRows, crmDonors);
  const found = grouped.find(
    (d) => d.id === id || d.donorRecordId === id || d.whatsappKey === id
  );
  if (found) {
    return found;
  }

  const donor = await findDonorById(id);
  if (!donor) {
    throw new AppError(`Donatur dengan ID ${id} tidak ditemukan`, 404, 'NOT_FOUND');
  }

  const historyRows = await findDonationsByDonorId(id);
  return {
    ...mapDonorDto(donor),
    donations: historyRows.map((d) => ({
      id: d.id,
      programId: d.program_id,
      program: d.program_title || '-',
      amount: Number(d.amount || 0),
      date: d.transaction_date,
      method: d.payment_method,
      channel: d.channel_id,
      gatewayRef: d.gateway_ref,
      gatewayStatus: d.gateway_status,
      status: d.donation_status,
      notes: d.notes_text || '',
    })),
  };
}
