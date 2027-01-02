import {
  deleteAdminTaskById,
  findAdminTaskById,
  findAllAdminTasks,
  findLastAdminTaskId,
  insertAdminTask,
  updateAdminTaskById,
} from '../repositories/adminTaskRepository.js';
import { findUserById } from '../repositories/userRepository.js';
import { AppError } from '../utils/appError.js';
import { formatPrefixedSequence } from '../utils/idGenerator.js';

const VALID_PRIORITIES = ['Rendah', 'Sedang', 'Tinggi'];
const VALID_STATUSES = ['Baru', 'Dikerjakan', 'Selesai'];
const VALID_ASSIGNED_ROLES = ['super_admin', 'Admin Sedekah', 'Admin Konten'];

function formatIsoDateOrNull(val) {
  if (!val) return null;
  if (val instanceof Date) return val.toISOString().slice(0, 10);
  const str = String(val).trim();
  return str ? str.slice(0, 10) : null;
}

export function mapAdminTaskDto(row) {
  if (!row) return null;
  return {
    id: row.id,
    title: row.title,
    description: row.description_text || '',
    assignedTo: row.assigned_to || null,
    assignedToName: row.assigned_to_name || null,
    assignedToEmail: row.assigned_to_email || null,
    assignedRole: row.assigned_role || null,
    priority: row.priority,
    status: row.task_status,
    dueDate: formatIsoDateOrNull(row.due_date),
    reportNotes: row.report_notes || '',
    createdBy: row.created_by || null,
    createdByName: row.created_by_name || null,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export async function listAdminTasks(filters = {}) {
  const rows = await findAllAdminTasks(filters);
  return rows.map(mapAdminTaskDto);
}

export async function createAdminTask(payload, actorId) {
  const title = String(payload.title || '').trim();
  if (!title) {
    throw new AppError('Judul tugas/laporan wajib diisi', 400, 'BAD_REQUEST');
  }

  const priority = payload.priority || 'Sedang';
  if (!VALID_PRIORITIES.includes(priority)) {
    throw new AppError(
      `Prioritas tugas harus salah satu dari: ${VALID_PRIORITIES.join(', ')}`,
      422,
      'UNPROCESSABLE_ENTITY'
    );
  }

  const status = payload.status || 'Baru';
  if (!VALID_STATUSES.includes(status)) {
    throw new AppError(
      `Status tugas harus salah satu dari: ${VALID_STATUSES.join(', ')}`,
      422,
      'UNPROCESSABLE_ENTITY'
    );
  }

  let assignedTo = payload.assignedTo ? String(payload.assignedTo).trim() : null;
  let assignedRole = payload.assignedRole || null;

  if (assignedTo) {
    const assignee = await findUserById(assignedTo);
    if (!assignee) {
      throw new AppError(
        `Pengurus penerima tugas (${assignedTo}) tidak ditemukan`,
        404,
        'NOT_FOUND'
      );
    }
    if (!assignedRole) {
      assignedRole = assignee.user_role;
    }
  }

  if (assignedRole && !VALID_ASSIGNED_ROLES.includes(assignedRole)) {
    throw new AppError(
      `Role penerima tugas tidak valid`,
      422,
      'UNPROCESSABLE_ENTITY'
    );
  }

  const lastId = await findLastAdminTaskId();
  const newId = formatPrefixedSequence('TSK', lastId, 3);

  const created = await insertAdminTask({
    id: newId,
    title,
    description_text: payload.description || null,
    assigned_to: assignedTo,
    assigned_role: assignedRole,
    priority,
    task_status: status,
    due_date: formatIsoDateOrNull(payload.dueDate),
    report_notes: payload.reportNotes || null,
    created_by: actorId,
  });

  return mapAdminTaskDto(created);
}

export async function updateAdminTask(id, payload) {
  const existing = await findAdminTaskById(id);
  if (!existing) {
    throw new AppError(`Tugas admin ${id} tidak ditemukan`, 404, 'NOT_FOUND');
  }

  const nextPriority = payload.priority !== undefined ? payload.priority : existing.priority;
  if (!VALID_PRIORITIES.includes(nextPriority)) {
    throw new AppError(
      `Prioritas tugas harus salah satu dari: ${VALID_PRIORITIES.join(', ')}`,
      422,
      'UNPROCESSABLE_ENTITY'
    );
  }

  const nextStatus = payload.status !== undefined ? payload.status : existing.task_status;
  if (!VALID_STATUSES.includes(nextStatus)) {
    throw new AppError(
      `Status tugas harus salah satu dari: ${VALID_STATUSES.join(', ')}`,
      422,
      'UNPROCESSABLE_ENTITY'
    );
  }

  const nextAssignedTo =
    payload.assignedTo !== undefined ? payload.assignedTo || null : existing.assigned_to;
  let nextAssignedRole =
    payload.assignedRole !== undefined
      ? payload.assignedRole || null
      : existing.assigned_role;

  if (nextAssignedTo) {
    const assignee = await findUserById(nextAssignedTo);
    if (!assignee) {
      throw new AppError(
        `Pengurus penerima tugas (${nextAssignedTo}) tidak ditemukan`,
        404,
        'NOT_FOUND'
      );
    }
    if (payload.assignedTo !== undefined && payload.assignedRole === undefined) {
      nextAssignedRole = assignee.user_role;
    }
  }

  const updated = await updateAdminTaskById(id, {
    title: payload.title !== undefined ? String(payload.title).trim() : existing.title,
    description_text:
      payload.description !== undefined ? payload.description : existing.description_text,
    assigned_to: nextAssignedTo,
    assigned_role: nextAssignedRole,
    priority: nextPriority,
    task_status: nextStatus,
    due_date:
      payload.dueDate !== undefined
        ? formatIsoDateOrNull(payload.dueDate)
        : formatIsoDateOrNull(existing.due_date),
    report_notes:
      payload.reportNotes !== undefined ? payload.reportNotes : existing.report_notes,
  });

  return mapAdminTaskDto(updated);
}

export async function deleteAdminTask(id) {
  const existing = await findAdminTaskById(id);
  if (!existing) {
    throw new AppError(`Tugas admin ${id} tidak ditemukan`, 404, 'NOT_FOUND');
  }
  await deleteAdminTaskById(id);
  return { deletedId: id };
}
