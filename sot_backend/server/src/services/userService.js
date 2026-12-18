import bcrypt from 'bcryptjs';
import { isValidEmail } from '../middleware/validateMiddleware.js';
import {
  findAllDonors,
  findDonationsByDonorId,
  findDonorById,
} from '../repositories/donorRepository.js';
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

const VALID_ROLES = ['Admin Sedekah', 'Admin Konten'];
const VALID_STATUSES = ['Aktif', 'Nonaktif'];
const DEFAULT_AVATAR =
  'https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?auto=format&fit=crop&w=120&q=80';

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
  const role = payload.role;
  const status = payload.status || 'Aktif';

  if (!name || !email || !password || !role) {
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

  if (!VALID_ROLES.includes(role)) {
    throw new AppError(
      `Peran harus salah satu dari: ${VALID_ROLES.join(', ')}`,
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

  const nextRole = payload.role !== undefined ? payload.role : existing.user_role;
  if (!VALID_ROLES.includes(nextRole)) {
    throw new AppError(
      `Peran harus salah satu dari: ${VALID_ROLES.join(', ')}`,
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

  await deleteUserById(id);
  return { deletedId: id };
}

export async function listDonors(search = '') {
  const rows = await findAllDonors(search);
  return rows.map(mapDonorDto);
}

export async function getDonorDetail(id) {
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
